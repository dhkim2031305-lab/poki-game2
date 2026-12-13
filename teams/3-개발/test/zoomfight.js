// (2026-12-13) 근거리 줌인은 '내 장수 중심 + 거리 맞춤 줌'(맵-기준 5절)으로 합쳐졌어요 — 시험은 camfit.js가 해요 (가까울 때 1.8배·내 장수 가운데)
require('child_process').execFileSync(process.execPath, [require('path').join(__dirname, 'camfit.js'), 'germany'], { stdio: 'inherit' });
