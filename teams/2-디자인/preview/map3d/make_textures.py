# 입체 맵 단 그림(옆면·계단) — 맵 색에서 뽑아 코드로 그림. python3 make_textures.py <map> r,g,b(돌 중간색)
import sys, random, numpy as np
from PIL import Image, ImageDraw, ImageFilter
name=sys.argv[1]; base=tuple(int(v) for v in sys.argv[2].split(','))
OUT='/home/user/poki-game2/teams/2-디자인/preview/map3d/assets'
import os; os.makedirs(OUT,exist_ok=True)
rng=random.Random(7)
def shade(c,k): return tuple(max(0,min(255,int(v*k))) for v in c)
def noise(img,amt=10):
    a=np.array(img).astype(int); n=np.random.default_rng(3).integers(-amt,amt+1,a.shape[:2])[...,None]; a[...,:3]=np.clip(a[...,:3]+n,0,255); return Image.fromarray(a.astype('uint8'))
# 옆면: 512x128, 가로로 이어짐, 돌 3켜
W,H=512,128; side=Image.new('RGB',(W,H),shade(base,0.45)); d=ImageDraw.Draw(side)
rows=[(0,40),(40,84),(84,128)]
for ri,(y0,y1) in enumerate(rows):
    x=-rng.randint(0,60) if ri%2 else 0
    while x<W:
        w=rng.randint(70,110)
        if x>=0 and x+w>W-30: w=W-x
        k=rng.uniform(0.85,1.15)
        for dx in ((0,-W) if x+w>W else (0,W) if x<0 else (0,)):
            d.rectangle([x+dx+2,y0+2,x+dx+w-2,y1-2],fill=shade(base,k))
            d.line([x+dx+3,y0+3,x+dx+w-3,y0+3],fill=shade(base,k*1.35),width=2)  # 윗날 밝게
            d.line([x+dx+3,y1-3,x+dx+w-3,y1-3],fill=shade(base,k*0.65),width=2)
        x+=w
d.line([0,0,W,0],fill=shade(base,1.6),width=3)  # 단 가장자리 밝은 선
side=noise(side,8); side.save(f'{OUT}/{name}-side.webp',quality=90)
# 계단: 256x256, 아래→위로 오름(위쪽이 높음), 6칸
S=256; st=Image.new('RGB',(S,S)); d=ImageDraw.Draw(st); n=6; h=S/n
for i in range(n):
    y0=int(i*h); y1=int((i+1)*h); k=1.15-0.07*i  # 위 칸일수록 밝게(높음)
    k=0.8+0.06*(n-1-i)
    d.rectangle([0,y0,S,y1],fill=shade(base,k))
    d.rectangle([0,y1-7,S,y1],fill=shade(base,k*0.55))   # 칸 앞면 그림자
    d.line([0,y0+1,S,y0+1],fill=shade(base,k*1.3),width=2)
    for x in range(rng.randint(-40,0),S,rng.randint(60,90)):
        d.line([x,y0+2,x,y1-8],fill=shade(base,k*0.6),width=2)
st=noise(st,8); st.save(f'{OUT}/{name}-stairs.webp',quality=90)
print('ok')
