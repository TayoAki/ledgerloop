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

// Set by the client so a workflow id can be resolved to a firm's own definition.
let customLookup: ((id: string) => WfRef | undefined) | null = null;
export const setCustomLookup = (f: (id: string) => WfRef | undefined) => { customLookup = f; };

export type SkillInfo = { title: string; summary: string; instructions: string; tools: string[] };
type WfRef = string | { id: string; skill?: { title: string; instructions: string; tools: string[] }; botId?: string };
export const BOT_NAMES: Record<string, string> = { assistant: "Assistant", checker: "Checker" };
/** The seven Bots of the first package were merged into the Assistant; old references still work. */
const RETIRED = new Set(["lead-desk", "sales-desk", "onboarding-desk", "close-desk", "year-end-desk", "firm-ops"]);
export const currentBot = (id?: string | null) => (!id || RETIRED.has(id) ? "assistant" : id);

/** The skill and Bot behind a workflow: a built-in pack skill, or the one written for the workflow. */
export const skillFor = (wf: WfRef): (SkillInfo & { slug: string; bot: string; botName: string; custom: boolean }) | null => {
  if (typeof wf === "string") { const found = customLookup?.(wf); if (found && typeof found !== "string") wf = found; }
  const id = typeof wf === "string" ? wf : wf.id;
  const m = (wfBots as Record<string, { skill: string; bot: string; botName: string }>)[id];
  const s = m && (skills as Record<string, SkillInfo>)[m.skill];
  if (s) return { ...s, slug: m.skill, bot: m.bot, botName: m.botName, custom: false };
  if (typeof wf !== "string" && wf.skill) {
    const bot = currentBot(wf.botId);
    return { title: wf.skill.title, summary: "", instructions: wf.skill.instructions, tools: wf.skill.tools, slug: "written for this workflow", bot, botName: BOT_NAMES[bot] ?? bot, custom: true };
  }
  return null;
};

export function connectorsFor(wf: WfRef): Connector[] {
  const s = skillFor(typeof wf === "string" ? (customLookup?.(wf) ?? wf) : wf);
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
