"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Home, Workflow, Magnet, Handshake, Rocket, RefreshCw, CalendarDays, Building2, Layers, Boxes, Briefcase, ClipboardList, Plus, Database, Users, Bell, FileText, Settings, Search, CircleCheck, CircleAlert, Bot, Sparkles, Mail } from "lucide-react";
import { useAssistant } from "@/components/AssistantPanel";
import { cn } from "@/lib/cn";
import { useStore } from "@/lib/store";
import { useSearch } from "@/components/SearchPalette";
import FirmSwitcher from "@/components/FirmSwitcher";
import { useActiveFirm } from "@/lib/firm";
import { useApps } from "@/components/AppsSettings";
import { useCategories, useWorkflows, useDefs } from "@/lib/defs";
import { useEffect } from "react";

// The category links are generated from the firm's categories: add one and it gets a place here.
const GROUP_ICONS = [Magnet, Handshake, Rocket, RefreshCw, CalendarDays, Building2, Layers, Boxes, Briefcase, ClipboardList];

const nav = [
  { href: "/", icon: Home, label: "Review queue" },
  { href: "/workflows", icon: Workflow, label: "Workflows" },
  { href: "/clients", icon: Users, label: "Clients" },
  { href: "/records", icon: Database, label: "Records" },
  { href: "/mail", icon: Mail, label: "Mail" },
  { href: "/alerts", icon: Bell, label: "Alerts" },
  { href: "/docs", icon: FileText, label: "SOPs & docs" },
  { href: "/settings", icon: Settings, label: "Settings" },
];

export function LeftRail() {
  const path = usePathname();
  const pending = useStore((s) => s.queue.filter((q) => q.status === "pending").length);
  const alerts = useStore((s) => s.queue.filter((q) => q.status === "pending" && (q.urgency === "now" || q.kind === "Fraud flag")).length);
  const groups = useCategories();
  const workflows = useWorkflows();
  const categoryNav = groups.map((g, i) => ({ href: `/categories/${g.id}`, icon: GROUP_ICONS[i % GROUP_ICONS.length] ?? Workflow, label: `${g.id}. ${g.name}` }));
  const queueAll = useStore((s) => s.queue);
  const hasClients = useDefs().recordTypes.some((t) => t.id === "client");
  const pendingIn = (g: number) => queueAll.filter((q) => q.status === "pending" && workflows.find((w) => w.id === q.workflowId)?.group === g).length;
  const openSearch = useSearch((s) => s.setOpen);
  const assistantOpen = useAssistant((s) => s.open);
  const toggleAssistant = useAssistant((s) => s.toggle);
  return (
    <nav className="flex w-16 shrink-0 print:hidden flex-col items-center gap-1 overflow-y-auto border-r border-paper-line bg-paper-card py-3">
      <FirmSwitcher />
      <button type="button" title="Search (Ctrl/⌘ K)" onClick={() => openSearch(true)} className="flex h-10 w-10 items-center justify-center rounded-lg text-ink-soft hover:bg-paper-sunk">
        <Search size={19} />
      </button>
      <button type="button" title="Assistant (Ctrl/⌘ J)" aria-label="Assistant" onClick={toggleAssistant} className={cn("flex h-10 w-10 items-center justify-center rounded-lg", assistantOpen ? "bg-brand-soft text-brand-deep" : "text-ink-soft hover:bg-paper-sunk")}>
        <Sparkles size={19} />
      </button>
      {[nav[0], ...categoryNav.map((c) => ({ ...c, category: true })), ...nav.slice(1).filter((n) => n.href !== "/clients" || hasClients)].map(({ href, icon: Icon, label, ...rest }, i) => {
        const isCategory = "category" in rest;
        const active = href === "/" ? path === "/" : path.startsWith(href);
        const count = href === "/" ? pending : href === "/alerts" ? alerts : isCategory ? pendingIn(Number(href.split("/").pop())) : 0;
        return (
          <Link
            key={href}
            data-divider={i === 1 || i === categoryNav.length + 1 ? "before" : undefined}
            href={href}
            title={label}
            className={cn(
              "relative flex h-10 w-10 shrink-0 items-center justify-center rounded-lg transition",
              (i === 1 || i === categoryNav.length + 1) && "mt-2",
              active ? "bg-brand-soft text-brand-deep" : "text-ink-soft hover:bg-paper-sunk hover:text-ink",
            )}
          >
            <Icon size={19} />
            {count > 0 && (
              <span className={cn("absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-semibold text-white", isCategory ? "bg-amber" : "bg-rose")}>
                {count}
              </span>
            )}
          </Link>
        );
      })}
      <Link href="/build" title="New workflow or category" aria-label="Build" className={cn("mt-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-dashed", path.startsWith("/build") ? "border-brand text-brand" : "border-paper-line text-ink-soft hover:text-ink")}><Plus size={18} /></Link>
      <div className="mt-auto flex h-9 w-9 items-center justify-center rounded-full bg-paper-sunk text-xs font-semibold text-ink-soft" title="You">
        TT
      </div>
    </nav>
  );
}

export function BottomBar() {
  const running = useStore((s) => Object.values(s.wf).filter((w) => w.enabled).length);
  const pending = useStore((s) => s.queue.filter((q) => q.status === "pending").length);
  const waiting = useStore((s) => s.queue.filter((q) => q.status === "waiting").length);
  const firm = useActiveFirm();
  const apps = useApps((s) => (s.firmId === firm.id ? s.data?.apps ?? [] : []));
  const loadApps = useApps((s) => s.load);
  useEffect(() => { if (firm.id) void loadApps(firm.id); }, [firm.id, loadApps]);
  // The browser tab carries the firm's product name: "Property assistant · Hale Rentals".
  const product = useDefs().product || "LedgerLoop";
  const path = usePathname();
  const hydrated = useStore((s) => s.hydrated);
  useEffect(() => {
    const t = firm.name ? `${product} · ${firm.name}` : product;
    document.title = t;
    // Next sets the page's own title after navigation; put ours back once it has.
    const id = window.setTimeout(() => { document.title = t; }, 300);
    return () => window.clearTimeout(id);
  }, [product, firm.name, path, hydrated]);
  return (
    <footer className="flex h-8 shrink-0 print:hidden items-center gap-4 border-t border-paper-line bg-paper-card px-4 text-[11px] text-ink-soft">
      <span className="font-medium text-ink" title={firm.dataSource === "openbot" ? `OpenBot org ${firm.openbotOrgId}` : `Saved to your ${product} account`}>
        {firm.name} · {firm.planName}{firm.dataSource === "openbot" ? " · OpenBot" : ""}
      </span>
      <span className="flex items-center gap-1.5">
        <Bot size={13} className="text-brand" /> {running} workflows on
      </span>
      <span>{pending} awaiting approval</span>
      <span>{waiting} waiting on clients</span>
      <span className="ml-auto flex items-center gap-3">
        {apps.filter((a) => a.enabled).map((a) => (
          <a key={a.key} href="/settings?section=Connections" className="flex items-center gap-1 hover:text-ink" title={a.connected ? `${a.name} connected` : `${a.name} not connected`}>
            {a.connected ? <CircleCheck size={12} className="text-brand" /> : <CircleAlert size={12} className="text-amber" />}
            {a.name}
          </a>
        ))}
      </span>
    </footer>
  );
}

export function Frame({
  sidebar, header, children, right, rightWidth = "w-80",
}: { sidebar?: ReactNode; header?: ReactNode; children: ReactNode; right?: ReactNode; rightWidth?: string }) {
  return (
    <div className="flex min-h-0 min-w-0 flex-1 print:block">
      {sidebar && (
        <aside className="scroll-thin flex w-72 print:hidden shrink-0 flex-col overflow-y-auto border-r border-paper-line bg-paper-card">{sidebar}</aside>
      )}
      <main className="flex min-w-0 flex-1 flex-col print:block">
        {header}
        <div className="scroll-thin min-h-0 flex-1 overflow-y-auto print:overflow-visible">{children}</div>
      </main>
      {right && (
        <aside className={cn("scroll-thin shrink-0 overflow-y-auto print:hidden border-l border-paper-line bg-paper-card", rightWidth)}>{right}</aside>
      )}
    </div>
  );
}

export function SidebarHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-2 border-b border-paper-line px-4 py-3.5">
      <div>
        <div className="text-sm font-semibold">{title}</div>
        {subtitle && <div className="text-xs text-ink-soft">{subtitle}</div>}
      </div>
      {action}
    </div>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-paper-line bg-paper-card px-6 pb-3 pt-4">
      <div className="min-w-0">
        <h1 className="truncate text-lg font-semibold tracking-tight">{title}</h1>
        {subtitle && <div className="mt-0.5 text-sm text-ink-soft">{subtitle}</div>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  );
}
