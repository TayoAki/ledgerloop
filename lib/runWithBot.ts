"use client";
// Start a workflow run with the Bot that owns it, for one client or the firm. Shared by the
// workflow page and the generated boards, so a run starts the same way from anywhere.
import { useStore } from "@/lib/store";
import { skillFor, BOT_NAMES } from "@/lib/connectors";
import { getWorkflowDef } from "@/lib/defs";

/** Who runs a workflow: its pack Bot, or the Bot chosen for a custom workflow. */
export const botFor = (wfId: string) => {
  const s = skillFor(getWorkflowDef(wfId) ?? wfId);
  return s ? { bot: s.bot, botName: s.botName, skill: s.custom ? s.title : s.slug, custom: s.custom } : undefined;
};

export async function runWithBot(firmId: string, wfId: string, clientId: string, missing: string[]) {
  const s = useStore.getState();
  const st = s.wf[wfId];
  const c = s.clients.find((x) => x.id === clientId);
  const rec = (s.records ?? []).find((x) => x.id === clientId);
  const def = getWorkflowDef(wfId);
  const sk = def ? skillFor(def) : null;
  const res = await fetch(`/api/assistant/${encodeURIComponent(firmId)}/runs`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      workflowId: wfId,
      ...(clientId ? { recordId: clientId } : {}),
      client: c ? `${c.name}, owner ${c.owner}, ${c.niche}, stage ${c.stage}, fee $${c.fee}/month${c.email ? `, email ${c.email}` : ""}.`
        : rec ? `${rec.name} (${s.defs.recordTypes.find((t) => t.id === rec.typeId)?.name ?? rec.typeId}), stage ${rec.stage}${Object.entries(rec.fields).map(([k, v]) => `, ${k}: ${v}`).join("")}.` : undefined,
      // A workflow the firm wrote (or a non-bookkeeping pack) carries its own definition and skill.
      ...(def && sk?.custom ? { def: { code: def.code, name: def.name, trigger: def.trigger, approve: def.approve, guardrail: def.guardrail }, skill: { title: sk.title, instructions: sk.instructions }, botId: sk.bot } : {}),
      steps: st.steps.map((x) => ({ label: x.label, kind: x.kind, detail: x.detail })),
      playbook: st.playbook?.steps,
      missing,
    }),
  });
  const body = await res.json();
  if (!res.ok) throw new Error(body.title ?? "Couldn't start the run");
  const botName = BOT_NAMES[body.botId as string] ?? body.botName;
  const runId = s.startAgentRun(wfId, clientId, { botId: body.botId, botName, conversationId: body.conversationId, messageId: body.messageId, status: "running" });
  return { runId, botName: botName as string };
}
