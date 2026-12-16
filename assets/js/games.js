// The two game sections: the Fathomless sonar cave and the playable Geolinn prompt.
// Both are enhancements: without JavaScript each section still shows its words and screenshots.

/* ---------- Fathomless: a hidden cave that only a ping reveals ---------- */

const SONAR = {
  speed: 640, // px per second, how fast a ping's wavefront travels
  fade: 2.6, // seconds from a bright echo down to memory
  memory: 0.1, // "walls you have mapped stay faintly drawn", as the game puts it
  step: 7, // px between wall samples
  autoEvery: 3400, // ms between the submersible's own pings
  quietAfterClick: 5000, // ms of no auto pings after a visitor's own
};
const WALL = 'hsl(190 95% 70%)';
const CREATURE = 'hsl(14 100% 62%)';

function seeded(seed) {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function smoothNoise(seed) {
  const random = seeded(seed);
  const values = Array.from({ length: 64 }, random);
  return (t) => {
    const i = Math.floor(t);
    const f = t - i;
    const s = f * f * (3 - 2 * f);
    return values[i & 63] + (values[(i + 1) & 63] - values[i & 63]) * s;
  };
}

// The cave lives in the section's padding and side margins, never behind its words.
function buildCave(w, h, padTop, padBottom, gutter) {
  const points = [];
  const add = (x, y, kind = 0) => points.push({ x, y, kind, lit: -Infinity });
  const n = [smoothNoise(11), smoothNoise(29), smoothNoise(47), smoothNoise(83)];
  const ceilingLow = Math.max(40, padTop - 36);
  const floorHigh = Math.min(h - 40, h - padBottom + 36);
  for (let x = 0; x <= w; x += SONAR.step) {
    add(x, 10 + (ceilingLow - 10) * n[0](x / 140));
    add(x, floorHigh + (h - 10 - floorHigh) * n[1](x / 160));
  }
  const side = Math.max(10, gutter - 8);
  for (let y = padTop; y <= h - padBottom; y += SONAR.step) {
    add(3 + side * n[2](y / 110), y);
    add(w - 3 - side * n[3](y / 120), y);
  }
  // Two creature ghosts: an eel near the floor and a jelly under the ceiling. They fade out entirely.
  const eelX = w * 0.64;
  for (let i = 0; i <= 26; i += 1) add(eelX + i * 6, floorHigh - 22 + Math.sin(i / 3) * 7, 1);
  const jx = w * 0.2;
  const jy = Math.max(30, ceilingLow - 16);
  for (let a = Math.PI; a <= Math.PI * 2; a += 0.35) add(jx + Math.cos(a) * 13, jy + Math.sin(a) * 9, 1);
  for (let i = 0; i < 4; i += 1) add(jx - 7 + i * 5, jy + 6 + (i % 2) * 4, 1);
  return points;
}

export function setupSonar({ isLive, onFireChange, motionOK }) {
  const section = document.querySelector('.fathom');
  if (!section) return;
  const canvas = section.querySelector('.sonar');
  const ctx = canvas.getContext('2d');
  let w = 0;
  let h = 0;
  let points = [];
  const pings = [];
  let raf = 0;
  let visible = false;
  let autoTimer = 0;
  let lastClick = -Infinity;

  const now = () => performance.now() / 1000;
  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    w = section.clientWidth;
    h = section.clientHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const style = getComputedStyle(section);
    const wrap = section.querySelector('.wrap');
    const gutter = wrap ? wrap.getBoundingClientRect().left - section.getBoundingClientRect().left : 20;
    points = buildCave(w, h, parseFloat(style.paddingTop), parseFloat(style.paddingBottom), gutter);
  };

  // Paused or reduced motion: the cave as a faint, already-mapped chart that does not move.
  const drawStill = () => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = WALL;
    ctx.globalAlpha = 0.22;
    for (const p of points) if (p.kind === 0) ctx.fillRect(p.x - 1, p.y - 1, 2, 2);
    ctx.globalAlpha = 1;
  };

  const frame = () => {
    const t = now();
    ctx.clearRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'lighter';
    const maxR = Math.hypot(w, h);
    for (let i = pings.length - 1; i >= 0; i -= 1) {
      const ping = pings[i];
      const r = (t - ping.t0) * SONAR.speed;
      if (r > maxR) { pings.splice(i, 1); continue; }
      for (const p of points) {
        const d = Math.hypot(p.x - ping.x, p.y - ping.y);
        const hit = ping.t0 + d / SONAR.speed;
        if (d <= r && hit > p.lit) p.lit = hit;
      }
      ctx.globalAlpha = 0.35 * (1 - r / maxR);
      ctx.strokeStyle = WALL;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(ping.x, ping.y, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    let fading = false;
    for (const p of points) {
      const age = t - p.lit;
      if (!Number.isFinite(age)) continue;
      const bright = Math.exp(-age / SONAR.fade * 2.3);
      const alpha = p.kind === 0 ? SONAR.memory + (1 - SONAR.memory) * bright : bright;
      if (bright > 0.02) fading = true;
      if (alpha < 0.02) continue;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.kind === 0 ? WALL : CREATURE;
      const size = 1.6 + bright * 1.4;
      ctx.fillRect(p.x - size / 2, p.y - size / 2, size, size);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    raf = (pings.length || fading) && isLive() ? requestAnimationFrame(frame) : 0;
  };

  const ping = (x, y) => {
    pings.push({ x, y, t0: now() });
    if (!raf) raf = requestAnimationFrame(frame);
  };
  const scheduleAuto = () => {
    clearTimeout(autoTimer);
    if (!visible || !isLive()) return;
    autoTimer = setTimeout(() => {
      if (visible && isLive() && performance.now() - lastClick > SONAR.quietAfterClick) {
        // The submersible drifts through the lower half of the chamber and pings as it goes.
        ping(w * (0.15 + Math.random() * 0.7), h * (0.45 + Math.random() * 0.45));
      }
      scheduleAuto();
    }, SONAR.autoEvery);
  };

  section.addEventListener('pointerdown', (e) => {
    if (!isLive() || e.target.closest('a, button, input, label, summary')) return;
    const box = section.getBoundingClientRect();
    lastClick = performance.now();
    ping(e.clientX - box.left, e.clientY - box.top);
  });
  new IntersectionObserver((entries) => {
    visible = entries[0].isIntersecting;
    if (visible && isLive() && !pings.length) ping(w * 0.3, h * 0.6);
    scheduleAuto();
  }, { rootMargin: '0px 0px -20% 0px' }).observe(section);
  new ResizeObserver(() => { resize(); if (!isLive()) drawStill(); }).observe(section);
  onFireChange(() => {
    if (!isLive()) { cancelAnimationFrame(raf); raf = 0; drawStill(); } else if (visible) ping(w * 0.3, h * 0.6);
    scheduleAuto();
  });
  resize();
  if (!isLive() || !motionOK()) drawStill();
}

/* ---------- Geolinn: one prompt, scored with Geolinn's own numbers ---------- */

// Geolinn's name rules (js/text.js), so this accepts exactly what the game accepts.
const CHAR_MAP = { 'ß': 'ss', 'æ': 'ae', 'œ': 'oe', 'ø': 'o', 'ł': 'l', 'đ': 'd', 'ð': 'd', 'þ': 'th', 'ı': 'i', 'ħ': 'h' };
const GENERIC_WORDS = new Set([
  'the', 'mount', 'mountain', 'mountains', 'mont', 'monte', 'lake', 'lakes', 'loch', 'lac', 'lago',
  'river', 'rio', 'sea', 'desert', 'island', 'islands', 'isle', 'isles', 'range', 'gulf', 'bay',
  'strait', 'straits', 'channel', 'falls', 'waterfall', 'volcano', 'peninsula', 'ocean', 'of', 'plateau',
  'city', 'town', 'di', 'de', 'del', 'du', 'des', 'da',
]);

function normalize(input) {
  let s = String(input ?? '').toLowerCase();
  s = s.replace(/[ßæœøłđðþıħ]/g, (c) => CHAR_MAP[c]);
  s = s.normalize('NFD').replace(/[̀-ͯ]/g, '');
  s = s.replace(/&/g, ' and ');
  s = s.replace(/['’‘`ʻʼ´.]/g, '');
  s = s.replace(/[^a-z0-9]+/g, ' ').trim();
  s = s.replace(/\bst\b/g, 'saint').replace(/\bste\b/g, 'sainte').replace(/\bmt\b/g, 'mount')
    .replace(/\bft\b/g, 'fort').replace(/\bn\b/g, 'north').replace(/\bs\b/g, 'south');
  return s.replace(/^the\s+/, '');
}
const key = (input) => normalize(input).replace(/ /g, '');
const looseKey = (input) => normalize(input).split(' ').filter((w) => w && !GENERIC_WORDS.has(w)).join('');
const typoAllowance = (len) => (len >= 9 ? 2 : len >= 5 ? 1 : 0);

function editDistance(a, b, max) {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev2 = null;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i += 1) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (prev2 && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
      cur[j] = v;
      rowMin = Math.min(rowMin, v);
    }
    if (rowMin > max) return max + 1;
    prev2 = prev;
    prev = cur;
  }
  return prev[b.length];
}

function findAnswer(data, guess) {
  const k = key(guess);
  if (k in data.accept) return data.accept[k];
  const lk = looseKey(guess);
  if (lk in data.accept) return data.accept[lk];
  if (k in data.wrong) return null;
  const allow = typoAllowance(k.length);
  let best = null;
  let bestD = allow + 1;
  if (allow) {
    for (const [candidate, index] of Object.entries(data.accept)) {
      const d = editDistance(k, candidate, allow);
      if (d < bestD) { bestD = d; best = index; }
    }
  }
  return best;
}

const TIER_NOTES = { 1: 'What most people say', 2: 'A popular pick', 3: 'Off the main road', 4: 'Few would think of it', 5: 'Almost nobody goes here' };
const TIER_COLORS = { 1: 'var(--t1)', 2: 'var(--t2)', 3: 'var(--t3)', 4: 'var(--t4)', 5: 'var(--t5)' };

// Geolinn's own faces, about 170 KB, are registered only once its section is within a screen or so
// of the viewport: declared in CSS, some browsers fetched them with the page and slowed the hero.
const GEOLINN_FACES = [
  ['Fraunces', 'assets/fonts/fraunces.woff2', { weight: '500 800', style: 'normal', display: 'swap' }],
  ['Fraunces', 'assets/fonts/fraunces-italic.woff2', { weight: '500', style: 'italic', display: 'swap' }],
  ['DM Sans', 'assets/fonts/dm-sans.woff2', { weight: '400 700', style: 'normal', display: 'swap' }],
];

function loadGeolinnFaces(section) {
  if (!('FontFace' in window)) return;
  new IntersectionObserver((entries, io) => {
    if (!entries[0].isIntersecting) return;
    io.disconnect();
    for (const [family, url, descriptors] of GEOLINN_FACES) {
      const face = new FontFace(family, `url(${url}) format("woff2")`, descriptors);
      document.fonts.add(face);
      face.load().catch(() => {});
    }
  }, { rootMargin: '1200px 0px' }).observe(section);
}

export function setupGeoTry({ motionOK }) {
  const section = document.querySelector('.geolinn');
  if (section) loadGeolinnFaces(section);
  const form = document.querySelector('[data-geo-try]');
  if (!form) return;
  form.hidden = false;
  const input = form.querySelector('#geo-guess');
  const feedback = form.querySelector('.geo-try-feedback');
  const result = form.querySelector('.geo-try-result');
  const stamp = form.querySelector('.geo-stamp');
  const tried = form.querySelector('.geo-tried');
  const reveal = form.querySelector('.geo-try-reveal');
  const seen = new Set();
  let data = null;
  const load = () => data || (data = fetch('assets/data/geolinn-africa.json').then((r) => r.json()));
  new IntersectionObserver((entries, io) => { if (entries[0].isIntersecting) { load(); io.disconnect(); } }, { rootMargin: '400px' }).observe(form);

  const countUp = (el, to) => {
    if (!motionOK()) { el.textContent = to; return; }
    const t0 = performance.now();
    const tick = (t) => {
      const k = Math.min(1, (t - t0) / 700);
      el.textContent = Math.round(to * (1 - (1 - k) ** 3));
      if (k < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };

  const showReveal = (d, mine) => {
    reveal.querySelector('.geo-common').replaceChildren(...d.common.map(([name, share]) => {
      const li = document.createElement('li');
      li.style.setProperty('--share', `${Math.max(share, 2)}%`);
      if (name === mine) li.className = 'is-mine';
      li.append(Object.assign(document.createElement('span'), { textContent: name }),
        Object.assign(document.createElement('span'), { textContent: `${share}%` }));
      return li;
    }));
    reveal.querySelector('.geo-gems').replaceChildren(...d.gems.map((name) => Object.assign(document.createElement('li'), { textContent: name })));
    reveal.hidden = false;
  };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const guess = input.value.trim();
    if (!guess) return;
    const d = await load();
    const index = findAnswer(d, guess);
    if (index === null || index === undefined) {
      const wrong = d.wrong[key(guess)];
      feedback.classList.remove('is-good');
      feedback.textContent = wrong ? `${wrong} Try another.` : `Geolinn doesn’t know “${guess}” as a country in Africa. Try another.`;
      return;
    }
    const [name, points, tier, tierName, oneIn] = d.answers[index];
    if (seen.has(name)) {
      feedback.classList.remove('is-good');
      feedback.textContent = `${name} is already counted, for ${points} points. Try another.`;
      return;
    }
    seen.add(name);
    input.value = '';
    feedback.classList.add('is-good');
    feedback.textContent = `${name}: ${points} points, ${tierName}.`;
    stamp.dataset.tier = tier;
    stamp.querySelector('span').textContent = tierName;
    countUp(stamp.querySelector('b'), points);
    stamp.classList.remove('is-stamping');
    void stamp.offsetWidth;
    stamp.classList.add('is-stamping');
    form.querySelector('.geo-answer-name').textContent = name;
    form.querySelector('.geo-answer-note').textContent = oneIn <= 1
      ? `${tierName}. ${TIER_NOTES[tier]}.`
      : `${tierName}. Roughly 1 in ${oneIn.toLocaleString('en-US')} players would say this.`;
    result.hidden = false;
    const chip = document.createElement('li');
    chip.style.setProperty('--dot', TIER_COLORS[tier]);
    chip.textContent = `${name} · ${points}`;
    tried.append(chip);
    showReveal(d, name);
  });
}
