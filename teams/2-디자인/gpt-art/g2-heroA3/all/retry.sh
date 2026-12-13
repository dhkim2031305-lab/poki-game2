#!/bin/bash
# 1차 생성(run.sh)이 끝나면 빠진 장만 다시 그리고 자동 넣기 다시 돌림
D="$(cd "$(dirname "$0")" && pwd)"
while pgrep -f "run.sh australia" >/dev/null; do sleep 30; done
while pgrep -f auto-post.sh >/dev/null; do sleep 30; done
M=$(for k in $(cat $D/countries.txt); do [ -f $D/$k/.posted ] || echo $k; done)
echo "다시: $M"
for k in $M; do grep -q "다시 그리기" $D/$k/지시서.md || printf '\n(다시 그리기) %s-walk8.png: 같은 방향의 A·B 두 칸은 다리 자세가 서로 달라 보이면 충분해요(한쪽 다리가 앞, 다른 칸은 반대쪽 다리가 앞). 완벽하지 않아도 실패로 처리하지 말고 저장해 주세요.\n' $k >> $D/$k/지시서.md; done
$D/run.sh $M; rc=$?
echo "run rc=$rc"
sed 's/run.sh australia/run.sh __none__/' $D/auto-post.sh > $D/.ap2.sh; bash $D/.ap2.sh
