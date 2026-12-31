"""Holt alle Icons aus dem Browser-Skript und legt sie sortiert als SVG und PNG ab.
Aufruf im Hauptordner: python3 medien/icons/export.py   (braucht playwright, siehe tests/requirements.txt)"""
import os, re, shutil
from playwright.sync_api import sync_playwright
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
Z = 'medien/icons'
S = open('src/InterfaceUpdate-Overlay.user.js', encoding='utf-8').read()
teil = lambda a, b: S[S.index(a):S.index(b, S.index(a))]
SETS = {'k': 'A_Klar', 'a': 'B_Abenteuer', 'j': 'C_Juwel', 'd': 'D_Arkan', 'e': 'E_Siegel', 'f': 'F_Pergament'}
GRUPPEN = {'werkzeuge': '1_Werkzeuge', 'ebenen': '2_Ebenen', 'seitenleiste': '3_Seitenleiste', 'ansicht': '4_Ansicht'}
LINIE = 'fill:none;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round;'
STIL = {'k': LINIE + 'stroke:#e8edf0', 'a': 'fill:#fff', 'd': LINIE + 'stroke:#8fe3ff;filter:drop-shadow(0 0 3px #27a8ff)'}
sauber = lambda t: re.sub(r'[^A-Za-z0-9-]+', '_', t.translate(str.maketrans({'ä': 'ae', 'ö': 'oe', 'ü': 'ue', 'Ä': 'Ae', 'Ö': 'Oe', 'Ü': 'Ue', 'ß': 'ss'}))).strip('_')
JS = '() => {' + teil('const POTIONS = [', '  const newPop = ') + teil('const UI_ICONS = {', '  const PREF = {') + r'''
  const aus = [];
  Object.keys(UI_ICONS).forEach((g) => Object.keys(UI_ICONS[g]).forEach((id) => [...'kajdef'].forEach((s, i) => aus.push([g, s, UI_ICONS[g][id][0], UI_ICONS[g][id][i + 1]]))));
  const traenke = POTIONS.map(([, name, , color, fill], i) => [name, flask(color, fill, i).outerHTML]);
  return { aus, traenke };
}'''
if __name__ == '__main__':
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=os.environ.get('CHROME') or None, args=['--no-sandbox'])
        pg = b.new_page(viewport={'width': 256, 'height': 256})
        daten = pg.evaluate(JS)
        def ab(ordner, name, svg):
            for art in ('SVG', 'PNG'): os.makedirs(f'{Z}/{ordner[0]}/{art}/{ordner[1]}'.rstrip('/'), exist_ok=True)
            o = lambda art: f'{Z}/{ordner[0]}/{art}/{ordner[1]}'.rstrip('/') + f'/{sauber(name)}.{art.lower()}'
            open(o('SVG'), 'w', encoding='utf-8').write(svg + '\n')
            pg.set_content(f'<style>body{{margin:0}}svg{{width:256px;height:256px;display:block}}</style>{svg}')
            pg.screenshot(path=o('PNG'), omit_background=True)
        for d in [*SETS.values(), 'Leiste']: shutil.rmtree(f'{Z}/{d}', ignore_errors=True)
        for g, s, name, inhalt in daten['aus']:
            stil = f' style="{STIL[s]}"' if s in STIL else ''
            ab((SETS[s], GRUPPEN[g]), name, f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"{stil}>{inhalt}</svg>')
        for name, svg in daten['traenke']:
            ab(('Leiste', ''), name, svg if 'xmlns' in svg else svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"', 1))
        ping = re.search(r"pingBtn\.innerHTML = '(<svg.*?</svg>)'", S).group(1)
        ab(('Leiste', ''), 'Ping', ping.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"', 1))
        b.close()
    print(len(daten['aus']) + len(daten['traenke']) + 1, 'Icons abgelegt')
