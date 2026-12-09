# 배치표(json)를 비스듬히 위에서 본 그림으로 — 미리보기용
import json, sys
from PIL import Image, ImageDraw, ImageEnhance, ImageFont
name=sys.argv[1]; R='/home/user/poki-game2/src/assets/'
L=json.load(open(f'/home/user/poki-game2/teams/2-디자인/preview/map3d/assets/{name}.json'))
S=0.5; MW,MH=2340,1320; W,H=int(MW*S),int(MH*S)
HERO=110*S  # 장수 키(화면 px, 대략)
base=Image.open(f'{R}map/{name}.webp').convert('RGBA').resize((W,H))
side=Image.open(f'/home/user/poki-game2/teams/2-디자인/preview/map3d/assets/{name}-side.webp').convert('RGBA')
stairs=Image.open(f'/home/user/poki-game2/teams/2-디자인/preview/map3d/assets/{name}-stairs.webp').convert('RGBA')
img=base.copy(); d=ImageDraw.Draw(img,'RGBA')
px=lambda r:(int(r[0]*W),int(r[1]*H),int(r[2]*W),int(r[3]*H))
lv={p['id']:p['level'] for p in L['platforms']}
def lift(level): return int(L['heights'][level]*HERO)
# 그림자 → 계단 → 단 (아래쪽(y 큰) 것부터 그리면 겹침 자연)
from PIL import ImageFilter
sh=Image.new('RGBA',img.size,(0,0,0,0)); sd=ImageDraw.Draw(sh)
for p in L['platforms']:
    x0,y0,x1,y1=px(p['rect']); h=lift(p['level'])
    sd.rectangle([x0+h*0.4,y0-h*0.3,x1+h*0.4,y1],fill=(0,0,0,110))
img.alpha_composite(sh.filter(ImageFilter.GaussianBlur(10))); d=ImageDraw.Draw(img,'RGBA')
for s in L['stairs']:
    x0,y0,x1,y1=px(s['rect']); h=lift(lv[s['to']])
    t=stairs.rotate({'up':0,'right':-90,'left':90,'down':180}[{'right':'right','left':'left','up':'up','down':'down'}[s['up']]] if False else {'up':0,'right':90,'left':-90,'down':180}[s['up']],expand=True)
    t=t.resize((x1-x0,y1-y0))
    # 계단 윗면이 위로 들림: 오르는 쪽 끝이 h, 시작 끝이 0 → 가운데 h/2 만큼 올려 그림
    img.alpha_composite(t,(x0,y0-h//2))
for p in sorted(L['platforms'],key=lambda p:p['rect'][3]):
    x0,y0,x1,y1=px(p['rect']); h=lift(p['level'])
    k=1.25 if p['level']=='low' else 1.45
    top=ImageEnhance.Brightness(base.crop((x0,y0,x1,y1))).enhance(k)
    face=side.resize((max(1,int(side.width*h/side.height)),h)); 
    for x in range(x0,x1,face.width): img.alpha_composite(face.crop((0,0,min(face.width,x1-x),h)),(x,y1-h))
    img.alpha_composite(top,(x0,y0-h))
    d.rectangle([x0,y0-h,x1-1,y1-h-1],outline=(255,236,180,200),width=2)
for o in L['obstacles_1v1']:
    cx,cy=int(o['at'][0]*W),int(o['at'][1]*H); r=16
    d.rectangle([cx-r,cy-r,cx+r,cy+r],fill=(90,90,100,255) if o['tall'] else (150,100,50,255),outline=(0,0,0,255),width=2)
    if o['tall']: d.rectangle([cx-r,cy-r-22,cx+r,cy-r],fill=(130,130,140,255),outline=(0,0,0,255),width=2)
f=ImageFont.truetype('/usr/share/fonts/opentype/unifont/unifont.otf',20)
out=Image.new('RGBA',(W,H+40),(24,24,30,255)); out.alpha_composite(img,(0,40))
ImageDraw.Draw(out).text((10,10),f'{name} 입체 시범 — 높은 단(가운데) · 낮은 단(양쪽) · 계단 4 · 회색=못 넘는 장애물 2 · 갈색=넘는 장애물 10',font=f,fill=(235,235,235,255))
out.convert('RGB').save(f'/home/user/poki-game2/teams/2-디자인/preview/map3d/{name}-preview.png'); print('ok')
