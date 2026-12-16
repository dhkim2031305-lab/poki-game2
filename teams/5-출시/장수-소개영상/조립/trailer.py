#!/usr/bin/env python3
"""Steam 이야기 트레일러(Cinematic) 조립기 (G2 출시팀, 2026-12-16)
사용: python3 trailer.py <ko|en> <출력폴더> [--w 1920] [--fonts 폰트폴더] [--crf 20]
- 재료: 디자인팀 오프닝 그림(①전투 ③깨어남 ④외계인), 개발팀 녹화 teams/3-개발/녹화/*-skill.mp4, 장수 컷인, title-bg
- Steam은 첫 트레일러를 '게임 화면 중심'으로 권해요 → 이건 두 번째(Cinematic)용. 게임 화면 트레일러는 개발팀 녹화가 오면 따로.
"""
import os,glob,math,random,subprocess,argparse,json
from PIL import Image,ImageDraw,ImageFont,ImageEnhance
ap=argparse.ArgumentParser();ap.add_argument('lang');ap.add_argument('out')
ap.add_argument('--w',type=int,default=1920);ap.add_argument('--fonts',default=os.environ.get('G2_FONTS',''));ap.add_argument('--crf',type=int,default=20)
a=ap.parse_args()
R=os.path.abspath(os.path.join(os.path.dirname(__file__),'../../../..'));A=R+'/src/assets/';G=R+'/teams/2-디자인/gpt-art/g2-opening/'
W=a.w;H=W*9//16;FPS=30;S=W/1280;L=a.lang
FD=a.fonts or os.path.join(os.path.dirname(__file__),'fonts')
from fontTools.ttLib import TTFont
FL=[FD+'/NotoSansKR-900.ttf',FD+'/KR-latinext-700.ttf','/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf']
CM=[set(TTFont(f).getBestCmap().keys()) for f in FL];_fc={}
def fnt(i,s):
    if (i,s) not in _fc:_fc[(i,s)]=ImageFont.truetype(FL[i],s)
    return _fc[(i,s)]
def runs(t):
    o=[]
    for ch in t:
        i=next((n for n,c in enumerate(CM) if ord(ch) in c or ch==' '),2)
        if o and o[-1][0]==i:o[-1][1]+=ch
        else:o.append([i,ch])
    return o
def text(im,y,t,size,fill=(255,255,255),alpha=1.0,stroke=5):
    size=int(size*S);st=max(1,int(stroke*S));rs=runs(t);wid=sum(fnt(i,size).getlength(s) for i,s in rs)
    lay=Image.new('RGBA',(W,H),(0,0,0,0));d=ImageDraw.Draw(lay);x=W/2-wid/2;yy=y*S
    for i,s in rs:
        d.text((x,yy),s,font=fnt(i,size),fill=fill+(255,),anchor='lm',stroke_width=st,stroke_fill=(0,0,0,255));x+=fnt(i,size).getlength(s)
    if alpha<1:lay.putalpha(lay.getchannel('A').point(lambda v:int(v*alpha)))
    im.paste(lay,(0,0),lay)
def art(k,n):
    for p in [G+f'{k}/{k}-scene{n}.jpg',G+f'{k}/{k}-scene{n}.png',G+f'{k}/scene{n}.png']:
        if os.path.exists(p):return Image.open(p).convert('RGB')
_cache={}
def cover(img,z,cx=.5,cy=.5):
    key=(id(img),round(z,3))
    w,h=img.size;s=max(W/w,H/h)*z;nw,nh=max(W,int(w*s)),max(H,int(h*s))
    im=img.resize((nw,nh),Image.BILINEAR);x=int((nw-W)*cx);y=int((nh-H)*cy);return im.crop((x,y,x+W,y+H))
T={'ko':["하늘이 갈라진 날","모든 땅이 가장 강한 영웅을 불렀다","여기는… 어디지?","침공은 끝났다","남은 질문은 하나","누가 가장 강한가?","서른 나라 · 서른 장수","5판 3선승 · 1대1 · 팀전 · 온라인","강한 놈만 살아남는 세상 Ⅱ"],
   'en':["The day the sky split","every land called its strongest hero","Where… am I?","The invasion is over","One question remains","Who is the strongest?","Thirty lands. Thirty warriors.","Best of five · 1v1 · Team battles · Online","A World Where Only the Strong Survive Ⅱ"]}[L]
s1=['greece','japan','france','korea','italy','denmark','usa','poland']
s3=['spain','finland','austria','turkiye']
s4=['germany','canada','mexico','lithuania','sweden']
keys=json.load(open(os.path.join(os.path.dirname(__file__),'titles.json'),encoding='utf8')).keys()
keys=list(keys)
heroes=[Image.open(A+f'hero/{k}-cutin.webp').convert('RGBA') for k in keys]
bg=Image.open(A+'title-bg.webp').convert('RGB')
IM={(k,n):art(k,n) for k,n in [(x,1) for x in s1]+[(x,3) for x in s3]+[(x,4) for x in s4]}
skills=sorted(glob.glob(R+'/teams/3-개발/녹화/*-skill.mp4'))
os.makedirs(a.out,exist_ok=True);base=f'{a.out}/trailer-story-{L}'
# 타임라인 (초)
TL=[]
def seg(d,f):TL.append((d,f))
def black_text(lines):
    def f(t,d):
        im=Image.new('RGB',(W,H),(0,0,0));al=min(1,t/0.4,(d-t)/0.3)
        for j,(y,s,c) in enumerate(lines):text(im,y,s,c[0],c[1],max(0,al))
        return im,(0,0)
    return f
def still(img,z0,z1,cx=.5,cy=.45,shake=0,flash=False,dark=1.0):
    def f(t,d):
        k=t/d;im=cover(img,z0+(z1-z0)*k,cx,cy)
        if dark!=1:im=ImageEnhance.Brightness(im).enhance(dark)
        if flash and t<0.12:im=Image.blend(Image.new('RGB',(W,H),(255,255,255)),im,t/0.12)
        sh=(random.randint(-shake,shake),random.randint(-shake,shake)) if shake and int(t*12)%2==0 else (0,0)
        return im,sh
    return f
CLIPD=R+'/teams/5-출시/장수-소개영상/생성클립/'
def clipseg(path,shake=0,flash=False):
    st={'pr':None,'last':None}
    def f(t,d):
        if st['pr'] is None:
            st['pr']=subprocess.Popen(['ffmpeg','-loglevel','error','-i',path,'-vf',f'fps={FPS},scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H}','-f','rawvideo','-pix_fmt','rgb24','-'],stdout=subprocess.PIPE)
        b=st['pr'].stdout.read(W*H*3)
        if len(b)==W*H*3:st['last']=Image.frombytes('RGB',(W,H),b)
        im=st['last'].copy() if st['last'] else Image.new('RGB',(W,H))
        if flash and t<0.12:im=Image.blend(Image.new('RGB',(W,H),(255,255,255)),im,t/0.12)
        sh=(random.randint(-shake,shake),random.randint(-shake,shake)) if shake and int(t*12)%2==0 else (0,0)
        return im,sh
    return f
USED=[]
def shot(k,n,**kw):
    c=CLIPD+f'{k}-scene{n}.mp4'
    if os.path.exists(c):USED.append(c);return clipseg(c,shake=kw.get('shake',0)//2,flash=kw.get('flash',False))
    return still(IM[(k,n)],**kw)
random.seed(7)
seg(2.4,black_text([(330,T[0],(64,(240,200,120)))]))
for i,k in enumerate(s1):seg(1.15,shot(k,1,z0=1.06,z1=1.16,cx=.5,cy=.45,shake=8,flash=True))
def light(t,d):
    v=int(255*min(1,t/0.5));im=Image.new('RGB',(W,H),(v,v,v));text(im,350,T[1],50,(30,22,8),min(1,max(0,(t-0.4)/0.4)),stroke=0);return im,(0,0)
seg(2.4,light)
for k in s3:seg(1.5,shot(k,3,z0=1.12,z1=1.02,cx=.5,cy=.4))
def where(t,d):
    im,sh=still(IM[(s3[-1],3)],1.02,1.0,.5,.4,dark=.55)(t,d);text(im,560,T[2],54,(255,255,255),min(1,t/0.3));return im,sh
seg(1.8,where)
for k in s4:seg(1.25,shot(k,4,z0=1.0,z1=1.12,cx=.5,cy=.45,shake=12,flash=True))
seg(2.2,black_text([(300,T[3],(48,(220,220,220))),(390,T[4],(40,(180,180,180)))]))
seg(2.0,black_text([(345,T[5],(78,(240,200,120)))]))
# 게임 화면 (녹화 있으면)
SKF=[]
for p_ in skills[:2]:
    n=int(subprocess.run(['ffprobe','-v','error','-count_packets','-select_streams','v:0','-show_entries','stream=nb_read_packets','-of','csv=p=0',p_],capture_output=True,text=True).stdout.strip() or 150)
    SKF.append((p_,n))
def gpseg(p_,n):
    st={'pr':None,'last':None}
    def gp(t,d):
        if st['pr'] is None:
            st['pr']=subprocess.Popen(['ffmpeg','-loglevel','error','-i',p_,'-vf',f'fps={FPS},scale={W}:{H},crop=iw/1.8:ih/1.8:(iw-iw/1.8)/2:(ih-ih/1.8)*0.62,scale={W}:{H}','-f','rawvideo','-pix_fmt','rgb24','-'],stdout=subprocess.PIPE)
        b=st['pr'].stdout.read(W*H*3)
        if len(b)==W*H*3:st['last']=Image.frombytes('RGB',(W,H),b)
        im=st['last'].copy() if st['last'] else Image.new('RGB',(W,H))
        if t<0.1:im=Image.blend(Image.new('RGB',(W,H),(255,255,255)),im,t/0.1)
        return im,((random.randint(-10,10),random.randint(-8,8)) if 0.3<t<1.2 and int(t*12)%2==0 else (0,0))
    return gp
for p_,n in SKF:seg(min(5.0,n/FPS),gpseg(p_,n))
def roster(t,d):
    im=ImageEnhance.Brightness(cover(bg,1.1,.5,.5)).enhance(.35);n=min(30,int(t/d*34)+1)
    cw=int(W/10);chh=int(cw*1.25)
    for j in range(n):
        h=heroes[j];sc=chh/h.height;hh=h.resize((max(1,int(h.width*sc)),chh));x=(j%10)*cw+cw//2-hh.width//2;y=int(H*.18)+(j//10)*int(chh*.78)
        im.paste(hh,(x,y),hh)
    text(im,650,T[6],40,(240,200,120),min(1,t/0.4));return im,(0,0)
seg(3.6,roster)
def title(t,d):
    im=ImageEnhance.Brightness(cover(bg,1.0+0.04*t/d,.5,.5)).enhance(.55)
    text(im,300,T[8],64 if L=='ko' else 50,(240,180,60),min(1,t/0.5));text(im,400,T[7],26,(230,230,230),min(1,max(0,(t-0.6)/0.4)),stroke=3)
    if t<0.15:im=Image.blend(Image.new('RGB',(W,H),(255,255,255)),im,t/0.15)
    return im,(0,0)
seg(4.0,title)
DUR=sum(d for d,_ in TL)
p=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r',str(FPS),'-i','-','-c:v','libx264','-preset','veryfast','-pix_fmt','yuv420p','-crf',str(a.crf),base+'-v.mp4'],stdin=subprocess.PIPE)
cuts=[];t0=0
for d,f in TL:
    cuts.append(t0)
    for i in range(int(round(d*FPS))):
        im,sh=f(i/FPS,d)
        if sh!=(0,0):im=im.transform((W,H),Image.AFFINE,(1,0,sh[0]*S,0,1,sh[1]*S))
        p.stdin.write(im.tobytes())
    t0+=d
p.stdin.close();p.wait()
# 소리: 낮은 드론 + 컷마다 쿵 + 끝 큰 쿵
drone=f"sine=f=55:d={DUR},volume=0.35,afade=t=in:d=2,afade=t=out:st={DUR-1.5}:d=1.5"
cmd=['ffmpeg','-y','-loglevel','error','-f','lavfi','-i',drone]
hits=cuts[1:]
for c in hits:cmd+=['-f','lavfi','-i',"aevalsrc='0.9*sin(2*PI*58*t)*exp(-7*t)+0.25*sin(2*PI*120*t)*exp(-14*t)':d=0.9"]
fc='[0]aformat=sample_rates=44100:channel_layouts=stereo[b]';mix='[b]'
for n,c in enumerate(hits):fc+=f';[{n+1}]adelay={int(c*1000)}|{int(c*1000)},aformat=sample_rates=44100:channel_layouts=stereo[h{n}]';mix+=f'[h{n}]'
fc+=f';{mix}amix=inputs={1+len(hits)}:normalize=0,alimiter=limit=0.9[a]'
subprocess.run(cmd+['-filter_complex',fc,'-map','[a]','-t',str(DUR),'-c:a','aac','-b:a','192k',base+'-a.m4a'],check=True)
subprocess.run(['ffmpeg','-y','-loglevel','error','-i',base+'-v.mp4','-i',base+'-a.m4a','-c:v','copy','-c:a','copy','-shortest',base+'.mp4'],check=True)
os.remove(base+'-v.mp4');os.remove(base+'-a.m4a');print(base+'.mp4',round(DUR,1),'초','게임녹화',len(SKF),'생성클립',len(USED))
