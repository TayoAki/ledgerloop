// Mail into records. GET: what's filed, the people seen, the latest scan (any member).
// POST: scan, keep a scan, file new mail, corrections and merges. Owners and admins only, except
// filing new mail by the rules already set, which any member's visit can start.
import { z } from "zod";
import { HttpError, problem, requireMember } from "@/lib/server/access";
import { canWrite } from "@/lib/plans";
import { mailSourceFor } from "@/lib/server/mailSource";
import { applyScan, mergeRecords, overview, placePerson, placeThread, setBelongs, startScan, syncMail } from "@/lib/server/organize";

export const dynamic = "force-dynamic";

const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("scan") }),
  z.object({ action: z.literal("apply"), scanId: z.string().max(40), choices: z.array(z.object({ id: z.string().max(20), recordId: z.string().max(80).nullable() })).max(60) }),
  z.object({ action: z.literal("sync"), force: z.boolean().optional() }),
  z.object({ action: z.literal("placeThread"), threadId: z.string().max(200), recordId: z.string().max(80).nullable() }),
  z.object({ action: z.literal("placePerson"), email: z.string().max(200), company: z.string().max(200).nullable() }),
  z.object({ action: z.literal("belongs"), subject: z.string().max(220), recordId: z.string().max(80), on: z.boolean() }),
  z.object({ action: z.literal("merge"), from: z.string().max(80), into: z.string().max(80) }),
]);

export async function GET(_: Request, props: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await props.params;
    const { firm } = await requireMember(id);
    const source = await mailSourceFor(firm).then((s) => s?.kind ?? null).catch(() => null);
    return Response.json({ ...(await overview(id)), source });
  } catch (e) { return problem(e); }
}

export async function POST(req: Request, props: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await props.params;
    const b = Body.safeParse(await req.json().catch(() => ({})));
    if (!b.success) throw new HttpError(400, "That request isn't valid");
    const { firm, user } = await requireMember(id, b.data.action === "sync" ? "member" : "admin");
    if (!canWrite(firm)) throw new HttpError(402, "Your trial has ended. Choose a plan in Billing to keep working.");
    const who = user.email ?? user.id;
    const d = b.data;
    switch (d.action) {
      case "scan": { const s = await startScan(firm, who); return Response.json({ scan: { id: s.id, status: s.status, known: s.known, proposals: s.proposals } }); }
      case "apply": return Response.json(await applyScan(firm, who, d.scanId, d.choices));
      case "sync": return Response.json(await syncMail(firm, who, d.force));
      case "placeThread": await placeThread(firm.id, who, d.threadId, d.recordId); return Response.json({ ok: true });
      case "placePerson": await placePerson(firm.id, who, d.email, d.company); return Response.json({ ok: true });
      case "belongs": return Response.json(await setBelongs(firm.id, who, d.subject, d.recordId, d.on));
      case "merge": return Response.json(await mergeRecords(firm.id, who, d.from, d.into));
    }
  } catch (e) { return problem(e); }
}
