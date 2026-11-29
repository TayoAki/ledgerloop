// Which apps the firm's Bots can work in, and whether the firm's account is connected to each.
import { problem } from "@/lib/server/access";
import { assistantTarget } from "@/lib/server/assistantRoute";
import { ob } from "@/lib/server/openbot";
import { APPS, grantsFor, type AppKey } from "@/lib/server/apps";
import { HttpError } from "@/lib/server/access";

export const dynamic = "force-dynamic";
type App = { id: string; tools: { ref: string; grantedTo: string[] }[]; lastError: string | null };
type Conn = { appId: string; connectedAt: string; revoked: boolean; scope: string | null };

export async function GET(_: Request, props: { params: Promise<{ firmId: string }> }) {
  try {
    const { firmId } = await props.params;
    const { t, membership } = await assistantTarget(firmId);
    const apps = await Promise.all((Object.keys(APPS) as AppKey[]).map(async (key) => {
      const a = APPS[key];
      let app: App | null = null, conn: Conn | null = null;
      try { app = await ob<App>(t, "GET", `/apps/${a.id}`); } catch (e) { if (!(e instanceof HttpError && e.status === 404)) throw e; }
      if (app) { try { conn = await ob<Conn>(t, "GET", `/people/me/connections/${a.id}`); } catch (e) { if (!(e instanceof HttpError && e.status === 404)) throw e; } }
      const wanted = grantsFor(key);
      const bots = Object.keys(wanted).filter((b) => app?.tools.some((x) => x.grantedTo.includes(b)));
      return { key, name: a.name, blurb: a.blurb, enabled: !!app, connected: !!conn && !conn.revoked, connectedAt: conn?.connectedAt ?? null, bots, error: app?.lastError ?? null };
    }));
    return Response.json({ apps, canManage: membership.role !== "member" });
  } catch (e) { return problem(e); }
}
