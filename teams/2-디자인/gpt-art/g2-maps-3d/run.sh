#!/bin/bash
D="$(cd "$(dirname "$0")" && pwd)"
for job in "$@"; do
  OUT="$job.png"; [ -f "$D/$OUT" ] && { echo "$job skip"; continue; }
  k=${job%%-*}; R=(); [ -f "$D/ref-$k.png" ] && R=(-i "$D/ref-$k.png")
  CODEX_HOME=${CODEX_HOME:-/root/.codex} codex exec --skip-git-repo-check --color never -s workspace-write -C "$D" -i "$D/ref-hero.png" "${R[@]}" -o "$D/result-$job.md" -- \
    "이 폴더의 지시서.md를 읽고 '$OUT' 항목만 이미지 생성으로 지시서의 크기대로 그려 이 폴더에 $OUT 으로 저장해 주세요(투명이라고 적힌 것은 배경 투명 PNG). 이미지 생성이 한도 등으로 실패하면 다른 방법으로 대신 만들지 말고 result-$job.md에 실패라고만 적어 주세요." \
    < /dev/null > "$D/codex-$job.log" 2>&1
  if grep -qi "usage_limit_reached\|usage limit\|429 Too Many\|rate limit" "$D/codex-$job.log"; then echo "$job LIMIT"; exit 3; fi
  echo "$job: $(ls "$D/$OUT" 2>/dev/null || echo 없음)"
done
