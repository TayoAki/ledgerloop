"use client";

// The overview any category gets from its workflows alone: what they're working on, what's
// waiting on you, and each workflow with its Bot, apps and last run.
import Link from "next/link";
import { Play } from "lucide-react";
import { Badge, Card, SectionTitle, Stat, Meter } from "@/components/ui";
import { useStore } from "@/lib/store";
import { useRecordTypes, useWorkflows } from "@/lib/defs";
import { skillFor } from "@/lib/connectors";
import { subjectsFor, isFirmLevel, recordTypeOf } from "@/lib/workflowModel";
import { ConnectorChips, useConnectorStates } from "@/components/WorkflowTools";

export default function GenericOverview({ group, onOpenWorkflow }: { group: number; onOpenWorkflow: (id: string) => void }) {
  const workflows = useWorkflows().filter((w) => w.group === group);
  const types = useRecordTypes();
  const clients = useStore((s) => s.clients);
  const records = useStore((s) => s.records) ?? [];
  const queue = useStore((s) => s.queue);
  const runs = useStore((s) => s.runs);
  const wf = useStore((s) => s.wf);
  const states = useConnectorStates();

  const ids = new Set(workflows.map((w) => w.id));
  const subjects = new Map<string, { name: string; stage: string; type: string; wfs: string[] }>();
  for (const w of workflows) {
    if (isFirmLevel(w)) continue;
    for (const s of subjectsFor(w, clients, records)) {
      const cur = subjects.get(s.id) ?? { name: s.name, stage: s.stage, type: recordTypeOf(w), wfs: [] };
      cur.wfs.push(`${w.code} ${w.name}`);
      subjects.set(s.id, cur);
    }
  }
  const usedTypes = [...new Set(workflows.map((w) => recordTypeOf(w)).filter((t) => t !== "firm"))].map((t) => types.find((x) => x.id === t)).filter(Boolean);
  const pending = queue.filter((q) => q.status === "pending" && ids.has(q.workflowId));

  if (!workflows.length) {
    return (
      <div className="p-6">
        <Card className="space-y-2 text-sm">
          <SectionTitle>No workflows here yet</SectionTitle>
          <p className="text-ink-soft">Use <b>New workflow</b> above to describe one. This page then gets a tab for it, with a board of what it&apos;s working on and a Bot to run it.</p>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-4 p-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Workflows" value={String(workflows.length)} hint={`${workflows.filter((w) => wf[w.id]?.enabled).length} on`} />
        <Stat label="Being worked on" value={String(subjects.size)} hint={usedTypes.map((t) => t!.plural.toLowerCase()).join(", ") || "the firm"} />
        <Stat label="Waiting on you" value={String(pending.length)} hint="In the review queue" />
        <Stat label="Runs" value={String(runs.filter((r) => ids.has(r.workflowId)).length)} />
      </div>
      <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
        <Card className="p-0">
          <div className="px-4 pt-3"><SectionTitle>Being worked on</SectionTitle></div>
          {subjects.size === 0 ? <p className="px-4 pb-3 text-sm text-ink-soft">Nothing is at a stage these workflows pick up. {usedTypes.map((t) => <Link key={t!.id} href={`/records/${t!.id}`} className="mr-2 text-brand underline">Add {t!.plural.toLowerCase()}</Link>)}</p> : (
            <table className="w-full text-sm">
              <thead><tr className="border-b border-paper-line text-left text-xs text-ink-faint"><th className="px-4 py-2 font-medium">Name</th><th className="px-4 py-2 font-medium">Stage</th><th className="px-4 py-2 font-medium">In workflows</th></tr></thead>
              <tbody>{[...subjects.entries()].map(([id, s]) => (
                <tr key={id} className="border-b border-paper-line last:border-0">
                  <td className="px-4 py-2"><Link href={s.type === "client" ? `/clients/${id}` : `/records/${s.type}`} className="font-medium hover:text-brand">{s.name}</Link></td>
                  <td className="px-4 py-2"><Badge>{s.stage}</Badge></td>
                  <td className="px-4 py-2 text-xs text-ink-soft">{s.wfs.join(" · ")}</td>
                </tr>
              ))}</tbody>
            </table>
          )}
        </Card>
        <Card>
          <SectionTitle>By stage</SectionTitle>
          {usedTypes.length === 0 ? <p className="text-sm text-ink-soft">These workflows work on the firm itself.</p> : usedTypes.map((t) => {
            const pool = t!.id === "client" ? clients.map((c) => c.stage as string) : records.filter((r) => r.typeId === t!.id).map((r) => r.stage);
            const max = Math.max(1, ...t!.stages.map((st) => pool.filter((p) => p === st).length));
            return (
              <div key={t!.id} className="mb-3">
                <div className="mb-1 text-xs font-medium">{t!.plural}</div>
                {t!.stages.map((st) => { const n = pool.filter((p) => p === st).length; return <div key={st} className="mb-1.5"><div className="flex justify-between text-xs"><span>{st}</span><span className="text-ink-soft">{n}</span></div><Meter value={(100 * n) / max} /></div>; })}
              </div>
            );
          })}
        </Card>
      </div>
      <Card className="p-0">
        <div className="px-4 pt-3"><SectionTitle>Workflows</SectionTitle></div>
        <table className="w-full text-sm">
          <tbody>{workflows.map((w) => {
            const s = skillFor(w);
            const last = runs.find((r) => r.workflowId === w.id);
            return (
              <tr key={w.id} className="border-b border-paper-line last:border-0">
                <td className="px-4 py-2"><button type="button" onClick={() => onOpenWorkflow(w.id)} className="text-left font-medium hover:text-brand"><span className="text-ink-faint">{w.code}</span> {w.name}</button>{w.custom && <Badge className="ml-2">Yours</Badge>}</td>
                <td className="px-4 py-2"><Badge tone={wf[w.id]?.enabled ? "brand" : "neutral"}>{wf[w.id]?.enabled ? "On" : "Off"}</Badge></td>
                <td className="px-4 py-2 text-xs">{s ? <><b>{s.botName}</b><span className="block text-ink-faint">{s.custom ? s.title : s.slug}</span></> : <span className="text-rose">No skill yet</span>}</td>
                <td className="px-4 py-2"><ConnectorChips wfId={w.id} states={states} /></td>
                <td className="px-4 py-2 text-xs">{last ? <>{last.outcome}<span className="block text-ink-faint">{last.started}</span></> : <span className="text-ink-faint">Never</span>}</td>
                <td className="px-4 py-2 text-right"><Link href={`/workflows/${w.id}?run=1`} className="inline-flex items-center gap-1 rounded-md border border-paper-line px-2 py-1 text-xs hover:bg-paper-sunk"><Play size={12} /> Run</Link></td>
              </tr>
            );
          })}</tbody>
        </table>
      </Card>
    </div>
  );
}
