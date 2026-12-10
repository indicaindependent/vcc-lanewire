# Security
**Private report route: NOT AVAILABLE YET.** GitHub's private vulnerability reporting only works on public
repositories, and this one is private while Lanewire is in testing. A working route will be listed and tested
here before any public release. Until then, report problems to the person who gave you the test build.

Supported versions: 0.2.0 (test build). Older test builds are not supported.

What Lanewire does:
- No telemetry or usage analytics.
- Your computer's private key is created on your computer and stays there (Windows Credential Manager, or the
  system keyring on Linux; an opt-in key file, mode 600, on headless Linux). Your agent's relay key is created in, and stays in, your own Base44 app.
- Network: your own Base44 app's relay function; badge.osintnet.uk only while the About panel is open.
- The relay never echoes internal errors.

The protocol is in docs/protocol.md. The relay is one file, agent-kit/relay.ts, so it can be read in one sitting.
