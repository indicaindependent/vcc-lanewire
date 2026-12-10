# Lanewire
**Two-way lanes for your Base44 Superagent.** VCC-002, from VCC on discord.

> Status: v0.1.0 in testing. Not released yet.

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
- Messages stay in your Base44 app and on your computer. No telemetry, ever.

## Plans and credits
Works on every plan. The app's own traffic does not use your Superagent's message credits. Your agent uses one
message credit whenever it reads or answers a lane, the same as a chat message. On Free, automatic checks run about
every 15 minutes to stay inside the monthly call budget; you can always press "Check now".

## Install
- **Windows 10/11:** `Lanewire-Setup-0.1.0.exe` (per-user, no admin). Check its SHA-256 against the release notes.
  The command line is `lanewire-cli.exe` in the same folder.
- **Linux:** `pipx install "lanewire[gui]"`, then `lanewire`. Without a desktop: `lanewire hello-agent`, `connect`,
  `sync`, `inbox`, `send`, `doctor`.

## Files
- `agent-kit/` what your agent installs: `SKILL.md`, `relay.ts`, the table definitions, `MANIFEST.sha256`
- `app/lanewire/` the desktop app and command line
- `docs/protocol.md` the wire protocol, lw1
- `CLAIMS.md` what is shipped and what is not, line by line

Not affiliated with Base44. "Superagent" is Base44's name for its agents. Licence: Apache-2.0.
