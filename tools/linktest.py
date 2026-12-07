import time
from playwright.sync_api import sync_playwright
errs=[]
with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
  for tag,vp in [('phone',{'width':390,'height':844}),('desktop',{'width':1280,'height':800})]:
    ctx=b.new_context(viewport=vp,has_touch=(tag=='phone')); p=ctx.new_page()
    p.on('console',lambda m: errs.append(m.text) if m.type=='error' else None); p.on('pageerror',lambda e: errs.append(str(e)))
    p.goto('http://127.0.0.1:8777/?v='+str(time.time())); p.evaluate("localStorage.setItem('flavorRace.map','classic')"); p.reload()
    p.click('#btnRace'); time.sleep(0.3); p.click('.fl[data-t="salty"]'); p.click('#btnStart'); time.sleep(1.5)
    p.evaluate("document.querySelector('.pin[data-k=\"T1\"]')"); 
    p.evaluate("FR.pickBiz('T1')"); time.sleep(4)
    p.evaluate("1"); 
    # open card via list
    p.click('#btnMenu'); time.sleep(.3); p.click('#menu [data-m="list"]'); time.sleep(.4)
    p.locator('.lr[data-k="T1"]').click(); time.sleep(.6)
    a=p.locator('#webBtn'); print(tag,'T1 btn',a.get_attribute('href'),a.get_attribute('target'),a.get_attribute('rel'))
    with ctx.expect_page() as np: a.click()
    pg=np.value; pg.wait_for_load_state(); print(tag,'popup',pg.url); pg.close()
    p.screenshot(path=f'screenshots/23_website_button_{tag}.png')
    links=p.evaluate("[...document.querySelectorAll('.adlink')].map(e=>e.dataset.url)"); print(tag,'ad links',links)
    # tap the L5 ad link (center view on it)
    p.evaluate("""(()=>{const g=document.querySelector('.adlink[data-url="L5"]');g.scrollIntoView&&0})()""")
    p.evaluate("""(()=>{const r=document.querySelector('rect.slot[data-k="L5"]');FR.centerOn(+r.getAttribute('x')+150,+r.getAttribute('y')+100,1.2)})()"""); time.sleep(.8)
    print(tag,'cam',p.evaluate('FR.cam()'))
    bx=p.locator('.adlink[data-url="L5"] circle').bounding_box(); print(tag,'L5 link box',bx)
    with ctx.expect_page() as np: p.mouse.click(bx['x']+bx['width']/2,bx['y']+bx['height']/2)
    pg=np.value; pg.wait_for_load_state(); print(tag,'ad popup',pg.url); pg.close(); time.sleep(.4)
    # ad tap (not link) still opens in-game card / movement
    p.evaluate("""(()=>{const r=document.querySelector('rect.slot[data-k="B2"]');FR.centerOn(+r.getAttribute('x')+200,+r.getAttribute('y')+60,1.0)})()"""); time.sleep(.8)
    r=p.locator('rect.slot[data-k="B2"]').bounding_box(); print(tag,'B2 slot',r); p.mouse.click(r['x']+r['width']*0.3,r['y']+r['height']*0.6); time.sleep(.2); p.mouse.click(r['x']+r['width']*0.3,r['y']+r['height']*0.6); time.sleep(.8)
    print(tag,'ad tap -> open',p.evaluate('FR.state().open'),p.evaluate('FR.view()'),'walking',p.evaluate('FR.state().walking'))
    p.screenshot(path=f'screenshots/24_ad_link_{tag}.png')
    # Market has no site
    p.evaluate("1"); ctx.close()
  b.close()
print('ERRORS',errs)
