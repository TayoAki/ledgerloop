# Connecting Gmail and QuickBooks for the Bots, against a running OpenBot with a Composio key.
# Stops at the sign-in page: the consent itself has to be done by a person.
import asyncio, sys, os, json
sys.path.insert(0, os.path.dirname(__file__))
from authlib import signup, login, sql, B
from playwright.async_api import async_playwright
R=[]
def ok(k,v): R.append(bool(v)); print(("PASS " if v else "FAIL ")+k)
async def main():
    sql('TRUNCATE "User","Firm","VerificationToken","BillingEvent" CASCADE')
    async with async_playwright() as p:
        br=await p.chromium.launch(executable_path="/usr/bin/google-chrome")
        ctx=await br.new_context(viewport={"width":1440,"height":900}); O=await ctx.new_page(); errs=[]; O.on("pageerror", lambda e: errs.append(str(e)))
        await signup(O,"owner@yourfirm.test","Your Firm",sample=False)
        await O.goto(B+"/settings?section=Connections"); await O.wait_for_timeout(2500)
        ok("Connections lists Gmail and QuickBooks", await O.locator("main >> text=Gmail").count()>=1 and await O.locator("main >> text=QuickBooks Online").count()>=1)
        qb=O.locator("div.space-y-3", has_text="QuickBooks Online").first
        if await qb.get_by_role("button", name="Turn on for the Bots").count():
            await qb.get_by_role("button", name="Turn on for the Bots").click()
            await O.wait_for_selector("div.space-y-3:has-text('QuickBooks Online') >> text=Used by:", timeout=90000); await O.wait_for_timeout(1500)
        fid=sql("select id from \"Firm\" where name='Your Firm'")
        st=await O.evaluate(f"fetch('/api/assistant/{fid}/apps').then(r=>r.json())")
        q=[a for a in st["apps"] if a["key"]=="quickbooks"][0]
        ok(f"QuickBooks turned on and given to its Bots ({', '.join(q['bots'])})", q["enabled"] and set(q["bots"])>={"close-desk","checker","year-end-desk"} and "lead-desk" not in q["bots"])
        gm=O.locator("div.space-y-3", has_text="Gmail").first
        if await gm.get_by_role("button", name="Turn on for the Bots").count():
            await gm.get_by_role("button", name="Turn on for the Bots").click()
            await O.wait_for_selector("div.space-y-3:has-text('Gmail') >> text=Used by:", timeout=90000); await O.wait_for_timeout(1000)
        st=await O.evaluate(f"fetch('/api/assistant/{fid}/apps').then(r=>r.json())")
        g=[a for a in st["apps"] if a["key"]=="gmail"][0]
        ok(f"Gmail turned on and given to its Bots ({len(g['bots'])})", g["enabled"] and "checker" not in g["bots"] and "firm-ops" in g["bots"])
        async with ctx.expect_page() as newp:
            await gm.get_by_role("button", name="Connect Gmail").click()
        tab=await newp.value; await tab.wait_for_load_state("domcontentloaded"); await O.wait_for_timeout(3000)
        ok(f"Connect opens Composio's sign-in in a new tab ({tab.url[:45]}…)", "composio.dev" in tab.url or "accounts.google.com" in tab.url)
        ok("LedgerLoop waits for the sign-in to finish", await O.locator("text=Finish signing in on the tab").count()==1)
        await tab.close()
        c=await O.evaluate(f"fetch('/api/assistant/{fid}/apps/gmail',{{method:'POST',headers:{{'Content-Type':'application/json'}},body:JSON.stringify({{action:'confirm'}})}}).then(r=>r.json())")
        ok("until you sign in, Gmail reads as not connected", c.get("connected") is False)
        ok("bottom bar shows the real app status", await O.locator("footer a", has_text="Gmail").count()==1 and await O.locator("footer a", has_text="QuickBooks Online").count()==1)
        # members can't connect or turn on apps
        await O.goto(B+"/settings?section=Team"); await O.wait_for_timeout(800)
        await O.fill('input[aria-label="Invite email"]',"mem@yourfirm.test"); await O.get_by_role("button", name="Invite", exact=True).click(); await O.wait_for_timeout(800)
        M=await (await br.new_context()).new_page(); await login(M,"mem@yourfirm.test"); await M.wait_for_timeout(1000)
        r=await M.evaluate(f"fetch('/api/assistant/{fid}/apps/quickbooks',{{method:'POST',headers:{{'Content-Type':'application/json'}},body:JSON.stringify({{action:'connect'}})}}).then(r=>r.status)")
        ok("a member can't connect apps (403)", r==403)
        ok("no page errors", not errs)
        await br.close()
    print(f"\n{sum(R)}/{len(R)} passed")
asyncio.run(main())
