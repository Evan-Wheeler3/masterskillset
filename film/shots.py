"""The Long Low Tide - every shot, in order. setup() builds the set, returned up(t) poses frame at time t (s)."""
from sets import *
import os
SHOTS={}
def shot(dur,fps=12,**k):
    def d(f): SHOTS[f.__name__]=dict(setup=f,dur=dur,fps=fps,**k); return f
    return d
W1=((-16,26,-.55),(.30,.06,.5)); W2=((21,36,-.3),(-.32,0,2.2)); RB=((-13,3,-1.7),(0,0,1.2))
MOON=(-.30,.80,.26)
def ext(kind='night',wrecks=True,near=(0,-14),n=60,patch=None,lamp=True,ground=True,starry=True,beam=True,rib=True):
    o={}
    if kind=='dusk': sky(DUSK,.85,.95); fog(srgb('#e2a386'),.0085,16); o['sun']=light('SUN',(0,0,0),3.6,(1,.60,.34),.03,target=(.80,.42,-.34))
    elif kind=='night':
        sky(NIGHT,1.05,.85); fog(srgb('#2f5268'),.0060,18); o['sun']=light('SUN',(0,0,0),.62,(.62,.78,1),.02,target=tuple(-c for c in MOON)); light('SUN',(0,0,0),.22,(.5,.7,1),.3,target=(.5,.8,-.6))
        if starry: stars(1000); o['moon']=moon(MOON)
    elif kind=='dark':
        sky(DARK,1.1,.9); fog(tuple(c*.5 for c in srgb('#2f5268')),.0060,18); o['sun']=light('SUN',(0,0,0),.26,(.6,.76,1),.02,target=(.5,.75,-.55))
        if starry: stars(1300,1.7)
    elif kind=='dawn': sky(DAWN,1.0,1.); fog(srgb('#ffdcb8'),.005,16); o['sun']=light('SUN',(0,0,0),3.6,(1,.74,.5),.03,target=(-.75,.5,-.42))
    if ground: terrain(patch)
    o['lh']=lighthouse(); o['L']=Lamp(beam) if lamp else None
    if n: props(near=near,n=n)
    if wrecks: o['w1']=wreck(*W1); o['w2']=wreck(*W2,12,3); 
    if wrecks and rib: ribs(*RB)
    return o
def winlit(lh,v):
    for (m,_),x in zip(lh['win'],v): setS(m,.02+9*x)
def chalk(o,p):
    if 'z' not in o: o['z']=[v.co.z for v in o.data.vertices]
    z=list(o['z']); hi=max(z); lo=min(z); o.hide_render=p<=0
    for v,q in zip(o.data.vertices,z): v.co.z=max(q,hi-p*(hi-lo))
    o.data.update()
PH=os.environ.get('PHOTO','/tmp/claude-0/s/525489289369/scratchpad/film/photo.png')
D=DECK

@shot(1,aspect=1.314)
def PHOTO():
    sky(DAWN,1.0,1.); fog(srgb('#ffdcb8'),.006,14); terrain(); lh=lighthouse(); L=Lamp(False); s=Sea(8,0,near=26)
    k=Puppet(); g=Puppet('girl',.72); b=boat(None,3.4); toy=boat(None,.34,lan=False)
    light('SUN',(0,0,0),3.6,(1,.74,.5),.03,target=(-.75,.5,-.42)); c=camera(42)
    def up(t):
        s.update(3.,-.05); L.update(t,0); k.set((9.75,-.05,JZ),-2.85,sad=.15,brow=.3,Rw=(10.13,-.12,1.02),tilt=.05,yaw=.1); g.set((10.35,-.1,JZ),-2.95,L=(-.13,.22,.22),R=(.12,.22,.22),brow=.7,tilt=-.08)
        b['root'].location=(12.2,2.6,-.12); b['root'].rotation_euler=(.03,0,-2.7); toy['root'].location=(10.40,-.34,.555); toy['root'].rotation_euler=(0,0,.35)
        cam(c,(11.6,-4.6,1.35),(10.4,0,1.28))
    return up

# ================= ACT I =================
@shot(12.5)
def A1():
    o=ext('dusk',near=(-14,-8),n=80); anchor((-15.5,-17.5,-1.95),(.45,.35,.6),1.15); c=camera(30)
    def up(t):
        o['L'].update(t,0); o['lh']['vane'].rotation_euler=(0,0,.5*wob(t,1,.5)); e=ease(t,-3,15)
        cam(c,(lerp(-26,-20,e),lerp(-5,-31,e),lerp(-.6,1.7,e)),(lerp(-9,5.5,e),lerp(6,2,e),lerp(1.7,6.5,e)))
    return up
@shot(8)
def A2():
    o=ext('dusk',near=(16,4),n=70); buoy((17.6,2.6,-1.25),(1.25,.2,.5),1.1); k=Puppet(); c=camera(34)
    def up(t):
        o['L'].update(t,0); d=min(t,4.2)*.42; x=10.4+d; mv=t<4.2
        k.set((x,0,JZ),-pi/2+.25*ease(t,4,4.8),walk=gait(d) if mv else None,yaw=.35*ease(t,5,6.2),pitch=-.05-.12*ease(t,6.3,7.4),lean=.03+.05*ease(t,6.3,7.4),bob=.004*wob(t))
        cam(c,(lerp(6.6,7.3,t/8),-2.5,1.62),(14.6,3.2,.82))
    return up
def kroom(n,winl=(.95,.55,.35),**k):
    o=room(n,PH,**k); o['winl'].data.color=winl; return o
@shot(6)
def A3():
    sky(DUSK,.35,.8); o=kroom(169); k=Puppet(); c=camera(38,3.2); T=o['tally'][168]; p=tally_pos(168); a=math.atan2(p.y,p.x); pos=(p.x-.30*math.cos(a)+.34*math.sin(a),p.y-.30*math.sin(a)-.34*math.cos(a),0)
    ck=cyl(.008,.06,mat('ck',(.03,.035,.04)),seg=8)
    def up(t):
        dr=ease(t,2.0,2.8); chalk(T,clamp(dr*1.02) if t>2.0 else 0); up_=ease(t,.5,1.8)*(1-ease(t,3.6,4.5)); inw=Vector((-math.cos(a),-math.sin(a),0))*.05
        tip=p+Vector((0,0,.05-.10*dr))+inw*1.4; rest=Vector(pos)+Vector((-.20,.0,.36)); hnd=rest.lerp(tip,up_)
        k.set(pos,face(pos,p)-.30*(1-up_)-.5*ease(t,4.4,5.6),lean=.10*up_,yaw=-.1+.15*up_-.7*ease(t,4.6,5.8),pitch=.12*up_-.12*ease(t,5,6.2),Lw=hnd,blink=blinks(t,[1.5,4.6,6.4]),bob=.003*wob(t),sad=.5*ease(t,4.4,5.4),brow=.2,elbow=(.25,-.2,-1))
        ck.location=k.hand('L',(0,0,.0)); ck.rotation_euler=(1.4,0,a-pi/2); o['key'].data.energy=30*flick(t*.7)
        cam(c,(lerp(-.95,-.85,t/7),lerp(-.55,-.30,t/7),1.0),(lerp(-1.42,-1.22,t/7),1.7,.90),focus=(pos[0],pos[1],1))
    return up
@shot(6)
def A4():
    sky(DUSK,.35,.8); o=kroom(168); k=Puppet(); c=camera(60,2.2); sp=o['shelf'].location; light('POINT',(.1,1.35,1.3),5,(1,.6,.3),.1)
    toy=o['toy']['root']
    def up(t):
        n=ease(t,1.9,2.7); toy.rotation_euler=(.10*(1-n),0,pi+.12+.30*(1-n)); r=ease(t,.6,1.8)*(1-ease(t,3.3,4.6)); tp=Vector((sp.x+.26,sp.y-.10,sp.z+.13))
        k.set((sp.x+.50,1.86,.0),.35,Rw=Vector((1.15,1.6,.7)).lerp(tp,r) if False else None,Lw=Vector((.55,1.62,.75)).lerp(tp,r),lean=.1)
        cam(c,(lerp(.02,-.08,t/6),lerp(.86,.92,t/6),.95),(lerp(sp.x+.02,sp.x-.10,ease(t,2.6,6)),sp.y,sp.z+.15),focus=(lerp(sp.x+.1,sp.x-.3,ease(t,3,4.4)),sp.y-.05,sp.z+.1))
    return up
def barrelshot(o):
    k=Puppet(); can=oilcan(); can.location=(1.40,.51,.0); st=cyl(.0085,1,emat('oilst',(1,.45,.07),1.2),seg=8); st.location=(1.415,.535,.21); dr=sph(.013,MATS['oilst'],seg=10); c=camera(42,3.2); light('POINT',(.9,-.5,1.1),9,(1,.62,.32),.1); return k,can,st,dr,c
@shot(6)
def A5():
    sky(NIGHT,.6); o=kroom(168,(.35,.5,.8)); k,can,st,dr,c=barrelshot(o)
    def up(t):
        on=.45<t<3.0; st.hide_render=not on; w=1-.55*ease(t,1.8,3.0); st.scale=(w*(1+.1*wob(t,2,6)),w,.115); o['taph'].rotation_euler=(0,0,1.5*ease(t,.1,.45)); o['gauge'].scale=(1.0,1,.44*lerp(.42,.22,ease(t,.4,3.4)))
        q=(t-3.2)/.7; f=q%1.; dr.hide_render=not(3.2<t<5.1); dr.location=(1.415,.535,.31-.19*max(0,(f-.4)/.6)**2); dr.scale=(1,1,1+.5*f)
        k.set((.98,.58,0),-pi/2+.05,crouch=.07,lean=.30,Rw=(1.33,.42,.16),Lw=(1.42,.62,.50),pitch=.10-.2*ease(t,4.2,5.2),yaw=.0-.55*ease(t,4.1,5.0),blink=blinks(t,[1.2,4.0]),sad=.3+.6*ease(t,3.6,4.6),brow=.3*ease(t,3,4))
        cam(c,(lerp(1.85,1.8,t/6),-1.35,.70),(1.27,.60,.47),focus=(1.36,.5,.5))
    return up
@shot(6.5)
def A6():
    o=ext('night',near=(4,-10),n=40,wrecks=False); setS(MATS['starm'],1.6); c=camera(30); ls=[light('POINT',p,0,(1,.55,.2),.1) for _,p in o['lh']['win']]
    def up(t):
        v=[max(0,1-abs((t-.5-i*.85)/.85))**.6*flick(t,i) if t>.5+i*.85-.85 else 0 for i in range(6)]; winlit(o['lh'],v)
        for l,x in zip(ls,v): l.data.energy=14*x
        o['L'].update(t,0); cam(c,(6.4,-12.4,lerp(1.2,2.6,t/6.5)),(1.1,0,lerp(4.4,8.6,ease(t,0,7))))
    return up
def lampcam(c,t,d,a=(.95,-2.55,1.20),b=(.80,-2.35,1.15),tg=(-.28,0,.86)):
    e=t/d; cam(c,(lerp(a[0],b[0],e),lerp(a[1],b[1],e),D+lerp(a[2],b[2],e)),(tg[0],tg[1],D+tg[2]),focus=(-.5,-.05,D+.9))
@shot(9)
def A7():
    o=ext('night',n=0,wrecks=True); L=o['L']; L.hal=0; L.az=pi+.35; L.bk=.35; k=Puppet(); c=camera(29,4); can=oilcan(); mt=cyl(.006,.09,M()['wood'],seg=6); mf=Flame(.045,name='mf'); ml=light('POINT',(0,0,0),0,(1,.5,.2),.03); st=tube([(0,0,0),(0,0,-1)],.006,emat('oilst',(1,.45,.07),1.2))
    light('AREA',(1.8,-2.2,D+1.9),16,(.45,.62,1),1.2,target=(-.4,0,D+.7))
    def up(t):
        pw=ease(t,5.0,7.2); L.update(t,.95*pw+.10*pw*wob(t,0,3)*(1-ease(t,7,8)),ang=pi/2+.0+.45*max(0,t-7.0)**1.6*.55,h=lerp(.25,1,pw),w=lerp(.5,1,pw),beam=ease(t,6.6,8.6))
        P=(-.82,-.12,D); po=ease(t,.5,1.3)*(1-ease(t,2.7,3.4)); tilt=po*.95; h1=Vector((-.52,.08,D+.62)).lerp(Vector((-.40,.02,D+1.03)),po)
        if t>3.4: h1=h1.lerp(Vector((-.70,.25,D+.45)),ease(t,3.4,3.9))
        m1=ease(t,3.5,4.4)*(1-ease(t,5.2,6.0)); h2=Vector((-.62,-.42,D+.45)).lerp(Vector((-.27,-.20,D+.93)),m1)
        bk=ease(t,5.2,6.0)
        k.set((P[0]-.10*bk,P[1],D),-pi/2+.12,Lw=h1,Rw=h2,lean=.10*max(po,m1)-.06*bk,yaw=0,pitch=.12*max(po,m1)-.18*bk,blink=blinks(t,[1.7,3.3,5.55,8.2]),brow=.2+.4*bk,sad=.25,bob=.003*wob(t))
        hp=k.hand('L'); can.location=hp+Vector((.10,0,-.08)); can.rotation_euler=(0,tilt,0); can.scale=(1.05,)*3
        tip=hp+Vector((.10,0,-.08))+Matrix.Rotation(tilt,3,'Y')@Vector((.2,0,.24)); st.location=tip; st.scale=(1,1,max(.01,tip.z-(D+.79))); st.hide_render=not(1.25<t<2.75)
        q=k.hand('R'); mt.location=q; seg_xf(mt,q,q+Vector((.07,.03,.03)),1); mt.scale=(1,1,1); on=3.9<t<5.7; mf.root.location=q+Vector((.075,.033,.03)); mf.update(t,1,1); mf.root.hide_render=not on
        for x,*_ in mf.o: x.hide_render=not on
        mt.hide_render=t<3.7 or t>6; ml.location=q+Vector((.08,.03,.07)); ml.data.energy=1.6*flick(t)*on
        lampcam(c,t,9)
    return up
@shot(8)
def A8():
    o=ext('night',near=(-8,-10),n=60); c=camera(28); winlit(o['lh'],[0,0,0,0,0,.5])
    def up(t):
        o['L'].update(t,1.,ang=-1.0+t*.42,h=1); cam(c,(lerp(-24,-22.5,t/10),lerp(-24,-23.5,t/10),lerp(.2,.7,t/10)),(1,8,6.0))
    return up
def railcam(c,t,d,a=(1.15,4.3,.92),b=(.95,3.9,.95)): e=t/d; cam(c,(lerp(a[0],b[0],e),lerp(a[1],b[1],e),D+lerp(a[2],b[2],e)),(-.05,1.9,D+.92),focus=(-.1,2.05,D+.95))
def rail(kind='night'):
    o=ext(kind,n=0,wrecks=False,ground=False); o['L'].az=-.2; o['L'].hal=0; k=Puppet(); c=camera(42,2.6); r=light('AREA',(-1.8,4.6,D+2.),9,(.45,.65,1),1.5,target=(0,2,D+.8)); return o,k,c,r
@shot(6)
def A9():
    o,k,c,r=rail(); sg=empty(); m=M()
    for i,(a,b,q) in enumerate([(0,.12,.032),(.11,.23,.026),(.22,.33,.021)]): z=cyl(q,b-a,m['brass'],(0,0,a),parent=sg,seg=20)
    def up(t):
        o['L'].update(t,1.,ang=.6+t*.42); lift=1-ease(t,3.4,4.4); e=Vector((.02,2.32,D+.86)).lerp(Vector((.12,2.42,D+.62)),1-lift)
        k.set((0,1.95,D),.0+.35*(1-lift)*0-.1+.06*wob(t,0,.4)*lift,Rw=e,Lw=e+Vector((-.12,.10,-.01)) if lift>.5 else Vector((-.2,2.33,D+.60)),pitch=.02-.20*(1-lift),yaw=.12*wob(t,0,.5)*lift,sad=.4+.6*(1-lift),brow=.1+.3*(1-lift),blink=blinks(t,[4.2,5.9]),lean=.05,elbow=(1,.1,-.6))
        seg_xf(sg,e+Vector((0,-.03,.05)),e+Vector((0+.0,.97,.03 if lift>.5 else -.35)),1); railcam(c,t,7)
    return up
@shot(6)
def A10():
    o=ext('night',near=(0,60),n=0,rib=False); c=camera(120); fog(srgb('#2f5268'),.0035,30); wreck((4,62,-.5),(.25,0,1.),10,5); wreck((-12,95,-.4),(-.2,0,-.4),11,8); 
    def up(t):
        o['L'].update(t,1.,ang=-.35+t*.20); e=ease(t,-.5,6.5); cam(c,(0,3,D+1),(lerp(-11,6,e)+.3*wob(t),70,4.6+.22*wob(t,3)),lens=60)
    return up
# ---- montage
@shot(4)
def M1():
    o=ext('night',near=(-8,-10),n=60); c=camera(28); mo,ha=o['moon']; st=bpy.data.objects['stars']; mt=MATS
    def up(t):
        cyc=t*.8; dd=cyc%1.; day=clamp(math.sin(dd*2*pi)*1.6+.35)  # 4 days
        S=mixsky(NIGHT,mixsky(DUSK,DAWN,clamp(math.sin(dd*pi*2))),day); sky_set(S,1.05,.9); fog(S[1][1],.0070,18)
        a=dd*2*pi; o['sun'].data.energy=lerp(.6,3.6,day); o['sun'].data.color=(lerp(.62,1,day),lerp(.78,.76,day),lerp(1,.55,day)); aim(o['sun'],(math.cos(a+.3)*-.9,.35,-.35-.35*abs(math.sin(a))))
        for q in (st,mo,ha): q.hide_render=day>.45
        st.rotation_euler=(0,0,t*.5); p=Vector((-.75+((cyc+.5)%1.)*1.3,.8,.15+.35*math.sin(((cyc+.5)%1.)*pi))).normalized()*690
        for q in (mo,ha): q.location=p*(1 if q is mo else 1.01); q.rotation_quaternion=p.to_track_quat('Z','Y')
        o['L'].update(t*2,1-day if day<.98 else 0,ang=t*2.4); cam(c,(-22.5,-23.5,.7),(1,8,6.0))
    return up
@shot(3.5)
def M2():
    sky(NIGHT,.5); o=kroom(315); k=Puppet(); c=camera(30,5)
    rs=np.random.RandomState(1)
    def up(t):
        n=169+int(146*(t/4)**1.15); 
        for i,q in enumerate(o['tally']): q.hide_render=i>=n
        i=int(t*4); d=(t*2)%1.; day=.5+.5*math.sin(d*2*pi); o['winl'].data.energy=30+330*day; o['winl'].data.color=(lerp(.35,1,day),lerp(.5,.75,day),lerp(.9,.5,day)); sky_set(mixsky(NIGHT,DAWN,day),.5,.9)
        p=tally_pos(min(n,314)); a=math.atan2(p.y,p.x); po=(p.x-.45*math.cos(a)+.08,p.y-.45*math.sin(a),0); tgt=Vector((p.x-.07*math.cos(a),p.y-.07*math.sin(a),clamp(p.z,.66,1.05)))
        j=rs.uniform(-1,1) if False else math.sin(i*2.3); k.set(po,face(po,p)+.12*j,Rw=tgt,lean=.08+.03*j,yaw=.1*j,walk=i*1.4,stride=.03); o['key'].data.energy=30*flick(t)
        cam(c,(lerp(-.35,-.1,t/4),-1.55,1.12),(lerp(-.95,-.45,t/4),2.0,1.08),focus=(-.7,2,1))
    return up
@shot(3)
def M3():
    sky(NIGHT,.5); o=kroom(168,(.35,.5,.8)); k,can,st,dr,c=barrelshot(o); k.show(False); can.location=(3,0,0); st.hide_render=dr.hide_render=True
    def up(t):
        o['gauge'].scale=(1,1,.44*lerp(.62,.05,ease(t,-.6,3.2))+.004*wob(t,0,5)); d=(t*2)%1.; day=.5+.5*math.sin(d*2*pi); o['winl'].data.energy=30+330*day; o['winl'].data.color=(lerp(.35,1,day),lerp(.5,.75,day),lerp(.9,.5,day))
        cam(c,(1.52,-.62,.70),(1.62,.55,.60),lens=52,focus=(1.63,.5,.6))
    return up
@shot(4)
def M4():
    o=ext('night',n=0,wrecks=False); L=o['L']; L.hal=0; L.az=pi+.35; L.bk=.35; k=Puppet(); c=camera(29,4); light('AREA',(1.8,-2.2,D+1.9),16,(.45,.62,1),1.2,target=(-.4,0,D+.7)); 
    P=[dict(h=-1.4,sit=0),dict(h=-1.2,sit=0,lean=.12,pitch=.1),dict(h=-1.7,sit=1,pitch=-.1),dict(h=-1.9,sit=1,pitch=.35,tilt=.15,blink=1)]
    def up(t):
        i=min(3,int(t)); f=t-i; q=dict(P[i]); L.update(t,(.95-.14*i)*flick(t),ang=1.2+t*1.1,h=1-.17*i,w=1-.1*i,beam=.9-.2*i); h=q.pop('h'); q['bob']=.005*wob(t)+(0 if not q.get('blink') else .008*math.sin(t*5)); sit=q['sit']
        k.set((-.95,-.22 if sit else -.1,D),h,sad=.4+.15*i,brow=.1,**({**q,'lean':q.get('lean',0)-.04}))
        lampcam(c,t,4)
    return up
# ================= ACT II =================
@shot(6)
def B1():
    sky(NIGHT,.6); o=kroom(315,(.35,.5,.8)); k,can,st,dr,c=barrelshot(o); st.hide_render=True; o['gauge'].scale=(1,1,.004); mug=1
    def up(t):
        kn=[.7,1.05,3.2]; b=sum(max(0,1-abs(t-x)/.13) for x in kn); o['taph'].rotation_euler=(0,0,1.5*ease(t,1.5,1.8)); q=clamp((t-2.0)/.9); dr.hide_render=not(1.9<t<2.92); dr.location=(1.415,.535,.31-.19*max(0,(q-.6)/.4)**2); dr.scale=(q**.5,)*3
        o['barrel'].rotation_euler=(0,.012*b,0); hR=Vector((1.32,.50,.76)).lerp(Vector((1.43,.56,.80)),clamp(b)) if not 1.3<t<2.9 else Vector((1.36,.55,.44))
        dn=ease(t,3.6,5.0); hR=hR.lerp(Vector((1.22,.50,.45)),dn)
        k.set((1.0,.46,0),-pi/2+.05,crouch=.03+.05*dn,lean=.18+.05*dn,Rw=(1.25,.30,.45),Lw=hR,pitch=.12+.35*dn,yaw=.0,blink=max(blinks(t,[1.4,2.95]),.55*dn),sad=.4+.6*dn,brow=.2*(1-dn))
        cam(c,(lerp(1.15,1.05,t/6),-1.42,.80),(1.32,.60,.60),focus=(1.25,.5,.6))
    return up
@shot(9)
def B2():
    o=ext('night',n=0,wrecks=False); L=o['L']; L.hal=0; L.az=pi+.35; L.bk=.35; k=Puppet(); c=camera(29,4); fl=light('AREA',(1.8,-2.2,D+1.9),17,(.45,.62,1),1.2,target=(-.4,0,D+.7))
    sm=[sph(.055,emat('smoke',(.5,.6,.75),.05,True,None,2.6),seg=20) for i in range(40)]
    def up(t):
        p=key(t,(0,.42),(2.2,.34),(3,.20),(3.5,.30),(4.6,.13),(5.0,.18),(5.9,.05),(6.3,.0)); L.update(t*1.2,p*(1+.25*wob(t,1,3)),ang=1.45+.08*eout(t,0,5),h=.25+p*1.2,w=.3+p,beam=ease(t,-9,-8)*max(0,(p-.12)*2.4))
        dn=ease(t,5.8,8.); k.set((-.92,-.25,D),-1.62,sit=1,lean=-.02+.10*dn,pitch=.05+.38*dn,yaw=.12*(1-dn),sad=.7+.3*dn,brow=.25*(1-dn),blink=max(blinks(t,[1.3,3.9]),.75*ease(t,6.6,7.6)),L=(-.16,.24,.36),R=(.16,.24,.36),bob=.004*wob(t,0,.6))
        for i,s in enumerate(sm):
            a=t-6.1-i*.055; s.hide_render=a<0 or a>2.6; s.location=(.05*math.sin(a*2.2+i*.3)*a,.03*math.cos(a*1.7+i),D+.84+a*.42); s.scale=(.6+a*.9,)*3
        setS(MATS['smoke'],.05); lampcam(c,t,9,(.95,-2.55,1.2),(.55,-2.0,1.0),(-.42,-.05,.78))
    return up
@shot(6.5)
def B3():
    o=ext('dark',near=(-8,-10),n=60); c=camera(28); st=MATS['starm']
    def up(t):
        p=key(t,(0,.5),(.7,.42),(1.1,.16),(1.5,.30),(2.3,.0)); o['L'].update(t,p,ang=2.1+t*.10*(1-ease(t,1,3)),h=.6); setS(st,lerp(.9,2.4,ease(t,2,5))); cam(c,(-22.5,-23.5,lerp(.7,.5,t/6.5)),(1,8,lerp(6.0,6.6,t/6.5)))
    return up
@shot(7)
def B4():
    o,k,c,r=rail('dark'); red=light('POINT',(.6,8,D+1.6),0,(1,.12,.04),.3); r.data.energy=20
    def up(t):
        o['L'].update(t,0); b=max(0,math.sin((t-4.2)*pi/1.1)) if 4.2<t<5.3 else (max(0,math.sin((t-5.9)*pi/1.1)) if t>5.9 else 0)
        red.data.energy=95*b; u=ease(t,5.0,5.9)
        k.set((0,1.95,D),-.12,L=(-.17,.34,.56),R=(.17,.34,.56),pitch=.42-.45*u,lean=.10-.05*u,sad=1-.3*u,brow=.0+.9*u,blink=max(.72*(1-ease(t,4.6,5.1)),blinks(t,[2.2,5.35])),bob=.006*wob(t,0,.6)*(1-u))
        railcam(c,t,7,(1.0,4.0,.90),(.75,3.45,.93))
    return up
def redlight(c0=(1,.10,.03)):
    a=sph(1.,emat('redl',c0,30),seg=16); h=sph(1.,emat('redh',c0,1.,True,None,7.),seg=48)
    for q in (a,h): q.visible_diffuse=False
    return a,h
def horizon(kind='dark'):
    o=ext(kind,n=0,rib=False); c=camera(70); k=Puppet(); bpy.data.objects['mull2'].hide_render=True; light('AREA',(1.2,-.6,D+1.9),16,(.5,.66,1),1.,target=(-.2,1.9,D+.9)); return o,c,k,redlight()
@shot(6.5)
def B5():
    o,c,k,(a,h)=horizon()
    def up(t):
        o['L'].update(t,0,ang=pi/2); b=sum(max(0,math.sin((t-s)*pi/1.3)) if s<t<s+1.3 else 0 for s in (1.0,3.1,5.2)); a.location=h.location=(16,330,7); a.scale=(.75*(.3+b),)*3; h.scale=(9*(.2+b),)*3; setS(MATS['redl'],40*b); setS(MATS['redh'],1.1*b)
        k.set((-.24,1.95,D),0,L=(-.17,.34,.56),R=(.17,.34,.56),lean=.05+.07*ease(t,1.6,2.6),pitch=-.02,bob=.004*wob(t))
        cam(c,(lerp(.36,.30,t/6.5),.62,D+1.02),(-9,140,D+5.0),lens=30)
    return up
@shot(4)
def B6():
    o,k,c,r=rail('dark'); red=light('POINT',(.6,8,D+1.6),0,(1,.12,.04),.3); r.data.energy=20
    def up(t):
        o['L'].update(t,0); red.data.energy=100*(max(0,math.sin((t-.1)*pi/1.3)) if t<1.4 else 0); u=back(t,.5,1.0); tr=ease(t,2.2,2.8); g=max(0,t-2.6)
        k.set((-.9*g*.7,1.95-.0*g,D),-.12+1.5*tr,L=(-.17,.34,.56) if t<2.1 else None,R=(.17,.34,.56) if t<2.1 else None,pitch=-.04,lean=.08+.1*tr-.10*u*(1-tr),bob=.05*max(0,math.sin((t-.5)*pi/.5))*(t<1.),brow=.3+1.0*u,sad=.6*(1-tr),blink=blinks(t,[.4,1.7]),yaw=-.6*ease(t,1.8,2.2)*(1-tr) if False else .5*ease(t,1.7,2.2)*(1-tr),walk=gait(g*.9) if g>0 else None)
        cam(c,(.62,3.25,D+.95),(-.05,1.9,D+.93),focus=(-.02,2.1,D+.95))
    return up
@shot(5)
def B7():
    sky(DARK,.6); o=kroom(315,(.3,.45,.8)); o['gauge'].scale=(1,1,.004); k=Puppet(); c=camera(25,5); C=o['chair']; C0=Vector((-.62,.12,0))
    def up(t):
        # run in from right, grab chair, run off left
        if t<1.6: e=clamp(t/1.6); p=Vector((2.1,-1.1,0)).lerp(Vector((-.12,-.10,0)),e); h=face((2.1,-1.1),(-.12,-.1)); w=gait(e*2.45*.8); pr=dict()
        elif t<2.7: p=Vector((-.12,-.10,0)); h=face(p,C0); w=None
        else: e=(t-2.7)/1.9; p=Vector((-.12,-.10,0)).lerp(Vector((2.6,-1.5,0)),max(0,e)**1.2); h=lerp(face((0,0),(-.5,.22)),face((-.12,-.1),(2.6,-1.5))-0,ease(t,2.55,3.0)); w=gait(max(0,e)**1.2*3.05*.8)
        up_=back(t,2.0,2.7); r=ease(t,1.5,2.0)
        if t<1.6: k.set(p,h,walk=w,lean=.2,brow=.8,sad=.4)
        else:
            fw=Vector((-math.sin(h),math.cos(h),0)); sd=Vector((math.cos(h),math.sin(h),0)); ct=C0.lerp(p+fw*.12+Vector((0,0,.92)),up_) if t>2.0 else C0
            hz=lerp(.46,1.02,up_); ha=p+fw*lerp(.36,.16,up_); k.set(p,h,walk=w,lean=lerp(.28*r,.05,up_),Lw=ha-sd*.2+Vector((0,0,hz)),Rw=ha+sd*.2+Vector((0,0,hz)),brow=.8,sad=.4,elbow=(1,-.2,-.2))
            C.location=ct+Vector((0,0,.0)); C.rotation_euler=(-.0,lerp(0,.25,up_),lerp(-1.2,h-1.0,up_))
        o['key'].data.energy=30*flick(t); cam(c,(.35,-3.35,1.22),(-.02,.8,.98),focus=(0,0,.8))
    return up
def woodpile(n=5):
    cw=mat('chairw',srgb('#7b4f2c'),srgb('#5a381e'),rough=.6,bump=.5,scale=5,stretch=(5,5,1)); L=[]
    for i in range(n): a=i*2.4; r=empty('st'); cyl(.022,.62,cw,(0,0,-.31),parent=r,seg=10); r.location=(.05*math.cos(a),.05*math.sin(a),D+.86+.035*i); r.rotation_euler=(pi/2-.18,0,a); L.append(r)
    return L
@shot(6)
def B8():
    o=ext('dark',n=0,wrecks=False); L=o['L']; L.hal=0; L.az=pi+.35; L.bk=.35; k=Puppet(); c=camera(29,4); fl=light('AREA',(1.8,-2.2,D+1.9),14,(.45,.62,1),1.2,target=(-.4,0,D+.7)); W=woodpile(6); L0=[(w.location.copy(),w.rotation_euler.copy()) for w in W]
    def up(t):
        p=key(t,(0,.10),(1.2,.18),(2.4,.45),(3.6,.55),(4.6,.34),(6,.24)); L.update(t*1.1,p*(1+.2*wob(t,1,3)),ang=1.35,h=.3+p*1.2,w=.6+p,beam=p*.5)
        i=int((t+.2)/.85); f=((t+.2)/.85)%1.; 
        for j,(w,(a,b)) in enumerate(zip(W,L0)): w.hide_render=j>i or j>5
        for w in W: 
            for x in w.children: x.hide_render=w.hide_render
        P=Vector((-.86,-.12,D)); hd=Vector((-.62,.0,D+.55)).lerp(Vector((-.36,.0,D+1.06)),math.sin(min(1,f*1.6)*pi)**.8 if i<5 else 0)
        if i<6 and f<.45: j=min(i,5); a,b=L0[j]; W[j].location=hd+Vector((.12,0,.02)); W[j].rotation_euler=(1.2,0,1.2)
        elif i<6: j=min(i,5); q=clamp((f-.45)/.25); W[j].location=Vector(hd+Vector((.12,0,.02))).lerp(L0[j][0],q); W[j].rotation_euler=L0[j][1]
        st=ease(t,4.4,5.4); k.set(P,-pi/2+.1,Rw=hd+Vector((0,-.12,0)),Lw=hd+Vector((0,.12,-.02)),lean=.12*math.sin(min(1,f)*pi)*(i<5),pitch=.05+.05*st,brow=.7-.5*st,sad=.5+.5*st,blink=blinks(t,[1.9,4.5]),yaw=-.45*st)
        lampcam(c,t,6,(.85,-2.3,1.15),(.65,-2.05,1.05),(-.3,0,.9))
    return up
@shot(3.5)
def B9():
    o,c,k,(a,h)=horizon()
    def up(t):
        o['L'].update(t,.12,beam=0); b=(.75+.25*math.sin(t*9))*key(t,(0,.8),(1.0,.7),(1.6,.25),(2.1,.45),(3.2,.06)); x=lerp(16,34,t/4.5); a.location=h.location=(x,330,8-1.0*t/4.5); a.scale=(.75*(.3+b*.8),)*3; h.scale=(9*(.2+b),)*3; setS(MATS['redl'],40*b); setS(MATS['redh'],1.0*b); k.show(False)
        cam(c,(0,2,D+1.15),(lerp(14,20,t/4.5),330,2.0),lens=85)
    return up
@shot(8.25)
def B10():
    sky(DARK,.6); o=kroom(315,(.3,.45,.8),chair=False); o['gauge'].scale=(1,1,.004); k=Puppet(); c=camera(46,2.0); toy=o['toy']['root']; bpy.data.objects['wall'].visible_camera=False; sp=o['shelf'].location; light('POINT',(.0,2.28,1.35),5,(1,.62,.34),.06); light('AREA',(-.8,2.6,1.5),5,(.5,.66,1),.5,target=(.3,1.7,.85))
    def hid(q):
        q.visible_camera=False
        for x in q.children: hid(x)
    hid(o['photo'])
    for q in bpy.data.objects:
        if q.name.startswith('tube') : q.visible_camera=False
    tl=toy.location.copy(); tr=toy.rotation_euler.copy(); toy.parent=None; toy.scale=(.44,)*3
    def up(t):
        A=Matrix.Translation(sp)@Matrix.Rotation(o['shelf'].rotation_euler.z,4,'Z'); w=A@tl
        e=ease(t,.2,2.2); p=Vector((.95,-.6,0)).lerp(Vector((.24,1.78,0)),e); mv=t<2.2; r=ease(t,4.6,6.2); li=ease(t,6.6,8.2); T=w+Vector((0,-.05,.05))
        tw=w.lerp(w+Vector((-.30,-.22,-.02)),li); toy.location=tw; toy.rotation_euler=(0,0,tr.z+A.to_euler().z+.35*li)
        ha=Vector((.50,2.0,.45)).lerp(w+Vector((.12,-.10,.0)),r)+ (tw-w); hb=Vector((.05,2.0,.45)).lerp(w+Vector((-.08,-.12,-.0)),r)+(tw-w)
        k.set(p,.35*(1-e)-.12*e,walk=gait(e*2.1) if mv else None,Lw=hb if t>4.4 else None,Rw=ha if t>4.4 else None,pitch=-.10+.12*li,lean=.05,brow=.5*(1-ease(t,2.6,3.6)),sad=.4+.6*ease(t,2.6,3.8),blink=max(blinks(t,[2.6,5.2]),.35*ease(t,4,4.6)*(1-ease(t,6,6.6))),bob=.004*wob(t),yaw=-.30*(1-li)*ease(t,1.8,2.6))
        cam(c,(lerp(.16,.20,t/9),3.35,1.0),(lerp(.44,.38,t/9),1.5,.90),focus=(lerp(w.x,.24,ease(t,1.8,3.0)),lerp(w.y,1.90,ease(t,1.8,3.0)),.9))
    return up
def toyburn(): return boat(None,.44,name='toy',lan=False)
@shot(9)
def B11():
    o=ext('dark',n=0,wrecks=False); L=o['L']; L.hal=0; k=Puppet(); c=camera(36,2.8); fl=light('AREA',(1.8,-2.2,D+1.9),12,(.45,.62,1),1.2,target=(-.4,0,D+.7)); W=woodpile(5); toy=toyburn()['root']
    for m in ('chairw',): MATS[m].node_tree.nodes['B'].inputs['Base Color'].default_value=(.01,.01,.01,1)
    def up(t):
        p=key(t,(0,.16),(6.8,.12),(7.6,.14),(9,.55)); L.update(t*1.1,p*(1+.25*wob(t,1,3)),ang=1.35,h=.35+p,w=.8+p*.6,beam=0); L.pt.data.energy+=5
        hug=ease(t,1.2,2.6)*(1-ease(t,4.2,5.2)); go=ease(t,5.2,7.0); lt=ease(t,7.1,7.6)
        c0=Vector((-.52,-.12,D+.60)); ch=Vector((-.62,-.12,D+.66)); c1=Vector((-.02,-.02,D+.98)); q=c0.lerp(ch,hug).lerp(c1,go); toy.location=q; toy.rotation_euler=(0,.0,1.45-1.2*go)
        hr=q+Vector((-.09,-.13,-.02)); hl=q+Vector((-.09,.13,-.02)); bkk=Vector((-.6,0,D+.62))
        k.set((-.90+.12*go-.12*lt,-.12,D),-pi/2+.08,Rw=hr.lerp(bkk+Vector((0,-.1,0)),lt),Lw=hl.lerp(bkk+Vector((0,.1,0)),lt),pitch=.04+.14*hug-.02*go-.08*lt,lean=.02+.05*hug+.14*go*(1-lt),sad=1.,brow=.15*(1-hug),blink=max(hug*1.0,blinks(t,[5.1,7.7])),tilt=.08*hug,bob=.004*wob(t,0,.6))
        cam(c,(lerp(.55,.42,t/9),lerp(-1.75,-1.6,t/9),D+.98),(lerp(-.52,-.36,ease(t,4.8,7)),-.05,D+.92),focus=(lerp(-.62,-.35,go),-.12,D+.9))
    return up
@shot(6.5)
def B12():
    o=ext('dark',n=0,wrecks=False); L=o['L']; L.hal=0; L.br=.42; c=camera(48,2.8); W=woodpile(5); b=toyburn(); toy=b['root']; toy.location=(-.02,-.02,D+.98); toy.rotation_euler=(0,0,.25); F=[Flame(s,name=f'f{i}') for i,s in enumerate((.10,.15,.17,.12))]; em=MATS
    MATS['chairw'].node_tree.nodes['B'].inputs['Base Color'].default_value=(.01,.01,.01,1); sl=light('POINT',(0,-.3,D+1.2),0,(1,.5,.18),.1)
    def up(t):
        g=ease(t,1.0,5.6); L.update(t*1.2,  .25+.9*g,ang=pi/2-.1,h=.25+1.1*g,w=.7+.35*g,beam=0); sl.data.energy=1.5+5*ease(t,.5,3)*flick(t)
        S=b['sail']; ch=ease(t,1.6,4.2)
        for i,f in enumerate(F):
            a=ease(t,.3+i*.5,1.6+i*.6); f.root.location=(-.14+.09*i,-.03,D+1.02+[.0,.03,.05,.02][i]); f.update(t+i*2,a*1.35,a,.45)
        for n_,c0 in (('sail',srgb('#eee3c8')),('hullred',srgb('#c23a2b'))):
            r=[x for x in MATS[n_].node_tree.nodes if x.type=='VALTORGB'][0]; f=1-.93*ch if n_=='sail' else 1-.75*ch
            r.color_ramp.elements[0].color=(*[q*f for q in c0],1); r.color_ramp.elements[1].color=(*[q*.8*f*f for q in c0],1)
        for q in (S,b['jib']): q.scale=(1,1,1-.0*ch); q.hide_render=t>4.3
        cam(c,(lerp(.55,.45,t/6.5),lerp(-1.35,-1.2,t/6.5),D+lerp(1.28,1.22,t/6.5)),(0,0,D+lerp(1.10,1.18,t/6.5)),focus=(0,-.05,D+1.05))
    return up
@shot(6)
def B13():
    o=ext('dark',near=(-8,-10),n=60); c=camera(28); L=o['L']; L.bk=1.25; L.tilt=.10
    def up(t):
        p=key(t,(0,.4),(.1,.5),(.6,2.8),(7,2.4)); L.update(t,p,ang=-.42+.85*ease(t,-1.,6.6),h=1.3,w=1.2,beam=1); sky_set(None,1.1*lerp(1,1.35,ease(t,.1,.7)),.9)
        L.fl.root.scale=(.40+.15*ease(t,.1,.7),)*3; sh=.05*max(0,1-abs(t-.7)/.5)
        cam(c,(lerp(-22.5,-20.5,ease(t,1,7)),lerp(-23.5,-22,ease(t,1,7)),.6+sh*wob(t,1,4)),(1,8,6.4))
    return up
# ================= ACT III =================
@shot(8)
def C1():
    o=ext('dark',n=0,rib=False); mo,ha=moon((-.02,.9,.20),.030); o['sun'].data.energy=1.3; aim(o['sun'],(.02,-.9,-.3)); L=o['L']; k=Puppet(); bpy.data.objects['mull2'].hide_render=True; s=Sea(0,0,near=60,nr=120,na=300); c=camera(36); rd=redlight()
    def up(t):
        L.br=.3; L.bk=0; L.sp=0; L.tilt=.09; L.update(t,2.0,ang=-.03+.03*wob(t,0,.3),h=1.2,room=.05); L.halo.hide_render=True; fr=lerp(330,58,ease(t,.2,9.5)); s.update(t,-.15,front=fr,slope=.05,fw=lerp(9,3,ease(t,0,8)))
        k.set((-.24,1.95,D),.0,L=(-.17,.34,.56),R=(.17,.34,.56),lean=.08-.12*ease(t,3.6,4.4),brow=1,bob=.004*wob(t),pitch=-.03)
        for q in rd: q.location=(5,360,7)
        rd[0].scale=(.8,)*3; rd[1].scale=(8,)*3; cam(c,(.36,.80,D+1.10),(-3.0,60,D-5.0),lens=30)
    return up
@shot(7)
def C2():
    o=ext('night',wrecks=True,rib=False,near=(-7,15),n=90,patch=(-12,-2,8,22,260),beam=True); L=o['L']; s=Sea(-7,13.5,near=9,nr=190,na=300); z0=float(H(-7,12)); c=camera(26); st=mat('star',srgb('#c4663c'))
    sz=.34; q=empty('starfish')
    for j in range(5): b=j*2*pi/5; tube([(0,0,.03),(.35*sz*math.cos(b),.35*sz*math.sin(b),.045),(.7*sz*math.cos(b+.05),.7*sz*math.sin(b+.05),.03),(sz*math.cos(b+.12),sz*math.sin(b+.12),.012)],.062,st,10,q,r1=.016)
    sph(.075,st,(0,0,.035),(1,1,.75),q)
    q.location=(-7.2,12.0,float(H(-7.2,12.0))+.03); aim(o['sun'],(.15,-.8,-.32)); o['sun'].data.energy=1.0; iv=int(np.argmin((s.x.ravel()+7.2)**2+(s.y.ravel()-12.0)**2))
    def up(t):
        L.update(t,1.6,ang=.35,beam=1); fr=lerp(21,9.6,(t/7)**.85); s.update(t*1.2,z0+.30,front=fr,slope=.09,bob=.35,foamk=.43)
        sv=s.o.data.vertices[iv].co.z; q.location.z=max(float(H(-7.2,12.0))+.035,sv-.02); q.rotation_euler=(0,0,.4*ease(t,5,7.5)); cam(c,(-6.6,9.6,z0+lerp(.55,.75,t/7)),(-7.6,14.5,z0+.12))
    return up
@shot(8)
def C3():
    o=ext('night',near=(-12,18),n=60,rib=False); w=o['w1']; kick=light('SPOT',(0,-4,12),0,(1,.7,.38),.3,target=(-15.5,26,1.2),spot=.42,blend=.8); s=Sea(-14,24,near=22,nr=170,na=320); c=camera(30); aim(o['sun'],(.35,-.8,-.30)); o['sun'].data.energy=.95; bird=1
    def up(t):
        o['L'].update(t,1.8,ang=.38+.10*math.sin(t*.4)); lv=lerp(-2.6,-.05,ease(t,-1.5,7.0)); kick.data.energy=30000*ease(t,1.6,3.4)*(1-.75*ease(t,5,7.4)); s.update(t,lv); u=ease(t,2.6,6.4); wb=(1-u)*0+u
        w.location=(-16,26,lerp(-.55,.55,u)+.05*wob(t,1,.7)*wb); w.rotation_euler=(lerp(.30,0,back(t,2.6,6.2,1.2))+.03*wob(t,2,.6)*wb,.06*(1-u)+.02*wob(t,3,.6)*wb,.5+.05*u)
        cam(c,(-6.2,13.4,lerp(-.35,1.0,ease(t,0,7))),(-15.5,26.5,lerp(.9,1.9,t/8)))
    return up
@shot(6)
def C4():
    o=ext('night',near=(13,-6),n=30); s=Sea(13,-1,near=16,nr=170,na=320); o['w2'].location=(24,40,.5); r,b=buoy((14.6,-1.9,-1.2),(1.25,.2,.5),1.0); c=camera(32); o['sun'].data.energy=.95
    def up(t):
        o['w2'].rotation_euler=(-.30*(1-ease(t,-1,3.5))+.03*wob(t,2,.6),.02*wob(t,3,.6),2.2); o['L'].update(t,1.8,ang=.1); s.update(t,lerp(-1.5,-.02,ease(t,-1.5,4.6))); u=back(t,1.2,3.4,2.2); r.location=(14.6,-1.9,lerp(-1.2,.12,ease(t,1.0,4.4))+.05*wob(t)); r.rotation_euler=(1.25*(1-u)+.10*wob(t,1,.9),.2*(1-u)+.10*wob(t,2,.8),.5); b.rotation_euler=(.45*wob(t,1,1.6)*ease(t,1.4,2),.45*wob(t,4,1.6)*ease(t,1.4,2),0)
        cam(c,(lerp(10.2,10.6,t/6),-7.4,lerp(.55,.95,t/6)),(13.2,0,.45))
    return up
@shot(6)
def C5():
    o,k,c,r=rail('night'); r.data.energy=22; r.data.color=(.35,.8,1); o['L'].bk=0; o['L'].pt.data.energy=0; hv=light('AREA',(.5,5,D-1.5),20,(.3,.85,1),2.5,target=(0,2,D+.8))
    def up(t):
        o['L'].update(t,1.8,ang=.1); u=ease(t,.6,2.2); hv.data.energy=22*(1+.35*wob(t,0,2)); off=ease(t,3.0,4.3); 
        k.set((0,1.95,D),-.10,Lw=Vector((-.17,2.30,D+.58)),Rw=Vector((.17,2.30,D+.58)).lerp(Vector((.16,2.12,D+.62)),off),pitch=.10-.16*u,lean=.06-.06*u,brow=.4+.7*u,sad=.7,blink=blinks(t,[1.0,3.2,4.6]),tilt=.05*off,bob=.010*abs(wob(t,0,1.4))*off)
        railcam(c,t,6,(.72,3.45,.92),(.55,3.05,.95))
    return up
def seaext(kind='night',near=30,cx=6,cy=0,**k):
    o=ext(kind,n=0,rib=False,ground=False,**k); s=Sea.__new__(Sea); s.__init__(cx,cy,near=near)
    if 'w1' in o:
        for w,p,z in ((o['w1'],(-22,34),.5),(o['w2'],(27,46),.8)): w.location=(*p,.55); w.rotation_euler=(0,0,z)
    return o,s
def sail(b,p,h,t,heel=.05): b['root'].location=(p[0],p[1],-.10+.05*wob(t,1,.7)); b['root'].rotation_euler=(heel+.035*wob(t,2,.6),.03*wob(t,5,.7),h)
@shot(12)
def C6():
    o,s=seaext(near=30,cx=22,cy=42); b=boat(None,3.4); g=Puppet('girl',.95); L=o['L']; c=camera(30); rl=light('POINT',(0,0,0),30,(1,.2,.06),.1); o['sun'].data.energy=1.1; o['w1'].location=(-13,14,.5); o['w2'].location=(40,4,.55)
    def up(t):
        e=t/12; p=Vector((27,50)).lerp(Vector((19.5,34)),e); h=math.atan2(-16,-7.5); s.update(t,-.05); sail(b,p,h,t,.10); m=b['root'].location; d=Vector((math.cos(h),math.sin(h),0))
        g.set(m-d*.95+Vector((0,0,.30)),h-pi/2,side=.03*wob(t,2,.6),yaw=.12*wob(t,1,.4),bob=.004*wob(t)); rl.location=m+d*1.5+Vector((0,0,.8))
        L.update(t,1.9,ang=face((0,0),(24,48))+lerp(.55,.20,ease(t,0,12)),h=1.2); winlit(o['lh'],[0]*6)
        q=lerp(7.4,11.0,ease(t,0,13)); cp=m-d*q+Vector((-1.6,1.0,0)); cam(c,(cp.x,cp.y,lerp(.75,1.9,ease(t,0,13))),(lerp(6.5,4.5,e),0,lerp(5.0,5.6,e)))
    return up
@shot(6)
def C7():
    o,s=seaext(near=22,cx=9); L=o['L']; k=Puppet(); c=camera(32,5); ln=lantern(None,s=1.3); ll=light('POINT',(0,0,0),0,(1,.55,.22),.06)
    def up(t):
        L.update(t,1.7,ang=-.9,h=1.2); s.update(t,-.05); d=min(t,5.1)*1.02; x=5.4+d; mv=t<5.1; hw=Vector((x+.26,-.24,JZ+.78+.03*math.sin(gait(d)*1.)))
        k.set((x,.05,JZ),-pi/2,walk=gait(d) if mv else None,lift=.09,lean=.17*(1-ease(t,4.8,5.4)),Rw=hw,brow=.9,sad=.95,pitch=-.05-.05*ease(t,5,5.8),blink=blinks(t,[2.2,5.2])); q=k.hand('R'); ln.location=q+Vector((0,0,-.40)); ln.rotation_euler=(.12*math.sin(gait(d)),.1*math.cos(gait(d)),0); ll.location=q+Vector((.06,-.0,-.27)); ll.data.energy=16*flick(t)
        cam(c,(lerp(13.2,13.6,t/6),-1.75,lerp(1.05,1.15,t/6)),(9.0,.1,1.55),focus=(x,0,1.2))
    return up
@shot(8)
def C8():
    o,s=seaext(near=22,cx=12); L=o['L']; k=Puppet(); g=Puppet('girl',.95); b=boat(None,3.4); c=camera(34,5); ln=lantern(None,s=1.3); ll=light('POINT',(0,0,0),0,(1,.55,.22),.06); rl=light('POINT',(0,0,0),12,(1,.2,.06),.08)
    def up(t):
        L.update(t,1.7,ang=-.45); s.update(t,-.05); e=eout(t,-1,7.2); p=Vector((15.2,13.5)).lerp(Vector((13.6,2.05)),e); h=lerp(-1.75,-1.95,ease(t,2.5,7.2)); sail(b,p,h,t,.06*(1-e))
        gp=b['root'].location+Vector((math.cos(h)*-.30,math.sin(h)*-.30,.36)); st=ease(t,3.6,5.0); g.set(gp,face(gp,(11.8,0)),crouch=.08*(1-st),brow=.5*st,sad=.3,Lw=None,bob=.004*wob(t,3),R=Vector((.235,.05,.33)).lerp(Vector((.34,.10,.94)),ease(t,5.0,6.0)*(1-ease(t,7.8,8.8))) if t>4.9 else None)
        rl.location=b['root'].matrix_basis@Vector((0,0,0)) if False else b['root'].location+Vector((math.cos(h)*1.6,math.sin(h)*1.6,.85))
        x=9.9; k.set((x,.15,JZ),-1.05,Rw=(x+.42,.12,JZ+.74+.02*wob(t)),brow=.8,sad=.6,lean=.04+.05*ease(t,4,5),pitch=-.04); q=k.hand('R'); ln.location=q+Vector((0,0,-.40)); ll.location=q+Vector((.05,.05,-.27)); ll.data.energy=16*flick(t)
        cam(c,(lerp(8.2,8.5,t/9),lerp(-2.9,-2.6,t/9),1.55),(12.3,2.3,lerp(1.4,1.25,t/9)),focus=(lerp(9.9,13.3,ease(t,2.5,4.5)),lerp(0,1.9,ease(t,2.5,4.5)),1.2))
    return up
def meet(extra=True):
    o,s=seaext(near=20,cx=11); k=Puppet(); g=Puppet('girl',.95); b=boat(None,3.4); b['root'].location=(13.4,2.3,-.1); ln=lantern(None,s=1.3); ll=light('POINT',(0,0,0),0,(1,.55,.22),.06); light('AREA',(9.5,-3.5,3.),42,(.46,.68,1),2,target=(11.3,0,1)); return o,s,k,g,b,ln,ll
@shot(8)
def C9():
    o,s,k,g,b,ln,ll=meet(); c=camera(44,3.2)
    def up(t):
        o['L'].update(t,1.6,ang=-.5); s.update(t,-.05); sail(b,(13.6,2.05),-2.6,t,0); d=min(1.,max(0,(t-.6)/2.0)); x=lerp(12.75,11.72,d); go=ease(t,6.4,7.6); xk=11.0
        dn=ease(t,3.2,4.6); hw=Vector((xk+.34,-.16,JZ+.64)).lerp(Vector((xk+.30,-.24,JZ+.42)),dn); k.set((xk,.0,JZ),-pi/2,Rw=hw,brow=.9,sad=.8,pitch=.02,lean=.04+.04*go,blink=blinks(t,[2.8,4.9,6.0]),bob=.008*abs(wob(t,1,1.5))*ease(t,3,4),Lw=Vector((xk+.2,.24,JZ+.36)).lerp(Vector((xk+.42,.17,JZ+.62)),ease(t,5.6,6.8)))
        g.set((x-.04*go,.0,JZ),pi/2,walk=gait(1.03*d,.95) if 0<d<1 else None,brow=.6,sad=.6*ease(t,3,4),tilt=.10*ease(t,4,5),pitch=.02,blink=blinks(t,[3.4,5.6]),lean=.02+.03*go,Rw=None if t<5.4 else Vector((x-.2,.24,JZ+.36)).lerp(Vector((x-.45,.17,JZ+.60)),ease(t,5.4,6.8)))
        q=k.hand('R'); ln.location=q+Vector((0,0,-.40)); ll.location=q+Vector((.04,-.06,-.27)); ll.data.energy=17*flick(t)
        cam(c,(lerp(11.65,11.45,t/9),lerp(-3.5,-3.0,t/9),1.22),(lerp(11.65,11.38,t/9),.2,1.15),focus=(11.2,-.1,1.2))
    return up
@shot(8)
def C10():
    o,s,k,g,b,ln,ll=meet(); c=camera(58,2.8)
    def up(t):
        o['L'].update(t,1.6,ang=-.5+.25*t/8); s.update(t+9,-.05); sail(b,(13.6,2.05),-2.6,t+9,0); e=ease(t,0,1.6); xk=11.10; xg=lerp(11.66,11.54,e); br=.004*wob(t,0,.6)
        k.set((xk,.0,JZ),-pi/2,lean=.10+.10*e,Lw=(xg+.12,.20,JZ+.50),Rw=(xg+.10,-.21,JZ+.44),pitch=.02+.10*e,tilt=-.10*e,brow=.3,sad=.9,blink=max(blinks(t,[.5]),ease(t,1.4,2.0)),bob=br)
        g.set((xg,.0,JZ),pi/2,lean=.10+.06*e,Lw=(xk-.10,-.20,JZ+.56),Rw=(xk-.1,.2,JZ+.52),pitch=.05+.16*e,tilt=.12*e,brow=.3,sad=.6,blink=max(blinks(t,[.9]),ease(t,1.7,2.3)),bob=br)
        ln.location=(10.72,-.40,JZ+.0); ll.location=(10.80,-.48,JZ+.24); ll.data.energy=16*flick(t)
        cam(c,(lerp(11.75,11.95,t/8),lerp(-3.1,-3.6,t/8),lerp(1.18,1.32,t/8)),(lerp(11.32,11.4,t/8),0,lerp(1.13,1.22,t/8)),focus=(11.3,-.1,1.2))
    return up
@shot(12)
def C11():
    o,s=seaext('dawn',near=30,cx=8); k=Puppet(); g=Puppet('girl',.95); b=boat(None,3.4); c=camera(42); L=o['L']
    g.smile()
    def up(t):
        s.update(t,-.05); L.update(t,.7*(1-ease(t,1,6)),beam=0,ang=.4); L.halo.hide_render=True; L.lens.rotation_euler=(0,0,.4+t*.2)
        wv=ease(t,2.0,2.8)*(1-ease(t,5.5,6.3)); k.set((9.75,-.05,JZ),-2.85,sad=.95,brow=.8,side=.05,Rw=None,Lw=(10.20,-.17,1.02),elbow=(.3,-1,.1),tilt=.08,yaw=-.25*wv,blink=blinks(t,[1.4,4.,7.]),bob=.004*wob(t)); g.set((10.36,-.1,JZ),-2.95,brow=.7,sad=.55,side=-.03,yaw=.35*wv,tilt=-.05+.10*wv,blink=blinks(t,[2.4,5.2]),bob=.004*wob(t,2))
        sail(b,(12.2,2.6),-2.7,t,.02); e=ease(t,1.6,13.2); cam(c,(lerp(11.6,19.5,e),lerp(-4.6,-31,e),lerp(1.35,6.0,e)),(lerp(10.4,5.2,e),0,lerp(1.28,6.0,e)),lens=lerp(42,32,e))
    return up
@shot(8)
def C12():
    sky(DAWN,.7,1.25); o=kroom(315,(1,.78,.52),toy=False,chair=False); o['winl'].data.energy=60; o['key'].data.energy=1.5; o['fill'].data.energy=75; setS(MATS['roomlang'],0); ch=MATS['chalk']; rc=mat('redchalk',srgb('#b03024'),srgb('#c9483a'),rough=1,bump=.5,scale=40)
    am=pi/2-.735; sun=light('SUN',(0,0,0),5.5,(1,.76,.48),.012); aim(sun,(-2.2,.42,-.40)); 
    ct=Vector((0,0,0)); az=pi/2+.86-7*.105-.02; z0=1.0
    def P(u,v): q=az-u/WALL; return ((WALL-.012)*math.cos(q),(WALL-.012)*math.sin(q),z0+v)
    HU=[(-.13,0),(-.09,-.06),(.08,-.065),(.15,.01),(-.13,0)]; parts=[]
    def ln(pts,m,r=.007):
        d=[]
        for a,b in zip(pts,pts[1:]): d+=[P(lerp(a[0],b[0],i/5),lerp(a[1],b[1],i/5)) for i in range(6)]
        for i in range(0,len(d)-2,2): parts.append(tube(d[i:i+3],r,m,6))
    ln(HU,rc,.008); ln([(.01,.0),(.012,.27)],ch); ln([(.0,.25),(-.12,.04),(.0,.035)],ch); ln([(.022,.24),(.12,.035),(.022,.035)],ch); ln([(-.2,-.085),(-.13,-.07),(-.06,-.09),(.02,-.075),(.1,-.092),(.2,-.075)],ch)
    m=M(); cyl(.05,.085,MATS['mug'],(.45,.30,.685)); k=Puppet(); g=Puppet('girl',.95); c=camera(40,4)
    def up(t):
        n=int(len(parts)*ease(t,.2,3.8)) if t<3.9 else len(parts)
        for i,q in enumerate(parts): q.hide_render=i>=n
        p=Vector(P(0,-.05)); a=math.atan2(p.y,p.x); po=Vector((p.x-.45*math.cos(a)+.30,p.y-.45*math.sin(a),0)); w=ease(t,3.8,4.8)
        tip=Vector(P(.0+.10*math.sin(t*3.1),.03+.05*math.cos(t*4.3)))-Vector((math.cos(a),math.sin(a),0))*.09; tip.z=min(tip.z,1.02)
        go=Vector((.12,0,0))*w; k.set((-.98,1.62,0),face((-.98,1.62),p)-.05,brow=.6,sad=.1,yaw=.15-.5*w*0,tilt=.05*w,blink=blinks(t,[2,5.]),lean=.03,Rw=None)
        g.set(po+go,face(po,p)+.25*w,Lw=tip.lerp(po+Vector((-.1,.2,.4)),w),lean=.08*(1-w),brow=.5,blink=blinks(t,[3.,6.]),yaw=.45*w)
        cam(c,(lerp(-.55,-.30,t/8),lerp(-1.35,-.75,t/8),lerp(1.10,1.14,t/8)),(lerp(-.42,-.22,t/8),2.3,lerp(1.0,1.08,t/8)),focus=(-.3,2.3,1.1))
    return up
ORDER=[k for k in SHOTS if k!='PHOTO']
if __name__=='__main__': print(sum(SHOTS[k]['dur'] for k in ORDER),len(ORDER))
