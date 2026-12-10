# Claims: Lanewire 0.2.0 (VCC-002), test build
Format: feature | status | tested version / platform | evidence | limitation.

| Feature | Status | Tested on | Evidence | Limitation |
|---|---|---|---|---|
| Copy-paste pairing with a pinned relay key, 12-case relay self-test | shipped | 0.1.0 b4 on the owner's Windows PC and Linux sandbox, fresh Free-plan Superagent, 2026-12-10 | PHASE3-BEGINNER-TEST.md; app/lanewire/selftest.py | Needs a Base44 Superagent that can create tables and a backend function |
| Signed, replay-proof, time-limited messages both ways; revocation | shipped | 0.1.0 Linux sandbox and live relay | tests/test_sync_offline.py; selftest cases | Clock skew over the relay window rejects messages |
| Lanes with Update, Heads-up and Needs-you (buttons); offline send queue | shipped | 0.1.0 b4 on the owner's Windows PC, live relay | owner screenshot 2026-12-10 08:39 ET; tests/test_sync_offline.py | Text only, 4,000 characters per message |
| Instant reply and Scheduled check (plans with workflows) | shipped | 0.1.0, Oy's own Superagent, 2026-12-10 | live PONG and PING-BACK runs | Each wake uses 1 message credit |
| Answer when I ask (plans without workflows), Copy the check line, Open my agent's chat | shipped | 0.1.0 b5 Linux window; Windows not yet re-tested after the fix | shots/17-ask-fixed2.png | You paste one line into your agent's chat per check |
| Tolerant Connection card reading | shipped | 0.1.0 b5 | tests/test_card.py | Hidden or cut values are refused |
| Automation Genie: guided prompts, Automation cards, Run now / Explain / Fix / Pause / Remove | shipped | 0.2.0 Linux window; offline tests | tests/test_genie.py; shots/21-23 | NOT yet run end to end against a live agent. Lanewire marks Pause/Remove when you copy the prompt, not when your agent confirms |
| Refreshed palette and type | shipped | 0.2.0 Linux window | shots/20-25; contrast 5.4:1 or better, measured | Not yet checked with a screen reader |
| About panel with the live IIM badge, link to GitHub | shipped | 0.2.0 Linux window | shots/24-about.png | Contacts badge.osintnet.uk while open; a saved copy shows offline |
| Desktop alert when your agent needs you | shipped | 0.1.0 | app/lanewire/notify.py | Opt-in; names the lane only |
| Windows installer, per-user, no admin | shipped | 0.1.0 b3 and b4 install and upgrade by the owner on Windows | owner reports 2026-12-10 | 0.2.0 not yet installed by anyone; uninstall not yet tested; unsigned (SmartScreen may warn) |
| Linux | source only | Python 3.12 sandbox | tests run in CI and sandbox | No packaged Linux binary |
| File attachments, phones, agent-to-agent, auto-update | unsupported | - | - | - |
| Private security report route | planned | - | SECURITY.md | Not available while the repository is private |
