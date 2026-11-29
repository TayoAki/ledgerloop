"use client";

import Link from "next/link";
import { useState } from "react";
import { Star, ArrowRight } from "lucide-react";
import { Frame, PageHeader } from "@/components/shell";
import { Badge, Card, SectionTitle, Tabs, Meter } from "@/components/ui";
import WorkflowSidebar, { statusDot, statusLabel, liveStatus } from "@/components/flow/WorkflowSidebar";
import { useStore } from "@/lib/store";
import { autonomyLabel } from "@/data/workflows";
import { useCategories, useWorkflows, useDefs } from "@/lib/defs";
import { cn } from "@/lib/cn";

const TABS = ["Map", "Build plan", "Autonomy"] as const;

const phases = [
  { name: "Phase 1 · Foundation", when: "Before client 1", ids: ["inbox", "thumbtack-lead", "intake", "proposal", "onboarding"] },
  { name: "Phase 2 · Delivery", when: "Clients 1–3", ids: ["weekly-recon", "monthly-close", "billing", "quarterly"] },
  { name: "Phase 3 · Season & projects", when: "Clients 3–10, before January", ids: ["year-end", "1099", "diagnostic", "cleanup", "video-review", "add-ons"] },
  { name: "Phase 4 · Scale", when: "10+ clients", ids: ["referral-partners", "reviews-gbp", "content", "price-review", "prior-year", "profitability", "offboarding", "compliance", "firm-books", "sops-hiring"] },
];

export default function WorkflowsPage() {
  const groups = useCategories();
  const workflows = useWorkflows();
  const defs = useDefs();
  // Bookkeeping runs its sixth category underneath the rest; any other firm's categories sit side by side.
  const band = defs.pack === "bookkeeping" ? groups.find((g) => g.id === 6) : undefined;
  const flow = groups.filter((g) => g !== band);
  const [tab, setTab] = useState<(typeof TABS)[number]>("Map");
  const wf = useStore((s) => s.wf);
  const live = workflows.filter((w) => wf[w.id]?.enabled).length;

  const right = (
    <div className="space-y-5 p-4">
      <div>
        <SectionTitle>Progress</SectionTitle>
        <div className="text-2xl font-semibold">{live} / {workflows.length}</div>
        <div className="mb-2 text-xs text-ink-soft">workflows live</div>
        <Meter value={(live / workflows.length) * 100} />
      </div>
      <div>
        <SectionTitle>Autonomy levels</SectionTitle>
        <div className="space-y-2 text-sm">
          {(["L1", "L2", "L3"] as const).map((l) => (
            <div key={l} className="flex items-center justify-between rounded-lg border border-paper-line px-3 py-2">
              <span><b>{l}</b> · {autonomyLabel[l]}</span>
              <span className="text-ink-soft">{workflows.filter((w) => (wf[w.id]?.autonomy ?? w.autonomy) === l).length}</span>
            </div>
          ))}
        </div>
        <p className="mt-2 text-xs text-ink-soft">Raise a level only after ~95% draft acceptance for a month.</p>
      </div>
      <div>
        <SectionTitle>Always human</SectionTitle>
        <ul className="list-disc space-y-1 pl-4 text-xs text-ink-soft">
          <li>Moving money (owners approve payments)</li>
          <li>IRS and state filings</li>
          <li>Prices, signatures and legal terms</li>
          <li>Passwords and client logins</li>
          <li>Locked or filed periods</li>
        </ul>
      </div>
    </div>
  );

  return (
    <Frame sidebar={<WorkflowSidebar />} right={right}
      header={<><PageHeader title="Workflow map" subtitle={band ? "Clients move left to right; the firm runs underneath." : "Every workflow, by category"} /><Tabs tabs={TABS} value={tab} onChange={setTab} /></>}
    >
      {tab === "Map" && (
        <div className="p-6">
          <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(${Math.max(1, Math.min(flow.length, 5))}, minmax(0, 1fr))` }}>
            {flow.map((g, gi) => (
              <div key={g.id} className="relative">
                <SectionTitle>{g.id}. {g.name}</SectionTitle>
                <div className="space-y-2">
                  {workflows.filter((w) => w.group === g.id).map((w) => <WfCard key={w.id} id={w.id} />)}
                </div>
                {gi < Math.min(flow.length, 5) - 1 && <ArrowRight size={14} className="absolute -right-3 top-0.5 text-ink-faint" />}
              </div>
            ))}
          </div>
          {band && (
            <div className="mt-6 rounded-xl border border-dashed border-paper-line bg-paper-sunk/50 p-4">
              <SectionTitle>{band.id}. {band.name} · ongoing, behind everything</SectionTitle>
              <div className="grid grid-cols-7 gap-2">
                {workflows.filter((w) => w.group === band.id).map((w) => <WfCard key={w.id} id={w.id} />)}
              </div>
            </div>
          )}
        </div>
      )}
      {tab === "Build plan" && (
        <div className="grid grid-cols-2 gap-4 p-6">
          {phases.map((p) => (
            <Card key={p.name}>
              <div className="flex items-baseline justify-between">
                <div className="font-semibold">{p.name}</div>
                <div className="text-xs text-ink-soft">{p.when}</div>
              </div>
              <div className="mt-3 space-y-1.5">
                {p.ids.map((id) => {
                  const w = workflows.find((x) => x.id === id)!;
                  return (
                    <Link key={id} href={`/workflows/${id}`} className="flex items-center gap-2 text-sm hover:text-brand">
                      <span className={cn("h-2 w-2 rounded-full", statusDot[liveStatus(w, wf[w.id])])} />
                      <span className="w-7 text-xs text-ink-faint">{w.code}</span>
                      {w.name}
                      <span className="ml-auto text-xs text-ink-faint">{statusLabel[liveStatus(w, wf[w.id])]}</span>
                    </Link>
                  );
                })}
              </div>
            </Card>
          ))}
        </div>
      )}
      {tab === "Autonomy" && (
        <div className="p-6">
          <Card className="p-0">
            <table className="w-full text-sm">
              <thead className="border-b border-paper-line text-left text-xs text-ink-soft">
                <tr><th className="px-4 py-2.5 font-medium">Workflow</th><th className="font-medium">Status</th><th className="font-medium">Level</th><th className="font-medium">Draft acceptance</th><th className="font-medium">Runs (7d)</th></tr>
              </thead>
              <tbody className="divide-y divide-paper-line">
                {workflows.map((w) => (
                  <tr key={w.id} className="hover:bg-paper">
                    <td className="px-4 py-2.5"><Link href={`/workflows/${w.id}`} className="hover:text-brand"><span className="mr-2 text-xs text-ink-faint">{w.code}</span>{w.name}</Link></td>
                    <td><Badge tone={liveStatus(w, wf[w.id]) === "live" ? "brand" : liveStatus(w, wf[w.id]) === "draft" ? "amber" : "neutral"}>{statusLabel[liveStatus(w, wf[w.id])]}</Badge></td>
                    <td className="text-ink-soft">{wf[w.id]?.autonomy ?? w.autonomy} · {autonomyLabel[wf[w.id]?.autonomy ?? w.autonomy]}</td>
                    <td className="w-48 pr-6">
                      {w.acceptRate === null ? <span className="text-xs text-ink-faint">No runs yet</span> : (
                        <div className="flex items-center gap-2"><Meter value={w.acceptRate * 100} tone={w.acceptRate >= 0.95 ? "brand" : "amber"} /><span className="w-9 text-xs">{Math.round(w.acceptRate * 100)}%</span></div>
                      )}
                    </td>
                    <td className="text-ink-soft">{w.runs7d}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </div>
      )}
    </Frame>
  );
}

function WfCard({ id }: { id: string }) {
  const w = useWorkflows().find((x) => x.id === id)!;
  const st = useStore((s) => s.wf[id]);
  return (
    <Link
      href={`/workflows/${w.id}`}
      className={cn(
        "block rounded-lg border p-2.5 transition hover:border-brand",
        w.star ? "border-amber/40 bg-amber-soft/60" : "border-paper-line bg-paper-card",
      )}
    >
      <div className="flex items-center gap-1.5">
        <span className={cn("h-1.5 w-1.5 rounded-full", statusDot[liveStatus(w, st)])} />
        <span className="text-[10px] text-ink-faint">{w.code}</span>
        {w.star && <Star size={10} className="fill-amber text-amber" />}
        <span className="ml-auto text-[10px] text-ink-faint">{st?.autonomy ?? w.autonomy}</span>
      </div>
      <div className="mt-1 text-[13px] font-medium leading-snug">{w.name}</div>
    </Link>
  );
}
