"""Shared painting tools for scenes.py: tiling canvases, skylines, roofs, carriages and the theme.json writer."""
import site,sys;sys.path.append(site.getusersitepackages())
import glob,json,os,math
import numpy as np
from PIL import Image,ImageDraw,ImageFilter
IN,OUT=sys.argv[1:3];WANT=sys.argv[3:];GR=440
g1=lambda p:sorted(glob.glob(IN+'/'+p))[0]
op=lambda p:Image.open(g1(p)).convert('RGBA')
rgb=lambda h:np.array([int(h[i:i+2],16)/255 for i in(1,3,5)],np.float32)
arr=lambda i:np.asarray(i).astype(np.float32)/255
img=lambda a:Image.fromarray((np.clip(a,0,1)*255).round().astype('u1'))
BAY=np.array([[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]])/16-.47
class Cv:
    """A strip of scenery, sizes in game units, k px per unit, wrapping sideways so it tiles."""
    def __init__(s,w,h,k,ss=1,bg=None):
        s.w,s.h,s.k,s.ss=w,h,k*ss,ss;s.out=(round(w*k),round(h*k));s.im=Image.new('RGBA',(round(w*k*ss),round(h*k*ss)),bg or (0,0,0,0));s.d=ImageDraw.Draw(s.im)
    def _w(s,x0,x1):return [o for o in(-s.w,0,s.w) if x1+o>-40 and x0+o<s.w+40]
    def rect(s,x,y,w,h,c):
        for o in s._w(x,x+w):
            a,b,e,f=round((x+o)*s.k),round(y*s.k),round((x+o+w)*s.k)-1,round((y+h)*s.k)-1
            if e>=a and f>=b:s.d.rectangle((a,b,e,f),fill=c)
    def poly(s,p,c):
        for o in s._w(min(x for x,_ in p),max(x for x,_ in p)):s.d.polygon([((x+o)*s.k,y*s.k) for x,y in p],fill=c)
    def ell(s,x,y,rx,ry,c):
        for o in s._w(x-rx,x+rx):s.d.ellipse(((x+o-rx)*s.k,(y-ry)*s.k,(x+o+rx)*s.k,(y+ry)*s.k),fill=c)
    def rr(s,x,y,w,h,r,c):
        for o in s._w(x,x+w):s.d.rounded_rectangle(((x+o)*s.k,y*s.k,(x+o+w)*s.k-1,(y+h)*s.k-1),r*s.k,fill=c)
    def line(s,p,c,w):
        for o in s._w(min(x for x,_ in p),max(x for x,_ in p)):s.d.line([((x+o)*s.k,y*s.k) for x,y in p],fill=c,width=max(1,round(w*s.k)),joint='curve')
    def cut(s,x,y,w,h,r=0):
        m=Image.new('L',s.im.size,0);d=ImageDraw.Draw(m)
        for o in s._w(x,x+w):d.rounded_rectangle(((x+o)*s.k,y*s.k,(x+o+w)*s.k-1,(y+h)*s.k-1),r*s.k,fill=255)
        s.im.paste((0,0,0,0),(0,0),m)
    def done(s):return s.im if s.ss==1 else s.im.resize(s.out,Image.LANCZOS)
def wblur(im,r):
    """Blur that wraps sideways."""
    p=int(r*3)+2;w=im.width;q=Image.new('RGBA',(w+2*p,im.height));q.paste(im.crop((w-p,0,w,im.height)),(0,0));q.paste(im,(p,0));q.paste(im.crop((0,0,p,im.height)),(p+w,0))
    a=arr(q).copy();a[...,:3]*=a[...,3:];b=arr(img(a).filter(ImageFilter.GaussianBlur(r))).copy();b[...,:3]/=np.maximum(b[...,3:],1e-3);return img(b).crop((p,0,p+w,im.height))
def noise(h,w,s,seed):
    """Smooth noise -.5...5 that tiles sideways; s = size of a blob in px."""
    r=np.random.default_rng(seed);gh,gw=max(2,int(h/s)+2),max(2,round(w/s));g=r.random((gh,gw));g=np.concatenate([g,g,g],1)
    return np.asarray(Image.fromarray((g*255).astype('u1')).resize((w*3,h),Image.BICUBIC))[:,w:2*w].astype(np.float32)/255-.5
def dither(a,lv,amt=1):
    h,w=a.shape[:2];b=BAY[np.arange(h)[:,None]%4,np.arange(w)[None]%4][...,None];return np.round(np.clip(a+b*amt/lv,0,1)*lv)/lv
def grad(w,h,stops):
    y=np.linspace(0,1,h);c=np.stack([np.interp(y,[s[0] for s in stops],[rgb(s[1])[i] for s in stops]) for i in range(3)],-1);a=np.ones((h,w,4),np.float32);a[...,:3]=c[:,None];return a
class Th:
    def __init__(s,id,k,smooth,ss=1):s.id,s.k,s.smooth,s.ss,s.sc,s.files=id,k,smooth,ss,{},set()
    def cv(s,w,h,bg=None):return Cv(w,h,s.k,s.ss,bg)
    def save(s,n,im,post=True):
        if isinstance(im,Cv):im=im.done()
        if post and hasattr(s,'post'):im=s.post(im,n)
        d=f'{OUT}/{s.id}';f=n+('.webp' if s.smooth else '.png')
        if s.smooth:im.save(f'{d}/{f}',quality=84,method=6)
        else:(im.quantize(256,method=Image.Quantize.FASTOCTREE) if im.getcolors(256) else im).save(f'{d}/{f}',optimize=True)
        s.files.add(f);return f
    def L(s,n,im,y=0,par=0,speed=0,scale=None,post=True):return dict(img=s.save(n,im,post),scale=scale or round(1/s.k,4),y=y,par=par,speed=speed)
    def scene(s,n,sky,layers,ground,ledge,pit):
        """Roofs: the engine fades the view into the drop. Street and carriage: nothing behind the fighters may dim, so the drop is a dark strip below the walls. The bright beach roofs do the same, or a gap looks like one more house."""
        s.sc[n]=dict(sky=sky,layers=layers,ground=ground,ledge=ledge)
        if n in('D2','D3') and not(s.id=='beach' and n=='D2'):s.sc[n]['pit']=pit;return
        y=GR-(ground['up'] if ground['up']>20 else 0);c=tuple(int(float(v)) for v in pit[1][5:-1].split(',')[:3])+(255,);layers.append(s.L('drop-'+n.lower(),s.cv(48,GR+108-y,c),y=y))
    def write(s):
        d=f'{OUT}/{s.id}';F=d+'/fighters.json';T=d+'/theme.json';old=json.load(open(T)) if os.path.exists(T) else {};J=json.load(open(F)) if os.path.exists(F) else old;J['scenes']={**old.get('scenes',{}),**s.sc};json.dump(J,open(d+'/theme.json','w'),separators=(',',':'));os.path.exists(F) and os.remove(F)
        print(s.id,{f:os.path.getsize(f'{d}/{f}')//1024 for f in sorted(s.files)})
def skyline(t,w,seed,hmin,hmax,bw,body,roof,wins,p=.5,ws=(12,15),gap=(26,30),base=GR+110,ant=.4):
    c=t.cv(w,base);r=np.random.default_rng(seed);x=0
    while x<w-bw[0]*.6:
        b=min(r.uniform(*bw),w-x);h=r.uniform(hmin,hmax);y=GR-h;col=body[r.integers(len(body))];c.rect(x,y,b,base-y,col);c.rect(x,y,b,6,roof)
        if b>70 and r.random()<.6:c.rect(x+b*.2,y-18,b*.35,18,col);c.rect(x+b*.2,y-18,b*.35,4,roof)
        if r.random()<ant:c.rect(x+b*.65,y-38,3,38,roof)
        for wy in np.arange(y+16,base-10,gap[1]):
            for wx in np.arange(x+9,x+b-ws[0]-5,gap[0]):
                cc=wins[0] if r.random()>p else wins[1+r.integers(len(wins)-1)]
                if cc:c.rect(wx,wy,ws[0],ws[1],cc)
        x+=b
    return c
def roof(t,n,w,wall,cap,lip,shade,bricks=None,wins=None,coping=12,deep=None):
    """A flat roof: bright lip the feet stand on, coping, then the building's side."""
    c=t.cv(w,112);c.rect(0,0,w,112,wall);r=np.random.default_rng(7);g=3 if t.k<.9 else 2
    if bricks:
        bh,bl,cols=bricks
        for j,y in enumerate(np.arange(coping,112,bh)):
            for x in np.arange(-(j%2)*bl/2,w-1,bl):c.rect(x+1,y+1,bl-g,bh-g,cols[r.integers(len(cols))])
    if wins:
        ww,wh,step,fr,cols=wins
        for x in np.arange(step*.3,w,step):c.rect(x-3,coping+17,ww+6,wh+6,fr);c.rect(x,coping+20,ww,wh,cols[r.integers(len(cols))]);c.rect(x+ww/2-1.5,coping+20,3,wh,fr)
    c.rect(0,0,w,coping,cap);c.rect(0,0,w,3,lip);c.rect(0,coping,w,6,shade);return dict(img=t.save(n,c),scale=round(1/t.k,4),up=0,fill=deep or wall,edge=lip)
def car(t,n,w,side,cap,lip,shade,stripe,fr,glass,deep,rivet=None,rail=None):
    """A carriage seen from the side: roof edge, windows, stripe."""
    H=114;c=t.cv(w,H);c.rect(0,0,w,H,side);c.rect(0,0,w,14,cap);c.rect(0,0,w,3,lip);c.rect(0,14,w,6,shade);n_=round(w/96);s=w/n_
    for i in range(n_):
        x=i*s+20;c.rr(x-4,30,s-32,56,6,fr);c.rr(x,34,s-40,48,4,glass[i%len(glass)])
        if rivet:c.rect(i*s+5,24,3,3,rivet);c.rect(i*s+5,90,3,3,rivet)
        if rail:c.rect(i*s,4,6,6,rail)
    c.rect(0,96,w,6,stripe);c.rect(0,102,w,3,shade);return dict(img=t.save(n,c),scale=round(1/t.k,4),up=0,fill=deep,edge=lip)
def deck(t,n,body,lip,dark,acc,cap=24,mid=48,h=18):
    w=cap*2+mid;c=t.cv(w,h+22);c.rect(0,0,w,h,dark);c.rect(2,0,w-4,h-3,body);c.rect(0,0,w,3,lip)
    for x in np.arange(cap+6,cap+mid-6,12):c.rect(x,7,6,4,dark)
    for x in(6,14):c.rect(x,6,5,6,acc);c.rect(w-x-5,6,5,6,acc)
    c.line([(12,h),(22,h+20)],dark,4);c.line([(w-12,h),(w-22,h+20)],dark,4);return dict(img=t.save(n,c),scale=round(1/t.k,4),up=0,cap=round(cap*t.k))
def inside(t,wall,trim,post_,light,ww=300,step=384,frame=None,extra=None):
    """Carriage wall with its windows cut out, one window wide."""
    c=t.cv(step,GR);c.rect(0,0,step,GR,wall);c.rect(0,0,step,54,post_);c.rect(0,50,step,5,trim)
    for y in range(310,GR,36):c.rect(0,y,step,3,trim if y==310 else post_)
    x=(step-ww)/2;c.rr(x-9,87,ww+18,208,20,frame or post_);c.cut(x,96,ww,190,14);c.rect(step/2-3,92,6,196,frame or post_)
    c.rect(-7,54,14,GR,post_);c.rect(-7,54,3,GR,trim);c.rect(step/2-30,55,60,6,light)
    for X in(step*.2,step*.8):c.rect(X,55,3,34,trim);c.ell(X+1.5,96,9,9,trim);c.ell(X+1.5,96,5,5,wall)
    if extra:extra(c)
    return c
