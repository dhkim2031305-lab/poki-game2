# 할 일: 상징물 위로 올라가기 + 점령 구역을 상징물 맨 위로 (맵-기준 6-3)

사용자: "구조물 위로 올라갈 수 있게 해 주면 좋고, 구조물 위에다가 점령지 설치하면 좋지". 먼저 읽기: `teams/1-기획/맵-기준.md` **6-3절**(76줄 근처), 디자인 값 `teams/2-디자인/map-top/tops.json` + `README.md`(확인 그림 `teams/2-디자인/preview/상징물-윗면-13.jpg`).

브라우저 게임(순수 JS, Three.js r149). 관련 코드 `src/game.js`: 층 시스템(`DUEL.landmark`, `rectOf(k)`, `inLevel`, `topLevelAt`, `levelLift`, `maxLvl`, `lvl(f)`, `climb`), keepArt 상징물 그림(`landmarkArt()`, `artBlocks()`, `keepOffArt(h)`, `OPEN_ART`, `drawLandmarkObject`), 지붕 모드(`artMode 'roof'`, `ROOF_FRAC`, `roof: [[front, back]]` — 그림 높이 비율로 밟는 윗면을 정하는 기존 방식), 계단·사다리(`rampsOf`, `rampEnds`, `onLadder`, `rampMesh`는 render3d), 점령 구역(`zoneC`, `inZone`, `drawZone`, `DUEL.zone.r`), AI 층 오르기(`readAiCmd` 안 climb 분기·`viaRamp`). 설정 `src/data.js`(`DUEL.keepArtMaps`, 맵별 landmark 설정, `faces`, `ramps`), 그림 `src/render3d.js`.

고칠 수 있는 파일: `src/game.js`, `src/data.js`, `src/render3d.js`. 다른 파일·git 금지. 주석은 한국어 줄 끝에. **줄 가운데 `//` 금지(뒤 코드가 주석이 돼요).** 끝나면 `node --check`, 바꾼 것을 항목별로 정리하고 고쳐야 할 시험(`teams/3-개발/test/levels.js`·`ramps.js`·`zone.js`·`airamp.js`)이 있으면 무엇을 왜인지 적어 주세요(시험 파일은 고치지 말고).

## 할 것
1. **keepArt 13곳 윗면을 층으로**: tops.json의 front/back(그림 높이 비율)·x(그림 폭 비율)로 상징물 그림 위 밟는 윗면을 새 층(2층 상자 위 = 3층)으로 만들어요 — 지금 `artMode 'roof'` 계산을 keepArt에도 쓰면 된다는 게 디자인 의견이에요. 높이는 그림 속 윗면 높이와 맞게(장수가 뜨거나 묻히지 않게). `block` 구간은 윗면 위에서도 막아요(여신상 몸·칠레 봉우리·핀란드 굴뚝).
2. **keepArt 바닥 막기 바꾸기**: 지금은 그림 바닥 전체를 막아요 → **몸통 옆면만 막고 윗면은 올라감**.
3. **오르는 길**: tops.json `ladder`(그림 폭 비율 x 두 개, 2층 상자 앞면, 좌우 대칭)에 사다리 두 개(2층 → 윗면). 기존 사다리 그림·`rampMesh` 그대로. AI도 이 사다리로 올라가요(`viaRamp`).
4. **점령 구역을 상징물 맨 위로**: 13곳은 지금 '그림 앞쪽' 자리(`zoneC`) → 윗면 가운데(block 뺀 곳). 원 지름은 윗면 폭에 맞춰 줄이되 최소 약 300(튀르키예·에펠탑·여신상은 좁아서 약 300). 다른 17곳(입체 상자 맵)은 지금처럼 정중앙 맨 위. 판정(`inZone`)도 그 층·그 원.
5. **캐나다(폭포 위 절벽)**: 윗면이 물 위를 걷는 것처럼 안 보이는지 — 윗면이 절벽 바위 위에만 있게 x·front/back을 그림에 맞춰요.
- 판정·그림 모두 지금 층 규칙(층 높이 `LEVEL_H`, 계단·사다리, 스킬 터진 층, 카메라 내 장수 중심)과 맞게. 
