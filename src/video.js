// 장수 오프닝 (사용자 2026-12-14 오프닝 영상 코드 먼저)
(() => {
  const override = new URLSearchParams(location.search).get('video');
  const enabled = override !== '0' && (override === '1' || window.Platform?.name === 'steam');
  const seenPrefix = 'aw.video.seen.';
  const seen = new Set();
  const availability = new Map();
  const captions = new Map();
  const timeout = 5000;
  const skipKeys = new Set(['Escape', 'Enter', 'Space']);
  let active = null;

  // 영상·자막 언어 = 그 장수로 들어갈 게임 안 언어 (설정에서 고른 언어 > 그 나라 언어). 고르기 화면은 영어라 I18N.lang을 쓰면 늘 영어가 됐어요 (Claude 2026-12-14)
  const langOf = key => window.OpeningVideo?.langOf?.(key) || I18N.lang;

  function asset(file) {
    return (window.Platform?.videoBase || 'assets/video/').replace(/\/?$/, '/') + file;
  }

  function check(url) {
    if (!availability.has(url)) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeout);
      availability.set(url, fetch(url, { method: 'HEAD', signal: controller.signal })
        .then(r => r.ok && !/^text\/html\b/i.test(r.headers.get('Content-Type') || ''))
        .catch(() => false)
        .then(ok => { clearTimeout(timer); availability.set(url, ok); return ok; }));
    }
    return availability.get(url);
  }

  function candidates(key, lang) {
    const ko = asset(key + '-ko.mp4');
    return lang === 'ko' ? [ko] : [asset(key + '-en.mp4'), ko];
  }

  function available(key) {
    if (!enabled) return false;
    const urls = candidates(key, langOf(key));
    for (const url of urls) {
      const result = check(url);
      if (result === true) return true;
      if (result !== false) break;
    }
    return false;
  }

  function hasSeen(key) {
    if (seen.has(key)) return true;
    try { return localStorage.getItem(seenPrefix + key) === '1'; } catch { return false; }
  }

  function markSeen(key) {
    seen.add(key);
    try { localStorage.setItem(seenPrefix + key, '1'); } catch {}
  }

  function loadCaptions(key) {
    if (!captions.has(key)) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeout);
      captions.set(key, fetch(asset(key + '.json'), { signal: controller.signal })
        .then(r => r.ok ? r.json() : null)
        .then(data => Array.isArray(data?.cues) ? data.cues.filter(Boolean) : [])
        .catch(() => [])
        .finally(() => clearTimeout(timer)));
    }
    return captions.get(key);
  }

  function padButtons() {
    const held = new Set();
    try {
      for (const pad of navigator.getGamepads?.() || []) {
        for (const i of [0, 1]) {
          if (pad?.buttons[i]?.pressed) held.add(pad.index + ':' + i);
        }
      }
    } catch {}
    return held;
  }

  function skip() {
    if (active?.started != null && performance.now() - active.started >= 500) active.finish(true);
  }

  function tick() {
    if (!active) return;
    const held = padButtons();
    const pressed = [...held].some(button => !active.held.has(button));
    active.held = held;
    if (pressed) skip();
  }

  function keydown(e) {
    if (!active) return false;
    e.preventDefault();
    if (!e.repeat && skipKeys.has(e.code)) skip();
    return true;
  }

  function play(key, { replay = false, onStart, onDone }) {
    if (!enabled || active || (!replay && hasSeen(key))) return false;
    const lang = langOf(key);
    const urls = candidates(key, lang);
    if (urls.every(url => availability.get(url) === false)) return false;

    const overlay = document.createElement('div');
    overlay.className = 'opening-video';
    const caption = document.createElement('div');
    caption.className = 'opening-video-caption';
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = I18N.t('video.skip');
    button.className = 'opening-video-skip';
    button.addEventListener('click', skip);
    overlay.append(caption, button);
    document.body.append(overlay);

    let media, timer, cues = [];
    const session = { held: padButtons(), started: null, finish };
    active = session;
    onStart();
    loadCaptions(key).then(lines => { cues = lines; });

    function removeMedia() {
      clearTimeout(timer);
      if (!media) return;
      const previous = media;
      media = null;
      previous.pause();
      previous.removeAttribute('src');
      previous.load();
      previous.remove();
    }

    function finish(watched) {
      if (active !== session) return;
      active = null;
      removeMedia();
      overlay.remove();
      if (session.started != null) AUDIO.setVideoDuck(false);
      if (watched) markSeen(key);
      onDone();
    }

    function tryNext() {
      const url = urls.shift();
      if (!url) return finish(false);
      const result = check(url);
      if (result === true) return startMedia(url);
      if (result === false) return tryNext();
      result.then(ok => ok ? startMedia(url) : tryNext());
    }

    function startMedia(url) {
      const video = media = document.createElement('video');
      video.playsInline = true;
      video.muted = !AUDIO.enabled;
      overlay.prepend(video);
      const current = () => active === session && media === video;
      function failed(unavailable) {
        if (!current()) return;
        if (unavailable) availability.set(url, false);
        if (session.started != null) return finish(false);
        removeMedia();
        tryNext();
      }
      function watchProgress() {
        clearTimeout(timer);
        timer = setTimeout(() => failed(false), timeout);
      }
      video.addEventListener('error', () => failed(true));
      video.addEventListener('playing', () => {
        if (!current()) return;
        if (session.started == null) {
          session.started = performance.now();
          AUDIO.setVideoDuck(true);
          overlay.classList.add('playing');
        }
        watchProgress();
      });
      video.addEventListener('ended', () => { if (current()) finish(true); });
      video.addEventListener('timeupdate', () => {
        if (!current() || session.started == null) return;
        watchProgress();
        const cue = cues.find(line => video.currentTime >= line.start && video.currentTime < line.end);
        const localized = typeof cue?.[lang] === 'string';
        caption.dir = localized && lang === 'he' ? 'rtl' : 'ltr';
        caption.textContent = localized ? cue[lang] : (cue?.en || '');
      });
      video.src = url;
      watchProgress();
      video.play().catch(err => {
        if (!current()) return;
        if (err?.name !== 'NotAllowedError' || video.muted) return failed(err?.name === 'NotSupportedError');
        video.muted = true;
        video.play().catch(error => failed(error?.name === 'NotSupportedError'));
      });
    }

    tryNext();
    return true;
  }

  function drawStory(key, x, y) {
    if (!available(key)) return;
    const w = 142, h = 36;
    UI.rr(x - w / 2, y - h / 2, w, h, 8, '#27231d', '#9e8a65', 1.5);
    UI.txt(I18N.t('video.story'), x, y, 14, '#fff8ea', 'center', 700, w - 14);
    UI.hit('video:story', x - w / 2, y - h / 2, w, h);
  }

  window.OpeningVideo = { get active() { return !!active; }, play, tick, keydown, drawStory };
})();
