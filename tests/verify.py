import asyncio, json
import sys, time
sys.path.insert(0,__import__('os').path.dirname(__file__))
from authlib import signup
from playwright.async_api import async_playwright
B="http://localhost:3100"
R={}
def ok(k,v): R[k]=v; print(("PASS " if v else "FAIL ")+k)
async def badge(pg):
    t = [x for x in await pg.locator('nav a[title="Review queue"] span').all_inner_texts() if x.strip().isdigit()]
    return int(t[0]) if t else 0
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path="/usr/bin/google-chrome")
        ctx=await b.new_context(viewport={"width":1440,"height":900}, permissions=["clipboard-read","clipboard-write"])
        pg=await ctx.new_page(); errs=[]
        await signup(pg, f'test{int(time.time()*1000)}@verify.test', 'Test Practice', sample=True)
        pg.on("pageerror", lambda e: errs.append(str(e)[:200]))
        pg.on("console", lambda m: m.type=="error" and errs.append(m.text[:200]))
        await pg.goto(B+"/"); await pg.wait_for_timeout(1200)
        b0=await badge(pg)
        # Thumbtack copy + mark sent (Verde)
        await pg.locator("main >> text=First reply to Verde Landscaping").click()
        await pg.get_by_role("button", name="Copy reply").click(); await pg.wait_for_timeout(200)
        clip = await pg.evaluate("navigator.clipboard.readText()")
        ok("1.6 copy puts the draft on the clipboard", clip.startswith("Hi Luis"))
        await pg.get_by_role("button", name="Mark as sent").click(); await pg.wait_for_timeout(300)
        b1=await badge(pg); ok("2 rail badge updates after approval", b1==b0-1)
        await pg.goto(B+"/clients/verde-landscaping"); await pg.wait_for_timeout(800)
        ok("2 client page reflects approval (0 waiting)", await pg.locator("text=Waiting on you (0)").count()==1)
        ok("1.6 mark-as-sent moves lead to Intake", await pg.locator('select[aria-label="Client stage"]').input_value()=="Intake")
        # persistence
        await pg.goto(B+"/"); await pg.reload(); await pg.wait_for_timeout(1200)
        _b=await badge(pg); _t=await pg.locator("main >> text=Sent in Thumbtack").count()
        ok("1 approval survives refresh", _b==b1 and _t>=1)
        # waiting lane
        await pg.locator("main >> text=Proposal — Keystone HVAC").click()
        await pg.get_by_role("button", name="Waiting on client", exact=True).click(); await pg.wait_for_timeout(300)
        await pg.locator("aside button", has_text="Waiting on client").first.click(); await pg.wait_for_timeout(300)
        ok("5 waiting-on-client lane shows item", await pg.locator("main >> text=Proposal — Keystone HVAC").count()==1)
        await pg.locator("main >> text=Proposal — Keystone HVAC").click()
        await pg.get_by_role("button", name="Client responded").click(); await pg.wait_for_timeout(300)
        ok("5 client responded returns item to queue", await pg.locator("main >> text=Proposal — Keystone HVAC").count()==1)
        # standing rule
        await pg.locator("main >> text=Prepaid software amortization").click()
        await pg.get_by_role("button", name="Approve + make standing rule").click(); await pg.wait_for_timeout(300)
        # bulk approve
        before = await pg.locator("main >> text=% confidence").count()
        await pg.locator("button", has_text="Approve all").click(); await pg.wait_for_timeout(400)
        after = await pg.locator("main >> text=% confidence").count()
        ok(f"5 bulk approve clears several at once ({before}->{after})", after < before-1)
        ok("5 fraud flag never bulk-approved", await pg.locator("main >> text=Vendor bank details change request").count()==1)
        # select + approve selected
        cbs = pg.locator('main input[type=checkbox]:not([disabled])')
        n = await cbs.count()
        if n>1:
            await cbs.nth(1).check(); await pg.get_by_role("button", name="Approve selected").click(); await pg.wait_for_timeout(300)
        ok("5 approve selected works", (await pg.locator("main >> text=% confidence").count()) < after or n<=1)
        # settings: standing rule & stagger
        await pg.goto(B+"/settings"); await pg.wait_for_timeout(700); await pg.get_by_role("button", name="Close schedule", exact=True).click(); await pg.wait_for_timeout(200)
        await pg.get_by_role("button", name="Auto-stagger").click(); await pg.wait_for_timeout(300)
        counts = await pg.locator("text=/\\d+ closes/").all_inner_texts()
        ok(f"3 auto-stagger spreads closes {counts}", sum(1 for c in counts if not c.startswith("0"))>=2)
        await pg.locator("aside button", has_text="Standing rules").click(); await pg.wait_for_timeout(300)
        ok("3 standing rule created from queue", await pg.locator("text=Prepaid software amortization").count()==1)
        # canvas
        await pg.goto(B+"/workflows/monthly-close"); await pg.wait_for_timeout(1500)
        n0 = await pg.locator(".react-flow__node").count(); e0 = await pg.locator(".react-flow__edge").count()
        await pg.locator(".react-flow__node", has_text="Tie out sub-ledgers").click()
        await pg.fill('input[aria-label="Step name"]', "Tie out sub-ledgers & clearing"); await pg.wait_for_timeout(300)
        ok("3 rename updates canvas node", await pg.locator(".react-flow__node", has_text="Tie out sub-ledgers & clearing").count()==1)
        await pg.get_by_role("button", name="Add Guardrail").click(); await pg.wait_for_timeout(500)
        n1 = await pg.locator(".react-flow__node").count(); e1 = await pg.locator(".react-flow__edge").count()
        ok(f"3 add step inserts + connects ({n0}->{n1} nodes, {e0}->{e1} edges)", n1==n0+1 and e1==e0+1)
        idx = await pg.evaluate("""() => [...document.querySelectorAll('.react-flow__node')].map(n=>n.innerText.split('\\n').join(' ')).findIndex(t=>t.includes('New guardrail'))""")
        ok("3 new step placed right after the selected step (#4)", await pg.locator(".react-flow__node", has_text="New guardrail").locator("text=#4").count()==1)
        await pg.get_by_role("button", name="Pause").click(); await pg.wait_for_timeout(200)
        await pg.reload(); await pg.wait_for_timeout(1500)
        ok("1 canvas edits survive refresh", await pg.locator(".react-flow__node", has_text="Tie out sub-ledgers & clearing").count()==1 and await pg.locator(".react-flow__node").count()==n1)
        ok("1 turn on/pause survives refresh", await pg.get_by_role("button", name="Turn on").count()==1)
        # test run
        await pg.get_by_role("button", name="Test run").click(); await pg.wait_for_timeout(6500)
        paused = await pg.get_by_role("button", name="Approve (test)").count()
        if paused: await pg.get_by_role("button", name="Approve (test)").click(); await pg.wait_for_timeout(2500)
        ok("7 test run walks steps, pauses at approval, finishes", paused==1 and await pg.locator("text=Test run finished").count()==1)
        # run now
        await pg.get_by_role("button", name="Run now").click(); await pg.get_by_role("button", name="Start run").click(); await pg.wait_for_timeout(300)
        await pg.goto(B+"/"); await pg.wait_for_timeout(800)
        ok("4 run now puts result in review queue", await pg.locator("main >> text=Monthly close & reporting —").count()>=1)
        # new lead
        await pg.goto(B+"/clients"); await pg.wait_for_timeout(800)
        await pg.get_by_role("button", name="New lead").click()
        await pg.fill('input[aria-label="Business name"]', "Brightside Plumbing"); await pg.fill('input[aria-label="Owner name"]', "Kim Hale")
        await pg.get_by_role("button", name="Add lead").click(); await pg.wait_for_timeout(800)
        lead_col = pg.locator('[data-stage="Lead"]')
        ok("4 new lead appears in pipeline", await lead_col.locator("text=Brightside Plumbing").count()==1)
        # drag lead -> Intake
        await pg.locator('[data-stage="Lead"] [draggable=true]', has_text="Brightside Plumbing").drag_to(pg.locator('[data-stage="Intake"]'))
        await pg.wait_for_timeout(400)
        ok("4 drag card to next stage", await pg.locator('[data-stage="Intake"]').locator("text=Brightside Plumbing").count()==1)
        await pg.reload(); await pg.wait_for_timeout(1000)
        ok("1 pipeline move survives refresh", await pg.locator('[data-stage="Intake"]').locator("text=Brightside Plumbing").count()==1)
        await pg.goto(B+"/"); await pg.wait_for_timeout(800)
        ok("4 new lead's first reply drafted in queue", await pg.locator("main >> text=First reply to Brightside Plumbing").count()==1)
        # new lead client page
        await pg.goto(B+"/clients"); await pg.wait_for_timeout(600)
        await pg.locator("aside a", has_text="Brightside Plumbing").click(); await pg.wait_for_timeout(1200)
        ok("4 new client's page loads", await pg.locator("h1", has_text="Brightside Plumbing").count()==1)
        # close checklist
        await pg.goto(B+"/clients/pine-studio"); await pg.wait_for_timeout(900)
        await pg.get_by_role("button", name="Monthly close", exact=True).click()
        await pg.check('input[aria-label="Statements collected"]'); await pg.check('input[aria-label="Transactions categorized"]'); await pg.wait_for_timeout(200)
        await pg.reload(); await pg.wait_for_timeout(1000); await pg.get_by_role("button", name="Monthly close", exact=True).click()
        ok("4 close checklist ticks and persists", await pg.is_checked('input[aria-label="Transactions categorized"]'))
        # search
        await pg.click('nav button[title^="Search"]'); await pg.wait_for_timeout(200)
        await pg.fill('input[aria-label="Search"]', "1099"); await pg.keyboard.press("Enter"); await pg.wait_for_timeout(1200)
        ok("7 search opens and navigates", "/workflows/1099" in pg.url)
        await pg.keyboard.press("Control+k"); await pg.wait_for_timeout(200)
        ok("7 Ctrl+K opens search", await pg.locator('input[aria-label="Search"]').count()==1)
        await pg.keyboard.press("Escape")
        await pg.screenshot(path="/home/claude/shots/v_canvas.png")
        await pg.goto(B+"/"); await pg.wait_for_timeout(800); await pg.screenshot(path="/home/claude/shots/v_home.png")
        await pg.goto(B+"/clients"); await pg.wait_for_timeout(800); await pg.screenshot(path="/home/claude/shots/v_pipeline.png")
        ok(f"no console/page errors {errs[:3]}", len([e for e in errs if "404" not in e])==0)
        await b.close()
    print(json.dumps({"passed":sum(R.values()),"total":len(R)}))
asyncio.run(main())
