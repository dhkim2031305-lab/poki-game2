#!/bin/bash
# G2 나라별 바닥 30장 (지시서.md, places.tsv 순서 = 새 순위). 이미 있으면 건너뜀. 한도에 걸리면 멈춤.
D="$(cd "$(dirname "$0")" && pwd)"
while IFS=$'\t' read -r key place desc; do
  OUT="$key.png"; [ -f "$D/$OUT" ] && { echo "$key skip"; continue; }
  codex exec --skip-git-repo-check --color never -s workspace-write -C "$D" -i "$D/ref-floor.png" -i "$D/ref-hero.png" -o "$D/result-$key.md" -- \
    "이 폴더의 지시서.md 공통 규칙을 지켜서, '$place'(나라 키 $key)를 바탕으로 한 싸움터 바닥 한 장을 이미지 생성으로 그려 이 폴더에 $OUT 으로 저장해 주세요. 장소 묘사: $desc. 첨부 ref-floor.png는 구도(가장자리 벽 띠 + 빈 가운데)와 그림체, ref-hero.png는 장수 그림체 참고예요. 이미지 생성이 한도 등으로 실패하면 코드로 그리는 등 다른 방법으로 대신 만들지 말고 result-$key.md에 실패라고만 적어 주세요. 성공하면 크기를 적어 주세요." \
    < /dev/null > "$D/codex-$key.log" 2>&1
  if grep -qi "usage_limit_reached\|usage limit\|429 Too Many\|rate limit" "$D/codex-$key.log"; then echo "$key LIMIT — 멈춤"; break; fi
  echo "$key done: $(ls "$D/$OUT" 2>/dev/null || echo 없음)"
done < "$D/places.tsv"
