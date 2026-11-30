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
def nav_tests(p,sh,tag):
    h0=p.evaluate('FR.hist()'); v0=p.evaluate('FR.view()')
    assert p.is_disabled('#hFwd'), 'fwd should be disabled at end'
    p.click('#hBack'); time.sleep(0.4); v1=p.evaluate('FR.view()'); sh('13_arrows_panel')
    p.click('#hBack'); time.sleep(0.3); v2=p.evaluate('FR.view()')
    p.click('#hFwd'); time.sleep(0.3); p.click('#hFwd'); time.sleep(0.3); v3=p.evaluate('FR.view()')
    print(tag,'arrows',h0,v0,'->',v1,'->',v2,'-> fwd fwd',v3); assert v3==v0
    p.click('#btnMenu'); time.sleep(0.4); assert p.is_visible('#menu'); sh('11_menu')
    p.click('#menu [data-m="list"]'); time.sleep(0.5); assert not p.is_visible('#menu'); sh('12_restaurant_list')
    n=p.locator('.lr').count(); lk=p.locator('.lr.lk').count(); print(tag,'list rows',n,'locked',lk)
    p.locator('.lr[data-k="T4"]').click(); time.sleep(0.3); idle(p); time.sleep(0.5)
    s=p.evaluate('FR.state()'); print(tag,'list jump open',s['open'],'view',s['view'],'qr visible',p.is_visible('#qrBtn')); assert s['open']=='T4'
    p.click('#btnMenu'); time.sleep(0.3); p.click('#menu [data-m="list"]'); time.sleep(0.4); p.locator('.lr[data-k="L4"]').click(); time.sleep(0.5)
    print(tag,'locked row ->',p.evaluate('FR.state().open'),p.is_visible('.banner.lk'))
    p.click('#btnMenu'); time.sleep(0.3); p.click('#menu [data-m="progress"]'); time.sleep(0.5); sh('14_progress_bar')
    p.click('#btnMenu'); time.sleep(0.3); p.click('#menu [data-m="howto"]'); time.sleep(0.3)
    p.click('#btnMenu'); time.sleep(0.3); p.click('#menu [data-m="overview"]'); time.sleep(0.6); sh('15_map_overview')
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
        if not p.is_visible('.cell'): p.click('#btnMenu'); time.sleep(0.3); p.click('#menu [data-m="grid"]'); time.sleep(0.4)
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
        if steps==2: nav_tests(p,sh,tag)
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
