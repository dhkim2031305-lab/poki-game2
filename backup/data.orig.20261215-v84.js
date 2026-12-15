// 게임 데이터 — teams/1-기획/balance.md 를 그대로 옮긴 상수예요.
// 수치를 바꾸려면 balance.md 를 먼저 고치고(기획팀) 여기에 맞춰요.
(() => {
  // 30개국 원본 표. GDP와 순위는 아래 명목 GDP 표에서 갱신해요.
  // lang = 대표 언어, cur = 통화 코드(아이템 그림 이름), sym = 통화 기호, iso = 국기 파일
  // melee = 치기 효과, ranged = 쏘기 (style-guide.md "나라별 치기·쏘기")
  //   탄: arrow(활)·beam(미국 에너지 소총)·bullet(핀란드 소총)·sling(투석기) — 물총은 사용자가 취소 / 던지기: axe·mace(회전), polearm(곧게), boomerang(돌아옴)
  //   wave = 검 나라: 칼은 손에 둔 채 휘둘러 초승달 은빛 검기를 날려요 (사용자 확정 2026-11-25, 팀장 전달 — 예전엔 칼을 던졌어요 'blade')
  const C = (key, iso, gdp, money, lang, cur, sym, native, en, ko, melee, ranged, invShout) =>
    ({ key, iso, gdp, money, lang, cur, sym, native, en, ko, melee, ranged, invShout });
  const COUNTRIES = [
    C('luxembourg', 'lu', 157809, 100.0, 'fr', 'EUR', '€', 'Luxembourg', 'Luxembourg', '룩셈부르크', 'slash', 'wave', 'Luxembourg ! Tiens bon !'),
    C('ireland', 'ie', 140848, 89.3, 'en', 'EUR', '€', 'Ireland', 'Ireland', '아일랜드', 'smash', 'axe', 'Ireland! Hold on!'),
    C('switzerland', 'ch', 97357, 61.7, 'de', 'CHF', 'CHF', 'Schweiz', 'Switzerland', '스위스', 'thrust', 'polearm', 'Schweiz! Halt durch!'),
    C('usa', 'us', 86147, 54.6, 'en', 'USD', '$', 'United States', 'United States', '미국', 'thrust', 'beam', 'America! Hold on!'),
    C('netherlands', 'nl', 84738, 53.7, 'nl', 'EUR', '€', 'Nederland', 'Netherlands', '네덜란드', 'rapid', 'wave', 'Nederland! Hou vol!'),
    C('denmark', 'dk', 82563, 52.3, 'da', 'DKK', 'kr', 'Danmark', 'Denmark', '덴마크', 'smash', 'axe', 'Danmark! Hold ud!'),
    C('austria', 'at', 76674, 48.6, 'de', 'EUR', '€', 'Österreich', 'Austria', '오스트리아', 'slash', 'wave', 'Österreich! Halt durch!'),
    C('australia', 'au', 75044, 47.6, 'en', 'AUD', '$', 'Australia', 'Australia', '호주', 'spin', 'boomerang', 'Australia! Hold on!'),
    C('germany', 'de', 74947, 47.5, 'de', 'EUR', '€', 'Deutschland', 'Germany', '독일', 'bigslash', 'wave', 'Deutschland! Halt durch!'),
    C('sweden', 'se', 71381, 45.2, 'sv', 'SEK', 'kr', 'Sverige', 'Sweden', '스웨덴', 'slash', 'wave', 'Sverige! Håll ut!'),
    C('canada', 'ca', 65483, 41.5, 'en', 'CAD', '$', 'Canada', 'Canada', '캐나다', 'smash', 'axe', 'Canada! Hold on!'),
    C('finland', 'fi', 65163, 41.3, 'fi', 'EUR', '€', 'Suomi', 'Finland', '핀란드', 'thrust', 'bullet', 'Suomi! Kestä!'),
    C('france', 'fr', 62648, 39.7, 'fr', 'EUR', '€', 'France', 'France', '프랑스', 'slash', 'wave', 'France ! Tiens bon !'),
    C('italy', 'it', 62530, 39.6, 'it', 'EUR', '€', 'Italia', 'Italy', '이탈리아', 'thrust', 'wave', 'Italia! Resisti!'),
    C('korea', 'kr', 61227, 38.8, 'ko', 'KRW', '₩', '한국', 'Korea', '한국', 'slash', 'arrow', '한국! 버텨!'),
    C('spain', 'es', 58189, 36.9, 'es', 'EUR', '€', 'España', 'Spain', '스페인', 'slash', 'wave', '¡España! ¡Aguanta!'),
    C('czechia', 'cz', 57723, 36.6, 'cs', 'CZK', 'Kč', 'Česko', 'Czechia', '체코', 'smash', 'quake', 'Česko! Vydrž!'),   // 체코: 도리깨 내려찍기 충격파 (사용자 확정 GDD 0-12)
    C('israel', 'il', 57357, 36.3, 'he', 'ILS', '₪', 'ישראל', 'Israel', '이스라엘', 'slash', 'sling', 'ישראל! תחזיק מעמד!'),
    C('lithuania', 'lt', 56261, 35.7, 'lt', 'EUR', '€', 'Lietuva', 'Lithuania', '리투아니아', 'thrust', 'polearm', 'Lietuva! Laikykis!'),
    C('newzealand', 'nz', 55692, 35.3, 'en', 'NZD', '$', 'New Zealand', 'New Zealand', '뉴질랜드', 'thrust', 'polearm', 'New Zealand! Hold on!'),
    C('japan', 'jp', 54232, 34.4, 'ja', 'JPY', '¥', '日本', 'Japan', '일본', 'slash', 'wave', '日本！踏ん張れ！'),
    C('portugal', 'pt', 52761, 33.4, 'pt', 'EUR', '€', 'Portugal', 'Portugal', '포르투갈', 'rapid', 'wave', 'Portugal! Aguenta!'),
    C('poland', 'pl', 50162, 31.8, 'pl', 'PLN', 'zł', 'Polska', 'Poland', '폴란드', 'thrust', 'polearm', 'Polska! Wytrzymaj!'),
    C('hungary', 'hu', 48548, 30.8, 'hu', 'HUF', 'Ft', 'Magyarország', 'Hungary', '헝가리', 'slash', 'wave', 'Magyarország! Tarts ki!'),
    C('slovakia', 'sk', 48190, 30.5, 'sk', 'EUR', '€', 'Slovensko', 'Slovakia', '슬로바키아', 'smash', 'axe', 'Slovensko! Vydrž!'),
    C('greece', 'gr', 44497, 28.2, 'el', 'EUR', '€', 'Ελλάδα', 'Greece', '그리스', 'thrust', 'polearm', 'Ελλάδα! Κράτα γερά!'),
    C('turkiye', 'tr', 43626, 27.6, 'tr', 'TRY', '₺', 'Türkiye', 'Türkiye', '튀르키예', 'slash', 'wave', 'Türkiye! Dayan!'),
    C('chile', 'cl', 35493, 22.5, 'es', 'CLP', '$', 'Chile', 'Chile', '칠레', 'slash', 'wave', '¡Chile! ¡Aguanta!'),
    C('mexico', 'mx', 26110, 16.5, 'es', 'MXN', '$', 'México', 'Mexico', '멕시코', 'slash', 'wave', '¡México! ¡Aguanta!'),
    C('colombia', 'co', 23021, 14.6, 'es', 'COP', '$', 'Colombia', 'Colombia', '콜롬비아', 'slash', 'wave', '¡Colombia! ¡Aguanta!'),
  ];
  // GDD M-1 · approved historic locations in country roster order.
  const MAP_NAMES = [
    ["Bock Promontory", "보크 포대(바위 요새)"],
    ["Dún Aonghasa", "던 앵거스 석조 요새 (아란 섬)"],
    ["Sion Castle Courtyard", "시옹 성 안뜰"],
    ["Fort McHenry", "포트 맥헨리 별모양 요새"],
    ["Naarden Star Fort", "나르던 별모양 요새 도시"],
    ["Kronborg Castle", "크론보르 성 안뜰"],
    ["Hohensalzburg Fortress", "호엔잘츠부르크 요새 안뜰"],
    ["The Rocks, Sydney", "시드니 '더 록스' 옛 돌길"],
    ["Heidelberg Castle", "하이델베르크 성 안뜰"],
    ["Visby City Wall", "비스뷔 중세 성벽"],
    ["Citadelle of Québec", "퀘벡 성채 (별모양)"],
    ["Suomenlinna Sea Fortress", "수오멘린나 해상 요새"],
    ["Citadel of Carcassonne", "카르카손 성채"],
    ["Colosseum Arena", "콜로세움 경기장"],
    ["Suwon Hwaseong", "수원 화성"],
    ["Walls of Ávila", "아빌라 성벽"],
    ["Český Krumlov Castle", "체스키크룸로프 성 안뜰"],
    ["Caesarea Ancient Harbor", "카이사레아 고대 항구·경기장"],
    ["Trakai Island Castle", "트라카이 섬 성"],
    ["Russell Old Harbor", "러셀(코로라레카) 옛 항구"],
    ["Himeji Castle", "히메지 성 앞마당"],
    ["Guimarães Castle", "기마랑이스 성"],
    ["Kraków Main Square", "크라쿠프 중앙 시장 광장"],
    ["Eger Castle", "에게르 성"],
    ["Spiš Castle", "스피시 성"],
    ["Panathenaic Stadium", "아테네 파나티나이코 경기장"],
    ["Rumeli Fortress", "루멜리 히사르 요새"],
    ["Valdivia Coastal Forts", "발디비아 해안 요새 (니에블라·코랄)"],
    ["San Juan de Ulúa", "산후안 데 울루아 요새 (베라크루스)"],
    ["San Felipe Castle, Cartagena", "카르타헤나 산펠리페 성"],
  ];
  COUNTRIES.forEach((c, i) => {
    c.no = i + 1;
    [c.mapEn, c.mapKo] = MAP_NAMES[i];
  });

  // 통화 아이템 환율 순위 (1위 ×5.00 … 20위 ×1.50) · 배율 = 5.0 − (순위−1) × 3.5/19
  const CURRENCY_ORDER = 'GBP CHF EUR USD CAD AUD NZD ILS PLN CNY DKK SEK MXN CZK TRY JPY HUF CLP KRW COP'.split(' ');
  const CURRENCY_MUL = {};
  CURRENCY_ORDER.forEach((c, i) => { CURRENCY_MUL[c] = +(5.0 - i * 3.5 / 19).toFixed(2); });
  const CURRENCY_SYM = { GBP: '£', CHF: 'CHF', EUR: '€', USD: '$', CAD: '$', AUD: '$', NZD: '$', ILS: '₪', PLN: 'zł', CNY: '¥',
    DKK: 'kr', SEK: 'kr', MXN: '$', CZK: 'Kč', TRY: '₺', JPY: '¥', HUF: 'Ft', CLP: '$', KRW: '₩', COP: '$' };

  const BAL = {
    ROUNDS: 6,
    D: 7.5,                       // 라운드당 감소량 (1~5라운드를 깰 때마다)
    BANKRUPT_GIFT: 3.75,          // 파산 이어하기로 받는 돈 = D × 0.5
    // 돈 M → 배율: F = 0.4 + 0.6·M/100 (HP·공격력), S = 0.7 + 0.3·M/100 (이동 속도)
    arena: { w: 1560, h: 880 },
    view: { w: 1040, h: 585 },
    structures: {
      hp: 150,
      layout: [['pillar', .5, .435], ['pillar', .5, .565], ['crate', .33, .5], ['crate', .67, .5]]
    },
    BASE: { hp: 100, melee: 15, ranged: 8, speed: 220 },
    TOP1: { F: 2, S: 1.2 },   // 1위만 압도적으로: 체력·공격·스킬 ×2, 이동 ×1.2, 돈이 줄어도 끝까지 (사용자 "1위는 압도적으로 쌔게" → "2배", 2026-11-25)
    MELEE_CD: 0.4, RANGED_CD: 0.3,
    SKILL_TIME: 2,                // 무적 2초 (사용자 "2초로 늘리자 안되겠다", 2026-11-26 · 1.3초에서 되돌림 · 무적 중 공속 2.5배 그대로)
    INVULN_ATK_SPEED: 1.5,        // 무적인 동안 치기·쏘기 쿨타임 ÷1.5 (2.5 → 1.5: Codex 상의, 사용자 "반영" 2026-12-09 — 근거리 30이 되며 무적 한 번에 교전이 끝나서)
    SKILL_PER_RUN: 5,             // 고유 스킬 한 판 5번 (사용자 "스킬은 모든 라운드에서 총 5번")
    SKILL_SHARED: false,          // false = 1번·2번 **각각** 5번 (사용자 "1. 각각 5번") · true면 합쳐서 5번
    INVULN_PER_ROUND: 2,          // 무적은 라운드마다 2번 (사용자 "무적스킬은 라운드당 2번")
    REVIVE_INVULN: 2.0,
    // 고유 스킬 유형별 수치. 대전 기본 피해는 DUEL.BASE.skill에서 정해요.
    SKILL: {
      DASH_DIST: 260, DASH_TIME: 0.35, AREA_R: 140, BARRAGE_TIME: 1.5, BARRAGE_N: 8, BARRAGE_DIV: 4,
      ZONE_D: 180, ZONE_TIME: 3, ZONE_TICK: 0.5, ZONE_DIV: 3 },
    ITEM_LIFE: 10, ITEMS_PER_ROUND: 2,
    CONTACT_DMG: 10, BOSS_CONTACT_DMG: 20,
    // 라운드별 외계인: n = 외계인 수(보스 제외), hp·speed, boss = 보스 체력
    WAVES: [
      { n: 8, hp: 30, speed: 80, boss: 150 },
      { n: 11, hp: 30, speed: 90, boss: 200 },
      { n: 14, hp: 40, speed: 100, boss: 260 },
      { n: 17, hp: 40, speed: 110, boss: 320 },
      { n: 20, hp: 50, speed: 120, boss: 400 },
      { n: 24, hp: 50, speed: 130, boss: 500 },
    ],
  };

  // 나라별 고유 스킬 — teams/1-기획/skills.md (전부 확정 2026-11-25) · 원본 번호 순서
  // type: dash 돌진 · area 범위 · barrage 연사 · zone 설치 (방어는 GDD 0-15로 없앰) / shout: 그 나라에서 유명한 말 (번역 안 함)
  const SK = (type, shout, mod = {}) => ({ type, shout, mod });   // mod = 나라별 특징 (기획 승인 뒤 채워요)
  const SKILLS = [
    SK('dash', 'Hopp Lëtzebuerg!'), SK('area', "G'wan!"), SK('zone', 'Hopp Schwiiz!'), SK('barrage', "Let's go!"), SK('barrage', "Zet 'm op!"),
    SK('dash', 'Kom så!'), SK('dash', "Auf geht's!"), SK('barrage', 'Give it a burl!'), SK('area', "Los geht's!"), SK('dash', 'Heja!'),
    SK('barrage', "Giv'er!"), SK('dash', 'Tsemppiä!'), SK('area', 'Allez !'), SK('zone', 'Andiamo!'), SK('dash', '파이팅!'),
    SK('dash', '¡Vamos!'), SK('zone', 'Do toho!'), SK('barrage', 'יאללה!'), SK('dash', 'Pirmyn!'), SK('zone', 'Good on ya!'),
    SK('dash', '頑張れ！'), SK('area', 'Vamos lá!'), SK('dash', 'Dajesz!'), SK('barrage', 'Hajrá!'), SK('area', 'Poďme!'),
    SK('area', 'Πάμε!'), SK('area', 'Haydi!'), SK('area', '¡Dale, po!'), SK('dash', '¡Échale ganas!'), SK('area', '¡Hágale!'),
  ];
  COUNTRIES.forEach((c, i) => { c.skill = SKILLS[i]; });

  // 두 번째 고유 스킬 — teams/1-기획/skills2.md (이름·유형 확정 2026-11-25) · 외침 = texts.md skill2.shout ("내가 돈이 없지 가오가 없나"를 그 나라 말로)
  const SKILLS2 = [
    SK('area', "Je suis peut-être fauché, mais j'ai ma fierté !"),
    SK('dash', "I may be broke, but I've got my pride!"),
    SK('barrage', 'Ich bin vielleicht pleite, aber ich hab meinen Stolz!'),
    SK('zone', "I may be broke, but I've got my pride!"),
    SK('dash', 'Ik ben misschien blut, maar ik heb mijn trots!'),
    SK('area', 'Jeg er måske flad, men jeg har min stolthed!'),
    SK('area', 'Ich bin vielleicht pleite, aber ich hab meinen Stolz!'),
    SK('zone', "I may be broke, but I've got my pride!"),
    SK('dash', 'Ich bin vielleicht pleite, aber ich hab meinen Stolz!'),
    SK('zone', 'Jag må vara pank, men jag har min stolthet!'),
    SK('zone', "I may be broke, but I've got my pride!"),
    SK('zone', 'Rahaa ei ole, mutta ylpeyttä on!'),
    SK('dash', "Je suis peut-être fauché, mais j'ai ma fierté !"),
    SK('barrage', 'Sarò anche al verde, ma ho il mio orgoglio!'),
    SK('area', '내가 돈이 없지 가오가 없나!'),
    SK('area', '¡Estaré sin un duro, pero tengo mi orgullo!'),
    SK('area', 'Možná nemám peníze, ale mám svou hrdost!'),
    SK('dash', 'אולי אין לי כסף, אבל יש לי כבוד!'),
    SK('barrage', 'Gal ir neturiu pinigų, bet turiu savigarbą!'),
    SK('dash', "I may be broke, but I've got my pride!"),
    SK('area', '金はなくても、プライドはある！'),
    SK('barrage', 'Posso estar teso, mas tenho o meu orgulho!'),
    SK('area', 'Może nie mam kasy, ale mam honor!'),
    SK('dash', 'Lehet, hogy nincs pénzem, de büszkeségem az van!'),
    SK('barrage', 'Možno nemám peniaze, ale hrdosť mám!'),
    SK('dash', 'Μπορεί να μην έχω λεφτά, αλλά έχω αξιοπρέπεια!'),
    SK('dash', 'Param olmayabilir ama gururum var!'),
    SK('zone', '¡Estaré sin plata, pero tengo mi orgullo!'),
    SK('area', '¡Estaré sin lana, pero tengo mi orgullo!'),
    SK('dash', '¡Estaré sin plata, pero tengo mi orgullo!'),
  ];
  COUNTRIES.forEach((c, i) => { c.skill2 = SKILLS2[i]; });

  // 스킬 60개 고유 특징 — teams/1-기획/skills-unique.md (확정 2026-11-25, 사용자 "이대로 확정") · [1번, 2번]
  // k = 특징 꼬리표 (game.js SKILL_FN이 읽어요), mul·div 등 = 표의 피해 칸 그대로 (기준 피해 80 × F)
  const SKILL_MOD = {
    luxembourg: [{ k: 'dashInv', mul: .81, inv: .5 },   // 돌진 무적 1 → 0.5초 (Codex 상의, 사용자 "반영" 2026-12-09)
      { k: 'fear', mul: .5, t: 1 }],   // 기획 after-effect 889b3c7
    ireland: [{ k: 'pull', mul: .8 }, { k: 'zigzag', mul: .855 }],   // 기획 after-effect 889b3c7
    switzerland: [{ k: 'trap', mul: 1.2, life: 6 }, { k: 'pierce', div: 5 }],
    usa: [{ k: 'bounce', div: 4 }, { k: 'rings', div: 5 }],   // 수치 조정 2026-11-27 3차: 2번 div 4 → 5
    netherlands: [{ k: 'lastHit', mul: .2, last: .6, n: 5 }, { k: 'blink', mul: .9 }],   // 수치 조정 2026-11-27 (41ee110): 1번 div 8 → mul 0.2, last 0.4 → 0.6
    denmark: [{ k: 'mark', mul: .8, t: 2, x: 1.35 },   // 표식 다음 피해 ×2 → ×1.35 (Codex 상의, 사용자 "반영" 2026-12-09)
      { k: 'grow', mul1: .6, mul2: .4 }],   // 수치 조정 2026-11-27 (41ee110): 1번 mul 0.6 → 0.8 · 기획 after-effect 889b3c7   // 7차 확정 1856f3b: 맞은 뒤 보정 취소 (사용자 "추천대로" 2026-11-29)
    austria: [{ k: 'prints', mul: .63, div: 8 }, { k: 'twoRings', mul: .5 }],   // 기획 after-effect 889b3c7
    australia: [{ k: 'boomer', out: .5, back: .5, big: 2.5 }, { k: 'cross', div: 7 }],   // 게임 1 dd3e238d: 큰 부메랑 하나(폭 약 120 = 반지름 24×2.5, 사용자 2026-12-12 "0.8배 폭 120"), 갈 때·올 때 각 ×0.5 — 한 번 총합은 게임 2 상한(30×배율)·skillScale로 맞춰요 · 전: 작은 부메랑 5개 부채꼴 ×0.2   // 수치 조정 2026-11-27 3차: 2번 div 5 → 6   // 6차 확정 9b3fc6e (사용자 "추천대로" 2026-11-29)
    germany: [{ k: 'blast', mul: .9 }, { k: 'endSmash', mul: .5, smash: .45 }],   // 기획 after-effect 889b3c7
    sweden: [{ k: 'clones', mul: .7 }, { k: 'ring6', mul: .285, inner: .57, max: 3 }],   // 수치 조정 2026-11-27 2차: 안쪽 피해 ×0.6 · 기획 after-effect 889b3c7
    canada: [{ k: 'stick', mul: .7, div: 5 }, { k: 'gather', mul: .75, life: 1 }],   // 수치 조정 2026-11-27 (41ee110): 1번 div 8 → 5, 2번 mul 0.9 → 0.75 · QA 고침 2026-11-27   // 6차 확정 9b3fc6e (사용자 "추천대로" 2026-11-29)
    finland: [{ k: 'seal', mul: .5 }, { k: 'slow', div: 8 }],   // 수치 조정 2026-11-27 (41ee110): 2번 div 6 → 8
    france: [{ k: 'cone', mul: 1, back: 82 }, { k: 'wallSlam', mul: .6, slam: .4 }],   // 수치 조정 2026-11-27 2차: 꼭짓점 32 → 82px
    italy: [{ k: 'corners', mul: 1, edge: .5, life: .7 }, { k: 'stepThrust', div: 3 }],   // 수치 조정 2026-11-27 2차: 발당 div 5 → 3
    korea: [{ k: 'turtle', mul: .6, smoke: .4, r: 110 }, { k: 'cannon', side: .25, mid: .5 }],   // 사용자 "추천대로" 2026-11-27 · [제안 수치] · 연기 부채꼴 반지름 110은 개발 제안
    spain: [{ k: 'focus', first: 1.5, rest: .3 }, { k: 'spinMove', mul: .8 }],   // 기획 after-effect 889b3c7
    czechia: [{ k: 'half', div: 8 }, { k: 'widen', mul: .35 }],
    // 수치 조정 2026-11-27 (41ee110): 착탄 원 30 → 45
    israel: [{ k: 'lob', mul: .3, r: 45 }, { k: 'returnDash', mul: .4 }],   // 수치 조정 2026-11-27 (41ee110): 1번 div 4 → mul 0.3
    lithuania: [{ k: 'long', mul: .63 }, { k: 'javelin3', mul: .35 }],   // 기획 after-effect 889b3c7
    newzealand: [{ k: 'speedZone', div: 8 }, { k: 'seeds', mul: .4, seed: .3 }],   // 기획 after-effect 889b3c7   // 6차 확정 9b3fc6e (사용자 "추천대로" 2026-11-29)
    japan: [{ k: 'iai', mul: .5, cut: .5 }, { k: 'chain3', mul: .7 }],   // 수치 조정 2026-11-27 (41ee110): 2번 mul 0.4 → 0.7
    portugal: [{ k: 'gust', mul: .6 }, { k: 'splash', div: 6, sdiv: 12 }],
    poland: [{ k: 'accel', from: .45, to: .9 }, { k: 'pole', mul: 1 }],   // 기획 after-effect 889b3c7   // 6차 확정 9b3fc6e (사용자 "추천대로" 2026-11-29)
    hungary: [{ k: 'arcs8', mul: .3, n: 8, time: .8 }, { k: 'invHit', mul: .72, per: .2, max: 1 }],   // 수치 조정 2026-11-27 (41ee110): 1번 div 8 → mul 0.3 · 기획 after-effect 889b3c7
    slovakia: [{ k: 'crack', mul: .9 }, { k: 'ricochet', mul: .9, n: 3 }],   // 수치 조정 2026-11-27 (41ee110): 2번 mul 0.3 → 0.5 · 기획 after-effect 889b3c7   // 6차 확정 9b3fc6e (사용자 "추천대로" 2026-11-29)   // 7차 확정 1856f3b: 맞은 뒤 보정 취소 (사용자 "추천대로" 2026-11-29)
    greece: [{ k: 'phalanx', mul: .9, weak: .3, t: 3 }, { k: 'spearEnd', mul: .6, spear: .36 }],   // 수치 조정 2026-11-27 (41ee110): 1번 mul 0.7 → 0.9 · 기획 after-effect 889b3c7
    turkiye: [{ k: 'orbit', div: 3 }, { k: 'curve', mul: .9 }],   // 수치 조정 2026-11-27 (41ee110): 1번 div 5 → 3 · 기획 after-effect 889b3c7   // 7차 확정 1856f3b: 맞은 뒤 보정 취소 (사용자 "추천대로" 2026-11-29)
    chile: [{ k: 'lift', mul: .5 }, { k: 'vortex', div: 6 }],   // 수치 조정 2026-11-27 (41ee110): 2번 div 4 → 5   // 6차 확정 9b3fc6e (사용자 "추천대로" 2026-11-29)
    mexico: [{ k: 'leap', mul: 1 }, { k: 'wings', mul: .6 }],   // 수치 조정 2026-11-27 (41ee110): 2번 mul 0.45 → 0.6 · 기획 after-effect 889b3c7   // 7차 확정 1856f3b: 맞은 뒤 보정 취소 (사용자 "추천대로" 2026-11-29)
    colombia: [{ k: 'roar', mul: .3 }, { k: 'echo', mul: .5, clone: .4 }],   // 기획 after-effect 889b3c7   // 6차 확정 9b3fc6e (사용자 "추천대로" 2026-11-29)
  };
  // 스킬 이펙트 나라 색 [1번, 2번] = [몸 색, 바깥 빛 색] (디자인 gpt-art/round14/지시서.md · 칠레 2는 회청 테두리)
  const SKILL_COL = {luxembourg: [["#FFC93C", "#5FB4EE"], ["#5FB4EE", "#FFC93C"]], ireland: [["#2FBF71", "#FF8A2E"], ["#FF8A2E", "#2FBF71"]], switzerland: [["#F2452E", "#DDE6F2"], ["#F2452E", "#DDE6F2"]], usa: [["#5FB4EE", "#F2452E"], ["#F2452E", "#5FB4EE"]], netherlands: [["#FF8A2E", "#3D74D9"], ["#3D74D9", "#FF8A2E"]], denmark: [["#F2452E", "#DDE6F2"], ["#F2452E", "#DDE6F2"]], austria: [["#F2452E", "#DDE6F2"], ["#F2452E", "#DDE6F2"]], australia: [["#FFC93C", "#2FBF71"], ["#2FBF71", "#FFC93C"]], germany: [["#FFC93C", "#F2452E"], ["#F2452E", "#FFC93C"]], sweden: [["#FFC93C", "#3D74D9"], ["#3D74D9", "#FFC93C"]], canada: [["#F2452E", "#DDE6F2"], ["#F2452E", "#DDE6F2"]], finland: [["#DDE6F2", "#3D74D9"], ["#3D74D9", "#DDE6F2"]], france: [["#3D74D9", "#F2452E"], ["#F2452E", "#3D74D9"]], italy: [["#2FBF71", "#F2452E"], ["#F2452E", "#2FBF71"]], korea: [["#F2452E", "#3D74D9"], ["#3D74D9", "#F2452E"]], spain: [["#FFC93C", "#F2452E"], ["#F2452E", "#FFC93C"]], czechia: [["#3D74D9", "#F2452E"], ["#F2452E", "#3D74D9"]], israel: [["#5FB4EE", "#DDE6F2"], ["#5FB4EE", "#DDE6F2"]], lithuania: [["#FFC93C", "#2FBF71"], ["#2FBF71", "#FFC93C"]], newzealand: [["#2FBF71", "#DDE6F2"], ["#2FBF71", "#DDE6F2"]], japan: [["#F2452E", "#DDE6F2"], ["#F2452E", "#DDE6F2"]], portugal: [["#2FBF71", "#F2452E"], ["#F2452E", "#2FBF71"]], poland: [["#F2452E", "#DDE6F2"], ["#F2452E", "#DDE6F2"]], hungary: [["#F2452E", "#2FBF71"], ["#2FBF71", "#F2452E"]], slovakia: [["#3D74D9", "#F2452E"], ["#F2452E", "#3D74D9"]], greece: [["#5FB4EE", "#DDE6F2"], ["#5FB4EE", "#DDE6F2"]], turkiye: [["#F2452E", "#DDE6F2"], ["#F2452E", "#DDE6F2"]], chile: [["#F2452E", "#3D74D9"], ["#8FA6C2", "#8FA6C2"]], mexico: [["#FFC93C", "#2FBF71"], ["#2FBF71", "#FFC93C"]], colombia: [["#FFC93C", "#3D74D9"], ["#3D74D9", "#FFC93C"]]};
  COUNTRIES.forEach(c => { const m = SKILL_MOD[c.key]; if (m) { c.skill.mod = m[0]; c.skill2.mod = m[1]; } });

  // ---- 기획서에 수치가 없어서 개발팀이 넣은 임시 값 [제안 · 기획팀 확인 필요] ----
  const TEMP = {
    HURT_INVULN: 0.7,             // 외계인에 닿은 뒤 다시 맞기까지 (없으면 닿는 순간 HP가 녹아요)
    SPAWN_GAP: [1.3, 1.2, 1.1, 1.0, 0.9, 0.8], // 라운드별 외계인 나오는 간격(초)
    MAX_ALIVE: 7,                 // 한 번에 전장에 있는 외계인 최대 수
    SHOOTER_EVERY: 4,             // 4마리 중 1마리가 사격 외계인 (1라운드는 없음)
    SHOOTER_GAP: 2.0, ENEMY_SHOT_DMG: 6, ENEMY_SHOT_SPEED: 170,
    BOSS_SPEED_MUL: 0.55, BOSS_RING_GAP: 4.5, BOSS_RING_N: 8, BOSS_SHOT_DMG: 8,
    MELEE_RANGE: 62, MELEE_ARC: Math.PI * 2 / 3, SHOT_SPEED: 430,
    ITEM_SPOTS: [[0.3, 0.35], [0.7, 0.65], [0.7, 0.35], [0.3, 0.65], [0.5, 0.3], [0.5, 0.7]],
    // 라운드마다 나오는 화폐 2개 (모든 나라 같음) — 약한 것에서 강한 것으로
    SKILL_ZONE_AHEAD: 120,   // 설치 구역을 놓는 앞 거리 (기획서에 없음)
    // 외계인 점프 (GDD 0-11 확정: 졸개 일부 + 4라운드부터 보스 · 수치는 alien-jump.md [제안])
    JUMP: { n: [0, 0, 2, 3, 4, 5], gap: [0, 0, 6, 5, 5, 4], crouch: 0.5, air: 0.6, r: 70, dmg: 15, lift: 46 },
    BOSS_JUMP: { from: 4, gap: 10, crouch: 0.7, air: 0.8, r: 120, dmg: 25, lift: 90 },
    ITEM_CURS: [['KRW', 'JPY'], ['MXN', 'SEK'], ['PLN', 'NZD'], ['CAD', 'USD'], ['EUR', 'CHF'], ['GBP', 'CNY']],
  };

  // teams/1-기획/balance.md §§1-1, 1-2, 2 · 라운드 규칙은 GDD §§2-6, 2-9.
  const DUEL = {
    arena: { w: 2340, h: 1320 },
    view: { w: 1040, h: 585 },
    structures: {
      hp: 150,
      layout: [['pillar', .5, .435], ['pillar', .5, .565], ['crate', .33, .5], ['crate', .67, .5]],
      // 사용자 2026-12-08 "장애물도 더 늘려줘": 가운데 4개 + 둘레 8개(1대1) · 팀전은 더 (가운데 기준 점대칭 = 양쪽 공평)
      //   시작 자리(왼쪽·오른쪽 끝)와 화폐 자리 6곳(ITEM_SPOTS)은 비워요. 생김새는 나머지 4종이 나올 때까지 돌기둥·나무 상자만 (디자인팀)
      ring: [['pillar', .22, .25], ['pillar', .78, .75], ['pillar', .22, .75], ['pillar', .78, .25],
        ['crate', .4, .18], ['crate', .6, .82], ['crate', .6, .18], ['crate', .4, .82]],
      team: [['pillar', .38, .62], ['pillar', .62, .38]],
      team3: [['pillar', .5, .2], ['pillar', .5, .8]],
    },
    VIEW: { zoom: 1.5, actor: 1.56 /* 1.3 × 1.2 (사용자 2026-12-14 캐릭터 키우기) */, minActorPx: 30, normalZoom: 1.2, maxZoom: 1.8 },   // 화면 줌아웃 (사용자 2026-12-12 "맵 크게" = 한 번에 더 넓게, GDD M-8 [제안]): zoom = 카메라 거리 배수(1이면 예전) · actor = 장수 그림 배수(판정은 그대로) · normalZoom = 평소 카메라 확대 배수
    HP_MUL: 3,   // 체력 배수 (사용자 2026-12-12 "장수 너무 빨리 죽어, 피통 좀 늘려봐" → "일단 지금 장수들 체력 더 올려", balance 1-7): 1위 390 · 30위 270
    BASE: { hp: 100, melee: 30, ranged: 8, skill: 30, speed: 220 },   // 근거리 15 → 30 (사용자 2026-12-08 "근거리공격하기가 너무 어렵네 … 2배")
    POWER: { first: 1.3, second: 1.1, spread: .2 },
    SPEED: { first: 1.03, second: 1.02, spread: .04 },
    dash: { distance: 150, time: .15, cooldown: .3, tapTime: .25, jump: 250, jumpGrace: .15 },   // jump = 대시 점프 거리 (사용자 2026-12-12 "대시하면서 점프하면 더 먼 거리로", 기획 [제안] 250) · jumpGrace = 대시 끝난 뒤에도 이만큼은 대시 점프   // 쿨 0.8 → 0.3초 (사용자 2026-12-09)
    skillUses: 5, invulnUses: 2, wins: 3,
    reaction: .15, aiSkillGap: 5, aiRangedReach: 360,
    aimAssist: { r: 120 },   // PC 스킬 커서 보정 반경 (사용자 2026-12-14 모두 제안대로)
    idleTime: 10, hiddenTime: 5, bannerTime: 2.5, koTime: .85,
    // 근거리 3타 기절 (GDD 3절, 사용자 2026-12-06 확정): 0.62초 안 이어 친 3타째가 맞으면 기절 · 다시 맞으면 처음부터 · 무적 중엔 안 걸림
    comboStun: 1,   // 3타 기절 0.6 → 1초 (사용자 2026-12-13 "기절되는 시간 늘려, 기절되고 스킬 연계" → "1.5초 너무 길지 않아? 1초 정도") · 기절 면역 없음(사용자 "기절 연속으로 가능") — 기절 중 또 맞으면 1초로 다시 시작
    // 짧은 스킬 7개 범위 150 → 220 (사용자 2026-12-09, balance 1-6, EDD2-33): 판정 반지름을 ×220/150
    shortReach: { ids: ['czechia-1', 'hungary-1', 'portugal-1', 'turkiye-1', 'lithuania-2', 'newzealand-2', 'luxembourg-2'], mul: 220 / 150, reach: 220 },
    rangedFromCard: true,   // 원거리 공격은 '원거리' 카드를 고른 뒤부터 그 라운드 동안만 (사용자 2026-12-09 "원거리 공격은 카드에서 나오게 하자 그전까진 못쓰게 막아")
    // 점프 (사용자 2026-12-09, GDD 3-1): PC Space · 폰 조이스틱 두 번 톡톡 · "떠있는거 없어 뛰었으면 바로 떨어져야됨" · 점프 중 공격 가능
    //   낮은 장애물(상자·통)은 넘고 높은 구조물은 못 넘어요. 시간 0.35초는 기획 [제안], 쿨·톡톡 간격은 사용자 확인 중 [제안]
    coins: { first: 5, every: 10, max: 2, warn: 3 },
    hiddenCoins: 3,   // 장애물을 부수면 화폐: 라운드마다 무작위 3개 (GDD 2-13)   // 화폐: 5초에 첫 개, 그 뒤 10초마다 · 바닥에 최대 2개 · 3초 전 예고 (GDD 2-11, 사용자 2026-12-09)
    jump: { time: .35, height: 40, cooldown: 0, tapTime: .35, tapMove: 12, low: ['crate', 'barrel', 'rock'] },
    stallCoin: { quiet: 12, warn: 2, perRound: 2 },   // 교착 화폐: 12초 동안 아무도 안 다치면 2초 예고 뒤 가운데에 (라운드당 2개까지)
    // 고유 스킬 피해 = 스킬 한 번 쓸 때 상대 한 명에게 총합 30 × 순위 배율 (balance.md 1-4, 사용자 2026-12-06 "추천대로")
    //   skillScale: 여러 번 맞히는 스킬을 나눠 주는 비율 — 개발팀 실측(멈춘 상대·거리 150, 2026-12-06)에서 30×배율을 10% 넘은 스킬만
    //   그래도 넘으면 상한(30×배율)에서 멈춰요.
    skillScale: { 'usa-1': .48, 'germany-1': .82, 'italy-2': .38, 'mexico-2': .66, 'australia-1': 1, 'spain-1': .67, 'netherlands-1': 2.8,
      'switzerland-1': 1.3, 'australia-2': 1.37, 'switzerland-2': .63, 'israel-1': .41, 'ireland-1': .9, 'austria-1': .9, 'denmark-2': .77, 'czechia-2': .74,   // 2026-12-13 게임 1 dd3e238d 연출 맞춤 뒤 다시 잼(skilldmg.js, 멈춘 상대·거리 150): 호주1 큰 부메랑 하나 26→31 (전 .83) · 네덜란드1 배 돌진 8→31 (전 .72) · 스위스1 솟는 창 다섯 번 16→31 (전 .67) · 호주2 도는 회오리 23→31 — 상한(30×배율) 그대로
      'chile-2': .78, 'portugal-2': .75,
      'hungary-1': 4 },   // 헝가리1: 8갈래 중 하나만 맞아도 한 번 총 30×배율 (사용자 2026-12-09, balance 1-6) — 상한이 30×배율에서 막아요
  };

  // 전장: room.webp(1280×720)를 기준 화면 높이 390에 맞춘 좌표. 바닥은 벽 안쪽
  const FIELD = { W: 1280 * 390 / 720, H: 390 };
  const DUEL_FIELD = { W: DUEL.arena.w, H: DUEL.arena.h };
  const wallX = Math.round(DUEL_FIELD.W * .07), wallY = Math.round(DUEL_FIELD.H * .07);
  DUEL_FIELD.floor = { x0: wallX, y0: wallY, x1: DUEL_FIELD.W - wallX, y1: DUEL_FIELD.H - wallY };
  // 인원별 싸움터 크기 (GDD M-2, 사용자 2026-12-06): 1대1 1560×880 · 2대2 1950×1100 · 3대3 2340×1320
  // 사용자 2026-12-08 "맵을 더 넓게": 한 번 더 1.5배 → 1대1 2340×1320 (맵 그림 원래 크기) · 2대2 2730×1540 · 3대3 3120×1760
  DUEL.arenas = { 1: [2948, 1663], 2: [3440, 1940], 3: [3931, 2218] };   // 0.9배 (사용자 2026-12-14 "지금 맵을 조금 줄이고 캐릭터를 키우세요", GDD M-2) — 예전 1: [3276, 1848], 2: [3822, 2156], 3: [4368, 2464]
  DUEL.bodyK = 1.2;   // 장수 몸 판정(서기·맞기·밀기 반지름) 1.2배 — 그림(VIEW.actor)과 같이 (치기·쏘기 사거리·줌은 그대로)   // 사용자 2026-12-12 "맵 1.4배 크게하자" (GDD M-2): 상징물·층·장애물은 비율이라 같이 커져요, 장수 크기·줌은 그대로
  // 맵마다 구조물 3종 (디자인 style-guide "구조물 6종을 맵마다 2~3종", 디자인팀 [제안] 재질 맞추기 2026-12-08):
  //   [돌기둥 자리, 나무 상자 자리, 팀전 추가 자리]에 들어갈 종류 — 성채·요새 = pillar·wall·cannon · 항구·부두 = crate·barrel · 풀밭·폐허 = rock·wall
  DUEL.structureKinds = ['pillar', 'crate', 'cannon', 'wall', 'barrel', 'rock'];
  DUEL.mapStructs = {
    usa: ['wall', 'barrel', 'cannon'], netherlands: ['wall', 'barrel', 'crate'], denmark: ['pillar', 'cannon', 'barrel'],
    austria: ['pillar', 'wall', 'cannon'], australia: ['crate', 'barrel', 'rock'], germany: ['pillar', 'rock', 'wall'],
    sweden: ['wall', 'barrel', 'pillar'], canada: ['wall', 'cannon', 'barrel'], finland: ['rock', 'cannon', 'wall'],
    france: ['pillar', 'wall', 'barrel'], italy: ['pillar', 'crate', 'rock'], korea: ['wall', 'crate', 'pillar'],
    spain: ['wall', 'rock', 'barrel'], czechia: ['pillar', 'barrel', 'crate'], israel: ['pillar', 'crate', 'rock'],
    lithuania: ['wall', 'barrel', 'crate'], newzealand: ['crate', 'barrel', 'rock'], japan: ['wall', 'rock', 'crate'],
    portugal: ['rock', 'wall', 'pillar'], poland: ['pillar', 'crate', 'barrel'], hungary: ['wall', 'cannon', 'barrel'],
    slovakia: ['rock', 'wall', 'pillar'], greece: ['pillar', 'rock', 'crate'], turkiye: ['wall', 'cannon', 'rock'],
    chile: ['rock', 'cannon', 'barrel'], mexico: ['wall', 'cannon', 'crate'], colombia: ['wall', 'cannon', 'rock'],
    luxembourg: ['rock', 'wall', 'cannon'], ireland: ['wall', 'rock', 'pillar'], switzerland: ['pillar', 'barrel', 'wall'],
  };
  // 점프로 못 넘는 높은 구조물은 맵마다 2~3개만 (사용자 2026-12-09, GDD M-3 · 디자인 style-guide):
  //   높은 것(돌기둥·돌 성가퀴·대포) 1종을 가운데 양옆 (34%, 50%)·(66%, 50%)에 2개.
  //   나머지는 모두 낮은 것(나무 상자·통·바위) 2종을 번갈아 — 점프로 넘어요. 맵 표의 3종에서 높은 것 1 + 낮은 것 2를 골라요
  const TALL = ['pillar', 'wall', 'cannon'], LOW = ['crate', 'barrel', 'rock'];
  DUEL.mapKinds = mapKey => {
    const list = DUEL.mapStructs[mapKey] || ['pillar', 'crate', 'barrel'];
    const tall = list.find(k => TALL.includes(k)) || 'pillar';
    const low = [...list.filter(k => LOW.includes(k)), ...LOW.filter(k => !list.includes(k))].slice(0, 2);
    return { tall, low };
  };
  // 사용자 2026-12-13 "게임 2 맵에서 장애물 자체를 빼기" (기획 GDD 2-13·4-7·M-3 고침): 30개 맵 모두 장애물(상자·통·바위·대포·돌기둥·성가퀴) 없음.
  //   같이 없어지는 것: 장애물 부수면 화폐 · AI 구조물 뒤 숨기 (화폐는 주기적·교착 화폐로 그대로). 다시 켜려면 false
  DUEL.noStructures = true;
  // 점령 구역 (사용자 2026-12-13 "너무 도망만 다녀서 점령 위치를 만들어서 거기 안에 10초 동안 안 들어가 있으면 안 들어가 있는 사람이 지는 것도", GDD 2-14 [제안]):
  //   맵 정중앙 지름 500 원(r) · 라운드 시작 start초 뒤 켜짐, warn초 전 예고 · 사람마다 밖 시계 out초 — 밖이면 줄고 안에 refill초 있으면 다시 가득
  //   0이면 그 장수가 쓰러져요(1대1 = 그 라운드 패배, 둘 다 = 무승부, 팀전 = 그 장수만) · danger초 남으면 빨강+소리 · AI는 aiGo초 아래면 구역으로
  DUEL.zone = { r: 250, start: 10, warn: 3, out: 10, refill: 1, danger: 5, aiGo: 4 };
  DUEL.zoneShrink = { startFrac: .8, end: 400, time: 40 };   // 줄어드는 원 (맵-기준 6-4 ①): 처음 지름 = 꼭대기 판 짧은 변 × 0.8 → 40초 동안 지름 400 (기획 [제안] 좁으면 450)
  DUEL.structureLayout = (size, mapKey) => {
    if (DUEL.noStructures) return [];
    const S = DUEL.structures, { tall, low } = DUEL.mapKinds(mapKey);
    const spots = [...S.layout, ...S.ring, ...(size >= 2 ? S.team : []), ...(size >= 3 ? S.team3 : [])]
      .map(([, u, v]) => [u, v]).filter(([u, v]) => !(Math.abs(v - .5) < .01 && (Math.abs(u - .33) < .02 || Math.abs(u - .67) < .02)));
    const tallSpots = [[.34, .5], [.66, .5]];   // 개수(1대1 12·2대2 14·3대3 16)를 지키려고 가운데 1개는 안 더해요
    return [...tallSpots.map(([u, v]) => [tall, u, v]), ...spots.map(([u, v], i) => [low[Math.floor(i / 2) % 2], u, v])];   // 점대칭 짝(이웃 둘)은 같은 모양
  };
  // 맵 v3(나라별 유명 장소, 디자인 시안 2026-12-11): 위쪽 상징 건물·아래·양옆 벽 띠 비율 [위, 아래, 왼쪽, 오른쪽] (디자인 g2-maps-v3/bands.json)
  //   (v3은 사용자 결정으로 v4로 바뀜 — 표만 남겨요)
  DUEL.mapBandsV3 = { korea: [0.39, 0.11, 0.06, 0.06], usa: [0.42, 0.12, 0.08, 0.07], japan: [0.39, 0.17, 0.07, 0.07], france: [0.4, 0.1, 0.07, 0.07], italy: [0.44, 0.12, 0.09, 0.08], germany: [0.47, 0.09, 0.04, 0.04], netherlands: [0.38, 0.13, 0.07, 0.07], denmark: [0.3, 0.12, 0.07, 0.07], switzerland: [0.37, 0.11, 0.05, 0.04], austria: [0.36, 0.09, 0.05, 0.05], australia: [0.41, 0.13, 0.06, 0.06], sweden: [0.42, 0.08, 0.04, 0.04], canada: [0.35, 0.1, 0.07, 0.07], finland: [0.28, 0.11, 0.04, 0.04], spain: [0.33, 0.12, 0.06, 0.06], czechia: [0.35, 0.09, 0.07, 0.06], israel: [0.31, 0.09, 0.08, 0.09], lithuania: [0.42, 0.16, 0.08, 0.08], newzealand: [0.32, 0.13, 0.08, 0.08], portugal: [0.35, 0.11, 0.05, 0.05], poland: [0.42, 0.11, 0.07, 0.07], hungary: [0.41, 0.14, 0.07, 0.07], slovakia: [0.3, 0.1, 0.05, 0.06], greece: [0.33, 0.1, 0.07, 0.06], turkiye: [0.32, 0.09, 0.05, 0.05], chile: [0.36, 0.12, 0.08, 0.07], mexico: [0.33, 0.1, 0.05, 0.05], colombia: [0.36, 0.13, 0.07, 0.06], luxembourg: [0.4, 0.11, 0.06, 0.06], ireland: [0.32, 0.09, 0.04, 0.04] };
  // 맵 v4 (사용자 2026-12-12 "맵 안에 집어 넣으면 어때?" → "제안대로"): 테두리는 얇게, 상징물은 맵 가운데 낮고 넓게.
  //   가운데 상징물 [x0, y0, x1, y1](맵 비율)은 몸·탄을 막아요 (입체 맵에서는 높은 단). 디자인 g2-maps-v4/bands.json
  DUEL.mapBandsV4 = { korea: [0.14, 0.08, 0.06, 0.06], usa: [0.07, 0.07, 0.045, 0.045] };
  DUEL.highRange = [1, 1.2, 1.4, 1.6, 1.8];   // 높은 단 위에서 쏘면 사거리 한 층마다 +20%, 최대 +80% (맵-기준 3절)
  //   center = 상징물 전체 · body = 못 올라가는 건물 몸채 · stairs = 계단 자리 · climb = 올라갈 수 있는 단인지 (평면 맵 15곳은 false = 전체를 막아요)
  //   shape = 막는 모양 다각형(있으면 네모 대신, 시계 방향) · cover = 장수보다 앞에 그리는 덮개 그림(맵과 같은 크기)
  DUEL.mapCenterV4 = { korea: { center: [0.18, 0.12, 0.82, 0.88], body: [0.24, 0.19, 0.76, 0.81], stairs: [], climb: true, h1: 0.875, levels: [[0.21, 0.15, 0.79, 0.85, 1.75], [0.24, 0.19, 0.76, 0.81, 2.625], [0.31, 0.28, 0.69, 0.72, 3.5]],   /* 모든 층 가운데 = 맵 정중앙 (사용자 2026-12-12 "궁궐 중앙으로 옮겨", 디자인 bands-v4) */ artLevel: 3, roof: [[0.5, 0.6], [0.9, 1.0]],   /* 층 높이 낮춤 0.35·0.7·1.05·1.4 (디자인 제안 2026-12-12, 꼭대기 장수 커 보임) */
    faces: { 1: ['wd-top', 'wd-wall'], 2: ['wd2-top', 'wd-wall'], 3: ['roof-top', 'wd-wall', 'eave-side', null, 'pillar-side'], 4: ['roof4-top', 'roof-slope', 'eave-side', 'roof'] } }   /* [윗면, 옆면, 처마 띠, 'roof' = 아래가 넓은 경사 지붕, 기둥 그림] (GDD 3-3 E) */   /* 층 상자 윗면·옆면 그림 (디자인 2026-12-12: 세운 근정전 그림 대신) — 그림이 오면 korea-hall 안 써요 */, usa: { artMode: 'deco', rampShiftY: .02 /* 별 받침(shape)을 .02 올려 쓴 만큼 계단·사다리도 */, ramps: [   /* 계단·사다리 (디자인 bands-v4.json usa fd8a81e: box 맵 비율 · side = 받침의 붙은 변) */
      { kind: 'stair', box: [0.47, 0.88, 0.535, 0.95], from: 0, to: 1, side: 's' }, { kind: 'stair', box: [0.47, 0.05, 0.53, 0.12], from: 0, to: 1, side: 'n' }, { kind: 'stair', box: [0.11, 0.40, 0.18, 0.47], from: 0, to: 1, side: 'w' }, { kind: 'stair', box: [0.82, 0.40, 0.89, 0.47], from: 0, to: 1, side: 'e' },
      { kind: 'ladder', box: [0.25, 0.81, 0.29, 0.85], from: 0, to: 2, side: 's', noShift: true }, { kind: 'ladder', box: [0.71, 0.81, 0.75, 0.85], from: 0, to: 2, side: 's', noShift: true }],   /* 사다리: 2층 상자 앞면 양쪽 모서리, 바닥 → 상자 위 (디자인 8e0bf21 — 상자는 안 올렸으니 그대로) */
    faces: { 1: [null, 'base-wall'], 2: ['roof-top', 'body-side'] }, center: [0.18, 0.12, 0.82, 0.88], body: [0.24, 0.19, 0.76, 0.81],   /* 2층 = 대좌 상자(디자인 usa-roof-top·body-side, 공통 크기) 위에 여신상을 세워요 (디자인 2026-12-12) */ stairs: [], climb: true, shape: [[0.288, 0.192], [0.404, 0.226], [0.5, 0.12], [0.595, 0.222], [0.718, 0.192], [0.685, 0.324], [0.82, 0.43], [0.725, 0.536], [0.75, 0.737], [0.627, 0.665], [0.502, 0.88], [0.382, 0.66], [0.258, 0.74], [0.284, 0.541], [0.18, 0.435], [0.317, 0.324]] } };   // 한국 근정전 크게 (사용자 2026-12-12 "너무 작아", 디자인 bands-v4 body)
  //   v4 그림이 들어간 맵(한국·미국, 디자인 src/assets/map/bands-v4.json과 같은 값)은 기본으로 켜요 (사용자 2026-12-12 "직접 플레이할 수 있게 적용해 줘").
  //   표에 없는 맵은 예전 띠 0.07 · 가운데 상징물 없음. 시험용으로 window.__AW_MAPVER__ = 'v3'를 주면 v3 표를 써요
  // 3단 기본 (바닥 · 받침 = 1층 · 가운데 건물 = 2층): 디자인 3D 맵 재료가 아직 없는 나라에 써요 (한국·미국 bands-v4와 같은 크기)
  DUEL.LEVEL_LINES = false;   // 층 가장자리 색 띠 선 (사용자 2026-12-13 "선으로 구분 짓는 게 … 이것도 저것도 아니야", GDD 3-3 E-2 [제안]): 끄고 높이·턱·빛·그림자·접지 어둠으로 구분 — true면 예전 색 띠
  DUEL.LEVEL_H = 2.5;   // 층 높이 배수 — 높이 값이 없는 맵(기본 1층 0.5·2층 1.0 장수 키)에만 곱해요 (사용자 2026-12-13 2.5배 확정, 맵-기준 3절). 한국은 디자인 bands-v4.json 값(0.875·1.75·2.625·3.5)이 이미 2.5배라 그대로 (디자인 39f427d)
  DUEL.artTops = {   // 상징물 그림 속 윗면과 사다리 위치 (맵-기준 6-3)
    usa: { front: 0.24, back: 0.3, x: [0.25, 0.75], block: [[0.36, 0.66]], ladder: [0.27, 0.73], zone: [0.51, 120] },   // zone = [그림 폭 비율 x, 반지름]: 받침 앞 가장자리 가운데에 작게 (디자인 2026-12-13)
    france: { front: 0.4, back: 0.45, x: [0.33, 0.67], block: [], ladder: [0.35, 0.65] },
    italy: { front: 0.62, back: 0.7, x: [0.03, 0.97], block: [], ladder: [0.1, 0.9] },
    canada: { front: 0.545, back: 0.564, x: [0.022, 0.978], block: [[0.075, 0.925]], ladder: [0.048, 0.952] },   // 폭포 양끝 바위만 밟고 가운데 물은 막아요
    mexico: { front: 0.45, back: 0.72, x: [0.05, 0.95], block: [], ladder: [0.1, 0.9] },
    turkiye: { front: 0.66, back: 0.72, x: [0.36, 0.68], block: [], ladder: [0.4, 0.64] },
    israel: { front: 0.2, back: 0.56, x: [0.05, 0.95], block: [], ladder: [0.12, 0.88] },
    ireland: { front: 0.55, back: 0.85, x: [0.03, 0.97], block: [], ladder: [0.08, 0.92] },
    chile: { front: 0.32, back: 0.45, x: [0.05, 0.95], block: [[0.22, 0.8]], ladder: [0.1, 0.9] },
    portugal: { front: 0.33, back: 0.4, x: [0.02, 0.58], block: [], ladder: [0.06, 0.54] },
    finland: { front: 0.55, back: 0.85, x: [0.02, 0.98], block: [[0.62, 0.7]], ladder: [0.06, 0.94] },
    greece: { front: 0.35, back: 0.7, x: [0.05, 0.95], block: [], ladder: [0.1, 0.9] },
    slovakia: { front: 0.45, back: 0.75, x: [0.05, 0.95], block: [], ladder: [0.1, 0.9] },
  };
  // 스킬 맞는 반응 (사용자 2026-12-13 "스킬에 휩쓸려서 땅바닥에 쓰러지든, 회오리에 휘날려 가든 … 어택감"): 키 '<나라>-1'·'<나라>-2' → { kind, dist, height, time, spin }
  //   kind: 'recoil' 젖힘(지금) · 'knockback' 밀려남 · 'down' 쓰러짐(뒤로 날아가 눕고 일어남) · 'launch' 띄움(위로 떴다 떨어져 눕고 일어남) · 'spin' 휩쓸림(빙글빙글 떠서 휘날려 감 → 눕고 일어남)
  // 기획 2026-12-13 EDD2-46 상태 우선 분류와 반응 수치예요.
  DUEL.skillReact = {
    'luxembourg-1': { kind: 'stun' }, 'luxembourg-2': { kind: 'charge' },
    'ireland-1': { kind: 'vortex' }, 'ireland-2': { kind: 'recoil' },
    'switzerland-1': { kind: 'rise' }, 'switzerland-2': { kind: 'volley' },
    'usa-1': { kind: 'charge' }, 'usa-2': { kind: 'slam' },
    'netherlands-1': { kind: 'volley' }, 'netherlands-2': { kind: 'charge', dist: 40 },
    'denmark-1': { kind: 'stun' }, 'denmark-2': { kind: 'wave' },
    'austria-1': { kind: 'stun' }, 'austria-2': { kind: 'rise' },
    'australia-1': { kind: 'volley' }, 'australia-2': { kind: 'drag' },
    'germany-1': { kind: 'wave' }, 'germany-2': { kind: 'stun' },
    'sweden-1': { kind: 'recoil' }, 'sweden-2': { kind: 'bind' },
    'canada-1': { kind: 'slam' }, 'canada-2': { kind: 'drag' },
    'finland-1': { kind: 'recoil' }, 'finland-2': { kind: 'vortex' },
    'france-1': { kind: 'charge', dist: 30 }, 'france-2': { kind: 'charge' },
    'italy-1': { kind: 'charge', dist: 30 }, 'italy-2': { kind: 'charge', dist: 20 },
    'spain-1': { kind: 'recoil' }, 'spain-2': { kind: 'wave' },
    'czechia-1': { kind: 'charge', dist: 40 }, 'czechia-2': { kind: 'wave' },
    'israel-1': { kind: 'slam' }, 'israel-2': { kind: 'recoil' },
    'lithuania-1': { kind: 'stun' }, 'lithuania-2': { kind: 'bind' },
    'newzealand-1': { kind: 'rise' }, 'newzealand-2': { kind: 'bind' },
    'japan-1': { kind: 'charge', dist: 40 }, 'japan-2': { kind: 'slam' },
    'portugal-1': { kind: 'charge', speed: [620, 520] }, 'portugal-2': { kind: 'charge', dist: 20 },
    'poland-1': { kind: 'stun' }, 'poland-2': { kind: 'wave' },
    'hungary-1': { kind: 'charge' }, 'hungary-2': { kind: 'stun' },
    'slovakia-1': { kind: 'rise' }, 'slovakia-2': { kind: 'slam' },
    'greece-1': { kind: 'volley', kneel: true }, 'greece-2': { kind: 'stun' },
    'turkiye-1': { kind: 'wave' }, 'turkiye-2': { kind: 'stun' },
    'chile-1': { kind: 'rise' }, 'chile-2': { kind: 'drag' },
    'mexico-1': { kind: 'stun' }, 'mexico-2': { kind: 'charge' },
    'korea-1': { kind: 'recoil' }, 'korea-2': { kind: 'wave' },
    'colombia-1': { kind: 'stun' }, 'colombia-2': { kind: 'recoil' },
  };
  DUEL.reactDefault = {
    slam: { time: .7, move: 0, up: .18 },
    rise: { time: .75, move: .45, dist: 20, height: 49, up: .13 },
    wave: { time: .6, move: .4, dist: 120, up: .15 },
    vortex: { time: .8, move: .64, dist: 140, height: 35, spin: 2, up: .10 },
    charge: { time: .7, move: .36, dist: 160, height: 21, up: .16 },
    volley: { time: .08, dist: 10 },
    recoil: { time: .12 },
    bind: { time: .25, lock: false },
    drag: { time: .3 },
    stun: { time: .25 },
  };
  DUEL.reactRule = { maxLock: .8, getUpInv: .4, hitstop: .04, strongHitstop: .06, kneelTime: .2 };
  DUEL.floor4 = {   // 맨 위 3층을 더하는 맵 (디자인 teams/2-디자인/map-top/floor4.json, 사용자 2026-12-13 "층 수 안대로 해" EDD2-43): 2층 가운데 약 40% · 높이 장수 키 3.75 · 그림 <나라>-top3·side3 · 2→3 사다리는 앞면 좌우 자동
    japan: [0.3, 0.31, 0.7, 0.69], hungary: [0.3, 0.31, 0.7, 0.69], czechia: [0.3, 0.31, 0.7, 0.69], lithuania: [0.3, 0.31, 0.7, 0.69] };   // 2026-12-14 맵-기준 6-4 ② 넓은 꼭대기(디자인 floor4.json level3): x .30~.70 · y .31~.69 — 예전 2층 가운데 약 40%
  DUEL.keepArt13 = { usa: [0.3, 0.31, 0.7, 0.69], france: [0.3, 0.31, 0.7, 0.69], italy: [0.3, 0.31, 0.7, 0.69], canada: [0.3, 0.31, 0.7, 0.69], mexico: [0.3, 0.31, 0.7, 0.69], turkiye: [0.3, 0.31, 0.7, 0.69], israel: [0.3, 0.31, 0.7, 0.69], ireland: [0.3, 0.31, 0.7, 0.69], chile: [0.3, 0.31, 0.7, 0.69], portugal: [0.3, 0.31, 0.7, 0.69], finland: [0.3, 0.31, 0.7, 0.69], greece: [0.3, 0.31, 0.7, 0.69], slovakia: [0.3, 0.31, 0.7, 0.69] };   // 세운 그림 13곳 (맵-기준 6-4 ②·②-1, 디자인 floor4.json keepArt13): 그림 위로 안 올라가고 넓은 3층 판에서 싸워요 · 그림은 판 정가운데 맨 위 장식만
  DUEL.keepArt13Ladders = [[0.32, 0.69, 0.345, 0.73], [0.655, 0.69, 0.68, 0.73]];   // 3층 앞면 좌우 사다리 2→3 (디자인 floor4.json, 13곳 같음 — 계단·사다리를 따로 적은 맵에 더해요)
  DUEL.artCenterX = {"chile": 0.51, "portugal": 0.78, "canada": 0.62};   // 그림 속 몸통 가운데(그림 폭 비율) — 판 정가운데에 맞춰요 (칠레 봉우리·포르투갈 탑·캐나다 폭포, 디자인 1차 눈대중)
  DUEL.map3Default = { center: [0.18, 0.12, 0.82, 0.88], body: [0.24, 0.19, 0.76, 0.81], stairs: [], climb: true, faces: { 2: ['roof-top', 'body-side'] } };   /* 2층 = 밟는 상자 (사용자 2026-12-12 "한국처럼 바꾸기"): 윗면 <나라>-roof-top · 옆면 <나라>-body-side — 그림이 오면 상징물 정면 그림 대신 */   // 가운데 건물 크게 (사용자 2026-12-12 "29곳 가운데 건물도 같은 비율로", 디자인 bands-v4)
  DUEL.mapVer = () => { try { if (/[?&]flat=1/.test(location.search)) return null; return window.__AW_MAPVER__ || 'v4'; } catch { return 'v4'; } };   // ?flat=1: 평평한 맵 (시험용 — 3단 없음)
  function setDuelArena(size, mapKey) {
    const [w, h] = DUEL.arenas[size] || DUEL.arenas[1];
    const ver = DUEL.mapVer(), b = (ver === 'v4' ? DUEL.mapBandsV4[mapKey] : ver === 'v3' ? DUEL.mapBandsV3[mapKey] : null) || [.07, .07, .07, .07];
    const m = ver === 'v4' ? DUEL.mapCenterV4[mapKey] || DUEL.map3Default : null, c = m?.center;   // 모든 맵 3단 (사용자 2026-12-12 "게임 맵은 항상 3단으로") — 맵 재료가 없는 나라는 기본 크기
    Object.assign(DUEL_FIELD, { W: w, H: h });
    Object.assign(DUEL_FIELD.floor, { x0: Math.round(w * b[2]), y0: Math.round(h * b[0]), x1: w - Math.round(w * b[3]), y1: h - Math.round(h * b[1]) });
    const box = r => ({ x0: w * r[0], y0: h * r[1], x1: w * r[2], y1: h * r[3] });
    // 사용자 2026-12-12 "구조물 전체에 올라갈 수 있어야": 모든 상징물은 어느 가장자리로든 걸어 올라가요 (건물 몸채만 못 들어가요)
    //   사용자 2026-12-12 "지붕에 올라가게 해주세요" → 건물 몸채(근정전·여신상 대좌) = 2층: 단 위에서 한 번 더 점프하면 올라가요
    //   층 (사용자 2026-12-12 "한국은 층이 5개"): up = 2층부터 [맵 비율 네모 + hh(장수 키 배수 높이)] · 1층(받침) 높이 = 장수 키 0.5 · 없으면 2층 = 건물 몸채(장수 키 1.0)
    const up = m?.levels ? m.levels.map(r => ({ ...box(r), hh: r[4] })) : m?.body ? [{ ...box(m.body), hh: 1, hhDef: true }] : [];   // hhDef = 기본 높이 (LEVEL_H를 곱해요)
    const k13 = DUEL.mapVer() === 'v4' ? DUEL.keepArt13[mapKey] : null, f4 = !m?.levels && m?.body && (DUEL.floor4[mapKey] || k13); if (f4) up.push({ ...box(f4), hh: 3.75 });   // 맨 위 3층 (값은 이미 LEVEL_H 2.5배 단위: 1층 1.25 · 2층 2.5 · 3층 3.75)
    DUEL.landmark = c ? { ...box(c), mapKey, ramps: m.ramps ? [...m.ramps.map(q => ({ ...box([q.box[0], q.box[1] - (q.noShift ? 0 : m.rampShiftY || 0), q.box[2], q.box[3] - (q.noShift ? 0 : m.rampShiftY || 0)]), kind: q.kind, from: q.from, to: q.to, side: q.side })), ...(k13 ? DUEL.keepArt13Ladders.map(r => ({ ...box(r), kind: 'ladder', from: 2, to: 3, side: 's' })) : [])] : null, climb: true, body: up[0] || null, up, h1: m.h1 ?? .5, h1Def: m.h1 == null, faces: f4 ? { ...(m.faces || {}), 3: ['top3', 'side3'] } : m.faces || null, keepArt: !!(k13 || DUEL.artTops[mapKey]), artTop: k13 ? null : DUEL.artTops[mapKey] || null, artMode: k13 ? 'deco' : m.artMode || 'deco', artLevel: k13 ? 3 : m.artLevel || 2, artCenter: k13 ? (DUEL.artCenterX[mapKey] ?? .5) : null, roof: m.roof || null, stairs: m.stairs.map(box),
      shape: m.shape ? m.shape.map(([u, v]) => ({ x: w * u, y: h * v })) : null, cover: m.cover || null } : null;   // 가운데 상징물 (전장 좌표)
  }
  // 예전 맵(띠 0.07) 기준 비율 자리 → 지금 바닥 안 같은 비율 자리 (장애물·화폐 자리 6곳이 남은 바닥 안에 점대칭 그대로)
  DUEL.place = (u, v, pad = 60) => {
    const f = DUEL_FIELD.floor, p = { x: f.x0 + (u - .07) / .86 * (f.x1 - f.x0), y: f.y0 + (v - .07) / .86 * (f.y1 - f.y0) }, L = DUEL.landmark;
    if (L && !L.climb && p.x > L.x0 - pad && p.x < L.x1 + pad && p.y > L.y0 - pad && p.y < L.y1 + pad) {   // (올라갈 수 있는 단이면 단 위에 그대로 둬요) 못 올라가는 상징물과 겹치면 가장 가까운 바깥으로 (위·아래·양옆 중 남는 바닥이 있는 쪽)
      const opts = [[p.x, L.y0 - pad, f.y0 + 40 <= L.y0 - pad], [p.x, L.y1 + pad, L.y1 + pad <= f.y1 - 20], [L.x0 - pad, p.y, f.x0 + 30 <= L.x0 - pad], [L.x1 + pad, p.y, L.x1 + pad <= f.x1 - 30]]
        .filter(o => o[2]).sort((a, b) => Math.hypot(a[0] - p.x, a[1] - p.y) - Math.hypot(b[0] - p.x, b[1] - p.y));
      if (opts.length) { p.x = opts[0][0]; p.y = opts[0][1]; }
    }
    return p;
  };

  // 명목 GDP 2026 (십억 달러). 원본 번호와 스킬 연결을 유지한 채 순위만 다시 부여해요.
  const RANK_2026 = [['usa', 32642.4], ['germany', 5471.3], ['japan', 4342.0], ['france', 3554.2], ['italy', 2701.7], ['canada', 2490.3],
    ['korea', 2245.8], ['mexico', 2176.2], ['australia', 2110.7], ['spain', 2085.3], ['turkiye', 1818.0], ['netherlands', 1423.9],
    ['switzerland', 1135.7], ['poland', 1133.1], ['israel', 747.0], ['sweden', 745.1], ['ireland', 710.0], ['austria', 616.9],
    ['colombia', 572.7], ['denmark', 499.4], ['czechia', 428.0], ['chile', 402.2], ['portugal', 375.2], ['finland', 338.6],
    ['greece', 304.6], ['newzealand', 273.4], ['hungary', 265.9], ['slovakia', 167.1], ['luxembourg', 108.3], ['lithuania', 104.7]];
  const countryByKey = new Map(COUNTRIES.map(c => [c.key, c]));
  const moneyByRank = COUNTRIES.map(c => c.money);
  COUNTRIES.splice(0, COUNTRIES.length, ...RANK_2026.map(([key, gdp], i) =>
    Object.assign(countryByKey.get(key), { gdp, rank: i + 1, money: moneyByRank[i] })));
  if (Array.isArray(window.__AW_ONLY__)) {
    const selected = COUNTRIES.filter(c => window.__AW_ONLY__.includes(c.key));
    COUNTRIES.splice(0, COUNTRIES.length, ...selected);   // 원래 순위와 스킬을 연결한 뒤 미리보기 나라만 남겨요
  }

  // 화면 품질 (사용자 2026-12-06 "장수 확대는 빼고 버튼 줄이기·스킬 정리만 가져가기")
  //   조작 버튼 85%·진하기 .7 = 기본 (조절 ?ui=1&uia=1)
  //   스킬 정리(본 그림 + 맞는 그림 + 마지막 터짐) = 기본, 30개국 모두. 비교용 ?fx=full 이면 예전처럼 다 그려요
  //   ?cam=near  시험판으로만 남김: 카메라 당기기(zoom 1.35) + 장수·외계인 크기(actor 1.35)
  const TRIAL = (() => {
    const q = (() => { try { return location.search; } catch { return ''; } })(), num = (k, d) => { const m = new RegExp('[?&]' + k + '=([\\d.]+)').exec(q); return m ? +m[1] : d; };
    const near = /[?&]cam=near/.test(q);
    return { near, zoom: near ? num('zoom', 1.35) : 1, actor: near ? num('actor', 1.35) : 1, ui: num('ui', .85), uiAlpha: num('uia', .7), fxLite: !/[?&]fx=full/.test(q),
      aimHold: /[?&]aimhold=1/.test(q) };
  })();
  window.DATA = { TRIAL, COUNTRIES, SKILLS, SKILLS2, SKILL_MOD, SKILL_COL, CURRENCY_ORDER, CURRENCY_MUL, CURRENCY_SYM, BAL, TEMP, FIELD, DUEL_FIELD, DUEL, setDuelArena };
})();
