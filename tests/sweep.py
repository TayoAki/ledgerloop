import asyncio, json, re
from pathlib import Path
import sys, time
sys.path.insert(0,__import__('os').path.dirname(__file__))
from authlib import signup
from playwright.async_api import async_playwright
B="http://localhost:3100"
src=Path("/home/claude/ledgerloop/data/workflows.ts").read_text()
wfs=re.findall(r'id: "([a-z0-9-]+)", code: "([\d.]+)", name: "([^"]+)"', src)
res=[]; errs=[]
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path="/usr/bin/google-chrome")
        ctx=await b.new_context(viewport={"width":1440,"height":900})
        pg=await ctx.new_page()
        await signup(pg, f'test{int(time.time()*1000)}@sweep.test', 'Test Practice', sample=True)
        pg.on("pageerror", lambda e: errs.append(str(e)[:200]))
        await pg.goto(B+"/"); await pg.wait_for_timeout(1000)
        q0 = int(next((x for x in await pg.locator('nav a[title="Review queue"] span').all_inner_texts() if x.strip().isdigit()), "0"))
        for wid, code, name in wfs:
            r={"wf":f"{code} {name}"}
            await pg.goto(f"{B}/workflows/{wid}"); await pg.wait_for_timeout(1200)
            nodes=pg.locator(".react-flow__node"); n0=await nodes.count(); e0=await pg.locator(".react-flow__edge").count()
            r["steps"]=n0
            # test run
            await pg.get_by_role("button", name="Test run").click()
            pauses=0
            for _ in range(40):
                await pg.wait_for_timeout(400)
                if await pg.get_by_role("button", name="Approve (test)").count():
                    pauses+=1; await pg.get_by_role("button", name="Approve (test)").click()
                if await pg.locator("text=Test run finished").count(): break
            r["test_run_finished"]=await pg.locator("text=Test run finished").count()==1
            r["approval_pauses"]=pauses
            r["approval_steps"]=await pg.locator(".react-flow__node", has_text="Approval gate").count()
            # rename first agent/any step 2
            await nodes.nth(min(1,n0-1)).click(); await pg.wait_for_timeout(150)
            await pg.fill('input[aria-label="Step name"]', f"Renamed {code}"); await pg.wait_for_timeout(150)
            r["rename_on_canvas"]=await pg.locator(".react-flow__node", has_text=f"Renamed {code}").count()==1
            # add after selected (step 2) -> expect #3
            await pg.get_by_role("button", name="Add Tool action").click(); await pg.wait_for_timeout(300)
            n1=await nodes.count(); e1=await pg.locator(".react-flow__edge").count()
            newnode=pg.locator(".react-flow__node", has_text="New tool action")
            r["add_connected"]= n1==n0+1 and e1==e0+1
            r["add_position_ok"]= await newnode.locator("text=#3").count()==1 if n0>=2 else True
            # delete it
            await pg.get_by_role("button", name="Delete step").click(); await pg.wait_for_timeout(300)
            r["delete_ok"]= await nodes.count()==n0 and await pg.locator(".react-flow__edge").count()==e0
            # persistence of rename
            await pg.reload(); await pg.wait_for_timeout(1200)
            r["persists"]=await pg.locator(".react-flow__node", has_text=f"Renamed {code}").count()==1
            # run now for first client
            await pg.get_by_role("button", name="Run now").click(); await pg.wait_for_timeout(200)
            sel=pg.locator('select[aria-label="Client to run for"]')
            r["run_client"]= await sel.locator("option:checked").inner_text() if await sel.count() else ""
            await pg.get_by_role("button", name="Start run").click(); await pg.wait_for_timeout(300)
            await pg.get_by_role("button", name="Runs", exact=True).click(); await pg.wait_for_timeout(200)
            loc=pg.locator("main >> text=/Started manually|Ran automatically/")
            r["run_logged"]=await loc.count()>=1
            note = await loc.first.inner_text() if r["run_logged"] else ""
            r["run_note"]=note
            res.append(r)
        # search for each workflow by code
        found=0
        for wid, code, name in wfs:
            await pg.keyboard.press("Control+k"); await pg.wait_for_timeout(150)
            await pg.fill('input[aria-label="Search"]', name); await pg.keyboard.press("Enter"); await pg.wait_for_timeout(500)
            found += f"/workflows/{wid}" in pg.url
        # queue: clear everything the runs produced
        await pg.goto(B+"/"); await pg.wait_for_timeout(1000)
        q1 = int(next((x for x in await pg.locator('nav a[title="Review queue"] span').all_inner_texts() if x.strip().isdigit()), "0"))
        rounds=0
        while rounds<10:
            btn=pg.locator("button", has_text="Approve all")
            if await btn.is_disabled(): break
            await btn.click(); await pg.wait_for_timeout(300); rounds+=1
        q2 = int(next((x for x in await pg.locator('nav a[title="Review queue"] span').all_inner_texts() if x.strip().isdigit()), "0"))
        left = await pg.locator("main .space-y-2 > div").all_inner_texts()
        await b.close()
    print(json.dumps({"results":res,"search_found":found,"queue_before":q0,"queue_after_runs":q1,"queue_after_bulk":q2,"left":[l.split("\n")[0] for l in left],"errors":errs}, indent=1))
    # Fail loudly: every workflow found by searching its name, every check true, no page errors.
    bad=[(r["wf"],k) for r in res for k,v in r.items() if v is False]
    if found!=len(wfs) or bad or errs:
        print(f"SWEEP FAILED: search found {found}/{len(wfs)}; failed checks {bad[:5]}; errors {errs[:2]}"); sys.exit(1)
    print(f"{len(wfs)}/{len(wfs)} workflows passed")
asyncio.run(main())
