// How the Assistant proposes a workflow in chat, and the parser for it. No app state here, so the
// server route that sends chat messages can use it too.

export const WORKFLOW_FENCE = /```ledgerloop-workflow\s*([\s\S]*?)```/;

/** Told to the Assistant with each chat message: how to propose a workflow so the app can show it. */
export const WORKFLOW_INSTRUCTIONS = `If the person asks you to create, set up or automate a workflow (a piece of work the business repeats), ask at most two short questions if something essential is missing, then propose it. Use the business summary for the category and what it works on. Put the proposal at the end of your reply in exactly this form; the app shows it with an Add button, and nothing is created until a person presses it:
\`\`\`ledgerloop-workflow
{"name": "short verb-first name", "category": "an existing category name, or a new one", "worksOn": "an existing kind of record (for example Customers), or business", "stages": ["the stages of that record it picks up at"], "trigger": "what starts it", "steps": [{"label": "2 to 4 words", "detail": "one sentence"}], "job": "the full procedure, step by step, as you would explain it to a new hire", "approve": "what a person approves before it goes out, or empty", "guardrail": "one rule it must never break", "apps": ["gmail | quickbooks | drive | research"]}
\`\`\`
Give 2 to 6 steps, only the ones the Assistant does: leave out what starts it and the approval, which the app adds from "trigger" and "approve". Never put sending, paying, filing or signing in a step the Assistant does: those are for the person at the approval step.`;

export interface WorkflowDraft {
  name: string; category: string; worksOn: string; stages: string[]; trigger: string;
  steps: { label: string; detail: string }[]; job: string; approve: string; guardrail: string; apps: string[];
}

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const list = (v: unknown, n: number, max: number) => (Array.isArray(v) ? v.filter((x) => typeof x === "string").slice(0, n).map((x: string) => x.trim().slice(0, max)).filter(Boolean) : []);

export function parseWorkflowDraft(text: string): { draft: WorkflowDraft | null; prose: string } {
  const m = text.match(WORKFLOW_FENCE);
  if (!m) return { draft: null, prose: text };
  const prose = text.replace(WORKFLOW_FENCE, "").trim();
  try {
    const r = JSON.parse(m[1]);
    const steps = (Array.isArray(r.steps) ? r.steps : []).slice(0, 8)
      .map((s: Record<string, unknown>) => ({ label: str(s?.label, 60), detail: str(s?.detail, 200) }))
      .filter((s: { label: string }) => s.label);
    const draft: WorkflowDraft = {
      name: str(r.name, 80), category: str(r.category, 60), worksOn: str(r.worksOn, 60), stages: list(r.stages, 10, 60),
      trigger: str(r.trigger, 200), steps, job: str(r.job, 4000), approve: str(r.approve, 300), guardrail: str(r.guardrail, 300),
      apps: list(r.apps, 4, 20).map((a) => a.toLowerCase()),
    };
    return { draft: draft.name ? draft : null, prose };
  } catch {
    return { draft: null, prose };
  }
}

