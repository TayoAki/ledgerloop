# Building a workflow by chatting: the Assistant proposes it as a card, nothing exists until an
# owner presses Add, and then it's a workflow like any other (tab, board, skill). Stand-in model.
import asyncio, sys, os, json
sys.path.insert(0, os.path.dirname(__file__))
from authlib import signup, sql, B
from playwright.async_api import async_playwright
R = []
def ok(k, v): R.append(bool(v)); print(("PASS " if v else "FAIL ") + k)

async def ask(O, panel, text):
    box = panel.locator('textarea[aria-label="Message the assistant"]')
    await box.fill(text); await panel.get_by_role("button", name="Send").click()

async def main():
    sql('TRUNCATE "User","Firm","VerificationToken","BillingEvent" CASCADE'); open("/tmp/mock_anthropic.log", "w").close()
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path="/usr/bin/google-chrome")
        O = await (await br.new_context(viewport={"width": 1440, "height": 950})).new_page(); errs = []; O.on("pageerror", lambda e: errs.append(str(e)))
        await signup(O, "owner@yourfirm.test", "Oak Valley Heating", sample=True, about="HVAC and plumbing company")
        await O.keyboard.press("Control+j"); await O.wait_for_timeout(1200)
        panel = O.locator('aside[aria-label="Assistant"]')
        ok("the panel suggests building a workflow", await panel.get_by_role("button", name="Set up a new workflow with me").count() == 1)
        await ask(O, panel, "Set up a workflow that answers new inquiries")
        card = panel.get_by_role("region", name="Proposed workflow: Answer new inquiries")
        try: await card.wait_for(timeout=60000)
        except Exception: pass
        ok("the Assistant's proposal shows as a card", await card.count() == 1)
        ptext = await panel.inner_text()
        ok("its reply text shows, the raw block doesn't", "Here's a workflow for that." in ptext and "ledgerloop-workflow" not in ptext)
        ctext = await card.inner_text() if await card.count() else ""
        ok("the card lists the steps, approval and rule", all(t in ctext for t in ["A new inquiry email", "Read the inquiry", "Draft a reply", "You approve", "the reply is sent", "No discounts"]))
        ok("an app workflows can't use is left out and said so", "Left out slack" in ctext and "Gmail" in ctext)
        ok("nothing is created before Add", "Answer new inquiries" not in (sql('select data::text from "FirmState"') or ""))
        prompts = [json.loads(l)["user"] for l in open("/tmp/mock_anthropic.log") if "answers new inquiries" in l]
        ok("the Assistant is told the format", bool(prompts) and "ledgerloop-workflow" in prompts[-1])
        ok("and the kinds of record and stages it can pick", bool(prompts) and "Kinds of record and their stages: Jobs" in prompts[-1])
        await card.get_by_role("button", name="Add this workflow").click(); await O.wait_for_timeout(2500)
        ok(f"Add opens the new workflow's tab ({O.url.replace(B, '')})", "/categories/1?w=c-answer-new-inquiries" in O.url)
        cols = await O.locator("[data-column]").count()
        ok(f"its board has a column per step ({cols})", cols >= 4)
        await O.wait_for_timeout(2000)
        data = sql('select data::text from "FirmState"') or ""
        ok("it's saved with its skill and rule", "Answer new inquiries" in data and "Rule: No discounts" in data and "draft a friendly reply" in data)
        if not await panel.count() or not await panel.is_visible():
            await O.keyboard.press("Control+j"); await O.wait_for_timeout(1200)
        card = panel.get_by_role("region", name="Proposed workflow: Answer new inquiries")
        ok("the card then says it was added", await card.get_by_role("link", name="Added · open it").count() == 1)
        await ask(O, panel, "Make a workflow for this in a new category")
        await O.wait_for_timeout(500)
        card2 = panel.get_by_role("region", name="Proposed workflow: Answer new inquiries").nth(1)
        try: await card2.wait_for(timeout=60000)
        except Exception: pass
        ok("a proposal can add a new category", await card2.count() == 1 and "Mock New Category (new)" in await card2.inner_text())
        ok("no page errors", not errs)
        if errs: print(errs[:3])
        await br.close()

asyncio.run(main()); print(f"{sum(R)}/{len(R)} passed"); sys.exit(0 if all(R) else 1)
