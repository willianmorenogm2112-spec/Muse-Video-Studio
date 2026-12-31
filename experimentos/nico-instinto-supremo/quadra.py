from pathlib import Path
import json
from scipy.ndimage import gaussian_filter1d
import sys,subprocess,wave
import numpy as np
from math import sin,cos,pi
import cv2
from scipy.interpolate import PchipInterpolator,CubicSpline

import skia

INK=0x141329
HAIR=0x1A1934
SKIN=0xFFB67B
SHADE=0xC76652
GOLD=0xFFB51F
CYAN=0x52FFEE
WHITE=0xFFF8EB
def paint(color,w=0):
    return skia.Paint(Color=0xff000000|color,AntiAlias=True,
        Style=skia.Paint.kStroke_Style if w else skia.Paint.kFill_Style,
        StrokeWidth=w,StrokeCap=skia.Paint.kRound_Cap,StrokeJoin=skia.Paint.kRound_Join)
def path(col,pts,w=0):
    p=skia.Path()
    p.moveTo(*pts[0])
    for q in pts[1:]:
        if len(q)==2:p.lineTo(*q)
        elif len(q)==4:p.quadTo(*q)
        else:p.cubicTo(*q)
    if col is not None:
        p.close()
        canvas.drawPath(p,paint(col))
    if w:canvas.drawPath(p,paint(INK,w))
def line(col,w,*pts):
    p=skia.Path()
    p.moveTo(*pts[0])
    for q in pts[1:]:
        if len(q)==2:p.lineTo(*q)
        else:p.quadTo(*q)
    canvas.drawPath(p,paint(col,w))
def oval(col,x,y,rx,ry,w=0):
    rect=skia.Rect.MakeXYWH(x-rx,y-ry,rx*2,ry*2)
    canvas.drawOval(rect,paint(col))
    if w:canvas.drawOval(rect,paint(INK,w))
def vec(x,y):return np.array([x,y],float)
def axis(a):return vec(cos(a*pi/180),sin(a*pi/180))
def smooth(t,a,b):
    u=max(0,min(1,(t-a)/(b-a)))
    return u*u*(3-2*u)


from movimento import articula
from functools import lru_cache
A=0x56FAFF
W=0xFFFFFF
Y=0xFFD532
S=0xFFB481
D=0xCA5F51
B=0x1255E9
I=0x131333
@lru_cache(None)
def font(n):return skia.Font(skia.Typeface.MakeFromFile('C:/Windows/Fonts/ariblk.ttf'),n)
def text(z,x,y,n,c=W,w=0):
    fn=font(n)
    x-=fn.measureText(z)/2
    if w:canvas.drawString(z,x,y+3,fn,paint(I,w))
    canvas.drawString(z,x,y,fn,paint(c))
def box(x,y,w,h,c):canvas.drawRect(skia.Rect.MakeXYWH(x,y,w,h),paint(c))
def glow(x,y,r,c,a=180):
    canvas.drawCircle(x,y,r,skia.Paint(Shader=skia.GradientShader.MakeRadial((float(x),float(y)),float(r),[(a<<24)|c,c])))
def trans(x,y,z=1,a=0):
    canvas.save()
    canvas.translate(x,y)
    canvas.rotate(a)
    canvas.scale(z,z)
def end():canvas.restore()
def ball(x,y,r,spin):
    trans(x,y,r/100,spin)
    oval(0x8F174B,0,0,100,100,5)
    oval(0xF32D44,-6,-9,92,88)
    path(0xFF704B,[(-82,-37),(-44,-118,53,-73),(-32,-67,-82,-37)])
    line(I,5,(-98,-12),(-28,43,92,34))
    line(I,5,(-26,-95),(48,-31,1,98))
    line(0xFFCA83,6,(-76,-48),(-59,-70,-31,-80))
    path(W,[(-50,-13),(-12,-40),(-22,-16),(8,-21),(-29,10),(-22,-11)])
    end()
def court(t):
    night=smooth(t,220,289)
    canvas.drawPaint(skia.Paint(Shader=skia.GradientShader.MakeLinear([(0,0),(0,880)],[0xff100D45 if night>.65 else 0xff2175ED,0xff8A71EF if night>.65 else 0xffF8E6A7])))
    glow(134,290,390,0xFCE5AA if not night else B)
    for j in range(13):
        x=(j*123+t*.15)%1400-330
        y=370+115*sin(54*j)
        box(x,y,132,445,0x7F9CD3 if not night else 0x394699)
        box(x,y,13,445,0xF6CCC4 if not night else 0x6C7BC5)
        for k in range(3):
            for h in range(5):box(x+24+34*k,y+20+h*45,23,29,0x465993)
    for i in range(3):
        box(-380,515+83*i,1550,95,0x31264F)
        for j in range(21):
            x=j*68-315+i*19
            y=536+83*i+7*sin(j+t*.13+i)
            skin=[S,0xB86143,0xFFE1BE][(i+j)%3]
            col=[Y,0xE85071,A,0xAD8FFF][(i*2+j)%4]
            line(col,35,(x,y+24),(x,y+69))
            for d in (-1,1):line(skin,10,(x+d*17,y+42),(x+d*30,y+10+19*sin(t*.14+j*2)))
            oval(I,x,y,30,32)
            if j%3==0:oval(I,x+19,y-26,14,14)
            oval(skin,x,y+5,25,22)
            path(0x4C2540 if j%2 else I,[(x-27,y-2),(x-17,y-29),(x+19,y-26),(x+25,y-3),(x+5,y-12),(x+1,y-5),(x-12,y-11)])
            for d in (-1,1):oval(I,x+10*d,y+3,3,5)
            oval(I,x,y+16,6,5)
    box(-440,755,1690,67,I)
    for j in range(-5,13):
        x=j*88
        path(Y if j%3 else A,[(x,765),(x+42,765),(x+64,788),(x+42,812),(x,812),(x+21,788)])
    box(-440,822,1730,910,0xB45C82 if not night else 0x38277B)
    for i in range(10):
        y=825+i*i*8
        line(0xE79486 if not night else 0x573BAB,3,(-390,y),(1150,y))
    for x in (-220,950):line(W,12,(360+(x-360)*.36,823),(x,1500))
    canvas.drawOval(skia.Rect.MakeXYWH(-65,930,850,242),paint(0xFFC89A,12))
    if night:glow(360,1000,492,B,182)
def eye(power,op,side,reflect=False):
    if op<.08:
        line(I,7,(-37,4),(0,23,37,1))
        return
    canvas.save()
    canvas.scale(1,op)
    oval(W,0,1,35,31,4)
    oval(0x132054,2,3,23,29)
    oval(A if power else 0x1180AC,2,10,19,20)
    oval(I,2,0,12,20)
    line(W,3,(-11,18),(1,28,12,18))
    oval(W,-8,-12,7,8)
    oval(W,12,7,3,3)
    if reflect:
        for j in range(5):
            ang=j*1.257+t*.013
            ball(13*cos(ang),13*sin(ang),2+3*smooth(t,335,379),j*18)
    line(I,7,(-38,-22),(-4,-40,35,-18),(42,-25))
    end()
def face(pow,op,turn):
    for sign in (-1,1):oval(S,sign*111,19,23,28,5)
    path(S,[(-114,-62),(-109,53,-73,74),(-27,103,0,107),(85,87,103,47),(117,-66),(0,-107)],6)
    path(D,[(-102,40),(-4,132,95,29),(109,-20),(102,54,77,71),(44,96,0,104),(-85,74,-102,40)])
    line(0xFFE6A4,4,(-107,2),(-102,47,-82,57))
    trans(turn,0)
    for sign in (-1,1):
        trans(sign*51,13,1,sign*(-9 if pow else 0))
        eye(pow,op,sign)
        line(I,8,(-31*sign,-30 if pow else -49),(28*sign,-55 if pow else -43))
        for j in range(3):line(0xE77B6D,3,(sign*(10+j*7),41),(sign*(15+j*7),34))
        end()
    line(D,3,(-3,40),(-6,45),(1,46))
    if t<216:oval(I,0,69,12,9+4*sin(t*.13))
    else:line(I,4,(-19,68),(0,68+16*smooth(t,646,700),21,65))
    end()
    base=0x69B9FA if pow else 0x27254B
    light=0xE7FFFF if pow else 0x57538A
    top=0xFFFFFF if pow else 0x918CC4
    oval(base,0,-83,127,63,5)
    for i in range(11):
        ang=pi+i*pi/10
        x=103*cos(ang)
        y=-43+68*sin(ang)
        dx=(71+22*sin(i*39))*cos(ang)+31+32*sin(1.9*i)
        dy=(55+37*sin(i*23))*sin(ang)+7*sin(t*.13+i)-pow*(41+28*sin(i*28)+9*sin(i*31+t*.13))
        path(base,[(x-36,y+15),(x+dx,y+dy),(x+43,y+42)],5)
        path(light,[(x-18,y+6),(x+dx*.91,y+dy*.93),(x+11,y)])
    path(base,[(-119,18),(-150,-92,-60,-114),(29,-172,127,-88),(148,-25),(117,-45),(108,14),(58,-49),(68,-17),(12,-56),(-5,-6),(-22,-44),(-84,-13),(-70,-43)],5)
    path(light,[(-113,-43),(-86,-131,3,-110),(75,-126),(46,-96),(110,-72),(33,-79),(2,-35),(-10,-73),(-82,-44),(-62,-69)])
    line(top,6,(-87,-80),(-48,-111,-6,-98))
    path(Y,[(70,-46),(108,-70),(114,-59),(81,-36)],3)
def limb(a,b,c,w):
    line(I,w+8,a,b)
    line(c,w,a,b)
    line(0xFFDA97 if c==S else 0x58609A,4,a+vec(-w*.29,0),b+vec(-w*.29,0))
def aura(x,y):
    glow(x,y-188,503,0x008BFF,249)
    for i in range(24):
        k=i%2*2-1
        a=(i*83+t*6)%350
        xx=x+k*(148+48*sin(i+t*.1))
        yy=y+129-a
        path(0x217BF9 if i%3 else A,[(xx,yy),(xx+k*97,yy-128,xx+k*28,yy-207),(xx+k*22,yy-125,xx-k*68,yy-50)])
    glow(x,y-209,294,A)
def pose(x,y,lean,lift,op,pow,arm,turn):
    hip=vec(x,y)
    ax=axis(lean-90)
    sh=hip+ax*142
    side=axis(lean)
    if pow:
        aura(x,y)
        for i in range(9):
            q=i*2.38
            xx=x+sin(q)*(184+54*sin(i+t*.08))
            yy=y-195+cos(q)*316
            line(A,6,(xx,yy),(xx+22,yy-44),(xx+4,yy-39),(xx+33,yy-89))
            line(W,2,(xx,yy),(xx+22,yy-44),(xx+4,yy-39),(xx+33,yy-89))
    oval(0x28214D,360,1045,204-lift*.41,23)
    for d in [-1,1]:
        ankle=vec(360+118*d+lift*.46,1010-lift*(.95+d*.36))
        start=hip+vec(d*35,0)
        knee,ankle=articula(start,ankle,127,117,-d)
        limb(start,knee,0x302E62,63)
        limb(knee,ankle,0x21244D,41)
        line(Y,6,start+vec(d*21,0),knee+vec(d*17,0))
        trans(*ankle,1,8*d+lift*.12)
        canvas.scale(d,1)
        path(0xF54141,[(-21,-16),(23,-20),(37,2),(75,10,65,33),(-25,32)],5)
        line(W,9,(-19,25),(60,25))
        line(W,4,(18,-3),(31,7))
        end()
    trans(*hip,1,lean)
    path(Y,[(-68,10),(-57,-159),(0,-181,61,-154),(73,6),(0,29,-68,10)],6)
    path(0xF4852D,[(49,-135),(66,4),(-57,10),(35,-24),(0,-28),(46,-50)])
    text('7',0,-25,83,I)
    line(W,5,(-55,-17),(-49,-112))
    end()
    for d in (-1,1):
        a=sh+side*d*49
        b=a+axis(90-d*(27+arm)+lean*.7)*83
        c=b+axis(90+d*(10+arm*.28)+lean*.48)*75
        limb(a,b,S,40)
        limb(b,c,S,35)
        limb(a,a*.46+b*.54,0x333564,53)
        oval(S,*c,25,26,4)
        for i in range(3):line(D,3,c+vec(-11+9*i,5),c+vec(-11+9*i,17))
        line(A,12,b*.22+c*.78,b*.15+c*.85)
    breeze=25*sin(t*.12)
    path(A,[sh+vec(0,-32),sh+vec(173,-48+breeze),sh+vec(252,-90+breeze),sh+vec(198,1+breeze),sh+vec(5,12)],4)
    line(0x0088A3,45,sh-side*60,sh+side*60)
    line(A,29,sh-side*60-vec(0,7),sh+side*60-vec(0,7))
    trans(*(sh+axis(-90+lean*.64)*120),1.09,lean*.46+3*sin(t*.066))
    face(pow,op,turn)
    end()

keys=np.array([
[0,360,807,1,0,2,0],[96,360,799,-2,0,2,0],[130,358,820,-5,0,28,-6],[167,360,800,4,0,13,4],[210,360,795,0,0,7,0],
[259,360,820,0,0,-13,0],[374,360,825,0,0,-15,0],[394,360,781,0,0,34,0],[432,360,796,0,0,8,0],
[451,342,834,-8,0,18,0],[462,417,808,25,0,57,-7],[477,414,800,20,0,47,-7],
[488,304,820,-29,0,33,8],[501,299,825,-24,0,23,8],[516,374,902,11,0,54,-7],
[527,395,881,18,0,49,-7],[545,316,653,-23,151,66,9],[557,337,675,-14,131,73,8],[574,374,880,4,0,57,0],
[590,405,827,30,0,47,-9],[602,414,815,24,0,29,-7],[631,360,788,-4,0,0,0],[652,360,801,0,0,3,0],[719,360,793,-2,0,-1,2]])
curve=PchipInterpolator(keys[:,0],keys[:,1:])
def rays(k):
    for j in range(57):
        a=j*137
        p=vec(360,573)
        q=axis(a)
        r=238+(j*132-t*12)%330
        path(W if j%3 else A,[p+q*r,p+q*943,p+axis(a+k)*940])
def shot(t0):
    global canvas,t
    t=t0
    surf=skia.Surface(720,1280)
    canvas=surf.getCanvas()
    canvas.clear(0xff1B144F)
    x,y,lean,lift,arm,turn=curve(t)
    op=1-smooth(t,236,265)+smooth(t,327,345)
    pow=int(t>=378)
    if t<100:
        trans(360,640,1.23+.002*t,-6+10*t/100)
        canvas.translate(-360,-640)
        court(t)
        for i in range(5):
            xx=104+i*128
            trans(xx,867,.36,(-1)**i*7)
            oval(I,0,-340,130,132)
            oval(S,0,-319,111,99)
            for d in (-1,1):
                oval(I,d*43,-320,13,22)
                line(I,12,(d*23,-344),(d*81,-369))
                line(I,48,(d*44,-85),(d*75,59))
            box(-81,-227,162,156,0xD8395A)
            text(str(i+1),0,-101,103)
            line(S,37,(59,-183),(125,-370+110*smooth(t,0,22)))
            end()
        end()
        rays(.65)
        for j in range(5):
            k=max(0,t-j*6)/87
            a=1/(1.15-.91*k)
            xx=360+(j-2)*105*a
            yy=751+(j%3*98-177)*a-72*k
            ball(xx,yy,43*a,t*5+j*42)
    elif t<312:
        z=1.02+.002*(t-100) if t<173 else 1.85+.004*(t-173) if t<234 else 2.48+.021*(t-234)
        trans(360,640,z,6*cos(t*.033) if t<230 else 0)
        canvas.translate(-360,-(649 if t<173 else 559))
        court(t)
        pose(x,y,lean,lift,op,0,arm,turn)
        end()
        if t<173:
            for j in range(5):
                a=j*1.257+t*.002
                r=495-(t-100)*2.94
                ball(360+cos(a)*r,595+sin(a)*r*1.19,120-.74*(t-100),2*t+j*50)
        if t>=234:
            canvas.drawPaint(skia.Paint(Color=(int(117*smooth(t,233,298))<<24)|0x111650))
            glow(360,555,330,0x51FBFF,int(60*smooth(t,272,311)))
    elif t<378:
        canvas.clear(0xffC76A63)
        trans(360,621,8.55+.088*(t-312),-8)
        eye(1,op,1,True)
        line(I,7,(-48,-43),(44,-31))
        end()
        glow(360,600,511,A,int(175*smooth(t,345,378)))
        if t>360:rays(.8)
    else:
        z,cy,tilt=(1.55-.55*smooth(t,378,417),615,5*sin(t*.17)) if t<448 else (1.19,668,-9) if t<504 else (1.07,688,7) if t<538 else (.93,608,-6) if t<575 else (1.17,630,9) if t<620 else (1.42+.72*smooth(t,620,719),565,2)
        trans(360,640,z,tilt)
        canvas.translate(-360,-cy)
        court(t)
        for j in range(13):
            a=j*2.4
            line(I,4,(360,1032),(360+142*cos(a),1032+41*sin(a)),(331+189*cos(a),1032+65*sin(a)),(360+360*cos(a),1032+99*sin(a)))
        if 454<t<605:
            for lag in (9,5):
                canvas.saveLayerAlpha(None,37)
                X,H,L,J,M,U=curve(t-lag)
                pose(X,H,L,J,op,0,M,U)
                end()
        pose(x,y,lean,lift,op,pow,arm,turn)
        end()
        for j in range(65):
            a=j*137.5
            px=360+sin(a)*(178+21*(j%9))
            py=1230-(j*73+t*(6+j%6))%1380
            line(A if j%2 else W,2+j%4,(px,py),(px+sin(a)*12,py+j%65))
        if t<418 or 449<t<609:rays(.73)
        for j,(hit,yy,d) in enumerate([(464,560,1),(490,606,-1),(517,414,1),(550,915,-1),(591,550,1)]):
            h=(t-hit)/14
            if abs(h)>1.14:continue
            bx=360+d*h*562
            by=yy+98*h
            if j!=3:
                by-=206+67*d*h
            else:by+=72
            if j in (0,1,4):
                bx=360-d*(151+226*h+131*h*h)
                by=484+175*h

            for i in (3,2,1):
                canvas.saveLayerAlpha(None,52)
                ball(bx+i*d*24 if j in (0,1,4) else bx-i*d*58,by-12*i,max(1,52+52*h),t*11-i*17)
                end()
            ball(bx,by,max(1,70+69*h),t*11)
        if 378<=t<418:
            radius=18*(t-378)
            canvas.drawCircle(360,651,radius,paint(W,5))
            canvas.drawCircle(360,651,radius+24,paint(A,12))
        if t<390:glow(360,591,1330,W,int(252*(390-t)/12))
    for a,b,z in [(0,39,'CINCO BOLAS'),(39,101,'NA SUA DIREÇÃO!'),(106,153,'SÓ SOBROU VOCÊ'),(153,230,'NA QUEIMADA'),(249,303,'FECHA OS OLHOS'),(351,382,'INSTINTO'),(382,447,'SUPREMO!'),(605,659,'ELE DESVIOU'),(659,709,'DE TODAS!')]:
        if a<=t<b:
            trans(360,1053,1+.1*sin(min(1,(t-a)/12)*pi),-3 if a==382 else 0)
            n=min(99 if a==382 else 74,int(1050/len(z)))
            while font(n).measureText(z)>633:n-=1
            text(z,0,0,n,A if a in (351,382) else Y if a in (0,153,659) else W,14)
            end()
    return surf.makeImageSnapshot().toarray(colorType=skia.ColorType.kBGRA_8888_ColorType)[:,:,:3].copy()
if __name__=='__main__':
    if 'preview' in sys.argv:
        pics=[cv2.resize(shot(t),(144,256),interpolation=cv2.INTER_AREA) for t in [28,84,148,185,265,317,355,403,465,491,516,549,592,642,701]]
        cv2.imwrite('previa.jpg',np.vstack([np.hstack(pics[j:j+5]) for j in range(0,15,5)]))
    else:
        with subprocess.Popen('ffmpeg -y -loglevel error -f rawvideo -s 720x1280 -pix_fmt bgr24 -r 60 -i - -i mix.wav -c:v libx264 -crf 15 -preset veryfast -pix_fmt yuv420p -c:a aac -b:a 192k -movflags +faststart Instinto-Supremo.mp4'.split(),stdin=subprocess.PIPE) as p:
            for t in range(720):p.stdin.write(shot(t).tobytes())
        assert p.returncode==0

