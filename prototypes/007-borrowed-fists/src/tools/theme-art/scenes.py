"""Paints the scenery of the three pixel themes and writes theme.json (DESIGN.md, Art themes). Run fighters.py first.
Usage: python tools/theme-art/scenes.py <assets/incoming/style-packs> <public/art/themes> [theme ...]"""
import os,sys;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from kit import *
# ---------------------------------------------------------------- 8-bit console: a 64-colour palette, 320x180
def bit8():
    t=Th('bit8',1/3,False);t.post=lambda im,n:img(np.concatenate([np.round(arr(im)[...,:3]*3)/3,(arr(im)[...,3:]>.5)*1.],-1))
    b=Image.open(g1('brawler-asset-tile-set-market*/x/*/*/sprite49*')).convert('RGBA');up=23*3
    a=arr(b.crop((16,16,784,143))).copy();m=(a[...,0]>.6)&(a[...,2]<.3);a[m,:3]*=.67;wall=img(a) # bricks one step darker than the fighters
    led=deck(t,'ledge','#5555aa','#ffffff','#000000','#ffff55')
    t.scene('D1','#000000',[t.L('d1-street',wall,y=GR-up-127*3,par=1)],dict(img=t.save('d1-ground',b.crop((352,143,416,205))),scale=3,up=up,fill='#555555',edge='#aaaaaa'),led,['rgba(0,0,0,0.85)','rgba(0,0,0,1)'])
    def sky(st):
        im=img(dither(grad(320,180,st),3));d=ImageDraw.Draw(im);r=np.random.default_rng(3)
        for i in range(60):d.point((int(r.integers(320)),int(r.integers(70))),fill='#ffffff' if i%3 else '#55ffff')
        d.ellipse((232,18,256,42),fill='#ffffaa');d.ellipse((238,24,241,27),fill='#aaaa55');d.ellipse((246,31,250,35),fill='#aaaa55');return im
    s2=t.L('sky2',sky([(0,'#000000'),(.35,'#000055'),(.6,'#550055'),(.85,'#aa0055'),(1,'#ff5555')]))
    f=t.L('d2-far',skyline(t,1200,5,120,250,(50,110),['#000055','#000000'],'#0000aa',[None,'#5555ff','#0000aa'],.45,(6,6),(15,18)),par=.2)
    n=t.L('d2-near',skyline(t,1440,11,60,170,(90,170),['#000000','#550000'],'#550055',[None,'#ffff55','#ffaa00'],.4,(9,12),(24,30)),par=.45)
    t.scene('D2','#000000',[s2,f,n],roof(t,'d2-ground',288,'#550000','#aaaaaa','#ffffff','#000000',(12,24,['#aa5500','#aa5500','#aa0000']),(30,36,96,'#000000',['#55aaff','#ffff55','#0000aa'])),led,['rgba(0,0,0,0)','rgba(0,0,0,0.95)'])
    s3=t.L('sky3',sky([(0,'#000000'),(.5,'#000055'),(1,'#0055aa')]));mv=[s3,dict(f,par=.1,speed=60),dict(n,par=.3,speed=300)]
    t.scene('D3','#000000',mv,car(t,'d3-car',288,'#0055aa','#aaaaaa','#ffffff','#000000','#ff0000','#000000',['#ffff55','#ffffaa','#55aaff'],'#000055','#55aaff'),led,['rgba(0,0,0,0)','rgba(0,0,0,0.95)'])
    t.scene('D3in','#000000',mv+[t.L('d3-wall',inside(t,'#005555','#aaaaaa','#000000','#ffffff'),par=1)],roof(t,'d3-floor',96,'#555555','#aaaaaa','#ffffff','#000000',deep='#000000'),led,['rgba(0,0,0,0)','rgba(0,0,0,0.95)']);t.write()
# ---------------------------------------------------------------- office rage
def office():
    t=Th('office',1/3,False);D='business-of-rage-characeter-beatemup-2d/x/*/level1-';p,bk=op(D+'principal.png'),op(D+'background.png');up=15*3
    city=bk.crop((0,90,496,172));ct=arr(city).copy();ct[np.abs(ct[...,:3]-ct[0,0,:3]).max(-1)<.02]=0
    def town(k,tone,mx):
        a=ct.copy();a[...,:3]=(a[...,:3]*(1-mx)+rgb(tone)*mx)*k;q=img(a);im=Image.new('RGBA',(496,180));im.paste(q,(0,62),q);z=a[70:78];c=z[z[...,3]>0].mean(0);ImageDraw.Draw(im).rectangle((0,143,496,180),fill=tuple(int(v*255) for v in c[:3])+(255,));return im
    led=deck(t,'ledge','#6b7684','#dfe6ea','#232a33','#f4c20d')
    t.scene('D1','#4f97c8',[t.L('d1-city',town(1,'#4f97c8',.12),par=.15),t.L('d1-street',p.crop((0,0,500,162)),y=GR-up-162*3,par=1)],dict(img=t.save('d1-ground',p.crop((20,162,484,210))),scale=3,up=up,fill='#55544e',edge='#8d8c80'),led,['rgba(20,24,30,0.75)','rgba(10,12,16,1)'])
    sk=lambda st:img(dither(grad(320,180,st),14,.9))
    s2=t.L('sky2',sk([(0,'#3f6fae'),(.45,'#7fa7cf'),(.75,'#f2c08a'),(1,'#f5a56a')]))
    mid=skyline(t,1440,21,60,170,(110,190),['#5d6f86','#6d7f90','#54647c'],'#8296a8',['#42536a','#8fb4cf','#42536a','#e8d8a0'],.35,(12,15),(27,33))
    t.scene('D2','#3f6fae',[s2,t.L('d2-city',town(.9,'#d89a8a',.25),y=-6,par=.18),t.L('d2-near',mid,par=.42)],roof(t,'d2-ground',384,'#7a7466','#b9b4a4','#efeadb','#4a463e',(15,36,['#7f796b','#777163','#837d70']),(36,42,96,'#37352f',['#37506a','#4f7898','#e8d8a0'])),led,['rgba(22,26,36,0)','rgba(16,18,26,0.95)'])
    mv=[t.L('sky3',sk([(0,'#1c2440'),(.5,'#46406c'),(.8,'#b0607a'),(1,'#e88a6a')])),t.L('d3-city',town(.62,'#5a3f70',.45),par=.1,speed=70),t.L('d3-near',skyline(t,1440,27,50,140,(110,190),['#2b2b48','#33304f'],'#4b4568',['#20203a','#f2c36a','#20203a'],.5,(12,15),(27,33)),par=.3,speed=320)]
    t.scene('D3','#1c2440',mv,car(t,'d3-car',288,'#8c98a2','#c3ccd2','#ffffff','#3c4650','#d8402f','#2b333c',['#ffe7a8','#ffe7a8','#6f97b4'],'#3c4650','#5f6b75'),led,['rgba(18,16,30,0)','rgba(12,10,20,0.95)'])
    def poster(c):c.rect(8,120,22,50,'#f4f1e4');c.rect(11,126,16,14,'#c8402f');c.rect(11,146,16,3,'#24323f');c.rect(11,153,12,3,'#24323f')
    t.scene('D3in','#1c2440',mv+[t.L('d3-wall',inside(t,'#8f948c','#d8d8cc','#4a5458','#fff8dc',extra=poster),par=1)],roof(t,'d3-floor',96,'#54606a','#8a949a','#e6eaec','#2e363c',deep='#2e363c'),led,['rgba(18,16,30,0)','rgba(12,10,20,0.95)']);t.write()
# ---------------------------------------------------------------- samurai duel
def samurai():
    t=Th('samurai',1/2,False);W=480
    def sky(st,disc,dc,cut=None,stars=0,bands=10):
        y=np.floor(np.linspace(0,1,270)*bands*1.0001)/bands;a=np.ones((270,W,4),np.float32)
        for i in range(3):a[...,i]=np.interp(y,[s[0] for s in st],[rgb(s[1])[i] for s in st])[:,None]
        yy,xx=np.mgrid[0:270,0:W];x,yc,r=disc;q=np.hypot(xx-x,yy-yc);g=np.random.default_rng(2)
        for i in range(stars):a[g.integers(120),g.integers(W),:3]=rgb('#ffe9d0')
        a[q<r,:3]=rgb(dc)
        if cut:a[(q<r)&(yy>yc)&((yy%9)<(yy-yc+4)/7),:3]=rgb(cut)
        return img(a)
    def ridge(w,b,am,seed,c,trees=0):
        z=Cv(w,GR+110,.5);r=np.random.default_rng(seed);ph=r.uniform(0,6,4);f=lambda x:b-am*(np.sin(x/w*math.tau*2+ph[0])*.5+np.sin(x/w*math.tau*5+ph[1])*.3+np.sin(x/w*math.tau*11+ph[2])*.12)
        for x in np.arange(0,w,2):z.rect(x,f(x),2,GR+120-f(x),c)
        for i in range(trees):
            x=r.uniform(0,w);y=f(x)+8;h=r.uniform(40,90);z.rect(x-2,y-10,4,14,c)
            for j in range(4):q=h*(.12+.07*j);z.poly([(x-q,y-h+(j+1)*h*.24),(x+q,y-h+(j+1)*h*.24),(x,y-h+j*h*.2-6)],c)
        return z
    led=deck(t,'ledge','#8a5636','#ffc86a','#2a1228','#c8322f')
    def torii(c,x,s=1,a='#b02c34',b='#7a1c2c',k='#2a1228'):
        for X in(0,100*s):c.rect(x+X,GR-150*s,12*s,150*s,a);c.rect(x+X+8*s,GR-150*s,4*s,150*s,b)
        c.poly([(x-34*s,GR-172*s),(x+146*s,GR-172*s),(x+154*s,GR-184*s),(x-42*s,GR-184*s)],k);c.rect(x-26*s,GR-172*s,164*s,10*s,a);c.rect(x-12*s,GR-128*s,136*s,9*s,a);c.rect(x+48*s,GR-162*s,16*s,34*s,k)
    def lantern(c,x,y=GR):
        c.rect(x+6,y-54,10,54,'#3a2038');c.rect(x,y-60,22,6,'#2a1228');c.rect(x+2,y-78,18,18,'#ffc86a');c.rect(x+9,y-78,4,18,'#c8322f');c.poly([(x-6,y-78),(x+28,y-78),(x+16,y-92),(x+6,y-92)],'#2a1228')
    n=Cv(1920,GR+10,.5);r=np.random.default_rng(9)
    torii(n,180);torii(n,1150,1.12)
    for x in(620,900,1620):lantern(n,x)
    for x in(1420,1800,420):
        n.rect(x,GR-190,14,190,'#2a1228');n.line([(x+6,GR-120),(x+60,GR-170)],'#2a1228',8);n.line([(x+6,GR-90),(x-46,GR-150)],'#2a1228',7)
        for j in range(30):a,q=r.uniform(0,6.3),r.uniform(0,1)**.5;n.ell(x+8+math.cos(a)*q*92,GR-190+math.sin(a)*q*52,r.uniform(12,24),r.uniform(9,16),['#d87a88','#b8556f','#e8a0a4'][r.integers(3)])
    for i in range(260):x,h=r.uniform(0,1920),r.uniform(8,28);n.line([(x,GR+8),(x+r.uniform(-8,8),GR-h)],['#4c2042','#5c2440','#3a1a38'][r.integers(3)],2)
    g=Cv(320,112,.5,bg='#2a1230');g.rect(0,0,320,3,'#e0683f');g.rect(0,3,320,5,'#5c2440')
    for i in range(90):g.rect(r.uniform(0,320),r.uniform(12,104),r.integers(6,22),2,['#46203f','#3a1a38','#54284a'][r.integers(3)])
    dusk=t.L('sky1',sky([(0,'#3b1f4f'),(.3,'#7c3a55'),(.55,'#e06a4a'),(.78,'#ffc86a'),(1,'#ffc86a')],(258,124,74),'#ffe9b0','#ff9a55'))
    t.scene('D1','#3b1f4f',[dusk,t.L('d1-far',ridge(1200,330,70,1,'#b8484f'),par=.08),t.L('d1-mid',ridge(1440,372,42,5,'#7d2f4b',14),par=.2),t.L('d1-near',n,par=1)],dict(img=t.save('d1-ground',g),scale=2,up=0,fill='#2a1230',edge='#e0683f'),led,['rgba(28,10,34,0)','rgba(20,6,26,0.97)'])
    def pagoda(c,x,s,lv,k,e,win):
        y=GR+60
        for i in range(lv):
            w=(150-i*22)*s;h=58*s;c.rect(x-w*.36,y-h,w*.72,h,k)
            for m,j in enumerate((-.22,-.04,.14)):c.rect(x+w*j,y-h*.72,w*.08,h*.4,win if (i+m)%3 else k)
            c.poly([(x-w*.62,y-h+4),(x+w*.62,y-h+4),(x+w*.36,y-h-20*s),(x-w*.36,y-h-20*s)],e);c.poly([(x-w*.62,y-h+4),(x-w*.7,y-h-8*s),(x-w*.5,y-h-3)],e);c.poly([(x+w*.62,y-h+4),(x+w*.7,y-h-8*s),(x+w*.5,y-h-3)],e);y-=h+16*s
        c.rect(x-2,y-34*s,4,40*s,e)
    night=t.L('sky2',sky([(0,'#1a1238'),(.35,'#3a1f55'),(.65,'#8a3560'),(.9,'#e0685a'),(1,'#ff9a6a')],(360,74,30),'#fff0c8',None,70,14))
    c1=Cv(1200,GR+110,.5);c2=Cv(1600,GR+110,.5)
    for x,s,l in((120,.9,4),(380,.7,3),(640,1.05,5),(900,.75,3),(1090,.6,3)):pagoda(c1,x,s,l,'#5a2a58','#45204c','#e88a6a')
    for x,s,l in((160,1.3,3),(560,1.1,2),(930,1.5,3),(1320,1.2,2)):pagoda(c2,x,s,l,'#34183c','#22102e','#d89a50')
    c=Cv(192,124,.5);c.rect(0,12,192,112,'#6a2f3c');c.rect(0,12,192,34,'#2c3454')
    for x in range(0,192,16):c.rect(x+2,12,11,30,'#54628a');c.rect(x+4,12,3,30,'#7f90ba');c.ell(x+7,42,6,6,'#54628a');c.ell(x+7,42,2.5,2.5,'#2c3454')
    c.rect(0,8,192,8,'#2c3454');c.rect(0,12,192,3,'#ffc86a');c.rect(0,50,192,6,'#1c0c22')
    for x in(20,116):
        c.rect(x-3,66,62,58,'#1c0c22');c.rect(x,69,56,52,'#ffd58a');c.rect(x,92,56,3,'#8a5636')
        for j in(13,27,41):c.rect(x+j,69,3,52,'#8a5636')
    t.scene('D2','#1a1238',[night,t.L('d2-far',c1,par=.15),t.L('d2-near',c2,par=.4)],dict(img=t.save('d2-ground',c),scale=2,up=12,fill='#2a1230',edge='#ffc86a'),led,['rgba(24,10,36,0)','rgba(14,6,24,0.97)'])
    mv=[t.L('sky3',sky([(0,'#0c1230'),(.5,'#1f2a5a'),(.85,'#4a4a8a'),(1,'#7a6aa0')],(340,86,44),'#f4f0dc',None,90,16)),t.L('d3-far',ridge(1200,320,80,14,'#2a3466'),par=.08,speed=24),t.L('d3-mid',ridge(1440,370,40,16,'#1a2350',26),par=.2,speed=130),t.L('d3-near',ridge(1600,420,16,18,'#0f1636',30),par=.35,speed=380)]
    c=Cv(288,114,.5);c.rect(0,0,288,114,'#6b3f2a')
    for x in range(0,288,24):c.rect(x,14,2,86,'#4a2a20');c.rect(x+9,30+(x*7)%40,2,16,'#5a3424')
    c.rect(0,0,288,14,'#a8693c');c.rect(0,0,288,3,'#ffd58a');c.rect(0,14,288,5,'#2a1620')
    for i in range(3):
        x=i*96+22;c.rect(x-4,32,60,52,'#2a1620');c.rect(x,36,52,44,['#ffd58a','#f2b060','#ffd58a'][i]);c.rect(x,57,52,2,'#6b3f2a');c.rect(i*96+2,24,14,20,'#c8322f');c.rect(i*96+5,28,8,12,'#ffc86a')
        for j in(12,25,38):c.rect(x+j,36,2,44,'#6b3f2a')
    c.rect(0,94,288,8,'#8a1f2c');c.rect(0,102,288,4,'#2a1620')
    t.scene('D3','#0c1230',mv,dict(img=t.save('d3-car',c),scale=2,up=0,fill='#2a1620',edge='#ffd58a'),led,['rgba(10,10,32,0)','rgba(6,6,20,0.97)'])
    def sho(c):
        for x in range(0,384,24):c.rect(x,318,2,GR-318,'#3a2018')
        c.rect(20,56,22,34,'#c8322f');c.rect(24,62,14,22,'#ffd58a')
    t.scene('D3in','#0c1230',mv+[t.L('d3-wall',inside(t,'#5e3826','#a06c40','#2e1820','#ffd58a',frame='#3a2018',extra=sho),par=1)],roof(t,'d3-floor',96,'#5a3424','#b07a48','#ffd58a','#2a1620',(24,96,['#6b3f2a','#63392a']),deep='#2a1620'),led,['rgba(10,10,32,0)','rgba(6,6,20,0.97)']);t.write()
for n,f in dict(bit8=bit8,office=office,samurai=samurai).items():
    if not WANT or n in WANT:f()
