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
    proj(x, y, height = 0, forArrow = false) {
      const p = roomRenderer.proj(inRoom(x), inRoom(y), inRoom(height), forArrow);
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
        { ...options, below: inRoom(options.below || 0), lift: options.lift == null ? undefined : inRoom(options.lift) });   // 높이를 안 주면 그 자리 층 높이 (render3d autoLift)
    },
    decal(tex, x, y, width, depth, options = {}) {
      roomRenderer.decal(tex, inRoom(x), inRoom(y), inRoom(width), inRoom(depth),
        { ...options, clip: options.clip && [options.clip.x0, options.clip.y0, options.clip.x1, options.clip.y1].map(inRoom), lift: options.lift == null ? undefined : inRoom(options.lift) });
    },
    blob(x, y, radius, alpha, effect, lift = 0) {
      roomRenderer.blob(inRoom(x), inRoom(y), inRoom(radius), alpha, effect, inRoom(lift));
    },
    impactLight(x, y, intensity) {
      roomRenderer.impactLight(inRoom(x), inRoom(y), intensity);
    },
    model(name, x, y, height, o = {}) { return roomRenderer.model(name, inRoom(x), inRoom(y), inRoom(height), { ...o, bob: inRoom(o.bob || 0), lift: inRoom(o.lift || 0) }); },
    hasModel: name => roomRenderer.hasModel?.(name),
    setPlatform(p) { roomRenderer.setPlatform?.(p && { ...p, x0: inRoom(p.x0), y0: inRoom(p.y0), x1: inRoom(p.x1), y1: inRoom(p.y1), h: inRoom(p.h), shape: p.shape?.map(q => ({ x: inRoom(q.x), y: inRoom(q.y) })),
      ups: p.ups?.map(u => ({ ...u, x0: inRoom(u.x0), y0: inRoom(u.y0), x1: inRoom(u.x1), y1: inRoom(u.y1), h0: inRoom(u.h0), h1: inRoom(u.h1), base: u.base && { x0: inRoom(u.base.x0), y0: inRoom(u.base.y0), x1: inRoom(u.base.x1), y1: inRoom(u.base.y1) } })),
      ramps: p.ramps?.map(q => ({ ...q, x0: inRoom(q.x0), y0: inRoom(q.y0), x1: inRoom(q.x1), y1: inRoom(q.y1), h0: inRoom(q.h0), h1: inRoom(q.h1) })) }); },   // 계단·사다리도 방 단위로
    clipArena(context) { clipRoom(context, roomRenderer.clipArena); },
    clipEffectTop(context) { clipRoom(context, roomRenderer.clipEffectTop); },
    effectTop() { return (roomRenderer.effectTop?.() ?? 0) * roomScale; }   // 효과 그림이 잘리는 윗선 (proj의 y와 같은 단위)
  });
  const SIM_STEP = 1 / 60;
  const ELEM_COAT = {
    skills: {
      'chile-2': 'wind', 'hungary-2': 'earth', 'poland-2': 'fire', 'chile-1': 'wind',
      'slovakia-1': 'earth', 'newzealand-2': 'nature', 'newzealand-1': 'nature',
      'sweden-2': 'gold', 'japan-2': 'wind', 'denmark-2': 'earth', 'japan-1': 'water',
      'lithuania-1': 'lightning', 'denmark-1': 'earth', 'greece-1': 'gold', 'czechia-1': 'earth',
      'portugal-2': 'wind', 'usa-1': 'fire', 'austria-2': 'earth',   /* 스위스1 얼음 빛 끔 (게임 1 사용자 2026-12-12 "하얀색으로 보이게 하지말고") */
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
  // 맞는 동작 (GDD 3-3 F, 사용자 "[제안]대로 맞는 동작 반영"): 그림만 — 자세 이름별로 나눠 둬요(나중에 디자인 그림으로 바꾸기 쉽게)
  const HIT_POSE = { recoil: { dur: .25, lean: .55 }, down: { dur: .95, fly: .25, lie: .45, lean: 1.35 }, float: { dur: .4, up: 26 } };
  // 기본공격 막기 (GDD 3-3 G, 사용자 "공격하는 방향 반대 키를 누르면 막기"): 상대 80 안 · 상대 반대쪽 ±60° 입력 = 뒷걸음 50% + 막기
  const GUARD = { range: 80, skillWindow: 3, cone: Math.cos(Math.PI / 3), back: .5, push: 10, attackerStun: .2, breakAt: 3, breakT: .5, reset: 1.5, fx: .3 };   // fx = 막기 불꽃 6칸 × 0.05초 (디자인 fx/block, 2026-12-13)
  function setHitPose(a, name, nx, heavy = false) {
    if (!a || a.type !== 'hero' || a.dead) return;
    if (a.jumpT > 0 && name !== 'down') name = 'float';
    a.recoilSide = -(a.recoilSide || 1);
    a.hitPose = { name, heavy, t: 0, dur: HIT_POSE[name].dur, side: name === 'recoil' ? (Math.abs(nx) > .3 ? Math.sign(nx) : a.recoilSide) : (Math.sign(nx) || 1) };
  }
  const reactArt = h => !!h && UI.img['react/' + h.country?.key]?.naturalWidth > 0;   // 맞기·일어나기·막기 그림 (디자인 A-3, react/<나라> 5칸)
  // 기획 2026-12-13 EDD2-46 반응과 기존 시연 주소를 함께 써요.
  const REACT_ALIASES = { knockback: 'wave', down: 'charge', launch: 'rise', spin: 'vortex' };
  const REACT_KINDS = Object.keys(DUEL.reactDefault);
  const REACT2_CELLS = { fly: [0, 1], lie: [2], spin: [3, 4], kneel: [5] };
  const REACT_FX = ['skid-dust', 'skid-splash', 'vortex-wind', 'wall-hit', 'elem-fire', 'elem-ice',
    'elem-lightning', 'elem-water', 'elem-earth', 'elem-gold', 'bind-vine', 'bind-stone', 'bind-ice', 'drag-mark'];
  const REACT_TILE = { ice: 'bind-ice', nature: 'bind-vine' };
  const REACT_SOUND = { slam: 'bigThud', rise: 'swing', wave: 'impact', vortex: 'swing', charge: 'impSmash', volley: 'hit' };
  const react2Art = h => !!h && UI.img['react2/' + h.country?.key]?.naturalWidth > 0;
  const REACT_Q = (() => {
    const key = /[?&]react=(\w+)/.exec(location.search)?.[1];
    const kind = REACT_ALIASES[key] || key;
    return REACT_KINDS.includes(kind) ? kind : null;
  })();
  function reactSpecFor(id) {
    const base = REACT_Q ? { kind: REACT_Q } : DUEL.skillReact[id];
    return base && { ...DUEL.reactDefault[base.kind], ...base };
  }
  function shakeReact(h) {
    if (h === myFighter() && skillShakeEnabled()) G.shake = Math.max(G.shake, 5);
  }
  function startReact(a, spec, nx, ny) {
    if (!a || a.type !== 'hero' || a.dead || !spec || a.react || fighterProtected(a) || skillCasting(a)) return false;
    const { kind, el, kneel } = spec;
    const time = clamp(spec.time, 0, DUEL.reactRule.maxLock);
    const len = Math.hypot(nx, ny);
    const dx = len ? nx / len : 1, dy = len ? ny / len : 0;
    const dist = spec.speed ? Math.hypot(dx * spec.speed[0], dy * spec.speed[1]) / STATUS.KNOCK_DRAG : spec.dist || 0;
    const move = Math.min(time, spec.move ?? (dist ? time : 0));
    a.react = { kind, t: 0, time, move, up: spec.up || 0, dist, height: spec.height || 0, spin: spec.spin || 0,
      nx: dx, ny: dy, side: spec.side || Math.sign(dx) || 1, aim: Math.atan2(-dy, -dx), lock: spec.lock !== false, el, kneel };
    if (a.react.lock) {
      a.hitPose = a.swing = a.moveDash = a.dashJump = a.kb = a.skillKnock = a.skillRecoil = a.motionHit = null;
      a.mvK = a.skillLiftT = 0;
      a.guarding = false;
    }
    if (REACT_SOUND[kind]) AUDIO.play(REACT_SOUND[kind]);
    if (kind === 'slam' || kind === 'charge') shakeReact(a);
    return true;
  }
  const reactFalls = r => r.wall || r.fall || ['slam', 'rise', 'wave', 'vortex', 'charge'].includes(r.kind);
  function reactPhase(r) {
    if (reactFalls(r) && r.t >= r.time - r.up && (!r.fall || r.landed)) return 'getup';
    if (r.wall || r.fall || r.kind === 'slam' || r.kind === 'wave') return 'lie';
    if (r.kind === 'volley' && r.kneel && r.t >= r.move) return 'kneel';
    if (r.t < r.move && r.kind === 'vortex') return 'spin';
    if (r.t < r.move && r.height) return 'fly';
    return reactFalls(r) ? 'lie' : 'recoil';
  }
  // 팀전에서 쓰러진 장수 = 누운 그림 fallen/<나라> (맞는 반응 'lie'와 같은 그림, B2-014 후속) — 1대1 KO 연출은 그대로(옅어지고 납작해짐) · 그림 없는 나라도 그대로
  const downArt = h => h?.dead && G.scene === 'play' && isTeamMatch() && UI.img['fallen/' + h.country.key]?.naturalWidth ? 'fallen/' + h.country.key : null;
  function reactFolder(h) {
    if (!h.react) return 'react';
    const phase = reactPhase(h.react);
    if (phase === 'lie' && h.react.kind === 'slam' && UI.img['fallen/' + h.country.key]?.naturalWidth) return 'fallen';
    if (phase === 'getup' && reactArt(h)) return 'react';
    return phase !== 'recoil' && react2Art(h) ? 'react2' : 'react';
  }
  const reactLift = h => {
    const r = h.react;
    if (!r || r.wall || r.fall || r.t >= r.move) return 0;
    const q = r.t / r.move;
    return r.height * (r.kind === 'vortex' ? Math.sin(Math.PI * q) : 4 * q * (1 - q));
  };
  function stepReact(h, dt) {
    const r = h.react;
    if (!r) return;
    const p0 = r.move ? Math.min(1, r.t / r.move) : 1;
    r.t += dt;
    const p1 = r.move ? Math.min(1, r.t / r.move) : 1;
    if (!r.deferred && !r.wall && !r.fall && r.dist && p0 < p1) {
      const travel = q => r.kind === 'vortex' ? Math.max(0, (q - .75) * 4) : q * (2 - q);
      const orbit = q => Math.min(1, q / .75) * Math.PI * 2 * r.spin;
      const radius = r.kind === 'vortex' ? 16 : 0;
      const forward = r.dist * (travel(p1) - travel(p0)) + radius * (Math.cos(orbit(p1)) - Math.cos(orbit(p0)));
      const cross = radius * (Math.sin(orbit(p1)) - Math.sin(orbit(p0)));
      const dx = r.nx * forward - r.ny * cross, dy = r.ny * forward + r.nx * cross;
      const x = h.x, y = h.y, floor = lvl(h), distance = Math.hypot(dx, dy);
      displaceStatus(h, dx, dy, distance);
      clampFighter(h);
      if (reactFalls(r)) {
        if (lvl(h) < floor) r.fall = true;
        else if (distance > .001 && Math.hypot(h.x - x - dx, h.y - y - dy) > .01) {
          r.wall = true;
          shakeReact(h);
          AUDIO.play('impact');
          G.fx.push({ kind: 'hitReactWall', x: h.x, y: h.y, lift: h.platLift || 0, t: 0, life: .24 });
        }
      }
    }
    if (reactFalls(r) && !r.landed && (r.wall || r.fall || p1 >= 1) && (h.platLift || 0) <= liftFor(h) + .01) {
      r.landed = true;
      const lift = h.platLift || 0;
      G.fx.push({ kind: 'dust', x: h.x, y: h.y, lift, t: 0, life: .35, from: h.reactSrc });
      G.fx.push({ kind: 'hitReactMark', x: h.x, y: h.y, lift, t: 0, life: 2, from: h.reactSrc });   // from = 넘어뜨린 스킬 (GDD 0-33: 그 스킬이 끝나면 자국도 같이 없어져요)
      if (r.kind === 'rise') AUDIO.play('midThud');
      if (r.kind === 'charge') AUDIO.play('bigThud');
    }
    if (r.t + 1e-9 >= r.time) {
      if (r.fall && !r.landed) {
        r.lock = false;
        return;
      }
      h.react = null;
      if (reactFalls(r)) h.inv = Math.max(h.inv || 0, DUEL.reactRule.getUpInv);
    }
  }
  function reactMotion(h) {
    const r = h.react, phase = reactPhase(r), folder = reactFolder(h);
    const q = Math.min(1, r.t / r.time), lying = 1.35 * r.side, oy = reactLift(h);
    const rehit = Math.max(0, 1 - (G.combatT - (h.reactRehit ?? -Infinity)) / .08);
    const bump = r.side * .16 * rehit;
    if (folder === 'fallen' || folder === 'react2' || (phase === 'getup' && reactArt(h))) return { rot: bump, oy };
    if (phase === 'spin') return { rot: bump, oy };
    if (phase === 'lie') return { rot: lying + bump, oy: 0, sy: .92 };
    if (phase === 'getup') return { rot: lying * clamp((r.time - r.t) / r.up, 0, 1), oy: 0 };
    if (phase === 'fly') return { rot: lying * Math.min(1, r.t / r.move), oy };
    if (phase === 'kneel') return { rot: r.side * .35, oy: -8, sy: .75 };
    const lean = r.kind === 'stun' ? Math.sin(q * Math.PI * 2) : Math.sin(q * Math.PI);
    return { rot: bump + r.side * (r.kind === 'bind' ? -.35 : .55) * lean, oy };
  }
  function reactCell(h) {
    if (h?.react && !h.dead) {
      const r = h.react, phase = reactPhase(r), folder = reactFolder(h);
      if (folder === 'fallen') return 0;
      if (phase === 'getup' && folder === 'react') return reactArt(h) ? (r.time - r.t > r.up / 2 ? 2 : 3) : null;
      if (folder === 'react2') {
        const cells = REACT2_CELLS[phase] || REACT2_CELLS.lie;
        const q = phase === 'spin' ? (r.t / r.move * r.spin * 2) % 1 : Math.min(.999, r.t / (r.move || r.time));
        return cells[Math.floor(q * cells.length)];
      }
      return reactArt(h) && phase === 'recoil' && !(r.kind === 'stun' && r.t > .12) ? (r.kind === 'bind' ? 0 : 1) : null;
    }
    if (!reactArt(h) || h.dead) return null;
    const p = h.hitPose;
    if (p) { const q = clamp(p.t / p.dur, 0, 1);
      if (p.name === 'recoil') return p.heavy ? 1 : 0;
      if (p.name === 'down') { const P = HIT_POSE.down, l = (P.fly + P.lie) / P.dur; if (q >= l) return q < l + (1 - l) / 2 ? 2 : 3; return null; } }
    if (h.guarding && !h.swing) return 4;
    return null;
  }
  function hitPoseMotion(h) {   // 자세 → 그림 변형 { rot, oy, sy }
    if (h.react && !h.dead) return reactMotion(h);
    const p = h.hitPose; if (!p) return null;
    if (reactCell(h) != null) return { rot: 0, oy: 0 };   // 그림이 자세를 보여 줘요
    const q = clamp(p.t / p.dur, 0, 1), P = HIT_POSE[p.name];
    if (p.name === 'recoil') return { rot: p.side * P.lean * Math.sin(Math.PI * q), oy: 0 };
    if (p.name === 'float') return { rot: p.side * .2 * Math.sin(Math.PI * q), oy: P.up * Math.sin(Math.PI * q) };
    const f = P.fly / P.dur, l = (P.fly + P.lie) / P.dur;   // 넘어짐: 뒤로 날아가며 눕고 → 누워 있다가 → 일어나요
    const lean = q < f ? P.lean * q / f : q < l ? P.lean : P.lean * (1 - (q - l) / (1 - l));
    return { rot: p.side * lean, oy: q < f ? 30 * Math.sin(Math.PI * q / f) : 0, sy: q >= f && q < l ? .92 : 1 };
  }
  const MOVE_FEEL = { start: .06, stop: .045, swing: .3, follow: .65 };   // 이동 감각 (GDD 3-3 B [제안])
  const MELEE_FEEL = { window: .5, buffer: .09, stop: .03, stop3: .06, knock: 10, knock3: 30, kbTime: .1, stagger: .25 };   // 치기 손맛 (사용자 2026-12-12, GDD 3-3 [제안])
  const ACTOR_SCALE = 0.8;   // 장수·일반 외계인 크기를 조정하려면 이 값을 바꾸세요.
  const SKILL_SIZE = { 'chile-1': .75, 'chile-2': .75, 'denmark-2': 1.7, 'colombia-1': 1.6 };   // 스킬 그림·판정 크기 비율 — 사용자가 조정 · 덴마크2 1.7·콜롬비아1 1.6 (게임 1 dd3e238d 사용자 2026-12-12)
  const actorScale = a => a.type === 'boss' ? 1 : ACTOR_SCALE;
  const LOUNGE = Object.create(null);   // 층 = 라운지 (맵-기준 3절, 사용자 2026-12-13): 높은 층에서 쓴 범위·장판 스킬이 그 층보다 크면 잘리지 않게 층 크기에 맞춰 줄인 비율 (쓸 때 정해요)
  const loungeRatio = id => (activeSkill?.id === id ? activeSkill?.lounge : LOUNGE[id]) ?? 1;
  const skillSizeRatio = (id, source = activeSkill?.id === id ? activeSkill : null) =>
    (SKILL_SIZE[id] ?? 1) * (source?.lounge ?? loungeRatio(id)) * (source?.rangeScale ?? 1);
  // 판정만 따로 (게임 1 덴마크2, 사용자 2026-12-12 "그림 1.7·범위 1.5배"): 맞는 반지름·장판·조준 고리는 이 값, 그림은 SKILL_SIZE 그대로 (라운지 비율은 같이 곱해요)
  const SKILL_HIT_SIZE = { 'denmark-2': 1.5 };
  // 스킬 그림만 작게 (사용자 "스킬 이펙트 크기좀 줄여라" 2026-12-07 → 0.7배 · 그림만 · 화면을 많이 덮는 위 20개, test/skillsize.js 잰 순서 review-6/skillsize-1207.json)
  //   맞는 범위(판정)·장판 크기는 skillSizeRatio 그대로 — 여기 값은 터짐·맞음·바닥 그림 크기에만 곱해요
  const SKILL_FX = { 'japan-1': .7, 'mexico-1': .7, 'lithuania-1': .7, 'austria-2': .7, 'switzerland-1': .7, 'netherlands-2': .7, 'israel-2': .7, 'usa-1': .7, 'denmark-1': .7, 'australia-2': .7, 'poland-2': .7, 'greece-1': .7, 'portugal-2': .7, 'spain-2': .7, 'sweden-1': .7, 'denmark-2': .7, 'finland-2': .7, 'hungary-2': .7, 'canada-2': .7, 'newzealand-2': .7 };
  const skillFxRatio = (id, source) => skillSizeRatio(id, source) * (SKILL_FX[id] ?? 1);
  // 스킬 정리 (기본, 사용자 2026-12-06 · ?fx=full 이면 끔): 30개국 모두. 한 순간 = 본 그림 + 맞는 그림 + 마지막 터짐(fx3)
  // 그림은 지우지 않고 그리기만 건너뛰어요. 피해·판정·시간표는 그대로 (그리기 함수만 막음)
  //   끄는 것: 장수 둘레 기운(aura) · 파편(debris·dust) · 잔상(after·속도선 common-line) · 총 연기(common-smoke) · 바닥 자국(ground-muted·균열·충격파·먼지·고리) · 외계인마다 상태 고리 · 원소 고리
  //            빛기둥·화면 어둠(spotlight) · 날씨 번개(weather) · 별 번쩍(fx-star) · 원소 입자(particle) · 한국 흰 섬광
  const FX_LITE = !!window.DATA.TRIAL?.fxLite;   // 기본 켬, 30개국 (사용자 2026-12-06) · ?fx=full 이면 끔
  const FX_LITE_CUT = /skill\/seq\/common-(smoke|line)|skill\/seq\/aura-|skill\/seq\/[\w]+-debris|korea-dust|skill\/seq\/[\w-]+-after\b|[|/]ground-muted|extra\/(ground-crack|motion-dust|motion-ring|shockwave-ring|status-ring|spotlight-|weather-)/;   // ring-<원소>는 조준 표시·사거리 원·장판 범위에도 써서 여기서 막지 않아요 — 꾸밈으로 쓰는 곳만 runeRing(…, deco)로 꺼요 (2026-12-06 조준 표시가 사라진 회귀)
  const fxLite = () => FX_LITE && G.scene !== 'select' && G.scene !== 'title';
  if (FX_LITE && R3D.sprite && R3D.decal) {
    const os = R3D.sprite, od = R3D.decal, cut = t => fxLite() && FX_LITE_CUT.test(t?.userData?.key || '');
    R3D.sprite = function (t) { if (!cut(t)) return os.apply(this, arguments); };
    R3D.decal = function (t) { if (!cut(t)) return od.apply(this, arguments); };
    const oa = FX.art; FX.art = function (name) { if (fxLite() && name === 'fx-star') return true; return oa.apply(this, arguments); };   // true = 그렸다고 해서 코드 예비 도형도 안 그려요
  }
  const TURKIYE1 = { FAN_R: 300, FAN_HALF: 40,   /* 맞는 자리 = 포대 앞 부채꼴 (게임 1 사용자 2026-12-12 [추천], 피해 그대로) */ TICK_MUL: .25,   /* 게임 2 값 그대로 (게임 1 12-06 ×.18은 안 가져옴) */ BLADE_MUL: .33, SPREAD: 15, WIDTH: 40, RANGE: 300 };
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
      fear: '#f0a2ef', dot: '#89dc66', weaken: '#ff9a98', seal: '#8dc5ff', gather: '#9de799', wall: '#ffc384',
      confuse: '#ffe07a', shotSlow: '#7fc4ff' },   // 혼란·사격 둔화 (EDDIE-58, skill-extra 2)
  };
  const STATUS_KINDS = Object.keys(STATUS.COLOR);
  // 기획 after-effect 889b3c7
  const AFTER_EFFECT = {
    'x-confuse': { kind: 'confuse', time: .8 },     // 장애물에 부딪힘 → 장수 반대쪽으로 비틀비틀 (보스 절반 0.4)
    'x-shotSlow': { kind: 'shotSlow', time: 2 },    // 물·얼음 스킬 10개 → 쏘는 간격 ×1.5 (보스 절반 1)
    'luxembourg-1': { kind: 'stun', time: .4 },
    'luxembourg-2': { legacy: true, kind: 'fear', time: 1, power: 120, bossStun: .3 },
    'ireland-1': { kind: 'flinch', time: STATUS.FLINCH_TIME },
    'ireland-2': { kind: 'mark', time: STATUS.MARK_TIME, power: STATUS.MARK_POWER },
    'switzerland-1': { kind: 'slow', time: STATUS.SLOW_TIME, power: .3 },
    'card-ice': { kind: 'slow', time: 1.5, power: .5 },   // 얼음 화살 카드: 50% 느려짐, 맞은 때부터 1.5초 (앞 0.6초는 꽁꽁 얼어요 — cardIce)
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
    'australia-2': { kind: 'pull', time: 0, power: 90, zone: true, bossPower: 45 },   // 게임 1 dd3e238d (사용자 2026-12-12 "끌어당겨" · "끌기 3배(90)"): 도는 회오리가 소환진 전체를 끌어요 — 전: 띄우기 lift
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
  // 게임 화면에 키보드 포커스 (사용자 2026-12-14 WASD 안 눌림 예방 ①): 처음 열 때 자동으로, 화면을 누를 때마다 다시 — 미리보기·사이트 틀(iframe) 안에서도 첫 클릭 없이 키가 먹어요.
  //   포커스는 우리 틀 안에서만 옮겨요(부모 페이지를 건드리지 않음). 스크롤 없이(preventScroll).
  cv.tabIndex = -1; cv.style.outline = 'none';
  const focusGame = () => { try { window.focus(); cv.focus({ preventScroll: true }); } catch {} };
  if (!['poki', 'crazygames', 'gamedistribution'].includes(window.Platform?.name)) { focusGame(); window.addEventListener('load', focusGame, { once: true }); }   // 열 때 자동 포커스는 우리 웹·Steam·미리보기만 — 포털은 사이트가 틀 포커스를 다뤄요(페이지 스크롤·포커스 가로채기 방지), 화면을 누르면 어디서나 포커스
  cv.addEventListener('pointerdown', focusGame);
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
  // (출시팀 부탁 2026-12-14 오프닝 싸움 장면 녹화)
  const recording = new URLSearchParams(location.search).get('rec') === '1';
  // (출시팀 부탁 2026-12-14 오프닝 싸움 장면 녹화)
  const recShadows = new WeakSet();
  let recShakeMul = 1;
  const shakeEnabled = () => recording || settings.shake;
  let recTime = 0;
  const gameNow = () => recording ? recTime * 1000 : performance.now();
  const QUALITY_LEVELS = ['low', 'mid', 'high'];
  const QUALITY_MAX = window.Platform?.qualityMax || (window.Platform?.name === 'steam' ? 'high' : 'mid');
  const QUALITY_DEFAULT = window.Platform?.qualityDefault || (window.Platform?.name === 'poki' ? 'low' : 'auto');
  const qualityAllowed = level => level === 'auto' || (QUALITY_LEVELS.includes(level) && QUALITY_LEVELS.indexOf(level) <= QUALITY_LEVELS.indexOf(QUALITY_MAX));
  const queryQuality = new URLSearchParams(location.search).get('q');
  let qualityChoice = recording ? 'high' : QUALITY_LEVELS.includes(queryQuality) ? QUALITY_LEVELS[Math.min(QUALITY_LEVELS.indexOf(queryQuality), QUALITY_LEVELS.indexOf(QUALITY_MAX))]
    : qualityAllowed(settings.quality) ? settings.quality : QUALITY_DEFAULT;
  const touchQuality = () => navigator.maxTouchPoints > 0 || !!window.matchMedia?.('(pointer: coarse)').matches;
  const initialQuality = () => qualityChoice !== 'auto' ? qualityChoice : touchQuality() ? 'mid' : QUALITY_MAX;
  let qualityLevel = initialQuality(), requestedQuality = qualityLevel, qualityRevision = 0;
  const particleParity = new WeakMap();
  let particleIndex = 0;
  function showParticle(p) {
    if (qualityLevel !== 'low') return true;
    if (!particleParity.has(p)) particleParity.set(p, particleIndex++ % 2 === 0);
    return particleParity.get(p);
  }
  const qualityDpr = dpr => qualityLevel === 'low' ? .75 : Math.min(dpr, qualityLevel === 'mid' ? 1.5 : 2);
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
  // 게임 1 src/edition.js에서 '스팀판만' 켜는 기능 중 게임 2가 따라가는 것 (v90, EDD2-15): 명대사 외침(EDDIE-119) · 언어 안내(EDDIE-123, 기획 G2 GDD 1-F)
  //   게임 2는 아직 스팀 판(Platform.name 'steam')이 없어서 두 판 모두 켜요(개발팀장 v90 "스팀판·웹판 공통") — 판마다 다르게 하려면 이 표 한 곳만 고쳐요
  //   v91 (사용자 확정 12-17, 게임 1 EDDIE-119 · G2 GDD 1-C): 거친 말 명대사 09 독일·20 뉴질랜드는 스팀판만(게임 1 edition.js와 같은 판 구분 Platform.name 'steam') — 웹판은 예전 외침 · ?roughshout=1 = 웹 점검
  //   v92 (GDD 1-A 0-33, 사용자 "스팀판만" 12-17): 스킬 끝 정리 규칙 — ① 돌진이 끝나면 내리기 ② 돌진 그림은 장수와 한 몸(B2-018 일본1 파도) ③ 스킬 흔적 금지 · 스팀판만, ?rule033=1 = 웹 점검 (꺼져 있으면 예전 그대로)
  //     이름은 게임 1 zero33-설계.md와 같게: 판 스위치 EDITION.skillCleanEnd · 정리 함수 cleanupSkill(source) · 한 몸 시트 칸 표 RIDE_SEQ
  //   B2 (게임 1 c416a351 B-026, 디자인 12-17): fxNoFloorCut = 가운데 기준 스킬 효과판이 바닥 아래로 내려간 부분을 바닥이 가리지 않게 (멕시코1 바람 등) · 스팀판만, ?nofloorcut=1 = 웹 점검 (웹은 게임 1도 사용자 확인 대기)
  //   v93 (기획 12-18 'A', GDD 1-C = 게임 1 EDDIE-121 스팀판 결정): 명대사 외침은 스팀판만 — 웹판은 옛 외침·소리 그대로 (v90 '두 판 공통'을 바로잡음) · ?famousshout=1 = 웹 점검
  const EDITION = Object.freeze({ famousShout: window.Platform?.name === 'steam' || /[?&]famousshout=1\b/.test(location.search), langNotice: true, roughShout: window.Platform?.name === 'steam' || /[?&]roughshout=1\b/.test(location.search),
    skillCleanEnd: window.Platform?.name === 'steam' || /[?&]rule033=1\b/.test(location.search),
    holdShoutForVoice: window.Platform?.name === 'steam' || /[?&]holdshout=1\b/.test(location.search),   // 명대사 글자를 목소리 길이만큼 (게임 1 EDDIE-120과 같은 이름·점검 주소)
    fxNoFloorCut: window.Platform?.name === 'steam' || /[?&]nofloorcut=1\b/.test(location.search),
    stageLayout: window.Platform?.name === 'steam' || /[?&]stagelayout=1\b/.test(location.search) });   // 단계 그림 자리·크기 다듬기 표 STAGE_LAYOUT (게임 1 e576eda3·bc589d61 EDDIE-56, 프랑스1)
  // 스팀판 전용 그림 (게임 1 src/assets-steam과 같은 것 — 게임 2는 같은 폴더에 <이름>-steam.webp로 둬요, 웹 빌드는 tools/release-skip.js ⑦로 빠져요): 이 표에 이름 한 줄 · ?steamart=1 = 웹 점검
  //   B2-022 (게임 1 B-031 84e35633, 디자인 12-18): 큰 급 스킬 어둠 비네트를 화면 전체로 늘리면 모서리 안쪽 ㄱ자 곧은 선이 보이던 것 — 곧은 선 없애고 가장자리를 남색으로 부드럽게
  const STEAM_ART = new Set(['extra/spotlight-vignette']);
  const steamArtOn = window.Platform?.name === 'steam' || /[?&]steamart=1\b/.test(location.search);
  const artFor = name => steamArtOn && STEAM_ART.has(name) ? name + '-steam' : name;
  const STORY_ON = /[?&]story=1\b/.test(location.search);   // 스토리(장수 오프닝 영상) 끔 — 게임 2는 스토리 없음(사용자 2026-12-16, GDD 0-3). 코드·영상·자막은 보관, 시험용 ?story=1만 켜요
  // 언어 안내 (기획 G2 GDD 1-F = 게임 1 EDDIE-122·123, v90): Language를 직접 고른 적 없을 때만 ① 장수 고르기 제목 아래 한 줄(영어, 두 문구 이어서) — 첫 판 전까지
  //   ② 첫 판이 시작될 때 한 번, 그 나라 말로 바뀐 바로 뒤 화면 위 3초 알림 lang.notice.change(그 나라 말) — 저장해서 다시 안 나와요. 버튼 없이 글만. 켜는 판은 위 EDITION.langNotice
  const LANG_NOTICE = { keys: ['lang.notice.pick', 'lang.notice.change'], showT: 3 };
  let langNoticeDone = store.get('langNoticeDone', false);
  const langNoticeOn = () => EDITION.langNotice && !langPick && !langNoticeDone;
  function showLangNotice(c) {   // ② 첫 판 시작 (싸움이 시작되는 순간, 조작 안내와 같이)
    if (!langNoticeOn() || !c) return;
    notice(I18N.t(LANG_NOTICE.keys[1], null, c.lang), 'lang', 4, LANG_NOTICE.showT);
    langNoticeDone = true; store.set('langNoticeDone', true);
  }
  if (window.OpeningVideo) OpeningVideo.langOf = key => langPick || COUNTRIES.find(c => c.key === key)?.lang || 'en';   // 오프닝 영상·자막 언어 (사용자 2026-12-14 오프닝 영상 코드 먼저)
  I18N.set('en');

  // ---------- 화면 크기 ----------
  let W = 0, H = 0, DPR = 1, U = 1, VW = 844, VH = 390;
  const fieldBox = { x: 0, y: 0, w: DUEL.view.w, s: 1 };
  function resize() {
    DPR = qualityDpr(window.devicePixelRatio || 1);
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
  roomRenderer.setQuality?.(qualityLevel);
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

  // 장수 초월 (GDD 1-E, 사용자 2026-12-16 "캐릭터 초월 시키게해줘" → 기획 세션 "게임 1에서 초월하면 게임2에도 자동으로" · "모든건 미국 기준의 능력치만큼" · "사람만 쌔져"):
  //   초월은 게임 1이 정하고(그 나라로 번 돈 합계 · 미국은 스테이지 6) 게임 2는 넘겨받은 '초월한 나라 목록'만 읽어요 — 스팀 steamShared.g2Trans(나라 key 배열) · 웹 저장 aw.trans(같은 모양, 웹판 기준은 기획 [제안] 대기) · 시험용 ?trans=1
  //   초월한 장수: 체력·치기·쏘기·스킬 배율이 미국(1위) 값으로 · 사람(내 장수)만, 모든 모드 · 미국은 이미 최고라 [제안] 범위 스킬 +10% · 겉모습: 이름 옆 ★, 발밑 금빛 고리(임시)
  // ↳ 2026-12-16 기획: 초월 = 게임 1 진화(2단계)로 하나 — 0·1·2단계. 1단계: 스킬1 세짐(+무기 모습). 2단계: 스킬2도 세짐 + 미국 능력치 + 변신 모습 + 초월 연출 · 미국은 2단계 때 범위 +10%
  //   읽는 곳: 스팀 steamShared.g2Evo {나라 key: 단계} (게임 1이 써요) · 예전 g2Trans 목록 = 2단계 · 웹 저장 aw.evo(같은 모양) · 시험용 ?evo=0|1|2 (예전 ?trans=1 = 2단계)
  const TRANS = { usaRange: .10, col: '#E8C04A' };
  const EVO = { skill: [0, .30, .30], range: [0, .15, .15] };   // 게임 1 EDDIE-112 확정(기획 GDD 1-E 175d0a0): 1단계 스킬1 피해 +30%·범위 +15%, 2단계 스킬2도 같은 폭 (판정 금고 300·900은 게임 1)
  const EVO_Q = (() => { const q = new URLSearchParams(location.search), v = q.get('evo') ?? (q.get('trans') === '1' ? '2' : q.get('trans') === '0' ? '0' : null); return v == null ? null : Math.max(0, Math.min(2, Math.floor(+v) || 0)); })();
  const TRANS_Q = EVO_Q;
  const evoClamp = v => Math.max(0, Math.min(2, Math.floor(+v) || 0));
  function evoOf(country, entry) {
    if (!country || (entry && entry.ctrl !== 'local')) return 0;
    if (EVO_Q != null) return EVO_Q;
    try { const sh = window.steamShared?.get?.(); const e = sh?.g2Evo; if (e && typeof e === 'object') return evoClamp(e[country.key]); if (Array.isArray(sh?.g2Trans)) return sh.g2Trans.includes(country.key) ? 2 : 0; } catch {}
    const w = store.get('evo', null); if (w && typeof w === 'object' && !Array.isArray(w)) return evoClamp(w[country.key]);
    const t = store.get('trans', []); return Array.isArray(t) && t.includes(country.key) ? 2 : 0;
  }
  const transOf = (country, entry) => evoOf(country, entry) >= 2 ? 1 : 0;   // 초월 = 2단계
  const evoMul = (h, n) => (h?.evo || 0) >= n ? 1 + (EVO.skill[n] || 0) : 1;   // 1단계: 스킬1 · 2단계: 스킬1·2
  const evoRange = (h, sk) => { const n = sk && sk === h?.country?.skill2 ? 2 : 1; return (h?.evo || 0) >= n ? 1 + (EVO.range[n] || 0) : 1; };   // 진화 범위 (범위 스킬)
  const transStats = (st, t, country) => { if (!t || country?.rank === 1) return st; const top = duelStats({ rank: 1 }); return { ...st, hp: top.hp, melee: top.melee, ranged: top.ranged, F: top.F, Fhp: top.Fhp }; };   // 속도(S)는 그대로
  G.dbgTrans = () => G.fighters?.map(f => ({ k: f.country.key, ctrl: f.ctrl, evo: f.evo || 0, trans: f.trans, s1: evoMul(f, 1), s2: evoMul(f, 2), r1: +skillRangeScale(f, f.country.skill).toFixed(3), r2: +skillRangeScale(f, f.country.skill2).toFixed(3), hp: Math.round(f.maxHp), base: Math.round(duelStats(f.country).hp), F: +f.st.F.toFixed(3), range: +skillRangeScale(f, { type: 'area', mod: {} }).toFixed(3) }));   // 시험용
  function duelStats({ rank }) {
    const { BASE, POWER, SPEED } = DUEL;
    const F = rank === 1 ? POWER.first : POWER.second - (rank - 2) * (POWER.spread / 28);
    const S = rank === 1 ? SPEED.first : SPEED.second - (rank - 2) * (SPEED.spread / 28);
    return { hp: BASE.hp * (DUEL.HP_MUL || 1) * F, melee: BASE.melee * F, ranged: BASE.ranged * F,
      speed: BASE.speed * S, F, S, Fhp: F };
  }

  // ---------- 에셋 ----------
  // 첫 로딩은 가볍게 (사용자 결정): 시작·나라 고르기·전투 공통 그림만 먼저, 고른 나라의 8방향 몸·무기는 나라를 고른 뒤
  const USA_BELL = 'skill/seq/usa-2-motion';
  const USA_BEAM = 'skill/seq/usa-2-beam';   // 미국2 빛줄기 그림 (디자인 r36, EDDIE-23) — 6칸, 검은 배경 = 더하기
  const assetLoads = new Map(), reducedArt = new Map();
  let matchLoad = 0;
  const artExt = name => name.startsWith('flag/') ? '.svg' : '.webp';
  const artBytes = im => (im?.naturalWidth || 0) * (im?.naturalHeight || 0) * 4;
  let releasedArtBytes = 0;
  function requestArt(name, onStart) {
    return new Promise(resolve => {
      const im = new Image();
      const finish = () => { im.onload = im.onerror = null; resolve(im); };
      im.onload = im.onerror = finish;
      onStart?.(im);
      im.src = 'assets/' + name + artExt(name);
    });
  }
  function reduceArt(name, im) {
    if (!im?.naturalWidth || (window.Platform?.artScale === 1 && (window.__O || window.__A))) return im;
    const base = window.__AW_ART_BASE__?.[name];
    const w = im.naturalWidth, h = im.naturalHeight;
    if (base ? w <= base[0] && h <= base[1] : !/^(walk|dir|attack|pose|react2?|fallen|skill\/(seq|prop)|map3d?|extra|fx)\//.test(name) || h <= (name.startsWith('attack/') ? 512 : 384)) return im;
    try {
      const out = document.createElement('canvas');
      const cells = w % h === 0 ? w / h : 1;
      out.height = Math.round(h / 2);
      out.width = cells > 1 ? cells * out.height : Math.round(w / 2);
      const c = out.getContext('2d');
      if (!c) return im;
      const parts = cells > 1 ? cells : Math.ceil(w / 4096);
      for (let i = 0; i < parts; i++) {
        const x0 = Math.round(i * out.width / parts), x1 = Math.round((i + 1) * out.width / parts);
        c.drawImage(im, x0 * w / out.width, 0, (x1 - x0) * w / out.width, h, x0, 0, x1 - x0, out.height);
      }
      out.naturalWidth = out.width; out.naturalHeight = out.height; out.complete = true;
      reducedArt.set(name, artBytes(im) - artBytes(out));
      return out;
    } catch {
      return im;
    }
  }
  function loadList(list, onProgress) {
    const available = window.ASSET_PATHS;
    list = list.filter(n => available ? available.has(n + artExt(n)) : !OPTIONAL_SKILL_ART.has(n));
    let done = 0;
    return Promise.all(list.map(async n => {
      if (assetLoads.has(n) || !UI.img[n]?.complete) {
        if (!assetLoads.has(n)) {
          const pending = requestArt(n, im => { UI.img[n] = im; }).then(im => {
            if (assetLoads.get(n) !== pending) return;
            assetLoads.delete(n);
            UI.img[n] = requestedQuality === 'high' ? im : reduceArt(n, im);
          });
          assetLoads.set(n, pending);
        }
        await assetLoads.get(n);
      }
      onProgress?.(++done / list.length);
    }));
  }
  function releaseFighterArt(roster) {
    const keep = new Set(roster.map(e => e.country.key));
    const used = new Set(roster.flatMap(e => countryAssets(e.country)));
    const obsolete = new Set();
    for (const name of [...Object.keys(UI.img), ...assetLoads.keys()]) {
      const match = /^(?:walk|dir|attack|pose|react2?|fallen|sheet|skill\/(?:seq|u|prop))\/([^/-]+)/.exec(name);   // skill/u·prop = 나라별 스킬 대표 그림·소품도 비워요 (B2-007 — 경기마다 텍스처 +37씩 쌓임, QA tenmatch.js)
      if (!match || keep.has(match[1]) || used.has(name) || !COUNTRIES.some(c => c.key === match[1])) continue;
      obsolete.add(name);
      releasedArtBytes += artBytes(UI.img[name]);
      assetLoads.delete(name); reducedArt.delete(name);
      delete UI.img[name];
    }
    R3D.dropArt?.(obsolete);
    if (obsolete.size) for (const [key, entry] of elemCoatCache) {
      if (![...obsolete].some(name => key.startsWith(name + '/'))) continue;
      entry.tex?.dispose(); elemCoatCache.delete(key);
    }
  }
  async function applyQuality(level, automatic = false) {
    requestedQuality = level;
    const revision = ++qualityRevision, changed = new Set();
    if (level === 'high' && reducedArt.size) {
      const restorations = await Promise.all([...reducedArt.keys()].filter(name => UI.img[name]?.naturalWidth)
        .map(async name => [name, UI.img[name], await requestArt(name)]));
      if (qualityRevision !== revision) return;
      for (const [name, previous, im] of restorations) {
        if (UI.img[name] !== previous || !im.naturalWidth) continue;
        UI.img[name] = im; reducedArt.delete(name); changed.add(name);
      }
    } else if (level !== 'high' && qualityLevel === 'high') {
      for (const [name, im] of Object.entries(UI.img)) {
        if (reducedArt.has(name)) continue;
        const scaled = reduceArt(name, im);
        if (scaled !== im) { UI.img[name] = scaled; changed.add(name); }
      }
    }
    qualityLevel = level;
    if (automatic) R3D.lowQuality?.(.75, changed);
    else R3D.setQuality?.(level, changed);
    if (changed.size) {
      for (const entry of elemCoatCache.values()) entry.tex?.dispose();
      elemCoatCache.clear();
    }
    resize();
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
    body: 110, rideBody: 120, arc: 60, bodyLead: 0,   // EDDIE-67 겹침 허용: 주인공을 장수 앞 40으로 밀던 것 뺌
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
    'finland-1', 'mexico-1', 'colombia-2', 'france-1', 'netherlands-2',   // (france-2 뺌: 게임 1 373ee927 백마 돌진 — 대포 수레 탑승 안 씀) france-2: 사용자 "프랑스 태워" 2026-11-29 (팀장 세션) — 시안처럼 장수가 대포 수레에
      // greece-2 뺌: 새 그림에 전사가 이미 탐 (팀장 2026-11-29)
    'netherlands-1', 'denmark-1', 'czechia-1', 'portugal-1',   // 사용자 "추천대로" 2026-11-29 (디자인 미리보기 E39W '장수가 탐' 4개 추가)
  ]);
  const hasSkillBody = id => {
    const im = UI.img[skillExtra(id, 'body')];
    return !!im?.naturalHeight && im.naturalWidth === BODY.CELLS * im.naturalHeight;
  };
  // QA 6가지의 시전·주인공 동작 보강 대상.
  // 준비 그림 피해 따로 정한 값 (기획 skill-tune 11차, 사용자 "추천대로" 2026-12-06): 나머지는 EDDIE-70 규칙(mod.mul, 없으면 ×1.0) 그대로
  // U3 (사용자 확정 2026-12-06, 기획 bed4d06 · teams/1-기획/translations/shout2-rich-2026-12-06): 순위 1~5위 나라의 2번 외침 = 나라별 구어(그 나라 말).
  //   목소리 파일(sound/shout/<no>-<나라>-2.mp3)을 새로 만들 때 글자·소리를 같이 바꿔요(팀장 결정) → 그때까지 on: false (연결만 준비). 순위 기준이라 순위가 바뀌면 문구를 다시 정해야 해요
  const RICH_SHOUT = { on: false, text: { '04': "My country's got this!", '09': 'Deutsche Qualität!', '21': '国力の差だ！', '13': "C'est ça, la puissance française !", '14': "L'Italia non si batte!" } };
  const PREP_MUL = { 'czechia-1': 0, 'spain-1': .3, 'poland-2': 0, 'australia-1': 0 };   // 호주1 (게임 1 사용자 2026-12-12 "먼저 데미지를 입고 날아감"): 던지기 준비 판정 0 — 피해는 부메랑이 닿을 때만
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
  const SKILL_PREP_BODY = new Set(['australia-1', 'canada-1']);   // (slovakia-2 뺌: 게임 1 r139 산사람이 직접 뛰어요 — LEAP_SHOT)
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
    'finland-1', 'czechia-1', 'lithuania-1', 'portugal-1', 'poland-1',   // (france-2 뺌: 게임 1 백마 돌진 2026-12-13)
    'hungary-1', 'turkiye-2', 'mexico-1', 'colombia-2'   // (greece-2 뺌: 게임 1 r137 뛰는 장수 hero)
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
    'chile-2': ['hero', 'fx1', 'fx2'],   // fx3(바람 끝 터짐)는 게임 1 GDD 0-30 (2026-12-10)으로 안 그려요 — 단계 그림 준비 확인(hasStageFx)에서도 뺌 (4차)
    'mexico-1': ['ride', 'fx'],
    'mexico-2': ['hero', 'fx'],
    'luxembourg-2': ['hero', 'fx1', 'body', 'fx2'],   // 황금 사자의 포효 (디자인 stage-art-r31 끝 절, 사용자 정정 2026-11-30)
  };
  // 나라 페이지 단계 그림 (EDDIE-47, 디자인 r32·r34·r35·r37 · tpl.html stagedScene): 장수 0~0.6초(hero) → 목표에 fx1 → 첫 피해 때 fx2
  // 값 = [fx1 더하기, fx2 더하기] — 검은 배경 그림은 더하기, 초록 배경(투명) 그림은 보통
  const STAGED = {
    'ireland-1': [1, 1], 'ireland-2': [1, 1], 'switzerland-1': [1, 0],   /* 스위스1 fx2 = 방진(보통 섞기) */ 'switzerland-2': [1, 1], 'usa-1': [1, 1],
    'denmark-2': [0, 0], 'australia-1': [1, 1], 'australia-2': [1, 1], 'germany-1': [1, 1], 'germany-2': [0, 0],
    'sweden-1': [1, 1], 'sweden-2': [0, 0], 'canada-1': [1, 1], 'canada-2': [0, 0], 'finland-2': [1, 1],
    'france-1': [1, 1], 'italy-2': [1, 1], 'spain-1': [1, 1], 'spain-2': [1, 1], 'czechia-1': [0, 0],
    'czechia-2': [0, 0], 'israel-1': [1, 1], 'israel-2': [0, 0], 'lithuania-2': [1, 1], 'newzealand-1': [0, 0],
    'newzealand-2': [1, 1], 'japan-1': [1, 1], 'japan-2': [0, 0], 'portugal-2': [1, 1], 'poland-2': [1, 1],
    'hungary-1': [1, 1], 'hungary-2': [0, 0], 'slovakia-2': [1, 1], 'greece-1': [1, 1], 'turkiye-1': [1, 1],
    'colombia-1': [1, 1], 'luxembourg-1': [1, 1],
    // r42 (EDDIE-53): 타는 돌진 대신 단계 장면 4개 + 네덜란드1 (초록 배경 = 보통 합성)
    'france-2': [0, 0], 'colombia-2': [0, 0], 'turkiye-2': [0, 0], 'netherlands-2': [0, 0], 'netherlands-1': [0, 0],
  };
  // r42 두껍게 다시 그림: 초록 배경 → 보통 합성 (프랑스1 fx1만 검정 = 가산)
  for (const id of ['spain-1', 'switzerland-2', 'israel-1', 'turkiye-1', 'lithuania-2']) STAGED[id] = [0, 0];
  for (const id of ['australia-1', 'sweden-1', 'newzealand-2', 'japan-1', 'portugal-2', 'hungary-1', 'usa-1', 'ireland-1', 'greece-1']) STAGED[id] = [0, 0];   // r56·r59: 초록 배경 → 보통 합성   // r56 두껍게 다시 그림: 초록 배경 → 보통 합성 (EDDIE-62)
  STAGED['france-1'] = [1, 0];
  // r69 (디자인 793667d0, 새 단계 그림 24장 · 투명 배경 = 보통 합성): hero + fx1 + fx2 4개 / 타는 돌진 6개는 탈것(-ride)을 그대로 두고 fx1·fx2만
  const STAGED_RIDE = ['austria-1', 'denmark-1', 'finland-1', 'lithuania-1', 'poland-1'];   // (greece-2 뺌: 게임 1 r137 전차 없이 뛰는 장수)
  STAGED['greece-2'] = [0, 0];
  for (const id of ['austria-2', 'italy-1', 'portugal-1', 'slovakia-1', ...STAGED_RIDE]) STAGED[id] = [0, 0];
  // EDDIE-67 (사용자 "장수와 스킬이 겹치지 않게 한 설정이 버그"): 장수 앞 +46 밀기를 빼고 판정 자리에 — 그리스1 방패진 가운데 · 튀르키예1 회전·체코1 포대 = 장수 자리 · 이탈리아2 = 목표
  // 게임 2: 판정이 장수 자리에서 나는 스킬(그리스1·튀르키예1·체코1)은 그림도 판정 자리에 (게임 1은 12-06에 조준 자리로 옮겼지만 게임 2 판정은 그대로)
  for (const id in STAGED) STAGE_ART[id] = ['hero', 'fx1', 'fx2'];
  for (const id of STAGED_RIDE) STAGE_ART[id] = ['ride', 'fx1', 'fx2'];
  // 일본2: 새 fx1·fx2(투명 바탕 연분홍 벚꽃)는 보통 합성 — 밝게 더하면 흰 덩어리로 보였어요 (게임 1 04c5b53c)
  STAGED['australia-2'] = [0, 0];   // 호주2 모래 소용돌이 (게임 1 사용자 2026-12-12 "바닥에 묻힘, 좀 더 찐하게"): 투명 배경 그림이라 보통 합성
  delete STAGED['australia-1']; STAGE_ART['australia-1'] = ['hero'];   // 호주1 큰 부메랑 (게임 1 사용자 2026-12-11): 장수 던지기 자세(hero)·날아가는 큰 부메랑(body)만 — 목표 자리 fx1·fx2 단계 장면은 없어요
  STAGE_ART['usa-2'] = ['hero'];   // 미국2 장수 시전 자세만 (디자인 c83ff1e, EDDIE-77) — 종·빛줄기는 그대로, 단계 장면(STAGED)은 아니에요   // 장수 시트 없음 (탈것 그림이 장수 몸)
  // 단계 그림이 생긴 스킬은 옛 원소 덮기(EDDIE-5: 빛 테두리·맞는 순간 기운 터짐·고리)를 끄요 — 목표 자리에 '장수가 하나 더' 보이던 원인 (EDDIE-54)
  // EDDIE-5 다시 (사용자 2026-12-03): 13개에 원소 빛을 다시 넣되 '장수 두 명'이 안 생기게 — 장수가 그려진 그림(hero·body·ride·motion·대표 u)에는 빛을 안 씌우고, 효과 그림(fx1~3·hit·ground·act) 외곽에만
  const COAT_HERO_ART = /^skill\/u\/|-(?:hero|body|ride|motion)$/;
  // fx1이 '장수에게서 날아가는 길' 그림(왼쪽 끝 = 출발)인 스킬: 장수~목표 사이에 놓고 길이를 맞춰요 (EDDIE-54 미국1 신호탄)
  // fx2 터짐이 칸 가운데에 그려진 그림: 바닥에 세우면 공중에 떠 보여서 목표 자리로 내려요 (칸 크기 비율, 미국1 팀장 지적)
  const FX2_DROP = {};   // r59: 미국1 새 fx2는 바닥에 서 있는 그림이라 내리지 않아요
  const STAGED_PATH = new Set(['switzerland-2', 'spain-1', 'israel-2', 'portugal-2', 'italy-2']);
  // 나라 페이지에 없는 주인공(body) 그림 (EDDIE-54 미국2 병사 잔상)
  const HIDE_ART = new Set([...['', ...[0, 1, 2, 3, 5, 6, 7, 8].map(d => '-d' + d)].map(d => 'skill/seq/france-2-after' + d),   // 프랑스2 남는 연기(after) 안 그림 (게임 1 사용자 확정 2026-12-13 백마 돌진)
    ...['', ...[0, 1, 2, 3, 5, 6, 7, 8].map(d => '-d' + d)].map(d => 'skill/seq/canada-2-after' + d),   // 캐나다2 단풍 불길(after) 안 그림 (게임 1 사용자 확정 2026-12-13 로키 눈보라)
    ...['hit', 'after'].flatMap(p => ['', ...[0, 1, 2, 3, 5, 6, 7, 8].map(d => '-d' + d)].map(d => 'skill/seq/france-1-' + p + d)),   // 프랑스1 화약 연기·먼지(맞는 순간 hit·낮게 깔린 after) 안 그림 (게임 1 사용자 2026-12-13 "프랑스 먼지도 빼고") — hit는 찌름 섬광(THRUST_FLASH)으로만
    ...['', ...[0, 1, 2, 3, 5, 6, 7, 8].map(d => '-d' + d)].map(d => 'skill/seq/turkiye-2-act' + d),   // 튀르키예2 따로 뛰는 말(act) — 말은 장수가 탄 말 하나만 (게임 1 사용자 2026-12-12 "말 두마리 보이자나")
    'skill/seq/usa-2-body', 'skill/seq/switzerland-1-hit', 'skill/seq/switzerland-1-after', 'skill/seq/switzerland-1-motion']);   // 스위스1: 흰 터짐·뒤 그림·옛 솟는 모션 안 그림 (게임 1 사용자 2026-12-12 "하얀색으로 보이게 하지말고")
  const STAGE_PART = { 'israel-1': { fx1: 'hit' }, 'switzerland-1': { fx2: 'phalanx' }, 'turkiye-1': { fx1: 'battery', fx2: 'battery-fire' } };   // 튀르키예1 1·2단계 = ")" 포대·사격 (게임 1 71292c06) · 스위스1 2단계 = 용병 방진 이름(준비 확인용, 안 그림 STAGE_NO_FX2) · 이스라엘1 1단계 = 날아가는 돌(hit)
  const stageArt = (id, part) => 'skill/seq/' + id + '-' + (STAGE_PART[id]?.[part] ?? part);
  const EAGLE_RIDE = { id: 'mexico-1', mount: .15, dismount: .12, frame: .07, seat: { dx: 0, lift: .41 } };
  const RIDE_ART = {
    'poland-1': 170,   // (greece-2 뺌: 게임 1 r137)
    'austria-1': 170, 'finland-1': 170, 'lithuania-1': 170, 'denmark-1': 175,
  };   // 프랑스2·콜롬비아2·튀르키예2·네덜란드2는 r42에서 단계 장면으로 바뀌어 뺐어요 (EDDIE-53)
  const RIDE_MOUNT = .15, RIDE_FRAME = .07;
  const hasRideArt = id => !!RIDE_ART[id] && !!UI.img[stageArt(id, 'ride')]?.naturalWidth;
  // GDD 0-33 ② 돌진 그림은 장수와 한 몸 (스팀판 EDITION.skillCleanEnd, B2-018 = 게임 1 B-022): 장수가 같이 그려진 한 몸 시트 — 장수 몸은 숨기고 시트를 장수 발밑(h.x, h.y)에 붙여요
  //   RIDE_SEQ = 게임 1 src/core/skills/defs.js RIDE_SEQ 그대로 (디자인 12-17 "게임 1과 같게", 값 바꾸지 않기): mount 올라탐 · run 달림(돌진은 마지막 칸 유지, 포대는 돌림) · off 내려섬(탄 것이 끝난 뒤 0.12초)
  //     loop = 6칸 모두 탄 자세(내려서는 칸 없음) → 그 칸들을 돌고, 끝나면 바로 원래 장수 · foot = 칸마다 아래 빈 몫(칸 높이 대비) — 그만큼 내려 발이 장수 발밑에 닿게
  //     네덜란드1은 6칸 내려선 장수가 작아져 5칸까지만 · 멕시코1(독수리 EAGLE_RIDE)·네덜란드2(단계 장면)는 게임 1처럼 한 몸 표에 없어요 (그림 파일은 두고 게임 1이 연결하면 따라가요)
  //     탄 동안 = 돌진(h.dash)이나 탑승 포대(h.skillBattery)가 이 스킬 것일 때 · 새 한 몸 시트가 오면 RIDE_ART·RIDE_SEQ에 한 줄씩
  //     noStage = 단계 그림(fx1·fx2)을 안 띄움 — 일본1만(시트에 파도가 있어 겹쳐요). 나머지는 타는 동안만 한 몸, 단계 그림은 스킬 시간 안에서 그대로 (기획 GDD 1-A 12-17 · 게임 1 f1f77022)
  const RIDE_SEQ = { 'japan-1': { mount: 0, run: [1, 2, 3], off: [4, 5], noStage: true, foot: [.06, .06, .06, .06, .06, .06] },
    'luxembourg-1': { mount: 0, run: [1, 2, 3], off: [4, 5], foot: [.14, .16, .18, .18, .19, .18] }, 'sweden-1': { mount: 0, run: [1, 2, 3], off: [4, 5], foot: [.07, .08, .07, .09, .09, .08] },
    'turkiye-2': { loop: [0, 1, 2, 3, 4, 5], foot: [.2, .17, .13, .2, .14, .14] }, 'colombia-2': { loop: [0, 1, 2, 3, 4, 5], foot: [.16, .16, .18, .22, .15, .15] },
    'france-1': { mount: 0, run: [1, 2, 3], off: [4, 5], foot: [.05, .05, .05, .05, .06, .05] }, 'czechia-1': { mount: 0, run: [1, 2, 3], off: [4, 5], foot: [.1, .1, .09, .09, .1, .1] },
    'portugal-1': { mount: 0, run: [1, 2, 3], off: [4, 5], foot: [.11, .11, .1, .11, .13, .07] }, 'netherlands-1': { mount: 0, run: [1, 2, 3], off: [4], foot: [.09, .08, .06, .07, .09, .08] } };
  //   크기 = 게임 1 RIDE_ART 값 그대로 170 (칸 = 값 × 60·128/112 / 72 × heroScale) · 웹판에도 그림 파일이 있어서(게임 1은 웹에 없음) 스팀판 스위치로만 넣어요
  if (EDITION.skillCleanEnd) for (const id in RIDE_SEQ) RIDE_ART[id] = 170;
  const rideSeq = id => EDITION.skillCleanEnd && RIDE_SEQ[id] && hasRideArt(id) ? RIDE_SEQ[id] : null;
  const oneBodyRide = id => EDITION.skillCleanEnd && hasRideArt(id);   // 탈것 그림 하나로 보이는 돌진 (게임 1 oneBodyRide, GDD 0-33 C): 한 몸 시트 + 스팀판 예전 RIDE_ART 5개도 — 원소 기운 기둥·도착 터짐·원소 빛 테두리 안 그림
  const hasEagleRide = id => id === EAGLE_RIDE.id && UI.img[stageArt(id, 'ride')]?.naturalWidth;
  const eagleRideSize = () => 144 * heroScale() / ACTOR_SCALE;
  const hasStageFx = id => STAGE_ART[id]?.slice(1).every(part => UI.img[stageArt(id, part)]?.naturalWidth)
    && (id !== 'mexico-2' || UI.img[MOTION_ART[id].body]?.naturalWidth);

  function countryAssets(c) {
    const l = ['dir/' + c.key, 'walk/' + c.key];
    l.push('react/' + c.key, 'react2/' + c.key, 'fallen/' + c.key, 'attack/' + c.key + '-ends');   // A-3 맞기·막기·치기 앞뒤 그림 (있는 나라만 — 없는 건 목록에서 빠져요)
    if (ATTACK[c.key]) l.push('attack/' + c.key, 'attack/' + c.key + '-down', 'attack/' + c.key + '-up', ...(ATTACK_DIAG[c.key] || []).map(d => 'attack/' + c.key + '-' + d), 'fx/melee-spin', 'fx/shot-disc', ...MELEE_FX_ART, 'skill/prep/mark-' + skillElement(c.key + '-1'));   // 정면·뒷모습 시트는 있는 나라만 (없으면 loadList가 빼요, EDDIE-73)
    if (SKILL_AURAS[c.key]) l.push('fx/shot2-' + SKILL_AURAS[c.key][0]);   // 원거리 원소 그림 (basic-attack-spec 1)
    if (c.key === 'korea') l.push('pose/korea');
    l.push('weapon/' + c.key); if (FX.GUN[c.key]) l.push(BULLET_IMG[c.key]);   // 미국·핀란드도 총 그림 (EDDIE-10 디자인 2026-12-02)   // 총알 그림 (디자인 54fe35d)
    if (c.ranged === 'arrow') l.push('weapon/korea-ranged', 'extra/bow-korea');
    // 맞음 표시(hurt-vignette·hurt-shield)는 첫 전투 시작 뒤에 받아요 — lateArt (EDDIE-81 A)
    if (c.key === 'denmark') l.push(stageArt('denmark-2', 'intro'));   // 덴마크2 먼저 터짐 (게임 1 8bb9fa90)
    if (c.key === 'turkiye') l.push(stageArt('turkiye-1', 'battery'), stageArt('turkiye-1', 'battery-fire'), BULLET_IMG.finland);   // 포대·사격·총알 (게임 1 71292c06) — 옛 칼날·불꽃은 안 그려서 안 받아요
    if (c.key === 'switzerland' && SWISS_SPIKES.ART) l.push(SWISS_SPIKES.name(false), SWISS_SPIKES.name(true));   // 스위스1 솟는 창 (게임 1 r116)
    if (ATTACK[c.key]?.[1] === 'beam') l.push('extra/lbeam-tail');
    l.push('extra/hero-money-glow', 'extra/hero-facing-arc', 'extra/throw-trail', 'extra/hero-invuln-ring', 'extra/dash-pip', 'extra/trans-ring', 'extra/trans-aura', 'extra/trans-star');   // trans-* = 초월 연출 (디자인 d6626d2)   // dash-pip = 발밑 대시 칸 (디자인 f309509)   // 장수 발밑·던지기 궤적 (EDDIE-65 6묶음)
    if (c.ranged === 'sling') l.push('weapon/israel-ranged');
    if (c.key === 'finland') l.push('extra/shell-casing', 'extra/finland-muzzle-smoke');
    l.push('skill/u/' + c.key + '-1', 'skill/u/' + c.key + '-2');   // 스킬 대표 그림 (13차, 디자인 5091312)
    l.push('skill/prop/' + c.key + '-1', 'skill/prop/' + c.key + '-2');   // 소품: 고른 나라 것만 (돌진 붙임·던지는 무기·포대·분신이 씀)
    if (c.key === 'poland' && POLAND2_DROP) l.push('skill/seq/poland-2-spear');   // 폴란드2 B안: 떨어지는 세로 창 (게임 1 r128)
    l.push(...COMMON_SKILL_ART.map(name => 'skill/seq/common-' + name));
    l.push('skill/seq/' + c.key + '-1', 'skill/seq/' + c.key + '-2');
    l.push(...SKILL_AURAS[c.key].map(element => 'skill/seq/aura-' + element));
    l.push(...COUNTRY_SKILL_ART[c.key], INVULN_SHIELD, INVULN_RING, 'skill/seq/aura-gold');
    for (const n of [1, 2]) {
      const id = c.key + '-' + n;
      const art = MOTION_ART[id];
      for (const part of STAGE_ART[id] || []) l.push(stageArt(id, part));
      if (id === 'czechia-1') l.push(skillExtra(id, 'debris'));
      if (id === 'sweden-1' || id === 'colombia-2') l.push(stageArt(id, 'ghost'));   // 분신 그림 (디자인 r69)
      if (id === 'mexico-1') l.push(stageArt(id, 'fx1'));
      const ram = EDITION.stageLayout ? STAGE_LAYOUT[id]?.ram : null; if (ram?.trailSteam) l.push(stageArt(id, ram.trailSteam));   // 스팀판 포탄 궤적 시트(배 그림자 뺌, 디자인 0b63727 = 게임 1 40017561 assets-steam) — 웹 빌드엔 파일이 없어요 (tools/release-skip.js)
      if (FX3_IDS.has(id) && !FX3_OFF.has(id)) l.push(stageArt(id, 'fx3'));   // 끝 큰 터짐 (게임 1 GDD 0-30에서 뺀 스킬은 안 받아요)
      if (RIDE_ART[id]) l.push(stageArt(id, 'ride'));
      if (art) l.push(...Object.values(art));
    }
    l.push('extra/ground-crack', 'extra/shockwave-ring');   // EDDIE-57 (그려진 그림, 코드 도형 대신) · 머리 위 상태 표시는 lateArt
    l.push(...SKILL_AURAS[c.key].map(element => 'extra/particle-' + element));   // 날씨·장애물은 lateArt (EDDIE-81 A)
    l.push(...SKILL_AURAS[c.key].map(element => 'extra/ring-' + element), 'extra/aim-fan-slice', 'extra/aim-arrow', 'extra/aim-square', 'extra/aim-diamond', 'extra/aim-cross', 'extra/aim-band', 'extra/aim-cancel-ring');   // 조준·범위 룬 고리·부채꼴·화살표 (디자인, 코드 도형 대신)
    if (c.key === 'israel') l.push('extra/sand-swirl', 'extra/sand-cover');   // EDDIE-64 시범
    if (c.key === 'usa') l.push(USA_BELL, USA_BEAM);
    if (c.key === 'korea') l.push('skill/prop/korea-2-fire', ...Object.keys(KOREA_ART).map(k => 'skill/seq/' + k));
    else l.push(skillExtra('korea', 'debris'));
    if (c.key === 'netherlands' || (FLY_WEAPON_PROPS && c.key === 'korea')) l.push(CANNONBALL_ART);
    l.push('extra/fx-star', 'extra/fx-hit', 'extra/fx-trail', 'extra/fx-splash', 'extra/fx-muzzle', 'extra/fx-gunhit',
      'extra/item-timer-ring', 'extra/fx-gunhit-core', 'extra/slam-ground', 'extra/btn-shield', 'extra/zone-beam', 'extra/zone-arrow', 'extra/shot-arrow', 'extra/shot-boomerang', 'extra/shot-stone',   // 게임 1 EDDIE-78 전투 그림
      'extra/motion-ring', 'extra/motion-dust', 'extra/motion-arc', ...SKILL_AURAS[c.key].map(el => 'extra/motion-ring-' + el), 'extra/silver-ring', 'extra/tap-target', 'extra/zone-cast-line');   // 게임 1 EDDIE-65 4·7묶음
    if (c.key === 'luxembourg') l.push('extra/lux-wave');
    l.push('extra/sweep-arc');   // 휩쓸기 호 (게임 1 EDDIE-65)
    return [...new Set(l)];
  }
  // 첫 전투 시작 뒤에 받는 그림 (게임 1 EDDIE-81 A): 원소 반응·상태 표시·맞음 표시·큰 스킬 어둠·빛기둥·날씨·장애물 — 그림이 오기 전엔 아무것도 안 그려요
  function lateArt(c) {
    const l = [];   // 장애물 그림을 맨 앞에 — 그림이 오기 전엔 안 보이는데 외계인은 막아서 가장 먼저 받아요 (QA 2026-12-08)
    if (!NO_OBSTACLES) for (const n of [1, 2]) if (OBSTACLE_SKILLS.has(c.key + '-' + n)) l.push('extra/obstacle-' + c.key + '-' + n);   // 스킬 장애물 빼기(NO_OBSTACLES)면 안 받아요
    if (!NO_OBSTACLES && c.key === 'austria') l.push('extra/obstacle-austria-2-long');
    l.push('extra/torch-flame');   // 맵 화로 불꽃 (B2-017, 3D 모델 맵에서만 그려요)
    l.push('extra/hurt-vignette', artFor('extra/spotlight-vignette'), 'extra/spotlight-beam',
      ...['burst', 'firewhirl', 'shock', 'steam', 'freeze', 'sandstorm', 'radiant', 'shock-chain', 'mark-a', 'mark-b'].map(k => 'extra/react-' + k),   // 원소 반응 (EDDIE-80)
      ...SKILL_AURAS[c.key].map(element => 'extra/weather-' + element));
    const kinds = new Set(['stun']);   // 발밑 상태 표식: 이 나라 스킬이 거는 상태만 (용량, EDDIE-65 2묶음)
    for (const n of [1, 2]) { const id = c.key + '-' + n, e = AFTER_EFFECT[id]; if (e) kinds.add(e.kind);
      if (id === 'newzealand-1') kinds.add('root'); }   // 혼란·사격 둔화(외계인용)는 게임 2에 없어요
    for (const k of kinds) l.push('extra/status-ring-' + k);
    return l;
  }
  // 게임 2: 라운드가 시작되면 싸우는 장수 모두의 나중 그림·16방향 그림을 뒤에서 받아요 (이미 받은 건 loadList가 건너뜀)
  function loadDeferred(countries) {
    for (const c of new Set(countries)) {
      loadList(lateArt(c));
      loadList([...[1, 2].flatMap(n => { const id = c.key + '-' + n; return (DIR_ART[id] || []).flatMap(p => Array.from({ length: 9 }, (_, i) => stageArt(id, p) + '-d' + i)); }),   // 스킬 방향 그림 (16방향 — 없는 칸은 ASSET_PATHS가 걸러요)
        ...dirSet(shotArt(SKILL_AURAS[c.key]?.[0]))]);   // 원소 탄 16방향 (게임 1 EDDIE-77 ②)
    }
  }
  // 렉 A (사용자 2026-12-14 "렉 걸리는 거 해결", 기획 순서 A→C→B): 싸우는 장수들의 스킬·효과 시트를 칸마다 미리 텍스처로 (R3D.warmQueue → 프레임마다 R3D.warmStep으로 나눠서)
  //   + 공격 시트 발 높이 재기(attackFeet — 처음 쓸 때 큰 그림을 읽어 멈칫하던 것)도 같이
  const NO_WARM = (() => { try { return /[?&]nowarm=1/.test(location.search); } catch { return false; } })();   // 시험용: 미리 올리기 끄기 (전후 비교)
  function warmDuelArt(countries = (G.fighters || []).map(f => f.country), extra = []) {
    if (!R3D.warmQueue || NO_WARM) return;
    const keys = [...new Set(countries.filter(Boolean).map(c => c.key))];
    const mine = n => keys.some(k => n.startsWith('skill/seq/' + k + '-') || n.startsWith('skill/prop/' + k + '-') || n.startsWith('skill/' + k + '-'));
    const auras = new Set(keys.flatMap(k => SKILL_AURAS[k] || []));   // 이 장수들 원소 기운만 (모든 fx·extra를 올리면 오히려 느려져요 — 잰 결과 2026-12-14)
    const shared = n => [...auras].some(el => n === 'skill/seq/aura-' + el) || n === 'skill/seq/invuln-shield';
    const names = Object.keys(UI.img).filter(n => UI.img[n]?.naturalWidth && (mine(n) || shared(n) || extra.includes(n)) && !/^skill\/(seq|prop)\/.*-d[0-9]$/.test(n));   // 16방향 칸(-dN)은 쓸 때만
    const feet = keys.flatMap(k => ['', '-down', '-up', '-d2', '-d6'].map(s => () => attackFeet(k + s)));
    R3D.warmQueue(names, feet);
  }
  G.dbgQuality = () => ({ quality: qualityLevel, choice: qualityChoice, decodedMB: Object.values(UI.img).reduce((sum, im) => sum + artBytes(im), 0) / 1e6, reducedMB: [...reducedArt.values()].reduce((sum, bytes) => sum + bytes, 0) / 1e6, releasedMB: releasedArtBytes / 1e6 });
  G.dbgWarm = () => ({ left: R3D.warmLeft?.() ?? 0, total: R3D.warmTotal || 0, scene: G.run?.warmScene });   // 시험용: 미리 올리기 남은 칸
  function loadAssets() {
    const list = [];
    COUNTRIES.forEach(c => { list.push('hero/' + c.key, 'flag/' + c.iso); });
    list.push(...REACT_FX.map(key => 'fx/react/' + key), 'room', 'title-bg', 'fx/block', 'fx/slash', 'fx/thrust', 'fx/smash', 'fx/hit', 'fx/death', 'fx/wave', 'fx/hit3', 'fx/dust',
      '3d/floor', '3d/wall', '3d/wall-top', 'skill/icon-dash', 'skill/icon-area', 'skill/icon-barrage', 'skill/icon-zone'); // title-bg는 없어도 돼요(없으면 코드 돈더미)
    list.push('extra/ui-dots');   // 카드 HUD 점 (게임 1 drawCardPips, 2026-12-08)
    Object.keys(CURRENCY_MUL).forEach(c => list.push('item/' + c));
    Object.keys(ITEM_CARD.effects).forEach(id => list.push('item/card-' + id));
    list.push(...cardTimerArt);   // 카드 30초 모래시계 (디자인 = 게임 1 3d21b124, 64·256)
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
    effects: {
      atk: { rate: .08, cap: .15, icon: '⚔' },   // 화폐 등급 배율(최대 ×5) 때문에 한 장 +12~40%였어요 → 한 장 최대 +15%
      speed: { attack: .15, move: .10, icon: '➟' },
      // (커지기 big · 가시 갑옷 thorns · 투명 망토 cloak은 뺐어요 — 사용자 2026-12-15 카드 정리, 카드-제안.md 맨 아래. 남은 효과 코드는 카드가 안 나와 늘 꺼져 있어요)
      pierce: { hits: 1, strongHits: 2, icon: '➶' },
      split: { sides: 1, damage: .5, angle: 12 * Math.PI / 180, icon: '⑂' },
      skill: { extra: 2, icon: '✦' },
      ranged: { icon: '➶' },   // 원거리 공격 열기 (그 라운드 동안) — 카드 그림 item/card-ranged 는 디자인팀
      // 새 카드 (기획 카드-제안.md, 사용자 2026-12-09) — 그림 이름은 디자인팀 g2-cards9 (item/card-<이름>)
      djump: { icon: '⇈', once: true },              // 이단 점프: 공중에서 한 번 더
      slam: { r: 80, dmg: 10, icon: '◎' },          // 착지 충격: 점프 뒤 땅에 닿을 때 둘레 80에 피해 10 (2장이면 20)
      combo: { icon: '≡', once: true },              // 빠른 연타: 2타째에 마무리(기절)
      shield1: { icon: '⛨' },                        // 무적 +1 (이번 라운드)
      drain: { rate: .15, icon: '♥' },               // 흡혈 칼날: 치기 피해의 15% 회복
      skillrange: { rate: .25, icon: '◎' },
      ice: { freeze: .6, again: 3, icon: '❄', once: true },   // 얼음 화살 (원거리 연 뒤, 2026-12-15 바뀜): 쏘기에 맞으면 0.6초 꽁꽁 얼고 → 50% 느려짐 → 1.5초에 끝 · 같은 상대는 3초에 한 번만 얼고 그 사이엔 느려짐만(다시 1.5초)
      clone: { hp: .5, icon: '⧉', once: true },      // 분신: 그때 내 체력 50%짜리 AI 분신 (치기·쏘기만)
      dashplus: { add: 1, icon: '≫' },               // 대시 +1: 그 라운드 대시 최대 칸 +1 (2장이면 4칸) — 예전 '무한 대시' (사용자 2026-12-16 "제안대로")
      berserk: { hp: .3, rate: .4, icon: '✊', once: true },   // 광폭화: 체력 30% 이하면 공격 +40%
      // 새 카드 4장 (사용자 2026-12-15 "적용", 카드-제안.md 맨 아래 — 처음 값, QA가 다듬어요 · 같은 카드 2번까지 더해요 · 그림 item/card-<이름>은 디자인팀)
      crit: { chance: .10, mul: 2, icon: '✷' },      // 치명타: 치기·쏘기 10%(2장 20%) 확률로 피해 2배 + 큰 숫자
      exec: { hp: .2, rate: .2, icon: '☠' },         // 처형: 상대 체력 20% 이하일 때 치기·쏘기·스킬 피해 +20%(2장 +40%) (이름은 게임 1 id·그림 card-exec)
      skillup: { rate: .15, icon: '❖' },             // 스킬 강화: 스킬 피해 +15%(2장 +30%)
      heal: { rate: .10, icon: '✚', once: true },    // 응급 치료: 고르는 순간 최대 체력 10% 회복(최대를 넘지 않음, 한 번)
      stun: { add: .5, icon: '✪' },                  // 3타 기절 늘리기: 내 치기 3타 기절 1초 → 1.5초 (2장이면 2초 [제안]) — 그림 card-stun
    },
  };
  const cardN = (h, id) => h?.itemCards?.[id] || 0;
  // 투명 망토: 투명 중 치기·쏘기·스킬을 쓰면 그 순간만 0.3초 보여요. 내 쪽(나·내 분신·팀전 우리 팀)은 반투명으로 보이고, 상대 화면에서는 옅은 일렁임만
  const CLOAK_REVEAL = .3;
  const cloaked = h => h?.cloakT > 0 && !(h.revealT > 0);
  const viewerSide = f => { const me = myFighter(); return !!me && (sameSide(f, me) || (isTeamMatch() && f.team === me.team)); };
  const unseenBy = f => cloaked(f) && !viewerSide(f);   // 상대 화면에서 투명
  const fighterAlpha = f => cloaked(f) ? (viewerSide(f) ? .45 : .16) : f.clone ? .6 : 1;   // 일렁임 .16: 3D 그림의 alphaTest(.12)보다 커야 보여요
  // 카드를 고를 수 있는지 확인해요 (먹은 수·화폐 등급·원거리 카드)
  function cardOffered(h, id, m, counts = h.itemCards) {
    const e = ITEM_CARD.effects[id];
    if ((counts[id] || 0) >= (e.once ? 1 : ITEM_CARD.limit)) return false;
    if (id === 'skill' && m < ITEM_CARD.strong) return false;
    if (id === 'ranged') return !rangedOpen(h);
    if (['pierce', 'split', 'thorns', 'ice'].includes(id)) return !!counts.ranged;
    return true;
  }
  function cardDraw(h, m, rng, avoid = []) {   // 후보 3장 (원거리를 아직 못 쓰면 '원거리'는 꼭) · avoid: 다시 뽑기 때 앞 3장은 빼요
    const pool = Object.keys(ITEM_CARD.effects);
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    let cards = pool.filter(id => cardOffered(h, id, m));
    const fresh = cards.filter(id => id === 'ranged' || !avoid.includes(id));
    if (fresh.length >= Math.min(3, cards.length)) cards = fresh;   // 새 카드가 모자라면 앞 카드도 다시 나올 수 있어요
    if (cards.includes('ranged')) cards.splice(cards.indexOf('ranged'), 1), cards.unshift('ranged');
    cards.length = Math.min(cards.length, 3);
    return cards;
  }
  const ITEM_RADIUS = 16;

  // 화폐가 주기적으로 나와요 (GDD 2-11, 사용자 2026-12-09): 5초에 첫 개, 그 뒤 10초마다 · 바닥에 최대 2개 · 10초 뒤 사라짐.
  //   자리·종류는 나오기 3초 전(예고)에 비어 있는 자리 중에서 정해요 — 같은 씨앗이라 온라인 두 화면이 같아요
  const coinSpots = () => { const R = roofOnly(), L = DUEL.landmark;   // 1대1은 옥상 위에만 (맵-기준 6-5)
    if (L?.coinSpots && L.coinSpotsRoof === !!R) return L.coinSpots;
    const spots = TEMP.ITEM_SPOTS.map(([u, v]) => R ? { x: R.x0 + u * R.w, y: R.y0 + v * R.h } : DUEL.place(u, v));
    if (!R && L?.blocks) for (const sp of spots) {   // 모델 층(팀전): 그 자리 층의 막는 덩어리(조각상 받침·기둥)와 겹치면 가장 가까운 빈 자리로
      const k0 = topLevelAt(sp.x, sp.y), list = L.blocks[k0]; if (list?.length) { const q = { x: sp.x, y: sp.y, r: ITEM_RADIUS + 10 }; slideOut(q, list, (x, y) => topLevelAt(x, y) === k0); sp.x = q.x; sp.y = q.y; } }   // 같은 층 안에서만 옮겨요
    if (L) { L.coinSpots = spots; L.coinSpotsRoof = !!R; }
    return spots; };
  function placeCoin(r, c) {
    const rng = seeded(r.itemSeed + Math.imul(r.round, 7919) + Math.imul(c.ordinal + 1, 104729));
    const free = coinSpots().filter(s => !G.items.some(i => Math.hypot(i.x - s.x, i.y - s.y) < 1));
    const spot = free[Math.floor(rng() * free.length)];
    c.x = spot.x; c.y = spot.y;
    c.cur = CURRENCY_ORDER[Math.floor(rng() * CURRENCY_ORDER.length)];
  }

  // 카드 고르는 시간 (GDD M-9, 사용자 2026-12-16 "카드 선택할 때 시간초 30초로 바꿔" · 게임 1 EDDIE-124 CARD_TIMER와 같은 값·이름):
  //   30초 · 다시 뽑으면 30초 처음부터 · 지나면 무작위 1장 · 마지막 5초는 빨간 모래시계·글자 [임시 — 게임 1 기준 나오면 맞춤] · AI전·온라인 같음
  const CARD_TIMER = { sec: 30, warn: 5, icon: 'extra/card-timer', iconWarn: 'extra/card-timer-red', size: 28 };
  const cardTimerArt = [CARD_TIMER.icon, CARD_TIMER.iconWarn].flatMap(n => [n, n + '-256']);
  // 싸움 멈춤 판정 한 곳 (GDD M-9, 사용자 2026-12-16 "둘다 멈춤"): 누군가 카드 3장을 고르는 동안 모든 장수·탄·스킬·효과·점령 시계·화폐 시계·라운드 시간이 멈춰요.
  //   업데이트 경로(updateDuel 싸움 단계 · 화면 흔들림 · 스킬 반복음 · 싸움 입력)는 모두 이 함수만 봐요 — 온라인 방장 판정도 여기에 더해요
  // 일시정지 멈춤 (B2-016, GDD 5-1-5 사용자 확정 12-17 "둘 다 멈춤" cd9427b): Esc 메뉴가 열리면 장수·시간·대시 충전·AI가 다 멈춰요 — AI전·팀 AI전·온라인 모두 (게임 1 혼자 판과 같음)
  //   온라인은 상대에게 'pause'를 보내 두 화면이 같이 멈추고, 상대 화면엔 pause.oppPaused. 멈추는 판은 이 표에 한 줄 더하기
  //   온라인 넷코드 때 방장 판정으로 넣을 것: 한 번 최대 30초(사용자 확정 12-17 06568d0) 뒤 3초 세고 다시 시작 · [임시] 한 경기 사람마다 3번 · [임시] 다시 시작은 멈춘 사람만 — 아직 안 넣음
  const PAUSE_FREEZE_MODES = new Set(['ai', 'teamAi', 'online']);
  const pauseFreezes = () => !!G.paused && PAUSE_FREEZE_MODES.has(G.run?.mode);
  const oppPaused = () => G.run?.mode === 'online' && !!G.online?.them?.paused;   // 온라인 상대가 일시정지 중
  function combatFrozen() { return !!G.itemPick || pauseFreezes() || oppPaused(); }
  const isPicker = h => !!h && h.ctrl !== 'ai' && !h.clone;   // 카드를 손으로 고르는 장수 (나 · 나중에 온라인 상대) — AI는 먹는 순간 바로 골라요 (M-9 "AI는 안 씀", 멈추지 않음)
  function openItemPick(h, item) {
    const m = CURRENCY_MUL[item.cur];
    const rng = seeded(G.run.itemSeed + Math.imul(G.run.round, 7919) + item.ordinal + 1);
    const cards = cardDraw(h, m, rng);
    if (!cards.length) return;
    if (!isPicker(h)) return applyItemCard(h, cards[Math.floor(rng() * cards.length)], m);
    const choice = { owner: h, m, cards, ordinal: item.ordinal, rerolled: false, timeLeft: CARD_TIMER.sec, age: 0, flipT: null };
    if (G.itemPick) (G.itemQueue ||= []).push(choice);   // 두 사람이 같은 때 먹으면 한 사람씩 차례로 (온라인 대비 — 지금은 손으로 고르는 장수가 나 하나)
    else showItemPick(choice);
  }
  function showItemPick(choice) {
    G.itemPick = choice;
    if (!choice) return;
    if (choice.owner.ctrl !== 'local') return;
    AUDIO.play('pickup');
    choice.cards.forEach((_, i) => later(() => { if (G.itemPick === choice) AUDIO.play('cardDeal'); }, 120 + i * 60));   // 카드 3장 등장 "슥" = 게임 1 sfx/cardDeal (게임 1처럼 카드마다 0.06초 간격)
  }
  const pickFlipping = pick => pick.flipT != null && pick.flipT < .2;   // 다시 뽑기 0.2초 뒤집기 — 그동안은 시간이 안 줄어요 (게임 1 rerollFlipping)
  function updateItemPick(dt) {   // 싸움이 멈춘 동안 카드 시계만 가요 (일시정지 메뉴가 열려 카드가 안 보이면 시계도 멈춤 [제안])
    const pick = G.itemPick;
    if (!pick || G.paused) return;
    pick.age += dt;
    if (pick.flipT != null) pick.flipT += dt;
    if (pickFlipping(pick) || (pick.timeLeft -= dt) > 1e-9) return;
    const r = G.run;
    chooseItemCard(Math.floor(seeded(r.itemSeed + Math.imul(r.round, 7919) + (pick.ordinal ?? 0) * 13 + (pick.rerolled ? 7 : 3))() * pick.cards.length), false);   // 30초 안에 안 고르면 무작위 — 경기 씨앗 난수(온라인 두 화면이 같게, EDD2-18)
  }

  function applyItemCard(h, id, m) { return withFighter(h, () => applyItemCardNow(h, id, m)); }   // 무적 수처럼 장수 문맥에 있는 값도 바뀌어요
  function applyItemCardNow(h, id, m) {
    const mods = h.itemMods, card = ITEM_CARD.effects[id];
    if (!card || cardN(h, id) >= (card.once ? 1 : ITEM_CARD.limit)) return;
    h.itemCards[id] = cardN(h, id) + 1;
    switch (id) {
      case 'atk': mods.atk *= 1 + Math.min(card.rate * m, card.cap); break;   // 한 장 상한 (Codex 상의 2026-12-09)
      case 'speed': {
        const speed = mods.attackSpeed ?? 1;
        mods.attackSpeed = speed + card.attack;
        const factor = speed / mods.attackSpeed;
        mods.move += card.move;
        mods.cooldown *= factor;
        h.meleeCd *= factor;
        h.rangedCd *= factor;
        break;
      }
      case 'big':
        mods.size *= card.size;
        mods.reach *= card.reach;
        h.r *= card.size;
        break;
      case 'pierce': mods.pierce += m >= ITEM_CARD.strong ? card.strongHits : card.hits; break;
      case 'split': mods.split += card.sides; break;
      case 'skill': {
        const slot = BAL.SKILL_SHARED || sLeft(1, h) <= sLeft(2, h) ? 1 : 2;
        h.itemSkills[slot] += card.extra;
        break;
      }
      case 'shield1': G.run.invuln++; break;
      case 'dashplus': h.dashCharges = Math.min(dashMax(h), (h.dashCharges ?? 0) + ITEM_CARD.effects.dashplus.add); break;   // 늘어난 칸은 바로 채워요
      case 'clone': spawnClone(h); break;
      case 'heal': if (h.hp > 0) { h.hp = Math.min(h.maxHp, h.hp + h.maxHp * card.rate); h.healFx = G.t; } break;   // 응급 치료
    }
  }

  // 카드 다시 뽑기 (기획 M-9, 디자인 ui.md 7-1): 카드 고를 때마다 1번 · 3장 모두 새로 · 남은 시간 30초로 다시 · AI는 안 씀
  function rerollItemCards() {
    const pick = G.itemPick;
    if (!pick || pick.rerolled || pick.owner.ctrl !== 'local') return;
    const h = pick.owner, rng = seeded(G.run.itemSeed + Math.imul(G.run.round, 7919) + pick.ordinal * 31 + 977);
    pick.cards = cardDraw(h, pick.m, rng, pick.cards);
    pick.rerolled = true; pick.flipT = 0;
    pick.timeLeft = CARD_TIMER.sec;   // 다시 뽑으면 30초 처음부터 (게임 1 EDDIE-124)
    G.run.idleT = 0; playerActivity = true;
    AUDIO.play('button');
  }

  // 분신 카드 (사용자 2026-12-09): 그때 내 체력 50%짜리 AI 분신 — 치기·쏘기만, 쓰러지거나 라운드가 끝나면 사라져요.
  //   분신은 KO 판정(남은 장수)에 안 들어가고, 주인·주인 분신끼리는 서로 안 때려요
  function spawnClone(h) {
    const entry = { ...h.entry, ctrl: 'ai', ally: true };
    const c = newFighter(entry, { x: h.x + (h.dir.x >= 0 ? -40 : 40), y: h.y + 24 });
    const hp = Math.max(1, Math.round(h.hp * ITEM_CARD.effects.clone.hp));
    Object.assign(c, { ctrl: 'ai', team: h.team, clone: true, cloneOf: h, hp, max: hp, maxHp: hp,
      skillsLeft: [0, 0, 0], invuln: 0, dir: { ...h.dir }, itemCards: Object.assign(Object.create(null), h.itemCards.ranged ? { ranged: 1 } : {}) });
    clampFighter(c);
    G.fighters.push(c);
  }
  const sameSide = (a, b) => a === b || a.cloneOf === b || b.cloneOf === a || (a.cloneOf && a.cloneOf === b.cloneOf);

  function chooseItemCard(index, manual = true) {
    const pick = G.itemPick, id = pick?.cards[index];
    if (!id || (manual && (pick.owner.ctrl !== 'local' || pickFlipping(pick)))) return;
    applyItemCard(pick.owner, id, pick.m);
    showItemPick(G.itemQueue?.shift() ?? null);   // 다음 사람 차례 (없으면 싸움이 다시 움직여요)
    UI.hits = UI.hits.filter(hit => !hit.id.startsWith('boost:'));
    if (manual) {
      G.run.idleT = 0;
      playerActivity = true;
      MC.mute |= 3;   // 카드를 누른 마우스 단추는 뗄 때까지 치기·쏘기로 안 나가요
      AUDIO.play('button');
    }
  }

  function updateCurrency() {
    const r = G.run;
    G.items = G.items.filter(item => r.roundT + 1e-9 < item.spawn + BAL.ITEM_LIFE);
    const C = DUEL.coins, c = r.coin;
    if (c.x == null && r.roundT + 1e-9 >= c.spawn - C.warn) {
      if (G.items.filter(i => !i.stall && !i.drop).length >= C.max) c.spawn += C.every;   // 바닥에 이미 2개면 이번 차례는 쉬어요
      else placeCoin(r, c);
    }
    if (c.x != null && r.roundT + 1e-9 >= c.spawn) {
      G.items.push(c);
      r.coin = { spawn: c.spawn + C.every, ordinal: c.ordinal + 1 };
    }
    // 교착 화폐 (Codex 상의, 사용자 "반영" 2026-12-09): 12초 동안 아무 장수도 안 다치면 2초 예고 뒤 가운데에 화폐 하나.
    //   싸움터에 하나까지, 라운드당 두 개까지. 승패는 그대로 KO로만 정해요 (시간 제한 없음 규칙 유지)
    const ST = DUEL.stallCoin;
    if (r.stallAt == null && r.stall < ST.perRound && r.roundT - (r.lastHurtT || 0) >= ST.quiet && !G.items.some(i => i.stall)) {
      r.stallAt = r.roundT + ST.warn;
      notice(t_('duel.stallCoin'), 'coin', 3);
    }
    if (r.stallAt != null && r.roundT + 1e-9 >= r.stallAt) {
      const cur = CURRENCY_ORDER[Math.floor(seeded(r.itemSeed + r.round * 31 + r.stall)() * CURRENCY_ORDER.length)];
      G.items.push({ spawn: r.roundT, ordinal: 1000 + r.stall, x: (FIELD.floor.x0 + FIELD.floor.x1) / 2, y: (FIELD.floor.y0 + FIELD.floor.y1) / 2, cur, stall: true });   // 바닥 가운데 (맵 v3는 위 띠가 두꺼워요)
      r.stall++; r.stallAt = null; r.lastHurtT = r.roundT;
    }
  }

  function collectCurrency() {
    G.items = G.items.filter(item => {
      let nearest = null, best = Infinity;
      for (const h of G.fighters) {
        if (h.hp <= 0 || h.clone || (isPicker(h) && (G.itemPick?.owner === h || G.itemQueue?.some(q => q.owner === h)))) continue;   // 카드를 고르는(기다리는) 사람은 그동안 화폐를 더 못 먹어요
        if (DUEL.landmark?.climb && !!h.high !== (groundAt(item.x, item.y) > 0)) continue;   // 단 위 화폐는 단 위에서만, 아래 화폐는 아래에서만   // 분신은 화폐를 안 먹어요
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
    return pick(COUNTRIES);   // 사용자 2026-12-13 "무조건 미국 왜 이렇게 해 뒀어, 걍 랜덤으로 바꿔": 라운드마다 30개 나라 중 무작위 (GDD 4-10 '이길수록 센 상대' 없앰, 같은 장수도 나와요 4-1)
  }
  function opponentAssets(c) {
    const names = countryAssets(c);
    loadShouts(c); if (G.scene === 'play') preloadMatchSounds([c]);   // 라운드마다 바뀌는 AI 상대: 외침·스킬 소리도 미리
    return loadList(names).then(() => { try { if (!NO_WARM) R3D.warm(names.filter(name => name.startsWith('skill/'))); } catch {} });
  }

  // 경기에 나오는 장수 목록 (EDD2-15·17): { country, team: 'A'|'B', ctrl: 'local'|'ai' }. 0번 = 나
  // 팀전·AI(GDD 1-9 사람 팀 vs AI 팀): 상대 = 같은 수의 AI, 무작위 장수(GDD 4-1).
  //   아군 자리는 AI가 채워요 (사용자 2026-12-09 "팀전 AI 아군 허용", GDD 1-8 바뀜 — 임시 아님).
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
  // 3D 상징물 (사용자 2026-12-15, GDD 3-3 J): 먼저 5곳부터 (이탈리아·미국·프랑스·독일·일본) · ?land3d=0 끄기 · ?land3d=all 파일 있는 맵 모두
  const LAND3D_Q = new URLSearchParams(location.search).get('land3d'), LAND3D = LAND3D_Q !== '0', LAND3D_BASE = 'assets/land3d/', LAND3D_UNIT = 86;
  const land3dHas = file => !window.ASSET_PATHS || window.ASSET_PATHS.has('land3d/' + file + '.glb');   // 빌드엔 들어 있는 파일 목록이 있어요 (개발 서버는 없으면 읽기 실패 → 예전 그림 그대로)
  G.dbgLand3d = () => roomRenderer.landmark3dInfo?.();   // 시험용

  function loadMatch(roster, map) {
    const player = roster[0].country, ticket = ++matchLoad;
    G.scene = 'loading';
    G.country = player;
    releaseFighterArt(roster);
    G.load = 0;
    const assets = new Set();
    for (const c of new Set(roster.map(e => e.country))) {
      countryAssets(c).forEach(name => assets.add(name));
      loadShouts(c);
    }
    AUDIO.preload('battle');
    if (!DUEL.noStructures) for (const type of DUEL.mapStructs[map.key] || DUEL.structureKinds) assets.add('struct/' + type);   // 이 맵 구조물만 (장애물 뺀 뒤로는 안 불러요, 2026-12-13)
    assets.add('map/' + map.key);
    const cover = DUEL.mapCenterV4[map.key]?.cover; if (cover) assets.add(cover);   // 맵 덮개 그림
    for (const part of MAP3D_PARTS) assets.add('map3d/' + map.key + '-' + part);
    if (!MODEL3D_OFF) for (const c of new Set(roster.map(e => e.country))) if (!window.ASSET_PATHS || window.ASSET_PATHS.has('model/' + c.key + '.glb')) roomRenderer.loadModel?.(c.key, 'assets/model/' + c.key + '.glb');   // 3D 장수 모델 (파일 목록에 있는 나라만 — 없는 파일 404 안 나게)   // 3D 맵 재료 (디자인 src/assets/map3d — 없으면 걸러져요)
    loadList([...assets], progress => { if (ticket === matchLoad) G.load = progress; }).then(() => {
      if (ticket !== matchLoad || G.scene !== 'loading') return;
      try { if (!NO_WARM) R3D.warm([...assets].filter(name => name.startsWith('skill/'))); } catch {}
      newMatch(roster, map);
    });
  }

  // 시작 자리 (GDD M-6): 1대1·교대 = 왼쪽/오른쪽 끝 가운데 · 동시 팀전 = 팀마다 위아래로 고르게
  function spawnPoint(team, slot = 0, count = 1) {
    const left = team === 'A', spawnX = FIELD.W * (155 / DUEL.view.w), f = FIELD.floor;   // 맵 크기에 비례 (맵 1.4배, 2026-12-12)
    const R = roofOf();   // 옥상 싸움 (맵-기준 6-5): 1대1·팀전 모두 옥상 양 끝에서 시작해요 (점대칭 · 팀전은 앞뒤로 고르게)
    if (R) { const m = Math.min(ROOF_START, R.w * .12); return { x: left ? R.x0 + m : R.x1 - m, y: count > 1 ? R.y0 + R.h * (slot + 1) / (count + 1) : R.cy }; }
    return { x: left ? spawnX : FIELD.W - spawnX, y: count > 1 ? f.y0 + (f.y1 - f.y0) * (slot + 1) / (count + 1) : (f.y0 + f.y1) / 2 };
  }
  function newFighter(entry, spot, previous) {
    const f = newFighterBase(entry, spot, previous);
    if (DUEL.landmark?.climb && inLandmark(f.x, f.y)) { f.high = true; f.level = roofOf() ? topLevelAt(f.x, f.y) : 1; f.platLift = levelLift(f.level); }   // 단 위에서 시작하면 처음부터 위에 (옥상 시작이면 꼭대기 층)
    return f;
  }
  function newFighterBase(entry, spot, previous) {
    const { country, team, ctrl } = entry, ev = evoOf(country, entry), tr = ev >= 2 ? 1 : 0, st = transStats(duelStats(country), tr, country), left = team === 'A';   // 진화 2단계(초월)면 능력치가 미국 값으로
    return {
      country, st, team, ctrl, entry, ally: !!entry.ally, cmd: newCmd(),
      type: 'hero', entering: false, r: 14 * ACTOR_SCALE * (DUEL.bodyK ?? 1), hp: st.hp, max: st.hp, maxHp: st.hp,
      x: spot.x, y: spot.y, dir: { x: left ? 1 : -1, y: 0 },
      moving: false, walkT: 0, dead: false, deadT: 0, flash: 0, recoil: 0, kb: null,
      statuses: Object.create(null), inv: 0, castTail: 0, skillT: 0, boostT: 0, dash: null, barrage: null,
      meleeCd: 0, rangedCd: 0, dashCd: 0, dashCount: 0, dashCharges: DUEL.dash.charges, dashRefill: 0, vx: 0, vy: 0, atkT: 0, hitT: 0,
      skillsLeft: [0, DUEL.skillUses, DUEL.skillUses], trans: tr, evo: ev,
      invuln: DUEL.invulnUses,
      itemCards: Object.create(null), itemSkills: [0, 0, 0],
      itemMods: { atk: 1, cooldown: 1, attackSpeed: 1, size: 1, reach: 1, move: 1, pierce: 0, split: 0 },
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
      map, round: 1, wins: [0, 0], itemSeed: Math.floor(Math.random() * 0x100000000), activeT: 0, deciding: false,
      aiBase: AI_LV_Q ? +AI_LV_Q : clamp(Math.round(store.get('aiLevel', 1)) || 1, 1, AI_MAX) };   // AI 단계: 이 경기 시작 단계 (?ailv=N 이면 그 단계로 고정 — 시험·비교용)
    G.fighters = [];
    G.result = null;
    G.paused = G.langOpen = G.surrenderOpen = false;
    startDuelRound();
    Platform.gameplayStart();
    setTimeout(() => preloadMatchSounds(roster.map(e => e.country)), 0);   // 효과음 파일은 첫 전투가 시작된 뒤에 받아요 (게임 1 loadDeferred, QA 37476b44) — 경기에 나온 모든 장수 나라의 스킬 소리
  }

  function startDuelRound() {
    cancelLater();
    stopSkillLoops();   // 라운드가 바뀌면 장수를 새로 세워서 지난 반복음은 꺼요
    clearInput();
    G.combatT = cleanTime = 0;
    G.reactFx = []; G.reactNames = []; G.reactZones = []; G.bigFx = null; G.bigFxNext = -Infinity; G.bigSlow = 0; G.hurtAt = null;   // 게임 1 원소 반응·큰 급 효과 (2026-12-08)
    resetElemCoat();
    cleanHits.clear();
    cleanLingering.clear();
    G.hitstop = G.shake = G.hurtFlash = G.skillFlash = 0;
    G.kick = G.itemPick = null; G.itemQueue = [];
    G.aliens = []; G.eshots = []; G.items = [];
    G.shots = []; G.fx = []; G.stageFx = []; G.fx3 = []; G.spikes = []; G.domes = []; G.obstacles = []; G.newAliens = []; G.parts = []; G.zones = []; G.marks = [];
    G.timers = []; G.ents = []; G.skillBodies = []; G.msgs = [];
    if (EDITION.skillCleanEnd) skillEnds.length = 0;   // GDD 0-33: 지난 라운드 스킬 목록 비우기
    const r = G.run;
    releaseFighterArt(r.roster);
    for (const f of G.fighters || []) r.saved?.set(f.entry, f);   // 장수별 마지막 스킬 시각을 다음 라운드에도 써요
    r.land3d = LAND3D && !!r.map && (LAND3D_Q === 'all' || ROOF_ON) && land3dHas(r.map.key);
    window.DATA.setDuelArena(r.size, r.map?.key, r.land3d);   // 모델이 서는 맵은 층 자리도 모델 값(DUEL.tiers)으로 — 세 모드 모두 (v86, 디자인 tiers.json)
    //   1대1 옥상 싸움은 옥상·난간이 모델에 있어서 모델이 있는 맵 모두 · ?roof=0 이면 예전 상자 그림·예전 층 (?land3d=all 이면 그때도 모델)
    fitArtTop();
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
      type: 'structure', kind, ...DUEL.place(u, v), r: 32,
      hp: DUEL.structures.hp, maxHp: DUEL.structures.hp, stage: 0, dead: false, flash: 0, collapse: 0
    }));
    {   // 장애물을 부수면 화폐 (GDD 2-13, 사용자 "추천대로" 2026-12-12): 라운드마다 무작위 3개에 화폐가 숨어요 — 겉으로 표시 없음, 경기 난수(온라인 같게)
      const rng = seeded(r.itemSeed + Math.imul(r.round, 131) + 17), idx = G.structures.map((_, i) => i);
      for (let i = idx.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
      idx.slice(0, DUEL.hiddenCoins).forEach((k, n) => { G.structures[k].coin = CURRENCY_ORDER[Math.floor(rng() * CURRENCY_ORDER.length)]; G.structures[k].coinN = n; });
    }
    if (cam.auto) cam.ready = false;
    const m3 = part => { const n = 'map3d/' + r.map.key + '-' + part; return UI.img[n]?.naturalWidth ? n : null; };   // 3D 맵 재료가 있으면 그걸로
    try {   // 3D 상징물 (디자인 GLB assets/land3d/<나라>.glb · 높음 화질은 <나라>-hi.glb): 파일이 있는 맵만 — 모델 원점 = 맵 정가운데 바닥, 가로·깊이 1 = 86, 높이 1.25 = 1층 높이
      const lk = r.map.key, hi = qualityLevel === 'high' && land3dHas(lk + '-hi'), file = hi ? lk + '-hi' : lk;
      if (r.land3d && land3dHas(file)) {
        roomRenderer.loadLandmark(file, LAND3D_BASE + file + '.glb');
        roomRenderer.setLandmark3D({ key: file, cx: inRoom(FIELD.W / 2), cz: inRoom(FIELD.H / 2), unit: inRoom(LAND3D_UNIT), unitY: inRoom(2 * PLAT_H * (DUEL.LEVEL_H ?? 1) * .5 / 1.25), solo: !isTeamMatch() });
      } else roomRenderer.setLandmark3D(null);
    } catch {}
    try { roomRenderer.setFloorMap?.(m3('ground') || 'map/' + r.map.key); } catch {}   // 단을 뺀 바닥 맵 (없으면 예전 맵 한 장)
    try { const L = DUEL.landmark, f1t = faceImg(1, 0), f1s = faceImg(1, 1), art = !!landmarkArt();
      R3D.setPlatform(L?.climb ? { x0: L.x0, y0: L.y0, x1: L.x1, y1: L.y1, h: levelLift(1), shape: L.shape, edge: !recording && DUEL.LEVEL_LINES ? levelCol(1) : null,
      top: f1t?.name || m3('top') || 'map/' + r.map.key, topFull: !!(f1t || m3('top')), side: f1s?.name || m3('side'), baseTrim: L.faces?.[1]?.[1] === 'base-wall',
      ups: (L.up || []).filter(u => !u.artSurface).map((u, i) => { const k = i + 2, ft = faceImg(k, 0), fs = faceImg(k, 1), cr = ft?.crop && rectOf(ft.crop);   // 층 상자: 윗면·옆면 그림 (윗면 @n = n층 네모 기준으로 잘라 씀)
        const fe = faceImg(k, 2), roof = L.faces?.[k]?.[3] === 'roof', below = rectOf(k - 1), ins = .5, sideDef = !fs && k === 2 ? m3('side') : null;   // 처마 띠 · 경사 지붕(아래 = 아래층 네모 쪽으로 넓게)
        return { x0: u.x0, y0: u.y0, x1: u.x1, y1: u.y1, h0: levelLift(k - 1), h1: levelLift(k), show: !art || landmarkArt()?.deco || k < (L.artLevel || 2), top: ft?.name || (k === 2 && m3('top') ? m3('top') : undefined), side: fs?.name || sideDef || undefined, edge: !recording && DUEL.LEVEL_LINES ? levelCol(k) : null, eave: fe?.name, pillars: faceImg(k, 4)?.name,
          base: roof && below ? { x0: u.x0 - (u.x0 - below.x0) * (1 - ins), y0: u.y0 - (u.y0 - below.y0) * (1 - ins), x1: u.x1 + (below.x1 - u.x1) * (1 - ins), y1: u.y1 + (below.y1 - u.y1) * (1 - ins) } : null,
          crop: cr ? [(u.x0 - cr.x0) / (cr.x1 - cr.x0), (u.y0 - cr.y0) / (cr.y1 - cr.y0), (u.x1 - cr.x0) / (cr.x1 - cr.x0), (u.y1 - cr.y0) / (cr.y1 - cr.y0)] : null }; }),
        ramps: rampsOf().map(q => ({ ...q, h0: levelLift(q.from), h1: levelLift(q.to), tex: m3(q.kind) })),
        solidTrim: r.map.key === 'korea', ledge: m3('ledge'), rail: m3('rail-side'), eaveUnder: m3('eave-under'), eaveTile: m3('eave-tile') } : null); } catch {}   // 입체 면 그림 (디자인 174cce8, 맵-기준 4절)   // 2층부터 돌 상자 (건물 그림이 서는 층부터는 안 보이는 높이만)   // 진짜 3D 단: 윗면·옆면 그림이 있으면 그걸로
    r.roundT = 0;
    r.coin = { spawn: DUEL.coins.first, ordinal: 0 };
    r.lastHurtT = 0; r.stall = 0; r.stallAt = null;
    r.phase = 'intro';
    r.phaseT = DUEL.bannerTime;
    if (r.round === 1) fpsMeter?.start?.();   // ?fps=1 '판 시작 3초 최대 ms'
    try {
      if (!NO_WARM) {
        const start = performance.now(), before = R3D.info().tex;
        const scene = G.scene;
        R3D.prewarmScene?.();
        // 인트로와 같은 장면을 로딩 화면 뒤에서 한 번 그려 그림자·입체 조각·동적 판도 준비해요.
        ctx.save();
        G.scene = 'play';
        try {
          ctx.beginPath(); ctx.rect(0, 0, 0, 0); ctx.clip();
          drawField(0);
        } finally { G.scene = scene; ctx.restore(); }
        r.warmScene = { ms: performance.now() - start, textures: R3D.info().tex - before };
      }
      warmDuelArt();
    } catch (err) { console.warn('[3D] 전투 준비 실패', err); }
    r.idleT = 0;
    r.hiddenAt = document.hidden ? performance.now() : null;
    G.scene = 'play';
    if (recording) loadDeferred(r.roster.map(e => e.country));
    else setTimeout(() => { if (G.run === r) loadDeferred(r.roster.map(e => e.country)); }, 0);   // 반응·장애물·16방향 그림은 싸움이 시작된 뒤 뒤에서 받아요 (게임 1 EDDIE-81 A)
  }

  function finishDuelRound(winner, reason) {
    const r = G.run;
    if (winner !== 1) r.wins[0]++;
    if (winner !== 0) r.wins[1]++;
    if (r.mode === 'ai') {   // 라운드마다 상대를 무작위로 바꾸고 그림을 미리 받아요 (사용자 2026-12-13 "걍 랜덤으로")
      const next = pickAiOpponent(r.countries[0], r.wins[0]);
      if (next !== r.countries[1]) { r.nextOpponent = next; r.nextLoad = opponentAssets(next); }
    }
    r.winner = winner;
    r.reason = reason;
    G.itemPick = null; G.itemQueue = [];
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

  // AI 단계 (DUEL.aiLevels): 시작 단계 + 이번 경기에서 내가 이긴 라운드 수 · 내 편 AI는 늘 맨 위 단계
  const AI_LV_Q = (() => { const v = new URLSearchParams(location.search).get('ailv'); return /^[1-5]$/.test(v || '') ? v : null; })();
  const AI_MAX = DUEL.aiLevels.length - 1;
  const aiLevelNow = () => { const r = G.run; if (!r) return AI_MAX; return AI_LV_Q ? +AI_LV_Q : clamp((r.aiBase ?? AI_MAX) + (r.wins?.[0] ?? 0), 1, AI_MAX); };
  const aiLevelOf = f => f?.ctrl !== 'ai' || f.team === 'A' || !(G.run?.mode === 'ai' || G.run?.mode === 'teamAi') ? AI_MAX : aiLevelNow();
  const aiP = f => DUEL.aiLevels[aiLevelOf(f)];
  G.dbgAiLevel = f => ({ base: G.run?.aiBase, now: aiLevelNow(), of: f ? aiLevelOf(f) : null, saved: store.get('aiLevel', 1) });   // 시험용
  function finishMatch(winner) {
    { const r = G.run; if (r && !AI_LV_Q && (r.mode === 'ai' || r.mode === 'teamAi') && winner === 0) store.set('aiLevel', clamp((r.aiBase ?? 1) + 1, 1, AI_MAX)); }   // AI와의 경기를 이기면 다음 경기는 한 단계 위에서 시작 (지면 그대로)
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
  let lastMoveTap = null, joyAtEdge = false, playerActivity = false, lastJoyTap = null;
  const moveKeys = { KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0],
    KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1] };
  const acceptsCombatInput = () => G.scene === 'play' && G.run.phase === 'fight' && !G.paused && !combatFrozen();   // 카드 고르는 동안은 싸움 조작 없음 (이동 키는 기억해 뒀다가 이어요)
  const acceptsPickInput = () => G.scene === 'play' && G.run.phase === 'fight' && !G.paused && G.itemPick?.owner.ctrl === 'local';   // 카드 3장·다시 뽑기 (내 차례일 때만)
  const acceptsCamInput = () => G.scene === 'play' && G.run.phase === 'fight' && !G.paused && !combatFrozen() && !G.surrenderOpen;   // 자유 카메라 조작 (죽은 뒤 관전에도)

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
      dash: { x: cx - d * .78, y: cy + d * .78, r: ARROW * .4 },   // 폰 대시 버튼: ←(스킬1)과 ↓(무적) 사이 (사용자 2026-12-09, GDD 3 대시)
      jump: { x: cx + d * .78, y: cy + d * .78, r: ARROW * .4 },
      shield: { x: cx + d * .78, y: cy - d * .78, r: ARROW * .4 },   // 폰 방패 버튼: →(치기)와 ↑(스킬2) 사이 — 누르는 동안 막기 (사용자 2026-12-14)   // 폰 점프 버튼: →(치기)와 ↓(무적) 사이 (사용자 2026-12-13 "폰에 점프 따로 넣어줘") — 조이스틱 두 번 톡톡도 그대로
      // 배치 (사용자 2026-11-26 "기본공격 우측, 스킬1 좌측, 스킬2 북측"): → 치기 · ← 스킬1 · ↑ 스킬2 · ↓ 무적
    };
  };
  const rstick = { id: null, x: 0, y: 0 };
  const shieldBtn = { id: null };   // 방패 버튼을 누르고 있는 손가락
  // 폰 톡 이동 (GDD 0-19, 사용자 "휴대폰 화면 클릭하면 클릭한 위치로 이동"): 짧게(0.25초 안) 거의 안 움직이고(12px 안) 떼면 그 바닥 지점까지 걸어가요
  const TAP_T = .25, TAP_D = 12;
  let tapP = null, moveTo = null;   // 오른쪽 손잡이 (−1..1)
  const mArrow = { id: null, x0: 0, y0: 0, dir: null };   // → 치기 화살표: 누르고 있으면 계속, 끌면 끈 방향
  const arrowHeld = () => aim != null || mArrow.id != null;   // 화살표를 누르는 동안 쏘기 멈춤
  G.btnPos = btnPos;   // 테스트용 (버튼 자리)
  const toV = e => { const b = cv.getBoundingClientRect(); return { x: (e.clientX - b.left) / U, y: (e.clientY - b.top) / U }; };
  let drag = null;

  function toGround(p, out, lift = 0) {
    const fb = fieldBox, x = (p.x - fb.x) / fb.s, y = (p.y - fb.y) / fb.s;
    return R3D.unproj(x, y, lift, out) ?? { x, y };
  }
  const AIM_JOY = 60, AIM_AUTO = 10;
  function skillSurface(p) {   // 커서 광선이 처음 닿는 면 (위층부터 내려오며): 단 옆벽에 닿으면 벽 위 가장자리·벽 앞 바닥 중 화면에서 가까운 쪽 (사용자 2026-12-13 "선택한 곳 위쪽에 나가요")
    const top = levelLift(maxLvl()); if (top <= 0) return toGround(p);
    let prev = toGround(p, undefined, top + 1), prevH = top + 1;
    for (let hgt = top; hgt > -6; hgt -= 6) {
      const h = Math.max(0, hgt), q = toGround(p, undefined, h), k = topLevelAt(q.x, q.y), s = levelLift(k);
      if (s < h - 1e-6) { prev = q; prevH = h; continue; }
      let lo = h, hi = prevH, a = q, b = prev;   // 닿은 높이를 좁혀요 (b = 아직 위, a = 닿음)
      for (let i = 0; i < 8; i++) { const m = (lo + hi) / 2, c = toGround(p, undefined, m); if (levelLift(topLevelAt(c.x, c.y)) >= m - 1e-6) { lo = m; a = c; } else { hi = m; b = c; } }
      const ka = topLevelAt(a.x, a.y), sa = levelLift(ka), hitH = lo;
      if (sa - hitH < 3) return toGround(p, undefined, sa);   // 윗면에 닿음
      const base = levelLift(topLevelAt(b.x, b.y));   // 옆벽: 위 가장자리(sa) · 벽 앞 바닥(base) 중 가까운 쪽
      return sa - hitH <= hitH - base ? { x: a.x, y: a.y } : { x: b.x, y: b.y };
    }
    return toGround(p);
  }
  function aimEdge(x, y, dx, dy) {
    const f = FIELD.floor;
    return Math.max(0, Math.min(dx ? ((dx > 0 ? f.x1 : f.x0) - x) / dx : Infinity,
      dy ? ((dy > 0 ? f.y1 : f.y0) - y) / dy : Infinity));
  }
  function clampAim(x, y) {
    const f = FIELD.floor;
    // 스킬 조준은 맵 전체 (사용자 2026-12-14 모두 제안대로)
    const R = roofOnly(); if (R) return roofClamp({ x, y }, R);   // 1대1 옥상 싸움: 옥상 밖을 찍으면 가장 가까운 옥상 자리로
    return { x: clamp(x, f.x0, f.x1), y: clamp(y, f.y0, f.y1) };
  }

  function aimPoint(a) {
    if (Math.hypot(a.dp.x, a.dp.y) * U <= AIM_AUTO) {
      const target = autoTarget();
      return clampAim(target.x, target.y);
    }
    const h = G.hero, sk = skillOf(h.country, a.n), fb = fieldBox;
    if (isAreaSkill(sk)) {
      return { ...skillSurface({ x: a.p0.x + a.dp.x, y: a.p0.y + a.dp.y }), pointer: true };
    }
    const lift = h.platLift || 0, projected = R3D.proj(h.x, h.y, lift);
    const origin = { x: fb.x + projected.x * fb.s, y: fb.y + projected.y * fb.s };
    const { x: vx, y: vy } = a.dp;
    const distance = Math.hypot(vx, vy);
    if (!distance) return clampAim(h.x, h.y);
    const probe = toGround({ x: origin.x + vx / distance * 40, y: origin.y + vy / distance * 40 }, undefined, lift);
    const dx = probe.x - h.x, dy = probe.y - h.y, length = Math.hypot(dx, dy) || 1;
    // 폰 방향 조준도 맵 끝까지 (사용자 2026-12-14 모두 제안대로)
    const maxReach = aimEdge(h.x, h.y, dx / length, dy / length);
    const reach = maxReach * Math.min(1, distance * U / AIM_JOY);
    return clampAim(h.x + dx / length * reach, h.y + dy / length * reach);
  }

  G.dbgDirArt = (name, ang) => dirArt(name, ang); G.dbgSkillAng = () => SKILL_ANG;   // 게임 1 EDDIE-77 시험용: 각도 → 방향 칸 · 시전 각도
  G.dbgField = (x, y, lift = 0) => { const fb = fieldBox; if (R3D.built) { const q = R3D.proj(x, y, lift); return { x: fb.x + q.x * fb.s, y: fb.y + q.y * fb.s }; } return { x: fb.x + x * fb.s, y: fb.y + y * fb.s }; };
  G.dbgAction = id => action(id);   // 시험용: 버튼 누르기
  G.dbgAct = a => localActs.push(a);   // 시험용: 내 장수 동작 (무적·점프·대시)
  G.dbgPauseFreezes = () => pauseFreezes();   // 시험용 (B2-016 pausefreeze.js)
  G.dbgOnlineMsg = data => G.online && onlineMessage(G.online, data);   // 시험용: 온라인 상대 메시지 흉내 (pausefreeze.js)
  G.dbgFrozen = () => combatFrozen();   // 시험용 (v91 cardpause.js): 카드 고르는 동안 싸움 멈춤
  G.dbgSideHud = () => sideHudBox();
  G.dbgShout = (key, n = 2) => { const c = COUNTRIES.find(x => x.key === key); const m = c && shoutMsg({ country: c }, n); return m && { text: m.text, sub: m.sub, part: shoutPart(c, n), rough: EDITION.roughShout }; };   // 시험용 (v91 ④): 외침 글자·뜻·목소리 꼬리
  G.dbgDown = i => { const f = G.fighters[i]; return f && { dead: f.dead, art: downArt(f), lift: f.platLift || 0, want: liftFor(f), deadT: f.deadT, fellOff: f.fellOff != null }; };   // 시험용 (v91 fallenpose.js): 쓰러짐 그림·내려앉기   // 시험용 (v91 B2-009): 왼쪽 스킬 개수 칸 상자
  G.dbgSound = () => ({ loops: skillLoops.map(L => L.source.id), langNotice: langNoticeOn(), sfxReady: AUDIO.sfxReady?.() ?? 0, shouts: shoutBoxes.map(b => ({ ...b })) });   // 시험용 (v90): 스킬 반복음 · 언어 안내 줄 · 받은 효과음 수
  G.dbgCloaked = i => cloaked(G.fighters[i]);
  G.dbgCard = (h, id) => applyItemCard(h, id, 1);   // 시험용: 카드 바로 주기
  G.dbgCardIds = () => Object.keys(ITEM_CARD.effects);   // 시험용: 지금 카드 목록
  G.dbgSkillAim = n => { const h = myFighter(), t = cursorTarget() || autoTarget(), q = skillAim(h, skillOf(h.country, n), h.country.key + '-' + n, t); return { cursor: [t.x, t.y], cmd: [h.cmd.aimX, h.cmd.aimY], land: [q.tx, q.ty], level: q.level }; };   // 시험용: 지금 커서로 스킬 n을 쓰면 떨어질 자리
  G.dbgAimWhy = n => { const h = myFighter(), t = cursorTarget() || autoTarget(), f = FIELD.floor, sk = skillOf(h.country, n), area = isAreaSkill(sk); return { t: [Math.round(t.x), Math.round(t.y)], pc: !!t.pc, floor: [f.x0, f.y0, f.x1, f.y1].map(Math.round), left: sLeft(n, h), dash: !!h.moveDash, seal: !!activeStatus(h, 'seal'), firing: !!h.skillBattery?.firing(), area, radius: area ? +skillAim(h, sk, h.country.key + '-' + n, t).radius.toFixed(1) : null, blocked: skillAimBlocked(h, n, t), accepts: acceptsCombatInput(), casting: skillCasting(h) }; };   // 시험용: 지금 커서로 스킬 n을 쓰면 왜 취소되는지
  G.dbgAim = () => aim && { n: aim.n, shift: !!aim.shift, t: aim.t ? { x: Math.round(aim.t.x), y: Math.round(aim.t.y) } : null };   // 시험용: 지금 조준 중인 스킬
  G.dbgHit = (i, j, dmg, o) => withFighter(G.fighters[i], () => { const a = G.fighters[i], b = G.fighters[j]; damage(b, dmg, 1, 0, false, { owner: a, ...o }); return b.hp; });   // 시험용: i가 j에게 피해 (카드 배율 재기)
  G.dbgMelee = i => withFighter(G.fighters[i], () => melee());
  G.dbgSkill = (i, n, target) => withFighter(G.fighters[i], () => useSkill(n, target));   // 시험용: i번 장수가 스킬 n (막기로 스킬 막기 시험)   // 시험용: i번 장수가 치기 (막기·맞는 동작 시험)
  G.dbgMouse = () => mouse; G.dbgAim = () => aim; G.dbgMoveTo = () => moveTo;
  G.dbgBtns = () => { try { return btnPos(); } catch { return null; } };   // 시험용: 터치 버튼 자리 (가상 좌표)
  G.dbgArtMid = (name, frame) => artMid(name, frame); G.dbgMarkR = id => markR(id);   // 점검용: 그림 가운데 높이
  G.dbgLounge = () => ({ ...LOUNGE });   // 시험용: 층 맞춤 스킬 크기 비율
  roomRenderer.autoLift = (rx, ry) => inRoom(groundAt(rx * roomScale, ry * roomScale));   // 높이를 안 준 효과 그림은 그 자리 층 높이에 (방 단위 ↔ 대전 단위, 2026-12-13)
  const { minActorPx, normalZoom, maxZoom } = DUEL.VIEW;
  const minCameraZoom = h => roomRenderer.minZoomForHeight?.(inRoom(70 * heroScale(h)), minActorPx) ?? normalZoom;   // 머리 표시와 같은 장수 기준 키
  const cam = { auto: true, ready: false, tracking: false, x: 0, y: 0, zoom: normalZoom, lift: 0,
    shiftX: 0, shiftY: 0, returnX: 0, returnY: 0, center: false, touch: new Map(), EDGE: 20, SPEED: 1500, manualAt: -Infinity };
  const camManual = () => { cam.manualAt = gameNow() / 1000; cam.tracking = false; };
  function toggleCamAuto() {
    cam.auto = !cam.auto;
    cam.manualAt = -Infinity;
    cam.tracking = false;
  }
  G.cam = cam;   // 시험용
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
    { const b = B.jump; if (Math.hypot(p.x - b.x, p.y - b.y) < b.r + 6 * UIK) { localActs.push({ k: 'jump' }); return; } }   // 점프 버튼
    { const b = B.shield; if (Math.hypot(p.x - b.x, p.y - b.y) < b.r + 6 * UIK) { shieldBtn.id = e.pointerId; return; } }   // 방패 버튼 (누르는 동안 막기)
    { const b = B.dash;   // 대시 버튼: 조이스틱 방향, 조이스틱을 놓고 있으면 바라보는 방향 (조이스틱 두 번 밀기 대시도 그대로)
      if (Math.hypot(p.x - b.x, p.y - b.y) < b.r + 6 * UIK) {
        const h = G.hero, l = Math.hypot(joy.x, joy.y), [x, y] = joy.id != null && l > .2 ? [joy.x / l, joy.y / l] : [h.dir.x, h.dir.y];
        localActs.push({ k: 'dash', x, y });
        return;
      }
    }
    for (const k of ['melee', 'skill', 'skill2', 'invuln']) {
      const b = B[k];
      if (Math.abs(p.x - b.x) < b.r + 4 * UIK && Math.abs(p.y - b.y) < b.r + 4 * UIK) {
        if (k === 'skill' || k === 'skill2') { const n = k === 'skill' ? 1 : 2; if (!aim) aim = { n, id: e.pointerId, b, drag: true, cancel: false, left: false, t: null, p0: { x: p.x, y: p.y }, dp: { x: 0, y: 0 } }; }   // 끌어서 자리 고르기 (GDD 0-17)
        else if (k === 'invuln') localActs.push({ k: 'invuln' });
        else if (!normalAttackLocked() && mArrow.id == null) { mArrow.id = e.pointerId; mArrow.x0 = p.x; mArrow.y0 = p.y; mArrow.dir = null; held.melee.add(e.pointerId); input.melee = true; buf.melee = 0.1; }
        return;
      }
    }
    if (rstick.id == null && Math.hypot(p.x - B.stick.x, p.y - B.stick.y) < B.stick.r + 4 * UIK) {
      if (!normalAttackLocked()) { rstick.id = e.pointerId; rstick.x = rstick.y = 0; }
      return;
    }
    if (p.x >= VW / 2 || joy.id != null) {   // 빈 자리 손가락: 두 개가 되면 화면 끌기·벌리기 (자유 카메라)
      cam.touch.set(e.pointerId, { x: p.x, y: p.y });
      if (cam.touch.size >= 2) { tapP = null; return; }
    }
    if (!tapP) tapP = { id: e.pointerId, x: p.x, y: p.y, t: e.timeStamp / 1000, moved: false };   // 톡 이동 후보
    if (p.x < VW / 2 && joy.id == null) { joy.id = e.pointerId; joy.ox = p.x; joy.oy = p.y; joy.x = 0; joy.y = 0; joy.t0 = e.timeStamp / 1000; joy.moved = 0; }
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
    MC.pend = { bit, t: recording ? gameNow() / 1000 : now };
  }
  const cursorTarget = () => (mouse.on && !G.touchUI ? { ...skillSurface({ x: mouse.sx, y: mouse.sy }), pc: true } : null);   // PC: 커서 자리가 곧 조준 (GDD 0-17)
  function mouseHeld() {
    const ok = bit => !!(MC.b & bit) && !(MC.mute & bit) && !(MC.pend && MC.pend.bit === bit);
    input.mMelee = ok(1); input.mRanged = ok(2);
  }
  function mousePending() {   // 기다리던 첫 클릭을 내보내요 (update에서)
    if (!MC.pend || gameNow() / 1000 - MC.pend.t < M_WAIT) return;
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
    // Shift+클릭 = 스킬 범위 보며 쏘기 (사용자 2026-12-15, GDD 1-2): Shift+우클릭 = 스킬1 · Shift+좌클릭 = 스킬2 — 누르는 동안 커서 자리에 조준 원(L·; 누를 때와 같은 것), 떼는 순간 그 자리에 발사 · Shift를 먼저 떼면 취소(keyup) · 그동안 치기·쏘기는 안 나가요
    if (aim?.shift && !(b & aim.bit)) { const a = aim; aim = null; if (on) releaseSkillAim(a, cursorTarget() || autoTarget()); else aimHeld = null; }
    if (e.type === 'pointermove' && e.button === -1) MC.mute |= pressed;   // 초기화 전에 누른 버튼은 뗄 때까지 대기
    else for (const bit of [1, 2]) if (pressed & bit) {
      if (aim?.click && on) {   // L·; 원이 떠 있을 때: 좌클릭 = 그 자리에 발사 · 우클릭 = 취소 — 치기·쏘기로는 안 나가요
        const a = aim; aim = null;
        if (bit === 1) releaseSkillAim(a, cursorTarget() || autoTarget()); else aimHeld = null;
        MC.mute |= bit; if (MC.pend?.bit === bit) MC.pend = null; continue;
      }
      if (e.shiftKey && on && !aim) { aim = { n: bit === 2 ? 1 : 2, key: 'ShiftMouse', shift: true, bit, drag: true }; MC.mute |= bit; if (MC.pend?.bit === bit) MC.pend = null; continue; }
      pressBtn(bit, now);
    }
    mouseHeld();
  }
  const mouseGround = { x: 0, y: 0 };
  function updateMouseGround() {
    if (!mouse.on) return;
    // 커서가 닿는 면(옥상·층 윗면)의 자리 (사용자 2026-12-16 "한국 대포 … 전혀 원하는 위치에다가 쏘고 있지 않아"): 예전엔 늘 바닥 높이로 계산해서
    //   옥상(높이 약 310) 위에서는 조준점이 커서보다 화면 위로 약 160 밀렸어요 — 대포에 탄 동안의 조준·기본 쏘기 방향이 틀어짐 (1대1 옥상 싸움 뒤로 늘)
    const q = G.scene === 'play' && DUEL.landmark?.climb ? skillSurface({ x: mouse.sx, y: mouse.sy }) : toGround({ x: mouse.sx, y: mouse.sy }, mouseGround);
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
    if (cam.touch.has(e.pointerId)) {
      const old = [...cam.touch.values()].slice(0, 2).map(q => ({ ...q }));
      cam.touch.set(e.pointerId, { x: p.x, y: p.y });
      if (cam.touch.size >= 2 && acceptsCamInput()) {
        const now = [...cam.touch.values()].slice(0, 2), mid = a => ({ x: (a[0].x + a[1].x) / 2, y: (a[0].y + a[1].y) / 2 }), dist = a => Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) || 1;
        const g0 = toGround(mid(old)), g0x = g0.x, g0y = g0.y, g1 = toGround(mid(now));
        camManual();
        const f = FIELD.floor;
        cam.x = clamp(cam.x + g0x - g1.x, f.x0, f.x1);
        cam.y = clamp(cam.y + g0y - g1.y, f.y0, f.y1);
        cam.zoom = clamp(cam.zoom * dist(now) / dist(old), minCameraZoom(myFighter()), maxZoom);
        return;
      }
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
      joy.x = dx / R; joy.y = dy / R; joy.moved = Math.max(joy.moved || 0, Math.hypot(p.x - joy.ox, p.y - joy.oy), d);
      if (d >= R * .95 && !joyAtEdge && acceptsCombatInput()) {
        moveTap(dx / Math.hypot(dx, dy), dy / Math.hypot(dx, dy), e.timeStamp / 1000);
        joyAtEdge = true;
      } else if (d < R * .6) joyAtEdge = false;
    }
  });
  const release = (e, tap) => {
    if (e.pointerId === shieldBtn.id) { shieldBtn.id = null; return; }
    if (cam.touch.size === 2 && cam.touch.has(e.pointerId) && acceptsCamInput()) camManual();
    cam.touch.delete(e.pointerId);
    AUDIO.unlock();   // iOS 사파리는 손을 뗄 때(터치 끝)에야 소리를 켜 주기도 해요
    if (e.pointerType === 'mouse') { MC.b = e.buttons & 3; MC.mute &= MC.b; mouseHeld();
      if (aim?.shift && !(MC.b & aim.bit)) { const a = aim; aim = null; if (tap && acceptsCombatInput()) releaseSkillAim(a, cursorTarget() || autoTarget()); else aimHeld = null; }   // Shift+클릭 조준: 마우스를 떼는 순간 그 자리에 발사
    }
    if (drag && drag.id === e.pointerId) { if (tap && !drag.moved && drag.card) { AUDIO.play('button'); action(drag.card); } drag = null; }
    if (joy.id === e.pointerId) {   // 조이스틱 두 번 톡톡(손가락 거의 안 움직임) = 점프 (사용자 2026-12-09) · 두 번 끝까지 밀기 = 대시(그대로)
      const now = e.timeStamp / 1000, J = DUEL.jump;
      if ((joy.moved || 0) < J.tapMove * UIK && now - (joy.t0 ?? now) < J.tapTime) {
        if (lastJoyTap != null && now - lastJoyTap <= J.tapTime && acceptsCombatInput()) { localActs.push({ k: 'jump' }); lastJoyTap = null; }
        else lastJoyTap = now;
      } else lastJoyTap = null;
      joy.id = null; joy.x = joy.y = 0; joyAtEdge = false;
    }
    if (rstick.id === e.pointerId) { rstick.id = null; rstick.x = rstick.y = 0; }
    if (tapP && tapP.id === e.pointerId) {   // 톡이면 그 바닥 지점으로 (다시 톡하면 바뀌어요)
      const tp = tapP; tapP = null;
      if (tap && !tp.moved && e.timeStamp / 1000 - tp.t < TAP_T && G.scene === 'play' && !G.paused && G.hero) { const f = FIELD.floor, q = DUEL.landmark?.climb ? skillSurface(toV(e)) : toGround(toV(e)); moveTo = { x: clamp(q.x, f.x0 + 12, f.x1 - 12), y: clamp(q.y, f.y0 + 22, f.y1), t0: G.t, stuck: 0 }; }   // 외계인 위를 톡해도 그냥 그 자리로 (GDD 0-19, 자동 공격 없음)
    }
    if (mArrow.id === e.pointerId) { mArrow.id = null; mArrow.dir = null; }
    if (aim && aim.id === e.pointerId) {
      const a = aim;
      aim = null;
      if (tap && acceptsCombatInput()) releaseSkillAim(a, aimPoint(a));
      else aimHeld = null;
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
    keys.clear(); shieldBtn.id = null; drag = null; aim = null; aimHeld = null; tapP = null; moveTo = null; joy.id = null; joy.x = joy.y = 0; rstick.id = null; rstick.x = rstick.y = 0; mArrow.id = null; mArrow.dir = null;
    held.melee.clear(); held.ranged.clear(); input.melee = input.ranged = input.mMelee = input.mRanged = false; input.mx = input.my = 0;
  }
  window.addEventListener('orientationchange', clearInput);
  cv.addEventListener('wheel', e => {
    if (G.scene === 'select') G.selScroll = clamp(G.selScroll + e.deltaY * .5, 0, selMaxScroll());
    else if (G.scene === 'map') G.mapScroll = clamp(G.mapScroll + (e.deltaX || e.deltaY) / U, 0, mapMaxScroll());
    else if (acceptsCamInput()) { camManual(); cam.zoom = clamp(cam.zoom * Math.exp(-e.deltaY * .0015), minCameraZoom(myFighter()), maxZoom); }   // 휠 줌 (자유 카메라)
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
  if (recording) FS.fullscreenButton = false;
  const canFullscreen = () => FS.fullscreenButton && (isFullscreen() ||
    !!(document.documentElement.requestFullscreen && document.fullscreenEnabled !== false ||
       document.documentElement.webkitRequestFullscreen && document.webkitFullscreenEnabled !== false));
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

  const GAME_KEYS = ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyJ', 'KeyK', 'KeyL', 'Semicolon', 'KeyE', 'Escape', 'Enter'];
  window.addEventListener('keydown', e => {
    if (OpeningVideo.keydown(e)) return;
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
      if (e.code === 'KeyY' && !e.repeat && acceptsCamInput()) toggleCamAuto();   // 자동 카메라 켜기·끄기
      if (e.code === 'KeyC' && acceptsCamInput()) { cam.center = true; camManual(); }   // 누르는 동안 내 장수 가운데
      if (e.code === 'Escape' && aim?.click) { aim = null; aimHeld = null; return; }   // 클릭 발사 원이 떠 있으면 Esc = 취소 (일시정지 안 해요)
      if (e.code === 'Escape' && !e.repeat) {
        if (G.surrenderOpen) action('surrender:no');
        else setPause(!G.paused);
      } else if (G.surrenderOpen && e.code === 'Enter' && !e.repeat) action('surrender:yes');
      if (acceptsPickInput() && !e.repeat) {   // 카드 3장: 1·2·3 고르기 · R 다시 뽑기 (싸움이 멈춘 동안 — 싸움 조작보다 먼저)
        const card = { Digit1: 0, Digit2: 1, Digit3: 2, Numpad1: 0, Numpad2: 1, Numpad3: 2 }[e.code];
        if (card != null) return chooseItemCard(card);
        if (e.code === 'KeyR') return rerollItemCards();   // 다시 뽑기 (PC 단축키 R)
      }
      if (!acceptsCombatInput() && e.code in moveKeys) keys.add(e.code);   // '3·2·1·Fight!'·일시정지·카드 창 동안 누른 이동 키를 기억해요 — 열리자마자 바로 움직여요 (사용자 2026-12-14 WASD 안 눌림 예방 ②)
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
      if (['select', 'mode', 'map', 'teamSetup', 'online', 'onlineJoin', 'onlineWait', 'onlineReady'].includes(G.scene)) return action('back');
    }
    const ok = e.code === 'Enter' || e.code === 'Space';
    // 한 번 누른 키가 다음 화면까지 이어서 눌리지 않게 화면마다 하나만 처리해요
    if (G.scene === 'play') {   // [제안] L = 1번 스킬 · ; = 2번 스킬 · Space = 무적 (ESC·P = 일시정지)
      // L·; = 범위 원만 띄우고 좌클릭해야 발사 (사용자 2026-12-16 "제안대로", 기획 전달 GDD 0-3): 같은 키를 다시 누르면 취소 · 다른 스킬 키면 그 스킬로 바꿔요 · 우클릭·Esc = 취소 (횟수 그대로)
      if (e.code === 'KeyL' || e.code === 'Semicolon') { const n = e.code === 'KeyL' ? 1 : 2;
        if (!KEY_CLICK) { if (!aim) aim = { n, key: e.code, drag: true }; }   // ?keyfire=1: 예전처럼 키를 떼면 발사 (시험용)
        else if (aim?.click && aim.key === e.code) { aim = null; aimHeld = null; }
        else if (!aim || aim.click) aim = { n, key: e.code, drag: true, click: true }; }
      if (e.code === 'Space') localActs.push({ k: 'jump' });
      if (e.code === 'KeyT' && window.__AW_PREVIEW__ && EVO_Q == null) {   // 미리보기에서만: T = 내 장수 진화 0→1→2→0 (겉모습·스킬은 바로, 능력치는 다음 라운드부터)
        const me = myFighter(); if (me) { const k = me.country.key, ev = ((me.evo || 0) + 1) % 3, w = store.get('evo', null), o = w && typeof w === 'object' && !Array.isArray(w) ? { ...w } : {}; o[k] = ev; store.set('evo', o); store.set('trans', (store.get('trans', []) || []).filter(x => x !== k)); me.evo = ev; me.trans = ev >= 2 ? 1 : 0; notice(ev === 2 ? '★★' : ev === 1 ? '★' : '—', 'team'); } }
      if (e.code === 'KeyJ') buf.melee = 0.1; if (e.code === 'KeyK') buf.ranged = 0.1;
    }
    else if (G.scene === 'title') {
      if (G.qualityOpen) { if (e.code === 'Escape') action('quality'); }
      else if (ok) action('start');
    }
    else if (G.scene === 'mode') {
      const dir = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 }[e.code];
      if (dir) { const L = onlineAllowed() ? ['human', 'ai', 'teamAi'] : ['ai', 'teamAi'], i = Math.max(0, L.indexOf(G.modeFocus || 'ai')); G.modeFocus = L[(i + dir + L.length) % L.length]; }
      if (ok) action('mode:' + (G.modeFocus || 'ai'));
    }
    else if (G.scene === 'onlineJoin') {
      const d = /^(?:Digit|Numpad)(\d)$/.exec(e.code)?.[1];
      if (d) action('pad:' + d);
      if (e.code === 'Backspace') action('pad:del');
      if (e.code === 'Enter' || e.code === 'NumpadEnter') action('pad:ok');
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
  window.addEventListener('keyup', e => {
    keys.delete(e.code);
    if (e.code === 'KeyC' && cam.center) { cam.center = false; camManual(); }
    if ((e.code === 'ShiftLeft' || e.code === 'ShiftRight') && aim?.shift) { aim = null; aimHeld = null; }   // Shift를 먼저 떼면 취소 (스킬 횟수 안 줄어요)
    if (aim?.key === e.code && !aim.click) {   // (L·; 는 클릭 발사라 키를 떼도 안 쏴요)
      const a = aim;
      aim = null;
      if (acceptsCombatInput()) releaseSkillAim(a, cursorTarget() || autoTarget());
      else aimHeld = null;
    }
  });
  function releaseFocusInput() { if (cam.center || cam.touch.size >= 2) camManual(); clearInput(); mouse.on = false; cam.center = false; cam.touch.clear(); }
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
    cmd.guard = keys.has('KeyE') || shieldBtn.id != null;   // E 키·폰 방패 버튼: 누르는 동안 막기 (사용자 2026-12-14 "E 추가, 둘 다"·"방패 버튼 추가")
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
    if (G.run?.mode === 'online') onlineSend({ t: 'pause', on: p });   // 온라인: 상대 화면도 멈춤 (GDD 5-1-5)
  }

  // ---------- 버튼 동작 ----------
  // (사용자 2026-12-14 오프닝 영상 코드 먼저)
  function confirmCountry(country) {
    if (G.scene !== 'select' || COUNTRIES[G.sel] !== country) return;
    lastCountry = country.key;
    store.set('lastCountry', lastCountry);
    if (G.setup?.mode === 'online' && G.online) {
      G.online.me.pick = lastCountry;
      onlineSend({ t: 'pick', c: lastCountry });
      G.scene = 'onlineReady';
      return;
    }
    G.scene = 'map';
    G.mapDeadline = gameNow() + 10000;
    focusMap(G.sel);
  }

  function action(id) {
    if (OpeningVideo.active) return;
    if (id === 'sound') { settings.sound = !settings.sound; AUDIO.enabled = settings.sound; if (settings.sound && G.run && G.scene === 'play') preloadMatchSounds(G.run.roster.map(e => e.country)); return saveSettings(); }   // 켜면 그때 효과음 받기 (게임 1과 같음)
    if (id === 'shake') { settings.shake = !settings.shake; return saveSettings(); }
    if (id === 'flash') { settings.flash = !settings.flash; return saveSettings(); }
    if (id === 'quality') { G.qualityOpen = !G.qualityOpen; return; }
    if (id.startsWith('quality:')) {
      const level = id.slice(8);
      if (recording || !qualityAllowed(level)) return;
      qualityChoice = settings.quality = level;
      saveSettings();
      fpsPass = fpsFrames = fpsMs = 0;
      applyQuality(initialQuality()).catch(err => console.warn('[3D] 화질 변경 실패', err));
      return;
    }
    if (id === 'lang') { G.langOpen = !G.langOpen; return; }
    if (id.startsWith('lang:')) { I18N.set(id.slice(5)); langPick = I18N.lang; store.set('langPick', langPick); G.langOpen = false; return; }   // 고른 언어가 모든 화면에 우선 (GDD 0-6)
    switch (G.scene) {
      case 'title':
        if (id === 'start') G.scene = 'mode';
        break;
      case 'mode':
        if (id === 'back') G.scene = 'title';
        if (id === 'mode:human' && onlineAllowed()) G.scene = 'online';
        if (id === 'mode:ai') { G.setup = { mode: 'ai', size: 1, style: 'sim' }; G.scene = 'select'; G.sel = Math.max(0, COUNTRIES.findIndex(c => c.key === lastCountry)); scrollToSel(); }
        if (id === 'mode:teamAi') { G.setup = { mode: 'teamAi', size: G.setup?.size > 1 ? G.setup.size : 2, style: G.setup?.style || 'sim' }; G.scene = 'teamSetup'; }
        break;
      case 'online':
        if (id === 'back') G.scene = 'mode';
        if (id === 'online:quick') onlineStart('quick');
        if (id === 'online:host') onlineStart('host');
        if (id === 'online:joinPad') { G.onlinePad = ''; G.scene = 'onlineJoin'; }
        break;
      case 'onlineJoin':
        if (id === 'back') G.scene = 'online';
        if (id.startsWith('pad:')) {
          const k = id.slice(4);
          if (k === 'del') G.onlinePad = G.onlinePad.slice(0, -1);
          else if (k === 'ok') { if (G.onlinePad.length === 4) onlineStart('join', G.onlinePad); }
          else if (G.onlinePad.length < 4) G.onlinePad += k;
        }
        break;
      case 'onlineWait': case 'onlineReady':
        if (id === 'online:cancel' || id === 'back') onlineClose('online');
        break;
      case 'teamSetup':   // 팀전 설정 (GDD 2-5 "경기 설정 화면에 고르는 칸"): 인원 2대2/3대3 · 동시/교대
        if (id === 'back') G.scene = 'mode';
        if (id.startsWith('team:size:')) G.setup.size = +id.slice(10);
        if (id.startsWith('team:style:')) G.setup.style = id.slice(11);
        if (id === 'team:next') { G.scene = 'select'; G.sel = Math.max(0, COUNTRIES.findIndex(c => c.key === lastCountry)); scrollToSel(); }
        break;
      case 'select':
        if (id === 'back') { if (G.setup?.mode === 'online') onlineClose('online'); else G.scene = G.setup?.mode === 'teamAi' ? 'teamSetup' : 'mode'; }
        if (id.startsWith('card:')) { const i = +id.slice(5); if (i === G.sel && G.touchUI) action('confirm'); else G.sel = i; }
        if (id === 'video:story' && !recording && STORY_ON) OpeningVideo.play(COUNTRIES[G.sel].key, { replay: true, onStart: clearInput, onDone() {} });
        if (id === 'confirm') {
          const country = COUNTRIES[G.sel];
          const onDone = () => confirmCountry(country);
          if (recording || !STORY_ON || !OpeningVideo.play(country.key, { onStart: clearInput, onDone })) onDone();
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
        if (id.startsWith('boost:') && acceptsPickInput()) chooseItemCard(+id.slice(6));
        if (id === 'reroll' && acceptsPickInput()) rerollItemCards();
        if (id === 'pause') setPause(!G.paused);
        if (id === 'camlock') toggleCamAuto();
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
    return G.fighters.filter(f => (team ? !sameSide(f, owner) : f.team !== owner.team) && !f.dead && !f.entering)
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

  const lowStructure = s => DUEL.jump.low.includes(s.kind);   // 점프로 넘는 낮은 장애물
  function structureOnLine(x, y, tx, ty, padding = 0, skipLow = false) {
    let first = null, best = Infinity;
    for (const s of G.structures) {
      if (s.dead || (skipLow && lowStructure(s))) continue;
      const t = circleContact(x, y, tx - x, ty - y, s, padding);
      if (t < best) { best = t; first = s; }
    }
    return first;
  }

  function moveFighter(h, dx, dy, slide = false) {
    if (!Number.isFinite(dx) || !Number.isFinite(dy)) return true;   // 잘못된 이동(NaN)이면 움직이지 않아요 — 스킬 돌진 목표가 자기 자리와 같을 때 위치가 NaN이 되던 것 (2026-12-12)
    let clear = true;
    // Walk along the tangent after contact, then check it against the other structures.
    for (let i = 0; i < (slide ? 2 : 1); i++) {
      const s = h.dash ? null : structureOnLine(h.x, h.y, h.x + dx, h.y + dy, h.r, h.jumpT > 0);   // 점프 중엔 낮은 장애물을 넘어요 · 돌진 스킬은 장애물을 그대로 지나가요 (사용자 2026-12-12 "돌진 스킬 쓰면 맵 뛰어넘어지게")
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
  const atkMul = () => (G.run.itemMods?.atk ?? 1) * (berserkOn(G.hero) ? 1 + ITEM_CARD.effects.berserk.rate : 1);
  const berserkOn = h => !!h && cardN(h, 'berserk') > 0 && h.hp > 0 && h.hp <= h.maxHp * ITEM_CARD.effects.berserk.hp;   // 광폭화 카드
  const atkSpd = () => (G.hero.boostT > 0 ? BAL.INVULN_ATK_SPEED : 1) / (G.run.itemMods?.cooldown ?? 1);   // 무적 중 공격 속도 2.5배
  function melee() {
    const h = G.hero;
    const { riderX: x = h.x, riderY: y = h.y } = h.skillBattery?.mount() ?? {};
    const near = (h.ctrl !== 'local' && hasCmdAim(h)) || (h.ctrl === 'local' && mArrow.id != null && mArrow.dir) ? null : aimAt(Math.PI, x, y);  // 치기는 바라보는 방향(가까운 적이 있으면 그쪽)으로 — 마우스여도 커서 쪽이 아니에요 (사용자 2026-12-13)
    if (h.ctrl === 'local' && mArrow.id != null && mArrow.dir) h.dir = { x: mArrow.dir.x, y: mArrow.dir.y };   // 폰 → 치기 화살표를 끌면 끈 방향 (GDD 0-18)
    if (near && Math.hypot(near.x - x, near.y - y) < meleeRange() + 40) { const d = Math.hypot(near.x - x, near.y - y) || 1; h.dir = { x: (near.x - x) / d, y: (near.y - y) / d }; }
    { const c = targetsOf(h).filter(a => a.type === 'hero' && !a.dead && lvl(a) === lvl(h)).map(a => [a, Math.hypot(a.x - x, a.y - y)]).sort((p, q) => p[1] - q[1])[0];   // 같은 층 80 안 상대는 마우스여도 자동으로 바라봐요 (GDD 3-3 B)
      if (c && c[1] < 80 && c[1] > 0) h.dir = { x: (c[0].x - x) / c[1], y: (c[0].y - y) / c[1] }; }
    h.meleeCd = BAL.MELEE_CD / atkSpd(); h.atkT = 0;
    // 휘두르기 3단계: 예비동작 0.07 → 스윙 0.09 → 마무리 0.12 (피해는 스윙이 시작될 때)
    // 장수별 3타 동작 (게임 1 ATTACK): 게임 2 3타 규칙을 따라요 — 이번 휘두르기가 몇 번째 타인지 = h.combo(맞을 때 셈) 다음 칸, 시간 제한 없음
    const step = (h.combo || 0) % 3;
    h.swing = { t: 0, ang: Math.atan2(h.dir.y, h.dir.x), hit: false, step, move: ATTACK[h.country.key]?.[0][step] };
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
  // 장수별 3타·원거리 (EDDIE-4·48 디자인 src/assets/attack/combos.json) — [1·2·3타 동작, 원거리 종류, 자세 그림 발 높이(칸 비율)]
  // 피해·사거리·간격은 그대로. 몇 번째 타인지는 게임 2 규칙(h.combo, 휘두를 때마다 셈)을 따라요
  const ATTACK = {
    luxembourg: [["down", "up", "spin"], 'wave', 0.906],
    ireland: [["side", "back", "leap"], 'throw', 0.926],
    switzerland: [["thrust", "hook", "smash"], 'beam', 0.912],
    usa: [["bayonet", "thrust", "pointblank"], 'bullet', 0.904],
    netherlands: [["thrust", "double", "lunge"], 'orb3', 0.875],
    denmark: [["bash", "side", "smash"], 'throw', 0.908],
    austria: [["side", "up", "cross"], 'wave', 0.92],
    australia: [["side", "spin", "cross"], 'throw', 0.928],
    germany: [["sweep", "spin", "leap"], 'quake', 0.885],
    sweden: [["thrust", "down", "lunge"], 'fan', 0.898],
    canada: [["smash", "back", "spin"], 'throw', 0.914],
    finland: [["thrust", "butt", "pointblank"], 'bullet', 0.922],
    france: [["up", "down", "lunge"], 'wave', 0.938],
    italy: [["bash", "thrust", "rapid"], 'orb', 0.904],
    spain: [["side", "back", "cross"], 'fan', 0.924],
    czechia: [["sweep", "bash", "smash"], 'quake', 0.889],
    israel: [["down", "side", "lunge"], 'sling', 0.893],
    lithuania: [["thrust", "spin", "lunge"], 'throw', 0.85],
    newzealand: [["sweep", "thrust", "double"], 'throw', 0.879],
    japan: [["draw", "up", "cross"], 'wave', 0.938],
    portugal: [["rapid", "side", "lunge"], 'beam', 0.936],
    poland: [["thrust", "sweep", "lunge"], 'throw', 0.877],
    hungary: [["side", "back", "spin"], 'disc', 0.902],
    slovakia: [["smash", "side", "leap"], 'throw', 0.934],
    greece: [["bash", "thrust", "lunge"], 'throw', 0.879],
    turkiye: [["up", "spin", "cross"], 'disc', 0.859],
    chile: [["down", "spin", "lunge"], 'orb', 0.92],
    mexico: [["side", "up", "leap"], 'fan', 0.916],
    colombia: [["thrust", "side", "spin"], 'disc', 0.916],
    korea: [["down", "side", "lunge"], 'arrow', 0.877],   // EDDIE-73 디자인 e155569: 내려베기 → 가로베기 → 돌진 찌르기 / 원거리는 활 그대로
  };
  // 방향 시트 (EDDIE-73): <나라>-down(정면) · -up(뒷모습) — 발 높이(칸 비율, 그림에서 잰 값). 없는 나라는 옆 시트로
  // 표 값은 예비예요: 그림이 불러와지면 attackFeet()가 그림에서 직접 재요 (2026-12-05 팀장 "그림에서 자동으로"). 표는 tools/attack-feet.py로 뽑은 값
  const ATTACK_DIR_FB = { 'australia-down': 0.918, 'australia-up': 0.887, 'austria-down': 0.953, 'austria-up': 0.93, 'canada-down': 0.914, 'denmark-down': 0.934, 'denmark-up': 0.871, 'finland-down': 0.949, 'finland-up': 0.953, 'france-down': 0.908, 'france-up': 0.938, 'germany-down': 0.938, 'germany-up': 0.91, 'ireland-down': 0.881, 'ireland-up': 0.91, 'korea-down': 0.877, 'korea-up': 0.953, 'luxembourg-down': 0.918, 'luxembourg-up': 0.922, 'netherlands-down': 0.953, 'netherlands-up': 0.949, 'sweden-down': 0.922, 'sweden-up': 0.953, 'switzerland-down': 0.912, 'switzerland-up': 0.945, 'usa-down': 0.875, 'usa-up': 0.945 };
  const attackFeetCache = {};
  function attackFeet(sheet) {   // 6칸 시트에서 칸마다 가장 아래 불투명 줄(알파 > 40이 3px 이상) / 칸 높이 → 6칸 중앙값
    if (sheet in attackFeetCache) return attackFeetCache[sheet];
    const im = UI.img['attack/' + sheet]; if (!im?.naturalWidth) return null;
    let v = null;
    try {
      const H = 256, W = Math.round(im.naturalWidth * H / im.naturalHeight), cv2 = document.createElement('canvas'); cv2.width = W; cv2.height = H;
      const c2 = cv2.getContext('2d', { willReadFrequently: true });
      const sw = im.naturalWidth / 6;
      for (let i = 0; i < 6; i++) c2.drawImage(im, i * sw, 0, sw, im.naturalHeight, i * W / 6, 0, W / 6, H);
      const d = c2.getImageData(0, 0, W, H).data, cw = Math.floor(W / 6), vals = [];
      for (let i = 0; i < 6; i++) {
        for (let y = H - 1; y >= 0; y--) { let n = 0; for (let x = i * cw; x < (i + 1) * cw && n < 3; x++) if (d[(y * W + x) * 4 + 3] > 40) n++; if (n >= 3) { vals.push((y + 1) / H); break; } }
      }
      vals.sort((a, b) => a - b); if (vals.length) v = vals[vals.length >> 1];
    } catch { v = null; }   // 그림을 못 읽으면(다른 출처) 표 값으로
    return (attackFeetCache[sheet] = v);
  }
  // 대각선 공격 자세 (EDDIE-73 시범, 디자인 8c54b2f · 한국 d6 1144283): -d2 = 오른쪽 아래, -d6 = 오른쪽 위 (왼쪽은 뒤집기). 들어온 나라만 — 디자인이 그리는 대로 여기에 더해요
  const ATTACK_DIAG = Object.fromEntries(('korea usa luxembourg ireland netherlands switzerland '   // 대각선 공격(d2 오른쪽 아래 앞모습·d6 오른쪽 위 뒷모습) 30/30 — 디자인 17286e97
    + 'australia austria canada chile colombia czechia denmark finland france germany greece hungary israel italy japan lithuania mexico newzealand poland portugal slovakia spain sweden turkiye').split(' ').map(k => [k, ['d2', 'd6']]));
  const attackSheet = (key, ang) => {   // 아래·위 ±22.5° 안 = 정면·뒷모습, 대각선 그림이 있으면 그 사이 45° = 대각선, 나머지 = 옆
    const s = Math.sin(ang), diag = ATTACK_DIAG[key], has = n => UI.img['attack/' + n]?.naturalWidth;
    const n = s > .92 || (s > .7 && !diag) ? key + '-down' : s < -.92 || (s < -.7 && !diag) ? key + '-up' : s > .38 && diag?.includes('d2') ? key + '-d2' : s < -.38 && diag?.includes('d6') ? key + '-d6' : null;
    if (n && has(n)) return n;
    if (n && n.endsWith('-d2') && has(key + '-down') && s > .7) return key + '-down';   // 대각선 그림이 아직 안 불러와졌으면 예전 경계(0.7)대로
    if (n && n.endsWith('-d6') && has(key + '-up') && s < -.7) return key + '-up';
    return key;
  };
  // 동작별 효과: [효과 그림, 위아래 뒤집기, 크기 배율, 특수] — 나라 페이지 country_build.py HD 표를 게임 효과 그림으로 옮김
  // '살아있는 스킬' 아티팩트 궤적 그림으로 (디자인 근거리3타-아티팩트-대조.md, 사용자 2026-12-11): side·back·draw = melee/sword-2 · double = melee/spear-3 ·
  //   lunge = melee/spear-2 · sweep·hook = melee/axe-2 · smash = melee/axe-1 · 나머지(down·up·cross·thrust·rapid·leap·bash)와 spin은 그대로
  const HIT_FX = {
    down: ['slash'], up: ['slash', 1], side: ['melee/sword-2'], back: ['melee/sword-2', 1], bayonet: ['slash'], butt: ['slash', 1],
    hook: ['melee/axe-2', 1], draw: ['melee/sword-2', 0, 1.6], cross: ['slash', 0, 1, 'cross'], thrust: ['thrust'], double: ['melee/spear-3'],
    rapid: ['thrust', 0, 1, 3], lunge: ['melee/spear-2', 0, 1.3], spin: ['spin'], sweep: ['melee/axe-2', 0, 1.2], smash: ['melee/axe-1'], leap: ['smash', 0, 1.2],
    bash: ['smash', 0, .9], pointblank: ['gun'],
  };
  // 3타 마무리 빛 (아티팩트): 마무리 타에 무기별 melee/<sword·axe·spear>-finish를 궤적 위에 1.3배·가산으로 겹쳐요
  const FINISH_GLOW = { slash: 'sword', 'melee/sword-2': 'sword', spin: 'sword', thrust: 'spear', 'melee/spear-2': 'spear', 'melee/spear-3': 'spear', smash: 'axe', 'melee/axe-1': 'axe', 'melee/axe-2': 'axe' };
  const MELEE_FX_ART = ['sword-2', 'spear-2', 'spear-3', 'axe-1', 'axe-2', 'sword-finish', 'spear-finish', 'axe-finish'].map(n => 'fx/melee/' + n);
  const HIT_STEP = { lunge: 36, leap: 28 };
  // 원거리 원소 그림: 두껍게 다시 그린 shot2-<원소>가 있으면 그걸로 (EDDIE-56 다듬기 ②, 칸 구성 같음)
  const HURT_SHIELD_T = .15;   // h.hitT 길이 (피격 표시 칸 고르기)
  const shotArt = el => UI.img['fx/shot2-' + el]?.naturalWidth ? 'fx/shot2-' + el : 'fx/shot-' + el;
  const dirSet = name => [0, 1, 2, 3, 5, 6, 7, 8].map(i => name + '-d' + i);   // 16방향 그림 8칸 (d4 = 기존 그림)
  // 원소 탄 그림 (EDDIE-77 ②): 그 방향 칸(-d0…d8)을 받아 두었으면 돌리지 않고 그 칸 · 왼쪽은 좌우 뒤집기, 없으면 기존 그림을 방향대로 돌려요
  const elemCell = (img, frame, x, y, a, size, alpha) => { const d = dirArt(img, a); return d.name !== img ? FX.cell(d.name, 6, frame, x, y, 0, size, alpha, d.flip) : FX.cell(img, 6, frame, x, y, a, size, alpha); };
  // 3타 마무리 (EDDIE-56 ②): melee-<무기>-finish2, 칸 아래 가운데 = 바닥, 0.06초/칸 한 번, 가산·원소 색
  const FINISH_TURN = Math.PI / 2;   // 바닥에 눕힌 마무리 그림: 그림 위쪽이 공격 방향을 보게 하는 회전 (EDDIE-74)
  const FINISH_ART = { slash: 'sword', bigslash: 'sword', spin: 'sword', smash: 'axe', thrust: 'spear', rapid: 'spear' };   // 3타에 앞으로 나가는 거리(그림만, 판정 자리는 그대로)
  const attackArt = key => { const im = UI.img['attack/' + key]; return ATTACK[key] && im?.naturalWidth ? im : null; };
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
    const move = sw.move, hf = move && HIT_FX[move];
    if (hf && attackArt(h.country.key)) {   // 장수별 3타 효과 (게임 1 EDDIE-4): 3D 판으로 장수·무기 뒤에 그려 무기 색이 보이게 · 3타째 큰 초승달(finish2)은 게임 1에서 뺐어요 (f95abc20)
      const sizes = [70, 88, 112], n = hf[3] > 1 ? hf[3] : 1;
      if (hf[0] === 'gun') { const tp = weaponTip(ang0, 12, h); basicFx('bayonet', tp.x, tp.y, .06, { h0: h.y - tp.y, a: ang0 }, h); }
      else for (let i = 0; i < n; i++) G.fx.push({ kind: 'melee3', owner: h, img: hf[0], flipY: !!hf[1], x: x + Math.cos(ang0) * (hf[0] === 'spin' ? 0 : 28) + i * 5, y: y + Math.sin(ang0) * 14 + (i - (n - 1) / 2) * 4,
        a: ang0, size: sizes[sw.step] * (hf[2] || 1), t: -i * .36 / n, life: hf[0] === 'spin' ? .3 : .24, hy: y });
      if (hf[3] === 'cross') G.fx.push({ kind: 'melee3', owner: h, img: 'slash', flipY: true, x: x + Math.cos(ang0) * 28, y: y + Math.sin(ang0) * 14, a: ang0, size: sizes[sw.step], t: -.1, life: .24, hy: y });
      const per = cardN(h, 'combo') ? 2 : 3, willFinish = (h.combo || 0) % per + 1 === per, glow = FINISH_GLOW[hf[0]];
      if (willFinish && glow) G.fx.push({ kind: 'melee3', owner: h, img: 'melee/' + glow + '-finish', x: x + Math.cos(ang0) * 28, y: y + Math.sin(ang0) * 14,
        a: ang0, size: sizes[2] * (hf[2] || 1) * 1.3, t: 0, life: .26, hy: y + .1 });   // 마무리 빛 (아티팩트)
    }
    else if (P.gun) { const tp = weaponTip(ang0, 12, h); basicFx('bayonet', tp.x, tp.y, .06, { h0: h.y - tp.y, a: ang0 }, h); }   // 총검 끝 흰 짧은 섬광
    else G.fx.push({ kind: 'melee', owner: h, m: mk, x: x + Math.cos(ang0) * 6, y: y - 26 + Math.sin(ang0) * 4, h0: 26 - Math.sin(ang0) * 4, a: ang0, t: mk === 'spin' || mk === 'rapid' ? 0 : life * 2 / 6, life });
    const hits = [];
    for (const a of targetsOf(G.hero)) {
      const dx = a.x - x, dy = a.y - y, d = Math.hypot(dx, dy);
      if (a.dead || d > meleeRange() + a.r ||
          (a.type === 'hero' && (structureOnLine(x, y, a.x, a.y) || lvl(a) > lvl(h) || (!h.high && landmarkOnLine(x, y, a.x, a.y))))) continue;   // 낮은 층에서는 높은 층을 못 쳐요   // 아래에서는 단 위·단 너머를 못 쳐요
      let da = Math.abs(Math.atan2(dy, dx) - ang0); if (da > Math.PI) da = Math.PI * 2 - da;
      if (d < a.r + 10 || da <= TEMP.MELEE_ARC / 2) hits.push({ a, d, nx: dx / (d || 1), ny: dy / (d || 1) });
    }
    // 근거리 3타 (사용자 2026-12-08): 휘두를 때마다 셈 — 허공을 쳐도, 사이에 원거리 공격을 해도 이어져요. 시간 제한 없음
    //   3번째 휘두르기 = 마무리 타(맞으면 기절 + 파편 1.2배 + 금속 꼬리) → 다시 1타부터. 라운드가 바뀌면 새로 (newFighter)
    h.revealT = CLOAK_REVEAL;   // 투명 중 치면 잠깐 보여요
    const per = cardN(h, 'combo') ? 2 : 3;   // 빠른 연타 카드: 2타째가 마무리
    if (G.combatT - (h.swingAt ?? -9) > MELEE_FEEL.window) h.combo = 0;   // 0.5초 안에 다음 치기면 이어져요 (사용자 2026-12-12 "치기에 손맛", GDD 3-3 [제안])
    h.swingAt = G.combatT;
    h.combo = (h.combo || 0) % per + 1;
    const finisher = h.combo === per;
    if (!hits.length) return;   // 헛스윙: 히트스톱 없음 (그래도 횟수는 셌어요)
    hits.sort((p, q) => p.d - q.d);
    if (finisher && attackArt(h.country.key)) for (const o of hits) if (o.a.type === 'hero')   // 맞은 자리 원소 표시 (아티팩트): 0.12초 뒤 발밑에 그 장수 원소 문양, 0.9초에 옅어져요
      G.fx.push({ kind: 'meleeMark', owner: h, x: o.a.x, y: o.a.y, el: skillElement(h.country.key + '-1'), t: -.12, life: .9 });
    hits.forEach((o, i) => {
      const main = i === 0;   // 대표 표적 하나만 강한 코어, 나머지는 반쯤
      const ga = o.a;
      if (ga.type === 'hero' && ga.guarding && !(ga.guardBreak > 0) && ga.dir && -(ga.dir.x * o.nx + ga.dir.y * o.ny) >= 0) {   // 막기: 앞쪽(바라보는 쪽 반원)에서 온 기본공격만
        ga.kb = { x: o.nx * GUARD.push / MELEE_FEEL.kbTime, y: o.ny * GUARD.push / MELEE_FEEL.kbTime, t: MELEE_FEEL.kbTime };
        ga.blockFx = GUARD.fx; ga.blockAt = G.combatT; ga.blockN = (ga.blockN || 0) + 1;
        h.hitStun = Math.max(h.hitStun || 0, GUARD.attackerStun);   // 친 쪽 0.2초 굳음 (반격 기회)
        if (ga.blockN >= GUARD.breakAt) { ga.blockN = 0; ga.guardBreak = GUARD.breakT; ga.guarding = false; }   // 3번 막으면 막기 깨짐 0.5초
        AUDIO.play('tink');
        return;
      }
      damage(o.a, dmg, o.nx, o.ny, true, { owner: h, main, finisher, comboStun: finisher, melee: true });   // 3타째 = 기절 (GDD 3절)
      if (o.a.type === 'hero' && !o.a.react?.lock && !o.a.dead && !fighterProtected(o.a)) {   // 손맛: 넉백(1·2타 30 · 3타 90) + 맞은 쪽 경직 0.25초
        const kd = finisher ? MELEE_FEEL.knock3 : MELEE_FEEL.knock;
        o.a.kb = { x: o.nx * kd / MELEE_FEEL.kbTime, y: o.ny * kd / MELEE_FEEL.kbTime, t: MELEE_FEEL.kbTime };
        o.a.hitStun = Math.max(o.a.hitStun || 0, MELEE_FEEL.stagger);
        setHitPose(o.a, finisher ? 'down' : 'recoil', o.nx, h.combo === 2);   // 맞는 동작: 1·2타 젖힘(2타는 크게) · 3타 넘어짐 · 공중이면 떠오름
        G.fx.push({ kind: 'dust', x: o.a.x, y: o.a.y, lift: o.a.platLift || 0, t: 0, life: .3 });   // 맞을 때 발밑 먼지 (디자인 fx/dust, A-3)
        if (finisher) G.fx.push({ kind: 'hit3', x: o.a.x, y: o.a.y, lift: o.a.platLift || 0, t: 0, life: .36 });   // 3타 큰 불꽃 (디자인 fx/hit3, A-3)
      }
    });
    const t0 = hits[0];
    // 히트스톱: 한 번만, 무기별 차등 · 보스 결정타는 길게 + 잠깐 느리게
    G.hitstop = finisher ? Math.max(P.stop * 1.8, MELEE_FEEL.stop3) : Math.max(P.stop, MELEE_FEEL.stop);   // 멈칫: 1·2타 0.06초 · 3타 0.12초 (GDD 3-3 [제안])
    if (finisher) AUDIO.play('impSmash');   // 3타: 더 센 타격음
    if (P.gun && shakeEnabled()) G.shake = Math.max(G.shake, 1.5);
    if (finisher && move && shakeEnabled()) G.shake = Math.max(G.shake, 3);   // 마무리 흔들림 (게임 1)
    // 카메라 킥 (리뷰 9): 큰 베기·보스급만, 공격축으로 2px 밀었다 돌아와요 (흔들림 끄기 존중은 그릴 때)
    if (P.kick || (finisher && move)) G.kick = { x: t0.nx, y: t0.ny, t: 0, amount: finisher && move ? 3 : undefined };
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
    shot.owner = h; shot.basic = true;   // 기본 쏘기: 층 상관없이 위↔아래 다 맞아요 (맵-기준 3절, 사용자 2026-12-13 "원거리 쏘기 아래에서 위도 맞게")
    if (h.high) { shot.high = true; shot.lvl = lvl(h); shot.life *= DUEL.highRange[shot.lvl] || 1; }   // 1층 +20% · 2층 +40% (기획 GDD 3-2)
    if (split) shot.dmg *= card.damage;
    for (let side = -split; side <= split; side++) {
      const a = angle + side * card.angle;
      const s = side ? { ...shot, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed } : shot;
      if (side && shot.hits) s.hits = new Set();
      if (pierce) { s.pierce = pierce; s.pierced = new Set(); }
      G.shots.push(s);
    }
  }

  // 장수별 원거리 종류 → 탄 종류 (EDDIE-4): 검기·던지기·총·투석은 지금 그대로, 충격파·빛 찌르기·구슬·회전 칼바람은 새로
  function rangedKind(h = G.hero) {
    const style = ATTACK[h.country.key]?.[1], base = h.country.ranged;
    return style === 'quake' ? 'quake' : style === 'beam' ? 'lbeam' : style === 'orb' || style === 'orb3' ? 'orb' : style === 'disc' ? 'disc' : style === 'fan' ? 'wave' : base;
  }
  // 원거리 원소 8종 (basic-attack-spec 1): 칸 1·2 쏘는 순간(무기 끝 35px) · 5 맞는 순간(55px 0.15초) · 6 사라짐(0.25초). 3·4(날아가는 동안)는 탄 그릴 때
  function elemShotFx(x, y, a, h0, when, h = G.hero) {
    const el = SKILL_AURAS[h.country.key]?.[0]; if (!el || !UI.img[shotArt(el)]?.naturalWidth) return;
    G.fx.push({ kind: 'elemShot', img: shotArt(el), when, x, y, h0, a, t: 0, life: when === 'muzzle' ? .1 : .4 });
  }
  function ranged() {
    const h = G.hero, st = h.st;
    const sOn = localStick(h);   // 폰 손잡이: 민 방향 그대로
    const { riderX: x = h.x, riderY: y = h.y } = h.skillBattery?.mount() ?? {};
    const tgt = hasCmdAim(h) || sOn ? null : aimAt(Math.PI * 75 / 180, x, y);
    let dx = h.dir.x, dy = h.dir.y;
    if (sOn) { const l = Math.hypot(rstick.x, rstick.y); dx = rstick.x / l; dy = rstick.y / l; if (Math.abs(dx) > .2) h.dir = { x: dx, y: dy }; }
    if (!sOn && hasCmdAim(h)) { const ay = h.ctrl === 'local' && mouse.y !== mouse.gy ? h.cmd.aimY - 24 : h.cmd.aimY, ex = h.cmd.aimX - x, ey = ay - (h.ctrl === 'local' ? y - 24 : y), d = Math.hypot(ex, ey); if (d > 6) { dx = ex / d; dy = ey / d; h.dir = { x: dx, y: dy }; } }   // 쏘기는 커서 쪽으로 (쏠 때만 그쪽으로 몸을 돌려요)
    if (tgt) { const d = Math.hypot(tgt.x - x, tgt.y - y) || 1; dx = (tgt.x - x) / d; dy = (tgt.y - y) / d; if (Math.abs(dx) > .2) h.dir = { x: dx, y: dy }; }
    h.revealT = CLOAK_REVEAL;   // 투명 중 쏘면 잠깐 보여요
    h.rangedCd = BAL.RANGED_CD / atkSpd(); h.atkT = 0.18; h.rangedT = 0.35; h.aimShot = Math.atan2(dy, dx); h.shotT = G.combatT;
    const rk = rangedKind(h), style = ATTACK[h.country.key]?.[1];
    const quake = rk === 'quake', sp = quake ? TEMP.SHOT_SPEED * .75 : TEMP.SHOT_SPEED;
    if (rk === 'arrow') { const T = clamp(BAL.RANGED_CD / atkSpd() * .5, .05, .10); h.bowM = { t: 0, T, ang: Math.atan2(dy, dx), dx, dy, boost: h.boostT > 0, dmg: st.ranged * atkMul() }; return; }   // 한국 활 (style-guide "한국 활 당기기"): 당기기 0.10초(연사면 간격 × 0.5, 최소 0.05) → 놓기
    if (THROW_ANIM[rk]) { h.throwM = { t: 0, ang: Math.atan2(dy, dx), dx, dy, kind: rk, k: h.boostT > 0 ? BAL.INVULN_ATK_SPEED : 1, boost: h.boostT > 0, dmg: st.ranged * atkMul(), hist: [], arc: [] }; h.handEmpty = false; return; }   // 창·도끼 (사용자 "창, 도끼만 바꿔"): 젖히기 → 놓기, 탄은 놓는 순간
    const tip = weaponTip(Math.atan2(dy, dx), 0, h);   // 무기 끝 (style-guide "원거리 공격 동작"): 판정 자리는 그대로, 그림만 무기 끝에서 출발
    // 장수별 원거리 (게임 1 EDDIE-4·48): 부채꼴 3갈래(한 상대는 한 갈래만) · 구슬 3연발(피해 1/3씩) · 그 밖 한 발 — 1명 기준 피해 그대로
    const shot = (a, dmg, extra) => addBasicShot(fromTip({ boost: h.boostT > 0, kind: rk, x: h.x + Math.cos(a) * (quake ? 24 : 16), y: h.y + Math.sin(a) * (quake ? 24 : 16), vx: Math.cos(a) * sp * (rk === 'lbeam' ? 1.6 : 1), vy: Math.sin(a) * sp * (rk === 'lbeam' ? 1.6 : 1), dmg, life: quake ? QUAKE.life : rk === 'lbeam' ? 1 : 1.6, age: 0, hits: rk === 'boomerang' || quake ? new Set() : null, ...extra }, tip, quake, h), h);
    const a0 = Math.atan2(dy, dx), dmg0 = st.ranged * atkMul();
    if (style === 'fan') { const group = new Set(); for (const k of [-1, 0, 1]) shot(a0 + k * Math.PI / 12, k ? dmg0 * .5 : dmg0, { group }); }   // 가운데 ×1.0 · 양옆 ×0.5 (기획 GDD 0-20 2) 5 🔧, 사용자 확인 대기)
    else if (style === 'orb3') for (let i = 0; i < 3; i++) { if (i) after(i * .07, () => shot(a0, dmg0 / 3)); else shot(a0, dmg0 / 3); }
    else shot(a0, dmg0);   // 게임 2: 부메랑 돌아오는 길 피해는 그대로 (게임 1 ×0.5는 안 가져옴)
    elemShotFx(tip.x, tip.y, a0, h.y - tip.y, 'muzzle', h);
    if (quake) {   // 체코 (사용자 확정): 도리깨를 내리쳐 땅을 따라 은빛 충격파 — 칼은 손에, 내려찍기 궤적·바닥음
      G.fx.push({ kind: 'melee', owner: h, m: 'smash', x: h.x + dx * 6, y: h.y - 26 + dy * 4, h0: 26 - dy * 4, a: Math.atan2(dy, dx), t: 0, life: FX.meleeTime('smash') });
      AUDIO.play('impSmash'); if (shakeEnabled()) G.shake = Math.max(G.shake, 1.5);
    }
    if (rk === 'water') G.fx.push({ kind: 'splash', x: h.x + dx * 18, y: h.y - 24 + dy * 8, t: 0, life: 0.2 });
    if (rk === 'wave' || rk === 'disc') { AUDIO.play('swing'); G.fx.push({ kind: 'melee', owner: h, m: h.country.melee === 'bigslash' ? 'bigslash' : 'slash', x: h.x + dx * 6, y: h.y - 26 + dy * 4, h0: 26 - dy * 4, a: Math.atan2(dy, dx), t: 0, life: FX.meleeTime('slash') * .8 }); }   // 검기: 칼을 휘두르는 궤적 + 검기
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
  const dashRadius = k => RANGE[k === 'dashInv' || k === 'turtle' || k === 'blink' ? k : 'dash'];
  // 포물선은 실제 발사점부터 목표까지 거리로 비행 시간 계산 (사용자 2026-12-14 모두 제안대로)
  const LOB_SPEED = 300;
  const shotRadius = shot => RANGE.projectile * (shot.big || 1);
  function onSkillFloor(a) {
    const f = FIELD.floor, { x, y } = a;
    return x >= f.x0 && x <= f.x1 && y >= f.y0 && y <= f.y1 && skillLevelOk(a);
  }
  function skillLevelOk(a, source = activeSkill) {
    if (!source || !DUEL.landmark?.climb || a.type !== 'hero') return true;
    return lvl(a) === ((source === activeSkill ? landingLevel : undefined) ?? source.impactLevel ?? lvl(source.hero || G.hero));
  }
  // 바닥을 휩쓰는 스킬(장판·충격파·균열·물결 고리)은 점프 중이면 안 맞아요 — 치기·쏘기는 맞음 (사용자 2026-12-09, GDD 3-1)
  const GROUND_SKILLS = new Set(['usa-2', 'canada-1', 'israel-1', 'japan-2', 'slovakia-2', 'germany-1', 'spain-2', 'slovakia-1', 'czechia-1']);
  const groundSkill = (source, o = {}) => !!source && (o.ground || source.type === 'zone' || GROUND_SKILLS.has(source.id));
  const jumpDodge = (a, ground) => ground && a.jumpT > 0;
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
    if (cardN(h, 'cloak')) { h.cloakT = BAL.SKILL_TIME; h.revealT = 0; }   // 투명 망토 카드: 무적 2초 동안 투명
    if (shakeEnabled()) G.shake = Math.max(G.shake, 2);
    AUDIO.play('revive');
    const { lang, invShout } = G.country;
    shoutVoice(G.country, 'inv');
    G.msgs = G.msgs.filter(m => !m.shout || m.owner !== h);
    G.msgs.push({ text: invShout, t: 1.2, life0: 1.2, shout: true, owner: h, rtl: lang === 'he' });
  }
  // n = 1: 나라별 고유 스킬 (우클릭 2번 / L / 스킬 버튼) · n = 2: 두 번째 스킬 (좌클릭 2번 / ; ) — 기획팀 설계 중이라 자리만
  // 횟수: 1번·2번 합쳐 한 판에 5번 (라운드마다 안 채워져요)
  // ---- 스킬 엔진: 뼈대 5유형 함수 + 나라별 특징 sk.mod (skills-unique.md 60개, 기준 피해 80 × F) ----
  // o = { sk, n(1·2번), dmg(= 80×F), ang, dx, dy, mod }
  // 원 안 외계인 맞히기 → 맞힌 수 (o.test로 거르고, o.each로 맞은 외계인마다 넉백 등)
  const reachMul = id => DUEL.shortReach.ids.includes(id) ? DUEL.shortReach.mul : 1;   // 짧은 스킬 7개 넓힘
  function legacyCircleRadius(id, radius, minimum = DUEL.shortReach.reach - 4) {
    const r = radius * reachMul(id);
    return reachMul(id) !== 1 && r >= 150 ? Math.max(r, minimum) : r;
  }
  function hitCircle(x, y, r, dmg, o = {}) {
    const source = activeSkill;
    if (!source?.rangeScale || o.projectile) r = legacyCircleRadius(source?.id, r);
    if (source?.type === 'area') extendAreaBody(source);
    const blast = source && (source.type === 'area' || source.type === 'zone');
    const motion = SKILL_MOTION[source?.id];
    const moving = source?.id === 'spain-2' || source?.id === 'poland-2' || source?.id === 'usa-2';
    const contacts = motion === 'charge' || (motion === 'wave' && !o.motionQuiet) ? [] : null;
    if (motion && !moving && !contacts && !o.motionQuiet) motionImpact(source, x, y, r, { angle: o.motionAngle });
    if (blast && !o.periodic && !o.skip) skillBlast(source, x, y, r);
    let n = 0;
    const ground = !o.basicCannon && groundSkill(source, o);
    for (const a of targetsOf(G.hero)) {
      if (a.dead || fighterProtected(a) || a.entering || !onSkillFloor(a) || (o.skip && o.skip.has(a)) || jumpDodge(a, ground)) continue;
      const ex = a.x - x, ey = a.y - y, d = Math.hypot(ex, ey) || 1;
      if (d < r + a.r * .5 && (!o.test || o.test(a, ex, ey, d))) {
        if (dmg > 0) contacts?.push({ x: a.x, y: a.y });
        n++; if (o.skip) o.skip.add(a);
        if (dmg > 0 && source?.id === 'usa-2') motionImpact(source, a.x, a.y, 30, { contact: true });
        if (dmg > 0 && motion === 'wave' && (moving || !contacts)) {
          motionImpact(source, a.x, a.y, 22, { contact: true });
        }
        if (dmg > 0) damage(a, dmg, o.dx != null ? o.dx : ex / d, o.dy != null ? o.dy : ey / d, o.heavy !== false, { finisher: true, main: o.main, skill: !o.basicCannon, basicCannon: o.basicCannon, knock: o.knock, turtle: o.turtle, afterPart: o.afterPart, afterX: x, afterY: y, afterZone: o.afterZone, reactZone: o.reactZone, reactFinal: o.reactFinal, periodic: o.periodic });
        if (o.each) o.each(a, ex / d, ey / d, d);
        if (dmg <= 0 || !source) continue;
        if (blast && !o.periodic) {
          if (o.skip && n === 1 && !o.noBlast) skillBlast(source, x, y, r);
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
    w *= reachMul(activeSkill?.id);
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
      if (a.dead || fighterProtected(a) || a.entering || !onSkillFloor(a) || skip?.has(a) || distSeg(a.x, a.y, x0, y0, x1, y1) >= w + a.r * .5 || jumpDodge(a, groundSkill(source))) continue;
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
  let landingLevel;
  function withSkill(source, fn) {
    const previous = activeSkill;
    activeSkill = source;
    try { return withFighter(source?.hero, fn); } finally { activeSkill = previous; }
  }
  const after = (t, fn, owner) => G.timers.push({ t, fn, owner, source: activeSkill, fighter: G.hero });
  const quietAfter = (t, fn, why) => { G.timers[after(t, fn) - 1].quiet = why; };   // 그림 없이 피해만 넣는 예약에 이름표 (why = 'hit3' 타격 3초 나눔 틱 · 'sure' 무조건 맞기 끝 피해) — GDD 0-33 정리가 가려 써요 (예약 자체는 after와 똑같아요)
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
    if (kind === 'stun' && slot.source !== activeSkill && (slot.left > 0 || (a.react && a.reactSrc !== activeSkill))) {
      Object.assign(slot, { id, art: effect.art, source: activeSkill, left: Math.max(1, time), span: Math.max(1, time), elapsed: 0, artLeft: STATUS.ART_MIN, immune: 0 });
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
    if (kind === 'stun') slot.source = activeSkill;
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
          if (kind === 'pull' && !z.orbit) {   // 도는 회오리(호주2)는 구역 갱신에서 소환진 전체를 끌어요 (두 번 끌지 않게)
            const dx = z.x - a.x, dy = z.y - a.y;
            pullHitReaction(a, z, dx, dy);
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
    for (const z of G.zones) if (z.source?.hero === h && z.t >= 0 && z.k === 'speedZone' && skillLevelOk(h, z.source) && Math.hypot(h.x - z.x, h.y - z.y) < z.r) k *= 1.5;   // 뉴질랜드 1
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
    skillHitFeel(source, a, nx, ny, o);
    setHitReact(a, source, nx, ny);
    setSand(a, source, o);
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

  // 장애물 (EDDIE-58, skill-extra 1): 땅에서 세우는 스킬 6개. 외계인 걸음만 막고(돌아서 와요) 장수·총알은 통과.
  // 3초 남고 0.3초에 부서짐, 한 번에 최대 8토막(넘으면 오래된 것부터), 문 앞 60·장수 몸 위엔 안 생김, 보스가 닿으면 부서짐.
  const OBST = { life: 3, crumble: .3, max: 8, r: 15, door: 60 };
  const SHOT_SLOW_SKILLS = new Set(['korea-1', 'ireland-2', 'switzerland-1', 'netherlands-1', 'netherlands-2',
    'sweden-1', 'finland-1', 'finland-2', 'japan-1', 'portugal-1']);
  function shotRate(a) { return activeStatus(a, 'shotSlow') ? 1 / 1.5 : 1; }
  let obstGid = 0;
  function spawnObstacles(id, x, y, r, x0, y0, ang) {
    const gid = ++obstGid;
    const pts = [], c = Math.cos(ang || 0), sn = Math.sin(ang || 0);
    const line = (ax, ay, bx, by, n) => { for (let i = 0; i < n; i++) { const q = n === 1 ? .5 : i / (n - 1); pts.push([ax + (bx - ax) * q, ay + (by - ay) * q]); } };
    const ring = (n, rr, off = 0) => { for (let i = 0; i < n; i++) { const an = off + i / n * Math.PI * 2; pts.push([x + Math.cos(an) * rr, y + Math.sin(an) * rr * .8]); } };
    if (id === 'slovakia-1') {   // 균열 따라 바위 기둥 줄
      const L = Math.hypot(x - x0, y - y0);
      if (L > 40) line(x0 + (x - x0) * 40 / L, y0 + (y - y0) * 40 / L, x, y, 5); else line(x - sn * r, y + c * r, x + sn * r, y - c * r, 5);
    } else if (id === 'austria-2') {   // 성벽 한 줄 — 긴 성벽 그림 한 장(obstacle-austria-2-long)을 가로로 늘려 그려서 가로로 세워요 (r49)
      const half = Math.max(50, r * .9); line(x - half, y, x + half, y, 5);
    } else if (id === 'sweden-2') ring(6, Math.max(40, r * .85));
    else if (id === 'newzealand-1') ring(6, Math.max(40, r * .9), Math.PI / 6);
    else if (id === 'italy-1') { const k = Math.max(30, r * .7); for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) pts.push([x + sx * k, y + sy * k * .8]); }
    else if (id === 'switzerland-1') { const k = Math.max(26, r * .5); for (let i = 0; i < 3; i++) { const an = -Math.PI / 2 + i * Math.PI * 2 / 3; pts.push([x + Math.cos(an) * k, y + Math.sin(an) * k * .8]); } }
    const f = FIELD.floor, caster = activeSkill?.hero ?? G.hero;
    for (const [px, py] of pts) {
      if (px < f.x0 + 10 || px > f.x1 - 10 || py < f.y0 + 6 || py > f.y1 - 4) continue;
      if (G.fighters.some(h => !h.dead && Math.hypot(h.x - px, h.y - py) < h.r + OBST.r + 4)) continue;   // 게임 2: 장수 몸 위엔 안 생김 (양 팀 모두)
      if (G.structures?.some(st => !st.dead && Math.hypot(st.x - px, st.y - py) < st.r + OBST.r)) continue;   // 구조물과 겹치지 않게
      G.obstacles.push({ id, x: px, y: py, r: OBST.r, t: 0, seed: Math.random() * 10, gid, team: caster?.team });
    }
    while (G.obstacles.filter(o => o.crumble == null).length > OBST.max) { const o = G.obstacles.find(o => o.crumble == null); o.crumble = 0; }   // 무너지기 시작 = crumble 0 — '!o.crumble'로 세면 0이 거짓이라 끝나지 않던 것(장애물이 최대를 넘으면 화면 멈춤, 2026-12-07)
  }
  function crumbleObstacle(o) {
    if (o.crumble != null) return;
    o.crumble = 0;
    for (let i = 0; i < 6 && G.parts.length < 150; i++) { const an = i / 6 * Math.PI * 2; G.parts.push({ x: o.x, y: o.y, h0: 10 + i * 3, vx: Math.cos(an) * 50, vy: Math.sin(an) * 20 - 20, life: .3, t: 0, color: '#8E8679', s: 2.5 }); }
  }
  function updateObstacles(dt) {
    for (const o of G.obstacles) {
      o.t += dt;
      if (o.crumble != null) o.crumble += dt; else if (o.t >= OBST.life) crumbleObstacle(o);
    }
    G.obstacles = G.obstacles.filter(o => o.crumble == null || o.crumble < OBST.crumble);
  }
  // 게임 2: 장애물은 세운 장수의 상대 장수 걸음만 막아요(옆으로 미끄러져 돌아가요). 같은 팀·총알·스킬은 통과 · 혼란(외계인용)은 없음
  function blockByObstacles(a) {
    for (const o of G.obstacles) {
      if (o.crumble != null || (o.team != null && o.team === a.team)) continue;
      const ex = a.x - o.x, ey = a.y - o.y, d = Math.hypot(ex, ey), min = o.r + a.r * .6;
      if (d >= min) continue;
      const nx = d ? ex / d : 1, ny = d ? ey / d : 0;
      a.x = o.x + nx * min; a.y = o.y + ny * min;   // 밀어내면 옆으로 미끄러져 돌아와요
    }
  }
  // 장애물 그림 (디자인 obstacle-<스킬>, 6칸 512, 칸 아래 가운데 = 바닥, 보통 합성):
  // 1 솟음 → 2·3 서 있음(0.3초마다 번갈아) → 부서질 때 4 금 → 5 부서짐 → 6 사라짐 (각 0.08초)
  const OBST_ART = { size: 92 };
  // 맵 3D 모델 화로 불꽃 (B2-017, 디자인 9bbaed7): 모델의 원뿔 불꽃을 빼고, 숯불 자리(LAND_FLAMES)마다 흔들리는 불꽃 그림을 화면 쪽으로 세워 더하기 섞기로 — 판정 없음, 그림만
  function drawLandFlames() {
    const r = G.run, LF = window.LAND_FLAMES, key = r?.map?.key;
    if (!LF || !r?.land3d || !roomRenderer.landmark3dOn || !LF.has(key)) return;
    const F = LF.FLAME; if (!UI.img[F.art]?.naturalWidth) return;
    const hi = /-hi$/.test(roomRenderer.landmark3dInfo?.().key || ''), fk = key + (hi ? '-hi' : '');   // 높음 GLB는 화로가 더 많은 맵이 있어요 (캐나다·이스라엘 위층, 디자인 6e5cb90)
    if (r.flameKey !== fk) { r.flameKey = fk; r.flameSpots = LF.place(key, FIELD.W / 2, FIELD.H / 2, LAND3D_UNIT, 2 * PLAT_H * (DUEL.LEVEL_H ?? 1) * .5 / 1.25, hi); }   // 모델과 같은 변환 (setLandmark3D unit·unitY)
    const h = F.height * LAND3D_UNIT, step = Math.floor(cleanTime / F.frameT);
    for (const f of r.flameSpots) R3D.sprite(R3D.cellTex(F.art, null, F.cells, (step + f.phase) % F.cells), f.x, f.y, h, { oy: h * (1 - F.foot) }, { lift: f.lift, aspect: 1, add: true, shadow: false, depth: true });   // 발밑(칸 88%)을 숯불 윗면에
  }
  function drawObstacles() {
    const walls = new Map();
    for (const o of G.obstacles) {
      if (o.id === 'austria-2' && UI.img['extra/obstacle-austria-2-long']?.naturalWidth) { (walls.get(o.gid) || walls.set(o.gid, []).get(o.gid)).push(o); continue; }
      const name = 'extra/obstacle-' + o.id;
      if (!UI.img[name]?.naturalWidth) continue;
      const frame = o.crumble != null ? Math.min(5, 3 + Math.floor(o.crumble / .08)) : o.t < .08 ? 0 : 1 + Math.floor((o.t - .08) / .3) % 2;
      const [ax, ay] = centerAt(name, o.x, o.y, OBST_ART.size, false, undefined, markR(o.id));   // 그림 정중앙 = 놓은 자리 (사용자 2026-12-06 "전부 다 가운데로") — 막는 판정 자리(o.x, o.y)는 그대로
      R3D.blob(ax, ay, o.r * 1.1, o.crumble != null ? .2 : .4);
      R3D.sprite(R3D.cellTex(name, null, 6, frame), ax, ay, OBST_ART.size, {}, { aspect: 1 });
    }
    for (const list of walls.values()) {   // 긴 성벽: 토막들 양 끝까지 한 장 (1 솟음 → 2·3 번갈아 → 다 부서지면 4·5·6)
      const x0 = Math.min(...list.map(o => o.x)) - OBST.r, x1 = Math.max(...list.map(o => o.x)) + OBST.r, y = list.reduce((v, o) => v + o.y, 0) / list.length;
      const alive = list.filter(o => o.crumble == null), t = list[0].t;
      const frame = alive.length ? (t < .08 ? 0 : 1 + Math.floor((t - .08) / .3) % 2) : Math.min(5, 3 + Math.floor(Math.max(...list.map(o => o.crumble)) / .08));
      const size = OBST_ART.size * 1.1;
      const [wx, wy] = centerAt('extra/obstacle-austria-2-long', (x0 + x1) / 2, y, size, false, frame, markR('austria-2'));   // 성벽도 그 칸 그림 정중앙 = 놓은 줄의 마법진 가운데
      for (const o of list) R3D.blob(o.x + wx - (x0 + x1) / 2, o.y + (wy - y), o.r * 1.1, alive.length ? .35 : .15);
      R3D.sprite(R3D.cellTex('extra/obstacle-austria-2-long', null, 6, frame), wx, wy, size, { sx: (x1 - x0) / size }, { aspect: 1 });
    }
  }

  // 이스라엘 모래 시범 (EDDIE-64, 디자인 sand-swirl·sand-cover, 보통 합성): 그림만 끌려가고 판정·피해 자리는 그대로
  //  · 1번(모래바람): 소용돌이 가운데로 나선을 그리며 끌려가 돌고·기울고·늘어나요 → 끝나면 튕겨 나와 떨어져요. 모래 띠는 칸 위쪽 절반을 외계인 뒤, 아래쪽 절반을 앞에 그려 감겨요
  //  · 2번(돌진): 맞으면 모래 더미가 덮고(1 쏟아짐 → 2 더미 → 3·4 덮임 0.6초 → 5 흘러내림 → 6 자국), 외계인은 모래빛으로 물들어 반투명 윤곽만
  const SAND = { swirl: 1.2, pullEnd: .8, cover: .6, step: .08, tint: '#D8B47A', coverAlpha: .7 };
  function setSand(a, source, o) {
    if (!source || reduceMotion) return;
    const k = a.type === 'boss' ? .5 : 1;
    if (source.id === 'israel-1') a.sand = { kind: 'swirl', t0: cleanTime, cx: o.hitX ?? o.afterX ?? a.x, cy: o.hitY ?? o.afterY ?? a.y, k, spin: Math.random() < .5 ? -1 : 1 };
    else if (source.id === 'israel-2') a.sand = { kind: 'cover', t0: cleanTime, k };
  }
  // 모래바람에 끌려가는 동안 이스라엘1 터짐(fx2·fx3)은 58%로 옅게 — 끌려가는 외계인이 비쳐 보이게, 튕겨 나올 때 원래 진하기 (팀장 결정)
  function sandPullDim(id) {
    if (id !== 'israel-1') return 1;
    return G.fighters.some(a => a.sand?.kind === 'swirl' && cleanTime - a.sand.t0 < SAND.pullEnd) ? .58 : 1;
  }
  function sandSwirl(a) {
    const s = a.sand; if (!s || s.kind !== 'swirl') return null;
    const t = cleanTime - s.t0; if (t >= SAND.swirl) return null;
    const dx = a.x - s.cx, dy = a.y - s.cy;
    if (t < SAND.pullEnd) {   // 나선으로 끌려 들어감
      const q = t / SAND.pullEnd, th = s.spin * q * Math.PI * 1.6, shrink = 1 - .75 * q * s.k;
      const rx = (dx * Math.cos(th) - dy * Math.sin(th)) * shrink, ry = (dx * Math.sin(th) + dy * Math.cos(th)) * shrink;
      return { x: rx - dx, y: ry - dy, lift: 16 * Math.sin(q * Math.PI / 2) * s.k, q, th };
    }
    const q = (t - SAND.pullEnd) / (SAND.swirl - SAND.pullEnd), th = s.spin * Math.PI * 1.6, shrink = 1 - .75 * s.k * (1 - q);   // 튕겨 나와 떨어짐
    const rx = (dx * Math.cos(th * (1 - q)) - dy * Math.sin(th * (1 - q))) * shrink, ry = (dx * Math.sin(th * (1 - q)) + dy * Math.cos(th * (1 - q))) * shrink;
    return { x: rx - dx, y: ry - dy, lift: 16 * s.k * (1 - q) + 10 * Math.sin(q * Math.PI) * s.k, q: 1 + q, th };
  }
  function applySandLook(a, mo) {
    const s = a.sand; if (!s) return;
    const t = cleanTime - s.t0;
    if (s.kind === 'swirl') {
      if (t >= SAND.swirl) { a.sand = null; return; }
      const w = t < SAND.pullEnd ? t / SAND.pullEnd : 1 - (t - SAND.pullEnd) / (SAND.swirl - SAND.pullEnd);
      mo.rot = (mo.rot || 0) + Math.sin(t * 22) * .45 * w * s.k; mo.sy = (mo.sy || 1) * (1 + .18 * w * s.k); mo.sx = (mo.sx || 1) * (1 - .1 * w * s.k);
      mo.color = SAND.tint; mo.alpha = 1 - .25 * w;
    } else {
      const total = SAND.step * 2 + SAND.cover + SAND.step * 2;
      if (t >= total + .2) { a.sand = null; return; }
      const buried = t >= SAND.step * 1.5 && t < SAND.step * 2 + SAND.cover + SAND.step;
      if (buried) { mo.color = SAND.tint; mo.alpha = .55; }
    }
  }
  const sandHalves = new Map();
  function sandHalfTex(name, frame, top) {   // 칸을 가로 중심선에서 나눈 반쪽 (감기는 띠: 위쪽 = 뒤, 아래쪽 = 앞)
    const key = name + frame + top; if (sandHalves.has(key)) return sandHalves.get(key);
    const im = UI.img[name]; if (!im?.naturalWidth) return null;
    const cw = im.naturalWidth / 6, ch = im.naturalHeight, cv = mkCv(cw, ch / 2);
    cv.getContext('2d').drawImage(im, frame * cw, top ? 0 : ch / 2, cw, ch / 2, 0, 0, cw, ch / 2);
    const tex = R3D.canvasTex(cv); sandHalves.set(key, tex); return tex;
  }
  function drawSand(a, x, y, hgt, ghost) {
    const s = a.sand; if (!s) return;
    const t = cleanTime - s.t0, order = 100 + y + 2;
    if (s.kind === 'swirl') {
      const name = 'extra/sand-swirl'; if (t >= SAND.swirl || !UI.img[name]?.naturalWidth) return;
      const frame = Math.floor(t / SAND.step) % 6, size = hgt * 2.2 * (a.type === 'boss' ? .8 : 1), sw = sandSwirl(a), lift = sw?.lift || 0;
      const alpha = clamp(Math.min(t / .1, (SAND.swirl - t) / .15), 0, 1);
      const back = sandHalfTex(name, frame, true), front = sandHalfTex(name, frame, false);
      if (back) R3D.sprite(back, x, y + 2, size / 2, { alpha, oy: -size / 2 - lift }, { aspect: 2, shadow: false, effect: true, renderOrder: order - .02 });
      if (front) R3D.sprite(front, x, y + 2, size / 2, { alpha, oy: -lift }, { aspect: 2, shadow: false, effect: true, renderOrder: order + 41 });   // 앞 띠는 스킬 터짐 그림보다도 앞 (감긴 게 보이게)
    } else {
      const name = 'extra/sand-cover'; if (!UI.img[name]?.naturalWidth) return;
      const S1 = SAND.step * 2, S2 = S1 + SAND.cover;
      const frame = t < S1 ? Math.floor(t / SAND.step) : t < S2 ? 2 + Math.floor((t - S1) / SAND.step) % 2 : Math.min(5, 4 + Math.floor((t - S2) / SAND.step));
      const alpha = SAND.coverAlpha * clamp((S2 + SAND.step * 2 + .2 - t) / .2, 0, 1);
      if (alpha > 0) R3D.sprite(R3D.cellTex(name, null, 6, frame), x, y + 2, hgt * 1.45, { alpha }, { aspect: 1, shadow: false, effect: true, renderOrder: order + .03 });
      // 모래 속 윤곽: 외계인 그림을 모래빛으로 옅게 한 번 더 (덮여도 살짝 보이게, 사용자 "살짝 몬스터가 보이게")
      if (ghost && t >= SAND.step * 1.5 && t < S2 + SAND.step) R3D.sprite(ghost.tex, x, y + 2, ghost.hgt, { ...ghost.mo, color: SAND.tint, alpha: .45 }, { upright: 40, shadow: false, renderOrder: order + .04 });
    }
  }

  // 맞은 외계인 반응 (EDDIE-61 사용자 "맞은 몬스터가 눌리고 찌그러지는 건 당연히 허용"): 그림만 늘이고 기울여요. 판정·피해 그대로.
  // 위에서(내리꽂기) 눌림 → 튕겨 복원 · 옆에서 찌그러짐·기울기 · 큰 스킬(솟기·파동·장애물) 바닥에 박힘 · 폭발(범위) 떠올랐다 떨어짐
  // 얼음 떨기 · 번개 번쩍이며 떨기 · 보스는 절반
  const REACT = { stomp: .32, tilt: .3, sink: .45, pop: .4, shiver: .4 };
  function setHitReact(a, source, nx, ny) {
    if (reduceMotion || !source) return;
    const motion = SKILL_MOTION[source.id], grade = skillGrade(source.id), el = skillElement(source.id);
    const kind = motion === 'slam' ? 'stomp' : grade === 'big' ? 'sink' : source.type === 'area' || source.type === 'barrage' ? 'pop' : 'tilt';
    a.legacyHitReact = { kind, t0: cleanTime, dur: REACT[kind], nx: nx || 1, ny: ny || 0, shiver: el === 'ice' || el === 'lightning' ? el : null, k: a.type === 'boss' ? .5 : 1 };
  }
  function applyHitReact(a, mo) {
    const r = a.legacyHitReact; if (!r) return;
    const t = cleanTime - r.t0, end = Math.max(r.dur, r.shiver ? REACT.shiver : 0);
    if (t >= end) { a.legacyHitReact = null; return; }
    const k = r.k, q = clamp(t / r.dur, 0, 1), ease = 1 - q;
    let sx = 1, sy = 1, rot = 0, oy = 0;
    if (t < r.dur) {
      if (r.kind === 'stomp') {   // 눌림 0.06초 → 튕겨 올라 복원 (감쇠 출렁)
        const press = t < .06 ? t / .06 : Math.cos((t - .06) / (r.dur - .06) * Math.PI * 2.5) * ease;
        sy = 1 - .38 * press * k; sx = 1 + .28 * press * k;
      } else if (r.kind === 'sink') {   // 바닥에 박힘: 아래로 꺼졌다 천천히 올라옴
        const dip = t < .08 ? t / .08 : ease;
        oy = 10 * dip * k; sy = 1 - .22 * dip * k; sx = 1 + .14 * dip * k;
      } else if (r.kind === 'pop') {   // 떠올랐다 떨어짐: 올라갈 때 늘어나고 떨어지며 납작
        const up = Math.sin(q * Math.PI);
        oy = -14 * up * k; sy = 1 + (q < .5 ? .14 : -.18) * up * k; sx = 1 - (q < .5 ? .08 : -.12) * up * k;
      } else {   // 옆에서: 맞은 방향으로 찌그러지고 기울었다 복원
        const hit = t < .05 ? t / .05 : ease;
        rot = .32 * hit * k * Math.sign(r.nx || 1) * (mo.flip ? -1 : 1);
        sx = 1 - .2 * hit * k; sy = 1 + .1 * hit * k;
      }
    }
    if (r.shiver && t < REACT.shiver) {   // 얼음·번개: 떨기 (번개는 번쩍임 깜빡)
      mo.ox = (mo.ox || 0) + Math.sin(t * 95) * 2.2 * k * (1 - t / REACT.shiver);
      if (r.shiver === 'lightning' && settings.flash && Math.floor(t * 30) % 2 === 0) mo.white = true;
    }
    mo.sx = (mo.sx || 1) * sx; mo.sy = (mo.sy || 1) * sy; mo.rot = (mo.rot || 0) + rot; mo.oy = (mo.oy || 0) + oy;
  }

  // 손맛 (EDDIE-56): 스킬 급별 멈칫·카메라 밀기. 판정·피해·밀림 거리는 그대로, 시전 한 번에 한 번.
  // 큰 급 = 내리꽂기·솟기·바닥 파동, 중간 급 = 돌진·소용돌이, 작은 급 = 나머지 (skill-extra 3).
  const SKILL_GRADE = { slam: 'big', rise: 'big', wave: 'big', charge: 'mid', vortex: 'mid' };
  // 장애물 6개 스킬은 큰 급 (skill-extra 3)
  const OBSTACLE_SKILLS = new Set(['slovakia-1', 'austria-2', 'sweden-2', 'italy-1', 'newzealand-1', 'switzerland-1']);   // 그림 등급('big')에도 써요
  // 스킬 장애물 빼기 (게임 1 7367426a 사용자 2026-12-12 "30개국가에 스킬에서 장애물있는거 전부 다 빼" · 게임 2 사용자 2026-12-16 "게임1이 진행한대로 바꿔" GDD 1-A):
  //   스킬이 장애물(이동 막기·부딪히면 혼란)을 만들지 않고 장애물 그림도 안 받아요 — 피해·판정·그림 단계·큰 급은 그대로. 게임 1처럼 6개 모두 (뉴질랜드1·이탈리아1·슬로바키아1은 새 그림과 겹치던 것)
  //   ?obst=1 이면 예전처럼 장애물을 만들어요 (시험·비교용)
  const NO_OBSTACLES = new URLSearchParams(location.search).get('obst') !== '1';
  const HIT_FEEL = { small: { stop: .025, kick: 1 }, mid: { stop: .04, kick: 2 }, big: { stop: .08, kick: 3 } };
  function skillGrade(id) { return OBSTACLE_SKILLS.has(id) ? 'big' : SKILL_GRADE[SKILL_MOTION[id]] || 'small'; }
  function skillElement(id) { const n = Number(id?.at(-1)); return SKILL_AURAS[id?.slice(0, -2)]?.[n - 1] || 'gold'; }
  // 대전 손맛 (사용자 2026-12-08 "수정해"): 스킬 멈칫·느려짐은 맞은 장수에게만 걸어요 (게임 1은 화면 전체를 멈춰서 시전자도 같이 멈췄어요)
  function feelStop(a, t) { if (a?.type === 'hero') a.feelStop = Math.max(a.feelStop || 0, t); }
  function feelSlow(a, t) { if (a?.type === 'hero') a.feelSlow = Math.max(a.feelSlow || 0, t); }
  function skillHitFeel(source, a, nx, ny, o) {
    if (!source || source.feelDone || o.periodic) return;
    source.feelDone = true;
    const grade = skillGrade(source.id);
    if (grade === 'big') return bigSkillFx(source, a, nx, ny);
    if (grade === 'mid') midSkillFx(a);
    if (reduceMotion) return;
    const f = HIT_FEEL[grade];
    feelStop(a, f.stop);
    if (skillShakeEnabled()) G.kick = { x: nx || 0, y: ny || 0, t: 0, amount: f.kick };
  }
  // 중간 급 (skill-extra 3): 맞은 자리 둘레 바닥 먼지 + 작은 쿵
  function midSkillFx(a) {
    if (NO_COMMON_FX.has(activeSkill?.id)) { AUDIO.play('midThud'); return; }   // 공통 쿵 먼지 고리·입자 없이 소리만 (게임 1)
    G.fx.push({ kind: 'groundRing', x: a.x, y: a.y, t: 0, life: .16 });
    for (let i = 0; i < 6 && G.parts.length < 150; i++) {
      const an = i / 6 * Math.PI * 2;
      G.parts.push({ x: a.x, y: a.y, vx: Math.cos(an) * 46, vy: Math.sin(an) * 18 - 8, life: .2, t: 0, color: '#B1A599', s: 2.5, h0: 4 });
    }
    AUDIO.play('midThud');
  }
  // 큰 급 전 맵 특수효과 8개 (EDDIE-58, skill-extra 3) — 0.8초에 한 번, 판정·피해 없음
  const BIG_FX = { cd: .8, stop: .08, slow: .3, slowRate: .4, dark: .4, darkA: .35,
    ring: .5, weather: .6, weatherA: .5, crack: 2.5, crackGrow: .25, flinch: .15, shake: 3, shakeT: .2, vibrate: 40 };
  function bigSkillFx(source, a, nx, ny) {
    if (cleanTime < (G.bigFxNext ?? -Infinity)) return;   // 그 안의 두 번째 큰 스킬은 그 스킬 그림·소리만
    G.bigFxNext = cleanTime + BIG_FX.cd;
    const x = a.x, y = a.y, elem = skillElement(source.id), f = FIELD;
    feelStop(a, BIG_FX.stop);
    if (!reduceMotion) feelSlow(a, BIG_FX.slow);   // 움직임 줄이기: 멈칫만 · 맞은 장수만
    const reach = Math.max(...[[0, 0], [f.W, 0], [0, f.H], [f.W, f.H]].map(([cx, cy]) => Math.hypot(cx - x, cy - y)));
    G.bigFx = { t0: cleanTime, id: source.id, x, y, elem, col: PREP_ELEMENT_COLOR[elem] || '#FFC93C', reach,
      hx: G.hero?.x ?? x, hy: G.hero?.y ?? y };
    if (!reduceMotion) for (const o of G.fighters) if (!o.dead && o.team !== (source.hero ?? G.hero).team) { o.hitT = Math.max(o.hitT || 0, .1); o.hitAx = Math.random() < .5 ? 'x' : 'y'; }
    if (skillShakeEnabled()) { sfx('skillShake', x, y, BIG_FX.shakeT, { amount: BIG_FX.shake }); G.kick = { x: nx || 0, y: ny || 0, t: 0, amount: 3 }; }
    AUDIO.play('bigThud');
    if (settings.shake) try { navigator.vibrate?.(BIG_FX.vibrate); } catch {}   // 진동: 지금은 '화면 흔들림' 설정을 따라요 (진동 설정 줄은 디자인 후)
  }
  // 바닥 쪽(균열·충격파 고리·어둠) — 2D 겹치기 좌표(전장 보기 단위)에서 그려요
  function drawBigFxGround() {
    const b = G.bigFx; if (!b) return;
    const t = cleanTime - b.t0, Z = BIG_FX;
    if (t > Math.max(Z.crack, Z.weather, Z.ring, Z.dark + .2)) { G.bigFx = null; return; }
    // 어둠: 디자인 spotlight-vignette(네 모서리 연기, 가운데 빔)를 화면 전체에 늘려 덮어요. 0.12초/칸 반복, 들어올 때·나갈 때 0.2초 (r49)
  }
  // 화면 덮개: 게임 2는 캔버스에 바로 칠해요 (게임 1 HTML 덮개 판 coverLayer는 안 가져옴)
  function dimScreen(alpha, fallback, k = 1) {
    ctx.save(); ctx.globalAlpha *= k; ctx.fillStyle = fallback; ctx.fillRect(0, 0, VW, VH); ctx.restore();
  }
  function drawBigVignette() {
    if (fxLite()) return;   // 시험판 ?fx=lite: 화면 어둠 끔
    const b = G.bigFx, im = UI.img[artFor('extra/spotlight-vignette')] ?? UI.img['extra/spotlight-vignette']; if (!b || !im?.naturalWidth) return;   // 스팀판은 곧은 선 없는 비네트 (B2-022)
    const t = cleanTime - b.t0, Z = BIG_FX; if (t >= Z.dark + .2) return;
    const cw = im.naturalWidth / 6, f = Math.floor(t / .12) % 6, ox = VW * .15, oy = VH * .15;
    ctx.save(); ctx.globalAlpha = clamp(Math.min(t / .2, (Z.dark + .2 - t) / .2), 0, 1);
    ctx.drawImage(im, f * cw, 0, cw, im.naturalHeight, -ox, -oy, VW + ox * 2, VH + oy * 2); ctx.restore();
  }
  // 균열·충격파 고리 (디자인 ground-crack · shockwave-ring, 바닥에 눕혀 외계인 발밑에) — 코드 선 대신 (EDDIE-57)
  const CRACK = { size: 330, grow: .06, hold: 2, fade: .16 }, SHOCK = { step: .07, r: 150, alpha: .55 };
  // 충격파 고리를 남기는 큰 스킬 8개: 내리꽂기 5 + 바닥 파동·균열 큰 것 3 (다듬기 4회차 — 17개가 같은 고리라 지루함)
  const SHOCK_SKILLS = new Set(['usa-2', 'canada-1', 'israel-1', 'japan-2', 'slovakia-2', 'germany-1', 'spain-2', 'slovakia-1']);
  function drawBigFxFloor() {
    const b = G.bigFx; if (!b) return;
    const t = cleanTime - b.t0;
    // 바닥 균열: 1→3 빠르게(0.06초/칸) → 4에서 2초 → 5·6으로 사라짐 (보통 합성)
    if (UI.img['extra/ground-crack']?.naturalWidth) {
      const C = CRACK, frame = t < C.grow * 3 ? Math.floor(t / C.grow) : t < C.grow * 3 + C.hold ? 3 : Math.min(5, 4 + Math.floor((t - C.grow * 3 - C.hold) / C.fade));
      const alpha = clamp((C.grow * 3 + C.hold + C.fade * 2 - t) / C.fade, 0, 1);
      if (alpha > 0) R3D.decal(R3D.cellTex('extra/ground-crack', null, 6, frame), b.x, b.y, C.size, C.size, { alpha, order: 43 });
    }
    // 빛기둥 (spotlight-beam): 스킬 자리에 떨어져요. 1~3 내려옴 → 4 유지 → 5·6 사라짐(0.07초/칸), 가산·원소 색
    if (UI.img['extra/spotlight-beam']?.naturalWidth && t < BIG_FX.dark + .14) {
      const frame = t < .21 ? Math.floor(t / .07) : t < BIG_FX.dark ? 3 : Math.min(5, 4 + Math.floor((t - BIG_FX.dark) / .07));
      R3D.sprite(R3D.cellTex('extra/spotlight-beam', null, 6, frame), b.x, b.y, 300, { color: b.col }, { aspect: 1, add: true, effect: true, shadow: false, renderOrder: 100 + b.y + 30 });
    }
    // 큰 스킬 충격파 고리: 흰·금빛 그림을 원소 색으로 물들여 0.07초/칸 한 번 (가산) — 그림 속 고리가 칸 안에서 커져요
    if (UI.img['extra/shockwave-ring']?.naturalWidth && t < SHOCK.step * 6 && SHOCK_SKILLS.has(b.id)) {   // 큰 스킬 8개만, 스킬 범위 크기 (다듬기 4회차)
      const R = Math.min(b.reach, SHOCK.r), w = 2 * R * 512 / 463;
      R3D.decal(R3D.cellTex('extra/shockwave-ring', null, 6, Math.floor(t / SHOCK.step)), b.x, b.y, w, w * 463 / 247,
        { add: true, color: b.col, alpha: SHOCK.alpha, order: 96, effect: true });
    }
  }
  // 원소 날씨 1초 (디자인 weather-<원소>, 가산, 0.1초/칸 반복, 들어올 때·나갈 때 0.15초 흐려짐, 외계인 뒤):
  // 카메라를 보는 판 3×2장을 화면 아래 가운데 바닥 점에 세워 화면 전체를 덮어요. 깊이를 안 써서 외계인·장수가 그 위에 그려져요.
  function drawBigWeather3D() {
    const b = G.bigFx; if (!b) return;
    const t = cleanTime - b.t0, name = 'extra/weather-' + b.elem;
    if (t > BIG_FX.weather || !UI.img[name]?.naturalWidth) return;
    const V = { W: fieldBox.w, H: viewH }, alpha = clamp(Math.min(t, BIG_FX.weather - t) / .15, 0, 1) * (reduceMotion ? .5 : 1) * BIG_FX.weatherA;   // 날씨 진하기 ×0.5, 0.6초 (다듬기 3회차)
    const g = R3D.unproj(V.W / 2, V.H); if (!g) return;
    const gx = g.x, gy = g.y, s0 = R3D.proj(gx, gy).s, cell = V.W / 3 / s0;
    const tex = R3D.cellTex(name, null, 6, Math.floor(t / (reduceMotion ? .2 : .1)) % 6);
    for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++)
      R3D.sprite(tex, gx, gy, cell, { alpha, ox: (c - 1) * cell, oy: -r * cell }, { aspect: 1, add: true, effect: true, shadow: false, renderOrder: 2 });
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
  // ---- 게임 1 373ee927 스킬 연출 (4차 2026-12-16: 21~30위 10개국 + 프랑스·이탈리아·캐나다, GDD 1-A) ----
  //   판정·피해·시간·층·무조건 맞기는 게임 2 그대로, 그림만 옮겼어요. 게임 1의 외계인 찾기(G.aliens)는 상대 찾기(targetsOf), 크기·높이 px는 장수 그림 배율(heroScale ÷ ACTOR_SCALE)을 곱해요.
  //   그림 높이는 그 스킬이 맞는 자리의 층(groundAt)에 맞춰요(옥상 끝을 넘어가도 한 높이로).
  // 리투아니아2 '세 창 내리꽂기' (게임 1 r143): 세 창이 땅에 닿는 순간마다 그 자리에 fx2(0칸 번쩍·균열 → 1칸 고리·파편 → 4·5칸 갈라진 자국과 꽂힌 창) · 그 창에 맞은 상대마다 hit · 짧은 화면 흔들림
  //   size = fx2 크기 · step = 0~3칸 시간 · stay = 꽂힌 채(4·5칸) 시간 · fade = 사라짐 · hit = 맞음 크기 · hitStep = 맞음 칸 시간 · shake = 흔들림
  const SPEAR_LAND = { 'lithuania-2': { size: 190, step: .06, stay: .4, fade: .15, hit: 120, hitStep: .05, shake: 2 } };
  function spearLand(x, y, ang) {
    const id = 'lithuania-2', P = SPEAR_LAND[id], left = Math.cos(ang ?? 0) < 0, k = heroScale() / ACTOR_SCALE, lift = groundAt(x, y); let t = 0;
    const T0 = P.step * 4, T = T0 + P.stay + P.fade;
    ent({ x, y, update(dt) { t += dt; return t < T; }, draw() {   // 창끝이 칸 가운데(x 47%·y 47%)라 칸 가운데를 꽂힌 자리에
      const f = t < T0 ? t / P.step : Math.min(5.999, 4 + (t - T0) / (P.stay / 2)), alpha = clamp((T - t) / P.fade, 0, 1);
      skillSheet(stageArt(id, 'fx2'), null, 6, f, x, y, P.size * skillFxRatio(id) * k, alpha, { ground: y, center: true, scene: true, add: false, keep: true, flip: left, lift, renderOrder: 100 + y + 1 }); } });
    if (shakeEnabled() && !reduceMotion) G.shake = Math.max(G.shake, P.shake);
  }
  function spearHit(a, ang) {   // 그 창에 맞은 상대 자리 (hitCircle each)
    const id = 'lithuania-2', P = SPEAR_LAND[id], left = Math.cos(ang ?? 0) < 0, k = heroScale() / ACTOR_SCALE, ax = a.x, ay = a.y, lift = a.platLift ?? groundAt(ax, ay); let u = 0;
    ent({ x: ax, y: ay, update(dt) { u += dt; return u < P.hitStep * 6; }, draw() { skillSheet(stageArt(id, 'hit'), null, 6, Math.min(5.999, u / P.hitStep), ax, ay - 26 * k, P.hit * k, 1, { ground: ay, scene: true, add: false, keep: true, flip: left, lift, renderOrder: 100 + ay + 4 }); } });
  }
  // 포르투갈1 '희망봉의 큰 파도' (게임 1 r146): 판정(한 방향 날리기 3번)·피해·시간 그대로, 그림만 — 배·바람 대신 집채만 한 파도
  //   fx1 = 맞힐 곳 뒤(화면 위쪽)에서 물벽이 솟음(0~5칸) → fx2 0·1칸 꼭대기가 말려 앞으로 → 2칸 첫 날리기 때 위에서 아래로 내리꽂힘 → 3칸 하얀 거품이 맞는 범위를 덮음 → 4·5칸 걷히며 남은 물결(2·3번째 날리기) · hit = 맞은 상대마다 거품 튐
  //   size = 그림 칸 크기 · back = 물벽 밑동이 맞힐 곳 뒤로(반지름 배수) · front = 내리꽂힌 뒤 밑동이 맞힐 곳 앞으로 · top·wallTop = 물벽 꼭대기가 윗선을 안 넘게 줄이는 기준
  //   게임 2: 윗선 = 화면 맨 위가 아니라 '효과가 잘리는 선'(먼 벽 윗선, R3D.effectTop) — 맵이 커서 그 선이 화면 가운데쯤 와요. 넘으면 파도 위가 일자로 잘려 보여서, 솟을 때뿐 아니라 덮칠 때도 그 선 아래에 들어오게 줄여요
  //   rise = 솟는 시간 · curl = 첫 날리기 전 말리기 시작 · slam = 내리꽂힘 칸이 첫 날리기 앞뒤로 보이는 시간 · white = 하얀 덮임 · tail = 마지막 날리기 뒤 남는 시간 · fade = 사라짐
  const PT_WAVE = { 'portugal-1': { size: 560, back: .55, top: 4, wallTop: .05, front: .95, rise: .40, curl: .24, slam: [.05, .04], white: .30, tail: .3, fade: .25, shake: 2, hit: 130, hitStep: .05 } };
  function waveHit(a, left) {
    const id = 'portugal-1', P = PT_WAVE[id], x = a.x, y = a.y, k = heroScale() / ACTOR_SCALE, lift = a.platLift ?? groundAt(x, y); let u = 0;
    ent({ x, y, update(dt) { u += dt; return u < P.hitStep * 6; }, draw() { skillSheet(stageArt(id, 'hit'), null, 6, Math.min(5.999, u / P.hitStep), x, y - 24 * k, P.hit * k, 1, { ground: y, scene: true, add: false, keep: true, flip: left, lift, renderOrder: 100 + y + 4 }); } });
  }
  function waveRun(b, gap, R, A) {   // gap = 날리기 사이 시간 (첫 날리기 = CANNON.PREP + gap) · R = 맞는 범위 반지름 · A = 맞는 자리(sweep과 같은 판정 가운데)와 좌우(left)
    const id = b.cleanId, P = PT_WAVE[id], h = G.hero, T1 = CANNON.PREP + gap, T2 = T1 + gap, T3 = T2 + gap, END = T3 + P.tail;
    const C0 = T1 - P.curl, C1 = T1 - P.curl / 2, S0 = T1 - P.slam[0], W0 = T1 + P.slam[1], W1 = W0 + P.white, lift = groundAt(A.x, A.y), left = !!A.left;
    let t = 0, shook = false;
    ent({ x: h.x, y: h.y, update(dt) { t += dt;
        if (!shook && t >= T1) { shook = true; if (shakeEnabled() && !reduceMotion) G.shake = Math.max(G.shake, P.shake); }   // 내리꽂힐 때 흔들림
        return t < END + P.fade && !h.dead; }, draw() {
      const size = P.size * skillFxRatio(id);   // 게임 2: 파도 크기는 맞는 범위 비율(범위형 ×1.3·층 축소·범위 카드)만 따라가요 — 장수 그림 배율(×1.56)까지 곱하면 화면의 3/4을 덮어서 뺐어요 (그래도 맞는 범위 지름보다 넓어요)
      const yBack = A.y - R * P.back, yFront = A.y + R * P.front;
      const topLine = R3D.built ? Math.max(0, R3D.effectTop()) + P.top : P.top;
      const cap = yy => { const p = R3D.built ? R3D.proj(A.x, yy, lift) : null; return p && p.s > 0 ? Math.min(size, Math.max(size * .3, (p.y - topLine) / ((1 - P.wallTop) * p.s))) : size; };   // 밑동이 yy일 때 꼭대기가 윗선에 닿는 크기
      const fit = cap(yBack);   // 물벽 꼭대기 = 윗선
      let name, f, y, sz = size;
      if (t < C0) { name = stageArt(id, 'fx1'); f = Math.min(5.999, t / P.rise * 6); y = yBack; sz = fit; }   // 맞힐 곳 뒤에서 높은 물벽이 솟음 (끝 칸에서 기다림)
      else {
        name = stageArt(id, 'fx2');
        f = t < C1 ? 0 : t < S0 ? 1 : t < W0 ? 2 : t < W1 ? 3 : t < T2 ? 4 : 5;   // 말림 → 머리 위 → 내리꽂힘(첫 날리기) → 하얀 덮임 0.3초 → 걷힘 → 남은 물결
        const q = clamp((t - C0) / (T1 - C0), 0, 1); y = yBack + (yFront - yBack) * q * q; sz = Math.min(cap(y), fit + (size - fit) * clamp((t - C0) / (S0 - C0), 0, 1));   // 말려 넘어오며 밑동이 맞힐 곳 앞으로 (윗선은 안 넘게)
      }
      const alpha = clamp((END + P.fade - t) / P.fade, 0, 1), [x2, y2] = footAt(name, A.x, y, sz, left, Math.floor(f));
      skillSheet(name, null, 6, f, x2, y2, sz, alpha, { ground: y2, base: true, scene: true, add: false, keep: true, flip: left, lift, renderOrder: 100 + Math.max(yFront, h.y) + 30 });
    } });
  }
  // 뉴질랜드1 '은빛 고사리 숲' (게임 1 r141): 구역 판정·피해·시간 그대로, 그림만
  //   fx1 = 구역 안 상대 가까운 여러 자리(n)에서 고사리가 솟음 · fx2 = 솟은 고사리가 가까운 상대 쪽으로 움직이다 구역 판정이 칠 때마다 내려침(2칸 = 닿는 칸) · hit = 맞은 상대 자리 잎 베기
  //   n = 자리 수 · size = 고사리 크기 · rise = 솟는 시간 · wind = 치기 전 젖힘 · cell = 내려침·튕김 칸 시간 · idle = 흔들림 칸 시간 · reach = 상대 앞 멈출 거리 · speed = 움직임(px/초) · gap = 고사리끼리 최소 거리 · hit = 베기 크기 · hitStep = 베기 칸 시간 · fade = 끝 사라짐
  const LEAF_ZONE = { 'newzealand-1': { n: 3, size: .62, rise: .3, wind: .09, cell: .08, idle: .2, reach: 30, speed: 180, hit: 150, hitStep: .05, fade: .3, gap: 64 } };
  function leafZone(z) {
    const id = z.source.id, P = LEAF_ZONE[id], leaves = [], owner = z.source.hero ?? G.hero, k = heroScale(owner) / ACTOR_SCALE, zr = z.r / RANGE.zone, lift = groundAt(z.x, z.y); let last = null, end = null;   // zr = 구역 크기 비율: 고사리 크기·간격은 구역을 따라가요(게임 1과 같은 구역 대비 비율 — 장수 배율까지 곱하면 구역을 다 덮어 상대가 안 보여요), 맞은 자리 베기(hit)만 장수 배율 k
    const foes = () => targetsOf(owner).filter(a => a.type === 'hero');
    const inZone = a => !a.dead && !a.entering && onSkillFloor(a) && Math.hypot(a.x - z.x, a.y - z.y) < z.r + (a.r || 0);
    const keep = (x, y) => { const dx = x - z.x, dy = y - z.y, d = Math.hypot(dx, dy), m = z.r * .8; return d > m ? [z.x + dx / d * m, z.y + dy / d * m] : [x, y]; };
    const pick = () => { const used = new Set();   // 자리마다 가까운 상대 — 다른 고사리가 노리지 않고 이 고사리가 아직 안 친 상대부터
      for (const L of leaves) { const c = foes().filter(inZone).sort((p, q) => Math.hypot(p.x - L.x, p.y - L.y) - Math.hypot(q.x - L.x, q.y - L.y));
        if (c.every(a => L.done.has(a))) L.done.clear();
        L.tgt = c.find(a => !used.has(a) && !L.done.has(a)) || c.find(a => !L.done.has(a)) || c[0] || null; if (L.tgt) used.add(L.tgt); } };
    const spots = () => { const c = foes().filter(inZone).sort((p, q) => Math.hypot(p.x - z.x, p.y - z.y) - Math.hypot(q.x - z.x, q.y - z.y));
      for (const a of c) { if (leaves.length >= P.n) break; const d = Math.hypot(a.x - z.x, a.y - z.y) || 1, q = Math.min(P.reach * zr, d) / d, [x, y] = keep(a.x + (z.x - a.x) * q, a.y + (z.y - a.y) * q);
        if (leaves.every(L => Math.hypot(L.x - x, L.y - y) > 48 * zr)) leaves.push({ x, y }); }
      const a0 = Math.atan2(z.castY - z.y, z.castX - z.x);
      for (let i = 0; leaves.length < P.n; i++) { const a = a0 + Math.PI / P.n + i * Math.PI * 2 / P.n; leaves.push({ x: z.x + Math.cos(a) * z.r * .5, y: z.y + Math.sin(a) * z.r * .5 }); }
      leaves.forEach((L, i) => { L.flip = L.x > z.x; L.ph = i * .07; L.done = new Set(); }); pick(); };
    const slash = a => { const x = a.x, y = a.y, left = a.x < owner.x, al = a.platLift ?? lift; let t = 0;
      ent({ x, y, update(dt) { t += dt; return t < P.hitStep * 6; }, draw() { skillSheet(stageArt(id, 'hit'), null, 6, Math.min(5.999, t / P.hitStep), x, y - 30 * k, P.hit * k, 1, { ground: y, scene: true, add: false, keep: true, flip: left, lift: al, renderOrder: 100 + y + 4 }); } }); };
    ent({ x: z.x, y: z.y, update(dt) {
      const life = z.life || SKB.ZONE_TIME;
      if (!leaves.length && z.t >= -P.rise) spots();
      if (!G.zones.includes(z) || z.t >= life) { end ??= cleanTime; return cleanTime - end < P.fade; }
      if (!leaves.length || z.t < 0) return true;
      if (last == null || z.nextTick !== last.next) {   // 구역 판정이 방금 쳤어요 → 내려침 + 맞은 상대에 베기
        if (last != null || z.nextTick > 0) { for (const L of leaves) if (L.tgt && !L.tgt.dead && !fighterProtected(L.tgt) && Math.hypot(L.tgt.x - z.x, L.tgt.y - z.y) < z.r + (L.tgt.r || 0) + 8) { slash(L.tgt); L.done.add(L.tgt); } last = { next: z.nextTick, at: z.t }; pick(); } }
      for (const L of leaves) { const a = L.tgt; if (!a || a.dead) continue;   // 다음 판정 전에 맞은 상대 앞까지 움직여요 (구역 밖으로는 안 나가요)
        const dx = a.x - L.x, dy = a.y - L.y, d = Math.hypot(dx, dy) || 1, go = Math.max(0, d - P.reach * zr), step = Math.min(go, P.speed * dt);
        [L.x, L.y] = keep(L.x + dx / d * step, L.y + dy / d * step); if (Math.abs(dx) > 6) L.flip = dx < 0; }
      for (const A of leaves) for (const B of leaves) { if (A === B) continue; const dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy) || 1, gap = P.gap * zr - d;   // 고사리끼리 한 덤불로 뭉치지 않게 벌려요
        if (gap > 0) { const q = Math.min(gap, P.speed * dt) / 2 / d; [A.x, A.y] = keep(A.x - dx * q, A.y - dy * q); [B.x, B.y] = keep(B.x + dx * q, B.y + dy * q); } }
      return true; },
    draw() {
      if (!leaves.length) return;
      const size = STAGE_PLAY.size * P.size * skillFxRatio(id), life = z.life || SKB.ZONE_TIME;
      for (const L of leaves) {
        let name, f, alpha = 1;
        if (end != null) { name = stageArt(id, 'fx2'); f = 5; alpha = clamp(1 - (cleanTime - end) / P.fade, 0, 1); }
        else if (z.t < 0 || !last) { name = stageArt(id, 'fx1'); f = Math.min(5.999, Math.max(0, (z.t + P.rise - L.ph) / P.rise * 6)); }   // 솟는 중 (자리마다 조금씩 늦게)
        else { name = stageArt(id, 'fx2'); const since = z.t - last.at, toNext = z.nextTick < life ? z.nextTick - z.t : 9;
          f = since < P.cell ? 2 : since < P.cell * 2 ? 3 : toNext < P.wind ? 1 : Math.floor((z.t + L.ph) / P.idle) % 2 ? 4 : 0; }   // 2 = 내려쳐 닿는 칸
        const [x2, y2] = footAt(name, L.x, L.y, size, L.flip, Math.floor(f));
        skillSheet(name, null, 6, f, x2, y2, size, alpha, { ground: y2, base: true, scene: true, add: false, keep: true, flip: L.flip, lift, renderOrder: 100 + L.y + 2 });
      } } });
  }
  // 슬로바키아2 '산사람 도약' (게임 1 r139·r147): 튕기는 도끼 판정·피해·속도 그대로, 그림만 — 도끼 대신 산사람(body)이 그 길을 따라 상대 위로 차례로 뛰어내려 내리찍어요
  //   body 0 웅크림 → 1 뜀 → 2 공중 → 3 내려옴 → 4 착지 내리침 → 5 버팀 · fx1 = 내리친 자리 균열(칸 가운데) · fx2 = 다음 상대로 뛰는 도약 호(가로 그림을 뛰는 방향으로 돌림) · hit = 세로 내려찍기(CONTACT_HIT_SHEET)
  //   size = 산사람 키 배수 · lift = 가장 높이(px) · crack = 균열 크기 · crackStep = 균열 칸 시간 · arc = 도약 호 크기(뛰는 거리 배수) · hold = 마지막 착지 뒤 4·5칸 시간
  //   crew = n번째 착지에 뛰는 산사람 수(늘어난 사람은 그림만 — 판정·피해는 원래 한 번) · spread = 옆으로 벌린 거리 · lag = 늘어난 사람 시차(초) · scale = 늘어난 사람 키 배수
  //   게임 2: 1대1은 상대가 하나라 첫 착지(1명)에서 끝나요. 아무도 안 맞으면 찍은 자리에 내려앉아 hold만큼 버티다 사라져요(탄은 그대로 날아가요).
  const LEAP_SHOT = { 'slovakia-2': { size: 1.5, lift: 36, crack: 110, crackStep: .06, arc: 1.15, hold: [.08, .14],
    crew: [1, 2, 3, 3], spread: 46, lag: [.06, .11], scale: [.94, 1.06], hit: 1, hitStep: .05 } };
  const leapK = s => heroScale(s?.source?.hero ?? G.hero) / ACTOR_SCALE;
  function leapCrew(s, H, n) {
    const P = LEAP_SHOT[s.source.id], id = s.source.id, count = P.crew[Math.min(n, P.crew.length) - 1] ?? 1, prev = s.crew || [], crew = [], kk = leapK(s);
    const L = Math.hypot(H.x1 - H.x0, H.y1 - H.y0) || 1, dx = (H.x1 - H.x0) / L, dy = (H.y1 - H.y0) / L, T = L / (Math.hypot(s.vx, s.vy) || TEMP.SHOT_SPEED), left = H.x1 < H.x0;
    for (let j = 1; j < count; j++) {
      const side = (j === 1 ? 1 : -1) * P.spread * kk, k = P.scale[j - 1], old = prev[j - 1];
      const x0 = old ? old.x1 : H.x0 + -dy * side, y0 = old ? old.y1 : H.y0 + dx * side * .6, x1 = H.x1 + -dy * side, y1 = H.y1 + dx * side * .6;
      const c = { x0, y0, x1, y1, cont: false, fresh: !old, start: old ? null : cleanTime + P.lag[j - 1], landed: null };   // 이어 뛰는 사람은 지난 착지가 끝나면(그 자리에서), 새로 늘어난 사람은 시차 뒤 웅크렸다 뛰어요
      ent({ x: x1, y: y1, update() {
          if (c.start == null && old?.landed != null) c.start = old.landed;
          if (c.start != null && c.landed == null && cleanTime >= c.start + T) { c.landed = cleanTime; leapLand(id, P, c.x1, c.y1, kk); }
          return c.landed == null || (!c.cont && cleanTime - c.landed < P.hold[0] + P.hold[1]); },
        draw() { const bs = 60 / .75 * P.size * k * kk, body = stageArt(id, 'body');
          if (c.start == null || cleanTime < c.start) return;
          if (c.landed != null) { if (c.cont) return; const w = cleanTime - c.landed, cell = w < P.hold[0] ? 4 : 5, [fx, fy] = footAt(body, c.x1, c.y1, bs, left, cell);
            skillSheet(body, null, 6, cell, fx, fy, bs, Math.min(1, (P.hold[0] + P.hold[1] - w) / .06), { ground: fy, base: true, scene: true, add: false, keep: true, flip: left, renderOrder: 100 + c.y1 + 2 }); return; }
          const u = clamp((cleanTime - c.start) / T, 0, 1), cell = u < .12 ? (c.fresh ? 0 : 4) : u < .3 ? 1 : u < .62 ? 2 : u < .9 ? 3 : 4;
          const bx = c.x0 + (c.x1 - c.x0) * u, by = c.y0 + (c.y1 - c.y0) * u, [fx, fy] = footAt(body, bx, by, bs, left, cell);
          skillSheet(body, null, 6, cell, fx, fy - Math.sin(u * Math.PI) * P.lift * kk, bs, 1, { ground: fy, base: true, scene: true, add: false, keep: true, flip: left, renderOrder: 100 + by + 2 }); } });
      crew.push(c);
    }
    for (const c of prev) c.cont = true;   // 지난 착지의 사람은 다음 도약으로 이어져요(버팀 자세 안 남김)
    return crew;
  }
  function leapLand(id, P, x, y, kk) {   // 늘어난 산사람 착지: 균열 + 세로 내려찍기 (그림만)
    let t = 0; const sc = SCENE_SKILL;
    ent({ x, y, update(dt) { t += dt; return t < Math.max(P.crackStep * 6, P.hitStep * 6); }, draw() {
      const size = sc.hit * .7 * skillFxRatio(id) * P.hit;
      if (t < P.crackStep * 6) skillSheet(stageArt(id, 'fx1'), null, 6, Math.min(5.999, t / P.crackStep), x, y, P.crack * kk, 1, { ground: y, center: true, scene: true, add: false, keep: true, renderOrder: 100 + y - 1 });
      if (t < P.hitStep * 6) skillSheet(stageArt(id, 'hit'), null, 6, Math.min(5.999, t / P.hitStep), x, y + 4, size, 1, { ground: y + 4, base: true, scene: true, add: false, keep: true, renderOrder: 100 + y + 4 }); } });
  }
  function leapHit(a, s) {
    const P = LEAP_SHOT[s.source.id], id = s.source.id, x = a.x, y = a.y, kk = leapK(s), lift = a.platLift ?? groundAt(x, y); let t = 0;
    const next = ricochet(a, s);
    ent({ x, y, update(dt) { t += dt; return t < P.crackStep * 6; }, draw() { skillSheet(stageArt(id, 'fx1'), null, 6, Math.min(5.999, t / P.crackStep), x, y, P.crack * kk, 1, { ground: y, center: true, scene: true, add: false, keep: true, lift, renderOrder: 100 + y - 1 }); } });   // 내리친 자리 균열
    if (!next) { let u = 0; const left = s.vx < 0, height = 60 / .75 * P.size * kk;   // 마지막 착지: 내리침 → 버팀
      ent({ x, y, update(dt) { u += dt; return u < P.hold[0] + P.hold[1]; }, draw() { const c = u < P.hold[0] ? 4 : 5, [fx, fy] = footAt(stageArt(id, 'body'), x, y, height, left, c); skillSheet(stageArt(id, 'body'), null, 6, c, fx, fy, height, Math.min(1, (P.hold[0] + P.hold[1] - u) / .06), { ground: fy, base: true, scene: true, add: false, keep: true, flip: left, lift, renderOrder: 100 + y + 2 }); } }); }
  }
  function drawLeapShot(s) {
    const P = LEAP_SHOT[s.source.id], id = s.source.id, H = s.hop, L = Math.hypot(H.x1 - H.x0, H.y1 - H.y0) || 1, kk = leapK(s);
    const u = clamp(Math.hypot(s.x - H.x0, (s.gy ?? s.y) - H.y0) / L, 0, 1), left = H.x1 < H.x0, a = Math.atan2(H.y1 - H.y0, H.x1 - H.x0);
    let alpha = 1, cell = u < .12 ? (H.first ? 0 : 4) : u < .3 ? 1 : u < .62 ? 2 : u < .9 ? 3 : 4;   // 첫 도약은 웅크렸다가, 다음 도약은 내리친 자세에서 바로
    if (u >= 1) {   // 게임 2: 아무도 안 맞고 찍은 자리에 닿았으면 내리침 → 버팀으로 끝내요 (탄은 계속 날아가지만 산사람은 그 자리에서 사라져요)
      const w = cleanTime - (H.doneAt ??= cleanTime), total = P.hold[0] + P.hold[1];
      if (w >= total) return;
      cell = w < P.hold[0] ? 4 : 5; alpha = Math.min(1, (total - w) / .06);
    }
    const mx = (H.x0 + H.x1) / 2, my = (H.y0 + H.y1) / 2, as = L * P.arc;
    if (u < 1) skillSheet(stageArt(id, 'fx2'), null, 6, Math.min(5.999, u * 5.5), mx, my - as / 2, as, 1, { ground: my, scene: true, add: false, keep: true, flip: left, angle: left ? a - Math.PI : a, renderOrder: 100 + my - 2 });   // 도약 호
    const bx = H.x0 + (H.x1 - H.x0) * u, by = H.y0 + (H.y1 - H.y0) * u;   // 바닥 길 (도끼 자리는 손 높이라 쓰지 않아요)
    const bs = 60 / .75 * P.size * kk, [fx, fy] = footAt(stageArt(id, 'body'), bx, by, bs, left, cell);
    skillSheet(stageArt(id, 'body'), null, 6, cell, fx, fy - Math.sin(u * Math.PI) * P.lift * kk, bs, alpha, { ground: fy, base: true, scene: true, add: false, keep: true, flip: left, renderOrder: 100 + by + 2 });
  }
  // 튕기는 도끼 (슬로바키아 2): 맞으면 가까운 다음 외계인으로 (최대 3번)
  function ricochet(a, s) {
    if (s.bounces <= 0) return;
    const nx = targetsOf(G.hero).filter(b => !b.dead && !b.entering && !s.chain.has(b) && onSkillFloor(b) && Math.hypot(b.x - a.x, b.y - a.y) < 240).sort((p, q) => Math.hypot(p.x - a.x, p.y - a.y) - Math.hypot(q.x - a.x, q.y - a.y))[0];
    if (!nx) return;
    const ex = nx.x - a.x, ey = nx.y - a.y, d = Math.hypot(ex, ey) || 1, sp = TEMP.SHOT_SPEED;
    const ns = Object.assign({}, s, { x: a.x, y: a.y, vx: ex / d * sp, vy: ey / d * sp, life: .9, age: 0, bounces: s.bounces - 1, ox: 0, oy: 0, y0: a.y, gy: a.y, ty: a.y - 22, artHit: false, launched: false }, s.hop ? { hop: { x0: a.x, y0: a.y, x1: nx.x, y1: nx.y, n: (s.hop.n || 1) + 1 } } : {});
    if (ns.hop && LEAP_SHOT[s.source?.id]) ns.crew = leapCrew(ns, ns.hop, ns.hop.n);   // 게임 1 r147: 2번째 착지 2명, 3번째부터 3명 (그림만)
    G.shots.push(ns);
    return true;
  }
  // ---- 스킬 시전감 (GDD 0-20, 사용자 "전부 추천대로" 2026-11-27) ----
  // 시험 3개 먼저(한국 1·스위스 1·룩셈부르크 1). 사용자 확인 뒤 나라를 늘려요
  const FEEL_ALL = true;   // 사용자 "57개 스킬에도 넓혀" (2026-11-27) · false면 아래 시험 3개만
  const FEEL = new Set(['korea', 'switzerland', 'luxembourg']);
  const feelOn = (h = activeSkill?.hero ?? G.hero) => FEEL_ALL || FEEL.has(h.country.key);
  // 시간은 style-guide "스킬 시전 동작" 표 (디자인팀 9e253d1)
  const BLINK_PREP = .16;   // 네덜란드2 순간이동 준비 0.06 → 0.16초 (Codex 상의, 사용자 "반영" 2026-12-09): 사람이 볼 수 있게, 시전감 설정과 상관없이
  const FEEL_T = { BOW_REL: .15, BOW_FLY: .30, BOW_BACK: .10, THROW_PREP: .10, THROW_REL: .15, THROW_BACK: .10, DASH_PREP: .06, DASH_BACK: .12, AREA_PREP: .10, AREA_HIT: .05, AREA_BACK: .10, AIM_PREP: .08 };
  // 조준한 자리에서 그림도 판정도 나오는 스킬 (사용자 2026-12-06 "전부 프랑스처럼" · "맞는 범위도 같이 옮김"): 예전엔 장수 자리에서 나가던 것. 연결체는 그대로 없어요(바로 발동)
  // 기존 몸 둘레 스킬의 효과를 조준점으로 옮겨요 (사용자 2026-12-14 모두 제안대로)
  const TARGET_SKILL_ORIGINS = new Set(['orbit', 'spinMove', 'fear', 'phalanx', 'crack', 'pole', 'arcs8', 'gust', 'cone', 'pull', 'half', 'lastHit']);
  // (사용자 2026-12-14 모두 제안대로, 클릭한 상대가 안쪽에)
  const FAN_ORIGIN_BACK = { cone: null, gust: 60 };   // 클릭점에서 물리는 거리: 부채꼴은 자기 꼭짓점 거리(mod.back 82), 바람은 60 — 150이면 상대가 범위 밖 (Claude 측정 2026-12-14)
  const usesFanOrigin = k => k === 'cone' || k === 'gust';
  const skillMovedToTarget = sk => TARGET_SKILL_ORIGINS.has(sk.mod?.k);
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
  // 스킬 쓰는 동안 항상 무적 (사용자 2026-12-12, GDD 3-00): 준비(skillDebit)부터 시전·돌진·연사·탈것 끝까지 — 남는 장판·소환물 시간은 빼요. 표시는 기존 무적 빛(castOutline)
  //   끝난 뒤 1초까지 (사용자 2026-12-15 "스킬 지나고 1초 지날때까지", GDD 3-00, 게임 1·2 공통): 버튼을 누른 순간부터 시전이 끝나고 CAST_TAIL초 뒤까지 무적 · 그 마지막 1초는 장수가 깜빡여요 · 공격 속도 같은 다른 효과는 안 붙어요
  const CAST_TAIL = 1;
  const castingNow = h => !!(h.cast || h.dash || h.barrage || h.skillDebit != null || h.skillBattery?.mount());
  const castTailOn = h => G.scene === 'play' && !h.dead && h.castTail > 0 && !castingNow(h);   // 시전이 끝난 뒤 남은 무적(깜빡이는 동안)
  const castInvulnerable = h => G.scene === 'play' && !h.dead && (castingNow(h) || h.castTail > 0);
  G.dbgCastTail = i => { const f = G.fighters[i]; return { casting: castingNow(f), tail: +(f.castTail || 0).toFixed(2), blink: castTailOn(f) }; };   // 시험용
  G.dbgProtected = i => fighterProtected(G.fighters[i]);   // 시험용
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
  const CANNON = { PREP: .10, INTERVAL: .30, COUNT: 6, FLY: .30, FADE: .30, AIM_MIN: 60, AIM_MAX: 300, SPREAD: 0 };
  const cannonMax = () => Math.hypot(FIELD.W, FIELD.H);   // 포 조준 거리도 맵 전체 (사용자 2026-12-13 "스킬 클릭한 자리 그대로", 기획 EDD2-42) — 예전 300   // 조준 거리 (사용자 2026-11-28 "범위 안에서 마음대로")

  const IMPACT_LIGHT = false;
  const KOREA_ART = {
    'aura-water': 4, 'aura-fire': 4,   // 원소 기운 (디자인 52c1b9f): 한국1 물·한국2 불 — 그림이 없으면 koreaCell이 건너뛰어요 (QA F1 7053b9a)
    'korea-1-act': 4, 'korea-1-hit': 6, 'korea-dust': 6,
    'korea-2-act': 4, 'korea-2-blast': 6, 'korea-burn': 4,
    'korea-fire-ground': 4, 'korea-ground': 6, 'korea-debris': 6,
  };

  // 한국 그리기 배율 (디자인 판단 2026-12-02: 원본 512가 충분히 커서 다른 나라 끝 터짐만큼 눈에 띄게, 판정 그대로)
  const KOREA_DRAW = 1.5;
  function koreaCell(key, frame, x, y, size, alpha = 1, options = {}) {
    const name = 'skill/seq/' + key, count = KOREA_ART[key] || 5;
    skillSheet(name, null, count, frame, x, y, size, alpha, options.angle != null && options.dir == null ? { ...options, dir: options.angle } : options);   // 한국 거북선·포탄·부딪침도 16방향 (EDDIE-77)
  }

  const skillSize = id => (id === 'korea' || id?.startsWith('korea-')) ? 1 : 1.5;
  function skillSheet(name, fallback, count, frame, x, y, size, alpha, options = {}) {
    if (options.dir != null) { const d = dirArt(name, options.dir); if (d.name !== name) { name = d.name; options = { ...options, facing: true, angle: options.dir, flip: d.flip }; } }   // 16방향 그림 (EDDIE-77): 받아 둔 방향 칸이 있으면 그 칸 — 돌리지 않고 왼쪽은 좌우 뒤집기
    if (!UI.img[name]?.naturalWidth) name = fallback;
    if (!UI.img[name]?.naturalWidth || alpha <= 0) return;
    drawSkillCell(name, count, frame, x, y, options.angle || 0, size, alpha, options);
  }

  function skillRecoil(a, dx, dy, beat = false) {
    if (a.type === 'hero' && (fighterProtected(a) || DUEL.skillReact[activeSkill?.id])) return;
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
    if (oneBodyRide(source.id)) return;   // 한 몸 탈것(B2-018 일본1 · 0-33 C 스팀 RIDE_ART 5개도, 게임 1과 같음): 도착 자리(장수 발밑)에 물기둥·바닥 자국·파편을 안 남겨요 — 맞는 그림은 상대 자리에만 (GDD 0-33, 스팀판)
    skillTrace(source, x, y);
    if (!UI.img[skillExtra(source.id, 'hit')]?.naturalWidth) return;
    sfx('skillBurst', x, y, SCENE_SKILL.hitLife, { source, size });
    skillDebris(x, y, 4, [0, 1, 2, 3, 4, 5], undefined, debrisArt(source.hero ?? G.hero));
  }

  function skillBlast(source, x, y, radius) {
    if (source.blast && G.combatT - source.blast.t < .10 &&
      Math.hypot(x - source.blast.x, y - source.blast.y) < Math.max(24, radius)) return;
    const beat = source.beat ? 0 : .05;
    source.blast = { x, y, t: G.combatT, beat };
    const size = clamp(radius * 2, 72, 165) * 1.5;
    sfx('skillBurst', x, y, SCENE_SKILL.hitLife, { source, size, beat });
    skillTrace(source, x, y);
    skillDebris(x, y, 4, [0, 1, 2, 3, 4, 5], undefined, debrisArt(source.hero ?? G.hero));
    if (beat) {
      source.beat = true;
      if (!SKILL_MOTION[source.id]) skillImpactBeat(x, y, 3);
    }
  }

  function skillImpactBeat(x, y, amount) {
    if (activeSkill?.id && DUEL.skillReact[activeSkill.id]) return;
    if (skillShakeEnabled()) sfx('skillShake', x, y, .08, { amount });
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
    skillDebris(cx, cy, 3, [2, 3, 4, 5, 0, 1], Math.atan2(dy, dx), debrisArt(source.hero ?? G.hero));
    if (dash) {
      const side = Math.sign(ey * dx - ex * dy) || (source.side = -(source.side || -1));
      skillRecoil(a, -dy * side, dx * side, beat ? .03 : 0);
      AUDIO.play('impSmash');
      if (beat) { source.beat = true; skillImpactBeat(cx, cy, 2); }
    } else if (last && !source.beat) {
      source.beat = true;
      if (!DUEL.skillReact[source.id] && !SKILL_MOTION[source.id] && skillShakeEnabled()) sfx('skillShake', cx, cy, .08, { amount: 2 });
    }
  }

  // 맞는 그림이 닿는 순간(skillContact)밖에 없는 5개만 그 자리에 hit 시트 (QA EDDIE-14 ④, 나머지는 47f대로 작은 섬광)
  const CONTACT_HIT_SHEET = new Set(['usa-1', 'canada-1', 'italy-2', 'slovakia-2', 'mexico-1', 'france-2']);   // 프랑스2 백마 돌진(게임 1 2026-12-13): 닿은 상대마다 금빛 충돌 섬광(hit) — 끝 착지 공통 터짐을 뺐어서
  function drawSkillImpact(e) {
    const { source, x, y } = e, scene = SCENE_SKILL;
    if (source.id === EAGLE_RIDE.id && hasStageFx(source.id) && e.type !== 'skillContact') return;
    const t = e.impactAge ?? e.t;
    if (e.type === 'skillContact' && !CONTACT_HIT_SHEET.has(source.id)) return;
    if (e.type === 'skillContact') {   // 닿는 스킬(돌진·던지기·연속 찌르기)도 맞은 자리에 hit 시트 — 47f에서 빠졌던 것 (QA EDDIE-14 ④ 2026-12-02)
      const alpha = clamp(1 - (t - scene.hitLife) / scene.hitFade, 0, 1);
      skillSheet(skillExtra(source.id, 'hit'), 'skill/seq/common-impact', SKILL_COMPONENTS.hit,
        Math.min(SKILL_COMPONENTS.hit - 1, Math.floor(t / scene.hitFrame)), x, y + 4, scene.hit * .7 * skillFxRatio(source.id, source), alpha,
        { ground: y + 4, base: true, top: true, scene: true, layer: 'hit', coatHit: e, dir: SKILL_ANG[source.id] });
      return;
    }
    if (e.type === 'skillTrace') {
      const expanding = t < scene.groundSwitch;
      const size = (expanding ? scene.ground : scene.groundRest) * skillFxRatio(source.id, source);
      const alpha = clamp((scene.groundLife - t) / (scene.groundLife - scene.groundFadeAt), 0, 1);
      skillSheet(skillExtra(source.id, 'ground'), null, SKILL_COMPONENTS.ground,
        expanding ? Math.floor(t / scene.frame) : 4, x, y + 6, size, alpha,
        { flat: true, ground: y + 6, height: size * scene.groundDepth, add: false, scene: true });
      return;
    }
    const alpha = clamp(1 - (t - scene.hitLife) / scene.hitFade, 0, 1);
    skillSheet(skillExtra(source.id, 'hit'), 'skill/seq/common-impact', SKILL_COMPONENTS.hit,
      Math.min(SKILL_COMPONENTS.hit - 1, Math.floor(t / scene.hitFrame)), x, y, scene.hit * skillFxRatio(source.id, source), alpha,
      { flat: true, height: scene.hit * .65, scene: true, coatHit: e, dir: SKILL_ANG[source.id] });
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
    const alpha = (gathering ? progress : clamp(Math.min(age / prep, (scene.auraEnd + scene.auraFade - age) / scene.auraFade), 0, 1)) * skillEndFade(source);   // 스팀판 GDD 0-33: 스킬이 끝나면 기운도 0.2초에
    const frame = gathering ? Math.min(3, Math.floor(progress * 4)) : Math.floor(age / scene.frame);
    const scale = gathering && !reduceMotion ? 1.25 - .25 * progress : 1;
    const x = ride?.riderX ?? h.x, y = ride?.riderY ?? h.y, ground = ride?.y ?? h.y;
    const lift = ride?.eagle ? ride.lift : 0;
    if (oneBodyRide(source.id)) return;   // 한 몸 탈것(B2-018 일본1 파도 · 0-33 C 스팀 RIDE_ART 5개도, 게임 1과 같음): 시트에 물결이 이미 있어 원소 기운 기둥을 안 겹쳐요 (스팀판)
    if (NO_COMMON_FX.has(source.id)) return;   // 장수 원소 기운도 안 그림 (게임 1 프랑스1)
    skillSheet(MOTION_ART[source.id]?.aura || 'skill/seq/aura-' + SKILL_AURAS[h.country.key][n - 1], null, 4,
      (frame + (front ? 2 : 0)) % 4, x, y + (ride?.eagle ? lift : 4), (front ? scene.auraFront : scene.auraBack) * scale,
      alpha * (front ? scene.frontAlpha : 1) * (ride?.eagle ? .5 : 1),
      { ground, lift, base: true, scene: true, renderOrder: front ? SCENE_ORDER.front : SCENE_ORDER.back });
  }

  // 스킬 전용 파편 그림이 있으면 그걸(체코1, EDDIE-47 r35), 없으면 나라 파편
  const NO_COMMON_FX = new Set(['france-1', 'canada-2', 'france-2']);   // 공통 연출(입자·쿵 먼지 고리·휩쓸기 호·움직임 파동·바닥·장수 기운)도 안 그리는 스킬 (게임 1 사용자 2026-12-13 "프랑스 1번 스킬 공통효과 없애줘") — 디자인 스킬 그림·판정·소리는 그대로
  const NO_COMMON_DEBRIS = new Set(['turkiye-1', 'france-1', 'canada-2', 'france-2']);   // 나라 공통 조각을 안 쓰는 스킬 (게임 1 983196b7 튀르키예1: 사용자 2026-12-12 "공통 효과 없애세요")
  function debrisArt(h = G.hero) { const id = activeSkill?.id, own = id && skillExtra(id, 'debris'); return own && UI.img[own]?.naturalWidth ? own : NO_COMMON_DEBRIS.has(id) ? null : skillExtra(h.country.key, 'debris'); }
  function skillDebris(x, y, count, frames, angle, name = skillExtra('korea', 'debris'), cleanId) {
    if (name === null) return;   // 공통 조각 없음 (NO_COMMON_DEBRIS)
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
    big = false;   // 게임 1 GDD 0-30 (사용자 2026-12-10 "2.2초 포격이 끝나는 모션그래픽까지만"): 마지막 큰 한 발도 그림은 다른 포탄과 같은 작은 터짐 — 끝 큰 터짐(fx3)·보물 더미 안 그려요. 피해·범위·밀기·흔들림은 그대로(부른 쪽 shot.last)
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
      koreaCell('korea-1-hit', Math.floor(t / .04), x, y - e.height, 144 * KOREA_DRAW, 1, { ground: y, angle: e.angle, layer: 'hit', top: true });   // QA M20: 1.5배 + 적(보스)보다 항상 앞
    } else if (e.type === 'koreaDust') {
      koreaCell('korea-dust', Math.min(5, Math.floor(t / .12)), x, y, 72,
        .5 * clamp((e.life - t) / (e.life - .25), 0, 1) * cleanFade(e.clean), { base: true, add: false, renderOrder: 99, layer: 'after' });
    } else if (e.type === 'koreaBlast') {
      if (t < .36) { const bs = (e.big ? 150 : 100) * KOREA_DRAW, bf = Math.floor(t / .06), [bx, by] = centerAt('skill/seq/korea-2-blast', x, y, bs, false, bf, e.big ? markR('korea-2') : 0); koreaCell('korea-2-blast', bf, bx, by, bs, 1, { ground: by, base: true, layer: 'hit' }); }   // 터짐 가운데 = 포탄이 떨어진 자리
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
    // 예비 도형 (그림이 없을 때만 — EDDIE-60): statusRing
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
      if (!floorFit('status-ring-' + kind, loopFrame(), a.x, a.y + 2, size / 2, size / 2, { color: STATUS.COLOR[kind], alpha: statusDecal.alpha, order: 94 })
        && !floorFit('status-ring-stun', loopFrame(), a.x, a.y + 2, size / 2, size / 2, { color: STATUS.COLOR[kind], alpha: statusDecal.alpha, order: 94 })
        && !UI.img['extra/status-ring-stun'] && !UI.img['extra/status-ring-' + kind])   // 받는 중이면 아무것도 안 그려요 (EDDIE-81 A) — 코드 고리는 그림을 아예 안 부를 때만   // 그 상태 그림을 안 불러왔으면 기본 표식을 상태 색으로 (코드 원 안 씀)   // 디자인 status-ring-<상태> (EDDIE-65 2묶음)
        R3D.decal(statusRing(kind), a.x, a.y + 2, size, size * .62, statusDecal);
      const id = slot.zonePower > (slot.zone || slot.left > 0 ? slot.power : 0) ? slot.zoneId : slot.id;
      const name = id === slot.zoneId ? slot.zoneArt : slot.art;
      if (id === 'korea-1') continue;   // 게임 1 GDD 0-30 (2026-12-10): 거북선 연기 남는 그림(korea-1-after) 안 그려요 — 느림 상태 고리는 위에서 그대로
      if (cleanTime - (a.skillAfter?.get(id)?.start ?? -Infinity) < SCENE_SKILL.afterLife ||
          !name || HIDE_ART.has(name) || !UI.img[name]?.naturalWidth || afters >= CLEAN.linger ||   // 숨긴 그림(HIDE_ART)은 상대 밑 남는 그림으로도 안 그려요 (게임 1 2026-12-13: 프랑스1 after가 여기로 새던 것)
          cleanTime < (cleanHits.get(id)?.dimUntil ?? 0)) continue;
      const elapsed = slot.left > 0 ? slot.elapsed : G.combatT;
      const frame = Math.floor(elapsed / .08) % SKILL_COMPONENTS.after;
      statusDecal.alpha = .7 * clamp(slot.zone || slot.zonePower ? 1 : Math.max(slot.left, slot.artLeft) / .1, 0, 1);
      R3D.decal(R3D.cellTex(name, 'ground-muted', SKILL_COMPONENTS.after, frame),
        a.x, a.y + 2, a.r * 2.8, a.r * 1.8, statusDecal);
      afters++;
    }
  }

  function endTurtle(h, d) {
    const cast = h.cast, x = h.x, y = h.y, dx = Math.cos(cast.ang), dy = Math.sin(cast.ang);
    const elapsed = d.t - d.dur;
    cast.end = { t: cast.t - elapsed, x, y };
    if (HIT3.ids.has('korea-1')) { const src = d.source ?? activeSkill, life = hit3Left(src), angle = cast.ang, side = Math.cos(angle) < 0 ? -1 : 1; let t = 0;   // 타격 3초 (게임 1): 거북선이 멈춘 자리에 남아 들이받기 반복 (그림만)
      if (life > .2 && !EDITION.skillCleanEnd) ent({ x, y, update(dt) { t += dt; return t < life; }, draw() { const a = clamp((life - t) / .18, 0, 1), p = { x: x + side * 10, y, center: y - 34 + (reduceMotion ? 0 : Math.sin(t * 28) * 1.5), side, angle, alpha: a, t: t + 1 };
        withCleanLayer('korea-1', 'body', () => drawTurtleArt(p)); withCleanLayer('korea-1', 'auraFront', () => drawTurtleArt(p, true)); } }); }
    // 게임 1 GDD 0-30 (사용자 2026-12-10): 거북선이 멈춘 뒤 연기(korea-dust)·끝 큰 터짐(fx3)·잔해 안 그려요 — 연기 부채꼴 판정·느림은 그대로
    after(TURTLE.SMOKE - elapsed, () => {
      hitCircle(x, y, d.mod.r, d.base * d.mod.smoke, {
        dx, dy, turtle: true, test: (a, ex, ey) => d.hit.has(a) || ex * dx + ey * dy >= Math.hypot(ex, ey) * Math.SQRT1_2,
        each: a => applyStatus(a, 'korea-1'),
      });
      AUDIO.play('impact');
    }, cast);
  }

  function startCannon(o) {
    startSkillBattery(o, 'korea-2');
  }

  function startSkillBattery(o, id) {
    const korea = id === 'korea-2', ram = RAM_SHIP[id], cannon = korea;   // 네덜란드1 = 포탄 대신 배 돌진 (게임 1 8566a2b0 사용자 2026-12-12)
    const h = G.hero, floor = FIELD.floor, R = SKB.AREA_R;
    const x = korea ? clamp(h.x - o.dx * 24 - o.dy * 18, floor.x0 + 12, floor.x1 - 12) : h.x;
    const y = korea ? clamp(h.y - o.dy * 24 + o.dx * 18, floor.y0 + 22, floor.y1) : h.y;
    const origin = skillTip(h), shots = [], offsetX = x - h.x, offsetY = y - h.y;
    // 탑승 시전의 스킬 판정은 확정한 목표를 사용 (사용자 2026-12-14 모두 제안대로)
    const ramTime = ram ? ramTravelTime(Math.hypot(o.tx - x, o.ty - y)) : 0;
    h.poseFollow = null;
    castStart('cannon', CANNON.PREP, o.ang, { pending: true });
    const cast = h.cast;
    const lastFire = CANNON.INTERVAL * CANNON.COUNT;
    const duration = lastFire + CANNON.FADE;
    const count = korea ? CANNON.COUNT : id === 'netherlands-1' ? o.mod.n
      : id === 'czechia-1' ? Math.ceil(duration / SKB.ZONE_TICK) : id === 'portugal-1' ? 3 : 2;
    const fireAt = i => {
      if (id === 'czechia-1') return i * SKB.ZONE_TICK;
      // 프랑스 2타는 첫 타의 기상 무적이 시작되기 전에 발사해요 (사용자 2026-12-14 모두 제안대로)
      if (id === 'france-1') return lastFire / count + i * CANNON.INTERVAL * 2;
      return (i + 1) * lastFire / count;
    };
    const bodySize = id === 'netherlands-1' ? 150 : SCENE_SKILL.rideBody;
    const target = (battery, distance, r) => ({
      x: clamp(battery.x + battery.aimDir.x * distance, floor.x0 + Math.min(r, 24), floor.x1 - Math.min(r, 24)),   // 벽 끝까지 조준되게 여유는 24px만 (위로 밀어도 원이 따라가요)
      y: clamp(battery.y + battery.aimDir.y * distance, floor.y0 + Math.min(r, 24), floor.y1 - Math.min(r, 24)),
      r,
    });
    const battery = {
      cleanId: id, korea, cannon, owner: cast, x, y, angle: o.ang, t: 0, mounted: true, aimDir: { x: o.dx, y: o.dy }, aimDist: clamp(Math.hypot(o.tx - x, o.ty - y), CANNON.AIM_MIN, cannonMax()), castTarget: { x: o.tx, y: o.ty },   // 사용자 2026-11-28: 범위 안 아무 곳이나 조준 (거리도 고름)
      firing() { return !!this.mount() && (!korea || this.t < CANNON.PREP + lastFire); },
      autoN: 0,
      syncAim() {
        if (ram) return;
        this.x = h.x + offsetX;
        this.y = h.y + offsetY;
        const stick = localStick(h), aimed = hasCmdAim(h);
        const dx = stick ? rstick.x : aimed ? h.cmd.aimX - this.x : 0;
        const dy = stick ? rstick.y : aimed ? h.cmd.aimY - this.y : 0;
        const length = Math.hypot(dx, dy);
        if (length) this.aimDir = { x: dx / length, y: dy / length };
        // 거리: PC = 커서 자리 그대로, 폰 = 오른쪽 조이스틱을 민 만큼 (손 떼면 마지막 자리) · 최대 CANNON.AIM_MAX
        if (stick) this.aimDist = CANNON.AIM_MIN + (cannonMax() - CANNON.AIM_MIN) * clamp((Math.hypot(rstick.x, rstick.y) - .3) / .65, 0, 1);
        else if (aimed && length) this.aimDist = clamp(length, CANNON.AIM_MIN, cannonMax());
        this.angle = Math.atan2(this.aimDir.y, this.aimDir.x);
        h.dir = this.aimDir;
      },
      basicTarget() { return target(this, this.aimDist, 42); },   // 기본 포탄도 같은 조준점으로
      basicShot(dmg) {
        if (ram) return;   // 배 돌진은 쏘지 않아요 (게임 1 사용자 2026-12-12 "먼가를 쏘고 이런거 안해도될듯") — 타는 동안 기본 공격 없음
        if (!cannon) {
          if (id === 'czechia-1') {
            const { x, y } = this, { x: dx, y: dy } = this.aimDir, speed = TEMP.SHOT_SPEED * .75;
            addBasicShot({ kind: 'quake', x: x + dx * 24, y: y + dy * 24, vx: dx * speed, vy: dy * speed,
              dmg, radius: 20, life: .4 * reachMul(id), age: 0, hits: new Set() }, h);   // 짧은 스킬 넓힘: 충격파가 220까지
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
        // 탑승 스킬은 시전 때 확정한 방향으로 부채꼴을 판정해요 (사용자 2026-12-14 모두 제안대로)
        const dx = basic ? this.aimDir.x : o.dx;
        const dy = basic ? this.aimDir.y : o.dy;
        const r = (basic ? RANGE[o.mod.k] : aimR(o.sk, id, this.source)) * scale;
        const wind = id === 'portugal-1';
        const [x, y] = !basic ? [o.effectX, o.effectY] : wind ? [this.x, this.y]
          : coneOrigin(this.x, this.y, this.x + dx * this.aimDist, this.y + dy * this.aimDist, o.mod.back * scale);
        const options = { dx, dy, basicCannon: basic, motionQuiet: true,
          test: (a, ex, ey) =>
            (!basic || a.type === 'structure' || !structureOnLine(this.x, this.y, a.x, a.y)) &&
            (ex === 0 && ey === 0 || ex * dx + ey * dy > Math.hypot(ex, ey) * (wind ? 0 : .5)) };
        if (wind && !basic) options.each = a => { applyStatus(a, id, dx, dy); if (PT_WAVE[id]) waveHit(a, dx < 0); };   // 게임 1 r144: 파도에 맞은 상대마다 hit (그림만)
        hitCircle(x, y, r, dmg, options);
        if (!(PT_WAVE[id] && !basic)) sfx('batteryImpact', x, y, .3, { source: this.source, r, angle: Math.atan2(dy, dx), sweep: true, wind });   // 게임 1 r144: 옛 바람 줄기·물보라·공통 효과 뺌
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
      aim() {
        const r = korea ? RANGE.cannonBig : ram ? ram.r : aimR(o.sk, id, this.source);
        return { ...this.castTarget, r };
      },
      ramHit: new WeakMap(),
      ramStep(age) {
        // 배와 장수는 목표까지 이동하고 뱃머리 판정은 끝에서 목표에 닿아요 (사용자 2026-12-14 모두 제안대로)
        const q = clamp(age / ramTime, 0, 1);
        h.x = x + (o.tx - x) * q;
        h.y = y + (o.ty - y) * q;
        this.x = h.x; this.y = h.y;
        if (DUEL.landmark?.climb) {
          h.ramp = h.lastRamp = null;
          h.level = topLevelAt(h.x, h.y); h.high = h.level > 0;
        }
        this.source.impactLevel = lvl(h);
        const hx = h.x + o.dx * ram.ahead * (1 - q), hy = h.y + o.dy * ram.ahead * (1 - q);
        this.source.hitReactions = new WeakSet();
        withSkill(this.source, () => hitCircle(hx, hy, ram.r, o.dmg * ram.mul, {
          dx: o.dx, dy: o.dy, knock: ram.knock, motionQuiet: true, periodic: true,
          test: a => !(this.ramHit.get(a) > age - ram.every),
          each: a => this.ramHit.set(a, age),
        }));
      },
      shellTarget(i, aim = this.aim()) {
        if (!korea) return { ...aim, r: RANGE.projectile * (i === count - 1 ? RANGE.bigLast : 1) };
        const last = i === CANNON.COUNT - 1;
        const a = o.ang + i * Math.PI * 2 / (CANNON.COUNT - 1);
        const offset = last ? 0 : R * CANNON.SPREAD;   // 작은 포탄도 찍은 자리에 (사용자 2026-12-16): 예전 .45(둘레 63에 고리 모양 — 포탄 반지름 55라 찍은 자리엔 마지막 큰 포탄만 닿았어요)
        const { x, y } = clampAim(aim.x + Math.cos(a) * offset, aim.y + Math.sin(a) * offset);
        const level = topLevelAt(x, y), r = last ? RANGE.cannonBig : RANGE.cannonSmall;
        return { x, y, r: r * loungeScale(x, y, level, r), level };
      },
      mount() {
        if (h.dead || !this.mounted || this.t < CANNON.PREP || this.t >= CANNON.PREP + duration) return null;
        const x = h.x + offsetX, y = h.y + offsetY;
        const side = Math.cos(this.angle) < 0 ? -1 : 1;
        if (korea) return { y, riderX: x - side * 18, riderY: y - 30 };
        const seat = mountBodyShown(id) ? BODY_SEATS[id] || BODY_SEATS.default : { dx: 0, lift: 0 };   // 몸 그림이 안 보이는 스킬(포르투갈1: 배는 조준 자리 fx 그림에)은 장수를 띄우지 않아요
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
        if (!ram && this.mount()) this.syncAim();
        if (ram && this.mount()) this.ramStep(age);
        if (before < 0 && age >= 0) {
          if (h.cast === cast) {
            finishCast(h);
            h.cast = null;
            h.attackLock = 0;
          }
          AUDIO.play('impact');
        }
        while (!ram && (this.mounted || korea) && this.autoN < count && age + 1e-9 >= fireAt(this.autoN)) {
          const i = this.autoN++, last = i === count - 1;
          if (!cannon) {
            if (id === 'czechia-1') {
              hitCircle(o.tx, o.ty, aimR(o.sk, id, this.source), o.dmg * CZECH_RIDE_TICK,   // 0.5초마다 ×0.15 = 5번 합 ×0.75 (기획 GDD 0-21 2026-11-30)
                { heavy: false, main: false, periodic: true, motionQuiet: true });
              this.pulseAt = age;
              AUDIO.play('impact');
            } else {
              this.source.hitReactions = new WeakSet();
              this.sweep(o.dmg * (id === 'portugal-1' ? PORTUGAL1_WIND[i] ?? o.mod.mul / count : o.mod.mul / count));
            }
            continue;
          }
          const { x: tx, y: ty, r, level } = this.shellTarget(i);
          const when = fireAt(i), p = this.pose();
          const ca = Math.cos(p.rot), sa = Math.sin(p.rot);
          const muzzle = {
            x: p.x + p.side * 36 * ca + 12 * sa,
            y: p.y - 30 + p.side * 36 * sa - 12 * ca,
          };
          shots.push({ tx, ty, last, r, level, when, path: skillFlightPath(muzzle, Math.max(p.y, muzzle.y), tx, ty) });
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
            if (!shot.basic) this.source.last = shot.last;
            withSkill(shot.basic ? null : this.source, () => {
              hitCircle(shot.tx, shot.ty, shot.r, shot.dmg ?? o.dmg * (shot.last ? o.mod.last : o.mod.mul),
                { basicCannon: shot.basic, motionQuiet: true, periodic: true });
            });
            sfx('batteryImpact', shot.tx, shot.ty, .3, { source: this.source, r: shot.r, angle: this.angle });
            AUDIO.play(shot.last ? 'impSmash' : 'impact');
            continue;
          }
          const previousLevel = landingLevel;
          landingLevel = shot.level;
          try {
            hitCircle(shot.tx, shot.ty, shot.r, shot.dmg ?? o.dmg * (shot.last ? .5 : .25), {
              knock: shot.last ? 40 : 20, basicCannon: shot.basic,
              each(a, dx, dy) {
                a.koreaBurn = Object.assign(cleanEffect('korea-2', 'after', 1.6), { from: activeSkill });   // from = 정리용 (GDD 0-33)
                if (shot.basic) {
                  const kb = 20 * (a.type === 'boss' ? STATUS.BOSS_MUL : 1) * STATUS.KNOCK_DRAG;
                  a.kb = dx || dy ? { x: dx * kb, y: dy * kb } : { x: o.dx * kb, y: o.dy * kb };
                }
              },
            });
          } finally {
            landingLevel = previousLevel;
          }
          koreaBlast(shot.tx, shot.ty, shot.last);
          AUDIO.play(shot.last ? 'impSmash' : 'impact');
        }
        if (((this.mounted || korea) && age < duration) || shots.some(x => !x.landed)) return true;
        if (ram) ramShipEnd(this.source, o.tx, o.ty);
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
          if (!PT_WAVE[id] && !oneBodyRide(id)) drawSceneBody(id, p.x, p.y, 0, p.angle, frame, bodySize, p.alpha, true, h);   // 포르투갈1 (게임 1 r144): 배 탑승 그림 뺌 · 한 몸 시트가 있으면(스팀 체코1·네덜란드1) 포대 몸을 또 그리지 않아요 — 배·수레가 두 개 겹쳤어요 (게임 1 7f28c5c4)
          if (id === 'czechia-1' && this.mount()) {
            const t = age - this.pulseAt, radius = aimR(o.sk, id, this.source);
            const e = { source: this.source, x: o.tx, y: o.ty, t };
            motionGround(e, e.x, e.y, radius * 2, p.alpha * (.45 + .55 * Math.max(0, 1 - t / .3)), 0, radius * 2);
            motionRing(e, radius, p.alpha * .55);
            motionFlash(e, e.x, e.y, t, radius);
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
    if (PT_WAVE[id]) waveRun(battery, lastFire / count, aimR(o.sk, id), { x: o.effectX, y: o.effectY, left: o.dx < 0 });   // 포르투갈1 (게임 1 r146): 배·바람 대신 집채만 한 파도 — 판정은 sweep 그대로, 파도는 그 판정 자리에
    h.skillBattery = battery;
  }

  function drawKoreaFireball({ x, y, z, dx, dy, dz }, age, big) {
    koreaShadow(x, y, z, 8, .28);
    const p = { ...R3D.proj(x, y, z) }, next = R3D.proj(x + dx * .01, y + dy * .01, z + dz * .01);   // proj는 같은 객체를 돌려줘서 먼저 복사 (EDDIE-74: 전엔 각도가 늘 0)
    const angle = Math.atan2(next.y - p.y, next.x - p.x);
    koreaCell('korea-2-act', Math.floor(age / .08) % 4, x, y, (big ? 78 : 62) * KOREA_DRAW, 1,
      { ground: y, lift: z, angle, add: false, layer: 'act' });
  }

  // QA 고침 2026-11-27: 같은 꼭짓점을 조준 표시와 발동에 사용해요.
  function coneOrigin(x, y, tx, ty, offset) {
    const dist = Math.hypot(tx - x, ty - y);
    const back = dist > 0 ? Math.min(offset, dist) / dist : 0;
    return [tx + (x - tx) * back, ty + (y - ty) * back];
  }

  // 균열은 목표 자리에서 시전 방향으로 뻗어요 (사용자 2026-12-14 모두 제안대로)
  function crackPath(x, y, dx, dy, scale = 1) {
    const points = [[x, y]];
    for (let i = 1; i <= 8; i++) {
      const d = i * 30 * scale, w = (i === 8 ? 0 : i % 2 ? 14 : -14) * scale;
      const p = clampAim(x + dx * d - dy * w, y + dy * d * .85 + dx * w);
      points.push([p.x, p.y]);
    }
    return points;
  }

  // 기존 돌진 속도와 개별 보정, 이동 전체 최대 1.2초 (사용자 2026-12-14 모두 제안대로)
  const DASH_TRAVEL_MAX = 1.2;
  function dashDuration(k, id, distance) {
    let duration = Math.max(.12, distance / (SKB.DASH_DIST / SKB.DASH_TIME));
    if (k === 'seal') duration *= .65;
    duration *= DASH_SLOW[id] ?? 1;
    if (k === 'leap') duration = .4 + distance / 1600;
    return Math.min(duration, DASH_TRAVEL_MAX / (k === 'returnDash' ? 2 : 1));
  }

  function dashDestination(x, y) {
    const f = FIELD.floor;
    const R = roofOnly(); if (R) return roofClamp({ x, y }, R);
    return { x: clamp(x, f.x0 + 12, f.x1 - 12), y: clamp(y, f.y0 + 22, f.y1) };
  }

  const SKILL_FN = {
    dash(o) {
      const m = o.mod, h = G.hero;
      if (m.k === 'blink') {   // 네덜란드 2: 그 자리로 순간이동하며 사이 줄을 베어요
        if (!o.ready) { const x0 = h.x, y0 = h.y; castStart('dash', BLINK_PREP + .05 + FEEL_T.DASH_BACK, o.ang, { run: .05, pending: true }); after(BLINK_PREP, () => { finishCast(h); SKILL_FN.dash(Object.assign({}, o, { ready: true })); skillArt(o.sk, o.n, m, o.tx, o.ty, o.ang, x0, y0); }, h.cast); return; }   // 시전감: 낮췄다가 순간이동
        const x0 = h.x, y0 = h.y;
        // 순간이동은 출발 층의 경로를 베고 목표 층에 착지 (사용자 2026-12-14 모두 제안대로)
        h.x = o.tx; h.y = o.ty;
        hitSeg(x0, y0, h.x, h.y, RANGE.blink, o.dmg * m.mul);
        if (DUEL.landmark?.climb) {
          h.ramp = h.lastRamp = null;
          h.level = topLevelAt(h.x, h.y); h.high = h.level > 0;
          keepOffArt(h);
        }
        if (activeSkill) skillLanding(activeSkill, h.x, h.y, 108);
        if (hasRideArt(activeSkill?.id)) activeSkill.rideEnded = G.combatT;
        h.skillT = Math.max(h.skillT, .2); AUDIO.play('swing');
        const body = startSkillBody(activeSkill, h.x, h.y, o.ang);
        if (body) placeSideBody(body, h, o.ang, 26, 10);
        endSkillBody(activeSkill, BODY.HOLD);
        return;
      }
      if (m.k === 'dashInv') h.skillT = Math.max(h.skillT, m.inv);   // 룩셈부르크 1: 돌진 무적 1초
      // 짧은 클릭과 롱 돌진도 클릭점에서 멈춰요 (사용자 2026-12-14 모두 제안대로)
      const ex = o.tx, ey = o.ty, L = Math.hypot(ex - h.x, ey - h.y);
      const dur = dashDuration(m.k, activeSkill?.id, L);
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
      // 범위 효과의 그림과 판정을 조준점에 고정 (사용자 2026-12-14 모두 제안대로)
      const h = { x: o.effectX, y: o.effectY };
      const chainTargets = hit => targetsOf(G.hero).filter(a => !a.dead && !a.entering && !hit.has(a) && onSkillFloor(a) && Math.hypot(a.x - h.x, a.y - h.y) < R)
        .sort((p, q) => Math.hypot(p.x - h.x, p.y - h.y) - Math.hypot(q.x - h.x, q.y - h.y));
      if (m.k === 'pull') { hitCircle(h.x, h.y, R, o.dmg * m.mul, { each: (a, nx, ny) => { a.kb = { x: -nx * 320, y: -ny * 320 }; a.stun = .25; } }); }   // 아일랜드 1: 끌어당기기
      else if (m.k === 'grow') {   // 덴마크 2: 맞힌 수만큼 원이 커져 한 번 더
        const r1 = R, n = hitCircle(h.x, h.y, r1, o.dmg * m.mul1);
        const grown = r1 * (1 + .15 * n);
        const r2 = grown * loungeScale(h.x, h.y, activeSkill?.impactLevel ?? 0, grown);
        commonSkillFx('ring', h.x, h.y, r1 * 2, o.ang);
        after(.25, () => { hitCircle(h.x, h.y, r2, o.dmg * m.mul2); commonSkillFx('ring', h.x, h.y, r2 * 2, o.ang); });
      }
      else if (m.k === 'twoRings') {   // 오스트리아 2: 안쪽 원 → 0.3초 뒤 바깥 원
        const r1 = R * RANGE.twoRingsInner / RANGE.twoRingsOuter, hx = h.x, hy = h.y; hitCircle(hx, hy, r1, o.dmg * m.mul);
        commonSkillFx('ring', hx, hy, r1 * 2, o.ang);
        after(.3, () => {
          hitCircle(hx, hy, R, o.dmg * m.mul, { test: (a, ex, ey, d) => d >= (r1 - 8) });
          commonSkillFx('ring', hx, hy, R * 2, o.ang);
        });
      }
      else if (m.k === 'cone') {
        hitCircle(h.x, h.y, R, o.dmg * m.mul, { test: (a, ex, ey) => ex === 0 && ey === 0 || ex * o.dx + ey * o.dy > Math.hypot(ex, ey) * .5 });
      }
      else if (m.k === 'spinMove') {   // 스페인 2의 회전 파동은 조준점에 소환 (사용자 2026-12-14 모두 제안대로)
        const hit = new Set(), dmg = o.dmg * m.mul, x0 = h.x, y0 = h.y;
        const duration = .65;
        const spin = {
          k: 'spin', x: x0, y: y0, t: 0,
          update(dt) {
            this.t += dt;
            const t = this.t, x = this.x, y = this.y;
            this.source.waveCenter = { x, y };
            const angle = o.ang + t * 20;
            if (feelOn()) followPose(angle, .06);
            if (Math.floor(t / .20) !== Math.floor((t - dt) / .20) || t === dt) {
              commonSkillFx('slash', x, y, R * 2, angle, 2);
            }
            const hits = hit.size;
            hitCircle(x, y, R, dmg, { skip: hit });
            if (hit.size > hits) skillArt(o.sk, o.n, m, x, y, angle, x, y, true);
            return t < duration;
          },
          draw() { drawSilverWave(this.x, this.y, R, this.t, duration); },
        };
        ent(spin);
        return false;
      }
      else if (m.k === 'widen') {   // 체코 2: 사슬이 늘어나며 세 바퀴, 갈수록 넓게
        RANGE.widen.forEach((r, i) => after(i * .25 + .001, () => {
          const radius = r * R / RANGE.widen.at(-1);
          hitCircle(h.x, h.y, radius, o.dmg * m.mul);
          commonSkillFx('slash', h.x, h.y, radius * 2, o.ang + i * Math.PI / 3);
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
        const P2 = POLAND2_DROP; let wait = P2 ? p2Wait(P2) : 0;
        if (P2) { const { x: hx, y: hy } = h, pts = P2.mode === 'A' ? p2Spots(hx, hy, L) : [[hx, hy]]; let vt = 0;
          ent({ x: hx, y: hy, update(dt) { vt += dt; return vt < p2Life(P2); }, draw() { drawPoland2Drop(P2, vt, hx, hy, pts); } }); }
        ent({ x: h.x, y: h.y, a: o.ang, t: 0, update(dt) { if (wait > 0) { wait -= dt; return true; } t += dt; const H = h, cur = o.ang + Math.PI * 2 * Math.min(1, t / .45); this.x = H.x; this.y = H.y; this.a = cur; this.t = t; if (feelOn()) followPose(cur, .06);
          if (t === dt) commonSkillFx('slash', H.x, H.y, L * 2, cur);
          hitCircle(H.x, H.y, L, dm, { skip: sk, test: (a, ex, ey) => { const q = ((Math.atan2(ey, ex) - prev) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2); return q <= cur - prev + .2; } }); prev = cur; return t < .5; },
          draw() { if (!POLAND2_DROP) drawMovingWave('poland-2', this.x, this.y, L, this.t, .5, this.a); } });
      }
      else if (m.k === 'crack') {   // 슬로바키아 1: 앞으로 뻗는 지그재그 균열 (체코 충격파 = 둥근 물결과 다르게)
        const pts = crackPath(h.x, h.y, o.dx, o.dy, activeSkill?.lounge), sk = new Set();
        if (activeSkill) activeSkill.crackMotionPath = pts;
        pts.forEach((p, i) => i && after(i * .035, () => hitSeg(pts[i - 1][0], pts[i - 1][1], p[0], p[1], R, o.dmg * m.mul, sk)));
        const [x, y] = pts[pts.length - 1];
        after(.28, () => commonSkillFx('impact', x, y, 120, o.ang, 1));
        AUDIO.play('impSmash');
      }
      else if (m.k === 'orbit') {   // 튀르키예 1: 굽은 칼날 3개가 2초 동안 둘레를 돌아요
        let tick = 1, blades; const fx0 = h.x, fy0 = h.y, fang = o.ang, fanTest = (a, ex, ey) => { const u = Math.atan2(ey, ex) - fang; return (!ex && !ey) || Math.abs(Math.atan2(Math.sin(u), Math.cos(u))) <= TURKIYE1.FAN_HALF * D2R; };   // 게임 1 b5642391: 맞는 자리 = 시전 자리에서 조준 쪽 부채꼴 (포대·총알 자리)
        extendAreaBody(activeSkill, 1.75);
        commonSkillFx('line', h.x, h.y, 120, o.ang, 1);
        ent({
          x: h.x, y: h.y, t: 0,
          update(dt) {
            this.t += dt;
            if (blades) return blades.update(dt);
            this.x = h.x; this.y = h.y;
            while (tick <= 4 && this.t + 1e-9 >= tick * .5) {
              hitCircle(fx0, fy0, R, o.dmg * TURKIYE1.TICK_MUL, { heavy: false, main: false, test: fanTest });
              tick++;
            }
            if (tick === 5) blades = turkiyeBlades({ x: fx0, y: fy0, angle: fang }, o.dmg * TURKIYE1.BLADE_MUL);   // 칼날 3갈래도 시전 자리·조준 쪽
            return true;
          },
          draw() {
            if (blades) blades.draw();
            else drawMovingWave('turkiye-1', this.x, this.y, R, this.t, 2);
          },
        });
      }
      else if (m.k === 'lift') { hitCircle(h.x, h.y, R, o.dmg * m.mul, { heavy: false, each: a => { applyStatus(a, 'chile-1'); } }); }   // 칠레 1: 띄우기 1초 (보스 0.3초 멈춤)
      else if (m.k === 'roar') { (G.domes ||= []).push({ x: h.x, y: h.y, r: R, t0: G.combatT, life: DOME.life, team: HERO.team, lvl: activeSkill?.impactLevel ?? lvl(HERO), from: activeSkill }); hitCircle(h.x, h.y, R, o.dmg * m.mul, { heavy: false, each: a => applyStatus(a, 'colombia-1') }); commonSkillFx('ring', h.x, h.y, R * 2, 0); }   // 콜롬비아 1: 1.2초 멈춤 (보스 0.3초)
      else if (m.k === 'fear') {   // 룩셈부르크 2: 앞쪽 넓은 반원 → 1초 공포 (보스 0.3초 멈춤)
        hitCircle(h.x, h.y, R, o.dmg * m.mul, { heavy: false, test: (a, ex, ey) => ex * o.dx + ey * o.dy >= 0, each: a => applyStatus(a, 'luxembourg-2') }); commonSkillFx('ring', h.x, h.y, 120, o.ang);
      }
      else if (m.k === 'phalanx') {   // 그리스 1: 앞쪽 직사각형을 창 5개가 동시에 → 약화 3초 (보스도)
        const length = R * RANGE.phalanxLength / RANGE.phalanxWidth;
        hitCircle(h.x, h.y, Math.hypot(length, R), o.dmg * m.mul, { reactFinal: true, dx: o.dx, dy: o.dy, test: (a, ex, ey) => { const u = ex * o.dx + ey * o.dy, v = Math.abs(-ex * o.dy + ey * o.dx); return Math.abs(u) < length / 2 + a.r * .5 && v < R + a.r * .5; }, each: a => { applyStatus(a, 'greece-1'); } });
      }
      else if (m.k === 'wings') {   // 멕시코 2: 왼쪽 먼저, 0.2초 뒤 오른쪽
        const wing = side => { const H = h; hitCircle(H.x, H.y, R, o.dmg * m.mul, { wing: side, motionAngle: o.ang + side * Math.PI * .39, test: (a, ex, ey) => { const u = Math.atan2(ey, ex) - o.ang, q = Math.atan2(Math.sin(u), Math.cos(u)); return side < 0 ? q <= .15 && q > -Math.PI * .8 : q >= -.15 && q < Math.PI * .8; } }); commonSkillFx('slash', H.x, H.y, 120, o.ang); AUDIO.play('impSlash'); };
        wing(-1); after(.2, () => wing(1));
      }
      else if (m.k === 'blast') { hitCircle(h.x, h.y, R, o.dmg * m.mul, { each: a => { if (applyStatus(a, 'germany-1')) a.stun = AFTER_EFFECT['germany-1'].time; } }); }   // 독일 1: 사방으로 멀리
      else { hitCircle(h.x, h.y, R, o.dmg * (m.mul || 1)); }
    },
    barrage(o) { const m = o.mod;   // 그 자리를 향해 쏴요 (GDD 0-17)
      const h = G.hero, body = startSkillBody(activeSkill, h.x, h.y, o.ang);
      if (body) placeSideBody(body, h, o.ang, 30, 10);
      if (m.k === 'javelin3') {   // 리투아니아 2: 하늘로 던진 창이 앞 일직선 세 곳에 차례로
        [1 / 3, 2 / 3, 1].forEach((s2, i) => { const x = h.x + (o.tx - h.x) * s2, y = h.y + (o.ty - h.y) * s2;   // 장수 → 그 자리 일직선 세 곳, 마지막이 그 자리
          const flight = .3 + i * .22;
          launchSkillArt('lithuania-2', skillTip(h), h.y, x, y, flight, {
            weapon: true, peak: 105, arrive() {
              const SL = SPEAR_LAND['lithuania-2'];
              if (activeSkill) {
                activeSkill.last = i === 2;
                if (!SL) skillLanding(activeSkill, x, y, RANGE.javelin3 * 2);
              }
              if (SL) spearLand(x, y, o.ang);   // 게임 1 r143: 창이 꽂힌 자리마다 fx2 + 맞은 상대마다 hit + 짧은 흔들림 (판정은 아래 그대로)
              hitCircle(x, y, RANGE.javelin3 * loungeScale(x, y, activeSkill?.impactLevel ?? 0, RANGE.javelin3 * reachMul(activeSkill?.id)), o.dmg * m.mul, SL ? { each: a => spearHit(a, o.ang) } : {});
              if (!activeSkill && !SL) commonSkillFx('impact', x, y, RANGE.javelin3 * 2, o.ang, 2);
              if (!SL) barrageArt(2, x, y, o.ang, 3);
              if (i === 2) endSkillBody(activeSkill);
              AUDIO.play('impact');
            },
          });
        });
        h.atkT = .2; return;
      }
      G.hero.barrage = { t: 0, n: 0, source: activeSkill, skillN: o.n, N: m.k === 'boomer' || m.k === 'stick' || m.k === 'ricochet' ? 1 : m.n || SKB.BARRAGE_N, base: o.dmg, dmg: o.dmg / (m.div || SKB.BARRAGE_DIV), mod: m, ang: o.ang, tx: o.tx, ty: o.ty }; },
    zone(o) {
      const h = G.hero, m = o.mod, { tx: x, ty: y } = o;
      const z = {
        x, y, r: aimR(o.sk, activeSkill?.id), t: 0, nextTick: 0,
        castX: h.x, castY: h.y, castAt: cleanTime,
        source: activeSkill, bodyAngle: o.ang, base: o.dmg, dmg: o.dmg / (m.div || SKB.ZONE_DIV),
        mod: m, k: m.k, rings: [], nextRing: 0, skillN: o.n,
        col: (SKILL_COL[h.country.key] || [])[o.n - 1] || [SKW, SKG],
        arrows: m.k === 'sky', slow: o.n === 2 && h.country.key === 'finland',
      };
      G.zones.push(z);
      if (m.life) z.life = m.life;
      if (LEAF_ZONE[activeSkill?.id]) leafZone(z);   // 뉴질랜드1: 구역 안 여러 자리 고사리 (게임 1 r141, 그림만)
      if (ZONE_ORBIT[activeSkill?.id]) { const O = ZONE_ORBIT[activeSkill.id], R = z.r * O.r, a0 = Math.atan2(h.y - y, h.x - x);   // 장수 쪽 가장자리에서 시작 (게임 1 호주2)
        z.orbit = { cx: x, cy: y, R, a0 }; z.x = x + Math.cos(a0) * R; z.y = y + Math.sin(a0) * R; }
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
    const stick = h.angle == null && localStick(h), aimed = h.angle == null && hasCmdAim(h);   // h.angle이 있으면 그 방향(튀르키예1 포대 조준, 게임 1 b5642391) — 없으면 예전처럼 지금 조준
    const dx = stick ? rstick.x : aimed ? h.cmd.aimX - x : 0;
    const dy = stick ? rstick.y : aimed ? h.cmd.aimY - y : 0;
    const angle = h.angle ?? (dx || dy ? Math.atan2(dy, dx) : Math.atan2(h.dir.y, h.dir.x));
    const rays = [-SPREAD, 0, SPREAD].map(offset => {
      const a = angle + offset * D2R;
      return { dx: Math.cos(a), dy: Math.sin(a) };
    });
    const element = SKILL_AURAS.turkiye[0];
    const color = '#91d5d5';   // aura-wind의 청록색 발광부
    const hit = new Set();
    const bursts = [];
    const SPARK = 'skill/seq/turkiye-1-spark';   // 맞는 순간 불꽃 (디자인 c83ff1e, EDDIE-77): 6칸 384 · 가산 · 방향 없음 · 0.05초/칸 한 번
    const burstTime = UI.img[SPARK]?.naturalWidth ? .3 : .2;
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
            skip: hit, periodic: true, motionQuiet: true, projectile: true, dx: ray.dx, dy: ray.dy,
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
        return;   // 튀르키예1 옛 코푸즈 칼날 고리 끝 연출(칼날·바람 입자·불꽃)은 안 그려요 (게임 1 983196b7 사용자 "공통 효과 없애세요") — 피해(칼날 3갈래)는 update에서 그대로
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
              const part = UI.img['extra/particle-' + element];
              if (part?.naturalWidth) {   // 디자인 입자 그림 particle-<원소> (EDDIE-65 판단표 1번): 작은 칸(5·6번째)을 8~11px로
                const cw = part.naturalWidth / 6, px = (8 + i % 3 * 1.5) * q.s;
                ctx.drawImage(part, (4 + i % 2) * cw, 0, cw, part.naturalHeight, q.x - px / 2, q.y - px / 2, px, px); continue;
              }
              ctx.beginPath();
              // 예비 도형 (그림이 없을 때만 — EDDIE-60): each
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
          if (UI.img[SPARK]?.naturalWidth) { const im = UI.img[SPARK], cw = im.naturalWidth / 6, f = Math.min(5, Math.floor(burst.age / .05)), sz = 64 * q.s; ctx.globalAlpha = 1; ctx.drawImage(im, f * cw, 0, cw, im.naturalHeight, q.x - sz / 2, q.y - sz / 2, sz, sz); continue; }
          // 예비 도형 (그림이 없을 때만 — EDDIE-60): 튀르키예1 맞는 고리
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
      const bladeArt = UI.img['extra/turkiye-blade'];
      if (bladeArt?.naturalWidth) {   // 디자인 빛 칼날 (r57): 0.08초/칸 반복, 가산
        const cw = bladeArt.naturalWidth / 6; ctx.drawImage(bladeArt, Math.floor(cleanTime / .08) % 6 * cw, 0, cw, bladeArt.naturalHeight, -length, -half * 2, length, half * 4); ctx.restore(); return;
      }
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
  const skillShakeEnabled = () => recording || layerFx();
  function skillArt(sk, n, m, tx, ty, ang, x0, y0, landed = false) {
    if (SKILL_MOTION[activeSkill?.id]) return;
    // 범위 스킬의 대표 그림도 조준점에서 재생 (사용자 2026-12-14 모두 제안대로)
    const h = activeSkill?.hero ?? G.hero, k = m.k, img = 'skill/u/' + h.country.key + '-' + n;
    const b = { img, ang, black: k === 'vortex', playback: sk.type, landed, cleanId: h.country.key + '-' + n };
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
    if (k === 'orbit') return sfx('art', tx, ty, 2, { ...b, mode: 'orbit' });   // 튀르키예 1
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
      if (k === 'fear' || k === 'phalanx' || k === 'crack') return sfx('art', tx, ty, .6, Object.assign(b, { mode: 'beam', len: k === 'phalanx' ? RANGE.phalanxLength : k === 'fear' ? RANGE.fear : 240, H: k === 'phalanx' ? RANGE.phalanxWidth * 2 : k === 'fear' ? 200 : RANGE.crack * 2, floor: k === 'crack', base: k === 'phalanx' }));
      if (k === 'cone') {
        return sfx('art', tx, ty, .36 + SKILL_FADE,
          { ...b, mode: 'beam', len: RANGE.cone, H: 72, floor: true });
      }
      const rot = k === 'gust';
      if (k === 'pull') return sfx('art', tx, ty, .6, Object.assign(b, { mode: 'burst', flat: true, S: RANGE.pull * 2 / 1.1 }));   // 아일랜드 1 회오리: 바닥에 눕혀 범위 지름 안으로 (가장 클 때 1.1배 = 지름) · 디자인 요청
      return sfx('art', tx, ty, .6, Object.assign(b, { mode: 'burst', rot, S: (k === 'widen' ? RANGE.widenArt * 2 : k === 'chain3' ? RANGE.chain3 * 2 : RANGE.area * 2) }));
    }
    // 연사 그림은 탄 비행과 적중을 따라 재생해요.
  }
  const skillCasting = h => !!(h.cast || h.dash || h.barrage || h.skillDebit != null);
  function useQueuedSkill(h) {
    const queued = h.queuedSkill;
    if (!queued) return;
    if (gameNow() >= queued.expires || sLeft(queued.n) <= 0) {
      h.queuedSkill = null;
    } else if (!skillCasting(h)) {
      useSkill(queued.n, queued.target);
    }
  }
  const AIM_ASSIST = new URLSearchParams(location.search).get('aimassist') === '1';
  function skillAim(h, sk, id, target) {
    // PC 커서만 같은 조준 층의 상대에게 이동 예측 적용 (사용자 2026-12-14 모두 제안대로)
    const k = sk.mod?.k;
    if (target.pc && AIM_ASSIST) {   // 사람 스킬은 찍은 자리 그대로 (사용자 2026-12-16 "정확한 위치 … 그 위치에 떨어지게끔") — 커서 근처 상대의 예상 자리로 옮기던 보정은 꺼요 (?aimassist=1 이면 예전처럼)
      const level = topLevelAt(target.x, target.y);
      let nearest = null, distance = DUEL.aimAssist.r;
      for (const other of targetsOf(h)) {
        if (other.type !== 'hero' || lvl(other) !== level || lvl(other) !== lvl(h)) continue;
        const d = Math.hypot(target.x - other.x, target.y - other.y);
        if (d <= distance) { nearest = other; distance = d; }
      }
      if (nearest) target = aiLeadTarget(h, nearest, sk, Math.hypot(nearest.x - h.x, nearest.y - h.y));
    }
    const { x: tx, y: ty } = sk.type === 'dash' || RAM_SHIP[id]
      ? dashDestination(target.x, target.y) : clampAim(target.x, target.y);
    const fanOrigin = usesFanOrigin(k), distance = Math.hypot(tx - h.x, ty - h.y);
    const [x, y] = fanOrigin ? coneOrigin(h.x, h.y, tx, ty, FAN_ORIGIN_BACK[k] ?? sk.mod?.back ?? 60) : [tx, ty];
    const level = topLevelAt(tx, ty);
    const ang = (fanOrigin ? distance === 0 : distance < 4)
      ? Math.atan2(h.dir.y, h.dir.x) : Math.atan2(ty - h.y, tx - h.x);
    const impactLevel = sk.type === 'dash' || k === 'cannon' || k === 'lastHit' ? undefined : level;
    const rangeScale = skillRangeScale(h, sk), radius = aimR(sk, id, { rangeScale, lounge: 1 });
    const orbit = ZONE_ORBIT[id]?.r ?? 0;
    const extent = k === 'crack' ? radius + 240 : k === 'corners' ? Math.hypot(radius, radius * RANGE.zoneEdgeRatio)
      : k === 'phalanx' ? radius * Math.hypot(1, RANGE.phalanxLength / RANGE.phalanxWidth) : radius * (1 + orbit);
    const lounge = isAreaSkill(sk) ? loungeScale(tx, ty, level, extent) : 1;
    return { x, y, tx, ty, ang, level, impactLevel, rangeScale, lounge, radius: radius * lounge };
  }
  function skillAimBlocked(h, n, target) {
    const sk = skillOf(h.country, n);
    const f = FIELD.floor, outside = !roofOnly() && (target.pc || target.pointer) && (target.x < f.x0 || target.x > f.x1 || target.y < f.y0 || target.y > f.y1);   // 1대1 옥상 싸움은 밖을 찍어도 옥상 끝으로 맞춰 나가요
    return outside || (isAreaSkill(sk) && skillAim(h, sk, h.country.key + '-' + n, target).radius <= 0);
  }
  // 스킬 무조건 맞기 (사용자 2026-12-14 "스킬 쓰면 무조건 장수들이 맞게" → "무적만 빼고 다 맞게"): 조준 자동 · 점프·다른 층도 맞음 · 빗나가면 끝날 즈음 피해 · 무적이면 안 맞음 · 막기는 그대로
  const SKILL_SURE = new URLSearchParams(location.search).get('sure') !== '0';   // ?sure=0 이면 예전처럼 (시험·비교용)
  G.dbgSure = () => SKILL_SURE;
  function sureFoe(h) { let best = null, bd = Infinity; for (const a of targetsOf(h)) { if (a.type !== 'hero' || a.dead || a.entering) continue; const d = Math.hypot(a.x - h.x, a.y - h.y); if (d < bd) { bd = d; best = a; } } return best; }
  function sureHit(source, h, foes, tries = 0) {
    if (G.dbgSureLog) G.dbgSureLog.push([source.id, foes.map(a => [a.dead, fighterProtected(a), Math.round(source.dealt?.get(a) || 0)])]);   // 시험용
    if (G.scene !== 'play' || !G.run || G.run.phase !== 'fight') return;
    for (const a of foes) {
      if (a.dead || (source.dealt?.get(a) || 0) > 0) continue;
      if (fighterProtected(a)) { if (tries < 2 && !(a.inv > .6)) withSkill(source, () => after(.5, () => sureHit(source, h, [a], tries + 1))); continue; }   // 일어나기 무적(0.4초)처럼 잠깐이면 0.5초 뒤 한 번 더 · 무적 스킬은 그대로 안 맞아요
      const cap = DUEL.BASE.skill * (source.hero ?? h).st.F * (source.itemAtk ?? 1), d = Math.hypot(a.x - h.x, a.y - h.y) || 1;
      withSkill(source, () => damage(a, cap / (DUEL.skillScale[source.id] ?? 1), (a.x - h.x) / d, (a.y - h.y) / d, true, { skill: true, owner: h, sure: true }));   // sure: 끝 피해는 타격 3초로 안 나눠요 (한 번에)
    }
  }
  // ---- 외침 (게임 1 최신과 같게, v90 · EDD2-15) ----
  // EDDIE-119 (게임 1 사용자 2026-12-16 "외침 대사 위인의 유명한 말로 바꾸고 진행" · 1~5위 국력 외침도 이걸로 대신): 2번 외침 = 위인 명대사(그 나라 말, 번역 안 함) + 자막 = 뜻(화면 언어 skill2.shout.sub.NN)
  //   목소리 = sound/shout/<NN>-<나라>-2q.mp3 (게임 1 디자인 EDDIE-120) — 파일이 없으면 조용히(옛 목소리는 안 틀어요, 게임 1과 같음). 켜는 판은 위 EDITION.famousShout. 표는 게임 1 game.js SHOUT_FAMOUS 그대로
  const SHOUT_FAMOUS = {"10": "Gå på!", "11": "A mari usque ad mare!", "12": "Sisu!", "13": "Impossible n'est pas français !", "14": "Bellum parate!", "15": "필사즉생 필생즉사!", "16": "¡Dios, qué buen vassallo, si oviesse buen señor!", "17": "Pravda vítězí!", "18": "שנית מצדה לא תיפול!", "19": "Vienybė težydi!", "20": "We knocked the bastard off!", "21": "我、事において後悔をせず！", "22": "Por mares nunca de antes navegados!", "23": "Za wolność naszą i waszą!", "24": "Én vagyok a molnárlegény!", "25": "Nad Tatrou sa blýska, hromy divo bijú!", "26": "Μολὼν λαβέ!", "27": "Gelimli gidimli dünya, son ucu ölümlü dünya!", "28": "¡Al abordaje, muchachos!", "29": "¡Viva México!", "30": "¡Oh gloria inmarcesible!", "01": "Ich dien!", "02": "Let my deeds live after me!", "03": "Einer für alle, alle für einen!", "04": "The Regulars are coming out!", "05": "Je maintiendrai!", "06": "Når Danmark er i nød, vågner jeg!", "07": "Der edle Ritter!", "08": "She'll be right, mate!", "09": "Er kann mich im Arsche lecken!"};
  //   v91 (사용자 확정 12-17, 게임 1 EDDIE-119 기획 shout-4lines 안 (가)): 07 오스트리아 "Der edle Ritter!" · 24 헝가리 "Én vagyok a molnárlegény!" — 실존 인물 이름 빼기
  const SHOUT_ROUGH = new Set(['09', '20']);   // 거친 말 명대사 (09 독일·20 뉴질랜드): 스팀판만 — 웹판은 그 나라 예전 2번 외침·목소리 (EDITION.roughShout)
  const noOf = c => String(c.no).padStart(2, '0');
  const famousShout = (c, n) => (n === 2 && EDITION.famousShout && (EDITION.roughShout || !SHOUT_ROUGH.has(noOf(c))) ? SHOUT_FAMOUS[noOf(c)] : null);
  const shoutPart = (c, n) => (n === 2 && famousShout(c, 2) ? '2q' : n);   // 목소리 파일 꼬리: 1 · 2 · 2q · inv
  const shoutRel = (c, part) => `sound/shout/${noOf(c)}-${c.key}-${part}.mp3`;
  const shoutHas = rel => !window.SHOUT_PATHS || window.SHOUT_PATHS.has(rel);   // 빌드·개발 서버가 넣는 목록 (없는 파일 404 안 나게)
  const loadShouts = c => { for (const part of [1, shoutPart(c, 2), 'inv']) { const rel = shoutRel(c, part); if (shoutHas(rel)) AUDIO.load('assets/' + rel); } };
  // 스팀판 2번 명대사 글자는 그 목소리 길이만큼 남겨요 — max(1.6초, 목소리 길이) (기획 12-18 GDD 1-C = 게임 1 EDDIE-120): 목소리가 0.9~4.6초라 글자가 먼저 사라져 뜻을 끝까지 못 읽었어요
  //   길이는 목소리 파일을 받아 둔 데서 읽어요 (소리가 꺼져 있어도 받기만 하면 돼요) · 웹판 옛 외침은 그대로 1.2·1.6초
  const SHOUT_HOLD_FADE = .2;
  function holdShoutForVoice(m, c) {
    const rel = shoutRel(c, '2q'); if (m.life0 == null || !shoutHas(rel)) return;
    m.fade = SHOUT_HOLD_FADE;   // 사라질 때 0.2초에 흐려져요 (게임 1과 같음)
    AUDIO.load?.('assets/' + rel)?.then?.(b => { const d = b?.duration; if (d > m.life0 && G.msgs.includes(m)) { m.t += d - m.life0; m.life0 = d; } }).catch?.(() => {});   // 이미 사라진 말풍선은 건너뛰어요 (게임 1과 같음)
  }
  const shoutVoice = (c, part) => { const rel = shoutRel(c, part); if (shoutHas(rel)) AUDIO.voice('assets/' + rel); };   // 나면 배경음 덕킹 · 한 번에 하나(audio.js)
  function shoutMsg(h, n) {   // 스킬 외침 말풍선 한 개 (장수마다): 글자 = 명대사 또는 그 나라 외침, 작은 글자 = 뜻(화면 언어가 그 나라 말이 아닐 때) 또는 스킬 이름
    const c = h.country, famous = famousShout(c, n);
    const name = t_((n === 2 ? 'skill2.name.' : 'skill.name.') + noOf(c));
    const sub = famous && I18N.lang !== c.lang ? t_('skill2.shout.sub.' + noOf(c)) : name;
    return { text: famous || skillOf(c, n).shout, sub, t: n === 2 ? 1.6 : 1.2, life0: n === 2 ? 1.6 : 1.2, shout: true, owner: h, skillId: c.key + '-' + n, rtl: c.lang === 'he' };   // 2번 외침은 길어서 1.6초
  }

  // ---- 스킬별 효과음 (게임 1 EDDIE-92 ③ 그대로, v90 · EDD2-15) ----
  //   assets/sound/skill/<스킬>-<자리>.mp3 — cast 시전 · burst 첫 피해(2단계 터짐) · hit 맞는 순간(같은 소리 0.08초 안 한 번) · loop 이어지는 동안 반복
  //   게임 2는 장수가 여럿이라 스킬을 쓴 장수(source.hero)가 누구든 소리가 나고, 반복 끄기도 그 장수 기준이에요 · 없는 파일은 안 불러요(window.SOUND_PATHS)
  const SKILL_SFX_VOL = { cast: .75, burst: .85, hit: .6, loop: .5 };
  const SKILL_SFX_PARTS = ['cast', 'burst', 'hit', 'loop'];
  const skillSfxRel = (id, part) => 'sound/skill/' + id + '-' + part + '.mp3';
  const skillSfxHas = rel => !!window.SOUND_PATHS?.has(rel);
  const skillLoops = [];
  function skillSound(id, part, source) {
    const rel = skillSfxRel(id, part);
    if (!id || !skillSfxHas(rel)) { if (part === 'cast') skillSound(id, 'loop', source); return; }
    const path = 'assets/' + rel;
    if (part === 'loop') { if (source && !source.sfxLoop) { source.sfxLoop = AUDIO.loop?.(path, SKILL_SFX_VOL.loop); if (source.sfxLoop) skillLoops.push({ source, t0: cleanTime }); } return; }
    AUDIO.once?.(path, SKILL_SFX_VOL[part], part === 'hit' ? .08 : 0);
    if (part === 'hit') AUDIO.markSkillHit?.();
    if (part === 'cast') skillSound(id, 'loop', source);
  }
  function skillSoundOnHit(source, o) {   // damage()에서: 첫 피해 = burst, 맞을 때마다 = hit (게임 1 damage와 같은 조건)
    if (!source || o.prep) return;
    if (source.firstHitAt == null) skillSound(source.id, 'burst', source);
    if (!o.status) skillSound(source.id, 'hit', source);
  }
  function skillLoopBusy(s) {   // 시전 동작·탑승·돌진·구역·단계 그림 중 하나라도 남았나 (게임 1 updateSkillLoops 조건, 장수 = s.hero)
    const h = s.hero;
    return !!(h?.heroSkill?.source === s && (h.cast || h.dash || h.barrage || h.poseFollow || h.skillDebit != null || h.skillBattery?.mount?.()))
      || G.zones.some(z => z.source === s) || (G.stageFx || []).some(e => e.source === s);
  }
  function stopSkillLoop(i) { const s = skillLoops[i].source; s.sfxLoop?.stop(); s.sfxLoop = null; skillLoops.splice(i, 1); }
  function stopSkillLoops() { for (let i = skillLoops.length - 1; i >= 0; i--) stopSkillLoop(i); }
  function updateSkillLoops() {   // 모두 끝나면 반복을 줄여 꺼요 (최대 8초) · 싸움 화면을 떠나거나 그 장수가 쓰러지면 바로
    const hush = G.scene === 'play' && combatFrozen();   // 카드 고르는 동안: 스킬 반복음을 0.1초에 줄였다가 다시 움직이면 되살려요 (스킬도 멈춰 있으니까)
    for (let i = skillLoops.length - 1; i >= 0; i--) {
      const L = skillLoops[i], h = L.source.hero;
      if (G.scene !== 'play' || !h || h.dead || !G.fighters.includes(h) || cleanTime - L.t0 > 8 || !skillLoopBusy(L.source)) { stopSkillLoop(i); continue; }
      const g = L.source.sfxLoop?.g;
      if (g && !!L.hushed !== hush) { L.hushed = hush; try { g.gain.setTargetAtTime(hush ? 0 : SKILL_SFX_VOL.loop, g.context.currentTime, .03); } catch {} }
    }
  }
  function preloadMatchSounds(countries) {   // 공통 효과음 22개 + 이 나라들의 스킬 소리 (소리 꺼짐이면 안 받고, 켜면 그때 받아요 — 게임 1 loadDeferred)
    if (!settings.sound) return;
    AUDIO.preloadSfx?.();
    for (const c of new Set(countries)) for (const n of [1, 2]) for (const part of SKILL_SFX_PARTS) { const rel = skillSfxRel(c.key + '-' + n, part); if (skillSfxHas(rel)) AUDIO.load?.('assets/' + rel); }
  }
  // ── GDD 0-33 ③ 스킬 흔적 금지 (스팀판 EDITION.skillCleanEnd, 사용자 "스킬 잔재 남기지마", QA B2-020) ──
  //   규칙 쪽은 '이 스킬이 끝났나'만 정하고, 끝나면 아래 한 곳(clearSkillFx·cleanupSkill)에서 그 스킬이 만든 것을 치워요 — 그리기 코드는 남은 목록을 그대로 그려요
  //   스킬 물체(skillObjects) = 쓴 장수가 시전·돌진·연사·탑승 중 · 예약(타격 3초 나눔 틱 포함 = 게임 1 '타격 3초 창', 무조건 맞기 끝 피해 'sure'만 빼고) · 구역(장판)·바닥 자국·소환물·탄·가두기 · 주인공 몸(skillBodies)
  //     · 솟는 창 · 날아가는 연결체(도착하면 발동). 늦게 생기는 물체(예약으로 나중에 서는 것)도 끝나야 끝 · 정해진 시간 남는 것(구역·방패 벽·자국)은 그 시간까지
  //   물체가 모두 끝나면 → 효과 그림(G.fx: 터짐·흔적·연기·파편·잔상·맞은 자리 여운)을 바로 치워요
  //   단계 장면(stageFx: 타격 3초 동안 2단계 반복, GDD 1-A ①)·끝 큰 터짐(fx3)은 정해진 시간대로 → 그것까지 끝나면 스킬 끝(endedAt) — 다 치움
  //   쓴 장수가 쓰러지면(팀전) 그 스킬은 바로 끝 — 구역·자국·소환물·탄·예약도 같이 없어져요 (이미 맞힌 피해를 나눠 넣는 'hit3' 예약만 남아요)
  const SKILL_CLEAN = {
    FADE: .2,   // 끝난 뒤 남아도 되는 최대 시간 = 사라지는 그림 0.2초 (GDD 0-33 "0.2초 안의 소멸 그림은 괜찮아요") — 0.5초로 바꿀지는 사용자 결정 대기, 이 값 하나만 고치면 돼요
    MAX: 15,    // 무엇이 남아 있어도 15초면 끝 (안전장치)
    KEEP: 8,    // 끝난 뒤에도 8초 동안은 늦게 생긴 그림·물체(무조건 맞기 끝 피해·늦게 서는 몸 등)를 바로 치워요
  };
  const ownedBy = (o, s) => !!o && (o.source === s || o.from === s || o.dash?.source === s || o.echo?.source === s);   // from = 정리용으로만 붙인 쓴 스킬
  const skillEnds = [];   // 이번 라운드에 쓴 스킬 (source)
  function trackSkillEnd(s) { s.t033 = cleanTime; skillEnds.push(s); }
  function skillCasterBusy(s) {
    const h = s.hero;
    return !!h && (h.dash?.source === s || h.barrage?.source === s
      || (h.heroSkill?.source === s && !!(h.cast || h.poseFollow || h.skillDebit != null || h.skillBattery?.mount?.())));
  }
  function skillObjects(s) {
    if (skillCasterBusy(s)) return true;
    if (G.timers.some(tm => tm.source === s && !tm.done && tm.quiet !== 'sure')) return true;   // 타격 3초 나눔 틱(hit3)까지 스킬 시간 (게임 1 '타격 3초 창'과 같음) · 무조건 맞기 끝 피해(sure)는 빼요
    const own = o => ownedBy(o, s);
    if (G.zones.some(own) || G.marks.some(own) || G.ents.some(own) || G.shots.some(own) || (G.domes || []).some(own) || (G.spikes || []).some(own)) return true;
    if (s.body && G.skillBodies.includes(s.body)) return true;
    return G.fx.some(e => own(e) && (e.type === 'flight' || e.linkDmg));   // 날아가는 연결체만 (도착하면 판정) — 나머지 효과 그림은 물체가 아니에요
  }
  const skillScene = s => (G.stageFx || []).some(o => ownedBy(o, s)) || (G.fx3 || []).some(o => ownedBy(o, s));
  function clearSkillFx(s) {   // 효과 그림: 터짐·흔적·연기·파편·잔상 + 맞은 장수 발밑 여운(after)·한국2 그을음
    s.fxClearedAt ??= cleanTime;
    G.fx = G.fx.filter(o => !ownedBy(o, s));
    for (const f of G.fighters) {
      f.skillAfter?.forEach((e, k) => { if (e.from === s) f.skillAfter.delete(k); });
      if (f.koreaBurn?.from === s) f.koreaBurn = null;
    }
  }
  function cleanupSkill(s, down = false) {   // 그 스킬이 만든 것을 모두 치워요 (병사·탈것·바닥 표시·장판·연기·파편·잔상)
    s.endedAt ??= cleanTime;
    const keep = o => !ownedBy(o, s);
    clearSkillFx(s);
    if (G.stageFx) G.stageFx = G.stageFx.filter(keep);
    if (G.fx3) G.fx3 = G.fx3.filter(keep);
    if (G.spikes) G.spikes = G.spikes.filter(keep);
    if (s.body) G.skillBodies = G.skillBodies.filter(b => b !== s.body);
    if (!down) return;
    G.zones = G.zones.filter(keep); G.marks = G.marks.filter(keep); G.ents = G.ents.filter(keep); G.shots = G.shots.filter(keep);
    if (G.domes) G.domes = G.domes.filter(keep);
    G.timers = G.timers.filter(tm => tm.source !== s || tm.quiet === 'hit3');
  }
  function sweepSkillEnds() {   // 싸움 중 프레임마다: 물체가 끝난 스킬은 효과 그림을, 장면까지 끝난 스킬은 모두 치워요
    for (let i = skillEnds.length - 1; i >= 0; i--) {
      const s = skillEnds[i], h = s.hero, down = !h || h.hp <= 0 || h.dead || !G.fighters.includes(h);
      if (s.endedAt == null && !down && cleanTime - s.t033 < SKILL_CLEAN.MAX) {
        if (s.fxClearedAt == null && skillObjects(s)) continue;
        if (s.fxClearedAt == null || !skillObjects(s)) clearSkillFx(s);   // 물체 끝 → 효과 그림 치우기 (장면만 남은 동안 새로 생긴 것도)
        if (skillScene(s) || skillObjects(s)) continue;   // 장면(정해진 시간)이 남았거나 늦게 생긴 물체가 있으면 아직
      }
      cleanupSkill(s, down);
      if (cleanTime - s.endedAt > SKILL_CLEAN.KEEP) skillEnds.splice(i, 1);
    }
  }
  const skillLive = s => s.endedAt == null && (skillObjects(s) || skillScene(s));
  const skillEndFade = s => s?.fxClearedAt == null || !EDITION.skillCleanEnd ? 1 : clamp(1 - (cleanTime - s.fxClearedAt) / SKILL_CLEAN.FADE, 0, 1);   // 장수 몸에 붙은 스킬 기운: 물체가 끝나면 0.2초에 사라져요
  G.dbgSkillEnds = () => skillEnds.map(s => ({ id: s.id, hero: G.fighters.indexOf(s.hero), t: +s.t033.toFixed(3), endedAt: s.endedAt == null ? null : +s.endedAt.toFixed(3), live: skillLive(s), fxClearedAt: s.fxClearedAt == null ? null : +s.fxClearedAt.toFixed(3), now: +cleanTime.toFixed(3) }));   // 시험용 (rule033.js)
  G.dbgSkillLeft = (id, hero = 0) => {   // 시험용: 그 스킬(가장 최근)이 만든 것 중 아직 남은 것
    const s = [...skillEnds].reverse().find(q => q.id === id && G.fighters.indexOf(q.hero) === hero) || G.fighters[hero]?.heroSkill?.source;
    if (!s) return null;
    const own = o => ownedBy(o, s), n = a => (a || []).filter(own).length;
    return { fx: G.fx.filter(own).map(e => e.kind + ':' + (e.type || '')), stageFx: n(G.stageFx), fx3: n(G.fx3), spikes: n(G.spikes), zones: n(G.zones), marks: n(G.marks), ents: n(G.ents),
      shots: n(G.shots), domes: n(G.domes), bodies: s.body ? G.skillBodies.filter(b => b === s.body).length : 0, timers: G.timers.filter(tm => tm.source === s).length, endedAt: s.endedAt ?? null, now: cleanTime };
  };
  function useSkill(n = 1, target) {
    const r = G.run, h = G.hero;
    if (h?.moveDash || activeStatus(h, 'seal') || (n === 2 && h?.skillBattery?.firing())) return;   // 탑승 공격 중에는 2번을 쓸 수 없어요.
    if (G.scene !== 'play' || r?.phase !== 'fight' || sLeft(n) <= 0 || h.dead) return;
    let tg = target || (h.ctrl !== 'local' && hasCmdAim(h) ? { x: h.cmd.aimX, y: h.cmd.aimY } : autoTarget());
    // 스킬 조준 (가) (사용자 2026-12-15 "스킬이 원하는 위치에 안 나가" → "적용", GDD 0-3): 사람 스킬은 클릭한 곳 그대로 나가요 — 자동 조준(가장 가까운 상대로 바꾸기)은 없앴어요. 빗나가도 끝날 즈음 그 스킬 피해(sureHit)는 그대로
    if (SKILL_SURE && h.ctrl !== 'local') { const f = sureFoe(h); h.__sureAt = !!f && Math.hypot(tg.x - f.x, tg.y - f.y) < 220; }   // AI는 원래 상대를 미리 읽어 노려요 — 점령 원으로 가는 돌진처럼 상대를 안 노린 스킬은 끝 피해 없음
    if (skillAimBlocked(h, n, tg)) return;
    if (skillCasting(h)) {
      h.queuedSkill = { n, target: { x: tg.x, y: tg.y, pc: tg.pc, pointer: tg.pointer }, expires: gameNow() + 600 };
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
    const itemAtk = atkMul(), sk = skillOf(h.country, n), dmg = SKB.DMG * h.st.F * itemAtk * evoMul(h, n), m = sk.mod || {};   // 진화 단계만큼 스킬 세짐
    const id = h.country.key + '-' + n;
    const { x: effectX, y: effectY, tx, ty, ang, impactLevel, lounge, rangeScale } = skillAim(h, sk, id, tg);
    LOUNGE[id] = lounge;
    if (m.k !== 'orbit') h.dir = { x: Math.cos(ang), y: Math.sin(ang) };
    const hx0 = h.x, hy0 = h.y, oo = { sk, n, dmg, ang, x0: hx0, y0: hy0, dx: Math.cos(ang), dy: Math.sin(ang), tx, ty, effectX, effectY, mod: m };
    const source = h.country.key === 'korea' ? { id, hero: h, itemAtk } : { id, hero: h, n, type: sk.type, itemAtk, sceneStart: cleanTime };
    Object.assign(source, { impactLevel, lounge, rangeScale: isAreaSkill(sk) ? rangeScale : undefined });
    SKILL_ANG[id] = ang;   // 16방향 그림 고르기 (게임 1 EDDIE-77)
    // 끝 큰 터짐(fx3) 자리 (게임 1 EDDIE-66): 목표에 떨어지는 범위·장판은 첫 맞은 상대 대신 조준한 자리에서
    if ((sk.type === 'area' || sk.type === 'zone')) source.fx3At = [effectX, effectY];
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
        if (SKILL_FN[sk.type](oo) !== false) skillArt(sk, n, m, effectX, effectY, ang, x0, y0, landed);
      });
    };
    if (m.k === 'cannon' && layerFx()) G.skillFlash = .06;
    h.heroSkill = { n, a: ang, x: hx0, y: hy0, tx, ty, effectX, effectY, start: G.combatT, source };
    if (EDITION.skillCleanEnd) trackSkillEnd(source);   // GDD 0-33 ③ 스킬 끝 정리 (스팀판)
    if (STAGED[id] && hasStageFx(id) && !rideSeq(id)?.noStage) {   // 단계 그림은 목표 자리에 배치 (사용자 2026-12-14 모두 제안대로) · 한 몸 탈것(GDD 0-33 ②, 게임 1 B-022)은 파도를 따로 안 띄워요
      const dash = sk.type === 'dash';
      (G.stageFx ||= []).push({ id, source, dash, flip: oo.dx < 0, ang, hx: hx0, hy: hy0, tx, ty, x: effectX, y: effectY,
        t0: cleanTime, lead: Math.max(.25, Math.min(1.2, (source.motionLead ?? source.sceneFlight ?? .48) + .02)), hit: null });
    }
    const previousCast = h.cast;
    if (battery) withSkill(source, () => startSkillBattery(oo, id));
    else if (m.k !== 'cannon' && feelOn() && (sk.type === 'area' || sk.type === 'barrage')) {   // 연결체는 도착하는 프레임에 판정과 그림을 발동해요
      const area = sk.type === 'area', link = area, strike = area ? FEEL_T.AREA_PREP + FEEL_T.AREA_HIT : FEEL_T.AIM_PREP, fly = link ? flyT(h.x, h.y, tx, ty) : 0;
      if (source && link) source.sceneFlight = strike + fly;
      if (source.motionCast && area) source.motionLead = strike + fly;
      castStart(area ? 'area' : 'aim', area ? strike + FEEL_T.AREA_BACK : FEEL_T.AIM_PREP, ang, { pending: true });
      withSkill(source, () => after(strike, () => {
        if (!link) { activate(false); return; }
        const style = AREA_LINK[m.k] || 'orb', origin = skillTip(h);
        launchSkillArt(id, origin, h.y, tx, ty, fly, {
          style, linkX: style === 'orb' ? origin.x : h.x,
          linkDmg: skillMovedToTarget(sk) ? 0 : dmg * LINK_DMG, arrive: () => activate(true),
        });
      }, h.cast));
    } else withSkill(source, () => {
      const fired = SKILL_FN[sk.type](oo);
      if (fired !== false && !(feelOn() && m.k === 'blink')) skillArt(sk, n, m, effectX, effectY, ang, hx0, hy0);
      if (!h.cast?.pending) h.skillDebit = null;
    });
    if (h.cast && h.cast !== previousCast) {
      h.cast.type = sk.type;
      if (SKILL_CAST_PREP.has(id)) {
        source.prepDmg = dmg * (PREP_MUL[id] ?? m.mul ?? 1); source.prepHit = source.prepDmg > 0 ? new Map() : null;   // EDDIE-70: 준비 그림에 닿은 외계인 피해 (그 스킬 한 번 맞는 값) · 0이면 준비 피해 없음(그림은 그대로)
        source.prepTime = {
          cannon: CANNON.PREP, dash: FEEL_T.DASH_PREP, aim: FEEL_T.AIM_PREP,
          area: FEEL_T.AREA_PREP + FEEL_T.AREA_HIT, throw: FEEL_T.THROW_REL, bowUp: FEEL_T.BOW_REL,
        }[h.cast.k];
      }
    }
    if (SKILL_SURE && (h.ctrl === 'local' || h.__sureAt)) {   // 그래도 안 맞았으면(빗나감·벽·탄 사라짐) 스킬이 끝날 즈음 그 스킬 피해를 넣어요 — 상한(스킬 한 번 = 상대 한 명 총합) 덕에 늦게 맞아도 두 번 안 들어가요
      const foes = targetsOf(h).filter(a => a.type === 'hero' && !a.dead), far = Math.max(0, ...foes.map(a => Math.hypot(a.x - h.x, a.y - h.y)));
      withSkill(source, () => quietAfter(clamp(1.2 + far / 350, 1.5, 7), () => sureHit(source, h, foes), 'sure'));
    }
    if (!isAreaSkill(sk) && !battery && tg.pc && m.k !== 'orbit' && m.k !== 'cone' && m.k !== 'cannon') {
      const [x, y] = [tx, ty];
      sfx('aimFlash', x, y, .35, { r: aimR(sk, id) });
    }   // PC: 쓰는 순간만 커서 자리에 목표 원
    // 외침: 그 나라에서 유명한 말 (번역 안 함) + 스킬 이름(설정 언어) · 2번 = 위인 명대사 + 뜻 (게임 1 EDDIE-119) — 장수마다 말풍선 하나
    G.msgs = G.msgs.filter(m => !m.shout || m.owner !== h);
    const msg = shoutMsg(h, n); G.msgs.push(msg);
    if (EDITION.holdShoutForVoice && n === 2 && shoutPart(h.country, n) === '2q') holdShoutForVoice(msg, h.country);   // 스팀판 명대사: 목소리 길이만큼 글자 남기기
    AUDIO.play('skill');
    skillSound(id, 'cast', source);   // 스킬별 효과음: 시전 + (이어지는 스킬이면) 반복 시작 — 쓴 장수가 누구든
    shoutVoice(h.country, shoutPart(h.country, n));   // 외침 목소리 (스팀판 명대사는 -2q, 없으면 조용히)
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
    prepDamage(h);   // EDDIE-70 준비 그림 피해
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

      }
      const travel = dt - turtleWait;
      d.t += travel > 1e-9 ? travel : 0;
      d.gT -= dt;
      // 시작 → 끝 사이를 시간 비율로 (끝은 언제나 그 자리). 지그재그·곡선은 옆으로 비껴 가다 끝에서 만나요
      const q = Math.min(1, d.t / d.dur);
      const sq = d.k === 'accel' ? .5 * q + .5 * q * q : q;   // 폴란드 1: 달릴수록 빨라져요 (평균 1)
      const ux = (d.ex - d.sx) / (d.L || 1), uy = (d.ey - d.sy) / (d.L || 1);
      const off = q === 1 ? 0 : d.k === 'zigzag' ? 46 * (q < 1 / 3 ? q * 3 : q < 2 / 3 ? 1 - (q - 1 / 3) * 6 : -1 + (q - 2 / 3) * 3)   // 아일랜드 2: 두 번 꺾기
        : d.k === 'curve' ? Math.sin(Math.PI * q) * Math.min(160, d.L * .3) : 0;   // 튀르키예 2: 둥글게 휘어지며
      const px = h.x, py = h.y, prevLevel = lvl(h);
      const nextX = q === 1 ? d.ex : clamp(d.sx + (d.ex - d.sx) * sq - uy * off, f.x0 + 12, f.x1 - 12);
      const nextY = q === 1 ? d.ey : clamp(d.sy + (d.ey - d.sy) * sq + ux * off * .8, f.y0 + 22, f.y1);
      moveFighter(h, nextX - px, nextY - py);
      // 고속 돌진도 같은 층의 프레임 사이 경로를 판정 (사용자 2026-12-14 모두 제안대로)
      if (DUEL.landmark?.climb) {
        h.ramp = h.lastRamp = null;
        h.level = topLevelAt(h.x, h.y); h.high = h.level > 0;
      }
      const sweepX = prevLevel === lvl(h) ? px : h.x, sweepY = prevLevel === lvl(h) ? py : h.y;
      let dx = h.x - px, dy = h.y - py; { const l = Math.hypot(dx, dy); if (l > .01) { dx /= l; dy /= l; } else { dx = ux; dy = uy; } }
      d.dx = dx; d.dy = dy;
      const angle = Math.atan2(dy, dx);
      const body = d.source?.body || startSkillBody(d.source, h.x, h.y, angle);
      if (body) placeSideBody(body, h, angle, 26, 10);
      h.moving = true; h.walkT += dt; d.path.push([h.x, h.y]);
      const offs = d.k === 'clones' ? [0, 30, -30] : [0];   // 스웨덴 1: 은빛 분신 2명이 양옆에서
      if (d.gT <= 0 && DASH_HERO[d.source?.id]) d.gT = 1e9;   // 프랑스2 백마 돌진·그리스2 번개 창 (게임 1): 공통 잔상(장수 겹그림) 안 남김
      if (d.gT <= 0) { const lite = feelOn(); d.gT = NO_AFTER ? .03 : lite ? AFTER.GHOST_GAP : .045; const g = heroLookNow(); for (const o of offs) if (!NO_AFTER || (o && AFTER_EXC.clones)) G.fx.push({ kind: 'ghost', key: g.key, x: h.x - dy * o, y: h.y + dx * o * .8, cell: g.cell, flip: g.flip, folder: g.folder, t: 0, life: NO_AFTER ? .035 : AFTER.GHOST_LIFE, clone: !!o, dash: d, lite: lite && !o }); }   // 잔상 줄이기: 0.075초마다 0.15초 → 동시에 최대 2개

      const crossing = dashCrossing(h);   // 층을 넘는 중(공중)이면 아무도 안 맞아요 — 같은 층을 달리는 동안은 그대로 (아래 dashCrossing)
      for (const o of (d.k === 'leap' || (d.k === 'turtle' && d.t === 0) || crossing ? [] : offs)) for (const a of targetsOf(G.hero)) if (!a.dead && !fighterProtected(a) && !a.entering && !d.hit.has(a) && onSkillFloor(a) && distSeg(a.x, a.y, sweepX - dy * o, sweepY + dx * o * .8, h.x - dy * o, h.y + dx * o * .8) < a.r + width * reachMul(d.source?.id)) {
        d.hit.add(a); let dmg = d.dmg;
        if (d.k === 'focus') { if (!d.first) { d.first = a; dmg = d.base * m.first; } else dmg = d.base * m.rest; }   // 스페인 1: 첫 마리에 몰아서
        if (d.k === 'accel') dmg = d.base * (m.from + (m.to - m.from) * Math.min(1, d.t / d.dur));   // 뒤에 맞을수록 세게
        if (d.k === 'turtle') {
          damage(a, dmg, dx, dy, true, { finisher: true, skill: true, turtle: true, afterX: h.x, afterY: h.y });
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
        if (!a.react || a.reactSrc === d.source) {
          moveFighter(a, h.x + dx * (30 + i * 10) - a.x, h.y + dy * (30 + i * 10) * .8 - a.y);
        }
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
          if (a.reactSrc === d.source && a.react?.deferred) {
            a.react.deferred = false;
            if (nearWall) {
              a.react.wall = true;
              shakeReact(a);
              G.fx.push({ kind: 'hitReactWall', x: a.x, y: a.y, lift: a.platLift || 0, t: 0, life: .24 });
            }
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
        if (d.k === 'spearEnd') G.shots.push(fromTip({ kind: 'lance', dashFx: DASH_HERO[d.source?.id]?.onSpear ? d.source.id : null, source: d.source, x: h.x + dx * 16, y: h.y + dy * 16, vx: dx * TEMP.SHOT_SPEED * 1.3, vy: dy * TEMP.SHOT_SPEED * 1.3, dmg: d.base * m.spear, heroShot: 'spearEnd', life: .7, age: 0, skill: true, skillN: 2, hits: new Set() }, weaponTip(Math.atan2(dy, dx), 0, h), false, h));   // 그리스 2: 끝에서 창 던지기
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
        if (DASH_HERO[d.source?.id] && !DASH_HERO[d.source.id].onSpear) dashImpact(d.source.id, h.x, h.y, d.a0);   // 프랑스2 (게임 1): 끝 충돌 충격파 (그림만)
        const trimEnd = d.source?.id === 'korea-1' || !!DASH_HERO[d.source?.id];   // 게임 1 GDD 0-30 (사용자 2026-12-10 "거북선이 달려나가는 것만"): 한국1은 돌진 끝 착지 터짐·잔해·끝 큰 터짐(fx3) 안 그려요
        if (d.source && !trimEnd) skillLanding(d.source, h.x, h.y, 108);
        if (hasRideArt(d.source?.id)) d.source.rideEnded = G.combatT;
        if (d.source) { const sf = G.stageFx?.find(e => e.source === d.source); startFx3(d.source, sf ? sf.x : h.x, sf ? sf.y : h.y); }   // 끝 큰 터짐: 돌진이 끝나는 자리 (EDDIE-53) — 단계 그림이 있는 돌진은 fx1·fx2와 같은 조준 자리(이스라엘2처럼 되돌아오는 돌진이 가까이 쏘면 장수 자리에 터지던 것)
        endSkillBody(d.source, BODY.HOLD);
        // 돌진이 끝나는 순간 잔상·분신 꼬리·지나간 길 그림을 0초로 지워요 — 사용자 확정 2026-11-30 (기획 GDD 0-20 3), 11~20위 플레이 뒤)
        G.fx = G.fx.filter(e => !(e.dash === d && (e.kind === 'ghost' || e.mode === 'trail')));
        h.dash = null;
        for (const st of G.structures) { if (st.dead) continue; const nx = h.x - st.x, ny = h.y - st.y, d0 = Math.hypot(nx, ny); if (d0 < st.r + h.r) { h.x = st.x + (d0 ? nx / d0 : 1) * (st.r + h.r + .5); h.y = st.y + (d0 ? ny / d0 : 0) * (st.r + h.r + .5); } }   // 돌진이 장애물 안에서 끝나면 가장 가까운 바깥 자리로
        clampFighter(h);
        h.platLift = liftFor(h); h.fallV = 0;   // 돌진 착지 높이 바로 맞추기 — 층 2에 내렸는데 한두 프레임 바닥 높이로 그려지던 것 (사용자 2026-12-14 미국 맵 다섯가지 고쳐 ②)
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
        const baseAngle = Math.hypot(b.tx - h.x, b.ty - h.y) > 0 ? Math.atan2(b.ty - h.y, b.tx - h.x) : b.ang;
        const a = baseAngle + (b.N > 1 && m.k !== 'bounce' && m.k !== 'lob' ? ((b.n % 3) - 1) * .06 : 0);
        if (m.k === 'arcs8') {   // 헝가리 1 여덟 방향 베기는 조준점 중심 (사용자 2026-12-14 모두 제안대로)
          const q = b.ang + b.n * Math.PI / 4;
          hitCircle(b.tx, b.ty, aimR(skillOf(h.country, b.skillN), b.source?.id), b.base * m.mul, { motionAngle: q, test: (al, ex, ey) => { const u = Math.atan2(ey, ex) - q; return (!ex && !ey) || Math.abs(Math.atan2(Math.sin(u), Math.cos(u))) < Math.PI / 6; } });
          barrageArt(b.skillN, b.tx, b.ty, q);
          commonSkillFx('slash', b.tx, b.ty, 120, q); h.atkT = .1; if (feelOn()) followPose(q, .1, 1); b.n++; AUDIO.play('swing'); continue;
        }
        let kind = BARRAGE_SHOT[h.country.ranged] || 'streak', dmg = b.dmg, sp = TEMP.SHOT_SPEED * 1.25;
        const extra = {};
        if (m.k === 'pierce') { kind = 'lance'; extra.hits = new Set(); }                                      // 스위스 2: 꿰뚫기
        else if (m.k === 'bounce') { kind = 'beam'; extra.bounce = 1; }                                        // 미국 1: 벽에 한 번 튕김
        else if (m.k === 'lastHit') { const last = b.n === b.N - 1; kind = last ? 'star' : 'streak'; dmg = b.base * (last ? m.last : m.mul); }   // 네덜란드 1: 마지막 3배
        else if (m.k === 'boomer') { kind = 'boomerang'; extra.hits = new Set(); extra.big = m.big || RANGE.bigBoomer; dmg = b.base * m.out; extra.dmgBack = b.base * m.back; sp = TEMP.SHOT_SPEED; }   // 호주 1: 부메랑 5개 부채꼴 (기획 2026-11-25), 하나당 가고 오며
        else if (m.k === 'stick') { kind = 'axe'; dmg = b.base * m.mul; extra.stick = b.base / m.div; extra.life = .45; sp = TEMP.SHOT_SPEED * .9; }   // 캐나다 1: 바닥에 박혀 2초
        else if (m.k === 'lob') { kind = 'sling'; extra.lob = b.base * m.mul; dmg = 0; sp = LOB_SPEED; extra.noHit = true; }   // 이스라엘 1: 포물선으로 떨어진 자리
        else if (m.k === 'splash') { kind = 'streak'; extra.seekMark = true; extra.onHit = a2 => { hitCircle(a2.x, a2.y, 46, b.base / m.sdiv, { skip: new Set([a2]), heavy: false, main: false }); }; }   // 포르투갈 2: 옆으로 튀는 물방울
        else if (m.k === 'ricochet') { kind = 'axe'; dmg = b.base * m.mul; extra.bounces = m.n; extra.chain = new Set(); extra.onHit = LEAP_SHOT[b.source?.id] ? leapHit : ricochet; sp = TEMP.SHOT_SPEED; if (LEAP_SHOT[b.source?.id]) extra.hop = { x0: h.x, y0: h.y, x1: b.tx, y1: b.ty, first: true }; }   // 슬로바키아 2 (게임 1 r139: 도끼 대신 산사람이 뛰어요 — 그림만)
        else if (kind === 'boomerang') extra.hits = new Set();
        if (m.k === 'stepThrust') {   // QA 고침 2026-11-27: 목표까지만 전진하고 그 자리에서 찔러요.
          const ex = b.tx - h.x, ey = b.ty - h.y;
          const step = 1 / Math.max(1, Math.hypot(ex / 12, ey / 10));
          moveFighter(h, ex * step, ey * step);
          kind = 'streak';
          if (ITALY2_MARCH[b.source?.id]) italyThrustFx(b.source.id, h.x, h.y, a);   // 이탈리아2 (게임 1): 찌를 때마다 검끝 앞 1단계 (그림만)
        }
        if (m.k === 'pierce') extra.heroShot = m.k;
        if (m.k === 'lastHit' && last) extra.big = RANGE.bigLast;
        const targeted = m.k === 'bounce' || m.k === 'boomer' || m.k === 'lob';
        const offset = targeted ? Math.min(16, Math.hypot(b.tx - h.x, b.ty - h.y) / 2) : 16;
        const sh = fromTip(Object.assign({ kind, source: b.source, last, x: h.x + Math.cos(a) * offset, y: h.y + Math.sin(a) * offset, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, dmg, life: Math.max(1.4, Math.hypot(b.tx - h.x, b.ty - h.y) / sp + .15), age: 0, skill: true, skillN: b.skillN }, extra), weaponTip(a, 0, h), false, h);
        // 미국·호주·이스라엘 탄은 발사점에서 클릭점으로 향해요 (사용자 2026-12-14 모두 제안대로)
        if (targeted) {
          const ex = b.tx - sh.x, ey = b.ty - sh.y, distance = Math.hypot(ex, ey);
          if (m.k === 'bounce') {
            const floor = FIELD.floor;
            const diagonal = Math.hypot(floor.x1 - floor.x0 + 20, floor.y1 - floor.y0 + 20);
            sh.life = 2 * diagonal / sp + .15;
            if (distance > 0) { sh.vx = ex / distance * sp; sh.vy = ey / distance * sp; }
          } else {
            const time = Math.max(.12, distance / sp);
            sh.vx = ex / time; sh.vy = ey / time;
            if (m.k === 'boomer') {
              sh.turnAt = time;
              sh.turnX = b.tx; sh.turnY = b.ty;
              sh.life = time * 2 + 2.16;
            } else {
              sh.life = time;
              sh.landX = b.tx; sh.landY = b.ty;
              sh.lobR = m.r * loungeScale(b.tx, b.ty, b.source?.impactLevel ?? 0, m.r);
            }
          }
        }
        if (m.k === 'stick') {
          sh.life = Math.max(.12, Math.hypot(b.tx - sh.x, b.ty - sh.y) / sp);
          sh.vx = (b.tx - sh.x) / sh.life;
          sh.vy = (b.ty - sh.y) / sh.life;
        }
        sh.motionPort = b.n;
        if (sh.source?.id === 'canada-1') {
          sh.runnerX = h.x;
          sh.runnerY = h.y;
        }
        G.shots.push(sh);
        if (SKILL_MOTION[b.source?.id] === 'volley') {
          motionImpact(b.source, sh.x, sh.y, 30, { angle: a, fire: true, port: b.n });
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
      if (mk.reactHits) for (const a of mk.reactHits) {
        if (!skillLevelOk(a, mk.source) || Math.hypot(a.x - mk.x, a.y - mk.y) >= RANGE.print + a.r * .5) mk.reactHits.delete(a);
      }
      if (mk.tick <= 0) { mk.tick += .5; withSkill(mk.source, () => hitCircle(mk.x, mk.y, RANGE.print, mk.dmg, { reactZone: mk, heavy: false, main: false, test: al => G.combatT - (al.printT == null ? -9 : al.printT) >= .49, each: al => { al.printT = G.combatT; } })); }   // 같은 외계인은 자국 여러 개에 같이 밟혀도 0.5초에 한 번 (QA M2)
    }
    G.marks = G.marks.filter(mk => mk.t < mk.life);
    G.ents = G.ents.filter(e => withSkill(e.source, () => e.update(dt)) !== false);
    for (const z of G.zones) withSkill(z.source, () => {   // 설치: 지름 180 구역 3초
      z.t += dt;
      const scale = (z.source?.lounge ?? 1) * (z.source?.rangeScale ?? 1);
      if (z.orbit) { const u = clamp(z.t / (z.life || SKB.ZONE_TIME), 0, 1), a = z.orbit.a0 + u * Math.PI * 2;   // 시계 방향(화면에서 y가 아래라 각도가 커지는 쪽) 1바퀴 (게임 1 호주2)
        z.x = z.orbit.cx + Math.cos(a) * z.orbit.R; z.y = z.orbit.cy + Math.sin(a) * z.orbit.R;
        // 돌면서 안쪽으로 끌어당기기 (게임 1 호주2, 사용자 2026-12-12): 소환진 전체(가운데 cx·cy, 반지름 z.r) 안 상대를 회오리 자리로 — 피해·간격 그대로
        if (z.t >= 0 && z.t < (z.life || SKB.ZONE_TIME)) { const E = AFTER_EFFECT[z.source?.id];
          if (E?.kind === 'pull') for (const al of targetsOf(G.hero)) { if (al.dead || al.entering || fighterProtected(al) || !onSkillFloor(al) || Math.hypot(al.x - z.orbit.cx, al.y - z.orbit.cy) >= z.r) continue;
            const dx = z.x - al.x, dy = z.y - al.y;
            if (Math.hypot(dx, dy) < z.r) pullHitReaction(al, z, dx, dy);
            displaceStatus(al, dx, dy, Math.min(Math.hypot(dx, dy), (al.type === 'boss' ? E.bossPower ?? E.power : E.power) * dt)); } } }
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
        if (z.source && !['trap', 'gather'].includes(z.k)) skillBlast(z.source, z.x, z.y, z.r);
        applyLinkHits(z);
        z.showArt?.();
        if (z.launch) AUDIO.play('impact');
        if (z.k === 'ring6') motionImpact(z.source, z.x, z.y, z.r);
        if (z.k === 'ring6') {   // QA 고침 2026-11-27: 도착 안쪽 피해는 경계 횟수와 별도예요.
          for (const a of targetsOf(G.hero)) {
            if (a.dead || a.entering || !onSkillFloor(a)) continue;
            const inside = Math.hypot(a.x - z.x, (a.y - z.y) / RANGE.ring6Ratio) < z.r;
            z.inside.set(a, inside);
            if (inside) {
              damage(a, z.base * z.mod.inner, 0, 0, false, { skill: true, afterX: z.x, afterY: z.y });
              if (z.source) skillRecoil(a, a.x - z.x, a.y - z.y, z.source.blast?.beat);
            }
          }
        }
      }
      if (z.k === 'rings') {   // 미국 2: 1초마다 퍼지는 고리가 지나가며 맞혀요
        if (z.reactHits) for (const a of z.reactHits) {
          if (!onSkillFloor(a) || Math.hypot(a.x - z.x, a.y - z.y) >= (RANGE.zonePulse + RANGE.ringTravelExtra + RANGE.ringOuter) * scale + a.r * .5) z.reactHits.delete(a);
        }
        if (z.t >= z.nextRing && z.nextRing < SKB.ZONE_TIME - .5) {
          motionImpact(z.source, z.x, z.y, RANGE.zonePulse);
          z.rings.push({ t0: z.t, hit: new Set() });
          z.nextRing = z.nextRing === 0 ? 1.15 : z.nextRing + 1;
          commonSkillFx('ring', z.x, z.y, RANGE.zonePulse * 2, 0, z.skillN);
          AUDIO.play('tink');
        }
        for (const rg of z.rings) { const r = (z.t - rg.t0) / .6 * RANGE.zonePulse; if (r > RANGE.zonePulse + RANGE.ringTravelExtra) continue;
          hitCircle(z.x, z.y, (r + RANGE.ringOuter) * scale, z.base / z.mod.div, {
            skip: rg.hit, reactZone: z, heavy: false, main: false, periodic: true, ground: true, test: (a, ex, ey, d) => d > (r - RANGE.ringInner) * scale,
            each: z.source && rg === z.rings[0] ? (a, nx, ny) => skillRecoil(a, nx, ny, z.source.blast?.beat) : undefined,
          }); }
        return;
      }
      if (z.k === 'trap') {   // 스위스 1: 처음 들어온 외계인에게 창이 한 번 크게 → 구역 사라짐
        if (z.t <= .2) return;
        const a = targetsOf(G.hero).find(alien => !alien.dead && !alien.entering &&
          onSkillFloor(alien) && Math.abs(alien.x - z.x) / z.r + Math.abs(alien.y - z.y) / (z.r * RANGE.zoneEdgeRatio) < 1);
        if (!a) return;
        if (z.source && !swissSpikesReady()) skillBlast(z.source, a.x, a.y, 50);   // 솟는 창 판: 흰 터짐 없음
        if (swissSpikesReady()) { motionImpact(z.source, z.x, z.y, z.r, { hitX: a.x, hitY: a.y }); withSkill(z.source, () => swissSpikes(z)); z.t = 99; return; }   // 솟는 창 다섯 번 (게임 1 SWISS_SPIKES)
        damage(a, z.base * z.mod.mul, 0, 1, true, { finisher: true, skill: true, afterX: z.x, afterY: z.y });
        if (z.source) skillRecoil(a, a.x - z.x, a.y - z.y, z.source.blast?.beat);
        // QA 고침 2026-11-27: 발동시킨 적 주위 50px에 추가 피해.
        motionImpact(z.source, z.x, z.y, z.r, { hitX: a.x, hitY: a.y });
        hitCircle(a.x, a.y, RANGE.trapBurst * scale, z.base * .5, { skip: new Set([a]), motionQuiet: true, test: (other, ex, ey) => Math.hypot(ex, ey) <= RANGE.trapBurst * scale });
        if (!z.source) commonSkillFx('impact', a.x, a.y, 120, 0, 1);
        AUDIO.play('impSmash');
        z.t = 99;
        return;
      }
      if (z.k === 'ring6') {   // 스웨덴 2: 활성 원진의 경계 피해 (한 마리 최대 3번)
        if (z.t < 0) return;
        for (const a of targetsOf(G.hero)) { if (a.dead || a.entering || !onSkillFloor(a)) continue; const inn = Math.hypot(a.x - z.x, (a.y - z.y) / RANGE.ring6Ratio) < z.r, was = z.inside.get(a);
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
          if (d <= 8 || d >= z.r) continue;
          pullHitReaction(a, z, ex, ey);
          const distance = Math.min(d, effect.power * gatherDt);
          moveFighter(a, ex / d * distance, ey / d * distance);
          a.stun = effect.time;
          applyStatus(a, 'canada-2');
        }
        if (z.t >= z.life && !z.boom) { z.boom = true; if (GATHER_ART[z.source?.id]) gatherBurst(z);   /* 터지는 순간 얼음 결정 (게임 1, 그림만) */ hitCircle(z.x, z.y, z.r, z.base * z.mod.mul); AUDIO.play('impSmash'); }
        return;
      }
      if (z.k === 'corners') {   // 이탈리아 1: 네 모서리에서 짧은 창이 가운데로 동시에
        if (!z.boom) { z.boom = true; const sk = new Set(); hitCircle(z.x, z.y, RANGE.corners * scale, z.base * z.mod.mul, { skip: sk, motionQuiet: true }); hitCircle(z.x, z.y, Math.hypot(z.r, z.r * RANGE.zoneEdgeRatio), z.base * z.mod.edge, { skip: sk, test: (a, ex, ey) => Math.abs(ex) < z.r && Math.abs(ey) < z.r * RANGE.zoneEdgeRatio }); AUDIO.play('impact'); }
        return;
      }
      if (z.reactHits) for (const a of z.reactHits) {
        if (!onSkillFloor(a) || Math.hypot(a.x - z.x, a.y - z.y) >= z.r + a.r * .5) z.reactHits.delete(a);
      }
      if (z.t + 1e-9 >= z.nextTick && z.nextTick < (z.life || SKB.ZONE_TIME)) {
        // 첫 틱을 착지에서 소진하고 나머지는 기존 시각을 유지해요.
        const periodic = z.nextTick > 0;
        z.nextTick += z.nextTick === 0 && !z.arrows ? SKB.ZONE_TICK * 1.5 : SKB.ZONE_TICK;
        hitCircle(z.x, z.y, z.r, z.dmg, { heavy: false, main: false, periodic, afterZone: z, reactZone: z });
        if (z.slow) commonSkillFx('ring', z.x, z.y, RANGE.zonePulse * 2, 0, z.skillN);
      }
    });
    G.zones = G.zones.filter(z => {
      if (z.t < (z.life || SKB.ZONE_TIME) + (z.k === 'gather' ? .05 : 0)) return true;
      // (칠레2 바람 끝 터짐 fx3는 게임 1 GDD 0-30으로 안 그려요 — 4차)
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
  function shotKind(kind, x, y, a, age, spin0, key = G.country.key) {
    const el = SKILL_AURAS[key]?.[0], eimg = shotArt(el);
    if (kind === 'orb') { elemCell(eimg, 2 + Math.floor(age / .06) % 2, x, y, a, 58, 1); return; }   // 원소 구슬 (게임 1) — 그림이 없으면 안 그려요
    if (kind === 'disc') { FX.cell('fx/shot-disc', 6, Math.floor(age / .05) % 4, x, y, age * 18, 50); return; }   // 회전 칼바람 (1~4칸 돌기)
    if (kind === 'lbeam') {   // 빛 찌르기: 빛 꼬리 그림 + 원소 머리 (게임 1 r57) — 그림이 없으면 원소 머리만
      const tail = UI.img['extra/lbeam-tail'];
      if (tail?.naturalWidth) {   // 탄 머리 = 칸 오른쪽 가운데, 0.06초/칸 반복, 가산
        const cw = tail.naturalWidth / 6, f = Math.floor(age / .06) % 6, sz = 96;
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.translate(x, y); ctx.rotate(a); ctx.drawImage(tail, f * cw, 0, cw, tail.naturalHeight, -sz, -sz / 2, sz, sz); ctx.restore();
      }
      elemCell(eimg, 2 + Math.floor(age / .06) % 2, x, y, a, 40, 1); return;
    }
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
    if (!s.skill && s.kind !== 'orb' && s.kind !== 'lbeam') { const el = SKILL_AURAS[key]?.[0]; elemCell(shotArt(el), 2 + Math.floor(s.age / .06) % 2, s.x - Math.cos(a) * 7, y - Math.sin(a) * 7, a, 45, 1); }   // 원소 꼬리 (게임 1 spec 1: 3·4칸, 7px 뒤 45px)
    if (s.boost && !reduceMotion) for (const [dt, al] of [[.04, .4], [.08, .2]]) { ctx.save(); ctx.globalAlpha *= al; shotKind(s.kind, s.x - s.vx * dt, y - s.vy * dt, a, s.age, s.spin0, key); ctx.restore(); }   // 무적 중 쏜 탄: 흰 잔상 2개 (0.04초 간격)
  }
  // ---- 스킬 그림과 조준 UI ----
  const SKW = '#FFFFFF', SKS = '#C9CED6', SKG = '#E8D9A8';
  // 룬 고리 (디자인 ring-<원소>, 6칸 0.1초 반복, 가산): 그림 속 타원(칸 폭 463·높이 247/512)이 바닥의 반지름 r 원이 되게 늘려요
  function runeRing(x, y, r, element, alpha = 1, ratio = 1, deco = false, order = 94, lift) {   // deco: 꾸밈 고리(맞은 자리·외계인 발밑) — 스킬 정리(fxLite)에서는 안 그려요. 조준·사거리·장판 범위는 늘 그려요
    const name = 'extra/ring-' + element;
    if (!UI.img[name]?.naturalWidth) return false;
    if (deco && fxLite()) return true;
    const tex = R3D.cellTex(name, null, 6, Math.floor(G.t / .1) % 6);
    R3D.decal(tex, x, y, 2 * r * 512 / 463, 2 * r * ratio * 512 / 247, { alpha: Math.min(1, alpha * .8), add: true, order, lift, effect: true });   // 금빛 고리가 외계인을 덮어 20% 낮춤
    return true;
  }
  // 바닥에 눕힌 그림(이미 2:1로 눕혀 그린 칸)을 바닥의 반지름 rx·ry 모양에 맞춰 늘려요 — 그림 속 모양 크기(512칸 기준) 표
  const FLOOR_FIT = { 'aim-square': [447, 218], 'aim-diamond': [449, 221], 'aim-cross': [458, 234], 'status-ring': [409, 205],
    'alien-jump-warn': [406, 201], 'hero-invuln-ring': [410, 203], 'silver-ring': [432, 220], 'ring': [463, 247], 'motion-ring': [453, 227], 'tap-target': [427, 208] };
  function floorFit(name, frame, x, y, rx, ry, o = {}) {
    const full = 'extra/' + name;
    if (!UI.img[full]?.naturalWidth) return false;
    const [bw, bh] = FLOOR_FIT[name.replace(/-(stun|slow|root|knock|lift|flinch|stagger|mark|pull|radial|fear|dot|weaken|seal|gather|wall|confuse|shotSlow|fire|water|earth|wind|ice|lightning|nature|gold)$/, '')] || [460, 240];
    const tex = o.still ? R3D.tex(full) : R3D.cellTex(full, null, 6, frame);
    R3D.decal(tex, x, y, 2 * rx * 512 / bw, 2 * ry * 512 / bh,
      { alpha: o.alpha ?? 1, add: o.add ?? true, color: o.color, angle: o.angle || 0, order: o.order ?? 94, lift: o.lift, effect: true });
    return true;
  }
  const loopFrame = (step = .1) => Math.floor(G.t / step) % 6;
  // 조준 부채꼴 (디자인 aim-fan-slice: 꼭짓점 = 칸 왼쪽 가운데, 바깥 호 x 479/512 · 반높이 71.5): 15°마다 한 장씩 돌려 붙여요. 가산·원소 색
  function aimFan(x, y, R, ang, half, element, alpha = 1, lift) {
    const name = 'extra/aim-fan-slice';
    if (!UI.img[name]?.naturalWidth) return false;
    const n = Math.max(1, Math.ceil(2 * half / (Math.PI / 12))), step = 2 * half / n, W = R * 512 / 479;
    const D = 512 * R * Math.tan(step / 2 * 1.1) / 71.5, tex = R3D.cellTex(name, null, 6, Math.floor(G.t / .1) % 6);
    for (let i = 0; i < n; i++) {
      const a = ang - half + step * (i + .5);
      R3D.decal(tex, x + Math.cos(a) * W / 2, y + Math.sin(a) * W / 2, W, D, { angle: a, add: true, color: PREP_ELEMENT_COLOR[element], alpha, order: 94, lift, effect: true });
    }
    return true;
  }
  // 조준 화살표 (디자인 aim-arrow: 윗줄 1 시작·2 가운데·3 끝 / 아랫줄 4·5·6, 0.15초씩 번갈아): 가운데 조각을 이어 붙여 거리만큼, 끝 화살촉이 목표에. 띠 높이 = 칸 12%
  function aimArrow(x0, y0, x1, y1, band, element, alpha = 1, name = 'extra/aim-arrow', lift) {
    if (!UI.img[name]?.naturalWidth) return false;
    const L = Math.hypot(x1 - x0, y1 - y0); if (L < 8) return true;
    const a = Math.atan2(y1 - y0, x1 - x0), c = Math.cos(a), sn = Math.sin(a), row = Math.floor(G.t / .15) % 2 * 3;
    let P = band / .12; const ends = Math.min(P, L / 2);
    const put = (frame, u0, u1) => R3D.decal(R3D.cellTex(name, null, 6, row + frame), x0 + c * (u0 + u1) / 2, y0 + sn * (u0 + u1) / 2, u1 - u0, P,
      { angle: a, add: true, color: PREP_ELEMENT_COLOR[element], alpha, order: 95, lift, effect: true });
    put(0, 0, ends);
    const mid = L - 2 * ends;
    if (mid > 1) { const m = Math.ceil(mid / P); for (let i = 0; i < m; i++) put(1, ends + mid * i / m - .5, ends + mid * (i + 1) / m + .5); }
    put(2, L - ends, L);
    return true;
  }
  const isAreaSkill = sk => sk.mod?.k === 'arcs8' ||
    sk.type === 'zone' || (sk.type === 'area' && sk.mod?.k !== 'cannon');
  const skillRangeScale = (h, sk) => isAreaSkill(sk) ? 1.3 * (1 + ITEM_CARD.effects.skillrange.rate * cardN(h, 'skillrange')) * (h?.trans && h.country?.rank === 1 ? 1 + TRANS.usaRange : 1) * evoRange(h, sk) : 1;   // 초월한 미국: 범위 스킬 +10% ([제안])
  function aimR(sk, id, source = activeSkill?.id === id ? activeSkill : null) {
    const k = sk.mod?.k;
    if (isAreaSkill(sk)) {
      let r = sk.type === 'zone' ? RANGE.zone : RANGE[k] ?? RANGE.area;
      if (k === 'rings') r = RANGE.zonePulse + RANGE.ringTravelExtra + RANGE.ringOuter;
      if (k === 'widen') r = RANGE.widen.at(-1);
      if (k === 'twoRings') r = RANGE.twoRingsOuter;
      if (k === 'phalanx') r = RANGE.phalanxWidth;
      if (k === 'orbit') r = TURKIYE1.FAN_R;
      r *= SKILL_HIT_SIZE[id] ?? SKILL_SIZE[id] ?? 1;
      if (k !== 'orbit') r = legacyCircleRadius(id, r, DUEL.shortReach.reach);
      return r * (source?.rangeScale ?? skillRangeScale(G.hero, sk)) * (source?.lounge ?? 1);
    }
    if (k === 'cannon') return RANGE.cannonBig;
    if (sk.type === 'dash') return k === 'turtle' ? sk.mod.r
      : k === 'leap' || k === 'endSmash' ? RANGE[k] : dashRadius(k);
    if (k === 'lob') return sk.mod.r;
    if (k === 'lastHit') return RANGE.projectile * RANGE.bigLast;
    if (k === 'boomer') return RANGE.projectile * (sk.mod.big || RANGE.bigBoomer);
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
  // 단계 그림의 착지 기준도 조준점 (사용자 2026-12-14 모두 제안대로)
  const AIM_MARK_R = 34;
  let aimHeld = null;
  function aimCancelled(h, a, target) {
    return a.cancel || h.dead || sLeft(a.n, h) <= 0 || h.moveDash || activeStatus(h, 'seal') ||
      (a.n === 2 && h.skillBattery?.firing()) || skillAimBlocked(h, a.n, target);
  }
  const KEY_CLICK = new URLSearchParams(location.search).get('keyfire') !== '1';   // L·; 클릭 발사 (?keyfire=1 = 예전처럼 떼면 발사 — 시험용)
  function releaseSkillAim(a, target) {
    const h = myFighter();
    if (!h || aimCancelled(h, a, target)) {
      aimHeld = null;
      return;
    }
    aimHeld = { h, n: a.n, target, released: G.t };
    localActs.push({ k: 'skill', n: a.n, target });
  }
  function drawAim(h) {
    if (h !== myFighter()) return;
    const fade = aimHeld?.h === h ? 1 - (G.t - aimHeld.released) / .1 : 0;
    const a = aim?.t ? aim : fade > 0 ? aimHeld : null;
    if (!a || !acceptsCombatInput()) return;
    const target = a.t || a.target, sk = skillOf(h.country, a.n), k = sk.mod?.k, id = h.country.key + '-' + a.n;
    const { x, y, tx, ty, ang, level, radius, rangeScale, lounge } = skillAim(h, sk, id, target);
    const R = radius * (1 + (ZONE_ORBIT[id]?.r ?? 0));
    const empty = !!aim && sLeft(a.n, h) <= 0;   // 남은 횟수 0: 조준 원을 흐리게 (쏘지 않아요)
    const lift = levelLift(level), el = skillElement(id), frame = loopFrame(), opacity = (aim ? 1 : fade) * (empty ? .35 : 1);
    if (aim && aimCancelled(h, a, target)) {
      floorFit('aim-cancel-ring', frame, x, y, Math.max(20, R), Math.max(20, R), { lift, still: true });
      return;
    }
    if (sk.type === 'dash' || RAM_SHIP[id]) {
      aimArrow(h.x, h.y, tx, ty, 16, el, opacity);
      return;
    }
    if (!isAreaSkill(sk)) {
      runeRing(tx, ty, R, el, opacity, 1, false, 94, lift);
      return;
    }
    const fan = k === 'cone' ? Math.PI / 3 : k === 'orbit' ? TURKIYE1.FAN_HALF * D2R
      : k === 'fear' || k === 'gust' ? Math.PI / 2 : k === 'wings' ? Math.PI * .8 : 0;
    const ratio = k === 'ring6' ? RANGE.ring6Ratio : 1, edge = RANGE.zoneEdgeRatio;
    const c = Math.cos(ang), sn = Math.sin(ang), length = R * RANGE.phalanxLength / RANGE.phalanxWidth;
    const crack = k === 'crack' ? crackPath(x, y, c, sn, lounge) : null;
    const inside = targetsOf(h).some(other => {
      if (other.dead || other.entering || fighterProtected(other) || lvl(other) !== level ||
          jumpDodge(other, groundSkill({ id, type: sk.type }))) return false;
      const dx = other.x - x, dy = other.y - y, d = Math.hypot(dx, dy / ratio);
      if (k === 'trap') return Math.abs(dx) + Math.abs(dy) / edge < R;
      if (k === 'corners') return Math.abs(dx) < R && Math.abs(dy) < R * edge || d < RANGE.corners * rangeScale * lounge;
      if (k === 'phalanx') {
        const along = dx * c + dy * sn;
        return Math.abs(along) < length / 2 + other.r * .5 && Math.abs(dy * c - dx * sn) < R + other.r * .5;
      }
      if (crack) return crack.some(([px, py], i) => i > 0 &&
        distSeg(other.x, other.y, crack[i - 1][0], crack[i - 1][1], px, py) < R + other.r * .5);
      const padding = k === 'ring6' || k === 'chain3' ? 0 : other.r * .5;
      return d < R + padding && (!fan || d === 0 || dx * c + dy * sn >= d * Math.cos(fan));
    });
    const alpha = opacity * (inside ? .94 + .06 * (.5 + .5 * Math.cos(G.t * Math.PI * 8)) : .8);
    if (fan) aimFan(x, y, R, ang, fan, el, alpha, lift);
    else if (k === 'phalanx') floorFit('aim-square', frame, x, y,
      length / 2, R, { color: PREP_ELEMENT_COLOR[el], angle: ang, alpha, lift });
    else if (crack) aimArrow(x, y, ...crack.at(-1), R * 2, el, alpha, 'extra/aim-band', lift);
    else if (k === 'corners' || k === 'trap') floorFit(k === 'trap' ? 'aim-diamond' : 'aim-square', frame,
      x, y, R, R * edge, { color: PREP_ELEMENT_COLOR[el], alpha, lift });
    else runeRing(x, y, R, el, alpha / .8, ratio, false, 94, lift);
    floorFit('tap-target', frame, x, y, 20, 20, { alpha, lift, order: 95 });
  }
  function drawAimOutline(center, radiusAt) {
    ctx.beginPath();
    for (let i = 0; i < 120; i++) {
      const a = i * Math.PI * 2 / 120, dx = Math.cos(a), dy = Math.sin(a);
      const r = radiusAt(dx, dy);
      const p = R3D.proj(center.x + dx * r, center.y + dy * r);
      if (i === 0) ctx.moveTo(p.x, p.y);
      // 예비 도형 (그림이 없을 때만 — EDDIE-60): drawAimOutline
      else ctx.lineTo(p.x, p.y);
    }
    ctx.closePath();
    ctx.stroke();
  }

  function drawBatteryRange(h = G.hero) {
    const c = h?.skillBattery;
    if (!c?.firing() || G.scene !== 'play' || h !== myFighter()) return;
    const aim = c.aim(), basic = c.basicTarget();
    const shells = c.korea ? Array.from({ length: CANNON.COUNT - 1 }, (_, i) => c.shellTarget(i, aim)) : [];
    {   // 룬 고리로 (EDDIE-65): 큰 탄착 범위 · 가운데 십자 · 기본 포탄 · 옅은 최대 거리
      const el = skillElement(G.country.key + '-' + (c.korea ? 2 : 1)), reach = shells.reduce((m, sh) => Math.max(m, Math.hypot(sh.x - aim.x, sh.y - aim.y) + sh.r), aim.r);
      const q = R3D.proj(aim.x, aim.y), hitAt = G.hero.heroSkill?.source?.firstHitAt;
      const dim = (G.touchUI && q.y > VH * .38 && (q.x < VW * .34 || q.x > VW * .66) ? .6 : 1) * .75 * (hitAt == null ? 1 : clamp(1 - (cleanTime - hitAt) / .3, 0, 1));   // 첫 피해 뒤 0.3초에 사라짐 · 진하기 ×0.6 (다듬기 3회차)
      if (dim <= 0) return;
      if (runeRing(aim.x, aim.y, reach, el, dim)) {
        floorFit('aim-cross', loopFrame(), aim.x, aim.y, 14, 14, { color: PREP_ELEMENT_COLOR[el], alpha: dim, order: 95 });
        if (c.cannon) runeRing(basic.x, basic.y, basic.r, el, .8 * dim);
        /* 최대 사거리 옅은 원은 맵 전체라 안 그려요 (2026-12-13) */   // 최대 사거리는 아주 옅게 — 조준 고리만 또렷하게 (팀장 결정 2026-12-03)
        return;
      }
    }
    // 큰 탄착 원이 중심을 덮고 소형 탄착 원이 겹쳐요. 방향별 바깥 경계를 이어요.
    ctx.save();
    ctx.lineCap = 'round';
    { const q = R3D.proj(aim.x, aim.y); if (G.touchUI && q.y > VH * .38 && (q.x < VW * .34 || q.x > VW * .66)) ctx.globalAlpha = .6; }   // 오른쪽 조준 엄지·버튼 위에서도 옅게 (조준 거리 자유 2026-11-28)   // QA M22: 왼쪽 엄지 조이스틱 위에서는 범위 표시를 옅게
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
    /* 최대 사거리 옅은 원은 맵 전체라 안 그려요 (2026-12-13) */   // 옅은 큰 원: 조준할 수 있는 최대 거리 (화포 둘레)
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
    { const m = R3D.cellN?.(name, count) ?? count; if (m !== count) { frame = R3D.cellOf(name, count, frame); count = m; } }   // 11칸 그림 (게임 1 EDDIE-93 ⑧)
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
    if (fxLite()) return;   // 시험판 ?fx=lite
    const k = age / p.life, s = p.size, art = UI.img['extra/particle-' + p.element];
    if (art?.naturalWidth) {   // 디자인 particle-<원소> (EDDIE-65 3묶음): 칸마다 입자 하나(1·2 큼 → 5·6 작음), 8~24px로 돌려 찍기. 흙·잎은 보통 합성
      const cw = art.naturalWidth / 6, px = clamp(s * 6, 8, 24), frame = px > 18 ? (p.seedF ??= Math.random() < .5 ? 0 : 1) : px > 12 ? (p.seedF ??= Math.random() < .5 ? 2 : 3) : (p.seedF ??= Math.random() < .5 ? 4 : 5);
      ctx.save(); ctx.translate(p.x + p.vx * age, p.y + p.vy * age + .5 * p.gravity * age ** 2); ctx.rotate((p.rot ??= Math.random() * 6.28) + age * 3);
      ctx.globalAlpha = 1 - k; ctx.globalCompositeOperation = p.element === 'earth' || p.element === 'nature' ? 'source-over' : 'lighter';
      ctx.drawImage(art, frame * cw, 0, cw, art.naturalHeight, -px / 2, -px / 2, px, px); ctx.restore(); return;
    }
    ctx.save();
    ctx.translate(p.x + p.vx * age, p.y + p.vy * age + .5 * p.gravity * age ** 2);
    ctx.globalAlpha = 1 - k;
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = ctx.strokeStyle = ELEM_COAT.colors[p.element];
    ctx.beginPath();
    switch (p.element) {
      case 'fire':
        ctx.fillStyle = k < .4 ? '#ffe08a' : k < .75 ? '#ff9a3a' : '#e0502a';
        // 예비 도형 (그림이 없을 때만 — EDDIE-60): drawElemParticle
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
      if (UI.img['skill/seq/aura-' + b.element]?.naturalWidth) {   // 움직임 줄이기면 첫 칸에 멈춘 그림 (코드 타원 대신, EDDIE-60)
        const frame = reduceMotion ? 0 : Math.floor(age / burst.frameTime) % 4;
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
      if (!UI.img['skill/seq/aura-' + b.element]?.naturalWidth) {   // 예비: 기운 그림이 없을 때만
        ctx.beginPath(); ctx.ellipse(b.x, b.y, radius, radius * ELEM_COAT.ellipse, 0, 0, Math.PI * 2); ctx.stroke();
      }
    }
    ctx.restore();
    for (const p of elemCoatParticles) if (showParticle(p)) drawElemParticle(p, cleanTime - p.start);
  }

  // 단계 그림 스킬(EDDIE-47)은 나라 페이지처럼 단계 그림만 보여요: 그 스킬의 대표·act·body·움직임·바닥 그림은 안 그려요 (맞는 순간 hit·여운 after는 그대로)
  const STAGED_HIDE = /^skill\/(?:seq|u|prop)\/([a-z]+-[12])(?:-(act|body|motion|ground))?$/;
  // 포대에 탄 동안의 몸 그림: 단계 그림이 있는 스킬은 몸 그림을 숨기는데(장수 둘·배 둘 방지), 체코1 수레는 타고 있는 모습으로 남겨요 (사용자 2026-12-06 "추천대로" — 수레 없이 장수가 떠 보이던 것)
  const MOUNT_BODY_KEEP = new Set(['czechia-1', 'netherlands-1']);   // 네덜란드1 배도 (게임 1 사용자 2026-12-12 배 돌진)
  const mountBodyShown = id => MOUNT_BODY_KEEP.has(id) || !(STAGED[id] && hasStageFx(id));
  function stagedHidden(name) { if (HIDE_ART.has(name)) return true; const m = STAGED_HIDE.exec(name); return !!m && !!STAGED[m[1]] && hasStageFx(m[1]); }
  function drawSkillCell(name, count, frame, x, y, angle, size, alpha, opts = {}) {
    if (!opts.keep && stagedHidden(name)) return;
    const { ground = y, add = true, color, flat = false, facing = false, rot = facing ? 0 : angle,
      height = size, base = false, center = !base, lift = 0, tint = 1, orderOffset = 0,
      renderOrder, top = false, variant = null, essential = false, scene = false,
      flip = facing && Math.cos(angle) < 0, layer = cleanLayer || 'act', coatHit, ox = 0 } = opts;
    const hit = layer === 'hit';
    const air = !flat && (hit || (layer === 'act' && !base && (add || lift > 0)) || layer === 'debris');
    const textureVariant = flat ? 'ground-muted' : variant ?? (air ? '#22202a' : null);
    const tex = count === 1 ? R3D.tex(name, textureVariant) : R3D.cellTex(name, textureVariant, count, frame);
    if (!tex || alpha <= 0) return;
    if (G.dbgArtLog) G.dbgArtLog.push({ name, frame, x, y: ground, size, alpha, flip: !!opts.flip });   // 시험용 (GDD 0-33 rule033.js): 이 프레임에 그린 스킬 그림 — 배열을 넣었을 때만 모아요
    const coatId = layer !== 'after' && !opts.noCoat ? elemCoatArt.exec(name)?.[1] : undefined;   // noCoat: 돌진 탈것 원소 빛 테두리 끔 (게임 1 ea5f2cb3, GDD 0-33 C, 스팀)   // 장수 그림에도 원소 빛 (게임 1 e308a82b, 사용자 2026-12-13 "장수 그림 원소 빛 가져와") — 그 그림을 그리는 같은 호출에서만이라 숨긴 그림엔 빛도 없어요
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
      R3D.decal(tex, x, ground, size, height, { alpha: opacity, angle: rot, order: 95, effect: true, flipX: flip && /-d\d$/.test(name) });   // flipX: 16방향 그림 왼쪽만 (EDDIE-77) — 다른 바닥 그림은 그대로
      return;
    }
    const id = cleanId;
    // 주인공(body)이 나와 있는 동안 같은 스킬의 기운·시전·잔여 효과는 한 단계 옅게 — '누가 했는지'가 먼저 보이게
    if (!scene && id && layer !== 'body' && layer !== 'hit' && G.skillBodies?.some(b => b.id === id && cleanTime < b.end)) alpha *= BODY.DIM;
    if (!scene && cleanTime < (cleanHits.get(id)?.dimUntil ?? 0)) {
      if (layer === 'auraFront') alpha *= CLEAN.frontAlpha;
      if (layer === 'act') alpha *= CLEAN.actAlpha;
    }
    const mo = { alpha, rot, flip, oy: y - ground, ox, color, tint }, liftAt = lift + (opts.lift == null ? groundAt(x, ground) : 0);   // 높은 층에서 쓴 효과는 그 층 높이에 (2026-12-13)
    const options = { aspect: size / height, center, lift: liftAt, shadow: false, add: add && !air, effect: true,
      orderOffset, renderOrder: renderOrder ?? (hit ? CLEAN.hitOrder : air ? CLEAN.hitOrder - 1 : undefined), top,
      noFloor: EDITION.fxNoFloorCut && center && liftAt < height / 2,   // 가운데 기준 판의 아래 절반이 바닥 밑으로 내려가면 바닥에 가려 수평으로 잘려요 (게임 1 c416a351 B-026, 스팀만)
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
          const p = R3D.proj(x, ground, liftAt);
          elemCoatSpot(coatId, p.x + cx * p.s, p.y + (y - ground + cy) * p.s,
            size * p.s, height * p.s, rot, coatHit,
            coatHit && { x, ground, lift: liftAt, ox: cx, oy: y - ground + cy });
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
  // 배 돌진 (네덜란드1, 게임 1 8566a2b0 사용자 2026-12-12 "타는거로 두고 배로 깔아뭉게면 대미지가 들어가게 바꾸자 먼가를 쏘고 이런거 안해도될듯"):
  //   탄 채 조준점으로 이동한 뒤 멈춰요. 뱃머리 범위 r과 적별 every초 타격 간격은 그대로예요 (사용자 2026-12-14 모두 제안대로)
  //   mul = 전 5발 합계 ×1.4 ÷ 4번(2.1초 동안 0.5초 간격 최대 4번) = ×0.35 — 한 번 총합은 게임 2 상한(30×배율)·skillScale 그대로 · 질란트 사자(fx2)는 돌진이 끝난 자리에서
  const RAM_SHIP = { 'netherlands-1': { speed: 160, ahead: 26, r: 46, every: .5, mul: .35, knock: 30 } };
  const ramTravelTime = distance => clamp(distance / RAM_SHIP['netherlands-1'].speed, .12, DASH_TRAVEL_MAX);
  function ramShipEnd(source, x, y) {
    const e = G.stageFx?.find(q => q.source === source && q.hit == null);
    if (e) { e.x = e.tx = x; e.y = e.ty = y; e.hit = cleanTime; }
  }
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
      // 예비 도형 (그림이 없을 때만 — EDDIE-60): zoneMark
      c.moveTo(4, 48); c.lineTo(48, 4); c.lineTo(92, 48); c.lineTo(48, 92); c.closePath();
    } else if (shape === 'square') {
      c.rect(4, 4, 88, 88);
    } else {
      c.arc(48, 48, 43, 0, Math.PI * 2);
    }
    if (shape === 'disc') { c.fillStyle = color; c.fill(); } else c.stroke();   // disc = 점령 구역 옅은 바닥 (2026-12-13)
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
        return zone.k === 'corners' ? Math.abs(dx) < zone.r && Math.abs(dy) < zone.r * RANGE.zoneEdgeRatio :
          Math.hypot(dx, dy / RANGE.ring6Ratio) < zone.r;
      }
      if (!inStatusZone(a, zone)) return false;
      if (zone.k === 'trap') return Math.abs(a.x - zone.x) + Math.abs(a.y - zone.y) / RANGE.zoneEdgeRatio < zone.r;
      return true;
    });
    if (!z && !root) return;
    const size = Math.max(16, a.r * (root ? 2.7 : 2.2));
    const drawn = root ? (floorFit('status-ring-root', loopFrame(), a.x, a.y, size / 2, size / 2, { color: '#99ae79', alpha: .75, order: 97 }) || floorFit('status-ring-stun', loopFrame(), a.x, a.y, size / 2, size / 2, { color: '#99ae79', alpha: .75, order: 97 }))
      : runeRing(a.x, a.y, size / 2, skillElement(z.source?.id), .75, 1, true);   // 장판 안 표시 = 룬 고리·덩굴 표식 (EDDIE-65)
    if (!drawn) R3D.decal(zoneMark(root ? '#99ae79' : z.col[1], root ? 'fern' : 'ring'),
      a.x, a.y, size, size, { alpha: .75, order: 97, effect: true });
  }

  function drawZoneCast(z) {
    if (GATHER_ART[z.source?.id]) return;   // 캐나다2 눈보라 (게임 1): 초록 단풍 원(구역 표시)·던지기 줄 안 그림
    const progress = zoneForming(z);
    if (!recording && progress > 0 && (z.t < 0 || (!z.boom && z.t < (z.life || SKB.ZONE_TIME)))) {
      const size = z.r * 2 * (z.t >= 0 || reduceMotion ? 1 : .18 + .82 * (1 - (1 - progress) ** 2));
      const shape = z.k === 'trap' ? 'diamond' : z.k === 'corners' ? 'square' : 'ring';
      const ratio = shape !== 'ring' ? RANGE.zoneEdgeRatio : z.k === 'ring6' ? RANGE.ring6Ratio : 1;
      // 미국2: 범위 원은 시전부터 첫 피해까지만, 그다음 0.3초에 사라짐 (기획 추천, GDD 미국2 🔧)
      const hitAt = z.source?.firstHitAt;   // 모든 장판: 시전부터 첫 피해까지만, 그다음 0.3초에 사라짐 (미국2 규칙을 모두에, 다듬기 3회차)
      const keep = hitAt == null ? 1 : clamp(1 - (cleanTime - hitAt) / .3, 0, 1);
      const el = skillElement(z.source?.id), fit = shape === 'ring' ? runeRing(z.x, z.y, size / 2, el, .75 * progress * keep, ratio)
        : floorFit(shape === 'diamond' ? 'aim-diamond' : 'aim-square', loopFrame(), z.x, z.y, size / 2, size * ratio / 2, { color: PREP_ELEMENT_COLOR[el], alpha: .85 * progress * keep });
      if (keep > 0 && !fit)
        R3D.decal(zoneMark(z.col[1], shape), z.x, z.y, size, size * ratio,
          { alpha: .75 * progress * keep, order: 94, effect: true });
    }

    const age = cleanTime - z.castAt;
    if (age < 0 || age >= .2) return;
    if (UI.img['extra/zone-cast-line']?.naturalWidth) {   // 디자인 장판 던지기 줄 (EDDIE-65 7묶음): 장수 → 장판, 0.09초에 뻗어요
      const reach = reduceMotion ? 1 : clamp(age / .09, 0, 1), ex = z.castX + (z.x - z.castX) * reach, ey = z.castY + (z.y - z.castY) * reach;
      aimArrow(z.castX, z.castY, ex, ey, 10, skillElement(z.source?.id), clamp((.2 - age) / .08, 0, 1), 'extra/zone-cast-line'); return;
    }
    const start = { ...R3D.proj(z.castX, z.castY, 34) }, end = { ...R3D.proj(z.x, z.y) };
    const reach = reduceMotion ? 1 : clamp(age / .09, 0, 1);
    ctx.save();
    ctx.globalAlpha = clamp((.2 - age) / .08, 0, 1);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(start.x, start.y);
    // 예비 도형 (그림이 없을 때만 — EDDIE-60): drawZoneCast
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
    if (FX.art('fx-star', age / .11, p.x, p.y, angle, size * p.s * 5)) return;   // 디자인 별 번쩍 (EDDIE-65 4묶음)
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(angle);
    ctx.globalAlpha = 1 - age / .11;
    ctx.lineJoin = 'round';
    const r = size * p.s * (1 + age * 4);
    ctx.beginPath();
    // 예비 도형 (그림이 없을 때만 — EDDIE-60): drawImpactSpark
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
    if (s.hop && LEAP_SHOT[s.source?.id]) return drawLeapShot(s);   // 슬로바키아2 (게임 1): 도끼 대신 뛰는 산사람
    const id = s.source?.id ?? G.hero.country.key + '-' + s.skillN;
    const duration = s.kind === 'boomerang' ? s.turnAt ?? .42 : s.age + s.life;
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
    if (!source || source.id === 'usa-2' || LEAP_SHOT[source.id] || !hasSkillBody(source.id)) return null;   // 슬로바키아2: 산사람은 튕기는 길을 따라 뛰어요 (drawLeapShot)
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
  // 멈춰 선 동안에도 장수가 탄 채로 (게임 1 튀르키예2 사용자 2026-12-12 "말 두마리 보이자나" — 장수가 내리면 빈 말이 따로 서 있어 말이 두 마리로 보였어요)
  const RIDE_STAY = new Set(['turkiye-2']);
  const RIDE_STAY_FADE = .08;   // 탄 채로 있다 짧게 사라져요
  //   스팀판 GDD 0-33 ①: 멈춰 서기(hold) 없이 장수는 바로 내리고(held) 주인공 그림은 0.2초 안에 사라져요
  const bodyFadeOut = id => EDITION.skillCleanEnd ? SKILL_CLEAN.FADE : RIDE_STAY.has(id) ? RIDE_STAY_FADE : BODY.FADE_OUT;   // 스팀판은 RIDE_STAY(탄 채로 서 있기)도 안 써요 (게임 1 설계 B)
  function endSkillBody(source, hold = 0) {
    if (!source?.body) return;
    if (EDITION.skillCleanEnd) hold = 0;
    source.body.end = Math.min(source.body.end, cleanTime + hold + bodyFadeOut(source.id));
    if (EDITION.skillCleanEnd || (hold && !RIDE_STAY.has(source.id))) source.body.held = true;
  }

  function placeSideBody(body, hero, angle, side, back) {
    side = back = 0;   // EDDIE-67 겹침 허용: 장수 옆 26·뒤 10으로 비켜 세우던 것 뺌 (주인공도 장수 자리에)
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

  // 한 몸 시트 자세 (스팀판 RIDE_SEQ): 탄 동안 장수 발밑에 같은 자리·같은 속도로 · 칸은 시전부터 mount → run(RIDE_FRAME마다) · 탄 것이 끝나면 off 칸 0.12초 뒤 없음 (높이 = 장수가 선 층, 게임 2 옥상 싸움)
  function rideSeqPose(h, seq) {
    const skill = h.heroSkill, source = skill.source, d = h.dash, b = h.skillBattery;
    const batRide = b?.source === source && !!b.mount(), riding = d?.source === source || batRide;
    if (riding) { source.rideLive = G.combatT; if (batRide) source.rideBat = true; }   // 마지막으로 탄 때 (그리기 쪽 기록 — 규칙에는 안 써요)
    else if (source.rideLive == null && !(h.cast?.pending && G.combatT - skill.start < 1.5)) return null;
    const age = G.combatT - skill.start, dismount = riding || source.rideLive == null ? -1 : (G.combatT - source.rideLive) / .12;
    if (dismount >= 1 || (dismount >= 0 && !seq.off?.length)) return null;   // loop 시트: 끝나면 바로 원래 장수 (게임 1과 같음)
    const size = RIDE_ART[source.id] * (60 * 128 / 112) * heroScale(h) / 72, k = Math.floor((age - RIDE_MOUNT + 1e-9) / RIDE_FRAME);
    let frame = dismount >= 0 ? seq.off[Math.min(seq.off.length - 1, Math.floor(dismount * seq.off.length))]
      : seq.loop ? seq.loop[Math.floor(age / RIDE_FRAME) % seq.loop.length]
      : age < RIDE_MOUNT - 1e-9 ? seq.mount : seq.run[source.rideBat ? k % seq.run.length : Math.min(seq.run.length - 1, k)];   // 포대는 오래 타서 달리는 칸을 돌려요 (게임 1과 같음)
    const side = (d?.source === source ? d.dx : Math.cos(b?.source === source ? b.angle : skill.a)) < 0 ? -1 : 1;
    if (d?.source === source && d.dur > 0) {   // 짧은 돌진(0.2초대)도 칸을 다 보이게 — 시간 대신 돌진 진행 비율로 (기획 GDD 1-A 12-17 · 게임 1 f1f77022): 탄 자세 시트는 6칸, 1→6 시트는 올라탐+달림 칸 (내려섬 칸은 돌진 끝 뒤)
      const cells = seq.loop || [seq.mount, ...seq.run];
      frame = cells[Math.floor(clamp(d.t / d.dur, 0, .9999) * cells.length)];
    }
    const foot = Array.isArray(seq.foot) ? seq.foot[frame] ?? 0 : seq.foot || 0;   // 게임 1 oneBodyPose: 칸별 아래 빈 몫만큼 내려 발이 장수 발밑에
    return { x: h.x, y: h.y, riderX: h.x, riderY: h.y - size * .24, lift: h.platLift || 0, down: foot * size, size, side, mounting: false, hop: null, oneBody: true,
      name: stageArt(source.id, 'ride'), frame };
  }

  function dashRidePose(h) {
    const skill = h.heroSkill, source = skill?.source;
    if (h.dead || !hasRideArt(source?.id)) return null;
    const seq = rideSeq(source.id);
    if (seq) return rideSeqPose(h, seq);   // 한 몸 시트(장수 포함, 게임 1 RIDE_SEQ와 같은 칸 순서)
    const age = G.combatT - skill.start;
    const ended = source.rideEnded == null ? Infinity : source.rideEnded - skill.start;
    // 순간이동과 짧은 돌진은 도착 지점에서 탑승 한 칸을 보여 준 뒤 내려요.
    //   스팀판 GDD 0-33 ①: 돌진이 끝나는 순간 내려요 — 탑승 한 칸·RIDE_HOLD 더 타기 없음 (내려서는 0.12초 몸짓만)
    const dismountAt = EDITION.skillCleanEnd && ended < Infinity ? ended : Math.max(ended <= RIDE_MOUNT + 1e-9 ? RIDE_MOUNT + RIDE_FRAME : ended, RIDE_HOLD[source.id] ?? 0);   // RIDE_HOLD: 짧은 돌진이어도 그만큼은 타고 있어요 (게임 1 덴마크1)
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
    if (!NO_OBSTACLES && OBSTACLE_SKILLS.has(source.id) && !options.contact && !options.local && !source.obstacleDone) {   // 스킬 장애물 빼기 (위 NO_OBSTACLES)
      source.obstacleDone = true; spawnObstacles(source.id, x, y, r, x0, y0, options.angle ?? ang);
    }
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
    if (source.id === 'italy-1' && italyShield()) life = Math.max(life, ITALY_SHIELD.hold + ITALY_SHIELD.fade + .1);   // 방패병이 찌른 채 1초 버텨요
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
      if (h.team === a.team || source?.id !== 'ireland-1' || !skillLevelOk(a, source) || !h.cast?.pending || source.motionStarted) continue;
      const strength = clamp((cleanTime - source.sceneStart) / Math.max(.01, source.motionLead ?? FEEL_T.AREA_PREP), 0, 1);
      if (!target || strength > pull) { target = areaMotionPose(source); pull = strength; }
    }
    for (const z of G.zones) {
      if (z.source?.hero.team === a.team || !PULL_SKILLS.has(z.source?.id) || !skillLevelOk(a, z.source) || z.boom) continue;
      const time = z.source.id === 'canada-2' ? z.life - z.t : z.nextTick - z.t;
      const strength = clamp(1 - time / .40, 0, 1);
      if (strength > pull && Math.hypot(a.x - z.x, a.y - z.y) < z.r) {
        target = z;
        pull = strength;
      }
    }
    if (onLadder(a)) { const w = Math.sin((a.walkT || 0) * 13); offset.x += w * 3; offset.lift += Math.abs(w) * 4; }   // 사다리 매달려 오르기: 좌우로 번갈아 흔들리며 들썩 (③)
    const sw = sandSwirl(a);
    if (sw) { offset.x += sw.x; offset.y += sw.y; offset.lift += sw.lift; }
    if (target && !a.skillKnock && q >= 1) {
      const dx = target.x - a.x, dy = target.y - a.y, length = Math.hypot(dx, dy);
      if (length > 0 && length < target.r) {
        const p = { ...R3D.proj(a.x, a.y, 0) }, end = R3D.proj(target.x, target.y, 0);   // 먼저 복사 (EDDIE-74: 전엔 화면 거리가 늘 0)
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
      Math.min(5.999, age / .04 + 1e-6), x, y - 25, size, 1 - age / .22, { ground: y, scene: true, layer: 'hit', coatHit: e, dir: SKILL_ANG[e.source.id] });   // 소수 칸 = 11칸 그림이면 촘촘히 (6칸은 그대로, 게임 1 EDDIE-93 ⑧) · 연속·솟기 스킬 맞음도 16방향 (게임 1 EDDIE-77)
  }

  const motionRings = new Map();
  function motionRing(e, radius, alpha, start = 0, arc = Math.PI * 2, width = 3, elementColor) {
    if (alpha <= 0 || radius < 1) return;
    const color = elementColor || (e.source.id === 'usa-2' ? SKG : SKILL_COL[(e.source.hero ?? G.hero).country.key]?.[e.source.n - 1]?.[1] || SKW);
    if (arc >= Math.PI * 1.9 && motionRingArt(e, radius, alpha, color)) return;
    if (arc < Math.PI * 1.9 && motionArcArt(e, radius, alpha, start, arc, color)) return;
    const key = color + '/' + arc + '/' + width;
    let tex = motionRings.get(key);
    if (!tex) {
      const canvas = mkCv(128, 128), c = canvas.getContext('2d');
      c.filter = 'saturate(.72)'; c.strokeStyle = color; c.lineWidth = width;
      // 예비 도형 (그림이 없을 때만 — EDDIE-60): motionRing
      c.beginPath(); c.arc(64, 64, 60, -arc / 2, arc / 2); c.stroke();
      tex = R3D.canvasTex(canvas);
      motionRings.set(key, tex);
    }
    R3D.decal(tex, e.x, e.y, radius * 2 * 64 / 60, radius * 2 * 64 / 60, { alpha: .75 * Math.min(alpha, 1), angle: start, order: 96, effect: true });
  }
  const motionElement = e => e.source?.id ? skillElement(e.source.id) : null;
  function motionRingArt(e, radius, alpha, color) {
    if (NO_COMMON_FX.has(e.source?.id)) return true;   // 공통 움직임 고리 안 그림 (그린 것으로 쳐서 예비 도형도 없음, 게임 1)   // 디자인 움직임 파동 (EDDIE-65 7묶음) → 원소 고리 8종 (c83ff1e, EDDIE-77): 있으면 색을 입히지 않고 그대로
    const el = motionElement(e), name = 'extra/motion-ring-' + el;
    if (el && UI.img[name]?.naturalWidth) { const k = 453 / 401;   // 원소 고리는 5번째 칸 타원 폭이 401 (회색 453)
      R3D.decal(R3D.cellTex(name, null, 6, 5), e.x, e.y, 2 * radius * k * 512 / 453, 2 * radius * 512 / 227, { alpha: .8 * Math.min(alpha, 1), add: true, order: 96, effect: true }); return true; }
    return floorFit('motion-ring', 5, e.x, e.y, radius, radius, { alpha: .8 * Math.min(alpha, 1), color, order: 96 });
  }
  // 부분 호 (디자인 extra/motion-arc, c83ff1e · EDDIE-77): 6칸 384 · 흰색 → 원소 색 · 칸 가운데 = 고리 중심 · 호 가운데 = 오른쪽(0°)
  //   1~3칸 90° 호(생김·절정·사라짐) · 4~6칸 180° 호 — 절정 칸(2·5번째)을 써요. 호 바깥 x 166px · 반높이 83px(384칸)
  function motionArcArt(e, radius, alpha, start, arc, color) {
    const name = 'extra/motion-arc';
    if (!UI.img[name]?.naturalWidth) return false;
    R3D.decal(R3D.cellTex(name, null, 6, arc > Math.PI * .7 ? 4 : 1), e.x, e.y, 2 * radius * 384 / 332, 2 * radius * 384 / 166,
      { alpha: .85 * Math.min(alpha, 1), add: true, color: REACT_COL[motionElement(e)] || color, angle: start, order: 96, effect: true });
    return true;
  }

  function motionBeam(x0, y0, x1, y1, alpha, width = 10) {
    const angle = Math.atan2(y1 - y0, x1 - x0);
    const length = Math.hypot(x1 - x0, y1 - y0);
    skillSheet('skill/seq/common-line', null, 6, 1, (x0 + x1) / 2, (y0 + y1) / 2,
      length, alpha, { flat: true, height: width, angle, scene: true });
  }

  // 단계 그림 재생 (EDDIE-47 · 나라 페이지 stagedScene): fx1 = 시전부터 첫 피해까지(0.08초/칸, 끝 칸에서 멈춤) → fx2 = 0.11초/칸 6칸 + 끝 칸 잠깐 → 사라짐
  // fx1Min: 나라 페이지처럼 fx1은 6칸(0.48초)을 다 보여 준 뒤 fx2 — 첫 피해가 더 빨라도 그림만 늦게 따라가요(판정·피해 시각은 그대로, EDDIE-53)
  // size: 나라 페이지 효과 200 : 외계인 칸 54 = 3.7배 → 게임 외계인 키 45.8 × 3.7 ≈ 170. 지금 200(4.4배)이라 페이지보다 18% 커요 — 그대로 둠
  const STAGE_PLAY = { size: 200, fx1Step: .08, fx1Min: .48, fx2Step: .11, fx2Life: .8, fade: .15 };
  // ---- 게임 1 dd3e238d 스킬 연출 (17개국) ----
  // 단계 그림 앞에 먼저 한 번 (덴마크2 사용자 2026-12-12 "새 그림에서 2단계 터짐을 먼저 넣고 그다음 지금 그림", 디자인 8bb9fa90 intro 6칸 검정 가산): 목표 자리에 intro → 그다음 1·2단계 — 피해 시간은 그대로
  const STAGE_INTRO = { 'denmark-2': { step: .08 } };
  const introLen = e => STAGE_INTRO[e.id] && UI.img[stageArt(e.id, 'intro')]?.naturalWidth ? 6 * STAGE_INTRO[e.id].step : 0;
  // 돌진 시간 배율 (덴마크1 사용자 2026-12-12 "돌거인 모습을 더 보고 싶어"): 같은 거리를 1.6배 시간에 달려요. 피해·거리 그대로
  //   프랑스2·그리스2도 1.6배 (게임 1 d85de8d3·r137B, 게임 2 사용자 2026-12-16 "게임1이 진행한대로 바꿔" GDD 1-A): 앞발 들기·준비 칸이 보이게 — 거리·피해 그대로, 돌진 최대 1.2초(DASH_TRAVEL_MAX)는 게임 2 그대로
  //   ?dashslow=0 이면 프랑스2·그리스2는 예전 빠르기 (시험·비교용)
  const DASH_SLOW = new URLSearchParams(location.search).get('dashslow') === '0' ? { 'denmark-1': 1.6 } : { 'denmark-1': 1.6, 'france-2': 1.6, 'greece-2': 1.6 };
  const RIDE_HOLD = { 'denmark-1': .8 };   // 타는 그림 최소 시간(초, 시전부터) — 목표가 가까워 돌진이 짧아도 돌 거인이 0.8초는 보여요 (그림만)
  const STAGE_TIME = { 'denmark-2': 1.5, 'switzerland-2': 1.5, 'denmark-1': 1.6 };   // 단계 그림 보이는 시간 배율 (덴마크2 "시간 1.5배" · 스위스2 3차 리뷰 1.5배 · 덴마크1 1.6) — 1·2단계 칸 간격·2단계 길이만, 피해 시간은 그대로
  // 2단계를 안 그리는 스킬 (스위스1 사용자 2026-12-12 "용병 방진 빼기" — 덫 + 솟는 창 다섯 번만, 흰 섬광 없음·피해 그대로). STAGE_PART 방진 이름은 단계 그림 준비 확인(hasStageFx)에만 남겨요
  const STAGE_NO_FX2 = new Set(['switzerland-1']);
  // 판정 내내 남는 2단계 그림 (튀르키예1 대열, 사용자 2026-12-12 "스킬 판정 2초 내내"): 시전 뒤 until초까지 loop 칸을 번갈아, 그 뒤 tail부터 한 번 — 포대 그림(BATTERY)이 있으면 그쪽을 써요
  const STAGE_HOLD = { 'turkiye-1': { until: 2, loop: [0, 1], tail: 2 } };
  const holdTail = H => (6 - H.tail) * STAGE_PLAY.fx2Step;
  function holdFrame(e, age) { const H = STAGE_HOLD[e.id], end = stageLife(e) - holdTail(H); return age < end ? H.loop[Math.floor(age / STAGE_PLAY.fx2Step) % H.loop.length] : Math.min(5.999, H.tail + (age - end) / STAGE_PLAY.fx2Step); }
  const stageLife0 = e => FX2_SYNC[e.id] && e.show != null ? syncAt(e) + FX2_SYNC[e.id].hold + STAGE_PLAY.fade : STAGE_HOLD[e.id] && e.show != null ? Math.max(STAGE_PLAY.fx2Life, e.t0 + STAGE_HOLD[e.id].until + holdTail(STAGE_HOLD[e.id]) - e.show) : e.zone?.orbit && e.show != null ? Math.max(STAGE_PLAY.fx2Life, e.zone.castAt + (e.zone.life || SKB.ZONE_TIME) - e.show) : STAGE_PLAY.fx2Life * (STAGE_TIME[e.id] ?? 1);   // 움직이는 소용돌이는 구역이 끝날 때까지
  // 장수 쪽에서 나오는 단계 그림 (아일랜드1, 사용자 확정 2026-12-12 "효과 자리 장수 쪽"): fx1 = 장수 바로 앞(조준 방향 ahead × 그림 크기) · fx2 = 장수 앞에서 출발해 run초 동안 목표까지 — 판정은 그대로
  // 단계 그림 자리·크기 다듬기 (게임 1 e576eda3·bc589d61 EDDIE-56 그대로, 스팀만 — EDITION.stageLayout): fx1·fx2마다 scale(크기 배수)·ahead(장수에서 조준 쪽으로 몇 배 — 음수면 장수 뒤)·topMin(그림 윗선이 화면 위 몇 비율보다 아래 — HUD 안 가림)
  //   프랑스1 (게임 1 팀장·디자인 12-17): 1단계 머스킷 보병은 장수 뒤에 ×1.3, 2단계 흉갑 기병은 장수 옆에서 출발해 목표로 ×1.15 · 둘 다 HUD 아래 — 새 나라는 이 표에 한 줄
  //   ram = 배 돌진 동안(1단계 대신) 그림 (네덜란드1, 게임 1 사용자 12-17 '둘 다' · 게임 1 fd4f8287·d27d0d9f 그대로): trail = 배 포구 → 목표 포탄 궤적 시트 한 장을 화면에서 돌려요 · muzzle·impact = 칸 안 포구·착탄 자리(왼쪽 위 0~1) · muzzleUp·impactUp = 바닥에서 몇 위 · trailMax = 가장 큰 크기 · ground = 목표 바닥 소용돌이 시트 · groundSize = 크기 · groundHold = 멈출 칸 · groundSpin = 도는 빠르기
  const STAGE_LAYOUT = { 'france-1': { fx1: { scale: 1.3, ahead: -.3, topMin: .15 }, fx2: { scale: 1.15, ahead: 0, topMin: .15 } },
    'netherlands-1': { ram: { trail: 'hit', trailSteam: 'hit-steam', trailStep: .1, muzzle: [.24, .28], impact: [.7, .58], muzzleUp: 30, impactUp: 20, trailMax: 300, ground: 'ground', groundSize: 180, groundStep: .1, groundHold: 2, groundSpin: 1.6 } } };
  function drawRamStage(e) {   // 배 돌진 동안 1단계 대신 (게임 1 EDDIE-56 네덜란드1 · 스팀만): 목표 바닥 소용돌이 + 배 포구 → 목표 포탄 궤적 — 판정 그대로
    const R = EDITION.stageLayout ? STAGE_LAYOUT[e.id]?.ram : null; if (!R || !R3D.built) return;
    const age = cleanTime - e.t0, a = Math.min(1, age / .08), order = stageFront(e, 100 + e.y + 40);
    const gf = Math.min(R.groundHold, age / R.groundStep);   // 작은 폭발 고리 → 소용돌이(가장 진한 칸)에서 멈추고 바닥에서 천천히 돌아요
    skillSheet(stageArt(e.id, R.ground), null, 6, gf, e.x, e.y + 6, R.groundSize, a, { flat: true, ground: e.y + 6, height: R.groundSize * SCENE_SKILL.groundDepth, add: false, scene: true, keep: true, angle: -age * R.groundSpin });
    const tf = age / R.trailStep; if (tf >= 6) return;   // 포탄 궤적은 한 번 (6칸)
    const p0 = { ...R3D.proj(e.hx, e.hy) }, p1 = { ...R3D.proj(e.x, e.y) }, k = 1 / p1.s;   // 시트 한 장(배 → 착탄)을 화면에서 돌려 '배 포구 → 목표'에 맞춰요
    const Dx = (p1.x - p0.x) * k, Dy = (p1.y - p0.y) * k - R.impactUp + R.muzzleUp, left = Dx < 0;
    const M = R.muzzle, I = R.impact, Mu = left ? 1 - M[0] : M[0], Iu = left ? 1 - I[0] : I[0], Ax = Iu - Mu, Ay = I[1] - M[1];
    const ps = clamp(Math.hypot(Dx, Dy) / Math.hypot(Ax, Ay), 160, R.trailMax), rot = Math.atan2(Dy, Dx) - Math.atan2(Ay, Ax);
    const cu = (.5 - Iu) * ps, cv = (.5 - I[1]) * ps, ox = cu * Math.cos(rot) - cv * Math.sin(rot), oy = cu * Math.sin(rot) + cv * Math.cos(rot);   // 칸 가운데 = 착탄 + (돌린) 차이
    skillSheet(stageArt(e.id, R.trailSteam || R.trail), stageArt(e.id, R.trail), 6, tf, e.x, e.y - R.impactUp + oy, ps, a, { ground: e.y, scene: true, keep: true, flip: left, angle: rot, ox, renderOrder: order });
  }
  function belowHud(L, name, size, xy) {   // 단계 그림 '보이는 윗선'을 화면 위 L.topMin(비율)보다 아래로 — 위 HUD를 가리지 않게, 그림만 내려요·판정 그대로 (게임 1과 같음)
    const m = L?.topMin && R3D.built ? artMid(name) : null; if (!m) return xy;
    const top = Math.max(...m.cells.map(c => c ? 2 * c.y - c.b : 0));   // 칸마다 보이는 윗선 중 가장 높은 것 — 칸이 바뀌어도 그림이 들썩이지 않게
    let [x, y] = xy;
    for (let i = 0; i < 2; i++) {   // 가까이 올수록 그림이 커져서 두 번 맞춰요
      const p = { ...R3D.proj(x, y) }, over = FIELD.H * L.topMin - (p.y - top * size * p.s), g = (R3D.proj(x, y + 10).y - p.y) / 10;
      if (over <= 0 || g <= .05) break;
      y = Math.min(y + over / g, FIELD.H - 6);
    }
    return [x, y];
  }
  const FROM_HERO = { 'france-1': { ahead: .3, run: .55 }, 'ireland-1': { ahead: .3, run: .55 } };   // 프랑스1 기병도 장수 앞에서 나와 목표로 달려요 (게임 1 373ee927, 4차)
  const BATTERY_HIT = { 'france-1': { at: .25, size: .8 } };   // 탑승 휩쓸기 맞음 그림 자리·크기 (휩쓸기 반지름 r 기준) — 판정과 상관없음 (게임 1)
  // 1단계가 장수 손에서 조준 자리까지 날아가요 (이스라엘1 사용자 확정 2026-12-13 — 1단계 그림 = israel-1-hit 파란 불꽃 속 돌, STAGE_PART): 떨어진 자리에서 2단계
  //   dur = 나는 시간(초, 맞는 때 lead에 맞춰 min~max 안) · size = 크기 배수 · arc = 포물선 높이(크기 비율) · from = 손 자리(조준 쪽 크기 비율) · hand = 손 높이 · cells = 날 때 돌리는 칸 · step = 칸 바뀜(초)
  const STAGE_FLY = { 'israel-1': { min: .4, max: .5, size: 1.2, arc: .15, from: .1, hand: 0, cells: [0, 1], step: .08 } };
  const flyDur = e => { const F = STAGE_FLY[e.id]; return clamp(e.lead ?? F.max, F.min, F.max); };
  // 폴란드2 큰 창 하나 (사용자 확정 2026-12-13 "B안으로 반영"): 하늘로 던진 창 → 판정 자리 한가운데에 큰 창이 내리꽂힘 → 땅 갈라짐·금빛 고리 — 디자인 r128 (A안 창 비는 안 씀)
  //   up = 하늘로 던지는 시간 · rise = 떨어지는 높이 · fall = 다 꽂히는 시간 · drop = A 창 하나 떨어지는 시간 · stay = 꽂힌 창 남는 시간 · 판정 값·반지름은 그대로, 판정 시작만 큰 창이 꽂힌 뒤로
  const POLAND2_DROP = { mode: 'B', up: .4, rise: 420, fall: .25, drop: .12, stay: .45, riseSize: 300, spear: 170, big: 1.6, hitSize: 170, ringSize: 300, step: .06 };
  const p2Wait = P => P.up + (P.mode === 'B' ? P.fall : 0);
  const p2Life = P => P.up + P.fall + P.stay + .5;
  function p2Spots(cx, cy, R) {   // A: 가운데 + 둘레 6곳 (차례는 섞어서)
    const pts = [[cx, cy], ...[0, 1, 2, 3, 4, 5].map(i => [cx + Math.cos(i * Math.PI / 3 + .4) * R * .62, cy + Math.sin(i * Math.PI / 3 + .4) * R * .62 * .7])];
    return [3, 0, 5, 1, 6, 2, 4].map(i => pts[i]);
  }
  function drawPoland2Drop(P, t, hx, hy, pts) {
    const k = heroScale() / ACTOR_SCALE, A = P.mode === 'A', o = { scene: true, keep: true };
    const RISE = stageArt('poland-2', 'fx1'), SPEAR = 'skill/seq/poland-2-spear', RING = stageArt('poland-2', 'fx2'), HIT = 'skill/seq/poland-2-hit';
    if (t < P.up + .1) { const u = Math.min(1, t / P.up), f = A ? u * 5.999 : u * 3.999;   // 1) 장수 머리 위로 솟는 창 (A는 끝에 5갈래, B는 한 자루로)
      skillSheet(RISE, null, 6, f, hx, hy - 20 * k, P.riseSize * k, t < P.up ? 1 : 1 - (t - P.up) / .1, { ...o, ground: hy, base: true, add: false, top: true }); }
    const tf = t - P.up; if (tf < 0) return;
    pts.forEach(([x, y], i) => {
      const t0 = A ? i * (P.fall - P.drop) / Math.max(1, pts.length - 1) : 0, dur = A ? P.drop : P.fall, a = tf - t0, sz = P.spear * k * (A ? 1 : P.big);
      if (a < 0) return;
      const sf = (t / P.step) % 6;
      if (a < dur) { const u = a / dur; skillSheet(SPEAR, null, 6, sf, x, y - (1 - u) * P.rise * k, sz, Math.min(1, u * 3), { ...o, ground: y, base: true, add: false, top: true }); return; }   // 2) 하늘에서 내리꽂힘 (창끝이 땅에 닿을 때까지)
      const b = a - dur, sa = clamp(1 - (b - P.stay) / .25, 0, 1);
      if (!A && b / P.step < 6) skillSheet(RING, null, 6, b / P.step, x, y, P.ringSize * k, 1, { ...o, ground: y, center: true, add: false, top: true });   // B: 땅 갈라짐·금빛 고리 (깊이 검사 없이 — 아래 절반이 바닥에 잘리지 않게)
      if (sa > 0) skillSheet(SPEAR, null, 6, sf, x, y + sz * .12, sz, sa, { ...o, ground: y, base: true, add: false });   // 3) 꽂힌 창 (창끝이 조금 묻혀요)
      if (b / P.step < 6) skillSheet(HIT, null, 6, b / P.step, x, y, P.hitSize * k * (A ? 1 : 1.6), 1, { ...o, ground: y, base: true, add: false });   // 섬광
    });
  }
  const DASH_FOLLOW = new Set(['sweden-1', 'austria-1', 'ireland-2']);
  const dashFollow = id => DASH_FOLLOW.has(id) && !EDITION.skillCleanEnd;   // 스팀판 GDD 0-33 ①: 장수를 따라가다 돌진 끝 자리에 남는 1단계 그림 없이 목표 자리에 (게임 1 설계 B)   // 돌진 스킬: 1단계 그림이 돌진하는 장수 바로 앞을 따라가요 (사용자 확정 2026-12-12 "효과 자리 장수 쪽(돌진 경로)") — 2단계·판정은 그대로
  // 2단계 그림을 조준 쪽으로 볼록하게 돌리기 (오스트리아2 r27 ")" 성벽 무너짐, 사용자 확정 2026-12-12 "튀르키예1 포대처럼") — 그림은 볼록한 쪽이 오른쪽, 왼쪽 조준은 좌우 뒤집기
  const STAGE_ROT2 = new Set(['austria-2', 'greece-1']);
  // ---- 게임 1 373ee927 단계 그림 연출 (4차 2026-12-16) — 판정·피해·시간은 게임 2 그대로 ----
  // 이탈리아1 fx2 (게임 1 디자인 3df3e9ce "빨간 방패벽이 무너짐"): 네 방패벽이 가운데로 쓰러져 X자로 덮어요 → 마지막 칸(쓰러진 X)의 가운데를 조준 자리에 두고 모든 칸을 같은 자리에 (칸마다 맞추면 서 있는 칸은 키가 커서 위아래로 흔들려요)
  const FX2_ANCHOR = { 'italy-1': 5 };
  // 2단계를 탑승 휩쓸기 마지막 맞음에 맞춰요 (게임 1 프랑스1, 사용자 2026-12-13 "스킬 모션그래픽이 사라졌는데도 … 한 번 더 공중으로 떠?"): 칸 간격을 늘려 cell 칸이 마지막 휩쓸기 때 오고, hold초 더 보인 뒤 사라져요
  //   end = 시전부터 마지막 휩쓸기까지(초) — 게임 2 프랑스1 휩쓸기 시각(startSkillBattery fireAt: 첫 타 = 6발 시간의 반, 둘째 = 그 뒤 INTERVAL×2)에 맞춘 값. 판정·피해·시간은 그대로
  const FX2_SYNC = { 'france-1': { end: CANNON.PREP + CANNON.INTERVAL * CANNON.COUNT / 2 + CANNON.INTERVAL * 2, cell: 5, hold: .15 } };
  const syncAt = e => Math.max(.3, e.t0 + FX2_SYNC[e.id].end - e.show);   // 2단계 시작부터 마지막 맞음까지
  const fx2Step = e => FX2_SYNC[e.id] && e.show != null ? syncAt(e) / FX2_SYNC[e.id].cell : STAGE_PLAY.fx2Step * (STAGE_TIME[e.id] ?? 1);
  // 타격 3초 (게임 1 EDDIE-69: 사용자 "스킬 때리는 걸 3초는 보여줘야" · "시전 시간 합치는 거 말고 타격만" → A판 "지금 스킬 다 반영해줘" → "그 스킬들은 규칙에서 빼"
  //   · 게임 2 사용자 2026-12-16 "게임1이 진행한대로 바꿔" GDD 1-A): 처음 맞힌 때부터 dur초 동안
  //   ① 피해: 한 번 들어갈 피해(상한·카드·AI 단계까지 다 계산한 값)를 ticks번으로 나눠 every초마다 (총합 그대로 — damage()의 HIT3 부분)
  //   ② 그림: 2단계를 3초 동안 칸 반복 (따로 순서를 맞춘 스킬 STAGE_HOLD·움직이는 구역은 원래 칸 그대로)
  //   시전 시간·시전 무적(castInvulnerable·CAST_TAIL)은 안 늘려요. '무조건 맞기' 끝 피해(sureHit)는 한 번에 (아래 damage()의 o.sure)
  //   HIT3_SKIP: 원래 여러 번 때리던 스킬 18개(구역·포대·연사 등, 맞음이 1초 넘게 이어지던 것)는 빼요 — 게임 1 7e11b7b8 목록 그대로 (게임 2 실측은 작업기록 v88)
  //   ?hit3=0 이면 예전처럼 한 번에 · ?hit3=all 이면 18개도 넣어서 60개 모두 (시험·비교용)
  const HIT3_Q = new URLSearchParams(location.search).get('hit3');
  const HIT3_SKIP = HIT3_Q === 'all' ? new Set() : new Set(['switzerland-1', 'switzerland-2', 'usa-1', 'usa-2', 'netherlands-1', 'australia-2', 'finland-2', 'italy-2', 'korea-2', 'spain-1', 'czechia-1', 'newzealand-1', 'portugal-1', 'portugal-2', 'poland-2', 'turkiye-1', 'chile-2', 'colombia-2']);
  const HIT3 = { ids: { has: id => HIT3_Q !== '0' && typeof id === 'string' && /^[a-z]+-[12]$/.test(id) && !HIT3_SKIP.has(id) }, dur: 3, ticks: 6, every: .5, split: true };
  G.dbgHit3 = id => HIT3.ids.has(id);   // 시험용
  const hit3Loop = e => HIT3.ids.has(e.id) && !STAGE_HOLD[e.id] && !e.zone?.orbit;   // 2단계를 3초 동안 칸 반복해도 되는 스킬
  const hit3Left = src => src?.firstHitAt != null ? src.firstHitAt + HIT3.dur - cleanTime : HIT3.dur;   // 처음 맞힌 때부터 남은 시간
  const stageLife = e => hit3Loop(e) && e.show != null ? Math.max(stageLife0(e), (e.hit ?? e.show) + HIT3.dur - e.show) : stageLife0(e);
  // 2단계 찌름 섬광 (게임 1 프랑스1 r130b · 그리스1 r142): 2단계가 찌름 끝 칸에 들어설 때 그 창끝 앞에 hit 섬광 — 판정은 그대로(그림만)
  //   cells = 찌름 끝 칸(0부터) · tipX·tipY = 창끝 자리(칸 왼쪽·위에서 비율, 그리스1은 병사 5명) · size = 섬광 크기(2단계 크기 배수) · step = 섬광 칸 시간
  const THRUST_FLASH = { 'france-1': { cells: [1, 3, 5], tipX: [.92, .92, .94], tipY: .38, size: .6, step: .04, art: 'skill/seq/france-1-hit' },
    'greece-1': { cells: [1, 3, 5], tipX: [.93, .93, .93], tipY: [.15, .33, .5, .68, .86], size: .45, step: .04, art: 'skill/seq/greece-1-hit' } };
  const thrustFlashes = [];   // 그리는 쪽에서만 쓰는 목록 (게임 상태 아님)
  const thrustFlash = (id, x, y, ground, size, lift) => thrustFlashes.push({ id, x, y, ground, size, lift, t0: cleanTime });
  function drawThrustFlashes() {
    for (let i = thrustFlashes.length - 1; i >= 0; i--) {
      const e = thrustFlashes[i], F = THRUST_FLASH[e.id], t = cleanTime - e.t0;
      if (t < 0 || t >= F.step * 6) { thrustFlashes.splice(i, 1); continue; }
      skillSheet(F.art, null, 6, Math.min(5.999, t / F.step), e.x, e.y, e.size, 1, { ground: e.ground, center: true, scene: true, add: true, keep: true, top: true, lift: e.lift });
    }
  }
  // 그리스1 방진 (게임 1 r137·r142 세로 한 줄): 1·2단계 모두 조준 방향으로 돌려요(왼쪽은 좌우 뒤집기). 그림 가운데가 아니라 '병사 줄'(칸 가로 col 자리)을 기준 자리에 둬요 — 칸마다 창이 길어져도 줄은 안 움직여요
  //   게임 2: 게임 1은 병사 줄을 장수 바로 앞(78px)에 세우지만, 게임 2는 그림도 판정 자리에 둬요(사용자 2026-12-14 단계 그림은 목표 자리 · 12-16 찍은 자리 정확히) → 병사 줄 = 판정 가운데에서 뒤로 back × 그림 크기 (병사 줄~창끝이 판정 직사각형 안에)
  //   그림 칸의 가운데가 화면에서 그 자리에 보이게 판의 발을 카메라 쪽 바닥으로 옮겨요(centerAt과 같은 규칙 — 게임 1은 칸 아래 끝을 바닥에 둬서 병사 줄이 조준 줄 위쪽으로만 섰어요). 높이는 판정 자리 층
  const HERO_FRONT = { 'greece-1': { back: .25, col: { fx1: [.5, .51, .51, .51, .51, .41], fx2: .43 } } };
  function heroFront(e, size, part, frame) {
    const HF = HERO_FRONT[e.id], a0 = e.ang ?? 0, c = [HF.col[part]].flat(), col = c[Math.min(c.length - 1, Math.floor(frame))] ?? .5;
    const lift = groundAt(e.x, e.y), p0 = R3D.built ? { ...R3D.proj(e.x, e.y, lift) } : null, gs = p0 ? (R3D.proj(e.x, e.y + 10, lift).y - p0.y) / 10 : 0, ky = gs > .05 ? p0.s / gs : 1;   // 화면 세로 1 = 바닥 세로 ky
    const off = (.5 - col - HF.back) * size, up = size / 2;   // 판정 가운데 → 그림 가운데 (조준 방향)
    const cx = e.x + Math.cos(a0) * off, cy = e.y + Math.sin(a0) * off * ky, g = cy + up * ky;
    return { x: cx, g, y: g - up, lift };
  }
  // 이탈리아2 전진 찌르기 (게임 1 사용자 확정 2026-12-13 "이탈리아 적용"): 연사로 전진하는 동안 몸 그림(body 6칸 걷기-찌르기 고리, 16방향)을 돌려요 — 찌름 칸이 연사 한 발과 같은 때에 오게
  //   cells = 찌름 칸 [첫 발, 다음 발] · size = 장수 키 배수 · fx1 = 찌를 때마다 검끝 앞 1단계 크기 배수 · fx1Time = 그 1단계 보이는 시간 배수 · tip = 검끝 앞 거리(1단계 크기 비율) · fx2 = 2단계 터짐 크기 배수
  const ITALY2_MARCH = { 'italy-2': { art: 'skill/seq/italy-2-body', cells: [0, 3], size: 1.25, fx1: 1.7, fx1Time: 1.5, tip: .35, fx2: 1.7 } };
  function italyThrustFx(id, x0, y0, a) {   // 찌를 때마다(연사 한 발 = 찌름 칸) 검끝 앞에서 1단계 (판정은 그대로 연사 탄)
    const M = ITALY2_MARCH[id], name = stageArt(id, 'fx1'), step = STAGE_PLAY.fx1Step * (STAGE_TIME[id] ?? 1) * M.fx1Time, lift = groundAt(x0, y0); let t = 0;
    ent({ x: x0, y: y0, update(dt) { t += dt; return t < step * 6; }, draw() {
      const size = STAGE_PLAY.size * skillFxRatio(id) * heroScale() / ACTOR_SCALE * M.fx1, x = x0 + Math.cos(a) * size * M.tip, y = y0 + Math.sin(a) * size * M.tip;
      skillSheet(name, null, 6, Math.min(5.999, t / step), x, y, size, clamp((step * 6 - t) / .08, 0, 1), { dir: a, flip: Math.cos(a) < 0, ground: y, center: true, scene: true, add: !!STAGED[id]?.[0], keep: true, lift, renderOrder: 100 + y + 41 }); } });   // flip: 옆(가로) 조준은 방향 그림이 따로 없어(d4 = 기본 그림) 왼쪽이면 기본 그림을 좌우로 뒤집어요 — 게임 1 식 그대로면 왼쪽을 찔러도 오른쪽을 보고 나왔어요
  }
  // 캐나다2 '로키 눈보라' (게임 1 사용자 확정 2026-12-13, 디자인 r134): 구역이 모으는 1초 동안 fx1 눈보라 회오리가 돌며 조여지고(반복 재생), 구역이 터지는 순간 fx2 얼음 결정 · 모으기·터짐·판정 그대로
  //   fit = 회오리 폭 ÷ 구역 지름 · shrink = 끝날 때 크기 배수 · step = 회오리 칸 시간(반복) · burst = 터짐 크기(구역 지름 배수) · lift = 터짐 그림 가운데를 올리는 비율 · burstStep = 터짐 칸 시간
  //   게임 2: 크기는 그 구역의 실제 반지름(z.r — 층에 맞춰 줄어든 값 포함)을 따라가요
  const GATHER_ART = { 'canada-2': { fit: 1.15, shrink: .55, step: .07, burst: 1.1, lift: .2, burstStep: .07 } };
  function drawGatherSwirl(z) {
    const P = GATHER_ART[z.source.id], u = clamp(z.t / z.life, 0, 1), size = z.r * 2 * P.fit * (1 - (1 - P.shrink) * u * u);
    skillSheet(stageArt(z.source.id, 'fx1'), null, 6, Math.floor(z.t / P.step) % 6, z.x, z.y, size, Math.min(1, z.t / .1), { ground: z.y, center: true, scene: true, add: false, keep: true, top: true, renderOrder: 90 });   // 바닥 회오리: 가운데가 땅 높이라 깊이 검사 없이
  }
  function gatherBurst(z) {
    const P = GATHER_ART[z.source.id], id = z.source.id, x = z.x, y = z.y, size = z.r * 2 * P.burst, lift = groundAt(x, y); let t = 0;
    const life = HIT3.ids.has(id) ? Math.max(P.burstStep * 6, hit3Left(z.source)) : P.burstStep * 6;   // 타격 3초 (게임 1): 터짐을 처음 맞힌 때부터 3초까지 반복
    ent({ x, y, update(dt) { t += dt; return t < life; }, draw() { skillSheet(stageArt(id, 'fx2'), null, 6, (t / P.burstStep) % 6, x, y - size * P.lift, size, 1, { ground: y, center: true, scene: true, add: false, keep: true, top: true, lift, renderOrder: 100 + y + 41 }); } });   // 결정 밑 고리가 땅에 오게 (가운데를 lift만큼 위로)
  }
  // 프랑스2 '백마 돌진' (게임 1 사용자 확정 2026-12-13, 디자인 r136): 돌진하는 동안 장수 자리에 hero(0 앞발 → 1 검 앞 → 2~5 질주 반복) + fx1(속도 꼬리·위아래 흉갑기병, 가운데 비움) · 끝에서 fx2 금빛 충격파 · 돌진·판정·피해 그대로
  //   rear·sword = 0칸·1칸을 보이는 돌진 시간 비율 · run = 질주 칸 시간 · size = 장수 키 배수 · trail = fx1 크기(단계 크기 배수) · impact = fx2 크기 · impactStep = fx2 칸 시간 · ahead = fx2를 장수 앞으로(크기 비율)
  // 그리스2 '번개 창' (게임 1 r137): 0·1 준비 → 2~4 질주 반복 → 끝 throw 비율 동안 5 던지기 준비 · fx1 번개 꼬리 · fx2(번개 창 꽂힘)는 돌진 끝이 아니라 던진 창이 처음 맞힌 자리에
  //   (두 스킬 모두 같은 거리를 1.6배 천천히 달려요(DASH_SLOW, 게임 1과 같게 2026-12-16 v88) — 칸은 돌진 시간 비율로 나뉘어요)
  const DASH_HERO = { 'france-2': { rear: .3, sword: .2, run: .06, size: 1.3, trail: 1.6, impact: 1.4, impactStep: .06, ahead: .25 },
    'greece-2': { rear: .18, sword: .14, run: .06, runCells: [2, 3, 4], throwCell: 5, throw: .2, size: 1.3, trail: 1.4, impact: 1.2, impactStep: .07, ahead: 0, onSpear: true } };
  function dashHeroCell(id, d) {
    const P = DASH_HERO[id], u = d.t / d.dur, run = d.t - (P.rear + P.sword) * d.dur, rc = P.runCells || [2, 3, 4, 5];
    return P.throwCell != null && u >= 1 - P.throw ? P.throwCell : u < P.rear ? 0 : u < P.rear + P.sword ? 1 : rc[Math.max(0, Math.floor(run / P.run)) % rc.length];
  }
  function drawDashTrail(id, h, d) {   // 속도 꼬리·동행 기병 (장수가 가운데) — 장수 그림(hero 칸)은 heroBodyPose에서
    const P = DASH_HERO[id], u = clamp(d.t / d.dur, 0, 1), left = Math.cos(d.a0) < 0, stage = STAGE_PLAY.size * skillFxRatio(id, d.source) * heroScale(h) / ACTOR_SCALE;
    skillSheet(stageArt(id, 'fx1'), null, 6, Math.min(5.999, u * 6), h.x, h.y, stage * P.trail, 1, { ground: h.y, center: true, scene: true, add: false, keep: true, flip: left, lift: h.platLift || 0, renderOrder: 100 + h.y + 1 });
  }
  function dashImpact(id, x0, y0, a) {
    const P = DASH_HERO[id], s = STAGE_PLAY.size * skillFxRatio(id) * heroScale() / ACTOR_SCALE * P.impact, x = x0 + Math.cos(a) * s * P.ahead, y = y0 + Math.sin(a) * s * P.ahead, lift = groundAt(x0, y0); let t = 0;
    ent({ x, y, update(dt) { t += dt; return t < P.impactStep * 6; }, draw() { skillSheet(stageArt(id, 'fx2'), null, 6, Math.min(5.999, t / P.impactStep), x, y, s, 1, { ground: y, center: true, scene: true, add: false, keep: true, flip: Math.cos(a) < 0, top: true, lift, renderOrder: 100 + y + 41 }); } });
  }
  // 다른 스킬 그림이 겹쳐도 앞에 남는 단계 그림 (튀르키예1 대열·포대, 사용자 3차 리뷰 2026-12-12 "1번 스킬이 2번 스킬 나올 때도 유지가 되야 멋지지")
  const STAGE_FRONT = new Set(['turkiye-1']);
  // 튀르키예1 ")" 포대 (사용자 2026-12-12 빨간 펜, 디자인 71292c06): 장수 머리 위에서 시작해 조준 쪽으로 볼록하게 휘어 장수 옆 아래에서 끝나는 반달 — 장수에 바짝 붙어 감싸요
  //   battery(6칸, 쌓여서 6칸째 완성) → battery-fire(6칸, 병사 6명 일제 사격 두 번) 반복, life초까지 시전 자리. 반달 가운데(칸 cx·cy)를 장수 몸 가운데(바닥 위 mid)에, 반달 반지름(칸의 arc) = R
  //   사격마다 반달 앞 세 자리(총 높이)에서 조준 쪽 far까지 총알(fx/bullet-fin 0 섬광·1·2 탄·3 튀김) — 판정은 포대 앞 부채꼴(TURKIYE1.FAN_R)·칼날, 그림만
  const BATTERY = { 'turkiye-1': { life: 2.3, R: 78, arc: 230 / 512, cx: .29, cy: .5, mid: 40, build: .06, step: .08, volleys: [1, 4], guns: [-.4, 0, .4], fly: .16, bullet: 48, far: 260 } };
  const batteryReady = id => BATTERY[id] && UI.img[stageArt(id, 'battery')]?.naturalWidth && UI.img[stageArt(id, 'battery-fire')]?.naturalWidth;
  function drawBattery(e) {
    // 튀르키예 포대와 탄 그림은 원격 포대에서 시작 (사용자 2026-12-14 모두 제안대로)
    const B = BATTERY[e.id], age = cleanTime - e.t0 - (e.source.sceneFlight ?? 0), a0 = e.ang ?? 0, sc = heroScale() / ACTOR_SCALE;
    if (age < 0) return;
    const left = Math.cos(a0) < 0, q = left ? Math.PI - a0 : a0;   // 그림 안 돌림 각(오른쪽 기준), 왼쪽 조준은 뒤집고 위아래 그대로
    const S = B.R / B.arc * sc, mid = B.mid * sc, alpha = clamp((B.life - age) / .25, 0, 1), t1 = 6 * B.build;
    const dx = (.5 - B.cx) * S, dy = (B.cy - .5) * S;   // 반달 가운데 → 칸 가운데 (판 안, 오른쪽·위가 +)
    const ox = (dx * Math.cos(q) + dy * Math.sin(q)) * (left ? -1 : 1), up = mid - dx * Math.sin(q) + dy * Math.cos(q);
    const part = age < t1 ? 'battery' : 'battery-fire', f = age < t1 ? Math.floor(age / B.build) : Math.floor((age - t1) / B.step) % 6;
    skillSheet(stageArt(e.id, part), null, 6, f, e.x, e.y - up, S, alpha, { ground: e.y, scene: true, add: false, flip: left, angle: left ? -q : q, ox, top: true, renderOrder: stageFront(e, 100 + e.y - 1) });
    const name = 'fx/bullet-fin', loop = 6 * B.step, ca = Math.cos(a0), sa = Math.sin(a0);
    for (let lt = t1; lt < Math.min(age, B.life - .3); lt += loop) for (const vf of B.volleys) {
      const t = lt + vf * B.step, u = (age - t) / B.fly; if (u < 0 || u > 1.15) continue;
      B.guns.forEach((g, gi) => {
        const ga = a0 + g, sx = e.x + Math.cos(ga) * B.R * sc, sy = e.y + Math.sin(ga) * B.R * sc * .6;
        const j = ((Math.round(t / B.step) * 7 + gi * 3) % 5 - 2) * 10, ex = e.x + ca * B.far - sa * (j + g * 90), ey = e.y + sa * B.far + ca * (j + g * 90), ang = Math.atan2(ey - sy, ex - sx);
        const gl = mid + groundAt(e.x, e.y);   // 총 높이 + 그 자리 층 높이 (게임 2 높은 층)
        if (u < .12) skillSheet(name, null, 4, 0, sx, sy, B.bullet * 1.2 * sc, alpha, { ground: sy, lift: gl, scene: true, add: true, angle: ang, renderOrder: stageFront(e, 100 + sy + 45) });
        const k = Math.min(u, 1);
        skillSheet(name, null, 4, u >= 1 ? 3 : 1 + (Math.floor(age / .04) % 2), sx + (ex - sx) * k, sy + (ey - sy) * k, B.bullet * sc, alpha, { ground: sy + (ey - sy) * k, lift: gl, scene: true, add: true, angle: ang, renderOrder: stageFront(e, 100 + sy + 45) });
      });
    }
  }
  const stageFront = (e, o) => STAGE_FRONT.has(e.id) && G.stageFx.some(q => q.source !== e.source) ? CLEAN.hitOrder + .5 : o;   // 2번 탈것·몸·맞음 그림보다도 앞, 하얀 번쩍임 아래
  // 스위스1 솟는 창 다섯 번 (사용자 3차 리뷰 2026-12-12 "빵빵빵빵빵 이렇게 다섯번 … 처음엔 3개 그다음 4, 5, 6, 7 … 마지막엔 3개묶음 삼지창이 7개", 0.25초 간격 · 지금 피해를 5번에 똑같이)
  //   덫이 발동하면 구역 가운데에서 바깥으로 커지는 고리 5개(3·4·5·6·7자루)가 0.25초마다 솟아요. 창마다 그 자리 둘레(창 간격의 절반, 최소 28)를 한 번씩 · 한 고리에서 한 명 한 번
  //   그림: 디자인 r116 'spike1'(창 한 자루)·'spike3'(세 자루 묶음, 마지막 고리) 6칸 — 아래 끝 = 칸 아래 80% 높이 가운데 · 그림이 없으면 예전 한 방 그대로
  const SWISS_SPIKES = { ART: true, counts: [3, 4, 5, 6, 7], gap: .25, step: .07, size: 140, sizeLast: 180, minHit: 28, inner: .2, outer: .85,
    name: last => 'skill/seq/switzerland-1-' + (last ? 'spike3' : 'spike1') };
  const swissSpikesReady = () => SWISS_SPIKES.ART && UI.img[SWISS_SPIKES.name(false)]?.naturalWidth && UI.img[SWISS_SPIKES.name(true)]?.naturalWidth;
  function swissSpikes(z) {
    const S = SWISS_SPIKES, R = z.r * S.outer, per = z.base * z.mod.mul / S.counts.length, N = S.counts.length;
    S.counts.forEach((n, k) => after(k * S.gap + .001, () => {
      const last = k === N - 1, rr = R * (S.inner + (1 - S.inner) * k / (N - 1)), off = k * .45 - Math.PI / 2;
      const hitR = Math.max(S.minHit * z.r / RANGE.zone, Math.PI * rr / n), hit = new Set();
      for (let i = 0; i < n; i++) {
        const q = off + i * Math.PI * 2 / n, x = z.x + Math.cos(q) * rr, y = z.y + Math.sin(q) * rr * RANGE.zoneEdgeRatio;
        (G.spikes ||= []).push({ x, y, t0: cleanTime, last, scale: z.r / RANGE.zone, from: activeSkill });
        hitCircle(x, y, hitR, per, { skip: hit, heavy: last, main: false, motionQuiet: true, noBlast: true });
      }
      AUDIO.play(last ? 'impSmash' : 'impSlash');
    }));
  }
  function drawSwissSpikes() {
    if (!G.spikes?.length) return;
    const S = SWISS_SPIKES; G.spikes = G.spikes.filter(e => cleanTime - e.t0 < 6 * S.step);
    for (const e of G.spikes) {
      const name = S.name(e.last), size = (e.last ? S.sizeLast : S.size) * e.scale * heroScale() / ACTOR_SCALE;
      skillSheet(name, null, 6, Math.min(5, Math.floor((cleanTime - e.t0) / S.step)), e.x, e.y, size, 1,
        { ground: e.y, base: true, scene: true, add: false, lift: -size * .2 + groundAt(e.x, e.y), renderOrder: 100 + e.y + 40 });   // 그림이 없으면 skillSheet가 안 그려요
    }
  }
  // 던져서 날아가는 단계 스킬 (호주2 '부메랑 회오리', 사용자 2026-12-12 확정 · 디자인 ef3abddf): 장수 손 → 조준 자리로 body(도는 부메랑)가 fly초 날아가 도착하면 fx1 → fx2(소용돌이) →
  //   소용돌이가 끝나면 부메랑이 back초 동안 장수 손으로 돌아와요(피해 없음). 판정·피해·끌어당김 시간은 그대로(그림 순서만)
  const FLY_IN = { 'australia-2': { fly: .3, back: .3, size: 96, lift: 34, step: .05 } };
  // 움직이는 소용돌이 (호주2, 사용자 2026-12-12 "소환진 범위만큼 시계방향으로 회오리가 움직이고 이동하며 공격되게"): 구역(판정·끌어당김 자리)이 소환진 반지름의 r배 원을 따라 지속 시간 동안 1바퀴
  const ZONE_ORBIT = { 'australia-2': { r: 1 } };
  function flyBody(e, FI, x0, y0, x1, y1, u, alpha) {
    const name = 'skill/seq/' + e.id + '-body', k = easeO(clamp(u, 0, 1)), x = x0 + (x1 - x0) * k, y = y0 + (y1 - y0) * k;
    skillSheet(name, null, 6, Math.floor(cleanTime / FI.step) % 6, x, y, FI.size * heroScale() / ACTOR_SCALE, alpha,
      { ground: y, base: false, scene: true, add: false, lift: FI.lift + groundAt(x, y), keep: true, renderOrder: 100 + y + 41 });
  }
  // 멕시코1 fx1 (EDDIE-53, 나라 페이지 mexico-1): 뛰어오르는 동안 출발~목표 55% 자리 공중(30)에 금빛 길 6칸, 착지 뒤 0.25초 사라짐
  function drawMexicoLeapFx() {
    const name = 'skill/seq/mexico-1-fx1', d = (G.fighters || []).map(f => f.dash).find(d => d && d.k === 'leap' && d.source?.id === 'mexico-1');   // 게임 2: 싸우는 장수 누구든
    if (!UI.img[name]?.naturalWidth || rideSeq('mexico-1')) return;   // 스팀판 GDD 0-33 ②: 한 몸 시트가 있으면 따로 뜨는 길 그림 없이
    if (d && d.k === 'leap' && d.source?.id === 'mexico-1') G.mexLeap = { x: d.sx + (d.ex - d.sx) * .55, y: d.sy + (d.ey - d.sy) * .55, p: d.t / d.dur, end: null, a: Math.atan2(d.ey - d.sy, d.ex - d.sx) };
    const e = G.mexLeap; if (!e) return;
    if (!(d && d.k === 'leap')) e.end ??= cleanTime;
    const fade = e.end == null ? 1 : 1 - (cleanTime - e.end) / .25;
    if (fade <= 0) { G.mexLeap = null; return; }
    skillSheet(name, null, 6, Math.min(5, Math.floor(e.p * 6)), e.x, e.y, 250 * heroScale() / ACTOR_SCALE, .85 * fade,
      { ground: e.y, lift: 30, scene: true, add: true, dir: e.a });
  }
  // 끝 큰 터짐 fx3 (EDDIE-53 디자인, 나라 페이지 F3): 6칸 0.22초/칸, 마지막 칸에서 0.22초 사라짐, 보통 합성(연기·그림자가 어둡게), 크기 240, 맨 앞
  // 쓰는 때: 단계 스킬 = fx2가 터지는 순간 · 돌진 = 끝나는 자리 · 그 밖 = 첫 맞는 순간. 시전 한 번에 한 번
  const FX3 = { step: .22, fade: .22, size: 240 };
  const FX3_IDS = new Set(['usa-1', 'ireland-1', 'greece-1', 'australia-1', 'austria-1', 'canada-1', 'canada-2', 'colombia-2', 'czechia-1', 'denmark-1', 'finland-1', 'france-2', 'germany-1', 'germany-2', 'greece-2', 'hungary-1', 'hungary-2', 'ireland-2', 'israel-1', 'israel-2', 'italy-1', 'italy-2', 'japan-1', 'korea-1', 'korea-2', 'lithuania-1', 'lithuania-2', 'luxembourg-1', 'mexico-1', 'mexico-2', 'netherlands-1', 'netherlands-2', 'newzealand-2', 'poland-1', 'portugal-2', 'slovakia-2', 'spain-1', 'spain-2', 'sweden-1', 'switzerland-2', 'turkiye-1', 'turkiye-2', 'usa-2',
    'japan-2', 'france-1', 'australia-2', 'switzerland-1', 'poland-2', 'sweden-2', 'austria-2', 'colombia-1', 'denmark-2', 'chile-1', 'finland-2', 'czechia-2', 'portugal-1', 'newzealand-1', 'slovakia-1', 'luxembourg-2']);   // + 남은 16개 (디자인 c83ff1e, EDDIE-77) → 칠레2(따로)까지 60개 모두   // 디자인이 넘긴 fx3 (r45·r46 나라 특색·보물, 칠레2는 따로)
  // 끝 큰 터짐을 뺀 스킬 (게임 1 GDD 0-30 b1b05013·dae7661f, 사용자 2026-12-10 "스킬에 끝 큰 터짐 다 없애"): 게임 1 dd3e238d로 맞춘 17개국 34개 스킬 — 나머지 나라는 아직 예전 그대로
  const FX3_OFF = new Set(['usa', 'germany', 'japan', 'korea', 'mexico', 'australia', 'spain', 'turkiye', 'netherlands', 'switzerland', 'poland', 'israel', 'sweden', 'ireland', 'austria', 'colombia', 'denmark',
    'czechia', 'chile', 'portugal', 'finland', 'greece', 'newzealand', 'hungary', 'slovakia', 'luxembourg', 'lithuania', 'france', 'italy', 'canada'].flatMap(k => [k + '-1', k + '-2']));   // 4차(2026-12-16): 게임 1 373ee927로 맞춘 13개 나라도 — 이제 30개 나라 모두 끝 큰 터짐 없음
  function startFx3(source, x, y) {
    const id = source?.id; if (!id || source.fx3Done || FX3_OFF.has(id) || !UI.img[stageArt(id, 'fx3')]?.naturalWidth || id === 'chile-2') return;   // 칠레2는 따로 그려요
    source.fx3Done = true; (G.fx3 ||= []).push({ id, x, y, t0: cleanTime, from: source });   // from = 쓴 스킬 (GDD 0-33 정리용 — 그리기는 안 써요)
  }
  // 조준 표시 = 스킬 그림 가운데 (사용자 2026-12-06 "날리는 곳에 안 나가고 위에 나가요"):
  //   단계 그림(fx1·fx2·fx3)은 발이 목표 바닥 점인 '세운 판'이라, 그림 내용이 화면에서 조준 고리보다 위에 떠 보였어요.
  //   그림 내용의 가운데(6칸 알파 무게 중심)가 화면에서 목표 점에 오도록 판의 발 자리를 카메라 쪽 바닥으로 옮겨요. 판정·피해 자리는 그대로(그림만).
  const artMidCache = {};
  function artMid(name, frame) {   // 그림의 정가운데 = '보이는 부분'(알파 35% 넘는 곳)의 가로·세로 한가운데 { x: 칸 왼쪽에서 0~1, y: 칸 아래에서 0~1 } — frame을 주면 그 칸, 없으면 칸 평균 · 한 번만 재요
    // (사용자 2026-12-06 폴란드2 "정가운데에 넣어야죠": 알파 무게 중심은 초승달·한쪽이 진한 그림에서 진한 쪽으로 14~28px 쏠려요. 사람 눈에 보이는 가운데 = 그림이 차지한 범위의 한가운데)
    let v = artMidCache[name];
    if (v === undefined) {
      const im = UI.img[name]; if (!im?.naturalWidth) return null;
      v = null;
      try {
        const H = 96, n = Math.max(1, Math.round(im.naturalWidth / im.naturalHeight)), cw = H, W = cw * n, cv2 = mkCv(W, H), c2 = cv2.getContext('2d', { willReadFrequently: true });
        c2.drawImage(im, 0, 0, W, H); const d = c2.getImageData(0, 0, W, H).data, cells = []; let sx = 0, sy = 0, sb = 0, k = 0;
        for (let i = 0; i < n; i++) { let x0 = cw, x1 = -1, y0 = H, y1 = -1;
          for (let y = 0; y < H; y++) for (let x = 0; x < cw; x++) if (d[(y * W + i * cw + x) * 4 + 3] > 89) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
          const c = x1 >= 0 ? { x: (x0 + x1 + 1) / 2 / cw, y: 1 - (y0 + y1 + 1) / 2 / H, b: 1 - (y1 + 1) / H } : null; cells.push(c); if (c) { sx += c.x; sy += c.y; sb += c.b; k++; } }   // b = 보이는 부분의 밑동(칸 아래에서 0~1, 게임 1 footAt용)
        if (k) v = { x: sx / k, y: sy / k, b: sb / k, cells };
      } catch { v = null; }
      artMidCache[name] = v;
    }
    return v && frame != null ? v.cells[R3D.cellOf ? R3D.cellOf(name, 6, frame) : Math.floor(frame)] || v : v;   // 11칸 그림은 같은 순간 칸으로 (게임 1 EDDIE-93 ⑧)
  }
  const STAND_ART = new Set();   // 발을 목표에 그대로 둘 그림 (지금은 없음 — 사용자 2026-12-06 "스킬 커서 위치에 정중앙의 스킬이 나가게": 미국1 fx2도 가운데 기준)
  // 그림 정중앙이 화면에서 (x, y) 바닥 점에 오게 하는 판의 발 자리 [x, y]. flip = 좌우 뒤집어 그릴 때
  //   frame을 주면 그 칸의 정중앙으로 (사용자 2026-12-06 "마법진 정중앙에서 스킬이 안 나와": 6칸 평균으로 맞추면 칸마다 내용이 치우쳐 20~40px 벗어나 보였어요)
  //   ringR = 그 스킬 조준 마법진 반지름: 바닥에 눕힌 원은 원근 때문에 화면에 보이는 타원의 가운데가 좌표보다 조금 아래라(반지름 110이면 6px), 보이는 타원 가운데에 맞춰요
  function centerAt(name, x, y, size, flip = false, frame, ringR = 0) {
    const m = STAND_ART.has(name) ? null : artMid(name, frame); if (!m || !R3D.built) return [x, y];
    const p0 = { ...R3D.proj(x, y) }, p1 = R3D.proj(x, y + 10), g = (p1.y - p0.y) / 10;   // 바닥을 카메라 쪽으로 1 옮기면 화면에서 g px 내려가요
    const ringDy = ringR > 0 ? (R3D.proj(x, y - ringR).y + R3D.proj(x, y + ringR).y) / 2 - p0.y : 0;
    const y2 = g > .05 ? Math.min(y + (m.y * size * p0.s + ringDy) / g, FIELD.H - 6) : y;
    const q0 = { ...R3D.proj(x, y2) }, q1 = R3D.proj(x + 10, y2), gx = (q1.x - q0.x) / 10;   // 가까이 옮기면 원근 때문에 가로로도 밀려서 되돌려요
    return [x + (gx > .05 ? (p0.x - q0.x) / gx : 0) + (m.x - .5) * size * (flip ? 1 : -1), y2];
  }
  const centerY = (name, x, y, size) => centerAt(name, x, y, size)[1];
  function footAt(name, x, y, size, flip, frame) {   // 그림 밑동(보이는 부분 아래 끝)을 바닥 (x, y)에 — centerAt과 같은 계산 (게임 1 373ee927: 슬로바키아2 산사람 발·포르투갈1 물벽·뉴질랜드1 고사리)
    const m = artMid(name, frame); if (!m || !R3D.built) return [x, y];
    const p0 = { ...R3D.proj(x, y) }, p1 = R3D.proj(x, y + 10), g = (p1.y - p0.y) / 10;
    const y2 = g > .05 ? Math.min(y + m.b * size * p0.s / g, FIELD.H - 6) : y;
    const q0 = { ...R3D.proj(x, y2) }, q1 = R3D.proj(x + 10, y2), gx = (q1.x - q0.x) / 10;
    return [x + (gx > .05 ? (p0.x - q0.x) / gx : 0) + (m.x - .5) * size * (flip ? 1 : -1), y2];
  }
  // 조준할 때 그 스킬 그림이 나오는 자리(landPoint)에 놓이는 마법진의 세로 반지름 — drawAim과 같은 규칙. 그림 가운데를 '화면에 보이는 그 마법진 가운데'에 맞출 때 써요
  //   (landvisible.js가 60개 모두 '조준 때 실제로 그려진 마법진'과 대조해요)
  const markR = id => { try { const n = Number(id.at(-1)), sk = skillOf(COUNTRIES.find(c => c.key === id.slice(0, -2)) || G.country, n), k = (sk.mod || {}).k, R = aimR(sk, id) || 0;
    if (n === 1 && SKILL_BATTERIES.has(id)) return AIM_MARK_R;
    if (['orbit', 'pole', 'arcs8'].includes(k)) return R;
    if (sk.type === 'zone') return k === 'corners' ? RANGE.corners : k === 'trap' || k === 'half' ? AIM_MARK_R : R * (k === 'ring6' ? RANGE.ring6Ratio : 1);
    if (['fear', 'phalanx', 'crack', 'cone', 'turtle'].includes(k)) return AIM_MARK_R;
    return R; } catch { return 0; } };
  function drawFx3() {
    if (!G.fx3?.length) return;
    G.fx3 = G.fx3.filter(e => cleanTime - e.t0 < FX3.step * 5 + FX3.fade);
    for (const e of G.fx3) {
      const q = cleanTime - e.t0, alpha = (q > FX3.step * 5 ? 1 - (q - FX3.step * 5) / FX3.fade : 1) * sandPullDim(e.id);
      const size3 = FX3.size * (e.id.startsWith('korea-') ? 1.4 : 1) * skillFxRatio(e.id, e.source) * heroScale() / ACTOR_SCALE, f3 = Math.min(5, Math.floor(q / FX3.step)), [x3, y3] = centerAt(stageArt(e.id, 'fx3'), e.x, e.y, size3, false, f3, markR(e.id));   // 한국 = 기준 스킬, 가장 크게
      skillSheet(stageArt(e.id, 'fx3'), null, 6, f3, x3, y3, size3, alpha,
        { ground: y3, base: true, scene: true, add: false, renderOrder: 100 + e.y + 60 });
    }
  }
  // 스킬 그림 16방향 (사용자 규칙 2026-12-06 "16종으로 만드는 거 규칙", GDD 0-28 · EDDIE-77): 시트 이름 뒤 -d0(아래)…-d4(오른쪽)…-d8(위) 9장, 왼쪽 반은 좌우 뒤집기 — 장수 서기·걷기 16방향(heroDir)과 같은 칸 순서
  //   그림이 아직 없거나(나라별로 차례로 와요) 다 안 받았으면 예전 한 장 + 뒤집기. 방향 그림은 첫 다운로드에 안 넣고 고른 나라 것만 전투 시작 뒤 받아요(loadDeferred)
  //   디자인 메모(1959507): d1~d3은 정한 각도보다 10~15° 오른쪽으로 돌아 있어 → 아래쪽 반은 경계를 그만큼 아래로 옮겨 고르면 덜 어긋나요(가운데 45°에서 12°, 0°·90°에서 0)
  const DIR_ART = { 'korea-1': ['act', 'hit'], 'korea-2': ['act'], 'usa-1': ['act', 'body', 'fx1', 'hit'], 'japan-1': ['act', 'body', 'fx1', 'hit'], 'japan-2': ['act', 'body', 'fx1', 'hit'], 'germany-1': ['act', 'body', 'hit'], 'germany-2': ['act', 'body', 'hit'], 'mexico-1': ['act', 'body', 'fx1', 'hit', 'ride'], 'mexico-2': ['act', 'body', 'hit'], 'poland-1': ['act', 'body', 'hit', 'ride'], 'spain-1': ['act', 'body', 'fx1', 'hit'], 'spain-2': ['body'], 'sweden-1': ['act', 'body', 'fx2', 'hit'], 'sweden-2': ['body'], 'switzerland-2': ['body', 'fx1', 'hit'], 'turkiye-2': ['body', 'fx1', 'hit'], 'poland-2': [], 'austria-1': ['hit', 'ride'], 'colombia-1': ['hit'], 'colombia-2': ['fx1', 'fx2', 'hit'], 'denmark-1': ['fx1', 'hit', 'ride'], 'ireland-1': ['hit'], 'ireland-2': ['fx1', 'hit'], 'israel-1': [], 'israel-2': ['fx1', 'hit'], 'netherlands-1': ['fx1', 'hit'], 'australia-1': ['hit'], 'france-1': ['fx1'], 'greece-1': [], 'newzealand-1': [], 'newzealand-2': ['act', 'body'], 'slovakia-1': ['act', 'body', 'hit'], 'slovakia-2': [], 'lithuania-1': ['body', 'hit', 'ride'], 'lithuania-2': [], 'portugal-1': [], 'portugal-2': ['fx1', 'hit'], 'finland-1': ['fx1', 'hit', 'ride'], 'france-2': [], 'hungary-1': [], 'hungary-2': ['hit'], 'italy-2': ['body', 'fx1', 'hit'], 'luxembourg-1': ['fx1', 'hit'], 'luxembourg-2': ['fx2', 'hit'] };   // 들어온 스킬 16방향 그림 (EDDIE-77, d4 = 기존 그림) — 새로 오면 여기에 더해요 (tools/release-skip.js가 이 줄을 읽어 출시 ZIP에 넣어요: 한 줄로 두세요) · 4차(2026-12-16): 13개 나라 항목을 게임 1 373ee927과 같게 (그리스1은 방향 그림 대신 돌려 그려요)
  const SKILL_ANG = {};   // 스킬 id → 마지막으로 쓴 방향 (16방향 그림 고르기, EDDIE-77)
  const DIR_SKEW = 12 * Math.PI / 180;
  function dirArt(name, ang, flip) {
    if (ang == null) return { name, flip };
    const dx = Math.cos(ang), dy = Math.sin(ang);
    let th = Math.atan2(Math.abs(dx), dy);   // 0 = 아래(+y) · π/2 = 옆 · π = 위 (전장 바닥 각도, 장수 16방향과 같은 기준)
    if (th < Math.PI / 2) th = Math.max(0, th - DIR_SKEW * Math.sin(2 * th));   // 디자인 메모 보정 (아래쪽 반)
    const cell = clamp(Math.round(th / (Math.PI / 8)), 0, 8), n = name + '-d' + cell;
    return UI.img[n]?.naturalWidth ? { name: n, flip: dx < -1e-6 } : { name, flip };
  }
  function drawStagedFx() {
    drawMexicoLeapFx(); drawSwissSpikes(); drawDomes();
    drawFx3(); drawThrustFlashes();
    if (!G.stageFx?.length) return;
    G.stageFx = G.stageFx.filter(e => batteryReady(e.id) ? cleanTime - e.t0 < BATTERY[e.id].life + (e.source.sceneFlight ?? 0) : e.show == null ? cleanTime - e.t0 < (RAM_SHIP[e.id] ? 4 : 2.5) : cleanTime - e.show < stageLife(e) + (FLY_IN[e.id]?.back ?? 0));
    for (const e of G.stageFx) {
      if (batteryReady(e.id)) { drawBattery(e); continue; }   // 튀르키예1 ")" 포대 (위 BATTERY)
      if (DASH_HERO[e.id]) { const dh = e.source?.hero, dd = dh?.dash; if (dd && dd.source === e.source && !dh.dead) drawDashTrail(e.id, dh, dd); continue; }   // 프랑스2·그리스2 (게임 1): 옛 목표 자리 1·2단계 대신 장수 자리 hero·fx1과 끝 fx2
      if (PT_WAVE[e.id] || SPEAR_LAND[e.id] || LEAF_ZONE[e.id] || LEAP_SHOT[e.id] || GATHER_ART[e.id]) continue;   // 포르투갈1 파도(waveRun)·리투아니아2 세 창(spearLand)·뉴질랜드1 고사리(leafZone)·슬로바키아2 산사람(drawLeapShot)·캐나다2 눈보라(drawGatherSwirl)는 조준 자리 1·2단계를 따로 그려요
      if (POLAND2_DROP && e.id === 'poland-2') continue;   // 폴란드2 B안: 단계 그림 대신 drawPoland2Drop
      if (RAM_SHIP[e.id] && e.hit == null) { drawRamStage(e); continue; }   // 배 돌진: 조준 자리 fx1 배 없음 (스팀: 포탄 궤적·바다 소용돌이 — drawRamStage, 게임 1 fd4f8287) · fx2(사자)는 돌진이 끝난 자리에서 (ramShipEnd)
      if (e.hit == null && cleanTime - e.t0 >= e.lead) e.hit = e.t0 + e.lead;   // 아무도 안 맞아도 제때 fx2
      if (e.hit != null && e.show == null) e.show = Math.max(e.hit, e.t0 + STAGE_PLAY.fx1Min + introLen(e), STAGE_FLY[e.id] ? e.t0 + flyDur(e) : 0);   // fx2를 보여 주기 시작하는 때 (STAGE_FLY: 돌이 떨어진 뒤에 2단계)
      if (e.show != null && cleanTime >= e.show && !e.source.fx3Done) startFx3(e.source, e.x, e.y);   // fx2가 터지는 순간 끝 큰 터짐 (FX3_OFF 스킬은 안 그려요)
      const [add1, add2] = STAGED[e.id], size = STAGE_PLAY.size * skillFxRatio(e.id, e.source) * heroScale() / ACTOR_SCALE * (e.show != null && cleanTime >= e.show ? ITALY2_MARCH[e.id]?.fx2 ?? 1 : 1);   // 이탈리아2 2단계 크게 (게임 1)
      const order = stageFront(e, 100 + e.y + 40);   // 장수·상대보다 앞에 (+ 겹쳐도 남는 대열)
      const FI = FLY_IN[e.id], hero = e.source?.hero ?? G.hero;
      if (ZONE_ORBIT[e.id]) { const z = e.zone ||= G.zones.find(q => q.source === e.source && q.orbit); if (z && G.zones.includes(z)) { e.x = z.x; e.y = z.y; } }   // 그림이 움직이는 구역을 따라가요 (끝나면 마지막 자리에서 돌아옴)
      if (FI && cleanTime - e.t0 < FI.fly) { flyBody(e, FI, e.hx, e.hy, e.x, e.y, (cleanTime - e.t0) / FI.fly, 1); continue; }   // 날아가는 중: fx1은 도착 뒤에
      if (FI && e.show != null && cleanTime - e.show >= stageLife(e)) { flyBody(e, FI, e.x, e.y, hero.x, hero.y, (cleanTime - e.show - stageLife(e)) / FI.back, 1); continue; }   // 돌아오는 중(피해 없음)
      if (introLen(e) && cleanTime - e.t0 < introLen(e) && (e.show == null || cleanTime < e.show)) {   // 먼저 한 번 (STAGE_INTRO)
        const ia = (cleanTime - e.t0) / STAGE_INTRO[e.id].step, nm = stageArt(e.id, 'intro'), [ix, iy] = centerAt(nm, e.x, e.y, size, false, Math.floor(ia), markR(e.id));
        skillSheet(nm, null, 6, Math.min(5.999, ia), ix, iy, size, 1, { ground: iy, base: true, scene: true, add: true, renderOrder: order });
        continue;
      }
      if ((e.show == null || cleanTime < e.show) && ITALY2_MARCH[e.id]) continue;   // 이탈리아2 (게임 1): 1단계는 찌를 때마다 검끝 앞에서 (italyThrustFx) — 길 그림 한 장은 안 그려요
      if (e.show == null || cleanTime < e.show) {
        const age = cleanTime - e.t0 - (FI ? FI.fly : 0) - introLen(e), path = STAGED_PATH.has(e.id);
        const FH = FROM_HERO[e.id], ca = Math.cos(e.ang ?? 0), sa = Math.sin(e.ang ?? 0);
        if (STAGE_FLY[e.id]) {   // 장수 손 → 조준 자리로 날아가는 돌 (포물선, 조준 쪽 보기)
          const F = STAGE_FLY[e.id], u = clamp(age / flyDur(e), 0, 1), fs = size * F.size, left = ca < 0;
          const sx = e.hx + ca * F.from * size, sy = e.hy + sa * F.from * size, gx = sx + (e.x - sx) * u, gy = sy + (e.y - sy) * u;
          const lift = (1 - u) * F.hand * size + Math.sin(u * Math.PI) * F.arc * size, cell = F.cells[Math.floor(age / F.step) % F.cells.length];
          const nm = stageArt(e.id, 'fx1'), [fx, fy] = centerAt(nm, gx, gy, fs, left, cell, 0);
          skillSheet(nm, null, 6, cell, fx, fy - lift, fs, Math.min(1, age / .05), { ground: gy, base: true, scene: true, add: !!add1, renderOrder: stageFront(e, 100 + gy + 40), flip: left });
          continue;
        }
        if (dashFollow(e.id) && e.dash) { if (hero.dash || e.fx == null) { e.fx = hero.x + ca * .15 * size; e.fy = hero.y + sa * .15 * size; } }   // 돌진 경로: 장수 바로 앞을 따라가요
        const DF = dashFollow(e.id) && e.dash && e.fx != null;
        // 길 그림: 장수~목표 가운데에, 왼쪽 끝이 장수 쪽이 되게 길이를 맞춰요 · 장수 쪽 그림(FROM_HERO)은 장수 앞 · 그 밖은 목표 자리
        const L1 = EDITION.stageLayout ? STAGE_LAYOUT[e.id]?.fx1 : null, ah1 = L1?.ahead ?? FH?.ahead;   // 자리·크기 다듬기 (게임 1 EDDIE-56, 스팀)
        const px = DF ? e.fx : FH ? e.hx + ca * ah1 * size : path ? (e.hx + e.tx) / 2 : e.x, py = DF ? e.fy : FH ? e.hy + sa * ah1 * size : path ? (e.hy + e.ty) / 2 : e.y, ps = (path ? clamp(Math.hypot(e.tx - e.hx, e.ty - e.hy) * 1.15, 160, 340) : size) * (L1?.scale ?? 1);
        const f1 = Math.min(5, Math.floor(age / (STAGE_PLAY.fx1Step * (STAGE_TIME[e.id] ?? 1))));
        const d1 = dirArt(stageArt(e.id, 'fx1'), e.ang, e.flip), [x1, y1] = path ? [px, centerY(d1.name, px, py, ps)] : belowHud(L1, d1.name, ps, centerAt(d1.name, px, py, ps, d1.flip, f1, FH ? 0 : markR(e.id)));   // 방향 그림(-d0…d8)이 있으면 조준 각도로   // 길 그림은 가로를 길에 맞춘 그대로(세로만 평균으로)
        if (HERO_FRONT[e.id]) { const a0 = e.ang ?? 0, left = Math.cos(a0) < 0, hf = heroFront(e, ps, 'fx1', f1);   // 그리스1 (게임 1): 2단계와 같이 조준 쪽으로 돌려요
          skillSheet(d1.name, null, 6, f1, hf.x, hf.y, ps, Math.min(1, age / .08), { ground: hf.g, scene: true, add: !!add1, lift: hf.lift, renderOrder: stageFront(e, 100 + py + 40), flip: left, angle: left ? a0 - Math.PI : a0 }); }
        else skillSheet(d1.name, null, 6, f1, x1, y1, ps, Math.min(1, age / .08),
          { ground: y1, base: true, scene: true, add: !!add1, lift: groundAt(px, py), renderOrder: stageFront(e, 100 + py + 40), flip: d1.flip });   // lift: 그림 높이는 그 자리 층 — 가운데를 맞추느라 판의 발(y1)이 옥상 앞 끝을 넘어가면 아래층 높이로 떨어져 그려지던 것 (4차 2026-12-16)
      } else {
        if (STAGE_NO_FX2.has(e.id)) continue;   // 2단계 안 그림 (위 STAGE_NO_FX2)
        const age = cleanTime - e.show, alpha = clamp((stageLife(e) - age) / STAGE_PLAY.fade, 0, 1) * sandPullDim(e.id);
        const FH = FROM_HERO[e.id], drop = FX2_DROP[e.id] ?? 0;
        let fx2x = drop ? e.tx : e.x, fx2y = drop ? e.ty : e.y;   // 터짐 가운데를 목표 고리 안으로
        const L2 = EDITION.stageLayout ? STAGE_LAYOUT[e.id]?.fx2 : null, size2 = size * (L2?.scale ?? 1), ah2 = L2?.ahead ?? FH?.ahead;   // 자리·크기 다듬기 (게임 1 EDDIE-56, 스팀)
        if (FH) { const u = easeO(clamp(age / FH.run, 0, 1)), sx = e.hx + Math.cos(e.ang ?? 0) * ah2 * size, sy = e.hy + Math.sin(e.ang ?? 0) * ah2 * size; fx2x = sx + (e.x - sx) * u; fx2y = sy + (e.y - sy) * u; }   // 장수 앞 → 무리
        const step2 = fx2Step(e);   // 프랑스1은 마지막 휩쓸기에 맞춘 칸 간격 (FX2_SYNC)
        const f2 = hit3Loop(e) ? Math.floor(age / step2) % 6 : e.zone?.orbit ? Math.floor(age / STAGE_PLAY.fx2Step) % 6 : STAGE_HOLD[e.id] ? Math.floor(holdFrame(e, age)) : Math.min(5, Math.floor(age / step2)), d2 = dirArt(stageArt(e.id, 'fx2'), e.ang, e.flip), [x2, y2] = belowHud(L2, d2.name, size2, centerAt(d2.name, fx2x, fx2y, size2, d2.flip, FX2_ANCHOR[e.id] ?? f2, FH ? 0 : markR(e.id)));
        const f2f = hit3Loop(e) ? (age / step2) % 6 : e.zone?.orbit ? f2 : STAGE_HOLD[e.id] ? holdFrame(e, age) : Math.min(5.999, age / step2);   // 타격 3초: 2단계 칸 반복   // 소수 칸: 11칸 그림이면 같은 시간에 촘촘히 (게임 1 EDDIE-93 ⑧)
        if (STAGE_ROT2.has(e.id)) { const a0 = e.ang ?? 0, left = Math.cos(a0) < 0, hf = HERO_FRONT[e.id] ? heroFront(e, size, 'fx2', f2f) : { x: x2, y: y2 + size * drop - size / 2, g: y2 };   // 조준 쪽으로 볼록하게 돌려요 (그림 가운데를 축으로)
          skillSheet(d2.name, null, 6, f2f, hf.x, hf.y, size, alpha, { ground: hf.g, scene: true, add: !!add2, lift: hf.lift ?? groundAt(fx2x, fx2y), renderOrder: order, flip: left, angle: left ? a0 - Math.PI : a0 }); }
        else skillSheet(d2.name, null, 6, f2f, x2, y2 + size * drop, size2, alpha,
          { ground: y2, base: true, scene: true, add: !!add2, lift: groundAt(fx2x, fx2y), renderOrder: order, flip: d2.flip });   // 왼쪽을 겨누면 좌우 뒤집기 · lift: 그 자리 층 높이 (위 1단계와 같음)
        const TF = THRUST_FLASH[e.id], tc = Math.floor(f2f);
        if (TF && TF.cells.includes(tc) && !(e.flashed ||= new Set()).has(tc)) {   // 찌름 끝 칸에 처음 들어선 때 한 번: 창끝 앞 섬광 (게임 1, 판정은 그대로)
          e.flashed.add(tc); const i = TF.cells.indexOf(tc), sx = (d2.flip ? -1 : 1) * (TF.tipX[i] - .5) * size, fl = groundAt(e.x, e.y);
          if (STAGE_ROT2.has(e.id)) { const a0 = e.ang ?? 0, left = Math.cos(a0) < 0, q = left ? a0 - Math.PI : a0, lx = (left ? -1 : 1) * (TF.tipX[i] - .5) * size, hf = HERO_FRONT[e.id] ? heroFront(e, size, 'fx2', tc) : { x: x2, y: y2 + size * drop - size / 2, g: y2 };   // 돌린 그림: 창끝도 같이 돌려요
            for (const ty of [TF.tipY].flat()) { const ly = (ty - .5) * size; thrustFlash(e.id, hf.x + lx * Math.cos(q) - ly * Math.sin(q), hf.y + lx * Math.sin(q) + ly * Math.cos(q), hf.g, size * TF.size, fl); } }   // 병사마다 창끝 (세로 한 줄)
          else thrustFlash(e.id, x2 + sx, y2 + size * drop - (1 - TF.tipY) * size, y2, size * TF.size, fl);
        }
      }
    }
  }

  function drawStageFx(id, part, x, y, size, age, step, fade = 0) {
    if (age < 0) return;
    const alpha = fade ? clamp(1 - (age - step * 6) / fade, 0, 1) : 1;
    const frame = fade ? Math.min(5, Math.floor(age / step)) : Math.floor(age / step) % 6;
    const name = stageArt(id, part);
    // 독수리 착지 시트의 바닥은 칸 아래에서 91px 위에 있어요.
    const [cx, cy] = centerAt(name, x, y, size, false, frame, markR(id));   // 그 칸의 정중앙 = 목표 자리 (칠레1·2 · 멕시코1 독수리 착지도, 사용자 "전부 다 가운데로")
    skillSheet(name, null, 6, frame, cx, cy, size, alpha, { ground: cy, base: true, scene: true, renderOrder: 100 + y + 40 });
  }

  function motionRise(e) {
    const { x, y, t, r, source, angle } = e;
    if (source.id === 'chile-1' && hasStageFx(source.id)) {
      const size = 240 * skillFxRatio(source.id, source);
      if (t < 0) drawStageFx(source.id, 'fx1', x, y, size, t + .48, .08);
      else drawStageFx(source.id, 'fx2', x, y, size, t, .13, .3);
      return;
    }
    const line = source.motionCast.mod.k === 'crack';
    const rim = !e.local && ['twoRings', 'ring6', 'lift'].includes(source.motionCast.mod.k);
    const centerX = line && e.x0 != null ? (e.x0 + x) / 2 : x;
    const centerY = line && e.y0 != null ? (e.y0 + y) / 2 : y;
    const scale = skillFxRatio(source.id, source);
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
    if (UI.img['extra/motion-dust']?.naturalWidth) { R3D.decal(R3D.cellTex('extra/motion-dust', null, 6, 2), x, y, size * 512 / 450, size * 512 / 203, { alpha, order: 97, effect: true }); return; }   // 디자인 먼지 (EDDIE-65 7묶음)
    if (!motionDust) {
      const cv = mkCv(32, 32), c = cv.getContext('2d');
      c.fillStyle = '#C8AA82';
      // 예비 도형 (그림이 없을 때만 — EDDIE-60): drawMotionDust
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
        // 예비 도형 (그림이 없을 때만 — EDDIE-60): silverRingTex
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
    // 스페인2 은빛 고리 3겹은 뺐어요 (게임 1 c6fa8e01 사용자 2026-12-12 "공통 효과가 스킬과 안 어울려요") — 붉은 망토 회오리(waveSheet)만
    for (let i = 0; i < 0; i++) {   // 고리 3겹: 크기가 숨 쉬듯 넓어졌다 줄었다, 겹마다 반대로 돌아요
      const breathe = reduceMotion ? 0 : .08 * Math.sin(age * 9 + i * 2.1);
      const size = r * 2 * (1 - i * .2 + breathe) / (56 / 64);
      const sr = r * (1 - i * .2 + breathe), sa = .7 * fade * (1 - i * .18), rot = (reduceMotion ? 0 : age * (i % 2 ? -5 : 6)) + i;
      if (!floorFit('silver-ring', loopFrame(), x, y, sr, sr, { alpha: sa, angle: rot, order: 90 }))   // 디자인 은빛 고리 (EDDIE-65 7묶음)
      R3D.decal(silverRingTex(), x, y, size, size, {
        alpha: sa, angle: rot, add: true, order: 90, effect: true,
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
  const LUX_LION = { ahead: 0,   // EDDIE-67: 장수 앞 80 밀기 뺌 — 반원 판정의 중심(장수 자리)에서
    size: 200, rise: .48, body: .75, waves: 3, gap: .18, waveLife: .75 };
  let luxWave;
  function luxWaveTex() {   // 반원 음파: 금빛 5px + 청색 2px (가산)
    if (luxWave) return luxWave;
    const cv = mkCv(128, 128), c = cv.getContext('2d');
    for (const [color, width] of [['rgb(255,214,90)', 5], ['rgb(120,180,255)', 2]]) {
      // 예비 도형 (그림이 없을 때만 — EDDIE-60): luxWaveTex
      c.strokeStyle = color; c.lineWidth = width; c.beginPath(); c.arc(64, 64, 58, -Math.PI / 2, Math.PI / 2); c.stroke();
    }
    return (luxWave = R3D.canvasTex(cv));
  }
  function drawLuxLion(e) {
    const { x, y, t, r, angle, source } = e, id = source.id;
    const dx = Math.cos(angle), dy = Math.sin(angle), flip = dx < 0;
    const px = x + dx * LUX_LION.ahead, py = y + dy * LUX_LION.ahead, size = LUX_LION.size;
    const sheet = (part, frame, alpha, add) => { const [cx, cy] = centerAt(stageArt(id, part), px, py, size, flip, frame, markR(id));   // 그 칸 그림 정중앙 = 장수 자리 마법진 가운데 (사용자 "전부 다 가운데로")
      skillSheet(stageArt(id, part), null, 6, frame, cx, cy, size, alpha, { ground: cy, base: true, scene: true, add, flip }); };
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
      if (UI.img['extra/lux-wave']?.naturalWidth) {   // 디자인 반원 파동 (장수 = 칸 왼쪽 가운데, 4칸 = 가장 큼)
        const W = radius * 512 / 462; R3D.decal(R3D.cellTex('extra/lux-wave', null, 6, 4), x + Math.cos(angle) * W / 2, y + Math.sin(angle) * W / 2, W, 2 * radius * 512 / 351, { alpha, angle, add: true, order: 96, effect: true });
      } else R3D.decal(luxWaveTex(), x, y, radius * 2 * 64 / 58, radius * 2 * 64 / 58, { alpha, angle, add: true, order: 96, effect: true });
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
          const [mx2, my2] = centerAt(stageArt(source.id, 'fx'), x, y, 170, second, frame, markR(source.id));   // 그 칸의 정중앙 = 맞는 자리
          skillSheet(stageArt(source.id, 'fx'), null, 6, frame, mx2, my2, 170, 1,
            { ground: my2, base: true, scene: true, flip: second, renderOrder: 100 + y + 40 });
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

  // 이탈리아1 「군단 진영」 방패병 4명 (basic-attack-spec 3, EDDIE-4): 판정 구역 네 모서리(대각선)에서 0.55초 달려와 안쪽 30%에서 멈춤
  // → 판정 순간 4·5칸(디딤·찌르기) → 6칸 1초 유지 → 0.3초 사라짐. 1~3칸 달리기 반복, 오른쪽에서 오는 2명은 좌우 뒤집기. 크기 = 장수 키 × 1.3
  const ITALY_SHIELD = { run: .55, inner: .3, hold: 1, fade: .3, size: 60 * 1.3 / .62 };
  const italyShield = () => !!UI.img[skillExtra('italy-1', 'body')]?.naturalWidth;
  function drawItalyShield(e) {
    const { x, y, t, r, source } = e, S = ITALY_SHIELD, art = skillExtra('italy-1', 'body');
    const alpha = t < -S.run ? clamp((t + S.run + .15) / .15, 0, 1) : t > S.hold ? clamp(1 - (t - S.hold) / S.fade, 0, 1) : 1;
    if (alpha <= 0) return;
    const p = clamp((t + S.run) / S.run, 0, 1), reach = 1.25 - (.55 - S.inner + .25) * p;   // 구역 밖 모서리(1.25) → 가장자리에서 30% 안쪽(0.7)
    const frame = t < -.1 ? Math.floor(Math.max(0, t + S.run) / .08) % 3 : t < 0 ? 3 : t < .1 ? 4 : 5;
    for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const R = Math.max(r, 60), bx = x + dx * R * reach, by = y + dy * R * reach * RANGE.zoneEdgeRatio;
      skillSheet(art, null, 6, frame, bx, by, S.size * skillFxRatio(source.id, source), alpha, { ground: by, base: true, add: false, scene: true, flip: dx > 0, layer: 'body' });
    }
  }
  function motionVortex(e) {
    const { x, y, t, r, source } = e;
    const scale = skillFxRatio(source.id, source);
    if (source.id === 'italy-1' && italyShield()) { drawItalyShield(e); motionFlash(e, x, y, t, 230 * scale); return; }   // 옛 방패벽 소용돌이(italy-1-motion)는 안 써요
    const fade = t < 0 ? e.prep : clamp(1 - t / .40, 0, 1);
    const angle = reduceMotion ? 0 : (t + MOTION_CUE.vortex) * -7;
    if (hasMotionSheet(source.id)) {
      if (source.id === 'italy-1') {
        const progress = (t + MOTION_CUE.vortex) / (MOTION_CUE.vortex + MOTION_LIFE.vortex);
        motionSheet(source.id, progress, x, y, r * 2, fade,
          { height: r * 2 * RANGE.zoneEdgeRatio });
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
    // 모션 그림의 기준점도 판정과 동일 (사용자 2026-12-14 모두 제안대로)
    const { sk, mod, tx, ty, effectX, effectY, ang } = source.motionCast;
    const h = source.hero ?? G.hero, k = mod.k;
    let [x, y] = [effectX, effectY];
    if (k === 'chain3') {
      const target = targetsOf(h).filter(a => !a.dead && !a.entering && onSkillFloor(a))
        .sort((a, b) => Math.hypot(a.x - tx, a.y - ty) - Math.hypot(b.x - tx, b.y - ty))[0];
      if (target && Math.hypot(target.x - tx, target.y - ty) < RANGE.chain3) ({ x, y } = target);
    }
    if (k === 'crack') {
      const points = crackPath(tx, ty, Math.cos(ang), Math.sin(ang), source.lounge);
      [x, y] = points.at(-1);
      return { source, x, y, x0: tx, y0: ty, r: RANGE.crack, angle: ang };
    }
    if (k === 'widen') return { source, x, y, r: RANGE.widen[0], angle: ang };
    return { source, x, y, r: aimR(sk, source.id, source), angle: k === 'wings' ? ang - Math.PI * .39 : ang };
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
      const scale = z.r / (RANGE.zonePulse + RANGE.ringTravelExtra + RANGE.ringOuter);
      const radius = age / .6 * RANGE.zonePulse * scale;
      if (!reduceMotion && age < .6) sway += 7 * Math.sin(age * 22) * Math.exp(-age * 6);
      if (radius <= (RANGE.zonePulse + RANGE.ringTravelExtra) * scale) {
        frame = Math.min(4, 2 + Math.floor(age / .18));
        const art = usaBellFrame(frame);
        if (art && radius > 0) {
          const size = radius * 2;
          const edge = (RANGE.zonePulse + RANGE.ringTravelExtra) * scale;
          R3D.decal(art.ring, x, y, size, size * SKILL_FLOOR_RATIO,
            { alpha: .75 * alpha * (1 - .65 * radius / edge), order: 96, effect: true });
        }
      }
    }
    if (fade > 0) frame = 5;
    const art = usaBellFrame(frame);
    if (!art) return;

    let lift = 2 * 70 * heroScale() + (reduceMotion ? 0 : 25 * fade);
    { const pf = R3D.proj(x, y), top = 70 + 40, maxLift = Math.max(30, (pf.y - top) / Math.max(.3, pf.s)); lift = Math.min(lift, maxLift); }   // 종이 화면 위·HUD에 걸리지 않게 낮춰요 (EDDIE-54)
    const bellX = x + sway;
    const mouth = { ...R3D.proj(bellX, y, lift) };
    const floor = R3D.proj(x, y);
    // 빛줄기: 디자인 그림(usa-2-beam, 가산 6칸)을 종 아래에서 목표 바닥까지 세워요. 그림이 없으면 예전 임시 빛 (EDDIE-23)
    if (UI.img[USA_BEAM]?.naturalWidth) {
      const beamFrame = reduceMotion ? 0 : Math.floor(cleanTime / .08) % 6;
      R3D.sprite(R3D.cellTex(USA_BEAM, null, 6, beamFrame), x + sway * .3, y, lift + 14, { alpha },
        { aspect: 1, add: true, shadow: false, effect: true });
    } else {
      // 예비 도형 (그림이 없을 때만 — EDDIE-60): drawUsaBell
      const glow = ctx.createLinearGradient(mouth.x, mouth.y, floor.x, floor.y);
      glow.addColorStop(0, `rgba(255,220,140,${.46 * alpha})`);
      glow.addColorStop(1, `rgba(255,200,110,${.12 * alpha})`);
      const spread = z.r * floor.s;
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
  const BOOMER_VIS = .8;   // 호주1 부메랑 그림(body)이 칸 폭에서 차지하는 비율 (게임 1, 6칸 잰 값 0.77~0.85)
  const NO_ACT_ART = new Set(['australia-1']);   // 옛 act 그림 안 씀 (호주1: 게임 1 사용자 2026-12-11 "빼기" — 새 hero 던지기 자세만, 보이지 않으니 act 준비 판정도 없음)
  const showingSkillAct = (source, h = source.hero ?? G.hero) => !NO_ACT_ART.has(source?.id) && h.heroSkill?.source === source && h.cast?.pending
    && cleanTime - source.sceneStart < skillActTime(source);

  // EDDIE-70 (사용자 "준비 스킬 이미지에는 왜 데미지가 안 들어가게 막아놨나요? 수정하세요"): 준비 그림이 보이는 동안 그 그림에 닿은 외계인은 피해를 받아요.
  // 그림과 같은 자리·크기: 준비 고리(목표·장수 자리, 반지름 aimR × 0.45→1) · act 그림(장수 자리, 96) · 준비 몸 그림(장수 자리, 110). 한 시전에 외계인 하나당 한 번, 본 발동 피해는 따로 그대로 (사용자 2026-12-03 "따로 한 번 더")
  function prepShapes(h) {
    const skill = h.heroSkill, source = skill?.source;
    if (!source?.prepTime || !source.prepHit || h.dead || !h.cast?.pending) return null;
    const age = cleanTime - source.sceneStart;
    if (age >= source.prepTime) return null;
    const { id, n } = source, sk = skillOf(h.country, n), out = [];
    const progress = clamp((age + .01) / source.prepTime, 0, 1);
    let { tx: x, ty: y } = skill;
    if (source.motionLead && !skillMovedToTarget(sk)) ({ x, y } = areaMotionPose(source));
    out.push({ x, y, r: aimR(sk, id, source) * (reduceMotion ? 1 : .45 + .55 * progress) });
    if (!hasRideArt(id) && showingSkillAct(source)) out.push({ x: h.x, y: h.y, r: 48 });
    if (SKILL_PREP_BODY.has(id) && hasSkillBody(id) && age > skillActTime(source)) out.push({ x: skill.x, y: skill.y, r: SCENE_SKILL.body / 2 });
    return { source, out };
  }
  function prepDamage(h) {
    const P = prepShapes(h); if (!P) return;
    const { source, out } = P;
    withSkill(source, () => {
      for (const a of targetsOf(h)) {   // 게임 2: 상대 장수·구조물 (스킬 한 번 피해 한도 안에서)
        if (a.dead || a.entering || !onSkillFloor(a) || source.prepHit.has(a) || (a.type === 'hero' && fighterProtected(a))) continue;
        const s = out.find(s => Math.hypot(a.x - s.x, a.y - s.y) <= s.r + a.r * .5); if (!s) continue;
        const d = Math.hypot(a.x - s.x, a.y - s.y) || 1;
        source.prepHit.set(a, source.prepDmg);
        damage(a, source.prepDmg, (a.x - s.x) / d, (a.y - s.y) / d, false, { skill: true, prep: true });
      }
    });
  }
  function drawSkillPreparation(h = G.hero) {
    const skill = h.heroSkill, source = skill?.source;
    if (!source?.prepTime || h.dead || !h.cast?.pending) return;
    const age = cleanTime - source.sceneStart;
    if (age >= source.prepTime) return;
    const { id, n } = source, sk = skillOf(h.country, n);
    const progress = clamp((age + .01) / source.prepTime, 0, 1);
    let { tx: x, ty: y } = skill;
    if (source.motionLead && !skillMovedToTarget(sk)) {
      ({ x, y } = areaMotionPose(source));
    }
    const radius = aimR(sk, id, source) * (reduceMotion ? 1 : .45 + .55 * progress);
    const color = PREP_ELEMENT_COLOR[SKILL_AURAS[h.country.key][n - 1]];
    if (!recording) motionRing({ source, x, y }, radius, .25 + .55 * progress, 0, Math.PI * 2, 2, color);
    if (!hasRideArt(id) && showingSkillAct(source)) {
      const count = SKILL_COMPONENTS.act;
      const frame = Math.min(count - 1, Math.floor(age / skillActTime(source) * count));
      skillSheet(skillExtra(id, 'act'), null, count, frame, h.x, h.y, 96, 1,
        { flip: Math.cos(skill.a) < 0, dir: skill.a, add: ADDITIVE_ACT.has(id), base: true, scene: true, renderOrder: SCENE_ORDER.body });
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
        drawTimedMotion({ source: castSource, x: h.x, y: h.y, r: aimR(skillOf(h.country, 1), castSource.id, castSource),
          angle: ang + i * Math.PI / 4 }, Math.max(.0001, i * interval - elapsed));
      }
    }
    if (source?.motionCast && !SKILL_BATTERIES.has(source.id) && SKILL_MOTION[source.id] === 'volley' && (h.cast?.pending || h.barrage)) {
      const { ang, sk } = source.motionCast;
      drawMotionPrep({ source, x: h.x, y: h.y, angle: ang, r: aimR(sk, source.id, source) },   // id → source.id (v65 일제 사격 준비 표시가 멈추던 것, 2026-12-13)
        h.barrage ? 1 : clamp((cleanTime - source.sceneStart) / FEEL_T.AIM_PREP, 0, 1));
    }
  }

  function drawSkillMotions() {
    for (const f of G.fighters) drawSkillMotionPrep(f);
    for (const z of G.zones) {
      if (!z.source?.motionCast) continue;
      const radius = z.r;
      if (z.source.id === 'chile-2' && hasStageFx('chile-2')) {
        const size = 230 * skillFxRatio('chile-2');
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
      if (GATHER_ART[z.source.id]) { if (z.t >= 0 && !z.boom) drawGatherSwirl(z); continue; }   // 캐나다2 (게임 1): 모으는 동안 눈보라 회오리 (도는 고리·조여짐)
      for (const ring of z.rings) {
        const r = (z.t - ring.t0) / .6 * RANGE.zonePulse;
        if (r <= RANGE.zonePulse + RANGE.ringTravelExtra) {
          motionRing(z, r * z.r / (RANGE.zonePulse + RANGE.ringTravelExtra + RANGE.ringOuter), 1 - .65 * r / (RANGE.zonePulse + RANGE.ringTravelExtra));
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
          && Math.abs(a.x - z.x) / z.r + Math.abs(a.y - z.y) / (z.r * RANGE.zoneEdgeRatio) < 1);
        motionRise({ ...e, t: -Math.max(.0001, time), prep: clamp((.46 - time) / .35, 0, 1), waiting: !target });
      } else if (!z.boom && time > 0) {
        if (kind === 'charge' || kind === 'rise') drawTimedMotion(e, time);
        else drawMotionPrep(e, clamp(1 - time / lead, 0, .98));
      }
    }
    for (const e of G.fx) {
      if (e.type === 'batteryImpact' && MOTION_ART[e.source?.id]) {   // 그림 정보 없는 스킬(한국 2 화포 등)은 공통 착탄 그림 건너뜀 — 그리다 멈추지 않게   // source 없는 효과(드물게 AI 화포)는 건너뛰어요 — 그리다 멈추지 않게
        const alpha = 1 - e.t / e.life, noCommon = NO_COMMON_FX.has(e.source.id);   // 공통 휩쓸기 호·바닥은 빼고 디자인 맞는 순간(motionFlash)만 (게임 1 프랑스1)
        if (noCommon) {}
        else if (e.sweep && hasMotionSheet(e.source.id)) {
          const d = e.r * .5;
          motionSheet(e.source.id, e.t / e.life, e.x + Math.cos(e.angle) * d, e.y + Math.sin(e.angle) * d,
            e.r * 2, alpha, { angle: e.angle, flat: true, add: true });
        } else if (e.sweep && UI.img['extra/sweep-arc']?.naturalWidth) {   // 디자인 휩쓸기 호 (칸 가운데 = 중심, 호 가운데 = 0°, e.angle로 돌림, 크기 e.r×2.2, 가산)
          R3D.decal(R3D.cellTex('extra/sweep-arc', null, 6, Math.min(5, Math.floor(e.t / e.life * 6))), e.x, e.y, e.r * 2.2, e.r * 2.2 * 1.87, { alpha, angle: e.angle, add: true, order: 96, effect: true });   // 이미 2:1로 눕힌 그림이라 깊이를 늘려 바닥에
        } else if (e.sweep) {
          motionRing(e, e.r, alpha, e.angle - (e.wind ? Math.PI / 2 : Math.PI / 3), e.wind ? Math.PI : Math.PI * 2 / 3);   // 디자인 motion-arc 그림 (없을 때만 코드 호 — motionRing 안 예비)
        }
        if (!noCommon) motionGround(e, e.x, e.y, e.r * 2, alpha, e.angle);
        const BH = BATTERY_HIT[e.source.id];   // 프랑스1 (게임 1 사용자 2026-12-12 "외계인 무리 둘레만"): 맞음 그림을 목표 앞 r×at 자리에 r×size 크기로
        if (BH) motionFlash(e, e.x + Math.cos(e.angle) * e.r * BH.at, e.y + Math.sin(e.angle) * e.r * BH.at, e.t, e.r * BH.size);
        else motionFlash(e, e.x, e.y, e.t, e.r * 2);
      }
      if (e.type === 'motion' && !NO_COMMON_FX.has(e.source.id)) MOTION_DRAW[SKILL_MOTION[e.source.id]](e);   // 공통 움직임 연출 (NO_COMMON_FX면 안 그림, 게임 1)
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
          const aim = source.motionCast;
          const a = Math.atan2(aim.ty - h.y, aim.tx - h.x);
          const dx = Math.cos(a), dy = Math.sin(a), speed = TEMP.SHOT_SPEED * 1.25;
          previews.push({ source, x: h.x + dx * 16, y: h.y + dy * 16, vx: dx * speed, vy: dy * speed,
            life: Math.max(1.4, Math.hypot(aim.tx - h.x, aim.ty - h.y) / speed), windup: Math.max(0, i * interval - elapsed) });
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
        motionBody({ source: s.source, t: s.age, angle }, s.x, s.y, 0, shotRadius(s) * 2 / BOOMER_VIS, alpha);   // 보이는 부메랑 폭 = 판정 폭 (게임 1 사용자 2026-12-12) — 전 60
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
      let target = null, distance = Math.min(s.life, kind === 'charge' ? s.life : .35) * speed;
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
        clamp((body.end - cleanTime) / bodyFadeOut(id), 0, 1));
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
      { flip: Math.cos(angle) < 0, dir: angle, lift, add: false, base: true, scene: true, renderOrder: order, keep: mounted && MOUNT_BODY_KEEP.has(id) });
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

  const heroScale = (h = G.hero) => ACTOR_SCALE * (h?.itemMods?.size ?? 1) * (DUEL.VIEW?.actor || 1);   // 줌아웃해도 장수·장수 크기 따라가는 효과가 너무 작지 않게 (그림만, 판정 그대로)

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
    koreaCell('aura-water', front ? (glow + 2) % 4 : glow, x - side * 4, center, 150 * KOREA_DRAW, alpha * (front ? .55 : 1),
      { ground: y, facing: true, angle, orderOffset: front ? .02 : -.02, layer: front ? 'auraFront' : 'auraBack' });
    if (!front) koreaCell('korea-1-act', Math.floor(t / .08) % 4, x, center, 118 * KOREA_DRAW * .65, alpha,   // 거북선 0.65배 (게임 1 35b88787 사용자 2026-12-10 "0.65배"): 그리는 크기만 — 탄 장수·판정·피해 그대로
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
    if (e.flat && e.cleanId && runeRing(e.x, e.y, e.size / 2, skillElement(e.cleanId), .6 * Math.min(1, remaining / .15) * cleanup, 1, true)) return;   // 회색 공용 고리 대신 원소 룬 고리 (다듬기 4회차, 룩셈부르크2 등)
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
    const scale = skillPop(age) * expansion * pulse * skillSize(e.img.split('/').pop()) * (z ? 1 : (e.source?.rangeScale ?? 1) * (e.source?.lounge ?? 1));
    const attached = (seq && e.seqDash) || mode === 'front' || mode === 'trail';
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

  function drawSkills(at, h = G.hero) {
    if (!h) return;
    ctx.save();
    clipSkillFloor();
    if (!recording) drawAim(h);
    for (const f of G.fighters) {
      if (!recording) drawBatteryRange(f);
      drawSkillPreparation(f);
    }
    ctx.restore();
    if (!recording && moveTo) {   // 톡 이동 목적지 (디자인 47d5870): 톡한 순간 은색 실선 고리 지름 32 → 12, 0.4초 · 가운데 흰 점 · 걷는 동안 흰 점(0.6)만 · 움직임 줄이기면 지름 20 고리 0.3초 깜빡
      const mt = moveTo, age = G.t - mt.t0, T = reduceMotion ? .3 : .4;
      if (UI.img['extra/tap-target']?.naturalWidth) {   // 디자인 톡 목적지 (EDDIE-65 7묶음): 한 번 → 걷는 동안 마지막 칸(가운데 점)
        floorFit('tap-target', age < T ? Math.min(5, Math.floor(age / T * 6)) : 5, mt.x, mt.y, 16, 16, { alpha: age < T ? 1 : .6, order: 96 });
      } else at(mt.x, mt.y, () => {
        ctx.save(); const k = Math.min(1, age / T);
        if (age < T) { const rad = reduceMotion ? 10 : 16 - 10 * k; ctx.globalAlpha = reduceMotion ? (Math.floor(age * 13) % 2 ? .2 : .9) : .9 * (1 - k); ctx.strokeStyle = '#C9CED6'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(mt.x, mt.y, rad, rad * .6, 0, 0, Math.PI * 2); ctx.stroke(); }
        ctx.globalAlpha = age < T ? 1 : .6; ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(mt.x, mt.y, 2, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      });
    }
    ctx.save();
    R3D.clipArena(ctx);
    for (const mk of G.marks) at(mk.x, mk.y, () => drawProp('austria-1', mk.x, mk.y, 0, mk.a, Math.min(.55, (mk.life - mk.t) / .3), false));
    for (const e of G.ents) withCleanLayer(e.cleanId ?? e.source?.id, 'act', () => withSkill(e.source, () => e.draw?.(at)));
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
    if (UI.img['extra/alien-jump-land']?.naturalWidth) { R3D.decal(R3D.cellTex('extra/alien-jump-land', null, 6, Math.min(5, Math.floor(k * 6))), e.x, e.y, e.r * 5, e.r * 5 * 512 / 230, { add: true, order: 45, effect: true }); return; }
    // 착지 그림이 아직 안 왔으면 아무것도 안 그려요 (EDDIE-81 A)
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
    if (e.type === 'bayonet' && FX.art('fx-star', k, e.x, e.y, e.a, 34, 1)) return done();   // 총검 섬광 = 디자인 별 번쩍 (EDDIE-65)
    if (e.type === 'boostSlash' && FX.art('fx-trail', k, e.x, e.y - 24, e.a, 96, e.al)) return done();   // 무적 베기 호 = 디자인 꼬리 호
    if (e.type === 'bayonet') {   // 총검 끝 흰 짧은 찌르기 섬광 14px — 그림이 없을 때만
      // 예비 도형 (그림이 없을 때만 — EDDIE-60): done
      ctx.globalAlpha = 1 - k; ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 3 * (1 - k) + 1; ctx.beginPath(); ctx.moveTo(e.x - Math.cos(e.a) * 4, e.y - Math.sin(e.a) * 4); ctx.lineTo(e.x + Math.cos(e.a) * 10, e.y + Math.sin(e.a) * 10); ctx.stroke(); return done();
    }
    if (e.type === 'boostSlash') { ctx.globalAlpha = e.al * (1 - k); ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(e.x, e.y - 24, 44, 44 * .7, 0, e.a - 1.1, e.a + 1.1); ctx.stroke(); return done(); }   // 무적 중 치기 잔상
    if (e.type === 'casing') {   // 핀란드 탄피: 금색 3×1.6, 옆으로 튀어 0.4초에 바닥으로
      ctx.globalCompositeOperation = 'source-over'; const t = e.t, x = e.x + e.side * 40 * t, y = e.y - 30 * t + 220 * t * t; ctx.translate(x, Math.min(y, e.y + e.h0));
      const im = UI.img['extra/shell-casing'];
      if (im?.naturalWidth) { const cw = im.naturalWidth / 6, f = Math.floor(t / .04) % 6; ctx.drawImage(im, f * cw, 0, cw, im.naturalHeight, -12, -12, 24, 24); return done(); }   // 디자인 탄피 6칸·0.04초 반복 (EDDIE-65, 코드 네모 대신)
      // 예비 도형 (그림이 없을 때만 — EDDIE-60): casing
      ctx.rotate(t * 25); ctx.fillStyle = '#D9AE4F'; ctx.fillRect(-1.5, -.8, 3, 1.6); return done();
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
      if (!a.dead && !a.entering) damage(a, dmg, dx, dy, false, { finisher: false, link: true, skill: true, hitX, hitY, afterX: owner.x, afterY: owner.y, afterZone: owner,
        reactZone: G.zones.includes(owner) && !['trap', 'gather', 'corners', 'ring6'].includes(owner.k) ? owner : null });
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
    const [name0, count] = hasAct ? [act, SKILL_COMPONENTS.act] : hasProp ? [prop, 1] : seq || [art, 1], name = hasAct ? dirArt(name0, Math.atan2(dy, dx)).name : name0;   // 날아가는 act도 16방향 (EDDIE-77)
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
      const swedish = e.key === 'sweden';
      // 디자인 분신 그림(r69, 걷기 시트와 같은 10칸): 있으면 그 그림으로, 없을 때만 아래 색 덧칠(예비)
      { const gname = stageArt(swedish ? 'sweden-1' : 'colombia-2', 'ghost'), gi = UI.img[gname], n = gi?.naturalWidth ? Math.round(gi.naturalWidth / gi.naturalHeight) : 0, cell = e.folder === 'walk' ? e.cell : e.cell * 2;
        if (n && cell < n && UI.cellSprite(gname, n, cell, e.x, e.y, 60 * 128 / 112, { flip: e.flip, alpha: .8 }) !== false) { drawProp(swedish ? 'sweden-1' : 'colombia-2', e.x + (e.flip ? -12 : 12), e.y, 22, e.flip ? Math.PI : 0, .72, false); return; } }
      // 예비 도형 (그림이 없을 때만 — EDDIE-60): 분신 색 덧칠 (그림이 없을 때만)
      cloneCanvas ||= mkCv(96, 82);
      const g = cloneCanvas.getContext('2d');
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
  // ── 원소 반응 (게임 1 EDDIE-17 · GDD 0-26 2 · element-reaction.draft.md) — 게임 2: 상대 장수에게 (2026-12-08 G1 가져오기) ──
  // 스킬이 맞히면 표식 {원소, 붙인 장수·스킬, 3초} → 다른 스킬에 맞으면 반응 1번 후 표식 지움 · 같은 장수의 같은 스킬이면 3초 새로 고침
  // 반응 뒤 0.5초는 표식 안 붙음 · 기본 공격은 표식·반응 없음 · 구조물엔 표식 없음
  // 반응 피해 = 스킬 기본 30 × 배율 × 0.3 — 게임 2 스킬 피해 한도(스킬 한 번 = 상대 한 명에게 30 × 배율) 안에서만 들어가요 (반응을 일으킨 스킬 몫)
  const EREACT = { MARK: 3, GAP: .5, MUL: .3, R: 70, WHIRL: 1.5, WHIRL_TICK: .5, CHAIN: 3, CHAIN_R: 160, STUN: .4, PUSH: 40, NAME: .8, STOP: .1, SHAKE: 4, MERGE: .6, NAMES: 2 };
  const REACT_EL = { firewhirl: 'fire', shock: 'lightning', steam: 'water', freeze: 'ice', sandstorm: 'earth', radiant: 'gold' };   // 반응 색·고리 원소 (원소 폭발은 맞힌 원소)
  const REACT_COL = { fire: '#FF9A55', wind: '#A6F0D2', lightning: '#FFE65C', water: '#7CD3FF', ice: '#CFF2FF', earth: '#E2B47A', gold: '#FFD56B', nature: '#9BE07A' };
  function reactKind(e1, e2) {   // 정하는 순서: 같은 원소 → 금빛 → 표 → 나머지 원소 폭발
    if (e1 === e2) return 'burst';
    if (e1 === 'gold' || e2 === 'gold') return 'radiant';
    const has = (x, ys) => (e1 === x && ys.includes(e2)) || (e2 === x && ys.includes(e1));
    if (has('fire', ['wind'])) return 'firewhirl';
    if (has('lightning', ['water', 'ice', 'fire', 'earth'])) return 'shock';
    if (has('fire', ['ice', 'water'])) return 'steam';
    if (has('water', ['ice', 'wind'])) return 'freeze';
    if (has('wind', ['earth'])) return 'sandstorm';
    return 'burst';
  }
  function elemMark(a) {
    if (a.type !== 'hero') return;   // 게임 2: 장수만 (구조물 제외)
    const src = activeSkill, id = src?.id, n = Number(id?.at(-1)), caster = src?.hero ?? G.hero;
    if (!id || !caster || !id.startsWith(caster.country.key + '-') || (n !== 1 && n !== 2)) return;
    if ((a.reactGap ?? -1) > cleanTime) return;   // 반응 간격 0.5초
    const el = skillElement(id), m = a.elMark;
    if (G.reactLog && G.reactLog.length < 400) G.reactLog.push([+cleanTime.toFixed(2), a.country?.key ?? '?', n, m && m.until > cleanTime ? m.n : 0, Math.round(a.x), Math.round(a.y)]);   // 점검용
    if (m && m.until > cleanTime) {
      if (m.n === n && m.by === caster) { m.until = cleanTime + EREACT.MARK; return; }
      a.elMark = null; a.reactGap = cleanTime + EREACT.GAP;
      elemReact(reactKind(m.el, el), a, el);
      return;
    }
    if (!a.dead && a.hp > 0) a.elMark = { el, n, by: caster, until: cleanTime + EREACT.MARK };
  }
  // 포르투갈2 물방울 탄 (게임 1 EDDIE-79 ②): 다른 스킬 표식이 붙은 상대를 먼저 노려요 — 나는 방향 ±SEEK.ARC 안 · SEEK.R 안이면 살짝 휘어요. 속도·피해는 그대로
  const SEEK = { R: 240, ARC: Math.PI / 3, TURN: 5 };
  function seekMarked(s, dt) {
    const v = Math.hypot(s.vx, s.vy); if (!v) return;
    const owner = s.owner ?? s.source?.hero ?? G.hero;
    const ok = a => a && !a.dead && a.type === 'hero' && a.team !== owner.team && a.elMark && a.elMark.until > cleanTime && !(a.elMark.n === s.skillN && a.elMark.by === owner);
    if (!ok(s.seek)) {
      s.seek = null; let best = SEEK.R;
      for (const a of G.fighters) { if (!ok(a)) continue; const dx = a.x - s.x, dy = a.y - s.y, d = Math.hypot(dx, dy);
        if (d < best && (dx * s.vx + dy * s.vy) / (d * v || 1) > Math.cos(SEEK.ARC)) { best = d; s.seek = a; } }
      if (!s.seek) return;
    }
    const want = Math.atan2(s.seek.y - s.y, s.seek.x - s.x), cur = Math.atan2(s.vy, s.vx), turn = Math.atan2(Math.sin(want - cur), Math.cos(want - cur));
    const a = cur + clamp(turn, -SEEK.TURN * dt, SEEK.TURN * dt); s.vx = Math.cos(a) * v; s.vy = Math.sin(a) * v;
  }
  function reactHit(b, d, fx, fy) {   // 반응 피해: 상태 피해처럼(넉백·스킬 연출 없이) — 반응이 반응을 부르지 않아요 · 스킬 피해 한도 안에서
    if (b.dead || b.entering) return;
    const dx = b.x - fx, dy = b.y - fy, l = Math.hypot(dx, dy) || 1;
    damage(b, d, dx / l, dy / l, false, { skill: true, status: true, react: true });
  }
  function reactArea(x, y, r, d, caster = activeSkill?.hero ?? G.hero) { for (const b of targetsOf(caster)) if (!b.dead && Math.hypot(b.x - x, b.y - y) < r + b.r * .5) reactHit(b, d, x, y); }
  function elemReact(kind, a, el) {
    const src = activeSkill, caster = src?.hero ?? G.hero;
    const d = DUEL.BASE.skill * caster.st.F * (src?.itemAtk ?? atkMul()) * EREACT.MUL;
    const rel = REACT_EL[kind] || el, x = a.x, y = a.y;
    G.run.reacts = (G.run.reacts || 0) + 1;
    (G.reactFx ||= []).push({ kind, el: rel, x, y, a, t: 0, life: kind === 'firewhirl' ? EREACT.WHIRL : .45, r: kind === 'freeze' ? 40 : kind === 'sandstorm' ? 55 : EREACT.R });
    {   // 반응 이름: 같은 반응이 0.6초 안에 또 나면 하나로 합쳐 '×N', 화면에는 최대 2개
      const L = (G.reactNames ||= []), same = L.find(e => e.key === 'react.' + kind && e.t < EREACT.MERGE);
      if (same) { same.n++; same.t = Math.min(same.t, .12); same.a = a; same.x = x; same.y = y; }
      else { L.push({ key: 'react.' + kind, col: REACT_COL[rel], x, y, a, t: 0, n: 1 }); while (L.length > EREACT.NAMES) L.shift(); }
    }
    feelStop(a, EREACT.STOP);   // 반응 멈칫도 맞은 장수만
    if (!reduceMotion) for (let i = 0; i < 8; i++) { const an = i / 8 * Math.PI * 2; addElemParticle(rel, x, y, Math.cos(an) * 90, Math.sin(an) * 54); }   // 디자인 입자 그림 particle-<원소>
    AUDIO.play('impSmash');
    if (kind === 'burst' || kind === 'steam' || kind === 'radiant') reactArea(x, y, EREACT.R, d, caster);   // 작은 원 폭발 70
    else reactHit(a, d, x - 1, y);
    if (kind === 'radiant' && !reduceMotion) for (let i = 0; i < 10; i++) addElemParticle('gold', x + (Math.random() - .5) * 60, y + (Math.random() - .5) * 30, (Math.random() - .5) * 40, -30 - Math.random() * 50);   // 금빛 가루
    if (kind === 'firewhirl') G.reactZones = [...(G.reactZones || []), { x, y, t: 0, tick: 0, d: d / (EREACT.WHIRL / EREACT.WHIRL_TICK), src, caster }];   // 둘레 70 · 1.5초 동안 반응 피해 한 번만큼 더
    if (kind === 'shock') {   // 가까운 상대 3명으로 번쩍 옮김 (표식·반응 간격은 안 건드림)
      const near = targetsOf(caster).filter(b => b !== a && b.type === 'hero' && !b.dead && Math.hypot(b.x - x, b.y - y) < EREACT.CHAIN_R).sort((p, q) => Math.hypot(p.x - x, p.y - y) - Math.hypot(q.x - x, q.y - y)).slice(0, EREACT.CHAIN);
      G.reactFx.at(-1).chain = near.map(b => [b.x, b.y]);
      for (const b of near) reactHit(b, d, x, y);
    }
    if (kind === 'freeze' && !a.dead) reactStatus(a, 'stun', EREACT.STUN);
    if (kind === 'sandstorm' && !a.dead) {   // 밀림 40 (시전한 장수 반대쪽)
      const dx = a.x - caster.x, dy = a.y - caster.y, l = Math.hypot(dx, dy) || 1, dist = EREACT.PUSH;
      a.skillKnock = { x: dx / l, y: dy / l, distance: dist, duration: 2 * dist / SKILL_HIT.speed, age: 0 }; a.kb = null;
    }
  }
  function reactStatus(a, kind, time) {   // '맞은 뒤' 공통: 0.5초 같은 종류 면역 · 이미 걸려 있으면 긴 쪽 하나만
    const slot = (a.statuses ??= Object.create(null))[kind] ??= { left: 0, immune: 0, power: 0, elapsed: 0, tick: 0, zonePower: 0 };
    if (slot.immune > 0) return;
    if (slot.left > 0) { slot.left = Math.max(slot.left, time); return; }
    slot.id = null; slot.art = null; slot.elapsed = 0; slot.tick = 0; slot.power = 0; slot.span = slot.left = time; slot.artLeft = STATUS.ART_MIN; slot.zone = null;
  }
  function updateReacts(dt, combat = true) {
    for (const e of G.reactFx || []) e.t += dt;
    G.reactFx = (G.reactFx || []).filter(e => e.t < e.life);
    for (const e of G.reactNames || []) { e.t += dt; if (e.a && !e.a.dead) { e.x = e.a.x; e.y = e.a.y; } }
    G.reactNames = (G.reactNames || []).filter(e => e.t < EREACT.NAME);
    for (const z of G.reactZones || []) {
      z.t += dt; z.tick += dt;
      while (z.tick >= EREACT.WHIRL_TICK - 1e-9 && z.t <= EREACT.WHIRL + 1e-9) {
        z.tick -= EREACT.WHIRL_TICK;
        if (combat && !z.caster?.dead) withFighter(z.caster, () => withSkill(z.src, () => reactArea(z.x, z.y, EREACT.R, z.d, z.caster)));
      }
    }
    G.reactZones = (G.reactZones || []).filter(z => z.t < EREACT.WHIRL);
    for (const a of G.fighters || []) if (a.elMark && (a.elMark.until <= cleanTime || a.dead)) a.elMark = null;
  }
  // 반응 그림 (게임 1 디자인 c83ff1e, EDDIE-80): react-<종류> 6칸 384 · 가산 · 원소 폭발(burst)은 흰빛 → 원소 색으로 물들여요
  //   표식 react-mark-a(불·물·번개·바람)·b(얼음·대지·금빛·자연) 4칸 384 · 감전 줄 react-shock-chain 6칸
  const REACT_MARK = { fire: ['a', 0], water: ['a', 1], lightning: ['a', 2], wind: ['a', 3], ice: ['b', 0], earth: ['b', 1], gold: ['b', 2], nature: ['b', 3] };
  const reactTints = new Map();
  function reactTinted(name, col) {   // 흰 그림 × 원소 색 (알파는 그대로)
    const key = name + col; if (reactTints.has(key)) return reactTints.get(key);
    const im = UI.img[name]; if (!im?.naturalWidth) return null;
    const cv = mkCv(im.naturalWidth, im.naturalHeight), c = cv.getContext('2d');
    c.drawImage(im, 0, 0); c.globalCompositeOperation = 'multiply'; c.fillStyle = col; c.fillRect(0, 0, cv.width, cv.height);
    c.globalCompositeOperation = 'destination-in'; c.drawImage(im, 0, 0);
    reactTints.set(key, cv); return cv;
  }
  function reactFrame(e) {   // 6칸: 회오리(1.5초)는 생김 0·1 → 2·3 반복 → 끝 0.3초에 4·5, 나머지는 수명 동안 한 번
    if (e.kind !== 'firewhirl') return Math.min(5, Math.floor(e.t / e.life * 6));
    if (e.t < .3) return Math.floor(e.t / .15);
    if (e.t > e.life - .3) return Math.min(5, 4 + Math.floor((e.t - (e.life - .3)) / .15));
    return 2 + Math.floor(e.t / .12) % 2;
  }
  function drawReactsGround() {   // 바닥: 표식 — 그림이 아직 안 왔으면 아무것도 안 그려요
    for (const a of G.fighters || []) if (!a.dead && a.elMark && !a.covered) {
      const el = a.elMark.el, alpha = .9 * Math.min(1, (a.elMark.until - cleanTime) / .4), r = 22 * ACTOR_SCALE, mk = REACT_MARK[el], name = mk && 'extra/react-mark-' + mk[0];
      if (mk && UI.img[name]?.naturalWidth) R3D.decal(R3D.cellTex(name, null, 4, mk[1]), a.x, a.y, 2 * r * 384 / 308, 2 * r * 384 / 155, { alpha, order: 92, effect: true });
    }
  }
  function drawReactsTop(at) {   // 위: 반응 터짐 그림 · 감전 줄 (그림이 없으면 안 그려요)
    for (const e of G.reactFx || []) {
      const name = 'extra/react-' + e.kind, base = UI.img[name];
      if (base?.naturalWidth) at(e.x, e.y, () => {
        const im = e.kind === 'burst' ? reactTinted(name, REACT_COL[e.el] || '#ffffff') || base : base, cw = im.width / 6 || base.naturalWidth / 6;
        const low = e.kind === 'firewhirl' || e.kind === 'freeze' || e.kind === 'sandstorm', size = Math.max(120, 2 * e.r / .78), cy = e.y - (low ? 8 : 22);
        const fadeOut = e.kind === 'firewhirl' ? 1 : Math.min(1, (e.life - e.t) / .12);
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = fadeOut;
        ctx.drawImage(im, reactFrame(e) * cw, 0, cw, cw, e.x - size / 2, cy - size / 2, size, size); ctx.restore();
      });
      if (e.chain && e.t < .3) at(e.x, e.y, () => {
        const ch = UI.img['extra/react-shock-chain']; if (!ch?.naturalWidth) return;
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        const cw = ch.naturalWidth / 6, f = Math.min(5, Math.floor(e.t / .05));
        for (const [bx, by] of e.chain) { const L = Math.hypot(bx - e.x, by - e.y); if (L < 4) continue;
          const w = L * 384 / 342, h = Math.min(70, Math.max(36, L * .3));
          ctx.save(); ctx.translate((e.x + bx) / 2, (e.y + by) / 2 - 22); ctx.rotate(Math.atan2(by - e.y, bx - e.x));
          ctx.drawImage(ch, f * cw, 0, cw, ch.naturalHeight, -w / 2, -h / 2, w, h); ctx.restore(); }
        ctx.restore();
      });
    }
  }
  // 반응 이름 큰 글씨 0.8초 — 체력 막대 위에서 외침과 다른 반응 이름을 피해요
  function drawReactNames() {
    const L = G.reactNames; if (!L?.length || G.scene !== 'play') return;
    const fb = fieldBox, HUD_B = hudBottom() + 8 / U, FL = fb.x, FR = fb.x + fb.w * fb.s, taken = [...shoutBoxes];   // 외침 말풍선 모두 피해요 (B2-013)
    for (const e of [...L].reverse()) {   // 새것 먼저 자리 잡기
      const k = e.t / EREACT.NAME, ps = R3D.proj(e.x, e.y).s, q = G.dbgField(e.x, e.y), sx = q.x, foot = q.y, sc = ps * fb.s;
      const sz = clamp(22 * sc, 15, 26) * (k < .12 ? .7 + k / .12 * .3 : 1), txt = t_(e.key) + (e.n > 1 ? ' ×' + e.n : '');
      ctx.save(); ctx.font = `900 ${sz}px system-ui,-apple-system,"Segoe UI",Roboto,"Noto Sans",sans-serif`;
      const w = Math.min(ctx.measureText(txt).width, VW * .6) + 10, hgt = sz + 6, cx = clamp(sx, Math.max(0, FL) + w / 2 + 6, Math.min(VW, FR) - w / 2 - 6);
      let cy = foot - (58 + Math.min(1, k * 4) * 10) * sc;
      const box = y => ({ x0: cx - w / 2, x1: cx + w / 2, y0: y - hgt * .75, y1: y + hgt * .35 });
      const bars = headBars.filter(b => box(cy).x0 < b.x1 && box(cy).x1 > b.x0 && Math.abs(cy - b.cy) < 70 / U);
      if (bars.length) cy = Math.min(cy, ...bars.map(b => b.y0 - hgt * .35 - 4 / U));
      const avoid = [...taken, ...headBars];
      for (const b of [...avoid].sort((a, b) => b.y0 - a.y0)) if (intersects(box(cy), b)) cy = b.y0 - hgt * .35 - 2 / U;
      if (box(cy).y0 < HUD_B) {
        cy = Math.max(HUD_B, foot + 24 * sc) + hgt * .75;
        for (const b of [...avoid].sort((a, b) => a.y1 - b.y1)) if (intersects(box(cy), b)) cy = b.y1 + hgt * .75 + 2 / U;
      }
      if (box(cy).y1 > VH - 8 / U) { ctx.restore(); continue; }
      taken.push(box(cy));
      ctx.globalAlpha = k > .75 ? (1 - k) / .25 : 1; ctx.textAlign = 'center';
      ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(10,6,16,.9)'; ctx.strokeText(txt, cx, cy, VW * .6); ctx.fillStyle = e.col; ctx.fillText(txt, cx, cy, VW * .6); ctx.restore();
    }
  }
  function pullHitReaction(a, zone, dx, dy) {
    if (REACT_Q || jumpDodge(a, true)) return;
    const seen = zone.reactPull ??= new WeakSet();
    if (seen.has(a)) return;
    const el = skillElement(zone.source.id);
    if (!startReact(a, { ...DUEL.reactDefault.drag, kind: 'drag', el }, dx, dy)) return;
    seen.add(a);
    a.reactSrc = zone.source;
    a.reactElement = { el, at: G.combatT };
  }
  function skillHitReaction(a, source, nx, ny, o) {
    if (skillCasting(a) || fighterProtected(a)) return;
    const zone = o.reactZone;
    const seen = zone ? (zone.reactHits ??= new Set()) : (source.reactHits ??= new WeakSet());
    const spec = reactSpecFor(source.id);
    if (!spec) return;
    const field = !!zone && !REACT_Q;
    const volley = !field && spec.kind === 'volley';
    if (seen.has(a) && !volley) {
      if (!field && a.react) a.reactRehit = G.combatT;
      return;
    }
    seen.add(a);
    if (field) Object.assign(spec, DUEL.reactDefault.recoil, { kind: 'recoil', dist: 0, height: 0, move: 0 });
    if (a.react) {
      if (!field) a.reactRehit = G.combatT;
      return;
    }
    const effect = AFTER_EFFECT[source.id];
    if (o.afterX != null && (effect?.inward || source.id === 'korea-2' || (!nx && !ny))) {
      nx = a.x - o.afterX;
      ny = a.y - o.afterY;
    }
    if (effect?.inward && !REACT_Q) { nx = -nx; ny = -ny; }
    if (volley) {
      spec.side = a.volleySide = -(a.volleySide || 1);
      if (spec.kneel && (source.last || o.reactFinal)) {
        spec.move = spec.time;
        spec.time += DUEL.reactRule.kneelTime;
      } else spec.kneel = false;
    }
    spec.el = skillElement(source.id);
    if (!startReact(a, spec, nx, ny)) return;
    a.reactSrc = source;
    a.react.deferred = o.deferKnock;
    a.reactElement = { el: spec.el, at: G.combatT };
    const strong = spec.kind === 'slam' || spec.kind === 'charge' || (!field && skillGrade(source.id) === 'big');
    if (!reduceMotion) G.hitstop = Math.max(G.hitstop || 0, strong ? DUEL.reactRule.strongHitstop : DUEL.reactRule.hitstop);
  }
  G.dbgReactLift = i => { const a = G.fighters?.[i]; return a ? reactLift(a) : 0; };   // 시험용: 반응으로 뜬 높이
  G.dbgHitReact = (i, spec, nx = 1, ny = 0) => {
    const a = G.fighters?.[i], kind = REACT_ALIASES[spec?.kind] || spec?.kind;
    if (!a || a.dead || skillCasting(a) || !REACT_KINDS.includes(kind)) return false;
    a.react = null;
    a.reactSrc = null;
    a.inv = 0;
    const opts = { ...DUEL.reactDefault[kind], ...spec, kind };
    if (kind === 'volley' && opts.kneel) { opts.move = opts.time; opts.time += DUEL.reactRule.kneelTime; }
    if (!startReact(a, opts, nx, ny)) return false;
    a.reactElement = { el: opts.el, at: G.combatT };
    return true;
  };
  G.dbgReact = (kind, el = 'fire') => { const me = G.fighters?.[0], a = G.fighters?.find(f => f.team !== me?.team && !f.dead); if (a) withFighter(me, () => withSkill({ id: me.country.key + '-2', hero: me }, () => elemReact(kind, a, el))); return !!a; };   // 점검용: 반응 하나 바로 터뜨리기
  function damage(a, dmg, nx, ny, heavy, o = {}) {
    if (a.dead || fighterProtected(a) || dmg <= 0) return;
    const sure = SKILL_SURE && o.skill && a.type === 'hero';   // 스킬은 장수에게 무조건 맞아요 — 점프·다른 층도 (무적만 빼고, 사용자 2026-12-14)
    if (o.skill && !sure && jumpDodge(a, groundSkill(activeSkill, o))) return;   // 점프 중엔 바닥 스킬 안 맞음 (GDD 3-1)
    if (o.skill && !sure && !skillLevelOk(a)) return;   // 층이 다르면 스킬 종류별로 (GDD 3-2)
    if (o.skill && a.type === 'hero' && a.guarding && !(a.guardBreak > 0) && a.dir) {   // 막기로 스킬도 막아요 — 바라보는 쪽 반원에서(스킬 쓴 장수 쪽) 오면 피해·반응 없음, 스킬 한 번에 막기 1번으로 셈(3번이면 막기 깨짐) (사용자 2026-12-14 "막기를 눌러도 스킬막아지게")
      const src = activeSkill, caster = src?.hero ?? o.owner;
      let fx = -nx, fy = -ny; if (caster && caster !== a) { const d = Math.hypot(a.x - caster.x, a.y - caster.y) || 1; fx = (a.x - caster.x) / d; fy = (a.y - caster.y) / d; }
      if (o.guardFrom) { fx = o.guardFrom.x; fy = o.guardFrom.y; }   // 타격 3초 나눔 틱: 첫 타격이 온 쪽으로 판단 (돌진해 지나간 뒤 시전자 자리가 바뀌어도 그대로)
      const gd = a.dbgGuardDir || a.dir;   // (시험용 dbgGuardDir: AI는 프레임마다 조준 쪽으로 몸을 돌려서, 시험에서 '등 돌리고 막기'를 고정할 때 써요)
      if (-(gd.x * fx + gd.y * fy) >= 0) {
        const seen = src ? (src.guarded ||= new Set()) : null;
        if (!seen?.has(a)) {
          seen?.add(a); a.blockFx = GUARD.fx; a.blockAt = G.combatT; a.blockN = (a.blockN || 0) + 1;
          if (a.blockN >= GUARD.breakAt) { a.blockN = 0; a.guardBreak = GUARD.breakT; a.guarding = false; }
          AUDIO.play('tink');
        }
        if (src) { const dealt = src.dealt ??= new Map(); if (!dealt.get(a)) dealt.set(a, 1e-6); }   // 막은 스킬은 '무조건 맞기' 끝 피해도 안 들어가요
        return;
      }
    }
    if (!o.tick && onLadder(a)) dropOffLadder(a);   // 사다리에서 맞으면 아래층으로 떨어져요 (맵-기준 3절)
    if (o.skill) skillSoundOnHit(activeSkill, o);   // 스킬별 효과음: 첫 피해 = 터짐 · 맞는 순간 (게임 1 EDDIE-92 ③)
    if (o.skill && !o.prep && activeSkill) activeSkill.firstHitAt ??= cleanTime;   // 첫 피해 시각 (조준 표시 남기는 끝 · 미국2 범위 원 사라짐)
    if (o.skill && !o.prep && activeSkill && G.stageFx) { const sf = G.stageFx.find(e => e.source === activeSkill && e.hit == null && !RAM_SHIP[e.id]); if (sf) sf.hit = cleanTime; }   // 첫 피해 = fx2 시작 (EDD2-20)
    if (o.skill && !o.status && activeSkill?.id && STAGED[activeSkill.id]) {   // 스킬 전용 파편 그림(체코1 r35)이 있으면 맞은 상대마다 한 번 (게임 1 EDDIE-47)
      const name = skillExtra(activeSkill.id, 'debris'), seen = activeSkill.debrisHit ||= new Set();
      if (UI.img[name]?.naturalWidth && !seen.has(a)) { seen.add(a); skillDebris(a.x, a.y, 3, [0, 1, 2, 3, 4, 5], Math.atan2(ny, nx), name); }
    }
    const main = o.main !== false;
    const owner = o.owner ?? activeSkill?.hero ?? G.hero;
    const id = o.skill && owner.country.key !== 'korea' && activeSkill?.id, effect = AFTER_EFFECT[id];
    const affectedPart = effect && (!effect.parts || effect.parts === o.afterPart);
    let crit = false;
    if (!o.tick) {   // 타격 3초 나눔 틱(2~6번째, o.tick)은 첫 타격 때 다 계산한 값 그대로 — 배율·카드·상한·AI 단계를 다시 안 곱해요 (총합 그대로)
    if (affectedPart && effect.damageMul) dmg *= effect.damageMul;
    // 덴마크 1의 한 번짜리 표식도 가장 큰 피해 증가율만 적용해요.
    const denmark = a.mark > 0 && !o.marking ? a.markX || 2 : 1;
    const vulnerability = Math.max(activeStatus(a, 'weaken')?.power ?? 0, activeStatus(a, 'mark')?.power ?? 0);
    dmg *= Math.max(1 + vulnerability, denmark);
    if (denmark > 1) a.mark = 0;
    // 새 카드 (2026-12-15): 치명타(치기·쏘기) · 처형(상대 체력 20% 이하) · 스킬 강화 — 스킬은 한 번 총합 상한을 먼저 맞춘 뒤 곱해요(상한에 깎이지 않게)
    let cardMul = 1;
    if (a.type === 'hero' && owner?.type === 'hero' && owner !== a && !o.reflect) {
      const E = ITEM_CARD.effects, basic = (o.melee || o.ranged) && !o.skill;
      if (basic && cardN(owner, 'crit') && (G.dbgCrit ?? Math.random()) < E.crit.chance * cardN(owner, 'crit')) { cardMul *= E.crit.mul; crit = true; }
      if ((basic || o.skill) && cardN(owner, 'exec') && a.hp <= a.maxHp * E.exec.hp) cardMul *= 1 + E.exec.rate * cardN(owner, 'exec');
      if (o.skill && cardN(owner, 'skillup')) cardMul *= 1 + E.skillup.rate * cardN(owner, 'skillup');
    }
    if (o.skill && activeSkill) {   // 스킬 한 번 = 상대 한 명에게 총합 30 × 순위 배율 (balance.md 1-4)
      dmg *= DUEL.skillScale[activeSkill.id] ?? 1;
      const caster = activeSkill.hero ?? owner, cap = DUEL.BASE.skill * caster.st.F * (activeSkill.itemAtk ?? 1);
      const dealt = activeSkill.dealt ??= new Map(), used = dealt.get(a) || 0;
      dmg = Math.min(dmg, cap - used);
      if (dmg <= 0) return;
      dealt.set(a, used + dmg);   // 타격 3초로 나눠도 상한에는 이 타격 몫 전부를 지금 셈 → '무조건 맞기' 끝 피해가 다시 안 들어가요
    }
    dmg *= cardMul;
    if (owner?.type === 'hero' && owner !== a && owner.ctrl === 'ai' && a.type === 'hero') dmg *= aiP(owner).dmg;   // AI 단계: 낮은 단계 AI는 덜 아프게
    if (crit) a.critPop = { n: Math.round(dmg), at: G.t };   // 치명타: 머리 위 큰 숫자 0.7초
    // 타격 3초 (위 HIT3, 게임 1 A판): 장수가 맞는 스킬 피해를 ticks번으로 나눠 every초마다 — 지금 1번 + 뒤로 5번. '무조건 맞기' 끝 피해(o.sure)·준비 그림 피해·상태 피해는 한 번에
    //   틱마다 다시 확인: 쓰러짐·무적(스킬 시전 무적 등 fighterProtected)이면 그 틱은 안 들어가요 · 막는 중이면 막혀요(막기 횟수는 스킬 한 번에 1번 — src.guarded) · 싸움이 끝나면 멈춰요
    //   다만 이 스킬에 넘어져 생긴 일어나기 무적(0.4초, a.inv)에 걸린 틱은 무적이 끝난 뒤에 넣어요 (총합 그대로 — 안 그러면 넘어뜨리는 스킬만 덜 아파요)
    if (HIT3.split && o.skill && !o.prep && !o.status && !o.sure && a.type === 'hero' && dmg > 0 && HIT3.ids.has(activeSkill?.id)) {
      const c0 = activeSkill.hero ?? owner, d0 = c0 && c0 !== a ? Math.hypot(a.x - c0.x, a.y - c0.y) || 1 : 0;
      const src = activeSkill, part = dmg / HIT3.ticks, ot = { ...o, tick: true, main: false, owner, guardFrom: d0 ? { x: (a.x - c0.x) / d0, y: (a.y - c0.y) / d0 } : { x: -nx, y: -ny } };
      const tick = (tries = 0) => {
        if (G.scene !== 'play' || G.run?.phase !== 'fight' || a.dead) return;
        if (a.inv > 0 && a.inv <= .6 && !(a.skillT > 0) && !castInvulnerable(a) && tries < 4) { withSkill(src, () => quietAfter(a.inv + .02, () => tick(tries + 1), 'hit3')); return; }
        withSkill(src, () => damage(a, part, nx, ny, false, ot));
      };
      for (let k = 1; k < HIT3.ticks; k++) quietAfter(k * HIT3.every, () => tick(), 'hit3');
      dmg = part;
    }
    }   // (!o.tick)
    if (G.dbgSkillLog && o.skill) G.dbgSkillLog.push([activeSkill?.id ?? owner.country.key, dmg, a.type]);   // 시험용 기록 (스킬 피해 재기)
    const hpBefore = a.hp;
    a.hp = Math.max(0, a.hp - dmg);
    if (a.type === 'hero' && a.hp < hpBefore) {
      a.hpTrail = Math.max(hpBefore, trailHealth(a, hpBefore)); a.hpTrailAt = G.t;
    }
    if (a.type === 'hero' && dmg > 0 && G.run) G.run.lastHurtT = G.run.roundT;
    if (a.type === 'hero' && dmg > 0 && owner && owner !== a) cardOnHit(a, owner, hpBefore - a.hp, o, nx, ny);   // 실제로 줄어든 체력만큼 (넘친 피해는 안 셈)   // 교착 화폐용: 마지막으로 장수가 다친 때
    if (a.type === 'structure') {
      damageStructure(a, nx, ny);
      return;
    }
    const heroSkillHit = o.skill && !o.status && !o.prep && activeSkill?.id && a.type === 'hero';
    const zone = o.reactZone;
    const quietTick = heroSkillHit && zone?.reactHits?.has(a) && !REACT_Q;
    if (!quietTick && !o.tick && o.skill && !o.prep && !o.react && activeSkill?.id && activeSkill.type !== 'dash' && !STAGED[activeSkill.id] && activeSkill.id !== 'korea-2' && activeSkill.id !== 'korea-1') {   // 끝 큰 터짐 (게임 1 EDDIE-53): 그 밖 스킬은 첫 맞는 순간
      const s = activeSkill, at = s.fx3At;
      if (!at) startFx3(s, a.x, a.y);
      else if (cleanTime >= s.sceneStart + (s.sceneFlight || 0) - .02) startFx3(s, at[0], at[1]);   // 연결체가 날아가는 길에 맞은 건 건너뛰어요
    }
    if (heroSkillHit && a.hp > 0 && !o.tick) skillHitReaction(a, activeSkill, nx, ny, o);   // 맞는 반응은 첫 타격에만 (타격 3초, 기획 [제안])
    if (!o.skill && a.react) a.reactRehit = G.combatT;
    if (!heroSkillHit && o.skill && !o.status && SKILL_MOTION[activeSkill?.id]) motionEnemyHit(a);
    if (o.comboStun && a.type === 'hero' && a.hp > 0) {   // 근거리 3타 기절: 다시 맞으면 처음부터 (더하지 않음) · 연속 기절 가능 (사용자 2026-12-13)
      const slot = (a.statuses ??= Object.create(null)).stun ??= { left: 0, immune: 0, power: 0, elapsed: 0, tick: 0, zonePower: 0 };
      const stunT = DUEL.comboStun + ITEM_CARD.effects.stun.add * cardN(owner, 'stun');   // 3타 기절 늘리기 카드: 1초 → 1.5초 (2장 2초)
      Object.assign(slot, { left: stunT, span: stunT, elapsed: 0, tick: 0, artLeft: STATUS.ART_MIN, immune: 0, id: 'combo', zone: null });
      a.moveDash = null;
    }
    if (a === myFighter() && !o.status && !quietTick && !o.tick) { G.hurtFlash = .15; G.hurtAt = cleanTime; }   // hurtAt: 게임 1 피격 빨간 테두리 그림
    const skillFlash = o.turtle || (o.skill && owner.country.key !== 'korea');
    // 타격 3초 나눔 틱(2~6번째, o.tick): 피해·맞는 소리만 — 흔들림·멈칫·원소 표식·맞음 섬광·튀김·밀기·상태는 첫 타격 때만 (게임 1 f309f3e9 사용자 "화면이 지금 머 심하게 흔들려;")
    if (o.tick && !o.status && !o.link) AUDIO.play('hit');
    if (!o.status && !o.tick) {
      if (o.skill && dmg > 0) {
        if (!heroSkillHit) reactToSkillHit(a, nx, ny, o);
        else if (!quietTick && !skillCasting(a)) setSand(a, activeSkill, o);
        elemMark(a);   // 원소 반응 (EDDIE-17)
        if (settings.flash && !quietTick && !o.turtle && !o.link) {
          sfx('alienImpact', a.x, a.y, .11, { owner, height: (a.type === 'boss' ? 50 : 22) + fighterLift(a),
            angle: Math.atan2(ny, nx), size: o.periodic ? 7 : a.type === 'boss' ? 16 : 10 });
        }
      }
      if (o.basicCannon && dmg > 0) a.basicCannonLiftT = .25;
      a.basicHit = !o.skill && !o.basicCannon;
      // 피격 실루엣 (리뷰 4): 흰 0.025초 → 몸 색 외곽선 0.07초 · 공격축으로 눌렸다 복원 0.1초
      if (id && dmg > 0 && !quietTick) {
        const effects = a.skillAfter ??= new Map();
        const dx = effect?.inward && o.afterX != null ? o.afterX - a.x : nx;
        effects.set(id, { start: cleanTime, flip: id === 'italy-1' && dx < 0, from: activeSkill });   // from = 정리용 (GDD 0-33)
      }
      a.skillFlash = skillFlash && !o.turtle && dmg > 0;
      a.flashKey = owner.country.key; a.flash = quietTick ? .025 : skillFlash ? .05 : .025; a.edgeT = quietTick ? 0 : .095; a.hitT = quietTick ? .025 : .1; a.hitAx = Math.abs(nx) >= Math.abs(ny) ? 'x' : 'y';
      // 넉백 (리뷰 2): 처음 0.04초는 쫓아오기를 15%로 눌러 실제로 밀려나요 → 35ms에 약 5px, 이후 3~4px 더
      const kb = a.type === 'boss' ? 60 : heavy ? 200 : o.gun ? 50 : 120;   // 총알은 2px만 밀렸다 돌아와요
      if (!o.skill && !a.react?.lock) {
        a.kb = { x: nx * kb, y: ny * kb }; a.stun = a.type === 'boss' ? 0.02 : 0.04;
      }
      if (!o.link && !heavy && !heroSkillHit) AUDIO.play('hit');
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
    if (dmg > 0 && a.hp > 0 && affectedPart && !o.tick && (!effect.legacy || effect.displayOnly)) {   // 나눔 틱은 상태(밀기·느림 등) 다시 안 걸어요
      const zone = effect.zone ? o.afterZone : null;
      if (!effect.zone || (zone && inStatusZone(a, zone))) {
        const dx = effect.inward && o.afterX != null ? o.afterX - a.x : nx;
        const dy = effect.inward && o.afterY != null ? o.afterY - a.y : ny;
        applyStatus(a, id, dx, dy, zone);
      }
    }
  }
  // 맞힐 때·맞을 때 카드 (사용자 2026-12-09): 흡혈 칼날(치기 15% 회복) · 얼음 화살(쏘기 0.3초 느려짐) · 가시 갑옷(쏘기로 맞으면 30% 돌려줌)
  function cardIce(a) {   // 얼음 화살: 0.6초 얼림(같은 상대 3초에 한 번) + 50% 느려짐 1.5초(맞을 때마다 다시 1.5초)
    const E = ITEM_CARD.effects.ice;
    if (G.combatT - (a.iceAt ?? -99) >= E.again) {
      a.iceAt = G.combatT;
      const slot = (a.statuses ??= Object.create(null)).stun ??= { left: 0, immune: 0, power: 0, elapsed: 0, tick: 0, zonePower: 0 };
      if (slot.left < E.freeze) Object.assign(slot, { left: E.freeze, span: E.freeze, elapsed: 0, tick: 0, artLeft: STATUS.ART_MIN, immune: 0, id: 'card-ice', zone: null });
      a.moveDash = null;
      (G.reactFx ||= []).push({ kind: 'freeze', el: 'ice', x: a.x, y: a.y, a, t: 0, life: .45, r: 40 });   // 얼어붙는 그림 (원소 반응 '얼음'과 같은 그림)
    }
    applyStatus(a, 'card-ice');
    const slow = a.statuses?.slow, E2 = AFTER_EFFECT['card-ice'];   // 이미 느려진 중이면 applyStatus는 시간을 안 늘려요 → 맞을 때마다 다시 1.5초
    if (slow && slow.left > 0 && !slow.zone && slow.power <= E2.power) Object.assign(slow, { id: 'card-ice', left: E2.time, span: E2.time, elapsed: 0, power: E2.power });
  }
  function cardOnHit(a, owner, dmg, o, nx, ny) {
    const E = ITEM_CARD.effects;
    if (o.melee && cardN(owner, 'drain') && owner.hp > 0) owner.hp = Math.min(owner.maxHp, owner.hp + dmg * E.drain.rate * cardN(owner, 'drain'));
    if (o.ranged && cardN(owner, 'ice') && a.hp > 0) cardIce(a);
    if (o.ranged && !o.reflect && cardN(a, 'thorns') && owner.type === 'hero' && owner.hp > 0)
      damage(owner, dmg * E.thorns.rate * cardN(a, 'thorns'), -nx, -ny, false, { owner: a, reflect: true, main: false });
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
      if (s.coin && G.run) { G.items.push({ spawn: G.run.roundT, ordinal: 2000 + s.coinN, x: s.x, y: s.y, cur: s.coin, drop: true }); s.coin = null; AUDIO.play('pickup'); }   // 숨은 화폐가 떨어져요 (주기 화폐 '최대 2개'와 따로)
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
    if (NO_COMMON_FX.has(activeSkill?.id)) return;   // 공통 입자 (NO_COMMON_FX, 게임 1)
    for (let i = 0; i < n && G.parts.length < 150; i++) {
      const a = dir + (fxRand() - .5) * 1.2, v = (90 + fxRand() * 70) * speedMul;
      G.parts.push({ x, y, h0, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: .08 + fxRand() * .06, t: -delay, color, s: 1.5 + fxRand() });
    }
  }
  function burst(x, y, color, n, sp) {
    if (NO_COMMON_FX.has(activeSkill?.id)) return;   // 공통 입자 (NO_COMMON_FX, 게임 1)
    for (let i = 0; i < n && G.parts.length < 150; i++) {
      const a = fxRand() * Math.PI * 2, v = sp * (.4 + fxRand() * .8);
      G.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: .25 + fxRand() * .1, t: 0, color, s: 1.5 + fxRand() * 1.2 });
    }
  }
  const fighterColor = f => f.team === 'A' ? '#8FDCCE' : '#FC9C8C';
  function startJump(h) {   // 쿨 없음 · 점프 중엔 바닥 스킬을 피해요 (GDD 3-1, 사용자 2026-12-09)
    const J = DUEL.jump;
    if (h.jumpT > 0 && cardN(h, 'djump') && !h.djumped && !(h.stun > 0) && !activeStatus(h, 'stun')) {   // 이단 점프 카드: 공중에서 한 번 더 (지금 높이에서 다시 떠올라요)
      h.jumpBase = jumpLift(h); h.djumped = true; h.jumpT = J.time;
      AUDIO.play('jump');   // 점프 = 게임 1 sfx/jump (디자인 12-17, 게임 1 07f59145)
      return;
    }
    if (h.jumpT > 0 || (h.jumpCd || 0) > 0 || h.stun > 0 || activeStatus(h, 'stun')) return;
    const dashing = h.moveDash || (h.dashAt != null && G.combatT - h.dashAt < DUEL.dash.time + DUEL.dash.jumpGrace);
    h.dashJump = dashing && h.dashDir ? { x: h.dashDir.x * DUEL.dash.jump / J.time, y: h.dashDir.y * DUEL.dash.jump / J.time } : null;   // 대시하면서 점프 = 대시 방향으로 멀리 (GDD 3-1)
    h.moveDash = null;
    h.jumpT = J.time; h.jumpCd = J.time + J.cooldown; h.jumpFrom = lvl(h);
    AUDIO.play('jump');   // 점프 = 게임 1 sfx/jump (디자인 12-17, 게임 1 07f59145) — 예전엔 휘두르기 'swing'
  }
  function landSlam(h) {   // 착지 충격 카드: 땅에 닿을 때 둘레 80에 피해 10 (장수만, 장수 몸 끝까지)
    const E = ITEM_CARD.effects.slam;
    for (const a of targetsOf(h)) {
      if (a.type !== 'hero') continue;
      const dx = a.x - h.x, dy = a.y - h.y, d = Math.hypot(dx, dy) || 1;
      if (d <= E.r + a.r * .5 && !(a.jumpT > 0)) damage(a, E.dmg * cardN(h, 'slam'), dx / d, dy / d, false, { owner: h, main: false });   // 같이 떠 있으면 안 맞아요
    }
    G.fx.push({ kind: 'groundRing', x: h.x, y: h.y, t: 0, life: .22 });
    if (shakeEnabled() && h.ctrl === 'local') G.shake = Math.max(G.shake, 1.5);
    AUDIO.play('impact');
  }
  function landOffLow(h) {   // 낮은 장애물 위에 내려앉으면 가장 가까운 가장자리로 밀어내요
    for (const s of G.structures) {
      if (s.dead || !lowStructure(s)) continue;
      const dx = h.x - s.x, dy = h.y - s.y, d = Math.hypot(dx, dy);
      if (d < s.r + h.r) { const ux = d ? dx / d : (h.dir?.x || 1), uy = d ? dy / d : (h.dir?.y || 0); h.x = s.x + ux * (s.r + h.r + .5); h.y = s.y + uy * (s.r + h.r + .5); }
    }
  }
  const jumpLift = f => { if (!(f.jumpT > 0)) return 0; const k = 1 - f.jumpT / DUEL.jump.time; return 4 * k * (1 - k) * DUEL.jump.height + (f.jumpBase || 0) * (1 - k); };   // 포물선: 꼭대기에서 머물지 않고 바로 떨어져요
  const PLAT_H = 44;
  const MAP3D_PARTS = ['ground', 'top', 'side', 'hall', 'statue', 'wd-top', 'wd-side', 'roof-top', 'hall-side', 'star-side', 'wd2-top', 'roof4-top', 'eave-side', 'roof-slope', 'body-side', 'stair', 'ladder', 'wd-wall', 'pillar-side', 'ledge', 'rail-side', 'eave-under', 'eave-tile', 'base-wall', 'top3', 'side3'];   // top3·side3 = 맨 위 3층 (디자인 floor4, 2026-12-13)   // + 계단·사다리 (디자인 2026-12-13)   // 층 상자 면 그림 (디자인 2026-12-12)
  const faceImg0 = (k, i) => { const n = DUEL.landmark?.faces?.[k]?.[i], key = G.run?.map?.key; if (!n || !key) return null; const base = n.split('@')[0], name = 'map3d/' + key + '-' + base; return UI.img[name]?.naturalWidth ? { name, crop: n.includes('@') ? +n.split('@')[1] : null } : null; };
  const faceImg = (k, i) => faceImg0(k, i) || (/^(top|side)3$/.test(DUEL.landmark?.faces?.[k]?.[i] || '') ? faceImg0(k - 1, i) : null);   // 3층 그림(<나라>-top3·side3)이 아직 없으면 2층 윗면·옆면 그림으로 (세운 그림 13곳, 디자인 그림 오기 전)
  // 3D 장수 모델 시범 (디자인 assets/model/<나라>.glb, TripoSR): 파일이 있으면 그 장수를 3D로 · ?model3d=0 이면 예전 그림
  const MODEL3D_OFF = !/[?&]model3d=1/.test(location.search);   // 장수는 2D 그림 (사용자 2026-12-12 "장수는 3D로 안 해요", GDD 3-3 A) — 3D 모델 코드·파일은 두고 꺼 둬요 (?model3d=1이면 켜짐)
  const useModel = h => !MODEL3D_OFF && R3D.hasModel(h.country.key);   // 디자인 3D 맵 재료 (g2-maps-3d 지시서)   // 진짜 3D 단 높이 (게임 단위, 장수 키의 약 2/3) — 사용자 2026-12-12 "입체로"
  const LANDMARK_LIFT = 0;   // 맵이 비스듬히 그린 그림이라 월대 윗면 자리에 그대로 그려요 (띄우면 지붕 위에 뜬 것처럼 보임 — 입체 맵에서 다시)
  const fighterLift = f => jumpLift(f) + (f.high ? LANDMARK_LIFT : 0) +
    Math.max(0, (activeStatus(f, 'lift')?.height || 0) - reactLift(f)) +
    (f.skillLiftT > 0 ? Math.sin(Math.PI * f.skillLiftT / SKILL_HIT.time) * SKILL_HIT.height : 0);

  // 콜롬비아1 가두기 (게임 1 2a14db1a 사용자 2026-12-12 "돔 안에 갇히게끔" — 게임 2는 1.5초, 기획 확정 2026-12-13): 스킬 자리 반지름 R(판정과 같은 반지름 = SKILL_SIZE 1.6·라운지 비율 포함) 원 안에 있던 상대는
  //   life초 동안 가장자리에서 막혀 못 나가요. 밖에서는 들어올 수 있어요. 시전자와 같은 층에 있는 상대만 (층이 다르면 안 갇히고, 갇힌 뒤 층이 바뀌어도 풀려요). 경계 = 디자인 룬 고리 그림(runeRing), 그림이 없으면 안 그려요
  const DOME = { life: 1.5, fade: .25, alpha: .85 };
  function keepInDome(a) {
    for (const d of G.domes) {
      if (G.combatT - d.t0 > d.life || a.team === d.team || a.dead || lvl(a) !== d.lvl) continue;
      const ex = a.x - d.x, ey = a.y - d.y, dist = Math.hypot(ex, ey) || 1, lim = d.r - (a.r || 0) * .5;
      if (dist < lim) { (a.domes ||= new Set()).add(d); continue; }
      if (a.domes?.has(d)) { a.x = d.x + ex / dist * lim; a.y = d.y + ey / dist * lim; }
    }
  }
  function drawDomes() {
    if (!G.domes?.length) return;
    G.domes = G.domes.filter(d => G.combatT - d.t0 <= d.life);
    for (const d of G.domes) runeRing(d.x, d.y, d.r, skillElement('colombia-1'), clamp((d.life - (G.combatT - d.t0)) / DOME.fade, 0, 1) * DOME.alpha);
  }
  function clampFighter(h) { clampFighter0(h); if (h.r != null && DUEL.landmark?.climb && !h.dash) keepOffArt(h);
    const L = DUEL.landmark;   // 3D 상징물 모델이 그 층에서 막는 덩어리 (디자인 tiers.json blocks: 조각상 받침·기둥·높은 난간) — 계단 위·1대1 옥상(roofClamp가 따로 막아요)은 빼요
    if (L?.blocks && h.r != null && !h.ramp && !roofOnly()) { const list = L.blocks[lvl(h)]; if (list?.length) slideOut(h, list, () => true); }
  }
  // 서 있는지 = 몸 둘레 기준 (사용자 2026-12-14 미국 맵 다섯가지 고쳐 ④): 몸 가운데 한 점만 보던 것 → 발밑 원(반지름 0.7r) 둘레 8점 중 하나라도 그 층 위면 서 있어요.
  //   반쯤 걸쳐 서 있다가 가운데가 넘는 순간 갑자기 떨어지던 것 — 이제 몸이 거의 다 나가야 떨어져요. 올라가기 판정은 그대로(가운데 점).
  const STAND_PTS = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [.71, .71], [.71, -.71], [-.71, .71], [-.71, -.71]];
  function standsOn(k, R, h) {
    const rr = (h.r || 0) * .7;
    return STAND_PTS.some(([a, b]) => { const x = h.x + a * rr, y = h.y + b * rr; return inLevel(k, x, y) || (R?.artSurface && inRect(R, x, y)); });
  }
  function clampFighter0(h) {
    const f = FIELD.floor;
    h.x = clamp(h.x, f.x0 + 12, f.x1 - 12);
    h.y = clamp(h.y, f.y0 + 22, f.y1);
    // 맵 v4 가운데 상징물 = 높은 단 (사용자 2026-12-12 "제안대로"): 네 방향 가운데 계단으로 걸어 오르거나 점프로 올라요.
    //   위에서는 어디로든 걸어 내려가요. 아래에서 계단 말고 다른 곳으로 들어가려 하면 가장 가까운 가장자리로 밀어내요
    const L = DUEL.landmark;
    if (G.domes?.length && h.type === 'hero') keepInDome(h);   // 콜롬비아1 가두기 (아래 DOME)
    const RF = roofOnly();
    if (RF) {   // 1대1 옥상 싸움 (맵-기준 6-5): 옥상 가장자리는 벽 — 걸어서·맞아 밀려서·돌진해도 못 나가요. 층은 늘 꼭대기 (계단·사다리·낙하 없음, 점프는 그대로)
      roofClamp(h, RF);
      if (h.r != null) { h.level = RF.k; h.high = true; h.ramp = h.lastRamp = null; }
      return;
    }
    if (h.r == null) return;   // 조준점 같은 점(몸 반지름 없음)은 바닥 안쪽으로만 — 단 밀어내기에서 NaN이 생기던 것 (AI 스킬 조준, 2026-12-12)
    if (!L) { h.high = false; return; }
    const inside = inLandmark(h.x, h.y);
    if (L.climb && h.dash) {   // 돌진 스킬 (사용자 2026-12-12 "돌진스킬 같은거 쓰면 건물 바로 올라갈 수 있게"): 단 벽에 막히지 않고, 지나는 자리 높이를 따라가요 — 끝난 자리 층에 착지
      h.level = topLevelAt(h.x, h.y); h.high = h.level > 0;
      return;
    }
    if (L.climb) {   // 진짜 3D 단 (사용자 2026-12-12 "점프해서 올라갈 수 있게"): 점프로 올라가요(계단이 있으면 걸어서도). 위에서 가장자리 밖으로 걸어 나가면 떨어져요
      { let rp = h.jumpT > 0 && !h.ramp ? null : rampAt(h); if (rp?.kind === 'ladder' && h.ramp !== rp && !wantsLadder(h, rp)) rp = null;   // 사다리는 방향 키를 눌러야 타요 (③)   // 계단·사다리 위: 아래층 높이에서 위층 높이로 이어져요 (점프로 들어선 건 빼고)
        if (rp) { h.ramp = h.lastRamp = rp; h.level = rp.from; h.high = rp.from > 0; return; }
        const lr = h.lastRamp;
        if (lr && L.model && !(h.jumpT > 0)) {   // 이어진 계단 (모델: 앞 가운데 계단이 층마다 바로 이어짐 — 미국처럼 사이에 디딜 판이 없는 곳): 한 계단 끝을 넘으면 붙어 있는 다음 계단으로
          const nx = rampsOf().find(r => r !== lr && (r.from === lr.to || r.to === lr.from) && h.x >= r.x0 - 2 && h.x <= r.x1 + 2 && h.y >= r.y0 - 2 && h.y <= r.y1 + 2);
          if (nx) { h.ramp = h.lastRamp = nx; h.level = nx.from; h.high = nx.from > 0; return; }
        }
        if (lr && lvl(h) === lr.from) {   // 계단·사다리 위쪽 끝을 막 넘었어요: 위층 안에 들어설 때까지(40 안) 위층 높이로 이어 걸어요 — 별 받침처럼 끝이 뾰족한 층도
          const span = lr.side === 's' || lr.side === 'n' ? h.x >= lr.x0 - 8 && h.x <= lr.x1 + 8 : h.y >= lr.y0 - 8 && h.y <= lr.y1 + 8;
          const past = lr.side === 's' ? lr.y0 - h.y : lr.side === 'n' ? h.y - lr.y1 : lr.side === 'w' ? h.x - lr.x1 : lr.x0 - h.x;
          if (span && past >= -2 && past < 40) {
            const solid = (x, y) => inLevel(lr.to, x, y) && (!L.shape || lr.to !== 1 || [[h.r, 0], [-h.r, 0], [0, h.r], [0, -h.r]].every(([dx, dy]) => inLevel(1, x + dx, y + dy)));
            if (past >= 0 && lr.to === 1 && L.shape) {   // 별 받침(뾰족한 끝)에 오르면: 받침 가운데 쪽으로 몸이 다 들어갈 때까지(최대 80) 옮겨 세워요 — 끝에서 바로 떨어지지 않게
              const cx = (L.x0 + L.x1) / 2, cy = (L.y0 + L.y1) / 2, d = Math.hypot(cx - h.x, cy - h.y) || 1;
              for (let i = 0; i <= 16; i++) { const x = h.x + (cx - h.x) * i * 5 / d, y = h.y + (cy - h.y) * i * 5 / d; if (solid(x, y)) { h.x = x; h.y = y; h.level = 1; h.high = true; h.ramp = h.lastRamp = null; return; } }
            } else if (inLevel(lr.to, h.x, h.y) || (lr.landingY != null && past > 0 && inLevel(lr.to, h.x, lr.landingY))) {
              if (!inLevel(lr.to, h.x, h.y)) h.y = lr.landingY;
              h.level = lr.to; h.high = true; h.ramp = h.lastRamp = null; return; }
            h.ramp = lr; h.level = lr.from; h.high = lr.from > 0; return;
          }
        }
        h.ramp = null; h.lastRamp = null;
      }
      const k = lvl(h);
      if (k >= 1) {   // 위층: 그 층 가장자리 밖으로 걸어 나가면 아래층으로 떨어져요 · 한 층 위는 점프로만 (한 번 점프에 한 층씩, 이단 점프 카드면 두 층)
        const R = rectOf(k);
        const N = rectOf(k + 1), intoNext = !!N && h.x > N.x0 && h.x < N.x1 && h.y > N.y0 - h.r;   // 바로 뒤가 다음 층이면 그쪽은 다음 층 벽 판정(점프로 올라감)
        if (L.artFit && k >= (L.artLevel || 2) && R && !intoNext && h.y < R.y0 && h.x > R.x0 && h.x < R.x1) h.y = R.y0 + .5;   // 지붕(건물 그림 위 층)은 뒤쪽이 막혀 있어요 — 옆이나 앞으로만 내려가요
        const from = h.jumpFrom ?? 0, canUp = h.jumpT > 0 && (from >= k || (h.djumped && from >= k - 1));
        if (N && canUp && inLevel(k + 1, h.x, h.y)) { h.level = k + 1; h.high = true; return; }   // 점프로 다음 층 안에 들어서면 (지금 층 밖이어도) 한 층 위
        if (!standsOn(k, R, h)) { h.level = Math.min(k - 1, topLevelAt(h.x, h.y)); h.high = h.level > 0; return; }
        h.level = k; h.high = true;
        if (N?.shape) {   // 둥근 다음 층(모델: 캐나다·이스라엘·이탈리아): 벽은 다각형 변 — 가장 가까운 변 바깥으로
          const inP = inPoly(N.shape, h.x, h.y), q = nearestOnPoly(N.shape, h.x, h.y);
          if (inP || q.d < h.r) {
            if (h.jumpT > 0 && (from >= k || (h.djumped && from >= k - 1))) { if (inP) h.level = k + 1; }
            else { const sg = inP ? -1 : 1; h.x = q.x + (h.x - q.x) / (q.d || 1) * sg * (h.r + .5); h.y = q.y + (h.y - q.y) / (q.d || 1) * sg * (h.r + .5); }
          }
        } else if (N && !N.artSurface && h.x > N.x0 - h.r && h.x < N.x1 + h.r && h.y > N.y0 - h.r && h.y < N.y1 + h.r) {
          if (h.jumpT > 0 && (from >= k || (h.djumped && from >= k - 1))) { if (inLevel(k + 1, h.x, h.y)) h.level = k + 1; } else pushOutOf(h, N);
        }
        return;
      }
      const near = L.shape ? (inPoly(L.shape, h.x, h.y) || nearestOnPoly(L.shape, h.x, h.y).d < h.r) : (h.x > L.x0 - h.r && h.x < L.x1 + h.r && h.y > L.y0 - h.r && h.y < L.y1 + h.r);
      if (!near) return;
      if (h.jumpT > 0 || (L.stairs.length && onStairs(h))) { if (inside) { h.high = true; h.level = 1; } return; }
      if (L.shape) { const inP = inPoly(L.shape, h.x, h.y), q = nearestOnPoly(L.shape, h.x, h.y), k = inP ? -1 : 1; h.x = q.x + (h.x - q.x) / (q.d || 1) * k * (h.r + .5); h.y = q.y + (h.y - q.y) / (q.d || 1) * k * (h.r + .5); }
      else pushOutOf(h, L);
      return;
    }
    if (h.high) {   // 위에서는 걸어 내려가도 되지만 건물 몸채(지붕·처마)에는 못 들어가요
      if (!inside) { h.high = false; return; }
      const B = L.body;
      if (B && h.x > B.x0 - h.r && h.x < B.x1 + h.r && h.y > B.y0 - h.r && h.y < B.y1 + h.r) pushOutOf(h, B);
      return;
    }
    if (L.shape) {   // 다각형: 안이거나 변에 몸 반지름보다 가까우면 가장 가까운 변 바깥으로
      const inP = inPoly(L.shape, h.x, h.y), q = nearestOnPoly(L.shape, h.x, h.y);
      if (inP || q.d < h.r) { const nx = (h.x - q.x) / (q.d || 1) * (inP ? -1 : 1), ny = (h.y - q.y) / (q.d || 1) * (inP ? -1 : 1); h.x = q.x + nx * (h.r + .5); h.y = q.y + ny * (h.r + .5); }
      return;
    }
    if (h.x > L.x0 - h.r && h.x < L.x1 + h.r && h.y > L.y0 - h.r && h.y < L.y1 + h.r) {
      if (L.climb && (h.jumpT > 0 || onStairs(h))) { if (inside) h.high = true; return; }
      const out = [[h.x - (L.x0 - h.r), 'x', L.x0 - h.r], [(L.x1 + h.r) - h.x, 'x', L.x1 + h.r], [h.y - (L.y0 - h.r), 'y', L.y0 - h.r], [(L.y1 + h.r) - h.y, 'y', L.y1 + h.r]]
        .sort((a, b) => a[0] - b[0])[0];
      h[out[1]] = out[2];
    }
  }
  // 월대 계단 (디자인 bands.json stairs, 2026-12-12): 계단 네모 안(조금 넓혀서)이면 걸어서 오르내려요
  function onStairs(h) {
    const pad = (h.r || 14) + 14;
    return DUEL.landmark.stairs.some(S => h.x > S.x0 - pad * .3 && h.x < S.x1 + pad * .3 && h.y > S.y0 - pad && h.y < S.y1 + pad);
  }
  function pushOutOf(h, B) {   // 네모 B에서 가장 가까운 가장자리로 밀어내요
    const F = FIELD.floor, inF = ([, k, v]) => k === 'x' ? v >= F.x0 + 12 && v <= F.x1 - 12 : v >= F.y0 + 22 && v <= F.y1;   // 바닥 밖(상징물 뒤 벽 띠)으로는 안 밀어요 — 뒤 틈에 끼어 안 보이던 것 막기 (맵-기준 2절 "상징물 뒤 틈은 막기", 2026-12-13)
    const all = [[h.x - (B.x0 - h.r), 'x', B.x0 - h.r], [(B.x1 + h.r) - h.x, 'x', B.x1 + h.r], [h.y - (B.y0 - h.r), 'y', B.y0 - h.r], [(B.y1 + h.r) - h.y, 'y', B.y1 + h.r]].sort((a, b) => a[0] - b[0]);
    const out = all.find(inF) || all[0];
    h[out[1]] = out[2];
  }
  const stairGates = (out = 40) => { const L = DUEL.landmark;   // 계단마다 [바깥 x, y, 안쪽 x, y] — 계단이 붙은 변 쪽으로
    return L.stairs.map(S => { const cx = (S.x0 + S.x1) / 2, cy = (S.y0 + S.y1) / 2, d = [[cy - L.y0, 0, -1], [L.y1 - cy, 0, 1], [cx - L.x0, -1, 0], [L.x1 - cx, 1, 0]].sort((a, b) => a[0] - b[0])[0];
      const ex = d[1] ? (d[1] < 0 ? L.x0 : L.x1) : cx, ey = d[2] ? (d[2] < 0 ? L.y0 : L.y1) : cy;
      return [ex + d[1] * out, ey + d[2] * out, ex - d[1] * out, ey - d[2] * out]; }); };
  // 맵 v4 가운데 상징물이 두 점 사이를 가리는지 (선분-네모 교차, Liang–Barsky)
  function landmarkOnLine(x, y, tx, ty, pad = 0, L = DUEL.landmark) {
    if (!L) return false;
    if (L.shape) { const P = L.shape; if (inPoly(P, x, y) || inPoly(P, tx, ty)) return true; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if (segCross(x, y, tx, ty, P[j].x, P[j].y, P[i].x, P[i].y)) return true; return false; }
    let t0 = 0, t1 = 1; const dx = tx - x, dy = ty - y;
    for (const [p, q] of [[-dx, x - (L.x0 - pad)], [dx, (L.x1 + pad) - x], [-dy, y - (L.y0 - pad)], [dy, (L.y1 + pad) - y]]) {
      if (p === 0) { if (q < 0) return false; continue; }
      const r = q / p;
      if (p < 0) { if (r > t1) return false; if (r > t0) t0 = r; } else { if (r < t0) return false; if (r < t1) t1 = r; }
    }
    return t0 <= t1;
  }
  // 다각형 상징물 (미국 별 받침, 디자인 shape): 점이 안에 있는지 · 가장 가까운 변 위 점
  function inPoly(P, x, y) { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a.y > y) !== (b.y > y) && x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x) c = !c; } return c; }
  function nearestOnPoly(P, x, y) { let best = null, bd = Infinity; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[j], b = P[i], vx = b.x - a.x, vy = b.y - a.y, t = clamp(((x - a.x) * vx + (y - a.y) * vy) / (vx * vx + vy * vy || 1), 0, 1), px = a.x + vx * t, py = a.y + vy * t, d = Math.hypot(x - px, y - py); if (d < bd) { bd = d; best = { x: px, y: py, d }; } } return best; }
  function segCross(ax, ay, bx, by, cx, cy, dx, dy) { const d = (bx - ax) * (dy - cy) - (by - ay) * (dx - cx); if (!d) return false; const t = ((cx - ax) * (dy - cy) - (cy - ay) * (dx - cx)) / d, u = ((cx - ax) * (by - ay) - (cy - ay) * (bx - ax)) / d; return t >= 0 && t <= 1 && u >= 0 && u <= 1; }
  const inLandmark = (x, y) => { const L = DUEL.landmark; if (!L) return false; if (L.shape) return inPoly(L.shape, x, y); return x > L.x0 && x < L.x1 && y > L.y0 && y < L.y1; };
  const lvl = f => f.level || (f.high ? 1 : 0);   // 0 = 바닥 · 1 = 단 · 2 = 건물 위
  // 계단·사다리 (맵-기준 3절, 사용자 2026-12-13 "계단 만들자"·"사다리도 만들어"): 위층(to) 가장자리 바깥, 아래층(from) 위에 붙은 네모.
  //   side = 붙은 변(s 앞·n 뒤·w 왼·e 오른) · 계단: 걸어서 오르내림(높이는 위치 따라 이어짐) · 사다리: 느리게(0.35배), 타는 동안 치기·스킬 못 함, 맞으면 떨어짐
  //   자리: 1층 네 변 가운데 계단(뒤가 바닥 밖이면 빼요) · 한국은 앞 가운데 계단이 지붕 전까지 이어짐 · 사다리는 층마다 2개(앞면 왼쪽·오른쪽 모서리 근처, 좌우 대칭)
  //   디자인 bands-v4.json에 stairs·ladders 값이 오면 그걸 써요 (지금은 기준서 자리로 코드가 만들어요)
  const rampCache = new WeakMap();
  function rampsOf() {
    const L = DUEL.landmark; if (!L?.climb) return [];
    if (rampCache.has(L)) return rampCache.get(L);
    const top = L.up?.find(R => R.artSurface);
    const out = L.ramps?.length ? [...L.ramps] : [];
    const W = FIELD.W, H = FIELD.H, F = FIELD.floor, sw = W * .08, sd = H * .07, lw = 46, ld = 34, key = L.mapKey;
    const roofLvl = k => L.faces?.[k]?.[3] === 'roof';
    const stair = (R, from, to, side, w, d) => {
      const cx = (R.x0 + R.x1) / 2, cy = (R.y0 + R.y1) / 2;
      const r = side === 's' ? { x0: cx - w / 2, x1: cx + w / 2, y0: R.y1, y1: R.y1 + d } : side === 'n' ? { x0: cx - w / 2, x1: cx + w / 2, y0: R.y0 - d, y1: R.y0 }
        : side === 'w' ? { x0: R.x0 - d, x1: R.x0, y0: cy - w / 2, y1: cy + w / 2 } : { x0: R.x1, x1: R.x1 + d, y0: cy - w / 2, y1: cy + w / 2 };
      return { kind: 'stair', from, to, side, ...r };
    };
    const inFloor = r => r.x0 >= F.x0 + 12 && r.x1 <= F.x1 - 12 && r.y0 >= F.y0 + 22 && r.y1 <= F.y1;
    if (!L.ramps?.length && !L.shape) for (const side of ['s', 'n', 'w', 'e']) {   // 1층 네 변 가운데 (바닥이 모자라면 남는 만큼 짧게, 40 미만이면 빼요) — 별 받침(미국) 같은 다각형 1층은 계단 그림·자리 정해지면
      const room = side === 's' ? F.y1 - L.y1 : side === 'n' ? L.y0 - (F.y0 + 22) : side === 'w' ? L.x0 - (F.x0 + 12) : (F.x1 - 12) - L.x1, d = Math.min(sd, room - 10);
      if (d >= 40) { const r = stair(L, 0, 1, side, sw, d); if (inFloor(r)) out.push(r); }
    }
    for (let k = 2; !L.ramps?.length && k <= maxLvl(); k++) {
      const R = rectOf(k), P = rectOf(k - 1); if (!R || !P || roofLvl(k)) continue;
      if (key === 'korea') { const gap = P.y1 - R.y1; if (gap - 14 >= 24) out.push(stair(R, k - 1, k, 's', sw * .8, gap - 14)); }   // 한국: 앞 가운데 답도 계단이 위로 이어짐 (앞에 디딜 자리 14)
    }
    for (let k = 1; !L.ramps?.length && k <= maxLvl(); k++) {   // 사다리: 앞면 왼쪽·오른쪽 모서리 근처 (좌우 대칭)
      const R = rectOf(k), P = k > 1 ? rectOf(k - 1) : F; if (!R || R.artSurface || roofLvl(k) || (k === 1 && L.shape)) continue;
      const onP = r => k === 2 && L.shape ? [[r.x0, r.y0], [r.x1, r.y0], [r.x0, r.y1], [r.x1, r.y1]].every(([x, y]) => inPoly(L.shape, x, y)) : true;   // 별 받침 위 사다리는 받침 안에만
      const dx = (R.x1 - R.x0) * .1, a = { kind: 'ladder', from: k - 1, to: k, side: 's', x0: R.x0 + dx - lw / 2, x1: R.x0 + dx + lw / 2, y0: R.y1, y1: R.y1 + ld }, b = { kind: 'ladder', from: k - 1, to: k, side: 's', x0: R.x1 - dx - lw / 2, x1: R.x1 - dx + lw / 2, y0: R.y1, y1: R.y1 + ld };   // 앞면 양쪽 모서리 근처 (옆면은 카메라에서 거의 안 보여서 앞면으로, 좌우 대칭)
      for (const r of [a, b]) if (r.x0 >= P.x0 + (k > 1 ? 0 : 12) && r.x1 <= P.x1 - (k > 1 ? 0 : 12) && r.y0 >= P.y0 + (k > 1 ? 0 : 22) && r.y1 <= P.y1 && onP(r)) out.push(r);
    }
    if (top) for (const x of top.ladders) {
      const lane = top.lanes.find(q => x > q.x0 && x < q.x1);
      const half = Math.min(lw / 2, x - lane.x0, lane.x1 - x) - .5;
      out.push({ kind: 'ladder', from: top.from, to: top.from + 1, side: 's', x0: x - half, x1: x + half,
        y0: top.y1, y1: top.y1 + ld, landingY: (top.y0 + top.y1) / 2 });
    }
    rampCache.set(L, out); return out;
  }
  const rampT = (r, h) => clamp(r.side === 's' ? (r.y1 - h.y) / (r.y1 - r.y0) : r.side === 'n' ? (h.y - r.y0) / (r.y1 - r.y0) : r.side === 'w' ? (h.x - r.x0) / (r.x1 - r.x0) : (r.x1 - h.x) / (r.x1 - r.x0), 0, 1);   // 1 = 위층 가장자리
  const rampLift = (r, h) => levelLift(r.from) + (levelLift(r.to) - levelLift(r.from)) * rampT(r, h);
  const rampAt = h => { const k = lvl(h); return rampsOf().find(r => (k === r.from || k === r.to) && h.x >= r.x0 && h.x <= r.x1 && h.y >= r.y0 && h.y <= r.y1) || null; };
  const onLadder = h => h.ramp?.kind === 'ladder';
  // 사다리 (사용자 2026-12-14 미국 맵 다섯가지 고쳐 ③): 그냥 지나가면 안 타고, 사다리 쪽(오르는 방향 · 위에서는 내려가는 방향)으로 이동 키를 누를 때만 타요. AI도 같은 규칙(입구 → 위층 안쪽으로 걸어가니 그대로 타요)
  const ladderUp = r => r.side === 's' ? { x: 0, y: -1 } : r.side === 'n' ? { x: 0, y: 1 } : r.side === 'w' ? { x: 1, y: 0 } : { x: -1, y: 0 };
  function wantsLadder(h, r) {
    const mx = h.cmd?.mx || 0, my = h.cmd?.my || 0, l = Math.hypot(mx, my); if (!l) return false;
    const u = ladderUp(r), dot = (mx * u.x + my * u.y) / l;
    const need = h.ctrl === 'local' ? .5 : .05;   // AI는 길찾기로 사다리 입구에 비스듬히 와도 타요(사다리 쪽으로 조금이라도 가면)
    return lvl(h) === r.from ? dot > need : dot < -need;
  }
  const rampEnds = r => { const cx = (r.x0 + r.x1) / 2, cy = (r.y0 + r.y1) / 2;   // AI 길찾기: 바깥 입구 · 위층 안쪽 도착점
    return r.side === 's' ? { out: { x: cx, y: r.y1 + 14 }, in: { x: cx, y: r.landingY ?? r.y0 - 24 } } : r.side === 'n' ? { out: { x: cx, y: r.y0 - 14 }, in: { x: cx, y: r.y1 + 24 } }
      : r.side === 'w' ? { out: { x: r.x0 - 14, y: cy }, in: { x: r.x1 + 24, y: cy } } : { out: { x: r.x1 + 14, y: cy }, in: { x: r.x0 - 24, y: cy } }; };
  function dropOffLadder(h) {   // 사다리에서 맞으면 아래층으로 떨어져요 (사다리 바깥으로 살짝)
    const r = h.ramp; if (!r || r.kind !== 'ladder') return;
    if (r.side === 'w') h.x = r.x0 - h.r - 2; else if (r.side === 'e') h.x = r.x1 + h.r + 2; else if (r.side === 's') h.y = r.y1 + h.r + 2; else h.y = r.y0 - h.r - 2;
    h.level = r.from; h.high = r.from > 0; h.ramp = null; h.lastRamp = null;
  }
  G.dbgRamps = () => rampsOf();   // 시험용
  G.dbgTop = (x, y) => topLevelAt(x, y);   // 시험용: 그 자리 맨 위 층
  G.dbgZoneC = () => zoneC();   // 시험용: 점령 구역 가운데
  G.dbgInZone = f => inZone(f);   // 시험용
  G.dbgArt = () => { try { const A = DUEL.landmark?.artBody; return A && { k: A.k, rects: A.rects, top: rectOf(maxLvl()) && { ...rectOf(maxLvl()) }, max: maxLvl() }; } catch (e) { return String(e); } };   // 시험용
  const groundAt = (x, y) => DUEL.landmark?.climb ? levelLift(topLevelAt(x, y)) : 0;   // 그 자리 맨 위 층 높이 — 장애물·화폐가 지붕·월대 위에 서요 (층 상자 면 그림, 2026-12-12)   // 그 자리 바닥 높이 (단 위 = PLAT_H) — 장애물·화폐를 단 위에도 놓아요
  const inBody = (x, y) => { const B = DUEL.landmark?.body; return !!B && x > B.x0 && x < B.x1 && y > B.y0 && y < B.y1; };
  // 여러 층 (사용자 2026-12-12 "한국은 층이 5개"): 1층 = 받침(DUEL.landmark, 별 모양 포함) · 2층부터 = landmark.up[k - 2] 네모 — 안쪽으로 겹겹이
  const maxLvl = () => { const L = DUEL.landmark; return L?.climb ? 1 + (L.up?.length || 0) : 0; };
  const rectOf = k => { const L = DUEL.landmark; return !L ? null : k === 1 ? L : L.up?.[k - 2] || null; };
  const inRect = (R, x, y) => x > R.x0 && x < R.x1 && y > R.y0 && y < R.y1;
  const inLevel = (k, x, y) => {
    if (k <= 0) return true;
    if (k === 1) return inLandmark(x, y);
    const R = rectOf(k);
    return !!R && inRect(R, x, y) && (!R.shape || inPoly(R.shape, x, y)) && (!R.artSurface || R.lanes.some(lane => x > lane.x0 && x < lane.x1));   // 둥근 층(모델)은 다각형 안
  };
  function loungeScale(x, y, k, radius) {
    if (!k || radius <= 0 || roofOnly()) return 1;   // 1대1 옥상 싸움: 옥상 가장자리는 벽이라 범위를 줄이지 않아요 — 가장자리를 찍어도 제 크기로 나가요 (예전엔 판 끝에 가까울수록 줄어 끝에선 0 = 취소)
    const floor = rectOf(k), upper = rectOf(k + 1);
    const lane = floor.artSurface ? floor.lanes.find(q => inRect(q, x, y)) || floor : floor;
    let fit = Math.min(x - lane.x0, lane.x1 - x, y - lane.y0, lane.y1 - y);
    if (floor.shape) {
      const edge = nearestOnPoly(floor.shape, x, y);
      fit = Math.min(fit, Math.hypot(x - edge.x, y - edge.y));
    }
    const walls = upper?.artSurface ? DUEL.landmark.artBody.rects : upper ? [upper] : [];
    for (const wall of walls) fit = Math.min(fit, Math.hypot(Math.max(wall.x0 - x, 0, x - wall.x1), Math.max(wall.y0 - y, 0, y - wall.y1)));
    return clamp(fit * .96 / radius, 0, 1);
  }
  const topLevelAt = (x, y) => { for (let k = maxLvl(); k >= 1; k--) if (inLevel(k, x, y)) return k; return 0; };
  // 옥상 싸움 (맵-기준 6-5, 사용자 2026-12-15 "1대1만 옥상만으로" · "2대2나 3대3은 옥상에서 시작으로" · "적용"):
  //   1대1 = 맵 정가운데 옥상 판(디자인 roof1v1: 13.6×7.33 → 약 1170×630, 이탈리아만 타원) 안에서만 싸워요 — 가장자리 전체가 벽, 모델이 막는 조각(blocks)도 벽
  //   팀전 = 꼭대기 판 전체가 옥상 — 거기서 시작만 하고 떨어질 수 있어요. 점령 원은 모든 모드에서 옥상 전체를 덮고 켜져요 (zoneC)
  //   ?roof=0 이면 예전처럼 (시험·비교용)
  const ROOF_ON = new URLSearchParams(location.search).get('roof') !== '0', ROOF_START = 130;
  function roofOf() {
    const L = DUEL.landmark, r = G.run; if (!ROOF_ON || !L?.climb || !r) return null;
    const solo = r.size === 1, land = !!r.land3d, id = (solo ? 's' : 't') + (land ? 1 : 0);
    if (L.fightRoofId === id) return L.fightRoof;
    const k = maxLvl(), T = rectOf(k), D = DUEL.roof1v1, key = r.map?.key, own = (solo || L.model) && D.maps.includes(key);   // 모델 층이면 팀전도 같은 옥상 자리(맵 정가운데 빈 판)에서 시작·원
    const cx = FIELD.W / 2, cy = FIELD.H / 2, hw = D.w * D.unit / 2, hh = D.h * D.unit / 2;
    const R = own ? { x0: Math.max(T.x0, cx - hw), y0: Math.max(T.y0, cy - hh), x1: Math.min(T.x1, cx + hw), y1: Math.min(T.y1, cy + hh) } : { x0: T.x0, y0: T.y0, x1: T.x1, y1: T.y1 };
    R.k = k; R.solo = solo; R.w = R.x1 - R.x0; R.h = R.y1 - R.y0; R.cx = (R.x0 + R.x1) / 2; R.cy = (R.y0 + R.y1) / 2;
    R.ellipse = own && land && D.ellipse.includes(key);
    R.blocks = own && solo && land ? (D.blocks[key] || []).map(([a, b, c, d]) => ({ x0: R.x0 + a * R.w, y0: R.y0 + b * R.h, x1: R.x0 + c * R.w, y1: R.y0 + d * R.h })) : [];
    L.fightRoofId = id; return L.fightRoof = R;
  }
  const roofOnly = () => { const R = roofOf(); return R?.solo ? R : null; };
  function roofClamp(h, R) {   // 옥상 안으로 (몸 반지름만큼 안쪽) — 반지름 없는 점(조준점)은 가장자리까지만, 막는 조각은 안 봐요
    const r = h.r || 0, a = R.w / 2 - r, b = R.h / 2 - r;
    if (R.ellipse) { const dx = h.x - R.cx, dy = h.y - R.cy, q = Math.hypot(dx / a, dy / b); if (q > 1) { h.x = R.cx + dx / q; h.y = R.cy + dy / q; } }
    else { h.x = clamp(h.x, R.x0 + r, R.x1 - r); h.y = clamp(h.y, R.y0 + r, R.y1 - r); }
    if (h.r == null || !R.blocks.length) return h;
    slideOut(h, R.blocks, (x, y) => R.ellipse ? Math.hypot((x - R.cx) / a, (y - R.cy) / b) <= 1 : x >= R.x0 + r && x <= R.x1 - r && y >= R.y0 + r && y <= R.y1 - r);
    return h;
  }
  // 막는 조각(모델의 난간·성벽·받침)에서 빼내기: 닿으면 ① 바로 앞 자리에서 미끄러지듯 한 축만 되돌리고 ② 옮겨 놓인 것(순간이동·시작·돌진 끝)이면 가장 가까운 빈 자리로
  //   조각이 붙어 있어서 '가장 가까운 변으로 밀기'만 하면 옆 조각 안으로 들어가 왔다 갔다 해요 (리투아니아 옥상 뒤쪽 가운데). inside = 옮겨도 되는 자리인지
  function slideOut(h, blocks, inside) {
    const r = h.r, touch = (x, y) => blocks.some(B => x > B.x0 - r && x < B.x1 + r && y > B.y0 - r && y < B.y1 + r);
    if (touch(h.x, h.y)) {
      const px = h.freeX, py = h.freeY;
      if (px != null && Math.hypot(h.x - px, h.y - py) < 90 && inside(px, py) && !touch(px, py)) {
        if (!touch(h.x, py)) h.y = py; else if (!touch(px, h.y)) h.x = px; else { h.x = px; h.y = py; }
      } else {
        let best = null, bd = Infinity;
        const tryAt = (x, y) => { const d = Math.hypot(x - h.x, y - h.y); if (d < bd && inside(x, y) && !touch(x, y)) { bd = d; best = [x, y]; } };
        for (const B of blocks) if (h.x > B.x0 - r && h.x < B.x1 + r && h.y > B.y0 - r && h.y < B.y1 + r) { tryAt(B.x0 - r, h.y); tryAt(B.x1 + r, h.y); tryAt(h.x, B.y0 - r); tryAt(h.x, B.y1 + r); }
        for (let rad = 8; !best && rad <= 320; rad += 8) for (let i = 0; i < 16; i++) tryAt(h.x + Math.cos(i * Math.PI / 8) * rad, h.y + Math.sin(i * Math.PI / 8) * rad);
        if (best) { h.x = best[0]; h.y = best[1]; }
      }
    }
    h.freeX = h.x; h.freeY = h.y;
  }
  G.dbgRoof = () => roofOf();   // 시험용
  const levelLift = k => { if (k <= 0) return 0; const L = DUEL.landmark, R = k === 1 ? null : rectOf(k), def = k === 1 ? L?.h1Def !== false : !R || R.hhDef; return R?.artSurface ? R.lift : (k === 1 ? (L?.h1 ?? .5) : (R?.hh ?? k * .5)) * 2 * PLAT_H * (def ? DUEL.LEVEL_H ?? 1 : 1); };   // × DUEL.LEVEL_H (기획 2026-12-13 "맵 높낮이가 너무 낮아" → 2배 시안)   // 층 높이 = 장수 키 배수 × 88 (1층 0.5 = 44)
  const shotBlocked = (sl, x, y) => sl < maxLvl() && inLevel(sl + 1, x, y);   // 탄은 한 층 위 단 벽에 막혀요

  function updateFighter(dt, frozen = false) {
    const h = G.hero;
    // 장수
    if (h.ctrl === 'local') readLocalCmd(h, frozen);
    const cmd = h.cmd, acts = cmd.acts;
    if (frozen) return;
    cmd.acts = [];
    if (h.react?.lock) { cmd.mx = cmd.my = 0; cmd.melee = cmd.ranged = false; acts.length = 0; }   // 맞는 반응 중(밀림·공중·누움·일어남)엔 아무 조작도 못 해요 (AI도)
    const stunnedNow = h.stun > 0 || activeStatus(h, 'stun');   // 기절 중엔 스킬·대시 못 씀 (GDD 3절)
    for (const a of acts) {
      if (stunnedNow && (a.k === 'skill' || a.k === 'dash')) continue;
      if (onLadder(h) && a.k === 'skill') continue;   // 사다리 타는 동안 스킬 못 써요 (맵-기준 3절)
      if (a.k === 'skill') {
        const uses = sLeft(a.n);
        useSkill(a.n, a.target);
        if (sLeft(a.n) < uses) { h.lastSkill = G.run.activeT; h.revealT = CLOAK_REVEAL; }
      }
      else if (a.k === 'invuln') useInvuln();
      else if (a.k === 'dash') startMoveDash(h, a.x, a.y);
      else if (a.k === 'jump') startJump(h);
    }
    h.dashCd = Math.max(0, h.dashCd - dt);
    { const max = dashMax(h); if ((h.dashCharges ?? max) < max) { h.dashRefill = (h.dashRefill || 0) + dt; if (h.dashRefill >= DUEL.dash.recharge) { h.dashRefill = 0; h.dashCharges++; if (h.ctrl === 'local') AUDIO.play('dashReady'); } } else h.dashRefill = 0; }   // 빈 대시 칸은 4초마다 1칸
    if (h.jumpT > 0) { h.jumpT = Math.max(0, h.jumpT - dt); if (!h.jumpT) { G.fx.push({ kind: 'groundRing', x: h.x, y: h.y, t: 0, life: .16 }); landOffLow(h); h.djumped = false; h.jumpBase = 0; if (cardN(h, 'slam')) landSlam(h); } }
    if (h.jumpCd > 0) h.jumpCd = Math.max(0, h.jumpCd - dt);
    {   // 단 위 높이: 올라설 땐 빠르게, 떨어질 땐 중력처럼 (그림은 R3D 실제 높이로)
      const want = liftFor(h), cur = h.platLift || 0;
      if (h.ramp || (h.rampLiftT > 0)) { h.platLift = want; h.rampLiftT = h.ramp ? .25 : Math.max(0, (h.rampLiftT || 0) - dt); }   // 계단·사다리: 위치 높이 그대로 (내려와 막 벗어난 순간도)
      else if (lvl(h) >= 2 && cur > PLAT_H * 1.5 && Math.abs(cur - want) < 80) h.platLift = want;   // 지붕 위에서 걸으면 지붕 높이를 그대로 따라가요 (떨어짐·착지 고리 없이)
      else if (cur < want) h.platLift = Math.min(want, cur + PLAT_H / .1 * (DUEL.LEVEL_H ?? 1) * dt);
      else if (cur > want) { h.fallV = (h.fallV || 0) + 1400 * dt; h.platLift = Math.max(want, cur - h.fallV * dt); if (h.platLift === want) { h.fallV = 0; G.fx.push({ kind: 'groundRing', x: h.x, y: h.y, t: 0, life: .2 }); } }
    }
    if (h.cloakT > 0) h.cloakT -= dt;
    if (h.revealT > 0) h.revealT -= dt;
    const slow = h.statuses.slow;
    const slowPower = Math.max(activeStatus(h, 'slow')?.power ?? 0, slow?.zonePower ?? 0);
    const stopped = h.react?.lock || h.stun > 0 || activeStatus(h, 'stun') || activeStatus(h, 'lift');
    if (h.hitStun > 0) h.hitStun = Math.max(0, h.hitStun - dt);
    if (h.hitPose && (h.hitPose.t += dt) >= h.hitPose.dur) h.hitPose = null;
    stepReact(h, dt);
    if (h.blockFx > 0) h.blockFx -= dt;
    if (h.guardBreak > 0) h.guardBreak -= dt;
    if (h.blockN && G.combatT - (h.blockAt ?? 0) > GUARD.reset) h.blockN = 0;
    {   // 막기: 같은 층 80 안 상대 반대쪽으로 이동 입력이면 상대를 바라본 채 뒷걸음 + 막기
      h.guarding = false;
      const l = Math.hypot(cmd.mx, cmd.my);
      if (l > .3 && !(h.guardBreak > 0) && !h.dash && !h.moveDash && !(h.jumpT > 0) && !skillCasting(h)) {
        const casting = a => skillCasting(a) || (a.heroSkill && G.combatT - a.heroSkill.start < GUARD.skillWindow);   // 스킬 쓰는 중(쓴 뒤 3초)인 상대는 거리·층과 상관없이 막아요 (사용자 2026-12-14 "막기를 눌러도 스킬막아지게")
        const foe = targetsOf(h).filter(a => a.type === 'hero' && !a.dead && (lvl(a) === lvl(h) || casting(a))).map(a => [a, Math.hypot(a.x - h.x, a.y - h.y)]).sort((p, q) => (casting(q[0]) - casting(p[0])) || p[1] - q[1])[0];
        if (foe && (foe[1] < GUARD.range || casting(foe[0])) && foe[1] > 0) {
          const fx = (foe[0].x - h.x) / foe[1], fy = (foe[0].y - h.y) / foe[1];
          if (-(cmd.mx * fx + cmd.my * fy) / l >= GUARD.cone) { h.guarding = true; h.dir = { x: fx, y: fy }; }
        }
      }
      if (cmd.guard && !(h.guardBreak > 0) && !h.dash && !h.moveDash && !skillCasting(h)) {   // E 키·방패 버튼: 거리·층과 상관없이 가장 가까운 상대 쪽을 보고 막아요 · 막는 동안 이동 50%(GUARD.back) (기획 [제안] 2026-12-14)
        const foe = targetsOf(h).filter(a => a.type === 'hero' && !a.dead).map(a => [a, Math.hypot(a.x - h.x, a.y - h.y)]).sort((p, q) => p[1] - q[1])[0];
        h.guarding = true; if (foe && foe[1] > 0) h.dir = { x: (foe[0].x - h.x) / foe[1], y: (foe[0].y - h.y) / foe[1] };
      }
      if (h.dbgGuardDir && !(h.guardBreak > 0)) { h.guarding = true; h.dir = h.dbgGuardDir; }   // 시험용: 막기 자세 고정
    }
    if (h.kb) { moveFighter(h, h.kb.x * Math.min(dt, h.kb.t), h.kb.y * Math.min(dt, h.kb.t)); clampFighter(h); h.kb.t -= dt; if (h.kb.t <= 0) h.kb = null; }   // 치기 넉백
    const rooted = h.hitStun > 0 || h.fernRootUntil > G.combatT || h.root > 0 || activeStatus(h, 'root') ||
      activeStatus(h, 'stagger') || activeStatus(h, 'flinch');
    const fear = activeStatus(h, 'fear');
    const sealed = activeStatus(h, 'seal');
    h.moving = !!(cmd.mx || cmd.my);
    if (h.dashJump && !(h.jumpT > 0)) h.dashJump = null;
    if (h.dashJump && !stopped) {   // 대시 점프: 떠 있는 동안 대시 방향으로 날아가요 (낮은 장애물은 넘고, 단 벽은 점프라 올라가요)
      moveFighter(h, h.dashJump.x * dt, h.dashJump.y * dt);
      h.moving = true;
    } else if (h.moveDash && !stopped && !rooted) {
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
    } else if (!stopped && !rooted && h.moving && !h.dash && h.cast?.k !== 'turtle' && h.cast?.k !== 'cannon') {
      h.mvK = Math.min(1, (h.mvK || 0) + dt / MOVE_FEEL.start); h.lastMv = { x: cmd.mx, y: cmd.my };   // 출발 0.06초 (GDD 3-3 B)
      const swingMul = (h.swing ? (h.swing.t < SWING.wind + SWING.strike ? MOVE_FEEL.swing : MOVE_FEEL.follow) : 1) * (h.guarding ? GUARD.back : 1);   // 치기 휘두르는 동안 30% · 마무리 65%
      const spd = h.st.speed * heroSpd() * (1 - slowPower) * (h.skillKnock ? .15 : 1) * h.mvK * swingMul * (onLadder(h) ? .35 : 1), hx0 = h.x, hy0 = h.y; moveFighter(h, cmd.mx * spd * dt, cmd.my * spd * dt, true); h.walkT += dt;   // 사다리: 느리게 (맵-기준 3절)
      const d = Math.hypot(cmd.mx, cmd.my); if (!h.guarding) h.dir = { x: cmd.mx / d, y: cmd.my / d };   // 막기 중엔 상대를 바라본 채 뒷걸음
      if (onLadder(h)) h.dir = ladderUp(h.ramp);   // 사다리 위: 내려올 때도 사다리(벽) 쪽을 보고 매달려요 (③)
      clampFighter(h);
      if (h.ctrl === 'local' && moveTo) { if (Math.hypot(h.x - hx0, h.y - hy0) < spd * dt * .2) { if ((moveTo.stuck += dt) > .15) moveTo = null; } else moveTo.stuck = 0; }   // 벽에 막히면 멈춰요
    }
    else if (!stopped && !rooted && !h.moving && h.mvK > 0 && h.lastMv && !h.dash && !h.moveDash) {   // 멈춤 0.045초: 손을 떼도 살짝 미끄러지며 서요
      h.mvK = Math.max(0, h.mvK - dt / MOVE_FEEL.stop);
      const spd = h.st.speed * heroSpd() * (1 - slowPower) * h.mvK; moveFighter(h, h.lastMv.x * spd * dt, h.lastMv.y * spd * dt, true); clampFighter(h);
    }
    clampFighter(h);
    if (localStick(h)) { const l = Math.hypot(rstick.x, rstick.y); h.dir = { x: rstick.x / l, y: rstick.y / l }; }   // 오른쪽 손잡이를 밀면 조준 쪽을 봐요
    if (h.rangedT > 0) h.rangedT -= dt;
    updateThrow(h, dt); updateBow(h, dt); if (h.handEmpty && !h.throwM && (h.rangedCd <= 0 || h.swing)) h.handEmpty = false;   // 쿨타임이 끝나면 무기가 다시 손에
    // 몸은 가는 방향을 봐요 — 내 장수는 커서를 따라 돌지 않아요 (사용자 2026-12-13 "바라보는 방향으로 때려야": 화면을 멀리 옮겨도 커서 쪽으로 몸이 돌지 않게) · AI는 조준 자리 쪽
    if (hasCmdAim(h) && h.ctrl !== 'local') {
      const { riderX: x = h.x, riderY: y = h.y } = h.skillBattery?.mount() ?? {};
      const ay = h.ctrl === 'local' && mouse.y !== mouse.gy ? cmd.aimY - 24 : cmd.aimY;
      const dx = cmd.aimX - x, dy = ay - (h.ctrl === 'local' ? y - 24 : y), d = Math.hypot(dx, dy);
      if (d > 6) h.dir = { x: dx / d, y: dy / d };
    }
    h.castTail = castingNow(h) ? CAST_TAIL : Math.max(0, (h.castTail || 0) - dt);   // 스킬 무적 꼬리: 시전 중엔 가득, 끝나면 1초 동안 줄어요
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
    const mel = cmd.melee && !h.guarding && !onLadder(h), rng = cmd.ranged && !h.guarding && !onLadder(h) && rangedOpen(h);   // 사다리 위: 치기·쏘기 못 해요   // 원거리 카드 전엔 쏘기 없음 · 막는 동안 치기·쏘기 못 해요
    if (cmd.ranged && !rng && h.ctrl === 'local' && !h.rangedHint) { h.rangedHint = true; notice(t_('duel.rangedLocked'), 'ranged', 4); }   // 라운드마다 한 번 안내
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
      if (z.slow && z.source?.hero.team !== h.team && skillLevelOk(h, z.source) && inStatusZone(h, z)) {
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
        if (s.seekMark) seekMarked(s, dt);   // 포르투갈2: 표식 붙은 상대 쪽으로 살짝 휘어요 (게임 1 SEEK)
        // 부메랑은 목표에서 바깥쪽 판정을 마친 다음 돌아와요 (사용자 2026-12-14 모두 제안대로)
        if (s.turnX != null && !s.back && s.age + 1e-9 >= s.turnAt) {
          s.back = true; s.hits.clear(); s.dmg = s.dmgBack;
          const ex = owner.x - s.x, ey = owner.y - s.y, distance = Math.hypot(ex, ey) || 1;
          s.vx = ex / distance * TEMP.SHOT_SPEED * 1.05;
          s.vy = ey / distance * TEMP.SHOT_SPEED * 1.05;
        }
        const step = s.turnX != null && !s.back ? Math.min(dt, s.turnAt - s.age)
          : s.lob != null || s.stick != null ? Math.min(dt, s.life) : dt;
        const dx = s.vx * step, dy = s.vy * step;
        if (s.lob == null && !s.basic && s.source?.impactLevel == null && s.life > 0 && DUEL.landmark?.climb && shotBlocked(s.lvl ?? lvl(owner), s.x + dx, s.y + dy)) { s.life = 0; return; }   // 위에서 쏜 탄도 건물 몸채에는 막혀요   // 맵 v4 높은 단: 아래에서 쏜 탄은 단 벽에 막혀요 (위에서 쏜 탄·던져 올리는 탄은 넘어가요)
        if (!s.skill && !s.noHit && s.life > 0 && s.pierced) {
          const radius = s.hits ? s.radius ?? (s.kind === 'quake' ? QUAKE.radius : 8) : 6;
          const targets = targetsOf(owner)
            .filter(a => !a.dead && !fighterProtected(a) && !s.pierced.has(a) && !s.hits?.has(a) && !s.group?.has(a))
            .map(a => ({ a, t: circleContact(s.x, s.y, dx, dy, a, radius) }))
            .filter(contact => Number.isFinite(contact.t))
            .sort((a, b) => a.t - b.t);
          const speed = Math.hypot(s.vx, s.vy) || 1;
          for (const { a } of targets) {
            damage(a, s.dmg, s.vx / speed, s.vy / speed, s.kind === 'quake', { owner, ranged: true });
            s.group?.add(a);   // 부채꼴: 한 상대는 한 갈래만
            if (a.type === 'hero') elemShotFx(a.x, a.y - 22, 0, 22, 'hit', owner);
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
            const heroT = enemy && !s.hits?.has(enemy) && !s.group?.has(enemy) ? circleContact(s.x, s.y, dx, dy, enemy, radius) : Infinity;
            const speed = Math.hypot(s.vx, s.vy) || 1;
            if (heroT < t) {
              damage(enemy, s.dmg, s.vx / speed, s.vy / speed, s.kind === 'quake', { owner, ranged: true });
              s.hits?.add(enemy); s.group?.add(enemy);
            }
            if (heroT >= t || s.hits || s.pierce > 0) {
              damage(wall, s.dmg, s.vx / speed, s.vy / speed, false, { owner });
            }
            s.life = 0;
            return;
          }
        }
        s.x += dx; s.y += dy; s.life -= dt; s.age += step;
        if (s.turnX != null && !s.back && s.age + 1e-9 >= s.turnAt) {
          s.x = s.turnX; s.y = s.turnY; s.age = s.turnAt;
        }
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
          if (s.turnX == null && !s.back && (s.age >= (s.turnAt ?? .42) || out)) { s.back = true; s.hits = new Set(); if (s.dmgBack != null) s.dmg = s.dmgBack; }
          if (s.back) {
            const ex = owner.x - s.x, ey = owner.y - s.y, d = Math.hypot(ex, ey) || 1, sp = TEMP.SHOT_SPEED * 1.05;
            s.vx += (ex / d * sp - s.vx) * Math.min(1, dt * 9); s.vy += (ey / d * sp - s.vy) * Math.min(1, dt * 9);
            if (d < 20 || s.age > (s.turnAt ?? .42) * 2 + 2.16) s.life = 0; else s.life = Math.max(s.life, .1);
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
          for (const a of targetsOf(owner)) if (s.life > 0 && !a.dead && !fighterProtected(a) && (!s.skill || onSkillFloor(a)) && (s.skill || a.type === 'hero') && !s.hits.has(a) && !jumpDodge(a, s.skill && s.kind === 'quake') && (s.x - a.x) ** 2 + (s.y - a.y) ** 2 < (a.r + hitRadius) ** 2) {
            motionShotHit(s, a);
            if (s.dashFx) { dashImpact(s.dashFx, a.x, a.y, Math.atan2(s.vy, s.vx)); s.dashFx = null; }   // 그리스2 (게임 1): 번개 창이 처음 꽂힌 자리 (그림만)
            shotSkillContact(s, a);
            barrageImpact(s, a.x, a.y);
            s.hits.add(a); const v = Math.hypot(s.vx, s.vy) || 1; damage(a, s.dmg, s.vx / v, s.vy / v, s.kind === 'quake', { owner, skill: s.skill, ranged: !s.skill, afterX: s.x, afterY: s.y, afterPart: s.heroShot === 'spearEnd' ? 'spear' : undefined });
          }
          return;
        }
        if (s.life <= 0 && !s.skill && s.kind === 'water') G.fx.push({ kind: 'splash', x: s.x, y: s.y - 22, t: 0, life: 0.4 });
        const key = owner.country.key;
        const gunK = (s.kind === 'beam' || s.kind === 'bullet') && FX.GUN[key] ? key : null;
        for (const a of targetsOf(owner)) {
          if (s.life <= 0) break;
          if (a.dead || (!s.skill && a.type === 'structure') || fighterProtected(a) || (s.skill && !onSkillFloor(a)) || s.pierced?.has(a) || s.chain?.has(a) || s.volley?.has(a) || s.group?.has(a)) continue;
          if (s.seek && a !== s.seek && !s.seek.dead) continue;   // 포르투갈2: 표식 상대를 노리는 동안은 그 앞 상대를 지나가요 (게임 1 EDDIE-79 ②)
          if ((s.x - a.x) ** 2 + (s.y - a.y) ** 2 >= (a.r + hitRadius) ** 2) continue;
          motionShotHit(s, a);
          damage(a, s.dmg, s.vx / TEMP.SHOT_SPEED, s.vy / TEMP.SHOT_SPEED, false, { owner, gun: gunK, skill: s.skill, ranged: !s.skill, afterX: s.x, afterY: s.y });
          s.group?.add(a);   // 부채꼴: 한 상대는 한 갈래만 (게임 1)
          if (!s.skill) elemShotFx(a.x, a.y - 22, 0, 22, 'hit', owner);   // 원거리 원소 맞는 순간 (게임 1 basic-attack-spec 1)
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

  const dashMax = h => DUEL.dash.charges + (ITEM_CARD.effects.dashplus.add * cardN(h, 'dashplus') || 0);
  const canDash = h => h.dashCd <= 0 && (h.dashCharges ?? 1) >= 1;
  function startMoveDash(h, x, y) {
    if (!canDash(h) || h.moveDash || !Math.hypot(x, y) || skillCasting(h) || h.stun > 0 || activeStatus(h, 'stun') || activeStatus(h, 'root')) return;
    const speed = DUEL.dash.distance / DUEL.dash.time;
    h.moveDash = { x: x * speed, y: y * speed, left: DUEL.dash.time };
    const l = Math.hypot(x, y) || 1; h.dashDir = { x: x / l, y: y / l }; h.dashAt = G.combatT;
    h.dashCd = DUEL.dash.cooldown;   // 연속 대시 사이 간격
    h.dashCharges = Math.max(0, (h.dashCharges ?? 1) - 1);   // 충전식: 1칸 씀
    h.dashCount++;
    AUDIO.play('dash');   // 대시 "휙" = 게임 1 sfx/dash (디자인 12-17 dash.mp3, audio.js DUEL_SFX)
  }

  const rangedWeapons = new Set(['arrow', 'beam', 'bullet', 'boomerang', 'sling', 'water']);
  // AI와 PC가 같은 도달 시간으로 이동을 예측해요 (사용자 2026-12-14 모두 제안대로)
  function skillReach() { return Infinity; }

  function aiLeadTarget(ai, player, sk, distance) {
    const k = sk.mod?.k;
    const id = ai.country.key + '-' + (sk === ai.country.skill2 ? 2 : 1);
    const areaPrep = feelOn() ? FEEL_T.AREA_PREP + FEEL_T.AREA_HIT : 0;
    const aimPrep = feelOn() ? FEEL_T.AIM_PREP : 0;
    const fly = feelOn() ? flyT(ai.x, ai.y, player.x, player.y) : 0;
    let travel = aimPrep + distance / (TEMP.SHOT_SPEED * 1.25);
    if (k === 'cannon') travel = CANNON.PREP + CANNON.INTERVAL + CANNON.FLY;
    else if (RAM_SHIP[id]) travel = CANNON.PREP + ramTravelTime(distance);
    else if (k === 'half' || k === 'gust' || k === 'cone') travel = CANNON.PREP + (k === 'half' ? 0 : CANNON.INTERVAL * CANNON.COUNT / (k === 'gust' ? 3 : 2));
    else if (k === 'lob') travel = aimPrep + Math.max(.12, distance / LOB_SPEED);
    else if (k === 'boomer') travel = aimPrep + Math.max(.12, distance / TEMP.SHOT_SPEED);
    else if (k === 'blink') travel = BLINK_PREP;
    else if (sk.type === 'dash') travel = (k === 'turtle' ? TURTLE.START : feelOn() ? FEEL_T.DASH_PREP : 0) + dashDuration(k, id, distance);
    else if (sk.type === 'area') travel = areaPrep + fly + (k === 'orbit' ? .5 : k === 'crack' ? .035 : k === 'pole' && POLAND2_DROP ? p2Wait(POLAND2_DROP) : 0);
    else if (sk.type === 'zone') travel = !feelOn() ? 0 : k === 'sky' ? FEEL_T.BOW_REL + FEEL_T.BOW_FLY : FEEL_T.THROW_REL + (k === 'vortex' ? .35 : fly);
    else if (k === 'arcs8') travel = aimPrep;
    else if (k === 'javelin3') travel = aimPrep + .74;
    const target = clampAim(player.x + (player.vx || 0) * travel, player.y + (player.vy || 0) * travel);
    return topLevelAt(target.x, target.y) === lvl(player) ? target : { x: player.x, y: player.y };
  }

  function aiThreat(ai, player) {
    let basicShot = null;
    for (const shot of G.shots) {
      if ((shot.owner ?? shot.source?.hero) !== player || shot.life <= 0 ||
          shot.hits?.has(ai) || shot.pierced?.has(ai) || shot.chain?.has(ai) || shot.volley?.has(ai)) continue;
      if (shot.lob != null) {
        if (!skillLevelOk(ai, shot.source)) continue;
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
        return { x: marker.x - ai.x, y: marker.y - ai.y, skill: true, ground: groundSkill(marker.source) };
      }
    }
    for (const zone of G.zones) {
      if (zone.source?.hero === player && skillLevelOk(ai, zone.source) && Math.hypot(ai.x - zone.x, ai.y - zone.y) < zone.r + ai.r) {
        return { x: zone.x - ai.x, y: zone.y - ai.y, skill: true, ground: true };
      }
    }
    for (const mark of G.marks) {
      if (mark.source?.hero === player && Math.hypot(ai.x - mark.x, ai.y - mark.y) < RANGE.print + ai.r) {
        return { x: mark.x - ai.x, y: mark.y - ai.y, skill: true };
      }
    }
    const cast = player.heroSkill;
    if (!cast || G.combatT - cast.start > .65 || !skillLevelOk(ai, cast.source)) return basicShot;
    const sk = skillOf(player.country, cast.n), id = player.country.key + '-' + cast.n;
    const { tx, ty } = cast;
    const k = sk.mod?.k, fan = usesFanOrigin(k);
    const radius = aimR(sk, id, cast.source) + ai.r * (fan ? .5 : 1);
    const ex = ai.x - cast.effectX, ey = ai.y - cast.effectY, distance = Math.hypot(ex, ey);
    const dx = Math.cos(cast.a), dy = Math.sin(cast.a);
    const inside = distance < radius && (!fan || distance === 0 ||
      ex * dx + ey * dy > distance * (k === 'gust' ? 0 : .5));
    const linear = sk.type === 'dash' || sk.type === 'barrage' || sk.mod?.k === 'phalanx';
    if (inside ||
        (linear && distSeg(ai.x, ai.y, cast.x, cast.y, tx, ty) < radius)) {
      return { x: dx, y: dy, skill: true, ground: groundSkill({ id, type: sk.type }) };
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

  const DUEL_AI = { tick: SIM_STEP, hide: 2, reengage: 3 };   // 체력 낮을 때 숨는 시간 최대 2초 → 3초 다시 싸우기
  function readAiCmd(ai, player) {
    if (G.dbgFreezeAi) { Object.assign(ai.cmd, { mx: 0, my: 0, melee: false, ranged: false, acts: [] }); return; }   // 시험용: AI 멈춤
    if (!ai.zoneSeek && cloaked(player)) {   // 투명 망토: 구역으로 가는 중이 아니면 두리번거리며 서성여요
      const t = G.run.activeT;
      Object.assign(ai.cmd, { mx: Math.cos(t * 1.3 + ai.r) * .5, my: Math.sin(t * 1.7) * .5, melee: false, ranged: false });
      return;
    }
    const time = G.run.activeT;
    ai.observations.push({ time, x: player.x, y: player.y, protected: fighterProtected(player) });
    const P = aiP(ai);   // AI 단계 (DUEL.aiLevels)
    while (ai.observations.length > 1 && time - ai.observations[1].time + 1e-9 >= P.reaction) {
      ai.observations.shift();
    }
    let target = ai.observations[0];
    const reacted = time - target.time + 1e-9 >= P.reaction;
    // 점령 구역 (GDD 2-14): 도착할 시간을 감안해 출발하고, 밖 시계가 가득 찰 때까지 머물러요
    const zc = ai.zoneSeek ? zoneC() : null, goal = zc ? { level: zoneLvl(zc) } : player;
    if (zc) target = { time: target.time, x: zc.stand?.x ?? zc.x, y: zc.stand?.y ?? zc.y, protected: false };
    const { cmd } = ai;
    const dx = target.x - ai.x, dy = target.y - ai.y, distance = Math.hypot(dx, dy);
    const x = dx / (distance || 1), y = dy / (distance || 1);
    const meleeRange = TEMP.MELEE_RANGE + player.r;
    const desired = !rangedOpen(ai) || rangedWeapons.has(player.country.ranged) ? meleeRange * .75 : 260;   // 원거리 카드 전엔 붙어요
    const playerDx = player.x - ai.x, playerDy = player.y - ai.y, currentDistance = Math.hypot(playerDx, playerDy);
    const combatDistance = zc ? currentDistance : distance;
    // 숨기 2초 → 3초 다시 싸우기 (Codex 상의, 사용자 "반영" 2026-12-09): 체력 낮은 AI가 장애물 뒤에 끝없이 숨지 않게
    const reengage = time < (ai.reengageUntil ?? -1);
    const lowHp = !reengage && ai.hp / ai.maxHp < .3;
    // 장애물이 가로막을 때 (사용자 2026-12-08 "장애물이 보이면 가만이 서있는대?"): 상대가 그 장애물 바로 뒤에 숨었을 때만 부숴요 (GDD 4-7).
    //   그 밖에는 장애물 옆으로 돌아가요 — 예전엔 늘 장애물을 쳐서 부서질 때까지 제자리였어요
    const wall = reacted && !zc ? structureOnLine(ai.x, ai.y, target.x, target.y) : null;
    const hiding = !!wall && Math.hypot(target.x - wall.x, target.y - wall.y) < wall.r + player.r + 70;
    const blocking = hiding ? wall : null;
    const flank = wall && !hiding ? aiFlank(ai, wall, target) : null;
    const cover = reacted && lowHp && !zc ? aiCover(ai, target) : null;
    if (cover?.covered) { ai.coverT = (ai.coverT || 0) + DUEL_AI.tick; if (ai.coverT >= DUEL_AI.hide) { ai.coverT = 0; ai.reengageUntil = time + DUEL_AI.reengage; } }
    else if (!cover) ai.coverT = 0;
    const threat = aiThreat(ai, player);
    // 바닥 스킬 예고가 보이면 점프로 피해요 — 쿨이 없어서 예고가 남아 있는 동안 내려오면 또 뛰어요 (사용자 2026-12-09, GDD 3-1)
    if (time >= (ai.dodgeAt ?? -1)) { ai.dodgeAt = time + .6; ai.dodgeOk = Math.random() < P.dodge; }   // 피할지 0.6초마다 한 번 정해요 (프레임마다 굴리면 낮은 확률도 거의 늘 피해요)
    const jumpOut = reacted && threat?.ground && ai.dodgeOk && !(ai.jumpT > 0) && !ai.moveDash && !skillCasting(ai);
    if (jumpOut) cmd.acts.push({ k: 'jump' });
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
      cmd.ranged = !cmd.melee && attackDistance <= DUEL.aiRangedReach;
      if (time >= (ai.aggroAt ?? -1)) { ai.aggroAt = time + 1.2; ai.aggroOn = Math.random() < P.aggro; }   // AI 단계: 낮은 단계는 가끔 공격을 쉬어요 (1.2초마다 정함)
      if (!ai.aggroOn && !blocking) cmd.melee = cmd.ranged = false;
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

    if (zc) {   // 구역으로 가는 중: 걸음은 구역 쪽, 치기는 붙은 상대에게만
      const hold = inZone(ai) && distance <= zc.r * .5;
      cmd.mx = hold ? 0 : x; cmd.my = hold ? 0 : y;
      cmd.aimX = player.x; cmd.aimY = player.y;
      cmd.melee = currentDistance <= TEMP.MELEE_RANGE * ai.itemMods.reach + player.r && lvl(ai) === lvl(player); cmd.ranged = false;
    }
    const aiFloor = rectOf(lvl(ai));
    if ((reacted || zc) && aiFloor?.artSurface && lvl(ai) === lvl(goal) && !(zc && inZone(ai))) {
      const lane = aiFloor.lanes.find(q => inRect(q, target.x, target.y));
      if (lane && !inRect(lane, ai.x, ai.y)) {
        cmd.mx = 0; cmd.my = 1; cmd.melee = cmd.ranged = false;   // 다른 통로에 있으면 앞으로 내려가 목표 쪽 사다리를 다시 타요
        return;
      }
    }
    if ((reacted || zc) && DUEL.landmark?.climb && (lvl(ai) < lvl(goal) || (!zc && !ai.high && landmarkOnLine(ai.x, ai.y, target.x, target.y)))) {   // 더 높은 층이나 단 너머로 갈 때: 계단·사다리 또는 가장자리 점프로 올라가요
      const L0 = DUEL.landmark, L = lvl(ai) >= 1 ? rectOf(lvl(ai) + 1) || L0 : L0, up = lvl(ai) < lvl(goal);
      const ex = up ? clamp(target.x, L.x0 + 10, L.x1 - 10) : target.x, ey = up ? clamp(target.y, L.y0 + 10, L.y1 - 10) : target.y;
      const tx = clamp(ai.x, L.x0, L.x1), ty = clamp(ai.y, L.y0, L.y1), edgeD = Math.hypot(ai.x - tx, ai.y - ty);
      let via = null;   // 구역으로 갈 때는 멀어도 계단을 먼저 찾아요
      if (up) { const k0 = lvl(ai), roof = L.artSurface;
        const targetLane = roof && L.lanes.find(q => inRect(q, target.x, target.y));
        const usable = r => r.from === k0 && r.to <= lvl(goal) && (!targetLane || inRect(targetLane, rampEnds(r).in.x, r.landingY));
        const on = ai.ramp && usable(ai.ramp) ? ai.ramp : null;
        if (on) via = { r: on, e: rampEnds(on), c: 0 };   // 이미 타고 있으면 끝까지
        else if (ai.viaRamp && usable(ai.viaRamp) && (!zc || roof || ai.viaRamp.kind === 'stair') && rampsOf().includes(ai.viaRamp)) via = { r: ai.viaRamp, e: rampEnds(ai.viaRamp), c: 0 };   // 한 번 고른 계단·사다리를 계속 (오락가락 막기)
        else {
          for (const r of rampsOf()) {
            if (!usable(r)) continue;
            const e = rampEnds(r), c = Math.hypot(e.out.x - ai.x, e.out.y - ai.y) + Math.hypot(target.x - e.in.x, target.y - e.in.y) + (r.kind === 'ladder' ? 250 : 0);
            if (!via || (zc && r.kind !== via.r.kind ? r.kind === 'stair' : c < via.c)) via = { r, e, c };
          }
          if (!zc && !roof && via && via.c > Math.hypot(ex - ai.x, ey - ai.y) * 1.8 + 200) via = null;
        }
        ai.viaRamp = via?.r || null; } else ai.viaRamp = null;
      const enter = via && (ai.ramp === via.r || Math.hypot(via.e.out.x - ai.x, via.e.out.y - ai.y) < 18);
      let gate = via ? (enter ? via.e.in : via.e.out) : { x: ex, y: ey };
      const walls = L.artSurface ? L0.artBody.rects : zc && !L.shape ? [L] : [];
      const hitsWall = (x0, y0, x1, y1) => walls.some(wall => landmarkOnLine(x0, y0, x1, y1, ai.r - 1, wall));
      const blocker = via && !enter && walls.find(wall => landmarkOnLine(ai.x, ai.y, gate.x, gate.y, ai.r - 1, wall));
      if (blocker) {
        const pad = ai.r + 8, floor = lvl(ai) > 0 ? rectOf(lvl(ai)) : FIELD.floor;
        const { x0, x1, y0, y1 } = blocker;
        const corners = [[x0 - pad, y0 - pad], [x0 - pad, y1 + pad], [x1 + pad, y0 - pad], [x1 + pad, y1 + pad]];
        let best = Infinity, corner = null;
        for (const [x, y] of corners) {
          if (x <= floor.x0 || x >= floor.x1 || y <= floor.y0 || y >= floor.y1 || hitsWall(ai.x, ai.y, x, y)) continue;
          const d = Math.hypot(x - ai.x, y - ai.y);
          if (d < 6) continue;
          const cost = d + Math.hypot(gate.x - x, gate.y - y) + (hitsWall(x, y, gate.x, gate.y) ? FIELD.W : 0);
          if (cost < best) { best = cost; corner = { x, y }; }
        }
        if (corner) gate = corner;   // 입구가 위층 벽 건너편이면 벽 모서리를 돌아가요
      }
      const wall = structureOnLine(ai.x, ai.y, gate.x, gate.y, ai.r, true), way = wall ? aiFlank(ai, wall, gate) : null;   // 가는 길에 높은 장애물이 있으면 옆으로 돌아가요
      const { x: gx, y: gy } = way || gate, vx = gx - ai.x, vy = gy - ai.y, l = Math.hypot(vx, vy) || 1;
      cmd.mx = vx / l; cmd.my = vy / l; cmd.melee = cmd.ranged = false;
      if (!via && edgeD < ai.r + 40 && !(ai.jumpT > 0)) cmd.acts.push({ k: 'jump' });   // 계단·사다리로 가는 중엔 점프 안 해요
      if (up && !L.artSurface && !skillCasting(ai) && !ai.dash && time - (ai.lastSkill ?? -99) >= P.skillGap && (G.run.roundT ?? 99) >= P.opening) {   // 돌진 스킬이 있으면 그걸로 단·건물 위까지 바로 (GDD 3-2)
        const dn = [1, 2].find(n => sLeft(n, ai) > 0 && (n === 1 ? ai.country.skill : ai.country.skill2)?.type === 'dash' && distance <= skillReach() + player.r);
        if (dn) cmd.acts.push({ k: 'skill', n: dn, target: zc ? { x: zc.x, y: zc.y } : aiLeadTarget(ai, player, skillOf(ai.country, dn), currentDistance) });   // 구역으로 가는 중이면 구역으로 돌진
      }
    }
    else if (reacted && !zc && DUEL.landmark && !ai.high && (goal.high || landmarkOnLine(ai.x, ai.y, target.x, target.y))) {   // 올라갈 수 있는 상징물은 그냥 걸어 올라가요   // 맵 v4 높은 단: 상대가 위에 있으면 계단으로, 단이 가리면 모서리를 돌아가요
      const L = DUEL.landmark, pad = ai.r + 30;
      let goal = target;
      if (goal.high && L.stairs.length) {   // 가장 가까운 계단 (바깥 → 안쪽)
        const g = stairGates().sort((a, b) => Math.hypot(a[0] - ai.x, a[1] - ai.y) + Math.hypot(a[2] - target.x, a[3] - target.y) - Math.hypot(b[0] - ai.x, b[1] - ai.y) - Math.hypot(b[2] - target.x, b[3] - target.y))[0];
        goal = Math.hypot(g[0] - ai.x, g[1] - ai.y) < 30 || onStairs(ai) ? { x: g[2], y: g[3] } : { x: g[0], y: g[1] };
      }
      const blocked = landmarkOnLine(ai.x, ai.y, goal.x, goal.y) && !onStairs(ai);
      const corners = [[L.x0 - pad, L.y0 - pad], [L.x1 + pad, L.y0 - pad], [L.x0 - pad, L.y1 + pad], [L.x1 + pad, L.y1 + pad]]
        .filter(([cx, cy]) => Math.hypot(cx - ai.x, cy - ai.y) > 20 && !landmarkOnLine(ai.x, ai.y, cx, cy, ai.r * .5))   // 이미 닿은 모서리는 빼요
        .map(c => [c, Math.hypot(c[0] - ai.x, c[1] - ai.y) + Math.hypot(goal.x - c[0], goal.y - c[1]) + (landmarkOnLine(c[0], c[1], goal.x, goal.y) ? 2000 : 0)])   // 목표가 보이는 모서리 먼저
        .sort((a, b) => a[1] - b[1]).map(e => e[0]);
      const c = blocked ? corners[0] : [goal.x, goal.y];
      if (c) { const vx = c[0] - ai.x, vy = c[1] - ai.y, l = Math.hypot(vx, vy) || 1; cmd.mx = vx / l; cmd.my = vy / l; cmd.melee = cmd.ranged = false; }
    }
    if (reacted && !zc && !threat && !lowHp && currentDistance > 190) {   // 구역으로 가는 중엔 화폐를 줍지 않아요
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

    if (!zc && player.swing && player.swing.t < .12 && combatDistance < GUARD.range && lvl(ai) === lvl(player) && !ai.swing && Math.random() < P.guard) {   // AI 막기: 상대가 휘두르기 시작하면 반대쪽으로 (이길수록 센 상대일수록 자주)
      cmd.mx = zc ? -playerDx / (currentDistance || 1) : -x; cmd.my = zc ? -playerDy / (currentDistance || 1) : -y; cmd.melee = cmd.ranged = false; return;
    }
    // 점령 구역 우선 (사용자 2026-12-13 "AI가 피가 없으니까 시간초가 없는데도 원 안으로 안 들어와 … 죽이 되든 밥이 되든 들어와야지"): 구역으로 가는 중엔 막기·피하기 대시·새 스킬 없이 원으로 — 같은 층에서 원이 멀면 원 쪽으로 대시
    if (zc) {
      if (!aiFloor?.artSurface && !inZone(ai) && lvl(ai) === lvl(goal) && distance > zc.r && canDash(ai) && !ai.moveDash && !skillCasting(ai)) cmd.acts.push({ k: 'dash', ...aiDashDirection(ai, x, y, false) });
      if (!inZone(ai)) return;
    }
    const ready = [1, 2].filter(n => sLeft(n, ai) > 0 && (blocking ? Math.hypot(blocking.x - ai.x, blocking.y - ai.y) : combatDistance)
      <= skillReach() + (blocking?.r ?? player.r));
    const dashToCover = cover && !cover.covered &&
      Math.hypot(cover.waypoint.x - ai.x, cover.waypoint.y - ai.y) >= DUEL.dash.distance;
    if (canDash(ai) && !ai.moveDash && !skillCasting(ai) &&   // AI도 칸이 있을 때만
        ((threat && !threat.ground) || dashToCover || (!zc && !cover && !blocking && (lowHp || Math.abs(currentDistance - desired) > 150 && !(ready.length && time - ai.lastSkill >= P.skillGap))))) {   // 구역으로 가는 중엔 거리 맞추기 대시 안 해요
      const sign = lowHp ? -1 : Math.sign(currentDistance - desired);
      const dx = dashToCover ? cover.waypoint.x - ai.x : (player.x - ai.x) * sign;
      const dy = dashToCover ? cover.waypoint.y - ai.y : (player.y - ai.y) * sign;
      const direction = aiDashDirection(ai, threat?.x ?? dx, threat?.y ?? dy, !!threat);
      cmd.acts.push({ k: 'dash', ...direction });
      if (!dashToCover && (threat || Math.abs(currentDistance - desired) > 220)) cmd.acts.push({ k: 'jump' });   // 거리를 좁히거나 피할 땐 대시 점프로 멀리 (GDD 3-1)
      return;
    }
    const stunLink = player.statuses?.stun?.id === 'combo' && player.statuses.stun.left > .25;   // 3타 기절 연계 (사용자 2026-12-13 "기절되고 스킬 연계할 수 있게"): 상대가 기절 중이면 스킬 간격을 기다리지 않고 바로
    if (cmd.acts.length || !reacted || cover || (!blocking && (zc ? fighterProtected(player) : target.protected)) || skillCasting(ai) || ai.moveDash ||
        (!stunLink && time - ai.lastSkill < P.skillGap) || (G.run.roundT ?? 99) < P.opening) return;   // 낮은 단계는 라운드 시작 뒤 조금 기다렸다 첫 스킬
    if (ready.length) {
      const n = ready[Math.floor(Math.random() * ready.length)];
      cmd.acts.push({ k: 'skill', n, target: blocking ? { x: blocking.x, y: blocking.y } : aiLeadTarget(ai, player, skillOf(ai.country, n), currentDistance) });
    }
  }

  function checkHiddenForfeit(r) {
    if (!recording && r.hiddenAt != null && r.phase !== 'ko' && performance.now() - r.hiddenAt >= DUEL.hiddenTime * 1000) {
      if (isTeamMatch()) { const me = G.fighters[0]; if (me && !me.dead) { me.hp = 0; r.hiddenAt = null; } }   // 팀전은 그 장수만 쓰러져요 (GDD 2-7)
      else finishDuelRound(1, 'idle');
    }
  }

  // 팀 남은 인원 = 싸움터에 서 있는 장수 + 교대 대기 (GDD 1-7: 상대 팀 전원 체력 0이면 라운드 승)
  const teamLeft = (r, team) => G.fighters.filter(f => f.team === team && !f.dead && !f.clone).length + (r.queue?.[team]?.length || 0);
  // 교대 전투: 팀의 싸우던 장수가 쓰러지면 다음 장수가 1대1 자리로 들어와요 (1초 무적)
  function sendInSubstitutes(r) {
    for (const team of ['A', 'B']) {
      if (G.fighters.some(f => f.team === team && !f.dead && !f.clone) || !r.queue[team].length) continue;   // 분신만 남으면 다음 선수가 나와요
      const entry = r.queue[team].shift(), f = newFighter(entry, spawnPoint(team), r.saved.get(entry));
      f.inv = 1;
      G.fighters.push(f);
      notice(t_('team.enter', { name: I18N.countryName(entry.country) }), 'team', 4);
    }
  }
  function plateZone(top) {
    const P = rectOf(top.from), a = landmarkArt(); if (!P || !a) return null;
    const R0 = DUEL.zone?.r ?? 250, front = P.y1 - a.y1;   // 그림 발(앞줄)에서 판 앞 가장자리까지
    const r = Math.max(120, Math.min(R0, front / 2 - 12, (P.x1 - P.x0) / 2 - 12));
    const y = front >= 2 * r + 24 ? (a.y1 + P.y1) / 2 : P.y1 - r - 12;   // 그림 앞 넓은 자리 가운데 (좁으면 판 앞쪽에 붙여)
    return { x: (P.x0 + P.x1) / 2, y, r, k: top.from };
  }
  const zoneBase = () => {   // 점령 구역은 맵 정중앙의 가장 높은 층, 그림 상징물은 그림이 선 넓은 판 위
    const top = rectOf(maxLvl()), F = FIELD.floor;
    if (top?.artSurface) return top.plateZone ||= plateZone(top) || top.zone;
    if (top && !G.run?.land3d && landmarkArt()?.ctr) return top.plateZone ||= plateZone({ from: maxLvl() }) || { x: (top.x0 + top.x1) / 2, y: (top.y0 + top.y1) / 2, r: DUEL.zone?.r ?? 250 };   // 판 가운데 그림 13곳: 그림이 원 가운데를 덮지 않게 그림 앞 판 위 넓은 자리 (기획 2026-12-14)   // 세운 그림 13곳: 좁은 그림 윗면 말고 그림이 선 넓은 판 위, 그림 앞 (맵-기준 6-4, 사용자 2026-12-14 — 미국 원이 여신상 옆 좁은 통로로 잘려 안 보이던 것)
    const R = top && !top.artSurface ? top : DUEL.landmark?.climb && maxLvl() >= 1 ? rectOf(1) || DUEL.landmark : null;   // 가장 높은 판 (평평한 맵은 바닥)
    const B = R && R.x1 > R.x0 ? R : F, cx = (F.x0 + F.x1) / 2, cy = (F.y0 + F.y1) / 2;
    return { x: cx, y: cy, r: DUEL.zone?.r ?? 250, plate: Math.min(B.x1 - B.x0, B.y1 - B.y0) };
  };
  // 줄어드는 원 (맵-기준 6-4 ①, 사용자 2026-12-12 확정): 켜질 때 지름 = 꼭대기 판 짧은 변의 80%, 40초 동안 끝 지름 400까지 — 세운 그림 판은 그림 앞 자리 크기에서 시작
  //   처음 지름 = 맵 짧은 변의 80%(1대1 약 1480), 맵 가운데에서 넓게 켜져 40초 동안 꼭대기 자리 지름 400으로 — 가운데도 맵 가운데에서 꼭대기 자리로 옮겨 가요(기획 정정 2026-12-14)
  const zoneC = () => {
    const c = zoneBase(), Z = DUEL.zone, S = DUEL.zoneShrink; if (!S || !Z) return c;
    const W = FIELD.W, H = FIELD.H, r1 = S.end / 2, RF = roofOf();
    let mx = W / 2, my = H / 2, r0 = Math.min(W, H) * S.startFrac / 2, ex = c.x, ey = c.y;
    if (RF) {   // 옥상 싸움 (맵-기준 6-5 "적용"): 모든 모드에서 옥상 전체를 덮고 켜져요 — 1대1은 끝까지 옥상 가운데
      mx = RF.cx; my = RF.cy; r0 = RF.ellipse ? Math.max(RF.w, RF.h) / 2 : Math.hypot(RF.w, RF.h) / 2;
      if (RF.solo && (G.run?.land3d || !landmarkArt())) { ex = RF.cx; ey = RF.cy; }
    }
    const t = clamp(((G.run?.roundT ?? 0) - Z.start) / S.time, 0, 1);
    return { ...c, x: mx + (ex - mx) * t, y: my + (ey - my) * t, r: Math.max(r1, r0 + (r1 - r0) * t), flat: t < 1, ...(RF ? { k: RF.k } : null) };
  };
  const zoneOn = r => !!DUEL.zone && r?.phase === 'fight' && r.roundT + 1e-9 >= DUEL.zone.start;
  const zoneLvl = c => c.k ?? topLevelAt(c.x, c.y);   // 구역 층 (그림 윗면은 c.k)
  const inZone = f => { const c = zoneC(); if (DUEL.zoneShrink) { const RF = roofOf();   // 줄어드는 원: 층과 상관없이 원 안 평면 자리 (맵-기준 6-4 ①) — 옥상 싸움은 옥상 판 안만 (6-5 "떨어진 사람은 원 밖": 옥상을 덮는 원이 옥상 앞뒤 밖으로 넘치는 자리는 밖으로 쳐요)
      return Math.hypot(f.x - c.x, f.y - c.y) <= c.r && (!RF || (f.x >= RF.x0 && f.x <= RF.x1 && f.y >= RF.y0 && f.y <= RF.y1)); }
    return lvl(f) === zoneLvl(c) && Math.hypot(f.x - c.x, f.y - c.y) <= c.r && (!rectOf(lvl(f))?.artSurface || inLevel(lvl(f), f.x, f.y)); };
  // AI: 남은 밖 시계가 '4초 + 가는 데 걸릴 어림 시간'보다 적으면 구역으로, 다시 가득 찰 때까지 (먼 구석·높은 층이면 구역이 켜지기 전에도 출발해요)
  const zoneTrip = f => { const c = zoneC(); return Math.hypot(f.x - c.x, f.y - c.y) / (DUEL.BASE.speed * .8) + Math.max(0, zoneLvl(c) - lvl(f)) * 1.5; };
  const zoneSeek = (f, r, on) => {
    const Z = DUEL.zone, left = f.zoneLeft ?? Z.out;
    if (f.zoneSeek) return !on || left < Z.out || (f.zoneIn ?? 0) + 1e-9 < Z.refill;
    const go = Z.aiGo + zoneTrip(f);
    return on ? left < Math.min(Z.out - .5, go) : Z.start - r.roundT + left < go;
  };
  let zoneSeen = store.get('zoneRounds', 0);   // 기기에 저장한 '점령 원이 켜진 판' 수 — 1~3판 모든 표시 크게 · 4~10판 가운데 안내 빼고 예고는 숫자만 · 11판부터 빛기둥은 켜질 때 3초만 진하게(밖 시계 5초 이하면 다시 진하게)
  G.dbgZoneSeen = n => { if (n != null) zoneSeen = n; return zoneSeen; };   // 시험용
  function updateZone(r, step) {
    const Z = DUEL.zone; if (!Z) return;
    if (r.zoneWarn !== r.round && r.roundT + 1e-9 >= Z.start - Z.warn) { r.zoneWarn = r.round; notice(t_('duel.zoneSoon'), 'zone', 2); }
    const on = zoneOn(r);
    if (on && r.zoneOnRound !== r.round) {   // 켜지는 순간: 판 수 세기(점점 줄이기) · 처음 3판은 화면 가운데 안내 1.5초 (사용자 2026-12-14 점령 원 표시 ③)
      r.zoneOnRound = r.round; r.zoneOnT = r.roundT; zoneSeen = store.get('zoneRounds', 0) + 1; if (!recording) store.set('zoneRounds', zoneSeen);
      if (zoneSeen <= 3 && !recording) G.zoneBanner = { text: t_('zone.stand'), t: 0, life: 1.5 };
    }
    for (const f of G.fighters) {
      if (f.dead || f.hp <= 0 || f.clone || f.entering) continue;
      if (!on) { if (f.ctrl === 'ai') f.zoneSeek = zoneSeek(f, r, on); continue; }
      if (f.zoneLeft == null) f.zoneLeft = Z.out;
      const inside = inZone(f);
      if (inside) { f.zoneIn = (f.zoneIn || 0) + step; if (f.zoneIn + 1e-9 >= Z.refill) f.zoneLeft = Z.out; }
      else { f.zoneIn = 0; f.zoneLeft = Math.max(0, f.zoneLeft - step); }
      if (f.ctrl === 'ai') f.zoneSeek = zoneSeek(f, r, on);
      if (f.ctrl === 'local' && !inside && f.zoneLeft <= Z.danger) { const n = Math.ceil(f.zoneLeft); if (n !== f.zoneBeep) { f.zoneBeep = n; AUDIO.play('tink'); } } else f.zoneBeep = null;
      if (!recording && f.zoneLeft <= 0) { f.hp = 0; r.zoneKoNow = true; }   // 쓰러짐 (팀전은 그 장수만 — 남은 판정은 updateDuel의 KO와 같아요)
    }
  }
  // 쓰러진 장수 (B2-014 후속): 쓰러진 시간 deadT · 팀전은 누운 그림(fallen)이 공중에 뜨지 않게 점프 높이를 내리고 아래층 바닥까지 내려앉아요(옥상 밖으로 떨어짐 fellOff) — 그림만, 판정 없음
  function stepDowned(dt) {
    for (const f of G.fighters) if (f.dead) { f.deadT += dt; if (isTeamMatch()) settleDown(f, dt); }
  }
  function settleDown(f, dt) {
    if (f.jumpT > 0) f.jumpT = Math.max(0, f.jumpT - dt);
    const want = liftFor(f), cur = f.platLift || 0;
    if (cur > want) { f.fallV = (f.fallV || 0) + 1400 * dt; f.platLift = Math.max(want, cur - f.fallV * dt); if (f.platLift === want) f.fallV = 0; }   // 산 장수 떨어짐과 같은 중력
    else f.platLift = want;
  }
  function updateDuel(dt, rotated) {
    const r = G.run, player = G.fighters[0];
    if (!recording && document.hidden) { checkHiddenForfeit(r); return; }
    if (r.phase === 'wait') { updateEffects(dt, false); return; }   // 다음 상대 그림 받는 중
    if (pauseFreezes() || oppPaused()) return;   // B2-016: 일시정지(나·온라인 상대) — 인트로·카운트다운·KO 단계도 그대로 멈춰요
    if (r.phase !== 'fight') {
      r.phaseT -= dt;
      if (r.phase === 'ko') {
        stepDowned(dt);
        updateEffects(dt, false);
        if (r.phaseT <= 1e-9) advanceDuelRound();
      } else if (r.phaseT <= 1e-9) {
        const heldMove = [...keys].filter(k => k in moveKeys);   // 카운트다운 동안 누르고 있던 이동 키는 남겨요 (WASD 안 눌림 예방 ②)
        clearInput();
        heldMove.forEach(k => keys.add(k));
        r.phase = 'fight';
        if (r.round === 1 && !G.touchUI) G.msgs.push({ text: t_('x.keysShort'), hint: true, t: 3 });   // 6개 키 한 줄 (2026-12-13 기획·디자인 — 화면 고정 Y·C 안내는 뺌, 문자열 x.keys·x.camKeys는 남겨 둠)
        if (r.round === 1) showLangNotice(myFighter()?.country);   // 언어 안내 ② (그 나라 말 3초, 한 번만)
      }
      return;
    }
    if (combatFrozen()) { if (!rotated) updateItemPick(dt); return; }   // 카드 고르는 동안 싸움 전체 멈춤 (GDD M-9) — 라운드·조작 없음·쓰러짐 시간도 그대로
    stepDowned(dt);   // 팀전에서 싸움 중에 쓰러진 장수도 바로 쓰러짐 모습 — B2-014 (예전엔 라운드 끝 ko 단계에서만 늘어서 서 있는 그대로 보였어요)

    const heldInput = joy.id != null || rstick.id != null || aim || mArrow.id != null || MC.b ||
      [...keys].some(key => key in moveKeys || key === 'KeyJ' || key === 'KeyK');
    if (!rotated && !G.paused && (playerActivity || heldInput)) r.idleT = 0;
    else r.idleT += dt;
    playerActivity = false;
    const idle = !recording && !player.dead && r.idleT + 1e-9 >= DUEL.idleTime;
    r.zoneKoNow = false;
    if (!rotated) stepDuelCombat(dt, player);

    // 떨어지면 짐 (사용자 2026-12-16 "장수가 떨어지면 지게도 해주라", 맵-기준 6-5): 팀전에서 옥상(꼭대기 판) 밖으로 내려간 장수는 그 라운드에서 쓰러져요 — 다시 올라오기 없음 · 점프·대시 중에는 아직 안 쳐요(내려앉은 뒤에 봐요) · 1대1은 옥상 가장자리가 벽이라 그대로
    if (isTeamMatch() && r.phase === 'fight' && !rotated) { const RF = roofOf(); if (RF && !RF.solo) for (const f of G.fighters) if (f.hp > 0 && !f.entering && !(f.jumpT > 0) && !f.moveDash && !f.dash && lvl(f) < RF.k) { f.hp = 0; f.fellOff = G.t; } }
    // Lethal damage updates HP immediately. Mark fighters dead only after all attacks in the step.
    for (const f of G.fighters) { const down = f.hp <= 0; if (down && !f.dead) AUDIO.play('ko'); f.dead = down; }   // 쓰러짐 "철컥" = 게임 1 sfx/bigThud (장수마다 쓰러지는 순간)
    if (isTeamMatch()) {
      if (idle) { player.hp = 0; player.dead = true; r.idleT = 0; }   // 팀전 조작 없음 = 그 장수만 쓰러짐
      const a = teamLeft(r, 'A'), b = teamLeft(r, 'B');
      if (!a || !b) finishDuelRound(!a && !b ? null : !a ? 1 : 0, r.zoneKoNow ? 'zone' : 'ko');
      else if (r.style === 'alt') sendInSubstitutes(r);
      return;
    }
    const ai = G.fighters[1];
    if (player.dead || ai.dead) finishDuelRound(player.dead === ai.dead ? null : player.dead ? 1 : 0, r.zoneKoNow ? 'zone' : 'ko');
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
    const step = dt;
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
    for (const f of alive) withFighter(f, () => {   // 맞은 장수만 멈칫(feelStop) → 느려짐(feelSlow ×0.4)
      if (f.feelStop > 0) { f.feelStop -= step; updateFighter(step, true); return; }
      let k = 1;
      if (f.feelSlow > 0) { k = BIG_FX.slowRate; f.feelSlow -= step; }
      updateFighter(step * k);
    });
    updateSharedSkills(step);
    updateShots(step);
    if (G.obstacles?.length) { updateObstacles(step); for (const f of alive) blockByObstacles(f); }   // 장애물 세우는 스킬 6개 (게임 1 OBST): 상대 걸음만 막아요
    if (EDITION.skillCleanEnd) sweepSkillEnds();   // GDD 0-33 ③ (스팀판): 시간이 끝난 스킬·쓰러진 장수의 스킬이 만든 것을 치워요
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
    updateZone(G.run, step);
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
    updateReacts(dt, combat);   // 원소 반응 (게임 1 EDDIE-17)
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
    if (skillLoops.length) updateSkillLoops();   // 스킬 반복음 끄기 (결과 화면으로 넘어가도 꺼지게 여기서)
    if (FS.fullscreenButton) {
      fullscreenControls.hidden = G.scene === 'loading' || G.scene === 'ad' || (G.scene === 'play' && (!canFullscreen() || portrait()));
      fullscreenControls.classList.toggle('sel-corner', G.scene === 'select');   // 장수 고르기에서는 오른쪽 위 구석 — 정보 칸 장수 그림과 안 겹치게 (게임 1 플레이 점검 4 그대로, QA B2-015 568×320)
      if (G.scene !== 'play' && fullscreenToggle.style.width) { fullscreenControls.style.top = fullscreenControls.style.right = ''; fullscreenToggle.style.cssText = ''; }
      if (fullscreenLang !== I18N.lang) syncFullscreen();
    }
    musicLast = musicWant(); AUDIO.music(musicLast[0], musicLast[1]);
    const pt = portrait();
    if (pt !== wasPortrait) { wasPortrait = pt; clearInput(); }
    stepNotices(dt);
    for (const m of G.msgs) m.t -= dt;
    G.msgs = G.msgs.filter(m => m.t > 0);
    if (G.scene === 'result') G.result.t += dt;
    if (G.scene === 'map' && gameNow() >= G.mapDeadline) {
      action('map:' + Math.floor(Math.random() * COUNTRIES.length));
    }
    updateOnline();
    if (G.scene !== 'play') { G.t += dt; return; }
    updateDuel(dt, pt);
  }

  // ---------- 그리기 ----------
  const FIELD_SCENES = new Set(['play']);
  const BACK3D = new Set(['mode', 'teamSetup', 'online', 'onlineJoin', 'onlineWait', 'onlineReady', 'select', 'map', 'result']);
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
      case 'title': drawTitle(); if (G.qualityOpen) drawQualitySettings(); return;
      case 'mode': return drawModeSelect();
      case 'teamSetup': return drawTeamSetup();
      case 'online': return drawOnlineMenu();
      case 'onlineJoin': return drawOnlineJoin();
      case 'onlineWait': return drawOnlineWait();
      case 'onlineReady': return drawOnlineReady();
      case 'map': return drawMapSelect();
      case 'select': return drawSelect();
      case 'play':
        drawField(dt);
        if (recording) return;
        headBars = G.fighters.filter(f => !f.dead && !f.covered && !unseenBy(f)).map(headBar);
        for (const bar of headBars) drawHeadHealth(bar);
        drawHUD();
        if (G.touchUI && G.run.phase === 'fight') drawControls();
        drawMsgs();
        drawReactNames();   // 원소 반응 이름 (게임 1)
        drawItemCardHUD();   // 먹은 카드 (게임 1 카드 HUD)
        if (G.run.phase === 'fight') {
          for (const f of G.fighters) if (!f.covered && !unseenBy(f)) drawInvTimer(f);
          for (const f of G.fighters) if (!f.covered && !unseenBy(f)) { drawStunMark(f); drawCritPop(f); if (f === myFighter()) drawDashDots(f); }
        } else drawDuelBanner();
        if (G.paused) drawPause();
        else if (oppPaused()) drawOppPaused();   // 온라인 상대가 멈춤 (GDD 5-1-5)
        if (G.run.phase === 'fight') {
          if (!G.paused && G.itemPick) drawItemPick();
          else if (!oppPaused()) drawIdleWarning();   // 상대가 멈춘 동안은 '움직이지 않으면 패배' 안내 안 보여요 (시계도 멈춰 있어요)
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
    // 예비 도형 (그림이 없을 때만 — EDDIE-60): coinShape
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
    UI.rr(VW * .9 - 58, VH * .23 - 17, 116, 34, 9, COL.btn2);
    UI.txt(t_('quality.label'), VW * .9, VH * .23, 14, COL.fg, 'center', 700);
    UI.hit('quality', VW * .9 - 58, VH * .23 - 17, 116, 34);
  }

  function drawModeSelect() {
    // 되는 모드 카드만 보여요 (출시팀 2026-12-09: 눌러도 안 되는 버튼은 사이트 심사 반려 위험) — 팀전·사람은 온라인 팀전이 생기면 넣어요
    const modes = [...(onlineAllowed() ? ['human'] : []), 'ai', 'teamAi'];
    const n = modes.length;
    const w = Math.min(172, VW * .19), gap = Math.min(14, VW * .015);
    const h = Math.min(236, VH * .60), top = VH * .25;
    UI.txt(t_('mode.title'), VW / 2, VH * .13, 28, COL.fg, 'center', 800);
    const safe = safeArea();
    UI.btnSub('back', Math.max(VW * .06, safe.l + 22), Math.max(VH * .08, safe.t + 22), 44, 'back');
    UI.btnSub('sound', Math.min(VW * .93, VW - safe.r - 22), Math.max(VH * .08, safe.t + 22), 44, 'speaker', !settings.sound);
    modes.forEach((mode, i) => {
      const enabled = true, team = mode.startsWith('team'), square = mode === 'ai' || mode === 'teamAi';   // 1대1·사람 = 온라인 (EDD2-18) — 포키 판에서만
      const x = (VW - n * w - (n - 1) * gap) / 2 + i * (w + gap), cx = x + w / 2;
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
  // ---------- 온라인 대전 1단계: 상대 찾기 (EDD2-18, 사용자 2026-12-09 "진행해") ----------
  // 포키 Netlib(브라우저끼리 직접 연결): 연결·중계 서버는 포키가 무료 운영, 계정·서버비 없음. 게임 신호는 두 브라우저 사이로만 가요.
  //   친구 방 = 숫자 4자리(ui.md 4절) — Netlib 방 코드는 글자라서 방 정보(customData.pin)에 4자리를 넣고 그 숫자로 찾아요.
  //   빠른 대전 = 열린 빠른 대전 방이 있으면 들어가고 없으면 만들어요(joinOrCreate, GDD 2-1 실력 상관없이 먼저 기다린 사람끼리).
  //   채팅 없음(Poki 규칙) · 개인 정보 저장 없음: 주고받는 건 고른 장수·맵·준비 신호뿐이에요.
  // 포키 호스팅 서버를 쓰는 사이트 판 (사용자 2026-12-09): 포키 판만. 다른 사이트 판은 포키가 "써도 된다"고 답하면 여기에 더해요 (출시 사이트-문의 Poki 4번)
  //   미리보기·개발 화면(localhost)은 시험을 위해 켜 둬요
  // 원거리 공격 = 카드로 여는 기술 (DUEL.rangedFromCard): 카드 전엔 쏘기 입력 무시 · AI는 붙어서 싸움 · 관통·분열 카드는 원거리를 연 뒤에만
  const rangedOpen = h => !DUEL.rangedFromCard || !!h?.itemCards?.ranged;
  const ONLINE = { gameId: '3f6c2a71-5d84-4e2b-9b0e-7a1c4d8e2f95', v: 1, found: .6, pingEvery: 1, sites: ['poki'] };
  const onlineAllowed = () => ONLINE.sites.includes(window.Platform?.name) || window.__AW_PREVIEW__ === true || /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  G.online = null;
  function onlineSend(msg) { const o = G.online; if (o?.net && o.peer) try { o.net.broadcast('reliable', JSON.stringify(msg)); } catch {} }
  function onlineClose(back = 'online') {
    const o = G.online; G.online = null;
    if (o?.net) try { o.net.close('leave'); } catch {}
    if (back) G.scene = back;
  }
  function onlineFail(key) {
    const o = G.online; if (!o) return;
    o.state = 'error'; o.err = key;
    if (o.net) try { o.net.close('error'); } catch {}
    o.net = null;
  }
  async function onlineStart(kind, pin) {   // kind: 'quick' | 'host' | 'join'
    onlineClose(null);
    const o = G.online = { kind, state: 'connecting', pin: pin || '', t0: performance.now(), me: {}, them: {}, ping: null };
    G.scene = 'onlineWait';
    if (!window.netlib?.Network) return onlineFail('online.noLib');
    let net;
    try { net = o.net = new netlib.Network(ONLINE.gameId); } catch { return onlineFail('online.noLib'); }
    net.on('signalingerror', () => { if (G.online === o && o.state !== 'found') onlineFail('online.serverError'); });
    net.on('failed', () => { if (G.online === o) onlineFail('online.connectFail'); });
    net.on('connected', peer => {
      if (G.online !== o || o.peer) return;
      o.peer = peer; o.state = 'found'; o.foundAt = performance.now();
      AUDIO.play('roundClear');
      onlineSend({ t: 'hello', v: ONLINE.v });
    });
    net.on('disconnected', peer => { if (G.online === o && o.peer === peer) { o.peer = null; o.them.paused = false; onlineFail('online.left'); if (G.scene !== 'onlineWait') G.scene = 'onlineWait'; } });
    net.on('message', (peer, channel, data) => { if (G.online === o) onlineMessage(o, data); });
    try {
      await new Promise((resolve, reject) => { net.on('ready', resolve); setTimeout(() => reject(new Error('timeout')), 12000); });
      if (G.online !== o) return;
      const custom = { v: ONLINE.v };
      if (kind === 'quick') {
        o.state = 'searching';
        await net.joinOrCreate({ filter: { mode: 'quick', v: ONLINE.v }, maxPlayers: 2, customData: { ...custom, mode: 'quick' } });
      } else if (kind === 'host') {
        let pin = '';
        for (let i = 0; i < 8 && !pin; i++) {   // 겹치지 않는 4자리 (지금 열린 친구 방과 다르게)
          const p = String(1000 + Math.floor(Math.random() * 9000));
          if (!(await net.list({ mode: 'friend', pin: p })).length) pin = p;   // 숫자는 규칙과 상관없이 겹치지 않게
        }
        if (!pin) return onlineFail('online.serverError');
        o.pin = pin; o.state = 'hosting';
        await net.create({ public: true, maxPlayers: 2, customData: { ...custom, mode: 'friend', pin } });
      } else {
        o.state = 'joining';
        const rooms = await net.list({ mode: 'friend', pin: o.pin });
        if (!rooms.length) return onlineFail('online.noRoom');
        if (rooms[0].playerCount >= rooms[0].maxPlayers) return onlineFail('online.full');
        await net.join(rooms[0].code);
      }
    } catch { if (G.online === o && o.state !== 'found') onlineFail('online.serverError'); }
  }
  function onlineMessage(o, data) {
    let m; try { m = JSON.parse(typeof data === 'string' ? data : ''); } catch { return; }
    if (!m || typeof m.t !== 'string') return;
    if (m.t === 'hello' && m.v !== ONLINE.v) onlineFail('online.version');
    else if (m.t === 'pick' && COUNTRIES.some(c => c.key === m.c)) o.them.pick = m.c;   // 확정한 장수 (서로 확정 전엔 화면에 '?')
    else if (m.t === 'pause') o.them.paused = !!m.on;   // 상대 일시정지 (두 화면 같이 멈춤, GDD 5-1-5)
    else if (m.t === 'ping') onlineSend({ t: 'pong', s: m.s });
    else if (m.t === 'pong' && typeof m.s === 'number') o.ping = Math.round(performance.now() - m.s);
  }
  function updateOnline() {
    const o = G.online; if (!o) return;
    if (o.state === 'found' && G.scene === 'onlineWait' && performance.now() - o.foundAt >= ONLINE.found * 1000) {   // 찾음 → 0.6초 뒤 장수 고르기 (ui.md 4절)
      G.setup = { mode: 'online', size: 1, style: 'sim' };
      G.scene = 'select'; G.sel = Math.max(0, COUNTRIES.findIndex(c => c.key === lastCountry)); scrollToSel();
    }
    if (o.peer && performance.now() - (o.pingAt || 0) > ONLINE.pingEvery * 1000) { o.pingAt = performance.now(); onlineSend({ t: 'ping', s: performance.now() }); }
  }

  function drawOnlineMenu() {   // 상대 찾기 (ui.md 4절): 왼쪽 빠른 대전 · 오른쪽 친구 방
    const safe = safeArea();
    UI.btnSub('back', Math.max(VW * .06, safe.l + 22), Math.max(VH * .08, safe.t + 22), 44, 'back');
    UI.txt(t_('online.title'), VW / 2, VH * .13, 28, COL.fg, 'center', 800);
    const w = Math.min(300, VW * .36), h = Math.min(200, VH * .5);
    [['quick', .30], ['friend', .70]].forEach(([k, u]) => {
      const x = VW * u - w / 2, y = VH * .52 - h / 2;
      UI.rr(x, y, w, h, 12, COL.btn2, '#FFD166', 3);
      UI.txt(t_('online.' + k), VW * u, y + h * .22, 22, COL.fg, 'center', 800, w - 20);
      if (k === 'quick') { UI.I.bolt(VW * u, y + h * .55, 40, COL.gold); UI.hit('online:quick', x, y, w, h); }
      else {
        UI.btnWide('online:host', VW * u, y + h * .55, w - 40, 40, 'play', t_('online.create'), 'main');
        UI.btnWide('online:joinPad', VW * u, y + h * .82, w - 40, 40, 'play', t_('online.enter'), 'sub');
      }
    });
    UI.txt(t_('online.note'), VW / 2, VH * .90, 12, '#C6B8A4', 'center', 600, VW * .8);
  }
  function drawOnlineJoin() {   // 코드 넣기: 숫자 패드
    const o = G.onlinePad, safe = safeArea();
    UI.btnSub('back', Math.max(VW * .06, safe.l + 22), Math.max(VH * .08, safe.t + 22), 44, 'back');
    UI.txt(t_('online.enter'), VW / 2, VH * .12, 24, COL.fg, 'center', 800);
    for (let i = 0; i < 4; i++) {
      const x = VW / 2 + (i - 1.5) * 52;
      UI.rr(x - 22, VH * .19, 44, 50, 8, '#18161A', i === o.length ? '#FFD166' : '#8C6B32', 2);
      UI.txt(o[i] || '', x, VH * .19 + 25, 30, COL.fg, 'center', 900);
    }
    const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', 'ok'], kw = 64, kh = 44, gap = 8;
    keys.forEach((k, i) => {
      const col = i % 3, row = Math.floor(i / 3), x = VW / 2 + (col - 1) * (kw + gap) - kw / 2, y = VH * .36 + row * (kh + gap);
      const ok = k === 'ok', on = !ok || o.length === 4;
      UI.rr(x, y, kw, kh, 8, ok && on ? COL.btn2 : '#18161A', ok && on ? '#FFD166' : '#63594D', ok && on ? 3 : 1);
      UI.txt(k === 'del' ? '←' : ok ? t_('online.go') : k, x + kw / 2, y + kh / 2, ok ? 16 : 22, on ? COL.fg : '#7A7068', 'center', 800, kw - 8);
      UI.hit('pad:' + k, x, y, kw, kh);
    });
  }
  function drawOnlineWait() {   // 찾는 중 · 방 코드 · 찾음 · 오류
    const o = G.online, safe = safeArea();
    if (!o) return;
    const sec = Math.floor((performance.now() - o.t0) / 1000), err = o.state === 'error', found = o.state === 'found';
    UI.txt(t_(err ? 'online.errorTitle' : found ? 'online.found' : o.kind === 'host' ? 'online.roomTitle' : 'online.searching'), VW / 2, VH * .14, 26, COL.fg, 'center', 800);
    if (o.kind === 'host' && o.pin && !err && !found) {
      UI.txt(o.pin.split('').join(' '), VW / 2, VH * .30, 40, COL.gold, 'center', 900);
      UI.txt(t_('online.shareCode'), VW / 2, VH * .40, 14, '#C6B8A4', 'center', 600, VW * .8);
    }
    const pulse = reduceMotion ? 1 : 1 + Math.sin(performance.now() / 400) * .04, cy = VH * .60, r = 34;
    UI.circ(VW / 2 - 90, cy, r * pulse, 'rgba(76,155,232,.25)', '#4C9BE8', 3);   // 내 자리(파랑)
    UI.circ(VW / 2 + 90, cy, r * (found ? 1 : pulse), found ? 'rgba(240,138,60,.3)' : 'rgba(240,138,60,.08)', '#F08A3C', found ? 3 : 1.5);   // 상대 자리(주황, 찾으면 실선)
    UI.txt(t_('duel.you'), VW / 2 - 90, cy, 14, COL.fg, 'center', 800);
    UI.txt(found ? '!' : '?', VW / 2 + 90, cy, 18, COL.fg, 'center', 900);
    if (err) UI.para(t_(o.err), VW / 2, VH * .78, 14, '#F4B860', VW * .8, 18, 700);
    else if (!found) UI.txt(sec + 's', VW / 2, VH * .78, 14, '#C6B8A4', 'center', 700);
    UI.btnSub('online:cancel', Math.max(VW * .06, safe.l + 22), Math.max(VH * .08, safe.t + 22), 44, 'back');
    if (err) UI.btnWide('online:cancel', VW / 2, VH * .90, 200, 42, 'back', t_('online.back'), 'sub');
  }
  function drawOnlineReady() {   // 서로 장수를 확정하면 공개 (ui.md 5절: 확정 전엔 '?')
    const o = G.online, safe = safeArea();
    if (!o) return;
    const both = o.me.pick && o.them.pick;
    UI.txt(t_(both ? 'online.bothReady' : 'online.waitPick'), VW / 2, VH * .12, 24, COL.fg, 'center', 800);
    [[o.me.pick, -1, 'duel.you'], [both ? o.them.pick : null, 1, 'online.rival']].forEach(([key, side, label]) => {
      const cx = VW / 2 + side * 150, c = COUNTRIES.find(k => k.key === key);
      if (c) { UI.hero(c.key, cx, VH * .62, 130, { flip: side > 0 }); flagName(c, cx, VH * .70, 16, 152); }
      else UI.txt('?', cx, VH * .50, 60, '#C6B8A4', 'center', 900);
      UI.txt(t_(label), cx, VH * .77, 13, side < 0 ? '#8FDCCE' : '#FC9C8C', 'center', 800);
    });
    UI.txt('VS', VW / 2, VH * .50, 40, COL.gold, 'center', 900);
    if (o.ping != null) UI.txt(t_('online.ping', { n: o.ping }), VW / 2, VH * .84, 12, '#C6B8A4', 'center', 600);
    if (both) UI.para(t_('online.nextStep'), VW / 2, VH * .91, 13, '#F4B860', VW * .8, 16, 700);
    UI.btnSub('online:cancel', Math.max(VW * .06, safe.l + 22), Math.max(VH * .08, safe.t + 22), 44, 'back');
  }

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
    const safe = safeArea(), seconds = Math.max(0, Math.ceil((G.mapDeadline - gameNow()) / 1000));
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
      UI.txt(I18N.countryName(c), cx, top + 183, 12, '#C6B8A4', 'center', 600, 132);   // 화면 언어 나라 이름 (게임 1 EDDIE-108)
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
  const selArea = () => { const y = VH * (langNoticeOn() ? .235 : .2); return { x: VW * .06, y, w: VW * .54, h: VH * .95 - y }; };   // 언어 안내 줄이 있으면 장수 칸을 조금 내려요
  const selMaxScroll = () => Math.max(0, Math.ceil(COUNTRIES.length / CARD.cols) * (CARD.h + CARD.gap) - CARD.gap - selArea().h + 6);
  function scrollToSel() {
    const row = Math.floor(G.sel / CARD.cols), top = row * (CARD.h + CARD.gap), a = selArea();
    if (top < G.selScroll) G.selScroll = top;
    if (top + CARD.h > G.selScroll + a.h) G.selScroll = top + CARD.h - a.h + 4;
    G.selScroll = clamp(G.selScroll, 0, selMaxScroll());
  }
  function drawLangNoticeLine() {   // 언어 안내 ①: 제목 아래 왼쪽 맞춤, 영어 (길면 두 줄, 장수 칸 위까지 — 게임 1 drawSelect와 같은 방식)
    const w = VW * .46, lines = [];
    for (const part of LANG_NOTICE.keys.map(k => I18N.t(k, null, 'en'))) { ctx.font = `600 10px ${shoutFont}`; let cur = ''; for (const wd of part.split(' ')) { const t = cur ? cur + ' ' + wd : wd; if (ctx.measureText(t).width > w && cur) { lines.push(cur); cur = wd; } else cur = t; } if (cur) lines.push(cur); }
    const merged = lines.length > 2 ? [lines.slice(0, Math.ceil(lines.length / 2)).join(' '), lines.slice(Math.ceil(lines.length / 2)).join(' ')] : lines;
    merged.forEach((l, i) => UI.txt(l, VW * .14, VH * .143 + 13 + i * 11, 10, COL.muted, 'left', 600, w));
  }
  // 국기 + 화면 언어 나라 이름을 한 덩어리로 가운데 맞춤 (게임 1 EDDIE-108 7be087e) — 긴 이름(리투아니아어 19자 등)이 국기와 겹치지 않게
  function flagName(c, cx, y, size, maxW) {
    const FW = 22, FH = 15, GAP = 10, nm = I18N.countryName(c), max = maxW - FW - GAP, w = Math.min(max, UI.textW(nm, size, 800)), x = cx - (FW + GAP + w) / 2;
    UI.flag(c.iso, x, y - FH / 2, FW, FH);
    UI.txt(nm, x + FW + GAP, y, size, COL.fg, 'left', 800, max);
  }
  // 판타지 안내 한 줄 [제안·임시] (G2 GDD 1-C 66287b4, 게임 1 확정 문구 "역사적 인물과 기록에서 영감을 받아 재구성한 판타지"): 사용자 확인 전이라 미리보기에서만 보여요
  const FANTASY_LINE = { key: 'x.fantasy', on: () => window.__AW_PREVIEW__ === true || /[?&]fantasy=1\b/.test(location.search) };
  function drawSelect() {
    UI.btnSub('back', VW * .08, VH * .11, 44, 'back');
    UI.txt(t_('duel.select'), VW * .14, VH * .09, 18, COL.fg, 'left', 800);
    UI.txt(t_('ui.08'), VW * .14, VH * .143, 12, COL.muted, 'left', 600);
    if (langNoticeOn()) drawLangNoticeLine();
    if (FANTASY_LINE.on()) { const a0 = selArea(); UI.txt(t_(FANTASY_LINE.key), a0.x + a0.w / 2, VH * .977, 9, COL.muted, 'center', 600, a0.w); }   // 판타지 안내 한 줄 [제안·임시] — 장수 칸 바로 아래 작은 글자
    if (STORY_ON) OpeningVideo.drawStory(COUNTRIES[G.sel].key, VW * .49, VH * .11);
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
    const c = COUNTRIES[G.sel], st = duelStats(c), px = VW * .615, pw = VW * .30, cx = px + pw / 2;   // 오른쪽 끝을 비워 전체 화면 버튼 자리 (게임 1과 같은 칸, QA B2-015)
    UI.panel(px, VH * .05, pw, VH * .9);
    ctx.save(); ctx.globalAlpha = .9; ctx.fillStyle = 'rgba(255,209,102,.4)'; ctx.beginPath(); ctx.ellipse(cx, VH * .05 + 118, 34, 8, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    UI.hero(c.key, cx, VH * .05 + 118, 108, { sy: reduceMotion ? 1 : 1 + Math.sin(G.t * 2.2) * .015 });
    flagName(c, cx, VH * .05 + 138, 20, pw - 42);   // 화면 언어 나라 이름 (게임 1 EDDIE-108)
    UI.txt(`#${c.rank}`, cx, VH * .05 + 162, 17, COL.gold, 'center', 800);   // 시작 돈 가림 (GDD 0-13)
    const bars = [['heart', Math.round(st.hp), st.F / DUEL.POWER.first, COL.red],
      ['sword', st.melee.toFixed(1), st.F / DUEL.POWER.first, COL.fg],
      ['speed', Math.round(st.speed), st.S / DUEL.SPEED.first, COL.fg], ['bolt', DUEL.skillUses, 1, COL.glow]];
    bars.forEach(([ic, v, f, icc], i) => {
      const y = VH * .05 + 186 + i * 17;
      UI.I[ic](px + 22, y, 14, icc); UI.bar(px + 36, y - 4, pw - 84, 8, f, COL.glow); UI.txt(String(v), px + pw - 14, y, 11, COL.fg, 'right', 700);
    });
    // 소개 글 2줄: 칸 폭에 맞춰 줄바꿈하고 시작 버튼 위까지만 (게임 1 drawSelectInfo 그대로 — 예전엔 한 줄로 줄여 칸 밖으로 나갔어요, QA B2-015)
    const no = String(c.no).padStart(2, '0'), btnTop = VH * .95 - 54, lh = 13;
    let y = VH * .05 + 258;
    for (const n of [1, 2]) {
      const key = 'lore.pick.' + no + '.' + n, lore = I18N.t(key);
      if (lore === key || !lore.trim()) continue;
      ctx.save(); ctx.globalAlpha = 0; const lines = UI.para(n + '. ' + lore, cx, -999, 11, COL.muted, pw - 22, lh); ctx.restore();
      if (y + lines * lh > btnTop) break;   // 칸을 넘으면 그 줄은 안 그려요
      UI.para(n + '. ' + lore, cx, y + (lines - 1) * lh / 2 + 6, 11, COL.muted, pw - 22, lh); y += lines * lh + 3;
    }
    UI.btnWide('confirm', cx, VH * .95 - 32, Math.min(160, pw - 20), 44, 'play', t_('ui.01'), 'main');
  }

  // ---- 2.5D (B안, 사용자 "b안"): 바닥·벽·문은 3D, 장수·외계인·화폐는 판(빌보드), 효과·HUD는 2D를 원근에 맞춰 위에 겹쳐요 ----
  const HERO_BOX = { l: 80, t: 104, w: 160, h: 144, k: 2 };          // 장수 판: 발 기준 왼쪽 80 · 위 104 (무기 포함) · 2배 해상도
  const CELL_BODY = new URLSearchParams(location.search).get('cellbody') !== '0';
  const GROUND_BOX = { w: 76, h: 30, k: 2, stretch: 2.1 };           // 발밑 빛·화폐 고리 (2D 납작 타원을 바닥에 맞게 세로로 늘려요)
  const FX_H0 = { gunHit: 20, melee: 26, death: 22, core: 20, hit: 20, muzzle: 24, splash: 24, ring: 20, groundRing: 0, ghost: 0, skill: 0, jumpLand: 0 };   // 효과가 뜨는 높이 (바닥에서)
  const fighterArt = [], groundArcs = new Map();
  const mkCv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  // 캔버스를 비우고 (cx, cy) 가 가운데 오게 해서 그려요
  function paintBox(cv2, k, ox, oy, cx, cy, fn) {
    const c = cv2.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv2.width, cv2.height);
    c.setTransform(k, 0, 0, k, ox * k, oy * k); c.translate(-cx, -cy);
    paintTo(c, fn);
  }
  let fighterLayers, fighterOriginY;
  const artIds = new WeakMap();
  let nextArtId = 0;
  function fighterArtKey(im) {
    if (!im) return 0;
    if (!artIds.has(im)) artIds.set(im, ++nextArtId);
    return artIds.get(im);
  }
  const drawingKey = value => JSON.stringify(value, (_, v) => typeof v === 'number' ? Math.round(v * 1e7) / 1e7 : v);
  function fighterLayer(key, draw, cell, effect) {
    if (fighterLayers) fighterLayers.push({ key, draw, cell, effect });
    else draw();
  }
  function fighterCell(name, n, frame, y, height, foot, mo, draw) {
    const im = UI.img[name];
    if (!im?.naturalWidth) return;
    fighterLayer([fighterArtKey(im), n, frame, height, foot, y - (fighterOriginY ?? y), mo], () => drawCastOutline(mo, draw),
      !mo.white && !mo.castOutline && !mo.rot ? { name, n, frame, height, foot, mo, y, aspect: im.naturalWidth / (n * im.naturalHeight) } : null);
  }
  function fighterDir(c, folder, frame, h, mo) {
    const name = folder + '/' + c.key, im = UI.img[name];
    if (!im?.naturalWidth) return;
    const cols = Math.round(im.naturalWidth / im.naturalHeight);
    const n = folder === 'walk' ? (cols >= 18 ? 18 : 10) : folder === 'react2' ? cols : (cols >= 9 ? 9 : 5);
    const height = 60 * 128 / 112;
    fighterCell(name, n, frame, h.y, height, height * .03125, mo,
      () => UI.dirBody(c.key, frame, h.x, h.y, 60, mo, folder));
  }
  function drawFighterCell(cell, h, size, motion, options, orderOffset = 0) {
    const { mo, height, aspect } = cell;
    const sx = mo.sx || 1, sy = mo.sy || 1;
    const localX = mo.ox || 0, localY = cell.y - h.y + (mo.oy || 0) + (cell.foot - height / 2) * sy;
    if (Math.abs(localX) + height * aspect * Math.abs(sx) / 2 > HERO_BOX.l ||
        localY - height * Math.abs(sy) / 2 < -HERO_BOX.t ||
        localY + height * Math.abs(sy) / 2 > HERO_BOX.h - HERO_BOX.t) return false;
    const variant = recShadows.has(h) ? 'recording-shadow' : null;
    const tex = cell.n === 1 ? R3D.tex(cell.name, variant) : R3D.cellTex(cell.name, variant, cell.n, cell.frame, true);
    if (!tex) return false;
    // 원래 판의 아래 가운데를 회전축으로 써서 칸 중심을 옮겨요.
    const a = motion.rot, x = localX * size * motion.sx;
    const y = (localY - (HERO_BOX.h - HERO_BOX.t)) * size * motion.sy;
    R3D.sprite(tex, h.x, h.y, height * size, {
      ...motion, ox: motion.ox + x * Math.cos(a) - y * Math.sin(a),
      oy: motion.oy + x * Math.sin(a) + y * Math.cos(a),
      sx: motion.sx * sx, sy: motion.sy * sy, flip: mo.flip, alpha: motion.alpha * (mo.alpha ?? 1)
    }, { ...options, aspect, center: true, orderOffset, renderOrder: options.renderOrder == null ? undefined : options.renderOrder + orderOffset });
    return true;
  }
  let shakeX = 0, shakeY = 0;
  function updateShake() {
    let sx = 0, sy = 0;
    if (shakeEnabled() && !(G.scene === 'play' && combatFrozen())) {   // 카드 고르는 동안은 흔들림도 멈춰요 (흔들림 값은 그대로 두었다가 이어요)
      let shake = G.shake / 2;
      if (skillShakeEnabled()) {
        for (let i = 0; i < G.fx.length; i++) {
          const effect = G.fx[i];
          if (effect.type === 'skillShake') shake = Math.max(shake, effect.amount);
        }
      }
      if (shake > 0) { sx = (fxRand() * 2 - 1) * shake; sy = (fxRand() * 2 - 1) * shake; }
      if (G.kick && (recording || !reduceMotion || G.kick.amount == null)) {
        const { x, y, t, amount } = G.kick;
        const k = amount != null ? Math.max(0, 1 - t / .10)
          : t < .018 ? t / .018 : Math.max(0, 1 - (t - .018) / .08);
        sx += x * (amount ?? 2) * k; sy += y * (amount ?? 2) * k;
      }
    }
    shakeX = sx * recShakeMul; shakeY = sy * recShakeMul;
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
    const gz = groundAt(s.x, s.y);
    R3D.blob(s.x, s.y, 44, .65 * alpha, false, gz);
    R3D.sprite(tex, s.x, s.y, STRUCTURE_HEIGHT, { alpha }, { lift: gz, under: true });   // 구조물은 장수·효과보다 먼저(아래) 그려요 (2026-12-12)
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
      R3D.sprite(white, s.x, s.y, STRUCTURE_HEIGHT, { alpha }, { orderOffset: .01, shadow: false, lift: gz, under: true });
    }
  }

  // 세운 그림 상징물 뒤 장수 (사용자 2026-12-14 미국 맵 다섯가지 고쳐 ⑤): 상징물보다 뒤(발 y가 그림 앞줄보다 작음)·그림 위층에 올라서지 않은 장수의 몸통이
  //   화면에서 그림의 불투명한 부분과 겹치면 가려진 걸로(f.covered) — 구조물 뒤처럼 실루엣만 그려요. 세운 그림 13곳 모두(landmarkArt).
  const artMasks = new Map();
  function artMask(name) {
    if (artMasks.has(name)) return artMasks.get(name);
    const im = UI.img[name]; if (!im?.naturalWidth) return null;
    const w = 96, h = Math.max(1, Math.round(w * im.naturalHeight / im.naturalWidth)), cv = mkCv(w, h), c = cv.getContext('2d', { willReadFrequently: true });
    c.drawImage(im, 0, 0, w, h); let data = null; try { data = c.getImageData(0, 0, w, h).data; } catch { return null; }
    const mask = { w, h, data }; artMasks.set(name, mask); return mask;
  }
  function artHides(h) {
    const a = landmarkArt(); if (!a || h.dead) return false;
    if (lvl(h) >= (a.deco ? a.k + 1 : a.k) || h.y >= a.y1 - 2) return false;   // 그림 위층에 올라섰거나 그림 앞이면 안 가려요
    const mask = artMask(a.name); if (!mask) return false;
    const sin = Math.sin(Math.atan(TAN_PITCH)), cos = sin / TAN_PITCH, ax = a.cx;
    const bl = { ...R3D.proj(ax - a.w / 2, a.y1, a.base) }, tr = { ...R3D.proj(ax + a.w / 2, a.y1 - a.hgt * sin, a.base + a.hgt * cos) };
    const p = R3D.proj(h.x, h.y, (h.platLift || 0) + 28 * heroScale(h));
    const u = (p.x - bl.x) / ((tr.x - bl.x) || 1), v = (p.y - tr.y) / ((bl.y - tr.y) || 1);
    if (u < 0 || u > 1 || v < 0 || v > 1) return false;
    const i = (Math.min(mask.h - 1, Math.floor(v * mask.h)) * mask.w + Math.min(mask.w - 1, Math.floor(u * mask.w))) * 4 + 3;
    return mask.data[i] > 128;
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
  function drawHitReactFx(name, x, y, lift, q, ground = false, angle = 0) {
    if (q < 0 || q >= 1) return;
    const tex = R3D.cellTex('fx/react/' + name, null, 6, Math.floor(q * 6));
    if (!tex) return;
    if (ground) R3D.decal(tex, x, y, 94, 65, { lift, angle, order: 94, effect: true });
    else R3D.sprite(tex, x, y, 86, {}, { aspect: 1, lift, shadow: false, top: true });
  }
  function drawFighterReactFx(h) {
    const r = h.react, lift = h.platLift || 0;
    const hit = h.reactElement, age = hit ? G.combatT - hit.at : Infinity;
    if (age < .24 && hit.el && hit.el !== 'wind') {
      drawHitReactFx('elem-' + (hit.el === 'nature' ? 'earth' : hit.el), h.x, h.y, lift + fighterLift(h) + reactLift(h), age / .24);
    }
    const bind = activeStatus(h, 'root') || h.fernRootUntil > G.combatT;
    if (r?.kind === 'bind' || bind) {
      const el = r?.el || skillElement(activeStatus(h, 'root')?.id ?? 'newzealand-2');
      const q = r?.kind === 'bind' ? r.t / r.time : .65;
      drawHitReactFx(REACT_TILE[el] || 'bind-stone', h.x, h.y, lift, q, true);
    }
    if (!r) return;
    const angle = Math.atan2(r.ny, r.nx);
    if (r.kind === 'vortex' && reactPhase(r) === 'spin') {
      drawHitReactFx('vortex-wind', h.x, h.y, lift + reactLift(h), r.t / r.move);
    } else if (r.kind === 'wave' && r.t < r.move && !r.wall && !r.fall) {
      drawHitReactFx(r.el === 'water' ? 'skid-splash' : 'skid-dust', h.x - r.nx * 22, h.y - r.ny * 22, lift, r.t / r.move, true, angle);
    } else if (r.kind === 'drag') {
      drawHitReactFx('drag-mark', h.x - r.nx * 22, h.y - r.ny * 22, lift, r.t / r.time, true, angle);
    }
  }
  function groundArc(team) {
    if (!groundArcs.has(team)) {
      const { w, h, k } = GROUND_BOX;
      const cv = mkCv(w * k, h * k);
      const c = cv.getContext('2d');
      c.setTransform(k, 0, 0, k, w * k / 2, h * k / 2);
      c.strokeStyle = team === 'A' ? 'rgba(143,220,206,.65)' : 'rgba(252,156,140,.65)';
      c.lineWidth = 2;
      c.beginPath(); c.ellipse(0, 0, 26, 9, 0, 0, Math.PI * 2); c.stroke();
      groundArcs.set(team, R3D.canvasTex(cv));
    }
    return groundArcs.get(team);
  }
  function drawFighter(h = G.hero, slot = 0) {
    const hidden = h.covered, silhouette = recShadows.has(h);
    const GB = GROUND_BOX;
    let art = fighterArt[slot];
    if (!art) {
      const heroCv = mkCv(HERO_BOX.w * HERO_BOX.k, HERO_BOX.h * HERO_BOX.k), groundCv = mkCv(GB.w * GB.k, GB.h * GB.k);
      art = fighterArt[slot] = { heroCv, groundCv, heroTex: R3D.canvasTex(heroCv), groundTex: R3D.canvasTex(groundCv) };
    }
    const { heroCv, heroTex, groundCv, groundTex } = art;
    const ghostA = fighterAlpha(h), unseen = unseenBy(h);
    if (!hidden && !unseen && !h.dead) drawFighterReactFx(h);
    if (!recording && !hidden && !unseen) {
      const timer = invulnVisible(h) && !UI.img[INVULN_RING]?.naturalWidth ? Math.min(1, h.boostT / BAL.SKILL_TIME) : 0;
      const direction = Math.atan2(h.dir.y, h.dir.x), composite = timer > 0 || ghostA !== 1;
      const groundKey = drawingKey([h.team, composite ? direction : null, DUEL.landmark?.climb ? levelCol(lvl(h)) : null, h.jumpT > 0, timer]);
      if (groundKey !== art.groundKey) {
        paintBox(groundCv, GB.k, GB.w / 2, GB.h / 2, h.x, h.y, () => heroGround(h, composite));
        groundTex.needsUpdate = true;
        art.groundKey = groundKey;
      }
      const lift = h.platLift || 0;
      R3D.decal(groundTex, h.x, h.y, GB.w, GB.h * GB.stretch, { order: 45, alpha: ghostA, lift });
      if (!composite) R3D.decal(groundArc(h.team), h.x, h.y, GB.w, GB.h * GB.stretch,
        { order: 45.001, lift, arc: { direction, scaleX: GB.w / 26, scaleY: GB.h / 9 } });
    }
    const turtle = turtlePose(h), cannon = h.dead ? null : h.skillBattery?.mount();
    const eagle = eagleRidePose(h);
    const dashRide = dashRidePose(h);
    const mount = eagle || (dashRide?.name ? dashRide : null);
    const ride = mount || (turtle?.riding ? turtle : cannon || heroBodyRide(h));
    if (!hidden && !ride && !unseen) { const air = Math.min(1, (jumpLift(h) + reactLift(h)) / 50);   // 발밑 그림자: 뛰면 작고 옅게 (입체감)
      R3D.blob(h.x, h.y, 17 * heroScale() * (1 - .35 * air), (.92 - .4 * air) * ghostA, false, h.platLift || 0); }   // 맞는 반응으로 뜬 높이도 air에 (아래 줄)
    if (h.blockFx > 0 && UI.img['fx/block']?.naturalWidth) {   // 막기 표시: 디자인 흰·금 막기 불꽃 fx/block 6칸 × 0.05초 · 가산 (사용자 2026-12-13 방패 표시 빼기), 상대 쪽 몸 앞 · 2D·3D 장수 모두
      const d = h.dir || { x: 1, y: 0 }, fr = Math.min(5, Math.floor((GUARD.fx - h.blockFx) / .05));
      R3D.sprite(R3D.cellTex('fx/block', null, 6, fr), h.x + d.x * 18, h.y + d.y * 6 + 2, 80 * heroScale() / ACTOR_SCALE, {}, { aspect: 1, lift: (h.platLift || 0) + 20, shadow: false, top: true, add: true });
    }   // 발밑 그림자 진하게 (입체감, 2026-12-12)
    if (turtle) withCleanLayer('korea-1', 'body', () => drawTurtleArt(turtle));
    withCleanLayer(h.heroSkill?.source?.id, 'auraBack', () => drawSkillAura(h, false, ride));
    if (mount) {
      R3D.blob(mount.x, mount.y, 28, .4 * (1 - mount.lift / 200));
      addSceneBodyBounds(mount.x, mount.y, mount.lift, mount.size, mount.down);
      skillSheet(mount.name, null, 6, mount.frame, mount.x, mount.y + mount.down, mount.size, 1,
        { ground: mount.y, base: true, add: false, flip: mount.side < 0, lift: mount.lift, scene: true, renderOrder: SCENE_ORDER.mount, noCoat: oneBodyRide(h.heroSkill?.source?.id) });
    }
    if (mount && !mount.mounting) heroBodyPose(false, true, false, h);
    else {
      if (G.dbgArtLog) G.dbgArtLog.push({ name: 'hero/' + h.country.key, frame: 0, x: h.x, y: h.y, size: 0, alpha: 1, flip: false });   // 시험용 (rule033.js): 이 프레임에 장수 판을 그렸어요
      const hop = mount?.hop ?? dashRide?.hop ?? eagleHop(h);
      const bodyRide = mount ? null : ride;
      const persp = (h.platLift || 0) > 1 ? clamp(R3D.proj(h.x, h.y, 0).s / (R3D.proj(h.x, h.y, h.platLift).s || 1), .4, 1) : 1;   // 높이 올라간 만큼 원근으로 커지는 걸 되돌려요 (맵 개선 지시 3)
      const size = heroScale() * Math.min(1.2, 1 + .05 * (DUEL.landmark?.climb ? lvl(h) : 0)) * persp, hitMotion = fighterMotionOffset(h);   // 층마다 +5%만 (최대 +20%)   // 높은 층일수록 5%씩 크게 (사용자 2026-12-12, 디자인 층 구분)
      const recoil = h.skillRecoil;
      const age = recoil ? skillImpactDt(0, G.combatT - recoil.start, recoil.beat) / .22 : 1;
      const push = age < 1 && !reduceMotion ? Math.sin(Math.PI * age) : 0;
      const hpm = hitPoseMotion(h), hpc = hpm?.center ? ((HERO_BOX.h - HERO_BOX.t) + HERO_BOX.t * .45) * size * hpm.center : 0;   // 휩쓸림 회전 축 = 몸 가운데 (판 아래 끝 → 몸 가운데 거리)
      if (!hidden && !bodyRide && !h.dead && useModel(h)) {
        heroBodyPose(false, true, false, h);   // 3D 장수 모델 (시범): 보는 방향으로 돌고, 걸으면 살짝 통통, 칠 때 앞으로 기울어요
        const yaw = Math.atan2(h.dir.x, h.dir.y), walk = h.moving ? Math.abs(Math.sin(h.walkT * 11)) * 3 : 0, swing = h.atkT > 0 ? .28 : 0;
        const hp3 = hitPoseMotion(h);   // 맞는 동작도 3D 모델에 (옆으로 젖힘·넘어짐·떠오름)
        R3D.model(h.country.key, h.x + hitMotion.x, h.y, 74 * 1.3 * size,   /* 2D 장수와 겉보기 크기를 맞춰 1.3배 (디자인 v4, 2026-12-12) */ { yaw, lean: swing - (h.hitT > 0 ? .25 : 0), tilt: hp3 ? -hp3.rot : 0, bob: walk + fighterLift(h) + hitMotion.lift + (hp3?.oy || 0), lift: h.platLift || 0, alpha: ghostA, silhouette, flash: h.hitT > 0 && settings.flash ? .6 : 0 });
      } else {
        const motion = {
          alpha: unseen ? ghostA + .06 * Math.sin(G.t * 9) : ghostA,   // 투명(상대 화면): 옅은 일렁임 · 분신: 살짝 투명
          ox: hitMotion.x + (recoil?.x || 0) * push + (hpm?.center ? -hpc * Math.sin(hpm.rot) : 0),
          oy: (bodyRide ? bodyRide.riderY - bodyRide.y : -(hop ?? heroWaveLift(h)) - fighterLift(h) - hitMotion.lift) - (hpm?.oy || 0) - (hpm?.center ? hpc * (1 - Math.cos(hpm.rot)) : 0),
          rot: hpm?.rot || 0, sy: hpm?.sy || 1,
          sx: !reduceMotion && ['wind', 'lightning'].includes(h.reactElement?.el)
            ? 1 + .045 * Math.sin((G.combatT - h.reactElement.at) * 95) * clamp(1 - (G.combatT - h.reactElement.at) / .24, 0, 1)
            : 1
        };
        const options = {
          lift: h.platLift || 0,   /* 장수는 늘 단·건물 위로 보여요 (2026-12-12 "캐릭터 안 보여") */   // 진짜 3D 단: 실제 높이에 세우고 단 뒤로 가면 가려져요 · 지붕 위(2층)는 건물 그림 앞에
          aspect: HERO_BOX.w / HERO_BOX.h, below: (HERO_BOX.h - HERO_BOX.t) * size,
          shadow: !hidden && !ride && !unseen && !(h.dead && G.scene !== 'ending'), orderOffset: ride ? .01 : 0,
          top: hidden,
          renderOrder: hidden ? 100 + FIELD.H + 1 : h.heroSkill?.source && cleanTime - h.heroSkill.source.sceneStart < SCENE_SKILL.auraEnd + SCENE_SKILL.auraFade
            ? SCENE_ORDER.hero : undefined,
        };
        const layers = [];
        fighterLayers = layers;
        fighterOriginY = h.y;
        try { heroBody(bodyRide, hop != null, h); } finally { fighterLayers = null; fighterOriginY = null; }
        const body = layers.find(l => l.cell);
        const direct = CELL_BODY && !hidden && !bodyRide && !h.cast && !h.poseFollow && !h.throwM && !h.bowM &&
          body && layers.every(l => l === body || l.key[0] === 'weapon') &&
          (layers.length === 1 || (motion.alpha === 1 && (body.cell.mo.alpha ?? 1) === 1));
        const order = direct ? layers.indexOf(body) * .001 : 0;
        const drawn = direct && drawFighterCell(body.cell, h, size, motion, options, order);
        const remaining = drawn ? layers.filter(l => l !== body) : layers;
        if (remaining.length) {
          const key = drawingKey([silhouette, h.country.key, bodyRide ? [bodyRide.riderX - h.x, bodyRide.riderY - h.y] : null, remaining.map(l => l.key)]);
          if (key !== art.heroKey) {
            const paintHero = (canvas, draw) => paintBox(canvas, HERO_BOX.k, HERO_BOX.l, HERO_BOX.t, h.x, h.y, draw);
            if (silhouette && remaining.some(l => l.effect)) {
              // 발동 빛과 타격 표시를 몸·무기의 실루엣 앞뒤에 원래 색으로 겹쳐요.
              const bodyCv = art.shadowCv ||= mkCv(heroCv.width, heroCv.height);
              paintHero(bodyCv, () => remaining.forEach(l => { if (!l.effect) l.draw(); }));
              R3D.paintShadow(bodyCv.getContext('2d'));
              paintHero(heroCv, () => {
                for (const l of remaining) if (l.effect === 'back') l.draw();
                ctx.save();
                ctx.setTransform(1, 0, 0, 1, 0, 0);
                ctx.drawImage(bodyCv, 0, 0);
                ctx.restore();
                for (const l of remaining) if (l.effect === 'front') l.draw();
              });
            } else {
              paintHero(heroCv, () => remaining.forEach(l => l.draw()));
              if (silhouette) R3D.paintShadow(heroCv.getContext('2d'));
            }
            heroTex.needsUpdate = true;
            art.heroKey = key;
            art.outlineKey = null;
          }
          const color = hidden ? silhouette ? '#151c25' : fighterColor(h) : null;
          if (color && art.outlineKey !== color) {
            fighterOutline(art, color);
            art.outlineKey = color;
          }
          const offset = drawn && !order ? .001 : 0;
          R3D.sprite(hidden ? art.outlineTex : heroTex, bodyRide?.riderX ?? h.x, bodyRide?.y ?? h.y, HERO_BOX.h * size, motion,
            { ...options, orderOffset: options.orderOffset + offset, renderOrder: options.renderOrder == null ? undefined : options.renderOrder + offset });
        }
      }
    }
    if (turtle) withCleanLayer('korea-1', 'auraFront', () => drawTurtleArt(turtle, true));
    withCleanLayer(h.heroSkill?.source?.id, 'auraFront', () => drawSkillAura(h, true, ride));
    if (!hidden) drawInvulnShield(h, ride);
  }

  // 자동 카메라가 맵 밖(빈 공간)을 비추지 않게 (사용자 2026-12-13): 화면 네 모서리의 바닥 점이 맵 테두리 + 40 안에 들게 카메라를 안쪽으로 밀어요
  //   맵이 화면보다 좁은 방향은 맵 가운데 · 내 장수는 화면 가장자리 15% 안쪽에 남게 (장수가 보이는 게 우선이면 그만큼만 밀어요)
  const CAM_LOCK = { back: .35, center: true };   // 화면 고정 기본 (사용자 2026-12-14 "화면고정되게해줘", GDD 3-3 D-2): Y로 풀면 자유 카메라(예전처럼 2초 뒤 돌아옴 없이 그대로)
  const CAM_EDGE = { margin: 40, keep: .15, back: .02, artBack: .6, zoomStep: 1.05 };
  G.dbgCamEdge = CAM_EDGE;   // 시험용
  // 맵 밖(검은 곳) 안 비추기 (사용자 2026-12-14 미국 맵 다섯가지 고쳐 ①): 화면에 보이는 바닥 범위가 맵보다 크면 줌을 키우고, 맵 앞 가장자리(아래)는 넘지 않게 · 뒤쪽(위)은 바다·벽 장식이 있으니 back 비율만큼만 더 보여요.
  //   예전엔 바닥을 맵 가운데에 맞춰서 앞쪽(화면 아래)에 아무것도 없는 검은 띠가 생기고 상징물 꼭대기가 위 HUD에 잘렸어요. 장수를 안쪽 띠에 두려고 미는 양을 줄이던 것도 없앴어요(맵 안이면 늘 보여요).
  function camGround(fw, fh) {
    const P = [[0, 0], [fw, 0], [0, fh], [fw, fh]].map(([x, y]) => R3D.unproj(x, y, 0, {}));
    if (P.some(q => !q)) return null;
    return { x0: Math.min(P[0].x, P[2].x), x1: Math.max(P[1].x, P[3].x), y0: Math.min(P[0].y, P[1].y), y1: Math.max(P[2].y, P[3].y) };
  }
  function keepCamInMap(player) {
    const W = FIELD.W, H = FIELD.H, m = CAM_EDGE.margin, fw = fieldBox.w, fh = viewH, back = CAM_EDGE.back * H;
    const look = () => roomRenderer.follow(inRoom(cam.x), inRoom(cam.y), inRoom(cam.lift), cam.zoom, cam.shiftX, cam.shiftY, 0, 0);
    look();
    let s = camGround(fw, fh); if (!s) return;
    for (let i = 0; i < 6 && cam.zoom < maxZoom; i++) {   // 너무 넓게 보이면 딱 맞는 줌으로 (사용자 신고 2026-12-15 "게임 시작할때 화면에서 지진": 예전엔 5%씩 계단으로 키워서, 부드럽게 줄어드는 줌과 프레임마다 엎치락뒤치락 떨렸어요 → 넘친 비율만큼 한 번에 맞춰 같은 값에 머물러요)
      const over = Math.max((s.x1 - s.x0) / (W + 2 * m), (s.y1 - s.y0) / (H + m + back)); if (over <= 1.0005) break;
      cam.zoom = Math.min(maxZoom, cam.zoom * over); look(); s = camGround(fw, fh); if (!s) return;
    }
    const fix = (a0, a1, lo, hi) => a1 - a0 >= hi - lo ? (lo + hi - a0 - a1) / 2 : a0 < lo ? lo - a0 : a1 > hi ? hi - a1 : 0;
    const dx = fix(s.x0, s.x1, -m, W + m);
    const dy = s.y1 - s.y0 >= H + m + back ? H + m - s.y1 : fix(s.y0, s.y1, -m - back, H + m);   // 앞 가장자리 먼저 맞춰요 (앞쪽은 아무것도 없어서 검게 보여요)
    cam.x += dx; cam.y += dy;
    // 내 장수는 늘 화면 안쪽 띠(가장자리 keep) 안에 — 줌을 키워 두 장수가 다 안 들어가면 내 장수 쪽으로 옮겨요(장수가 보이는 게 우선)
    const lift = player.platLift || 0, kx = CAM_EDGE.keep * fw, ky = CAM_EDGE.keep * fh;   // 발밑 기준 (장수 1.2배로 커져 몸통 기준이면 발이 화면 아래 띠 밖으로 나가요)
    const inBand = () => { look(); const q = R3D.proj(player.x, player.y, lift); const mx = q.x < kx ? q.x - kx : q.x > fw - kx ? q.x - (fw - kx) : 0, my = q.y < ky ? q.y - ky : q.y > fh - ky ? q.y - (fh - ky) : 0; return { mx, my, s: q.s || 1 }; };
    for (let i = 0; i < 16; i++) { const b = inBand(); if (Math.abs(b.mx) < 1 && Math.abs(b.my) < 1) break; cam.x += b.mx / b.s * 1.2; cam.y += b.my / b.s * 1.2; }
    // 세운 그림 상징물(여신상 등) 꼭대기가 위 HUD 띠 밑으로 들어가면 카메라를 뒤로 조금씩 물려요 — 맵 뒤쪽은 artBack 비율까지만 더 보여요(HUD 띠가 어두워 거의 안 보여요)
    const art = landmarkArt(); if (!art) return;
    const ax = art.cx, hudY = (hudBottom() - fieldBox.y) / fieldBox.s + 8;
    const artSin = Math.sin(Math.atan(TAN_PITCH)), artCos = artSin / TAN_PITCH;
    for (let i = 0; i < 40; i++) {
      look(); const t = R3D.proj(ax, art.y1 - art.hgt * artSin, art.base + art.hgt * artCos); if (t.y >= hudY || t.x < 0 || t.x > fw) break;   // 그림은 카메라 쪽으로 기울어 서 있어요 (fitArtTop과 같은 계산)
      const g = camGround(fw, fh); if (!g || g.y0 - 24 < -m - CAM_EDGE.artBack * H) break;
      cam.y -= 24; if (inBand().my > 0) { cam.y += 24; break; }   // 내 장수가 화면 아래 띠 밖으로 나가면 멈춰요
    }
  }
  // 1대1 옥상 싸움 카메라 (맵-기준 6-5 "옥상이 화면에 다 들어오게 맞추고, 아래층·바닥은 배경으로만"): 옥상 네 귀퉁이(+뒤쪽 장수 머리)가 HUD 아래·화면 안에 다 들어오는 줌·자리를 한 번 구해 두고 거기에 머물러요
  const ROOF_CAM = { side: 36, top: 10, bottom: 30, head: 150 };
  let roofCamFit = null;
  function roofCamTarget(R, pad) {
    const fw = fieldBox.w, fh = viewH, lift = levelLift(R.k), hudY = (hudBottom() - fieldBox.y) / fieldBox.s + ROOF_CAM.top;
    const key = [G.run.map?.key, R.x0, R.y0, R.w, R.h, lift, fw, fh, Math.round(hudY), pad.toFixed(3)].join();
    if (roofCamFit?.key === key) return roofCamFit;
    const keep = { x: cam.x, y: cam.y, lift: cam.lift, zoom: cam.zoom, shiftX: cam.shiftX, shiftY: cam.shiftY };
    const look = () => roomRenderer.follow(inRoom(cam.x), inRoom(cam.y), inRoom(cam.lift), cam.zoom, cam.shiftX, cam.shiftY, 0, 0);
    Object.assign(cam, { x: R.cx, y: R.cy, lift: lift + 40, zoom: normalZoom, shiftX: 0, shiftY: pad / 2 });
    const box = () => { look();
      const P = [[R.x0, R.y0, ROOF_CAM.head], [R.x1, R.y0, ROOF_CAM.head], [R.x0, R.y0, 0], [R.x1, R.y0, 0], [R.x0, R.y1, 0], [R.x1, R.y1, 0]].map(([x, y, up]) => R3D.proj(x, y, lift + up));
      return { x0: Math.min(...P.map(q => q.x)), x1: Math.max(...P.map(q => q.x)), y0: Math.min(...P.map(q => q.y)), y1: Math.max(...P.map(q => q.y)), s: R3D.proj(R.cx, R.cy, lift).s || 1 }; };
    const top = hudY, bottom = fh - ROOF_CAM.bottom, availW = fw - 2 * ROOF_CAM.side, lo = Math.min(normalZoom, minCameraZoom(G.fighters[0]));
    for (let i = 0; i < 8; i++) {
      let b = box();
      cam.zoom = clamp(cam.zoom * Math.min(availW / (b.x1 - b.x0), (bottom - top) / (b.y1 - b.y0)), lo, maxZoom);
      b = box();
      cam.x += ((b.x0 + b.x1) / 2 - fw / 2) / b.s;
      cam.y += ((b.y0 + b.y1) / 2 - (top + bottom) / 2) / b.s * 1.2;
    }
    roofCamFit = { key, x: cam.x, y: cam.y, lift: cam.lift, zoom: cam.zoom, shiftX: 0, shiftY: pad / 2 };
    Object.assign(cam, keep);
    return roofCamFit;
  }
  G.dbgRoofCam = () => { const R = roofOnly(); if (!R || !roofCamFit) return null; const lift = levelLift(R.k);   // 시험용: 옥상 네 귀퉁이가 화면 어디에 그려지는지
    return { fit: roofCamFit, cam: { x: cam.x, y: cam.y, zoom: cam.zoom }, fw: fieldBox.w, fh: viewH, hudY: (hudBottom() - fieldBox.y) / fieldBox.s,
      pts: [[R.x0, R.y0], [R.x1, R.y0], [R.x0, R.y1], [R.x1, R.y1]].map(([x, y]) => { const q = R3D.proj(x, y, lift); return [Math.round(q.x), Math.round(q.y)]; }) }; };
  G.dbgCoinSpots = () => coinSpots();   // 시험용
  const cameraLift = f => 40 + (f.platLift || 0) + (['rise', 'vortex'].includes(f.react?.kind) ? reactLift(f) * .45 : 0);   // 장수 몸통 높이를 중심으로 층 높이도 따라가요
  function updateFieldCamera(player, dt) {
    const fb = fieldBox, w = fb.w * fb.s, h = viewH * fb.s;
    const pad = recording ? 0 : clamp((hudBottom() + 8 / U - fb.y) / h, 0, .5);
    const active = acceptsCamInput();
    const initial = !cam.ready;
    if (initial) {
      Object.assign(cam, { ready: true, tracking: true, x: player.x, y: player.y, zoom: normalZoom, lift: cameraLift(player),
        shiftX: 0, shiftY: pad / 2, returnX: 0, returnY: 0, manualAt: -Infinity });
    }
    if (active && cam.center) {
      camManual();
      Object.assign(cam, { x: player.x, y: player.y, lift: cameraLift(player), shiftX: 0, shiftY: pad / 2 });
    } else if (active && cam.touch.size >= 2) {
      camManual();
    } else if (active && mouse.on && !G.touchUI && !cam.auto) {   // 화면 끝 마우스 이동은 자유 카메라(Y로 풀었을 때)에서만 — 기본은 화면 고정 (사용자 2026-12-14 "화면고정되게해줘")
      const edge = cam.EDGE / U, speed = cam.SPEED / cam.zoom * dt;
      const dx = mouse.sx < edge ? -speed : mouse.sx > VW - edge ? speed : 0;
      const dy = mouse.sy < edge ? -speed : mouse.sy > VH - edge ? speed : 0;
      if (dx || dy) {
        camManual();
        const f = FIELD.floor;
        cam.x = clamp(cam.x + dx, f.x0, f.x1);
        cam.y = clamp(cam.y + dy, f.y0, f.y1);
      }
    }
    const auto = cam.auto && !player.dead && gameNow() / 1000 - cam.manualAt >= CAM_LOCK.back;   // 화면 고정: 휠·끌기로 잠깐 움직여도 손을 떼면 0.35초 뒤 바로 내 장수로
    const RC = roofOnly();
    if (auto && RC) {   // 1대1 옥상 싸움: 옥상 전체가 보이는 자리에 고정 (장수를 따라다니지 않아요)
      const T = roofCamTarget(RC, pad), follow = initial ? 1 : 1 - Math.exp(-dt * 10);
      for (const k of ['x', 'y', 'lift', 'zoom', 'shiftX', 'shiftY']) cam[k] += (T[k] - cam[k]) * follow;
      cam.tracking = true; cam.returnX = cam.returnY = 0;
    } else if (auto && (initial || active || G.run.phase !== 'fight')) {
      let foe, distance = Infinity;
      for (const f of G.fighters) {
        if (f.team === player.team || f.dead || f.clone) continue;
        const d = Math.hypot(f.x - player.x, f.y - player.y);
        if (d < distance) { foe = f; distance = d; }
      }
      const frame = { left: 32 / w - .5, right: .5 - 32 / w,
        top: pad / 2 + 32 / h - .5, bottom: .5 - pad / 2 - 42 / h };
      const closeZoom = clamp((630 - distance) / (630 - 150), 0, 1);   // 150 이내에서 최대 확대, 630부터 평소 배율
      let zoom = normalZoom + (maxZoom - normalZoom) * closeZoom;
      let shiftX = 0, shiftY = pad / 2;
      const minZoom = minCameraZoom(player);
      if (foe && frame.left < 0 && frame.right > 0 && frame.top < 0 && frame.bottom > 0) {
        const fit = roomRenderer.fitOpponent(inRoom(foe.x - player.x), inRoom(foe.y - player.y),
          inRoom(cameraLift(foe) - cameraLift(player)), frame, minZoom);
        zoom = clamp(Math.min(zoom, fit.zoom), minZoom, maxZoom);
        shiftX = CAM_LOCK.center ? 0 : clamp(fit.x, -.2, .2);   // 화면 고정: 내 장수가 가로 가운데 (거리 맞춤 줌은 그대로)
        shiftY += clamp(fit.y, -Math.min(.2, -frame.top), Math.min(.2, frame.bottom));
      }
      if (!cam.tracking) {
        cam.returnX = cam.x - player.x;
        cam.returnY = cam.y - player.y;
        cam.tracking = true;
      }
      const follow = initial ? 1 : 1 - Math.exp(-dt * 10);   // 약 0.3초에 목표 차이의 95%를 따라가요
      cam.returnX *= 1 - follow;
      cam.returnY *= 1 - follow;
      cam.x = player.x + cam.returnX;
      cam.y = player.y + cam.returnY;
      cam.lift += (cameraLift(player) - cam.lift) * follow;
      cam.shiftX += (shiftX - cam.shiftX) * follow;
      cam.shiftY += (shiftY - cam.shiftY) * follow;
      cam.zoom += (zoom - cam.zoom) * (initial ? 1 : 1 - Math.exp(-dt * (zoom < cam.zoom ? 10 : 5)));
    } else if (!auto) cam.tracking = false;
    if (auto && !RC) keepCamInMap(player);
    roomRenderer.follow(inRoom(cam.x), inRoom(cam.y), inRoom(cam.lift), cam.zoom, cam.shiftX, cam.shiftY, inRoom(shakeX), inRoom(shakeY));
  }

  function drawField(dt) {
    const fb = fieldBox;
    sceneBodyBounds.length = 0;
    elemCoatSpots.length = 0;
    sceneFlightPrev = sceneFlightDrawn; sceneFlightDrawn = new Set();   // 주인공 판정은 그리는 순서 때문에 앞 프레임 것도 봐요
    if (!R3D.begin()) { ctx.fillStyle = COL.side; ctx.fillRect(0, 0, VW, VH); return; }
    const player = myFighter();
    updateShake();
    if (DUEL.landmark?.climb) roomRenderer.lightLevel?.(lvl(player));
    updateFieldCamera(player, dt);
    updateMouseGround();
    if (aim) aim.t = aim.key ? cursorTarget() || autoTarget() : aimPoint(aim);
    for (const s of G.structures) drawStructure(s);
    drawLandmarkObject();
    drawCoinSpots();
    drawTransRings();
    if (roomRenderer.landmark3dOn) roomRenderer.landmarkOcclude?.(G.fighters.filter(f => !f.dead && !f.covered).flatMap(f => [55, 15].map(up => [inRoom(f.x), inRoom((f.platLift || 0) + up * heroScale(f)), inRoom(f.y)])), 1 / 60);   // 상징물 다리·아치(에펠탑)·1대1 옥상 난간이 장수를 가리면 반투명 — 몸통·발 두 점(난간은 발 쪽만 가려요)
    if (!recording) drawZone();
    for (const item of G.items) {
      const texture = R3D.tex('item/' + item.cur);
      R3D.blob(item.x, item.y, ITEM_RADIUS, .42, false, groundAt(item.x, item.y));
      R3D.sprite(texture, item.x, item.y, 25, {}, { lift: 4 + groundAt(item.x, item.y) });   // 화폐·아이템은 늘 보이게 (2026-12-12)
    }
    let slot = 0;
    for (const f of G.fighters) withFighter(f, () => {
      f.covered = structureHides(f) || artHides(f);   // 세운 그림 상징물 뒤도 (⑤)
      drawFighter(f, slot++);
      if (f.covered || unseenBy(f)) return;   // 상대 화면의 투명 장수: 상태 표시도 숨겨요
      drawStatuses(f);
      drawZoneFoot(f);
      drawKoreaBurn(f, fighterLift(f));
      if (f.skillAfter) drawSkillAfter(f, f.x, f.y, fighterLift(f));
    });
    for (const f of G.fighters) if (f.sand && !f.covered && !f.dead) drawSand(f, f.x, f.y, 60 * heroScale(f), null);   // 이스라엘 모래 (게임 1 SAND)
    if (DUEL.landmark?.cover && !DUEL.landmark.climb) { const tex = R3D.tex(DUEL.landmark.cover); if (tex) R3D.decal(tex, FIELD.W / 2, FIELD.H / 2, FIELD.W, FIELD.H, { order: 100 + FIELD.H + 2, top: true, lift: .2 }); }   // 맵 덮개 (여신상 윗부분): 장수보다 앞에
    drawMelee3();   // 장수별 3타 효과 (게임 1 HIT_FX)
    drawReactsGround();   // 원소 반응 표식 (게임 1)
    drawBigFxFloor(); drawBigWeather3D();   // 큰 급 스킬 바닥 균열·빛기둥·날씨 (게임 1 BIG_FX)
    if (G.obstacles?.length) drawObstacles();   // 장애물 세우는 스킬 (게임 1 OBST)
    drawLandFlames();   // 맵 화로 불꽃 (B2-017)
    for (const s of G.shots) if (!s.skill) R3D.blob(s.x, s.y, 7, .3);
    for (const s of G.eshots) R3D.blob(s.x, s.y, 5, .28);
    const zx = fb.x, zy = fb.y, zw = fb.w * fb.s, zh = viewH * fb.s;
    ctx.save(); ctx.translate(zx, zy); ctx.scale(fb.s, fb.s);
    R3D.clipArena(ctx);
    drawBigFxGround();
    const at = (x, fy, fn) => { const p = R3D.proj(x, fy, groundAt(x, fy)); ctx.save(); ctx.translate(p.x, p.y); ctx.scale(p.s, p.s); ctx.translate(-x, -fy); fn(); ctx.restore(); };   // 그 자리 층 높이에 (2026-12-13)
    for (const e of G.fx) {
      const k = e.t / e.life;
      if (e.t < 0 || e.kind === 'corpse' || e.type === 'skillShake' || e.type === 'motion' || e.type === 'batteryImpact' || hidesBasicEffect(e)) continue;
      if (e.clean && !cleanVisible(e.clean)) continue;
      const id = e.cleanId ?? e.source?.id;
      withCleanLayer(id, 'act', () => drawFieldEffect(e, k));
    }

    function drawFieldEffect(e, k) {
      if (e.kind === 'hitReactWall') {
        drawHitReactFx('wall-hit', e.x, e.y, e.lift, k);
        return;
      }
      if (e.kind === 'hitReactMark') {
        R3D.blob(e.x, e.y, 23, .4 * (1 - k), false, e.lift);
        return;
      }
      if (e.type === 'alienImpact') {
        if (settings.flash) drawImpactSpark(e.x, e.y, e.height, e.t, e.angle,
          SKILL_COL[e.owner.country.key]?.[e.source?.n - 1]?.[1], e.size);
        return;
      }
      if (['skillTrace', 'skillContact', 'skillBurst'].includes(e.type)) return drawSkillImpact(e);
      if (e.type?.startsWith('korea')) { drawKoreaFloor(e); return drawKoreaEffect(e); }
      if (e.type === 'flight') return drawLaunchedSkill(e, k);
      if (e.type === 'art' && (['front', 'orbit', 'trail'].includes(e.mode) || (e.seqDash && skillSequence(e.img)))) { const h = e.owner ?? G.hero; return at(h.x, h.y, () => drawRepresentative(e, h)); }
      if (e.type === 'aimFlash') return;
      if (e.kind === 'groundRing') {
        const size = e.r ? e.r * 2 : 16 + 32 * k;
        // 바닥 효과는 원소 룬 고리·파동 그림으로 그려요
        if (e.r ? runeRing(e.x, e.y, size / 2, skillElement(e.source?.id || G.country.key + '-' + (G.hero.heroSkill?.n || 1)), .6 * (1 - k), 1, true)
          : floorFit('motion-ring', Math.min(5, Math.floor(k * 6)), e.x, e.y, size / 2, size / 2, { alpha: .7 * (1 - k), color: '#cbb794', order: 95 })) return;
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
        else if (e.kind === 'elemShot') { if (e.when === 'muzzle') elemCell(e.img, e.t < .05 ? 0 : 1, e.x, e.y, e.a, 35, 1); else FX.cell(e.img, 6, e.t < .15 ? 4 : 5, e.x, e.y, 0, 85, e.t < .15 ? 1 : 1 - (e.t - .15) / .25); }   // 탄 맞을 때 터짐 55 → 85 (디자인 fx v2 2배 그림, 2026-12-13 "화면에서 작아 보이면 키워")
        else if (e.kind === 'alienFx') FX.cell(e.name, 6, Math.min(5, k * 6), e.x, e.y - (e.ring ? 0 : e.size * .2), 0, e.size, e.ring ? .55 + .45 * k : 1 - k * .4);   // 터짐·순간이동 그림 6칸 (도착 고리는 점점 진하게)
      });
      if (clipFx) ctx.restore();
    }
    drawSkills(at);
    drawReactsTop(at);   // 원소 반응 터짐·감전 줄 (게임 1)
    for (const s of G.shots) {
      const lift = s.kind === 'sling' ? Math.sin(Math.min(1, s.age / (s.lob != null ? s.age + s.life : .5)) * Math.PI) * 22 : s.kind === 'quake' ? -22 : 0;   // 충격파는 바닥에
      if (s.skill) withCleanLayer(s.source?.id, 'act', () => drawSkillShot(s));
      else at(s.x, s.y, () => drawShotS(s, lift));
    }
    for (const p of G.parts) {
      if (!showParticle(p)) continue;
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
    R3D.render(zx * U, zy * U, zw * U, zh * U);
    drawBigVignette();
    if (!recording) {
      drawCoinCountdown(zx, zy, fb.s);
      drawZoneArrow(zx, zy, fb.s);
      drawZoneHud(zx, zy, fb.s);
      drawOffFighters(zx, zy, fb.s);
    }
    const hv = UI.img['extra/hurt-vignette'], hq = G.hurtAt != null ? (cleanTime - G.hurtAt) / .06 : 6;
    if (hv?.naturalWidth) {   // 게임 1 피격 빨간 테두리 그림 (r57): 화면 전체, 0.06초/칸 한 번 — 그림이 있으면 코드 테두리 대신
      if (hq < 6 && settings.flash) { const cw = hv.naturalWidth / 6, ox = VW * .05, oy = VH * .05; ctx.save(); ctx.globalAlpha *= .45; ctx.drawImage(hv, Math.floor(hq) * cw, 0, cw, hv.naturalHeight, -ox, -oy, VW + ox * 2, VH + oy * 2); ctx.restore(); }   // 피격 빨간 테두리는 옅게 (가장자리만, 맵 개선 지시 6)
    } else if (G.hurtFlash > 0 && settings.flash) { ctx.strokeStyle = `rgba(255,90,95,${G.hurtFlash / .15 * .8})`; ctx.lineWidth = 10; ctx.strokeRect(fb.x + 5, fb.y + 5, fb.w * fb.s - 10, viewH * fb.s - 10); }
  }

  // 단 위 상징물 (근정전·여신상, 디자인 map3d/<나라>-hall·statue 투명 그림): 단 가운데 뒤쪽에 세워요 — 장수가 앞뒤로 지나가요
  const TAN_PITCH = Math.tan((roomRenderer.PITCH || 56) * Math.PI / 180);   // 카메라 내려다보는 각 (render3d PITCH)
  function landmarkArt() {
    const L = DUEL.landmark, key = G.run?.map?.key; if (!L?.climb || !key || L.model) return null;   // 3D 상징물 모델 층이면 세운 그림은 없어요
    if (faceImg(L.artLevel || 2, 0) && !L.keepArt) return null;   // 층 상자 윗면 그림이 있으면 세운 건물 그림은 안 써요 (keepArt: 상자 위에 그대로 세움 — 미국 여신상, 디자인 2026-12-12)
    const part = ['hall', 'statue'].find(p => UI.img['map3d/' + key + '-' + p]?.naturalWidth); if (!part) return null;
    const k = L.artLevel || 2, name = 'map3d/' + key + '-' + part, B = rectOf(k) || L, im = UI.img[name];
    const deco = L.artMode !== 'roof';   // deco = 2층 돌 상자 위에 세운 장식(디자인 28곳 상징물, 2026-12-12) · roof = 그림 속 지붕·받침에 서기(미국 여신상)
    let w = (B.x1 - B.x0) * (deco ? (L.keepArt ? .56 : .7) : 1.15), hgt = w * im.naturalHeight / im.naturalWidth;   // 상자 위에 세운 정면 상징물(keepArt)은 조금 작게 — 화면 위로 잘리지 않게 (기획 2026-12-13)
    const cap = FIELD.H * (deco ? .42 : .8); if (hgt > cap) { w *= cap / hgt; hgt = cap; }   // 세로로 높은 상징물은 맵 높이 비율로 묶어요 (장식 42% · 여신상 80%)
    const ctr = deco && L.artCenter != null;   // 세운 그림 13곳 (맵-기준 6-4 ②-1, 사용자 2026-12-14): 3층 판 정가운데에 몸통 가운데를 맞춰 세워요 — 그림 속 몸통이 한쪽으로 치우친 나라는 artCenterX로 옮겨요
    const a = { name, part, B, y1: deco ? (B.y0 + B.y1) / 2 + (ctr ? 0 : (B.y1 - B.y0) * .12) : B.y1, k, base: deco ? levelLift(k) : levelLift(k - 1), hgt, w, deco,
      cx: (B.x0 + B.x1) / 2 - (ctr ? (L.artCenter - .5) * w : 0), ctr };
    if (ctr && L.artFit !== name + w) { L.artFit = name + w; L.artBody = artFoot(a); }   // 판 가운데 그림 발밑만 막아요 (장수는 그림 둘레를 돌아다녀요)
    if (!deco && L.artFit !== name + hgt) {   // 그림 위 층(지붕) 네모의 앞뒤 깊이를 그림 속 지붕 띠 두께에 맞춰요 — 뒤쪽으로 너무 깊으면 장수가 지붕 위 하늘에 떠 보여요
      L.artFit = name + hgt; let y1 = B.y1;
      for (let j = k; j <= maxLvl(); j++) { const f = (L.roof || ROOF_FRAC[part])[j - k], R = rectOf(j); if (!f || !R) break; R.y1 = y1; R.y0 = y1 - Math.max(80, (f[1] - f[0]) * hgt / TAN_PITCH); y1 = R.y0; }
    }
    return a;
  }
  function artFoot(a) {   // 그림 맨 아래 10% 줄에서 칠해진 칸 폭 = 발(받침) 폭 → 그 층 판 위에 얕은 막힘 띠
    const m = artMask(a.name); let lo = .35, hi = .65;
    if (m) { let l = m.w, r = -1; for (let y = Math.floor(m.h * .9); y < m.h; y++) for (let x = 0; x < m.w; x++) if (m.data[(y * m.w + x) * 4 + 3] > 128) { l = Math.min(l, x); r = Math.max(r, x); }
      if (r > l) { lo = l / m.w; hi = (r + 1) / m.w; } }
    const x0 = a.cx + a.w * (lo - .5), x1 = a.cx + a.w * (hi - .5), d = clamp((x1 - x0) * .25, 20, 60);
    return { k: a.k, rects: [{ x0, x1, y0: a.y1 - d, y1: a.y1 + 6 }] };
  }
  function fitArtTop() {
    const L = DUEL.landmark, design = L?.artTop;
    if (!design) return;
    const a = landmarkArt();
    if (!a) return;
    const sin = Math.sin(Math.atan(TAN_PITCH)), cos = sin / TAN_PITCH;
    const x = u => a.cx + a.w * (u - .5);
    const y1 = a.y1 - design.front * a.hgt * sin;
    const y0 = y1 - (design.back - design.front) * a.hgt / sin;   // 카메라를 보는 그림의 높이 비율을 수평 윗면의 앞뒤 깊이로 바꿔요
    const [left, right] = design.x, bounds = [left, ...design.block.flat(), right];
    const lanes = [];
    for (let i = 0; i < bounds.length; i += 2) lanes.push({ x0: x(bounds[i]), x1: x(bounds[i + 1]), y0, y1 });
    const lane = lanes.reduce((best, q) => q.x1 - q.x0 > best.x1 - best.x0 + .01 ? q : best);
    let zone = { x: (lane.x0 + lane.x1) / 2, y: (y0 + y1) / 2, r: Math.max(150, Math.min(DUEL.zone?.r ?? 250, (lane.x1 - lane.x0) / 2)) };
    if (design.zone) {   // 디자인이 자리를 준 맵(미국: 받침 앞 가장자리 가운데, 작게 — 디자인 2026-12-13): 가운데가 막혀 있어도 원이 양옆 통로 앞쪽에 걸쳐요
      zone = { x: x(design.zone[0]), y: y1 - 4, r: design.zone[1] };
      const st = lanes.map(q => ({ x: clamp(zone.x, q.x0 + 14, q.x1 - 14), y: y1 - 14 })).sort((p, q) => Math.hypot(p.x - zone.x, p.y - zone.y) - Math.hypot(q.x - zone.x, q.y - zone.y))[0];
      zone.stand = st;   // AI가 서러 갈 자리 = 원 가운데에서 가장 가까운 통로 앞 끝
    }
    zone.k = L.up.length + 2;   // 구역 층 = 이 윗면 (가운데가 막힌 자리여도 층을 따로 들고 있어요)
    L.up.push({ artSurface: true, from: a.k, x0: x(left), x1: x(right), y0, y1, lift: a.base + design.front * a.hgt * cos,
      lanes, ladders: design.ladder.map(x), zone });
    const body = L.mapKey === 'france' ? [[0, .3], [.7, 1]] : [[.05, .95]];
    L.artBody = { k: a.k, rects: body.map(([lo, hi]) => ({ x0: x(lo), x1: x(hi), y0: y1 - 24, y1 })) };   // 아래층은 그림 몸통이 닿는 좁은 띠만 막아요
  }
  function keepOffArt(h) {
    const L = DUEL.landmark, k = lvl(h), R = rectOf(k);
    if (h.ramp || G.run?.land3d) return;   // 3D 상징물 모델이 서는 맵: 세운 그림이 없으니 그림 발 자리도 안 막아요 (모델은 옥상 뒤에 서요)
    if (R?.artSurface && inRect(R, h.x, h.y) && !inLevel(k, h.x, h.y)) {
      const edges = R.lanes.flatMap(q => [q.x0 + .5, q.x1 - .5]);
      h.x = edges.reduce((best, x) => Math.abs(x - h.x) < Math.abs(best - h.x) ? x : best);   // 윗면에서 몸통·굴뚝·물에 닿으면 통로 가장자리에서 멈춰요
    }
    if (k !== L.artBody?.k) return;
    for (const B of L.artBody.rects) {
      if (h.x > B.x0 - h.r && h.x < B.x1 + h.r && h.y > B.y0 - h.r && h.y < B.y1 + h.r) pushOutOf(h, B);
    }
  }
  function drawLandmarkObject() {
    if (roomRenderer.landmark3dOn) return;   // 3D 상징물 모델이 서 있으면 세운 그림은 안 그려요
    const a = landmarkArt(); if (!a) return;
    R3D.sprite(R3D.tex(a.name), a.cx, a.y1, a.hgt, {}, { lift: a.base, under: true });   // 그 층 네모 앞쪽에 발을 두고 세워요 (구조물처럼 장수·효과보다 먼저)
  }
  // 건물 그림 위 층 (사용자 신고 2026-12-12 "지붕 위에 안 올라가진다"): 건물 그림이 세워진 판이라, 그 층 장수는 그림 속 지붕 높이에 서게 맞춰요(앞쪽 = 처마 · 뒤쪽 = 용마루)
  //   그림 속 높이 비율 [앞, 뒤]: 층마다 하나 (한국 5층: 아래 지붕 · 위 지붕 꼭대기)
  const ROOF_FRAC = { hall: [[.5, .86]], statue: [[.22, .30]] };
  // 돌진이 층을 넘는 중 = 공중 (기획 확정 2026-12-13): 돌진 중엔 clampFighter가 층(h.level)을 지나는 자리 맨 위 층(topLevelAt)으로 바로 바꾸고,
  //   몸 높이(platLift)는 그 층 높이(liftFor)로 따라 올라가거나(0.1초쯤) 떨어지는(중력) 중이에요 → 둘이 2 넘게 다르면 '층을 넘는 중'.
  //   지난 프레임과 층이 다른 그 순간(높이를 아직 못 따라감)도 같은 차이로 잡혀요. 계단·사다리(h.ramp)는 걸어서 오르내리는 길이라 넘는 중이 아니에요
  const dashCrossing = h => !!DUEL.landmark?.climb && !h.ramp && Math.abs((h.platLift || 0) - liftFor(h)) > 2;
  function liftFor(h) {
    if (h.ramp) return rampLift(h.ramp, h);   // 계단·사다리 위
    const k = lvl(h); if (k <= 0) return 0;
    const a = landmarkArt(), plain = levelLift(k);
    if (!a || a.deco || k < a.k) return plain;   // 장식 상징물: 2층 돌 상자 윗면 높이 그대로
    const f = (DUEL.landmark.roof || ROOF_FRAC[a.part])[k - a.k]; if (!f) return plain;
    const R = rectOf(k) || a.B, t = clamp((R.y1 - h.y) / ((R.y1 - R.y0) || 1), 0, 1);
    const lift = a.base + a.hgt * (f[0] + (f[1] - f[0]) * t) - (a.y1 - h.y) * TAN_PITCH;   // 그림 판(앞쪽 y1)에서 뒤로 간 만큼 화면에서 올라가 보이니 그만큼 빼요 (카메라와 상관없이 같은 값)
    return Number.isFinite(lift) ? Math.max(levelLift(k - 1) + 10, lift) : plain;
  }


  // 화폐 나오는 자리 (GDD 2-11): 6곳 모두 바닥에 늘 옅은 금빛 원, 나오기 3초 전부터 그 원이 밝아지며 깜빡여요
  const COIN_SPOT_COL = '#d9b45a';
  // 점령 구역 바닥 원 (금색, 보라·분홍·네온 없음): 예고 3초는 깜빡이며 커지고, 켜지면 고리 두 겹 + 옅은 금빛 바닥
  const ZONE_COL = '#E2B23C', ZONE_DANGER = '#E0503C';
  function zoneBeam(c, lift, alpha) {   // 점령 원 가운데 금빛 기둥 (디자인 zone-beam 6칸 0.1초 반복, 가산, 세로로 2.6배) — 그림이 없으면 건너뛰어요
    const tex = R3D.cellTex('extra/zone-beam', null, 6, Math.floor(G.t / .1) % 6); if (!tex) return;
    R3D.sprite(tex, c.x, c.y, Math.max(140, c.r * .9), { sy: 2.6, alpha }, { aspect: 1, add: true, top: true, shadow: false, lift, renderOrder: 100 + c.y + 60 });
  }
  function drawZone() {
    const r = G.run, Z = DUEL.zone; if (!Z || G.scene !== 'play' || !r || r.phase !== 'fight') return;
    const soon = r.roundT + 1e-9 >= Z.start - Z.warn; if (!soon) return;
    const c = zoneC(), k = zoneLvl(c), lift = levelLift(k), on = zoneOn(r), d = c.r * 2 * 96 / 86;
    const surface = rectOf(k);
    const decal = (tex, size, opts) => {
      if (c.flat) { R3D.decal(tex, c.x, c.y, size, size, { ...opts, lift, top: true }); return; }   // 넓게 줄어드는 동안: 꼭대기 높이에 맨 앞으로 (바닥에 그리면 큰 건물 판 밑에 가려요) — 판정은 층과 상관없이 원 안 평면 자리
      if (surface?.artSurface) {
        for (const clip of surface.lanes) R3D.decal(tex, c.x, c.y, size, size, { ...opts, lift, top: true, clip });
      } else R3D.decal(tex, c.x, c.y, size, size, { ...opts, lift });
    };
    if (!on) {
      const progress = (r.roundT - (Z.start - Z.warn)) / Z.warn, alpha = .35 + .45 * (.5 + .5 * Math.sin(G.t * 10));
      const size = d * (.6 + .4 * progress);
      if (surface?.artSurface) decal(zoneMark(ZONE_COL, 'disc'), size, { alpha: alpha * .28, order: 88 });   // 좁은 윗면에서도 점령 예고가 보여요
      decal(zoneMark(ZONE_COL), size, { alpha, order: 89 });
      zoneBeam(c, lift, .4 + .2 * progress);   // ② 예고: 흐린 빛기둥
      return;
    }
    const me = G.fighters[0], out = me && !me.dead && !inZone(me), danger = out && me.zoneLeft <= Z.danger, col = danger ? ZONE_DANGER : ZONE_COL;
    { const strong = zoneSeen <= 10 || r.roundT - (r.zoneOnT ?? r.roundT) < 3 || danger;   // ① 빛기둥: 상징물에 가려도 보이게(맨 앞) · 11판부터 켜질 때 3초만 진하게
      zoneBeam(c, lift, strong ? 1 : .35); }
    if (out && me) {   // ④ 원 밖이면 내 발밑에 원 쪽 금색 화살표 (화면 안이어도)
      const a = Math.atan2(c.y - me.y, c.x - me.x), tex = R3D.cellTex('extra/zone-arrow', null, 6, Math.floor(G.t / .08) % 6);
      if (tex) R3D.decal(tex, me.x + Math.cos(a) * 46, me.y + Math.sin(a) * 46, 96, 96, { angle: a, lift: me.platLift || 0, top: true, order: 91, alpha: danger ? 1 : .9 });
      else R3D.decal(zoneMark(col), me.x + Math.cos(a) * 46, me.y + Math.sin(a) * 46, 40, 40, { lift: me.platLift || 0, top: true, order: 91 });
    }
    decal(zoneMark(col, 'disc'), d, { alpha: .16, order: 88 });
    decal(zoneMark(col), d, { alpha: danger ? .65 + .35 * Math.sin(G.t * 12) : .8, order: 89 });
    decal(zoneMark(col), d * .97, { alpha: .55, order: 89 });
  }
  // 화면 밖이면 가장자리에 금색 화살표 + 내 밖 시계 숫자
  // 점령 원 글자 표시 (사용자 2026-12-14 ②③⑤): ② 켜지기 전 원 위에 "○초 뒤 여기!"(4판부터 숫자만) ③ 켜질 때 화면 가운데 안내(처음 3판) ⑤ 원 밖이면 내 머리 위 체력 줄 옆에 밖 시계(5초부터 빨강)
  function drawZoneHud(zx, zy, k) {
    const r = G.run, Z = DUEL.zone; if (!Z || G.scene !== 'play' || r?.phase !== 'fight') return;
    const c = zoneC(), lift = levelLift(zoneLvl(c)), on = zoneOn(r), me = G.fighters[0];
    if (!on && r.roundT + 1e-9 >= Z.start - Z.warn) {
      const p = R3D.proj(c.x, c.y, lift), sx = zx + p.x * k, sy = zy + p.y * k, n = Math.max(1, Math.ceil(Z.start - r.roundT));
      const text = zoneSeen < 3 ? t_('zone.here').replace('{n}', n) : String(n);
      UI.txt(text, sx, sy - 34 / U, (zoneSeen < 3 ? 20 : 30) / U, ZONE_COL, 'center', 900);
    }
    if (G.zoneBanner) {
      const b = G.zoneBanner; b.t += 1 / 60; const a = Math.min(1, b.t / .15, (b.life - b.t) / .3);
      if (a <= 0) G.zoneBanner = null;
      else { ctx.save(); ctx.globalAlpha *= a; UI.rr(VW / 2 - 190 / U, VH * .36 - 26 / U, 380 / U, 52 / U, 12 / U, 'rgba(15,17,22,.78)', ZONE_COL, 2 / U); UI.txt(b.text, VW / 2, VH * .36, 24 / U, '#FFF3D6', 'center', 900, 360 / U); ctx.restore(); }
    }
    if (on && me && !me.dead && !inZone(me)) {
      const hd = heroHead(me, reactLift(me)), left = Math.max(0, me.zoneLeft ?? Z.out), red = left <= Z.danger, x = hd.x + 46 / U, y = hd.y - 16 / U;
      UI.circ(x, y, 13 / U, 'rgba(10,11,15,.8)', red ? ZONE_DANGER : ZONE_COL, 2 / U);
      UI.txt(String(Math.ceil(left)), x, y + 1 / U, 15 / U, red ? ZONE_DANGER : ZONE_COL, 'center', 900);
    }
  }
  function drawZoneArrow(zx, zy, k) {
    const r = G.run, Z = DUEL.zone; if (!Z || G.scene !== 'play' || r?.phase !== 'fight' || r.roundT + 1e-9 < Z.start - Z.warn) return;
    const fb = fieldBox, c = zoneC(), p = R3D.proj(c.x, c.y, levelLift(zoneLvl(c))), sx = zx + p.x * k, sy = zy + p.y * k;
    const safe = safeArea();
    const x0 = Math.max(fb.x, safe.l) + 34, x1 = Math.min(fb.x + fb.w * fb.s, VW - safe.r) - 34;
    const y0 = Math.max(fb.y + 34, hudBottom() + 8 / U + 34), y1 = Math.min(fb.y + viewH * fb.s, VH - safe.b) - 34;
    if (x0 > x1 || y0 > y1 || (sx >= x0 && sx <= x1 && sy >= y0 && sy <= y1)) return;
    const me = G.fighters[0], left = zoneOn(r) && me && !me.dead ? me.zoneLeft ?? Z.out : null, col = left != null && left <= Z.danger && !inZone(me) ? ZONE_DANGER : ZONE_COL;
    let cx = clamp(sx, x0, x1), cy = clamp(sy, y0, y1);
    const a = Math.atan2(sy - (fb.y + viewH * fb.s / 2), sx - (fb.x + fb.w * fb.s / 2));
    {
      const buttons = G.touchUI ? Object.values(btnPos()) : [], clear = (x, y) => clearsSideHud(x, y, 34) && buttons.every(b => Math.hypot(x - b.x, y - b.y) >= b.r + 10 + 28);   // 버튼 여유 10에 화살표가 차지하는 반경도 더해요
      if (!clear(cx, cy)) {
        let best = Infinity, bx = cx, by = cy;
        const tryEdge = (x, y) => { const d = Math.hypot(x - cx, y - cy); if (d < best && clear(x, y)) { best = d; bx = x; by = y; } };
        for (let x = x0; x < x1; x += 4) { tryEdge(x, y0); tryEdge(x, y1); }
        for (let y = y0; y < y1; y += 4) { tryEdge(x0, y); tryEdge(x1, y); }
        tryEdge(x1, y1);
        if (best === Infinity) return;
        cx = bx; cy = by;
      }
    }
    ctx.save(); ctx.translate(cx - Math.cos(a) * 10, cy - Math.sin(a) * 10);
    ctx.fillStyle = 'rgba(40,28,10,.85)'; ctx.strokeStyle = col; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(0, 0, 16, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.save(); ctx.rotate(a); ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(32, 0); ctx.lineTo(18, -11); ctx.lineTo(18, 11); ctx.closePath(); ctx.fill(); ctx.restore();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = '900 14px system-ui,sans-serif'; ctx.fillStyle = col;
    if (left != null && left < Z.out) ctx.fillText(Math.ceil(left), 0, 1); else { ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.lineWidth = 2; ctx.stroke(); }
    ctx.restore();
  }
  // 이름 옆 밖 시계: 구역 안에서 다 채우면 체크, 그전에는 남은 초
  function zoneTag(f, x, y, size = 12, align = 'right') {
    const Z = DUEL.zone; if (!Z || !f || f.dead || !zoneOn(G.run)) return;
    const inside = inZone(f), left = f.zoneLeft ?? Z.out, col = inside ? ZONE_COL : left <= Z.danger ? ZONE_DANGER : COL.fg;
    const w = size * 2.6, x0 = align === 'right' ? x - w : x;
    ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(x0 + size * .5, y, size * .42, 0, Math.PI * 2); ctx.stroke();
    if (inside) { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x0 + size * .5, y, size * .18, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
    UI.txt(inside && left >= Z.out ? '✓' : left.toFixed(1), x0 + size * 1.15, y, size, col, 'left', 900);
  }
  const coinSoon = () => { const r = G.run, c = r?.coin; if (!c || c.x == null || r.phase !== 'fight') return null; const left = c.spawn - r.roundT; return left > 0 && left <= DUEL.coins.warn ? { c, left } : null; };
  function drawTransRings() {   // 초월 연출 (디자인 d6626d2): 발밑 고리 trans-ring(12초에 한 바퀴) · 몸 빛 trans-aura(장수 뒤, 1.5초 주기 밝기 .75~1, 화질 '낮음'에선 끔) — 그림이 없으면 예전 임시 고리
    if (G.scene !== 'play') return;
    const ring = UI.img['extra/trans-ring']?.naturalWidth ? R3D.tex('extra/trans-ring') : null, aura = UI.img['extra/trans-aura']?.naturalWidth ? R3D.tex('extra/trans-aura') : null;
    for (const f of G.fighters) {
      if (!f.trans || f.dead || f.covered || unseenBy(f)) continue;
      const k = heroScale(f), lift = f.platLift || 0;
      if (ring) R3D.decal(ring, f.x, f.y, 120 * k, 120 * k, { alpha: .9, order: 89, lift: lift + 1, angle: G.t * Math.PI * 2 / 12 });
      else R3D.decal(zoneMark(TRANS.col), f.x, f.y, 110 * k, 110 * k, { alpha: .8 + .2 * Math.sin(G.t * 2.4), order: 89, lift: lift + 1 });
      if (aura && qualityLevel !== 'low') R3D.sprite(aura, f.x, f.y - 3, 70 * k * 1.45, { alpha: .75 + .25 * (.5 + .5 * Math.sin(G.t * Math.PI * 2 / 1.5)) }, { lift: lift + fighterLift(f) - (f.platLift || 0), add: true });
    }
  }
  function drawCoinSpots() {
    if (G.scene !== 'play' || !G.run?.coin) return;
    const soon = coinSoon();
    for (const s of coinSpots()) {
      if (G.items.some(i => Math.hypot(i.x - s.x, i.y - s.y) < 1)) continue;
      const lit = soon && soon.c.x === s.x && soon.c.y === s.y ? 1 - soon.left / DUEL.coins.warn : -1;
      const size = lit < 0 ? 52 : 52 + 14 * lit;
      const alpha = lit < 0 ? .26 : .7 + .3 * (.5 + .5 * Math.sin(G.t * 12));
      R3D.decal(zoneMark(COIN_SPOT_COL), s.x, s.y, size, size, { alpha, order: 90, lift: groundAt(s.x, s.y) });
      if (lit >= 0) R3D.decal(zoneMark(COIN_SPOT_COL), s.x, s.y, size * .62, size * .62, { alpha: alpha * .8, order: 90, lift: groundAt(s.x, s.y) });   // 곧 나올 자리: 안쪽 고리 하나 더
    }
  }
  function clearsSideHud(x, y, radius) {
    if (!showSideHud()) return true;
    const box = sideHud(), cards = Object.keys(myFighter()?.itemCards ?? {}).length;
    const bottom = box.y + box.h + (cards ? (46 + (cards - 1) * 38) / U : 0);
    return x - radius >= box.x + box.w || x + radius <= box.x || y + radius <= box.y || y - radius >= bottom;
  }
  function clearSideX(x, y, radius, right) {
    return clearsSideHud(x, y, radius) ? x : Math.min(right, sideHud().x + sideHud().w + radius);
  }

  // 화면 밖 장수 (자유 카메라, 2026-12-13): 가장자리에 국기 + 화살표 — 내 편 하늘색, 상대 주황
  function drawOffFighters(zx, zy, k) {
    if (G.scene !== 'play') return;
    const fb = fieldBox, me = myFighter(), x0 = fb.x + 30, x1 = fb.x + fb.w * fb.s - 30, y0 = Math.max(fb.y + 30, hudBottom() + 8 / U + 30), y1 = fb.y + viewH * fb.s - 40;
    if (x0 > x1 || y0 > y1) return;
    for (const f of G.fighters) {
      if (f.dead || f.clone || unseenBy(f)) continue;
      const p = R3D.proj(f.x, f.y, cameraLift(f), true), sx = zx + p.x * k, sy = zy + p.y * k;
      if (sx >= x0 && sx <= x1 && sy >= y0 && sy <= y1) continue;
      const cy = clamp(sy, y0, y1), cx = clearSideX(clamp(sx, x0, x1), cy, 30, x1), a = Math.atan2(sy - (fb.y + viewH * fb.s / 2), sx - (fb.x + fb.w * fb.s / 2)), col = f.team === me.team ? '#5AC8FA' : '#FF8A3D';
      ctx.save(); ctx.translate(cx - Math.cos(a) * 8, cy - Math.sin(a) * 8);
      ctx.fillStyle = 'rgba(12,14,18,.82)'; ctx.strokeStyle = col; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.save(); ctx.rotate(a); ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(29, 0); ctx.lineTo(17, -9); ctx.lineTo(17, 9); ctx.closePath(); ctx.fill(); ctx.restore();
      if (f.country?.iso) UI.flag(f.country.iso, -9, -6, 18, 12);
      ctx.restore();
    }
  }
  // 3·2·1 숫자 (원 위) · 화면 밖이면 가장자리에 화살표 + 숫자
  function drawCoinCountdown(zx, zy, k) {
    const soon = coinSoon(); if (!soon) return;
    const fb = fieldBox, p = R3D.proj(soon.c.x, soon.c.y, 26 + groundAt(soon.c.x, soon.c.y)), sx = zx + p.x * k, sy = zy + p.y * k, n = Math.ceil(soon.left);
    const x0 = fb.x + 26, x1 = fb.x + fb.w * fb.s - 26, y0 = Math.max(fb.y + 26, hudBottom() + 8 / U + 30), y1 = fb.y + viewH * fb.s - 26;
    if (x0 > x1 || y0 > y1) return;
    const off = sx < x0 || sx > x1 || sy < y0 || sy > y1 || !clearsSideHud(sx, sy, 26);
    const cy = clamp(sy, y0, y1), cx = clearSideX(clamp(sx, x0, x1), cy, 30, x1), pop = 1 + .25 * (1 - (soon.left % 1 || 1));
    ctx.save();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (off) {
      const a = Math.atan2(sy - (fb.y + viewH * fb.s / 2), sx - (fb.x + fb.w * fb.s / 2));
      ctx.translate(cx - Math.cos(a) * 10, cy - Math.sin(a) * 10);
      ctx.fillStyle = 'rgba(40,28,10,.8)'; ctx.strokeStyle = COIN_SPOT_COL; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.save(); ctx.rotate(a); ctx.fillStyle = COIN_SPOT_COL; ctx.strokeStyle = 'rgba(40,28,10,.8)';
      ctx.beginPath(); ctx.moveTo(30, 0); ctx.lineTo(16, -11); ctx.lineTo(16, 11); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
      ctx.font = '900 16px system-ui,sans-serif'; ctx.fillStyle = COIN_SPOT_COL; ctx.fillText(n, 0, 1);
    } else {
      ctx.translate(sx, sy); ctx.scale(pop, pop);
      ctx.font = '900 22px system-ui,sans-serif'; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(40,28,10,.85)'; ctx.strokeText(n, 0, 0);
      ctx.fillStyle = COIN_SPOT_COL; ctx.fillText(n, 0, 0);
    }
    ctx.restore();
  }

  // 장수별 3타 효과 (게임 1 EDDIE-4): 장수 판보다 조금 뒤(같은 바닥 y에서 먼저)에 — 무기 색이 가려지지 않게
  // 화면에서 본 공격 방향 → 오른쪽을 보는 그림을 맞추는 법: 왼쪽이면 좌우만 뒤집고 거울 각도로 (EDDIE-74)
  const faceTo = (x, y, a) => { const p0 = { ...R3D.proj(x, y) }, p1 = R3D.proj(x + Math.cos(a) * 10, y + Math.sin(a) * 10); let rot = Math.atan2(p1.y - p0.y, p1.x - p0.x); const flip = Math.cos(rot) < 0; if (flip) rot = Math.atan2(Math.sin(rot - Math.PI), Math.cos(rot - Math.PI)); return { rot, flip }; };
  function drawMelee3() {
    for (const e of G.fx) {
      if (e.kind === 'hit3' || e.kind === 'dust') {   // 3타 큰 불꽃 · 맞을 때 발밑 먼지 (디자인 A-3 공용, 6칸)
        if (e.t < 0) continue; const k = Math.min(1, e.t / e.life), fr = Math.min(5, Math.floor(k * 6)), tex = R3D.cellTex('fx/' + e.kind, null, 6, fr); if (!tex) continue;
        if (e.kind === 'hit3') R3D.sprite(tex, e.x, e.y + 2, 120, { alpha: 1 - Math.max(0, k - .7) / .3 }, { aspect: 1, add: true, effect: true, shadow: false, lift: e.lift + 10, renderOrder: 100 + e.y + 40 });
        else R3D.sprite(tex, e.x, e.y + 3, 46, { alpha: .9 * (1 - k * .5) }, { aspect: 1, effect: true, shadow: false, lift: e.lift, renderOrder: 100 + e.y + 1 });
        continue;
      }
      if (e.kind === 'meleeMark' && e.t >= 0) {   // 맞은 자리 원소 문양 (prep mark 마지막 칸)
        const tex = R3D.cellTex('skill/prep/mark-' + e.el, null, 6, 5);
        if (tex) R3D.decal(tex, e.x, e.y, 64, 64, { alpha: .85 * (1 - e.t / e.life), order: 94, add: true, effect: true });
        continue;
      }
      if (e.kind !== 'melee3' || e.t < 0 || e.owner?.covered) continue;
      const k = Math.min(1, e.t / e.life), alpha = 1 - Math.max(0, k - .6) / .4;
      if (e.img === 'spin') { const tex = R3D.cellTex('fx/melee-spin', null, 6, Math.min(5, Math.floor(k * 6))); if (tex) R3D.decal(tex, e.x, e.y, e.size * 1.5, e.size * 1.5 * SKILL_FLOOR_RATIO, { alpha, order: 96, effect: true }); continue; }
      const tex = R3D.cellTex('fx/' + e.img, null, 6, Math.min(5, Math.floor(k * 6))); if (!tex) continue;
      const { rot, flip } = faceTo(e.x, e.y, e.a);
      R3D.sprite(tex, e.x, e.y, e.size, { alpha, rot, flip, oy: -26, sy: e.flipY ? -1 : 1 }, { center: true, add: true, shadow: false, effect: true, renderOrder: 100 + e.hy - .5 });
    }
  }

  function heroGround(h = G.hero, includeAim = true) {
    const rgb = h.team === 'A' ? '143,220,206' : '252,156,140';
    // 발밑: 금빛(돈 비율, 0.25~0.9) + 보는 방향 금빛 호
    if (invulnVisible(h) && !UI.img[INVULN_RING]?.naturalWidth) { const q = Math.min(1, h.boostT / BAL.SKILL_TIME), red = h.boostT <= .5; ctx.save(); ctx.lineCap = 'round';   // 무적 남은 시간 (style-guide C안): 발밑 고리가 12시부터 시계 방향으로 남은 만큼, 0.4초 남으면 빨강
      ctx.strokeStyle = 'rgba(201,206,214,.25)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(h.x, h.y, 22, 22 * .35, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = red ? '#FF6B6B' : '#C9CED6'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.ellipse(h.x, h.y, 22, 22 * .35, 0, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * q); ctx.stroke(); ctx.restore(); }
    { const ga = .55;
      ctx.save(); ctx.translate(h.x, h.y); ctx.scale(1, .32); ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 30); g.addColorStop(0, `rgba(${rgb},${ga * .75})`); g.addColorStop(.55, `rgba(${rgb},${ga * .35})`); g.addColorStop(1, `rgba(${rgb},0)`);
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 30, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
    if (DUEL.landmark?.climb) {   // 층 구분 발밑 원 (사용자 2026-12-12, 디자인 levels-mock): 바닥 흰 · 1층 하늘 · 2층 초록 · 3층 주황 · 4층 금 (3단 맵은 2층 = 금)
      const k = lvl(h), cols = [0, 1, 2, 3, 4].map(levelCol);
      ctx.save(); ctx.globalAlpha = h.jumpT > 0 ? .3 : .85; ctx.strokeStyle = cols[Math.min(k, cols.length - 1)];   /* 점프 중엔 흐리게 — 착지한 층처럼 안 보이게 (맵 개선 지시 2) */ ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(h.x, h.y, 20, 7, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    }
    if (!includeAim) return;
    const da = Math.atan2(h.dir.y, h.dir.x);
    ctx.strokeStyle = `rgba(${rgb},.65)`; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(h.x, h.y, 26, 9, 0, da - .35, da + .35); ctx.stroke();   // 보는 방향 호: 옅게·짧게 (디자인팀)
  }
  function heroBody(ride, hopping, h = G.hero) {
    const skillPose = skillPoseActive(h);
    // 연결 스킬의 판정은 기존 무기 끝 좌표를 계속 사용해요.
    if (skillPose || hopping) heroBodyPose(false, true, false, h);
    if (ride) {
      if (!skillPose) heroBodyPose(false, true, false, h);
      heroBodyPose(skillPose, false, false, h);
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
    if (h.dead && G.scene !== 'ending') { const k = Math.min(1, h.deadT / .6); mo.alpha = 1 - k * (downArt(h) ? .3 : .5); if (!downArt(h)) mo.sy = 1 - k * .35; }   // 누운 그림이면 납작하게 하지 않고 조금만 옅게
    else if (!skillPose && h.swing) {
      const s = h.swing, t1 = SWING.wind, t2 = t1 + SWING.strike, ca = Math.cos(s.ang), sa = Math.sin(s.ang);
      let lunge;
      if (FX.GUN[c.key]) { frame = s.t < .06 ? 5 : 6; lunge = s.t < .06 ? -1 * s.t / .06 : s.t < .11 ? -1 + 4 * (s.t - .06) / .05 : s.t < .23 ? 3 * (1 - (s.t - .11) / .12) : 0; }   // 총검: 내지를 때 몸 3px 앞으로
      else if (s.t < t1) { frame = 5; lunge = -3 * (s.t / t1); }
      else if (s.t < t2) { frame = 6; const k = (s.t - t1) / SWING.strike; lunge = -3 + 9 * (1 - Math.pow(1 - k, 3)); }
      else { frame = 6; lunge = 6 * (1 - (s.t - t2) / SWING.follow); }
      if (s.step === 2 && s.move && !reduceMotion) {   // 3타: 동작대로 앞으로(돌진 찌르기·뛰어 내려찍기는 더 멀리) — 그림만
        const u = Math.min(1, s.t / .16), far = HIT_STEP[s.move] ?? 24;
        lunge += far * (1 - Math.pow(1 - u, 3)) * (s.t > .2 ? Math.max(0, 1 - (s.t - .2) / .08) : 1);
        if (s.move === 'leap' || s.move === 'smash') mo.oy = (mo.oy || 0) - 18 * Math.sin(Math.min(1, s.t / .2) * Math.PI);
      }
      if (!reduceMotion) {
        mo.ox = ca * lunge; mo.oy = (mo.oy || 0) + sa * lunge * .6;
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
    if (castTailOn(h) && Math.floor(h.castTail * 12) % 2 === 0) mo.alpha = .45;   // 스킬 무적이 끝나기 전 1초: 깜빡임 (기절·일어난 뒤 무적과 같은 12Hz)
    mo.castOutline = castingInvuln || (h.skillT > 0 && !(h.boostT > 0) && !h.dead);
    if (stunShown(h) && !h.dead) {   // 기절 잘 보이게 (사용자 2026-12-09, 디자인 style-guide '새 효과'): 노란 테두리 깜빡 + 좌우 3px 20Hz 흔들림
      if (Math.floor(G.t * 8) % 2 === 0) { mo.castOutline = true; mo.outline = STUN_COL; }
      if (!reduceMotion) mo.ox = (mo.ox || 0) + Math.sin(G.t * Math.PI * 40) * 3;
    }
    if (h.hitT > 0 && settings.flash) mo.white = true;
    const silhouette = recShadows.has(h);
    if (silhouette) mo.castOutline = mo.white = false;
    const skill = h.heroSkill;
    const age = skill ? G.combatT - skill.start : Infinity;
    const stage = skill?.source?.id;
    // 프랑스2 백마 돌진·그리스2 번개 창 (게임 1 373ee927): 돌진하는 동안 장수 자리에 단계 그림 hero 칸 — 속도 꼬리(fx1)는 drawStagedFx(drawDashTrail)에서
    const DH = DASH_HERO[stage], hd = h.dash;
    if (!tipOnly && !h.dead && DH && hd && hd.source === skill.source && UI.img[stageArt(stage, 'hero')]?.naturalWidth) {
      const name = stageArt(stage, 'hero'), cell = dashHeroCell(stage, hd), height = 60 / .75 * DH.size;
      const pose = { flip: Math.cos(hd.a0) < 0, alpha: mo.alpha, white: mo.white, castOutline: mo.castOutline };
      fighterLayer(['dash-hero', fighterArtKey(UI.img[name]), stage, cell, pose], () => drawCastOutline(pose, () => UI.cellSprite(name, 6, cell, h.x, h.y + 2.5, height, pose)));
      return;
    }
    // 이탈리아2 전진 찌르기 (게임 1 사용자 확정 2026-12-13): 연사로 전진하는 동안 몸 그림(body)을 걷기-찌르기 고리로 — 찌름 칸이 연사 한 발(판정·섬광)과 같은 때에 (판정·피해·시간은 그대로)
    const MARCH = ITALY2_MARCH[stage], mb = h.barrage;
    if (!tipOnly && !h.dead && MARCH && mb && mb.source === skill.source && UI.img[MARCH.art]?.naturalWidth) {
      const iv = (mb.mod.time || SKB.BARRAGE_TIME) / mb.N, mf = Math.floor(MARCH.cells[0] + (MARCH.cells[1] - MARCH.cells[0]) * mb.t / iv + 1e-6) % 6;   // 발 k(= k·iv초)에 찌름 칸
      const d = dirArt(MARCH.art, mb.ang, Math.cos(mb.ang) < 0);   // 16방향 그림이 있으면 조준 각도 칸 — 왼쪽은 좌우 뒤집기
      const height = 60 / .75 * MARCH.size, pose = { flip: d.flip, alpha: mo.alpha, white: mo.white, castOutline: mo.castOutline };
      fighterLayer(['march', fighterArtKey(UI.img[d.name]), stage, mf, pose], () => drawCastOutline(pose, () => UI.cellSprite(d.name, 6, mf, h.x, h.y + 2.5, height, pose)));
      return;
    }
    if (!tipOnly && !h.dead && stage && STAGE_ART[stage] && age >= 0 && age < .6) {
      const name = stageArt(stage, 'hero');
      if (UI.img[name]?.naturalWidth) {
        const pose = { flip: Math.cos(skill.a) < 0, alpha: mo.alpha, white: mo.white, castOutline: mo.castOutline };
        const frame = Math.min(5, Math.floor(age / .1 + 1e-9));
        const height = 60 / .75, width = height * UI.img[name].naturalWidth / (6 * UI.img[name].naturalHeight);
        let stageGlow;
        if (ELEM_COAT.skills[stage]) {   // 장수 단계 그림에도 빛 (게임 1 EDDIE-5 2026-12-12, 게임 2 2026-12-13) — 장수를 그리는 바로 이 자리에만
          const glow = elemCoatGlow(name, 6, frame, width, height, stage, false);
          const cy = 2.5 - height * (.5 - .03125);
          if (glow) stageGlow = () => {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = pose.alpha ?? 1;
            ctx.translate(h.x, h.y + cy);
            if (pose.flip) ctx.scale(-1, 1);
            ctx.drawImage(glow.cv, -width * (.5 + glow.padX), -height * (.5 + glow.padY),
              width * (1 + 2 * glow.padX), height * (1 + 2 * glow.padY));
            ctx.restore();
          };
          const p = R3D.proj(h.x, h.y), scale = p.s * heroScale();
          elemCoatSpot(stage, p.x, p.y + cy * scale, width * scale, height * scale);
        }
        if (silhouette && stageGlow) fighterLayer(['stage-glow', stage, frame, pose], stageGlow, null, 'back');
        fighterLayer(['stage', fighterArtKey(UI.img[name]), stage, frame, pose], () => {
          if (!silhouette) stageGlow?.();
          drawCastOutline(pose, () => UI.cellSprite(name, 6, frame, h.x, h.y + 2.5, height, pose));
        });
        return;
      }
    }
    if (hopping) {
      Object.assign(mo, { ox: 0, oy: 0, rot: 0, sx: 1, sy: 1 });
      frame = 0;
    }
    if (!tipOnly) {
      applyHitReact(h, mo);
      applySandLook(h, mo);
    }   // 맞는 쪽 반응·모래 (게임 1 REACT·SAND, 그림만 — 판정 그대로)
    const scorched = !tipOnly && !mo.white && h.reactElement?.el === 'fire' && G.combatT - h.reactElement.at < .18;
    if (scorched) fighterLayer(['scorch'], () => { ctx.save(); ctx.filter = 'brightness(0.8)'; });
    const drewHero = drawHero8(h, c, mo, skillPose, tipOnly, cannonStill, hopping);
    if (tipOnly) return;
    if (!drewHero) {
      const upright = { ...mo, rot: G.scene === 'ending' && G.ending.fell ? mo.rot : 0 };
      const name = 'sheet/' + c.key, height = 60 * 160 / 124;
      fighterCell(name, 7, frame, h.y, height, height * 2 / UI.img[name]?.naturalHeight, upright,
        () => UI.frame(c.key, frame, h.x, h.y, 60, upright));
    }   // 8방향 그림이 없으면 예전 동작 시트
    if (scorched) fighterLayer(['scorch-end'], () => ctx.restore());
    if (h.hitT > 0 && !settings.flash) {   // '번쩍임 끔'일 때 피격 표시: 머리 위 작은 fx/block 28px (디자인 2026-12-13 — hurt-shield 대신)
      const hs = UI.img['fx/block'];
      if (hs?.naturalWidth) {
        const frame = Math.min(5, Math.floor((1 - h.hitT / HURT_SHIELD_T) * 6)), cw = hs.naturalWidth / 6;
        fighterLayer(['hurt', fighterArtKey(hs), frame], () => {
          ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(hs, frame * cw, 0, cw, hs.naturalHeight, h.x - 14, h.y - 92, 28, 28); ctx.restore();
        }, null, 'front');
      }
    }
  }

  function drawCastOutline(mo, drawBody) {
    if (!mo.castOutline) return drawBody();
    ctx.save();
    const col = mo.outline || '#fff', w = mo.outline ? 2 : 1;   // 기절: 노란 테두리를 두껍게 (그림 칸 기준 2px ≈ 화면 4px)
    if (UI.FILTER_OK && !mo.white) ctx.filter = `drop-shadow(0 0 ${w}px ${col})` + (mo.outline ? ` drop-shadow(0 0 ${w}px ${col})` : '');
    else { ctx.shadowColor = col; ctx.shadowBlur = w * 2; }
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
    const f = bowFrame(h), im = bowImg(h), sc = f.sc, art = UI.img['extra/bow-korea'];
    const tipV = BOW.tipV * sc * f.sx, nock = bowPt(f, 0, tipV + f.pull), t1 = bowPt(f, -BOW.tipU * sc, tipV), t2 = bowPt(f, BOW.tipU * sc, tipV);
    if (art?.naturalWidth) {   // 디자인 각궁 (EDDIE-65 6묶음): 1 느슨 → 4 가장 당김 → 5 떨림 → 6, 시위가 칸 오른쪽 = 장수 쪽
      const m0 = h.bowM, snap = f.snapT, frame = m0 && !m0.rel ? Math.min(3, Math.round(f.pull / 10 * 3)) : snap != null && snap < .08 ? 4 : snap != null && snap < .16 ? 5 : 0;
      const cw = art.naturalWidth / 6, k = 2 * BOW.tipU * sc / 433;
      ctx.save(); ctx.translate(f.cx, f.cy); ctx.rotate(f.ang + Math.PI); ctx.scale(f.wob, f.wob);
      ctx.drawImage(art, frame * cw, 0, cw, art.naturalHeight, -210 * k, -256 * k, 512 * k, 512 * k); ctx.restore();
    } else {
    ctx.save(); ctx.translate(f.cx, f.cy); ctx.rotate(f.ang + Math.PI / 2); ctx.scale(f.wob, f.wob * f.sx);   // 당기면 가로(조준 축) 0.9배 · 놓으면 1.08 → 1
    if (im) ctx.drawImage(im, -96 * sc, -80 * sc, 192 * sc, 160 * sc); ctx.restore();
    }
    ctx.save(); if (!art?.naturalWidth) { ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(t1.x, t1.y); ctx.lineTo(nock.x, nock.y); ctx.lineTo(t2.x, t2.y); ctx.stroke(); }   // 시위: 그림이 없을 때만 코드 V자
    const m = h.bowM;
    if (m?.skill && !m.rel) {
      drawProp(h.country.key + '-1', nock.x + f.ca * 24, nock.y + f.sa * 24, 0, m.ang, 1, false, true);
    } else if (m && !m.rel) {   // 시위에 걸린 화살 28px (촉이 활 앞으로)
      const hx = nock.x + f.ca * 28, hy = nock.y + f.sa * 28;
      if (UI.strip('shot-arrow', 4, 0, nock.x + f.ca * 14, nock.y + f.sa * 14, 40, 40, Math.atan2(f.sa, f.ca))) { ctx.restore(); return; }   // 시위에 걸린 화살 = 디자인 shot-arrow 0칸 (EDDIE-78 ⑥, 길이 ≈ 28px)
      ctx.strokeStyle = '#8A5A2B'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(nock.x, nock.y); ctx.lineTo(hx - f.ca * 5, hy - f.sa * 5); ctx.stroke();
      ctx.fillStyle = '#D9D2C5'; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx - f.ca * 7 - f.sa * 3.5, hy - f.sa * 7 + f.ca * 3.5); ctx.lineTo(hx - f.ca * 7 + f.sa * 3.5, hy - f.sa * 7 - f.ca * 3.5); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(nock.x - f.sa * 3, nock.y + f.ca * 3); ctx.lineTo(nock.x + f.ca * 6, nock.y + f.sa * 6); ctx.lineTo(nock.x + f.sa * 3, nock.y - f.ca * 3); ctx.stroke();
    }
    if (!m?.skill && f.snapT != null && f.snapT < .05 && !UI.strip('fx-gunhit-core', 4, 1 + f.snapT / .05 * 2, nock.x, nock.y, 34, 34, 0, 1, true)) { ctx.globalAlpha = 1 - f.snapT / .05; UI.circ(nock.x, nock.y, 4, '#FFFFFF'); }   // 놓는 순간 시위 가운데 흰 섬광 지름 8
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
      if (!reduceMotion) m.hist.slice(-2).reverse().forEach((p, i) => {
        fighterLayer(['trail-weapon', p.hx, p.hy, p.a, alpha, i], () => drawWeapon(h, c, h.x + p.hx, h.y + p.hy, p.a, (alpha ?? 1) * (i ? .17 : .35)));
      });
      m.hist.push({ hx: hx - h.x, hy: hy - h.y, a }); m.arc.push({ x: hx - h.x + Math.cos(a) * L, y: hy - h.y + Math.sin(a) * L, t: m.t });
    }
    if (!reduceMotion && m.arc.length > 1) fighterLayer(['trail', m.t, m.arc, fighterArtKey(UI.img['extra/throw-trail'])], () => {
    if (!reduceMotion && m.arc.length > 1 && UI.img['extra/throw-trail']?.naturalWidth) {   // 디자인 던지기 궤적 (EDDIE-65 6묶음): 지나간 자리마다 옅게
      const last = m.arc[m.arc.length - 1], prev = m.arc[m.arc.length - 2], al = .7 * (1 - (m.t - last.t) / .1);
      if (al > 0) FX.art('throw-trail', Math.min(.99, (m.t % .3) / .3), h.x + last.x, h.y + last.y, Math.atan2(last.y - prev.y, last.x - prev.x), 46, al);
    } else if (!reduceMotion && m.arc.length > 1) {   // 흰 얇은 호 3px, 투명도 0.55, 0.1초
      ctx.save(); ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      for (let i = 1; i < m.arc.length; i++) { const p0 = m.arc[i - 1], p1 = m.arc[i], al = .55 * (1 - (m.t - p1.t) / .1); if (al <= 0) continue; ctx.globalAlpha = al; ctx.beginPath(); ctx.moveTo(h.x + p0.x, h.y + p0.y); ctx.lineTo(h.x + p1.x, h.y + p1.y); ctx.stroke(); }
      ctx.restore();
    }
    }, null, 'back');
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
    const r = h.react;
    const turning = r && reactPhase(r) === 'spin';
    const spinStep = turning ? Math.floor(r.t / r.move * r.spin * 16) : 0;
    const aim = r ? r.aim + spinStep * Math.PI / 8 : pose?.ang ?? (!skillPose && h.swing ? h.swing.ang : Math.atan2(h.dir.y, h.dir.x));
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
    const dw = () => {
      if (usesLookWeapon) return;
      const scale = h.wpop > 0 ? 1 + .15 * h.wpop / .08 : 1;
      const rangedName = c.ranged === 'sling' ? 'israel-ranged' : c.key + '-ranged';
      const art = ['weapon/' + c.key, 'weapon/' + rangedName, 'extra/bow-korea', 'extra/shot-arrow', 'extra/fx-gunhit-core'].map(n => fighterArtKey(UI.img[n]));
      const bow = h.bowM;
      const key = ['weapon', hx - h.x, hy - h.y, w.a, mo.alpha, scale, skillPose, h.rangedT > 0,
        h.rangedT > .12, h.aimShot ?? null, !!h.handEmpty, !!h.swing, bow && [bow.ang, bow.t, bow.T, bow.rel, bow.skill], art];
      fighterLayer(key, () => {
        if (scale === 1) return drawWeapon(h, c, hx, hy, w.a, mo.alpha);
        ctx.save(); ctx.translate(hx, hy); ctx.scale(scale, scale); ctx.translate(-hx, -hy);
        drawWeapon(h, c, hx, hy, w.a, mo.alpha); ctx.restore();
      });
    };
    const shootPose = !skillPose && !h.cast && !dead && !h.swing && !h.throwM && h.atkT > 0 && c.ranged !== 'arrow' && attackArt(c.key);   // 원거리 준비·순간 자세 (5·6칸)
    const atk = !skillPose && !h.cast && !dead && (h.swing || shootPose) && attackArt(c.key);
    if (!dead && behind && !(cp && cp.hide) && !atk) dw();
    // 손·무기 끝은 기존 계산을 유지하고, 서 있는 몸 그림만 바로 세워요.
    const upright = { ...bm, rot: G.scene === 'ending' && G.ending.fell ? bm.rot : 0 };
    { const down = downArt(h);   // 팀전 쓰러짐: 누운 그림 (맞는 반응 'lie'와 같은 크기·자리)
      if (down) {
        const dm = { alpha: upright.alpha, flip: Math.cos(aim) < -.05 };
        fighterCell(down, 1, 0, h.y, 55, 0, dm, () => UI.sprite(down, h.x, h.y, 55, dm));
        return true;
      } }
    { const ri = !skillPose && !h.cast && !dead && !h.swing ? reactCell(h) : null;   // 맞기·일어나기·막기 그림 (A-3, 오른쪽 옆모습 → 왼쪽이면 뒤집기)
      if (ri != null) {
        const folder = r ? reactFolder(h) : 'react';
        const rm = { ...upright, flip: r?.kind === 'volley' ? r.side < 0 : Math.cos(aim) < -.05 };
        if (turning) rm.sx = (rm.sx || 1) * (.78 + .22 * Math.abs(Math.cos(aim)));
        if (folder === 'fallen') fighterCell('fallen/' + c.key, 1, 0, h.y, 55, 0, rm,
          () => UI.sprite('fallen/' + c.key, h.x, h.y, 55, rm));
        else fighterDir(c, folder, ri, h, rm);
        return true;
      } }
    if (atk) {   // 장수별 공격 자세 (EDDIE-4): 그림에 무기가 들어 있어 따로 그리는 무기는 안 그려요
      const s = h.swing, f = !s ? (h.atkT > .12 ? 4 : 5) : s.step === 2 ? (s.t < SWING.wind + SWING.strike * .5 ? 2 : 3) : s.step;
      const aa = s ? s.ang : h.aimShot ?? 0, sheet = attackSheet(c.key, aa);   // 아래로 치면 정면, 위로 치면 뒷모습 시트 (EDDIE-73)
      const fb = attackFeet(sheet) ?? ATTACK_DIR_FB[sheet] ?? ATTACK[c.key][2] ?? .9, size = 60 * 128 / 112 * 1.27;   // 나라 페이지: 자세 칸 = 서 있는 칸 × 1.27
      const pm = { ...upright, flip: (sheet === c.key || /-d[26]$/.test(sheet)) && Math.cos(aa) < 0 };   // 옆·대각선 그림은 오른쪽 보기 → 왼쪽이면 뒤집기
      const ends = s && sheet === c.key && UI.img['attack/' + c.key + '-ends']?.naturalWidth ? (s.t < SWING.wind ? 0 : s.t > SWING.wind + SWING.strike ? 1 : -1) : -1;   // 치기 준비·마무리 그림 (A-3, 2칸 — 칸 크기가 달라도 칸 수로 잘라 같은 크기)
      const name = 'attack/' + (ends >= 0 ? c.key + '-ends' : sheet), n = ends >= 0 ? 2 : 6, frame = ends >= 0 ? ends : f;
      const y = h.y + size * (1 - fb - .03125);
      fighterCell(name, n, frame, y, size, size * .03125, pm, () => UI.cellSprite(name, n, frame, h.x, y, size, pm));
      return true;
    }
    if (body) {
      const height = 60 * 128 / 112;
      fighterCell(body.name, 12, body.cell, h.y, height, height * .03125, upright,
        () => UI.cellSprite(body.name, 12, body.cell, h.x, h.y, height, upright));
    } else {
      const bf = cannonStill || eagleHop ? { folder: 'dir', cell } : bodyFrame(h, cell);
      fighterDir(c, bf.folder, bf.cell, h, upright);
    }
    if (!dead && !behind && !(cp && cp.hide)) dw();
    return true;
  }

  // 명중 코어: 흰 점 6~10px 0.025초 → 옅은 금 꼬리 0.075초 감쇠
  function drawCore(e) {
    if (UI.strip('fx-gunhit-core', 4, e.t / .025, e.x, e.y, 64, 64, 0, 1, true)) return;   // 디자인 코어 빛 (EDDIE-78, 4칸 64 · 0.025초씩, 가산)
    // 예비 도형 (그림이 없을 때만 — EDDIE-60): drawCore 총알 코어 빛
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    if (e.t < .025) { UI.circ(e.x, e.y, 6, 'rgba(232,217,168,.45)'); UI.circ(e.x, e.y, 4, '#FFFFFF'); }   // 코어 지름 8px
    else { const q = (e.t - .025) / .075; ctx.globalAlpha = .45 * (1 - q); UI.circ(e.x, e.y, 5 + 4 * q, 'rgba(232,217,168,.35)'); }   // 옅은 금 꼬리 (고리 대신 번지는 빛)
    ctx.restore();
  }
  const hudTop = () => { const { t } = safeArea(); return t > SAFE_MIN / U ? t : 0; };
  const hudBottom = () => hudTop() + (isTeamMatch() ? 56 : 32) / U;
  const sideHud = () => {
    const safe = safeArea(), step = (G.touchUI ? 42 : 50) / U, h = (G.touchUI ? 126 : 160) / U;
    return { x: Math.max(16 / U, safe.l + 4 / U), y: G.touchUI ? hudBottom() + 8 / U : VH * .35, w: 80 / U, h, step };
  };
  const showSideHud = () => !G.itemPick && !G.paused;
  function sideHudBox() {   // 왼쪽 스킬·무적 남은 횟수 칸 + 그 아래 먹은 카드 줄 (외침 말풍선이 피해요 — QA B2-009) · 오른쪽에는 같은 칸이 없어요
    if (G.scene !== 'play' || !G.run || !showSideHud()) return null;
    const { x, y, w, h } = sideHud(), me = myFighter();
    const cards = Object.keys(me?.itemCards ?? {}).filter(id => ITEM_CARD.effects[id] && me.itemCards[id] > 0).length;
    return { x0: x, y0: y, x1: x + w, y1: y + h + (cards ? (26 + (cards - 1) * 38 + 20) / U : 0) };   // 카드 줄 = drawItemCardHUD 자리 (원 16 + 점 아래 4)
  }
  const HUD_COL = { A: '#5AC8FA', B: '#FF8A3D' };
  function drawHudRow(r, entry, f, edge, cy, width, team, first, mirrored) {
    const size = (isTeamMatch() && !G.touchUI ? 12 : G.touchUI ? 14 : 15) / U, fw = (isTeamMatch() ? 18 : 24) / U;
    const color = HUD_COL[team], zt = f && !f.dead && zoneOn(r), ai = entry.ctrl === 'ai', wins = r.wins[team === 'A' ? 0 : 1];
    const sign = mirrored ? -1 : 1, align = mirrored ? 'right' : 'left';
    const flagX = mirrored ? edge - fw : edge, afterFlag = edge + sign * (fw + 7 / U);
    let name = I18N.countryName(entry.country);
    const dots = first ? (12 * DUEL.wins + 3 + (wins > DUEL.wins ? 18 : 0)) / U : 0, clock = zt ? 38 / U : 0;
    const aiSize = (G.touchUI ? 12 : 11) / U, aiW = ai ? (team === 'B' && (r.mode === 'ai' || r.mode === 'teamAi') ? 30 : 20) / U : 0;
    const trn = f?.trans || 0, starIm = UI.img['extra/trans-star'], trW = trn ? size * 1.25 : 0;   // 초월 금별 (디자인 trans-star, 이름 바로 옆)
    const maxName = Math.max(0, width - fw - 7 / U - dots - clock - aiW - trW);
    const nameW = value => { ctx.font = `800 ${size}px system-ui,-apple-system,"Segoe UI",Roboto,"Noto Sans",sans-serif`; return ctx.measureText(value).width; };
    if (nameW(name) > maxName) {
      const chars = Array.from(name);
      while (chars.length && nameW(chars.join('') + '…') > maxName) chars.pop();
      name = nameW('…') <= maxName ? chars.join('') + '…' : '';
    }
    const textW = nameW(name), nameX = afterFlag + (mirrored ? 0 : aiW);
    ctx.save(); if (f?.dead || (!f && !r.queue?.[team]?.includes(entry))) ctx.globalAlpha = .4;
    UI.flag(entry.country.iso, flagX, cy - fw / 3, fw, fw * 2 / 3);
    UI.txt(name, nameX, cy, size, COL.fg, align, 800);
    const aiX = mirrored ? nameX - textW - 5 / U : afterFlag;
    if (ai) UI.txt(team === 'B' && (r.mode === 'ai' || r.mode === 'teamAi') ? 'AI ' + aiLevelNow() : 'AI', aiX, cy, aiSize, color, align, 800);   // AI 단계 보이기
    let tail = afterFlag + sign * (textW + aiW + 5 / U);
    if (trn) { const sw = size * 1.15, sx = mirrored ? nameX - textW - 3 / U - sw : nameX + textW + 3 / U; if (starIm?.naturalWidth) ctx.drawImage(starIm, sx, cy - sw / 2, sw, sw); else UI.txt('★', sx + sw / 2, cy, size * .95, TRANS.col, 'center', 900); tail += sign * trW; }
    if (first) {
      for (let n = 0; n < DUEL.wins; n++) UI.circ(tail + sign * (4 + 12 * n) / U, cy, 4 / U, n < wins ? color : COL.empty);
      if (wins > DUEL.wins) UI.txt(String(wins), tail + sign * 12 * DUEL.wins / U, cy, 12 / U, color, align, 800);
    }
    if (zt) zoneTag(f, tail + sign * dots, cy, 12 / U, align);
    ctx.restore();
  }

  function drawTeamHud(r, team, edge, y, width) {
    teamOf(r, team).forEach((entry, i) => {
      const f = G.fighters.find(h => h.entry === entry);
      drawHudRow(r, entry, f, edge, y + i * 18 / U, width, team, i === 0, team === 'B');
    });
  }

  function drawSideSkills() {
    const { x, y, w, h, step } = sideHud();
    UI.rr(x, y, w, h, 10 / U, 'rgba(10,11,15,.55)');
    ctx.save();
    for (const n of [1, 2, 3]) {
      const cx = x + 24 / U, cy = y + h / 2 + (n - 2) * step, left = n === 3 ? G.run.invuln : sLeft(n);
      ctx.globalAlpha = left > 0 ? 1 : .4;
      UI.circ(cx, cy, 15 / U, 'rgba(10,11,15,.7)', COL.gold, 1 / U);
      if (n === 3) UI.I.shield(cx, cy, 16 / U, COL.gold);
      else {
        const im = UI.img['skill/icon-' + skillOf(G.hero.country, n).type];
        if (im?.naturalWidth) ctx.drawImage(im, cx - 9 / U, cy - 9 / U, 18 / U, 18 / U);
        else UI.txt(String(n), cx, cy, 15 / U, COL.gold, 'center', 800);
      }
      UI.txt('×' + left, x + 45 / U, cy, 15 / U, COL.fg, 'left', 800);
    }
    ctx.restore();
  }

  function drawHUD() {
    const r = G.run, safe = safeArea(), team = isTeamMatch(), touch = G.touchUI, bottom = hudBottom();
    const top = hudTop(), y = top + (team ? 10 : 19) / U, pause = (touch ? 44 : 32) / U, fs = (touch ? 40 : 28) / U;
    const px = VW - safe.r - pause / 2, py = top + Math.max(19 / U, pause / 2);
    const hasFs = canFullscreen(), fx = px - (pause + fs) / 2 - 6 / U;
    const g = ctx.createLinearGradient(0, 0, 0, bottom);
    g.addColorStop(0, 'rgba(10,11,15,.6)'); g.addColorStop(1, 'rgba(10,11,15,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, VW, bottom);
    const label = t_(r.deciding ? 'duel.overtime' : 'duel.round', { n: r.round }), labelSize = (touch ? 14 : 13) / U;
    ctx.font = `800 ${labelSize}px system-ui,sans-serif`;
    const roundW = Math.max(100 / U, ctx.measureText(label).width + 16 / U);
    const left = Math.max(40 / U, safe.l + 4 / U), right = (hasFs ? fx - fs / 2 : px - pause / 2) - 8 / U;
    const aw = Math.min(230 / U, VW / 2 - roundW / 2 - left - 8 / U), bw = Math.min(230 / U, right - VW / 2 - roundW / 2 - 8 / U);
    if (team) {
      drawTeamHud(r, 'A', left, y, aw); drawTeamHud(r, 'B', right, y, bw);
    } else {
      const [a, b] = G.fighters;
      drawHudRow(r, a.entry, a, left, y, aw, 'A', true, false);
      drawHudRow(r, b.entry, b, right, y, bw, 'B', true, true);
    }
    UI.rr((VW - roundW) / 2, top + 8 / U, roundW, 22 / U, 11 / U, 'rgba(10,11,15,.45)');
    UI.txt(label, VW / 2, top + 19 / U, labelSize, r.deciding ? COL.gold : COL.fg, 'center', 800);
    if (showSideHud()) drawSideSkills();
    if (!G.paused) {
      UI.circ(px, py, pause / 2, 'rgba(10,11,15,.55)'); UI.I.pause(px, py, 18 / U, COL.fg);
      UI.hit('pause', px - pause / 2, py - pause / 2, pause, pause);
      if (touch) {
        const size = 28 / U, hit = 40 / U, cy = py + (pause + hit) / 2 + 4 / U;
        UI.circ(px, cy, size / 2, 'rgba(10,11,15,.55)'); UI.I.lock(px, cy, 17 / U, COL.fg, !cam.auto);
        UI.hit('camlock', px - hit / 2, cy - hit / 2, hit, hit);
      }
    }
    if (hasFs) {
      fullscreenControls.style.top = ((py - fs / 2) * U) + 'px';
      fullscreenControls.style.right = ((VW - fx - fs / 2) * U) + 'px';
      const size = fs * U + 'px';
      Object.assign(fullscreenToggle.style, { width: size, height: size, border: '0', borderRadius: '50%', background: 'rgba(10,11,15,.55)', padding: '0' });
    }
  }

  function drawDuelBanner() {
    const r = G.run, intro = r.phase === 'intro';
    const count = Math.ceil((r.phaseT - .4) / .7);
    const title = intro ? (count > 0 ? String(Math.min(count, 3)) : t_('duel.fight')) :
      t_(r.reason === 'idle' ? 'duel.idle' : r.reason === 'zone' ? 'duel.zoneOut' : r.winner == null ? 'duel.doubleKo' : 'duel.ko');
    const x = VW / 2, y = VH * (intro ? .5 : .43);
    UI.rr(x - 150, y - 34, 300, 68, 12, 'rgba(10,11,15,.85)');
    UI.txt(title, x, intro ? y : y - 10, intro ? 42 : 24, COL.fg, 'center', 900, 278);
    if (!intro) {
      const outcome = r.winner == null ? 'draw' : r.winner === 0 ? 'roundWin' : 'roundLoss';
      UI.txt(t_('duel.' + outcome), x, y + 16, 14, COL.gold, 'center', 800);
    }
  }

  function cardDescLines(desc, maxW) {   // 한 줄에 안 들어가면 가운데에 가장 가까운 빈칸에서 두 줄로 나눠요
    if (UI.textW(desc, 9) <= maxW) return [desc];
    let best = null;
    for (let i = desc.indexOf(' '); i > 0; i = desc.indexOf(' ', i + 1)) {
      const a = desc.slice(0, i), b = desc.slice(i + 1), wide = Math.max(UI.textW(a, 9), UI.textW(b, 9));
      if (!best || wide < best.wide) best = { wide, lines: [a, b] };
    }
    return best ? best.lines : [desc];
  }
  // 카드 남은 시간 (GDD M-9 30초, 게임 1 EDDIE-124 그리기와 같게): 모래시계 그림 + "남은 시간 {n}초" — 마지막 5초는 빨강 [임시 — 게임 1 기준 나오면 맞춤]
  function drawCardTimer(pick, cx, cy) {
    const n = Math.max(0, Math.ceil(pick.timeLeft - 1e-9)), warn = n <= CARD_TIMER.warn, size = CARD_TIMER.size;
    const base = warn ? CARD_TIMER.iconWarn : CARD_TIMER.icon, big = UI.img[base + '-256']?.naturalWidth && size * DPR * U > 64;
    const icon = big ? base + '-256' : base, hasIcon = !!UI.img[icon]?.naturalWidth;
    const text = t_('item.timeLeft', { n }), tw = UI.textW(text, 16, 800), gap = hasIcon ? size + 6 : 0, x0 = cx - (gap + tw) / 2;
    UI.rr(x0 - 10, cy - size / 2 - 3, gap + tw + 20, size + 6, (size + 6) / 2, 'rgba(10,11,15,.62)');
    if (hasIcon) UI.draw(icon, x0, cy - size / 2, size, size);
    UI.txt(text, x0 + gap, cy, 16, warn ? COL.red : COL.glow, 'left', 800);
    G.cardTimerShown = { n, warn, icon: hasIcon ? icon : null, text };   // 시험용 (cardpause.js)
  }
  function drawOppPaused() {   // 온라인 상대 일시정지: 화면을 살짝 어둡게 + 가운데 한 줄 (내 메뉴는 안 열림)
    dimScreen(.45, 'rgba(10,11,15,.45)');
    const text = t_('pause.oppPaused'), tw = UI.textW(text, 22, 800);
    UI.rr(VW / 2 - tw / 2 - 18, VH * .45 - 22, tw + 36, 44, 22, 'rgba(10,11,15,.72)');
    UI.txt(text, VW / 2, VH * .45, 22, COL.fg, 'center', 800);
  }
  function drawItemPick() {
    const pick = G.itemPick, w = 88, h = 105, step = 96;
    const center = VW / 2, y = Math.min(VH * .88 - h / 2, VH - safeArea().b - h);
    drawCardTimer(pick, center, y - 24);
    if (pick.owner.ctrl !== 'local') {   // 다른 사람 차례: 카드는 그 사람 화면에만, 내 화면은 멈춤 + "상대가 카드를 고르는 중" + 남은 시간 (기획 item.oppPicking, GDD M-9)
      const text = t_('item.oppPicking'), tw = UI.textW(text, 18, 800);
      UI.rr(center - tw / 2 - 14, y + 6, tw + 28, 34, 17, 'rgba(10,11,15,.62)');
      UI.txt(text, center, y + 23, 18, COL.fg, 'center', 800);
      return;
    }
    const timerX = center + step + w / 2 + 20;
    {   // 다시 뽑기 ⟳ (디자인 ui.md 7-1): 지름 48 · 터치 56 · 한 번 쓰면 흐리게 + 사선
      const rx = timerX + 24, ry = y + h / 2, used = pick.rerolled;
      ctx.save(); ctx.globalAlpha = used ? .4 : 1;
      UI.circ(rx, ry, 24, '#18161A', '#D9AE4F', 2);
      UI.txt('⟳', rx, ry + 1, 26, COL.fg, 'center', 800);
      if (used) { ctx.strokeStyle = COL.fg; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(rx - 14, ry + 14); ctx.lineTo(rx + 14, ry - 14); ctx.stroke(); }
      ctx.restore();
      if (!used) UI.hit('reroll', rx - 28, ry - 28, 56, 56);
    }
    const flipK = pick.flipT != null ? Math.min(1, pick.flipT / .2) : 1;   // 다시 뽑으면 카드가 0.2초 뒤집혀요 (카드 시계로 — 싸움 시계는 멈춰 있어요)
    pick.cards.forEach((id, i) => {
      const cx = center + (i - 1) * step, x = cx - w / 2;
      ctx.save();
      if (flipK < 1) { ctx.translate(cx, 0); ctx.scale(Math.max(.05, Math.abs(Math.cos(flipK * Math.PI))), 1); ctx.translate(-cx, 0); }
      UI.rr(x, y, w, h, 7, '#18161A', '#D9AE4F', 2);
      const art = 'item/card-' + id;
      if (UI.img[art]?.naturalWidth) UI.draw(art, x + 12, y + 5, 44, 44);
      else UI.txt(ITEM_CARD.effects[id].icon, cx, y + 25, 22, COL.glow);
      UI.txt(String(i + 1), x + 10, y + 10, 12, COL.fg, 'center', 800);
      drawCardPips(x + w - 15, y + 10, id, 2.5, 7);   // 이미 먹은 수 (게임 1 drawCardPips)
      ctx.save(); ctx.translate(cx, y + 65); drawItemCardName(t_('item.card.' + id), 0, w - 8, 12); ctx.restore();   // 긴 이름은 두 줄 (게임 1 drawItemCardName)
      if (['skillrange', 'speed', 'skill', 'crit', 'exec', 'skillup', 'heal', 'stun', 'ice'].includes(id)) {
        const desc = t_('item.card.' + id + '.desc');
        if (id === 'speed') { UI.txt(desc, cx, y + 85, 9, COL.gold, 'center', 700, w - 6, 7); UI.txt(t_('item.card.speed.move'), cx, y + 97, 9, COL.gold, 'center', 700, w - 6, 7); }   // 두 줄을 이미 써서 긴 언어는 글자를 7까지 줄여요
        else { const lines = cardDescLines(desc, w - 6); lines.forEach((ln, k) => UI.txt(ln, cx, y + (lines.length > 1 ? 81 : 85) + k * 11, 9, COL.gold, 'center', 700, w - 6, 7)); }   // 카드 폭을 넘는 설명은 두 줄로 (20개 언어, 2026-12-15)
      }
      ctx.restore();
      UI.hit('boost:' + i, x, y, w, h);
    });
  }

  // 카드 HUD (게임 1 drawItemCardHUD·drawCardPips·drawItemCardName, 2026-12-08): 내 장수가 먹은 카드 — 그림 + 먹은 수 점(최대 2)
  const myFighter = () => G.fighters?.find(f => f.ctrl === 'local') ?? G.fighters?.[0];
  const cardCountOf = (h, id) => h?.itemCards?.[id] || 0;
  function drawCardPips(x, y, id, radius, gap, h = myFighter()) {   // 점 그림(ui-dots)이 없으면 안 그려요
    for (let i = 0; i < ITEM_CARD.limit; i++) UI.dot(i < cardCountOf(h, id) ? 'card' : 'todo', x + i * gap, y, radius);
  }
  function drawItemCardName(name, y, maxWidth, size = 16) {   // 한 줄에 안 들어가면 낱말 사이에서 두 줄로, 그래도 길면 줄여요 (가운데 x = 0)
    ctx.font = `800 ${size}px system-ui,sans-serif`;
    if (ctx.measureText(name).width <= maxWidth) return UI.txt(name, 0, y, size, COL.fg, 'center', 800);
    const words = name.split(' ');
    for (let i = 1; i < words.length; i++) {
      const first = words.slice(0, i).join(' '), second = words.slice(i).join(' ');
      if (ctx.measureText(first).width <= maxWidth && ctx.measureText(second).width <= maxWidth) {
        UI.txt(first, 0, y - size * .56, size, COL.fg, 'center', 800);
        UI.txt(second, 0, y + size * .56, size, COL.fg, 'center', 800);
        return;
      }
    }
    UI.txt(name, 0, y, size * .8, COL.fg, 'center', 800, maxWidth);
  }
  function drawItemCardHUD() {
    if (G.scene !== 'play' || !G.run || !showSideHud()) return;
    const me = myFighter(), cards = Object.keys(me?.itemCards ?? {}).filter(id => ITEM_CARD.effects[id] && me.itemCards[id] > 0);
    const { x, y, h } = sideHud(), cx = x + 24 / U;
    for (const [i, id] of cards.entries()) {
      const cy = y + h + (26 + i * 38) / U, icon = UI.img['item/card-' + id];
      UI.circ(cx, cy, 16 / U, 'rgba(10,11,15,.7)', COL.gold, 1 / U);
      if (icon?.naturalWidth) ctx.drawImage(icon, cx - 14 / U, cy - 14 / U, 28 / U, 28 / U);
      else UI.txt(ITEM_CARD.effects[id].icon, cx, cy, 16 / U, COL.gold);
      for (let n = 0; n < ITEM_CARD.limit; n++) UI.circ(cx + (n * 7 - 3.5) / U, cy + 16 / U, 2 / U, n < cardCountOf(me, id) ? COL.gold : COL.empty);
    }
  }

  // 안내 문구 줄 세우기 (디자인 ui.md 7-4, 기획 v61 점검 2026-12-13 "글자 겹침"): 한 번에 하나만 위 가운데 · 우선 ① 무조작 경고 ② 구역 ③ 화폐 ④ 그 밖
  //   낮은 것은 줄에서 기다리고(최대 2개, 같은 종류는 새 것으로), 3초 넘게 기다리면 버려요 · 하나는 2.5초
  const NOTE = { show: 2.5, wait: 3, queue: 2 };
  function notice(text, kind = 'misc', prio = 4, show = NOTE.show) {   // show: 보이는 시간 (언어 안내는 3초)
    if (!G.msgs) return;
    G.msgs = G.msgs.filter(m => !(m.note && !m.on && m.kind === kind));   // 같은 종류는 새 것으로
    G.msgs.push({ text, note: true, kind, prio, t: show, waited: 0 });
    const q = G.msgs.filter(m => m.note && !m.on).sort((a, b) => a.prio - b.prio || a.waited - b.waited);
    for (const m of q.slice(NOTE.queue)) G.msgs.splice(G.msgs.indexOf(m), 1);   // 줄은 2개까지
  }
  function stepNotices(dt) {   // 보이는 것 하나만 시간이 가요 — 무조작 경고가 뜨는 동안은 모두 기다려요
    const idle = G.scene === 'play' && G.run && DUEL.idleTime - (G.run.idleT || 0) <= 5;
    let on = G.msgs.find(m => m.note && m.on);
    if (!on && !idle) { const q = G.msgs.filter(m => m.note).sort((a, b) => a.prio - b.prio || b.waited - a.waited); if (q[0]) { on = q[0]; on.on = true; } }
    for (const m of G.msgs) if (m.note && m !== on) { m.waited += dt; if (m.waited > NOTE.wait) m.t = 0; else m.t += dt; }   // 기다리는 동안은 시간이 안 줄어요 (아래 공통 -dt를 되돌림)
  }
  const noticeY = () => hudBottom() + 10 / U;
  function drawNotice(m) {
    const w = VW * .46, size = (G.touchUI ? 14 : 15) / U, lh = size * 1.25;
    UI.x.font = `700 ${size}px system-ui,sans-serif`;
    const lines = [], words = String(m.text).split(' '); let cur = '';
    for (const wd of words) { const tryL = cur ? cur + ' ' + wd : wd; if (UI.x.measureText(tryL).width > w - 28 / U && cur) { lines.push(cur); cur = wd; } else cur = tryL; }
    if (cur) lines.push(cur);
    const ls = lines.slice(0, 2), bw = Math.min(w, Math.max(...ls.map(l => UI.x.measureText(l).width)) + 32 / U), bh = ls.length * lh + 14 / U, y0 = noticeY();
    UI.rr(VW / 2 - bw / 2, y0, bw, bh, bh / 2, 'rgba(10,11,15,.72)');
    ls.forEach((l, i) => UI.txt(l, VW / 2, y0 + 7 / U + lh * (i + .5), size, COL.fg, 'center', 700, w - 20 / U));
    noteBox = { x0: VW / 2 - bw / 2, x1: VW / 2 + bw / 2, y0, y1: y0 + bh };
  }
  let noteBox = null;
  function drawIdleWarning() {
    const left = DUEL.idleTime - G.run.idleT;
    if (left > 5) return;
    const x = VW / 2, y = noticeY() + 16;   // 안내 문구 자리(위 가운데) — 무조작 경고가 가장 먼저 (ui.md 7-4)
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
    const SA = safeArea(), jy = joy.id != null ? joy.oy : Math.min(VH * .72, VH - SA.b - 70 * UIK);
    const jx = joy.id != null ? joy.ox : clearSideX(Math.max(VW * .15, SA.l + 70 * UIK), jy, 64 * UIK, VW / 2);   // 안전 영역 안 (QA M15)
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
    { const b = B.dash, left = h.dashCharges ?? 1, cd = left < 1 ? 1 - (h.dashRefill || 0) / DUEL.dash.recharge : Math.max(0, h.dashCd || 0) / DUEL.dash.cooldown;   // 대시 버튼 + 고리: 칸이 비면 다시 차는 시간, 칸이 있으면 연속 간격
      ctx.globalAlpha = UIA * (cd > 0 ? .55 : 1) * dim;
      UI.circ(b.x, b.y, b.r, 'rgba(20,22,34,.96)', 'rgba(255,255,255,.7)', 2);
      if (cd > 0) { ctx.save(); ctx.strokeStyle = '#E8D9A8'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(b.x, b.y, b.r - 1, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - cd)); ctx.stroke(); ctx.restore(); }
      UI.I.speed(b.x, b.y, b.r * 1.15, COL.fg);
      ctx.globalAlpha = UIA; badge(b, left);
    }
    { const b = B.jump, air = h.jumpT > 0;   // 점프 버튼: 위로 겹 꺾쇠 (공중이면 흐리게)
      ctx.globalAlpha = UIA * (air ? .55 : 1) * dim;
      UI.circ(b.x, b.y, b.r, 'rgba(20,22,34,.96)', 'rgba(255,255,255,.7)', 2);
      ctx.save(); ctx.strokeStyle = COL.fg; ctx.lineWidth = Math.max(2, b.r * .16); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      for (const oy of [-.08, .22]) { ctx.beginPath(); ctx.moveTo(b.x - b.r * .38, b.y + b.r * (oy + .1)); ctx.lineTo(b.x, b.y + b.r * (oy - .26)); ctx.lineTo(b.x + b.r * .38, b.y + b.r * (oy + .1)); ctx.stroke(); }
      ctx.restore(); ctx.globalAlpha = UIA;
    }
    { const b = B.shield, on = shieldBtn.id != null, broke = h.guardBreak > 0;   // 방패 버튼 (디자인 btn-shield 2칸: 평소·누르는 중) — 그림이 없으면 원 + 방패 아이콘
      ctx.globalAlpha = UIA * (broke ? .45 : 1) * dim;
      if (!UI.strip('btn-shield', 2, on ? 1 : 0, b.x, b.y, b.r * 2.3)) { UI.circ(b.x, b.y, b.r, on ? 'rgba(226,178,60,.35)' : 'rgba(20,22,34,.96)', 'rgba(255,255,255,.7)', 2); UI.I.shield(b.x, b.y, b.r * 1.05, COL.fg); }
      ctx.globalAlpha = UIA;
    }
    if (aim && aim.drag) {   // 취소 원: 버튼 둘레 (반지름 + 14) · 들어오면 밝아져요
      const b = aim.b, cr = b.r + CANCEL_PAD, on = aim.cancel;
      ctx.save(); ctx.fillStyle = on ? 'rgba(255,255,255,.28)' : 'rgba(15,17,22,.6)'; ctx.beginPath(); ctx.arc(b.x, b.y, cr, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = on ? 3 : 2; if (!on) ctx.setLineDash([5, 4]); ctx.stroke(); ctx.setLineDash([]); ctx.restore();
      UI.txt(t_('x.cancel'), b.x, b.y - cr - 9 * UIK, 12 * UIK, '#FFFFFF', 'center', 800);
    }
    ctx.restore();
  }

  // 장수 머리 위 화면 좌표
  function heroHead(h = G.hero, extraLift = 0) {
    const fb = fieldBox; if (!h) return { x: VW / 2, y: VH * .3 };
    const turtle = turtlePose(h);
    const ride = turtle?.riding ? turtle : h.skillBattery?.mount() || heroBodyRide(h);
    const x = ride?.riderX ?? h.x, y = ride?.y ?? h.y, s0 = R3D.proj(x, y).s;
    const lift = (ride?.riderY != null ? ride.y - ride.riderY : 0) + (h.platLift || 0) + fighterLift(h);
    const p = R3D.proj(x, y, lift), scale = fb.s;
    return { x: fb.x + p.x * scale, y: fb.y + (p.y - 70 * heroScale(h) * s0 - extraLift * p.s) * scale, s: s0 * scale };
  }
  let headBars = [];
  const intersects = (a, b) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
  function headBar(f) {
    const hd = heroHead(f, reactLift(f)), scale = hd.s * U, radius = DUEL.landmark?.climb ? Math.max(8, 8 * scale) / U : 0;
    const w = Math.max(44, 60 * scale) / U, h = Math.max(G.touchUI ? 8 : 6, 7 * scale) / U;
    const cy = hd.y - 12 * scale / U - Math.max(radius, h / 2);
    const gap = radius ? 4 / U : 0, left = hd.x - (w + 2 * radius + gap) / 2;
    return { f, x: left + 2 * radius + gap, cy, w, h, radius,
      x0: left, x1: left + 2 * radius + gap + w, y0: cy - Math.max(radius, h / 2), y1: cy + Math.max(radius, h / 2) };
  }
  function trailHealth(f, hp = f.hp) {
    const age = G.t - f.hpTrailAt, k = age < .3 ? 1 : Math.max(0, 1 - (age - .3) / .18);
    return f.hpTrail > hp ? hp + (f.hpTrail - hp) * k : hp;
  }
  function drawHeadHealth(b) {
    const { f, x, cy, w, h, radius } = b, line = 1 / U, y = cy - h / 2;
    const inner = w - 2 * line, hp = clamp(f.hp / f.maxHp, 0, 1), trail = clamp(trailHealth(f) / f.maxHp, hp, 1);
    UI.rr(x, y, w, h, 2 / U, 'rgba(10,11,15,.65)', fighterProtected(f) ? COL.gold : '#0A0B0F', line);
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(x + line + inner * hp, y + line, inner * (trail - hp), h - 2 * line);
    ctx.fillStyle = HUD_COL[f.team]; ctx.fillRect(x + line, y + line, inner * hp, h - 2 * line);
    if (radius) drawLevelBadge(f, b.x0 + radius, cy, radius);
  }
  function headAt(x, y) {   // 바닥 점 위 장수 머리 높이 (돌진 중 말풍선이 출발 자리에 남게, EDDIE-53)
    const fb = fieldBox, p = R3D.proj(x, y);
    return { x: fb.x + p.x * fb.s, y: fb.y + (p.y - 70 * heroScale() * p.s) * fb.s };
  }
  let shoutBox = null;
  const shoutBoxes = [];   // 이번 화면에 놓은 외침 말풍선 모두 (QA B2-013: 두 장수가 거의 같이 외치면 같은 자리에 겹쳐 둘 다 못 읽던 것) — 뒤 말풍선·반응 이름이 피해요
  // 기절 표시 (사용자 2026-12-09 "3타 기절 잘 보이게", 디자인 style-guide): 머리 위 금별 3개가 1초에 한 바퀴 + "기절!" 금 글자(0.12초 1.4→1배)
  //   풀리면 0.15초에 옅어져요. 3타 기절·스킬 기절 모두 같은 모양 — 모두 코드로 그려요
  const STUN_COL = '#ffe372';
  const stunNow = h => !h.dead && (h.stun > .05 || !!activeStatus(h, 'stun'));
  const stunShown = h => stunNow(h);
  const LEVEL_COLS = ['#FFFFFF', '#82C8FF', '#7EE0A0', '#FFAD5A', '#FFCD50'];   // 층 색 (디자인 윗면 테두리와 같음): 바닥 흰 · 1층 하늘 · 2층 초록 · 3층 주황 · 4층 금
  const levelCol = k => maxLvl() > 2 ? LEVEL_COLS[Math.min(k, 4)] : ['#FFFFFF', '#82C8FF', '#FFCD50'][Math.min(k, 2)];
  function drawLevelBadge(h, x, y, radius) {
    const k = lvl(h), col = levelCol(k);
    ctx.save(); ctx.globalAlpha = h.jumpT > 0 ? .45 : .95;
    UI.circ(x, y, radius, 'rgba(10,11,15,.7)', col, 1 / U);
    UI.txt(String(k), x, y, Math.max(12 / U, radius * 1.35), col, 'center', 900);
    ctx.restore();
  }
  function drawStunMark(h) {
    const on = stunNow(h) || h.react?.kind === 'stun';
    if (on && h.stunMarkAt == null) h.stunMarkAt = G.t;
    if (on) h.stunOffAt = null; else if (h.stunMarkAt != null && h.stunOffAt == null) h.stunOffAt = G.t;
    const fade = h.stunOffAt != null ? 1 - (G.t - h.stunOffAt) / .15 : 1;
    if (fade <= 0) { h.stunMarkAt = h.stunOffAt = null; return; }
    if (h.stunMarkAt == null) return;
    const hd = heroHead(h), k = Math.max(1, heroScale(h)), star = 16 * k, R = 20 * k;   // 화면 기준 크기 (작은 화면에서도 잘 보이게)
    ctx.save(); ctx.globalAlpha = Math.max(0, fade);
    for (let i = 0; i < 3; i++) {
      const a = G.t * Math.PI * 2 + i * Math.PI * 2 / 3, x = hd.x + Math.cos(a) * R, y = hd.y - 4 * k + Math.sin(a) * R * .35;
      ctx.save(); ctx.translate(x, y); ctx.rotate(G.t * 4); ctx.beginPath();
      for (let j = 0; j < 10; j++) { const r = j % 2 ? star * .22 : star * .5, b = -Math.PI / 2 + j * Math.PI / 5; ctx.lineTo(Math.cos(b) * r, Math.sin(b) * r); }
      ctx.closePath(); ctx.fillStyle = STUN_COL; ctx.strokeStyle = 'rgba(60,40,0,.8)'; ctx.lineWidth = 1.2; ctx.fill(); ctx.stroke(); ctx.restore();
    }
    const pop = 1 + .4 * Math.max(0, 1 - (G.t - h.stunMarkAt) / .12);
    ctx.translate(hd.x, (headBars.find(b => b.f === h)?.y0 ?? hd.y) - 13 * k); ctx.scale(pop, pop);
    ctx.font = `900 ${Math.round(17 * k)}px system-ui,sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(40,28,0,.85)'; ctx.strokeText(t_('duel.stunned'), 0, 0);
    ctx.fillStyle = STUN_COL; ctx.fillText(t_('duel.stunned'), 0, 0);
    ctx.restore();
  }
  function drawDashDots(h) {   // 남은 대시 칸: 내 장수 발밑 (디자인 extra/dash-pip 8칸 시트 f309509 — 0 빈 칸 · 1~6 차는 중 · 7 찬 칸, 지름 약 24px·사이 4px · 그림이 없으면 코드로 그린 점)
    if (h.dead || G.run?.phase !== 'fight') return;
    const max = dashMax(h), left = Math.min(max, h.dashCharges ?? max), fb = fieldBox, p = R3D.proj(h.x, h.y, (h.platLift || 0) + fighterLift(h));
    const im = UI.img['extra/dash-pip'], sheet = im?.naturalWidth >= 8 * im?.naturalHeight - 1, d = 24 / U, gap = d + 4 / U;
    const x0 = fb.x + p.x * fb.s - (max - 1) * gap / 2, y = fb.y + p.y * fb.s + d * .5 + 10 * Math.max(1, heroScale(h)) * p.s * fb.s;
    ctx.save();
    for (let i = 0; i < max; i++) {
      const full = i < left, fill = !full && i === left ? (h.dashRefill || 0) / DUEL.dash.recharge : 0, x = x0 + i * gap;
      if (sheet) { const c = full ? 7 : fill > 0 ? 1 + Math.min(5, Math.floor(fill * 6)) : 0, cw = im.naturalWidth / 8; ctx.drawImage(im, c * cw, 0, cw, im.naturalHeight, x - d / 2, y - d / 2, d, d); continue; }
      const r = d * .3;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = full ? '#E8D9A8' : 'rgba(20,22,34,.65)'; ctx.fill();
      ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(20,16,8,.85)'; ctx.stroke();
      if (fill > 0) { ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * fill); ctx.closePath(); ctx.fillStyle = 'rgba(232,217,168,.55)'; ctx.fill(); }
    }
    ctx.restore();
  }
  G.dbgDash = () => { const h = G.hero; return { left: h.dashCharges, max: dashMax(h), refill: +(h.dashRefill || 0).toFixed(2), cd: +h.dashCd.toFixed(2) }; };   // 시험용
  function drawCritPop(h) {   // 치명타 큰 숫자: 머리 위에서 0.7초 동안 떠오르며 사라져요 (기절 글자와 같은 굵기, 주황)
    const c = h.critPop; if (!c) return;
    const age = G.t - c.at; if (age > .7 || age < 0) { h.critPop = null; return; }
    const hd = heroHead(h), k = Math.max(1, heroScale(h)), pop = 1 + .6 * Math.max(0, 1 - age / .12);
    ctx.save(); ctx.globalAlpha = age > .45 ? 1 - (age - .45) / .25 : 1;
    ctx.translate(hd.x + 14 * k, (headBars.find(b => b.f === h)?.y0 ?? hd.y) - (15 + (reduceMotion ? 0 : age * 14)) * k); ctx.scale(pop, pop);
    ctx.font = `900 ${Math.round(20 * k)}px system-ui,sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(40,16,0,.9)'; ctx.strokeText(c.n + '!', 0, 0);
    ctx.fillStyle = '#FF9A3C'; ctx.fillText(c.n + '!', 0, 0);
    ctx.restore();
  }
  function drawInvTimer(h = G.hero) {   // 무적 남은 초: 체력 막대 아래, 0.1초 단위, 굵게 11px 흰색 + 어두운 띠 28×13 · 0.4초부터 빨강 + 두근 (style-guide C안)
    if (!h || !(h.boostT > 0) || h.dead) return;
    const hd = heroHead(h), red = h.boostT <= .5, p = red && !reduceMotion ? 1 + .25 * Math.abs(Math.sin(h.boostT * Math.PI * 5)) : 1;
    let y = hd.y + 11 / U;
    for (const b of [...shoutBoxes].sort((p, q) => p.y0 - q.y0)) if (hd.x > b.x0 - 20 && hd.x < b.x1 + 20 && y + 7 > b.y0 && y - 7 < b.y1) y = b.y1 + 12;   // 외침 말풍선과 겹치면 그 아래로 (말풍선 여러 개, B2-013)
    ctx.save(); ctx.translate(hd.x, y); ctx.scale(p, p); UI.rr(-14, -6.5, 28, 13, 4, 'rgba(10,11,15,.62)'); UI.txt((Math.ceil(h.boostT * 10) / 10).toFixed(1), 0, .5, Math.max(11, 12 / U), red ? '#FF6B6B' : '#FFFFFF', 'center', 900); ctx.restore();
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
    shoutBox = null; noteBox = null; shoutBoxes.length = 0;
    { const n = G.msgs.find(m => m.note && m.on); if (n) { ctx.globalAlpha = Math.min(1, n.t / .3); drawNotice(n); ctx.globalAlpha = 1; } }   // 안내 문구 먼저 — 외침 말풍선이 이 상자를 피해요
    for (const m of G.msgs) {
      if (m.note) continue;
      const a = Math.min(1, m.t / (m.fade ?? .3));   // 명대사 글자(목소리 길이만큼 남김)는 0.2초에 흐려져요
      ctx.globalAlpha = a;
      if (m.big) { UI.rr(VW / 2 - 110, VH * .42 - 26, 220, 52, 12, 'rgba(10,11,15,.6)'); UI.txt(m.text, VW / 2, VH * .42, 30, COL.fg, 'center', 800, 200); }
      else if (m.hint) { UI.rr(VW * .04, VH - 45 / U, VW * .92, 34 / U, 8 / U, 'rgba(10,11,15,.55)'); UI.para(m.text, VW / 2, VH - 28 / U, 12 / U, COL.muted, VW * .9, 14 / U, 600); }   // 조작 안내: 맨 아래 어두운 띠 위에 (맵 위에 겹치지 않게, 2026-12-12)   // 긴 언어(독일어·헝가리어 등)는 줄바꿈
      else if (m.shout) {   // 외침: 장수 머리 위 1.2초, 양피지색 글자 + 어두운 반투명 띠 (style-guide)
        const speaker = m.owner ?? G.hero;
        const hd = heroHead(speaker), p = (speaker.country.key === 'korea' ? .72 : 1 + (1 - Math.min(1, ((m.life0 || 1.2) - m.t) / .15)) * .18) * .8;   // 0.8 = 작게 (맵 개선 지시 5, 2026-12-12)   // 처음 0.15초 살짝 커졌다 줄어요
        const korea = speaker.country.key === 'korea';
        let layout;
        if (korea) {
          UI.x.font = `900 ${20 * p}px system-ui, sans-serif`; const w = Math.min(VW * .8, Math.max(140, Math.max(UI.x.measureText(m.text).width, m.sub ? (UI.x.font = `700 ${11 * p}px system-ui,-apple-system,"Segoe UI",Roboto,"Noto Sans",sans-serif`, UI.x.measureText(m.sub).width) : 0) + 36));
          layout = { w, lines: [m.text], size: 20 * p, sub: m.sub };
        } else layout = layoutShout(m, p);
        const { w, lines, size, sub } = layout;
        const lineStep = (lines.length - 1) * size;
        const HUD_B = hudBottom() + 8 / U, top = 18 * p, height = (sub ? 50 : 36) * p + lineStep;
        let x = clamp(hd.x, w / 2 + 8, VW - w / 2 - 8);
        const barTop = headBars.find(b => b.f === speaker)?.y0 ?? hd.y;
        let y = Math.max(HUD_B + top, barTop + top - height - 6 / U);
        if (korea) {
          const back = speaker.dir.x >= 0 ? -1 : 1;
          x = clamp(hd.x + back * (w / 2 + 18), w / 2 + 8, VW - w / 2 - 8);
        }
        // EDDIE-67: 룩셈부르크2 말풍선만 따로 비키던 것(EDDIE-25) 뺌 — 다른 스킬과 같은 자리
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
        const bars = headBars.map(b => ({ left: b.x0 - 4 / U, right: b.x1 + 4 / U, top: b.y0 - 4 / U, bottom: b.y1 + 4 / U })).concat(noteBox ? [{ left: noteBox.x0 - 4 / U, right: noteBox.x1 + 4 / U, top: noteBox.y0 - 4 / U, bottom: noteBox.y1 + 4 / U }] : [])   // 안내 문구 상자도 피해요 (ui.md 7-4)
          .concat([...shoutBoxes, sideHudBox()].filter(Boolean).map(b => ({ left: b.x0 - 4 / U, right: b.x1 + 4 / U, top: b.y0 - 4 / U, bottom: b.y1 + 4 / U })));   // 왼쪽 스킬 개수 칸도 피해요 (QA B2-009) · 먼저 놓은 다른 장수 외침도 피해요 — 가장 가까운 빈자리(대개 바로 아래·옆)로 비켜 쌓여요 (QA B2-013)
        if (bars.length || (!korea && sceneBodyBounds.length)) {
          const minX = w / 2 + 8, maxX = VW - minX, minY = HUD_B + top, maxY = VH - height + top - 8;
          const xs = [x, minX, maxX], ys = [y, minY, maxY];
          for (const b of [...avoid, ...bars]) {
            xs.push(b.left - w / 2, b.right + w / 2);
            ys.push(b.top - height + top, b.bottom + top);
          }
          let best = Infinity, position;
          // 외계인까지 피할 자리가 없으면 주인공만 피해요 (말풍선이 사라지지 않게)
          for (const list of [[...avoid, ...bars], [...sceneBodyBounds, ...bars], bars]) {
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
        shoutBox = { x0: x - w / 2, x1: x + w / 2, y0: y - top, y1: y - top + height }; shoutBoxes.push(shoutBox);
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

  function drawQualityOptions(x, y, w, h) {
    const choices = ['auto', 'high', 'mid', 'low'];
    const step = w / choices.length;
    choices.forEach((level, i) => {
      const left = x + i * step, allowed = qualityAllowed(level), on = qualityChoice === level;
      UI.rr(left + 2, y, step - 4, h, 7, on ? 'rgba(217,174,79,.22)' : 'rgba(255,255,255,.04)', on ? COL.gold : null);
      UI.txt(t_('quality.' + level), left + step / 2, y + h / 2, 14, allowed ? (on ? COL.gold : COL.fg) : '#707079', 'center', 700, step - 8);   // 글자 14 (ui.md 9절) · 못 쓰는 단계는 옅게·못 누름
      if (allowed) UI.hit('quality:' + level, left + 2, y, step - 4, h);
    });
  }
  function drawQualitySettings() {
    UI.hits = [];
    ctx.fillStyle = 'rgba(0,0,0,.66)'; ctx.fillRect(0, 0, VW, VH);
    const x = VW / 2, y = VH / 2;
    UI.panel(x - 192, y - 80, 384, 160);
    UI.txt(t_('quality.label'), x, y - 51, 18, COL.fg, 'center', 800);
    drawQualityOptions(x - 178, y - 22, 356, 36);
    UI.btnWide('quality', x, y + 47, 124, 36, 'back', t_('x.cancel'), 'sub');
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
    const rows = [['sound', 'speaker', t_('x.sound'), settings.sound], ['quality'], ['shake', 'wave', '', settings.shake], ['flash', 'star', '', settings.flash]];
    let ry = y + 50;
    rows.forEach(([id, ic, label, on]) => {
      if (id === 'quality') {   // 화질 줄 (디자인 ui.md 9절 2026-12-14): 소리 바로 아래 · 이름 + 4칸 알약(칸 최소 64×44px = 42×29) · 글자 14 · 고른 칸 금색 · 자동이면 아래 작게 "지금: 보통"
        const qh = 29, qw = Math.max(42 * 4, pw - 150), qx = px + pw - 14 - qw;
        UI.txt(t_('quality.label'), px + 18, ry, 13, COL.muted, 'left', 700, qx - px - 22);
        drawQualityOptions(qx, ry - qh / 2, qw, qh);
        if (qualityChoice === 'auto') UI.txt(t_('quality.now') + ': ' + t_('quality.' + qualityLevel), qx + qw / 2, ry + qh / 2 + 8, 10, COL.muted, 'center', 600, qw);
        ry += qualityChoice === 'auto' ? 56 : 44;
        return;
      }
      UI.I[ic](px + 34, ry, 20, COL.fg); if (label) UI.txt(label, px + 52, ry, 13, COL.muted, 'left', 600);
      UI.toggle(id, px + pw - 70, ry - 12, on);
      ry += 40;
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
      flagName(country, cx, VH * .65, 17, 142);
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
  const diag = !recording && (preview || debug) ? {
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
  let recDrawnFighters;
  const recAssetsReady = () => G.scene === 'play' && G.run.phase !== 'wait' && !portrait() &&
    !assetLoads.size && !R3D.warmLeft?.() &&
    !G.run.roster.some(e => R3D.modelPending(e.country.key));
  if (recording) G.rec = {
    shadow(i, on = true) {
      if (!Number.isInteger(i) || i < 0) return;
      const fighter = G.fighters[i];
      if (!fighter) return;
      if (on) recShadows.add(fighter);
      else recShadows.delete(fighter);
    },
    shake(mul) {
      if (!Number.isFinite(mul) || mul < 0) throw new RangeError('mul must be a finite nonnegative number');
      recShakeMul = mul;
    },
    step(dt) {
      if (!Number.isFinite(dt) || dt < 0) throw new RangeError('dt must be a finite nonnegative number of seconds');
      const pending = simAcc + dt;
      const steps = Math.floor((pending + 1e-9) / SIM_STEP);
      if (!Number.isSafeInteger(steps)) throw new RangeError('dt exceeds the simulation step limit');
      simAcc = Math.max(0, pending - steps * SIM_STEP);
      for (let i = 0; i < steps; i++) {
        recTime += SIM_STEP;
        update(SIM_STEP);
      }
      draw(steps * SIM_STEP);
      if (recAssetsReady() && R3D.built && !R3D.lost) recDrawnFighters = G.fighters;
    },
    ready() {
      return recAssetsReady() && R3D.built && !R3D.lost && recDrawnFighters === G.fighters;
    },
    skill(n, x, y) {
      if ((n === 1 || n === 2) && Number.isFinite(x) && Number.isFinite(y) && G.scene === 'play') {
        withFighter(myFighter(), () => useSkill(n, { x, y }));
      }
    },
  };
  const fpsMeter = window.COMMON?.fpsMeter?.(() => ({ ...(R3D.built ? R3D.info() : {}), gfx: qualityLevel }), qualityLevel) || null;   // ?fps=1 점검 표시: 최근 5초·판 시작 3초 최대 ms (게임 1 공통 fps-meter v3, QA·팀장 2026-12-16)
  function loop(t) {
    if (OpeningVideo.active) {
      lastT = t;
      simAcc = 0;
      sampledFrame = false;
      OpeningVideo.tick();
      requestAnimationFrame(loop);
      return;
    }
    if (R3D.lost) {
      fullscreenControls.hidden = true;
      R3D.show(false);
      diag?.show(false);
      showWebGLNotice();
      return;
    }
    if (recording) {
      if (G.scene !== 'play') {
        syncLang();
        draw(0);
      } else {
        R3D.warmStep?.(10);
        if (recDrawnFighters !== G.fighters && recAssetsReady()) G.rec.step(0);
      }
      requestAnimationFrame(loop);
      return;
    }
    const elapsedMs = t - lastT || 0;
    if (fpsMeter && lastT) fpsMeter.add(elapsedMs);
    simAcc += Math.min(elapsedMs / 1000, .25);
    lastT = t;
    if (qualityChoice === 'auto' && qualityLevel !== 'low' && fpsPass < 1 && sampledFrame && !document.hidden && elapsedMs > 0) {
      fpsMs += elapsedMs;
      fpsFrames++;
      if (fpsMs >= 3000) {
        const fps = fpsFrames * 1000 / fpsMs;
        if (fps < 40) {
          fpsPass = 1;
          applyQuality('low', true).catch(err => console.warn('[3D] 자동 화질 변경 실패', err));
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
      if (R3D.warmStep && G.scene === 'play' && (G.paused || G.run?.phase !== 'fight')) R3D.warmStep(10);   // 렉 A: 미리 올리기 — 인트로·카운트다운 동안만 (싸움 중엔 안 해요)
    } catch (err) { console.error(err); diag?.err(err && (err.stack || err.message) || String(err)); }
    sampledFrame = G.scene === 'play' && G.run?.phase === 'fight' && !G.paused && !portrait() && !document.hidden;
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
