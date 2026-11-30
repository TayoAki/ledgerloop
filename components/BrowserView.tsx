"use client";

// What the Assistant's browser shows, refreshed every couple of seconds while you watch, and taking
// over from it: owners and admins can take the wheel (the Assistant pauses) and hand it back. When
// the Assistant asks for a person (a sign-in, a code), that shows here too.
import { useCallback, useEffect, useState } from "react";
import { Monitor, ChevronDown, ChevronRight, MousePointer2, Hand } from "lucide-react";
import { cn } from "@/lib/cn";
import { useActiveFirm } from "@/lib/firm";
import LiveScreen from "@/components/LiveScreen";

type Shot = { open: boolean; url?: string; capturedAt?: string; image?: string };

export default function BrowserView({ firmId, bot = "assistant", working, start = false }: { firmId: string; bot?: string; working: boolean; start?: boolean }) {
  const [shown, setShown] = useState(start);
  const [shot, setShot] = useState<Shot | null>(null);
  const firm = useActiveFirm();
  const admin = firm.role !== "member";
  const [ctl, setCtl] = useState<{ holder: string; asked: string | null; driving: boolean; someoneElse: boolean } | null>(null);
  const [drive, setDrive] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const loadCtl = useCallback(() => fetch(`/api/assistant/${encodeURIComponent(firmId)}/control?bot=${bot}&since=${Date.now()}`, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((c) => c && setCtl(c)).catch(() => {}), [firmId, bot]);
  useEffect(() => { void loadCtl(); const id = window.setInterval(loadCtl, 4000); return () => window.clearInterval(id); }, [loadCtl]);
  async function take() {
    setBusy(true); setErr(null);
    const r = await fetch(`/api/assistant/${encodeURIComponent(firmId)}/control`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "take", bot }) });
    setBusy(false);
    if (r.ok) setDrive(true); else setErr((await r.json().catch(() => ({}))).title ?? "Couldn't take control.");
  }
  useEffect(() => { if (start) setShown(true); }, [start]);
  useEffect(() => {
    let live = true;
    const load = () => fetch(`/api/assistant/${encodeURIComponent(firmId)}/screen?bot=${bot}`, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((s) => live && s && setShot(s)).catch(() => {});
    void load();
    // Every 2 s while it's working and you're watching; otherwise every 15 s, to notice it opening.
    const id = window.setInterval(load, shown && working ? 2000 : 15000);
    return () => { live = false; window.clearInterval(id); };
  }, [firmId, bot, shown, working]);
  const asked = ctl?.asked;
  if (!shot?.open && !asked) return null;
  const view: Shot = shot ?? { open: false };
  const age = view.capturedAt ? Math.max(0, Math.round((Date.now() - Date.parse(view.capturedAt)) / 1000)) : null;
  return (
    <div className="border-b border-paper-line" aria-label="The Assistant's browser">
      {drive && <LiveScreen firmId={firmId} bot={bot} onDone={() => { setDrive(false); void loadCtl(); }} />}
      {asked && (
        <div className="flex items-center gap-2 bg-amber-soft px-4 py-2 text-xs" role="alert">
          <Hand size={13} className="shrink-0 text-amber" /><span className="flex-1"><b>The Assistant needs you:</b> {asked}</span>
          {admin && <button type="button" disabled={busy} onClick={take} className="rounded bg-amber px-2 py-1 font-medium text-white">Take over</button>}
        </div>
      )}
      <button type="button" onClick={() => setShown((v) => !v)} className="flex w-full items-center gap-2 px-4 py-2 text-left text-xs text-ink-soft hover:bg-paper-sunk">
        {shown ? <ChevronDown size={13} /> : <ChevronRight size={13} />}<Monitor size={13} />
        <span className="font-medium text-ink">Its browser</span>
        <span className="min-w-0 flex-1 truncate">{view.url}</span>
        {working && <span className="flex items-center gap-1 text-brand"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-brand" />live</span>}
      </button>
      {shown && admin && (
        <div className="flex items-center gap-2 px-4 pb-2 text-xs">
          {ctl?.someoneElse ? <span className="text-ink-soft">Someone else is driving it right now.</span>
            : ctl?.driving ? <button type="button" onClick={() => setDrive(true)} className="inline-flex items-center gap-1 rounded-md bg-brand px-2 py-1 font-medium text-white"><MousePointer2 size={12} /> Back to driving</button>
            : <button type="button" disabled={busy} onClick={take} className="inline-flex items-center gap-1 rounded-md border border-brand px-2 py-1 font-medium text-brand"><MousePointer2 size={12} /> {busy ? "Taking control…" : "Take control"}</button>}
          <span className="text-ink-faint">The Assistant pauses while you drive.</span>
          {err && <span className="text-rose">{err}</span>}
        </div>
      )}
      {shown && view.image && (
        <div className="px-4 pb-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={view.image} alt={`What the Assistant's browser shows: ${view.url}`} className={cn("w-full rounded-lg border border-paper-line", !working && "opacity-90")} />
          <div className="mt-1 text-[11px] text-ink-faint">{age === null ? "" : age < 5 ? "Just now" : age < 120 ? `${age}s ago` : `${Math.round(age / 60)} min ago`}{admin ? " · take control to click and type" : " · a view only"}</div>
        </div>
      )}
    </div>
  );
}
