"use client";

import Link from "next/link";
import { ShieldAlert, Clock, Plug } from "lucide-react";
import { Frame, PageHeader, SidebarHeader } from "@/components/shell";
import { Card, Badge, Empty } from "@/components/ui";
import { useStore } from "@/lib/store";

export default function AlertsPage() {
  const queue = useStore((s) => s.queue);
  const clients = useStore((s) => s.clients);
  const items = queue.filter((q) => q.status === "pending" && (q.urgency === "now" || q.kind === "Fraud flag"));
  const alerts = [
    ...items.map((q) => ({
      icon: q.kind === "Fraud flag" ? ShieldAlert : Clock, tone: q.kind === "Fraud flag" ? ("rose" as const) : ("amber" as const),
      title: `${q.kind === "Fraud flag" ? "Possible payment fraud" : q.due} — ${clients.find((c) => c.id === q.clientId)?.name}`,
      body: q.title, href: `/?item=${q.id}`, when: q.urgency === "now" ? "Now" : "Today",
    })),
    { icon: Plug, tone: "amber" as const, title: "Dext connection needs re-authorization", body: "Receipt capture paused for 2 clients until reconnected.", href: "/settings", when: "Yesterday" },
  ];
  return (
    <Frame
      sidebar={<><SidebarHeader title="Alerts" subtitle="Hard deadlines, fraud flags, broken connections" /><div className="p-4 text-sm text-ink-soft">Alerts also go to your phone when an item needs you now.</div></>}
      header={<PageHeader title="Alerts" subtitle={`${alerts.length} need attention`} />}
    >
      <div className="max-w-3xl p-6">
        {alerts.length === 0 && <Empty title="All clear" body="No deadlines or flags right now." />}
        {alerts.map((a) => (
          <Link key={a.title + a.body} href={a.href}>
            <Card className="mb-2.5 flex items-start gap-3 hover:border-brand">
              <a.icon size={18} className={a.tone === "rose" ? "text-rose" : "text-amber"} />
              <div className="flex-1"><div className="text-sm font-medium">{a.title}</div><div className="text-xs text-ink-soft">{a.body}</div></div>
              <Badge tone={a.tone}>{a.when}</Badge>
            </Card>
          </Link>
        ))}
      </div>
    </Frame>
  );
}
