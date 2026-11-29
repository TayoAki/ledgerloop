"use client";

// A category's page, generated from its workflows: an Overview tab, then one tab per workflow.
// Add a workflow to the category and it gets a tab; add a step and its board gets a column.
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Frame, PageHeader } from "@/components/shell";
import { Tabs } from "@/components/ui";
import { useCategories, useDefs, useWorkflows } from "@/lib/defs";
import GenericOverview from "@/components/GenericOverview";
import { botFor } from "@/lib/runWithBot";
import CategoryOverview from "@/components/CategoryOverview";
import WorkflowBoard from "@/components/WorkflowBoard";
import { useStore } from "@/lib/store";

export default function CategoryView({ group }: { group: number }) {
  const groups = useCategories();
  const workflows = useWorkflows();
  const defs = useDefs();
  const g = groups.find((x) => x.id === group);
  const wfs = workflows.filter((w) => w.group === group);
  const tabFor = (id: string) => { const w = wfs.find((x) => x.id === id); return w ? `${w.code} ${w.name}` : "Overview"; };
  const TABS = ["Overview", ...wfs.map((w) => `${w.code} ${w.name}`)] as const;
  const [tab, setTab] = useState<string>("Overview");
  const router = useRouter();
  const path = usePathname();
  useEffect(() => { setTab(tabFor(new URLSearchParams(window.location.search).get("w") ?? "")); }, [group]); // eslint-disable-line react-hooks/exhaustive-deps
  const choose = (t: string) => {
    setTab(t);
    const w = wfs.find((x) => `${x.code} ${x.name}` === t);
    router.replace(w ? `${path}?w=${w.id}` : path, { scroll: false });
  };
  const current = wfs.find((w) => `${w.code} ${w.name}` === tab);
  const hydrated = useStore((s) => s.hydrated);
  if (!g) return <Frame header={<PageHeader title={hydrated ? "Category not found" : "Loading…"} subtitle={hydrated ? "It may have been removed." : ""} />}><div /></Frame>;
  // The bookkeeping pack's six categories have hand-built overviews; every other category's is generated.
  const builtOverview = defs.pack === "bookkeeping" && group <= 6;
  const bots = [...new Set(wfs.map((w) => botFor(w.id)?.botName).filter(Boolean))];
  return (
    <Frame header={<PageHeader title={`${g.id}. ${g.name}`} subtitle={wfs.length ? `${wfs.length} workflows · run by ${bots.join(", ") || "your Bots"}` : "No workflows yet"} />}>
      <Tabs tabs={TABS as unknown as readonly string[]} value={tab} onChange={choose} />
      {current ? <WorkflowBoard key={current.id} wfId={current.id} />
        : builtOverview ? <CategoryOverview group={group} onOpenWorkflow={(id) => choose(tabFor(id))} />
        : <GenericOverview group={group} onOpenWorkflow={(id) => choose(tabFor(id))} />}
    </Frame>
  );
}
