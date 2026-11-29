// The apps LedgerLoop's Bots work in, connected through OpenBot's Composio broker.
import grants from "@/lib/openbot-grants.json";

export const APPS = {
  gmail: { id: "composio-gmail", directoryEntryId: "directory:gmail", name: "Gmail", blurb: "Read client email, file attachments and draft replies. Bots draft; you send." },
  quickbooks: { id: "composio-quickbooks", directoryEntryId: "directory:quickbooks", name: "QuickBooks Online", blurb: "Read reports and transactions, draft journal entries and bills. Paying, transferring and deleting are blocked." },
} as const;
export type AppKey = keyof typeof APPS;
export const isAppKey = (k: string): k is AppKey => k in APPS;

/** For one app: the actions each Bot gets, from the tools its SOP skills list. */
export const grantsFor = (key: AppKey) => (grants as Record<string, Record<string, string[]>>)[APPS[key].id] ?? {};
