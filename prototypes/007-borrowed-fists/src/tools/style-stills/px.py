from lib import *
import sys,math
from PIL import ImageEnhance
OUT=sys.argv[1];R='D:/Mine/PrototypeLab/prototypes/007-borrowed-fists/src/public/art/'
o=lambda p:Image.open(R+p).convert('RGBA')
w,h=400,225;GY=170
def fr(p,i):
    im=o(p);return im.crop((96*i,0,96*i+96,im.height))
def tint(im,hu):
    import colorsys
    a=np.asarray(im).copy()
    for y in range(a.shape[0]):
        for x in range(a.shape[1]):
            r,g,b,al=a[y,x]
            if al and r>70 and g<r*.5 and (b<r*.75):   # red cloth and hair only, skin stays
                H_,S,V=colorsys.rgb_to_hsv(r/255,g/255,b/255);c=colorsys.hsv_to_rgb(hu,min(1,S*.8),min(1,V*1.02));a[y,x,:3]=[int(k*255) for k in c]
    return Image.fromarray(a)
def flip(i):return i.transpose(Image.FLIP_LEFT_RIGHT)
def tile(dst,im,x0,y):
    x=x0
    while x<w:dst.alpha_composite(im,(x,y)) if x>=0 else dst.alpha_composite(im.crop((-x,0,im.width,im.height)),(0,y));x+=im.width
def new():return Image.new('RGBA',(w,h),(0,0,0,0))
def layers():
    L_=[]
    s=new();a=np.zeros((h,w,4),np.uint8);t=np.linspace(0,1,h)[:,None]
    a[...,:3]=(mix(rgb('#1b1038')*np.ones((h,w,3)),rgb('#c2324c'),np.clip(np.floor(t*14)/14*1.2,0,1)*np.ones((h,w)))*255).astype('u1');a[...,3]=255;s=Image.fromarray(a)
    L_.append(s)
    for p,x0,y in(('city2/back.png',-20,34),('city2/middle.png',-60,50),('city2/front.png',-190,64)):
        q=new();tile(q,o(p),x0,y);im=o(p);c=im.getpixel((im.width//2,im.height-1));ImageDraw.Draw(q).rectangle((0,y+160,w,h),fill=(c[0],c[1],c[2],255)) if c[3] else None
        if 'back' in p:
            d=ImageDraw.Draw(q);m=o(p);d.ellipse((112,42,146,76),fill='#ffe2a8');d.ellipse((122,50,128,56),fill='#f2c98a');d.ellipse((134,60,138,64),fill='#f2c98a')
        L_.append(q)
    q=new()
    q.alpha_composite(o('city2/banner-a1.png'),(84,88));q.alpha_composite(o('city2/banner-b1.png'),(284,62));q.alpha_composite(o('city2/banner-e1.png'),(338,74))
    d=ImageDraw.Draw(q)
    for x in(98,158):d.rectangle((x,138,x+2,GY),fill='#1a1230')
    for x in(294,308,346):d.rectangle((x,112,x+1,GY),fill='#1a1230')
    L_.append(q)
    q=new();d=ImageDraw.Draw(q);r=np.random.default_rng(3)
    for x0,x1 in((-5,188),(262,405)):
        d.rectangle((x0,GY,x1,h),fill='#1f1c3c')
        for y in range(GY+14,h,6):
            for x in range(x0+((y//6)%2)*7,x1,14):
                if x<x1-3:d.rectangle((x,y,min(x+12,x1),y+4),fill=['#2a2650','#2f2a58','#262248'][r.integers(3)])
        d.rectangle((x0,GY,x1,GY+9),fill='#46548c');d.rectangle((x0,GY,x1,GY),fill='#a9d8f0');d.rectangle((x0,GY+1,x1,GY+2),fill='#6c86c0');d.rectangle((x0,GY+10,x1,GY+12),fill='#14112a')
        e=x1-40 if x0<0 else x0
        for i in range(10):
            d.rectangle((e+i*4,GY+4,e+i*4+3,GY+8),fill='#f5c236' if i%2 else '#1c1830')
        for x in range(x0+16,x1-20,34):
            c=['#ffb45e','#14112a','#31c5df','#14112a'][r.integers(4)];d.rectangle((x,GY+24,x+13,GY+40),fill='#0e0b20');d.rectangle((x+1,GY+25,x+12,GY+39),fill=c);d.rectangle((x+6,GY+25,x+6,GY+39),fill='#0e0b20')
    for p,x in(('city/control-box-3.png',34),('city/control-box-1.png',338),('city/antenna.png',268)):
        im=o(p);q.alpha_composite(im,(x,GY-im.height))
    L_.append(q)
    f=new();foot=lambda im:im.getbbox()[3]
    def put(im,cx,fy):
        b=im.getbbox();im=im.crop(b);f.alpha_composite(im,(int(cx-im.width/2),int(fy-im.height)))
    put(tint(flip(fr('punk/idle.png',0)),.38),72,GY);put(tint(fr('punk/idle.png',1),.77),330,GY)
    put(fr('girl/dive_kick.png',3),190,132);put(fr('punk/hurt.png',2),242,120)
    d=ImageDraw.Draw(f)
    for i in range(16):
        a=i/15;x=84-a*26+math.sin(a*3.4)*22;y=140-a*58;c='#c9d4e6' if i%2 else '#77839c';d.rectangle((x,y,x+2,y+1),fill=c)
    d.rectangle((x-2,y-3,x+3,y+2),fill='#e6edf8');d.rectangle((x-1,y+1,x+3,y+2),fill='#77839c')
    d.polygon([(311,124),(313,124),(314,137),(310,137)],fill='#e6edf8');d.rectangle((309,138,315,139),fill='#f5c236')
    L_.append(f)
    k=new();d=ImageDraw.Draw(k);cx,cy=218,113
    for i in range(16):
        a=i/16*math.tau;r1=[22,11][i%2];d.polygon([(cx+math.cos(a+1.4)*3,cy+math.sin(a+1.4)*3),(cx+math.cos(a-1.4)*3,cy+math.sin(a-1.4)*3),(cx+math.cos(a)*r1,cy+math.sin(a)*r1)],fill='#ffd84a' if i%2 else '#fff4c0')
    d.ellipse((cx-5,cy-5,cx+5,cy+5),fill='#ffffff')
    for i in range(14):a=i*2.4;q=26+i%5*4;x,y=cx+math.cos(a)*q,cy+math.sin(a)*q;d.rectangle((x,y,x+1,y+1),fill=['#ffd84a','#ff8a3a','#fff'][i%3])
    L_.append(k);return L_
LS=[l.crop((40,38,360,218)) for l in layers()];w,h=320,180;GY=132
def flat():
    s=LS[0].copy()
    for l in LS[1:]:s.alpha_composite(l)
    return s
def pbox(a,m,hh,line):
    def box(d,r,k):
        x0,y0,x1,y1=[int(v//5*5) for v in r];d.rectangle((x0+5,y0,x1-6,y1-1),fill=line);d.rectangle((x0,y0+5,x1-1,y1-6),fill=line);d.rectangle((x0+5,y0+5,x1-6,y1-6),fill={'a':a,'h':hh}.get(k,m))
    return box
FT=UI+'chonk.ttf'
sq=lambda c:(lambda d,x,y,r:d.rectangle((x-r,y-r,x+r,y+r),fill=c))
def enriched():
    return hud(flat().convert('RGB').resize((1600,900),0),dict(f=FT,box=pbox('#8e1c38','#1a1436','#2a2450','#a9d8f0'),text='#fff',dim='#c9c4ee',key='#ffe2a8',keyt='#1a1436',keyfn=sq('#ffe2a8'),heart='#f04050',hline='#fff',gold='#ffd84a',hl='#ffd84a'))
def diorama():
    up=lambda l:np.asarray(l.resize((1600,900),0)).astype(np.float32)/255
    c=np.zeros((900,1600,3),np.float32)
    def bl(a,r):
        if not r:return a
        p=a.copy();p[...,:3]*=p[...,3:];b=blur(p,r);b[...,:3]/=np.maximum(b[...,3:],1e-3);return b
    y=np.linspace(0,1,900)[:,None]
    for i,(l,r) in enumerate(zip(LS,(8,9,6,3.5,1.6,0,0,0))):
        a=bl(up(l),r)
        if 1<=i<=3:a[...,:3]=mix(a[...,:3],rgb('#e0486a'),(np.clip(y-.05,0,1)*[0,.5,.3,.15][i])*np.ones((900,1600),np.float32))
        if i==5: # lit roof top with contact shadows and sign reflections
            rr=a[...,:3].copy();top=(np.arange(900)[:,None]>=GY*5)&(np.arange(900)[:,None]<GY*5+40)
            refl=np.zeros_like(rr);src=c[GY*5-200:GY*5][::-1];refl[GY*5:GY*5+200]=src;rr=np.where(top[...,None],rr*.6+blur(refl,6)*.9,rr);a[...,:3]=rr
        if i==6:
            fa=a[...,3];sh=np.roll(blur(fa,10),18,0)*0;rim=np.clip(fa-np.roll(np.roll(fa,4,0),-4,1),0,1);rim2=np.clip(fa-np.roll(fa,4,1),0,1);a[...,:3]=np.clip(a[...,:3]*1.08+rim[...,None]*rgb('#ffb070')*.7+rim2[...,None]*rgb('#4ad8ff')*.45,0,1)
        c=mix(c,a[...,:3],a[...,3])
    e=np.clip(c-.72,0,1)*1.6;c=c+blur(e,10)*.45+blur(e,46)*.8
    yy,xx=np.mgrid[0:900,0:1600];g=np.exp(-((xx-890)**2+(yy-375)**2)/(2*120**2));c=c+(g*.22)[...,None]*rgb('#ffb458')
    ray=np.clip(1-np.abs((xx-380)-(yy)*.9)/170,0,1)*.13*(1-yy/900)+np.clip(1-np.abs((xx-620)-(yy)*.9)/90,0,1)*.1*(1-yy/900);c=c+ray[...,None]*rgb('#ffd9a0')
    r=np.random.default_rng(7);m=np.zeros((900,1600),np.float32)
    for i in range(70):x,y2=r.integers(10,1590),r.integers(20,880);s=r.integers(1,4);m[y2:y2+s*2,x:x+s*2]=r.uniform(.3,.9)
    c=c+(blur(m,1.5)*.8+blur(m,5))[...,None]*rgb('#ffc890')
    v=1-np.clip(np.hypot((xx-800)/1600,(yy-450)/900)-.42,0,1)*1.3;c*=v[...,None]
    tb=np.clip(np.abs(yy-440)/460-.76,0,1)*3.2;c=mix(c,blur(c,5),np.clip(tb,0,1))
    im=Image.fromarray((np.clip(c,0,1)*255).astype('u1'))
    def box(d,r,k):
        d.rounded_rectangle(r,8,fill=(142,28,56,235) if k=='a' else (18,12,38,205),outline='#ffd9a0',width=3)
    return hud(im,dict(f=FT,box=box,text='#fff',dim='#d8cdf0',key='#ffe2a8',keyt='#1a1436',keyfn=sq('#ffe2a8'),heart='#f04050',hline='#fff',gold='#ffd84a',hl='#ffe2a8'))
def limited():
    P=[rgb(x) for x in('#14101f','#3b2350','#7a2f5c','#e8433f','#ffb25a','#fff1cf')]
    B=np.array([[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]])/16-.47;yy,xx=np.mgrid[0:h,0:w];b=B[yy%4,xx%4]
    s=LS[0].copy()
    for l in LS[1:5]:s.alpha_composite(l)
    g=lambda im:np.asarray(im.convert('RGB')).astype(np.float32)/255
    def q(v,lo,hi,dz):
        i=np.clip(np.round(lo+np.clip(v,0,1)*(hi-lo)+b*dz),lo,hi).astype(int);return np.stack(P)[i]
    c=q(np.clip(lum(g(s))*1.9-.1,0,1),1,2.6,.9)
    sky=np.asarray(LS[1].convert('RGBA'))[...,3]|np.asarray(LS[2])[...,3]|np.asarray(LS[3])[...,3]|np.asarray(LS[4])[...,3];gr=np.clip(yy/h*1.5,0,1);c=np.where((sky==0)[...,None],q(gr,2,4,1),c)
    d=(np.hypot(xx-89,yy-21)<17)&(np.asarray(LS[2])[...,3]==0)&(np.asarray(LS[3])[...,3]==0);c=np.where(d[...,None],P[5],c)
    bn=g(LS[4]);ba=np.asarray(LS[4])[...,3]>0;c=np.where(ba[...,None],np.where((lum(bn)>.42)[...,None],P[4],P[0]),c)
    rf=g(LS[5]);ra=np.asarray(LS[5])[...,3]>0;l=lum(rf);c=np.where(ra[...,None],np.where((l>.7)[...,None],P[5],np.where((l>.4)[...,None],P[4],np.where((l>.28)[...,None],P[1],P[0]))),c)
    f=g(LS[6]);fa=np.asarray(LS[6])[...,3]>0;l=lum(f);ol=(np.roll(fa,1,0)|np.roll(fa,-1,0)|np.roll(fa,1,1)|np.roll(fa,-1,1))&~fa;c=np.where(ol[...,None],P[0],c)
    i=np.where(l>.56,5,np.where(l>.4,4,np.where((f[...,0]>.55)&(f[...,1]<.35),3,np.where(l>.2,2,0))));foe=(xx<100)|(xx>240);i=np.where(foe&(i==2),0,np.where(foe&(i==3),2,i));c=np.where(fa[...,None],np.stack(P)[i],c)
    k=g(LS[7]);ka=np.asarray(LS[7])[...,3]>0;c=np.where(ka[...,None],np.where((lum(k)>.85)[...,None],P[5],P[4]),c)
    im=Image.fromarray((c*255).astype('u1')).resize((1600,900),0)
    return hud(im,dict(f=FT,box=pbox('#e8433f','#14101f','#3b2350','#fff1cf'),text='#fff1cf',dim='#fff1cf',key='#fff1cf',keyt='#14101f',keyfn=sq('#fff1cf'),heart='#e8433f',hline='#fff1cf',gold='#ffb25a',hl='#fff1cf'))
for n,f in(('7-pixel-art',enriched),('8-pixel-diorama',diorama),('13-six-colours',limited)):card(f(),f'{OUT}/{n}.png');print(n)
