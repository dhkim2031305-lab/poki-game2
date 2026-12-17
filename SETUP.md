> ⚠️ 이 문서는 게임 1(`poki-game`)에서 복사한 거예요 (2026-12-02). 게임 2에 맞게 개발팀이 고쳐요. 아래 저장소 이름·업로드 기록은 게임 1 기준이에요.

# 웹게임 프로젝트 — 환경 구성 기록 (멀티 플랫폼)

> 이 문서는 작업할 때마다 계속 업데이트해요. 맨 아래 **작업 기록**에 날짜별로 쌓여요.

## 1. 선택한 방식

**HTML5 + JavaScript (Canvas) + Three.js(2.5D 전장)**. **게임 코드 하나로 여러 사이트에 올려요.**

> **결정 변경 (2026-11-25, 사용자 "b안", 팀장 세션 전달)**: 처음엔 "엔진·외부 라이브러리 안 씀"이었는데, 입체감 **B안(2.5D, Three.js)**으로 바꿨어요.
> - Three.js **r149 (0.149.0)** 고정, **CDN 안 씀**: `src/vendor/three.min.js`(594KB, gzip 약 150KB) + 라이선스 `src/vendor/LICENSE-three.txt`(MIT)를 빌드 ZIP에 같이 넣어요. r149는 전역 `THREE`로 쓰는 단일 파일 빌드가 있는 마지막 판이에요(빌드 도구 없이 `<script>`로 불러요). 버전을 올리려면 `npm pack three@<버전>`으로 받아 두 파일을 바꾸고 여기에 적어요
> - 3D로 그리는 것: 바닥·벽·문·조명·그림자 (`src/render3d.js`). 장수·외계인·화폐는 카메라를 보는 2D 판, 공격 효과·HUD·메뉴는 2D 캔버스를 위에 겹쳐요
> - 렌더러: 3D만(2026-11-28 사용자 결정), WebGL 없으면 안내 화면
> - 느린 기기: 플레이 중 3초 넘게 40fps 아래면 해 그림자를 끄고 픽셀 배율을 1로 낮춰요(한 번만)

- (처음 이유) 2D 아케이드라 엔진이 필요 없고, 웹게임 유저는 폰 비중이 높아 **첫 로딩 용량이 작을수록 유리**해요.
- AI(Claude·GPT)가 코드 전부를 직접 수정할 수 있어 반복 작업이 빨라요.
- 사이트마다 광고 SDK가 달라서, **게임은 공통 함수(`Platform`)만 부르고** 빌드할 때 사이트별 SDK를 끼워 넣어요.
- 현재 업로드 ZIP 크기: 사이트별 **약 5.95MB** (그림 에셋 + Three.js 포함, 2026-11-25 B안 시제품). SDK는 각 사이트 CDN에서 불러와서 포함 안 됨.
- **용량 기준: 사이트 한도** (G2 사용자 결정 2026-12-03 "한도에 맞춰서", EDD2-19). CrazyGames 전체 250MB·파일 1,500개·**첫 다운로드 50MB(모바일 홈 20MB)**, itch.io 파일 1,000개. 넘으면 `npm run build`가 ⚠ 경고를 띄워요. 첫 다운로드는 경기에 나오는 장수 그림만 불러와서 맞춰요(`teams/3-개발/용량-조사.md`). ~~게임 1 목표 ZIP 10MB~~는 없앴어요.
- **첫 로딩은 가볍게**: 시작·나라 고르기·전투 공통 그림(전신·국기·화폐·외계인·전장·이펙트)만 먼저 불러오고, 고른 나라의 8방향 몸·무기(`dir/`·`weapon/`)는 나라를 고른 뒤 불러와요 (`game.js` loadAssets / countryAssets).

## 2. 지원 사이트

| id | 사이트 | SDK | 필요한 설정 |
|---|---|---|---|
| `poki` | Poki | Poki SDK v2 | 없음 (업로드 후 Poki for Developers에서 QA) |
| `crazygames` | CrazyGames | CrazyGames SDK v3 | 없음 |
| `gamedistribution` | GameDistribution (여러 포털에 배포) | GD HTML5 SDK | `platforms.config.json`에 **gameId** 입력 |
| `web` | itch.io, 개인 사이트, 데모 | 없음 (광고 없음) | 없음 |

- 각 ZIP에는 **그 사이트 SDK 하나만** 들어가요. 사이트들은 다른 회사 광고 SDK가 섞여 있으면 심사에서 거절해요.
- 사이트마다 **독점 계약 조건**(예: 다른 곳에 먼저 올리면 안 됨)이 있을 수 있으니 올리기 전에 약관 확인하세요.

## 3. 필요한 도구

| 도구 | 용도 | 필수? |
|---|---|---|
| Node.js 18 이상 | 개발 서버(`npm run dev`), ZIP 빌드(`npm run build`) | 필수 |
| VS Code | 코드 편집 | 권장 |
| 각 사이트 개발자 계정 | 게임 등록·업로드·QA | 출시 시 필수 |

> `npm install`은 필요 없어요. Three.js도 `src/vendor/`에 파일로 들어 있어서 Node만 있으면 바로 돌아가요.
> (Live Server 확장은 이제 사이트별 SDK 주입을 못 해서 `npm run dev`를 쓰세요.)

## 4. 폴더 구조

```
poki-game/
├── src/                    ← 공통 게임 본체 (모든 사이트 같은 코드)
│   ├── index.html          ← 진입점. <!-- PLATFORM_SDK --> 자리에 사이트별 SDK가 들어가요
│   ├── style.css           ← 전체화면 캔버스, 스크롤/확대/길게누르기 방지
│   ├── assets/             ← 이미지 (디자인팀): hero/ sheet/ alien/ item/ flag/ room.webp
│   ├── data.js             ← balance.md 수치 (30개국·통화 배율·외계인 표) + 개발팀 임시 값(TEMP)
│   ├── i18n.js             ← texts.md 문구 (1차: 한국어·영어, 없는 언어는 영어)
│   ├── audio.js            ← sound.md 효과음 (Web Audio, 파일 0KB)
│   ├── ui.js               ← 그리기 도구·아이콘 (디자인 시안 함수 재사용)
│   ├── fx.js               ← 공격 효과 그리기
│   ├── render3d.js         ← 2.5D 렌더러 (B안): 3D 방·조명·그림자, 캐릭터 판, 2D 겹치기 좌표(R3D.proj)
│   ├── vendor/             ← three.min.js (r149, MIT) + LICENSE-three.txt — 직접 고치지 않아요
│   └── game.js             ← 게임 본체: 규칙·입력·화면·광고. window.Platform만 사용
├── platforms/              ← 사이트별 어댑터. 빌드 때 선택된 것이 platform.js가 돼요
│   ├── poki.js
│   ├── crazygames.js
│   ├── gamedistribution.js
│   ├── web.js
│   └── README.md           ← 어댑터 공통 함수 설명, 새 사이트 추가법
├── tools/
│   ├── platforms.js        ← 사이트 등록부 (SDK 스크립트 태그 정의)
│   ├── server.js           ← 개발 서버 (localhost:8080/<사이트>/)
│   └── build.js            ← 사이트별 ZIP 만들기
├── platforms.config.json   ← 사이트별 ID 설정 (GameDistribution gameId 등)
├── backup/                 ← 멀티 플랫폼 전환 전 원본 (*.orig.*)
├── dist/                   ← 빌드 결과 (git 제외)
├── package.json            ← npm 스크립트 2개 (dev, build)
├── CLAUDE.md               ← 세션 운영 규칙 (새 세션은 이것부터 읽음)
├── STATUS.md               ← 현황판 (단계·할 일·결정·인수인계)
├── teams/                  ← 1-기획, 2-디자인, 3-개발, 4-QA (README·템플릿·작업기록)
├── .claude/agents/         ← 팀별 서브에이전트 (planner, designer, developer, qa)
└── SETUP.md                ← 이 문서 (기술 환경)
```

## 5. 명령어

```bash
npm run dev                    # http://localhost:8080 → 사이트 고르는 화면
npm run build                  # 모든 사이트 ZIP: dist/poki.zip, crazygames.zip, gamedistribution.zip, web.zip
npm run build -- poki          # 한 사이트만
npm run build -- poki web      # 여러 개
npm run build:single           # 한 파일 HTML: dist/single.html (그림·스크립트를 모두 넣은 web판, 약 10.6MB)
npm run build:single -- --preview   # 미리보기용 dist/single-preview.html (진단 표시)
npm run smoke                  # 실행 확인 (G2 개발팀, 2026-12-02): 서버 켜고 헤드리스 크롬으로 타이틀→전투, 콘솔 에러·캡처(dist/smoke/)
npm run smoke -- poki web      # 여러 사이트
```

개발 서버 주소:
- `http://localhost:8080/poki/` — 포키 테스트 광고까지 떠요 (localhost에서 디버그 모드 자동)
- `http://localhost:8080/crazygames/`
- `http://localhost:8080/gamedistribution/`
- `http://localhost:8080/web/`

⚠️ `index.html`을 더블클릭(file://)으로 열면 동작하지 않아요. 꼭 `npm run dev`로 여세요.

## 6. 공통 함수 (`window.Platform`)

게임 코드는 어떤 사이트인지 몰라도 돼요. 아래 함수만 부르면 어댑터가 사이트에 맞게 바꿔 줘요.

| 게임 시점 | 호출 | Poki | CrazyGames | GameDistribution | web |
|---|---|---|---|---|---|
| 페이지 로드 | `Platform.init()` | `init` + 로컬 디버그 | `init` + `loadingStart` | `SDK_READY` 대기(최대 3초) | 없음 |
| 로딩 끝 | `Platform.loadingFinished()` | `gameLoadingFinished` | `loadingStop` | 없음 | 없음 |
| 플레이 시작 | `Platform.gameplayStart()` | `gameplayStart` | `gameplayStart` | 없음 | 없음 |
| 죽음/멈춤 | `Platform.gameplayStop()` | `gameplayStop` | `gameplayStop` | 없음 | 없음 |
| 판 사이 광고 | `Platform.commercialBreak(소리끄기)` | `commercialBreak` | `requestAd('midgame')` | `showAd()` | 바로 통과 |
| 보상형 광고 | `Platform.rewardedBreak(소리끄기)` → true/false | `rewardedBreak` | `requestAd('rewarded')` | `showAd('rewarded')` | 항상 false |

공통 안전장치:
- SDK가 광고 차단기 등으로 막혀도 **게임은 멈추지 않고** 광고만 건너뛰어요.
- 광고 중엔 **소리 끄고 입력 막음** (`state = 'ad'`, `muted = true`)
- 스페이스·방향키의 **페이지 스크롤 막음**, `localStorage` 막혀도 안 터지게 try/catch
- `web`에서는 보상형 광고가 항상 false → 실제 게임에선 `Platform.name === 'web'`이면 "광고 보고 이어하기" 버튼을 숨기세요.

새 사이트 추가: `platforms/<id>.js` 작성 + `tools/platforms.js`에 SDK 태그 한 항목 추가 → 끝.

## 7. 업로드 ZIP 조건 (확인됨)

- ZIP 루트 바로 아래 `index.html` ✅
- 사이트별 SDK 하나만 포함 ✅ (각 ZIP의 index.html 확인)
- Windows/Mac 어디서든 `npm run build` 동작 (zip 프로그램 불필요)
- GameDistribution은 gameId가 비어 있으면 빌드 때 ⚠ 경고가 떠요

## 8. 검증 결과 (2026-11-23)

헤드리스 크롬(390×700 폰 크기)으로 4개 사이트 모두 실제 실행: 시작 → 플레이 → 충돌 → 다시하기(광고) → 재시작.

| 사이트 | SDK 로드 | 게임 흐름 | 광고 | 비고 |
|---|---|---|---|---|
| poki | ✅ | ✅ | ✅ 테스트 광고 재생 | |
| crazygames | ✅ | ✅ | 로컬이라 광고 없이 통과 ✅ | 실제 광고는 CrazyGames QA 도구에서 확인 |
| gamedistribution | ✅ | ✅ | gameId 없어서 통과 ✅ | SDK 내부 `browsingTopics` 에러는 GD SDK 쪽 문제, 게임 영향 없음 |
| web | — | ✅ | 없음 ✅ | |

## 9. 다음 할 일

- [x] 실제 게임 기획 확정 후 `src/game.js` 교체 (2026-11-25 1차)
- [ ] 올릴 사이트 확정 → 각 개발자 계정 만들기, 독점 조건 확인
- [ ] GameDistribution 쓰면 gameId 발급 후 `platforms.config.json`에 입력
- [ ] 에셋(이미지·소리) 추가 시 로딩 화면 + `loadingFinished` 위치 조정
- [ ] 필요하면 보상형 광고(이어하기 등) 붙이기

---

## 작업 기록

### 2026-11-23
- 방식 결정: Unity/Godot 대신 HTML5 + JS (가벼움, AI 코딩 궁합)
- 프로젝트 생성: `src/`, `tools/`, `.vscode/`, `package.json`
- 의존성 없는 개발 서버(`tools/server.js`)와 ZIP 빌더(`tools/build.js`) 작성
- 포키 SDK v2 연결 + 안전한 어댑터(`poki.js`) 작성
- 테스트용 한 손 점프 게임(`game.js`)으로 SDK 전체 흐름 검증 완료
- 게임 아이디어는 사용자가 직접 기획하기로 함 (AI 브레인스톰 취소). 기획 받는 대로 `game.js` 교체 예정
- 환경만 먼저 전달: 프로젝트 전체를 `poki-game-env.zip`으로 묶음
- **멀티 플랫폼 전환**: 포키 외 다른 사이트에도 올려야 해서 구조 변경
  - `src/poki.js` → `platforms/` 폴더로 분리 (poki, crazygames, gamedistribution, web)
  - 게임 코드의 `Poki.*` 호출을 `Platform.*`로 변경
  - `index.html`에 `<!-- PLATFORM_SDK -->` 자리 표시 → 빌드/개발 서버가 사이트별 SDK를 끼워 넣음
  - 빌드가 사이트별 ZIP을 따로 만듦 (`dist/<id>.zip`)
  - 개발 서버를 `/<사이트>/` 주소로 바꿔 사이트별로 바로 확인 가능
  - Live Server 설정(`.vscode/settings.json`) 제거 — SDK 주입이 안 돼서 `npm run dev`로 통일
  - 바꾸기 전 원본은 `backup/*.orig.*`에 보관
  - 4개 사이트 모두 헤드리스 크롬으로 실행 검증 완료
- **팀 구조 도입**: 세션마다 이어서 일할 수 있게 구성
  - `CLAUDE.md`(세션 규칙), `STATUS.md`(현황판), `teams/1-기획 ~ 4-QA/`(팀별 README·템플릿·작업기록)
  - `.claude/agents/`에 팀별 서브에이전트 (planner, designer, developer, qa)
  - `src/assets/` 에셋 폴더 추가
- 구글 드라이브 `내 꿈이 바랄때까지/poki-game-env/`에 `poki-game-update.zip` 업로드 (드라이브 커넥터가 기존 파일 수정 불가라 ZIP으로 전달, 한글 파일명 UTF-8 플래그 확인)
  - 기존 폴더에서 지울 것: `src/poki.js`, `.vscode/settings.json` (멀티 플랫폼 전환으로 안 씀)
- **팀별 세션 구성 준비**: `CLAUDE.md`에 팀별 세션 규칙(팀별 수정 범위, 시작 시 pull·끝날 때 push) 추가, git 저장소 초기화. 사용자가 만든 GitHub 비공개 저장소에 올린 뒤 팀별 세션 4개 생성 예정

### 2026-11-24
- 팀 안 파트 구성: 기획(핵심·밸런스·수익화), 디자인(UI·오브젝트·사운드), 개발(게임플레이·UI 구현·플랫폼), QA(기능·기기·사이트 심사)
- 출시팀 신설 (`teams/5-출시/`, 에이전트 `releaser`): 사이트별 요구사항, 스토어 자료, 업로드 기록
- 세션은 팀 단위 5개, 파트는 팀 세션 안에서 처리
- GitHub 비공개 저장소 `dhkim2031305-lab/poki-game` 연결, `main` 브랜치에 업로드. 팀별 세션 5개는 이 저장소에서 시작

### 2026-11-25 (개발팀 1차)
- `src/game.js`를 실제 게임으로 교체하고 `data.js`·`i18n.js`·`audio.js`·`ui.js`로 나눔. `index.html`이 순서대로 불러요 (platform → data → i18n → audio → ui → game)
- 개발 서버(`tools/server.js`)에 `.webp` 형식 추가 (전엔 일반 파일로 나가서 이미지가 깨질 수 있었어요)
- 실행 점검 스크립트: `teams/3-개발/test/` (Playwright, 사용법은 그 폴더 README)
- 화면: 가상 해상도 844×390 기준으로 그리고, 전장은 16:9(693×390)로 가운데 고정. 넓은 화면은 양옆을 어둡게 채워요

### 2026-11-25 — 2.5D(B안) 시제품 (개발팀)
- 사용자 결정 "b안"(팀장 세션 전달): 엔진·외부 라이브러리 안 씀 → **Three.js r149 사용**. 로컬 파일·버전 고정·MIT 라이선스 동봉 (위 1절)
- `src/render3d.js` 추가, `index.html`에 `vendor/three.min.js`·`render3d.js` 추가, `style.css`에 두 캔버스 겹치기
- ZIP 약 5.95MB (Three.js +약 160KB 압축 기준)

### 2026-11-25 — 한 파일 빌드 (개발팀)
- iOS Claude 앱은 여러 파일로 된 아티팩트를 못 열어요(사용자 확인 "ㅇㅇ 된다 아이폰에서"). 그래서 `tools/build-single.js`(`npm run build:single`)를 추가했어요. 팀장 `teams/3-개발/single-file-inline.py`를 Node로 옮긴 거예요
- 방법: 그림을 data URI로 `window.__A`에 넣고, `<img>.src`에 'assets/...'를 넣으면 data URI로 바꿔 줘요. CSS·JS는 인라인, 어댑터는 web
- 미리보기는 앞으로 한 파일판(https://claude.ai/artifact/Vui7cvNYFfNhZrdAP5Ruh1) 기준이에요. 아티팩트 한 파일 한도 16MB를 넘으면 빌드가 ⚠ 경고해요
- 진단 표시: 정식 빌드는 주소에 `?debug=1`, 미리보기판은 기본으로 켜져 있어요. 시험용 주소 `?nofilter`(canvas filter 없는 척) · `?maxtex=2048`(텍스처 한도)

## 폰 미리보기 나눠 싣기 (2026-11-30)
- `npm run build:preview-split` → `dist/preview-split/index.html`(공통 그림 data URI, 약 9.4MB) + `a/<나라>.json` 30개(나라별 그림·소리).
- 한 파일 빌드(`build:single`)는 그림이 85MB라 아티팩트 16MB 한도를 넘어서 이걸로 폰 미리보기(Vui7)를 올려요. 한 번 올릴 때 64MB 한도라 json을 15개씩 두 번에 나눠 올려요.
- 나라를 고르면 그 나라 json을 받아 그림·소리를 채워요(img.src·fetch 가로채기).

## 효과음 파일·공통 소리 파일 (2026-12-16, v90 · EDD2-15)
- 새 공통 파일 `src/common/audio-mix.js` — 게임 1 `src/common/audio-mix.js`(origin/main)와 **같은 파일**(음량 3버스·효과음 파일·한 번/반복 재생). `index.html`에서 `audio.js` 바로 앞에 불러요. 고칠 땐 두 게임을 같이 고쳐요.
- `src/audio.js`는 게임 1 판으로 바꿨어요: 효과음은 `assets/sound/sfx/*.mp3` 22개 파일로 나요(받기 전엔 소리 없음 — 첫 전투 시작 뒤에 받아요). 스킬별 소리는 `assets/sound/skill/<나라>-<1|2>-<cast|burst|hit|loop>.mp3`.
- `tools/platforms.js` `renderIndex`가 모든 판 `index.html`에 `window.SOUND_PATHS`(스킬 소리 205개)·`window.SHOUT_PATHS`(외침 90개)를 넣어요 — 개발 서버·`npm run build`·`build:single`·`build:preview-split` 모두. 없는 파일을 부르지 않게 하는 목록이라, 소리 파일을 더하면 따로 할 일 없음(폴더를 읽어요).
- 시험: 주소에 `?sndlog=1`이면 `AUDIO.dbgLog`에 실제로 튼 소리가 남아요(`teams/3-개발/test/v90.js`).
