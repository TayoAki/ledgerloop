"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { create } from "zustand";
import { Search, Workflow, Users, Inbox, FileText } from "lucide-react";
import { useWorkflows } from "@/lib/defs";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/cn";

export const useSearch = create<{ open: boolean; setOpen: (v: boolean) => void }>((set) => ({ open: false, setOpen: (open) => set({ open }) }));

export default function SearchPalette() {
  const workflows = useWorkflows();
  const { open, setOpen } = useSearch();
  const [q, setQ] = useState("");
  const [idx, setIdx] = useState(0);
  const router = useRouter();
  const clients = useStore((s) => s.clients);
  const queue = useStore((s) => s.queue);

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setOpen(true); }
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [setOpen]);

  useEffect(() => { if (open) { setQ(""); setIdx(0); } }, [open]);

  const results = useMemo(() => {
    const t = q.trim().toLowerCase();
    const all = [
      ...workflows.map((w) => ({ type: "Workflow", icon: Workflow, label: `${w.code} ${w.name}`, sub: w.trigger, href: `/workflows/${w.id}` })),
      ...clients.map((c) => ({ type: "Client", icon: Users, label: c.name, sub: `${c.stage} · ${c.niche}`, href: `/clients/${c.id}` })),
      ...queue.filter((x) => x.status !== "done").map((x) => ({ type: x.status === "waiting" ? "Waiting on client" : "Review item", icon: Inbox, label: x.title, sub: x.summary, href: `/?item=${x.id}` })),
      ...[["Review queue", "/"], ["Workflow map", "/workflows"], ["Client pipeline", "/clients"], ["Settings", "/settings"], ["SOPs & docs", "/docs"]].map(([l, h]) => ({ type: "Page", icon: FileText, label: l, sub: "", href: h })),
    ];
    return (t ? all.filter((r) => (r.label + " " + r.sub).toLowerCase().includes(t)) : all.filter((r) => r.type !== "Workflow")).slice(0, 9);
  }, [q, clients, queue]);

  if (!open) return null;
  const go = (href: string) => { setOpen(false); router.push(href); };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-ink/30 p-4 pt-[12vh]" onMouseDown={() => setOpen(false)}>
      <div className="w-full max-w-xl overflow-hidden rounded-xl border border-paper-line bg-paper-card shadow-xl" onMouseDown={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-2 border-b border-paper-line px-4">
          <Search size={16} className="text-ink-faint" />
          <input
            autoFocus
            value={q}
            onChange={(e) => { setQ(e.target.value); setIdx(0); }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") { e.preventDefault(); setIdx((i) => Math.min(i + 1, results.length - 1)); }
              if (e.key === "ArrowUp") { e.preventDefault(); setIdx((i) => Math.max(i - 1, 0)); }
              if (e.key === "Enter" && results[idx]) go(results[idx].href);
            }}
            placeholder="Search workflows, clients, review items…"
            aria-label="Search"
            className="h-12 flex-1 bg-transparent text-sm outline-none"
          />
          <kbd className="rounded border border-paper-line px-1.5 text-[10px] text-ink-faint">Esc</kbd>
        </div>
        <div className="max-h-96 overflow-y-auto p-1.5">
          {results.length === 0 && <div className="p-6 text-center text-sm text-ink-soft">No matches.</div>}
          {results.map((r, i) => (
            <button key={r.type + r.href + r.label} type="button" onMouseEnter={() => setIdx(i)} onClick={() => go(r.href)}
              className={cn("flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left", i === idx && "bg-paper-sunk")}>
              <r.icon size={15} className="shrink-0 text-ink-faint" />
              <span className="min-w-0 flex-1"><span className="block truncate text-sm">{r.label}</span>{r.sub && <span className="block truncate text-xs text-ink-faint">{r.sub}</span>}</span>
              <span className="shrink-0 text-[10px] uppercase tracking-wide text-ink-faint">{r.type}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
