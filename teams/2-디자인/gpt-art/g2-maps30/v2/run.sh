#!/bin/bash
# G2 맵 v2: 특색 약한 18장 다시 (사용자 2026-12-06 "추천대로"). 한도에 걸리면 멈춤.
D="$(cd "$(dirname "$0")" && pwd)"; P="$D/.."
while IFS=$'\t' read -r key place desc; do
  OUT="$key.png"; [ -f "$D/$OUT" ] && { echo "$key skip"; continue; }
  codex exec --skip-git-repo-check --color never -s workspace-write -C "$D" -i "$P/ref-floor.png" -i "$P/$key.png" -o "$D/result-$key.md" -- \
    "../지시서.md 공통 규칙을 지켜서 '$place' 싸움터 바닥을 이미지 생성으로 다시 그려 이 폴더에 $OUT 으로 저장해 주세요(1536×864). 첫 그림에서는 '어느 나라 어느 장소인지' 잘 안 드러났어요. 이번에는 **가장자리 띠에 이 장소만의 상징 건축을 크고 분명하게** 넣어 주세요: $desc. 가운데 넓은 바닥은 비워 두고(장애물·사람 없음), 문·글자·종교 상징·보라·네온 없음, 바닥은 장수보다 어둡고 차분하게. 첨부: ref-floor.png = 구도·그림체, $key.png = 첫 그림(색·재질 참고). 이미지 생성이 한도 등으로 실패하면 다른 방법으로 대신 만들지 말고 result-$key.md에 실패라고만 적어 주세요." \
    < /dev/null > "$D/codex-$key.log" 2>&1
  if grep -qi "usage_limit_reached\|usage limit\|429 Too Many\|rate limit" "$D/codex-$key.log"; then echo "$key LIMIT — 멈춤"; exit 3; fi
  echo "$key done: $(ls "$D/$OUT" 2>/dev/null || echo 없음)"
done < "$D/places-v2.tsv"
