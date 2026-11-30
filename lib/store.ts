"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { clients as seedClients, queue as seedQueue, runs as seedRuns, type Client, type QueueItem, type Run, type Stage } from "@/data/firm";
import { firmStorageKey } from "@/lib/firm";
import { remoteStorage, flush, loadResult } from "@/lib/remoteStorage";
import { type Autonomy, type Step, type StepKind, type Workflow } from "@/data/workflows";
import { packFor, type Defs, type GenericRecord, type RecordType } from "@/lib/packs";

export type QStatus = "pending" | "waiting" | "done";
export interface QItem extends QueueItem {
  status: QStatus;
  resolution?: string;
  sentAt?: string;
  waitingSince?: string;
}

export const CLOSE_STEPS = [
  "Statements collected", "Transactions categorized", "Accounts reconciled", "Sub-ledgers tied out",
  "Adjusting entries", "Review checks", "Package drafted", "Signed off & delivered",
] as const;

export interface FirmClient extends Client {
  closeSteps: boolean[];
  closeDueBD: number;
  email?: string;
}

export interface SStep extends Step { id: string }
export interface PlaybookStep { step: string; did: string }
export interface WfState {
  /** The way a Bot did this workflow on a run you saved; later runs follow it. */
  playbook?: { runId: string; savedAt: string; steps: PlaybookStep[] };
  enabled: boolean;
  autonomy: Autonomy;
  steps: SStep[];
  positions: Record<string, { x: number; y: number }>;
  extraEdges: { source: string; target: string }[];
}

export interface StandingRule {
  id: string;
  clientId: string;
  description: string;
  entry: string;
  amount: number;
  active: boolean;
  createdAt: string;
}

export interface LogEntry { id: string; title: string; action: string; at: string }

const now = () => new Date().toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
const uid = (p: string) => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

const progressFor = (c: Client) =>
  c.closeStatus === "Closed" ? 8 : c.closeStatus === "In progress" ? 5 : c.closeStatus === "Blocked" ? 1 : 0;

const wfStateFor = (w: Workflow): WfState => ({
  enabled: w.status === "live",
  autonomy: w.autonomy,
  steps: w.steps.map((s, i) => ({ ...s, id: `${w.id}-s${i}` })),
  positions: {},
  extraEdges: [],
});

function seedState(firmId = "", demo = false, packId = "bookkeeping") {
  const pack = packFor(packId);
  const defs: Defs = pack.defs();
  const bk = pack.id === "bookkeeping";
  const queue: QItem[] = !demo || !bk ? [] : [
    ...seedQueue.map((q) => ({ ...q, status: "pending" as QStatus })),
    {
      id: "q9", kind: "Question list", workflowId: "monthly-close", clientId: "northside-coffee",
      title: "Square payout statement — October", summary: "Requested Nov 24; reminder sent Nov 27.",
      due: "Blocking November close", urgency: "today", confidence: 1,
      draft: "Second reminder sent: please download October's Square payout statement and drop it in your folder.",
      facts: [{ label: "Requested", value: "Nov 24" }, { label: "Reminders", value: "2" }], status: "waiting", waitingSince: "Nov 24",
    },
    {
      id: "q10", kind: "Question list", workflowId: "onboarding", clientId: "mesa-rentals",
      title: "Loan statements for 3 properties", summary: "Onboarding checklist item 4 of 7.",
      due: "Docs due Dec 2", urgency: "soon", confidence: 1,
      draft: "Reminder #2 sent: please add the three mortgage statements to your folder.",
      facts: [{ label: "Requested", value: "Nov 23" }, { label: "Reminders", value: "2" }], status: "waiting", waitingSince: "Nov 23",
    },
  ];
  const clients: FirmClient[] = (demo && bk ? seedClients : []).map((c, i) => ({
    ...c,
    closeSteps: CLOSE_STEPS.map((_, k) => k < progressFor(c)),
    closeDueBD: c.stage === "Active" ? (i % 2 === 0 ? 5 : 10) : 5,
  }));
  const wf: Record<string, WfState> = {};
  for (const w of defs.workflows) wf[w.id] = wfStateFor(w);
  const rules: StandingRule[] = !demo || !bk ? [] : [
    { id: "r-bloom-dep", clientId: "bloom-dental", description: "Monthly depreciation — dental equipment", entry: "Dr Depreciation / Cr Accumulated depreciation", amount: 1850, active: true, createdAt: "Oct 3" },
  ];
  const records: GenericRecord[] = demo && pack.sampleRecords ? pack.sampleRecords() : [];
  return { firmId, defs, records, queue, clients, wf, runs: (demo && bk ? [...seedRuns] : []) as Run[], rules, log: [] as LogEntry[], cases: {} as Record<string, Record<string, { step: number; at: string; note?: string }>>, guide: { dismissed: false } as { dismissed: boolean } };
}

interface Store extends ReturnType<typeof seedState> {
  hydrated: boolean;
  // queue
  resolve: (ids: string[], action: string) => void;
  markWaiting: (id: string) => void;
  clientResponded: (id: string) => void;
  markSent: (id: string) => void;
  editDraft: (id: string, draft: string) => void;
  makeStandingRule: (id: string) => void;
  // rules
  toggleRule: (id: string) => void;
  deleteRule: (id: string) => void;
  // clients
  addClient: (c: { name: string; owner: string; niche: string; stage: Stage; source: Client["source"]; fee: number; email?: string }) => string;
  moveClient: (id: string, stage: Stage) => void;
  toggleCloseStep: (id: string, step: number) => void;
  setCloseDue: (id: string, bd: number) => void;
  autoStagger: () => void;
  // workflows
  setEnabled: (wfId: string, v: boolean) => void;
  setAutonomy: (wfId: string, a: Autonomy) => void;
  updateStep: (wfId: string, stepId: string, patch: Partial<Step>) => void;
  addStep: (wfId: string, kind: StepKind, afterId: string | null) => string;
  deleteStep: (wfId: string, stepId: string) => void;
  savePosition: (wfId: string, stepId: string, pos: { x: number; y: number }) => void;
  addEdge: (wfId: string, source: string, target: string) => void;
  resetLayout: (wfId: string) => void;
  addRun: (r: Omit<Run, "id" | "started">) => void;
  startRun: (wfId: string, clientId: string) => void;
  startAgentRun: (wfId: string, clientId: string, agent: NonNullable<Run["agent"]>) => string;
  updateAgentRun: (runId: string, u: { status: NonNullable<Run["agent"]>["status"]; report?: Run["report"]; text?: string; reason?: string }) => void;
  savePlaybook: (wfId: string, runId: string) => void;
  // definitions: what this firm's app is made of
  addCategory: (name: string) => number;
  renameCategory: (id: number, name: string) => void;
  addRecordType: (t: Omit<RecordType, "id"> & { id?: string }) => string;
  addRecord: (typeId: string, name: string, stage: string, fields?: Record<string, string>) => string;
  moveRecord: (id: string, stage: string) => void;
  deleteRecord: (id: string) => void;
  addWorkflow: (w: Omit<Workflow, "id" | "code" | "status" | "autonomy" | "acceptRate" | "runs7d" | "connects"> & { connects?: string[] }) => string;
  updateWorkflowDef: (id: string, patch: Partial<Workflow>) => void;
  deleteWorkflow: (id: string) => void;
  /** Move one client (or the firm) to a step on a workflow's board. -1 = not started. */
  setCaseStep: (wfId: string, subjectId: string, step: number, note?: string) => void;
  clearCaseStep: (wfId: string, subjectId: string) => void;
  clearPlaybook: (wfId: string) => void;
  /** Hide the getting-started guide for this firm. */
  dismissGuide: () => void;
  reset: () => void;
}

export const useStore = create<Store>()(
  persist(
    (set, get) => ({
      ...seedState(),
      hydrated: false,

      resolve: (ids, action) =>
        set((s) => ({
          queue: s.queue.map((q) => (ids.includes(q.id) ? { ...q, status: "done", resolution: action } : q)),
          log: [
            ...s.queue.filter((q) => ids.includes(q.id)).map((q) => ({ id: uid("l"), title: q.title, action, at: now() })),
            ...s.log,
          ],
          runs: [
            ...s.queue.filter((q) => ids.includes(q.id)).map((q) => ({
              id: uid("run"), workflowId: q.workflowId, clientId: q.clientId, started: now(),
              outcome: (action.startsWith("Rejected") ? "Rejected" : action.includes("Edited") ? "Edited" : "Approved") as Run["outcome"],
              note: `${q.title} · ${action}`,
            })),
            ...s.runs,
          ],
        })),
      markWaiting: (id) => set((s) => ({ queue: s.queue.map((q) => (q.id === id ? { ...q, status: "waiting", waitingSince: now() } : q)) })),
      clientResponded: (id) => set((s) => ({ queue: s.queue.map((q) => (q.id === id ? { ...q, status: "pending", urgency: "today" } : q)) })),
      markSent: (id) => {
        const q = get().queue.find((x) => x.id === id);
        set((s) => ({ queue: s.queue.map((x) => (x.id === id ? { ...x, sentAt: now() } : x)) }));
        get().resolve([id], "Sent in Thumbtack");
        if (q) get().moveClient(q.clientId, "Intake");
      },
      editDraft: (id, draft) => set((s) => ({ queue: s.queue.map((q) => (q.id === id ? { ...q, draft } : q)) })),
      makeStandingRule: (id) => {
        const q = get().queue.find((x) => x.id === id);
        if (!q) return;
        const amount = Number((q.draft.match(/\$([\d,]+\.?\d*)/)?.[1] ?? "0").replace(/,/g, ""));
        set((s) => ({
          rules: [...s.rules, { id: uid("rule"), clientId: q.clientId, description: q.title, entry: q.draft.split("—")[0].trim(), amount, active: true, createdAt: now() }],
        }));
        get().resolve([id], "Approved · now a standing rule");
      },

      toggleRule: (id) => set((s) => ({ rules: s.rules.map((r) => (r.id === id ? { ...r, active: !r.active } : r)) })),
      deleteRule: (id) => set((s) => ({ rules: s.rules.filter((r) => r.id !== id) })),

      addClient: (c) => {
        const id = c.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + "-" + Math.random().toString(36).slice(2, 5);
        const client: FirmClient = {
          id, name: c.name, owner: c.owner, niche: c.niche, stage: c.stage, fee: c.fee, email: c.email,
          tier: c.fee >= 1000 ? "Advisory" : c.fee >= 500 ? "Growth" : c.fee > 0 ? "Essentials" : "—",
          closeStatus: c.stage === "Active" ? "Not started" : "—", openQuestions: 0, daysInStage: 0, effectiveRate: null,
          software: "QuickBooks", nextDeadline: c.stage === "Lead" ? { label: "Reply due", date: "Within 4 business hrs" } : { label: "Intake form", date: "Send today" },
          source: c.source, closeSteps: CLOSE_STEPS.map(() => false), closeDueBD: 5,
        };
        set((s) => ({ clients: [...s.clients, client] }));
        if (c.stage === "Lead") {
          set((s) => ({
            queue: [{
              id: uid("q"), kind: "Reply", workflowId: c.source === "Thumbtack" ? "thumbtack-lead" : "intake", clientId: id,
              title: `First reply to ${c.name}`, summary: `${c.niche} · new ${c.source} lead`, due: "Reply within 4 business hours",
              urgency: "now", confidence: 0.9,
              draft: `Hi ${c.owner.split(" ")[0] || "there"}, thanks for reaching out about bookkeeping for ${c.name}. I work fully online, so there are no meetings to schedule: you answer a short form and get a written quote within 1 business day. Quick question: are your books current, or have they fallen behind?`,
              facts: [{ label: "Source", value: c.source }, { label: "Industry", value: c.niche }], status: "pending",
            }, ...s.queue],
          }));
        }
        return id;
      },
      moveClient: (id, stage) =>
        set((s) => ({ clients: s.clients.map((c) => (c.id === id && c.stage !== stage ? { ...c, stage, daysInStage: 0, closeStatus: stage === "Active" && c.closeStatus === "—" ? "Not started" : c.closeStatus } : c)) })),
      toggleCloseStep: (id, step) =>
        set((s) => ({
          clients: s.clients.map((c) => {
            if (c.id !== id) return c;
            const closeSteps = c.closeSteps.map((v, i) => (i === step ? !v : v));
            const n = closeSteps.filter(Boolean).length;
            return { ...c, closeSteps, closeStatus: n === 8 ? "Closed" : n === 0 ? "Not started" : c.blocker && n < 2 ? "Blocked" : "In progress" };
          }),
        })),
      setCloseDue: (id, bd) => set((s) => ({ clients: s.clients.map((c) => (c.id === id ? { ...c, closeDueBD: bd } : c)) })),
      autoStagger: () =>
        set((s) => {
          const active = s.clients.filter((c) => c.stage === "Active" || c.stage === "Offboarding").sort((a, b) => b.fee - a.fee);
          const due: Record<string, number> = {};
          active.forEach((c, i) => (due[c.id] = [5, 10, 7][i % 3]));
          return { clients: s.clients.map((c) => (due[c.id] ? { ...c, closeDueBD: due[c.id] } : c)) };
        }),

      setEnabled: (wfId, v) => set((s) => ({ wf: { ...s.wf, [wfId]: { ...s.wf[wfId], enabled: v } } })),
      setAutonomy: (wfId, a) => set((s) => ({ wf: { ...s.wf, [wfId]: { ...s.wf[wfId], autonomy: a } } })),
      updateStep: (wfId, stepId, patch) =>
        set((s) => ({ wf: { ...s.wf, [wfId]: { ...s.wf[wfId], steps: s.wf[wfId].steps.map((st) => (st.id === stepId ? { ...st, ...patch } : st)) } } })),
      addStep: (wfId, kind, afterId) => {
        const id = uid(`${wfId}-s`);
        const labels: Record<StepKind, string> = { trigger: "New trigger", agent: "New agent step", tool: "New tool action", approval: "New approval gate", guardrail: "New guardrail", branch: "New branch / wait" };
        set((s) => {
          const w = s.wf[wfId];
          const idx = afterId ? w.steps.findIndex((x) => x.id === afterId) : w.steps.length - 1;
          const steps = [...w.steps];
          steps.splice(idx + 1, 0, { id, kind, label: labels[kind], detail: "Describe what this step does" });
          const after = w.positions[afterId ?? w.steps[w.steps.length - 1]?.id ?? ""];
          const positions = after ? { ...w.positions, [id]: { x: after.x + 40, y: after.y + 150 } } : w.positions;
          return { wf: { ...s.wf, [wfId]: { ...w, steps, positions } } };
        });
        return id;
      },
      deleteStep: (wfId, stepId) =>
        set((s) => {
          const w = s.wf[wfId];
          return { wf: { ...s.wf, [wfId]: { ...w, steps: w.steps.filter((x) => x.id !== stepId), extraEdges: w.extraEdges.filter((e) => e.source !== stepId && e.target !== stepId) } } };
        }),
      savePosition: (wfId, stepId, pos) => set((s) => ({ wf: { ...s.wf, [wfId]: { ...s.wf[wfId], positions: { ...s.wf[wfId].positions, [stepId]: pos } } } })),
      addEdge: (wfId, source, target) => set((s) => ({ wf: { ...s.wf, [wfId]: { ...s.wf[wfId], extraEdges: [...s.wf[wfId].extraEdges, { source, target }] } } })),
      resetLayout: (wfId) => set((s) => ({ wf: { ...s.wf, [wfId]: { ...s.wf[wfId], positions: {}, extraEdges: [] } } })),
      addRun: (r) => set((s) => ({ runs: [{ ...r, id: uid("run"), started: now() }, ...s.runs] })),
      startRun: (wfId, clientId) => {
        const w = get().defs.workflows.find((x) => x.id === wfId);
        const found = get().clients.find((x) => x.id === clientId);
        if (!w || (clientId && !found)) return;
        const c = found ?? { name: "Your firm" };
        const steps = get().wf[wfId].steps;
        const gate = steps.find((x) => x.kind === "approval");
        if (!gate) {
          // No approval gate: the workflow completes on its own and only logs the run.
          set((s) => ({ runs: [{ id: uid("run"), workflowId: wfId, clientId, started: now(), outcome: "Auto", note: `Ran automatically · all ${steps.length} steps completed, nothing to approve` }, ...s.runs] }));
          return;
        }
        set((s) => ({
          runs: [{ id: uid("run"), workflowId: wfId, clientId, started: now(), outcome: "Waiting", note: `Started manually · paused at "${gate.label}"` }, ...s.runs],
          queue: [{
            id: uid("q"), kind: wfId === "monthly-close" ? "Close sign-off" : "Run result", workflowId: wfId, clientId,
            title: `${w.name} — ${c.name}`, summary: `Manual run · ${steps.length} steps · paused at ${gate.label}`,
            due: "Started just now", urgency: "today", confidence: 0.9,
            draft: `The agent ran ${steps.filter((x) => x.kind !== "approval").map((x) => x.label.toLowerCase()).join(", ")} for ${c.name}. Ready for you: ${w.approve}.`,
            facts: [{ label: "Workflow", value: `${w.code} ${w.name}` }, { label: "Steps run", value: String(steps.length - 1) }],
            status: "pending",
          }, ...s.queue],
        }));
      },
      startAgentRun: (wfId, clientId, agent) => {
        const id = uid("run");
        set((s) => ({ runs: [{ id, workflowId: wfId, clientId, started: now(), outcome: "Running", note: `${agent.botName} is working on it`, agent }, ...s.runs] }));
        return id;
      },
      updateAgentRun: (runId, u) => {
        const r = get().runs.find((x) => x.id === runId);
        const agent = r?.agent;
        if (!r || !agent || agent.status === u.status && !u.report) return;
        const w = get().defs.workflows.find((x) => x.id === r.workflowId);
        // The subject is a client, another kind of record (a job, a repair order), or the business itself.
        const c = get().clients.find((x) => x.id === r.clientId) ?? (get().records ?? []).find((x) => x.id === r.clientId);
        const outcome: Run["outcome"] = u.status === "done" ? (w?.approve && get().wf[r.workflowId]?.steps.some((x) => x.kind === "approval") ? "Waiting" : "Auto") : u.status === "failed" ? "Failed" : u.status === "waiting" ? "Waiting" : "Running";
        const note = u.status === "done" ? (u.report?.summary || u.text?.slice(0, 240) || "Finished") : u.status === "failed" ? `${agent.botName} couldn't finish: ${(u.text || "no answer").slice(0, 200)}` : u.status === "waiting" ? `${agent.botName} is waiting for your approval${u.reason ? `: ${u.reason.slice(0, 160)}` : ""}` : r.note;
        const caseKey = r.clientId || "firm";
        set((s) => ({
          cases: u.report && s.cases?.[r.workflowId]?.[caseKey] ? { ...s.cases, [r.workflowId]: Object.fromEntries(Object.entries(s.cases[r.workflowId]).filter(([k]) => k !== caseKey)) } : s.cases,
          runs: s.runs.map((x) => (x.id === runId ? { ...x, outcome, note, report: u.report ?? x.report, agent: { ...agent, status: u.status } } : x)),
          // A finished run with something to approve lands in the review queue, as manual runs do.
          queue: u.status === "done" && outcome === "Waiting" && w ? [{
            id: uid("q"), kind: r.workflowId === "monthly-close" ? "Close sign-off" : "Run result", workflowId: r.workflowId, clientId: r.clientId,
            title: `${w.name} — ${c?.name ?? (get().defs.pack === "bookkeeping" ? "Your firm" : "The business")}`, summary: `${agent.botName} ran it · ${u.report?.steps.length ?? 0} steps reported`,
            due: "Just now", urgency: "today", confidence: 0.9,
            draft: [u.report?.summary ?? u.text ?? "", ...(u.report?.followups?.length ? ["", "For you:", ...u.report.followups.map((f) => `• ${f}`)] : [])].join("\n").trim(),
            facts: [{ label: "Bot", value: agent.botName }, { label: "Steps done", value: String(u.report?.steps.filter((x) => x.status === "done").length ?? 0) }],
            status: "pending",
          }, ...s.queue] : s.queue,
        }));
      },
      savePlaybook: (wfId, runId) => {
        const r = get().runs.find((x) => x.id === runId);
        if (!r?.report) return;
        const steps = r.report.steps.filter((x) => x.status === "done" || x.status === "needs_approval").map((x) => ({ step: x.step, did: x.did }));
        set((s) => ({ wf: { ...s.wf, [wfId]: { ...s.wf[wfId], playbook: { runId, savedAt: now(), steps } } } }));
      },
      addCategory: (name) => {
        const id = Math.max(0, ...get().defs.categories.map((c) => c.id)) + 1;
        set((s) => ({ defs: { ...s.defs, categories: [...s.defs.categories, { id, name: name.trim() }] } }));
        return id;
      },
      renameCategory: (id, name) => set((s) => ({ defs: { ...s.defs, categories: s.defs.categories.map((c) => (c.id === id ? { ...c, name: name.trim() } : c)) } })),
      addRecordType: (t) => {
        const base = (t.id ?? t.name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "record";
        let id = base; for (let n = 2; get().defs.recordTypes.some((x) => x.id === id) || id === "firm"; n++) id = `${base}-${n}`;
        set((s) => ({ defs: { ...s.defs, recordTypes: [...s.defs.recordTypes, { id, name: t.name.trim(), plural: t.plural.trim() || `${t.name.trim()}s`, stages: t.stages.filter(Boolean), fields: t.fields ?? [] }] } }));
        return id;
      },
      addRecord: (typeId, name, stage, fields = {}) => {
        const id = uid("rec");
        set((s) => ({ records: [...(s.records ?? []), { id, typeId, name: name.trim(), stage, fields, createdAt: now() }] }));
        return id;
      },
      moveRecord: (id, stage) => set((s) => ({ records: (s.records ?? []).map((r) => (r.id === id ? { ...r, stage } : r)) })),
      deleteRecord: (id) => set((s) => ({ records: (s.records ?? []).filter((r) => r.id !== id) })),
      addWorkflow: (w) => {
        const defs = get().defs;
        const slug = w.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "workflow";
        let id = `c-${slug}`; for (let n = 2; defs.workflows.some((x) => x.id === id); n++) id = `c-${slug}-${n}`;
        const inGroup = defs.workflows.filter((x) => x.group === w.group).length;
        const full: Workflow = { status: "draft", autonomy: "L1", acceptRate: null, runs7d: 0, connects: [], ...w, id, code: `${w.group}.${inGroup + 1}`, custom: true };
        set((s) => ({ defs: { ...s.defs, workflows: [...s.defs.workflows, full] }, wf: { ...s.wf, [id]: wfStateFor(full) } }));
        return id;
      },
      updateWorkflowDef: (id, patch) => set((s) => ({ defs: { ...s.defs, workflows: s.defs.workflows.map((w) => (w.id === id ? { ...w, ...patch, id } : w)) } })),
      deleteWorkflow: (id) => set((s) => {
        if (!s.defs.workflows.find((w) => w.id === id)?.custom) return {};
        const wf = { ...s.wf }; delete wf[id];
        return { defs: { ...s.defs, workflows: s.defs.workflows.filter((w) => w.id !== id) }, wf };
      }),
      setCaseStep: (wfId, subjectId, step, note) => set((s) => ({ cases: { ...s.cases, [wfId]: { ...(s.cases?.[wfId] ?? {}), [subjectId]: { step, at: now(), ...(note ? { note } : {}) } } } })),
      clearCaseStep: (wfId, subjectId) => set((s) => { const w = { ...(s.cases?.[wfId] ?? {}) }; delete w[subjectId]; return { cases: { ...s.cases, [wfId]: w } }; }),
      clearPlaybook: (wfId) => set((s) => { const w = { ...s.wf[wfId] }; delete w.playbook; return { wf: { ...s.wf, [wfId]: w } }; }),
      dismissGuide: () => set({ guide: { dismissed: true } }),
      reset: () => set({ ...seedState(get().firmId, true, get().defs?.pack) }),
    }),
    {
      name: "ledgerloop:none",
      version: 2,
      skipHydration: true,
      storage: createJSONStorage(() => remoteStorage),
      partialize: (s) => ({ firmId: s.firmId, defs: s.defs, records: s.records, queue: s.queue, clients: s.clients, wf: s.wf, runs: s.runs, rules: s.rules, log: s.log, cases: s.cases, guide: s.guide }),
      onRehydrateStorage: () => () => useStore.setState({ hydrated: true }),
    },
  ),
);

export const useClient = (id: string) => useStore((s) => s.clients.find((c) => c.id === id));
export const pendingCount = (q: QItem[]) => q.filter((x) => x.status === "pending").length;

/**
 * Open a firm: load its records from the server. A firm with nothing saved yet starts empty,
 * or with the sample practice if it was created with sample data.
 */
export async function switchFirm(firmId: string, sampleData = false, pack = "bookkeeping") {
  await flush();
  useStore.setState({ hydrated: false });
  // Point storage at the new firm before anything is saved, so one firm's records never land in another's.
  const key = firmStorageKey(firmId);
  useStore.persist.setOptions({ name: key });
  for (let attempt = 0; attempt < 6; attempt++) {
    await useStore.persist.rehydrate();
    const r = loadResult(key);
    if (r === "data") {
      // Records saved before definitions were per firm are a bookkeeping firm's: give them the pack.
      const st = useStore.getState();
      if (!st.defs?.workflows) useStore.setState({ defs: packFor("bookkeeping").defs(), records: st.records ?? [] });
      break;
    }
    if (r === "empty") { useStore.setState({ ...seedState(firmId, sampleData, pack) }); break; }
    // The read failed: keep what is on screen, save nothing, and try again shortly.
    if (useStore.persist.getOptions().name !== key) return; // switched to another firm meanwhile
    await new Promise((res) => setTimeout(res, 500 * (attempt + 1)));
  }
  if (useStore.persist.getOptions().name === key) useStore.setState({ hydrated: loadResult(key) !== "error" });
}
