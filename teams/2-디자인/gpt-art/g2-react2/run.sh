#!/bin/bash
# 사용: run.sh 나라... — 나라마다 react2 한 장
D="$(cd "$(dirname "$0")" && pwd)"; ACC=(/root/.codex /root/.codex3); a=0
for k in "$@"; do K="$D/$k"; OUT="$k-react2.png"; [ -f "$K/$OUT" ] && continue
  while :; do
    CODEX_HOME=${ACC[$a]} codex exec --skip-git-repo-check --color never -s workspace-write -C "$K" -i "$K/ref-$k-dir.png" -i "$K/ref-$k-react.png" -o "$K/result-react2.md" -- \
      "이 폴더의 지시서.md 규칙에 따라 '$OUT' 한 장만 이미지 생성으로 그려 이 폴더에 저장해 주세요. 이미지 생성이 한도 등으로 실패하면 코드로 그리지 말고 result-react2.md에 실패라고만 적어 주세요." \
      < /dev/null > "$K/codex-react2.log" 2>&1
    if grep -qi "usage_limit_reached\|usage limit\|429 Too Many\|rate limit" "$K/codex-react2.log"; then a=$((a+1)); [ $a -ge ${#ACC[@]} ] && { echo "$k LIMIT"; exit 3; }; continue; fi
    break; done
  echo "$(date +%H:%M) $k: $(ls "$K/$OUT" 2>/dev/null || echo 없음)"
done
