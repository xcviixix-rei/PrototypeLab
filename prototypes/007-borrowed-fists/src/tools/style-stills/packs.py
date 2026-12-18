import site,sys;sys.path.append(site.getusersitepackages());sys.path.insert(0,'.')
from lib import *
import glob,math,colorsys
from scipy import ndimage as nd
from PIL import ImageSequence,ImageOps
Image.MAX_IMAGE_PIXELS=None
OUT=sys.argv[1];g1=lambda p:sorted(glob.glob(p))[0]
op=lambda p:Image.open(g1(p)).convert('RGBA')
def flip(i):return i.transpose(Image.FLIP_LEFT_RIGHT)
def trim(i):return i.crop(i.getbbox())
def put(dst,im,cx,foot,k=1,f=False,res=0,rot=0,sh=None):
    im=trim(im)
    if f:im=flip(im)
    if k!=1:im=im.resize((round(im.width*k),round(im.height*k)),res)
    if rot:im=im.rotate(rot,expand=True,resample=res if res==0 else Image.BICUBIC);im=trim(im)
    if sh:d=Image.new('RGBA',dst.size,(0,0,0,0));w=im.width*.42;ImageDraw.Draw(d).ellipse((cx-w,sh[0]-sh[1],cx+w,sh[0]+sh[1]),fill=sh[2]);dst.alpha_composite(d)
    x,y=int(cx-im.width/2),int(foot-im.height);x0,y0=max(0,-x),max(0,-y);dst.alpha_composite(im.crop((x0,y0,im.width,im.height)),(x+x0,y+y0));return im.size
def hue(im,fn):
    a=np.asarray(im).astype(np.float32)/255;o=a.copy();R,G_,B=a[...,0],a[...,1],a[...,2];mx,mn=a[...,:3].max(-1),a[...,:3].min(-1);d=mx-mn+1e-6
    h=np.where(mx==R,((G_-B)/d)%6,np.where(mx==G_,(B-R)/d+2,(R-G_)/d+4))/6;s=d/(mx+1e-6);h,s,v=fn(h,s,mx)
    i=np.floor(h*6);f=h*6-i;p,q,t=v*(1-s),v*(1-f*s),v*(1-(1-f)*s);i=i.astype(int)%6
    for k,(r,g,b) in enumerate(((v,t,p),(q,v,p),(p,v,t),(p,q,v),(t,p,v),(v,p,q))):
        m=i==k;o[...,0][m]=r[m];o[...,1][m]=g[m];o[...,2][m]=b[m]
    o[...,3]=a[...,3];return Image.fromarray((np.clip(o,0,1)*255).astype('u1'))
def recol(lo,hi,to,sm=.4,k=1,sk=1):
    def fn(h,s,v):
        m=((h>=lo)&(h<=hi) if lo<hi else (h>=lo)|(h<=hi))&(s>sm)&(v>.12);return np.where(m,to,h),np.clip(np.where(m,s*sk,s),0,1),np.clip(np.where(m,v*k,v),0,1)
    return fn
def comp(im,x,y,r=3):
    a=np.asarray(im)[...,3]>40;L_,n=nd.label(nd.binary_dilation(a,iterations=r));k=L_[y,x]
    if not k:
        q=L_[max(0,y-25):y+25,max(0,x-25):x+25];k=np.bincount(q[q>0]).argmax()
    o=np.asarray(im).copy();o[L_!=k]=0;return trim(Image.fromarray(o))
def star(d,cx,cy,r1,r2,n,c1,c2,c3='#fff',ph=0):
    for rr,c,q in((1,c1,0),(.62,c2,.3)):
        d.polygon([(cx+math.cos(i*math.pi/n+ph+q)*(r1 if i%2==0 else r2)*rr,cy+math.sin(i*math.pi/n+ph+q)*(r1 if i%2==0 else r2)*rr) for i in range(2*n)],fill=c)
    d.ellipse((cx-r2*.4,cy-r2*.4,cx+r2*.4,cy+r2*.4),fill=c3)
def px(im):return im.convert('RGB').resize((1600,900),0)
def pbox(a,m,hh,line,p=5):
    def box(d,r,k):
        x0,y0,x1,y1=[int(v//p*p) for v in r];d.rectangle((x0,y0,x1-1,y1-1),fill=line);d.rectangle((x0+p,y0+p,x1-p-1,y1-p-1),fill={'a':a,'h':hh}.get(k,m))
    return box
sq=lambda c:(lambda d,x,y,r:d.rectangle((x-r,y-r,x+r,y+r),fill=c));C=UI+'chonk.ttf'
def sms():
    b=Image.open(g1('dl/brawler-asset-tile-set-market*/x/*/*/sprite49*')).convert('RGBA');im=Image.new('RGBA',(200,113));im.alpha_composite(b.crop((256,94,456,207)))
    R='dl/brawler-asset-character-renegade-sms/x/*/*/Renegade_';A='dl/brawler-asset-character-ranger-sms/x/*/*/SMS_Ranger_';S='dl/brawler-asset-character-soldier-nes/x/*/*/NES_Soldier_';Q='dl/adventure-series-character-agent-sms/x/*/*/SMS_Adv_'
    st=lambda p,i:(lambda q,w:q.crop((w*i,0,w*i+w,32)))(op(p),op(p).width//4);s=(92,2,(0,0,0,255))
    put(im,st(A+'Jump_Kick_strip4.png',2),84,78,sh=s);put(im,op(R+'Knock_Out.png'),112,74,f=True,sh=s)
    put(im,st(S+'Idle_1_strip4.png',0),18,90);put(im,op(S+'Punch_1.png'),44,93);put(im,st(R+'Idle_1_strip4.png',1),152,90,f=True);put(im,st(Q+'Idle_strip4.png',0),182,94,f=True)
    star(ImageDraw.Draw(im),101,60,11,4,6,'#ffffff','#ffff55');
    return hud(px(im.resize((1600,904),0).crop((0,0,1600,900))),dict(f=UI+'mo.ttf',k=.98,box=pbox('#aa0000','#000000','#000000','#ffffff',8),text='#fff',dim='#aaaaaa',key='#ffff55',keyt='#000',keyfn=sq('#ffff55'),heart='#ff5555',hline='#fff',gold='#ffff55',hl='#ffff55'))
def gb():
    b=Image.open(g1('dl/brawler-asset-tile-set-ori*/x/*/*/GB Oriental Gardens Sheet.png')).convert('RGBA');im=Image.new('RGBA',(160,90));im.alpha_composite(b.crop((672,90,832,180)));ImageDraw.Draw(im).rectangle((78,42,98,90),fill='#9bbc0f')
    K='dl/rpg-asset-character-kung-fu-man-gameboy/x/*/*/*/GB_Kung_Fu_Man_';s=(70,2,'#306230')
    put(im,op(K+'AttackKick_EAST.png'),66,60,sh=s);put(im,op(K+'HitHurt_WEST.png'),89,58,rot=-12,sh=s)
    i4=lambda p,i:op(p).crop((16*i,0,16*i+16,24));t=lambda y:(y,2,'#306230')
    put(im,i4(K+'Idle_EAST_strip4.png',0),18,68,sh=t(68));put(im,op(K+'AttackPunch_EAST.png'),38,73,sh=t(73));put(im,i4(K+'Idle_WEST_strip4.png',1),118,68,sh=t(68));put(im,op(K+'AttackPunch_WEST.png'),142,74,sh=t(74))
    d=ImageDraw.Draw(im);star(d,78,47,9,3,6,'#0f380f','#9bbc0f','#9bbc0f')
    P=np.array([rgb(x) for x in('#0f380f','#306230','#8bac0f','#9bbc0f')]);a=np.asarray(im.convert('RGB')).astype(np.float32)/255;a=P[((a[:,:,None]-P)**2).sum(-1).argmin(-1)];im=Image.fromarray((a*255).astype('u1')).resize((1600,900),0)
    a=np.asarray(im).copy();a[9::10]=(a[9::10]*.93).astype('u1');a[:,9::10]=(a[:,9::10]*.93).astype('u1')
    return hud(Image.fromarray(a),dict(f=UI+'mo.ttf',k=.98,box=pbox('#306230','#9bbc0f','#8bac0f','#0f380f',10),text='#0f380f',atext='#9bbc0f',dim='#0f380f',key='#0f380f',keyt='#9bbc0f',keyfn=sq('#0f380f'),heart='#0f380f',gold='#306230',hl='#9bbc0f'))
def office():
    D='dl/business-of-rage-characeter-beatemup-2d/';im=op(D+'x/*/level1-background.png');
    for n in('principal','foreground'):im.alpha_composite(op(D+f'x/*/level1-{n}.png'))
    im=im.crop((170,80,370,193));sh=Image.open(g1(D+'businessof*sheet_1.png')).convert('RGBA');e=op(D+'ennemy_streetboy-one_spritesheet.png');e2=op(D+'ennemy_streetboy-oneB_spritesheet.png')
    s=lambda y:(y,2,(0,0,0,90));F=lambda q,i,j:q.crop((50*i,50*j,50*i+50,50*j+50))
    a=np.asarray(sh).copy();a[:540]=0;a[598:]=0;a[:,:140]=0;a[:,212:]=0;boss=trim(Image.fromarray(a))
    put(im,F(e2,0,0),16,90,sh=s(90));put(im,F(e,1,1),42,94,sh=s(94));put(im,F(sh,4,3),84,91,sh=s(91));put(im,F(e,0,2),112,90,f=True,sh=s(90));put(im,F(e2,0,0),142,90,f=True,sh=s(90));put(im,boss,176,95,f=True,sh=s(95))
    star(ImageDraw.Draw(im),100,61,9,3,7,'#fff2a0','#ff9a3a');im=im.resize((1600,904),0).crop((0,0,1600,900))
    def box(d,r,k):d.rectangle((r[0]+6,r[1]+6,r[2]+6,r[3]+6),fill='#0006');d.rectangle(r,fill={'a':'#24323f','h':'#d8d4c4'}.get(k,'#f4f1e4'));d.rectangle((r[0],r[1],r[2],r[1]+9),fill='#c8402f' if k=='a' else '#7d8a94')
    return hud(px(im),dict(f=UI+'chonk.ttf',k=.95,box=box,text='#24323f',atext='#f4f1e4',dim='#24323f',key='#f4f1e4' ,keyt='#c8402f',keyfn=lambda d,x,y,r:(d.rectangle((x-r,y-r,x+r,y+r),fill='#f4f1e4',outline='#24323f',width=3)),heart='#c8402f',gold='#a0521a',hl='#ffcf6a',mv=('Haymaker','Punch','Dash','Throw')))
def digit():
    B='dl/bad-company*/';bg=op(B+'badcompany_0.png')
    # the pack's own street, with its line-up of fighters covered by copies of the empty pavement
    w,h=1600,900;a=np.asarray(bg.convert('RGB')).astype(np.float32)/255;sky=a[0:112];im=Image.new('RGBA',(w,h),'#4c4a46')
    top=Image.fromarray((a[0:112,330:730]*255).astype('u1')).resize((1600,448),Image.LANCZOS);im.paste(top,(0,90));im.paste(top.crop((0,0,1600,100)).transpose(Image.FLIP_TOP_BOTTOM),(0,0))
    n=noise(6,3)[:900,:1600];n2=noise(90,5)[:900,:1600];y=np.arange(900)[:,None]
    r=np.array(im.convert('RGB')).astype(np.float32)/255;road=np.clip(.30+.10*(n-.5)*2+.08*(n2-.5)*2+(y-600)/2600,0,1)[...,None]*np.array([1,.98,.94]);pv=np.clip(.52+.07*(n-.5)*2+.06*(n2-.5)*2,0,1)[...,None]*np.array([1,.98,.93]);r=np.where((y>=500)[...,None],pv,r);xx=np.arange(1600)[None,:];jl=(np.abs(((xx-800)/(1+(y-500)/260)+4000)%130)<1.6)&(y>=500)&(y<650);r=np.where(jl[...,None],r*.72,r);r=np.where((y>=640)[...,None],np.array([.66,.64,.6])*(1+.1*(n-.5))[...,None],r);r=np.where((y>=664)[...,None],road,r);r=np.where(((y>=800)&(y<812)&(xx%420<260))[...,None],np.array([.82,.72,.3])*(.8+.3*n)[...,None],r)
    r=r*(1.05-.5*np.hypot((xx-800)/1600,(y-430)/1000))[...,None]*np.array([1.0,.97,1.02]);im=Image.fromarray((np.clip(r,0,1)*255).astype('u1')).convert('RGBA')
    def th(n,fw,fh,i):
        s=Image.open(g1(B+n));r,c=divmod(i,30);q=s.crop((c*fw,r*fh,c*fw+fw,r*fh+fh)).convert('RGBA');return q
    g=Image.open(g1('dl/generic-woman*/human*'))
    def wo(i):g.seek(i);return g.convert('RGBA')
    S=lambda y:(y,13,(0,0,0,110));k=1.42
    put(im,th('boston_big_spritesheet*',341,258,2372),190,715,k,res=1,sh=S(712));put(im,th('adler_big_spritesheet*',348,305,36),430,752,k*1.02,res=1,sh=S(749))
    put(im,wo(40),725,590,1.75,res=1,sh=S(740));put(im,th('banderas_big_spritesheet*',339,258,1604),985,600,k*1.05,f=True,res=1,sh=S(745))
    put(im,th('callaghan_big_spritesheet*',313,247,36),1225,720,k,f=True,res=1,sh=S(717));put(im,th('boston_big_spritesheet*',341,258,1012),1440,785,k*1.04,f=True,res=1,sh=S(781))
    r=np.random.default_rng(3);d=ImageDraw.Draw(im);a=np.asarray(im).astype(np.float32)/255;yy,xx=np.mgrid[0:900,0:1600];q=np.hypot(xx-868,yy-408);a[...,:3]+=(np.exp(-(q/34)**2)*1.2+np.exp(-(q/95)**2)*.5)[...,None]*np.array([1,.85,.5]);im=Image.fromarray((np.clip(a,0,1)*255).astype('u1'));d=ImageDraw.Draw(im)
    for i in range(26):an=r.uniform(-2.2,2.2);l=r.uniform(40,150);d.line((868+math.cos(an)*l*.5,408+math.sin(an)*l*.5,868+math.cos(an)*l,408+math.sin(an)*l),fill='#ffe9a0',width=int(r.integers(2,5)))
    def box(d,r,k):
        for i in range(int(r[3]-r[1])):t=i/(r[3]-r[1]);c=(int(150-110*t),int(20-12*t),int(24-14*t),235) if k=='a' else (int(70-50*t),int(72-52*t),int(84-58*t),235);d.line((r[0],r[1]+i,r[2],r[1]+i),fill=c)
        d.rectangle(r,outline='#e0b850',width=3);d.rectangle((r[0]+4,r[1]+4,r[2]-4,r[3]-4),outline='#4a3410',width=1)
    return hud(im,dict(f='georgiab.ttf',k=.84,box=box,text='#fff6d8',dim='#d8d0bc',key='#e0b850',keyt='#3a0a0a',heart='#e02a2a',hline='#ffe0a0',hw=3,gold='#ffd24a',hl='#ffd24a',sw=1,sc='#000'))
def cartoon():
    w,h=1600,900;K='#2a1f1a';im=Image.new('RGBA',(w*2,h*2),'#8fdcf0');d=ImageDraw.Draw(im);r=np.random.default_rng(6)
    W_=lambda p:[(x*2+r.uniform(-4,4),y*2+r.uniform(-4,4)) for x,y in p]
    def poly(p,f,lw=9):
        q=[]
        for i in range(len(p)):
            (x0,y0),(x1,y1)=p[i],p[(i+1)%len(p)];n=max(1,int(math.hypot(x1-x0,y1-y0)/70));q+=[(x0+(x1-x0)*j/n,y0+(y1-y0)*j/n) for j in range(n)]
        q=W_(q);d.polygon(q,fill=f);d.line(q+q[:2],fill=K,width=lw,joint='curve')
    el=lambda cx,cy,rx,ry:[(cx+rx*math.cos(a/24*math.tau),cy+ry*math.sin(a/24*math.tau)) for a in range(24)]
    poly(el(360,170,74,74),'#ffe45c')
    for x,y in((720,150),(1250,210)):
        for dx,rx,ry in((-70,60,30),(70,64,32),(0,78,48)):poly(el(x+dx,y,rx,ry),'#ffffff')
        d.rectangle(((x-95)*2,(y-14)*2,(x+95)*2,(y+18)*2),fill='#fff')
    poly([(-20,400),(1620,400),(1620,560),(-20,560)],'#2fb4c8')
    for i in range(14):x,y=r.uniform(20,1560),r.uniform(425,505);d.line(W_([(x,y),(x+18,y-7),(x+38,y),(x+56,y-7)]),fill='#d8f6fa',width=8)
    poly([(-20,520),(400,505),(900,525),(1620,508),(1620,640),(-20,640)],'#f7e09a')
    for x,H_ in((95,330),(1490,290)):
        poly([(x-16,600),(x-4,H_),(x+16,H_),(x+18,600)],'#b07a45')
        for a in(-2.75,-2.2,-1.5,-.9,-.35,.1,3.05):
            ex,ey=x+math.cos(a)*150,H_+math.sin(a)*70+40;poly([(x,H_),((x+ex)/2,min(H_,ey)-40),(ex,ey),((x+ex)/2,min(H_,ey)-4)],'#4fb84a')
    poly([(1060,330),(1330,330),(1330,610),(1060,610)],'#ff8a5c');poly([(1085,405),(1305,405),(1305,500),(1085,500)],'#5a3a2e')
    for i in range(6):poly([(1030+i*55,290),(1085+i*55,290),(1085+i*55,372),(1057+i*55,392),(1030+i*55,372)],'#fff8e8' if i%2 else '#e8483c')
    poly([(-20,610),(1620,610),(1620,920),(-20,920)],'#dca768')
    for i in range(1,6):y=610+i*i*9+i*14;d.line(W_([(x,y) for x in range(-10,1640,80)]),fill='#8a5c34',width=7)
    for i in range(26):x,y=r.uniform(0,1600),r.uniform(630,880);d.line(W_([(x,y),(x+26,y)]),fill='#8a5c34',width=5)
    im=im.resize((w,h),Image.LANCZOS);J='dl/jampa-beatem-up-guys/';c1=op(J+'beatemupGuy1.png');c2=op(J+'beatemupGuy2.png');ag=lambda n:op(f'dl/angry-guy/x/*/{n}.png')
    f=lambda x,y:(int(x/.322),int(y/.322));S=lambda y:(y,14,(60,30,10,90))
    hk=comp(c1,*f(236,144));ht=comp(c1,*f(327,145)).height;k=270/ht
    pp=comp(c2,*f(104,237));gd=comp(c2,*f(212,240));fl=comp(c2,*f(117,145));a0=ag('idle_000');ak=275/trim(a0).height
    put(im,hue(a0,recol(.2,.45,.0)),105,742,ak,res=1,sh=S(742));put(im,hue(pp,recol(.2,.45,.78)),350,752,k,res=1,sh=S(749))
    put(im,hk,705,620,k,res=1,sh=S(745));put(im,hue(ag('jump_008'),recol(.2,.45,.6)),1015,610,ak,f=True,res=1,rot=-32,sh=S(745))
    put(im,hue(gd,recol(.2,.45,.08)),1250,745,k,f=True,res=1,sh=S(742));put(im,hue(ag('punch_000'),recol(.2,.45,.3)),1450,805,ak,f=True,res=1,sh=S(801))
    d=ImageDraw.Draw(im);star(d,862,560,84,36,9,K,K,K,.1);star(d,862,560,72,30,9,'#fff','#ffd23f','#ff8a3a',.1)
    def box(d,r,k):
        x0,y0,x1,y1=r;d.polygon([(x0+3,y0),(x1-2,y0+4),(x1,y1-2),(x0,y1)],fill={'a':'#ffd23f','h':'#fff8e8'}.get(k,'#ffffff'),outline=K,width=6)
    return hud(im,dict(f='comicbd.ttf',k=.88,up=False,box=box,text=K,dim=K,key='#e8483c',keyt='#fff',keyfn=lambda d,x,y,r:d.ellipse((x-r,y-r,x+r,y+r),fill='#e8483c',outline=K,width=3),heart='#e8483c',hline=K,gold='#b8402c',hl=K,mv=('Beach Kick','Kick','Big Hop','Punch')))
def boxers():
    w,h=1600,900;K='#262230';S2=2;im=Image.new('RGBA',(w*2,h*2),'#2b2350');d=ImageDraw.Draw(im);r=np.random.default_rng(2);R=lambda a,f,o=None,lw=0,rd=0:d.rounded_rectangle([v*2 for v in a],rd*2,fill=f,outline=o,width=lw*2)
    for row,(y,c) in enumerate(((300,'#3a2f6c'),(365,'#483a82'),(435,'#584898'))):
        for i in range(24):x=i*72+(row%2)*36-20+r.uniform(-6,6);q=r.uniform(28,36);yy=y+r.uniform(-12,12);d.ellipse([v*2 for v in(x-q,yy-q,x+q,yy+q)],fill=c);R((x-q*1.35,yy+q*.7,x+q*1.35,yy+170),c,rd=24)
    ly=Image.new('RGBA',im.size,(0,0,0,0));q=ImageDraw.Draw(ly)
    for x in(330,800,1270):q.polygon([(x*2-60,0),(x*2+60,0),(x*2+620,1300),(x*2-620,1300)],fill=(255,240,180,34))
    im.alpha_composite(ly);d=ImageDraw.Draw(im)
    for x in(330,800,1270):R((x-70,-20,x+70,22),'#ffd95a',K,6,10)
    R((-40,590,1640,920),'#f3ead8',K,8);d.polygon([v for p in((0,1184),(3200,1184),(3200,1330),(0,1330)) for v in p],fill='#fff8ea');R((-40,820,1640,960),'#3a78d8',K,8)
    for y,c in((395,'#ef4444'),(470,'#ffffff'),(545,'#3b82f6')):R((-20,y,1620,y+20),c,K,5,8)
    for x,c in((60,'#ef4444'),(1500,'#3b82f6')):R((x,345,x+52,640),'#d9dce6',K,6,8);R((x-12,375,x+64,580),c,K,6,16)
    im=im.resize((w,h),Image.LANCZOS);M=lambda p:op('dl/mini-boxing-character/x/MiniBoxing/*/'+p+'.png');N_=lambda p:op('dl/mini-boxing-character/x/MiniBoxingBLUE/*/'+p+'.png')
    sh=lambda y:(y,16,(60,40,60,90));red=lambda to,k=1,sk=1:recol(.94,.03,to,.62,k,sk)
    print(trim(M('Idle/*_000')).size);k=.62
    put(im,hue(M('Idle/*_003'),red(.36,.8)),150,742,k,res=1,sh=sh(739));put(im,hue(M('Walk/*_003'),red(.77,.95)),400,752,k,res=1,sh=sh(749))
    put(im,M('PunchRight/*_003'),705,740,k*1.12,res=1,sh=sh(737));put(im,N_('*/*Hurt_004'),985,690,k*1.05,f=True,res=1,rot=-16,sh=sh(745))
    put(im,hue(M('Blocking/*_004'),red(.12,1.1)),1235,745,k,f=True,res=1,sh=sh(742));put(im,hue(M('Walk/*_006'),red(.07,1.1)),1455,800,k*1.06,f=True,res=1,sh=sh(797))
    d=ImageDraw.Draw(im);star(d,858,575,92,42,8,K,K,K,.2);star(d,858,575,78,34,8,'#ffd95a','#fff','#fff',.2)
    def box(d,r,k):d.rounded_rectangle((r[0],r[1]+6,r[2],r[3]+6),22,fill=K);d.rounded_rectangle(r,22,fill={'a':'#ef4444','h':'#fff0c8'}.get(k,'#ffffff'),outline=K,width=6)
    return hud(im,dict(f='ariblk.ttf',k=.76,box=box,text=K,atext='#fff',dim=K,key='#ffd95a',keyt=K,keyfn=lambda d,x,y,r:d.ellipse((x-r,y-r,x+r,y+r),fill='#ffd95a',outline=K,width=4),heart='#ef4444',hline=K,gold='#c2571a',hl='#fff',mv=('Big Right','Punch','Dash','Uppercut')))
def samurai():
    w,h=320,180;y=np.arange(h)[:,None]*np.ones((1,w));x=np.arange(w)[None,:]*np.ones((h,1));t=np.floor(np.clip(y/128,0,1)*9)/9
    a=mix(rgb('#3b1f4f')*np.ones((h,w,3)),rgb('#ff7a45'),np.clip(t*1.15,0,1));a=mix(a,rgb('#ffc86a'),np.clip((t-.7)*3,0,1));q=np.hypot(x-172,y-84);a[q<50]=rgb('#ffe9b0');a[(q<50)&(y>84)&((y.astype(int)%8)<(y-78)/9)]=rgb('#ff9a55')
    def ridge(b,am,s,c,sd):
        r=np.random.default_rng(sd);p=r.uniform(0,6,4);l=b-am*(np.sin(np.arange(w)/s+p[0])*.5+np.sin(np.arange(w)/(s*.43)+p[1])*.3+np.sin(np.arange(w)/(s*.17)+p[2])*.12);a[y>l[None,:]]=rgb(c)
    ridge(104,22,34,'#b8484f',1);ridge(117,13,24,'#7d2f4b',5);ridge(128,7,17,'#4c2042',9)
    im=Image.fromarray((np.clip(a,0,1)*255).astype('u1')).convert('RGBA');d=ImageDraw.Draw(im);T='#8a1f2c';T2='#c8322f'
    for X in(43,87):d.rectangle((X,76,X+5,142),fill=T2);d.rectangle((X+4,76,X+5,142),fill=T)
    d.polygon([(26,62),(110,62),(114,57),(22,57)],fill='#2a1228');d.rectangle((30,63,106,67),fill=T2);d.rectangle((38,82,98,86),fill=T2);d.rectangle((65,67,71,82),fill='#2a1228')
    d.rectangle((0,140,320,180),fill='#2a1230');d.rectangle((0,140,320,141),fill='#e0683f');r=np.random.default_rng(4)
    for i in range(420):X=int(r.uniform(0,320));H_=r.integers(2,7);d.line((X,141,X+r.integers(-1,2),141-H_),fill=['#5c2440','#2a1230','#8a3a48'][r.integers(3)])
    for i in range(90):X,Y=r.uniform(0,320),r.uniform(146,178);d.line((X,Y,X+r.integers(2,7),Y),fill='#46203f')
    s1=lambda n,i,fw,f:op(n+f+'.png').crop((fw*i,0,fw*i+fw,fw));m1,m2,m3='dl/mh1/x/*/*/','dl/mh2/x/*/*/','dl/mh3/x/*/*/'
    put(im,s1(m1,2,200,'Idle'),32,150);put(im,hue(s1(m2,1,200,'Idle'),recol(.55,.75,.4)),76,156)
    put(im,s1(m3,4,126,'Attack1'),146,149);put(im,s1(m2,1,200,'Take hit'),203,146,f=True,rot=-10)
    put(im,hue(s1(m1,5,200,'Idle'),recol(.85,.06,.12,.3)),247,151,f=True);put(im,s1(m2,0,200,'Attack1'),287,157,f=True)
    d=ImageDraw.Draw(im)
    for i in range(38):X,Y=r.uniform(0,320),r.uniform(6,170);c=['#ffc0b8','#ff8f8a','#ffe4d8'][r.integers(3)];d.rectangle((X,Y,X+1,Y),fill=c);d.point((X+1,Y+1),fill=c)
    star(d,186,118,9,3,5,'#fff','#ffe9b0')
    return hud(px(im),dict(f=UI+'chonk.ttf',k=.95,box=pbox('#8a1f2c','#1c0c22','#2a1230','#ffc86a'),text='#fff0d0',dim='#e8c8b0',key='#ffc86a',keyt='#1c0c22',keyfn=sq('#ffc86a'),heart='#e8433f',hline='#ffe9b0',gold='#ffc86a',hl='#ffe9b0',mv=('Crescent Cut','Slash','Leap','Thrust')))
def city():
    box=lambda d,r,k:d.rounded_rectangle(r,12,fill={'a':'#e8433f','h':'#2f7f78'}.get(k,'#ffffff'))
    return hud(Image.open('r_city.png').convert('RGB'),dict(f='bahnschrift.ttf',var='Bold',k=.95,up=False,box=box,text='#2c3550',atext='#fff',dim='#fff',key='#fff',keyt='#c8302f',heart='#e8433f',gold='#b8601a',hl='#fff'))
def castle():
    def box(d,r,k):
        f={'a':'#b03040','h':'#5674ae'}.get(k,'#f6e6c4');d.rounded_rectangle((r[0],r[1]+6,r[2],r[3]+6),14,fill='#3a2a2a90');d.rounded_rectangle(r,14,fill=f,outline='#7a5234',width=6)
        for x in(r[0]+12,r[2]-12):d.ellipse((x-4,r[1]+8,x+4,r[1]+16),fill='#e0b050')
    return hud(Image.open('r_castle.png').convert('RGB'),dict(f='georgiab.ttf',k=.82,up=False,box=box,text='#4a3028',atext='#fff3d8',dim='#fff3d8',key='#f6e6c4',keyt='#7a2030',heart='#c83040',gold='#9a5a1a',hl='#ffe0a0',mv=('Boot Kick','Kick','High Jump','Shield')))
J=(('14-8-bit-console',sms),('15-game-boy-kung-fu',gb),('16-beach-cartoon',cartoon),('17-mini-boxers',boxers),('18-office-rage',office),('19-90s-digitised',digit),('20-samurai-duel',samurai),('21-city-3d',city),('22-castle-heroes',castle))
import traceback
for n,f in J:
    if len(sys.argv)<3 or n.split('-')[0] in sys.argv[2].split(','):
        try:card(f(),f'{OUT}/{n}.png');print(n)
        except Exception:print('FAIL',n);traceback.print_exc(limit=-2)
