#!/bin/bash
D="$(cd "$(dirname "$0")" && pwd)"
for job in korea-wd-top korea-wd-side korea-roof-top korea-hall-side usa-star-side; do
  OUT="$job.png"; [ -f "$D/$OUT" ] && continue
  k=${job%%-*}
  CODEX_HOME=${CODEX_HOME:-/root/.codex} codex exec --skip-git-repo-check --color never -s workspace-write -C "$D" -i "$D/ref-hero.png" -i "$D/ref-$k.png" -o "$D/result-$job.md" -- \
    "이 폴더의 지시서.md 맨 아래 '밟을 수 있는 입체용 면 그림' 표의 '$OUT' 항목만 이미지 생성으로 표의 크기대로 그려 이 폴더에 $OUT 으로 저장해 주세요. 이미지 생성이 한도 등으로 실패하면 다른 방법으로 대신 만들지 말고 result-$job.md에 실패라고만 적어 주세요." < /dev/null > "$D/codex-$job.log" 2>&1
  if grep -qi "usage limit\|usage_limit" "$D/codex-$job.log"; then echo "$job LIMIT"; exit 3; fi
  echo "$job: $(ls "$D/$OUT" 2>/dev/null || echo 없음)"
done
