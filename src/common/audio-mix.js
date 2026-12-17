// COMMON v2 · 게임 1·2 공통 (tools/common-sync.js로 맞춰요)
// (나) 음량 3버스 + 효과음 파일 (EDDIE-92·94 ③④): master(전체·광고 음소거) ← musicVol(음악 설정) ← music(덕킹 자리) · sfx(효과음·외침 설정)
//   쓰는 법(audio.js): const b = COMMON.audioMix.buses(ac, A) · COMMON.audioMix.install(A, () => b) → A.setVolume(k, 0~1)
//                      const files = COMMON.audioMix.sfxFiles({ dir, gain, names, load, ctx }) → files.preload() · files.get(이름) · files.gain(이름) · files.ready()
(function () {
  const C = window.COMMON = window.COMMON || {};
  C.audioMix = {
    buses(ac, A) {
      const master = ac.createGain(); master.gain.value = A.adMute ? 0 : A.vol.master; master.connect(ac.destination);
      const musicVol = ac.createGain(); musicVol.gain.value = A.vol.music; musicVol.connect(master);   // 음악 음량 (설정)
      const music = ac.createGain(); music.gain.value = 1; music.connect(musicVol);   // 배경음악 자리 (덕킹은 이 노드만)
      const sfx = ac.createGain(); sfx.gain.value = A.vol.sfx; sfx.connect(master);   // 효과음·외침 음량 (설정)
      return { master, musicVol, music, sfx };
    },
    install(A, get) {
      A.vol = A.vol || { master: 1, music: 1, sfx: 1 };
      A.setVolume = (k, v) => {   // k = 'master' | 'music' | 'sfx', v = 0~1
        A.vol[k] = Math.max(0, Math.min(1, +v || 0));
        const b = get(); if (!b) return;
        if (k === 'master' && !A.adMute) b.master.gain.value = A.vol.master;
        if (k === 'music') b.musicVol.gain.value = A.vol.music;
        if (k === 'sfx') b.sfx.gain.value = A.vol.sfx;
      };
      return m => { A.adMute = m; const b = get(); if (b) b.master.gain.value = m ? 0 : A.vol.master; };   // 광고 음소거 (부르는 쪽이 목소리 끊기 등 더 해요)
    },
    // 파일 한 번(같은 경로는 gap초 안 한 번) · 반복(멈출 때 0.15초 줄여 끄기) — 스킬별 효과음 (EDDIE-92 ③): o = { ctx, load, bus, ok() }
    players(o) {
      const last = {};
      return {
        once(path, vol = 1, gap = 0) {
          const a = o.ctx(); if (!a || a.state !== 'running' || !o.ok()) return;
          const now = a.currentTime; if (gap && now - (last[path] ?? -9) < gap) return; last[path] = now;
          o.load(path).then(b => { if (!b || !o.ok()) return; const s = a.createBufferSource(), g = a.createGain(); s.buffer = b; g.gain.value = vol; s.connect(g); g.connect(o.bus()); s.start(); }).catch(() => {});
        },
        loop(path, vol = 1) {
          const a = o.ctx(); if (!a || a.state !== 'running' || !o.ok()) return null;
          const h = { src: null, g: null, stopped: false, stop() { this.stopped = true; if (!this.g) return; const t = a.currentTime; try { this.g.gain.setValueAtTime(this.g.gain.value, t); this.g.gain.linearRampToValueAtTime(0, t + .15); this.src.stop(t + .2); } catch {} } };
          o.load(path).then(b => { if (!b || h.stopped || !o.ok()) return; const s = a.createBufferSource(), g = a.createGain(); s.buffer = b; s.loop = true; g.gain.value = vol; s.connect(g); g.connect(o.bus()); s.start(); h.src = s; h.g = g; }).catch(() => {});
          return h;
        },
      };
    },
    sfxFiles(o) {   // o = { dir, gain: {이름: 배율}, names: () => [이름…], load: 경로 → Promise<AudioBuffer|null>, ctx: () => AudioContext|null }
      const buf = {}; let loading = false;
      return {
        preload() { if (loading || !o.ctx()) return; loading = true; for (const k of o.names()) o.load(o.dir + k + '.mp3').then(b => { if (b) buf[k] = b; }); },
        loading: () => loading, get: k => buf[k], gain: k => o.gain[k] ?? .8, ready: () => Object.keys(buf).length,
      };
    },
  };
})();
