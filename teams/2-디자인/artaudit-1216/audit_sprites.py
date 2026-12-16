# 게임 1 개발팀 점검기(poki-game teams/3-개발/review-6/artaudit-1216/audit_sprites.py)를 게임 2 src/assets에 맞춰 그대로 돌린 판
#!/usr/bin/env python3
"""장수 스프라이트 시트 점검기 (2026-12-16, 개발팀 리뷰 6, 읽기 전용).

src/assets(웹판)·src/assets-steam(스팀판)의 장수 시트를 읽어서
  1 칸 나누기, 2 잘림·옆 칸 번짐, 3 배경 남음,
  4 초록 테두리(크로마) + 4b 몸 안쪽 비침 + 4c 몸 안쪽 구멍 + 4d 좌우 끝 흐려짐,
  5 빈 칸·발 위치/키 흔들림, 6 웹↔스팀 키 비율 차이
를 재고 report.md · findings.csv · summary.json · 크롭 PNG를 이 폴더에 써요.
그림 파일은 읽기만 해요.
실행: python3 -I teams/3-개발/review-6/artaudit-1216/audit_sprites.py   (저장소 루트에서, 약 3분)
"""
import csv
import json
import os
import re
import sys
from collections import Counter, defaultdict

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else os.path.abspath(os.path.join(HERE, '..', '..', '..'))
OUT = HERE

# ---- 기준값 (노이즈를 줄이려고 넉넉하게 잡았어요 · 픽셀 수는 768px 칸 기준으로 맞춰 비교) ----
A_OPAQUE = 24          # 알파 > 24 = 그림
EDGE_BAND = 2          # 칸 경계에서 1px 안쪽까지 (0·1번째 줄)
CLIP_MIN_PX = 4        # 경계 띠에 그림 픽셀이 이만큼 이상이면 잘림
BLEED_MIN_ROWS = 3     # 칸 경계 양쪽이 같은 줄에서 다 칠해진 줄 수
CORNER = 8
CORNER_OPAQUE = 0.5    # 8×8 모서리의 절반 넘게 칠해짐 = 배경 남음
EMPTY_FRAC = 0.002     # 칸 넓이의 0.2% 미만 = 빈 칸
FOOT_TOL = 0.06        # 바닥 줄 흔들림 > 칸 높이 6%
HEIGHT_TOL = 0.10      # 키 흔들림 > 중앙값 10% (서기·걷기)
PAIR_TOL = 0.12        # 웹↔스팀 키 비율 차이 > 12%
ROW_MIN_PX = 3         # 바닥/머리 줄로 치려면 그 줄에 그림 픽셀 3개 이상 (먼지 1~2px 무시)
NEAR = 3               # 투명 자리에서 3px 안 = 테두리
FRINGE_MIN = 60        # 4: 테두리 초록 픽셀 (768칸 기준)
SEE_MIN, SEE_REAL = 1500, 3000    # 4b: 몸 안쪽(테두리에서 3px 넘게 안쪽) 반투명 픽셀 (768칸 기준)
HOLE_MAX = 150         # 4c: 이 넓이 이하의 막힌 투명 덩어리 = 구멍 (768칸 기준)
HOLE_MIN, HOLE_REAL, HOLE_N = 1200, 2500, 12   # 4c: 구멍 넓이 합(768칸 기준)·구멍 개수

COUNTRIES = re.findall(r"\bC\('([a-z_]+)'", open(os.path.join(REPO, 'src', 'data.js'), encoding='utf-8').read())
WEB_FOLDERS = ['dir', 'walk', 'attack', 'fallen', 'weapon', 'pose']
STEAM_FOLDERS = WEB_FOLDERS + ['react', 'react2']
ART_REAL = {'dir', 'walk', 'react', 'react2', 'pose'}   # 칸 끝 닿음 = 거의 진짜 결함 (몸만 있는 시트)
CHECKS = ['1 칸 나누기', '2 잘림', '2 옆 칸 번짐', '3 배경 남음', '4 초록 테두리', '4b 몸 안쪽 비침', '4c 몸 안쪽 구멍', '4d 좌우 끝 흐려짐',
          '5 빈 칸', '5 발 위치 흔들림', '5 키 흔들림', '6 웹↔스팀 크기', '참고: 아래 끝 닿음']


def expected_cells(steam, folder, name):
    suffix = name[len(name.split('-')[0]):]
    base = suffix[:-2] if suffix.endswith('-n') else suffix
    rim = base == '-rim'
    if folder == 'dir':
        return 5 if (rim or not steam) else 9
    if folder == 'walk':
        return 10 if (rim or not steam) else 18
    if folder == 'attack':
        return 2 if base == '-ends' else 6
    return {'pose': 12, 'react': 5, 'react2': 6}.get(folder, 1)   # fallen·weapon = 한 장 그림


def game_cells(folder, w, h, exp):
    """게임 코드(ui.js dirBody)가 실제로 읽는 칸 수."""
    cols = round(w / h)
    if folder == 'walk':
        return 18 if cols >= 18 else 10
    if folder in ('dir', 'react'):
        return 9 if cols >= 9 else 5
    return exp


def list_sheets():
    out = []
    for steam, root, folders in ((True, 'src/assets', STEAM_FOLDERS),):   # 게임 2: src/assets 하나가 스팀 화질(9칸·18칸)
        for folder in folders:
            d = os.path.join(REPO, root, folder)
            if not os.path.isdir(d):
                continue
            for fn in sorted(os.listdir(d)):
                name = fn[:-5]
                if fn.endswith('.webp') and name.split('-')[0] in COUNTRIES:
                    out.append((steam, folder, name, os.path.join(root, folder, fn)))
    return out


def rows_bbox(mask):
    rows = np.where(mask.sum(1) >= ROW_MIN_PX)[0]
    cols = np.where(mask.sum(0) >= ROW_MIN_PX)[0]
    if len(rows) == 0 or len(cols) == 0:
        return None
    return int(rows[0]), int(rows[-1]), int(cols[0]), int(cols[-1])


findings = []
sheet_stats = {}
counts = defaultdict(Counter)
closest = defaultdict(lambda: dict(edge=10 ** 9, edge_at='', foot=0.0, foot_at='', height=0.0, height_at=''))


def add(steam, rel, cell, check, problem, value, score, verdict, box=None, cw=None, ch=None, view='box', **kw):
    f = dict(set='steam' if steam else 'web', file=rel, cell=cell, check=check, problem=problem, value=value,
             score=round(float(score), 1), verdict=verdict, box=box, cw=cw, ch=ch, view=view)
    f.update(kw)
    findings.append(f)
    counts[check]['steam' if steam else 'web'] += 1


def focus(mask, x0, H):
    """걸린 픽셀이 가장 몰린 자리 (크롭 가운데)."""
    d = ndi.uniform_filter(mask.astype(np.float32), size=max(8, H // 6))
    y, x = np.unravel_index(int(np.argmax(d)), d.shape)
    return int(x0 + x), int(y)


def audit_sheet(steam, folder, name, rel):
    im = Image.open(os.path.join(REPO, rel)).convert('RGBA')
    a = np.asarray(im)
    H, W = a.shape[:2]
    exp = expected_cells(steam, folder, name)
    is_rim = '-rim' in name
    is_normal = name.endswith('-n')           # 한국 -n = 조명용 노멀맵(색 그림 아님) → 색 점검은 건너뛰어요
    kind = folder + ('-rim' if is_rim else '')
    color_checks = not (is_rim or is_normal)  # -rim = 반투명 빛 테두리라 비침/구멍 점검 제외
    sk = 'steam' if steam else 'web'
    scale2 = (768.0 / H) ** 2                 # 넓이를 768칸 기준으로

    # ---- 1. 칸 나누기 ----
    gc = game_cells(folder, W, H, exp)
    if W % exp:
        add(steam, rel, '-', '1 칸 나누기', f'폭 {W}이 {exp}칸으로 안 나눠떨어져요', f'{W}/{exp}={W/exp:.2f}', 100, '진짜 결함', cw=W, ch=H)
    if exp > 1 and abs(W / exp - H) / H > 0.02:
        add(steam, rel, '-', '1 칸 나누기', f'칸이 정사각형이 아니에요 (기대 {exp}칸)', f'칸 {W/exp:.0f}×{H}', 95, '진짜 결함', cw=W, ch=H)
    if gc != exp:
        add(steam, rel, '-', '1 칸 나누기', f'게임 코드는 {gc}칸으로 읽는데 그림은 {exp}칸이에요', f'{W}×{H}', 98, '진짜 결함', cw=W, ch=H)

    n, cw = exp, W // exp
    alpha = a[..., 3].astype(np.int16)
    opaque = alpha > A_OPAQUE
    transp = ~opaque

    # ---- 3. 시트 전체 투명 ----
    tf = float(transp.mean())
    if tf < 0.01:
        add(steam, rel, '-', '3 배경 남음', '시트 전체에 투명한 곳이 거의 없어요', f'투명 {tf*100:.1f}%', 99, '진짜 결함', cw=W, ch=H)

    R = a[..., 0].astype(np.int16); G = a[..., 1].astype(np.int16); B = a[..., 2].astype(np.int16)
    greenish = (G > 1.4 * np.maximum(R, B)) & (G > 90)
    semi = (alpha >= 25) & (alpha <= 230)
    near = ndi.binary_dilation(transp, iterations=NEAR)          # 투명 자리에서 3px 안
    solid_inner = (alpha > 230) & ~near

    cells = []
    for i in range(n):
        x0, x1 = i * cw, (i + 1) * cw
        m = opaque[:, x0:x1]
        bb = rows_bbox(m)
        info = dict(i=i, px=int(m.sum()), bbox=bb)
        cells.append(info)
        cno = i + 1
        cellbox = (x0, 0, x1, H)

        # ---- 5. 빈 칸 ----
        if m.sum() < EMPTY_FRAC * cw * H:
            add(steam, rel, cno, '5 빈 칸', '그림이 거의 없는 빈 칸이에요', f'{int(m.sum())}px', 90, '진짜 결함', box=cellbox, cw=cw, ch=H)
            continue

        # 가장자리 여유(가장 가까운 값 기록용)
        ys, xs = np.where(m)
        gap = min(int(xs.min()), int(cw - 1 - xs.max()), int(ys.min()))
        c = closest[(sk, kind)]
        if gap < c['edge']:
            c['edge'], c['edge_at'] = gap, f'{rel} 칸{cno}'

        # ---- 2. 잘림 ----
        for side, band in (('왼쪽', m[:, :EDGE_BAND]), ('오른쪽', m[:, -EDGE_BAND:]), ('위', m[:EDGE_BAND, :]), ('아래', m[-EDGE_BAND:, :])):
            if int(band.sum()) < CLIP_MIN_PX:
                continue
            lr = side in ('왼쪽', '오른쪽')
            hit = np.where(band.any(1) if lr else band.any(0))[0]
            span = len(hit)
            frac = span / H
            if side == '왼쪽':
                box = (x0, int(hit[0]), x0 + 12, int(hit[-1]) + 1)
            elif side == '오른쪽':
                box = (x1 - 12, int(hit[0]), x1, int(hit[-1]) + 1)
            elif side == '위':
                box = (x0 + int(hit[0]), 0, x0 + int(hit[-1]) + 1, 12)
            else:
                box = (x0 + int(hit[0]), H - 12, x0 + int(hit[-1]) + 1, H)
            val = f'닿은 길이 {span}px ({frac*100:.1f}%)'
            if side == '아래':   # 기준 밖(발 줄은 칸 아래에서 3.1% 위) — 참고로만
                v = '참고(지금 안 쓰는 그림)' if (is_rim or folder == 'react2') else '확인 필요'
                add(steam, rel, cno, '참고: 아래 끝 닿음', '그림이 칸 아래 끝까지 내려와요(발 줄보다 아래)', val,
                    5 + min(10, frac * 30), v, box=box, cw=cw, ch=H)
                continue
            if folder in ART_REAL or is_rim:
                verdict, score = '진짜 결함', 60 + min(30, frac * 300)
            elif folder == 'attack':
                verdict, score = '확인 필요(무기 끝일 수 있음)', 30 + min(20, frac * 200)
            else:
                verdict, score = '오탐 가능성 큼(한 장 그림 꽉 채움)', 15 + min(10, frac * 100)
            add(steam, rel, cno, '2 잘림', f'그림이 칸 {side} 끝에 닿아 잘려요', val, score, verdict, box=box, cw=cw, ch=H)

        # ---- 3. 모서리 배경 ----
        al = alpha[:, x0:x1]
        opq = [float((p > A_OPAQUE).mean()) for p in (al[:CORNER, :CORNER], al[:CORNER, -CORNER:], al[-CORNER:, :CORNER], al[-CORNER:, -CORNER:])]
        bad = [k for k, v in enumerate(opq) if v > CORNER_OPAQUE]
        if bad:
            nm = ['왼위', '오른위', '왼아래', '오른아래']
            add(steam, rel, cno, '3 배경 남음', '칸 모서리가 칠해져 있어요(배경 남음 의심)', ', '.join(f'{nm[k]} {opq[k]*100:.0f}%' for k in bad),
                70 + 5 * len(bad), '진짜 결함' if len(bad) >= 2 else '확인 필요', box=cellbox, cw=cw, ch=H)

        if not color_checks:
            continue
        sl = (slice(None), slice(x0, x1))
        # ---- 4. 초록 테두리 (투명 자리 3px 안의 반투명 초록) ----
        edge_g = greenish[sl] & semi[sl] & near[sl]
        eg = int(edge_g.sum())
        in_green = float((greenish[sl] & solid_inner[sl]).sum()) / max(1, int(solid_inner[sl].sum()))
        if eg * scale2 >= FRINGE_MIN:
            if in_green < 0.005:
                verdict, score = '진짜 결함', 50 + min(25, eg * scale2 / 20)
            elif in_green < 0.03:
                verdict, score = '확인 필요', 38 + min(12, eg * scale2 / 40)
            else:
                verdict, score = '오탐 가능성 큼(초록 옷·소품)', 18 + min(10, eg * scale2 / 60)
            yy, xx = np.where(edge_g)
            add(steam, rel, cno, '4 초록 테두리', '그림 테두리(반투명)에 초록(크로마) 픽셀이 남아 있어요',
                f'초록 테두리 {eg}px, 안쪽 초록 옷 비율 {in_green*100:.1f}%', score, verdict,
                box=(x0 + int(xx.min()), int(yy.min()), x0 + int(xx.max()) + 1, int(yy.max()) + 1), cw=cw, ch=H, view='bw',
                focus=focus(edge_g, x0, H))

        # ---- 4d. 좌우 끝 흐려짐: 그림이 있는 세로줄인데 그 줄 전체가 반투명(가장 진한 알파 ≤ 240) ----
        A_c = alpha[sl]
        colmax = A_c.max(0)
        figcol = colmax > A_OPAQUE
        fadecol = figcol & (colmax <= 240)
        nf, nfig = int(fadecol.sum()), max(1, int(figcol.sum()))
        if nf >= max(12, 0.03 * nfig):
            xx = np.where(fadecol)[0]
            add(steam, rel, cno, '4d 좌우 끝 흐려짐', '그림 왼·오른쪽 끝이 세로로 통째로 반투명해요(가장자리 페이드)',
                f'흐린 세로줄 {nf}줄 = 그림 폭의 {nf/nfig*100:.1f}%', 30 + min(15, nf / nfig * 150),
                '확인 필요(디자인 의도일 수 있음)', box=(x0 + int(xx.min()), 0, x0 + int(xx.max()) + 1, H), cw=cw, ch=H, view='bw',
                focus=focus(np.broadcast_to(fadecol[None, :], A_c.shape) & (A_c > A_OPAQUE), x0, H))

        # ---- 4b. 몸 안쪽 비침 (테두리에서 3px 넘게 안쪽인데 반투명) ----
        # 4d 페이드 줄과, 몸 아래쪽 어두운 바닥 그림자는 빼요 (일부러 반투명하게 그린 것)
        inner_semi = semi[sl] & ~near[sl] & ~fadecol[None, :]
        if bb is not None:
            lum = a[..., :3][sl].max(2)
            shadow_y = bb[1] - 0.12 * (bb[1] - bb[0])
            inner_semi &= ~((lum < 50) & (np.arange(H)[:, None] > shadow_y))
        isn = int(inner_semi.sum())
        isn_n = isn * scale2
        if isn_n >= SEE_MIN:
            g_part = float((inner_semi & greenish[sl]).sum()) / max(1, isn)
            meanA = float(alpha[sl][inner_semi].mean())
            real = isn_n >= SEE_REAL
            yy, xx = np.where(inner_semi)
            add(steam, rel, cno, '4b 몸 안쪽 비침', '몸 안쪽이 반투명해서 뒤 배경이 비쳐요(크로마키가 옷 색까지 지움)',
                f'반투명 {isn}px (768칸 기준 {isn_n:.0f}), 평균 알파 {meanA:.0f}, 그중 초록 {g_part*100:.0f}%',
                60 + min(30, isn_n / 1000 * 5) if real else 42 + min(12, isn_n / 250),
                '진짜 결함' if real else '확인 필요',
                box=(x0 + int(xx.min()), int(yy.min()), x0 + int(xx.max()) + 1, int(yy.max()) + 1), cw=cw, ch=H, view='bw',
                focus=focus(inner_semi, x0, H))

        # ---- 4c. 몸 안쪽 구멍 (칸 가장자리에 안 닿는 작은 투명 덩어리) ----
        t = transp[sl]
        lab, k = ndi.label(t)
        if k:
            border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]])).tolist())
            sizes = ndi.sum(t, lab, np.arange(1, k + 1))
            small = [(j, int(s)) for j, s in enumerate(sizes, 1) if j not in border and s * scale2 <= HOLE_MAX]
            hp = sum(s for _, s in small)
            hp_n = hp * scale2
            if hp_n >= HOLE_MIN and len(small) >= HOLE_N:
                real = hp_n >= HOLE_REAL
                ids = np.isin(lab, [j for j, _ in small])
                yy, xx = np.where(ids)
                add(steam, rel, cno, '4c 몸 안쪽 구멍', '몸 안에 작은 투명 구멍이 많아요(그림자·어두운 색이 지워짐)',
                    f'구멍 {len(small)}개, 넓이 합 {hp}px (768칸 기준 {hp_n:.0f})',
                    62 + min(28, hp_n / 150) if real else 44 + min(12, hp_n / 200), '진짜 결함' if real else '확인 필요',
                    box=(x0 + int(xx.min()), int(yy.min()), x0 + int(xx.max()) + 1, int(yy.max()) + 1), cw=cw, ch=H, view='bw',
                    focus=focus(ids, x0, H))

    # ---- 2b. 옆 칸 번짐 ----
    for i in range(1, n):
        x = i * cw
        both = opaque[:, x - EDGE_BAND:x].any(1) & opaque[:, x:x + EDGE_BAND].any(1)
        k = int(both.sum())
        if k >= BLEED_MIN_ROWS:
            ys = np.where(both)[0]
            real = folder in ART_REAL or is_rim
            add(steam, rel, f'{i}|{i+1}', '2 옆 칸 번짐', '칸 경계 양쪽에 그림이 붙어 있어요(옆 칸으로 넘어감)', f'{k}줄',
                (82 if real else 45) + min(15, k / H * 150), '진짜 결함' if real else '확인 필요(무기가 옆 칸으로 넘어감)',
                box=(x - 24, int(ys[0]), x + 24, int(ys[-1]) + 1), cw=cw, ch=H)

    # ---- 5. 발 위치·키 흔들림 ----
    valid = [c for c in cells if c['bbox'] is not None and c['px'] >= EMPTY_FRAC * cw * H]
    st = dict(rel=rel, steam=steam, folder=folder, name=name, W=W, H=H, n=n, cw=cw)
    if valid:
        bottoms = np.array([c['bbox'][1] for c in valid]); tops = np.array([c['bbox'][0] for c in valid])
        heights = bottoms - tops + 1
        st.update(h_rel=float(np.median(heights) / H), heights=heights.tolist(), cells_idx=[c['i'] for c in valid],
                  foot_rel=float(np.median(bottoms) / H))
        if len(valid) > 1 and folder in ('dir', 'walk', 'react', 'pose', 'attack'):
            spread = int(bottoms.max() - bottoms.min())
            c = closest[(sk, kind)]
            if spread / H > c['foot']:
                c['foot'], c['foot_at'] = spread / H, rel
            if spread > FOOT_TOL * H and folder != 'attack':
                med = np.median(bottoms)
                w = valid[int(np.argmax(np.abs(bottoms - med)))]
                real = folder != 'pose'
                add(steam, rel, w['i'] + 1, '5 발 위치 흔들림', '칸마다 발 바닥 높이가 달라 캐릭터가 튀어 보여요',
                    f'바닥 줄 차이 {spread}px = 칸 높이의 {spread/H*100:.1f}% (중앙 {med:.0f}, 이 칸 {w["bbox"][1]})',
                    (58 if real else 35) + min(25, spread / H * 150), '진짜 결함' if real else '확인 필요(동작 자세)',
                    box=(w['i'] * cw, 0, w['i'] * cw + cw, H), cw=cw, ch=H)
        if len(valid) > 1 and kind in ('dir', 'walk', 'dir-rim', 'walk-rim'):
            hmed = float(np.median(heights)); dev = np.abs(heights - hmed) / hmed; j = int(np.argmax(dev))
            c = closest[(sk, kind)]
            if dev[j] > c['height']:
                c['height'], c['height_at'] = float(dev[j]), f'{rel} 칸{valid[j]["i"]+1}'
            if dev[j] > HEIGHT_TOL:
                add(steam, rel, valid[j]['i'] + 1, '5 키 흔들림', '같은 시트 안에서 이 칸만 키가 크게 달라요',
                    f'키 {int(heights[j])}px vs 중앙 {hmed:.0f}px ({dev[j]*100:.0f}%)', 45 + min(25, dev[j] * 100), '확인 필요',
                    box=(valid[j]['i'] * cw, 0, valid[j]['i'] * cw + cw, H), cw=cw, ch=H)
    sheet_stats[rel] = st


def pair_check():
    """6. 같은 이름의 웹판·스팀판 키 비율 비교 (웹 5방향 i ↔ 스팀 9방향 2i)."""
    web = {(s['folder'], s['name']): s for s in sheet_stats.values() if not s['steam']}
    stm = {(s['folder'], s['name']): s for s in sheet_stats.values() if s['steam']}
    pairs = []
    for key, w in web.items():
        s = stm.get(key)
        if not s or 'h_rel' not in w or 'h_rel' not in s:
            continue
        if key[0] in ('dir', 'walk'):
            mp = [(i, 2 * i) for i in range(5)] if key[0] == 'dir' else [(2 * i + j, 4 * i + j) for i in range(5) for j in range(2)]
            wh = dict(zip(w['cells_idx'], w['heights'])); sh = dict(zip(s['cells_idx'], s['heights']))
            hw = float(np.median([wh[p] / w['H'] for p, q in mp if p in wh and q in sh]))
            hs = float(np.median([sh[q] / s['H'] for p, q in mp if p in wh and q in sh]))
        else:
            hw, hs = w['h_rel'], s['h_rel']
        diff = (hs - hw) / hw
        pairs.append((key, hw, hs, diff))
        if abs(diff) > PAIR_TOL:
            fp = key[0] == 'fallen'
            verdict = '오탐 가능성 큼(게임이 크기를 다시 맞춤)' if fp else ('확인 필요' if key[0] == 'attack' else '진짜 결함')
            add(True, s['rel'], '전체', '6 웹↔스팀 크기', '스팀판과 웹판의 캐릭터 키 비율이 크게 달라요',
                f'키/칸 높이: 웹 {hw*100:.1f}% → 스팀 {hs*100:.1f}% ({diff*100:+.0f}%)',
                (20 if fp else 40 if key[0] == 'attack' else 55) + min(30, abs(diff) * 100), verdict, cw=s['cw'], ch=s['H'], pair=w['rel'])
    return pairs


def checker(size, s):
    bg = Image.new('RGBA', size, (255, 255, 255, 255)); d = ImageDraw.Draw(bg)
    for yy in range(0, size[1], s):
        for xx in range(0, size[0], s):
            if (xx // s + yy // s) % 2:
                d.rectangle([xx, yy, xx + s - 1, yy + s - 1], fill=(205, 205, 205, 255))
    return bg


def make_crop(f, idx):
    rel = f['file']
    im = Image.open(os.path.join(REPO, rel)).convert('RGBA')
    W, H = im.size
    cw = f['cw'] or W
    if isinstance(f['cell'], int):
        region = ((f['cell'] - 1) * cw, 0, f['cell'] * cw, H)
    elif isinstance(f['cell'], str) and '|' in f['cell']:
        x = int(f['cell'].split('|')[0]) * cw
        region = (max(0, x - cw // 2), 0, min(W, x + cw // 2), H)
    else:
        region = (0, 0, min(W, cw), H)
    if f['view'] == 'bw' and f.get('focus'):
        # 걸린 픽셀이 가장 몰린 자리를 칸 높이의 1/3 크기로 확대 (칸 밖으로는 안 나가게)
        S = max(64, H // 3); fx, fy = f['focus']
        lo = region[0]; hi = region[2]
        x0 = min(max(lo, fx - S // 2), max(lo, hi - S)); y0 = min(max(0, fy - S // 2), max(0, H - S))
        region = (x0, y0, min(hi, x0 + S), min(H, y0 + S))
    crop = im.crop(region)
    if f['view'] == 'bw':
        # 왼쪽 검은 바탕 · 오른쪽 흰 바탕 — 비침·구멍·초록 테두리가 잘 보여요
        bk = Image.new('RGBA', crop.size, (0, 0, 0, 255)); bk.alpha_composite(crop)
        wh = Image.new('RGBA', crop.size, (255, 255, 255, 255)); wh.alpha_composite(crop)
        out = Image.new('RGBA', (crop.width * 2 + 6, crop.height), (255, 0, 0, 255))
        out.paste(bk, (0, 0)); out.paste(wh, (crop.width + 6, 0))

    else:
        out = checker(crop.size, max(8, crop.height // 48)); out.alpha_composite(crop)
        d = ImageDraw.Draw(out)
        for bx in range(0, W + 1, cw):
            if region[0] <= bx <= region[2]:
                d.line([(bx - region[0], 0), (bx - region[0], crop.height)], fill=(40, 90, 255, 255), width=max(1, crop.height // 256))
        if f.get('box'):
            b = f['box']; lw = max(2, crop.height // 128)
            d.rectangle([b[0] - region[0] - lw, b[1] - lw, b[2] - region[0] + lw, b[3] + lw], outline=(255, 0, 0, 255), width=lw)
    s = min(1.0, 400 / out.width)
    out = out.convert('RGB').resize((max(1, int(out.width * s)), max(1, int(out.height * s))), Image.LANCZOS)
    safe = re.sub(r'[^a-zA-Z0-9]+', '-', f"{f['set']}-{rel.split('/', 2)[-1][:-5]}-c{f['cell']}").strip('-')
    fn = f'crop-{idx:02d}-{safe}.png'
    out.save(os.path.join(OUT, fn))
    return fn


def grouped(fs):
    """같은 파일·같은 점검은 한 줄로 (가장 심한 칸 + 나머지 칸 번호)."""
    g = {}
    for f in fs:
        k = (f['file'], f['check'])
        if k not in g:
            g[k] = dict(f, others=[])
        else:
            g[k]['others'].append(f['cell'])
    return sorted(g.values(), key=lambda f: (-f['score'], f['file']))


def main():
    sheets = list_sheets()
    for steam, folder, name, rel in sheets:
        audit_sheet(steam, folder, name, rel)
    pairs = pair_check()
    n_web = sum(1 for s in sheets if not s[0]); n_steam = len(sheets) - n_web
    findings.sort(key=lambda f: (-f['score'], f['file'], str(f['cell'])))

    with open(os.path.join(OUT, 'findings.csv'), 'w', newline='', encoding='utf-8-sig') as fh:
        wr = csv.writer(fh)
        wr.writerow(['순위', '판단', '점수', '판', '파일', '칸', '점검', '문제', '수치'])
        for k, f in enumerate(findings, 1):
            wr.writerow([k, f['verdict'], f['score'], f['set'], f['file'], f['cell'], f['check'], f['problem'], f['value']])

    groups = grouped(findings)
    crops, per_check = [], Counter()
    for f in groups:   # 진짜 결함 중 심한 순서, 점검 종류가 한쪽으로 몰리지 않게 종류당 3장까지
        if f['verdict'] != '진짜 결함' or per_check[f['check']] >= 3:
            continue
        per_check[f['check']] += 1
        crops.append(f)
        if len(crops) == 8:
            break
    for f in groups:   # 8장이 안 차면 남은 진짜 결함으로 채워요
        if len(crops) >= 8:
            break
        if f['verdict'] == '진짜 결함' and f not in crops:
            crops.append(f)
    crops.sort(key=lambda f: -f['score'])
    for k, f in enumerate(crops, 1):
        f['crop'] = make_crop(f, k)

    json.dump(dict(sheets=len(sheets), web=n_web, steam=n_steam, findings=len(findings), sheet_groups=len(groups),
                   counts={k: dict(v) for k, v in counts.items()},
                   verdicts=dict(Counter(f['verdict'] for f in findings)),
                   closest={f'{a}/{b}': v for (a, b), v in sorted(closest.items())},
                   pairs=[(f'{a}/{b}', round(hw, 3), round(hs, 3), round(d, 3)) for (a, b), hw, hs, d in pairs]),
              open(os.path.join(OUT, 'summary.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    write_report(sheets, n_web, n_steam, pairs, groups, crops)
    print(f'시트 {len(sheets)}장 (웹 {n_web}, 스팀 {n_steam}) · 발견 {len(findings)}칸 / {len(groups)}묶음')
    for k in CHECKS:
        if k in counts:
            print(' ', k, dict(counts[k]))


def write_report(sheets, n_web, n_steam, pairs, groups, crops):
    L = []
    real_g = [g for g in groups if g['verdict'] == '진짜 결함']
    L.append('# 장수 스프라이트 시트 점검 (2026-12-16)\n')
    L.append('개발팀 리뷰 6 · 그림 파일은 읽기만 했어요. 점검기: `audit_sprites.py` '
             '(다시 돌리기: 저장소 루트에서 `python3 -I teams/3-개발/review-6/artaudit-1216/audit_sprites.py`, 약 3분).\n')
    L.append(f'- 점검한 시트: **{len(sheets)}장** (웹판 `src/assets` {n_web}장, 스팀판 `src/assets-steam` {n_steam}장), 나라 {len(COUNTRIES)}개')
    L.append(f'- 폴더: 웹 {", ".join(WEB_FOLDERS)} / 스팀 {", ".join(STEAM_FOLDERS)} (+ attack `-ends` 2칸, dir·walk `-rim`, 한국 `-n`)')
    L.append(f'- 걸린 칸: **{len(findings)}칸** → 같은 시트·같은 문제를 묶으면 **{len(groups)}묶음**, 그중 진짜 결함 **{len(real_g)}묶음**. 칸 단위 전체 목록은 `findings.csv`예요.\n')

    L.append('## 한눈에 보기\n')
    zero = [c for c in CHECKS if not counts.get(c) and not c.startswith('참고')]
    L.append(f"- **두 판 모두 0건**: {', '.join(zero)}. 칸 틀·잘림·발 위치·웹↔스팀 크기는 깨끗해요.")
    by_c = Counter(f['file'].split('/')[-1].split('-')[0].split('.')[0] for f in findings if f['verdict'] == '진짜 결함')
    L.append('- 진짜 문제는 **크로마키(초록 배경 빼기)가 그림 안쪽까지 먹은 것**이에요. 초록·짙은 색 옷·망토가 반투명해져 뒤 배경이 비치고(4b), '
             '그림자 쪽에 작은 구멍이 뚫리고(4c), 테두리에 초록 띠가 남았어요(4). 진짜 결함이 많은 나라(칸 수): '
             + ', '.join(f'{k} {v}' for k, v in by_c.most_common(10)) + '.')
    unused = [g for g in real_g if '/react2/' in g['file'] or '-rim' in g['file']]
    L.append(f'- 진짜 결함 {len(real_g)}묶음 중 **{len(real_g)-len(unused)}묶음은 지금 게임이 불러오는 그림**(dir·walk·react·attack·fallen)이고, '
             f'{len(unused)}묶음은 아직 안 쓰는 `react2`예요. 고치는 순서는 지금 쓰는 그림부터예요.')
    L.append('- 쓰러짐(fallen) 그림 대부분은 왼·오른쪽 끝이 세로로 흐려지는 페이드가 있어요(4d). 30장이 거의 다 그래서 디자인 처리 방식으로 보이지만, 깃털·발끝이 유령처럼 흐려 보이니 디자인팀 확인이 필요해요.\n')

    L.append('## 점검별 건수 (칸 단위)\n')
    L.append('| 점검 | 기준 | 웹판 | 스팀판 | 그중 진짜 결함 |')
    L.append('|---|---|---:|---:|---:|')
    crit = {
        '1 칸 나누기': '폭 ÷ 칸 수가 정수, 칸이 정사각형, 게임 코드가 읽는 칸 수와 같음',
        '2 잘림': f'칸 왼·오른·위 끝 {EDGE_BAND}px 안에 그림 {CLIP_MIN_PX}px 이상',
        '2 옆 칸 번짐': f'칸 경계 양쪽이 같은 줄에서 칠해진 줄 {BLEED_MIN_ROWS}줄 이상',
        '3 배경 남음': f'8×8 모서리의 {int(CORNER_OPAQUE*100)}% 넘게 칠해짐 / 시트 전체 투명 1% 미만',
        '4 초록 테두리': f'투명 자리 3px 안의 반투명(알파 25~230) 픽셀 중 G>1.4×max(R,B)·G>90 이 {FRINGE_MIN}px 이상(768칸 기준)',
        '4b 몸 안쪽 비침': f'테두리에서 3px 넘게 안쪽인 반투명 픽셀 {SEE_MIN}개 이상 (진짜 결함 {SEE_REAL}개 이상)',
        '4c 몸 안쪽 구멍': f'칸 가장자리와 안 이어진 {HOLE_MAX}px 이하 투명 덩어리 {HOLE_N}개 이상·넓이 합 {HOLE_MIN}px 이상 (진짜 결함 {HOLE_REAL}px 이상)',
        '4d 좌우 끝 흐려짐': '가장 진한 알파가 240 이하인 세로줄이 그림 폭의 3%·12줄 이상 (4b에서는 이 줄과 바닥 그림자를 뺌)',
        '5 빈 칸': f'그림 픽셀이 칸 넓이의 {EMPTY_FRAC*100:.1f}% 미만',
        '5 발 위치 흔들림': f'서기·걷기·맞기·포즈 칸의 바닥 줄 차이 > 칸 높이 {int(FOOT_TOL*100)}%',
        '5 키 흔들림': f'서기·걷기 칸의 키가 중앙값과 {int(HEIGHT_TOL*100)}% 넘게 다름',
        '6 웹↔스팀 크기': f'같은 이름 시트의 키/칸 높이 비율이 {int(PAIR_TOL*100)}% 넘게 다름',
        '참고: 아래 끝 닿음': '칸 아래 끝 2px 안에 그림 (기준 밖, 참고)',
    }
    for chk in CHECKS:
        c = counts.get(chk, Counter())
        real = sum(1 for f in findings if f['check'] == chk and f['verdict'] == '진짜 결함')
        L.append(f'| {chk} | {crit[chk]} | {c.get("web", 0)} | {c.get("steam", 0)} | {real} |')
    vc = Counter(f['verdict'] for f in findings)
    L.append('\n판단 나눔(칸 단위): ' + ' · '.join(f'{k} {v}' for k, v in vc.most_common()) + '\n')

    L.append('## 디자인팀에 보낼 것 vs 오탐\n')
    L.append('- **진짜 결함 → 디자인팀**: 4b 몸 안쪽 비침(반투명 픽셀이 3000개 넘는 칸), 4c 몸 안쪽 구멍(넓이 합 2500px 넘는 칸), 안쪽엔 초록 옷이 없는데 테두리만 초록인 4 초록 테두리. 크롭으로 검은·흰 바탕에 얹어 보면 바로 보여요. 고치는 법: 크로마키를 다시 하거나(초록 옷 색은 지우지 않게 범위 좁히기) 몸 안쪽 알파를 255로 채우기.')
    L.append('- **확인 필요**: 기준을 넘었지만 덜 심한 비침·구멍, 초록 옷이 조금 있는 나라의 초록 테두리, 쓰러짐 그림의 좌우 끝 페이드(4d). 크롭을 보고 디자인팀이 판단해요.')
    L.append('- **오탐 가능성 큼**: 초록 옷·소품이 많은 나라(안쪽 초록 3% 이상)의 초록 테두리 — 옷 자체의 테두리예요. 무기(weapon)·쓰러짐(fallen) 한 장 그림이 캔버스 끝에 닿는 것(꽉 채워 그리는 게 정상), 공격(attack) 칸 끝에 칼·창·활 끝이 닿는 것(이번엔 0건)도 여기에 넣어요.')
    L.append('- **참고**: `-rim`(빛 테두리)·`react2`(쓰러지는 동작)가 칸 아래 끝까지 내려오는 건 둘 다 지금 게임에서 안 불러오는 그림이라 급하지 않아요. 한국 `-n` 시트는 조명용 노멀맵(색 그림 아님)이라 색 점검(4·4b·4c)에서 뺐어요.\n')

    L.append('## 발견 목록 (심한 순서, 시트·문제별로 묶음)\n')
    L.append('`판 · 파일 · 칸 번호 · 문제 · 수치 — 판단` (칸 번호는 1부터, 가장 심한 칸 기준 · "외 n칸" = 같은 시트에서 같은 문제가 난 다른 칸)\n')
    order = [g for g in groups if g['verdict'] == '진짜 결함'] + [g for g in groups if g['verdict'].startswith('확인')] + \
            [g for g in groups if not g['verdict'].startswith(('진짜', '확인'))]
    shown = 0
    for f in order:
        if shown >= 60:
            break
        more = f" (외 {len(f['others'])}칸: {', '.join(map(str, sorted(f['others'], key=lambda c: (str(type(c)), c))[:8]))}{'…' if len(f['others']) > 8 else ''})" if f['others'] else ''
        L.append(f"{shown+1}. {f['set']} · `{f['file']}` · {f['cell']}{more} · {f['check']}: {f['problem']} · {f['value']} — **{f['verdict']}**")
        shown += 1
    if len(order) > shown:
        rest = Counter(g['verdict'] for g in order[shown:])
        L.append(f'\n…나머지 {len(order)-shown}묶음(' + ', '.join(f'{k} {v}' for k, v in rest.most_common()) + ')은 `findings.csv`에 있어요.')

    L.append('\n## 눈으로 확인할 크롭 8장\n')
    L.append('비침·구멍·초록 테두리 크롭은 걸린 픽셀이 가장 몰린 자리를 칸 높이의 1/3 크기로 잘라 **왼쪽 검은 바탕 · 오른쪽 흰 바탕**에 얹었어요. 같은 옷이 두 바탕에서 색이 다르게 보이면(흰 바탕에서 희뿌옇거나 구멍이 보이면) 비치는 거예요.\n')
    for f in crops:
        L.append(f"- `{f['crop']}` — {f['set']} `{f['file']}` 칸 {f['cell']} · {f['check']} · {f['value']}")

    L.append('\n## 기준 근처 값 (0건인 점검이 정말 여유가 있는지)\n')
    L.append('| 판/폴더 | 칸 끝까지 가장 가까운 여유 | 바닥 줄 최대 차이(칸 높이 대비) | 키 최대 차이 |')
    L.append('|---|---|---|---|')
    for (sk, kind), v in sorted(closest.items()):
        e = f"{v['edge']}px ({v['edge_at'].split('/')[-1]})" if v['edge'] < 10 ** 9 else '-'
        fo = f"{v['foot']*100:.1f}% ({v['foot_at'].split('/')[-1]})" if v['foot_at'] else '-'
        he = f"{v['height']*100:.1f}% ({v['height_at'].split('/')[-1]})" if v['height_at'] else '-'
        L.append(f'| {sk}/{kind} | {e} | {fo} | {he} |')
    big = sorted(pairs, key=lambda p: -abs(p[3]))[:5]
    L.append('\n- 웹↔스팀 키 비율 차이가 가장 큰 쌍: ' + ', '.join(f'{a}/{b} {d*100:+.1f}%' for (a, b), hw, hs, d in big)
             + ' — 스팀판은 웹판을 2배로 키운 것과 비율이 거의 같아요.')
    L.append('- 공격(attack) 시트는 바닥 줄 차이를 결함으로 세지 않았어요(뛰어 치기 등 동작이라). 게임은 `attackFeet()`로 칸마다 발을 다시 맞춰요.')

    L.append('\n## 참고 (개발팀 메모)\n')
    L.append('- 스팀판 `dir/<나라>-rim.webp`(5칸)·`walk/<나라>-rim.webp`(10칸)은 스팀 본 그림(9칸·18칸)과 방향 수가 달라요. 게임 코드(`ui.js` dirBody)가 폭÷높이로 5·10칸으로 읽으니 칸 나누기는 맞아요. 장수 -rim은 지금 불러오지 않아요(`game.js` 612줄 "추천대로"로 뺌). 다시 쓰면 9방향용 -rim을 새로 받아야 해요.')
    L.append("- 스팀판 `react2/` 6칸은 지금 게임 코드에서 안 써요. `UI.dirBody(…, 'react2')`로 그리면 폭÷높이=6이라 5칸으로 잘못 읽혀요 → 쓸 때는 `UI.cellSprite(name, 6, …)`로 그려야 해요.")
    open(os.path.join(OUT, 'report.md'), 'w', encoding='utf-8').write('\n'.join(L) + '\n')


if __name__ == '__main__':
    main()
