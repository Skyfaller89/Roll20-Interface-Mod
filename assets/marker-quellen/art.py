import numpy as np, cv2, sys
from scipy.ndimage import gaussian_filter as G, distance_transform_edt as edt
N=2048; OUT=1024; F=72
ax=(np.arange(N)+.5)/N*2-1; X,Y=np.meshgrid(ax,ax); X=X.astype('f4');Y=Y.astype('f4')
R=np.hypot(X,Y); T=np.arctan2(Y,X)
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def noise(n,beta,seed,m=None):
    m=m or n; r=np.random.default_rng(seed); f=np.hypot(np.fft.fftfreq(n)[:,None]*n,np.fft.rfftfreq(m)[None]*m); f[0,0]=1
    s=np.fft.irfft2(np.fft.rfft2(r.standard_normal((n,m)))*f**(-beta),s=(n,m)); s-=s.mean(); return (s/s.std()).astype('f4')
def polar(tex,u,v): # tileable sample, u angular, v radial in periods
    h,w=tex.shape; return cv2.remap(tex,((u%1)*w).astype('f4'),((v%1)*h).astype('f4'),cv2.INTER_LINEAR,borderMode=cv2.BORDER_WRAP)
C=lambda h:np.array([int(h[i:i+2],16)/255 for i in(0,2,4)],'f4')
def ramp(x,stops):
    p=[s[0] for s in stops]; c=np.array([C(s[1]) for s in stops]); return np.stack([np.interp(x,p,c[:,i]) for i in range(3)],-1).astype('f4')
L=np.array([-.5,-.62,.6]);L/=np.linalg.norm(L)
def shade(h,k,seed=0):
    """Metall/Stein aus Hoehenfeld: diffus, Glanz, Umgebungsspiegelung"""
    gy,gx=np.gradient(h); nx,ny=-gx*k,-gy*k; nz=1/np.sqrt(nx*nx+ny*ny+1); nx*=nz;ny*=nz
    d=np.clip(nx*L[0]+ny*L[1]+nz*L[2],0,1); H=L+np.array([0,0,1]);H/=np.linalg.norm(H)
    s=np.clip(nx*H[0]+ny*H[1]+nz*H[2],0,1)
    env=.5+.5*np.sin(5.2*ny+2.3*nx+1.2)*(1-nz*.35)
    return d,s,env
def ring(r0,r1,edge=.012): return ss(r0-.002,r0+.002,R)*(1-ss(r1-.002,r1+.002,R))
def torus(r0,r1): m=(r0+r1)/2;w=(r1-r0)/2; return np.sqrt(np.clip(1-((R-m)/w)**2,0,1))*w
def lines(segs,w):
    im=np.zeros((N,N),'u1')
    for s in segs:
        p=((np.array(s)+1)/2*N*16).round().astype(np.int32); cv2.polylines(im,[p.reshape(-1,1,2)],False,255,w,cv2.LINE_AA,4)
    return im.astype('f4')/255
RUN=[[[(0,0),(0,1)],[(0,.1),(.6,.4)],[(0,.45),(.6,.75)]],[[(0,0),(0,1)],[(0,0),(.6,.3),(.6,1)]],[[(0,0),(0,1)],[(0,.25),(.5,.5),(0,.75)]],
[[(0,0),(0,1)],[(0,0),(.55,.22),(0,.45),(.6,1)]],[[(.55,0),(0,.5),(.55,1)]],[[(0,0),(.6,1)],[(.6,0),(0,1)]],[[(0,0),(0,1)],[(.6,0),(.6,1)],[(0,.3),(.6,.7)]],
[[(.3,0),(.3,1)],[(0,.3),(.6,.7)]],[[(.3,0),(.3,1)],[(0,.3),(.3,0),(.6,.3)]],[[(0,0),(0,1)],[(0,0),(.3,.25),(0,.5),(.3,.75),(0,1)]],[[(.3,0),(.6,.3),(.3,.6),(0,.3),(.3,0)],[(.3,.6),(0,1)],[(.3,.6),(.6,1)]],[[(0,0),(0,1)],[(0,0),(.6,.45),(0,.0)],[(.6,.45),(.6,1)]]]
def runes(n,r0,r1,w,seed=1):
    rng=np.random.default_rng(seed);segs=[];h=r1-r0
    for i in range(n):
        a=2*np.pi*(i+.5)/n
        for st in RUN[(i*5+seed)%len(RUN)]:
            q=[]
            for x,y in st:
                u=(x-.3)*h*.95; r=r1-y*h; q.append((r*np.cos(a)-u*np.sin(a),r*np.sin(a)+u*np.cos(a)))
            segs.append(q)
    return lines(segs,w)
def comp(rgb,a,glow,ga,shadow):
    """rgb/a = Koerper, glow = Leuchten darueber, shadow = weicher Schatten; Rueckgabe unpremultipliziert"""
    A=a[...,None]; pre=rgb*A; oa=a
    pre=pre; oa=oa+shadow*(1-oa)
    g=ga[...,None]; pre=glow*g+pre*(1-g*.75); oa=ga+oa*(1-ga)
    return pre,oa
def done(pre,oa):
    p=cv2.resize(np.dstack([pre,oa]).astype('f4'),(OUT,OUT),interpolation=cv2.INTER_AREA)
    hole=ss(.655,.672,cv2.resize(R,(OUT,OUT),interpolation=cv2.INTER_AREA)); lim=1-ss(.975,1,cv2.resize(R,(OUT,OUT)))
    p*= (hole*lim)[...,None]; a=np.clip(p[...,3],0,1); rgb=np.clip(p[...,:3]/np.maximum(a,1e-4)[...,None],0,1)
    return (np.dstack([rgb,a])*255+.5).astype('u1')
fine=noise(N,.9,3); big=noise(N,1.7,4); scr=polar(noise(1024,.35,5),T/(2*np.pi)*1,R*9)
def shadow(a,s=22,k=.6): return G(cv2.resize(a,(512,512)),s/4).repeat(4,0).repeat(4,1)*k
wrap=lambda d:(d+np.pi)%(2*np.pi)-np.pi

# ---------- 1 Runengold ----------
def gold():
    band=ring(.70,.90); rn=runes(24,.755,.845,17)
    h=torus(.672,.725)*1.5+torus(.875,.93)*1.6+band*.02
    beads=np.zeros_like(R)
    for r,n,b in((.738,96,.0085),(.862,112,.0085)):
        a=np.round(T/(2*np.pi)*n)*2*np.pi/n; d=np.hypot(X-r*np.cos(a),Y-r*np.sin(a)); beads=np.maximum(beads,np.sqrt(np.clip(1-(d/b)**2,0,1))*b*1.6)
    h=h+beads-G(rn,3)*.016+ (fine*.00035+scr*.0003)*band
    gems=np.zeros_like(R);gmask=np.zeros_like(R)
    for i in range(4):
        a=i*np.pi/2+np.pi/4; d=np.hypot(X-.90*np.cos(a),Y-.90*np.sin(a)); h=np.maximum(h,np.sqrt(np.clip(1-(d/.068)**2,0,1))*.06+.02*(d<.068))
        g=d<.044; gmask=np.maximum(gmask,1-ss(.042,.046,d)); h=np.where(g,.045+np.sqrt(np.clip(1-(d/.05)**2,0,1))*.04,h)
    a=np.maximum(ring(.672,.93),0)
    for i in range(4):
        q=i*np.pi/2+np.pi/4; a=np.maximum(a,1-ss(.066,.069,np.hypot(X-.90*np.cos(q),Y-.90*np.sin(q))))
    d,s,e=shade(h*N/2,1.0); ao=np.clip(1-(G(h,14)-h)*14,.25,1.1)
    t=np.clip(d*.45+e*.38+G(big,1)*.02+.02,0,1)
    c=ramp(t,[(0,'1c0d03'),(.25,'5a3208'),(.5,'b9791b'),(.72,'f0bf4a'),(1,'fff3c0')])*ao[...,None]+(s**60)[...,None]*C('fff2cf')*.8
    dark=ring(.728,.872)*(1-(beads>0))*(1-gmask); c=c*(1-dark[...,None]*.72)+dark[...,None]*.72*c*C('4a3a58')
    gc=ramp(np.clip(d*.6+e*.35,0,1),[(0,'1a0205'),(.4,'8d0a1b'),(.75,'f03040'),(1,'ffc0b0')])+(s**90)[...,None]
    c=c*(1-gmask[...,None])+gc*gmask[...,None]; sh=shadow(a); g1=G(rn,2);g2=G(rn,11)*2.2;g3=G(rn,30)*2
    def fr(p):
        w=.38+.62*(.5+.5*np.cos(2*(T-2*np.pi*p/2*1)))**2 if False else .4+.6*(.5+.5*np.cos(T*2-2*np.pi*p))**2
        gl=np.clip((g1*1.1+g2*.55+g3*.35)*w,0,1); sw=np.exp(-(wrap(T-2*np.pi*p)/.12)**2)*a*(s**6)*.6
        cc=c+sw[...,None]
        return comp(np.clip(cc,0,1),a,ramp(np.clip(g1*w+g2*.2,0,1),[(0,'ff7a10'),(.6,'ffc040'),(1,'fffbe0')]),gl,sh)
    return fr

# ---------- Kristalle ----------
def shards(n,seed,rin,lmin,lmax,wd):
    rng=np.random.default_rng(seed); h=np.zeros_like(R);a=np.zeros_like(R);idn=np.zeros_like(R);fac=np.zeros_like(R)
    for i in rng.permutation(n):
        an=2*np.pi*(i+rng.uniform(-.25,.25))/n; tilt=rng.uniform(-.38,.38); ln=rng.uniform(lmin,lmax)*(1.25 if i%6==0 else 1); w=wd*rng.uniform(.7,1.25)
        bx,by=rin*np.cos(an),rin*np.sin(an); dx,dy=np.cos(an+tilt),np.sin(an+tilt)
        u=(X-bx)*dx+(Y-by)*dy; v=-(X-bx)*dy+(Y-by)*dx
        hw=np.minimum(w*(.75+.25*np.clip(u/(ln*.6),0,1)),np.clip((ln-u)*w/(ln*.36),0,None)); m=(np.abs(v)<hw)&(u>-.03)
        off=rng.uniform(-.35,.35); rid=v/np.maximum(hw,1e-5)
        f=np.where(rid<off-.35,0,np.where(rid<off+.3,1,2)); lum=np.array([rng.uniform(.62,.95),rng.uniform(.38,.66),rng.uniform(.1,.35)])[f.astype(int)]
        if dx+dy>0: lum=1.02-lum
        lum=lum+.18*u/ln+.10*np.where((u>ln*.64),1,0)
        edge=np.exp(-(np.abs(np.abs(rid)-1)/.07)**2)+.8*np.exp(-((rid-off+.35)/.035)**2)+.6*np.exp(-((rid-off-.3)/.035)**2)
        fac=np.where(m,lum+edge*.35,fac); a=np.where(m,1,a); idn=np.where(m,u/ln,idn)
    return fac,G(a.astype('f4'),1.1),idn
def ice():
    f1,a1,u1=shards(34,7,.70,.12,.2,.034); f2,a2,u2=shards(44,11,.685,.06,.11,.028)
    f=np.where(a2>.5,f2,f1);a=np.maximum(a1,a2);u=np.where(a2>.5,u2,u1)
    b=ring(.672,.712); hb=torus(.672,.712)*1.5+fine*.0011*b; d,s,e=shade(hb*N/2,1.); fb=d*.55+e*.35+.05
    f=f*(1-b)+fb*b; a=np.maximum(a,b)
    f=f+big*.045+np.clip(fine,1.4,3)*.035-.05
    veins=np.exp(-(np.abs(noise(N,1.45,21))/.035)**2)*.22*(1-b); f=f+veins
    c=ramp(np.clip(f,0,1.15)/1.15,[(0,'04142e'),(.22,'0b3f78'),(.45,'2487c4'),(.68,'7fd0f2'),(.88,'dcf6ff'),(1,'ffffff')])+(b*s**50)[...,None]
    core=G(np.exp(-((R-.715)/.035)**2)*a,4); sh=shadow(a,20,.75); rng=np.random.default_rng(2)
    st=[(rng.uniform(.70,.90),rng.uniform(-np.pi,np.pi),rng.uniform(0,1),rng.uniform(.6,1.3)) for _ in range(16)]
    def fr(p):
        pu=.55+.45*np.cos(2*np.pi*p); w=.5+.5*np.cos(3*T+2*np.pi*p); gl=core*(.35+.35*pu+.25*w)
        for r,t,ph,z in st:
            k=max(0,np.cos(2*np.pi*(p-ph)))**10
            if k<.02: continue
            x,y=X-r*np.cos(t),Y-r*np.sin(t); gl=np.maximum(gl,k*np.clip(np.exp(-(np.abs(x)/(.032*z)+np.abs(y)/.0035))+np.exp(-(np.abs(y)/(.032*z)+np.abs(x)/.0035))+np.exp(-(x*x+y*y)/.00008),0,1))
        return comp(np.clip(c*(.94+.1*pu),0,1),a,ramp(np.clip(gl,0,1),[(0,'39b6ff'),(.5,'9fe6ff'),(1,'ffffff')]),np.clip(gl,0,1),sh)
    return fr

# ---------- 3 Sturm ----------
def steel(r0,r1,seams=0,rivets=0):
    m=ring(r0,r1); h=torus(r0,r0+.022)*1.4+torus(r1-.022,r1)*1.4+m*.012+(scr*.0005+fine*.0003)*m
    if seams:
        a=np.abs(wrap(T*seams))/seams; h=h-np.exp(-(a*R/.0045)**2)*.012*m
    if rivets:
        rr=(r0+r1)/2; q=(np.round(T/(2*np.pi)*rivets-.5)+.5)*2*np.pi/rivets; dd=np.hypot(X-rr*np.cos(q),Y-rr*np.sin(q)); h=h+np.sqrt(np.clip(1-(dd/.015)**2,0,1))*.02
    return h,m
def storm():
    h,a=steel(.672,.765,8,8); d,s,e=shade(h*N/2,1.)
    c=ramp(np.clip(d*.42+e*.36+big*.02,0,1),[(0,'05070c'),(.3,'1d2a3a'),(.55,'45596f'),(.78,'93abc2'),(1,'f2fbff')])+(s**50)[...,None]*.7
    sh=shadow(a,26,.7); tx=[noise(1024,1.55,s) for s in(31,32,33,34)]; u=T/(2*np.pi)
    halo=np.exp(-((R-.80)/.085)**2)
    def fr(p):
        g=np.zeros_like(R);soft=np.zeros_like(R)
        for i,t in enumerate(tx):
            base=.80+.022*i; amp=.028+.008*i
            q=polar(t,u+(p if i%2 else -p),np.full_like(R,.13*i+p)); q2=polar(t,u*3,np.full_like(R,.6+p*(2 if i%2 else 1)))
            D=np.abs(R-(base+amp*q+.011*q2)); inten=.45+.55*(.5+.5*np.cos(T*(i+1)+2*np.pi*(p*(1 if i%2 else -1)+i*.27)))
            g+=np.exp(-(D/.0042)**2)*inten*1.3; soft+=.010/(D+.012)*inten*.42*np.exp(-((R-.84)/.1)**2)
        fl=.8+.2*np.cos(2*np.pi*3*p); G1=np.clip(g+soft*.8*fl+halo*.18,0,1)*ss(.665,.70,R); dark=np.clip(soft*.55+halo*.55,0,.8)
        lit=np.clip(soft*a,0,1)[...,None]*C('66b8ff')*.6
        return comp(np.clip(c+lit,0,1),a,ramp(np.clip(g*.75+soft*.35,0,1),[(0,'1238c8'),(.3,'2f80ff'),(.6,'8fdcff'),(1,'ffffff')]),G1,np.maximum(sh,dark))
    return fr

# ---------- 4 Drachenkralle ----------
def dragon():
    h,a=steel(.672,.775); sc=np.zeros_like(R)
    n=54; rw=.034
    for k in range(3):
        r=.70+.026*k; q=(np.round(T/(2*np.pi)*n-(k%2)*.5)+(k%2)*.5)*2*np.pi/n; dd=np.hypot(X-r*np.cos(q),Y-r*np.sin(q))/rw
        z=np.where(dd<1,.014*(1-dd**2)+.010*(R-r)/rw+.006*(3-k),0); sc=np.maximum(sc,z)
    h=torus(.672,.690)*1.3+torus(.757,.775)*1.5+np.where((R>.688)&(R<.759),sc,0)
    horn=np.zeros_like(R);hm=np.zeros_like(R);tt=np.zeros_like(R)
    for i in range(12):
        an=2*np.pi*i/12; big_=i%3==0; ln=.215 if big_ else .13; w=.036 if big_ else .025
        for s in np.linspace(0,1,70):
            ang=an+(.26 if big_ else .16)*s**1.6; r=.755+ln*s*(1-.12*s); rad=w*(1-s)**.75+.0015
            cx,cy=r*np.cos(ang),r*np.sin(ang); x0,x1=[int((v+1)/2*N) for v in(cx-rad,cx+rad)];y0,y1=[int((v+1)/2*N) for v in(cy-rad,cy+rad)]
            sl=(slice(max(y0-1,0),y1+2),slice(max(x0-1,0),x1+2)); dd=np.hypot(X[sl]-cx,Y[sl]-cy)/rad; z=np.sqrt(np.clip(1-dd**2,0,1))*rad*1.1
            z=z*(1+.06*np.sin(s*70)); up=z>horn[sl]; horn[sl]=np.where(up,z,horn[sl]); tt[sl]=np.where(up,s,tt[sl]); hm[sl]=np.maximum(hm[sl],1-ss(.95,1.05,dd))
    H=np.maximum(h,horn+.012*(horn>0))+fine*.0004+scr*.0002; a=np.maximum(a,hm)
    d,s,e=shade(G(H,.8)*N/2,1.); ao=np.clip(1-(G(H,12)-H)*16,.3,1.1)
    t=np.clip(d*.5+e*.3+big*.03,0,1)
    cs=ramp(t,[(0,'0a0203'),(.3,'3a0709'),(.55,'8c1512'),(.78,'d8482a'),(1,'ffd9a8')]); cm=ramp(t,[(0,'0a0705'),(.3,'3b2a18'),(.55,'8a6636'),(.8,'dcb876'),(1,'fff6dc')])
    ch=ramp(np.clip(t+tt*.12-.05,0,1),[(0,'0b0a0c'),(.35,'35302f'),(.6,'83786a'),(.82,'d8ccb0'),(1,'fffdf2')])
    mb=((R>.688)&(R<.759)).astype('f4')[...,None]; hh=(hm*(horn+.012>h))[...,None]
    c=(cs*mb+cm*(1-mb))*(1-hh)+ch*hh; c=c*ao[...,None]+(s**55)[...,None]*.6
    crack=G(((R>.692)&(R<.755)&(sc<.0135)).astype('f4'),1.2)*(1-hh[...,0]); g2=G(crack,9); sh=shadow(a,22,.7)
    fl=noise(1024,1.3,8)
    def fr(p):
        w=np.clip(.55+.3*polar(fl,T/(2*np.pi),np.full_like(R,p))+.25*np.cos(2*np.pi*p),.1,1.2); gl=np.clip((crack*.95+g2*.75)*w,0,1)
        return comp(np.clip(c,0,1),a,ramp(np.clip(crack*w,0,1),[(0,'ff2a08'),(.6,'ff9a20'),(1,'fff0b0')]),gl,sh)
    return fr

# ---------- 5 Flammen ----------
def fire():
    h,a=steel(.672,.73,12); d,s,e=shade(h*N/2,1.)
    c=ramp(np.clip(d*.42+e*.32,0,1),[(0,'070403'),(.4,'33221a'),(.7,'7d5a3c'),(1,'ffdca0')])+(s**50)[...,None]*.5; sh=shadow(a,22,.7)
    n1=noise(1024,1.35,41);n2=noise(1024,1.15,42);u=T/(2*np.pi)
    def fr(p):
        sw=.018*polar(n2,u*2,R*1.2-p); f=.62*polar(n1,u*4+sw,R*1.9-2*p)+.4*polar(n2,u*6-sw,R*2.6-3*p)
        y=(R-.71)/.255; v=1.12-y*1.25+f*.34*(.35+y); v=np.where(R<.70,v*ss(.672,.70,R),v)
        al=ss(.18,.42,v); col=ramp(np.clip(v,0,1.25)/1.25,[(0,'3a0500'),(.25,'a51402'),(.45,'f04a06'),(.65,'ff9a14'),(.85,'ffe060'),(1,'fffbe0')])
        lit=(a*.35)[...,None]*C('ff7a20')*(.8+.2*np.cos(4*np.pi*p)); al=al*(1-.55*a)
        smoke=np.clip(G(cv2.resize(al,(512,512)),7),0,1).repeat(4,0).repeat(4,1)*.55
        return comp(np.clip(c+lit,0,1),a,col,al,np.maximum(sh,smoke))
    return fr

# ---------- 6 Riesenstein ----------
def stone():
    rn=runes(16,.745,.865,24,4); b=noise(N,1.55,61); r1=.925+.008*polar(noise(1024,2.0,62),T/(2*np.pi)*2,np.full_like(R,.3)); r0=.675
    a=ss(r0-.002,r0+.002,R)*(1-ss(r1-.003,r1+.003,R)); sd=np.minimum(R-r0,r1-R); prof=ss(0,.045,sd)*.045
    K=8; aa=np.abs(wrap(T*K))/K*R; wob=.004*polar(noise(1024,1.2,63),R*2,T/(2*np.pi)); seam=np.exp(-((aa+wob)/.007)**2)
    cr=np.exp(-(np.abs(noise(N,1.6,64))/.022)**2)*ss(.2,1.2,noise(N,1.8,65))
    pits=np.clip(noise(N,.75,66)-1.3,0,3)
    h=prof+b*.0042+fine*.0011-pits*.0016-seam*.028-cr*.011-G(rn,4)*.026+ring(.70,.712)*-.007+ring(.892,.904)*-.007
    d,s,e=shade(h*N/2,.9); ao=np.clip(1-(G(h,10)-h)*24,.2,1.15)
    t=np.clip(d*.92+b*.035+big*.02-.05,0,1); c=ramp(t,[(0,'0c0f14'),(.3,'323a44'),(.6,'717b84'),(.85,'b9c0c2'),(1,'eef2f0')])*ao[...,None]
    snow=ss(.35,.8,-Y/R*.75+b*.28+prof*8-.25)*ss(.03,.05,prof)*(1-G(rn,6)*1.5).clip(0,1)*(1-seam); c=c*(1-snow[...,None]*.8)+snow[...,None]*.8*(np.clip(d*.5+.55,0,1)[...,None]*C('eaf6ff'))
    g1=G(rn,2.5);g2=G(rn,12)*2.;g3=G(rn,34)*2.; sh=shadow(a,26,.75); cg=cr*a*.5
    def fr(p):
        w=.35+.65*(.5+.5*np.cos(T-2*np.pi*p))**2; gl=np.clip((g1*1.05+g2*.5+g3*.4+cg*.6)*w,0,1)
        return comp(np.clip(c,0,1),a,ramp(np.clip(g1*w+g2*.18,0,1),[(0,'1480ff'),(.55,'5fd4ff'),(1,'f2ffff')]),gl,sh)
    return fr
D={'1_Runengold':gold,'2_Frostkristall':ice,'3_Sturmblitz':storm,'4_Drachenhorn':dragon,'5_Flammenring':fire,'6_Riesenstein':stone}
if __name__=='__main__':
    import subprocess,os
    k=[x for x in D if x[0]==sys.argv[1]][0]; f=D[k]()
    im=done(*f(.12)); cv2.imwrite(f'{k}.png',cv2.cvtColor(im,cv2.COLOR_RGBA2BGRA))
    if len(sys.argv)>2:
        pr=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgba','-s',f'{OUT}x{OUT}','-r','24','-i','-','-c:v','libvpx-vp9','-pix_fmt','yuva420p','-crf','26','-b:v','0','-row-mt','1','-cpu-used','3','-auto-alt-ref','0','-an',f'{k}.webm'],stdin=subprocess.PIPE)
        for i in range(F): pr.stdin.write(done(*f(i/F)).tobytes())
        pr.stdin.close(); assert pr.wait()==0
    print(k,'ok')
