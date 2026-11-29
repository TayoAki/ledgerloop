"use client";

import Link from "next/link";
import { useState } from "react";
import { SidebarHeader } from "@/components/shell";
import { stages } from "@/data/firm";
import { useStore } from "@/lib/store";
import { Plus } from "lucide-react";
import NewClientModal from "@/components/NewClientModal";
import { cn } from "@/lib/cn";

export default function ClientSidebar({ activeId }: { activeId?: string }) {
  const [q, setQ] = useState("");
  const [modal, setModal] = useState<"lead" | "client" | null>(null);
  const clients = useStore((s) => s.clients);
  const list = clients.filter((c) => c.name.toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <SidebarHeader title="Clients" subtitle={`${clients.filter((c) => c.stage === "Active").length} active · ${clients.length} total`} />
      <div className="flex gap-2 px-3 pt-3">
        <button type="button" onClick={() => setModal("lead")} className="flex h-8 flex-1 items-center justify-center gap-1 rounded-lg bg-brand text-xs font-medium text-white hover:bg-brand-deep"><Plus size={13} /> New lead</button>
        <button type="button" onClick={() => setModal("client")} className="flex h-8 flex-1 items-center justify-center gap-1 rounded-lg border border-paper-line text-xs font-medium hover:bg-paper-sunk"><Plus size={13} /> New client</button>
      </div>
      <NewClientModal open={modal !== null} mode={modal ?? "lead"} onClose={() => setModal(null)} />
      <div className="p-3">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search clients" className="input" />
      </div>
      <Link href="/clients" className={cn("mx-2 mb-1 rounded-lg px-3 py-2 text-sm", !activeId ? "bg-brand-soft font-medium text-brand-deep" : "text-ink-soft hover:bg-paper-sunk")}>
        Pipeline
      </Link>
      {stages.map((s) => {
        const items = list.filter((c) => c.stage === s);
        if (!items.length) return null;
        return (
          <div key={s} className="px-2 pb-1">
            <div className="px-3 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-wider text-ink-faint">{s}</div>
            {items.map((c) => (
              <Link key={c.id} href={`/clients/${c.id}`}
                className={cn("flex items-center gap-2.5 rounded-lg px-3 py-2", activeId === c.id ? "bg-brand-soft" : "hover:bg-paper-sunk")}>
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-paper-sunk text-[11px] font-semibold text-ink-soft">
                  {c.name.split(" ").map((w) => w[0]).slice(0, 2).join("")}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={cn("block truncate text-sm", activeId === c.id && "font-medium text-brand-deep")}>{c.name}</span>
                  <span className="block truncate text-xs text-ink-faint">{c.niche}</span>
                </span>
                {c.blocker && <span className="h-2 w-2 shrink-0 rounded-full bg-rose" title={c.blocker} />}
              </Link>
            ))}
          </div>
        );
      })}
    </>
  );
}
