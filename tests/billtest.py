import asyncio, sys, time
sys.path.insert(0,__import__('os').path.dirname(__file__))
from authlib import signup, sql, B
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path="/usr/bin/google-chrome"); pg=await (await b.new_context()).new_page()
        await signup(pg, f"bill{int(time.time())}@t.test", "Billing Test", sample=False)
        fid=sql("select id from \"Firm\" where name='Billing Test' order by \"createdAt\" desc limit 1")
        r=await pg.evaluate("(id)=>fetch('/api/billing/checkout',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({firmId:id,plan:'practice'})}).then(async r=>[r.status, await r.text()])", fid)
        print("checkout:", r[0], r[1][:140])
        print("customer saved:", bool(sql(f"select \"stripeCustomerId\" from \"Firm\" where id='{fid}'")))
        r=await pg.evaluate("(id)=>fetch('/api/billing/portal',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({firmId:id})}).then(async r=>[r.status, await r.text()])", fid)
        print("portal:", r[0], r[1][:120])
        await pg.goto(B+"/billing"); await pg.wait_for_timeout(1200)
        print("billing page plans:", await pg.locator("button", has_text="Choose").count(), "| portal button:", await pg.locator("button", has_text="Card, invoices").count())
        await b.close()
asyncio.run(main())
