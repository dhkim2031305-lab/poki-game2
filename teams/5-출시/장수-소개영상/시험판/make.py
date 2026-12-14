import sys,json,math,random,subprocess
from PIL import Image,ImageDraw,ImageFont,ImageEnhance,ImageFilter
A='/home/user/poki-game2/src/assets/'; P=sys.argv[1]; LANG=sys.argv[2] if len(sys.argv)>2 else 'ko'
W,H,FPS,T=1280,720,24,30
F7=P+'/font/NotoSansKR-700.ttf'; F9=P+'/font/NotoSansKR-900.ttf'
sub=json.load(open('/home/user/poki-game2/teams/5-출시/장수-소개영상/자막/15-korea.json',encoding='utf8'))['cues']
mp=Image.open(A+'map/korea.webp').convert('RGB')
mp_s=mp.resize((1600,int(1600*mp.height/mp.width)))
hero=Image.open(A+'hero/korea-cutin.webp').convert('RGBA')
fx=[Image.open(A+f'skill/fx-{n}.webp').convert('RGBA') for n in ['dash','barrage']]
def cover(img,z,cx=.5,cy=.5):
    w,h=img.size; s=max(W/w,H/h)*z; nw,nh=int(w*s),int(h*s); im=img.resize((nw,nh))
    x=int((nw-W)*cx); y=int((nh-H)*cy); return im.crop((x,y,x+W,y+H))
def text(d,xy,s,size,font=F9,fill=(255,255,255),anchor='mm',stroke=4):
    d.text(xy,s,font=ImageFont.truetype(font,size),fill=fill,anchor=anchor,stroke_width=stroke,stroke_fill=(0,0,0))
def subtitle(d,t):
    for c in sub:
        if c['start']<=t<=c['end']:
            text(d,(W//2,H-70),c[LANG],34,F7)
            text(d,(W//2,H-30),c['en' if LANG=='ko' else 'ko'],20,F7,(220,220,220),stroke=3)
random.seed(3)
rain=[(random.randrange(W),random.randrange(H),random.randrange(20,50)) for _ in range(160)]
p=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r',str(FPS),'-i','-','-c:v','libx264','-pix_fmt','yuv420p','-crf','23',P+f'/korea-{LANG}-noaudio.mp4'],stdin=subprocess.PIPE)
for i in range(T*FPS):
    t=i/FPS; sh=(0,0)
    if t<8:   # ① battle placeholder: dark storm sea over map
        im=cover(mp_s,1.25+0.03*t,.5,.6); im=ImageEnhance.Brightness(im).enhance(.32)
        im=Image.blend(im,Image.new('RGB',(W,H),(10,25,45)),.45); d=ImageDraw.Draw(im)
        for x,y,l in rain: yy=(y+i*28)%H; d.line((x,yy,x-8,yy+l),fill=(170,190,210),width=2)
        if int(t*2)%5==0: sh=(random.randint(-10,10),random.randint(-8,8))
        text(d,(W//2,90),'[그림 필요] 폭풍 밤바다 · 거북선 돌격 · 깃발 없는 적 함대 그림자',24,F7,(255,210,90),stroke=3)
    elif t<11: # ② white flash
        k=(t-8)/3; v=int(255*min(1,k*3)) if k<.6 else 255
        im=Image.new('RGB',(W,H),(v,v,v)); d=ImageDraw.Draw(im)
    elif t<16: # ③ wake at palace
        k=(t-11)/5; im=cover(mp,1.6-0.25*k,.5,.25); im=ImageEnhance.Brightness(im).enhance(.55+.45*k)
        if k<.25: im=Image.blend(Image.new('RGB',(W,H),(255,255,255)),im,k*4)
        h=hero.resize((int(hero.width*0.5),int(hero.height*0.5))); im.paste(h,(W//2-h.width//2+int(40*(1-k)),H-h.height+80),h); d=ImageDraw.Draw(im)
    elif t<22: # ④ aliens placeholder
        k=(t-16)/6; im=cover(mp,1.35,.5,.25); im=ImageEnhance.Brightness(im).enhance(.6)
        im=Image.blend(im,Image.new('RGB',(W,H),(90,20,10)),.25+.15*math.sin(t*9)); d=ImageDraw.Draw(im)
        for j in range(6):
            x=int(W*(.1+.16*j)); y=int(-120+ (k*1.4+j*.08)*400)
            d.ellipse((x-38,y-38,x+38,y+38),fill=(30,30,30),outline=(255,210,90),width=3)
        text(d,(W//2,90),'[그림 필요] 하늘이 찢어지고 외계인 떼 (게임 1 외계인 그림)',24,F7,(255,210,90),stroke=3)
        h=hero.resize((int(hero.width*0.5),int(hero.height*0.5))); im.paste(h,(W//2-h.width//2,H-h.height+80),h)
    elif t<27: # ⑤ fight: skill fx
        k=(t-22)/5; im=cover(mp,1.2,.5+.1*math.sin(t),.3); im=ImageEnhance.Brightness(im).enhance(.75)
        f=fx[0 if k<.5 else 1]; fr=int(t*12)%6; cell=f.crop((fr*160,0,fr*160+160,160)).resize((560,560))
        im.paste(cell,(W//2-280+int(200*math.sin(t*3)),H//2-300),cell); d=ImageDraw.Draw(im)
        if int(t*6)%3==0: sh=(random.randint(-14,14),random.randint(-10,10))
        text(d,(W//2,90),'[게임 화면] 스킬 1 거북선 돌격, 스킬 2 천자총통 포격',24,F7,(255,210,90),stroke=3)
    else:      # ⑥ name card
        k=(t-27)/3; im=Image.open(A+'title-bg.webp').convert('RGB').resize((W,H)); im=ImageEnhance.Brightness(im).enhance(.5)
        h=hero.resize((int(hero.width*0.55),int(hero.height*0.55))); im.paste(h,(70,H-h.height+120),h); d=ImageDraw.Draw(im)
        text(d,(860,300),'거북선의 제독' if LANG=='ko' else 'The Turtle Ship Admiral',62 if LANG=='ko' else 50,F9,(240,180,60))
        text(d,(860,380),'한국' if LANG=='ko' else 'KOREA',40,F9)
        if k>.5: text(d,(860,470),'다음: 서른의 결투' if LANG=='ko' else 'Next: The Thirty Duels',26,F7,(210,210,210))
    if sh!=(0,0): im=Image.Image.transform(im,(W,H),Image.AFFINE,(1,0,sh[0],0,1,sh[1]))
    d=ImageDraw.Draw(im); subtitle(d,t)
    d.text((14,10),'애니매틱 시험판 · 그림은 자리표시',font=ImageFont.truetype(F7,16),fill=(255,255,255))
    p.stdin.write(im.tobytes())
p.stdin.close(); p.wait(); print('done')
