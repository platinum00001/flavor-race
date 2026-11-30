import time
from playwright.sync_api import sync_playwright
BASE='http://127.0.0.1:8777/'; OUT='screenshots/'; errors=[]
def hook(p,tag):
    p.on('console', lambda m: errors.append(f'[{tag}] {m.type}: {m.text}') if m.type in ('error','warning') else None)
    p.on('pageerror', lambda e: errors.append(f'[{tag}] pageerror: {e}'))
def idle(p):
    for _ in range(300):
        time.sleep(0.1)
        if not p.evaluate('FR.state().walking'): return
def okm(p):
    time.sleep(1.0)
    if p.is_visible('#modal') and p.is_visible('#mOk'): p.click('#mOk'); time.sleep(0.4); return True
def run(ctx,tag,ph):
    sh=lambda n: p.screenshot(path=OUT+n+('_phone' if ph else '_desktop')+'.png')
    p=ctx.new_page(); hook(p,tag); p.goto(BASE); time.sleep(0.8)
    p.click('.fl[data-t="sweet"]'); time.sleep(0.2); sh('01_title')
    p.click('#btnStart'); time.sleep(1.2); sh('02_start_syren')
    steps=0
    while 'L5' not in p.evaluate('FR.state().unlocked') and steps<20:
        steps+=1; s=p.evaluate('FR.state()')
        choice=None
        for c in s['avail']:
            pv=[k for k in p.evaluate(f"FR.providers('{c}')") if k in s['unlocked']]
            if pv:
                fresh=[k for k in pv if k not in s['visited']]; choice=(c,(fresh or pv)[0]); break
        c,k=choice
        p.click(f'.cell[data-c="{c}"]'); time.sleep(0.4)
        if steps==1: sh('03_grid_next_flavor')
        p.click(f'.pv[data-k="{k}"]'); idle(p); time.sleep(0.5)
        if steps==1: sh('04_restaurant_card')
        if p.evaluate(f"!FR.state().checked.includes('{k}')"):
            p.click('#qrBtn'); time.sleep(0.4)
            if steps==1: sh('05_qr_checkin')
            time.sleep(1.0)
        p.locator('.dish.fits').first.click(); time.sleep(0.4)
        if steps==1: sh('06_cell_filled')
        if okm(p) and steps<=3: pass
        time.sleep(0.6)
        if steps==3: sh('07_unlock_progress')
        print(tag,'step',steps,c,k,'filled',len(p.evaluate('FR.state().filled')))
    sh('08_falmouth_unlocked')
    p.evaluate("FR.pickBiz('L5')"); idle(p); time.sleep(0.4); okm(p); time.sleep(0.4)
    p.click('#qrBtn'); time.sleep(1.4); sh('09_cape_island_cafe')
    p.locator('.dish').first.click(); time.sleep(1.6); sh('10_results')
    print(tag,'done',p.evaluate('FR.state().done'),'pts',p.evaluate('FR.state().pts'))
with sync_playwright() as pw:
    br=pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    run(br.new_context(viewport={'width':390,'height':844},device_scale_factor=2,is_mobile=True,has_touch=True),'phone',True)
    run(br.new_context(viewport={'width':1280,'height':800}),'desktop',False)
    br.close()
print('ERRORS:',errors or 'none')
