# Tekrarlanabilir doku katmanları: R,G = kabartma (normal x,y), B = parlaklık çarpanı
import numpy as np, sys
from PIL import Image
from concurrent.futures import ProcessPoolExecutor
N=1024;yy,xx=np.mgrid[0:N,0:N].astype(float)
def noise(seed,beta,lo=1,hi=512,ax=1,ay=1):
    r=np.random.default_rng(seed);f=np.fft.fft2(r.standard_normal((N,N)));k=np.fft.fftfreq(N)*N;q=np.hypot(k[None,:]*ax,k[:,None]*ay);q[0,0]=1
    m=q**(-beta)*(q>=lo)*(q<=hi);m[0,0]=0;h=np.fft.ifft2(f*m).real;return (h-h.mean())/h.std()
sm=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def pack(h,a,k,n):
    gx=(np.roll(h,-1,1)-np.roll(h,1,1))*k;gy=(np.roll(h,-1,0)-np.roll(h,1,0))*k;z=1/np.sqrt(gx*gx+gy*gy+1)
    im=np.stack([.5-.5*gx*z,.5+.5*gy*z,np.clip(a*.5,0,1)],-1);Image.fromarray((im*255+.5).astype('uint8')).save(f'tex{n}.png');Image.fromarray((im*255+.5).astype('uint8')).save(f'tex{n}.webp',quality=72,method=6)
def cells(cols,rows,off,seed,wob=3):
    w=noise(seed,1.3,3,60)*wob;v=noise(seed+1,1.3,3,60)*wob;y=(yy+v)/N*rows;r=np.floor(y);x=(xx+w)/N*cols+np.mod(r,2)*off;c=np.floor(x)
    fx,fy=x-c,y-r;ex=np.minimum(fx,1-fx)*N/cols;ey=np.minimum(fy,1-fy)*N/rows
    R=np.random.default_rng(seed+2);t=R.random((rows,cols));return ex,ey,t[np.mod(r,rows).astype(int),np.mod(c,cols).astype(int)],fx,fy
def cracks(seed,n):
    a=np.abs(noise(seed,1.7,2,200));m=sm(.6,1.6,noise(seed+1,2,1,6));return np.clip(1-a/.035,0,1)*m*n
def L0(): # sıva / beton
    f=noise(1,1.1,2);g=noise(2,.4,60);st=noise(3,1.5,2,200,1,.08).T;p=sm(1.1,1.5,noise(4,1.6,2,120));c=cracks(5,1)
    h=f*.5+g*.35-p*3-c*4;pack(h,1+f*.05+g*.035+st*.06-p*.17-c*.4,.35,0)
def L1(): # tuğla
    ex,ey,t,fx,fy=cells(8,16,.5,11);d=np.minimum(ex,ey);b=sm(2,8,d+noise(14,1,20)*.9);f=noise(15,.8,8);g=noise(16,.3,80);chip=sm(1.4,1.9,noise(17,1.2,10))
    h=b*7+f*.6+g*.5-chip*2.5*b;a=(.80+.42*t)*b+(1-b)*.62+f*.05+g*.05-chip*.12+noise(18,1.8,1,8)*.05;pack(h,a,.3,1)
def L2(): # kiremit
    c,r=16,12;y=yy/N*r;fy=y-np.floor(y);x=xx/N*c;fx=x-np.floor(x);R=np.random.default_rng(22).random((r,c));t=R[np.floor(y).astype(int),np.floor(x).astype(int)]
    cv=np.abs(np.sin(np.pi*fx));lip=sm(.86,1,fy);f=noise(23,.9,8);moss=sm(.8,1.8,noise(24,1.6,2,90));h=cv*13+fy*9-lip*3+f*.7
    a=(.72+.4*t)*(.5+.5*cv**.5)*(1-.45*sm(0,.12,.12-fy+0))*(1-.25*moss)+f*.05;pack(h,a,.22,2)
def L3(): # büyük taş blok / döşeme
    ex,ey,t,fx,fy=cells(4,4,.5,31,2);d=np.minimum(ex,ey);b=sm(1.5,6,d+noise(34,1,20)*.8);f=noise(35,1.2,3);g=noise(36,.4,60);c=cracks(37,b)
    pack(b*5+f*.9+g*.35-c*4,(.86+.24*t)*b+(1-b)*.5+f*.06+g*.04-c*.35,.32,3)
def L4(): # asfalt
    g=noise(41,.05,120);g2=noise(42,.3,50,300);f=noise(43,1.5,1,30);c=cracks(44,1);p=sm(1.2,1.35,noise(45,2,1,14));tr=noise(46,1.4,1,60,.1,1).T
    pack(g*.9+g2*.7-c*5+p*1,1+g*.13+g2*.08+f*.07-c*.45-p*.18+tr*.05,.3,4)
def L5(): # toprak, çim, kum
    f=noise(51,1.3,2);g=noise(52,.35,50);s=sm(1.7,2.1,noise(53,.5,30,160));pack(f*2.2+g*.8+s*4,1+f*.09+g*.11+s*.2,.28,5)
def L6(): # tahta
    k=8;x=xx/N*k;c=np.floor(x).astype(int);fx=x-c;R=np.random.default_rng(61).random(k);e=np.minimum(fx,1-fx)*N/k;b=sm(1.5,5,e);gr=np.stack([noise(62+i,.9,6,512,1,.05).T for i in range(2)]);gr=np.where(c%2==0,gr[0],gr[1]);w=noise(66,1.4,2)
    pack(b*5+gr*.9,((.82+.32*R[c])+gr*.1+w*.05)*b+(1-b)*.3,.3,6)
def leaf(): # yaprak kümesi: ayrı, saydam
    from PIL import ImageDraw
    S=512;im=Image.new('RGBA',(S,S),(90,90,90,0));d=ImageDraw.Draw(im);r=np.random.default_rng(7)
    for i in range(260):
        q=i/260;a=r.random()*6.283;ra=(r.random()**.6)*200*(1-.15*q);x,y=S/2+np.cos(a)*ra,S/2+np.sin(a)*ra;t=r.random()*6.283;l=26+r.random()*20;w=l*.36;v=int(70+150*q*(.6+.4*r.random()))
        c,s=np.cos(t),np.sin(t);P=[(l*np.cos(u)*(1 if np.cos(u)>0 else 1),w*np.sin(u)*(1-.45*np.cos(u))) for u in np.linspace(0,6.283,16)]
        d.polygon([(x+px*c-py*s,y+px*s+py*c) for px,py in P],fill=(v,v,v,255));d.line([(x-l*c,y-l*s),(x+l*c,y+l*s)],fill=(int(v*.7),)*3+(255,),width=2)
    im=im.resize((256,256),Image.LANCZOS);im.save('leaf.webp',quality=80)
J=[L0,L1,L2,L3,L4,L5,L6,leaf]
def go(i):J[i]()
if __name__=='__main__':
    with ProcessPoolExecutor(4) as p:list(p.map(go,range(len(J))))
    c=Image.new('RGB',(1640,820))
    for i in range(7):c.paste(Image.open(f'tex{i}.png').split()[2].convert('RGB').resize((400,400)),(i%4*410,i//4*410))
    l=Image.open('leaf.webp').convert('RGBA');c.paste(l,(3*410,410),l);c.save('tex.png')
