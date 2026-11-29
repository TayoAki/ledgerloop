// What the cockpit needs from wherever a firm's work lives. "local" is this browser (your own
// firm today, and the demo); "openbot" is the firm's OpenBot organization. A firm picks one in
// Settings, and nothing above this layer knows which it is.

export type Decision = "allow_once" | "allow_conversation" | "allow_always" | "deny" | "handled";

export interface ReviewItem {
  id: string;
  title: string;
  summary: string;
  botId: string;
  toolRef: string;
  effect: string;
  status: "pending" | "approved" | "denied" | "consumed" | "completed" | string;
  createdAt: string;
  args?: unknown;
}

export interface BotSummary { id: string; name: string; title?: string; status?: string }
export interface Guardrails { mode: "enforce" | "dry-run"; deny: string[]; allow: string[]; labels: Record<string, { name: string; description?: string }> }
export interface RoutineInput { botId: string; conversationId: string; instruction: string; cron: string; title?: string; timezone?: string }
export interface AuditEvent { id: string; at: string; kind: string; botId?: string; summary: string }

export interface DataSource {
  kind: "local" | "openbot";
  listReviewItems(): Promise<ReviewItem[]>;
  decide(id: string, decision: Decision): Promise<void>;
  listBots(): Promise<BotSummary[]>;
  getGuardrails(): Promise<Guardrails | null>;
  putGuardrails(g: Guardrails): Promise<void>;
  createRoutine(r: RoutineInput): Promise<{ id: string }>;
  listAudit(limit?: number): Promise<AuditEvent[]>;
}
