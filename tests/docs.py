# SOPs & docs: written by the app from each firm's own workflows, never links out to anything.
# A bookkeeping SOP carries its built-in skill; an imported pack's carries its own and its references;
# a workflow the firm builds gets its SOP at once; the handbook prints clean.
import asyncio, sys, os
sys.path.insert(0, os.path.dirname(__file__))
from authlib import signup, sql, B
from playwright.async_api import async_playwright
R = []
def ok(k, v): R.append(bool(v)); print(("PASS " if v else "FAIL ") + k)
async def external_links(pg):
    return await pg.eval_on_selector_all("main a[href]", "els => els.map(e => e.href).filter(h => !h.startsWith(location.origin))")
async def main():
    sql('TRUNCATE "User","Firm","VerificationToken","BillingEvent" CASCADE')
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path="/usr/bin/google-chrome")
        errs = []
        async def fresh():
            pg = await (await br.new_context(viewport={"width": 1440, "height": 1000})).new_page(); pg.on("pageerror", lambda e: errs.append(str(e))); return pg
        # Bookkeeping
        K = await fresh()
        await signup(K, "kim@books.test", "Kim Books", sample=True)
        await K.goto(B + "/docs"); await K.wait_for_timeout(1800)
        cards = await K.locator('main a[aria-label^="SOP "]').count()
        ok(f"one SOP per workflow ({cards})", cards == 25)
        ok("nothing on the docs page links out of the app", not await external_links(K))
        await K.locator('main a[aria-label="SOP 1.1 Thumbtack lead response"]').click(); await K.wait_for_timeout(1500)
        body = await K.locator("article.sop").inner_text()
        ok("the SOP shows its trigger, approval and rule", "Starts when" in body and "A person approves" in body and "Never" in body)
        ok("and the instructions the Assistant follows", "How the work is done" in body and "Read the lead" in body)
        ok("the SOP page doesn't link out either", not await external_links(K))
        # the workflow page's SOP tab points here, not to an outside doc
        await K.goto(B + "/workflows/thumbtack-lead"); await K.wait_for_timeout(1500)
        await K.get_by_role("button", name="SOP", exact=True).click(); await K.wait_for_timeout(500)
        ok("the workflow's SOP tab opens the in-app SOP", await K.locator('a[href="/docs/thumbtack-lead"]').count() == 1 and await K.locator('a[href*="claude.ai"]').count() == 0)
        # print: only the document
        await K.goto(B + "/docs/handbook"); await K.wait_for_timeout(2000)
        n = await K.locator("article.sop").count()
        ok(f"the handbook holds every SOP ({n})", n == 25 and await K.locator("h1", has_text="Kim Books: operations handbook").count() == 1)
        await K.emulate_media(media="print")
        ok("printing hides the app around it", not await K.locator("nav").first.is_visible() and not await K.locator("footer").first.is_visible() and await K.locator("article.sop").first.is_visible())
        await K.emulate_media(media="screen")
        # Imported pack (auto repair) and a firm-built workflow
        A = await fresh()
        await signup(A, "ari@shop.test", "Ari Auto", sample=True, about="We're an auto repair shop")
        ok("the imported pack was picked", sql("select pack from \"Firm\" where name='Ari Auto'") == "auto-repair")
        await A.goto(B + "/docs"); await A.wait_for_timeout(1800)
        ok("its SOPs are listed under its own categories", await A.locator("main h2", has_text="2. Estimates").count() == 1)
        await A.locator('main a[aria-label="SOP 2.1 Draft estimate approval messages"]').click(); await A.wait_for_timeout(1500)
        body = await A.locator("article.sop").inner_text()
        ok("its SOP has the imported skill and its reference file", "Match the repair order" in body and "Reference: references/repair-authorization-cover-sheet.md" in body)
        ok("and the record type it works on", "Repair orders at Inspected" in body)
        await A.goto(B + "/build"); await A.wait_for_timeout(1200)
        await A.fill('input[aria-label="Workflow name"]', "Tire storage reminders")
        await A.fill('input[aria-label="Trigger"]', "Each spring and fall")
        await A.fill('textarea[aria-label="What the Bot does"]', "List customers with stored tires and draft a reminder to book their seasonal swap.")
        await A.get_by_role("button", name="Create workflow").click(); await A.wait_for_timeout(2500)
        await A.goto(B + "/docs"); await A.wait_for_timeout(1500)
        ok("a workflow the firm builds gets its SOP at once", await A.locator('main a[aria-label$="Tire storage reminders"]').count() == 1)
        ok(f"no page errors ({errs[:2]})", not errs)
        await br.close()
    print(f"\n{sum(R)}/{len(R)} passed"); sys.exit(0 if all(R) else 1)
asyncio.run(main())
