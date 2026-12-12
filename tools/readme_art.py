"""README artwork for Lanewire. Static SVG only: no glow, no animation, no gradient or transparency behind text.
Every colour comes from the app's own palette (app/lanewire/gui/web/app.css)."""
import sys
from pathlib import Path
OUT = Path(sys.argv[1]); OUT.mkdir(parents=True, exist_ok=True)
SANS = "Segoe UI, Inter, Helvetica Neue, Arial, sans-serif"
MONO = "Consolas, DejaVu Sans Mono, Menlo, monospace"
T = {
 "dark": dict(bg="#0B1015", panel="#0F161D", panel2="#152029", panel3="#1B2833", line="#1F2B36", line2="#2B3A48",
              text="#E9EFF5", muted="#9AA9B7", green="#4ADE80", gold="#F5A524", rose="#FB7185", blue="#60A5FA", violet="#A78BFA"),
 "light": dict(bg="#F3F5F8", panel="#FFFFFF", panel2="#F0F3F7", panel3="#E6EBF1", line="#DCE3EA", line2="#C9D3DD",
               text="#121B24", muted="#52606D", green="#15803D", gold="#A15C00", rose="#BE123C", blue="#1D4ED8", violet="#6D28D9"),
}
def esc(s): return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
def txt(x, y, s, size, fill, weight=400, family=SANS, anchor="start", ls=0):
    return (f'<text x="{x}" y="{y}" font-family="{family}" font-size="{size}" font-weight="{weight}" fill="{fill}" '
            f'text-anchor="{anchor}"{f" letter-spacing={chr(34)}{ls}{chr(34)}" if ls else ""}>{esc(s)}</text>')
def svg(w, h, body, title, c):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}" role="img" aria-label="{esc(title)}">'
            f'<title>{esc(title)}</title><rect width="{w}" height="{h}" rx="16" fill="{c["bg"]}"/>{body}</svg>\n')
def mark(x, y, s, c):
    k = s / 28
    return (f'<g transform="translate({x} {y}) scale({k})"><rect x="1" y="1" width="26" height="26" rx="7" fill="{c["panel3"]}" stroke="{c["line2"]}"/>'
            f'<g stroke-width="1.8" stroke-linecap="round"><path d="M7 9.5h14" stroke="{c["green"]}"/><path d="M7 14h14" stroke="{c["gold"]}"/>'
            f'<path d="M7 18.5h14" stroke="{c["blue"]}"/></g><circle cx="11" cy="9.5" r="2" fill="{c["green"]}"/>'
            f'<circle cx="18" cy="14" r="2" fill="{c["gold"]}"/><circle cx="13" cy="18.5" r="2" fill="{c["blue"]}"/></g>')

def banner(c):
    b = mark(64, 74, 92, c)
    b += txt(184, 130, "LANEWIRE", 64, c["text"], 800, ls=6)
    b += txt(186, 170, "Two-way lanes for your Base44 Superagent", 24, c["muted"], 500)
    # three lanes, each carrying a message both ways
    lanes = [("Approvals", c["gold"], "Refund $24 on order 1042?", "Approve"),
             ("Daily brief", c["green"], "3 meetings, 2 emails to answer", ""),
             ("My app", c["blue"], "3 new sign-ups this hour", "Thanks")]
    y0 = 232
    for i, (name, col, inn, out) in enumerate(lanes):
        y = y0 + i * 40
        b += f'<rect x="64" y="{y-15}" width="10" height="10" rx="2.5" fill="{col}"/>'
        b += txt(84, y-6, name, 15, c["text"], 600)
        b += f'<line x1="200" y1="{y-10}" x2="1216" y2="{y-10}" stroke="{c["line2"]}" stroke-width="2"/>'
        b += f'<rect x="230" y="{y-22}" width="{len(inn)*8.2+36}" height="24" rx="12" fill="{c["panel2"]}" stroke="{col}"/>'
        b += txt(248, y-5, inn, 13, c["text"], 500)
        if out:
            w = len(out) * 8.4 + 34
            b += f'<rect x="{1180-w}" y="{y-22}" width="{w}" height="24" rx="12" fill="{col}"/>'
            b += txt(1180 - w + 17, y-5, out, 13, c["bg"], 700)
    b += f'<line x1="64" y1="352" x2="1216" y2="352" stroke="{c["line"]}"/>'
    b += txt(64, 382, "VCC-002", 15, c["green"], 700, MONO, ls=2)
    b += txt(150, 382, "//  VCC on discord  //  OPEN SOURCE . OPEN MINDS", 15, c["muted"], 500, MONO, ls=1)
    b += txt(1216, 382, "Apache-2.0", 15, c["muted"], 500, MONO, "end")
    return svg(1280, 410, b, "Lanewire: two-way lanes for your Base44 Superagent", c)

def box(x, y, w, h, c, edge=None):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="12" fill="{c["panel"]}" stroke="{edge or c["line2"]}" stroke-width="1.5"/>'
def arrow(x1, y, x2, col, label, c, up=True):
    d = 1 if x2 > x1 else -1
    s = f'<line x1="{x1}" y1="{y}" x2="{x2 - d*10}" y2="{y}" stroke="{col}" stroke-width="2.5"/>'
    s += f'<path d="M{x2} {y} l{-d*12} -6 v12 z" fill="{col}"/>'
    s += txt((x1 + x2) / 2, y - 10 if up else y + 22, label, 13, c["muted"], 500, anchor="middle")
    return s

def how(c):
    b = txt(40, 52, "HOW IT WORKS", 15, c["green"], 700, MONO, ls=3)
    b += txt(40, 80, "Your computer and your agent never share a secret. Only public keys cross, once, at setup.", 16, c["muted"])
    # column 1: your computer
    b += box(40, 110, 300, 250, c)
    b += txt(64, 146, "Your computer", 19, c["text"], 700)
    b += txt(64, 170, "Lanewire app, Windows or Linux", 14, c["muted"])
    for i, s in enumerate(["Lanes you name yourself", "Device key in the system keyring", "Offline send queue", "Automation Genie"]):
        b += f'<rect x="64" y="{196+i*36}" width="8" height="8" rx="2" fill="{c["green"]}"/>' + txt(82, 204 + i*36, s, 14, c["text"])
    # column 2: relay
    b += box(490, 110, 300, 250, c, c["gold"])
    b += txt(514, 146, "Relay", 19, c["text"], 700)
    b += txt(514, 170, "A function in your own Base44 app", 14, c["muted"])
    for i, s in enumerate(["Checks every signature", "Refuses replays and stale requests", "Ten locked tables", "Lanewire clock, every 15 min"]):
        b += f'<rect x="514" y="{196+i*36}" width="8" height="8" rx="2" fill="{c["gold"]}"/>' + txt(532, 204 + i*36, s, 14, c["text"])
    # column 3: agent
    b += box(940, 110, 300, 250, c)
    b += txt(964, 146, "Your Superagent", 19, c["text"], 700)
    b += txt(964, 170, "Wakes only when there is work", 14, c["muted"])
    for i, s in enumerate(["Instant reply workflow", "Answers in the same lane", "Asks before it spends or sends", "Runs your automations"]):
        b += f'<rect x="964" y="{196+i*36}" width="8" height="8" rx="2" fill="{c["blue"]}"/>' + txt(982, 204 + i*36, s, 14, c["text"])
    b += arrow(340, 200, 490, c["green"], "signed message", c)
    b += arrow(490, 270, 340, c["gold"], "signed answer", c, up=False)
    b += arrow(790, 200, 940, c["gold"], "wake", c)
    b += arrow(940, 270, 790, c["blue"], "reply", c, up=False)
    b += f'<line x1="40" y1="392" x2="1240" y2="392" stroke="{c["line"]}"/>'
    b += txt(40, 422, "Protocol lw1: ES256 signatures, fresh nonce per request, 5-minute window, device revocation.", 14, c["muted"], 500, MONO)
    return svg(1280, 450, b, "How Lanewire works: your computer, the relay in your Base44 app, and your Superagent", c)

def modes(c):
    b = txt(40, 52, "THREE KINDS OF LANE", 15, c["green"], 700, MONO, ls=3)
    cards = [("Instant reply", c["gold"], "Your agent wakes the moment", "you write. Answers in a", "minute or two.", "Best for approvals"),
             ("Check every few hours", c["blue"], "Your agent reads the lane on", "a schedule and wakes only if", "something is waiting.", "Cheaper on credits"),
             ("Updates only", c["green"], "Your agent posts, you read.", "Nothing wakes your agent.", "", "Daily briefs, alerts")]
    for i, (name, col, l1, l2, l3, tag) in enumerate(cards):
        x = 40 + i * 410
        b += f'<rect x="{x}" y="80" width="380" height="200" rx="12" fill="{c["panel"]}" stroke="{c["line2"]}" stroke-width="1.5"/>'
        b += f'<rect x="{x}" y="80" width="380" height="5" rx="2" fill="{col}"/>'
        b += txt(x + 24, 124, name, 20, c["text"], 700)
        for j, l in enumerate((l1, l2, l3)):
            b += txt(x + 24, 158 + j * 24, l, 15, c["muted"])
        w = len(tag) * 8 + 28
        b += f'<rect x="{x+24}" y="236" width="{w}" height="26" rx="13" fill="{c["panel2"]}" stroke="{col}"/>'
        b += txt(x + 38, 254, tag, 13, c["text"], 600)
    return svg(1280, 310, b, "Three kinds of lane: Instant reply, Check every few hours, Updates only", c)

def checks(c):
    items = ["Relay key matches the pinned fingerprint", "Unsigned request refused", "Unknown device refused",
             "Forged signature refused", "Tampered body refused", "Request 10 minutes old refused",
             "Request 10 minutes in the future refused", "Repeated request refused", "Wrong protocol version refused",
             "Body naming another device refused", "Message to a missing lane refused", "Signed round trip accepted and verified"]
    b = txt(40, 52, "12 RELAY CHECKS, EVERY PAIRING", 15, c["green"], 700, MONO, ls=3)
    b += txt(40, 80, "Before Lanewire saves anything, it attacks your agent's relay twelve ways. One failure and it refuses to connect.", 15, c["muted"])
    for i, s in enumerate(items):
        col, row = i % 2, i // 2
        x, y = 40 + col * 610, 104 + row * 44
        b += f'<rect x="{x}" y="{y}" width="590" height="36" rx="8" fill="{c["panel"]}" stroke="{c["line"]}"/>'
        b += txt(x + 16, y + 24, f"{i+1:02d}", 13, c["muted"], 700, MONO)
        b += txt(x + 52, y + 24, s, 14, c["text"], 500)
        b += f'<rect x="{x+520}" y="{y+8}" width="56" height="20" rx="10" fill="{c["green"]}"/>'
        b += txt(x + 548, y + 22, "PASS", 11, c["bg"], 800, MONO, "middle")
    b += txt(40, 384, "Shown: the required result. Source: app/lanewire/selftest.py. Last live run: 12 of 12, 2026-12-10.", 13, c["muted"], 500, MONO)
    return svg(1280, 408, b, "The twelve relay checks Lanewire runs at every pairing", c)

def status(c):
    rows = [("Pairing, signed lanes, 12-check self-test", "SHIPPED", c["green"]),
            ("Instant reply, paid and Free plans", "SHIPPED", c["green"]),
            ("Automation Genie: create, run, explain, fix, pause, remove", "SHIPPED", c["green"]),
            ("No copy-paste after setup", "SHIPPED", c["green"]),
            ("Windows installer, per-user, no admin", "SHIPPED", c["green"]),
            ("Lanewire clock: scheduled automations (idle checks free)", "SHIPPED", c["green"]),
            ("Gear on each automation: on/off switch, remove; Help me fix", "IN TESTING", c["gold"]),
            ("Check every few hours lanes", "IN TESTING", c["gold"]),
            ("Lane changes and cleanup done by code, never the agent", "IN TESTING", c["gold"]),
            ("Private security reports on GitHub", "ENABLED", c["green"]),
            ("Code signing", "NOT YET", c["muted"])]
    b = txt(40, 52, "RELEASE STATUS  .  0.3.3", 15, c["green"], 700, MONO, ls=3)
    for i, (name, st, col) in enumerate(rows):
        y = 76 + i * 40
        b += f'<rect x="40" y="{y}" width="1200" height="32" rx="8" fill="{c["panel"]}" stroke="{c["line"]}"/>'
        b += txt(60, y + 21, name, 14, c["text"], 500)
        w = len(st) * 9 + 28
        b += f'<rect x="{1224-w}" y="{y+6}" width="{w}" height="20" rx="10" fill="{c["panel2"]}" stroke="{col}"/>'
        b += txt(1224 - w/2, y + 20, st, 11, col, 800, MONO, "middle")
    b += txt(40, 76 + len(rows) * 40 + 22, "Every line is backed by a test or a live run. Full table with evidence and limits: CLAIMS.md", 13, c["muted"], 500, MONO)
    return svg(1280, 76 + len(rows) * 40 + 44, b, "Lanewire 0.3.3 release status: pairing, instant reply on paid and Free plans, Automation Genie, no copy-paste after setup, the Windows installer and the Lanewire clock are shipped; the gear on/off switch and Help me fix, Check every few hours lanes and code-run lane changes and cleanup are in testing; private security reports enabled; code signing not yet", c)

for theme, c in T.items():
    for name, fn in (("banner", banner), ("how-it-works", how), ("lane-modes", modes), ("relay-checks", checks), ("status", status)):
        (OUT / f"{name}-{theme}.svg").write_text(fn(c), encoding="utf-8")
print("wrote", sorted(p.name for p in OUT.iterdir()))
