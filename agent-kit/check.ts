// Lanewire scheduled check (protocol lw1). Called only by the owner's own scheduled workflow.
// Counts unhandled messages (not fresh instant ones) so the workflow wakes the agent ONLY when something waits.
// Read-only. Admin only: the function URL is public, so anyone else gets 401/403 and learns nothing.
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.65';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user) return Response.json({ ok: false }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ ok: false }, { status: 403 });
    const rows = await base44.asServiceRole.entities.LwInbox.filter({ handled: false }, 'created_date', 200, 0);
    // Instant-reply messages are left to the instant workflow for 10 minutes; after that (or on a plan that refused
    // the triggered workflow) the scheduled check picks them up, so nothing waits forever.
    const fresh = Date.now() - 10 * 60 * 1000;
    // An answer that names the message it handles counts, even if the run could not flip `handled`.
    const outs = await base44.asServiceRole.entities.LwOutbox.list('-created_date', 200, 0);
    const answered = new Set((Array.isArray(outs) ? outs : (outs?.items ?? [])).map((o: any) => o.handles).filter(Boolean));
    const list = (Array.isArray(rows) ? rows : (rows?.items ?? [])).filter((m: any) => m.text !== 'self-test: please ignore'
      && !answered.has(m.id) && !(m.wake === 'wake_now' && Date.parse(m.created_date ?? '') > fresh));
    const lanes: Record<string, number> = {};
    for (const m of list) lanes[m.lane] = (lanes[m.lane] ?? 0) + 1;
    return Response.json({ ok: true, waiting: list.length, lanes });
  } catch (_e) {
    return Response.json({ ok: false, waiting: 0, error: 'check error' }, { status: 500 });
  }
});
