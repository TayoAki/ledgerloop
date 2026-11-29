// Start a conversation with one Bot.
import { z } from "zod";
import { HttpError, problem } from "@/lib/server/access";
import { assistantTarget } from "@/lib/server/assistantRoute";
import { ob } from "@/lib/server/openbot";

const Body = z.object({ botId: z.string().min(1).max(200).regex(/^[a-z0-9-]+$/) });

export async function POST(req: Request, props: { params: Promise<{ firmId: string }> }) {
  try {
    const { firmId } = await props.params;
    const { t } = await assistantTarget(firmId);
    const b = Body.safeParse(await req.json().catch(() => ({})));
    if (!b.success) throw new HttpError(400, "Pick a Bot");
    const r = await ob<{ conversation: { id: string; name: string } }>(t, "POST", "/conversations", { botIds: [b.data.botId] });
    return Response.json({ id: r.conversation.id, name: r.conversation.name }, { status: 201 });
  } catch (e) { return problem(e); }
}
