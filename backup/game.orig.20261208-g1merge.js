// 장수 대전 — 게임 본체
// 대전 규칙: teams/1-기획/GDD.md · balance.md
// 광고·SDK는 window.Platform 만 불러요.
(() => {
  const { COUNTRIES, CURRENCY_ORDER, CURRENCY_MUL, BAL, TEMP, FIELD: ROOM, DUEL_FIELD: FIELD, SKILL_COL, DUEL } = window.DATA;
  const UI = window.UI, I18N = window.I18N, AUDIO = window.AUDIO, COL = UI.COL;
  // Convert duel coordinates at the rendering boundary so the original room keeps its wall geometry.
  const roomRenderer = window.R3D;
  const roomScale = DUEL.view.h / ROOM.H;
  const viewH = DUEL.view.h;
  const roomPoint = { x: 0, y: 0 };
  const inRoom = value => value / roomScale;
  function clipRoom(context, clip) {
    const transform = context.getTransform();
    context.scale(roomScale, roomScale);
    clip(context);
    context.setTransform(transform);
  }
  const R3D = Object.assign(Object.create(roomRenderer), {
    proj(x, y, height = 0) {
      const p = roomRenderer.proj(inRoom(x), inRoom(y), inRoom(height));
      return { x: p.x * roomScale, y: p.y * roomScale, s: p.s };
    },
    unproj(x, y, height = 0, point = {}) {
      const p = roomRenderer.unproj(inRoom(x), inRoom(y), inRoom(height), roomPoint);
      if (!p) return null;
      point.x = p.x * roomScale;
      point.y = p.y * roomScale;
      return point;
    },
    sprite(tex, x, y, height, motion = {}, options = {}) {
      roomRenderer.sprite(tex, inRoom(x), inRoom(y), inRoom(height),
        { ...motion, ox: inRoom(motion.ox || 0), oy: inRoom(motion.oy || 0) },
        { ...options, below: inRoom(options.below || 0), lift: inRoom(options.lift || 0) });
    },
    decal(tex, x, y, width, depth, options = {}) {
      roomRenderer.decal(tex, inRoom(x), inRoom(y), inRoom(width), inRoom(depth),
        { ...options, lift: inRoom(options.lift || 0) });
    },
    blob(x, y, radius, alpha, effect) {
      roomRenderer.blob(inRoom(x), inRoom(y), inRoom(radius), alpha, effect);
    },
    impactLight(x, y, intensity) {
      roomRenderer.impactLight(inRoom(x), inRoom(y), intensity);
    },
    clipArena(context) { clipRoom(context, roomRenderer.clipArena); },
    clipEffectTop(context) { clipRoom(context, roomRenderer.clipEffectTop); }
  });
  const SIM_STEP = 1 / 60;
  const ELEM_COAT = {
    skills: {
      'chile-2': 'wind', 'hungary-2': 'earth', 'poland-2': 'fire', 'chile-1': 'wind',
      'slovakia-1': 'earth', 'newzealand-2': 'nature', 'newzealand-1': 'nature',
      'sweden-2': 'gold', 'japan-2': 'wind', 'denmark-2': 'earth', 'japan-1': 'water',
      'lithuania-1': 'lightning', 'denmark-1': 'earth', 'greece-1': 'gold', 'czechia-1': 'earth',
      'portugal-2': 'wind', 'usa-1': 'fire', 'switzerland-1': 'ice', 'austria-2': 'earth',
    },
    colors: {
      fire: '#ff8a2a', water: '#3aa8ff', lightning: '#ffe45a', wind: '#d6f3ff',
      ice: '#a8ecff', earth: '#e0a050', gold: '#ffcc44', nature: '#2fc58a',
    },
    glow: [[13, .8], [5, .9]], chileGlow: [[20, 1], [5, 1]], additiveAlpha: .45,
    sizeStep: 8, cacheLimit: 128, limit: 400, spots: 3, ellipse: .42,
    rate: 60, chileRate: 90, life: [.5, 1], hitCooldown: .3,
    burst: { life: .5, size: 170, scale: [.7, 1.2], alpha: .9, radius: [20, 130],
      line: [6, 1], count: 22, speed: [80, 220], frameTime: .06 },
    particles: {
      fire: { vx: [-10, 10], vy: [-100, -50] },
      water: { vx: [-30, 30], vy: [-120, -60], gravity: 320 },
      lightning: { vx: [0, 0], vy: [0, 0], life: [.1, .2] },
      wind: { vx: [90, 170], vy: [-10, 10] },
      ice: { vx: [-10, 10], vy: [10, 30] },
      earth: { vx: [-35, 35], vy: [-160, -90], gravity: 420 },
      gold: { vx: [0, 0], vy: [-45, -20] },
      nature: { vx: [30, 60], vy: [-15, 15] },
    },
  };
  const ACTOR_SCALE = 0.8;   // 장수·일반 외계인 크기를 조정하려면 이 값을 바꾸세요.
  const SKILL_SIZE = { 'chile-1': .75, 'chile-2': .75 };   // 스킬 그림·판정 크기 비율 — 사용자가 조정
  const actorScale = a => a.type === 'boss' ? 1 : ACTOR_SCALE;
  const skillSizeRatio = id => SKILL_SIZE[id] ?? 1;
  const TURKIYE1 = { TICK_MUL: .25, BLADE_MUL: .33, SPREAD: 15, WIDTH: 40, RANGE: 300 };
  const QUAKE = { radius: 40, life: .8 };
  const CZECH_RIDE_TICK = .15;   // 체코1 수레 원진 한 번 피해 배율
  const PORTUGAL1_WIND = [.15, .15, .3];   // 포르투갈1 바람 3번 배율 (합 ×0.6 그대로, 마지막만 세게 — 기획 GDD 0-21 ebc5913)
  const STATUS = {
    BOSS_MUL: .5, IMMUNE: .5, MARK_POWER: .1,
    FLINCH_TIME: .2, STAGGER_TIME: .3, SLOW_TIME: 1, MARK_TIME: 2,
    ART_MIN: .3,
    DOT_TICK: .5, KNOCK_DRAG: 18, LIFT_HEIGHT: 34,
    COLOR: { stun: '#ffe372', slow: '#a4e9ff', root: '#6ed998', knock: '#ffad70', lift: '#c3b0ff',
      flinch: '#ffd5a0', stagger: '#efbb78', mark: '#ffd060', pull: '#b5a2ed', radial: '#ffad70',
      fear: '#f0a2ef', dot: '#89dc66', weaken: '#ff9a98', seal: '#8dc5ff', gather: '#9de799', wall: '#ffc384' },
  };
  const STATUS_KINDS = Object.keys(STATUS.COLOR);
  // 기획 after-effect 889b3c7
  const AFTER_EFFECT = {
    'luxembourg-1': { kind: 'stun', time: .4 },
    'luxembourg-2': { legacy: true, kind: 'fear', time: 1, power: 120, bossStun: .3 },
    'ireland-1': { kind: 'flinch', time: STATUS.FLINCH_TIME },
    'ireland-2': { kind: 'mark', time: STATUS.MARK_TIME, power: STATUS.MARK_POWER },
    'switzerland-1': { kind: 'slow', time: STATUS.SLOW_TIME, power: .3 },
    'switzerland-2': { kind: 'slow', time: STATUS.SLOW_TIME, power: .15 },
    'usa-1': { kind: 'mark', time: STATUS.MARK_TIME, power: STATUS.MARK_POWER, damageMul: .95 },
    'usa-2': { kind: 'stagger', time: STATUS.STAGGER_TIME },
    'netherlands-1': { kind: 'slow', time: STATUS.SLOW_TIME, power: .2 },
    'netherlands-2': { kind: 'knock', time: 0, power: 40 },
    'denmark-1': { kind: 'stun', time: .3 },
    'denmark-2': { kind: 'stagger', time: STATUS.STAGGER_TIME },
    'austria-1': { kind: 'stun', time: .3, parts: 'dash' },
    'austria-2': { kind: 'flinch', time: STATUS.FLINCH_TIME },
    'australia-1': { kind: 'slow', time: STATUS.SLOW_TIME, power: .2 },
    'australia-2': { kind: 'lift', time: .3, power: STATUS.LIFT_HEIGHT, bossStop: true, damageMul: .9 },
    'germany-1': { legacy: true, kind: 'radial', time: .3, power: 640 },
    'germany-2': { kind: 'stun', time: .3, parts: 'smash' },
    'sweden-1': { kind: 'slow', time: STATUS.SLOW_TIME, power: .3 },
    'sweden-2': { kind: 'root', time: .5 },
    'canada-1': { kind: 'slow', time: STATUS.SLOW_TIME, power: .15 },
    'canada-2': { legacy: true, kind: 'gather', time: .1, power: 140 },
    'finland-1': { legacy: true, kind: 'seal', time: 1, power: 0, bossStun: .3 },
    'finland-2': { legacy: true, kind: 'slow', time: BAL.SKILL.ZONE_TIME, power: .5, bossPower: .2, zone: true },
    'france-1': { kind: 'knock', time: 0, power: 30 },
    'france-2': { legacy: true, kind: 'wall', time: .2, power: 200 },
    'italy-1': { kind: 'knock', time: 0, power: 30, inward: true },
    'italy-2': { kind: 'knock', time: 0, power: 20 },
    'spain-1': { kind: 'dot', time: 2, divisor: 20, bossTime: 2, parts: 'first' },
    'spain-2': { kind: 'flinch', time: STATUS.FLINCH_TIME },
    'czechia-1': { kind: 'knock', time: 0, power: 40 },
    'czechia-2': { kind: 'stagger', time: STATUS.STAGGER_TIME },
    'israel-1': { kind: 'stagger', time: STATUS.STAGGER_TIME },
    'israel-2': { kind: 'slow', time: STATUS.SLOW_TIME, power: .3 },
    'lithuania-1': { kind: 'stun', time: .3 },
    'lithuania-2': { legacy: true, kind: 'root', time: 0, displayOnly: true },
    'newzealand-2': { kind: 'root', time: .4, parts: 'seed' },
    'japan-1': { kind: 'knock', time: 0, power: 40 },
    'japan-2': { kind: 'flinch', time: STATUS.FLINCH_TIME },
    'portugal-1': { legacy: true, kind: 'knock', time: .3, power: 620, powerY: 520 },
    'portugal-2': { kind: 'knock', time: 0, power: 20 },
    'poland-1': { kind: 'stun', time: .3 },
    'poland-2': { kind: 'dot', time: 2, divisor: 24, bossTime: 2 },
    'hungary-1': { kind: 'flinch', time: STATUS.FLINCH_TIME },
    'hungary-2': { kind: 'stun', time: .4 },
    'slovakia-1': { kind: 'lift', time: .3, power: STATUS.LIFT_HEIGHT, bossStop: true },
    'slovakia-2': { kind: 'stagger', time: STATUS.STAGGER_TIME },
    'greece-1': { legacy: true, kind: 'weaken', time: 3, power: .3, bossTime: 3 },
    'greece-2': { kind: 'stun', time: .3, parts: 'spear' },
    'turkiye-1': { kind: 'flinch', time: STATUS.FLINCH_TIME },
    'turkiye-2': { kind: 'stun', time: .3 },
    'chile-1': { legacy: true, kind: 'lift', time: 1, power: STATUS.LIFT_HEIGHT, bossStun: .3 },
    'chile-2': { kind: 'pull', time: 0, power: 30, zone: true, bossPower: 15 },
    'mexico-1': { kind: 'stun', time: .4 },
    'mexico-2': { kind: 'flinch', time: STATUS.FLINCH_TIME },
    'colombia-1': { legacy: true, kind: 'stun', time: 1.2, power: 0, bossStun: .3 },
    'korea-1': { kind: 'slow', time: 1, power: .25 },   // 기획 a8b17d4 (사용자 "추천대로"): 거북선 끝 연기 부채꼴 안 25%·1초, 보스 0.5초
    'colombia-2': { kind: 'mark', time: STATUS.MARK_TIME, power: STATUS.MARK_POWER },
  };
  const CLEAN = {
    hitTime: .25, frontAlpha: .3, actAlpha: .5, groundAlpha: .75,
    layers: 3, linger: 2, fadeTime: .15,
    priority: { hit: 7, body: 6, act: 5, after: 4, debris: 3, auraBack: 2, auraFront: 1 },
    hitOrder: 100000, whiteOrder: 100001,
  };
  const t_ = (k, v) => I18N.t(k, v);
  const cv = document.getElementById('game');
  const fullscreenControls = document.getElementById('fullscreen-controls');
  let ctx = cv.getContext('2d');
  UI.x = ctx;
  // 다른 캔버스에 그리기 (3D 판에 쓸 장수 그림 등) — 기존 그리기 함수를 그대로 써요
  function paintTo(c2, fn) { const o = ctx; ctx = c2; UI.x = c2; try { fn(); } finally { ctx = o; UI.x = o; } }

  // ---------- 저장 (막혀 있어도 안 터지게) ----------
  const store = {
    get(k, d) { try { const v = JSON.parse(localStorage.getItem('aw.' + k)); return v ?? d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem('aw.' + k, JSON.stringify(v)); } catch {} },
  };
  const reduceMotion = (() => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } })();
  const settings = Object.assign({ sound: true, shake: !reduceMotion, flash: !reduceMotion }, store.get('settings', {}));
  const saveSettings = () => store.set('settings', settings);
  function showWebGLNotice() {
    UI.hits = [];
    I18N.set(store.get('langPick', null) || 'en');
    const retry = document.createElement('button');
    retry.type = 'button';
    retry.lang = I18N.lang;
    retry.textContent = t_('ui.nowebgl.retry');
    retry.style.cssText = 'position:fixed;z-index:2;left:50%;transform:translateX(-50%);min-height:44px;padding:0 20px;border:1px solid #D9AE4F;border-radius:8px;background:#252018;color:#F2E3C6;font:700 16px system-ui;cursor:pointer';
    retry.addEventListener('click', () => window.location.reload());
    document.body.appendChild(retry);
    const drawNotice = () => {
      const w = window.innerWidth, h = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.direction = I18N.lang === 'he' ? 'rtl' : 'ltr';
      ctx.fillStyle = '#0F1116'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#F2E3C6'; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      const maxWidth = Math.min(580, w - 32), lines = [];
      for (const key of ['title', 'why', 'fix1', 'fix2']) {
        const size = key === 'title' ? 23 : 16;
        const font = `${key === 'title' ? 800 : 500} ${size}px system-ui, sans-serif`;
        ctx.font = font;
        let line = '';
        const addLine = value => lines.push({ value, font, height: size + 5 });
        for (const word of t_('ui.nowebgl.' + key).split(/\s+/)) {
          const next = line ? line + ' ' + word : word;
          if (line && ctx.measureText(next).width > maxWidth) { addLine(line); line = ''; }
          if (line) line = next;
          else for (const char of word) {
            if (line && ctx.measureText(line + char).width > maxWidth) { addLine(line); line = ''; }
            line += char;
          }
        }
        addLine(line);
        lines[lines.length - 1].height += 8;
      }
      const height = lines.reduce((sum, line) => sum + line.height, 0);
      const scale = Math.min(1, Math.max(1, h - 60) / height);
      const y = Math.max(4, (h - height * scale - 52) / 2);
      ctx.translate(w / 2, y); ctx.scale(scale, scale);
      let offset = 0;
      for (const line of lines) {
        ctx.font = line.font; ctx.fillText(line.value, 0, offset); offset += line.height;
      }
      retry.style.top = (y + height * scale + 8) + 'px';
    };
    window.addEventListener('resize', drawNotice);
    drawNotice();
  }

  function initWebGL() {
    try { return window.R3D?.init?.(cv); }
    catch (err) { console.warn('[3D] WebGL 초기화 실패', err); return false; }
  }

  if (!initWebGL()) {
    showWebGLNotice();
    return;
  }
  AUDIO.enabled = settings.sound;
  let lastCountry = store.get('lastCountry', null);
  if (Number.isInteger(lastCountry)) lastCountry = COUNTRIES.find(c => c.no === lastCountry + 1)?.key;
  // 언어 (GDD 0-6, 2026-11-26 사용자 "첫화면과 메뉴만 영어"): 나라 고르기 전 화면 = 영어 · 나라 고른 뒤 게임 안 = 그 나라 언어 · 설정 Language로 고르면 그 언어가 모든 화면에 우선
  let langPick = store.get('langPick', null);   // 플레이어가 고른 언어 (예전 'lang' 저장값은 자동으로 들어간 것도 섞여 있어서 안 써요)
  const IN_GAME = { loading: 1, play: 1, result: 1, ad: 1 };
  function wantLang() {
    if (langPick) return langPick;
    const c = G.country;
    if (!c || !IN_GAME[G.scene]) return 'en';
    return c.lang;
  }
  const syncLang = () => { const l = wantLang(); if (I18N.lang !== l) I18N.set(l); };
  I18N.set('en');

  // ---------- 화면 크기 ----------
  let W = 0, H = 0, DPR = 1, U = 1, VW = 844, VH = 390;
  const fieldBox = { x: 0, y: 0, w: DUEL.view.w, s: 1 };
  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    U = Math.min(W / 844, H / 390); VW = W / U; VH = H / U; UI.VW = VW; UI.VH = VH;
    fieldBox.w = Math.min(FIELD.W, Math.max(DUEL.view.w, viewH * W / H));
    fieldBox.s = Math.min(VW / fieldBox.w, VH / viewH);
    fieldBox.x = (VW - fieldBox.w * fieldBox.s) / 2;
    fieldBox.y = (VH - viewH * fieldBox.s) / 2;
    roomRenderer.setViewWidth(inRoom(fieldBox.w));
    UI.hits = [];
    R3D.resize(W, H, DPR);
    fullscreenControls.style.setProperty('--pause-radius', (22 * U) + 'px');
    fullscreenControls.style.setProperty('--pause-safe-offset', (48 * U) + 'px');
  }
  window.addEventListener('resize', resize); resize();
  const coarse = (() => { try { return matchMedia('(pointer: coarse)').matches; } catch { return false; } })();
  const portrait = () => (G.touchUI || coarse) && H > W;   // 세로 폰이면 회전 안내 + 모든 진행 멈춤

  // ---------- 상태 ----------
  // scene: loading · title · mode · select · map · play · result · ad
  const G = window.G = {
    t: 0, combatT: 0, scene: 'loading', paused: false, itemPick: null, sel: 0, selScroll: 0, country: null, run: null, hero: null,
    fighters: [], structures: [], aliens: [], shots: [], eshots: [], items: [], fx: [], zones: [], marks: [], timers: [], ents: [], parts: [], msgs: [], shake: 0, hurtFlash: 0,
    touchUI: (() => { try { return matchMedia('(pointer: coarse)').matches; } catch { return false; } })(), load: 0, titleHeroes: [], result: null, panel: null, ending: null,   // touchUI: 터치 기기면 첫 터치 전부터 터치 버튼, PC 안내 숨김 (QA F3)
  };
  const fxRand = () => Math.random();   // 화면 효과 전용 — 승패에 영향 없음
  const fxRnd = a => a[Math.floor(fxRand() * a.length)];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const dist2 = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
  // 같은 맵 규칙: 라운드마다 같은 순서가 나오게 고정 시드
  const seeded = s => () => { s |= 0; s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

  function duelStats({ rank }) {
    const { BASE, POWER, SPEED } = DUEL;
    const F = rank === 1 ? POWER.first : POWER.second - (rank - 2) * (POWER.spread / 28);
    const S = rank === 1 ? SPEED.first : SPEED.second - (rank - 2) * (SPEED.spread / 28);
    return { hp: BASE.hp * F, melee: BASE.melee * F, ranged: BASE.ranged * F,
      speed: BASE.speed * S, F, S, Fhp: F };
  }

  // ---------- 에셋 ----------
  // 첫 로딩은 가볍게 (사용자 결정): 시작·나라 고르기·전투 공통 그림만 먼저, 고른 나라의 8방향 몸·무기는 나라를 고른 뒤
  const USA_BELL = 'skill/seq/usa-2-motion';
  const USA_BEAM = 'skill/seq/usa-2-beam';   // 미국2 빛줄기 그림 (디자인 r36, EDDIE-23) — 6칸, 검은 배경 = 더하기
  function loadList(list, onProgress) {
    const available = window.ASSET_PATHS;
    const extension = n => n.startsWith('flag/') ? '.svg' : '.webp';
    if (available) list = list.filter(n => available.has(n + extension(n)));
    else {
      // 직접 연 src/index.html에는 배포 파일 목록이 없어요.
      list = list.filter(n => !OPTIONAL_SKILL_ART.has(n));
    }
    let done = 0;
    return new Promise(res => {
      if (!list.length) return res();
      list.forEach(n => {
        if (UI.img[n] && UI.img[n].complete) { if (++done === list.length) res(); return; }
        const im = new Image();
        const fin = () => { done++; onProgress && onProgress(done / list.length); if (done === list.length) res(); };
        im.onload = fin; im.onerror = fin;
        im.src = 'assets/' + n + extension(n);
        UI.img[n] = im;
      });
    });
  }
  const BULLET_IMG = { usa: 'fx/bullet-usa', finland: 'fx/bullet-fin' };   // 가로 4칸(128): ① 총구 섬광 ② 탄 A ③ 탄 B ④ 맞을 때 튀김 · 가산 합성
  const bulletImg = key => { const n = BULLET_IMG[key], im = n && UI.img[n]; return im && im.naturalWidth ? n : null; };
  const SKILL_AURAS = {
    korea: ['water', 'fire'],
    luxembourg: ['gold', 'gold'],
    ireland: ['fire', 'water'],
    switzerland: ['ice', 'lightning'],
    usa: ['fire', 'lightning'],
    netherlands: ['water', 'water'],
    denmark: ['earth', 'earth'],
    austria: ['lightning', 'earth'],
    australia: ['earth', 'wind'],
    germany: ['lightning', 'lightning'],
    sweden: ['ice', 'gold'],
    canada: ['nature', 'nature'],
    finland: ['ice', 'ice'],
    france: ['gold', 'fire'],
    italy: ['gold', 'gold'],
    spain: ['fire', 'wind'],
    czechia: ['earth', 'lightning'],
    israel: ['wind', 'earth'],
    lithuania: ['lightning', 'lightning'],
    newzealand: ['nature', 'nature'],
    japan: ['water', 'wind'],
    portugal: ['water', 'wind'],
    poland: ['wind', 'fire'],
    hungary: ['wind', 'earth'],
    slovakia: ['earth', 'wind'],
    greece: ['gold', 'lightning'],
    turkiye: ['wind', 'earth'],
    chile: ['wind', 'wind'],
    mexico: ['gold', 'fire'],
    colombia: ['gold', 'gold'],
  };
  const skillExtra = (id, suffix) => 'skill/seq/' + id + '-' + suffix;
  for (const id in AFTER_EFFECT) AFTER_EFFECT[id].art = skillExtra(id, 'after');
  const SKILL_COMPONENTS = { act: 4, hit: 6, after: 4, ground: 6 };
  const SCENE_SKILL = {
    charge: .3, previewHit: .75, auraEnd: 2.4, auraFade: .3, frame: .08,
    auraBack: 100, auraFront: 92, frontAlpha: .55,
    body: 110, rideBody: 120, arc: 60, bodyLead: 40,
    hit: 120, hitFrame: .06, hitLife: .36, hitFade: .18,
    after: 60, afterLife: 1.8, afterFade: .3,
    ground: 120, groundRest: 90, groundSwitch: .32, groundDepth: .5,
    groundFadeAt: 1.8, groundLife: 2.2,
  };
  // 기존 3D 판의 발 위치 정렬 위에서 시안의 합성 순서를 유지해요.
  const SCENE_ORDER = { after: 510, back: 520, mount: 521, hero: 522, front: 523, body: 524 };
  const BODY = {
    FRAME: .08, DIM: .6, HOLD: .3,
    CELLS: 6, FADE_IN: .1, FADE_OUT: .3,
  };
  const BODY_SEATS = { default: { dx: 0, lift: .45 }, 'netherlands-2': { dx: -.2, lift: .15 }, 'greece-2': { dx: -.35, lift: .17 },
    'netherlands-1': { dx: -.15, lift: .35 }, 'denmark-1': { dx: -.07, lift: .75 }, 'czechia-1': { dx: 0, lift: .27 }, 'portugal-1': { dx: -.25, lift: .38 }, 'france-2': { dx: .1, lift: .24 } };   // 갑판·돌 거인 어깨·가운데 수레·뒤 갑판 (hires-body-g 칸 비율)
  // body-v2의 보병·지상 동작은 장수 곁에서 보여요. 타격은 실제 판정 위치에 그려요.
  const BODY_AT_HERO = new Set([
    'switzerland-1', 'switzerland-2', 'usa-1', 'usa-2', 'denmark-2', 'austria-2', 'germany-1',
    'sweden-2', 'canada-1', 'italy-1', 'italy-2', 'spain-2', 'czechia-2', 'lithuania-2',
    'portugal-2', 'poland-2', 'hungary-1', 'slovakia-1', 'slovakia-2', 'greece-1', 'turkiye-1', 'mexico-2',
  ]);
  const BODY_RIDEABLE = new Set([
    'luxembourg-1', 'austria-1', 'sweden-1', 'lithuania-1', 'poland-1', 'turkiye-2',
    'finland-1', 'mexico-1', 'colombia-2', 'france-1', 'netherlands-2', 'france-2',   // france-2: 사용자 "프랑스 태워" 2026-11-29 (팀장 세션) — 시안처럼 장수가 대포 수레에
      // greece-2 뺌: 새 그림에 전사가 이미 탐 (팀장 2026-11-29)
    'netherlands-1', 'denmark-1', 'czechia-1', 'portugal-1',   // 사용자 "추천대로" 2026-11-29 (디자인 미리보기 E39W '장수가 탐' 4개 추가)
  ]);
  const hasSkillBody = id => {
    const im = UI.img[skillExtra(id, 'body')];
    return !!im?.naturalHeight && im.naturalWidth === BODY.CELLS * im.naturalHeight;
  };
  // QA 6가지의 시전·주인공 동작 보강 대상.
  const SKILL_CAST_PREP = new Set([
    'luxembourg-1', 'switzerland-2', 'usa-2', 'netherlands-2', 'denmark-1',
    'austria-1', 'australia-1', 'germany-2', 'sweden-1', 'canada-1',
    'finland-1', 'finland-2', 'france-2', 'italy-2', 'spain-1',
    'czechia-1', 'czechia-2', 'israel-2', 'lithuania-1', 'newzealand-2',
    'japan-1', 'portugal-2', 'poland-1', 'poland-2', 'hungary-1',
    'hungary-2', 'slovakia-2', 'greece-2', 'turkiye-2', 'chile-2',
    'colombia-2',
  ]);
  const SKILL_MOTION_BODY = new Set([
    'usa-2', 'denmark-2', 'austria-2', 'australia-2', 'germany-1',
    'sweden-2', 'canada-2', 'finland-2', 'italy-1', 'spain-2',
    'czechia-2', 'newzealand-1', 'poland-2', 'slovakia-1', 'turkiye-1',
    'colombia-1',
  ]);
  // 비행이나 돌진과 함께 몸 그림이 시작되는 스킬은 시전 중에도 시작 자세를 보여요.
  const SKILL_PREP_BODY = new Set(['australia-1', 'canada-1', 'slovakia-2']);
  const PREP_ELEMENT_COLOR = {
    water: '#5FB4EE', fire: '#FF8A2E', earth: '#C79661', wind: '#91D5D5',
    ice: '#BDEBFF', lightning: '#D8B6FF', nature: '#72DA87', gold: '#FFC93C',
  };
  const SKILL_MOTION = {
    'switzerland-1': 'rise', 'austria-2': 'rise', 'australia-2': 'rise', 'sweden-2': 'rise',
    'newzealand-1': 'rise', 'slovakia-1': 'rise', 'chile-1': 'rise',
    'usa-2': 'slam', 'canada-1': 'slam', 'israel-1': 'slam', 'japan-2': 'slam', 'slovakia-2': 'slam',
    'switzerland-2': 'volley', 'netherlands-1': 'volley', 'australia-1': 'volley',
    'italy-2': 'volley', 'lithuania-2': 'volley', 'portugal-2': 'volley', 'greece-1': 'volley',
    'denmark-2': 'wave', 'germany-1': 'wave', 'spain-2': 'wave', 'czechia-2': 'wave',
    'poland-2': 'wave', 'turkiye-1': 'wave', 'colombia-1': 'wave',
    'luxembourg-2': 'charge', 'usa-1': 'charge', 'france-1': 'charge', 'czechia-1': 'charge',
    'portugal-1': 'charge', 'hungary-1': 'charge', 'mexico-2': 'charge',
    'ireland-1': 'vortex', 'canada-2': 'vortex', 'finland-2': 'vortex', 'italy-1': 'vortex', 'chile-2': 'vortex',
  };
  const MOTION_ART = Object.fromEntries(Object.keys(SKILL_MOTION).map(id => [id, {
    body: skillExtra(id, 'body'), act: skillExtra(id, 'act'),
    hit: skillExtra(id, 'hit'), ground: skillExtra(id, 'ground'),
    aura: 'skill/seq/aura-' + SKILL_AURAS[id.slice(0, -2)][Number(id.at(-1)) - 1],
  }]));
  // 실제로 제공되는 6칸 움직임 시트만 나라별 로딩 목록에 추가해요.
  for (const id of [
    'australia-2', 'austria-2', 'chile-1', 'sweden-2', 'slovakia-1',
    'colombia-1', 'czechia-2', 'denmark-2', 'poland-2', 'spain-2', 'turkiye-1',
    'canada-2', 'finland-2', 'chile-2', 'italy-1', 'portugal-1',
  ]) MOTION_ART[id].motion = skillExtra(id, 'motion');
  const COUNTRY_SKILL_ART = Object.fromEntries(COUNTRIES.map(({ key }) => [key, [
    ...(key === 'korea' ? [] : [
      skillExtra(key, 'debris'),
      ...[1, 2].flatMap(n => [...Object.keys(SKILL_COMPONENTS), 'body'].map(suffix => skillExtra(key + '-' + n, suffix))),
    ]),
  ]]));
  const INVULN_SHIELD = 'skill/seq/invuln-shield';
  const INVULN_RING = 'skill/seq/invuln-ring';
  const OPTIONAL_SKILL_ART = new Set([...Object.values(COUNTRY_SKILL_ART).flat(),
    ...Object.values(MOTION_ART).flatMap(({ aura, motion, ...art }) => Object.values(art)), INVULN_SHIELD, INVULN_RING]);
  // 디자인팀 23차 제작표의 탑승 및 검은 배경(가산 합성) 지정.
  const SKILL_MOUNTS = new Set([
    'luxembourg-1', 'netherlands-1', 'netherlands-2', 'denmark-1', 'austria-1', 'sweden-1',
    'finland-1', 'france-2', 'czechia-1', 'lithuania-1', 'portugal-1', 'poland-1',
    'hungary-1', 'greece-2', 'turkiye-2', 'mexico-1', 'colombia-2'
  ]);
  const skillMounts = id => SKILL_MOUNTS.has(id) && !hasSkillBody(id);
  const ADDITIVE_ACT = new Set([
    'luxembourg-2', 'ireland-1', 'ireland-2', 'switzerland-2', 'usa-1', 'australia-2',
    'sweden-2', 'canada-2', 'finland-2', 'france-1', 'italy-1', 'spain-1',
    'spain-2', 'israel-1', 'israel-2', 'lithuania-2', 'newzealand-1', 'newzealand-2',
    'japan-1', 'japan-2', 'portugal-2', 'turkiye-1', 'chile-1', 'chile-2',
    'mexico-2', 'colombia-1'
  ]);
  const STAGE_ART = {
    'chile-1': ['hero', 'fx1', 'fx2'],
    'chile-2': ['hero', 'fx1', 'fx2', 'fx3'],
    'mexico-1': ['ride', 'fx'],
    'mexico-2': ['hero', 'fx'],
    'luxembourg-2': ['hero', 'fx1', 'body', 'fx2'],   // 황금 사자의 포효 (디자인 stage-art-r31 끝 절, 사용자 정정 2026-11-30)
  };
  // 나라별 아티팩트 단계 그림 (EDD2-20, 게임 1 EDDIE-47·53·54·56·59·67에서 옮김): 장수 0~0.6초(hero) → 목표에 fx1 → 첫 피해 때 fx2
  // 값 = [fx1 더하기, fx2 더하기] — 검은 배경 그림은 더하기, 초록 배경(투명) 그림은 보통
  const STAGED = {
    'ireland-1': [1, 1], 'ireland-2': [1, 1], 'switzerland-1': [1, 1], 'switzerland-2': [1, 1], 'usa-1': [1, 1],
    'denmark-2': [0, 0], 'australia-1': [1, 1], 'australia-2': [1, 1], 'germany-1': [1, 1], 'germany-2': [0, 0],
    'sweden-1': [1, 1], 'sweden-2': [0, 0], 'canada-1': [1, 1], 'canada-2': [0, 0], 'finland-2': [1, 1],
    'france-1': [1, 1], 'italy-2': [1, 1], 'spain-1': [1, 1], 'spain-2': [1, 1], 'czechia-1': [0, 0],
    'czechia-2': [0, 0], 'israel-1': [1, 1], 'israel-2': [0, 0], 'lithuania-2': [1, 1], 'newzealand-1': [0, 0],
    'newzealand-2': [1, 1], 'japan-1': [1, 1], 'japan-2': [1, 1], 'portugal-2': [1, 1], 'poland-2': [1, 1],
    'hungary-1': [1, 1], 'hungary-2': [0, 0], 'slovakia-2': [1, 1], 'greece-1': [1, 1], 'turkiye-1': [1, 1],
    'colombia-1': [1, 1], 'luxembourg-1': [1, 1],
    'france-2': [0, 0], 'colombia-2': [0, 0], 'turkiye-2': [0, 0], 'netherlands-2': [0, 0], 'netherlands-1': [0, 0],
  };
  for (const id of ['spain-1', 'switzerland-2', 'israel-1', 'turkiye-1', 'lithuania-2']) STAGED[id] = [0, 0];
  for (const id of ['australia-1', 'sweden-1', 'newzealand-2', 'japan-1', 'portugal-2', 'hungary-1', 'usa-1', 'ireland-1', 'greece-1']) STAGED[id] = [0, 0];
  STAGED['france-1'] = [1, 0];
  // 판정 자리에 그리는 스킬: 그리스1 방패진 가운데 · 튀르키예1 회전·체코1 포대 = 장수 자리 (게임 1 EDDIE-67)
  const STAGED_AT = { 'greece-1': (hx, hy, dx, dy) => [hx + dx * RANGE.phalanxLength / 2, hy + dy * RANGE.phalanxLength / 2], 'turkiye-1': (hx, hy) => [hx, hy], 'czechia-1': (hx, hy) => [hx, hy] };
  const STAGED_NEAR = new Set(Object.keys(STAGED_AT));
  for (const id in STAGED) STAGE_ART[id] = ['hero', 'fx1', 'fx2'];
  // 장수가 그려진 그림(hero·body·ride·motion·대표 u)에는 원소 빛을 안 씌워요 ('장수 두 명' 막기, 게임 1 EDDIE-5)
  const COAT_HERO_ART = /^skill\/u\/|-(?:hero|body|ride|motion)$/;
  const FX2_DROP = {};
  // fx1이 '장수에게서 날아가는 길' 그림인 스킬: 장수~목표 사이에 놓고 길이를 맞춰요
  const STAGED_PATH = new Set(['switzerland-2', 'spain-1', 'israel-2', 'portugal-2', 'italy-2']);
  const HIDE_ART = new Set(['skill/seq/usa-2-body']);
  const stageArt = (id, part) => 'skill/seq/' + id + '-' + part;
  const EAGLE_RIDE = { id: 'mexico-1', mount: .15, dismount: .12, frame: .07, seat: { dx: 0, lift: .41 } };
  const RIDE_ART = {
    'greece-2': 185, 'poland-1': 170,
    'austria-1': 170, 'finland-1': 170, 'lithuania-1': 170, 'denmark-1': 175,
  };   // 프랑스2·콜롬비아2·튀르키예2·네덜란드2는 단계 장면(STAGED)으로 바뀌어 뺐어요 (게임 1 EDDIE-53)
  const RIDE_MOUNT = .15, RIDE_FRAME = .07;
  const hasRideArt = id => !!RIDE_ART[id] && !!UI.img[stageArt(id, 'ride')]?.naturalWidth;
  const hasEagleRide = id => id === EAGLE_RIDE.id && UI.img[stageArt(id, 'ride')]?.naturalWidth;
  const eagleRideSize = () => 144 * heroScale() / ACTOR_SCALE;
  const hasStageFx = id => STAGE_ART[id]?.slice(1).every(part => UI.img[stageArt(id, part)]?.naturalWidth)
    && (id !== 'mexico-2' || UI.img[MOTION_ART[id].body]?.naturalWidth);

  function countryAssets(c) {
    const l = ['dir/' + c.key, 'walk/' + c.key];
    if (c.key === 'korea') l.push('pose/korea');
    l.push('weapon/' + c.key); if (FX.GUN[c.key]) l.push(BULLET_IMG[c.key]);   // 미국·핀란드도 총 그림 (EDDIE-10 디자인 2026-12-02)   // 총알 그림 (디자인 54fe35d)
    if (c.ranged === 'arrow') l.push('weapon/korea-ranged');
    if (c.ranged === 'sling') l.push('weapon/israel-ranged');
    l.push('skill/u/' + c.key + '-1', 'skill/u/' + c.key + '-2');   // 스킬 대표 그림 (13차, 디자인 5091312)
    l.push('skill/prop/' + c.key + '-1', 'skill/prop/' + c.key + '-2');   // 소품: 고른 나라 것만 (돌진 붙임·던지는 무기·포대·분신이 씀)
    l.push(...COMMON_SKILL_ART.map(name => 'skill/seq/common-' + name));
    l.push('skill/seq/' + c.key + '-1', 'skill/seq/' + c.key + '-2');
    l.push(...SKILL_AURAS[c.key].map(element => 'skill/seq/aura-' + element));
    l.push(...COUNTRY_SKILL_ART[c.key], INVULN_SHIELD, INVULN_RING, 'skill/seq/aura-gold');
    for (const n of [1, 2]) {
      const id = c.key + '-' + n;
      const art = MOTION_ART[id];
      for (const part of STAGE_ART[id] || []) l.push(stageArt(id, part));
      if (RIDE_ART[id]) l.push(stageArt(id, 'ride'));
      if (art) l.push(...Object.values(art));
    }
    if (c.key === 'usa') l.push(USA_BELL, USA_BEAM);
    if (c.key === 'korea') l.push('skill/prop/korea-2-fire', ...Object.keys(KOREA_ART).map(k => 'skill/seq/' + k));
    else l.push(skillExtra('korea', 'debris'));
    if (c.key === 'netherlands' || (FLY_WEAPON_PROPS && c.key === 'korea')) l.push(CANNONBALL_ART);
    return [...new Set(l)];
  }
  function loadAssets() {
    const list = [];
    COUNTRIES.forEach(c => { list.push('hero/' + c.key, 'flag/' + c.iso); });
    list.push('room', 'title-bg', 'fx/slash', 'fx/thrust', 'fx/smash', 'fx/hit', 'fx/death', 'fx/wave',
      '3d/floor', '3d/wall', '3d/wall-top', 'skill/icon-dash', 'skill/icon-area', 'skill/icon-barrage', 'skill/icon-zone'); // title-bg는 없어도 돼요(없으면 코드 돈더미)
    Object.keys(CURRENCY_MUL).forEach(c => list.push('item/' + c));
    Object.keys(ITEM_CARD.effects).forEach(id => list.push('item/card-' + id));
    return loadList(list, k => { G.load = k; });
  }

  // 예약한 소리 (화면을 떠나면 취소)
  let laters = [];
  const later = (fn, ms) => laters.push(setTimeout(fn, ms));
  const cancelLater = () => { laters.forEach(clearTimeout); laters = []; AUDIO.cancelPending(); };

  // Game 1 card values. Each duel fighter owns their round's cards and modifiers.
  const ITEM_CARD = {
    limit: 2,
    strong: 3,
    time: 3,
    effects: {
      atk: { rate: .08, icon: '⚔' },
      aspd: { rate: .06, icon: '◷' },
      small: { size: .7, move: .15, reach: .85, excludes: 'big', icon: '↓' },
      big: { size: 1.4, reach: 1.3, push: 5, excludes: 'small', icon: '↑' },
      move: { rate: .05, icon: '➟' },
      pierce: { hits: 1, strongHits: 2, icon: '➶' },
      split: { sides: 1, damage: .5, angle: 12 * Math.PI / 180, icon: '⑂' },
      skill: { extra: 1, icon: '✦' },
    },
  };
  const ITEM_RADIUS = 16;

  function roundCurrency(run) {
    const rng = seeded(run.itemSeed + Math.imul(run.round, 7919));
    const currencies = [...CURRENCY_ORDER], spots = [...TEMP.ITEM_SPOTS];
    const take = pool => pool.splice(Math.floor(rng() * pool.length), 1)[0];
    return TEMP.ITEM_TIMES.map((spawn, ordinal) => {
      const [u, v] = take(spots);
      return { spawn, ordinal, x: u * FIELD.W, y: v * FIELD.H, cur: take(currencies) };
    });
  }

  function openItemPick(h, item) {
    const m = CURRENCY_MUL[item.cur], counts = h.itemCards;
    const rng = seeded(G.run.itemSeed + Math.imul(G.run.round, 7919) + item.ordinal + 1);
    const effects = ITEM_CARD.effects, pool = Object.keys(effects);
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const cards = pool.filter(id => (counts[id] || 0) < ITEM_CARD.limit &&
      !counts[effects[id].excludes] && (id !== 'skill' || m >= ITEM_CARD.strong)).slice(0, 3);
    const choice = { m, cards, ends: G.run.roundT + ITEM_CARD.time };
    if (h.ctrl === 'ai') applyItemCard(h, cards[Math.floor(rng() * cards.length)], m);
    else {
      G.itemPick = choice;
      AUDIO.play('pickup');
    }
  }

  function applyItemCard(h, id, m) {
    const mods = h.itemMods, card = ITEM_CARD.effects[id];
    h.itemCards[id] = (h.itemCards[id] || 0) + 1;
    switch (id) {
      case 'atk': mods.atk *= 1 + card.rate * m; break;
      case 'aspd': {
        const factor = 1 - card.rate * m;
        mods.cooldown *= factor;
        h.meleeCd *= factor;
        h.rangedCd *= factor;
        break;
      }
      case 'small':
      case 'big':
        mods.size *= card.size;
        mods.reach *= card.reach;
        h.r *= card.size;
        if (id === 'small') mods.move *= 1 + card.move;
        break;
      case 'move': mods.move *= 1 + card.rate * m; break;
      case 'pierce': mods.pierce += m >= ITEM_CARD.strong ? card.strongHits : card.hits; break;
      case 'split': mods.split += card.sides; break;
      case 'skill': {
        const slot = BAL.SKILL_SHARED || sLeft(1, h) <= sLeft(2, h) ? 1 : 2;
        h.itemSkills[slot] += card.extra;
        break;
      }
    }
  }

  function chooseItemCard(index, manual = true) {
    const pick = G.itemPick, id = pick?.cards[index];
    if (!id) return;
    applyItemCard(G.fighters[0], id, pick.m);
    G.itemPick = null;
    UI.hits = UI.hits.filter(hit => !hit.id.startsWith('boost:'));
    if (manual) {
      G.run.idleT = 0;
      playerActivity = true;
      AUDIO.play('button');
    }
  }

  function updateCurrency() {
    const r = G.run;
    G.items = G.items.filter(item => r.roundT + 1e-9 < item.spawn + BAL.ITEM_LIFE);
    const next = r.currency[r.nextCurrency];
    if (next && r.roundT + 1e-9 >= next.spawn) {
      G.items.push(next);
      r.nextCurrency++;
    }
    const pick = G.itemPick;
    if (pick && r.roundT + 1e-9 >= pick.ends) {
      chooseItemCard(Math.floor(Math.random() * pick.cards.length), false);
    }
  }

  function collectCurrency() {
    G.items = G.items.filter(item => {
      let nearest = null, best = Infinity;
      for (const h of G.fighters) {
        if (h.hp <= 0 || (h.ctrl === 'local' && G.itemPick)) continue;
        const distance = Math.hypot(h.x - item.x, h.y - item.y);
        if (distance <= h.r + ITEM_RADIUS && distance < best) {
          nearest = h;
          best = distance;
        }
      }
      if (!nearest) return true;
      openItemPick(nearest, item);
      return false;
    });
  }

  const meleeRange = () => TEMP.MELEE_RANGE * (G.run.itemMods?.reach ?? 1);

  // AI전: 이길수록 센 상대 (GDD 4-10, 사용자 2026-12-06): 내 승수 0 = 나보다 순위 낮은 나라(30위면 같은 나라) · 1 = 내 순위 ±3(1~30 안, 나 빼고) · 2 이상 = 1위
  function pickAiOpponent(player, wins) {
    const pick = list => list[Math.floor(Math.random() * list.length)];
    if (wins >= 2) return COUNTRIES[0];
    if (wins === 1) return pick(COUNTRIES.filter(c => c !== player && Math.abs(c.rank - player.rank) <= 3));
    const lower = COUNTRIES.filter(c => c.rank > player.rank);
    return lower.length ? pick(lower) : player;
  }
  function opponentAssets(c) {
    const names = countryAssets(c), voice = `assets/sound/shout/${String(c.no).padStart(2, '0')}-${c.key}-`;
    for (const n of [1, 2, 'inv']) AUDIO.load(voice + n + '.mp3');
    return loadList(names).then(() => { try { R3D.warm(names.filter(name => name.startsWith('skill/'))); } catch {} });
  }

  // 경기에 나오는 장수 목록 (EDD2-15·17): { country, team: 'A'|'B', ctrl: 'local'|'ai' }. 0번 = 나
  // 팀전·AI(GDD 1-9 사람 팀 vs AI 팀): 상대 = 같은 수의 AI, 무작위 장수(GDD 4-1).
  //   아군 자리는 원래 온라인 사람이에요. 온라인(EDD2-18) 전까지는 임시 AI가 채워요 (G.setup.tempAllies).
  function buildRoster(player) {
    const s = G.setup || { mode: 'ai', size: 1 };
    if (s.mode !== 'teamAi') return [{ country: player, team: 'A', ctrl: 'local' }, { country: pickAiOpponent(player, 0), team: 'B', ctrl: 'ai' }];
    const any = () => COUNTRIES[Math.floor(Math.random() * COUNTRIES.length)];
    const roster = [{ country: player, team: 'A', ctrl: 'local' }];
    for (let i = 1; i < s.size; i++) roster.push({ country: any(), team: 'A', ctrl: 'ai', ally: true });
    for (let i = 0; i < s.size; i++) roster.push({ country: any(), team: 'B', ctrl: 'ai' });
    return roster;
  }
  const teamOf = (r, team) => r.roster.filter(e => e.team === team);
  const isTeamMatch = () => (G.run?.size ?? 1) > 1;

  function loadMatch(roster, map) {
    const player = roster[0].country;
    G.scene = 'loading';
    G.country = player;
    G.load = 0;
    const assets = new Set();
    for (const c of new Set(roster.map(e => e.country))) {
      countryAssets(c).forEach(name => assets.add(name));
      const voice = `assets/sound/shout/${String(c.no).padStart(2, '0')}-${c.key}-`;
      for (const n of [1, 2, 'inv']) AUDIO.load(voice + n + '.mp3');
    }
    AUDIO.preload('battle');
    for (const type of DUEL.mapStructs[map.key] || DUEL.structureKinds) assets.add('struct/' + type);   // 이 맵 구조물만
    assets.add('map/' + map.key);
    loadList([...assets], progress => { G.load = progress; }).then(() => {
      try { R3D.warm([...assets].filter(name => name.startsWith('skill/'))); } catch {}
      if (G.scene === 'loading') newMatch(roster, map);
    });
  }

  // 시작 자리 (GDD M-6): 1대1·교대 = 왼쪽/오른쪽 끝 가운데 · 동시 팀전 = 팀마다 위아래로 고르게
  function spawnPoint(team, slot = 0, count = 1) {
    const left = team === 'A', spawnX = DUEL.arena.w * (155 / DUEL.view.w), f = FIELD.floor;
    return { x: left ? spawnX : FIELD.W - spawnX, y: count > 1 ? f.y0 + (f.y1 - f.y0) * (slot + 1) / (count + 1) : FIELD.H / 2 };
  }
  function newFighter(entry, spot, previous) {
    const { country, team, ctrl } = entry, st = duelStats(country), left = team === 'A';
    return {
      country, st, team, ctrl, entry, ally: !!entry.ally, cmd: newCmd(),
      type: 'hero', entering: false, r: 14 * ACTOR_SCALE, hp: st.hp, max: st.hp, maxHp: st.hp,
      x: spot.x, y: spot.y, dir: { x: left ? 1 : -1, y: 0 },
      moving: false, walkT: 0, dead: false, deadT: 0, flash: 0, recoil: 0, kb: null,
      statuses: Object.create(null), inv: 0, skillT: 0, boostT: 0, dash: null, barrage: null,
      meleeCd: 0, rangedCd: 0, dashCd: 0, dashCount: 0, vx: 0, vy: 0, atkT: 0, hitT: 0,
      skillsLeft: previous?.skillsLeft ?? [0, DUEL.skillUses, DUEL.skillUses],
      invuln: DUEL.invulnUses,
      itemCards: Object.create(null), itemSkills: [0, 0, 0],
      itemMods: { atk: 1, cooldown: 1, size: 1, reach: 1, move: 1, pierce: 0, split: 0 },
      lastSkill: previous?.lastSkill ?? -Infinity, observations: []
    };
  }

  // The combat routines use G.hero and these run fields for the current attacker.
  const fighterRunFields = ['st', 'skillsLeft', 'invuln', 'itemMods', 'itemSkills'];
  function setFighterContext(f) {
    G.hero = f;
    G.country = f.country;
    for (const key of fighterRunFields) G.run[key] = f[key];
  }

  function withFighter(f, fn) {
    const previous = G.hero;
    if (!f || f === previous) return fn();
    for (const key of fighterRunFields) previous[key] = G.run[key];
    setFighterContext(f);
    try { return fn(); }
    finally {
      for (const key of fighterRunFields) f[key] = G.run[key];
      setFighterContext(previous);
    }
  }

  function newMatch(roster, map) {
    const setup = G.setup || { mode: 'ai', size: 1, style: 'sim' };
    const size = setup.mode === 'teamAi' ? setup.size : 1;
    G.run = { roster, mode: setup.mode, size, style: size > 1 ? setup.style : 'sim', saved: new Map(),
      countries: [roster[0].country, roster.find(e => e.team === 'B').country],
      map, round: 1, wins: [0, 0], itemSeed: Math.floor(Math.random() * 0x100000000), activeT: 0, deciding: false };
    G.fighters = [];
    G.result = null;
    G.paused = G.langOpen = G.surrenderOpen = false;
    startDuelRound();
    Platform.gameplayStart();
  }

  function startDuelRound() {
    cancelLater();
    clearInput();
    G.combatT = cleanTime = 0;
    resetElemCoat();
    cleanHits.clear();
    cleanLingering.clear();
    G.hitstop = G.koreaSlow = G.shake = G.hurtFlash = G.skillFlash = 0;
    G.kick = G.itemPick = null;
    G.aliens = []; G.eshots = []; G.items = [];
    G.shots = []; G.fx = []; G.stageFx = []; G.parts = []; G.zones = []; G.marks = [];
    G.timers = []; G.ents = []; G.skillBodies = []; G.msgs = [];
    const r = G.run;
    for (const f of G.fighters || []) r.saved?.set(f.entry, f);   // 스킬 남은 횟수는 경기 전체로 (GDD 2-6)
    window.DATA.setDuelArena(r.size);
    roomRenderer.setArena?.();
    resize();
    r.queue = { A: [], B: [] };
    G.fighters = [];
    for (const team of ['A', 'B']) {
      const members = teamOf(r, team);
      const out = r.style === 'alt' ? members.slice(0, 1) : members;
      if (r.style === 'alt') r.queue[team] = members.slice(1);
      out.forEach((e, i) => G.fighters.push(newFighter(e, spawnPoint(team, i, out.length), r.saved.get(e))));
    }
    setFighterContext(G.fighters[0]);
    G.structures = DUEL.structureLayout(r.size, r.map.key).map(([kind, u, v]) => ({
      type: 'structure', kind, x: u * FIELD.W, y: v * FIELD.H, r: 32,
      hp: DUEL.structures.hp, maxHp: DUEL.structures.hp, stage: 0, dead: false, flash: 0, collapse: 0
    }));
    roomRenderer.resetFollow();
    try { roomRenderer.setFloorMap?.('map/' + r.map.key); } catch {}
    r.roundT = 0;
    r.currency = roundCurrency(r);
    r.nextCurrency = 0;
    r.phase = 'intro';
    r.phaseT = DUEL.bannerTime;
    r.idleT = 0;
    r.hiddenAt = document.hidden ? performance.now() : null;
    G.scene = 'play';
  }

  function finishDuelRound(winner, reason) {
    const r = G.run;
    if (winner !== 1) r.wins[0]++;
    if (winner !== 0) r.wins[1]++;
    if (winner !== 1 && r.mode === 'ai') {   // 내가 이긴(또는 비긴) 라운드: 다음 상대를 바꾸고 그림을 미리 받아요 (GDD 4-10)
      const next = pickAiOpponent(r.countries[0], r.wins[0]);
      if (next !== r.countries[1]) { r.nextOpponent = next; r.nextLoad = opponentAssets(next); }
    }
    r.winner = winner;
    r.reason = reason;
    G.itemPick = null;
    G.items = [];
    r.phase = 'ko';
    r.phaseT = DUEL.koTime;
    clearInput();
    G.msgs = [];
    AUDIO.play(reason === 'ko' ? 'kill' : 'button');
  }

  function advanceDuelRound() {
    const r = G.run;
    const tied = r.wins[0] === r.wins[1];
    if (r.deciding || (Math.max(...r.wins) >= DUEL.wins && !tied)) {
      finishMatch(r.winner);
      return;
    }
    r.deciding = tied && r.wins[0] >= DUEL.wins;
    r.round++;
    if (r.nextOpponent) {   // 바뀐 상대: 새 장수로 (스킬 횟수는 새 장수 것으로 새로)
      const next = r.nextOpponent, load = r.nextLoad;
      r.nextOpponent = r.nextLoad = null;
      r.phase = 'wait';
      load.then(() => {
        if (G.run !== r) return;
        r.countries = [r.countries[0], next];
        r.roster = [r.roster[0], { country: next, team: 'B', ctrl: 'ai' }];   // 새 장수 = 새 스킬 횟수
        startDuelRound();
      });
      return;
    }
    startDuelRound();
  }

  function finishMatch(winner) {
    clearInput();
    cancelLater();
    G.paused = G.langOpen = G.surrenderOpen = false;
    G.result = { winner, t: 0 };
    G.scene = 'result';
    Platform.gameplayStop();
  }

  async function leaveResult(replay) {
    const [player] = G.run.countries;
    const map = G.run.map;
    await runAd(cb => Platform.commercialBreak(cb));
    if (replay) loadMatch(buildRoster(player), map);   // 다시 하기 = 사다리 처음부터 (GDD 4-10) · 팀전은 상대를 새로
    else { G.scene = 'select'; scrollToSel(); }
  }

  function newCmd() { return { mx: 0, my: 0, melee: false, ranged: false, aimX: null, aimY: null, acts: [] }; }   // 조종 명령 한 칸 (사람·AI·온라인 모두 같은 모양)
  let localActs = [];
  let lastMoveTap = null, joyAtEdge = false, playerActivity = false;
  const moveKeys = { KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0],
    KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1] };
  const acceptsCombatInput = () => G.scene === 'play' && G.run.phase === 'fight' && !G.paused;

  function moveTap(x, y, now) {
    if (lastMoveTap && now - lastMoveTap.time <= DUEL.dash.tapTime && x * lastMoveTap.x + y * lastMoveTap.y > .7) {
      localActs.push({ k: 'dash', x, y });
      lastMoveTap = null;
    } else lastMoveTap = { x, y, time: now };
  }

  const keys = new Set();
  const input = { mx: 0, my: 0, melee: false, ranged: false, mMelee: false, mRanged: false };
  const mouse = { on: false, sx: 0, sy: 0, x: 0, y: 0, gx: 0, gy: 0 };   // x·y = 조준(가슴 높이) · gx·gy = 커서가 가리키는 바닥 점 (스킬 자리, GDD 0-17)
  let aim = null;   // 폰 스킬 버튼 끌기 { n, id, b, drag, cancel, t: 바닥 점 } (GDD 0-17)   // 전장 좌표의 마우스 커서 (마우스로 조준할 때)
  const joy = { id: null, ox: 0, oy: 0, x: 0, y: 0 };
  const held = { melee: new Set(), ranged: new Set() };
  const buf = { melee: 0, ranged: 0 };   // 누른 것을 0.1초 기억 (히트스톱 중 짧은 탭)   // 버튼을 누르고 있는 손가락들
  // 폰 오른쪽 (GDD 0-18, 디자인 e2f8c4d): 큰 원 중심 (VW−130, VH−130) 반지름 56 · 화살표 66×66은 원 테두리에서 4 띄워 바깥으로 (중심까지 56 + 4 + 33)
  const UIK = .85, UIA = .7;
  const STICK_R = 56 * UIK, ARROW = 66 * UIK, JOY_R = 52 * UIK;
  const CANCEL_PAD = 14 * UIK;
  // 안전 영역 (아이폰 가로의 둥근 모서리·홈 막대, QA M15): env(safe-area-inset-*)를 읽고, 0이면 최소 12px [제안]. 테스트: ?safe=왼,위,오른,아래 (CSS px)
  const SAFE_MIN = 12;
  const safeProbe = (() => { try { const d = document.createElement('div'); d.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)'; document.body.appendChild(d); return d; } catch { return null; } })();
  const safeTest = (/[?&]safe=([\d.,]+)/.exec(location.search) || [])[1];
  let safeC = null, safeAt = -1;
  function safeArea() {   // 가상 좌표(VW·VH) 단위로 돌려줘요 (0.5초마다 다시 읽어요)
    const now = performance.now(); if (safeC && now - safeAt < 500 && safeC.U === U) return safeC;
    let l = 0, t = 0, rr = 0, b = 0;
    if (safeTest) [l, t, rr, b] = safeTest.split(',').map(Number);
    else if (safeProbe) { const cs = getComputedStyle(safeProbe); l = parseFloat(cs.paddingLeft) || 0; t = parseFloat(cs.paddingTop) || 0; rr = parseFloat(cs.paddingRight) || 0; b = parseFloat(cs.paddingBottom) || 0; }
    const m = v => Math.max(v || 0, SAFE_MIN) / U;
    safeAt = now; return (safeC = { l: m(l), t: m(t), r: m(rr), b: m(b), U });
  }
  G.safeArea = safeArea;   // 테스트용
  const btnPos = () => {
    // 오른쪽 무리: 스킬2 취소 원(화살표 중심 + 33 + 14)과 아래 무적 화살표가 안전 영역 안에 들어오게 (QA M14·M15)
    const S = safeArea(), d = STICK_R + 4 * UIK + ARROW / 2, r = ARROW / 2, cx = VW - S.r - (d + r + CANCEL_PAD), cy = VH - S.b - (d + r);
    return {
      stick: { x: cx, y: cy, r: STICK_R },
      melee: { x: cx + d, y: cy, r, a: 0 },
      skill: { x: cx - d, y: cy, r, a: Math.PI },
      skill2: { x: cx, y: cy - d, r, a: -Math.PI / 2 },
      invuln: { x: cx, y: cy + d, r, a: Math.PI / 2 },
      // 배치 (사용자 2026-11-26 "기본공격 우측, 스킬1 좌측, 스킬2 북측"): → 치기 · ← 스킬1 · ↑ 스킬2 · ↓ 무적
    };
  };
  const rstick = { id: null, x: 0, y: 0 };
  // 폰 톡 이동 (GDD 0-19, 사용자 "휴대폰 화면 클릭하면 클릭한 위치로 이동"): 짧게(0.25초 안) 거의 안 움직이고(12px 안) 떼면 그 바닥 지점까지 걸어가요
  const TAP_T = .25, TAP_D = 12;
  let tapP = null, moveTo = null;   // 오른쪽 손잡이 (−1..1)
  const mArrow = { id: null, x0: 0, y0: 0, dir: null };   // → 치기 화살표: 누르고 있으면 계속, 끌면 끈 방향
  const arrowHeld = () => aim != null || mArrow.id != null;   // 화살표를 누르는 동안 쏘기 멈춤
  G.btnPos = btnPos;   // 테스트용 (버튼 자리)
  const toV = e => { const b = cv.getBoundingClientRect(); return { x: (e.clientX - b.left) / U, y: (e.clientY - b.top) / U }; };
  let drag = null;

  function toGround(p, out) {
    const fb = fieldBox, x = (p.x - fb.x) / fb.s, y = (p.y - fb.y) / fb.s;
    return R3D.unproj(x, y, 0, out) ?? { x, y };
  }
  const AIM_HOLD = .2, AIM_JOY = 60, AIM_RANGE = DUEL.skillReach, AIM_AUTO = 10;
  function clampAim(x, y) {
    const f = FIELD.floor;
    return { x: clamp(x, f.x0 + 12, f.x1 - 12), y: clamp(y, f.y0 + 22, f.y1) };
  }

  function aimPoint(a) {
    if (Math.hypot(a.dp.x, a.dp.y) * U <= AIM_AUTO) {
      const target = autoTarget();
      return clampAim(target.x, target.y);
    }
    const h = G.hero, origin = G.dbgField(h.x, h.y);
    const { x: vx, y: vy } = a.dp;
    const distance = Math.hypot(vx, vy);
    if (!distance) return clampAim(h.x, h.y);
    const probe = toGround({ x: origin.x + vx / distance * 40, y: origin.y + vy / distance * 40 });
    const dx = probe.x - h.x, dy = probe.y - h.y, length = Math.hypot(dx, dy) || 1;
    const reach = AIM_RANGE * Math.min(1, distance * U / AIM_JOY);
    return clampAim(h.x + dx / length * reach, h.y + dy / length * reach);
  }
  G.dbgField = (x, y) => { const fb = fieldBox; if (R3D.built) { const q = R3D.proj(x, y); return { x: fb.x + q.x * fb.s, y: fb.y + q.y * fb.s }; } return { x: fb.x + x * fb.s, y: fb.y + y * fb.s }; };
  G.dbgMouse = () => mouse; G.dbgAim = () => aim; G.dbgMoveTo = () => moveTo;
  G.dbgBtns = () => { try { return btnPos(); } catch { return null; } };   // 시험용: 터치 버튼 자리 (가상 좌표)
  cv.addEventListener('pointerdown', e => {
    e.preventDefault(); AUDIO.unlock();
    if (e.pointerType !== 'mouse') { G.touchUI = true; mouse.on = false; }
    const p = toV(e);
    if (R3D.lost || G.scene === 'ad' || portrait()) return;
    try { cv.setPointerCapture(e.pointerId); } catch {}
    const id = UI.hitAt(p.x, p.y);
    if (G.surrenderOpen && id !== 'surrender:yes' && id !== 'surrender:no') return;
    if (G.scene === 'map' && p.y >= mapRowY() && p.y <= mapRowY() + 200) {
      drag = { id: e.pointerId, x0: p.x, s0: G.mapScroll, moved: false, card: id, map: true };
      return;
    }
    if (id) { if (id.startsWith('card:')) { drag = { id: e.pointerId, y0: p.y, s0: G.selScroll, moved: false, card: id }; return; } AUDIO.play('button'); return action(id); }
    if (G.scene === 'select' && p.x < VW * .6 && p.y > VH * .18) { drag = { id: e.pointerId, y0: p.y, s0: G.selScroll, moved: false }; return; }
    if (!acceptsCombatInput()) return;
    playerActivity = true;
    if (e.pointerType === 'mouse') { mouseButtons(e); return; }   // 좌클릭 = 치기, 우클릭 = 쏘기
    const B = btnPos();
    // 처음 닿은 자리로만 정해요 (GDD 0-18): 화살표 → 그 동작 · 큰 원 안 → 쏘기 손잡이 · 왼쪽 절반 → 이동
    for (const k of ['melee', 'skill', 'skill2', 'invuln']) {
      const b = B[k];
      if (Math.abs(p.x - b.x) < b.r + 4 * UIK && Math.abs(p.y - b.y) < b.r + 4 * UIK) {
        if (k === 'skill' || k === 'skill2') { const n = k === 'skill' ? 1 : 2; if (sLeft(n) > 0 && !aim && !(n === 2 && G.hero?.skillBattery?.firing())) aim = { n, id: e.pointerId, b, drag: false, cancel: false, left: false, t: null, t0: e.timeStamp / 1000, p0: { x: p.x, y: p.y }, dp: { x: 0, y: 0 } }; }   // 끌어서 자리 고르기 (GDD 0-17)
        else if (k === 'invuln') localActs.push({ k: 'invuln' });
        else if (!normalAttackLocked() && mArrow.id == null) { mArrow.id = e.pointerId; mArrow.x0 = p.x; mArrow.y0 = p.y; mArrow.dir = null; held.melee.add(e.pointerId); input.melee = true; buf.melee = 0.1; }
        return;
      }
    }
    if (rstick.id == null && Math.hypot(p.x - B.stick.x, p.y - B.stick.y) < B.stick.r + 4 * UIK) {
      if (!normalAttackLocked()) { rstick.id = e.pointerId; rstick.x = rstick.y = 0; }
      return;
    }
    if (!tapP) tapP = { id: e.pointerId, x: p.x, y: p.y, t: e.timeStamp / 1000, moved: false };   // 톡 이동 후보
    if (p.x < VW / 2 && joy.id == null) { joy.id = e.pointerId; joy.ox = p.x; joy.oy = p.y; joy.x = 0; joy.y = 0; }
  });
  // 마우스 버튼은 한 포인터에 여러 버튼이라 buttons 비트로 읽어요 (1 = 왼쪽, 2 = 오른쪽)
  // 마우스 조작 (사용자 결정 2026-11-25): 좌클릭 치기 · 우클릭 쏘기 · 우클릭 2번 = 1번 스킬 · 좌클릭 2번 = 2번 스킬 · 좌·우 동시 = 무적
  // [제안] 동시 = 두 버튼 0.08초 안, 두 번 = 같은 버튼 0.25초 안. 첫 클릭은 0.07초만 기다렸다가 나가요(동시 누름이면 치기·쏘기 없이 무적만)
  // 동시 0.08 → 0.12초 (QA M8). 시각은 프레임이 아니라 입력 이벤트 시각(e.timeStamp)으로 재요 — 3D가 느려도 두 번 누르기가 먹게 (QA M9)
  const MC = { b: 0, mute: 0, pend: null, last: { 1: -9, 2: -9 }, down: { 1: -9, 2: -9 } }, M_SIM = .12, M_DBL = .25, M_WAIT = .07;
  const ATTACK_BACK = .3;
  const normalAttackLocked = () => G.hero?.attackLock > 0;
  function lockNormalAttacks(dur) {
    const h = G.hero;
    h.attackLock = Math.max(h.attackLock || 0, dur + ATTACK_BACK);
    if (h.ctrl !== 'local') return;
    keys.delete('KeyJ'); keys.delete('KeyK');
    held.melee.clear(); held.ranged.clear(); input.melee = input.ranged = false;
    mArrow.id = null; mArrow.dir = null; rstick.id = null; rstick.x = rstick.y = 0;
    buf.melee = buf.ranged = 0; MC.pend = null; MC.mute |= MC.b; mouseHeld();   // 누르고 있던 공격은 다시 눌러야 나가요
  }
  function pressBtn(bit, now) {
    const other = bit === 1 ? 2 : 1, prevDown = MC.down[other]; MC.down[bit] = now;
    if (now - prevDown <= M_SIM) { MC.pend = null; MC.mute |= 3; MC.last[1] = MC.last[2] = MC.down[1] = MC.down[2] = -9; localActs.push({ k: 'invuln' }); return; }
    if (now - MC.last[bit] <= M_DBL) { MC.last[bit] = -9; MC.mute |= bit; if (MC.pend && MC.pend.bit === bit) MC.pend = null; localActs.push({ k: 'skill', n: bit === 2 ? 1 : 2, target: cursorTarget() }); return; }
    MC.last[bit] = now;
    if (normalAttackLocked()) { MC.mute |= bit; return; }
    MC.pend = { bit, t: now };
  }
  const cursorTarget = () => (mouse.on && !G.touchUI ? { x: mouse.gx, y: mouse.gy, pc: true } : null);   // PC: 커서 자리가 곧 조준 (GDD 0-17)
  function mouseHeld() {
    const ok = bit => !!(MC.b & bit) && !(MC.mute & bit) && !(MC.pend && MC.pend.bit === bit);
    input.mMelee = ok(1); input.mRanged = ok(2);
  }
  function mousePending() {   // 기다리던 첫 클릭을 내보내요 (update에서)
    if (!MC.pend || performance.now() / 1000 - MC.pend.t < M_WAIT) return;   // e.timeStamp와 performance.now()는 같은 시계예요
    buf[MC.pend.bit === 1 ? 'melee' : 'ranged'] = 0.1; MC.pend = null; mouseHeld();
  }
  function mouseButtons(e) {
    // 브라우저가 커서를 안 움직였는데도 보내는 이동 신호(예: 페이지를 띄울 때 0,0)는 조준으로 치지 않아요
    if (e.type === 'pointermove' && !mouse.on && !e.movementX && !e.movementY && !e.buttons) return;
    const p = toV(e);
    mouse.sx = p.x; mouse.sy = p.y; mouse.on = true;
    updateMouseGround();
    const on = acceptsCombatInput();
    if (on && (e.movementX || e.movementY || e.buttons)) playerActivity = true;
    const b = on ? e.buttons & 3 : 0, prev = MC.b, now = (e.timeStamp || performance.now()) / 1000; MC.b = b;
    MC.mute &= b;                                     // 손을 떼면 막아 둔 버튼이 풀려요
    const pressed = b & ~prev;
    if (e.type === 'pointermove' && e.button === -1) MC.mute |= pressed;   // 초기화 전에 누른 버튼은 뗄 때까지 대기
    else for (const bit of [1, 2]) if (pressed & bit) pressBtn(bit, now);
    mouseHeld();
  }
  const mouseGround = { x: 0, y: 0 };
  function updateMouseGround() {
    if (!mouse.on) return;
    const q = toGround({ x: mouse.sx, y: mouse.sy }, mouseGround);
    mouse.x = mouse.gx = q.x;
    mouse.gy = q.y;
    mouse.y = q.y - 24;
  }
  cv.addEventListener('pointermove', e => {
    const p = toV(e);
    if (e.pointerType === 'mouse') mouseButtons(e);
    if (drag && drag.id === e.pointerId) {
      if (drag.map) {
        if (Math.abs(p.x - drag.x0) > 6) drag.moved = true;
        if (drag.moved) G.mapScroll = clamp(drag.s0 - p.x + drag.x0, 0, mapMaxScroll());
        return;
      }
      if (Math.abs(p.y - drag.y0) > 6) drag.moved = true;
      if (drag.moved) G.selScroll = clamp(drag.s0 - (p.y - drag.y0), 0, selMaxScroll());
      return;
    }
    if (tapP && tapP.id === e.pointerId && Math.hypot(p.x - tapP.x, p.y - tapP.y) > TAP_D) tapP.moved = true;
    if (rstick.id === e.pointerId) {   // 오른쪽 손잡이: 밀면 그 방향으로 쏘기
      const B = btnPos(); let dx = (p.x - B.stick.x) / (40 * UIK), dy = (p.y - B.stick.y) / (40 * UIK); const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; }
      rstick.x = dx; rstick.y = dy; return;
    }
    if (mArrow.id === e.pointerId) { const dx = p.x - mArrow.x0, dy = p.y - mArrow.y0, l = Math.hypot(dx, dy); mArrow.dir = l > 14 * UIK ? { x: dx / l, y: dy / l } : null; return; }   // → 치기를 끌면 끈 방향
    if (aim && aim.id === e.pointerId) {   // 스킬 버튼 끌기: 버튼 둘레(취소 원) 밖으로 나가면 조준, 다시 들어오면 취소 상태
      const inC = Math.hypot(p.x - aim.b.x, p.y - aim.b.y) < aim.b.r + CANCEL_PAD;
      if (!inC) aim.left = true;
      aim.dp = { x: p.x - aim.p0.x, y: p.y - aim.p0.y };
      const was = aim.cancel; aim.cancel = aim.left && inC;   // 한 번 나갔다가 버튼 위로 돌아오면 취소
      if (aim.cancel && !was) { try { navigator.vibrate && navigator.vibrate(10); } catch {} }
      return;
    }
    if (joy.id === e.pointerId) {
      let dx = p.x - joy.ox, dy = p.y - joy.oy; const d = Math.hypot(dx, dy), R = JOY_R;
      if (d > R) { joy.ox = p.x - dx / d * R; joy.oy = p.y - dy / d * R; dx = dx / d * R; dy = dy / d * R; } // 손잡이를 따라 기준점도 끌려와요
      joy.x = dx / R; joy.y = dy / R;
      if (d >= R * .95 && !joyAtEdge && acceptsCombatInput()) {
        moveTap(dx / Math.hypot(dx, dy), dy / Math.hypot(dx, dy), e.timeStamp / 1000);
        joyAtEdge = true;
      } else if (d < R * .6) joyAtEdge = false;
    }
  });
  const release = (e, tap) => {
    AUDIO.unlock();   // iOS 사파리는 손을 뗄 때(터치 끝)에야 소리를 켜 주기도 해요
    if (e.pointerType === 'mouse') { MC.b = e.buttons & 3; MC.mute &= MC.b; mouseHeld(); }
    if (drag && drag.id === e.pointerId) { if (tap && !drag.moved && drag.card) { AUDIO.play('button'); action(drag.card); } drag = null; }
    if (joy.id === e.pointerId) { joy.id = null; joy.x = joy.y = 0; joyAtEdge = false; }
    if (rstick.id === e.pointerId) { rstick.id = null; rstick.x = rstick.y = 0; }
    if (tapP && tapP.id === e.pointerId) {   // 톡이면 그 바닥 지점으로 (다시 톡하면 바뀌어요)
      const tp = tapP; tapP = null;
      if (tap && !tp.moved && e.timeStamp / 1000 - tp.t < TAP_T && G.scene === 'play' && !G.paused && G.hero) { const f = FIELD.floor, q = toGround(toV(e)); moveTo = { x: clamp(q.x, f.x0 + 12, f.x1 - 12), y: clamp(q.y, f.y0 + 22, f.y1), t0: G.t, stuck: 0 }; }   // 외계인 위를 톡해도 그냥 그 자리로 (GDD 0-19, 자동 공격 없음)
    }
    if (mArrow.id === e.pointerId) { mArrow.id = null; mArrow.dir = null; }
    if (aim && aim.id === e.pointerId) {
      const a = aim;
      aim = null;
      if (tap && acceptsCombatInput() && !a.cancel) {
        const target = aimPoint(a);
        localActs.push({ k: 'skill', n: a.n, target });
      }
    }
    for (const k of ['melee', 'ranged']) { held[k].delete(e.pointerId); input[k] = held[k].size > 0; }
  };
  cv.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') mouse.on = false; });
  cv.addEventListener('pointerup', e => release(e, true));
  cv.addEventListener('pointercancel', e => release(e, false));      // 취소는 탭으로 치지 않아요
  cv.addEventListener('lostpointercapture', e => release(e, false));
  // 모든 입력 풀기 (광고 앞뒤, 창을 벗어날 때, 화면을 돌릴 때)
  function clearInput() {
    localActs.length = 0;
    lastMoveTap = null; joyAtEdge = playerActivity = false;
    MC.b = MC.mute = 0; MC.pend = null;
    MC.last[1] = MC.last[2] = MC.down[1] = MC.down[2] = -9;
    buf.melee = buf.ranged = 0;
    keys.clear(); drag = null; aim = null; tapP = null; moveTo = null; joy.id = null; joy.x = joy.y = 0; rstick.id = null; rstick.x = rstick.y = 0; mArrow.id = null; mArrow.dir = null;
    held.melee.clear(); held.ranged.clear(); input.melee = input.ranged = input.mMelee = input.mRanged = false; input.mx = input.my = 0;
  }
  window.addEventListener('orientationchange', clearInput);
  cv.addEventListener('wheel', e => {
    if (G.scene === 'select') G.selScroll = clamp(G.selScroll + e.deltaY * .5, 0, selMaxScroll());
    else if (G.scene === 'map') G.mapScroll = clamp(G.mapScroll + (e.deltaX || e.deltaY) / U, 0, mapMaxScroll());
    else return;
    e.preventDefault();
  }, { passive: false });
  cv.addEventListener('contextmenu', e => e.preventDefault());

  const fullscreenToggle = document.getElementById('fullscreen-toggle');
  const fullscreenNotice = document.getElementById('fullscreen-notice');
  const fullscreenIOS = document.getElementById('fullscreen-ios');
  const fullscreenIOSText = document.getElementById('fullscreen-ios-text');
  const fullscreenNewTab = document.getElementById('fullscreen-newtab');
  const isFullscreen = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
  let fullscreenBusy = false, fullscreenLang = '';
  function syncFullscreen() {
    const on = isFullscreen();
    const label = t_(on ? 'fs.off' : 'fs.on');
    fullscreenToggle.title = label;
    fullscreenToggle.setAttribute('aria-label', label);
    fullscreenToggle.setAttribute('aria-pressed', String(on));
    fullscreenIOSText.textContent = t_('fs.ios');
    fullscreenNewTab.textContent = t_('fs.newtab');
    fullscreenLang = I18N.lang;
  }
  function showFullscreenNotice(kind) {
    fullscreenNotice.hidden = !kind;
    fullscreenIOS.hidden = kind !== 'ios';
    fullscreenNewTab.hidden = kind !== 'newtab';
    fullscreenToggle.setAttribute('aria-expanded', String(!!kind));
    clearTimeout(fullscreenNoticeTimer);
    if (kind === 'ios') fullscreenNoticeTimer = setTimeout(() => showFullscreenNotice(), 4000);   // 아이폰 안내 4초 뒤 사라짐
  }
  let fullscreenNoticeTimer = 0;
  // 전체화면 스위치 3개 (팀장·사용자 2026-11-30 "우선 테스트, 출시 때 사이트별로"): 기본 모두 켬, 사이트판은 Platform.fullscreen = {...}로 끔 (출시팀 fullscreen.md 표)
  const FS = Object.assign({ fullscreenButton: true, iosHomeHint: true, openNewWindow: true }, Platform.fullscreen);
  async function toggleFullscreen() {
    if (!FS.fullscreenButton || fullscreenBusy || G.scene === 'ad' || R3D.lost) return;
    if (!fullscreenNotice.hidden) return showFullscreenNotice();
    const root = document.documentElement;
    const request = root.requestFullscreen || root.webkitRequestFullscreen;
    if (!request) return showFullscreenNotice(FS.iosHomeHint && /iPhone|iPod|iPad/.test(navigator.userAgent) ? 'ios' : FS.openNewWindow && window.self !== window.top ? 'newtab' : '');
    fullscreenBusy = true;
    try {
      if (isFullscreen()) {
        const exit = document.exitFullscreen || document.webkitExitFullscreen;
        await exit?.call(document);
      } else {
        await request.call(root);
        if (coarse || G.touchUI || /Android|iPhone|iPod/.test(navigator.userAgent)) {
          try { await screen.orientation?.lock?.('landscape'); } catch {}
        }
      }
    } catch {
      if (FS.openNewWindow && !isFullscreen() && window.self !== window.top) showFullscreenNotice('newtab');
    } finally {
      fullscreenBusy = false;
      syncFullscreen();
    }
  }
  if (FS.fullscreenButton) {
    fullscreenToggle.addEventListener('click', e => {
      if (e.detail > 0) fullscreenToggle.blur();
      return toggleFullscreen();
    });
    fullscreenNewTab.addEventListener('click', () => window.open(location.href, '_blank', 'noopener'));
    document.addEventListener('fullscreenchange', syncFullscreen);
    document.addEventListener('webkitfullscreenchange', syncFullscreen);
    cv.addEventListener('pointerdown', () => {
      if (!fullscreenNotice.hidden) showFullscreenNotice();
    });
    syncFullscreen();
  }

  const GAME_KEYS = ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyJ', 'KeyK', 'KeyL', 'Semicolon', 'Escape', 'Enter'];
  window.addEventListener('keydown', e => {
    if (FS.fullscreenButton && e.code === 'KeyF' && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      if (!e.repeat) toggleFullscreen();
      return;
    }
    if (FS.fullscreenButton && e.code === 'Escape' && !fullscreenNotice.hidden) {
      showFullscreenNotice();
      return;
    }
    if ((e.target === fullscreenToggle || e.target === fullscreenNewTab) && (e.code === 'Enter' || e.code === 'Space')) return;
    if (GAME_KEYS.includes(e.code)) e.preventDefault();   // 페이지 스크롤 막기
    if (R3D.lost || G.scene === 'ad' || portrait()) return;
    AUDIO.unlock();
    if (G.scene === 'play') {
      if (e.code === 'Escape' && !e.repeat) {
        if (G.surrenderOpen) action('surrender:no');
        else setPause(!G.paused);
      } else if (G.surrenderOpen && e.code === 'Enter' && !e.repeat) action('surrender:yes');
      if (!acceptsCombatInput() || e.code === 'Escape') return;
    }
    if (acceptsCombatInput() && GAME_KEYS.includes(e.code)) playerActivity = true;
    if ((e.code === 'KeyJ' || e.code === 'KeyK') && (e.repeat || normalAttackLocked())) return;
    keys.add(e.code);
    if (e.repeat) return;
    if (acceptsCombatInput() && moveKeys[e.code]) {
      readMove();
      const length = Math.hypot(input.mx, input.my);
      if (length) moveTap(input.mx / length, input.my / length, e.timeStamp / 1000);
    }
    if (e.code === 'Escape') {   // 설정 창은 ESC로만 (사용자 "세팅창 esc 누르기전까지 나오지 않게해", 2026-11-25) — P는 스킬 키 L·; 옆이라 뺐어요
      if (['select', 'mode', 'map', 'teamSetup'].includes(G.scene)) return action('back');
    }
    const ok = e.code === 'Enter' || e.code === 'Space';
    // 한 번 누른 키가 다음 화면까지 이어서 눌리지 않게 화면마다 하나만 처리해요
    if (G.scene === 'play' && G.itemPick) {
      const card = { Digit1: 0, Digit2: 1, Digit3: 2, Numpad1: 0, Numpad2: 1, Numpad3: 2 }[e.code];
      if (card != null) return chooseItemCard(card);
    }
    if (G.scene === 'play') {   // [제안] L = 1번 스킬 · ; = 2번 스킬 · Space = 무적 (ESC·P = 일시정지)
      if (!G.paused) { if (e.code === 'KeyL') localActs.push({ k: 'skill', n: 1, target: cursorTarget() }); if (e.code === 'Semicolon') localActs.push({ k: 'skill', n: 2, target: cursorTarget() }); if (e.code === 'Space') localActs.push({ k: 'invuln' }); }
      if (e.code === 'KeyJ') buf.melee = 0.1; if (e.code === 'KeyK') buf.ranged = 0.1;
    }
    else if (G.scene === 'title') { if (ok) action('start'); }
    else if (G.scene === 'mode') {
      const dir = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 }[e.code];
      if (dir) G.modeFocus = G.modeFocus === 'teamAi' ? 'ai' : 'teamAi';
      if (ok) action('mode:' + (G.modeFocus || 'ai'));
    }
    else if (G.scene === 'teamSetup') {
      const s = G.setup;
      if ({ ArrowLeft: 1, ArrowRight: 1, KeyA: 1, KeyD: 1 }[e.code]) s.size = s.size === 2 ? 3 : 2;
      if ({ ArrowUp: 1, ArrowDown: 1, KeyW: 1, KeyS: 1 }[e.code]) s.style = s.style === 'sim' ? 'alt' : 'sim';
      if (ok) action('team:next');
      if (e.code === 'Escape') action('back');
    }
    else if (G.scene === 'map') {
      const dir = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 }[e.code];
      if (dir) focusMap(G.mapFocus + dir);
      if (ok) action('map:' + G.mapFocus);
    }
    else if (G.scene === 'select') {
      const mv = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -5, ArrowDown: 5, KeyA: -1, KeyD: 1, KeyW: -5, KeyS: 5 }[e.code];
      if (mv) { G.sel = clamp(G.sel + mv, 0, COUNTRIES.length - 1); scrollToSel(); }
      if (ok) action('confirm');
    } else if (G.scene === 'result' && G.result.t > 0.6) { if (ok) action('restart'); if (e.code === 'Escape') action('quit'); }
  });
  window.addEventListener('keyup', e => keys.delete(e.code));
  function releaseFocusInput() { clearInput(); mouse.on = false; }
  window.addEventListener('blur', releaseFocusInput);
  document.addEventListener('visibilitychange', () => {
    if (G.scene === 'play') {
      if (document.hidden) G.run.hiddenAt = performance.now();
      else {
        checkHiddenForfeit(G.run);
        G.run.hiddenAt = null;
      }
    }
    if (document.hidden) releaseFocusInput();
  });

  function readMove() {
    let x = 0, y = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) x--; if (keys.has('KeyD') || keys.has('ArrowRight')) x++;
    if (keys.has('KeyW') || keys.has('ArrowUp')) y--; if (keys.has('KeyS') || keys.has('ArrowDown')) y++;
    if (joy.id != null) { x = joy.x; y = joy.y; }
    const d = Math.hypot(x, y);
    if (d > 1) { x /= d; y /= d; }
    input.mx = Math.abs(x) < .12 ? 0 : x; input.my = Math.abs(y) < .12 ? 0 : y;
    if (input.mx || input.my) moveTo = null;   // 조이스틱·키를 쓰면 톡 이동 취소
    else if (moveTo && G.hero) { const dx = moveTo.x - G.hero.x, dy = moveTo.y - G.hero.y, d = Math.hypot(dx, dy); if (d < 6) moveTo = null; else { input.mx = dx / d; input.my = dy / d; } }   // 도착하면 멈춰요
  }

  function readLocalCmd(h, frozen) {
    if (G.paused) { h.cmd = newCmd(); return; }
    const cmd = h.cmd;
    cmd.aimX = mouse.on && !G.touchUI ? mouse.gx : null;
    cmd.aimY = mouse.on && !G.touchUI ? mouse.gy : null;
    cmd.acts = localActs; localActs = [];
    if (frozen) return;
    readMove();
    cmd.mx = input.mx; cmd.my = input.my;
    const stickOn = rstick.id != null && Math.hypot(rstick.x, rstick.y) > .3 && !arrowHeld();   // 화살표를 누르는 동안 손잡이 자동 쏘기 멈춤
    cmd.melee = input.melee || input.mMelee || keys.has('KeyJ') || buf.melee > 0;
    cmd.ranged = input.ranged || input.mRanged || keys.has('KeyK') || buf.ranged > 0 || stickOn;
  }
  const hasCmdAim = h => h.cmd.aimX != null && h.cmd.aimY != null;
  const localStick = h => h.ctrl === 'local' && rstick.id != null && Math.hypot(rstick.x, rstick.y) > .3;

  function setPause(p) {
    if (G.scene !== 'play' || G.paused === p) return;
    G.paused = p;
    G.langOpen = G.surrenderOpen = false;
    clearInput();
  }

  // ---------- 버튼 동작 ----------
  function action(id) {
    if (id === 'sound') { settings.sound = !settings.sound; AUDIO.enabled = settings.sound; return saveSettings(); }
    if (id === 'shake') { settings.shake = !settings.shake; return saveSettings(); }
    if (id === 'flash') { settings.flash = !settings.flash; return saveSettings(); }
    if (id === 'lang') { G.langOpen = !G.langOpen; return; }
    if (id.startsWith('lang:')) { I18N.set(id.slice(5)); langPick = I18N.lang; store.set('langPick', langPick); G.langOpen = false; return; }   // 고른 언어가 모든 화면에 우선 (GDD 0-6)
    switch (G.scene) {
      case 'title':
        if (id === 'start') G.scene = 'mode';
        break;
      case 'mode':
        if (id === 'back') G.scene = 'title';
        if (id === 'mode:ai') { G.setup = { mode: 'ai', size: 1, style: 'sim' }; G.scene = 'select'; G.sel = Math.max(0, COUNTRIES.findIndex(c => c.key === lastCountry)); scrollToSel(); }
        if (id === 'mode:teamAi') { G.setup = { mode: 'teamAi', size: G.setup?.size > 1 ? G.setup.size : 2, style: G.setup?.style || 'sim', tempAllies: true }; G.scene = 'teamSetup'; }
        break;
      case 'teamSetup':   // 팀전 설정 (GDD 2-5 "경기 설정 화면에 고르는 칸"): 인원 2대2/3대3 · 동시/교대
        if (id === 'back') G.scene = 'mode';
        if (id.startsWith('team:size:')) G.setup.size = +id.slice(10);
        if (id.startsWith('team:style:')) G.setup.style = id.slice(11);
        if (id === 'team:next') { G.scene = 'select'; G.sel = Math.max(0, COUNTRIES.findIndex(c => c.key === lastCountry)); scrollToSel(); }
        break;
      case 'select':
        if (id === 'back') G.scene = G.setup?.mode === 'teamAi' ? 'teamSetup' : 'mode';
        if (id.startsWith('card:')) { const i = +id.slice(5); if (i === G.sel && G.touchUI) action('confirm'); else G.sel = i; }
        if (id === 'confirm') {
          lastCountry = COUNTRIES[G.sel].key; store.set('lastCountry', lastCountry);
          G.scene = 'map';
          G.mapDeadline = performance.now() + 10000;
          focusMap(G.sel);
        }
        break;
      case 'map':
        if (id === 'back') G.scene = 'select';
        if (id.startsWith('map:')) {
          const player = COUNTRIES[G.sel], map = COUNTRIES[+id.slice(4)];
          if (map) loadMatch(buildRoster(player), map);
        }
        break;
      case 'play':
        if (id.startsWith('boost:') && acceptsCombatInput()) chooseItemCard(+id.slice(6));
        if (id === 'pause') setPause(!G.paused);
        if (id === 'resume') setPause(false);
        if (id === 'surrender' && G.paused) { G.surrenderOpen = true; G.langOpen = false; }
        if (id === 'surrender:no') G.surrenderOpen = false;
        if (id === 'surrender:yes' && G.surrenderOpen) finishMatch(1);
        break;
      case 'result':
        if (id === 'restart' || id === 'quit') leaveResult(id === 'restart');
        break;
    }
  }

  // ---------- 광고 (monetization.md) ----------
  // 광고 공통: 들어가기 전 입력 풀고 소리 끄기 → 실패·예외·응답 없음도 처리 → 끝나면 꼭 소리·입력 복구
  const AD_TIMEOUT = 90000;   // 광고가 끝 신호를 안 보내면 90초 뒤 포기하고 돌아와요
  async function runAd(call) {
    G.scene = 'ad';
    clearInput();
    AUDIO.setAdMute(true);
    let active = true, timeout;
    try {
      await Promise.race([
        Promise.resolve().then(() => call(() => { if (active) AUDIO.setAdMute(true); })),
        new Promise(resolve => { timeout = setTimeout(resolve, AD_TIMEOUT); })
      ]);
    } catch (err) {
      console.warn('[ad] 실패 → 광고 없이 진행', err);
    } finally {
      active = false;
      clearTimeout(timeout);
      AUDIO.setAdMute(false);
      clearInput();
    }
  }

  // ---------- 전투 ----------
  function targetsOf(owner) {
    const team = isTeamMatch();   // 팀전은 같은 팀끼리도 맞아요 (GDD 2-9-2)
    return G.fighters.filter(f => (team ? f !== owner : f.team !== owner.team) && !f.dead && !f.entering)
      .concat(G.structures.filter(s => !s.dead));
  }

  // First contact with a circular footprint along a finite segment.
  function circleContact(x, y, dx, dy, target, padding = 0) {
    const ox = x - target.x, oy = y - target.y, r = target.r + padding;
    const c = ox * ox + oy * oy - r * r, dot = ox * dx + oy * dy;
    if (c <= 0) return dot < 0 || c < -.01 ? 0 : Infinity;
    const length2 = dx * dx + dy * dy, disc = dot * dot - length2 * c;
    if (dot >= 0 || disc < 0 || !length2) return Infinity;
    const t = (-dot - Math.sqrt(disc)) / length2;
    return t <= 1 ? t : Infinity;
  }

  function structureOnLine(x, y, tx, ty, padding = 0) {
    let first = null, best = Infinity;
    for (const s of G.structures) {
      if (s.dead) continue;
      const t = circleContact(x, y, tx - x, ty - y, s, padding);
      if (t < best) { best = t; first = s; }
    }
    return first;
  }

  function moveFighter(h, dx, dy, slide = false) {
    let clear = true;
    // Walk along the tangent after contact, then check it against the other structures.
    for (let i = 0; i < (slide ? 2 : 1); i++) {
      const s = structureOnLine(h.x, h.y, h.x + dx, h.y + dy, h.r);
      if (!s) { h.x += dx; h.y += dy; break; }
      const t = circleContact(h.x, h.y, dx, dy, s, h.r);
      h.x += dx * t; h.y += dy * t;
      const nx = h.x - s.x, ny = h.y - s.y, radius = Math.hypot(nx, ny) || 1;
      const radial = (dx * nx + dy * ny) / (radius * radius);
      h.x = s.x + nx / radius * (s.r + h.r + .001);
      h.y = s.y + ny / radius * (s.r + h.r + .001);
      dx = (dx - nx * radial) * (1 - t);
      dy = (dy - ny * radial) * (1 - t);
      clear = false;
    }
    return clear;
  }
  const fighterProtected = f => f.inv > 0 || f.skillT > 0 || castInvulnerable(f);
  function aimAt(maxAngle, x, y) {
    const h = G.hero; let bestA = null, bd = Infinity;
    for (const a of targetsOf(G.hero)) {
      if (a.entering && !inFloor(a)) continue;
      const dx = a.x - x, dy = a.y - y, d = Math.hypot(dx, dy);
      const ang = Math.acos(clamp((dx * h.dir.x + dy * h.dir.y) / (d || 1), -1, 1));
      if (ang <= maxAngle && d < bd) { bd = d; bestA = a; }
    }
    return bestA;
  }
  const atkMul = () => G.run.itemMods?.atk ?? 1;
  const atkSpd = () => (G.hero.boostT > 0 ? BAL.INVULN_ATK_SPEED : 1) / (G.run.itemMods?.cooldown ?? 1);   // 무적 중 공격 속도 2.5배
  function melee() {
    const h = G.hero;
    const { riderX: x = h.x, riderY: y = h.y } = h.skillBattery?.mount() ?? {};
    const near = hasCmdAim(h) || (h.ctrl === 'local' && mArrow.id != null && mArrow.dir) ? null : aimAt(Math.PI, x, y);  // 폰·키보드: 가까운 적 쪽으로 몸을 돌려 쳐요 (마우스는 커서 쪽)
    if (h.ctrl === 'local' && mArrow.id != null && mArrow.dir) h.dir = { x: mArrow.dir.x, y: mArrow.dir.y };   // 폰 → 치기 화살표를 끌면 끈 방향 (GDD 0-18)
    if (near && Math.hypot(near.x - x, near.y - y) < meleeRange() + 40) { const d = Math.hypot(near.x - x, near.y - y) || 1; h.dir = { x: (near.x - x) / d, y: (near.y - y) / d }; }
    h.meleeCd = BAL.MELEE_CD / atkSpd(); h.atkT = 0;
    // 휘두르기 3단계: 예비동작 0.07 → 스윙 0.09 → 마무리 0.12 (피해는 스윙이 시작될 때)
    h.swing = { t: 0, ang: Math.atan2(h.dir.y, h.dir.x), hit: false };
    const swing = h.swing;
    if (h.boostT > 0 && !reduceMotion && BASIC_TRAIL) for (const [dl, al] of [[.04, .4], [.08, .2]]) after(dl, () => {
      if (h.swing === swing) {
        const ride = h.skillBattery?.mount();
        basicFx('boostSlash', ride?.riderX ?? h.x, ride?.riderY ?? h.y, .12, { a: swing.ang, al }, h);
      }
    }, swing);
    AUDIO.play('swing');
  }
  const SWING = { wind: 0.07, strike: 0.09, follow: 0.12 };
  // 무기별 타격 (GPT 타격 리뷰 review-2, 사용자 "11개 다해"):
  //   hitK = 스윙 중 무기 끝이 표적에 닿는 지점(0~1) → 피해·궤적 정점·코어·피격음을 이 한 프레임에 모아요
  //   stop = 히트스톱(초), snd = 피격음, kick = 큰 명중 카메라 킥
  const WP = {
    slash: { hitK: .2, stop: .034, snd: 'impSlash' }, bigslash: { hitK: .22, stop: .046, snd: 'impSlash', kick: true },
    thrust: { hitK: .4, stop: .026, snd: 'impThrust' }, rapid: { hitK: .4, stop: .026, snd: 'impThrust' },
    smash: { hitK: .45, stop: .05, snd: 'impSmash', dust: true }, spin: { hitK: .25, stop: .03, snd: 'impSlash' },
  };
  const WP_GUN = { hitK: .4, stop: .035, snd: 'impThrust', gun: true };   // 총검 (style-guide "미국 공격 고치기"): 멈춤 0.035초 + 1.5px 흔들림
  const wp = (h = G.hero) => (FX.GUN[h.country.key] ? WP_GUN : WP[h.country.melee] || WP.slash);
  function meleeStrike() {
    const h = G.hero, st = h.st, sw = h.swing, P = wp(h);
    const { riderX: x = h.x, riderY: y = h.y } = h.skillBattery?.mount() ?? {};
    const dmg = st.melee * atkMul(), ang0 = sw.ang;
    const mk = h.country.melee, life = FX.meleeTime(mk);
    // 궤적은 가장 강한 칸(6칸 중 3번째)이 명중 프레임에 보이게 그 칸부터 재생해요
    if (P.gun) { const tp = weaponTip(ang0, 12, h); basicFx('bayonet', tp.x, tp.y, .06, { h0: h.y - tp.y, a: ang0 }, h); }   // 총검 끝 흰 짧은 섬광
    else G.fx.push({ kind: 'melee', owner: h, m: mk, x: x + Math.cos(ang0) * 6, y: y - 26 + Math.sin(ang0) * 4, h0: 26 - Math.sin(ang0) * 4, a: ang0, t: mk === 'spin' || mk === 'rapid' ? 0 : life * 2 / 6, life });
    const hits = [];
    for (const a of targetsOf(G.hero)) {
      const dx = a.x - x, dy = a.y - y, d = Math.hypot(dx, dy);
      if (a.dead || d > meleeRange() + a.r ||
          (a.type === 'hero' && structureOnLine(x, y, a.x, a.y))) continue;
      let da = Math.abs(Math.atan2(dy, dx) - ang0); if (da > Math.PI) da = Math.PI * 2 - da;
      if (d < a.r + 10 || da <= TEMP.MELEE_ARC / 2) hits.push({ a, d, nx: dx / (d || 1), ny: dy / (d || 1) });
    }
    // 근거리 3타 (사용자 2026-12-08): 휘두를 때마다 셈 — 허공을 쳐도, 사이에 원거리 공격을 해도 이어져요. 시간 제한 없음
    //   3번째 휘두르기 = 마무리 타(맞으면 기절 + 파편 1.2배 + 금속 꼬리) → 다시 1타부터. 라운드가 바뀌면 새로 (newFighter)
    h.combo = (h.combo || 0) % 3 + 1;
    const finisher = h.combo === 3;
    if (!hits.length) return;   // 헛스윙: 히트스톱 없음 (그래도 횟수는 셌어요)
    hits.sort((p, q) => p.d - q.d);
    hits.forEach((o, i) => {
      const main = i === 0;   // 대표 표적 하나만 강한 코어, 나머지는 반쯤
      damage(o.a, dmg, o.nx, o.ny, true, { owner: h, main, finisher, comboStun: finisher });   // 3타째 = 기절 (GDD 3절)
    });
    const t0 = hits[0];
    // 히트스톱: 한 번만, 무기별 차등 · 보스 결정타는 길게 + 잠깐 느리게
    G.hitstop = P.stop;
    if (P.gun && settings.shake) G.shake = Math.max(G.shake, 1.5);
    // 카메라 킥 (리뷰 9): 큰 베기·보스급만, 공격축으로 2px 밀었다 돌아와요 (흔들림 끄기 존중은 그릴 때)
    if (P.kick) G.kick = { x: t0.nx, y: t0.ny, t: 0 };
    // 내려찍기 (리뷰 8): 바닥에 납작한 고리 + 회갈색 먼지
    if (P.dust) {
      const gx = h.x + Math.cos(ang0) * 34, gy = h.y + Math.sin(ang0) * 18;
      G.fx.push({ kind: 'groundRing', x: gx, y: gy, t: 0, life: .12 });
      for (let i = 0; i < 4 && G.parts.length < 150; i++) { const an = Math.PI + (i / 3) * Math.PI; G.parts.push({ x: gx, y: gy, vx: Math.cos(an) * 40, vy: Math.sin(an) * 14 - 10, life: .14, t: 0, color: '#B1A599', s: 2 }); }
    }
    AUDIO.play(P.snd);
    if (finisher) later(() => AUDIO.play('tink'), 30);
  }
  function addBasicShot(shot, h = G.hero) {
    const { split, pierce } = h.itemMods;
    const card = ITEM_CARD.effects.split;
    const angle = Math.atan2(shot.vy, shot.vx), speed = Math.hypot(shot.vx, shot.vy);
    shot.owner = h;
    if (split) shot.dmg *= card.damage;
    for (let side = -split; side <= split; side++) {
      const a = angle + side * card.angle;
      const s = side ? { ...shot, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed } : shot;
      if (side && shot.hits) s.hits = new Set();
      if (pierce) { s.pierce = pierce; s.pierced = new Set(); }
      G.shots.push(s);
    }
  }

  function ranged() {
    const h = G.hero, st = h.st;
    const sOn = localStick(h);   // 폰 손잡이: 민 방향 그대로
    const { riderX: x = h.x, riderY: y = h.y } = h.skillBattery?.mount() ?? {};
    const tgt = hasCmdAim(h) || sOn ? null : aimAt(Math.PI * 75 / 180, x, y);
    let dx = h.dir.x, dy = h.dir.y;
    if (sOn) { const l = Math.hypot(rstick.x, rstick.y); dx = rstick.x / l; dy = rstick.y / l; if (Math.abs(dx) > .2) h.dir = { x: dx, y: dy }; }
    if (tgt) { const d = Math.hypot(tgt.x - x, tgt.y - y) || 1; dx = (tgt.x - x) / d; dy = (tgt.y - y) / d; if (Math.abs(dx) > .2) h.dir = { x: dx, y: dy }; }
    h.rangedCd = BAL.RANGED_CD / atkSpd(); h.atkT = 0.18; h.rangedT = 0.35; h.aimShot = Math.atan2(dy, dx); h.shotT = G.combatT;
    const rk = h.country.ranged;
    const quake = rk === 'quake', sp = quake ? TEMP.SHOT_SPEED * .75 : TEMP.SHOT_SPEED;
    if (rk === 'arrow') { const T = clamp(BAL.RANGED_CD / atkSpd() * .5, .05, .10); h.bowM = { t: 0, T, ang: Math.atan2(dy, dx), dx, dy, boost: h.boostT > 0, dmg: st.ranged * atkMul() }; return; }   // 한국 활 (style-guide "한국 활 당기기"): 당기기 0.10초(연사면 간격 × 0.5, 최소 0.05) → 놓기
    if (THROW_ANIM[rk]) { h.throwM = { t: 0, ang: Math.atan2(dy, dx), dx, dy, kind: rk, k: h.boostT > 0 ? BAL.INVULN_ATK_SPEED : 1, boost: h.boostT > 0, dmg: st.ranged * atkMul(), hist: [], arc: [] }; h.handEmpty = false; return; }   // 창·도끼 (사용자 "창, 도끼만 바꿔"): 젖히기 → 놓기, 탄은 놓는 순간
    const tip = weaponTip(Math.atan2(dy, dx), 0, h);   // 무기 끝 (style-guide "원거리 공격 동작"): 판정 자리는 그대로, 그림만 무기 끝에서 출발
    addBasicShot(fromTip({ boost: h.boostT > 0, kind: rk, x: h.x + dx * (quake ? 24 : 16), y: h.y + dy * (quake ? 24 : 16), vx: dx * sp, vy: dy * sp, dmg: st.ranged * atkMul(), life: quake ? QUAKE.life : 1.6, age: 0, hits: rk === 'boomerang' || quake ? new Set() : null }, tip, quake, h), h);
    if (quake) {   // 체코 (사용자 확정): 도리깨를 내리쳐 땅을 따라 은빛 충격파 — 칼은 손에, 내려찍기 궤적·바닥음
      G.fx.push({ kind: 'melee', owner: h, m: 'smash', x: h.x + dx * 6, y: h.y - 26 + dy * 4, h0: 26 - dy * 4, a: Math.atan2(dy, dx), t: 0, life: FX.meleeTime('smash') });
      AUDIO.play('impSmash'); if (settings.shake) G.shake = Math.max(G.shake, 1.5);
    }
    if (rk === 'water') G.fx.push({ kind: 'splash', x: h.x + dx * 18, y: h.y - 24 + dy * 8, t: 0, life: 0.2 });
    if (rk === 'wave') { AUDIO.play('swing'); G.fx.push({ kind: 'melee', owner: h, m: h.country.melee === 'bigslash' ? 'bigslash' : 'slash', x: h.x + dx * 6, y: h.y - 26 + dy * 4, h0: 26 - dy * 4, a: Math.atan2(dy, dx), t: 0, life: FX.meleeTime('slash') * .8 }); }   // 검기: 칼을 휘두르는 궤적 + 검기
    if (FX.GUN[h.country.key]) {   // 총구에서 번쩍 (미국 하늘 별 · 핀란드 금 불꽃 + 연기) · 핀란드는 탄피가 옆으로 튀어 떨어져요
      G.fx.push({ kind: 'muzzle', owner: h, key: h.country.key, x: tip.x, y: tip.y, h0: h.y - tip.y, a: Math.atan2(dy, dx), t: 0, life: 0.4 });
      if (h.country.key === 'finland') basicFx('casing', tip.x - dx * 14, tip.y, .4, { h0: h.y - tip.y, side: dx >= 0 ? -1 : 1 }, h);
    }
    AUDIO.play('attack');
  }
  // 나라별 고유 스킬 피해는 대전 기본 피해에 장수의 힘 배율을 적용해요.
  const SKB = { ...BAL.SKILL, DMG: DUEL.BASE.skill }, LINK_DMG = .3;
  // 그림의 기준 치수. 팝·회전·페이드는 연출이므로 범위를 바꾸지 않아요.
  const RANGE = {
    zone: SKB.ZONE_D * 1.4 / 2, zonePulse: SKB.ZONE_D / 2, ringTravelExtra: 10, ringOuter: 8, ringInner: 14,
    zoneEdgeRatio: .7, ring6Ratio: .8,
    area: SKB.AREA_R * 2.1 / 2, pull: SKB.AREA_R, cone: SKB.AREA_R * 2,
    fear: SKB.AREA_R * 1.3, phalanxLength: 200, phalanxWidth: 130 / 2,
    dash: 86 / 2, dashInv: 110 / 2, blink: 45 / 2, crack: 90 / 2,
    leap: 190 / 2, endSmash: 72 / 2, iai: 130 / 2, turtle: 24,
    spinMove: 108 / 2, orbit: 85, pole: SKB.AREA_R * 1.6,
    grow: SKB.AREA_R * .75, twoRingsInner: SKB.AREA_R * .55, twoRingsOuter: SKB.AREA_R,
    widen: [50, 95, 140], widenArt: 300 / 2, roar: SKB.AREA_R * 1.1, chain3: 220 / 2, chainDash: 22,
    corners: 34, trapBurst: 50, javelin3: 76 / 2, arcs8: 78,
    cannonSmall: 110 / 2, cannonBig: 110 * 1.5 / 2 * 1.5,   // 6차 확정 9b3fc6e: 천자총통 큰 탄 그림·판정 1.5배 (82.5 → 123.75)
    projectile: 48 / 2, bigBoomer: 1.1, bigLast: 1.6,
    axe: 30 * 1.5 / 2, seed: 16 * 1.5 / 2, print: 20 * 1.5 / 2,
  };
  const zoneRadius = id => RANGE.zone * skillSizeRatio(id);
  const zoneCenter = (x, y) => {
    const f = FIELD.floor;
    return [clamp(x, f.x0 + 40, f.x1 - 40), clamp(y, f.y0 + 30, f.y1 - 10)];
  };
  const dashRadius = k => RANGE[k === 'dashInv' || k === 'turtle' || k === 'blink' ? k : 'dash'];
  const shotRadius = shot => RANGE.projectile * (shot.big || 1);
  function onSkillFloor({ x, y }) {
    const f = FIELD.floor;
    return x >= f.x0 && x <= f.x1 && y >= f.y0 && y <= f.y1;
  }
  const BARRAGE_SHOT = { wave: 'wave', beam: 'beam', boomerang: 'boomerang', axe: 'axe', sling: 'sling', bullet: 'bullet', arrow: 'arrow' };   // 쏘는 무기 나라는 그 탄, 칼·창 나라는 빛줄기
  const skillOf = (c, n) => (n === 2 ? c.skill2 : c.skill);
  // 남은 횟수: 1번·2번 각각 5번 (BAL.SKILL_SHARED면 합쳐서 5번 — 1번 칸 하나를 같이 써요)
  const sLeft = (n, h = G.hero) => {
    const slot = BAL.SKILL_SHARED ? 1 : n;
    return h.skillsLeft[slot] + h.itemSkills[slot];
  };
  // 무적 (좌·우 동시 / Space / 무적 버튼): 0.5초, 라운드마다 2번 — 고유 스킬과 따로 (사용자 결정 2026-11-25)
  function useInvuln() {
    const r = G.run, h = G.hero;
    if (!r || r.invuln <= 0 || h.dead || h.skillT > 0) return;
    h.invuln = --r.invuln; h.skillT = BAL.SKILL_TIME; h.boostT = BAL.SKILL_TIME;   // 무적 2초 + 그동안 공격 속도 2.5배 (GDD 0-15, 2026-11-26)
    if (settings.shake) G.shake = Math.max(G.shake, 2);
    AUDIO.play('revive');
    const { no, key, lang, invShout } = G.country;
    AUDIO.voice(`assets/sound/shout/${String(no).padStart(2, '0')}-${key}-inv.mp3`);
    G.msgs = G.msgs.filter(m => !m.shout || m.owner !== h);
    G.msgs.push({ text: invShout, t: 1.2, life0: 1.2, shout: true, owner: h, rtl: lang === 'he' });
  }
  // n = 1: 나라별 고유 스킬 (우클릭 2번 / L / 스킬 버튼) · n = 2: 두 번째 스킬 (좌클릭 2번 / ; ) — 기획팀 설계 중이라 자리만
  // 횟수: 1번·2번 합쳐 한 판에 5번 (라운드마다 안 채워져요)
  // ---- 스킬 엔진: 뼈대 5유형 함수 + 나라별 특징 sk.mod (skills-unique.md 60개, 기준 피해 80 × F) ----
  // o = { sk, n(1·2번), dmg(= 80×F), ang, dx, dy, mod }
  // 원 안 외계인 맞히기 → 맞힌 수 (o.test로 거르고, o.each로 맞은 외계인마다 넉백 등)
  function hitCircle(x, y, r, dmg, o = {}) {
    const source = activeSkill;
    if (source?.type === 'area') extendAreaBody(source);
    const blast = source && (source.type === 'area' || source.type === 'zone');
    const motion = SKILL_MOTION[source?.id];
    const moving = source?.id === 'spain-2' || source?.id === 'poland-2' || source?.id === 'usa-2';
    const contacts = motion === 'charge' || (motion === 'wave' && !o.motionQuiet) ? [] : null;
    if (motion && !moving && !contacts && !o.motionQuiet) motionImpact(source, x, y, r, { angle: o.motionAngle });
    if (blast && !o.periodic && !o.skip) skillBlast(source, x, y, r);
    let n = 0;
    for (const a of targetsOf(G.hero)) {
      if (a.dead || fighterProtected(a) || a.entering || !onSkillFloor(a) || (o.skip && o.skip.has(a))) continue;
      const ex = a.x - x, ey = a.y - y, d = Math.hypot(ex, ey) || 1;
      if (d < r + a.r * .5 && (!o.test || o.test(a, ex, ey, d))) {
        if (dmg > 0) contacts?.push({ x: a.x, y: a.y });
        n++; if (o.skip) o.skip.add(a);
        if (dmg > 0 && source?.id === 'usa-2') motionImpact(source, a.x, a.y, 30, { contact: true });
        if (dmg > 0 && motion === 'wave' && (moving || !contacts)) {
          motionImpact(source, a.x, a.y, 22, { contact: true });
        }
        if (dmg > 0) damage(a, dmg, o.dx != null ? o.dx : ex / d, o.dy != null ? o.dy : ey / d, o.heavy !== false, { finisher: true, main: o.main, skill: !o.basicCannon, basicCannon: o.basicCannon, knock: o.knock, turtle: o.turtle, afterPart: o.afterPart, afterX: x, afterY: y, afterZone: o.afterZone, periodic: o.periodic });
        if (o.each) o.each(a, ex / d, ey / d, d);
        if (dmg <= 0 || !source) continue;
        if (blast && !o.periodic) {
          if (o.skip && n === 1) skillBlast(source, x, y, r);
          skillRecoil(a, ex / d, ey / d, source.blast?.beat);
        }
        if (source.type === 'barrage' || source.type === 'dash') {
          skillContact(source, a, x, y, ex / d, ey / d, source.last);
        }
      }
    }
    if (contacts && !o.motionQuiet && (!moving || contacts.length && !source.waveLanded)) {
      source.waveLanded = moving;
      motionImpact(source, x, y, r, { angle: o.motionAngle, contacts, wing: o.wing });
      if (motion === 'wave' && !moving) {
        const nearest = nearestWaveDistance({ x, y, r }, contacts);
        for (const a of contacts) {
          const delay = (Math.min(r, Math.hypot(a.x - x, a.y - y)) - nearest) / WAVE_SPEED;
          motionImpact(source, a.x, a.y, 22, { contact: true, delay });
        }
      }
    }
    return n;
  }
  const distSeg = (px, py, x0, y0, x1, y1) => { const vx = x1 - x0, vy = y1 - y0, L = vx * vx + vy * vy || 1, q = clamp(((px - x0) * vx + (py - y0) * vy) / L, 0, 1); return Math.hypot(px - x0 - vx * q, py - y0 - vy * q); };
  function hitSeg(x0, y0, x1, y1, w, dmg, skip) {
    const length = Math.hypot(x1 - x0, y1 - y0) || 1;
    const dx = (x1 - x0) / length, dy = (y1 - y0) / length;
    const source = activeSkill;
    if (source?.type === 'area') extendAreaBody(source);
    if (source?.id === 'slovakia-1') {
      if (!source.motionStarted) {
        const pose = areaMotionPose(source);
        motionImpact(source, pose.x, pose.y, w, { x0: pose.x0, y0: pose.y0, hitX: x1, hitY: y1 });
      }
    } else motionImpact(source, x1, y1, w, { x0, y0, angle: Math.atan2(dy, dx) });
    let n = 0;
    for (const a of targetsOf(G.hero)) {
      if (a.dead || fighterProtected(a) || a.entering || !onSkillFloor(a) || skip?.has(a) || distSeg(a.x, a.y, x0, y0, x1, y1) >= w + a.r * .5) continue;
      n++;
      skip?.add(a);
      const q = clamp(((a.x - x0) * dx + (a.y - y0) * dy) / length, 0, 1);
      damage(a, dmg, dx, dy, true, { finisher: true, skill: true, afterX: x0 + q * (x1 - x0), afterY: y0 + q * (y1 - y0) });
      if (source?.type === 'dash') {
        skillContact(source, a, x0 + q * (x1 - x0), y0 + q * (y1 - y0), dx, dy);
      }
      if (source?.type === 'area') {
        skillBlast(source, x1, y1, w * 2);
        skillRecoil(a, a.x - x1, a.y - y1, source.blast?.beat);
      }
    }
    return n;
  }
  let activeSkill = null;
  function withSkill(source, fn) {
    const previous = activeSkill;
    activeSkill = source;
    try { return withFighter(source?.hero, fn); } finally { activeSkill = previous; }
  }
  const after = (t, fn, owner) => G.timers.push({ t, fn, owner, source: activeSkill, fighter: G.hero });
  // 슬롯은 종류별로 재사용하며 면역도 같은 슬롯에서 관리해요.
  function applyStatus(a, id, dx = 0, dy = 0, zone = null) {
    if (a.dead || a.type === 'structure' || fighterProtected(a)) return false;
    const effect = AFTER_EFFECT[id], boss = a.type === 'boss';
    const kind = boss && (effect.bossStun || effect.bossStop) ? 'stun' : effect.kind;
    const time = boss ? effect.bossStun ?? effect.bossTime ?? effect.time * (effect.legacy ? 1 : STATUS.BOSS_MUL) : effect.time;
    const power = effect.divisor ? (activeSkill?.hero ?? G.hero).st.F * SKB.DMG * (activeSkill?.itemAtk ?? atkMul()) / effect.divisor / STATUS.DOT_TICK :
      boss ? effect.bossPower ?? (effect.power ?? 0) * (kind === 'mark' ? STATUS.BOSS_MUL : 1) : effect.power ?? 0;
    const slots = a.statuses ??= Object.create(null);
    const slot = slots[kind] ??= { left: 0, immune: 0, power: 0, elapsed: 0, tick: 0, zonePower: 0 };
    if (effect.legacy && effect.zone) {
      if (slot.immune > 0) return false;
      slot.zonePower = Math.max(slot.zonePower, power);
      slot.zoneId = id;
      slot.zoneArt = skillExtra(id, 'after');
      return true;
    }
    if (slot.immune > 0 || (effect.displayOnly && slot.artLeft > 0)) return false;
    if (slot.left > 0 || slot.zone) {
      if (kind === 'dot') slot.left = time;
      if (kind === 'slow' || kind === 'mark' || kind === 'weaken') slot.power = Math.max(slot.power, power);
      return false;
    }
    if (slot.id !== id) {
      slot.id = id;
      slot.art = skillExtra(id, 'after');
    }
    slot.elapsed = 0;
    slot.tick = 0;
    slot.power = power;
    slot.span = slot.left = zone ? 0 : time;
    slot.artLeft = STATUS.ART_MIN;
    slot.zone = zone;
    slot.caster = activeSkill?.hero ?? G.hero;
    slot.deferJump = effect.legacy && ['stun', 'lift', 'fear', 'seal'].includes(kind);
    if (kind === 'knock') {
      if (effect.legacy) {
        // 기존 항해의 바람 경직을 유지해요.
        a.stun = time;
      } else {
        slot.immune = STATUS.IMMUNE;
      }
    }
    if (effect.displayOnly) slot.immune = STATUS.IMMUNE;
    if (kind === 'lift' && effect.legacy && a.kb) a.kb.x = a.kb.y = 0;
    return true;
  }

  function displaceStatus(a, dx, dy, distance) {
    const length = Math.hypot(dx, dy);
    if (!length) return 0;
    const f = FIELD.floor, x = dx / length, y = dy / length;
    const wallX = x > 0 ? f.x1 - a.r * .6 : f.x0 + a.r * .6;
    const wallY = y > 0 ? f.y1 : f.y0 + 10;
    const step = Math.max(0, Math.min(distance, x ? (wallX - a.x) / x : Infinity, y ? (wallY - a.y) / y : Infinity));
    if (a.type === 'structure') return 0;
    const px = a.x, py = a.y;
    moveFighter(a, x * step, y * step);
    return Math.hypot(a.x - px, a.y - py);
  }

  function updateStatus(a, dt) {
    const slots = a.statuses;
    if (!slots) return;
    for (const kind of STATUS_KINDS) {
      const slot = slots[kind];
      if (!slot) continue;
      slot.artLeft = Math.max(0, (slot.artLeft ?? 0) - dt);
      if (kind === 'slow' && slot.zonePower && !G.zones.some(z => z.slow && inStatusZone(a, z))) {
        slot.zonePower = 0;
        if (!slot.zone && slot.left <= 0) slot.immune = STATUS.IMMUNE;
      }
      if (slot.zone) {
        const z = slot.zone;
        if (G.zones.includes(z) && inStatusZone(a, z)) {
          if (kind === 'pull') {
            const dx = z.x - a.x, dy = z.y - a.y;
            displaceStatus(a, dx, dy, Math.min(Math.hypot(dx, dy), slot.power * dt));
          }
          continue;
        }
        slot.zone = null;
        if (!slot.zonePower) slot.immune = STATUS.IMMUNE;
      }
      if (slot.left <= 0) { slot.immune = Math.max(0, slot.immune - dt); continue; }
      // 기존 제어는 이미 시작된 적의 점프가 끝난 뒤부터 진행해요.
      if (a.jump && slot.deferJump) continue;
      const step = Math.min(dt, slot.left);
      slot.left = Math.max(0, slot.left - dt);
      slot.elapsed += step;
      if (kind === 'lift') {
        slot.height = slot.left > 0 ? Math.sin(Math.PI * slot.elapsed / slot.span) * slot.power : 0;
      } else if (kind === 'dot') {
        slot.tick += step;
        while (slot.tick + 1e-9 >= STATUS.DOT_TICK && !a.dead) {
          slot.tick -= STATUS.DOT_TICK;
          damage(a, slot.power * STATUS.DOT_TICK, 0, 0, false, STATUS_DAMAGE);
        }
      }
      if (slot.left === 0 && !slot.zonePower) slot.immune = Math.max(0, STATUS.IMMUNE - (dt - step));
    }
  }

  function inStatusZone(a, z) {
    return z.t >= 0 && z.t < (z.life || SKB.ZONE_TIME) && !a.entering &&
      onSkillFloor(a) && Math.hypot(a.x - z.x, a.y - z.y) < z.r;
  }
  const STATUS_DAMAGE = { status: true };
  const LEGACY_STATUS_TIMERS = ['root', 'mark'];
  function activeStatus(a, kind) {
    const slot = a.statuses?.[kind];
    return slot?.left > 0 ? slot : null;
  }
  // 스킬이 남기는 물체 (박힌 도끼·씨앗·도는 칼날 등): update(dt) → false면 사라져요, draw(at)
  const ent = o => { o.source = activeSkill; G.ents.push(o); };
  // 장수 효과: 이동 속도 배율 · 받는 피해 배율
  function heroSpd() {
    const h = G.hero; let k = G.run.itemMods?.move ?? 1;
    for (const z of G.zones) if (z.source?.hero === h && z.t >= 0 && z.k === 'speedZone' && Math.hypot(h.x - z.x, h.y - z.y) < RANGE.zone) k *= 1.5;   // 뉴질랜드 1
    return k;
  }
  const basicFx = (type, x, y, life, extra, h = G.hero) => G.fx.push({ kind: 'basic', owner: h, type, x, y, t: 0, life, ...extra });
  const cleanHits = new Map(), cleanLingering = new Map();
  const cleanLayers = new Map();
  let cleanId, cleanLayer, cleanTime = 0;

  function withCleanLayer(id, layer, draw) {
    const previousId = cleanId, previousLayer = cleanLayer;
    cleanId = id;
    cleanLayer = layer;
    try { return draw(); } finally { cleanId = previousId; cleanLayer = previousLayer; }
  }

  function cleanHit(id, duration) {
    if (!id) return;
    const start = cleanTime, previous = cleanHits.get(id);
    cleanHits.set(id, { start, dimUntil: start + CLEAN.hitTime,
      end: Math.max(previous?.end ?? start, start + Math.max(CLEAN.hitTime, duration)) });
  }

  function cleanAge(effect) {
    const hit = cleanHits.get(effect.id);
    if (effect.delay && hit && effect.start >= hit.start && effect.start < hit.end) effect.start = hit.end;
    return cleanTime - effect.start;
  }

  function cleanEffect(id, layer, life, delay = layer === 'after' || layer === 'debris') {
    const effect = { id, start: cleanTime, life, delay };
    cleanAge(effect);
    if (id && (layer === 'after' || layer === 'ground')) {
      const key = id + ':' + layer, now = cleanTime;
      const live = (cleanLingering.get(key) || []).filter(e => {
        return cleanAge(e) < e.life && e.fadeAt == null;
      });
      while (live.length >= CLEAN.linger) live.shift().fadeAt = now;
      live.push(effect);
      cleanLingering.set(key, live);
    }
    return effect;
  }

  function cleanFade(effect) {
    if (effect.fadeAt == null) return 1;
    return clamp(1 - (cleanTime - effect.fadeAt) / CLEAN.fadeTime, 0, 1);
  }

  function cleanVisible(effect) {
    return !effect.delay || !(cleanTime < (cleanHits.get(effect.id)?.end ?? 0));
  }

  function flushCleanLayers() {
    for (const entries of cleanLayers.values()) {
      entries.sort((a, b) => b.priority - a.priority);
      // 스킬 주인공과 장수 뒤 원소 기운은 층 수에서 빼요.
      let shown = 0;
      for (const entry of entries) {
        if (entry.essential || entry.priority === CLEAN.priority.auraBack) { entry.draw(); continue; }
        if (shown++ < CLEAN.layers) entry.draw();
      }
    }
    cleanLayers.clear();
  }

  const sfx = (type, x, y, life, extra) => {
    if (type === 'art' && (!extra.playback || extra.playback === 'area')) {
      const seq = skillSequence(extra.img);
      if (seq) life = (extra.seqDelay ?? extra.delay ?? 0) + seq[1] * SKILL_FRAME;
    }
    const effect = { kind: 'skill', type, x, y, t: 0, life, source: activeSkill, ...extra };
    effect.owner ??= effect.source?.hero ?? G.hero;
    const id = extra?.cleanId ?? effect.source?.id;
    const hit = ['skillContact', 'skillBurst', 'koreaHit', 'koreaBlast'].includes(type)
      || (type === 'common' && effect.name === 'skill/seq/common-impact')
      || (type === 'art' && effect.playback === 'barrage' && effect.landed);
    if (hit) {
      // 충격 프레임의 정지와 감속 길이만큼 잔여 효과의 시작을 늦춰요.
      const stop = reduceMotion ? 0 : effect.beat || 0;
      cleanHit(id, (type === 'koreaBlast' ? .36 : life) + (stop ? stop + .15 * .45 : 0));
      // 잔여 효과 시작은 유지하고 hit 그림의 표시 시간만 늘려요.
      if (type === 'skillContact' || type === 'skillBurst') effect.life += SCENE_SKILL.hitFade;
    }
    const layer = type === 'koreaBlast' || effect.flat || (type === 'art' && (effect.z || effect.floor)) ? 'ground'
      : type === 'koreaDebris' ? 'debris'
      : type === 'koreaDust' || type === 'koreaFire' || effect.smoke ? 'after' : null;
    if (layer) effect.clean = cleanEffect(id, layer, life);
    G.fx.push(effect);
    return effect;
  };
  const SKILL_HIT = { speed: 180, distance: 20, height: 15, time: .3 };
  const PULL_SKILLS = new Set(['ireland-1', 'canada-2', 'chile-2']);

  function reactToSkillHit(a, nx, ny, o) {
    const source = activeSkill;
    const seen = source && (source.hitReactions ??= new WeakSet());
    if (seen?.has(a)) return;
    seen?.add(a);
    if (!reduceMotion) a.skillLiftT = SKILL_HIT.time;
    const id = source?.id, effect = AFTER_EFFECT[id];
    if (PULL_SKILLS.has(id)) return;
    let dx = a.x - (o.hitX ?? o.afterX ?? a.x), dy = a.y - (o.hitY ?? o.afterY ?? a.y);
    let distance = o.knock ?? (effect?.kind === 'knock' && !effect.legacy ? effect.power : 0);
    if (effect?.inward) { dx = -dx; dy = -dy; }
    // 기존 속도 기반 효과는 감쇠 곡선의 총 이동 거리(v / drag)로 환산해요.
    if (id === 'portugal-1') {
      dx = nx * effect.power; dy = ny * effect.powerY;
      distance = Math.hypot(dx, dy) / STATUS.KNOCK_DRAG;
    } else if (id === 'germany-1' || id === 'france-2') {
      distance = effect.power / STATUS.KNOCK_DRAG;
    }
    if (!dx && !dy) { dx = nx; dy = ny; }
    if (!dx && !dy) dx = 1;
    const length = Math.hypot(dx, dy);
    const bossMul = a.type === 'boss' ? STATUS.BOSS_MUL : 1;
    distance = Math.max(SKILL_HIT.distance, distance) * bossMul;
    a.skillKnock = { x: dx / length, y: dy / length,
      distance, duration: 2 * distance / SKILL_HIT.speed, age: 0, deferred: o.deferKnock };
    a.kb = null;
  }

  function updateSkillKnock(a, dt) {
    const knock = a.skillKnock;
    if (!knock || knock.deferred) return;
    const p = knock.age / knock.duration;
    knock.age = Math.min(knock.duration, knock.age + dt);
    const q = knock.age / knock.duration;
    // 등감속 이동의 구간 거리. 프레임 길이에 관계없이 전체 이동 거리는 같아요.
    const step = knock.distance * (q - p) * (2 - p - q);
    const moved = displaceStatus(a, knock.x, knock.y, step);
    if (a.jump?.ph === 'air') {
      // 점프 보간이 이번 프레임의 밀림을 덮어쓰지 않도록 경로에도 반영해요.
      const j = a.jump, f = FIELD.floor, dx = moved * knock.x, dy = moved * knock.y;
      j.sx += dx; j.sy += dy;
      j.tx = clamp(j.tx + dx, f.x0 + a.r * .6, f.x1 - a.r * .6);
      j.ty = clamp(j.ty + dy, f.y0 + 10, f.y1);
    }
    if (moved < step || q === 1) a.skillKnock = null;
  }

  // 박힌 도끼 (캐나다 1): 첫 틱만 착지로 옮기고 나머지는 1·1.5·2초에 적용해요.
  function axeEnt(x, y, dmg) {
    const pulse = () => hitCircle(x, y, RANGE.axe, dmg, { heavy: false, main: false });
    pulse();
    let nextTick = 1;
    ent({
      x, y, t: 0,
      update(dt) {
        this.t += dt;
        if (nextTick <= 2 && this.t + 1e-9 >= nextTick) {
          nextTick += .5;
          pulse();
        }
        return this.t + 1e-9 < 2;
      },
    });
  }
  // 씨앗 (뉴질랜드 2): 1초 뒤 작게 터져요
  function seedEnt(x, y, dmg) { let t = 0, done = false; ent({ x, y, t: 0, update(dt) { t += dt; this.t = t; if (t >= 1 && !done) { done = true; hitCircle(x, y, RANGE.seed, dmg, { afterPart: 'seed' }); AUDIO.play('hit'); } return t < 1.05; },
    draw(at) { at(x, y, () => drawProp('newzealand-2', x, y, 0, 0, clamp((1.05 - this.t) / .3, 0, 1))); } }); }
  // 은빛 분신 (콜롬비아 2): 1초 뒤 같은 길을 다시 달려요
  function echoEnt(path, look, dmg) { const sk = new Set(), N = path.length; let t = 0, gT = 0;
    ent({ x: path[0][0], y: path[0][1], update(dt) { t += dt; const [x, y] = path[Math.min(N - 1, Math.floor(t / SKB.DASH_TIME * (N - 1)))]; this.x = x; this.y = y;
      hitCircle(x, y, 32, dmg, { skip: sk }); if ((gT -= dt) <= 0) { gT = NO_AFTER ? .03 : .045; if (!NO_AFTER || AFTER_EXC.clones) G.fx.push({ kind: 'ghost', key: look.key, x, y, cell: look.cell, flip: look.flip, folder: look.folder, t: 0, life: NO_AFTER ? .035 : .15, clone: true, echo: this }); }
      if (t < SKB.DASH_TIME) return true;
      G.fx = G.fx.filter(e => e.echo !== this);
      return false; }, draw() {} }); }
  // 튕기는 도끼 (슬로바키아 2): 맞으면 가까운 다음 외계인으로 (최대 3번)
  function ricochet(a, s) {
    if (s.bounces <= 0) return;
    const nx = targetsOf(G.hero).filter(b => !b.dead && !b.entering && !s.chain.has(b) && onSkillFloor(b) && Math.hypot(b.x - a.x, b.y - a.y) < 240).sort((p, q) => Math.hypot(p.x - a.x, p.y - a.y) - Math.hypot(q.x - a.x, q.y - a.y))[0];
    if (!nx) return;
    const ex = nx.x - a.x, ey = nx.y - a.y, d = Math.hypot(ex, ey) || 1, sp = TEMP.SHOT_SPEED;
    G.shots.push(Object.assign({}, s, { x: a.x, y: a.y, vx: ex / d * sp, vy: ey / d * sp, life: .9, age: 0, bounces: s.bounces - 1, ox: 0, oy: 0, y0: a.y, gy: a.y, ty: a.y - 22, artHit: false, launched: false }));
  }
  // ---- 스킬 시전감 (GDD 0-20, 사용자 "전부 추천대로" 2026-11-27) ----
  // 시험 3개 먼저(한국 1·스위스 1·룩셈부르크 1). 사용자 확인 뒤 나라를 늘려요
  const FEEL_ALL = true;   // 사용자 "57개 스킬에도 넓혀" (2026-11-27) · false면 아래 시험 3개만
  const FEEL = new Set(['korea', 'switzerland', 'luxembourg']);
  const feelOn = (h = activeSkill?.hero ?? G.hero) => FEEL_ALL || FEEL.has(h.country.key);
  // 시간은 style-guide "스킬 시전 동작" 표 (디자인팀 9e253d1)
  const FEEL_T = { BOW_REL: .15, BOW_FLY: .30, BOW_BACK: .10, THROW_PREP: .10, THROW_REL: .15, THROW_BACK: .10, DASH_PREP: .06, DASH_BACK: .12, AREA_PREP: .10, AREA_HIT: .05, AREA_BACK: .10, AIM_PREP: .08 };
  const AREA_AT_HERO = ['orbit', 'spinMove', 'fear', 'phalanx', 'crack', 'pole', 'chain3'];   // 장수 자리에서 터지는 범위 (연결체 없음)
  const flyT = (x0, y0, x1, y1) => clamp(Math.hypot(x1 - x0, y1 - y0) / 900, .15, .35);   // 연결체 비행 = 거리 ÷ 900, 0.15~0.35초
  // 잔상 없애기 (사용자 "전부다 잔상 남기지마", GDD 0-20 3) 8a572da): 분신·길 복제·긁힘·그을림·스킬 탄 꼬리 없음, 효과 본체는 끝에 0.15초 페이드
  const NO_AFTER = true;
  const BASIC_TRAIL = true;   // 평타 공속 잔상과 던지기 호
  const AFTER_EXC = { clones: true };   // 스웨덴 1·콜롬비아 2 분신은 달리는 동안만 표시해요.
  const AFTER = { GHOST_LIFE: .15, GHOST_GAP: .075, GHOST_AL: .18, TRAIL_TAIL: .15 };
  const castStart = (k, dur, ang, ex) => { G.hero.cast = Object.assign({ k, t: 0, dur, ang }, ex); lockNormalAttacks(dur); };
  /*
   * 시전 무적 (모두 입력 즉시 시작)
   * | 유형 | 해제 |
   * | --- | --- |
   * | 돌진 | 달리기와 복귀 종료 |
   * | 범위 | 내려치기와 복귀 종료 (연결체는 별도) |
   * | 연사 | 조준 동작과 연사 종료 |
   * | 설치 | 놓기 동작과 복귀 종료 (비행·설치 효과는 별도) |
   * | 한국 1 | 돌진 도착 0.42초 뒤 |
   * | 한국 2 | 설치 완료 0.10초 |
   *
   * 한국 스킬 (입력 후 게임 시간, E는 거북선 도착)
   * | 스킬 | 시간 | 동작 |
   * | --- | --- | --- |
   * | 거북선 | 0–0.08 / 0.08–0.22 / 0.22–0.28 | 디딤 / 철갑 맞물림 / 제자리 버팀 |
   * | 거북선 | 0.28 / E+0.12 / E+0.30–0.42 | 출발 / 끝 연기 / 복귀 |
   * | 천자총통 | 0–0.10 | 설치 |
   * | 천자총통 | 설치 뒤 0.30초마다, 총 6발 | 둘레 5발 → 중앙 1발 (비행 0.30초) |
   * | 천자총통 | 설치 뒤 1.80–2.10 | 화포 페이드 |
   */
  const skillPoseActive = h => !!(h.cast || h.dash || h.barrage || h.poseFollow || h.attackLock > 0);
  const hidesBasicEffect = e => skillPoseActive(e.owner ?? G.hero) &&
    (e.kind === 'melee' || e.kind === 'muzzle' || e.type === 'boostSlash' || e.type === 'bayonet');
  const castInvulnerable = h => G.scene === 'play' && !h.dead && !!(h.cast || h.dash || h.barrage || h.skillBattery?.mount());
  const followPose = (ang, life, lean = 0) => { G.hero.poseFollow = { k: 'follow', ang, life, lean, t: 0 }; };
  const finishCast = h => { if (h.cast) h.cast.pending = false; h.skillDebit = null; };
  const D2R = Math.PI / 180;
  const finitePoint = p => p && Number.isFinite(p.x) && Number.isFinite(p.y);
  function skillTip(h) {
    if (finitePoint(h.tip)) return h.tip;
    const [cell, flip] = heroDir(Math.atan2(h.dir.y, h.dir.x), h), hd = handAt(cell, h);
    const hand = hd && { x: h.x + (hd[0] - 64) * (60 / 112) * (flip ? -1 : 1), y: h.y + (hd[1] - 124) * (60 / 112) };
    return finitePoint(hand) ? hand : { x: h.x, y: h.y - 30 };
  }
  // 시전 몸동작: 무기 각도·밀기·숨기기 + 몸 (평타·걷기 자세보다 먼저예요)
  function castPose(c) {
    const t = c.t, side = Math.cos(c.ang) >= 0 ? 1 : -1, ca = Math.cos(c.ang), sa = Math.sin(c.ang), rest = c.ang + REST * side, ease = q => q * q * (3 - 2 * q), rm = reduceMotion ? .5 : 1;
    if (c.k === 'turtle') {
      const ready = t < TURTLE.START;
      const q = ready ? ease(clamp(.25 + .75 * t / TURTLE.PREP, 0, 1)) : c.end ? ease(clamp((t - c.end.t - TURTLE.END) / TURTLE.BACK, 0, 1)) : 0;
      const angle = ready ? rest - (REST + 40 * D2R) * side * q : c.ang + (rest - c.ang) * q;
      return { a: angle, push: 0, body: ready ? { oy: 3 * q, sx: 1 + .03 * q, sy: 1 - .05 * q } : { oy: c.end ? 2 * (1 - q) : 0 } };
    }
    if (c.k === 'bowUp') {   // 활은 bowM이 그려요 · 몸만 살짝 젖혀요
      const q = t < .1 ? ease(t / .1) : t < FEEL_T.BOW_REL ? 1 : 1 - ease(Math.min(1, (t - FEEL_T.BOW_REL) / FEEL_T.BOW_BACK));
      return { a: rest, push: 0, body: { oy: -2 * q * rm } };
    }
    if (c.k === 'throw') {   // 스위스 1: 조준 −45° 젖힘(뒤로·위로 당김) → 조준 +15°까지 내지르며 놓기 → 복귀 0.10초 빈손
      const P = FEEL_T.THROW_PREP, R = FEEL_T.THROW_REL, back = c.ang - 45 * D2R * side, fwd = c.ang + 15 * D2R * side;
      if (t < P) { const q = ease(t / P); return { a: rest + (back - rest) * q, push: -6 * q, body: { ox: -ca * 2 * q * rm } }; }
      if (t < R) { const q = (t - P) / (R - P); return { a: back + (fwd - back) * q, push: -6 + 20 * q, body: { ox: (-2 + 5 * q) * ca * rm } }; }
      if (!c.hide) { const q = ease(Math.min(1, (t - R) / FEEL_T.THROW_BACK)); return { a: fwd + (rest - fwd) * q, push: 14 * (1 - q), body: { ox: 3 * ca * (1 - q) * rm } }; }   // 놓지 않는 설치(가리키기·찍기): 그대로 복귀
      return { a: fwd, push: 0, hide: true, body: { ox: 3 * ca * (1 - (t - R) / FEEL_T.THROW_BACK) * rm } };
    }
    if (c.k === 'area') {   // 범위: 조준 −120°로 높이 들기(0.10) → +30°까지 내려치기(0.05) → 복귀(0.10)
      const P = FEEL_T.AREA_PREP, H = P + FEEL_T.AREA_HIT, hi = c.ang - 120 * D2R * side, lo = c.ang + 30 * D2R * side;
      if (t < P) { const q = ease(t / P); return { a: rest + (hi - rest) * q, push: 0, body: { oy: -2 * q * rm, sx: 1 - .03 * q, sy: 1 + .04 * q } }; }
      if (t < H) { const q = (t - P) / (H - P); return { a: hi + (lo - hi) * q, push: 4 * q, body: { oy: (-2 + 5 * q) * rm, sx: 1 + .04 * q, sy: 1 - .05 * q } }; }
      const q = ease(Math.min(1, (t - H) / FEEL_T.AREA_BACK)); return { a: lo + (rest - lo) * q, push: 4 * (1 - q), body: { oy: 3 * (1 - q) * rm, sx: 1 + .04 * (1 - q), sy: 1 - .05 * (1 - q) } };
    }
    if (c.k === 'follow') return { a: c.ang, push: 4, body: { ox: ca * (c.lean || 0) * rm, oy: sa * (c.lean || 0) * rm } };   // 무기가 타격 각도를 따라가요 (헝가리 1·폴란드 2·스페인 2)
    if (c.k === 'aim') {   // 연사 준비: 조준 방향으로 들어 겨눔(손 뒤로 4px, 몸 1px 뒤로)
      const q = ease(Math.min(1, t / FEEL_T.AIM_PREP)); return { a: rest + (c.ang - rest) * q, push: -4 * q, body: { ox: -ca * q * rm } };
    }
    if (c.k === 'dash') {   // 룩셈부르크 1: 준비(낮추고 검 뒤로 −40°) → 돌진 중(4px·5° 앞으로, 검 곧게) → 끝 뒤 0.12초 복귀
      const P = FEEL_T.DASH_PREP, E = P + c.run;
      if (t < P) { const q = ease(t / P); return { a: rest + (c.ang - 40 * D2R * side - rest) * q, push: 0, body: { ox: -ca * 2 * q * rm, sx: 1 + .03 * q, sy: 1 - .05 * q } }; }
      if (t < E) return { a: c.ang, push: 4, body: { ox: ca * 4 * rm, oy: sa * 2 * rm, rot: side * 5 * D2R * rm } };
      if (c.sheath) { const q = ease(clamp((t - E - .28) / .12, 0, 1)); return { a: c.ang - 100 * D2R * side * q, push: 4 * (1 - q), body: { rot: side * 5 * D2R * (1 - q) * rm } }; }   // 일본 1: 0.28초 뒤 0.12초에 칼집으로(−100°) → 그 순간 2타
      const q = ease(Math.min(1, (t - E) / FEEL_T.DASH_BACK));
      return { a: c.ang + (rest - c.ang) * q, push: 4 * (1 - q), body: { ox: ca * 4 * (1 - q) * rm, rot: side * 5 * D2R * (1 - q) * rm } };
    }
    return null;
  }
  const TURTLE = { PREP: .08, RISE: .14, START: .28, SMOKE: .12, END: .30, BACK: .12 };
  const CANNON = { PREP: .10, INTERVAL: .30, COUNT: 6, FLY: .30, FADE: .30, AIM_MIN: 60, AIM_MAX: 300 };   // 조준 거리 (사용자 2026-11-28 "범위 안에서 마음대로")

  const IMPACT_LIGHT = false;
  const KOREA_ART = {
    'aura-water': 4, 'aura-fire': 4,   // 원소 기운 (디자인 52c1b9f): 한국1 물·한국2 불 — 그림이 없으면 koreaCell이 건너뛰어요 (QA F1 7053b9a)
    'korea-1-act': 4, 'korea-1-hit': 6, 'korea-dust': 6,
    'korea-2-act': 4, 'korea-2-blast': 6, 'korea-burn': 4,
    'korea-fire-ground': 4, 'korea-ground': 6, 'korea-debris': 6,
  };

  function koreaCell(key, frame, x, y, size, alpha = 1, options = {}) {
    const name = 'skill/seq/' + key, count = KOREA_ART[key] || 5;
    skillSheet(name, null, count, frame, x, y, size, alpha, options);
  }

  const skillSize = id => (id === 'korea' || id?.startsWith('korea-')) ? 1 : 1.5;
  function skillSheet(name, fallback, count, frame, x, y, size, alpha, options = {}) {
    if (!UI.img[name]?.naturalWidth) name = fallback;
    if (!UI.img[name]?.naturalWidth || alpha <= 0) return;
    drawSkillCell(name, count, frame, x, y, options.angle || 0, size, alpha, options);
  }

  function skillRecoil(a, dx, dy, beat = false) {
    if (a.type === 'hero' && fighterProtected(a)) return;
    if (SKILL_MOTION[activeSkill?.id]) return;
    const length = Math.hypot(dx, dy);
    if (!length || reduceMotion) return;
    // 기존 넉백과 판정 좌표를 유지하면서 몸과 그림자를 충격 방향으로 밀어요.
    const distance = a.type === 'boss' ? 4 : 14;
    a.skillRecoil = { x: dx / length * distance, y: dy / length * distance, start: G.combatT, beat };
  }

  function skillTrace(source, x, y) {
    const name = skillExtra(source.id, 'ground');
    const dedicated = UI.img[name]?.naturalWidth;
    if (dedicated) sfx('skillTrace', x, y, SCENE_SKILL.groundLife, { source });
  }

  function skillLanding(source, x, y, size) {
    skillTrace(source, x, y);
    if (!UI.img[skillExtra(source.id, 'hit')]?.naturalWidth) return;
    sfx('skillBurst', x, y, SCENE_SKILL.hitLife, { source, size });
    skillDebris(x, y, 4, [0, 1, 2, 3, 4, 5], undefined, skillExtra((source.hero ?? G.hero).country.key, 'debris'));
  }

  function skillBlast(source, x, y, radius) {
    if (source.blast && G.combatT - source.blast.t < .10 &&
      Math.hypot(x - source.blast.x, y - source.blast.y) < Math.max(24, radius)) return;
    const beat = source.beat ? 0 : .05;
    source.blast = { x, y, t: G.combatT, beat };
    const size = clamp(radius * 2, 72, 165) * 1.5;
    sfx('skillBurst', x, y, SCENE_SKILL.hitLife, { source, size, beat });
    skillTrace(source, x, y);
    skillDebris(x, y, 4, [0, 1, 2, 3, 4, 5], undefined, skillExtra((source.hero ?? G.hero).country.key, 'debris'));
    if (beat) {
      source.beat = true;
      if (!SKILL_MOTION[source.id]) skillImpactBeat(x, y, 3);
    }
  }

  function skillImpactBeat(x, y, amount) {
    if (layerFx()) sfx('skillShake', x, y, .08, { amount });
  }

  function skillImpactDt(age, dt, stop) {
    if (reduceMotion || !stop) return dt;
    // 접촉 프레임을 잠깐 고정한 뒤 0.15초 동안 충격 애니메이션만 느리게 진행해요.
    const frozen = clamp(stop - age, 0, dt);
    const slowed = clamp(stop + .15 - age - frozen, 0, dt - frozen);
    return dt - frozen - slowed * .45;
  }

  function skillContact(source, a, x, y, dx, dy, last = false) {
    const dash = source.type === 'dash';
    const beat = dash && !source.beat;
    const ex = a.x - x, ey = a.y - y, length = Math.hypot(ex, ey);
    const cx = a.x - (length ? ex / length : dx) * a.r;
    const cy = a.y - (length ? ey / length : dy) * a.r;
    sfx('skillContact', cx, cy, SCENE_SKILL.hitLife, { source, size: dash ? 144 : 96,
      height: a.type === 'boss' ? 50 : 22, angle: Math.atan2(dy, dx), beat: beat ? .03 : 0 });
    skillDebris(cx, cy, 3, [2, 3, 4, 5, 0, 1], Math.atan2(dy, dx), skillExtra((source.hero ?? G.hero).country.key, 'debris'));
    if (dash) {
      const side = Math.sign(ey * dx - ex * dy) || (source.side = -(source.side || -1));
      skillRecoil(a, -dy * side, dx * side, beat ? .03 : 0);
      AUDIO.play('impSmash');
      if (beat) { source.beat = true; skillImpactBeat(cx, cy, 2); }
    } else if (last && !source.beat) {
      source.beat = true;
      if (!SKILL_MOTION[source.id] && layerFx()) sfx('skillShake', cx, cy, .08, { amount: 2 });
    }
  }

  // 맞는 그림이 닿는 순간(skillContact)밖에 없는 5개만 그 자리에 hit 시트 (QA EDDIE-14 ④, 나머지는 47f대로 작은 섬광)
  const CONTACT_HIT_SHEET = new Set(['usa-1', 'canada-1', 'italy-2', 'slovakia-2', 'mexico-1']);
  function drawSkillImpact(e) {
    const { source, x, y } = e, scene = SCENE_SKILL;
    if (source.id === EAGLE_RIDE.id && hasStageFx(source.id) && e.type !== 'skillContact') return;
    const t = e.impactAge ?? e.t;
    if (e.type === 'skillContact' && !CONTACT_HIT_SHEET.has(source.id)) return;
    if (e.type === 'skillContact') {   // 닿는 스킬(돌진·던지기·연속 찌르기)도 맞은 자리에 hit 시트 — 47f에서 빠졌던 것 (QA EDDIE-14 ④ 2026-12-02)
      const alpha = clamp(1 - (t - scene.hitLife) / scene.hitFade, 0, 1);
      skillSheet(skillExtra(source.id, 'hit'), 'skill/seq/common-impact', SKILL_COMPONENTS.hit,
        Math.min(SKILL_COMPONENTS.hit - 1, Math.floor(t / scene.hitFrame)), x, y + 4, scene.hit * .7 * skillSizeRatio(source.id), alpha,
        { ground: y + 4, base: true, top: true, scene: true, layer: 'hit', coatHit: e });
      return;
    }
    if (e.type === 'skillTrace') {
      const expanding = t < scene.groundSwitch;
      const size = (expanding ? scene.ground : scene.groundRest) * skillSizeRatio(source.id);
      const alpha = clamp((scene.groundLife - t) / (scene.groundLife - scene.groundFadeAt), 0, 1);
      skillSheet(skillExtra(source.id, 'ground'), null, SKILL_COMPONENTS.ground,
        expanding ? Math.floor(t / scene.frame) : 4, x, y + 6, size, alpha,
        { flat: true, ground: y + 6, height: size * scene.groundDepth, add: false, scene: true });
      return;
    }
    const alpha = clamp(1 - (t - scene.hitLife) / scene.hitFade, 0, 1);
    skillSheet(skillExtra(source.id, 'hit'), 'skill/seq/common-impact', SKILL_COMPONENTS.hit,
      Math.min(SKILL_COMPONENTS.hit - 1, Math.floor(t / scene.hitFrame)), x, y, scene.hit * skillSizeRatio(source.id), alpha,
      { flat: true, height: scene.hit * .65, scene: true, coatHit: e });
  }

  function drawSkillAura(h = G.hero, front, ride) {
    const source = h.heroSkill?.source;
    if (!source || h.dead) return;
    const scene = SCENE_SKILL, n = h.heroSkill.n, korea = h.country.key === 'korea';
    // 거북선과 천자총통은 탑승 전까지 장수에게 준비 기운을 그려요.
    const prep = korea ? (n === 1 ? TURTLE.START - .10 : CANNON.PREP) : scene.charge;
    if (korea && (!h.cast || ride || h.cast.t >= prep)) return;
    const age = korea ? h.cast.t : cleanTime - source.sceneStart;
    const gathering = age < source.prepTime && h.cast?.pending;
    const progress = gathering ? clamp((age + .01) / source.prepTime, 0, 1) : 0;
    const alpha = gathering ? progress : clamp(Math.min(age / prep, (scene.auraEnd + scene.auraFade - age) / scene.auraFade), 0, 1);
    const frame = gathering ? Math.min(3, Math.floor(progress * 4)) : Math.floor(age / scene.frame);
    const scale = gathering && !reduceMotion ? 1.25 - .25 * progress : 1;
    const x = ride?.riderX ?? h.x, y = ride?.riderY ?? h.y, ground = ride?.y ?? h.y;
    const lift = ride?.eagle ? ride.lift : 0;
    skillSheet(MOTION_ART[source.id]?.aura || 'skill/seq/aura-' + SKILL_AURAS[h.country.key][n - 1], null, 4,
      (frame + (front ? 2 : 0)) % 4, x, y + (ride?.eagle ? lift : 4), (front ? scene.auraFront : scene.auraBack) * scale,
      alpha * (front ? scene.frontAlpha : 1) * (ride?.eagle ? .5 : 1),
      { ground, lift, base: true, scene: true, renderOrder: front ? SCENE_ORDER.front : SCENE_ORDER.back });
  }

  function skillDebris(x, y, count, frames, angle, name = skillExtra('korea', 'debris'), cleanId) {
    const active = G.fx.filter(e => e.type === 'koreaDebris').length;
    for (let i = 0; i < Math.min(count, reduceMotion ? 4 : 8, 8 - active); i++) {
      const seed = x + y * 17 + G.combatT * 103 + i * 13;
      const spread = angle == null ? hash(seed) * Math.PI * 2 : angle + (hash(seed) - .5) * 1.2;
      const speed = 60 + hash(seed + 1) * 60, vz = 150 + hash(seed + 2) * 90;
      const bounce = vz / 500, settle = bounce * 1.28;
      sfx('koreaDebris', x, y, settle + .30, {
        vx: Math.cos(spread) * speed, vy: Math.sin(spread) * 30,
        vz, bounce, settle, name, cleanId, frame: frames[i % frames.length], spin: (hash(seed + 3) - .5) * 14,
      });
    }
  }

  function koreaBlast(x, y, big) {
    const cleanId = 'korea-2';
    sfx('koreaBlast', x, y, 2.1, { big, cleanId });
    for (let i = 0; i < (big ? 3 : 2); i++) {
      const seed = x + y * 17 + G.combatT * 103 + i * 13;
      sfx('koreaFire', x + (hash(seed) - .5) * (big ? 75 : 50),
        y + (hash(seed + 1) - .5) * 18 + 2, 1.8, { frame: i, cleanId });
    }
    skillDebris(x, y, big ? 6 : 4, [0, 1, 4, 5], undefined, undefined, cleanId);
  }

  function drawKoreaFloor(e) {
    if (e.type !== 'koreaBlast' || e.t < 0) return;
    const scale = e.big ? 1.5 : 1, fade = cleanFade(e.clean);
    if (e.t < .32) koreaCell('korea-ground', Math.floor(e.t / .08), e.x, e.y, (e.big ? RANGE.cannonBig : RANGE.cannonSmall) * 2, fade, { flat: true, add: false });
    if (e.t > .15) koreaCell('korea-ground', e.t < 1.8 ? 4 : 5, e.x, e.y, 70 * scale,
      .9 * clamp((2.1 - e.t) / .3, 0, 1) * fade, { flat: true, add: false });
  }

  function drawKoreaEffect(e) {
    const { x, y, t } = e;
    if (e.type === 'koreaHit') {
      koreaCell('korea-1-hit', Math.floor(t / .04), x, y - e.height, 144, 1, { ground: y, angle: e.angle, layer: 'hit', top: true });   // QA M20: 1.5배 + 적(보스)보다 항상 앞
    } else if (e.type === 'koreaDust') {
      koreaCell('korea-dust', Math.min(5, Math.floor(t / .12)), x, y, 72,
        .5 * clamp((e.life - t) / (e.life - .25), 0, 1) * cleanFade(e.clean), { base: true, add: false, renderOrder: 99, layer: 'after' });
    } else if (e.type === 'koreaBlast') {
      if (t < .36) koreaCell('korea-2-blast', Math.floor(t / .06), x, y, e.big ? 150 : 100, 1, { base: true, layer: 'hit' });
      if (IMPACT_LIGHT && t < .12) R3D.impactLight(x, y, (1 - t / .12) * (e.big ? 2 : 1));
    } else if (e.type === 'koreaFire') {
      koreaCell('korea-fire-ground', (Math.floor(t / .08) + e.frame) % 4, x, y, 40,
        clamp(Math.min(t / .15, (1.8 - t) / .4), 0, 1) * cleanFade(e.clean), { base: true, layer: 'after' });
    } else if (e.type === 'koreaDebris') {
      const q = t - e.bounce;
      const z = Math.max(0, t < e.bounce ? e.vz * t - 500 * t * t : e.vz * .28 * q - 500 * q * q);
      const px = x + e.vx * t, py = y + e.vy * t;
      const alpha = clamp((e.life - t) / .30, 0, 1);
      koreaShadow(px, py, z, 4, .25 * alpha);
      skillSheet(e.name, skillExtra('korea', 'debris'), 6, e.frame, px, py, 22, alpha,
        { ground: py, lift: z, angle: reduceMotion ? 0 : t * e.spin, add: false, layer: 'debris' });
    }
  }

  function koreaShadow(x, y, z, radius, alpha) {
    const scale = 1 / (1 + z / 100);
    R3D.blob(x, y, radius * scale, alpha * scale, true);
  }

  function drawKoreaBurn(a, lift) {
    const effect = a.koreaBurn;
    if (!effect) return;
    const age = cleanAge(effect);
    if (age < 0 || age >= effect.life || !cleanVisible(effect)) return;
    const y = a.y + 2;
    const alpha = clamp(Math.min(age / .1, (effect.life - age) / .3), 0, 1) * cleanFade(effect);
    withCleanLayer(effect.id, 'after', () =>
      koreaCell('korea-burn', Math.floor(age / .08) % 4, a.x, y - lift, a.type === 'boss' ? 95 : 54,
        alpha, { base: true, ground: y, orderOffset: .02 }));
  }

  function drawSkillAfter(a, x, y, lift) {
    for (const [id, effect] of a.skillAfter) {
      const age = cleanTime - effect.start, scene = SCENE_SKILL;
      if (age < 0 || age >= scene.afterLife) continue;
      const alpha = clamp(Math.min(age / .1, (scene.afterLife - age) / scene.afterFade), 0, 1);
      withCleanLayer(id, 'after', () =>
        skillSheet(skillExtra(id, 'after'), null, SKILL_COMPONENTS.after,
          Math.floor(age / scene.frame) % SKILL_COMPONENTS.after, x, y + 2 - lift, scene.after, alpha,
          { base: true, ground: y + 2, add: false, flip: effect.flip, scene: true, renderOrder: SCENE_ORDER.after }));
    }
  }

  const statusRings = Object.create(null);
  const statusDecal = { alpha: .65, order: 94, effect: true, add: false };
  function statusRing(kind) {
    if (statusRings[kind]) return statusRings[kind];
    const canvas = mkCv(64, 64), c = canvas.getContext('2d');
    c.filter = 'saturate(.72)';
    c.strokeStyle = STATUS.COLOR[kind];
    c.lineWidth = 5;
    c.beginPath(); c.arc(32, 32, 27, 0, Math.PI * 2); c.stroke();
    return statusRings[kind] = R3D.canvasTex(canvas);
  }

  function drawStatuses(a) {
    if (!a.statuses) return;
    let rings = 0, afters = 0;
    for (const kind of STATUS_KINDS) {
      const slot = a.statuses[kind];
      if (!slot || (slot.left <= 0 && !slot.zone && !slot.zonePower && !slot.artLeft)) continue;
      const size = a.r * 2.5 + rings++ * 5;
      statusDecal.alpha = .65;
      R3D.decal(statusRing(kind), a.x, a.y + 2, size, size * .62, statusDecal);
      const id = slot.zonePower > (slot.zone || slot.left > 0 ? slot.power : 0) ? slot.zoneId : slot.id;
      const name = id === slot.zoneId ? slot.zoneArt : slot.art;
      if (cleanTime - (a.skillAfter?.get(id)?.start ?? -Infinity) < SCENE_SKILL.afterLife ||
          !name || !UI.img[name]?.naturalWidth || afters >= CLEAN.linger ||
          cleanTime < (cleanHits.get(id)?.dimUntil ?? 0)) continue;
      const elapsed = slot.left > 0 ? slot.elapsed : G.combatT;
      const frame = Math.floor(elapsed / .08) % SKILL_COMPONENTS.after;
      statusDecal.alpha = .7 * clamp(slot.zone || slot.zonePower ? 1 : Math.max(slot.left, slot.artLeft) / .1, 0, 1);
      R3D.decal(R3D.cellTex(groundSkillImage(name), null, SKILL_COMPONENTS.after, frame),
        a.x, a.y + 2, a.r * 2.8, a.r * 1.8, statusDecal);
      afters++;
    }
  }

  function koreaContact(a, x, y, fallbackX, fallbackY) {
    const dx = a.x - x, dy = a.y - y, len = Math.hypot(dx, dy);
    const nx = len ? dx / len : fallbackX, ny = len ? dy / len : fallbackY;
    const cx = a.x - nx * a.r, gy = a.y - ny * a.r;
    const angle = Math.atan2(fallbackY, fallbackX);
    sfx('koreaHit', cx, gy, .24, { height: a.type === 'boss' ? 50 : 22, angle, cleanId: 'korea-1' });
    skillDebris(cx, gy, 3, [2, 3, 0], angle, undefined, 'korea-1');
    return { x: cx, y: gy };
  }

  function koreaImpactBeat(x, y, amount, stop, slow) {
    skillImpactBeat(x, y, amount);
    if (reduceMotion) return;
    G.hitstop = Math.max(G.hitstop || 0, stop);
    if (slow) G.koreaSlow = .15;
  }

  function endTurtle(h, d) {
    const cast = h.cast, x = h.x, y = h.y, dx = Math.cos(cast.ang), dy = Math.sin(cast.ang);
    const elapsed = d.t - d.dur;
    cast.end = { t: cast.t - elapsed, x, y };
    sfx('koreaDust', x + dx * 20, y + dy * 20 + 6, 1.4, { cleanId: 'korea-1' });
    after(TURTLE.SMOKE - elapsed, () => {
      hitCircle(x, y, d.mod.r, d.base * d.mod.smoke, {
        dx, dy, turtle: true, test: (a, ex, ey) => d.hit.has(a) || ex * dx + ey * dy >= Math.hypot(ex, ey) * Math.SQRT1_2,
        each(a) {
          const contact = koreaContact(a, x, y, dx, dy);
          applyStatus(a, 'korea-1');
          if (!cast.smokeHit) {
            cast.smokeHit = true;
            koreaImpactBeat(contact.x, contact.y, 2, .03, false);
          }
        },
      });
      AUDIO.play('impact');
    }, cast);
  }

  function startCannon(o) {
    startSkillBattery(o, 'korea-2');
  }

  function startSkillBattery(o, id) {
    const korea = id === 'korea-2', cannon = korea || id === 'netherlands-1';
    const h = G.hero, floor = FIELD.floor, R = SKB.AREA_R;
    const x = korea ? clamp(h.x - o.dx * 24 - o.dy * 18, floor.x0 + 12, floor.x1 - 12) : h.x;
    const y = korea ? clamp(h.y - o.dy * 24 + o.dx * 18, floor.y0 + 22, floor.y1) : h.y;
    const origin = skillTip(h), shots = [], offsetX = x - h.x, offsetY = y - h.y;
    h.poseFollow = null;
    castStart('cannon', CANNON.PREP, o.ang, { pending: true });
    const cast = h.cast;
    const lastFire = CANNON.INTERVAL * CANNON.COUNT;
    const duration = lastFire + CANNON.FADE;
    const count = korea ? CANNON.COUNT : id === 'netherlands-1' ? o.mod.n
      : id === 'czechia-1' ? Math.ceil(duration / SKB.ZONE_TICK) : id === 'portugal-1' ? 3 : 2;
    const fireAt = i => id === 'czechia-1' ? i * SKB.ZONE_TICK : (i + 1) * lastFire / count;
    const bodySize = id === 'netherlands-1' ? 150 : SCENE_SKILL.rideBody;
    const target = (battery, distance, r) => ({
      x: clamp(battery.x + battery.aimDir.x * distance, floor.x0 + Math.min(r, 24), floor.x1 - Math.min(r, 24)),   // 벽 끝까지 조준되게 여유는 24px만 (위로 밀어도 원이 따라가요)
      y: clamp(battery.y + battery.aimDir.y * distance, floor.y0 + Math.min(r, 24), floor.y1 - Math.min(r, 24)),
      r,
    });
    const battery = {
      cleanId: id, korea, cannon, owner: cast, x, y, angle: o.ang, t: 0, mounted: true, aimDir: { x: o.dx, y: o.dy }, aimDist: korea ? 200 : clamp(Math.hypot(o.tx - x, o.ty - y), CANNON.AIM_MIN, CANNON.AIM_MAX),   // 사용자 2026-11-28: 범위 안 아무 곳이나 조준 (거리도 고름)
      firing() { return !!this.mount() && (!korea || this.t < CANNON.PREP + lastFire); },
      autoN: 0,
      syncAim() {
        this.x = h.x + offsetX;
        this.y = h.y + offsetY;
        const stick = localStick(h), aimed = hasCmdAim(h);
        const dx = stick ? rstick.x : aimed ? h.cmd.aimX - this.x : 0;
        const dy = stick ? rstick.y : aimed ? h.cmd.aimY - this.y : 0;
        const length = Math.hypot(dx, dy);
        if (length) this.aimDir = { x: dx / length, y: dy / length };
        // 거리: PC = 커서 자리 그대로, 폰 = 오른쪽 조이스틱을 민 만큼 (손 떼면 마지막 자리) · 최대 CANNON.AIM_MAX
        if (stick) this.aimDist = CANNON.AIM_MIN + (CANNON.AIM_MAX - CANNON.AIM_MIN) * clamp((Math.hypot(rstick.x, rstick.y) - .3) / .65, 0, 1);
        else if (aimed && length) this.aimDist = clamp(length, CANNON.AIM_MIN, CANNON.AIM_MAX);
        this.angle = Math.atan2(this.aimDir.y, this.aimDir.x);
        h.dir = this.aimDir;
      },
      basicTarget() { return target(this, this.aimDist, 42); },   // 기본 포탄도 같은 조준점으로
      basicShot(dmg) {
        if (!cannon) {
          if (id === 'czechia-1') {
            const { x, y } = this, { x: dx, y: dy } = this.aimDir, speed = TEMP.SHOT_SPEED * .75;
            addBasicShot({ kind: 'quake', x: x + dx * 24, y: y + dy * 24, vx: dx * speed, vy: dy * speed,
              dmg, radius: 20, life: .4, age: 0, hits: new Set() }, h);
            AUDIO.play('impSmash');
          } else withSkill(null, () => this.sweep(dmg, .55, true));
          return;
        }
        const age = this.t - CANNON.PREP;
        const p = this.pose(), aim = this.basicTarget();
        const cover = structureOnLine(this.x, this.y, aim.x, aim.y, 6);
        const { x: tx, y: ty } = cover ?? aim;
        const r = aim.r;
        const muzzle = { x: p.x + p.side * 36, y: p.y - 42 };
        shots.push({ tx, ty, last: false, basic: true, cover, dmg, r, when: age, path: skillFlightPath(muzzle, Math.max(p.y, muzzle.y), tx, ty) });
        AUDIO.play('impThrust');
      },
      sweep(dmg, scale = 1, basic = false) {
        const { x: dx, y: dy } = this.aimDir;
        const r = aimR(o.sk) * scale;
        const wind = id === 'portugal-1';
        const [x, y] = wind ? [this.x, this.y]
          : coneOrigin(this.x, this.y, this.x + dx * this.aimDist, this.y + dy * this.aimDist, o.mod.back * scale);
        const options = { dx, dy, basicCannon: basic, motionQuiet: true,
          test: (a, ex, ey) =>
            (!basic || a.type === 'structure' || !structureOnLine(this.x, this.y, a.x, a.y)) &&
            (ex === 0 && ey === 0 || ex * dx + ey * dy > Math.hypot(ex, ey) * (wind ? 0 : .5)) };
        if (wind && !basic) options.each = a => applyStatus(a, id, dx, dy);
        hitCircle(x, y, r, dmg, options);
        sfx('batteryImpact', x, y, .3, { source: this.source, r, angle: this.angle, sweep: true });
        AUDIO.play('swing');
      },
      pose() {
        const age = this.t - CANNON.PREP;
        const q = clamp(this.t / CANNON.PREP, 0, 1);
        const side = Math.cos(this.angle) < 0 ? -1 : 1;
        const rot = 0;   // 사용자 2026-11-28: 대포 그림은 한 방향 고정(돌리기·기울이기 없음), 좌우 뒤집기만
        const fire = shots[shots.length - 1], fireAge = fire ? age - fire.when : -1;
        const frame = fireAge >= 0 && fireAge < .30 ? Math.min(5, Math.floor(fireAge / .06 + 1e-9)) : 0;
        return {
          x: origin.x + (this.x - origin.x) * q,   // 반동으로 몸체를 밀지 않아요 (사용자: 대포가 흔들리면 안 됨)
          y: o.y0 + (this.y - o.y0) * q,
          angle: this.angle, side, rot, frame,
          alpha: clamp(1 - (age - lastFire) / CANNON.FADE, 0, 1),
        };
      },
      aim() { return target(this, this.aimDist, RANGE.cannonBig); },
      shellTarget(i, aim = this.aim()) {
        if (!korea) return { ...aim, r: RANGE.projectile * (i === count - 1 ? RANGE.bigLast : 1) };
        if (i === CANNON.COUNT - 1) return aim;
        const a = o.ang + i * Math.PI * 2 / (CANNON.COUNT - 1);
        return { x: aim.x + Math.cos(a) * R * .45, y: aim.y + Math.sin(a) * R * .45, r: RANGE.cannonSmall };
      },
      mount() {
        if (h.dead || !this.mounted || this.t < CANNON.PREP || this.t >= CANNON.PREP + duration) return null;
        const x = h.x + offsetX, y = h.y + offsetY;
        const side = Math.cos(this.angle) < 0 ? -1 : 1;
        if (korea) return { y, riderX: x - side * 18, riderY: y - 30 };
        const seat = BODY_SEATS[id] || BODY_SEATS.default;
        return { x, y, riderX: x + side * bodySize * seat.dx, riderY: y - bodySize * seat.lift };
      },
      drawCannon(p) {
        const name = 'skill/prop/korea-2-fire';
        if (p.alpha > 0 && UI.img[name]?.naturalHeight && UI.img[name].naturalWidth === 6 * UI.img[name].naturalHeight) {
          koreaShadow(p.x, p.y, 0, 34, .35 * p.alpha);
          drawSkillCell(name, 6, p.frame, p.x, p.y - 30, p.angle, 90, p.alpha,
            { ground: p.y, add: false, facing: true, rot: p.rot, layer: 'body' });
        }
      },
      update(dt) {
        if (h.dead) { this.mounted = false; return false; }
        const before = this.t - CANNON.PREP, age = (this.t += dt) - CANNON.PREP;
        if (this.mount()) this.syncAim();
        if (before < 0 && age >= 0) {
          if (h.cast === cast) {
            finishCast(h);
            h.cast = null;
            h.attackLock = 0;
          }
          AUDIO.play('impact');
        }
        while ((this.mounted || korea) && this.autoN < count && age + 1e-9 >= fireAt(this.autoN)) {
          const i = this.autoN++, last = i === count - 1;
          if (!cannon) {
            if (id === 'czechia-1') {
              hitCircle(this.x, this.y, RANGE.zone, o.dmg * CZECH_RIDE_TICK,   // 0.5초마다 ×0.15 = 5번 합 ×0.75 (기획 GDD 0-21 2026-11-30)
               
                { heavy: false, main: false, periodic: true, motionQuiet: true });
              this.pulseAt = age;
              AUDIO.play('impact');
            } else {
              this.source.hitReactions = new WeakSet();
              this.sweep(o.dmg * (id === 'portugal-1' ? PORTUGAL1_WIND[i] ?? o.mod.mul / count : o.mod.mul / count));
            }
            continue;
          }
          const { x: tx, y: ty, r } = this.shellTarget(i);
          const when = fireAt(i), p = this.pose();
          const ca = Math.cos(p.rot), sa = Math.sin(p.rot);
          const muzzle = {
            x: p.x + p.side * 36 * ca + 12 * sa,
            y: p.y - 30 + p.side * 36 * sa - 12 * ca,
          };
          shots.push({ tx, ty, last, r, when, path: skillFlightPath(muzzle, Math.max(p.y, muzzle.y), tx, ty) });
          AUDIO.play('impSmash');   // 발사마다 화면 흔들림 없음 (마지막 착탄 흔들림만)
        }
        for (const shot of shots) {
          if (shot.landed || age + 1e-9 < shot.when + CANNON.FLY) continue;
          shot.landed = true;
          if (shot.cover) {
            damage(shot.cover, shot.dmg, this.aimDir.x, this.aimDir.y, false, { owner: h });
            sfx('batteryImpact', shot.tx, shot.ty, .3, { source: this.source, r: shot.r, angle: this.angle });
            continue;
          }
          if (!korea) {
            if (!shot.basic) this.source.hitReactions = new WeakSet();
            withSkill(shot.basic ? null : this.source, () => {
              hitCircle(shot.tx, shot.ty, shot.r, shot.dmg ?? o.dmg * (shot.last ? o.mod.last : o.mod.mul),
                { basicCannon: shot.basic, motionQuiet: true, periodic: true });
            });
            sfx('batteryImpact', shot.tx, shot.ty, .3, { source: this.source, r: shot.r, angle: this.angle });
            AUDIO.play(shot.last ? 'impSmash' : 'impact');
            continue;
          }
          hitCircle(shot.tx, shot.ty, shot.r, shot.dmg != null ? shot.dmg : o.dmg * (shot.last ? .5 : .25), { // 7차 확정 1856f3b: 발당 ×0.2→0.25 · 6번째 ×0.4→0.5
            knock: shot.last ? 40 : 20, basicCannon: shot.basic,
            each(a, dx, dy) {
              a.koreaBurn = cleanEffect('korea-2', 'after', 1.6);
              if (shot.basic) {
                const kb = 20 * (a.type === 'boss' ? STATUS.BOSS_MUL : 1) * STATUS.KNOCK_DRAG;
                a.kb = dx || dy ? { x: dx * kb, y: dy * kb } : { x: o.dx * kb, y: o.dy * kb };
              }
            },
          });
          koreaBlast(shot.tx, shot.ty, shot.last);
          if (shot.last) koreaImpactBeat(shot.tx, shot.ty, 3, .05, true);
          AUDIO.play(shot.last ? 'impSmash' : 'impact');
        }
        if (((this.mounted || korea) && age < duration) || shots.some(x => !x.landed)) return true;
        this.mounted = false;
        if (h.skillBattery === this) h.skillBattery = null;
        return false;
      },
      draw(at) {
        const age = this.t - CANNON.PREP, p = this.pose();
        if (korea) at(p.x, p.y, () => this.drawCannon(p));
        else if (this.mounted) {
          const bodyAge = Math.max(0, this.t - skillActTime(this.source));
          const frame = Math.floor(bodyAge / BODY.FRAME) % BODY.CELLS;
          drawSceneBody(id, p.x, p.y, 0, p.angle, frame, bodySize, p.alpha, true, h);
          if (id === 'czechia-1' && this.mount()) {
            const t = age - this.pulseAt;
            const e = { source: this.source, x: p.x, y: p.y, t };
            motionGround(e, p.x, p.y, RANGE.zone * 2, p.alpha * (.45 + .55 * Math.max(0, 1 - t / .3)), 0, RANGE.zone * 2);
            motionRing(e, RANGE.zone, p.alpha * .55);
            motionFlash(e, p.x, p.y, t, RANGE.zone);
          }
        }
        const m = this.mount();   // 원소 기운 불 (디자인 52c1b9f, 한국2): 탄 장수 둘레 — 뒤 층 1 + 앞 층 0.55(2칸 어긋나게)
        if (m && korea) { const f = Math.floor(this.t / .08) % 4; at(m.riderX, p.y, () => {
          koreaCell('aura-fire', f, m.riderX, m.riderY, 130, p.alpha, { ground: p.y - 2, orderOffset: -.02, layer: 'auraBack' });   // QA M22: 화포보다 뒤
          koreaCell('aura-fire', (f + 2) % 4, m.riderX, m.riderY, 130, p.alpha * CLEAN.frontAlpha, { ground: p.y - 2, orderOffset: .02, layer: 'auraFront' });   // QA M22: 앞 층도 화포 뒤 + 옅게 (타고 있는 대포가 보이게)
        }); }
        for (const shot of shots) {
          if (shot.landed) continue;
          const pos = shot.path(clamp((age - shot.when) / CANNON.FLY, 0, 1));
          if (korea) drawKoreaFireball(pos, age - shot.when, shot.last);
          else drawSkillCell(CANNONBALL_ART, 1, 0, pos.x, pos.y, 0, shot.basic ? 18 : 28, 1,
            { lift: pos.z, scene: true });
        }
      },
    };
    ent(battery);
    h.skillBattery = battery;
  }

  function drawKoreaFireball({ x, y, z, dx, dy, dz }, age, big) {
    koreaShadow(x, y, z, 8, .28);
    const p = R3D.proj(x, y, z), next = R3D.proj(x + dx * .01, y + dy * .01, z + dz * .01);
    const angle = Math.atan2(next.y - p.y, next.x - p.x);
    koreaCell('korea-2-act', Math.floor(age / .08) % 4, x, y, big ? 78 : 62, 1,
      { ground: y, lift: z, angle, add: false, layer: 'act' });
  }

  // QA 고침 2026-11-27: 같은 꼭짓점을 조준 표시와 발동에 사용해요.
  function coneOrigin(x, y, tx, ty, offset) {
    const dist = Math.hypot(tx - x, ty - y);
    const back = dist > 0 ? Math.min(offset, dist) / dist : 0;
    return [tx + (x - tx) * back, ty + (y - ty) * back];
  }

  function crackPath(x, y, tx, ty, dx, dy) {
    const f = FIELD.floor, step = Math.max(240, Math.hypot(tx - x, ty - y)) / 8;
    const points = [[x, y]];
    for (let i = 1; i <= 8; i++) {
      const d = i * step, w = i === 8 ? 0 : (i % 2 ? 14 : -14);
      points.push([clamp(x + dx * d - dy * w, f.x0, f.x1), clamp(y + dy * d * .85 + dx * w, f.y0 + 6, f.y1)]);
    }
    return points;
  }

  const SKILL_FN = {
    dash(o) {
      const m = o.mod, h = G.hero, f = FIELD.floor;
      if (m.k === 'blink') {   // 네덜란드 2: 그 자리로 순간이동하며 사이 줄을 베어요
        if (feelOn() && !o.ready) { const x0 = h.x, y0 = h.y; castStart('dash', FEEL_T.DASH_PREP + .05 + FEEL_T.DASH_BACK, o.ang, { run: .05, pending: true }); after(FEEL_T.DASH_PREP, () => { finishCast(h); SKILL_FN.dash(Object.assign({}, o, { ready: true })); skillArt(o.sk, o.n, m, o.tx, o.ty, o.ang, x0, y0); }, h.cast); return; }   // 시전감: 낮췄다가 순간이동
        const x0 = h.x, y0 = h.y;
        moveFighter(h, o.tx - x0, o.ty - y0);
        hitSeg(x0, y0, h.x, h.y, RANGE.blink, o.dmg * m.mul);
        if (activeSkill) skillLanding(activeSkill, h.x, h.y, 108);
        if (hasRideArt(activeSkill?.id)) activeSkill.rideEnded = G.combatT;
        h.skillT = Math.max(h.skillT, .2); AUDIO.play('swing');
        const body = startSkillBody(activeSkill, h.x, h.y, o.ang);
        if (body) placeSideBody(body, h, o.ang, 26, 10);
        endSkillBody(activeSkill, BODY.HOLD);
        return;
      }
      if (m.k === 'dashInv') h.skillT = Math.max(h.skillT, m.inv);   // 룩셈부르크 1: 돌진 무적 1초
      // 그 자리까지 달려요 (GDD 0-17, 거리 제한 없음). 빠르기는 예전 그대로 (260을 0.35초에)
      let ex = o.tx, ey = o.ty, L = Math.hypot(ex - h.x, ey - h.y);
      if (L < 30) { ex = h.x + o.dx * 30; ey = h.y + o.dy * 30; L = 30; }
      if (m.k === 'long') { ex = clamp(h.x + (ex - h.x) * 2, f.x0 + 12, f.x1 - 12); ey = clamp(h.y + (ey - h.y) * 2, f.y0 + 22, f.y1); L = Math.hypot(ex - h.x, ey - h.y); }   // 리투아니아 1: 목표 너머로 같은 거리만큼 더 (벽에서 멈춤)
      let dur = Math.max(.12, L / (SKB.DASH_DIST / SKB.DASH_TIME));
      if (m.k === 'seal') dur *= .65;                   // 핀란드 1: 가장 빠른 돌진
      if (m.k === 'leap') dur = .4 + L / 1600;          // 멕시코 1: 높이 뛰어 그 자리로
      h.dash = { t: 0, dx: o.dx, dy: o.dy, a0: o.ang, source: activeSkill, base: o.dmg, dmg: o.dmg * (m.mul || 1), hit: new Set(), gT: 0, pT: 0, mod: m, k: m.k, x0: h.x, y0: h.y, sx: h.x, sy: h.y, ex, ey, L, tx: o.tx, ty: o.ty, path: [[h.x, h.y]], dur, carry: [], seeds: 0, inv: 0, look: heroLookNow() };
      if (m.k === 'turtle') {
        h.dash.wait = TURTLE.START;
        castStart('turtle', h.dash.wait + dur + TURTLE.END + TURTLE.BACK, o.ang, { pending: true });
        return false;
      }
      if (feelOn()) { const run = dur * (m.k === 'returnDash' ? 2 : 1); h.dash.wait = FEEL_T.DASH_PREP; castStart('dash', FEEL_T.DASH_PREP + run + (m.k === 'iai' ? .4 : FEEL_T.DASH_BACK), o.ang, { run, sheath: m.k === 'iai', pending: true }); }   // 시전감: 낮췄다가 출발 + 복귀 자세 (GDD 0-20, 모든 돌진)
    },
    area(o) {
      extendAreaBody(activeSkill);
      const m = o.mod, HERO = G.hero, R = aimR(o.sk, activeSkill?.id), f = FIELD.floor;
      if (m.k === 'cannon') { startCannon(o); return false; }
      // 그 자리를 중심으로 터져요 (GDD 0-17). 장수에서 뻗는 모양(사자의 포효·팔랑크스·균열)과 장수 둘레(튀르키예 1 예외)·움직이는 회전베기는 장수 자리에서
      const h = ['orbit', 'spinMove', 'fear', 'phalanx', 'crack'].includes(m.k) ? HERO : { x: o.tx, y: o.ty };
      const chainTargets = hit => targetsOf(G.hero).filter(a => !a.dead && !a.entering && !hit.has(a) && onSkillFloor(a) && Math.hypot(a.x - h.x, a.y - h.y) < RANGE.chain3)
        .sort((p, q) => Math.hypot(p.x - h.x, p.y - h.y) - Math.hypot(q.x - h.x, q.y - h.y));
      if (m.k === 'pull') { hitCircle(h.x, h.y, R, o.dmg * m.mul, { each: (a, nx, ny) => { a.kb = { x: -nx * 320, y: -ny * 320 }; a.stun = .25; } }); }   // 아일랜드 1: 끌어당기기
      else if (m.k === 'grow') {   // 덴마크 2: 맞힌 수만큼 원이 커져 한 번 더
        const r1 = R, n = hitCircle(h.x, h.y, r1, o.dmg * m.mul1), r2 = r1 * (1 + .15 * n);
        commonSkillFx('ring', h.x, h.y, r1 * 2, o.ang);
        after(.25, () => { hitCircle(h.x, h.y, r2, o.dmg * m.mul2); commonSkillFx('ring', h.x, h.y, r2 * 2, o.ang); });
      }
      else if (m.k === 'twoRings') {   // 오스트리아 2: 안쪽 원 → 0.3초 뒤 바깥 원
        const r1 = RANGE.twoRingsInner, hx = h.x, hy = h.y; hitCircle(hx, hy, r1, o.dmg * m.mul);
        commonSkillFx('ring', hx, hy, r1 * 2, o.ang);
        after(.3, () => {
          hitCircle(hx, hy, R, o.dmg * m.mul, { test: (a, ex, ey, d) => d >= (r1 - 8) });
          commonSkillFx('ring', hx, hy, R * 2, o.ang);
        });
      }
      else if (m.k === 'cone') {
        const [x, y] = coneOrigin(o.x0, o.y0, o.tx, o.ty, m.back);
        hitCircle(x, y, R, o.dmg * m.mul, { test: (a, ex, ey) => ex === 0 && ey === 0 || ex * o.dx + ey * o.dy > Math.hypot(ex, ey) * .5 });
      }
      else if (m.k === 'spinMove') {   // 스페인 2: 빙글 돌며 보는 방향으로 움직여요
        const hit = new Set(), dmg = o.dmg * m.mul, x0 = h.x, y0 = h.y;
        const duration = Math.max(.65, Math.hypot(o.tx - x0, o.ty - y0) / 230);
        const spin = {
          k: 'spin', x: x0, y: y0, t: 0,
          update(dt) {
            this.t += dt;
            const t = this.t, q = Math.min(1, t / duration);
            if (HERO.spinMove === this) {
              moveFighter(HERO, x0 + (o.tx - x0) * q - HERO.x, y0 + (o.ty - y0) * q - HERO.y);
              HERO.dir = { x: o.dx, y: o.dy };
              if (t >= duration) HERO.spinMove = null;
            }
            const x = this.x = HERO.x, y = this.y = HERO.y;
            this.source.waveCenter = { x, y };
            const angle = o.ang + t * 20;
            if (feelOn()) followPose(angle, .06);
            if (Math.floor(t / .20) !== Math.floor((t - dt) / .20) || t === dt) {
              commonSkillFx('slash', x, y, RANGE.spinMove * 2, angle, 2);
            }
            const hits = hit.size;
            hitCircle(x, y, R, dmg, { skip: hit });
            if (hit.size > hits) skillArt(o.sk, o.n, m, x, y, angle, x, y, true);
            return t < duration;
          },
          draw() { drawSilverWave(this.x, this.y, R, this.t, duration); },
        };
        HERO.spinMove = spin;
        ent(spin);
        return false;
      }
      else if (m.k === 'widen') {   // 체코 2: 사슬이 늘어나며 세 바퀴, 갈수록 넓게
        RANGE.widen.forEach((r, i) => after(i * .25 + .001, () => {
          hitCircle(h.x, h.y, r, o.dmg * m.mul);
          commonSkillFx('slash', h.x, h.y, r * 2, o.ang + i * Math.PI / 3);
        }));
      }
      else if (m.k === 'chain3') {   // 일본 2: 타격할 때 목표점 근처에서 다음 적을 골라요
        const hit = new Set(), count = Math.min(3, chainTargets(hit).length);
        if (!count) {
          const x0 = HERO.x, y0 = HERO.y;
          moveFighter(HERO, o.tx - x0, o.ty - y0);
          hitSeg(x0, y0, HERO.x, HERO.y, RANGE.chainDash, o.dmg * m.mul);
          HERO.skillT = Math.max(HERO.skillT, .2);
          AUDIO.play('impSlash');
          return false;
        }
        HERO.skillT = Math.max(HERO.skillT, .45);
        for (let i = 0; i < count; i++) after(i * .12 + .001, () => {
          const a = chainTargets(hit)[0]; if (!a) return;
          hit.add(a);
          const ex = a.x - HERO.x, ey = a.y - HERO.y, d = Math.hypot(ex, ey) || 1;
          const tx = clamp(a.x - ex / d * 22, f.x0 + 12, f.x1 - 12);
          const ty = clamp(a.y - ey / d * 18, f.y0 + 22, f.y1);
          moveFighter(HERO, tx - HERO.x, ty - HERO.y);
          motionImpact(activeSkill, a.x, a.y, 46, { angle: Math.atan2(ey, ex) });
          damage(a, o.dmg * m.mul, ex / d, ey / d, true, { finisher: true, skill: true, afterX: HERO.x, afterY: HERO.y });
          extendAreaBody(activeSkill);
          if (activeSkill) { skillBlast(activeSkill, HERO.x, HERO.y, 46); skillRecoil(a, ex, ey); }
          skillArt(o.sk, o.n, m, a.x, a.y, Math.atan2(ey, ex), HERO.x, HERO.y, true);
          commonSkillFx('slash', a.x, a.y, 120, 0); AUDIO.play('impSlash');
        });
        return false;
      }
      else if (m.k === 'gust') { hitCircle(h.x, h.y, R, o.dmg * m.mul, { dx: o.dx, dy: o.dy, each: a => { applyStatus(a, 'portugal-1', o.dx, o.dy); } }); }   // 포르투갈 1: 보는 방향으로 날려요
      else if (m.k === 'pole') {   // 폴란드 2: 아주 긴 창 한 자루가 한 바퀴 (멀리, 가늘게)
        const sk = new Set(), L = R, dm = o.dmg * m.mul; let t = 0, prev = o.ang;
        ent({ x: h.x, y: h.y, a: o.ang, t: 0, update(dt) { t += dt; const H = G.hero, cur = o.ang + Math.PI * 2 * Math.min(1, t / .45); this.x = H.x; this.y = H.y; this.a = cur; this.t = t; if (feelOn()) followPose(cur, .06);
          if (t === dt) commonSkillFx('slash', H.x, H.y, L * 2, cur);
          hitCircle(H.x, H.y, L, dm, { skip: sk, test: (a, ex, ey) => { const q = ((Math.atan2(ey, ex) - prev) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2); return q <= cur - prev + .2; } }); prev = cur; return t < .5; },
          draw() { drawMovingWave('poland-2', this.x, this.y, L, this.t, .5, this.a); } });
      }
      else if (m.k === 'crack') {   // 슬로바키아 1: 앞으로 뻗는 지그재그 균열 (체코 충격파 = 둥근 물결과 다르게)
        const pts = crackPath(h.x, h.y, o.tx, o.ty, o.dx, o.dy), sk = new Set();
        if (activeSkill) activeSkill.crackMotionPath = pts;
        pts.forEach((p, i) => i && after(i * .035, () => hitSeg(pts[i - 1][0], pts[i - 1][1], p[0], p[1], RANGE.crack, o.dmg * m.mul, sk)));
        const [x, y] = pts[pts.length - 1];
        after(.28, () => commonSkillFx('impact', x, y, 120, o.ang, 1));
        AUDIO.play('impSmash');
      }
      else if (m.k === 'orbit') {   // 튀르키예 1: 굽은 칼날 3개가 2초 동안 둘레를 돌아요
        let tick = 1, blades;
        extendAreaBody(activeSkill, 1.75);
        commonSkillFx('line', h.x, h.y, 120, o.ang, 1);
        ent({
          x: h.x, y: h.y, t: 0,
          update(dt) {
            this.t += dt;
            if (blades) return blades.update(dt);
            this.x = h.x; this.y = h.y;
            while (tick <= 4 && this.t + 1e-9 >= tick * .5) {
              hitCircle(h.x, h.y, R, o.dmg * TURKIYE1.TICK_MUL, { heavy: false, main: false });
              tick++;
            }
            if (tick === 5) blades = turkiyeBlades(h, o.dmg * TURKIYE1.BLADE_MUL);
            return true;
          },
          draw() {
            if (blades) blades.draw();
            else drawMovingWave('turkiye-1', this.x, this.y, R, this.t, 2);
          },
        });
      }
      else if (m.k === 'lift') { hitCircle(h.x, h.y, R, o.dmg * m.mul, { heavy: false, each: a => { applyStatus(a, 'chile-1'); } }); }   // 칠레 1: 띄우기 1초 (보스 0.3초 멈춤)
      else if (m.k === 'roar') { hitCircle(h.x, h.y, R, o.dmg * m.mul, { heavy: false, each: a => applyStatus(a, 'colombia-1') }); commonSkillFx('ring', h.x, h.y, R * 2, 0); }   // 콜롬비아 1: 1.2초 멈춤 (보스 0.3초)
      else if (m.k === 'fear') {   // 룩셈부르크 2: 앞쪽 넓은 반원 → 1초 공포 (보스 0.3초 멈춤)
        hitCircle(h.x, h.y, R, o.dmg * m.mul, { heavy: false, test: (a, ex, ey) => ex * o.dx + ey * o.dy > 0, each: a => applyStatus(a, 'luxembourg-2') }); commonSkillFx('ring', h.x, h.y, 120, o.ang);
      }
      else if (m.k === 'phalanx') {   // 그리스 1: 앞쪽 직사각형을 창 5개가 동시에 → 약화 3초 (보스도)
        hitCircle(h.x, h.y, Math.hypot(RANGE.phalanxLength, RANGE.phalanxWidth), o.dmg * m.mul, { dx: o.dx, dy: o.dy, test: (a, ex, ey) => { const u = ex * o.dx + ey * o.dy, v = Math.abs(-ex * o.dy + ey * o.dx); return u > 0 && u < RANGE.phalanxLength + a.r * .5 && v < RANGE.phalanxWidth + a.r * .5; }, each: a => { applyStatus(a, 'greece-1'); } });
      }
      else if (m.k === 'wings') {   // 멕시코 2: 왼쪽 먼저, 0.2초 뒤 오른쪽
        const wing = side => { const H = h; hitCircle(H.x, H.y, R, o.dmg * m.mul, { wing: side, motionAngle: o.ang + side * Math.PI * .39, test: (a, ex, ey) => { const u = Math.atan2(ey, ex) - o.ang, q = Math.atan2(Math.sin(u), Math.cos(u)); return side < 0 ? q <= .15 && q > -Math.PI * .8 : q >= -.15 && q < Math.PI * .8; } }); commonSkillFx('slash', H.x, H.y, 120, o.ang); AUDIO.play('impSlash'); };
        wing(-1); after(.2, () => wing(1));
      }
      else if (m.k === 'blast') { hitCircle(h.x, h.y, R, o.dmg * m.mul, { each: a => { if (applyStatus(a, 'germany-1')) a.stun = AFTER_EFFECT['germany-1'].time; } }); }   // 독일 1: 사방으로 멀리
      else { hitCircle(h.x, h.y, R, o.dmg * (m.mul || 1)); }
      G.hitstop = Math.max(G.hitstop || 0, .05);
    },
    barrage(o) { const m = o.mod;   // 그 자리를 향해 쏴요 (GDD 0-17)
      const h = G.hero, body = startSkillBody(activeSkill, h.x, h.y, o.ang);
      if (body) placeSideBody(body, h, o.ang, 30, 10);
      if (m.k === 'javelin3') {   // 리투아니아 2: 하늘로 던진 창이 앞 일직선 세 곳에 차례로
        const f = FIELD.floor; [1 / 3, 2 / 3, 1].forEach((s2, i) => { const x = clamp(h.x + (o.tx - h.x) * s2, f.x0 + 10, f.x1 - 10), y = clamp(h.y + (o.ty - h.y) * s2, f.y0 + 10, f.y1);   // 장수 → 그 자리 일직선 세 곳, 마지막이 그 자리
          const flight = .3 + i * .22;
          launchSkillArt('lithuania-2', skillTip(h), h.y, x, y, flight, {
            weapon: true, peak: 105, arrive() {
              if (activeSkill) {
                activeSkill.last = i === 2;
                skillLanding(activeSkill, x, y, RANGE.javelin3 * 2);
              }
              hitCircle(x, y, RANGE.javelin3, o.dmg * m.mul);
              if (!activeSkill) commonSkillFx('impact', x, y, RANGE.javelin3 * 2, o.ang, 2);
              barrageArt(2, x, y, o.ang, 3);
              if (i === 2) endSkillBody(activeSkill);
              AUDIO.play('impact');
            },
          });
        });
        h.atkT = .2; return;
      }
      G.hero.barrage = { t: 0, n: 0, source: activeSkill, skillN: o.n, N: m.k === 'boomer' || m.k === 'stick' || m.k === 'ricochet' ? 1 : m.n || SKB.BARRAGE_N, base: o.dmg, dmg: o.dmg / (m.div || SKB.BARRAGE_DIV), mod: m, ang: o.ang, tx: o.tx, ty: o.ty }; },
    zone(o) {
      const h = G.hero, m = o.mod, [x, y] = zoneCenter(o.tx, o.ty);
      const z = {
        x, y, r: zoneRadius(activeSkill?.id), t: 0, nextTick: 0,
        castX: h.x, castY: h.y, castAt: cleanTime,
        source: activeSkill, bodyAngle: o.ang, base: o.dmg, dmg: o.dmg / (m.div || SKB.ZONE_DIV),
        mod: m, k: m.k, rings: [], nextRing: 0, skillN: o.n,
        col: (SKILL_COL[h.country.key] || [])[o.n - 1] || [SKW, SKG],
        arrows: m.k === 'sky', slow: o.n === 2 && h.country.key === 'finland',
      };
      G.zones.push(z);
      if (m.life) z.life = m.life;
      if (m.k === 'ring6') { z.inside = new Map(); z.cnt = new Map(); }
      if (m.k === 'vortex') {
        z.t = -.35; z.x0 = h.x; z.y0 = h.y; z.gy = h.y;
      }
      if (m.k === 'speedZone') z.rooted = new WeakSet();
      if (feelOn()) {   // 기존 발사·착지 시각을 기준으로 연출을 맞춰요.
        const sky = m.k === 'sky', fly = sky ? FEEL_T.BOW_FLY : m.k === 'vortex' ? .35 : flyT(h.x, h.y, z.x, z.y);
        const rel = sky ? FEEL_T.BOW_REL : FEEL_T.THROW_REL, pre = rel + fly;
        z.t = -pre; z.fly = fly; z.launch = m.k; z.x0 = h.x; z.y0 = h.y;   // 화살비는 첫 낙하와 첫 피해가 같은 순간
        if (sky) {   // 활을 조준 쪽 하늘(위 −70°)로 들고 당겼다가 0.15초에 놓아요
          const side = Math.cos(o.ang) >= 0 ? 1 : -1, up = -Math.PI / 2 + 20 * D2R * side;
          castStart('bowUp', FEEL_T.BOW_REL + FEEL_T.BOW_BACK, o.ang, { pending: true });
          h.bowM = { t: 0, T: FEEL_T.BOW_REL, ang: up, dx: 0, dy: 0, skill: true };
          after(FEEL_T.BOW_REL, () => { finishCast(h); const f = bowFrame(h), nk = bowPt(f, 0, BOW.tipV * f.sc * f.sx); z.rx = nk.x + f.ca * 28; z.ry = nk.y + f.sa * 28; z.flightOrigin = { x: z.rx, y: z.ry }; AUDIO.play('attack'); }, z);
        } else {
          castStart('throw', FEEL_T.THROW_REL + FEEL_T.THROW_BACK, o.ang, { hide: m.k === 'trap', pending: true });   // 스위스만 창을 놓아요 · 나머지는 던지는/가리키는 동작만
          after(FEEL_T.THROW_REL, () => { finishCast(h); const H = h; z.flightOrigin = skillTip(H); const foot = m.k === 'half'; z.rx = foot ? H.x : H.tip ? H.tip.x : H.x; z.ry = foot ? H.y : H.tip ? H.tip.y : H.y - 30; z.gy = H.y; if (m.k === 'vortex') { z.x0 = z.rx; z.y0 = z.ry + 24; }  AUDIO.play('attack'); }, z);
        }
      }
      z.formingTime = Math.min(.3, Math.max(0, -z.t));
    },
  };
  function turkiyeBlades(h, dmg) {
    const { SPREAD, WIDTH, RANGE: reach } = TURKIYE1;
    const { x, y } = h;
    const stick = localStick(h), aimed = hasCmdAim(h);
    const dx = stick ? rstick.x : aimed ? h.cmd.aimX - x : 0;
    const dy = stick ? rstick.y : aimed ? h.cmd.aimY - y : 0;
    const angle = dx || dy ? Math.atan2(dy, dx) : Math.atan2(h.dir.y, h.dir.x);
    const rays = [-SPREAD, 0, SPREAD].map(offset => {
      const a = angle + offset * D2R;
      return { dx: Math.cos(a), dy: Math.sin(a) };
    });
    const element = SKILL_AURAS.turkiye[0];
    const color = '#91d5d5';   // aura-wind의 청록색 발광부
    const hit = new Set();
    const bursts = [];
    const burstTime = .2;
    const speed = reach / .32;
    let travel = 0;
    return {
      update(dt) {
        for (const burst of bursts) burst.age += dt;
        while (bursts.length && bursts[0].age >= burstTime) bursts.shift();
        if (travel >= reach) return bursts.length > 0;
        const next = Math.min(reach, travel + dt * speed);
        for (const ray of rays) {
          hitCircle(x, y, reach + WIDTH / 2, dmg, {
            skip: hit, periodic: true, motionQuiet: true, dx: ray.dx, dy: ray.dy,
            each: a => { bursts.push({ x: a.x, y: a.y, age: 0 }); },
            test(a, ex, ey) {
              const along = ex * ray.dx + ey * ray.dy;
              const across = Math.abs(ex * ray.dy - ey * ray.dx);
              return along >= travel && along <= next && across < WIDTH / 2 + a.r * .5;
            },
          });
        }
        travel = next;
        return travel < reach || bursts.length > 0;
      },
      draw() {
        if (travel < reach) {
          const shot = UI.img['skill/seq/shot-' + element];
          const fade = clamp((reach - travel) / 30, 0, 1);
          const trails = reduceMotion ? 1 : 4;
          for (const ray of rays) {
            for (let i = trails; i > 0; i--) {
              const distance = travel - i * 23;
              if (distance <= 0) continue;
              drawTurkiyeBlade(x, y, ray, distance, WIDTH, color, shot, 1 - i * .15, fade * (.36 - i * .07));
            }
            drawTurkiyeBlade(x, y, ray, travel, WIDTH, color, shot, 1, fade);
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.fillStyle = color;
            for (let i = 0; i < (reduceMotion ? 1 : 6); i++) {
              const drift = (travel + i * 17) % 100;
              if (drift > travel) continue;
              const side = (i % 2 ? -1 : 1) * (3 + drift * .15);
              const q = R3D.proj(x + ray.dx * (travel - drift) - ray.dy * side,
                y + ray.dy * (travel - drift) + ray.dx * side, 24);
              ctx.globalAlpha = fade * (1 - drift / 100) * .65;
              ctx.beginPath();
              ctx.arc(q.x, q.y, (1 + i % 3 * .45) * q.s, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.restore();
          }
        }
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = color;
        ctx.fillStyle = color;
        for (const burst of bursts) {
          const p = burst.age / burstTime;
          const q = R3D.proj(burst.x, burst.y, 16);
          ctx.globalAlpha = (1 - p) * .8;
          ctx.lineWidth = 2 * q.s;
          ctx.beginPath();
          ctx.arc(q.x, q.y, (reduceMotion ? 14 : 8 + p * 15) * q.s, 0, Math.PI * 2);
          ctx.stroke();
          ctx.globalAlpha = (1 - p) ** 2 * .55;
          ctx.beginPath();
          ctx.arc(q.x, q.y, 7 * q.s, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      },
    };
  }

  function drawTurkiyeBlade(x, y, ray, travel, width, color, shot, scale, alpha) {
    if (travel <= 0) return;
    const back = { ...R3D.proj(x + ray.dx * (travel - 62), y + ray.dy * (travel - 62), 24) };
    const tip = R3D.proj(x + ray.dx * travel, y + ray.dy * travel, 24);
    const length = Math.hypot(tip.x - back.x, tip.y - back.y) * 1.3 * scale;
    const half = width * tip.s / 2 * 1.3 * scale;
    ctx.save();
    ctx.translate(tip.x, tip.y);
    ctx.rotate(Math.atan2(tip.y - back.y, tip.x - back.x));
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = alpha;
    if (shot?.naturalWidth) {
      ctx.drawImage(shot, -length, -half, length, half * 2);
    } else {
      const glow = ctx.createLinearGradient(-length, 0, 0, 0);
      glow.addColorStop(0, 'transparent');
      glow.addColorStop(.35, color);
      glow.addColorStop(1, '#fff');
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-length, half * .45);
      ctx.quadraticCurveTo(-length * .28, -half, 0, 0);
      ctx.strokeStyle = glow;
      ctx.shadowColor = color;
      ctx.shadowBlur = 14 * scale;
      ctx.lineWidth = Math.max(1, 7 * tip.s * scale);
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.globalAlpha *= .88;
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = Math.max(.6, 1.6 * tip.s * scale);
      ctx.beginPath();
      ctx.moveTo(-length * .76, half * .04);
      ctx.quadraticCurveTo(-length * .27, -half * .66, 0, 0);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 끌지 않고 쓸 때의 자리: 전장에서 가장 가까운 외계인, 없으면 바라보는 방향 앞 120 (GDD 0-17)
  function autoTarget() {
    const h = G.hero; let best = null, bd = 1e9;
    for (const a of G.fighters) { if (a.team === h.team || a.dead || a.entering) continue; const d = Math.hypot(a.x - h.x, a.y - h.y); if (d < bd) { bd = d; best = a; } }
    return best ? { x: best.x, y: best.y } : { x: h.x + h.dir.x * 120, y: h.y + h.dir.y * 120 * .8 };
  }
  // 스킬 대표 그림 (13차 60장): 그림 한 장을 코드로 키우기·늘이기·돌리기·사라지기. 판정·조준 표시는 그대로
  // 흔들림 설정과 움직임 줄이기 설정에 따라 추가 효과를 적용해요.
  const layerFx = () => settings.shake && !reduceMotion;
  function skillArt(sk, n, m, tx, ty, ang, x0, y0, landed = false) {
    if (SKILL_MOTION[activeSkill?.id]) return;
    const h = activeSkill?.hero ?? G.hero, k = m.k, img = 'skill/u/' + h.country.key + '-' + n;
    const b = { img, ang, black: k === 'vortex', playback: sk.type, landed, cleanId: h.country.key + '-' + n }, dist = Math.hypot(tx - x0, ty - y0);
    if (k === 'lob' || k === 'javelin3') return;
    if (sk.type === 'zone') {
      const z = G.zones[G.zones.length - 1];
      z.showArt = () => {
        if (layerFx()) G.skillFlash = .06;
        sfx('art', z.x, z.y, (z.life || SKB.ZONE_TIME) + SKILL_FADE, { ...b, mode: 'zone', z });
      };
      return;
    }
    if (layerFx()) G.skillFlash = .06;
    if (k === 'orbit') return sfx('art', h.x, h.y, 2, { ...b, mode: 'orbit' });   // 튀르키예 1
    if (sk.type === 'dash') {
      const d = h.dash;
      if (hasRideArt(activeSkill?.id)) return;
      if (k === 'leap') return;   // 착지 판정과 함께 독수리를 표시해요.
      if (k === 'blink') {
        commonSkillFx('line', x0, y0, 90, ang, n);
        commonSkillFx('line', tx, ty, 90, ang, n);
        for (const [x, y] of [[x0, y0], [tx, ty]]) sfx('art', x, y, .12, { ...b, mode: 'burst', S: RANGE.blink * 2 });
        return;
      }
      if (k === 'dashInv') { const w = d && d.wait || 0; return sfx('art', x0, y0, (d ? d.dur : .35) + .25 + w, Object.assign(b, { mode: 'front', S: RANGE.dashInv * 2, delay: w, tipped: feelOn(), dash: d })); }   // 룩셈부르크 1: 앞에 붙어 함께
      return sfx('art', x0, y0, (d ? (d.wait || 0) + d.dur * (k === 'returnDash' ? 2 : 1) : .35) + (d ? 0 : AFTER.TRAIL_TAIL), Object.assign(b, { mode: 'trail', H: RANGE.dash * 2, delay: d?.wait || 0, dash: d }));   // 지나간 길을 따라 늘어나요
    }
    if (sk.type === 'area') {
      if (k === 'fear' || k === 'phalanx' || k === 'crack') return sfx('art', h.x, h.y, .6, Object.assign(b, { mode: 'beam', len: k === 'phalanx' ? RANGE.phalanxLength : k === 'fear' ? RANGE.fear : Math.max(240, dist), H: k === 'phalanx' ? RANGE.phalanxWidth * 2 : k === 'fear' ? 200 : RANGE.crack * 2, floor: k === 'crack', base: k === 'phalanx' }));
      if (k === 'cone') {
        const [x, y] = coneOrigin(h.heroSkill.x, h.heroSkill.y, tx, ty, m.back);
        return sfx('art', landed ? tx : x, landed ? ty : y, .36 + SKILL_FADE,
          { ...b, mode: 'beam', len: RANGE.cone, H: 72, floor: true });
      }
      const rot = k === 'gust';
      if (k === 'pull') return sfx('art', tx, ty, .6, Object.assign(b, { mode: 'burst', flat: true, S: RANGE.pull * 2 / 1.1 }));   // 아일랜드 1 회오리: 바닥에 눕혀 범위 지름 안으로 (가장 클 때 1.1배 = 지름) · 디자인 요청
      return sfx('art', k === 'pole' ? h.x : tx, k === 'pole' ? h.y : ty, .6, Object.assign(b, { mode: 'burst', rot, S: (k === 'widen' ? RANGE.widenArt * 2 : k === 'chain3' ? RANGE.chain3 * 2 : RANGE.area * 2) }));
    }
    // 연사 그림은 탄 비행과 적중을 따라 재생해요.
  }
  const skillCasting = h => !!(h.cast || h.dash || h.barrage || h.skillDebit != null);
  function useQueuedSkill(h) {
    const queued = h.queuedSkill;
    if (!queued) return;
    if (performance.now() >= queued.expires || sLeft(queued.n) <= 0) {
      h.queuedSkill = null;
    } else if (!skillCasting(h)) {
      useSkill(queued.n, queued.target);
    }
  }
  function useSkill(n = 1, target) {
    const r = G.run, h = G.hero;
    if (h?.moveDash || activeStatus(h, 'seal') || (n === 2 && h?.skillBattery?.firing())) return;   // 탑승 공격 중에는 2번을 쓸 수 없어요.
    if (G.scene !== 'play' || r?.phase !== 'fight' || sLeft(n) <= 0 || h.dead) return;
    const tg = target || (h.ctrl !== 'local' && hasCmdAim(h) ? { x: h.cmd.aimX, y: h.cmd.aimY } : autoTarget());
    if (skillCasting(h)) {
      h.queuedSkill = { n, target: { x: tg.x, y: tg.y, pc: tg.pc }, expires: performance.now() + 600 };
      return;
    }
    h.queuedSkill = null;
    if (h.skillBattery) h.skillBattery.mounted = false;
    if (h.throwM && !h.throwM.released && h.throwM.t / h.throwM.k <= .3) { h.throwM = null; h.handEmpty = false; }
    if (h.bowM && !h.bowM.rel && !h.bowM.skill && h.bowM.t <= .3) h.bowM = null;
    if (h.swing && !h.swing.hit && h.swing.t < .1) h.swing = null;
    lockNormalAttacks(0);
    const slot = BAL.SKILL_SHARED ? 1 : n;
    const uses = r.itemSkills?.[slot] > 0 ? r.itemSkills : r.skillsLeft;
    uses[slot]--;
    h.skillDebit = { uses, slot };
    const itemAtk = atkMul(), sk = skillOf(h.country, n), dmg = SKB.DMG * h.st.F * itemAtk, m = sk.mod || {};
    const reach = tg.pc ? Math.min(1, AIM_RANGE / (Math.hypot(tg.x - h.x, tg.y - h.y) || 1)) : 1;
    const { x: tx, y: ty } = clampAim(h.x + (tg.x - h.x) * reach, h.y + (tg.y - h.y) * reach);
    let ang = Math.atan2(ty - h.y, tx - h.x); if (Math.hypot(tx - h.x, ty - h.y) < (m.k === 'cone' ? .001 : 4)) ang = Math.atan2(h.dir.y, h.dir.x);
    if (m.k !== 'orbit') h.dir = { x: Math.cos(ang), y: Math.sin(ang) };   // 고른 쪽을 바라봐요 (튀르키예 1은 예외)
    const hx0 = h.x, hy0 = h.y, oo = { sk, n, dmg, ang, x0: hx0, y0: hy0, dx: Math.cos(ang), dy: Math.sin(ang), tx, ty, mod: m };
    const id = h.country.key + '-' + n;
    const source = h.country.key === 'korea' ? { id, hero: h, itemAtk } : { id, hero: h, n, type: sk.type, itemAtk, sceneStart: cleanTime };
    if (SKILL_MOTION[id]) source.motionCast = oo;
    const battery = n === 1 && SKILL_BATTERIES.has(id);
    if (!battery && (source?.type === 'dash' || BODY_RIDEABLE.has(id))) {
      const body = startSkillBody(source, hx0, hy0, ang);
      if (body) placeSideBody(body, h, ang, 26, 10);
    } else if (!battery && (source.type === 'area' || BODY_AT_HERO.has(id))) {
      const reach = Math.min(SCENE_SKILL.bodyLead, Math.hypot(tx - hx0, ty - hy0));
      startSkillBody(source, hx0 + oo.dx * reach, hy0 + oo.dy * reach, ang);
    }
    const activate = landed => {
      finishCast(h);
      const x0 = h.x, y0 = h.y;
      withSkill(source, () => {
        if (SKILL_FN[sk.type](oo) !== false) skillArt(sk, n, m, tx, ty, ang, x0, y0, landed);
      });
    };
    if (m.k === 'cannon' && layerFx()) G.skillFlash = .06;
    h.heroSkill = { n, a: ang, x: hx0, y: hy0, tx, ty, start: G.combatT, source };
    if (STAGED[id] && hasStageFx(id)) {   // 단계 그림 (EDD2-20): 목표 자리(가까이 쓰는 스킬은 판정 자리)에 fx1 → 첫 피해 때 fx2
      const near = STAGED_NEAR.has(id), at = near ? STAGED_AT[id](hx0, hy0, oo.dx, oo.dy) : [tx, ty];
      (G.stageFx ||= []).push({ id, source, flip: oo.dx < 0, hx: hx0, hy: hy0, tx, ty, x: at[0], y: at[1],
        t0: cleanTime, lead: Math.max(.25, Math.min(1.2, (source.motionLead ?? source.sceneFlight ?? .48) + .02)), hit: null });
    }
    const previousCast = h.cast;
    if (battery) withSkill(source, () => startSkillBattery(oo, id));
    else if (m.k !== 'cannon' && feelOn() && (sk.type === 'area' || sk.type === 'barrage')) {   // 연결체는 도착하는 프레임에 판정과 그림을 발동해요
      const area = sk.type === 'area', link = area && !AREA_AT_HERO.includes(m.k), strike = area ? FEEL_T.AREA_PREP + FEEL_T.AREA_HIT : FEEL_T.AIM_PREP, fly = link ? flyT(h.x, h.y, tx, ty) : 0;
      if (source && link) source.sceneFlight = strike + fly;
      if (source.motionCast && area) source.motionLead = strike + fly;
      castStart(area ? 'area' : 'aim', area ? strike + FEEL_T.AREA_BACK : FEEL_T.AIM_PREP, ang, { pending: true });
      withSkill(source, () => after(strike, () => {
        if (!link) { activate(false); return; }
        const style = AREA_LINK[m.k] || 'orb', origin = skillTip(h);
        launchSkillArt(id, origin, h.y, tx, ty, fly, {
          style, linkX: style === 'orb' ? origin.x : h.x,
          linkDmg: dmg * LINK_DMG, arrive: () => activate(true),
        });
      }, h.cast));
    } else withSkill(source, () => {
      const fired = SKILL_FN[sk.type](oo);
      if (fired !== false && !(feelOn() && m.k === 'blink')) skillArt(sk, n, m, tx, ty, ang, hx0, hy0);
      if (!h.cast?.pending) h.skillDebit = null;
    });
    if (h.cast && h.cast !== previousCast) {
      h.cast.type = sk.type;
      if (SKILL_CAST_PREP.has(id)) {
        source.prepTime = {
          cannon: CANNON.PREP, dash: FEEL_T.DASH_PREP, aim: FEEL_T.AIM_PREP,
          area: FEEL_T.AREA_PREP + FEEL_T.AREA_HIT, throw: FEEL_T.THROW_REL, bowUp: FEEL_T.BOW_REL,
        }[h.cast.k];
      }
    }
    if (!battery && tg.pc && m.k !== 'orbit' && m.k !== 'cone' && m.k !== 'cannon') {
      const [x, y] = id === 'chile-2' ? zoneCenter(tx, ty) : [tx, ty];
      sfx('aimFlash', x, y, .35, { r: aimR(sk, id) });
    }   // PC: 쓰는 순간만 커서 자리에 목표 원
    // 외침: 그 나라에서 유명한 말 (번역 안 함) + 스킬 이름(설정 언어)
    G.msgs = G.msgs.filter(m => !m.shout || m.owner !== h);
    const nameKey = (n === 2 ? 'skill2.name.' : 'skill.name.') + String(G.country.no).padStart(2, '0');
    const name = t_(nameKey);
    G.msgs.push({ text: skillOf(G.country, n).shout, sub: name, t: n === 2 ? 1.6 : 1.2, life0: n === 2 ? 1.6 : 1.2, shout: true, owner: h, rtl: G.country.lang === 'he' });   // 2번 외침은 길어서 1.6초
    if (settings.shake && h.country.key === 'korea' && sk.type !== 'area' && m.k !== 'turtle') G.shake = Math.max(G.shake, 2);
    AUDIO.play('skill');
    AUDIO.voice(`assets/sound/shout/${String(G.country.no).padStart(2, '0')}-${G.country.key}-${n}.mp3`);   // 외침 목소리 (사용자 "만들어" 2026-11-26): 파일이 아직 없으면 조용히 넘어가요 · 나면 배경음 덕킹
  }
  function updateSkillTimers(dt) {
    for (const tm of G.timers) {
      tm.t -= dt;
      if (tm.t <= 0 && !tm.done) {
        tm.done = true;
        withFighter(tm.fighter, () => withSkill(tm.source, tm.fn));
      }
    }
    G.timers = G.timers.filter(tm => !tm.done);
  }

  function updateFighterSkills(dt) {
    const h = G.hero, f = FIELD.floor;
    const cast = h.cast;
    if (cast) cast.t += dt;
    if (h.poseFollow && (h.poseFollow.t += dt) >= h.poseFollow.life) h.poseFollow = null;
    if (h.wpop > 0) h.wpop = Math.max(0, h.wpop - dt);
    const turtleWait = h.dash?.k === 'turtle' ? Math.max(0, h.dash.wait) : 0;
    if (h.dash?.k === 'turtle' && cast.t + 1e-9 >= TURTLE.PREP && !h.dash.braced) {
      h.dash.braced = true;
      h.skillDebit = null;
      AUDIO.play('impSlash');
    }
    if (h.dash && h.dash.wait > 0 && (h.dash.k !== 'turtle' || dt + 1e-9 < turtleWait)) { h.dash.wait -= dt; h.moving = false; }   // 웅크리는 동안은 제자리 (GDD 0-20)
    else if (h.dash) withSkill(h.dash.source, () => {   // 돌진: 0.35초에 260 · 길 위 외계인 1번씩
      const d = h.dash, m = d.mod, width = dashRadius(d.k);
      if (h.cast?.pending) finishCast(h);
      if (d.k === 'turtle' && !d.started) {
        d.started = true;
        d.wait = 0;
        AUDIO.play('impSmash');
        if (layerFx()) G.kick = { x: d.dx, y: d.dy, t: 0, amount: 1 };
      }
      const travel = dt - turtleWait;
      d.t += travel > 1e-9 ? travel : 0;
      d.gT -= dt;
      // 시작 → 끝 사이를 시간 비율로 (끝은 언제나 그 자리). 지그재그·곡선은 옆으로 비껴 가다 끝에서 만나요
      const q = Math.min(1, d.t / d.dur);
      const sq = d.k === 'accel' ? .5 * q + .5 * q * q : q;   // 폴란드 1: 달릴수록 빨라져요 (평균 1)
      const ux = (d.ex - d.sx) / (d.L || 1), uy = (d.ey - d.sy) / (d.L || 1);
      const off = d.k === 'zigzag' ? 46 * (q < 1 / 3 ? q * 3 : q < 2 / 3 ? 1 - (q - 1 / 3) * 6 : -1 + (q - 2 / 3) * 3)   // 아일랜드 2: 두 번 꺾기
        : d.k === 'curve' ? Math.sin(Math.PI * q) * Math.min(160, d.L * .3) : 0;   // 튀르키예 2: 둥글게 휘어지며
      const px = h.x, py = h.y;
      const nextX = clamp(d.sx + (d.ex - d.sx) * sq - uy * off, f.x0 + 12, f.x1 - 12);
      const nextY = clamp(d.sy + (d.ey - d.sy) * sq + ux * off * .8, f.y0 + 22, f.y1);
      moveFighter(h, nextX - px, nextY - py);
      let dx = h.x - px, dy = h.y - py; { const l = Math.hypot(dx, dy); if (l > .01) { dx /= l; dy /= l; } else { dx = ux; dy = uy; } }
      d.dx = dx; d.dy = dy;
      const angle = Math.atan2(dy, dx);
      const body = d.source?.body || startSkillBody(d.source, h.x, h.y, angle);
      if (body) placeSideBody(body, h, angle, 26, 10);
      h.moving = true; h.walkT += dt; d.path.push([h.x, h.y]);
      const offs = d.k === 'clones' ? [0, 30, -30] : [0];   // 스웨덴 1: 은빛 분신 2명이 양옆에서
      if (d.gT <= 0) { const lite = feelOn(); d.gT = NO_AFTER ? .03 : lite ? AFTER.GHOST_GAP : .045; const g = heroLookNow(); for (const o of offs) if (!NO_AFTER || (o && AFTER_EXC.clones)) G.fx.push({ kind: 'ghost', key: g.key, x: h.x - dy * o, y: h.y + dx * o * .8, cell: g.cell, flip: g.flip, folder: g.folder, t: 0, life: NO_AFTER ? .035 : AFTER.GHOST_LIFE, clone: !!o, dash: d, lite: lite && !o }); }   // 잔상 줄이기: 0.075초마다 0.15초 → 동시에 최대 2개

      for (const o of (d.k === 'leap' || (d.k === 'turtle' && d.t === 0) ? [] : offs)) for (const a of targetsOf(G.hero)) if (!a.dead && !fighterProtected(a) && !a.entering && !d.hit.has(a) && onSkillFloor(a) && Math.hypot(a.x - (h.x - dy * o), a.y - (h.y + dx * o * .8)) < a.r + width) {
        d.hit.add(a); let dmg = d.dmg;
        if (d.k === 'focus') { if (!d.first) { d.first = a; dmg = d.base * m.first; } else dmg = d.base * m.rest; }   // 스페인 1: 첫 마리에 몰아서
        if (d.k === 'accel') dmg = d.base * (m.from + (m.to - m.from) * Math.min(1, d.t / d.dur));   // 뒤에 맞을수록 세게
        if (d.k === 'turtle') {
          const contact = koreaContact(a, h.x, h.y, dx, dy);
          damage(a, dmg, dx, dy, true, { finisher: true, skill: true, turtle: true, afterX: h.x, afterY: h.y });
          if (d.hit.size === 1) koreaImpactBeat(contact.x, contact.y, 2, .03, true);
          AUDIO.play('impSmash');
        } else {
          damage(a, dmg, dx, dy, true, { finisher: true, skill: true, marking: d.k === 'mark', afterX: h.x - dy * o, afterY: h.y + dx * o * .8, deferKnock: d.k === 'wallSlam' && a.type !== 'boss', afterPart: d.k === 'focus' && d.first === a ? 'first' : 'dash' });
          if (d.source) skillContact(d.source, a, h.x - dy * o, h.y + dx * o * .8, dx, dy);
        }
        if (d.k === 'mark') { a.mark = m.t; a.markX = m.x; }   // 덴마크 1: 표식 2초
        if (d.k === 'invHit' && d.inv < m.max - 1e-6) { d.inv += m.per; }   // 헝가리 2: 맞힐 때마다 무적 +0.2초
        if (d.k === 'seal') {
          d.ramAt = d.t;
          applyStatus(a, 'finland-1');
        }            // 핀란드 1: 눈에 덮여 1초 공격 못 함 (보스 0.3초 멈춤)
        if (d.k === 'wallSlam' && a.type === 'hero') d.carry.push(a);   // 프랑스 2: 앞으로 밀고 가요
      }
      for (let i = 0; i < d.carry.length; i++) {
        const a = d.carry[i];
        if (a.dead || fighterProtected(a)) continue;
        applyStatus(a, 'france-2');
        moveFighter(a, h.x + dx * (30 + i * 10) - a.x, h.y + dy * (30 + i * 10) * .8 - a.y);
        a.stun = AFTER_EFFECT['france-2'].time;
        a.kb = null;
      }
      if (d.k === 'seeds' && d.seeds < 3 && d.t >= d.dur * (.2 + d.seeds * .3)) { d.seeds++; seedEnt(h.x, h.y, d.base * m.seed); }   // 뉴질랜드 2: 씨앗 3개
      if (d.k === 'prints') { d.pT += Math.hypot(h.x - px, h.y - py); if (d.pT > 22) { d.pT = 0; G.marks.push({ x: h.x, y: h.y, a: Math.atan2(dy, dx), t: 0, life: 2, tick: .5, source: d.source, dmg: d.base / m.div }); } }   // 오스트리아 1: 말발굽 자국
      if (d.t >= d.dur && d.k === 'returnDash' && !d.back) { d.back = true; d.t = 0; d.sx = h.x; d.sy = h.y; d.ex = d.x0; d.ey = d.y0; d.L = Math.hypot(d.ex - d.sx, d.ey - d.sy); d.hit = new Set(); }   // 이스라엘 2: 원래 자리로   // 이스라엘 2: 베고 원래 자리로
      else if (d.t >= d.dur) {
        if (d.k === 'wallSlam') for (const a of d.carry) {   // 벽에 부딪히면 더 아파요
          if (a.dead) continue;
          const nearWall = a.x < f.x0 + a.r + 6 || a.x > f.x1 - a.r - 6 || a.y < f.y0 + 16 || a.y > f.y1 - 6;
          if (a.skillKnock?.deferred) {
            // 돌진에서 놓일 때 기존 밀기 방향으로 한 번만 튕겨요.
            a.skillKnock.x = dx; a.skillKnock.y = dy;
            a.skillKnock.deferred = false;
          }
          if (nearWall) {
            damage(a, d.base * m.slam, dx, dy, true, { skill: true });
            if (d.source) skillBlast(d.source, a.x, a.y, 40);
            AUDIO.play('impact');
          }
        }
        if (d.k === 'iai') { const x0 = d.x0, y0 = d.y0, x1 = h.x, y1 = h.y; after(.4, () => { hitSeg(x0, y0, x1, y1, RANGE.iai, d.base * m.cut); commonSkillFx('line', (x0 + x1) / 2, (y0 + y1) / 2, Math.max(80, Math.hypot(x1 - x0, y1 - y0)), Math.atan2(y1 - y0, x1 - x0)); sfx('art', x0, y0, .35, { img: 'skill/u/' + h.country.key + '-1', mode: 'beam', ang: Math.atan2(y1 - y0, x1 - x0), len: Math.max(80, Math.hypot(x1 - x0, y1 - y0)), H: RANGE.iai * 2, bright: true }); AUDIO.play('impSlash'); }); }   // 일본 1: 칼을 넣는 순간 지나간 줄 전체
        if (d.k === 'focus') commonSkillFx('line', (d.x0 + h.x) / 2, (d.y0 + h.y) / 2,
          Math.max(80, Math.hypot(h.x - d.x0, h.y - d.y0)), d.a0, 1);
        if (d.k === 'invHit' && d.inv) h.skillT = Math.max(h.skillT, d.inv);
        if (d.k === 'spearEnd') G.shots.push(fromTip({ kind: 'lance', source: d.source, x: h.x + dx * 16, y: h.y + dy * 16, vx: dx * TEMP.SHOT_SPEED * 1.3, vy: dy * TEMP.SHOT_SPEED * 1.3, dmg: d.base * m.spear, heroShot: 'spearEnd', life: .7, age: 0, skill: true, skillN: 2, hits: new Set() }, weaponTip(Math.atan2(dy, dx), 0, h), false, h));   // 그리스 2: 끝에서 창 던지기
        if (d.k === 'leap') {
          hitCircle(h.x, h.y, RANGE.leap, d.base * m.mul, { each(a, nx, ny) {
            if (d.source) skillRecoil(a, nx, ny, .05);
          } });
          if (hasStageFx(d.source?.id)) {
            sfx('eagleLanding', h.x, h.y, .9, { size: 320 });
          } else sfx('art', h.x, h.y, 6 * SKILL_FRAME + SKILL_FADE, {
            img: 'skill/u/mexico-1', ang: d.a0, playback: 'area', landed: true, S: RANGE.leap * 2,
          });
          if (hasEagleRide(d.source?.id)) d.source.eagleLanded = G.combatT;
          if (d.source) skillBlast(d.source, h.x, h.y, 70);
          AUDIO.play('impSmash');
        }
        if (d.k === 'echo') { const path = d.path.slice(), look = d.look, dm = d.base * m.clone; after(1, () => echoEnt(path, look, dm)); }   // 콜롬비아 2
        if (d.k === 'endSmash') {
          sfx('art', h.x, h.y, .36 + SKILL_FADE, { img: 'skill/u/germany-2', ang: Math.atan2(dy, dx), rot: true, S: RANGE.endSmash * 2 });
          hitCircle(h.x, h.y, RANGE.endSmash, d.base * m.smash, { afterPart: 'smash', each(a, nx, ny) { if (d.source) skillRecoil(a, nx, ny); } }); if (d.source) skillBlast(d.source, h.x, h.y, 60); AUDIO.play('impSmash'); }   // 독일 2: 끝에서 내려찍기
        if (d.k === 'turtle') endTurtle(h, d);
        else if (cast?.k === 'dash') {
          const recovery = d.k === 'iai' ? .4 : FEEL_T.DASH_BACK;
          cast.run = cast.t - FEEL_T.DASH_PREP;
          cast.dur = cast.t + recovery;
          h.attackLock = Math.max(h.attackLock, recovery + ATTACK_BACK);
        }
        if (d.source) skillLanding(d.source, h.x, h.y, 108);
        if (hasRideArt(d.source?.id)) d.source.rideEnded = G.combatT;
        endSkillBody(d.source, BODY.HOLD);
        // 돌진이 끝나는 순간 잔상·분신 꼬리·지나간 길 그림을 0초로 지워요 — 사용자 확정 2026-11-30 (기획 GDD 0-20 3), 11~20위 플레이 뒤)
        G.fx = G.fx.filter(e => !(e.dash === d && (e.kind === 'ghost' || e.mode === 'trail')));
        h.dash = null;
        G.fx = G.fx.filter(e => e.dash !== d);
      }
    });
    if (cast && !h.dash && cast.t + 1e-9 >= cast.dur && (!cast.pending || cast.k === 'area')) {
      if (cast.k === 'throw' && cast.hide) h.wpop = .08;
      h.cast = null;
    }
    if (h.barrage) withSkill(h.barrage.source, () => {   // 연사: 1.5초 동안 N발, 보는 방향으로
      const b = h.barrage, m = b.mod; b.t += dt;
      const BT = m.time || SKB.BARRAGE_TIME;
      while (b.n < b.N && b.t >= b.n * BT / b.N) {
        const last = b.n === b.N - 1;
        if (b.source) b.source.last = last;
        const a = b.ang + (b.N > 1 ? ((b.n % 3) - 1) * .06 : 0), dx = Math.cos(a), dy = Math.sin(a);
        if (m.k === 'arcs8') {   // 헝가리 1: 둘레 사방으로 빠르게 여덟 번 베기
          const q = b.ang + b.n * Math.PI / 4;
          hitCircle(h.x, h.y, RANGE.arcs8, b.base * m.mul, { motionAngle: q, test: (al, ex, ey) => { const u = Math.atan2(ey, ex) - q; return Math.abs(Math.atan2(Math.sin(u), Math.cos(u))) < Math.PI / 6; } });
          barrageArt(b.skillN, h.x, h.y, q);
          commonSkillFx('slash', h.x, h.y, 120, q); h.atkT = .1; if (feelOn()) followPose(q, .1, 1); b.n++; AUDIO.play('swing'); continue;
        }
        let kind = BARRAGE_SHOT[h.country.ranged] || 'streak', dmg = b.dmg, sp = TEMP.SHOT_SPEED * 1.25;
        const extra = {};
        if (m.k === 'pierce') { kind = 'lance'; extra.hits = new Set(); }                                      // 스위스 2: 꿰뚫기
        else if (m.k === 'bounce') { kind = 'beam'; extra.bounce = 1; }                                        // 미국 1: 벽에 한 번 튕김
        else if (m.k === 'lastHit') { const last = b.n === b.N - 1; kind = last ? 'star' : 'streak'; dmg = b.base * (last ? m.last : m.mul); }   // 네덜란드 1: 마지막 3배
        else if (m.k === 'boomer') { kind = 'boomerang'; extra.hits = new Set(); extra.big = RANGE.bigBoomer; dmg = b.base * m.out; extra.dmgBack = b.base * m.back; sp = TEMP.SHOT_SPEED; }   // 호주 1: 부메랑 5개 부채꼴 (기획 2026-11-25), 하나당 가고 오며
        else if (m.k === 'stick') { kind = 'axe'; dmg = b.base * m.mul; extra.stick = b.base / m.div; extra.life = .45; sp = TEMP.SHOT_SPEED * .9; }   // 캐나다 1: 바닥에 박혀 2초
        else if (m.k === 'lob') { kind = 'sling'; extra.lob = b.base * m.mul; dmg = 0; sp = 300; extra.life = clamp(Math.hypot(b.tx - h.x, b.ty - h.y) / sp, .12, 2.5); extra.noHit = true; }   // 이스라엘 1: 포물선으로 떨어진 자리
        else if (m.k === 'splash') { kind = 'streak'; extra.onHit = a2 => { hitCircle(a2.x, a2.y, 46, b.base / m.sdiv, { skip: new Set([a2]), heavy: false, main: false }); }; }   // 포르투갈 2: 옆으로 튀는 물방울
        else if (m.k === 'ricochet') { kind = 'axe'; dmg = b.base * m.mul; extra.bounces = m.n; extra.chain = new Set(); extra.onHit = ricochet; sp = TEMP.SHOT_SPEED; }   // 슬로바키아 2
        else if (kind === 'boomerang') extra.hits = new Set();
        if (m.k === 'stepThrust') {   // QA 고침 2026-11-27: 목표까지만 전진하고 그 자리에서 찔러요.
          const ex = b.tx - h.x, ey = b.ty - h.y;
          const step = 1 / Math.max(1, Math.hypot(ex / 12, ey / 10));
          moveFighter(h, ex * step, ey * step);
          kind = 'streak';
        }
        const angs = m.k === 'boomer' ? [-2, -1, 0, 1, 2].map(i => a + i * m.fan) : [a];   // 호주 1: 다섯 갈래
        if (m.k === 'boomer') extra.hits = null;   // 부메랑마다 따로 (아래에서 새로)
        const volley = angs.length > 1 ? new Set() : null;
        if (m.k === 'pierce') extra.heroShot = m.k;
        if (m.k === 'lastHit' && b.n === b.N - 1) extra.big = RANGE.bigLast;
        for (const q of angs) {
          const sh = fromTip(Object.assign({ volley, kind, source: b.source, last, x: h.x + Math.cos(q) * 16, y: h.y + Math.sin(q) * 16, vx: Math.cos(q) * sp, vy: Math.sin(q) * sp, dmg, life: 1.4, age: 0, skill: true, skillN: b.skillN }, extra, m.k === 'boomer' ? { hits: new Set() } : null), weaponTip(q, 0, h), false, h);
          if (sh.lob != null) {
            sh.lobR = m.r;
            sh.landX = clamp(sh.x + sh.vx * sh.life, f.x0, f.x1);
            sh.landY = clamp(sh.y + sh.vy * sh.life, f.y0, f.y1);
            sh.vx = (sh.landX - sh.x) / sh.life; sh.vy = (sh.landY - sh.y) / sh.life;
          }
          sh.motionPort = b.n;
          if (sh.source?.id === 'canada-1') {
            sh.runnerX = h.x;
            sh.runnerY = h.y;
          }
          G.shots.push(sh);
          if (SKILL_MOTION[b.source?.id] === 'volley') {
            motionImpact(b.source, sh.x, sh.y, 30, { angle: q, fire: true, port: b.n });
          }
        }
        h.rangedT = .2; h.aimShot = a; h.atkT = .12; h.shotT = G.combatT; b.n++;
        AUDIO.play('attack');
      }
      if (b.source?.body) placeSideBody(b.source.body, h, b.ang, 30, 10);
      if (b.t >= BT) {
        endSkillBody(b.source);
        h.barrage = null;
      }
    });
  }

  function updateSharedSkills(dt) {
    for (const mk of G.marks) {   // 바닥 자국: 밟는 외계인 0.5초마다
      mk.t += dt; mk.tick -= dt;
      if (mk.tick <= 0) { mk.tick += .5; withSkill(mk.source, () => hitCircle(mk.x, mk.y, RANGE.print, mk.dmg, { heavy: false, main: false, test: al => G.combatT - (al.printT == null ? -9 : al.printT) >= .49, each: al => { al.printT = G.combatT; } })); }   // 같은 외계인은 자국 여러 개에 같이 밟혀도 0.5초에 한 번 (QA M2)
    }
    G.marks = G.marks.filter(mk => mk.t < mk.life);
    G.ents = G.ents.filter(e => withSkill(e.source, () => e.update(dt)) !== false);
    for (const z of G.zones) withSkill(z.source, () => {   // 설치: 지름 180 구역 3초
      z.t += dt;
      updateZoneLink(z, dt);
      if (z.flightOrigin && z.releaseT == null) z.releaseT = z.t;
      if (z.t < 0) return;
      if (z.rooted) for (const a of targetsOf(G.hero)) {
        if (a.dead || fighterProtected(a) || z.rooted.has(a) || !inStatusZone(a, z)) continue;
        z.rooted.add(a);
        a.fernRootUntil = G.combatT + (a.type === 'boss' ? .25 : .5);
      }
      if (!z.impact) {
        z.impact = true;
        const body = startSkillBody(z.source, z.x, z.y, z.bodyAngle);
        if (body) {
          body.zone = z;
          if (BODY_AT_HERO.has(body.id)) endSkillBody(z.source);
        }
        if (z.source && !['trap', 'gather'].includes(z.k)) skillBlast(z.source, z.x, z.y, SKB.ZONE_D / 2);
        applyLinkHits(z);
        z.showArt?.();
        if (z.launch) AUDIO.play('impact');
        if (z.k === 'ring6') motionImpact(z.source, z.x, z.y, RANGE.zone);
        if (z.k === 'ring6') {   // QA 고침 2026-11-27: 도착 안쪽 피해는 경계 횟수와 별도예요.
          for (const a of targetsOf(G.hero)) {
            if (a.dead || a.entering || !onSkillFloor(a)) continue;
            const inside = Math.hypot(a.x - z.x, (a.y - z.y) / RANGE.ring6Ratio) < RANGE.zone;
            z.inside.set(a, inside);
            if (inside) {
              damage(a, z.base * z.mod.inner, 0, 0, false, { skill: true, afterX: z.x, afterY: z.y });
              if (z.source) skillRecoil(a, a.x - z.x, a.y - z.y, z.source.blast?.beat);
            }
          }
        }
      }
      if (z.k === 'rings') {   // 미국 2: 1초마다 퍼지는 고리가 지나가며 맞혀요
        if (z.t >= z.nextRing && z.nextRing < SKB.ZONE_TIME - .5) {
          motionImpact(z.source, z.x, z.y, RANGE.zonePulse);
          z.rings.push({ t0: z.t, hit: new Set() });
          z.nextRing = z.nextRing === 0 ? 1.15 : z.nextRing + 1;
          commonSkillFx('ring', z.x, z.y, RANGE.zonePulse * 2, 0, z.skillN);
          AUDIO.play('tink');
        }
        for (const rg of z.rings) { const r = (z.t - rg.t0) / .6 * RANGE.zonePulse; if (r > RANGE.zonePulse + RANGE.ringTravelExtra) continue;
          hitCircle(z.x, z.y, r + RANGE.ringOuter, z.base / z.mod.div, {
            skip: rg.hit, heavy: false, main: false, periodic: true, test: (a, ex, ey, d) => d > r - RANGE.ringInner,
            each: z.source && rg === z.rings[0] ? (a, nx, ny) => skillRecoil(a, nx, ny, z.source.blast?.beat) : undefined,
          }); }
        return;
      }
      if (z.k === 'trap') {   // 스위스 1: 처음 들어온 외계인에게 창이 한 번 크게 → 구역 사라짐
        if (z.t <= .2) return;
        const a = targetsOf(G.hero).find(alien => !alien.dead && !alien.entering &&
          onSkillFloor(alien) && Math.abs(alien.x - z.x) / RANGE.zone + Math.abs(alien.y - z.y) / (RANGE.zone * RANGE.zoneEdgeRatio) < 1);
        if (!a) return;
        if (z.source) skillBlast(z.source, a.x, a.y, 50);
        damage(a, z.base * z.mod.mul, 0, 1, true, { finisher: true, skill: true, afterX: z.x, afterY: z.y });
        if (z.source) skillRecoil(a, a.x - z.x, a.y - z.y, z.source.blast?.beat);
        // QA 고침 2026-11-27: 발동시킨 적 주위 50px에 추가 피해.
        motionImpact(z.source, z.x, z.y, RANGE.zone, { hitX: a.x, hitY: a.y });
        hitCircle(a.x, a.y, RANGE.trapBurst, z.base * .5, { skip: new Set([a]), motionQuiet: true, test: (other, ex, ey) => Math.hypot(ex, ey) <= RANGE.trapBurst });
        if (!z.source) commonSkillFx('impact', a.x, a.y, 120, 0, 1);
        AUDIO.play('impSmash');
        z.t = 99;
        return;
      }
      if (z.k === 'ring6') {   // 스웨덴 2: 활성 원진의 경계 피해 (한 마리 최대 3번)
        if (z.t < 0) return;
        for (const a of targetsOf(G.hero)) { if (a.dead || a.entering || !onSkillFloor(a)) continue; const inn = Math.hypot(a.x - z.x, (a.y - z.y) / RANGE.ring6Ratio) < RANGE.zone, was = z.inside.get(a);
          if (was != null && was !== inn && (z.cnt.get(a) || 0) < z.mod.max) { motionImpact(z.source, a.x, a.y, 30, { local: true }); z.cnt.set(a, (z.cnt.get(a) || 0) + 1); damage(a, z.base * z.mod.mul, 0, 0, false, { skill: true, afterX: z.x, afterY: z.y }); AUDIO.play('impSlash'); }
          z.inside.set(a, inn); }
        return;
      }
      if (z.k === 'gather') {   // 캐나다 2: 도착 후 1초 동안 가운데로 모았다가 한 번에 터져요
        if (z.t < 0 || z.boom) return;
        const gatherDt = Math.max(0, Math.min(z.t, z.life) - Math.max(0, z.t - dt));
        const effect = AFTER_EFFECT['canada-2'];
        for (const a of targetsOf(G.hero)) {
          if (a.dead || fighterProtected(a) || a.entering || a.type !== 'hero' || !onSkillFloor(a)) continue;
          const ex = z.x - a.x, ey = z.y - a.y, d = Math.hypot(ex, ey);
          if (d <= 8 || d >= RANGE.zone) continue;
          const distance = Math.min(d, effect.power * gatherDt);
          moveFighter(a, ex / d * distance, ey / d * distance);
          a.stun = effect.time;
          applyStatus(a, 'canada-2');
        }
        if (z.t >= z.life && !z.boom) { z.boom = true; hitCircle(z.x, z.y, RANGE.zone, z.base * z.mod.mul); AUDIO.play('impSmash'); }
        return;
      }
      if (z.k === 'corners') {   // 이탈리아 1: 네 모서리에서 짧은 창이 가운데로 동시에
        if (!z.boom) { z.boom = true; const sk = new Set(); hitCircle(z.x, z.y, RANGE.corners, z.base * z.mod.mul, { skip: sk, motionQuiet: true }); hitCircle(z.x, z.y, Math.hypot(RANGE.zone, RANGE.zone * RANGE.zoneEdgeRatio), z.base * z.mod.edge, { skip: sk, test: (a, ex, ey) => Math.abs(ex) < RANGE.zone && Math.abs(ey) < RANGE.zone * RANGE.zoneEdgeRatio }); AUDIO.play('impact'); }
        return;
      }
      if (z.t + 1e-9 >= z.nextTick && z.nextTick < (z.life || SKB.ZONE_TIME)) {
        // 첫 틱을 착지에서 소진하고 나머지는 기존 시각을 유지해요.
        const periodic = z.nextTick > 0;
        z.nextTick += z.nextTick === 0 && !z.arrows ? SKB.ZONE_TICK * 1.5 : SKB.ZONE_TICK;
        hitCircle(z.x, z.y, z.r, z.dmg, { heavy: false, main: false, periodic, afterZone: z });
        if (z.slow) commonSkillFx('ring', z.x, z.y, RANGE.zonePulse * 2, 0, z.skillN);
      }
    });
    G.zones = G.zones.filter(z => {
      if (z.t < (z.life || SKB.ZONE_TIME) + (z.k === 'gather' ? .05 : 0)) return true;
      if (z.source?.id === 'chile-2' && hasStageFx('chile-2')) {
        sfx('chileWindEnd', z.x, z.y, .9 + dt, { source: z.source, t: -dt });
      }
      endSkillBody(z.source);
      for (const e of G.fx) if (e.type === 'art' && e.z === z) {
        z.artEnd = e.t;
        e.life = e.t + SKILL_FADE;
      }
      return false;
    });
  }
  // 지금 몸 그림 칸 (돌진 잔상용)
  function heroLookNow(h = activeSkill?.hero ?? G.hero) {
    const aim = Math.atan2(h.dir.y, h.dir.x), [cell, flip] = heroDir(aim, h), bf = bodyFrame(h, cell);
    return { key: h.country.key, cell: bf.cell, folder: bf.folder, flip };
  }
  // at(x, 바닥y, fn)은 캔버스 효과를 3D 전장의 원근에 맞춰 그려요.
  const SKILL_FLOOR_RATIO = .62;
  // 탄 그리기 (s.big = 크게: 호주 1 큰 부메랑)
  function drawShotS(s, lift) {
    if (s.skill) return drawSkillShot(s);
    if (s.kind === 'quake') return drawShotS1(s, lift);
    const tk = s.ox != null ? Math.max(0, 1 - s.age / .12) : 0;
    if (tk > 0 || (s.tx != null && s.age < .25 && s.kind !== 'boomerang')) {
      ctx.save();
      if (s.tx != null && s.age < .25 && s.kind !== 'boomerang') { ctx.translate(s.tx, s.ty); ctx.rotate(Math.atan2(s.vy, s.vx)); ctx.beginPath(); ctx.rect(-2, -400, 2000, 800); ctx.clip(); ctx.rotate(-Math.atan2(s.vy, s.vx)); ctx.translate(-s.tx, -s.ty); }   // 무기 끝 뒤로는 안 그려요 (빛줄기 꼬리가 몸을 뚫지 않게)
      ctx.translate(s.ox * tk, s.oy * tk); drawShotS1(s, lift); ctx.restore(); return;
    }
    drawShotS1(s, lift);
  }
  function shotKind(kind, x, y, a, age, spin0, key) {
    if (spin0 != null) age += spin0 / 22;   // 도끼: 놓을 때 손에 든 각도에서 돌기 시작 (FX SPIN.axe 22)
    const bi = (kind === 'beam' || kind === 'bullet') && bulletImg(key);
    if (bi) return FX.cell(bi, 4, 1 + Math.floor(age / .05) % 2, x - Math.cos(a) * 19.8, y - Math.sin(a) * 19.8, a, 64);   // 탄 A·B 0.05초마다 번갈아, 64px
    FX.drawShot(kind, x, y, a, age, key);
  }
  function drawShotS1(s, lift) {
    const key = (s.owner ?? G.hero).country.key, y = s.y - 22 - lift, a = Math.atan2(s.vy, s.vx);
    if (s.kind === 'quake') {
      FX.drawShot(s.kind, s.x, y, a, s.age, key, s.radius ?? QUAKE.radius, s.age + s.life);
      return;
    }
    if (s.big) { ctx.save(); ctx.translate(s.x, y); ctx.scale(s.big, s.big); ctx.translate(-s.x, -y); shotKind(s.kind, s.x, y, a, s.age, s.spin0, key); ctx.restore(); }
    else shotKind(s.kind, s.x, y, a, s.age, s.spin0, key);
    if (s.boost && !reduceMotion) for (const [dt, al] of [[.04, .4], [.08, .2]]) { ctx.save(); ctx.globalAlpha *= al; shotKind(s.kind, s.x - s.vx * dt, y - s.vy * dt, a, s.age, s.spin0, key); ctx.restore(); }   // 무적 중 쏜 탄: 흰 잔상 2개 (0.04초 간격)
  }
  // ---- 스킬 그림과 조준 UI ----
  const SKW = '#FFFFFF', SKS = '#C9CED6', SKG = '#E8D9A8';
  function coneShape(x, y, r, angle, stroke, halfAngle = Math.PI / 3) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.arc(x, y, r, angle - halfAngle, angle + halfAngle);
    ctx.closePath();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  function floorRing(x, y, r, col, alpha = ctx.globalAlpha, ratio = 1) {
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = alpha * .55;
    ctx.strokeStyle = col;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * ratio, 0, Math.PI, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = SKW;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * ratio, 0, 0, Math.PI);
    ctx.stroke();
    ctx.restore();
  }
  // 목표 원 크기 = 실제 범위 (style-guide "조준 표시")
  function aimR(sk, id) {
    const k = sk.mod?.k;
    if (sk.type === 'zone') return k === 'rings' ? RANGE.zonePulse + RANGE.ringTravelExtra + RANGE.ringOuter : zoneRadius(id);
    if (sk.type === 'area') {
      if (k === 'widen') return RANGE.widen[2];
      if (k === 'twoRings') return RANGE.twoRingsOuter;
      if (k === 'phalanx') return RANGE.phalanxWidth;
      if (k === 'cannon') return RANGE.cannonBig;
      return (RANGE[k] ?? RANGE.area) * skillSizeRatio(id);
    }
    if (sk.type === 'dash') return k === 'turtle' ? sk.mod.r
      : k === 'leap' || k === 'endSmash' ? RANGE[k] : dashRadius(k);
    if (k === 'lob') return sk.mod.r;
    if (k === 'lastHit') return RANGE.projectile * RANGE.bigLast;
    if (k === 'boomer') return RANGE.projectile * RANGE.bigBoomer;
    return RANGE[k] ?? RANGE.projectile;
  }
  function clipSkillFloor() {
    const { x0, y0, x1, y1 } = FIELD.floor;
    ctx.beginPath();
    for (const [x, y] of [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]) {
      const p = R3D.proj(x, y);
      ctx.lineTo(p.x, p.y);
    }
    ctx.closePath();
    ctx.clip();
  }
  // 폰 끌기 조준 표시 (바닥 층, 캐릭터 아래)
  function drawAim(at, h = G.hero) {
    if (!aim || !aim.drag || !aim.t || G.scene !== 'play') return;
    const sk = skillOf(h.country, aim.n), k = (sk.mod || {}).k, f = FIELD.floor;
    const id = h.country.key + '-' + aim.n;
    const marker = R3D.proj(aim.t.x, aim.t.y);
    ctx.save();
    ctx.globalAlpha = aim.cancel ? .25 : .9;
    UI.circ(marker.x, marker.y, 7, null, SKW, 1.5);
    UI.circ(marker.x, marker.y, 2, SKW);
    ctx.restore();
    if (aim.n === 1 && SKILL_BATTERIES.has(id)) return;
    const tx = clamp(aim.t.x, f.x0 + 12, f.x1 - 12), ty = clamp(aim.t.y, f.y0 + 22, f.y1), R = aimR(sk, id),
      ang = Math.hypot(tx - h.x, ty - h.y) < (k === 'cone' ? .001 : 4) ? Math.atan2(h.dir.y, h.dir.x) : Math.atan2(ty - h.y, tx - h.x);
    if (k === 'cone') {
      const [x, y] = coneOrigin(h.x, h.y, tx, ty, sk.mod.back);
      at(x, y, () => {
        ctx.globalAlpha = aim.cancel ? .35 : 1;
        coneShape(x, y, R, ang, SKW);
      });
    }
    const rings = [];
    const dash = (a, b, off) => { ctx.setLineDash([a, b]); ctx.lineDashOffset = off; };
    at(h.x, h.y, () => {
      ctx.save(); ctx.globalAlpha = aim.cancel ? .35 : 1; ctx.lineCap = 'round';
      const link = () => { ctx.strokeStyle = 'rgba(201,206,214,.85)'; ctx.lineWidth = 2; dash(4, 8, -G.t * 60); ctx.beginPath(); ctx.moveTo(h.x, h.y); ctx.lineTo(tx, ty); ctx.stroke(); ctx.setLineDash([]); };
      const ring = (x, y, r, solid, col = solid ? SKW : SKS, ratio = 1) => {
        rings.push({ x, y, r, solid, col, ratio, alpha: ctx.globalAlpha });
      };
      if (k === 'orbit') { ring(h.x, h.y, R, true); ctx.restore(); return; }   // 튀르키예 1: 자리 지정 없음
      if (sk.type === 'zone') {
        link();
        if (k === 'trap' || k === 'corners' || k === 'half') {
          const points = k === 'trap' ? [[-R, 0], [0, -R * RANGE.zoneEdgeRatio], [R, 0], [0, R * RANGE.zoneEdgeRatio]]
            : [[-R, -R * RANGE.zoneEdgeRatio], [R, -R * RANGE.zoneEdgeRatio], [R, R * RANGE.zoneEdgeRatio], [-R, R * RANGE.zoneEdgeRatio]];
          ctx.strokeStyle = SKW; ctx.lineWidth = 2; ctx.beginPath();
          for (const [x, y] of points) ctx.lineTo(tx + x, ty + y);
          ctx.closePath(); ctx.stroke();
          if (k === 'corners') ring(tx, ty, RANGE.corners, true, SKG);
        } else {
          const [x, y] = id === 'chile-2' ? zoneCenter(tx, ty) : [tx, ty];
          ring(x, y, R, false, SKS, k === 'ring6' ? RANGE.ring6Ratio : 1);
        }
      }
      else if (sk.type === 'area' && k === 'fear') { link(); ctx.strokeStyle = SKW; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(h.x, h.y, R, R, 0, ang - Math.PI / 2, ang + Math.PI / 2); ctx.lineTo(h.x, h.y); ctx.closePath(); ctx.stroke(); }
      else if (sk.type === 'area' && k === 'phalanx') { const L = RANGE.phalanxLength, W = RANGE.phalanxWidth, c = Math.cos(ang), s2 = Math.sin(ang), P = [[0, -W], [L, -W], [L, W], [0, W]].map(([u, v]) => [h.x + c * u - s2 * v, h.y + s2 * u + c * v]);   // 판정과 같은 바닥 좌표
        ctx.strokeStyle = SKW; ctx.lineWidth = 2; ctx.beginPath(); P.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); ctx.stroke(); }
      else if (k === 'crack') {
        const points = crackPath(h.x, h.y, tx, ty, Math.cos(ang), Math.sin(ang));
        ctx.beginPath();
        for (const [x, y] of points) ctx.lineTo(x, y);
        ctx.strokeStyle = 'rgba(201,206,214,.25)';
        ctx.lineWidth = R * 2; ctx.lineJoin = 'round'; ctx.stroke();
      }
      else if (sk.type === 'area' && k === 'cone') link();
      else if (sk.type === 'area' && k !== 'spinMove') {
        if (!AREA_AT_HERO.includes(k)) link();
        if (k === 'pole') ring(h.x, h.y, R, true);
        else ring(tx, ty, R, true);
        if (k === 'widen') for (const r of RANGE.widen.slice(0, -1)) ring(tx, ty, r, false);
        if (k === 'twoRings') ring(tx, ty, RANGE.twoRingsInner, false);
      }
      else if (sk.type === 'dash' || k === 'spinMove') {
        let ex = tx, ey = ty; if (k === 'long') { ex = clamp(h.x + (tx - h.x) * 2, f.x0 + 12, f.x1 - 12); ey = clamp(h.y + (ty - h.y) * 2, f.y0 + 22, f.y1); }
        const band = (x1, y1, a, w = k === 'spinMove' ? R : dashRadius(k)) => { const L = Math.hypot(x1 - h.x, y1 - h.y), c = (x1 - h.x) / (L || 1), s2 = (y1 - h.y) / (L || 1);
          const P = [[0, -w], [L, -w], [L, w], [0, w]].map(([u, v]) => [h.x + c * u - s2 * v, h.y + s2 * u + c * v]);
          ctx.globalAlpha = (aim.cancel ? .35 : 1) * a;
          ctx.strokeStyle = SKS; ctx.lineWidth = 1.5; dash(6, 6, -G.t * 40); for (const [i, j] of [[0, 1], [3, 2]]) { ctx.beginPath(); ctx.moveTo(P[i][0], P[i][1]); ctx.lineTo(P[j][0], P[j][1]); ctx.stroke(); } ctx.setLineDash([]); return L; };
        if (k === 'long') band(ex, ey, .4);   // 리투아니아 1: 목표 너머까지 옅게 (40%, 디자인 463e6b5)
        const L = k === 'leap' ? Math.hypot(tx - h.x, ty - h.y) : band(tx, ty, 1);
        ctx.strokeStyle = SKW; ctx.lineWidth = 2.5; for (let i = 0; i < 3; i++) { const u = ((G.t * 120 + i * L / 3) % Math.max(1, L)), x = h.x + Math.cos(ang) * u, y = h.y + Math.sin(ang) * u;
          ctx.beginPath(); ctx.moveTo(x - Math.cos(ang - .6) * 7, y - Math.sin(ang - .6) * 7 * .6); ctx.lineTo(x, y); ctx.lineTo(x - Math.cos(ang + .6) * 7, y - Math.sin(ang + .6) * 7 * .6); ctx.stroke(); }
        if (k === 'iai') band(tx, ty, .4, RANGE.iai);
        if (k === 'turtle') coneShape(tx, ty, R, ang, SKW, Math.PI / 4);
        else ring(k === 'long' ? ex : tx, k === 'long' ? ey : ty, R, true);
      }
      else if (k === 'javelin3') { link(); [1 / 3, 2 / 3, 1].forEach((q, i) => { const on = Math.floor(G.t * 3) % 3 === i; ctx.globalAlpha = (aim.cancel ? .35 : 1) * (on || i === 2 ? 1 : .5); ring(h.x + (tx - h.x) * q, h.y + (ty - h.y) * q, R, i === 2); }); }
      else if (k === 'lob') { link(); ring(tx, ty, R, true); }
      else if (k === 'arcs8') ring(h.x, h.y, R, true);
      else {   // 연사(쏘기): ±12° 부채꼴 + 목표 십자 원
        const L = Math.hypot(tx - h.x, ty - h.y) + 30, sp = 12 * Math.PI / 180; ctx.strokeStyle = SKS; ctx.lineWidth = 1.5; dash(6, 6, -G.t * 40);
        ctx.beginPath(); ctx.moveTo(h.x, h.y); ctx.lineTo(h.x + Math.cos(ang - sp) * L, h.y + Math.sin(ang - sp) * L); ctx.lineTo(h.x + Math.cos(ang + sp) * L, h.y + Math.sin(ang + sp) * L); ctx.closePath(); ctx.stroke(); ctx.setLineDash([]);
        ring(tx, ty, R, true); ctx.strokeStyle = SKW; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(tx - 26, ty); ctx.lineTo(tx + 26, ty); ctx.moveTo(tx, ty - 26 * SKILL_FLOOR_RATIO); ctx.lineTo(tx, ty + 26 * SKILL_FLOOR_RATIO); ctx.stroke();
      }
      ctx.restore();
    });
    for (const { x, y, r, solid, col, alpha, ratio } of rings) at(x, y, () => {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.lineCap = 'round';
      if (!solid) dash(10, 6, -G.t * Math.PI * r * .5);
      floorRing(x, y, r, col, alpha, ratio);
      ctx.restore();
    });
  }
  function drawAimOutline(center, radiusAt) {
    ctx.beginPath();
    for (let i = 0; i < 120; i++) {
      const a = i * Math.PI * 2 / 120, dx = Math.cos(a), dy = Math.sin(a);
      const r = radiusAt(dx, dy);
      const p = R3D.proj(center.x + dx * r, center.y + dy * r);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.closePath();
    ctx.stroke();
  }

  function drawBatteryRange(h = G.hero) {
    const c = h?.skillBattery;
    if (!c?.firing() || G.scene !== 'play') return;
    const aim = c.aim(), basic = c.basicTarget();
    const shells = c.korea ? Array.from({ length: CANNON.COUNT - 1 }, (_, i) => c.shellTarget(i, aim)) : [];
    // 큰 탄착 원이 중심을 덮고 소형 탄착 원이 겹쳐요. 방향별 바깥 경계를 이어요.
    ctx.save();
    ctx.lineCap = 'round';
    { const q = R3D.proj(aim.x, aim.y); if (G.touchUI && q.y > VH * .38 && (q.x < VW * .34 || q.x > VW * .66)) ctx.globalAlpha = .3; }   // 오른쪽 조준 엄지·버튼 위에서도 옅게 (조준 거리 자유 2026-11-28)   // QA M22: 왼쪽 엄지 조이스틱 위에서는 범위 표시를 옅게
    ctx.strokeStyle = SKS; ctx.lineWidth = 2;
    ctx.setLineDash([10, 6]); ctx.lineDashOffset = -G.t * 40;
    if (c.korea) drawAimOutline(aim, (dx, dy) => {
      let reach = aim.r;
      for (const sh of shells) {
        const x = sh.x - aim.x, y = sh.y - aim.y;
        const along = x * dx + y * dy, across = x * dy - y * dx;
        const r = sh.r;
        const remaining = r * r - across * across;
        if (remaining >= 0) reach = Math.max(reach, along + Math.sqrt(remaining));
      }
      return reach;
    });
    ctx.setLineDash([]);
    ctx.strokeStyle = SKW; ctx.lineWidth = 2;
    drawAimOutline(aim, () => 10);   // 가운데 점: 조준 중심 (마지막 큰 한 발도 여기서 같은 크기 범위로 터져요 — 큰 원과 겹쳐서 따로 안 그려요)
    ctx.lineWidth = 1.5;
    if (c.cannon) drawAimOutline(basic, () => basic.r);   // 작은 원: 기본 포탄
    ctx.globalAlpha *= .35; ctx.setLineDash([4, 8]); ctx.lineWidth = 1.5;
    drawAimOutline(c, () => CANNON.AIM_MAX);   // 옅은 큰 원: 조준할 수 있는 최대 거리 (화포 둘레)
    ctx.restore();
  }
  const SKILL_FRAME = .06, SKILL_FADE = .30;
  const FLY_WEAPON_PROPS = false;

  function skillPop(age) {
    if (reduceMotion) return 1;
    if (age < .09) {
      const q = clamp(age / .09, 0, 1);
      return .5 + .65 * (1 - (1 - q) ** 2);
    }
    return 1.15 - .15 * clamp((age - .09) / .06, 0, 1);
  }

  function skillSequence(name) {
    const seq = name.replace('skill/u/', 'skill/seq/'), im = UI.img[seq];
    if (!im?.naturalHeight) return null;   // 칸 크기 고정 없음 — 정사각 칸 수로만 봐요 (디자인 고해상도 다시 뽑기 2026-11-28)
    const count = im.naturalWidth / im.naturalHeight;
    return count === 6 || (count === 5 && seq === 'skill/seq/korea-1') ? [seq, count] : null;
  }

  function skillFrame(type, age) {
    const tick = Math.max(0, Math.floor((age + 1e-9) / SKILL_FRAME));
    if (type === 'zone') {
      if (tick < 2) return tick;
      const phase = (tick - 2) % 4;
      return 2 + Math.min(phase, 4 - phase);
    }
    if (type === 'dash') return 2 + tick % 2;
    return tick;
  }

  const groundSkillImages = new Map();
  function groundSkillImage(name) {
    if (groundSkillImages.has(name)) return groundSkillImages.get(name);
    const im = UI.img[name], key = name + '/ground-muted';
    const canvas = mkCv(im.naturalWidth, im.naturalHeight);
    const c = canvas.getContext('2d');
    c.filter = 'saturate(.72)';
    c.drawImage(im, 0, 0);
    Object.defineProperties(canvas, {
      naturalWidth: { value: canvas.width },
      naturalHeight: { value: canvas.height },
    });
    UI.img[key] = canvas;
    groundSkillImages.set(name, key);
    return key;
  }

  const elemCoatArt = /^skill\/(?:seq|u)\/([a-z]+-[12])(?:-(?:act|hit|ground|body|motion|hero|ride|fx\d*))?$/;
  const elemCoatCache = new Map();
  const elemCoatSpots = [], elemCoatParticles = [], elemCoatBursts = [];
  let elemCoatSeen = new WeakSet();
  const elemCoatLastHit = new Map();
  let elemCoatTime = 0;
  const coatRandom = seeded(50);  // 게임의 난수와 분리해요.

  function resetElemCoat() {
    elemCoatSpots.length = elemCoatParticles.length = elemCoatBursts.length = 0;
    elemCoatSeen = new WeakSet();
    elemCoatLastHit.clear();
    elemCoatTime = cleanTime;
  }

  function elemCoatGlow(name, count, frame, size, height, id, add) {
    const im = UI.img[name];
    if (!im?.naturalWidth) return null;
    const strong = id === 'chile-2';
    const { sizeStep, cacheLimit, additiveAlpha } = ELEM_COAT;
    const layers = strong ? ELEM_COAT.chileGlow : ELEM_COAT.glow;
    const w = Math.max(sizeStep, Math.round(size / sizeStep) * sizeStep);
    const h = Math.max(sizeStep, Math.round(height / sizeStep) * sizeStep);
    frame = ((Math.floor(frame) % count) + count) % count;
    const key = [name, count, frame, w, h, id, +add].join('/');
    let glow = elemCoatCache.get(key);
    if (glow) {
      elemCoatCache.delete(key);
      elemCoatCache.set(key, glow);
      return glow;
    }
    const pad = Math.ceil(layers[0][0] * 2);
    const mask = mkCv(w, h), m = mask.getContext('2d');
    const cw = im.naturalWidth / count;
    m.drawImage(im, frame * cw, 0, cw, im.naturalHeight, 0, 0, w, h);
    if (add) {
      const pixels = m.getImageData(0, 0, w, h);
      const data = pixels.data;
      // 불투명 검정 배경의 가산 시트는 밝기로 실제 그림의 모양을 얻어요.
      if (data && !data.some((value, i) => i % 4 === 3 && value === 0)) {
        for (let i = 0; i < data.length; i += 4) {
          data[i + 3] *= Math.max(data[i], data[i + 1], data[i + 2]) / 255;
        }
        m.putImageData(pixels, 0, 0);
      }
    }
    const cv = mkCv(w + 2 * pad, h + 2 * pad), c = cv.getContext('2d');
    c.shadowColor = ELEM_COAT.colors[ELEM_COAT.skills[id]];
    c.shadowOffsetX = cv.width * 2;
    c.globalCompositeOperation = 'lighter';
    for (const [blur, opacity] of layers) {
      c.shadowBlur = blur;
      c.globalAlpha = opacity * (add && !strong ? additiveAlpha : 1);
      c.drawImage(mask, pad - c.shadowOffsetX, pad);
    }
    glow = { cv, tex: R3D.canvasTex(cv), padX: pad / w, padY: pad / h };
    elemCoatCache.set(key, glow);
    if (elemCoatCache.size > cacheLimit) {
      const oldest = elemCoatCache.keys().next().value;
      elemCoatCache.get(oldest).tex.dispose?.();
      elemCoatCache.delete(oldest);
    }
    return glow;
  }

  function elemCoatSpot(id, x, y, w, h, angle = 0, hit, anchor) {
    const element = ELEM_COAT.skills[id];
    elemCoatSpots.push({ id, element, x, y, w, h, angle });
    if (!hit || elemCoatSeen.has(hit)) return;
    elemCoatSeen.add(hit);
    if (cleanTime - (elemCoatLastHit.get(id) ?? -Infinity) < ELEM_COAT.hitCooldown) return;
    elemCoatLastHit.set(id, cleanTime);
    elemCoatBursts.push({ element, x, y, anchor, start: cleanTime });
    if (reduceMotion) return;
    for (let i = 0; i < ELEM_COAT.burst.count; i++) {
      const angle = coatRandom() * Math.PI * 2;
      const [min, max] = ELEM_COAT.burst.speed;
      const speed = min + coatRandom() * (max - min);
      addElemParticle(element, x, y, Math.cos(angle) * speed, Math.sin(angle) * speed * .6);
    }
  }

  function addElemParticle(element, x, y, vx, vy) {
    if (elemCoatParticles.length >= ELEM_COAT.limit) return;
    const motion = ELEM_COAT.particles[element];
    const sample = ([min, max]) => min + coatRandom() * (max - min);
    const life = sample(motion.life || ELEM_COAT.life);
    elemCoatParticles.push({ element, x, y, vx: vx ?? sample(motion.vx), vy: vy ?? sample(motion.vy),
      gravity: motion.gravity || 0, life, start: cleanTime, angle: coatRandom() * Math.PI * 2,
      size: .7 + coatRandom() * .6 });
  }

  function drawElemParticle(p, age) {
    const k = age / p.life, s = p.size;
    ctx.save();
    ctx.translate(p.x + p.vx * age, p.y + p.vy * age + .5 * p.gravity * age ** 2);
    ctx.globalAlpha = 1 - k;
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = ctx.strokeStyle = ELEM_COAT.colors[p.element];
    ctx.beginPath();
    switch (p.element) {
      case 'fire':
        ctx.fillStyle = k < .4 ? '#ffe08a' : k < .75 ? '#ff9a3a' : '#e0502a';
        ctx.arc(0, 0, 2.6 * s * (1 - k * .5), 0, Math.PI * 2);
        ctx.fill();
        break;
      case 'water':
        ctx.ellipse(0, 0, 1.8 * s, 2.8 * s, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e8f6ff';
        ctx.beginPath();
        ctx.arc(-.5, -1, .8, 0, Math.PI * 2);
        ctx.fill();
        break;
      case 'lightning':
        ctx.lineWidth = 1.6;
        ctx.rotate(p.angle);
        ctx.moveTo(-6, 0);
        for (let i = 1; i <= 4; i++) ctx.lineTo(-6 + i * 3, i % 2 ? -3 : 3);
        ctx.stroke();
        break;
      case 'wind':
        ctx.lineWidth = 1.4;
        ctx.arc(0, 0, 6 * s, p.angle, p.angle + 1.6);
        ctx.stroke();
        break;
      case 'ice':
        ctx.lineWidth = 1.2;
        ctx.rotate(p.angle);
        for (let i = 0; i < 3; i++) {
          ctx.moveTo(-2.8 * s, 0);
          ctx.lineTo(2.8 * s, 0);
          ctx.rotate(Math.PI / 3);
        }
        ctx.stroke();
        break;
      case 'earth':
      case 'nature': {
        const earth = p.element === 'earth';
        ctx.globalCompositeOperation = 'source-over';
        ctx.rotate(p.angle + age * (earth ? 6 : 4));
        ctx.fillStyle = earth ? (s > 1 ? '#c8873a' : '#8a5a2a') : (s > 1 ? '#2fc58a' : '#1f9a6a');
        if (earth) ctx.fillRect(-2 * s, -1.6 * s, 4 * s, 3.2 * s);
        else {
          ctx.ellipse(0, 0, 4 * s, 1.8 * s, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = earth ? 'rgba(255,190,90,.5)' : 'rgba(90,240,170,.35)';
        ctx.beginPath();
        ctx.arc(0, 0, (earth ? 3 : 3.5) * s, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'gold': {
        const r = 3.4 * s * (.6 + .4 * Math.sin(age * 30 + p.angle * 9));
        ctx.fillStyle = '#fff0b0';
        for (let i = 0; i < 4; i++) {
          ctx.lineTo(0, -r);
          ctx.lineTo(r * .2, -r * .2);
          ctx.rotate(Math.PI / 2);
        }
        ctx.fill();
        break;
      }
    }
    ctx.restore();
  }

  function drawElemCoats() {
    const dt = Math.min(.05, cleanTime - elemCoatTime);
    elemCoatTime = cleanTime;
    for (let i = elemCoatParticles.length - 1; i >= 0; i--) {
      const p = elemCoatParticles[i];
      if (cleanTime - p.start >= p.life) elemCoatParticles.splice(i, 1);
    }
    if (dt > 0) {
      elemCoatSpots.sort((a, b) => b.w * b.h - a.w * a.h);
      for (const spot of elemCoatSpots.slice(0, ELEM_COAT.spots)) {
        const rate = spot.id === 'chile-2' ? ELEM_COAT.chileRate : ELEM_COAT.rate;
        for (let n = dt * rate * (reduceMotion ? .5 : 1); n > 0; n--) {
          if (coatRandom() >= n) continue;
          const theta = coatRandom() * Math.PI * 2;
          const r = Math.sqrt(coatRandom()) * ELEM_COAT.ellipse;
          const dx = Math.cos(theta) * spot.w * r, dy = Math.sin(theta) * spot.h * r;
          const c = Math.cos(spot.angle), s = Math.sin(spot.angle);
          addElemParticle(spot.element, spot.x + dx * c - dy * s, spot.y + dx * s + dy * c);
        }
      }
    }
    const burst = ELEM_COAT.burst;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = elemCoatBursts.length - 1; i >= 0; i--) {
      const b = elemCoatBursts[i], age = cleanTime - b.start, k = age / burst.life;
      if (k >= 1) { elemCoatBursts.splice(i, 1); continue; }
      ctx.globalAlpha = (1 - k) * burst.alpha;
      if (!reduceMotion) {
        const frame = Math.floor(age / burst.frameTime) % 4;
        const size = burst.size * (burst.scale[0] + (burst.scale[1] - burst.scale[0]) * k);
        const tex = R3D.cellTex('skill/seq/aura-' + b.element, null, 4, frame);
        const { x, ground, lift, ox, oy } = b.anchor;
        R3D.sprite(tex, x, ground, size, { alpha: ctx.globalAlpha, ox, oy },
          { aspect: 1, center: true, lift, shadow: false, add: true, effect: true, top: true,
            renderOrder: CLEAN.whiteOrder + 1 });
      }
      const radius = burst.radius[0] + (burst.radius[1] - burst.radius[0]) * Math.sqrt(k);
      ctx.strokeStyle = ELEM_COAT.colors[b.element];
      ctx.lineWidth = burst.line[0] + (burst.line[1] - burst.line[0]) * k;
      ctx.beginPath();
      ctx.ellipse(b.x, b.y, radius, radius * ELEM_COAT.ellipse, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
    for (const p of elemCoatParticles) drawElemParticle(p, cleanTime - p.start);
  }

  const STAGE_PLAY = { size: 200, fx1Step: .08, fx1Min: .48, fx2Step: .11, fx2Life: .8, fade: .15 };
  function drawStagedFx() {   // EDD2-20: 게임 1 drawStagedFx (끝 큰 터짐 fx3·멕시코 도약은 빼고)
    if (!G.stageFx?.length) return;
    G.stageFx = G.stageFx.filter(e => STAGED[e.id] && (e.show == null ? cleanTime - e.t0 < 2.5 : cleanTime - e.show < STAGE_PLAY.fx2Life));
    for (const e of G.stageFx) {
      if (e.hit == null && cleanTime - e.t0 >= e.lead) e.hit = e.t0 + e.lead;   // 아무도 안 맞아도 제때 fx2
      if (e.hit != null && e.show == null) e.show = Math.max(e.hit, e.t0 + STAGE_PLAY.fx1Min);
      const [add1, add2] = STAGED[e.id], size = STAGE_PLAY.size * skillSizeRatio(e.id) * heroScale() / ACTOR_SCALE;
      if (e.show == null || cleanTime < e.show) {
        const age = cleanTime - e.t0, path = STAGED_PATH.has(e.id);
        const px = path ? (e.hx + e.tx) / 2 : e.x, py = path ? (e.hy + e.ty) / 2 : e.y, ps = path ? clamp(Math.hypot(e.tx - e.hx, e.ty - e.hy) * 1.15, 160, 340) : size;
        skillSheet(stageArt(e.id, 'fx1'), null, 6, Math.min(5, Math.floor(age / STAGE_PLAY.fx1Step)), px, py, ps, Math.min(1, age / .08),
          { ground: py, base: true, scene: true, add: !!add1, renderOrder: 100 + py + 40, flip: e.flip });
      } else {
        const age = cleanTime - e.show, alpha = clamp((STAGE_PLAY.fx2Life - age) / STAGE_PLAY.fade, 0, 1);
        const drop = FX2_DROP[e.id] ?? 0, fx2x = drop ? e.tx : e.x, fx2y = drop ? e.ty : e.y;
        skillSheet(stageArt(e.id, 'fx2'), null, 6, Math.min(5, Math.floor(age / STAGE_PLAY.fx2Step)), fx2x, fx2y + size * drop, size, alpha,
          { ground: fx2y, base: true, scene: true, add: !!add2, renderOrder: 100 + e.y + 40, flip: e.flip });
      }
    }
  }
  // 단계 그림 스킬은 아티팩트처럼 단계 그림만 보여요: 그 스킬의 대표·act·body·움직임·바닥 그림은 안 그려요 (게임 1 EDDIE-47)
  const STAGED_HIDE = /^skill\/(?:seq|u|prop)\/([a-z]+-[12])(?:-(act|body|motion|ground))?$/;
  function stagedHidden(name) { if (HIDE_ART.has(name)) return true; const m = STAGED_HIDE.exec(name); return !!m && !!STAGED[m[1]] && hasStageFx(m[1]); }
  function drawSkillCell(name, count, frame, x, y, angle, size, alpha, opts = {}) {
    if (stagedHidden(name)) return;
    const { ground = y, add = true, color, flat = false, facing = false, rot = facing ? 0 : angle,
      height = size, base = false, center = !base, lift = 0, tint = 1, orderOffset = 0,
      renderOrder, top = false, variant = null, essential = false, scene = false,
      flip = facing && Math.cos(angle) < 0, layer = cleanLayer || 'act', coatHit } = opts;
    const hit = layer === 'hit';
    const air = !flat && (hit || (layer === 'act' && !base && (add || lift > 0)) || layer === 'debris');
    const textureName = flat ? groundSkillImage(name) : name;
    const textureVariant = variant ?? (air ? '#22202a' : null);
    const tex = count === 1 ? R3D.tex(textureName, textureVariant) :
      R3D.cellTex(textureName, textureVariant, count, frame);
    if (!tex || alpha <= 0) return;
    const coatId = layer !== 'after' && !COAT_HERO_ART.test(name) ? elemCoatArt.exec(name)?.[1] : undefined;
    const coat = ELEM_COAT.skills[coatId];
    if (flat) {
      const opacity = .75 * Math.min(alpha, 1);
      if (coat) {
        const glow = elemCoatGlow(name, count, frame, size, height, coatId, add);
        if (glow) R3D.decal(glow.tex, x, ground, size * (1 + 2 * glow.padX), height * (1 + 2 * glow.padY),
          { alpha: opacity, angle: rot, order: 94.999, effect: true, add: true });
        const p = { ...R3D.proj(x, ground) }, far = R3D.proj(x, ground + height / 2);
        elemCoatSpot(coatId, p.x, p.y, size * p.s, 2 * Math.abs(far.y - p.y), rot, coatHit,
          coatHit && { x, ground });
      }
      R3D.decal(tex, x, ground, size, height, { alpha: opacity, angle: rot, order: 95, effect: true });
      return;
    }
    const id = cleanId;
    // 주인공(body)이 나와 있는 동안 같은 스킬의 기운·시전·잔여 효과는 한 단계 옅게 — '누가 했는지'가 먼저 보이게
    if (!scene && id && layer !== 'body' && layer !== 'hit' && G.skillBodies?.some(b => b.id === id && cleanTime < b.end)) alpha *= BODY.DIM;
    if (!scene && cleanTime < (cleanHits.get(id)?.dimUntil ?? 0)) {
      if (layer === 'auraFront') alpha *= CLEAN.frontAlpha;
      if (layer === 'act') alpha *= CLEAN.actAlpha;
    }
    const mo = { alpha, rot, flip, oy: y - ground, color, tint };
    const options = { aspect: size / height, center, lift, shadow: false, add: add && !air, effect: true,
      orderOffset, renderOrder: renderOrder ?? (hit ? CLEAN.hitOrder : air ? CLEAN.hitOrder - 1 : undefined), top,
      behindAliens: !air && !scene && !!id && add };
    const submit = (motion, withCoat) => {
      const draw = () => {
        if (withCoat && coat) {
          const glow = elemCoatGlow(name, count, frame, size, height, coatId, add);
          const cx = center ? 0 : Math.sin(rot) * height / 2;
          const cy = center ? 0 : -Math.cos(rot) * height / 2;
          if (glow) {
            const w = size * (1 + 2 * glow.padX), h = height * (1 + 2 * glow.padY);
            const order = options.renderOrder ?? 100 + ground + orderOffset;
            R3D.sprite(glow.tex, x, ground, h, { alpha, rot, flip, ox: cx, oy: y - ground + cy },
              { ...options, aspect: w / h, center: true, add: true, renderOrder: order - .001 });
          }
          const p = R3D.proj(x, ground, lift);
          elemCoatSpot(coatId, p.x + cx * p.s, p.y + (y - ground + cy) * p.s,
            size * p.s, height * p.s, rot, coatHit,
            coatHit && { x, ground, lift, ox: cx, oy: y - ground + cy });
        }
        R3D.sprite(tex, x, ground, height, motion, options);
      };
      if (scene || !id) { draw(); return; }
      if (!cleanLayers.has(id)) cleanLayers.set(id, []);
      cleanLayers.get(id).push({ priority: CLEAN.priority[layer], essential, draw });
    };
    submit(mo, true);
    if (color) submit({ ...mo, color: null, alpha: alpha * .35 });
  }

  function drawSkillStamp(name, frame, x, y, angle, size, alpha, ground = y) {
    const seq = skillSequence(name);
    if (!UI.img[seq?.[0] || name]?.naturalWidth || frame >= (seq?.[1] || 1)) return;
    drawSkillCell(...(seq || [name, 1]), frame, x, y, angle, size, alpha, { ground });
  }

  function barrageArt(n, x, y, angle, frame = 0, h = activeSkill?.hero ?? G.hero) {
    const id = h.country.key + '-' + n, img = 'skill/u/' + id;
    return sfx('art', x, y, (6 - frame) * SKILL_FRAME, {
      img, ang: angle, rot: true, S: SKILL_PROP[id][0] * 2, playback: 'barrage', landed: frame > 0, frame,
    });
  }

  function shotSkillContact(shot, a) {
    if (!shot.source) return;
    const length = Math.hypot(shot.vx, shot.vy) || 1;
    skillContact(shot.source, a, a.x - shot.vx, a.y - shot.vy,
      shot.vx / length, shot.vy / length, shot.last && !(shot.bounces > 0));
  }

  function barrageImpact(shot, x, y) {
    if (!shot.skill || shot.artHit) return;
    shot.artHit = true;
    barrageArt(shot.skillN, x, y, Math.atan2(shot.vy, shot.vx), 3);
  }

  // 크기는 192px 칸의 긴 변(최대 176px)을 기준으로 환산해요.
  const SKILL_PROP = {
    'luxembourg-1': [36, 'sides', 2], 'luxembourg-2': [48, 'arc', 1, 'flag'],
    'ireland-1': [36, 'slide', 1, 'spin'], 'ireland-2': [48, 'front'],
    'switzerland-1': [48, 'arc', 5, 'bundle'], 'switzerland-2': [24, 'shot'],
    'usa-1': [30, 'handShot'], 'usa-2': [42, 'arc', 1, 'float'],
    'netherlands-1': [30, 'battery', 5], 'netherlands-2': [42, 'front'],
    'denmark-1': [54, 'behindRise'], 'denmark-2': [24, 'roll', 6, 'ring'],
    'austria-1': [RANGE.print * 2 / 1.5, 'feet'], 'austria-2': [24, 'slide', 8, 'ring'],
    'australia-1': [24, 'shot'], 'australia-2': [30, 'curve', 1, 'spin'],
    'germany-1': [30, 'slide', 1, 'spin'], 'germany-2': [36, 'front'],
    'sweden-1': [36, 'clone', 2], 'sweden-2': [30, 'arc', 6, 'ring'],
    'canada-1': [RANGE.axe * 2 / 1.5, 'spinShot'], 'canada-2': [18, 'scatter', 12, 'spiral'],
    'finland-1': [42, 'feet'], 'finland-2': [36, 'lowArc', 1, 'float'],
    'france-1': [48, 'slide'], 'france-2': [48, 'front'],
    'italy-1': [36, 'arc', 4, 'corners'], 'italy-2': [36, 'front'],
    'korea-1': [108, 'front'], 'korea-2': [54, 'cannon'],
    'spain-1': [42, 'front'], 'spain-2': [42, 'frontSpin'],
    'czechia-1': [36, 'roll', 6, 'ring'], 'czechia-2': [36, 'straight', 1, 'tripleSpin'],
    'israel-1': [14, 'shot'], 'israel-2': [36, 'front'],
    'lithuania-1': [36, 'front'], 'lithuania-2': [42, 'drop', 3],
    'newzealand-1': [30, 'arc', 6, 'ring'], 'newzealand-2': [RANGE.seed * 2 / 1.5, 'seed', 3],
    'japan-1': [42, 'front'], 'japan-2': [42, 'front'],
    'portugal-1': [42, 'slide'], 'portugal-2': [42, 'shot'],
    'poland-1': [48, 'behind'], 'poland-2': [60, 'spinArc'],
    'hungary-1': [36, 'frontSpin'], 'hungary-2': [36, 'frontRoll'],
    'slovakia-1': [42, 'drop'], 'slovakia-2': [36, 'spinShot'],
    'greece-1': [36, 'slide', 5, 'line'], 'greece-2': [48, 'front'],
    'turkiye-1': [30, 'orbit', 3], 'turkiye-2': [36, 'front'],
    'chile-1': [24, 'slide', 1, 'rise'], 'chile-2': [36, 'arc', 1, 'spin'],
    'mexico-1': [36, 'head'], 'mexico-2': [42, 'slide', 1, 'wings'],
    'colombia-1': [30, 'scatter', 1, 'spin'], 'colombia-2': [30, 'clone'],
  };

  function drawProp(id, x, y, height, angle, alpha = 1, shadow = true, rotate = false) {
    const spec = SKILL_PROP[id];
    if (!spec || (!rotate && hasSkillBody(id))) return;
    const size = spec[0] * skillSize(id);
    const prop = UI.img['skill/prop/' + id];
    const hasProp = prop?.naturalWidth > 0;
    const im = hasProp ? prop : UI.img['skill/u/' + id];
    if (!im?.naturalWidth || alpha <= 0) return;
    const width = hasProp ? size * 192 / 176 : size * .4;
    const h = width * im.naturalHeight / im.naturalWidth;
    if (shadow) R3D.blob(x, y, size * .23 / (1 + height / 140), alpha * .25, true);
    withCleanLayer(id, 'body', () =>
      drawSkillCell(hasProp ? 'skill/prop/' + id : 'skill/u/' + id, 1, 0, x,
        y - height + (hasProp && !rotate ? h * (1 - 184 / 192) : 0), angle, width, alpha,
        { ground: y, height: h, center: !hasProp || rotate, facing: !rotate, add: false }));
  }

  const THROWN_SKILL_PROPS = new Set([
    'australia-1', 'australia-2', 'canada-1', 'slovakia-2', 'lithuania-2', 'greece-2',
  ]);
  const SKILL_BATTERIES = new Set(['korea-2', 'netherlands-1', 'czechia-1', 'portugal-1', 'france-1']);
  // 독립 포탄 파일이 없어 기존의 둥근 탄 그림을 어둡게 써요.
  const CANNONBALL_ART = 'skill/prop/israel-1';

  function launchSkillArt(id, origin, ground, x, y, life, options) {
    return sfx('flight', origin.x, origin.y, life, {
      id, gy: ground, x1: x, y1: y,
      path: skillFlightPath(origin, ground, x, y, options.peak), ...options,
    });
  }

  function zoneFlightPose(z) {
    if (z.t >= 0) return;
    const fly = z.fly || .35;
    if (z.t < -fly || (z.launch && !z.flightOrigin)) return;
    const id = z.source?.id ?? G.hero.country.key + '-' + z.skillN;
    const origin = z.flightOrigin || { x: z.x0, y: z.y0 - 30 };
    const path = skillFlightPath(origin, z.gy ?? z.y0, z.x, z.y);
    const weapon = THROWN_SKILL_PROPS.has(id), release = z.releaseT ?? -fly;
    const age = Math.max(0, z.t - release);
    return { id, pos: path(clamp(age / -release, 0, 1)), fly, age, weapon };
  }

  function zoneForming(z) {
    return z.t >= 0 ? 1 : clamp(1 + z.t / z.formingTime, 0, 1);
  }

  const zoneMarks = new Map();
  function zoneMark(color, shape = 'ring') {
    const key = color + shape;
    if (zoneMarks.has(key)) return zoneMarks.get(key);
    const canvas = mkCv(96, 96), c = canvas.getContext('2d');
    c.filter = 'saturate(.72)';
    c.strokeStyle = color;
    c.lineWidth = shape === 'ring' ? 3 : 5;
    c.lineCap = 'round';
    c.beginPath();
    if (shape === 'diamond') {
      c.moveTo(4, 48); c.lineTo(48, 4); c.lineTo(92, 48); c.lineTo(48, 92); c.closePath();
    } else if (shape === 'square') {
      c.rect(4, 4, 88, 88);
    } else {
      c.arc(48, 48, 43, 0, Math.PI * 2);
    }
    c.stroke();
    if (shape === 'fern') {
      for (let i = 0; i < 5; i++) {
        c.save(); c.translate(48, 48); c.rotate(i * Math.PI * 2 / 5);
        c.beginPath(); c.moveTo(0, 4); c.quadraticCurveTo(15, -15, 0, -36);
        c.moveTo(9, -15); c.lineTo(-8, -24); c.moveTo(9, -20); c.lineTo(21, -29);
        c.stroke(); c.restore();
      }
    }
    const tex = R3D.canvasTex(canvas);
    zoneMarks.set(key, tex);
    return tex;
  }

  function drawZoneFoot(a) {
    const root = a.fernRootUntil > G.combatT;
    const z = G.zones.find(zone => {
      if (zone.k === 'corners' && zone.t >= .24) return false;
      if (zone.k === 'corners' || zone.k === 'ring6') {
        if (a.entering || !onSkillFloor(a) || zone.t < 0 || zone.t >= (zone.life || SKB.ZONE_TIME)) return false;
        const dx = a.x - zone.x, dy = a.y - zone.y;
        return zone.k === 'corners' ? Math.abs(dx) < RANGE.zone && Math.abs(dy) < RANGE.zone * RANGE.zoneEdgeRatio :
          Math.hypot(dx, dy / RANGE.ring6Ratio) < RANGE.zone;
      }
      if (!inStatusZone(a, zone)) return false;
      if (zone.k === 'trap') return Math.abs(a.x - zone.x) + Math.abs(a.y - zone.y) / RANGE.zoneEdgeRatio < RANGE.zone;
      return true;
    });
    if (!z && !root) return;
    const size = Math.max(16, a.r * (root ? 2.7 : 2.2));
    R3D.decal(zoneMark(root ? '#99ae79' : z.col[1], root ? 'fern' : 'ring'),
      a.x, a.y, size, size, { alpha: .75, order: 97, effect: true });
  }

  function drawZoneCast(z) {
    const progress = zoneForming(z);
    if (progress > 0 && (z.t < 0 || (!z.boom && z.t < (z.life || SKB.ZONE_TIME)))) {
      const size = z.r * 2 * (z.t >= 0 || reduceMotion ? 1 : .18 + .82 * (1 - (1 - progress) ** 2));
      const shape = z.k === 'trap' ? 'diamond' : z.k === 'corners' ? 'square' : 'ring';
      const ratio = shape !== 'ring' ? RANGE.zoneEdgeRatio : z.k === 'ring6' ? RANGE.ring6Ratio : 1;
      R3D.decal(zoneMark(z.col[1], shape), z.x, z.y, size, size * ratio,
        { alpha: .75 * progress, order: 94, effect: true });
    }

    const age = cleanTime - z.castAt;
    if (age < 0 || age >= .2) return;
    const start = { ...R3D.proj(z.castX, z.castY, 34) }, end = { ...R3D.proj(z.x, z.y) };
    const reach = reduceMotion ? 1 : clamp(age / .09, 0, 1);
    ctx.save();
    ctx.globalAlpha = clamp((.2 - age) / .08, 0, 1);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(start.x, start.y);
    ctx.lineTo(start.x + (end.x - start.x) * reach, start.y + (end.y - start.y) * reach);
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#25222c';
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.strokeStyle = z.col[1];
    ctx.stroke();
    ctx.restore();
  }

  function drawImpactSpark(x, y, height, age, angle, color = SKW, size = 10) {
    if (age < 0 || age >= .11) return;
    const p = R3D.proj(x, y, height);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(angle);
    ctx.globalAlpha = 1 - age / .11;
    ctx.lineJoin = 'round';
    const r = size * p.s * (1 + age * 4);
    ctx.beginPath();
    ctx.moveTo(-r, 0); ctx.lineTo(-r * .24, -r * .18); ctx.lineTo(0, -r * .65);
    ctx.lineTo(r * .24, -r * .18); ctx.lineTo(r, 0); ctx.lineTo(r * .24, r * .18);
    ctx.lineTo(0, r * .65); ctx.lineTo(-r * .24, r * .18); ctx.closePath();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#22202a';
    ctx.stroke();
    ctx.fillStyle = age < .035 ? SKW : color;
    ctx.fill();
    ctx.restore();
  }

  function drawZoneFlight(z) {
    if (z.source?.id === 'usa-2') return;
    const p = zoneFlightPose(z);
    if (!p || (skillMounts(p.id) && UI.img[skillExtra(p.id, 'act')]?.naturalWidth)) return;
    drawSkillFlight(p.id, p.pos, FLY_WEAPON_PROPS && p.weapon ? SKILL_PROP[p.id][0] : 72, p.fly, p.age, p.weapon);
  }

  function drawLaunchedSkill(e, q) {
    if (SKILL_MOTION[e.id]) return;
    if (skillMounts(e.id) && UI.img[skillExtra(e.id, 'act')]?.naturalWidth) return;
    const size = FLY_WEAPON_PROPS && e.weapon ? SKILL_PROP[e.id][0] : 72;
    const source = e.source, skill = (source?.hero ?? G.hero).heroSkill;
    if (source?.sceneFlight && skill?.source === source) {
      drawAreaBodyFlight(skill, source.sceneFlight - e.life + e.t);
      return;
    }
    drawSkillFlight(e.id, e.path(q), size, e.life, e.t, e.weapon);
  }

  function drawSkillShot(s) {
    const id = s.source?.id ?? G.hero.country.key + '-' + s.skillN;
    const duration = s.kind === 'boomerang' ? .42 : s.age + s.life;
    const q = clamp(s.age / duration, 0, 1);
    const blend = Math.max(0, 1 - s.age / .12);
    const ground = s.gy ?? s.y;
    const x = s.x + (s.ox ?? 0) * blend;
    const y = s.y + (ground - (s.y0 ?? s.y)) * blend;
    const dx = s.vx * duration, dy = s.vy * duration;
    const startZ = Math.max(0, ground - (s.ty ?? s.y - 22));
    const peak = s.lob != null ? 44 : 30;
    const z = startZ * (1 - q) + 4 * peak * q * (1 - q);
    const pos = { x, y, z, dx, dy, dz: -startZ + 4 * peak * (1 - 2 * q) };
    const weapon = THROWN_SKILL_PROPS.has(id) || SKILL_BATTERIES.has(id);
    const size = FLY_WEAPON_PROPS && weapon ? SKILL_PROP[id][0] * (s.big || 1) : shotRadius(s) * 2;
    drawSkillFlight(id, pos, size, duration, s.age, weapon);
  }

  function startSkillBody(source, x, y, angle) {
    if (!source || source.id === 'usa-2' || !hasSkillBody(source.id)) return null;
    const rideable = BODY_RIDEABLE.has(source.id);
    if (source.body) return source.body;
    const body = { id: source.id, hero: source.hero, x, y, angle, rideable, start: cleanTime, end: Infinity };
    source.body = body;
    G.skillBodies.push(body);
    return body;
  }

  function extendAreaBody(source, delay = 0) {
    const body = source?.body;
    if (!body) return;
    const end = cleanTime + delay + .4;
    body.end = Number.isFinite(body.end) ? Math.max(body.end, end) : end;
  }

  // hold: 돌진이 끝난 자리에 주인공 그림 1장이 멈춰 섰다가(장수는 내려요) 서서히 사라져요 — 사용자 "추천대로" 2026-11-29 (잔상·길 흔적 아님)
  function endSkillBody(source, hold = 0) {
    if (!source?.body) return;
    source.body.end = Math.min(source.body.end, cleanTime + hold + BODY.FADE_OUT);
    if (hold) source.body.held = true;
  }

  function placeSideBody(body, hero, angle, side, back) {
    if (body.rideable) side = back = 0;
    const dx = Math.cos(angle), dy = Math.sin(angle);
    body.x = hero.x - dx * back - dy * side;
    body.y = hero.y - dy * back + dx * side;
    body.angle = angle;
  }

  function ridingSkillBody(h) {
    const body = h?.heroSkill?.source?.body;
    return !h?.dead && body?.rideable && !body.held && cleanTime < body.end ? body : null;
  }

  function heroBodyRide(h) {
    const body = ridingSkillBody(h);
    if (!body || hasEagleRide(body.id) || hasRideArt(body.id)) return null;
    // 자리: dx = 몸 중심에서 앞(+)/뒤(-), lift = 바닥에서 높이 — body 키 비율. 그리스2 = 전차 뒤 발판(디자인 2026-11-29, 칸 가로 30~40%·높이 25%, 좌표 오면 다시 맞춤)
    const seat = BODY_SEATS[body.id] || BODY_SEATS.default, side = Math.cos(body.angle) < 0 ? -1 : 1;
    const size = body.id === 'netherlands-1' ? 150 : SCENE_SKILL.rideBody;
    const lift = size * seat.lift, rx = h.x + side * size * seat.dx;
    return { x: h.x, y: h.y, lift, riding: true, riderX: rx, riderY: h.y - lift };
  }

  function eagleRidePose(h) {
    const skill = h.heroSkill, d = h.dash;
    if (h.dead || !hasEagleRide(skill?.source.id) || d?.source !== skill.source) return null;
    const age = G.combatT - skill.start;
    const { mount, seat, frame } = EAGLE_RIDE;
    const mounting = age < mount - 1e-9;
    const mountProgress = clamp(age / mount, 0, 1);
    const size = eagleRideSize(), side = d.dx < 0 ? -1 : 1;
    const q = clamp(d.t / d.dur, 0, 1);
    const arc = q < .55 ? Math.sin(q / .55 * Math.PI / 2) : ((1 - q) / .45) ** 2;
    const takeoff = clamp((age - mount) / .12, 0, 1);
    const requestedLift = 110 * arc * takeoff;
    const { x, y } = h;
    // 발에서 시트 한 칸 위에 그림 윗변이 있어요. 그 위로 키의 60%를 비워요.
    const minFootOffset = lift => {
      const p = R3D.proj(x, y, lift);
      return size * 1.6 - p.y / p.s;
    };
    let lift = requestedLift;
    if (minFootOffset(lift) > 0) {
      let low = 0, high = lift;
      for (let i = 0; i < 10; i++) {
        const mid = (low + high) / 2;
        if (minFootOffset(mid) > 0) high = mid;
        else low = mid;
      }
      lift = low;
    }
    // 먼 벽 앞에서는 지면에서도 여백이 부족할 수 있어 그림만 아래에 배치해요.
    const hop = 22 * Math.sin(mountProgress * Math.PI / 2);
    const seatOffset = size * seat.lift - hop;
    const footOffset = mounting ? seatOffset + size * .25 * (1 - mountProgress) : seatOffset * (1 - takeoff);
    const down = Math.max(footOffset, minFootOffset(lift));
    return { x, y, down, lift, size, side, mounting, hop,
      name: mounting ? skillExtra(skill.source.id, 'body') : stageArt(skill.source.id, 'ride'),
      frame: mounting ? Math.min(2, Math.floor(mountProgress * 3)) : Math.floor((age - mount + 1e-9) / frame) % 6,
      riderX: x + side * size * seat.dx, riderY: mounting ? y - hop : y + down - lift - size * seat.lift };
  }

  function eagleHop(h) {
    const skill = h.heroSkill;
    if (h.dead || !hasEagleRide(skill?.source.id)) return null;
    const seatLift = eagleRideSize() * EAGLE_RIDE.seat.lift - 28 * heroScale();
    const q = (G.combatT - skill.source.eagleLanded) / EAGLE_RIDE.dismount;
    return q >= 0 && q < 1 ? seatLift * (1 - q * q) + 5 * Math.sin(q * Math.PI) : null;
  }

  function dashRidePose(h) {
    const skill = h.heroSkill, source = skill?.source;
    if (h.dead || !hasRideArt(source?.id)) return null;
    const age = G.combatT - skill.start;
    const ended = source.rideEnded == null ? Infinity : source.rideEnded - skill.start;
    // 순간이동과 짧은 돌진은 도착 지점에서 탑승 한 칸을 보여 준 뒤 내려요.
    const dismountAt = ended <= RIDE_MOUNT + 1e-9 ? RIDE_MOUNT + RIDE_FRAME : ended;
    const dismount = (age - dismountAt) / .12;
    if (dismount >= 1 || (ended === Infinity && h.dash?.source !== source && !h.cast?.pending)) return null;

    // 미리보기 장수 한 칸 72px를 게임의 128칸 장수 크기로 환산해요.
    const size = RIDE_ART[source.id] * (60 * 128 / 112) * heroScale() / 72;
    const mounting = age < RIDE_MOUNT - 1e-9;
    const mountProgress = clamp(age / RIDE_MOUNT, 0, 1);
    const side = (h.dash?.source === source ? h.dash.dx : Math.cos(skill.a)) < 0 ? -1 : 1;
    const { x, y } = h;
    if (dismount >= 0) {
      const hop = size * .24 * (1 - dismount * dismount) + 5 * Math.sin(Math.PI * dismount);
      return { hop };
    }
    const lift = mounting || reduceMotion ? 0 : Math.abs(Math.sin((age - RIDE_MOUNT) * 14)) * size * .018;
    return {
      x, y, riderX: x, riderY: y - size * .24, lift, down: 0, size, side, mounting,
      name: mounting ? skillExtra(source.id, 'body') : stageArt(source.id, 'ride'),
      hop: mounting ? size * .24 * Math.sin(mountProgress * Math.PI / 2) : null,
      frame: mounting ? Math.min(2, Math.floor(mountProgress * 3))
        : Math.floor((age - RIDE_MOUNT + 1e-9) / RIDE_FRAME) % 6,
    };
  }

  function drawAreaBodyFlight(skill, age) {
    const { x, y, tx, ty, a, source } = skill, duration = source.sceneFlight, scene = SCENE_SKILL;
    if (BODY_AT_HERO.has(source.id) || BODY_RIDEABLE.has(source.id) || !hasSkillBody(source.id)) return;
    const charge = Math.min(scene.charge, duration * scene.charge / scene.previewHit);
    const p = 1 - (1 - clamp((age - charge) / (duration - charge), 0, 1)) ** 2;
    const reach = Math.min(scene.bodyLead, Math.hypot(tx - x, ty - y));
    const startX = x + Math.cos(a) * reach, startY = y + Math.sin(a) * reach;
    drawSceneBody(source.id, startX + (tx - startX) * p, startY + (ty - startY) * p,
      scene.arc * 4 * p * (1 - p), a, Math.floor(age / BODY.FRAME) % BODY.CELLS, scene.body,
      clamp(age / BODY.FADE_IN, 0, 1), false, source.hero ?? G.hero);
  }

  const MOTION_CUE = { rise: .5, slam: .78, volley: .70, wave: .42, charge: .60, vortex: 1.2 };
  const MOTION_LIFE = { rise: 1.79, slam: 1.9, volley: .24, wave: .34, charge: 0, vortex: .40 };
  const WAVE_SPEED = 560, CHARGE_SPEED = 640;

  function motionImpact(source, x, y, r, options = {}) {
    const kind = SKILL_MOTION[source?.id];
    if (!kind) return;
    source.motionStarted = true;
    const { ang, x0, y0 } = source.motionCast;
    const e = { source, x, y, r, x0, y0, ...options, angle: options.angle ?? ang };
    let life = MOTION_LIFE[kind];
    if (kind === 'wave') {
      life = options.contact ? .22 + (options.delay ?? 0) : .34 + r / WAVE_SPEED;
      if (!options.contact) e.travel = nearestWaveDistance(e, options.contacts) / WAVE_SPEED;
    }
    if (kind === 'charge') {
      if (options.contact && source.id === 'usa-1') {
        const row = source.chargeHits ?? 0;
        if (row < 3) source.chargeHits = row + 1;
        e.row = row;
      }
      e.lanes = chargeLanes(e);
      life = Math.max(.42, ...e.lanes.map(lane => lane.delay + lane.exit / CHARGE_SPEED));
    }
    if (source.id === 'luxembourg-2' && hasStageFx(source.id)) life = Math.max(life, LUX_LION.body + .72 + .3);
    if (source.id === 'mexico-2' && hasStageFx(source.id)) {
      life = Math.max(life, .4);
      if (e.wing === 1) source.mexicoSecond = true;
    }
    sfx('motion', x, y, life, e);
    const movingWave = source.id === 'spain-2' || source.id === 'poland-2';
    const shake = kind === 'slam' || kind === 'vortex' || (kind === 'wave' && (!options.contact || movingWave));
    if (shake && cleanTime >= (source.motionShakeAt ?? -Infinity)) {
      source.motionShakeAt = cleanTime + .12;
      skillImpactBeat(x, y, kind === 'wave' ? 2 : 3);
    }
  }

  function motionShotHit(s, a) {
    if (!s.skill) return;
    motionImpact(s.source, a.x, a.y, shotRadius(s), {
      x0: s.x, y0: s.y, angle: Math.atan2(s.vy, s.vx), port: s.motionPort, contact: true, contacts: [{ x: a.x, y: a.y }],
    });
  }

  function motionEnemyHit(a) {
    a.motionHit = { start: cleanTime, kind: SKILL_MOTION[activeSkill?.id] };
  }

  function fighterMotionOffset(a) {
    const offset = { x: 0, y: 0, lift: 0 };
    if (reduceMotion) return offset;
    const hit = a.motionHit, q = hit ? (cleanTime - hit.start) / .32 : 1;
    if (q >= 0 && q < 1) {
      const bump = Math.sin(Math.PI * q) * (a.type === 'boss' ? .25 : 1);
      offset.lift = a.skillLiftT || activeStatus(a, 'lift') ? 0 : bump * (hit.kind === 'volley' ? 5 : 14);
    }
    let target = null, pull = 0;
    for (const h of G.fighters) {
      const source = h.heroSkill?.source;
      if (h.team === a.team || source?.id !== 'ireland-1' || !h.cast?.pending || source.motionStarted) continue;
      const strength = clamp((cleanTime - source.sceneStart) / source.motionLead, 0, 1);
      if (!target || strength > pull) { target = areaMotionPose(source); pull = strength; }
    }
    for (const z of G.zones) {
      if (z.source?.hero.team === a.team || !PULL_SKILLS.has(z.source?.id) || z.boom) continue;
      const time = z.source.id === 'canada-2' ? z.life - z.t : z.nextTick - z.t;
      const strength = clamp(1 - time / .40, 0, 1);
      if (strength > pull && Math.hypot(a.x - z.x, a.y - z.y) < z.r) {
        target = z;
        pull = strength;
      }
    }
    if (target && !a.skillKnock && q >= 1) {
      const dx = target.x - a.x, dy = target.y - a.y, length = Math.hypot(dx, dy);
      if (length > 0 && length < target.r) {
        const p = R3D.proj(a.x, a.y, 0), end = R3D.proj(target.x, target.y, 0);
        const pixels = Math.hypot(end.x - p.x, end.y - p.y) * fieldBox.s;
        const scale = Math.min(1, 20 / Math.max(1, length, pixels)) * pull ** 3;
        offset.x = dx * scale;
        offset.y = dy * scale;
      }
    }
    return offset;
  }

  function motionBody(e, x, y, lift, size, alpha, angle = e.angle, buried = 0, actOnly = false) {
    const { body, act } = MOTION_ART[e.source.id];
    const im = UI.img[body];
    const useBody = !(actOnly && UI.img[act]?.naturalWidth) && !!im?.naturalHeight && im.naturalWidth === BODY.CELLS * im.naturalHeight;
    const count = useBody ? BODY.CELLS : SKILL_COMPONENTS.act;
    if (alpha <= 0 || showingSkillAct(e.source) || (!useBody && !UI.img[act]?.naturalWidth)) return;
    addSceneBodyBounds(x, y, lift, size);
    skillSheet(useBody ? body : act, null, count, Math.floor(Math.max(0, e.t + .4) / BODY.FRAME) % count,
      x, y + buried, size, alpha, { ground: y, flip: Math.cos(angle) < 0, lift, add: false, base: true,
        scene: true, renderOrder: SCENE_ORDER.body });
  }

  function hasMotionSheet(id) {
    const name = MOTION_ART[id]?.motion;
    return !!name && !!UI.img[name]?.naturalWidth;
  }

  function motionSheet(id, progress, x, y, size, alpha, options = {}) {
    const frame = Math.min(5, Math.floor(clamp(progress, 0, 1) * 6));
    skillSheet(MOTION_ART[id].motion, null, 6, frame, x, y, size, alpha,
      { base: true, scene: true, add: false, ...options });
  }

  function motionGround(e, x, y, size, alpha, angle = 0, height = size * SKILL_FLOOR_RATIO) {
    skillSheet(MOTION_ART[e.source.id].ground, 'skill/seq/common-ring', SKILL_COMPONENTS.ground,
      Math.min(5, Math.floor(Math.abs(e.t) / SKILL_FRAME)), x, y, size, alpha,
      { ground: y, flat: true, height, angle, scene: true });
  }

  function motionFlash(e, x, y, age, size) {
    if (e.contact) return;   // damage() marks the enemy's actual impact position.
    if (age < 0 || age >= .22) return;
    skillSheet(MOTION_ART[e.source.id].hit, 'skill/seq/common-impact', SKILL_COMPONENTS.hit,
      Math.floor(age / .04), x, y - 25, size, 1 - age / .22, { ground: y, scene: true, layer: 'hit', coatHit: e });
  }

  const motionRings = new Map();
  function motionRing(e, radius, alpha, start = 0, arc = Math.PI * 2, width = 3, elementColor) {
    if (alpha <= 0 || radius < 1) return;
    const color = elementColor || (e.source.id === 'usa-2' ? SKG : SKILL_COL[(e.source.hero ?? G.hero).country.key]?.[e.source.n - 1]?.[1] || SKW);
    const key = color + '/' + arc + '/' + width;
    let tex = motionRings.get(key);
    if (!tex) {
      const canvas = mkCv(128, 128), c = canvas.getContext('2d');
      c.filter = 'saturate(.72)'; c.strokeStyle = color; c.lineWidth = width;
      c.beginPath(); c.arc(64, 64, 60, -arc / 2, arc / 2); c.stroke();
      tex = R3D.canvasTex(canvas);
      motionRings.set(key, tex);
    }
    R3D.decal(tex, e.x, e.y, radius * 2 * 64 / 60, radius * 2 * 64 / 60, { alpha: .75 * Math.min(alpha, 1), angle: start, order: 96, effect: true });
  }

  function motionBeam(x0, y0, x1, y1, alpha, width = 10) {
    const angle = Math.atan2(y1 - y0, x1 - x0);
    const length = Math.hypot(x1 - x0, y1 - y0);
    skillSheet('skill/seq/common-line', null, 6, 1, (x0 + x1) / 2, (y0 + y1) / 2,
      length, alpha, { flat: true, height: width, angle, scene: true });
  }

  function drawStageFx(id, part, x, y, size, age, step, fade = 0) {
    if (age < 0) return;
    const alpha = fade ? clamp(1 - (age - step * 6) / fade, 0, 1) : 1;
    const frame = fade ? Math.min(5, Math.floor(age / step)) : Math.floor(age / step) % 6;
    const name = stageArt(id, part);
    // 독수리 착지 시트의 바닥은 칸 아래에서 91px 위에 있어요.
    const baseY = id === EAGLE_RIDE.id ? y + size * 91 / 512 : y;
    skillSheet(name, null, 6, frame, x, baseY, size, alpha, { ground: y, base: true, scene: true });
  }

  function motionRise(e) {
    const { x, y, t, r, source, angle } = e;
    if (source.id === 'chile-1' && hasStageFx(source.id)) {
      const size = 240 * skillSizeRatio(source.id);
      if (t < 0) drawStageFx(source.id, 'fx1', x, y, size, t + .48, .08);
      else drawStageFx(source.id, 'fx2', x, y, size, t, .13, .3);
      return;
    }
    const line = source.motionCast.mod.k === 'crack';
    const rim = !e.local && ['twoRings', 'ring6', 'lift'].includes(source.motionCast.mod.k);
    const centerX = line && e.x0 != null ? (e.x0 + x) / 2 : x;
    const centerY = line && e.y0 != null ? (e.y0 + y) / 2 : y;
    const scale = skillSizeRatio(source.id);
    const fade = clamp(1 - (t - 1.29) / .5, 0, 1);
    const crack = e.waiting ? e.prep : clamp((t + .46) / .35, 0, 1);
    motionGround(e, centerX, centerY, 200 * scale, .9 * crack * fade, angle, 90 * scale);
    if (e.waiting) return;
    const id = source.id;
    if (hasMotionSheet(id)) {
      if (t < 0) return;
      if (line) {
        const path = source.crackMotionPath || [];
        for (let i = 1; i < path.length; i++) {
          const age = t - (i - 1) * .035;
          if (age < 0) continue;
          const [ax, ay] = path[i - 1], [bx, by] = path[i];
          motionSheet(id, age / 1.05, (ax + bx) / 2, (ay + by) / 2, r * 2 + Math.hypot(bx - ax, by - ay),
            clamp(1 - (age - 1.05) / .45, 0, 1), { flip: bx < ax });
        }
      } else if (id === 'sweden-2' && !e.local) {
        for (let i = 0; i < 6; i++) {
          const a = angle + i * Math.PI / 3;
          motionSheet(id, t / 1.35, x + Math.cos(a) * r, y + Math.sin(a) * r * RANGE.ring6Ratio, r, fade);
        }
      } else if (id === 'austria-2' && !e.local) {   // 이중 베기: 안쪽 원 → 0.3초 뒤 바깥 원, 판정과 같은 순서 (EDDIE-24)
        motionSheet(id, t / 1.35, x, y, RANGE.twoRingsInner * 2, fade);
        if (t >= .3) motionSheet(id, (t - .3) / 1.35, x, y, r * 2, fade);
      } else if (!e.local) {
        motionSheet(id, t / 1.35, x, y, r * 2, fade, { add: id === 'chile-1' });
      }
      motionFlash(e, e.hitX ?? x, e.hitY ?? y, t, 94 * scale);
      return;
    }
    for (let i = 0; i < 5; i++) {
      const age = t - (i - 2) * .055;
      if (age < 0) continue;
      const p = clamp(age / .16, 0, 1) - 1;
      const sink = clamp((t - .99 - i * .04) / .28, 0, 1);
      const height = (reduceMotion ? 1 : 1 + 2.9 * p ** 3 + 1.9 * p ** 2) * (1 - sink) ** 3;
      const a = angle + i * Math.PI * 2 / 5;
      const d = (i - 2) * Math.min(39, r / 2);
      const q = i / 4;
      const bx = line && e.x0 != null ? e.x0 + (x - e.x0) * q
        : rim ? x + Math.cos(a) * r : x + Math.cos(angle) * d;
      const by = line && e.y0 != null ? e.y0 + (y - e.y0) * q
        : rim ? y + Math.sin(a) * r * (source.id === 'sweden-2' ? RANGE.ring6Ratio : 1)
        : y + Math.sin(angle) * d + Math.cos(angle) * d * .18;
      const size = (i === 2 ? 122 : 98) * scale;
      motionBody(e, bx, by, 0, size, fade * clamp(height * 4, 0, 1), angle, (1 - height) * size * .95, source.id !== 'switzerland-1');   // 스위스1: 보병 방진(body)이 솟음 — 디자인 E39W 시안 (팀장 2026-11-29)
    }
    motionFlash(e, e.hitX ?? x, e.hitY ?? y, t, 94 * scale);
  }

  function drawLumberjack(s, x = s.x, y = s.y, strike = -1) {
    const f = FIELD.floor, angle = Math.atan2(s.vy, s.vx);
    const progress = strike < 0 ? clamp(s.age / .09, 0, 1) : 1;
    const bx = clamp(s.runnerX + (x - s.runnerX) * progress, f.x0 + 12, f.x1 - 12);
    const by = clamp(s.runnerY + (y - s.runnerY) * progress, f.y0 + 22, f.y1);
    const lift = reduceMotion ? 0 : strike < 0 ? Math.abs(Math.sin(s.age * 34)) * 7 :
      Math.max(0, 1 - strike / .065) * 5;
    const pose = strike < 0 ? s.age : .32 + Math.min(strike, .15);
    const alpha = strike < 0 ? 1 : clamp(1 - (strike - .14) / .22, 0, 1);
    motionBody({ source: s.source, t: pose - .4, angle }, bx, by, lift, 88, alpha, angle);
  }

  function motionSlam(e) {
    const { x, y, t, r } = e;
    if (e.source.id === 'canada-1') {
      if (e.runner) drawLumberjack(e.runner, x, y, t);
      if (!e.contact) motionGround(e, x, y, r * 2, clamp(1 - t / .3, 0, 1));
      return;
    }
    if (e.source.id === 'usa-2') {
      return;
    }
    if (t < 0) {
      const p = e.prep;
      R3D.blob(x, y, 10 + 36 * p, .15 + .35 * p, true);
      const lift = reduceMotion ? 26 : 330 * (1 - p ** 2);
      motionBody(e, x, y, lift, 120, Math.min(1, p * 5));
      if (!reduceMotion) {
        skillSheet('skill/seq/common-line', null, 6, 1, x, y - 65, 85, .55 * p,
          { ground: y, lift, angle: Math.PI / 2, scene: true });
      }
      return;
    }
    motionBody(e, x, y, 0, 120, clamp(1 - (t - 1.5) / .35, 0, 1));
    motionGround(e, x, y, 250, clamp(1 - (t - 1.4) / .5, 0, 1), 0, 112.5);
    motionFlash(e, x, y, t, 190);
    for (let i = 0; i < 3; i++) {
      const q = (t - i * .14) / .52;
      if (q >= 0 && q < 1) motionRing(e, r * (.25 + .75 * (1 - (1 - q) ** 3)),
        (1 - q) * (i ? .45 : .85));
    }
  }

  function motionVolley(e) {
    const { x, y, t, angle, source } = e, id = source.id;
    const h = source.hero ?? G.hero, o = source.motionCast;
    if (id === 'italy-2') {
      if (e.contact) return;
      const b = h.barrage?.source === source ? h.barrage : null;
      if (e.fire || (!b && !h.cast?.pending)) return;
      const dx = Math.cos(angle), dy = Math.sin(angle);
      const reach = Math.hypot(o.tx - o.x0, o.ty - o.y0);
      const lead = Math.min(22, reach);
      const progress = b ? b.n / b.N : 0;
      const startX = o.x0 + dx * lead, startY = o.y0 + dy * lead;
      const x = startX + (o.tx - startX) * progress;
      const y = startY + (o.ty - startY) * progress;
      const age = b?.n ? b.t - (b.n - 1) * (b.mod.time || SKB.BARRAGE_TIME) / b.N : Infinity;
      const thrust = age < .14 ? (1 - age / .14) * Math.min(1, .35 + age / .035) : 0;
      const lunge = reduceMotion ? 0 : 20 * thrust;
      for (let i = -1; i <= 1; i++) {
        const bx = x + dx * lunge - dy * i * 22;
        const by = y + dy * lunge + dx * i * 22;
        motionBody({ ...e, t: thrust ? .32 : (b?.t ?? 0) }, bx, by, 0, 65, 1);
        if (thrust > 0) {
          const tip = 28 + 52 * thrust;
          motionBeam(bx + dx * 12, by + dy * 12, bx + dx * tip, by + dy * tip, Math.min(1, thrust * 2), 10);
        }
      }
      return;
    }
    const fade = t < 0 ? e.prep : clamp(1 - t / .24, 0, 1);
    const count = id === 'australia-1' || id === 'greece-1' ? 5 : 3;
    const dx = Math.cos(angle), dy = Math.sin(angle);
    if (id === 'netherlands-1' && t < 0 && !ridingSkillBody(h)) {
      motionBody(e, h.x + dx * 90, h.y + dy * 90 + 14, 0, 150, fade);
    } else if (!e.contact && id !== 'netherlands-1' && !e.fire && id !== 'australia-1') {
      for (let i = 0; i < count; i++) {
        const side = (i - (count - 1) / 2) * 20;
        const bx = id === 'greece-1' ? h.x - dy * side : h.x + dx * (18 + i * 30);
        const by = id === 'greece-1' ? h.y + dx * side : h.y + dy * (18 + i * 30);
        motionBody(e, bx, by, 0, 66, fade);
        if (id === 'greece-1' && t >= 0) motionBeam(bx, by, bx + dx * RANGE.phalanxLength, by + dy * RANGE.phalanxLength, fade);
      }
    }
    if (t < 0) return;
    if (e.fire) {
      const port = (e.port ?? 0) - 2;
      const mx = id === 'netherlands-1' ? h.x - Math.sin(o.ang) * port * 15 : x;
      const my = id === 'netherlands-1' ? h.y + Math.cos(o.ang) * port * 15 : y;
      motionFlash(e, mx, my, t, 62);
      motionBeam(mx, my, mx + dx * 110, my + dy * 110, fade);
      skillSheet('skill/seq/common-smoke', null, 6, Math.floor(t / .04), mx, my - 30, 64,
        fade * .5, { ground: my, scene: true, add: false });
    } else if (id !== 'greece-1') {
      motionBeam(x - dx * 46, y - dy * 46, x, y, fade);
      motionFlash(e, x, y, t, 85);
    }
  }

  function nearestWaveDistance(e, contacts = targetsOf(e.source?.hero ?? G.hero)) {
    let distance = Infinity;
    for (const a of contacts) {
      if (a.dead || a.entering || !onSkillFloor(a)) continue;
      const d = Math.hypot(a.x - e.x, a.y - e.y);
      if (d < e.r + (a.r || 0) * .5) distance = Math.min(distance, d);
    }
    return distance === Infinity ? 0 : Math.min(e.r, distance);
  }

  let motionDust;
  function drawMotionDust(x, y, size, alpha) {
    if (!motionDust) {
      const cv = mkCv(32, 32), c = cv.getContext('2d');
      c.fillStyle = '#C8AA82';
      c.beginPath(); c.arc(16, 16, 15, 0, Math.PI * 2); c.fill();
      motionDust = R3D.canvasTex(cv);
    }
    R3D.decal(motionDust, x, y, size, size, { alpha, order: 97, effect: true });
  }

  function waveSheet(id, progress, x, y, radius, alpha, angle = 0) {
    const size = radius * 2;
    motionSheet(id, progress, x, y, size, alpha,
      { flat: true, height: size * .42, angle: reduceMotion ? 0 : angle });
  }

  function drawMovingWave(id, x, y, r, age, life, angle = age * Math.PI / 2) {
    const progress = clamp(age / life, 0, 1);
    const radius = r * (.25 + .75 * clamp(age / .15, 0, 1));
    waveSheet(id, progress, x, y, radius, clamp((life - age) / .08, 0, 1), angle);
  }

  // 스페인2 발밑 은빛 칼바람 고리 (팀장 47g 점검: 꽉 찬 원판 ❌ → 가운데 비우고 테두리만, 돌며 넓어졌다 줄었다, 가산·알파 0.7 이하, 가장자리 입자, 바닥 층)
  let silverWaveTex;
  function silverRingTex() {
    if (silverWaveTex) return silverWaveTex;
    const cv = mkCv(128, 128), c = cv.getContext('2d');
    c.lineCap = 'round';
    for (let k = 0; k < 4; k++) {   // 칼바람 호 4개 (끊긴 고리 — 도는 게 보이게)
      const a0 = k * Math.PI / 2;
      for (const [color, width] of [['rgba(150,200,255,.55)', 7], ['rgba(235,246,255,.95)', 2.5]]) {
        c.strokeStyle = color; c.lineWidth = width; c.beginPath(); c.arc(64, 64, 56, a0, a0 + Math.PI * .38); c.stroke();
      }
    }
    for (let k = 0; k < 14; k++) {   // 가장자리 입자
      const a = k / 14 * Math.PI * 2 + .2, rr = 52 + (k % 3) * 4;
      c.fillStyle = k % 2 ? 'rgba(255,255,255,.9)' : 'rgba(170,215,255,.8)';
      c.beginPath(); c.arc(64 + Math.cos(a) * rr, 64 + Math.sin(a) * rr, k % 3 ? 1.6 : 2.4, 0, Math.PI * 2); c.fill();
    }
    return (silverWaveTex = R3D.canvasTex(cv));
  }
  function drawSilverWave(x, y, r, age, life) {
    const fade = clamp(age / .12, 0, 1) * clamp((life - age) / .2, 0, 1);
    for (let i = 0; i < 3; i++) {   // 고리 3겹: 크기가 숨 쉬듯 넓어졌다 줄었다, 겹마다 반대로 돌아요
      const breathe = reduceMotion ? 0 : .08 * Math.sin(age * 9 + i * 2.1);
      const size = r * 2 * (1 - i * .2 + breathe) / (56 / 64);
      R3D.decal(silverRingTex(), x, y, size, size, {
        alpha: .7 * fade * (1 - i * .18), angle: (reduceMotion ? 0 : age * (i % 2 ? -5 : 6)) + i, add: true, order: 90, effect: true,
      });
    }
    waveSheet('spain-2', age / life, x, y, r, .45, age * Math.PI / 2);
  }

  // ④ 파동 고리 중심 = 판정 중심. 독일1·덴마크2·체코2·콜롬비아1은 판정이 목표 자리라 목표에서 퍼짐 — 사용자 "추천대로, 넣어" 2026-11-29 (팀장 세션, 안 '나': 판정=그림)
  function motionWave(e) {
    const { x, y, t, r, source } = e;
    if (e.contact) return;
    const center = source.id === 'spain-2' ? waveCenter(source) ?? e : e;
    const age = t + (e.travel ?? nearestWaveDistance(e) / WAVE_SPEED);
    const id = source.id;
    if (hasMotionSheet(id)) {
      // 이동하는 파동은 스킬의 실제 이동 시간과 위치를 따라 그려요.
      if (['spain-2', 'poland-2', 'turkiye-1'].includes(id)) return;
      const count = id === 'czechia-2' || id === 'denmark-2' ? 1 : 3;
      for (let i = 0; i < count; i++) {
        const ringAge = age - i * .17;
        const duration = r / WAVE_SPEED;
        if (ringAge < 0 || ringAge >= duration) continue;
        const progress = ringAge / duration;
        waveSheet(id, progress, center.x, center.y, Math.max(1, r * progress),
          (i ? .55 : 1) * clamp((1 - progress) * 6, 0, 1));
      }
      return;
    }
    for (let i = 0; i < 3; i++) {
      const radius = (age - i * .17) * WAVE_SPEED;
      if (radius <= 0 || radius >= r) continue;
      const fade = 1 - radius / r;
      motionRing({ ...e, x: center.x, y: center.y }, radius, fade * (i ? .55 : .95),
        0, Math.PI * 2, i ? 3 : 6);
      if (!i) motionGround(e, center.x, center.y, radius * 2.1, fade * .9, 0, radius * 2.1 * .42);
      for (let j = 0; j < 14; j++) {
        const a = j * Math.PI * 2 / 14 + i;
        drawMotionDust(center.x + Math.cos(a) * radius, center.y + Math.sin(a) * radius, 5, fade * .5);
      }
    }
  }

  function waveCenter(source) {
    return G.ents.find(e => e.source === source && e.k === 'spin') || source.waveCenter;
  }

  function heroWaveLift(h) {
    const source = h.heroSkill?.source;
    if (reduceMotion || h.dead || !source?.motionLead || SKILL_MOTION[source.id] !== 'wave' || !h.cast?.pending) return 0;
    const e = areaMotionPose(source);
    const until = source.motionLead - (cleanTime - source.sceneStart) - nearestWaveDistance(e) / WAVE_SPEED;
    const p = clamp(1 - until / .30, 0, 1);
    return Math.sin(p * Math.PI) * 30;
  }

  // 목표를 지나는 직선을 화면 바깥까지 연장해요.
  function chargeEdge(x, y, dx, dy, margin) {
    const fx = dx > 0 ? FIELD.W + margin : -margin;
    const fy = dy > 0 ? FIELD.H + margin : -margin;
    return Math.min(Math.abs(dx) > .001 ? (fx - x) / dx : Infinity,
      Math.abs(dy) > .001 ? (fy - y) / dy : Infinity);
  }

  function chargeLanes(e) {
    const { source, contacts = [], x, y, angle, r } = e;
    const mod = source.motionCast.mod.k;
    const radial = mod === 'arcs8';
    const turns = radial ? [0] : mod === 'cone' ? [-Math.PI / 4, 0, Math.PI / 4] : [0, 0, 0];
    if (e.row >= 3) return [];
    return (e.row == null ? turns : [0]).map((turn, index) => {
      const i = e.row ?? index;
      const a = angle + turn + (radial ? Math.PI : 0);
      const dx = Math.cos(a), dy = Math.sin(a);
      const side = radial || mod === 'cone' ? 0 : (i - 1) * 40;
      const reach = radial || mod === 'cone' ? r * .65 : 0;
      const tx = x - dy * side + Math.cos(angle + turn) * reach;
      const ty = y + dx * side + Math.sin(angle + turn) * reach;
      const target = contacts.reduce((best, contact) =>
        !best || Math.hypot(tx - contact.x, ty - contact.y) < Math.hypot(tx - best.x, ty - best.y) ? contact : best, null);
      // 각 줄의 방향과 간격을 유지하면서 적까지의 종방향 거리를 맞춰요.
      const along = target ? (target.x - tx) * dx + (target.y - ty) * dy : 0;
      const bx = tx + dx * along, by = ty + dy * along;
      const entry = chargeEdge(bx, by, -dx, -dy, 70);
      return { a, dx, dy, x: bx, y: by, delay: radial || target ? 0 : (i - 1) * .13,
        entry: target && !radial ? entry + (2 - i) * .13 * CHARGE_SPEED : entry,
        exit: chargeEdge(bx, by, dx, dy, 90) };
    });
  }

  // 룩셈부르크2 황금 사자의 포효: 장수 앞 80px 바닥에서 문장 사자 정령이 솟고(fx1, 판정 0.48초 전) → 포효(body + 금빛 기운, ~0.75초) → 빛가루로 흩어짐(fx2)
  // 앞쪽 반원 음파 3겹은 코드로 (판정 시각부터 0.18초 간격). 서 있는 그림이라 좌우 뒤집기만 (GDD 4-3)
  const LUX_LION = { ahead: 80, size: 200, rise: .48, body: .75, waves: 3, gap: .18, waveLife: .75 };
  let luxWave;
  function luxWaveTex() {   // 반원 음파: 금빛 5px + 청색 2px (가산)
    if (luxWave) return luxWave;
    const cv = mkCv(128, 128), c = cv.getContext('2d');
    for (const [color, width] of [['rgb(255,214,90)', 5], ['rgb(120,180,255)', 2]]) {
      c.strokeStyle = color; c.lineWidth = width; c.beginPath(); c.arc(64, 64, 58, -Math.PI / 2, Math.PI / 2); c.stroke();
    }
    return (luxWave = R3D.canvasTex(cv));
  }
  function drawLuxLion(e) {
    const { x, y, t, r, angle, source } = e, id = source.id;
    const dx = Math.cos(angle), dy = Math.sin(angle), flip = dx < 0;
    const px = x + dx * LUX_LION.ahead, py = y + dy * LUX_LION.ahead, size = LUX_LION.size;
    const sheet = (part, frame, alpha, add) => skillSheet(stageArt(id, part), null, 6, frame, px, py, size, alpha,
      { ground: py, base: true, scene: true, add, flip });
    if (t < 0) {
      const age = t + LUX_LION.rise;
      if (age >= 0) sheet('fx1', Math.min(5, Math.floor(age / .08)), 1, true);
    } else if (t < LUX_LION.body) {
      skillSheet('skill/seq/aura-gold', null, 4, Math.floor(t / .1) % 4, px, py, size * 1.15, .35, { ground: py, base: true, scene: true });
      sheet('body', Math.floor(t / .08) % 6, 1, false);
    } else {
      const age = t - LUX_LION.body, frame = Math.min(5, Math.floor(age / .12));
      sheet('fx2', frame, clamp(1 - (age - .72) / .3, 0, 1), true);
    }
    if (t < 0) return;
    // 앞쪽 반원 음파 세 겹: 반지름 30 → 판정 반지름, 세로 ×0.62, 금빛 5px + 청색 2px, 투명 .85 → 0
    for (let i = 0; i < LUX_LION.waves; i++) {
      const age = t - i * LUX_LION.gap;
      if (age < 0 || age >= LUX_LION.waveLife) continue;
      const q = age / LUX_LION.waveLife, radius = 30 + (r - 30) * (1 - (1 - q) ** 2), alpha = .85 * (1 - q);   // 세로 눌림은 바닥 투영이 해요
      R3D.decal(luxWaveTex(), x, y, radius * 2 * 64 / 58, radius * 2 * 64 / 58, { alpha, angle, add: true, order: 96, effect: true });
    }
  }

  function motionCharge(e) {
    const { x, y, t, r, angle, source } = e;
    if (source.id === 'luxembourg-2' && hasStageFx(source.id)) return drawLuxLion(e);
    if (source.id === 'mexico-2' && hasStageFx(source.id)) {
      const drawWarrior = (strikeAge, second) => {
        const approach = strikeAge + .5;
        if (approach < 0 || strikeAge >= .39) return;
        const from = second ? 1 : -1;
        const bx = x + from * 240 * clamp(-strikeAge / .5, 0, 1);
        skillSheet(MOTION_ART[source.id].body, null, BODY.CELLS, Math.floor(approach / BODY.FRAME) % BODY.CELLS,
          bx, y, 110, clamp(1 - (strikeAge - .15) / .24, 0, 1),
          { base: true, scene: true, add: false, flip: second });
        if (strikeAge >= 0) {
          const frame = (second ? 3 : 0) + Math.min(2, Math.floor(strikeAge / .13));
          skillSheet(stageArt(source.id, 'fx'), null, 6, frame, x, y - 20, 170, 1,
            { ground: y, scene: true, flip: second });
        }
      };
      if (e.wing === 1) drawWarrior(t, true);
      else {
        drawWarrior(t, false);
        if (t < .2 && !source.mexicoSecond) drawWarrior(Math.min(-.0001, t - .2), true);
      }
      return;
    }
    if (hasMotionSheet(source.id)) {
      const travel = t * CHARGE_SPEED;
      if (travel >= -r && travel < r) {
        const dx = Math.cos(angle), dy = Math.sin(angle);
        const offset = reduceMotion ? 0 : travel;
        motionSheet(source.id, (travel + r) / (2 * r), x + dx * offset, y + dy * offset,
          r * 2, 1, { flip: dx < 0, add: true });
      }
      for (const a of e.contacts ?? []) motionFlash(e, a.x, a.y, t, 100);
      return;
    }
    for (const lane of e.lanes ?? chargeLanes(e)) {
      const travel = (t - lane.delay) * CHARGE_SPEED;
      if (travel < -lane.entry || travel > lane.exit) continue;
      if (reduceMotion && (t < 0 || t > .22)) continue;
      const bx = lane.x + lane.dx * (reduceMotion ? 0 : travel);
      const by = lane.y + lane.dy * (reduceMotion ? 0 : travel);
      if (!reduceMotion) {
        for (let g = 2; g >= 1; g--) {
          motionBody(e, bx - lane.dx * g * 26, by - lane.dy * g * 26, 0, 104, .22 / g, lane.a);
        }
        for (let d = 1; d <= 4; d++) {
          drawMotionDust(bx - lane.dx * (20 + d * 16), by - lane.dy * (20 + d * 16) - d * 2, 8 + d * 4, .35);
        }
      }
      R3D.blob(bx, by + 2, 30, .55, true);
      motionBody(e, bx, by + 4, 0, 104, 1, lane.a);
    }
    if (e.contact) motionFlash(e, x, y, t, 100);
    else for (const a of e.contacts ?? []) motionFlash(e, a.x, a.y, t, 100);
  }

  function motionVortex(e) {
    const { x, y, t, r, source } = e;
    const scale = skillSizeRatio(source.id);
    const fade = t < 0 ? e.prep : clamp(1 - t / .40, 0, 1);
    const angle = reduceMotion ? 0 : (t + MOTION_CUE.vortex) * -7;
    if (hasMotionSheet(source.id)) {
      if (source.id === 'italy-1') {
        const progress = (t + MOTION_CUE.vortex) / (MOTION_CUE.vortex + MOTION_LIFE.vortex);
        motionSheet(source.id, progress, x, y, RANGE.zone * 2, fade,
          { height: RANGE.zone * 2 * RANGE.zoneEdgeRatio });
      }
      motionFlash(e, x, y, t, 230 * scale);
      return;
    }
    if (source.id === 'italy-1') {
      const p = t < 0 ? 1 - e.prep ** 3 : 0;
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        const bx = x + dx * r * p, by = y + dy * r * p * RANGE.zoneEdgeRatio;
        motionBody(e, bx, by, 0, 67, fade, Math.atan2(-dy, -dx));
      }
    } else {
      motionGround(e, x, y, (70 + 150 * (1 - (1 - clamp((t + 1.2) / .9, 0, 1)) ** 3)) * scale, fade * (source.id === 'finland-2' ? .46 : .8), angle);
      for (let i = 0; i < 3; i++) motionRing(e, r * (.48 + i * .22), fade * .55, angle + i * 2.1, 2);
      motionBody(e, x, y, 0, 92 * scale, fade);
    }
    motionFlash(e, x, y, t, 230 * scale);
  }

  const MOTION_DRAW = {
    rise: motionRise, slam: motionSlam, volley: motionVolley, wave: motionWave,
    charge: motionCharge, vortex: motionVortex,
  };

  function areaMotionPose(source) {
    const { sk, mod, x0, y0, tx, ty, ang } = source.motionCast;
    const h = source.hero ?? G.hero, k = mod.k;
    let [x, y] = AREA_AT_HERO.includes(k) ? [h.x, h.y] : [tx, ty];
    if (['blast', 'grow', 'widen', 'roar', 'gust'].includes(k) || (k === 'wings' && !hasStageFx(source.id))) {
      [x, y] = [h.x, h.y];
    }
    if (k === 'cone') [x, y] = coneOrigin(x0, y0, tx, ty, mod.back);
    if (k === 'chain3') {
      const target = targetsOf(h).filter(a => !a.dead && !a.entering && onSkillFloor(a))
        .sort((a, b) => Math.hypot(a.x - tx, a.y - ty) - Math.hypot(b.x - tx, b.y - ty))[0];
      if (target && Math.hypot(target.x - tx, target.y - ty) < RANGE.chain3) ({ x, y } = target);
    }
    if (k === 'crack') {
      const points = crackPath(h.x, h.y, tx, ty, Math.cos(ang), Math.sin(ang));
      [x, y] = points.at(-1);
      return { source, x, y, x0: h.x, y0: h.y, r: RANGE.crack, angle: ang };
    }
    if (k === 'widen') return { source, x, y, r: RANGE.widen[0], angle: ang };
    return { source, x, y, r: aimR(sk, source.id), angle: k === 'wings' ? ang - Math.PI * .39 : ang };
  }

  function drawTimedMotion(e, until) {
    const kind = SKILL_MOTION[e.source.id];
    if (kind === 'charge') {
      const { x, y, r, angle } = e;
      const k = e.source.motionCast.mod.k;
      const contacts = targetsOf(e.source.hero ?? G.hero).filter(a => {
        if (a.dead || a.entering || !onSkillFloor(a)) return false;
        const ex = a.x - x, ey = a.y - y, d = Math.hypot(ex, ey);
        if (d >= r + a.r * .5) return false;
        const arc = k === 'arcs8' ? Math.PI / 6 : k === 'cone' ? Math.PI / 3 : k === 'fear' ? Math.PI / 2 : Math.PI;
        const delta = Math.atan2(ey, ex) - angle;
        return d === 0 || Math.abs(Math.atan2(Math.sin(delta), Math.cos(delta))) < arc;
      });
      motionCharge({ ...e, contacts, t: -until });
    } else MOTION_DRAW[kind]({ ...e, t: -until });
  }

  function drawMotionPrep(e, progress) {
    if (progress <= 0 || progress > 1) return;
    const kind = SKILL_MOTION[e.source.id];
    MOTION_DRAW[kind]({ ...e, t: Math.min(-.0001, (progress - 1) * MOTION_CUE[kind]), prep: progress });
  }

  const usaBellFrames = [];
  function usaBellFrame(frame) {
    if (usaBellFrames[frame]) return usaBellFrames[frame];
    const im = UI.img[USA_BELL];
    if (!im?.naturalHeight) return null;
    const cell = im.naturalHeight, split = Math.round(cell * .64);
    const crop = (top, height) => {
      const canvas = mkCv(cell, height);
      const c = canvas.getContext('2d');
      if (top) c.filter = 'saturate(.72)';
      c.drawImage(im, frame * cell, top, cell, height, 0, 0, cell, height);
      return R3D.canvasTex(canvas);
    };
    return (usaBellFrames[frame] = { bell: crop(0, split), ring: crop(split, cell - split) });
  }

  function drawUsaBell(z) {
    const { x, y, t } = z;
    const fade = clamp(1 - (SKB.ZONE_TIME - t) / .35, 0, 1);
    const alpha = clamp((t + .2) / .2, 0, 1) * (1 - fade);
    if (!alpha) return;

    let sway = 0;
    let frame = t < 0 ? 0 : 1;
    for (const ring of z.rings) {
      const age = t - ring.t0;
      const radius = age / .6 * RANGE.zonePulse;
      if (!reduceMotion && age < .6) sway += 7 * Math.sin(age * 22) * Math.exp(-age * 6);
      if (radius <= RANGE.zonePulse + RANGE.ringTravelExtra) {
        frame = Math.min(4, 2 + Math.floor(age / .18));
        const art = usaBellFrame(frame);
        if (art && radius > 0) {
          const size = radius * 2;
          const edge = RANGE.zonePulse + RANGE.ringTravelExtra;
          R3D.decal(art.ring, x, y, size, size * SKILL_FLOOR_RATIO,
            { alpha: .75 * alpha * (1 - .65 * radius / edge), order: 96, effect: true });
        }
      }
    }
    if (fade > 0) frame = 5;
    const art = usaBellFrame(frame);
    if (!art) return;

    const lift = 2 * 70 * heroScale() + (reduceMotion ? 0 : 25 * fade);
    const bellX = x + sway;
    const mouth = { ...R3D.proj(bellX, y, lift) };
    const floor = R3D.proj(x, y);
    // 빛줄기: 디자인 그림(usa-2-beam, 가산 6칸)을 종 아래에서 목표 바닥까지 세워요. 그림이 없으면 예전 임시 빛 (EDDIE-23)
    if (UI.img[USA_BEAM]?.naturalWidth) {
      const beamFrame = reduceMotion ? 0 : Math.floor(cleanTime / .08) % 6;
      R3D.sprite(R3D.cellTex(USA_BEAM, null, 6, beamFrame), x + sway * .3, y, lift + 14, { alpha },
        { aspect: 1, add: true, shadow: false, effect: true });
    } else {
      const glow = ctx.createLinearGradient(mouth.x, mouth.y, floor.x, floor.y);
      glow.addColorStop(0, `rgba(255,220,140,${.46 * alpha})`);
      glow.addColorStop(1, `rgba(255,200,110,${.12 * alpha})`);
      const spread = (RANGE.zonePulse + RANGE.ringTravelExtra + RANGE.ringOuter) * floor.s;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.moveTo(mouth.x - 18 * mouth.s, mouth.y);
      ctx.lineTo(mouth.x + 18 * mouth.s, mouth.y);
      ctx.lineTo(floor.x + spread, floor.y);
      ctx.lineTo(floor.x - spread, floor.y);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    R3D.sprite(art.bell, bellX, y, 130 * .64, { alpha },
      { aspect: 1 / .64, lift, shadow: false, add: true, effect: true });
  }

  const skillActTime = source => Math.min(.03, (source.prepTime || 0) * .4);
  const showingSkillAct = (source, h = source.hero ?? G.hero) => h.heroSkill?.source === source && h.cast?.pending
    && cleanTime - source.sceneStart < skillActTime(source);

  function drawSkillPreparation(h = G.hero) {
    const skill = h.heroSkill, source = skill?.source;
    if (!source?.prepTime || h.dead || !h.cast?.pending) return;
    const age = cleanTime - source.sceneStart;
    if (age >= source.prepTime) return;
    const { id, n } = source, sk = skillOf(h.country, n), k = sk.mod.k;
    const progress = clamp((age + .01) / source.prepTime, 0, 1);
    let { tx: x, ty: y } = skill;
    if (id === 'czechia-1' || ['blast', 'grow', 'widen', 'roar', 'gust'].includes(k)) {
      ({ x, y } = h);
    } else if (sk.type === 'zone') {
      [x, y] = zoneCenter(x, y);
    } else if (source.motionLead) {
      ({ x, y } = areaMotionPose(source));
    }
    const radius = aimR(sk, id) * (reduceMotion ? 1 : .45 + .55 * progress);
    const color = PREP_ELEMENT_COLOR[SKILL_AURAS[h.country.key][n - 1]];
    motionRing({ source, x, y }, radius, .25 + .55 * progress, 0, Math.PI * 2, 2, color);
    if (!hasRideArt(id) && showingSkillAct(source)) {
      const count = SKILL_COMPONENTS.act;
      const frame = Math.min(count - 1, Math.floor(age / skillActTime(source) * count));
      skillSheet(skillExtra(id, 'act'), null, count, frame, h.x, h.y, 96, 1,
        { flip: Math.cos(skill.a) < 0, add: ADDITIVE_ACT.has(id), base: true, scene: true, renderOrder: SCENE_ORDER.body });
    }
  }

  function drawMotionHero(h) {
    const skill = h.heroSkill, source = skill?.source;
    const id = source?.id;
    if (h.dead || !source) return;
    const prepOnly = SKILL_PREP_BODY.has(id);
    if (prepOnly ? !h.cast?.pending || cleanTime - source.sceneStart >= source.prepTime
      : !SKILL_MOTION_BODY.has(id)) return;
    if (!hasSkillBody(id)) return;
    const age = cleanTime - source.sceneStart - skillActTime(source);
    const life = BODY.FRAME * BODY.CELLS;
    if (age <= 0 || age >= life) return;
    const reach = Math.min(SCENE_SKILL.bodyLead, Math.hypot(skill.tx - skill.x, skill.ty - skill.y));
    const x = skill.x + Math.cos(skill.a) * reach, y = skill.y + Math.sin(skill.a) * reach;
    const alpha = Math.min(age / BODY.FADE_IN, (life - age) / BODY.FADE_OUT, 1);
    const size = SCENE_SKILL.body * (reduceMotion ? 1 : .6 + .4 * clamp(age / .15, 0, 1));
    drawSceneBody(id, x, y, 0, skill.a, Math.floor(age / BODY.FRAME), size, alpha, false, h);
  }

  function drawSkillMotionPrep(h = G.hero) {
    const source = h.heroSkill?.source;
    const stageApproach = source?.id === 'chile-1' || source?.id === 'mexico-2';
    const flight = stageApproach && hasStageFx(source.id)
      ? G.fx.find(e => e.type === 'flight' && e.source === source) : null;
    if (source?.motionLead && (h.cast?.pending || flight) && !source.motionStarted) {
      const e = areaMotionPose(source);
      const elapsed = cleanTime - source.sceneStart;
      const until = flight ? flight.life - flight.t : source.motionLead - elapsed;
      if (['rise', 'wave', 'charge'].includes(SKILL_MOTION[source.id])) {
        drawTimedMotion(e, Math.max(.0001, until));
      } else drawMotionPrep(e, elapsed / source.motionLead);
    }
    const barrage = h.barrage;
    if (barrage?.mod.k === 'arcs8' || source?.id === 'hungary-1' && h.cast?.pending) {
      const castSource = barrage?.source ?? source;
      const { ang, mod } = castSource.motionCast;
      const interval = (mod.time || SKB.BARRAGE_TIME) / mod.n;
      const elapsed = barrage?.t ?? (cleanTime - castSource.sceneStart - FEEL_T.AIM_PREP);
      for (let i = barrage?.n ?? 0; i < mod.n; i++) {
        drawTimedMotion({ source: castSource, x: h.x, y: h.y, r: RANGE.arcs8,
          angle: ang + i * Math.PI / 4 }, Math.max(.0001, i * interval - elapsed));
      }
    }
    if (source?.motionCast && !SKILL_BATTERIES.has(source.id) && SKILL_MOTION[source.id] === 'volley' && (h.cast?.pending || h.barrage)) {
      const { ang, sk } = source.motionCast;
      drawMotionPrep({ source, x: h.x, y: h.y, angle: ang, r: aimR(sk) },
        h.barrage ? 1 : clamp((cleanTime - source.sceneStart) / FEEL_T.AIM_PREP, 0, 1));
    }
  }

  function drawSkillMotions() {
    for (const f of G.fighters) drawSkillMotionPrep(f);
    for (const z of G.zones) {
      if (!z.source?.motionCast) continue;
      const radius = z.k === 'rings' ? RANGE.zonePulse : z.r;
      if (z.source.id === 'chile-2' && hasStageFx('chile-2')) {
        const size = 230 * skillSizeRatio('chile-2');
        if (z.t >= 0) {
          const forming = z.t < .48;
          drawStageFx('chile-2', forming ? 'fx1' : 'fx2', z.x, z.y, size,
            forming ? z.t : z.t - .48, forming ? .08 : .07);
        }
        continue;
      }
      if (z.source.id === 'usa-2') {
        drawUsaBell(z);
        continue;
      }
      for (const ring of z.rings) {
        const r = (z.t - ring.t0) / .6 * RANGE.zonePulse;
        if (r <= RANGE.zonePulse + RANGE.ringTravelExtra) {
          motionRing(z, r, 1 - .65 * r / (RANGE.zonePulse + RANGE.ringTravelExtra));
        }
      }
      const kind = SKILL_MOTION[z.source.id];
      const time = z.k === 'gather' ? z.life - z.t : z.k === 'trap' ? .2 - z.t
        : kind === 'vortex' ? z.nextTick - z.t : -z.t;
      const lead = z.k === 'gather' ? z.life : (z.fly || .35) + FEEL_T.THROW_REL;
      const e = { source: z.source, x: z.x, y: z.y, r: radius, angle: z.bodyAngle };
      if (kind === 'vortex' && z.source.id !== 'italy-1' && hasMotionSheet(z.source.id)) {
        const life = z.life || SKB.ZONE_TIME;
        if (zoneForming(z) > 0 && z.t < life) {
          const id = z.source.id, flat = id !== 'chile-2';
          const angle = reduceMotion ? 0 : z.t * (id === 'finland-2' ? -.9 : -2.5);
          const progress = zoneForming(z);
          const size = radius * 2 * (reduceMotion ? 1 : .25 + .75 * progress);
          motionSheet(id, z.t / life, z.x, z.y, size, progress * clamp((life - z.t) / .15, 0, 1),
            { flat, height: flat ? size * .42 : size, angle, add: id === 'chile-2' });
        }
      } else if (z.k === 'trap') {
        const target = targetsOf(z.source.hero ?? G.hero).some(a => !a.dead && !a.entering && onSkillFloor(a)
          && Math.abs(a.x - z.x) / RANGE.zone + Math.abs(a.y - z.y) / (RANGE.zone * RANGE.zoneEdgeRatio) < 1);
        motionRise({ ...e, t: -Math.max(.0001, time), prep: clamp((.46 - time) / .35, 0, 1), waiting: !target });
      } else if (!z.boom && time > 0) {
        if (kind === 'charge' || kind === 'rise') drawTimedMotion(e, time);
        else drawMotionPrep(e, clamp(1 - time / lead, 0, .98));
      }
    }
    for (const e of G.fx) {
      if (e.type === 'batteryImpact' && MOTION_ART[e.source?.id]) {   // 그림 정보 없는 스킬(한국 2 화포 등)은 공통 착탄 그림 건너뜀 — 그리다 멈추지 않게   // source 없는 효과(드물게 AI 화포)는 건너뛰어요 — 그리다 멈추지 않게
        const alpha = 1 - e.t / e.life;
        if (e.sweep && hasMotionSheet(e.source.id)) {
          const d = e.r * .5;
          motionSheet(e.source.id, e.t / e.life, e.x + Math.cos(e.angle) * d, e.y + Math.sin(e.angle) * d,
            e.r * 2, alpha, { angle: e.angle, flat: true, add: true });
        } else if (e.sweep) {
          motionRing(e, e.r, alpha, e.angle - Math.PI / 3, Math.PI * 2 / 3);
        }
        motionGround(e, e.x, e.y, e.r * 2, alpha, e.angle);
        motionFlash(e, e.x, e.y, e.t, e.r * 2);
      }
      if (e.type === 'chileWindEnd') drawStageFx('chile-2', 'fx3', e.x, e.y,
        230 * skillSizeRatio('chile-2'), e.t, .1, .3);
      if (e.type === 'motion') MOTION_DRAW[SKILL_MOTION[e.source.id]](e);
      if (e.type === 'flight' && e.id === 'lithuania-2') {
        drawMotionPrep({ source: e.source, x: e.x1, y: e.y1, r: RANGE.javelin3,
          angle: e.source.motionCast.ang }, clamp(e.t / e.life, 0, 1));
      }
    }
    const chargeRows = new Map();
    const previews = G.shots.slice();
    for (const h of G.fighters) {
      const source = h.heroSkill?.source, barrage = h.barrage;
      if (source?.id === 'usa-1' && (h.cast?.pending || barrage?.source === source) && (source.chargeHits ?? 0) < 3) {
        const interval = SKB.BARRAGE_TIME / SKB.BARRAGE_N;
        const elapsed = barrage?.t ?? (cleanTime - source.sceneStart - FEEL_T.AIM_PREP);
        const start = barrage?.n ?? 0;
        for (let i = start; i < Math.min(start + 3, SKB.BARRAGE_N); i++) {
          const a = source.motionCast.ang + ((i % 3) - 1) * .06;
          const dx = Math.cos(a), dy = Math.sin(a), speed = TEMP.SHOT_SPEED * 1.25;
          previews.push({ source, x: h.x + dx * 16, y: h.y + dy * 16, vx: dx * speed, vy: dy * speed,
            life: 1.4, windup: Math.max(0, i * interval - elapsed) });
        }
      }
    }
    for (const s of previews) {
      const angle = Math.atan2(s.vy, s.vx);
      if (s.runnerX != null) {
        drawLumberjack(s);
        continue;
      }
      if (s.source?.id === 'australia-1') {
        const alpha = clamp(Math.min(s.age / .08, s.life / .10), 0, 1);
        motionBody({ source: s.source, t: s.age, angle }, s.x, s.y, 0, 60, alpha);
        continue;
      }
      const kind = SKILL_MOTION[s.source?.id];
      if (kind !== 'charge' && kind !== 'slam') continue;
      const chargeRow = chargeRows.get(s.source) ?? s.source.chargeHits ?? 0;
      if (kind === 'charge' && chargeRow >= 3) continue;
      if (s.lob != null) {
        drawMotionPrep({ source: s.source, x: s.landX, y: s.landY, r: s.lobR, angle }, s.age / (s.age + s.life));
        continue;
      }
      // 충돌의 예고만 그려요. 실제 착지는 기존 충돌 검사 결과를 사용해요.
      const dx = Math.cos(angle), dy = Math.sin(angle), speed = Math.hypot(s.vx, s.vy);
      let target = null, distance = Math.min(s.life, kind === 'charge' ? 1.4 : .35) * speed;
      for (const a of targetsOf(s.source.hero ?? G.hero)) {
        if (a.dead || s.chain?.has(a) || s.hits?.has(a) || !onSkillFloor(a)) continue;
        const x = a.x - s.x, y = a.y - s.y;
        const along = x * dx + y * dy, cross = x * dy - y * dx, reach = a.r + shotRadius(s);
        if (along < 0 || Math.abs(cross) >= reach) continue;
        const contact = Math.max(0, along - Math.sqrt(reach ** 2 - cross ** 2));
        if (contact < distance) { target = a; distance = contact; }
      }
      if (!target) continue;
      const e = { source: s.source, x: target.x, y: target.y, r: shotRadius(s), angle };
      if (kind === 'charge') {
        motionCharge({ ...e, t: -(distance / speed + (s.windup ?? 0)), row: chargeRow, contacts: [target] });
        chargeRows.set(s.source, chargeRow + 1);
      } else drawMotionPrep(e, clamp(1 - distance / (speed * .35), 0, .99));
    }
  }

  function drawSkillBodies() {
    for (const body of G.skillBodies) {
      const h = body.hero ?? G.hero, ridden = ridingSkillBody(h);
      const { id, angle } = body;
      if (hasEagleRide(id) || hasRideArt(id)) continue;
      if (SKILL_MOTION[id] && body !== ridden) continue;
      const age = cleanTime - body.start;
      const alpha = Math.min(clamp(age / BODY.FADE_IN, 0, 1),
        clamp((body.end - cleanTime) / BODY.FADE_OUT, 0, 1));
      const frame = Math.floor(age / BODY.FRAME) % BODY.CELLS;
      const mounted = body === ridden;
      const size = id === 'netherlands-1' ? 150 : body.rideable ? SCENE_SKILL.rideBody : SCENE_SKILL.body;
      const x = mounted ? h.x : body.x, y = mounted ? h.y : body.y;
      const source = h.heroSkill?.source;
      if (!mounted && source?.body === body && source.sceneFlight && !BODY_AT_HERO.has(id)) continue;
      if (!mounted && !BODY_AT_HERO.has(id) && (sceneFlightDrawn.has(id) || sceneFlightPrev.has(id))) continue;   // 날아가는 주인공이 이미 그려졌으면 장수 곁 주인공은 숨김 (한 명만)
      const dash = mounted && id === 'finland-1' ? h.dash : null;
      if (dash && dash.source.body === body && !reduceMotion) {
        const contact = dash.t - (dash.ramAt ?? dash.dur - .055);
        const ram = contact >= 0 ? clamp(1 - contact / .12, 0, 1) : 0;
        const bob = ram ? -4 * ram : Math.abs(Math.sin(dash.t * 31)) * 6;
        drawSceneBody(id, x + Math.cos(angle) * ram * 12, y + Math.sin(angle) * ram * 7,
          bob, angle, ram ? 4 : Math.floor(dash.t * 15) % 4, size, alpha, mounted, h);
      } else drawSceneBody(id, x, y, 0, angle, frame, size, alpha, mounted, h);
    }
  }

  const sceneBodyBounds = [];
  let sceneFlightDrawn = new Set(), sceneFlightPrev = new Set();
  function addSceneBodyBounds(x, y, lift, size, down = 0) {
    const p = R3D.proj(x, y, lift), scale = p.s * fieldBox.s, half = size * scale / 2 + 6;
    const cx = fieldBox.x + p.x * fieldBox.s, feet = fieldBox.y + p.y * fieldBox.s + down * scale;
    sceneBodyBounds.push({ left: cx - half, right: cx + half, top: feet - size * scale - 16, bottom: feet + 14 });   // 말풍선 여백 넓힘 (디자인 2026-11-29 헝가리2 맷돌)
  }

  function drawSceneBody(id, x, y, lift, angle, frame, size, alpha, mounted = false, h = G.hero) {
    const source = h.heroSkill?.source;
    if (alpha <= 0 || (source?.id === id && showingSkillAct(source))) return;
    addSceneBodyBounds(x, y, lift, size);
    const order = mounted ? SCENE_ORDER.mount : SCENE_ORDER.body;
    skillSheet(skillExtra(id, 'body'), null, BODY.CELLS, frame, x, y, size, alpha,
      { flip: Math.cos(angle) < 0, lift, add: false, base: true, scene: true, renderOrder: order });
  }

  function drawHeroProp(h, at) {
    if (!h.heroSkill || h.dead || skillOf(h.country, h.heroSkill.n).type === 'dash' || h.skillBattery && !h.skillBattery.korea) return;
    const id = h.country.key + '-' + h.heroSkill.n;
    if (SKILL_MOTION[id]) return;
    if (hasSkillBody(id) || UI.img[skillExtra(id, 'act')]?.naturalWidth) return;
    const [size, mode, count = 1] = SKILL_PROP[id];
    const c = h.cast, age = G.combatT - h.heroSkill.start;
    const attached = h.poseFollow || (mode === 'front' && h.barrage);
    const held = (id === 'france-1' || id === 'germany-1') &&
      c?.k === 'area' && c.t < FEEL_T.AREA_PREP + FEEL_T.AREA_HIT;
    const prepared = ['handShot', 'battery'].includes(mode) && (h.barrage || c?.k === 'aim');
    if (!attached && !prepared && !held && !(mode === 'orbit' && age < .18)) return;
    if (['seed', 'clone'].includes(mode) || (mode === 'orbit' && !FLY_WEAPON_PROPS)) return;
    const a = h.poseFollow?.ang ?? h.heroSkill.a;
    const front = mode.startsWith('behind') ? -15 : mode === 'feet' || mode === 'head' || mode === 'orbit' || mode === 'sides' ? 0 : 17;
    const z = mode === 'head' || mode === 'orbit' ? 55 : mode === 'feet' || mode === 'battery' ? 0 : mode === 'behindRise' ? 18 * clamp(age / .16, 0, 1) : 20;
    for (let i = 0; i < (mode === 'orbit' ? 1 : count); i++) {
      const side = (i - (count - 1) / 2) * (mode === 'battery' ? 16 : size);
      const hand = held || mode === 'handShot' ? skillTip(h) : null;
      const x = hand?.x ?? (h.x + Math.cos(a) * front - Math.sin(a) * side);
      const y = h.y + Math.sin(a) * front + Math.cos(a) * side * .6;
      at(x, y, () => drawProp(id, x, y, hand ? Math.max(0, y - hand.y + 6) : z, a));
    }
  }

  function invulnVisible(h) {
    return !h.dead && h.boostT > 0 && (h.boostT > .5 || Math.ceil(h.boostT / .1) % 2 === 1);
  }

  const heroScale = (h = G.hero) => ACTOR_SCALE * (h?.itemMods?.size ?? 1);

  function drawInvulnShield(h, ride) {
    if (!invulnVisible(h)) return;
    const x = ride?.riderX ?? h.x, y = ride?.riderY ?? h.y, ground = ride?.y ?? y;
    const frame = Math.floor((BAL.SKILL_TIME - h.boostT) / .08) % 4;
    skillSheet(INVULN_RING, null, 1, 0, ride?.x ?? x, ground, 90 * heroScale(), 1, { flat: true, add: false });
    skillSheet(INVULN_SHIELD, 'skill/seq/aura-gold', 4, frame, x, y, 116 * heroScale(),
      UI.img[INVULN_SHIELD]?.naturalWidth ? 1 : .40,
      { ground, base: true, orderOffset: .04 });
  }

  function turtlePose(h) {
    const c = h.cast;
    if (h.dead || c?.k !== 'turtle' || c.t < TURTLE.START - .10) return null;
    const age = c.end ? c.t - c.end.t : c.t - TURTLE.START;
    const alpha = c.end ? clamp(1 - age / .18, 0, 1) : clamp(1 + age / .10, 0, 1);
    if (!alpha) return null;
    const angle = c.ang, side = Math.cos(angle) < 0 ? -1 : 1;
    const x = (c.end?.x ?? h.x) + side * 10, y = c.end?.y ?? h.y;
    const center = y - 34 + (reduceMotion ? 0 : Math.sin(c.t * 28) * 1.5);
    return {
      x, y, center, side, angle, alpha, t: c.t, riding: !c.end,
      riderX: x - side * 14, riderY: center - 4,
    };
  }

  function drawTurtleArt(p, front = false) {
    const { x, y, center, side, angle, alpha, t } = p;
    const glow = Math.floor(t / .07) % 4;
    if (!front) koreaShadow(x, y + 2, 0, 48 * alpha, .35);
    koreaCell('aura-water', front ? (glow + 2) % 4 : glow, x - side * 4, center, 150, alpha * (front ? .55 : 1),
      { ground: y, facing: true, angle, orderOffset: front ? .02 : -.02, layer: front ? 'auraFront' : 'auraBack' });
    if (!front) koreaCell('korea-1-act', Math.floor(t / .08) % 4, x, center, 118, alpha,
      { ground: y, facing: true, angle, add: false, orderOffset: -.01, layer: 'body' });
  }

  const COMMON_SKILL_ART = ['slash', 'impact', 'line', 'ring', 'smoke'];
  const SMOKE_IMPACT_SKILLS = new Set(['netherlands-1', 'germany-2', 'slovakia-1', 'israel-1', 'lithuania-2']);
  function commonSkillFx(kind, x, y, size, angle, n = (activeSkill?.hero ?? G.hero).heroSkill?.n || 1, ground) {
    const key = (activeSkill?.hero ?? G.hero).country.key, id = key + '-' + n;
    if (SKILL_MOTION[activeSkill?.id]) return true;
    if (kind === 'impact' && activeSkill?.id === id && UI.img[skillExtra(id, 'hit')]?.naturalWidth) return true;
    if (kind === 'impact' && SMOKE_IMPACT_SKILLS.has(id)) {
      commonSkillFx('smoke', x, y, SKILL_PROP[id][0] * 2, angle, n);
    }
    const name = 'skill/seq/common-' + kind, im = UI.img[name];
    if (!im?.naturalHeight || im.naturalWidth !== 6 * im.naturalHeight) return false;   // 6칸 정사각이면 크기 상관없음
    const smoke = kind === 'smoke';
    const color = smoke ? null : SKILL_COL[key]?.[n - 1]?.[1] || (id === 'korea-2' ? '#FF8A2E' : SKW);
    const life = smoke ? .85 + 1.5 : 6 * SKILL_FRAME;
    sfx('common', x, y, life, { name, size, angle, color, smoke, ground, flat: kind === 'ring', cleanId: id });
    return true;
  }

  function drawCommonSkillFx(e) {
    const tick = skillFrame('area', e.t);
    const remaining = e.life - e.t, cleanup = e.clean ? cleanFade(e.clean) : 1;
    if (remaining <= 0) return;
    if (e.smoke) {
      if (remaining <= SKILL_FRAME) {
        drawSkillCell(e.name, 6, 5, e.x, e.y, e.angle, e.size * 1.3, .6 * remaining / SKILL_FRAME * cleanup,
          { add: false, flat: true, height: e.size * 1.3 });
      } else {
        const frame = tick < 5 ? tick : 2 + (tick - 5) % 3;
        const fade = clamp(remaining / .25, 0, 1);
        drawSkillCell(e.name, 6, frame, e.x, e.y - 10, 0, e.size * skillPop(e.t) * (1.3 - .3 * fade),
          fade * cleanup, { ground: e.y, add: false, layer: 'after' });
      }
      return;
    }
    if (tick >= 6) return;
    const fade = clamp(remaining / .15, 0, 1);
    const size = e.size * skillPop(e.t) * (1.3 - .3 * fade) * skillSize(e.owner.country.key);
    const turn = e.flat && !reduceMotion ? e.t * Math.PI / 4 : 0;
    drawSkillCell(e.name, 6, tick, e.x, e.flat || e.ground != null ? e.y : e.y - 10, e.angle + turn, size,
      fade * cleanup, { ground: e.ground ?? e.y, color: e.color, flat: e.flat,
        layer: e.name === 'skill/seq/common-impact' ? 'hit' : 'act' });
  }

  function drawRepresentative(e, h = e.owner ?? G.hero) {
    if (h.country.key !== 'korea') return;
    const seq = skillSequence(e.img);
    const t = e.t - ((seq ? e.seqDelay ?? e.delay : e.delay) || 0);
    const z = e.z, mode = e.mode;
    const impact = e.playback === 'barrage' && e.landed;
    if (!seq && !z && !e.flat && !e.floor && !impact && hasSkillBody(e.img.split('/').pop())) return;
    const zoneAge = z ? z.t - (z.artAt || 0) : 0;
    if (t < 0 || e.t >= e.life || zoneAge < 0 || !UI.img[seq?.[0] || e.img]?.naturalWidth) return;
    const dash = e.seqDash || e.dash;
    if (dash && (dash.wait > 0 || h.dash !== dash)) return;
    const age = z ? zoneAge : dash ? dash.t : t;
    const frameStart = e.frame || 0;
    const count = seq?.[1] || 1;
    const looping = !!z || !!dash || mode === 'orbit';
    const playTime = seq ? (count - frameStart) * SKILL_FRAME : e.life - (e.t - t);
    if (!looping && age >= playTime) return;
    const remaining = looping ? e.life - e.t : playTime - age;
    const fade = clamp(remaining / .15, 0, 1);
    const burst = !looping || !!z;
    const expansion = burst ? 1.3 - .3 * fade : 1;
    const pulse = z && !reduceMotion ? 1 + .16 * Math.sin(Math.max(0, age - .15) * 2 * Math.PI / .8) : 1;
    const scale = skillPop(age) * expansion * pulse * skillSize(e.img.split('/').pop());
    const attached = (seq && e.seqDash) || mode === 'orbit' || mode === 'front' || mode === 'trail';
    const beam = mode === 'beam';
    const flat = !!z || e.flat || e.floor;
    let turn = 0;
    if (!reduceMotion) {
      if (z || e.flat) turn = age * Math.PI * .3;
      else if (mode === 'orbit') turn = age * Math.PI / 2;
    }
    const facing = beam || attached || e.rot ? e.ang : 0;
    const x = attached ? h.x : beam && !e.landed ? e.x + Math.cos(facing) * e.len / 2 : e.x;
    const ground = attached ? h.y : beam && !e.landed ? e.y + Math.sin(facing) * e.len / 2 : e.y;
    const base = !flat && !attached && (!beam || e.base);
    const y = flat || base ? ground : attached ? ground - 24 : ground - 20;
    const size = (z ? z.r * 2 : e.S || e.len || e.H || 150) * scale;
    let frame = 0;
    if (seq) {
      if (z) {
        const ending = (e.zoneGone || z.artEnd != null) && remaining <= SKILL_FRAME;
        frame = ending ? count - 1 : skillFrame('zone', age);
      } else if (dash) frame = skillFrame('dash', age);
      else if (mode === 'orbit') frame = skillFrame('area', age) % count;
      else frame = frameStart + skillFrame('area', age);
      if (frame >= count) return;
    }
    const turtle = e.img === 'skill/u/korea-1' && !flat;
    drawSkillCell(...(seq || [e.img, 1]), frame, x, y, turtle ? e.ang : facing + turn, size, fade * (z ? .7 : 1) * (e.clean ? cleanFade(e.clean) : 1),
      { ground, height: beam ? e.H * scale : size, add: !e.black, flat, base, facing: turtle,
        layer: impact ? 'hit' : 'act', coatHit: impact ? e : undefined });
  }

  function runeRing(x, y, radius, alpha) {
    const name = 'skill/seq/common-ring';
    // The persistent frame has a 224×108 ring within its 256×256 cell.
    const tex = R3D.cellTex(name, null, SKILL_COMPONENTS.ground, 3);
    if (!tex) return false;
    R3D.decal(tex, x, y, radius * 2 * 256 / 224, radius * 2 * 256 / 108,
      { alpha, order: 94, effect: true });
    return true;
  }

  function drawSkills(at, h = G.hero) {
    if (!h) return;
    ctx.save();
    clipSkillFloor();
    if (aim?.drag && !aim.cancel && !runeRing(h.x, h.y, AIM_RANGE, .28)) {
      ctx.strokeStyle = 'rgba(255,255,255,.3)';
      ctx.lineWidth = 1;
      drawAimOutline(h, () => AIM_RANGE);
    }
    drawAim(at, h);
    for (const f of G.fighters) {
      drawBatteryRange(f);
      drawSkillPreparation(f);
    }
    ctx.restore();
    if (moveTo) {   // 톡 이동 목적지 (디자인 47d5870): 톡한 순간 은색 실선 고리 지름 32 → 12, 0.4초 · 가운데 흰 점 · 걷는 동안 흰 점(0.6)만 · 움직임 줄이기면 지름 20 고리 0.3초 깜빡
      const mt = moveTo, age = G.t - mt.t0, T = reduceMotion ? .3 : .4;
      at(mt.x, mt.y, () => {
        ctx.save(); const k = Math.min(1, age / T);
        if (age < T) { const rad = reduceMotion ? 10 : 16 - 10 * k; ctx.globalAlpha = reduceMotion ? (Math.floor(age * 13) % 2 ? .2 : .9) : .9 * (1 - k); ctx.strokeStyle = '#C9CED6'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(mt.x, mt.y, rad, rad * .6, 0, 0, Math.PI * 2); ctx.stroke(); }
        ctx.globalAlpha = age < T ? 1 : .6; ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(mt.x, mt.y, 2, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      });
    }
    ctx.save();
    R3D.clipArena(ctx);
    for (const mk of G.marks) at(mk.x, mk.y, () => drawProp('austria-1', mk.x, mk.y, 0, mk.a, Math.min(.55, (mk.life - mk.t) / .3), false));
    for (const e of G.ents) withCleanLayer(e.cleanId ?? e.source?.id, 'act', () => e.draw?.(at));
    for (const z of G.zones) {
      drawZoneCast(z);
      withCleanLayer(z.source?.id, 'act', () => drawZoneFlight(z));
    }
    for (const h of G.fighters) {
      drawHeroProp(h, at);
      const source = h.heroSkill?.source;
      if (source?.sceneFlight && !SKILL_MOTION[source.id] && h.cast?.pending &&
          !G.fx.some(e => e.type === 'flight' && e.source === source)) {
        drawAreaBodyFlight(h.heroSkill, cleanTime - source.sceneStart);
      }
    }
    drawSkillBodies();
    for (const f of G.fighters) drawMotionHero(f);
    drawSkillMotions();
    drawStagedFx();
    ctx.restore();
  }

  let landGreen = null;   // 사격 외계인용 초록 (hue-rotate −150°, 한 번만 만들어요)
  function drawJumpLand(e, k) {
    let name = 'alien/fx-land';
    if (e.green) { const im = UI.img[name]; if (im && im.naturalWidth && !landGreen) { landGreen = UI.hueRotate(im, -150); UI.img['alien/fx-land-green'] = landGreen; } name = 'alien/fx-land-green'; }
    if (FX.cell(name, 6, k * 6, e.x, e.y, 0, e.r * 2.4, .9)) return;
    ctx.save(); ctx.globalAlpha = (1 - k) * .8; ctx.strokeStyle = '#E2B6F0'; ctx.lineWidth = 5 * (1 - k) + 1;
    const R = e.r * (.6 + .6 * k); ctx.beginPath(); ctx.ellipse(e.x, e.y, R, R * SKILL_FLOOR_RATIO, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
  }
  function drawSkillFx(e) {
    if (e.type === 'eagleLanding') return drawStageFx(EAGLE_RIDE.id, 'fx', e.x, e.y, e.size, e.t, .1, .3);
    if (e.type === 'art') return drawRepresentative(e);
    if (e.type === 'common') {
      if (e.owner.country.key === 'korea' || e.name === 'skill/seq/common-ring') drawCommonSkillFx(e);
      return;
    }
  }

  function drawBasicFx(e, k) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    const done = () => ctx.restore();
    if (e.type === 'bayonet') {   // 총검 끝 흰 짧은 찌르기 섬광 14px
      ctx.globalAlpha = 1 - k; ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 3 * (1 - k) + 1; ctx.beginPath(); ctx.moveTo(e.x - Math.cos(e.a) * 4, e.y - Math.sin(e.a) * 4); ctx.lineTo(e.x + Math.cos(e.a) * 10, e.y + Math.sin(e.a) * 10); ctx.stroke(); return done();
    }
    if (e.type === 'boostSlash') { ctx.globalAlpha = e.al * (1 - k); ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(e.x, e.y - 24, 44, 44 * .7, 0, e.a - 1.1, e.a + 1.1); ctx.stroke(); return done(); }   // 무적 중 치기 잔상
    if (e.type === 'casing') {   // 핀란드 탄피: 금색 3×1.6, 옆으로 튀어 0.4초에 바닥으로
      ctx.globalCompositeOperation = 'source-over'; const t = e.t, x = e.x + e.side * 40 * t, y = e.y - 30 * t + 220 * t * t; ctx.translate(x, Math.min(y, e.y + e.h0)); ctx.rotate(t * 25); ctx.fillStyle = '#D9AE4F'; ctx.fillRect(-1.5, -.8, 3, 1.6); return done();
    }
    ctx.restore();
  }

  const LINK_PATH = { rings: 'orb', cross: 'boomer3', ring6: 'sword', gather: 'leaves', slow: 'snow', corners: 'lines4', half: 'ground', speedZone: 'seed' };
  const AREA_LINK = { gust: 'ground', lift: 'ground', roar: 'shout' };   // 기존 비행 중 피해 판정 폭과 시작점
  const LINK_WIDTH = { orb: 24, ground: 40, shout: 48, trap: 20, sword: 20, boomer3: 20, leaves: 30, lines4: 14, vortex: 36, snow: 16, seed: 16 };
  const LINK_CORNERS = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
  const linkLine = (x0, y0, x1, y1) => q => [x0 + (x1 - x0) * q, y0 + (y1 - y0) * q];
  function sweepLink(owner, style, path, t0, t1, life, dmg) {
    const q0 = clamp(t0 / life, 0, 1), q1 = clamp(t1 / life, 0, 1);
    if (q0 >= q1) return;
    const [x0, y0] = path(q0), [x1, y1] = path(q1);
    const width = LINK_WIDTH[style] * skillSizeRatio(owner.source?.id ?? owner.id) / 2, length = Math.hypot(x1 - x0, y1 - y0) || 1;
    const hits = owner.linkHits ||= new Map();
    for (const a of targetsOf(owner.source?.hero ?? owner.owner ?? G.hero)) {
      if (a.dead || fighterProtected(a) || a.entering || !onSkillFloor(a) || hits.has(a) || distSeg(a.x, a.y, x0, y0, x1, y1) >= width + a.r * .5) continue;
      const dx = (x1 - x0) / length, dy = (y1 - y0) / length;
      const q = clamp((a.x - x0) * dx + (a.y - y0) * dy, 0, length);
      hits.set(a, { dmg, dx, dy, hitX: x0 + q * dx, hitY: y0 + q * dy });
    }
  }
  function applyLinkHits(owner) {
    if (!owner.linkHits) return;
    for (const [a, { dmg, dx, dy, hitX, hitY }] of owner.linkHits) {
      if (!a.dead && !a.entering) damage(a, dmg, dx, dy, false, { finisher: false, link: true, skill: true, hitX, hitY, afterX: owner.x, afterY: owner.y, afterZone: owner });
    }
    owner.linkHits.clear();
  }
  function updateZoneLink(z, dt) {
    if (z.k !== 'vortex' && (!z.launch || z.launch === 'sky')) return;
    if ((z.launch && z.rx == null) || z.t - dt >= 0) return;
    const fly = z.fly || .35, t = z.t + fly;
    if (t <= 0) return;
    const style = z.k === 'vortex' || z.launch === 'trap' ? z.k : LINK_PATH[z.launch] || 'orb';
    const shadow = style === 'trap' || style === 'snow' || style === 'seed';
    const x = shadow || style === 'vortex' ? z.x0 : z.rx;
    const dmg = z.base * LINK_DMG, R = SKB.ZONE_D / 2, floor = linkLine(x, z.gy, z.x, z.y);
    if (style === 'lines4') {
      for (const [sx, sy] of LINK_CORNERS) sweepLink(z, style, linkLine(x, z.gy, z.x + sx * R, z.y + sy * R * .7 * SKILL_FLOOR_RATIO), t - dt, t, fly, dmg);
    } else if (style === 'boomer3') {
      const art = boomerSweepArtPath(z.rx, z.ry, z.x, z.y);
      for (const i of [-1, 0, 1]) sweepLink(z, style, q => boomerLinkPoint(floor, art, q, i), t - dt, t, fly, dmg);
    } else sweepLink(z, style, floor, t - dt, t, fly, dmg);
  }
  function boomerSweepArtPath(x0, y0, x1, y1) {
    const gy = y1 - 14;
    const arc = Math.hypot(x1 - x0, y1 - y0) * .12;
    return q => [x0 + (x1 - x0) * q, y0 + (gy - y0) * q - Math.sin(Math.PI * q) * arc];
  }
  function boomerLinkPoint(path, art, q, i) {
    const [x, y] = path(q), [ax, ay] = art(q), [px, py] = art(Math.max(0, q - .06));
    const a = Math.atan2(ay - py, ax - px || .001), off = Math.sin(Math.PI * q) * 30 * i;
    return [x - Math.sin(a) * off, y + Math.cos(a) * off];
  }
  function skillFlightPath(origin, ground, x, y, peak) {
    const dx = x - origin.x, dy = y - ground;
    const lift = peak ?? clamp(Math.hypot(dx, dy) * .25, 28, 80);
    const startZ = Math.max(0, ground - origin.y);
    return q => ({
      x: origin.x + dx * q, y: ground + dy * q,
      z: startZ * (1 - q) + 4 * lift * q * (1 - q),
      dx, dy, dz: -startZ + 4 * lift * (1 - 2 * q),
    });
  }

  function drawSkillFlight(id, pos, size, duration, age, weapon, alpha = 1) {
    if (SKILL_MOTION[id]) return;
    const { x, y, z, dx, dy, dz } = pos;
    if (!id.startsWith('korea-')) {
      if (!hasSkillBody(id) || BODY_RIDEABLE.has(id) || BODY_AT_HERO.has(id)) return;
      if (sceneFlightDrawn.has(id)) return;   // 시안처럼 주인공은 한 명만 — 여러 발 투사(이스라엘1·호주1 등)는 첫 발만 주인공으로 (팀장 점검 2026-11-29)
      sceneFlightDrawn.add(id);
      const p = clamp(age / duration, 0, 1);
      const lift = SCENE_SKILL.arc * 4 * p * (1 - p);
      drawSceneBody(id, x, y, lift, Math.atan2(dy, dx), Math.floor(age / BODY.FRAME) % BODY.CELLS,
        SCENE_SKILL.body, alpha);
      return;
    }
    const battery = id === 'korea-2' || id === 'netherlands-1';
    const prop = battery ? CANNONBALL_ART : 'skill/prop/' + id;
    const hasProp = FLY_WEAPON_PROPS && weapon && UI.img[prop]?.naturalWidth > 0;
    const art = 'skill/u/' + id;
    const seq = skillSequence(art);
    const act = skillExtra(id, 'act');
    const hasAct = !SKILL_MOUNTS.has(id) && UI.img[act]?.naturalWidth;
    const [name, count] = hasAct ? [act, SKILL_COMPONENTS.act] : hasProp ? [prop, 1] : seq || [art, 1];
    if (!UI.img[name]?.naturalWidth) return;
    const frame = hasAct ? Math.floor(age / .08) % count : Math.floor(age / .05) % Math.min(3, count);
    const altitude = clamp(z / 80, 0, 1);
    const radius = size * .3 * (1 - .5 * altitude);
    const shadow = alpha * (.35 - .2 * altitude);
    R3D.blob(x, y, radius, shadow, true);
    const p = R3D.proj(x, y, z);
    const next = R3D.proj(x + dx * .01, y + dy * .01, z + dz * .01);
    const vx = (next.x - p.x) * 100, vy = (next.y - p.y) * 100;
    const turn = reduceMotion || battery ? 0 : Math.sin(age * 8) * .24;
    const angle = Math.atan2(vy, vx) + turn;
    const stretch = 1 + .15 * clamp(Math.hypot(vx, vy) / (duration * 900), 0, 1);
    const height = size * skillPop(age) * skillSize(id);
    drawSkillCell(name, count, frame, x, y, hasAct ? Math.atan2(dy, dx) : angle, height * stretch, alpha,
      { ground: y, lift: z, height, facing: !!hasAct, add: hasAct ? ADDITIVE_ACT.has(id) : !hasProp,
        tint: !hasAct && hasProp && battery ? .65 : 1, layer: !hasAct && hasProp ? 'body' : 'act' });
  }

  function drawMovingSkill(id, x, y, z, angle, age, life, at) {
    if (SKILL_MOTION[id]) return;
    const alpha = clamp((life - age) / .15, 0, 1);
    const turn = reduceMotion ? 0 : age * Math.PI * 1.2;
    if (FLY_WEAPON_PROPS && id.startsWith('korea-')) {
      at(x, y, () => drawProp(id, x, y, z, angle + turn, alpha, true, true));
      return;
    }
    const pos = { x, y, z, dx: Math.cos(angle), dy: Math.sin(angle), dz: 0 };
    drawSkillFlight(id, pos, SKILL_PROP[id][0] * 1.5, life, age, false, alpha);
  }

  let cloneCanvas = null;
  function drawGhost(e, k) {
    if (e.clone && (e.key === 'sweden' || e.key === 'colombia')) {
      cloneCanvas ||= mkCv(96, 82);
      const g = cloneCanvas.getContext('2d');
      const swedish = e.key === 'sweden';
      g.clearRect(0, 0, 96, 82);
      paintTo(g, () => UI.dirBody(e.key, e.cell, 48, 75, 60, { flip: e.flip }, e.folder));
      g.save();
      g.globalCompositeOperation = 'source-atop';
      g.fillStyle = swedish ? 'rgba(0,106,167,.4)' : 'rgba(252,209,22,.6)';
      g.fillRect(0, 0, 96, 82);
      g.restore();
      ctx.save();
      ctx.globalAlpha = .72;
      ctx.drawImage(cloneCanvas, e.x - 48, e.y - 75);
      ctx.restore();
      drawProp(swedish ? 'sweden-1' : 'colombia-2', e.x + (e.flip ? -12 : 12), e.y, 22, e.flip ? Math.PI : 0, .72, false);
      return;
    }
    UI.dirBody(e.key, e.cell, e.x, e.y, 60, { flip: e.flip, white: true, alpha: NO_AFTER ? .5 : e.lite ? AFTER.GHOST_AL * (1 - k) : (e.clone ? .5 : .22) * (1 - k) + .05 }, e.folder);   // 스웨덴 분신은 진하게 · lite = 시전감 잔상 줄이기
  }
  function damage(a, dmg, nx, ny, heavy, o = {}) {
    if (a.dead || fighterProtected(a) || dmg <= 0) return;
    if (o.skill && !o.prep && activeSkill && G.stageFx) { const sf = G.stageFx.find(e => e.source === activeSkill && e.hit == null); if (sf) sf.hit = cleanTime; }   // 첫 피해 = fx2 시작 (EDD2-20)

    const main = o.main !== false;
    const owner = o.owner ?? activeSkill?.hero ?? G.hero;
    const id = o.skill && owner.country.key !== 'korea' && activeSkill?.id, effect = AFTER_EFFECT[id];
    const affectedPart = effect && (!effect.parts || effect.parts === o.afterPart);
    if (affectedPart && effect.damageMul) dmg *= effect.damageMul;
    // 덴마크 1의 한 번짜리 표식도 가장 큰 피해 증가율만 적용해요.
    const denmark = a.mark > 0 && !o.marking ? a.markX || 2 : 1;
    const vulnerability = Math.max(activeStatus(a, 'weaken')?.power ?? 0, activeStatus(a, 'mark')?.power ?? 0);
    dmg *= Math.max(1 + vulnerability, denmark);
    if (denmark > 1) a.mark = 0;
    if (o.skill && activeSkill) {   // 스킬 한 번 = 상대 한 명에게 총합 30 × 순위 배율 (balance.md 1-4)
      dmg *= DUEL.skillScale[activeSkill.id] ?? 1;
      const caster = activeSkill.hero ?? owner, cap = DUEL.BASE.skill * caster.st.F * (activeSkill.itemAtk ?? 1);
      const dealt = activeSkill.dealt ??= new Map(), used = dealt.get(a) || 0;
      dmg = Math.min(dmg, cap - used);
      if (dmg <= 0) return;
      dealt.set(a, used + dmg);
    }
    if (G.dbgSkillLog && o.skill) G.dbgSkillLog.push([activeSkill?.id ?? owner.country.key, dmg, a.type]);   // 시험용 기록 (스킬 피해 재기)
    a.hp = Math.max(0, a.hp - dmg);
    if (a.type === 'structure') {
      damageStructure(a, nx, ny);
      return;
    }
    if (o.skill && !o.status && SKILL_MOTION[activeSkill?.id]) motionEnemyHit(a);
    if (o.comboStun && a.type === 'hero' && a.hp > 0) {   // 근거리 3타 기절: 다시 맞으면 처음부터 (더하지 않음)
      const slot = (a.statuses ??= Object.create(null)).stun ??= { left: 0, immune: 0, power: 0, elapsed: 0, tick: 0, zonePower: 0 };
      Object.assign(slot, { left: DUEL.comboStun, span: DUEL.comboStun, elapsed: 0, tick: 0, artLeft: STATUS.ART_MIN, immune: 0, id: 'combo', zone: null });
      a.moveDash = null;
    }
    if (a === G.fighters[0] && !o.status) G.hurtFlash = .15;
    const skillFlash = o.turtle || (o.skill && owner.country.key !== 'korea');
    if (!o.status) {
      if (o.skill && dmg > 0) {
        reactToSkillHit(a, nx, ny, o);
        if (settings.flash && !o.turtle && !o.link) {
          sfx('alienImpact', a.x, a.y, .11, { owner, height: (a.type === 'boss' ? 50 : 22) + fighterLift(a),
            angle: Math.atan2(ny, nx), size: o.periodic ? 7 : a.type === 'boss' ? 16 : 10 });
        }
      }
      if (o.basicCannon && dmg > 0) a.basicCannonLiftT = .25;
      a.basicHit = !o.skill && !o.basicCannon;
      // 피격 실루엣 (리뷰 4): 흰 0.025초 → 몸 색 외곽선 0.07초 · 공격축으로 눌렸다 복원 0.1초
      if (id && dmg > 0) {
        const effects = a.skillAfter ??= new Map();
        const dx = effect?.inward && o.afterX != null ? o.afterX - a.x : nx;
        effects.set(id, { start: cleanTime, flip: id === 'italy-1' && dx < 0 });
      }
      a.skillFlash = skillFlash && !o.turtle && dmg > 0;
      a.flashKey = owner.country.key; a.flash = skillFlash ? .05 : .025; a.edgeT = 0.095; a.hitT = 0.1; a.hitAx = Math.abs(nx) >= Math.abs(ny) ? 'x' : 'y';
      // 넉백 (리뷰 2): 처음 0.04초는 쫓아오기를 15%로 눌러 실제로 밀려나요 → 35ms에 약 5px, 이후 3~4px 더
      const kb = a.type === 'boss' ? 60 : heavy ? 200 : o.gun ? 50 : 120;   // 총알은 2px만 밀렸다 돌아와요
      if (!o.skill) {
        a.kb = { x: nx * kb, y: ny * kb }; a.stun = a.type === 'boss' ? 0.02 : 0.04;
      }
      if (!o.link && !heavy) AUDIO.play('hit');
      if (!o.link && !o.skill && !o.basicCannon) {
        // 접촉점 (리뷰 3): 몸 가운데에서 공격이 들어온 쪽으로 6~10px
        const cy = a.y - (a.type === 'boss' ? 50 : 20), off = Math.min(10, a.r * .5 + 2);
        const cx = a.x - nx * off, cyy = cy - ny * off * .6;
        const h0 = a.y - cyy;   // 3D: 바닥에서 높이
        if (main) G.fx.push({ kind: 'core', x: cx, y: cyy, h0, t: 0, life: .1 });   // 흰 코어 0.025초 + 옅은 금 꼬리
        if (o.gun) G.fx.push({ kind: 'gunHit', key: o.gun, x: cx, y: cyy, h0, dir: Math.atan2(ny, nx), t: 0, life: .12 });   // 총알: 하늘색(미국)·금빛(핀란드) 튀김
        else G.fx.push({ kind: 'hit', x: cx, y: cyy, h0, dir: Math.atan2(ny, nx), big: !!heavy, green: a.type === 'shooter', col: fighterColor(a), alpha: main ? 1 : .5, t: 0, life: heavy ? 0.14 : 0.12 });
        // 방향성 파편 (리뷰 8): 몸 색 2~4개, 공격 방향 ±35°
        shardBurst(cx, cyy, Math.atan2(ny, nx), fighterColor(a), main ? 3 : 2, o.finisher ? 1.2 : 1, 0, h0);
      }
    }
    if (dmg > 0 && a.hp > 0 && affectedPart && (!effect.legacy || effect.displayOnly)) {
      const zone = effect.zone ? o.afterZone : null;
      if (!effect.zone || (zone && inStatusZone(a, zone))) {
        const dx = effect.inward && o.afterX != null ? o.afterX - a.x : nx;
        const dy = effect.inward && o.afterY != null ? o.afterY - a.y : ny;
        applyStatus(a, id, dx, dy, zone);
      }
    }
  }
  function damageStructure(s, nx, ny) {
    const color = s.kind === 'pillar' ? '#a1aab0' : '#be8d54';
    s.flash = .04;
    structureParticles(s, color, 4, .2, Math.atan2(ny, nx), .9);
    const fraction = s.hp / s.maxHp;
    const stage = fraction === 0 ? 3 : fraction <= .33 ? 2 : fraction <= .66 ? 1 : 0;
    if (stage !== s.stage) structureParticles(s, '#b4a798', 7, .3, 0, Math.PI);
    s.stage = stage;
    if (!s.hp) {
      s.dead = true;
      s.collapse = .4;
      structureParticles(s, color, 14, .4, 0, Math.PI);
      AUDIO.play('impact');
    } else AUDIO.play('hit');
  }

  function structureParticles(s, color, count, life, direction, spread) {
    for (let i = 0; i < count && G.parts.length < 150; i++) {
      const angle = direction + (fxRand() * 2 - 1) * spread;
      const speed = 60 + fxRand() * 105;
      G.parts.push({ x: s.x, y: s.y, z: 12 + fxRand() * 34, vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed, life, t: 0, s: 2 + fxRand() * 4, color });
    }
  }

  // 공격 방향으로 튀는 파편 (delay초 뒤 시작)
  function shardBurst(x, y, dir, color, n, speedMul = 1, delay = 0, h0 = 20) {
    for (let i = 0; i < n && G.parts.length < 150; i++) {
      const a = dir + (fxRand() - .5) * 1.2, v = (90 + fxRand() * 70) * speedMul;
      G.parts.push({ x, y, h0, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: .08 + fxRand() * .06, t: -delay, color, s: 1.5 + fxRand() });
    }
  }
  function burst(x, y, color, n, sp) {
    for (let i = 0; i < n && G.parts.length < 150; i++) {
      const a = fxRand() * Math.PI * 2, v = sp * (.4 + fxRand() * .8);
      G.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: .25 + fxRand() * .1, t: 0, color, s: 1.5 + fxRand() * 1.2 });
    }
  }
  const fighterColor = f => f.team === 'A' ? '#8FDCCE' : '#FC9C8C';
  const fighterLift = f => (activeStatus(f, 'lift')?.height || 0) +
    (f.skillLiftT > 0 ? Math.sin(Math.PI * f.skillLiftT / SKILL_HIT.time) * SKILL_HIT.height : 0);

  function clampFighter(h) {
    const f = FIELD.floor;
    h.x = clamp(h.x, f.x0 + 12, f.x1 - 12);
    h.y = clamp(h.y, f.y0 + 22, f.y1);
  }

  function updateFighter(dt, frozen = false) {
    const h = G.hero;
    // 장수
    if (h.ctrl === 'local') readLocalCmd(h, frozen);
    const cmd = h.cmd, acts = cmd.acts;
    cmd.acts = [];
    const stunnedNow = h.stun > 0 || activeStatus(h, 'stun');   // 기절 중엔 스킬·대시 못 씀 (GDD 3절)
    for (const a of acts) {
      if (stunnedNow && (a.k === 'skill' || a.k === 'dash')) continue;
      if (a.k === 'skill') {
        const uses = sLeft(a.n);
        useSkill(a.n, a.target);
        if (sLeft(a.n) < uses) h.lastSkill = G.run.activeT;
      }
      else if (a.k === 'invuln') useInvuln();
      else if (a.k === 'dash') startMoveDash(h, a.x, a.y);
    }
    if (frozen) return;
    h.dashCd = Math.max(0, h.dashCd - dt);
    const slow = h.statuses.slow;
    const slowPower = Math.max(activeStatus(h, 'slow')?.power ?? 0, slow?.zonePower ?? 0);
    const stopped = h.stun > 0 || activeStatus(h, 'stun') || activeStatus(h, 'lift');
    const rooted = h.fernRootUntil > G.combatT || h.root > 0 || activeStatus(h, 'root') ||
      activeStatus(h, 'stagger') || activeStatus(h, 'flinch');
    const fear = activeStatus(h, 'fear');
    const sealed = activeStatus(h, 'seal');
    h.moving = !!(cmd.mx || cmd.my);
    if (h.moveDash && !stopped && !rooted) {
      const dash = h.moveDash, step = Math.min(dt, dash.left);
      const clear = moveFighter(h, dash.x * step, dash.y * step);
      h.walkT += step;
      h.moving = true;
      dash.left -= step;
      if (!clear || dash.left <= 1e-9) h.moveDash = null;
    } else if (h.moveDash) h.moveDash = null;
    else if (!stopped && !rooted && fear) {
      const dx = h.x - fear.caster.x, dy = h.y - fear.caster.y;
      displaceStatus(h, dx, dy, fear.power * dt);
    } else if (!stopped && !rooted && h.moving && !h.dash && !h.spinMove && h.cast?.k !== 'turtle' && h.cast?.k !== 'cannon') {
      const spd = h.st.speed * heroSpd() * (1 - slowPower) * (h.skillKnock ? .15 : 1), hx0 = h.x, hy0 = h.y; moveFighter(h, cmd.mx * spd * dt, cmd.my * spd * dt, true); h.walkT += dt;
      const d = Math.hypot(cmd.mx, cmd.my); h.dir = { x: cmd.mx / d, y: cmd.my / d };
      clampFighter(h);
      if (h.ctrl === 'local' && moveTo) { if (Math.hypot(h.x - hx0, h.y - hy0) < spd * dt * .2) { if ((moveTo.stuck += dt) > .15) moveTo = null; } else moveTo.stuck = 0; }   // 벽에 막히면 멈춰요
    }
    clampFighter(h);
    if (localStick(h)) { const l = Math.hypot(rstick.x, rstick.y); h.dir = { x: rstick.x / l, y: rstick.y / l }; }   // 오른쪽 손잡이를 밀면 조준 쪽을 봐요
    if (h.rangedT > 0) h.rangedT -= dt;
    updateThrow(h, dt); updateBow(h, dt); if (h.handEmpty && !h.throwM && (h.rangedCd <= 0 || h.swing)) h.handEmpty = false;   // 쿨타임이 끝나면 무기가 다시 손에
    // 마우스로 하면 몸이 커서 쪽을 봐요 (폰·키보드만 쓰면 가는 방향)
    if (hasCmdAim(h)) {
      const { riderX: x = h.x, riderY: y = h.y } = h.skillBattery?.mount() ?? {};
      const ay = h.ctrl === 'local' && mouse.y !== mouse.gy ? cmd.aimY - 24 : cmd.aimY;
      const dx = cmd.aimX - x, dy = ay - (h.ctrl === 'local' ? y - 24 : y), d = Math.hypot(dx, dy);
      if (d > 6) h.dir = { x: dx / d, y: dy / d };
    }
    h.inv = Math.max(0, h.inv - dt); h.skillT = Math.max(0, h.skillT - dt); h.boostT = Math.max(0, (h.boostT || 0) - dt); h.atkT = Math.max(0, h.atkT - dt); h.hitT = Math.max(0, h.hitT - dt);
    h.meleeCd -= dt; h.rangedCd -= dt;
    if (h.swing) {
      h.swing.t += dt;
      if (!h.swing.hit && h.swing.t >= SWING.wind + SWING.strike * wp(h).hitK) {
        h.swing.hit = true;
        if (!sealed) meleeStrike();
      }
      if (h.swing.t >= SWING.wind + SWING.strike + SWING.follow) h.swing = null;
    }
    const { melee: mel, ranged: rng } = cmd;
    const bat = h.skillBattery?.mount() ? h.skillBattery : null;
    if (bat) bat.syncAim();
    if (!normalAttackLocked() && !stopped && !sealed && !h.moveDash) {
      if (bat) { if ((mel || rng) && h.meleeCd <= 0) { bat.basicShot(h.st.melee * atkMul()); h.meleeCd = BAL.MELEE_CD / atkSpd(); if (h.ctrl === 'local') buf.melee = buf.ranged = 0; } }
      else if (mel && h.meleeCd <= 0) { melee(); if (h.ctrl === 'local') buf.melee = 0; } else if (rng && h.rangedCd <= 0) { ranged(); if (h.ctrl === 'local') buf.ranged = 0; }
    } else h.attackLock = Math.max(0, (h.attackLock || 0) - dt);
    updateFighterSkills(dt);
    useQueuedSkill(h);

  }

  function updateFighterStatus(h, dt) {
    for (const key of ['flash', 'recoil', 'stun', 'skillLiftT', 'basicCannonLiftT', ...LEGACY_STATUS_TIMERS]) {
      if (h[key] > 0) h[key] = Math.max(0, h[key] - dt);
    }
    updateSkillKnock(h, dt);
    if (h.kb) {
      moveFighter(h, h.kb.x * dt, h.kb.y * dt);
      const drag = Math.exp(-STATUS.KNOCK_DRAG * dt);
      h.kb.x *= drag;
      h.kb.y *= drag;
    }
    updateStatus(h, dt);
    for (const z of G.zones) {
      if (z.slow && z.source?.hero.team !== h.team && inStatusZone(h, z)) {
        withSkill(z.source, () => applyStatus(h, 'finland-2'));
      }
    }
  }

  function updateShots(dt) {
    const f = FIELD.floor;
    // 우리 탄
    if (G.shots.length > 120) G.shots.splice(0, G.shots.length - 120);
    for (const s of G.shots) {
      const owner = s.owner ?? s.source?.hero ?? G.hero;
      withFighter(owner, () => withSkill(s.source, () => {
        if (s.source) s.source.last = s.last;
        if (s.skill && !s.launched) { s.launched = true; return; }   // 놓는 프레임에는 손 위치에서 그려요.
        const step = s.lob != null ? Math.min(dt, s.life) : dt;
        const dx = s.vx * step, dy = s.vy * step;
        if (!s.skill && !s.noHit && s.life > 0 && s.pierced) {
          const radius = s.hits ? s.radius ?? (s.kind === 'quake' ? QUAKE.radius : 8) : 6;
          const targets = targetsOf(owner)
            .filter(a => !a.dead && !fighterProtected(a) && !s.pierced.has(a) && !s.hits?.has(a))
            .map(a => ({ a, t: circleContact(s.x, s.y, dx, dy, a, radius) }))
            .filter(contact => Number.isFinite(contact.t))
            .sort((a, b) => a.t - b.t);
          const speed = Math.hypot(s.vx, s.vy) || 1;
          for (const { a } of targets) {
            damage(a, s.dmg, s.vx / speed, s.vy / speed, s.kind === 'quake', { owner });
            if (a.type === 'hero' && s.hits) s.hits.add(a);
            else {
              if (s.pierce <= 0) { s.life = 0; return; }
              s.pierce--;
              s.pierced.add(a);
            }
          }
        } else if (!s.skill && !s.noHit && s.life > 0) {
          const radius = s.radius ?? (s.hits ? 8 : 6);
          const wall = structureOnLine(s.x, s.y, s.x + dx, s.y + dy, radius);
          if (wall) {
            const t = circleContact(s.x, s.y, dx, dy, wall, radius);
            const enemy = G.fighters.find(f => f.team !== owner.team && !f.dead && !fighterProtected(f));
            const heroT = enemy && !s.hits?.has(enemy) ? circleContact(s.x, s.y, dx, dy, enemy, radius) : Infinity;
            const speed = Math.hypot(s.vx, s.vy) || 1;
            if (heroT < t) {
              damage(enemy, s.dmg, s.vx / speed, s.vy / speed, s.kind === 'quake', { owner });
              s.hits?.add(enemy);
            }
            if (heroT >= t || s.hits || s.pierce > 0) {
              damage(wall, s.dmg, s.vx / speed, s.vy / speed, false, { owner });
            }
            s.life = 0;
            return;
          }
        }
        s.x += dx; s.y += dy; s.life -= dt; s.age += step;
        if (s.lob != null && s.life <= 0) {
          s.x = s.landX; s.y = s.landY;
          if (s.source) skillLanding(s.source, s.landX, s.landY, s.lobR * 2);
          hitCircle(s.landX, s.landY, s.lobR, s.lob, { heavy: false });
          const n = s.skillN;
          commonSkillFx('impact', s.landX, s.landY, s.lobR * 2, Math.atan2(s.vy, s.vx), n);
          barrageImpact(s, s.landX, s.landY);
        }
        if (s.kind === 'boomerang') {   // 호주 (사용자 확정): 던지고 돌아와요 — 갈 때·올 때 모두 맞히고 같은 외계인은 왕복에서 최대 2번
          const out = s.x < f.x0 || s.x > f.x1 || s.y < f.y0 || s.y > f.y1;
          if (!s.back && (s.age > .42 || out)) { s.back = true; s.hits = new Set(); if (s.dmgBack != null) s.dmg = s.dmgBack; }
          if (s.back) {
            const ex = owner.x - s.x, ey = owner.y - s.y, d = Math.hypot(ex, ey) || 1, sp = TEMP.SHOT_SPEED * 1.05;
            s.vx += (ex / d * sp - s.vx) * Math.min(1, dt * 9); s.vy += (ey / d * sp - s.vy) * Math.min(1, dt * 9);
            if (d < 20 || s.age > 3) s.life = 0; else s.life = Math.max(s.life, .1);
          }
          s.x = clamp(s.x, f.x0 - 10, f.x1 + 10); s.y = clamp(s.y, f.y0 - 10, f.y1 + 10);
        }
        else if (s.x < f.x0 - 10 || s.x > f.x1 + 10 || s.y < f.y0 - 10 || s.y > f.y1 + 10) {
          if (s.bounce > 0) {   // 미국 1: 방 벽에 한 번 튕겨요
            s.bounce--; if (s.x < f.x0 - 10 || s.x > f.x1 + 10) s.vx = -s.vx; if (s.y < f.y0 - 10 || s.y > f.y1 + 10) s.vy = -s.vy;
            s.x = clamp(s.x, f.x0 - 9, f.x1 + 9); s.y = clamp(s.y, f.y0 - 9, f.y1 + 9);
          } else s.life = 0;
        }
        if (s.stick != null && s.life <= 0 && !s.stuck) {
          s.stuck = true;
          barrageImpact(s, s.x, s.y);
          if (s.source) skillLanding(s.source, s.x, s.y, 72);
          if (s.runnerX != null) sfx('motion', s.x, s.y, .36, { source: s.source, r: RANGE.axe, runner: s });
          axeEnt(s.x, s.y, s.stick);
        }
        if (s.noHit || (!s.skill && s.pierced)) return;
        const hitRadius = s.skill ? shotRadius(s) : (s.hits ? (s.kind === 'quake' ? s.radius ?? QUAKE.radius : 8) : 6);
        if (s.hits) {   // 꿰뚫는 탄(부메랑·충격파): 지나가며 맞히고, 한 번 지날 때 같은 외계인은 한 번만
          for (const a of targetsOf(owner)) if (s.life > 0 && !a.dead && !fighterProtected(a) && (!s.skill || onSkillFloor(a)) && (s.skill || a.type === 'hero') && !s.hits.has(a) && (s.x - a.x) ** 2 + (s.y - a.y) ** 2 < (a.r + hitRadius) ** 2) {
            motionShotHit(s, a);
            shotSkillContact(s, a);
            barrageImpact(s, a.x, a.y);
            s.hits.add(a); const v = Math.hypot(s.vx, s.vy) || 1; damage(a, s.dmg, s.vx / v, s.vy / v, s.kind === 'quake', { owner, skill: s.skill, afterX: s.x, afterY: s.y, afterPart: s.heroShot === 'spearEnd' ? 'spear' : undefined });
          }
          return;
        }
        if (s.life <= 0 && !s.skill && s.kind === 'water') G.fx.push({ kind: 'splash', x: s.x, y: s.y - 22, t: 0, life: 0.4 });
        const key = owner.country.key;
        const gunK = (s.kind === 'beam' || s.kind === 'bullet') && FX.GUN[key] ? key : null;
        for (const a of targetsOf(owner)) {
          if (s.life <= 0) break;
          if (a.dead || (!s.skill && a.type === 'structure') || fighterProtected(a) || (s.skill && !onSkillFloor(a)) || s.pierced?.has(a) || s.chain?.has(a) || s.volley?.has(a)) continue;
          if ((s.x - a.x) ** 2 + (s.y - a.y) ** 2 >= (a.r + hitRadius) ** 2) continue;
          motionShotHit(s, a);
          damage(a, s.dmg, s.vx / TEMP.SHOT_SPEED, s.vy / TEMP.SHOT_SPEED, false, { owner, gun: gunK, skill: s.skill, afterX: s.x, afterY: s.y });
          shotSkillContact(s, a);
          if (s.pierce > 0) {
            s.pierce--;
            s.pierced.add(a);
          } else s.life = 0;
          barrageImpact(s, a.x, a.y);
          s.chain?.add(a);
          s.volley?.add(a);
          s.onHit?.(a, s);
          if (s.stick != null && !s.stuck) { s.stuck = true;
            if (s.runnerX != null) sfx('motion', s.x, s.y, .36, { source: s.source, r: RANGE.axe, runner: s });
            axeEnt(s.x, s.y, s.stick); }
          if (s.kind === 'water' && !s.skill) G.fx.push({ kind: 'splash', x: s.x, y: s.y - 22, t: 0, life: 0.4 });
        }
      }));
    }
    G.shots = G.shots.filter(s => s.life > 0);
    if (G.shots.length > 120) G.shots.splice(0, G.shots.length - 120);
  }

  function startMoveDash(h, x, y) {
    if (h.dashCd > 0 || h.moveDash || !Math.hypot(x, y) || skillCasting(h) || h.stun > 0 || activeStatus(h, 'stun') || activeStatus(h, 'root')) return;
    const speed = DUEL.dash.distance / DUEL.dash.time;
    h.moveDash = { x: x * speed, y: y * speed, left: DUEL.dash.time };
    h.dashCd = DUEL.dash.cooldown;
    h.dashCount++;
  }

  const rangedWeapons = new Set(['arrow', 'beam', 'bullet', 'boomerang', 'sling', 'water']);
  function skillReach(h, n) {
    const sk = skillOf(h.country, n), id = h.country.key + '-' + n;
    if (AREA_AT_HERO.includes(sk.mod?.k)) return aimR(sk, id);
    if (sk.mod?.k === 'cone') return aimR(sk, id) - (sk.mod.back || 0);
    if (sk.mod?.k === 'pull') return aimR(sk, id);
    return DUEL.skillReach;
  }

  function aiLeadTarget(ai, player, n, distance) {
    const sk = skillOf(ai.country, n), mod = sk.mod || {};
    let travel = FEEL_T.AIM_PREP + distance / TEMP.SHOT_SPEED;
    if (mod.k === 'cannon' || mod.k === 'lob') travel = CANNON.PREP + CANNON.FLY;
    else if (sk.type === 'area' || sk.type === 'zone') {
      travel = FEEL_T.AREA_PREP + FEEL_T.AREA_HIT;
      if (!AREA_AT_HERO.includes(mod.k)) travel += flyT(ai.x, ai.y, player.x, player.y);
    } else if (sk.type === 'dash') travel = FEEL_T.DASH_PREP + distance / 900;
    const target = { x: player.x + player.vx * travel, y: player.y + player.vy * travel };
    clampFighter(target);
    return target;
  }

  function aiThreat(ai, player) {
    let basicShot = null;
    for (const shot of G.shots) {
      if ((shot.owner ?? shot.source?.hero) !== player || shot.life <= 0 ||
          shot.hits?.has(ai) || shot.pierced?.has(ai) || shot.chain?.has(ai) || shot.volley?.has(ai)) continue;
      if (shot.lob != null) {
        if (shot.life <= .4 && Math.hypot(ai.x - shot.landX, ai.y - shot.landY) < ai.r + shot.lobR) {
          return { x: shot.vx, y: shot.vy, skill: true };
        }
        continue;
      }
      if (shot.noHit) continue;
      const dx = ai.x - shot.x, dy = ai.y - shot.y, speed2 = shot.vx ** 2 + shot.vy ** 2;
      if (!speed2 || dx * shot.vx + dy * shot.vy <= 0) continue;
      const time = Math.min(.4, shot.life);
      const radius = shot.skill ? shotRadius(shot) : shot.radius ?? (shot.hits ? 8 : 6);
      if (distSeg(ai.x, ai.y, shot.x, shot.y, shot.x + shot.vx * time, shot.y + shot.vy * time) < radius + ai.r) {
        if (shot.skill) return { x: shot.vx, y: shot.vy, skill: true };
        basicShot ??= { x: shot.vx, y: shot.vy, skill: false };
      }
    }
    for (const marker of G.fx) {
      if (marker.type === 'aimFlash' && marker.owner === player &&
          Math.hypot(ai.x - marker.x, ai.y - marker.y) < marker.r + ai.r) {
        return { x: marker.x - ai.x, y: marker.y - ai.y, skill: true };
      }
    }
    for (const zone of G.zones) {
      if (zone.source?.hero === player && Math.hypot(ai.x - zone.x, ai.y - zone.y) < zone.r + ai.r) {
        return { x: zone.x - ai.x, y: zone.y - ai.y, skill: true };
      }
    }
    for (const mark of G.marks) {
      if (mark.source?.hero === player && Math.hypot(ai.x - mark.x, ai.y - mark.y) < RANGE.print + ai.r) {
        return { x: mark.x - ai.x, y: mark.y - ai.y, skill: true };
      }
    }
    const cast = player.heroSkill;
    if (!cast || G.combatT - cast.start > .65) return basicShot;
    const sk = skillOf(player.country, cast.n), id = player.country.key + '-' + cast.n;
    const centered = AREA_AT_HERO.includes(sk.mod?.k);
    const tx = centered ? cast.x : cast.tx, ty = centered ? cast.y : cast.ty;
    const radius = aimR(sk, id) + ai.r;
    const linear = sk.type === 'dash' || sk.type === 'barrage' || sk.mod?.k === 'phalanx';
    if (Math.hypot(ai.x - tx, ai.y - ty) < radius ||
        (linear && distSeg(ai.x, ai.y, cast.x, cast.y, tx, ty) < radius)) {
      return { x: Math.cos(cast.a), y: Math.sin(cast.a), skill: true };
    }
    return basicShot;
  }

  function aiDashDirection(ai, x, y, sideways) {
    const length = Math.hypot(x, y);
    if (length < 1e-6) return { x: 0, y: 1 };
    x /= length; y /= length;
    const end = (dx, dy) => {
      const p = { x: ai.x, y: ai.y, r: ai.r };
      moveFighter(p, dx * DUEL.dash.distance, dy * DUEL.dash.distance);
      clampFighter(p);
      return Math.hypot(p.x - ai.x, p.y - ai.y);
    };
    if (!sideways && end(x, y) >= DUEL.dash.distance * .6) return { x, y };
    return end(-y, x) >= end(y, -x) ? { x: -y, y: x } : { x: y, y: -x };
  }

  function aiCover(ai, target) {
    let best = null, score = Infinity;
    for (const s of G.structures) {
      if (s.dead) continue;
      const dx = s.x - target.x, dy = s.y - target.y, d = Math.hypot(dx, dy);
      if (d < s.r) continue;
      const offset = s.r + ai.r + 16;
      const goal = { x: s.x + dx / d * offset, y: s.y + dy / d * offset, r: ai.r };
      clampFighter(goal);
      if (structureOnLine(target.x, target.y, goal.x, goal.y) !== s) continue;

      const blocking = structureOnLine(ai.x, ai.y, goal.x, goal.y, ai.r + 2);
      let waypoint = goal, bestDetour = Infinity;
      if (blocking) {
        // Pass either flank before taking the position on the far side.
        const ax = ai.x - blocking.x, ay = ai.y - blocking.y;
        const side = (blocking.r + ai.r + 14) / (Math.hypot(ax, ay) || 1);
        for (const sign of [-1, 1]) {
          const p = { x: blocking.x + (ax - sign * ay) * side, y: blocking.y + (ay + sign * ax) * side };
          clampFighter(p);
          if (structureOnLine(ai.x, ai.y, p.x, p.y, ai.r)) continue;
          const cost = Math.hypot(p.x - ai.x, p.y - ai.y) + Math.hypot(p.x - goal.x, p.y - goal.y);
          if (cost < bestDetour) { waypoint = p; bestDetour = cost; }
        }
        if (!Number.isFinite(bestDetour)) continue;
      }

      const covered = structureOnLine(target.x, target.y, ai.x, ai.y) === s &&
        Math.hypot(ai.x - s.x, ai.y - s.y) <= offset + 30;
      const cost = covered ? 0 : blocking ? bestDetour : Math.hypot(goal.x - ai.x, goal.y - ai.y);
      if (cost < score) { score = cost; best = { s, waypoint, covered }; }
    }
    return best;
  }

  // 장애물 옆으로 돌아갈 자리: 장애물 양옆 두 점 중 상대에게 더 가깝고 내 쪽에서 막히지 않은 곳
  function aiFlank(ai, s, target) {
    const ax = ai.x - s.x, ay = ai.y - s.y, len = Math.hypot(ax, ay) || 1, side = (s.r + ai.r + 18) / len;
    let best = null, cost = Infinity;
    for (const sign of [-1, 1]) {
      const p = { x: s.x - ay * sign * side + (target.x - s.x) * .15, y: s.y + ax * sign * side + (target.y - s.y) * .15, r: ai.r };
      clampFighter(p);
      const other = structureOnLine(ai.x, ai.y, p.x, p.y, ai.r);
      if (other && other !== s) continue;   // 붙어 있는 그 장애물은 미끄러져 돌아가니 괜찮아요
      const c = Math.hypot(p.x - target.x, p.y - target.y) + Math.hypot(p.x - ai.x, p.y - ai.y) * .5 + (ai.flankSign === sign ? -40 : 0);   // 고른 쪽을 계속 (왔다 갔다 막기)
      if (c < cost) { cost = c; best = p; best.sign = sign; }
    }
    if (best) ai.flankSign = best.sign;
    return best;
  }

  function readAiCmd(ai, player) {
    if (G.dbgFreezeAi) { Object.assign(ai.cmd, { mx: 0, my: 0, melee: false, ranged: false, acts: [] }); return; }   // 시험용: AI 멈춤
    const time = G.run.activeT;
    ai.observations.push({ time, x: player.x, y: player.y, protected: fighterProtected(player) });
    while (ai.observations.length > 1 && time - ai.observations[1].time + 1e-9 >= DUEL.reaction) {
      ai.observations.shift();
    }
    const target = ai.observations[0];
    const reacted = time - target.time + 1e-9 >= DUEL.reaction;
    const { cmd } = ai;
    const dx = target.x - ai.x, dy = target.y - ai.y, distance = Math.hypot(dx, dy);
    const x = dx / (distance || 1), y = dy / (distance || 1);
    const meleeRange = TEMP.MELEE_RANGE + player.r;
    const desired = rangedWeapons.has(player.country.ranged) ? meleeRange * .75 : 260;
    const currentDistance = Math.hypot(player.x - ai.x, player.y - ai.y);
    const lowHp = ai.hp / ai.maxHp < .3;
    // 장애물이 가로막을 때 (사용자 2026-12-08 "장애물이 보이면 가만이 서있는대?"): 상대가 그 장애물 바로 뒤에 숨었을 때만 부숴요 (GDD 4-7).
    //   그 밖에는 장애물 옆으로 돌아가요 — 예전엔 늘 장애물을 쳐서 부서질 때까지 제자리였어요
    const wall = reacted ? structureOnLine(ai.x, ai.y, target.x, target.y) : null;
    const hiding = !!wall && Math.hypot(target.x - wall.x, target.y - wall.y) < wall.r + player.r + 70;
    const blocking = hiding ? wall : null;
    const flank = wall && !hiding ? aiFlank(ai, wall, target) : null;
    const cover = reacted && lowHp ? aiCover(ai, target) : null;
    const threat = aiThreat(ai, player);
    if (ai.invuln > 0 && ai.skillT <= 0 && (threat?.skill || lowHp)) {
      cmd.acts.push({ k: 'invuln' });
    }

    const advance = lowHp ? -1 : Math.abs(distance - desired) > 14 ? Math.sign(distance - desired) : 0;
    if (reacted) {
      const strafe = Math.sin(time * 2) * .22;
      const move = Math.max(1, Math.hypot(advance, strafe));
      cmd.mx = (x * advance - y * strafe) / move;
      cmd.my = (y * advance + x * strafe) / move;
      const attack = blocking || target;
      const attackDistance = Math.hypot(attack.x - ai.x, attack.y - ai.y);
      cmd.aimX = attack.x;
      cmd.aimY = attack.y;
      cmd.melee = attackDistance <= TEMP.MELEE_RANGE * ai.itemMods.reach + (blocking ? blocking.r : player.r);
      cmd.ranged = !cmd.melee && attackDistance <= DUEL.skillReach + 60;
      if (blocking && !cover && attackDistance > TEMP.MELEE_RANGE + blocking.r && desired < 100) {
        cmd.mx = (attack.x - ai.x) / attackDistance;
        cmd.my = (attack.y - ai.y) / attackDistance;
      }
      if (flank && !cover) {   // 옆으로 돌아가는 동안은 장애물을 치지 않아요
        const fx = flank.x - ai.x, fy = flank.y - ai.y, fl = Math.hypot(fx, fy) || 1;
        cmd.mx = fx / fl; cmd.my = fy / fl;
        cmd.melee = cmd.ranged = false;
      }
      if (cover) {
        const cx = cover.waypoint.x - ai.x, cy = cover.waypoint.y - ai.y;
        const length = Math.hypot(cx, cy);
        cmd.mx = cover.covered || length < 5 ? 0 : cx / length;
        cmd.my = cover.covered || length < 5 ? 0 : cy / length;
        if (blocking === cover.s) cmd.melee = cmd.ranged = false;
      }
    }

    if (reacted && !threat && !lowHp && currentDistance > 190) {
      let nearby = null, best = 230;
      for (const item of G.items) {
        const distance = Math.hypot(item.x - ai.x, item.y - ai.y);
        if (distance < best && !structureOnLine(ai.x, ai.y, item.x, item.y, ai.r)) {
          nearby = item;
          best = distance;
        }
      }
      if (nearby) {
        cmd.mx = (nearby.x - ai.x) / (best || 1);
        cmd.my = (nearby.y - ai.y) / (best || 1);
        cmd.melee = cmd.ranged = false;
        return;
      }
    }

    const dashToCover = cover && !cover.covered &&
      Math.hypot(cover.waypoint.x - ai.x, cover.waypoint.y - ai.y) >= DUEL.dash.distance;
    if (ai.dashCd <= 0 && !ai.moveDash && !skillCasting(ai) &&
        (threat || dashToCover || (!cover && !blocking && (lowHp || Math.abs(currentDistance - desired) > 150)))) {
      const sign = lowHp ? -1 : Math.sign(currentDistance - desired);
      const dx = dashToCover ? cover.waypoint.x - ai.x : (player.x - ai.x) * sign;
      const dy = dashToCover ? cover.waypoint.y - ai.y : (player.y - ai.y) * sign;
      const direction = aiDashDirection(ai, threat?.x ?? dx, threat?.y ?? dy, !!threat);
      cmd.acts.push({ k: 'dash', ...direction });
      return;
    }
    if (cmd.acts.length || !reacted || cover || flank || (!blocking && target.protected) || skillCasting(ai) || ai.moveDash ||
        time - ai.lastSkill < DUEL.aiSkillGap) return;
    const ready = [1, 2].filter(n => sLeft(n, ai) > 0 && (blocking ? Math.hypot(blocking.x - ai.x, blocking.y - ai.y) : distance)
      <= skillReach(ai, n) + (blocking?.r ?? player.r));
    if (ready.length) {
      const n = ready[Math.floor(Math.random() * ready.length)];
      cmd.acts.push({ k: 'skill', n, target: blocking ? { x: blocking.x, y: blocking.y } : aiLeadTarget(ai, player, n, currentDistance) });
    }
  }

  function checkHiddenForfeit(r) {
    if (r.hiddenAt != null && r.phase !== 'ko' && performance.now() - r.hiddenAt >= DUEL.hiddenTime * 1000) {
      if (isTeamMatch()) { const me = G.fighters[0]; if (me && !me.dead) { me.hp = 0; r.hiddenAt = null; } }   // 팀전은 그 장수만 쓰러져요 (GDD 2-7)
      else finishDuelRound(1, 'idle');
    }
  }

  // 팀 남은 인원 = 싸움터에 서 있는 장수 + 교대 대기 (GDD 1-7: 상대 팀 전원 체력 0이면 라운드 승)
  const teamLeft = (r, team) => G.fighters.filter(f => f.team === team && !f.dead).length + (r.queue?.[team]?.length || 0);
  // 교대 전투: 팀의 싸우던 장수가 쓰러지면 다음 장수가 1대1 자리로 들어와요 (1초 무적)
  function sendInSubstitutes(r) {
    for (const team of ['A', 'B']) {
      if (G.fighters.some(f => f.team === team && !f.dead) || !r.queue[team].length) continue;
      const entry = r.queue[team].shift(), f = newFighter(entry, spawnPoint(team), r.saved.get(entry));
      f.inv = 1;
      G.fighters.push(f);
      G.msgs.push({ text: t_('team.enter', { name: I18N.countryName(entry.country) }), t: 1.6 });
    }
  }
  function updateDuel(dt, rotated) {
    const r = G.run, player = G.fighters[0];
    if (document.hidden) { checkHiddenForfeit(r); return; }
    if (r.phase === 'wait') { updateEffects(dt, false); return; }   // 다음 상대 그림 받는 중
    if (r.phase !== 'fight') {
      r.phaseT -= dt;
      if (r.phase === 'ko') {
        for (const f of G.fighters) if (f.dead) f.deadT += dt;
        updateEffects(dt, false);
        if (r.phaseT <= 1e-9) advanceDuelRound();
      } else if (r.phaseT <= 1e-9) {
        clearInput();
        r.phase = 'fight';
        if (r.round === 1 && !G.touchUI) G.msgs.push({ text: t_('x.keys'), hint: true, t: 3 });
      }
      return;
    }

    const heldInput = joy.id != null || rstick.id != null || aim || mArrow.id != null || MC.b ||
      [...keys].some(key => key in moveKeys || key === 'KeyJ' || key === 'KeyK');
    if (!rotated && !G.paused && (playerActivity || heldInput)) r.idleT = 0;
    else if (rotated || !G.itemPick) r.idleT += dt;
    playerActivity = false;
    const idle = !player.dead && r.idleT + 1e-9 >= DUEL.idleTime;
    if (!rotated) stepDuelCombat(dt, player);

    // Lethal damage updates HP immediately. Mark fighters dead only after all attacks in the step.
    for (const f of G.fighters) f.dead = f.hp <= 0;
    if (isTeamMatch()) {
      if (idle) { player.hp = 0; player.dead = true; r.idleT = 0; }   // 팀전 조작 없음 = 그 장수만 쓰러짐
      const a = teamLeft(r, 'A'), b = teamLeft(r, 'B');
      if (!a || !b) finishDuelRound(!a && !b ? null : !a ? 1 : 0, 'ko');
      else if (r.style === 'alt') sendInSubstitutes(r);
      return;
    }
    const ai = G.fighters[1];
    if (player.dead || ai.dead) finishDuelRound(player.dead === ai.dead ? null : player.dead ? 1 : 0, 'ko');
    else if (idle) finishDuelRound(1, 'idle'); // Only human controllers can forfeit for inactivity.
  }

  // AI가 노릴 상대 (GDD 4-8): 같은 팀 AI끼리 같은 상대를 덜 노리게 — 이미 노리는 AI 수 × 400 + 거리가 가장 작은 상대
  function aiTarget(ai) {
    const enemies = G.fighters.filter(f => f.team !== ai.team && !f.dead && !f.entering);
    if (!enemies.length) return null;
    const keep = ai.aiTarget && enemies.includes(ai.aiTarget) && G.run.activeT < (ai.aiRetarget ?? 0);
    if (keep) return ai.aiTarget;
    let best = null, score = Infinity;
    for (const e of enemies) {
      const taken = G.fighters.filter(f => f !== ai && f.ctrl === 'ai' && f.team === ai.team && !f.dead && f.aiTarget === e).length;
      const v = taken * 400 + Math.hypot(e.x - ai.x, e.y - ai.y);
      if (v < score) { score = v; best = e; }
    }
    if (best !== ai.aiTarget) ai.observations = [];
    ai.aiTarget = best;
    ai.aiRetarget = G.run.activeT + 1.5;
    return best;
  }
  function stepDuelCombat(dt, player) {
    G.run.activeT += dt;
    G.run.roundT += dt;
    updateCurrency();
    buf.melee = Math.max(0, buf.melee - dt);
    buf.ranged = Math.max(0, buf.ranged - dt);
    mousePending();
    if (G.hitstop > 0) {
      G.hitstop -= dt;
      updateFighter(dt, true);
      collectCurrency();
      return;
    }
    const slowDt = reduceMotion ? 0 : Math.min(dt, G.koreaSlow || 0);
    G.koreaSlow = Math.max(0, (G.koreaSlow || 0) - dt);
    const step = dt - slowDt * .45;
    G.t += step; G.combatT += step;
    for (const f of G.fighters) {
      if (f.ctrl !== 'ai' || f.dead) continue;
      const target = aiTarget(f);
      if (target) readAiCmd(f, target);
      else Object.assign(f.cmd, { mx: 0, my: 0, melee: false, ranged: false });
    }
    const px = player.x, py = player.y;
    const alive = G.fighters.filter(f => !f.dead);
    for (const f of alive) withFighter(f, () => updateFighterStatus(f, step));
    updateEffects(step, true);
    updateSkillTimers(step);
    for (const f of alive) withFighter(f, () => updateFighter(step));
    updateSharedSkills(step);
    updateShots(step);
    for (const f of alive) clampFighter(f);
    // Apply the Game 1 Grow contact push to the opposing fighter.
    for (const h of alive) for (const other of alive) {
      if (h === other || h.team === other.team) continue;
      const grow = h.itemCards.big;
      if (!grow || h.hp <= 0 || other.hp <= 0) continue;
      const dx = other.x - h.x, dy = other.y - h.y, distance = Math.hypot(dx, dy);
      if (distance > 0 && distance < h.r + other.r) {
        const push = Math.min(h.r + other.r - distance, ITEM_CARD.effects.big.push * grow);
        moveFighter(other, dx / distance * push, dy / distance * push);
        clampFighter(other);
      }
    }
    collectCurrency();
    player.vx = (player.x - px) / step;
    player.vy = (player.y - py) / step;
  }

  let wasPortrait = false;
  let musicLast = [null, 1];
  function musicWant() {
    if (G.scene === 'play') return ['battle', G.run.round >= 3 ? 2 : 1];
    if (G.scene === 'result') return G.result.winner == null ? ['menu', 1] :
      [G.result.winner === 0 ? 'win' : 'lose', 1];
    return G.scene === 'ad' ? musicLast : ['menu', 1];
  }
  function updateEffects(dt, combat) {
    for (const h of G.fighters) {
      const ridden = ridingSkillBody(h);
      if (ridden) { ridden.x = h.x; ridden.y = h.y; }
    }
    cleanTime += dt;
    if (G.skillBodies?.length) G.skillBodies = G.skillBodies.filter(body => cleanTime < body.end);
    G.shake = Math.max(0, G.shake - dt * 20); G.hurtFlash = Math.max(0, G.hurtFlash - dt); G.skillFlash = Math.max(0, (G.skillFlash || 0) - dt);
    for (const s of G.structures) {
      s.flash = Math.max(0, s.flash - dt);
      s.collapse = Math.max(0, s.collapse - dt);
    }
    for (const p of G.parts) { p.t += dt; if (p.t > 0) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= .92; p.vy *= .92; } } G.parts = G.parts.filter(p => p.t < p.life);
    if (G.kick) { G.kick.t += dt; if (G.kick.t > .1) G.kick = null; }
    for (const e of G.fx.slice()) {
      if (combat && e.linkDmg) sweepLink(e, e.style, linkLine(e.linkX, e.gy, e.x1, e.y1), e.t, e.t + dt, e.life, e.linkDmg);
      if (e.clean?.delay) e.t = cleanAge(e.clean);
      else if (e.beat) {
        const age = e.impactAge || 0;
        e.t += skillImpactDt(age, dt, e.beat);
        e.impactAge = age + dt;
      } else e.t += dt;
      if (e.z && !G.zones.includes(e.z) && !e.zoneGone) {
        e.zoneGone = true;
        e.life = Math.min(e.life, e.t + .3);
      }
      if (combat && e.type === 'flight' && e.t >= e.life) {
        withSkill(e.source, () => { applyLinkHits(e); e.arrive?.(); });
      }
    }
    G.fx = G.fx.filter(e => e.t < e.life && (!e.clean || e.type === 'koreaBlast' || e.z || cleanFade(e.clean) > 0));
  }
  function update(dt) {
    syncLang();
    if (FS.fullscreenButton) {
      fullscreenControls.hidden = G.scene === 'loading' || G.scene === 'ad';
      if (fullscreenLang !== I18N.lang) syncFullscreen();
    }
    musicLast = musicWant(); AUDIO.music(musicLast[0], musicLast[1]);
    const pt = portrait();
    if (pt !== wasPortrait) { wasPortrait = pt; clearInput(); }
    for (const m of G.msgs) m.t -= dt;
    G.msgs = G.msgs.filter(m => m.t > 0);
    if (G.scene === 'result') G.result.t += dt;
    if (G.scene === 'map' && performance.now() >= G.mapDeadline) {
      action('map:' + Math.floor(Math.random() * COUNTRIES.length));
    }
    if (G.scene !== 'play') { G.t += dt; return; }
    updateDuel(dt, pt);
  }

  // ---------- 그리기 ----------
  const FIELD_SCENES = new Set(['play']);
  const BACK3D = new Set(['mode', 'teamSetup', 'select', 'map', 'result']);
  function draw(dt = SIM_STEP) {
    ctx.setTransform(DPR * U, 0, 0, DPR * U, 0, 0);
    UI.hits = [];
    const f3 = FIELD_SCENES.has(G.scene) && !portrait();
    // 나라 고르기·결과 화면: 3D 빈 방을 천천히 도는 배경 (2.5D 맞춤) · 시작 화면은 디자인 배경 그림 그대로
    const bg3 = !f3 && BACK3D.has(G.scene) && !portrait() && R3D.backdrop(G.t, W, H, reduceMotion);
    R3D.show(f3 || !!bg3);
    if (f3) ctx.clearRect(0, 0, VW, VH);
    else if (bg3) { ctx.clearRect(0, 0, VW, VH); ctx.fillStyle = 'rgba(15,17,22,.78)'; ctx.fillRect(0, 0, VW, VH); }
    else { ctx.fillStyle = COL.bg; ctx.fillRect(0, 0, VW, VH); }
    if (portrait()) return drawRotate();
    switch (G.scene) {
      case 'loading': return drawLoading();
      case 'title': return drawTitle();
      case 'mode': return drawModeSelect();
      case 'teamSetup': return drawTeamSetup();
      case 'map': return drawMapSelect();
      case 'select': return drawSelect();
      case 'play':
        drawField(dt);
        drawEnemyMarker();
        drawHUD();
        if (G.touchUI && G.run.phase === 'fight') drawControls();
        drawMsgs();
        if (G.run.phase === 'fight') {
          for (const f of G.fighters) if (!f.covered) drawInvTimer(f);
        } else drawDuelBanner();
        if (G.paused) drawPause();
        if (G.run.phase === 'fight') {
          if (!G.paused && G.itemPick) drawItemPick();
          else drawIdleWarning();
        }
        return;
      case 'result': return drawResult();
      case 'ad': return;
    }
  }

  function drawLoading() {
    UI.stars(G.t);
    UI.bar(VW / 2 - 120, VH * .6, 240, 10, G.load, COL.gold);
    UI.txt(t_('x.loading'), VW / 2, VH * .5, 14, COL.muted, 'center', 600);
  }
  function drawRotate() {
    ctx.fillStyle = COL.bg; ctx.fillRect(0, 0, VW, VH);
    UI.I.phone(VW / 2, VH / 2, Math.min(VW, VH) * .5, COL.fg, reduceMotion ? 0.95 : G.t);
  }

  // 시작 화면 돈더미 (ui.md · 시안 코드). 동전이 수천 개라 한 번만 그려 두고 다시 써요
  const hash = i => { const v = Math.sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
  function coinShape(x, cx, cy, r, tilt = .45, shade = 0) {
    const g = x.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
    g.addColorStop(0, shade ? '#B8862E' : '#FFE08A'); g.addColorStop(.5, shade ? '#9A6A1E' : '#E0A93A'); g.addColorStop(1, '#7A4E14');
    x.fillStyle = '#6B4410'; x.beginPath(); x.ellipse(cx, cy + r * tilt * .35, r, r * tilt, 0, 0, Math.PI * 2); x.fill();
    x.fillStyle = g; x.beginPath(); x.ellipse(cx, cy, r, r * tilt, 0, 0, Math.PI * 2); x.fill();
    x.strokeStyle = 'rgba(255,240,190,.55)'; x.lineWidth = 1; x.beginPath(); x.ellipse(cx, cy, r * .72, r * tilt * .72, 0, 0, Math.PI * 2); x.stroke();
  }
  const pileTop = (u, base, hgt) => base - hgt * Math.pow(1 - Math.abs(u), 1.6);
  function drawPile(x, cx, base, wid, hgt, seed) {
    const n = Math.floor(wid * hgt / 30), items = [], curs = Object.keys(CURRENCY_MUL);
    for (let i = 0; i < n; i++) { const u = hash(seed + i) * 2 - 1, v = hash(seed + i * 7.3), top = pileTop(u, base, hgt); items.push([cx + u * wid / 2, top + v * (base - top), i]); }
    items.sort((a, b) => a[1] - b[1]);
    for (const [px, py, i] of items) {
      const k = hash(seed + i * 3.1), im = UI.img['item/' + curs[i % curs.length]];
      if (k < .045 && im && im.naturalWidth) { x.save(); x.translate(px, py); x.rotate((hash(i) - .5) * 1.2); const w = 34, h = w * im.naturalHeight / im.naturalWidth; x.drawImage(im, -w / 2, -h / 2, w, h); x.restore(); }
      else coinShape(x, px, py, 8 + k * 8, .42 + hash(i * 5) * .2, py > base - hgt * .25 ? 1 : 0);
    }
  }
  let pileCache = null;
  function titlePiles() {
    const key = `${W}x${H}x${DPR}`;
    if (pileCache && pileCache.key === key) return pileCache.cv;
    const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height;
    const x = c.getContext('2d'); x.setTransform(DPR * U, 0, 0, DPR * U, 0, 0);
    drawPile(x, VW * .17, VH * 1.02, 380, 230, 1); drawPile(x, VW * .83, VH * 1.02, 380, 230, 500); drawPile(x, VW / 2, VH * 1.1, 520, 70, 900);
    pileCache = { key, cv: c }; return c;
  }
  const TITLE_CURS = [['USD', .1, .2, 0], ['EUR', .27, .12, 1.3], ['GBP', .36, .42, 2.1], ['JPY', .64, .42, .7], ['KRW', .73, .12, 1.9], ['CNY', .9, .2, 2.6]];

  function drawTitle() {
    const t = G.t;
    const bg = UI.img['title-bg'], hasBg = !!(bg && bg.naturalWidth);
    if (hasBg) { // 최종 배경 그림 (디자인팀 6차) — 화면을 꽉 채우게(cover)
      const k = VW / bg.naturalWidth, h = bg.naturalHeight * k;   // 폭에 맞추고 아래 정렬 (위쪽 벽은 잘려요)
      ctx.drawImage(bg, 0, VH - h, VW, h);
    } else {
    ctx.globalAlpha = .55; UI.draw('room', 0, 0, VW, VH); ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(10,8,6,.45)'; ctx.fillRect(0, 0, VW, VH);
    const gl = ctx.createRadialGradient(VW / 2, VH * 1.05, 40, VW / 2, VH * 1.05, 520); gl.addColorStop(0, 'rgba(255,190,80,.45)'); gl.addColorStop(1, 'rgba(255,190,80,0)'); ctx.fillStyle = gl; ctx.fillRect(0, 0, VW, VH);
    // 떨어지는 동전
    if (!reduceMotion) for (let i = 0; i < 22; i++) { const sp = 40 + hash(i) * 50, y = ((t * sp + hash(i * 3) * VH * 1.4) % (VH * 1.4)) - 40; coinShape(ctx, hash(i * 9) * VW, y, 4 + hash(i * 2) * 4, .25 + .2 * Math.abs(Math.sin(t * 4 + i))); }
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(titlePiles(), 0, 0); ctx.restore();
    if (!reduceMotion) for (const [cx, seed] of [[VW * .17, 1], [VW * .83, 500]]) for (let i = 0; i < 6; i++) {
      const ph = (t * .8 + hash(seed + i * 11)) % 1, u = hash(seed + i * 13) * 2 - 1;
      ctx.globalAlpha = Math.sin(ph * Math.PI); UI.I.star(cx + u * 190 * .8, pileTop(u, VH * 1.02, 230 * (.6 + hash(i) * .4)), 12, '#FFF6D6'); ctx.globalAlpha = 1;
    }
    }
    // 떠 있는 화폐 6개 (사용자 승인)
    for (const [c, u, v, ph] of TITLE_CURS) {
      const im = UI.img['item/' + c]; if (!im || !im.naturalWidth) continue;
      const bob = reduceMotion ? 0 : Math.sin(t * 1.6 + ph) * 6, rot = reduceMotion ? 0 : Math.sin(t * 1.1 + ph) * .08, w = 64, h = w * im.naturalHeight / im.naturalWidth, cx = VW * u, cy = VH * v + bob;
      const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, 52); g.addColorStop(0, 'rgba(255,209,102,.35)'); g.addColorStop(1, 'rgba(255,209,102,0)'); ctx.fillStyle = g; ctx.fillRect(cx - 56, cy - 56, 112, 112);
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot); ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 10; ctx.drawImage(im, -w / 2, -h / 2, w, h); ctx.restore();
      if (!reduceMotion) { const q = (t * .7 + ph) % 1; ctx.globalAlpha = Math.sin(q * Math.PI); UI.I.star(cx + w * .35, cy - h * .4, 12, '#FFF6D6'); ctx.globalAlpha = 1; }
    }
    const sh = ctx.createRadialGradient(VW / 2, VH * .26, 20, VW / 2, VH * .26, 300); sh.addColorStop(0, 'rgba(10,8,6,.55)'); sh.addColorStop(1, 'rgba(10,8,6,0)'); ctx.fillStyle = sh; ctx.fillRect(0, 0, VW, VH * .6);
    // 장수 4명: 더미 위에 서요 (판마다 무작위)
    if (!G.titleHeroes.length) { const pool = COUNTRIES.map(c => c.key).sort(() => fxRand() - .5); G.titleHeroes = pool.slice(0, 4); }
    (hasBg ? [[.09, .86], [.23, .80], [.77, .80], [.91, .86]] : [[.1, .93], [.24, .86], [.76, .86], [.9, .93]]).forEach(([u, f], i) => UI.hero(G.titleHeroes[i], VW * u, VH * f, 150, { flip: i >= 2, sy: reduceMotion ? 1 : 1 + Math.sin(t * 2.2 + i * 1.7) * .015 }));
    // 게임 이름 (GDD 5-1-10, 사용자 2026-12-08 "영어로"): 모든 언어에서 영어 하나
    const title = 'A World Where Only the Strong Survive Ⅱ';
    ctx.save(); ctx.shadowColor = 'rgba(217,174,79,.7)'; ctx.shadowBlur = 14;
    UI.para(title, VW / 2, VH * .25, 30, COL.fg, Math.min(420, VW * .45), 36, 800); ctx.restore();
    const pr = 44 * (1 + (reduceMotion ? 0 : Math.sin(G.t * 3) * .03));
    UI.btnMain('start', VW / 2, VH * .66, pr, 'play');
    UI.btnSub('sound', VW * .93, VH * .1, 44, 'speaker', !settings.sound);
  }

  function drawModeSelect() {
    const modes = ['human', 'ai', 'teamHuman', 'teamAi'];
    const w = Math.min(172, VW * .19), gap = Math.min(14, VW * .015);
    const h = Math.min(236, VH * .60), top = VH * .25;
    UI.txt(t_('mode.title'), VW / 2, VH * .13, 28, COL.fg, 'center', 800);
    const safe = safeArea();
    UI.btnSub('back', Math.max(VW * .06, safe.l + 22), Math.max(VH * .08, safe.t + 22), 44, 'back');
    UI.btnSub('sound', Math.min(VW * .93, VW - safe.r - 22), Math.max(VH * .08, safe.t + 22), 44, 'speaker', !settings.sound);
    modes.forEach((mode, i) => {
      const enabled = i === 1 || i === 3, team = i >= 2, square = i % 2 === 1;
      const x = (VW - 4 * w - 3 * gap) / 2 + i * (w + gap), cx = x + w / 2;
      const focus = enabled && mode === (G.modeFocus || 'ai');   // 키보드로 고른 카드
      UI.rr(x, top, w, h, 12, enabled ? COL.btn2 : '#18161A', focus ? '#FFD166' : enabled ? '#8C6B32' : '#63594D', focus ? 4 : enabled ? 2 : 1);
      ctx.save();
      if (!enabled) ctx.globalAlpha = .55;
      const size = Math.min(w * .18, h * .18);
      for (const side of [-1, 1]) {
        const color = side < 0 ? '#4C9BE8' : '#F08A3C';
        for (let n = 0; n < (team ? 2 : 1); n++) {
          const px = cx + side * (w * .19 + n * size * .65), py = top + h * .37 - n * size * .5;
          UI.rr(px - size * .53, py + size * .20, size * 1.06, size * .63, size * .22, color);
          if (square) UI.rr(px - size * .36, py - size * .63, size * .72, size * .72, 3, color);
          else UI.circ(px, py - size * .26, size * .37, color);
        }
      }
      ctx.restore();
      UI.txt(t_('mode.' + mode), cx, top + h * .68, 20, COL.fg, 'center', 800, w - 12);
      if (enabled) UI.hit('mode:' + mode, x, top, w, h);
      else UI.txt(t_('mode.soon'), cx, top + h * .84, 13, '#C6B8A4', 'center', 600, w - 12);
    });
  }

  // 팀전 설정 (GDD 2-5): 인원 2대2/3대3 · 동시/교대 — 고른 칸은 금테
  function drawTeamSetup() {
    const s = G.setup, safe = safeArea();
    UI.btnSub('back', Math.max(VW * .06, safe.l + 22), Math.max(VH * .08, safe.t + 22), 44, 'back');
    UI.txt(t_('team.title'), VW / 2, VH * .13, 28, COL.fg, 'center', 800);
    const rows = [
      ['team.size', [['team:size:2', '2 vs 2', s.size === 2], ['team:size:3', '3 vs 3', s.size === 3]]],
      ['team.style', [['team:style:sim', t_('team.sim'), s.style === 'sim'], ['team:style:alt', t_('team.alt'), s.style === 'alt']]],
    ];
    const w = Math.min(190, VW * .22), h = 52, gap = 16;
    rows.forEach(([label, opts], r) => {
      const y = VH * (.30 + r * .24);
      UI.txt(t_(label), VW / 2, y, 15, '#C6B8A4', 'center', 700);
      opts.forEach(([id, text, on], i) => {
        const x = VW / 2 + (i === 0 ? -w - gap / 2 : gap / 2);
        UI.rr(x, y + 14, w, h, 10, on ? COL.btn2 : '#18161A', on ? '#FFD166' : '#63594D', on ? 3 : 1);
        UI.txt(text, x + w / 2, y + 14 + h / 2, 18, on ? COL.fg : '#C6B8A4', 'center', 800, w - 12);
        UI.hit(id, x, y + 14, w, h);
      });
    });
    UI.txt(t_('team.temp'), VW / 2, VH * .78, 12, '#C6B8A4', 'center', 600, VW * .8);
    UI.btnWide('team:next', VW / 2, VH * .88, 220, 44, 'play', t_('team.next'), 'main');
  }

  const MAP_CARD_W = 150, MAP_CARD_STEP = 162;
  const mapRowY = () => (VH - 200) / 2;
  const mapRowW = () => VW * .90;
  const mapMaxScroll = () => Math.max(0, (COUNTRIES.length - 1) * MAP_CARD_STEP + MAP_CARD_W - mapRowW());
  function focusMap(index) {
    G.mapFocus = clamp(index, 0, COUNTRIES.length - 1);
    G.mapScroll = clamp(G.mapFocus * MAP_CARD_STEP + (MAP_CARD_W - mapRowW()) / 2, 0, mapMaxScroll());
  }

  function drawMapSelect() {
    const left = VW * .05, top = mapRowY(), width = mapRowW();
    const safe = safeArea(), seconds = Math.max(0, Math.ceil((G.mapDeadline - performance.now()) / 1000));
    UI.btnSub('back', Math.max(VW * .06, safe.l + 22), Math.max(VH * .08, safe.t + 22), 44, 'back');
    UI.txt(t_('map.title'), VW / 2, VH * .08, 24, COL.fg, 'center', 800);
    UI.txt(String(seconds), VW / 2, VH * .17, 20, COL.glow, 'center', 800);
    G.mapScroll = clamp(G.mapScroll, 0, mapMaxScroll());
    ctx.save();
    ctx.beginPath(); ctx.rect(left, top, width, 200); ctx.clip();
    COUNTRIES.forEach((c, i) => {
      const x = left + i * MAP_CARD_STEP - G.mapScroll;
      if (x >= left + width || x + MAP_CARD_W <= left) return;
      const focus = G.mapFocus === i, cx = x + MAP_CARD_W / 2;
      UI.rr(x + 2, top + 2, MAP_CARD_W - 4, 196, 9, '#18161A', focus ? '#FFD166' : '#8C6B32', focus ? 3 : 1);
      const key = 'map/' + c.key;
      const image = UI.img[key];
      UI.rr(x + 7, top + 8, 136, 118, 5, '#302E2C');
      if (image?.naturalWidth) {
        const scale = Math.min(136 / image.naturalWidth, 118 / image.naturalHeight);
        const w = image.naturalWidth * scale, h = image.naturalHeight * scale;
        UI.draw(key, cx - w / 2, top + 67 - h / 2, w, h);
      } else UI.flag(c.iso, cx - 23, top + 50, 46, 30);
      ctx.drawImage(placeholderStructure('pillar', 0).image, x + 10, top + 102, 20, 20);
      ctx.drawImage(placeholderStructure('crate', 0).image, x + 30, top + 102, 20, 20);
      const ko = I18N.lang === 'ko';
      UI.para(ko ? c.mapKo : c.mapEn, cx, top + 150, 15, COL.fg, 132, 17, 800);
      UI.txt(ko ? c.ko : c.en, cx, top + 183, 12, '#C6B8A4', 'center', 600, 132);
      const start = Math.max(left, x);
      UI.hit('map:' + i, start, top, Math.min(left + width, x + MAP_CARD_W) - start, 200);
    });
    ctx.restore();
    const max = mapMaxScroll();
    if (max > 0) {
      const thumb = width * width / (max + width);
      UI.rr(left, top + 211, width, 5, 2, '#302E2C');
      UI.rr(left + (width - thumb) * G.mapScroll / max, top + 211, thumb, 5, 2, '#8C6B32');
    }
  }

  // 나라 고르기
  const CARD = { w: 76, h: 64, gap: 14, cols: 5 };
  const selArea = () => ({ x: VW * .06, y: VH * .2, w: VW * .54, h: VH * .75 });
  const selMaxScroll = () => Math.max(0, Math.ceil(COUNTRIES.length / CARD.cols) * (CARD.h + CARD.gap) - CARD.gap - selArea().h + 6);
  function scrollToSel() {
    const row = Math.floor(G.sel / CARD.cols), top = row * (CARD.h + CARD.gap), a = selArea();
    if (top < G.selScroll) G.selScroll = top;
    if (top + CARD.h > G.selScroll + a.h) G.selScroll = top + CARD.h - a.h + 4;
    G.selScroll = clamp(G.selScroll, 0, selMaxScroll());
  }
  function drawSelect() {
    UI.btnSub('back', VW * .08, VH * .11, 44, 'back');
    UI.txt(t_('duel.select'), VW * .14, VH * .09, 18, COL.fg, 'left', 800);
    UI.txt(t_('ui.08'), VW * .14, VH * .143, 12, COL.muted, 'left', 600);
    const a = selArea(), gx = (a.w - CARD.cols * CARD.w) / (CARD.cols - 1);
    ctx.save(); ctx.beginPath(); ctx.rect(a.x - 4, a.y - 4, a.w + 8, a.h + 8); ctx.clip();
    COUNTRIES.forEach((c, i) => {
      const col = i % CARD.cols, row = Math.floor(i / CARD.cols);
      const x = a.x + col * (CARD.w + gx), y = a.y + row * (CARD.h + CARD.gap) - G.selScroll;
      if (y > a.y + a.h || y + CARD.h < a.y) return;
      UI.rr(x, y, CARD.w, CARD.h, 8, '#1E1C1F', i === G.sel ? COL.glow : COL.frame, i === G.sel ? 3 : 1.5);
      // 장수 위쪽 절반(투구·상체)을 같은 비율로 잘라 넣어요
      const im = UI.img['hero/' + c.key];
      if (im && im.naturalWidth) { ctx.save(); ctx.beginPath(); ctx.roundRect(x + 2, y + 2, CARD.w - 4, CARD.h - 4, 6); ctx.clip(); const s = (CARD.w - 4) / (im.naturalWidth * .62); ctx.drawImage(im, im.naturalWidth * .19, 0, im.naturalWidth * .62, im.naturalHeight * .52, x + 2, y + 2, CARD.w - 4, im.naturalHeight * .52 * s); ctx.restore(); }
      UI.flag(c.iso, x + 5, y + CARD.h - 15, 14, 10);
      UI.rr(x + CARD.w - 30, y + CARD.h - 17, 26, 13, 4, 'rgba(15,17,22,.8)');
      UI.txt('#' + c.rank, x + CARD.w - 17, y + CARD.h - 10.5, 9.5, COL.fg, 'center', 700);
      if (y + CARD.h > a.y && y < a.y + a.h) UI.hit('card:' + i, x, Math.max(y, a.y), CARD.w, Math.min(y + CARD.h, a.y + a.h) - Math.max(y, a.y));
    });
    ctx.restore();
    // 스크롤 막대
    const ms = selMaxScroll(); if (ms > 0) { const th = a.h * a.h / (a.h + ms); UI.rr(a.x + a.w + 8, a.y + (a.h - th) * G.selScroll / ms, 4, th, 2, 'rgba(242,227,198,.3)'); }

    // 정보 패널
    const c = COUNTRIES[G.sel], st = duelStats(c), px = VW * .63, pw = VW * .31, cx = px + pw / 2;
    UI.panel(px, VH * .05, pw, VH * .9);
    ctx.save(); ctx.globalAlpha = .9; ctx.fillStyle = 'rgba(255,209,102,.4)'; ctx.beginPath(); ctx.ellipse(cx, VH * .05 + 118, 34, 8, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    UI.hero(c.key, cx, VH * .05 + 118, 108, { sy: reduceMotion ? 1 : 1 + Math.sin(G.t * 2.2) * .015 });
    UI.flag(c.iso, cx - 70, VH * .05 + 130, 22, 15);
    UI.txt(I18N.countryName(c), cx + 12, VH * .05 + 138, 20, COL.fg, 'center', 800, pw - 70);
    UI.txt(`#${c.rank}`, cx, VH * .05 + 162, 17, COL.gold, 'center', 800);   // 시작 돈 가림 (GDD 0-13)
    const bars = [['heart', Math.round(st.hp), st.F / DUEL.POWER.first, COL.red],
      ['sword', st.melee.toFixed(1), st.F / DUEL.POWER.first, COL.fg],
      ['speed', Math.round(st.speed), st.S / DUEL.SPEED.first, COL.fg], ['bolt', DUEL.skillUses, 1, COL.glow]];
    bars.forEach(([ic, v, f, icc], i) => {
      const y = VH * .05 + 186 + i * 17;
      UI.I[ic](px + 22, y, 14, icc); UI.bar(px + 36, y - 4, pw - 84, 8, f, COL.glow); UI.txt(String(v), px + pw - 14, y, 11, COL.fg, 'right', 700);
    });
    const no = String(c.no).padStart(2, '0');
    for (const n of [1, 2]) {
      const key = 'lore.pick.' + no + '.' + n;
      const lore = I18N.t(key);
      if (lore !== key && lore.trim()) UI.txt(n + '. ' + lore, cx, VH * .05 + 251 + n * 13, 11, COL.muted, 'center', 600, pw - 18);
    }
    UI.btnWide('confirm', cx, VH * .95 - 32, Math.min(160, pw - 20), 44, 'play', t_('ui.01'), 'main');
  }

  // ---- 2.5D (B안, 사용자 "b안"): 바닥·벽·문은 3D, 장수·외계인·화폐는 판(빌보드), 효과·HUD는 2D를 원근에 맞춰 위에 겹쳐요 ----
  const HERO_BOX = { l: 80, t: 104, w: 160, h: 144, k: 2 };          // 장수 판: 발 기준 왼쪽 80 · 위 104 (무기 포함) · 2배 해상도
  const GROUND_BOX = { w: 76, h: 30, k: 2, stretch: 2.1 };           // 발밑 빛·화폐 고리 (2D 납작 타원을 바닥에 맞게 세로로 늘려요)
  const FX_H0 = { gunHit: 20, melee: 26, death: 22, core: 20, hit: 20, muzzle: 24, splash: 24, ring: 20, groundRing: 0, ghost: 0, skill: 0, jumpLand: 0 };   // 효과가 뜨는 높이 (바닥에서)
  const fighterArt = [];
  const mkCv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  // 캔버스를 비우고 (cx, cy) 가 가운데 오게 해서 그려요
  function paintBox(cv2, k, ox, oy, cx, cy, fn) {
    const c = cv2.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv2.width, cv2.height);
    c.setTransform(k, 0, 0, k, ox * k, oy * k); c.translate(-cx, -cy);
    paintTo(c, fn);
  }
  let shakeX = 0, shakeY = 0;
  function updateShake() {
    let sx = 0, sy = 0;
    if (settings.shake) {
      let shake = G.shake / 2;
      if (!reduceMotion) {
        for (let i = 0; i < G.fx.length; i++) {
          const effect = G.fx[i];
          if (effect.type === 'skillShake') shake = Math.max(shake, effect.amount);
        }
      }
      if (shake > 0) { sx = (fxRand() * 2 - 1) * shake; sy = (fxRand() * 2 - 1) * shake; }
      if (G.kick && (!reduceMotion || G.kick.amount == null)) {
        const { x, y, t, amount } = G.kick;
        const k = amount != null ? Math.max(0, 1 - t / .10)
          : t < .018 ? t / .018 : Math.max(0, 1 - (t - .018) / .08);
        sx += x * (amount ?? 2) * k; sy += y * (amount ?? 2) * k;
      }
    }
    shakeX = sx; shakeY = sy;
  }
  const structureTextures = new Map();
  const STRUCTURE_HEIGHT = 72;

  function placeholderStructure(kind, stage) {
    const key = kind + '-' + stage;
    if (structureTextures.has(key)) return structureTextures.get(key);
    const canvas = mkCv(144, 144), c = canvas.getContext('2d');
    const pillar = kind === 'pillar';
    const face = pillar ? '#858f98' : '#98683d';
    const side = pillar ? '#555e68' : '#694325';
    const top = pillar ? '#aab4b9' : '#bc8a52';
    const polygon = (color, points) => {
      c.fillStyle = color;
      c.beginPath();
      for (const [x, y] of points) c.lineTo(x, y);
      c.closePath();
      c.fill();
    };
    if (stage === 3) {
      polygon(face, [[28, 137], [36, 113], [58, 121], [63, 144]]);
      polygon(side, [[81, 126], [99, 107], [119, 120], [108, 139]]);
      polygon(top, [[56, 90], [74, 74], [85, 94], [70, 101]]);
    } else {
      const l = pillar ? 23 : 10, r = pillar ? 116 : 134;
      const head = stage === 2 ? 31 : pillar ? 2 : 9;
      polygon(side, [[85, head + 17], [r, head], [r, 122], [85, 142]]);
      polygon(face, [[l, head + 8], [85, head + 17], [85, 142], [l, 132]]);
      polygon(top, [[l, head + 8], [l + 48, head], [r, head], [85, head + 17]]);
      if (pillar) {
        c.fillStyle = '#626c74';
        c.fillRect(l + 10, head + 25, 4, 87 - head);
        c.fillRect(68, head + 24, 5, 95 - head);
        polygon(side, [[l - 6, 124], [84, 135], [r + 5, 117], [r + 5, 129], [84, 144], [l - 6, 135]]);
      } else {
        c.strokeStyle = side;
        c.lineWidth = 5;
        for (const y of [57, 88, 119]) {
          c.beginPath(); c.moveTo(l, y); c.lineTo(85, y + 9); c.lineTo(r, y - 12); c.stroke();
        }
        polygon(top, [[15, 116], [68, head + 20], [81, head + 23], [23, 131]]);
      }
      if (stage) {
        c.strokeStyle = '#352c2a'; c.lineWidth = stage === 2 ? 6 : 3;
        c.beginPath(); c.moveTo(53, head + 12); c.lineTo(48, 60); c.lineTo(64, 78);
        c.lineTo(55, 88); c.lineTo(69, 114); c.stroke();
        if (stage === 2) polygon(side, [[86, head + 17], [105, head + 10], [92, 66], [77, 53]]);
      }
    }
    const texture = R3D.canvasTex(canvas);
    structureTextures.set(key, texture);
    return texture;
  }

  function drawStructure(s) {
    if (s.dead && s.collapse <= 0) return;
    const name = 'struct/' + s.kind, flash = settings.flash && s.flash > 0;
    const tex = R3D.cellTex(name, flash ? 'white' : null, 4, s.stage) ??
      placeholderStructure(s.kind, s.stage);
    const alpha = s.dead ? s.collapse / .4 : 1;
    R3D.blob(s.x, s.y, 44, .65 * alpha);
    R3D.sprite(tex, s.x, s.y, STRUCTURE_HEIGHT, { alpha }, { depth: true });
    if (flash && !UI.img[name]?.naturalWidth) {
      const canvas = tex.image, key = s.kind + '-white-' + s.stage;
      let white = structureTextures.get(key);
      if (!white) {
        const mask = mkCv(canvas.width, canvas.height);
        UI.blit(mask.getContext('2d'), canvas, 0, 0, canvas.width, canvas.height,
          0, 0, canvas.width, canvas.height, { white: true });
        white = R3D.canvasTex(mask);
        structureTextures.set(key, white);
      }
      R3D.sprite(white, s.x, s.y, STRUCTURE_HEIGHT, { alpha }, { orderOffset: .01, shadow: false, depth: true });
    }
  }

  function structureHides(h) {
    const p = R3D.proj(h.x, h.y);
    const x = p.x, bodyY = p.y - (28 * heroScale() + fighterLift(h)) * p.s;
    for (const s of G.structures) {
      if (s.dead || s.y <= h.y) continue;
      const wall = R3D.proj(s.x, s.y);
      const halfWidth = (s.kind === 'pillar' ? 24 : 29) * wall.s;
      if (Math.abs(x - wall.x) < halfWidth && bodyY < wall.y &&
          bodyY > wall.y - (s.stage === 2 ? 57 : STRUCTURE_HEIGHT) * wall.s) return true;
    }
    return false;
  }

  function fighterOutline(art, color) {
    if (!art.outlineTex) {
      art.outlineCv = mkCv(art.heroCv.width, art.heroCv.height);
      art.outlineTex = R3D.canvasTex(art.outlineCv);
    }
    const canvas = art.outlineCv, c = canvas.getContext('2d'), body = art.heroCv;
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.drawImage(body, -3, 0); c.drawImage(body, 3, 0);
    c.drawImage(body, 0, -3); c.drawImage(body, 0, 3);
    c.globalCompositeOperation = 'source-in';
    c.fillStyle = color;
    c.fillRect(0, 0, canvas.width, canvas.height);
    c.globalCompositeOperation = 'destination-out';
    c.drawImage(body, 0, 0);
    c.globalCompositeOperation = 'source-over';
    art.outlineTex.needsUpdate = true;
    return art.outlineTex;
  }

  // 장수마다 발밑과 몸 판의 캔버스가 따로 필요해요.
  function drawFighter(h = G.hero, slot = 0) {
    const hidden = h.covered;
    const GB = GROUND_BOX;
    let art = fighterArt[slot];
    if (!art) {
      const heroCv = mkCv(HERO_BOX.w * HERO_BOX.k, HERO_BOX.h * HERO_BOX.k), groundCv = mkCv(GB.w * GB.k, GB.h * GB.k);
      art = fighterArt[slot] = { heroCv, groundCv, heroTex: R3D.canvasTex(heroCv), groundTex: R3D.canvasTex(groundCv) };
    }
    const { heroCv, heroTex, groundCv, groundTex } = art;
    paintBox(groundCv, GB.k, GB.w / 2, GB.h / 2, h.x, h.y, () => heroGround(h));
    groundTex.needsUpdate = true;
    if (!hidden) R3D.decal(groundTex, h.x, h.y, GB.w, GB.h * GB.stretch, { order: 45 });
    const turtle = turtlePose(h), cannon = h.dead ? null : h.skillBattery?.mount();
    const eagle = eagleRidePose(h);
    const dashRide = dashRidePose(h);
    const mount = eagle || (dashRide?.name ? dashRide : null);
    const ride = mount || (turtle?.riding ? turtle : cannon || heroBodyRide(h));
    if (!hidden && !ride) R3D.blob(h.x, h.y, 17 * heroScale(), .6);
    if (turtle) withCleanLayer('korea-1', 'body', () => drawTurtleArt(turtle));
    withCleanLayer(h.heroSkill?.source?.id, 'auraBack', () => drawSkillAura(h, false, ride));
    if (mount) {
      R3D.blob(mount.x, mount.y, 28, .4 * (1 - mount.lift / 200));
      addSceneBodyBounds(mount.x, mount.y, mount.lift, mount.size, mount.down);
      skillSheet(mount.name, null, 6, mount.frame, mount.x, mount.y + mount.down, mount.size, 1,
        { ground: mount.y, base: true, add: false, flip: mount.side < 0, lift: mount.lift, scene: true, renderOrder: SCENE_ORDER.mount });
    }
    if (mount && !mount.mounting) heroBodyPose(false, true, false, h);
    else {
      const hop = mount?.hop ?? dashRide?.hop ?? eagleHop(h);
      const bodyRide = mount ? null : ride;
      paintBox(heroCv, HERO_BOX.k, HERO_BOX.l, HERO_BOX.t, bodyRide?.riderX ?? h.x, bodyRide?.riderY ?? h.y, () => heroBody(bodyRide, hop != null, h));
      heroTex.needsUpdate = true;
      const size = heroScale(), hitMotion = fighterMotionOffset(h);
      const recoil = h.skillRecoil;
      const age = recoil ? skillImpactDt(0, G.combatT - recoil.start, recoil.beat) / .22 : 1;
      const push = age < 1 && !reduceMotion ? Math.sin(Math.PI * age) : 0;
      R3D.sprite(hidden ? fighterOutline(art, fighterColor(h)) : heroTex, bodyRide?.riderX ?? h.x, bodyRide?.y ?? h.y, HERO_BOX.h * size, {
        ox: hitMotion.x + (recoil?.x || 0) * push,
        oy: bodyRide ? bodyRide.riderY - bodyRide.y : -(hop ?? heroWaveLift(h)) - fighterLift(h) - hitMotion.lift
      }, {
          aspect: HERO_BOX.w / HERO_BOX.h, below: (HERO_BOX.h - HERO_BOX.t) * size,
          shadow: !hidden && !ride && !(h.dead && G.scene !== 'ending'), orderOffset: ride ? .01 : 0,
          top: hidden,
          renderOrder: hidden ? 100 + FIELD.H + 1 : h.heroSkill?.source && cleanTime - h.heroSkill.source.sceneStart < SCENE_SKILL.auraEnd + SCENE_SKILL.auraFade
            ? SCENE_ORDER.hero : undefined,
        });
    }
    if (turtle) withCleanLayer('korea-1', 'auraFront', () => drawTurtleArt(turtle, true));
    withCleanLayer(h.heroSkill?.source?.id, 'auraFront', () => drawSkillAura(h, true, ride));
    if (!hidden) drawInvulnShield(h, ride);
  }

  function drawField(dt) {
    const fb = fieldBox;
    sceneBodyBounds.length = 0;
    elemCoatSpots.length = 0;
    sceneFlightPrev = sceneFlightDrawn; sceneFlightDrawn = new Set();   // 주인공 판정은 그리는 순서 때문에 앞 프레임 것도 봐요
    if (!R3D.begin()) { ctx.fillStyle = COL.side; ctx.fillRect(0, 0, VW, VH); return; }
    const me = G.fighters[0];
    const player = !me.dead || !isTeamMatch() ? me : G.fighters.find(f => f.team === me.team && !f.dead) || me;   // 팀전에서 내가 쓰러지면 살아 있는 아군을 따라가요
    updateShake();
    roomRenderer.follow(inRoom(player.x), inRoom(player.y), dt, inRoom(shakeX), inRoom(shakeY));
    updateMouseGround();
    if (aim) {
      if (performance.now() / 1000 - aim.t0 >= AIM_HOLD) aim.drag = true;
      if (aim.drag) aim.t = aimPoint(aim);
    }
    for (const s of G.structures) drawStructure(s);
    for (const item of G.items) {
      const texture = R3D.tex('item/' + item.cur);
      R3D.blob(item.x, item.y, ITEM_RADIUS, .42);
      R3D.sprite(texture, item.x, item.y, 25, {}, { lift: 4, depth: true });
    }
    let slot = 0;
    for (const f of G.fighters) withFighter(f, () => {
      f.covered = structureHides(f);
      drawFighter(f, slot++);
      if (f.covered) return;
      drawStatuses(f);
      drawZoneFoot(f);
      drawKoreaBurn(f, fighterLift(f));
      if (f.skillAfter) drawSkillAfter(f, f.x, f.y, fighterLift(f));
    });
    for (const s of G.shots) if (!s.skill) R3D.blob(s.x, s.y, 7, .3);
    for (const s of G.eshots) R3D.blob(s.x, s.y, 5, .28);
    // 2D 겹치기: 바닥 점(x, fy)의 원근 자리·크기에 맞춰 기존 2D 그리기를 그대로 써요
    ctx.save(); ctx.translate(fb.x, fb.y); ctx.scale(fb.s, fb.s);
    R3D.clipArena(ctx);
    const at = (x, fy, fn) => { const p = R3D.proj(x, fy); ctx.save(); ctx.translate(p.x, p.y); ctx.scale(p.s, p.s); ctx.translate(-x, -fy); fn(); ctx.restore(); };
    for (const e of G.fx) {
      const k = e.t / e.life;
      if (e.t < 0 || e.kind === 'corpse' || e.type === 'skillShake' || e.type === 'motion' || e.type === 'batteryImpact' || hidesBasicEffect(e)) continue;
      if (e.clean && !cleanVisible(e.clean)) continue;
      const id = e.cleanId ?? e.source?.id;
      withCleanLayer(id, 'act', () => drawFieldEffect(e, k));
    }

    function drawFieldEffect(e, k) {
      if (e.type === 'alienImpact') {
        if (settings.flash) drawImpactSpark(e.x, e.y, e.height, e.t, e.angle,
          SKILL_COL[e.owner.country.key]?.[e.source?.n - 1]?.[1], e.size);
        return;
      }
      if (['skillTrace', 'skillContact', 'skillBurst'].includes(e.type)) return drawSkillImpact(e);
      if (e.type?.startsWith('korea')) { drawKoreaFloor(e); return drawKoreaEffect(e); }
      if (e.type === 'flight') return drawLaunchedSkill(e, k);
      if (e.type === 'art' && (['front', 'orbit', 'trail'].includes(e.mode) || (e.seqDash && skillSequence(e.img)))) { const h = e.owner ?? G.hero; return at(h.x, h.y, () => drawRepresentative(e, h)); }
      if (e.type === 'aimFlash' || e.kind === 'groundRing') {
        const size = e.r ? e.r * 2 : 16 + 32 * k;
        R3D.decal(zoneMark(e.r ? '#d3d3c5' : '#cbb794'), e.x, e.y, size, size,
          { alpha: .75 * (1 - k), order: 95, effect: true });
        return;
      }
      const clipFx = e.kind === 'ghost';
      if (clipFx) {
        ctx.save();
        R3D.clipArena(ctx);
      }
      const h0 = e.h0 != null ? e.h0 : (FX_H0[e.kind] || 0);
      at(e.anchorX ?? e.x, e.y + h0, () => {
        if (e.kind === 'melee') FX.drawMeleeAny(e.m, e.x, e.y, e.a, k);
        else if (e.kind === 'death') { if (settings.flash) FX.sheet('death', k, e.x, e.y, 0, e.size, .8, e.green); }
        else if (e.kind === 'core') { if (settings.flash) drawCore(e); }
        else if (e.kind === 'muzzle') { const bi = bulletImg(e.key); if (bi && e.t < .05) FX.cell(bi, 4, 0, e.x, e.y, e.a, 48); FX.muzzle(ctx, e.x, e.y, e.a, e.t, e.key, !!bi); }   // 총구 섬광 그림 48px (핀란드 연기는 코드)
      else if (e.kind === 'gunHit') { if (settings.flash) { const bi = bulletImg(e.key); if (bi) FX.cell(bi, 4, 3, e.x, e.y, e.dir, 56 * (1 + .3 * k), 1 - k); else FX.gunHit(ctx, e.x, e.y, k, e.key, e.dir); } }   // 튀김 56px, 1→1.3배로 커지며 사라짐
        else if (e.kind === 'hit') { if (settings.flash) FX.drawHitAny(e.x, e.y, k, e.col, e.dir || 0, e.big, e.green, e.alpha); }
        else if (e.kind === 'splash') FX.splash(ctx, e.x, e.y, k);
        else if (e.kind === 'ring') { ctx.globalAlpha = 1 - k; UI.circ(e.x, e.y, 14 + k * 60, null, COL.glow, 4); }
        else if (e.kind === 'skill') drawSkillFx(e);
        else if (e.kind === 'basic') drawBasicFx(e, k);
        else if (e.kind === 'ghost') drawGhost(e, k);
        else if (e.kind === 'jumpLand') drawJumpLand(e, k);
      });
      if (clipFx) ctx.restore();
    }
    drawSkills(at);
    for (const s of G.shots) {
      const lift = s.kind === 'sling' ? Math.sin(Math.min(1, s.age / (s.lob != null ? s.age + s.life : .5)) * Math.PI) * 22 : s.kind === 'quake' ? -22 : 0;   // 충격파는 바닥에
      if (s.skill) withCleanLayer(s.source?.id, 'act', () => drawSkillShot(s));
      else at(s.x, s.y, () => drawShotS(s, lift));
    }
    for (const p of G.parts) {
      if (p.z != null) {
        const q = R3D.proj(p.x, p.y, Math.max(0, p.z + p.t * 50 - p.t * p.t * 300));
        ctx.globalAlpha = 1 - p.t / p.life;
        ctx.fillStyle = p.color;
        ctx.fillRect(q.x, q.y, p.s * q.s, p.s * q.s);
        continue;
      }
      if (p.t < 0) continue;
      at(p.x, p.y + (p.h0 ?? 14), () => {
        ctx.globalAlpha = 1 - p.t / p.life;
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - p.s / 2, p.y - p.s / 2, p.s, p.s);
      });
    }
    ctx.restore();
    flushCleanLayers();
    ctx.save();
    R3D.clipEffectTop(ctx);
    drawElemCoats();
    ctx.restore();
    R3D.render(fb.x * U, fb.y * U, fb.w * fb.s * U, viewH * fb.s * U);
    if (G.hurtFlash > 0 && settings.flash) { ctx.strokeStyle = `rgba(255,90,95,${G.hurtFlash / .15 * .8})`; ctx.lineWidth = 10; ctx.strokeRect(fb.x + 5, fb.y + 5, fb.w * fb.s - 10, viewH * fb.s - 10); }
  }

  function heroGround(h = G.hero) {
    const rgb = h.team === 'A' ? '143,220,206' : '252,156,140';
    // 발밑: 금빛(돈 비율, 0.25~0.9) + 보는 방향 금빛 호
    if (invulnVisible(h) && !UI.img[INVULN_RING]?.naturalWidth) { const q = Math.min(1, h.boostT / BAL.SKILL_TIME), red = h.boostT <= .5; ctx.save(); ctx.lineCap = 'round';   // 무적 남은 시간 (style-guide C안): 발밑 고리가 12시부터 시계 방향으로 남은 만큼, 0.4초 남으면 빨강
      ctx.strokeStyle = 'rgba(201,206,214,.25)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(h.x, h.y, 22, 22 * .35, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = red ? '#FF6B6B' : '#C9CED6'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.ellipse(h.x, h.y, 22, 22 * .35, 0, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * q); ctx.stroke(); ctx.restore(); }
    { const ga = .55;
      ctx.save(); ctx.translate(h.x, h.y); ctx.scale(1, .32); ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 30); g.addColorStop(0, `rgba(${rgb},${ga * .75})`); g.addColorStop(.55, `rgba(${rgb},${ga * .35})`); g.addColorStop(1, `rgba(${rgb},0)`);
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 30, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
    const da = Math.atan2(h.dir.y, h.dir.x);
    ctx.strokeStyle = `rgba(${rgb},.65)`; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(h.x, h.y, 26, 9, 0, da - .35, da + .35); ctx.stroke();   // 보는 방향 호: 옅게·짧게 (디자인팀)
  }
  function heroBody(ride, hopping, h = G.hero) {
    const skillPose = skillPoseActive(h);
    // 연결 스킬의 판정은 기존 무기 끝 좌표를 계속 사용해요.
    if (skillPose || hopping) heroBodyPose(false, true, false, h);
    if (ride) {
      if (!skillPose) heroBodyPose(false, true, false, h);
      ctx.save();
      ctx.translate(ride.riderX - h.x, ride.riderY - h.y);
      heroBodyPose(skillPose, false, false, h);
      ctx.restore();
    } else heroBodyPose(skillPose, false, hopping, h);
  }

  function heroBodyPose(skillPose, tipOnly, hopping = false, h = G.hero) {
    const c = h.country, t = G.t;
    const castingInvuln = castInvulnerable(h);
    // 몸
    const ridingCannon = !!h.skillBattery?.mount();
    const cannonStill = h.cast?.k === 'cannon' || ridingCannon;
    let mo = { flip: h.dir.x < -0.05 };
    let frame = 0;
    if (h.dead && G.scene !== 'ending') { const k = Math.min(1, h.deadT / .6); mo.alpha = 1 - k * .5; mo.sy = 1 - k * .35; }
    else if (!skillPose && h.swing) {
      const s = h.swing, t1 = SWING.wind, t2 = t1 + SWING.strike, ca = Math.cos(s.ang), sa = Math.sin(s.ang);
      let lunge;
      if (FX.GUN[c.key]) { frame = s.t < .06 ? 5 : 6; lunge = s.t < .06 ? -1 * s.t / .06 : s.t < .11 ? -1 + 4 * (s.t - .06) / .05 : s.t < .23 ? 3 * (1 - (s.t - .11) / .12) : 0; }   // 총검: 내지를 때 몸 3px 앞으로
      else if (s.t < t1) { frame = 5; lunge = -3 * (s.t / t1); }
      else if (s.t < t2) { frame = 6; const k = (s.t - t1) / SWING.strike; lunge = -3 + 9 * (1 - Math.pow(1 - k, 3)); }
      else { frame = 6; lunge = 6 * (1 - (s.t - t2) / SWING.follow); }
      if (!reduceMotion) {
        mo.ox = ca * lunge; mo.oy = sa * lunge * .6;
        const squash = s.t >= t1 && s.t < t2 ? 1 : 0;
        mo.sx = 1 + .08 * squash; mo.sy = 1 - .06 * squash;
        mo.rot = (mo.flip ? -1 : 1) * (s.t < t1 ? -.1 : .14 * Math.max(0, lunge) / 6);
      }
    }
    else if (h.bowM && (!skillPose || h.bowM.skill) && !h.bowM.rel && !reduceMotion) { const k = Math.min(1, h.bowM.t / h.bowM.T); mo.ox = -Math.cos(h.bowM.ang) * k; frame = 5; }   // 활 당기는 동안 몸 1px 뒤로
    else if (!skillPose && h.throwM) { const p = throwPose(h), ca = Math.cos(h.throwM.ang), sa = Math.sin(h.throwM.ang); frame = p.ph === 'wind' ? 5 : 6; mo.ox = ca * p.lean; mo.oy = sa * p.lean * .6; mo.rot = p.rot; mo.sx = p.sx; mo.sy = p.sy; }   // 던지기: 몸 기울기·회전·늘였다 줄이기
    else if (!skillPose && h.atkT > 0 && FX.GUN[c.key]) { frame = 6; const e = G.combatT - (h.shotT == null ? -9 : h.shotT); if (!reduceMotion && e < .06) mo.ox = -Math.cos(h.aimShot || 0) * (1 - e / .06); }   // 총: 반동은 몸 1px 뒤로만, 기울지 않아요
    else if (!skillPose && h.atkT > 0) { frame = h.atkT > .14 ? 5 : 6; if (!reduceMotion) { mo.rot = (mo.flip ? -1 : 1) * .16 * Math.sin((1 - h.atkT / .22) * Math.PI); mo.sx = 1.04; mo.sy = 1.04; } }
    else if (!cannonStill && h.moving && !(h.cast && UI.img['pose/' + c.key]?.naturalWidth)) { frame = reduceMotion ? 0 : 1 + Math.floor(h.walkT * 8) % 4; if (!reduceMotion) { const p = Math.abs(Math.sin(h.walkT * 11)); mo.oy = -p * 2; mo.rot = clamp(h.dir.x * .1, -.12, .12); } }
    else if (!cannonStill && !reduceMotion) mo.sy = 1 + Math.sin(t * 2.2) * .015;
    if (!reduceMotion && h.heroSkill && (h.cast || h.barrage || h.dash)) {
      const age = G.combatT - h.heroSkill.start;
      const key = c.key, n = h.heroSkill.n;
      if (key === 'ireland' && n === 1) mo.ox = (mo.ox || 0) + Math.sin(age * Math.PI * 40) * 2;
      if (key === 'switzerland' && n === 2 && h.barrage && h.shotT != null) mo.ox = (mo.ox || 0) - Math.cos(h.barrage.ang) * 3 * clamp(1 - (G.combatT - h.shotT) / .06, 0, 1);
      if (h.dash && (h.dash.k === 'prints' || h.dash.k === 'leap')) {
        const degrees = { prints: 5, leap: 15 }[h.dash.k];
        const weight = h.dash.k === 'leap' ? Math.sin(Math.PI * h.dash.t / h.dash.dur) ** 4 : 1;
        mo.rot = (mo.rot || 0) + Math.cos(h.dash.a0) * degrees * D2R * weight;
      }
    }
    if (h.dash && h.dash.k === 'leap') mo.oy = (mo.oy || 0) - Math.sin(Math.PI * Math.min(1, h.dash.t / h.dash.dur)) * 70;   // 멕시코 1: 높이 뛰어올라요
    if (G.scene === 'ending' && G.ending.fell) { const k = Math.min(1, (G.ending.t - 3.6) / .18); mo.rot = (mo.flip ? -1 : 1) * k * Math.PI / 2; mo.oy = -k * 6; }
    if (h.inv > 0 && !h.dead && Math.floor(h.inv * 12) % 2 === 0) mo.alpha = .45;
    mo.castOutline = castingInvuln || (h.skillT > 0 && !(h.boostT > 0) && !h.dead);
    if (h.hitT > 0 && settings.flash) mo.white = true;
    const skill = h.heroSkill;
    const age = skill ? G.combatT - skill.start : Infinity;
    const stage = skill?.source?.id;
    if (!tipOnly && !h.dead && stage && STAGE_ART[stage] && age >= 0 && age < .6) {
      const name = stageArt(stage, 'hero');
      if (UI.img[name]?.naturalWidth) {
        const pose = { flip: Math.cos(skill.a) < 0, alpha: mo.alpha, white: mo.white, castOutline: mo.castOutline };
        const frame = Math.min(5, Math.floor(age / .1 + 1e-9));
        const height = 60 / .75, width = height * UI.img[name].naturalWidth / (6 * UI.img[name].naturalHeight);
        if (ELEM_COAT.skills[stage]) {
          const glow = elemCoatGlow(name, 6, frame, width, height, stage, false);
          const cy = 2.5 - height * (.5 - .03125);
          if (glow) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = pose.alpha ?? 1;
            ctx.translate(h.x, h.y + cy);
            if (pose.flip) ctx.scale(-1, 1);
            ctx.drawImage(glow.cv, -width * (.5 + glow.padX), -height * (.5 + glow.padY),
              width * (1 + 2 * glow.padX), height * (1 + 2 * glow.padY));
            ctx.restore();
          }
          const p = R3D.proj(h.x, h.y), scale = p.s * heroScale();
          elemCoatSpot(stage, p.x, p.y + cy * scale, width * scale, height * scale);
        }
        drawCastOutline(pose, () => UI.cellSprite(name, 6, frame, h.x, h.y + 2.5, height, pose));
        return;
      }
    }
    if (hopping) {
      Object.assign(mo, { ox: 0, oy: 0, rot: 0, sx: 1, sy: 1 });
      frame = 0;
    }
    const drewHero = drawHero8(h, c, mo, skillPose, tipOnly, cannonStill, hopping);
    if (tipOnly) return;
    if (!drewHero) {
      const upright = { ...mo, rot: G.scene === 'ending' && G.ending.fell ? mo.rot : 0 };
      drawCastOutline(upright, () => UI.frame(c.key, frame, h.x, h.y, 60, upright));
    }   // 8방향 그림이 없으면 예전 동작 시트
    if (h.hitT > 0 && !settings.flash) { ctx.strokeStyle = COL.red; ctx.lineWidth = 2; ctx.strokeRect(h.x - 16, h.y - 60, 32, 60); }
  }

  function drawCastOutline(mo, drawBody) {
    if (!mo.castOutline) return drawBody();
    ctx.save();
    if (UI.FILTER_OK && !mo.white) ctx.filter = 'drop-shadow(0 0 1px #fff)';
    else { ctx.shadowColor = '#fff'; ctx.shadowBlur = 1; }
    drawBody();
    ctx.restore();
  }

  // ---- 8방향 몸 + 무기 360도 (7차 그림, 사용자 결정 "8방향 그림 + 무기 360도") ----
  // 몸: 조준 각도를 8방향으로 나눠 5칸 중 하나(왼쪽은 뒤집기). 무기: 손 위치에서 조준 각도대로 돌려요
  const OCT = [[2, false], [1, false], [0, false], [1, true], [2, true], [3, true], [4, false], [3, false]]; // 오른쪽부터 시계 방향 (외계인용)
  // 장수 16방향 (사용자 결정 2026-11-26): 서기 시트 칸 수로 나라마다 고르기 — 9칸이면 16방향, 5칸이면 8방향
  // 칸 = 아래 0 → 오른쪽 → 위 (n−1), 왼쪽 반은 뒤집기. 그림이 나라별로 차례로 들어와도 안 깨져요
  const heroCols = key => { const im = UI.img['dir/' + key]; return im && im.naturalWidth && Math.round(im.naturalWidth / im.naturalHeight) >= 9 ? 9 : 5; };
  function heroDir(aim, h = G.hero) {
    const n = heroCols(h.country.key), N = 2 * (n - 1), st = 2 * Math.PI / N, o = ((Math.round(aim / st) % N) + N) % N, qa = o * st;   // 먼저 칸 각도로 맞춰요 (8방향은 예전 OCT와 똑같아요)
    const flip = Math.cos(qa) < -1e-6, a = flip ? Math.PI - qa : qa, ra = Math.atan2(Math.sin(a), Math.cos(a));
    return [Math.round((Math.PI / 2 - ra) / (Math.PI / (n - 1))), flip];
  }
  // 무기 길이 = 장수 키 × 0.68, 창류(창·할버드·기병창)만 × 0.85
  const wLen = c => (c.ranged === 'polearm' ? 0.85 : 0.68);   // 사용자 "ㅇㅇ 줄여": 한손 무기 0.65~0.7, 창·할버드·장창 0.85
  // 손 위치 (칸 128×128 좌표, 발 = (64,124)) · 칸마다 무기를 몸 앞/뒤 어디에 그릴지 (디자인팀 c8ed6d9)
  const HAND = [[47, 86, false], [86, 85, false], [64, 86, false], [82, 86, true], [88, 84, true]];   // ①아래 ②오른쪽아래 ③오른쪽 ④오른쪽위(뒤) ⑤위(뒤)
  // 16방향(9칸) 손 위치 · 디자인팀 192칸 측정(7b20357, style-guide "무기 붙이는 손 위치 — 16방향", 30개국 공통) → 128칸 좌표로 바꿔 써요
  const HAND9 = [[70, 129, 0], [72, 128, 0], [129, 128, 0], [80, 128, 0], [96, 129, 0], [113, 128, 1], [123, 129, 1], [120, 126, 1], [132, 126, 1]].map(([x, y, b]) => [x / 1.5, y / 1.5, !!b]);
  const handAt = (cell, h = G.hero) => (heroCols(h.country.key) === 9 ? HAND9 : HAND)[cell];
  const REST = 0.52;      // 쉴 때 무기 각도 = 보는 방향 + 아래로 30°
  const GUN_REST = 0.175; // 총은 쉴 때 아래로 10°만 (style-guide "총 모션", 사용자 "총검술 몰라?")
  const THROWN = k => FX.THROWN(k) || k === 'boomerang';
  const GUN_UP = 16;   // 손 자리(발 위 약 20)에서 16 위 = 발 위 36, 장수 키 60의 0.6 (사용자 "총을 어깨 높이로", 2026-11-26)
  const GUN_SC = 32 / 46;
  const GUN_IMG_LEN = 60 * .85;   // 미국·핀란드 총 그림 길이 = 장수 키 ×0.85 (EDDIE-10, 창류처럼)
  const gunImg = key => { const im = UI.img['weapon/' + key]; return im && im.naturalWidth ? im : null; };   // 코드 총 길이 46 → 32px (style-guide "미국 공격 고치기")
  function weaponAngle(h = G.hero, a, skillPose) {
    // 치기: 예비동작(뒤로) → 스윙(반대쪽까지) → 마무리(돌아옴). 찌르기는 각도 대신 앞뒤로 밀어요
    if (skillPose) return { a, push: 0 };
    const s = h.swing;
    if (FX.GUN[h.country.key]) {   // 미국·핀란드 총: 쏘기↔쉬기 각도를 0.15초 동안 부드럽게, 연사 중엔 쉬기로 안 돌아가요
      const tgt = s || h.rangedT > 0 || h.barrage ? 0 : 1, dtd = Math.min(.1, Math.max(0, G.combatT - (h.gunLast == null ? G.combatT : h.gunLast))); h.gunLast = G.combatT;
      h.gunK = h.gunK == null ? tgt : h.gunK + Math.sign(tgt - h.gunK) * Math.min(Math.abs(tgt - h.gunK), dtd / .15);
      if (!s) { const e = G.combatT - (h.shotT == null ? -9 : h.shotT); return { a: a + (Math.cos(a) >= 0 ? GUN_REST : -GUN_REST) * h.gunK, push: e < .06 ? -4 * (1 - e / .06) : 0 }; }   // 반동: 총 축 뒤로 4px, 0.06초 (위로 안 들려요)
      const p = s.t < .06 ? -4 * s.t / .06 : s.t < .11 ? -4 + 16 * (1 - Math.pow(1 - (s.t - .06) / .05, 3)) : s.t < .23 ? 12 * (1 - (s.t - .11) / .12) : 0;   // 총검: 0.06초 4px 당김 → 0.05초 12px 내지름 → 0.12초 복귀
      return { a: s.ang, push: p };
    }
    if (!s) return { a: h.rangedT > 0 ? a : a + (Math.cos(a) >= 0 ? REST : -REST), push: 0 };   // 쉴 때는 30° 아래로
    const mk = h.country.melee, side = Math.cos(s.ang) >= 0 ? 1 : -1, t1 = SWING.wind, t2 = t1 + SWING.strike;
    const ease = k => 1 - Math.pow(1 - k, 3);
    if (mk === 'thrust' || mk === 'rapid') {
      const push = s.t < t1 ? -6 * s.t / t1 : s.t < t2 ? -6 + 20 * ease((s.t - t1) / SWING.strike) : 14 * (1 - (s.t - t2) / SWING.follow);
      return { a: s.ang, push };
    }
    const from = mk === 'smash' ? -1.7 : -1.15, to = mk === 'bigslash' ? 1.4 : mk === 'smash' ? .7 : 1.2;
    let off;
    if (s.t < t1) off = from * (s.t / t1);
    else if (s.t < t2) off = from + (to - from) * ease((s.t - t1) / SWING.strike);
    else off = to * (1 - (s.t - t2) / SWING.follow);
    if (mk === 'spin') off = s.t < t1 ? 0 : Math.min(1, (s.t - t1) / (SWING.strike + SWING.follow)) * Math.PI * 2;
    return { a: s.ang + off * side, push: 0 };
  }
  function drawWeapon(h, c, px, py, a, alpha) {
    const ranged = c.ranged, rangedImg = ranged === 'arrow' ? c.key + '-ranged' : ranged === 'sling' ? 'israel-ranged' : null;
    const skillPose = skillPoseActive(h);
    const len = 60 * wLen(c);
    ctx.save(); if (alpha != null) ctx.globalAlpha = alpha;
    // 활·투석기: 쏜 직후 잠깐 그 장비를 들어요
    if (ranged === 'arrow' && (skillPose ? h.bowM?.skill : h.rangedT > 0 || h.bowM)) { drawBow(h); ctx.restore(); return; }   // 한국: 몸 앞 14px 가슴 높이에 세워 들고 당겨요
    if (rangedImg && !skillPose && h.rangedT > 0) {
      const im = UI.img['weapon/' + rangedImg];
      if (im && im.naturalWidth) {
        const sc = (ranged === 'arrow' ? 56 : len) / 188;
        ctx.translate(px + (ranged === 'arrow' ? Math.cos(h.aimShot) * 8 : 0), py + (ranged === 'arrow' ? Math.sin(h.aimShot) * 6 : 0));   // 활은 몸 앞으로 내밀어 들어요
        if (ranged === 'arrow') { ctx.rotate(h.aimShot + Math.PI / 2); ctx.drawImage(im, -96 * sc, -80 * sc, 192 * sc, 160 * sc); }   // 활: 가운데가 중심, 시위가 장수 쪽
        else { ctx.rotate(h.aimShot); if (Math.cos(h.aimShot) < 0) ctx.scale(1, -1); ctx.drawImage(im, -4 * sc, -80 * sc, 192 * sc, 160 * sc); }
        ctx.restore(); return;
      }
    }
    // 던진 직후엔 손이 비어요 (무기가 날아가는 중)
    if (!skillPose && (THROW_ANIM[ranged] ? (h.handEmpty && !h.swing) : (THROWN(ranged) && h.rangedT > 0.12))) { ctx.restore(); return; }   // 던진 뒤엔 손이 비어요
    if (FX.GUN[c.key]) {
      const gim = gunImg(c.key);
      if (gim) {   // 총 그림: 어깨 높이, 손잡이 끝이 손 (그림 288×240 → 192×160 기준 (4,80))
        const sc = GUN_IMG_LEN / 192;
        ctx.translate(px - Math.cos(a) * 4, py - GUN_UP); ctx.rotate(a); if (Math.cos(a) < 0) ctx.scale(1, -1);
        ctx.drawImage(gim, -4 * sc, -80 * sc, 192 * sc, 160 * sc);
      } else FX.drawGun(c.key, px - Math.cos(a) * 4, py - GUN_UP, a, Math.cos(a) < 0, GUN_SC);
      ctx.restore(); return;
    }   // 어깨 높이(발 위 36) · 총검 포함 32px   // 미국·핀란드: 코드 총 (장수 키의 약 0.5배)
    const im = UI.img['weapon/' + c.key];
    if (im && im.naturalWidth) {
      const sc = len / 192;   // 그림 폭 192 → len
      ctx.translate(px, py); ctx.rotate(a); if (Math.cos(a) < 0) ctx.scale(1, -1);
      ctx.drawImage(im, -4 * sc, -80 * sc, 192 * sc, 160 * sc);   // 회전 중심 = 손잡이 끝 = 폭×0.0208, 높이×0.5 (192×160 기준 (4,80), 288×240이면 (6,120)) · 그리는 크기는 그림 크기와 무관
    }
    ctx.restore();
  }
  // ---- 한국 활 당기기 (style-guide "한국 활 당기기", 사용자 "지금 활 당기는거 안보여") ----
  // 활 그림(288×240 → 192 칸 기준): 활 등이 위(조준 쪽), 시위가 아래(장수 쪽). 양 끝 (±78, +24.7), 활 등 −25.3 (가운데 기준)
  const BOW = { H: 64, tipU: 78, tipV: 24.7, back: -25.3 };
  let bowNoStr = null;   // 그림에 그려진 곧은 시위를 지운 사본 (시위는 코드로 V자)
  function bowImg(h = G.hero) {
    const im = UI.img['weapon/' + h.country.key + '-ranged']; if (!im || !im.naturalWidth) return null;
    if (!bowNoStr || bowNoStr.src !== im) { const c = mkCv(im.naturalWidth, im.naturalHeight), x = c.getContext('2d'), k = im.naturalWidth / 288; x.drawImage(im, 0, 0); x.clearRect(52 * k, 150 * k, 184 * k, 12 * k); bowNoStr = { c, src: im }; }
    return bowNoStr.c;
  }
  function bowFrame(h, x = h.x, y = h.y) {   // 활 가운데 · 축 (u = 활 길이 방향, v = 장수 쪽) · 당김 · 크기
    const m = h.bowM, ang = m ? m.ang : (h.aimShot != null ? h.aimShot : Math.atan2(h.dir.y, h.dir.x)), ca = Math.cos(ang), sa = Math.sin(ang), sc = BOW.H / 192;
    let pull = 0, sx = 1, wob = 1, snapT = null;
    if (m && !m.rel) { const k = Math.min(1, m.t / m.T); pull = 10 * (1 - Math.pow(1 - k, 2)); sx = 1 - .1 * k; }
    else if (m && m.rel) { const e = m.t - m.T; pull = e < .03 ? 10 * (1 - e / .03) : 0; snapT = e; wob = e < .08 ? 1.08 - .08 * e / .08 : 1; }
    const cx = x + ca * 20, cy = y - 32 + sa * 20 * .6;   // 몸 앞 20px (디자인 "시위가 몸·얼굴을 가로지르지 않게")
    return { ang, ca, sa, sc, cx, cy, pull, sx, wob, snapT, u: { x: -sa, y: ca }, v: { x: -ca, y: -sa } };
  }
  const bowPt = (f, U, V) => ({ x: f.cx + f.u.x * U * f.wob + f.v.x * V, y: f.cy + f.u.y * U * f.wob + f.v.y * V });
  function drawBow(h = G.hero) {
    const f = bowFrame(h), im = bowImg(h), sc = f.sc;
    ctx.save(); ctx.translate(f.cx, f.cy); ctx.rotate(f.ang + Math.PI / 2); ctx.scale(f.wob, f.wob * f.sx);   // 당기면 가로(조준 축) 0.9배 · 놓으면 1.08 → 1
    if (im) ctx.drawImage(im, -96 * sc, -80 * sc, 192 * sc, 160 * sc); ctx.restore();
    const tipV = BOW.tipV * sc * f.sx, nock = bowPt(f, 0, tipV + f.pull), t1 = bowPt(f, -BOW.tipU * sc, tipV), t2 = bowPt(f, BOW.tipU * sc, tipV);
    ctx.save(); ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(t1.x, t1.y); ctx.lineTo(nock.x, nock.y); ctx.lineTo(t2.x, t2.y); ctx.stroke();   // 시위: 흰 1.5px 선 2개 (V자)
    const m = h.bowM;
    if (m?.skill && !m.rel) {
      drawProp(h.country.key + '-1', nock.x + f.ca * 24, nock.y + f.sa * 24, 0, m.ang, 1, false, true);
    } else if (m && !m.rel) {   // 시위에 걸린 화살 28px (촉이 활 앞으로)
      const hx = nock.x + f.ca * 28, hy = nock.y + f.sa * 28;
      ctx.strokeStyle = '#8A5A2B'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(nock.x, nock.y); ctx.lineTo(hx - f.ca * 5, hy - f.sa * 5); ctx.stroke();
      ctx.fillStyle = '#D9D2C5'; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx - f.ca * 7 - f.sa * 3.5, hy - f.sa * 7 + f.ca * 3.5); ctx.lineTo(hx - f.ca * 7 + f.sa * 3.5, hy - f.sa * 7 - f.ca * 3.5); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(nock.x - f.sa * 3, nock.y + f.ca * 3); ctx.lineTo(nock.x + f.ca * 6, nock.y + f.sa * 6); ctx.lineTo(nock.x + f.sa * 3, nock.y - f.ca * 3); ctx.stroke();
    }
    if (!m?.skill && f.snapT != null && f.snapT < .05) { ctx.globalAlpha = 1 - f.snapT / .05; UI.circ(nock.x, nock.y, 4, '#FFFFFF'); }   // 놓는 순간 시위 가운데 흰 섬광 지름 8
    ctx.restore();
  }
  function updateBow(h, dt) {
    const m = h.bowM; if (!m) return;
    m.t += dt;
    if (!m.rel && m.t >= m.T && m.skill) m.rel = true;   // 스킬(화살비)용 당기기: 탄은 스킬이 쏴요
    if (!m.rel && m.t >= m.T) {
      const { riderX: x = h.x, riderY: y = h.y } = h.skillBattery?.mount() ?? {};
      const f = bowFrame(h, x, y), nock = bowPt(f, 0, BOW.tipV * f.sc * f.sx + f.pull), sp = TEMP.SHOT_SPEED;
      const sh = { boost: m.boost, kind: 'arrow', x: x + m.dx * 16, y: y + m.dy * 16, vx: m.dx * sp, vy: m.dy * sp, dmg: m.dmg, life: 1.6, age: 0, hits: null };
      const px = nock.x + f.ca * 22, py = nock.y + f.sa * 22;   // 걸려 있던 화살 자리에서 (탄 그림 꼬리가 시위 쪽)
      sh.ox = px - sh.x; sh.oy = py - (sh.y - 22); sh.tx = nock.x; sh.ty = nock.y;
      addBasicShot(sh, h); m.rel = true; AUDIO.play('attack');
    }
    if (m.rel && m.t >= m.T + .1) h.bowM = null;
  }
  // ---- 창·도끼 던지기 (style-guide "원거리 공격 동작 — 손이 움직이는 느낌", 사용자 "창, 도끼만 바꿔") ----
  // 젖히기 0.08초 → 휘두름·놓기 0.06초 → 따라가기 0.12초 (무적 중 공속 2.5배면 ÷2.5) · 창은 가장 앞에서, 도끼는 조준 각을 지날 때 놓아요
  const THROW_ANIM = { polearm: 1, axe: 1 };
  const TW = { wind: .08, swing: .06, follow: .12 }, AXE_FROM = -130 * Math.PI / 180, AXE_TO = 20 * Math.PI / 180;
  const easeO = q => 1 - Math.pow(1 - q, 3);
  const THROW_REL = { polearm: TW.wind + TW.swing, axe: TW.wind + TW.swing * (1 - Math.cbrt(1 - (-AXE_FROM) / (AXE_TO - AXE_FROM))) };
  function throwPose(h) {   // 무기 각 a, 무기 축 밀기 push, 위로 oy, 손 이동 hand, 몸 lean/rot/sx/sy
    const m = h.throwM; if (!m) return null;
    const t = m.t, side = Math.cos(m.ang) >= 0 ? 1 : -1, rm = reduceMotion ? .5 : 1;
    const ph = t < TW.wind ? 'wind' : t < TW.wind + TW.swing ? 'swing' : 'follow', q = ph === 'wind' ? t / TW.wind : ph === 'swing' ? (t - TW.wind) / TW.swing : Math.min(1, (t - TW.wind - TW.swing) / TW.follow), e = easeO(q);
    let a = m.ang, push = 0, oy = 0;
    if (m.kind === 'polearm') { push = ph === 'wind' ? -12 * q : ph === 'swing' ? -12 + 26 * e : 14; oy = ph === 'wind' ? -6 * q : ph === 'swing' ? -6 * (1 - q) : 0; }   // 뒤로 12·위로 6 당김 → 앞으로 14
    else a = m.ang + side * (ph === 'wind' ? AXE_FROM * q : ph === 'swing' ? AXE_FROM + (AXE_TO - AXE_FROM) * e : AXE_TO);   // 머리 뒤 −130° → +20°
    const hand = (ph === 'wind' ? -4 * q : ph === 'swing' ? -4 + 8 * e : 4 * (1 - q)) * rm;   // 손이 뒤로 4 → 앞으로 4
    const lean = (ph === 'wind' ? -2 * q : ph === 'swing' ? -2 + 5 * e : 3 * (1 - q)) * rm;   // 몸: 조준 반대 2 → 조준 쪽 3 → 제자리
    const rot = (ph === 'wind' ? -3 * q : ph === 'swing' ? -3 + 6 * e : 3 * (1 - q)) * Math.PI / 180 * side * rm;
    const sq = ph === 'wind' ? q : ph === 'swing' ? 1 - 2 * e : -(1 - q);   // 1 = 웅크림(1.02·0.96), −1 = 뻗음(0.97·1.04)
    const sx = 1 + (sq > 0 ? .02 * sq : .03 * sq) * rm, sy = 1 - .04 * sq * rm;
    return { ph, q, a, push, oy, hand, lean, rot, sx, sy, released: m.released };
  }
  // 손 자리·무기 각 (drawHero8과 같은 계산) → 놓는 순간 그 자리·각도에서 날아가요
  function throwGrip(h = G.hero) {
    const p = throwPose(h), c = h.country, [cell, flip] = heroDir(h.throwM.ang, h);
    const kk = 60 / 112, hd = handAt(cell, h), ca = Math.cos(h.throwM.ang), sa = Math.sin(h.throwM.ang);
    const hx = h.x + ca * p.lean + (hd[0] - 64) * kk * (flip ? -1 : 1) + Math.cos(p.a) * p.push + ca * p.hand, hy = h.y + sa * p.lean * .6 + (hd[1] - 124) * kk + Math.sin(p.a) * p.push * .8 + p.oy + sa * p.hand * .6;
    return { hx, hy, a: p.a, len: 60 * wLen(c) };
  }
  function updateThrow(h, dt) {
    const m = h.throwM; if (!m) return;
    m.t += dt * m.k;
    if (!m.released && m.t >= THROW_REL[m.kind]) {
      const g = throwGrip(h), sp = TEMP.SHOT_SPEED, cx = g.hx + Math.cos(g.a) * g.len * .48, cy = g.hy + Math.sin(g.a) * g.len * .48;   // 손에 그려지던 무기 가운데
      const sh = { boost: m.boost, kind: m.kind, x: h.x + m.dx * 16, y: h.y + m.dy * 16, vx: m.dx * sp, vy: m.dy * sp, dmg: m.dmg, life: 1.6, age: 0, hits: null };
      sh.ox = cx - sh.x; sh.oy = cy - (sh.y - 22);   // 판정 자리는 그대로, 그림만 손에서 출발해 0.12초에 날아가는 줄로
      if (m.kind === 'axe') { sh.spin0 = g.a; sh.big = g.len / 52; }   // 도끼: 놓을 때 각도에서 돌기 시작, 손에 든 크기 그대로
      addBasicShot(sh, h); m.released = true; m.relT = G.combatT; h.handEmpty = true; AUDIO.play('attack');
    }
    if (m.t >= TW.wind + TW.swing + TW.follow + .1) h.throwM = null;   // 휘두름 호가 사라질 때까지
  }
  // 무기 끝 (style-guide "원거리 공격 동작"): 손 위치(HAND) + 조준 방향 × 무기 길이 × 0.95 · 총은 총구, 활은 시위 자리
  function weaponTip(aim, ext = 0, h = G.hero) {
    const c = h.country, [cell, flip] = heroDir(aim, h);
    const kk = 60 / 112, hd = handAt(cell, h), hx = h.x + (hd[0] - 64) * kk * (flip ? -1 : 1), hy = h.y + (hd[1] - 124) * kk, ca = Math.cos(aim), sa = Math.sin(aim);
    if (FX.GUN[c.key]) { const L = (gunImg(c.key) ? GUN_IMG_LEN * .96 : 32) + ext; return { x: hx - ca * 4 + ca * L, y: hy - GUN_UP + sa * L }; }   // 총구 = 총 끝   // 코드 총: 32px, 어깨 높이
    if (c.ranged === 'arrow') return { x: hx + ca * 8, y: hy + sa * 6 };   // 활 가운데(시위 자리)
    const L = 60 * wLen(c) * .95; return { x: hx + ca * L, y: hy + sa * L };
  }
  // 탄 그림이 무기 끝에서 출발해 0.12초 동안 원래 날아가는 줄로 합쳐져요 (판정 자리는 그대로) · 충격파는 바닥 높이 그대로
  function fromTip(s, tip, ground, h = G.hero) { s.ox = tip.x - s.x; s.oy = ground ? 0 : tip.y - (s.y - 22); s.tx = tip.x; s.y0 = s.y; s.gy = h.y; s.ty = ground ? s.y : tip.y; return s; }
  function throwTrail(h, c, hx, hy, a, tp, alpha) {
    const m = h.throwM, L = 60 * wLen(c);
    if (tp.ph === 'swing' && !m.released) {   // 휘두르는 0.06초: 앞 프레임 각도로 2개 더(투명도 0.35·0.17) + 무기 끝이 지나간 길 기록
      if (!reduceMotion) m.hist.slice(-2).reverse().forEach((p, i) => drawWeapon(h, c, h.x + p.hx, h.y + p.hy, p.a, (alpha == null ? 1 : alpha) * (i ? .17 : .35)));
      m.hist.push({ hx: hx - h.x, hy: hy - h.y, a }); m.arc.push({ x: hx - h.x + Math.cos(a) * L, y: hy - h.y + Math.sin(a) * L, t: m.t });
    }
    if (!reduceMotion && m.arc.length > 1) {   // 흰 얇은 호 3px, 투명도 0.55, 0.1초
      ctx.save(); ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      for (let i = 1; i < m.arc.length; i++) { const p0 = m.arc[i - 1], p1 = m.arc[i], al = .55 * (1 - (m.t - p1.t) / .1); if (al <= 0) continue; ctx.globalAlpha = al; ctx.beginPath(); ctx.moveTo(h.x + p0.x, h.y + p0.y); ctx.lineTo(h.x + p1.x, h.y + p1.y); ctx.stroke(); }
      ctx.restore();
    }
  }
  // 걷기 (9차 그림): 서기 → A → 서기 → B, 초당 8칸. 걷기 칸 = 방향×2 + (A 0, B 1) · 16방향이면 18칸
  function bodyFrame(h = G.hero, cell) {
    const wi = UI.img['walk/' + h.country.key];
    if (!h.moving || h.swing || h.cast || h.poseFollow || h.dead || reduceMotion || !wi || !wi.naturalWidth) return { folder: 'dir', cell };
    const ph = Math.floor(h.walkT * 8) % 4;
    if (ph !== 1 && ph !== 3) return { folder: 'dir', cell };
    const n = heroCols(h.country.key), wn = Math.round(wi.naturalWidth / wi.naturalHeight) >= 18 ? 9 : 5;   // 걷기 18칸 = 16방향, 10칸 = 8방향
    const wc = wn === n ? cell : wn === 9 ? cell * 2 : Math.round(cell / 2);   // 서기·걷기 칸 수가 아직 다르면 가까운 방향으로
    return { folder: 'walk', cell: wc * 2 + (ph === 3 ? 1 : 0) };
  }
  const POSE_TYPE = { dash: 0, area: 1, barrage: 2, zone: 3 };
  // 자세 시트 칸 순서: 유형 × 3 + 아래/옆/위. 손 위치는 192칸 기준.
  const POSE_HAND = {
    korea: [[82,127], [155,111], [127,88], [124,43], [130,50], [136,55], [121,105], [161,90], [146,89], [56,57], [68,62], [70,59]],
    switzerland: [[82,102], [165,103], [138,76], [126,44], [126,41], [128,41], [119,88], [159,85], [144,67], [62,48], [40,63], [144,50]],
    luxembourg: [[88,103], [159,108], [135,80], [123,39], [124,41], [133,47], [59,75], [159,85], [136,71], [52,39], [53,58], [129,50]],
  };

  function castBody(cast, key) {
    const name = 'pose/' + key, type = POSE_TYPE[cast?.type];
    if (type == null || !UI.img[name]?.naturalWidth) return null;
    const x = Math.cos(cast.ang), y = Math.sin(cast.ang);
    const dir = y >= Math.abs(x) - 1e-9 ? 0 : -y >= Math.abs(x) - 1e-9 ? 2 : 1;
    const cell = type * 3 + dir, hand = POSE_HAND[key]?.[cell];
    return { name, cell, flip: dir === 1 && x < 0, hand: hand && [hand[0] / 1.5, hand[1] / 1.5, dir === 2] };
  }

  function drawHero8(h = G.hero, c, mo, skillPose, tipOnly, cannonStill, eagleHop = false) {
    const body = eagleHop ? null : castBody(h.cast, c.key);
    if (!body && !UI.img['dir/' + c.key]?.naturalWidth) return false;
    const pose = cannonStill ? null : h.cast || h.poseFollow;
    const aim = pose?.ang ?? (!skillPose && h.swing ? h.swing.ang : Math.atan2(h.dir.y, h.dir.x));
    const [cell, dirFlip] = heroDir(aim, h);
    const flip = body ? body.flip : dirFlip;
    const bm = Object.assign({}, mo, { flip });
    if (bm.rot && flip !== mo.flip) bm.rot = -bm.rot;
    const dead = h.dead || (G.scene === 'ending' && G.ending.fell);
    const cp = pose ? castPose(pose) : null, tp = !cp && !skillPose && !h.swing && h.throwM ? throwPose(h) : null;   // 시전 몸동작이 평타 자세보다 먼저 (GDD 0-20, style-guide)
    if (!eagleHop && cp && cp.body) { const b2 = cp.body; if (b2.ox) bm.ox = (bm.ox || 0) + b2.ox; if (b2.oy) bm.oy = (bm.oy || 0) + b2.oy; if (b2.sx) bm.sx = (bm.sx || 1) * b2.sx; if (b2.sy) bm.sy = (bm.sy || 1) * b2.sy; if (b2.rot) bm.rot = (bm.rot || 0) + b2.rot * (flip ? -1 : 1); }
    const w = cp ? { a: cp.a, push: cp.push } : tp ? { a: tp.a, push: tp.push } : weaponAngle(h, aim, skillPose);
    // 손 위치: 128칸 기준 좌표를 게임 크기로 (그림이 192칸이어도 비율이 같아요 · 왼쪽 방향은 x → 128 − x)
    const kk = 60 / 112, hd = body?.hand || handAt(cell, h);
    let hdx = (hd[0] - 64) * kk * ((body?.hand ? flip : dirFlip) ? -1 : 1), hdy = (hd[1] - 124) * kk;
    if (body?.hand) {
      const rot = bm.rot || 0, x = hdx * (bm.sx || 1), y = hdy * (bm.sy || 1);
      hdx = x * Math.cos(rot) - y * Math.sin(rot);
      hdy = x * Math.sin(rot) + y * Math.cos(rot);
    }
    let hx = h.x + (bm.ox || 0) + hdx + Math.cos(w.a) * w.push, hy = h.y + (bm.oy || 0) + hdy + Math.sin(w.a) * w.push * .8;
    if (tp) { const ca = Math.cos(h.throwM.ang), sa = Math.sin(h.throwM.ang); hx += ca * tp.hand; hy += tp.oy + sa * tp.hand * .6; }
    if (!skillPose && !eagleHop) {
      const L = 60 * wLen(c) * .95;
      h.tip = { x: hx + Math.cos(w.a) * L, y: hy + Math.sin(w.a) * L };
    }
    if (tipOnly) return true;
    if (tp && !dead && BASIC_TRAIL) throwTrail(h, c, hx, hy, w.a, tp, mo.alpha);   // 잔상 2개 + 휘두름 호
    const behind = hd[2];   // 오른쪽위·위를 볼 때는 몸 뒤에
    const n = h.heroSkill?.n;
    const usesLookWeapon = h.cast && (c.key === 'japan' || n === (c.key === 'luxembourg' ? 2 : c.key === 'france' ? 1 : 0));
    const dw = () => { if (usesLookWeapon) return; const s2 = h.wpop > 0 ? 1 + .15 * h.wpop / .08 : 1; if (s2 === 1) return drawWeapon(h, c, hx, hy, w.a, mo.alpha); ctx.save(); ctx.translate(hx, hy); ctx.scale(s2, s2); ctx.translate(-hx, -hy); drawWeapon(h, c, hx, hy, w.a, mo.alpha); ctx.restore(); };   // 1.15→1배 0.08초
    if (!dead && behind && !(cp && cp.hide)) dw();
    // 손·무기 끝은 기존 계산을 유지하고, 서 있는 몸 그림만 바로 세워요.
    const upright = { ...bm, rot: G.scene === 'ending' && G.ending.fell ? bm.rot : 0 };
    drawCastOutline(upright, () => {
      if (body) UI.cellSprite(body.name, 12, body.cell, h.x, h.y, 60 * 128 / 112, upright);
      else {
        const bf = cannonStill || eagleHop ? { folder: 'dir', cell } : bodyFrame(h, cell);
        UI.dirBody(c.key, bf.cell, h.x, h.y, 60, upright, bf.folder);
      }
    });
    if (!dead && !behind && !(cp && cp.hide)) dw();
    return true;
  }

  // 명중 코어: 흰 점 6~10px 0.025초 → 옅은 금 꼬리 0.075초 감쇠
  function drawCore(e) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    if (e.t < .025) { UI.circ(e.x, e.y, 6, 'rgba(232,217,168,.45)'); UI.circ(e.x, e.y, 4, '#FFFFFF'); }   // 코어 지름 8px
    else { const q = (e.t - .025) / .075; ctx.globalAlpha = .45 * (1 - q); UI.circ(e.x, e.y, 5 + 4 * q, 'rgba(232,217,168,.35)'); }   // 옅은 금 꼬리 (고리 대신 번지는 빛)
    ctx.restore();
  }
  function drawEnemyMarker() {
    for (const f of G.fighters) if (f.team !== G.fighters[0].team) drawEnemyArrow(f);
  }
  function drawEnemyArrow(enemy) {
    const point = G.dbgField(enemy.x, enemy.y);
    const fb = fieldBox, safe = safeArea();
    const left = fb.x, right = left + fb.s * fb.w;
    const top = fb.y, bottom = top + fb.s * viewH;
    if (enemy.dead || (point.x >= left && point.x <= right && point.y >= top && point.y <= bottom)) return;
    const x = clamp(point.x, Math.max(left, safe.l) + 19, Math.min(right, VW - safe.r) - 19);
    const y = clamp(point.y, Math.max(top, safe.t) + 108, Math.min(bottom, VH - safe.b) - 19);
    const angle = Math.atan2(point.y - y, point.x - x);
    ctx.save();
    ctx.translate(x, y); ctx.rotate(angle);
    ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(-6, -6); ctx.lineTo(-6, 6); ctx.closePath();
    ctx.fillStyle = fighterColor(enemy); ctx.fill();
    ctx.restore();
  }

  // 팀전 체력바 (EDD2-15 "체력바 여러 개"): 팀마다 한 칸에 장수 줄을 쌓아요 · 교대 대기는 흐리게 · 쓰러지면 빈 바
  function drawTeamHud(r, team, x, y, width) {
    const members = teamOf(r, team), color = team === 'A' ? '#8FDCCE' : '#FC9C8C', i = team === 'A' ? 0 : 1, row = 19;
    UI.rr(x, y, width, 26 + members.length * row + (i === 0 ? 22 : 0), 10, 'rgba(10,11,15,.72)');
    UI.txt(t_(team === 'A' ? 'team.myTeam' : 'team.enemy'), x + 10, y + 12, 12, color, 'left', 800, width - 80);
    for (let n = 0; n < DUEL.wins; n++) UI.circ(x + width - 14 - 13 * (DUEL.wins - 1 - n), y + 12, 4, n < r.wins[i] ? color : COL.empty);
    members.forEach((e, k) => {
      const f = G.fighters.find(h => h.entry === e), yy = y + 24 + k * row;
      const waiting = !f && r.queue?.[team]?.includes(e), hp = f ? Math.max(0, f.hp) / f.maxHp : waiting ? 1 : 0;
      ctx.globalAlpha = waiting ? .45 : 1;
      UI.flag(e.country.iso, x + 10, yy + 2, 16, 11);
      const tag = e.ctrl === 'local' ? t_('duel.you') : e.ally ? t_('team.ally') : 'AI';
      UI.txt(tag, x + 31, yy + 8, 10, e.ctrl === 'local' ? COL.gold : COL.fg, 'left', 800, 34);
      UI.bar(x + 66, yy + 3, width - 76, 9, hp, color);
      ctx.globalAlpha = 1;
    });
  }

  function drawHUD() {
    const r = G.run, safe = safeArea(), y = Math.max(16, safe.t + 8);
    const left = Math.max(VW * .05, safe.l + 8);
    const right = Math.max(VW * .05, safe.r + 8) + 52;
    const width = Math.min(222, (VW - left - right - 176) / 2);
    if (isTeamMatch()) {
      drawTeamHud(r, 'A', left, y, width);
      drawTeamHud(r, 'B', VW - right - width, y, width);
    } else G.fighters.forEach((h, i) => {
      const x = i === 0 ? left : VW - right - width;
      const color = fighterColor(h);
      UI.rr(x, y, width, i === 0 ? 83 : 61, 10, 'rgba(10,11,15,.72)');
      UI.flag(h.country.iso, x + 10, y + 9, 22, 15);
      UI.txt(I18N.countryName(h.country), x + 40, y + 17, 15, COL.fg, 'left', 800, width - 78);
      if (i === 1) UI.txt('AI', x + width - 11, y + 17, 12, color, 'right', 800);
      UI.bar(x + 10, y + 31, width - 20, 10, h.hp / h.maxHp, color);
      for (let n = 0; n < DUEL.wins; n++) {
        UI.circ(x + 15 + 15 * n, y + 51, 4, n < r.wins[i] ? color : COL.empty);
      }
      if (r.wins[i] > DUEL.wins) UI.txt(String(r.wins[i]), x + 57, y + 51, 11, color, 'left', 800);
    });
    const sy = isTeamMatch() ? y + 26 + teamOf(r, 'A').length * 19 + 8 : y + 69;
    for (const n of [1, 2]) {
      const x = left + 12 + (n - 1) * 52, im = UI.img['skill/icon-' + skillOf(G.hero.country, n).type];
      ctx.globalAlpha = sLeft(n) > 0 ? 1 : .4;
      if (im?.naturalWidth) ctx.drawImage(im, x, sy - 9, 18, 18);
      else UI.I.bolt(x + 9, sy, 15, COL.gold);
      UI.txt(n + '', x - 3, sy + 5, 9, COL.gold, 'center', 900);
      UI.txt('×' + sLeft(n), x + 21, sy, 13, COL.fg, 'left', 800);
    }
    ctx.globalAlpha = r.invuln > 0 ? 1 : .4;
    UI.I.shield(left + 124, sy, 16, COL.fg);
    UI.txt('×' + r.invuln, left + 137, sy, 13, COL.fg, 'left', 800);
    ctx.globalAlpha = 1;
    UI.rr(VW / 2 - 82, y, 164, 38, 10, 'rgba(10,11,15,.72)');
    UI.txt(t_(r.deciding ? 'duel.deciding' : 'duel.round', { n: r.round }),
      VW / 2, y + 19, 16, COL.fg, 'center', 800, 150);
    if (!G.paused) UI.btnSub('pause', VW - safe.r - 26, y + 22, 44, 'pause');
  }

  function drawDuelBanner() {
    const r = G.run, intro = r.phase === 'intro';
    const count = Math.ceil((r.phaseT - .4) / .7);
    const title = intro ? (count > 0 ? String(Math.min(count, 3)) : t_('duel.fight')) :
      t_(r.reason === 'idle' ? 'duel.idle' : r.winner == null ? 'duel.doubleKo' : 'duel.ko');
    const x = VW / 2, y = VH * (intro ? .5 : .43);
    UI.rr(x - 150, y - 34, 300, 68, 12, 'rgba(10,11,15,.85)');
    UI.txt(title, x, intro ? y : y - 10, intro ? 42 : 24, COL.fg, 'center', 900, 278);
    if (!intro) {
      const outcome = r.winner == null ? 'draw' : r.winner === 0 ? 'roundWin' : 'roundLoss';
      UI.txt(t_('duel.' + outcome), x, y + 16, 14, COL.gold, 'center', 800);
    }
  }

  function drawItemPick() {
    const pick = G.itemPick, w = 68, h = 84, step = 76;
    const center = VW / 2, y = Math.min(VH * .88 - h / 2, VH - safeArea().b - h);
    const left = Math.max(0, pick.ends - G.run.roundT), timerX = center + step + w / 2 + 20;
    UI.circ(timerX, y + h / 2, 14, '#18161A', '#8C6B32', 2);
    ctx.beginPath();
    ctx.arc(timerX, y + h / 2, 14, -Math.PI / 2, Math.PI * 2 * left / ITEM_CARD.time - Math.PI / 2);
    ctx.lineWidth = 3; ctx.strokeStyle = COL.glow; ctx.stroke();
    UI.txt(String(Math.ceil(left)), timerX, y + h / 2, 12, COL.fg, 'center', 800);
    pick.cards.forEach((id, i) => {
      const cx = center + (i - 1) * step, x = cx - w / 2;
      UI.rr(x, y, w, h, 7, '#18161A', '#D9AE4F', 2);
      const art = 'item/card-' + id;
      if (UI.img[art]?.naturalWidth) UI.draw(art, x + 12, y + 5, 44, 44);
      else UI.txt(ITEM_CARD.effects[id].icon, cx, y + 25, 22, COL.glow);
      UI.txt(String(i + 1), x + 10, y + 10, 12, COL.fg, 'center', 800);
      UI.para(t_('item.card.' + id), cx, y + 65, 12, COL.fg, w - 8, 13, 700);
      UI.hit('boost:' + i, x, y, w, h);
    });
  }

  function drawIdleWarning() {
    const left = DUEL.idleTime - G.run.idleT;
    if (left > 5) return;
    const x = VW / 2, y = VH * .22;
    UI.rr(x - 173, y - 16, 346, 32, 8, 'rgba(10,11,15,.9)');
    UI.txt('✋', x - 152, y, 16, COL.gold, 'center', 700);
    UI.txt(t_('duel.idleWarning', { n: Math.max(1, Math.ceil(left)) }),
      x + 12, y, 14, COL.gold, 'center', 800, 302);
  }

  function drawControls() {
    const B = btnPos();
    ctx.save();
    ctx.globalAlpha = UIA;
    // 조이스틱: 왼쪽 절반 아무 데나 누르면 그 자리에 생겨요
    const SA = safeArea(), jx = joy.id != null ? joy.ox : Math.max(VW * .15, SA.l + 70 * UIK), jy = joy.id != null ? joy.oy : Math.min(VH * .72, VH - SA.b - 70 * UIK);   // 안전 영역 안 (QA M15)
    UI.circ(jx, jy, 64 * UIK, 'rgba(10,11,15,.5)'); UI.circ(jx, jy, 64 * UIK, 'rgba(255,255,255,.08)', 'rgba(0,0,0,.45)', 4);   // 어두운 바탕 (뒤 이펙트가 비치지 않게)
    UI.circ(jx, jy, 62 * UIK, null, 'rgba(255,255,255,.35)', 1.5);
    UI.circ(jx + joy.x * JOY_R, jy + joy.y * JOY_R, 28 * UIK, 'rgba(255,255,255,.5)', 'rgba(0,0,0,.35)', 2);
    // 오른쪽: 큰 원 + 손잡이 + 화살표 4개 (GDD 0-18 · style-guide "폰 오른쪽 조작")
    const h = G.hero, r = G.run, drag = aim && aim.drag, dim = drag ? .35 : 1;
    ctx.globalAlpha = UIA * dim; UI.circ(B.stick.x, B.stick.y, STICK_R, 'rgba(10,11,15,.5)'); UI.circ(B.stick.x, B.stick.y, STICK_R, 'rgba(255,255,255,.12)', 'rgba(255,255,255,.35)', 2);   // 큰 원 아래 어두운 바탕 (뒤 이펙트가 비치지 않게)
    UI.circ(B.stick.x + rstick.x * (STICK_R - 26 * UIK), B.stick.y + rstick.y * (STICK_R - 26 * UIK), 26 * UIK, rstick.id != null ? 'rgba(255,255,255,.7)' : 'rgba(255,255,255,.5)', null, 0); ctx.globalAlpha = UIA;
    const arrow = (b, me, gold, glow, fillQ) => {   // 바깥쪽 끝이 뾰족한 진한 판 · fillQ: 아래에서 위로 은 55% 채움 (무적 남은 비율)
      const R = b.r; ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.a);
      ctx.beginPath(); ctx.moveTo(-R, -R); ctx.lineTo(R * .45, -R); ctx.lineTo(R, 0); ctx.lineTo(R * .45, R); ctx.lineTo(-R, R); ctx.closePath();
      ctx.fillStyle = 'rgba(20,22,34,.96)'; ctx.fill(); if (glow && fillQ == null) { ctx.fillStyle = 'rgba(201,206,214,.55)'; ctx.fill(); }   // 판은 거의 불투명: 스킬 그림이 버튼 뒤로 지나가도 버튼이 맨 위로 보여요
      if (fillQ != null) { ctx.save(); ctx.clip(); ctx.rotate(-b.a); ctx.fillStyle = 'rgba(201,206,214,.55)'; ctx.fillRect(-R * 1.5, R - R * 2 * fillQ, R * 3, R * 2 * fillQ); ctx.restore(); }
      ctx.strokeStyle = me ? '#E8D9A8' : gold ? '#E8D9A8' : fillQ != null ? '#C9CED6' : 'rgba(255,255,255,.7)'; ctx.lineWidth = me ? 3 : 2; ctx.stroke(); ctx.restore();
    };
    const badge = (b, n) => { const bx = b.x + b.r * .62, by = b.y - b.r * .62; UI.circ(bx, by, 10 * UIK, '#D9AE4F'); UI.txt(String(n), bx, by, 12 * UIK, COL.icon, 'center', 800); };
    const meDown = mArrow.id != null;
    ctx.globalAlpha = UIA * dim; arrow(B.melee, meDown, true, false); UI.I.sword(B.melee.x, B.melee.y, B.melee.r * 1.1, COL.fg); ctx.globalAlpha = UIA;
    for (const [n, b] of [[1, B.skill], [2, B.skill2]]) {
      const me = drag && aim.n === n, busy = n === 2 && h.skillBattery?.firing();   // 탑승 공격 중에는 2번 버튼을 흐리게 표시해요.
      ctx.globalAlpha = UIA * (sLeft(n) > 0 && !busy ? 1 : .4) * (drag && !me ? dim : 1);
      arrow(b, me, false, false); UI.txt(String(n), b.x, b.y + 1, 26 * UIK, COL.fg, 'center', 900); badge(b, sLeft(n)); ctx.globalAlpha = UIA;
    }
    ctx.globalAlpha = UIA * (r.invuln > 0 || h.skillT > 0 ? 1 : .4) * dim; arrow(B.invuln, false, false, h.skillT > 0, h.boostT > 0 ? Math.min(1, h.boostT / BAL.SKILL_TIME) : null); UI.I.shield(B.invuln.x, B.invuln.y, B.invuln.r * 1.05, COL.fg); badge(B.invuln, r.invuln); ctx.globalAlpha = UIA;   // 무적 2초 동안 은 채움이 남은 만큼 줄어요
    if (aim && aim.drag) {   // 취소 원: 버튼 둘레 (반지름 + 14) · 들어오면 밝아져요
      const b = aim.b, cr = b.r + CANCEL_PAD, on = aim.cancel;
      ctx.save(); ctx.fillStyle = on ? 'rgba(255,255,255,.28)' : 'rgba(15,17,22,.6)'; ctx.beginPath(); ctx.arc(b.x, b.y, cr, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = on ? 3 : 2; if (!on) ctx.setLineDash([5, 4]); ctx.stroke(); ctx.setLineDash([]); ctx.restore();
      UI.txt(t_('x.cancel'), b.x, b.y - cr - 9 * UIK, 12 * UIK, '#FFFFFF', 'center', 800);
    }
    ctx.restore();
  }

  // 장수 머리 위 화면 좌표
  function heroHead(h = G.hero) {
    const fb = fieldBox; if (!h) return { x: VW / 2, y: VH * .3 };
    const turtle = turtlePose(h);
    const ride = turtle?.riding ? turtle : h.skillBattery?.mount() || heroBodyRide(h);
    const p = R3D.proj(ride?.riderX ?? h.x, ride?.y ?? h.y);
    const lift = ride?.riderY != null ? ride.y - ride.riderY : 0;
    return { x: fb.x + p.x * fb.s, y: fb.y + (p.y - (70 * heroScale(h) + lift) * p.s) * fb.s };
  }
  let shoutBox = null;
  function drawInvTimer(h = G.hero) {   // 무적 남은 초: 머리 위 16px, 0.1초 단위, 굵게 11px 흰색 + 어두운 띠 28×13 · 0.4초부터 빨강 + 두근 (style-guide C안)
    if (!h || !(h.boostT > 0) || h.dead) return;
    const hd = heroHead(h), red = h.boostT <= .5, p = red && !reduceMotion ? 1 + .25 * Math.abs(Math.sin(h.boostT * Math.PI * 5)) : 1;
    let y = hd.y - 16 * heroScale(h);
    if (shoutBox && hd.x > shoutBox.x0 - 20 && hd.x < shoutBox.x1 + 20 && y + 7 > shoutBox.y0 && y - 7 < shoutBox.y1) y = shoutBox.y1 + 12;   // 외침 말풍선과 겹치면 그 아래로
    ctx.save(); ctx.translate(hd.x, y); ctx.scale(p, p); UI.rr(-14, -6.5, 28, 13, 4, 'rgba(10,11,15,.62)'); UI.txt((Math.ceil(h.boostT * 10) / 10).toFixed(1), 0, .5, 11, red ? '#FF6B6B' : '#FFFFFF', 'center', 900); ctx.restore();
  }
  const shoutFont = 'system-ui,-apple-system,"Segoe UI",Roboto,"Noto Sans",sans-serif';
  const shoutChars = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;
  const shoutGraphemes = text => shoutChars ? Array.from(shoutChars.segment(text), g => g.segment) : Array.from(text);

  function ellipsizeShout(text, maxWidth) {
    if (ctx.measureText(text).width <= maxWidth) return text;
    const chars = shoutGraphemes(text);
    do {
      chars.pop();
      text = chars.join('').trimEnd() + '…';
    } while (chars.length && ctx.measureText(text).width > maxWidth);
    return text;
  }

  function layoutShout(m, p) {
    const maxWidth = Math.max(140, VW * .42) - 36;
    let size = 20 * p, lines = [m.text];
    ctx.font = `900 ${size}px ${shoutFont}`;
    let width = ctx.measureText(m.text).width;
    if (width > maxWidth) {
      const words = m.text.trim().split(/\s+/);
      const byChar = words.length === 1 || /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(m.text);
      const units = byChar ? shoutGraphemes(m.text) : words;
      const separator = byChar ? '' : ' ';
      for (let i = 1; i < units.length; i++) {
        const first = units.slice(0, i).join(separator).trimEnd();
        const second = units.slice(i).join(separator).trimStart();
        const splitWidth = Math.max(ctx.measureText(first).width, ctx.measureText(second).width);
        if (splitWidth < width) {
          lines = [first, second];
          width = splitWidth;
        }
      }
      size *= clamp(maxWidth / width, .8, 1);
      ctx.font = `900 ${size}px ${shoutFont}`;
      lines = lines.map(line => ellipsizeShout(line, maxWidth));
      width = Math.max(...lines.map(line => ctx.measureText(line).width));
    }
    ctx.font = `700 ${11 * p}px ${shoutFont}`;
    const sub = m.sub ? ellipsizeShout(m.sub, maxWidth) : '';
    return { lines, size, sub, w: Math.max(140, Math.max(width, ctx.measureText(sub).width) + 36) };
  }

  function drawMsgs() {
    shoutBox = null;
    for (const m of G.msgs) {
      const a = Math.min(1, m.t / .3);
      ctx.globalAlpha = a;
      if (m.big) { UI.rr(VW / 2 - 110, VH * .42 - 26, 220, 52, 12, 'rgba(10,11,15,.6)'); UI.txt(m.text, VW / 2, VH * .42, 30, COL.fg, 'center', 800, 200); }
      else if (m.hint) UI.para(m.text, VW / 2, VH * .84, 12, COL.muted, VW * .9, 15, 600);   // 긴 언어(독일어·헝가리어 등)는 줄바꿈
      else if (m.shout) {   // 외침: 장수 머리 위 1.2초, 양피지색 글자 + 어두운 반투명 띠 (style-guide)
        const speaker = m.owner ?? G.hero;
        const hd = heroHead(speaker), p = speaker.country.key === 'korea' ? .72 : 1 + (1 - Math.min(1, ((m.life0 || 1.2) - m.t) / .15)) * .18;   // 처음 0.15초 살짝 커졌다 줄어요
        const korea = speaker.country.key === 'korea';
        let layout;
        if (korea) {
          UI.x.font = `900 ${20 * p}px system-ui, sans-serif`; const w = Math.min(VW * .8, Math.max(140, Math.max(UI.x.measureText(m.text).width, m.sub ? (UI.x.font = `700 ${11 * p}px system-ui,-apple-system,"Segoe UI",Roboto,"Noto Sans",sans-serif`, UI.x.measureText(m.sub).width) : 0) + 36));
          layout = { w, lines: [m.text], size: 20 * p, sub: m.sub };
        } else layout = layoutShout(m, p);
        const { w, lines, size, sub } = layout;
        const lineStep = (lines.length - 1) * size;
        const HUD_B = VH * .17 + 16, top = 18 * p, height = (sub ? 50 : 36) * p + lineStep;
        let x = clamp(hd.x, w / 2 + 8, VW - w / 2 - 8);
        let y = clamp(hd.y - 22 * heroScale() - top < HUD_B ? hd.y + 80 * heroScale() : hd.y - 22 * heroScale(), HUD_B + top, VH - 40 - lineStep);
        if (korea) {
          const back = speaker.dir.x >= 0 ? -1 : 1;
          x = clamp(hd.x + back * (w / 2 + 18), w / 2 + 8, VW - w / 2 - 8);
          y = Math.max(HUD_B + top, hd.y - 26 * heroScale());
        }
        if (G.touchUI) {
          const buttons = Object.values(btnPos());
          const left = Math.min(...buttons.map(b => b.x - b.r)) - 8;
          const right = Math.max(...buttons.map(b => b.x + b.r)) + 8;
          const upper = Math.min(...buttons.map(b => b.y - b.r)) - 8;
          const lower = Math.max(...buttons.map(b => b.y + b.r)) + 8;
          const overlaps = () => x + w / 2 > left && x - w / 2 < right && y - top + height > upper && y - top < lower;
          if (overlaps()) {
            x = Math.max(w / 2 + 8, left - w / 2);
            if (overlaps()) y = Math.max(HUD_B + top, upper + top - height);
          }
        }
        // 말풍선이 주인공뿐 아니라 외계인도 피해요 (QA M24 2026-11-29)
        const avoid = korea ? [] : sceneBodyBounds.length ? sceneBodyBounds.concat(targetsOf(speaker).map(a => {
          const p = R3D.proj(a.x, a.y, 0), sc = p.s * fieldBox.s * actorScale(a), half = 30 * sc + 4;
          const cx = fieldBox.x + p.x * fieldBox.s, feet = fieldBox.y + p.y * fieldBox.s;
          return { left: cx - half, right: cx + half, top: feet - 60 * sc - 4, bottom: feet + 6 };
        })) : [];
        if (!korea && sceneBodyBounds.length) {
          const minX = w / 2 + 8, maxX = VW - minX, minY = HUD_B + top, maxY = VH - height + top - 8;
          const xs = [x, minX, maxX], ys = [y, minY, maxY];
          for (const b of avoid) {
            xs.push(b.left - w / 2, b.right + w / 2);
            ys.push(b.top - height + top, b.bottom + top);
          }
          let best = Infinity, position;
          // 외계인까지 피할 자리가 없으면 주인공만 피해요 (말풍선이 사라지지 않게)
          for (const list of [avoid, sceneBodyBounds]) {
            for (const bx of xs) for (const by of ys) {
              if (bx < minX || bx > maxX || by < minY || by > maxY) continue;
              if (list.some(b => bx + w / 2 > b.left && bx - w / 2 < b.right &&
                  by - top + height > b.top && by - top < b.bottom)) continue;
              const distance = Math.hypot(bx - x, by - y);
              if (distance < best) { best = distance; position = { x: bx, y: by }; }
            }
            if (position) break;
          }
          if (!position) continue;
          ({ x, y } = position);
        }
        shoutBox = { x0: x - w / 2, x1: x + w / 2, y0: y - top, y1: y - top + height };
        UI.rr(shoutBox.x0, shoutBox.y0, w, height, 10, 'rgba(10,11,15,.62)');
        if (m.rtl) ctx.direction = 'rtl';
        lines.forEach((line, i) => UI.txt(line, x, y + size * i, size, '#F2E3C6', 'center', 900, korea ? w - 28 : undefined));
        ctx.direction = 'ltr';
        if (sub) UI.txt(sub, x, y + lineStep + 20 * p, 11 * p, COL.gold, 'center', 700, korea ? VW * .6 : undefined);
      }
      else { UI.rr(VW / 2 - 200, VH * .56 - 18, 400, 36, 10, 'rgba(10,11,15,.6)'); UI.txt(m.text, VW / 2, VH * .56, 15, COL.fg, 'center', 700, 380); }
    }
    ctx.globalAlpha = 1;
  }

  function drawPause() {
    ctx.fillStyle = 'rgba(0,0,0,.66)'; ctx.fillRect(0, 0, VW, VH);
    if (G.surrenderOpen) {
      const x = VW / 2, y = VH / 2;
      UI.panel(x - 208, y - 72, 416, 144);
      UI.txt(t_('duel.surrenderPrompt'), x, y - 29, 18, COL.fg, 'center', 800, 386);
      UI.btnWide('surrender:yes', x - 93, y + 29, 166, 42, 'back', t_('duel.surrender'), 'main');
      UI.btnWide('surrender:no', x + 93, y + 29, 166, 42, 'back', t_('x.cancel'), 'sub');
      return;
    }
    const px = VW * .07, pw = VW * .4, py = VH * .07, ph = VH * .86;
    UI.panel(px, py, pw, ph);
    UI.txt(t_('ui.09'), px + pw / 2, py + 24, 18, COL.fg, 'center', 800);
    // Language (모든 언어에서 영어 "Language" + 지구 아이콘)
    let y = py + 60;
    UI.rr(px + 14, y - 18, pw - 28, 36, 10, 'rgba(255,255,255,.04)', COL.gold, 1.5);
    UI.I.globe(px + 34, y, 20, COL.gold); UI.txt('Language', px + 52, y, 14, COL.fg, 'left', 700);
    UI.txt(I18N.LANG_NAMES[I18N.lang] + ' ▾', px + pw - 26, y, 14, COL.gold, 'right', 700);
    UI.hit('lang', px + 14, y - 18, pw - 28, 36);
    const rows = [['sound', 'speaker', t_('x.sound'), settings.sound], ['shake', 'wave', '', settings.shake], ['flash', 'star', '', settings.flash]];
    rows.forEach(([id, ic, label, on], i) => {
      const ry = y + 50 + i * 40;
      UI.I[ic](px + 34, ry, 20, COL.fg); if (label) UI.txt(label, px + 52, ry, 13, COL.muted, 'left', 600);
      UI.toggle(id, px + pw - 70, ry - 12, on);
    });
    UI.btnWide('surrender', px + pw * .3, py + ph - 40, 132, 42, 'back', t_('duel.surrender'), 'sub');
    UI.btnMain('resume', px + pw * .68, py + ph - 40, 32, 'play');
    if (G.langOpen) {
      // 언어 20개: 2열 × 10줄, 자기 표기 (ui.md)
      const langs = I18N.available(), lx = VW * .5, lw = VW * .44, top = VH * .07, rowH = Math.min(31, (VH * .86 - 20) / 10);
      UI.panel(lx, top - 8, lw, rowH * 10 + 16);
      langs.forEach((l, i) => {
        const col = i % 2, row = Math.floor(i / 2), tx = lx + 16 + col * lw / 2, ty = top + rowH / 2 + row * rowH, on = l === I18N.lang, rtl = l === 'he';
        if (on) UI.rr(tx - 8, ty - 13, lw / 2 - 16, 26, 8, 'rgba(217,174,79,.22)', COL.gold, 1.5);
        UI.txt(I18N.LANG_NAMES[l], rtl ? tx + lw / 2 - 30 : tx, ty, 14, on ? COL.gold : COL.fg, rtl ? 'right' : 'left', on ? 700 : 500);
        UI.hit('lang:' + l, tx - 8, ty - 13, lw / 2 - 16, 26);
      });
    }
  }

  function drawResult() {
    const { winner, t } = G.result, r = G.run, x = VW / 2;
    const title = t_(winner == null ? 'duel.draw' : winner === 0 ? 'duel.win' : 'duel.loss');
    UI.panel(x - 252, VH * .06, 504, VH * .88);
    UI.txt(title, x, VH * .16, 34, COL.fg, 'center', 900);
    if (r.deciding) UI.txt(t_('duel.decidingResult'), x, VH * .24, 14, COL.gold, 'center', 800);
    if (isTeamMatch()) ['A', 'B'].forEach((team, i) => {
      const members = teamOf(r, team), cx = x + (i === 0 ? -134 : 134);
      members.forEach((e, k) => UI.hero(e.country.key, cx + (k - (members.length - 1) / 2) * 52, VH * .60, 84, { flip: i === 1 }));
      UI.txt(t_(team === 'A' ? 'team.myTeam' : 'team.enemy'), cx, VH * .69, 15, COL.fg, 'center', 800, 200);
    });
    else r.countries.forEach((country, i) => {
      const cx = x + (i === 0 ? -134 : 134);
      UI.hero(country.key, cx, VH * .61, 120, { flip: i === 1 });
      UI.flag(country.iso, cx - 68, VH * .65 - 7, 22, 15);
      UI.txt(I18N.countryName(country), cx + 10, VH * .65, 17, COL.fg, 'center', 800, 110);
      UI.txt(t_(i === 0 ? 'duel.you' : 'duel.ai'), cx, VH * .71, 12, COL.gold, 'center', 800);
    });
    UI.txt(r.wins.join(' : '), x, VH * .47, 36, COL.gold, 'center', 900);
    ['A', 'B'].forEach((team, i) => {
      const cx = x + (i === 0 ? -134 : 134), color = team === 'A' ? '#8FDCCE' : '#FC9C8C';
      for (let n = 0; n < DUEL.wins; n++) {
        UI.circ(cx + (n - 1) * 15, VH * .76, 4, n < r.wins[i] ? color : COL.empty);
      }
    });
    if (t > .6) {
      UI.btnWide('restart', x - 110, VH * .83, 194, 44, 'play', t_('duel.replay'), 'main');
      UI.btnWide('quit', x + 110, VH * .83, 194, 44, 'back', t_('duel.select'), 'sub');
    }
  }

  let lastT, sampledFrame = false, fpsMs = 0, fpsFrames = 0, fpsPass = 0;
  document.addEventListener('visibilitychange', () => { sampledFrame = false; });
  // 미리보기·디버그용 진단 표시
  const preview = window.__AW_PREVIEW__ === true;
  const debug = new URLSearchParams(location.search).get('debug') === '1';
  const diag = preview || debug ? {
    on: true, errs: [], el: null,
    show(on) {
      this.on = on;
      if (this.el) this.el.hidden = !on;
    },
    err(m) { const s = String(m).split('\n').slice(0, 2).join(' | ').slice(0, 220); if (this.errs[this.errs.length - 1] !== s) this.errs.push(s); if (this.errs.length > 6) this.errs.shift(); },
    draw() {
      if (!this.el) { this.el = document.createElement('div'); this.el.style.cssText = 'position:fixed;left:4px;bottom:4px;z-index:9;max-width:70vw;font:10px/1.35 monospace;color:#F2E3C6;background:rgba(0,0,0,.72);padding:4px 6px;border-radius:6px;pointer-events:none;white-space:pre-wrap;word-break:break-all'; document.body.appendChild(this.el); }
      const i = R3D.built ? R3D.info() : null;
      const t = `3D · maxTex ${i ? i.maxTex : '-'} · filter ${UI.FILTER_OK ? 'O' : 'X'} · dpr ${(window.devicePixelRatio || 1).toFixed(1)} · ${innerWidth}×${innerHeight}${i && i.low ? ' · low' : ''}\n${navigator.userAgent.replace(/^Mozilla\/5\.0 /, '').slice(0, 110)}` + (G.scene === 'play' ? `\nAI dashes: ${G.fighters[1].dashCount}` : '') + (this.errs.length ? '\n⚠ ' + this.errs.join('\n⚠ ') : '');
      if (t !== this.last) { this.el.textContent = t; this.last = t; }
    },
  } : null;
  if (diag) {
    if (!debug) {
      try { diag.on = localStorage.getItem('aw.debug') !== '0'; } catch {}
    }
    diag.show(diag.on);
    const taps = [];
    window.addEventListener('pointerup', e => {
      if (!e.isPrimary || e.button !== 0 || e.clientX < 0 || e.clientX >= 40 || e.clientY < 0 || e.clientY >= 40) return;
      const now = performance.now();
      while (taps.length && now - taps[0] > 1500) taps.shift();
      taps.push(now);
      if (taps.length < 5) return;
      taps.length = 0;
      diag.show(!diag.on);
      try { localStorage.setItem('aw.debug', diag.on ? '1' : '0'); } catch {}
    }, true);
    window.addEventListener('error', e => diag.err((e.message || 'error') + ' @' + (e.filename || '').split('/').pop() + ':' + e.lineno));
    window.addEventListener('unhandledrejection', e => diag.err('promise: ' + (e.reason && (e.reason.message || e.reason))));
  }
  let simAcc = 0;
  function loop(t) {
    if (R3D.lost) {
      fullscreenControls.hidden = true;
      R3D.show(false);
      diag?.show(false);
      showWebGLNotice();
      return;
    }
    const elapsedMs = t - lastT || 0;
    simAcc += Math.min(elapsedMs / 1000, .25);
    lastT = t;
    if (fpsPass < 2 && sampledFrame && !document.hidden && elapsedMs > 0) {
      fpsMs += elapsedMs;
      fpsFrames++;
      if (fpsMs >= 3000) {
        const fps = fpsFrames * 1000 / fpsMs;
        if (fpsPass === 0 && fps < 40) {
          R3D.lowQuality(.75);
          fpsPass = 1;
        } else {
          if (fpsPass === 1 && fps < 30) R3D.lowQuality(.6);
          fpsPass = 2;
        }
        fpsMs = fpsFrames = 0;
      }
    }
    try {
      for (let steps = 0; simAcc >= SIM_STEP && steps < 8; steps++) {
        simAcc -= SIM_STEP;
        update(SIM_STEP);
      }
      if (simAcc >= SIM_STEP) simAcc %= SIM_STEP;
      draw(Math.min(.1, elapsedMs / 1000));
    } catch (err) { console.error(err); diag?.err(err && (err.stack || err.message) || String(err)); }
    sampledFrame = G.scene === 'play' && !portrait() && !document.hidden;
    if (diag?.on) diag.draw();
    requestAnimationFrame(loop);
  }

  // 시작 순서: SDK 초기화 → 에셋 로딩 → 로딩 끝 알림 → 시작 화면
  requestAnimationFrame(loop);
  const sdkInit = Promise.race([
    Promise.resolve().then(() => Platform.init()).catch(err => console.warn('[Platform] init 실패 → 광고 없이 진행', err)),
    new Promise(r => setTimeout(r, 5000)),
  ]);
  sdkInit.then(loadAssets).then(() => {
    try { Platform.loadingFinished(); } catch (err) { console.warn('[Platform] loadingFinished 실패', err); }
    G.scene = 'title';
  });
})();
