from art import *
import art
U=T/(2*np.pi); cos,sin,pi=np.cos,np.sin,np.pi
def rim(r0,r1,**k): return steel(r0,r1,**k) if k else steel(r0,r1)
def metal(h,cols,k=1.,a=.45,b=.38):
    d,s,e=shade(h*N/2,k); return ramp(np.clip(d*a+e*b+big*.02,0,1),cols)+(s**55)[...,None]*.65,d,s
SILB=[(0,'0a0c12'),(.3,'3c4654'),(.55,'8893a3'),(.78,'d3dbe6'),(1,'ffffff')]
IRON=[(0,'050507'),(.35,'211f26'),(.65,'56525e'),(1,'c9c4d4')]
BRASS=[(0,'140a04'),(.3,'5b3613'),(.55,'a8742c'),(.8,'e5bd6c'),(1,'fff4d0')]
def tube(pts,rad,H,M,S=None,sv=None,tw=0):
    """Schlauch entlang einer Punktliste in Hoehenfeld zeichnen"""
    for i,(cx,cy) in enumerate(pts):
        r=rad[i] if hasattr(rad,'__len__') else rad
        x0,x1=int((cx-r+1)/2*N)-1,int((cx+r+1)/2*N)+2;y0,y1=int((cy-r+1)/2*N)-1,int((cy+r+1)/2*N)+2
        sl=(slice(max(y0,0),y1),slice(max(x0,0),x1)); dd=np.hypot(X[sl]-cx,Y[sl]-cy)/r
        z=np.where(dd<1,np.sqrt(np.clip(1-dd**2,0,1))*r+tw*np.sin(i*.35),0)+(0 if sv is None else sv[i])*(dd<1)
        up=z>H[sl]; H[sl]=np.where(up,z,H[sl]); M[sl]=np.maximum(M[sl],1-ss(.93,1.03,dd))
        if S is not None: S[sl]=np.where(up,i/len(pts),S[sl])
P=lambda r,t:(r*np.cos(t),r*np.sin(t))
Z=lambda:np.zeros((N,N),'f4')

def vines():
    H,M=Z(),Z(); t=np.linspace(0,2*pi,1500,endpoint=False)
    for k in range(3):
        ph=k*2*pi/3; r=.735+.036*np.cos(9*t+ph); tube(list(zip(*P(r,t))),.0135+.003*np.cos(5*t+ph),H,M,sv=.02+.014*np.sin(9*t+ph),tw=.0008)
    LH,LM,LS=Z(),Z(),Z(); rng=np.random.default_rng(5); vein=Z()
    for i in range(46):
        a=2*pi*(i+rng.uniform(-.3,.3))/46; r0=.745+rng.uniform(-.02,.03); ln=rng.uniform(.10,.165); an=a+rng.uniform(-.95,.95); bx,by=P(r0,a); dx,dy=np.cos(an),np.sin(an)
        u=((X-bx)*dx+(Y-by)*dy)/ln; v=(-(X-bx)*dy+(Y-by)*dx)/ln; w=.36*np.sin(pi*np.clip(u,0,1)**.8)*(1-.25*np.clip(u,0,1)); m=(np.abs(v)<w)&(u>0)&(u<1)
        z=.045+rng.uniform(0,.03)+.028*(1-np.exp(-np.abs(v)/.09))+.03*u-.05*u*u; vn=np.maximum(np.exp(-(v/.014)**2),.7*np.exp(-(np.abs(((u*7-np.abs(v)*5)%1)-.5)/.07)**2)*(np.abs(v)<w*.9))
        z=z-vn*.004; up=m&(z>LH); LH=np.where(up,z,LH); LS=np.where(up,rng.uniform(0,1),LS); vein=np.where(up,vn,vein); LM=np.maximum(LM,m)
    fl,fc=Z(),Z(); FH=Z()
    for i in range(7):
        a=2*pi*i/7+.2; cx,cy=P(.765,a); d=np.hypot(X-cx,Y-cy); q=np.arctan2(Y-cy,X-cx); rr=.052*(.72+.28*np.abs(np.cos(2.5*q+i))); m=d<rr
        fl=np.where(m,1,fl); FH=np.where(m,.12+.022*np.sin(pi*np.clip(d/rr,0,1))-.01*np.exp(-(np.cos(2.5*q+i)/.12)**2),FH); fc=np.where(d<.014,1,fc); FH=np.where(d<.014,.14+np.sqrt(np.clip(1-(d/.014)**2,0,1))*.012,FH)
    LM=G(LM.astype('f4'),.8)
    bark,d1,s1=metal(H+fine*.0009+scr*.0006,[(0,'0d0703'),(.4,'4a3017'),(.7,'8d6535'),(1,'d8b078')],a=.6,b=.2)
    d,s,e=shade(np.maximum(LH,.03)*N/2+fine*.25,.55); lf=ramp(np.clip(d*.75+LS*.28-.12+big*.03,0,1),[(0,'06210a'),(.35,'1b5a1e'),(.65,'4c9c2c'),(.88,'a5d34a'),(1,'eaf9a0')])*(1-.0*vein[...,None])+vein[...,None]*C('b8e070')*.18+(s**24)[...,None]*.18
    d,s,e=shade(FH*N/2,.6); bl=ramp(np.clip(d*.9+.1,0,1),[(0,'5a1040'),(.5,'d050a0'),(.85,'ffb0e0'),(1,'ffffff')])*(1-fc[...,None])+fc[...,None]*C('ffd84a')*(d*.6+.5)[...,None]
    ao=np.clip(1-(G(np.maximum(H,LH),14)-np.maximum(H,LH))*9,.35,1.1)[...,None]
    c=bark*(1-LM[...,None])+lf*LM[...,None]; c=c*ao; c=c*(1-fl[...,None])+bl*fl[...,None]; a=np.maximum(np.maximum(M,LM),fl); sh=shadow(a,20,.75)
    rng=np.random.default_rng(9); fly=[(rng.uniform(.72,.92),rng.uniform(0,2*pi),rng.uniform(0,1),rng.choice([-1,1])) for _ in range(18)]
    def fr(p):
        g=Z()
        for r,t0,ph,sg in fly:
            k=.5+.5*np.cos(2*pi*(2*p+ph)); x,y=P(r+.02*np.sin(2*pi*(p+ph)),t0+.12*sg*np.sin(2*pi*p+6*ph)); D=(X-x)**2+(Y-y)**2; g=np.maximum(g,k*(np.exp(-D/.00003)+.5*np.exp(-D/.0006)))
        return comp(np.clip(c,0,1),a,ramp(np.clip(g,0,1),[(0,'c8ff40'),(.6,'f0ff90'),(1,'ffffff')]),np.clip(g,0,1),sh)
    return fr

def shadowm():
    h,a=rim(.672,.755,seams=6); rn=runes(18,.69,.738,11,7); h=h-G(rn,2)*.012; c,d,s=metal(h,IRON); sh=shadow(a,24,.7); n1,n2=noise(1024,1.6,71),noise(1024,1.35,72); g1,g2=G(rn,2),G(rn,9)*2
    def fr(p):
        f=.6*polar(n1,U*3+.05*polar(n2,U*2,R-p),R*1.1-p)+.42*polar(n2,U*5,R*1.7-2*p); y=(R-.74)/.235; v=1.02-y*1.2+f*.38*(.3+y); al=ss(.12,.75,v)*ss(.70,.76,R)
        col=ramp(np.clip(v+f*.16,0,1.2)/1.2,[(0,'0a0214'),(.35,'2a0a52'),(.6,'6a24b8'),(.82,'c070ff'),(1,'f6e0ff')]); w=.55+.45*np.cos(2*pi*p+3*T); q=np.clip((g1+g2*.6)*w,0,1)
        pre,oa=comp(np.clip(c,0,1),a,col,al*.95,np.maximum(sh,G(cv2.resize(al,(512,512)),8).repeat(4,0).repeat(4,1)*.5))
        gc=ramp(g1*w,[(0,'8a30ff'),(1,'ffe8ff')]); return pre*(1-q[...,None])+gc*q[...,None],np.maximum(oa,q)
    return fr

def moon():
    a=ring(.672,.90); h=torus(.672,.70)*1.5+torus(.872,.90)*1.5+ring(.70,.872)*.008
    fil=np.abs(R-(.786+.055*cos(24*T))); fil2=np.abs(R-(.786-.055*cos(24*T))); lace=np.maximum(np.exp(-(fil/.0075)**2),np.exp(-(fil2/.0075)**2))*ring(.70,.872); q=(np.round(U*24))*2*pi/24
    dt=np.hypot(X-.786*cos(q),Y-.786*sin(q)); lace=np.maximum(lace,np.exp(-((dt-.022)/.006)**2)); h=h+lace*.016+(fine*.0002+scr*.0002)*a
    M=Z();GM=Z();face=Z()
    for i in range(8):
        t=2*pi*i/8-pi/2; cx,cy=P(.80,t); d=np.hypot(X-cx,Y-cy); m=d<.078; h=np.where(m,.012+.022*np.exp(-((d-.07)/.007)**2),h); a=np.maximum(a,1-ss(.076,.079,d)); M=np.maximum(M,m)
        ph=i/8; x=(X-cx)/.06; y=(Y-cy)/.06; e=np.sqrt(np.clip(1-y*y,0,1)); term=cos(2*pi*ph)*e; lit=(np.where(ph<=.5,x>term,x<-term) if i else np.zeros_like(x,bool))&(x*x+y*y<1)
        if i==4: lit=(x*x+y*y<1)
        h=np.where(lit,.03+.012*np.sqrt(np.clip(1-x*x-y*y,0,1))+big*.0012,h); GM=np.maximum(GM,lit)
    c,d,s=metal(h,SILB); ao=np.clip(1-(G(h,9)-h)*22,.3,1.1)[...,None]; dk=(ring(.70,.872)*(1-np.clip(lace*1.5,0,1))*(1-M))[...,None]; c=c*ao; c=c*(1-dk*.85)+dk*.85*(C('0b1c44')*(.6+d[...,None]*.7))
    f=(M*(1-GM))[...,None]*(h<.02)[...,None]; c=c*(1-f*.9)+f*.9*C('081230'); gm=G(GM.astype('f4'),1.2); c=c*(1-gm[...,None]*.75)+gm[...,None]*.75*(np.clip(d*.7+.35+big*.05,0,1)[...,None]*C('eaf4ff')); sh=shadow(a); g2=G(gm,16)
    rng=np.random.default_rng(4); st=[(rng.uniform(.71,.865),rng.uniform(0,2*pi),rng.uniform(0,1)) for _ in range(60)]
    def fr(p):
        w=.35+.65*(.5+.5*cos(T+pi/2-2*pi*p))**3; g=(gm*.5+g2*.9)*w
        for r,t,ph in st:
            k=max(0,np.cos(2*pi*(p+ph)))**4; x,y=P(r,t); i0,j0=int((y+1)/2*N),int((x+1)/2*N); sl=(slice(i0-22,i0+23),slice(j0-22,j0+23)); D=(X[sl]-x)**2+(Y[sl]-y)**2; g[sl]=np.maximum(g[sl],k*np.exp(-D/.000012)*(1-.8*gm[sl]))
        return comp(np.clip(c,0,1),a,ramp(np.clip(g,0,1),[(0,'5a9cff'),(.5,'c0deff'),(1,'ffffff')]),np.clip(g,0,1),sh)
    return fr

def thorns():
    H,M,S=Z(),Z(),Z(); t=np.linspace(0,2*pi,1500,endpoint=False); rng=np.random.default_rng(3)
    for k in range(4):
        ph=k*pi/2; r=.75+.045*np.cos(7*t+ph)+.012*np.sin(13*t+2*ph); tube(list(zip(*P(r,t))),.0125+.0035*np.sin(11*t+ph),H,M,sv=.02+.015*np.sin(7*t+ph),tw=.0012)
        for i in range(20):
            a=2*pi*(i+rng.uniform(-.3,.3))/20; rr=.75+.045*np.cos(7*a+ph)+.012*np.sin(13*a+2*ph); out=1 if rng.random()<.8 else -1; ln=rng.uniform(.07,.14) if out>0 else .035; sk=rng.uniform(-.5,.5); s=np.linspace(0,1,40)
            x,y=P(rr+out*ln*s,a+sk*ln*s**1.8*1.6); tube(list(zip(x,y)),.013*(1-s)**.8+.0012,H,M,sv=.022+0*s)
    a=M; c,d,s=metal(H+fine*.0007+scr*.0005,[(0,'060204'),(.35,'2a0c12'),(.6,'5e1c24'),(.82,'a84a48'),(1,'ffd0c0')],a=.55,b=.3); c*=np.clip(1-(G(H,12)-H)*12,.3,1.1)[...,None]
    core=np.exp(-((R-.75)/.05)**2)*(1-M); vein=np.exp(-(np.abs(noise(N,1.4,77))/.05)**2)*M; g0=G(vein,1.5); hal=np.exp(-((R-.76)/.07)**2); sh=shadow(a,20,.75); fl=noise(1024,1.5,78)
    def fr(p):
        w=np.clip(.5+.35*cos(2*pi*2*p)+.3*polar(fl,U*2,np.full_like(R,p)),.05,1.3); g=np.clip(g0*.8*w+core*.55*w+hal*.16*w,0,1)
        return comp(np.clip(c,0,1),a,ramp(np.clip(g,0,1),[(0,'b00010'),(.5,'ff1c28'),(1,'ff9a80')]),g,np.maximum(sh,hal*.35))
    return fr

def arcane():
    def lay(ang): 
        t=T-ang; return t
    def lin(D,w=.0032): return np.exp(-(D/w)**2)
    def poly_(t,n,r): q=wrap(t*n)/n; return np.abs(R*np.cos(q)-r*np.cos(pi/n))
    rn=runes(28,.80,.862,9,3); base=lin(R-.69)+lin(R-.70,.002)+lin(R-.785)+lin(R-.875)+lin(R-.888,.002)
    def fr(p):
        an=2*pi*p; M=cv2.getRotationMatrix2D((N/2-.5,N/2-.5),-360*p/28*4,1); r1=cv2.warpAffine(rn,M,(N,N),flags=cv2.INTER_LINEAR)
        g=base.copy(); t1=T+an/8*1; band=ring(.695,.965)
        for k in range(2): g+=lin(poly_(T-an/8+k*pi/8,8,.955 if 0 else .97),.0034)*(R>.888)*(R<.972)
        tk=np.abs(wrap((T+an/12)*72))/72*R; g+=np.exp(-(tk/.0022)**2)*ring(.70,.725); tk=np.abs(wrap((T+an/12)*12))/12*R; g+=np.exp(-(tk/.003)**2)*ring(.70,.785)
        q=(np.round((T-an/8)/(2*pi)*8))*2*pi/8+an/8; d=np.hypot(X-.93*cos(q),Y-.93*sin(q)); g+=lin(d-.036)+lin(d-.026,.002)+np.exp(-(d/.010)**2)*1.2
        g=np.maximum(g,r1*1.1); sm=cv2.resize(g,(1024,1024),interpolation=cv2.INTER_AREA); b1=cv2.resize(G(sm,3),(N,N)); b2=cv2.resize(G(sm,11),(N,N)); w=.75+.25*cos(3*T-2*an)
        al=np.clip((g+b1*.8+b2*1.0)*w,0,1); dark=np.clip(b2*1.8,0,.6)*1.0+ring(.68,.89)*.42
        return comp(np.zeros((N,N,3),'f4')+C('120a34'),np.clip(dark,0,.8),ramp(np.clip(g*w*.8+b1*.35,0,1),[(0,'5a22e8'),(.35,'9a5cff'),(.65,'70e0ff'),(1,'ffffff')]),al,np.zeros_like(R))
    return fr

def gears():
    r0,r1=.672,.772; sh0=None
    def gear(cx,cy,r,n,ang,w=.0):
        x,y=X-cx,Y-cy; d=np.hypot(x,y); t=np.arctan2(y,x)-ang; tooth=ss(-.35,.35,np.cos(n*t)); ro=r*(1+.0)+tooth*.017; m=(1-ss(-.002,.002,d-ro)); sp=(d>r*.42)&(d<r*.76)&(np.cos(5*t)<.55); m=m*(1-sp); m=m*ss(r*.14,r*.14+.003,d)
        h=(.018+.012*np.exp(-((d-r*.86)/.006)**2)+.014*np.exp(-((d-r*.27)/.012)**2)); return h,m
    def fr(p):
        an=2*pi*p; hb=torus(.672,.692)*1.4+ring(.692,.80)*.004; a=ring(.672,.80); H=hb+(fine*.0003+scr*.0003); t2=np.cos(96*(T-an*4/96)); a2=ring(.80,.806)+ (R>=.805)*(1-ss(.822,.825,R))*ss(-.35,.35,t2); H=H+ring(.79,.803)*.010; a=np.maximum(a,a2); col=Z()
        rv=(np.round(U*48))*2*pi/48; dd=np.hypot(X-.71*cos(rv),Y-.71*sin(rv)); H=H+np.sqrt(np.clip(1-(dd/.007)**2,0,1))*.009
        for i in range(12):
            q=2*pi*i/12; big_=i%2==0; r=.068 if big_ else .046; n=20 if big_ else 14; rc=.862 if big_ else .846; cx,cy=P(rc,q); h,m=gear(cx,cy,r,n,(1 if big_ else -1)*2*pi*p*(8/n if big_ else 8/n)); u=m>.5; H=np.where(u,h+.022+(.006 if big_ else 0),H); a=np.maximum(a,m); col=np.where(u,1 if big_ else 2,col)
            d=np.hypot(X-cx,Y-cy); H=np.where(d<.012,.05+np.sqrt(np.clip(1-(d/.012)**2,0,1))*.01,H); a=np.maximum(a,d<.012)
        d,s,e=shade(H*N/2,1.); t=np.clip(d*.45+e*.36+big*.03+fine*.012,0,1); c=ramp(t,BRASS); c=np.where((col==2)[...,None],ramp(t,[(0,'0c0503'),(.35,'5a2413'),(.6,'a8522c'),(.85,'eca070'),(1,'ffe6cc')]),c); c=np.where(((col==0)&(R<.79))[...,None],ramp(t,IRON)*1.15,c)
        ao=np.clip(1-(G(H,12)-H)*13,.3,1.1)[...,None]; c=c*ao+(s**50)[...,None]*.6; return comp(np.clip(c,0,1),a.astype('f4'),np.zeros((N,N,3),'f4')+C('ffd080'),(np.exp(-((R-.745)/.008)**2)*(.55+.45*cos(4*T-2*an))*.9).astype('f4'),shadow(a.astype('f4'),20,.7))
    return fr

def water():
    n1,n2=noise(1024,2.5,81),noise(1024,2.1,82); rng=np.random.default_rng(6); dr=[(rng.uniform(.70,.93),rng.uniform(0,2*pi),rng.uniform(.006,.016)) for _ in range(46)]
    def fr(p):
        sw=U+.55*(R-.7); f=.65*polar(n1,sw*4-2*p,R*.9)+.4*polar(n2,sw*6-2*p,R*1.4+.3); ed=.845+.05*polar(n1,U*3-p,np.full_like(R,.4))+.022*polar(n2,U*7-2*p,np.full_like(R,.1)); a=ss(.670,.676,R)*(1-ss(-.003,.003,R-ed)); sd=np.clip(np.minimum(R-.672,ed-R),0,1)
        h=.05*np.sqrt(np.clip(sd/.05,0,1))+f*.0085
        for r,t,z in dr:
            ph=t+2*pi*p*2; ph=t+2*pi*np.round(1)*p/1*1; x,y=P(r+.02*np.sin(3*t+2*pi*p),ph); d=np.hypot(X-x,Y-y); m=d<z; h=np.where(m&(R>ed-.01),np.sqrt(np.clip(1-(d/z)**2,0,1))*z*1.2,h); a=np.maximum(a,1-ss(z*.93,z*1.05,d))
        d,s,e=shade(h*N/2,1.); v=np.clip(d*.42+e*.25+f*.07+.08,0,1); foam=np.exp(-(np.abs(R-ed+.012)/.013)**2)*ss(-.6,.9,polar(n2,U*12-3*p,R*4))+np.exp(-(np.abs(f-1.05)/.07)**2)*.5
        c=ramp(v,[(0,'02183a'),(.28,'06508c'),(.52,'1a93c8'),(.75,'6fd6ee'),(1,'eaffff')])+(s**45)[...,None]*1.0; c=c*(1-np.clip(foam,0,1)[...,None]*.8)+np.clip(foam,0,1)[...,None]*.8*C('f4ffff'); a=a.astype('f4')
        return comp(np.clip(c,0,1),a*.96,np.zeros((N,N,3),'f4')+C('9ff0ff'),(np.exp(-((R-.684)/.008)**2)*.6).astype('f4'),shadow(a,20,.65))
    return fr

def acid():
    h0,a0=rim(.672,.738,rivets=16); c0,_,_=metal(h0,[(0,'060806'),(.35,'20301c'),(.65,'56703c'),(1,'d0e8a0')]); n1=noise(1024,2.5,91);n2=noise(1024,1.9,92); rng=np.random.default_rng(12); bb=[(rng.uniform(.75,.80),rng.uniform(0,2*pi),rng.uniform(.012,.036),rng.uniform(0,1)) for _ in range(52)]
    def fr(p):
        q=.5*polar(n1,U*3+p,R*1.-p)+.4*polar(n2,U*5-p,R*1.6-p); y=(R-.74)/.225; mist=ss(.1,1.,1.0-y*1.05+q*.34)*ss(.69,.75,R)*.8; ed=.79+.022*polar(n1,U*4+p,np.full_like(R,.2)); goo=ss(.725,.732,R)*(1-ss(-.003,.003,R-ed)); sd=np.clip(np.minimum(R-.728,ed-R),0,1); H=.035*np.sqrt(np.clip(sd/.03,0,1))+q*.002; A=goo.copy(); B=Z()
        for r,t,z,ph in bb:
            k=(p+ph)%1; zz=z*min(1,k*2.2)*(1 if k<.92 else (1-k)/.08); 
            if zz<.002: continue
            x,yy=P(r+.13*k**1.3,t+.06*np.sin(2*pi*(k+ph))); i0,j0,w=int((yy+1)/2*N),int((x+1)/2*N),int(zz*N/2)+4; sl=(slice(max(i0-w,0),i0+w),slice(max(j0-w,0),j0+w)); d=np.hypot(X[sl]-x,Y[sl]-yy)/zz; m=d<1; H[sl]=np.where(m,.03+np.sqrt(np.clip(1-d*d,0,1))*zz,H[sl]); A[sl]=np.maximum(A[sl],(1-ss(.93,1.04,d))*.92); B[sl]=np.maximum(B[sl],np.where(m,d**3,0))
        d,s,e=shade(H*N/2,1.); c=ramp(np.clip(d*.6+e*.2+q*.05+B*.22,0,1),[(0,'0a2a02'),(.3,'2f7d06'),(.58,'74d012'),(.82,'cdf84a'),(1,'ffffd8')])+(s**60)[...,None]*1.1
        mc=ramp(np.clip(mist+q*.12,0,1),[(0,'123c04'),(.5,'3f9010'),(1,'b8f040')]); a=np.maximum(a0,mist); base=c0*a0[...,None]+mc*(1-a0[...,None]); base=base*(1-A[...,None])+c*A[...,None]; a=np.maximum(a,A)
        return comp(np.clip(base,0,1),a,np.zeros((N,N,3),'f4')+C('d8ff60'),(np.exp(-((R-.745)/.02)**2)*.25).astype('f4'),shadow(np.maximum(a0,A),20,.7))
    return fr

def sun():
    H,a=Z(),ring(.672,.765); H=torus(.672,.698)*1.5+torus(.739,.765)*1.5+ring(.698,.739)*.01; q=(np.round(U*32))*2*pi/32; d=np.hypot(X-.7185*cos(q),Y-.7185*sin(q)); H=H+np.sqrt(np.clip(1-(d/.0125)**2,0,1))*.016
    for n,rl,w,off,wav in((16,.965,.072,0,0),(16,.915,.06,pi/16,1)):
        t=wrap((T-off+(.030*np.sin((R-.76)*48) if wav else 0))*n)/n*R; u=(R-.755)/(rl-.755); hw=w*np.clip(1-u,0,1)**(1. if not wav else .8)*.95; m=(np.abs(t)<hw)&(u>0)&(u<1); z=.03*(1-np.abs(t)/np.maximum(hw,1e-4))*(1-u*.6)+(.012 if not wav else .002); up=m&(z>H); H=np.where(up,z,H); a=np.maximum(a,m)
    a=G(a.astype('f4'),1.); c,d,s=metal(H+(fine*.0003+scr*.0002),[(0,'2a1002'),(.25,'8a4a08'),(.5,'dd9a1c'),(.75,'ffd85a'),(1,'fffbe0')],a=.5,b=.36); c*=np.clip(1-(G(H,10)-H)*14,.4,1.1)[...,None]; sh=shadow(a,20,.65); n1=noise(1024,1.6,95); rays=noise(4096,1.0,96,1024)[:1] if 0 else None
    def fr(p):
        f=polar(n1,U*4,np.full_like(R,p)); g=polar(n1,U*9,np.full_like(R,.5+p)); ray=np.clip(.55+.3*f+.22*g,0,1.3)*np.exp(-np.clip(R-.76,0,1)/.12)*ss(.70,.77,R); sw=np.exp(-(wrap(2*(T-pi*p))/.35)**2)*a*(s**4); gl=np.clip(ray*.62*(1-a*.65)+sw*.6+np.exp(-((R-.7185)/.014)**2)*.35,0,1)
        return comp(np.clip(c,0,1),a,ramp(np.clip(gl*1.2,0,1),[(0,'ff9010'),(.5,'ffd040'),(1,'fffce8')]),gl,np.maximum(sh,ray*.25))
    return fr

def lava():
    from scipy.spatial import cKDTree
    rng=np.random.default_rng(21); m=420; rr=rng.uniform(.62,1.0,m);tt=rng.uniform(0,2*pi,m); tr=cKDTree(np.c_[rr*cos(tt),rr*sin(tt)]); wx=X+.010*noise(N,1.6,22);wy=Y+.010*noise(N,1.6,23); (D,I)=tr.query(np.c_[wx.ravel(),wy.ravel()],k=2,workers=2); D=D.reshape(N,N,2).astype('f4');I=I.reshape(N,N,2)[...,0]; e=D[...,1]-D[...,0]; rc=np.hypot(tr.data[I][...,0],tr.data[I][...,1]).astype('f4') if 0 else rr[I].astype('f4')
    a=((rc<.895)&(R>.672)).astype('f4'); a=G(a,1.2); lv=rng.uniform(0,1,m)[I].astype('f4'); sd=np.clip(R-.672,0,1); H=ss(0,.028,e)*(.030+.022*lv)+big*.003+fine*.0009; H=H*ss(0,.02,sd)
    d,s,en=shade(H*N/2,.9); c=ramp(np.clip(d*.75+en*.12+big*.03-.04,0,1),[(0,'050304'),(.35,'221c1e'),(.65,'55484a'),(.88,'9c8c88'),(1,'e8dcd4')])+(s**30)[...,None]*.15; cr=np.exp(-(e/.0095)**2)*a; g2=G(cr,7);g3=G(cr,26); fl=noise(1024,1.5,24); sh=shadow(a,24,.7); c=c+(g2*.9)[...,None]*C('ff5a10')*.55
    rng=np.random.default_rng(8); em=[(rng.uniform(.70,.86),rng.uniform(0,2*pi),rng.uniform(0,1),rng.uniform(.003,.006)) for _ in range(50)]
    def fr(p):
        w=np.clip(.72+.28*polar(fl,U*3+p,R*1.5-p)+.12*cos(2*pi*p),.2,1.3); g=np.clip((cr*1.1+g2*.7+g3*.5)*w,0,1); hot=np.clip(cr*w+g2*.25,0,1)
        for r,t,ph,z in em:
            k=(p+ph)%1; x,y=P(r+.12*k,t+.08*np.sin(2*pi*k+6*ph)); i0,j0=int((y+1)/2*N),int((x+1)/2*N); sl=(slice(max(i0-30,0),i0+31),slice(max(j0-30,0),j0+31)); q=np.exp(-((X[sl]-x)**2+(Y[sl]-y)**2)/(z*z))*np.sin(pi*k); g[sl]=np.maximum(g[sl],q);hot[sl]=np.maximum(hot[sl],q*.8)
        return comp(np.clip(c,0,1),a,ramp(hot,[(0,'e01c00'),(.4,'ff5a08'),(.75,'ffc030'),(1,'fffbd0')]),g,sh)
    return fr
art.D.clear(); art.D.update({'07_Waldranken':vines,'08_Schattenmagie':shadowm,'09_Silbermond':moon,'10_Blutdornen':thorns,'11_Arkaner_Zirkel':arcane,'12_Zahnradwerk':gears,'13_Wasserstrudel':water,'14_Giftblasen':acid,'15_Sonnenkrone':sun,'16_Lavagestein':lava})
if __name__=='__main__':
    import subprocess
    k=[x for x in art.D if int(x[:2])==int(sys.argv[1])][0]; f=art.D[k](); cv2.imwrite(f'{k}.png',cv2.cvtColor(done(*f(.12)),cv2.COLOR_RGBA2BGRA))
    if len(sys.argv)>2:
        pr=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgba','-s','1024x1024','-r','24','-i','-','-c:v','libvpx-vp9','-pix_fmt','yuva420p','-crf','30','-b:v','0','-row-mt','1','-cpu-used','4','-auto-alt-ref','0','-an',f'{k}.webm'],stdin=subprocess.PIPE)
        for i in range(F): pr.stdin.write(done(*f(i/F)).tobytes())
        pr.stdin.close(); assert pr.wait()==0
    print(k,'ok')
