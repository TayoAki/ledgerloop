"use client";

import { useState } from "react";
import { CircleCheck, CircleAlert, Shuffle, Trash2, RotateCcw } from "lucide-react";
import { Frame, PageHeader, SidebarHeader } from "@/components/shell";
import { Button, Card, SectionTitle, Badge } from "@/components/ui";
import { useToast } from "@/components/ui/Toast";
import { connections } from "@/data/firm";
import { useStore } from "@/lib/store";
import { cn, money } from "@/lib/cn";
import FirmSettings from "@/components/FirmSettings";
import TeamSettings from "@/components/TeamSettings";

const SECTIONS = ["Firm", "Team", "Close schedule", "Standing rules", "Connections", "Sample data"] as const;

export default function SettingsPage() {
  const [sec, setSec] = useState<(typeof SECTIONS)[number]>("Firm");
  const clients = useStore((s) => s.clients);
  const rules = useStore((s) => s.rules);
  const { setCloseDue, autoStagger, toggleRule, deleteRule, reset } = useStore.getState();
  const toast = useToast((s) => s.show);
  const closing = clients.filter((c) => c.stage === "Active" || c.stage === "Offboarding");
  const load = [5, 7, 10].map((d) => ({ d, n: closing.filter((c) => c.closeDueBD === d).length }));
  const max = Math.max(1, ...load.map((l) => l.n));

  return (
    <Frame
      sidebar={<><SidebarHeader title="Settings" /><div className="space-y-0.5 p-2 text-sm">{SECTIONS.map((s) => (
        <button key={s} type="button" onClick={() => setSec(s)} className={cn("block w-full rounded-lg px-3 py-2 text-left", sec === s ? "bg-brand-soft font-medium text-brand-deep" : "text-ink-soft hover:bg-paper-sunk")}>{s}</button>
      ))}</div></>}
      header={<PageHeader title={sec} subtitle={{
        Firm: "Your firm's details and where its Bots run",
        Team: "Who can sign in to this firm",
        "Close schedule": "Stagger close due dates so month-end doesn't land in one week",
        "Standing rules": "Recurring adjusting entries that post automatically each month",
        Connections: "Apps the agents can use",
        "Sample data": "Load a sample practice to explore",
      }[sec]} />}
    >
      <div className="max-w-3xl space-y-4 p-6">
        {sec === "Firm" && <FirmSettings />}
        {sec === "Team" && <TeamSettings />}
        {sec === "Close schedule" && (
          <>
            <Card>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <SectionTitle>Closes due per business day</SectionTitle>
                  <div className="flex items-end gap-6 pt-2">
                    {load.map((l) => (
                      <div key={l.d} className="flex flex-col items-center gap-1">
                        <div className="flex h-20 w-12 items-end rounded-md bg-paper-sunk"><div className="w-full rounded-md bg-brand" style={{ height: `${(l.n / max) * 100}%` }} /></div>
                        <div className="text-xs font-medium">{l.n} closes</div>
                        <div className="text-[11px] text-ink-faint">BD {l.d}</div>
                      </div>
                    ))}
                  </div>
                </div>
                <Button variant="primary" onClick={() => { autoStagger(); toast("Close dates staggered across BD 5, 7 and 10"); }}><Shuffle size={14} /> Auto-stagger</Button>
              </div>
              <p className="mt-3 text-xs text-ink-soft">Auto-stagger spreads clients by fee: the largest clients close first (BD 5), the rest spread over BD 7 and 10.</p>
            </Card>
            <Card className="divide-y divide-paper-line p-0">
              {closing.map((c) => (
                <div key={c.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                  <span className="flex-1">{c.name}</span>
                  <span className="text-xs text-ink-faint">{money(c.fee)}/mo</span>
                  <select aria-label={`Close due for ${c.name}`} value={c.closeDueBD} onChange={(e) => setCloseDue(c.id, Number(e.target.value))} className="h-8 rounded-md border border-paper-line bg-paper px-2 text-xs">
                    {[5, 7, 10].map((d) => <option key={d} value={d}>Business day {d}</option>)}
                  </select>
                </div>
              ))}
            </Card>
          </>
        )}
        {sec === "Standing rules" && (
          <>
            {rules.length === 0 ? <Card className="text-sm text-ink-soft">No standing rules yet. In the review queue, approve a recurring journal entry with <b>Approve + make standing rule</b>.</Card> : (
              <Card className="divide-y divide-paper-line p-0">
                {rules.map((r) => (
                  <div key={r.id} className="flex items-center gap-3 px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium">{r.description}</div>
                      <div className="text-xs text-ink-soft">{clients.find((c) => c.id === r.clientId)?.name} · {r.entry} · {money(r.amount)}/month · since {r.createdAt}</div>
                    </div>
                    <Badge tone={r.active ? "brand" : "neutral"}>{r.active ? "Auto-posting" : "Paused"}</Badge>
                    <Button size="sm" onClick={() => toggleRule(r.id)}>{r.active ? "Pause" : "Resume"}</Button>
                    <Button size="sm" variant="ghost" aria-label="Delete rule" onClick={() => { deleteRule(r.id); toast("Rule deleted"); }}><Trash2 size={13} /></Button>
                  </div>
                ))}
              </Card>
            )}
            <p className="text-xs text-ink-soft">Standing rules post during the monthly close and appear in the close package, so you still see them. They never touch locked periods.</p>
          </>
        )}
        {sec === "Connections" && (
          <Card className="divide-y divide-paper-line p-0">
            {connections.map((c) => (
              <div key={c.name} className="flex items-center gap-3 px-4 py-3">
                {c.status === "ok" ? <CircleCheck size={17} className="text-brand" /> : <CircleAlert size={17} className="text-amber" />}
                <span className="flex-1 text-sm font-medium">{c.name}</span>
                <span className="text-xs text-ink-soft">{c.status === "ok" ? "Connected" : "Needs re-authorization"}</span>
                <Button size="sm">{c.status === "ok" ? "Manage" : "Reconnect"}</Button>
              </div>
            ))}
          </Card>
        )}
        {sec === "Sample data" && (
          <Card>
            <p className="text-sm text-ink-soft">Fills this firm with a sample practice: 10 clients, a review queue and run history. Handy for a demo or training; it replaces the firm's current records.</p>
            <Button className="mt-3" variant="danger" onClick={() => { if (window.confirm("Replace this firm's records with the sample practice? This overwrites its clients, queue and workflows.")) { reset(); toast("Sample practice loaded"); } }}><RotateCcw size={14} /> Load sample practice</Button>
          </Card>
        )}
      </div>
    </Frame>
  );
}
