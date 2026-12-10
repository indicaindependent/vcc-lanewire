// Lanewire window. All data comes from the Python side through window.pywebview.api.
"use strict";
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
// How the agent handles a lane. The internal ids never change (the relay and tables use them);
// the names people see depend on whether their plan has workflows.
const MODES = {
  workflows: [
    { id: "wake_now", name: "Instant reply", short: "answers within a minute or two",
      help: "Your agent wakes up the moment you send a message here and answers within a minute or two. Each message you send uses 1 of your Superagent's message credits." },
    { id: "batched", name: "Scheduled check", short: "answered at the next scheduled check",
      help: "Your agent looks at this lane on a schedule (you pick how often) and answers everything waiting at once. It only uses a credit when something is waiting." },
    { id: "read_only", name: "Updates only", short: "your agent posts, you read",
      help: "Your agent posts here and you read. You can't reply in this lane. Good for a daily summary." }],
  free: [
    { id: "batched", name: "Answer when I ask", short: "waits until you ask your agent to check",
      help: "Your messages wait here until you press \"Ask my agent to check\" (it copies one line to paste into your agent's chat, using 1 message credit) or until you next chat with your agent." },
    { id: "read_only", name: "Updates only", short: "your agent posts, you read",
      help: "Your agent posts here and you read. You can't reply in this lane. Good for a daily summary." }]
};
const PLAN = () => (S && S.plan) || "free";
const modeOf = (id, plan = PLAN()) => MODES[plan].find(x => x.id === id) || MODES[plan].find(x => x.id === "batched");
const HOURS = [1, 2, 3, 4, 6, 8, 12, 24];
const hoursText = h => h === 24 ? "once a day (9 AM)" : h === 1 ? "every hour" : `every ${h} hours`;

// Shared lane editor: used by the setup wizard and by Settings.
function laneEditor(box, lanes, plan, colors) {
  const draw = () => {
    box.innerHTML = lanes.map((l, i) => { const modes = MODES[plan];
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

// The plan switch: used by the setup wizard and by Settings.
function planPicker(box, st) {
  const draw = () => {
    const on = st.plan === "workflows";
    box.innerHTML = `<div class="switchrow"><button type="button" class="switch" role="switch" aria-checked="${on}" id="plsw"><span class="knob"></span></button>
      <label for="plsw" class="switchlbl"><b>My Base44 plan includes workflows</b><small>${on
        ? "On: Lanewire sets up workflows in your agent so Instant reply and Scheduled check lanes answer on their own."
        : "Off: for the Free plan or any plan without workflows. Your agent answers when you ask it to check, or when you next chat with it."}</small></label></div>
      <p class="sub" style="margin:8px 0 0;font-size:13px">Not sure? Open your Superagent and look for a Workflows section in its settings. If it isn't there, leave this off.</p>
      ${on ? `<div class="row" style="margin-top:10px"><div style="flex:1"><label for="hr">Scheduled check runs</label><select id="hr">${HOURS.map(h => `<option value="${h}" ${h === st.hours ? "selected" : ""}>${hoursText(h)}</option>`).join("")}</select></div>
        <div style="flex:1"><label for="tz">Your time zone</label><input id="tz" value="${esc(st.tz)}" placeholder="America/New_York"></div></div>` : ""}`;
    $("#plsw", box).onclick = () => { st.plan = on ? "free" : "workflows"; draw(); st.onchange && st.onchange(); };
    if (on) { $("#hr", box).onchange = e => st.hours = +e.target.value; $("#tz", box).oninput = e => st.tz = e.target.value; }
  };
  draw();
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
  if (!S.connected && !["prompts", "settings", "doctor", "genie"].includes(view.name) && view.name !== "wizard") view = { name: "wizard", step: 0 };
  if (view.name === "wizard") return wizard(m);
  if (view.name === "lane") return lane(m, view.lane);
  if (view.name === "prompts") return promptsView(m);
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
    : `<div class="card genie-cta"><div><b>Set up your first automation</b><p class="sub" style="margin:4px 0 0">The Automation Genie walks you through it one question at a time and writes the prompts for you.</p></div><button class="btn primary" data-g="1">Open the Genie</button></div>`);
  m.querySelectorAll(".tile[data-lane]").forEach(b => b.onclick = () => go({ name: "lane", lane: b.dataset.lane }));
  m.querySelectorAll("[data-g]").forEach(b => b.onclick = () => go({ name: "genie" }));
}
const statusTag = a => a.paused ? '<span class="tag">PAUSED</span>' : a.status === "OK" ? '<span class="tag okt">WORKING</span>' : '<span class="tag heads">NEEDS A FIX</span>';

// ---------- Automation Genie
let G = { step: 0 };
async function genieView(m) {
  const gi = await call("genie_info"), lanes = S.lanes;
  const steps = ["Start", "Pick", "Details", "When", "Lane", "Hand it over"];
  const head = `<h1>Automation Genie</h1><p class="sub">Your agent does the work. The Genie asks a few plain questions, writes the prompt, and keeps it safe: no passwords in lanes, and your agent asks before it spends or sends anything.</p>
    ${G.step ? `<ol class="steps">${steps.map((s, i) => `<li ${i === G.step ? 'aria-current="step"' : ""}>${i}. ${s}</li>`).join("")}</ol>` : ""}`;
  const handover = (p, after = "") => `<pre class="prompt" id="gp">${esc(p)}</pre><div class="row"><button class="btn primary" id="gcopy">Copy prompt</button><button class="btn" id="gopen">Open my agent's chat</button><span class="sub" style="margin:0" id="gm" aria-live="polite"></span></div>${after}`;
  const wireHandover = p => { $("#gcopy").onclick = e => { copy(p, e.target); $("#gm").textContent = "Copied. Paste it into your agent's chat (1 message credit)."; };
    $("#gopen").onclick = async () => { const r = await call("open_agent"); $("#gm").textContent = r.ok ? "Opened your agent's chat." : r.error; }; };
  if (G.step === 0) {
    const caps = gi.caps;
    m.innerHTML = head + (gi.automations.length ? `<h2>Your automations</h2>` + gi.automations.map((a, i) => `<div class="card auto-card"><div class="row" style="justify-content:space-between"><b>${esc(a.name)}</b>${statusTag(a)}</div>
        <p class="sub" style="margin:4px 0 10px">${esc(a.runs)} &middot; posts in <b>${esc(a.lane)}</b>${a.note ? ` &middot; ${esc(a.note)}` : ""}</p>
        <div class="row">${[["run", "Run now"], ["explain", "Explain it"], ["fix", "Fix it"], [a.paused ? "resume" : "pause", a.paused ? "Resume" : "Pause"], ["remove", "Remove"]].map(([k, l]) => `<button class="btn sm" data-act="${k}" data-i="${i}">${l}</button>`).join("")}</div><div id="ga${i}"></div></div>`).join("") : "")
      + `<div class="card"><h2 style="margin-top:0">${gi.automations.length ? "Add another" : "Start your first automation"}</h2>
        <p class="sub" style="margin-bottom:12px">Takes about two minutes and two message credits: one to build and test it, and one optional check of what your agent can do first.</p>
        <div class="row"><button class="btn primary" id="gstart">Start</button></div></div>
      <div class="card"><h2 style="margin-top:0">Optional: what can my agent do?</h2>
        ${caps ? `<p class="sub" style="margin:0 0 10px">Last check: workflows <b>${caps.workflows ? "yes" : "no"}</b> &middot; Base44 apps <b>${caps.base44_apps ? "yes" : "no"}</b> &middot; connected: <b>${esc(caps.connected.join(", ") || "none")}</b></p>` : `<p class="sub" style="margin:0 0 10px">Asks your agent which services it can reach, so you pick something that will work. 1 message credit.</p>`}
        <details><summary>${caps ? "Check again" : "Check now"}</summary>${handover(gi.capabilities_prompt)}
        <label for="gcap">Paste the Capabilities card your agent replies with</label><textarea id="gcap" style="min-height:70px"></textarea><button class="btn" id="gcapsave" style="margin-top:8px">Save</button><p class="err" id="gcerr"></p></details></div>`;
    $("#gstart").onclick = () => { G = { step: 1, answers: {} }; render(); };
    if ($("#gcopy")) wireHandover(gi.capabilities_prompt);
    if ($("#gcapsave")) $("#gcapsave").onclick = async () => { const r = await call("genie_caps", $("#gcap").value); if (r.ok) render(); else $("#gcerr").textContent = r.error; };
    m.querySelectorAll("[data-act]").forEach(b => b.onclick = async () => { const a = gi.automations[+b.dataset.i], k = b.dataset.act;
      const r = await call("genie_action", k, a.name); const box = $("#ga" + b.dataset.i);
      if (!r.ok) { box.innerHTML = `<p class="err">${esc(r.error)}</p>`; return; }
      box.innerHTML = `<p class="sub" style="margin:12px 0 6px">Paste this in your agent's chat.${k === "fix" ? " It includes the last problem your agent posted, if any." : ""}</p>` + handover(r.prompt, k === "fix" ? `<label>Paste the updated Automation card here</label><textarea id="gfixcard" style="min-height:70px"></textarea><button class="btn" id="gfixsave" style="margin-top:8px">Save</button><p class="err" id="gferr"></p>` : "");
      wireHandover(r.prompt);
      if ($("#gfixsave")) $("#gfixsave").onclick = async () => { const s = await call("genie_card", $("#gfixcard").value); if (s.ok) render(); else $("#gferr").textContent = s.error; };
    });
    return;
  }
  const back = `<button class="btn" id="gback">Back</button>`, nav = () => { $("#gback") && ($("#gback").onclick = () => { G.step--; render(); }); };
  if (G.step === 1) {
    m.innerHTML = head + `<div class="grid">${Object.entries(gi.recipes).map(([k, r]) => `<button class="tile recipe" data-r="${k}" aria-pressed="${G.recipe === k}"><b>${esc(r.title)}</b><div class="sub" style="margin:6px 0 0">${esc(r.blurb)}</div></button>`).join("")}</div><div class="row" style="margin-top:18px">${back}</div>`;
    m.querySelectorAll("[data-r]").forEach(b => b.onclick = () => { G.recipe = b.dataset.r; G.step = 2; render(); }); nav(); return;
  }
  const r = gi.recipes[G.recipe];
  if (G.step === 2) {
    m.innerHTML = head + `<div class="card"><h2 style="margin-top:0">${esc(r.title)}</h2>
      ${r.fields.map(([k, q, ph]) => `<label for="gf_${k}">${esc(q)}</label><input id="gf_${k}" placeholder="${esc(ph)}" value="${esc(G.answers[k] || "")}">`).join("")}
      <label for="gname">Give it a short name</label><input id="gname" maxlength="60" placeholder="e.g. New orders" value="${esc(G.name || "")}">
      <p class="sub" style="margin:12px 0 0">Getting data from an app: if it's one of your Base44 apps, your agent can usually read it. For other services (Google Sheets, Gmail, Notion...), connect them in your agent's settings first. If something is missing, your agent will tell you exactly what to connect.</p>
      <p class="err" id="ge"></p><div class="row">${back}<button class="btn primary" id="gnext">Next</button></div></div>`;
    $("#gnext").onclick = () => { r.fields.forEach(([k]) => G.answers[k] = $("#gf_" + k).value.trim()); G.name = $("#gname").value.trim();
      if (!G.name || !G.answers.what) { $("#ge").textContent = "Fill in what you want and a short name."; return; } G.step = 3; render(); }; nav(); return;
  }
  if (G.step === 3) {
    const free = PLAN() !== "workflows"; if (free) G.when = "ask"; G.when = G.when || "schedule";
    m.innerHTML = head + `<div class="card"><h2 style="margin-top:0">When should it run?</h2>
      ${free ? `<p class="sub">Your setup says your Base44 plan doesn't include workflows, so your agent runs it when you ask: Lanewire gives you a one-line "Run now" prompt. If your plan does include workflows, switch that on in Settings to unlock schedules and triggers.</p>` :
      Object.entries(gi.when).map(([k, l]) => `<label class="radio"><input type="radio" name="gw" value="${k}" ${G.when === k ? "checked" : ""}> ${esc(l)}</label>`).join("") +
      `<div id="gsched"><label for="gs">${G.when === "event" ? "What should trigger it?" : "How often, and when?"}</label><input id="gs" placeholder="${G.when === "event" ? "e.g. a new record in my Orders table" : "e.g. every day at 8 AM"}" value="${esc(G.schedule || "")}"></div>
       <p class="sub" style="margin:10px 0 0">Each run that wakes your agent uses 1 message credit. A daily run is about 30 a month.</p>`}
      <p class="err" id="ge"></p><div class="row">${back}<button class="btn primary" id="gnext">Next</button></div></div>`;
    m.querySelectorAll("[name=gw]").forEach(x => x.onchange = () => { G.when = x.value; G.schedule = $("#gs")?.value; render(); });
    if ($("#gsched")) $("#gsched").hidden = G.when === "ask";
    $("#gnext").onclick = () => { G.schedule = $("#gs")?.value.trim() || ""; if (G.when !== "ask" && !G.schedule) { $("#ge").textContent = "Say when it should run."; return; } G.step = 4; render(); }; nav(); return;
  }
  if (G.step === 4) {
    m.innerHTML = head + `<div class="card"><h2 style="margin-top:0">Where should results land?</h2>
      <div class="lanepick">${lanes.map(l => `<label class="radio"><input type="radio" name="gl" value="${esc(l.name)}" ${G.lane === l.name ? "checked" : ""}><span class="swatch" style="background:${esc(l.color)}"></span> ${esc(l.name)} <span class="sub" style="margin:0">&middot; ${esc(l.purpose)}</span></label>`).join("") || `<p class="sub">You have no lanes yet. Add one in Settings first.</p>`}</div>
      <p class="err" id="ge"></p><div class="row">${back}<button class="btn primary" id="gnext">Write the prompt</button></div></div>`;
    $("#gnext").onclick = async () => { const c = m.querySelector("[name=gl]:checked"); if (!c) { $("#ge").textContent = "Pick a lane."; return; } G.lane = c.value;
      const p = await call("genie_prompt", G.name, G.recipe, G.answers, G.when, G.schedule, G.lane); if (!p.ok) { $("#ge").textContent = p.error; return; } G.prompt = p.prompt; G.step = 5; render(); }; nav(); return;
  }
  if (G.step === 5) {
    m.innerHTML = head + `<div class="card"><h2 style="margin-top:0">Hand it to your agent</h2>
      <p class="sub" style="margin-bottom:10px">Copy this, open your agent's chat, paste it there and send. Your agent builds it, runs one test that posts in <b>${esc(G.lane)}</b>, and replies with an Automation card.</p>
      ${handover(G.prompt)}
      <label for="gcard">Paste the Automation card your agent replies with</label><textarea id="gcard" style="min-height:90px" placeholder="LANEWIRE AUTOMATION CARD v1"></textarea>
      <p class="err" id="ge"></p><div class="row">${back}<button class="btn primary" id="gsave">Save automation</button></div></div>`;
    wireHandover(G.prompt);
    $("#gsave").onclick = async () => { const s = await call("genie_card", $("#gcard").value); if (!s.ok) { $("#ge").textContent = s.error; return; } G = { step: 0 }; render(); }; nav(); return;
  }
}

// ---------- wizard
let W = { lanes: null, label: "", prompt: "", plan: null };
async function wizard(m) {
  const step = view.step || 0, names = ["Welcome", "Your plan", "Your lanes", "Connect", "Paste the card", "Done"];
  const head = `<ol class="steps" aria-label="Setup steps">${names.map((n, i) => `<li ${i === step ? 'aria-current="step"' : ""}>${i + 1}. ${n}</li>`).join("")}</ol>`;
  const st = await call("wizard_starters");
  if (!W.plan) W.plan = { plan: st.plan, hours: st.hours, tz: st.tz };
  if (step === 0) {
    m.innerHTML = head + `<h1>Welcome to Lanewire</h1><p class="sub">Lanewire gives you a few labelled, two-way lanes with your Base44 Superagent. A lane is a line between you and your agent for one subject. Your agent posts into it; you answer in it. Name one for each thing you want to hear about.</p>
      <div class="card"><p>Setup takes about five minutes: say what your plan includes, name your lanes, copy one prompt into your agent's chat, then paste its short answer back here. Nothing secret is ever typed, pasted or shown: only public keys cross over.</p>
      <h2>Before you start</h2>
      <p class="sub" style="margin-bottom:10px">Lane messages are stored in your Base44 app, so Base44's terms apply to them. On every plan except Enterprise, Base44 can use app data to train AI models, with no opt-out, and Base44 may access Superagent data for support and security.</p>
      <p class="sub"><b>Don't send card numbers, health records, passwords or other sensitive data through a lane.</b> Base44's terms don't allow that without a separate agreement with them.</p>
      <p class="sub" style="font-size:13px">Lanewire is not made by or affiliated with Base44. Base44 and Superagent are Base44's names.</p>
      <button class="btn primary" id="n">I understand, start</button></div>`;
    $("#n").onclick = () => go({ name: "wizard", step: 1 });
  } else if (step === 1) {
    m.innerHTML = head + `<h1>What does your plan include?</h1><p class="sub">This decides how your agent answers you. You can change it later in Settings.</p>
      <div class="card" id="pp"></div><div class="err" id="e" role="alert"></div>
      <div class="row"><button class="btn" id="b">Back</button><button class="btn primary" id="n">Next</button></div>`;
    planPicker($("#pp"), W.plan);
    $("#b").onclick = () => go({ name: "wizard", step: 0 });
    $("#n").onclick = () => go({ name: "wizard", step: 2 });
  } else if (step === 2) {
    W.lanes ??= st.starters.slice(0, 3).map(x => ({ ...x }));
    m.innerHTML = head + `<h1>Name your lanes</h1><p class="sub">Start with two or three. Each one needs a name, what it's for, and how your agent should handle it. You can change them later in Settings.</p>
      <div id="rows"></div><div class="row" style="margin-bottom:16px"><button class="btn" id="add" type="button">Add a lane</button></div>
      <div class="card"><label for="lbl">Name for this computer</label><input id="lbl" maxlength="40" placeholder="e.g. Home desktop" value="${esc(W.label)}">
      ${st.keyring ? "" : `<p class="sub" style="margin-top:12px">No system keyring was found, so this computer's key will be kept in a file only your user account can read.</p>`}</div>
      <div class="err" id="e" role="alert"></div><div class="row"><button class="btn" id="b">Back</button><button class="btn primary" id="n">Next</button></div>`;
    const redraw = laneEditor($("#rows"), W.lanes, W.plan.plan, st.colors);
    $("#add").onclick = () => { if (W.lanes.length < 8) { const used = W.lanes.map(l => l.name); const s = st.starters.find(x => !used.includes(x.name)) || { name: "", purpose: "", color: st.colors[W.lanes.length % st.colors.length], wake: "batched" }; W.lanes.push({ ...s }); redraw(); } };
    $("#lbl").oninput = e => W.label = e.target.value;
    $("#b").onclick = () => go({ name: "wizard", step: 1 });
    $("#n").onclick = async () => { const r = await call("wizard_save", W.lanes, W.label, W.plan.plan, W.plan.hours, W.plan.tz); if (!r.ok) return $("#e").textContent = r.error; W.prompt = r.prompt; go({ name: "wizard", step: 3 }); };
  } else if (step === 3) {
    m.innerHTML = head + `<h1>Give your agent this prompt</h1><p class="sub">Open your Superagent's chat, paste this as one message and send it. It uses 1 message credit. It contains your lane names and this computer's public key. Nothing in it is secret.</p>
      <div class="card"><pre class="prompt" id="pp">${esc(W.prompt)}</pre><div class="row"><button class="btn primary" id="cp">Copy prompt</button><span class="sub" style="margin:0">${W.prompt.length} characters</span></div></div>
      <div class="row"><button class="btn" id="b">Back</button><button class="btn primary" id="n">My agent replied</button></div>`;
    $("#cp").onclick = e => copy(W.prompt, e.target);
    $("#b").onclick = () => go({ name: "wizard", step: 2 }); $("#n").onclick = () => go({ name: "wizard", step: 4 });
  } else if (step === 4) {
    m.innerHTML = head + `<h1>Paste your agent's answer</h1><p class="sub">It starts with <b>LANEWIRE CONNECTION CARD v1</b>. Lanewire then tests your agent's relay in 12 ways. This takes about half a minute.</p>
      <div class="card"><label for="cd">Connection card</label><textarea id="cd" spellcheck="false"></textarea><div class="err" id="e" role="alert"></div>
      <div class="row"><button class="btn" id="b">Back</button><button class="btn primary" id="n">Connect and test</button></div></div><div id="res" aria-live="polite"></div>`;
    $("#b").onclick = () => go({ name: "wizard", step: 3 });
    $("#n").onclick = async e => { e.target.disabled = true; $("#e").textContent = ""; $("#res").innerHTML = `<p class="sub">Testing your agent's relay...</p>`;
      const r = await call("connect", $("#cd").value); e.target.disabled = false;
      $("#res").innerHTML = r.results ? `<div class="card"><ul class="checks">${r.results.map(x => `<li><span class="${x.ok ? "pass" : "fail"}">${x.ok ? "PASS" : "FAIL"}</span>${esc(x.name)}<span class="note">${esc(x.note)}</span></li>`).join("")}</ul></div>` : "";
      if (!r.ok) return $("#e").textContent = r.error; go({ name: "wizard", step: 5 }); };
  } else {
    const wf = W.plan.plan === "workflows";
    m.innerHTML = head + `<h1>You're connected</h1><p class="sub">Your agent passed all 12 checks.
      ${wf ? "Instant reply lanes answer on their own, and Scheduled check lanes are answered " + hoursText(W.plan.hours) + "." : "When you write in a lane, press \"Ask my agent to check\" in that lane to get an answer."}
      Next, tell your agent what to post in each lane: open Prompts and copy "Teach a lane".</p>
      <div class="row"><button class="btn primary" id="n">Open my lanes</button><button class="btn" id="p">Prompts</button></div>`;
    $("#n").onclick = () => go({ name: "home" }); $("#p").onclick = () => go({ name: "prompts" });
  }
}

// ---------- lane
async function lane(m, name) {
  const l = S.lanes.find(x => x.name === name) || { name, color: "", purpose: "", wake: "batched" };
  const md = modeOf(l.wake), msgs = await call("messages", name);
  const waiting = msgs.length && msgs[msgs.length - 1].dir === "out";
  const askBox = PLAN() === "free" && l.wake !== "read_only"
    ? `<div class="askbar"><div><b>${waiting ? "Your message is waiting for your agent." : "To get an answer here:"}</b>
       copy the check line, open your agent's chat, paste it <b>there</b> and send (1 message credit). The answer appears in this lane.</div>
       <div class="row" style="margin-top:8px"><button class="btn primary" id="ck">Copy the check line</button><button class="btn" id="oa">Open my agent's chat</button><span class="sub" style="margin:0" id="ckm" aria-live="polite"></span></div></div>` : "";
  const note = l.wake === "wake_now" && PLAN() === "workflows" ? "Your agent wakes as soon as you send. Expect an answer within a minute or two."
    : l.wake === "batched" && PLAN() === "workflows" ? `Your agent answers at its next scheduled check (${hoursText(S.hours)}).` : "";
  m.innerHTML = `<h1><span class="swatch" style="display:inline-block;background:${esc(l.color)};margin-right:8px"></span>${esc(l.name)}</h1>
    <p class="sub">${esc(l.purpose)}<br><span class="modetag">${esc(md.name)}</span> ${esc(md.short)}</p>
    <div class="msgs" role="log" aria-label="Messages in ${esc(l.name)}">${msgs.length ? msgs.map(x => `<article class="msg ${x.dir === "out" ? "out" : ""}" style="--lc:${esc(l.color)}">
      <div class="meta">${x.dir === "out" ? "You" : "Your agent"}${x.kind === "needs_you" ? '<span class="tag need">NEEDS YOU</span>' : x.kind === "heads_up" ? '<span class="tag heads">HEADS-UP</span>' : ""}<span>${esc(localTime(x.created))}</span></div>
      <div>${esc(x.text).replace(/\n/g, "<br>")}</div>
      ${x.choices && x.question_id && !x.answered ? `<div class="choices">${x.choices.map(c => `<button class="btn" data-q="${esc(x.question_id)}" data-a="${esc(c)}">${esc(c)}</button>`).join("")}</div>` : ""}
      ${x.answered ? '<div class="meta" style="margin-top:6px">Answered</div>' : ""}</article>`).join("") : `<p class="empty">Nothing here yet. Your agent will post when it has something for this lane.</p>`}</div>
    ${l.wake === "read_only" ? `<p class="sub">This is an Updates only lane: your agent posts here and you read. To reply, change the lane in Settings.</p>` : `<div class="composer">${askBox}<label for="tx">Write in ${esc(l.name)}</label><textarea id="tx" maxlength="4000"></textarea>
      ${note ? `<p class="sub" style="margin:6px 0 0;font-size:13px">${note}</p>` : ""}
      <div class="err" id="e" role="alert"></div><div class="row"><button class="btn primary" id="sd">Send</button><button class="btn" id="sy">Check for new messages</button></div></div>`}
`;
  m.querySelectorAll("[data-q]").forEach(b => b.onclick = async () => { b.disabled = true; const r = await call("send", name, b.dataset.a, b.dataset.q); report(r); go(view); });
  if ($("#sd")) { $("#sd").onclick = async e => {
      if (/^\s*Check my Lanewire lanes now/i.test($("#tx").value)) { $("#e").textContent = "That line goes in your agent's chat, not in a lane. Use Copy the check line and Open my agent's chat below."; return; }
      e.target.disabled = true; const r = await call("send", name, $("#tx").value); e.target.disabled = false; if (report(r)) go(view); };
    $("#sy").onclick = async () => { report(await call("sync_now")); go(view); };
    $("#tx").onkeydown = e => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) $("#sd").click(); }; }
  if ($("#ck")) { const p = await call("prompt", "check_now");
    $("#ck").onclick = e => { copy(p, e.target); $("#ckm").textContent = "Copied. Now open your agent's chat and paste it there."; };
    $("#oa").onclick = async () => { const r = await call("open_agent"); $("#ckm").textContent = r.ok ? "Opened your agent's chat in your browser. Paste the line there and send." : r.error; }; }
  const last = m.querySelector(".msg:last-of-type"); if (last) last.scrollIntoView({ block: "nearest" });
}
function report(r) {
  const e = $("#e"); if (!e) return r.ok;
  e.textContent = r.ok ? (r.failed ? "Your agent's relay refused one message: the lane may be Updates only, or gone." : "") : r.busy ? `Your agent is busy. Lanewire will try again in about ${r.retry_after} seconds; your message is kept.` : r.offline ? "No connection. Your message is kept and will go when you're back online." : r.error;
  return r.ok;
}

// ---------- prompts
async function promptsView(m) {
  const kinds = [["connect", "Connect", "Pairs this computer. Safe to run again."],
    ["change_setup", "Change setup", "After you change your plan setting or your lanes. Settings gives you this too."],
    ["check_now", "Ask my agent to check", "Gets your agent to answer everything waiting in your lanes. 1 message credit."],
    ["teach", "Teach a lane", "Tell your agent what to post in one lane."], ["health", "Health check", "If something seems wrong."],
    ["revoke", "Revoke this computer", "Lost or replaced it? Paste this from any chat."]];
  m.innerHTML = `<h1>Prompts</h1><p class="sub">Copy one into your Superagent's chat. Each is short, safe to run twice, and never contains a secret. Each one you send uses 1 message credit.</p>` +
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
  const st = await call("wizard_starters");
  const P = { plan: S.plan, hours: S.hours, tz: S.tz || st.tz };
  const L = S.lanes.map(l => ({ ...l }));
  m.innerHTML = `<h1>Settings</h1>
    ${S.setup_dirty ? `<div class="card ask"><b>Your agent hasn't been told about your last change yet.</b><p class="sub" style="margin:4px 0 0">Press "Save and get the update prompt", copy it into your agent's chat, then press "I pasted it".</p></div>` : ""}
    <div class="card"><h2 style="margin-top:0">Your plan and lanes</h2><div id="pp"></div><h2>Lanes</h2><div id="rows"></div>
      <div class="row"><button class="btn" id="add" type="button">Add a lane</button></div>
      <div class="err" id="e2" role="alert"></div><button class="btn primary" id="sv2">Save and get the update prompt</button>
      <div id="up"></div></div>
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
  let redraw;
  P.onchange = () => { redraw = laneEditor($("#rows"), L, P.plan, st.colors); };
  planPicker($("#pp"), P); redraw = laneEditor($("#rows"), L, P.plan, st.colors);
  $("#add").onclick = () => { if (L.length < 8) { L.push({ name: "", purpose: "", color: st.colors[L.length % st.colors.length], wake: "batched" }); redraw(); } };
  $("#sv2").onclick = async () => { const r = await call("change_setup", L, P.plan, P.hours, P.tz); if (!r.ok) return $("#e2").textContent = r.error; $("#e2").textContent = ""; await refresh();
    $("#up").innerHTML = `<p class="sub" style="margin-top:14px">Saved on this computer. Now copy this into your agent's chat (1 message credit) so it matches:</p><pre class="prompt" id="upp"></pre>
      <div class="row"><button class="btn primary" id="cpu">Copy prompt</button><button class="btn" id="dn">I pasted it</button></div>`;
    $("#upp").textContent = r.prompt; $("#cpu").onclick = e => copy(r.prompt, e.target); $("#dn").onclick = async () => { await call("setup_done"); go({ name: "settings" }); }; };
  $("#th").value = S.theme; $("#nt").value = S.notify;
  $("#th").onchange = async e => { await call("settings_set", "theme", e.target.value); refresh(); };
  $("#sv").onclick = async () => { for (const [k, v] of [["monthly_cap", $("#cap").value], ["interval", $("#iv").value], ["notify", $("#nt").value]]) { const r = await call("settings_set", k, v); if (!r.ok) return $("#e").textContent = `${k}: ${r.error}`; } $("#e").textContent = ""; $("#okm").textContent = "Saved"; refresh(); };
  $("#sv3").onclick = async () => { const r = await call("settings_set", "kit", $("#kit").value); if (!r.ok) return $("#e3").textContent = r.error; $("#e3").textContent = ""; await refresh(); $("#kitm").textContent = S.kit_custom ? "Using a test kit." : "Using the normal kit."; };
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
