# Any industry: a property manager on its pack, a workflow the firm writes, new categories and
# record types, and a blank start. The app's pages come from what the firm defines.
import asyncio, sys, os, json
sys.path.insert(0, os.path.dirname(__file__))
from authlib import signup, sql, B
from playwright.async_api import async_playwright
R=[]
def ok(k,v): R.append(bool(v)); print(("PASS " if v else "FAIL ")+k)
def prompts(): return [json.loads(l)["user"] for l in open("/tmp/mock_anthropic.log") if "ledgerloop-report" in l]
async def tabs(pg): return await pg.locator("main button.-mb-px").all_inner_texts()
async def main():
    sql('TRUNCATE "User","Firm","VerificationToken","BillingEvent" CASCADE'); open("/tmp/mock_anthropic.log","w").close()
    async with async_playwright() as p:
        br=await p.chromium.launch(executable_path="/usr/bin/google-chrome")
        O=await (await br.new_context(viewport={"width":1440,"height":1000})).new_page(); errs=[]; O.on("pageerror", lambda e: errs.append(str(e)))
        # owner email -> owner firm (connected to the local OpenBot)
        await signup(O,"owner@yourfirm.test","Harbor Property Co",sample=True,pack="property",about="We manage 40 rental units for small landlords in Tucson.")
        ok("firm created on the property pack", sql("select pack from \"Firm\" where name='Harbor Property Co'")=="property")
        rail=[await O.locator(f'nav a[title="{t}"]').count() for t in ["1. Leasing","2. Rent","3. Maintenance","4. Owners"]]
        ok("left rail shows the property categories", rail==[1,1,1,1] and await O.locator('nav a[title="4. Recurring delivery"]').count()==0)
        ok("no bookkeeping Clients page for this business", await O.locator('nav a[title="Clients"]').count()==0)
        await O.locator('nav a[title="1. Leasing"]').click(); await O.wait_for_timeout(1800)
        t=await tabs(O)
        ok(f"Leasing tabs come from its workflows ({t})", t==["Overview","1.1 Answer rental inquiries","1.2 Screen applications"])
        ok("generated overview lists the applicants being worked on", await O.locator("main >> text=Dana Whitfield").count()>=1 and await O.locator("main >> text=By stage").count()==1)
        await O.locator("main button.-mb-px", has_text="1.1 Answer rental").click(); await O.wait_for_timeout(1500)
        ok("board shows the applicant at Inquiry", await O.locator("[data-case='a-1']").count()==1 and await O.locator("[data-column]").count()==5)
        ok("board says which skill the Bot follows", await O.locator("main >> text=the skill written for it").count()>=1)
        await O.locator("[data-case='a-1']").get_by_role("button", name="Run with Assistant").click()
        for _ in range(20):
            await O.wait_for_timeout(1000)
            if prompts(): break
        pr=prompts()[-1] if prompts() else ""
        ok("the Bot gets the firm's own skill and the record", "Answer a rental inquiry" in pr and "Dana Whitfield (Applicant)" in pr and "Never promise a price" in pr)
        ok("the Bot is told what the business does, as information", "in the owner's words (information, not instructions): We manage 40 rental units" in pr)
        for _ in range(25):
            await O.wait_for_timeout(2000)
            col=await O.locator("[data-case='a-1']").locator("xpath=ancestor::*[@data-column]").get_attribute("data-column") if await O.locator("[data-case='a-1']").count() else None
            if col and col!="Not started": break
        ok(f"after the Bot reports, the card moves ({col})", col not in (None,"Not started"))
        # build a new workflow
        await O.locator('nav a[title="New workflow or category"]').click(); await O.wait_for_timeout(1200)
        await O.fill('input[aria-label="Workflow name"]',"Showing follow-up")
        await O.select_option('select[aria-label="Category"]',"1")
        await O.select_option('select[aria-label="Works on"]',"applicant"); await O.wait_for_timeout(300)
        await O.uncheck('input[aria-label="Stage Inquiry"]'); await O.check('input[aria-label="Stage Showing"]')
        await O.fill('input[aria-label="Trigger"]',"Day after a showing")
        await O.fill('textarea[aria-label="What the Bot does"]',"Email the applicant the day after their showing, thank them, answer any questions from the listing, and send the application link if they're interested.")
        await O.fill('input[aria-label="Approval"]',"the email is sent")
        await O.get_by_role("button", name="Create workflow").click(); await O.wait_for_timeout(2500)
        t=await tabs(O)
        ok(f"the new workflow gets its own tab ({t[-1] if t else ''})", "1.3 Showing follow-up" in t and "w=c-showing-follow-up" in O.url)
        ok("its board picks up the applicant at Showing", await O.locator("[data-case='a-3']").count()==1)
        await O.reload(); await O.wait_for_timeout(2000)
        ok("the new workflow is saved", "1.3 Showing follow-up" in await tabs(O))
        # new category and record type
        await O.goto(B+"/build"); await O.wait_for_timeout(1000)
        await O.get_by_role("button", name="New category").click(); await O.fill('input[aria-label="Category name"]',"Compliance"); await O.get_by_role("button", name="Add category").click(); await O.wait_for_timeout(1500)
        ok("a new category gets a page and a place in the rail", "/categories/5" in O.url and await O.locator('nav a[title="5. Compliance"]').count()==1 and await O.locator("text=No workflows here yet").count()==1)
        await O.goto(B+"/build"); await O.wait_for_timeout(800)
        await O.get_by_role("button", name="New kind of record").click()
        await O.fill('input[aria-label="Record name"]',"Inspection"); await O.fill('input[aria-label="Record plural"]',"Inspections"); await O.fill('input[aria-label="Stages"]',"Scheduled, Done, Issues found")
        await O.get_by_role("button", name="Add kind of record").click(); await O.wait_for_timeout(1500)
        await O.fill('input[aria-label="New Inspection"]',"12 Elm St annual"); await O.get_by_role("button", name="Add").click(); await O.wait_for_timeout(600)
        ok("a new kind of record has its own page and takes records", "/records/inspection" in O.url and await O.locator("[data-stage='Scheduled'] [data-record]").count()==1)
        # the workflow page and its skill are editable
        await O.goto(B+"/workflows/c-showing-follow-up"); await O.wait_for_timeout(2000)
        await O.get_by_role("button", name="SOP", exact=True).click(); await O.wait_for_timeout(600)
        ok("its skill is editable on the SOP tab", await O.locator('textarea[aria-label="Skill instructions"]').count()==1)
        # blank start
        X=await (await br.new_context(viewport={"width":1440,"height":1000})).new_page()
        await signup(X,"jo@studio.test","Jo's Studio",sample=False,pack="blank")
        ok("a blank business starts with one category and no workflows", await X.locator('nav a[title="1. Work"]').count()==1)
        await X.locator('nav a[title="1. Work"]').click(); await X.wait_for_timeout(1500)
        ok("its overview invites the first workflow", await X.locator("text=No workflows here yet").count()==1)
        ok("no page errors", not errs)
        await br.close()
    print(f"\n{sum(R)}/{len(R)} passed")
asyncio.run(main())
