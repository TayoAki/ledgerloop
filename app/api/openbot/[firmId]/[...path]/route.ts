// General pass-through to a firm's OpenBot, for the firm's owners and admins only (settings,
// guardrails, audit). The assistant panel uses the narrower /api/assistant routes instead.
// Only paths inside that firm's own organization are forwarded.
import { NextRequest, NextResponse } from "next/server";
import { problem, requireMember } from "@/lib/server/access";
import { openbotFor } from "@/lib/server/openbot";

export const dynamic = "force-dynamic";

async function forward(req: NextRequest, props: { params: Promise<{ firmId: string; path: string[] }> }) {
  const params = await props.params;
  let firm;
  try { ({ firm } = await requireMember(params.firmId, "admin")); } catch (e) { return problem(e); }
  const t = openbotFor(firm);
  const json = { "Content-Type": "application/problem+json" };
  if (!t) return NextResponse.json({ title: "This firm is not connected to OpenBot", status: 404 }, { status: 404, headers: json });
  const rest = "/" + params.path.map(encodeURIComponent).join("/");
  const prefix = `/api/v2/organizations/${encodeURIComponent(t.orgId)}`;
  if (!rest.startsWith(prefix + "/")) return NextResponse.json({ title: "Outside this firm's organization", status: 403 }, { status: 403, headers: json });
  const headers = new Headers(t.headers);
  for (const h of ["content-type", "idempotency-key"]) { const v = req.headers.get(h); if (v) headers.set(h, v); }
  const res = await fetch(t.base + rest.slice(prefix.length) + req.nextUrl.search, {
    method: req.method, headers, body: ["GET", "HEAD"].includes(req.method) ? undefined : await req.text(), cache: "no-store",
  });
  return new NextResponse(res.body, { status: res.status, headers: { "Content-Type": res.headers.get("content-type") ?? "application/json" } });
}

export { forward as GET, forward as POST, forward as PUT, forward as PATCH, forward as DELETE };
