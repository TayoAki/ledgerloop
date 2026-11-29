// Where a Bot's workflow run stands, and its report once it has one.
import { HttpError, problem } from "@/lib/server/access";
import { assistantTarget } from "@/lib/server/assistantRoute";
import { ob } from "@/lib/server/openbot";
import { parseReport } from "@/lib/runReport";

export const dynamic = "force-dynamic";
type Msg = { id: string; role: string; text: string; status: string; reason?: string };

export async function GET(req: Request, props: { params: Promise<{ firmId: string; cid: string }> }) {
  try {
    const { firmId, cid } = await props.params;
    if (!/^[A-Za-z0-9_-]{1,200}$/.test(cid)) throw new HttpError(400, "Bad run");
    const mid = new URL(req.url).searchParams.get("mid") ?? "";
    const { t } = await assistantTarget(firmId);
    const [m, c] = await Promise.all([
      ob<{ messages: Msg[] }>(t, "GET", `/conversations/${cid}/messages?limit=50`),
      ob<{ conversation: { work?: unknown[] } }>(t, "GET", `/conversations/${cid}`),
    ]);
    const msgs = [...m.messages].reverse();
    const i = msgs.findIndex((x) => x.role === "person" && x.id === mid);
    const reply = (i >= 0 ? msgs.slice(i + 1) : msgs).filter((x) => x.role === "bot").at(-1);
    const working = (c.conversation.work ?? []).length > 0;
    if (!reply) return Response.json({ status: working ? "running" : "pending" });
    if (reply.status === "waiting") return Response.json({ status: "waiting", reason: reply.reason ?? "Waiting for your approval" });
    if (reply.status === "failed") return Response.json({ status: "failed", text: reply.text });
    if (reply.status !== "completed") return Response.json({ status: "running" });
    const { report, prose } = parseReport(reply.text);
    return Response.json({ status: "done", text: prose, report });
  } catch (e) { return problem(e); }
}
