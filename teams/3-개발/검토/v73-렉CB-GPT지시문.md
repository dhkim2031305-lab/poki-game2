# 할 일: 렉 줄이기 C·B (+ 체력바 높이) — 사용자 "게임 렉 걸리는 거 해결해 줄 수 있음?" (기획 순서 A → C → B)

브라우저 게임(순수 JS, Three.js r149). 고칠 수 있는 파일: `src/game.js`, `src/render3d.js`, `src/ui.js`, `src/data.js`, `src/i18n.js`, `platforms/*`(빌드별 기본값만), `tools/web-resize.js`, `tools/build-preview-split.js`. 다른 파일·git은 건드리지 마요. 새 주석은 `//` 한국어 한 줄. 끝나면 `node --check` 바꾼 파일 모두. 브라우저 시험은 이 환경에서 안 되면 건너뛰고 result에 적어요(Claude가 `teams/3-개발/test/perf.js`로 전후를 재요).

## Claude가 이미 한 것 (A, 지우지 말고 그 위에)
- render3d.js: `R.warmQueue(names, fns)`·`R.warmStep(ms)`·`R.warmLeft()`·`R.prewarmScene()`, `cellMade`(만든 칸 기록) — 저사양 전환(`R.lowQuality`) 때 버린 스킬 칸을 바로 다시 줄에.
- game.js: `warmDuelArt()`(두 장수 스킬 시트·원소 기운·공격 발 높이), 라운드 시작 `R3D.prewarmScene?.(); warmDuelArt();`, 루프에서 싸움 아닐 때 `R3D.warmStep(10)`, 주소 `?nowarm=1`로 끄기, `G.dbgWarm()`.

## Claude가 잰 원인 (CPU 프로파일 20초, 1대1 한국)
- `texSubImage2D` 1444ms — 전부 `renderBufferDirect → upload`: **장수 판 캔버스(heroCv·groundCv, game.js `drawFighter` 안 `paintBox(...)` 뒤 `heroTex.needsUpdate = true`·`groundTex.needsUpdate = true`)를 매 프레임 다시 올림**.
- `drawImage` 1209ms — 대부분 `texOf → shrink`(render3d 71줄: 저사양 '반 크기'로 줄이며 새로 만들기)·`paintVariant`·`R.cellTex` = 싸움 중 처음 쓰는 스킬 칸 만들기 (A로 일부 줄임).
- `getImageData` 333ms — `attackFeet`(game.js) 처음 한 번씩 (A에서 미리 재게 함).
- 불러온 그림 메모리 **2.1~2.2GB**(410장, 2배 원본): 스킬 seq 552MB·attack 384·extra 314·fx 261·map3d 209·walk 122(걷기 시트 13824×768 = 41MB 한 장). 싸우지 않는 나라 걷기 시트도 올라와 있음.
- 인트로 첫 프레임 1.7~2.1초 멈춤(새 텍스처 25~27장) — `R.prewarmScene`(맵 세운 뒤 traverse+initTexture+compile)을 불렀는데도 그대로 → 첫 렌더 때 따로 만들어지는 것(맵 면 그림·입체 조각·바닥 텍스처·그림자맵?)이 있어요. 무엇이 만들어지는지 찾아서 불러오기 화면 안에서(인트로 전에) 만들어 두기.

## C. 장수 판 매 프레임 다시 올리기 없애기 (가장 큰 CPU)
- 지금: 장수 몸을 2D 캔버스(heroCv 320×288)에 그리고 매 프레임 텍스처로 다시 올려요. 그리기 명령이 월드 좌표(h.x)를 써서 '같은 그림인지' 비교도 어려워요.
- 바라는 것: 몸 그림(서기·걷기·방향·공격·반응 칸)을 **칸 텍스처를 판에 바로**(R3D.cellTex + R3D.sprite, 칸 바뀔 때만 다른 텍스처를 고르기) — 캔버스·업로드 없이. 무기(따로 그리는 무기)·외곽선·흰 번쩍·스킬 자세·탈것 등 캔버스에서만 되는 경우는 그때만 지금 방식(캔버스)으로 돌아가도 돼요. 그래도 그 경우 **그림 키가 바뀐 프레임에만** 다시 올리기(키 = 시트·칸·뒤집기·변형·무기 각도를 h.x 빼고 상대 좌표로).
- groundCv(발밑 그림)도 같은 방식으로.
- 지금 화면 모습이 그대로여야 해요(장수 크기·발 위치·뒤집기·맞는 반응 rot/oy/center·체력바 위치). 비교 캡처는 Claude가 찍어요.

## B. 그림 메모리 줄이기
1. **싸우는 장수 그림만 풀어 두기**: 라운드에 안 나오는 나라의 큰 시트(walk·dir·attack·pose·react·react2·skill/seq/<나라>-…)는 `UI.img`에서 놓아 주기(다음에 필요하면 다시 불러오기). 고르기 화면에 필요한 얼굴·국기는 그대로.
2. **큰 시트 GPU 한도 안으로**: 폭이 4096 넘는 시트는 칸 단위로만 텍스처를 만들고(지금 cellTex처럼) 통째 텍스처는 만들지 않기. 걷기 13824×768처럼 큰 그림을 캔버스로 한 번에 그리는 곳이 있으면 칸만 잘라 쓰기.
3. **화질 설정 (사용자 확정, 기획 GDD 5-0-1)**: 설정·멈춤 메뉴에 **화질: 자동 · 높음 · 보통 · 낮음**, 기기에 저장(지금 `settings`·`store`처럼). 직접 고르면 자동 낮춤(`R.lowQuality` 자동 전환) 끄고 그 값으로 고정. 판정·피해는 화질과 무관.
   - 높음 = 2배 그림 · 실시간 그림자 · 장식(입체 난간·처마·기둥) 전부.
   - 보통 = 1배 그림(2배 그림을 불러온 뒤 한 번 반으로 줄여 두고 원본은 놓아 주기) · 단순 그림자 · 장식 전부 · 화면 해상도(devicePixelRatio) 최대 1.5배.
   - 낮음 = 1배 그림 · 발밑 원 그림자만 · 난간·처마 줄임 · 입자 절반 · 해상도 0.75.
   - 자동 = 지금처럼 높음에서 시작해 느리면 낮춤(폰·터치는 보통에서 시작).
   - 빌드별 기본·최대(기획 [제안]): Steam 판 = 높음까지 / 웹 판 = 보통까지 / Poki = 기본 낮음·최대 보통. 빌드 구분은 지금 플랫폼 값(window.Platform·platforms.config.json)을 써서, 막힌 단계는 메뉴에서 회색.
   - 주소 `?q=high|mid|low`로도 고르기(시험·미리보기 링크용).
   - 문구 20개 언어(i18n.js, 지금 설정 문구 옆에): 화질 · 자동 · 높음 · 보통 · 낮음.
4. 웹 빌드(web-resize)는 지금처럼 1배.

## 체력바 높이 (디자인 2026-12-14)
- 맞는 반응으로 몸이 뜰 때(②띄워짐·④회오리 — `reactLift(h)`) 머리 위 체력바(`headBar`, game.js)가 바닥 높이에 남아 몸이 체력바를 지나가요 → 체력바도 `reactLift`만큼 같이 올라가게.

## result.md에 적을 것
바꾼 곳(파일·줄)·새 함수·상수, C에서 캔버스로 남은 경우, B로 줄어든 메모리 추정(MB), 인트로 첫 프레임 멈춤 원인, 확인 못 한 것, Claude가 잴 방법.
