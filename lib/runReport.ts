// The report a Bot ends a workflow run with, so LedgerLoop can show what it did and repeat it.
export type StepStatus = "done" | "skipped" | "blocked" | "needs_approval";
export interface ReportStep { step: string; status: StepStatus; did: string; tools?: string[] }
export interface RunReport { summary: string; steps: ReportStep[]; followups?: string[] }

const FENCE = /```ledgerloop-report\s*([\s\S]*?)```/;
const STATUSES: StepStatus[] = ["done", "skipped", "blocked", "needs_approval"];
const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");

/** Pulls the report out of a Bot's reply. Anything malformed is dropped, never trusted as-is. */
export function parseReport(text: string): { report: RunReport | null; prose: string } {
  const m = text.match(FENCE);
  if (!m) return { report: null, prose: text.trim() };
  const prose = text.replace(FENCE, "").trim();
  try {
    const raw = JSON.parse(m[1]);
    const steps: ReportStep[] = (Array.isArray(raw.steps) ? raw.steps : []).slice(0, 30).map((s: Record<string, unknown>) => ({
      step: str(s.step, 160), did: str(s.did, 600),
      status: STATUSES.includes(s.status as StepStatus) ? (s.status as StepStatus) : "done",
      tools: Array.isArray(s.tools) ? s.tools.filter((t: unknown) => typeof t === "string").slice(0, 10).map((t: string) => t.slice(0, 120)) : undefined,
    })).filter((s: ReportStep) => s.step);
    return { report: { summary: str(raw.summary, 1000) || prose.slice(0, 400), steps, followups: Array.isArray(raw.followups) ? raw.followups.filter((f: unknown) => typeof f === "string").slice(0, 10).map((f: string) => f.slice(0, 300)) : [] }, prose };
  } catch {
    return { report: null, prose };
  }
}

export const REPORT_INSTRUCTIONS = `When you have done everything you can, end your reply with a report in exactly this form, one entry per step in the order you did them:
\`\`\`ledgerloop-report
{"summary": "one or two sentences on the outcome", "steps": [{"step": "step name", "status": "done | skipped | blocked | needs_approval", "did": "what you actually did, specific enough to repeat next time", "tools": ["app/action you used"]}], "followups": ["anything a person needs to do"]}
\`\`\``;
