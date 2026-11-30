"use client";

// The firm's SOPs, one per workflow, written by the app from its own definitions. A new
// workflow gets its SOP here the moment it's created; nothing links out of the app.
import Link from "next/link";
import { BookOpen, Printer } from "lucide-react";
import { Frame, PageHeader, SidebarHeader } from "@/components/shell";
import { Card, Empty } from "@/components/ui";
import { useCategories, useWorkflows, useDefs } from "@/lib/defs";
import { skillFor } from "@/lib/connectors";

export default function DocsPage() {
  const cats = useCategories();
  const wfs = useWorkflows();
  const defs = useDefs();
  return (
    <Frame
      sidebar={<><SidebarHeader title="SOPs & docs" subtitle="Written from your workflows" />
        <div className="space-y-3 p-4 text-sm text-ink-soft">
          <p>Each workflow has an SOP here: when it starts, its steps, where you approve, what it never does, and the instructions the Assistant follows.</p>
          <p>Edit a workflow and its SOP changes with it. Save a good run&apos;s method and it&apos;s added.</p>
          <Link href="/docs/handbook" className="flex items-center gap-1.5 font-medium text-brand"><Printer size={14} /> Print all as one handbook</Link>
        </div></>}
      header={<PageHeader title={`${defs.product} SOPs`} subtitle={`${wfs.length} workflows in ${cats.length} categories`} />}
    >
      <div className="max-w-4xl space-y-6 p-6">
        {!wfs.length && <Card><Empty title="No workflows yet" body="Build your first workflow and its SOP appears here." /></Card>}
        {cats.map((c) => {
          const list = wfs.filter((w) => w.group === c.id);
          if (!list.length) return null;
          return (
            <section key={c.id}>
              <h2 className="mb-2 text-sm font-semibold">{c.id}. {c.name}</h2>
              <div className="grid grid-cols-2 gap-3">
                {list.map((w) => (
                  <Link key={w.id} href={`/docs/${w.id}`} aria-label={`SOP ${w.code} ${w.name}`}>
                    <Card className="h-full hover:border-brand">
                      <div className="flex items-center gap-1.5 text-sm font-semibold"><BookOpen size={14} className="text-ink-faint" /> {w.code} {w.name}</div>
                      <div className="mt-1 line-clamp-2 text-xs text-ink-soft">{skillFor(w)?.summary || w.trigger}</div>
                    </Card>
                  </Link>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </Frame>
  );
}
