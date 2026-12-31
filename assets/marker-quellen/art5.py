import numpy as np, cv2, sys, subprocess
from scipy.ndimage import gaussian_filter as G
N=2048;OUT=1024;F=72;W=6144;H=900;R0,R1=.38,1.0;pi=np.pi
ax=((np.arange(N)+.5)/N*2-1).astype('f4');X,Y=np.meshgrid(ax,ax);R=np.hypot(X,Y);T=np.arctan2(Y,X)
MU=((T/(2*pi)%1)*W).astype('f4');MV=((R-R0)/(R1-R0)*H).astype('f4')
rr=np.linspace(R0,R1,H)[:,None].astype('f4');th=(np.arange(W)/W*2*pi).astype('f4')
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
C=lambda h:np.array([int(h[i:i+2],16)/255 for i in(0,2,4)],'f4')
def ramp(x,st): p=[s[0] for s in st];c=np.array([C(s[1]) for s in st]);return np.stack([np.interp(x,p,c[:,i]) for i in range(3)],-1).astype('f4')
PAL={'Spieler_Blauweiss':([(0,'0a40d8'),(.25,'2a86ff'),(.5,'7cc8ff'),(.72,'d8f2ff'),(.88,'ffffff'),(1,'ffffff')],'04123c'),
 'NPC_Rot':([(0,'a00008'),(.25,'f01418'),(.5,'ff5040'),(.72,'ffae98'),(.9,'fff4ee'),(1,'ffffff')],'2c0004'),
 'Gold':([(0,'c86a00'),(.25,'ffb010'),(.5,'ffdc48'),(.72,'fff4a8'),(.88,'ffffff'),(1,'ffffff')],'3a2000')}
def rays(im,ang,wid,ln,br,base,swirl=0,pw=.8):
    """Spitz zulaufende Strahlen im Polarbild; additiv, damit sich Buendel aufhellen"""
    for a,w,l,b in zip(ang,wid,np.asarray(ln)*.60,np.asarray(br)*.24):
        if l<.01 or b<.01: continue
        k1=min(H,int((base+l-R0)/(R1-R0)*H)+1);k0=int((base-.05-R0)/(R1-R0)*H); u=np.clip((rr[k0:k1]-base)/l,-.3,1)
        sw=swirl*np.clip(u,0,1)**1.4*l; n=int((w+abs(sw).max())/(2*pi)*W)+3; c=int(round(a/(2*pi)*W)); ix=np.arange(c-n,c+n+1); t=(ix/W*2*pi-a)[None]-sw
        hw=w*np.clip(1-u,0,1)**pw+1e-5; v=np.clip(1-(t/hw)**2,0,1); im[k0:k1,ix%W]+=(v*b*np.clip(1-u,0,1)**.55*ss(-.3,.1,u)).astype('f4')
def cart(im): return cv2.remap(np.concatenate([im,im[:,:2]],1),MU,MV,cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT)
def soft(x,s): return cv2.resize(G(cv2.resize(x,(512,512),interpolation=cv2.INTER_AREA),s),(N,N))
def glints(g,L,p):
    for r,t,ph,z,dr in L:
        k=(p+ph)%1; b=np.sin(pi*k)**1.5; q=r+dr*k; x,y=q*np.cos(t),q*np.sin(t); i,j=int((y+1)/2*N),int((x+1)/2*N); m=int(z*N*.09)+6
        sl=(slice(max(i-m,0),i+m),slice(max(j-m,0),j+m)); dx=np.abs(X[sl]-x);dy=np.abs(Y[sl]-y); e=.03*z
        g[sl]=np.maximum(g[sl],b*np.clip(1.3*np.exp(-(dx*dx+dy*dy)/(.0055*z)**2)+np.exp(-dx/e-dy/.0028)+np.exp(-dy/e-dx/.0028),0,1))
def fin(g,core,P):
    """g = Strahlen, core = Kern; dunkler Saum sorgt fuer Kontrast auf hellen Karten"""
    st,dk=P; I=np.clip(g,0,None); b=soft(np.clip(I,0,1.5),5)*.55+soft(np.clip(I,0,1.5),16)*.45; v=I+b+core
    a=1-np.exp(-v*1.45); c=ramp(1-np.exp(-v*1.6),st); hal=np.clip(soft(np.clip(I+core,0,1),14)*.8,0,.18)
    oa=a+hal*(1-a); pre=c*a[...,None]+C(dk)*(hal*(1-a))[...,None]; e=.85*ss(.47,.525,R)*(1-ss(.95,.998,R)); oa=oa*e;pre=pre*e[...,None]
    p=cv2.resize(np.dstack([pre,oa]).astype('f4'),(OUT,OUT),interpolation=cv2.INTER_AREA); al=np.clip(p[...,3],0,1); rgb=np.clip(p[...,:3]/np.maximum(al,1e-4)[...,None],0,1); return (np.dstack([rgb,al])*255+.5).astype('u1')
def pul(p,k,ph,lo):
    lo=1-(1-lo)*.6; return lo+(1-lo)*(.5+.5*np.cos(2*pi*(k*p+ph)))
def core(p,w=.085,amp=.12):
    d=R-.535; return np.exp(-(np.abs(d)/np.where(d>0,w*.33,.016))**1.5)*(.80+amp*.5*np.cos(2*pi*p)+.10*np.cos(3*T-2*pi*p))
def spr(rng,n,lo=.60,hi=.84): return [(rng.uniform(lo,hi),rng.uniform(0,2*pi),rng.uniform(0,1),rng.uniform(.5,1.3),rng.uniform(.04,.11)) for _ in range(n//3)]
def kranz():
    r=np.random.default_rng(5); n=130; a=(np.arange(n)+r.uniform(-.4,.4,n))/n*2*pi; w=r.uniform(.030,.062,n); l=r.uniform(.15,.29,n)*np.where(r.random(n)<.25,1.4,1); ph=r.random(n);k=r.integers(1,3,n)
    m=90; a2=r.uniform(0,2*pi,m);w2=r.uniform(.008,.017,m);l2=r.uniform(.27,.45,m);p2=r.random(m);k2=r.integers(1,4,m); S=spr(r,22)
    def fr(p):
        im=np.zeros((H,W),'f4'); rays(im,a,w,l*pul(p,k,ph,.62),.62+0*l,.54); rays(im,a2,w2,l2*pul(p,k2,p2,.35),.85*pul(p,k2,p2,.25),.55); g=cart(im); glints(g,S,p); return g,core(p)
    return fr
def nova():
    r=np.random.default_rng(9); n=170; a=r.uniform(0,2*pi,n);w=r.uniform(.010,.030,n);ph=r.random(n);L=r.uniform(.22,.455,n);k=r.integers(1,3,n)
    m=48; a2=(np.arange(m)+r.uniform(-.4,.4,m))/m*2*pi;w2=r.uniform(.05,.09,m);l2=r.uniform(.10,.20,m);p2=r.random(m); S=spr(r,40,.58,.84)
    def fr(p):
        im=np.zeros((H,W),'f4'); q=(k*p+ph)%1; rays(im,a,w,L*(.25+.75*ss(0,.45,q)),.95*ss(0,.12,q)*(1-ss(.45,1,q)),.54); rays(im,a2,w2,l2*pul(p,1,p2,.6),.5+0*l2,.54)
        for o in(0,.5): q=(p+o)%1; im+=np.exp(-((rr-(.56+.32*q))/.007)**2)*(1-q)**1.5*.22*ss(0,.1,q)*(.7+.3*np.cos(5*th+2*pi*o))[None]
        g=cart(im.astype('f4')); glints(g,S,p); return g,core(p,.07,.2)
    return fr
def wirbel():
    r=np.random.default_rng(12); s=6; n=20; b=(np.arange(n)+r.uniform(-.4,.4,n))/n*2*pi/s; rep=lambda x:np.tile(x,s); a=np.concatenate([b+2*pi*i/s for i in range(s)]); w=rep(r.uniform(.030,.062,n)); l=rep(r.uniform(.18,.43,n)); ph=rep(r.random(n)); S=spr(r,24)
    n2=12;c=np.concatenate([r2+2*pi*i/s for i in range(s) for r2 in [np.sort(np.random.default_rng(4).uniform(0,2*pi/s,n2))]]);w2=rep(r.uniform(.006,.011,n2));l2=rep(r.uniform(.28,.45,n2));p2=rep(r.random(n2))
    def fr(p):
        im=np.zeros((H,W),'f4'); d=2*pi/s*p; rays(im,(a+d)%(2*pi),w,l*pul(p,1,ph,.7),.6+0*l,.54,-1.7,.9); rays(im,(c+d)%(2*pi),w2,l2*pul(p,2,p2,.45),.8+0*l2,.55,-1.5); g=cart(im); glints(g,S,p); return g,core(p)
    return fr
D={23:('Lichtkranz',kranz),24:('Strahlennova',nova),25:('Lichtwirbel',wirbel)}
if __name__=='__main__':
    i=int(sys.argv[1]);name,f=D[i];fr=f(); g,c=fr(.12)
    for k,P in PAL.items(): cv2.imwrite(f'{i}_{name}_dezent_{k}.png',cv2.cvtColor(fin(g,c,P),cv2.COLOR_RGBA2BGRA))
    if len(sys.argv)>2:
        pr={k:subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgba','-s','1024x1024','-r','24','-i','-','-c:v','libvpx-vp9','-pix_fmt','yuva420p','-crf','33','-b:v','0','-row-mt','1','-cpu-used','4','-auto-alt-ref','0','-an',f'{i}_{name}_dezent_{k}.webm'],stdin=subprocess.PIPE) for k in PAL}
        for j in range(F):
            g,c=fr(j/F)
            for k,P in PAL.items(): pr[k].stdin.write(fin(g,c,P).tobytes())
        for q in pr.values(): q.stdin.close(); assert q.wait()==0
    print(i,'ok')
