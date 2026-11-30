// Taking over the Assistant's browser. OpenBot streams the screen over a WebSocket and takes a
// person's mouse and keys back the same way, but OpenBot is private, so this server holds that
// connection for the person and relays it: frames come down by polling, input goes up by POST.
// Everything is per firm; the connection closes when control is handed back, or after a minute
// with nobody watching. Typed text passes straight through and is never stored or logged.
import WebSocket from "ws";
import type { OpenBotTarget } from "./openbot";

type Live = { ws: WebSocket; frame: { data: string; width: number; height: number; at: number } | null; seen: number; problem: string | null; bot: string; who: string };
const g = globalThis as unknown as { __llLive?: Map<string, Live> };
const lives = (g.__llLive ??= new Map());
const IDLE_MS = 60_000;

const key = (firmId: string, bot: string) => `${firmId}:${bot}`;

/** Open (or reuse) the live screen for a person who holds control. */
export function openLive(firmId: string, bot: string, who: string, t: OpenBotTarget): Live {
  const k = key(firmId, bot);
  const old = lives.get(k);
  if (old && old.ws.readyState <= WebSocket.OPEN) { old.seen = Date.now(); return old; }
  const url = `${t.base.replace(/^http/, "ws")}/computers/${encodeURIComponent(bot)}/screen`;
  const ws = new WebSocket(url, { headers: t.headers });
  const live: Live = { ws, frame: null, seen: Date.now(), problem: null, bot, who };
  ws.on("message", (raw) => {
    let m: { type?: string; data?: string; width?: number; height?: number; error?: string; confirmFrames?: boolean };
    try { m = JSON.parse(String(raw)); } catch { return; }
    if (m.type === "hello") ws.send(JSON.stringify({ type: "view-size", width: 1280, height: 800 }));
    else if (m.type === "frame" && typeof m.data === "string" && m.data.length < 2e7) {
      live.frame = { data: m.data, width: m.width ?? 1280, height: m.height ?? 800, at: Date.now() };
      ws.send('{"type":"frame-received"}'); // OpenBot sends the next frame once this one is confirmed
    } else if (m.type === "error" || m.type === "input-error") live.problem = m.error ?? "The screen had a problem.";
  });
  ws.on("error", (e) => { live.problem = `The live screen didn't connect: ${e.message}`; });
  ws.on("close", () => { if (lives.get(k) === live) lives.delete(k); });
  lives.set(k, live);
  return live;
}

export function getLive(firmId: string, bot: string): Live | undefined {
  const l = lives.get(key(firmId, bot));
  if (l) l.seen = Date.now();
  return l;
}

export function closeLive(firmId: string, bot: string) {
  const l = lives.get(key(firmId, bot));
  lives.delete(key(firmId, bot));
  try { l?.ws.close(); } catch { /* already closed */ }
}

/** Mouse, keys, wheel and pasted text, in OpenBot's own shapes; anything else is dropped. */
export type ScreenInput =
  | { type: "mouse"; event: "pressed" | "released" | "moved"; x: number; y: number; button: "left" | "right" | "middle" | "none"; buttons: number; clickCount: number; modifiers: number }
  | { type: "wheel"; x: number; y: number; deltaX: number; deltaY: number; modifiers: number }
  | { type: "key"; event: "down" | "up"; key: string; code: string; windowsVirtualKeyCode?: number; text?: string; modifiers: number }
  | { type: "text"; text: string };

export function sendInput(l: Live, events: ScreenInput[]) {
  if (l.ws.readyState !== WebSocket.OPEN) return false;
  for (const e of events) l.ws.send(JSON.stringify(e));
  return true;
}

// Close connections nobody is looking at.
const sweeper = setInterval(() => {
  for (const [k, l] of lives) if (Date.now() - l.seen > IDLE_MS) { lives.delete(k); try { l.ws.close(); } catch { /* closed */ } }
}, 15_000);
(sweeper as { unref?: () => void }).unref?.();
