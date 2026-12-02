#!/usr/bin/env bash
# 공식 문서 인용이 원문에 글자 그대로 있는지 확인해요.
# 사용: bash teams/5-출시/tools/인용대조.sh <URL> "<영어 인용문>" ["<인용문2>" ...]
# 결과: 인용문마다 OK(있음) / NO(없음). NO면 문서에 쓰지 말고 다시 확인해요.
# PDF는 pdftotext가 있으면 텍스트로 바꿔서 봐요. 줄바꿈·공백 차이는 무시해요.
set -u
url="$1"; shift
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
curl -sL --max-time 30 "$url" -o "$tmp/raw" || { echo "가져오기 실패: $url"; exit 2; }
if file "$tmp/raw" | grep -q PDF && command -v pdftotext >/dev/null; then
  pdftotext "$tmp/raw" "$tmp/t"
else
  python3 -I -c "import sys,re,html;t=open(sys.argv[1],encoding='utf8',errors='ignore').read();t=re.sub(r'<script.*?</script>|<style.*?</style>','',t,flags=re.S);print(html.unescape(re.sub(r'<[^>]+>',' ',t)))" "$tmp/raw" > "$tmp/t"
fi
tr -s ' \n\t' ' ' < "$tmp/t" > "$tmp/flat"
fail=0
for q in "$@"; do
  if grep -qiF -- "$q" "$tmp/flat"; then echo "OK  $q"; else echo "NO  $q"; fail=1; fi
done
exit $fail
