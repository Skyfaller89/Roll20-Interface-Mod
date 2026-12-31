"""Dezente Lichtmarker ohne Pulsieren: gleichbleibendes Licht, langsame Drehung.
Das Bild wiederholt sich alle 45 Grad, daher ist die Schleife nach 45 Grad nahtlos (7,5 s, eine Umdrehung pro Minute)."""
from art5 import *
S8=8;SEK=7.5;FPS=24;NF=int(SEK*FPS)
def rep(r,n,lo,hi): return np.tile(r.uniform(lo,hi,n),S8)
def ang(r,n,j=.4): b=(np.arange(n)+r.uniform(-j,j,n))/n*2*pi/S8; return np.concatenate([b+2*pi*i/S8 for i in range(S8)])
def ruhig(w=.085): d=R-.535; return np.exp(-(np.abs(d)/np.where(d>0,w*.33,.016))**1.5)*(.80+.08*np.cos(S8*T))
def kranz6():
    r=np.random.default_rng(5);im=np.zeros((H,W),'f4');n=16
    l=np.tile(r.uniform(.15,.29,n)*np.where(r.random(n)<.25,1.4,1),S8); rays(im,ang(r,n),rep(r,n,.030,.062),l*.85,.62+0*l,.54)
    m=11;l2=rep(r,m,.24,.42); rays(im,ang(r,m,.6),rep(r,m,.008,.017),l2,rep(r,m,.35,.85),.55); return cart(im),ruhig()
def nova6():
    r=np.random.default_rng(9);im=np.zeros((H,W),'f4');n=17
    l=rep(r,n,.10,.44); rays(im,ang(r,n,.7),rep(r,n,.010,.030),l,rep(r,n,.3,.95),.54); m=6;l2=rep(r,m,.10,.20); rays(im,ang(r,m),rep(r,m,.05,.09),l2,.45+0*l2,.54)
    im+=(np.exp(-((rr-.74)/.006)**2)*.10*(.6+.4*np.cos(S8*th))[None]).astype('f4'); return cart(im),ruhig(.07)
def wirbel6():
    r=np.random.default_rng(12);im=np.zeros((H,W),'f4');n=15
    l=rep(r,n,.18,.43); rays(im,ang(r,n),rep(r,n,.030,.062),l*.85,.6+0*l,.54,-1.7,.9); m=9;l2=rep(r,m,.26,.42); rays(im,ang(r,m,.6),rep(r,m,.006,.011),l2,rep(r,m,.4,.8),.55,-1.5); return cart(im),ruhig()
D6={23:('Lichtkranz',kranz6,1),24:('Strahlennova',nova6,1),25:('Lichtwirbel',wirbel6,1)}
def bild(i): n,f,_=D6[i];g,c=f();return n,{k:fin(g,c,P) for k,P in PAL.items()}
def dreh(im,grad):
    p=im.astype('f4');p[...,:3]*=p[...,3:]/255; M=cv2.getRotationMatrix2D((OUT/2-.5,OUT/2-.5),-grad,1); q=cv2.warpAffine(p,M,(OUT,OUT),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_CONSTANT)
    a=np.clip(q[...,3:],0,255); return np.dstack([np.clip(q[...,:3]*255/np.maximum(a,.5),0,255)*(a>.5),a]).round().astype('u1')
if __name__=='__main__':
    import os;i=int(sys.argv[1]);n,B=bild(i);o='../Lichtmarker-Rotation';os.makedirs(o,exist_ok=True)
    for k,im in B.items():
        q=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgba','-s','1024x1024','-r',str(FPS),'-i','-','-c:v','libvpx-vp9','-pix_fmt','yuva420p','-crf','33','-b:v','0','-row-mt','1','-cpu-used','4','-auto-alt-ref','0','-an',f'{o}/{i}_{n}_Rotation_{k}.webm'],stdin=subprocess.PIPE)
        for j in range(NF): q.stdin.write(dreh(im,45*j/NF).tobytes())
        q.stdin.close();assert q.wait()==0
    print(i,'ok')
