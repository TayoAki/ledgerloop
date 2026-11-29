"use client";
// Start a workflow run with the Bot that owns it, for one client or the firm. Shared by the
// workflow page and the generated boards, so a run starts the same way from anywhere.
import { useStore } from "@/lib/store";
import wfBots from "@/lib/openbot-workflows.json";

export const botFor = (wfId: string) => (wfBots as Record<string, { skill: string; bot: string; botName: string }>)[wfId];

export async function runWithBot(firmId: string, wfId: string, clientId: string, missing: string[]) {
  const s = useStore.getState();
  const st = s.wf[wfId];
  const c = s.clients.find((x) => x.id === clientId);
  const res = await fetch(`/api/assistant/${encodeURIComponent(firmId)}/runs`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      workflowId: wfId,
      client: c ? `${c.name}, owner ${c.owner}, ${c.niche}, stage ${c.stage}, fee $${c.fee}/month${c.email ? `, email ${c.email}` : ""}.` : undefined,
      steps: st.steps.map((x) => ({ label: x.label, kind: x.kind, detail: x.detail })),
      playbook: st.playbook?.steps,
      missing,
    }),
  });
  const body = await res.json();
  if (!res.ok) throw new Error(body.title ?? "Couldn't start the run");
  const runId = s.startAgentRun(wfId, clientId, { botId: body.botId, botName: body.botName, conversationId: body.conversationId, messageId: body.messageId, status: "running" });
  return { runId, botName: body.botName as string };
}
