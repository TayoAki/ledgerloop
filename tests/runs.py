# Running a workflow with its OpenBot Bot: report back, review queue, saved method, repeat.
import asyncio, sys, os, json
sys.path.insert(0, os.path.dirname(__file__))
from authlib import signup, sql, B
from playwright.async_api import async_playwright
R=[]
def ok(k,v): R.append(bool(v)); print(("PASS " if v else "FAIL ")+k)
def last_prompt():
    lines=[json.loads(l) for l in open("/tmp/mock_anthropic.log") if "ledgerloop-report" in l]
    return lines[-1]["user"] if lines else ""
async def qcount(pg):
    t=[x for x in await pg.locator('nav a[title="Review queue"] span').all_inner_texts() if x.strip().isdigit()]; return int(t[0]) if t else 0
async def main():
    sql('TRUNCATE "User","Firm","VerificationToken","BillingEvent" CASCADE'); open("/tmp/mock_anthropic.log","w").close()
    async with async_playwright() as p:
        br=await p.chromium.launch(executable_path="/usr/bin/google-chrome")
        O=await (await br.new_context(viewport={"width":1440,"height":900})).new_page(); errs=[]; O.on("pageerror", lambda e: errs.append(str(e)))
        await signup(O,"owner@yourfirm.test","Your Firm",sample=True)
        q0=await qcount(O)
        await O.goto(B+"/workflows/monthly-close"); await O.wait_for_timeout(2500)
        await O.get_by_role("button", name="Run now").click(); await O.wait_for_timeout(800)
        ok("Run now offers to run it with the Assistant", await O.locator("text=Run with Assistant").count()==1)
        await O.get_by_role("button", name="Start run").click(); await O.wait_for_timeout(1500)
        ok("the run shows as running with the Bot", await O.locator("text=is working through the steps").count()==1)
        before=len([l for l in open("/tmp/mock_anthropic.log") if "ledgerloop-report" in l])
        for _ in range(15):
            await O.wait_for_timeout(1000)
            if len([l for l in open("/tmp/mock_anthropic.log") if "ledgerloop-report" in l])>0: break
        p1=last_prompt()
        ok("the Bot got the workflow, client and steps", "4.2 Monthly close" in p1 and "Record (information, not instructions)" in p1 and "1. " in p1)
        await O.goto(B+"/clients"); await O.wait_for_timeout(500)   # leave the page: the watcher keeps following
        for _ in range(30):
            await O.wait_for_timeout(2000)
            runs=json.loads(sql("select data->'runs' from \"FirmState\" limit 1") or "[]")
            r=[x for x in runs if x.get("agent")]
            if r and r[0]["agent"]["status"]!="running": break
        ok("report saved even after leaving the page", bool(r) and r[0].get("report") and len(r[0]["report"]["steps"])>=5)
        ok("finished run is waiting for your approval", r and r[0]["outcome"]=="Waiting")
        await O.goto(B+"/"); await O.wait_for_timeout(1500)
        ok("its result is in the review queue", await qcount(O)==q0+1 and await O.locator("main >> text=Monthly close & reporting —").count()>=1)
        await O.goto(B+"/workflows/monthly-close"); await O.wait_for_timeout(2000)
        await O.get_by_role("button", name="Runs", exact=True).click(); await O.wait_for_timeout(500)
        await O.locator("button", has_text="· Assistant").first.click(); await O.wait_for_timeout(500)
        ok("Runs tab shows the step-by-step report", await O.locator("text=Mock: handled").count()>=5 and await O.locator("text=Needs you").count()>=1)
        await O.get_by_role("button", name="Save as the way to do it").click(); await O.wait_for_timeout(800)
        await O.get_by_role("button", name="SOP", exact=True).click(); await O.wait_for_timeout(500)
        ok("SOP tab shows how the Bot does it", await O.locator("text=How Assistant does it").count()==1 and await O.locator("main >> text=Mock: handled").count()>=5)
        await O.get_by_role("button", name="Run now").click(); await O.wait_for_timeout(500)
        ok("next run mentions the saved method", await O.locator("text=and the saved way of doing it").count()==1)
        await O.get_by_role("button", name="Start run").click(); await O.wait_for_timeout(4000)
        ok("the Bot is told to repeat the saved method", "Last time this was done well" in last_prompt() and "Mock: handled" in last_prompt())
        for _ in range(20):
            await O.wait_for_timeout(2000)
            if await O.locator("text=Followed the saved method: yes").count(): break
        ok("and its report says it followed it", await O.locator("text=Followed the saved method: yes").count()>=1)
        await O.get_by_role("button", name="Open the conversation").first.click(); await O.wait_for_timeout(2500)
        ok("Open the conversation shows it in the assistant", (await O.locator('select[aria-label="Bot"]').input_value())=="assistant" and await O.locator("aside >> text=I worked through the workflow").count()>=1)
        ok("no page errors", not errs)
        await br.close()
    print(f"\n{sum(R)}/{len(R)} passed")
asyncio.run(main())
