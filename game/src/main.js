// Verdant Garden — boot and the one loop. Input arrives as events, the
// world advances a day at a time, and the renderer paints what is there.
// The loop only animates: particles drift, floats rise, banners fade.
// ?seed=N fixes the weather table. ?shot=cover|plant|harvest|autumn (with
// &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot.
import { VIEW_W, VIEW_H, PHASE_TITLE, PHASE_PLAY, PHASE_OVER } from './config.js';
import { createWorld, season, weatherToday } from './world.js';
import { draw, layout } from './render.js';
import { handleClick, handleMove, handleLeave, handleKey } from './input.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);
const shotMode = shot !== null;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');

let world = createWorld(seed);
const audio = createAudio();
const view = {
  clock: 0,
  mouse: { x: -1, y: -1, inside: false },
  hoverPlot: -1,
  particles: [],
  floats: [],
  banner: null,
  toast: null,
  muted: false,
};

function plotCenter(index) {
  const r = layout().plots[index];
  return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
}

function burst(x, y, color, n, speed) {
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * Math.PI * 2 + 0.4;
    view.particles.push({
      x, y,
      vx: Math.cos(a) * speed * (0.5 + (i % 3) * 0.25),
      vy: Math.sin(a) * speed * 0.5 - 40,
      born: view.clock, life: 700, color, size: 3 + (i % 3),
    });
  }
}

function showToast(text) {
  view.toast = { text, until: view.clock + 2600 };
}

function showBanner(title, sub) {
  view.banner = { title, sub, from: view.clock, until: view.clock + 2400 };
}

function announce() {
  if (!status) return;
  status.textContent = world.phase === PHASE_TITLE
    ? 'Verdant Garden. Press Space to start planting.'
    : world.phase === PHASE_OVER
      ? `The year is over. You earned ${world.earned} coins. Press R to play again.`
      : world.message;
}

/** One action's result: sounds, particles, floats, banners, toasts. */
function applyResult(r) {
  if (!r) return;
  if (r.kind === 'restart') {
    world = createWorld(Math.floor(Math.random() * 4294967296));
    view.particles = [];
    view.floats = [];
    view.banner = null;
    view.toast = null;
    announce();
    return;
  }
  if (!r.ok) {
    if (r.message) showToast(r.message);
    if (!shotMode) audio.error();
    announce();
    return;
  }
  const at = r.plot !== undefined ? plotCenter(r.plot) : null;
  switch (r.kind) {
    case 'plant':
      if (!shotMode) audio.plant();
      if (at) burst(at.x, at.y + 20, '#7ec850', 8, 60);
      break;
    case 'water':
      if (!shotMode) audio.water();
      if (at) burst(at.x, at.y - 10, '#5b8fd6', 10, 50);
      break;
    case 'harvest':
      if (!shotMode) { audio.harvest(); audio.coin(); }
      if (at) {
        burst(at.x, at.y, '#f2b705', 12, 90);
        view.floats.push({ x: at.x, y: at.y - 30, text: `+${r.coins}`, born: view.clock, life: 1200, color: '#8a6100' });
      }
      if (r.quest) {
        if (!shotMode) audio.quest();
        showToast(r.quest.message);
      }
      break;
    case 'buy':
      if (!shotMode) audio.buy();
      break;
    case 'clear':
      if (!shotMode) audio.plant();
      if (at) burst(at.x, at.y + 20, '#a08c5a', 6, 50);
      break;
    case 'day':
      if (!shotMode) audio.day();
      if (!r.yearOver) {
        const s = season(world);
        showBanner(`Day ${world.day} · ${s.name}`, `${weatherToday(world).name} — ${s.hint}`);
      }
      break;
    case 'quest':
      if (!shotMode) audio.quest();
      showToast(r.message);
      break;
    default:
      break;
  }
  announce();
}

function toCanvas(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((e.clientX - rect.left) / rect.width) * VIEW_W,
    y: ((e.clientY - rect.top) / rect.height) * VIEW_H,
  };
}

if (shotMode) {
  // Deterministic frame: stage, paint twice, signal readiness.
  stageShot(world, view, shot, applyResult);
  draw(ctx, world, view);
  draw(ctx, world, view);
  announce();
  window.__shotReady = true;
} else {
  canvas.addEventListener('click', (e) => {
    audio.unlock();
    const p = toCanvas(e);
    handleClick(world, view, p.x, p.y, applyResult);
  });
  canvas.addEventListener('mousemove', (e) => {
    const p = toCanvas(e);
    handleMove(world, view, p.x, p.y);
  });
  canvas.addEventListener('mouseleave', () => handleLeave(view));
  window.addEventListener('keydown', (e) => {
    if (e.key === ' ') e.preventDefault();
    audio.unlock();
    if (e.key.toLowerCase() === 'm') {
      view.muted = !view.muted;
      audio.setMuted(view.muted);
    }
    handleKey(world, view, e.key, applyResult);
  });

  let last = performance.now();
  const t0 = last;
  function frame(now) {
    view.clock = now - t0;
    const dt = Math.min(100, now - last);
    last = now;
    view.particles = view.particles.filter((p) => view.clock - p.born < p.life);
    view.floats = view.floats.filter((f) => view.clock - f.born < f.life);
    draw(ctx, world, view);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  announce();
}

// Hooks for headless playtesting over CDP.
window.__game = {
  get state() { return world; },
  view,
  applyResult,
  version: 'verdant-1.0.0',
};
