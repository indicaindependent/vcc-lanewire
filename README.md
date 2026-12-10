# Lanewire
**Two-way lanes for your Base44 Superagent.** VCC-002, from VCC on discord.

> Status: v0.3.1 in testing. Not released yet.

Lanewire gives you a few labelled lanes between your computer and your Superagent. Your agent posts updates and
questions into a lane, and you answer in it, from a small window on your desktop. You name the lanes yourself:
"Approvals", "Daily brief", "My app", whatever you want to hear about.

Setup is the only copy-paste. The app writes a prompt; you paste it into your Superagent's chat; it replies with a
short Connection card; you paste that back. After that, lane changes, the Automation Genie and your agent's answers
all travel through your lanes. You paste again only if setup itself changes (an upgrade, re-pairing, revoking a
computer). **No secret ever goes through a chat or a browser.** Only public keys cross.

## How it works
- Your agent installs a small relay in its own app, plus ten locked tables. Its own tools cannot read the keys.
- Your computer makes its own key and keeps it in the system keyring (Windows Credential Manager).
- Every message is signed. The relay refuses anything unsigned, forged, tampered with, replayed or stale.
- After pairing, the app tests your agent's relay 12 ways before it saves anything.
- Messages are stored in your Base44 app and on your computer. Lanewire itself collects nothing: no telemetry, ever.

## Privacy and Base44's terms
Lane messages live in your Base44 app, so Base44's [Terms of Service](https://base44.com/about-us/legal/terms-of-service)
and [Responsible Use Policy](https://base44.com/about-us/legal/responsible-use) apply to them, as to anything else
in your account. In particular:
- On every plan except Enterprise, Base44 says app data can be used to train AI models, with no opt-out
  ([Privacy and security](https://docs.base44.com/Community-and-support/Privacy-and-security)).
- Base44 may access Superagent data for support and security.
- **Don't send card numbers, health records, passwords or other sensitive data through a lane.** Base44's terms
  don't allow that kind of data without a separate written agreement with Base44.

Lanewire talks only to a backend function in your own app, at the address Base44 gives every function for
"webhooks and external integrations". It never calls Base44's internal APIs, never reads your chats, never asks
for your Base44 login or tokens, and keeps well inside your plan's request limits.

## Plans and credits
Setup installs two workflows in your agent, so it answers on its own: *instant reply*, and the *Lanewire clock*.
The clock runs every 15 minutes as plain code and wakes your agent only when something is due: a scheduled
automation, a "Check every few hours" lane with messages waiting, or an Instant reply message nobody answered.
Your agent can't create workflows from a background run, so the Genie's schedules are stored as data and the clock
runs them, within 15 minutes of the time you pick.
Each lane is *Instant reply* (your agent wakes the moment you write and answers in a minute or two), *Check every
few hours* (cheaper: your agent reads the lane on a schedule, waking only if something is waiting) or *Updates
only* (your agent posts, you read). Free plans run workflows too, within their daily and monthly credits. If your
agent's plan refuses the instant-reply workflow, the Connection card says so and the clock answers those lanes
within about 25 minutes.

The app's own traffic does not use your Superagent's message credits. Your agent uses message credits each time it
wakes to read or answer, the same as a chat message.

## Install
- **Windows 10/11:** `Lanewire-Setup-0.3.1.exe` (per-user, no admin). Check its SHA-256 against the release notes.
  The command line is `lanewire-cli.exe` in the same folder.
- **Linux:** `pipx install "lanewire[gui]"`, then `lanewire`. Without a desktop: `lanewire hello-agent`, `connect`,
  `sync`, `inbox`, `send`, `doctor`.

## Files
- `agent-kit/` what your agent installs: `SKILL.md`, `relay.ts`, the table definitions, `MANIFEST.sha256`
- `app/lanewire/` the desktop app and command line
- `docs/protocol.md` the wire protocol, lw1
- `CLAIMS.md` what is shipped and what is not, line by line

Lanewire is not made by, endorsed by or affiliated with Base44 or Wix. "Base44" and "Superagent" are Base44's
names, used here only to say what Lanewire works with. Licence: Apache-2.0. Third-party parts: see NOTICE.

## Automation Genie

A guided walk-through for your first automation, one plain question per screen: pick a starter
(get data from an app, a morning summary, tell me when something changes, or your own idea), say when
it should run and which lane the results go to, then press Send to my agent. The request travels through
the app's own lane, "Lanewire"; your agent builds it, runs one test that posts in your lane, and reports
back. The app reads the result on its own. Run now, Explain it, Fix it, Pause/Resume and Remove work the
same way: one click, no copying. Lanewire never runs automations itself and never handles logins:
anything your agent needs to connect, you connect in your agent's own settings. Every run that wakes
your agent uses message credits.

## About

The small "i" next to the status line opens About. It shows the Indica Independent Media badge, which
loads from badge.osintnet.uk only while that panel is open (a saved copy is used if you're offline).
That is the only time Lanewire contacts anything other than your own Base44 app.
