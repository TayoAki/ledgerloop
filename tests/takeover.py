"""Opt-in: a person takes over the Assistant's browser, clicks inside it, and hands it back.
Needs the local OpenBot with a real model (/home/claude/openbot-model.sh real). Spends a little credit."""
import asyncio, sys, time, json, subprocess
sys.path.insert(0, "/home/claude/ledgerloop/tests")
from authlib import login, sql
from playwright.async_api import async_playwright
T = open('/home/claude/secrets/openbot.or.envfile').read().split('OPENBOT_INSTALL_TOKEN=')[1].split('\n')[0]
def ob(path): return json.loads(subprocess.run(["curl","-s",f"localhost:3001/api/v2/organizations/default/computers/assistant/{path}","-H",f"X-OpenBot-Install-Token: {T}"],capture_output=True,text=True).stdout)
R=[]
def ok(k, v): R.append(bool(v)); print(("PASS " if v else "FAIL ") + k)
async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path="/usr/bin/google-chrome")
        O = await (await br.new_context(viewport={"width": 1440, "height": 1000})).new_page(); errs=[]; O.on("pageerror", lambda e: errs.append(str(e)))
        posts=[]
        async def onresp(r):
            if r.request.method=="POST" and r.url.endswith("/control"):
                posts.append((r.status, (r.request.post_data or "")[:160], (await r.text())[:160]))
        O.on("response", lambda r: asyncio.ensure_future(onresp(r)))
        await login(O, "owner@yourfirm.test"); await O.wait_for_timeout(1500)
        await O.keyboard.press("Control+j"); await O.wait_for_timeout(800)
        panel = O.locator('aside[aria-label="Assistant"]')
        await panel.locator("textarea").first.fill("Open http://example.com in your browser. Only read it and tell me the heading."); await panel.locator("textarea").first.press("Enter")
        for i in range(30):
            await O.wait_for_timeout(2000)
            if await panel.locator('[aria-label="The Assistant\'s browser"]').count() and i > 4: break
        print("browser tabs:", [t["url"] for t in ob("browser")["tabs"]])
        await panel.locator('[aria-label="The Assistant\'s browser"] button').first.click(); await O.wait_for_timeout(800)
        await panel.get_by_role("button", name="Take control").click()
        dlg = O.get_by_role("dialog", name="You're driving the Assistant's browser")
        await dlg.wait_for(timeout=10000)
        img = dlg.locator("img")
        await img.wait_for(timeout=15000)
        ok("taking control makes the person the driver", ob("control")["holder"] == "human")
        await O.wait_for_timeout(1500); await O.screenshot(path="/home/claude/shots/takeover.png")
        # the 'Learn more' link on example.com sits about 1/3 down, left-centre: find it from the page snapshot instead
        box = await img.bounding_box()
        before = ob("page").get("url"); ok("the live screen shows the page", "example.com" in (before or ""))
        # click where example.com's link is (measured on a 1280x800 frame: about x=500, y=270)
        await O.mouse.click(box["x"] + box["width"] * 640/1280, box["y"] + box["height"] * 749/800)
        await O.wait_for_timeout(3500)
        after = ob("page").get("url"); ok("a click on the live screen follows the link", after and after != before)
        await O.screenshot(path="/home/claude/shots/takeover-after.png")
        await dlg.get_by_role("button", name="Hand back to the Assistant").click(); await O.wait_for_timeout(2500)
        ok("hand back returns the browser to the Assistant", ob("control")["holder"] == "bot"); ok("the dialog closes", await dlg.count() == 0)
        ok("take and release are audited", "take-control,release-control" in (sql("select string_agg(action, ',' order by at) from \"AuditEvent\" where action like '%control%'") or ""))
        ok("every input request succeeded", all(x[0] == 200 for x in posts)); ok("no page errors", not errs)
        await br.close()
asyncio.run(main()); print(f"{sum(R)}/{len(R)}"); sys.exit(0 if all(R) else 1)
