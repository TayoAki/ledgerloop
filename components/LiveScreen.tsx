"use client";

// Driving the Assistant's browser yourself. While you drive, the Assistant is paused and its own
// browser actions are refused; hand it back and it carries on. Your clicks, scrolling and typing go
// straight to the page. Nothing you type is saved, so this is where you sign in to a site yourself.
import { useCallback, useEffect, useRef, useState } from "react";
import { Hand, Loader2, MousePointer2 } from "lucide-react";
import { Button } from "@/components/ui";

type Frame = { image: string; width: number; height: number; at: number };
type Ev = Record<string, unknown>;

const mods = (e: { altKey: boolean; ctrlKey: boolean; metaKey: boolean; shiftKey: boolean }) => (e.altKey ? 1 : 0) | (e.ctrlKey || e.metaKey ? 2 : 0) | (e.shiftKey ? 8 : 0);
const keyOf = (e: React.KeyboardEvent) => (e.key === "Meta" ? { key: "Control", code: e.code === "MetaRight" ? "ControlRight" : "ControlLeft", windowsVirtualKeyCode: 17 } : { key: e.key, code: e.code, windowsVirtualKeyCode: e.keyCode });
const button = (b: number) => (b === 2 ? "right" : b === 1 ? "middle" : "left");

export default function LiveScreen({ firmId, bot = "assistant", onDone }: { firmId: string; bot?: string; onDone: () => void }) {
  const [frame, setFrame] = useState<Frame | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [handing, setHanding] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);
  const queue = useRef<Ev[]>([]);
  const lastMove = useRef(0);
  const base = `/api/assistant/${encodeURIComponent(firmId)}/control`;

  // New frames, about three times a second.
  useEffect(() => {
    let live = true, since = 0;
    const tick = async () => {
      try {
        const r = await fetch(`${base}?bot=${bot}&since=${since}`, { cache: "no-store" }).then((x) => x.json());
        if (!live) return;
        if (r.frame) { since = r.frame.at; setFrame(r.frame); }
        setProblem(r.problem ?? (r.driving ? null : r.holder === "bot" ? "Control went back to the Assistant." : null));
        if (!r.driving && r.holder === "bot") { onDone(); return; }
      } catch { /* try again */ }
      if (live) window.setTimeout(tick, 350);
    };
    void tick();
    return () => { live = false; };
  }, [base, bot, onDone]);

  // Input goes up in small batches.
  useEffect(() => {
    const id = window.setInterval(() => {
      if (!queue.current.length) return;
      const events = queue.current.splice(0, 60);
      void fetch(base, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "input", bot, events }) })
        .then((r) => (r.ok ? null : r.json().then((p) => setProblem(p.title ?? "That input didn't reach the page."))));
    }, 60);
    return () => window.clearInterval(id);
  }, [base, bot]);

  const at = useCallback((e: { clientX: number; clientY: number }) => {
    const img = imgRef.current;
    if (!img || !frame) return null;
    const r = img.getBoundingClientRect();
    return { x: Math.round(((e.clientX - r.left) / r.width) * frame.width), y: Math.round(((e.clientY - r.top) / r.height) * frame.height) };
  }, [frame]);
  const push = (e: Ev) => queue.current.push(e);
  const mouse = (event: "pressed" | "released" | "moved") => (e: React.MouseEvent) => {
    const p = at(e);
    if (!p) return;
    if (event === "moved") { if (Date.now() - lastMove.current < 80) return; lastMove.current = Date.now(); }
    if (event === "pressed") (e.currentTarget as HTMLElement).focus({ preventScroll: true });
    e.preventDefault();
    push({ type: "mouse", event, ...p, button: event === "moved" ? (e.buttons & 1 ? "left" : e.buttons & 2 ? "right" : "none") : button(e.button), buttons: e.buttons, clickCount: event === "moved" ? 0 : Math.max(1, Math.min(3, e.detail)), modifiers: mods(e) });
  };

  async function handBack() {
    setHanding(true);
    await fetch(base, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "release", bot }) }).catch(() => {});
    onDone();
  }

  return (
    <div className="fixed inset-0 z-[60] flex flex-col items-center justify-center bg-ink/60 p-6" role="dialog" aria-label="You're driving the Assistant's browser">
      <div className="flex w-full max-w-[1100px] items-center gap-3 rounded-t-xl bg-paper-card px-4 py-2.5">
        <MousePointer2 size={16} className="text-brand" />
        <div className="min-w-0 flex-1">
          <div className="text-sm font-semibold">You're driving. The Assistant is paused.</div>
          <div className="text-xs text-ink-soft">Click, scroll and type on the page below. Nothing you type is saved, so sign in to a site yourself here.</div>
        </div>
        <Button variant="primary" disabled={handing} onClick={handBack}><Hand size={14} /> {handing ? "Handing back…" : "Hand back to the Assistant"}</Button>
      </div>
      <div className="relative w-full max-w-[1100px] overflow-hidden rounded-b-xl bg-black">
        {frame ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img ref={imgRef} src={frame.image} alt="The Assistant's browser. You have control: click and type here." tabIndex={0} draggable={false}
            className="block w-full cursor-default select-none outline-none focus:ring-2 focus:ring-brand"
            onMouseDown={mouse("pressed")} onMouseUp={mouse("released")} onMouseMove={mouse("moved")} onContextMenu={(e) => e.preventDefault()}
            onWheel={(e) => { const p = at(e); if (p) push({ type: "wheel", ...p, deltaX: e.deltaX, deltaY: e.deltaY, modifiers: mods(e) }); }}
            onKeyDown={(e) => { if (e.key === "Escape") return; e.preventDefault(); push({ type: "key", event: "down", ...keyOf(e), ...([...e.key].length === 1 ? { text: e.key } : {}), modifiers: mods(e) }); }}
            onKeyUp={(e) => { e.preventDefault(); push({ type: "key", event: "up", ...keyOf(e), modifiers: mods(e) }); }}
            onPaste={(e) => { const t = e.clipboardData.getData("text"); if (t) { e.preventDefault(); push({ type: "text", text: t.slice(0, 4000) }); } }} />
        ) : (
          <div className="flex aspect-[16/10] items-center justify-center gap-2 text-sm text-white/70"><Loader2 size={16} className="animate-spin" /> Connecting to its screen…</div>
        )}
        {problem && <div className="absolute inset-x-0 bottom-0 bg-rose/90 px-3 py-1.5 text-xs text-white">{problem}</div>}
      </div>
    </div>
  );
}
