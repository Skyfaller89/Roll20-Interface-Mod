# Gegnerboegen der Spielleitung: oeffnen, minimieren, ausblenden, verschieben, wuerfeln, TP
import os, json, urllib.parse
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
os.makedirs('tests/out', exist_ok=True)
from playwright.sync_api import sync_playwright
from bruecke import verbinden
H = '''<body style="margin:0;background:#6f7a58;height:900px"><div id="rightsidebar" style="position:fixed;right:0;top:0;width:340px;height:100%;background:#302338"><div id="textchat"><div class="content"></div></div>
<div id="textchat-input"><textarea></textarea><button>Senden</button></div></div><div id="master-toolbar" style="position:fixed;left:0;top:60px;width:52px;height:500px;background:#333"></div>
<script>window.sent=[];document.querySelector('#textchat-input button').onclick=()=>sent.push(document.querySelector('textarea').value)</script></body>'''
SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 9"><rect width="9" height="9" fill="#8a5"/><circle cx="4.5" cy="4" r="2" fill="#352"/></svg>'
ADD = 't=>{const d=document.createElement("div");d.className="message whisper";d.textContent=sign(t);document.querySelector("#textchat .content").append(d)}'
OGER = dict(i='-cOger', n='Oger', v='2014', ty='Großer Riese, chaotisch böse', ac='11', acx='Fellrüstung', hp='59', hpf='7W10+21', sp='40 ft.', ab=[[19, 4, 4], [8, -1, -1], [16, 3, 3], [5, -3, -3], [7, -2, 1], [7, -2, -2]], sk=[['Wahrnehmung', 2]],
    vu='', re='', im='', ci='', se='Dunkelsicht 60 ft.', la='Gemeinsprache, Riesisch', cr='2', sec=[dict(t='Aktionen', a=[dict(n='Große Keule', hit=6, dmg=[dict(d='2d8+4', t='Wucht')], r='5 ft.', x='Ein Ziel.'), dict(n='Brüllen', x='<img src=x onerror=alert(1)> laut')])])
WOLF = dict(OGER, i='-cWolf', n='Winterwolf', ty='Große Monstrosität', ac='13', acx='', im='Kälte', sk=[['Heimlichkeit', 3], ['Wahrnehmung', 5]], sec=[dict(t='Merkmale', a=[dict(n='Rudeltaktik', x='Vorteil auf Angriffe, wenn ein Verbündeter neben dem Ziel steht.')])] + OGER['sec'])
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME') or None, args=['--no-sandbox'])
    pg = b.new_page(viewport={'width': 1500, 'height': 850}); er = []
    pg.on('pageerror', lambda e: er.append(str(e)))
    verbinden(pg)
    pg.route('**/*', lambda r: r.fulfill(body=SVG, content_type='image/svg+xml') if 'd20.io' in r.request.url else r.fulfill(body=H, content_type='text/html'))
    def load(): pg.goto('https://app.roll20.net/editor/'); pg.add_script_tag(path='src/InterfaceUpdate-Overlay.user.js'); pg.wait_for_timeout(3400)
    load(); T = [1e14]; N = [0]
    def go(rows, act, gm=True, **k):
        T[0] += 1
        L = [dict(key=q, id=q if gm else '', active=q == act, side=s, value=v, label=q[:2], src='https://files.d20.io/images/1/a/med.png', alt='', hurt=0, fx=[], count=len(who or [1]), nth=0, hidden=h or None, who=who if gm else None) for q, s, v, h, who in rows]
        d = json.dumps(dict(t=T[0], next=gm, gm=gm, round=1, jrev=0, color='#1e90ff', list=L, **k))
        pg.evaluate(ADD, 'INILEISTE1:' + ''.join('%02x' % ord(c) for c in urllib.parse.quote(d)) + ':'); pg.wait_for_timeout(350)
    def J(o): N[0] += 1; pg.evaluate(ADD, 'INIJRN1:%d:1:1:%s:' % (N[0], urllib.parse.quote(json.dumps(o), safe=''))); pg.wait_for_timeout(120)
    sent = lambda: [x for x in pg.evaluate('sent.splice(0)') if 'verbinden' not in x]
    B = lambda n, **k: pg.get_by_role('button', name=n, **k); W = pg.locator('.foes'); tab = pg.locator('.foetab')
    haku = ('haku', 'ally', '21', 0, [dict(i='-h', n='Haku', h='18/30', u='')])
    oger = lambda h1='59/59', h2='40/59': ('oger', 'foe', '15', 0, [dict(i='-o1', n='Oger 1', h=h1, u='', c='-cOger'), dict(i='-o2', n='Oger 2', h=h2, u='', c='-cOger')])
    wolf = ('wolf', 'foe', '9', 1, [dict(i='-w', n='Winterwolf', h='75/75', u='', c='-cWolf')]); nix = ('nix', 'foe', '4', 0, [dict(i='-n', n='Kiste', h='', u='', c='-')])
    # Ohne NSC kein Fenster, mit NSC oeffnet es sich von selbst und holt die Boegen
    go([haku], 'haku'); assert not W.is_visible() and not tab.is_visible(); assert sent() == []
    go([haku, oger(), wolf, nix], 'haku'); assert W.is_visible(); assert sent() == ['!leiste bogen -cOger -cWolf']; assert pg.locator('.foe1').count() == 3 and W.get_by_text('Bogen wird gelesen').count() == 2 and W.get_by_text('kein Bogen verknüpft').is_visible()
    J(dict(foe=OGER)); J(dict(foe=WOLF)); pg.wait_for_timeout(300); pg.screenshot(path='tests/out/g1.png'); go([haku, oger(), wolf, nix], 'haku'); assert sent() == [], 'nicht doppelt laden'
    t = W.inner_text(); assert all(x in t for x in ('RK 11', 'Fellrüstung', 'Große Keule', 'Dunkelsicht', '59/59 TP', '40/59 TP', 'verdeckt', '<img src=x')), t; assert 'Haku' not in t and W.locator('.body img').count() == 0
    # Wuerfeln: verdeckt, dann offen
    o = pg.locator('.foe1').first; o.get_by_role('button', name='Große Keule würfeln').click(); o.get_by_role('button', name='Probe STÄ').click(); o.get_by_role('button', name='Rettungswurf WEI').click(); o.get_by_role('button', name='Wahrnehmung würfeln').click()
    assert sent() == ['!leiste npcwurf -o1 x0.0', '!leiste npcwurf -o1 a0', '!leiste npcwurf -o1 s4', '!leiste npcwurf -o1 f0']; B('Würfe offen zeigen').click(); o.get_by_role('button', name='Große Keule würfeln').click(); assert sent() == ['!leiste npcwurf -o1 x0.0 offen']; B('Würfe offen zeigen').click()
    # TP: Eingabe bleibt beim Aktualisieren stehen
    n = W.get_by_label('TP-Änderung für Oger 2'); n.fill('7'); go([haku, oger(), wolf, nix], 'haku'); assert n.input_value() == '7'; B('Schaden für Oger 2').click(); assert sent() == ['!leiste schaden -o2 7'] and n.input_value() == ''
    n.fill('5'); B('Heilung für Oger 2').click(); n.fill('x'); B('Schaden für Oger 2').click(); assert sent() == ['!leiste heilen -o2 5']; n.fill(''); go([haku, oger('0/59'), wolf, nix], 'haku'); assert W.locator('.life.dead').count() == 1
    # Wer am Zug ist, ist markiert und im Bild
    pg.mouse.move(900, 700); pg.evaluate('document.querySelector("#inileiste-overlay").shadowRoot.activeElement?.blur()'); go([haku, oger(), wolf, nix], 'wolf'); r = pg.locator('.foe1.now'); assert r.count() == 1 and 'Winterwolf' in r.inner_text(); q = r.bounding_box(); w = W.bounding_box(); assert w['y'] < q['y'] < w['y'] + 120, (q, w); pg.screenshot(path='tests/out/g2.png')
    # Einzeln zuklappen, minimieren, ausblenden, einblenden
    k = W.locator('.body:visible').count; assert k() == 3; W.locator('.foe1.now .top').click(); assert k() == 2; W.locator('.foe1.now .top').click(); assert k() == 3
    B('Gegnerbögen minimieren').click(); assert k() == 0 and W.is_visible() and W.locator('.life').count() == 4; pg.wait_for_timeout(100); pg.screenshot(path='tests/out/g3.png'); B('Gegnerbögen vergrößern').click(); assert k() == 3
    B('Gegnerbögen ausblenden').click(); assert not W.is_visible() and tab.is_visible(); go([haku, oger(), wolf, nix], 'haku'); assert not W.is_visible(), 'bleibt im selben Kampf zu'; pg.screenshot(path='tests/out/g4.png'); tab.click(); assert W.is_visible() and not tab.is_visible()
    # Groesse, Verschieben, bleibt im Bild und nach dem Neuladen
    a = W.bounding_box()['width']; B('Gegnerbögen kleiner').click(); assert W.bounding_box()['width'] < a; B('Gegnerbögen größer').click(); g = W.locator('.grip b').bounding_box(); pg.mouse.move(g['x'] + 30, g['y'] + 8); pg.mouse.down(); pg.mouse.move(700, 300, steps=5); pg.mouse.up(); z = W.bounding_box(); assert z['x'] > 600 and z['y'] > 250; assert z['y'] + z['height'] <= 850
    pg.mouse.move(z['x'] + 40, z['y'] + 12); pg.mouse.down(); pg.mouse.move(3000, 2000, steps=4); pg.mouse.up(); e = W.bounding_box(); assert e['x'] + e['width'] <= 1501 and e['y'] < 800; sent(); B('Bögen neu lesen').click(); assert sent() == ['!leiste bogen neu -cOger -cWolf']
    # Ganzer Bogen: direkt, sonst Link im Chat
    pg.evaluate('window.Campaign={characters:{get:i=>({view:{showDialog(){window.OPEN=i}}})}};0'); W.get_by_role('button', name='Ganzen Bogen öffnen').first.click(); assert pg.evaluate('OPEN') == '-cOger' and sent() == []; pg.evaluate('delete window.Campaign;0'); W.get_by_role('button', name='Ganzen Bogen öffnen').first.click(); assert sent() == ['!leiste bogenlink -cOger']
    # Kampfende, neuer Kampf oeffnet wieder; Spieler sehen nichts; abschaltbar
    B('Gegnerbögen ausblenden').click(); go([haku], 'haku'); assert not tab.is_visible(); go([haku, wolf], 'haku'); assert W.is_visible(); assert sent() == [], 'schon bekannt'
    go([haku, ('wolf', 'foe', '9', 0, None)], 'haku', gm=False); assert not W.is_visible() and not tab.is_visible() and sent() == []; go([haku, wolf], 'haku'); assert W.is_visible()
    B('Meine Leiste').click(); pg.get_by_label('Gegnerbögen im Kampf öffnen').uncheck(); assert not W.is_visible() and not tab.is_visible(); pg.get_by_label('Gegnerbögen im Kampf öffnen').check(); assert W.is_visible(); B('Meine Leiste').click()
    J(dict(foe=dict(i='-cWolf', none=1))); assert W.get_by_text('Kein Bogen lesbar').is_visible(); go([haku, wolf], 'haku', off=True); assert not W.is_visible()
    assert not er, er; print('gegner ok')
