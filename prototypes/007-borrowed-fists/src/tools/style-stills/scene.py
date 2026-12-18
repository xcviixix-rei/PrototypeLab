import bpy,bmesh,math,random,sys
from mathutils import Vector as V, Matrix
MODE,OUT,SCALE=sys.argv[sys.argv.index('--')+1:][:3]; SCALE=int(SCALE)
random.seed(5)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
PAL=dict(skin='#e8a272',skin2='#d48a5c',hair='#d8283c',red='#c4212f',redd='#8e1626',cream='#f3e3c0',white='#f5f1ea',black='#1c1a26',denim='#37518f',brown='#7a4a2e',green='#2f9e5b',greend='#1c5c3c',camo='#5a6b3a',violet='#8b4fd0',violetd='#4b2a80',gold='#ffc637',steel='#a9b4c6',eye='#14111c',roof='#34406e',roofd='#202849',trim='#8fd4ee',haz='#f7c331',b1='#8b2346',b2='#53245c',b3='#34204f',win='#ffb45e',win2='#ff5a6a',sign='#31c5df',signr='#f04050',moon='#ffe9b8',spark='#fff3a0',tank='#8a4636',sky='#23103f')
OV={'clay':dict(b1='#b05068',b2='#7d4a86',b3='#564a86',sky='#3a2a66',roof='#4d62a0',roofd='#34457a'),'low':dict(b1='#e0707a',b2='#7a5fa8',b3='#5d4a94',sky='#ffb07c',win='#ffe9a0',win2='#ffd0c0',roof='#5870b4',roofd='#3d5090',tank='#c06a48'),'toy':dict(b1='#a83a5c',b2='#6e3a80',b3='#46387a',sky='#2c1a56',roof='#5064a8',roofd='#34457e')}.get(MODE,{})
PAL.update(OV)
def lin(h):
    h=h.lstrip('#');c=[int(h[i:i+2],16)/255 for i in(0,2,4)];return [((x+.055)/1.055)**2.4 if x>.04045 else x/12.92 for x in c]+[1]
M={}
EMIT={'win','win2','sign','signr','moon','spark'}
idn=[0]
def mat(name,uid=None):
    key=f'{name}{uid}' if MODE=='id' else f'{name}|{uid}' if MODE=='group' else name
    if key in M:return M[key]
    m=bpy.data.materials.new(key);m.use_nodes=True;n=m.node_tree.nodes;l=m.node_tree.links;n.clear();o=n.new('ShaderNodeOutputMaterial');col=lin(PAL[name])
    def emis(c=None,s=1):
        e=n.new('ShaderNodeEmission');e.inputs[1].default_value=s
        if c:e.inputs[0].default_value=c
        l.new(e.outputs[0],o.inputs[0]);return e
    if MODE=='albedo':emis(col)
    elif MODE=='id':
        r=random.Random(key);emis([r.random(),r.random(),r.random(),1])
    elif MODE=='group':
        g={'h':(1,0,0,1),'x':(0,1,0,1),'g':(0,0,1,1),'k':(1,1,0,1),'f':(1,1,1,1),'r':(0,1,1,1)}.get(uid[0] if uid else '',(0,0,0,1));emis(g)
    elif MODE=='normal':
        g=n.new('ShaderNodeNewGeometry');a=n.new('ShaderNodeVectorMath');a.operation='MULTIPLY_ADD';a.inputs[1].default_value=(.5,.5,.5);a.inputs[2].default_value=(.5,.5,.5);l.new(g.outputs['Normal'],a.inputs[0]);e=emis();l.new(a.outputs[0],e.inputs[0])
    elif MODE=='depth':
        g=n.new('ShaderNodeCameraData');a=n.new('ShaderNodeMath');a.operation='DIVIDE';a.inputs[1].default_value=60;l.new(g.outputs['View Z Depth'],a.inputs[0]);e=emis();l.new(a.outputs[0],e.inputs[0])
    elif MODE=='light':
        b=n.new('ShaderNodeBsdfDiffuse');b.inputs[0].default_value=(.8,.8,.8,1);l.new(b.outputs[0],o.inputs[0])
    else:
        b=n.new('ShaderNodeBsdfPrincipled');b.inputs['Base Color'].default_value=col;l.new(b.outputs[0],o.inputs[0])
        b.inputs['Roughness'].default_value={'clay':.75,'toy':.22,'low':.85}.get(MODE,.8)
        if MODE=='toy' and 'Coat Weight' in b.inputs:b.inputs['Coat Weight'].default_value=.6
        if name in EMIT:b.inputs['Emission Color'].default_value=col;b.inputs['Emission Strength'].default_value={'win':1.6,'win2':1.4,'sign':1.6,'signr':2,'moon':2.2,'spark':3.5}[name]*(.55 if MODE=='clay' else 1)
        if MODE=='clay':
            tc=n.new('ShaderNodeTexCoord');t=n.new('ShaderNodeTexNoise');t.inputs['Scale'].default_value=9;t.inputs['Detail'].default_value=3;t2=n.new('ShaderNodeTexWave');t2.inputs['Scale'].default_value=14;t2.inputs['Distortion'].default_value=9;l.new(tc.outputs['Object'],t.inputs[0]);l.new(tc.outputs['Object'],t2.inputs[0])
            mx=n.new('ShaderNodeMath');mx.operation='MULTIPLY_ADD';mx.inputs[1].default_value=.12;l.new(t2.outputs['Fac'] if 'Fac' in t2.outputs else t2.outputs[1],mx.inputs[0]);l.new(t.outputs[0],mx.inputs[2])
            bp=n.new('ShaderNodeBump');bp.inputs['Strength'].default_value=.45;bp.inputs['Distance'].default_value=.05;l.new(mx.outputs[0],bp.inputs['Height']);l.new(bp.outputs[0],b.inputs['Normal'])
    M[key]=m;return m
SEG={'low':7,'retro':6}.get(MODE,20)
FLAT=MODE in('low','retro')
def finish(bm,c,uid,smooth=True,bev=0):
    me=bpy.data.meshes.new('m');bm.to_mesh(me);bm.free();ob=bpy.data.objects.new('o',me);sc.collection.objects.link(ob);idn[0]+=1
    me.materials.append(mat(c,f'{uid}{idn[0]}' if MODE=='id' else uid))
    if smooth and not FLAT:
        for p in me.polygons:p.use_smooth=True
    if bev and MODE in('clay','toy','low'):
        b=ob.modifiers.new('b','BEVEL');b.width=bev*(2 if MODE=='clay' else 1);b.segments=1 if MODE=='low' else 3
    if MODE=='clay' and smooth:
        t=bpy.data.textures.get('cl') or bpy.data.textures.new('cl','CLOUDS');t.noise_scale=.22
        d=ob.modifiers.new('d','DISPLACE');d.texture=t;d.texture_coords='GLOBAL';d.strength=.035;d.mid_level=.5
    return ob
def ball(bm,p,r,s=(1,1,1),rot=None):
    m=Matrix.Translation(V(p))@(rot or Matrix())@Matrix.Diagonal((*[r*k for k in s],1))
    return bmesh.ops.create_uvsphere(bm,u_segments=SEG,v_segments=max(4,SEG//2+1),radius=1,matrix=m)['verts']
def hull(pts,c,uid):
    bm=bmesh.new()
    for p,r,*s in pts:ball(bm,p,r,*(s or [(1,1,1)]))
    h=bmesh.ops.convex_hull(bm,input=bm.verts)
    bmesh.ops.delete(bm,geom=[v for v in {*h['geom_interior'],*h['geom_unused']} if isinstance(v,bmesh.types.BMVert)],context='VERTS');bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
    ob=finish(bm,c,uid)
    if not FLAT:
        m=ob.modifiers.new('r','REMESH');m.mode='VOXEL';m.voxel_size=max(.012,min(p[1] for p in pts)*.2);m.use_smooth_shade=True
        q=ob.modifiers.new('s','SMOOTH');q.factor=.5;q.iterations=4
        if MODE=='clay':ob.modifiers.move(ob.modifiers.find('d'),2)
    return ob
def sph(p,r,c,uid,s=(1,1,1),rot=None):
    bm=bmesh.new();ball(bm,p,r,s,rot);return finish(bm,c,uid)
def cone(p0,p1,r0,r1,c,uid,seg=None):
    a,b=V(p0),V(p1);d=b-a;bm=bmesh.new();bmesh.ops.create_cone(bm,cap_ends=True,segments=seg or max(6,SEG),radius1=r0,radius2=r1,depth=d.length,matrix=Matrix.Translation((a+b)/2)@d.to_track_quat('Z','Y').to_matrix().to_4x4());return finish(bm,c,uid)
def box(x0,x1,y0,y1,z0,z1,c,uid='',bev=.03):
    bm=bmesh.new();bmesh.ops.create_cube(bm,size=1,matrix=Matrix.Translation(((x0+x1)/2,(y0+y1)/2,(z0+z1)/2))@Matrix.Diagonal((x1-x0,y1-y0,z1-z0,1)));return finish(bm,c,uid,False,bev)
def ring(p,r,t,c,uid,ax=(0,0,1),s=(1,1,1)):
    bm=bmesh.new();n=24 if not FLAT else 8;k=8 if not FLAT else 4;vs=[]
    R=V(ax).to_track_quat('Z','Y').to_matrix().to_4x4()
    for i in range(n):
        a=i/n*math.tau;row=[]
        for j in range(k):
            b=j/k*math.tau;q=V(((r+t*math.cos(b))*math.cos(a)*s[0],(r+t*math.cos(b))*math.sin(a)*s[1],t*math.sin(b)*s[2]));row.append(bm.verts.new(V(p)+(R@q)))
        vs.append(row)
    for i in range(n):
        for j in range(k):bm.faces.new((vs[i][j],vs[(i+1)%n][j],vs[(i+1)%n][(j+1)%k],vs[i][(j+1)%k]))
    return finish(bm,c,uid)
# ---------------------------------------------------------------- fighters
def fighter(o,pose,u,look,f=1,k=1):
    """pose: points relative to the hips, x forward. look: colours and kit."""
    P=lambda q:(o[0]+q[0]*f*k,o[1]+q[1]*k,o[2]+q[2]*k)
    g=look;w=g.get('w',1)
    ch,hd=V(pose['ch']),V(pose['hd'])
    # legs
    for s in'nf':
        h,kn,ft=pose['hip'+s],pose['kn'+s],pose['ft'+s]
        hull([(P(h),.135*w*k),(P(kn),.1*w*k)],g['leg'],u);hull([(P(kn),.1*w*k),(P(V(kn).lerp(V(ft),.72)),.082*w*k)],g.get('shin',g['leg']),u)
        d=(V(ft)-V(kn)).normalized();t=V(pose.get('toe'+s,(1,0,0))).normalized()
        hull([(P(V(kn).lerp(V(ft),.55)),.1*w*k),(P(ft),.1*w*k)],g['boot'],u);hull([(P(ft),.1*w*k),(P(V(ft)+t*.2),.075*w*k)],g['boot'],u)
    # torso
    hull([(P((0,-.07,0)),.16*w*k),(P((0,.07,0)),.16*w*k),(P(ch*.5),.15*w*k)],g['leg'],u)
    up=ch.normalized()
    hull([(P(ch*.3),.155*w*k),(P(ch+V((0,-.11*w,0))),.16*w*k),(P(ch+V((0,.11*w,0))),.16*w*k)],g['top'],u)
    ring(P(ch*.2),.17*w*k,.035*k,g.get('belt','black'),u,ax=(up.x*f,0,up.z))
    if g.get('stripe'):hull([(P(ch*.45+V((.13*w,-.02,0))),.06*k),(P(ch*1.05+V((.13*w,-.02,0))),.07*k)],g['stripe'],u)
    # arms
    for s in'nf':
        a,e,h=pose['sh'+s],pose['el'+s],pose['ha'+s]
        sph(P(a),.115*w*k,g.get('sleeve',g['skin']),u);hull([(P(a),.09*w*k),(P(e),.072*w*k)],g.get('sleeve',g['skin']),u);hull([(P(e),.073*w*k),(P(h),.066*w*k)],g.get('fore',g['skin']),u)
        sph(P(h),.115*w*k,g['glove'],u);q=V(e).lerp(V(h),.72);ring(P(q),.072*w*k,.022*k,g.get('wrap','white'),u,ax=((V(h)-V(e)).x*f,(V(h)-V(e)).y,(V(h)-V(e)).z))
    # head
    hull([(P(ch*1.1),.08*k),(P(ch.lerp(hd,.6)),.075*k)],g['skin'],u)
    sph(P(hd),.235*k,g['skin'],u,(.95,.92,1.04));hull([(P(hd+V((.06,-.05,-.12))),.12*k),(P(hd+V((.06,.05,-.12))),.12*k)],g['skin'],u)
    q=V(pose.get('face',(1,-.55,0))).normalized();side=V((-q.y,q.x,0)).normalized()
    for sgn in(-1,1):
        e=hd+q*.212+side*.085*sgn+V((0,0,.015));sph(P(e),.05*k,'white',u,(.8,.8,1.1));sph(P(e+q*.028),.03*k,'eye',u,(.8,.8,1.2))
        b0=e+V((0,0,.075))+q*.03+side*.055*sgn;b1=e+V((0,0,.04))+q*.035-side*.045*sgn;hull([(P(b0),.018*k),(P(b1),.02*k)],g['hair'],u)
    sph(P(hd+q*.238+V((0,0,-.04))),.033*k,g.get('nose',g['skin']),u);m=hd+q*.2+V((0,0,-.135));hull([(P(m-side*.05),.016*k),(P(m+side*.05),.016*k)],'eye',u)
    for sgn in(-1,1):sph(P(hd+side*.222*sgn-q*.02),.05*k,g['skin'],u)
    return P
LX=dict
def stand(**o):
    d=dict(ch=(.06,0,.44),hd=(.14,0,.84),hipn=(.03,-.11,-.02),hipf=(-.03,.11,-.02),knn=(.3,-.15,-.36),knf=(-.22,.14,-.38),ftn=(.28,-.17,-.8),ftf=(-.42,.16,-.8),shn=(.02,-.25,.52),shf=(.08,.25,.52),eln=(.2,-.36,.26),elf=(.36,.26,.36),han=(.46,-.26,.46),haf=(.58,.14,.58));d.update(o);return d
G=0 # roof level
# hero: flying kick
kick=dict(ch=(-.2,0,.42),hd=(-.2,0,.83),hipn=(.06,-.1,0),hipf=(0,.1,-.02),knn=(.5,-.12,.12),ftn=(.96,-.1,.24),toen=(.35,0,1),knf=(.3,.12,-.3),ftf=(-.14,.12,-.42),toef=(-.7,0,-.5),shn=(-.28,-.24,.5),shf=(-.14,.24,.5),eln=(-.62,-.32,.38),han=(-.78,-.36,.08),elf=(.12,.3,.42),haf=(.26,.2,.68),face=(1,-.5,-.02))
Ho=(-.62,0,1.72)
P=fighter(Ho,kick,'h',LX(skin='skin',hair='hair',leg='red',shin='skin',boot='redd',top='red',belt='gold',glove='redd',stripe=None),k=1.18)
hd=V(kick['hd'])
hull([(P(hd+V((-.07,0,.09))),.27),(P(hd+V((-.02,0,.16))),.25)],'hair','h')
for i,(dx,dy,dz) in enumerate([(.2,-.12,.2),(.22,.06,.22),(.12,-.2,.14)]):cone(P(hd+V((.03,dy,.2))),P(hd+V((dx,dy*1.1,dz-.1))),.09,.015,'hair','h')
tail=[(-.2,.0,.2),(-.42,-.02,.27),(-.68,-.03,.22),(-.94,-.02,.29),(-1.2,0,.2)]
ring(P(hd+V((-.24,0,.21))),.085,.035,'gold','h',ax=(-1,0,.3))
for a,b,r0,r1 in zip(tail,tail[1:],(.1,.15,.14,.09),(.15,.14,.09,.02)):hull([(P(hd+V(a)),r0*1.1),(P(hd+V(b)),r1*1.1)],'hair','h')
for i,z in enumerate((0,-.13)):
    pts=[(-.12,.02,.02),(-.4,.02,.08+z),(-.66,.02,-.02+z)]
    for a,b in zip(pts,pts[1:]):hull([(P(a),.045),(P(b),.03)],'gold','h')
# boxer: launched
fly=dict(ch=(-.3,0,.36),hd=(-.52,0,.68),hipn=(.02,-.11,0),hipf=(.02,.11,0),knn=(.4,-.16,-.16),ftn=(.5,-.2,-.6),knf=(.46,.16,.02),ftf=(.82,.18,-.3),toen=(.5,0,.5),toef=(.3,0,1),shn=(-.26,-.26,.42),shf=(-.3,.26,.42),eln=(-.22,-.48,.12),han=(.02,-.56,-.12),elf=(-.2,.42,.86),haf=(.06,.42,1.12),face=(.8,-.75,.45))
Bo=(1.28,0,1.5)
P=fighter(Bo,fly,'x',LX(skin='skin2',hair='hair',leg='denim',boot='black',top='black',belt='brown',glove='red',stripe='white',w=1.12),f=-1,k=1.18)
hd=V(fly['hd'])
for i in range(6):
    a=math.radians(25+i*27);u=V((math.cos(a),0,math.sin(a)));base=hd+u*.17;cone(P(base),P(hd+u*.46+V((-.05,0,0))),.1,.012,'signr' if MODE not in('clay','toy','low') else 'red','x')
ring(P(hd+V((0,0,.06))),.235,.03,'white','x',ax=(.15,0,1))
# chain thug, left
t=stand(elf=(.34,.3,.72),haf=(.2,.28,1.06),eln=(.3,-.38,.3),han=(.55,-.3,.36))
P=fighter((-3.75,.35,.98),t,'g',LX(skin='skin2',hair='brown',leg='camo',boot='black',top='greend',sleeve='green',belt='steel',glove='black',w=1.1),k=1.14)
hd=V(t['hd']);hull([(P(hd+V((0,0,.09))),.275,(1,1,.8)),(P(hd+V((0,0,.17))),.23)],'green','g');ring(P(hd+V((.03,0,.06))),.275,.035,'greend','g')
c0=V(t['haf']);n=17
for i in range(n):
    a=i/(n-1);q=c0+V((-.05-a*.2+math.sin(a*3.6)*.75,-.05,.1+(1-math.cos(a*3.1))*.42));ring(P(q),.052,.019,'steel','g',ax=((0,1,0) if i%2 else (0,.3,1)),s=(1.35,.85,1))
sph(P(c0+V((-.05-.2+math.sin(3.6)*.75,-.05,.1+(1-math.cos(3.1))*.42))),.11,'steel','g')
# knifer, right
t=stand(eln=(-.1,-.4,.62),han=(-.22,-.36,.95),elf=(.4,.28,.5),haf=(.68,.16,.5))
P=fighter((3.75,.3,.98),t,'k',LX(skin='skin',hair='violet',leg='black',boot='violetd',top='violet',sleeve='violetd',belt='gold',glove='violetd',w=.96),f=-1,k=1.14)
hd=V(t['hd']);hull([(P(hd+V((-.05,0,.08))),.265),(P(hd+V((-.02,0,.15))),.24)],'violetd','k')
hull([(P(hd+V((.14,-.04,-.1))),.15),(P(hd+V((.14,.04,-.13))),.14)],'violetd','k')
for a,b in[((-.22,0,.16),(-.45,.02,-.02)),((-.45,.02,-.02),(-.52,.02,-.4))]:hull([(P(hd+V(a)),.1),(P(hd+V(b)),.06)],'violetd','k')
for s in(-1,1):hull([(P((-.05,.1*s,.02)),.17),(P((-.3,.17*s,-.48)),.1)],'violet','k')
h=V(t['han']);cone(P(h+V((0,-.02,.08))),P(h+V((-.02,-.02,.5))),.05,.005,'steel','k',4);cone(P(h+V((0,-.02,-.12))),P(h+V((0,-.02,.1))),.035,.035,'brown','k')
# hit spark
hp=V((.82,-.42,2.02))
if MODE!='light':
    for i in range(11):
        a=i/11*math.tau+.2;r=.62 if i%2 else .36;cone(hp+V((math.cos(a)*.08,0,math.sin(a)*.08)),hp+V((math.cos(a)*r,-.05,math.sin(a)*r)),.075,.004,'spark' if i%2 else 'gold','f',6)
    sph(hp,.15,'spark','f')
# ---------------------------------------------------------------- rooftops
def roof(x0,x1):
    box(x0,x1,-1.3,2.2,-5,-.16,'roofd','r');box(x0-.08,x1+.08,-1.42,2.3,-.18,0,'roof','r');box(x0-.1,x1+.1,-1.5,-1.4,-.16,.07,'trim','r',.015)
    for i in range(int((x1-x0)/.82)):
        for j in range(4):
            c=random.choice(['win','black','black','sign','black']);x=x0+.35+i*.82;box(x,x+.38,-1.34,-1.27,-1.0-j*.85,-.55-j*.85,c,'r',.01)
def hazard(x0,n=4):
    for i in range(n):box(x0+i*.2,x0+i*.2+.2,-1.52,-1.41,-.2,.0,'haz' if i%2==0 else 'black','r',.005)
roof(-8,-.35+.0);roof(1.75,8);hazard(-1.2);hazard(1.7)
# roof props
box(-6.6,-5.2,.9,1.9,0,1.0,'steel','',.05);ring((-5.9,.88,.5),.3,.05,'black','',ax=(0,1,0))
cone((6.0,1.6,.0),(6.0,1.6,.45),.07,.07,'brown','');cone((5.3,1.6,.0),(5.3,1.6,.45),.07,.07,'brown','');cone((5.65,1.6,.4),(5.65,1.6,1.9),.72,.72,'tank','');cone((5.65,1.6,1.9),(5.65,1.6,2.4),.8,.05,'redd','')
for z in(.7,1.2,1.7):ring((5.65,1.6,z),.73,.03,'black','')
# billboards
box(-3.9,-1.5,3.6,3.75,2.1,3.7,'black','',.04);box(-3.78,-1.62,3.52,3.62,2.22,3.58,'sign','',.02)
box(-3.5,-3.3,3.45,3.55,2.45,3.35,'signr','',.01);box(-2.1,-1.9,3.45,3.55,2.45,3.35,'signr','',.01)
for x0,x1 in((-3.5,-2.95),(-2.45,-1.9)):
    for z in(2.45,3.2):box(x0,x1,3.45,3.55,z,z+.15,'signr','',.01)
for x in(-3.5,-1.9):cone((x,3.9,-3),(x,3.9,2.2),.07,.07,'black','')
box(2.75,3.35,3.6,3.8,1.9,4.0,'black','',.04);
for i in range(4):box(2.87,3.23,3.5,3.62,2.02+i*.48,2.38+i*.48,'signr' if i%2 else 'haz','',.02)
# skyline
def tower(x,w,y,h,c,wp):
    box(x,x+w,y,y+2,-9,h,c,'',.04)
    if random.random()<.5:box(x+w*.3,x+w*.55,y+.3,y+1,h,h+.5,c,'',.02)
    if random.random()<.3:cone((x+w*.7,y+.5,h),(x+w*.7,y+.5,h+1.3),.04,.02,c,'')
    bm=bmesh.new();bm2=bmesh.new();s=.26 if y<14 else .34
    zi=h-.5
    while zi>-4.5:
        xi=x+.25
        while xi<x+w-.35:
            if random.random()<wp:bmesh.ops.create_cube(random.choice([bm,bm,bm2]),size=1,matrix=Matrix.Translation((xi+s*.4,y-.02,zi))@Matrix.Diagonal((s*.7,.05,s*.85,1)))
            xi+=s*1.9
        zi-=s*2.2
    finish(bm,'win','',False);finish(bm2,'win2','',False)
x=-17
while x<17:
    w=random.uniform(1.6,3);tower(x,w,11,random.uniform(1.2,3.9),'b2',.36);x+=w+random.uniform(0,.5)
x=-26
while x<26:
    w=random.uniform(2,3.6);tower(x,w,19,random.uniform(4.2,8.2),'b1',.3);x+=w+random.uniform(0,.2)
sph((-7.6,34,9.3),1.8,'moon','')
# ---------------------------------------------------------------- camera, light
cam=bpy.data.cameras.new('c');co=bpy.data.objects.new('c',cam);sc.collection.objects.link(co);sc.camera=co;co.location=(0.0,-13.2,2.35);co.rotation_euler=(math.radians(88.3),0,0);cam.lens=51;cam.shift_y=-.03
if MODE in('clay','toy'):cam.dof.use_dof=True;cam.dof.focus_distance=13.2;cam.dof.aperture_fstop=.35
W=bpy.data.worlds.new('w');sc.world=W;W.use_nodes=True;bg=W.node_tree.nodes['Background'] if 'Background' in W.node_tree.nodes else W.node_tree.nodes.new('ShaderNodeBackground');flatbg={'albedo':lin(PAL['sky']),'id':(0,0,0,1),'group':(0,0,0,1),'normal':(0,0,0,1),'depth':(1,1,1,1),'light':(.5,.5,.5,1)}
bg.inputs[0].default_value=flatbg.get(MODE,lin(PAL['sky']));bg.inputs[1].default_value=1.0 if MODE in flatbg else 1.1
def sun(rot,e,c,ang=.1):
    L=bpy.data.lights.new('s','SUN');L.energy=e;L.color=c;L.angle=ang;o=bpy.data.objects.new('s',L);o.rotation_euler=[math.radians(a) for a in rot];sc.collection.objects.link(o)
def area(p,t,size,e,c):
    L=bpy.data.lights.new('a','AREA');L.energy=e;L.color=c;L.size=size;o=bpy.data.objects.new('a',L);o.location=p;o.rotation_euler=(V(t)-V(p)).to_track_quat('-Z','Y').to_euler();sc.collection.objects.link(o)
if MODE=='light':sun((38,-34,0),3.2,(1,1,1),.01)
else:
    sun((46,-30,0),2.6 if MODE!='low' else 3.2,(1,.9,.8),.08);area((-7,-5,4),(0,0,1),3,420,(.35,.75,1));area((7,2.5,5),(0,0,1),3,700,(1,.35,.5));area((0,-9,6),(0,0,1),5,260,(1,.9,.8))
r=sc.render;r.resolution_x=1600*SCALE//100;r.resolution_y=900*SCALE//100;r.filepath=OUT;r.image_settings.file_format='PNG'
sc.view_settings.view_transform='Standard' if MODE in flatbg or MODE in('low','toy','clay') else 'AgX'
if MODE in('clay','toy','low'):
    r.engine='CYCLES';sc.cycles.samples=72;sc.cycles.use_denoising=True
    try:
        p=bpy.context.preferences.addons['cycles'].preferences
        for t in('OPTIX','CUDA','HIP','ONEAPI'):
            try:p.compute_device_type=t;p.get_devices();[setattr(d,'use',True) for d in p.devices];sc.cycles.device='GPU';break
            except Exception:pass
    except Exception as e:print(e)
else:
    r.engine='BLENDER_EEVEE'
    try:sc.eevee.taa_render_samples=1 if MODE in('id','group','normal','depth','albedo') else 16
    except Exception as e:print(e)
    if MODE in('id','group','normal','depth','albedo'):r.filter_size=.01
    sc.render.dither_intensity=0
bpy.ops.render.render(write_still=True)
