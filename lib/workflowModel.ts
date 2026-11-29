// The workflow model the app is generated from. Every workflow says what it works on, which
// clients it applies to, and its steps; from that come its board (one column per step), the
// cases on it (one per client, or one for the firm), and its numbers.
import type { Stage } from "@/data/firm";
import type { Workflow } from "@/data/workflows";
import type { FirmClient, QItem, SStep } from "@/lib/store";
import type { Run } from "@/data/firm";
import type { GenericRecord } from "@/lib/packs";

export const FIRM_LEVEL = ["referral-partners", "content", "profitability", "compliance", "firm-books", "sops-hiring"];
export const FIRM_SUBJECT = "firm";

type WfLike = Pick<Workflow, "id" | "group"> & { appliesTo?: Workflow["appliesTo"] };
export const isFirmLevel = (wf: WfLike) => wf.appliesTo ? wf.appliesTo.type === "firm" : FIRM_LEVEL.includes(wf.id);
export const recordTypeOf = (wf: WfLike) => wf.appliesTo?.type ?? (FIRM_LEVEL.includes(wf.id) ? "firm" : "client");

/** The stages a workflow picks records up at, best fit first. Firm-level workflows have none. */
export function fitStages(wf: WfLike): Stage[] {
  if (wf.appliesTo) return wf.appliesTo.stages as Stage[];
  if (FIRM_LEVEL.includes(wf.id)) return [];
  return wf.id === "onboarding" ? ["Onboarding", "Proposal"]
    : wf.id === "offboarding" ? ["Offboarding", "Active"]
    : wf.id === "reviews-gbp" ? ["Active"]
    : wf.id === "cleanup" || wf.id === "diagnostic" ? ["Onboarding", "Proposal", "Active"]
    : wf.group === 1 ? ["Lead"]
    : wf.group === 2 ? ["Intake", "Proposal", "Lead"]
    : ["Active", "Offboarding"];
}

export const worksOn = (wf: WfLike, plural?: string) =>
  isFirmLevel(wf) ? "your firm" : plural ? plural.toLowerCase() : wf.group === 1 ? "leads" : wf.group === 2 ? "prospects" : "clients";

export interface Subject { id: string; name: string; stage: string; fields?: Record<string, string> }

/** What a workflow is working on right now: clients, the firm, or records of the type it names. */
export function subjectsFor(wf: WfLike, clients: FirmClient[], records: GenericRecord[] = []): Subject[] {
  if (isFirmLevel(wf)) return [];
  const fit = fitStages(wf) as string[];
  const type = recordTypeOf(wf);
  const pool: Subject[] = type === "client"
    ? clients.map((c) => ({ id: c.id, name: c.name, stage: c.stage }))
    : records.filter((r) => r.typeId === type).map((r) => ({ id: r.id, name: r.name, stage: r.stage, fields: r.fields }));
  return pool.filter((c) => fit.includes(c.stage)).sort((a, b) => fit.indexOf(a.stage) - fit.indexOf(b.stage));
}

/** Board columns: a column per step after the trigger, then Done. Index -1 is "Not started". */
export function columns(steps: SStep[]) {
  const work = steps.filter((s) => s.kind !== "trigger");
  return [{ id: "start", label: "Not started", kind: "start" as const, index: -1 },
    ...work.map((s, i) => ({ id: s.id, label: s.label, kind: s.kind, index: i })),
    { id: "done", label: "Done", kind: "done" as const, index: work.length }];
}

export interface Case { subjectId: string; name: string; step: number; source: "you" | "bot" | "queue" | "checklist" | "default"; note?: string }

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/**
 * Where each client stands in a workflow: what you set it to, else what the latest Bot report
 * says, else what's waiting on you, else (for the monthly close) the close checklist.
 */
export function casesFor(args: {
  wf: WfLike; steps: SStep[]; clients: FirmClient[]; queue: QItem[]; runs: Run[]; records?: GenericRecord[];
  overrides: Record<string, { step: number; at: string; note?: string }> | undefined;
}): Case[] {
  const { wf, steps, clients, queue, runs, overrides } = args;
  const work = steps.filter((s) => s.kind !== "trigger");
  const firstApproval = work.findIndex((s) => s.kind === "approval");
  const subjects = isFirmLevel(wf) ? [{ id: FIRM_SUBJECT, name: "Your firm" }] : subjectsFor(wf, clients, args.records ?? []).map((c) => ({ id: c.id, name: c.name }));
  return subjects.map(({ id, name }) => {
    const o = overrides?.[id];
    if (o) return { subjectId: id, name, step: o.step, source: "you", note: o.note };
    const clientId = id === FIRM_SUBJECT ? "" : id;
    const run = runs.find((r) => r.workflowId === wf.id && r.clientId === clientId && r.report);
    if (run?.report) {
      // The furthest step the Bot reported, matched to this workflow's steps by name.
      let at = -1;
      run.report.steps.forEach((rs) => {
        const i = work.findIndex((s) => norm(s.label) === norm(rs.step) || norm(rs.step).includes(norm(s.label)) || norm(s.label).includes(norm(rs.step)));
        if (i < 0) return;
        if (rs.status === "done") at = Math.max(at, i + 1);
        else at = Math.max(at, i);
      });
      if (at >= 0) return { subjectId: id, name, step: Math.min(at, work.length), source: "bot", note: run.report.summary };
    }
    if (queue.some((q) => q.status === "pending" && q.workflowId === wf.id && q.clientId === clientId) && firstApproval >= 0)
      return { subjectId: id, name, step: firstApproval, source: "queue" };
    if (wf.id === "monthly-close") {
      const c = clients.find((x) => x.id === id);
      if (c) {
        const done = c.closeSteps.filter(Boolean).length;
        const step = done >= c.closeSteps.length ? work.length : Math.floor((done / c.closeSteps.length) * work.length);
        return { subjectId: id, name, step, source: "checklist" };
      }
    }
    return { subjectId: id, name, step: -1, source: "default" };
  });
}

/** A workflow's numbers, the same for every workflow, so any workflow gets a page. */
export function numbersFor(cases: Case[], steps: SStep[], queue: QItem[], runs: Run[], wfId: string) {
  const work = steps.filter((s) => s.kind !== "trigger");
  const approvals = work.map((s, i) => (s.kind === "approval" ? i : -1)).filter((i) => i >= 0);
  return {
    total: cases.length,
    started: cases.filter((c) => c.step >= 0 && c.step < work.length).length,
    atApproval: cases.filter((c) => approvals.includes(c.step)).length,
    done: cases.filter((c) => c.step >= work.length).length,
    waitingOnYou: queue.filter((q) => q.status === "pending" && q.workflowId === wfId).length,
    runs: runs.filter((r) => r.workflowId === wfId).length,
    lastRun: runs.find((r) => r.workflowId === wfId),
  };
}
