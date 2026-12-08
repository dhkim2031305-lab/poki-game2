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
