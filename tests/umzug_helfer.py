# Umzug-Helfer im Browser: einfuegen, Luecken nennen, speichern, wieder oeffnen. Braucht tests/out/umzug-konsole.txt aus umzug.test.js
import os, re, subprocess
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from playwright.sync_api import sync_playwright
K = open('tests/out/umzug-konsole.txt', encoding='utf8').read(); Z = [x for x in K.split('\n') if 'UMZUG1' in x]
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME') or None, args=['--no-sandbox']); pg = b.new_page(viewport={'width': 900, 'height': 900}); er = []; netz = []
    pg.set_default_timeout(5000); pg.on('pageerror', lambda e: er.append(str(e))); pg.on('request', lambda r: netz.append(r.url) if not r.url.startswith(('file:', 'blob:')) else None)
    pg.goto('file://' + os.path.abspath('werkzeuge/Umzug-Helfer.html')); st = pg.locator('#stand'); js = pg.locator('#js')
    def ein(t): pg.locator('#feld').fill(t); pg.get_by_role('button', name='Übernehmen').click(); return st.inner_text()
    assert 'kein vollständiges' in ein('irgendwas'); assert '!umzug sichern 2-2' in ein('\n'.join(Z[:1] + Z[2:])) and js.is_disabled()
    x = Z[1]; i = x.index(':ENDE') - 20; assert 'beschädigt' in ein(x[:i] + ('B' if x[i] != 'B' else 'C') + x[i + 1:]) and js.is_disabled()
    t = ein(x); assert 'vollständig und geprüft' in t and '2 Journal-Einträge (1 nur SL)' in t and '17 gm' in t, t; assert 'GEHEIM' not in t; pg.screenshot(path='tests/out/helfer.png')
    with pg.expect_download() as d: pg.locator('#txt').click()
    d.value.save_as('tests/out/sicherung.txt'); assert re.match(r'Sicherung-\w+\.txt$', d.value.suggested_filename)
    with pg.expect_download() as d: js.click()
    d.value.save_as('tests/out/einspielen.js'); subprocess.run(['node', '--check', 'tests/out/einspielen.js'], check=True)
    pg.reload(); assert js.is_disabled(); pg.locator('#datei').set_input_files('tests/out/sicherung.txt'); pg.wait_for_function("document.querySelector('#stand').className === 'gut'")
    assert 'vollständig' in ein(K)   # ganze Konsole samt fremder Zeilen
    # Das gespeicherte Skript traegt genau diese Daten
    out = subprocess.run(['node', '-e', '''const D=require("./werkzeuge/Datenumzug.js")'''], capture_output=True); assert out.returncode == 0, out.stderr
    s = open('tests/out/einspielen.js', encoding='utf8').read(); m = re.search(r"const DATEN = ('.*?');", s, re.S); daten = ''.join(re.findall(r"'([^']*)'", m[1])); assert daten.split('.')[1] == ''.join(z.split(':')[5] for z in Z)
    assert not er, er; assert not netz, netz; print('helfer ok')
