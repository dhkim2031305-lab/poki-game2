# 사이트별 제출 요구사항 (EDD2-11)

- 확인일: **2026-12-06** · G2 출시팀
- 방법: 공식 문서 원문을 내려받아, 아래 영어 인용이 원문에 글자 그대로 있는지 대조했어요. 대조 도구는 `tools/인용대조.sh`예요.
- 표시: 공식 문서에 없으면 ❓, 짐작이면 "(추론)"이에요.
- 대전·서버·광고 허용 여부는 `대전-사이트조사.md`를 봐요. 이 문서는 **제출 자료와 빌드 조건**만 다뤄요.

## 게임 이름 표기 (2026-12-08)
- 정식 이름: **A World Where Only the Strong Survive Ⅱ** (GDD 5-1-10)
- 사용자 결정: **기본은 'Ⅱ'로 써요.** 사이트가 이 글자를 못 받거나 깨질 때만 '2'로 써요.
  - 대체 표기: `A World Where Only the Strong Survive 2`
- 제출할 때마다 사이트의 제목 칸, 주소(슬러그), 검색 결과에서 'Ⅱ'가 제대로 보이는지 확인해요. '2'로 바꿨으면 `release-log.md`에 적어요.
- 확인할 것 (추론): GD 설명에는 "게임 이름을 제목과 똑같이" 넣어야 해요(§5.3). 그래서 제목과 설명의 표기를 맞춰야 해요.

## ⚠️ 먼저 정해야 할 것: Poki 독점

- 출처: https://developers.poki.com/guide/working-with-poki
  - "we ask for web exclusivity. That means you can't publish the same game on other web portals or aggregators — but Steam, app stores, and consoles stay yours"
- 출처: https://developers.poki.com/guide/revenue-deal-types
  - "By default, exclusive deals run for 5 years."
  - 이미 다른 웹 사이트에 올라간 게임에는 "a one-time flat license fee instead, with no revenue share"를 줄 수 있다고 해요. 수익 배분 없이 한 번에 받는 고정 금액이에요.
- → **Poki와 기본 계약(수익 배분)을 하면 5년 동안 CrazyGames·GD·itch에 같은 게임을 올릴 수 없어요.**
- **사용자 결정 (2026-12-06): 여러 사이트에 올려요.** Poki 독점 계약은 하지 않아요.
  - 고정 금액 계약은 문구상 "games already live on other web platforms"가 대상이에요.
  - 그래서 새 게임에도 적용되는지 Poki에 물어봐야 해요. `사이트-문의.md` Poki 5번에 넣었어요.
  - 다른 사이트에 먼저 올린 뒤 Poki에 내는 순서도 생각해 볼 수 있어요 (추론).
- 반대로 CrazyGames는 다른 곳에 올려도 괜찮다고 해요.
  - "You can publish on CrazyGames even if your game is already live or has been previously published on mobile, Steam, or other platforms, as long as you hold the distribution rights." — https://docs.crazygames.com/faq/

## 한눈에 보기

| | Poki | CrazyGames | GameDistribution | itch.io |
|---|---|---|---|---|
| **썸네일·표지** | 정사각 1장, 628×628 이상, **글자 없이** | 3장: 1920×1080 · 800×1200 · 800×800, **제목 넣기 권장** | 필수 3장: 512×512 · 512×384 · 200×120 (200×120은 로고 금지). 선택: 1280×550 · 1280×720 | 315:250 비율, 630×500 권장. GIF 가능 |
| **영상** | 정사각 mp4, 1080×1080 이상, 50fps 이상, 4~6초, 소리 없음, 100MB 이하. 정식 출시 전 필수 | 가로 16:9 + 세로 2:3 둘 다 필수, 15~20초, 소리 없음, 50MB 이하 | ❓ 문서에 없음 | 유튜브 등 링크 (선택) |
| **스크린샷** | ❓ | ❓ | ❓ | 3~5장 권장 |
| **글** | 제목·설명·카테고리 최대 4개. 설명은 Poki가 다시 씀 | 설명·조작법 | 설명·조작법 **각 200~500자, 영어** | 제목·짧은 설명·설명, 장르 1개, 태그 최대 10개 |
| **언어** | 필수 없음 (영·프·이·독·스 우선 권장) | **영어 필수** + 기기 언어 따라가기 | **기본 언어 영어** | 실제 들어 있는 언어만 고르기 |
| **용량** | 처음 받는 것 5MB, 전체 8MB 권장 (강제 아님) | 전체 250MB, 파일 1,500개, 처음 받는 것 50MB 이하 (모바일 홈은 20MB 이하) | ❓ 문서에 없음 | ZIP 풀어서 500MB, 파일 1,000개, 파일 하나 200MB |
| **화면** | 16:9, 데스크톱·모바일·태블릿 모두 지원, 세로 지원 강력 권장 | 데스크톱은 가로 필수, 방향은 제출 때 설정 | 데스크톱 필수, 800×600 권장, 모바일 권장 | "Mobile Friendly" 체크 |
| **나이** | 모든 나이 대상 | 13세 이상 대상, **PEGI 12 맞춤** | 나이대 선택 필수 | 성인 내용이면 표시 |
| **독점** | **웹 독점 5년 (기본)** | 없음 | ❓ 문서에 없음 | ❓ 문서에 없음 |
| **심사** | 플레이어 적합 테스트 → 최종 심사 → 출시 | Basic Launch → Full Launch | 처음 심사 최대 약 1주 | 없음 (공개로 바꾸면 바로) |

### 우리 게임에 미치는 것 [제안]
1. **표지 그림은 사이트마다 따로** 만들어야 해요.
   - Poki: 글자 없는 정사각
   - CrazyGames: 제목 넣은 3가지 크기
   - GD: 3가지 크기 + 200×120은 로고 없이
   - 원본 그림 1장을 크게(예: 1920×1080 이상) 그리고, 크기별로 잘라 쓰는 게 효율적이에요.
2. **영상도 두 종류**가 필요해요.
   - Poki: 정사각 4~6초
   - CrazyGames: 가로·세로 15~20초
3. **영어가 필수**예요. CrazyGames와 GD는 영어가 없으면 안 돼요. 게임 안 글자를 한국어·영어 둘 다 준비해야 해요. 개발팀·기획팀 확인이 필요해요.
4. **용량**: 게임 1 그림을 가져와 `src/`가 73MB예요(인수인계.md).
   - Poki: 처음 5MB / 전체 8MB 권장
   - CrazyGames: 처음 받는 것 50MB 이하
   - 그림 압축·나눠 받기가 필요해요. 개발팀 `용량-조사.md`와 같이 봐야 해요.
5. **CrazyGames는 PEGI 12**, Poki는 모든 나이 대상이라 피 표현 등은 약하게 가는 게 안전해요 (추론).
6. **GD 게임 안 금지**: 바깥 링크, 연락처, SNS, 앱스토어 언급. itch는 바깥 링크가 괜찮아요.

---

## 1. Poki — https://developers.poki.com/guide/

### 썸네일 (game-thumbnail)
- 크기: "Deliver a full-bleed* square of at least 628x628px. We apply the rounded corners on our end."
- 글자: "Avoid text. Skip titles and other text and let the visuals carry it."
- 테두리: "No borders, padding, or letterboxing."
- 배경색: "the Poki playground background is #83FFE7, so avoid colors too close to it"
- 언제: "It's required to start a player fit test"
- 내용: "Include your main character in their default skin"
- 개수 — requirements-quality: "all games must include both static and animated thumbnails for global release."
- ❓ 파일 형식은 문서에 없어요.

### 움직이는 썸네일 (your-game-page)
- 언제: "You add your animated thumbnail once your game enters the Soft Release phase, and every game needs one before global release."
- 규격: "1080 x 1080 or higher" · "1:1 (square)" · "50fps or higher" · "4 to 6 seconds" · "Muted" · ".mp4" · "100MB"

### 제목·설명·카테고리 (p4d-platform)
- "the title and the suggested categories and description for your game can be added here."
- "pick up to four categories"
- "We'll use this as input while making sure your game has a search engine optimized description"
- ❓ 글자 수 제한, 조작법 칸, 태그 칸은 문서에 없어요.

### 언어 (localization)
- 필수 언어는 없어요. 글자가 많은 게임에 권장해요.
- 순서: "EFIGS (English, French, Italian, German, Spanish)"를 먼저, 한중일(CJK)은 나중에 하라고 해요.

### 용량·화면
- web-engine: "for a good web game the initial download should not exceed 5MB and 8MB in total."
- requirements-quality
  - "16:9 aspect ratio. Your game must scale to cover the full canvas. Scale proportionally to 640x360, 836x470, or 1031x580."
  - "Desktop, mobile, and tablet support."
  - "Incognito support... wrap localStorage operations in a try/catch."
  - "No branding or external ads... your studio logo is welcome on the loading screen."
- ❓ 파일 개수 제한은 문서에 없어요.

### 내용 (content-player-safety)
- "our audience spans all ages"
- "misused IP and adult themes mean immediate rejection"

## 2. CrazyGames — https://docs.crazygames.com/

### 표지 (requirements/game-covers/)
- 개수: "You must add 3 cover images (landscape, portrait and square) and upload preview videos"
- 크기: "Landscape - 16:9 (1920x1080 pixels)" · "Portrait - 2:3 (800x1200 pixels)" · "Square - 1:1 (800x800 pixels)"
- 권장: "Put the name of your game directly on the cover"
- 금지
  - "Don't put borders around your game covers"
  - "Don't write anything else other than your game's title"
  - "Don't put icons or store logos in the visuals"
- ❓ 파일 형식은 문서에 없어요.

### 미리보기 영상 (같은 페이지)
- 길이: "15-20 seconds maximum, longer videos will be cut to 20 seconds"
- 용량: "50MB maximum"
- 가로: "Full-screen size in landscape (1080p - 16:9 ratio) (mandatory)"
- 세로: "Full-screen size in portrait (1080p - 2:3 ratio) (mandatory)"
- 소리: "No sound"
- 피할 것: 기본 마우스 커서, "Play Now" 같은 홍보 글, 위아래 검은 띠

### 글·언어
- requirements/intro: "you will also need to provide qualitative metadata (game description and controls) and Game covers (images and videos)."
- requirements/gameplay
  - "The game must have English localization"
  - SDK가 주는 언어 정보를 따르고, 없으면 영어로 보여야 해요.
- ❓ 글자 수 제한, 카테고리·태그 칸은 문서에 없어요. 개발자 포털 제출 화면은 로그인해야 보여요.

### 용량·화면·나이
- requirements/technical
  - "A maximum total file size of 250MB is allowed. There's a file count limit on 1500 files"
  - "initial download size ≤ 50MB. In order to be eligible for the mobile homepage, the initial download size needs to be ≤ 20MB."
  - "Game should be playable in landscape mode on desktop."
  - "You can configure supported orientation in your submission."
- requirements/gameplay: "CrazyGames is a website for an audience aged 13 or more. Your game must be PEGI 12 compliant."

## 3. GameDistribution

- 출처 [GDG]: https://static.gamedistribution.com/developer/developers-guidelines.html
- 출처 [GDD]: https://static.gamedistribution.com/developer/design-guidelines.html

### 썸네일
- [GDG §5.1] "Developers are required to submit the following thumbnail sizes: 512×512, 512×384 and 200×120"
- [GDD] 선택: "Landscape promo sizes: 1280x550px and 1280x720px"
- [GDD] 200×120: "No (game) logo"
- [GDD] 바로 반려되는 것
  - 찌그러지거나 늘어난 그림
  - 옆 흰 테두리 ("White borders/lines on the sides")
  - 제목·캐릭터 잘림
  - 로고·글자만 있음
  - 빈 공간 많음
  - 철자 틀림
  - 낚시성 요소
  - 저작권 침해
  - 둥근 테두리
- [GDD] 온라인 표시 아이콘: "Only include this if the game is real multiplayer."
- ❓ 파일 형식은 문서에 없어요.

### 글·장르·나이·언어
- [GDG §5.3] 글자 수: "The text for description and instructions should be between 200 and 500 characters each."
- [GDG §5.3] 영어: 표준 영어, 맞춤법·문법이 정확해야 해요.
- [GDG §5.3] 제목: 설명에 게임 이름을 그대로 한 번 이상 넣어요.
- [GDG §5.3] 조작법: 'Mouse' 같은 한 단어는 안 되고, "Use the WASD keys to run."처럼 구체적으로 써요.
- [GDG §5.4] 장르·태그: "minimum of one genre and one tag, and a maximum of two genres and five tags."
- [GDG §5.5] 나이: "It is mandatory to select the appropriate age groups"
- [GDG §4.1] 언어: "the default game language should always be English."
- ❓ 제목 글자 수 제한은 문서에 없어요.

### 게임 안 규칙
- [GDG §1.2] 소리: 배경음악·효과음·UI 소리가 다 있어야 해요 ("must include sound elements").
- [GDG §3.2] 브라우저: 데스크톱 크롬·파이어폭스·사파리에서 돌아가야 해요.
- [GDG §6.1] 바깥 링크 금지.
- [GDG §6.2] 로고는 로딩·메뉴·크레딧에 둘 수 있어요. 단 "not include any contact details or referrals to social media pages".
- [GDG §6.3] 앱스토어 언급 금지.
- [GDG §1.5] AI로 만든 내용은 그렇다고 밝혀야 해요.
- [GDG 서문] 심사: "The initial assessment typically takes up to one week"
- ❓ 빌드 용량·파일 개수 제한, 스크린샷·영상 규격은 문서에 없어요. GD SDK 위키는 403 오류로 못 읽었어요.

## 4. itch.io

### 표지·스크린샷·영상
- 표지 — getting-started: "Cover images should respect a 315:250 aspect ratio. 315x250 is a minimum, but it's best to include a larger image with the same aspect ratio, like 630x500."
- GIF 표지 — quality-guidelines: 움직이는 GIF 표지도 돼요. 단 발작을 일으킬 수 있는 효과는 안 돼요.
- 스크린샷 — getting-started: "Screenshots can be any size, it's recommended to upload between 3 and 5 of them."
- 영상 — design: 유튜브·비메오 링크를 넣으면 "Watch trailer" 버튼이 생겨요.

### 글·분류
- getting-started
  - 목록에 보이는 것: 제목, 짧은 설명, 표지
  - "picking a 'Genre' and adding up to 10 tags"
- quality-guidelines
  - 언어는 실제 번역이 들어 있는 것만 골라요.
  - 플랫폼은 직접 테스트한 것만 골라요.
  - 생성형 AI 소재가 있으면 "AI Disclosure" 칸에 밝혀요.
- ❓ 글자 수 제한은 문서에 없어요.

### 빌드 (html5)
- index.html이 있어야 해요.
- "not contain more than 1,000 individual files after extraction"
- 풀었을 때 전체 500MB 이하, 파일 하나 200MB 이하
- 경로 240자 이하, 상대 경로
- .rar·.tar.gz·.7z는 안 되고 ZIP만 돼요.
- 모바일: "Mobile Friendly" 체크. 모바일에서는 항상 전체 화면으로 시작해요.
- faq: "you should have 10 files max per page"

### 공개
- getting-started: 새 페이지는 비공개로 시작해요. "Public"으로 바꾸면 공개돼요.
- quality-guidelines: 처음 공개할 때 "Most Recent" 목록에 한 번만 올라가요. → **완성된 뒤에 공개**해야 해요.

---

## 5. Steam (EDD2-40) — 2026-12-12 확인

- 사용자 결정 (2026-12-12): **웹과 같이 출시**해요.
- 출처: Steamworks 공식 문서 (partner.steamgames.com/doc)
- 원문은 내려받아 대조했어요. 출시팀 세션 임시 폴더라 세션이 끝나면 사라져요. 주소는 아래 각 줄에 있어요.

### ⚠️ 가장 큰 것: Steam 게임에는 광고를 넣을 수 없어요
- https://partner.steamgames.com/doc/marketing/advertising
  - "Steam does not contain any paid advertising, nor are advertising models supported in games distributed on Steam."
  - "If your game's business model relies on advertising on other platforms, you will need to remove those elements before shipping on Steam."
  - 보상형 광고도 안 돼요: "Developers should not use advertising as a way to provide value to players, such as giving players a reward for watching"
- https://partner.steamgames.com/doc/store/pricing
  - "Q: Does Steam pricing support games with paid ads? A: No."
- → **Steam 판은 광고를 다 빼야 해요.**
- ✅ **사용자 결정 (2026-12-12): Steam 판은 유료 판매해요.** 광고는 없어요. 가격은 따로 정해요. 등록비 $100는 매출 $1,000를 넘으면 돌려받아요.
- 무료 게임 — https://partner.steamgames.com/doc/store/freetoplay
  - DLC와 게임 안 구매는 "both purchase paths must use Steam Wallet."
- 막는 판매 방식 — pricing
  - "Steam does not support models where a customer is blocked and needs to pay to continue playing."

### 등록·일정
| 항목 | 내용 | 출처 |
|---|---|---|
| 등록비 | "pay a $100 USD (or equivalent) fee for each new app". 환불은 안 되고, 매출 $1,000를 넘으면 돌려받아요 | gettingstarted/appfee |
| 첫 출시 대기 | "A 21-day waiting period between when you paid the app fee and when you can release that game." | gettingstarted/onboarding |
| 계정 심사 | 1~5일. 신원·은행 계좌(이름 일치)·세금 정보, 비밀유지 계약과 배포 계약 전자 서명 | onboarding |
| 세금 확인 | 문서마다 달라요: 2~7 영업일 / 최대 30일 / 15~30일 → **넉넉히 30일**로 잡아요 | onboarding, faq, steamdirect |
| 스토어 페이지 심사 | 보통 3~5 영업일. **공개하려는 날보다 최소 7일 전**에 제출해요 | store/releasing |
| Coming Soon | "you must have a Coming Soon page up for at least two weeks before releasing." | store/coming_soon |
| 순서 | 스토어 페이지 심사 → 빌드 심사 → 둘 다 승인되고 Coming Soon 2주가 지나면 출시 버튼 | store/releasing |
| 빌드 심사 | 5분 이상 실행해 봐요. **온라인 대전이 있으면 심사 중에 상대를 찾을 수 있어야 해요**: "we need to be able to find a match or server during the review. Tell us how to connect" | store/review_process |
| 출시일 변경 | 정한 날 2주 전까지만 바꿀 수 있어요 | store/release_dates |

- → **최소 일정 (추론)**
  - 등록비를 낸 날부터 21일 대기, 그와 함께 세금 확인 최대 30일
  - 스토어 페이지 심사 약 1주 → Coming Soon 2주
  - 출시하려는 날보다 **약 5~6주 전에 등록을 시작**해요.

### 그림 (옛 크기는 안 받아요: "Old dimensions are no longer accepted.")
| 그림 | 크기 | 비고 |
|---|---|---|
| Header Capsule | 920×430 | 필수 |
| Small Capsule | 462×174 | 필수 |
| Main Capsule | 1232×706 | 필수 |
| Vertical Capsule | 748×896 | 필수 |
| Page Background | 1438×810 | 선택 |
| 스크린샷 | **5장 이상**, 1920×1080 이상, 16:9 | 실제 플레이 장면만 |
| Shortcut Icon | 256×256 .ico/.png | 필수 |
| App Icon | 184×184 .jpg | 필수 |
| Event Cover | 800×450 | 필수 |
| Library Capsule | 600×900 | 필수 |
| Library Header | 920×430 | 필수 |
| Library Hero | 3840×1240 | **글자 없이** |
| Library Logo | 너비 1280 또는 높이 720, 투명 PNG | 필수 |
| 트레일러 | 필수. 1920×1080까지, 30/60fps, 5,000Kbps 이상, mp4 등 | store/trailer |

- 캡슐에는 게임 그림, 게임 이름, 공식 부제만 넣어요. 평점·수상·할인 문구는 넣지 않아요. 그림은 PG-13 수준이에요 (assets/rules).
- 출처: store/assets/standard, store/assets, store/assets/libraryassets

### 글·언어·등급
- 짧은 설명: "limited to a few hundred characters"
  - 정확한 글자 수는 ❓
  - 글자만 쓸 수 있고, 링크와 날짜 문구("Now Available" 등)는 안 돼요 (store/page/description).
- 지원 연락처 필수 (이메일·전화·웹사이트 중 하나) (review_process)
- 싱글·멀티 표시 필수. 멀티면 Online/LAN/Local PvP·Co-op 중 무엇인지 적어요 (review_process).
- 언어
  - 29개 언어를 공식 지원해요. 한국어(koreana)도 있어요.
  - "Language support is determined by the in-game language settings" (store/localization)
- 콘텐츠 설문 필수 — gettingstarted/contentsurvey
  - 일반·성인·**생성형 AI** 세 칸이에요.
  - 일반 칸으로 지역별 나이 등급이 만들어져요.
  - **AI로 만든 그림·소리·글이 있으면 밝혀요.**
- 독일 — contentsurvey/germany
  - 나이 등급이 없으면 독일에서 안 보여요(2024-11-15부터).
  - 설문을 채우면 Valve가 등급을 매겨 줘요.

### 빌드
- Windows 7 이상 / macOS(64비트·Apple 공증) / Linux(SteamOS) (store/application/platforms)
- 업로드: SteamPipe (sdk/uploading)
- "Your app cannot download additional content that is required to launch outside of Steam."
  - → Electron 등으로 감쌀 때 **게임 파일을 모두 안에 넣어야** 해요. 웹사이트에서 불러오면 안 돼요.
- Steam Deck은 선택이에요. 1280×800 권장, 가장 작은 글자는 9px 이상 (steamdeck/compat).
- ❓ HTML5·Electron 같은 웹 감싸기 빌드 규칙은 공식 문서에 없어요.

### 사업
- 수익 배분
  - 기본 비율은 ❓ 공개 문서에 없어요. 파트너 계약서에만 있어요.
  - 확인된 것: $10M을 넘으면 75/25, $50M을 넘으면 80/20이에요 (Valve 공식 Steamworks 공지).
- 지급: 최소 $100를 넘으면 지급해요 (finance/payments_salesreporting).
- 다른 곳 무료판과의 관계
  - ❓ 일반 규칙은 없어요.
  - Steam 키 규칙만 있어요. Steam 밖에서 키를 공짜로 주려면 Steam에서도 공짜여야 해요 (features/keys).

---

## 6. AI 사용 공개 — 우리 게임 (2026-12-13 저장소 기록으로 확인)

| 소재 | 만든 방법 | AI? | 근거 |
|---|---|---|---|
| 장수·맵·이펙트·아이템 등 그림 | **GPT 이미지 생성**. 디자인팀이 크기와 색만 다듬었어요 | ✅ AI | `teams/2-디자인/gpt-art/`, `style-guide.md` |
| 장수 외침 목소리 (`src/assets/sound/shout/`, 게임 1의 60개 + 게임 2) | **Gemini TTS**(목소리 Fenrir) | ✅ AI | `teams/2-디자인/참고-게임1-sound.md` "외침 목소리" 절 |
| 배경음악 (`src/assets/sound/bgm/`) | 팀이 코드로 직접 작곡·합성(numpy) | ❌ AI 아님 | 같은 문서: "외부 샘플·프리셋·AI 음악 서비스 없음" |
| 효과음 | Web Audio 코드 합성 | ❌ AI 아님 | `teams/2-디자인/sound.md` |
| 게임 안 AI 생성 (실시간) | 없음 | ❌ | — |

**사이트별로 밝히는 곳**
- Steam: 콘텐츠 설문의 "Generative AI" 칸 → "Pre-Generated"에 그림(GPT)과 목소리(Gemini TTS)를 적어요.
- itch: AI Disclosure 칸에 표시해요. 그러면 "AI Assisted" 목록에도 나와요.
- GD §1.5: 실존 인물·장소처럼 보이는 AI 그림이면 AI로 만들었다고 밝혀야 해요.
  - 우리 맵은 나라별 역사 장소예요. 그래서 설명에 AI 그림이라고 적는 게 안전해요 (추론).
- Poki·CrazyGames: 따로 공개 칸이 있다는 규칙은 ❓ 확인하지 못했어요.

**상업적 사용 — 공식 약관 확인 (2026-12-13)**

| 서비스 | 결과물 권리 | 지켜야 할 것 | 출처 |
|---|---|---|---|
| OpenAI (GPT 그림) | "you (a) retain your ownership rights in Input and (b) own the Output. We hereby assign to you all our right, title, and interest, if any, in and to Output." → **우리가 가져요. 상업적으로 써도 막는 문장은 없어요** | 금지: "Represent that Output was human-generated when it was not." → **사람이 그렸다고 하면 안 돼요** | https://openai.com/policies/terms-of-use/ (Effective: January 1, 2026) |
| Google Gemini API (외침 목소리 TTS) | "Some of our Services allow you to generate original content. Google won't claim ownership over that content." → **Google이 권리를 주장하지 않아요** | ① "You acknowledge that Google may generate the same or similar content for others" — 남도 비슷한 걸 받을 수 있어요. ② 무료 사용분은 Google이 입력·결과를 제품 개선에 쓰고 사람이 볼 수 있어요("human reviewers may read") → 비밀 내용은 넣지 않아요. ③ 금지: "Misrepresenting the provenance of generated content by claiming it was created solely by a human, in order to deceive." | https://ai.google.dev/gemini-api/terms (Effective March 23, 2026), https://policies.google.com/terms/generative-ai/use-policy |

- **결론: 두 서비스 모두 Steam 유료 판매를 포함한 상업적 사용을 막지 않아요.** 대신 "사람이 만들었다"고 하면 안 되니까, 위 AI 사용 공개를 꼭 해요.
- 참고 (법률 조언 아님, 추론)
  - 두 약관 모두 "남도 비슷한 결과를 받을 수 있다"고 해요. 그래서 우리 그림·목소리와 비슷한 게 다른 게임에 나와도 막기 어려울 수 있어요.
  - AI 결과물이 저작권으로 보호되는지는 나라마다 달라요. 약관이 정하는 문제가 아니에요.
- 원문은 내려받아 대조했어요. 출시팀 임시 폴더라 세션이 끝나면 사라지고, 주소는 표에 있어요.
