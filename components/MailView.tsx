"use client";

// Mail → records. Find the clients (or jobs, patients…) in the last 90 days of mail, review what
// was found, and keep it in one go; then new mail files itself under the record that clearly owns
// it, and a person can correct anything, which wins from then on. Plain code decides everything:
// nothing written in an email can move it. Only headers are read, never message bodies.
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Mail, RefreshCw, Search, Check } from "lucide-react";
import { Frame, PageHeader, SidebarHeader } from "@/components/shell";
import { Badge, Button, Card, Empty, SectionTitle } from "@/components/ui";
import { useToast } from "@/components/ui/Toast";
import { useActiveFirm } from "@/lib/firm";
import { useStore } from "@/lib/store";
import { useDefs } from "@/lib/defs";
import { flush } from "@/lib/remoteStorage";
import { useMail, keyLabel, when, type Proposal } from "@/components/RecordMail";
import { cn } from "@/lib/cn";
import { stages as clientStages } from "@/data/firm";

const input = "rounded-lg border border-paper-line bg-white px-2.5 py-1.5 text-sm outline-none focus:border-brand";

/** The records mail is filed under: a bookkeeping firm's clients, or the main kind of record. */
export function useMailRecords() {
  const defs = useDefs();
  const clients = useStore((s) => s.clients);
  const records = useStore((s) => s.records ?? []);
  const bk = defs.pack === "bookkeeping" || (defs.recordTypes[0]?.id === "client" && clients.length > 0);
  const type = bk ? { id: "client", name: "Client", plural: "Clients", stages: [...clientStages] as string[], fields: [] as { key: string; type: string }[] } : defs.recordTypes[0];
  const list = bk ? clients.map((c) => ({ id: c.id, name: c.name, href: `/clients/${c.id}` })) : records.filter((r) => r.typeId === type?.id).map((r) => ({ id: r.id, name: r.name, href: `/records/${r.typeId}` }));
  return { bk, type, list };
}

type Pick = { mode: "new"; name: string; stage: string } | { mode: "add"; recordId: string } | { mode: "same"; as: string } | { mode: "skip" };

export default function MailView() {
  const firm = useActiveFirm();
  const admin = firm.role !== "member";
  const { data, load, act } = useMail();
  const toast = useToast((s) => s.show);
  const { bk, type, list } = useMailRecords();
  const [busy, setBusy] = useState("");
  const [picks, setPicks] = useState<Record<string, Pick>>({});
  useEffect(() => { if (firm.id) void load(firm.id, true).then(() => act(firm.id, { action: "sync" }).catch(() => {})); }, [firm.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const proposals = useMemo(() => (data?.scan?.status === "ready" ? data.scan.proposals : []), [data]);
  const defaultStage = bk ? "Active" : type?.stages[0] ?? "";
  useEffect(() => {
    setPicks(Object.fromEntries(proposals.map((p) => [p.id, p.existing ? { mode: "add", recordId: p.existing.id } : { mode: "new", name: p.name, stage: defaultStage }])));
  }, [proposals, defaultStage]);
  const name = (id: string) => list.find((r) => r.id === id)?.name ?? "a removed record";
  const plural = (type?.plural ?? "Records").toLowerCase();
  const withRecord = (data?.threads ?? []).filter((t) => t.recordId).length;
  const unfiled = (data?.threads ?? []).filter((t) => !t.recordId);

  async function scan() {
    setBusy("scan");
    try { const r = await act(firm.id, { action: "scan" }) as { scan: { proposals: Proposal[]; known: number } }; toast(r.scan.proposals.length ? `Found ${r.scan.proposals.length} to review` : "Nothing new found"); }
    catch (e) { toast((e as Error).message); } finally { setBusy(""); }
  }

  async function keep() {
    if (!data?.scan) return;
    setBusy("keep");
    try {
      const st = useStore.getState();
      const ids: Record<string, string | null> = {};
      // New records first, through the normal save, so plan limits and the firm's data stay the screen's job.
      for (const p of proposals) {
        const k = picks[p.id];
        if (k?.mode === "new") {
          const email = p.key.startsWith("person:") ? p.key.slice(7) : p.people[0]?.email;
          if (bk) ids[p.id] = st.addClient({ name: k.name.trim() || p.name, owner: "", niche: "", stage: k.stage as never, source: "Network", fee: 0, email });
          else {
            const emailField = type?.fields.find((f) => f.type === "email")?.key;
            ids[p.id] = st.addRecord(type!.id, k.name.trim() || p.name, k.stage || type!.stages[0]!, emailField && email ? { [emailField]: email } : {});
          }
        } else if (k?.mode === "add") ids[p.id] = k.recordId;
        else if (k?.mode === "skip") ids[p.id] = null;
      }
      for (const p of proposals) { const k = picks[p.id]; if (k?.mode === "same") ids[p.id] = ids[k.as] ?? null; }
      await flush();
      const r = await act(firm.id, { action: "apply", scanId: data.scan.id, choices: proposals.map((p) => ({ id: p.id, recordId: ids[p.id] ?? null })) }) as { kept: number; filed: number };
      toast(`Kept ${r.kept}. ${r.filed} conversations filed; new mail from them will file itself.`);
    } catch (e) { toast((e as Error).message); } finally { setBusy(""); }
  }

  const sidebar = (
    <>
      <SidebarHeader title="Mail" subtitle={`Filed under your ${plural}`} />
      <div className="space-y-3 p-4 text-sm text-ink-soft">
        <p>Mail is filed by who it&apos;s from: a {type?.name.toLowerCase() ?? "record"}&apos;s company or the person. Nothing written in an email can move it.</p>
        <p>Only senders, recipients, subjects and dates are read. Nothing is ever sent, labelled or deleted in your mailbox.</p>
        <p>Your corrections always win: a conversation you take out stays out, and a person you place at a company counts as that company.</p>
        {data && <div className="rounded-lg bg-paper-sunk p-2 text-xs">{withRecord} conversations filed · {unfiled.length} not filed{data.syncedAt ? ` · checked ${when(data.syncedAt)}` : ""}</div>}
      </div>
    </>
  );

  return (
    <Frame sidebar={sidebar} header={<PageHeader title={`Mail and your ${plural}`} subtitle={data?.source === "gmail" ? "Reading Gmail headers" : data?.source === "fixture" ? "Reading sample mail (test)" : "Gmail isn't connected yet"} />}>
      <div className="max-w-4xl space-y-5 p-6">
        {data && !data.source && (
          <Card className="text-sm">Connect Gmail in <Link href="/settings?section=Connections" className="text-brand">Settings › Connections</Link>, then come back to find your {plural} in your mail.</Card>
        )}
        {data?.source && admin && (
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" disabled={!!busy} onClick={scan}><Search size={14} /> {busy === "scan" ? "Reading the last 90 days…" : `Find ${plural} in your mail`}</Button>
            <Button disabled={!!busy} onClick={() => { setBusy("sync"); act(firm.id, { action: "sync", force: true }).then((r) => toast(r.filed ? `Filed ${r.filed} new conversations` : "Nothing new to file")).catch((e: Error) => toast(e.message)).finally(() => setBusy("")); }}><RefreshCw size={14} /> Check new mail</Button>
          </div>
        )}
        {data?.scan?.status === "failed" && <Card className="text-sm text-rose">The last scan didn&apos;t finish: {data.scan.error}</Card>}

        {proposals.length > 0 && (
          <section aria-label="Review what was found" className="space-y-3">
            <SectionTitle>Review: {proposals.length} found{data?.scan?.known ? ` · ${data.scan.known} already filed` : ""}</SectionTitle>
            <p className="text-sm text-ink-soft">Nothing changes until you press Keep. Each group is the mail with one company or person.</p>
            {proposals.map((p) => {
              const k = picks[p.id];
              const value = !k ? "" : k.mode === "new" ? "new" : k.mode === "add" ? `add:${k.recordId}` : k.mode === "same" ? `same:${k.as}` : "skip";
              return (
                <Card key={p.id} className="space-y-2" >
                  <div data-proposal={p.key} className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge>{keyLabel(p.key)}</Badge>
                      <span className="text-sm font-semibold">{p.existing ? p.existing.name : p.name}</span>
                      <span className="text-xs text-ink-soft">{p.threads.length} conversations{p.existing ? ` · ${p.fresh} new` : ""}</span>
                    </div>
                    <ul className="text-xs text-ink-soft">{p.threads.slice(0, 3).map((t) => <li key={t.id} className="truncate">· {t.subject} <span className="text-ink-faint">{when(t.last)}</span></li>)}</ul>
                    <div className="flex flex-wrap items-center gap-2">
                      <select aria-label={`What to do with ${p.name}`} className={input} value={value} onChange={(e) => {
                        const v = e.target.value;
                        setPicks({ ...picks, [p.id]: v === "new" ? { mode: "new", name: p.name, stage: defaultStage } : v === "skip" ? { mode: "skip" } : v.startsWith("add:") ? { mode: "add", recordId: v.slice(4) } : { mode: "same", as: v.slice(5) } });
                      }}>
                        <option value="new">New {type?.name.toLowerCase()}</option>
                        {list.length > 0 && <optgroup label={`Add to a ${type?.name.toLowerCase()}`}>{list.map((r) => <option key={r.id} value={`add:${r.id}`}>{r.name}</option>)}</optgroup>}
                        {proposals.filter((o) => o.id !== p.id && picks[o.id]?.mode === "new").length > 0 && <optgroup label="Same as another group">{proposals.filter((o) => o.id !== p.id && picks[o.id]?.mode === "new").map((o) => <option key={o.id} value={`same:${o.id}`}>{(picks[o.id] as { name: string }).name || o.name}</option>)}</optgroup>}
                        <option value="skip">Skip: not a {type?.name.toLowerCase()}</option>
                      </select>
                      {k?.mode === "new" && <>
                        <input aria-label={`Name for ${p.name}`} className={cn(input, "w-56")} value={k.name} onChange={(e) => setPicks({ ...picks, [p.id]: { ...k, name: e.target.value } })} />
                        <select aria-label={`Stage for ${p.name}`} className={input} value={k.stage} onChange={(e) => setPicks({ ...picks, [p.id]: { ...k, stage: e.target.value } })}>{(type?.stages ?? []).map((s) => <option key={s}>{s}</option>)}</select>
                      </>}
                    </div>
                  </div>
                </Card>
              );
            })}
            <Button variant="primary" disabled={!!busy || proposals.some((p) => picks[p.id]?.mode === "same" && picks[(picks[p.id] as { as: string }).as]?.mode !== "new")} onClick={keep}><Check size={14} /> {busy === "keep" ? "Keeping…" : `Keep ${proposals.filter((p) => picks[p.id] && picks[p.id]!.mode !== "skip").length}`}</Button>
          </section>
        )}

        {data && data.threads.length > 0 && (
          <section className="space-y-2">
            <SectionTitle>Your {plural} with mail</SectionTitle>
            <div className="grid grid-cols-2 gap-2">
              {list.filter((r) => data.threads.some((t) => t.recordId === r.id)).map((r) => (
                <Link key={r.id} href={r.href}><Card className="flex items-center justify-between py-2.5 text-sm hover:border-brand"><span className="font-medium">{r.name}</span><span className="text-xs text-ink-soft"><Mail size={11} className="mr-1 inline" />{data.threads.filter((t) => t.recordId === r.id).length}</span></Card></Link>
              ))}
            </div>
          </section>
        )}

        {data && unfiled.length > 0 && (
          <section aria-label="Not filed" className="space-y-2">
            <SectionTitle>Not filed ({unfiled.length})</SectionTitle>
            <p className="text-sm text-ink-soft">Mail nobody claims, or that two {plural} could both claim. File one by hand and it stays put.</p>
            <Card className="divide-y divide-paper-line p-0">
              {unfiled.slice(0, 25).map((t) => (
                <div key={t.id} data-unfiled={t.id} className="flex items-center gap-2 px-3 py-2 text-sm">
                  <span className="min-w-0 flex-1"><span className="block truncate">{t.subject}</span><span className="block truncate text-xs text-ink-soft">{t.people.slice(0, 3).join(", ")} · {when(t.lastAt)}</span></span>
                  {admin && list.length > 0 && <select aria-label={`File ${t.subject}`} className={input} value="" onChange={(e) => e.target.value && act(firm.id, { action: "placeThread", threadId: t.id, recordId: e.target.value }).then(() => toast(`Filed under ${name(e.target.value)}`)).catch((er: Error) => toast(er.message))}>
                    <option value="">File under…</option>{list.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                  </select>}
                </div>
              ))}
            </Card>
          </section>
        )}

        {data && data.people.length > 0 && <People list={list} plural={plural} />}
        {data && !data.threads.length && data.source && !proposals.length && <Card><Empty title="No mail read yet" body={`Press "Find ${plural} in your mail" to read the last 90 days of headers.`} /></Card>}
      </div>
    </Frame>
  );
}

/** The people seen in mail: which company each is at, and which records their new mail goes to. */
function People({ list, plural }: { list: { id: string; name: string }[]; plural: string }) {
  const firm = useActiveFirm();
  const admin = firm.role !== "member";
  const { data, act } = useMail();
  const toast = useToast((s) => s.show);
  const [edit, setEdit] = useState<Record<string, string>>({});
  if (!data) return null;
  const name = (id: string) => list.find((r) => r.id === id)?.name ?? id;
  return (
    <section aria-label="People" className="space-y-2">
      <SectionTitle>People in your mail</SectionTitle>
      <p className="text-sm text-ink-soft">Put someone at a different company, or none, and their mail counts as that company&apos;s from then on. Add a person or company to one of your {plural} and their new mail goes there.</p>
      <Card className="divide-y divide-paper-line p-0">
        {data.people.slice(0, 40).map((p) => (
          <div key={p.email} data-person={p.email} className="flex flex-wrap items-center gap-2 px-3 py-2 text-sm">
            <span className="w-56 truncate font-medium">{p.email}</span>
            <span className="w-44 text-xs text-ink-soft">
              {admin ? (
                <input aria-label={`Company of ${p.email}`} className={cn(input, "w-40 py-1 text-xs")} placeholder="no company"
                  value={edit[p.email] ?? p.company ?? ""} onChange={(e) => setEdit({ ...edit, [p.email]: e.target.value })}
                  onBlur={() => { const v = (edit[p.email] ?? "").trim().toLowerCase(); if (edit[p.email] === undefined || v === (p.company ?? "")) return; act(firm.id, { action: "placePerson", email: p.email, company: v || null }).then(() => toast(v ? `${p.email} is at ${v} now` : `${p.email} is at no company now`)).catch((e: Error) => toast(e.message)); }} />
              ) : (p.company ?? "no company")}
            </span>
            <span className="flex flex-1 flex-wrap items-center gap-1 text-xs">
              {p.goesTo.map((r) => <Badge key={r}>{name(r)}</Badge>)}
              {admin && list.length > 0 && (
                <select aria-label={`Send ${p.email}'s mail to`} className={cn(input, "py-1 text-xs")} value="" onChange={(e) => {
                  const [who, rid] = e.target.value.split("|");
                  if (!rid) return;
                  act(firm.id, { action: "belongs", subject: who, recordId: rid, on: true }).then((r) => toast(`${keyLabel(who!)}'s mail goes to ${name(rid)} now${r.filed ? ` · ${r.filed} filed` : ""}`)).catch((er: Error) => toast(er.message));
                }}>
                  <option value="">Mail goes to…</option>
                  <optgroup label="This person">{list.map((r) => <option key={r.id} value={`person:${p.email}|${r.id}`}>{r.name}</option>)}</optgroup>
                  {p.company && <optgroup label={`Everyone at ${p.company}`}>{list.map((r) => <option key={r.id} value={`org:${p.company}|${r.id}`}>{r.name}</option>)}</optgroup>}
                </select>
              )}
            </span>
            <span className="text-xs text-ink-faint">{p.threads}</span>
          </div>
        ))}
      </Card>
    </section>
  );
}
