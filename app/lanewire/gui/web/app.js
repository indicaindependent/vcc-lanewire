// Lanewire window. All data comes from the Python side through window.pywebview.api.
"use strict";
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
// How the agent handles a lane. The internal ids never change (the relay and tables use them).
const MODES = [
  { id: "wake_now", name: "Instant reply", short: "answers within a minute or two",
    help: "Your agent wakes up the moment you send a message here and answers within a minute or two. Each message you send uses your Superagent's message credits." },
  { id: "batched", name: "Check every few hours", short: "answered at the next scheduled check",
    help: "Cheaper. Your agent reads this lane on a schedule (you pick how often) and answers everything waiting at once. It only wakes your agent when something is waiting." },
  { id: "read_only", name: "Updates only", short: "your agent posts, you read",
    help: "Your agent posts here and you read. You can't reply in this lane. Good for a daily summary." }];
const modeOf = id => MODES.find(x => x.id === id) || MODES[1];
const HOURS = [1, 2, 3, 4, 6, 8, 12, 24];
const GKINDS = { daily: "Every day", weekdays: "Every weekday (Mon-Fri)", weekly: "Once a week", hours: "Every few hours" };
const GDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"], GEVERY = [1, 2, 3, 4, 6, 8, 12], GCHECK = [1, 2, 4, 6, 12, 24];
const hoursText = h => h === 24 ? "once a day (9 AM)" : h === 1 ? "every hour" : `every ${h} hours`;

// Shared lane editor: used by the setup wizard and by Settings.
function laneEditor(box, lanes, colors) {
  const draw = () => {
    box.innerHTML = lanes.map((l, i) => { const modes = MODES;
      if (!modes.find(x => x.id === l.wake)) l.wake = "batched";
      return `<div class="lanecard" data-i="${i}" style="--lc:${esc(l.color)}">
        <div class="lanerow2"><div><label for="n${i}">Lane name</label><input id="n${i}" maxlength="40" value="${esc(l.name)}" placeholder="e.g. Approvals"></div>
        <div><label for="p${i}">What it's for</label><input id="p${i}" maxlength="120" value="${esc(l.purpose)}" placeholder="e.g. Ask me before you spend or send anything"></div></div>
        <fieldset class="modes"><legend>How should your agent handle this lane?</legend>
        ${modes.map(md => `<label class="mode ${md.id === l.wake ? "on" : ""}"><input type="radio" name="m${i}" value="${md.id}" ${md.id === l.wake ? "checked" : ""}>
          <span><b>${md.name}</b><small>${md.help}</small></span></label>`).join("")}</fieldset>
        <div class="row" style="justify-content:space-between"><div><span class="lbl" id="cl${i}">Colour</span><div class="colors" role="group" aria-labelledby="cl${i}">${colors.map(c => `<button type="button" aria-label="Colour ${c}" aria-pressed="${c === l.color}" data-c="${c}" style="background:${c}"></button>`).join("")}</div></div>
        ${lanes.length > 1 ? `<button class="btn" data-rm="${i}" type="button">Remove lane</button>` : ""}</div></div>`; }).join("");
    box.querySelectorAll(".lanecard").forEach(r => { const i = +r.dataset.i;
      $(`#n${i}`, r).oninput = e => lanes[i].name = e.target.value; $(`#p${i}`, r).oninput = e => lanes[i].purpose = e.target.value;
      r.querySelectorAll(`input[name=m${i}]`).forEach(x => x.onchange = () => { lanes[i].wake = x.value; draw(); });
      r.querySelectorAll("[data-c]").forEach(b => b.onclick = () => { lanes[i].color = b.dataset.c; draw(); });
      r.querySelectorAll("[data-rm]").forEach(b => b.onclick = () => { lanes.splice(i, 1); draw(); }); });
  };
  draw(); return draw;
}

// When the "Check every few hours" lanes are read: used by the setup wizard and by Settings.
function schedulePicker(box, st) {
  box.innerHTML = `<div class="row"><div style="flex:1"><label for="hr">"Check every few hours" runs</label><select id="hr">${HOURS.map(h => `<option value="${h}" ${h === st.hours ? "selected" : ""}>${hoursText(h)}</option>`).join("")}</select></div>
    <div style="flex:1"><label for="tz">Your time zone</label><input id="tz" value="${esc(st.tz)}" placeholder="America/New_York"></div></div>`;
  $("#hr", box).onchange = e => st.hours = +e.target.value; $("#tz", box).oninput = e => st.tz = e.target.value;
}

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
  if (!S.connected && !["setup", "settings", "doctor", "genie"].includes(view.name) && view.name !== "wizard") view = { name: "wizard", step: 0 };
  if (view.name === "wizard") return wizard(m);
  if (view.name === "lane") return lane(m, view.lane);
  if (view.name === "setup") return setupView(m);
  if (view.name === "doctor") return doctor(m);
  if (view.name === "settings") return settings(m);
  if (view.name === "genie") return genieView(m);
  const sm = await call("summaries");
  m.innerHTML = `<h1>Your lanes</h1><p class="sub">A gold count means your agent has a question waiting for you.</p><div class="grid">` +
    S.lanes.map(l => { const s = sm[l.name], n = S.needs_you[l.name] || 0, u = S.unread[l.name] || 0;
      return `<button class="tile" data-lane="${esc(l.name)}" style="--lc:${esc(l.color)}"><div class="row" style="justify-content:space-between"><b>${esc(l.name)}</b>
        ${n ? `<span class="count need">${n} need${n > 1 ? "" : "s"} you</span>` : u ? `<span class="count">${u} new</span>` : ""}</div>
        <div class="sub" style="margin:4px 0 10px">${esc(l.purpose)} &middot; ${esc(modeOf(l.wake).name)}</div>
        <div class="last">${s ? `${s.kind === "reply" ? "You: " : ""}${esc(s.text)}<div class="meta">${esc(localTime(s.created))}</div>` : "Nothing yet."}</div></button>`; }).join("") + `</div>`;
  const gi = await call("genie_info");
  m.insertAdjacentHTML("beforeend", gi.automations.length
    ? `<h2>Automations</h2><div class="grid">${gi.automations.map(a => `<button class="tile auto" data-g="1"><div class="row" style="justify-content:space-between"><b>${esc(a.name)}</b>${statusTag(a)}</div><div class="sub" style="margin:4px 0 0">${esc(a.runs)} &middot; posts in ${esc(a.lane)}</div></button>`).join("")}</div>`
    : `<div class="card genie-cta"><div><b>Set up your first automation</b><p class="sub" style="margin:4px 0 0">The Automation Genie walks you through it one question at a time and hands it to your agent for you. No copying or pasting.</p></div><button class="btn primary" data-g="1">Open the Genie</button></div>`);
  m.querySelectorAll(".tile[data-lane]").forEach(b => b.onclick = () => go({ name: "lane", lane: b.dataset.lane }));
  m.querySelectorAll("[data-g]").forEach(b => b.onclick = () => go({ name: "genie" }));
}
const statusTag = a => a.paused ? '<span class="tag">TURNED OFF</span>' : a.status === "OK" ? '<span class="tag okt">WORKING</span>' : '<span class="tag heads">NEEDS A FIX</span>';

// ---------- Automation Genie
// Everything goes to the agent as a command through the "Lanewire" lane. Results come back on their own.
const CMD_NAMES = { "automation.create": "Build and test", "automation.run": "Run now", "automation.explain": "Explain", "automation.fix": "Fix",
  "automation.pause": "Pause", "automation.resume": "Resume", "automation.remove": "Remove", "agent.capabilities": "What can my agent do?",
  "agent.health": "Health check", "lane.set": "Lane change", "lane.remove": "Remove lane", "lane.teach": "Teach a lane" };
const waitText = c => c.age < 120 ? "sent, your agent is on it" : c.age < 1200 ? `waiting ${Math.round(c.age / 60)} min` :
  "no answer yet: your agent may be out of credits, or answers at its next scheduled check";
const fixable = c => c.status === "PROBLEM" && (c.do === "automation.create" ? !!c.request : ["automation.run", "automation.fix", "automation.explain"].includes(c.do));
function cmdLine(c) {
  const st = c.status === "waiting" ? `<span class="tag">WAITING</span>` : c.status === "OK" ? `<span class="tag okt">DONE</span>` : `<span class="tag heads">PROBLEM</span>`;
  return `<li>${st}<b>${esc(CMD_NAMES[c.do] || c.do)}</b>${c.subject ? ` &middot; ${esc(c.subject)}` : ""}<span class="note">${esc(c.status === "waiting" ? waitText(c) : c.note || "")}</span>${fixable(c) ? `<button class="btn sm" data-hf="${esc(c.id)}">Help me fix</button>` : ""}</li>`;
}
const GEAR = `<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`;
let G = { step: 0 }, gTimer = null, gOpen = null, gConfirm = null;
function gPoll() { clearTimeout(gTimer); gTimer = setTimeout(async () => { if (view.name !== "genie") return; await call("sync_now"); render(); }, 20000); }
async function genieView(m) {
  const gi = await call("genie_info"), lanes = S.lanes;
  const steps = ["Start", "Pick", "Details", "When", "Lane", "Your agent builds it"];
  const head = `<h1>Automation Genie</h1><p class="sub">Your agent does the work. The Genie asks a few plain questions and hands them to your agent through your lanes. Nothing to copy or paste. Your agent asks before it spends or sends anything, and never puts passwords in a lane.</p>
    ${!gi.connected ? `<div class="card ask"><b>Connect to your agent first.</b> The setup wizard does it once.</div>` : ""}
    ${gi.instant === "off" ? `<div class="card ask"><b>Your agent's plan refused the instant-reply workflow.</b><p class="sub" style="margin:4px 0 0">The Genie still works: the Lanewire clock picks up anything unanswered, so expect answers within about 25 minutes instead of 1.</p></div>` : ""}
    ${G.step ? `<ol class="steps">${steps.map((s, i) => `<li ${i === G.step ? 'aria-current="step"' : ""}>${i}. ${s}</li>`).join("")}</ol>` : ""}`;
  const waiting = gi.commands.some(c => c.status === "waiting");
  if (waiting) gPoll();
  if (G.step === 0) {
    const caps = gi.caps;
    const last = name => [...gi.commands].reverse().find(c => c.subject === name && c.do.startsWith("automation."));
    m.innerHTML = head + (gi.automations.length ? `<h2>Your automations</h2><p class="sub" style="margin:0 0 10px">To turn one off, click the gear on its card and switch it to <b>Turned off</b>: it stops running and nothing is deleted. Switch it back to <b>Running</b> any time. <b>Remove</b> is in the gear too: it deletes the automation, and its lane and messages stay. Your agent confirms each change under Recent requests.</p>` + gi.automations.map((a, i) => { const lc = last(a.name);
      const open = gOpen === a.name, pend = lc && lc.status === "waiting" && ["automation.pause", "automation.resume", "automation.remove"].includes(lc.do);
      return `<div class="card auto-card"><div class="row" style="justify-content:space-between"><b>${esc(a.name)}</b><span class="row" style="gap:8px">${statusTag(a)}<button class="btn sm gear" data-gear="${i}" aria-expanded="${open}" aria-label="Settings for ${esc(a.name)}" title="Turn on or off, or remove">${GEAR}</button></span></div>
        <p class="sub" style="margin:4px 0 10px">${esc(a.runs)} &middot; posts in <b>${esc(a.lane)}</b>${a.note ? ` &middot; ${esc(a.note)}` : ""}</p>
        ${open ? `<div class="gearpanel">
          <div class="row" style="justify-content:space-between"><span><b>${a.paused ? "Turned off" : "Running"}</b><span class="sub" style="margin:0"> &middot; ${a.paused ? "it won't run until you switch it back on" : "it runs on its schedule"}</span></span>
          <button class="switch" role="switch" aria-checked="${!a.paused}" aria-label="Run ${esc(a.name)}" data-act="${a.paused ? "resume" : "pause"}" data-i="${i}" ${gi.connected && !pend ? "" : "disabled"}><span></span></button></div>
          ${pend ? `<p class="sub" style="margin:8px 0 0">Waiting for your agent to confirm. Usually a minute or two.</p>` : ""}
          ${gConfirm === a.name ? `<div class="card ask" style="margin:10px 0 0"><b>Remove "${esc(a.name)}"?</b><p class="sub" style="margin:4px 0 8px">This deletes the automation. Its lane and messages stay.</p><div class="row"><button class="btn sm danger" data-act="remove" data-i="${i}" ${gi.connected && !pend ? "" : "disabled"}>Yes, remove it</button><button class="btn sm" data-noremove="1">Cancel</button></div></div>`
            : `<div class="row" style="margin-top:10px"><button class="btn sm" data-askremove="${i}" ${gi.connected && !pend ? "" : "disabled"}>Remove this automation</button></div>`}
        </div>` : ""}
        <div class="row">${[["run", "Run now"], ["explain", "Explain it"], ["fix", "Fix it"]].map(([k, l]) => `<button class="btn sm" data-act="${k}" data-i="${i}" ${gi.connected ? "" : "disabled"}>${l}</button>`).join("")}</div>
        ${lc ? `<ul class="checks" style="margin-top:10px">${cmdLine(lc)}</ul>` : ""}<p class="err" id="ga${i}"></p></div>`; }).join("") : "")
      + `<div class="card"><h2 style="margin-top:0">${gi.automations.length ? "Add another" : "Start your first automation"}</h2>
        <p class="sub" style="margin-bottom:12px">Takes about two minutes. Building and testing it uses a few of your agent's message credits, and so does each run.</p>
        <div class="row"><button class="btn primary" id="gstart" ${gi.connected ? "" : "disabled"}>Start</button></div></div>
      <div class="card"><h2 style="margin-top:0">What can my agent do?</h2>
        ${caps ? `<p class="sub" style="margin:0 0 10px">Last answer: schedules <b>${esc(caps.schedules || (caps.workflows ? "yes" : "unknown"))}</b> &middot; Base44 apps <b>${caps.base44_apps ? "yes" : "no"}</b> &middot; connected: <b>${esc(caps.connected.join(", ") || "none")}</b></p>` : `<p class="sub" style="margin:0 0 10px">Asks your agent which services it can reach, so you pick something that will work.</p>`}
        <button class="btn" id="gcaps" ${gi.connected ? "" : "disabled"}>${caps ? "Ask again" : "Ask my agent"}</button><p class="err" id="gcerr"></p></div>
      ${gi.commands.length ? `<div class="card"><h2 style="margin-top:0">Recent requests to your agent</h2><ul class="checks">${[...gi.commands].reverse().slice(0, 8).map(cmdLine).join("")}</ul></div>` : ""}`;
    $("#gstart").onclick = () => { G = { step: 1, answers: {} }; render(); };
    $("#gcaps").onclick = async () => { const r = await call("genie_caps"); if (!r.ok) return $("#gcerr").textContent = r.error; render(); };
    m.querySelectorAll("[data-gear]").forEach(b => b.onclick = () => { const n = gi.automations[+b.dataset.gear].name; gOpen = gOpen === n ? null : n; gConfirm = null; render(); });
    m.querySelectorAll("[data-askremove]").forEach(b => b.onclick = () => { gConfirm = gi.automations[+b.dataset.askremove].name; render(); });
    m.querySelectorAll("[data-noremove]").forEach(b => b.onclick = () => { gConfirm = null; render(); });
    m.querySelectorAll("[data-act]").forEach(b => b.onclick = async () => { const a = gi.automations[+b.dataset.i], k = b.dataset.act;
      b.disabled = true; const r = await call("genie_action", k, a.name); if (!r.ok) { $("#ga" + b.dataset.i).textContent = r.error; b.disabled = false; return; }
      if (k === "remove") { gOpen = null; } gConfirm = null; render(); });
    m.querySelectorAll("[data-hf]").forEach(b => b.onclick = async () => { const c = gi.commands.find(x => x.id === b.dataset.hf); if (!c) return;
      if (c.do === "automation.create") { const q = c.request;
        G = { step: 2, recipe: q.recipe, answers: { ...q.answers, what: `${q.answers.what || ""} Fix from the last try: ${c.note || ""}`.trim() }, name: q.name, when: q.when, spec: { ...q.spec }, lane: q.lane, fixNote: c.note || "" };
        render(); return; }
      if (!gi.automations.some(x => x.name === c.subject)) { b.textContent = "Not on this computer"; b.disabled = true; return; }
      b.disabled = true; const r = await call("genie_action", "fix", c.subject); if (!r.ok) { b.textContent = r.error; return; } render(); });
    return;
  }
  const back = `<button class="btn" id="gback">Back</button>`, nav = () => { $("#gback") && ($("#gback").onclick = () => { G.step--; render(); }); };
  if (G.step === 1) {
    m.innerHTML = head + `<div class="grid">${Object.entries(gi.recipes).map(([k, r]) => `<button class="tile recipe" data-r="${k}" aria-pressed="${G.recipe === k}"><b>${esc(r.title)}</b><div class="sub" style="margin:6px 0 0">${esc(r.blurb)}</div></button>`).join("")}</div><div class="row" style="margin-top:18px">${back}</div>`;
    m.querySelectorAll("[data-r]").forEach(b => b.onclick = () => { G.recipe = b.dataset.r; G.step = 2; render(); }); nav(); return;
  }
  const r = gi.recipes[G.recipe];
  if (G.step === 2) {
    m.innerHTML = head + `${G.fixNote ? `<div class="card ask"><b>Fixing a request that hit a problem.</b><p class="sub" style="margin:4px 0 0">Your agent said: ${esc(G.fixNote)}</p><p class="sub" style="margin:4px 0 0">Its suggestion is added to "what you want" below. Change anything you like (for example the address it reads from), then press Next. Your choices for when it runs and where results land are kept.</p></div>` : ""}<div class="card"><h2 style="margin-top:0">${esc(r.title)}</h2>
      ${r.fields.map(([k, q, ph]) => `<label for="gf_${k}">${esc(q)}</label><input id="gf_${k}" placeholder="${esc(ph)}" value="${esc(G.answers[k] || "")}">`).join("")}
      <label for="gname">Give it a short name</label><input id="gname" maxlength="60" placeholder="e.g. New orders" value="${esc(G.name || "")}">
      <p class="sub" style="margin:12px 0 0">Getting data from an app: if it's one of your Base44 apps, your agent can usually read it. For other services (Google Sheets, Gmail, Notion...), connect them in your agent's settings first. If something is missing, your agent will say exactly what to connect.</p>
      <p class="sub" style="margin:8px 0 0"><b>On a Free plan,</b> your agent can only reach the internet over HTTPS: web pages and APIs whose address starts with https://. Anything that needs another kind of connection, such as a time server (NTP) or a raw database port, won't work. Give it an https:// address instead.</p>
      <p class="err" id="ge"></p><div class="row">${back}<button class="btn primary" id="gnext">Next</button></div></div>`;
    $("#gnext").onclick = () => { r.fields.forEach(([k]) => G.answers[k] = $("#gf_" + k).value.trim()); G.name = $("#gname").value.trim();
      if (!G.name || !G.answers.what) { $("#ge").textContent = "Fill in what you want and a short name."; return; } G.step = 3; render(); }; nav(); return;
  }
  if (G.step === 3) {
    G.when = G.when || "schedule"; G.spec = G.spec || { kind: "daily", time: "08:00", day: "Monday", every: 4 };
    const readSpec = () => { const g = id => m.querySelector(id); if (g("#gk")) G.spec.kind = g("#gk").value; if (g("#gd")) G.spec.day = g("#gd").value;
      if (g("#gt")) G.spec.time = g("#gt").value; if (g("#ge2")) G.spec.every = +g("#ge2").value; if (g("#gev")) G.spec.every = +g("#gev").value; };
    m.innerHTML = head + `<div class="card"><h2 style="margin-top:0">When should it run?</h2>
      ${Object.entries(gi.when).map(([k, l]) => `<label class="radio"><input type="radio" name="gw" value="${k}" ${G.when === k ? "checked" : ""}> ${esc(l)}</label>`).join("")}
      <div id="gsched">${G.when === "event" ? `<label for="gev">How often should your agent check for it?</label><select id="gev">${GCHECK.map(h => `<option value="${h}" ${h === +G.spec.every ? "selected" : ""}>${h === 24 ? "once a day (9 AM)" : h === 1 ? "every hour" : `every ${h} hours`}</option>`).join("")}</select>
        <p class="sub" style="margin:6px 0 0">Your agent can't be told the moment something changes, so it looks on this schedule and only posts when it finds a change. Each look uses message credits, found or not: about a quarter of a credit per run in our Free-plan tests.</p>`
        : `<div class="row"><div style="flex:1"><label for="gk">Repeat</label><select id="gk">${Object.entries(GKINDS).map(([k, l]) => `<option value="${k}" ${G.spec.kind === k ? "selected" : ""}>${l}</option>`).join("")}</select></div>
        ${G.spec.kind === "weekly" ? `<div style="flex:1"><label for="gd">Day</label><select id="gd">${GDAYS.map(d => `<option ${G.spec.day === d ? "selected" : ""}>${d}</option>`).join("")}</select></div>` : ""}
        ${G.spec.kind === "hours" ? `<div style="flex:1"><label for="ge2">How many hours apart</label><select id="ge2">${GEVERY.map(h => `<option value="${h}" ${h === +G.spec.every ? "selected" : ""}>${h === 1 ? "every hour" : `every ${h} hours`}</option>`).join("")}</select></div>`
          : `<div style="flex:1"><label for="gt">Time (${esc(S.tz || "your time zone")})</label><input id="gt" type="time" value="${esc(G.spec.time || "08:00")}"></div>`}</div>`}
        <p class="sub" style="margin:6px 0 0">It runs within 15 minutes of the time you pick.</p></div>
      <p class="sub" style="margin:10px 0 0">Each run uses your agent's message credits: about a quarter of a credit per run in our Free-plan tests. A daily run is about 30 runs a month. Every hour adds up fast: on a Free plan it can use most of the 6 daily credits.</p>
      <p class="err" id="ge"></p><div class="row">${back}<button class="btn primary" id="gnext">Next</button></div></div>`;
    m.querySelectorAll("[name=gw]").forEach(x => x.onchange = () => { readSpec(); G.when = x.value; if (G.when === "event" && !GCHECK.includes(+G.spec.every)) G.spec.every = 4; render(); });
    if ($("#gk")) $("#gk").onchange = () => { readSpec(); render(); };
    $("#gsched").hidden = G.when === "ask";
    $("#gnext").onclick = () => { readSpec(); if (G.when === "schedule" && G.spec.kind !== "hours" && !G.spec.time) { $("#ge").textContent = "Pick a time."; return; } G.step = 4; render(); }; nav(); return;
  }
  if (G.step === 4) {
    m.innerHTML = head + `<div class="card"><h2 style="margin-top:0">Where should results land?</h2>
      <div class="lanepick">${lanes.map(l => `<label class="radio"><input type="radio" name="gl" value="${esc(l.name)}" ${G.lane === l.name ? "checked" : ""}><span class="swatch" style="background:${esc(l.color)}"></span> ${esc(l.name)} <span class="sub" style="margin:0">&middot; ${esc(l.purpose)}</span></label>`).join("") || `<p class="sub">You have no lanes yet. Add one in Settings first.</p>`}</div>
      <p class="err" id="ge"></p><div class="row">${back}<button class="btn primary" id="gnext">Send to my agent</button></div></div>`;
    $("#gnext").onclick = async e => { const c = m.querySelector("[name=gl]:checked"); if (!c) { $("#ge").textContent = "Pick a lane."; return; } G.lane = c.value;
      e.target.disabled = true; const p = await call("genie_create", G.name, G.recipe, G.answers, G.when, G.spec, G.lane); e.target.disabled = false;
      if (!p.ok) { $("#ge").textContent = p.error; return; } G.id = p.id; G.step = 5; render(); }; nav(); return;
  }
  if (G.step === 5) {
    const c = gi.commands.find(x => x.id === G.id), a = gi.automations.find(x => x.name.toLowerCase() === (G.name || "").toLowerCase());
    const done = c && c.status !== "waiting";
    m.innerHTML = head + `<div class="card"><h2 style="margin-top:0">${done ? (c.status === "OK" ? "Built and tested" : "Your agent hit a problem") : "Your agent is building it"}</h2>
      ${done ? `<p class="sub">${esc(c.note || "")}</p>${a && c.status === "OK" ? `<p class="sub">${esc(a.runs)} &middot; posts in <b>${esc(a.lane)}</b>. The test run's message is in that lane.</p><p class="sub">To turn it off later: Automation Genie, then the gear on its card under Your automations.</p>` : ""}`
        : `<p class="sub">It checks it can reach <b>${esc(G.answers.source || "the source")}</b>, builds it, runs one test that posts in <b>${esc(G.lane)}</b>, and reports back here. Usually a minute or two. You can leave this page; the result also shows under Recent requests.</p>
           <ul class="checks">${c ? cmdLine(c) : ""}</ul>`}
      <div class="row">${done ? `<button class="btn primary" id="gdone">${c.status === "OK" ? "Done" : "Back to the Genie"}</button>${a ? `<button class="btn" id="glane">Open ${esc(a.lane)}</button>` : ""}` : `<button class="btn" id="gdone">Leave it running</button>`}</div></div>`;
    $("#gdone").onclick = () => { G = { step: 0 }; render(); };
    if ($("#glane")) $("#glane").onclick = () => { G = { step: 0 }; go({ name: "lane", lane: a.lane }); };
  }
}

// ---------- wizard
let W = { lanes: null, label: "", prompt: "", sched: null, instant: "" };
async function wizard(m) {
  const step = view.step || 0, names = ["Welcome", "Your lanes", "Connect", "Paste the card", "Done"];
  const head = `<ol class="steps" aria-label="Setup steps">${names.map((n, i) => `<li ${i === step ? 'aria-current="step"' : ""}>${i + 1}. ${n}</li>`).join("")}</ol>`;
  const st = await call("wizard_starters");
  if (!W.sched) W.sched = { hours: st.hours, tz: st.tz };
  if (step === 0) {
    m.innerHTML = head + `<h1>Welcome to Lanewire</h1><p class="sub">Lanewire gives you a few labelled, two-way lanes with your Base44 Superagent. A lane is a line between you and your agent for one subject. Your agent posts into it; you answer in it. Name one for each thing you want to hear about.</p>
      <div class="card"><p>Setup takes about five minutes and is the only time you copy and paste: name your lanes, copy one prompt into your agent's chat, then paste its short answer back here. After that, everything travels through your lanes. Nothing secret is ever typed, pasted or shown: only public keys cross over.</p>
      <h2>Before you start</h2>
      <p class="sub" style="margin-bottom:10px">Lane messages are stored in your Base44 app, so Base44's terms apply to them. On every plan except Enterprise, Base44 can use app data to train AI models, with no opt-out, and Base44 may access Superagent data for support and security.</p>
      <p class="sub"><b>Don't send card numbers, health records, passwords or other sensitive data through a lane.</b> Base44's terms don't allow that without a separate agreement with them.</p>
      <p class="sub">Your agent answers on its own using workflows, which spend your Superagent's message credits: about one per message in an Instant reply lane.</p>
      <p class="sub" style="font-size:13px">Lanewire is not made by or affiliated with Base44. Base44 and Superagent are Base44's names.</p>
      <button class="btn primary" id="n">I understand, start</button></div>`;
    $("#n").onclick = () => go({ name: "wizard", step: 1 });
  } else if (step === 1) {
    W.lanes ??= st.starters.slice(0, 3).map(x => ({ ...x }));
    m.innerHTML = head + `<h1>Name your lanes</h1><p class="sub">Start with two or three. Each one needs a name, what it's for, and how your agent should handle it. You can change them later in Settings, without copying anything.</p>
      <div id="rows"></div><div class="row" style="margin-bottom:16px"><button class="btn" id="add" type="button">Add a lane</button></div>
      <div class="card"><div id="sp"></div><label for="lbl">Name for this computer</label><input id="lbl" maxlength="40" value="${esc(W.label || "")}" placeholder="e.g. Home PC"></div>
      <div class="err" id="e" role="alert"></div><div class="row"><button class="btn" id="b">Back</button><button class="btn primary" id="n">Next</button></div>`;
    const redraw = laneEditor($("#rows"), W.lanes, st.colors); schedulePicker($("#sp"), W.sched);
    $("#add").onclick = () => { if (W.lanes.length < 8) { W.lanes.push({ name: "", purpose: "", color: st.colors[W.lanes.length % st.colors.length], wake: "batched" }); redraw(); } };
    $("#lbl").oninput = e => W.label = e.target.value;
    $("#b").onclick = () => go({ name: "wizard", step: 0 });
    $("#n").onclick = async () => { const r = await call("wizard_save", W.lanes, W.label, W.sched.hours, W.sched.tz); if (!r.ok) return $("#e").textContent = r.error; W.prompt = r.prompt; go({ name: "wizard", step: 2 }); };
  } else if (step === 2) {
    m.innerHTML = head + `<h1>Give your agent this prompt</h1><p class="sub">Open your Superagent's chat, paste this as one message and send it. It sets up the relay, your lanes and two workflows so your agent can answer on its own. It contains your lane names and this computer's public key. Nothing in it is secret.</p>
      <div class="card"><pre class="prompt" id="pp">${esc(W.prompt)}</pre><div class="row"><button class="btn primary" id="cp">Copy prompt</button><span class="sub" style="margin:0">${W.prompt.length} characters</span></div></div>
      <div class="row"><button class="btn" id="b">Back</button><button class="btn primary" id="n">My agent replied</button></div>`;
    $("#cp").onclick = e => copy(W.prompt, e.target);
    $("#b").onclick = () => go({ name: "wizard", step: 1 }); $("#n").onclick = () => go({ name: "wizard", step: 3 });
  } else if (step === 3) {
    m.innerHTML = head + `<h1>Paste your agent's answer</h1><p class="sub">It starts with <b>LANEWIRE CONNECTION CARD v1</b>. Lanewire then tests your agent's relay in 12 ways. This takes about half a minute.</p>
      <div class="card"><label for="cd">Connection card</label><textarea id="cd" spellcheck="false"></textarea><div class="err" id="e" role="alert"></div>
      <div class="row"><button class="btn" id="b">Back</button><button class="btn primary" id="n">Connect and test</button></div></div><div id="res" aria-live="polite"></div>`;
    $("#b").onclick = () => go({ name: "wizard", step: 2 });
    $("#n").onclick = async e => { e.target.disabled = true; $("#e").textContent = ""; $("#res").innerHTML = `<p class="sub" id="prog">Reaching your agent's relay...</p>`;
      const poll = setInterval(async () => { const p = await call("selftest_progress"); if (p && p.n && $("#prog")) $("#prog").textContent = `Check ${p.i} of ${p.n}: ${p.name}`; }, 700);
      const r = await call("connect", $("#cd").value); clearInterval(poll); e.target.disabled = false;
      $("#res").innerHTML = r.results ? `<div class="card"><ul class="checks">${r.results.map(x => `<li><span class="${x.ok ? "pass" : "fail"}">${x.ok ? "PASS" : "FAIL"}</span>${esc(x.name)}<span class="note">${esc(x.note)}</span></li>`).join("")}</ul></div>` : "";
      if (!r.ok) return $("#e").textContent = r.error; go({ name: "wizard", step: 4 }); };
  } else {
    await refresh();
    const off = S.instant === "off", unknown = S.instant === "unknown";
    m.innerHTML = head + `<h1>You're connected</h1><p class="sub">Your agent passed all 12 checks. That was the last copy and paste.</p>
      <div class="card">${off ? `<p><b>Your agent's plan refused the instant-reply workflow.</b> The Lanewire clock picks up Instant reply lanes and the Genie instead, so expect answers within about 25 minutes.</p>`
        : unknown ? `<p><b>Your agent's card didn't say whether its workflows were set up.</b> Open Health and press "Ask my agent for a health check" to find out.</p>`
        : `<p>Instant reply lanes answer within a minute or two, and "Check every few hours" lanes are answered ${hoursText(S.hours)}.</p>`}
      <p class="sub" style="margin:0">Next: open the Automation Genie to set up your first automation, or tell your agent what to post in a lane from Setup.</p></div>
      <div class="row"><button class="btn primary" id="n">Open my lanes</button><button class="btn" id="g">Automation Genie</button></div>`;
    $("#n").onclick = () => go({ name: "home" }); $("#g").onclick = () => go({ name: "genie" });
  }
}

// ---------- lane
async function lane(m, name) {
  const l = S.lanes.find(x => x.name === name) || { name, color: "", purpose: "", wake: "batched" };
  const md = modeOf(l.wake), msgs = await call("messages", name);
  const late = S.instant === "off" && l.wake === "wake_now";
  const note = l.wake === "wake_now" && !late ? "Your agent wakes as soon as you send. Expect an answer within a minute or two."
    : late ? "Your agent's plan refused the instant workflow, so the Lanewire clock answers here within about 25 minutes."
    : l.wake === "batched" ? `Your agent answers at its next scheduled check (${hoursText(S.hours)}).` : "";
  m.innerHTML = `<h1><span class="swatch" style="display:inline-block;background:${esc(l.color)};margin-right:8px"></span>${esc(l.name)}</h1>
    <p class="sub">${esc(l.purpose)}<br><span class="modetag">${esc(md.name)}</span> ${esc(md.short)}</p>
    <div class="msgs" role="log" aria-label="Messages in ${esc(l.name)}">${msgs.length ? msgs.map(x => `<article class="msg ${x.dir === "out" ? "out" : ""}" style="--lc:${esc(l.color)}">
      <div class="meta">${x.dir === "out" ? "You" : "Your agent"}${x.kind === "needs_you" ? '<span class="tag need">NEEDS YOU</span>' : x.kind === "heads_up" ? '<span class="tag heads">HEADS-UP</span>' : ""}<span>${esc(localTime(x.created))}</span></div>
      <div>${esc(x.text).replace(/\n/g, "<br>")}</div>
      ${x.choices && x.question_id && !x.answered ? `<div class="choices">${x.choices.map(c => `<button class="btn" data-q="${esc(x.question_id)}" data-a="${esc(c)}">${esc(c)}</button>`).join("")}</div>` : ""}
      ${x.answered ? '<div class="meta" style="margin-top:6px">Answered</div>' : ""}</article>`).join("") : `<p class="empty">Nothing here yet. Your agent will post when it has something for this lane.</p>`}</div>
    ${l.wake === "read_only" ? `<p class="sub">This is an Updates only lane: your agent posts here and you read. To reply, change the lane in Settings.</p>` : `<div class="composer"><label for="tx">Write in ${esc(l.name)}</label><textarea id="tx" maxlength="4000"></textarea>
      ${note ? `<p class="sub" style="margin:6px 0 0;font-size:13px">${note}</p>` : ""}
      <div class="err" id="e" role="alert"></div><div class="row"><button class="btn primary" id="sd">Send</button><button class="btn" id="sy">Check for new messages</button></div></div>`}
`;
  m.querySelectorAll("[data-q]").forEach(b => b.onclick = async () => { b.disabled = true; const r = await call("send", name, b.dataset.a, b.dataset.q); report(r); go(view); });
  if ($("#sd")) { $("#sd").onclick = async e => {
      e.target.disabled = true; const r = await call("send", name, $("#tx").value); e.target.disabled = false; if (report(r)) go(view); };
    $("#sy").onclick = async () => { report(await call("sync_now")); go(view); };
    $("#tx").onkeydown = e => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) $("#sd").click(); }; }
  const last = m.querySelector(".msg:last-of-type"); if (last) last.scrollIntoView({ block: "nearest" });
}
function report(r) {
  const e = $("#e"); if (!e) return r.ok;
  e.textContent = r.ok ? (r.failed ? "Your agent's relay refused one message: the lane may be Updates only, or gone." : "") : r.busy ? `Your agent is busy. Lanewire will try again in about ${r.retry_after} seconds; your message is kept.` : r.offline ? "No connection. Your message is kept and will go when you're back online." : r.error;
  return r.ok;
}

// ---------- setup (the only copy-paste left: first connect, setup updates, revoking)
async function setupView(m) {
  const connect = await call("prompt", "connect"), revoke = await call("prompt", "revoke");
  m.innerHTML = `<h1>Setup</h1><p class="sub">Day to day you never copy anything: lane changes, the Genie and these requests reach your agent through your lanes.</p>
    <div class="card"><h2 style="margin-top:0">Teach a lane</h2><p class="sub" style="margin-bottom:10px">Tell your agent what to post in one lane. It confirms in that lane.</p>
      <div class="row"><div style="flex:1"><label for="tl">Lane</label><select id="tl">${S.lanes.map(l => `<option>${esc(l.name)}</option>`).join("")}</select></div>
      <div style="flex:2"><label for="tw">Post there</label><input id="tw" placeholder="e.g. failed deploys and new errors"></div><div style="flex:1"><label for="tn">When</label><input id="tn" placeholder="e.g. as they happen"></div></div>
      <div class="err" id="te" role="alert"></div><button class="btn primary" id="ts" ${S.connected ? "" : "disabled"}>Send to my agent</button> <span class="ok" id="tok" aria-live="polite"></span></div>
    <div class="card"><h2 style="margin-top:0">${S.connected ? "Update my agent's setup" : "Connect"}</h2>
      <p class="sub" style="margin-bottom:10px">${S.connected ? "Only when Lanewire asks for it, for example after an upgrade. Safe to run again: it keeps your lanes, messages and pairing. Paste the card it replies with in the setup wizard's last step." : "Pairs this computer. The setup wizard walks you through it."}</p>
      <pre class="prompt" id="p_c"></pre><button class="btn primary" id="cc">Copy</button>${S.connected ? ` <button class="btn" id="cw">Paste the card</button>` : ""}</div>
    <div class="card"><h2 style="margin-top:0">Revoke this computer</h2><p class="sub" style="margin-bottom:10px">Lost or replaced it? Paste this into your agent's chat from anywhere.</p>
      <pre class="prompt" id="p_r"></pre><button class="btn primary" id="cr">Copy</button></div>`;
  $("#p_c").textContent = connect; $("#p_r").textContent = revoke;
  $("#cc").onclick = e => copy(connect, e.target); $("#cr").onclick = e => copy(revoke, e.target);
  if ($("#cw")) $("#cw").onclick = () => go({ name: "wizard", step: 3 });
  $("#ts").onclick = async e => { e.target.disabled = true; const r = await call("teach", $("#tl").value, $("#tw").value, $("#tn").value); e.target.disabled = false;
    if (!r.ok) return $("#te").textContent = r.error; $("#te").textContent = ""; $("#tok").textContent = "Sent. Your agent confirms in that lane."; };
}

// ---------- doctor and settings
async function doctor(m) {
  m.innerHTML = `<h1>Health</h1><p class="sub">Checks this computer and your agent's relay. Uses one call.</p><div class="card" id="dc"><p class="sub">Checking...</p></div>
    <div class="card"><h2 style="margin-top:0">Ask my agent for a health check</h2><p class="sub" style="margin-bottom:10px">Your agent checks its relay, the table locks and both Lanewire workflows, and answers under Automation Genie &gt; Recent requests. Uses a message credit.</p>
      <button class="btn" id="ah" ${S.connected ? "" : "disabled"}>Ask my agent</button> <span class="ok" id="ahm" aria-live="polite"></span></div>`;
  $("#ah").onclick = async e => { e.target.disabled = true; const r = await call("agent_health"); $("#ahm").textContent = r.ok ? "Sent. The answer appears in Automation Genie under Recent requests." : r.error; };
  const r = await call("doctor");
  $("#dc").innerHTML = `<ul class="checks">${r.checks.map(x => `<li><span class="${x.ok ? "pass" : "fail"}">${x.ok ? "OK" : "CHECK"}</span>${esc(x.name)}<span class="note">${esc(x.note)}</span></li>`).join("")}</ul>`;
}
async function settings(m) {
  const st = await call("wizard_starters");
  const P = { hours: S.hours, tz: S.tz || st.tz };
  const L = S.lanes.map(l => ({ ...l }));
  m.innerHTML = `<h1>Settings</h1>
    ${S.needs_upgrade ? `<div class="card ask"><b>Your agent's setup is from an older Lanewire.</b><p class="sub" style="margin:4px 0 8px">One paste brings it up to date, so the Genie and lane changes work without copying. Your lanes, messages and pairing stay.</p><button class="btn primary" id="upg">Update my agent's setup</button></div>` : ""}
    <div class="card"><h2 style="margin-top:0">Lanes</h2><p class="sub" style="margin-bottom:10px">Changes go to your agent through your lanes when you save. Nothing to copy.</p><div id="rows"></div>
      <div class="row"><button class="btn" id="add" type="button">Add a lane</button></div>
      <div class="err" id="e2" role="alert"></div><button class="btn primary" id="sv2">Save lanes</button> <span class="ok" id="okl" aria-live="polite"></span></div>
    <div class="card"><h2 style="margin-top:0">Scheduled check</h2><div id="sp"></div>
      <p class="sub" style="margin:6px 0 0">Saving sends the new timing to your agent through your lanes. Nothing to copy.</p>
      <div class="err" id="e4" role="alert"></div><button class="btn" id="sv4">Save schedule</button><div id="up"></div></div>
    <div class="card"><h2 style="margin-top:0">This app</h2>
    <label for="th">Theme</label><select id="th"><option value="dark">Dark</option><option value="light">Light</option></select>
    <label for="cap">Most calls a month from this computer</label><input id="cap" type="number" min="100" max="100000" value="${S.monthly_cap}">
    <p class="sub" style="margin:6px 0 0">Every check is one call. On the Free plan your whole app has about 10,000 a month. At 3,000, Lanewire checks about every 15 minutes in the background and every 30 seconds while you're looking, until the month's share runs low.</p>
    <label for="iv">Seconds between background checks (at least)</label><input id="iv" type="number" min="60" max="3600" value="${S.interval}">
    <label for="nt">Desktop notifications</label><select id="nt"><option value="off">Off</option><option value="needs_you">Only when your agent needs you</option></select>
    <div class="err" id="e" role="alert"></div><button class="btn primary" id="sv">Save</button> <span id="okm" class="ok" aria-live="polite"></span></div>
    <div class="card"><h2 style="margin-top:0">This computer</h2><p class="sub" style="margin:0">Key: ${esc(S.device_short)} &middot; ${S.key_storage === "file" ? "kept in a file only you can read" : "kept in your system keyring"}${S.connected ? " &middot; relay " + esc(S.relay_short) : ""}</p></div>
    <details class="card"><summary>Advanced: setup kit address</summary><p class="sub" style="margin:8px 0">Only for testing a copy of the setup kit. Paste its address, a space, then its SHA-256. Leave empty for the normal kit.</p>
      <input id="kit" placeholder="https://... 64-character SHA-256" value=""><div class="err" id="e3" role="alert"></div><button class="btn" id="sv3">Save kit address</button> <span class="sub" id="kitm">${S.kit_custom ? "Using a test kit." : "Using the normal kit."}</span></details>`;
  const redraw = laneEditor($("#rows"), L, st.colors); schedulePicker($("#sp"), P);
  if ($("#upg")) $("#upg").onclick = () => go({ name: "setup" });
  $("#add").onclick = () => { if (L.length < 8) { L.push({ name: "", purpose: "", color: st.colors[L.length % st.colors.length], wake: "batched" }); redraw(); } };
  $("#sv2").onclick = async e => { e.target.disabled = true; const r = await call("lanes_save", L); e.target.disabled = false; if (!r.ok) return $("#e2").textContent = r.error; $("#e2").textContent = ""; await refresh();
    $("#okl").textContent = !S.connected ? "Saved." : r.sent ? `Saved. ${r.sent} change${r.sent > 1 ? "s" : ""} sent to your agent; see Automation Genie > Recent requests.` : r.applied ? `Saved. ${r.applied} change${r.applied > 1 ? "s" : ""} applied by your agent's relay.` : "No changes."; };
  $("#sv4").onclick = async () => { const r = await call("schedule_save", P.hours, P.tz); if (!r.ok) return $("#e4").textContent = r.error; $("#e4").textContent = ""; await refresh();
    $("#up").innerHTML = `<p class="ok">${r.sent ? "Saved and sent to your agent; see Automation Genie > Recent requests." : "Saved."}</p>`; };
  $("#th").value = S.theme; $("#nt").value = S.notify;
  $("#th").onchange = async e => { await call("settings_set", "theme", e.target.value); refresh(); };
  $("#sv").onclick = async () => { for (const [k, v] of [["monthly_cap", $("#cap").value], ["interval", $("#iv").value], ["notify", $("#nt").value]]) { const r = await call("settings_set", k, v); if (!r.ok) return $("#e").textContent = `${k}: ${r.error}`; } $("#e").textContent = ""; $("#okm").textContent = "Saved"; refresh(); };
  $("#sv3").onclick = async () => { const r = await call("settings_set", "kit", $("#kit").value); if (!r.ok) return $("#e3").textContent = r.error; $("#e3").textContent = ""; await refresh(); $("#kitm").textContent = S.kit_custom ? `Saved at ${new Date().toLocaleTimeString()}. Setup > Update my agent's setup now uses this test kit.` : "Saved. Using the normal kit."; };
}

document.querySelectorAll(".nav").forEach(b => b.onclick = () => go({ name: b.dataset.view }));
async function about() {
  const a = await call("about"), d = $("#aboutbox");
  d.innerHTML = `<div class="about"><h2 id="abt" style="margin-top:0">Lanewire ${esc(a.version)}</h2>
    <p class="sub" style="margin:0 0 14px">Two-way lanes for your Base44 Superagent. A VCC release. Apache-2.0.</p>
    <button class="badge" id="iim" aria-label="Indica Independent Media on GitHub (opens your browser)"><img id="iimg" src="${esc(a.badge)}" width="400" height="200" alt="Indica Independent Media, created with Creative Clarity"></button>
    <p class="sub" style="margin:12px 0 0;font-size:12px">The badge loads from badge.osintnet.uk while this panel is open. Not made by, endorsed by or affiliated with Base44 or Wix.</p>
    <div class="row" style="justify-content:flex-end;margin-top:14px"><button class="btn" id="abclose">Close</button></div></div>`;
  $("#iimg").onerror = () => { $("#iimg").onerror = null; $("#iimg").src = "iim-badge.svg"; };
  $("#iim").onclick = () => call("open_url", a.github);
  $("#abclose").onclick = () => d.close();
  d.showModal();
}
async function boot() {
  api = window.pywebview.api;
  $("#about").onclick = about;
  document.querySelector(".brand").onclick = () => go({ name: "home" });
  const h = decodeURIComponent(location.hash.slice(1));  // optional start view, e.g. #lane=Approvals (used for screenshots)
  if (h.startsWith("lane=")) view = { name: "lane", lane: h.slice(5) }; else if (h.startsWith("wizard=")) view = { name: "wizard", step: +h.slice(7) };
  else if (h.startsWith("genie=")) { view = { name: "genie" }; G = { step: +h.slice(6), answers: {}, recipe: "app_data" }; } else if (h && h !== "about") view = { name: h };
  await refresh(); render(); if (h === "about") about();
  setInterval(async () => { const r = await call("tick", document.visibilityState === "visible" && document.hasFocus()); if (r && !r.skipped) { await refresh(); if (view.name === "lane" && r.received) render(); } }, 15000);
}
window.addEventListener("pywebviewready", boot);
