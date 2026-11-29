"use client";

// One tab per workflow category: that part of the practice in numbers, the clients it's working
// on, and its workflows with the Bot, connectors and last run behind each.
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Play, CircleAlert } from "lucide-react";
import { Frame, PageHeader } from "@/components/shell";
import { Badge, Card, SectionTitle, Stat, Tabs, Meter } from "@/components/ui";
import { useStore, type FirmClient } from "@/lib/store";
import { groups, workflows } from "@/data/workflows";
import { skillFor } from "@/lib/connectors";
import { ConnectorChips, missingConnectors, useConnectorStates } from "@/components/WorkflowTools";
import { money } from "@/lib/cn";

const TABS = groups.map((g) => `${g.id}. ${g.name}`) as unknown as readonly string[];
const TARGET_RATE = 60;

type Col<T> = { h: string; v: (r: T) => React.ReactNode; className?: string };
function Table<T>({ rows, cols, empty }: { rows: T[]; cols: Col<T>[]; empty: string }) {
  if (!rows.length) return <p className="px-4 py-3 text-sm text-ink-soft">{empty}</p>;
  return (
    <table className="w-full text-sm">
      <thead><tr className="border-b border-paper-line text-left text-xs text-ink-faint">{cols.map((c) => <th key={c.h} className={`px-4 py-2 font-medium ${c.className ?? ""}`}>{c.h}</th>)}</tr></thead>
      <tbody>{rows.map((r, i) => <tr key={i} className="border-b border-paper-line last:border-0">{cols.map((c) => <td key={c.h} className={`px-4 py-2 ${c.className ?? ""}`}>{c.v(r)}</td>)}</tr>)}</tbody>
    </table>
  );
}

const clientLink = (c: FirmClient) => <Link href={`/clients/${c.id}`} className="font-medium text-ink hover:text-brand">{c.name}</Link>;
const Bars = ({ items }: { items: { label: string; n: number }[] }) => {
  const max = Math.max(1, ...items.map((i) => i.n));
  return <div className="space-y-2">{items.map((i) => <div key={i.label}><div className="mb-0.5 flex justify-between text-xs"><span>{i.label}</span><span className="text-ink-soft">{i.n}</span></div><Meter value={(100 * i.n) / max} /></div>)}</div>;
};

export default function DashboardView() {
  const [tab, setTab] = useState<string>(TABS[0]);
  useEffect(() => {
    const g = new URLSearchParams(window.location.search).get("category");
    const t = TABS.find((x) => x.startsWith(`${g}.`));
    if (t) setTab(t);
  }, []);
  const group = Number(tab.split(".")[0]);
  const clients = useStore((s) => s.clients);
  const queue = useStore((s) => s.queue);
  const runs = useStore((s) => s.runs);
  const wf = useStore((s) => s.wf);
  const states = useConnectorStates();
  const pending = queue.filter((q) => q.status === "pending");
  const by = (st: string[]) => clients.filter((c) => st.includes(c.stage));
  const groupWfs = workflows.filter((w) => w.group === group);

  const body = useMemo(() => {
    if (group === 1) {
      const leads = by(["Lead"]);
      const signed = by(["Onboarding", "Active", "Offboarding"]).length;
      const sources = (["Thumbtack", "CPA referral", "Google", "Network"] as const).map((s) => ({ label: s, n: clients.filter((c) => c.source === s).length }));
      return {
        stats: [
          { label: "Open leads", value: String(leads.length), hint: "Waiting for a first reply or follow-up" },
          { label: "Replies waiting on you", value: String(pending.filter((q) => q.workflowId === "thumbtack-lead" || q.kind === "Reply").length), hint: "You press Send in Thumbtack" },
          { label: "Leads that became clients", value: clients.length ? `${Math.round((100 * signed) / clients.length)}%` : "—", hint: `${signed} of ${clients.length}` },
          { label: "Reviews to reply to", value: String(pending.filter((q) => q.workflowId === "reviews-gbp").length) },
        ],
        side: <Card><SectionTitle>Where clients come from</SectionTitle><Bars items={sources} /></Card>,
        table: { title: "Open leads", node: <Table rows={leads} empty="No open leads." cols={[{ h: "Lead", v: clientLink }, { h: "Source", v: (c) => c.source }, { h: "Days open", v: (c) => c.daysInStage }, { h: "Next", v: (c) => `${c.nextDeadline.label} · ${c.nextDeadline.date}` }]} /> },
      };
    }
    if (group === 2) {
      const sales = by(["Intake", "Proposal"]);
      return {
        stats: [
          { label: "In intake", value: String(by(["Intake"]).length), hint: "Form sent or being screened" },
          { label: "Proposals out", value: String(by(["Proposal"]).length) },
          { label: "Proposals to approve", value: String(pending.filter((q) => q.kind === "Proposal" || q.workflowId === "proposal").length) },
          { label: "Avg days in sales", value: sales.length ? (sales.reduce((a, c) => a + c.daysInStage, 0) / sales.length).toFixed(1) : "—" },
        ],
        side: <Card><SectionTitle>Pipeline</SectionTitle><Bars items={["Lead", "Intake", "Proposal", "Onboarding"].map((s) => ({ label: s, n: by([s]).length }))} /></Card>,
        table: { title: "Prospects", node: <Table rows={sales} empty="No prospects in intake or proposal." cols={[{ h: "Prospect", v: clientLink }, { h: "Stage", v: (c) => c.stage }, { h: "Industry", v: (c) => c.niche }, { h: "Next", v: (c) => `${c.nextDeadline.label} · ${c.nextDeadline.date}` }]} /> },
      };
    }
    if (group === 3) {
      const ob = by(["Onboarding"]);
      return {
        stats: [
          { label: "Onboarding", value: String(ob.length) },
          { label: "Blocked", value: String(ob.filter((c) => c.blocker).length), hint: "Waiting on the client" },
          { label: "Open document requests", value: String(ob.reduce((a, c) => a + c.openQuestions, 0)) },
          { label: "Cleanup runs", value: String(runs.filter((r) => r.workflowId === "cleanup").length) },
        ],
        side: <Card><SectionTitle>Waiting on clients</SectionTitle><Bars items={ob.map((c) => ({ label: c.name, n: c.openQuestions }))} /></Card>,
        table: { title: "New clients", node: <Table rows={ob} empty="Nobody is onboarding right now." cols={[{ h: "Client", v: clientLink }, { h: "Days in", v: (c) => c.daysInStage }, { h: "Blocker", v: (c) => c.blocker ?? "—" }, { h: "Next", v: (c) => `${c.nextDeadline.label} · ${c.nextDeadline.date}` }]} /> },
      };
    }
    if (group === 4) {
      const act = by(["Active", "Offboarding"]);
      const closed = act.filter((c) => c.closeSteps.every(Boolean)).length;
      return {
        stats: [
          { label: "Closes done", value: `${closed} of ${act.length}`, hint: "This month" },
          { label: "Blocked closes", value: String(act.filter((c) => c.closeStatus === "Blocked").length) },
          { label: "Client questions open", value: String(act.reduce((a, c) => a + c.openQuestions, 0)) },
          { label: "Reconciliations to review", value: String(pending.filter((q) => q.workflowId === "weekly-recon").length) },
        ],
        side: <Card><SectionTitle>Close due dates</SectionTitle><Bars items={[5, 7, 10].map((d) => ({ label: `Business day ${d}`, n: act.filter((c) => c.closeDueBD === d).length }))} /></Card>,
        table: { title: "This month's closes", node: <Table rows={act} empty="No active clients yet." cols={[{ h: "Client", v: clientLink }, { h: "Progress", v: (c) => <span className="flex items-center gap-2"><span className="w-20"><Meter value={(100 * c.closeSteps.filter(Boolean).length) / c.closeSteps.length} /></span>{c.closeSteps.filter(Boolean).length}/{c.closeSteps.length}</span> }, { h: "Due", v: (c) => `BD ${c.closeDueBD}` }, { h: "Status", v: (c) => <Badge tone={c.closeStatus === "Blocked" ? "rose" : c.closeStatus === "Closed" ? "brand" : "neutral"}>{c.closeStatus}</Badge> }, { h: "Blocker", v: (c) => c.blocker ?? "—" }]} /> },
      };
    }
    if (group === 5) {
      const withDeadline = clients.filter((c) => c.stage !== "Lead");
      const low = by(["Active"]).filter((c) => (c.effectiveRate ?? TARGET_RATE) < TARGET_RATE);
      const calendar = [
        { when: "Dec 1", what: "Year-end questionnaire goes to every active client", wfc: "5.1" },
        { when: "Jan 15", what: "Q4 estimated-tax reminder", wfc: "5.3" },
        { when: "Jan 31", what: "1099-NEC and W-2 filing deadline", wfc: "5.2" },
        { when: "Feb 15", what: "CPA packages delivered", wfc: "5.1" },
        { when: "Apr 15 · Jun 15 · Sep 15", what: "Estimated-tax reminders", wfc: "5.3" },
      ];
      return {
        stats: [
          { label: "Client deadlines", value: String(withDeadline.length), hint: "Next one per client" },
          { label: "Price reviews due", value: String(low.length), hint: `Effective rate under $${TARGET_RATE}/hr` },
          { label: "Active clients for year-end", value: String(by(["Active"]).length) },
          { label: "Year-end runs", value: String(runs.filter((r) => ["year-end", "1099", "quarterly"].includes(r.workflowId)).length) },
        ],
        side: <Card><SectionTitle>Season calendar</SectionTitle><ul className="space-y-2 text-sm">{calendar.map((c) => <li key={c.when + c.what}><b className="block text-xs text-ink-soft">{c.when} · {c.wfc}</b>{c.what}</li>)}</ul><p className="mt-2 text-[11px] text-ink-faint">Dates move to the next business day when they fall on a weekend or holiday; the Bot checks IRS.gov each year.</p></Card>,
        table: { title: "Next deadline per client", node: <Table rows={withDeadline} empty="No client deadlines." cols={[{ h: "Client", v: clientLink }, { h: "Deadline", v: (c) => c.nextDeadline.label }, { h: "Date", v: (c) => c.nextDeadline.date }, { h: "Stage", v: (c) => c.stage }]} /> },
      };
    }
    const paying = by(["Active", "Offboarding", "Onboarding"]);
    const rated = paying.filter((c) => c.effectiveRate !== null);
    const mrr = paying.reduce((a, c) => a + c.fee, 0);
    return {
      stats: [
        { label: "Monthly recurring", value: money(mrr), hint: `${paying.length} paying clients` },
        { label: "Average effective rate", value: rated.length ? `$${Math.round(rated.reduce((a, c) => a + (c.effectiveRate ?? 0), 0) / rated.length)}/hr` : "—", hint: `Target $${TARGET_RATE}/hr` },
        { label: "Below target", value: String(rated.filter((c) => (c.effectiveRate ?? 0) < TARGET_RATE).length) },
        { label: "Waiting in review queue", value: String(pending.length) },
      ],
      side: <Card><SectionTitle>Effective rate by client</SectionTitle><Bars items={rated.map((c) => ({ label: c.name, n: c.effectiveRate ?? 0 }))} /></Card>,
      table: { title: "Client profitability", node: <Table rows={paying} empty="No paying clients yet." cols={[{ h: "Client", v: clientLink }, { h: "Fee", v: (c) => `${money(c.fee)}/mo` }, { h: "Effective rate", v: (c) => (c.effectiveRate === null ? "—" : <span className={c.effectiveRate < TARGET_RATE ? "text-rose" : ""}>${c.effectiveRate}/hr</span>) }, { h: "Stage", v: (c) => c.stage }]} /> },
    };
  }, [group, clients, queue, runs]); // eslint-disable-line react-hooks/exhaustive-deps

  const lastRun = (id: string) => runs.find((r) => r.workflowId === id);
  const notReady = groupWfs.filter((w) => missingConnectors(w.id, states).some((m) => m.state !== "not_set_up"));

  return (
    <Frame header={<PageHeader title="Dashboard" subtitle="Each part of the practice, the work in it, and the Bots and apps behind each workflow" />}>
      <Tabs tabs={TABS} value={tab} onChange={setTab} />
      <div className="space-y-4 p-6">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{body.stats.map((s) => <Stat key={s.label} {...s} />)}</div>
        <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
          <Card className="p-0"><div className="px-4 pt-3"><SectionTitle>{body.table.title}</SectionTitle></div>{body.table.node}</Card>
          {body.side}
        </div>
        <Card className="p-0">
          <div className="flex items-center px-4 pt-3"><SectionTitle>Workflows in {groups.find((g) => g.id === group)?.name}</SectionTitle>
            {notReady.length > 0 && <span className="mb-2 ml-auto flex items-center gap-1 text-xs text-amber"><CircleAlert size={13} /> {notReady.length} need an app connected · <Link href="/settings?section=Connections" className="underline">Connections</Link></span>}
          </div>
          <Table rows={groupWfs} empty="" cols={[
            { h: "Workflow", v: (w) => <Link href={`/workflows/${w.id}`} className="font-medium hover:text-brand"><span className="text-ink-faint">{w.code}</span> {w.name}</Link> },
            { h: "Status", v: (w) => <Badge tone={wf[w.id]?.enabled ? "brand" : "neutral"}>{wf[w.id]?.enabled ? "On" : "Off"}</Badge> },
            { h: "Bot · skill", v: (w) => { const s = skillFor(w.id); return s ? <span className="text-xs"><b>{s.botName}</b><span className="block text-ink-faint">{s.slug}</span></span> : "—"; } },
            { h: "Apps it uses", v: (w) => <ConnectorChips wfId={w.id} states={states} /> },
            { h: "Last run", v: (w) => { const r = lastRun(w.id); return r ? <span className="text-xs">{r.outcome}<span className="block text-ink-faint">{r.started}</span></span> : <span className="text-xs text-ink-faint">Never</span>; } },
            { h: "", className: "text-right", v: (w) => <Link href={`/workflows/${w.id}?run=1`} className="inline-flex items-center gap-1 rounded-md border border-paper-line px-2 py-1 text-xs hover:bg-paper-sunk"><Play size={12} /> Run</Link> },
          ]} />
        </Card>
      </div>
    </Frame>
  );
}
