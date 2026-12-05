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
<link href="https://fonts.googleapis.com/css2?family=Fraunces:wght@600&family=DM+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>
  :root { --green:#245741; --green-mid:#4f8a6e; --green-pale:#e6f0eb; --cream:#f8f4ec; --ink:#1a1a1a; --body:#4a4a4a; --line:#e3e0d8;
          --gold:#fdb338; --muted:#7a7a72; --red:#c94a3f; --white:#fff; }
  * { box-sizing:border-box; margin:0; padding:0; }
  body { font-family:'DM Sans', -apple-system, BlinkMacSystemFont, sans-serif; background:var(--cream); color:var(--ink); font-size:14px; line-height:1.45; }
  header { background:var(--green); color:#fff; padding:16px 28px; display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap; }
  .brand { display:flex; align-items:center; gap:14px; }
  .brand img { height:34px; width:auto; display:block; }
  .brand .sep { width:1px; height:30px; background:rgba(255,255,255,.35); }
  header h1 { font-family:'Fraunces', Georgia, serif; font-weight:600; font-size:19px; line-height:1.1; }
  header small { color:#cfe0d6; font-size:12.5px; display:block; margin-top:2px; }
  .hbtn { background:transparent; border:1.5px solid rgba(255,255,255,.5); color:#fff; border-radius:8px; padding:7px 12px; font:600 13px 'DM Sans', sans-serif; cursor:pointer; }
  .hbtn.on { background:#fff; color:var(--green); border-color:#fff; }
  main { max-width:1040px; margin:0 auto; padding:24px 20px 60px; }
  .search { width:100%; padding:11px 14px; border:1.5px solid var(--line); border-radius:10px; font:inherit; font-size:15px; background:#fff; margin-bottom:22px; }
  section { margin-bottom:28px; }
  section h2 { font-family:'Fraunces', Georgia, serif; font-weight:600; font-size:17px; color:var(--green); margin-bottom:10px; display:flex; align-items:baseline; gap:10px; }
  section h2 span { font:500 12px 'DM Sans', sans-serif; color:var(--muted); }
  .grid { display:grid; grid-template-columns:repeat(auto-fill, minmax(230px, 1fr)); gap:10px; }
  .card { background:var(--white); border:1px solid var(--line); border-radius:10px; padding:13px 15px; display:flex; flex-direction:column; gap:4px; text-decoration:none; color:inherit; position:relative; transition:border-color .12s, box-shadow .12s; }
  a.card:hover, .card[data-open]:hover { border-color:var(--green-mid); box-shadow:0 2px 10px rgba(36,87,65,.08); }
  .card[data-open] { cursor:pointer; }
  .card .t { font-weight:700; font-size:14.5px; color:var(--ink); display:flex; align-items:center; gap:6px; padding-right:22px; }
  .card .n { color:var(--body); font-size:12.8px; }
  .card .arrow { position:absolute; right:13px; top:13px; color:var(--green-mid); font-size:15px; }
  .card.missing { border-style:dashed; background:#fbfaf6; }
  .card.missing .n { color:var(--muted); }
  .tag { font:600 10.5px 'DM Sans', sans-serif; text-transform:uppercase; letter-spacing:.5px; color:var(--green); background:var(--green-pale); border-radius:5px; padding:1px 6px; }
  .copyrow { display:flex; gap:8px; align-items:center; margin-top:6px; }
  .url { flex:1; min-width:0; font-size:12px; color:var(--muted); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; background:var(--cream); border-radius:6px; padding:5px 8px; }
  .btn { border:0; background:var(--gold); color:var(--ink); font:700 12.5px 'DM Sans', sans-serif; border-radius:7px; padding:6px 11px; cursor:pointer; white-space:nowrap; }
  .btn.done { background:var(--green); color:#fff; }
  .btn.ghost { background:transparent; border:1.5px solid var(--line); color:var(--body); }
  .btn.green { background:var(--green); color:#fff; }
  .edit { position:absolute; right:10px; top:9px; border:0; background:var(--green-pale); color:var(--green); border-radius:6px; padding:3px 8px; font:600 11.5px 'DM Sans', sans-serif; cursor:pointer; }
  form.ed { display:flex; flex-direction:column; gap:7px; }
  form.ed label { font-size:11.5px; color:var(--muted); font-weight:600; text-transform:uppercase; letter-spacing:.4px; }
  form.ed input, form.ed select { width:100%; padding:7px 9px; border:1.5px solid var(--line); border-radius:7px; font:inherit; font-size:13px; }
  form.ed .row { display:flex; gap:8px; flex-wrap:wrap; }
  form.ed .err { color:var(--red); font-size:12.5px; }
  .gate { max-width:420px; margin:60px auto; background:#fff; border:1px solid var(--line); border-radius:12px; padding:26px; }
  .gate h2 { font-family:'Fraunces', Georgia, serif; font-weight:600; color:var(--green); margin-bottom:8px; }
  .gate p { color:var(--body); margin-bottom:14px; }
  .gate input { width:100%; padding:10px 12px; border:1.5px solid var(--line); border-radius:8px; font:inherit; margin-bottom:12px; }
  .empty { color:var(--muted); padding:30px 0; text-align:center; }
  .addbar { margin-top:10px; }
  @media (max-width:560px) { header { padding:14px 16px; } main { padding:18px 14px 50px; } .grid { grid-template-columns:1fr; } }
</style>
</head>
<body>
<header>
  <div class="brand"><img src="https://ascendleadershipgroup.ca/logo-reversed.svg" alt="Ascend Leadership Group"><span class="sep"></span><div><h1>Tools</h1><small id="who">Loading</small></div></div>
  <div id="hright"></div>
</header>
<main id="app"></main>
<script>
(function () {
  var SB = "https://jbncsigalbtfwkxpgwso.supabase.co";
  var ANON = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImpibmNzaWdhbGJ0ZndreHBnd3NvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzcyMDUxODcsImV4cCI6MjA5Mjc4MTE4N30.KML-1uKz7J0YYy0Z3Y8VHZhcrPRd9AR8PqdqbUaP9LY";
  var ORDER = ["Daily tools", "Links to share", "Deals and billing", "Programs", "Other"];
  var app = document.getElementById("app"), who = document.getElementById("who"), hright = document.getElementById("hright");
  var state = { role: null, links: [], q: "", editing: false, open: null };

  // ---- key: Christian's deals key or Simone's call reminders key, already saved in this browser; ?k= saves a new one ----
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
      return rpc("tools_dashboard", { p_key: ks[i] }).then(function (j) { activeKey = ks[i]; state.role = j.role; state.links = j.links || []; render(); })
        .catch(function (e) { if (/not authorised/i.test(e.message)) return tryKey(i + 1); app.innerHTML = '<p class="empty">Could not load the tools. Check your connection and reload.</p>'; });
    };
    tryKey(0);
  }

  function gate(msg) {
    who.textContent = "Access key needed";
    hright.innerHTML = "";
    app.innerHTML = '<div class="gate"><h2>Enter your access key</h2><p>' + (msg ? esc(msg) : "Paste the key you received. This browser remembers it.") + '</p>' +
      '<input id="k" placeholder="Access key" autocomplete="off"><button class="btn green" id="go">Open</button></div>';
    document.getElementById("go").onclick = function () { var v = document.getElementById("k").value.trim(); if (!v) return; ls(/^db_/.test(v) ? "dbKey" : "rbKey", v); load(); };
  }

  function sections() {
    var q = state.q.toLowerCase(), by = {};
    state.links.forEach(function (l) {
      if (q && (l.label + " " + (l.note || "") + " " + (l.url || "")).toLowerCase().indexOf(q) < 0) return;
      (by[l.section] = by[l.section] || []).push(l);
    });
    var names = Object.keys(by).sort(function (a, b) { var x = ORDER.indexOf(a), y = ORDER.indexOf(b); return (x < 0 ? 99 : x) - (y < 0 ? 99 : y) || a.localeCompare(b); });
    return names.map(function (n) { return { name: n, links: by[n].sort(function (a, b) { return a.sort - b.sort || a.id - b.id; }) }; });
  }

  function cardHtml(l) {
    var owner = state.role === "owner";
    var tag = owner && l.audience === "all" ? ' <span class="tag">Team</span>' : "";
    var editBtn = state.editing ? '<button class="edit" data-edit="' + l.id + '">Edit</button>' : "";
    if (state.editing && state.open === l.id) return '<div class="card">' + formHtml(l) + "</div>";
    if (!l.url) return '<div class="card missing">' + editBtn + '<div class="t">' + esc(l.label) + tag + '</div><div class="n">Link not set yet' + (owner ? ". Use Edit links to add it." : ".") + "</div></div>";
    if (l.kind === "copy" && !state.editing) return '<div class="card" role="link" tabindex="0" data-open="' + esc(l.url) + '" title="Open ' + esc(l.url) + '"><span class="arrow">&#8599;</span><div class="t">' + esc(l.label) + tag + '</div>' + (l.note ? '<div class="n">' + esc(l.note) + "</div>" : "") +
      '<div class="copyrow"><span class="url">' + esc(l.url.replace(/^https?:\/\//, "")) + '</span><button class="btn" data-copy="' + esc(l.url) + '">Copy</button></div></div>';
    if (l.kind === "copy") return '<div class="card">' + editBtn + '<div class="t">' + esc(l.label) + tag + '</div>' + (l.note ? '<div class="n">' + esc(l.note) + "</div>" : "") +
      '<div class="copyrow"><span class="url" title="' + esc(l.url) + '">' + esc(l.url.replace(/^https?:\/\//, "")) + '</span><button class="btn" data-copy="' + esc(l.url) + '">Copy</button></div></div>';
    if (state.editing) return '<div class="card">' + editBtn + '<div class="t">' + esc(l.label) + tag + '</div>' + (l.note ? '<div class="n">' + esc(l.note) + "</div>" : "") + '<div class="n" style="font-size:11.5px;color:var(--muted);word-break:break-all">' + esc(l.url) + "</div></div>";
    return '<a class="card" href="' + esc(l.url) + '" target="_blank" rel="noopener"><span class="arrow">&#8599;</span><div class="t">' + esc(l.label) + tag + '</div>' + (l.note ? '<div class="n">' + esc(l.note) + "</div>" : "") + "</a>";
  }

  function formHtml(l) {
    var isNew = !l.id;
    return '<form class="ed" data-id="' + (l.id || "") + '" data-section="' + esc(l.section) + '">' +
      '<label>Name</label><input name="label" value="' + esc(l.label || "") + '">' +
      '<label>Short note</label><input name="note" value="' + esc(l.note || "") + '">' +
      '<label>Link</label><input name="url" value="' + esc(l.url || "") + '" placeholder="https://">' +
      '<div class="row"><div style="flex:1"><label>Who sees it</label><select name="audience"><option value="owner"' + (l.audience !== "all" ? " selected" : "") + '>Only me</option><option value="all"' + (l.audience === "all" ? " selected" : "") + '>Me and the team</option></select></div>' +
      '<div style="flex:1"><label>Type</label><select name="kind"><option value="link"' + (l.kind !== "copy" ? " selected" : "") + '>Open</option><option value="copy"' + (l.kind === "copy" ? " selected" : "") + '>Copy (to share)</option></select></div></div>' +
      '<div class="err"></div><div class="row"><button class="btn green" type="submit">Save</button><button class="btn ghost" type="button" data-cancel="1">Cancel</button>' +
      (isNew ? "" : '<button class="btn ghost" type="button" data-hide="1" style="margin-left:auto;color:var(--red)">Remove</button>') + "</div></form>";
  }

  function render() {
    var owner = state.role === "owner";
    who.textContent = owner ? "Christian" : "Team";
    hright.innerHTML = owner ? '<button class="hbtn' + (state.editing ? " on" : "") + '" id="toggleEdit">' + (state.editing ? "Done editing" : "Edit links") + "</button>" : "";
    var s = sections();
    var html = '<input class="search" id="q" placeholder="Search tools and links" value="' + esc(state.q) + '">';
    if (!s.length) html += '<p class="empty">No match.</p>';
    s.forEach(function (sec) {
      html += "<section><h2>" + esc(sec.name) + "<span>" + sec.links.length + "</span></h2><div class=\"grid\">" + sec.links.map(cardHtml).join("");
      if (state.editing && state.open === "new:" + sec.name) html += '<div class="card">' + formHtml({ section: sec.name, audience: "owner", kind: "link" }) + "</div>";
      html += "</div>";
      if (state.editing && state.open !== "new:" + sec.name) html += '<div class="addbar"><button class="btn ghost" data-add="' + esc(sec.name) + '">+ Add a link here</button></div>';
      html += "</section>";
    });
    app.innerHTML = html;
    var qi = document.getElementById("q");
    qi.oninput = function () { state.q = qi.value; var pos = qi.selectionStart; render(); var n = document.getElementById("q"); n.focus(); n.setSelectionRange(pos, pos); };
    var te = document.getElementById("toggleEdit"); if (te) te.onclick = function () { state.editing = !state.editing; state.open = null; render(); };
  }

  app.addEventListener("click", function (e) {
    var t = e.target.closest("[data-copy],[data-edit],[data-add],[data-cancel],[data-hide],[data-open]"); if (!t) return;
    if (t.dataset.open && !t.dataset.copy) { window.open(t.dataset.open, "_blank", "noopener"); return; }
    if (t.dataset.copy) { e.preventDefault(); var u = t.dataset.copy;
      var ok = function () { t.textContent = "Copied"; t.classList.add("done"); setTimeout(function () { t.textContent = "Copy"; t.classList.remove("done"); }, 1600); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(u).then(ok, function () { fallbackCopy(u); ok(); }); else { fallbackCopy(u); ok(); }
      return; }
    if (t.dataset.edit) { e.preventDefault(); state.open = Number(t.dataset.edit); render(); return; }
    if (t.dataset.add) { state.open = "new:" + t.dataset.add; render(); return; }
    if (t.dataset.cancel) { state.open = null; render(); return; }
    if (t.dataset.hide) { var f = t.closest("form"); var l = find(Number(f.dataset.id));
      if (!confirm("Remove \"" + l.label + "\" from the dashboard?")) return;
      save(f, { p_id: l.id, p_label: l.label, p_note: l.note, p_url: l.url, p_active: false }); }
  });
  app.addEventListener("keydown", function (e) { var c = e.target.closest && e.target.closest("[data-open]"); if (c && e.target === c && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); window.open(c.dataset.open, "_blank", "noopener"); } });
  app.addEventListener("submit", function (e) {
    e.preventDefault(); var f = e.target, d = new FormData(f);
    save(f, { p_id: f.dataset.id ? Number(f.dataset.id) : null, p_label: d.get("label"), p_note: d.get("note"), p_url: d.get("url"),
      p_section: f.dataset.section, p_audience: d.get("audience"), p_kind: d.get("kind"), p_active: true });
  });
  function find(id) { return state.links.filter(function (l) { return l.id === id; })[0]; }
  function save(f, body) {
    body.p_key = activeKey;
    ["p_section", "p_audience", "p_kind"].forEach(function (k) { if (body[k] === undefined) body[k] = null; });
    f.querySelector(".err").textContent = "Saving";
    rpc("tools_link_save", body).then(function () { state.open = null; load(); })
      .catch(function (e) { f.querySelector(".err").textContent = e.message || "Could not save."; });
  }
  function fallbackCopy(s) { var ta = document.createElement("textarea"); ta.value = s; ta.style.position = "fixed"; ta.style.opacity = "0"; document.body.appendChild(ta); ta.select(); try { document.execCommand("copy"); } catch (x) {} document.body.removeChild(ta); }

  load();
})();
</script>
</body>
</html>
