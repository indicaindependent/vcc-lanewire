# Security
**Report privately on GitHub.** Open this repository's Security tab and choose "Report a vulnerability".
Only the maintainer sees the report. Please don't open a public issue for a security problem.

Supported versions: 0.3.1 (test build). Older test builds are not supported.

What Lanewire does:
- No telemetry or usage analytics.
- Your computer's private key is created on your computer and stays there (Windows Credential Manager, or the
  system keyring on Linux; an opt-in key file, mode 600, on headless Linux). Your agent's relay key is created in, and stays in, your own Base44 app.
- Network: your own Base44 app's relay function; badge.osintnet.uk only while the About panel is open.
- The relay never echoes internal errors.

The protocol is in docs/protocol.md. The relay is one file, agent-kit/relay.ts, so it can be read in one sitting.
