# Speichern ohne Bestaetigung und Anmelden nach langer Pause (J4, J5, K1, K6, L1 bis L3). Die Uhr des Browsers wird vorgestellt.
import os, json, re, urllib.parse
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
os.makedirs('tests/out', exist_ok=True)
from playwright.sync_api import sync_playwright
from bruecke import verbinden
SKRIPT = os.environ.get('SKRIPT') or 'src/InterfaceUpdate-Overlay.user.js'
H = '''<body style="margin:0;background:#6f7a58;height:900px"><div id="rightsidebar" style="position:fixed;right:0;top:0;width:340px;height:100%;background:#302338"><div id="textchat"><div class="content"></div></div>
<div id="textchat-input"><textarea></textarea><button>Senden</button></div></div><script>window.sent=[];document.querySelector('#textchat-input button').onclick=()=>sent.push(document.querySelector('textarea').value)</script></body>'''
ADD = 't=>{const d=document.createElement("div");d.className="message whisper";d.textContent=window.sign?sign(t):t;document.querySelector("#textchat .content").append(d)}'
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME') or None, args=['--no-sandbox']); er = []; fehler = []
    def seite(bruecke):
        pg = b.new_context(viewport={'width': 1300, 'height': 800}).new_page(); pg.set_default_timeout(5000); pg.on('pageerror', lambda e: er.append(str(e))); pg.clock.install()
        if bruecke: verbinden(pg)
        pg.route('**/*', lambda r: r.fulfill(body=H, content_type='text/html')); pg.goto('https://app.roll20.net/editor/'); pg.add_script_tag(path=SKRIPT); pg.clock.run_for(3500)
        return pg
    def pruefe(name, fn):
        try: fn(); print('  ok', name)
        except Exception as e: fehler.append(name); print('  FEHLER', name, repr(e)[:300])

    # J4: Die Pause dauert laenger als alle schnellen Versuche
    def anmelden():
        pg = seite(False); n = lambda: [x for x in pg.evaluate('sent') if 'verbinden neu' in x]
        pg.clock.run_for(90000); k = len(n()); assert k == 8 or k == 9, k
        pg.clock.run_for(600000); m = len(n()); assert 8 <= m - k <= 11, 'einmal je Minute, nicht oefter und nicht gar nicht: %d' % (m - k); assert len(set(n())) == 1
        nonce = n()[0].split()[-1]; key = 'a' * 16; pg.evaluate(ADD, 'INIKEY1:%s:%s:' % (nonce, key))
        d = json.dumps(dict(t=9e15, next=False, gm=False, round=1, jrev=0, list=[dict(key='p1', id='', active=True, side='ally', value='9', label='A', src='', alt='', hurt=0, fx=[], count=1, nth=0)]))
        pg.evaluate(ADD, 'INILEISTE1:' + ''.join('%02x' % ord(c) for c in urllib.parse.quote(d)) + ':K' + key + ':'); pg.clock.run_for(1000); assert pg.locator('.card').count() == 1
        k = len(n()); pg.clock.run_for(300000); assert len(n()) == k, 'verbunden, keine Anmeldung mehr'
    pruefe('J4 Anmeldung nach langer Pause', anmelden)

    pg = seite(True); T = [1e15]; N = [0]; B = lambda n, **k: pg.get_by_role('button', name=n, **k)
    d = json.dumps(dict(t=1e15, next=True, gm=True, round=1, jrev=0, jpin=True, color='#1e90ff', list=[]))
    pg.evaluate(ADD, 'INILEISTE1:' + ''.join('%02x' % ord(c) for c in urllib.parse.quote(d)) + ':'); pg.clock.run_for(800)
    def J(o): N[0] += 1; pg.evaluate(ADD, 'INIJRN1:%d:1:1:%s:' % (N[0], urllib.parse.quote(json.dumps(o), safe=''))); pg.clock.run_for(200)
    alter = []       # Sekunden seit dem ersten Versuch, falls als Wiederholung gekennzeichnet
    def teile():     # abgeschickte Vorgaenge: Kennung und Inhalt
        out = {}; alter.clear()
        for x in pg.evaluate('sent.splice(0)'):
            m = re.match(r'!leiste j teil (\w+) (\d+) (\d+) (\S+)(?: w(\d+))?$', x)
            if m and m[5]: alter.append(int(m[5]))
            if m: out.setdefault(m[1], []).append(m[4])
        return [(k, json.loads(urllib.parse.unquote(''.join(v)))) for k, v in out.items()]

    def notiz(): pg.mouse.click(300, 560); pg.keyboard.press('j')
    # J5: Text
    def text():
        B('Kampagnen-Journal').click(); J(dict(all=1, set=[], loot=dict(coins=dict(gm=5), names=[], log=[], items=[]))); teile()
        pg.keyboard.press('Escape'); B('Journal schließen').click(); notiz(); jt = pg.get_by_placeholder('Kurz festhalten'); lang = 'Wirt ' * 700
        jt.fill(lang); jt.press('Enter'); a = teile(); assert len(a) == 1 and a[0][1]['x'] == lang.strip()
        pg.clock.run_for(10500); assert jt.is_visible() and jt.input_value() == lang.strip(), 'Entwurf bleibt'
        jt.press('Enter'); q = teile(); assert q == a, 'gleiche Kennung, gleicher Inhalt'
        jt2 = jt.is_visible(); assert not jt2; J(dict(ok=a[0][0])); assert pg.get_by_text('Notiz gespeichert').is_visible()
        # Danach ist derselbe Text eine neue Notiz, und ein geaenderter Entwurf ebenso
        notiz(); jt.fill(lang); jt.press('Enter'); c = teile(); assert c[0][0] != a[0][0]; pg.clock.run_for(10500); jt.fill('anders'); jt.press('Enter'); e = teile(); assert e[0][0] not in (a[0][0], c[0][0]); J(dict(ok=e[0][0]))
    pruefe('J5 Text', text)

    # J5: Beute
    def beute():
        if not B('Beute').is_visible(): B('Kampagnen-Journal').click(); pg.clock.run_for(300)
        J(dict(all=1, set=[], loot=dict(coins=dict(gm=5), names=[], log=[], items=[]))); B('Beute').click(); pg.clock.run_for(200); teile()
        g = pg.get_by_label('Gold eintragen'); g.fill('50'); B('Münzen in die Kasse').click(); a = teile(); assert g.input_value() == '50', 'bleibt bis zur Bestaetigung'; B('Münzen in die Kasse').click(); assert teile() == [], 'schon unterwegs'
        pg.clock.run_for(10500); assert g.input_value() == '50'; B('Münzen in die Kasse').click(); assert teile() == a; J(dict(ok=a[0][0])); assert g.input_value() == ''
        g.fill('50'); B('Münzen in die Kasse').click(); c = teile(); assert c[0][0] != a[0][0]; J(dict(no=c[0][0])); assert g.input_value() == '50'; g.fill('7'); B('Münzen in die Kasse').click(); e = teile(); g.fill('8'); J(dict(ok=e[0][0])); assert g.input_value() == '8', 'inzwischen Getipptes bleibt'
        n = pg.get_by_label('Gegenstand', exact=True); n.fill('Ring'); B('Hinzufügen', exact=True).click(); x = teile(); assert n.input_value() == 'Ring'; J(dict(ok=x[0][0])); assert n.input_value() == ''
    pruefe('J5 Beute', beute)

    # K6: Zwei gleiche Notizen vor der ersten Bestaetigung sind zwei Vorgaenge
    jt = pg.get_by_placeholder('Kurz festhalten'); offen = lambda: jt.is_visible()
    def tippe(t):
        if not offen(): notiz()
        jt.fill(t); jt.press('Enter')
    def leer():
        if B('Journal schließen').is_visible(): B('Journal schließen').click()
        if offen(): jt.press('Escape')
        teile()
    def gleiche():
        leer(); tippe('gleich'); a = teile(); tippe('gleich'); b2 = teile(); assert len(a) == len(b2) == 1 and a[0][0] != b2[0][0] and a[0][1]['x'] == b2[0][1]['x'] == 'gleich'
        J(dict(ok=b2[0][0])); J(dict(ok=a[0][0])); pg.clock.run_for(12000); assert not offen(), 'beide bestaetigt, nichts kommt zurueck'
        # Eine davon geht verloren: ihr Text kommt wieder
        tippe('gleich'); a = teile(); tippe('gleich'); b2 = teile(); J(dict(ok=a[0][0])); pg.clock.run_for(10500); assert offen() and jt.input_value() == 'gleich'; jt.press('Enter'); q = teile(); assert q == b2 and alter and 10 <= alter[0] <= 13, alter; J(dict(ok=q[0][0])); assert not offen()
    pruefe('K6 gleiche Notizen', gleiche)
    def spaet():
        leer(); tippe('eins'); a = teile(); pg.clock.run_for(10500); assert jt.input_value() == 'eins'; J(dict(ok=a[0][0])); assert not offen(), 'spaete Bestaetigung schliesst den Entwurf'
        tippe('eins'); a = teile(); pg.clock.run_for(10500); jt.fill('eins und mehr'); J(dict(ok=a[0][0])); assert offen() and jt.input_value() == 'eins und mehr', 'Weitergeschriebenes bleibt'
        jt.fill('zwei'); jt.press('Enter'); teile(); tippe('drei'); teile(); jt2 = 'halb'; notiz(); jt.fill(jt2); pg.clock.run_for(10500); v = []
        while offen() and len(v) < 5: v.append(jt.input_value()); jt.press('Enter'); [J(dict(ok=x[0])) for x in teile()]
        assert all(x in ' '.join(v) for x in ('zwei', 'drei', 'halb')), v
    pruefe('K6 spaete Bestaetigung', spaet)
    # L1 bis L3: Nicht bestaetigte Schnellnotizen bleiben getrennt, mit eigener Kennung und eigener Sichtbarkeit
    alle = pg.locator('.jot').get_by_label('Für die Spieler sichtbar')
    def neu(t, offen_fuer_alle=False):
        if not offen(): notiz()
        jt.fill(t); alle.set_checked(offen_fuer_alle)
    def ab(): jt.press('Enter'); q = teile(); assert len(q) == 1, q; return q[0]
    def geheim():
        leer(); jt.evaluate('e=>{e.value="";e.dispatchEvent(new Event("input",{bubbles:true}))}')
        # Geheim verschickt, waehrenddessen eine oeffentliche begonnen
        neu('SL GEHEIM'); a = ab(); assert a[1]['k'] == 'sl'; neu('oeffentlich', True); pg.clock.run_for(10500)
        assert offen() and jt.input_value() == 'oeffentlich' and alle.is_checked(), jt.input_value()
        c = ab(); assert c[1]['k'] == 'gr' and c[1]['x'] == 'oeffentlich', c
        assert offen() and jt.input_value() == 'SL GEHEIM' and not alle.is_checked(), 'danach kommt die geheime wieder, geheim'
        q = ab(); assert q == a and alter, 'gleiche Kennung, gleiche Sichtbarkeit'; J(dict(ok=c[0])); J(dict(ok=q[0])); assert not offen()
        # Andersherum, und mit Schliessen dazwischen: Die Sichtbarkeit bleibt die der Notiz
        neu('fuer alle', True); a = ab(); neu('nur SL'); pg.clock.run_for(10500); assert jt.input_value() == 'nur SL' and not alle.is_checked()
        c = ab(); assert c[1]['k'] == 'sl' and c[1]['x'] == 'nur SL'; assert jt.input_value() == 'fuer alle' and alle.is_checked(); jt.press('Escape'); notiz(); assert alle.is_checked()
        q = ab(); assert q == a; J(dict(ok=c[0])); J(dict(ok=q[0])); assert not offen()
        # Leeres Feld mit gesetztem Haken: Die geheime Notiz bringt ihre eigene Einstellung mit
        neu('SL GEHEIM'); a = ab(); neu('', True); pg.clock.run_for(10500); assert jt.input_value() == 'SL GEHEIM' and not alle.is_checked(); q = ab(); assert q == a; J(dict(ok=q[0]))
        # Weggeklickter oeffentlicher Entwurf: beim Wiederauftauchen nicht oeffentlich
        neu('SL GEHEIM'); a = ab(); neu('halb', True); jt.press('Escape'); pg.clock.run_for(10500); assert offen() and jt.input_value() == 'halb' and not alle.is_checked(); J(dict(ok=a[0])); assert offen() and jt.input_value() == 'halb'
        # Wer eine zurueckgeholte Notiz auf geheim stellt, bekommt den Haken beim Oeffnen nicht zurueck
        jt.fill('offen'); alle.set_checked(True); a = ab(); pg.clock.run_for(10500); alle.set_checked(False); jt.press('Escape'); notiz(); assert not alle.is_checked(); c = ab(); assert c[1]['k'] == 'sl' and c[0] != a[0]; J(dict(ok=c[0])); J(dict(ok=a[0])); assert not offen()
        # Ueberschreibt die SL eine zurueckgekommene oeffentliche Notiz, ist der neue Text nicht von selbst oeffentlich
        neu('fuer alle', True); a = ab(); pg.clock.run_for(10500); assert alle.is_checked(); jt.focus(); pg.keyboard.press('Control+a'); pg.keyboard.type('Verrat'); assert not alle.is_checked(); c = ab(); assert c[1]['k'] == 'sl' and c[1]['x'] == 'Verrat'; J(dict(ok=c[0])); J(dict(ok=a[0])); assert not offen()
    pruefe('L1 geheime Notiz bleibt geheim', geheim)
    def fremd():
        leer(); neu('gleich'); a = ab(); pg.clock.run_for(10500); jt.press('Escape'); notiz(); jt.fill('gleich'); alle.set_checked(True); J(dict(ok=a[0]))
        assert offen() and jt.input_value() == 'gleich' and alle.is_checked(), 'die Bestaetigung gehoert zu einer anderen Notiz'
        c = ab(); assert c[0] != a[0] and c[1]['k'] == 'gr'; J(dict(ok=c[0]))
        # Neu begonnen: Feld geleert und denselben Text noch einmal geschrieben
        neu('gleich'); a = ab(); pg.clock.run_for(10500); jt.fill(''); jt.fill('gleich'); J(dict(ok=a[0])); assert offen() and jt.input_value() == 'gleich'; c = ab(); assert c[0] != a[0]; J(dict(ok=c[0]))
        # Fremder Entwurf, der mit demselben Text beginnt
        neu('gleich'); a = ab(); neu('gleich\n\nund mehr'); pg.clock.run_for(10500); J(dict(ok=a[0])); assert jt.input_value() == 'gleich\n\nund mehr'; c = ab(); J(dict(ok=c[0])); assert not offen(), 'bestaetigte Notiz kommt nicht wieder'
    pruefe('L2 spaete Bestaetigung laesst fremde Entwuerfe stehen', fremd)
    def getrennt():
        leer(); neu('eins'); a = ab(); neu('zwei'); c = ab(); neu('drei'); e = ab(); pg.clock.run_for(10500)
        assert jt.input_value() == 'eins' and pg.get_by_text('Noch 2 Notizen ohne Bestätigung').is_visible(); pg.screenshot(path='tests/out/notizen.png')
        J(dict(ok=c[0])); assert pg.get_by_text('Noch eine Notiz ohne Bestätigung').is_visible() and jt.input_value() == 'eins'
        q = ab(); assert q == a and alter; assert jt.input_value() == 'drei'; pg.clock.run_for(10500); assert jt.input_value() == 'drei', 'noch einmal verloren, bleibt getrennt'
        q2 = ab(); assert q2 == e; assert jt.input_value() == 'eins'; J(dict(ok=q2[0])); J(dict(ok=a[0])); assert not offen()
        pg.clock.run_for(12000); assert not offen() and teile() == []
        # Mit Markierung: Die Stelle bleibt, sonst waere es ein neuer Vorgang
        pin = pg.locator('.jot').get_by_label('Markierung setzen'); neu('Hoehle'); pin.set_checked(True); jt.press('Enter')
        if pg.evaluate("document.documentElement.classList.contains('inileiste-place')"): pg.mouse.click(300, 300)
        a = teile()[0]; assert a[1].get('pin'), a; pg.clock.run_for(10500); assert pin.is_checked(); q = ab(); assert q == a; J(dict(ok=q[0])); assert not offen()
    pruefe('L3 mehrere Notizen bleiben einzeln', getrennt)
    # Editor im Journal
    def editor():
        leer(); B('Kampagnen-Journal').click(); J(dict(all=1, set=[], loot=dict(coins={}, names=[], log=[], items=[]))); W = pg.locator('.win:not(.cfg)'); W.get_by_role('button', name='Spieler', exact=True).click(); W.get_by_role('button', name='Neuer Eintrag').click(); T2 = W.get_by_label('Text', exact=True)
        T2.fill('lang'); teile(); W.get_by_role('button', name='Speichern').click(); a = teile(); pg.clock.run_for(10500); W.get_by_role('button', name='Speichern').click(); assert teile() == a; pg.clock.run_for(10500); T2.fill('lang und mehr'); J(dict(ok=a[0][0])); assert T2.input_value() == 'lang und mehr'
        W.get_by_role('button', name='Speichern').click(); c = teile(); assert c[0][0] != a[0][0]; J(dict(ok=c[0][0])); assert T2.count() == 0
    pruefe('K6 Editor', editor)
    # K1: nicht mehr feststellbar. Erst der naechste Klick ist ein neuer Vorgang.
    def unklar():
        leer(); tippe('alt'); a = teile(); pg.clock.run_for(10500); pg.clock.fast_forward(3 * 3600000); pg.clock.run_for(100); assert jt.input_value() == 'alt'; jt.press('Enter'); q = teile(); assert q == a and alter[0] >= 10800, alter
        J(dict(no=a[0][0], old=1)); assert offen() and jt.input_value() == 'alt'; assert pg.get_by_text('nicht mehr feststellen').is_visible(); jt.press('Enter'); c = teile(); assert c[0][0] != a[0][0] and not alter; J(dict(ok=c[0][0], alt=1)); assert pg.get_by_text('War schon gespeichert').is_visible() and not offen()
    pruefe('K1 nicht mehr feststellbar', unklar)
    assert not er, er
    if fehler: raise SystemExit('nicht bestanden: ' + ', '.join(fehler))
    print('speichern ok')
