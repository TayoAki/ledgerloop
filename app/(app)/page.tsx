"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Check, X, ShieldAlert, Clock, Bot, ArrowUpRight, Copy, ExternalLink, Send, Hourglass, Repeat, Undo2 } from "lucide-react";
import { Frame, SidebarHeader, PageHeader } from "@/components/shell";
import { Badge, Button, Card, SectionTitle, Tabs, Empty, Stat } from "@/components/ui";
import { useToast } from "@/components/ui/Toast";
import { useStore, type QItem } from "@/lib/store";
import { getWorkflowDef as getWorkflow, useCategories, getDefs, useDefs } from "@/lib/defs";
import GettingStarted from "@/components/GettingStarted";
import { cn, money } from "@/lib/cn";

const TABS = ["Review queue", "Agent activity", "Deadlines"] as const;
const groupOf = (wfId: string) => getDefs().workflows.find((w) => w.id === wfId)?.group ?? 0;

type Filter = "all" | "now" | "today" | "soon" | "waiting" | `g${number}`;
const urgencyTone = { now: "rose", today: "amber", soon: "neutral" } as const;
const urgencyLabel = { now: "Now", today: "Today", soon: "This week" };
const BULK_MIN = 0.9;

/** Items that must never be bulk-approved: they need a human action outside the app. */
const needsHands = (q: QItem) => q.kind === "Fraud flag" || q.workflowId === "thumbtack-lead";

export default function Page() {
  return <Suspense><HomePage /></Suspense>;
}

function HomePage() {
  const groups = useCategories();
  const defs = useDefs();
  const bk = defs.pack === "bookkeeping";
  const records = useStore((s) => s.records ?? []);
  const wfOn = useStore((s) => Object.values(s.wf).filter((w) => w.enabled).length);
  const queue = useStore((s) => s.queue);
  const clients = useStore((s) => s.clients);
  const runs = useStore((s) => s.runs);
  const log = useStore((s) => s.log);
  const rules = useStore((s) => s.rules);
  const { resolve, markWaiting, clientResponded, markSent, editDraft, makeStandingRule } = useStore.getState();
  const toast = useToast((s) => s.show);
  const params = useSearchParams();

  const [filter, setFilter] = useState<Filter>("all");
  const [tab, setTab] = useState<(typeof TABS)[number]>("Review queue");
  const [selected, setSelected] = useState<string | null>(null);
  const [checked, setChecked] = useState<string[]>([]);
  const [editing, setEditing] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  const pending = useMemo(() => queue.filter((q) => q.status === "pending"), [queue]);
  const waiting = useMemo(() => queue.filter((q) => q.status === "waiting"), [queue]);
  const visible = useMemo(
    () => (filter === "waiting" ? waiting
      : filter.startsWith("g") ? pending.filter((i) => groupOf(i.workflowId) === Number(filter.slice(1)))
      : pending.filter((i) => filter === "all" || i.urgency === filter)),
    [filter, pending, waiting],
  );

  useEffect(() => {
    const id = params.get("item");
    if (id) {
      const it = queue.find((q) => q.id === id);
      if (it) { setSelected(id); setFilter(it.status === "waiting" ? "waiting" : "all"); setTab("Review queue"); }
    }
  }, [params, queue]);

  useEffect(() => {
    if (!selected || !visible.find((v) => v.id === selected)) setSelected(visible[0]?.id ?? null);
    setChecked((c) => {
      const next = c.filter((id) => visible.some((v) => v.id === id));
      return next.length === c.length ? c : next;
    });
  }, [visible, selected]);

  const current = queue.find((i) => i.id === selected && i.status !== "done") ?? null;
  // A client, or another kind of record (a job, a unit); none means the business itself.
  const client = (id: string) => clients.find((c) => c.id === id) ?? (records.find((r) => r.id === id) as unknown as { name: string } | undefined);
  const nobody = bk ? "Your firm" : "The business";
  const done = log.length;

  const act = (ids: string[], action: string) => {
    resolve(ids, action);
    setEditing(false);
    toast(ids.length > 1 ? `${ids.length} items ${action.toLowerCase()}` : action);
  };

  const bulkEligible = visible.filter((q) => !needsHands(q) && q.status === "pending" && q.confidence >= BULK_MIN);
  const checkable = visible.filter((q) => !needsHands(q) && q.status === "pending");
  const allChecked = checkable.length > 0 && checkable.every((q) => checked.includes(q.id));
  const count = (f: Filter) => (f === "waiting" ? waiting.length : f.startsWith("g") ? pending.filter((i) => groupOf(i.workflowId) === Number(f.slice(1))).length : pending.filter((i) => f === "all" || i.urgency === f).length);

  const active = clients.filter((c) => c.stage === "Active");
  const mrr = active.reduce((s, c) => s + c.fee, 0);
  const bd5 = clients.filter((c) => (c.stage === "Active" || c.stage === "Offboarding") && c.closeDueBD === 5);
  const bd5Closed = bd5.filter((c) => c.closeSteps.every(Boolean)).length;
  const accepted = runs.filter((r) => r.outcome === "Approved" || r.outcome === "Auto").length;
  const reviewed = runs.filter((r) => ["Approved", "Edited", "Rejected", "Auto"].includes(r.outcome)).length;

  const copyDraft = async (q: QItem) => {
    try { await navigator.clipboard.writeText(q.draft); } catch { /* clipboard may be blocked; selection fallback below */ }
    setCopied(q.id);
    toast("Reply copied — paste it in Thumbtack, then mark as sent");
  };

  const sidebar = (
    <>
      <SidebarHeader title="Review queue" subtitle="Everything agents are waiting on you for" />
      <div className="space-y-0.5 p-2">
        {(["all", "now", "today", "soon"] as Filter[]).map((f) => (
          <FilterBtn key={f} active={filter === f} onClick={() => setFilter(f)} label={f === "all" ? "All items" : urgencyLabel[f as "now"]} n={count(f)} />
        ))}
        <div className="my-1 border-t border-paper-line" />
        <FilterBtn active={filter === "waiting"} onClick={() => setFilter("waiting")} label={bk ? "Waiting on client" : "Waiting on someone"} n={count("waiting")} icon={<Hourglass size={13} />} />
        <div className="my-1 border-t border-paper-line" />
        <div className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wider text-ink-faint">By category</div>
        {groups.map((g) => <FilterBtn key={g.id} active={filter === `g${g.id}`} onClick={() => setFilter(`g${g.id}`)} label={`${g.id}. ${g.name}`} n={count(`g${g.id}`)} />)}
      </div>
      {bk && <div className="border-t border-paper-line p-4">
        <SectionTitle>By client</SectionTitle>
        <div className="space-y-2">
          {Array.from(new Set(pending.map((i) => i.clientId))).map((cid) => {
            const c = client(cid);
            if (!c) return null;
            return (
              <Link key={cid} href={`/clients/${cid}`} className="flex items-center gap-2.5 rounded-lg p-1 hover:bg-paper-sunk">
                <Avatar name={c.name} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm">{c.name}</span>
                  <span className="block text-xs text-ink-faint">{pending.filter((i) => i.clientId === cid).length} waiting on you</span>
                </span>
              </Link>
            );
          })}
        </div>
      </div>}
      <div className="mt-auto border-t border-paper-line p-4 text-xs text-ink-soft">
        <div className="flex items-center gap-1.5 font-medium text-ink"><Clock size={13} /> Daily review block</div>
        <div className="mt-1">Bulk-approve the high-confidence items first, then work through the rest. Items marked <b>Now</b> have a hard deadline.</div>
      </div>
    </>
  );

  const isThumbtack = current?.workflowId === "thumbtack-lead";
  const isJournal = current?.kind === "Journal entry";

  const right = current ? (
    <div className="flex h-full flex-col">
      <div className="border-b border-paper-line p-4">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={current.kind === "Fraud flag" ? "rose" : "sky"}>{current.kind}</Badge>
          {current.status === "waiting" ? <Badge tone="violet">Waiting on client</Badge> : <Badge tone={urgencyTone[current.urgency]}>{urgencyLabel[current.urgency]}</Badge>}
        </div>
        <h2 className="mt-2 text-base font-semibold leading-snug">{current.title}</h2>
        <div className="mt-1 text-xs text-ink-soft">{current.status === "waiting" ? `Waiting since ${current.waitingSince}` : current.due}</div>
      </div>
      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        {current.kind === "Fraud flag" && (
          <div className="flex gap-2 rounded-lg border border-rose/30 bg-rose-soft p-3 text-xs text-rose">
            <ShieldAlert size={16} className="shrink-0" />
            Agents never act on payment or bank-detail requests. Confirm by phone using a known number.
          </div>
        )}
        {isThumbtack && current.status === "pending" && (
          <ol className="space-y-1 rounded-lg border border-sky/20 bg-sky-soft p-3 text-xs text-sky">
            <li><b>1.</b> Copy the reply · <b>2.</b> Paste it in the Thumbtack app · <b>3.</b> Mark as sent</li>
            <li className="text-sky/80">Replying inside Thumbtack keeps the lead refund-eligible.</li>
          </ol>
        )}
        <div>
          <SectionTitle action={current.status === "pending" && !editing && <button type="button" onClick={() => setEditing(true)} className="text-xs text-brand">Edit</button>}>
            {current.status === "waiting" ? "Last message sent" : "Agent draft"}
          </SectionTitle>
          {editing ? (
            <textarea aria-label="Edit draft" className="h-44 w-full rounded-lg border border-paper-line bg-paper p-3 text-sm outline-none focus:border-brand"
              value={current.draft} onChange={(e) => editDraft(current.id, e.target.value)} />
          ) : (
            <div className="whitespace-pre-wrap rounded-lg bg-paper p-3 text-sm leading-relaxed">{current.draft}</div>
          )}
        </div>
        <div>
          <SectionTitle>Details</SectionTitle>
          <dl className="divide-y divide-paper-line rounded-lg border border-paper-line text-sm">
            {current.facts.map((f) => (
              <div key={f.label} className="flex justify-between gap-3 px-3 py-2"><dt className="text-ink-soft">{f.label}</dt><dd className="text-right font-medium">{f.value}</dd></div>
            ))}
            {current.status === "pending" && (
              <div className="flex justify-between gap-3 px-3 py-2"><dt className="text-ink-soft">Agent confidence</dt><dd className="font-medium">{Math.round(current.confidence * 100)}%</dd></div>
            )}
          </dl>
        </div>
        {isJournal && (
          <div className="rounded-lg border border-paper-line p-3 text-xs text-ink-soft">
            <div className="flex items-center gap-1.5 font-medium text-ink"><Repeat size={13} /> Recurring entry?</div>
            Make it a standing rule and it posts automatically each month. It still shows in the close package so you can review it.
          </div>
        )}
        <Link href={`/workflows/${current.workflowId}`} className="flex items-center gap-1 text-xs text-brand">
          From workflow {getWorkflow(current.workflowId)?.code} · {getWorkflow(current.workflowId)?.name} <ArrowUpRight size={12} />
        </Link>
      </div>
      <div className="space-y-2 border-t border-paper-line p-4">
        {current.status === "waiting" ? (
          <div className="flex gap-2">
            <Button variant="primary" className="flex-1" onClick={() => { clientResponded(current.id); setFilter("all"); toast("Moved back to your queue"); }}><Undo2 size={15} /> Client responded</Button>
            <Button onClick={() => toast("Reminder sent to client")}>Nudge again</Button>
          </div>
        ) : isThumbtack ? (
          <>
            <div className="flex gap-2">
              <Button variant={copied === current.id ? "secondary" : "primary"} className="flex-1" onClick={() => copyDraft(current)}><Copy size={15} /> {copied === current.id ? "Copied" : "Copy reply"}</Button>
              <a href="https://www.thumbtack.com/pro" target="_blank" rel="noreferrer" className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-paper-line px-3 text-sm hover:bg-paper-sunk"><ExternalLink size={14} /> Thumbtack</a>
            </div>
            <div className="flex gap-2">
              <Button variant={copied === current.id ? "primary" : "secondary"} className="flex-1" onClick={() => { markSent(current.id); setCopied(null); toast("Marked as sent · follow-ups scheduled"); }}><Send size={14} /> Mark as sent</Button>
              <Button variant="danger" onClick={() => act([current.id], "Rejected")} aria-label="Reject"><X size={15} /></Button>
            </div>
          </>
        ) : (
          <>
            <div className="flex gap-2">
              <Button variant="primary" className="flex-1" onClick={() => act([current.id], current.kind === "Fraud flag" ? "Sent to owner" : editing ? "Edited & approved" : "Approved")}>
                <Check size={15} /> {current.kind === "Fraud flag" ? "Send to owner" : editing ? "Save & approve" : "Approve"}
              </Button>
              <Button variant="danger" onClick={() => act([current.id], "Rejected")} aria-label="Reject"><X size={15} /></Button>
            </div>
            <div className="flex gap-2">
              {isJournal && <Button className="flex-1" onClick={() => { makeStandingRule(current.id); toast("Approved · standing rule created"); }}><Repeat size={14} /> Approve + make standing rule</Button>}
              {current.kind !== "Fraud flag" && <Button variant="ghost" className="flex-1" onClick={() => { markWaiting(current.id); toast("Moved to Waiting on client"); }}><Hourglass size={14} /> Waiting on client</Button>}
            </div>
          </>
        )}
      </div>
    </div>
  ) : (
    <Empty title={filter === "waiting" ? "Nothing waiting on clients" : "Nothing selected"} body="Pick an item to see the agent's draft." />
  );

  return (
    <Frame sidebar={sidebar} right={right} rightWidth="w-96"
      header={
        <>
          <PageHeader
            title={bk ? "Good morning" : defs.product}
            subtitle={`${pending.length} items need you · ${pending.filter((i) => i.urgency === "now").length} with a hard deadline · ${waiting.length} waiting on clients`}
          />
          <Tabs tabs={TABS} value={tab} onChange={setTab} />
        </>
      }
    >
      {tab === "Review queue" && (
        <div className="space-y-4 p-6">
          <GettingStarted />
          {bk ? (
          <div className="grid grid-cols-4 gap-3">
              <Stat label="Monthly recurring" value={money(mrr)} hint={`${active.length} active clients`} />
              <Stat label="Waiting on you" value={String(pending.length)} hint={`${done} cleared so far`} />
              <Stat label="Closes due BD 5" value={`${bd5Closed} of ${bd5.length}`} hint={`${clients.filter((c) => c.closeDueBD !== 5 && c.stage === "Active").length} more staggered to BD 7–10`} />
              <Stat label="Draft acceptance" value={reviewed ? `${Math.round((accepted / reviewed) * 100)}%` : "—"} hint={`${rules.filter((r) => r.active).length} standing rules auto-post`} />
            </div>
          ) : (
          <div className="grid grid-cols-4 gap-3">
              <Stat label="Waiting on you" value={String(pending.length)} hint={`${done} cleared so far`} />
              <Stat label="Workflows on" value={String(wfOn)} hint={`${defs.workflows.length} defined`} />
              <Stat label={defs.recordTypes[0]?.plural ?? "Records"} value={String(records.length)} hint={`${defs.recordTypes.length} kinds of record`} />
              <Stat label="Assistant runs" value={String(runs.filter((r) => r.agent).length)} hint="Each reports back to its workflow" />
            </div>
          )}

          {filter !== "waiting" && (
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-paper-line bg-paper-card px-3 py-2">
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" aria-label="Select all" className="accent-[#1f6f5c]" checked={allChecked} disabled={!checkable.length}
                  onChange={() => setChecked(allChecked ? [] : checkable.map((q) => q.id))} />
                {checked.length ? `${checked.length} selected` : "Select"}
              </label>
              <Button size="sm" variant="primary" disabled={!checked.length} onClick={() => { act(checked, "Approved"); setChecked([]); }}>
                <Check size={13} /> Approve selected
              </Button>
              <Button size="sm" disabled={!bulkEligible.length} onClick={() => act(bulkEligible.map((q) => q.id), "Approved")}>
                Approve all ≥{Math.round(BULK_MIN * 100)}% confidence ({bulkEligible.length})
              </Button>
              {bk && <span className="ml-auto text-xs text-ink-faint">Fraud flags and Thumbtack replies are never bulk-approved</span>}
            </div>
          )}

          {visible.length === 0 ? (
            <Card><Empty title={filter === "waiting" ? "Nothing waiting on clients" : "Queue clear"} body={filter === "waiting" ? "Items you're waiting on a client for show up here." : "Nice. Agents will add new items as work comes in."} /></Card>
          ) : (
            <div className="space-y-2">
              {visible.map((i) => {
                const c = client(i.clientId);
                const canCheck = !needsHands(i) && i.status === "pending";
                return (
                  <Card key={i.id} onClick={() => { setSelected(i.id); setEditing(false); }} active={selected === i.id} className="flex items-center gap-3 py-3">
                    <input type="checkbox" aria-label={`Select ${i.title}`} className="accent-[#1f6f5c]" disabled={!canCheck} checked={checked.includes(i.id)}
                      onClick={(e) => e.stopPropagation()}
                      onChange={() => setChecked((cs) => (cs.includes(i.id) ? cs.filter((x) => x !== i.id) : [...cs, i.id]))} />
                    <div className={cn("h-10 w-1 rounded-full", i.status === "waiting" ? "bg-violet" : i.urgency === "now" ? "bg-rose" : i.urgency === "today" ? "bg-amber" : "bg-paper-line")} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-medium">{i.title}</span>
                        <Badge tone={i.kind === "Fraud flag" ? "rose" : "neutral"}>{i.kind}</Badge>
                      </div>
                      <div className="mt-0.5 truncate text-xs text-ink-soft">{c?.name ?? nobody} · {i.summary}</div>
                    </div>
                    <div className="shrink-0 text-right text-xs">
                      {i.status === "waiting" ? (
                        <><div className="text-violet">Waiting since {i.waitingSince}</div><div className="mt-0.5 text-ink-faint">{i.due}</div></>
                      ) : (
                        <><div className={cn(i.urgency === "now" ? "font-medium text-rose" : "text-ink-soft")}>{i.due}</div><div className="mt-0.5 text-ink-faint">{Math.round(i.confidence * 100)}% confidence</div></>
                      )}
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
          {log.length > 0 && (
            <div>
              <SectionTitle>Cleared</SectionTitle>
              <div className="space-y-1 text-sm text-ink-soft">
                {log.slice(0, 8).map((d) => (
                  <div key={d.id} className="flex items-center gap-2"><Check size={14} className="text-brand" /> {d.title} <span className="text-ink-faint">· {d.action} · {d.at}</span></div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
      {tab === "Agent activity" && (
        <div className="p-6">
          <Card className="divide-y divide-paper-line p-0">
            {runs.slice(0, 40).map((r) => {
              const w = getWorkflow(r.workflowId);
              return (
                <div key={r.id} className="flex items-center gap-3 px-4 py-3">
                  <Bot size={16} className="text-brand" />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm"><span className="font-medium">{w?.name}</span> · {client(r.clientId)?.name ?? nobody}</div>
                    <div className="truncate text-xs text-ink-soft">{r.note}</div>
                  </div>
                  <Badge tone={r.outcome === "Waiting" ? "amber" : r.outcome === "Rejected" ? "rose" : r.outcome === "Edited" ? "sky" : "brand"}>{r.outcome}</Badge>
                  <span className="w-28 text-right text-xs text-ink-faint">{r.started}</span>
                </div>
              );
            })}
          </Card>
        </div>
      )}
      {tab === "Deadlines" && (
        <div className="p-6">
          <Card className="divide-y divide-paper-line p-0">
            {clients.map((c) => (
              <Link key={c.id} href={`/clients/${c.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-paper">
                <span className="w-40 text-sm font-medium">{c.stage === "Active" ? `Close due BD ${c.closeDueBD}` : c.nextDeadline.date}</span>
                <span className="flex-1 text-sm">{c.stage === "Active" ? "November close" : c.nextDeadline.label}</span>
                <span className="text-sm text-ink-soft">{c.name}</span>
              </Link>
            ))}
          </Card>
        </div>
      )}
    </Frame>
  );
}

function FilterBtn({ active, onClick, label, n, icon }: { active: boolean; onClick: () => void; label: string; n: number; icon?: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick}
      className={cn("flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm", active ? "bg-brand-soft font-medium text-brand-deep" : "text-ink-soft hover:bg-paper-sunk")}>
      <span className="flex items-center gap-1.5">{icon}{label}</span>
      <span className="text-xs">{n}</span>
    </button>
  );
}

function Avatar({ name }: { name: string }) {
  return (
    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-paper-sunk text-[11px] font-semibold text-ink-soft">
      {name.split(" ").map((w) => w[0]).slice(0, 2).join("")}
    </span>
  );
}
