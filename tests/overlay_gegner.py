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
OGER = dict(rev='r1', i='-cOger', n='Oger', v='2014', ty='Großer Riese, chaotisch böse', ac='11', acx='Fellrüstung', hp='59', hpf='7W10+21', sp='40 ft.', ab=[[19, 4, 4], [8, -1, -1], [16, 3, 3], [5, -3, -3], [7, -2, 1], [7, -2, -2]], sk=[['Wahrnehmung', 2]],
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
    assert sent() == ['!leiste npcwurf -o1 %s r1' % x for x in ('x0.0', 'a0', 's4', 'f0')]; B('Würfe offen zeigen').click(); o.get_by_role('button', name='Große Keule würfeln').click(); assert sent() == ['!leiste npcwurf -o1 x0.0 r1 offen']; B('Würfe offen zeigen').click()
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
    B('Gegnerbögen ausblenden').click(); go([haku], 'haku'); assert not tab.is_visible(); go([haku, wolf], 'haku'); assert W.is_visible(); assert sent() == ['!leiste bogen -cWolf'], 'neuer Kampf liest neu'; J(dict(foe=WOLF))
    go([haku, ('wolf', 'foe', '9', 0, None)], 'haku', gm=False); assert not W.is_visible() and not tab.is_visible() and sent() == []; J(dict(foe=WOLF)); go([haku, wolf], 'haku'); assert W.is_visible(); assert W.get_by_text('Bogen wird gelesen').is_visible(), 'nach Rollenverlust ist nichts mehr da'; sent()
    B('Meine Leiste').click(); pg.get_by_label('Gegnerbögen im Kampf öffnen').uncheck(); assert not W.is_visible() and not tab.is_visible(); pg.get_by_label('Gegnerbögen im Kampf öffnen').check(); assert W.is_visible(); B('Meine Leiste').click()
    J(dict(foe=dict(i='-cWolf', none=1))); assert W.get_by_text('Kein Bogen lesbar').is_visible(); go([haku, wolf], 'haku', off=True); assert not W.is_visible()
    # F9: gewuerfelt wird fuer die Figur am Zug, sonst die angeklickte, sonst die erste lebende
    def zwei(akt='', h1='59/59'): r = oger(h1); r[4][1 if akt == '-o2' else 0].update(a=1 if akt else None); return r
    klaue = lambda: (pg.locator('.foe1').first.get_by_role('button', name='Große Keule würfeln').click(), sent()[-1].split()[2])[1]
    go([haku, zwei('-o2')], 'oger'); J(dict(foe=OGER)); sent(); assert klaue() == '-o2'; assert W.locator('.aim[aria-pressed=true]').inner_text() == 'Oger 2'; 0
    B('Würfe für Oger 1').click(); assert klaue() == '-o1'; go([haku, zwei()], 'haku'); assert klaue() == '-o1'; go([haku, zwei('-o2')], 'oger'); assert klaue() == '-o2'; go([haku, zwei('', '0/59')], 'haku'); assert klaue() == '-o2', 'besiegt wird uebergangen'
    # F11: Zustaende je Token freigeben, im Gegnerbogen und an der Karte in der Leiste
    e = B('Zustände von Oger 1 für Spieler sichtbar'); assert e.get_attribute('aria-pressed') == 'false'; sent(); e.click(); assert sent() == ['!leiste sicht alle -o1']; v = zwei('', '0/59'); v[4][0]['v'] = 1; v[4][1]['v'] = 0; go([haku, v], 'haku'); assert e.get_attribute('aria-pressed') == 'true'; e.click(); assert sent() == ['!leiste sicht sl -o1']
    B('Gegnerbögen kleiner').hover(); pg.mouse.wheel(0, -2000); g = W.locator('.grip b').bounding_box(); pg.mouse.move(g['x'] + 20, g['y'] + 8); pg.mouse.down(); pg.mouse.move(120, 160, steps=4); pg.mouse.up(); W.locator('.scroll').evaluate('e=>{e.scrollTop=0}'); pg.wait_for_timeout(150); pg.screenshot(path='tests/out/g5.png')
    pg.locator('.card').nth(1).click(); q = pg.get_by_label('Zustände sichtbar für'); assert q.input_value() == 'alle'; pg.get_by_label('Figur', exact=True).select_option('-o2'); assert q.input_value() == 'sl'; pg.screenshot(path='tests/out/g7.png'); q.select_option('alle'); assert sent() == ['!leiste sicht alle -o2']; pg.locator('.card').first.click(); assert not q.is_visible(); pg.locator('.card').first.click()
    # F7: fehlende Werte als Strich ohne Wurf
    J(dict(foe=dict(OGER, rev='r2', ab=[[19, 4, 4], [None, None, 0]] + [[None] * 3] * 4, sk=[['Wahrnehmung', None]], sec=[dict(t='Aktionen', a=[dict(n='Strahl', hq=True, dmg=[dict(d='2d8+?', t='Kälte')])])]))); o = pg.locator('.foe1').first
    for q in ('Probe GES', 'Wahrnehmung würfeln', 'Strahl würfeln'): assert o.get_by_role('button', name=q).is_disabled(), q
    o.get_by_role('button', name='Rettungswurf GES').click(); assert sent() == ['!leiste npcwurf -o2 s1 r2']; pg.screenshot(path='tests/out/g6.png')
    # F12: ohne Chat bleibt die Eingabe stehen, neue Namen kommen ueberall an, schmales Fenster schneidet nichts ab
    n = W.get_by_label('TP-Änderung für Oger 1'); n.fill('7'); pg.evaluate("window.box=document.querySelector('#textchat-input');box.id='weg';0"); B('Schaden für Oger 1').click(); assert n.input_value() == '7'; pg.evaluate("box.id='textchat-input';0"); B('Schaden für Oger 1').click(); assert n.input_value() == '' and sent() == ['!leiste schaden -o1 7']
    neu = zwei(); neu[4][0]['n'] = 'Grak'; go([haku, neu], 'haku'); assert W.get_by_label('TP-Änderung für Grak').count() == 1 and B('Heilung für Grak').count() == 1 and B('Heilung für Oger 1').count() == 0
    pg.set_viewport_size({'width': 500, 'height': 420}); pg.wait_for_timeout(200); q = W.bounding_box(); assert q['x'] >= 0 and q['x'] + q['width'] <= 501 and q['y'] + 100 < 420, q; pg.set_viewport_size({'width': 1500, 'height': 850})
    # F8: 41 verschiedene Boegen in Paketen zu 20
    go([haku], 'haku'); sent(); go([haku] + [('n%d' % i, 'foe', '5', 0, [dict(i='-t%d' % i, n='N%d' % i, h='5/5', u='', c='-c%d' % i)]) for i in range(41)], 'haku'); q = [x.split()[2:] for x in sent()]; assert [len(x) for x in q] == [20, 20, 1] and len({y for x in q for y in x}) == 41, q
    # F8: Ohne jede neue Nachricht der Mod kommen die naechsten Versuche von selbst: ohne Chat nach 3 s, nach "nicht lesbar" nach 30 s
    go([haku], 'haku'); sent(); pg.evaluate("box.id='weg';0"); go([haku, wolf], 'haku'); assert sent() == []; pg.evaluate("box.id='textchat-input';0"); pg.wait_for_timeout(3600); assert sent() == ['!leiste bogen -cWolf']
    J(dict(foe=dict(i='-cWolf', none=1))); pg.wait_for_timeout(29000); assert sent() == [], 'nicht zu frueh'; pg.wait_for_timeout(2500); assert sent() == ['!leiste bogen -cWolf']; J(dict(foe=WOLF)); assert W.get_by_text('Rudeltaktik').is_visible() and sent() == []
    assert not er, er; print('gegner ok')
