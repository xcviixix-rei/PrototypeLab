"""Cuts, recolours and packs the fighters of the five pack themes, and the Phase 3 fighters of Six colours (DESIGN.md, Art themes).
Usage: python -I tools/theme-art/fighters.py <assets/incoming/style-packs> <public/art/themes> [theme ...]
Writes fighters.png|webp and fighters.json per theme; scenes.py merges them into theme.json."""
import site,sys;sys.path.append(site.getusersitepackages())
import glob,json,os,math
import numpy as np
from scipy import ndimage as nd
from PIL import Image,ImageDraw
Image.MAX_IMAGE_PIXELS=None
IN,OUT=sys.argv[1:3];WANT=sys.argv[3:];ART=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../public/art')
g1=lambda p:sorted(glob.glob(IN+'/'+p))[0]
op=lambda p:Image.open(g1(p)).convert('RGBA')
C=dict(boxer='#ef4b52',kicker='#f4c20d',wrestler='#4a86ff',tuan='#2d4fd0',chain='#3fcf6d',knifer='#a45cf5',twinc='#2fcf8f',twink='#b46cff',shield='#8fa3b8',bomber='#ff8a1f',conductor='#3b5bd6')
rgb=lambda h:np.array([int(h[i:i+2],16)/255 for i in(1,3,5)],np.float32)
def hsv(a):
    mx,mn=a.max(-1),a.min(-1);d=mx-mn+1e-6;r,g,b=a[...,0],a[...,1],a[...,2]
    h=np.where(mx==r,((g-b)/d)%6,np.where(mx==g,(b-r)/d+2,(r-g)/d+4))/6;return h,(mx-mn)/(mx+1e-6),mx
def tint(im,col,sel,k=1.25,lift=.04,mixw=1,q=0):
    """Repaints the pixels `sel(h,s,v)` picks in `col`, keeping their shading. q=85 keeps the 64-colour console palette."""
    a=np.asarray(im).astype(np.float32)/255;h,s,v=hsv(a[...,:3]);m=sel(h,s,v)&(a[...,3]>0);c=rgb(col)
    o=c*np.clip(v*k+lift,0,1)[...,None];hi=np.clip(v*k-1,0,1)[...,None];o=o*(1-hi)+hi
    p=a.copy();p[...,:3]=np.where(m[...,None],a[...,:3]*(1-mixw)+o*mixw,a[...,:3]);p=(np.clip(p,0,1)*255)
    if q:p[...,:3]=np.where(m[...,None],np.round(p[...,:3]/q)*q,p[...,:3])
    return Image.fromarray(p.round().astype('u1'))
def torso(im):
    """x of the body's middle: the median solid pixel between the shoulders and the hips."""
    a=np.asarray(im)[...,3]>60;h=a.shape[0];b=a[int(h*.3):int(h*.62)];x=np.nonzero(b if b.any() else a)[1];return float(np.median(x))
class Fr:
    """One frame: cropped image and foot point."""
    def __init__(s,im,ax=None,ay=None):
        b=im.getbbox();s.im=im.crop(b);s.ax=(torso(s.im) if ax is None else ax-b[0]);s.ay=(s.im.height if ay is None else ay-b[1])
mid=lambda im:Fr(im.crop(im.getbbox()),ax=im.crop(im.getbbox()).width/2)
def mir(f):return Fr(f.im.transpose(Image.FLIP_LEFT_RIGHT),f.im.width-f.ax,f.ay)
class Atlas:
    def __init__(s,w):s.w=w;s.k={};s.items=[]
    def add(s,im,ax,ay):
        key=(im.size,im.tobytes())
        if key not in s.k:s.k[key]=len(s.items);s.items.append(im)
        return (s.k[key],ax,ay)
    def pack(s):
        o=sorted(range(len(s.items)),key=lambda i:-s.items[i].height);x=y=rh=0;s.pos={}
        for i in o:
            w,h=s.items[i].size
            if x+w+2>s.w:x=0;y+=rh+2;rh=0
            s.pos[i]=(x,y);x+=w+2;rh=max(rh,h)
        im=Image.new('RGBA',(s.w,y+rh))
        for i,(x,y) in s.pos.items():im.paste(s.items[i],(x,y))
        return im
    def rect(s,r):
        i,ax,ay=r;x,y=s.pos[i];w,h=s.items[i].size;return [x,y,w,h,round(ax,1),round(ay,1)]
def build(name,fighters,props,smooth,w,webp=0):
    """fighters: {kind: (scale, recolour or None, {anim: ([Fr], fps or 0, spin)})}; props: {name: (image, ax, ay, scale)}"""
    at=Atlas(w);ref={};cache={}
    for k,(sc,rc,an) in fighters.items():
        ref[k]=(sc,{})
        for n,(fs,fps,spin) in an.items():
            L=[]
            for f in fs:
                im=f.im if rc is None else cache.setdefault((id(f),k),rc(f.im));p=(im.width-f.im.width)//2;L.append(at.add(im,f.ax+p,f.ay+p))
            ref[k][1][n]=(L,fps,spin)
    pr={n:at.add(i,ax,ay)+(sc,) for n,(i,ax,ay,sc) in props.items()}
    sheet=at.pack();d=f'{OUT}/{name}';os.makedirs(d,exist_ok=True);fn='fighters.webp' if webp else 'fighters.png'
    if webp:sheet.save(f'{d}/{fn}',quality=webp,method=6,alpha_quality=90)
    else:
        n=len(sheet.getcolors(99999) or [])
        (sheet.quantize(255,method=Image.Quantize.FASTOCTREE) if 0<n<=255 else sheet).save(f'{d}/{fn}',optimize=True)
    J=dict(smooth=smooth,sheet=fn,fighters={k:dict(scale=sc,anims={n:{**dict(f=[at.rect(r) for r in L]),**(dict(fps=fps) if fps else {}),**(dict(spin=True) if spin else {})} for n,(L,fps,spin) in an.items()}) for k,(sc,an) in ref.items()},props={n:at.rect(r[:3])+[r[3]] for n,r in pr.items()})
    json.dump(J,open(f'{d}/fighters.json','w'),separators=(',',':'));print(name,sheet.size,os.path.getsize(f'{d}/{fn}')//1024,'KB',len(at.items),'frames')
# ---- looks of the Phase 3 fighters, the same idea in every theme
def outline(col,px=1,rc=None):
    """A coloured rim around the figure (Elite, The Collector)."""
    def f(im):
        im=rc(im) if rc else im;q=Image.new('RGBA',(im.width+2*px,im.height+2*px));q.paste(im,(px,px));a=np.asarray(q).copy();m=a[...,3]>110
        g=nd.binary_dilation(m,np.ones((3,3)) if px>1 else None,iterations=px)&~m;a[g]=(*[int(v*255) for v in rgb(col)],255);return Image.fromarray(a)
    return f
def ramp(*cols,gain=1.0):
    """Grey value to a colour ramp (the Mimic is the player seen in a mirror)."""
    c=np.stack([rgb(x) for x in cols])
    def f(im):
        a=np.asarray(im).astype(np.float32)/255;l=np.clip(a[...,:3]@np.array([.3,.59,.11],np.float32)*gain,0,1)**.8*(len(cols)-1);i=np.clip(l.astype(int),0,len(cols)-2);t=(l-i)[...,None];o=a.copy();o[...,:3]=c[i]*(1-t)+c[i+1]*t;return Image.fromarray((o*255).round().astype('u1'))
    return f
def hair(col,part=.2,dark=.4,rc=None,sel=None,q=0):
    """White hair: the dark pixels at the top of a standing figure."""
    def f(im):
        im=rc(im) if rc else im
        if im.width>im.height*1.1:return im
        H=im.height;top=np.arange(H)[:,None]<H*part;inn=nd.binary_erosion(np.asarray(im)[...,3]>60) if H<70 else 1;return tint(im,col,lambda h,s,v:(sel(h,s,v) if sel else v<dark)&top&(inn>0),k=1.2,lift=.72,q=q)
    return f
GOLD='#ffd25a'
A=lambda *f,fps=0,spin=False:(list(f),fps,spin)
# ---- props, drawn per theme at (size in image px) with the theme's own line
def shield(w,h,line,face,dark,band,lw,up=4):
    S=up;im=Image.new('RGBA',(w*S,h*S));d=ImageDraw.Draw(im);r=int(min(w,h)*.18*S)
    d.rounded_rectangle((0,0,w*S-1,h*S-1),r,fill=line);e=lw*S;d.rounded_rectangle((e,e,w*S-1-e,h*S-1-e),max(0,r-e),fill=face);d.rectangle((e,e+r,e+int(w*.22*S),h*S-e-r),fill=dark)
    d.rectangle((int(w*.3*S),int(h*.2*S),int(w*.78*S),int(h*.31*S)),fill=line);d.rectangle((e,int(h*.6*S),w*S-1-e,int(h*.67*S)),fill=band)
    return im.resize((w,h),Image.BOX if up>1 else 0)
def hard(im):
    a=np.asarray(im).copy();a[...,3]=np.where(a[...,3]>120,255,0);a[a[...,3]==0]=0;return Image.fromarray(a)
def knife(w,h,line,blade,grip,S=4):
    im=Image.new('RGBA',(w*S,h*S));d=ImageDraw.Draw(im);W,H=w*S,h*S;d.polygon([(0,H*.2),(W*.3,0),(W-1,H/2),(W*.3,H-1),(0,H*.8)],fill=line);d.polygon([(W*.34,H*.2),(W*.86,H/2),(W*.34,H*.8)],fill=blade);d.rectangle((W*.06,H*.34,W*.3,H*.66),fill=grip);return im.resize((w,h),Image.BOX)
def bomb(n,line,body,S=4):
    im=Image.new('RGBA',(n*S,n*S));d=ImageDraw.Draw(im);N=n*S;d.ellipse((0,N*.14,N*.86,N-1),fill=line);d.ellipse((N*.09,N*.23,N*.77,N*.91),fill=body);d.ellipse((N*.2,N*.32,N*.38,N*.5),fill='#ffffffaa');d.line((N*.66,N*.24,N*.84,N*.06),fill='#e8c070',width=max(2,int(N*.08)));return im.resize((n,n),Image.BOX)
def props(u,line,smooth,face='#8fb4e0',dark='#4d6f9c',band='#ffd25a',body='#3a3346',blade='#f0f4ff',grip='#a45cf5'):
    """u = image px per game unit, so every theme's props come out the same size."""
    F=(lambda i:i) if smooth else hard;s=1/u;z=lambda v:max(3,round(v*u));lw=max(1,round(2.4*u))
    sh,so=F(shield(z(27),z(82),line,face,dark,band,lw)),F(shield(z(27),z(82),line,'#56627a','#38425a','#8a8fa8',lw));k,b=F(knife(z(36),z(12),line,blade,grip)),F(bomb(z(22),line,body))
    return dict(shield=(sh,sh.width/2,sh.height/2,s),shieldOff=(so,so.width/2,so.height/2,s),knife=(k,k.width/2,k.height/2,s),bomb=(b,b.width*.45,b.height*.57,s))
# ---------------------------------------------------------------- 8-bit console
def bit8():
    def st(p,n=None,ax=8):
        im=op(p);w=im.width//(n or 1);return [Fr(im.crop((w*i,0,w*i+w,32)),ax) for i in range(n or 1)]
    def man(folder,pre,**nm):
        P=f'{folder}/x/*/*/{pre}_';S=lambda a,n=None,ax=8:st(P+a+'.png',n,ax);k1,k2,p1,p2=S('Kick_1')[0],S('Kick_2')[0],S('Punch_1')[0],S('Punch_2')[0]
        idle=S(nm.get('idle','Idle_1_strip4'),4,nm.get('iax',8));run=S(nm['run'],4);down=S(nm['down'],1,12)[0];hurt=S('Hurt')[0];hurt.ax=8
        o=dict(idle=A(*idle,fps=5),run=A(*run,fps=11),hurt=A(hurt),warn=A(idle[0],p1 if nm.get('kick') else idle[1]),strike=A(p1,p2),recover=A(idle[0]),air=A(down),slam=A(down),
            stun=A(*(S('Daze_strip4',4) if nm.get('daze',1) else [hurt]),fps=5))
        o['attack']=A(idle[0],p1,p2);o['attack:kick']=A(idle[0],k1,k2,k2);o['dead']=A(down)
        o['_']=(S,k1,k2,p1,p2,idle,run,down);return o
    ran=man('brawler-asset-character-ranger-sms','SMS_Ranger',run='Carry_Run_strip4',down='KnockDown');ren=man('brawler-asset-character-renegade-sms','Renegade',run='Run_1_strip4',down='Knock_Out')
    sol=man('brawler-asset-character-soldier-nes','NES_Soldier',run='Carry_Run_strip4',down='Knock_Down');agt=man('adventure-series-character-agent-sms','SMS_Adv',run='Run_strip4',down='Knockback',idle='Walk_strip4',daze=0)
    S=ran.pop('_')[0];jk=S('Jump_Kick_strip4',4);stab=S('Stab')[0];over=S('OverThrow_strip2',2);butt=S('HeadButt_strip2',2)
    ran.update(jump=A(jk[1]),fall=A(jk[1]),burn=A(jk[1]),dash=A(jk[2]));ran['attack:throw']=A(over[0],over[1],over[1]);ran['attack:bash']=A(butt[0],butt[1]);ran['attack:knife']=ran['attack:whip']=A(over[0],stab,stab);ran['attack:bomb']=A(over[0],stab)
    sk=sol.pop('_')[0]('Jump_Kick_strip4',4);toss=man and None
    rk,r1=ren.pop('_'),None;ag=agt.pop('_');base=dict(ren)
    kick=dict(ren);kick.update(warn=A(rk[5][0],rk[1]),strike=A(rk[2]))
    sd=op('brawler-asset-character-soldier-nes/x/*/*/NES_Soldier_Death.png');sol['dead']=A(Fr(sd,20))
    gr=dict(sol);gr.update(warn=A(sol['idle'][0][0],Fr(op('brawler-asset-character-soldier-nes/x/*/*/NES_Soldier_OverThrow_strip2.png').crop((0,0,24,32)),8)))
    shirt=lambda h,s,v:(s<.2)&(v>.5);jean=lambda h,s,v:(h>.5)&(h<.75)&(s>.5);green=lambda h,s,v:(h>.2)&(h<.45)&(s>.4);navy=lambda h,s,v:(h>.5)&(h<.78)&(s>.3)
    T=lambda im,c,sel,**k:tint(im,c,sel,q=85,**k)
    def sh(col,pants='#555555'):return lambda im:T(T(im,pants,jean,k=1.1),col,shirt,k=1)
    def so(col):return lambda im:T(im,col,green,k=2.1)
    def suit(col):
        def f(im): # the agent's black suit becomes cloth: near-black pixels away from the outline
            a=np.asarray(im).astype(int);al=a[...,3]>0;inn=nd.binary_erosion(al,border_value=0);dk=(a[...,:3].max(-1)<90)&inn;hd=np.arange(a.shape[0])[:,None]>7;o=a.copy();m=dk&hd;c=(rgb(col)*255/85).round()*85;o[...,:3]=np.where((m&(a[...,2]>20))[...,None],c*.66//85*85,np.where(m[...,None],c,o[...,:3]));return Image.fromarray(o.clip(0,255).astype('u1'))
        return f
    build('bit8',dict(player=(3,None,ran),boxer=(3,sh('#ff5555','#550000'),ren),kicker=(3,sh('#ffff00','#555500'),kick),wrestler=(3.3,so('#55aaff'),sol),tuan=(4.7,sh('#5555ff','#aa5500'),ren),
        chain=(3,sh('#55ff55','#005500'),ren),knifer=(3,suit('#aa55ff'),agt),twinc=(3.5,suit('#00ffaa'),agt),twink=(3.5,suit('#ff55ff'),agt),shield=(3.1,so('#aaaaff'),sol),bomber=(3,so('#ffaa00'),gr),conductor=(4.4,suit('#5555ff'),agt),
        monk=(3,sh('#ffffff','#ffaa55'),ren),mimic=(3,outline('#ffffff',1,lambda im:ramp('#000000','#0055aa','#55aaff','#aaffff')(im)),ran),elite=(3.2,outline('#ffaa00'),agt),master=(4.2,hair('#ffffff',.3,.35,sh('#aa5500','#aa0000'),q=85),ren),collector=(4.9,outline('#ffaa00',1,suit('#aa0055')),agt)),
        props(1/3,'#000000',False,'#aaaaff','#5555aa','#ffff55','#555555','#ffffff','#aa55ff'),False,256)
# ---------------------------------------------------------------- beach cartoon
def beach():
    def comps(f,picks):
        im=op('jampa-beatem-up-guys/'+f);a=np.asarray(im);L,n=nd.label(nd.binary_dilation(a[...,3]>40,iterations=3),np.ones((3,3)));sl=nd.find_objects(L);o=[]
        for x,y in picks:
            for i,s in enumerate(sl):
                if abs(s[1].start-x)<3 and abs(s[0].start-y)<3:
                    q=a[s].copy();q[L[s]!=i+1]=0;o.append(Fr(Image.fromarray(q)));break
            else:raise SystemExit(f'no figure at {x},{y} in {f}')
        return o
    def jam(f,w,j,fa,jk,idl,p1a,p1b,p2a,p2b,p2c):
        W=comps(f,w);j,fa,jk,i,a,b,c,d,e=comps(f,[j,fa,jk,idl,p1a,p1b,p2a,p2b,p2c])
        jk=Fr(jk.im.crop((0,0,jk.im.width,132)));jk.ax=jk.im.width*.23 # the sheet's label sits right under this one
        return dict(idle=A(c,c,d,fps=2),run=A(*W,fps=15),jump=A(j),fall=A(fa),burn=A(j),dash=A(jk),slam=A(fa),hurt=A(i),warn=A(a),strike=A(b),recover=A(c),attack=A(a,b,b),stun=A(i,c,fps=4),dead=A(i),air=A(fa,spin=True),
            **{'attack:jab':A(d,e,e),'attack:kick':A(fa,jk,jk),'attack:throw':A(a,b),'attack:bash':A(c,b,b)})
    hero=jam('beatemupGuy1.png',[(21,18),(138,18),(264,18),(375,18),(457,15),(567,18),(661,16),(766,16),(872,16)],(18,293),(286,299),(622,321),(984,302),(135,608),(268,608),(645,612),(752,612),(881,611))
    j2=jam('beatemupGuy2.png',[(58,33),(175,33),(301,33),(412,33),(494,31),(604,34),(698,32),(803,32),(909,32)],(14,296),(286,313),(567,351),(989,311),(111,607),(244,607),(617,622),(724,624),(853,622))
    G=lambda n:Fr(op(f'angry-guy/x/*/{n}.png'));R=lambda n,a,b,s=1:[G(f'{n}_{i:03d}') for i in range(a,b,s)]
    ki,pu,ju=R('kick',0,6),R('punch',0,6),R('jump',0,15)
    for f in pu[2:]+ki[2:]:f.ax=min(f.ax,f.im.width*.42)
    ang=dict(idle=A(*R('idle',0,9),fps=8),run=A(*R('walk',0,12),fps=15),hurt=A(G('block_000')),warn=A(pu[0],pu[1]),strike=A(pu[3],pu[4]),recover=A(G('landed_000')),stun=A(G('landed_000'),G('block_000'),fps=3),air=A(ju[8],spin=True),dead=A(G('landed_000')),jump=A(ju[4]),attack=A(pu[0],pu[4]))
    ang['attack:kick']=A(ki[0],ki[3],ki[3]);kic=dict(j2);kic.update(warn=A(*comps('beatemupGuy2.png',[(286,313)])),strike=j2['dash'])
    akick=dict(ang);akick.update(warn=A(ki[0],ki[1]),strike=A(ki[3],ki[3]))
    lob=dict(ang);lob.update(warn=A(G('jump_000'),G('block_000')),strike=A(pu[4]))
    short=lambda h,s,v:(h>.24)&(h<.45)&(s>.4)&(v>.3);vest=lambda h,s,v:(s<.14)&(v>.6)
    def rc(col,v=None,k=1.15):return lambda im:tint(tint(im,col,short,k=k),v or col,vest,k=1.06,mixw=.45 if not v else 1)
    a,b=.95,.64
    build('beach',dict(player=(b,None,hero),boxer=(b,rc('#f0453f'),j2),kicker=(b,rc('#ffd21f'),kic),wrestler=(a*1.02,rc('#4a86ff'),ang),tuan=(a*1.5,rc('#2d55e0','#ffd25a'),ang),chain=(b,rc('#3fcf6d'),j2),knifer=(b,rc('#a45cf5'),j2),
        twinc=(a*1.1,rc('#18c98a','#18c98a'),ang),twink=(a*1.1,rc('#b46cff','#b46cff'),ang),shield=(a,rc('#8fa3b8','#c4d2e2'),ang),bomber=(a,rc('#ff8a1f'),lob),conductor=(a*1.38,rc('#3b5bd6','#3b5bd6'),ang),
        monk=(a,rc('#f6f1e2','#ffffff'),ang),mimic=(b,outline('#ffffff',3,ramp('#20405c','#4f9fc4','#a8e4f4','#f0ffff')),hero),elite=(b*1.06,outline('#ffc21f',4,rc('#4a4456','#5a5268')),kic),master=(b*1.4,rc('#9a2f3f','#c8566a'),j2),collector=(a*1.5,outline('#ffc21f',3,rc('#3a2030','#c02848')),akick)),
        props(1.5,'#2a1f1a',True,'#9ccbe8','#5d93bb','#ffd23f','#4a4456','#f4f7ff','#a45cf5'),True,1024,88)
# ---------------------------------------------------------------- office rage
def office():
    D='business-of-rage-characeter-beatemup-2d/';sh=op(D+'businessof*sheet_1.png');a=np.asarray(sh);L,n=nd.label(nd.binary_dilation(a[...,3]>40,iterations=1),np.ones((3,3)));sl=nd.find_objects(L)
    def at(x,y,ax=None):
        for i,s in enumerate(sl):
            if abs(s[1].start-x)<3 and abs(s[0].start-y)<3:
                q=a[s].copy();q[L[s]!=i+1]=0;f=Fr(Image.fromarray(q))
                if ax is not None:f.ax=ax
                return f
        raise SystemExit(f'no figure at {x},{y}')
    def cell(i,j,ax=24):
        q=sh.crop((i*50,j*50,i*50+50,j*50+50));return Fr(q,ax)
    run=[cell(i,0) for i in range(6)];id_=[cell(i,3) for i in range(1)];gd=[cell(i,6) for i in range(8)];p=[cell(i,2) for i in range(4)];q=[cell(i,3) for i in range(5)];ju=[cell(i,5) for i in range(3)];hu=[cell(i,1) for i in range(5)]
    hero=dict(idle=A(*gd,fps=8),run=A(*run,fps=12),jump=A(ju[0]),fall=A(ju[1]),burn=A(ju[2]),dash=A(ju[2]),slam=A(ju[1]),hurt=A(hu[2]),stun=A(hu[2],hu[3],fps=4),dead=A(hu[3],hu[4]),air=A(ju[1],spin=True),attack=A(p[0],q[4],p[3]),warn=A(p[0]),strike=A(p[1]),recover=A(gd[0]),
        **{'attack:jab':A(p[0],p[1],p[3]),'attack:kick':A(ju[0],ju[2],ju[2]),'attack:throw':A(hu[1],q[4],p[3]),'attack:bash':A(p[0],p[1],p[2],p[3]),'attack:bomb':A(hu[1],q[4])})
    def boy(f):
        im=op(D+f);F=lambda i,j,ax=24:Fr(im.crop((i*50,j*50,i*50+50,j*50+50)),ax);I=[F(i,0) for i in range(4)];P=[F(i,1) for i in range(3)];H=[F(i,2) for i in range(4)]
        for h in H[2:]:h.ax=h.im.width/2
        # the pack has no walk for him: wide and narrow stance, with a bob
        up=Fr(I[2].im);up.ax=I[2].ax;up.ay=I[2].ay+1
        return dict(idle=A(*I,fps=6),run=A(P[1],I[1],up,I[1],fps=9),warn=A(P[0],P[1]),strike=A(P[2]),recover=A(I[0]),hurt=A(H[0]),stun=A(H[1],H[0],fps=3),air=A(H[2],spin=True),dead=A(H[3]),jump=A(I[2]),attack=A(P[0],P[2]),_=(I,P,H))
    one,two=boy('ennemy_streetboy-one_sp*'),boy('ennemy_streetboy-oneB_sp*');one.pop('_');two.pop('_')
    def big_(c,r):
        q=sh.crop((c*80,546+r*52,c*80+80,598+r*52));z=np.asarray(q).copy();L2,n2=nd.label(z[...,3]>40,np.ones((3,3)));k=1+int(np.argmax(nd.sum(z[...,3]>40,L2,range(1,n2+1))));z[L2!=k]=0;return Fr(Image.fromarray(z))
    sm=[big_(0,0),big_(1,0)];hit=[big_(3,0),big_(4,0),big_(5,0) if sh.width>=480 else big_(3,0)];wk=[big_(i,1) for i in range(6)];Bs=hit
    sm[1].ax=24
    big=dict(idle=A(hit[0],hit[2],fps=2),run=A(*wk,fps=7),warn=A(sm[0]),strike=A(sm[1]),recover=A(hit[2]),hurt=A(hit[2]),stun=A(hit[0],hit[2],fps=4),air=A(hit[1],spin=True),dead=A(hit[1]),jump=A(hit[1]),attack=A(sm[0],sm[1]))
    gre=lambda h,s,v:(h>.2)&(h<.48)&(s>.25);navy=lambda h,s,v:(h>.5)&(h<.8)&(s>.2);brn=lambda h,s,v:(h<.12)&(s>.35)&(v<.42);dark=lambda h,s,v:(v<.32)&(v>.05)
    inner=lambda im:nd.binary_erosion(np.asarray(im)[...,3]>0)
    def cloth(col,pants,k=2.2):
        def f(im):
            x=np.asarray(im);H=im.height;sk=np.arange(H)[:,None]*np.ones((1,im.width));y0=13 if H>26 else 0
            t=tint(im,pants,lambda h,s,v:brn(h,s,v)&(sk>=y0)|navy(h,s,v)&(sk>=y0+8),k=1.9);return tint(t,col,lambda h,s,v:gre(h,s,v)|((h>.02)&dark(h,s,v)&(s<.3)&inner(im)&(sk>=y0)),k=k,lift=.22)
        return f
    skinny=lambda col,pants:lambda im:tint(tint(im,pants,lambda h,s,v:(v<.3)&(np.arange(im.height)[:,None]>im.height*.55),k=2.6,lift=.12),col,lambda h,s,v:(s<.22)&(v>.35)&(np.arange(im.height)[:,None]<im.height*.6),k=1.05)
    build('office',dict(player=(3,None,hero),boxer=(3,cloth('#ef4b52','#5a2a34'),one),kicker=(3,cloth('#f4c20d','#6a5420'),one),wrestler=(2.25,skinny('#cfe0ff','#4a86ff'),big),tuan=(3,skinny('#ffd25a','#2d4fd0'),big),chain=(3,cloth('#3fcf6d','#205a3a'),one),knifer=(3,cloth('#a45cf5','#3a2a6a'),one),
        twinc=(3.3,cloth('#2fcf8f','#1a3a34'),one),twink=(3.3,cloth('#c07cff','#33224f'),one),shield=(3,cloth('#a8bccf','#4a5a70'),one),bomber=(3,cloth('#ff8a1f','#6a3a1a'),one),conductor=(2.8,skinny('#8fb0ff','#3b5bd6'),big),
        monk=(3,cloth('#fffaf0','#d89040',3),one),mimic=(3,outline('#ffffff',1,ramp('#1c3448','#3f86a8','#9adcf0','#f0ffff')),hero),elite=(3.1,outline('#ffc21f',1,cloth('#4a4458','#2a2636',1.4)),two),master=(4,hair('#ffffff',.3,.35,cloth('#8a2f40','#4a2028')),one),collector=(3.1,outline('#ffc21f',1,skinny('#e03058','#5a1830')),big)),
        props(1/3,'#1a1c24',False),False,512)
# ---------------------------------------------------------------- 90s digitised
def nineties():
    G=Image.open(g1('generic-woman*/human*'));Z=1
    def half(im):return im.resize((max(1,round(im.width*Z)),max(1,round(im.height*Z))),Image.LANCZOS)
    def w(*ks,lie=False,ax=None):
        o=[]
        for k in ks:
            G.seek(k);q=G.convert('RGBA');q=half(q.crop(q.getbbox()));f=Fr(q,ax=q.width/2 if lie else (q.width*ax if ax else None),ay=q.height);o.append(f)
        return o
    hero=dict(idle=A(*w(5,10,442,446),fps=5),run=A(*w(259,263,267,271,275,279),fps=13),jump=A(*w(321)),fall=A(*w(305)),burn=A(*w(315)),dash=A(*w(40)),slam=A(*w(409)),hurt=A(*w(335)),stun=A(*w(333,335),fps=4),dead=A(*w(339),*w(341,343,355,lie=True)),attack=A(*w(120,124,126)),
        warn=A(*w(26)),strike=A(*w(64)),recover=A(*w(44)),air=A(*w(130,lie=True),spin=True),**{'attack:kick':A(*w(28,30,30,28)),'attack:jab':A(*w(120,124)),'attack:throw':A(*w(150,196,126)),'attack:bash':A(*w(190,124,124)),'attack:bomb':A(*w(198,126))})
    hero['dash'][0][0].ax=hero['dash'][0][0].im.width*.36;hero['attack:kick'][0][1].ax=hero['attack:kick'][0][1].im.width*.3;hero['attack:kick'][0][2].ax=hero['attack:kick'][0][1].ax
    S={}
    def man(n,fw,fh,kick=False):
        im=Image.open(g1(f'bad-company*/{n}_big_spritesheet*'));c={}
        def t(*ks,lie=False,ax=None):
            o=[]
            for k in ks:
                q=im.crop((k%30*fw,k//30*fh,k%30*fw+fw,k//30*fh+fh)).convert('RGBA');q=half(q.crop(q.getbbox()));o.append(Fr(q,ax=q.width/2 if lie else (q.width*ax if ax else None),ay=q.height))
            return o
        d=dict(idle=A(*t(16,20,36,20),fps=5),run=A(*t(4480,4485,4490,4495),fps=10),warn=A(*t(40,24)),strike=A(*t(1012,1348)),recover=A(*t(60)),hurt=A(*t(1604)),stun=A(*t(1520,1600) if 0 else t(3040,3020),fps=3),air=A(*t(116,lie=True),spin=True),dead=A(*t(1604),*t(84,lie=True)),jump=A(*t(440)),attack=A(*t(40,1012)))
        d['k']=A(*t(448,450));d['ks']=A(*t(404,1380));d['throw']=A(*t(3040));d['lash']=A(*t(3620));return d
    bo,ad,ba,ca=man('boston',341,258),man('adler',348,305),man('banderas',339,258),man('callaghan',313,247)
    def use(b,**k):
        o={x:y for x,y in b.items() if x not in('k','ks','throw','lash')};o.update({x:b[y] for x,y in k.items()});o['attack:kick']=b['ks'];o['attack:whip']=b['lash'];return o
    skin=lambda h,s,v:((h<.085)|(h>.96))&(s>.18)&(s<.62)&(v>.42)
    cloth=lambda h,s,v:~skin(h,s,v)&(v>.1)&~((h>.86)&(s>.4))
    def rc(col,k=2.1,hat=True,m=.88):
        def f(im):
            t=tint(im,col,cloth,k=k,lift=.06,mixw=m);return tint(t,col,lambda h,s,v:(h>.86)&(h<.96)&(s>.4),k=1.1) if hat else t
        return f
    s=.6
    build('nineties',dict(player=(s*1.1,None,hero),boxer=(s,rc('#e23b42'),use(bo)),kicker=(s,rc('#e8b50d'),use(ca,warn='k',strike='ks')),wrestler=(s*.98,rc('#3f78ea',2.4),use(ad,warn='throw')),tuan=(s*1.32,rc('#2d4fd0',2.6),use(ad,warn='throw')),chain=(s,rc('#35b860'),use(ca,strike='lash')),knifer=(s,rc('#9350e6',2.6),use(ba,strike='lash')),
        twinc=(s*1.1,rc('#22b880',2.6),use(ba,strike='lash')),twink=(s*1.1,rc('#b46cff'),use(bo,strike='lash')),shield=(s*1.02,rc('#8294aa',2.2),use(ca)),bomber=(s,rc('#ee7c18'),use(bo,warn='throw',strike='lash')),conductor=(s*1.28,rc('#3350c4',2.7),use(ad)),
        monk=(s,rc('#f6f2e6',4.6),use(ba,warn='throw')),mimic=(s*1.1,outline('#e8fbff',2,ramp('#10202c','#3d7890','#9cd4e6','#f0ffff')),hero),elite=(s*1.04,outline('#e8b53a',3,rc('#4a4552',1.5)),use(ca)),master=(s*1.24,hair('#f4f4f0',.12,.5,rc('#8c5a34',2.4)),use(bo)),collector=(s*1.36,outline('#e8b53a',2,rc('#a01c38',2.3)),use(ba,warn='k',strike='ks'))),
        props(1.5,'#14141a',True,'#8ea2b8','#4c5c72','#d8b040','#33323a','#dfe6f0','#7a4ac0'),True,2048,86)
# ---------------------------------------------------------------- samurai duel
def samurai():
    def st(m,n,fw,ax=None):
        im=op(f'{m}/x/*/*/*/{n}.png') if glob.glob(f'{IN}/{m}/x/*/*/*/{n}.png') else op(f'{m}/x/*/*/{n}.png') if glob.glob(f'{IN}/{m}/x/*/*/{n}.png') else Image.open(glob.glob(f'{IN}/{m}/**/{n}.png',recursive=True)[0]).convert('RGBA');return [im.crop((fw*i,0,fw*i+fw,fw)) for i in range(im.width//fw)]
    def mk(m,fw):
        i0=st(m,'Idle',fw)[0];b=i0.getbbox();foot=b[3];ax=torso(i0.crop(b))+b[0]
        def f(n,*ks,air=False,lie=False):
            q=st(m,n,fw);o=[]
            for k in (ks or range(len(q))):
                bb=q[k].getbbox()
                if not bb:continue
                if lie:o.append(Fr(q[k],(bb[0]+bb[2])/2))
                else:o.append(Fr(q[k],ax,bb[3] if air else foot))
            return o
        return f
    a,b,c=mk('mh1',200),mk('mh2',200),mk('mh3',126)
    hero=dict(idle=A(*c('Idle'),fps=10),run=A(*c('Run'),fps=12),jump=A(*c('Going Up',0,1,air=True),fps=8),fall=A(*c('Going Down',0,1,air=True),fps=8),burn=A(*c('Going Up',2,air=True)),dash=A(*c('Attack3',5)),slam=A(*c('Attack1',5)),hurt=A(*c('Take Hit',0)),stun=A(*c('Take Hit',1,2),fps=4),dead=A(*c('Death',1,2,3,5,7,9)),attack=A(*c('Attack3',4,6,7)),
        **{'attack:jab':A(*c('Attack3',3,6,7)),'attack:kick':A(*c('Attack1',3,4,5)),'attack:throw':A(*c('Attack2',2,3,4)),'attack:bash':A(*c('Attack3',3,6,7)),'attack:shove':A(*c('Attack3',3,5,7))})
    mimi=dict(hero,warn=A(*c('Attack3',3,4)),strike=A(*c('Attack3',6,7)),recover=A(*c('Idle',0)),air=A(*c('Going Down',0,air=True),spin=True))
    one=dict(idle=A(*a('Idle'),fps=9),run=A(*a('Run'),fps=12),warn=A(*a('Attack2',0,2)),strike=A(*a('Attack2',4,5)),recover=A(*a('Idle',0)),hurt=A(*a('Take Hit',1)),stun=A(*a('Take Hit',1,2),fps=4),air=A(*a('Fall',0,air=True),spin=True),dead=A(*a('Death',1,3,5)),jump=A(*a('Jump',0,air=True)))
    up=dict(one);up.update(warn=A(*a('Attack1',0,3)),strike=A(*a('Attack1',4,5)))
    two=dict(idle=A(*b('Idle'),fps=6),run=A(*b('Run'),fps=12),warn=A(*b('Attack1',0,1)),strike=A(*b('Attack1',2,3)),recover=A(*b('Idle',0)),hurt=A(*b('Take hit',0)),stun=A(*b('Take hit',1,2),fps=4),air=A(*b('Death',4,lie=True),spin=True),dead=A(*b('Death',3,4,6)),jump=A(*b('Jump',0,air=True)))
    ov=dict(two);ov.update(warn=A(*b('Attack2',0,1)),strike=A(*b('Attack2',2,3)));ov['attack:kick']=two['strike'];up['attack:jab']=one['strike']
    thr=dict(two);thr.update(strike=A(*b('Attack2',3)));thr1=dict(one);thr1.update(strike=A(*a('Attack2',3)))
    blue=lambda h,s,v:(h>.55)&(h<.75)&(s>.3)&(v>.2);red=lambda h,s,v:((h>.9)|(h<.02))&(s>.6)&(v>.35);robe=lambda h,s,v:(s<.36)&(v>.32)&(v<.95);hat=lambda h,s,v:((h>.86)|(h<.09))&(s>.2)&(v<.5)&(v>.15)
    def r2(col,k=1.35):return lambda im:tint(im,col,blue,k=k,lift=.1)
    def r1(col,k=1.5):return lambda im:tint(tint(tint(im,col,red,k=1.05),col,hat,k=k,lift=.12,mixw=.8),col,robe,k=1.05,mixw=.38)
    build('samurai',dict(player=(2,None,hero),boxer=(2,r1('#ef4b52'),one),kicker=(2,r1('#f4c20d'),up),wrestler=(2.05,r2('#4a86ff',1.5),two),tuan=(2.85,r2('#3a62f0',1.5),ov),chain=(2,r2('#3fcf6d'),two),knifer=(2,r2('#a45cf5',1.5),thr),twinc=(2.2,r2('#2fe09a'),two),twink=(2.2,r2('#d07cff',1.5),thr),
        shield=(2,r1('#a9bccf'),one),bomber=(2,r1('#ff8a1f'),thr1),conductor=(2.75,r1('#4f74ff'),one),
        monk=(2,r1('#fff6e4'),one),mimic=(2,outline('#ffffff',1,ramp('#16304a','#3f86b0','#9adcf0','#f0ffff')),mimi),elite=(2.1,outline(GOLD,1,r2('#4a4458',1.2)),ov),master=(2.6,r1('#b0703a'),up),collector=(3,outline(GOLD,1,r2('#d02048',1.4)),ov)),
        props(.5,'#1c0c22',False,'#c9b48a','#8a6a42','#b03038','#3a2a36','#fff4e0','#8a1f2c'),False,1024)
# ---------------------------------------------------------------- six colours: only the Phase 3 fighters, from the Streets of Fight sheets in public/art
def six():
    P=['#14101f','#3b2350','#7a2f5c','#e8433f','#ffb25a','#fff1cf'];pal=np.array([[int(v*255) for v in rgb(h)] for h in P],'u1')
    def sh(d):
        c={}
        def f(n,*ks,lie=False):
            im=c.setdefault(n,Image.open(f'{ART}/{d}/{n}.png').convert('RGBA'));o=[]
            for k in ks:
                q=hard(im.crop((96*k,0,96*k+96,63)));q=q.crop(q.getbbox());o.append(Fr(q,q.width/2 if lie else None))
            return o
        return f
    g,p=sh('girl'),sh('punk')
    girl=dict(idle=A(*g('idle',0,1,2,3),fps=5.5),run=A(*g('walk',*range(10)),fps=14),jump=A(*g('jump',1)),fall=A(*g('jump',2)),dash=A(*g('dive_kick',3)),hurt=A(*g('hurt',0)),stun=A(*g('hurt',0,1),fps=4),dead=A(*g('hurt',1)),air=A(*g('jump',3),spin=True),recover=A(*g('idle',0)),warn=A(*g('jab',0)),strike=A(*g('jab',1,2)),attack=A(*g('punch',0,1,2)),**{'attack:kick':A(*g('kick',1,2,3,4)),'attack:jab':A(*g('jab',0,1,2)),'attack:throw':A(*g('punch',0,1,2))})
    punk=dict(idle=A(*p('idle',0,1,2,3),fps=5),run=A(*p('walk',0,1,2,3),fps=8),warn=A(*p('punch',0,1)),strike=A(*p('punch',2)),recover=A(*p('idle',0)),hurt=A(*p('hurt',0,1)),stun=A(*p('hurt',0,1),fps=4),air=A(*p('hurt',2,lie=True),spin=True),dead=A(*p('hurt',2,3,lie=True)),jump=A(*p('idle',0)),attack=A(*p('punch',0,1,2)))
    def q(cut,idx,line=0,white=0):
        """Brightness steps `cut` to palette entries `idx`, then an outline in palette colour `line`; white = share of the height whose dark pixels become white hair."""
        def f(im):
            a=np.asarray(im).astype(np.float32)/255;l=a[...,:3]@np.array([.3,.59,.11],np.float32);k=np.array(idx)[np.digitize(l,cut)]
            if white and im.width<im.height*1.2:k=np.where((np.arange(im.height)[:,None]<im.height*white)&(l<.3),5,k)
            z=np.zeros(a.shape,'u1');z[...,:3]=pal[k];z[...,3]=(a[...,3]>.4)*255;z[z[...,3]==0]=0;return outline(P[line])(Image.fromarray(z))
        return f
    C4=[.2,.4,.56]
    build('six',dict(monk=(2,q(C4,[4,5,5,5]),punk),mimic=(2,q(C4,[0,1,2,4],5),girl),elite=(2.1,q(C4,[0,0,2,5],4),punk),master=(2.7,q(C4,[1,2,4,5],0,.24),punk),collector=(3.1,q(C4,[0,1,2,5],4),punk)),{},False,512)
for n,f in dict(bit8=bit8,beach=beach,office=office,nineties=nineties,samurai=samurai,six=six).items():
    if not WANT or n in WANT:f()
