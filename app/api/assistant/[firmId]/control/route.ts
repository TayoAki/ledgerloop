// Who's driving the Assistant's browser, and taking over from it.
//   GET            control state (and the newest frame while a person drives). Any member can watch.
//   POST take      a person takes the wheel: the Assistant pauses; its own browser actions are refused.
//   POST release   hand it back.
//   POST input     the person's mouse, keys, wheel and pasted text, relayed to the live screen.
// Taking, driving and handing back need an owner or admin, and each is in the firm's audit log.
import { z } from "zod";
import { HttpError, problem } from "@/lib/server/access";
import { assistantTarget } from "@/lib/server/assistantRoute";
import { ob } from "@/lib/server/openbot";
import { audit } from "@/lib/server/organize";
import { closeLive, getLive, openLive, sendInput, type ScreenInput } from "@/lib/server/liveScreen";

export const dynamic = "force-dynamic";
type Control = { holder: "bot" | "human"; requested?: boolean; reason?: string; transitioning?: boolean; request?: { id: string; reason?: string; source?: string; status?: string } };
const BOT = /^[a-z0-9-]{1,60}$/;

const num = z.number().finite().min(-100000).max(100000);
const mods = z.number().int().min(0).max(15);
const Input = z.discriminatedUnion("type", [
  z.object({ type: z.literal("mouse"), event: z.enum(["pressed", "released", "moved"]), x: num, y: num, button: z.enum(["left", "right", "middle", "none"]), buttons: z.number().int().min(0).max(31), clickCount: z.number().int().min(0).max(3), modifiers: mods }),
  z.object({ type: z.literal("wheel"), x: num, y: num, deltaX: num, deltaY: num, modifiers: mods }),
  z.object({ type: z.literal("key"), event: z.enum(["down", "up"]), key: z.string().max(40), code: z.string().max(40), windowsVirtualKeyCode: z.number().int().min(0).max(1000).optional(), text: z.string().max(4).optional(), modifiers: mods }),
  z.object({ type: z.literal("text"), text: z.string().max(4000) }),
]);
const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("take"), bot: z.string().regex(BOT).default("assistant") }),
  z.object({ action: z.literal("release"), bot: z.string().regex(BOT).default("assistant") }),
  z.object({ action: z.literal("input"), bot: z.string().regex(BOT).default("assistant"), events: z.array(Input).min(1).max(60) }),
]);

export async function GET(req: Request, props: { params: Promise<{ firmId: string }> }) {
  try {
    const { firmId } = await props.params;
    const u = new URL(req.url);
    const bot = u.searchParams.get("bot") ?? "assistant";
    if (!BOT.test(bot)) throw new HttpError(400, "Which Bot?");
    const { t, user } = await assistantTarget(firmId);
    const c = await ob<Control>(t, "GET", `/computers/${encodeURIComponent(bot)}/control`).catch(() => null);
    const live = getLive(firmId, bot);
    const since = Number(u.searchParams.get("since") ?? 0);
    const frame = live?.frame && live.frame.at > since ? { image: `data:image/jpeg;base64,${live.frame.data}`, width: live.frame.width, height: live.frame.height, at: live.frame.at } : null;
    return Response.json({
      holder: c?.holder ?? "bot",
      // The Assistant asked for a person (a sign-in, a code, a step it may not do alone).
      asked: c?.holder === "bot" && c?.requested && c.request?.source === "model" ? c.request.reason ?? "It needs you to take over." : null,
      driving: !!live && live.who === (user.email ?? user.id),
      someoneElse: c?.holder === "human" && (!live || live.who !== (user.email ?? user.id)),
      problem: live?.problem ?? null,
      frame,
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) { return problem(e); }
}

export async function POST(req: Request, props: { params: Promise<{ firmId: string }> }) {
  try {
    const { firmId } = await props.params;
    const b = Body.safeParse(await req.json().catch(() => ({})));
    if (!b.success) throw new HttpError(400, "That request isn't valid");
    const { t, firm, user } = await assistantTarget(firmId, "admin");
    const who = user.email ?? user.id;
    const d = b.data, path = `/computers/${encodeURIComponent(d.bot)}`;
    if (d.action === "take") {
      let c = await ob<Control>(t, "GET", `${path}/control`);
      if (c.holder === "human" && getLive(firmId, d.bot)?.who !== who) throw new HttpError(409, "Someone else is driving the browser right now.");
      if (c.holder !== "human") {
        const id = c.requested && c.request?.id ? c.request.id : (await ob<Control>(t, "POST", `${path}/control/request`, { reason: "A person is taking over from LedgerLoop." })).request!.id;
        c = await ob<Control>(t, "POST", `${path}/control/take`, { requestId: id });
      }
      openLive(firmId, d.bot, who, t);
      await audit(firm.id, who, "take-control", { bot: d.bot });
      return Response.json({ holder: c.holder });
    }
    if (d.action === "release") {
      closeLive(firmId, d.bot);
      const c = await ob<Control>(t, "GET", `${path}/control`);
      if (c.holder === "human" && c.request?.id) await ob(t, "POST", `${path}/control/release`, { requestId: c.request.id });
      await audit(firm.id, who, "release-control", { bot: d.bot });
      return Response.json({ holder: "bot" });
    }
    const live = getLive(firmId, d.bot);
    if (!live || live.who !== who) throw new HttpError(409, "Take control first.");
    if (!sendInput(live, d.events as ScreenInput[])) throw new HttpError(409, "The live screen closed. Take control again.");
    return Response.json({ ok: true });
  } catch (e) { return problem(e); }
}
