import time, json
from playwright.sync_api import sync_playwright
errs=[]
OUT='screenshots/'
def idle(p):
    for _ in range(400):
        time.sleep(0.1)
        if not p.evaluate('FR.state().walking'): return
def okm(p):
    time.sleep(.6)
    if p.is_visible('#modal') and p.is_visible('#mOk'): p.click('#mOk'); time.sleep(.3)

def title_bg(p):
    return p.evaluate("getComputedStyle(document.getElementById('title')).backgroundImage")

with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    for tag, vp, touch, dpr in [('phone', {'width':390,'height':844}, True, 2), ('desktop', {'width':1280,'height':800}, False, 1)]:
        # ---- fresh profile ----
        ctx=b.new_context(viewport=vp, has_touch=touch, device_scale_factor=dpr)
        p=ctx.new_page()
        p.on('console', lambda m, t=tag: errs.append(f'[{t}] {m.type}: {m.text}') if m.type in ('error','warning') else None)
        p.on('pageerror', lambda e, t=tag: errs.append(f'[{t}] {e}'))
        sh=lambda n: p.screenshot(path=f'{OUT}{n}_{tag}.png')
        p.goto('http://127.0.0.1:8777/?v='+str(time.time()))
        p.evaluate("localStorage.removeItem('flavorRace.map'); localStorage.removeItem('flavorRace.map.v2');")
        p.reload(); time.sleep(.8)
        bg=title_bg(p)
        print(tag,'FRESH title bg has water-street', 'water-street' in bg, 'has wellness', 'woods-hole-flavor-map' in bg)
        assert 'water-street' in bg and 'woods-hole-flavor-map' not in bg
        p.click('#btnRace'); time.sleep(0.3); p.click('.fl[data-t="salty"]'); time.sleep(.2); sh('23_ws_title')
        p.click('#btnStart'); time.sleep(1.6)
        mode=p.evaluate('FR.mapMode()'); stored=p.evaluate("localStorage.getItem('flavorRace.map.v2')")
        src=p.evaluate("document.querySelector('#mapimg').src")
        rail=p.evaluate("!document.getElementById('adrail').hidden && document.querySelectorAll('#adrail .ad-chip').length")
        print(tag,'FRESH default', mode, 'stored', stored, 'img', src.split('/')[-1], 'adrail', rail)
        assert mode=='water' and stored=='water' and 'water-street-map.jpg' in src and rail>=10
        sh('24_ws_default_map')
        # overview, live clusters, list jump, howto — all on Water Street coords
        p.click('#btnMenu'); time.sleep(.3); p.click('#menu [data-m="overview"]'); time.sleep(1.0)
        cam=p.evaluate('FR.cam()'); print(tag,'overview cam', cam); assert cam['s'] < 0.8  # whole WS map fits
        p.click('#btnMenu'); time.sleep(.3); p.click('#menu [data-m="live"]'); time.sleep(1.0)
        p.locator('#clusters [data-cl="eel"]').click(); time.sleep(.8)
        pins=p.evaluate('FR.PIN()'); print(tag,'eel cluster pin T1', pins['T1'])
        assert pins['T1']['x'] < 2000  # Water Street space, not Classic 1190-ish at 4x ~650
        p.click('#btnMenu'); time.sleep(.3); p.click('#menu [data-m="list"]'); time.sleep(.4)
        p.locator('.lr[data-k="T1"]').click(); idle(p); time.sleep(.5)
        print(tag,'list jump', p.evaluate('FR.state().open'), p.evaluate('FR.view()'))
        assert p.evaluate('FR.state().open')=='T1'
        p.click('#btnMenu'); time.sleep(.3); p.click('#menu [data-m="howto"]'); time.sleep(.4)
        body=p.inner_text('#shBody'); print(tag,'howto mentions Water Street', 'Water Street' in body); assert 'Water Street' in body
        # signs screenshot: zoom Syren is already used; zoom Shuckers / Pie / Leeside
        p.evaluate("FR.centerOn(FR.PIN().B3.x, FR.PIN().B3.y+30, 1.6)"); time.sleep(1.4)
        sh('25_ws_signs')
        # full loop: log Syren, a few more, finish
        if not p.is_visible('#qrBtn'):
            p.evaluate("FR.pickBiz('T1')"); idle(p); time.sleep(.5)
        if not p.evaluate("FR.state().checked.includes('T1')"):
            p.click('#qrBtn'); time.sleep(1.2)
        p.locator('.dish').first.click(); time.sleep(.5); okm(p)
        # walk Landfall via ad rail
        p.locator('#adrail .ad-chip[data-k="B2"]').click(); idle(p); time.sleep(.4)
        print(tag,'ad rail walk open', p.evaluate('FR.state().open'))
        # ↗ on Cape Island from the rail
        with ctx.expect_page() as np:
            p.locator('#adrail .ad-chip[data-k="L5"] .ad-go').click()
        pg=np.value; pg.wait_for_load_state(); print(tag,'adrail L5 site', pg.url); pg.close()
        ctx.close()

        # ---- migrated profile: saved classic should become water ----
        ctx=b.new_context(viewport=vp, has_touch=touch, device_scale_factor=dpr)
        p=ctx.new_page()
        p.on('console', lambda m, t=tag: errs.append(f'[{t}-mig] {m.type}: {m.text}') if m.type in ('error','warning') else None)
        p.on('pageerror', lambda e, t=tag: errs.append(f'[{t}-mig] {e}'))
        p.goto('http://127.0.0.1:8777/?v=mig'+str(time.time()))
        p.evaluate("localStorage.removeItem('flavorRace.map.v2'); localStorage.setItem('flavorRace.map','classic');")
        p.reload(); time.sleep(.8)
        print(tag,'MIGRATE title water', 'water-street' in title_bg(p))
        p.click('#btnRace'); time.sleep(0.3); p.click('.fl[data-t="sweet"]'); p.click('#btnStart'); time.sleep(1.5)
        print(tag,'MIGRATE classic→', p.evaluate('FR.mapMode()'), 'v2', p.evaluate("localStorage.getItem('flavorRace.map.v2')"))
        assert p.evaluate('FR.mapMode()')=='water'
        # detailed preference is kept
        p.evaluate("localStorage.removeItem('flavorRace.map.v2'); localStorage.setItem('flavorRace.map','detailed');")
        p.reload(); time.sleep(.8)
        # title still water (always); in-game should be detailed after start
        p.click('#btnRace'); time.sleep(0.3); p.click('.fl[data-t="sour"]'); p.click('#btnStart'); time.sleep(1.5)
        img=p.evaluate("document.querySelector('#mapimg').src.split('/').pop()"); print(tag,'KEEP detailed→', p.evaluate('FR.mapMode()'), img); assert p.evaluate('FR.mapMode()')=='detailed' and img=='woods-hole-flavor-map.jpg'
        ctx.close()
    b.close()
print('ERRORS', errs)
