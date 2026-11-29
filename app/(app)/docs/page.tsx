import { ExternalLink } from "lucide-react";
import { Frame, PageHeader, SidebarHeader } from "@/components/shell";
import { Card } from "@/components/ui";

const docs = [
  { title: "Bookkeeping Business SOPs", body: "25 standard operating procedures with templates.", href: "https://claude.ai/artifact/Sx5yCcmpiwcPir6q9mij8B" },
  { title: "Agentic Workflows", body: "Agent design for every workflow: triggers, approvals, guardrails.", href: "https://claude.ai/artifact/FLKfcoYP6J5vHHxXqrmaNs" },
  { title: "Research report", body: "Market, legal, pricing, tools and the operations playbook.", href: "https://claude.ai/artifact/4iZttTSTVCQCGXLUSScLim" },
  { title: "Workflow whiteboard", body: "The six stages and 25 workflows at a glance.", href: "https://claude.ai/artifact/Vf6kFy8VaxyFJRmMCXN8u7" },
];

export default function DocsPage() {
  return (
    <Frame
      sidebar={<><SidebarHeader title="SOPs & docs" subtitle="The agents' instructions live here" /><div className="p-4 text-sm text-ink-soft">Agents read the SOPs, templates, pricing rules and client profiles before every task. SOP changes always need your approval.</div></>}
      header={<PageHeader title="Knowledge folder" subtitle="Source documents for every workflow" />}
    >
      <div className="grid max-w-4xl grid-cols-2 gap-3 p-6">
        {docs.map((d) => (
          <a key={d.title} href={d.href} target="_blank" rel="noreferrer">
            <Card className="h-full hover:border-brand">
              <div className="flex items-center justify-between text-sm font-semibold">{d.title}<ExternalLink size={14} className="text-ink-faint" /></div>
              <div className="mt-1 text-sm text-ink-soft">{d.body}</div>
            </Card>
          </a>
        ))}
      </div>
    </Frame>
  );
}
