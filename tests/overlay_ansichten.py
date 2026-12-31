import os
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
os.makedirs('tests/out', exist_ok=True)
from playwright.sync_api import sync_playwright
from bruecke import verbinden
T=['Select','Pan','Draw','Text','Measure','Dice','Turn Order','Place Pin','Hide/Reveal Mask','Lighting','Dynamic Lighting','Effects']
tb=''.join(f'<div class="toolbar-button-outer" data-n="{t}"><div class="icon-slot"><span>i</span></div><span class="label">{t}</span></div>' for t in T)
lay=''.join(f'<div class="toolbar-button-outer" data-l="{l}"><div class="icon-slot"><span>i</span></div><span class="label">{t}</span></div>' for t,l in [('Tokens','objects'),('GM','gmlayer'),('Map','map'),('Foreground','foreground')])
tabs=''.join(f'<li><a class="ui-tabs-anchor" href="#{i}" title="{n}">{n}</a></li>' for i,n in [('textchat','Chat'),('imagedialog','Art'),('journal','Journal'),('compendium','Compendium'),('jukebox','Jukebox'),('deckstables','Collection'),('mysettings','Settings')])
H=f'''<html><body style="margin:0;font:14px Arial;color:#eee"><canvas id="babylonCanvas" style="position:fixed;inset:0;width:100vw;height:100vh"></canvas>
<div id="master-toolbar" style="position:fixed;left:0;top:60px;width:52px;background:#333;font-size:9px"><div class="master-toolbar-outer">{tb}<hr>{lay}</div><div id="vm-draw-options" style="position:absolute;left:60px;top:0;width:90px;background:#555">Draw Optionen</div></div>
<div id="vm_zoom_buttons" style="position:fixed;right:350px;top:60px"><button aria-label="Zoom In">+</button><button aria-label="Zoom Out">-</button></div>
<div id="playerzone" style="position:fixed;left:70px;bottom:0;background:#444;padding:20px">Spieler Pia</div><div id="page-toolbar" style="position:fixed;left:60px;right:340px;top:-90px;height:90px;background:#555"><div class="handle showtip" style="position:absolute;bottom:-24px;right:40px">Seiten</div></div>
<div class="ui-dialog initiativedialog" style="position:fixed;left:900px;top:300px;background:#222;width:140px"><div class="ui-dialog-titlebar"><span class="ui-dialog-title">Turn Order</span></div>x</div>
<div class="ui-dialog hand" style="position:fixed;left:520px;top:320px;background:#fff;color:#222;width:260px;height:150px"><div class="ui-dialog-titlebar"><span class="ui-dialog-title">Handout: Brief</span></div><p>Text des Handouts</p></div>
<div id="rightsidebar" style="position:fixed;right:0;top:0;width:340px;height:100%;background:#302338"><div id="sidebarcontrol" style="position:absolute;left:-30px">[]</div><ul class="tabmenu ui-tabs-nav">{tabs}</ul>
<div id="textchat"><div class="content"><div class="message general"><b>Pia:</b> Wir gehen nach Norden.</div></div></div><div id="textchat-input"><textarea>Entwurf</textarea><button>Senden</button></div></div>
<script>window.sent=[];window.hits=[];window.is_gm=true;window.currentEditingLayer='objects';const q=(s,f)=>document.querySelectorAll(s).forEach(f);q('#textchat-input button',b=>b.onclick=()=>sent.push(document.querySelector('textarea').value));
q('[data-n]',e=>e.onclick=()=>hits.push(e.dataset.n));q('[data-l]',e=>e.onclick=()=>{{hits.push(e.dataset.l);currentEditingLayer=e.dataset.l}});q('#vm_zoom_buttons button',b=>b.onclick=()=>hits.push(b.getAttribute('aria-label')));q('.handle',b=>b.onclick=()=>{{hits.push('seiten');const p=document.getElementById('page-toolbar');p.style.top=p.style.top==='0px'?'-90px':'0px'}});
q('#sidebarcontrol',b=>b.onclick=()=>{{const r=document.getElementById('rightsidebar');const c=document.body.classList.toggle('sidebarhidden');r.style.right=c?'-340px':'0'}});
const act=h=>q('.tabmenu li',l=>l.classList.toggle('ui-tabs-active',l.firstChild.getAttribute('href')===h));q('.tabmenu a',a=>a.onclick=e=>{{e.preventDefault();act(a.getAttribute('href'));hits.push(a.title)}});act('#textchat');
document.addEventListener('keydown',e=>{{if(e.ctrlKey||e.keyCode===36)hits.push('Taste '+e.keyCode);if(e.ctrlKey&&e.keyCode===77)currentEditingLayer='map'}});
const c=document.getElementById('babylonCanvas');c.addEventListener('wheel',e=>hits.push('Rad '+e.deltaY+e.altKey));c.width=1400;c.height=800;const g=c.getContext('2d');g.fillStyle='#6f7a58';g.fillRect(0,0,1400,800);g.strokeStyle='#0003';for(let i=0;i<1400;i+=50){{g.strokeRect(i,-1,50,900);g.strokeRect(-1,i,1500,50)}}</script></body></html>'''
hexm='''l=>"INILEISTE1:"+encodeURIComponent(JSON.stringify(l)).split("").map(c=>c.charCodeAt(0).toString(16)).join("")+":"'''
add='t=>{const d=document.createElement("div");d.className="message whisper";d.innerHTML=sign(t);document.querySelector("#textchat .content").append(d)}'
svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 9"><rect width="9" height="9" fill="#8ab"/><circle cx="4.5" cy="4" r="2" fill="#edc"/><path d="M1 9a3.5 3 0 0 1 7 0" fill="#654"/></svg>'
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=__import__('os').environ.get('CHROME') or None,args=['--no-sandbox']);pg=b.new_page(viewport={'width':1400,'height':800});er=[];pg.on('pageerror',lambda e:er.append(str(e)))
    verbinden(pg)
    pg.route('**/*',lambda r:r.fulfill(body=svg,content_type='image/svg+xml') if 'd20.io' in r.request.url else r.fulfill(body=H,content_type='text/html'))
    def load():
        pg.goto('https://app.roll20.net/editor/');pg.add_script_tag(path='src/InterfaceUpdate-Overlay.user.js');pg.wait_for_timeout(3300)
    load();L=[dict(key=k,id='-'+k,active=k=='b',side=s,value=v,label=k,src='https://files.d20.io/images/%s/a/med.png'%k,alt='',hurt=0,fx=[],count=1,nth=0,who=None) for k,s,v in [('a','ally','18'),('b','ally','15'),('c','foe','12'),('d','foe','7')]]
    m=dict(t=9e14,next=True,gm=True,round=2,list=L,jrev=0,color='#1e90ff',acts=dict(i='-b',n='Haku',u='a',on=True),cal=dict(t='12. Mirtul',y=1491,d=12,m=4,i='🌤️',x='klar',c=14,w='kaum Wind',reg='Norden'))
    conn=lambda t:(pg.evaluate(add,pg.evaluate(hexm,{**m,'t':t})),pg.wait_for_timeout(600));conn(9e14)
    vis=lambda s:pg.evaluate("s=>{const e=document.querySelector(s);const c=getComputedStyle(e);const r=e.getBoundingClientRect();return c.visibility!=='hidden'&&c.display!=='none'&&r.width>0&&r.left<innerWidth}",s)
    hits=lambda:pg.evaluate('hits.splice(0)');B=lambda n,**k:pg.get_by_role('button',name=n,**k);D=pg.locator('#iu-ansicht');X=lambda n:D.get_by_role('button',name=n,exact=True)
    leiste=lambda:pg.locator('#inileiste-overlay').is_visible() if False else pg.evaluate("getComputedStyle(document.querySelector('#inileiste-overlay')).display!=='none'")
    assert vis('#master-toolbar') and vis('#rightsidebar') and leiste();pg.wait_for_timeout(4000);pg.screenshot(path='tests/out/a0.png')
    O=lambda:None if pg.locator('select[aria-label="Ansicht"]').is_visible() else B('Meine Leiste').click();S=lambda v:(O(),pg.locator('select[aria-label="Ansicht"]').select_option(v),pg.wait_for_timeout(900))
    S('leiste');assert leiste() and not vis('#master-toolbar') and not vis('#rightsidebar') and not vis('#playerzone') and not vis('.initiativedialog') and vis('.hand');assert pg.locator('#inileiste-overlay').evaluate('e=>e.getBoundingClientRect().width')==1400;B('Meine Leiste').click();pg.wait_for_timeout(100);pg.screenshot(path='tests/out/a1.png')
    n=pg.evaluate('sent.length');B('Nächster').first.click() if B('Nächster').count() else None;B('Zug zurück').click();assert pg.evaluate('sent.length')>n
    pg.keyboard.press('F8');pg.wait_for_timeout(900);assert vis('#master-toolbar') and vis('#rightsidebar') and leiste()
    pg.keyboard.press('F8');pg.wait_for_timeout(900);assert not vis('#rightsidebar');pg.keyboard.press('F8');pg.wait_for_timeout(900)
    S('karte');assert not leiste() and not vis('#rightsidebar') and not vis('#master-toolbar') and not D.is_visible();pg.wait_for_timeout(5500);pg.screenshot(path='tests/out/a2.png')
    load();conn(9.1e14);assert not leiste() and not vis('#rightsidebar'),'bleibt nach Neuladen';pg.keyboard.press('F8');pg.wait_for_timeout(900);assert leiste() and vis('#rightsidebar')
    S('ohne');assert not leiste() and vis('#master-toolbar') and vis('#rightsidebar');pg.keyboard.press('F8');pg.wait_for_timeout(700)
    # Neu
    S('neu');B('Meine Leiste').click();hits();assert leiste() and vis('#rightsidebar') and not vis('#master-toolbar') and vis('#vm-draw-options') and not vis('.tabmenu') and not vis('#playerzone') and not vis('.handle')
    for n,w in [('Auswahl','Select'),('Verschieben','Pan'),('Zeichnen','Draw'),('Text','Text'),('Messen','Measure'),('Würfel','Dice'),('Zugreihenfolge','Turn Order'),('Markierung','Place Pin'),('Aufdecken','Hide/Reveal Mask'),('Licht und Wände','Lighting'),('Effekte','Effects')]:
        X(n).click();h=hits();assert h==[w],(n,h)
    X('Messen').click();assert X('Messen').get_attribute('aria-pressed')=='true';hits()
    for n,w in [('SL-Ebene','gmlayer'),('Karte','map'),('Vordergrund','foreground'),('Token','objects')]:
        X(n).click();pg.wait_for_timeout(420);h=hits();assert h==[w],(n,h);assert X(n).get_attribute('aria-pressed')=='true'
    assert not vis('#master-toolbar');X('Lichtebene').click();pg.wait_for_timeout(700);assert vis('#master-toolbar'),'Ausweg';pg.wait_for_timeout(300);hits();X('Original-Werkzeuge').click();assert not vis('#master-toolbar')
    pg.evaluate("document.querySelector('[data-l=map]').remove()");X('Karte').click();pg.wait_for_timeout(500);assert hits()==['Taste 77'] and pg.evaluate('currentEditingLayer')=='map' and not vis('#master-toolbar')
    X('Vergrößern').click();X('Verkleinern').click();X('Karte zentrieren').click();assert hits()==['Zoom In','Zoom Out','Taste 36'];pg.evaluate("document.querySelector('#vm_zoom_buttons').innerHTML=''");X('Vergrößern').click();assert hits()==['Rad -120true']
    X('Seiten').click();assert hits()==['seiten'] and pg.evaluate("document.querySelector('#page-toolbar').style.top")=='0px';X('Seiten').click();X('Spieler').click();assert vis('#playerzone');X('Spieler').click();assert not vis('#playerzone');hits()
    X('Journal').click();pg.wait_for_timeout(200);assert hits()==['Journal'] and X('Journal').get_attribute('aria-pressed')=='true';pg.evaluate(add,'Neue Nachricht');pg.wait_for_timeout(100);assert 'new' in X('Chat').get_attribute('class');pg.evaluate(add,'INILEISTE1:00:')
    X('Journal').click();pg.wait_for_timeout(900);assert pg.evaluate("document.body.classList.contains('sidebarhidden')");pg.wait_for_timeout(5500);X('Zeichnen').hover();pg.wait_for_timeout(100);pg.screenshot(path='tests/out/a3.png')
    X('Chat').click();pg.wait_for_timeout(900);assert vis('#rightsidebar') and 'new' not in (X('Chat').get_attribute('class') or '');X('Ansicht wechseln').click();pg.wait_for_timeout(100);pg.screenshot(path='tests/out/a4.png');X('Ansicht wechseln').click()
    # Beschriftungen
    TT=lambda:pg.evaluate("(()=>{const t=document.querySelector('#iu-tipp');const r=t.getBoundingClientRect();return t.style.display==='none'?null:[t.textContent,r.left>=0&&r.top>=0&&r.right<=innerWidth&&r.bottom<=innerHeight]})()")
    pg.mouse.move(600,500);assert TT() is None;lab=[]
    for box in ('.tools','.layers','.tabs','.look'):
        for q in D.locator(box+' button').all():
            q.hover();t=TT();assert t and t[1] and t[0]==q.get_attribute('aria-label'),t;lab.append(t[0])
    print(lab);bl=[]
    for q in pg.locator('#inileiste-overlay .bar > button, #inileiste-overlay .acts4 button').all():
        if q.is_visible(): q.hover();t=TT();assert t and t[1],q.get_attribute('class');bl.append(t[0])
    print(bl);B('Heiltr').first.hover();pg.screenshot(path='tests/out/a8.png');pg.mouse.move(600,500);assert TT() is None;X('Messen').hover();assert TT();pg.mouse.down();assert TT() is None;pg.mouse.up();pg.mouse.move(600,500);hits()
    # Schalter
    E=pg.locator('#iu-schalter button');lab=lambda:E.get_attribute('aria-label');assert D.is_visible() and lab()=='Interface ausblenden';pg.mouse.move(700,600);pg.wait_for_timeout(200);pg.screenshot(path='tests/out/b1.png');E.click();pg.wait_for_timeout(900);assert not D.is_visible() and not leiste() and vis('#master-toolbar') and vis('#rightsidebar') and lab()=='Interface einblenden' and 'on' in E.get_attribute('class');pg.mouse.move(700,600);pg.wait_for_timeout(200);pg.screenshot(path='tests/out/b2.png')
    E.click();pg.wait_for_timeout(900);assert D.is_visible() and leiste() and not vis('#master-toolbar')
    for v in ('leiste','roll20'):
        S(v);E.click();pg.wait_for_timeout(800);assert not leiste() and vis('#master-toolbar') and vis('#rightsidebar');E.click();pg.wait_for_timeout(800);assert leiste() and vis('#master-toolbar')==(v=='roll20')
    S('neu');S('karte');assert E.is_visible() and not leiste();E.click();pg.wait_for_timeout(900);assert D.is_visible()
    x=E.bounding_box();pg.mouse.move(x['x']+18,x['y']+18);pg.mouse.down();pg.mouse.move(400,300,steps=5);pg.mouse.up();pg.wait_for_timeout(100);y=E.bounding_box();assert abs(y['x']-382)<2 and D.is_visible(),y;assert '"eyeX":382' in pg.evaluate("localStorage.getItem('inileiste-einstellungen')")
    pg.keyboard.press('F8');pg.wait_for_timeout(800);assert vis('#master-toolbar') and leiste();pg.keyboard.press('F8');pg.wait_for_timeout(800);assert D.is_visible();hits()
    # Bild: Hauptadresse kaputt, andere Groesse geht
    pg.route('**/images/kaputt/**',lambda r:r.fulfill(body=svg,content_type='image/svg+xml') if '/thumb.' in r.request.url else r.abort());pg.evaluate(add,pg.evaluate(hexm,{**m,'t':9.2e14,'list':[{**L[0],'key':'zz','src':'https://files.d20.io/images/kaputt/a/med.png?1'}]+L[1:]}));pg.wait_for_timeout(1200);assert pg.locator('#inileiste-overlay .pic img[src*="kaputt/a/thumb"]').count()==1,'Ersatzbild';pg.evaluate(add,pg.evaluate(hexm,{**m,'t':9.21e14}));pg.wait_for_timeout(500)
    # Zuruecksetzen
    O();pg.locator('select[aria-label="Werkzeuge"]').select_option('j');B('Mein Interface zurücksetzen').click();pg.wait_for_timeout(100);assert D.is_visible();B('Wirklich zurücksetzen').click();pg.wait_for_timeout(900);assert not D.is_visible() and vis('#master-toolbar');assert '"view":"roll20"' in pg.evaluate("localStorage.getItem('inileiste-einstellungen')") and '"iconW":"a"' in pg.evaluate("localStorage.getItem('inileiste-einstellungen')")
    pg.screenshot(path='tests/out/a10.png');B('Mod-Einstellungen zurücksetzen').click();B('Wirklich zurücksetzen').click();assert pg.evaluate('sent').pop()=='!leiste standard ja'
    S('karte');assert not leiste();pg.keyboard.press('Shift+F8');pg.wait_for_timeout(100);assert not leiste();pg.keyboard.press('Shift+F8');pg.wait_for_timeout(900);assert leiste() and vis('#master-toolbar') and vis('#rightsidebar');S('neu');X('Messen').click();pg.wait_for_timeout(100);hits()
    # Mod-Einstellungen
    import json,urllib.parse
    from subprocess import check_output
    O();n0=pg.evaluate('sent.length');B('Einstellungen der Mod mit').click();assert pg.evaluate('sent').pop()=='!leiste cfg';assert pg.get_by_text('werden geladen').is_visible()
    cfg=json.loads(check_output(['node','-e',"const s=require('fs').readFileSync('src/InterfaceUpdate.js','utf8');const t=eval(s.slice(s.indexOf('const SETTINGS = ')+17,s.indexOf('  const settingText')).trim().replace(/;$/,''));const v={scale:1.6,layer:'foreground',source:'token',turnTime:0,hpBar:3,markerSize:1.5,follow:false,camera:false,spin:false};console.log(JSON.stringify(t.map(x=>({g:x[0],k:x[1],n:x[2],x:x[3],o:x[4],v:x[1] in v?v[x[1]]:true}))))"]))
    TL=(lambda t:[t[i:i+6000] for i in range(0,len(t),6000)])(urllib.parse.quote(json.dumps(dict(cfg=cfg)),safe=''));J=lambda no:([pg.evaluate(add,'INIJRN1:%d:%d:%d:%s:'%(no,i+1,len(TL),t)) for i,t in enumerate(TL)],pg.wait_for_timeout(150));J(901)
    C=pg.locator('.cfg');assert C.locator('.entry').count()==len(cfg)==18;pg.screenshot(path='tests/out/a9.png');last=lambda:pg.evaluate('sent').pop()
    C.get_by_role('button',name='Besiegte überspringen').click();assert last()=='!leiste stelle skip aus cfg';C.get_by_label('Balken mit den TP').select_option('1');assert last()=='!leiste stelle hpBar 1 cfg'
    q=C.get_by_label('Zug-Timer');q.fill('90');q.press('Enter');assert last()=='!leiste stelle turnTime 90 cfg';q=C.get_by_label('Größe des Markers');q.fill('99');q.press('Enter');assert last()=='!leiste stelle turnTime 90 cfg' and q.input_value()=='1.5'
    pg.evaluate("document.querySelector('#inileiste-overlay').shadowRoot.querySelector('.cfg .list').scrollTop=400");J(902);assert pg.evaluate("document.querySelector('#inileiste-overlay').shadowRoot.querySelector('.cfg .list').scrollTop")==400
    B('Kampagnen-Journal').click();assert not C.is_visible();B('Kampagnen-Journal').click();hits()
    # Icons waehlen
    B('Meine Leiste').click();pg.wait_for_timeout(100);pg.locator('select[aria-label="Werkzeuge"]').select_option('j');pg.locator('select[aria-label="Seitenleiste"]').select_option('k');pg.locator('select[aria-label="Ebenen"]').select_option('j');assert X('Auswahl').locator('svg').get_attribute('class')=='set-j';pg.screenshot(path='tests/out/a5.png');B('Meine Leiste').click()
    O()
    for g in ('Werkzeuge','Ebenen','Seitenleiste','Zoom und Ansicht'):
        q=pg.locator(f'select[aria-label="{g}"]');assert q.locator('option').count()==6
    for g,v in (('Werkzeuge','e'),('Ebenen','d'),('Seitenleiste','f'),('Zoom und Ansicht','d')):pg.locator(f'select[aria-label="{g}"]').select_option(v)
    B('Meine Leiste').click();pg.wait_for_timeout(100);assert X('Auswahl').bounding_box()['width']==38;pg.screenshot(path='tests/out/a7.png')
    # Spieler
    pg.evaluate('is_gm=false');conn2=pg.evaluate(add,pg.evaluate(hexm,{**m,'gm':False,'t':9.3e14}));pg.wait_for_timeout(900);assert X('Aufdecken').count()==0 and not X('Token').is_visible() and X('Seiten').count()==0 and X('Messen').is_visible()
    pg.set_viewport_size({'width':1000,'height':600});pg.wait_for_timeout(1100);pg.screenshot(path='tests/out/a6.png')
    pg.locator('#textchat-input textarea').click();pg.keyboard.press('F8');pg.wait_for_timeout(900);assert vis('#master-toolbar') and not D.is_visible();assert not er,er;print('ansicht ok')
