"use client";

import { use } from "react";
import Link from "next/link";
import { ArrowLeft, Printer, Workflow } from "lucide-react";
import { Frame } from "@/components/shell";
import { Button, Card, Empty } from "@/components/ui";
import { SopBody } from "@/components/SopDoc";
import { useWorkflowDef } from "@/lib/defs";
import { useStore } from "@/lib/store";

export default function SopPage(props: { params: Promise<{ id: string }> }) {
  const { id } = use(props.params);
  const wf = useWorkflowDef(id);
  const hydrated = useStore((s) => s.hydrated);
  return (
    <Frame header={
      <div className="flex items-center gap-3 border-b border-paper-line px-6 py-3 print:hidden">
        <Link href="/docs" className="flex items-center gap-1 text-sm text-ink-soft hover:text-ink"><ArrowLeft size={14} /> All SOPs</Link>
        <span className="ml-auto" />
        {wf && <Link href={`/workflows/${id}`} className="flex items-center gap-1 text-sm text-brand"><Workflow size={14} /> Open the workflow</Link>}
        {wf && <Button size="sm" onClick={() => window.print()}><Printer size={13} /> Print or save as PDF</Button>}
      </div>}>
      <div className="max-w-3xl p-6">
        {wf ? <SopBody id={id} /> : hydrated ? <Card><Empty title="No such workflow" body="It may have been deleted." /></Card> : null}
      </div>
    </Frame>
  );
}
