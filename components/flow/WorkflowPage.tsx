"use client";
// A workflow page for any of the firm's workflows, built-in or its own. Waits for the firm's
// records to load, so a firm-made workflow isn't reported missing before they arrive.
import Link from "next/link";
import { useStore } from "@/lib/store";
import { useWorkflowDef } from "@/lib/defs";
import WorkflowView from "./WorkflowView";

export default function WorkflowPage({ id }: { id: string }) {
  const hydrated = useStore((s) => s.hydrated);
  const def = useWorkflowDef(id);
  const st = useStore((s) => s.wf[id]);
  if (!hydrated) return <div className="flex flex-1 items-center justify-center text-sm text-ink-soft">Loading…</div>;
  if (!def || !st) return <div className="flex flex-1 flex-col items-center justify-center gap-2 text-sm text-ink-soft"><b className="text-ink">Workflow not found</b><Link href="/workflows" className="text-brand">See all workflows</Link></div>;
  return <WorkflowView id={id} />;
}
