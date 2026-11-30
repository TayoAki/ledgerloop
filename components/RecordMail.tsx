"use client";

// The mail filed under one record (a client, a job…), whose mail goes there, and the corrections:
// not this record, stop filing someone's mail here, merge this record into another.
import { useEffect } from "react";
import { create } from "zustand";
import { Mail, X } from "lucide-react";
import { Card, SectionTitle } from "@/components/ui";
import { useToast } from "@/components/ui/Toast";
import { useActiveFirm } from "@/lib/firm";
import { cn } from "@/lib/cn";

export interface MailThreadRow { id: string; subject: string; people: string[]; lastAt: string; recordId: string | null; filedBy: string | null }
export interface Overview {
  threads: MailThreadRow[];
  keys: { recordId: string; key: string }[];
  people: { email: string; threads: number; company: string | null; placed: boolean; goesTo: string[] }[];
  scan: { id: string; status: string; startedAt: string; error: string | null; known: number; proposals: Proposal[] } | null;
  syncedAt: string | null;
  source: "gmail" | "fixture" | null;
}
export interface Proposal { id: string; key: string; name: string; threads: { id: string; subject: string; last: number; people: string[] }[]; people: { email: string; n: number }[]; existing?: { id: string; name: string }; fresh: number }

/** One copy of the firm's mail overview, shared by the Mail page and the record panels. */
export const useMail = create<{ firmId: string; data: Overview | null; load: (firmId: string, force?: boolean) => Promise<void>; act: (firmId: string, body: object) => Promise<Record<string, unknown>> }>((set, get) => ({
  firmId: "", data: null,
  load: async (firmId, force) => {
    if (!firmId || (!force && get().firmId === firmId && get().data)) return;
    const r = await fetch(`/api/firms/${encodeURIComponent(firmId)}/organize`, { cache: "no-store" });
    if (r.ok) set({ firmId, data: await r.json() });
  },
  act: async (firmId, body) => {
    const r = await fetch(`/api/firms/${encodeURIComponent(firmId)}/organize`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const out = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(out.title ?? "That didn't work");
    await get().load(firmId, true);
    return out;
  },
}));

export const keyLabel = (k: string) => (k.startsWith("org:") ? `@${k.slice(4)}` : k.startsWith("person:") ? k.slice(7) : k);
export const when = (d: string | number) => new Date(d).toLocaleDateString(undefined, { month: "short", day: "numeric" });

export default function RecordMail({ recordId, name }: { recordId: string; name: string }) {
  const firm = useActiveFirm();
  const { data, load, act } = useMail();
  const toast = useToast((s) => s.show);
  const admin = firm.role !== "member";
  useEffect(() => { if (firm.id) void load(firm.id); }, [firm.id, load]);
  if (!data) return null;
  const threads = data.threads.filter((t) => t.recordId === recordId);
  const keys = data.keys.filter((k) => k.recordId === recordId);
  const run = (body: object, done: string) => act(firm.id, body).then(() => toast(done)).catch((e: Error) => toast(e.message));
  return (
    <Card className="space-y-3" >
      <SectionTitle>Mail</SectionTitle>
      <div aria-label={`Mail for ${name}`} className="space-y-3">
        {keys.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-ink-soft">New mail from
            {keys.map((k) => (
              <span key={k.key} className="inline-flex items-center gap-1 rounded-full bg-paper-sunk px-2 py-0.5 text-ink">{keyLabel(k.key)}
                {admin && <button type="button" aria-label={`Stop filing ${keyLabel(k.key)} here`} title="Stop filing their mail here" onClick={() => run({ action: "belongs", subject: k.key, recordId, on: false }, `${keyLabel(k.key)}'s new mail won't come here`)}><X size={11} /></button>}
              </span>
            ))} comes here.</div>
        )}
        {threads.length === 0 ? <p className="text-sm text-ink-soft">No mail filed here yet. {data.source ? "Find it from the Mail page." : "Connect Gmail to file mail here."}</p> : (
          <ul className="divide-y divide-paper-line text-sm">
            {threads.slice(0, 12).map((t) => (
              <li key={t.id} data-thread={t.id} className="flex items-start gap-2 py-1.5">
                <Mail size={13} className="mt-1 shrink-0 text-ink-faint" />
                <span className="min-w-0 flex-1"><span className="block truncate">{t.subject}</span><span className="block truncate text-xs text-ink-soft">{t.people.slice(0, 3).join(", ")} · {when(t.lastAt)}{t.filedBy === "auto" ? " · filed by itself" : ""}</span></span>
                {admin && <button type="button" className={cn("shrink-0 text-xs text-ink-faint hover:text-rose")} aria-label={`Not ${name}: ${t.subject}`} onClick={() => run({ action: "placeThread", threadId: t.id, recordId: null }, "Taken out. It won't be filed here again.")}>Not this</button>}
              </li>
            ))}
          </ul>
        )}
        {threads.length > 12 && <p className="text-xs text-ink-soft">and {threads.length - 12} more.</p>}
      </div>
    </Card>
  );
}
