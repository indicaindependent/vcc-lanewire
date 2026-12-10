# Claims: what v0.2.0 does and does not do
Shipped and tested:
- Pairing by copy-paste with a pinned relay key; 12-case relay self-test, passed on a fresh Free-plan Superagent.
- Signed, replay-proof, time-limited messages both ways; revocation from the agent side.
- Lanes with Update, Heads-up and Needs-you (buttons) messages; send queue that survives going offline.
- Monthly call budget with a reserve for manual checks; backs off when the plan says "busy".
- Windows window (Edge WebView2) and Linux window (Qt or GTK web view), dark and light themes, keyboard use.
- Windows: taskbar flash when your agent needs you (opt-in). Linux: notify-send if installed.
- Compliance: reviewed against Base44's Terms of Service (June 22, 2026) and Responsible Use Policy. Uses only your
  own app's function endpoint, keeps inside request limits, never handles Base44 logins; privacy and sensitive-data
  notices in the README and the setup wizard.
- Two setups, switched in the wizard or Settings: with workflows, "Instant reply" lanes wake your agent the moment
  you write (an entity-triggered workflow) and "Scheduled check" lanes are answered every few hours (a scheduled
  workflow that wakes your agent only when something is waiting). Without workflows, "Answer when I ask" lanes wait
  for a one-line prompt you paste. Both tested end to end on 2026-12-10.
- Network: besides your own Base44 app, Lanewire contacts one other address, badge.osintnet.uk, and only while
  the About panel is open (to show the badge). Buttons that open your agent's chat or GitHub use your own browser.
- Automation Genie (new): writes prompts only. Your agent builds and runs automations; Lanewire stores only the
  name, schedule text, lane and status from the card you paste. Prompts and card reading are tested offline;
  NOT yet run end to end against a live agent.
Not in v0.2.0:
- File attachments, phones, agent-to-agent messages, auto-update.
- A signed Windows installer. Windows SmartScreen may warn; check the SHA-256 first.
