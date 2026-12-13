#!/bin/bash
# 나라별 폴더·참고 그림(초록 배경, 원래 384/512 크기)·지시서 만들기
D="$(cd "$(dirname "$0")" && pwd)"; R=/home/user/poki-game2; B=$R/backup/assets.orig.20261212-upscale
for k in "$@"; do mkdir -p "$D/$k"
  python3 -c "
from PIL import Image
for d in ['dir','walk','attack','fallen']:
  im=Image.open('$B/'+d+'/$k.webp').convert('RGBA'); bg=Image.new('RGBA',im.size,(0,255,0,255)); bg.alpha_composite(im); bg.convert('RGB').save('$D/$k/ref-$k-'+d+'.png')"
  sed "s/K-/$k-/g" "$D/지시서-틀.md" > "$D/$k/지시서.md"
done
