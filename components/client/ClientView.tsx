"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AlertCircle, Mail, FileText, Bot, Play } from "lucide-react";
import { Frame, PageHeader } from "@/components/shell";
import { Badge, Button, Card, SectionTitle, Tabs, Stat, Meter, Empty } from "@/components/ui";
import { useToast } from "@/components/ui/Toast";
import ClientSidebar from "@/components/ClientSidebar";
import { useStore, CLOSE_STEPS } from "@/lib/store";
import { useWorkflows, getWorkflowDef as getWorkflow } from "@/lib/defs";
import { casesFor, fitStages } from "@/lib/workflowModel";
import { stages, type Stage } from "@/data/firm";
import { money, cn } from "@/lib/cn";

const TABS = ["Overview", "Monthly close", "Documents", "Messages"] as const;

const docs = [
  { name: "Prior-year tax return (2025)", ok: true },
  { name: "Bank statements — Jan–Oct", ok: true },
  { name: "Credit card statements — Jan–Oct", ok: true },
  { name: "Processor payout statements — Oct", ok: false },
  { name: "Loan schedule", ok: true },
  { name: "Payroll reports", ok: true },
  { name: "W-9s for contractors", ok: false },
];

export default function ClientView({ id }: { id: string }) {
  const c = useStore((s) => s.clients.find((x) => x.id === id));
  const hydrated = useStore((s) => s.hydrated);
  const runs = useStore((s) => s.runs);
  const queue = useStore((s) => s.queue);
  const rules = useStore((s) => s.rules);
  const { toggleCloseStep, setCloseDue, moveClient, startRun } = useStore.getState();
  const toast = useToast((s) => s.show);
  const workflows = useWorkflows();
  const allWf = useStore((s) => s.wf);
  const allQueue = useStore((s) => s.queue);
  const allRuns = useStore((s) => s.runs);
  const allCases = useStore((s) => s.cases);
  const allClients = useStore((s) => s.clients);
  const [tab, setTab] = useState<(typeof TABS)[number]>("Overview");
  useEffect(() => { const t = new URLSearchParams(window.location.search).get("tab"); if ((TABS as readonly string[]).includes(t ?? "")) setTab(t as (typeof TABS)[number]); }, []);

  if (!c) {
    return <Frame sidebar={<ClientSidebar />}><Empty title={hydrated ? "Client not found" : "Loading…"} body={hydrated ? "It may have been removed or the demo data was reset." : ""} /></Frame>;
  }

  const done = c.closeSteps.filter(Boolean).length;
  const clientRuns = runs.filter((r) => r.clientId === c.id).slice(0, 8);
  const pending = queue.filter((q) => q.clientId === c.id && q.status === "pending");
  const waiting = queue.filter((q) => q.clientId === c.id && q.status === "waiting");
  const clientRules = rules.filter((r) => r.clientId === c.id && r.active);
  const isActive = c.stage === "Active" || c.stage === "Offboarding";
  // Generated: every workflow that applies to this client's stage, and the step the client is at.
  const myWorkflows = workflows.filter((w) => (w.appliesTo?.type ?? "client") === "client" && (fitStages(w) as string[]).includes(c.stage)).map((w) => {
    const steps = allWf[w.id]?.steps ?? [];
    const work = steps.filter((x) => x.kind !== "trigger");
    const cs = casesFor({ wf: w, steps, clients: allClients, queue: allQueue, runs: allRuns, overrides: allCases?.[w.id] }).find((x) => x.subjectId === c.id);
    const step = cs?.step ?? -1;
    return { w, step, total: work.length, label: work[step]?.label ?? "" };
  });

  const right = (
    <div className="space-y-5 p-4">
      <div>
        <SectionTitle>Profile</SectionTitle>
        <dl className="space-y-1.5 text-sm">
          {[["Owner", c.owner], ["Industry", c.niche], ["Software", c.software], ["Tier", c.tier], ["Source", c.source], ["Contact", c.email || "Email only (async)"]].map(([k, v]) => (
            <div key={k} className="flex justify-between gap-2"><dt className="text-ink-soft">{k}</dt><dd className="truncate text-right font-medium">{v}</dd></div>
          ))}
        </dl>
      </div>
      <div>
        <SectionTitle>Stage</SectionTitle>
        <select aria-label="Client stage" className="input" value={c.stage} onChange={(e) => { moveClient(c.id, e.target.value as Stage); toast(`Moved to ${e.target.value}`); }}>
          {stages.map((s) => <option key={s}>{s}</option>)}
        </select>
      </div>
      <div>
        <SectionTitle>Waiting on you ({pending.length})</SectionTitle>
        {pending.length === 0 ? <p className="text-xs text-ink-faint">Nothing right now.</p> : pending.map((q) => (
          <Link key={q.id} href={`/?item=${q.id}`} className="mb-1.5 block rounded-lg border border-paper-line p-2.5 text-sm hover:border-brand">
            <div className="font-medium">{q.title}</div><div className="text-xs text-ink-soft">{q.due}</div>
          </Link>
        ))}
      </div>
      {waiting.length > 0 && (
        <div>
          <SectionTitle>Waiting on client ({waiting.length})</SectionTitle>
          {waiting.map((q) => (
            <Link key={q.id} href={`/?item=${q.id}`} className="mb-1.5 block rounded-lg border border-violet/30 bg-violet-soft p-2.5 text-sm">
              <div className="font-medium">{q.title}</div><div className="text-xs text-violet">Since {q.waitingSince}</div>
            </Link>
          ))}
        </div>
      )}
      <div>
        <SectionTitle>Agent activity</SectionTitle>
        {clientRuns.length === 0 ? <p className="text-xs text-ink-faint">No recent runs.</p> : clientRuns.map((r) => (
          <div key={r.id} className="mb-2 flex gap-2 text-xs"><Bot size={13} className="mt-0.5 shrink-0 text-brand" /><div><div className="font-medium">{getWorkflow(r.workflowId)?.name}</div><div className="text-ink-soft">{r.note} · {r.started}</div></div></div>
        ))}
      </div>
    </div>
  );

  return (
    <Frame sidebar={<ClientSidebar activeId={c.id} />} right={right}
      header={
        <>
          <PageHeader title={c.name} subtitle={<span className="flex items-center gap-2"><Badge tone={c.stage === "Active" ? "brand" : "sky"}>{c.stage}</Badge>{c.fee ? `${money(c.fee)}/month` : "No fee yet"}</span>}
            actions={<Button size="sm" onClick={() => toast("Draft started in the inbox workflow")}><Mail size={13} /> Draft email</Button>} />
          <Tabs tabs={TABS} value={tab} onChange={setTab} />
        </>
      }>
      {tab === "Overview" && (
        <div className="space-y-5 p-6">
          {c.blocker && isActive && done < 8 && (
            <div className="flex items-center gap-2 rounded-lg border border-rose/30 bg-rose-soft p-3 text-sm text-rose"><AlertCircle size={16} /> Blocked: {c.blocker}</div>
          )}
          <div className="grid grid-cols-4 gap-3">
            <Stat label="November close" value={isActive ? `${done} / 8` : "—"} hint={isActive ? `Due business day ${c.closeDueBD}` : c.stage} />
            <Stat label="Waiting on you" value={String(pending.length)} hint={`${waiting.length} waiting on client`} />
            <Stat label="Effective rate" value={c.effectiveRate ? `${money(c.effectiveRate)}/hr` : "—"} hint="Target $60/hr" />
            <Stat label="Standing rules" value={String(clientRules.length)} hint="Auto-posted entries" />
          </div>
          <Card>
            <SectionTitle>Workflows for this client</SectionTitle>
            <div className="grid grid-cols-2 gap-2">
              {myWorkflows.map(({ w, step, total, label }) => (
                <div key={w.id} className="flex items-center gap-2 rounded-lg border border-paper-line p-2.5 text-sm">
                  <Link href={`/categories/${w.group}?w=${w.id}`} className="min-w-0 flex-1 hover:text-brand">
                    <span className="flex items-center gap-2"><span className="text-xs text-ink-faint">{w.code}</span><span className="truncate">{w.name}</span></span>
                    <span className="mt-0.5 block text-[11px] text-ink-faint">{step < 0 ? "Not started" : step >= total ? "Done" : `Step ${step + 1} of ${total}: ${label}`}</span>
                  </Link>
                  <button type="button" aria-label={`Run ${w.name} for ${c.name}`} onClick={() => { startRun(w.id, c.id); toast(`${w.name} started · result in your queue`); }}
                    className="flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs text-brand hover:bg-brand-soft"><Play size={11} /> Run</button>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}
      {tab === "Monthly close" && (
        <div className="max-w-2xl space-y-4 p-6">
          {!isActive ? <Card className="text-sm text-ink-soft">Monthly close starts once this client is Active.</Card> : (
            <>
              <Card>
                <div className="mb-3 flex items-center justify-between gap-4">
                  <SectionTitle>November 2026 close</SectionTitle>
                  <label className="flex items-center gap-2 text-xs text-ink-soft">
                    Due
                    <select aria-label="Close due date" className="h-7 rounded-md border border-paper-line bg-paper px-2 text-xs" value={c.closeDueBD}
                      onChange={(e) => { setCloseDue(c.id, Number(e.target.value)); toast(`Close due moved to business day ${e.target.value}`); }}>
                      {[5, 7, 10].map((d) => <option key={d} value={d}>Business day {d}</option>)}
                    </select>
                  </label>
                </div>
                <Meter value={(done / 8) * 100} tone={done === 8 ? "brand" : "amber"} />
                <ol className="mt-4 space-y-1">
                  {CLOSE_STEPS.map((s, i) => (
                    <li key={s}>
                      <label className={cn("flex cursor-pointer items-center gap-3 rounded-lg px-2 py-1.5 text-sm hover:bg-paper", c.closeSteps[i] ? "text-ink" : "text-ink-soft")}>
                        <input type="checkbox" className="h-4 w-4 accent-[#1f6f5c]" checked={c.closeSteps[i]} onChange={() => toggleCloseStep(c.id, i)} aria-label={s} />
                        <span className={cn(c.closeSteps[i] && "line-through decoration-ink-faint/50")}>{s}</span>
                        {s === "Adjusting entries" && clientRules.length > 0 && <Badge tone="brand">{clientRules.length} standing rule{clientRules.length > 1 ? "s" : ""} auto-posted</Badge>}
                      </label>
                    </li>
                  ))}
                </ol>
                {done === 8 && <div className="mt-3 rounded-lg bg-brand-soft p-2.5 text-sm text-brand-deep">Closed and delivered. Period locked.</div>}
              </Card>
            </>
          )}
        </div>
      )}
      {tab === "Documents" && (
        <div className="max-w-2xl p-6">
          <Card className="divide-y divide-paper-line p-0">
            <div className="px-4 py-3 text-xs text-ink-soft">Shared folder: <b>Drive / Clients / {c.name}</b> · shared only with {c.owner}</div>
            {docs.map((d) => (
              <div key={d.name} className="flex items-center gap-3 px-4 py-3 text-sm">
                <FileText size={15} className="text-ink-faint" />
                <span className="flex-1">{d.name}</span>
                {d.ok ? <Badge tone="brand">Received</Badge> : <Badge tone="amber">Requested · reminder sent</Badge>}
              </div>
            ))}
          </Card>
        </div>
      )}
      {tab === "Messages" && (
        <div className="max-w-2xl space-y-3 p-6">
          {[
            { from: "You (agent draft, approved)", when: "Nov 25", body: "Hi! 4 quick questions this week — a one-line answer for each is perfect…" },
            { from: c.owner, when: "Nov 25", body: "1) Fuel for the crew truck 2) Client refund 3) Personal, sorry! 4) New ladder." },
            { from: "Agent", when: "Nov 25", body: "Applied answers: 3 categorized, 1 moved to owner's draw. Question list cleared." },
          ].map((m, i) => (
            <Card key={i} className={cn(m.from === c.owner ? "ml-10" : "mr-10")}>
              <div className="flex justify-between text-xs text-ink-soft"><span className="font-medium text-ink">{m.from}</span><span>{m.when}</span></div>
              <div className="mt-1 text-sm">{m.body}</div>
            </Card>
          ))}
          <p className="text-xs text-ink-faint">All client communication is email-based. No calls.</p>
        </div>
      )}
    </Frame>
  );
}
