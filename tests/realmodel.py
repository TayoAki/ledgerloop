# Against the REAL model (OpenRouter), opt-in: it spends a few cents of credit. Switch the local
# OpenBot first:  /home/claude/openbot-model.sh real   (and back with: mock)
# Proves what the stand-in can't: a real model's tool calls and progress notes don't end a run or
# a chat early, the report reaches the review item, the chat knows the business, and the
# Assistant's browser shows in the panel.
import asyncio, sys, os, json, time
sys.path.insert(0, os.path.dirname(__file__))
from authlib import signup, sql, B
from playwright.async_api import async_playwright
R = []
def ok(k, v): R.append(bool(v)); print(("PASS " if v else "FAIL ") + k)
async def ask(O, panel, q, until_text=None, limit=120):
    box = panel.locator("textarea").first
    await box.fill(q); t0 = time.time(); await box.press("Enter")
    for i in range(limit // 2):
        await O.wait_for_timeout(2000)
        if i > 2 and not await panel.locator("text=is working").count(): break
    await O.wait_for_timeout(4000)  # anything after the spinner went away
    return time.time() - t0, (await panel.inner_text()).split(q)[-1]
async def main():
    sql('TRUNCATE "User","Firm","VerificationToken","BillingEvent" CASCADE')
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path="/usr/bin/google-chrome")
        O = await (await br.new_context(viewport={"width": 1440, "height": 1000})).new_page(); errs = []; O.on("pageerror", lambda e: errs.append(str(e)))
        await signup(O, "owner@yourfirm.test", "Harbor Rentals", sample=True, pack="property", about="We manage 40 rental units for small landlords in Tucson.")
        await O.goto(B + "/categories/1"); await O.wait_for_timeout(2000)
        await O.locator("main button.-mb-px", has_text="Answer").first.click(); await O.wait_for_timeout(1500)
        card = O.locator("[data-case='a-1']")
        await card.get_by_role("button", name="Run with Assistant").click(); t0 = time.time()
        r = None
        for _ in range(60):
            await O.wait_for_timeout(3000)
            st = json.loads(sql("select data from \"FirmState\" limit 1"))
            r = next((x for x in st.get("runs", []) if x.get("agent")), None)
            if r and r["agent"]["status"] != "running": break
        ok(f"the run finishes ({r and r['agent']['status']}, {time.time()-t0:.0f}s)", r and r["agent"]["status"] == "done")
        rep = (r or {}).get("report") or {}
        ok(f"its report is saved with every step ({len(rep.get('steps', []))})", len(rep.get("steps", [])) >= 3 and rep.get("summary"))
        ok("nothing is claimed for an app that isn't connected", any(s["status"] == "blocked" for s in rep.get("steps", [])))
        col = await O.locator("[data-case='a-1']").locator("xpath=ancestor::*[@data-column]").get_attribute("data-column")
        ok(f"the card moves to the approval step ({col})", col == "You send")
        q = next((x for x in st.get("queue", []) if x.get("status") == "pending" and "Assistant ran it" in (x.get("summary") or "")), None)
        ok("the review item carries the report's summary and to-dos", q and q["draft"].startswith(rep.get("summary", "")[:40]) and "For you:" in q["draft"] and "steps reported" in q["summary"] and not q["summary"].startswith("Assistant ran it · 0"))
        await O.keyboard.press("Control+j"); await O.wait_for_timeout(800)
        panel = O.locator('aside[aria-label="Assistant"]')
        secs, ans = await ask(O, panel, "In one sentence: what does this business do?")
        ok(f"the chat knows the business from the server ({secs:.0f}s)", "Tucson" in ans or "40" in ans)
        ok("and shows no false 'didn't answer'", "didn't answer" not in ans)
        ok("the question stays on screen", "what does this business do?" in await panel.inner_text())
        secs, ans = await ask(O, panel, "Open http://example.com in your browser and tell me its heading. Only read.")
        ok(f"it reads a page in its browser and answers after its tool calls ({secs:.0f}s)", "Example Domain" in ans)
        ok("the panel shows its browser", await panel.locator('[aria-label="The Assistant\'s browser"]').count() == 1)
        await panel.locator('textarea').first.fill("Set up a workflow that chases tenants whose rent is 5 days late. Just propose it, don't ask me questions."); await panel.get_by_role("button", name="Send").click()
        card = panel.get_by_role("region").filter(has_text="Proposed workflow")
        try: await card.first.wait_for(timeout=120000)
        except Exception: pass
        ctext = await card.first.inner_text() if await card.count() else ""
        ok("asked in chat, it proposes a workflow card", bool(ctext))
        ok("with one approval step, the app's", ctext.count("approv") >= 1 and sum(1 for l in ctext.splitlines() if l.strip().endswith("You approve")) <= 1 and not any("approves" in l.lower() and l[:2].strip().rstrip(".").isdigit() for l in ctext.splitlines()))
        if await card.count():
            await card.first.get_by_role("button", name="Add this workflow").click(); await O.wait_for_timeout(2500)
            ok(f"Add makes it a workflow with a board ({O.url.replace(B, '')})", "?w=c-" in O.url and await O.locator("[data-column]").count() >= 3)
        ok(f"no page errors ({errs[:2]})", not errs)
        await br.close()
    print(f"\n{sum(R)}/{len(R)} passed"); sys.exit(0 if all(R) else 1)
asyncio.run(main())
