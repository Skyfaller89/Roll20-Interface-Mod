from art import *
import subprocess,os
cos,sin,pi=np.cos,np.sin,np.pi; U=T/(2*pi)
PAL={
 'Spieler_Blauweiss':dict(metal=[(0,'0a1222'),(.22,'3a587c'),(.45,'92b6d6'),(.7,'dcecf8'),(1,'ffffff')],
   glow=[(0,'1560ff'),(.35,'48a8ff'),(.65,'a8e0ff'),(1,'ffffff')], fire=[(0,'04103a'),(.22,'0c3cae'),(.42,'2a8cff'),(.62,'82d0ff'),(.82,'dcf5ff'),(1,'ffffff')],
   crys=[(0,'04142e'),(.22,'0f4a8c'),(.45,'3a9ad8'),(.68,'9adcf8'),(.88,'e6f8ff'),(1,'ffffff')], lit='66b8ff'),
 'NPC_Rot':dict(metal=[(0,'0a0304'),(.25,'34090d'),(.5,'7c1c20'),(.75,'cf5a50'),(1,'ffd8cc')],
   glow=[(0,'c80010'),(.35,'ff1e22'),(.65,'ff6a4c'),(1,'ffe6d8')], fire=[(0,'2a0004'),(.22,'8c0410'),(.42,'e0141a'),(.62,'ff4a30'),(.82,'ff9a70'),(1,'fff0e0')],
   crys=[(0,'22020a'),(.22,'7a0a18'),(.45,'cc2430'),(.68,'f4686a'),(.88,'ffc8c0'),(1,'ffffff')], lit='ff4038')}
def body(h,k=1.,a=.45,b=.38):
    d,s,e=shade(h*N/2,k); ao=np.clip(1-(G(h,12)-h)*13,.35,1.1); return np.clip(d*a+e*b+big*.02,0,1),s,ao
def paint(t,s,ao,P): return ramp(t,P['metal'])*ao[...,None]+(s**55)[...,None]*.7
def soft(x,s): return cv2.resize(G(cv2.resize(x,(512,512),interpolation=cv2.INTER_AREA),s/4),(N,N))

def energy():
    h,a=steelr(.672,.742,12); B=body(h); sh=shadow(a,24,.6); c={k:paint(*B,P) for k,P in PAL.items()}
    def fr(p):
        g=np.exp(-((R-.752)/.006)**2)*.9; s_=np.exp(-((R-.78)/.06)**2)*.38
        for n,r,w,dr,ln in((3,.80,.0085,1,1.5),(3,.855,.0065,-1,1.2),(2,.905,.005,1,1.9)):
            q=((dr*T-2*pi*p*1)*1)%(2*pi/n); d=(2*pi/n-q); rr=r+.010*np.sin(3*T+2*pi*p)
            tail=np.exp(-d/ln*2.2)*(1-np.exp(-q/.02))*ss(0,.03,d); wd=w*(.35+.65*np.exp(-d/ln))
            g=np.maximum(g,np.exp(-((R-rr)/wd)**2)*tail*1.25); s_+=np.exp(-((R-rr)/.030)**2)*tail*.55
        return a,np.clip(g+s_,0,1),np.clip(g*.85+s_*.35,0,1),np.maximum(sh,np.clip(s_*.7,0,.55)),soft(np.clip(s_,0,1)*a,6)*.5
    return c,fr
def steelr(r0,r1,seams=0):
    m=ring(r0,r1); h=torus(r0,r0+.02)*1.4+torus(r1-.02,r1)*1.4+m*.012+(scr*.0004+fine*.0003)*m
    if seams: q=np.abs(wrap(T*seams))/seams; h=h-np.exp(-(q*R/.0045)**2)*.012*m
    return h,m
def rune():
    rn=runes(20,.752,.838,19,6); a=ring(.672,.915); h=torus(.672,.718)*1.5+torus(.872,.915)*1.6+ring(.715,.875)*.018-G(rn,3)*.016+(fine*.0004+scr*.0003)*a
    for i in range(8):
        q=2*pi*i/8; d=np.hypot(X-.893*cos(q),Y-.893*sin(q)); r=.052 if i%2==0 else .034; h=np.maximum(h,np.where(d<r,.02+np.sqrt(np.clip(1-(d/r)**2,0,1))*r*.8,0)); a=np.maximum(a,1-ss(r-.002,r+.002,d))
    gem=np.zeros_like(R)
    for i in range(0,8,2): q=2*pi*i/8; gem=np.maximum(gem,1-ss(.028,.032,np.hypot(X-.893*cos(q),Y-.893*sin(q))))
    B=body(h); dk=(ring(.722,.868)*(1-gem))[...,None]; c={}
    for k,P in PAL.items(): m=paint(*B,P); m=m*(1-dk*.72)+dk*.72*m*C('505868' if 'S'==k[0] else '583038'); c[k]=m
    g1=G(rn,2);g2=G(rn,11)*2.2;g3=G(rn,30)*2; gm=gem*.55; gg=G(gem,14)*.9; sh=shadow(a)
    def fr(p):
        w=.4+.6*(.5+.5*cos(2*T-2*pi*p))**2; v=.55+.45*cos(2*pi*p*2); g=np.clip((g1*1.1+g2*.6+g3*.4)*w+(gm+gg)*v,0,1); return a,g,np.clip(g1*w+g2*.2+gm*v*.6,0,1),sh,None
    return c,fr
def flame():
    h,a=steelr(.672,.732,12); B=body(h); c={k:paint(*B,P) for k,P in PAL.items()}; sh=shadow(a,22,.6); n1=noise(1024,1.35,51);n2=noise(1024,1.15,52)
    def fr(p):
        sw=.018*polar(n2,U*2,R*1.2-p); f=.62*polar(n1,U*4+sw,R*1.9-2*p)+.4*polar(n2,U*6-sw,R*2.6-3*p); y=(R-.71)/.255; v=1.12-y*1.25+f*.34*(.35+y); v=np.where(R<.70,v*ss(.672,.70,R),v)
        al=ss(.18,.42,v)*(1-.55*a); return a,al,np.clip(v,0,1.25)/1.25,np.maximum(sh,soft(al,28)*.5),a*.35*(.8+.2*cos(4*pi*p)),'fire'
    return c,fr
def blades():
    H=np.zeros_like(R);A=ring(.672,.755);F_=np.zeros_like(R);idx=np.zeros_like(R)
    for n,rl,w,off,z0 in((12,.955,.052,pi/12,.004),(12,.885,.042,0,.014)):
        k=np.round((T-off)/(2*pi)*n); t=wrap(T-off-k*2*pi/n)*R; u=(R-.74)/(rl-.74); hw=w*np.where(u<.62,.62+.38*np.clip(u/.62,0,1),np.clip((1-u)/.38,0,1)); m=(np.abs(t)<hw)&(u>0)&(u<1)
        z=z0+.034*(1-np.abs(t)/np.maximum(hw,1e-4))**.8; up=m&(z>H); H=np.where(up,z,H); A=np.maximum(A,m); fl=np.exp(-(t/.0042)**2)*(u>.06)*(u<.66)*m; F_=np.where(up,fl,F_)
    h2,_=steelr(.672,.765); q=(np.round(U*24-.5)+.5)*2*pi/24; dd=np.hypot(X-.7185*cos(q),Y-.7185*sin(q)); h2=h2+np.sqrt(np.clip(1-(dd/.012)**2,0,1))*.014+.02*ring(.672,.765); H=np.where(R<.765,np.maximum(h2,0),H); F_=F_*(R>.765)
    A=G(A.astype('f4'),1.); H=H-G(F_.astype('f4'),1.5)*.010+(fine*.0003+scr*.0003)*A; B=body(H,1.,.55,.34); c={k:paint(*B,P) for k,P in PAL.items()}; F_=F_.astype('f4'); g1=G(F_,1.6)*1.1;g2=G(F_,9)*2;g3=G(F_,26)*2; rg=np.exp(-((R-.768)/.006)**2); sh=shadow(A,20,.7)
    def fr(p):
        w=.25+.75*(.5+.5*cos(3*T-2*pi*p))**3; g=np.clip((g1+g2*.65+g3*.5)*w+rg*(.35+.35*w),0,1); return A,g,np.clip(g1*w+g2*.2+rg*.3,0,1),sh,None
    return c,fr
def crystal():
    f1,a1,u1=shards(30,17,.70,.13,.21,.036); f2,a2,u2=shards(40,23,.685,.06,.115,.029); f=np.where(a2>.5,f2,f1);a=np.maximum(a1,a2); b=ring(.672,.714); hb=torus(.672,.714)*1.5+fine*.0009*b; d,s,e=shade(hb*N/2,1.); f=f*(1-b)+(d*.55+e*.35+.05)*b; a=np.maximum(a,b)
    f=f+big*.045+np.clip(fine,1.4,3)*.03-.05+np.exp(-(np.abs(noise(N,1.45,27))/.035)**2)*.2*(1-b); c={k:ramp(np.clip(f,0,1.15)/1.15,P['crys'])+(b*s**50)[...,None] for k,P in PAL.items()}
    core=G(np.exp(-((R-.715)/.035)**2)*a,4); sh=shadow(a,20,.7); rng=np.random.default_rng(3); st=[(rng.uniform(.70,.90),rng.uniform(-pi,pi),rng.uniform(0,1),rng.uniform(.6,1.3)) for _ in range(18)]
    def fr(p):
        w=.5+.5*cos(3*T+2*pi*p); g=core*(.5+.3*cos(2*pi*p)+.3*w)+a*.18*(.5+.5*cos(T-2*pi*p))**4
        for r,t,ph,z in st:
            k=max(0,cos(2*pi*(p-ph)))**10
            if k>.02: x,y=X-r*cos(t),Y-r*sin(t); g=np.maximum(g,k*np.clip(np.exp(-(np.abs(x)/(.032*z)+np.abs(y)/.0035))+np.exp(-(np.abs(y)/(.032*z)+np.abs(x)/.0035))+np.exp(-(x*x+y*y)/.00008),0,1))
        g=np.clip(g,0,1); return a,g,g,sh,None
    return c,fr
def bolt():
    h,a=steelr(.672,.762,8); B=body(h); c={k:paint(*B,P) for k,P in PAL.items()}; sh=shadow(a,26,.7); tx=[noise(1024,1.55,s) for s in(61,62,63,64)]; halo=np.exp(-((R-.80)/.085)**2)
    def fr(p):
        g=np.zeros_like(R);s_=np.zeros_like(R)
        for i,t in enumerate(tx):
            q=polar(t,U+(p if i%2 else -p),np.full_like(R,.13*i+p)); q2=polar(t,U*3,np.full_like(R,.6+p*(2 if i%2 else 1))); D=np.abs(R-(.80+.022*i+(.028+.008*i)*q+.011*q2)); I=.45+.55*(.5+.5*cos(T*(i+1)+2*pi*(p*(1 if i%2 else -1)+i*.27))); g+=np.exp(-(D/.0042)**2)*I*1.3; s_+=.010/(D+.012)*I*.42*np.exp(-((R-.84)/.1)**2)
        return a,np.clip(g+s_*.8+halo*.18,0,1)*ss(.665,.70,R),np.clip(g*.75+s_*.35,0,1),np.maximum(sh,np.clip(s_*.55+halo*.5,0,.75)),np.clip(s_*a,0,1)*.6
    return c,fr
D3={17:('Energiering',energy),18:('Runensiegel',rune),19:('Flammenaura',flame),20:('Klingenkranz',blades),21:('Kristallkrone',crystal),22:('Blitzkranz',bolt)}
if __name__=='__main__':
    i=int(sys.argv[1]); name,f=D3[i]; c,fr=f(); vid=len(sys.argv)>2
    def both(p):
        o=fr(p); a,ga,gt,sh,lit=o[:5]; rk=o[5] if len(o)>5 else 'glow'
        for k,P in PAL.items():
            b=c[k] if lit is None else c[k]+lit[...,None]*C(P['lit']); yield k,done(*comp(np.clip(b,0,1),a.astype('f4'),ramp(gt,P[rk]),ga.astype('f4'),sh))
    for k,im in both(.12): cv2.imwrite(f'{i}_{name}_{k}.png',cv2.cvtColor(im,cv2.COLOR_RGBA2BGRA))
    if vid:
        pr={k:subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgba','-s','1024x1024','-r','24','-i','-','-c:v','libvpx-vp9','-pix_fmt','yuva420p','-crf','30','-b:v','0','-row-mt','1','-cpu-used','4','-auto-alt-ref','0','-an',f'{i}_{name}_{k}.webm'],stdin=subprocess.PIPE) for k in PAL}
        for j in range(F):
            for k,im in both(j/F): pr[k].stdin.write(im.tobytes())
        for q in pr.values(): q.stdin.close(); assert q.wait()==0
    print(i,'ok')
