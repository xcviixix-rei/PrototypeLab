"""Contact sheet of one theme's packed fighters: python -I preview.py <themes dir> <theme> <out.png>"""
import site,sys;sys.path.append(site.getusersitepackages())
import json
from PIL import Image,ImageDraw
D,T,O=sys.argv[1:4];J=json.load(open(f'{D}/{T}/fighters.json'));S=Image.open(f'{D}/{T}/{J["sheet"]}').convert('RGBA')
AN=['idle','run','warn','strike','hurt','stun','air','dead','jump','fall','burn','dash','attack','attack:jab','attack:kick','attack:throw','attack:bash']
s=Image.new('RGB',(1900,len(J['fighters'])*150+60),'#6a6a7c');d=ImageDraw.Draw(s)
for r,(k,f) in enumerate(J['fighters'].items()):
    y=(r+1)*150;d.text((2,y-140),k,fill='#ff0')
    for c,n in enumerate(AN):
        if n not in f['anims']:continue
        for j,q in enumerate([f['anims'][n]['f'][0],f['anims'][n]['f'][-1]][:1 if k!='player' and c>8 else 2]):
            x,yy,w,h,ax,ay=q;z=f['scale']*.75;i=S.crop((x,yy,x+w,yy+h)).resize((max(1,int(w*z)),max(1,int(h*z))),Image.LANCZOS if J['smooth'] else 0);cx=80+c*108+j*46;s.paste(i,(int(cx-ax*z),int(y-ay*z)),i);d.line((cx-6,y,cx+6,y),fill='#0f0')
x=20
for n,(a,b,w,h,ax,ay,z) in J['props'].items():
    i=S.crop((a,b,a+w,b+h)).resize((int(w*z),int(h*z)),0);s.paste(i,(x,s.height-95),i);x+=70
s.save(O)
