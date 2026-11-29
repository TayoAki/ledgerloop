"use client";

import Link from "next/link";
import { useState } from "react";
import { Star } from "lucide-react";
import { SidebarHeader } from "@/components/shell";
import { type WorkflowStatus, type Workflow } from "@/data/workflows";
import { useCategories, useWorkflows } from "@/lib/defs";
import { useStore, type WfState } from "@/lib/store";
import { cn } from "@/lib/cn";

export const statusDot: Record<WorkflowStatus, string> = { live: "bg-brand", draft: "bg-amber", "not-built": "bg-paper-line" };
export const statusLabel: Record<WorkflowStatus, string> = { live: "Live", draft: "Draft", "not-built": "Not built" };
export const liveStatus = (w: Workflow, st?: WfState): WorkflowStatus => (st?.enabled ? "live" : w.status === "live" ? "draft" : w.status);

export default function WorkflowSidebar({ activeId }: { activeId?: string }) {
  const [q, setQ] = useState("");
  const wf = useStore((s) => s.wf);
  const groups = useCategories();
  const workflows = useWorkflows();
  const list = workflows.filter((w) => w.name.toLowerCase().includes(q.toLowerCase()) || w.code.includes(q));
  return (
    <>
      <SidebarHeader
        title="Workflows"
        subtitle={`${workflows.length} workflows · ${workflows.filter((w) => wf[w.id]?.enabled).length} live`}
      />
      <div className="p-3">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search workflows"
          className="h-9 w-full rounded-lg border border-paper-line bg-paper px-3 text-sm outline-none focus:border-brand"
        />
      </div>
      <Link
        href="/workflows"
        className={cn("mx-2 mb-1 rounded-lg px-3 py-2 text-sm", !activeId ? "bg-brand-soft font-medium text-brand-deep" : "text-ink-soft hover:bg-paper-sunk")}
      >
        All workflows (map)
      </Link>
      {groups.map((g) => {
        const items = list.filter((w) => w.group === g.id);
        if (!items.length) return null;
        return (
          <div key={g.id} className="px-2 pb-2">
            <div className="px-3 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-wider text-ink-faint">
              {g.id}. {g.name}
            </div>
            {items.map((w) => (
              <Link
                key={w.id}
                href={`/workflows/${w.id}`}
                className={cn(
                  "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm",
                  activeId === w.id ? "bg-brand-soft font-medium text-brand-deep" : "text-ink hover:bg-paper-sunk",
                )}
              >
                <span className={cn("h-2 w-2 shrink-0 rounded-full", statusDot[liveStatus(w, wf[w.id])])} title={statusLabel[liveStatus(w, wf[w.id])]} />
                <span className="w-7 shrink-0 text-xs text-ink-faint">{w.code}</span>
                <span className="min-w-0 flex-1 truncate">{w.name}</span>
                {w.star && <Star size={12} className="shrink-0 fill-amber text-amber" />}
                <span className="shrink-0 text-[10px] text-ink-faint">{wf[w.id]?.autonomy ?? w.autonomy}</span>
              </Link>
            ))}
          </div>
        );
      })}
      <div className="mt-auto flex gap-3 border-t border-paper-line p-4 text-[11px] text-ink-soft">
        {(["live", "draft", "not-built"] as WorkflowStatus[]).map((s) => (
          <span key={s} className="flex items-center gap-1"><span className={cn("h-2 w-2 rounded-full", statusDot[s])} />{statusLabel[s]}</span>
        ))}
      </div>
    </>
  );
}
