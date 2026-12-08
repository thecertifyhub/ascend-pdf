-- Deals drawer: edit a v8 deal's payment schedule (Dec 8, 2026).
-- Change dates and amounts of the payments still to come, add a payment (split) or remove one.
-- The payments left must still add up to the same total. Paid payments are never touched.
-- Every save is logged in deals_schedule_log. p_dry = true runs every check and returns the result without saving.

create table if not exists public.deals_schedule_log (
  id bigserial primary key,
  engagement_id uuid not null,
  before jsonb not null,
  after jsonb not null,
  note text,
  created_at timestamptz not null default now()
);
alter table public.deals_schedule_log enable row level security;

create or replace function public.deals_schedule_rows(p_engagement uuid)
returns jsonb language sql stable security definer set search_path to 'public' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', i.id, 'n', i.installment_number, 'label', i.label, 'kind', i.kind, 'due', i.due_date, 'amount', i.amount,
      'credit', public.row_credit(i.id), 'status', i.payment_status, 'failed', i.failed_at is not null,
      'lock_amount', case
        when i.payment_status <> 'Pending' then 'Already paid'
        when i.stripe_invoice_id is not null then 'A Stripe invoice already exists for this payment (it failed or is waiting). Ask Claude to change its amount.'
        when exists (select 1 from quick_charges q where q.note = 'row:' || i.id and q.status = 'open' and q.expires_at > now())
          then 'An open payment link exists for this amount. Ask Claude to change it.'
        end)
    order by coalesce(i.due_date, i.paid_at::date, date '1900-01-01'), i.installment_number), '[]'::jsonb)
  from p3b_installments i where i.engagement_id = p_engagement;
$$;

create or replace function public.deals_schedule_get(p_key text, p_engagement uuid)
returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare e p3b_engagements;
begin
  perform deals_key_ok(p_key);
  select * into e from p3b_engagements where id = p_engagement;
  if not found then raise exception 'Deal not found.'; end if;
  return jsonb_build_object(
    'editable', e.billing_mode = 'rows' and e.status = 'active',
    'reason', case when e.billing_mode <> 'rows' then 'This deal is still billed by an old Stripe subscription. Ask Claude to move it to v8 first.'
                   when e.status <> 'active' then 'This deal is not active.' end,
    'currency', coalesce(e.currency, 'CAD'),
    'today', (now() at time zone 'America/Toronto')::date,
    'rows', deals_schedule_rows(e.id));
end $$;

create or replace function public.deals_schedule_save(p_key text, p_engagement uuid, p_rows jsonb, p_note text default null, p_dry boolean default true)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare
  e p3b_engagements; today date := (now() at time zone 'America/Toronto')::date;
  before_rows jsonb; after_rows jsonb; x jsonb; cur record; changes text[] := '{}';
  sum_before numeric; sum_after numeric := 0; n_keep int := 0; v_due date; v_amt numeric; tmp int := 0;
  ids_in uuid[]; ids_now uuid[]; res jsonb;
begin
  perform deals_key_ok(p_key);
  select * into e from p3b_engagements where id = p_engagement for update;
  if not found then raise exception 'Deal not found.'; end if;
  if e.billing_mode <> 'rows' or e.status <> 'active' then raise exception 'Only active v8 deals can be edited here.'; end if;
  if jsonb_typeof(p_rows) <> 'array' then raise exception 'Bad request.'; end if;

  -- the editor must have every payment still to come, as it is now
  select coalesce(array_agg(id order by id), '{}') into ids_now from p3b_installments where engagement_id = e.id and payment_status = 'Pending';
  select coalesce(array_agg((r->>'id')::uuid order by (r->>'id')::uuid), '{}') into ids_in from jsonb_array_elements(p_rows) r where coalesce(r->>'id','') <> '';
  if ids_in <> ids_now then raise exception 'The schedule changed since you opened it (a payment went through or was edited). Close the drawer and open it again.'; end if;

  select coalesce(sum(amount), 0) into sum_before from p3b_installments where engagement_id = e.id and payment_status = 'Pending';
  before_rows := deals_schedule_rows(e.id);

  -- checks
  for x in select * from jsonb_array_elements(p_rows) loop
    if coalesce((x->>'remove')::boolean, false) then
      if coalesce(x->>'id','') = '' then continue; end if;
      if (select r->>'lock_amount' from jsonb_array_elements(before_rows) r where r->>'id' = x->>'id') is not null then
        raise exception 'This payment cannot be removed: %', (select r->>'lock_amount' from jsonb_array_elements(before_rows) r where r->>'id' = x->>'id');
      end if;
      continue;
    end if;
    begin v_due := (x->>'due')::date; exception when others then raise exception 'Enter a valid date for every payment.'; end;
    if v_due is null then raise exception 'Enter a date for every payment.'; end if;
    begin v_amt := round((x->>'amount')::numeric, 2); exception when others then raise exception 'Enter a valid amount for every payment.'; end;
    if v_amt is null or v_amt <= 0 then raise exception 'Every payment needs an amount above 0 (remove it instead).'; end if;
    if coalesce(x->>'id','') = '' then
      if v_due < today then raise exception 'A new payment cannot be dated in the past (%).', v_due; end if;
    else
      select * into cur from p3b_installments where id = (x->>'id')::uuid;
      if v_due <> cur.due_date and v_due < today then raise exception 'A payment cannot be moved to a past date (%).', v_due; end if;
      if v_amt <> cur.amount and (select r->>'lock_amount' from jsonb_array_elements(before_rows) r where r->>'id' = x->>'id') is not null then
        raise exception 'The amount of % cannot change: %', coalesce(cur.label, 'this payment'), (select r->>'lock_amount' from jsonb_array_elements(before_rows) r where r->>'id' = x->>'id');
      end if;
    end if;
    sum_after := sum_after + v_amt; n_keep := n_keep + 1;
  end loop;
  if n_keep = 0 and sum_before > 0 then raise exception 'At least one payment must remain.'; end if;
  if abs(sum_after - sum_before) > 0.005 then
    raise exception 'The payments add up to % but must add up to % (the amount still to pay). Difference: %.',
      to_char(sum_after, 'FM999G990D00'), to_char(sum_before, 'FM999G990D00'), to_char(sum_after - sum_before, 'FMS999G990D00');
  end if;

  begin   -- inner block: rolled back when p_dry
    for x in select * from jsonb_array_elements(p_rows) loop
      if coalesce((x->>'remove')::boolean, false) then
        if coalesce(x->>'id','') <> '' then
          select * into cur from p3b_installments where id = (x->>'id')::uuid;
          delete from p3b_installments where id = cur.id;
          changes := changes || format('Removed %s (%s, %s)', coalesce(cur.label, 'payment'), cur.due_date, cur.amount);
        end if;
        continue;
      end if;
      v_due := (x->>'due')::date; v_amt := round((x->>'amount')::numeric, 2);
      if coalesce(x->>'id','') = '' then
        tmp := tmp + 1;
        insert into p3b_installments(client_id, engagement_id, installment_number, due_date, amount, payment_status, kind)
        values (e.client_id, e.id, 900000 + tmp, v_due, v_amt, 'Pending', 'installment');
        changes := changes || format('Added a payment: %s on %s', v_amt, v_due);
      else
        select * into cur from p3b_installments where id = (x->>'id')::uuid;
        if v_due <> cur.due_date or v_amt <> cur.amount then
          update p3b_installments set due_date = v_due, amount = v_amt,
                 failed_at = case when v_due <> cur.due_date then null else failed_at end,
                 next_attempt_on = case when v_due <> cur.due_date then null else next_attempt_on end,
                 last_error = case when v_due <> cur.due_date then null else last_error end
           where id = cur.id;
          changes := changes || format('%s: %s%s', coalesce(cur.label, 'Payment'),
            case when v_due <> cur.due_date then format('date %s to %s', cur.due_date, v_due) else '' end,
            case when v_amt <> cur.amount then format('%samount %s to %s', case when v_due <> cur.due_date then ', ' else '' end, cur.amount, v_amt) else '' end);
        end if;
      end if;
    end loop;

    -- renumber by date and refresh the standard labels ("Deposit k of D", "Installment k of N")
    update p3b_installments set installment_number = installment_number + 1000000 where engagement_id = e.id;
    with o as (
      select id, row_number() over (order by coalesce(due_date, paid_at::date, date '1900-01-01'), installment_number, id) rn,
             (coalesce(kind,'') = 'deposit' or coalesce(label,'') ~ '^Deposit') is_dep,
             (label is null or label ~ '^(Deposit|Installment) \d+ of \d+$') std
        from p3b_installments where engagement_id = e.id),
    g as (
      select o.*, row_number() over (partition by is_dep order by rn) k, count(*) filter (where std) over (partition by is_dep) tot from o)
    update p3b_installments i set installment_number = g.rn,
           label = case when g.std then (case when g.is_dep then 'Deposit ' else 'Installment ' end) || g.k || ' of ' || g.tot else i.label end
      from g where i.id = g.id;
    update p3b_engagements set installment_count = (select count(*) from p3b_installments where engagement_id = e.id and not (coalesce(kind,'') = 'deposit' or coalesce(label,'') ~ '^Deposit'))
     where id = e.id;

    after_rows := deals_schedule_rows(e.id);
    res := jsonb_build_object('ok', true, 'dry', p_dry, 'changes', to_jsonb(changes), 'rows', after_rows,
                              'total_left', sum_after, 'currency', coalesce(e.currency, 'CAD'));
    if cardinality(changes) = 0 then res := res || jsonb_build_object('nothing', true); end if;
    if p_dry or cardinality(changes) = 0 then raise exception using errcode = 'P0D01', message = 'dry run'; end if;
    insert into deals_schedule_log(engagement_id, before, after, note) values (e.id, before_rows, after_rows, nullif(trim(p_note), ''));
  exception when sqlstate 'P0D01' then
    null;   -- dry run or nothing to save: every change above is rolled back
  end;
  return res;
end $$;

revoke all on function public.deals_schedule_rows(uuid) from public, anon, authenticated;
grant execute on function public.deals_schedule_get(text, uuid) to anon, authenticated;
grant execute on function public.deals_schedule_save(text, uuid, jsonb, text, boolean) to anon, authenticated;
