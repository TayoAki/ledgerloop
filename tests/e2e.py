import asyncio, json, time, hmac, hashlib, urllib.request, urllib.error, sys
sys.path.insert(0,__import__('os').path.dirname(__file__))
from authlib import *
from playwright.async_api import async_playwright
R=[]
def ok(k,v): R.append(bool(v)); print(("PASS " if v else "FAIL ")+k)
async def qcount(pg):
    t=[x for x in await pg.locator('nav a[title="Review queue"] span').all_inner_texts() if x.strip().isdigit()]; return int(t[0]) if t else 0
def webhook(payload, secret="whsec_localtest", bad=False):
    body=json.dumps(payload); ts=str(int(time.time()))
    sig=hmac.new(secret.encode(), f"{ts}.{body}".encode(), hashlib.sha256).hexdigest()
    if bad: sig="0"*64
    req=urllib.request.Request(B+"/api/stripe/webhook", data=body.encode(), headers={"Stripe-Signature":f"t={ts},v1={sig}","Content-Type":"application/json"}, method="POST")
    try: r=urllib.request.urlopen(req); return r.status, json.loads(r.read())
    except urllib.error.HTTPError as e: return e.code, e.read().decode()
def sub_event(eid, firm, key, status="active", cancel=False):
    return {"id":eid,"object":"event","type":"customer.subscription.updated","data":{"object":{"id":"sub_test_"+firm[-6:],"object":"subscription","customer":"cus_test_"+firm[-6:],"status":status,"cancel_at_period_end":cancel,"metadata":{"firmId":firm},"trial_end":None,
      "items":{"data":[{"id":"si_1","price":{"id":"price_x","lookup_key":key},"current_period_end":int(time.time())+30*86400}]}}}}
async def main():
    sql('TRUNCATE "User","Firm","VerificationToken","BillingEvent" CASCADE')
    async with async_playwright() as p:
        br=await p.chromium.launch(executable_path="/usr/bin/google-chrome")
        A=await (await br.new_context(viewport={"width":1440,"height":900})).new_page(); errs=[]
        A.on("pageerror", lambda e: errs.append(str(e)))
        await A.goto(B+"/clients"); ok("signed-out visitor is sent to sign-in", "/login" in A.url)
        await signup(A,"ann@halebooks.test","Hale Bookkeeping",sample=True)
        ok("sign-up by email link lands in the cockpit", A.url.rstrip("/").endswith("3100") or "?firm=" in A.url)
        ok("sample practice loaded for the new firm", await qcount(A)>0)
        ok("trial banner shows 14 days", await A.locator("[role=status]", has_text="14 days left").count()==1)
        firmA=sql("select id from \"Firm\" where name='Hale Bookkeeping'")
        ok("firm created on Solo trial", sql(f"select plan||'/'||status from \"Firm\" where id='{firmA}'")=="solo/trialing")
        await A.wait_for_timeout(800)
        ok("records saved to the server", sql(f"select count(*) from \"FirmState\" where \"firmId\"='{firmA}'")=="1")
        # approve one item and check it survives a refresh (server storage)
        before=await qcount(A)
        await A.locator("main >> text=First reply to Verde Landscaping").click(); await A.get_by_role("button", name="Mark as sent").click(); await A.wait_for_timeout(900)
        await A.reload(); await A.wait_for_timeout(1500)
        ok("approval persists via server after refresh", await qcount(A)==before-1)
        # second firm user B
        ctxB=await br.new_context(viewport={"width":1440,"height":900}); Bp=await ctxB.new_page()
        await signup(Bp,"bo@otherfirm.test","Other Firm",sample=False)
        ok("second firm starts empty", await qcount(Bp)==0)
        r=await Bp.evaluate(f"fetch('/api/firms/{firmA}/state').then(r=>r.status)")
        ok("another firm's records are refused (404)", r==404)
        r=await Bp.evaluate(f"fetch('/api/firms/{firmA}/state',{{method:'PUT',headers:{{'Content-Type':'application/json'}},body:JSON.stringify({{data:{{clients:[]}}}})}}).then(r=>r.status)")
        ok("another firm's records can't be overwritten (404)", r==404)
        r=await Bp.evaluate(f"fetch('/api/openbot/{firmA}/api/v2/organizations/x/bots').then(r=>r.status)")
        ok("OpenBot proxy refuses non-members", r==404)
        # seats: Solo = 1 person
        await A.goto(B+"/settings"); await A.get_by_role("button", name="Team", exact=True).click(); await A.wait_for_timeout(600)
        await A.fill('input[aria-label="Invite email"]',"cal@halebooks.test"); await A.get_by_role("button", name="Invite", exact=True).click(); await A.wait_for_timeout(700)
        ok("Solo plan refuses a second person", await A.locator("text=includes 1 person").count()>=1)
        # webhook: upgrade to Practice
        code,_=webhook(sub_event("evt_bad",firmA,"ledgerloop_practice_monthly"),bad=True); ok("webhook with a bad signature is refused", code==400)
        code,body=webhook(sub_event("evt_1",firmA,"ledgerloop_practice_monthly"))
        ok("signed webhook accepted", code==200)
        ok("subscription moves firm to Practice, active", sql(f"select plan||'/'||status from \"Firm\" where id='{firmA}'")=="practice/active")
        code,body=webhook(sub_event("evt_1",firmA,"ledgerloop_firm_monthly")); ok("replayed event is applied once", code==200 and body.get("duplicate") and sql(f"select plan from \"Firm\" where id='{firmA}'")=="practice")
        await A.reload(); await A.wait_for_timeout(1200)
        ok("banner gone once paid", await A.locator("[role=status]").count()==0)
        await A.get_by_role("button", name="Team", exact=True).click(); await A.wait_for_timeout(500)
        await A.fill('input[aria-label="Invite email"]',"cal@halebooks.test"); await A.get_by_role("button", name="Invite", exact=True).click(); await A.wait_for_timeout(800)
        ok("Practice plan allows the invite", await A.locator("text=cal@halebooks.test").count()>=1)
        C=await (await br.new_context()).new_page(); await login(C,"cal@halebooks.test"); await C.wait_for_timeout(1500)
        ok("invited person signs in straight into the firm", await C.locator("footer", has_text="Hale Bookkeeping").count()==1)
        ok("member can't open billing actions", (await C.evaluate(f"fetch('/api/billing/portal',{{method:'POST',headers:{{'Content-Type':'application/json'}},body:JSON.stringify({{firmId:'{firmA}'}})}}).then(r=>r.status)"))==403)
        # client limit: Practice=75
        data=json.loads(sql(f"select data from \"FirmState\" where \"firmId\"='{firmA}'"))
        many=data["clients"]+[{**data["clients"][0],"id":f"x{i}","name":f"Extra {i}","stage":"Active"} for i in range(80)]
        r=await A.evaluate("([id,d])=>fetch(`/api/firms/${id}/state`,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({data:d})}).then(r=>r.status)",[firmA,{**data,"clients":many}])
        ok("going over the plan's client limit is refused (402)", r==402)
        # trial end: firm B
        firmB=sql("select id from \"Firm\" where name='Other Firm'")
        sql(f"update \"Firm\" set \"trialEndsAt\"=now()-interval '1 day' where id='{firmB}'")
        await Bp.reload(); await Bp.wait_for_timeout(1200)
        ok("ended trial shows read-only banner", await Bp.locator("[role=status]", has_text="trial has ended").count()==1)
        r=await Bp.evaluate(f"fetch('/api/firms/{firmB}/state',{{method:'PUT',headers:{{'Content-Type':'application/json'}},body:JSON.stringify({{data:{{clients:[]}}}})}}).then(r=>r.status)")
        ok("ended trial refuses changes (402) but reads still work", r==402 and (await Bp.evaluate(f"fetch('/api/firms/{firmB}/state').then(r=>r.status)"))==200)
        # cancellation
        webhook({**sub_event("evt_2",firmA,"ledgerloop_practice_monthly",status="canceled"),"type":"customer.subscription.deleted"})
        ok("cancelled subscription blocks changes", sql(f"select status from \"Firm\" where id='{firmA}'")=="canceled")
        # owner firm
        O=await (await br.new_context()).new_page(); await signup(O,"owner@yourfirm.test","Your Firm",sample=True)
        ok("OWNER_EMAIL's firm is free with no limits", sql("select plan||'/'||status from \"Firm\" where name='Your Firm'")=="owner/complimentary")
        ok("owner firm shows no trial banner", await O.locator("[role=status]").count()==0)
        # add a second firm and switch
        await O.goto(B+"/onboarding?another=1"); await O.fill('input[aria-label="Firm name"]',"Side Practice"); await O.get_by_role("button", name="Create firm").click(); await O.wait_for_timeout(1800)
        ok("second firm opens after creating it", await O.locator("footer", has_text="Side Practice").count()==1)
        ok("second firm for the owner is a paid trial", sql("select plan||'/'||status from \"Firm\" where name='Side Practice'")=="solo/trialing")
        # sign out
        await O.get_by_role("button", name="Account").click(); await O.get_by_role("menuitem", name="Sign out").click(); await O.wait_for_timeout(1500)
        await O.goto(B+"/"); ok("signing out ends the session", "/login" in O.url)
        ok("no page errors", not errs)
        await br.close()
    print(f"\n{sum(R)}/{len(R)} passed")
asyncio.run(main())
