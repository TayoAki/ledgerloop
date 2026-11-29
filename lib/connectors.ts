// The connectors a workflow's Bot uses, worked out from the tools its SOP skill lists.
import skills from "@/lib/openbot-skills.json";
import wfBots from "@/lib/openbot-workflows.json";

export type ConnectorKey = "gmail" | "quickbooks" | "drive" | "research";
export interface Connector { key: ConnectorKey; name: string; tools: { ref: string; name: string; changes: boolean }[] }

const SERVERS: Record<string, { key: ConnectorKey; name: string }> = {
  "composio-gmail": { key: "gmail", name: "Gmail" },
  "composio-quickbooks": { key: "quickbooks", name: "QuickBooks" },
  "google-drive": { key: "drive", name: "Google Drive" },
  "@research": { key: "research", name: "Web research" },
};
const READS = /(^|_)(GET|QUERY|FETCH|LIST|READ|SEARCH|VENDOR_BALANCE)|search|read_|get_|list_|fetch/i;
const pretty = (n: string) => n.replace(/^(GMAIL|QUICKBOOKS)_/, "").replace(/_/g, " ").toLowerCase().replace(/^./, (c) => c.toUpperCase());

export type SkillInfo = { title: string; summary: string; instructions: string; tools: string[] };
export const skillFor = (wfId: string): (SkillInfo & { slug: string; bot: string; botName: string }) | null => {
  const m = (wfBots as Record<string, { skill: string; bot: string; botName: string }>)[wfId];
  const s = m && (skills as Record<string, SkillInfo>)[m.skill];
  return s ? { ...s, slug: m.skill, bot: m.bot, botName: m.botName } : null;
};

export function connectorsFor(wfId: string): Connector[] {
  const s = skillFor(wfId);
  if (!s) return [];
  const out = new Map<ConnectorKey, Connector>();
  for (const ref of s.tools) {
    const [server, name] = ref.split("/");
    const c = SERVERS[server];
    if (!c) continue;
    if (!out.has(c.key)) out.set(c.key, { ...c, tools: [] });
    out.get(c.key)!.tools.push({ ref, name: pretty(name), changes: !READS.test(name) });
  }
  const order: ConnectorKey[] = ["gmail", "quickbooks", "drive", "research"];
  return order.filter((k) => out.has(k)).map((k) => out.get(k)!);
}
