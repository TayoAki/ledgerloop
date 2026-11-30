"use client";

// The firms the signed-in person belongs to, as the server reports them, and which one is open.
// Every record in the cockpit belongs to the open firm; the server checks membership on every call.

import { create } from "zustand";

export type DataSourceKind = "hosted" | "openbot";
export type FirmRole = "owner" | "admin" | "member";

export interface Firm {
  id: string;
  name: string;
  slug: string;
  role: FirmRole;
  plan: "owner" | "solo" | "practice" | "firm";
  planName: string;
  status: string;
  trialEndsAt: string | null;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  timezone: string;
  about?: string;
  sampleData: boolean;
  pack: string;
  dataSource: DataSourceKind;
  openbotOrgId: string;
  openbotPersonId: string;
  canWrite: boolean;
  hasBilling: boolean;
  usage: { clients: number; clientLimit: number | null; seats: number; seatLimit: number | null };
  createdAt: string;
}

export interface Me { id: string; email: string; name: string | null }

interface FirmStore {
  me: Me | null;
  firms: Firm[];
  activeFirmId: string;
  init: (me: Me, firms: Firm[]) => void;
  setFirms: (firms: Firm[]) => void;
  setActive: (id: string) => void;
  refresh: () => Promise<void>;
  updateFirm: (id: string, patch: Partial<Pick<Firm, "name" | "timezone" | "about" | "dataSource" | "openbotOrgId" | "openbotPersonId">>) => Promise<string | null>;
  createFirm: (name: string, sampleData?: boolean) => Promise<{ id?: string; error?: string }>;
}

const ACTIVE_KEY = (userId: string) => `ledgerloop:active-firm:${userId}`;
const read = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } };

export async function api<T = unknown>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { ...init, headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) } });
  if (res.status === 204) return undefined as T;
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(body.title ?? res.statusText), { status: res.status });
  return body as T;
}

export const useFirms = create<FirmStore>()((set, get) => ({
  me: null,
  firms: [],
  activeFirmId: "",
  init: (me, firms) => {
    // A link such as /?firm=<id> (after creating a firm or choosing a plan) opens that firm.
    const fromUrl = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("firm") : null;
    const saved = fromUrl && firms.some((f) => f.id === fromUrl) ? fromUrl : read(ACTIVE_KEY(me.id));
    if (fromUrl) write(ACTIVE_KEY(me.id), fromUrl);
    const active = firms.find((f) => f.id === saved)?.id ?? firms[0]?.id ?? "";
    set({ me, firms, activeFirmId: active });
  },
  setFirms: (firms) => set({ firms }),
  setActive: (id) => {
    const me = get().me;
    if (me) write(ACTIVE_KEY(me.id), id);
    set({ activeFirmId: id });
  },
  refresh: async () => {
    const r = await api<{ firms: Firm[] }>("/api/me");
    set({ firms: r.firms });
  },
  updateFirm: async (id, patch) => {
    // Show the change at once; the server's answer replaces it.
    set((s) => ({ firms: s.firms.map((f) => (f.id === id ? { ...f, ...patch } : f)) }));
    try {
      const r = await api<{ firms: Firm[] }>(`/api/firms/${id}`, { method: "PATCH", body: JSON.stringify(patch) });
      set({ firms: r.firms });
      return null;
    } catch (e) {
      await get().refresh().catch(() => {});
      return (e as Error).message;
    }
  },
  createFirm: async (name, sampleData = false) => {
    try {
      const r = await api<{ id: string; firms: Firm[] }>("/api/firms", { method: "POST", body: JSON.stringify({ name, sampleData }) });
      set({ firms: r.firms });
      return { id: r.id };
    } catch (e) { return { error: (e as Error).message }; }
  },
}));

const EMPTY: Firm = {
  id: "", name: "", slug: "", role: "member", plan: "solo", planName: "Solo", status: "trialing", trialEndsAt: null, currentPeriodEnd: null,
  cancelAtPeriodEnd: false, timezone: "America/New_York", sampleData: false, pack: "bookkeeping", dataSource: "hosted", openbotOrgId: "", openbotPersonId: "",
  canWrite: false, hasBilling: false, usage: { clients: 0, clientLimit: null, seats: 1, seatLimit: null }, createdAt: "",
};

export const useActiveFirm = () => useFirms((s) => s.firms.find((f) => f.id === s.activeFirmId) ?? s.firms[0] ?? EMPTY);

/** Each firm's records are stored under their own key on the server. */
export const firmStorageKey = (firmId: string) => `ledgerloop:${firmId}`;
export const firmIdFromKey = (key: string) => key.replace(/^ledgerloop:/, "");
