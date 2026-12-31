import os, sys
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
os.makedirs('tests/out', exist_ok=True)
from playwright.sync_api import sync_playwright
SKRIPT = sys.argv[1] if len(sys.argv) > 1 else 'src/InterfaceUpdate-Overlay.user.js'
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
add='t=>{const d=document.createElement("div");d.className="message whisper";d.innerHTML=t;document.querySelector("#textchat .content").append(d)}'
svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 9"><rect width="9" height="9" fill="#8ab"/><circle cx="4.5" cy="4" r="2" fill="#edc"/><path d="M1 9a3.5 3 0 0 1 7 0" fill="#654"/></svg>'
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=__import__('os').environ.get('CHROME') or None,args=['--no-sandbox']);pg=b.new_page(viewport={'width':1400,'height':800});er=[];pg.on('pageerror',lambda e:er.append(str(e)))
    pg.route('**/*',lambda r:r.fulfill(body=svg,content_type='image/svg+xml') if 'd20.io' in r.request.url else r.fulfill(body=H,content_type='text/html'))
    def load():
        pg.goto('https://app.roll20.net/editor/');pg.add_script_tag(path=SKRIPT);pg.wait_for_timeout(3300)
    load()
    NEW='@version      7.4' not in open(SKRIPT).read()[:400]
    mod=lambda t,l='18':dict(t=t,next=True,gm=False,round=1,jrev=0,color='#1e90ff',list=[dict(key='a',id='',active=True,side='ally',value=l,label='A',src='',alt='',hurt=0,fx=[],count=1,nth=0)])
    enc=lambda m:pg.evaluate(hexm,m);A=lambda t:(pg.evaluate(add,t),pg.wait_for_timeout(60));val=lambda:pg.evaluate("document.querySelector('#inileiste-overlay').shadowRoot.querySelector('.card .val')?.textContent.trim()")
    K='k'*16
    # A1: vor dem Schluesselaustausch wird nichts angenommen, auch nichts Unterschriebenes
    leer=lambda:pg.evaluate("document.querySelector('#inileiste-overlay').shadowRoot.querySelectorAll('.card').length")==0
    A(enc(mod(8e14,'66')));A(enc(mod(8.1e14,'67'))+'K'+'x'*16+':');A('INIKEY1:falsch123:'+'x'*16+':');A(enc(mod(8.2e14,'68'))+'K'+'x'*16+':');assert leer(),'Nachricht ohne Schluessel angenommen'
    if NEW:
        n=pg.evaluate('sent')[0].split(' ')[-1];A('INIKEY1:falsch123:'+'x'*16+':');A(f'INIKEY1:{n}:{K}:')
    A(enc(mod(1e14))+(f'K{K}:' if NEW else ''));assert val()=='18'
    A('Hallo '+enc(mod(2e14,'99')));print('Gefälschte Leiste angenommen?',val()=='99');assert val()=='18'
    A('INIKEY1: '+enc(mod(3e14,'98')));A(enc(mod(3.1e14,'97'))+'K'+'x'*16+':');A(f'INIKEY1:{n}x:'+'y'*16+':' if NEW else 'x');print('Weitere Fälschungen angenommen?',val() in('97','98'));assert val()=='18'
    if NEW: A(enc(mod(4e14,'17'))+f'K{K}:');assert val()=='17'
    # F5: Wer so etwas mitten im Satz schreibt, bleibt lesbar. Reine technische Nachrichten an andere verschwinden.
    vis=lambda t:pg.evaluate("t=>[...document.querySelectorAll('.message')].some(e=>e.textContent.includes(t)&&getComputedStyle(e).display!=='none')",t)
    A('Schau mal, was da stand: INIKEY1:abcdefgh1:'+'z'*16+':');assert vis('Schau mal');A('Nochmal INILEISTE1:00:K'+'z'*16+':');assert vis('Nochmal')
    A('<span class="by">(From Interface Update):</span><span class="tstamp">12:00</span>INIJRN1:1:1:1:%7B%7D:K'+'q'*16+':');assert not vis('q'*16);A('INIKEY1:andererTab1:'+'w'*16+':');assert not vis('w'*16)
    pg.evaluate("document.querySelectorAll('.message').forEach(e=>/Schau mal|Nochmal/.test(e.textContent)&&e.remove())")
    # Neuer Schluessel, etwa nach geloeschtem Spielspeicher: alter gilt nicht mehr, auch fruehere Zeitstempel gehen wieder
    N='n'*16;A(f'INIKEY1:{n}:{N}:');A(enc(mod(5e14,'55'))+f'K{K}:');assert val()=='17';A(enc(mod(1e13,'16'))+f'K{N}:');assert val()=='16';K=N
    assert pg.evaluate("[...document.querySelectorAll('.message')].every(e=>!/K\\w{16}:\\s*$/.test(e.textContent)||getComputedStyle(e).display==='none')"),'Technische Nachricht sichtbar'
    pg.evaluate('''async([k,add])=>{const f=eval(add);window.f=f;const t=performance.now();for(let i=0;i<3000;i++){f('INISPUR1:abc:1e90ff:-PageABCDE:'+Array.from({length:12},(_,j)=>'16,'+(500+j)+',400;').join('')+':'+k);if(i%50==0)await new Promise(r=>setTimeout(r))}}''',['K'+K+':' if NEW else '',add]);pg.wait_for_timeout(500)
    print('Nach 3000 Pointer-Nachrichten im Chat:',pg.evaluate("[document.querySelectorAll('.message').length+' Elemente',Math.round(document.querySelector('#textchat').textContent.length/1000)+' KB Text']"));assert pg.evaluate("document.querySelectorAll('.message').length")<60
    c=pg.context.new_cdp_session(pg);c.send('Performance.enable');g=lambda:{x['name']:x['value'] for x in c.send('Performance.getMetrics')['metrics']}['TaskDuration'];a=g();pg.wait_for_timeout(5000);print('Leerlauf Browser: %.2f ms je Sekunde'%((g()-a)*200))
    assert pg.get_by_text('Pia:').is_visible();assert not er,er;print('sicherheit ok')
