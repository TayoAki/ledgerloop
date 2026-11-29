"use client";

// Zustand storage that keeps each firm's records on the server. Saves are batched (a burst of
// edits becomes one request) and flushed when the tab closes. If the server refuses a save, for
// example because the trial ended or the plan's client limit was reached, the firm's records are
// reloaded from the server so the screen never shows something that wasn't saved.
import type { StateStorage } from "zustand/middleware";
import { firmIdFromKey } from "@/lib/firm";

type Listener = (e: { kind: "saving" | "saved" | "refused" | "offline"; message?: string; firmId: string }) => void;
const listeners = new Set<Listener>();
export const onSync = (l: Listener) => { listeners.add(l); return () => { listeners.delete(l); }; };
const emit: Listener = (e) => listeners.forEach((l) => l(e));

const pending = new Map<string, string>();
// The last copy the server holds for each firm, in a key-order-independent form. A save that
// matches it is skipped, so opening a firm or flipping a screen-only flag sends nothing.
const lastSaved = new Map<string, string>();
const stable = (v: unknown): string =>
  Array.isArray(v) ? `[${v.map(stable).join(",")}]`
  : v && typeof v === "object" ? `{${Object.keys(v as object).sort().map((k) => `${JSON.stringify(k)}:${stable((v as Record<string, unknown>)[k])}`).join(",")}}`
  : JSON.stringify(v ?? null);
const fingerprint = (value: string) => stable(JSON.parse(value).state);
let timer: ReturnType<typeof setTimeout> | null = null;
let refusedHandler: ((firmId: string) => void) | null = null;
export const onRefused = (h: (firmId: string) => void) => { refusedHandler = h; };

async function put(firmId: string, value: string, keepalive = false) {
  const state = JSON.parse(value).state;
  emit({ kind: "saving", firmId });
  try {
    const res = await fetch(`/api/firms/${encodeURIComponent(firmId)}/state`, {
      method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ data: state }), keepalive,
    });
    if (res.ok) {
      const k = `ledgerloop:${firmId}`;
      lastSaved.set(k, fingerprint(value));
      if (unsent(k) === value) forget(k);
      return emit({ kind: "saved", firmId });
    }
    forget(`ledgerloop:${firmId}`);
    const p = await res.json().catch(() => ({}));
    emit({ kind: "refused", firmId, message: p.title ?? `Not saved (${res.status})` });
    refusedHandler?.(firmId);
  } catch {
    emit({ kind: "offline", firmId, message: "Couldn't reach the server. Your last change isn't saved." });
  }
}

// What the last read of each firm returned. Nothing is ever saved for a firm until a read of it
// has succeeded, so a failed or interrupted load can't be mistaken for an empty firm and saved over it.
export type LoadResult = "data" | "empty" | "error";
const loaded = new Map<string, LoadResult>();
export const loadResult = (key: string) => loaded.get(key);

// Saves for one firm go out one at a time, in order, so an older save can never land after a newer one.
const chain = new Map<string, Promise<void>>();

export async function flush(keepalive = false) {
  if (timer) { clearTimeout(timer); timer = null; }
  const jobs = [...pending.entries()];
  pending.clear();
  await Promise.all(jobs.map(([k, v]) => {
    const next = (chain.get(k) ?? Promise.resolve()).then(() => put(firmIdFromKey(k), v, keepalive));
    chain.set(k, next);
    return next;
  }));
}

// A change made just before a reload may still be in flight when the next page asks for the
// firm's records. Unsent changes are kept in this tab and win over the server copy on next load.
const TAB = (k: string) => `ll-unsent:${k}`;
const keep = (k: string, v: string) => { try { sessionStorage.setItem(TAB(k), v); } catch { /* ignore */ } };
const forget = (k: string) => { try { sessionStorage.removeItem(TAB(k)); } catch { /* ignore */ } };
const unsent = (k: string) => { try { return sessionStorage.getItem(TAB(k)); } catch { return null; } };

if (typeof window !== "undefined") window.addEventListener("pagehide", () => { void flush(true); });

export const remoteStorage: StateStorage = {
  async getItem(name) {
    await flush();
    loaded.delete(name);
    const waiting = unsent(name);
    if (waiting) {
      loaded.set(name, "data");
      // Send it now and show it: it is newer than anything the server has.
      pending.set(name, waiting);
      void flush();
      return waiting;
    }
    let data: unknown;
    try {
      const res = await fetch(`/api/firms/${encodeURIComponent(firmIdFromKey(name))}/state`, { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      ({ data } = await res.json());
    } catch (e) {
      loaded.set(name, "error");
      throw e;
    }
    if (!data) { lastSaved.delete(name); loaded.set(name, "empty"); return null; }
    loaded.set(name, "data");
    const value = JSON.stringify({ state: data, version: 2 });
    lastSaved.set(name, fingerprint(value));
    return value;
  },
  setItem(name, value) {
    if (!firmIdFromKey(name) || name === "ledgerloop:none") return;
    const l = loaded.get(name);
    if (l !== "data" && l !== "empty") return; // never write before a good read
    if (lastSaved.get(name) === fingerprint(value)) { pending.delete(name); return; }
    pending.set(name, value);
    keep(name, value);
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => { void flush(); }, 250);
  },
  removeItem() { /* records are never deleted from the browser */ },
};
