# Protocol lw1 (working name Lanewire, VCC-002)
Status: Phase 1 draft, verified against a live relay on 2026-12-09. Not published.

## Transport
HTTPS POST to the user's own Base44 backend function. Body is JSON, at most 16 KB.

## hello (no signature)
Request `{"act":"hello"}`. Response `{ok, v, relay_jwk, relay_fp, ts, jws}`; `jws` signs `{v, relay_jwk, relay_fp, ts}` with the relay key.
The client checks `relay_fp == thumbprint(relay_jwk)` and compares it with the fingerprint on the Connection card.

## Signed requests
Request `{"jws": "<compact JWS>"}`.
- Header: `{"alg":"ES256","typ":"lw1+jws","kid":<device fingerprint>}`
- Payload: `{"v":1,"dev":<same fingerprint>,"act":..., "ts":<unix seconds>,"nonce":<16 random bytes, base64url, 22 chars>,"body":{...}}`
- Signature: raw r||s, 64 bytes (RFC 7518 ES256).
- Fingerprint: RFC 7638 JWK thumbprint (SHA-256, base64url) of `{"crv","kty","x","y"}`.

The relay refuses with HTTP 401, before any write: unknown, unpaired or revoked device; bad signature; version not 1;
`dev` differing from `kid`; time more than 300 s off; malformed nonce; a nonce already seen. More than 30 calls a
minute from one device gets 429.

## Actions
| act | body | result |
|---|---|---|
| lanes | {} | [{name, purpose, color, wake}] |
| pull | {} | up to 50 agent messages newer than this device's cursor: [{id, lane, kind, text, question_id, choices, created_date}] |
| ack | {through: created_date} | moves the cursor forward only |
| push | {lane, text, in_reply_to?} | {id}. Refused for unknown or read-only lanes, empty text, text over 4,000 characters |

## Signed responses
`{"jws": ...}` signed by the relay key; payload `{v, re: <request nonce>, ts, ok, result | error}`. The client
refuses a response not signed by the pinned relay key, not answering its own nonce, or more than 300 s old.

## Pairing
The agent writes `LwPairing {device_fp, device_jwk, label}` from the owner's chat. On the device's first signed call
the relay recomputes the thumbprint, refuses a mismatch, moves the key into `LwDevice` and deletes the pairing record.
There is no sign-up route. Revocation: the agent writes `LwRevocation {device_fp}`; the device is refused from the next call.

## Tables and who can touch them
| Table | Agent's own tools | Relay (server code) |
|---|---|---|
| LwLane | create, read, update, delete | read |
| LwOutbox (agent to PC) | create only | read |
| LwInbox (PC to agent) | read, update, delete | create |
| LwPairing, LwRevocation | create only | read, delete |
| LwDevice, LwRelayState, LwNonce | nothing | everything |
Every rule is written out, because Base44 treats a missing rule as allowed.
