#!/usr/bin/env python3
"""G2 디자인팀 그림 점검 도구 (EDD2-5).

    python3 teams/2-디자인/점검.py            # 전체 점검
    python3 teams/2-디자인/점검.py --색만      # 보라·분홍 검사만
    python3 teams/2-디자인/점검.py --기준 3   # 보라·분홍 비율 기준 % (기본 5)

1. 시트 칸 규격: 게임 1 코드가 자르는 크기와 맞는지 (dir 5칸, walk 10칸 ...)
2. 금지 색: 보라·분홍이 불투명 부분의 기준% 넘게 섞인 그림
3. 용량: 폴더별·전체, ZIP 10MB 기준과 비교
그림은 고치지 않고 보고만 해요. 끝나면 문제 개수를 종료 코드로 돌려줘요.
"""
import colorsys
import os
import sys

from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'src', 'assets')
ZIP_LIMIT_MB = 250   # 사이트 한도 (사용자 2026-12-03 "한도에 맞춰서", 개발 EDD2-19). 첫 다운로드 50MB·모바일 20MB는 개발팀이 봐요
FILE_LIMIT = 1500

# 폴더: (칸 높이, 가로 칸 수 또는 None, 고정 크기 또는 None)
SPECS = {  # 2026-12-12 장수·맵 AI 2배 (스팀 품질, 원본 고해상도)
    'dir': (768, 5, None),
    'walk': (768, 10, None),
    'pose': (768, 12, None),
    'weapon': (None, None, (576, 480)),
    'skill/u': (None, None, (256, 256)),
    'skill/prop': (192, None, None),
    'attack': (1024, 6, None),      # 기본 공격 몸 6칸 × 옆·아래·위 (게임 1 EDDIE-73, 2026-12-06 동기화)
    'skill/prep': (256, 6, None),  # 준비 그림 (기 모으기·바닥 예고)
    'fx/melee': (256, 6, None),    # 근거리 연타 궤적
    'struct': (256, 4, None),      # 구조물 4단계 (EDD2-31)
    'map': (None, None, (4680, 2640)),  # 나라별 맵 바닥 (EDD2-28, 3대3 크기)
}


def webps(folder):
    d = os.path.join(ROOT, folder)
    return sorted(f for f in os.listdir(d) if f.endswith('.webp')) if os.path.isdir(d) else []


def check_sheets():
    bad = []
    for folder, (h, cols, fixed) in SPECS.items():
        for f in webps(folder):
            w, hh = Image.open(os.path.join(ROOT, folder, f)).size
            if fixed and (w, hh) != fixed:
                bad.append(f'{folder}/{f}: {w}×{hh} (기대 {fixed[0]}×{fixed[1]})')
            if h and hh != h:
                bad.append(f'{folder}/{f}: 높이 {hh} (기대 {h})')
            if h and cols and w != h * cols:
                bad.append(f'{folder}/{f}: {w}×{hh} = {w / hh:.1f}칸 (기대 {cols}칸)')
            if h and folder == 'skill/prop' and w % h:
                bad.append(f'{folder}/{f}: 너비 {w}가 칸 {h}로 안 나눠짐')
    return bad


def purple_ratio(path):
    im = Image.open(path).convert('RGBA')
    im.thumbnail((256, 256))
    opaque = hit = 0
    for r, g, b, a in (im.get_flattened_data() if hasattr(im, 'get_flattened_data') else im.getdata()):
        if a < 128:
            continue
        opaque += 1
        hue, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
        if 0.72 <= hue <= 0.95 and s >= 0.35 and v >= 0.35:   # 보라(260°)~분홍(340°)
            hit += 1
    return hit / opaque * 100 if opaque else 0.0


BODY_UI = ('map/', 'struct/', 'dir/', 'walk/', 'pose/', 'hero/', 'attack/', 'weapon/', 'flag/', 'title-bg', 'room')   # 금지 색 적용 (EDD2-14: 효과는 예외)


def check_colors(limit):
    bad = []
    for dirpath, _, files in os.walk(ROOT):
        for f in files:
            if f.endswith('.webp'):
                p = os.path.join(dirpath, f)
                r = purple_ratio(p)
                rel = os.path.relpath(p, ROOT)
                if r >= limit and rel.startswith(BODY_UI):
                    bad.append((r, rel))
    return [f'{n}: 보라·분홍 {r:.0f}%' for r, n in sorted(bad, reverse=True)]


def sizes():
    rows, total = [], 0
    for name in sorted(os.listdir(ROOT)):
        p = os.path.join(ROOT, name)
        s = sum(os.path.getsize(os.path.join(d, f)) for d, _, fs in os.walk(p) for f in fs) if os.path.isdir(p) else os.path.getsize(p)
        rows.append((s, name))
        total += s
    return sorted(rows, reverse=True), total


def main():
    args = sys.argv[1:]
    limit = float(args[args.index('--기준') + 1]) if '--기준' in args else 5.0
    problems = 0
    if '--색만' not in args:
        bad = check_sheets()
        print(f'## 1. 시트 칸 규격 — 문제 {len(bad)}개')
        print('\n'.join('- ' + b for b in bad) or '- 모두 맞아요')
        problems += len(bad)
    bad = check_colors(limit)
    print(f'\n## 2. 보라·분홍 {limit:g}% 이상 — {len(bad)}개 (장수 몸·UI만 검사, 스킬·맞음 효과는 예외 — EDD2-14)')
    print('\n'.join('- ' + b for b in bad) or '- 없어요')
    problems += len(bad)
    if '--색만' not in args:
        rows, total = sizes()
        n = sum(len(fs) for _, _, fs in os.walk(ROOT))
        print(f'\n파일 {n}개 (한도 {FILE_LIMIT})' + (' ⚠️ 넘음' if n > FILE_LIMIT else ''))
        problems += n > FILE_LIMIT
        print(f'\n## 3. 용량 — 전체 {total / 1e6:.1f}MB (사이트 한도 {ZIP_LIMIT_MB}MB)')
        for s, n in rows:
            print(f'- {n}: {s / 1e6:.2f}MB')
        if total / 1e6 > ZIP_LIMIT_MB:
            print(f'- ⚠️ 기준보다 {total / 1e6 - ZIP_LIMIT_MB:.1f}MB 많아요 (압축 전 크기)')
            problems += 1
    return min(problems, 125)


if __name__ == '__main__':
    sys.exit(main())
