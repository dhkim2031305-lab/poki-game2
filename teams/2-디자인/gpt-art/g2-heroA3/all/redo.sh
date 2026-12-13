#!/bin/bash
D="$(cd "$(dirname "$0")" && pwd)"; L="ireland mexico italy portugal lithuania"
$D/run.sh $L; echo "run rc=$?"
sed 's/run.sh australia/run.sh __none__/' $D/auto-post.sh > $D/.ap2.sh; bash $D/.ap2.sh
