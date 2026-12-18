"""Composes a theme's four scenes roughly the way the game does, to check them without the game.
Usage: python -I mock.py <public/art/themes> <theme> <out.png>"""
import site,sys;sys.path.append(site.getusersitepackages())
import json,re
from PIL import Image,ImageDraw
D,T,O=sys.argv[1:4];J=json.load(open(f'{D}/{T}/theme.json'));R=Image.LANCZOS if J['smooth'] else 0;P=lambda f:Image.open(f'{D}/{T}/{f}').convert('RGBA');S=P(J['sheet'])
UP=len(sys.argv)>4;out=Image.new('RGB',(1604,904));rs=lambda i,z:i.resize((max(1,round(i.width*z)),max(1,round(i.height*z))),R)
G=lambda a,b:('ground',a,b,440)
for n,(sn,cam,pl) in enumerate((('D4',0,[G(0,960),('ledge',420,600,330)]),('D4',480,[G(0,420),G(540,960)]),('D5',0,[G(0,960),('ledge',420,600,330)]),('D5',480,[G(0,420),G(540,960)])) if UP else (('D1',160,[G(0,540),G(600,960),('ledge',300,520,330)]),('D2',300,[G(0,400),G(560,960),('ledge',420,540,340)]),('D3',500,[G(0,420),G(540,960)]),('D3in',100,[G(0,420),G(520,960)]))):
    s=J['scenes'][sn];im=Image.new('RGBA',(960,540),s['sky'])
    for l in s['layers']:
        i=rs(P(l['img']),l['scale']);x=-(int(cam*l['par'])%i.width);y=l['y']
        while x<960:im.alpha_composite(i.crop((max(0,-x),max(0,-y),min(i.width,960-x),min(i.height,540-y))),(max(0,x),max(0,y)));x+=i.width
    p=Image.new('RGBA',(960,540))
    if 'pit' in s:
        a,b=[[float(v) for v in re.findall(r'[\d.]+',q)] for q in s['pit']]
        for y in range(300,540):
            t=(y-300)/240;c=[u+(v-u)*t for u,v in zip(a,b)];ImageDraw.Draw(p).line((0,y,960,y),fill=(int(c[0]),int(c[1]),int(c[2]),int(c[3]*255)))
    im.alpha_composite(p);d=ImageDraw.Draw(im)
    for k,x0,x1,y in pl:
        q=s[k];i=rs(P(q['img']),q['scale']);w=x1-x0;st=Image.new('RGBA',(w,540))
        if k=='ground':
            ImageDraw.Draw(st).rectangle((0,y,w,540),fill=q['fill'])
            for x in range(0,w,i.width):st.alpha_composite(i.crop((0,0,min(i.width,w-x),min(i.height,540-y+q['up']))),(x,y-q['up']))
        else:
            cp=round(q['cap']*q['scale']);m=i.crop((cp,0,i.width-cp,i.height));st.alpha_composite(i.crop((0,0,cp,i.height)),(0,y));st.alpha_composite(i.crop((i.width-cp,0,i.width,i.height)),(w-cp,y))
            for x in range(cp,w-cp,m.width):st.alpha_composite(m.crop((0,0,min(m.width,w-cp-x),m.height)),(x,y))
        im.alpha_composite(st,(x0,0))
    def man(k,an,j,x,y,f=1):
        F=J['fighters'][k];L=F['anims'].get(an) or F['anims']['idle'];a_,b_,w,h,ax,ay=L['f'][j%len(L['f'])];z=F['scale'];i=rs(S.crop((a_,b_,a_+w,b_+h)),z)
        if f<0:i=i.transpose(Image.FLIP_LEFT_RIGHT);ax=w-ax
        X,Y=int(x-ax*z),int(y-ay*z);im.alpha_composite(i.crop((max(0,-X),max(0,-Y),i.width,i.height)),(max(0,X),max(0,Y)))
    A=[('player','attack:kick',1,130,440,1),('boxer','hurt',0,205,440,-1),('kicker','strike',0,330,440,-1),('wrestler','warn',1,620,440,-1),('knifer','idle',0,710,440,-1),('bomber','idle',0,790,440,-1),('tuan','idle',0,890,440,-1)]
    if n:A=[('player','dash',0,150,410,1),('chain','idle',0,260,440,-1),('shield','idle',0,350,440,-1),('twinc','run',0,610,440,-1),('twink','idle',0,700,440,-1),('conductor','idle',0,850,440,-1)]
    if UP:A=[('player','attack:kick',1,130,440,1),('monk','strike',0,230,440,-1),('mimic','idle',0,330,440,-1),('elite','idle',0,650,440,-1),('master','idle',0,760,440,-1),('collector','idle',0,880,440,-1)]
    for q in A:
        if q[0] in J['fighters']:man(*q)
    out.paste(im.convert('RGB').resize((800,450),Image.LANCZOS),(n%2*804,n//2*454))
out.save(O)
