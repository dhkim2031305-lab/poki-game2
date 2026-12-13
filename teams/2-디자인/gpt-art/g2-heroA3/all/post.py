# 사용: python3 post.py 나라... — 4장 다 있는 나라만: 초록 빼기 → 2배(로컬 ESRGAN) → 칸 맞춤 → src에 넣기(백업 먼저)
import sys, os, subprocess, shutil, numpy as np
from PIL import Image, ImageFilter
D = os.path.dirname(os.path.abspath(__file__)); R = '/home/user/poki-game2'; A = R + '/src/assets'
BK = R + '/backup/assets.orig.20261213-heroA3'
JOBS = {'dir4': 4, 'walk8': 8, 'react': 5, 'attack-ends': 2}
def key(src, dst):
    """배경 #00FF00만 빼요. 진한 초록 망토 같은 옷 색은 건드리지 않게, 배경색과의 거리로 투명도를 정하고 초록 번짐은 가장자리에서만 빼요."""
    im = np.array(Image.open(src).convert('RGB')).astype(np.float32); r, g, b = im[..., 0], im[..., 1], im[..., 2]
    d = np.sqrt(r ** 2 + (255 - g) ** 2 + b ** 2)
    a = np.clip((d - 70) / 90, 0, 1)
    edge = a < 0.98
    g2 = np.where(edge, np.minimum(g, np.maximum(r, b) + 10), g)
    o = Image.fromarray(np.dstack([r, g2, b, a * 255]).clip(0, 255).astype(np.uint8), 'RGBA')
    o.putalpha(o.split()[3].filter(ImageFilter.MinFilter(3))); o.save(dst)
def cells(im, n):
    C = im.size[0] // n; return [im.crop((i * C, 0, (i + 1) * C, im.size[1])) for i in range(n)]
def bb(c): return c.split()[3].point(lambda v: 255 if v > 40 else 0).getbbox()
def fit(c, ref, scale=True):
    """새 칸을 기존 칸(ref 목록)의 발 높이·키·가운데에 맞춤."""
    b = bb(c); rb = [bb(x) for x in ref if bb(x)]
    if not b or not rb: return c
    tb = np.median([x[3] for x in rb]); th = np.median([x[3] - x[1] for x in rb]); tc = np.median([(x[0] + x[2]) / 2 for x in rb])
    s = th / (b[3] - b[1]) if scale else 1.0
    if abs(s - 1) < 0.04: s = 1.0
    body = c.crop(b); body = body.resize((max(1, round(body.width * s)), max(1, round(body.height * s))), Image.LANCZOS) if s != 1 else body
    out = Image.new('RGBA', c.size, (0, 0, 0, 0))
    x = round(tc - body.width / 2) if scale else b[0]; y = round(tb - body.height)
    out.alpha_composite(body, (max(0, min(c.width - body.width, x)), max(0, y))); return out, round(s, 3)
def strip(cs):
    W = sum(c.width for c in cs); o = Image.new('RGBA', (W, cs[0].height)); x = 0
    for c in cs: o.alpha_composite(c, (x, 0)); x += c.width
    return o
for k in sys.argv[1:]:
    K = f'{D}/{k}'
    if not all(os.path.exists(f'{K}/{k}-{j}.png') for j in JOBS): print(k, '아직 4장 안 됨'); continue
    os.makedirs(f'{K}/keyed', exist_ok=True); os.makedirs(f'{K}/x2', exist_ok=True)
    for j, n in JOBS.items():
        src = f'{K}/{k}-{j}.png'; W, H = Image.open(src).size
        if abs(W / H - (n if j != 'attack-ends' else 2)) > 0.05: print(k, j, '비율 이상', W, H)
        key(src, f'{K}/keyed/{k}-{j}.png')
        if not os.path.exists(f'{K}/x2/{k}-{j}.png'):
            subprocess.run(['python3', '/home/user/tools3d/esrgan/up.py', 'anime', '2', f'{K}/keyed/{k}-{j}.png', f'{K}/x2/{k}-{j}.png'], check=True, capture_output=True)
    # 백업
    for d in ['dir', 'walk']:
        os.makedirs(f'{BK}/{d}', exist_ok=True)
        if not os.path.exists(f'{BK}/{d}/{k}.webp'): shutil.copy2(f'{A}/{d}/{k}.webp', f'{BK}/{d}/{k}.webp')
    old_d = cells(Image.open(f'{BK}/dir/{k}.webp').convert('RGBA'), 5)
    old_w = cells(Image.open(f'{BK}/walk/{k}.webp').convert('RGBA'), 10)
    C = old_d[0].height
    def norm(im, n): return [c.resize((C, C), Image.LANCZOS) if c.size != (C, C) else c for c in cells(im, n)]
    nd = norm(Image.open(f'{K}/x2/{k}-dir4.png'), 4); nw = norm(Image.open(f'{K}/x2/{k}-walk8.png'), 8)
    log = []
    dd = []
    for i in range(5):
        dd.append(old_d[i])
        if i < 4: c, s = fit(nd[i], old_d); dd.append(c); log.append(s)
    ww = []
    for i in range(5):
        ww += old_w[2 * i:2 * i + 2]
        if i < 4:
            for t in range(2): c, s = fit(nw[2 * i + t], old_w); ww.append(c); log.append(s)
    strip(dd).save(f'{A}/dir/{k}.webp', quality=90, method=4); strip(ww).save(f'{A}/walk/{k}.webp', quality=90, method=4)
    # react: 발 높이만 맞춤(자세마다 키가 달라서 크기는 그대로)
    fallen = Image.open(f'{A}/fallen/{k}.webp').convert('RGBA')
    rr = [fit(c, old_d, scale=False)[0] for c in norm(Image.open(f'{K}/x2/{k}-react.png'), 5)]
    os.makedirs(f'{A}/react', exist_ok=True); strip(rr).save(f'{A}/react/{k}.webp', quality=90, method=4)
    # attack ends: 칸 1024, attack 칸과 발 높이 맞춤
    at = Image.open(f'{A}/attack/{k}.webp').convert('RGBA'); AC = at.size[1]
    ae = [c.resize((AC, AC), Image.LANCZOS) if c.size != (AC, AC) else c for c in cells(Image.open(f'{K}/x2/{k}-attack-ends.png'), 2)]
    ae = [fit(c, cells(at, at.size[0] // AC), scale=False)[0] for c in ae]
    strip(ae).save(f'{A}/attack/{k}-ends.webp', quality=90, method=4)
    print(k, 'ok 크기맞춤', log)
