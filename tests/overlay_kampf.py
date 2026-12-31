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
    pg.wait_for_timeout(3300)
    hexm='''l=>"INILEISTE1:"+encodeURIComponent(JSON.stringify(l)).split("").map(c=>c.charCodeAt(0).toString(16)).join("")+":"'''
    import json,urllib.parse
    add='t=>{const d=document.createElement("div");d.className="message whisper";d.innerHTML="<span class=by>(From IniLeiste):</span>"+sign(t);document.querySelector("#textchat .content").append(d)}'
    B=lambda n,**k:pg.get_by_role('button',name=n,**k);T=[1e15]
    L=[('a','ally','18',dict(ds=dict(s=1,f=2),fx=[])),('b','foe','15',dict(re=True)),('c','ally','12',dict(ds=dict(s=0,f=3,x='tot'))),('d','ally','9',dict(re=True)),('e','foe','4',{})]
    def m(gm,**k):
        T[0]+=1
        act=k.pop('act','b')
        return dict(t=T[0],next=gm,gm=gm,round=3,wounds=True,jrev=3,color='#1e90ff',list=[{**dict(key=q,id='-'+q if gm else '',active=q==act,side=z,value=v,label=q.upper(),src='https://files.d20.io/images/%s/a/med.png'%q,alt='',hurt=0,fx=[],count=1,nth=0,who=[dict(i='-'+q,n='Figur '+q,h='7/30',u='r' if o.get('re') else '')] if gm else None),**o} for q,z,v,o in L],**k)
    go=lambda gm,**k:(pg.evaluate(add,pg.evaluate(hexm,m(gm,**k))),pg.wait_for_timeout(450))
    sent=lambda:pg.evaluate('sent.splice(0)')
    cal=dict(t='12. Mirtul',y=1491,d=12,m=4,i='🌧️',x='starker Regen',c=11,w='starker Wind',reg='Der Norden',trip=dict(to='Nachtstein',all=120,done=48,days=2,left=3,pace=24))
    calg={**cal,'r':'norden','hints':['Starker Wind: Fernkampfangriffe mit Waffen und Wahrnehmung per Gehör mit Nachteil.']}
    # Spieler
    go(False,act='a',you='now',acts=dict(i='-a',n='Haku',u='a',on=True),cal=cal,ask=[dict(k='tod',i='-a',n='Haku',s=1,f=2),dict(k='konz',i=4,n='Haku',dc=12)]);pg.wait_for_timeout(500);pg.screenshot(path='tests/out/n1.png')
    sent();B('Bonus').click();B('Reaktion').click();assert sent()==['!leiste akt -a b','!leiste akt -a r'];assert B('Bonus').get_attribute('aria-pressed')=='true'
    B('Würfeln').first.click();assert B('Würfeln').first.is_disabled();B('Vorteil',exact=True).click();assert sent()==['!leiste tod -a wurf','!leiste konz 4 vorteil']
    assert not B('Flächenschaden').is_visible();B('12. Mirtul').click();pg.wait_for_timeout(100);assert pg.get_by_text('Reise nach Nachtstein').is_visible() and not B('Reisetag').is_visible() and not pg.get_by_text('Datum setzen').is_visible();B('12. Mirtul').click()
    go(False,act='b',acts=dict(i='-a',n='Haku',u='',on=False));assert B('Reaktion').is_visible() and not B('Bonus').is_visible() and not pg.locator('.ask').is_visible()
    # SL
    go(True,acts=dict(i='-b',n='Hügelriese',u='r',on=True),cal=calg);B('12. Mirtul').click();pg.wait_for_timeout(100);pg.screenshot(path='tests/out/n2.png')
    sent();B('Tag ▶',exact=True).click();B('Reisetag').click();B('Neues Wetter').click();pg.get_by_label('Region').select_option('eis');pg.get_by_label('Monat').select_option('7');pg.get_by_label('Tag',exact=True).select_option('0');B('Übernehmen').click();assert sent()==['!leiste kal tag 1','!leiste kal reisetag','!leiste kal wetter','!leiste kal region eis','!leiste kal datum 0 7 1491']
    c2={k:v for k,v in calg.items() if k!='trip'};go(True,cal=c2);pg.get_by_label('Ziel').fill('Triboar');pg.get_by_label('Meilen').fill('200');B('Reise beginnen').click();assert sent()==['!leiste kal reise 200 24 Triboar']
    go(True,cal=dict(off=1));B('Kalender einrichten').click();pg.wait_for_timeout(50)
    if not pg.locator('.cal-pop').is_visible(): B('Kalender einrichten').click()
    B('Kalender starten').click();assert sent()==['!leiste kal datum 1 1 1491']
    B('Flächenschaden').click();pg.screenshot(path='tests/out/n3.png');pg.get_by_label('Schaden, z. B.').fill('8W6x');B('Würfeln und anwenden').click();assert sent()==[];pg.get_by_label('Schaden, z. B.').fill('8W6 + 2');pg.get_by_label('SG',exact=True).fill('17');B('Würfeln und anwenden').click();assert sent()==['!leiste flaeche 8W6+2 dex 17 halb normal']
    go(True,cal=calg,acts=dict(i='-b',n='Hügelriese',u='r',on=True));pg.locator('.card .rim').first.click();pg.wait_for_timeout(100);pg.screenshot(path='tests/out/n4.png');B('3 Erfolge').click();assert sent()==['!leiste tod -a s3'];pg.locator('.card .rim').first.click();B('2 Fehlschläge').click();assert sent()==['!leiste tod -a f1'];pg.locator('.card .rim').nth(1).click();pg.locator('.card-pop').get_by_role('button',name='Reaktion').click();assert sent()==['!leiste akt -b r']
    # Beute
    jn=[0]
    def J(o):
        jn[0]+=1;pg.evaluate(add,'INIJRN1:%d:1:1:%s:'%(jn[0],urllib.parse.quote(json.dumps(o),safe='')));pg.wait_for_timeout(120)
    loot=dict(coins=dict(pm=3,gm=1240,sm=85),names=['Haku','Kaly','Mira'],log=[dict(a='Pia',t=1.79e12,x='−50 GM'),dict(a='SL',t=1.79e12,x='Riesenzahn gefunden')],items=[dict(i=1,n='Heiltrank',c=4,x='',to=''),dict(i=2,n='Riesenzahn',c=1,x='etwa 50 GM wert',to=''),dict(i=3,n='Seil <b>15 m</b>',c=1,x='',to='Haku'),dict(i=4,n='Runenklinge',c=1,x='verflucht',to='',v=1)])
    dec=lambda x:json.loads(urllib.parse.unquote(x.split(' ')[-1]))['loot']
    B('Kampagnen-Journal').click();J(dict(all=1,set=[],loot=loot));B('Beute').click();pg.wait_for_timeout(100);sent();pg.screenshot(path='tests/out/n5.png');assert pg.get_by_text('Seil <b>15 m</b>').is_visible()
    pg.get_by_label('Gold eintragen').fill('50');J(dict(loot=loot));assert pg.get_by_label('Gold eintragen').input_value()=='50';B('Münzen aus der Kasse').click();x=sent();assert dec(x[0])=={'op':'geld','c':{'gm':-50}},x
    B('Münzen gleichmäßig').click();assert sent()==[];B('Münzen gleichmäßig').click();assert dec(sent()[0])=={'op':'teilen','n':3}
    pg.get_by_label('Gegenstand',exact=True).fill('Amulett');pg.get_by_label('Noch vor den').check();B('Hinzufügen',exact=True).click();x=dec(sent()[0]);assert x['n']=='Amulett' and x['v']==1,x
    it=pg.locator('.item');it.filter(has_text='Heiltrank').get_by_label('Wie viele').fill('2');it.filter(has_text='Heiltrank').get_by_label('Wer bekommt').select_option('Kaly');assert dec(sent()[0])=={'op':'gib','i':1,'to':'Kaly','c':2}
    it.filter(has_text='Riesenzahn').get_by_role('button').click();assert sent()==[];it.filter(has_text='Riesenzahn').get_by_role('button').click();assert dec(sent()[0])=={'op':'weg','i':2,'c':1}
    B('Spielern zeigen').click();assert dec(sent()[0])=={'op':'zeigen','i':4};B('Quests').click();assert pg.get_by_text('Noch keine Quests').is_visible();B('Beute').click();assert it.count()==4
    B('Journal schließen').click();B('Meine Leiste').click();pg.get_by_label('Aktionen zum Abhaken').uncheck();assert not pg.locator('.acts4').is_visible();pg.get_by_label('Aktionen zum Abhaken').check();assert pg.locator('.acts4').is_visible()
    assert not er,er;print('neu ok')
