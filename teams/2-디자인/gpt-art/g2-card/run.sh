#!/bin/bash
D="$(cd "$(dirname "$0")" && pwd)"
OUT=card-ranged.png
CODEX_HOME=/root/.codex3 codex exec --skip-git-repo-check --color never -s workspace-write -C "$D" -i "$D/ref-cards.png" -o "$D/result.md" -- \
  "이 폴더의 지시서.md를 읽고 이미지 생성으로 그려 이 폴더에 $OUT 으로 저장해 주세요(배경 투명). 이미지 생성이 한도 등으로 실패하면 다른 방법으로 대신 만들지 말고 result.md에 실패라고만 적어 주세요." \
  < /dev/null > "$D/codex.log" 2>&1
if grep -qi "usage_limit_reached\|usage limit\|429 Too Many\|rate limit" "$D/codex.log"; then echo "LIMIT"; exit 3; fi
echo "done: $(ls "$D/$OUT" 2>/dev/null || echo 없음)"
