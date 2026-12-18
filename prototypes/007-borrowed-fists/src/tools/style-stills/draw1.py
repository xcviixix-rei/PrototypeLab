from lib import *
import lib;lib.load();from lib import *
import math,sys
OUT=sys.argv[1]
th=np.arctan2(YY-HY,XX-HX);rd=np.hypot(XX-HX,YY-HY)
def rays(n,w,r0,seed):
    r=np.random.default_rng(seed);o=np.zeros((H,W),bool)
    for i in range(n):
        a=r.uniform(-math.pi,math.pi);d=np.abs((th-a+math.pi)%(2*math.pi)-math.pi);o|=(d<w*r.uniform(.4,1.4))&(rd>r0*r.uniform(1,1.7))
    return o
def comic():
    ink=rgb('#15101c');sh=lt<.42
    c=A.copy();bgc=mix(rgb('#ffdf70')*np.ones_like(A),rgb('#f2855a'),np.clip(YY/H*1.1,0,1))
    far=bg&(Dp>.48)&~sky;mid=bg&(Dp<=.48)&~sky;tower=lum(A)<.45
    c=np.where(sky[...,None],bgc,c);c=np.where((far&tower)[...,None],rgb('#f2a45c'),c);c=np.where((mid&tower&(Dp>.36))[...,None],rgb('#4f6cc0'),c)
    win=bg&~sky&~tower&(Dp>.36);c=np.where(win[...,None],rgb('#ffe9a0'),c)
    c=np.where(roof[...,None]&(lum(A)[...,None]<.35),A*1.5,c)
    # halftone
    def dots(p,ang,v):
        a=math.radians(ang);u=(XX*math.cos(a)+YY*math.sin(a))/p;w=(YY*math.cos(a)-XX*math.sin(a))/p;return (np.cos(u*2*math.pi)+np.cos(w*2*math.pi))/4+.5<v
    c=np.where((sky&dots(26,30,np.clip(.1+YY/H*.75,0,.6)))[...,None],rgb('#ef6a4a'),c)
    c=np.where((far&tower&dots(20,20,.36))[...,None],rgb('#e07a4a'),c);c=np.where((mid&(Dp>.36)&tower&dots(20,20,.36))[...,None],rgb('#3a4b9a'),c)
    sf=sh&figs;c=np.where(sf[...,None],c*np.array([.62,.5,.66],np.float32),c)
    c=np.where((figs&(lt<.56)&~sh&dots(13,45,.3))[...,None],c*.66,c)
    c=np.where((roof&(lt<.3)&dots(16,45,.5))[...,None],c*.6,c)
    c=np.where((rays(34,.013,820,2)&bg)[...,None],rgb('#fff6d8'),c)
    c=mix(c,ink,blur(grow(line&~(figs|spk),2).astype(np.float32),.8)*(.75))
    c=mix(c,ink,grow(line&grow(figs,4),4));g=grow(sil,9);c=mix(c,ink,g&~hero|(g&~spk&~roof));
    im=save2(c);d=ImageDraw.Draw(im)
    t=Image.new('RGBA',(620,260),(0,0,0,0));q=ImageDraw.Draw(t);f=font('impact.ttf',170);q.text((316,136),'KRAK!',font=f,fill='#15101c',anchor='mm',stroke_width=20,stroke_fill='#15101c');q.text((306,126),'KRAK!',font=f,fill='#ffd21f',anchor='mm',stroke_width=9,stroke_fill='#e0262e');t=t.rotate(11,expand=True,resample=Image.BICUBIC);im.paste(t,(640,560),t)
    def box(d,r,k):d.rectangle((r[0]+7,r[1]+7,r[2]+7,r[3]+7),fill='#15101c');d.rectangle(r,fill={'a':'#ffd21f','h':'#e9e2d4'}.get(k,'#ffffff'),outline='#15101c',width=5)
    im=hud(im,dict(f='comicz.ttf',k=.9,box=box,text='#15101c',dim='#57505f',key='#15101c',keyt='#fff',heart='#e0262e',hline='#15101c',gold='#c0171f',hl='#b3121c'))
    ImageDraw.Draw(im).rectangle((0,0,1599,899),outline='#15101c',width=10);return im
def poster():
    cr,red,bk,oc=[rgb(x) for x in('#f0dfba','#d02c20','#1b1512','#eda12e')]
    ray=(np.floor((th+.12)/(math.pi/13))%2==0)
    c=np.where(ray[...,None],red,cr)
    tw=bg&~sky&(Dp>.36);c=np.where((tw&(Dp<=.48))[...,None],bk,c);c=np.where((tw&(Dp>.48))[...,None],np.where(ray[...,None],red*.62,oc),c)
    win=tw&(lum(A)>.45)&(Dp<=.48);c=np.where(win[...,None],oc,c)
    near=bg&(Dp<=.36);c=np.where(near[...,None],np.where((lum(A)>.4)[...,None],cr,bk),c)
    c=np.where(roof[...,None],np.where((lum(A)>.55)[...,None],cr,np.where((lum(A)>.22)[...,None],red*.75,bk)),c)
    l=lum(A);lit=lt>.5
    halo=grow(figs,20)&~figs;c=np.where(halo[...,None],cr,c)
    skin=(A[...,0]>.75)&(A[...,1]>.45)&(A[...,2]<.65)&(A[...,2]>.25)
    hc=np.where(lit[...,None],red,bk);fc=np.where((lit&(N[...,0]<.42)|(l>.8))[...,None],cr,bk)
    sk=np.where(lit[...,None],cr,oc)
    f=np.where(hero[...,None],hc,fc);f=np.where((skin&figs)[...,None],sk,f);f=np.where(((l>.8)&figs)[...,None],cr,f);f=np.where((hero&(A[...,0]>.9)&(A[...,1]>.6)&(A[...,2]<.3))[...,None],oc,f)
    redg=boxr&(A[...,0]>.7)&(A[...,1]<.35);f=np.where(redg[...,None],red,f)
    c=np.where(figs[...,None],f,c);c=np.where(((grow(line,3))&figs)[...,None],bk,c);c=np.where(spk[...,None],np.where((l>.85)[...,None],cr,oc),c);c=np.where((grow(spk,7)&~spk)[...,None],bk,c)
    g=noise(7,5);w=noise(260,6);c=mix(c,cr,(g>.74)&(w>.47)&~(c.sum(-1)>2.3));c=c*(.94+.1*noise(5,8))[...,None]
    im=save2(c);
    t=Image.new('RGBA',(620,90),(208,44,32,255));q=ImageDraw.Draw(t);q.text((310,44),'TONIGHT · ROOFTOPS',font=font('impact.ttf',58),fill='#f0dfba',anchor='mm');t=t.rotate(3,expand=True,resample=Image.BICUBIC);im.paste(t,(960,800),t)
    def box(d,r,k):x0,y0,x1,y1=r;d.polygon([(x0+4,y0),(x1,y0+5),(x1-6,y1),(x0,y1-4)],fill={'a':'#d02c20','m':'#f0dfba','h':'#1b1512'}.get(k,'#f0dfba'),outline='#1b1512',width=5)
    return hud(im,dict(f='impact.ttf',box=box,text='#1b1512',atext='#f0dfba',dim='#f0dfba',key='#1b1512',keyt='#f0dfba',heart='#d02c20',hline='#1b1512',gold='#d02c20',hl='#f0dfba'))
def silhouette():
    t=np.clip(YY/H*1.25,0,1)[...,None];c=np.where(t<.5,mix(rgb('#163a5c')*np.ones_like(A),rgb('#d9634f'),t[...,0]*2),mix(rgb('#d9634f')*np.ones_like(A),rgb('#ffce7a'),(t[...,0]-.5)*2))
    moon=bg&(Dp<.97)&(Dp>.7);c=np.where(moon[...,None],rgb('#fff0c4'),c);m=blur(moon.astype(np.float32),90);c=c+m[...,None]*.5*rgb('#ffdf9a')
    for lo,hi,col,fog in((.48,.7,'#a04c5a','#f2a268'),(.36,.48,'#5a2c50','#d06a58'),(0,.36,'#241428','#4a2238')):
        mk=bg&~sky&(Dp>lo)&(Dp<=hi);c=np.where(mk[...,None],mix(rgb(col)*np.ones_like(A),rgb(fog),np.clip((YY/H-.15)*.95,0,.85)),c)
    win=bg&~sky&(lum(A)>.45)&(Dp>.36)&(Dp<.7);c=np.where((win&(noise(60,4)>.5))[...,None],rgb('#ffd58a'),c)
    k=rgb('#0d0810');c=np.where((roof|figs)[...,None],k,c)
    fa=figs.astype(np.float32);rim=np.clip(fa-np.roll(np.roll(fa,14,0),-10,1),0,1)*(fa);c=mix(c,rgb('#ffc98a'),blur(rim,2)*fa*.95)
    pass
    rr=roof.astype(np.float32);r2=np.clip(rr-np.roll(rr,9,0),0,1);c=mix(c,rgb('#ff9f6a'),r2*.9)
    hr=hero&(A[...,0]>.8)&(A[...,1]<.2)|hero&(A[...,0]>.9)&(A[...,1]>.6)&(A[...,2]<.3);c=np.where(hr[...,None],np.where((lt>.45)[...,None],rgb('#f0323c'),rgb('#a3142c')),c)
    eye=figs&(lum(A)>.93)&(YY<HY+40);c=np.where((eye&(foes|hero))[...,None],rgb('#fff6da'),c)
    c=np.where(spk[...,None],rgb('#ffffff'),c);c=c+blur(spk.astype(np.float32),70)[...,None]*1.3*rgb('#ffd9a0')+blur(spk.astype(np.float32),18)[...,None]*.5
    im=save2(c);b=lambda d,r,k:(d.line((r[0]+8,r[3]-4,r[2]-8,r[3]-4),fill='#f0323c' if k=='a' else '#fff0c466',width=4) if k in'ah' else None)
    return hud(im,dict(f='bahnschrift.ttf',var='SemiBold Condensed',k=1.04,box=b,text='#fff6da',dim='#e0c8b8',key='#fff0c4',keyt='#1a0f16',heart='#f0323c',gold='#ffd58a',hl='#ff6a5a'))
def brush():
    pap=mix(rgb('#f3ead6')*np.ones_like(A),rgb('#d9c8a4'),np.clip((noise(420,2)-.35)*1.1,0,1)*.75);pap*=(.95+.08*noise(6,3))[...,None]
    ink=rgb('#17141a');c=pap
    wb=warp(np.where(bg&~sky&(Dp>.48)&(Dp<.7),1.,0.).astype(np.float32),60,130,5);fade=np.clip(1.05-YY/H*1.15,0,1);c=mix(c,rgb('#7d7c84'),blur(wb,14)*fade*(.18+.55*noise(240,7)))
    wb=warp(np.where(bg&~sky&(Dp>.36)&(Dp<=.48),1.,0.).astype(np.float32),46,110,6);c=mix(c,rgb('#4c4a54'),blur(wb,8)*np.clip(1.25-YY/H*1.3,0,1)*(.2+.75*noise(200,8)))
    mn=bg&(Dp>.7)&(Dp<.97);mk=blur(warp(mn.astype(np.float32),18,60),3);c=mix(c,rgb('#c9302a'),mk*(.72+.3*noise(90,12)))
    nr=warp((bg&(Dp<=.36)).astype(np.float32),20,60,4);c=mix(c,ink,blur(nr,4)*(.25+.5*noise(120,9)))
    dry=noise(9,14)*.6+np.asarray(Image.fromarray((np.random.default_rng(2).random((300,60))*255).astype('u1')).resize((W,H),Image.BICUBIC)).astype(np.float32)/255*.4
    rf=warp(roof.astype(np.float32),16,70,11);c=mix(c,ink,blur(rf,2)*np.where((lum(A)>.3)&(YY<H*.93),.9,.62)*(np.clip((dry-.33)*6,.25,1))*np.clip(1.9-YY/H,.5,1))
    fw=warp(np.dstack([figs,hero]).astype(np.float32),13,46,21);hl=blur(grow(figs,26).astype(np.float32),18);c=mix(c,pap,hl*.9)
    tone=np.clip(1.22-lum(A)*1.25-lt*.3,.04,1);tone=blur(tone*figs,5)
    c=mix(c,ink,blur(fw[...,0],2)*np.clip(tone*1.5+.07,0,.97)*(.75+.35*noise(40,17)))
    hr=hero&(A[...,0]>.5)&(A[...,1]<.25);hr=blur(warp(hr.astype(np.float32),10,40,21),2);c=mix(c,rgb('#c4231f')*(.72+.45*np.clip(lt,0,1))[...,None],hr*.93)
    ln=warp((grow(line&figs,2)|grow(edges(figs.astype(np.float32),.5),6+0)).astype(np.float32),9,42,21);c=mix(c,ink,np.clip(blur(ln,1.6)*1.3,0,1)*np.clip((noise(26,19)-.22)*3.4,.15,1))
    r=np.random.default_rng(8);im=Image.fromarray((np.clip(c,0,1)*255).astype('u1'));d=ImageDraw.Draw(im)
    for i in range(120):
        a=r.uniform(-math.pi,math.pi);q=r.gamma(2.6,130)+110;s=r.gamma(1.3,5)+2;x,y=HX+math.cos(a)*q,HY+math.sin(a)*q;l=s*r.uniform(1,4)
        for k in range(8):t=k/8;rr=s*(1-t*.8);d.ellipse((x+math.cos(a)*l*t-rr,y+math.sin(a)*l*t-rr,x+math.cos(a)*l*t+rr,y+math.sin(a)*l*t+rr),fill='#c4231f' if i%4==0 else '#17141a')
    for i in range(15):
        a=i/15*math.tau+r.uniform(-.1,.1);x0,x1=85,r.uniform(230,430)
        for k in range(60):t=k/60;q=x0+(x1-x0)*t;rr=13*(1-t)**.7*r.uniform(.6,1.1);x,y=HX+math.cos(a)*q,HY+math.sin(a)*q;d.ellipse((x-rr,y-rr,x+rr,y+rr),fill='#17141a')
    sp=np.asarray(im).astype(np.float32)/255;sp=mix(sp,c,blur(figs.astype(np.float32),3));im=save2(sp)
    def box(d,r,k):
        x0,y0,x1,y1=r
        if k=='a':d.rounded_rectangle(r,8,fill='#c4231f')
        elif k=='h':d.rounded_rectangle(r,8,fill='#f3ead6',outline='#17141a',width=3)
        elif k=='m':
            for i in range(10):d.line((x0+10+i*2,y1+i%3,x1-12-i*4,y1+2-i%4),fill='#17141a',width=2)
    return hud(im,dict(f='Inkfree.ttf',k=1.12,sw=1,up=False,box=box,text='#17141a',sc=None,atext='#f7eed8',dim='#17141a',key='#17141a',keyt='#f3ead6',heart='#c4231f',gold='#a81c18',hl='#fff4dc'))
for n,f in(('1-comic-book',comic),('2-fight-poster',poster),('3-silhouette',silhouette),('4-ink-brush',brush)):
    if len(sys.argv)<3 or n[0] in sys.argv[2]:card(f(),f'{OUT}/{n}.png');print(n)
