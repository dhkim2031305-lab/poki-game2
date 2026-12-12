# 층 구분 시안 (한국): 바닥 · 1층(받침) · 2층(건물 꼭대기) — 비스듬히 본 2.5D 합성
import json
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageFont
R = '/home/user/poki-game2/src/assets/'
B = json.load(open(R + 'map/bands-v4.json'))['korea']
W, H = 1404, 792; TILT = 0.55   # 화면 크기, 옆면 높이 비율
HERO_H = 92                      # 장수 키(px)
LV = {0: 0, 1: int(HERO_H * .55), 2: int(HERO_H * 1.25)}   # 층 높이(px)
def load(p, size): return Image.open(R + p).convert('RGBA').resize(size, Image.LANCZOS)
def mock(improved):
    ground = load('map3d/korea-ground.webp', (W, H))
    if improved: ground = ImageEnhance.Brightness(ground).enhance(.62)
    img = ground.copy(); d = ImageDraw.Draw(img, 'RGBA')
    c = B['center']; x0, y0, x1, y1 = int(c[0]*W), int(c[1]*H), int(c[2]*W), int(c[3]*H)
    b = B['body']; bx0, by0, bx1, by1 = int(b[0]*W), int(b[1]*H), int(b[2]*W), int(b[3]*H)
    side = Image.open(R + 'map3d/korea-side.webp').convert('RGBA')
    def block(x0, y0, x1, y1, h, top_img, top_k, side_k, rim):
        # 그림자(바닥에 떨어짐)
        if improved:
            sh = Image.new('RGBA', img.size, (0, 0, 0, 0)); ImageDraw.Draw(sh).rectangle([x0 + h*.35, y0 - h*.2, x1 + h*.35, y1 + h*.15], fill=(0, 0, 0, 120))
            img.alpha_composite(sh.filter(ImageFilter.GaussianBlur(14)))
        # 옆면(앞쪽)
        f = side.resize((max(1, int(side.width * h / side.height)), h))
        if improved: f = ImageEnhance.Brightness(f).enhance(side_k)
        for x in range(x0, x1, f.width): img.alpha_composite(f.crop((0, 0, min(f.width, x1 - x), h)), (x, y1 - h))
        if improved:  # 옆면 아래쪽 진한 그라데이션
            g = Image.new('RGBA', (x1 - x0, h), (0, 0, 0, 0)); gd = ImageDraw.Draw(g)
            for yy in range(h): gd.line([0, yy, x1 - x0, yy], fill=(0, 0, 0, int(120 * yy / h)))
            img.alpha_composite(g, (x0, y1 - h))
        t = top_img.resize((x1 - x0, y1 - y0))
        if improved: t = ImageEnhance.Brightness(t).enhance(top_k)
        img.alpha_composite(t, (x0, y0 - h))
        if improved:
            dd = ImageDraw.Draw(img, 'RGBA')
            for k in range(14):  # 윗면 가장자리 안쪽 경사(베벨) — 바깥 밝게
                dd.rectangle([x0 + k, y0 - h + k, x1 - 1 - k, y1 - h - 1 - k], outline=(255, 240, 200, max(0, 150 - k * 11)), width=1)
            dd.rectangle([x0, y0 - h, x1 - 1, y1 - h - 1], outline=rim, width=4)            # 윗면 테두리 빛
            [dd.line([x0 - k, y0 - h, x0 - k, y1], fill=(0, 0, 0, 120 - k * 10)) or dd.line([x1 + k, y0 - h, x1 + k, y1], fill=(0, 0, 0, 120 - k * 10)) for k in range(12)]  # 양옆 벽 그림자
            dd.line([x0, y1 - h, x1, y1 - h], fill=(255, 245, 220, 230), width=2)          # 앞 모서리 하이라이트
    top1 = Image.open(R + 'map3d/korea-top.webp').convert('RGBA')
    block(x0, y0, x1, y1, LV[1], top1, 1.15, .85, (235, 220, 170, 200))
    # 2층: 건물 그림을 세우고, 꼭대기(서는 곳)를 평평한 지붕 마루 면으로
    hall = Image.open(R + 'map3d/korea-hall.webp').convert('RGBA')
    hw = bx1 - bx0; hh = int(hall.height * hw / hall.width); hall = hall.resize((hw, hh))
    if improved:
        sh = Image.new('RGBA', img.size, (0, 0, 0, 0)); ImageDraw.Draw(sh).ellipse([bx0 + 10, by1 - LV[1] - 18, bx1 + 30, by1 - LV[1] + 14], fill=(0, 0, 0, 140))
        img.alpha_composite(sh.filter(ImageFilter.GaussianBlur(10)))
    img.alpha_composite(hall, (bx0, by1 - LV[1] - hh))
    roof_y = by1 - LV[1] - hh + int(hh * .06)
    if improved:
        dd = ImageDraw.Draw(img, 'RGBA')
        dd.rounded_rectangle([bx0 + hw*.22, roof_y - 6, bx1 - hw*.22, roof_y + 22], 6, fill=(90, 80, 70, 120), outline=(255, 210, 90, 230), width=3)   # 2층 서는 자리 테두리(금)
    # 장수 3명: 바닥 · 1층 · 2층
    hero = Image.open(R + 'dir/korea.webp').convert('RGBA'); cw = hero.height; hero = hero.crop((0, 0, cw, cw))
    spots = [(int(W*.10), int(H*.55), 0, (240, 240, 240)), (int(W*.30), int(H*.78) - LV[1], 1, (130, 200, 255)), ((bx0 + bx1)//2, roof_y + 12, 2, (255, 205, 80))]
    for x, y, lv, col in spots:
        s = HERO_H * ((1, 1.05, 1.10)[lv] if improved else 1); hs = hero.resize((int(s), int(s)))
        dd = ImageDraw.Draw(img, 'RGBA')
        ring = col if improved else (120, 220, 200)
        dd.ellipse([x - s*.32, y - s*.08, x + s*.32, y + s*.10], outline=ring + (255,), width=3, fill=ring + (60,))
        img.alpha_composite(hs, (int(x - s/2), int(y - s*.95)))
        if improved and lv:
            for k in range(5): dd.ellipse([x - s*.5 + k*s*.22, y - 4 + (k%2)*4, x - s*.5 + k*s*.22 + 14, y + 6 + (k%2)*4], fill=(220, 210, 190, 110))  # 착지 먼지
    return img
f = ImageFont.truetype('/usr/share/fonts/opentype/unifont/unifont.otf', 24)
a, b = mock(False), mock(True)
out = Image.new('RGB', (W, H*2 + 80), (24, 24, 30)); d = ImageDraw.Draw(out)
d.text((10, 6), '지금 — 층 구분이 잘 안 됨', font=f, fill=(230, 230, 230)); out.paste(a.convert('RGB'), (0, 36))
d.text((10, H + 44), '시안 — 테두리 빛·옆면 그림자·바닥 어둡게 · 발밑 원 색(바닥 흰·1층 하늘·2층 금) · 높을수록 조금 크게 · 착지 먼지', font=f, fill=(255, 220, 120)); out.paste(b.convert('RGB'), (0, H + 76))
out.save('/home/user/poki-game2/teams/2-디자인/preview/levels-mock-korea.png'); print('ok')
