"use client";

// What a workflow's Bot follows and uses: its SOP skill and the connectors behind its tools,
// each with whether it's ready right now.
import { useEffect } from "react";
import Link from "next/link";
import { CircleCheck, CircleAlert, CircleDashed, Sparkles } from "lucide-react";
import { Card, SectionTitle, Badge } from "@/components/ui";
import { useActiveFirm } from "@/lib/firm";
import { useApps } from "@/components/AppsSettings";
import { connectorsFor, skillFor, type ConnectorKey } from "@/lib/connectors";
import { cn } from "@/lib/cn";

export type ConnState = "connected" | "not_connected" | "not_set_up" | "offline";

/** Live readiness of each connector for the open firm. */
export function useConnectorStates(): Record<ConnectorKey, ConnState> {
  const firm = useActiveFirm();
  const { data, state, load } = useApps();
  useEffect(() => { if (firm.id) void load(firm.id); }, [firm.id, load]);
  const apps = data?.apps ?? [];
  const app = (k: string): ConnState => {
    if (state !== "ok") return "offline";
    const a = apps.find((x) => x.key === k);
    return a?.connected ? "connected" : "not_connected";
  };
  return {
    gmail: app("gmail"),
    quickbooks: app("quickbooks"),
    drive: state === "ok" ? "not_set_up" : "offline",
    research: state === "ok" ? "connected" : "offline",
  };
}

const LABEL: Record<ConnState, string> = { connected: "Ready", not_connected: "Not connected", not_set_up: "Not set up yet", offline: "Assistant offline" };

function Icon({ s, size = 12 }: { s: ConnState; size?: number }) {
  if (s === "connected") return <CircleCheck size={size} className="text-brand" />;
  if (s === "not_set_up") return <CircleDashed size={size} className="text-ink-faint" />;
  return <CircleAlert size={size} className="text-amber" />;
}

/** One small badge per connector the workflow's Bot uses. */
export function ConnectorChips({ wfId, states }: { wfId: string; states: Record<ConnectorKey, ConnState> }) {
  const cs = connectorsFor(wfId);
  if (!cs.length) return <span className="text-xs text-ink-faint">No apps</span>;
  return (
    <span className="flex flex-wrap gap-1">
      {cs.map((c) => (
        <span key={c.key} title={`${c.name}: ${LABEL[states[c.key]]}`} className={cn("inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[11px]", states[c.key] === "connected" ? "border-brand/30 text-ink" : "border-paper-line text-ink-soft")}>
          <Icon s={states[c.key]} size={11} /> {c.name}
        </span>
      ))}
    </span>
  );
}

/** Which connectors are missing, for warnings and for telling the Bot. */
export function missingConnectors(wfId: string, states: Record<ConnectorKey, ConnState>) {
  return connectorsFor(wfId).filter((c) => states[c.key] !== "connected").map((c) => ({ name: c.name, state: states[c.key] }));
}

/** The full card on a workflow page: Bot, skill, and the tools under each connector. */
export function BotToolsCard({ wfId }: { wfId: string }) {
  const skill = skillFor(wfId);
  const states = useConnectorStates();
  if (!skill) return null;
  const cs = connectorsFor(wfId);
  return (
    <Card className="space-y-4">
      <div className="flex items-center gap-2"><Sparkles size={15} className="text-brand" /><SectionTitle>Who runs it, and with what</SectionTitle></div>
      <div className="text-sm">
        <b>{skill.botName}</b> runs this with {skill.custom ? <>the skill written for it, <b>{skill.title}</b></> : <>its <b>{skill.title}</b> skill <code className="text-xs text-ink-soft">({skill.slug})</code></>}.
        {!skill.custom && <p className="mt-1 text-ink-soft">{skill.instructions}</p>}
      </div>
      <div className="space-y-3">
        {cs.map((c) => (
          <div key={c.key} className="rounded-lg border border-paper-line p-3">
            <div className="flex items-center gap-2 text-sm font-medium">
              <Icon s={states[c.key]} size={15} /> {c.name}
              <Badge tone={states[c.key] === "connected" ? "brand" : "amber"}>{LABEL[states[c.key]]}</Badge>
              {states[c.key] === "not_connected" && <Link href="/settings?section=Connections" className="ml-auto text-xs font-normal text-brand">Connect →</Link>}
            </div>
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {c.tools.map((t) => (
                <li key={t.ref} title={t.ref} className="rounded bg-paper-sunk px-1.5 py-0.5 text-[11px] text-ink-soft">{t.name}{t.changes && <span className="text-amber"> · asks first</span>}</li>
              ))}
            </ul>
          </div>
        ))}
        {cs.length === 0 && <p className="text-sm text-ink-soft">This workflow&apos;s skill uses no apps.</p>}
      </div>
      <p className="text-xs text-ink-soft">Tools marked “asks first” change something, so the Bot stops for your approval before using them. Anything that moves money, files with an agency or deletes is blocked by the guardrails whatever the skill says.</p>
    </Card>
  );
}
