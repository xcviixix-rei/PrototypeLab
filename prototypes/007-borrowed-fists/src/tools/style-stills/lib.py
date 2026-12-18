import numpy as np
from PIL import Image,ImageDraw,ImageFont,ImageFilter
W,H=3200,1800
rng=np.random.default_rng(4)
F='C:/Windows/Fonts/';UI='D:/Mine/PrototypeLab/prototypes/007-borrowed-fists/src/docs/ui-mockup/ui/'
def L(n,m='RGB'):
    return np.asarray(Image.open(n).convert(m)).astype(np.float32)/255
def blur(a,r):
    if a.ndim==2:return np.asarray(Image.fromarray((np.clip(a,0,1)*255).astype('u1')).filter(ImageFilter.GaussianBlur(r))).astype(np.float32)/255
    return np.stack([blur(a[...,i],r) for i in range(a.shape[2])],-1)
def grow(m,r): # round dilation
    return blur(m.astype(np.float32),r*.75)>.085
def noise(s,seed=1,w=W,h=H):
    r=np.random.default_rng(seed);o=np.zeros((h,w),np.float32);t=0
    for k,a in((1,1),(2,.5),(4,.25)):
        n=r.random((int(h/s*k)+3,int(w/s*k)+3));o+=a*np.asarray(Image.fromarray((n*255).astype('u1')).resize((w,h),Image.BICUBIC)).astype(np.float32)/255;t+=a
    return o/t
def warp(a,amt,s,seed=3):
    yy,xx=np.mgrid[0:H,0:W];dx=(noise(s,seed)-.5)*amt*2;dy=(noise(s,seed+9)-.5)*amt*2
    return a[np.clip(yy+dy,0,H-1).astype(int),np.clip(xx+dx,0,W-1).astype(int)]
def rgb(h):h=h.lstrip('#');return np.array([int(h[i:i+2],16)/255 for i in(0,2,4)],np.float32)
def edges(a,t=.02):
    d=np.zeros(a.shape[:2],bool);e=np.abs(a[:,1:]-a[:,:-1]);e=e if e.ndim==2 else e.max(-1);d[:,1:]|=e>t;e=np.abs(a[1:]-a[:-1]);e=e if e.ndim==2 else e.max(-1);d[1:]|=e>t;return d
def mix(a,b,m):
    m=m.astype(np.float32);m=m[...,None] if m.ndim==2 else m;return a*(1-m)+b*m
def lum(a):return a@np.array([.3,.59,.11],np.float32)
YY,XX=np.mgrid[0:H,0:W].astype(np.float32)
A=ID=G=N=Dp=Li=None
def load():
    g=globals();g['A'],g['ID'],g['G'],g['N'],g['Li']=[L(f'p_{k}.png') for k in('albedo','id','group','normal','light')];g['Dp']=((L('p_depth.png','L')+.055)/1.055)**2.4
    r,gg,b=[G[...,i]>.5 for i in range(3)]
    g['hero']=r&~gg&~b;g['boxr']=gg&~r&~b;g['chain']=b&~r&~gg;g['knf']=r&gg&~b;g['spk']=r&gg&b;g['roof']=gg&b&~r;g['foes']=boxr|chain|knf;g['figs']=hero|foes;g['bg']=~(figs|spk|roof)
    g['sky']=bg&(Dp>.97);g['lt']=lum(Li);g['line']=edges(ID,.004);g['sil']=edges(np.stack([hero,boxr,chain,knf,spk,roof],-1).astype(np.float32),.5)
    hp=np.argwhere(spk);g['HX'],g['HY']=float(hp[:,1].mean()),float(hp[:,0].mean())
def save2(a):return Image.fromarray((np.clip(a,0,1)*255).astype('u1')).resize((1600,900),Image.LANCZOS)
def font(p,s,var=None):
    f=ImageFont.truetype(p if ':' in p else F+p,s)
    if var:
        try:f.set_variation_by_name(var)
        except Exception:pass
    return f
def heart(d,x,y,s,fill,line=None,w=3,full=True):
    import math
    P=[]
    for i in range(60):
        t=i/60*math.tau;P.append((x+s*16*math.sin(t)**3/17,y-s*(13*math.cos(t)-5*math.cos(2*t)-2*math.cos(3*t)-math.cos(4*t))/17))
    d.polygon(P,fill=fill if full else None,outline=line or fill,width=w)
def hud(im,c):
    """Same information in every style. c: f(ont), box(fn), text, dim, key, keyt, heart, gold, hl."""
    im=im.convert('RGBA');ly=Image.new('RGBA',im.size,(0,0,0,0));d=ImageDraw.Draw(ly);f=lambda s:font(c['f'],int(s*c.get('k',1)),c.get('var'))
    up=c.get('up',True);T=lambda s:s.upper() if up else s
    def txt(x,y,s,sz,col,an='lm'):d.text((x,y+c.get('dy',0)*sz),T(s),font=f(sz),fill=col,anchor=an,stroke_width=c.get('sw',0),stroke_fill=c.get('sc'))
    b=c['box']
    b(d,(30,26,246,96),'s')
    for i in range(3):heart(d,78+i*60,60,24,c['heart'],c.get('hline'),c.get('hw',4),i<2)
    b(d,(655,20,945,126),'m');txt(800,58,'0:05.30',60,c['text'],'mm');txt(800,104,'Gold 0:08.10',25,c['gold'],'mm')
    b(d,(1374,26,1570,96),'s');txt(1472,61,'3 left',36,c['text'],'mm')
    def key(x,y,k,r=21):
        (c.get('keyfn') or (lambda d,x,y,r:d.rounded_rectangle((x-r,y-r,x+r,y+r),6,fill=c['key'])))(d,x,y,r);d.text((x,y+c.get('dy',0)*28),k,font=f(28),fill=c['keyt'],anchor='mm')
    b(d,(30,764,424,884),'a');txt(56,799,'Flying Kick',36,c['hl'])
    for i in range(3):
        e=(346+i*22,792,361+i*22,807);d.ellipse(e,fill=c['hl'] if i<2 else None,outline=c['hl'],width=3)
    key(78,849,'J');txt(110,849,'Kick',29,c['atext'] if 'atext' in c else c['text']);key(224,849,'K');txt(256,849,'High Jump',29,c['atext'] if 'atext' in c else c['text'])
    b(d,(442,788,638,884),'h');txt(464,818,'Jab',31,c['dim']);key(486,858,'L',17);txt(514,858,'Swap',25,c['dim'])
    return Image.alpha_composite(im,ly).convert('RGB')
def card(im,n):im.convert('RGB').save(n)
