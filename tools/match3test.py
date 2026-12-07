import time
from playwright.sync_api import sync_playwright

errs=[]
OUT='screenshots/'

def hook(p, tag):
    p.on('console', lambda m, t=tag: errs.append(f'[{t}] {m.type}: {m.text}') if m.type in ('error','warning') else None)
    p.on('pageerror', lambda e, t=tag: errs.append(f'[{t}] {e}'))

def start_fresh(p):
    p.evaluate("localStorage.removeItem('flavorRace.map'); localStorage.removeItem('flavorRace.map.v2'); localStorage.removeItem('flavorRace.match3.best');")
    p.reload(); time.sleep(.6)

# Mixed-item Sweet match + cascade:
# Bottom row: honey | cupcake | cider | hotchoc | lemon | pretzel | coffee
# Swap cider (6,2) with hotchoc (6,3) -> honey, cupcake, hotchoc (all Sweet, different icons) + cider.
# After those three clear, r5c2 cranberry falls into r6c2, making cranberry + cider + lemon (all Sour) — a cascade.
IDS = {
    'sweet': ['honey','cupcake','hotchoc'],
    'sour': ['cider','lemon','cranberry'],
    'salty': ['pretzel','oyster','fries'],
    'bitter': ['coffee','darkchoco','kale'],
    'umami': ['pizza','mushroom','chowder'],
}
FLAV = ['sweet','sour','salty','bitter','umami']

def plant_board():
    g=[]
    for r in range(7):
        row=[]
        for c in range(7):
            f = FLAV[(r + c*2) % 5]
            item = IDS[f][r % 3]
            row.append(item)
        g.append(row)
    g[6] = ['honey','cupcake','cider','hotchoc','lemon','pretzel','coffee']
    # r5c2 cranberry falls into the cleared sweet row to complete a sour cascade with cider + lemon
    g[5][2] = 'cranberry'
    # prevent accidental opening matches around the plant
    for r,c,it in [(5,0,'pretzel'),(5,1,'oyster'),(5,3,'fries'),(5,4,'coffee'),(5,5,'pizza'),(5,6,'kale'),
                   (4,2,'mushroom'),(4,3,'pizza'),(4,4,'oyster'),
                   (3,2,'fries'),(3,3,'kale'),(3,4,'pretzel')]:
        g[r][c] = it
    return g

with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    for tag, vp, touch, dpr in [('phone',{'width':390,'height':844},True,2),('desktop',{'width':1280,'height':800},False,1)]:
        ctx=b.new_context(viewport=vp, has_touch=touch, device_scale_factor=dpr)
        p=ctx.new_page(); hook(p, tag)
        p.goto('http://127.0.0.1:8777/?v='+str(time.time())); start_fresh(p)
        # start options
        for bid in ['#btnRace','#btnMatch','#btnHowtoTitle','#titleMap']:
            assert p.is_visible(bid), bid
        p.screenshot(path=f'{OUT}26_start_options_{tag}.png')
        print(tag,'start options visible', p.is_visible('#btnRace'), p.is_visible('#btnMatch'))
        # How to play then back
        p.click('#btnHowtoTitle'); time.sleep(.3)
        assert p.is_visible('#tHowto') and 'Syren Harbour' in p.inner_text('#tHowto')
        p.click('#tHowtoBack'); time.sleep(.2); assert p.is_visible('#tHome')
        # Start the Race flavor step
        p.click('#btnRace'); time.sleep(.3)
        assert p.is_visible('#flavorPick') and p.is_visible('#btnStart')
        p.click('#tFlavorBack'); time.sleep(.2)
        # Jump into Flavor Match from the title (skip nothing — we want the quiz shot)
        p.click('#btnMatch'); time.sleep(1.4)
        assert p.is_visible('#match3') and p.is_visible('#m3quiz')
        print(tag,'quiz', p.evaluate('FlavorMatch.state().screen'), p.inner_text('#m3quiz')[:80].replace('\n',' '))
        p.screenshot(path=f'{OUT}27_match3_quiz_{tag}.png')
        # answer first correctly, then skip rest via Skip
        # first question is apple cider = sour
        p.click('.m3qf[data-f="sour"]'); time.sleep(.9)
        # now question 2; skip
        if p.is_visible('#m3qskip'): p.click('#m3qskip'); time.sleep(.5)
        # legend
        st=p.evaluate('FlavorMatch.state()')
        print(tag,'after skip screen', st['screen'], 'quizSkip', st['quizSkip'])
        assert p.is_visible('#m3legend') or st['screen']=='m3legend'
        p.click('#m3go'); time.sleep(.6)
        assert p.is_visible('#m3board')
        print(tag,'board tiles', p.locator('#m3board .m3t').count(), 'hints', p.evaluate('FlavorMatch.state().hints'))
        p.screenshot(path=f'{OUT}28_match3_board_{tag}.png')
        # mixed-item same-flavor match
        board=plant_board()
        p.evaluate('board => FlavorMatch.setGrid(board)', board)
        time.sleep(.2)
        # confirm planted row
        row6=p.evaluate('FlavorMatch.state().grid[6].map(t=>t.id)')
        print(tag,'planted row6', row6)
        assert row6[:5]==['honey','cupcake','cider','hotchoc','lemon']
        p.evaluate('() => FlavorMatch.swap([6,2],[6,3])')
        # wait for cascades
        for _ in range(30):
            time.sleep(.2)
            st=p.evaluate('FlavorMatch.state()')
            if not st['busy']: break
        st=p.evaluate('FlavorMatch.state()')
        print(tag,'after mixed-sweet swap score', st['score'], 'moves', st['moves'], 'busy', st['busy'], 'cascade', st.get('cascade'))
        assert st['score'] > 0, 'mixed-flavor sweet match should score'
        assert st.get('cascade', 0) >= 2, 'expected a sour cascade after the mixed sweet clear'
        # invalid swap should not reduce moves twice... just check no crash
        # force a win
        p.evaluate('() => { FlavorMatch.state(); const s=FlavorMatch; /* bump score via win() */ FlavorMatch.win(); }')
        time.sleep(.5)
        st=p.evaluate('FlavorMatch.state()')
        print(tag,'win screen', st['screen'], 'won', st['won'])
        assert st['won'] and (p.is_visible('#m3end') or st['screen']=='m3end')
        p.screenshot(path=f'{OUT}29_match3_win_{tag}.png')
        # race should now be checked in + unlocked after back
        p.click('#m3back'); time.sleep(.8)
        # unlock modal may appear
        if p.is_visible('#modal') and p.is_visible('#mOk'):
            print(tag,'unlock modal'); p.click('#mOk'); time.sleep(.4)
        s=p.evaluate('FR.state()')
        print(tag,'back to map checked', s['checked'], 'open_all', s.get('open_all'), 'unlocked', len(s['unlocked']), 'pts', s['pts'])
        assert 'T1' in s['checked'] and s.get('open_all') and len(s['unlocked'])>=12
        # lose path: reopen match, skip to play, force lose
        if p.is_visible('#playMatch'): p.click('#playMatch')
        else: p.evaluate('FR.openFlavorMatch({skipQuiz:true,skipLegend:true})')
        time.sleep(.6)
        # if quiz shows, skip
        if p.is_visible('#m3qskip'): p.click('#m3qskip'); time.sleep(.4)
        if p.is_visible('#m3go'): p.click('#m3go'); time.sleep(.5)
        p.evaluate('FlavorMatch.lose()'); time.sleep(.4)
        st=p.evaluate('FlavorMatch.state()')
        print(tag,'lose screen', st['screen'], 'lost', st['lost'])
        assert st['lost']
        p.click('#m3retry'); time.sleep(.5)
        assert p.is_visible('#m3board')
        p.click('#m3close'); time.sleep(.4)
        assert p.is_hidden('#match3') or not p.is_visible('#match3')
        # log a dish still works at Syren
        s=p.evaluate('FR.state()')
        if s['open']!='T1' or not p.is_visible('#qrBtn'):
            p.evaluate("FR.pickBiz('T1')"); time.sleep(.4)
        # already checked in via match win
        print(tag,'log path checked', p.evaluate("FR.state().checked.includes('T1')"), 'dish buttons', p.locator('.dish').count())
        if p.locator('.dish').count():
            p.locator('.dish').first.click(); time.sleep(.6)
            print(tag,'after log filled', p.evaluate('FR.state().filled.length'), 'pts', p.evaluate('FR.state().pts'))
        ctx.close()
    b.close()
print('ERRORS', errs)
