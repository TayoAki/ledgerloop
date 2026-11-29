// What the Bots are waiting on a person to approve.
import { problem } from "@/lib/server/access";
import { assistantTarget } from "@/lib/server/assistantRoute";
import { ob } from "@/lib/server/openbot";

export const dynamic = "force-dynamic";
type Approval = { id: string; status: string; createdAt: string; action: { botId: string; toolRef: string; effect: string; scope: string; args?: unknown; threadId: string } };

export async function GET(_: Request, props: { params: Promise<{ firmId: string }> }) {
  try {
    const { firmId } = await props.params;
    const { t, firm } = await assistantTarget(firmId);
    const person = firm.openbotPersonId || "me";
    const r = await ob<{ approvals: Approval[] }>(t, "GET", `/people/${encodeURIComponent(person)}/approvals?status=pending`);
    return Response.json({
      approvals: r.approvals.filter((a) => a.status === "pending").map((a) => ({
        id: a.id, createdAt: a.createdAt, botId: a.action.botId, tool: a.action.toolRef, effect: a.action.effect, scope: a.action.scope,
        args: JSON.stringify(a.action.args ?? {}).slice(0, 600),
      })),
    });
  } catch (e) { return problem(e); }
}
