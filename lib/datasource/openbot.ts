// The OpenBot data source: one firm = one OpenBot organization. Every call is scoped to the
// firm's organization id, so a cockpit serving many firms can never read across them.
// Endpoints follow OpenBot's /api/v2 OpenAPI; errors are RFC 9457 problem documents.
import type { AuditEvent, BotSummary, DataSource, Decision, Guardrails, ReviewItem, RoutineInput } from "./types";

export interface OpenBotConfig { baseUrl: string; orgId: string; personId: string; token: string }

export class OpenBotError extends Error {
  constructor(public status: number, public title: string, public detail?: string) { super(`${status} ${title}${detail ? `: ${detail}` : ""}`); }
}

const enc = encodeURIComponent;
const idem = () => (globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`);

export function openbotSource(cfg: OpenBotConfig): DataSource {
  const base = cfg.baseUrl.replace(/\/$/, "");
  const org = `${base}/api/v2/organizations/${enc(cfg.orgId)}`;
  async function call<T>(method: string, url: string, body?: unknown, idempotent = false): Promise<T> {
    const headers: Record<string, string> = { Authorization: `Bearer ${cfg.token}`, Accept: "application/json" };
    if (body !== undefined) headers["Content-Type"] = "application/json";
    if (idempotent) headers["Idempotency-Key"] = idem();
    const res = await fetch(url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    if (!res.ok) {
      let p: { title?: string; detail?: string } = {};
      try { p = await res.json(); } catch { /* not a problem document */ }
      throw new OpenBotError(res.status, p.title ?? res.statusText, p.detail);
    }
    return res.status === 204 ? (undefined as T) : ((await res.json()) as T);
  }
  type Approval = { id: string; status: string; createdAt: string; action: { botId: string; toolRef: string; effect: string; scope: string; args?: unknown } };
  return {
    kind: "openbot",
    async listReviewItems() {
      const out: ReviewItem[] = [];
      let cursor: string | undefined;
      do {
        const q = new URLSearchParams({ status: "pending", ...(cursor ? { cursor } : {}) });
        const page = await call<{ approvals: Approval[]; nextCursor?: string | null }>("GET", `${org}/people/${enc(cfg.personId)}/approvals?${q}`);
        for (const a of page.approvals) out.push({
          id: a.id, title: `${a.action.toolRef}`, summary: a.action.scope, botId: a.action.botId,
          toolRef: a.action.toolRef, effect: a.action.effect, status: a.status, createdAt: a.createdAt, args: a.action.args,
        });
        cursor = page.nextCursor ?? undefined;
      } while (cursor && out.length < 500);
      return out;
    },
    async decide(id, decision: Decision) {
      await call("POST", `${org}/people/${enc(cfg.personId)}/approvals/${enc(id)}/decide`, { decision }, true);
    },
    async listBots() {
      const r = await call<{ bots?: BotSummary[] } | BotSummary[]>("GET", `${org}/bots`);
      return Array.isArray(r) ? r : r.bots ?? [];
    },
    async getGuardrails() { return call<Guardrails>("GET", `${org}/boundaries`); },
    async putGuardrails(g: Guardrails) { await call("PUT", `${org}/boundaries`, g, true); },
    async createRoutine(r: RoutineInput) { return call<{ id: string }>("POST", `${org}/routines`, r, true); },
    async listAudit(limit = 50) {
      const r = await call<{ events?: AuditEvent[] } | AuditEvent[]>("GET", `${org}/audit-events?limit=${limit}`);
      return Array.isArray(r) ? r : r.events ?? [];
    },
  };
}
