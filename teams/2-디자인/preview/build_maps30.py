#!/usr/bin/env python3
"""나라별 맵 30장 최종본 미리보기 (EDD2-28). 우선순위: v2(다시 그림) > out/dark(바닥 어둡게) > 1차.
    python3 teams/2-디자인/preview/build_maps30.py  → preview/maps30.html
"""
import base64, io, os
from PIL import Image
H = os.path.dirname(os.path.abspath(__file__)); D = os.path.join(H, '..', 'gpt-art')
rows = [l.rstrip('\n').split('\t') for l in open(os.path.join(D, 'g2-maps30', 'places.tsv'))]
names = '미국 독일 일본 프랑스 이탈리아 캐나다 한국 멕시코 호주 스페인 튀르키예 네덜란드 스위스 폴란드 이스라엘 스웨덴 아일랜드 오스트리아 콜롬비아 덴마크 체코 칠레 포르투갈 핀란드 그리스 뉴질랜드 헝가리 슬로바키아 룩셈부르크 리투아니아'.split()
hero = Image.open(os.path.join(H, '..', '..', '..', 'src', 'assets', 'dir', 'korea.webp')).convert('RGBA')
hero = hero.crop((0, 0, hero.height, hero.height)).resize((56, 56), Image.LANCZOS)


V3 = {}
for l in open(os.path.join(D, 'g2-maps-v3', '지시서.md'), encoding='utf-8'):
    c = [x.strip() for x in l.strip().strip('|').split('|')]
    if len(c) == 3 and c[0].endswith('.png'): V3[c[0][:-4]] = (c[1], c[2])


def pick(k):
    p3 = os.path.join(D, 'g2-maps-v3', k + '-2340.png')
    if os.path.exists(p3): return p3, 'v3 유명 장소 시안'
    for sub, tag in (('g2-maps30/v2', '다시 그림'), ('out/dark', '바닥 어둡게'), ('g2-maps30', '1차')):
        p = os.path.join(D, sub, k + '.png')
        if os.path.exists(p): return p, tag


cards = []; done = 0
for i, (k, place, desc) in enumerate(rows):
    p, tag = pick(k)
    if k in V3 and 'v3' in tag: place, desc = V3[k]
    im = Image.open(p).convert('RGBA').resize((768, 432), Image.LANCZOS); im.alpha_composite(hero, (356, 168))
    b = io.BytesIO(); im.convert('RGB').save(b, 'WEBP', quality=74)
    cards.append(f'<figure><img src="data:image/webp;base64,{base64.b64encode(b.getvalue()).decode()}" alt="{names[i]} {place}" loading="lazy"><figcaption><b>{i+1}. {names[i]}</b> · {place} <em>{tag}</em><span>{desc}</span></figcaption></figure>')
html = open(os.path.join(H, 'maps30.tpl.html'), encoding='utf-8').read().replace('{{cards}}', ''.join(cards))
open(os.path.join(H, 'maps30.html'), 'w', encoding='utf-8').write(html)
print('ok', os.path.getsize(os.path.join(H, 'maps30.html')) // 1024, 'KB')
