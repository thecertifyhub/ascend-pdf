<?php header("Cache-Control: no-cache, no-store, must-revalidate"); header("X-Robots-Tag: noindex, nofollow"); ?>
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="robots" content="noindex, nofollow">
<title>Deals | Ascend Leadership Group</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Fraunces:wght@600&family=DM+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>
  :root { --green:#245741; --green-mid:#4f8a6e; --green-pale:#e6f0eb; --cream:#f8f4ec; --ink:#1a1a1a; --body:#4a4a4a; --line:#e3e0d8;
          --gold:#fdb338; --sales:#c9b98f; --overdue:#d4622a; --overdue-pale:#fbece5; --muted:#7a7a72; --white:#fff; }
  * { box-sizing:border-box; margin:0; padding:0; }
  body { font-family:'DM Sans', -apple-system, BlinkMacSystemFont, sans-serif; background:var(--cream); color:var(--ink); font-size:14px; line-height:1.45; }
  header { background:var(--green); color:#fff; padding:16px 28px; display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap; }
  header h1 { font-family:'Fraunces', Georgia, serif; font-weight:600; font-size:22px; }
  header small { color:#cfe0d6; font-size:12.5px; }
  main { padding:20px 28px 60px; max-width:1400px; margin:0 auto; }
  /* controls */
  .controls { display:flex; gap:10px; flex-wrap:wrap; align-items:center; margin-bottom:16px; }
  .seg { display:inline-flex; background:#fff; border:1.5px solid var(--line); border-radius:9px; overflow:hidden; }
  .seg button { border:0; background:transparent; padding:8px 12px; font:600 13px 'DM Sans', sans-serif; color:var(--body); cursor:pointer; white-space:nowrap; }
  .seg button + button { border-left:1px solid var(--line); }
  .seg.mini button { padding:5px 10px; font-size:12px; }
  .fc { background:#fff; border:1px solid var(--line); border-radius:10px; padding:14px 16px; margin-bottom:14px; }
  .fc .hd { display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:12px; }
  .fc .hd b { font-size:13px; margin-right:10px; } .fc .hd span { font-size:13px; color:var(--body); }
  .fc-pick { display:flex; align-items:center; flex-wrap:wrap; gap:8px; }
  .fc-pick .g { display:flex; align-items:center; gap:8px; max-width:100%; }
  .fc-pick .g > span { font-size:11px; text-transform:uppercase; letter-spacing:.6px; color:var(--muted); font-weight:600; }
  .fc-pick .seg { flex-wrap:wrap; max-width:100%; }
  .fc-grid { display:grid; grid-template-columns:repeat(auto-fit, minmax(170px, 1fr)); gap:10px; }
  .fc-c { border:1px solid var(--line); border-radius:8px; padding:10px 12px; background:#faf8f3; }
  .fc-c .l { font-size:11.5px; color:var(--muted); text-transform:uppercase; letter-spacing:.6px; font-weight:600; }
  .fc-c .v { font-family:'Fraunces', Georgia, serif; font-size:20px; margin-top:3px; font-variant-numeric:tabular-nums; }
  .fc-c.big .v { font-size:24px; color:var(--green, #245741); }
  .fc-c .s { font-size:12px; color:var(--body); margin-top:2px; }
  .fc-c.red .v, .fc-c.red .s { color:#c0392b; }
  .seg button.on { background:var(--green); color:#fff; }
  .range { display:none; gap:6px; align-items:center; }
  .range.on { display:inline-flex; }
  .range input { padding:7px 9px; border:1.5px solid var(--line); border-radius:8px; font:inherit; background:#fff; }
  .period { color:var(--body); font-size:13px; }
  .spacer { flex:1; }
  .fx { color:var(--muted); font-size:12px; }
  /* kpis */
  .kpis { display:grid; grid-template-columns:repeat(auto-fit, minmax(185px, 1fr)); gap:12px; margin-bottom:14px; }
  .kpi { background:var(--white); border:1px solid var(--line); border-radius:10px; padding:14px 16px; }
  .kpi .l { font-size:12px; color:var(--muted); text-transform:uppercase; letter-spacing:.6px; font-weight:600; }
  .kpi .v { font-family:'Fraunces', Georgia, serif; font-size:23px; margin-top:4px; font-variant-numeric:tabular-nums; }
  .kpi .s { font-size:12.5px; color:var(--body); margin-top:3px; }
  .kpi .s.exact { color:var(--muted); font-size:12px; font-variant-numeric:tabular-nums; }
  .fc-c.net .v { color:#4f8a6e; }
  .ck { border-radius:10px; padding:11px 15px; margin:0 0 14px; font-size:13.5px; border:1px solid var(--line); background:var(--white); }
  .ck-ok { border-color:#b9d6c4; background:#eef6f1; color:var(--green); }
  .ck-off { color:var(--muted); }
  .ck-bad { border-color:#efc6b3; background:var(--overdue-pale); }
  .ck summary { cursor:pointer; color:#8a3a14; }
  .ck .why { color:var(--muted); margin-left:8px; font-size:12.5px; }
  .ck h4 { margin:12px 0 4px; font-size:12px; text-transform:uppercase; letter-spacing:.5px; color:var(--muted); }
  .ck ul { margin:0 0 0 18px; } .ck li { margin:3px 0; color:var(--ink); } .ck .when { color:var(--muted); font-size:12.5px; }
  .kpi.warn .v { color:var(--overdue); }
  .delta { font-weight:700; }
  .delta.up { color:var(--green); } .delta.down { color:var(--overdue); }
  /* markets */
  .markets { background:#fff; border:1px solid var(--line); border-radius:10px; padding:14px 16px; margin-bottom:14px; }
  .markets .hd { display:flex; justify-content:space-between; align-items:baseline; flex-wrap:wrap; gap:8px; margin-bottom:10px; }
  .markets .hd b { font-size:13px; } .markets .hd span { font-size:13px; color:var(--body); }
  .mk { display:grid; grid-template-columns:repeat(auto-fit, minmax(200px, 1fr)); gap:10px; }
  .mk > div { border:1px solid var(--line); border-radius:8px; padding:10px 12px; background:#faf8f3; }
  .mk .n { font-weight:700; font-size:13.5px; }
  .mk .row { display:flex; justify-content:space-between; gap:8px; font-size:13px; margin-top:6px; font-variant-numeric:tabular-nums; }
  .mk .row span:first-child { color:var(--muted); }
  .share { height:6px; background:#ece8de; border-radius:4px; overflow:hidden; margin-top:4px; }
  .share i { display:block; height:100%; }
  /* chart */
  .chart { background:#fff; border:1px solid var(--line); border-radius:10px; padding:14px 16px 8px; margin-bottom:16px; }
  .chart .hd { display:flex; justify-content:space-between; align-items:baseline; gap:10px; flex-wrap:wrap; margin-bottom:6px; }
  .chart .hd b { font-size:13px; }
  .legend { display:flex; gap:14px; font-size:12.5px; color:var(--body); }
  .legend i { display:inline-block; width:10px; height:10px; border-radius:2px; margin-right:5px; vertical-align:-1px; }
  svg text { font-family:'DM Sans', sans-serif; }
  /* table */
  .bar { display:flex; gap:10px; flex-wrap:wrap; align-items:center; margin-bottom:12px; }
  .bar input[type=search] { flex:1 1 260px; padding:10px 12px; border:1.5px solid var(--line); border-radius:8px; font:inherit; background:#fff; }
  .bar select { padding:9px 10px; border:1.5px solid var(--line); border-radius:8px; font:inherit; background:#fff; }
  .chip { border:1.5px solid var(--line); background:#fff; border-radius:999px; padding:6px 12px; font:600 13px 'DM Sans', sans-serif; color:var(--body); cursor:pointer; }
  .chip.on { background:var(--green); border-color:var(--green); color:#fff; }
  .chip .n { opacity:.7; font-weight:500; margin-left:4px; }
  .tablewrap { background:#fff; border:1px solid var(--line); border-radius:10px; overflow:auto; }
  table { width:100%; border-collapse:collapse; min-width:1020px; }
  th { text-align:left; font-size:12px; text-transform:uppercase; letter-spacing:.5px; color:var(--muted); font-weight:700; padding:11px 14px; border-bottom:1px solid var(--line); cursor:pointer; user-select:none; white-space:nowrap; background:#fcfbf8; }
  th.num, td.num { text-align:right; }
  th .arr { color:var(--green); }
  td { padding:11px 14px; border-bottom:1px solid #f0ede6; vertical-align:top; }
  tr.r { cursor:pointer; }
  tr.r:hover td { background:#faf8f3; }
  td .sub { color:var(--muted); font-size:12.5px; margin-top:2px; }
  td.money { font-variant-numeric:tabular-nums; white-space:nowrap; }
  .badge { display:inline-block; font-size:12px; font-weight:700; padding:3px 9px; border-radius:999px; white-space:nowrap; }
  .b-ok { background:var(--green-pale); color:var(--green); }
  .b-over { background:var(--overdue-pale); color:var(--overdue); }
  .b-paid { background:#eef0f7; color:#3c4a7a; }
  .b-pipe { background:#fdf3de; color:#8a5a00; }
  .b-none { background:#f2f1ee; color:var(--muted); }
  .empty { padding:40px; text-align:center; color:var(--muted); }
  .note { color:var(--muted); font-size:12.5px; margin-top:10px; }
  tfoot td { font-weight:700; background:#fcfbf8; border-top:1px solid var(--line); }
  /* drawer */
  .scrim { position:fixed; inset:0; background:rgba(20,30,25,.35); opacity:0; pointer-events:none; transition:opacity .2s; }
  .scrim.on { opacity:1; pointer-events:auto; }
  .drawer { position:fixed; top:0; right:0; height:100%; width:min(560px, 100%); background:#fff; box-shadow:-12px 0 40px rgba(0,0,0,.12);
            transform:translateX(100%); transition:transform .22s ease; overflow-y:auto; z-index:10; }
  .drawer.on { transform:none; }
  .dh { background:var(--green); color:#fff; padding:20px 22px; position:sticky; top:0; }
  .dh h2 { font-family:'Fraunces', Georgia, serif; font-size:21px; font-weight:600; padding-right:36px; }
  .dh .sub { color:#cfe0d6; margin-top:4px; font-size:13.5px; word-break:break-all; }
  .x { position:absolute; top:14px; right:14px; width:32px; height:32px; border-radius:50%; border:0; background:rgba(255,255,255,.15); color:#fff; font-size:18px; cursor:pointer; }
  .db { padding:18px 22px 40px; }
  .sec { margin-bottom:20px; }
  .sec h3 { font-size:12px; text-transform:uppercase; letter-spacing:.6px; color:var(--muted); margin-bottom:8px; }
  .grid2 { display:grid; grid-template-columns:140px 1fr; gap:6px 12px; font-size:13.5px; }
  .grid2 .k { color:var(--muted); }
  .prog { height:10px; background:#efece4; border-radius:6px; overflow:hidden; margin:10px 0 6px; }
  .prog i { display:block; height:100%; background:var(--green); }
  .tri { display:grid; grid-template-columns:repeat(3,1fr); gap:8px; }
  .tri div { background:#faf8f3; border:1px solid var(--line); border-radius:8px; padding:10px; }
  .tri .l { font-size:11.5px; color:var(--muted); text-transform:uppercase; letter-spacing:.5px; font-weight:600; }
  .tri .v { font-weight:700; margin-top:2px; font-variant-numeric:tabular-nums; }
  .pay { width:100%; border-collapse:collapse; min-width:0; }
  .pay td, .pay th { padding:8px 6px; font-size:13px; border-bottom:1px solid #f0ede6; background:none; cursor:default; }
  .pay th { font-size:11.5px; }
  .pay tr.late td { background:var(--overdue-pale); }
  .err { color:var(--overdue); font-size:12px; }
  /* referral credit form (Dec 7, 2026) */
  .rbtn { background:var(--green); color:#fff; border:0; border-radius:8px; padding:9px 14px; font:700 13px 'DM Sans', sans-serif; cursor:pointer; }
  .rbtn.ghost { background:#fff; color:var(--green); border:1.5px solid var(--green); }
  .rbtn[disabled] { opacity:.5; cursor:default; }
  .rform { border:1px solid var(--line); border-radius:10px; padding:14px; background:#fcfbf8; margin-top:10px; }
  .rform label { display:block; font-size:12px; font-weight:700; color:var(--muted); text-transform:uppercase; letter-spacing:.5px; margin:10px 0 4px; }
  .rform input, .rform select { width:100%; padding:9px 10px; border:1.5px solid var(--line); border-radius:8px; font:inherit; font-size:14px; background:#fff; }
  .rform .two { display:grid; grid-template-columns:1fr 110px; gap:10px; }
  .rform .chk { display:flex; gap:8px; align-items:center; font-size:13.5px; margin-top:12px; text-transform:none; letter-spacing:0; color:var(--ink, #111); font-weight:400; }
  .rform .chk input { width:auto; }
  .rform .acts { display:flex; gap:8px; margin-top:14px; flex-wrap:wrap; }
  .rprev { margin-top:14px; border:1px solid var(--line); border-radius:8px; overflow:hidden; background:#fff; }
  .rprev .sb { padding:8px 12px; font-size:13px; border-bottom:1px solid var(--line); background:#f4f7f5; }
  .rprev iframe { width:100%; height:520px; border:0; display:block; }
  .rmsg { margin-top:10px; font-size:13.5px; }
  .rmsg.ok { color:var(--green); font-weight:700; } .rmsg.bad { color:var(--overdue); font-weight:700; }
  .credit-sub { font-size:11.5px; color:var(--green); font-weight:600; }
  /* schedule editor (Dec 8, 2026) */
  .sch { min-width:0; table-layout:auto; }
  .sch td { padding:6px 4px; font-size:13px; border-bottom:1px solid #f0ede6; vertical-align:middle; }
  .sch input[type=date] { width:140px; padding:6px 7px; border:1.5px solid var(--line); border-radius:7px; font:inherit; font-size:13px; }
  .sch input.amt { width:96px; padding:6px 7px; border:1.5px solid var(--line); border-radius:7px; font:inherit; font-size:13px; text-align:right; }
  .sch input.chg { border-color:var(--green); background:var(--green-pale); }
  .sch tr.paid td { color:var(--muted); }
  .sch tr.gone td { text-decoration:line-through; color:var(--muted); }
  .sch .rm { border:0; background:none; color:var(--overdue); font-size:18px; cursor:pointer; padding:0 4px; }
  .sch .lock { font-size:11px; color:var(--muted); }
  .schsum { margin-top:10px; font-size:13.5px; padding:9px 12px; border-radius:8px; background:#f4f7f5; }
  .schsum.bad { background:var(--overdue-pale); color:var(--overdue); font-weight:700; }
  .schshift { display:flex; gap:8px; align-items:center; margin-top:10px; font-size:13px; flex-wrap:wrap; }
  .rform .schshift select { width:auto; max-width:230px; padding:6px 7px; font-size:13px; }
  .schshift input { width:70px; padding:6px 7px; border:1.5px solid var(--line); border-radius:7px; font:inherit; }
  .schres { margin-top:10px; font-size:13px; } .schres li { margin-left:18px; }
  .gate { max-width:420px; margin:80px auto; background:#fff; border:1px solid var(--line); border-radius:12px; padding:26px; text-align:center; }
  .gate h2 { font-family:'Fraunces', Georgia, serif; font-weight:600; margin-bottom:8px; }
  .gate input { width:100%; padding:11px; border:1.5px solid var(--line); border-radius:8px; margin:14px 0 10px; font:inherit; }
  .gate button { background:var(--green); color:#fff; border:0; border-radius:8px; padding:11px 18px; font:700 14px 'DM Sans', sans-serif; cursor:pointer; }
  @media (max-width:700px) { main { padding:14px 10px 50px; } header { padding:12px 14px; } .grid2 { grid-template-columns:110px 1fr; } .seg button { padding:7px 9px; } }
</style>
</head>
<body>
<header><h1>Deals</h1><small id="stamp">Loading</small></header>
<main id="app"></main>
<div class="scrim" id="scrim"></div>
<aside class="drawer" id="drawer" aria-hidden="true"></aside>
<script>
(function () {
  var SB = "https://jbncsigalbtfwkxpgwso.supabase.co";
  var ANON = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImpibmNzaWdhbGJ0ZndreHBnd3NvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzcyMDUxODcsImV4cCI6MjA5Mjc4MTE4N30.KML-1uKz7J0YYy0Z3Y8VHZhcrPRd9AR8PqdqbUaP9LY";
  var KEY_STORE = "dbKey", PREF = "dbPrefs", FX_STORE = "dbFx", FX_FALLBACK = 1.39;
  var app = document.getElementById("app");
  var deals = [], ledger = [], ledgerSynced = null, checks = null, ledgerMissing = null, fx = { rate: FX_FALLBACK, date: null, live: false };
  var view = { q: "", chip: "all", billing: "all", sort: "date", dir: -1, preset: "all", from: "", to: "", disp: "CAD", ahead: "1m" };
  var ROLL = [["7d", "7D"], ["1m", "1M"], ["3m", "3M"], ["6m", "6M"], ["1y", "1Y"]];
  var CAL = [["tm", "This month"], ["rm", "Rest of month"], ["nm", "Next month"], ["tq", "This quarter"], ["rq", "Rest of quarter"], ["nq", "Next quarter"]];
  function monthStart(iso) { return iso.slice(0, 8) + "01"; }
  function monthEndOf(iso) { return addDays(shiftMonths(monthStart(iso), 1), -1); }
  function quarterStart(iso) { var m = +iso.slice(5, 7), q = Math.floor((m - 1) / 3) * 3 + 1; return iso.slice(0, 5) + (q < 10 ? "0" : "") + q + "-01"; }
  // Cash forecast range: rolling ranges start today; calendar ranges are whole months or quarters
  function fcRange(t) {
    switch (view.ahead) {
      case "7d": return { a: t, b: addDays(t, 7) };
      case "3m": return { a: t, b: shiftMonths(t, 3) };
      case "6m": return { a: t, b: shiftMonths(t, 6) };
      case "1y": return { a: t, b: shiftMonths(t, 12) };
      case "tm": return { a: monthStart(t), b: monthEndOf(t) };
      case "rm": return { a: t, b: monthEndOf(t) };
      case "nm": var n = shiftMonths(monthStart(t), 1); return { a: n, b: monthEndOf(n) };
      case "tq": var q = quarterStart(t); return { a: q, b: addDays(shiftMonths(q, 3), -1) };
      case "rq": return { a: t, b: addDays(shiftMonths(quarterStart(t), 3), -1) };
      case "nq": var nq = shiftMonths(quarterStart(t), 3); return { a: nq, b: addDays(shiftMonths(nq, 3), -1) };
      default: return { a: t, b: shiftMonths(t, 1) };
    }
  }
  function shortDate(iso) { return new Date(iso + "T12:00:00Z").toLocaleDateString("en-CA", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }); }

  try { var p = JSON.parse(localStorage.getItem(PREF) || "{}"); if (p.disp) view.disp = p.disp; if (p.ahead) view.ahead = p.ahead; if (p.preset) view.preset = p.preset; if (p.from) view.from = p.from; if (p.to) view.to = p.to; } catch (e) {}
  function savePrefs() { try { localStorage.setItem(PREF, JSON.stringify({ disp: view.disp, ahead: view.ahead, preset: view.preset, from: view.from, to: view.to })); } catch (e) {} }

  // ---- key: ?k= setup link saves it, then strips it from the address ----
  var qs = new URLSearchParams(location.search);
  if (qs.get("k")) { try { localStorage.setItem(KEY_STORE, qs.get("k")); } catch (e) {}
    qs.delete("k"); history.replaceState(null, "", location.pathname + (qs.toString() ? "?" + qs : "")); }
  function key() { try { return localStorage.getItem(KEY_STORE); } catch (e) { return null; } }

  // ---- helpers ----
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function fmt(v, dec) { return Number(v).toLocaleString("en-CA", { minimumFractionDigits: dec ? 2 : 0, maximumFractionDigits: dec ? 2 : 0 }); }
  function money(n, cur, round) { if (n == null || n === "") return "-"; var v = Number(n); return "$" + fmt(v, !round && Math.abs(v % 1) > 0.004) + " " + (cur || ""); }
  function conv(n, from) { n = Number(n || 0); if (!from || from === view.disp) return n; return from === "USD" ? n * fx.rate : n / fx.rate; }
  function dmoney(n) { return money(n, view.disp, true); }
  var MON = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  function d8(iso) { if (!iso) return "-"; var p = String(iso).slice(0, 10).split("-"); return MON[+p[1] - 1] + " " + (+p[2]) + ", " + p[0]; }
  function toTO(ts) { if (!ts) return null; if (/^\d{4}-\d{2}-\d{2}$/.test(ts)) return ts; return new Date(ts).toLocaleDateString("en-CA", { timeZone: "America/Toronto" }); }
  function todayISO() { return new Date().toLocaleDateString("en-CA", { timeZone: "America/Toronto" }); }
  function addDays(iso, n) { var d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
  function daysBetween(a, b) { return Math.round((new Date(b + "T12:00:00Z") - new Date(a + "T12:00:00Z")) / 864e5); }

  // ---- periods (Stripe-like) ----
  var PRESETS = [["all", "All time"], ["today", "Today"], ["7d", "Last 7 days"], ["30d", "Last 30 days"], ["mtd", "Month to date"], ["qtd", "Quarter to date"],
                 ["ytd", "Year to date"], ["12m", "Last 12 months"], ["range", "Custom range"]];
  function period() {
    var t = todayISO(), y = +t.slice(0, 4), m = +t.slice(5, 7), a = null, b = t;
    switch (view.preset) {
      case "today": a = t; break;
      case "7d": a = addDays(t, -6); break;
      case "30d": a = addDays(t, -29); break;
      case "mtd": a = t.slice(0, 8) + "01"; break;
      case "qtd": a = y + "-" + String(Math.floor((m - 1) / 3) * 3 + 1).padStart(2, "0") + "-01"; break;
      case "ytd": a = y + "-01-01"; break;
      case "12m": a = addDays(t, -364); break;
      case "range": a = view.from || null; b = view.to || t; break;
      default: return { a: null, b: null };
    }
    return { a: a, b: b };
  }
  function shiftMonths(iso, n) {   // same day n months earlier/later, clamped to the month's last day
    var y = +iso.slice(0, 4), m = +iso.slice(5, 7) - 1 + n, d = +iso.slice(8, 10);
    y += Math.floor(m / 12); m = ((m % 12) + 12) % 12;
    var last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    return y + "-" + String(m + 1).padStart(2, "0") + "-" + String(Math.min(d, last)).padStart(2, "0");
  }
  function prevPeriod(p) {   // month, quarter, year to date: same span of the previous month, quarter, year (as Stripe)
    if (!p.a) return null;
    var k = { mtd: 1, qtd: 3, ytd: 12 }[view.preset];
    if (k) return { a: shiftMonths(p.a, -k), b: shiftMonths(p.b, -k) };
    var len = daysBetween(p.a, p.b) + 1; return { a: addDays(p.a, -len), b: addDays(p.a, -1) };
  }
  function inP(iso, p) { if (!p || !p.a) return true; return !!iso && iso >= p.a && iso <= p.b; }
  function periodLabel(p) { if (!p.a) return "All time"; return d8(p.a) + " to " + d8(p.b); }

  // ---- deal facts ----
  function payments(d) {   // every payment received: {date, amount} in the deal's currency
    var out = [];
    if (Number(d.deposit_outside) > 0) out.push({ date: toTO(d.deposit_date || d.created_at), amount: Number(d.deposit_outside) });
    (d.rows || []).forEach(function (r) { if (r.status === "Paid") out.push({ date: r.due, amount: Number(r.amount) }); });
    return out;
  }
  // Money actually received, read from Stripe (stripe_ledger): {date, amount, currency, email, kind}
  var emailMarket = {};
  function marketOf(x) { return emailMarket[x.email] || (x.currency === "CAD" ? "Canada" : "Africa & international"); }
  // A sale = money actually received in Stripe AND a signed agreement (deals entered before the e-signature go-live count as signed once paid).
  function saleDate(d) { return d.sale_date || null; }
  function dealDate(d) { return saleDate(d) || toTO(d.created_at); }
  function state(d) {
    if (d.status === "cancelled") return { k: "none", t: "Cancelled" };
    if (Number(d.outstanding) <= 0.005) return { k: "paid", t: "Paid in full" };
    if (d.overdue) return { k: "over", t: "Overdue" };
    if (d.stage === "committed") return { k: "pipe", t: "Signed, no payment yet" };
    if (d.stage === "awaiting_signature") return { k: "pipe", t: "Paid, not signed" };
    if (!saleDate(d)) return { k: "pipe", t: "Pipeline" };
    return { k: "ok", t: "On track" };
  }

  // ---- loading ----
  function gate(msg) {
    app.innerHTML = '<div class="gate"><h2>Deals</h2><p>' + (msg || "Enter your access key to open the deals.") +
      '</p><input id="k" type="password" placeholder="Access key" autocomplete="off"><button id="go">Open</button></div>';
    document.getElementById("go").onclick = function () { try { localStorage.setItem(KEY_STORE, document.getElementById("k").value.trim()); } catch (e) {} load(); };
  }
  function loadFx() {
    try { var c = JSON.parse(localStorage.getItem(FX_STORE) || "null"); if (c && c.day === todayISO()) { fx = { rate: c.rate, date: c.date, live: true }; return Promise.resolve(); } } catch (e) {}
    return fetch("https://api.frankfurter.dev/v1/latest?base=USD&symbols=CAD").then(function (r) { return r.json(); }).then(function (j) {
      if (j && j.rates && j.rates.CAD) { fx = { rate: j.rates.CAD, date: j.date, live: true }; try { localStorage.setItem(FX_STORE, JSON.stringify({ day: todayISO(), rate: fx.rate, date: fx.date })); } catch (e) {} }
    }).catch(function () {});
  }
  function load() {
    var k = key(); if (!k) return gate();
    app.innerHTML = '<div class="empty">Loading the deals...</div>';
    Promise.all([
      fetch(SB + "/rest/v1/rpc/deals_board", { method: "POST", headers: { apikey: ANON, Authorization: "Bearer " + ANON, "Content-Type": "application/json" }, body: JSON.stringify({ p_key: k }) })
        .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.message || ("Error " + r.status)); return j; }); }),
      loadFx(),
      fetch(SB + "/rest/v1/rpc/deals_ledger", { method: "POST", headers: { apikey: ANON, Authorization: "Bearer " + ANON, "Content-Type": "application/json" }, body: JSON.stringify({ p_key: k }) })
        .then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }),
      // Dec 6, 2026: reconciliation of Stripe money with the deal schedules
      fetch(SB + "/rest/v1/rpc/deals_checks", { method: "POST", headers: { apikey: ANON, Authorization: "Bearer " + ANON, "Content-Type": "application/json" }, body: JSON.stringify({ p_key: k }) })
        .then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })
    ]).then(function (res) { deals = res[0] || [];
      var L = res[2] || {}; ledgerSynced = L.synced || null; ledgerMissing = L.missing || null; checks = res[3];
      ledger = (L.rows || []).map(function (r) { return { date: r[0], amount: Number(r[1]), currency: r[2], email: r[3] || "", kind: r[4], fee: r[5] == null ? null : Number(r[5]) }; });
      emailMarket = {}; deals.forEach(function (d) { if (d.email && d.market) emailMarket[String(d.email).toLowerCase()] = d.market; }); document.getElementById("stamp").textContent = "Updated " + new Date().toLocaleTimeString("en-CA", { hour: "numeric", minute: "2-digit" }) + (ledgerSynced ? ", Stripe synced " + new Date(ledgerSynced).toLocaleTimeString("en-CA", { hour: "numeric", minute: "2-digit" }) : ". Stripe not synced yet"); render(); if (reopenId) { var rid = reopenId; reopenId = null; setTimeout(function () { open(rid); }, 50); } })
      .catch(function (e) { if (/not authorised/i.test(e.message)) { try { localStorage.removeItem(KEY_STORE); } catch (x) {} return gate("This key is not valid. Enter the current key."); }
        app.innerHTML = '<div class="empty">Could not load the deals: ' + esc(e.message) + '. <a href="#" id="retry">Retry</a></div>';
        document.getElementById("retry").onclick = function (ev) { ev.preventDefault(); load(); }; });
  }

  // ---- numbers for a period ----
  // Dec 6, 2026: your average Stripe cost (fees / gross) over the last 180 days of charges, for the net estimates of the forecast
  function feeRate() {
    var since = new Date(Date.now() - 180 * 86400000).toISOString().slice(0, 10), g = 0, f = 0;
    ledger.forEach(function (x) { if (x.kind === "charge" && x.fee != null && x.date >= since) { g += conv(x.amount, x.currency); f += conv(x.fee, x.currency); } });
    return g > 0 ? f / g : 0.032;
  }
  function stats(p) {
    var s = { sales: 0, salesN: 0, collected: 0, collectedN: 0, pipe: 0, pipeN: 0, pipeSigned: 0, nat: {}, fees: 0, feesKnown: true };
    deals.forEach(function (d) {
      if (d.status === "cancelled") return;
      var sd = saleDate(d);
      if (sd && inP(sd, p)) { s.sales += conv(d.total, d.currency); s.salesN++; }
      if (!sd && inP(toTO(d.created_at), p)) { s.pipe += conv(d.total, d.currency); s.pipeN++; if (d.stage === "committed") s.pipeSigned++; }
    });
    ledger.forEach(function (x) { if (inP(x.date, p)) { s.collected += conv(x.amount, x.currency); if (x.kind === "charge") s.collectedN++;
      // exact amounts as Stripe holds them (no conversion), and Stripe fees
      s.nat[x.currency] = Math.round(((s.nat[x.currency] || 0) + x.amount) * 100) / 100;
      if (x.fee == null) s.feesKnown = false; else s.fees += conv(x.fee, x.currency); } });
    return s;
  }
  var MARKETS = [["Canada", "#245741"], ["United States", "#4f7fb0"], ["Africa & international", "#c9a24a"]];
  function marketStats(p) {
    var m = {}; MARKETS.forEach(function (x) { m[x[0]] = { sales: 0, n: 0, collected: 0, out: 0 }; });
    deals.forEach(function (d) {
      if (d.status === "cancelled") return;
      var k = m[d.market] || m["Africa & international"], sd = saleDate(d);
      if (sd && inP(sd, p)) { k.sales += conv(d.total, d.currency); k.n++; }
      if (inP(dealDate(d), p)) k.out += conv(d.outstanding, d.currency);
    });
    ledger.forEach(function (x) { if (!inP(x.date, p)) return; var k = m[marketOf(x)] || m["Africa & international"]; k.collected += conv(x.amount, x.currency); });
    return m;
  }
  function marketsPanel(p) {
    var m = marketStats(p), ts = 0, tc = 0;
    MARKETS.forEach(function (x) { ts += m[x[0]].sales; tc += m[x[0]].collected; });
    function pc(a, b) { return b ? Math.round(a / b * 100) : 0; }
    var outside = pc(m["United States"].sales + m["Africa & international"].sales, ts), outsideC = pc(m["United States"].collected + m["Africa & international"].collected, tc);
    return '<div class="markets"><div class="hd"><b>Markets</b><span>Outside Canada: <b>' + outside + "%</b> of sales, <b>" + outsideC + '%</b> of collected</span></div><div class="mk">' +
      MARKETS.map(function (x) { var k = m[x[0]];
        return '<div><div class="n">' + x[0] + "</div>" +
          '<div class="row"><span>Sales</span><span>' + dmoney(k.sales) + " &middot; " + pc(k.sales, ts) + "%</span></div>" +
          '<div class="share"><i style="width:' + pc(k.sales, ts) + "%;background:" + x[1] + '"></i></div>' +
          '<div class="row"><span>Deals sold</span><span>' + k.n + "</span></div>" +
          '<div class="row"><span>Collected</span><span>' + dmoney(k.collected) + " &middot; " + pc(k.collected, tc) + "%</span></div>" +
          '<div class="row"><span>Outstanding</span><span>' + dmoney(k.out) + "</span></div></div>";
      }).join("") + "</div></div>";
  }
  function delta(now, before) {
    if (before == null) return "";
    if (!before) return now ? ' <span class="delta up">new</span>' : "";
    var pc = Math.round((now - before) / before * 100);
    return ' <span class="delta ' + (pc >= 0 ? "up" : "down") + '">' + (pc >= 0 ? "+" : "") + pc + "%</span>";
  }

  function months(p) {    // month keys covering the period (all time: first payment to this month)
    var t = todayISO(), a = p.a, b = p.b || t;
    if (!a) { var first = null; deals.forEach(function (d) { payments(d).forEach(function (x) { if (x.date && (!first || x.date < first)) first = x.date; }); }); ledger.forEach(function (x) { if (x.date && (!first || x.date < first)) first = x.date; }); a = first || t.slice(0, 8) + "01"; }
    var out = [], y = +a.slice(0, 4), m = +a.slice(5, 7), yb = +b.slice(0, 4), mb = +b.slice(5, 7);
    while (y < yb || (y === yb && m <= mb)) { out.push(y + "-" + String(m).padStart(2, "0")); m++; if (m > 12) { m = 1; y++; } if (out.length > 36) break; }
    return out;
  }
  function chart(p) {
    var ms = months(p), sales = {}, coll = {};
    ms.forEach(function (k) { sales[k] = 0; coll[k] = 0; });
    deals.forEach(function (d) {
      if (d.status === "cancelled") return;
      var sd = saleDate(d); if (sd && inP(sd, p) && sales[sd.slice(0, 7)] != null) sales[sd.slice(0, 7)] += conv(d.total, d.currency);
    });
    ledger.forEach(function (x) { if (x.date && inP(x.date, p) && coll[x.date.slice(0, 7)] != null) coll[x.date.slice(0, 7)] += conv(x.amount, x.currency); });
    var max = 1; ms.forEach(function (k) { max = Math.max(max, sales[k], coll[k]); });
    var W = 1000, H = 190, pad = 34, bw = (W - pad) / ms.length, g = Math.min(18, bw * 0.3), bar = Math.max(3, (bw - g) / 2);
    var step = Math.pow(10, Math.floor(Math.log10(max))), top = Math.ceil(max / step) * step; if (top / step > 6) step *= 2;
    var svg = '<svg viewBox="0 0 ' + W + " " + (H + 26) + '" width="100%" role="img" aria-label="Sales and collected by month">';
    for (var v = 0; v <= top; v += step) { var yy = H - v / top * (H - 10); svg += '<line x1="' + pad + '" x2="' + W + '" y1="' + yy + '" y2="' + yy + '" stroke="#eee9df"/><text x="' + (pad - 6) + '" y="' + (yy + 4) + '" font-size="11" text-anchor="end" fill="#8a8a82">' + (v >= 1000 ? Math.round(v / 1000) + "k" : v) + "</text>"; }
    ms.forEach(function (k, i) {
      var x = pad + i * bw + g / 2, hs = sales[k] / top * (H - 10), hc = coll[k] / top * (H - 10);
      svg += '<rect x="' + x + '" y="' + (H - hs) + '" width="' + bar + '" height="' + hs + '" rx="2" fill="#c9b98f"><title>' + k + " sales " + dmoney(sales[k]) + "</title></rect>";
      svg += '<rect x="' + (x + bar) + '" y="' + (H - hc) + '" width="' + bar + '" height="' + hc + '" rx="2" fill="#245741"><title>' + k + " collected " + dmoney(coll[k]) + "</title></rect>";
      if (ms.length <= 14 || i % Math.ceil(ms.length / 12) === 0) svg += '<text x="' + (x + bar) + '" y="' + (H + 16) + '" font-size="11" text-anchor="middle" fill="#6a6a62">' + MON[+k.slice(5) - 1] + (k.slice(5) === "01" || i === 0 ? " " + k.slice(2, 4) : "") + "</text>";
    });
    return svg + "</svg>";
  }

  // ---- table ----
  function inView(p) {
    return deals.filter(function (d) {
      if (!inP(dealDate(d), p)) return false;
      if (view.billing !== "all" && d.billing !== view.billing) return false;
      var q = view.q.toLowerCase();
      if (q && (d.name + " " + d.email + " " + (d.product_name || "") + " " + (d.product || "")).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
  }
  function chipOk(d) {
    var t = todayISO(), in30 = addDays(t, 30), s = state(d).k;
    switch (view.chip) {
      case "over": return s === "over";
      case "due30": return d.next_due && d.next_due <= in30 && d.status !== "cancelled";
      case "nocard": return !d.card && Number(d.outstanding) > 0 && d.status !== "cancelled";
      case "pipe": return s === "pipe";
      case "paid": return s === "paid";
      default: return view.chip.indexOf("m:") === 0 ? d.market === view.chip.slice(2) : true;
    }
  }
  function sorted(list) {
    var f = view.sort, dir = view.dir;
    return list.slice().sort(function (a, b) {
      var x, y;
      if (f === "name") { x = a.name.toLowerCase(); y = b.name.toLowerCase(); }
      else if (f === "date") { x = dealDate(a) || ""; y = dealDate(b) || ""; }
      else if (f === "start") { x = a.start || "9999"; y = b.start || "9999"; }
      else if (f === "next") { x = a.next_due || "9999"; y = b.next_due || "9999"; }
      else { x = conv(a[f], a.currency); y = conv(b[f], b.currency); }
      return x < y ? -dir : x > y ? dir : 0;
    });
  }

  function render() {
    var p = period(), pp = prevPeriod(p), s = stats(p), sp = pp ? stats(pp) : null;
    var base = inView(p), list = sorted(base.filter(chipOk)), t = todayISO(), in30 = addDays(t, 30);
    var out = 0, due30 = 0, overAmt = 0, overN = 0, sched = 0, schedN = 0, unsure = 0, unsureN = 0, late = 0, lateN = 0, fr = fcRange(t), fa = fr.a > t ? fr.a : t;
    // Scheduled payments: every open deal, whatever its deal date (search and billing filters still apply), pipeline excluded.
    deals.filter(function (d) {
      if (view.billing !== "all" && d.billing !== view.billing) return false;
      var q = view.q.toLowerCase(); return !q || (d.name + " " + d.email + " " + (d.product_name || "") + " " + (d.product || "")).toLowerCase().indexOf(q) >= 0;
    }).forEach(function (d) { if (d.status === "cancelled") return; out += conv(d.outstanding, d.currency);
      // Until a new client pays his first installment, the payments up to and including it are uncertain
      // (a deposit does not count). An upgrade or an upsell carries the client's Stripe payment history (d.proven), so it is not uncertain.
      var unsureOpen = !d.proven;
      (d.rows || []).forEach(function (r) { if (r.status !== "Pending" || !r.due) return;
        if (r.due >= t && r.due <= in30) due30 += conv(r.amount, d.currency);
        if (r.due < t) overAmt += conv(r.amount, d.currency);
        var flag = unsureOpen; if (unsureOpen && r.kind !== "deposit") unsureOpen = false;
        if (d.stage === "pipeline") return;
        if (r.due >= fa && r.due <= fr.b) { sched += conv(r.amount, d.currency); schedN++;
          if (flag) { unsure += conv(r.amount, d.currency); unsureN++; } }
        if (r.due >= fr.a && r.due < t && r.due <= fr.b) { late += conv(r.amount, d.currency); lateN++; } });
      if (d.overdue) overN++; });
    function cnt(fn) { return base.filter(fn).length; }
    function checksPanel() {
      if (!checks) return '<div class="ck ck-off">Checks could not be loaded. Reload the page.</div>';
      var all = checks.issues || [], from = d8(checks.from);
      if (!all.length) return '<div class="ck ck-ok"><b>All checks pass.</b> For every client, the money received in Stripe equals what the deals show as paid, and every deal adds up.</div>';
      var cash = all.filter(function (x) { return x.sev === 1; }), round = all.filter(function (x) { return x.sev !== 1; });
      function list(xs) { return "<ul>" + xs.map(function (x) { return "<li><b>" + esc(x.who || x.email) + "</b>" + (x.d ? ' <span class="when">' + d8(x.d) + "</span>" : "") + ": " + esc(x.msg) + "</li>"; }).join("") + "</ul>"; }
      return '<details class="ck ck-bad"' + (view.ckOpen ? " open" : "") + ' id="ck"><summary><b>Checks</b>: ' +
        (cash.length ? cash.length + " to fix" : "") + (cash.length && round.length ? ", " : "") + (round.length ? round.length + " under 5 $ (rounding)" : "") +
        '<span class="why">Per client: money received in Stripe against what the deals show as paid, and each deal value against its schedule</span></summary>' +
        (cash.length ? "<h4>To fix</h4>" + list(cash) : "") + (round.length ? "<h4>Under 5 $ (rounding)</h4>" + list(round) : "") +
        (ledgerMissing && ledgerMissing.length ? '<p class="when">Not checked yet: lost disputes (the Stripe key needs ' + esc(ledgerMissing.join(", ")) + ").</p>" : "") + "</details>";
    }
    function forecastPanel() {
      var got = 0, gotN = 0, gotFee = 0, past = fr.a < t, rate = feeRate();
      if (past) ledger.forEach(function (x) { if (x.date >= fr.a && x.date <= t && x.date <= fr.b) { got += conv(x.amount, x.currency); gotFee += conv(x.fee || 0, x.currency); if (x.kind === "charge") gotN++; } });
      var netEst = cell("Expected, net (est.)", dmoney(got - gotFee + sched * (1 - rate)), "after Stripe fees, at your average Stripe cost of " + (rate * 100).toFixed(1) + "%" + (past ? " (actual fees on money already in)" : ""), "big net");
      function seg(list) { return '<div class="seg mini">' + list.map(function (x) { return '<button data-a="' + x[0] + '"' + (view.ahead === x[0] ? ' class="on"' : "") + ">" + x[1] + "</button>"; }).join("") + "</div>"; }
      function cell(label, val, sub, cls) { return '<div class="fc-c' + (cls ? " " + cls : "") + '"><div class="l">' + label + '</div><div class="v">' + val + '</div><div class="s">' + sub + "</div></div>"; }
      return '<div class="fc"><div class="hd"><div><b>Cash forecast</b><span>' + shortDate(fr.a) + " to " + shortDate(fr.b) + '</span></div>' +
        '<div class="fc-pick" id="ahead"><div class="g"><span>Rolling</span>' + seg(ROLL) + '</div><div class="g"><span>Calendar</span>' + seg(CAL) + "</div></div></div>" +
        '<div class="fc-grid">' +
          // a range that starts today has nothing collected yet: Expected is the scheduled total, shown once
          cell("Expected, gross", dmoney(got + sched), (past ? "collected so far + still scheduled" : schedN + " scheduled payments, pipeline excluded"), "big") + netEst +
          (past ? cell("Collected so far", dmoney(got), gotN + " payments in Stripe") + cell("Still scheduled", dmoney(sched), schedN + " payments, pipeline excluded") : "") +
          cell("Uncertain", dmoney(unsure), unsureN + " first installments of new clients", unsureN ? "red" : "") +
          (lateN ? cell("Late in this range", dmoney(late), lateN + " overdue payments, not in Expected", "red") : "") +
        "</div></div>";
    }
    var chips = [["all", "All", base.length], ["over", "Overdue", cnt(function (d) { return state(d).k === "over"; })],
      ["due30", "Due in 30 days", cnt(function (d) { return d.next_due && d.next_due <= in30 && d.status !== "cancelled"; })],
      ["nocard", "No card on file", cnt(function (d) { return !d.card && Number(d.outstanding) > 0 && d.status !== "cancelled"; })],
      ["pipe", "Pipeline", cnt(function (d) { return state(d).k === "pipe"; })], ["paid", "Paid in full", cnt(function (d) { return state(d).k === "paid"; })],
      ["m:Canada", "Canada", cnt(function (d) { return d.market === "Canada"; })], ["m:United States", "United States", cnt(function (d) { return d.market === "United States"; })],
      ["m:Africa & international", "Africa & intl", cnt(function (d) { return d.market === "Africa & international"; })]];
    var bills = Array.from(new Set(deals.map(function (d) { return d.billing; }))).sort();
    function th(f, label, num) { return '<th data-f="' + f + '"' + (num ? ' class="num"' : "") + ">" + label + (view.sort === f ? ' <span class="arr">' + (view.dir > 0 ? "&#9650;" : "&#9660;") + "</span>" : "") + "</th>"; }
    var vs = pp ? " vs previous period" : "";
    var fxNote = "1 USD = " + fx.rate.toFixed(4) + " CAD" + (fx.live ? " (ECB" + (fx.date ? ", " + d8(fx.date) : "") + ")" : " (fixed fallback rate)");

    var rows = list.map(function (d) {
      var st = state(d), progs = (d.programs || []).map(function (x) { return x.product; }).join(" + "), other = d.currency !== view.disp;
      function cell(v) { return money(v, d.currency) + (other ? '<div class="sub">&asymp; ' + dmoney(conv(v, d.currency)) + "</div>" : ""); }
      var sd = saleDate(d);
      return '<tr class="r" data-id="' + esc(d.id) + '"><td><b>' + esc(d.name || "-") + '</b><div class="sub">' + esc(d.email) + " &middot; " + esc(d.market || "") + "</div></td>" +
        "<td>" + esc(d.product_name || d.product) + '<div class="sub">' + (progs ? "Bundle with " + esc(progs) + ". " : "") + "Starts " + d8(d.start) + "</div></td>" +
        "<td>" + (sd ? d8(sd) : d8(toTO(d.created_at))) + '<div class="sub">' + (sd ? "First payment" : "Entered, no payment yet") + "</div></td>" +
        '<td class="num money">' + cell(d.total) + '</td><td class="num money">' + cell(d.paid) + '</td><td class="num money">' + cell(d.outstanding) + "</td>" +
        '<td class="money">' + (d.next_due ? d8(d.next_due) + '<div class="sub">' + money(d.next_amount, d.currency) + (d.card ? "" : ", no card") + "</div>" : "-") + "</td>" +
        '<td><span class="badge b-' + st.k + '">' + st.t + "</span></td></tr>";
    }).join("");
    var tt = 0, tp = 0, to = 0; list.forEach(function (d) { tt += conv(d.total, d.currency); tp += conv(d.paid, d.currency); to += conv(d.outstanding, d.currency); });

    app.innerHTML =
      '<div class="controls"><div class="seg" id="presets">' + PRESETS.map(function (x) { return '<button data-p="' + x[0] + '"' + (view.preset === x[0] ? ' class="on"' : "") + ">" + x[1] + "</button>"; }).join("") + "</div>" +
      '<span class="range' + (view.preset === "range" ? " on" : "") + '"><input type="date" id="from" value="' + esc(view.from) + '"> to <input type="date" id="to" value="' + esc(view.to) + '"></span>' +
      '<span class="period">' + periodLabel(p) + "</span><span class=\"spacer\"></span>" +
      '<div class="seg" id="disp"><button data-c="CAD"' + (view.disp === "CAD" ? ' class="on"' : "") + '>CAD</button><button data-c="USD"' + (view.disp === "USD" ? ' class="on"' : "") + ">USD</button></div></div>" +
      '<div class="kpis">' +
        '<div class="kpi"><div class="l">Sales</div><div class="v">' + dmoney(s.sales) + '</div><div class="s">' + s.salesN + " deal(s)" + (sp ? delta(s.sales, sp.sales) + vs : "") + "</div></div>" +
        '<div class="kpi"><div class="l">Collected, gross</div><div class="v">' + dmoney(s.collected) + '</div><div class="s">' + s.collectedN + " payment(s)" + (sp ? delta(s.collected, sp.collected) + vs : "") + "</div>" +
          '<div class="s exact">' + (Object.keys(s.nat).sort().map(function (c) { return money(s.nat[c], c); }).join(" + ") || "Nothing received") + " in Stripe</div></div>" +
        '<div class="kpi"><div class="l">Collected, net</div><div class="v">' + (s.feesKnown ? dmoney(s.collected - s.fees) : "-") + '</div><div class="s">' +
          (s.feesKnown ? "What reaches your bank, after " + money(s.fees, view.disp) + " of Stripe fees" : "Stripe fees not read yet") + "</div></div>" +
        '<div class="kpi"><div class="l">Pipeline</div><div class="v">' + dmoney(s.pipe) + '</div><div class="s">' + s.pipeN + " deal(s) not yet a sale" + (s.pipeSigned ? ", " + s.pipeSigned + " signed with no payment yet" : "") + "</div></div>" +
        (overN ? '<div class="kpi warn"><div class="l">Overdue</div><div class="v">' + dmoney(overAmt) + '</div><div class="s">' + overN + " deal(s)</div></div>" : "") +
      "</div>" + checksPanel() + forecastPanel() + marketsPanel(p) +
      '<div class="chart"><div class="hd"><b>Sales and collected by month, in ' + view.disp + '</b><div class="legend"><span><i style="background:#c9b98f"></i>Sales</span><span><i style="background:#245741"></i>Collected</span></div></div>' + chart(p) + "</div>" +
      '<div class="bar"><input type="search" id="q" placeholder="Search a name, email or program" value="' + esc(view.q) + '">' +
      '<select id="bill"><option value="all">All billing</option>' + bills.map(function (b) { return "<option" + (view.billing === b ? " selected" : "") + ">" + esc(b) + "</option>"; }).join("") + "</select></div>" +
      '<div class="bar">' + chips.map(function (c) { return '<button class="chip' + (view.chip === c[0] ? " on" : "") + '" data-c="' + c[0] + '">' + c[1] + '<span class="n">' + c[2] + "</span></button>"; }).join("") + "</div>" +
      '<div class="tablewrap"><table><thead><tr>' + th("name", "Client") + th("start", "Enrollment") + th("date", "Deal date") + th("total", "Total deal", 1) + th("paid", "Paid", 1) + th("outstanding", "Outstanding", 1) + th("next", "Next payment") + "<th>Status</th></tr></thead><tbody>" +
      (rows || '<tr><td colspan="8" class="empty">No deal in this period.</td></tr>') + "</tbody>" +
      (list.length ? '<tfoot><tr><td colspan="3">' + list.length + " deal(s), in " + view.disp + '</td><td class="num money">' + dmoney(tt) + '</td><td class="num money">' + dmoney(tp) + '</td><td class="num money">' + dmoney(to) + "</td><td colspan=\"2\"></td></tr></tfoot>" : "") +
      "</table></div>" +
      '<p class="note">Collected, gross: money actually received in Stripe in the period (charges, less refunds), read from Stripe every 30 minutes, days counted in Toronto time; payments made outside Stripe are not counted. Collected, net: gross less the Stripe fees on those payments, what reaches your bank. Net est. in the forecast: scheduled payments less your average Stripe cost over the last 180 days. Pipeline: deals entered in the period that are not yet a sale. Sales: a deal counts on the date it has both a signed agreement and its first payment received in Stripe, at full value (deals entered before the e-signature go-live count as signed once paid). Cash forecast: for the range you pick (rolling ranges start today, calendar ranges are whole months or quarters), money already collected in Stripe in the range plus unpaid payments still scheduled in it, on every deal except the pipeline (no payment and no signature); until a new client pays his first installment (a deposit does not count), the payments up to and including it are flagged as uncertain; upgrades and upsells from clients who have already paid installments in Stripe are not. Overdue: every open deal, counted from today. The table lists the deals whose deal date falls in the period. Market: CAD deals are Canada; USD deals are United States or Africa and international, from the client&#39;s booking time zone. Amounts are converted at ' + fxNote + "; the table also shows each deal in its own currency.</p>";

    var ck = document.getElementById("ck"); if (ck) ck.addEventListener("toggle", function () { view.ckOpen = ck.open; });
    app.querySelectorAll("#presets button").forEach(function (b) { b.onclick = function () { view.preset = b.getAttribute("data-p");
      if (view.preset === "range" && !view.from) { view.from = todayISO().slice(0, 8) + "01"; view.to = todayISO(); } savePrefs(); render(); }; });
    var f = document.getElementById("from"), tto = document.getElementById("to");
    if (f) f.onchange = function () { view.from = f.value; savePrefs(); render(); };
    if (tto) tto.onchange = function () { view.to = tto.value; savePrefs(); render(); };
    app.querySelectorAll("#ahead button").forEach(function (b) { b.onclick = function () { view.ahead = b.getAttribute("data-a"); savePrefs(); render(); }; });
    app.querySelectorAll("#disp button").forEach(function (b) { b.onclick = function () { view.disp = b.getAttribute("data-c"); savePrefs(); render(); }; });
    var q = document.getElementById("q");
    q.oninput = function () { view.q = q.value; var pos = q.selectionStart; render(); var n = document.getElementById("q"); n.focus(); n.setSelectionRange(pos, pos); };
    document.getElementById("bill").onchange = function () { view.billing = this.value; render(); };
    app.querySelectorAll(".chip").forEach(function (b) { b.onclick = function () { view.chip = b.getAttribute("data-c"); render(); }; });
    app.querySelectorAll("th[data-f]").forEach(function (h) { h.onclick = function () { var k = h.getAttribute("data-f"); if (view.sort === k) view.dir = -view.dir; else { view.sort = k; view.dir = (k === "date" ? -1 : 1); } render(); }; });
    app.querySelectorAll("tr.r").forEach(function (tr) { tr.onclick = function () { open(tr.getAttribute("data-id")); }; });
  }

  // ---- drawer ----
  var drawer = document.getElementById("drawer"), scrim = document.getElementById("scrim");
  function close() { drawer.classList.remove("on"); scrim.classList.remove("on"); drawer.setAttribute("aria-hidden", "true"); }
  scrim.onclick = close;
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") close(); });

  function open(id) {
    var d = deals.filter(function (x) { return x.id === id; })[0]; if (!d) return;
    var s = state(d), t = todayISO(), pct = d.total ? Math.min(100, Math.round(Number(d.paid) / Number(d.total) * 100)) : 0, other = d.currency !== view.disp;
    function m2(v) { return money(v, d.currency) + (other ? '<div class="sub">&asymp; ' + dmoney(conv(v, d.currency)) + "</div>" : ""); }
    var rows = (d.rows || []).map(function (r) {
      var late = r.status === "Pending" && r.due && r.due < t, st;
      if (r.status === "Paid") st = '<span class="badge b-ok">Paid</span>';   // Dec 6, 2026: a paid row carries no date (upgrades roll earlier payments into one row); real dates are in Stripe
      else if (r.status === "Waived") st = '<span class="badge b-none">Waived</span>';
      else if (r.failed_at) st = '<span class="badge b-over">Failed</span><div class="err">' + esc(r.last_error || "") + (r.next_attempt_on ? "<br>Retry " + d8(r.next_attempt_on) : "") + "</div>";
      else st = '<span class="badge ' + (late ? "b-over" : "b-pipe") + '">' + (late ? "Overdue" : "Scheduled") + "</span>";
      return "<tr" + (late ? ' class="late"' : "") + "><td>" + esc(r.label || (r.kind === "deposit" ? "Deposit" : "Payment " + r.n)) + "</td><td>" + d8(r.due) + '</td><td class="num money">' + (Number(r.credit) > 0
        ? money(Number(r.amount) - Number(r.credit), d.currency) + '<div class="credit-sub">' + money(r.amount, d.currency) + " less " + money(r.credit, d.currency) + " referral credit</div>"
        : money(r.amount, d.currency)) + "</td><td>" + st + "</td></tr>";
    }).join("");
    if (Number(d.deposit_outside) > 0) rows = "<tr><td>Deposit (paid at registration)</td><td>" + d8(toTO(d.deposit_date)) + '</td><td class="num money">' + money(d.deposit_outside, d.currency) + '</td><td><span class="badge b-ok">Paid</span></td></tr>' + rows;
    var progs = (d.programs || []).map(function (x) { return "<div>" + esc(x.name || x.product) + ", starts " + d8(x.start) + "</div>"; }).join("");
    var sd = saleDate(d);
    drawer.innerHTML = '<div class="dh"><h2>' + esc(d.name || d.email) + '</h2><div class="sub">' + esc(d.email) + (d.phone ? " &middot; " + esc(d.phone) : "") + '</div><button class="x" aria-label="Close">&times;</button></div>' +
      '<div class="db"><div class="sec"><span class="badge b-' + s.k + '">' + s.t + "</span>" +
        '<div class="prog"><i style="width:' + pct + '%"></i></div>' +
        '<div class="tri"><div><div class="l">Total deal</div><div class="v">' + m2(d.total) + '</div></div><div><div class="l">Paid</div><div class="v">' + m2(d.paid) +
        '</div></div><div><div class="l">Outstanding</div><div class="v">' + m2(d.outstanding) + "</div></div></div></div>" +
      '<div class="sec"><h3>Enrollment</h3><div class="grid2">' +
        '<div class="k">Program</div><div>' + esc(d.product_name || d.product) + (d.self_paced ? " (self-paced)" : "") + "</div>" +
        '<div class="k">Start</div><div>' + d8(d.start) + "</div>" +
        (progs ? '<div class="k">Also in the bundle</div><div>' + progs + "</div>" : "") +
        '<div class="k">Deal date</div><div>' + (sd ? d8(sd) + " (first payment)" : "No payment yet (pipeline)") + "</div>" +
        '<div class="k">Entered</div><div>' + d8(toTO(d.created_at)) + "</div>" +
        '<div class="k">Agreement</div><div>' + (d.signed_at ? "Signed " + d8(toTO(d.signed_at)) : "Not signed yet (or signed before Dec 2026)") + "</div>" +
        '<div class="k">Status</div><div>' + esc(d.status || "-") + (d.delivery_status ? ", delivery " + esc(d.delivery_status) : "") + "</div>" +
        '<div class="k">Language</div><div>' + esc(d.language || "-") + "</div></div></div>" +
      '<div class="sec"><h3>Billing</h3><div class="grid2">' +
        '<div class="k">System</div><div>' + esc(d.billing) + (d.stripe_sub ? '<div class="sub">' + esc(d.stripe_sub) + "</div>" : "") + "</div>" +
        '<div class="k">Currency</div><div>' + esc(d.currency) + "</div>" +
        '<div class="k">Market</div><div>' + esc(d.market || "-") + (d.tz ? '<div class="sub">From booking time zone ' + esc(d.tz) + "</div>" : "") + "</div>" +
        '<div class="k">Card on file</div><div>' + (d.card ? esc(d.card) : "None yet: reminders carry a pay link") + "</div>" +
        '<div class="k">Frequency</div><div>' + esc(d.frequency || "-") + "</div>" +
        '<div class="k">Next payment</div><div>' + (d.next_due ? d8(d.next_due) + ", " + money(d.next_amount, d.currency) : "None") + "</div></div></div>" +
      '<div class="sec"><h3>Payment schedule</h3><table class="pay"><thead><tr><th>Payment</th><th>Due</th><th class="num">Amount</th><th>Status</th></tr></thead><tbody>' +
        (rows || '<tr><td colspan="4" class="empty">No payment on record.</td></tr>') + "</tbody></table>" +
        (d.billing === "v8" && (d.rows || []).some(function (r) { return r.status === "Pending"; }) ? '<button class="rbtn ghost" id="schOpen" style="margin-top:10px">Edit schedule</button><div id="schForm"></div>' : "") + "</div>" +
      '<div class="sec"><h3>Referral credits</h3><div id="refList" class="note" style="margin-top:0">Loading...</div>' +
        '<button class="rbtn ghost" id="refOpen" style="margin-top:10px">Add referral credit</button><div id="refForm"></div></div></div>';
    drawer.querySelector(".x").onclick = close;
    referralSection(d);
    if (document.getElementById("schOpen")) scheduleSection(d);
    drawer.classList.add("on"); scrim.classList.add("on"); drawer.setAttribute("aria-hidden", "false"); drawer.scrollTop = 0;
  }

  // ---- referral credit (Dec 7, 2026): credit on the referrer's next payment(s) + thank-you email ----
  var reopenId = null;
  function rpc(name, body) {
    return fetch(SB + "/rest/v1/rpc/" + name, { method: "POST", headers: { apikey: ANON, Authorization: "Bearer " + ANON, "Content-Type": "application/json" }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error((j && (j.message || j.hint)) || ("Error " + r.status)); return j; }); });
  }
  function niceName(n) {
    return String(n || "").trim().split(/\s+/).map(function (w) {
      return w.length > 1 && w === w.toUpperCase() ? w.charAt(0) + w.slice(1).toLowerCase() : w; }).join(" ");
  }
  function referralSection(d) {
    var list = document.getElementById("refList"), btn = document.getElementById("refOpen"), box = document.getElementById("refForm"), opts = null;
    rpc("deals_referral_options", { p_key: key(), p_engagement: d.id }).then(function (o) {
      opts = o;
      var cr = (o.credits || []).map(function (c) { return "<div>" + money(c.amount, c.currency) + (c.referee ? " for referring " + esc(c.referee) : "") + ", " + d8(toTO(c.at)) + "</div>"; }).join("");
      list.innerHTML = (cr || "No referral credit yet.") + (Number(o.credit_left) > 0 ? '<div style="margin-top:4px"><b>Credit not used yet: ' + money(o.credit_left, o.currency) + "</b></div>" : "");
      if (o.subscription_only) { btn.disabled = true; list.innerHTML += '<div class="err" style="margin-top:6px">This client is still on an old Stripe subscription: ask Claude to move the deal to v8 before adding a credit.</div>'; }
    }).catch(function (e) { list.innerHTML = '<span class="err">' + esc(e.message) + "</span>"; btn.disabled = true; });
    btn.onclick = function () {
      if (!opts) return;
      btn.style.display = "none";
      var cands = (opts.candidates || []).filter(function (c) { return !c.credited; });
      box.innerHTML = '<div class="rform">' +
        '<label for="rSearch">Referee (the client they referred)</label><input id="rSearch" placeholder="Type a name to filter">' +
        '<select id="rRef" size="6" style="margin-top:6px"></select>' +
        '<label for="rName">Referee name in the email</label><input id="rName" placeholder="Full name">' +
        '<div class="two"><div><label for="rAmt">Credit</label><input id="rAmt" type="number" min="1" step="1" value="' + Number(opts.default_amount || 200) + '"></div>' +
        '<div><label for="rCur">Currency</label><select id="rCur"><option' + (opts.currency === "CAD" ? " selected" : "") + '>CAD</option><option' + (opts.currency === "USD" ? " selected" : "") + ">USD</option></select></div></div>" +
        '<label class="chk"><input type="checkbox" id="rSend" checked> Send the thank-you email to ' + esc(opts.referrer.name) + " (" + esc(opts.referrer.language) + ")</label>" +
        '<div class="acts"><button class="rbtn ghost" id="rPrev">Preview the email</button><button class="rbtn" id="rSave">Save the credit</button><button class="rbtn ghost" id="rCancel">Cancel</button></div>' +
        '<div id="rMsg" class="rmsg"></div><div id="rPrevBox"></div></div>';
      var sel = document.getElementById("rRef"), q = document.getElementById("rSearch"), nm = document.getElementById("rName"),
          amt = document.getElementById("rAmt"), cur = document.getElementById("rCur"), send = document.getElementById("rSend"),
          save = document.getElementById("rSave"), msg = document.getElementById("rMsg"), pv = document.getElementById("rPrevBox");
      function fill() {
        var f = q.value.trim().toLowerCase();
        sel.innerHTML = cands.filter(function (c) { return !f || String(c.name).toLowerCase().indexOf(f) >= 0; }).map(function (c) {
          return '<option value="' + c.engagement_id + '" data-name="' + esc(niceName(c.name)) + '">' + esc(c.name) + "</option>"; }).join("");
      }
      var previewed = false;
      function dirty() { previewed = false; save.disabled = false; save.textContent = "Save the credit"; pv.innerHTML = ""; msg.textContent = ""; msg.className = "rmsg"; }
      fill(); q.oninput = fill;
      sel.onchange = function () { var o = sel.options[sel.selectedIndex]; if (o) nm.value = o.getAttribute("data-name") || ""; dirty(); };
      [nm, amt, cur, send].forEach(function (el) { el.oninput = dirty; el.onchange = dirty; });
      document.getElementById("rCancel").onclick = function () { box.innerHTML = ""; btn.style.display = ""; };
      function check() {
        if (!sel.value) { msg.className = "rmsg bad"; msg.textContent = "Pick the referee in the list."; return false; }
        if (!(Number(amt.value) > 0)) { msg.className = "rmsg bad"; msg.textContent = "Enter a credit above 0."; return false; }
        if (!nm.value.trim()) { msg.className = "rmsg bad"; msg.textContent = "Enter the referee's name for the email."; return false; }
        return true;
      }
      function preview() {
        if (!check()) return;
        msg.className = "rmsg"; msg.textContent = "Building the preview...";
        rpc("deals_referral_preview", { p_key: key(), p_engagement: d.id, p_amount: Number(amt.value), p_currency: cur.value, p_referee_name: nm.value.trim() }).then(function (m) {
          if (m.error) throw new Error(m.error);
          msg.className = "rmsg"; msg.innerHTML = "Where the credit goes: " + m.applied;
          pv.innerHTML = send.checked ? '<div class="rprev"><div class="sb"><b>To:</b> ' + esc(m.to_email) + "<br><b>Subject:</b> " + esc(m.subject) + '</div><iframe id="rFrame" title="Email preview"></iframe></div>' : "";
          if (send.checked) document.getElementById("rFrame").srcdoc = m.html;
          save.disabled = false; previewed = true;
          save.textContent = send.checked ? "Confirm: save and send" : "Confirm: save (no email)";
          save.scrollIntoView({ behavior: "smooth", block: "center" });
        }).catch(function (e) { msg.className = "rmsg bad"; msg.textContent = e.message; });
      }
      document.getElementById("rPrev").onclick = preview;
      save.onclick = function () {
        if (!check()) return;
        if (!previewed) { preview(); return; }   // the email is always seen before it goes out
        save.disabled = true; msg.className = "rmsg"; msg.textContent = "Saving...";
        rpc("deals_referral_add", { p_key: key(), p_engagement: d.id, p_referee: sel.value, p_amount: Number(amt.value), p_currency: cur.value,
                                    p_referee_name: nm.value.trim(), p_send: send.checked, p_note: null }).then(function (r) {
          pv.innerHTML = "";
          msg.className = "rmsg ok";
          msg.innerHTML = "Credit saved. " + esc(r.applied ? r.applied.replace(/<[^>]+>/g, "") : "") + (r.email_queued ? " The thank-you email goes out within 2 minutes." : " No email sent.");
          reopenId = d.id; load();
        }).catch(function (e) { save.disabled = false; msg.className = "rmsg bad"; msg.textContent = e.message; });
      };
    };
  }

  // ---- schedule editor (Dec 8, 2026): change dates and amounts of the payments left, add or remove one; the total left must not change ----
  function scheduleSection(d) {
    var btn = document.getElementById("schOpen"), box = document.getElementById("schForm");
    btn.onclick = function () {
      btn.style.display = "none"; box.innerHTML = '<div class="rform">Loading...</div>';
      rpc("deals_schedule_get", { p_key: key(), p_engagement: d.id }).then(function (g) {
        if (!g.editable) { box.innerHTML = '<div class="rform"><span class="err">' + esc(g.reason || "This deal cannot be edited.") + "</span></div>"; return; }
        var today = g.today, cur = g.currency, paid = [], ed = [];
        (g.rows || []).forEach(function (r) {
          if (r.status === "Pending") ed.push({ id: r.id, label: r.label, due: r.due, amount: Number(r.amount), od: r.due, oa: Number(r.amount), lock: r.lock_amount || null, credit: Number(r.credit || 0), remove: false });
          else paid.push(r);
        });
        var must = ed.reduce(function (s, r) { return s + r.oa; }, 0), checked = false;
        function r2(v) { return Math.round(Number(v) * 100) / 100; }
        function left() { return r2(ed.reduce(function (s, r) { return s + (r.remove ? 0 : (Number(r.amount) || 0)); }, 0)); }
        function draw() {
          var trs = paid.map(function (r) { return '<tr class="paid"><td>' + esc(r.label || "Payment") + "</td><td>" + d8(r.due) + '</td><td class="num">' + money(r.amount, cur) + "</td><td>" + esc(r.status) + "</td></tr>"; }).join("") +
            ed.map(function (r, i) {
              if (r.remove) return '<tr class="gone"><td>' + esc(r.label || "New payment") + "</td><td>" + d8(r.due) + '</td><td class="num">' + money(r.amount, cur) + '</td><td><button class="rbtn ghost" data-undo="' + i + '" style="padding:4px 8px">Undo</button></td></tr>';
              return "<tr><td>" + esc(r.label || "New payment") + (r.credit > 0 ? '<div class="credit-sub">' + money(r.credit, cur) + " referral credit</div>" : "") + "</td>" +
                '<td><input type="date" data-d="' + i + '" value="' + esc(r.due || "") + '" min="' + (r.od && r.od < today ? r.od : today) + '"' + (r.id && r.due !== r.od ? ' class="chg"' : "") + "></td>" +
                '<td class="num"><input class="amt' + (r.id && Number(r.amount) !== r.oa ? " chg" : "") + '" type="number" step="0.01" min="0.01" data-a="' + i + '" value="' + r.amount + '"' + (r.lock ? ' disabled title="' + esc(r.lock) + '"' : "") + ">" + (r.lock ? '<div class="lock">' + esc(r.lock) + "</div>" : "") + "</td>" +
                "<td>" + (r.lock ? "" : '<button class="rm" title="Remove this payment" data-rm="' + i + '">&times;</button>') + "</td></tr>";
            }).join("");
          var L = left(), diff = r2(L - must);
          box.innerHTML = '<div class="rform"><table class="sch" style="width:100%"><tbody>' + trs + "</tbody></table>" +
            '<div class="acts" style="margin-top:8px"><button class="rbtn ghost" id="schAdd">Add a payment</button></div>' +
            '<div class="schshift">Move dates by <input type="number" id="schDays" step="1" placeholder="days"> days, from <select id="schFrom">' +
              ed.map(function (r, i) { return r.remove ? "" : '<option value="' + i + '">' + esc(r.label || "New payment") + " (" + d8(r.due) + ")</option>"; }).join("") +
              '</select> onward <button class="rbtn ghost" id="schShift" style="padding:6px 10px">Apply</button></div>' +
            '<div class="schsum' + (Math.abs(diff) > 0.004 ? " bad" : "") + '">Payments left: <b>' + money(L, cur) + "</b>. They must add up to " + money(must, cur) +
              (Math.abs(diff) > 0.004 ? ". Difference: " + (diff > 0 ? "+" : "-") + money(Math.abs(diff), cur) : ". Adds up.") + "</div>" +
            '<label for="schNote">Note (why, for the log)</label><input id="schNote" placeholder="Optional" value="' + esc(noteVal) + '">' +
            '<div class="acts"><button class="rbtn" id="schSave">Check the changes</button><button class="rbtn ghost" id="schCancel">Cancel</button></div>' +
            '<div id="schMsg" class="rmsg"></div><div id="schRes" class="schres"></div></div>';
          box.querySelectorAll("input[data-d]").forEach(function (el) { el.onchange = function () { ed[+el.getAttribute("data-d")].due = el.value; dirty(); }; });
          box.querySelectorAll("input[data-a]").forEach(function (el) { el.onchange = function () { ed[+el.getAttribute("data-a")].amount = r2(el.value); dirty(); }; });
          box.querySelectorAll("button[data-rm]").forEach(function (b) { b.onclick = function () { var i = +b.getAttribute("data-rm"); if (ed[i].id) ed[i].remove = true; else ed.splice(i, 1); dirty(); }; });
          box.querySelectorAll("button[data-undo]").forEach(function (b) { b.onclick = function () { ed[+b.getAttribute("data-undo")].remove = false; dirty(); }; });
          document.getElementById("schAdd").onclick = function () {
            var last = ed.filter(function (r) { return !r.remove && r.due; }).map(function (r) { return r.due; }).sort().pop() || today;
            ed.push({ id: null, label: null, due: addDays(last < today ? today : last, 14), amount: 0, od: null, oa: 0, lock: null, credit: 0, remove: false }); dirty();
          };
          document.getElementById("schShift").onclick = function () {
            var n = parseInt(document.getElementById("schDays").value, 10), from = +document.getElementById("schFrom").value;
            if (!n) return;
            var start = ed[from] && ed[from].due;
            ed.forEach(function (r) { if (!r.remove && r.due && start && r.due >= start) r.due = addDays(r.due, n); }); dirty();
          };
          document.getElementById("schCancel").onclick = function () { box.innerHTML = ""; btn.style.display = ""; };
          document.getElementById("schSave").onclick = save;
          document.getElementById("schNote").oninput = function () { noteVal = this.value; };
          if (checked && lastRes) showRes(lastRes);
        }
        var lastRes = null, noteVal = "";
        function dirty() { checked = false; lastRes = null; draw(); }
        function payload() { return ed.map(function (r) { return { id: r.id, due: r.due, amount: r.remove ? r.oa : r.amount, remove: r.remove }; }); }
        function showRes(res) {
          var msg = document.getElementById("schMsg"), out = document.getElementById("schRes"), sv = document.getElementById("schSave");
          if (res.nothing) { msg.className = "rmsg"; msg.textContent = "Nothing changed."; return; }
          msg.className = "rmsg"; msg.textContent = "Check the new schedule, then confirm.";
          out.innerHTML = "<b>Changes</b><ul>" + (res.changes || []).map(function (c) { return "<li>" + esc(c) + "</li>"; }).join("") + "</ul>" +
            '<b>New schedule</b><table class="pay" style="margin-top:4px"><tbody>' + (res.rows || []).map(function (r) {
              return "<tr><td>" + esc(r.label || "Payment") + "</td><td>" + d8(r.due) + '</td><td class="num money">' + money(r.amount, cur) + "</td><td>" + esc(r.status === "Pending" ? "Scheduled" : r.status) + "</td></tr>"; }).join("") + "</tbody></table>" +
            '<div class="note">Reminders and charges follow the new dates and amounts automatically. The client is not emailed about the change.</div>';
          sv.textContent = "Confirm: save the schedule";
          sv.scrollIntoView({ behavior: "smooth", block: "center" });
        }
        function save() {
          var msg = document.getElementById("schMsg"), sv = document.getElementById("schSave");
          if (Math.abs(r2(left() - must)) > 0.004) { msg.className = "rmsg bad"; msg.textContent = "The payments left must add up to " + money(must, cur) + " before you can save."; return; }
          if (ed.some(function (r) { return !r.remove && (!r.due || !(Number(r.amount) > 0)); })) { msg.className = "rmsg bad"; msg.textContent = "Every payment needs a date and an amount above 0 (or remove it)."; return; }
          var note = noteVal;
          sv.disabled = true; msg.className = "rmsg"; msg.textContent = checked ? "Saving..." : "Checking...";
          rpc("deals_schedule_save", { p_key: key(), p_engagement: d.id, p_rows: payload(), p_note: note || null, p_dry: !checked }).then(function (res) {
            sv.disabled = false;
            if (!checked) { if (res.nothing) { msg.textContent = "Nothing changed."; return; } checked = true; lastRes = res; showRes(res); return; }
            msg.className = "rmsg ok"; msg.textContent = "Schedule saved."; document.getElementById("schRes").innerHTML = "";
            reopenId = d.id; load();
          }).catch(function (e) { sv.disabled = false; msg.className = "rmsg bad"; msg.textContent = e.message; });
        }
        draw();
      }).catch(function (e) { box.innerHTML = '<div class="rform"><span class="err">' + esc(e.message) + "</span></div>"; });
    };
  }

  load();
})();
</script>
</body>
</html>
