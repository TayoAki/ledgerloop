"use client";

import Link from "next/link";
import { useState } from "react";
import { AlertCircle, ChevronLeft, ChevronRight, GripVertical } from "lucide-react";
import { Frame, PageHeader } from "@/components/shell";
import { Badge, Card, Stat, Tabs, Meter, SectionTitle } from "@/components/ui";
import { useToast } from "@/components/ui/Toast";
import ClientSidebar from "@/components/ClientSidebar";
import { stages, firmStats, type Stage } from "@/data/firm";
import { useStore } from "@/lib/store";
import { money, cn } from "@/lib/cn";

const TABS = ["Pipeline", "Profitability"] as const;

export default function ClientsPage() {
  const [tab, setTab] = useState<(typeof TABS)[number]>("Pipeline");
  const clients = useStore((s) => s.clients);
  const moveClient = useStore((s) => s.moveClient);
  const toast = useToast((s) => s.show);
  const [dragId, setDragId] = useState<string | null>(null);
  const [over, setOver] = useState<Stage | null>(null);

  const active = clients.filter((c) => c.stage === "Active");
  const mrr = active.reduce((s, c) => s + c.fee, 0);
  const pipelineValue = clients.filter((c) => ["Proposal", "Onboarding"].includes(c.stage)).reduce((s, c) => s + c.fee, 0);
  const move = (id: string, stage: Stage) => {
    const c = clients.find((x) => x.id === id);
    if (!c || c.stage === stage) return;
    moveClient(id, stage);
    toast(`${c.name} → ${stage}`);
  };

  const right = (
    <div className="space-y-4 p-4">
      <SectionTitle>Firm at a glance</SectionTitle>
      <Stat label="Monthly recurring revenue" value={money(mrr)} hint={`${active.length} active clients`} />
      <Stat label="Pipeline (proposal + onboarding)" value={money(pipelineValue)} hint="per month if all convert" />
      <div className="rounded-xl border border-paper-line p-4">
        <div className="text-xs text-ink-soft">Capacity used</div>
        <div className="mb-2 mt-1 text-2xl font-semibold">{Math.min(100, Math.round(active.length * 7 + 13))}%</div>
        <Meter value={Math.min(100, active.length * 7 + 13)} />
        <div className="mt-1 text-xs text-ink-faint">Pause new sales above 85%</div>
      </div>
      <Stat label="Thumbtack cost per booked client" value={money(firmStats.thumbtackCostPerClient)} hint="Last 90 days" />
    </div>
  );

  return (
    <Frame sidebar={<ClientSidebar />} right={right}
      header={<><PageHeader title="Client pipeline" subtitle="Drag cards between stages, or use the arrows" /><Tabs tabs={TABS} value={tab} onChange={setTab} /></>}>
      {tab === "Pipeline" ? (
        <div className="flex h-full gap-3 overflow-x-auto p-6">
          {stages.map((s, si) => {
            const items = clients.filter((c) => c.stage === s);
            return (
              <div key={s}
                data-stage={s}
                onDragOver={(e) => { e.preventDefault(); setOver(s); }}
                onDragLeave={() => setOver((o) => (o === s ? null : o))}
                onDrop={(e) => { e.preventDefault(); const id = e.dataTransfer.getData("text/plain") || dragId; if (id) move(id, s); setDragId(null); setOver(null); }}
                className={cn("flex w-60 shrink-0 flex-col rounded-xl p-2 transition", over === s ? "bg-brand-soft ring-2 ring-brand/30" : "bg-paper-sunk/70")}>
                <div className="flex items-center justify-between px-2 py-1.5">
                  <span className="text-xs font-semibold uppercase tracking-wider text-ink-soft">{s}</span>
                  <span className="text-xs text-ink-faint">{items.length}</span>
                </div>
                <div className="min-h-[80px] space-y-2">
                  {items.map((c) => (
                    <div key={c.id} draggable data-client={c.id}
                      onDragStart={(e) => { e.dataTransfer.setData("text/plain", c.id); e.dataTransfer.effectAllowed = "move"; setDragId(c.id); }}
                      onDragEnd={() => { setDragId(null); setOver(null); }}
                      className={cn("group", dragId === c.id && "opacity-40")}>
                      <Card className="cursor-grab p-3 hover:border-brand active:cursor-grabbing">
                        <div className="flex items-start gap-1">
                          <GripVertical size={14} className="mt-0.5 shrink-0 text-ink-faint" />
                          <Link href={`/clients/${c.id}`} className="min-w-0 flex-1 text-sm font-medium leading-snug hover:text-brand">{c.name}</Link>
                        </div>
                        <div className="mt-0.5 pl-5 text-xs text-ink-soft">{c.niche} · {c.source}</div>
                        <div className="mt-2 flex items-center justify-between pl-5 text-xs">
                          <span className="font-medium">{c.fee ? `${money(c.fee)}/mo` : "—"}</span>
                          <span className="text-ink-faint">{c.daysInStage}d in stage</span>
                        </div>
                        {c.blocker && c.stage !== "Lead" && (
                          <div className="mt-2 flex items-center gap-1 rounded-md bg-rose-soft px-2 py-1 text-[11px] text-rose"><AlertCircle size={11} /> {c.blocker}</div>
                        )}
                        <div className="mt-2 flex items-center justify-between pl-5">
                          <span className="text-[11px] text-ink-faint">{c.stage === "Active" ? `Close due BD ${c.closeDueBD}` : `Next: ${c.nextDeadline.label}`}</span>
                          <span className="flex gap-0.5 opacity-0 transition group-hover:opacity-100">
                            <button type="button" aria-label={`Move ${c.name} back`} disabled={si === 0} onClick={() => move(c.id, stages[si - 1])} className="rounded p-0.5 text-ink-faint hover:bg-paper-sunk hover:text-ink disabled:opacity-30"><ChevronLeft size={14} /></button>
                            <button type="button" aria-label={`Move ${c.name} forward`} disabled={si === stages.length - 1} onClick={() => move(c.id, stages[si + 1])} className="rounded p-0.5 text-ink-faint hover:bg-paper-sunk hover:text-ink disabled:opacity-30"><ChevronRight size={14} /></button>
                          </span>
                        </div>
                      </Card>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="p-6">
          <Card className="p-0">
            <table className="w-full text-sm">
              <thead className="border-b border-paper-line text-left text-xs text-ink-soft">
                <tr><th className="px-4 py-2.5 font-medium">Client</th><th className="font-medium">Tier</th><th className="font-medium">Fee</th><th className="font-medium">Effective rate</th><th className="font-medium">Health</th></tr>
              </thead>
              <tbody className="divide-y divide-paper-line">
                {clients.filter((c) => c.effectiveRate !== null).sort((a, b) => (b.effectiveRate ?? 0) - (a.effectiveRate ?? 0)).map((c) => {
                  const r = c.effectiveRate!;
                  const health = r >= 60 ? "Healthy" : r >= 48 ? "Watch" : "Unprofitable";
                  return (
                    <tr key={c.id} className="hover:bg-paper">
                      <td className="px-4 py-2.5"><Link href={`/clients/${c.id}`} className="hover:text-brand">{c.name}</Link></td>
                      <td className="text-ink-soft">{c.tier}</td>
                      <td>{money(c.fee)}/mo</td>
                      <td className="w-56 pr-6"><div className="flex items-center gap-2"><Meter value={r} tone={health === "Healthy" ? "brand" : health === "Watch" ? "amber" : "rose"} /><span className="w-14 text-xs">{money(r)}/hr</span></div></td>
                      <td><Badge tone={health === "Healthy" ? "brand" : health === "Watch" ? "amber" : "rose"}>{health}</Badge></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Card>
          <p className="mt-3 text-xs text-ink-soft">Target rate: $60/hr. Watch: within 20% below. Unprofitable clients get repriced at renewal or offboarded.</p>
        </div>
      )}
    </Frame>
  );
}
