// The local data source: the browser store that the cockpit already runs on.
import { useStore } from "@/lib/store";
import type { DataSource, Decision, Guardrails } from "./types";

const AGENT_FOR: Record<string, string> = {}; // workflow id -> Bot id, filled lazily from the package map

export function localSource(): DataSource {
  let guardrails: Guardrails | null = null;
  return {
    kind: "local",
    async listReviewItems() {
      return useStore.getState().queue.filter((q) => q.status === "pending").map((q) => ({
        id: q.id, title: q.title, summary: q.summary, botId: AGENT_FOR[q.workflowId] ?? q.workflowId,
        toolRef: q.kind, effect: "write", status: "pending", createdAt: q.due,
      }));
    },
    async decide(id: string, decision: Decision) {
      useStore.getState().resolve([id], decision === "deny" ? "Rejected" : "Approved");
    },
    async listBots() { return []; },
    async getGuardrails() { return guardrails; },
    async putGuardrails(g) { guardrails = g; },
    async createRoutine() { return { id: `local-${Date.now()}` }; },
    async listAudit() {
      return useStore.getState().log.map((l) => ({ id: l.id, at: l.at, kind: l.action, summary: l.title }));
    },
  };
}
