"use client";

// Connect the firm's Gmail and QuickBooks for its Bots. The sign-in happens at Google or Intuit
// through Composio, in a new tab; this screen waits, then checks the connection with OpenBot.
import { useCallback, useEffect, useRef, useState } from "react";
import { CircleCheck, CircleAlert, ExternalLink, Loader2 } from "lucide-react";
import { create } from "zustand";
import { Card, Button, Badge } from "@/components/ui";
import { useToast } from "@/components/ui/Toast";
import { useActiveFirm } from "@/lib/firm";

export type AppStatus = { key: string; name: string; blurb: string; enabled: boolean; connected: boolean; connectedAt: string | null; bots: string[]; error: string | null };
type Resp = { apps: AppStatus[]; canManage: boolean; connected?: boolean };

/** Shared so the bottom bar shows the same live status. */
export const useApps = create<{ firmId: string; data: Resp | null; state: "idle" | "loading" | "off" | "ok"; load: (firmId: string, force?: boolean) => Promise<void> }>((set, get) => ({
  firmId: "", data: null, state: "idle",
  load: async (firmId, force) => {
    if (!firmId || (!force && get().firmId === firmId && get().state !== "idle")) return;
    set({ firmId, state: "loading" });
    try {
      const r = await fetch(`/api/assistant/${encodeURIComponent(firmId)}/apps`, { cache: "no-store" });
      if (!r.ok) { set({ data: null, state: "off" }); return; }
      const body: Resp = await r.json();
      set(body.connected === false ? { data: null, state: "off" } : { data: body, state: "ok" });
    } catch { set({ data: null, state: "off" }); }
  },
}));

const BOT_NAMES: Record<string, string> = { "lead-desk": "Lead Desk", "sales-desk": "Sales Desk", "onboarding-desk": "Onboarding", "close-desk": "Close Desk", "year-end-desk": "Year-End", "firm-ops": "Firm Ops", checker: "Checker" };

export default function AppsSettings() {
  const firm = useActiveFirm();
  const { data, state, load } = useApps();
  const toast = useToast((s) => s.show);
  const [busy, setBusy] = useState<string | null>(null);
  const [waitingFor, setWaitingFor] = useState<string | null>(null);
  const stop = useRef(false);
  useEffect(() => { void load(firm.id, true); return () => { stop.current = true; }; }, [firm.id, load]);

  const act = useCallback(async (key: string, action: string) => {
    const r = await fetch(`/api/assistant/${encodeURIComponent(firm.id)}/apps/${key}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action }) });
    const body = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(body.title ?? `Failed (${r.status})`);
    return body;
  }, [firm.id]);

  async function enable(a: AppStatus) {
    setBusy(a.key);
    try { const r = await act(a.key, "enable"); toast(`${a.name} turned on for ${Object.values(r.given ?? {}).filter((n) => (n as number) > 0).length || "the"} Bots`); await load(firm.id, true); }
    catch (e) { toast((e as Error).message); } finally { setBusy(null); }
  }

  async function connect(a: AppStatus) {
    // Open the tab first, in the click, so the browser doesn't block it as a pop-up.
    const tab = window.open("about:blank", "_blank");
    setBusy(a.key);
    try {
      const r = await act(a.key, "connect");
      if (r.connected) { tab?.close(); toast(`${a.name} is already connected`); await load(firm.id, true); return; }
      if (tab) tab.location.href = r.authorizationUrl; else window.open(r.authorizationUrl, "_blank", "noopener");
      setWaitingFor(a.key); stop.current = false;
      const started = Date.now();
      while (!stop.current && Date.now() - started < 10 * 60_000) {
        await new Promise((res) => setTimeout(res, 3000));
        const c = await act(a.key, "confirm").catch(() => ({ connected: false }));
        if (c.connected) { try { tab?.close(); } catch { /* not ours to close */ } toast(`${a.name} connected`); break; }
      }
      await load(firm.id, true);
    } catch (e) { tab?.close(); toast((e as Error).message); }
    finally { setBusy(null); setWaitingFor(null); }
  }

  async function check(a: AppStatus) {
    setBusy(a.key);
    try { const c = await act(a.key, "confirm"); toast(c.connected ? `${a.name} is connected` : `${a.name} isn't connected`); await load(firm.id, true); }
    catch (e) { toast((e as Error).message); } finally { setBusy(null); }
  }

  async function disconnect(a: AppStatus) {
    if (!window.confirm(`Disconnect ${a.name}? The Bots stop working in it until you connect again.`)) return;
    setBusy(a.key);
    try { await act(a.key, "disconnect"); toast(`${a.name} disconnected`); await load(firm.id, true); }
    catch (e) { toast((e as Error).message); } finally { setBusy(null); }
  }

  if (state === "loading" || state === "idle") return <Card className="flex items-center gap-2 text-sm text-ink-soft"><Loader2 size={15} className="animate-spin" /> Checking your apps…</Card>;
  if (state === "off" || !data) return <Card className="text-sm text-ink-soft">Apps connect through the assistant, which isn&apos;t connected for {firm.name} yet.</Card>;

  return (
    <>
      {data.apps.map((a) => (
        <Card key={a.key} className="space-y-3">
          <div className="flex items-center gap-3">
            {a.connected ? <CircleCheck size={18} className="text-brand" /> : <CircleAlert size={18} className="text-amber" />}
            <div className="flex-1">
              <div className="font-medium">{a.name}</div>
              <div className="text-xs text-ink-soft">{a.blurb}</div>
            </div>
            <Badge>{a.connected ? "Connected" : a.enabled ? "Not connected" : "Off"}</Badge>
          </div>
          {a.enabled && a.bots.length > 0 && <div className="text-xs text-ink-soft">Used by: {a.bots.map((b) => BOT_NAMES[b] ?? b).join(", ")}</div>}
          {a.error && <div className="text-xs text-red-700">{a.error}</div>}
          {waitingFor === a.key && <div className="flex items-center gap-2 rounded-lg bg-brand-soft p-2.5 text-sm text-brand-deep"><Loader2 size={14} className="animate-spin" /> Finish signing in on the tab that opened. This updates by itself when you&apos;re done; if that tab ends on a page that won&apos;t load, just close it.</div>}
          {data.canManage ? (
            <div className="flex flex-wrap gap-2">
              {(!a.enabled || a.bots.length === 0) && <Button variant="primary" disabled={!!busy} onClick={() => enable(a)}>{busy === a.key ? "Turning on…" : "Turn on for the Bots"}</Button>}
              {a.enabled && !a.connected && <Button variant="primary" disabled={!!busy} onClick={() => connect(a)}><ExternalLink size={14} /> {waitingFor === a.key ? "Waiting…" : `Connect ${a.name}`}</Button>}
              {a.enabled && <Button disabled={!!busy} onClick={() => check(a)}>Check connection</Button>}
              {a.connected && <Button variant="ghost" disabled={!!busy} onClick={() => disconnect(a)}>Disconnect</Button>}
            </div>
          ) : <div className="text-xs text-ink-soft">The firm&apos;s owner or an admin connects apps.</div>}
        </Card>
      ))}
      <p className="text-xs text-ink-soft">Sign-in is handled by Composio, and your password never passes through LedgerLoop or the Bots. Each Bot gets only the actions its SOPs use, and the guardrails still block payments, deletes and sending email unattended.</p>
    </>
  );
}
