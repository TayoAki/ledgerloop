// Whether the firm's assistant is connected, and which Bots it can talk to.
import { problem, requireMember } from "@/lib/server/access";
import { ob, openbotFor } from "@/lib/server/openbot";

export const dynamic = "force-dynamic";
const RETIRED = ["lead-desk", "sales-desk", "onboarding-desk", "close-desk", "year-end-desk", "firm-ops"];
type Bot = { id: string; name: string; title?: string; roleDescription?: string; hidden?: boolean };

export async function GET(_: Request, props: { params: Promise<{ firmId: string }> }) {
  try {
    const { firmId } = await props.params;
    const { firm, membership } = await requireMember(firmId);
    const t = openbotFor(firm);
    if (!t) return Response.json({ connected: false, canDecide: membership.role !== "member" });
    try {
      const r = await ob<{ bots: Bot[] }>(t, "GET", "/bots");
      // Bots retired from the package stay in OpenBot's own list; nothing here routes work to them.
      const bots = r.bots.filter((b) => !b.hidden && !RETIRED.includes(b.id)).map((b) => ({ id: b.id, name: b.name, title: b.title ?? "", role: b.roleDescription ?? "" }));
      return Response.json({ connected: true, reachable: true, bots, canDecide: membership.role !== "member" });
    } catch (e) {
      return Response.json({ connected: true, reachable: false, error: (e as Error).message, bots: [], canDecide: membership.role !== "member" });
    }
  } catch (e) { return problem(e); }
}
