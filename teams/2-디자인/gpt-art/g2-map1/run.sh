#!/bin/bash
# G2 맵 1 그림 3장 (지시서.md). 한도에 걸리면 그 자리에서 멈춰요.
D="$(cd "$(dirname "$0")" && pwd)"
[ -f "$D/ref-room.png" ] || python3 -c "from PIL import Image; Image.open(\"$D/../../../../src/assets/room.webp\").convert(\"RGB\").save(\"$D/ref-room.png\")"
for job in floor pillar crate; do
  OUT="$job.png"; [ -f "$D/$OUT" ] && { echo "$job skip"; continue; }
  codex exec --skip-git-repo-check --color never -s workspace-write -C "$D" -i "$D/ref-room.png" -i "$D/ref-hero.png" -o "$D/result-$job.md" -- \
    "이 폴더의 지시서.md를 읽고 '$OUT' 항목만 이미지 생성으로 그려서 이 폴더에 $OUT 으로 저장해 주세요. 첨부 두 장은 그림체·색 참고예요(ref-room.png = 지금 바닥, ref-hero.png = 장수). 이미지 생성이 한도 등으로 실패하면 코드로 그리는 등 다른 방법으로 대신 만들지 말고 result-$job.md에 실패라고만 적어 주세요. 성공하면 크기와 배경(투명/초록)을 적어 주세요." \
    < /dev/null > "$D/codex-$job.log" 2>&1
  if grep -qi "usage_limit_reached\|usage limit\|429 Too Many\|rate limit" "$D/codex-$job.log"; then echo "$job LIMIT — 멈춤"; break; fi
  echo "$job done: $(ls "$D/$OUT" 2>/dev/null || echo 없음)"
done
