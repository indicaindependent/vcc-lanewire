# Lanewire
**Two-way lanes for your Base44 Superagent.** VCC-002, from VCC on discord.

> Status: v0.2.0 in testing. Not released yet.

Lanewire gives you a few labelled lanes between your computer and your Superagent. Your agent posts updates and
questions into a lane, and you answer in it, from a small window on your desktop. You name the lanes yourself:
"Approvals", "Daily brief", "My app", whatever you want to hear about.

Setup is two copy-pastes. The app writes a prompt; you paste it into your Superagent's chat; it replies with a short
Connection card; you paste that back. **No secret ever goes through a chat or a browser.** Only public keys cross.

## How it works
- Your agent installs a small relay in its own app, plus eight locked tables. Its own tools cannot read the keys.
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
Works on every plan. In setup, one switch says whether your plan includes workflows:
- **With workflows:** each lane is *Instant reply* (your agent wakes the moment you write and answers in a minute
  or two), *Scheduled check* (your agent checks every few hours and answers everything waiting; it only wakes if
  something is there) or *Updates only* (your agent posts, you read).
- **Without workflows (Free):** lanes are *Answer when I ask* (press "Ask my agent to check" and paste one line
  into your agent's chat) or *Updates only*.

The app's own traffic does not use your Superagent's message credits. Your agent uses one message credit each time
it wakes to read or answer, the same as a chat message.

## Install
- **Windows 10/11:** `Lanewire-Setup-0.2.0.exe` (per-user, no admin). Check its SHA-256 against the release notes.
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

## Automation Genie (new in 0.2)

A guided walk-through for your first automation, one plain question per screen: pick a starter
(get data from an app, a morning summary, tell me when something changes, or your own idea), say when
it should run and which lane the results go to. The Genie writes one prompt; your agent builds it,
runs one test that posts in that lane, and replies with an Automation card you paste back.
Each saved automation gets Run now, Explain it, Fix it (includes the last problem your agent posted),
Pause/Resume and Remove prompts. Lanewire never runs automations itself and never handles logins:
anything your agent needs to connect, you connect in your agent's own settings.
Free plans: automations run when you ask (a one-line Run now prompt). Plans with workflows can
use schedules and triggers. Every run that wakes your agent uses 1 message credit.

## About

The small "i" next to the status line opens About. It shows the Indica Independent Media badge, which
loads from badge.osintnet.uk only while that panel is open (a saved copy is used if you're offline).
That is the only time Lanewire contacts anything other than your own Base44 app.
