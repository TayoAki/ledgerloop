// Turn an app on for the firm's Bots, connect the firm's account to it, check it, or disconnect it.
// Owners and admins only: the account connected here is the one every Bot in the firm works as.
import { z } from "zod";
import { HttpError, problem } from "@/lib/server/access";
import { assistantTarget } from "@/lib/server/assistantRoute";
import { ob } from "@/lib/server/openbot";
import { APPS, grantsFor, isAppKey } from "@/lib/server/apps";

const Body = z.object({ action: z.enum(["enable", "connect", "confirm", "disconnect"]) });
type App = { id: string; tools: { ref: string }[] };

export async function POST(req: Request, props: { params: Promise<{ firmId: string; app: string }> }) {
  try {
    const { firmId, app: key } = await props.params;
    if (!isAppKey(key)) throw new HttpError(404, "Unknown app");
    const { t } = await assistantTarget(firmId, "admin");
    const b = Body.safeParse(await req.json().catch(() => ({})));
    if (!b.success) throw new HttpError(400, "Unknown action");
    const a = APPS[key];

    if (b.data.action === "enable") {
      let app: App;
      try { app = await ob<App>(t, "POST", "/apps", { from: "directory", directoryEntryId: a.directoryEntryId }); }
      catch (e) { if (e instanceof HttpError && e.status === 409) app = await ob<App>(t, "GET", `/apps/${a.id}`); else throw e; }
      // Give each Bot only the actions its SOPs use, and only ones the app really offers.
      const offered = new Set(app.tools.map((x) => x.ref));
      const given: Record<string, number> = {};
      for (const [bot, refs] of Object.entries(grantsFor(key))) {
        const actions = refs.filter((r) => offered.has(r));
        if (!actions.length) continue;
        // The firm's Bots belong to the organization, so an administrator grant sets their actions.
        await ob(t, "POST", `/bots/${bot}/grants/batch-update`, { appId: a.id, add: actions, remove: [] });
        given[bot] = actions.length;
      }
      return Response.json({ enabled: true, given });
    }
    if (b.data.action === "connect") {
      const r = await ob<{ next: string; authorizationUrl?: string }>(t, "POST", `/people/me/connections/${a.id}/connect`, { returnTo: "connections" });
      if (r.next === "connected") return Response.json({ connected: true });
      if (r.next !== "consent" || !r.authorizationUrl) throw new HttpError(502, "This app asks for a key rather than a sign-in, which LedgerLoop doesn't handle yet.");
      const u = new URL(r.authorizationUrl);
      if (u.protocol !== "https:") throw new HttpError(502, "Unexpected sign-in address");
      return Response.json({ authorizationUrl: r.authorizationUrl });
    }
    if (b.data.action === "confirm") return Response.json(await ob<{ connected: boolean }>(t, "POST", `/people/me/connections/${a.id}/confirm`, {}));
    await ob(t, "POST", `/people/me/connections/${a.id}/disconnect`, {});
    return Response.json({ connected: false });
  } catch (e) { return problem(e); }
}
