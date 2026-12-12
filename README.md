<picture>
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/banner-light.svg">
  <img src="docs/assets/banner-dark.svg" alt="Lanewire: two-way lanes for your Base44 Superagent. VCC-002, VCC on discord, open source, Apache-2.0." width="100%">
</picture>

<p align="center">
  <b>Talk to your Superagent from your desktop, in lanes you name yourself.</b><br>
  Set it up once with one copy-paste. After that, just talk.
</p>

<p align="center">
  <code>v0.3.3</code> &nbsp;.&nbsp; Windows 10/11 and Linux &nbsp;.&nbsp; Apache-2.0 &nbsp;.&nbsp; no telemetry, ever &nbsp;.&nbsp; a VCC release
</p>

<p align="center">
  <img src="docs/screens/home.png" alt="Lanewire home screen: four lanes (Approvals, Daily brief, My app, Research) with the latest message in each, and three automations below" width="88%">
</p>

> **Status: 0.3.3 released 2026-12-12, unsigned.** Everything marked shipped below has been run for real; everything
> else says so. The full line-by-line record is in [CLAIMS.md](CLAIMS.md).

## What it does

Your Superagent is great in its own chat. Lanewire gives it a **desk on your computer**: a small window with a
few labelled lanes, like "Approvals", "Daily brief" or "My app". Your agent posts updates and questions into a
lane. You answer in the same lane, with one click when it asks a yes or no question.

- **Lanes you name.** Each one has a purpose, a colour and a rule for how your agent handles it.
- **One-click answers.** When your agent needs you, the lane turns gold and shows the choices as buttons.
- **No copy-paste after setup.** Lane changes, new automations and health checks travel through the app's own lane.
- **No secrets in chat, ever.** Only public keys cross, once, at setup.

<table>
  <tr>
    <td width="50%"><img src="docs/screens/lane.png" alt="The Approvals lane: the agent asks to approve a $24 refund, with Approve, Decline and Ask me later buttons"></td>
    <td width="50%"><img src="docs/screens/light-home.png" alt="The home screen in the light theme"></td>
  </tr>
  <tr>
    <td><sub>Your agent asks, you answer with one click.</sub></td>
    <td><sub>Light and dark themes. Contrast measured at 5.4:1 or better.</sub></td>
  </tr>
</table>

## How it works

<picture>
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/how-it-works-light.svg">
  <img src="docs/assets/how-it-works-dark.svg" alt="Diagram: your computer sends signed messages to a relay in your own Base44 app, which wakes your Superagent; answers come back the same way" width="100%">
</picture>

1. **Setup.** The app writes one prompt. You paste it into your Superagent's chat. Your agent installs a small
   relay in its own app, plus ten locked tables, then replies with a short Connection card. You paste that back.
2. **Pairing.** Your computer makes its own key and keeps it in the system keyring (Windows Credential Manager).
   The app pins your relay's key and tests it twelve ways before it saves anything.
3. **Talking.** Every message is signed. Your agent wakes when there is work, answers in the lane, and goes back
   to sleep. You paste again only if setup itself changes: an upgrade, re-pairing, or revoking a computer.

<picture>
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/lane-modes-light.svg">
  <img src="docs/assets/lane-modes-dark.svg" alt="Three kinds of lane: Instant reply, Check every few hours, Updates only" width="100%">
</picture>

## Automation Genie

Your first automation, one plain question per screen. Pick a starter (get data from an app, a morning summary,
tell me when something changes, or your own idea), say when it should run and which lane gets the results, then
press **Send to my agent**. Your agent builds it, runs one test that posts in your lane, and reports back.

**To turn one off:** open Automation Genie, click the **gear** on its card under *Your automations* and switch it
to **Turned off**. It stops running and nothing is deleted; switch it back to **Running** any time. **Remove** is in
the gear too: it deletes the automation (its lane and messages stay). Your agent confirms each change under
*Recent requests*. If a request comes back with a **PROBLEM**, press **Help me fix**: the Genie reopens it with your
agent's suggested fix filled in, so you check it and send it again.

**On a Free plan,** your agent can only reach the internet over HTTPS, so give it web pages and APIs whose address
starts with `https://`. A time server (NTP) or a raw database port won't work.

<table>
  <tr>
    <td width="50%"><img src="docs/screens/genie-when.png" alt="Automation Genie: choosing when an automation runs, with a repeat menu and a time picker in the user's time zone"></td>
    <td width="50%"><img src="docs/screens/genie.png" alt="Automation Genie: a list of automations with Run now, Explain it and Fix it buttons (screenshot from 0.3.2; 0.3.3 moves Pause and Remove into a gear on each card)"></td>
  </tr>
  <tr>
    <td><sub>Schedules come from a menu. No cron to type.</sub></td>
    <td><sub>Run now, Explain it, Fix it. Turning off and removing live behind the gear (0.3.3).</sub></td>
  </tr>
</table>

Scheduled automations run on the **Lanewire clock**: one workflow in your agent that checks every 15 minutes as
plain code and wakes your agent only when something is due. Runs land within 15 minutes of the time you pick.
Lanewire never runs automations itself and never handles logins: anything your agent needs to connect, you
connect in your agent's own settings.

## Security

<picture>
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/relay-checks-light.svg">
  <img src="docs/assets/relay-checks-dark.svg" alt="The twelve relay checks Lanewire runs at every pairing, all required to pass" width="100%">
</picture>

- **Signed both ways.** Protocol lw1: ES256 signatures over every request and answer, a fresh nonce each time, a
  5-minute window, and device revocation. Spec: [docs/protocol.md](docs/protocol.md).
- **Locked tables.** Your agent's own tools cannot read the keys. Schedules are append-only: your agent can add
  one but never quietly edit or delete one.
- **Nothing collected.** Messages live in your Base44 app and on your computer. Lanewire has no server of its own
  and sends no telemetry.
- **Found a problem?** See [SECURITY.md](SECURITY.md).

## Where it stands

<picture>
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/status-light.svg">
  <img src="docs/assets/status-dark.svg" alt="Release status for 0.3.3: pairing, instant reply on paid and Free plans, Automation Genie, no copy-paste after setup, the Windows installer and the Lanewire clock are shipped; the gear on/off switch and Help me fix, Check every few hours lanes, and lane changes and cleanup by code are in testing; private security reports enabled; code signing not yet" width="100%">
</picture>

## Install

**Windows 10/11.** Download `Lanewire-Setup-0.3.3.exe` from the
**[0.3.3 release](https://github.com/indicaindependent/vcc-lanewire/releases/tag/v0.3.3)** and run it. It installs for
your user only and needs no admin rights. Check the download first:

```
certutil -hashfile Lanewire-Setup-0.3.3.exe SHA256
```

The result must be `62b0c45e4c935ac490048b2dca79ab1ce787f4977b778267948f99595e88f86a`, as in `SHA256SUMS.txt` on the
release page. The installer is not code-signed yet, so
SmartScreen may warn. The command line, `lanewire-cli.exe`, sits in the same folder.

**Linux.** From source, in this folder:

```
pip install ".[gui]"
lanewire
```

Without a desktop, the same steps work from the terminal: `lanewire hello-agent`, `connect`, `sync`, `inbox`,
`send`, `doctor`.

Then open the app and follow the five-step setup.

<p align="center">
  <img src="docs/screens/setup-lanes.png" alt="Setup wizard, step 2: naming lanes and choosing how the agent handles each one" width="70%">
</p>

## Plans and credits

The app's own traffic does not use your Superagent's message credits. **Your agent uses message credits each
time it wakes** to read or answer, the same as a chat message. That is why lanes have three modes: *Instant
reply* for things that can't wait, *Check every few hours* to batch the rest, *Updates only* when you just want
to read. Free plans run workflows too, within their daily and monthly credits. If your agent's plan refuses the
instant-reply workflow, the Connection card says so and the clock answers those lanes within about 25 minutes.

Measured on a Free-plan agent, 2026-12-12: the 15-minute clock checks used **no credits** while nothing was due
(06:37 to 08:23 ET), and each scheduled run used about **0.23** credits. So an hourly automation can use most of a
Free plan's 6 daily credits. Turn it off (the gear on its card) when you're done testing.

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
for your Base44 login or tokens, and keeps well inside your plan's request limits. The one other address it
contacts is badge.osintnet.uk, and only while you have the About panel open.

## In this repository

| Path | What it is |
|---|---|
| [`app/lanewire/`](app/lanewire) | The desktop app and command line (Python) |
| [`agent-kit/`](agent-kit) | What your agent installs: `SKILL.md`, `relay.ts`, the clock, table definitions, `MANIFEST.sha256` |
| [`docs/protocol.md`](docs/protocol.md) | The wire protocol, lw1 |
| [`tests/`](tests) | Offline tests, run on Linux and on the Windows build |
| [`release/`](release) | Release notes as VCC NFOs (CP437 `.nfo` plus a UTF-8 copy) and checksums |
| [`tools/`](tools) | Rebuilds this page's artwork and the demo profile used for the screenshots |
| [`CLAIMS.md`](CLAIMS.md) | What is shipped and what is not, with evidence and limits |

## A VCC release

Lanewire is **VCC-002**, the second release from **VCC on discord**. Vibe coding is the new release scene, and
VCC ships in it: real source, real licences, checksums you can verify and claims you can test, each release with
its own NFO. The 0.3.3 NFO is in [`release/0.3.3/`](release/0.3.3), in CP437 bytes for any NFO viewer. Want to release your own
tools under your own brand? Start with **[the VCC hub](https://github.com/indicaindependent/vcc)**.

```
VCC // ship it again.
```

---

<sub>Lanewire is not made by, endorsed by or affiliated with Base44 or Wix. "Base44" and "Superagent" are Base44's
names, used here only to say what Lanewire works with. Licence: [Apache-2.0](LICENSE). Third-party parts: see
[NOTICE](NOTICE). Screenshots show made-up demo data. Built by
[Indica Independent Media](https://github.com/indicaindependent).</sub>
