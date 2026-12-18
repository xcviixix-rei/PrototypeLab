"""Paints D4 Old Dojo and D5 The Tower for all six themes and adds them to theme.json. Run fighters.py (and scenes*.py) first.
One layout per district, drawn with each theme's own colours, pixel size and finish.
Usage: python tools/theme-art/scenes_upper.py <assets/incoming/style-packs> <public/art/themes> [theme ...]"""
import os,sys;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from kit import *
K='#2a1f1a'
def ink(c,w=3.6):
    """Beach cartoon: an ink line wherever two flat colours meet, with a slight wobble."""
    a=np.asarray(c.im).astype(int);H,W=a.shape[:2];yy,xx=np.mgrid[0:H,0:W];am=3*c.k;dx,dy=noise(H,W,60*c.k,1)*am,noise(H,W,60*c.k,2)*am;a=a[np.clip(yy+dy,0,H-1).astype(int),(xx+dx).astype(int)%W]
    e=np.abs(a-np.roll(a,1,1)).max(-1)>8;e[1:]|=np.abs(a[1:]-a[:-1]).max(-1)>8
    m=Image.fromarray((e*255).astype('u1')).filter(ImageFilter.MaxFilter(max(3,int(w*c.k/2)*2+1)));o=Image.fromarray(a.astype('u1'));o.paste((42,31,26,255),(0,0),m);c.im=o;c.d=ImageDraw.Draw(o);return c
def grain(im,amt=.05,s=2,seed=1,big=.1):
    a=arr(im).copy();h,w=a.shape[:2];a[...,:3]*=(1+amt*2*noise(h,w,s,seed)+big*2*noise(h,w,70,seed+1))[...,None];return img(a)
def sky(t,st,disc=None,lv=0,stars=0):
    """disc = (x, y, radius, colour) in game units."""
    w,h=round(960*t.k),round(540*t.k);a=grad(w,h,st);im=img(dither(a,lv) if lv else a);d=ImageDraw.Draw(im);r=np.random.default_rng(6)
    for _ in range(stars):d.point((int(r.integers(w)),int(r.integers(h//2))),fill=disc[3] if disc else '#ffffff')
    if disc:
        x,y,q,c=disc;S=4;m=Image.new('L',(w*S//2,h*S//2));ImageDraw.Draw(m).ellipse([v*t.k*S/2 for v in(x-q,y-q,x+q,y+q)],fill=255);m=m.resize((w,h),Image.LANCZOS if t.smooth else 0);im.paste(Image.new('RGBA',(w,h),c),(0,0),m)
    return im
def trees(t,w,seed,c,base=330,n=16):
    """Garden seen through the open bay: hills and pines."""
    z=t.cv(w,GR+10);r=np.random.default_rng(seed);p=r.uniform(0,6,3);f=lambda x:base-26*math.sin(x/w*math.tau*2+p[0])-14*math.sin(x/w*math.tau*5+p[1])
    for x in np.arange(0,w,2):z.rect(x,f(x),2.6,GR-f(x)+10,c[0])
    for _ in range(n):
        x=r.uniform(0,w);y=f(x)+14;h=r.uniform(50,110);z.rect(x-3,y-14,6,20,c[1])
        for j in range(4):q=h*(.13+.07*j);z.poly([(x-q,y-h+(j+1)*h*.24),(x+q,y-h+(j+1)*h*.24),(x,y-h+j*h*.2-6)],c[1])
    return z
def dojo(t,P,fin=lambda c:c):
    c=t.cv(960,GR);W,D,B,L,S,G,A,M=(P[k] for k in('wall','dark','beam','light','paper','grid','accent','metal'))
    c.rect(0,0,960,GR,W)
    for y in(330,366,402):c.rect(0,y,960,3,D)
    for x in range(0,960,60):c.rect(x,333,2,GR-333,D)
    c.rect(0,0,960,52,D)
    for x in range(20,960,80):c.rect(x,12,34,40,B)
    # bay 1: a lit paper screen
    c.rect(40,84,272,246,D);c.rect(48,92,256,230,S)
    for i in range(1,8):c.rect(48+i*32-1.5,92,3,230,G)
    for i in range(1,6):c.rect(48,92+i*38,256,3,G)
    c.rect(173,84,6,246,D)
    # bay 2: open to the garden
    c.rect(360,84,272,246,D);c.cut(368,92,256,222);c.rect(368,286,256,6,B)
    for x in range(376,624,24):c.rect(x,286,5,30,B)
    # bay 3: scroll, staffs and a gong
    c.rect(700,96,58,186,A);c.rect(708,108,42,162,S);c.rect(694,92,70,8,D);c.rect(694,278,70,8,D);c.ell(729,150,14,14,A);c.ell(729,150,7,7,S);c.rect(726,178,6,70,D);c.rect(716,196,26,5,D);c.rect(719,226,20,5,D)
    c.ell(852,186,46,46,D);c.ell(852,186,40,40,M);c.ell(852,186,16,16,D);c.ell(852,186,11,11,M);c.rect(796,128,112,8,B);c.rect(796,128,8,202,B);c.rect(900,128,8,202,B)
    for x in(772,780,788) :c.rect(x,150,3,180,M if x!=780 else B)
    # posts, beam and lanterns
    for x in(0,320,640):
        c.rect(x-2,52,32,GR-52,D);c.rect(x,52,28,GR-52,B);c.rect(x+3,52,4,GR-52,L)
        X=x+14;c.rect(X-1.5,70,3,22,D);c.rr(X-15,92,30,40,9,A);c.rect(X-11,100,22,24,P['glow']);c.rect(X-12,88,24,6,D);c.rect(X-12,130,24,6,D)
    c.rect(0,52,960,20,B);c.rect(0,52,960,3,L);c.rect(0,72,960,4,D)
    f=t.cv(320,112,P['floor'])
    for y in(16,40,72):f.rect(0,y,320,2.6,P['floord'])
    for i,(x,y) in enumerate(((40,16),(170,16),(250,40),(110,40),(20,72),(210,72))):f.rect(x,y,2.6,(24,24,32,32,40,40)[i],P['floord'])
    f.rect(0,0,320,12,P['mat']);f.rect(0,12,320,4,D)
    for x in(0,160):f.rect(x,0,5,12,A)
    e=t.cv(96,40);e.rect(0,0,96,18,D);e.rect(2,2,92,13,P.get('led',L));e.rect(2,11,92,4,B);e.rect(0,0,96,3,L)
    for x in(8,82):e.rect(x,3,6,12,A)
    e.poly([(10,18),(20,18),(30,38),(24,38)],D);e.poly([(86,18),(76,18),(66,38),(72,38)],D)
    fin(c);fin(f);fin(e);c.im=P['wash'](c.im) if 'wash' in P else c.im;lip=P.get('lip',L)
    for q,w in((f,320),(e,96)):q.rect(0,0,w,3.4,lip)
    sk=t.L('d4-sky',sky(t,P['sky'],P.get('disc'),P.get('lv',0),P.get('stars',0)),par=.02);tr=fin(trees(t,1200,4,P['trees']))
    t.scene('D4',P['sky'][0][1],[sk,t.L('d4-garden',tr,par=.25),t.L('d4-hall',c,par=1)],dict(img=t.save('d4-floor',f),scale=round(1/t.k,4),up=0,fill=P['floor'],edge=lip),dict(img=t.save('d4-ledge',e),scale=round(1/t.k,4),up=0,cap=round(26*t.k)),['rgba(0,0,0,0)',P['drop']])
def tower(t,P,fin=lambda c:c):
    c=t.cv(960,GR);W,D,B,L,A,M,S=(P[k] for k in('wall','dark','beam','light','accent','metal','paper'))
    c.rect(0,0,960,GR,W);c.rect(0,0,960,44,D);c.rect(0,44,960,4,L)
    for x in range(30,960,120):c.rect(x,20,60,6,P['glow'])
    # the window front
    c.rect(34,66,566,292,D);c.cut(42,74,550,276)
    for x in(178,314,450):c.rect(x,66,8,292,D);c.rect(x+2,66,2,292,B)
    c.rect(34,262,566,5,D);c.rect(34,350,566,10,B);c.rect(34,350,566,3,L)
    # the collection: styles hanging on the wall, each under its lamp
    for i,x in enumerate((652,754,856)):
        c.rect(x-4,96,88,150,M);c.rect(x,100,80,142,D);c.poly([(x+30,100),(x+50,100),(x+76,242),(x+4,242)],P['beamlight']);c.rect(x+30,94,20,7,P['glow']);X=x+40
        if i==0:c.rr(X-17,142,34,40,13,A);c.rect(X-12,178,24,22,A);c.rect(X-14,194,28,8,S);c.ell(X-17,166,8,11,A)
        if i==1:c.poly([(X-4,130),(X+4,130),(X+3,196),(X-3,196)],S);c.rect(X-15,194,30,6,M);c.rect(X-4,200,8,22,A)
        if i==2:c.ell(X,160,24,30,S);c.poly([(X-18,148),(X-4,156),(X-16,162)],D);c.poly([(X+18,148),(X+4,156),(X+16,162)],D);c.rect(X-11,174,22,6,A);c.poly([(X-20,136),(X-27,112),(X-9,130)],A);c.poly([(X+20,136),(X+27,112),(X+9,130)],A)
        c.rect(x+14,256,52,12,M);c.rect(x+20,260,40,3,D)
    c.rect(0,372,960,GR-372,P['base']);c.rect(0,372,960,4,M)
    for x in range(0,960,120):c.rect(x+12,388,96,38,D);c.rect(x+15,391,90,32,P['base'])
    for x in(0,612):
        c.rect(x-2,44,30,GR-44,D);c.rect(x,44,26,GR-44,B);c.rect(x+3,44,4,GR-44,L);c.rect(x-5,84,36,8,M);c.rect(x-5,GR-18,36,18,M)
    f=t.cv(240,112,P['floor'])
    for x in(0,120):f.rect(x,20,2.6,92,P['floord'])
    f.rect(0,62,240,2.6,P['floord'])
    for x,y in((20,30),(140,72)):f.poly([(x+30,y),(x+60,y+14),(x+30,y+28),(x,y+14)],P['floord'])
    f.rect(0,0,240,14,P['mat']);f.rect(0,14,240,5,M)
    e=t.cv(96,34);e.rect(0,0,96,17,D);e.rect(2,2,92,12,P.get('led',L));e.rect(2,10,92,4,B);e.rect(0,0,96,3,L)
    for x in range(30,66,12):e.rect(x,7,6,4,D)
    for x in(5,13,78,86):e.rect(x,6,5,6,M)
    fin(c);fin(f);fin(e);c.im=P['wash'](c.im) if 'wash' in P else c.im;lip=P.get('lip',L)
    for q,w in((f,240),(e,96)):q.rect(0,0,w,3.4,lip)
    a,b=P['city'];lit=P['lit'];kw=dict(ws=(7,9),gap=(15,20),ant=.5) if t.k>=.5 else dict(ws=(6,6),gap=(15,18),ant=.5)
    far=fin(skyline(t,1200,61,130,220,(50,110),a,a[-1],[a[-1]]+lit,.35,**kw));near=fin(skyline(t,1440,67,70,140,(90,170),b,b[-1],[b[-1]]+lit,.45,**kw))
    sk=t.L('d5-sky',sky(t,P['sky'],P.get('disc'),P.get('lv',0),P.get('stars',0)),par=.02)
    t.scene('D5',P['sky'][0][1],[sk,t.L('d5-far',far,par=.08),t.L('d5-near',near,par=.2),t.L('d5-hall',c,par=1)],dict(img=t.save('d5-floor',f),scale=round(1/t.k,4),up=0,fill=P['floor'],edge=lip),dict(img=t.save('d5-ledge',e),scale=round(1/t.k,4),up=0,cap=round(26*t.k)),['rgba(0,0,0,0)',P['drop']])
q64=lambda im,n:img(np.concatenate([np.round(arr(im)[...,:3]*3)/3,(arr(im)[...,3:]>.5)*1.],-1))
def bit8():
    t=Th('bit8',1/3,False);t.post=q64
    dojo(t,dict(wall='#550000',dark='#000000',beam='#aa5500',light='#ffaa55',paper='#aaaa55',grid='#550000',accent='#aa0000',metal='#aaaa00',glow='#ffff55',floor='#555500',floord='#000000',mat='#aaaa55',lip='#ffffff',trees=['#005500','#000000'],sky=[(0,'#000000'),(.4,'#000055'),(.8,'#5555aa')],disc=(250,150,30,'#ffffaa'),lv=3,stars=50,drop='rgba(0,0,0,1)'))
    tower(t,dict(wall='#000055',dark='#000000',beam='#555555',light='#aaaaaa',paper='#ffffff',accent='#aa0000',metal='#aa5500',glow='#ffff55',beamlight='#555500',base='#550055',floor='#000055',floord='#0000aa',mat='#aa0055',lip='#ffffff',city=(['#550055','#000055'],['#000000','#000000']),lit=['#ffaa55','#5555ff'],sky=[(0,'#000055'),(.35,'#5500aa'),(.6,'#ff5555'),(.8,'#ffaa55')],lv=3,drop='rgba(0,0,0,1)'));t.write()
def office():
    t=Th('office',1/3,False)
    dojo(t,dict(wall='#7d6a52',dark='#3a2e28',beam='#6b4a34',light='#a87c54',paper='#d8d0b4',grid='#8a7558',accent='#a83a32',metal='#b89a4c',glow='#ffe7a8',floor='#6a5440',floord='#4a3a2e',mat='#a3a878',lip='#e8e4c0',trees=['#7fa88a','#4c7a62'],sky=[(0,'#5fa4d0'),(.6,'#a8d0e0'),(1,'#d8e8e0')],lv=14,drop='rgba(24,18,16,1)'))
    tower(t,dict(wall='#4a5568',dark='#232a38',beam='#6b788c',light='#a8b6c6',paper='#f0ece0',accent='#c8402f',metal='#c09a4a',glow='#fff4c8',beamlight='#5c5a50',base='#3a4354',floor='#3c4252',floord='#2c3240',mat='#8a3038',lip='#f0e0b8',city=(['#8a9ab8','#7c8aae','#a8b4c8'],['#4f5f80','#465474','#62729a']),lit=['#ffe0a0','#c8d8e8'],sky=[(0,'#5a78b8'),(.35,'#b0a8c8'),(.6,'#f5b890'),(.8,'#ffd8a0')],lv=14,drop='rgba(16,18,28,1)'));t.write()
def samurai():
    t=Th('samurai',1/2,False)
    dojo(t,dict(wall='#4a2436',dark='#1e0e20',beam='#6b3a30',light='#b87048',paper='#e8b878',grid='#8a5636',accent='#a82830',metal='#c8923c',glow='#ffe0a0',floor='#4a2a2c',floord='#2a1420',mat='#8a8a52',lip='#ffd58a',trees=['#3a2a5c','#221840'],sky=[(0,'#1a1238'),(.3,'#4a2a68'),(.55,'#a84a68'),(.75,'#e88a6a')],disc=(300,150,44,'#fff0c8'),lv=12,stars=40,drop='rgba(16,6,20,1)'))
    tower(t,dict(wall='#3a1a30',dark='#180a1c',beam='#7a2430',light='#d8a048',paper='#fff0d0',accent='#c8322f',metal='#d8a048',glow='#ffe0a0',beamlight='#4a2c34',base='#541e30',floor='#301828',floord='#4a2438',mat='#a82830',lip='#ffd58a',city=(['#8a4a70','#7a3f68'],['#4a2450','#3a1c44']),lit=['#ffc86a','#ff9a6a'],sky=[(0,'#2a1a4a'),(.3,'#8a3560'),(.5,'#f07a5a'),(.75,'#ffd08a')],disc=(330,230,70,'#fff0c8'),lv=12,drop='rgba(14,6,18,1)'));t.write()
def beach():
    t=Th('beach',1.5,True,ss=2)
    def wash(to,k):
        """Fades the wall behind the fighters, so their ink lines stay the strongest."""
        def f(im):a=arr(im).copy();a[...,:3]=a[...,:3]*(1-k)+rgb(to)*k;return img(a)
        return f
    dojo(t,dict(wash=wash('#e4f2e6',.5),led='#ffffff',wall='#d8eede',dark='#a8cdb8',beam='#e0b47c',light='#f0d0a0',paper='#fff8e8',grid='#e8c99a',accent='#e8867c',metal='#ffe07a',glow='#fff3b0',floor='#d0a068',floord='#a87a4a',mat='#a8d8a0',lip=K,trees=['#8fd0a0','#5fbf7a'],sky=[(0,'#9fe2f2'),(1,'#9fe2f2')],disc=(520,130,34,'#ffe98a'),drop='rgba(60,40,34,1)'),ink)
    tower(t,dict(wash=wash('#dcf0f6',.35),led='#ffffff',wall='#bfe0ea',dark='#6f9fb8',beam='#8fc0d4',light='#e8f8fc',paper='#ffffff',accent='#e8665c',metal='#ffd86a',glow='#fff8d0',beamlight='#92bccd',base='#a8d0de',floor='#e0b8c8',floord='#c898ac',mat='#e8867c',lip=K,city=(['#f9d9c8','#e4d9f2','#f9edc4'],['#f2b4a0','#c2ccf0','#a4d8cd']),lit=['#ffffff','#e4f6fb'],sky=[(0,'#ffc0a0'),(1,'#ffc0a0')],disc=(300,170,46,'#fff0a0'),drop='rgba(50,40,64,1)'),ink)
    for n in('D4','D5'): # the white ledge of the other districts: a smaller one clogs up with ink
        os.remove(f'{OUT}/beach/'+t.sc[n]['ledge']['img']);t.files.discard(t.sc[n]['ledge']['img']);t.sc[n]['ledge']=dict(img='ledge.webp',scale=round(1/t.k,4),up=0,cap=round(30*t.k))
    t.write()
def nineties():
    t=Th('nineties',1.25,True)
    def post(im,n):
        if 'sky' in n:return im
        a=arr(grain(wblur(im,.6),.05,2,7,.12)).copy();h=a.shape[0]
        if 'hall' in n:a[...,:3]*=np.clip(1.12-np.linspace(0,.62,h),.3,1.2)[:,None,None]
        if 'floor' in n or 'ledge' in n:a[:round(3*t.k),:,:3]=np.where(a[:round(3*t.k),:,3:]>.5,rgb('#d8ccb4'),0)
        return img(a)
    t.post=post
    dojo(t,dict(wall='#5a4a3c',dark='#1c1714',beam='#54392a',light='#7d5a42',paper='#c9b48c',grid='#5a4636',accent='#7a2420',led='#a07a58',metal='#9a7c3e',glow='#f0cf90',floor='#4a3a2e',floord='#2a211b',mat='#7d7a58',lip='#d8ccb4',trees=['#3a4a4a','#222e30'],sky=[(0,'#2a3440'),(.5,'#6a7478'),(1,'#a8a090')],disc=(260,140,26,'#e8e0c8'),drop='rgba(8,7,8,1)'))
    tower(t,dict(wall='#34363e',dark='#14151a',beam='#4c5058',light='#8a9098',paper='#d8d4c8',accent='#8c1f22',metal='#a88a44',glow='#fff0c8',beamlight='#3c3a34',base='#26282e',floor='#26272d',floord='#3a3c44',mat='#6a1c22',lip='#d8ccb4',city=(['#5a5060','#4c4654'],['#2c2a36','#23222c']),lit=['#e0b070','#a0b0c8'],sky=[(0,'#2c3048'),(.35,'#7a5868'),(.6,'#d88a5c'),(.8,'#f0c088')],drop='rgba(6,6,9,1)'));t.write()
def six():
    P=['#14101f','#3b2350','#7a2f5c','#e8433f','#ffb25a','#fff1cf'];pal=np.stack([rgb(h) for h in P]);t=Th('six',1/2,False)
    def post(im,n):
        a=arr(im);d=np.abs(a[...,None,:3]-pal).sum(-1);z=np.ones(a.shape,np.float32);z[...,:3]=pal[d.argmin(-1)];z[...,3]=a[...,3]>.5;z[z[...,3]==0]=0;return img(z)
    t.post=post
    def skyd(st,disc):
        """Two-tone dithered sky, as in the other districts."""
        w,h=480,270;y=np.interp(np.linspace(0,1,h),[s[0] for s in st],[s[1] for s in st])[:,None]*np.ones((1,w));b=BAY[np.arange(h)[:,None]%4,np.arange(w)[None]%4];k=np.clip(np.round(y+b*.95),0,2).astype(int);z=np.ones((h,w,4),np.float32);z[...,:3]=pal[k];yy,xx=np.mgrid[0:h,0:w];x,v,r=disc;z[np.hypot(xx-x/2,yy-v/2)<r/2,:3]=pal[5];return img(z)
    a,b,c,r,o,w=P;st=sky
    globals()['sky']=lambda *x:skyd([(0,.7),(.35,1.5),(.65,2.2)],(300,150,30))
    dojo(t,dict(wall=b,dark=a,beam=a,light=c,paper=c,grid=b,accent=c,metal=c,glow=o,led=o,floor=b,floord=a,mat=c,lip=o,trees=[b,a],sky=[(0,b)],drop='rgba(20,16,31,1)'))
    globals()['sky']=lambda *x:skyd([(0,1),(.4,2),(.7,2.4)],(330,210,44))
    tower(t,dict(wall=b,dark=a,beam=a,light=c,paper=o,accent=c,metal=c,glow=o,beamlight=b,led=o,base=a,floor=b,floord=a,mat=c,lip=o,city=([b,a],[a,a]),lit=[c,c],sky=[(0,b)],drop='rgba(20,16,31,1)'))
    globals()['sky']=st;t.write()
for n,f in dict(bit8=bit8,office=office,samurai=samurai,beach=beach,nineties=nineties,six=six).items():
    if not WANT or n in WANT:f()
