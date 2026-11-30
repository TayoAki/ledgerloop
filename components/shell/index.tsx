"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Home, Workflow, Magnet, Handshake, Rocket, RefreshCw, CalendarDays, CalendarClock, Building2, Layers, Boxes, Briefcase, ClipboardList, Plus, Database, Users, FileText, Settings, Search, CircleCheck, CircleAlert, Bot, Sparkles, Mail, Receipt, Wrench, PanelLeftClose, PanelLeftOpen, Plug, CreditCard, LogOut } from "lucide-react";
import { create } from "zustand";
import { useAssistant } from "@/components/AssistantPanel";
import { cn } from "@/lib/cn";
import { useStore } from "@/lib/store";
import { useSearch } from "@/components/SearchPalette";
import FirmSwitcher from "@/components/FirmSwitcher";
import { useActiveFirm, useFirms } from "@/lib/firm";
import { useApps } from "@/components/AppsSettings";
import { useCategories, useWorkflows, useDefs } from "@/lib/defs";
import { useEffect, useState } from "react";

// The left rail has two parts:
//  - "Your work": one link per category, generated from the firm's workflows (its template plus
//    whatever it built). Nothing here is fixed: add a category and it appears.
//  - The tools every business has: its records, mail, SOPs and all workflows.
// Account, settings, team, billing and sign-out live in one menu at the bottom.

/** An icon that fits a category's name, so a generated rail still reads at a glance. */
const CATEGORY_ICONS: [RegExp, typeof Magnet][] = [
  [/lead|get (jobs|clients|customers)|inquir|market|find|prospect|intake/i, Magnet],
  [/sale|quote|estimate|bid|proposal|deal|new business|leasing|book(ing)?s?\b/i, Handshake],
  [/start|onboard|open|setup|kick/i, Rocket],
  [/schedul|calendar|appointment|dispatch|plan/i, CalendarDays],
  [/paid|bill|invoice|payment|rent|collect|finance|money/i, Receipt],
  [/work|shop|deliver|service|maintenance|project|job|clean|repair|matter/i, Wrench],
  [/recurring|renew|retention|follow|review|recall|relationship|owners?\b/i, RefreshCw],
  [/year|season|tax|compliance|annual|deadline/i, CalendarClock],
  [/team|staff|hiring|people|running the|admin|operations|firm/i, Building2],
];
const iconFor = (name: string, i: number) => CATEGORY_ICONS.find(([re]) => re.test(name))?.[1] ?? [Layers, Boxes, Briefcase, ClipboardList][i % 4]!;
const initialsOf = (s: string) => s.replace(/@.*/, "").split(/[\s._-]+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";

// Open on the server and on first paint; the saved choice is applied after the page loads.
export const useRail = create<{ open: boolean; toggle: () => void }>((set) => ({
  open: true,
  toggle: () => set((s) => { try { localStorage.setItem("ledgerloop:rail", s.open ? "closed" : "open"); } catch { /* storage may be blocked */ } return { open: !s.open }; }),
}));

function RailLink({ href, icon: Icon, label, count, tone = "rose", active, open, testTitle }: { href: string; icon: typeof Home; label: string; count?: number; tone?: "rose" | "amber"; active: boolean; open: boolean; testTitle?: string }) {
  return (
    <Link href={href} title={testTitle ?? label} className={cn("relative flex h-9 shrink-0 items-center gap-2.5 rounded-lg text-sm transition", open ? "w-full px-2.5" : "w-10 justify-center", active ? "bg-brand-soft font-medium text-brand-deep" : "text-ink-soft hover:bg-paper-sunk hover:text-ink")}>
      <Icon size={17} className="shrink-0" />
      {open && <span className="min-w-0 flex-1 truncate">{label}</span>}
      {!!count && <span className={cn("flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-semibold text-white", tone === "amber" ? "bg-amber" : "bg-rose", !open && "absolute -right-0.5 -top-0.5")}>{count}</span>}
    </Link>
  );
}

export function LeftRail() {
  const path = usePathname();
  const open = useRail((s) => s.open);
  const toggle = useRail((s) => s.toggle);
  useEffect(() => { try { if (localStorage.getItem("ledgerloop:rail") === "closed") useRail.setState({ open: false }); } catch { /* storage may be blocked */ } }, []);
  const pending = useStore((s) => s.queue.filter((q) => q.status === "pending").length);
  const queueAll = useStore((s) => s.queue);
  const groups = useCategories();
  const workflows = useWorkflows();
  const defs = useDefs();
  const openSearch = useSearch((s) => s.setOpen);
  const assistantOpen = useAssistant((s) => s.open);
  const toggleAssistant = useAssistant((s) => s.toggle);
  const pendingIn = (g: number) => queueAll.filter((q) => q.status === "pending" && workflows.find((w) => w.id === q.workflowId)?.group === g).length;
  const recordLinks = defs.recordTypes.slice(0, 4).map((t) => ({ href: t.id === "client" ? "/clients" : `/records/${t.id}`, label: t.plural }));
  const is = (href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(href + "/"));
  const caption = (t: string) => open ? <div className="px-2.5 pb-1 pt-3 text-[10px] font-semibold uppercase tracking-wider text-ink-faint">{t}</div> : <div className="my-1.5 h-px w-8 bg-paper-line" />;
  return (
    <nav aria-label="Main" className={cn("flex shrink-0 flex-col gap-0.5 overflow-y-auto border-r border-paper-line bg-paper-card py-3 print:hidden", open ? "w-56 px-2.5" : "w-16 items-center")}>
      <FirmSwitcher compact={!open} />
      <button type="button" title="Search (Ctrl/⌘ K)" onClick={() => openSearch(true)} className={cn("mb-0.5 flex h-9 shrink-0 items-center gap-2.5 rounded-lg border border-paper-line text-sm text-ink-faint hover:border-brand hover:text-ink", open ? "w-full px-2.5" : "w-10 justify-center border-transparent")}>
        <Search size={16} className="shrink-0" />{open && <><span className="flex-1 text-left">Search</span><kbd className="rounded border border-paper-line px-1 text-[10px]">⌘K</kbd></>}
      </button>
      <button type="button" title="Assistant (Ctrl/⌘ J)" aria-label="Assistant" onClick={toggleAssistant} className={cn("flex h-9 shrink-0 items-center gap-2.5 rounded-lg text-sm", open ? "w-full px-2.5" : "w-10 justify-center", assistantOpen ? "bg-brand-soft text-brand-deep" : "text-ink-soft hover:bg-paper-sunk hover:text-ink")}>
        <Sparkles size={17} className="shrink-0" />{open && <><span className="flex-1 text-left">Ask the Assistant</span><kbd className="rounded border border-paper-line px-1 text-[10px] text-ink-faint">⌘J</kbd></>}
      </button>
      <RailLink href="/" icon={Home} label="Review queue" count={pending} active={is("/")} open={open} />

      {caption("Your work")}
      {groups.map((g, i) => <RailLink key={g.id} href={`/categories/${g.id}`} icon={iconFor(g.name, i)} label={`${g.id}. ${g.name}`} count={pendingIn(g.id)} tone="amber" active={is(`/categories/${g.id}`)} open={open} />)}
      <Link href="/build" title="New workflow or category" aria-label="Build" className={cn("flex h-9 shrink-0 items-center gap-2.5 rounded-lg border border-dashed text-sm", open ? "w-full px-2.5" : "w-10 justify-center", path.startsWith("/build") ? "border-brand text-brand" : "border-paper-line text-ink-soft hover:text-ink")}><Plus size={16} className="shrink-0" />{open && "New workflow"}</Link>

      {caption("Your business")}
      {recordLinks.map((r) => <RailLink key={r.href} href={r.href} icon={r.href === "/clients" ? Users : Database} label={r.label} active={is(r.href)} open={open} />)}
      <RailLink href="/mail" icon={Mail} label="Mail" active={is("/mail")} open={open} />
      <RailLink href="/docs" icon={FileText} label="SOPs & docs" active={is("/docs")} open={open} />
      <RailLink href="/workflows" icon={Workflow} label="All workflows" testTitle="Workflows" active={is("/workflows")} open={open} />

      <div className="mt-auto pt-2" />
      <AccountMenu open={open} />
      <button type="button" onClick={toggle} title={open ? "Collapse the menu" : "Expand the menu"} aria-label={open ? "Collapse the menu" : "Expand the menu"} className={cn("mt-1 flex h-8 items-center gap-2 rounded-lg text-xs text-ink-faint hover:bg-paper-sunk hover:text-ink", open ? "w-full px-2.5" : "w-10 justify-center")}>
        {open ? <><PanelLeftClose size={15} /> Collapse</> : <PanelLeftOpen size={15} />}
      </button>
    </nav>
  );
}

/** You: settings, team, connections, billing and sign out, in one place. */
function AccountMenu({ open }: { open: boolean }) {
  const me = useFirms((s) => s.me);
  const firm = useActiveFirm();
  const [menu, setMenu] = useState<{ left: number; bottom: number } | null>(null);
  const path = usePathname();
  useEffect(() => setMenu(null), [path, open]);
  const who = me?.name || me?.email || "You";
  const item = "flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-paper-sunk";
  async function signOut() {
    const { csrfToken } = await fetch("/api/auth/csrf").then((r) => r.json());
    await fetch("/api/auth/signout", { method: "POST", body: new URLSearchParams({ csrfToken, callbackUrl: "/login" }), headers: { "Content-Type": "application/x-www-form-urlencoded" } });
    window.location.href = "/login";
  }
  return (
    <div className="relative">
      <button type="button" aria-label="Account" title={`${who}: settings and sign out`} onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); setMenu((v) => (v ? null : { left: r.right + 8, bottom: window.innerHeight - r.bottom })); }} className={cn("flex h-10 items-center gap-2.5 rounded-lg text-left hover:bg-paper-sunk", open ? "w-full px-1.5" : "w-10 justify-center")}>
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-paper-sunk text-[11px] font-semibold text-ink-soft">{initialsOf(me?.name || me?.email || "")}</span>
        {open && <span className="min-w-0 flex-1"><span className="block truncate text-sm">{me?.name || "Account"}</span><span className="block truncate text-[11px] text-ink-faint">{me?.email}</span></span>}
      </button>
      {menu && (
        <div role="menu" style={{ left: menu.left, bottom: menu.bottom }} className="fixed z-50 w-60 rounded-lg border border-paper-line bg-paper-card p-1 shadow-lg" onMouseLeave={() => setMenu(null)}>
          <div className="truncate px-2 py-1 text-[11px] text-ink-soft">{me?.email}</div>
          <Link role="menuitem" href="/settings?section=Firm" className={item}><Settings size={14} /> Settings</Link>
          <Link role="menuitem" href="/settings?section=Team" className={item}><Users size={14} /> Team</Link>
          <Link role="menuitem" href="/settings?section=Connections" className={item}><Plug size={14} /> Connections</Link>
          {firm.role === "owner" && <Link role="menuitem" href="/billing" className={item}><CreditCard size={14} /> Billing</Link>}
          <div className="my-1 border-t border-paper-line" />
          <button role="menuitem" type="button" className={item} onClick={signOut}><LogOut size={14} /> Sign out</button>
        </div>
      )}
    </div>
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
