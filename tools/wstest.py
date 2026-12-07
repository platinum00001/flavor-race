import time, json
from playwright.sync_api import sync_playwright
errs=[]; OUT='screenshots/'
def idle(p):
    for _ in range(400):
        time.sleep(0.1)
        if not p.evaluate('FR.state().walking'): return
def okm(p):
    time.sleep(.8)
    if p.is_visible('#modal') and p.is_visible('#mOk'): p.click('#mOk'); time.sleep(.4)
with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
  for tag,vp in [('phone',{'width':390,'height':844}),('desktop',{'width':1280,'height':800})]:
    ctx=b.new_context(viewport=vp,has_touch=(tag=='phone'),device_scale_factor=2 if tag=='phone' else 1); p=ctx.new_page()
    p.on('console',lambda m,t=tag: errs.append(f'[{t}] {m.type}: {m.text}') if m.type in('error','warning') else None); p.on('pageerror',lambda e,t=tag: errs.append(f'[{t}] {e}'))
    sh=lambda n: p.screenshot(path=f'{OUT}{n}_{tag}.png')
    p.goto('http://127.0.0.1:8777/?v='+str(time.time())); p.evaluate("localStorage.removeItem('flavorRace.map')"); p.reload()
    p.click('#btnRace'); time.sleep(0.3); p.click('.fl[data-t="salty"]'); p.click('#btnStart'); time.sleep(1.5)
    print(tag,'default map',p.evaluate('FR.mapMode()'))
    s0=p.evaluate('FR.state()')
    p.select_option('#mapSel','water'); time.sleep(1.5); sh('22_waterstreet_switcher')
    s1=p.evaluate('FR.state()'); print(tag,'switch water: node same',s0['node']==s1['node'],'filled same',s0['filled']==s1['filled'],'stored',p.evaluate("localStorage.getItem('flavorRace.map')"))
    print(tag,'img',p.evaluate("document.querySelector('#mapimg').src.split('/').pop()"),'player',p.evaluate('FR.player()'))
    p.click('#btnMenu'); time.sleep(.3); p.click('#menu [data-m="overview"]'); time.sleep(1.5); sh('20_waterstreet_full')
    # walk to Syren, check in, log
    p.evaluate("FR.pickBiz('T1')"); idle(p); time.sleep(.6)
    p.evaluate("FR.centerOn(FR.PIN().T1.x, FR.PIN().T1.y+90, 0.8)"); time.sleep(2.0); sh('21_waterstreet_syren_zoom')
    print(tag,'at syren view',p.evaluate('FR.view()'),'tiles',p.evaluate('FR.tiles()'))
    if not p.is_visible('#qrBtn'): p.evaluate("FR.pickBiz('T1')"); time.sleep(.8)
    p.click('#qrBtn'); time.sleep(1.4); p.locator('.dish').first.click(); time.sleep(.6); okm(p)
    s=p.evaluate('FR.state()'); print(tag,'after syren log filled',len(s['filled']),'unlocked',len(s['unlocked']))
    # walk to Landfall, switch maps mid-walk
    p.evaluate("FR.pickBiz('B2')"); time.sleep(.5)
    p.select_option('#mapSel','classic'); time.sleep(.6); p.select_option('#mapSel','water'); time.sleep(.3)
    idle(p); time.sleep(.5); s=p.evaluate('FR.state()'); print(tag,'mid-walk switch -> open',s['open'],'node==B2',s['node']==p.evaluate("FR.biz.B2.node"))
    okm(p)
    # double-tap a pin
    p.evaluate("FR.centerOn(FR.PIN().T2.x, FR.PIN().T2.y, 0.9)"); time.sleep(.8)
    bx=p.locator('.pin[data-k="T2"]').bounding_box(); x,y=bx['x']+bx['width']/2,bx['y']+bx['height']/2
    print(tag,'hit',p.evaluate(f"(()=>{{const e=document.elementFromPoint({x},{y});return e.tagName+'#'+e.id+'.'+(e.className.baseVal??e.className)}})()"), 'sheet', p.evaluate("document.querySelector('#sheet').className"))
    p.mouse.click(x,y); time.sleep(.12); p.mouse.click(x,y); time.sleep(.6)
    print(tag,'double-tap T2 open',p.evaluate('FR.state().open'),p.evaluate('FR.view()'),'pin box',round(bx['width']))
    idle(p)
    # Falmouth edge pin
    p.evaluate("FR.pickBiz('L5')"); idle(p); time.sleep(1.2)
    s=p.evaluate('FR.state()'); print(tag,'L5 node',s['node']==p.evaluate('FR.biz.L5.node'),'player',p.evaluate('FR.player()'),'modal',p.is_visible('#modal'))
    okm(p); time.sleep(.5)
    # back to classic: player at real L5 position
    p.select_option('#mapSel','classic'); time.sleep(.8); print(tag,'classic player',p.evaluate('FR.player()'))
    p.select_option('#mapSel','water'); time.sleep(.8)
    # reload keeps water
    p.reload(); time.sleep(.5); p.click('#btnRace'); time.sleep(0.3); p.click('.fl[data-t="sweet"]'); p.click('#btnStart'); time.sleep(1.5); print(tag,'persisted',p.evaluate('FR.mapMode()'))
    p.click('#btnMenu'); time.sleep(.3); print(tag,'menu label',p.inner_text('#mMap')); p.click('#menu [data-m="mapmode"]'); time.sleep(.6); print(tag,'cycle ->',p.evaluate('FR.mapMode()'))
    p.evaluate("localStorage.setItem('flavorRace.map','classic')")
    ctx.close()
  b.close()
print('ERRORS',errs)
