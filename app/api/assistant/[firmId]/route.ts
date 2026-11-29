// Whether the firm's assistant is connected, and which Bots it can talk to.
import { problem, requireMember } from "@/lib/server/access";
import { ob, openbotFor } from "@/lib/server/openbot";

export const dynamic = "force-dynamic";
type Bot = { id: string; name: string; title?: string; roleDescription?: string; hidden?: boolean };

export async function GET(_: Request, props: { params: Promise<{ firmId: string }> }) {
  try {
    const { firmId } = await props.params;
    const { firm, membership } = await requireMember(firmId);
    const t = openbotFor(firm);
    if (!t) return Response.json({ connected: false, canDecide: membership.role !== "member" });
    try {
      const r = await ob<{ bots: Bot[] }>(t, "GET", "/bots");
      const bots = r.bots.filter((b) => !b.hidden).map((b) => ({ id: b.id, name: b.name, title: b.title ?? "", role: b.roleDescription ?? "" }));
      return Response.json({ connected: true, reachable: true, bots, canDecide: membership.role !== "member" });
    } catch (e) {
      return Response.json({ connected: true, reachable: false, error: (e as Error).message, bots: [], canDecide: membership.role !== "member" });
    }
  } catch (e) { return problem(e); }
}
