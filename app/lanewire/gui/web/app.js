// Lanewire window. All data comes from the Python side through window.pywebview.api.
"use strict";
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const WAKE = { wake_now: "Wake now", batched: "Batched", read_only: "Read only" };
const WAKE_HELP = { wake_now: "Your agent starts as soon as you write. Uses credits each time.", batched: "Your agent reads this lane on a schedule. Cheapest.", read_only: "Your agent posts; you only read." };
let S = null, view = { name: "home" }, api = null;

const call = async (fn, ...a) => { try { return await api[fn](...a); } catch (e) { return { ok: false, error: "The app could not do that: " + e }; } };
const ago = t => { if (!t) return "never"; const s = Math.round(Date.now() / 1000 - t); return s < 60 ? "just now" : s < 3600 ? Math.round(s / 60) + " min ago" : Math.round(s / 3600) + " h ago"; };
const localTime = iso => { const d = new Date(iso.endsWith("Z") || iso.includes("+") ? iso : iso + "Z"); return d.toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short" }); };
async function copy(text, btn) {
  try { await navigator.clipboard.writeText(text); } catch { const t = document.createElement("textarea"); t.value = text; document.body.append(t); t.select(); document.execCommand("copy"); t.remove(); }
  if (btn) { const o = btn.textContent; btn.textContent = "Copied"; setTimeout(() => btn.textContent = o, 1500); }
}

async function refresh() {
  S = await call("status");
  document.documentElement.dataset.theme = S.theme;
  const ll = $("#lanelist");
  ll.innerHTML = S.lanes.map(l => { const u = S.unread[l.name] || 0, n = S.needs_you[l.name] || 0;
    return `<div role="listitem"><button class="lane" data-lane="${esc(l.name)}" aria-current="${view.name === "lane" && view.lane === l.name}">
      <span class="swatch" style="background:${esc(l.color)}"></span><span class="nm">${esc(l.name)}</span>
      ${n ? `<span class="count need" aria-label="${n} need you">${n}</span>` : u ? `<span class="count" aria-label="${u} unread">${u}</span>` : ""}</button></div>`; }).join("")
    || `<p class="foot">No lanes yet.</p>`;
  ll.querySelectorAll(".lane").forEach(b => b.onclick = () => go({ name: "lane", lane: b.dataset.lane }));
  document.querySelectorAll(".nav").forEach(b => b.setAttribute("aria-current", view.name === b.dataset.view));
  const busy = S.busy_until > Date.now() / 1000;
  $("#foot").innerHTML = S.connected
    ? `${busy ? "Your agent is busy; trying again soon." : "Last checked " + ago(S.last_sync) + "."}<br>${S.calls_used} of ${S.monthly_cap} calls this month.<br>This computer: ${esc(S.device_short)}`
    : "Not connected yet.";
}

function go(v) { view = v; render(); refresh(); $("#main").focus(); }

async function render() {
  const m = $("#main");
  if (!S) await refresh();
  if (!S.connected && !["prompts", "settings", "doctor"].includes(view.name) && view.name !== "wizard") view = { name: "wizard", step: 0 };
  if (view.name === "wizard") return wizard(m);
  if (view.name === "lane") return lane(m, view.lane);
  if (view.name === "prompts") return promptsView(m);
  if (view.name === "doctor") return doctor(m);
  if (view.name === "settings") return settings(m);
  const sm = await call("summaries");
  m.innerHTML = `<h1>Your lanes</h1><p class="sub">A gold count means your agent has a question waiting for you.</p><div class="grid">` +
    S.lanes.map(l => { const s = sm[l.name], n = S.needs_you[l.name] || 0, u = S.unread[l.name] || 0;
      return `<button class="tile" data-lane="${esc(l.name)}" style="--lc:${esc(l.color)}"><div class="row" style="justify-content:space-between"><b>${esc(l.name)}</b>
        ${n ? `<span class="count need">${n} need${n > 1 ? "" : "s"} you</span>` : u ? `<span class="count">${u} new</span>` : ""}</div>
        <div class="sub" style="margin:4px 0 10px">${esc(l.purpose)} &middot; ${WAKE[l.wake]}</div>
        <div class="last">${s ? `${s.kind === "reply" ? "You: " : ""}${esc(s.text)}<div class="meta">${esc(localTime(s.created))}</div>` : "Nothing yet."}</div></button>`; }).join("") + `</div>`;
  m.querySelectorAll(".tile").forEach(b => b.onclick = () => go({ name: "lane", lane: b.dataset.lane }));
}

// ---------- wizard
let W = { lanes: null, label: "", prompt: "" };
async function wizard(m) {
  const step = view.step || 0, names = ["Welcome", "Your lanes", "Connect", "Paste the card", "Done"];
  const head = `<ol class="steps" aria-label="Setup steps">${names.map((n, i) => `<li ${i === step ? 'aria-current="step"' : ""}>${i + 1}. ${n}</li>`).join("")}</ol>`;
  if (step === 0) {
    m.innerHTML = head + `<h1>Welcome to Lanewire</h1><p class="sub">Lanewire gives you a few labelled, two-way lanes with your Base44 Superagent. A lane is a line between you and your agent for one subject. Your agent posts into it; you answer in it. Name one for each thing you want to hear about.</p>
      <div class="card"><p>Setup takes about five minutes: name your lanes, copy one prompt into your agent's chat, then paste its short answer back here. Nothing secret is ever typed, pasted or shown: only public keys cross over.</p>
      <h2>Before you start</h2>
      <p class="sub" style="margin-bottom:10px">Lane messages are stored in your Base44 app, so Base44's terms apply to them. On every plan except Enterprise, Base44 can use app data to train AI models, with no opt-out, and Base44 may access Superagent data for support and security.</p>
      <p class="sub"><b>Don't send card numbers, health records, passwords or other sensitive data through a lane.</b> Base44's terms don't allow that without a separate agreement with them.</p>
      <p class="sub" style="font-size:13px">Lanewire is not made by or affiliated with Base44. Base44 and Superagent are Base44's names.</p>
      <button class="btn primary" id="n">I understand, start</button></div>`;
    $("#n").onclick = () => go({ name: "wizard", step: 1 });
  } else if (step === 1) {
    const st = await call("wizard_starters"); W.lanes ??= st.starters.slice(0, 3).map(x => ({ ...x }));
    const draw = () => {
      $("#rows").innerHTML = W.lanes.map((l, i) => `<div class="lanerow" data-i="${i}">
        <div><label for="n${i}">Name</label><input id="n${i}" maxlength="40" value="${esc(l.name)}"></div>
        <div><label for="p${i}">What it's for</label><input id="p${i}" maxlength="120" value="${esc(l.purpose)}"></div>
        <div><label for="w${i}">How your agent reads it</label><select id="w${i}">${Object.keys(WAKE).map(k => `<option value="${k}" ${k === l.wake ? "selected" : ""}>${WAKE[k]}</option>`).join("")}</select></div>
        <div><span class="lbl" id="cl${i}">Colour</span><div class="colors" role="group" aria-labelledby="cl${i}">${st.colors.map(c => `<button type="button" aria-label="Colour ${c}" aria-pressed="${c === l.color}" data-c="${c}" style="background:${c}"></button>`).join("")}</div></div>
        <div style="grid-column:1/-1" class="row"><small class="sub" style="margin:0">${WAKE_HELP[l.wake]}</small>${W.lanes.length > 1 ? `<button class="btn" data-rm="${i}" type="button">Remove</button>` : ""}</div></div>`).join("");
      $("#rows").querySelectorAll(".lanerow").forEach(r => { const i = +r.dataset.i;
        $(`#n${i}`).oninput = e => W.lanes[i].name = e.target.value; $(`#p${i}`).oninput = e => W.lanes[i].purpose = e.target.value;
        $(`#w${i}`).onchange = e => { W.lanes[i].wake = e.target.value; draw(); };
        r.querySelectorAll("[data-c]").forEach(b => b.onclick = () => { W.lanes[i].color = b.dataset.c; draw(); });
        r.querySelectorAll("[data-rm]").forEach(b => b.onclick = () => { W.lanes.splice(i, 1); draw(); }); });
    };
    m.innerHTML = head + `<h1>Name your lanes</h1><p class="sub">Start with two or three. You can change them later with the "Change lanes" prompt.</p>
      <div class="card"><div id="rows"></div><div class="row"><button class="btn" id="add" type="button">Add a lane</button></div>
      <label for="lbl">Name for this computer</label><input id="lbl" maxlength="40" placeholder="e.g. Home desktop" value="${esc(W.label)}">
      ${st.keyring ? "" : `<p class="sub" style="margin-top:12px">No system keyring was found, so this computer's key will be kept in a file only your user account can read.</p>`}
      <div class="err" id="e" role="alert"></div><div class="row"><button class="btn" id="b">Back</button><button class="btn primary" id="n">Next</button></div></div>`;
    draw();
    $("#add").onclick = () => { if (W.lanes.length < 8) { const used = W.lanes.map(l => l.name); const s = st.starters.find(x => !used.includes(x.name)) || { name: "", purpose: "", color: st.colors[W.lanes.length % st.colors.length], wake: "batched" }; W.lanes.push({ ...s }); draw(); } };
    $("#lbl").oninput = e => W.label = e.target.value;
    $("#b").onclick = () => go({ name: "wizard", step: 0 });
    $("#n").onclick = async () => { const r = await call("wizard_save", W.lanes, W.label); if (!r.ok) return $("#e").textContent = r.error; W.prompt = r.prompt; go({ name: "wizard", step: 2 }); };
  } else if (step === 2) {
    m.innerHTML = head + `<h1>Give your agent this prompt</h1><p class="sub">Open your Superagent's chat, paste this as one message and send it. It contains your lane names and this computer's public key. Nothing in it is secret.</p>
      <div class="card"><pre class="prompt" id="pp">${esc(W.prompt)}</pre><div class="row"><button class="btn primary" id="cp">Copy prompt</button><span class="sub" style="margin:0">${W.prompt.length} characters</span></div></div>
      <div class="row"><button class="btn" id="b">Back</button><button class="btn primary" id="n">My agent replied</button></div>`;
    $("#cp").onclick = e => copy(W.prompt, e.target);
    $("#b").onclick = () => go({ name: "wizard", step: 1 }); $("#n").onclick = () => go({ name: "wizard", step: 3 });
  } else if (step === 3) {
    m.innerHTML = head + `<h1>Paste your agent's answer</h1><p class="sub">It starts with <b>LANEWIRE CONNECTION CARD v1</b>. Lanewire then tests your agent's relay in 12 ways. This takes about half a minute.</p>
      <div class="card"><label for="cd">Connection card</label><textarea id="cd" spellcheck="false"></textarea><div class="err" id="e" role="alert"></div>
      <div class="row"><button class="btn" id="b">Back</button><button class="btn primary" id="n">Connect and test</button></div></div><div id="res" aria-live="polite"></div>`;
    $("#b").onclick = () => go({ name: "wizard", step: 2 });
    $("#n").onclick = async e => { e.target.disabled = true; $("#e").textContent = ""; $("#res").innerHTML = `<p class="sub">Testing your agent's relay...</p>`;
      const r = await call("connect", $("#cd").value); e.target.disabled = false;
      $("#res").innerHTML = r.results ? `<div class="card"><ul class="checks">${r.results.map(x => `<li><span class="${x.ok ? "pass" : "fail"}">${x.ok ? "PASS" : "FAIL"}</span>${esc(x.name)}<span class="note">${esc(x.note)}</span></li>`).join("")}</ul></div>` : "";
      if (!r.ok) return $("#e").textContent = r.error; go({ name: "wizard", step: 4 }); };
  } else {
    m.innerHTML = head + `<h1>You're connected</h1><p class="sub">Your agent passed all 12 checks. Next, tell it what to post in each lane: open Prompts and copy "Teach a lane".</p>
      <div class="row"><button class="btn primary" id="n">Open my lanes</button><button class="btn" id="p">Prompts</button></div>`;
    $("#n").onclick = () => go({ name: "home" }); $("#p").onclick = () => go({ name: "prompts" });
  }
}

// ---------- lane
async function lane(m, name) {
  const l = S.lanes.find(x => x.name === name) || { name, color: "", purpose: "", wake: "batched" };
  const msgs = await call("messages", name);
  m.innerHTML = `<h1><span class="swatch" style="display:inline-block;background:${esc(l.color)};margin-right:8px"></span>${esc(l.name)}</h1>
    <p class="sub">${esc(l.purpose)} &middot; ${WAKE[l.wake]}</p>
    <div class="msgs" role="log" aria-label="Messages in ${esc(l.name)}">${msgs.length ? msgs.map(x => `<article class="msg ${x.dir === "out" ? "out" : ""}" style="--lc:${esc(l.color)}">
      <div class="meta">${x.dir === "out" ? "You" : "Your agent"}${x.kind === "needs_you" ? '<span class="tag need">NEEDS YOU</span>' : x.kind === "heads_up" ? '<span class="tag heads">HEADS-UP</span>' : ""}<span>${esc(localTime(x.created))}</span></div>
      <div>${esc(x.text).replace(/\n/g, "<br>")}</div>
      ${x.choices && x.question_id && !x.answered ? `<div class="choices">${x.choices.map(c => `<button class="btn" data-q="${esc(x.question_id)}" data-a="${esc(c)}">${esc(c)}</button>`).join("")}</div>` : ""}
      ${x.answered ? '<div class="meta" style="margin-top:6px">Answered</div>' : ""}</article>`).join("") : `<p class="empty">Nothing here yet. Your agent will post when it has something for this lane.</p>`}</div>
    ${l.wake === "read_only" ? "" : `<div class="composer"><label for="tx">Write in ${esc(l.name)}</label><textarea id="tx" maxlength="4000"></textarea>
      <div class="err" id="e" role="alert"></div><div class="row"><button class="btn primary" id="sd">Send</button><button class="btn" id="sy">Check now</button></div></div>`}`;
  m.querySelectorAll("[data-q]").forEach(b => b.onclick = async () => { b.disabled = true; const r = await call("send", name, b.dataset.a, b.dataset.q); report(r); go(view); });
  if ($("#sd")) { $("#sd").onclick = async e => { e.target.disabled = true; const r = await call("send", name, $("#tx").value); e.target.disabled = false; if (report(r)) go(view); };
    $("#sy").onclick = async () => { report(await call("sync_now")); go(view); };
    $("#tx").onkeydown = e => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) $("#sd").click(); }; }
  const last = m.querySelector(".msg:last-of-type"); if (last) last.scrollIntoView({ block: "nearest" });
}
function report(r) {
  const e = $("#e"); if (!e) return r.ok;
  e.textContent = r.ok ? (r.failed ? "Your agent's relay refused one message: the lane may be read only or gone." : "") : r.busy ? `Your agent is busy. Lanewire will try again in about ${r.retry_after} seconds; your message is kept.` : r.offline ? "No connection. Your message is kept and will go when you're back online." : r.error;
  return r.ok;
}

// ---------- prompts
async function promptsView(m) {
  const kinds = [["connect", "Connect", "Pairs this computer. Safe to run again."], ["change_lanes", "Change lanes", "After you edit your lanes."],
    ["teach", "Teach a lane", "Tell your agent what to post in one lane."], ["health", "Health check", "If something seems wrong."], ["revoke", "Revoke this computer", "Lost or replaced it? Paste this from any chat."]];
  m.innerHTML = `<h1>Prompts</h1><p class="sub">Copy one into your Superagent's chat. Each is short, safe to run twice, and never contains a secret.</p>` +
    kinds.map(([k, t, d]) => `<div class="card"><h2 style="margin-top:0">${t}</h2><p class="sub" style="margin-bottom:10px">${d}</p>
      ${k === "teach" ? `<div class="row"><div style="flex:1"><label for="tl">Lane</label><select id="tl">${S.lanes.map(l => `<option>${esc(l.name)}</option>`).join("")}</select></div>
        <div style="flex:2"><label for="tw">Post there</label><input id="tw" placeholder="e.g. failed deploys and new errors"></div><div style="flex:1"><label for="tn">When</label><input id="tn" placeholder="e.g. as they happen"></div></div>` : ""}
      <pre class="prompt" id="p_${k}"></pre><button class="btn primary" data-copy="${k}">Copy</button></div>`).join("");
  const fill = async k => $(`#p_${k}`).textContent = k === "teach" ? await call("prompt", k, $("#tl")?.value, $("#tw").value, $("#tn").value) : await call("prompt", k);
  for (const [k] of kinds) await fill(k);
  ["tl", "tw", "tn"].forEach(id => $("#" + id) && ($("#" + id).oninput = () => fill("teach")));
  m.querySelectorAll("[data-copy]").forEach(b => b.onclick = () => copy($(`#p_${b.dataset.copy}`).textContent, b));
}

// ---------- doctor and settings
async function doctor(m) {
  m.innerHTML = `<h1>Health</h1><p class="sub">Checks this computer and your agent's relay. Uses one call.</p><div class="card" id="dc"><p class="sub">Checking...</p></div>`;
  const r = await call("doctor");
  $("#dc").innerHTML = `<ul class="checks">${r.checks.map(x => `<li><span class="${x.ok ? "pass" : "fail"}">${x.ok ? "OK" : "CHECK"}</span>${esc(x.name)}<span class="note">${esc(x.note)}</span></li>`).join("")}</ul>`;
}
async function settings(m) {
  m.innerHTML = `<h1>Settings</h1><div class="card">
    <label for="th">Theme</label><select id="th"><option value="dark">Dark</option><option value="light">Light</option></select>
    <label for="cap">Most calls a month from this computer</label><input id="cap" type="number" min="100" max="100000" value="${S.monthly_cap}">
    <p class="sub" style="margin:6px 0 0">Every check is one call. On the Free plan your whole app has about 10,000 a month. At 3,000, Lanewire checks about every 15 minutes in the background and every 30 seconds while you're looking, until the month's share runs low.</p>
    <label for="iv">Seconds between background checks (at least)</label><input id="iv" type="number" min="60" max="3600" value="${S.interval}">
    <label for="nt">Desktop notifications</label><select id="nt"><option value="off">Off</option><option value="needs_you">Only when your agent needs you</option></select>
    <div class="err" id="e" role="alert"></div><button class="btn primary" id="sv">Save</button> <span id="okm" class="ok" aria-live="polite"></span></div>
    <div class="card"><h2 style="margin-top:0">This computer</h2><p class="sub" style="margin:0">Key: ${esc(S.device_short)} &middot; ${S.key_storage === "file" ? "kept in a file only you can read" : "kept in your system keyring"}${S.connected ? " &middot; relay " + esc(S.relay_short) : ""}</p></div>`;
  $("#th").value = S.theme; $("#nt").value = S.notify;
  $("#th").onchange = async e => { await call("settings_set", "theme", e.target.value); refresh(); };
  $("#sv").onclick = async () => { for (const [k, v] of [["monthly_cap", $("#cap").value], ["interval", $("#iv").value], ["notify", $("#nt").value]]) { const r = await call("settings_set", k, v); if (!r.ok) return $("#e").textContent = `${k}: ${r.error}`; } $("#e").textContent = ""; $("#okm").textContent = "Saved"; refresh(); };
}

document.querySelectorAll(".nav").forEach(b => b.onclick = () => go({ name: b.dataset.view }));
async function boot() {
  api = window.pywebview.api;
  const h = decodeURIComponent(location.hash.slice(1));  // optional start view, e.g. #lane=Approvals (used for screenshots)
  if (h.startsWith("lane=")) view = { name: "lane", lane: h.slice(5) }; else if (h.startsWith("wizard=")) view = { name: "wizard", step: +h.slice(7) }; else if (h) view = { name: h };
  await refresh(); render();
  setInterval(async () => { const r = await call("tick", document.visibilityState === "visible" && document.hasFocus()); if (r && !r.skipped) { await refresh(); if (view.name === "lane" && r.received) render(); } }, 15000);
}
window.addEventListener("pywebviewready", boot);
