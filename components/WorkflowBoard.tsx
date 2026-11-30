"use client";

// Any workflow's page, generated from its definition: who runs it and with what, its numbers,
// and a board with one column per step and a card per client (or one for the firm). Edit the
// workflow's steps on its canvas and this board changes with it.
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Loader2, Monitor, Pencil, Play, Sparkles } from "lucide-react";
import { Badge, Button, Card, Stat } from "@/components/ui";
import { useToast } from "@/components/ui/Toast";
import { useStore } from "@/lib/store";
import { useActiveFirm } from "@/lib/firm";
import { useWorkflowDef, useRecordTypes } from "@/lib/defs";
import { casesFor, columns, numbersFor, worksOn, FIRM_SUBJECT } from "@/lib/workflowModel";
import { botFor, runWithBot } from "@/lib/runWithBot";
import { ConnectorChips, missingConnectors, useConnectorStates } from "@/components/WorkflowTools";
import { kindMeta } from "@/components/flow/meta";
import { cn } from "@/lib/cn";
import { useAssistant } from "@/components/AssistantPanel";

const SOURCE: Record<string, string> = { you: "Moved by you", bot: "From the Bot's report", queue: "Waiting in your queue", checklist: "From the close checklist", default: "" };

/** Workflow-specific panels on top of the generated page. Everything else is generated. */
function SpecialPanel({ wfId }: { wfId: string }) {
  const clients = useStore((s) => s.clients);
  if (wfId !== "monthly-close") return null;
  const act = clients.filter((c) => c.stage === "Active" || c.stage === "Offboarding");
  if (!act.length) return null;
  return (
    <Card>
      <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-ink-faint">Close checklists</div>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {act.map((c) => {
          const done = c.closeSteps.filter(Boolean).length;
          return (
            <Link key={c.id} href={`/clients/${c.id}?tab=Monthly%20close`} className="rounded-lg border border-paper-line p-2.5 text-sm hover:border-brand">
              <div className="flex justify-between"><b className="truncate">{c.name}</b><span className="text-xs text-ink-soft">BD {c.closeDueBD}</span></div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-paper-sunk"><div className="h-full rounded-full bg-brand" style={{ width: `${(100 * done) / c.closeSteps.length}%` }} /></div>
              <div className="mt-1 text-xs text-ink-soft">{done}/{c.closeSteps.length} steps{c.blocker ? ` · ${c.blocker}` : ""}</div>
            </Link>
          );
        })}
      </div>
    </Card>
  );
}

export default function WorkflowBoard({ wfId }: { wfId: string }) {
  const wf = useWorkflowDef(wfId)!;
  const records = useStore((s) => s.records);
  const types = useRecordTypes();
  const st = useStore((s) => s.wf[wfId]);
  const clients = useStore((s) => s.clients);
  const queue = useStore((s) => s.queue);
  const runs = useStore((s) => s.runs);
  const overrides = useStore((s) => s.cases?.[wfId]);
  const { setCaseStep, setEnabled } = useStore.getState();
  const firm = useActiveFirm();
  const toast = useToast((s) => s.show);
  const states = useConnectorStates();
  const bot = botFor(wfId);
  const [botReady, setBotReady] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  useEffect(() => {
    if (!firm.id || !bot) return;
    fetch(`/api/assistant/${encodeURIComponent(firm.id)}`).then((r) => r.json()).then((s) => setBotReady(!!s.reachable)).catch(() => setBotReady(false));
  }, [firm.id, bot]);

  const cols = useMemo(() => columns(st.steps), [st.steps]);
  const cases = useMemo(() => casesFor({ wf, steps: st.steps, clients, queue, runs, overrides, records }), [wf, st.steps, clients, queue, runs, overrides, records]);
  const typeDef = types.find((t) => t.id === (wf.appliesTo?.type ?? "client"));
  const isClient = (wf.appliesTo?.type ?? "client") === "client";
  const n = numbersFor(cases, st.steps, queue, runs, wfId);
  const last = cols.length - 2; // index of the Done column
  // When the Assistant reports back, bring its card into view: later columns can be off to the right.
  const lastReport = runs.find((r) => r.workflowId === wfId && r.agent && r.agent.status !== "running");
  useEffect(() => {
    if (!lastReport) return;
    const el = document.querySelector(`[data-case="${CSS.escape(lastReport.clientId || FIRM_SUBJECT)}"]`);
    el?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
  }, [lastReport?.id, lastReport?.agent?.status]); // eslint-disable-line react-hooks/exhaustive-deps
  const runningFor = (clientId: string) => runs.find((r) => r.workflowId === wfId && r.clientId === clientId && r.agent?.status === "running");

  async function run(subjectId: string) {
    setBusy(subjectId);
    try {
      const r = await runWithBot(firm.id, wfId, subjectId === FIRM_SUBJECT ? "" : subjectId, missingConnectors(wfId, states).map((m) => m.name));
      toast(`${r.botName} is running it · the card moves when it reports back`);
    } catch (e) { toast((e as Error).message); } finally { setBusy(null); }
  }

  return (
    <div className="space-y-4 p-6">
      <Card className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <div className="min-w-[220px] flex-1">
          <div className="flex items-center gap-2 text-sm"><Sparkles size={15} className="text-brand" />{bot ? <span><b>{bot.botName}</b> runs it with {bot.custom ? <>the skill written for it, <i>{bot.skill}</i></> : <>its <code className="text-xs">{bot.skill}</code> skill</>}</span> : "No Bot"}</div>
          <p className="mt-1 text-xs text-ink-soft">Trigger: {wf.trigger} · You approve: {wf.approve}</p>
        </div>
        <ConnectorChips wfId={wfId} states={states} />
        <div className="flex gap-2">
          <Button size="sm" variant={st.enabled ? "secondary" : "primary"} onClick={() => { setEnabled(wfId, !st.enabled); toast(st.enabled ? "Paused" : "Turned on"); }}>{st.enabled ? "Pause" : "Turn on"}</Button>
          <Link href={`/workflows/${wfId}`} className="inline-flex h-8 items-center gap-1 rounded-lg border border-paper-line px-2.5 text-xs font-medium hover:bg-paper-sunk"><Pencil size={12} /> Edit steps & SOP</Link>
        </div>
      </Card>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label={`${worksOn(wf, typeDef?.plural)[0].toUpperCase()}${worksOn(wf, typeDef?.plural).slice(1)} in this workflow`} value={String(n.total)} />
        <Stat label="In progress" value={String(n.started)} hint={`${n.atApproval} at an approval step`} />
        <Stat label="Waiting on you" value={String(n.waitingOnYou)} hint="In the review queue" />
        <Stat label="Done this cycle" value={String(n.done)} hint={n.lastRun ? `Last run ${n.lastRun.started}` : "No runs yet"} />
      </div>

      <SpecialPanel wfId={wfId} />

      {cols.length > 5 && <p className="text-xs text-ink-soft">{cols.length} columns, one per step: scroll sideways to see them all →</p>}
      <div className="overflow-x-auto pb-2">
        <div className="flex min-w-max gap-3" role="list" aria-label={`${wf.name} board`}>
          {cols.map((col) => {
            const here = cases.filter((c) => (col.kind === "start" ? c.step < 0 : col.kind === "done" ? c.step >= last : c.step === col.index));
            const meta = col.kind !== "start" && col.kind !== "done" ? kindMeta[col.kind] : null;
            return (
              <div key={col.id} role="listitem" data-column={col.label} className="w-64 shrink-0 rounded-xl border border-paper-line bg-paper-sunk/40">
                <div className="flex items-center gap-1.5 border-b border-paper-line px-3 py-2 text-xs font-semibold">
                  {meta && <span className={`rounded p-0.5 ${meta.chip}`}><meta.icon size={11} /></span>}
                  <span className="flex-1 truncate" title={col.label}>{col.label}</span>
                  <span className="rounded-full bg-paper-card px-1.5 text-ink-soft">{here.length}</span>
                </div>
                <div className="min-h-[80px] space-y-2 p-2">
                  {here.map((c) => {
                    const runningNow = runningFor(c.subjectId === FIRM_SUBJECT ? "" : c.subjectId);
                    return (
                      <div key={c.subjectId} data-case={c.subjectId} className="rounded-lg border border-paper-line bg-paper-card p-2.5 text-sm shadow-sm">
                        <div className="flex items-start gap-1">
                          {c.subjectId === FIRM_SUBJECT ? <b className="flex-1">Your firm</b> : isClient ? <Link href={`/clients/${c.subjectId}`} className="flex-1 font-medium hover:text-brand">{c.name}</Link> : <Link href={`/records/${wf.appliesTo?.type}`} className="flex-1 font-medium hover:text-brand">{c.name}</Link>}
                          {runningNow && <Loader2 size={13} className="mt-0.5 animate-spin text-brand" aria-label="Bot working" />}
                        </div>
                        {c.source !== "default" && <div className="mt-0.5 text-[11px] text-ink-faint">{SOURCE[c.source]}</div>}
                        {c.note && <p className="mt-1 line-clamp-2 text-xs text-ink-soft">{c.note}</p>}
                        <div className="mt-2 flex items-center gap-1">
                          <button type="button" aria-label={`Move ${c.name} back`} disabled={c.step < 0} onClick={() => setCaseStep(wfId, c.subjectId, Math.max(-1, Math.min(c.step, last) - 1))} className="rounded border border-paper-line p-0.5 disabled:opacity-30"><ChevronLeft size={13} /></button>
                          <button type="button" aria-label={`Move ${c.name} forward`} disabled={c.step >= last} onClick={() => setCaseStep(wfId, c.subjectId, Math.min(last, c.step + 1))} className="rounded border border-paper-line p-0.5 disabled:opacity-30"><ChevronRight size={13} /></button>
                          {runningNow && <button type="button" onClick={() => useAssistant.getState().openWatching()} className="ml-auto inline-flex items-center gap-1 rounded-md border border-brand px-2 py-0.5 text-[11px] font-medium text-brand" aria-label={`Watch the Assistant work on ${c.name}`}><Monitor size={11} /> Watch</button>}
                          {botReady && bot && c.step < last && !runningNow && (
                            <button type="button" disabled={!!busy || !!runningNow} onClick={() => run(c.subjectId)} className={cn("ml-auto inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium", "bg-brand text-white hover:bg-brand-deep disabled:opacity-50")}>
                              {busy === c.subjectId ? <Loader2 size={11} className="animate-spin" /> : <Play size={11} />} Run with {bot.botName}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                  {here.length === 0 && <p className="px-1 py-3 text-center text-[11px] text-ink-faint">—</p>}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      {cases.length === 0 && <Badge>No {worksOn(wf, typeDef?.plural)} are at {wf.appliesTo?.stages.length ? `“${wf.appliesTo.stages.join("”, “")}”` : "a stage this workflow applies to"} yet.{!isClient && typeDef ? <> <Link href={`/records/${typeDef.id}`} className="underline">Add {typeDef.plural.toLowerCase()}</Link></> : null}</Badge>}
    </div>
  );
}
