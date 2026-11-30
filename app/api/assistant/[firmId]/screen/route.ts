// What the Assistant's browser shows right now: a screenshot and the page address, from OpenBot's
// computer for that Bot. Any member can watch; nothing here can click or type.
import { HttpError, problem } from "@/lib/server/access";
import { assistantTarget } from "@/lib/server/assistantRoute";
import { ob } from "@/lib/server/openbot";

export const dynamic = "force-dynamic";

export async function GET(req: Request, props: { params: Promise<{ firmId: string }> }) {
  try {
    const { firmId } = await props.params;
    const bot = new URL(req.url).searchParams.get("bot") ?? "assistant";
    if (!/^[a-z0-9-]{1,60}$/.test(bot)) throw new HttpError(400, "Which Bot?");
    const { t } = await assistantTarget(firmId);
    const shot = await ob<{ base64: string; width: number; height: number; capturedAt: string; url: string }>(t, "GET", `/computers/${encodeURIComponent(bot)}/screenshot`)
      .catch(() => null);
    if (!shot?.base64) return Response.json({ open: false });
    const url = /^chrome-error:/.test(shot.url) ? "Page didn't load" : shot.url;
    return Response.json({ open: true, url, capturedAt: shot.capturedAt, image: `data:image/png;base64,${shot.base64}` }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) { return problem(e); }
}
