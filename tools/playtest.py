import time, sys
from playwright.sync_api import sync_playwright
BASE='http://127.0.0.1:8777/'; OUT='screenshots/'; errors=[]
def hook(p,tag):
    p.on('console', lambda m: errors.append(f'[{tag}] {m.type}: {m.text}') if m.type in ('error','warning') else None)
    p.on('pageerror', lambda e: errors.append(f'[{tag}] pageerror: {e}'))
def wait_idle(p):
    for _ in range(200):
        time.sleep(0.1)
        if not p.evaluate('FR.state().walking'): return
def ok_modal(p):
    time.sleep(1.2)
    if p.is_visible('#mOk'): p.click('#mOk'); time.sleep(0.3)
def visit_log(p,k,pred,shot=None):
    p.evaluate(f"FR.pickBiz('{k}')"); wait_idle(p); time.sleep(0.4)
    if not p.evaluate(f"FR.state().checked.includes('{k}')"):
        p.click('#qrBtn'); time.sleep(1.3)
    combos=p.eval_on_selector_all('.dish','els=>els.map(e=>e.dataset.combo)')
    i=next(i for i,c in enumerate(combos) if pred(c.split('-')))
    p.locator('.dish').nth(i).scroll_into_view_if_needed(); p.locator('.dish').nth(i).click(); time.sleep(0.35)
    if shot: p.screenshot(path=OUT+shot)
def run(ctx,tag,shots):
    p=ctx.new_page(); hook(p,tag); p.goto(BASE); time.sleep(0.8)
    p.click('.fl[data-t="sweet"]'); time.sleep(0.2)
    if shots: p.screenshot(path=OUT+'01_title_pick_phone.png')
    p.click('#btnStart'); time.sleep(1.2)
    if shots: p.screenshot(path=OUT+'02_start_syren_phone.png')
    # real tap on the Syren pin
    p.locator('.pin[data-k="T1"]').click(force=True); wait_idle(p); time.sleep(0.5)
    if not p.evaluate("FR.state().open"): p.evaluate("FR.pickBiz('T1')"); wait_idle(p); time.sleep(0.4)
    if shots: p.screenshot(path=OUT+'03_syren_restaurant_phone.png')
    p.click('#qrBtn'); time.sleep(0.4)
    if shots: p.screenshot(path=OUT+'04_qr_checkin_phone.png')
    time.sleep(1.0)
    combos=p.eval_on_selector_all('.dish','els=>els.map(e=>e.dataset.combo)')
    i=next(i for i,c in enumerate(combos) if len(c.split('-'))==2 and 'sweet' in c)
    p.locator('.dish').nth(i).click(); time.sleep(0.3)
    if shots: p.screenshot(path=OUT+'05_combo_complete_phone.png')
    time.sleep(1.0); 
    if shots: p.screenshot(path=OUT+'06_quest1_done_phone.png')
    ok_modal(p)
    print(tag,'after q1',p.evaluate('FR.state().quest'),p.evaluate('FR.state().pts'))
    visit_log(p,'T3',lambda t:len(t)==3 and 'sweet' in t, '07_water_street_kitchen_phone.png' if shots else None)
    ok_modal(p); print(tag,'after q2',p.evaluate('FR.state().quest'))
    for k in ['T4','B3','T2','B2','B4']:
        if p.evaluate('FR.state().quest')>=3: break
        m=p.evaluate('FR.state().meter'); need=[t for t,v in m.items() if v==0]
        try: visit_log(p,k,lambda t:any(x in t for x in need))
        except StopIteration: pass
        time.sleep(0.5)
    time.sleep(1.3)
    p.screenshot(path=OUT+('08_results_phone.png' if shots else '09_results_desktop.png'))
    print(tag,'final quest',p.evaluate('FR.state().quest'),'pts',p.evaluate('FR.state().pts'),'combos',p.evaluate('FR.state().combos'))
    return p
with sync_playwright() as pw:
    br=pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    ph=br.new_context(viewport={'width':390,'height':844},device_scale_factor=2,is_mobile=True,has_touch=True)
    run(ph,'phone',True)
    dk=br.new_context(viewport={'width':1280,'height':800})
    p=run(dk,'desktop',False)
    p.click('#mOk'); time.sleep(0.5); p.screenshot(path=OUT+'10_map_desktop.png')
    br.close()
print('ERRORS:',errors if errors else 'none')
