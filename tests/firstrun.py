# First run: what a new business sees after sign-up, per template pack. A blank start goes straight
# to describing its first workflow; every firm gets a getting-started guide that ticks itself off;
# the product name follows the pack; and Google sign-up keeps the pack and the firm name.
import asyncio, sys, os, subprocess, urllib.parse, time
sys.path.insert(0, os.path.dirname(__file__))
from authlib import signup, sql, B
from playwright.async_api import async_playwright
R=[]
def ok(k,v): R.append(bool(v)); print(("PASS " if v else "FAIL ")+k)
async def guide_steps(pg):
    return await pg.locator('section[aria-label="Getting started"] li').all_inner_texts()
async def panel_name(pg):
    await pg.keyboard.press("Control+j"); await pg.wait_for_timeout(500)
    t=await pg.locator('aside[aria-label="Assistant"] span.font-semibold').first.inner_text()
    await pg.keyboard.press("Control+j"); return t
async def main():
    sql('TRUNCATE "User","Firm","VerificationToken","BillingEvent" CASCADE')
    async with async_playwright() as p:
        br=await p.chromium.launch(executable_path="/usr/bin/google-chrome")
        errs=[]
        async def fresh():
            pg=await (await br.new_context(viewport={"width":1440,"height":1000})).new_page(); pg.on("pageerror", lambda e: errs.append(str(e))); return pg
        # 1. Blank start
        A=await fresh()
        await signup(A,"sam@blankco.test","Blank Co",sample=False,pack="blank")
        ok(f"a blank start opens the builder ({A.url.replace(B,'')})", "/build" in A.url and "first=1" in A.url)
        ok("the builder welcomes them and says what to do", await A.locator("text=Start with one workflow").count()==1)
        ok("the tab is named for the pack's product", (await A.title()).startswith("Workflow assistant · Blank Co"))
        await A.goto(B+"/"); await A.wait_for_timeout(1800)
        s=await guide_steps(A)
        ok(f"home shows the guide with 3 steps for a blank start ({len(s)})", len(s)==3 and "Describe your first workflow" in s[0])
        ok("no bookkeeping numbers for a non-bookkeeping business", await A.locator("text=Monthly recurring").count()==0 and await A.locator("text=Assistant runs").count()==1)
        ok("home is titled with the product, not 'Good morning'", await A.locator("h1", has_text="Workflow assistant").count()==1)
        ok("the Assistant panel uses the product name", (await panel_name(A))=="Workflow assistant")
        await A.locator('section[aria-label="Getting started"] a', has_text="Build it").click(); await A.wait_for_timeout(1200)
        await A.fill('input[aria-label="Workflow name"]',"Answer inquiries")
        await A.fill('input[aria-label="Trigger"]',"New inquiry email")
        await A.fill('textarea[aria-label="What the Bot does"]',"Read each new inquiry, answer the common questions from our price list, and draft a reply for me to send.")
        await A.get_by_role("button", name="Create workflow").click(); await A.wait_for_timeout(2500)
        ok("the first workflow gets its tab", "w=c-answer-inquiries" in A.url)
        await A.goto(B+"/"); await A.wait_for_timeout(1800)
        s=await guide_steps(A)
        ok("building it ticks off the first step", "Describe your first workflow" in s[0] and await A.locator('section[aria-label="Getting started"] >> text=1 of 3 done').count()==1)
        await A.get_by_role("button", name="Hide getting started").click(); await A.wait_for_timeout(2500)
        await A.reload(); await A.wait_for_timeout(2000)
        ok("hiding the guide is saved for the firm", await A.locator('section[aria-label="Getting started"]').count()==0)
        # 2. Property pack
        P=await fresh()
        await signup(P,"pat@harbor.test","Harbor Rentals",sample=False,pack="property")
        ok("a template pack opens the home page", P.url.replace(B,"").startswith("/?firm="))
        s=await guide_steps(P)
        ok(f"the guide has 4 steps and names the template ({s[0][:45] if s else ''})", len(s)==4 and "Property management" in s[0])
        ok("product name follows the pack", (await P.title()).startswith("Property assistant · Harbor Rentals") and (await panel_name(P))=="Property assistant")
        ok("property home has no bookkeeping numbers", await P.locator("text=Closes due BD 5").count()==0)
        # 3. Bookkeeping keeps its own home
        K=await fresh()
        await signup(K,"kim@books.test","Kim Books",sample=True)
        ok("bookkeeping keeps 'Good morning' and its numbers", await K.locator("h1", has_text="Good morning").count()==1 and await K.locator("text=Monthly recurring").count()==1)
        ok("bookkeeping keeps the LedgerLoop name", (await K.title()).startswith("LedgerLoop · Kim Books") and (await panel_name(K))=="Assistant")
        ok("bookkeeping guide is shown too", len(await guide_steps(K))==4)
        await br.close()
    # 5. Google sign-up keeps the pack: run a second server with a (fake) Google client and read
    #    where Auth.js will send the person back after Google.
    env=dict(os.environ); env.update({l.split("=",1)[0]:l.split("=",1)[1].strip().strip('"') for l in open(".env") if "=" in l and not l.startswith("#")})
    env.update({"AUTH_GOOGLE_ID":"test-id","AUTH_GOOGLE_SECRET":"test-secret","AUTH_URL":"http://localhost:3101","PORT":"3101"})
    srv=subprocess.Popen(["npx","next","start","-p","3101"],env=env,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    try:
        for _ in range(40):
            time.sleep(1)
            try:
                import urllib.request; urllib.request.urlopen("http://localhost:3101/pricing"); break
            except Exception: pass
        async with async_playwright() as p:
            br=await p.chromium.launch(executable_path="/usr/bin/google-chrome"); ctx=await br.new_context(); G=await ctx.new_page()
            went=[]
            async def to_google(r):
                went.append(r.request.url); await r.abort()
            await ctx.route("https://accounts.google.com/**", to_google)
            await G.goto("http://localhost:3101/signup"); await G.fill('input[aria-label="Firm name"]',"Gale Rentals")
            await G.check('input[name="pack"][value="property"]')
            await G.get_by_role("button", name="Sign up with Google").click(); await G.wait_for_timeout(3000)
            cb=[urllib.parse.unquote(c["value"]) for c in await ctx.cookies() if "callback-url" in c["name"]]
            ok(f"Google sign-up goes to Google ({len(went)})", len(went)>=1)
            ok(f"and comes back to create the firm on the chosen pack ({cb[0] if cb else ''})", bool(cb) and "pack=property" in cb[0] and "firm=Gale" in cb[0])
            await br.close()
    finally:
        srv.terminate()
    ok(f"no page errors ({errs[:2]})", not errs)
    print(f"\n{sum(R)}/{len(R)} passed"); sys.exit(0 if all(R) else 1)
asyncio.run(main())
