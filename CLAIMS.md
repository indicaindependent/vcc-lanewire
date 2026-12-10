# Claims: what v0.1.0 does and does not do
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
Not in v0.1.0:
- Waking your agent the moment you write. Your agent reads lanes when you chat with it or on a schedule it sets up.
- File attachments, phones, agent-to-agent messages, auto-update.
- A signed Windows installer. Windows SmartScreen may warn; check the SHA-256 first.
