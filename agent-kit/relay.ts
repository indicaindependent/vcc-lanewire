// VCC-002 relay (working name Lanewire). Protocol lw1. Runs inside the user's own Base44 Superagent app.
// Every request except `hello` must be a JWS (ES256) signed by a paired device key. Responses are signed by the relay key.
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.65';

const V = 1, SKEW_S = 300, NONCE_TTL_S = 900, RATE_PER_MIN = 30, MAX_BODY = 16384, MAX_TEXT = 4000, MAX_LANE = 40;
const te = new TextEncoder(), td = new TextDecoder();
const b64u = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = (s: string) => { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return Uint8Array.from(atob(s), c => c.charCodeAt(0)); };
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json' } });
const rows = (p: any) => Array.isArray(p) ? p : (p?.items ?? []);

async function thumbprint(j: any): Promise<string> {
  if (j?.kty !== 'EC' || j?.crv !== 'P-256' || typeof j.x !== 'string' || typeof j.y !== 'string') throw new Error('bad key');
  const canon = `{"crv":"P-256","kty":"EC","x":"${j.x}","y":"${j.y}"}`;
  return b64u(new Uint8Array(await crypto.subtle.digest('SHA-256', te.encode(canon))));
}
const pubOnly = (j: any) => ({ kty: 'EC', crv: 'P-256', x: j.x, y: j.y });

async function relayKey(sr: any) {
  let st = rows(await sr.entities.LwRelayState.list('created_date', 1, 0))[0];
  if (!st) {
    const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    const priv = await crypto.subtle.exportKey('jwk', kp.privateKey);
    await sr.entities.LwRelayState.create({ relay_jwk: JSON.stringify(priv) });
    st = rows(await sr.entities.LwRelayState.list('created_date', 1, 0))[0]; // oldest wins if two first calls raced
  }
  const jwk = JSON.parse(st.relay_jwk);
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  return { key, pub: pubOnly(jwk), fp: await thumbprint(jwk) };
}

async function sign(rk: any, payload: unknown): Promise<string> {
  const h = b64u(te.encode(JSON.stringify({ alg: 'ES256', typ: 'lw1+jws', kid: rk.fp })));
  const p = b64u(te.encode(JSON.stringify(payload)));
  const s = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, rk.key, te.encode(`${h}.${p}`)));
  return `${h}.${p}.${b64u(s)}`;
}

async function findDevice(sr: any, fp: string) {
  if (rows(await sr.entities.LwRevocation.filter({ device_fp: fp }, 'created_date', 1, 0)).length) return null;
  let d = rows(await sr.entities.LwDevice.filter({ device_fp: fp }, 'created_date', 1, 0))[0];
  if (d) return d.revoked ? null : d;
  const pr = rows(await sr.entities.LwPairing.filter({ device_fp: fp }, 'created_date', 1, 0))[0];
  if (!pr) return null;
  const jwk = pubOnly(JSON.parse(pr.device_jwk));
  if (await thumbprint(jwk) !== fp) return null; // agent stored a key that does not match its fingerprint: refuse
  d = await sr.entities.LwDevice.create({ device_fp: fp, device_jwk: JSON.stringify(jwk), label: pr.label ?? '', cursor: '', revoked: false });
  await sr.entities.LwPairing.delete(pr.id);
  return d;
}

Deno.serve(async (req) => {
  const base44 = createClientFromRequest(req);
  const sr = base44.asServiceRole;
  const deny = (why: string) => json({ ok: false, error: 'unauthorized', why }, 401);
  try {
    if (req.method !== 'POST') return json({ ok: false, error: 'POST only' }, 405);
    const raw = await req.text();
    if (raw.length > MAX_BODY) return deny('too large');
    let body: any; try { body = JSON.parse(raw || '{}'); } catch { return deny('not json'); }
    const rk = await relayKey(sr);
    if (body.act === 'hello') {
      const info = { v: V, relay_jwk: rk.pub, relay_fp: rk.fp, ts: Math.floor(Date.now() / 1000) };
      return json({ ok: true, ...info, jws: await sign(rk, info) });
    }
    const parts = typeof body.jws === 'string' ? body.jws.split('.') : [];
    if (parts.length !== 3) return deny('no jws');
    let hdr: any, pl: any;
    try { hdr = JSON.parse(td.decode(unb64u(parts[0]))); pl = JSON.parse(td.decode(unb64u(parts[1]))); } catch { return deny('bad jws'); }
    if (hdr.alg !== 'ES256' || hdr.typ !== 'lw1+jws' || typeof hdr.kid !== 'string') return deny('bad header');
    const dev = await findDevice(sr, hdr.kid);
    if (!dev) return deny('unknown device');
    const key = await crypto.subtle.importKey('jwk', JSON.parse(dev.device_jwk), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
    const sig = unb64u(parts[2]);
    if (sig.length !== 64 || !await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, sig, te.encode(`${parts[0]}.${parts[1]}`))) return deny('bad signature');
    const now = Math.floor(Date.now() / 1000);
    if (pl.v !== V) return deny('version');
    if (pl.dev !== hdr.kid) return deny('device mismatch');
    if (typeof pl.ts !== 'number' || Math.abs(now - pl.ts) > SKEW_S) return deny('stale');
    if (typeof pl.nonce !== 'string' || !/^[A-Za-z0-9_-]{22}$/.test(pl.nonce)) return deny('bad nonce');
    if (rows(await sr.entities.LwNonce.filter({ nonce: pl.nonce }, 'created_date', 1, 0)).length) return deny('replay');
    if (rows(await sr.entities.LwNonce.filter({ dev: pl.dev, ts: { $gt: now - 60 } }, 'created_date', RATE_PER_MIN + 1, 0)).length >= RATE_PER_MIN) return json({ ok: false, error: 'rate limited' }, 429);
    await sr.entities.LwNonce.create({ nonce: pl.nonce, dev: pl.dev, ts: pl.ts });
    if (Math.random() < 0.05) for (const n of rows(await sr.entities.LwNonce.filter({ ts: { $lt: now - NONCE_TTL_S } }, 'created_date', 50, 0))) await sr.entities.LwNonce.delete(n.id);

    const a = pl.body ?? {};
    let result: unknown, err: string | null = null;
    if (pl.act === 'lanes') {
      result = rows(await sr.entities.LwLane.list('name', 50, 0)).map((l: any) => ({ name: l.name, purpose: l.purpose ?? '', color: l.color ?? '', wake: l.wake ?? 'read_only' }));
    } else if (pl.act === 'pull') {
      const q = dev.cursor ? { created_date: { $gt: dev.cursor } } : {};
      result = rows(await sr.entities.LwOutbox.filter(q, 'created_date', 50, 0)).map((m: any) => ({ id: m.id, lane: m.lane, kind: m.kind ?? 'update', text: String(m.text ?? '').slice(0, MAX_TEXT), question_id: m.question_id ?? null, choices: m.choices ?? null, created_date: m.created_date }));
    } else if (pl.act === 'ack') {
      if (typeof a.through !== 'string' || a.through.length > 40) err = 'bad ack';
      else { if (!dev.cursor || a.through > dev.cursor) await sr.entities.LwDevice.update(dev.id, { cursor: a.through }); result = { cursor: a.through > (dev.cursor || '') ? a.through : dev.cursor }; }
    } else if (pl.act === 'push') {
      const okName = typeof a.lane === 'string' && a.lane.length <= MAX_LANE; // type-check before it reaches a query
      const lanes = okName ? rows(await sr.entities.LwLane.filter({ name: a.lane }, 'name', 1, 0)) : [];
      if (!lanes.length) err = 'unknown lane';
      else if (lanes[0].wake === 'read_only') err = 'lane is read only';
      else if (typeof a.text !== 'string' || !a.text.trim() || a.text.length > MAX_TEXT) err = 'bad text';
      else { const r = await sr.entities.LwInbox.create({ lane: a.lane, text: a.text, device_fp: dev.device_fp, device_label: dev.label ?? '', in_reply_to: typeof a.in_reply_to === 'string' ? a.in_reply_to.slice(0, 64) : '', sent_ts: pl.ts, handled: false, wake: lanes[0].wake ?? 'batched' }); result = { id: r.id }; }
    } else if (pl.act === 'lane_set' || pl.act === 'lane_remove') {
      // Lane changes are code, not agent work: no wake-up, no credits, and nothing for a background run to be refused.
      const name = typeof a.name === 'string' ? a.name.trim() : '';
      if (!name || name.length > MAX_LANE || name.toLowerCase() === 'lanewire') err = 'bad lane';
      else if (pl.act === 'lane_remove') {
        let n = 0; for (const l of rows(await sr.entities.LwLane.filter({ name }, 'name', 10, 0))) { await sr.entities.LwLane.delete(l.id); n++; }
        result = { removed: n };
      } else if (typeof a.purpose !== 'string' || a.purpose.length > 200) err = 'bad purpose';
      else if (typeof a.color !== 'string' || !/^#[0-9A-Fa-f]{6}$/.test(a.color)) err = 'bad color';
      else if (!['wake_now', 'batched', 'read_only'].includes(a.wake)) err = 'bad mode';
      else {
        const v = { purpose: a.purpose, color: a.color, wake: a.wake }, ex = rows(await sr.entities.LwLane.filter({ name }, 'name', 1, 0));
        if (ex.length) await sr.entities.LwLane.update(ex[0].id, v); else await sr.entities.LwLane.create({ name, ...v });
        result = { name };
      }
    } else err = 'unknown action';
    const resp = { v: V, re: pl.nonce, ts: now, ok: !err, ...(err ? { error: err } : { result }) };
    return json({ jws: await sign(rk, resp) }, err ? 400 : 200);
  } catch (e) {
    // Free plans throttle bursts of table reads/writes. Say "busy" so the app backs off instead of reporting a fault.
    const s = String((e as any)?.status ?? (e as any)?.response?.status ?? '') + ' ' + String((e as any)?.message ?? e);
    if (/\b429\b|rate.?limit|too many/i.test(s)) return new Response(JSON.stringify({ ok: false, error: 'busy', retry_after: 60 }), { status: 503, headers: { 'Content-Type': 'application/json', 'Retry-After': '60' } });
    return json({ ok: false, error: 'relay error' }, 500); // never echo internals
  }
});
