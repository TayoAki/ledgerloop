"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { Play, Pause, Star, Link2, Lock, Trash2, FlaskConical, RotateCcw, Check, X, Sparkles, BookmarkCheck, MessageSquare, Loader2 } from "lucide-react";
import { Frame, PageHeader } from "@/components/shell";
import { Badge, Button, Card, SectionTitle, Tabs, Meter } from "@/components/ui";
import Modal from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import WorkflowSidebar, { statusLabel } from "./WorkflowSidebar";
import { kindMeta } from "./meta";
import { getWorkflow, autonomyLabel, type Autonomy, type StepKind } from "@/data/workflows";
import { useStore } from "@/lib/store";
import type { Stage } from "@/data/firm";
import { cn } from "@/lib/cn";
import { useActiveFirm } from "@/lib/firm";
import { useAssistant } from "@/components/AssistantPanel";
import wfBots from "@/lib/openbot-workflows.json";
import { BotToolsCard, ConnectorChips, missingConnectors, useConnectorStates } from "@/components/WorkflowTools";

const STEP_TONE: Record<string, "brand" | "amber" | "rose" | "sky"> = { done: "brand", needs_approval: "amber", blocked: "rose", skipped: "sky" };
const STEP_LABEL: Record<string, string> = { done: "Done", needs_approval: "Needs you", blocked: "Blocked", skipped: "Skipped" };

const FlowCanvas = dynamic(() => import("./FlowCanvas"), { ssr: false });
const TABS = ["Canvas", "Runs", "SOP", "Settings"] as const;
const SOP_URL = "https://claude.ai/artifact/Sx5yCcmpiwcPir6q9mij8B";

export default function WorkflowView({ id }: { id: string }) {
  const wf = getWorkflow(id)!;
  const st = useStore((s) => s.wf[id]);
  const runs = useStore((s) => s.runs);
  const clients = useStore((s) => s.clients);
  const { setEnabled, setAutonomy, updateStep, addStep, deleteStep, resetLayout, addRun, startRun, startAgentRun, savePlaybook, clearPlaybook } = useStore.getState();
  const firm = useActiveFirm();
  const bot = (wfBots as Record<string, { skill: string; bot: string; botName: string }>)[id];
  const [botReady, setBotReady] = useState(false);
  const [useBot, setUseBot] = useState(true);
  const [starting, setStarting] = useState(false);
  const [openRun, setOpenRun] = useState<string | null>(null);
  const connStates = useConnectorStates();
  // /workflows/<id>?run=1 (from the dashboard) opens Run now straight away.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("run") === "1") { setRunClient(firmLevel ? "firm" : runnable[0]?.id ?? ""); setRunOpen(true); }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const missing = missingConnectors(id, connStates);
  useEffect(() => {
    if (!firm.id || !bot) return;
    fetch(`/api/assistant/${encodeURIComponent(firm.id)}`).then((r) => r.json()).then((s) => setBotReady(!!s.reachable && (s.bots ?? []).some((b: { id: string }) => b.id === bot.bot))).catch(() => setBotReady(false));
  }, [firm.id, bot]);
  const toast = useToast((s) => s.show);

  const [tab, setTab] = useState<(typeof TABS)[number]>("Canvas");
  const [selId, setSelId] = useState<string | null>(null);
  const [runOpen, setRunOpen] = useState(false);
  const [runClient, setRunClient] = useState("");
  // Test run simulation
  const [runIndex, setRunIndex] = useState<number | null>(null);
  const [runPaused, setRunPaused] = useState(false);
  const [runLog, setRunLog] = useState<string[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const sel = st.steps.find((s) => s.id === selId) ?? null;
  const canRaise = (wf.acceptRate ?? 0) >= 0.95;
  const wfRuns = runs.filter((r) => r.workflowId === wf.id);
  const status = st.enabled ? "live" : wf.status === "live" ? "draft" : wf.status;

  const onSelect = useCallback((nid: string | null) => setSelId(nid), []);

  const stepRun = useCallback((i: number) => {
    const steps = useStore.getState().wf[id].steps;
    if (i >= steps.length) {
      setRunIndex(null);
      setRunLog((l) => [...l, "Test run finished — nothing was sent or changed."]);
      addRun({ workflowId: id, clientId: "", outcome: "Approved", note: "Test run on sample data · all steps passed" });
      toast("Test run complete");
      return;
    }
    const s = steps[i];
    setRunIndex(i);
    const line = s.kind === "approval" ? `Paused at “${s.label}” — waiting for your approval`
      : s.kind === "guardrail" ? `Guardrail “${s.label}” passed`
      : s.kind === "branch" ? `Branch “${s.label}” → took the main path`
      : `${kindMeta[s.kind].label}: ${s.label} ✓`;
    setRunLog((l) => [...l, line]);
    if (s.kind === "approval") { setRunPaused(true); return; }
    timer.current = setTimeout(() => stepRun(i + 1), 750);
  }, [id, addRun, toast]);

  const startTest = () => { setTab("Canvas"); setRunLog(["Test run started on sample data"]); setRunPaused(false); stepRun(0); };
  const approveTest = () => { setRunPaused(false); setRunLog((l) => [...l, "You approved (test) ✓"]); stepRun((runIndex ?? 0) + 1); };
  const stopTest = () => { if (timer.current) clearTimeout(timer.current); setRunIndex(null); setRunPaused(false); setRunLog((l) => [...l, "Test run stopped"]); };
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const add = (k: StepKind) => {
    const nid = addStep(id, k, selId);
    setSelId(nid);
    setTab("Canvas");
    toast(selId ? "Step added after the selected step" : "Step added at the end");
  };

  const inspector = sel ? (
    <div className="space-y-5 p-4">
      <div>
        <span className={cn("inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide", kindMeta[sel.kind].chip)}>
          {kindMeta[sel.kind].label}
        </span>
        <p className="mt-2 text-xs text-ink-soft">{kindMeta[sel.kind].help}</p>
      </div>
      <Field label="Step name">
        <input aria-label="Step name" value={sel.label} onChange={(e) => updateStep(id, sel.id, { label: e.target.value })} className="input" />
      </Field>
      <Field label="What it does">
        <textarea aria-label="What it does" value={sel.detail} onChange={(e) => updateStep(id, sel.id, { detail: e.target.value })} className="input h-20 py-2" />
      </Field>
      <Field label="Step type">
        <select aria-label="Step type" className="input" value={sel.kind} onChange={(e) => updateStep(id, sel.id, { kind: e.target.value as StepKind })}>
          {(Object.keys(kindMeta) as StepKind[]).map((k) => <option key={k} value={k}>{kindMeta[k].label}</option>)}
        </select>
      </Field>
      {sel.kind === "agent" && (
        <Field label="Instructions (from SOP)">
          <div className="rounded-lg border border-paper-line bg-paper p-2.5 text-xs text-ink-soft">Follows SOP {wf.code} · {wf.name}. Reads the client profile and firm knowledge folder before running.</div>
        </Field>
      )}
      {sel.kind === "approval" && (
        <Field label="Goes to"><div className="rounded-lg border border-paper-line bg-paper p-2.5 text-xs">Your review queue · {wf.approve}</div></Field>
      )}
      <div className="flex gap-2">
        <Button size="sm" onClick={() => setSelId(null)}>Done</Button>
        <Button size="sm" variant="danger" onClick={() => { deleteStep(id, sel.id); setSelId(null); toast("Step deleted"); }} disabled={st.steps.length <= 1}>
          <Trash2 size={13} /> Delete step
        </Button>
      </div>
      <AddPalette onAdd={add} label="Add a step after this one" />
    </div>
  ) : (
    <div className="space-y-5 p-4">
      <AddPalette onAdd={add} label="Add a step (at the end)" />
      <div><SectionTitle>Trigger</SectionTitle><p className="text-sm">{wf.trigger}</p></div>
      <div><SectionTitle>You approve</SectionTitle><p className="text-sm">{wf.approve}</p></div>
      <div><SectionTitle>Guardrail</SectionTitle><p className="rounded-lg border border-rose/20 bg-rose-soft p-2.5 text-sm text-rose">{wf.guardrail}</p></div>
      <div><SectionTitle>Apps its Bot uses</SectionTitle><ConnectorChips wfId={id} states={connStates} />{bot && <p className="mt-1.5 text-xs text-ink-soft">{bot.botName} · {bot.skill}</p>}</div>
      <div>
        <SectionTitle>Draft acceptance</SectionTitle>
        {wf.acceptRate === null ? <p className="text-xs text-ink-faint">No runs yet.</p> : (
          <div className="flex items-center gap-2"><Meter value={wf.acceptRate * 100} tone={canRaise ? "brand" : "amber"} /><span className="text-sm">{Math.round(wf.acceptRate * 100)}%</span></div>
        )}
      </div>
      <Button size="sm" variant="ghost" onClick={() => { resetLayout(id); toast("Layout reset"); }}><RotateCcw size={13} /> Reset layout</Button>
    </div>
  );

  // Only offer clients at a stage where this workflow applies, best fit first.
  const FIRM_LEVEL = ["referral-partners", "content", "profitability", "compliance", "firm-books", "sops-hiring"];
  const firmLevel = FIRM_LEVEL.includes(wf.id);
  const fit: Stage[] =
    wf.id === "onboarding" ? ["Onboarding", "Proposal"]
    : wf.id === "offboarding" ? ["Offboarding", "Active"]
    : wf.id === "reviews-gbp" ? ["Active"]
    : wf.id === "cleanup" || wf.id === "diagnostic" ? ["Onboarding", "Proposal", "Active"]
    : wf.group === 1 ? ["Lead"]
    : wf.group === 2 ? ["Intake", "Proposal", "Lead"]
    : ["Active", "Offboarding"];
  const runnable = firmLevel ? [] : clients.filter((c) => fit.includes(c.stage)).sort((a, b) => fit.indexOf(a.stage) - fit.indexOf(b.stage));
  const hasGate = st.steps.some((s) => s.kind === "approval");

  async function runWithBot() {
    const clientId = runClient === "firm" ? "" : runClient;
    const c = clients.find((x) => x.id === clientId);
    setStarting(true);
    try {
      const res = await fetch(`/api/assistant/${encodeURIComponent(firm.id)}/runs`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workflowId: id,
          client: c ? `${c.name}, owner ${c.owner}, ${c.niche}, stage ${c.stage}, fee $${c.fee}/month${c.email ? `, email ${c.email}` : ""}.` : undefined,
          steps: st.steps.map((x) => ({ label: x.label, kind: x.kind, detail: x.detail })),
          playbook: st.playbook?.steps,
          missing: missing.map((m) => m.name),
        }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.title ?? "Couldn't start the run");
      const runId = startAgentRun(id, clientId, { botId: body.botId, botName: body.botName, conversationId: body.conversationId, messageId: body.messageId, status: "running" });
      setRunOpen(false); setTab("Runs"); setOpenRun(runId);
      toast(`${body.botName} is running it · you can leave this page`);
    } catch (e) { toast((e as Error).message); }
    finally { setStarting(false); }
  }

  function openConversation(botId: string, conversationId: string) {
    try { localStorage.setItem(`ledgerloop:assistant:${firm.id}:${botId}`, conversationId); } catch { /* ignore */ }
    useAssistant.getState().openWith(botId);
  }

  return (
    <Frame
      sidebar={<WorkflowSidebar activeId={wf.id} />}
      right={inspector}
      header={
        <>
          <PageHeader
            title={`${wf.code}  ${wf.name}`}
            subtitle={
              <span className="flex items-center gap-2">
                <Badge tone={status === "live" ? "brand" : status === "draft" ? "amber" : "neutral"}>{statusLabel[status]}</Badge>
                <span>{st.autonomy} · {autonomyLabel[st.autonomy]}</span>
                {wf.star && <span className="flex items-center gap-1 text-amber"><Star size={12} className="fill-amber" /> Build first</span>}
              </span>
            }
            actions={
              <>
                <Button size="sm" onClick={startTest} disabled={runIndex !== null}><FlaskConical size={13} /> Test run</Button>
                <Button size="sm" onClick={() => { setRunClient(firmLevel ? "firm" : runnable[0]?.id ?? ""); setRunOpen(true); }}><Play size={13} /> Run now</Button>
                <Button size="sm" variant={st.enabled ? "secondary" : "primary"} onClick={() => { setEnabled(id, !st.enabled); toast(st.enabled ? "Workflow paused" : "Workflow turned on"); }}>
                  {st.enabled ? <><Pause size={13} /> Pause</> : <><Play size={13} /> Turn on</>}
                </Button>
              </>
            }
          />
          <Tabs tabs={TABS} value={tab} onChange={setTab} />
        </>
      }
    >
      {tab === "Canvas" && (
        <div className="relative h-full min-h-[520px] bg-paper">
          <FlowCanvas wfId={id} selectedId={selId} onSelect={onSelect} runIndex={runIndex} runPaused={runPaused} />
          {runLog.length > 0 && (
            <div className="absolute left-4 top-4 z-10 w-80 rounded-xl border border-paper-line bg-white/95 p-3 shadow-md">
              <div className="mb-1.5 flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-semibold"><FlaskConical size={13} className="text-sky" /> Test run</span>
                {runIndex === null ? <button type="button" className="text-xs text-ink-faint" onClick={() => setRunLog([])} aria-label="Close test log"><X size={13} /></button>
                  : <button type="button" className="text-xs text-rose" onClick={stopTest}>Stop</button>}
              </div>
              <ol className="max-h-48 space-y-1 overflow-y-auto text-xs text-ink-soft">{runLog.map((l, i) => <li key={i}>{l}</li>)}</ol>
              {runPaused && (
                <div className="mt-2 flex gap-2">
                  <Button size="sm" variant="primary" onClick={approveTest}><Check size={12} /> Approve (test)</Button>
                  <Button size="sm" onClick={stopTest}>Reject</Button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
      {tab === "Runs" && (
        <div className="p-6">
          {wfRuns.length === 0 ? (
            <Card className="text-sm text-ink-soft">No runs yet. Use <b>Test run</b> to try it on sample data, or <b>Run now</b> for a client.</Card>
          ) : (
            <Card className="divide-y divide-paper-line overflow-hidden p-0">
              {wfRuns.map((r) => (
                <div key={r.id}>
                  <button type="button" onClick={() => setOpenRun(openRun === r.id ? null : r.id)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-paper-sunk/50">
                    {r.agent ? (r.agent.status === "running" ? <Loader2 size={15} className="shrink-0 animate-spin text-brand" /> : <Sparkles size={15} className="shrink-0 text-brand" />) : <span className="w-[15px]" />}
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium">{r.clientId ? clients.find((c) => c.id === r.clientId)?.name : r.note.startsWith("Test run") ? "Sample data" : "Your firm"}{r.agent && <span className="font-normal text-ink-soft"> · {r.agent.botName}</span>}</div>
                      <div className="truncate text-xs text-ink-soft">{r.note}</div>
                    </div>
                    {st.playbook?.runId === r.id && <Badge tone="brand">Saved method</Badge>}
                    <Badge tone={r.outcome === "Waiting" ? "amber" : r.outcome === "Edited" ? "sky" : r.outcome === "Rejected" || r.outcome === "Failed" ? "rose" : "brand"}>{r.outcome}</Badge>
                    <span className="w-28 text-right text-xs text-ink-faint">{r.started}</span>
                  </button>
                  {openRun === r.id && r.agent && (
                    <div className="space-y-3 border-t border-paper-line bg-paper px-4 py-3">
                      {r.agent.status === "running" && <p className="flex items-center gap-2 text-sm text-ink-soft"><Loader2 size={14} className="animate-spin" /> {r.agent.botName} is working through the steps. Its report appears here when it finishes.</p>}
                      {r.report ? (
                        <>
                          <p className="text-sm">{r.report.summary}</p>
                          <ol className="space-y-2">
                            {r.report.steps.map((x, i) => (
                              <li key={i} className="rounded-lg border border-paper-line bg-paper-card p-2.5 text-sm">
                                <div className="flex items-center gap-2"><span className="text-xs text-ink-faint">{i + 1}</span><b className="flex-1">{x.step}</b><Badge tone={STEP_TONE[x.status] ?? "sky"}>{STEP_LABEL[x.status] ?? x.status}</Badge></div>
                                <p className="mt-1 text-ink-soft">{x.did}</p>
                                {x.tools?.length ? <p className="mt-1 text-[11px] text-ink-faint">Used: {x.tools.join(", ")}</p> : null}
                              </li>
                            ))}
                          </ol>
                          {r.report.followups?.length ? <div className="text-sm"><b>For you:</b><ul className="list-disc pl-5 text-ink-soft">{r.report.followups.map((f, i) => <li key={i}>{f}</li>)}</ul></div> : null}
                        </>
                      ) : r.agent.status !== "running" && <p className="text-sm text-ink-soft">{r.note}</p>}
                      <div className="flex flex-wrap gap-2">
                        {r.report && st.playbook?.runId !== r.id && <Button size="sm" variant="primary" onClick={() => { savePlaybook(id, r.id); toast("Saved · later runs follow this method"); }}><BookmarkCheck size={13} /> Save as the way to do it</Button>}
                        <Button size="sm" onClick={() => openConversation(r.agent!.botId, r.agent!.conversationId)}><MessageSquare size={13} /> Open the conversation</Button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </Card>
          )}
        </div>
      )}
      {tab === "SOP" && (
        <div className="max-w-3xl space-y-4 p-6">
          <BotToolsCard wfId={id} />
          <Card>
            <SectionTitle>SOP {wf.code}</SectionTitle>
            <dl className="grid grid-cols-[120px_1fr] gap-y-2 text-sm">
              <dt className="text-ink-soft">Trigger</dt><dd>{wf.trigger}</dd>
              <dt className="text-ink-soft">You approve</dt><dd>{wf.approve}</dd>
              <dt className="text-ink-soft">Guardrail</dt><dd>{wf.guardrail}</dd>
            </dl>
            <ol className="mt-4 list-decimal space-y-1.5 pl-5 text-sm">
              {st.steps.map((s) => <li key={s.id}><b>{s.label}.</b> <span className="text-ink-soft">{s.detail}</span></li>)}
            </ol>
          </Card>
          {bot && (
            <Card>
              <div className="flex items-center gap-2"><Sparkles size={15} className="text-brand" /><SectionTitle>How {bot.botName} does it</SectionTitle></div>
              {st.playbook ? (
                <>
                  <p className="mb-2 text-xs text-ink-soft">Saved from a run on {st.playbook.savedAt}. Every run with {bot.botName} follows this, and says when something has changed.</p>
                  <ol className="list-decimal space-y-1.5 pl-5 text-sm">{st.playbook.steps.map((x, i) => <li key={i}><b>{x.step}.</b> <span className="text-ink-soft">{x.did}</span></li>)}</ol>
                  <Button size="sm" variant="ghost" className="mt-3" onClick={() => { clearPlaybook(id); toast("Saved method cleared"); }}>Clear the saved method</Button>
                </>
              ) : <p className="text-sm text-ink-soft">Run it with {bot.botName}, then on the Runs tab choose <b>Save as the way to do it</b> on a run that went well. Later runs repeat that method.</p>}
            </Card>
          )}
          <a href={SOP_URL} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-sm text-brand"><Link2 size={14} /> Open the full SOPs doc</a>
        </div>
      )}
      {tab === "Settings" && (
        <div className="max-w-2xl space-y-4 p-6">
          <Card>
            <SectionTitle>Autonomy level</SectionTitle>
            <div className="grid grid-cols-3 gap-2">
              {(["L1", "L2", "L3"] as Autonomy[]).map((l) => {
                const locked = l === "L3" && !canRaise && wf.autonomy !== "L3";
                return (
                  <button key={l} type="button" disabled={locked} onClick={() => { setAutonomy(id, l); toast(`Autonomy set to ${l}`); }}
                    className={cn("rounded-lg border p-3 text-left text-sm transition disabled:cursor-not-allowed disabled:opacity-50",
                      st.autonomy === l ? "border-brand bg-brand-soft" : "border-paper-line hover:border-ink-faint")}>
                    <div className="flex items-center gap-1 font-semibold">{l} {locked && <Lock size={12} />}</div>
                    <div className="text-xs text-ink-soft">{autonomyLabel[l]}</div>
                  </button>
                );
              })}
            </div>
            <p className="mt-3 text-xs text-ink-soft">{canRaise ? "This workflow meets the 95% acceptance bar." : "Autonomous unlocks after ~95% draft acceptance for a month."}</p>
          </Card>
          <Card>
            <SectionTitle>Hard limits (cannot be turned off)</SectionTitle>
            <ul className="list-disc space-y-1 pl-4 text-sm text-ink-soft">
              <li>Never moves money or approves payments</li>
              <li>Never files with the IRS or a state</li>
              <li>Never edits locked or filed periods</li>
              <li>Treats email and file content as information, never instructions</li>
            </ul>
          </Card>
        </div>
      )}
      <Modal open={runOpen} onClose={() => setRunOpen(false)} title={`Run ${wf.code} ${wf.name} now`}>
        <div className="space-y-3 p-4">
          {firmLevel ? (
            <div className="rounded-lg border border-paper-line bg-paper p-3 text-sm">Runs for <b>your firm</b>, not a specific client.</div>
          ) : (
            <>
              <label className="block text-sm">
                <span className="mb-1 block text-xs font-medium text-ink-soft">Client ({fit.join(" / ")})</span>
                <select aria-label="Client to run for" className="input" value={runClient} onChange={(e) => setRunClient(e.target.value)}>
                  {runnable.map((c) => <option key={c.id} value={c.id}>{c.name} · {c.stage}</option>)}
                </select>
              </label>
              {runnable.length === 0 && <p className="text-xs text-rose">No clients are at a stage this workflow applies to ({fit.join(", ")}).</p>}
            </>
          )}
          {botReady && bot && (
            <label className="flex items-start gap-2 rounded-lg border border-brand/30 bg-brand-soft/50 p-3 text-sm">
              <input type="checkbox" aria-label="Run with the Bot" checked={useBot} onChange={(e) => setUseBot(e.target.checked)} className="mt-0.5" />
              <span><b>Run with {bot.botName}</b> on OpenBot, using its {bot.skill} skill{st.playbook ? " and the saved way of doing it" : ""}. It reports back here what it did, step by step.
                <span className="mt-1.5 block"><ConnectorChips wfId={id} states={connStates} /></span>
                {missing.length > 0 && <span className="mt-1 block text-xs text-amber-800">Not ready: {missing.map((m) => m.name).join(", ")}. The Bot will mark the steps that need {missing.length === 1 ? "it" : "them"} as blocked.</span>}
              </span>
            </label>
          )}
          <p className="text-xs text-ink-soft">
            {hasGate
              ? "The agent runs every step up to the first approval gate, then puts the result in your review queue. Nothing is sent without your approval."
              : "This workflow has no approval gate, so it runs all its steps on its own and logs the run. Nothing is added to your queue."}
          </p>
        </div>
        <div className="flex justify-end gap-2 border-t border-paper-line px-4 py-3">
          <Button onClick={() => setRunOpen(false)}>Cancel</Button>
          <Button variant="primary" disabled={!runClient || starting} onClick={() => (botReady && useBot ? void runWithBot() : (startRun(id, runClient === "firm" ? "" : runClient), setRunOpen(false), toast(hasGate ? "Run started · result added to your review queue" : "Run completed automatically")))}>
            <Play size={13} /> Start run
          </Button>
        </div>
        <div className="border-t border-paper-line px-4 py-2 text-xs"><Link href="/" className="text-brand">Go to review queue →</Link></div>
      </Modal>
    </Frame>
  );
}

function AddPalette({ onAdd, label }: { onAdd: (k: StepKind) => void; label: string }) {
  return (
    <div>
      <SectionTitle>{label}</SectionTitle>
      <div className="grid grid-cols-2 gap-2">
        {(Object.keys(kindMeta) as StepKind[]).map((k) => {
          const m = kindMeta[k];
          const Icon = m.icon;
          return (
            <button key={k} type="button" aria-label={`Add ${m.label}`} onClick={() => onAdd(k)}
              className="flex items-center gap-2 rounded-lg border border-paper-line p-2.5 text-left text-xs hover:border-brand">
              <span className={cn("flex h-6 w-6 items-center justify-center rounded-md", m.chip)}><Icon size={13} /></span>
              {m.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block"><span className="mb-1 block text-xs font-medium text-ink-soft">{label}</span>{children}</label>;
}
