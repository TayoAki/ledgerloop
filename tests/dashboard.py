# Category dashboard tabs, and workflows showing the Bot, skill and connectors they use.
import asyncio, sys, os, json
sys.path.insert(0, os.path.dirname(__file__))
from authlib import signup, sql, B
from playwright.async_api import async_playwright
R=[]
def ok(k,v): R.append(bool(v)); print(("PASS " if v else "FAIL ")+k)
SIZES={1:4,2:3,3:2,4:4,5:5,6:7}
async def main():
    sql('TRUNCATE "User","Firm","VerificationToken","BillingEvent" CASCADE'); open("/tmp/mock_anthropic.log","w").close()
    async with async_playwright() as p:
        br=await p.chromium.launch(executable_path="/usr/bin/google-chrome")
        O=await (await br.new_context(viewport={"width":1440,"height":1000})).new_page(); errs=[]; O.on("pageerror", lambda e: errs.append(str(e)))
        await signup(O,"owner@yourfirm.test","Your Firm",sample=True)
        await O.locator('nav a[title="Dashboard"]').click(); await O.wait_for_timeout(2000)
        tabs=await O.locator("main button").filter(has_text=". ").all_inner_texts()
        ok(f"dashboard has a tab per category ({len(tabs)})", len([t for t in tabs if t[:1].isdigit()])>=6)
        for g,name in [(1,"Get clients"),(2,"Sales"),(3,"Start a client"),(4,"Recurring delivery"),(5,"Annual & seasonal"),(6,"Running the firm")]:
            await O.get_by_role("button", name=f"{g}. {name}", exact=True).click(); await O.wait_for_timeout(700)
            rows=await O.locator(f"text=Workflows in {name}").locator("xpath=ancestor::div[contains(@class,'rounded-xl')]").locator("tbody tr").count()
            stats=await O.locator("main .grid > div.rounded-xl").count()
            ok(f"{g}. {name}: 4 numbers and its {SIZES[g]} workflows", stats>=4 and rows==SIZES[g])
        await O.get_by_role("button", name="1. Get clients", exact=True).click(); await O.wait_for_timeout(500)
        ok("Get clients shows open leads", await O.locator("main >> text=Verde Landscaping").count()>=1 and await O.locator("text=Where clients come from").count()==1)
        ok("each workflow shows its Bot and skill", await O.locator("main >> text=Lead Desk").count()>=1 and await O.locator("main >> text=thumbtack-lead-response").count()==1)
        ok("each workflow shows the apps it uses with status", await O.locator("main span[title^='Gmail:']").count()>=3)
        await O.get_by_role("button", name="4. Recurring delivery", exact=True).click(); await O.wait_for_timeout(500)
        ok("Recurring delivery shows this month's closes", await O.locator("text=This month's closes").count()==1 and await O.locator("main >> text=Square statements missing").count()>=1)
        await O.get_by_role("button", name="6. Running the firm", exact=True).click(); await O.wait_for_timeout(500)
        ok("Running the firm shows recurring revenue and rates", await O.locator("text=Monthly recurring").count()==1 and await O.locator("text=Client profitability").count()==1)
        await O.get_by_role("button", name="4. Recurring delivery", exact=True).click(); await O.wait_for_timeout(500)
        await O.locator("tr", has_text="Weekly reconciliation").get_by_role("link", name="Run").click(); await O.wait_for_timeout(2500)
        ok("Run from the dashboard opens Run now on the workflow", await O.locator("text=Run with Close Desk").count()==1)
        ok("Run now says which apps aren't ready", await O.locator("text=Not ready:").count()==1)
        await O.get_by_role("button", name="Start run").click()
        for _ in range(15):
            await O.wait_for_timeout(1000)
            L=[json.loads(l) for l in open("/tmp/mock_anthropic.log") if "ledgerloop-report" in l]
            if L: break
        ok("the Bot is told which apps aren't connected", bool(L) and "Not connected for this firm right now" in L[-1]["user"] and "QuickBooks" in L[-1]["user"])
        await O.get_by_role("button", name="Cancel").click() if await O.get_by_role("button", name="Cancel").count() else None
        await O.get_by_role("button", name="SOP", exact=True).click(); await O.wait_for_timeout(800)
        ok("SOP tab shows who runs it and with which tools", await O.locator("text=Who runs it, and with what").count()==1 and await O.locator("main >> text=Get transaction list report").count()>=1)
        ok("no page errors", not errs)
        await br.close()
    print(f"\n{sum(R)}/{len(R)} passed")
asyncio.run(main())
