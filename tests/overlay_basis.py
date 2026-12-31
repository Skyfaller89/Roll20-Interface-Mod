import os
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
os.makedirs('tests/out', exist_ok=True)
from playwright.sync_api import sync_playwright
from bruecke import verbinden
H='''<body style="margin:0;background:repeating-linear-gradient(45deg,#2a141c 0 30px,#1c0f1a 30px 60px);height:3000px"><div id="rightsidebar" style="position:fixed;right:0;top:0;width:340px;height:100%;background:#302338">
<div id="textchat"><div class="content"></div></div><div id="textchat-input"><textarea>Entwurf</textarea><button>Senden</button></div></div>
<script>window.sent=[];document.querySelector('#textchat-input button').onclick=()=>sent.push(document.querySelector('textarea').value)</script></body>'''
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=__import__('os').environ.get('CHROME') or None,args=['--no-sandbox']);pg=b.new_page(viewport={'width':1400,'height':700});er=[]
    pg.on('pageerror',lambda e:er.append(str(e)))
    svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 9"><rect width="9" height="9" fill="#8ab"/><circle cx="4.5" cy="4" r="2" fill="#edc"/><path d="M1 9a3.5 3 0 0 1 7 0" fill="#654"/></svg>'
    verbinden(pg)
    pg.route('**/*',lambda r:r.fulfill(body=svg,content_type='image/svg+xml') if 'd20.io' in r.request.url else r.fulfill(body=H,content_type='text/html'))
    pg.goto('https://app.roll20.net/editor/');pg.add_script_tag(path='src/InterfaceUpdate-Overlay.user.js')
    pg.wait_for_timeout(3300);assert len(pg.evaluate('sent'))==1 and pg.evaluate('sent')[0].startswith('!leiste verbinden neu ');assert pg.input_value('textarea')=='Entwurf'
    add='t=>{const d=document.createElement("div");d.className="message whisper";d.innerHTML="<span class=by>(From IniLeiste):</span>"+sign(t);document.querySelector("#textchat .content").append(d)}'
    pg.evaluate(add,open('tests/fixtures/m1.txt').read());pg.wait_for_timeout(800);pg.screenshot(path='tests/out/o1.png');assert not pg.is_visible('.message')
    X='[...document.querySelector("#inileiste-overlay").shadowRoot.querySelectorAll(".card")].map(c=>[c.getBoundingClientRect().left,c.innerText.trim(),c.className])'
    print(sorted(pg.evaluate(X)))
    pg.evaluate('scrollTo(0,900)');pg.evaluate(add,open('tests/fixtures/m2.txt').read());pg.wait_for_timeout(1000);pg.screenshot(path='tests/out/o2.png')
    print(sorted(pg.evaluate(X)));assert pg.evaluate('document.querySelector("#inileiste-overlay").getBoundingClientRect().top')==0
    hexm='''l=>"INILEISTE1:"+encodeURIComponent(JSON.stringify(l)).split("").map(c=>c.charCodeAt(0).toString(16)).join("")+":"'''
    big=dict(t=9e15,next=True,gm=True,list=[dict(key=str(i),active=i==0,side='foe',value=str(30-i),label='X',src='',alt='') for i in range(25)])
    pg.evaluate(add,pg.evaluate(hexm,big));pg.wait_for_timeout(1300)
    bx=pg.evaluate('(()=>{const a=document.querySelector("#inileiste-overlay").shadowRoot.querySelector(".bar").getBoundingClientRect();return [a.left,a.right]})()');print(bx);assert bx[0]>=-1 and bx[1]<=1061
    last=lambda:pg.evaluate('sent.at(-1)')
    small=dict(t=9.1e15,next=True,gm=True,list=[dict(key=k,id='-'+k,active=k=='b',side=z,value=v,label=k.upper(),src='https://files.d20.io/images/%s/a/med.png'%k,alt='') for k,z,v in(('a','ally','21'),('b','foe','15'),('c','ally','9'),('d','foe','4'))])
    pg.evaluate(add,pg.evaluate(hexm,small));pg.wait_for_timeout(800)
    for t,c in(('Nächster Zug','weiter'),('Zug zurück','zurueck'),('Von hoch nach niedrig sortieren','sortieren')): pg.get_by_role('button',name=t).click();assert last()=='!leiste '+c,last()
    v=pg.locator('.val');v.nth(2).click();pg.keyboard.type('18');pg.screenshot(path='tests/out/o3.png');pg.keyboard.press('Enter');assert last()=='!leiste wert -c 18',last()
    n=len(pg.evaluate('sent'));v.nth(0).click();pg.keyboard.type('5');small['t']=9.2e15;pg.evaluate(add,pg.evaluate(hexm,small));assert pg.locator('.val input').input_value()=='5';pg.keyboard.press('Escape');assert len(pg.evaluate('sent'))==n and v.nth(0).inner_text()=='21'
    v.nth(1).click();pg.keyboard.type('+2');pg.keyboard.press('Enter');assert last()=='!leiste wert -b +2'
    pg.locator('.card').nth(3).hover();pg.locator('.del').nth(3).click();assert last()=='!leiste weg -d'
    pg.get_by_role('button',name='Wert, Zustand oder Verstärkung für gewählte Tokens').click();pg.keyboard.type('17');pg.screenshot(path='tests/out/o4.png');pg.keyboard.press('Enter');assert last()=='!leiste ini 17' and pg.locator('.pop:not([hidden])').count()==0
    small.update(t=9.3e15,gm=False,next=False);pg.evaluate(add,pg.evaluate(hexm,small));pg.wait_for_timeout(500);assert not pg.get_by_role('button',name='Zug zurück').is_visible();k=len(pg.evaluate('sent'));pg.evaluate('document.querySelector("#inileiste-overlay").shadowRoot.querySelector(".val").click()');assert len(pg.evaluate('sent'))==k and pg.locator('.val input').count()==0
    pg.evaluate(add,open('tests/fixtures/m3.txt').read())
    g=dict(t=9.4e15,next=True,gm=True,round=3,list=[dict(key=k,id='-'+k,active=k=='b',side=z,value=v,label=k.upper(),src='https://files.d20.io/images/%s/a/med.png'%k,alt='',**({'hidden':True} if k in 'xd' else {})) for k,z,v in(('a','ally','21'),('x','foe','18'),('b','ally','15'),('c','foe','9'),('d','foe','4'))])
    pg.evaluate(add,pg.evaluate(hexm,g));pg.wait_for_timeout(900);pg.screenshot(path='tests/out/o5.png')
    assert pg.locator('.round').inner_text()=='Runde 3' and pg.locator('.hid').count()==2
    pg.locator('.round').click();pg.keyboard.type('5');pg.keyboard.press('Enter');assert last()=='!leiste runde 5',last()
    def v3(t,gm,**k):
        L=[('a','ally','21',dict(hurt=1,fx=[dict(n='Konzentration',l=0)])),('x','foe','18',dict(hidden=True,reinf=4) if gm else None),('b','foe','15',dict(active=True,hurt=2,count=4,nth=2,fx=[dict(n='Vergiftet',l=2),dict(n='Liegend',l=1)])),('c','ally','9',dict(hurt=3,fx=[dict(n='Blind',l=1),dict(n='Taub',l=1),dict(n='Eigenes',l=3),dict(n='Gesegnet',l=0)])),('d','foe','6',dict(hurt=0,count=3)),('e','foe','4',dict(down=True,hurt=3))]
        return dict(t=t,next=gm,gm=gm,round=3,wounds=True,list=[{**dict(key=q,id='-'+q if gm else '',active=False,side=z,value=v,label=q.upper(),src='https://files.d20.io/images/%s/a/med.png'%q,alt='',hurt=0,fx=[],count=1,nth=0),**o} for q,z,v,o in L if o is not None],**k)
    pg.evaluate(add,pg.evaluate(hexm,v3(9.5e15,True,time=dict(total=90000,left=60000))));pg.wait_for_timeout(1200);pg.screenshot(path='tests/out/o6.png')
    assert pg.locator('.clock').inner_text() in('0:59','1:00','0:58');assert pg.locator('.num').nth(2).inner_text()=='2/4' or '2/4' in pg.locator('.num').all_inner_texts()
    assert 'ab R. 4' in pg.locator('.eye').all_inner_texts();assert pg.locator('.down').count()==1
    pg.locator('.fx span[title^=Vergiftet]').click();assert last()=='!leiste zustandweg -b Vergiftet',last()
    pg.get_by_role('button',name='Wert, Zustand').click();pg.get_by_label('Zustand',exact=True).select_option('Gelähmt');pg.screenshot(path='tests/out/o7.png');pg.get_by_role('button',name='Zustand und Dauer').click();assert last()=='!leiste zustand Gelähmt 3',last()
    pg.get_by_role('button',name='Wert, Zustand').click();pg.get_by_label('Runde, in der').fill('5');pg.keyboard.press('Enter');assert last()=='!leiste verstaerkung 5' and pg.locator('.pop:not([hidden])').count()==0
    pg.evaluate(add,pg.evaluate(hexm,v3(9.6e15,False,you='next',time=dict(total=90000,left=800))));pg.wait_for_timeout(1500);pg.screenshot(path='tests/out/o8.png')
    assert pg.locator('.clock').inner_text()=='Zeit!' and pg.locator('.you').inner_text()=='Du bist als Nächstes dran';k=len(pg.evaluate('sent'));pg.evaluate('document.querySelector("#inileiste-overlay").shadowRoot.querySelector(".fx span").click()');assert len(pg.evaluate('sent'))==k
    pg.evaluate(add,pg.evaluate(hexm,v3(9.7e15,False)));pg.wait_for_timeout(700);assert not pg.locator('.clock').is_visible()
    pg.evaluate('scrollTo(0,0)')
    def w(t,gm,L,**k): return dict(t=t,next=True,gm=gm,round=2,wounds=True,list=[{**dict(key=q,id='-'+q if gm else '',active=q=='b',side=z,value=v,label=q.upper(),src='https://files.d20.io/images/%s/a/med.png'%q,alt='',hurt=0,fx=[],count=1,nth=0),**o} for q,z,v,o in L],**k)
    L=[('a','ally','21',dict(who=[dict(i='-a',n='Haku',h='18/30')],fx=[dict(n='Konzentration',l=0)])),('b','foe','15',dict(who=[dict(i='-b1',n='Tribal Warrior 1',h='11/11'),dict(i='-b2',n='Tribal Warrior 2',h='4/11',a=1)],count=2,nth=2)),('c','ally','9',dict(who=[dict(i='-c',n='Kalyan',h='')]))]
    pg.evaluate(add,pg.evaluate(hexm,w(9.80e15,True,L)));pg.wait_for_timeout(800)
    B=lambda n,**k:pg.get_by_role('button',name=n,**k)
    pg.locator('.rim').nth(1).click();pg.wait_for_timeout(100);pg.screenshot(path='tests/out/p1.png');assert pg.get_by_label('Figur').input_value()=='-b2'
    pg.keyboard.type('7');B('Schaden',exact=True).click();assert last()=='!leiste schaden -b2 7',last();assert not pg.locator('.card-pop').is_visible()
    pg.locator('.rim').nth(0).click();pg.keyboard.type('5');B('Heilen',exact=True).click();assert last()=='!leiste heilen -a 5'
    pg.locator('.rim').nth(0).click();pg.locator('.card-pop').get_by_label('Zustand',exact=True).select_option('Blind');B('Zustand geben').click();assert last()=='!leiste zustandfuer -a 3 Blind',last()
    pg.locator('.rim').nth(2).click();B('Großer Heiltrank geben').click();assert last()=='!leiste trank gross -c';pg.locator('.rim').nth(2).click();B('Zum Token').click();assert last()=='!leiste zeige -c'
    B('Heiltrank trinken').click();pg.wait_for_timeout(100);pg.screenshot(path='tests/out/p2.png');B('Überlegener Heiltrank 8W4').click();assert last()=='!leiste trank ueberlegen'
    B('Initiative',exact=True).click();pg.wait_for_timeout(100);pg.screenshot(path='tests/out/p3.png');B('Heiltrank trinken').click();assert pg.locator('.pop:not([hidden])').count()==1;B('Initiative',exact=True).click();B('1. Alle').click();assert last()=='!leiste aufruf'
    B('Initiative',exact=True).click();B('2. Kampf').click();assert last()=='!leiste start';B('Initiative',exact=True).click();k=len(pg.evaluate('sent'));B('Leiste leeren').click();assert len(pg.evaluate('sent'))==k;B('Wirklich').click();assert last()=='!leiste leeren ja'
    pg.evaluate(add,pg.evaluate(hexm,w(9.81e15,False,[],roll=True)));pg.wait_for_timeout(700);assert pg.locator('.round').inner_text()=='Kein Kampf' and pg.locator('.you').inner_text()=='Würfle Initiative!';assert not B('Zug zurück').is_visible() and not B('Nächster Zug').is_visible() and not B('Wert, Zustand').is_visible()
    B('Initiative',exact=True).click();pg.wait_for_timeout(100);pg.screenshot(path='tests/out/p4.png');B('Vorteil').click();assert last()=='!leiste initiative vorteil'
    pg.evaluate(add,pg.evaluate(hexm,w(9.82e15,False,[(q,z,v,{}) for q,z,v,o in L])));pg.wait_for_timeout(700);pg.evaluate('document.querySelector("#inileiste-overlay").shadowRoot.querySelector(".rim").click()');assert pg.locator('.pop:not([hidden])').count()==0
    B('Heiltrank trinken').click();pg.screenshot(path='tests/out/p5.png');B('Heiltrank 2W4',exact=False).first.click();assert last()=='!leiste trank klein'
    pg.evaluate(add,pg.evaluate(hexm,w(9.821e15,False,[(q,z,v,{}) for q,z,v,o in L])));pg.wait_for_timeout(500);pg.keyboard.press('Escape')
    J=lambda e:pg.evaluate('(()=>{const r=document.querySelector("#inileiste-overlay").shadowRoot;return '+e+'})()')
    op=lambda:float(J('getComputedStyle(r.querySelector(".band")).opacity'))
    pg.evaluate(add,pg.evaluate(hexm,w(9.8215e15,False,[(q,z,v,{}) for q,z,v,o in L],time=dict(total=60000,left=60000))));pg.wait_for_timeout(2600);B('Meine Leiste einstellen').click();pg.get_by_label('Verzierung zeigen').uncheck();pg.get_by_label('Verzierung zeigen').check();pg.wait_for_timeout(600);assert pg.locator('.clock').inner_text() in('0:58','0:57','0:56'),pg.locator('.clock').inner_text();B('Meine Leiste einstellen').click()
    assert abs(op()-.94)<.001;B('Meine Leiste einstellen').click();assert not B('SL-Menü').count();sl=pg.get_by_label('Transparenz des Hintergrunds');bb=sl.bounding_box()
    seen=set();pg.mouse.move(bb['x']+12,bb['y']+11);pg.mouse.down()
    for q in range(1,30): pg.mouse.move(bb['x']+12+q*5.3,bb['y']+11);seen.add(op())
    pg.mouse.up();assert len(seen)>25,('stufenlos',len(seen));print('Deckkraft',min(seen),max(seen));pg.wait_for_timeout(300);pg.screenshot(path='tests/out/s1.png')
    assert float(J('getComputedStyle(r.querySelector(".card")).opacity'))==1
    h0=J('r.querySelector(".rim").getBoundingClientRect().width');sz=pg.get_by_label('Größe',exact=True);sz.focus();pg.keyboard.press('End');pg.wait_for_timeout(400);h1=J('r.querySelector(".rim").getBoundingClientRect().width');assert h1>h0*1.2,(h0,h1)
    bx=J('(a=>[a.left,a.right])(r.querySelector(".bar").getBoundingClientRect())');assert bx[0]>=-1 and bx[1]<=1061,bx
    pg.get_by_label('Initiativewerte zeigen').uncheck();pg.get_by_label('Verzierung zeigen').uncheck();assert not pg.locator('.val').first.inner_text() and not pg.locator('.deco').first.is_visible();pg.wait_for_timeout(300);pg.screenshot(path='tests/out/s2.png');keep=op()
    pg.reload();pg.add_script_tag(path='src/InterfaceUpdate-Overlay.user.js');pg.wait_for_timeout(3400);pg.evaluate(add,pg.evaluate(hexm,w(9.822e15,True,L)));pg.wait_for_timeout(700)
    assert abs(op()-keep)<1e-6 and not pg.locator('.deco').first.is_visible(),'gespeichert';B('Meine Leiste einstellen').click();B('Mein Interface zur').click();B('Wirklich zur').click();assert abs(op()-.94)<.001 and pg.locator('.deco').first.is_visible();pg.wait_for_timeout(500);pg.screenshot(path='tests/out/s3.png');B('SL-Menü').click();assert last()=='!leiste'
    pg.evaluate('window.K=[];["keydown","keyup"].forEach(t=>document.addEventListener(t,e=>K.push([t,e.key.toLowerCase(),e.isTrusted,e.keyCode])))')
    pg.evaluate(add,pg.evaluate(hexm,dict(w(9.8225e15,False,[(q,z,v,{}) for q,z,v,o in L]),color='#12c46a')));pg.wait_for_timeout(300)
    K=lambda:pg.evaluate('K.splice(0)');on=lambda:pg.evaluate('document.documentElement.classList.contains("inileiste-pointer")')
    px=lambda x,y:pg.evaluate('([x,y])=>{const c=document.querySelector("canvas"),r=devicePixelRatio;return [...c.getContext("2d").getImageData(x*r,y*r,1,1).data]}',[x,y])
    pg.mouse.click(300,500);pg.mouse.move(200,400);pg.keyboard.down('b');assert on()
    for q in range(40): pg.mouse.move(200+q*6,400+60*__import__('math').sin(q/6));pg.wait_for_timeout(8)
    pg.wait_for_timeout(30);pg.screenshot(path='tests/out/z1.png');X=200+39*6;Y=round(400+60*__import__('math').sin(39/6));assert px(X,Y)[:3]==[255,255,255],px(X,Y);e=px(X+7,Y);assert e[1]>e[0]+60 and e[1]>e[2]+40,e
    pg.keyboard.up('b');assert not on();assert K()==[['keydown','b',True,66],['keyup','b',True,66]];pg.wait_for_timeout(1200);assert not pg.locator('canvas').is_visible()
    # Tippen im Chat loest nichts aus
    pg.locator('#textchat-input textarea').click();pg.keyboard.down('b');assert not on();pg.keyboard.up('b');K();pg.mouse.click(300,500)
    # andere Taste
    B('Meine Leiste einstellen').click();B('Taste: B').click();pg.keyboard.press('Control+Shift+Digit7');assert B('Taste: Strg + Umschalt').count()==1;B('Taste: Strg').click();pg.keyboard.press('Escape');assert B('Taste: Strg').count()==1;B('Taste: Strg').click();pg.keyboard.press('q');assert B('Taste: Q').count()==1;pg.wait_for_timeout(200);pg.screenshot(path='tests/out/z2.png');K()
    pg.keyboard.press('Escape');pg.mouse.click(300,500);pg.keyboard.down('q');assert on();pg.keyboard.up('q');assert not on();k=K();assert k==[['keydown','b',False,66],['keyup','b',False,66]],k
    pg.keyboard.down('b');assert not on();pg.keyboard.up('b');K()
    # umschalten, mit Q und mit B
    B('Meine Leiste einstellen').click();pg.get_by_label('Einmal drücken').check();B('Meine Leiste einstellen').click();pg.mouse.click(300,500);pg.keyboard.press('q');assert on();pg.keyboard.press('q');assert not on();k=K();k=[q[0] for q in k if q[1]=='b'];assert k[0]=='keydown' and k.count('keydown')==1 and set(k[1:])=={'keyup'},k
    B('Meine Leiste einstellen').click();B('Taste: Q').click();pg.keyboard.press('b');B('Meine Leiste einstellen').click();pg.mouse.click(300,500);K();pg.keyboard.press('b');assert on();pg.keyboard.press('b');assert not on();k=K();k=[q[0] for q in k if q[1]=='b'];assert k[0]=='keydown' and k.count('keydown')==1 and set(k[1:])=={'keyup'},k
    pg.keyboard.press('b');assert on();pg.evaluate('window.dispatchEvent(new Event("blur"))');assert not on()
    # ---- Spur teilen: nachgebaute Karte mit Token-Anzeigen
    pg.evaluate('''()=>{const T=[['Haku',700,900,140],['Kalyan',910,980,70],['Tribal Warrior',1400,500,70],['Tribal Warrior',1470,570,70],['Tribal Warrior',1400,1100,70],['',300,300,70]];
      const mod=t=>({id:t[0]+t[1],get:k=>({name:t[0],left:t[1],top:t[2],width:t[3],height:t[3]})[k]});const page={id:'-PageABCDE',thegraphics:{models:T.map(mod)}};window.Campaign={activePage:()=>page};window.PG=page;
      const L=document.createElement('div');L.id='tabletop-ui-layer';L.style.cssText='position:fixed;left:0;top:0';document.body.append(L);
      window.setView=(k,ox,oy,n=9)=>{L.replaceChildren(...T.slice(0,n).map(t=>{const o=document.createElement('div');o.className='overlay';o.style.cssText=`position:absolute;left:${ox+k*t[1]}px;top:${oy+k*t[2]}px;transform:translate(-50%,-50%) scale(${k})`;o.innerHTML=`<div style="height:${t[3]}px;width:${t[3]}px;pointer-events:none"></div><div class="nameplate-container" style="position:absolute;top:100%">${t[0]}</div>`;return o}))};setView(.6,40,-60)}''')
    pg.evaluate('sent.length=0');pg.mouse.move(300,300);pg.keyboard.press('b');assert on()
    for q in range(60): pg.mouse.move(300+q*4,300+q*2);pg.wait_for_timeout(10)
    pg.keyboard.press('b');pg.wait_for_timeout(450);S=[x for x in pg.evaluate('sent') if x.startswith('!leiste spur')];assert 2<=len(S)<=8,S
    import re
    assert S[0].startswith('!leiste spur -PageABCDE n') and all(' n' not in x for x in S[1:]);pts=[tuple(map(int,z.split(','))) for x in S for z in re.sub(r'^.* n?','',x).strip(';').split(';')]
    ex=lambda sx,sy:((sx-40)/.6,(sy+60)/.6);assert abs(pts[-1][1]-ex(536,418)[0])<8 and abs(pts[-1][2]-ex(536,418)[1])<8,(pts[-1],ex(536,418))
    assert all(abs((p[2]-ex(300,300)[1])-(p[1]-ex(300,300)[0])/2)<4 for p in pts);n0=len(S);pg.wait_for_timeout(500);assert len([x for x in pg.evaluate('sent') if x.startswith('!leiste spur')])==n0
    # Empfang mit anderem Zoom, danach Ausschnitt verschieben
    pg.wait_for_timeout(900);pg.evaluate('setView(.9,-500,-300)');sp=lambda c,d,pid='-PageABCDE':pg.evaluate(add,f'INISPUR1:abc:{c}:{pid}:{d}:')
    vis=lambda x,y:px(x,y)
    sp('1e90ff','n'+''.join(f'{q*18},{900+q*15},{700+q*10};' for q in range(12)));pg.wait_for_timeout(330);mx,my=900+8*15,700+8*10;a=vis(round(.9*mx-500),round(.9*my-300));assert a[3]>150 and a[2]>200 and a[0]<90,a;pg.screenshot(path='tests/out/z3.png')
    pg.evaluate('setView(.9,-400,-300)');pg.wait_for_timeout(120);a=vis(round(.9*mx-400),round(.9*my-300));assert a[3]>150,a;assert not pg.get_by_text('INISPUR1').first.is_visible();pg.wait_for_timeout(1500);assert not pg.locator('canvas').is_visible()
    sp('1e90ff','n'+''.join(f'{q*18},{900+q*15},{700+q*10};' for q in range(12)),'-AndereSeite');pg.wait_for_timeout(330);assert vis(round(.9*mx-400),round(.9*my-300))[3]==0
    # keine Token-Anzeigen: Hinweis statt falscher Position
    pg.wait_for_timeout(1300);pg.evaluate('setView(.9,0,0,0);sent.length=0');pg.keyboard.press('b');pg.mouse.move(400,400);pg.mouse.move(450,420);pg.wait_for_timeout(300);assert pg.get_by_text('nur bei dir zu sehen').is_visible();pg.keyboard.press('b');assert not [x for x in pg.evaluate('sent') if 'spur' in x]
    B('Meine Leiste einstellen').click();pg.get_by_label('Meine Leuchtspur').uncheck();B('Meine Leiste einstellen').click();pg.mouse.click(300,500);pg.evaluate('setView(.6,40,-60)');pg.keyboard.press('b');pg.mouse.move(500,400);pg.wait_for_timeout(300);pg.keyboard.press('b');assert not [x for x in pg.evaluate('sent') if 'spur' in x];print('spur ok')
    B('Meine Leiste einstellen').click();pg.get_by_label('Pointer benutzen').uncheck();pg.keyboard.press('Escape');pg.mouse.click(300,500);pg.keyboard.press('b');assert not on();print('pointer ok')
    # ---- Ping
    pg.wait_for_timeout(1200);pg.evaluate('sent.length=0;setView(.6,40,-60)');P_=lambda:[x for x in pg.evaluate('sent') if 'ping' in x]
    pg.mouse.move(400,400);pg.keyboard.press('x');pg.wait_for_timeout(700);assert P_()==['!leiste ping -PageABCDE 600,767'],P_();a=px(425,425);print('eigene Pingfarbe',a);assert a[3]>90;pg.screenshot(path='tests/out/p1.png')
    pg.evaluate('setView(.6,140,-60)');pg.wait_for_timeout(80);assert px(500,400)[:3]==[255,255,255];pg.wait_for_timeout(2300);assert not pg.locator('canvas').is_visible()
    pg.evaluate(add,'INIPING1:abc:1e90ff:-PageABCDE:900,700:');pg.wait_for_timeout(500);a=px(round(140+540+30),round(-60+420+30));assert a[2]>200 and a[0]<110 and a[3]>90,a;assert not pg.get_by_text('INIPING1').first.is_visible()
    pg.wait_for_timeout(2500);pg.evaluate(add,'INIPING1:abc:1e90ff:-Andere:900,700:');pg.wait_for_timeout(200);assert not pg.locator('canvas').is_visible()
    pg.evaluate('sent.length=0');B('Ping setzen').click();pg.mouse.click(500,400);pg.wait_for_timeout(200);assert P_()==['!leiste ping -PageABCDE 600,767'],P_();pg.wait_for_timeout(2700)
    pg.evaluate('sent.length=0;setView(.9,0,0,0)');pg.keyboard.press('x');pg.wait_for_timeout(200);assert not P_() and pg.get_by_text('nur bei dir zu sehen').is_visible();pg.wait_for_timeout(2600)
    pg.evaluate(add,'INIPING1:abc:1e90ff:-PageABCDE:900,700:');pg.wait_for_timeout(300);assert P_()==['!leiste pingersatz abc'],P_()
    pg.evaluate('sent.length=0;setView(.6,40,-60)');pg.locator('#textchat-input textarea').click();pg.keyboard.type('xx');assert not P_();pg.locator('#textchat-input textarea').fill('');print('ping ok')
    pg.evaluate('localStorage.setItem("inileiste-einstellungen","kaputt")');pg.reload();pg.add_script_tag(path='src/InterfaceUpdate-Overlay.user.js');pg.wait_for_timeout(3400);pg.evaluate(add,pg.evaluate(hexm,w(9.823e15,True,L)));pg.wait_for_timeout(300);assert abs(op()-.94)<.001
    # ---- Journal
    pg.reload();pg.add_script_tag(path='src/InterfaceUpdate-Overlay.user.js');pg.wait_for_timeout(3400)
    pg.evaluate('''()=>{let n=0,no=0;const DB=window.DB=[
      {i:1,k:'gr',d:'2026-12-16',t:Date.parse('2026-12-16T20:10'),a:'Haku',x:'Der Wirt im **Nachtstein** hat gelogen.\\n- Er kennt die Riesen\\n- {rot|Blut} am Tresen',h:'Der Wirt',own:false,pin:true},
      {i:2,k:'gr',d:'2026-12-30',t:Date.parse('2026-12-30T19:30'),a:'SL',gm:true,q:'offen',h:'Die Frostriesen aufhalten',x:'Findet heraus, warum die Riesen nach Süden ziehen.',own:false},
      {i:3,k:'sl',d:'2026-12-30',t:Date.parse('2026-12-30T19:00'),a:'SL',m:'Deadstone Cleft',h:'Geheimgang',x:'Hinter dem Wasserfall. **Kayalithica** weiß davon.',own:true},
      {i:4,k:'gr',d:'2026-12-30',t:Date.parse('2026-12-30T21:05'),a:'Kalyan',x:'<img src=x onerror=alert(1)> [böse](javascript:alert(1)) [gut](https://example.org/a)',own:true}];n=4;
      const send=o=>{no++;encodeURIComponent(JSON.stringify(o)).replace(/[!'()*~]/g,c=>'%'+c.charCodeAt(0).toString(16)).match(/.{1,300}/g).forEach((x,i,a)=>{const d=document.createElement('div');d.className='message whisper';d.textContent=sign('(From Interface Update): INIJRN1:'+no+':'+(i+1)+':'+a.length+':'+x+':');document.querySelector('#textchat .content').append(d)})};window.sendJ=send;
      const buf={};document.querySelector('#textchat-input button').addEventListener('click',()=>{const v=document.querySelector('textarea').value.split(' ');if(v[1]!=='j')return;const see=e=>window.GM||e.k==='gr';
        if(v[2]==='lade')send({all:1,set:DB.filter(see)});if(v[2]==='sperre')send({edit:+v[3]});if(v[2]==='weg'){DB.splice(DB.findIndex(e=>e.i==v[3]),1);send({del:+v[3]})}
        if(v[2]==='quest'){const e=DB.find(e=>e.i==v[3]);e.q=v[4];send({set:[e]})}
        if(v[2]==='teil'){(buf[v[3]]=buf[v[3]]||[])[v[4]-1]=v[6];if(buf[v[3]].filter(Boolean).length==v[5]){const o=window.LAST=JSON.parse(decodeURIComponent(buf[v[3]].join('')));let e=o.i&&DB.find(e=>e.i===o.i);if(e)Object.assign(e,{h:o.h,x:o.x,u:1});else{e={i:++n,k:o.k,d:o.d,t:Date.now(),a:'Ich',h:o.h||'',x:o.x,q:o.q||'',own:true,gm:window.GM,pin:!!o.pin};DB.push(e)}send({set:[e]});if(window.STUMM)return;send(window.VOLL?{no:v[3]}:{ok:v[3]})}}})}''')
    def jm(t,gm,rev,**k): return dict(w(t,gm,[(q,z,v,o if gm else {}) for q,z,v,o in L]),jrev=rev,jpin=True,**k)
    pg.evaluate('window.GM=false');pg.evaluate(add,pg.evaluate(hexm,jm(9.9001e15,False,4)));pg.wait_for_timeout(700);assert 'new' in pg.locator('button.book').get_attribute('class');pg.mouse.click(300,560)
    B('Kampagnen-Journal').click();pg.wait_for_timeout(300);W=pg.locator('.win:not(.cfg)');assert B('Notizen').is_visible() and not W.get_by_role('button',name='Nur SL').count();assert 'Geheimgang' not in W.inner_text() and 'Wirt' in W.inner_text();assert W.locator('img').count()==0 and W.locator('a').count()==1;assert 'Sitzung vom 30.12.2026' in W.inner_text();assert 'new' not in pg.locator('button.book').get_attribute('class')
    assert W.get_by_role('button',name='Teilen').count()==0;assert W.locator('.entry').nth(1).get_by_role('button',name='Eintrag löschen').count()==0
    pg.screenshot(path='tests/out/j1.png');W.get_by_label('Journal durchsuchen').fill('riesen');assert W.locator('.entry').count()==1;W.get_by_label('Journal durchsuchen').fill('');W.get_by_label('Sitzung').select_option('2026-12-16');assert W.locator('.entry').count()==1
    W.get_by_role('button',name='Quests').click();assert W.locator('.entry').count()==1 and 'Von der Spielleitung' in W.inner_text();pg.wait_for_timeout(100);pg.screenshot(path='tests/out/j2.png');assert W.get_by_role('button',name='Bearbeiten').count()==0;W.get_by_label('Status der Quest').select_option('erledigt');assert last()=='!leiste j quest 2 erledigt';pg.wait_for_timeout(100);assert 'Erledigt' in W.locator('.day').inner_text()
    W.get_by_role('button',name='Neue Quest').click();W.get_by_label('Titel').fill('Haku heilen');W.get_by_label('Text',exact=True).fill('Tempel suchen');W.get_by_label('Text',exact=True).select_text();W.get_by_role('button',name='Fett').click();assert W.get_by_label('Text',exact=True).input_value()=='**Tempel suchen**';assert W.locator('.look b').inner_text()=='Tempel suchen';W.get_by_role('button',name='Speichern').click();pg.wait_for_timeout(200);q=pg.evaluate('LAST');assert q['k']=='gr' and q['q']=='offen' and q['h']=='Haku heilen' and len(q['d'])==10;assert 'Haku heilen' in W.inner_text()
    pg.keyboard.press('Escape');B('Journal schließen').click();assert not W.is_visible()
    # Schnellnotiz mit Markierung per Klick auf die Karte
    pg.evaluate('''()=>{const T=[['Haku',700,900,140],['Kalyan',910,980,70],['Tribal Warrior',1400,500,70]];const page={id:'-PageABCDE',thegraphics:{models:T.map(t=>({get:k=>({name:t[0],left:t[1],top:t[2],width:t[3],height:t[3]})[k]}))}};window.Campaign={activePage:()=>page};const L=document.createElement('div');L.id='tabletop-ui-layer';L.style.cssText='position:fixed;left:0;top:0';L.replaceChildren(...T.map(t=>{const o=document.createElement('div');o.className='overlay';o.style.cssText=`position:absolute;left:${40+.6*t[1]}px;top:${.6*t[2]-60}px;transform:translate(-50%,-50%) scale(.6)`;o.innerHTML=`<div style="height:${t[3]}px;width:${t[3]}px;pointer-events:none"></div>`;return o}));document.body.append(L);window.CL=0;document.addEventListener('click',e=>{if(e.isTrusted)CL++})}''')
    pg.mouse.click(300,560);pg.keyboard.press('j');jt=pg.get_by_label('Schnellnotiz',exact=True);assert jt.is_visible() and jt.input_value()=='';assert not pg.get_by_label('Für die Spieler sichtbar').is_visible();pg.keyboard.type('Falle j am Tor');pg.get_by_label('Markierung setzen').check();pg.wait_for_timeout(100);pg.screenshot(path='tests/out/j3.png');jt.focus();pg.keyboard.press('Enter');assert pg.get_by_text('Klicke auf die Stelle').is_visible();c0=pg.evaluate('CL');pg.mouse.click(400,480);pg.wait_for_timeout(200);q=pg.evaluate('LAST');assert q['x']=='Falle j am Tor' and q['pin']==dict(page='-PageABCDE',x=600,y=900),q;assert pg.evaluate('CL')==c0,'Klick bleibt bei uns'
    pg.keyboard.press('j');pg.keyboard.type('Nur Text');pg.keyboard.press('Enter');pg.wait_for_timeout(100);assert 'pin' not in pg.evaluate('LAST') and not pg.locator('.jot').is_visible()
    # SL: eigener Reiter, Teilen
    pg.evaluate('window.GM=true;0');pg.evaluate(add,pg.evaluate(hexm,jm(9.9002e15,True,9)));pg.wait_for_timeout(500);B('Kampagnen-Journal').click();pg.wait_for_timeout(300);W.get_by_role('button',name='Nur SL').click();assert 'Geheimgang' in W.inner_text() and 'Deadstone Cleft' in W.inner_text();pg.screenshot(path='tests/out/j4.png');W.get_by_role('button',name='Mit den Spielern teilen').first.click();assert 'sehen die Spieler' in W.inner_text();W.get_by_label('Text',exact=True).fill('Hinter dem Wasserfall ist etwas.');pg.wait_for_timeout(100);pg.screenshot(path='tests/out/j5.png');W.get_by_role('button',name='Mit Spielern teilen').click();pg.wait_for_timeout(200);q=pg.evaluate('LAST');assert q['k']=='gr' and q['from']==3 and 'Kayalithica' not in q['x'];assert W.get_by_role('button',name='Spieler',exact=True).get_attribute('aria-pressed')=='true'
    pg.evaluate('sendJ({set:[Object.assign({},DB[0],{lock:"Quin"})]})');pg.wait_for_timeout(100);assert W.locator('[data-id="1"] button:disabled').count()==1 and 'Quin schreibt' in W.inner_text()
    W.locator('[data-id="4"]').get_by_role('button',name='Bearbeiten').click();pg.wait_for_timeout(100);W.get_by_label('Text',exact=True).fill('neu');W.get_by_role('button',name='Speichern').click();assert pg.evaluate('LAST')['i']==4;pg.wait_for_timeout(100);d=W.locator('[data-id="4"]');d.get_by_role('button',name='Eintrag löschen').click();d.get_by_role('button',name='Eintrag löschen').click();assert last()=='!leiste j weg 4';pg.wait_for_timeout(100);assert d.count()==0
    pg.keyboard.press('j');assert pg.get_by_label('Für die Spieler sichtbar').is_visible();pg.keyboard.type('Geheim');pg.keyboard.press('Enter');assert pg.evaluate('LAST')['k']=='sl';print('journal ok')
    # A9: Der Entwurf bleibt, bis die Mod das Speichern bestaetigt
    jt=pg.get_by_label('Schnellnotiz',exact=True);pg.evaluate('window.VOLL=true;0');pg.mouse.click(300,560);pg.keyboard.press('j');pg.keyboard.type('Wichtig');pg.keyboard.press('Enter');pg.wait_for_timeout(200);assert jt.is_visible() and jt.input_value()=='Wichtig' and pg.get_by_text('Nicht gespeichert').is_visible()
    pg.evaluate('window.VOLL=false;0');jt.focus();pg.keyboard.press('Enter');pg.wait_for_timeout(200);assert not jt.is_visible() and pg.get_by_text('Notiz gespeichert').is_visible()
    if W.is_hidden():B('Kampagnen-Journal').click()
    W.get_by_role('button',name='Neue Quest').click() if W.get_by_role('button',name='Neue Quest').count() else (W.get_by_role('button',name='Quests').click(),W.get_by_role('button',name='Neue Quest').click())
    T2=W.get_by_label('Text',exact=True);T2.fill('Langer Text');pg.evaluate('window.STUMM=true;0');SP=W.get_by_role('button',name='Speichern');SP.click();pg.wait_for_timeout(300);assert T2.input_value()=='Langer Text' and SP.is_disabled();pg.wait_for_timeout(10200);assert T2.input_value()=='Langer Text' and SP.is_enabled() and pg.get_by_text('Keine Antwort von der Mod').is_visible()
    pg.evaluate('window.STUMM=false;window.VOLL=true;0');SP.click();pg.wait_for_timeout(200);assert T2.input_value()=='Langer Text';pg.evaluate('window.VOLL=false;0');SP.click();pg.wait_for_timeout(300);assert T2.count()==0
    pg.evaluate("window.CI=document.querySelector('#textchat-input');CI.id='weg';0");pg.mouse.click(300,560);pg.keyboard.press('j');pg.keyboard.type('Ohne Chat');pg.keyboard.press('Enter');pg.wait_for_timeout(100);assert jt.input_value()=='Ohne Chat' and pg.get_by_text('nicht erreichbar').is_visible();pg.evaluate("CI.id='textchat-input';0");pg.keyboard.press('Escape')
    print('entwurf ok')
    # A7: kaputte und widerspruechliche Pakete stoeren nicht
    pg.evaluate("for(const t of ['INIJRN1:900:0:2:x:','INIJRN1:900:3:2:x:','INIJRN1:900:1:99999:x:','INIJRN1:901:1:2:%7B:','INIJRN1:901:1:3:%7B:','INIJRN1:902:1:1:null:','INIJRN1:903:1:1:5:'])("+add+")(t)");pg.wait_for_timeout(100)
    # A13: langsames Bild erscheint noch, verdraengt aber kein neueres
    pic=lambda:pg.evaluate("[...document.querySelector('#inileiste-overlay').shadowRoot.querySelectorAll('.card .pic img')].map(i=>i.src)")
    def bild(t,u): m=jm(t,True,99);m['list']=[{**m['list'][0],'src':u,'alt':'','key':'bild'}];pg.evaluate(add,pg.evaluate(hexm,m))
    pg.route('**/langsam/**',lambda r:HALT.append(r));HALT=[]
    bild(9.94e15,'https://files.d20.io/images/langsam/a/med.png');pg.wait_for_timeout(300);bild(9.941e15,'https://files.d20.io/images/neu/a/med.png');pg.wait_for_timeout(500);[r.fulfill(body=svg,content_type='image/svg+xml') for r in HALT];HALT.clear();pg.wait_for_timeout(400);assert pic()==['https://files.d20.io/images/neu/a/med.png'],pic()
    bild(9.942e15,'https://files.d20.io/images/langsam/b/med.png');pg.wait_for_timeout(8600);[r.fulfill(body=svg,content_type='image/svg+xml') for r in HALT];pg.wait_for_timeout(400);assert len(pic())==1 and 'langsam/b' in pic()[0],pic();pg.unroute('**/langsam/**');print('bilder ok')
    pg.evaluate(add,pg.evaluate(hexm,dict(t=9.95e15,off=True,gm=False,next=False,list=[])));pg.wait_for_timeout(200);assert not pg.locator('.bar').is_visible()
    assert not er,er;pg.reload();pg.add_script_tag(path='src/InterfaceUpdate-Overlay.user.js');pg.wait_for_timeout(20000);assert pg.get_by_text('antwortet nicht').is_visible();print('overlay ok')
