"use client";
import BrowserView from "@/components/BrowserView";
import WorkflowProposal from "@/components/WorkflowProposal";
import { parseWorkflowDraft } from "@/lib/workflowFormat";

// The firm's AI assistant: a chat with the firm's OpenBot Bots, opened from the left rail or with
// Ctrl/⌘ J. It can send along what's on screen (the client or workflow you're looking at) as
// context, and shows the actions the Bots are waiting on you to approve.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { create } from "zustand";
import { Send, Sparkles, X, ShieldCheck, Loader2, AlertTriangle, RotateCcw } from "lucide-react";
import { useActiveFirm } from "@/lib/firm";
import { useStore } from "@/lib/store";
import { getWorkflowDef as getWorkflow, useDefs, assistantNameFor } from "@/lib/defs";
import { cn } from "@/lib/cn";

export const useAssistant = create<{ open: boolean; focusBot: string | null; nonce: number; draft: string; watch: boolean; openWatching: () => void; setOpen: (v: boolean) => void; toggle: () => void; openWith: (botId: string) => void; ask: (text: string) => void }>((set) => ({
  open: false, focusBot: null, nonce: 0, draft: "", setOpen: (open) => set({ open }), toggle: () => set((s) => ({ open: !s.open })),
  /** Open the panel with a question typed in, ready to send (from search). */
  ask: (text) => set({ open: true, draft: text }),
  watch: false,
  /** Open the panel with the browser view showing (from a running card's Watch link). */
  openWatching: () => set((s) => ({ open: true, watch: true, nonce: s.nonce + 1 })),
  /** Open the panel on one Bot's saved conversation (for example a workflow run). */
  openWith: (botId) => set((s) => ({ open: true, focusBot: botId, nonce: s.nonce + 1 })),
}));

type Bot = { id: string; name: string; title: string; role: string };
type Status = { connected: boolean; reachable?: boolean; error?: string; bots?: Bot[]; canDecide: boolean };
type Msg = { id: string; role: "person" | "bot"; botId: string | null; text: string; status: string; createdAt: string | null; reason?: string };
type Approval = { id: string; botId: string; tool: string; effect: string; scope: string; args: string };

const DEFAULT_BOT = "assistant";
const key = (firmId: string, botId: string) => `ledgerloop:assistant:${firmId}:${botId}`;
const read = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k: string, v: string | null) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* ignore */ } };

async function call<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { ...init, headers: { "Content-Type": "application/json" } });
  if (res.status === 204) return undefined as T;
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(body.title ?? `Request failed (${res.status})`), { status: res.status });
  return body as T;
}

/** A short, plain description of what's on screen, sent only when the person leaves "Include this page" on. */
function useScreenContext(): string {
  const path = usePathname();
  const clients = useStore((s) => s.clients);
  const queue = useStore((s) => s.queue);
  return useMemo(() => {
    const m = path.match(/^\/clients\/([^/]+)/);
    if (m) {
      const c = clients.find((x) => x.id === m[1]);
      if (c) {
        const waiting = queue.filter((q) => q.clientId === c.id && q.status === "pending").map((q) => q.title).slice(0, 5);
        return `Screen: client page for ${c.name} (owner ${c.owner}, ${c.niche}, stage ${c.stage}, close status ${c.closeStatus ?? "n/a"}, fee $${c.fee}/mo).${waiting.length ? ` Waiting on review: ${waiting.join("; ")}.` : ""}`;
      }
    }
    const w = path.match(/^\/workflows\/([^/]+)/);
    if (w) { const wf = getWorkflow(w[1]); if (wf) return `Screen: workflow ${wf.code} ${wf.name}. Trigger: ${wf.trigger}. Approval: ${wf.approve}.`; }
    if (path === "/") return `Screen: review queue with ${queue.filter((q) => q.status === "pending").length} items waiting.`;
    return `Screen: ${path}`;
  }, [path, clients, queue]);
}

export default function AssistantPanel() {
  const { open, setOpen, toggle, focusBot, nonce } = useAssistant();
  const firm = useActiveFirm();
  const panelDefs = useDefs();
  const assistantName = assistantNameFor(panelDefs.product);
  const bkPack = panelDefs.pack === "bookkeeping";
  const recordName = (panelDefs.recordTypes[0]?.name ?? "record").toLowerCase();
  const screen = useScreenContext();
  const [status, setStatus] = useState<Status | null>(null);
  const [botId, setBotId] = useState(DEFAULT_BOT);
  const [cid, setCid] = useState<string | null>(null);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [approvals, setApprovals] = useState<Approval[]>([]);
  const [text, setText] = useState("");
  const draft = useAssistant((s) => s.draft);
  const watch = useAssistant((s) => s.watch);
  useEffect(() => { if (draft) { setText(draft); useAssistant.setState({ draft: "" }); } }, [draft]);
  const [withScreen, setWithScreen] = useState(true);
  const [waiting, setWaiting] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const base = `/api/assistant/${encodeURIComponent(firm.id)}`;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "j") { e.preventDefault(); toggle(); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggle]);

  // Connection status and Bots, once per firm while open.
  useEffect(() => {
    if (!open || !firm.id) return;
    let live = true;
    setStatus(null);
    call<Status>(base).then((s) => { if (!live) return; setStatus(s); if (s.bots?.length && !s.bots.some((b) => b.id === botId)) setBotId(s.bots[0].id); })
      .catch((e) => live && setStatus({ connected: false, canDecide: false, error: (e as Error).message }));
    return () => { live = false; };
  }, [open, firm.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const ready = !!status?.connected && !!status.reachable;
  const [reloadKey, setReloadKey] = useState(0);
  useEffect(() => { if (focusBot) { setBotId(focusBot); setReloadKey((k) => k + 1); } }, [focusBot, nonce]);

  // What you just sent stays on screen until OpenBot has stored it.
  const pendingRef = useRef<Msg | null>(null);
  const loadMessages = useCallback(async (id: string) => {
    const r = await call<{ messages: Msg[]; working: boolean; quietFor: number | null }>(`${base}/conversations/${id}/messages`);
    const p = pendingRef.current;
    const stored = !p || r.messages.some((m) => m.role === "person" && (m.id === p.id || m.text.trim() === p.text.trim()));
    if (stored) pendingRef.current = null;
    setMessages(stored ? r.messages : [...r.messages, p!]);
    return r;
  }, [base]);

  // The saved conversation for this Bot, if any.
  useEffect(() => {
    if (!ready) return;
    const saved = read(key(firm.id, botId));
    setCid(saved); setMessages([]); setProblem(null); setWaiting(false);
    if (saved) loadMessages(saved).catch(() => { write(key(firm.id, botId), null); setCid(null); });
  }, [ready, firm.id, botId, loadMessages, reloadKey]);

  const loadApprovals = useCallback(() => {
    if (!ready) return;
    call<{ approvals: Approval[] }>(`${base}/approvals`).then((r) => setApprovals(r.approvals)).catch(() => {});
  }, [ready, base]);
  useEffect(() => { if (open) loadApprovals(); }, [open, loadApprovals]);

  useEffect(() => { listRef.current?.scrollTo({ top: listRef.current.scrollHeight }); }, [messages, waiting]);

  // After sending: follow the conversation until the Bot answers, fails, or stops working.
  const follow = useCallback(async (id: string, sentId: string) => {
    setWaiting(true); setProblem(null);
    const started = Date.now();
    let idle = 0, same = 0, lastText = "";
    while (Date.now() - started < 180_000) {
      await new Promise((r) => setTimeout(r, 1200));
      let r;
      try { r = await loadMessages(id); } catch (e) { setProblem((e as Error).message); break; }
      // OpenBot's reply to a send carries its own id, not the person message's: match ours, else the latest.
      let i = r.messages.findIndex((m) => m.role === "person" && m.id === sentId);
      if (i < 0) i = r.messages.map((m) => m.role).lastIndexOf("person");
      // The latest bot message counts: a real model first calls tools, and each call is a bot
      // message with no words. Done means a reply with words and no work left in progress.
      const replies = i >= 0 ? r.messages.slice(i + 1).filter((m) => m.role === "bot") : [];
      const reply = replies.at(-1);
      if (reply?.status === "failed") { setProblem("The Bot couldn't finish that answer."); break; }
      if (reply?.status === "waiting") { loadApprovals(); break; }
      // Done when OpenBot says the turn is over. A real model writes notes between tool calls, so a
      // reply with words isn't the end; once one has settled, the spinner goes and we keep following quietly.
      // Done when the latest reply has words and nothing new has come for 8 s (a note between tool
      // calls is followed by more within seconds). We keep following quietly for a while after.
      if (reply?.status === "completed" && reply.text?.trim()) {
        const quiet = r.quietFor ?? 0;
        if (quiet >= 8 && !r.working) setWaiting(false);
        if (quiet >= 45) break;
        same = reply.text === lastText ? same + 1 : 0; lastText = reply.text;
      }
      idle = r.working || reply ? 0 : idle + 1;
      // About a minute and a half with no reply and nothing in progress: say so, rather than wait forever.
      if (idle >= 75) { setProblem("The Bot didn't answer. Its AI model may not be set up yet; check the model key on the OpenBot server."); break; }
    }
    setWaiting(false);
    loadApprovals();
  }, [loadMessages, loadApprovals]);

  async function send(e?: React.FormEvent) {
    e?.preventDefault();
    const body = text.trim();
    if (!body || waiting) return;
    setText(""); setProblem(null);
    try {
      let id = cid;
      if (!id) {
        id = (await call<{ id: string }>(`${base}/conversations`, { method: "POST", body: JSON.stringify({ botId }) })).id;
        write(key(firm.id, botId), id); setCid(id);
      }
      const mid = crypto.randomUUID();
      const mine: Msg = { id: mid, role: "person", botId: null, text: body, status: "completed", createdAt: new Date().toISOString() };
      pendingRef.current = mine;
      setMessages((m) => [...m, mine]);
      await call<{ id: string }>(`${base}/conversations/${id}/messages`, {
        method: "POST", body: JSON.stringify({ id: mid, text: body, botId, context: withScreen ? screen : undefined }),
      });
      void follow(id, mid); // the id we gave the message; OpenBot answers with one of its own (sent.id)
    } catch (err) { setProblem((err as Error).message); setText(body); }
  }

  async function decide(a: Approval, decision: "allow_once" | "deny") {
    try {
      await call(`${base}/approvals/${a.id}/decide`, { method: "POST", body: JSON.stringify({ decision }) });
      setApprovals((x) => x.filter((y) => y.id !== a.id));
      if (cid) void follow(cid, messages.filter((m) => m.role === "person").at(-1)?.id ?? "");
    } catch (err) { setProblem((err as Error).message); }
  }

  function newChat() { write(key(firm.id, botId), null); setCid(null); setMessages([]); setProblem(null); }

  const bots = status?.bots ?? [];
  const bot = bots.find((b) => b.id === botId);
  if (!open) return null;

  return (
    <aside aria-label="Assistant" className="print:hidden fixed bottom-8 right-0 top-0 z-40 flex w-[420px] max-w-[100vw] flex-col border-l border-paper-line bg-paper-card shadow-xl">
      <header className="flex items-center gap-2 border-b border-paper-line px-4 py-3">
        <Sparkles size={16} className="text-brand" />
        <span className="font-semibold">{assistantName}</span>
        {ready && (
          <select aria-label="Bot" value={botId} onChange={(e) => setBotId(e.target.value)} className="ml-2 min-w-0 flex-1 rounded-md border border-paper-line bg-white px-2 py-1 text-sm">
            {bots.map((b) => <option key={b.id} value={b.id}>{b.name}{b.title ? ` · ${b.title}` : ""}</option>)}
          </select>
        )}
        {ready && cid && <button type="button" title="New conversation" aria-label="New conversation" onClick={newChat} className="rounded p-1 text-ink-soft hover:bg-paper-sunk"><RotateCcw size={15} /></button>}
        <button type="button" aria-label="Close assistant" onClick={() => setOpen(false)} className={cn("rounded p-1 text-ink-soft hover:bg-paper-sunk", !ready && "ml-auto")}><X size={16} /></button>
      </header>

      {!status && <div className="flex flex-1 items-center justify-center text-sm text-ink-soft"><Loader2 size={16} className="mr-2 animate-spin" /> Connecting…</div>}

      {status && !status.connected && (
        <div className="space-y-3 p-5 text-sm text-ink-soft">
          <p className="font-medium text-ink">The assistant isn&apos;t connected for {firm.name} yet.</p>
          <p>It runs on OpenBot: an Assistant that follows each workflow&apos;s skill, and an independent Checker that reviews its work, working in your apps with your approval.</p>
          <p>{firm.role === "member" ? "Ask the firm's owner to connect it." : "Your OpenBot server's address and key go in the server settings; see openbot/README.md."}</p>
        </div>
      )}

      {status?.connected && !status.reachable && (
        <div className="m-4 flex gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900"><AlertTriangle size={16} className="mt-0.5 shrink-0" /><span>{status.error ?? "The assistant's server isn't answering right now."}</span></div>
      )}

      {ready && (
        <>
          {approvals.length > 0 && (
            <div className="max-h-56 space-y-2 overflow-y-auto border-b border-paper-line bg-amber-50/60 p-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-amber-900"><ShieldCheck size={14} /> Waiting for your approval</div>
              {approvals.map((a) => (
                <div key={a.id} className="rounded-lg border border-amber-200 bg-white p-2.5 text-sm">
                  <div className="font-medium">{bots.find((b) => b.id === a.botId)?.name ?? a.botId} wants to {a.effect === "write" ? "change" : "read"}: <code className="text-xs">{a.tool}</code></div>
                  {a.scope && <div className="mt-0.5 text-xs text-ink-soft">{a.scope}</div>}
                  {a.args && a.args !== "{}" && <pre className="mt-1 max-h-24 overflow-auto whitespace-pre-wrap rounded bg-paper-sunk p-1.5 text-[11px]">{a.args}</pre>}
                  {status.canDecide ? (
                    <div className="mt-2 flex gap-2">
                      <button type="button" onClick={() => decide(a, "allow_once")} className="rounded-md bg-brand px-2.5 py-1 text-xs font-medium text-white hover:bg-brand-deep">Allow once</button>
                      <button type="button" onClick={() => decide(a, "deny")} className="rounded-md border border-paper-line px-2.5 py-1 text-xs font-medium hover:bg-paper-sunk">Deny</button>
                    </div>
                  ) : <div className="mt-1 text-xs text-ink-soft">An owner or admin decides this.</div>}
                </div>
              ))}
            </div>
          )}

          <BrowserView firmId={firm.id} bot={botId} working={waiting} start={watch} />
          <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto p-4">
            {messages.length === 0 && !waiting && (
              <div className="space-y-2 text-sm text-ink-soft">
                <p><b className="text-ink">{bot?.name ?? "The Bot"}</b>{bot?.role ? `: ${bot.role}` : ""}</p>
                <p>{bkPack ? <>Ask about a client, a close, or what&apos;s waiting. Anything that changes your books or contacts a client comes back here for your approval first.</> : <>Ask about a {recordName}, a workflow, or what&apos;s waiting. Anything that changes your apps or contacts someone comes back here for your approval first.</>}</p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {(bkPack ? ["What needs my attention today?", "Summarize this client's month", "Set up a new workflow with me"] : ["What needs my attention today?", `Summarize this ${recordName}`, "Set up a new workflow with me"]).map((s) => (
                    <button key={s} type="button" onClick={() => setText(s)} className="rounded-full border border-paper-line px-2.5 py-1 text-xs hover:bg-paper-sunk">{s}</button>
                  ))}
                </div>
              </div>
            )}
            {messages.map((m) => {
              const { draft, prose } = m.role === "bot" ? parseWorkflowDraft(m.text) : { draft: null, prose: m.text };
              return (
                <div key={m.id} className={cn("space-y-2", m.role === "person" && "flex justify-end")}>
                  {(prose || !draft) && (
                    <div className={cn("max-w-[88%] whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm", m.role === "person" ? "bg-brand text-white" : "bg-paper-sunk text-ink")}>
                      {prose || (m.status === "waiting" ? m.reason ?? "Waiting for your approval above." : "…")}
                    </div>
                  )}
                  {draft && <div className="max-w-[92%]"><WorkflowProposal draft={draft} /></div>}
                </div>
              );
            })}
            {waiting && <div className="flex items-center gap-2 text-sm text-ink-soft"><Loader2 size={14} className="animate-spin" /> {bot?.name ?? "The Bot"} is working…</div>}
            {problem && <div role="alert" className="flex gap-2 rounded-lg bg-red-50 p-2.5 text-sm text-red-800"><AlertTriangle size={15} className="mt-0.5 shrink-0" />{problem}</div>}
          </div>

          <form onSubmit={send} className="border-t border-paper-line p-3">
            <textarea
              aria-label="Message the assistant" rows={2} value={text} onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(); } }}
              placeholder={`Message ${bot?.name ?? "the assistant"}…`} className="w-full resize-none rounded-lg border border-paper-line px-3 py-2 text-sm outline-none focus:border-brand"
            />
            <div className="mt-2 flex items-center justify-between">
              <label className="flex items-center gap-1.5 text-xs text-ink-soft" title={screen}>
                <input type="checkbox" checked={withScreen} onChange={(e) => setWithScreen(e.target.checked)} aria-label="Include this page" /> Include this page
              </label>
              <button type="submit" disabled={!text.trim() || waiting} className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-deep disabled:opacity-50"><Send size={14} /> Send</button>
            </div>
          </form>
        </>
      )}
    </aside>
  );
}
