import os,sys
import re
FR0,FR1=FRAMES[0],FRAMES[-1]
MOVING=[]
def show(f):
    for t,p,n in MOVING:
        old=t.image; t.image=bpy.data.images.load(re.sub(r'0001(?=\.\w+$)',f'{(f-1)%n+1:04d}',p),check_existing=True)
        if old!=t.image and old.users==0: bpy.data.images.remove(old)
def lit(name,path,k,seq=0,off=0):
    """A screen showing a picture. seq>0: a numbered run of frames, one per frame of film."""
    m=M('scr'+name); t=m.n('TexImage'); im_=bpy.data.images.load(path); t.image=im_; t.extension='EXTEND'; e=m.n('Emission'); m.l(t.outputs[0],e.inputs[0]); e.inputs[1].default_value=k; m.l(e.outputs[0],m.out.inputs[0])
    if seq: MOVING.append((t,path,seq))
    return m.m
AD=OUT+os.environ.get('ADS','ads')+'/'; NAD=int(os.environ.get('NADS',0)) or len(glob.glob(AD+'hero-*.jpg')); ad=lambda n,k:lit(n,AD+n+'-0001.jpg',k,NAD if NAD>1 and n in('hero','pizza','hand','boombox','ring') else 0)
def panel(x0,x1,y,z0,z1,m,face='S'):
    """A flat screen; S faces the river, E faces the avenue from the left, W from the right."""
    v=[(x0,y,z0),(x1,y,z0),(x1,y,z1),(x0,y,z1)] if face=='S' else [(y,x0,z0),(y,x1,z0),(y,x1,z1),(y,x0,z1)]; return mesh('panel',v,[(0,1,2,3)],m,[(0,0),(1,0),(1,1),(0,1)] if face!='W' else [(1,0),(0,0),(0,1),(1,1)])
def truss(x0,x1,y,z0,z1,d=1.4,n=0):
    """The steel that holds a screen up: posts, cross bracing, a service walkway along the bottom."""
    n=n or max(2,int((x1-x0)/4.5)); xs=[x0+.4+i*(x1-x0-.8)/n for i in range(n+1)]; [tube([(q,y+d,z0-2.6),(q,y+d,z1)],.11,steel) for q in xs]; [tube([(xs[i],y+d,z0+j*(z1-z0)/3),(xs[i+1],y+d,z0+(j+1)*(z1-z0)/3)],.05,steel) for i in range(n) for j in range(3)]
    box(x0-.2,x1+.2,y-1.05,y+.1,z0-.62,z0-.52,dark); [tube([(x0-.2,y-1.05,z0-.52+h),(x1+.2,y-1.05,z0-.52+h)],.022,steel) for h in(.5,1.0)]; [tube([(q,y-1.05,z0-.55),(q,y-1.05,z0+.5)],.025,steel) for q in np.linspace(x0,x1,n*2+1)]
JP=next((p for p in('/System/Library/Fonts/ヒラギノ角ゴシック W7.ttc','C:/Windows/Fonts/YuGothB.ttc','C:/Windows/Fonts/meiryob.ttc','C:/Windows/Fonts/msgothic.ttc') if os.path.exists(p)),FONT)
# ---------------------------------------------------------------- ground: river, wall, promenade, road, avenue
wat=M('water'); _w=wat.bsdf((.004,.01,.016),.06); _n=wat.n('TexNoise'); _n.inputs['Scale'].default_value=.9; _n.inputs['Detail'].default_value=6; _mp=wat.n('Mapping'); _mp.inputs['Scale'].default_value=(.35,1.6,1); wat.l(wat.n('TexCoord').outputs['Object'],_mp.inputs[0]); wat.l(_mp.outputs[0],_n.inputs[0]); _k=wat.n('Bump'); _k.inputs['Strength'].default_value=.35; wat.l(_n.outputs[0],_k.inputs['Height']); wat.l(_k.outputs[0],_w.inputs['Normal'])
box(-400,400,-160,0,-3,-2.6,wat.m); box(-400,400,0,8,-3.5,.15,pave); box(-400,400,-.35,.25,-3.4,.32,conc,.05);
if TIME!='night':   # by daylight the quay shows its granite blocks
    [box(x+(r%2)*1.3+.02,x+(r%2)*1.3+2.58,-.47+((x*7+r*3)%1)*.03,-.3,-2.5+r*.62+.015,-2.5+r*.62+.60,stone,.02) for r in range(4) for x in np.arange(-60,60,2.6)]; box(-400,400,-.62,.3,.02,.34,stone,.04)
if 1: box(-400,400,8,19.5,-.3,0,asph); box(-8,8,19.5,900,-.3,0,asph)
for q in(-1,1): box(8 if q>0 else -400,400 if q>0 else -8,19.5,900,-.3,.15,pave)
line=plain('line',(.5,.5,.46),.5,0,.2,5); yel=plain('yel',(.5,.34,.05),.5,0,.2,5)
for i in range(10): box(-7.2+i*1.5,-6.35+i*1.5,20.2,23.4,0,.002,line)
for x in range(-120,120,6):
    if abs(x+1.5)>10: box(x,x+3,13.6,13.75,0,.012,yel)
for y in range(30,420,7): box(-.1,.1,y,y+3.6,0,.012,yel)
for z in(.55,.9,1.22): tube([(-120,.15,z),(120,.15,z)],.028,steel)
for x in np.arange(-120,120,2.4): tube([(x,.15,.15),(x,.15,1.26)],.03,steel)
def awn(x0,x1,y,z,mat): mesh('awn',[(x0,y,z+.75),(x1,y,z+.75),(x1,y-1.5,z),(x0,y-1.5,z),(x0,y-1.5,z-.28),(x1,y-1.5,z-.28)],[(0,1,2,3),(3,2,5,4)],mat)
def acs(x0,x1,y0,y1,z,n):
    for i in range(n): w,d,h=rr(1.2,3),rr(1.2,2.6),rr(.9,2.2); x,y=rr(x0+1,x1-w-1),rr(y0+1,y1-d-1); box(x,x+w,y,y+d,z,z+h,R.choice([steel,dark,conc]),.04); R.random()<.5 and tube([(x+w/2,y+d/2,z+h),(x+w/2,y+d/2,z+h+rr(1,5))],.05,dark)
def parapet(x0,x1,y0,y1,z,mat,h=1): box(x0-.3,x1+.3,y0-.35,y0+.15,z-.5,z+h,mat,.05); box(x0-.3,x0+.15,y0,y1,z-.5,z+h,mat); box(x1-.15,x1+.3,y0,y1,z-.5,z+h,mat)
Y=24
# ---------------------------------------------------------------- brick walk-up with two slice shops
bx=-7.6; box(-80+bx,-44+bx,Y,56,4.9,31.5,F['brick']); box(-80+bx,-44+bx,Y+.3,56,0,.4,stone); parapet(-80+bx,-44+bx,Y,56,31.5,stone,1.3); box(-80.2+bx,-43.8+bx,Y-.45,Y+.3,4.55,5.1,stone,.06)
for i,(a,b) in enumerate([(p_+bx,q_+bx) for p_,q_ in((-78.5,-71.5),(-70.5,-62.5),(-61.5,-53),(-52,-45))]):
    room(a,b,Y+.35,.4,4.1,6,warm); [box(q-.18,q+.18,Y-.1,Y+.4,0,4.6,stone) for q in(a-.5,b+.5)]; box(a,b,Y+2.6,Y+3.3,.4,1.45,steel,.03); box(a+.4,b-.4,Y+5.6,Y+5.9,2.2,3.4,amber if i%2 else warm)
    [box(a+(b-a)*k/4-.04,a+(b-a)*k/4+.04,Y+.25,Y+.38,.4,4.1,dark) for k in range(5)]; awn(a-.2,b+.2,Y,3.95,brickd if i%2 else dark); i>1 and who('man-in-bomber-jacket' if i==2 else 'woman-in-jumpsuit',(a+b)/2,Y+3.9,.4,0)
text('24H',-66.5,Y-1.0,5.95,1.25,glow('hh',(.6,1,.75),1.4)); box(-58.6,-52.6,Y-.93,Y-.75,5.12,6.8,black,.04); text('SLICES',-55.6,Y-1.0,5.95,1.35,glow('sl',(1,.42,.08),2.0))
for x in(-80.6,): put('fire-escape-staircase',12.2,x,Y-.95,6.2,0); put('fire-escape-staircase',12.2,x,Y-.95,18.2,0)
put('metal-water-tower',9.5,-76,40,31.5); put('metal-water-tower',8,-57,46,31.5,1); acs(-87,-52,27,54,31.5,9)
box(-18.2,-11.5,Y,58,4.9,19,F['brown']); box(-18.2,-11.5,Y+.3,58,0,.4,stone); parapet(-18.2,-11.5,Y,58,19,stone,1.2); box(-18.3,-11.4,Y-.4,Y+.3,4.55,5.1,stone,.06); box(-11.9,-11.5,Y+.4,58,0,4.9,conc); room(-17.7,-12.0,Y+.35,.4,4.1,6,warm); [box(q-.2,q+.2,Y-.1,Y+.4,0,4.6,stone) for q in(-18,-11.7)]; box(-17.7,-12,Y+2.6,Y+3.3,.4,1.45,steel,.03); box(-17.3,-12.4,Y+5.6,Y+5.9,2.2,3.4,amber); awn(-18,-11.6,Y,3.95,brickd); who('man-in-bomber-jacket',-14.6,Y+3.9,.4,0); box(-17.2,-11.8,Y-.93,Y-.75,5.12,6.8,black,.04); text('PIZZA',-14.5,Y-1.0,5.95,1.35,glow('pz',(1,.09,.04),2.2)); put('metal-water-tower',6.5,-13.8,44,19,.6)
# ---------------------------------------------------------------- the club: glass front, LED wall, backlit crowd
cx0,cx1=-48.15,-18.65; box(cx0+.02,cx1-.42,Y+12,57.95,0,21.45,conc); box(cx0+.42,cx1-.42,Y+.05,Y+12,20,21.45,conc); box(cx0+.42,cx1-.42,Y+.05,Y+12,5.6,6.4,conc); box(cx1-.4,cx1,Y+.5,58,0,21.5,F['slate']); box(cx0,cx0+.4,Y,58,0,21.5,conc)
mid=(cx0+cx1)/2; mesh('led',[(cx0+.5,Y+7,6.5),(cx1-.5,Y+7,6.5),(cx1-.5,Y+7,19.9),(cx0+.5,Y+7,19.9)],[(0,1,2,3)],lit('wall',OUT+'led/0001.exr',1.35,344,WALL),[(0,0),(1,0),(1,1),(0,1)])
for i in range(6): x=cx0+.6+i*5.66; box(x-.32,x+.32,Y-.35,Y+.4,0,21.5,dark,.04)
for z in(9.6,13,16.4): box(cx0,cx1,Y-.05,Y+.12,z-.07,z+.07,dark)
box(cx0+.4,cx1-.4,Y,Y+.03,6.4,20,clear); box(cx0-.3,cx1+.3,Y-.6,Y+.5,20,21.9,dark,.06); box(cx0-.3,cx1+.3,Y-.7,Y+.5,5.5,6.45,dark,.06);
nf=0
for r_,(yy,n_) in enumerate(((Y+6.0,30),(Y+5.1,32),(Y+4.2,31),(Y+3.3,33),(Y+2.4,30),(Y+1.5,31),(Y+.75,26))):
    for i in range(n_):
        x=cx0+1.1+(cx1-cx0-2.2)*(i+.5*(r_%2)+rr(-.32,.32))/n_; k_=nf*7%16; nf+=1; fan(k_,x,yy+rr(-.35,.35),6.42,rr(.94,1.06),math.pi+rr(-.35,.35))
box(cx1-.47,cx1-.41,Y+.5,Y+12,6.4,20,plain('liner',(.02,.018,.026),.8))
room(cx0+1.2,cx1-13,Y+.3,.3,5.1,6,mag); [tube([(cx0+2+i*2.6,Y+5.9,.6),(cx0+2+i*2.6,Y+5.9,4.8)],.045,(mag,violet)[i%2]) for i in range(6)]; [who(n_,cx0+3.2+i*3.1,Y+3.2+(i%2)*1.2,.3,rr(-2,2)) for i,n_ in enumerate(('woman-in-streetwear','punk-rocker','woman-in-leather-jacket','man-drinking-coffee','cyberpunk-man-character'))]; box(cx1-12,cx1-1,Y+.2,Y+.5,0,5.5,black); tube([(cx1-10.5,Y,.15),(cx1-10.5,Y,4.4),(cx1-6,Y,4.4),(cx1-6,Y,.15)],.07,mag); box(cx1-10.3,cx1-6.2,Y+3.4,Y+3.6,.15,4.3,plain('hall',(.10,.03,.12),.5)); area((cx1*2-16.5)/2,Y+1.6,4.1,(1,.12,.5),260,2.4,(0,0,0),.6); box(cx1-10.3,cx1-6.2,Y,Y+3.4,.10,.16,plain('hfl',(.05,.03,.06),.18)); text('VANTA',cx1-3.1,Y-.05,3.4,1.35,glow('soft',(.35,.9,1),1.1),0,FONT,False,.02); text('VANTA',cx1+.75,Y-1.35,13.4,2.35,mag,0,FONT,True); box(cx1+.05,cx1+1.45,Y-1.28,Y-1.05,7.4,19.4,black,.05)
who('female-sci-fi-soldier',cx1-11.4,Y-1.1,.15,.2); who('biker-in-leather-vest',cx1-5.2,Y-1.1,.15,-.2)
for i in range(5): someone(cx1-13.4-i*1.35,Y-1.2-rr(0,.4),.15,1.4+rr(-.4,.4))
acs(cx0,cx1,38,56,21.5,7)
# ---------------------------------------------------------------- round arena with a wrap-around screen
ax,ay,ar=31,46,21; drum(ax,ay,ar-5.5,0,6.5,plain('lob',(.46,.30,.19),.55)); drum(ax,ay,ar-1.1,.02,.10,plain('lfl',(.30,.24,.20),.12)); [area(ax+math.cos(q_)*(ar-3),ay+math.sin(q_)*(ar-3),6.2,(1,.62,.33),190,1.6,(0,0,0),1.6) for q_ in [math.pi*1.08+i/13*math.pi*.84 for i in range(14)]]; [someone(ax+math.cos(q_)*(ar-2.6-rr(0,1.8)),ay+math.sin(q_)*(ar-2.6),.1,rr(-3,3)) for q_ in [math.pi*1.12+i/11*math.pi*.76+rr(-.05,.05) for i in range(12)]]; drum(ax,ay,ar-1,0,6.6,clear); drum(ax,ay,ar+.5,6.6,8,dark); drum(ax,ay,ar,8,25,conc); drum(ax,ay,ar+.55,11.9,18.6,dark,128); rn=160; rv=[];rf=[];ru=[]
for i in range(rn+1): q_=math.pi*.98+i/rn*math.pi*1.02; rv+=[(ax+math.cos(q_)*(ar+.85),ay+math.sin(q_)*(ar+.85),12.2),(ax+math.cos(q_)*(ar+.85),ay+math.sin(q_)*(ar+.85),18.3)]
for i in range(rn): rf.append((2*i,2*i+2,2*i+3,2*i+1)); u0,u1=(i/rn*.51+.012),((i+1)/rn*.51+.012); ru+=[(u0,0),(u1,0),(u1,1),(u0,1)]
mesh('ring',rv,rf,ad('ring',1.12),ru); drum(ax,ay,ar+1.0,18.3,18.75,dark); drum(ax,ay,ar+1.0,11.75,12.2,dark); drum(ax,ay,ar+.9,25,26.4,stone); drum(ax,ay,ar-1,26.4,31,steel,96,6)
for i in range(72):
    a=i/72*math.tau; x,y=ax+math.cos(a)*(ar+.3),ay+math.sin(a)*(ar+.3)
    if y<ay+8: tube([(x,y,8),(x,y,12)],.34,stone); tube([(x,y,18.8),(x,y,25.2)],.34,stone)
for i in range(30): a=math.pi*1.08+i/29*math.pi*.84; tube([(ax+math.cos(a)*(ar-1),ay+math.sin(a)*(ar-1),0),(ax+math.cos(a)*(ar-1),ay+math.sin(a)*(ar-1),6.6)],.09,dark)
box(16.5,45.5,Y-2.6,Y+1.6,5.3,7.6,dark,.06); panel(16.9,45.1,Y-2.66,5.55,7.35,ad('marquee',1.25)); [box(17+i*1.02,17.2+i*1.02,Y-2.5,Y-2.3,5.2,5.32,warm) for i in range(28)]; text('GARDEN ARENA',31,Y-.62,21.9,2.0,glow('chan',(1,.93,.82),1.15),0,FONT,False,.16)
for x in range(-76,92,7): area(x,Y-1.7,4.6,(1,.7,.45) if x<-44 or 12<x<50 else (.75,.7,1),70,3,(0,0,0),.5)
for i in range(9): someone(16.5+i*3.3+rr(-.5,.5),Y-3.2-rr(0,1),.15,rr(-.7,.7) if i%2 else math.pi+rr(-.6,.6))
# ---------------------------------------------------------------- office tower with a talk on the ground floor
box(53.2,92,Y+.4,58,11,44,F['glassC']); box(53.2,92,Y+12,58,0,11,conc); room(54.2,91,Y+.5,.3,10.4,9,white); [box(54.2+i*4.09-.06,54.2+i*4.09+.06,Y+.35,Y+.55,.3,10.6,dark) for i in range(10)]; box(53.2,92,Y,Y+.8,10.4,11.5,dark,.05); mesh('sl',[(59.3,Y+8,4.2),(66.7,Y+8,4.2),(66.7,Y+8,7.97),(59.3,Y+8,7.97)],[(0,1,2,3)],ad('talk',.8),[(0,0),(1,0),(1,1),(0,1)]); box(54.4,68,Y+6,Y+9,.3,.9,black); who('woman-in-jumpsuit',66.2,Y+6.4,.9,.3); [who('man-sitting-on-chair',69+(k%4)*2.4,Y+3+(k//4)*2.2,.3,1.7) for k in range(8)]; text('OPEN TALK  TONIGHT',57.3,Y-.1,10.95,.8,glow('ot',(.92,.95,1),1.0),0,FONT,False,.02); parapet(53.2,92,Y+.4,58,44,dark); acs(54,92,28,56,44,8)
# ---------------------------------------------------------------- blocks up the avenue, stepping taller
SG=[glow('s1',(1,.10,.05),2.6),glow('s2',(1,.62,.30),2.2),glow('s3',(.55,.85,1),1.9),glow('s4',(1,.16,.40),2.4)]; SIGNS=['HOTEL','ラーメン','RECORDS','酒場','PHARMACY','DUMPLINGS','カラオケ','OPTICIAN','TAILOR','薬局','BAKERY','LOCKSMITH']; ADS=[('HARBOR FM','ALL NIGHT ELECTRONIC'),('ミライ','NOODLES UNTIL 4 AM'),('KAIRO','OPTICS FOR TIRED EYES'),('SKYLINE 5','LAST TRAM 02:40'),('HALCYON','SLEEP, DELIVERED'),('夜市','NIGHT MARKET, PIER 9')]
kinds=['lime','rib','slate','grid','glass','brown','grey','gridC','brick','glassC']
for row in range(9):
    y0=64+row*44; y1=y0+37
    for q in(-1,1):
        x=11.5
        for i in range(5+row):
            w=rr(18,30); h=rr(36,58)+row*rr(6,12)+(18 if i==0 and row%2 else 0); a,b=(x,x+w) if q>0 else(-x-w,-x); k=R.choice(kinds)
            if row==0: h=(48 if q<0 else 46) if i<2 else min(h,52)
            st=h>50 and R.random()<.6; h1=h*.66 if st else h; box(a,b,y0,y1,0,h1,F[k]); parapet(a,b,y0,y1,h1,R.choice([stone,dark,conc]),1.1)
            if st: box(a+w*.15,b-w*.15,y0+4,y1-4,h1,h,F[R.choice(kinds)]); parapet(a+w*.15,b-w*.15,y0+4,y1-4,h,dark,1)
            if row<4: acs(a,b,y0,y1-4,h1,5); (R.random()<.5 and not st) and put('metal-water-tower',9,(a+b)/2,y0+8,h1,rr(0,3))
            # vertical signs hang over the avenue
            if i==0 and row<6 and not (row==1 and q>0):
                sx=q*(11.5-1.5); z=rr(12,24); c=SG[(row*2+(q>0))%4]; t=SIGNS.pop(0); jp=ord(t[0])>1000; L=len(t); sz=2.1 if jp else 2; box(sx-1.15,sx+1.15,y0-.6,y0-.35,z-L*.95,z+L*.95,black,.05); text(t,sx,y0-.68,z,sz,c,0,JP if jp else FONT,True); tube([(sx,y0-.4,z+L*.95),(sx+q*1.5,y0-.2,z+L*.95+1)],.04,steel)
            x+=w+(5 if i%2 else .5)
pw=glow('pw',(.9,.95,1),1.1)
hx0,hx1,hz0,hz1=-49.4,-23.3,26.0,48.1; box(hx0-.35,hx1+.35,60.05,63.9,hz0-.35,hz1+.35,dark,.05); panel(hx0,hx1,60,hz0,hz1,ad('hero',1.42)); truss(hx0,hx1,59.95,hz0,hz1,3)
tx0,tx1,tz0,tz1=12.2,30.2,34.6,45.4; box(tx0-.3,tx1+.3,60.05,63.9,tz0-.3,tz1+.3,dark,.05); panel(tx0,tx1,60,tz0,tz1,ad('hand',1.12)); truss(tx0,tx1,59.95,tz0,tz1,3)
panel(33,39.4,61.5,47.6,49.6,ad('clock',1.8)); box(32.8,39.6,61.55,61.9,47.4,49.8,dark); [tube([(q,61.8,44),(q,61.8,49.6)],.08,steel) for q in(33.4,39)]
box(44.2,53.05,25.05,25.75,10.4,29.0,dark,.05); panel(44.35,52.9,25.0,10.6,28.7,ad('pizza',1.05)); [tube([(44.6,25.5,z_),(53.3,30.5,z_)],.08,steel) for z_ in(12,20,28)]; [box(52.9,53.4,25.1,25.7,z_,z_+.35,steel) for z_ in(12,20,28)]
panel(-1.62+10.2,3.6+10.2,103.9,17,31,ad('boombox',1.35)) if False else None
for q,y0,z0,w_,h_ in((1,107.4,15,5.6,9.1),): box(11.5-w_-.15,11.45,y0+.05,y0+.55,z0-.15,z0+h_+.15,dark); panel(11.5-w_,11.4,y0,z0,z0+h_,ad('boombox',1.15))
for y,z,m in((132,27,warm),(220,40,warm)): box(-12,12,y,y+5,z,z+4.6,F['glassC']); box(-12,12,y-.1,y+5.1,z-.5,z,dark); None
for i in range(9): y=30+i*9; tube([(-11.5+(23*k/12),y+rr(-.3,.3),17+i*.6-math.sin(k/12*math.pi)*2.2) for k in range(13)],.035,black)
# ---------------------------------------------------------------- skyline
def flood(name,col,z0,z1,k):
    m=M(name); z_=m.n('SeparateXYZ'); m.l(m.n('NewGeometry').outputs['Position'],z_.inputs[0]); h=m.math('MINIMUM',m.math('MAXIMUM',m.math('DIVIDE',m.math('SUBTRACT',z_.outputs[2],z0),z1-z0),0),1); rib=m.math('ADD',.72,m.math('MULTIPLY',.28,m.math('SINE',m.math('MULTIPLY',z_.outputs[0],2.6)))); e=m.n('Emission'); e.inputs[0].default_value=(*col,1); m.l(m.math('MULTIPLY',rib,m.math('MULTIPLY',k,m.math('POWER',m.math('SUBTRACT',1.06,h),1.3))),e.inputs[1]); m.l(e.outputs[0],m.out.inputs[0]); return m.m
def tower(x,y,parts,k,crown=None):
    z=0
    for w,h in parts: box(x-w/2,x+w/2,y-w/2,y+w/2,z,z+h,F[k]); parapet(x-w/2,x+w/2,y-w/2,y+w/2,z+h,stone,1.4); z+=h
    return z
z=tower(118,330,[(62,48),(50,34),(38,104),(29,24)],'lime'); drum(118,330,11,z,z+14,flood('fl1',(1,.74,.42),z-2,z+16,1.5),8,9); drum(118,330,8,z+14,z+26,stone,12,3.4); drum(118,330,3.4,z+26,z+34,flood('fl2',(1,.78,.48),z+22,z+36,1.5),12,1.2); tube([(118,330,z+34),(118,330,z+74)],.55,steel); [box(118+u*8-1.4,118+u*8+1.4,330-15.4,330-14.9,z-20,z+1,flood('fl3',(1,.70,.38),z-22,z+3,1.35)) for u in(-1.3,-.65,0,.65,1.3)]
z=tower(222,345,[(46,66),(34,88)],'slate')
cz=z; tri=glow('tri',(.80,.90,1),1.5); shell=flood('shell',(.42,.50,.66),cz,cz+62,.16)
for i in range(6):
    R_=16.5-i*2.55; b_=cz+i*7.4; hh_=R_*1.55; arc=[(math.cos(math.pi*q/18)*R_,math.sin(math.pi*q/18)*hh_) for q in range(19)]
    for side in(0,1):   # one row of arches faces the river, one faces the avenue
        T=(lambda a,d_,zz:(222+a,345+d_,zz)) if side==0 else (lambda a,d_,zz:(222+d_,345+a,zz)); D_=17.1+i*.15
        v=[T(a,-D_,b_+zz) for a,zz in arc]+[T(a,D_,b_+zz) for a,zz in arc]; mesh('arch',v,[tuple(range(19)),tuple(range(37,18,-1))]+[(q,q+1,q+20,q+19) for q in range(18)],shell)
        for q in range(7-i//2):
            t_=math.pi*(q+.5)/(7-i//2); ca,sa=math.cos(t_),math.sin(t_); g_=.86-.02*i; wd=R_*.115; tip=(ca*R_*g_,sa*hh_*g_); bs=(ca*R_*(g_-.24),sa*hh_*(g_-.24)); nx,nz=-sa*wd,ca*wd
            mesh('tw',[T(bs[0]-nx,-18.2,b_+bs[1]-nz),T(bs[0]+nx,-18.2,b_+bs[1]+nz),T(tip[0],-18.2,b_+tip[1])],[(0,1,2)],tri)
drum(222,345,2.2,cz+48,cz+78,shell,8,.4)
tube([(222,345,z+66),(222,345,z+118)],.7,steel)
x,y,w=-150,340,31; box(x-w,x+w,y-w,y+w,0,50,F['glass']); lo=[(-w,-w),(w,-w),(w,w),(-w,w)]; r=w*.98; hi=[(0,-r),(r,0),(0,r),(-r,0)]; v=[(x+a,y+b,50) for a,b in lo]+[(x+a,y+b,226) for a,b in hi]; f=[];uv=[]
for i in range(4): j=(i+1)%4; f+=[(i,j,4+i),(4+i,j,4+j)]; uv+=[(0,0),(62,0),(31,176),(0,176),(31,0),(44,176)]
mesh('wt',v,f+[(4,5,6,7)],F['glassC'],uv+[(0,0)]*4); tube([(x+a,y+b,226.4) for a,b in hi+hi[:1]],.55,glow('wtc',(.75,.86,1),.8)); tube([(x,y,231),(x,y,282)],.8,steel); None
for X,Yy,H,Ww,c in((-420,780,330,54,cyan),(-262,840,440,62,cyan),(-118,900,350,44,violet),(92,900,410,50,mag),(252,850,470,64,amber),(398,790,340,54,mag),(545,820,300,60,amber),(-560,800,290,60,violet)):
    drum(X,Yy,Ww*.62,0,H*.58,F['slate'],8); drum(X,Yy,Ww*.5,H*.58,H*.86,F['grid'],8); drum(X,Yy,Ww*.36,H*.86,H,F['slate'],8,Ww*.2); tube([(X,Yy,H),(X,Yy,H+46)],1.0,steel); [drum(X,Yy,1.7,H+z_,H+z_+2.6,red,10) for z_ in(20,46)]; drum(X,Yy,Ww*.262,H*.955,H*.978,glow('cr'+str(X),(1,.80,.55) if c in(amber,mag) else (.62,.80,1),.55),8,Ww*.236)
ty=334; warmin=glow('warmin',(1,.62,.30),.30)
[box(a,b,ty,ty+30,0,9.5,stone) for a,b in((-11.45,-7.7),(-.55,.55),(7.7,11.45))]; box(-11.45,11.45,ty,ty+30,9.5,62,F['lime']); parapet(-11.45,11.45,ty,ty+30,62,stone,1.4); box(-8.6,8.6,ty+3,ty+27,62,84,F['lime']); parapet(-8.6,8.6,ty+3,ty+27,84,stone,1.2); box(-5.2,5.2,ty+6,ty+24,84,96,flood('ft',(1,.72,.40),83,99,.9)); drum(0,ty+15,5.2,96,108,stone,8,.5); tube([(0,ty+15,108),(0,ty+15,124)],.22,steel)
box(-11.6,11.6,ty-.5,ty,9.0,10.4,stone,.1); box(-7.6,7.6,ty+16,ty+16.3,0,9.4,warmin); [box(a,b,ty+1,ty+15,9.2,9.4,warmin) for a,b in((-6,-2),(2,6))]; drum_c=drum(0,0,2.3,0,.25,glow('tclock',(1,.93,.78),.9),40); drum_c.rotation_euler=(math.pi/2,0,0); drum_c.location=(0,ty-.05,15.4); part_=[tube([(0,ty-.4,15.4),(0,ty-.4,17.2)],.12,black),tube([(0,ty-.4,15.4),(1.1,ty-.4,14.8)],.14,black)]
# ---------------------------------------------------------------- street life
CARD=float(os.environ.get('CARD','8')); _cards={}
def downlight(name,col,k):
    """Shines below only: from above a street lamp is dark, also in a shop window's reflection."""
    m=M(name); e=m.n('Emission'); e.inputs[0].default_value=(*col,1); m.l(m.math('MULTIPLY',m.math('SUBTRACT',1,m.n('NewGeometry').outputs['Backfacing']),k),e.inputs[1]); m.l(e.outputs[0],m.out.inputs[0]); m.m.cycles.emission_sampling='NONE'; return m.m
def lamp(x,y,rot,c=(1,.66,.36),h=8.2):
    """The light itself is a tiny, blinding square; mirrored in a wet road it is hit or missed by luck and sparkles.
    So it only lights things, and what wet road and metal mirror is a calm panel of the same colour."""
    put('modern-led-street-light',h,x,y,.15,rot); lx,ly=x-math.sin(rot)*2.6*h/8.2,y+math.cos(rot)*-2.6*h/8.2; a=area(lx,ly,h-.3,c,620*(h/8.2)**2*LAMPK,.9,(0,0,0)) if LAMPK else None
    if CARD<=0 or not a: return
    a.visible_glossy=False; m=_cards.get(c) or _cards.setdefault(c,downlight('card%d'%len(_cards),c,CARD*LAMPK)); o=mesh('card',[(lx-.6,ly-.6,h-.33),(lx-.6,ly+.6,h-.33),(lx+.6,ly+.6,h-.33),(lx+.6,ly-.6,h-.33)],[(0,1,2,3)],m); o.visible_camera=o.visible_diffuse=o.visible_shadow=o.visible_transmission=o.visible_volume_scatter=False
for x in(-74,-53,-32,-14.5,10,31,52,73): lamp(x,6.9,math.pi,(1,.66,.36),6.9)
for i in range(9):
    for q in(-1,1): lamp(q*9.4,34+i*22,q*math.pi/2,(1,.6,.32) if i%2 else(.6,.8,1))
FPS=30; S.render.fps=FPS
bpy.context.preferences.edit.keyframe_new_interpolation_type='LINEAR'
exec(open(os.path.dirname(os.path.abspath(__file__))+'/cars.py').read())
# ---------------------------------------------------------------- street carts, New York style
def umbrella(x,y,z,r,c1,c2,n=8):
    ms=[plain('u'+str(i),c,.55) for i,c in enumerate((c1,c2))]
    for i in range(n): a0,a1=i/n*math.tau,(i+1)/n*math.tau; p=lambda a,q,h:(x+math.cos(a)*q,y+math.sin(a)*q,z+h); mesh('um',[p(a0,r,0),p(a1,r,0),p(a1,r*.5,.42),p(a0,r*.5,.42),(x,y,z+.62),p(a0,r,-.2),p(a1,r,-.2)],[(0,1,2,3),(3,2,4),(5,6,1,0)],ms[i%2])
    tube([(x,y,.9),(x,y,z+.72)],.025,steel)
menu=glow('menu',(1,.72,.36),1.3); cartw=glow('cartw',(1,.94,.84),.8)
def nycart(x,y,kind):
    hot=kind=='HOT DOGS'; L,D,H=(2.1,.95,1.0) if hot else(3.0,1.25,1.05); box(x-L/2,x+L/2,y-D/2,y+D/2,.52,.52+H*.62,steel,.04); box(x-L/2-.04,x+L/2+.04,y-D/2-.06,y+D/2+.06,.52+H*.62,.58+H*.62,steel,.02); [drum_(x+q*(L/2-.42),y-D/2-.03) for q in(-1,1)]
    top=.58+H*.62; box(x-L/2+.05,x+L/2-.05,y-D/2-.02,y-D/2+.02,.66,.52+H*.56,(red_p if hot else grn_p)); text(kind,x,y-D/2-.045,.52+H*.36,.36,cartw,0,FONT,False,.01)
    [box(x-L/2+.12+i*.46,x-L/2+.5+i*.46,y-.2,y+.24,top,top+.1,dark,.01) for i in range(int((L-.3)/.46))]; [box(x-L/2+.16+i*.17,x-L/2+.29+i*.17,y-.14,y+.16,top+.1,top+.15,bun) for i in range(int((L-.4)/.17))]
    box(x-L/2,x+L/2,y-D/2+.02,y-D/2+.04,top,top+.42,clear); [tube([(x+q*L/2,y-D/2+.03,top),(x+q*L/2,y-D/2+.03,top+(.42 if hot else 1.55))],.018,steel) for q in(-1,1)]
    if hot: umbrella(x-.35,y+.1,2.25,1.35,(.02,.09,.36),(.75,.5,.02)); area(x-.35,y-.1,2.35,(1,.78,.48),38,.9,(0,0,0))
    else:
        [tube([(x+q*L/2,y+D/2,top),(x+q*L/2,y+D/2,top+1.75)],.022,steel) for q in(-1,1)]; mesh('cn',[(x-L/2-.2,y-D/2-.75,top+1.4),(x+L/2+.2,y-D/2-.75,top+1.4),(x+L/2+.2,y+D/2+.1,top+1.8),(x-L/2-.2,y+D/2+.1,top+1.8),(x-L/2-.2,y-D/2-.75,top+1.18),(x+L/2+.2,y-D/2-.75,top+1.18)],[(0,1,2,3),(4,5,1,0)],yel_p); mesh('mb',[(x-L/2+.05,y+D/2-.03,top+.75),(x+L/2-.05,y+D/2-.03,top+.75),(x+L/2-.05,y+D/2-.03,top+1.29),(x-L/2+.05,y+D/2-.03,top+1.29)],[(0,1,2,3)],ad('menu',1.0),[(0,0),(1,0),(1,1),(0,1)]); box(x-1.0,x+1.0,y-D/2-.80,y-D/2-.76,top+1.17,top+1.62,grn_p); text('HALAL',x,y-D/2-.83,top+1.395,.42,cartw,0,FONT,False,.02); tube([(x-L/2-.2,y-D/2-.77,top+1.16),(x+L/2+.2,y-D/2-.77,top+1.16)],.02,warm); area(x,y-D/2-.2,top+1.3,(1,.78,.48),70,2.2,(0,0,0),.4)
    put('hard-cooler-box',.45,x+L/2+.5,y+.1,.15,.2)
def drum_(x,y): o=drum(0,0,.29,0,.06,black,20); o.rotation_euler=(math.pi/2,0,0); o.location=(x,y,.44); return o
red_p=plain('redp',(.42,.02,.015),.4); grn_p=plain('grnp',(.01,.16,.07),.4); yel_p=plain('yelp',(.62,.36,.015),.5); bun=plain('bun',(.5,.24,.07),.7)
def seats(x,y,n=2):
    """A small folding table, people sitting down to eat."""
    put('cafe-bistro-table',.74,x,y,.15); [box(x+q-.09,x+q+.09,y-.07,y+.07,.9,.94,R.choice([red_p,yel_p,line])) for q in(-.14,.13)]
    for i in range(n): a=i*math.pi+rr(-.25,.25); px,py=x+math.cos(a)*.82,y+math.sin(a)*.82; o=put('man-sitting-on-chair' if i%2==0 else 'old-man-sitting-on-bench',1.33,px,py,.13,a-math.pi/2); put('folding-wooden-stool',.44,px,py,.15,a)
nycart(-24.5,5.2,'HOT DOGS'); who('man-in-bomber-jacket',-24.5,6.3,.15,0); who('man-eating-a-sandwich',-26.8,3.6,.15,.5); who('woman-drinking-coffee',-22.1,3.9,.15,-.5); seats(-19.9,3.4)
nycart(35,5.2,'HALAL'); who('drone-pilot',35,6.4,.15,0); who('woman-in-raincoat',33.7,3.1,.15,math.pi+.25); who('cyberpunk-woman-character',36.4,3.0,.15,math.pi-.3); seats(40,3.5); who('man-drinking-coffee',42.5,4.2,.15,-.8)
nycart(-12.2,21.6,'HOT DOGS'); who('woman-in-streetwear',-13.2,20.2,.15,math.pi); nycart(50.5,5.2,'HOT DOGS'); who('skateboarder-character',49.4,3.7,.15,math.pi-.2); put('park-bench',.9,-47,2.6,.15,math.pi); who('old-man-sitting-on-bench',-47,2.5,.15,0); put('park-bench',.9,22,2.6,.15,math.pi)
for x in(-53.6,43): put('outdoor-vending-machine',1.95,x,Y-.6,.15,0,4)
for x in(-43.3,13.6,54.5): put('red-fire-hydrant',.85,x,20.3,.15); put('newspaper-vending-box',1.15,x+1.8,20.4,.15)
# ---------------------------------------------------------------- a handful of people going places
for n,x,y,r_ in(('walking-pedestrian-man',-55,21.6,east),('walking-pedestrian-woman',-24.5,20.9,west),('walking-pedestrian-man',12.5,21.8,west),('walking-pedestrian-woman',36,21.1,east),('walking-pedestrian-woman',-28.5,22.2,east),('walking-pedestrian-man',26.5,22.6,west),('walking-pedestrian-man',9,3.2,east),('walking-pedestrian-woman',58,3,west),('person-in-wheelchair',-32,3.1,east),('elderly-couple',5.6,5.8,2.6),('woman-holding-umbrella',-58,3.2,.4),('space-pilot-character',10.4,21.6,-1.2),('cyberpunk-man-character',-17.8,20.9,.8),('punk-rocker',-19.2,20.7,-.6),('female-skateboarder',46.3,3.4,.6)): who(n,x,y,.15,r_)
for i in range(16): q=R.choice([-1,1]); who(WALK[i%2],q*rr(8.9,10.7),30+i*8+rr(-2,2),.15,R.choice([0,math.pi]))
# ---------------------------------------------------------------- steam from the street
stk=plain('stk',(.62,.2,.03),.55)
SN,FADE=344,48
def steam(x,y,z,k,first,dens,rot=0,phase=0,tail=False,climb=0):
    # sim box: 8.6 x 3.4 x 6.5 m, its low corner 1.0 m behind, 1.7 m beside and .2 m under the pipe mouth
    v=bpy.data.volumes.new('steam'); v.filepath=STEAM.replace('####',f'{first:04d}'); v.is_sequence=True; v.frame_start=1-phase; v.frame_duration=SN; v.frame_offset=first-1; v.sequence_mode='REPEAT'; v.velocity_grid=''; o=bpy.data.objects.new('steam',v); C.objects.link(o); cr,sr=math.cos(rot)*k,math.sin(rot)*k; o.scale=(k,k,k); o.rotation_euler=(0,-climb,rot); o.location=Vector((x,y,z))-Euler((0,-climb,rot)).to_matrix()@Vector((1.0*k,1.7*k,.2*k))
    m=M(f'steam{first}-{phase}'); p=m.n('VolumePrincipled'); life=m.n('Value',name='life'); p.inputs['Color'].default_value=(.98,.98,1,1); p.inputs['Anisotropy'].default_value=.35; p.inputs['Density Attribute'].default_value=''; at=m.n('Attribute'); at.attribute_name='density'; q=m.n('SeparateXYZ'); m.l(m.n('NewGeometry').outputs['Position'],q.inputs[0])
    sq=lambda a,b:m.math('POWER',m.math('SUBTRACT',a,b),2); far=m.math('DIVIDE',m.math('SQRT',m.math('ADD',m.math('ADD',sq(q.outputs[0],x),sq(q.outputs[1],y)),sq(q.outputs[2],z))),6.0*k)
    # it evaporates with distance: solid at the mouth, wisps by five metres, never a hard rim
    keep=m.math('POWER',m.math('MAXIMUM',m.math('SUBTRACT',1,far),0),1.5); m.l(m.math('MULTIPLY',m.math('MULTIPLY',m.math('MULTIPLY',at.outputs['Fac'],keep),life.outputs[0]),dens/k),p.inputs['Density']); m.l(p.outputs[0],m.out.inputs['Volume']); v.materials.append(m.m); o['tail']=tail; o['phase']=phase; return o
sx,sy=-36.4,20.6; drum(sx,sy,.46,.1,2.9,stk,32); [drum(sx,sy,.475,z0,z0+.36,line,32) for z0 in(.55,1.3,2.05)]; drum(sx,sy,.7,.1,.3,dark,32); drum(sx,sy,.5,2.86,2.96,dark,32); K_,DN,CL=[float(q) for q in os.environ.get('STEAMLOOK','1.25,1.5,.42').split(',')]; [steam(sx,sy,2.90,K_,44+SN*q,DN,0,0,bool(q),CL) for q in(0,1)]; aim=lambda p,q:(Vector(q)-Vector(p)).to_track_quat('-Z','Y').to_euler(); mid_=(sx+2,sy,5.6); L1,L2=[float(q) for q in os.environ.get('STEAMLAMP','900,420').split(',')]; glowers=[area(*p,c_,e_,z_,aim(p,mid_)) for p,c_,e_,z_ in(((sx+5.5,Y-.6,13),(.92,.93,1),L1,1.2),((sx+7.5,sy-5.5,7),(1,.70,.42),L2,1.0))]
drum(5.9,71,.42,.0,.04,dark,24); [steam(5.9,71,.05,.72,44+SN*q,2.2,0,172,bool(q)) for q in(0,1)]
def vapour(f):
    for o in puffs:
        u=(f-1+o['phase'])%SN; w_=min(1,(u+1)/FADE); w_=w_*w_*(3-2*w_); o.hide_render=bool(o['tail']) and u>=FADE; o.data.materials[0].node_tree.nodes['life'].outputs[0].default_value=1-w_ if o['tail'] else w_
# ---------------------------------------------------------------- night
w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; t=w.node_tree; bg=t.nodes['Background']; g=t.nodes.new('ShaderNodeValToRGB'); tc=t.nodes.new('ShaderNodeTexCoord'); sp=t.nodes.new('ShaderNodeSeparateXYZ'); t.links.new(tc.outputs['Generated'],sp.inputs[0]); t.links.new(sp.outputs[2],g.inputs[0]); e=g.color_ramp.elements; e[0].position=0; e[0].color=(.10,.045,.12,1); e[1].position=.55; e[1].color=(.004,.007,.018,1); q=e.new(.16); q.color=(.022,.032,.075,1); t.links.new(g.outputs[0],bg.inputs[0]); bg.inputs[1].default_value=.55
if TIME=='night': area(-60,-30,60,(.35,.55,1),4200,60,(.7,0,-.5)); area(80,-20,50,(1,.35,.6),2600,50,(.7,0,.6))
else:
    # dusk: the sun has just gone down behind Manhattan, at the far end of the avenue. day: it stands behind the viewer's left shoulder
    P_={'dusk':dict(ramp=((0,(1.25,.46,.16)),(.07,(1.02,.34,.17)),(.17,(.52,.21,.27)),(.30,(.17,.13,.32)),(.48,(.05,.075,.25)),(1,(.018,.032,.13))),k=.62,cloud=((1.15,.36,.22),.62),low=(1.9,.80,.24),sun=None,fills=((-60,-30,60,(.45,.55,1),1800,60,(.7,0,-.5)),)),
        'day':dict(ramp=((0,(.60,.72,.82)),(.07,(.42,.60,.82)),(.20,(.20,.40,.76)),(.45,(.10,.23,.52)),(1,(.06,.15,.40))),k=.92,cloud=((1.15,1.12,1.08),.85),low=(.9,.86,.78),sun=((.74,.44,-.51),(1,.90,.74),5.2),fills=())}[TIME]
    [e.remove(e[-1]) for _ in range(len(e)-2)]; e[0].position,e[0].color=0,(*P_['ramp'][0][1],1); e[1].position,e[1].color=1,(*P_['ramp'][-1][1],1)
    for p_,c_ in P_['ramp'][1:-1]: q=e.new(p_); q.color=(*c_,1)
    N=lambda k,**kw:(lambda x:([setattr(x,a_,b_) for a_,b_ in kw.items()],x)[1])(t.nodes.new('ShaderNode'+k)); L_=t.links.new
    def mth(op,a_,b_=None):
        x=N('Math',operation=op)
        for i_,v_ in enumerate((a_,b_)):
            if v_ is None: continue
            if isinstance(v_,(int,float)): x.inputs[i_].default_value=v_
            else: L_(v_,x.inputs[i_])
        return x.outputs[0]
    gen=N('NewGeometry').outputs['Incoming']; dv=N('SeparateXYZ'); L_(gen,dv.inputs[0]); X_,Y_,Z_=[mth('MULTIPLY',o_,-1) for o_ in dv.outputs]   # where this bit of sky lies
    up=mth('MAXIMUM',Z_,0); L_(up,g.inputs[0])
    # clouds: a flat sheet of noise high above, seen in perspective, thinning toward the zenith
    cv=N('CombineXYZ'); den=mth('ADD',up,.13); L_(mth('DIVIDE',X_,den),cv.inputs[0]); L_(mth('MULTIPLY',mth('DIVIDE',Y_,den),1.7),cv.inputs[1]); cn=N('TexNoise'); cn.inputs['Scale'].default_value=.85; cn.inputs['Detail'].default_value=9; cn.inputs['Roughness'].default_value=.56; cn.inputs['Distortion'].default_value=.35; L_(cv.outputs[0],cn.inputs[0]); cr_=N('MapRange',interpolation_type='SMOOTHSTEP'); cr_.inputs[1].default_value,cr_.inputs[2].default_value=.50,.74; L_(cn.outputs[0],cr_.inputs[0])
    mx=N('MixRGB'); L_(mth('MULTIPLY',cr_.outputs[0],P_['cloud'][1]),mx.inputs[0]); L_(g.outputs[0],mx.inputs[1]); mx.inputs[2].default_value=(*P_['cloud'][0],1)
    # the glow where the sun is or was
    gl=mth('MULTIPLY',mth('POWER',mth('MAXIMUM',Y_,0),9),mth('POWER',mth('SUBTRACT',1,up),7)); ad_=N('MixRGB',blend_type='ADD'); L_(mth('MULTIPLY',gl,.75 if TIME=='dusk' else .12),ad_.inputs[0]); L_(mx.outputs[0],ad_.inputs[1]); ad_.inputs[2].default_value=(*P_['low'],1); L_(ad_.outputs[0],bg.inputs[0]); bg.inputs[1].default_value=P_['k']
    [area(*q_) for q_ in P_['fills']]
    if P_['sun']: d_,c_,k_=P_['sun']; l=bpy.data.lights.new('sun','SUN'); l.energy=k_; l.color=c_; l.angle=.012; o=bpy.data.objects.new('sun',l); o.rotation_euler=Vector(d_).to_track_quat('-Z','Y').to_euler(); C.objects.link(o)
log('scene',len(bpy.data.objects),'objects')
# no two walls may share a plane: they would take turns showing, which reads as a flickering window
for i_,o_ in enumerate(q for q in bpy.data.objects if q.type=='MESH' and q.name.split('.')[0] in('box','drum','arch') and not q.animation_data): o_.location=(o_.location.x+(i_*37%101)*.0001,o_.location.y+(i_*53%103)*.0001,o_.location.z+(i_*71%107)*.0001)
if 'CHECK' in os.environ: bpy.context.view_layer.update(); exec(open('coplanar.py').read()); sys.exit()
# ---------------------------------------------------------------- camera and render
VS={'corner':((-1.5,2.1,2.0),(-20,27.5,6.2),24,0,0),'carts':((13.2,-.9,2.05),(23,8.5,1.75),30,0,0),'steam':((-3.2,8.5,2.2),(-10.2,27,5.4),30,0,0),'boards':((-2,8,9),(-14,60,31),26,0,0),'club':((-24,-2.5,11.8),(-26.3,30,12.6),32,0,0)}
WIN=[float(q) for q in os.environ.get('WIN','1,-47,15,21,.066').split(',')]; VS['window']=(tuple(WIN[:3]),(WIN[0],0,WIN[2]),WIN[3],0,WIN[4]); views=VIEW.split(','); c=bpy.data.objects.new('cam',bpy.data.cameras.new('cam')); C.objects.link(c); S.camera=c; c.data.clip_end=3000; c.data.clip_start=.05
def look(v): V=VS[v]; c.location=V[0]; c.rotation_euler=(Vector(V[1])-Vector(V[0])).to_track_quat('-Z','Y').to_euler(); c.data.lens=V[2]; c.data.shift_y=V[4]
look(views[0])
S.render.engine='CYCLES'; pr=bpy.context.preferences.addons['cycles'].preferences
for kind in('OPTIX','METAL'):
    try: pr.compute_device_type=kind; pr.get_devices(); break
    except TypeError: continue
[setattr(d,'use',d.type==pr.compute_device_type) for d in pr.devices]; log('cards',[d.name for d in pr.devices if d.use]); y_=S.cycles; y_.device='GPU'; y_.samples=SPP; y_.use_denoising=True; y_.use_adaptive_sampling=True; y_.adaptive_threshold=float(os.environ.get('NOISE','.012')); y_.use_animated_seed='SAMESEED' not in os.environ; y_.max_bounces=7; y_.diffuse_bounces=2; y_.glossy_bounces=4; y_.transparent_max_bounces=12; y_.volume_bounces=2; y_.sample_clamp_direct,y_.sample_clamp_indirect=map(float,os.environ.get('CLAMPS','8,3').split(',')); y_.volume_step_rate=3 if hasattr(y_,'volume_step_rate') else 1; y_.caustics_reflective=y_.caustics_refractive=False
for ac in bpy.data.actions:
    if ac.name.startswith(('Object','lights','drive')) : continue
    try:
        for bag in ac.layers[0].strips[0].channelbags:
            for fc in bag.fcurves:
                if len(fc.keyframe_points)>40 or 'default_value' in fc.data_path: [setattr(q,'interpolation','LINEAR') for q in fc.keyframe_points]; fc.modifiers.new('CYCLES')
    except (AttributeError,IndexError): pass
S.render.use_motion_blur=True; S.render.motion_blur_shutter=1.0; S.frame_set(FRAME if 'FRAME' in globals() else 1); S.render.resolution_x=W; S.render.resolution_y=round(W*9/16); S.view_layers[0].use_pass_mist=True; S.world.mist_settings.start=70; S.world.mist_settings.depth=1200; S.world.mist_settings.falloff='LINEAR'; im=S.render.image_settings
if hasattr(im,'media_type'): im.media_type='MULTI_LAYER_IMAGE'
im.file_format='OPEN_EXR_MULTILAYER'; im.color_depth='16'; S.render.use_persistent_data=len(FRAMES)>1
S.render.use_persistent_data=len(FRAMES)>1 or len(views)>1
# several frames of one view, or one view per frame: "window,club" with 60-140 means window at 60 and club at 140
jobs=[(views[0],f) for f in range(FRAMES[0],FRAMES[1]+1,int(os.environ.get('EVERY','1')))] if len(views)==1 and len(FRAMES)>1 else list(zip(views,FRAMES if len(FRAMES)==len(views) else FRAMES[:1]*len(views)))
RAW=os.environ.get('RAWDIR',OUT); os.makedirs(RAW,exist_ok=True); name=lambda pre,v_,F_:RAW+(f'{pre}-{v_}-{F_:03d}.exr' if len(views)==1 and len(FRAMES)>1 else f'{pre}-{v_}.exr')
# the steam is its own layer: cleaned together with the city, thin vapour over lit windows turns to blobs
puffs=[o for o in bpy.data.objects if o.type=='VOLUME']; [setattr(o,'hide_render',True) for o in puffs+glowers]
if 'CROP' in os.environ:   # only a part of the picture, given in pixels of a 1920 wide frame, for tests
    q=[float(v)/(1920 if i%2==0 else 1080) for i,v in enumerate(os.environ['CROP'].split(','))]; B=S.render; B.use_border=True; B.use_crop_to_border='PART' not in os.environ; B.border_min_x,B.border_max_x,B.border_min_y,B.border_max_y=q[0],q[2],1-q[3],1-q[1]
have=lambda p:'RESUME' in os.environ and os.path.exists(p) and os.path.getsize(p)>9999
for v_,F_ in jobs:
    if have(name('raw',v_,F_)): continue
    look(v_); S.frame_set(F_); show(F_); S.render.filepath=name('raw',v_,F_); bpy.ops.render.render(write_still=True); log('rendered',v_,W,F_)
jobs=[j for j in jobs if j[0]!='club' and 'NOSTEAM' not in os.environ]
if jobs:
    from bpy_extras.object_utils import world_to_camera_view as wc
    for o in bpy.data.objects: o.is_holdout=o.type!='VOLUME'
    [setattr(o,'hide_render',False) for o in puffs+glowers]; S.render.film_transparent=True; S.view_layers[0].use_pass_mist=False; y_.samples=max(256,SPP*2); y_.adaptive_threshold=.006; y_.volume_bounces=4; y_.denoising_input_passes='RGB'; y_.denoising_prefilter='NONE'
    P=[(x_,y1_,z_) for x_ in(sx-2.2,sx+7.8) for y1_ in(sy-1.8,sy+1.8) for z_ in(2.6,11)]+[(x_,y1_,z_) for x_ in(4.8,10.4) for y1_ in(69.6,72.4) for z_ in(0,4.4)]
    for v_,F_ in jobs:
        if have(name('rawst',v_,F_)): continue
        look(v_); S.frame_set(F_); show(F_); vapour(F_); bpy.context.view_layer.update(); Q=[q for q in(wc(S,c,Vector(p_)) for p_ in P) if q.z>0]; B=S.render; B.use_border=True; B.use_crop_to_border=False
        B.border_min_x,B.border_max_x=max(0,min(q.x for q in Q)-.01),min(1,max(q.x for q in Q)+.01); B.border_min_y,B.border_max_y=max(0,min(q.y for q in Q)-.01),min(1,max(q.y for q in Q)+.01)
        if not Q or B.border_max_x-B.border_min_x<.01 or B.border_max_y-B.border_min_y<.01: continue   # no steam in this view
        B.filepath=name('rawst',v_,F_); bpy.ops.render.render(write_still=True); log('steam layer',v_,W,F_)
