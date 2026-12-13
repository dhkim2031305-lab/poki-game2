#!/bin/bash
# 사용: run.sh 나라... — 나라마다 4장(dir4·walk8·react·attack-ends). 이미 있는 건 건너뜀. 두 계정 다 한도면 exit 3
D="$(cd "$(dirname "$0")" && pwd)"; ACC=(/root/.codex /root/.codex3); a=0
for k in "$@"; do for J in dir4 walk8 react attack-ends; do OUT="$k-$J.png"; job="$k-$J"; K="$D/$k"
  [ -f "$K/$OUT" ] && continue
  REFS=(-i "$K/ref-$k-dir.png"); [ -f "$K/ref-$k-back.png" ] && REFS+=(-i "$K/ref-$k-back.png"); case $J in walk8) REFS+=(-i "$K/ref-$k-walk.png");; attack-ends) REFS+=(-i "$K/ref-$k-attack.png");; react) REFS+=(-i "$K/ref-$k-fallen.png");; esac
  while :; do
    CODEX_HOME=${ACC[$a]} codex exec --skip-git-repo-check --color never -s workspace-write -C "$K" "${REFS[@]}" -o "$K/result-$job.md" -- \
      "이 폴더의 지시서.md 규칙에 따라 '$OUT' 한 장만 이미지 생성으로 그려 이 폴더에 $OUT 으로 저장해 주세요. 이미지 생성이 한도 등으로 실패하면 다른 방법(코드로 그리기 등)으로 대신 만들지 말고 result-$job.md에 실패라고만 적어 주세요." \
      < /dev/null > "$K/codex-$job.log" 2>&1
    if grep -qi "usage_limit_reached\|usage limit\|429 Too Many\|rate limit" "$K/codex-$job.log"; then
      a=$((a+1)); [ $a -ge ${#ACC[@]} ] && { echo "$job LIMIT 둘 다"; grep -oi "try again[^\"]*" "$K/codex-$job.log" | tail -1; exit 3; }; continue; fi
    break; done
  echo "$(date +%H:%M) $job: $(ls "$K/$OUT" 2>/dev/null || echo 없음)"
done; done
