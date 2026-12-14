#!/bin/bash
D="$(cd "$(dirname "$0")" && pwd)"; ACC=(/root/.codex /root/.codex3); a=0
for OUT in "$@"; do [ -f "$D/$OUT" ] && continue; k=${OUT%%-*}
  R=(); for r in "$D"/ref-$k-*.png; do [ -f "$r" ] && R+=(-i "$r"); done
  while :; do
    CODEX_HOME=${ACC[$a]} codex exec --skip-git-repo-check --color never -s workspace-write -C "$D" "${R[@]}" -o "$D/result-$OUT.md" -- "이 폴더의 지시서.md 공통 규칙과 표의 $OUT 줄에 따라 '$OUT' 한 장만 이미지 생성으로 그려 이 폴더에 저장해 주세요. 첨부 그림은 같은 맵의 지금 그림(결 맞추기용)이에요. 이미지 생성이 실패하면 코드로 그리지 말고 result-$OUT.md에 실패라고만 적어 주세요." < /dev/null > "$D/codex-$OUT.log" 2>&1
    if grep -qi "usage_limit_reached\|usage limit\|429 Too Many\|rate limit" "$D/codex-$OUT.log"; then echo "$(date +%H:%M) 계정 ${ACC[$a]} 한도 걸림"; a=$((a+1)); [ $a -ge ${#ACC[@]} ] && { echo "$OUT LIMIT"; exit 3; }; continue; fi
    break; done
  echo "$(date +%H:%M) $OUT: $(ls "$D/$OUT" 2>/dev/null || echo 없음)"
done
