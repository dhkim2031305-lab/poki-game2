#!/bin/bash
# 배경 빼기 고친 뒤 29명 다시 넣기 (빠진 장은 먼저 그림)
D="$(cd "$(dirname "$0")" && pwd)"
M=$(for k in $(cat $D/countries.txt); do for j in dir4 walk8 react attack-ends; do [ -f $D/$k/$k-$j.png ] || { echo $k; break; }; done; done)
[ -n "$M" ] && { echo "먼저 그림: $M"; $D/run.sh $M; }
sed 's/run.sh australia/run.sh __none__/' $D/auto-post.sh > $D/.ap2.sh; bash $D/.ap2.sh
