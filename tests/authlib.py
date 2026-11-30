import re, time, subprocess
B="http://localhost:3100"
def link_for(email, since):
    for _ in range(40):
        lines=open("/tmp/s.log").read().splitlines()[since:]
        for l in reversed(lines):
            if f"to={email}" in l and "sign-in link" in l:
                return re.search(r"link=(\S+)", l).group(1)
        time.sleep(0.25)
    raise RuntimeError("no link for "+email)
def loglen(): return len(open("/tmp/s.log").read().splitlines())
async def login(pg, email, path="/login"):
    n=loglen()
    await pg.goto(B+path); await pg.fill('input[aria-label="Work email"]', email)
    await pg.locator('button[type=submit]').first.click(); await pg.wait_for_timeout(300)
    await pg.goto(link_for(email, n)); await pg.wait_for_load_state("networkidle")
async def signup(pg, email, firm, sample=True, plan="", pack="", about=""):
    n=loglen()
    await pg.goto(B+"/signup"+(f"?plan={plan}" if plan else "")); await pg.fill('input[aria-label="Firm name"]', firm); await pg.fill('input[aria-label="Work email"]', email)
    if about: await pg.fill('textarea[aria-label="What does your business do"]', about)
    if pack: await pg.check(f'input[name="pack"][value="{pack}"]')
    if sample: await pg.check('input[aria-label="Start with a sample practice"]')
    await pg.get_by_role("button", name="Create my firm").click(); await pg.wait_for_timeout(300)
    await pg.goto(link_for(email, n)); await pg.wait_for_load_state("networkidle"); await pg.wait_for_timeout(1500)
def sql(q):
    return subprocess.run(["psql","postgresql://postgres:pg@localhost:5432/ledgerloop","-tAc",q],capture_output=True,text=True).stdout.strip()
