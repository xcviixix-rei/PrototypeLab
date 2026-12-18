import sys,re
KIND,OUTF,SC=sys.argv[sys.argv.index('--')+1:][:3]
src=open('../st/scene.py',encoding='utf8').read()
i=src.index('# ---------------------------------------------------------------- fighters');j=src.index('# hit spark');k=src.index('# ---------------------------------------------------------------- rooftops');c=src.index('# ---------------------------------------------------------------- camera, light')
head,spark,env,camr=src[:i],src[j:k],src[k:c],src[c:]
head=head.replace("sys.argv[sys.argv.index('--')+1:][:3]","('low',OUTF,SC)")
city="'low':dict(b1='#f6c9a0',b2='#ef9a78',b3='#d77a66',sky='#7fd0f0',roof='#cfd6dc',roofd='#8fa0b4',trim='#ffffff',win='#eaf8ff',win2='#bfe6f7',moon='#fff6cf',sign='#ffd23f',signr='#e8433f',tank='#4fa39a',redd='#2f7f78',black='#3a3f52',steel='#b9c4cc'),"
cast="'low':dict(b1='#8fb0d8',b2='#6f8fc4',b3='#5674ae',sky='#ffc98f',roof='#b9ad9c',roofd='#8d8274',trim='#d8ccb8',win='#ffe08a',win2='#ffc46a',moon='#fff0c4',signr='#d8404a',redd='#b03040',tank='#8a5a3a',brown='#7a5234',black='#4a3a3a',steel='#b8c0cc'),"
head=re.sub(r"'low':dict\(.*?\),(?='toy')",city if KIND=='city' else cast,head,flags=re.S)
exec(head)
def clean(a):a.animation_data_clear()
def char(f,act,frac,pos,face,h,tint=None,yaw=68,lean=0,hide=()):
    old=set(bpy.data.objects);oa=set(bpy.data.actions);bpy.ops.import_scene.gltf(filepath=f);new=[o for o in bpy.data.objects if o not in old];acts=[a for a in bpy.data.actions if a not in oa]
    arm=next(o for o in new if o.type=='ARMATURE');A=next(a for a in acts if re.sub(r'\.\d+$','',a.name).split('|')[-1]==act)
    if not arm.animation_data:arm.animation_data_create()
    for t in list(arm.animation_data.nla_tracks):arm.animation_data.nla_tracks.remove(t)
    arm.animation_data.action=A
    try:arm.animation_data.action_slot=A.slots[0]
    except Exception as e:print(e)
    f0,f1=A.frame_range;
    if frac=='kick':
        best=(-1,0)
        for q in range(int(f0),int(f1)+1):
            sc.frame_set(q);bpy.context.view_layer.update();v=max(-(arm.matrix_world@b.head).y for b in arm.pose.bones if re.search('foot|toe',b.name,re.I));best=max(best,(v,q))
        sc.frame_set(best[1]);print('MAT kick',best,f0,f1)
    else:sc.frame_set(int(f0+(f1-f0)*frac))
    bpy.context.view_layer.update()
    ps={b.name:b.matrix_basis.copy() for b in arm.pose.bones};clean(arm)
    for b in arm.pose.bones:b.matrix_basis=ps[b.name]
    for o in new:
        if o.type=='MESH':
            if any(w in o.name for w in hide) or o.name.startswith('Icosphere'):o.hide_render=True
            for s in o.material_slots:
                if s.material:
                    for n in s.material.node_tree.nodes:
                        if n.type=='BSDF_PRINCIPLED':
                            for l in list(n.inputs['Metallic'].links):s.material.node_tree.links.remove(l)
                            n.inputs['Metallic'].default_value=0;n.inputs['Roughness'].default_value=.8
                if s.material and s.material.name not in seen:
                    seen.add(s.material.name);m=s.material
                    print('MAT',f[-14:],o.name,m.name)
    root=bpy.data.objects.new('r',None);sc.collection.objects.link(root)
    for o in new:
        if o.parent is None:o.parent=root
    root.rotation_euler=(0,math.radians(lean)*face,math.radians(yaw*face));root.location=pos;root.scale=(h,)*3
    if tint:
        for o in new:
            if o.type!='MESH':continue
            for s in o.material_slots:
                base=re.sub(r'\.\d+$','',s.material.name)
                if base in tint:
                    m=s.material.copy();s.material=m;n=next(x for x in m.node_tree.nodes if x.type=='BSDF_PRINCIPLED');
                    for l in list(n.inputs['Base Color'].links):m.node_tree.links.remove(l)
                    n.inputs['Base Color'].default_value=lin(PAL[tint[base]])
    return root
seen=set();D='dl/pp/';K='dl/kk/'
if KIND=='city':
    s=1.42;SK={'Skin':'x1'};
    for q,v in dict(x1='#eeb088',x2='#d99a72',x3='#b9774f',x4='#f2bd98',rd='#d8283c',hr='#b3262e').items():PAL[q]=v
    char(D+'nIItLV9nxS.glb','Kick_Right','kick',(-.55,0,.95),1,s,yaw=80,tint={'Skin':'x1','LimeGreen':'rd','Red':'hr'})
    char(D+'djXoqejw6w.glb','HitRecieve_2',.5,(1.45,0,1.0),-1,s,lean=-34,tint={'Skin':'x4'})
    char(D+'E8079Ahx7k.glb','Idle_Sword',.3,(-3.75,.3,0),1,s,tint={'Skin':'x3'});char(D+'Btfn3G5Xv4.glb','Punch_Right',.2,(3.7,.3,0),-1,s,tint={'Skin':'x2'})
    char(D+'sOUciDsoVV.glb','Idle_Neutral',.4,(-5.5,1.3,0),1,s);
    exec(spark.replace('hp=V((.82,-.42,2.02))','hp=V((.75,-.6,2.15))'));exec(env)
else:
    H=('Sword','Axe','Shield','Knife','Crossbow','Throwable','Mug','Spellbook','Wand','Staff','Offhand')
    s=1.0
    char(K+'Rogue.glb','Unarmed_Melee_Attack_Kick','kick',(-.42,0,1.05),1,s,yaw=78,hide=H)
    char(K+'Barbarian.glb','Hit_B',.45,(1.3,0,1.1),-1,s,lean=-30,hide=H)
    char(K+'Knight.glb','Blocking',.5,(-3.75,.3,0),1,s,hide=('2H','1H_Sword_Offhand','Badge','Round','Rectangle'));char(K+'Rogue_Hooded.glb','1H_Melee_Attack_Stab',.3,(3.7,.3,0),-1,s,hide=('Crossbow','Throwable','Offhand'))
    exec(spark.replace('hp=V((.82,-.42,2.02))','hp=V((.45,-.8,1.75))'))
    random.seed(8)
    def wall(x0,x1):
        box(x0,x1,-1.3,2.2,-5,-.16,'roofd','r');box(x0-.06,x1+.06,-1.42,2.3,-.2,0,'roof','r')
        for r in range(6):
            x=x0+(r%2)*.45
            while x<x1-.3:
                w=.86;box(x+.03,min(x+w-.03,x1),-1.4,-1.28,-.75-r*.46,-.34-r*.46,random.choice(['roof','roofd','trim']),'r',.05);x+=.9
        x=x0+.1
        while x<x1-.4:box(x,x+.5,1.9,2.3,0,.62,'roof','r',.05);x+=.95
    wall(-8,-.5);wall(1.85,8)
    for x in(-5.9,5.6):
        cone((x,2.6,-1),(x,2.6,3.0),.95,.9,'trim','t',12);cone((x,2.6,3.0),(x,2.6,4.6),1.3,.02,'signr','t',12);box(x-.16,x+.16,1.6,1.8,1.5,2.1,'black','t',.05)
    for x in(-2.4,3.0):
        cone((x,2.4,0),(x,2.4,3.4),.06,.05,'brown','t',8);box(x-.02,x+1.1,2.38,2.42,2.2,3.25,'signr','t',.01);box(x+.35,x+.72,2.3,2.39,2.5,2.95,'haz','t',.01)
    for x,y,w,h,q in((-9,12,2,3.2,'b3'),(-4.5,14,1.6,5,'b2'),(-2.2,14,3.8,2.4,'b2'),(2.4,14,1.6,4.6,'b2'),(6.5,12,2.2,3.5,'b3'),(-13,20,3,6,'b1'),(0,22,2.2,8,'b1'),(4,22,5,4,'b1'),(10,20,2.6,6.5,'b1'),(-8,22,5,4.4,'b1')):
        box(x,x+w,y,y+2,-9,h,q,'',.05);
        if w<3:cone((x+w/2,y+1,h),(x+w/2,y+1,h+w*1.1),w*.75,.02,'redd' if y<16 else 'b2','',8)
        z=h-.8
        while z>-3:
            for a in(.3,.65):
                if random.random()<.6:box(x+w*a,x+w*a+.22,y-.06,y+.05,z,z+.42,'win','',.01)
            z-=1.2
    sph((-7.6,34,9.3),1.8,'moon','')
# paper-flat materials on the imported characters take the same light as the set
exec(camr.replace('(.35,.75,1)','(.92,.96,1)').replace('(1,.35,.5)','(1,.88,.78)').replace('bpy.ops.render.render(write_still=True)','sc.view_settings.exposure=-.55 if KIND=="city" else -.3;bpy.ops.render.render(write_still=True)'))
