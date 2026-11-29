"use client";

// A category's page, generated from its workflows: an Overview tab, then one tab per workflow.
// Add a workflow to the category and it gets a tab; add a step and its board gets a column.
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Frame, PageHeader } from "@/components/shell";
import { Tabs } from "@/components/ui";
import { groups, workflows } from "@/data/workflows";
import { botFor } from "@/lib/runWithBot";
import CategoryOverview from "@/components/CategoryOverview";
import WorkflowBoard from "@/components/WorkflowBoard";

export default function CategoryView({ group }: { group: number }) {
  const g = groups.find((x) => x.id === group)!;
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
  const bots = [...new Set(wfs.map((w) => botFor(w.id)?.botName).filter(Boolean))];
  return (
    <Frame header={<PageHeader title={`${g.id}. ${g.name}`} subtitle={`${wfs.length} workflows · run by ${bots.join(", ")}`} />}>
      <Tabs tabs={TABS as unknown as readonly string[]} value={tab} onChange={choose} />
      {current ? <WorkflowBoard key={current.id} wfId={current.id} /> : <CategoryOverview group={group} onOpenWorkflow={(id) => choose(tabFor(id))} />}
    </Frame>
  );
}
