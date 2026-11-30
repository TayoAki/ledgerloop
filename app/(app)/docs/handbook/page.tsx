"use client";

// Every SOP in one document, in category order, ready to print or save as a PDF.
import Link from "next/link";
import { ArrowLeft, Printer } from "lucide-react";
import { Frame } from "@/components/shell";
import { Button } from "@/components/ui";
import { SopBody } from "@/components/SopDoc";
import { useCategories, useWorkflows, useDefs } from "@/lib/defs";
import { useActiveFirm } from "@/lib/firm";

export default function Handbook() {
  const cats = useCategories();
  const wfs = useWorkflows();
  const defs = useDefs();
  const firm = useActiveFirm();
  const ordered = cats.flatMap((c) => wfs.filter((w) => w.group === c.id));
  return (
    <Frame header={
      <div className="flex items-center gap-3 border-b border-paper-line px-6 py-3 print:hidden">
        <Link href="/docs" className="flex items-center gap-1 text-sm text-ink-soft hover:text-ink"><ArrowLeft size={14} /> All SOPs</Link>
        <span className="ml-auto" />
        <Button size="sm" variant="primary" onClick={() => window.print()}><Printer size={13} /> Print or save as PDF</Button>
      </div>}>
      <div className="max-w-3xl space-y-10 p-6">
        <header>
          <h1 className="text-2xl font-semibold">{firm.name}: operations handbook</h1>
          <p className="text-sm text-ink-soft">{defs.product} · {ordered.length} standard operating procedures</p>
          <ol className="mt-4 columns-2 text-sm">
            {cats.map((c) => <li key={c.id} className="break-inside-avoid"><b>{c.id}. {c.name}</b>
              <ul className="mb-2 text-ink-soft">{wfs.filter((w) => w.group === c.id).map((w) => <li key={w.id}>{w.code} {w.name}</li>)}</ul></li>)}
          </ol>
        </header>
        {ordered.map((w) => <SopBody key={w.id} id={w.id} compact />)}
      </div>
    </Frame>
  );
}
