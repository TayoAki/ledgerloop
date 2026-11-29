// Server-side proxy to a firm's OpenBot, for signed-in members of that firm only. The browser never holds an API key: each firm's URL
// and key come from server env vars, named by the firm's id. Your own firm (the owner plan) can use the plain
// OPENBOT_URL and OPENBOT_API_KEY. Only /api/v2/organizations/<that firm's org>/ is forwarded.
import { NextRequest, NextResponse } from "next/server";
import { requireMember, problem } from "@/lib/server/access";

export const dynamic = "force-dynamic";

const envKey = (firmId: string) => firmId.replace(/[^a-z0-9]/gi, "_").toUpperCase();

function configFor(firmId: string, isOwnFirm: boolean) {
  const k = envKey(firmId);
  const url = process.env[`OPENBOT_URL_${k}`] ?? (isOwnFirm ? process.env.OPENBOT_URL : undefined);
  const token = process.env[`OPENBOT_API_KEY_${k}`] ?? (isOwnFirm ? process.env.OPENBOT_API_KEY : undefined);
  const orgId = process.env[`OPENBOT_ORG_${k}`] ?? (isOwnFirm ? process.env.OPENBOT_ORG_ID : undefined);
  return url && token && orgId ? { url: url.replace(/\/$/, ""), token, orgId } : null;
}

async function forward(req: NextRequest, props: { params: Promise<{ firmId: string; path: string[] }> }) {
  const params = await props.params;
  let firm;
  try { ({ firm } = await requireMember(params.firmId)); } catch (e) { return problem(e); }
  // A firm's own organization id (Settings) wins; env vars name the server and key.
  const cfg0 = configFor(params.firmId, firm.plan === "owner");
  const cfg = cfg0 && firm.openbotOrgId ? { ...cfg0, orgId: firm.openbotOrgId } : cfg0;
  if (!cfg) return NextResponse.json({ title: "This firm is not connected to OpenBot", status: 404 }, { status: 404, headers: { "Content-Type": "application/problem+json" } });
  const rest = "/" + params.path.map(encodeURIComponent).join("/");
  const allowed = `/api/v2/organizations/${encodeURIComponent(cfg.orgId)}/`;
  if (!rest.startsWith(allowed)) return NextResponse.json({ title: "Outside this firm's organization", status: 403 }, { status: 403, headers: { "Content-Type": "application/problem+json" } });
  const headers = new Headers({ Authorization: `Bearer ${cfg.token}`, Accept: "application/json" });
  for (const h of ["content-type", "idempotency-key"]) { const v = req.headers.get(h); if (v) headers.set(h, v); }
  const res = await fetch(cfg.url + rest + req.nextUrl.search, {
    method: req.method, headers, body: ["GET", "HEAD"].includes(req.method) ? undefined : await req.text(), cache: "no-store",
  });
  return new NextResponse(res.body, { status: res.status, headers: { "Content-Type": res.headers.get("content-type") ?? "application/json" } });
}

export { forward as GET, forward as POST, forward as PUT, forward as PATCH, forward as DELETE };
