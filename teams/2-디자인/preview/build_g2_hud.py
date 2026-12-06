#!/usr/bin/env python3
"""G2 디자인 시안 페이지 만들기 (EDD2-21). 그림은 src/assets에서 잘라 data URI로 넣어요.
    python3 teams/2-디자인/preview/build_g2_hud.py   → teams/2-디자인/preview/g2-hud.html
"""
import base64, io, os
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
A = os.path.join(HERE, '..', '..', '..', 'src', 'assets')


def uri(im, q=82):
    b = io.BytesIO(); im.save(b, 'WEBP', quality=q); return 'data:image/webp;base64,' + base64.b64encode(b.getvalue()).decode()


def cell(k, i, flip=False, h=96):
    im = Image.open(f'{A}/dir/{k}.webp').convert('RGBA').crop((i * 192, 0, i * 192 + 192, 192))
    if flip: im = im.transpose(Image.FLIP_LEFT_RIGHT)
    return uri(im.resize((h, h), Image.LANCZOS))


def face(k, h=72):
    im = Image.open(f'{A}/hero/{k}.webp').convert('RGBA')
    w, hh = im.size; im = im.crop((0, 0, w, int(hh * .42)))
    return uri(im.resize((int(im.width * h / im.height), h), Image.LANCZOS))


def full(k, h=300, cut=False):
    im = Image.open(f'{A}/hero/{k}{"-cutin" if cut else ""}.webp').convert('RGBA')
    return uri(im.resize((int(im.width * h / im.height), h), Image.LANCZOS))


def fxframe(name, i, n=6, size=160):
    im = Image.open(f'{A}/{name}.webp').convert('RGBA'); c = im.height
    return uri(im.crop((i * c, 0, i * c + c, c)).resize((size, size), Image.LANCZOS))


FLOOR = os.path.join(HERE, '..', 'gpt-art', 'g2-map1', 'floor.png')   # 맵 1 문 막은 바닥 (EDD2-27, 사용자 "문 없애셈")
room = Image.open(FLOOR if os.path.exists(FLOOR) else f'{A}/room.webp').convert('RGB').resize((1920, 1080), Image.LANCZOS)
room = room.crop((240, 220, 1680, 886)).resize((1100, 509), Image.LANCZOS)
D = {
    'room': uri(room, 70),
    'me': cell('korea', 2), 'foe': cell('japan', 2, True),
    'a1': cell('germany', 1), 'a2': cell('france', 3), 'e1': cell('usa', 1, True), 'e2': cell('spain', 3, True),
    'fme': face('korea'), 'ffoe': face('japan'),
    'fa1': face('germany'), 'fa2': face('france'), 'fe1': face('usa'), 'fe2': face('spain'),
    'win': full('korea', 300, True), 'lose': full('japan', 220),
    'hit': fxframe('fx/hit', 2),
    'cards': [uri(Image.open(f'{A}/item/card-{c}.webp').convert('RGBA').resize((96, 96))) for c in ('atk', 'move', 'big')],
}
tpl = open(os.path.join(HERE, 'g2-hud.tpl.html'), encoding='utf-8').read()
for k, v in D.items():
    if isinstance(v, list):
        for i, x in enumerate(v): tpl = tpl.replace('{{%s%d}}' % (k, i), x)
    else:
        tpl = tpl.replace('{{%s}}' % k, v)
open(os.path.join(HERE, 'g2-hud.html'), 'w', encoding='utf-8').write(tpl)
print('ok', os.path.getsize(os.path.join(HERE, 'g2-hud.html')) // 1024, 'KB')
