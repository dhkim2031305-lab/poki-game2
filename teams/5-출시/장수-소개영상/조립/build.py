#!/usr/bin/env python3
"""장수 오프닝 영상 조립기 (G2 출시팀, EDD2-47)
사용: python3 build.py <나라키> <ko|en> <출력폴더> [--w 1920] [--fonts 폰트폴더]
- 장면 그림이 있으면 씀: teams/2-디자인/gpt-art/g2-opening/<나라>/scene1|3|4.png  (없으면 자리표시 = 애니매틱)
- 싸움 장면(⑤ 22~27초)이 있으면 씀: teams/3-개발/녹화/<나라>-skill.mp4 (5초, 없으면 스킬 그림 자리표시)
- 목소리가 있으면 씀: 장수-소개영상/목소리/<나라>-<lang>-<cue번호 2자리>.wav  (없으면 효과음만)
- 자막은 굽지 않음(개발팀 규격). 단 --sub 를 주면 검토용으로 화면에 그림
"""
import sys,os,json,math,random,subprocess,re,argparse,glob
from PIL import Image,ImageDraw,ImageFont,ImageEnhance
ap=argparse.ArgumentParser();ap.add_argument('key');ap.add_argument('lang');ap.add_argument('out')
ap.add_argument('--w',type=int,default=1920);ap.add_argument('--fonts',default=os.environ.get('G2_FONTS',''));ap.add_argument('--sub',action='store_true');ap.add_argument('--crf',type=int,default=20);ap.add_argument('--skill',default='');ap.add_argument('--skzoom',type=float,default=1.8)
a=ap.parse_args()
R=os.path.abspath(os.path.join(os.path.dirname(__file__),'../../../..'));A=R+'/src/assets/';V=R+'/teams/5-출시/장수-소개영상/'
W=a.w;H=W*9//16;FPS=30;T=30;S=W/1280
key,lang=a.key,a.lang
TT=json.load(open(V+'조립/titles.json',encoding='utf8'))[key]
cues=json.load(open(glob.glob(V+f'자막/*-{key}.json')[0],encoding='utf8'))['cues']
# 장면 ① 설명(자리표시용)
ph1=''
for line in open(V+'01-전투-장면.md',encoding='utf8'):
    c=[x.strip() for x in line.strip().strip('|').split('|')]
    if len(c)>3 and re.match(r'^\d\d$',c[0]) and key in ['luxembourg','ireland','switzerland','usa','netherlands','denmark','austria','australia','germany','sweden','canada','finland','france','italy','korea','spain','czechia','israel','lithuania','newzealand','japan','portugal','poland','hungary','slovakia','greece','turkiye','chile','mexico','colombia'][int(c[0])-1:int(c[0])]:
        ph1=re.sub(r'\*\*|\([^)]*\)','',c[2]).strip()[:60]
src=open(R+'/src/data.js',encoding='utf8').read()
keys=re.findall(r"C\('(\w+)'",src);idx=keys.index(key)
def types(name):
    i=src.index(f'const {name} = [');j=src.index('];',i);return re.findall(r"SK\('(\w+)'",src[i:j])
fxn=[types('SKILLS')[idx],types('SKILLS2')[idx]]
# 글꼴 (글자마다 있는 글꼴로 그림)
FD=a.fonts or os.path.join(os.path.dirname(__file__),'fonts')
from fontTools.ttLib import TTFont
FL=[FD+'/NotoSansKR-900.ttf',FD+'/KR-latinext-700.ttf','/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf']+sorted(glob.glob(FD+'/JP-*.ttf'))
CM=[set(TTFont(f).getBestCmap().keys()) for f in FL];_fc={}
def fnt(i,s):
    k=(i,s)
    if k not in _fc:_fc[k]=ImageFont.truetype(FL[i],s)
    return _fc[k]
def runs(t):
    out=[]
    for ch in t:
        i=next((n for n,c in enumerate(CM) if ord(ch) in c or ch==' '),2)
        if out and out[-1][0]==i: out[-1][1]+=ch
        else: out.append([i,ch])
    return out
def text(d,xy,t,size,fill=(255,255,255),stroke=4):
    size=int(size*S);stroke=max(1,int(stroke*S));rs=runs(t)
    wid=sum(fnt(i,size).getlength(s) for i,s in rs);x=xy[0]*S-wid/2;y=xy[1]*S
    for i,s in rs:
        d.text((x,y),s,font=fnt(i,size),fill=fill,anchor='lm',stroke_width=stroke,stroke_fill=(0,0,0));x+=fnt(i,size).getlength(s)
mp=Image.open(A+f'map/{key}.webp').convert('RGB')
hero=Image.open(A+f'hero/{key}-cutin.webp').convert('RGBA')
fx=[Image.open(A+f'skill/fx-{n}.webp').convert('RGBA') for n in fxn]
_sp=lambda n:next((q for q in [R+f'/teams/2-디자인/gpt-art/g2-opening/{key}/scene{n}.png',R+f'/teams/2-디자인/gpt-art/g2-opening/{key}/{key}-scene{n}.png'] if os.path.exists(q)),None)
SKP=a.skill or R+f'/teams/3-개발/녹화/{key}-skill.mp4'
SK=None;SKN=5*FPS;_skl=None
if os.path.exists(SKP):
    SK=subprocess.Popen(['ffmpeg','-loglevel','error','-i',SKP,'-vf',f'fps={FPS},scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},crop=iw/{a.skzoom}:ih/{a.skzoom}:(iw-iw/{a.skzoom})/2:(ih-ih/{a.skzoom})*0.62,scale={W}:{H}:flags=lanczos','-frames:v',str(SKN),'-f','rawvideo','-pix_fmt','rgb24','-'],stdout=subprocess.PIPE)
def skframe():
    global _skl
    b=SK.stdout.read(W*H*3)
    if len(b)==W*H*3: _skl=Image.frombytes('RGB',(W,H),b)
    return _skl.copy() if _skl else Image.new('RGB',(W,H))
SC={n:(Image.open(_sp(n)).convert('RGB') if _sp(n) else None) for n in (1,3,4)}
def cover(img,z,cx=.5,cy=.5):
    w,h=img.size;s=max(W/w,H/h)*z;nw,nh=max(W,int(w*s)),max(H,int(h*s));im=img.resize((nw,nh))
    x=int((nw-W)*cx);y=int((nh-H)*cy);return im.crop((x,y,x+W,y+H))
def hpaste(im,scale,x,yoff=80):
    h=hero.resize((int(hero.width*scale*S),int(hero.height*scale*S)));im.paste(h,(int(x*S)-h.width//2,H-h.height+int(yoff*S)),h)
random.seed(idx)
rain=[(random.randrange(W),random.randrange(H),random.randrange(20,50)) for _ in range(160)]
os.makedirs(a.out,exist_ok=True);base=f'{a.out}/{key}-{lang}'
p=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r',str(FPS),'-i','-','-c:v','libx264','-preset','veryfast','-pix_fmt','yuv420p','-crf',str(a.crf),base+'-v.mp4'],stdin=subprocess.PIPE)
anim=not all(SC.values())
for i in range(T*FPS):
    t=i/FPS;sh=(0,0)
    if t<8:
        if SC[1]: im=cover(SC[1],1.05+0.02*t,.5,.5)
        else:
            im=cover(mp,1.25+0.03*t,.5,.6);im=ImageEnhance.Brightness(im).enhance(.32)
            im=Image.blend(im,Image.new('RGB',(W,H),(10,25,45)),.45)
        d=ImageDraw.Draw(im)
        for x,y,l in rain[:80]: yy=(y+i*24)%H;d.line((x,yy,x-8,yy+l),fill=(170,190,210),width=max(1,int(2*S)))
        if int(t*2)%5==0: sh=(random.randint(-10,10),random.randint(-8,8))
        if not SC[1]: text(d,(640,90),'[그림 필요] '+ph1,22,(255,210,90),3)
    elif t<11:
        k=(t-8)/3;v=int(255*min(1,k*3)) if k<.6 else 255;im=Image.new('RGB',(W,H),(v,v,v))
    elif t<16:
        k=(t-11)/5
        if SC[3]: im=cover(SC[3],1.15-0.12*k,.5,.4)
        else:
            im=cover(mp,1.6-0.25*k,.5,.25);im=ImageEnhance.Brightness(im).enhance(.55+.45*k);hpaste(im,.5,640+40*(1-k))
        if k<.25: im=Image.blend(Image.new('RGB',(W,H),(255,255,255)),im,k*4)
    elif t<22:
        k=(t-16)/6
        if SC[4]: im=cover(SC[4],1.0+0.1*k,.5,.4)
        else:
            im=cover(mp,1.35,.5,.25);im=ImageEnhance.Brightness(im).enhance(.6)
            im=Image.blend(im,Image.new('RGB',(W,H),(90,20,10)),.25+.15*math.sin(t*9));d=ImageDraw.Draw(im)
            for j in range(6):
                x=int(W*(.1+.16*j));y=int((-120+(k*1.4+j*.08)*400)*S);r=int(38*S);d.ellipse((x-r,y-r,x+r,y+r),fill=(30,30,30),outline=(255,210,90),width=3)
            text(d,(640,90),'[그림 필요] 하늘이 찢어지고 외계인 떼',22,(255,210,90),3);hpaste(im,.5,640)
    elif t<27:
        k=(t-22)/5
        if SK:
            im=skframe()
            if k<.04: im=Image.blend(Image.new('RGB',(W,H),(255,255,255)),im,k/.04)
            if int(t*6)%3==0 and (.05<k<.2 or .55<k<.7): sh=(random.randint(-14,14),random.randint(-10,10))
        else:
            im=cover(mp,1.2,.5+.1*math.sin(t),.3);im=ImageEnhance.Brightness(im).enhance(.75)
            f=fx[0 if k<.5 else 1];n=f.width//160;fr=int(t*12)%n;cell=f.crop((fr*160,0,fr*160+160,160)).resize((int(560*S),int(560*S)))
            im.paste(cell,(W//2-cell.width//2+int(200*S*math.sin(t*3)),H//2-int(300*S)),cell);d=ImageDraw.Draw(im)
            if int(t*6)%3==0: sh=(random.randint(-14,14),random.randint(-10,10))
            text(d,(640,90),'[게임 화면 자리] 스킬 1 · 스킬 2',22,(255,210,90),3)
    else:
        k=(t-27)/3;im=Image.open(A+'title-bg.webp').convert('RGB').resize((W,H));im=ImageEnhance.Brightness(im).enhance(.5)
        hpaste(im,.55,330,120);d=ImageDraw.Draw(im)
        ti,te,ni,ne=TT
        text(d,(860,300),ti if lang=='ko' else te,58 if lang=='ko' else 40,(240,180,60))
        text(d,(860,380),ni if lang=='ko' else ne,40)
        if k>.5: text(d,(860,470),'다음: 서른의 결투' if lang=='ko' else 'Next: The Thirty Duels',26,(210,210,210))
    if sh!=(0,0): im=im.transform((W,H),Image.AFFINE,(1,0,sh[0]*S,0,1,sh[1]*S))
    d=ImageDraw.Draw(im)
    if a.sub:
        for c in cues:
            if c['start']<=t<=c['end']:
                text(d,(640,650),c[lang],34);text(d,(640,690),c['en' if lang=='ko' else 'ko'],20,(220,220,220),3)
    if anim: text(d,(130,18),'애니매틱 · 그림 자리표시',15,stroke=2)
    p.stdin.write(im.tobytes())
p.stdin.close();p.wait()
if SK: SK.stdout.close();SK.wait()
# 소리: 효과음 합성 + 목소리(있으면)
fl=["anoisesrc=d=8:c=brown:a=0.5,lowpass=f=600,afade=t=out:st=7.6:d=0.4","anullsrc=r=44100:cl=mono:d=3",
    "sine=f=55:d=11,volume=0.5,afade=t=in:d=2,afade=t=out:st=10:d=1","aevalsrc='0.9*sin(2*PI*60*t)*exp(-9*mod(t\\,0.375))':d=5",
    "aevalsrc='0.7*sin(2*PI*110*t)*exp(-2*t)+0.4*sin(2*PI*165*t)*exp(-2*t)':d=3"]
cmd=['ffmpeg','-y','-loglevel','error']
for f in fl: cmd+=['-f','lavfi','-i',f]
vo=[(c['start'],p) for n,c in enumerate(cues) for p in [V+f'목소리/{key}-{lang}-{n+1:02d}.wav'] if os.path.exists(p)]
for _,p in vo: cmd+=['-i',p]
fc='[0][1][2][3][4]concat=n=5:v=0:a=1,aformat=sample_rates=44100:channel_layouts=stereo,volume=0.6[bg]'
mix='[bg]'
for n,(st,_) in enumerate(vo):
    fc+=f';[{5+n}]adelay={int(st*1000)}|{int(st*1000)},aformat=sample_rates=44100:channel_layouts=stereo[v{n}]';mix+=f'[v{n}]'
fc+=f';{mix}amix=inputs={1+len(vo)}:normalize=0[a]'
subprocess.run(cmd+['-filter_complex',fc,'-map','[a]','-t','30','-c:a','aac','-b:a','160k',base+'-a.m4a'],check=True)
subprocess.run(['ffmpeg','-y','-loglevel','error','-i',base+'-v.mp4','-i',base+'-a.m4a','-c:v','copy','-c:a','copy','-shortest',base+'.mp4'],check=True)
os.remove(base+'-v.mp4');os.remove(base+'-a.m4a');print(base+'.mp4', '애니매틱' if anim else '완성', '목소리',len(vo), '싸움녹화' if SK else '싸움자리표시')
