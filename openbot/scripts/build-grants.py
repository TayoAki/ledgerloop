"""Writes ../lib/openbot-grants.json: for each app, the actions each Bot gets, taken from the tools its
skills list in package/skills.yaml. Bots get only what their SOPs use; nothing else is granted."""
import json, yaml
skills = {s["slug"]: s for s in yaml.safe_load(open("package/skills.yaml"))["skills"]}
agents = yaml.safe_load(open("package/agents.yaml"))["agents"]
out = {}
for a in agents:
    for slug in a.get("skills", []):
        for ref in skills[slug].get("tools", []):
            server = ref.split("/")[0]
            if not server.startswith("composio-"): continue
            out.setdefault(server, {}).setdefault(a["id"], set()).add(ref)
out = {app: {bot: sorted(refs) for bot, refs in sorted(bots.items())} for app, bots in sorted(out.items())}
json.dump(out, open("../lib/openbot-grants.json", "w"), indent=2)
for app, bots in out.items(): print(app, {b: len(r) for b, r in bots.items()})

# Which Bot runs each cockpit workflow, and with which skill.
wf_skill = json.load(open("firm-config/workflow-skills.json"))
owner = {s: a["id"] for a in agents for s in a.get("skills", [])}
wf = {w: {"skill": s, "bot": owner[s], "botName": next(a["name"] for a in agents if a["id"] == owner[s])} for w, s in wf_skill.items()}
json.dump(wf, open("../lib/openbot-workflows.json", "w"), indent=2)
print(len(wf), "workflows mapped to Bots")

# Each skill's SOP and tools, so a workflow page can show what its Bot follows and uses.
json.dump({slug: {"title": s["title"], "summary": s["summary"], "instructions": s["instructions"], "tools": s.get("tools", [])} for slug, s in skills.items()},
          open("../lib/openbot-skills.json", "w"), indent=1)
print(len(skills), "skills exported")
