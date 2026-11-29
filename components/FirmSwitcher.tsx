"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Plus, LogOut, CreditCard } from "lucide-react";
import { useActiveFirm, useFirms } from "@/lib/firm";

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "LL";

/** The firm badge at the top of the left rail: switch firms, add one, billing, sign out. */
export default function FirmSwitcher() {
  const firm = useActiveFirm();
  const firms = useFirms((s) => s.firms);
  const me = useFirms((s) => s.me);
  const [open, setOpen] = useState(false);
  const badge = "mb-3 flex h-9 w-9 items-center justify-center rounded-lg bg-brand text-sm font-bold text-white";
  return (
    <div className="relative">
      <button type="button" aria-label="Switch firm" title={firm.name} className={badge} onClick={() => setOpen((v) => !v)}>{initials(firm.name)}</button>
      {open && (
        <div className="absolute left-11 top-0 z-50 w-64 rounded-lg border border-paper-line bg-paper-card p-1 shadow-lg" onMouseLeave={() => setOpen(false)}>
          <div className="truncate px-2 py-1 text-[11px] text-ink-soft">{me?.email}</div>
          <div className="px-2 pt-1 text-[11px] uppercase tracking-wide text-ink-soft">Firms</div>
          {firms.map((f) => (
            <button key={f.id} type="button" className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-paper-sunk"
              onClick={() => { useFirms.getState().setActive(f.id); setOpen(false); }}>
              <span className="flex h-6 w-6 items-center justify-center rounded bg-paper-sunk text-[10px] font-bold">{initials(f.name)}</span>
              <span className="flex-1 truncate">{f.name}</span>
              <span className="text-[10px] text-ink-soft">{f.planName}</span>
              {f.id === firm.id && <Check size={14} className="text-brand" />}
            </button>
          ))}
          <div className="mt-1 border-t border-paper-line pt-1">
            <Link href="/onboarding?another=1" className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-sm text-brand hover:bg-paper-sunk"><Plus size={14} /> Add a firm</Link>
            {firm.role === "owner" && firm.plan !== "owner" && <Link href="/billing" className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-paper-sunk"><CreditCard size={14} /> Billing</Link>}
            <form action="/api/auth/signout" method="post" onSubmit={async (e) => {
              e.preventDefault();
              const { csrfToken } = await fetch("/api/auth/csrf").then((r) => r.json());
              const body = new URLSearchParams({ csrfToken, callbackUrl: "/login" });
              await fetch("/api/auth/signout", { method: "POST", body, headers: { "Content-Type": "application/x-www-form-urlencoded" } });
              window.location.href = "/login";
            }}>
              <button type="submit" className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-paper-sunk"><LogOut size={14} /> Sign out</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
