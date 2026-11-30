"use client";

// The records a firm's workflows work on, one kind at a time, by stage. Clients keep their own
// richer pages; every other kind of record lives here.
import { useState } from "react";
import Link from "next/link";
import { Plus, Trash2 } from "lucide-react";
import { Frame, PageHeader, SidebarHeader } from "@/components/shell";
import { Badge, Button, Card } from "@/components/ui";
import { useToast } from "@/components/ui/Toast";
import { useStore } from "@/lib/store";
import { useRecordTypes, useWorkflows } from "@/lib/defs";
import { cn } from "@/lib/cn";
import RecordMail from "@/components/RecordMail";

export default function RecordsView({ typeId }: { typeId?: string }) {
  const types = useRecordTypes();
  const workflows = useWorkflows();
  const records = useStore((s) => s.records) ?? [];
  const clients = useStore((s) => s.clients);
  const { addRecord, moveRecord, deleteRecord } = useStore.getState();
  const toast = useToast((s) => s.show);
  const t = types.find((x) => x.id === typeId) ?? types.find((x) => x.id !== "client") ?? types[0];
  const [name, setName] = useState("");
  const [fields, setFields] = useState<Record<string, string>>({});
  const [open, setOpen] = useState<string | null>(null);
  const rows = t ? records.filter((r) => r.typeId === t.id) : [];
  const usedBy = t ? workflows.filter((w) => w.appliesTo?.type === t.id) : [];

  const sidebar = (
    <>
      <SidebarHeader title="Records" subtitle="What your workflows work on" />
      <div className="space-y-0.5 p-2 text-sm">
        {types.map((x) => (
          <Link key={x.id} href={x.id === "client" ? "/clients" : `/records/${x.id}`} className={cn("flex items-center justify-between rounded-lg px-3 py-2", x.id === t?.id ? "bg-brand-soft font-medium text-brand-deep" : "text-ink-soft hover:bg-paper-sunk")}>
            {x.plural}<span className="text-xs">{x.id === "client" ? clients.length : records.filter((r) => r.typeId === x.id).length}</span>
          </Link>
        ))}
        <Link href="/build" className="mt-2 flex items-center gap-1.5 rounded-lg px-3 py-2 text-brand hover:bg-paper-sunk"><Plus size={14} /> New kind of record</Link>
      </div>
    </>
  );
  if (!t) return <Frame sidebar={sidebar} header={<PageHeader title="Records" />}><div className="p-6 text-sm text-ink-soft">No kinds of record yet.</div></Frame>;
  if (t.id === "client") return <Frame sidebar={sidebar} header={<PageHeader title="Clients" />}><div className="p-6 text-sm"><Link href="/clients" className="text-brand">Clients have their own pages →</Link></div></Frame>;

  const sel = rows.find((r) => r.id === open);
  const right = sel ? (
    <div className="space-y-3 p-4">
      <div className="flex items-start justify-between"><div><div className="text-xs text-ink-soft">{t.name} · {sel.stage}</div><div className="text-base font-semibold">{sel.name}</div></div>
        <button type="button" aria-label="Close" className="text-ink-faint hover:text-ink" onClick={() => setOpen(null)}>✕</button></div>
      {Object.entries(sel.fields).filter(([, v]) => v).map(([k, v]) => <div key={k} className="text-sm"><span className="text-ink-soft">{t.fields.find((x) => x.key === k)?.label ?? k}:</span> {v}</div>)}
      <RecordMail recordId={sel.id} name={sel.name} />
    </div>
  ) : undefined;
  return (
    <Frame sidebar={sidebar} right={right} rightWidth="w-96" header={<PageHeader title={t.plural} subtitle={`${rows.length} ${rows.length === 1 ? t.name.toLowerCase() : t.plural.toLowerCase()} · used by ${usedBy.length ? usedBy.map((w) => w.name).join(", ") : "no workflows yet"}`} />}>
      <div className="space-y-4 p-6">
        <Card>
          <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); if (name.trim().length < 2) return; addRecord(t.id, name, t.stages[0], fields); setName(""); setFields({}); toast(`${t.name} added`); }}>
            <label className="min-w-[200px] flex-1 text-sm">New {t.name.toLowerCase()}<input aria-label={`New ${t.name}`} className="mt-1 w-full rounded-lg border border-paper-line px-3 py-2 text-sm" value={name} onChange={(e) => setName(e.target.value)} placeholder="Name" /></label>
            {t.fields.map((fd) => (
              <label key={fd.key} className="w-40 text-sm">{fd.label}<input aria-label={fd.label} type={fd.type === "number" ? "number" : fd.type === "email" ? "email" : "text"} className="mt-1 w-full rounded-lg border border-paper-line px-3 py-2 text-sm" value={fields[fd.key] ?? ""} onChange={(e) => setFields({ ...fields, [fd.key]: e.target.value })} /></label>
            ))}
            <Button variant="primary" type="submit" disabled={name.trim().length < 2}><Plus size={14} /> Add</Button>
          </form>
        </Card>
        <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(${Math.min(t.stages.length, 5)}, minmax(0, 1fr))` }}>
          {t.stages.map((st) => {
            const here = rows.filter((r) => r.stage === st);
            return (
              <div key={st} data-stage={st} className="rounded-xl border border-paper-line bg-paper-sunk/40">
                <div className="flex justify-between border-b border-paper-line px-3 py-2 text-xs font-semibold"><span>{st}</span><span className="text-ink-soft">{here.length}</span></div>
                <div className="space-y-2 p-2">
                  {here.map((r) => (
                    <div key={r.id} data-record={r.id} className="rounded-lg border border-paper-line bg-paper-card p-2.5 text-sm">
                      <div className="flex items-start gap-1"><button type="button" className="flex-1 text-left font-semibold hover:text-brand" aria-label={`Open ${r.name}`} onClick={() => setOpen(r.id)}>{r.name}</button><button type="button" aria-label={`Delete ${r.name}`} onClick={() => { if (window.confirm(`Delete ${r.name}?`)) deleteRecord(r.id); }} className="text-ink-faint hover:text-rose"><Trash2 size={12} /></button></div>
                      {Object.entries(r.fields).filter(([, v]) => v).slice(0, 3).map(([k, v]) => <div key={k} className="text-xs text-ink-soft">{t.fields.find((x) => x.key === k)?.label ?? k}: {v}</div>)}
                      <select aria-label={`Stage of ${r.name}`} value={r.stage} onChange={(e) => moveRecord(r.id, e.target.value)} className="mt-1.5 w-full rounded border border-paper-line bg-white px-1.5 py-1 text-xs">
                        {t.stages.map((s2) => <option key={s2}>{s2}</option>)}
                      </select>
                    </div>
                  ))}
                  {here.length === 0 && <p className="py-3 text-center text-[11px] text-ink-faint">—</p>}
                </div>
              </div>
            );
          })}
        </div>
        {usedBy.length > 0 && <div className="flex flex-wrap gap-1.5 text-xs text-ink-soft">Workflows on {t.plural.toLowerCase()}: {usedBy.map((w) => <Link key={w.id} href={`/categories/${w.group}?w=${w.id}`}><Badge>{w.code} {w.name}</Badge></Link>)}</div>}
      </div>
    </Frame>
  );
}
