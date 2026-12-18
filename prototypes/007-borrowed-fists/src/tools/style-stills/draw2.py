from lib import *
import lib;lib.load();from lib import *
import math,sys
OUT=sys.argv[1];th=np.arctan2(YY-HY,XX-HX);rd=np.hypot(XX-HX,YY-HY)
def anime():
    c=A.copy();sk=mix(rgb('#1a1450')*np.ones_like(A),rgb('#f05a8c'),np.clip(YY/H*1.35,0,1)**1.3)
    cl=np.clip((noise(330,31)-.5)*5,0,1)*np.clip((YY/H-.02)*3,0,1);sk=mix(sk,rgb('#ff9d9a'),cl*.55)
    moon=bg&(Dp>.7)&(Dp<.97);b=np.where((bg&(Dp>.97))[...,None],sk,c)
    far=bg&(Dp>.48)&(Dp<.7);mid=bg&(Dp>.36)&(Dp<=.48);win=lum(A)>.45
    g=np.clip(YY/H,0,1);b=np.where((far&~win)[...,None],mix(rgb('#4a3a8c')*np.ones_like(A),rgb('#e0649a'),g*.9),b);b=np.where((mid&~win)[...,None],mix(rgb('#2a2460')*np.ones_like(A),rgb('#7a3f8e'),g),b)
    side=(bg&(N[...,0]>.3)&(N[...,0]<.7)==False)&(far|mid)&~win;b=np.where(side[...,None],b*.82,b)
    wl=(bg&win&(Dp>.36)&(Dp<.7)|moon|(bg&win&(Dp<=.36))).astype(np.float32);b=blur(b,5);b=b+blur(b*wl[...,None],26)*1.1
    c=np.where(bg[...,None],b,c)
    s1=lt<.5;s2=lt<.3
    f=c.copy();f=np.where(s1[...,None],c*np.array([.66,.52,.86],np.float32),f);f=np.where(s2[...,None],c*np.array([.44,.34,.7],np.float32),f)
    hi=(lt>.84)&figs;f=np.where(hi[...,None],np.clip(c*1.18+.07,0,1),f)
    fg=figs|roof;c=np.where(fg[...,None],f,c)
    hair=hero&(A[...,0]>.8)&(A[...,1]<.2)&(A[...,2]<.3)&(YY<HY-10);band=np.abs(N[...,2]-.50)<.035;c=np.where((hair&band)[...,None],rgb('#ff9a9a'),c)
    fa=figs.astype(np.float32);rim=np.clip(fa-np.roll(np.roll(fa,10,0),-14,1),0,1)*fa;c=mix(c,rgb('#8ff0ff'),blur(rim,1.5)*fa*.9)
    ln=grow(line&figs,2)|grow(sil&grow(figs,3),4);c=mix(c,rgb('#2a1030'),blur(ln.astype(np.float32),1)*.97);c=mix(c,rgb('#1a1440'),blur(grow(line&roof,2).astype(np.float32),1)*.8)
    r=np.random.default_rng(5);sp=np.zeros((H,W),np.float32)
    for i in range(52):
        a=r.uniform(-math.pi,math.pi);dd=np.abs((th-a+math.pi)%(2*math.pi)-math.pi);sp=np.maximum(sp,np.clip(1-dd/(.009*r.uniform(.4,1.6)),0,1)*np.clip((rd-900*r.uniform(1,1.5))/500,0,1))
    c=c+(sp*bg)[...,None]*.55
    k=spk.astype(np.float32);c=np.where(spk[...,None],1,c)
    c=c+blur(k,110)[...,None]*2.2*rgb('#ff9a5a')+blur(k,36)[...,None]*1.0*rgb('#fff0b0')
    ring=np.exp(-((np.hypot((XX-HX)*1.0,(YY-HY)*1.9)-420)/16)**2)*(.8*(~figs));c=c+ring[...,None]*rgb('#bff4ff')
    im=save2(c)
    def box(d,r,k):
        x0,y0,x1,y1=r
        if k=='s':return
        if k=='m':return
        d.polygon([(x0+22,y0),(x1,y0),(x1-22,y1),(x0,y1)],fill='#1b1240e0' if k=='a' else '#1b1240a0');d.line([(x0+22,y0),(x1,y0)],fill='#ff5a86' if k=='a' else '#8ff0ff',width=5)
    return hud(im,dict(f='seguibli.ttf',k=.82,box=box,text='#ffffff',dim='#d8d0ff',key='#ff3f6e',keyt='#fff',heart='#ff3f6e',hline='#fff',hw=3,gold='#ffd95a',hl='#ffffff',sw=0))
def graffiti():
    # brick wall
    bw,bh=150,62;row=np.floor(YY/bh);col=np.floor((XX+(row%2)*bw/2)/bw);mort=((YY%bh)<7)|(((XX+(row%2)*bw/2)%bw)<7)
    v=np.random.default_rng(6).random((60,60))[row.astype(int)%60,col.astype(int)%60].astype(np.float32)
    c=mix(rgb('#5a4650')*np.ones_like(A),rgb('#7c5f64'),v)*(.82+.3*noise(14,2))[...,None];c=np.where(mort[...,None],rgb('#3a3038'),c)*(1.12-.45*np.clip(np.hypot((XX-W/2)/W,(YY-H/2)/H)*1.5,0,1))[...,None]
    grain=noise(5,44);rough=(.72+.5*(grain-.3))*(np.where(mort,.6,1))
    def spray(c,m,col,soft,a=1):
        b=blur(m.astype(np.float32),soft);b=np.clip(b*1.25,0,1);sp=(np.random.default_rng(int(soft*7)).random((H,W))<blur(m.astype(np.float32),soft*3.2)*.35);return mix(c,rgb(col),np.clip(np.maximum(b,sp*.8)*rough*a,0,1))
    far=warp((bg&(Dp>.48)&(Dp<.7)).astype(np.float32),26,170,3)>.5;mid=warp((bg&(Dp>.36)&(Dp<=.48)).astype(np.float32),26,170,4)>.5
    c=spray(c,np.hypot(XX-HX+100,(YY-HY)*1.15)<900,'#ff2e88',120,.85);c=spray(c,np.hypot(XX-450,YY-520)<480,'#19c8e0',110,.8);c=spray(c,np.hypot(XX-2850,YY-560)<460,'#ffb31f',110,.85)
    c=spray(c,edges(far.astype(np.float32),.5)&(YY<1300)==1,'#ffffff',1) if 0 else c
    ol=grow(edges(mid.astype(np.float32),.5),7)&(YY<H*.8);c=spray(c,ol,'#fff6e0',4,.8);w=bg&(lum(A)>.45)&(Dp>.36)&(Dp<=.48);c=spray(c,warp(w.astype(np.float32),10,60)>.5,'#fff0a0',4,.9)
    rf=warp(roof.astype(np.float32),10,120,8)>.5;top=rf&(YY<H*.895);c=spray(c,rf,'#14101c',9,1.3);c=spray(c,edges(rf.astype(np.float32),.5)&(YY<H*.86)&(YY>H*.7)|False,'#1fe0c8',0.1,0) ;e=grow(edges(rf.astype(np.float32),.5),8);c=spray(c,e,'#25e6c4',5,1.2)
    # drips
    r=np.random.default_rng(12)
    for i in range(34):
        x=int(r.uniform(60,W-60));ys=np.where(rf[:,x])[0]
        if not len(ys):continue
        y0=ys[0];l=int(r.uniform(70,340));w2=r.uniform(5,9);m=(np.abs(XX[y0:y0+l,max(0,x-20):x+20]-x)<w2);c[y0:y0+l,max(0,x-20):x+20]=np.where(m[...,None],rgb('#25e6c4'),c[y0:y0+l,max(0,x-20):x+20])
    burst=(np.cos(th*14)*.5+.5)*230+250>rd;c=spray(c,burst,'#ffe11f',12,1.25);b2=(np.cos(th*14+.4)*.5+.5)*130+130>rd;c=spray(c,b2,'#ffffff',8,1.3)
    # stickers
    f=figs;st=grow(f,30);sd=np.roll(np.roll(st,22,0),14,1);c=mix(c,rgb('#08060c'),blur(sd.astype(np.float32),9)*.6);c=np.where(st[...,None],rgb('#fffdf5'),c)
    pop=np.clip((A-.5)*1.2+.55,0,1);pop=np.where((lt<.46)[...,None],pop*np.array([.68,.55,.8],np.float32),pop);c=np.where(f[...,None],pop,c);c=mix(c,rgb('#120c18'),blur((grow(line&f,5)|grow(edges(f.astype(np.float32),.5),8)).astype(np.float32),1));gl=f&(N[...,2]>.83)&(lt>.8);c=np.where(gl[...,None],mix(c,np.ones_like(c),.45*np.ones((H,W))),c)
    im=save2(c)
    t=Image.new('RGBA',(700,300),(0,0,0,0));q=ImageDraw.Draw(t);ft=font('ariblk.ttf',128);
    for o,cl in((22,'#14101c'),(13,'#fffdf5')):q.text((350,150),'SMASH',font=ft,fill=cl,anchor='mm',stroke_width=o,stroke_fill=cl)
    q.text((350,150),'SMASH',font=ft,fill='#ff2e88',anchor='mm');t=t.rotate(-7,expand=True,resample=Image.BICUBIC).resize((560,280));im.paste(t,(690,610),t)
    def box(d,r,k):
        x0,y0,x1,y1=r;d.rounded_rectangle((x0+5,y0+7,x1+5,y1+7),16,fill='#0008');d.rounded_rectangle(r,16,fill={'a':'#ff2e88','h':'#3a3244'}.get(k,'#fffdf5'),outline='#fffdf5',width=6)
    return hud(im,dict(f='seguibl.ttf',k=.84,box=box,text='#14101c',atext='#fff',dim='#fff',key='#14101c',keyt='#25e6c4',heart='#ff2e88',hline='#14101c',gold='#d0146a',hl='#fff'))
PIXF='mo.ttf'
def pixhud(im,c):
    """im is 400x225; draws a pixel-grid HUD then scales it 4x."""
    im=im.convert('RGB');s=im.resize((1600,900),0)
    return hud(s,c)
def retro():
    im=Image.open('retro.png').convert('RGB');a=np.asarray(im).astype(np.float32)/255;h,w=a.shape[:2]
    B=np.array([[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]])/16-.47;y,x=np.mgrid[0:h,0:w];a=a*1.16
    fog=np.asarray(Image.open('p_depth.png').convert('L').resize((w,h),0)).astype(np.float32)/255;fog=((fog+.055)/1.055)**2.4;a=mix(a,rgb('#6a4a7c'),np.clip((fog-.3)*1.35,0,.62)*(fog<.97)+(fog>=.97)*.45)
    a=np.floor(np.clip(a+B[y%4,x%4][...,None]/22,0,1)*22)/22
    def box(d,r,k):
        d.rectangle(r,fill='#20306c' if k!='a' else '#7a1c34',outline='#d8e0f4',width=4);d.rectangle((r[0]+4,r[1]+4,r[2]-4,r[3]-4),outline='#080c20',width=4)
    return pixhud(Image.fromarray((np.clip(a,0,1)*255).astype('u1')),dict(f=UI+'chonk.ttf',k=.98,box=box,text='#fff',dim='#c8d0f0',key='#d8e0f4',keyt='#20306c',keyfn=lambda d,x,y,r:d.ellipse((x-r,y-r,x+r,y+r),fill='#d8e0f4',outline='#080c20',width=4),heart='#f04050',hline='#fff',gold='#ffe060',hl='#ffe060'))
def three(n):
    im=Image.open(f'f_{n}.png').convert('RGB')
    if n=='clay':
        def box(d,r,k):
            x0,y0,x1,y1=r;fc={'a':(206,72,62),'h':(122,92,140)}.get(k,(244,226,190));
            for i in range(9,0,-1):d.rounded_rectangle((x0-2+i*.6,y0+i*1.2,x1+2+i*.6,y1+i*1.2),26,fill=(20,12,30,22))
            d.rounded_rectangle(r,24,fill=tuple(int(v*.78) for v in fc));d.rounded_rectangle((x0+1,y0,x1-2,y1-7),23,fill=fc);d.rounded_rectangle((x0+14,y0+6,x1-22,y0+11),4,fill=tuple(min(255,v+26) for v in fc))
        return hud(im,dict(f='seguibl.ttf',k=.84,up=False,box=box,text='#4a2a2e',atext='#fff3dc',dim='#fff3dc',key='#fff3dc',keyt='#6a2a34',heart='#d23c3c',gold='#b0482c',hl='#fff3dc'))
    if n=='low':
        box=lambda d,r,k:d.polygon([(r[0]+12,r[1]),(r[2],r[1]),(r[2],r[3]-12),(r[2]-12,r[3]),(r[0],r[3]),(r[0],r[1]+12)],fill={'a':'#e8505a','h':'#4a3f7a'}.get(k,'#fff7ea'))
        return hud(im,dict(f='bahnschrift.ttf',var='Bold',k=.95,up=False,box=box,text='#3a2f63',atext='#fff',dim='#fff',key='#fff7ea',keyt='#e8505a',heart='#e8505a',gold='#c96a2a',hl='#fff'))
    def box(d,r,k):
        x0,y0,x1,y1=r;c={'a':'#f4b81f','h':'#e9edf5'}.get(k,'#ffffff');d.rounded_rectangle((x0,y0+7,x1,y1+7),(y1-y0)//2 if k=='s' else 24,fill='#1a0f3acc');d.rounded_rectangle(r,(y1-y0)//2 if k=='s' else 24,fill=c,outline='#d42a3c',width=6)
    return hud(im,dict(f='seguibl.ttf',k=.82,box=box,text='#2a1a56',dim='#4a3f78',key='#d42a3c',keyt='#fff',keyfn=lambda d,x,y,r:d.ellipse((x-r,y-r,x+r,y+r),fill='#d42a3c'),heart='#d42a3c',gold='#c4202f',hl='#8c1526'))
J=[('5-anime-cel',anime),('6-street-art',graffiti),('9-claymation',lambda:three('clay')),('10-low-poly',lambda:three('low')),('11-retro-3d',retro),('12-vinyl-toys',lambda:three('toy'))]
for n,f in J:
    if len(sys.argv)<3 or n.split('-')[0] in sys.argv[2].split(','):card(f(),f'{OUT}/{n}.png');print(n)
