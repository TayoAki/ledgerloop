// Where a firm's mail headers come from. Only headers are read (sender, recipients, subject, time,
// Gmail's category labels): never a message body, and nothing is ever written to the mailbox.
//   - Gmail through Composio, for the firm's connected account (COMPOSIO_API_KEY, or _<FIRM_ID>).
//   - A file of sample mail for local tests (ORGANIZE_MAIL_FIXTURE), never on a hosted service.
import { readFile } from "node:fs/promises";
import type { Message } from "@/lib/organize/engine";

export interface MailSource { kind: "gmail" | "fixture"; address: string | null; list(days: number): Promise<Message[]> }

const COMPOSIO = process.env.COMPOSIO_API_BASE ?? "https://backend.composio.dev/api/v3";
const keyFor = (firmId: string, owner: boolean) => process.env[`COMPOSIO_API_KEY_${firmId}`] ?? (owner ? process.env.COMPOSIO_API_KEY : undefined);
const JUNK_LABELS = ["CATEGORY_PROMOTIONS", "CATEGORY_SOCIAL", "CATEGORY_UPDATES", "CATEGORY_FORUMS", "SPAM", "TRASH"];

/** "Dana Ruiz <dana@acme.com>, kim@x.com" → [{email, name}] */
export function parseAddresses(v: unknown): { email: string; name?: string }[] {
  const list = Array.isArray(v) ? v.map(String) : typeof v === "string" ? v.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/) : [];
  return list.map((part) => {
    const m = part.match(/^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/);
    const email = (m ? m[2]! : part).trim().toLowerCase();
    return { email, name: m?.[1]?.trim() || undefined };
  }).filter((a) => /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(a.email));
}

export async function mailSourceFor(firm: { id: string; plan: string }): Promise<MailSource | null> {
  const fixture = process.env.ORGANIZE_MAIL_FIXTURE;
  if (fixture && !process.env.RAILWAY_ENVIRONMENT) {
    const src: MailSource = {
      kind: "fixture", address: null,
      async list() {
        const f = JSON.parse(await readFile(fixture, "utf8")) as { account: string; messages: Message[] };
        src.address = f.account;
        return f.messages;
      },
    };
    return src;
  }
  const apiKey = keyFor(firm.id, firm.plan === "owner");
  if (!apiKey) return null;
  const headers = { "x-api-key": apiKey, "Content-Type": "application/json" };
  const accounts = await fetch(`${COMPOSIO}/connected_accounts?toolkit_slugs=gmail&statuses=ACTIVE&limit=5`, { headers, cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const acct = accounts?.items?.[0] as { id: string; user_id?: string } | undefined;
  if (!acct) return null;
  const src: MailSource = {
    kind: "gmail", address: null,
    async list(days: number) {
      const out: Message[] = [];
      let pageToken: string | undefined;
      for (let page = 0; page < 5; page++) { // at most about 500 messages a scan
        const r = await fetch(`${COMPOSIO}/tools/execute/GMAIL_FETCH_EMAILS`, {
          method: "POST", headers, cache: "no-store",
          body: JSON.stringify({ connected_account_id: acct.id, user_id: acct.user_id, version: "latest",
            arguments: { user_id: "me", query: `newer_than:${days}d -in:chats`, max_results: 100, include_payload: false, verbose: false, ...(pageToken ? { page_token: pageToken } : {}) } }),
        });
        const body = await r.json().catch(() => null) as { successful?: boolean; error?: string; data?: { messages?: Record<string, unknown>[]; nextPageToken?: string } } | null;
        if (!r.ok || !body?.successful) throw new Error(body?.error ?? `Gmail read failed (${r.status})`);
        for (const m of body.data?.messages ?? []) {
          const labels = (m.labelIds as string[] | undefined) ?? [];
          const from = parseAddresses(m.sender ?? m.from)[0];
          if (!from) continue;
          const at = Number(m.messageTimestamp) ? Number(m.messageTimestamp) * (String(m.messageTimestamp).length <= 10 ? 1000 : 1) : Date.parse(String(m.messageTimestamp ?? m.date ?? ""));
          out.push({
            threadId: String(m.threadId ?? m.messageId), from: from.email, fromName: from.name,
            to: parseAddresses(m.to).map((a) => a.email), cc: parseAddresses(m.cc).map((a) => a.email),
            subject: String(m.subject ?? "").slice(0, 300), at: Number.isFinite(at) ? at : Date.now(),
            outgoing: labels.includes("SENT"), junk: labels.some((l) => JUNK_LABELS.includes(l)),
          });
        }
        pageToken = body.data?.nextPageToken;
        if (!pageToken) break;
      }
      // The connected address is whoever sent the SENT mail.
      src.address = out.find((m) => m.outgoing)?.from ?? null;
      return out;
    },
  };
  return src;
}
