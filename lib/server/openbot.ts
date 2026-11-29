// Talking to a firm's OpenBot from the server. The address and credential come from server env
// vars only. A firm on the owner plan uses OPENBOT_URL / OPENBOT_ORG_ID plus either
// OPENBOT_INSTALL_TOKEN (a single-user OpenBot) or OPENBOT_API_KEY. Another firm uses the same
// names with _<FIRM_ID> on the end (firm id upper-cased, non-letters as _).
import type { Firm } from "@prisma/client";
import { HttpError } from "./access";

export interface OpenBotTarget { base: string; orgId: string; headers: Record<string, string> }

const suffix = (firmId: string) => firmId.replace(/[^a-z0-9]/gi, "_").toUpperCase();

export function openbotFor(firm: Pick<Firm, "id" | "plan" | "openbotOrgId">): OpenBotTarget | null {
  const k = suffix(firm.id), own = firm.plan === "owner";
  const env = (name: string) => process.env[`${name}_${k}`] ?? (own ? process.env[name] : undefined);
  const url = env("OPENBOT_URL"), install = env("OPENBOT_INSTALL_TOKEN"), key = env("OPENBOT_API_KEY");
  const orgId = firm.openbotOrgId || env("OPENBOT_ORG_ID") || "";
  if (!url || !orgId || !(install || key)) return null;
  const headers: Record<string, string> = { Accept: "application/json", "OpenBot-Capabilities": "conversation-work-turn" };
  // An API key (OpenBot with sign-in) wins; the install token is for a private single-user OpenBot.
  if (key) headers.Authorization = `Bearer ${key}`; else headers["X-OpenBot-Install-Token"] = install!;
  return { base: `${url.replace(/\/$/, "")}/api/v2/organizations/${encodeURIComponent(orgId)}`, orgId, headers };
}

export async function ob<T>(t: OpenBotTarget, method: string, path: string, body?: unknown): Promise<T> {
  const headers = { ...t.headers };
  if (body !== undefined) { headers["Content-Type"] = "application/json"; headers["Idempotency-Key"] = crypto.randomUUID(); }
  let res: Response;
  try {
    res = await fetch(t.base + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), cache: "no-store", signal: AbortSignal.timeout(20_000) });
  } catch {
    throw new HttpError(502, "The assistant's server isn't answering. It may be starting up; try again in a minute.");
  }
  const text = await res.text();
  if (!res.ok) {
    let p: { title?: string; detail?: string } = {};
    try { p = JSON.parse(text); } catch { /* not JSON */ }
    throw new HttpError(res.status >= 500 ? 502 : res.status, p.detail || p.title || `OpenBot answered ${res.status}`);
  }
  return (text ? JSON.parse(text) : undefined) as T;
}
