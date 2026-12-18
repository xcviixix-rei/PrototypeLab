"""Paints the scenery of the two smooth themes, Beach cartoon and 90s digitised, and writes theme.json. Run fighters.py first.
Usage: python tools/theme-art/scenes_smooth.py <assets/incoming/style-packs> <public/art/themes> [theme ...]"""
import os,sys;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from kit import *
# ---------------------------------------------------------------- beach cartoon: flat paint, then an ink line round every colour
def beach():
    t=Th('beach',1.5,True,ss=2);K='#2a1f1a'
    def ink(c,w=3.6):
        """Outlines wherever two flat colours meet, with a slight hand wobble."""
        a=np.asarray(c.im).astype(int);H,W=a.shape[:2];yy,xx=np.mgrid[0:H,0:W];am=3.4*c.k;dx,dy=noise(H,W,60*c.k,1)*am,noise(H,W,60*c.k,2)*am;a=a[np.clip(yy+dy,0,H-1).astype(int),(xx+dx).astype(int)%W]
        e=np.abs(a-np.roll(a,1,1)).max(-1)>8;e[1:]|=np.abs(a[1:]-a[:-1]).max(-1)>8
        m=Image.fromarray((e*255).astype('u1')).filter(ImageFilter.MaxFilter(max(3,int(w*c.k/2)*2+1)));o=Image.fromarray(a.astype('u1'));o.paste((42,31,26,255),(0,0),m);c.im=o;c.d=ImageDraw.Draw(o);return c
    def palm(c,x,h,lean=0,s=1):
        tx,ty=x+lean,GR-h;c.poly([(x-11*s,GR),(tx-6*s,ty),(tx+7*s,ty),(x+13*s,GR)],'#c98f55')
        for a,l in((-2.9,88),(-2.3,92),(-1.6,70),(-.85,92),(-.25,90),(.25,62),(3.4,60)):
            ex,ey=tx+math.cos(a)*l*s,ty+math.sin(a)*l*s*.55+26*s;mx,my=(tx+ex)/2,min(ty,ey)-20*s;c.poly([(tx,ty),(mx,my-12*s),(ex,ey),(mx,my+12*s)],'#5fbf5a')
        c.ell(tx-5,ty+7,7*s,7*s,'#8a5a34');c.ell(tx+8,ty+8,7*s,7*s,'#8a5a34')
    def cloud(c,x,y,s=1):
        for dx,rx,ry in((-38,32,16),(40,34,17),(0,44,27)):c.ell(x+dx*s,y,rx*s,ry*s,'#ffffff')
        c.rect(x-60*s,y,122*s,10*s,'#ffffff')
    def skyb(n,top,sun,sc,clouds,hor,fo):
        c=t.cv(960,540,top);c.ell(*sun,44,44,sc)
        for q in clouds:cloud(c,*q)
        c.rect(0,250,960,300,hor);ink(c);r=np.random.default_rng(3)
        for i in range(16):x,y=r.uniform(0,960),r.uniform(266,330);c.line([(x,y),(x+12,y-5),(x+26,y),(x+38,y-5)],fo,3)
        return t.L(n,c)
    sky1=skyb('sky1','#9fe2f2',(210,104),'#ffe98a',[(440,100,1),(770,130,1.1),(60,180,.7)],'#4fc0d0','#d8f6fa')
    n=t.cv(1920,GR+6);n.rect(0,322,1920,130,'#f8e6b0')
    for q in((120,210,16),(640,180,-14),(1000,230,20),(1500,200,-10),(1840,170,12)):palm(n,*q)
    def kiosk(x,w,c1,c2):
        n.rect(x,GR-170,w,170,c1);n.rect(x+14,GR-120,w-28,56,'#7a5a4c');m=round(w/26)
        for i in range(m+1):n.rr(x-14+i*(w+28)/(m+1),GR-196,(w+28)/(m+1),56,6,'#fff8e8' if i%2 else c2)
    kiosk(330,170,'#f5a37e','#e8665c');kiosk(1200,190,'#86d0c0','#6a94dc')
    for x,cc in((820,'#e8665c'),(1700,'#b88ae8')):n.rect(x,GR-130,6,130,'#e8dcc0');n.poly([(x-76,GR-112),(x+82,GR-112),(x+50,GR-152),(x+3,GR-166),(x-44,GR-152)],cc)
    for x in(260,1120,1620):n.poly([(x,GR),(x+14,GR-110),(x+30,GR-110),(x+44,GR)],'#ffe07a');n.rect(x+12,GR-76,22,12,'#e8665c')
    ink(n)
    def boards(nm,w,top,ln,up):
        c=t.cv(w,up+112,top);y=0;r=np.random.default_rng(5)
        for dy in(10,16,22,28,34,40):
            y+=dy
            if y<up+112:c.rect(0,y,w,3.4,ln)
        for i in range(8):c.rect(r.uniform(0,w-40),r.uniform(6,up+100),r.uniform(14,30),2.6,ln)
        c.rect(0,0,w,4,K);return dict(img=t.save(nm,c),scale=round(1/t.k,4),up=up,fill=top,edge=K)
    c=t.cv(112,40);c.line([(14,15),(26,36)],K,5);c.line([(98,15),(86,36)],K,5);c.rr(1,0,110,18,5,K);c.rr(4,3,104,12,4,'#ffffff')
    for x in(8,20,86,98):c.rect(x,5,6,8,'#e8483c')
    led=dict(img=t.save('ledge',c),scale=round(1/t.k,4),up=0,cap=round(30*t.k));pit=['rgba(30,60,90,0)','rgba(30,60,90,0.8)'];pn=['rgba(70,30,50,0)','rgba(40,16,36,0.85)']
    t.scene('D1','#9fe2f2',[sky1,t.L('d1-near',n,par=1)],boards('d1-ground',320,'#dca768','#8a5c34',30),led,['rgba(60,40,30,0.8)','rgba(30,20,20,1)'])
    def hotels(w,seed,hmin,hmax,cols,bw,win):
        c=t.cv(w,GR+110);r=np.random.default_rng(seed);x=0;i=0
        while x<w-40:
            b=min(r.uniform(*bw),w-x);h=r.uniform(hmin,hmax);y=GR-h;c.rect(x,y,b,600,cols[i%len(cols)]);c.rect(x-6,y-10,b+12,12,'#ffffff')
            if r.random()<.5:c.rect(x+b*.3,y-46,b*.4,36,['#ffe07a','#e8867c','#86d0c0'][i%3])
            for yy in np.arange(y+22,GR+90,48):
                for xx in np.arange(x+16,x+b-30,44):c.rr(xx,yy,24,28,5,win)
            x+=b;i+=1
        return ink(c)
    c=t.cv(360,112,'#ffb59a');c.rect(0,0,360,16,'#ffffff')
    for x in range(3):c.rr(x*120+34,36,52,60,8,'#bfeaf5');c.rect(x*120+28,92,64,8,'#ffffff')
    ink(c);c.rect(0,0,360,4,K);rf=dict(img=t.save('d2-ground',c),scale=round(1/t.k,4),up=0,fill='#ffb59a',edge=K)
    t.scene('D2','#9fe2f2',[sky1,t.L('d2-far',hotels(1200,3,90,210,['#f9d9c8','#d2ede9','#f9edc4','#e4d9f2'],(110,190),'#ffffff'),par=.2),t.L('d2-near',hotels(1440,8,30,110,['#f2b4a0','#a4d8cd','#f4d794','#c2ccf0'],(180,280),'#e4f6fb'),par=.45)],rf,led,pit)
    pl=t.cv(1600,GR+110);pl.rect(0,356,1600,200,'#e8b08a')
    for q in((90,200,14),(380,160,-12),(700,220,16),(1010,180,-10),(1330,210,18)):palm(pl,*q)
    pl.rect(0,GR-30,1600,160,'#b8705c');ink(pl);mv=[skyb('sky3','#ffbe90',(690,206),'#fff0a0',[(220,90,1),(560,120,.8)],'#d0788c','#ffd8c0'),t.L('d3-near',pl,par=.3,speed=300)]
    c=t.cv(360,114,'#3fb8a8');c.rect(0,0,360,16,'#fff8e8');c.rect(0,90,360,24,'#ffd23f')
    for i in range(3):c.rr(i*120+14,28,92,50,9,'#fff8e8');c.rr(i*120+22,35,76,36,6,'#ffe9a0' if i!=1 else '#bfeaf5')
    ink(c);c.rect(0,0,360,4,K)
    t.scene('D3','#ffbe90',mv,dict(img=t.save('d3-car',c),scale=round(1/t.k,4),up=0,fill='#2f7f78',edge=K),led,pn)
    w=inside(t,'#fff0cf','#7accc0','#7accc0','#ffe45c',frame='#e8867c');ink(w)
    t.scene('D3in','#ffbe90',mv+[t.L('d3-wall',w,par=1)],boards('d3-floor',320,'#c98f55','#8a5c34',0),led,pn);t.write()
# ---------------------------------------------------------------- 90s digitised: the pack's own street, and painted concrete and steel
def nineties():
    t=Th('nineties',1.25,True);k=t.k
    def grain(im,amt=.05,s=3,seed=1,big=.06):
        a=arr(im).copy();h,w=a.shape[:2];a[...,:3]*=(1+amt*2*noise(h,w,s,seed)+big*2*noise(h,w,70,seed+1))[...,None];return img(a)
    # one bay of the pack's street, from pillar to pillar, above the line-up of fighters; mirrored so it tiles
    src=op('bad-company*/badcompany_0.png').crop((369,0,600,112));sc=2.4*k;W=round(231*sc);b1=src.resize((W,round(112*sc)),Image.LANCZOS);fl=lambda i:i.transpose(Image.FLIP_LEFT_RIGHT);H=round((GR-56)*k);top=H-b1.height
    st=Image.new('RGBA',(W*2,H));e=b1.crop((0,0,W,6)).resize((W,max(1,top)),Image.BICUBIC);st.paste(e,(0,0));st.paste(fl(e),(W,0));st.paste(b1,(0,top));st.paste(fl(b1),(W,top))
    a=arr(st).copy();a[...,:3]*=np.linspace(.45,.8,H)[:,None,None]*np.array([1.02,.97,.94]);yy,xx=np.mgrid[0:H,0:W*2]
    for x in(W*.5,W*1.5):a[...,:3]+=(np.exp(-(((xx-x)/(150*k))**2+((yy-H*.62)/(130*k))**2))*.16)[...,None]*np.array([1,.8,.5])
    up=56;w_,h_=round(390*k),round((up+112)*k);y=np.arange(h_)[:,None]/k-up;x=np.arange(w_)[None]/k;n1,n2=noise(h_,w_,2,5),noise(h_,w_,60,6)
    z=np.where(y<22,.40+(y+up)*.0012,.2)+n1*.07+n2*.07;z=z*(1-.35*((np.abs((x+3)%65-3)<1)&(y<20)))*(1-.3*((np.abs(y+18)<.9)|(np.abs(y+38)<.8)));z=np.where((y>=20)&(y<30),.5+n1*.05,z);z=np.where((y>=30)&(y<36),.1,z)
    z=np.repeat(z[...,None],3,-1)*np.array([1,.97,.92]);z=np.where((np.abs(y)<1.2)[...,None],z*1.5,z);z=np.where(((y>66)&(y<72)&(x%195<120))[...,None],np.array([.58,.5,.24])*(1+n1*.6)[...,None],z);pv=img(np.concatenate([z,np.ones_like(z[...,:1])],-1))
    c=t.cv(112,40);c.line([(14,15),(26,38)],'#2b2e33',4);c.line([(98,15),(86,38)],'#2b2e33',4);c.rr(0,0,112,17,3,'#15161a');c.rect(2,2,108,12,'#6d7278');c.rect(2,0,108,3,'#c9ced2')
    for x in range(34,82,12):c.ell(x,8,2.2,2.2,'#2b2e33')
    for x in(6,16,92,102):c.rect(x,5,6,6,'#d8b040')
    led=dict(img=t.save('ledge',grain(c.done(),.08,2,3)),scale=.8,up=0,cap=round(30*k));pit=['rgba(14,14,18,0)','rgba(8,8,12,0.97)']
    t.scene('D1','#26262a',[t.L('d1-street',grain(img(a),.03,2,4,.05),par=1)],dict(img=t.save('d1-ground',pv),scale=.8,up=up,fill='#282623',edge='#8a867c'),led,['rgba(10,10,12,0.8)','rgba(6,6,8,1)'])
    def sky(n,stp,seed,glow):
        a=grad(round(960*k),round(540*k),stp);h,w=a.shape[:2];cl=np.clip(noise(h,w,170,seed)*1.3+noise(h,w,60,seed+1)*.6+noise(h,w,22,seed+2)*.25+.1,0,1)*np.clip(1.2-np.linspace(0,1.6,h),0,1)[:,None];a[...,:3]=a[...,:3]*(1-cl[...,None]*.7)+rgb(glow)*cl[...,None]*.7;return t.L(n,img(a))
    def towers(n,w,seed,hm,hx,tone,lit,bl,haze,bw,par,speed=0,smear=0):
        c=skyline(t,w,seed,hm,hx,bw,tone,tone[0],[tone[-1]]+lit,.7,(8,11),(17,22),ant=.5);a=arr(wblur(c.done(),bl)).copy();h=a.shape[0];hz=np.clip((np.linspace(0,1,h)-.35)*1.3,0,.75)[:,None,None];a[...,:3]=a[...,:3]*(1-hz)+rgb(haze)*hz
        if smear:a[...,:3]*=a[...,3:];a=sum(np.roll(a,i,1) for i in range(-smear,smear+1))/(2*smear+1);a[...,:3]/=np.maximum(a[...,3:],1e-3)
        return t.L(n,grain(img(a),.04,2,seed),par=par,speed=speed)
    s2=sky('sky2',[(0,'#23262f'),(.45,'#4c4650'),(.75,'#a8705a'),(1,'#d89a68')],11,'#8a6a66')
    c=t.cv(384,112,'#56544f');c.rect(0,0,384,14,'#8d8a82');c.rect(0,14,384,6,'#262521')
    for i in range(4):c.rect(i*96+22,34,54,60,'#22242a');c.rect(i*96+25,37,48,54,['#3a4654','#2d3642','#b08a4c','#343f4c'][i]);c.rect(i*96+48,37,2.4,54,'#22242a');c.rect(i*96+25,62,48,2.4,'#22242a')
    a=arr(grain(c.done(),.09,2,8,.16)).copy();a[:round(3*k),:,:3]=rgb('#d0ccc0');a[...,:3]*=1-np.clip(noise(a.shape[0],a.shape[1],14,9)*2-.35,0,1)[...,None]*.4
    t.scene('D2','#23262f',[s2,towers('d2-far',1200,31,120,260,['#4d4650','#57505a','#453f49'],['#c89a64','#453f49'],2.6,'#a0705f',(60,120),.15),towers('d2-near',1440,37,50,170,['#2c2c34','#34333b','#26262d'],['#d8a860','#26262d'],1.1,'#5a4448',(110,200),.4)],dict(img=t.save('d2-ground',img(a)),scale=.8,up=0,fill='#2c2b29',edge='#d0ccc0'),led,pit)
    mv=[sky('sky3',[(0,'#0a0d16'),(.6,'#1a2233'),(1,'#3a4256')],21,'#2a3348'),towers('d3-far',1200,41,110,230,['#181e2c','#1d2434','#141a26'],['#d8a860','#8fb0d8'],1.6,'#2a3246',(60,120),.1,60),towers('d3-near',1440,47,50,140,['#0e121c','#121724','#0b0e16'],['#ffc070','#a8c8f0'],1,'#151b29',(110,200),.3,420,16)]
    c=t.cv(384,114);c.im=img(grad(*c.out,[(0,'#a9b0b6'),(.1,'#7d858c'),(.14,'#2b2f34'),(.2,'#8b9298'),(.6,'#6b7278'),(.82,'#8e959b'),(1,'#3c4146')]));c.d=ImageDraw.Draw(c.im)
    for i in range(4):c.rr(i*96+16,30,64,50,7,'#1b1e22');c.rr(i*96+20,34,56,42,5,['#e0c58a','#cfb57c','#39434e','#e0c58a'][i]);c.rect(i*96+20,56,56,2,'#1b1e22')
    c.rect(0,88,384,7,'#8c1f22')
    for x in range(8,384,16):c.ell(x,24,1.8,1.8,'#3c4146')
    a=arr(c.im).copy();h,w=a.shape[:2];a[...,:3]*=(1+.16*noise(h,w,1.6,3).mean(1,keepdims=True)+.07*noise(h,w,2,4)+.12*noise(h,w,50,5))[...,None];a[:round(3*k),:,:3]=rgb('#e4e8ea')
    t.scene('D3','#0a0d16',mv,dict(img=t.save('d3-car',img(a)),scale=.8,up=0,fill='#202327',edge='#e4e8ea'),led,pit)
    a=arr(inside(t,'#6f7674','#aab0ac','#23282c','#fff4d0',frame='#2c3236').done()).copy();a[...,:3]*=np.clip(1.05-np.linspace(0,.75,a.shape[0]),.3,1.2)[:,None,None]
    c=t.cv(384,112,'#3a3d3f');c.rect(0,0,384,14,'#6a6e70');c.rect(0,14,384,5,'#17191b');f=arr(grain(c.done(),.14,2,12,.12)).copy();f[:round(3*k),:,:3]=rgb('#c8ccce')
    t.scene('D3in','#0a0d16',mv+[t.L('d3-wall',grain(img(a),.05,2,6,.1),par=1)],dict(img=t.save('d3-floor',img(f)),scale=.8,up=0,fill='#1c1e20',edge='#c8ccce'),led,pit);t.write()
for n,f in dict(beach=beach,nineties=nineties).items():
    if not WANT or n in WANT:f()
