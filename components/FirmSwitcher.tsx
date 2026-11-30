"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Plus, ChevronsUpDown } from "lucide-react";
import { useActiveFirm, useFirms } from "@/lib/firm";
import { useDefs } from "@/lib/defs";
import { cn } from "@/lib/cn";

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "LL";

/** The business at the top of the left rail: which one you're in, and switching or adding one.
 *  Settings, billing and sign-out are in the account menu at the bottom. */
export default function FirmSwitcher({ compact = false }: { compact?: boolean }) {
  const firm = useActiveFirm();
  const firms = useFirms((s) => s.firms);
  const product = useDefs().product;
  const [open, setOpen] = useState<{ left: number; top: number } | null>(null);
  return (
    <div className="relative mb-2">
      <button type="button" aria-label="Switch firm" title={firm.name} onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); setOpen((v) => (v ? null : { left: r.right + 8, top: r.top })); }}
        className={cn("flex items-center gap-2.5 rounded-lg text-left hover:bg-paper-sunk", compact ? "h-10 w-10 justify-center" : "w-full p-1")}>
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand text-sm font-bold text-white">{initials(firm.name)}</span>
        {!compact && <>
          <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{firm.name}</span><span className="block truncate text-[11px] text-ink-faint">{product}</span></span>
          <ChevronsUpDown size={14} className="shrink-0 text-ink-faint" />
        </>}
      </button>
      {open && (
        <div style={{ left: open.left, top: open.top }} className="fixed z-50 w-64 rounded-lg border border-paper-line bg-paper-card p-1 shadow-lg" onMouseLeave={() => setOpen(null)}>
          <div className="px-2 pt-1 text-[11px] uppercase tracking-wide text-ink-soft">Your businesses</div>
          {firms.map((f) => (
            <button key={f.id} type="button" className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-paper-sunk"
              onClick={() => { useFirms.getState().setActive(f.id); setOpen(null); }}>
              <span className="flex h-6 w-6 items-center justify-center rounded bg-paper-sunk text-[10px] font-bold">{initials(f.name)}</span>
              <span className="flex-1 truncate">{f.name}</span>
              <span className="text-[10px] text-ink-soft">{f.planName}</span>
              {f.id === firm.id && <Check size={14} className="text-brand" />}
            </button>
          ))}
          <div className="mt-1 border-t border-paper-line pt-1">
            <Link href="/onboarding?another=1" className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-sm text-brand hover:bg-paper-sunk"><Plus size={14} /> Add a business</Link>
          </div>
        </div>
      )}
    </div>
  );
}
