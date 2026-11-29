// Allow or deny one action. Owners and admins only: an approval can send email or post entries.
import { z } from "zod";
import { HttpError, problem } from "@/lib/server/access";
import { assistantTarget } from "@/lib/server/assistantRoute";
import { ob } from "@/lib/server/openbot";

const Body = z.object({ decision: z.enum(["allow_once", "deny"]) });

export async function POST(req: Request, props: { params: Promise<{ firmId: string; aid: string }> }) {
  try {
    const { firmId, aid } = await props.params;
    if (!/^[A-Za-z0-9_-]{1,200}$/.test(aid)) throw new HttpError(400, "Bad approval");
    const { t, firm } = await assistantTarget(firmId, "admin");
    const b = Body.safeParse(await req.json().catch(() => ({})));
    if (!b.success) throw new HttpError(400, "Choose allow or deny");
    const person = firm.openbotPersonId || "me";
    await ob(t, "POST", `/people/${encodeURIComponent(person)}/approvals/${aid}/decide`, { decision: b.data.decision });
    return new Response(null, { status: 204 });
  } catch (e) { return problem(e); }
}
