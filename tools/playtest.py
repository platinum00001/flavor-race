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
def menu(p,m):
    p.click('#btnMenu'); time.sleep(0.3); p.click(f'#menu [data-m="{m}"]'); time.sleep(0.5)
def log_step(p,tag,sh,steps):
    s=p.evaluate('FR.state()'); choice=None
    for c in s['avail']:
        pv=[k for k in p.evaluate(f"FR.providers('{c}')") if k in s['unlocked']]
        if pv: fresh=[k for k in pv if k not in s['visited']]; choice=(c,(fresh or pv)[0]); break
    c,k=choice
    if not p.is_visible('.cell'): menu(p,'grid')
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
    time.sleep(0.6)
    if steps==1: sh('07_everything_unlocked')
    okm(p); time.sleep(0.5)
    print(tag,'step',steps,c,k,'filled',len(p.evaluate('FR.state().filled')),'unlocked',len(p.evaluate('FR.state().unlocked')))
def nav_tests(p,sh,tag):
    h0=p.evaluate('FR.hist()'); v0=p.evaluate('FR.view()')
    assert p.is_disabled('#hFwd')
    p.click('#hBack'); time.sleep(0.4); v1=p.evaluate('FR.view()'); sh('13_arrows_panel')
    p.click('#hBack'); time.sleep(0.3); v2=p.evaluate('FR.view()')
    p.click('#hFwd'); time.sleep(0.3); p.click('#hFwd'); time.sleep(0.3); v3=p.evaluate('FR.view()')
    print(tag,'arrows',h0,v0,'->',v1,'->',v2,'-> fwd fwd',v3); assert v3==v0
    p.click('#btnMenu'); time.sleep(0.4); assert p.is_visible('#menu'); sh('11_menu')
    p.click('#menu [data-m="list"]'); time.sleep(0.5); assert not p.is_visible('#menu'); sh('12_restaurant_list')
    print(tag,'list rows',p.locator('.lr').count(),'locked',p.locator('.lr.lk').count())
    p.locator('.lr[data-k="B2"]').click(); time.sleep(0.3); idle(p); time.sleep(0.5)
    s=p.evaluate('FR.state()'); print(tag,'list jump open',s['open'],'qr',p.is_visible('#qrBtn')); assert s['open']=='B2'
    menu(p,'progress'); sh('14_progress_bar')
    menu(p,'howto'); time.sleep(0.2)
def live_tests(p,sh,tag,ph):
    menu(p,'live'); time.sleep(1.0); sh('15_live_map')
    p.locator('#clusters [data-cl="eel"]').click(); time.sleep(0.8); sh('16_cluster_eelpond')
    print(tag,'cluster cam',p.evaluate('FR.cam()'))
    # double-tap a pin -> card
    box=p.locator('.pin[data-k="T4"]').bounding_box(); x,y=box['x']+box['width']/2,box['y']+box['height']/2
    p.mouse.click(x,y); time.sleep(0.12); p.mouse.click(x,y); time.sleep(0.6)
    print(tag,'double-tap open',p.evaluate('FR.state().open'),p.evaluate('FR.view()')); assert p.evaluate('FR.state().open')=='T4'
    idle(p)
    for _ in range(3): p.click('#zin'); time.sleep(0.3)
    time.sleep(2.0); sh('17_hires_zoom'); print(tag,'hi-res tiles loaded',p.evaluate('FR.tiles()'))
    if not ph:
        i0=p.evaluate('FR.hist()'); vb=p.locator('#viewport').bounding_box()
        p.mouse.move(vb['x']+5,vb['y']+200); p.mouse.down(); p.mouse.move(vb['x']+60,vb['y']+205,steps=4); p.mouse.move(vb['x']+140,vb['y']+210,steps=6); p.mouse.up(); time.sleep(0.4)
        print(tag,'edge swipe hist',i0,'->',p.evaluate('FR.hist()'))
def map_tests(p,sh,tag):
    prog0=p.evaluate('JSON.stringify([FR.state().node,FR.state().filled,FR.state().pts,FR.state().unlocked])')
    p.click('#btnMenu'); time.sleep(0.4); sh('18_map_switcher'); p.click('#btnMenu'); time.sleep(0.3)
    p.select_option('#mapSel','classic'); time.sleep(0.5)
    pins_c=p.evaluate('FR.pins()')
    p.select_option('#mapSel','detailed'); time.sleep(0.5)
    pins_d=p.evaluate('FR.pins()')
    prog1=p.evaluate('JSON.stringify([FR.state().node,FR.state().filled,FR.state().pts,FR.state().unlocked])')
    print(tag,'map mode',p.evaluate('FR.mapMode()'),'stored',p.evaluate("localStorage.getItem('flavorRace.map.v2')||localStorage.getItem('flavorRace.map')"),'classic=detailed pins',pins_c==pins_d,'progress unchanged',prog0==prog1)
    assert pins_c==pins_d and prog0==prog1
    p.evaluate("FR.zoomCluster('eel')"); time.sleep(0.4)
    for _ in range(3): p.click('#zin'); time.sleep(0.3)
    box=p.locator('.pin[data-k="T1"]').bounding_box()
    time.sleep(2.2); sh('19_detailed_zoom_syren'); print(tag,'detailed tiles',p.evaluate('FR.tiles()'),'cam',p.evaluate('FR.cam()'))
    menu(p,'mapmode'); time.sleep(0.3); m1=p.evaluate('FR.mapMode()'); menu(p,'mapmode'); time.sleep(0.3)
    print(tag,'menu toggle',m1,'->',p.evaluate('FR.mapMode()'))
def run(ctx,tag,ph):
    sh=lambda n: p.screenshot(path=OUT+n+('_phone' if ph else '_desktop')+'.png')
    p=ctx.new_page(); hook(p,tag); p.goto(BASE); time.sleep(0.8)
    p.click('#btnRace'); time.sleep(0.3); p.click('.fl[data-t="sweet"]'); time.sleep(0.2); sh('01_title')
    p.click('#btnStart'); time.sleep(1.2); sh('02_start_syren')
    print(tag,'before Syren unlocked',p.evaluate('FR.state().unlocked'))
    for steps in range(1,6):
        log_step(p,tag,sh,steps)
        if steps==2: nav_tests(p,sh,tag)
        if steps==3: live_tests(p,sh,tag,ph); map_tests(p,sh,tag)
    menu(p,'list'); p.locator('.lr[data-k="L5"]').click(); idle(p); time.sleep(0.4); okm(p); time.sleep(0.4)
    if p.is_visible('#qrBtn') and not p.evaluate("FR.state().checked.includes('L5')"): p.click('#qrBtn'); time.sleep(1.4)
    sh('09_cape_island_cafe'); p.locator('.dish').first.click(); time.sleep(1.2); okm(p)
    print(tag,'after Cape Island done?',p.evaluate('FR.state().done'))
    menu(p,'finish'); time.sleep(0.4); p.click('#mOk'); time.sleep(1.4); sh('10_results')
    print(tag,'done',p.evaluate('FR.state().done'),'pts',p.evaluate('FR.state().pts'),'cells',len(p.evaluate('FR.state().filled')))
with sync_playwright() as pw:
    br=pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    run(br.new_context(viewport={'width':390,'height':844},device_scale_factor=2,is_mobile=True,has_touch=True),'phone',True)
    run(br.new_context(viewport={'width':1280,'height':800}),'desktop',False)
    br.close()
print('ERRORS:',errors or 'none')
