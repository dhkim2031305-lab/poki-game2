#!/bin/bash
D="$(cd "$(dirname "$0")" && pwd)"; ACC=(/root/.codex /root/.codex3); a=0
for OUT in "$@"; do job="${OUT%.png}"; [ -f "$D/$OUT" ] && continue
  REFS=(-i "$D/ref-korea-dir.png"); case $OUT in *walk*) REFS+=(-i "$D/ref-korea-walk.png");; *attack*) REFS+=(-i "$D/ref-korea-attack.png");; *react*) REFS+=(-i "$D/ref-korea-fallen.png");; esac
  while :; do
    CODEX_HOME=${ACC[$a]} codex exec --skip-git-repo-check --color never -s workspace-write -C "$D" "${REFS[@]}" -o "$D/result-$job.md" -- \
      "이 폴더의 지시서.md 규칙에 따라 '$OUT' 한 장만 이미지 생성으로 그려 이 폴더에 $OUT 으로 저장해 주세요. 이미지 생성이 한도 등으로 실패하면 다른 방법(코드로 그리기 등)으로 대신 만들지 말고 result-$job.md에 실패라고만 적어 주세요." \
      < /dev/null > "$D/codex-$job.log" 2>&1
    if grep -qi "usage_limit_reached\|usage limit\|429 Too Many\|rate limit" "$D/codex-$job.log"; then
      a=$((a+1)); [ $a -ge ${#ACC[@]} ] && { echo "$job LIMIT 둘 다"; exit 3; }; continue; fi
    break; done
  echo "$job: $(ls "$D/$OUT" 2>/dev/null || echo 없음)"
done
