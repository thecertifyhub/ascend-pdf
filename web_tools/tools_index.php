<?php header("Cache-Control: no-cache, no-store, must-revalidate"); header("X-Robots-Tag: noindex, nofollow"); ?>
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Tools | Ascend Leadership Group</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600;9..40,700&family=Fraunces:opsz,wght@9..144,600&display=swap" rel="stylesheet">
<style>
  /* Tools dashboard, Dec 6, 2026 redesign (approved mockup): deep green side menu, pinned tools, one color per section */
  :root { --rail:#12291F; --ink:#14261E; --body:#5F635C; --muted:#6B6F68; --ground:#F5F3EC; --card:#FFFFFF; --line:#E6E2D6;
          --gold:#FDB338; --green:#245741; --red:#B23B2E; }
  * { box-sizing:border-box; }
  html, body { margin:0; }
  body { font-family:'DM Sans', -apple-system, BlinkMacSystemFont, sans-serif; background:var(--ground); color:var(--ink); font-size:14px; line-height:1.45; }
  a { color:inherit; text-decoration:none; }
  button, input, select { font:inherit; }
  .shell { display:flex; flex-wrap:wrap; min-height:100vh; }
  /* side menu */
  aside { flex:1 1 248px; max-width:100%; padding:26px 18px; background:var(--rail); color:#fff; display:flex; flex-direction:column; gap:26px; }
  .brand { display:flex; align-items:center; gap:12px; padding:0 8px; }
  .mark { display:inline-flex; width:40px; height:40px; border-radius:11px; background:var(--gold); color:var(--rail); align-items:center; justify-content:center; font:600 22px/1 'Fraunces', Georgia, serif; }
  .brand b { display:block; font:600 17px/1.1 'Fraunces', Georgia, serif; }
  .brand small { display:block; font-size:12px; color:#9FBCAD; margin-top:3px; }
  nav { display:flex; flex-direction:column; gap:4px; }
  .nav { display:flex; align-items:center; gap:12px; padding:10px 12px; border-radius:10px; font:500 14px/1.2 'DM Sans', sans-serif; color:#C9DCD1; min-height:44px; }
  .nav:hover { background:rgba(255,255,255,.08); color:#fff; }
  .nav.on { background:rgba(255,255,255,.12); color:#fff; }
  .nav .c { margin-left:auto; font-size:12px; opacity:.75; }
  .who { margin-top:auto; padding:14px; border-radius:14px; background:rgba(255,255,255,.06); }
  .who small { display:block; font-size:12px; color:#9FBCAD; }
  .who b { display:block; margin-top:4px; font:600 14px/1.3 'DM Sans', sans-serif; }
  .who span { display:block; margin-top:2px; font-size:12px; color:#C9DCD1; }
  /* main */
  main { flex:999 1 640px; min-width:0; padding:34px clamp(18px, 4vw, 52px) 64px; }
  .wrap { max-width:1120px; margin:0 auto; display:flex; flex-direction:column; gap:34px; }
  .top { display:flex; flex-wrap:wrap; align-items:flex-end; gap:18px; }
  .hello { flex:1 1 320px; }
  .hello p { margin:0; font-size:13px; font-weight:600; letter-spacing:.06em; text-transform:uppercase; color:var(--muted); }
  .hello h1 { margin:6px 0 0; font:600 38px/1.1 'Fraunces', Georgia, serif; color:var(--rail); }
  .search { flex:1 1 300px; max-width:420px; display:flex; align-items:center; gap:10px; height:48px; padding:0 16px; background:#fff; border:1px solid var(--line); border-radius:14px; color:var(--muted); }
  .search:focus-within { border-color:#B9CDBF; box-shadow:0 0 0 3px rgba(36,87,65,.12); }
  .search input { flex:1; min-width:0; border:0; outline:0; font-size:15px; background:transparent; color:var(--ink); }
  .kbd { font:600 11px/1 'DM Sans', sans-serif; border:1px solid #DAD6CA; padding:4px 6px; border-radius:6px; }
  .editbtn { display:inline-flex; align-items:center; gap:8px; height:48px; padding:0 18px; border-radius:14px; border:1px solid var(--rail); background:transparent; color:var(--rail); font-weight:600; cursor:pointer; }
  .editbtn.on { background:var(--rail); color:#fff; }
  .shead { display:flex; align-items:center; gap:12px; margin:0 0 14px; flex-wrap:wrap; scroll-margin-top:20px; }
  .shead h2 { margin:0; font:600 20px/1.2 'Fraunces', Georgia, serif; color:var(--ink); }
  .shead .n { font:600 12px/1 'DM Sans', sans-serif; padding:5px 9px; border-radius:99px; }
  .shead .sub { font-size:13px; color:var(--muted); margin-left:auto; }
  .pinhead { display:flex; align-items:center; gap:10px; margin:0 0 14px; color:#875700; }
  .pinhead h2 { margin:0; font:600 13px/1 'DM Sans', sans-serif; letter-spacing:.08em; text-transform:uppercase; }
  .grid, .shares { align-items:start; }
  .grid { display:grid; grid-template-columns:repeat(auto-fill, minmax(min(100%, 300px), 1fr)); gap:12px; }
  .pins { display:grid; grid-template-columns:repeat(auto-fill, minmax(min(100%, 230px), 1fr)); gap:14px; }
  .shares { display:grid; grid-template-columns:repeat(auto-fill, minmax(min(100%, 460px), 1fr)); gap:12px; }
  .tile { flex:none; display:inline-flex; align-items:center; justify-content:center; width:44px; height:44px; border-radius:12px; }
  .tile.sm { width:34px; height:34px; border-radius:10px; }
  .tile.lg { width:52px; height:52px; border-radius:14px; }
  .card, .row { position:relative; display:flex; align-items:center; gap:14px; padding:14px 16px; background:var(--card); border:1px solid var(--line); border-radius:14px; min-height:72px; transition:border-color .15s, box-shadow .15s, transform .15s; }
  a.card:hover, .row[data-open]:hover, a.pin:hover { border-color:#B9CDBF; box-shadow:0 8px 24px -12px rgba(20,38,30,.25); transform:translateY(-1px); }
  a.card:focus-visible, a.pin:focus-visible, .row:focus-visible, button:focus-visible { outline:3px solid rgba(36,87,65,.35); outline-offset:2px; }
  .row[data-open] { cursor:pointer; }
  .txt { flex:1; min-width:0; }
  .t { display:block; font:600 15px/1.3 'DM Sans', sans-serif; color:var(--ink); }
  .d { display:block; margin-top:3px; font:400 13px/1.4 'DM Sans', sans-serif; color:var(--body); }
  .go { color:#8E928A; flex:none; display:inline-flex; }
  a.card:hover .go, a.pin:hover .go { color:var(--green); }
  .tag { margin-left:8px; font:600 11px/1 'DM Sans', sans-serif; color:#2B5784; background:#E3ECF7; padding:3px 7px; border-radius:99px; vertical-align:2px; white-space:nowrap; }
  .missing { background:transparent; border-style:dashed; }
  .set { font:600 13px/1 'DM Sans', sans-serif; color:#875700; background:none; border:0; cursor:pointer; padding:8px 0; }
  .pin { display:block; padding:20px; background:var(--card); border:1px solid var(--line); border-radius:18px; transition:border-color .15s, box-shadow .15s, transform .15s; }
  .pin .top2 { display:flex; justify-content:space-between; align-items:flex-start; }
  .pin .t { margin-top:18px; font-size:17px; line-height:1.25; }
  .pin .d { margin-top:4px; }
  .pin .sec { display:block; margin-top:14px; font:600 12px/1 'DM Sans', sans-serif; letter-spacing:.04em; text-transform:uppercase; }
  .lang { font:600 11px/1 'DM Sans', sans-serif; color:#55554F; border:1px solid #DAD6CA; padding:4px 7px; border-radius:6px; }
  .copy { display:inline-flex; align-items:center; gap:6px; min-height:40px; padding:0 15px; border-radius:99px; border:0; background:var(--ink); color:#fff; font:600 13px/1 'DM Sans', sans-serif; cursor:pointer; white-space:nowrap; }
  .copy:hover { background:var(--green); }
  .copy.done { background:var(--green); }
  .edit { border:0; background:#E1EFE6; color:var(--green); border-radius:8px; padding:6px 10px; font:600 12px 'DM Sans', sans-serif; cursor:pointer; flex:none; min-height:32px; }
  .add { margin-top:10px; border:1px dashed #CFC9BA; background:transparent; color:var(--body); border-radius:12px; padding:10px 14px; font-weight:600; cursor:pointer; }
  .empty { color:var(--muted); padding:30px 0; text-align:center; }
  /* edit form */
  form.ed { flex:1; display:flex; flex-direction:column; gap:8px; }
  form.ed label { font-size:11.5px; color:var(--muted); font-weight:600; text-transform:uppercase; letter-spacing:.4px; }
  form.ed input[type=text], form.ed input[type=url], form.ed select { width:100%; padding:8px 10px; border:1px solid #D8D3C5; border-radius:8px; font-size:13.5px; background:#fff; }
  form.ed .r { display:flex; gap:10px; flex-wrap:wrap; } form.ed .r > div { flex:1 1 140px; }
  form.ed .chk { display:flex; align-items:center; gap:8px; text-transform:none; letter-spacing:0; font-size:13.5px; color:var(--ink); font-weight:500; }
  form.ed .err { color:var(--red); font-size:12.5px; min-height:16px; }
  .btn { border:0; border-radius:9px; padding:9px 14px; font-weight:700; font-size:13px; cursor:pointer; }
  .btn.green { background:var(--green); color:#fff; } .btn.ghost { background:transparent; border:1px solid var(--line); color:var(--body); }
  .btn.danger { background:transparent; border:1px solid #E9C6C0; color:var(--red); margin-left:auto; }
  /* key gate */
  .gate { max-width:420px; margin:80px auto; background:#fff; border:1px solid var(--line); border-radius:16px; padding:28px; }
  .gate h2 { font:600 22px 'Fraunces', Georgia, serif; color:var(--rail); margin:0 0 8px; }
  .gate p { color:var(--body); margin:0 0 14px; }
  .gate input { width:100%; padding:11px 12px; border:1px solid #D8D3C5; border-radius:10px; margin-bottom:12px; }
  @media (max-width:700px) { aside { padding:18px 14px; gap:16px; } nav { flex-direction:row; flex-wrap:wrap; } .nav { flex:1 1 140px; } .who { display:none; } .hello h1 { font-size:30px; } }
</style>
</head>
<body>
<div class="shell" id="shell"><main><div class="wrap"><p class="empty">Loading the tools...</p></div></main></div>
<script>
(function () {
  var SB = "https://jbncsigalbtfwkxpgwso.supabase.co";
  var ANON = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImpibmNzaWdhbGJ0ZndreHBnd3NvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzcyMDUxODcsImV4cCI6MjA5Mjc4MTE4N30.KML-1uKz7J0YYy0Z3Y8VHZhcrPRd9AR8PqdqbUaP9LY";
  var ORDER = ["Daily tools", "Deals and billing", "Programs", "Links to share", "Other"];
  // one color per section (tile background, icon color) and the section's own icon
  var SEC = { "Daily tools": ["#E3ECF7", "#2B5784", "bell"], "Deals and billing": ["#E1EFE6", "#245741", "chart"], "Programs": ["#EEE6F5", "#6A4689", "cap"],
              "Links to share": ["#FBEFD6", "#875700", "copy"], "Other": ["#ECEBE5", "#55554F", "spark"] };
  function sec(n) { return SEC[n] || SEC.Other; }
  var I = {
    bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
    msg: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    send: '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
    compass: '<circle cx="12" cy="12" r="10"/><path d="m16.2 7.8-2.1 6.3-6.3 2.1 2.1-6.3z"/>',
    phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/>',
    book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V2H6.5A2.5 2.5 0 0 0 4 4.5z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/>',
    sign: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M8 17c1.5-1 2.5-3 3.5-3s.5 2 1.5 2 1.5-1 2.5-1"/>',
    chart: '<path d="M3 3v18h18"/><path d="M8 17v-5"/><path d="M13 17V8"/><path d="M18 17V9"/>',
    building: '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M9 22v-4h6v4"/><path d="M8 6h.01M16 6h.01M12 6h.01M8 10h.01M16 10h.01M12 10h.01M8 14h.01M16 14h.01M12 14h.01"/>',
    pen: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    cal: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
    cap: '<path d="M22 10 12 5 2 10l10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/>',
    spark: '<path d="M12 3l1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2z"/>',
    copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    map: '<path d="M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3z"/><path d="M9 3v15M15 6v15"/>',
    mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/>',
    video: '<rect x="2" y="6" width="14" height="12" rx="2"/><path d="m22 8-6 4 6 4z"/>',
    file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
    arrow: '<path d="M7 17 17 7M7 7h10v10"/>', search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
    star: '<path d="M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/>',
    edit: '<path d="M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.4 2.6a2.1 2.1 0 0 1 3 3L12 15l-4 1 1-4z"/>'
  };
  var PICK = ["bell", "msg", "send", "compass", "phone", "book", "sign", "chart", "building", "pen", "cal", "users", "cap", "spark", "map", "mail", "video", "file", "link"];
  function ic(n, s) { s = s || 20; return '<svg aria-hidden="true" width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + (I[n] || I.link) + "</svg>"; }
  function iconOf(l) { return I[l.icon] ? l.icon : (l.kind === "copy" ? "link" : sec(l.section)[2]); }

  var shell = document.getElementById("shell");
  var state = { role: null, links: [], teamCount: 0, q: "", editing: false, open: null, copied: null };

  // ---- key: Christian's deals key or Simone's call reminders key, saved in this browser; ?k= saves a new one ----
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; } }
  var qs = new URLSearchParams(location.search);
  if (qs.get("k")) { var nk = qs.get("k"); ls(/^db_/.test(nk) ? "dbKey" : "rbKey", nk); qs.delete("k");
    history.replaceState(null, "", location.pathname + (qs.toString() ? "?" + qs : "")); }
  function keys() { return [ls("dbKey"), ls("rbKey")].filter(Boolean); }
  var activeKey = null;
  function rpc(fn, body) {
    return fetch(SB + "/rest/v1/rpc/" + fn, { method: "POST", headers: { apikey: ANON, Authorization: "Bearer " + ANON, "Content-Type": "application/json" }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.message || "error"); return j; }); });
  }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }

  function load() {
    var ks = keys();
    if (!ks.length) return gate("");
    var tryKey = function (i) {
      if (i >= ks.length) return gate("This key is not valid. Enter the current key.");
      return rpc("tools_dashboard", { p_key: ks[i] }).then(function (j) { activeKey = ks[i]; state.role = j.role; state.links = j.links || []; state.teamCount = j.team_count || 0; render(); })
        .catch(function (e) { if (/not authorised/i.test(e.message)) return tryKey(i + 1); shell.innerHTML = '<main><div class="wrap"><p class="empty">Could not load the tools. Check your connection and reload.</p></div></main>'; });
    };
    tryKey(0);
  }
  function gate(msg) {
    shell.innerHTML = '<main><div class="gate"><h2>Enter your access key</h2><p>' + (msg ? esc(msg) : "Paste the key you received. This browser remembers it.") + '</p>' +
      '<label for="k" style="display:none">Access key</label><input id="k" placeholder="Access key" autocomplete="off"><button class="btn green" id="go" type="button">Open</button></div></main>';
    document.getElementById("go").onclick = function () { var v = document.getElementById("k").value.trim(); if (!v) return; ls(/^db_/.test(v) ? "dbKey" : "rbKey", v); load(); };
  }

  function match(l) { var q = state.q.toLowerCase(); return !q || (l.label + " " + (l.note || "") + " " + (l.url || "") + " " + l.section).toLowerCase().indexOf(q) >= 0; }
  function sections() {
    var by = {};
    state.links.forEach(function (l) { if (match(l)) (by[l.section] = by[l.section] || []).push(l); });
    return Object.keys(by).sort(function (a, b) { var x = ORDER.indexOf(a), y = ORDER.indexOf(b); return (x < 0 ? 99 : x) - (y < 0 ? 99 : y) || a.localeCompare(b); })
      .map(function (n) { return { name: n, id: "s-" + n.toLowerCase().replace(/[^a-z0-9]+/g, "-"), links: by[n].sort(function (a, b) { return a.sort - b.sort || a.id - b.id; }) }; });
  }
  function owner() { return state.role === "owner"; }
  function tag(l) { return owner() && l.audience === "all" ? '<span class="tag">Team</span>' : ""; }
  function langOf(l) { return /french|fran[cç]ais/i.test(l.label + " " + (l.note || "")) ? "FR" : "EN"; }
  function tileHtml(l, cls, size) { var c = sec(l.section); return '<span class="tile' + (cls ? " " + cls : "") + '" style="background:' + c[0] + ";color:" + c[1] + '">' + ic(iconOf(l), size) + "</span>"; }
  function editBtn(l) { return state.editing ? '<button class="edit" type="button" data-edit="' + l.id + '">Edit</button>' : ""; }

  function cardHtml(l) {
    if (state.editing && state.open === l.id) return '<div class="card">' + formHtml(l) + "</div>";
    var txt = '<span class="txt"><span class="t">' + esc(l.label) + tag(l) + "</span>";
    if (!l.url) return '<div class="card missing"><span class="tile" style="background:#F1F0EC;color:#8A8A82">' + ic(iconOf(l)) + "</span>" + txt + '<span class="d">Link not set yet</span></span>' +
      (owner() ? '<button class="set" type="button" data-edit="' + l.id + '">Add link</button>' : "") + "</div>";
    if (l.kind === "copy") return '<div class="row"' + (state.editing ? "" : ' role="link" tabindex="0" data-open="' + esc(l.url) + '" title="Open ' + esc(l.url) + '"') + ">" +
      tileHtml(l, "sm", 18) + txt + (l.note ? '<span class="d">' + esc(l.note) + "</span>" : "") + "</span>" + '<span class="lang">' + langOf(l) + "</span>" +
      (state.editing ? editBtn(l) : '<button class="copy' + (state.copied === l.id ? " done" : "") + '" type="button" data-copy="' + l.id + '">' + ic("copy", 15) + (state.copied === l.id ? "Copied" : "Copy") + "</button>") + "</div>";
    if (state.editing) return '<div class="card">' + tileHtml(l) + txt + (l.note ? '<span class="d">' + esc(l.note) + "</span>" : "") + "</span>" + editBtn(l) + "</div>";
    return '<a class="card" href="' + esc(l.url) + '" target="_blank" rel="noopener">' + tileHtml(l) + txt + (l.note ? '<span class="d">' + esc(l.note) + "</span>" : "") + "</span>" +
      '<span class="go">' + ic("arrow", 16) + "</span></a>";
  }
  function pinHtml(l) {
    var c = sec(l.section);
    return '<a class="pin" href="' + esc(l.url) + '" target="_blank" rel="noopener"><span class="top2">' + tileHtml(l, "lg", 24) + '<span class="go">' + ic("arrow", 16) + "</span></span>" +
      '<span class="t">' + esc(l.label) + "</span>" + (l.note ? '<span class="d">' + esc(l.note) + "</span>" : "") + '<span class="sec" style="color:' + c[1] + '">' + esc(l.section) + "</span></a>";
  }
  function formHtml(l) {
    var isNew = !l.id, icn = l.icon || sec(l.section)[2];
    return '<form class="ed" data-id="' + (l.id || "") + '" data-section="' + esc(l.section) + '">' +
      '<label>Name</label><input type="text" name="label" value="' + esc(l.label || "") + '">' +
      '<label>Short note</label><input type="text" name="note" value="' + esc(l.note || "") + '">' +
      '<label>Link</label><input type="url" name="url" value="' + esc(l.url || "") + '" placeholder="https://">' +
      '<div class="r"><div><label>Who sees it</label><select name="audience"><option value="owner"' + (l.audience !== "all" ? " selected" : "") + '>Only me</option><option value="all"' + (l.audience === "all" ? " selected" : "") + '>Me and the team</option></select></div>' +
      '<div><label>Type</label><select name="kind"><option value="link"' + (l.kind !== "copy" ? " selected" : "") + '>Open</option><option value="copy"' + (l.kind === "copy" ? " selected" : "") + '>Copy (to share)</option></select></div>' +
      '<div><label>Icon</label><select name="icon">' + PICK.map(function (p) { return '<option value="' + p + '"' + (p === icn ? " selected" : "") + ">" + p + "</option>"; }).join("") + "</select></div></div>" +
      '<label class="chk"><input type="checkbox" name="pinned"' + (l.pinned ? " checked" : "") + "> Pin to the top</label>" +
      '<div class="err"></div><div class="r" style="align-items:center"><button class="btn green" type="submit">Save</button><button class="btn ghost" type="button" data-cancel="1">Cancel</button>' +
      (isNew ? "" : '<button class="btn danger" type="button" data-hide="1">Remove</button>') + "</div></form>";
  }

  function greeting() {
    var h = Number(new Date().toLocaleString("en-CA", { timeZone: "America/Toronto", hour: "numeric", hour12: false }));
    var part = h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
    return part + (owner() ? ", Christian" : "");
  }
  function render() {
    var s = sections(), q = state.q;
    var pins = state.links.filter(function (l) { return l.pinned && l.url && match(l); }).sort(function (a, b) { return ORDER.indexOf(a.section) - ORDER.indexOf(b.section) || a.sort - b.sort; });
    var total = state.links.length;
    var nav = '<a class="nav on" href="#top">' + ic("grid", 18) + '<span>All tools</span><span class="c">' + total + "</span></a>" +
      sections().map(function (x) { return '<a class="nav" href="#' + x.id + '">' + ic(sec(x.name)[2], 18) + "<span>" + esc(x.name) + '</span><span class="c">' + x.links.length + "</span></a>"; }).join("");
    var who = owner() ? "<small>Viewing as</small><b>Christian, owner</b><span>Simone sees the " + state.teamCount + " Team tools</span>" : "<small>Viewing as</small><b>Team</b><span>Tools shared with the team</span>";
    var date = new Date().toLocaleDateString("en-CA", { timeZone: "America/Toronto", weekday: "long", month: "long", day: "numeric" });
    var html = '<aside><div class="brand"><span class="mark">A</span><span><b>Ascend</b><small>Tools</small></span></div><nav aria-label="Sections">' + nav + '</nav><div class="who">' + who + "</div></aside>" +
      '<main id="top"><div class="wrap"><header class="top"><div class="hello"><p>' + esc(date) + "</p><h1>" + greeting() + "</h1></div>" +
      '<label class="search">' + ic("search", 18) + '<input type="search" id="q" aria-label="Search tools and links" placeholder="Search tools and links" value="' + esc(q) + '"><span class="kbd" aria-hidden="true">/</span></label>' +
      (owner() ? '<button class="editbtn' + (state.editing ? " on" : "") + '" id="toggleEdit" type="button">' + ic("edit", 17) + (state.editing ? "Done editing" : "Edit links") + "</button>" : "") + "</header>";
    if (pins.length && !state.editing) html += '<section aria-labelledby="pinned"><div class="pinhead">' + ic("star", 18) + '<h2 id="pinned">Pinned</h2></div><div class="pins">' + pins.map(pinHtml).join("") + "</div></section>";
    if (!s.length) html += '<p class="empty">No tool matches "' + esc(q) + '".</p>';
    s.forEach(function (x) {
      var c = sec(x.name), allTeam = x.links.every(function (l) { return l.audience === "all"; }), noTeam = x.links.every(function (l) { return l.audience !== "all"; });
      var sub = x.name === "Links to share" ? "Copy and paste into a message" : !owner() ? "" : allTeam ? "Simone and you" : noTeam ? "Only you" : x.links.filter(function (l) { return l.audience === "all"; }).length + " shared with the team";
      html += '<section><div class="shead" id="' + x.id + '"><span class="tile sm" style="background:' + c[1] + ';color:#fff">' + ic(c[2], 18) + "</span><h2>" + esc(x.name) + '</h2><span class="n" style="background:' + c[0] + ";color:" + c[1] + '">' + x.links.length + "</span>" +
        (sub ? '<span class="sub">' + sub + "</span>" : "") + "</div>" +
        '<div class="' + (x.name === "Links to share" ? "shares" : "grid") + '">' + x.links.map(cardHtml).join("") +
        (state.editing && state.open === "new:" + x.name ? '<div class="card">' + formHtml({ section: x.name, audience: "owner", kind: x.name === "Links to share" ? "copy" : "link" }) + "</div>" : "") + "</div>" +
        (state.editing && state.open !== "new:" + x.name ? '<button class="add" type="button" data-add="' + esc(x.name) + '">+ Add a link here</button>' : "") + "</section>";
    });
    html += "</div></main>";
    shell.innerHTML = html;
    var qi = document.getElementById("q");
    qi.oninput = function () { state.q = qi.value; var pos = qi.selectionStart; render(); var n = document.getElementById("q"); n.focus(); n.setSelectionRange(pos, pos); };
    var te = document.getElementById("toggleEdit"); if (te) te.onclick = function () { state.editing = !state.editing; state.open = null; render(); };
  }

  document.addEventListener("keydown", function (e) {
    if (e.key === "/" && !/input|textarea|select/i.test((e.target.tagName || ""))) { var q = document.getElementById("q"); if (q) { e.preventDefault(); q.focus(); } }
    var c = e.target.closest && e.target.closest("[data-open]"); if (c && e.target === c && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); window.open(c.dataset.open, "_blank", "noopener"); }
  });
  shell.addEventListener("click", function (e) {
    var t = e.target.closest("[data-copy],[data-edit],[data-add],[data-cancel],[data-hide],[data-open]"); if (!t) return;
    if (t.dataset.copy) { e.preventDefault(); e.stopPropagation(); var l = find(Number(t.dataset.copy)); if (!l) return;
      var ok = function () { state.copied = l.id; render(); setTimeout(function () { if (state.copied === l.id) { state.copied = null; render(); } }, 1600); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(l.url).then(ok, function () { fallbackCopy(l.url); ok(); }); else { fallbackCopy(l.url); ok(); }
      return; }
    if (t.dataset.open) { window.open(t.dataset.open, "_blank", "noopener"); return; }
    if (t.dataset.edit) { e.preventDefault(); state.editing = true; state.open = Number(t.dataset.edit); render(); return; }
    if (t.dataset.add) { state.open = "new:" + t.dataset.add; render(); return; }
    if (t.dataset.cancel) { state.open = null; render(); return; }
    if (t.dataset.hide) { var f = t.closest("form"), h = find(Number(f.dataset.id));
      if (!confirm("Remove \"" + h.label + "\" from the dashboard?")) return;
      save(f, { p_id: h.id, p_label: h.label, p_note: h.note, p_url: h.url, p_section: null, p_audience: null, p_kind: null, p_active: false }, null); }
  });
  shell.addEventListener("submit", function (e) {
    e.preventDefault(); var f = e.target, d = new FormData(f);
    save(f, { p_id: f.dataset.id ? Number(f.dataset.id) : null, p_label: d.get("label"), p_note: d.get("note"), p_url: d.get("url"),
      p_section: f.dataset.section, p_audience: d.get("audience"), p_kind: d.get("kind"), p_active: true }, { pinned: d.get("pinned") === "on", icon: d.get("icon") });
  });
  function find(id) { return state.links.filter(function (l) { return l.id === id; })[0]; }
  function save(f, body, meta) {
    body.p_key = activeKey;
    var err = f.querySelector(".err"); err.textContent = "Saving";
    rpc("tools_link_save", body)
      .then(function (r) { return meta ? rpc("tools_link_meta", { p_key: activeKey, p_id: (r && r.id) || body.p_id, p_pinned: meta.pinned, p_icon: meta.icon }) : null; })
      .then(function () { state.open = null; load(); })
      .catch(function (e) { err.textContent = e.message || "Could not save."; });
  }
  function fallbackCopy(s) { var ta = document.createElement("textarea"); ta.value = s; ta.style.position = "fixed"; ta.style.opacity = "0"; document.body.appendChild(ta); ta.select(); try { document.execCommand("copy"); } catch (x) {} document.body.removeChild(ta); }

  load();
})();
</script>
</body>
</html>
