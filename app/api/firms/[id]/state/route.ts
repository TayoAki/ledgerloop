// The cockpit's records for one firm. Writes are refused when the trial has ended without a
// plan, and when they would put the firm over its plan's client limit. Reads always work.
import { db } from "@/lib/server/db";
import { HttpError, problem, requireMember } from "@/lib/server/access";
import { countClients } from "@/lib/server/firms";
import { PLANS, canWrite, type PlanId } from "@/lib/plans";

export const dynamic = "force-dynamic";
const MAX_BYTES = 2_000_000;

export async function GET(_: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  try {
    await requireMember(params.id);
    const s = await db.firmState.findUnique({ where: { firmId: params.id } });
    return Response.json({ data: s?.data ?? null, version: s?.version ?? 0 });
  } catch (e) { return problem(e); }
}

export async function PUT(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  try {
    const { firm } = await requireMember(params.id);
    if (!canWrite(firm)) throw new HttpError(402, "Your trial has ended. Choose a plan in Billing to keep working.");
    const raw = await req.text();
    if (raw.length > MAX_BYTES) throw new HttpError(413, "That's more data than one firm can store");
    let body: { data?: unknown };
    try { body = JSON.parse(raw); } catch { throw new HttpError(400, "Not JSON"); }
    if (!body.data || typeof body.data !== "object") throw new HttpError(400, "Missing data");
    const limit = PLANS[firm.plan as PlanId].clients;
    const prev = await db.firmState.findUnique({ where: { firmId: firm.id } });
    const n = countClients(body.data), before = countClients(prev?.data);
    // Over the limit is refused only when it grows: a firm that downgrades keeps its clients.
    if (limit !== null && n > limit && n > before) throw new HttpError(402, `Your ${PLANS[firm.plan as PlanId].name} plan covers ${limit} clients. Upgrade in Billing to add more.`);
    const s = await db.firmState.upsert({
      where: { firmId: firm.id },
      create: { firmId: firm.id, data: body.data as object, version: 1 },
      update: { data: body.data as object, version: { increment: 1 } },
    });
    return Response.json({ version: s.version });
  } catch (e) { return problem(e); }
}
