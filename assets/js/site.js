// fansist.github.io: every effect here is an enhancement. With JavaScript off,
// all content is still visible and every link still works.

import { setupSonar, setupGeoTry } from './games.js';

const root = document.documentElement;
const motionQuery = matchMedia('(prefers-reduced-motion: reduce)');
// deliberate-ignore no-active-state: (hover: hover) is a media query, not a hover style.
const finePointer = matchMedia('(pointer: fine) and (hover: hover)');
const PAUSE_KEY = 'fire-paused';
const HEAT = ['#d42a1b', '#ff5a1f', '#ffb627', '#ffe3a3'];

const state = {
  motionOK: !motionQuery.matches,
  paused: localStorage.getItem(PAUSE_KEY) === '1',
};

const isLive = () => state.motionOK && !state.paused && !document.hidden;
const listeners = new Set();
const onFireChange = (fn) => listeners.add(fn);
const announce = () => listeners.forEach((fn) => fn());
// Effects register here so the easter egg can call them; each is a no-op until set up.
const fx = { emberBurst: () => {}, sparkBurst: () => {}, heroFire: null, createFire: null };

/* ---------- pause control (WCAG 2.2.2) ---------- */

function setupFireToggle() {
  const btn = document.querySelector('.fire-toggle');
  const label = btn.querySelector('.fire-toggle-label');
  const render = () => {
    root.classList.toggle('paused', state.paused || !state.motionOK);
    btn.setAttribute('aria-pressed', String(state.paused));
    label.textContent = state.paused ? 'Light fire' : 'Pause fire';
  };
  btn.addEventListener('click', () => {
    state.paused = !state.paused;
    localStorage.setItem(PAUSE_KEY, state.paused ? '1' : '0');
    render();
    announce();
  });
  motionQuery.addEventListener('change', () => { state.motionOK = !motionQuery.matches; render(); announce(); });
  document.addEventListener('visibilitychange', announce);
  render();
}

/* ---------- canvases ---------- */

function fitCanvas(canvas) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = window.innerWidth;
  const h = window.innerHeight;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w, h };
}

function loop(step) {
  let raf = 0;
  let last = 0;
  const frame = (t) => {
    // dt is capped so motion never jumps; raw is the true frame time, for measuring speed.
    const raw = (t - last) / 1000;
    const dt = Math.min(raw, 0.05);
    last = t;
    const keep = step(dt, raw);
    raf = keep ? requestAnimationFrame(frame) : 0;
  };
  return {
    start() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } },
    stop() { cancelAnimationFrame(raf); raf = 0; },
  };
}

// Embers rise from the bottom of the window. Near the hero they are dense;
// further down the page they thin out so text stays calm.
function setupEmbers() {
  const canvas = document.querySelector('.embers');
  const hero = document.querySelector('.hero');
  let { ctx, w, h } = fitCanvas(canvas);
  const embers = [];
  const spawn = (anywhere) => ({
    x: Math.random() * w,
    y: anywhere ? Math.random() * h : h + 10,
    r: 0.6 + Math.random() * 2.2,
    vy: 18 + Math.random() * 46,
    sway: Math.random() * Math.PI * 2,
    swaySpeed: 0.6 + Math.random() * 1.6,
    life: 0,
    maxLife: 4 + Math.random() * 6,
    color: HEAT[1 + Math.floor(Math.random() * 3)],
  });
  // Measured on scroll and resize, never inside the frame loop, so drawing never forces layout.
  let nearHero = 1;
  const measure = () => { nearHero = Math.max(0, Math.min(1, hero.getBoundingClientRect().bottom / h)); };
  window.addEventListener('scroll', measure, { passive: true });
  measure();
  const target = () => {
    const base = Math.min(110, (w * h) / 14000);
    return Math.round(base * (0.25 + 0.75 * nearHero));
  };
  for (let i = 0; i < target(); i += 1) embers.push(spawn(true));
  fx.emberBurst = (count) => {
    for (let i = 0; i < count; i += 1) {
      embers.push({ ...spawn(false), y: h + Math.random() * 60, vy: 90 + Math.random() * 230, r: 1 + Math.random() * 2.8, maxLife: 3 + Math.random() * 3 });
    }
  };

  const step = (dt) => {
    ctx.clearRect(0, 0, w, h);
    const want = target();
    while (embers.length < want) embers.push(spawn(false));
    ctx.globalCompositeOperation = 'lighter';
    for (let i = embers.length - 1; i >= 0; i -= 1) {
      const e = embers[i];
      e.life += dt;
      e.sway += e.swaySpeed * dt;
      e.y -= e.vy * dt;
      e.x += Math.sin(e.sway) * 14 * dt;
      const fade = Math.min(1, e.life / 0.6) * Math.max(0, 1 - e.life / e.maxLife);
      if (fade <= 0 || e.y < -10) {
        if (embers.length > want) embers.splice(i, 1); else embers[i] = spawn(false);
        continue;
      }
      const flicker = 0.75 + Math.sin(e.life * 9 + e.sway) * 0.25;
      ctx.globalAlpha = fade * flicker * 0.9;
      ctx.fillStyle = e.color;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    return true;
  };
  const runner = loop(step);
  const sync = () => {
    if (isLive()) runner.start();
    else { runner.stop(); ctx.clearRect(0, 0, w, h); }
  };
  window.addEventListener('resize', () => { ({ ctx, w, h } = fitCanvas(canvas)); measure(); });
  onFireChange(sync);
  sync();
}

/* ---------- cursor: a torch that throws sparks ---------- */

function setupCursor() {
  // A cursor that trails behind the pointer is motion, so reduced motion keeps the system cursor.
  if (!finePointer.matches || !state.motionOK) return;
  const canvas = document.querySelector('.sparks');
  const dot = document.querySelector('.cursor-dot');
  const ring = document.querySelector('.cursor-ring');
  let { ctx, w, h } = fitCanvas(canvas);
  const sparks = [];
  const pos = { x: -100, y: -100 };
  const ringPos = { x: -100, y: -100 };
  let lastSpawn = { x: 0, y: 0 };

  root.classList.add('has-cursor');

  const emit = (x, y, count, power) => {
    for (let i = 0; i < count; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const s = (40 + Math.random() * 140) * power;
      sparks.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60 * power, life: 0, max: 0.35 + Math.random() * 0.5, color: HEAT[1 + Math.floor(Math.random() * 3)] });
    }
  };

  const step = (dt) => {
    ringPos.x += (pos.x - ringPos.x) * Math.min(1, dt * 14);
    ringPos.y += (pos.y - ringPos.y) * Math.min(1, dt * 14);
    ring.style.transform = `translate(${ringPos.x}px, ${ringPos.y}px)`;
    ctx.clearRect(0, 0, w, h);
    if (!isLive()) { sparks.length = 0; return true; }
    ctx.globalCompositeOperation = 'lighter';
    for (let i = sparks.length - 1; i >= 0; i -= 1) {
      const p = sparks[i];
      p.life += dt;
      if (p.life >= p.max) { sparks.splice(i, 1); continue; }
      p.vy += 260 * dt;
      p.vx *= 0.96;
      const px = p.x;
      const py = p.y;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      ctx.globalAlpha = 1 - p.life / p.max;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    return true;
  };
  loop(step).start();
  fx.sparkBurst = (x, y, count, power) => { if (isLive()) emit(x, y, count, power); };

  const hotSelector = 'a, button, [role="tab"], summary, [data-tilt]';
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    pos.x = e.clientX;
    pos.y = e.clientY;
    dot.style.transform = `translate(${pos.x}px, ${pos.y}px)`;
    root.classList.remove('cursor-out');
    root.classList.toggle('cursor-hot', Boolean(e.target.closest && e.target.closest(hotSelector)));
    // Over a game's section the cursor takes that game's colours, and fire sparks stay out of it.
    const themed = e.target.closest && e.target.closest('[data-cursor]');
    if (themed) root.dataset.cursorTheme = themed.dataset.cursor; else delete root.dataset.cursorTheme;
    const dist = Math.hypot(pos.x - lastSpawn.x, pos.y - lastSpawn.y);
    if (dist > 14 && isLive() && !themed) {
      emit(pos.x, pos.y, Math.min(4, Math.ceil(dist / 30)), 0.6);
      lastSpawn = { x: pos.x, y: pos.y };
    }
  }, { passive: true });
  window.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse') return;
    root.classList.add('cursor-down');
    if (isLive() && !root.dataset.cursorTheme) emit(e.clientX, e.clientY, 22, 1.2);
  });
  window.addEventListener('pointerup', () => root.classList.remove('cursor-down'));
  document.addEventListener('pointerleave', () => root.classList.add('cursor-out'));
  window.addEventListener('blur', () => root.classList.add('cursor-out'));
  window.addEventListener('resize', () => { ({ ctx, w, h } = fitCanvas(canvas)); });
}

/* ---------- tilt and heat on cards ---------- */

function setupTilt() {
  const MAX_TILT = 7;
  document.querySelectorAll('[data-tilt]').forEach((el) => {
    let frame = 0;
    el.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      const r = el.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width;
      const py = (e.clientY - r.top) / r.height;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        el.style.setProperty('--mx', `${px * 100}%`);
        el.style.setProperty('--my', `${py * 100}%`);
        if (state.motionOK) {
          el.classList.add('is-tilting');
          el.style.setProperty('--rx', `${(0.5 - py) * MAX_TILT}deg`);
          el.style.setProperty('--ry', `${(px - 0.5) * MAX_TILT}deg`);
        }
      });
    });
    el.addEventListener('pointerleave', () => {
      cancelAnimationFrame(frame);
      el.classList.remove('is-tilting');
      el.style.setProperty('--rx', '0deg');
      el.style.setProperty('--ry', '0deg');
    });
  });
}

/* ---------- letters: the name is forged, headings cool ---------- */

function splitLetters(el) {
  const walk = (node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const frag = document.createDocumentFragment();
      [...node.textContent].forEach((c) => {
        if (c === ' ') { frag.append(' '); return; }
        const s = document.createElement('span');
        s.className = 'ch';
        s.textContent = c;
        frag.append(s);
      });
      node.replaceWith(frag);
    } else {
      [...node.childNodes].forEach(walk);
    }
  };
  walk(el);
  el.querySelectorAll('.ch').forEach((c, i) => c.style.setProperty('--i', i));
}

function setupForge() {
  const name = document.querySelector('.hero-name');
  splitLetters(name);
  if (state.motionOK) name.classList.add('forging');
}

function setupCooling() {
  const heads = document.querySelectorAll('[data-cool]');
  heads.forEach((h) => {
    const text = h.textContent.trim();
    h.setAttribute('aria-label', text);
    const inner = document.createElement('span');
    inner.setAttribute('aria-hidden', 'true');
    inner.textContent = text;
    h.replaceChildren(inner);
    splitLetters(inner);
  });
  if (!state.motionOK || !('IntersectionObserver' in window)) return;
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (en.isIntersecting) { en.target.classList.remove('is-hot'); io.unobserve(en.target); }
    });
  }, { rootMargin: '0px 0px -15% 0px' });
  heads.forEach((h) => {
    const r = h.getBoundingClientRect();
    if (r.top > window.innerHeight) { h.classList.add('is-hot'); io.observe(h); }
  });
}

/* ---------- typed line ---------- */

function setupTyping() {
  const el = document.querySelector('.typed');
  const phrases = [
    'software that teaches each kid differently.',
    'maps of five thousand years of history.',
    'websites for businesses that don’t have one.',
    'a submarine game you play by sound.',
    'a geography game where rare answers win.',
    'a game about a fire. Soon.',
  ];
  if (!state.motionOK) return;
  let p = 0;
  let timer = 0;
  const wait = (ms) => new Promise((res) => { timer = setTimeout(res, ms); });
  const typeOut = async (text) => {
    el.classList.add('is-typing');
    for (let i = 1; i <= text.length; i += 1) { el.textContent = text.slice(0, i); await wait(34 + Math.random() * 40); }
  };
  const erase = async () => {
    const text = el.textContent;
    for (let i = text.length - 1; i >= 0; i -= 1) { el.textContent = text.slice(0, i); await wait(16); }
  };
  const run = async () => {
    el.textContent = '';
    await wait(900);
    await typeOut(phrases[0]);
    for (;;) {
      await wait(2200);
      if (!isLive()) { el.classList.remove('is-typing'); return; }
      await erase();
      p = (p + 1) % phrases.length;
      await typeOut(phrases[p]);
    }
  };
  let running = false;
  const sync = () => {
    if (isLive() && !running) { running = true; run().finally(() => { running = false; }); }
  };
  onFireChange(() => { if (!isLive()) clearTimeout(timer); sync(); });
  sync();
}

/* ---------- counters ---------- */

function setupCounters() {
  if (!state.motionOK || !('IntersectionObserver' in window)) return;
  const fmt = new Intl.NumberFormat('en-US');
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      io.unobserve(en.target);
      const el = en.target;
      const end = Number(el.dataset.count);
      const dur = 1300;
      const t0 = performance.now();
      const tick = (t) => {
        const k = Math.min(1, (t - t0) / dur);
        const eased = 1 - (1 - k) ** 3;
        el.textContent = fmt.format(Math.round(end * eased));
        if (k < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  }, { threshold: 0.6 });
  document.querySelectorAll('[data-count]').forEach((el) => io.observe(el));
}

/* ---------- views chart: burn in, then a crosshair on hover ---------- */

function setupChart() {
  const fig = document.querySelector('.growth');
  if (!fig) return;
  const svg = fig.querySelector('svg');
  const line = fig.querySelector('.line');
  const data = JSON.parse(document.getElementById('views-data').textContent);
  const tip = fig.querySelector('.growth-tip');
  const hover = fig.querySelector('.hover');
  const hLine = hover.querySelector('.hover-line');
  const hDot = hover.querySelector('.hover-dot');
  const fmt = new Intl.NumberFormat('en-US');

  if (state.motionOK && 'IntersectionObserver' in window) {
    const len = Math.ceil(line.getTotalLength());
    fig.style.setProperty('--len', len);
    const r = fig.getBoundingClientRect();
    if (r.top > window.innerHeight * 0.8) {
      fig.classList.add('will-burn');
      const io = new IntersectionObserver((entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          io.disconnect();
          requestAnimationFrame(() => fig.classList.add('burnt'));
        }
      }, { threshold: 0.4 });
      io.observe(fig);
    }
  }

  const plot = svg.querySelector('.plot-hit');
  const toSvg = (e) => {
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    return pt.matrixTransform(svg.getScreenCTM().inverse());
  };
  plot.addEventListener('pointermove', (e) => {
    const p = toSvg(e);
    let best = data[0];
    for (const d of data) if (Math.abs(d.x - p.x) < Math.abs(best.x - p.x)) best = d;
    hover.style.display = '';
    hLine.setAttribute('x1', best.x);
    hLine.setAttribute('x2', best.x);
    hDot.setAttribute('cx', best.x);
    hDot.setAttribute('cy', best.y);
    const box = svg.getBoundingClientRect();
    const figBox = fig.getBoundingClientRect();
    const scale = box.width / svg.viewBox.baseVal.width;
    tip.hidden = false;
    tip.innerHTML = `<b>${best.label}</b>${fmt.format(best.views)} views, ${fmt.format(best.subs)} subscribers`;
    tip.style.left = `${box.left - figBox.left + best.x * scale}px`;
    tip.style.top = `${box.top - figBox.top + best.y * scale}px`;
  });
  plot.addEventListener('pointerleave', () => { hover.style.display = 'none'; tip.hidden = true; });
}

/* ---------- timeline fuse ---------- */

function setupFuse() {
  const fuse = document.querySelector('.fuse');
  const spark = document.createElement('span');
  spark.className = 'fuse-spark';
  spark.setAttribute('aria-hidden', 'true');
  fuse.prepend(spark);
  const items = [...fuse.querySelectorAll('li')];
  let ticking = false;
  const update = () => {
    ticking = false;
    // Read every position first, then write, so the browser lays out once per frame.
    const r = fuse.getBoundingClientRect();
    const mark = window.innerHeight * 0.62;
    const lit = items.map((li) => li.getBoundingClientRect().top < mark);
    const burn = Math.max(0, Math.min(1, (mark - r.top) / r.height));
    fuse.style.setProperty('--burn', burn.toFixed(4));
    items.forEach((li, i) => li.classList.toggle('is-lit', lit[i]));
  };
  const request = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
  window.addEventListener('scroll', request, { passive: true });
  window.addEventListener('resize', request);
  update();
}

/* ---------- Limud tabs (WAI-ARIA tabs pattern) ---------- */

function setupTabs() {
  const tabs = [...document.querySelectorAll('.rewrite [role="tab"]')];
  const panels = tabs.map((t) => document.getElementById(t.getAttribute('aria-controls')));
  const select = (i, focus) => {
    tabs.forEach((t, j) => {
      const on = i === j;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      panels[j].hidden = !on;
      if (on && state.motionOK) {
        panels[j].classList.remove('is-entering');
        void panels[j].offsetWidth;
        panels[j].classList.add('is-entering');
      }
    });
    if (focus) tabs[i].focus();
  };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => select(i, false));
    t.addEventListener('keydown', (e) => {
      const keys = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 };
      if (!(e.key in keys)) return;
      e.preventDefault();
      select((keys[e.key] + tabs.length) % tabs.length, true);
    });
  });
  select(0, false);
}

/* ---------- site filters ---------- */

function setupFilters() {
  const chips = [...document.querySelectorAll('.chip')];
  const items = [...document.querySelectorAll('.site-grid li')];
  const status = document.querySelector('.filter-status');
  chips.forEach((chip) => chip.addEventListener('click', () => {
    const f = chip.dataset.filter;
    chips.forEach((c) => c.setAttribute('aria-pressed', String(c === chip)));
    const showing = items.filter((li) => f === 'all' || li.dataset.kind === f);
    const shown = showing.length;
    items.forEach((li) => { li.hidden = !showing.includes(li); li.classList.remove('is-entering'); });
    if (state.motionOK) {
      void document.body.offsetWidth; // one reflow restarts every card's entrance
      showing.forEach((li, i) => { li.style.setProperty('--i', i); li.classList.add('is-entering'); });
    }
    const name = chip.firstChild.textContent.trim();
    status.textContent = f === 'all' ? `Showing all ${items.length} sites.` : `Showing ${shown} of ${items.length}: ${name.toLowerCase()}.`;
  }));
}

/* ---------- video player dialog ---------- */

function setupPlayer() {
  const dialog = document.querySelector('.player');
  if (typeof dialog.showModal !== 'function') return;
  const frame = dialog.querySelector('.player-frame');
  const title = dialog.querySelector('.player-title');
  const out = dialog.querySelector('.player-out');
  const close = () => dialog.close();
  dialog.querySelector('.player-close').addEventListener('click', close);
  dialog.addEventListener('click', (e) => { if (e.target === dialog) close(); });
  dialog.addEventListener('close', () => { frame.replaceChildren(); });
  document.querySelectorAll('[data-video]').forEach((a) => a.addEventListener('click', (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) return;
    e.preventDefault();
    const id = a.dataset.video;
    const name = a.querySelector('.vid-title').textContent;
    title.textContent = name;
    out.href = a.href;
    dialog.classList.toggle('is-short', a.hasAttribute('data-short'));
    const iframe = document.createElement('iframe');
    iframe.src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`;
    iframe.title = name;
    iframe.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    frame.replaceChildren(iframe);
    dialog.showModal();
  }));
}

/* ---------- screenshot galleries (the game, and inside Limud) ---------- */

function setupGallery() {
  document.querySelectorAll('[data-gallery]').forEach((fig) => {
    const main = fig.querySelector('[data-gallery-main]');
    const caption = fig.querySelector('[data-gallery-caption]');
    const url = fig.querySelector('.browser-url');
    const link = fig.querySelector('[data-gallery-link]');
    const suffix = fig.dataset.gallerySuffix || '';
    const buttons = [...fig.querySelectorAll('[data-gallery-thumbs] button')];
    let latest = 0;
    buttons.forEach((btn) => btn.addEventListener('click', () => {
      if (btn.getAttribute('aria-pressed') === 'true') return;
      buttons.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      caption.textContent = `${btn.dataset.caption}${suffix}`;
      if (url && btn.dataset.url) url.textContent = btn.dataset.url;
      if (link) link.href = btn.dataset.full;
      const mine = ++latest;
      const next = new Image();
      // Same candidates and sizes as the visible image, so the preload fetches the file it will show.
      if (btn.dataset.srcset) { next.sizes = main.sizes; next.srcset = btn.dataset.srcset; }
      next.src = btn.dataset.full;
      // Swap only once the new picture is decoded, and only if no later click replaced it.
      const show = () => {
        if (mine !== latest) return;
        if (btn.dataset.srcset) main.srcset = btn.dataset.srcset;
        main.src = btn.dataset.full;
        main.alt = btn.dataset.alt;
        main.classList.remove('is-swapping');
      };
      const ready = next.decode().catch(() => {});
      if (!state.motionOK) { ready.then(show); return; }
      main.classList.add('is-swapping');
      Promise.all([ready, new Promise((res) => { setTimeout(res, 200); })]).then(show);
    }));
  });
}

/* ---------- the hero fire (WebGL 2, loaded only where it runs) ---------- */

const heroLook = () => (window.innerWidth > 760
  ? { center: 0.74, spread: 0.62, height: 1.2 }
  : { center: 0.62, spread: 1.15, height: 0.95 });

// Fewer pixels when frames run long; the fire is soft, so a lower resolution barely shows.
// Returns true to give up and hold a still frame: when frames are hopeless (under 12 a
// second, judged after 10 frames, so about two seconds of stutter at worst), or still slow
// at the smallest size (judged every 30 frames).
const WARMUP_FRAMES = 5;
function adaptiveScale(fire) {
  let seen = 0;
  let frames = 0;
  let spent = 0;
  return (dt) => {
    seen += 1;
    if (seen <= WARMUP_FRAMES) return false; // the first frames include compiling the shader
    frames += 1;
    spent += dt;
    if (frames === 10 && spent / frames > 1 / 12) return true; // hopeless: no need to wait for 30
    if (frames < 30) return false;
    const average = spent / frames;
    frames = 0;
    spent = 0;
    if (average > 1 / 12) return true;
    if (average <= 1 / 40) return false;
    if (fire.scale > 0.22) { fire.setScale(fire.scale * 0.8); return false; }
    return true;
  };
}

// Heavy, optional work waits until the page is idle, so it never delays the first paint or the first tap.
const whenIdle = (fn) => ('requestIdleCallback' in window
  ? requestIdleCallback(() => fn(), { timeout: 2500 })
  : setTimeout(fn, 1200));

async function setupHeroFire() {
  const hero = document.querySelector('.hero');
  if (!hero || !('WebGL2RenderingContext' in window)) return;
  const canvas = document.createElement('canvas');
  canvas.className = 'fire-gl';
  canvas.setAttribute('aria-hidden', 'true');
  hero.querySelector('.heat').after(canvas);
  let fire = null;
  try {
    const { createFire } = await import('./fire.js');
    const force = new URLSearchParams(window.location.search).has('forcefire');
    fx.createFire = (c, look) => createFire(c, { ...look, force });
    fire = fx.createFire(canvas, { ...heroLook(), scale: 0.5 });
  } catch (err) {
    console.error('hero fire failed', err);
  }
  if (!fire) { canvas.remove(); return; }
  fx.heroFire = fire;
  hero.classList.add('has-gl-fire');

  let time = 2.5; // start mid-burn, so the very first frame already has flames
  let visible = true;
  let tooSlow = false;
  const adapt = adaptiveScale(fire);
  // Paused, reduced motion or too slow: one still frame, so the fire is there but does not move.
  const still = () => fire.draw(time, 0);
  // Fades in over the CSS glow on its first frame.
  requestAnimationFrame(() => requestAnimationFrame(() => canvas.classList.add('is-lit')));
  const runner = loop((dt, raw) => {
    if (!visible || !isLive() || tooSlow) return false;
    time += dt;
    // The real frame time: the capped dt would hide a 150 ms frame as 50 ms.
    if (adapt(raw)) { tooSlow = true; still(); return false; }
    fire.draw(time, dt);
    return true;
  });
  const sync = () => {
    if (visible && isLive() && !tooSlow) runner.start();
    else { runner.stop(); still(); }
  };
  new IntersectionObserver((entries) => { visible = entries[0].isIntersecting; sync(); }).observe(hero);
  canvas.addEventListener('webglcontextlost', () => { runner.stop(); canvas.remove(); hero.classList.remove('has-gl-fire'); fx.heroFire = null; });
  let resizeTimer = 0;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => { fire.setLook(heroLook()); fire.resize(); still(); }, 150);
  });
  window.addEventListener('pointermove', (e) => {
    const r = hero.getBoundingClientRect();
    const inside = e.clientY >= r.top && e.clientY <= r.bottom;
    // Capped so the flames lean toward the cursor without sweeping across the words.
    const lean = (e.clientX / window.innerWidth - heroLook().center) * 2.2;
    fire.lean(inside ? Math.max(-0.55, Math.min(0.55, lean)) : 0);
  }, { passive: true });
  hero.addEventListener('pointerdown', () => fire.flare(0.9));
  onFireChange(sync);
  sync();
}

/* ---------- easter egg: type "fire" (or tap the name five times) ---------- */

const BLAZE_MS = 4000;

function blazeOverlay() {
  if (!fx.createFire) return null;
  const canvas = document.createElement('canvas');
  canvas.className = 'blaze-gl';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.append(canvas);
  const fire = fx.createFire(canvas, { center: 0.5, spread: 1.3, height: 1.0, gain: 0.55, scale: 0.4 });
  if (!fire) { canvas.remove(); return null; }
  fire.flare(0.9, BLAZE_MS - 400);
  let time = 1.5;
  const runner = loop((dt) => { time += dt; fire.draw(time, dt); return true; });
  runner.start();
  requestAnimationFrame(() => canvas.classList.add('is-lit'));
  return () => {
    canvas.classList.remove('is-lit');
    setTimeout(() => { runner.stop(); fire.destroy(); canvas.remove(); }, 700);
  };
}

function setupEasterEgg() {
  const name = document.querySelector('.hero-name');
  const status = document.createElement('p');
  status.className = 'visually-hidden';
  status.setAttribute('role', 'status');
  const toast = document.createElement('p');
  toast.className = 'blaze-toast';
  toast.setAttribute('aria-hidden', 'true');
  document.body.append(status, toast);
  let toastTimer = 0;
  const say = (message, ms) => {
    toast.textContent = message;
    status.textContent = message;
    toast.classList.add('is-shown');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('is-shown'), ms);
  };

  let blazing = false;
  const ignite = () => {
    if (blazing) return;
    if (!state.motionOK) { say('You found it. Your device asks for less motion, so the fire stays calm.', 4000); return; }
    if (state.paused) { say('You found it. Light the fire first: the button at the top.', 4000); return; }
    blazing = true;
    say('You found the fire.', BLAZE_MS - 600);
    root.classList.add('ablaze');
    const heads = [...document.querySelectorAll('[data-cool]')];
    heads.forEach((h) => h.classList.add('is-hot'));
    if (fx.heroFire) fx.heroFire.flare(1.2, BLAZE_MS);
    fx.emberBurst(220);
    let bursts = 0;
    const sparks = setInterval(() => {
      fx.sparkBurst(Math.random() * window.innerWidth, window.innerHeight * (0.35 + Math.random() * 0.6), 18, 1.4);
      bursts += 1;
      if (bursts > 10) clearInterval(sparks);
    }, 220);
    const putOut = blazeOverlay();
    setTimeout(() => {
      root.classList.remove('ablaze');
      heads.forEach((h) => h.classList.remove('is-hot'));
      if (putOut) putOut();
      blazing = false;
    }, BLAZE_MS);
  };

  let typed = '';
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.key.length !== 1) return;
    if (e.target.closest && e.target.closest('input, textarea, select, [contenteditable]')) return;
    typed = (typed + e.key.toLowerCase()).slice(-4);
    if (typed === 'fire') { typed = ''; ignite(); }
  });
  // Touch screens have no keyboard: five taps on the name within two and a half seconds.
  let taps = [];
  name.addEventListener('click', () => {
    const now = performance.now();
    taps = [...taps.filter((t) => now - t < 2500), now];
    if (taps.length >= 5) { taps = []; ignite(); }
  });
  console.info('%cType "fire" anywhere on this page.', 'font: 700 14px sans-serif; color: #ff5a1f');
}

/* ---------- top bar ---------- */

function setupTopbar() {
  const bar = document.querySelector('.topbar');
  const update = () => bar.classList.toggle('is-scrolled', window.scrollY > 40);
  window.addEventListener('scroll', update, { passive: true });
  update();
}

const steps = [setupFireToggle, setupForge, setupCooling, setupTyping, setupEmbers, setupCursor, setupTilt, setupCounters, setupChart, setupFuse, setupTabs, setupFilters, setupGallery, setupPlayer, setupTopbar, () => whenIdle(setupHeroFire), setupEasterEgg,
  () => setupSonar({ isLive, onFireChange, motionOK: () => state.motionOK }), () => setupGeoTry({ motionOK: () => state.motionOK })];
steps.forEach((fn) => {
  try { fn(); } catch (err) { console.error(`${fn.name} failed`, err); }
});
