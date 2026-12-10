# Claims: Lanewire 0.3.1 (VCC-002), test build
Format: feature | status | tested version / platform | evidence | limitation.

| Feature | Status | Tested on | Evidence | Limitation |
|---|---|---|---|---|
| Copy-paste pairing with a pinned relay key, 12-case relay self-test | shipped | 0.1.0 b4 on the owner's Windows PC and Linux sandbox, fresh Free-plan Superagent, 2026-12-10 | PHASE3-BEGINNER-TEST.md; app/lanewire/selftest.py | Needs a Base44 Superagent that can create tables and a backend function |
| Signed, replay-proof, time-limited messages both ways; revocation | shipped | 0.1.0 Linux sandbox and live relay | tests/test_sync_offline.py; selftest cases | Clock skew over the relay window rejects messages |
| Lanes with Update, Heads-up and Needs-you (buttons); offline send queue | shipped | 0.1.0 b4 on the owner's Windows PC, live relay | owner screenshot 2026-12-10 08:39 ET; tests/test_sync_offline.py | Text only, 4,000 characters per message |
| Instant reply, installed for every plan | shipped | 0.1.0 and 0.3.0, Oy's own Superagent (paid), 2026-12-10 | live PONG run; 0.3.0 command runs | Each wake uses message credits. Instant reply on a Free plan NOT yet verified (a Free agent did run a scheduled workflow) |
| Check every few hours | in testing | 0.1.0 live (PING-BACK); reworked in 0.3.1 onto the clock | tests/test_clock.py | 0.3.0's version told the agent to read its locked tables; 0.3.1 hands it the messages instead. Not yet run live in 0.3.1 |
| No copy-paste after setup: Genie, lane changes, Teach a lane and the agent health check travel as commands in the lane "Lanewire" | shipped | 0.3.0, live relay and Oy's own Superagent, 2026-12-10 | live runs: capabilities, create, run, remove, lane.set OK; free text refused; tests/test_commands_flow.py | Not yet run on a Free-plan agent or by the owner. In background runs the agent may not read its locked tables, so answers mark themselves with `handles` |
| Plan switch and Answer when I ask | removed in 0.3.0 | - | the 0.2 premise (Free has no workflows) was wrong | - |
| Tolerant Connection card reading | shipped | 0.1.0 b5 | tests/test_card.py | Hidden or cut values are refused |
| Automation Genie: Send to my agent, results read automatically, Run now / Explain / Fix / Pause / Resume / Remove | shipped | 0.3.0, live agent: all seven verbs, 2026-12-10 | tests/test_genie.py, tests/test_commands_flow.py | Status changes only when the agent confirms |
| Scheduled and "when something changes" automations, run by the Lanewire clock (every 15 min) from an append-only LwSchedule table; schedule picked from a menu, cron computed by the app | in testing | 0.3.1: clock code live on Oy's agent 2026-12-10 (fired when due, no double fire, paused and bad cron skipped, agent refused read/edit of LwSchedule); offline timing tests on Linux and Windows CI | tests/test_clock.py (13 cases incl. summer time, Sunday, outage), tests/test_genie.py | NOT yet run end to end by the clock workflow or on a Free plan. Runs land within 15 minutes of the time picked. Whether a tick that wakes nobody costs credits is UNVERIFIED |
| Lane check timing changed from Settings as a command, no paste | in testing | 0.3.1, offline | tests/test_commands_flow.py | Not yet run live |
| Refreshed palette and type | shipped | 0.2.0 Linux window | shots/20-25; contrast 5.4:1 or better, measured | Not yet checked with a screen reader |
| About panel with the live IIM badge, link to GitHub | shipped | 0.2.0 Linux window | shots/24-about.png | Contacts badge.osintnet.uk while open; a saved copy shows offline |
| Desktop alert when your agent needs you | shipped | 0.1.0 | app/lanewire/notify.py | Opt-in; names the lane only |
| Windows installer, per-user, no admin | shipped | 0.1.0 b3 and b4 install and upgrade by the owner on Windows | owner reports 2026-12-10 | 0.3.1 not yet installed by anyone; uninstall not yet tested; unsigned (SmartScreen may warn) |
| Linux | source only | Python 3.12 sandbox | tests run in CI and sandbox | No packaged Linux binary |
| File attachments, phones, agent-to-agent, auto-update | unsupported | - | - | - |
| Private security report route | enabled | GitHub reports private vulnerability reporting enabled: true, 2026-12-10 | SECURITY.md | No test report filed yet |
