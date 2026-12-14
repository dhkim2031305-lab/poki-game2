#!/bin/bash
# 조립기 글꼴 받기 (OFL 글꼴, npm 공개 패키지). 사용: bash fetch_fonts.sh [폴더=./fonts]
set -e; D="${1:-$(dirname "$0")/fonts}"; mkdir -p "$D"; T=$(mktemp -d); cd "$T"
npm pack @fontsource/noto-sans-kr@5.0.19 @fontsource/noto-sans-jp@5.0.19 --silent >/dev/null
mkdir kr jp; tar xzf fontsource-noto-sans-kr-5.0.19.tgz -C kr; tar xzf fontsource-noto-sans-jp-5.0.19.tgz -C jp
pip install -q --target "$T/py" fonttools brotli >/dev/null 2>&1
PYTHONPATH="$T/py" python3 - "$D" <<'PY'
import sys,glob
from fontTools.ttLib import TTFont
D=sys.argv[1]
def conv(src,dst): t=TTFont(src); t.flavor=None; t.save(dst)
conv('kr/package/files/noto-sans-kr-korean-900-normal.woff2',D+'/NotoSansKR-900.ttf')
conv('kr/package/files/noto-sans-kr-latin-ext-700-normal.woff2',D+'/KR-latinext-700.ttf')
need=set("頑張れ！金はなくても、プライドはある日本踏ん張");got=set();n=0
for f in sorted(glob.glob('jp/package/files/noto-sans-jp-*-700-normal.woff2')):
    t=TTFont(f);cm=t.getBestCmap();h={c for c in need if ord(c) in cm}
    if h-got: t.flavor=None;t.save(f'{D}/JP-{n}.ttf');n+=1;got|=h
print('fonts ok',D)
PY
echo "PYTHONPATH=$T/py 로 build.py를 실행하세요 (fonttools 필요)"
