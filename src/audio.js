// 효과음·배경음악·외침 목소리 — teams/2-디자인/sound.md (효과음·스킬음은 파일 src/assets/sound/sfx·skill, 배경음악은 src/assets/sound/bgm/)
// 첫 탭 전엔 소리가 안 나요(브라우저 정책). 광고 중·소리 끔이면 아무 소리도 안 내요.
// v90 (EDD2-15, 사용자 "소리도 같게"): 게임 1 audio.js(origin/main)를 그대로 가져오고, 게임 2에만 있는 것만 더했어요 — 영상 덕킹(setVideoDuck) · 대전 소리 4개(DUEL_SFX) · 시험용 기록(?sndlog=1)
(() => {
  let ac = null, master = null, music = null, musicVol = null, sfx = null;
  const playing = {};          // 같은 소리 동시 최대 4개
  const A = { enabled: true, adMute: false, vol: { master: 1, music: 1, sfx: 1 } };   // 음량 3개 (EDDIE-92·94 ④): 전체 · 음악 · 효과(효과음·외침) 0~1
  // 시험용 (게임 2 v90): ?sndlog=1 이면 실제로 튼 소리를 [종류, 이름·경로] 로 남겨요 — 헤드리스에서 귀 대신 확인 (최근 400개)
  const LOG = /[?&]sndlog=1\b/.test(location.search) ? (A.dbgLog = []) : null;
  const note = (k, v) => { if (LOG) { LOG.push([k, v]); if (LOG.length > 400) LOG.shift(); } };

  function ctx() {
    if (!ac) {
      try {
        ac = new (window.AudioContext || window.webkitAudioContext)();
        ({ master, musicVol, music, sfx } = window.COMMON.audioMix.buses(ac, A));   // 음량 3버스 — 공통 src/common/audio-mix.js
      } catch { ac = null; }
    }
    return ac;
  }
  A.unlock = () => {
    const a = ctx();
    if (!a || a.state === 'closed') return;
    if (cur?.failed) stopCur(0);
    if (a.state === 'running') return;
    try {
      Promise.resolve(a.resume()).catch(() => {});
    } catch {}
  };
  const adMuteCore = window.COMMON.audioMix.install(A, () => (master ? { master, musicVol, music, sfx } : null));   // A.setVolume — 공통 src/common/audio-mix.js
  A.setAdMute = m => { adMuteCore(m); if (m) { try { voiceSrc && voiceSrc.stop(); } catch {} } };

  function tone(type, f0, f1, dur, vol, at = 0, filter) {
    const a = ac, t = a.currentTime + at;
    const o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node = o;
    if (filter) { const fl = a.createBiquadFilter(); fl.type = filter[0]; fl.frequency.value = filter[1]; o.connect(fl); node = fl; }
    node.connect(g); g.connect(sfx); o.start(t); o.stop(t + dur + 0.02);
  }
  let noiseBuf = null;
  function noise(dur, vol, at = 0, filter = ['highpass', 2000]) {
    const a = ac, t = a.currentTime + at;
    if (!noiseBuf) {
      noiseBuf = a.createBuffer(1, a.sampleRate * 0.5, a.sampleRate);
      const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const s = a.createBufferSource(), fl = a.createBiquadFilter(), g = a.createGain();
    s.buffer = noiseBuf; fl.type = filter[0]; fl.frequency.value = filter[1];
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(fl); fl.connect(g); g.connect(sfx); s.start(t); s.stop(t + dur + 0.02);
  }
  const N = { C5: 523.25, E5: 659.25, G5: 783.99, C6: 1046.5, G4: 392, E4: 329.63, C4: 261.63, E6: 1318.5, B6: 1975.5 };

  const SFX = {
    attack: [0.06, () => tone('square', 880, 660, 0.06, 0.12)],
    hit: [0.04, () => noise(0.04, 0.15)],
    impSlash: [0.05, () => { noise(0.016, 0.22, 0, ['bandpass', 3000]); tone('sine', 150, 70, 0.05, 0.16); }],             // 베기: 2~4kHz 날카로운 어택
    impThrust: [0.04, () => { noise(0.012, 0.2, 0, ['bandpass', 2200]); tone('square', 1800, 1200, 0.01, 0.05); }],        // 찌르기: 짧은 클릭
    impSmash: [0.1, () => { tone('sine', 120, 65, 0.09, 0.34); noise(0.045, 0.14, 0, ['bandpass', 750]); }],              // 내려찍기: 몸통음 + 바닥음
    bigThud: [0.4, () => { tone('sine', 80, 34, 0.38, 0.5); noise(0.22, 0.16, 0, ['lowpass', 260]); }],                   // 큰 급 스킬 저음 쿵 (EDDIE-58)
    midThud: [0.2, () => { tone('sine', 95, 50, 0.18, 0.22); noise(0.1, 0.08, 0, ['lowpass', 320]); }],                   // 중간 급 작은 쿵
    tink: [0.06, () => tone('triangle', 2600, 2200, 0.05, 0.08)],                                                        // 연속타 금속 꼬리
    swing: [0.09, () => noise(0.09, 0.1, 0, ['bandpass', 1400])],
    dash: [0.15, () => noise(0.12, 0.12, 0, ['bandpass', 1100])],                                       // 대시 "휙" (파일 sfx/dash, 게임 1 07f59145 — 합성은 안 씀)
    jump: [0.15, () => tone('sine', 300, 600, 0.12, 0.15)],                                               // 점프 (파일 sfx/jump)                                        // 휘두르기 "휙"
    impact: [0.12, () => { tone('sine', 170, 55, 0.12, 0.32); noise(0.06, 0.2, 0, ['lowpass', 900]); noise(0.03, 0.12); }], // 치기 맞음 "쿵"
    kill: [0.14, () => { tone('triangle', 520, 120, 0.14, 0.25); noise(0.08, 0.12, 0, ['bandpass', 1500]); }],
    hurt: [0.2, () => tone('sawtooth', 180, 70, 0.2, 0.35, 0, ['lowpass', 800])],
    skill: [0.3, () => { tone('sine', 200, 900, 0.3, 0.3); noise(0.3, 0.08, 0, ['bandpass', 1200]); }],
    roundClear: [0.42, () => [N.C5, N.E5, N.G5].forEach((f, i) => tone('triangle', f, f, 0.14, 0.3, i * 0.12))],
    coin: [0.09, () => tone('sine', 1320, 990, 0.09, 0.2)],
    gameClear: [1, () => [N.C5, N.E5, N.G5, N.C6].forEach((f, i) => { tone('square', f, f, 0.25, 0.12, i * 0.15); tone('triangle', f, f, 0.4, 0.23, i * 0.15); })],
    fail: [0.7, () => [N.G4, N.E4, N.C4].forEach((f, i) => tone('sine', f, f, 0.3, 0.25 - i * 0.06, i * 0.2))],
    best: [0.3, () => { tone('sine', N.E6, N.E6, 0.12, 0.25); tone('sine', N.B6, N.B6, 0.18, 0.25, 0.12); }],
    cardDeal: [0.04, () => noise(0.04, 0.14, 0, ['bandpass', 1900])],
    pickup: [0.16, () => { tone('sine', 660, 1320, 0.16, 0.25); tone('sine', 990, 990, 0.16, 0.12); }],
    button: [0.02, () => tone('sine', 1000, 1000, 0.02, 0.1)],
    revive: [0.5, () => tone('triangle', 300, 800, 0.5, 0.3)],
  };

  // 효과음 파일 (EDDIE-92 ③, 사용자 "소리 전부 다넣어" · 디자인 9d47f701): assets/sound/sfx/<이름>.mp3 22개 — 받아지면 합성음 대신 파일을 틀어요(받기 전 잠깐은 합성음)
  //   SFX_GAIN = 파일마다 평균 크기(ffmpeg volumedetect)를 예전 합성음 크기 순서에 맞춘 값 [귀로 다시 맞추기: 디자인·QA] — 효과 음량 막대(sfx 버스)에 묶여요
  // 게임 2 대전 소리 4개 = 게임 1 파일 (디자인 게임1-동기화 5차, 게임 1 디자인 sound-sync-g2): 이름 → [파일, 배율]
  //   크기 (사용자 확정 2026-12-17 디자인 '제안대로'): 대시 dash.mp3 ×1.0 · 점프 jump.mp3 ×1.0 · 대시 준비 tink ×0.75 · 쓰러짐 bigThud ×1.0 · 카드 cardDeal 그대로
  //   카드 3장 등장(0.15)은 게임 1과 같은 이름 'cardDeal'(0.14)을 그대로 불러요
  const DUEL_SFX = { dash: ['dash', 1], dashReady: ['tink', .75], ko: ['bigThud', 1] };   // 대시 = 대시 전용 파일 sfx/dash (디자인 12-17, 게임 1 07f59145 · 예전 swing ×1.8)
  const SFX_DIR = 'assets/sound/sfx/';
  const SFX_GAIN = { dash: 1, jump: 1, attack: .28, hit: .81, impSlash: .72, impThrust: .88, impSmash: 1, bigThud: 1, midThud: .59, tink: .39, swing: .21, impact: 1, kill: .56, hurt: .88, skill: 1, roundClear: .55, coin: 1, gameClear: 1, fail: .99, best: 1, cardDeal: 1, pickup: .74, button: 1, revive: 1 };
  const sfxFiles = window.COMMON.audioMix.sfxFiles({ dir: SFX_DIR, gain: SFX_GAIN, names: () => Object.keys(SFX), load: p => load(p), ctx });   // 공통 src/common/audio-mix.js
  A.sfxReady = sfxFiles.ready;
  const players = window.COMMON.audioMix.players({ ctx: () => ac, load: p => load(p), bus: () => sfx, ok: () => A.enabled && !A.adMute });   // 공통 src/common/audio-mix.js
  A.once = (path, ...a) => { if (A.enabled && !A.adMute && ac?.state === 'running') note('once', path); return players.once(path, ...a); };   // 스킬별 효과음 (EDDIE-92 ③)
  A.loop = (path, ...a) => { const h = players.loop(path, ...a); if (h) note('loop', path); return h; };
  A.skillHitAt = -9; A.markSkillHit = () => { if (ac) A.skillHitAt = ac.currentTime; };   // 스킬 맞음 소리가 난 때 — 공통 맞음 소리는 0.12초 동안 작게 (디자인 "겹치면 스킬 소리 우선")
  const COMMON_HIT = new Set(['hit', 'impact', 'impSlash', 'impThrust', 'impSmash']);   // 점검용: 받아진 효과음 파일 수
  A.preloadSfx = () => { if (A.enabled) sfxFiles.preload(); };   // 첫 전투 시작 뒤에 게임이 불러요(첫 다운로드에서 빼기, QA 37476b44) · 소리 꺼짐이면 안 받아요
  A.play = name => {
    if (!A.enabled || A.adMute) return;
    const a = ctx(); if (!a || a.state !== 'running') return;
    const [file, mul] = DUEL_SFX[name] || [name, 1];   // 게임 2 대전 소리는 게임 1 파일로
    const s = SFX[file]; if (!s) return;
    const now = a.currentTime, buf = sfxFiles.get(file);
    if (!buf) return;   // 파일을 받기 전에는 소리 없음 (합성음 안 씀 — QA 37476b44)
    const list = (playing[name] = (playing[name] || []).filter(e => e > now));
    if (list.length >= 4) return;   // 같은 소리 동시 최대 4개 (그대로)
    list.push(now + Math.min(buf.duration, Math.max(s[0], .25)));
    try {
      const src = a.createBufferSource(), g = a.createGain(); src.buffer = buf; g.gain.value = sfxFiles.gain(file) * mul * (COMMON_HIT.has(file) && a.currentTime - A.skillHitAt < .12 ? .35 : 1); src.connect(g); g.connect(sfx); src.start();
      note('play', name);
    } catch {}
    if (name === 'skill' || name === 'roundClear') A.duck();   // 큰 효과음만 덕킹 (치기·처치마다 하면 배경음이 계속 출렁여요)
  };
  // 덕킹 (sound.md): 외침·효과음이 날 때 배경음을 0.15초 동안 70%로 → 0.4초에 되돌려요
  let videoDuck = false;   // 게임 2: 오프닝 영상 동안 배경음 낮춤 (사용자 2026-12-14 오프닝 영상 코드 먼저 — 지금 STORY_ON 꺼짐)
  function fadeMusic(volume, duration, recover = false) {
    if (!music || !ac) return;
    const t = ac.currentTime, g = music.gain;
    try {
      g.cancelScheduledValues(t);
      g.setValueAtTime(g.value, t);
      g.linearRampToValueAtTime(volume, t + duration);
      if (recover) { g.setValueAtTime(volume, t + duration); g.linearRampToValueAtTime(1, t + duration + .4); }
    } catch {}
  }
  A.duck = () => { if (!videoDuck) fadeMusic(.7, .15, true); };
  A.setVideoDuck = on => { videoDuck = on; fadeMusic(on ? .25 : 1, on ? .15 : .4); };
  // 녹음 파일 (외침 목소리 등): 처음 부를 때 받아서 기억 · 파일이 없거나 못 읽으면 조용히 넘어가요 (다시 받지 않음)
  const bufs = {};
  function load(path) {
    if (path in bufs) return bufs[path];
    const a = ctx(); if (!a) return Promise.resolve(null);
    const url = (window.__A && window.__A[path]) || path;   // 한 파일 미리보기는 data URI
    return (bufs[path] = fetch(url).then(r => r.ok ? r.arrayBuffer() : null)
      .then(b => b && new Promise(res => {
        const decoded = a.decodeAudioData(b, res, () => res(null));
        decoded?.catch(() => res(null));
      }))
      .catch(() => null).then(b => (bufs[path] = Promise.resolve(b || null), b || null)));
  }
  A.load = load;
  let voiceSrc = null;
  const voicePlayedAt = new Map();
  A.voice = (path, vol = 1) => {   // 외침 목소리: 한 번에 하나 (새 외침이 오면 앞 것을 끊어요)
    if (!A.enabled || A.adMute) return Promise.resolve(false);
    const a = ctx(); if (!a) return Promise.resolve(false);
    const t0 = performance.now();
    if (t0 - (voicePlayedAt.get(path) ?? -Infinity) < 800) return Promise.resolve(false);
    return load(path).then(b => {
      const now = performance.now();
      if (!b || !A.enabled || A.adMute || a.state !== 'running' || now - t0 > 400 || now - (voicePlayedAt.get(path) ?? -Infinity) < 800) return false;   // 늦게 받아졌으면 안 틀어요 (외침 글자와 어긋나지 않게)
      try { if (voiceSrc) voiceSrc.stop(); } catch {}
      const s = a.createBufferSource(), g = a.createGain(); s.buffer = b; g.gain.value = vol; s.connect(g); g.connect(sfx); s.start();
      voicePlayedAt.set(path, now); note('voice', path);
      voiceSrc = s; s.onended = () => { if (voiceSrc === s) voiceSrc = null; }; A.duck(); return true;
    }).catch(() => false);
  };
  // 효과음 파일 한 번 (보스 천둥 등)
  A.sfxFile = (path, vol = 1) => {
    if (!A.enabled || A.adMute) return; const a = ctx(); if (!a || a.state !== 'running') return;
    load(path).then(b => { if (!b || !A.enabled || A.adMute) return; const s = a.createBufferSource(), g = a.createGain(); s.buffer = b; g.gain.value = vol; s.connect(g); g.connect(sfx); s.start(); A.duck(); }).catch(() => {});
  };
  // ---------- 배경음악 (sound.md "배경음악", 디자인 883755e) ----------
  // WebAudio loop (loopStart 0 · loopEnd = 반복 구간) — MP3 끝 빈 소리 때문에 <audio loop>는 안 써요
  // 전투는 세 층을 같은 순간에 시작하고 층 2(3라운드~)·층 3(5라운드~)은 볼륨 0 → 1을 1초에 걸쳐 올려요
  const BGM_DIR = 'assets/sound/bgm/';
  const BGM = {
    menu: { f: ['bgm-menu'], loop: 21.333, vol: .55 },
    battle: { f: ['bgm-battle', 'bgm-battle-perc', 'bgm-battle-brass'], loop: 58.1818, vol: .8 },   // EDDIE-32 2차: 132bpm 32마디
    boss: { f: ['bgm-boss'], loop: 25.6, vol: .6 },   // EDDIE-32 2차: 150bpm 16마디
    win: { f: ['bgm-win'], vol: .7 },
    lose: { f: ['bgm-lose'], vol: .7 },
  };
  A.BGM = BGM;
  let cur = null, wantKey = null, wantLv = 1;   // cur = { key, bus, srcs, gains, lv }
  A.preload = key => { const m = BGM[key]; if (m && ctx()) m.f.forEach(f => load(BGM_DIR + f + '.mp3')); };
  function stopCur(fade = .4) {
    if (!cur) return; const c = cur, t = ac.currentTime; cur = null;
    if (c.failed) return;
    try { c.bus.gain.cancelScheduledValues(t); c.bus.gain.setValueAtTime(c.bus.gain.value, t); c.bus.gain.linearRampToValueAtTime(0, t + fade); } catch {}
    c.srcs.forEach(s => { try { s.stop(t + fade + .05); } catch {} });
  }
  function startKey(key, lv) {
    const m = BGM[key], a = ac; if (!m) return;
    const token = (cur = { key, bus: a.createGain(), srcs: [], gains: [], lv, ready: false });
    token.bus.gain.value = 0; token.bus.connect(music);
    Promise.all(m.f.map(f => load(BGM_DIR + f + '.mp3'))).then(bs => {
      if (cur !== token || bs.some(b => !b)) return;   // 그사이 다른 곡으로 바뀌었거나 파일이 없으면 조용히
      const t = a.currentTime + .05;
      bs.forEach((b, i) => {
        const s = a.createBufferSource(), g = a.createGain(); s.buffer = b;
        if (m.loop) { s.loop = true; s.loopStart = 0; s.loopEnd = Math.min(m.loop, b.duration); }
        g.gain.value = i < token.lv ? 1 : 0; s.connect(g); g.connect(token.bus); s.start(t);
        token.srcs.push(s); token.gains.push(g);
      });
      token.bus.gain.setValueAtTime(0, t); token.bus.gain.linearRampToValueAtTime(busVol(m), t + .3); token.ready = true;
    }).catch(() => {
      if (cur !== token) return;
      stopCur(0);
      cur = { key, failed: true };
    });
  }
  const busVol = m => (A.enabled && !A.adMute ? m.vol : 0);
  // 매 프레임 불러요: 지금 나와야 할 곡 (null = 조용히) · lv = 전투 층 수 (1~3)
  A.music = (key, lv = 1) => {
    wantKey = key; wantLv = lv;
    if (!ac || ac.state !== 'running') return;   // 첫 터치 전엔 기다려요 (폰)
    if (!key) { stopCur(); return; }
    if (!cur || cur.key !== key) { stopCur(); try { startKey(key, lv); } catch { cur = { key, failed: true }; } return; }
    if (!cur.ready) { cur.lv = lv; return; }
    const t = ac.currentTime, m = BGM[key], v = busVol(m), bg = cur.bus.gain;
    if (Math.abs(bg.value - v) > .01 && !cur.vRamp) { cur.vRamp = true; bg.cancelScheduledValues(t); bg.setValueAtTime(bg.value, t); bg.linearRampToValueAtTime(v, t + .2); setTimeout(() => { if (cur) cur.vRamp = false; }, 250); }   // 소리 끔·켬
    if (cur.lv !== lv) { cur.gains.forEach((g, i) => { const to = i < lv ? 1 : 0; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(to, t + 1); }); cur.lv = lv; }   // 층 올리기 1초
  };
  A.musicKey = () => (cur && cur.ready ? cur.key + ':' + cur.lv : null);   // 테스트용
  // 탭을 벗어나면 소리를 멈췄다가 돌아오면 이어요 (사이트 규칙)
  document.addEventListener('visibilitychange', () => {
    if (!ac) return;
    if (!document.hidden) { A.unlock(); return; }
    try { Promise.resolve(ac.suspend()).catch(() => {}); } catch {}
  });
  // Safari는 터치가 끝날 때 다시 사용자 활성화를 받을 수 있어요.
  window.addEventListener('touchend', A.unlock, { passive: true });
  // 돈 감소: 동전 짤랑 n번, 담담하게
  let pend = [];
  A.coins = n => { for (let i = 0; i < n; i++) pend.push(setTimeout(() => A.play('coin'), i * 110)); };
  A.cancelPending = () => { pend.forEach(clearTimeout); pend = []; };

  window.AUDIO = A;
})();
