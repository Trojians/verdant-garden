// Verdant Garden — mouse and keyboard. Hit-testing reads the same layout
// the renderer draws, so a button is clickable exactly where it is painted.
import { CROPS, TOOL_WATER, TOOL_SHOVEL, PHASE_TITLE, PHASE_PLAY, PHASE_OVER } from './config.js';
import { clickPlot, selectSeed, buySeed, selectTool, endDay, startGame } from './world.js';
import { layout } from './render.js';

function inside(r, x, y) {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

/** A click. `fx` receives each action's result (for sound and particles). */
export function handleClick(state, view, x, y, fx) {
  const lay = layout();
  if (state.phase === PHASE_TITLE) {
    fx(startGame(state));
    return;
  }
  if (state.phase === PHASE_OVER) {
    if (inside(lay.restart, x, y)) fx({ ok: true, kind: 'restart' });
    return;
  }
  if (inside(lay.endDay, x, y)) {
    fx(endDay(state));
    return;
  }
  for (const p of lay.packets) {
    if (inside(p.buy, x, y)) { fx(buySeed(state, p.crop)); return; }
    if (inside(p, x, y)) { fx(selectSeed(state, p.crop)); return; }
  }
  if (inside(lay.waterTool, x, y)) { fx(selectTool(state, TOOL_WATER)); return; }
  if (inside(lay.shovelTool, x, y)) { fx(selectTool(state, TOOL_SHOVEL)); return; }
  for (const r of lay.plots) {
    if (inside(r, x, y)) { fx(clickPlot(state, r.index)); return; }
  }
}

/** Mouse move: track the pointer and which bed it hovers. */
export function handleMove(state, view, x, y) {
  view.mouse = { x, y, inside: true };
  view.hoverPlot = -1;
  for (const r of layout().plots) {
    if (inside(r, x, y)) { view.hoverPlot = r.index; break; }
  }
}

export function handleLeave(view) {
  view.mouse.inside = false;
  view.hoverPlot = -1;
}

/** A key press. Returns true when the key did something. */
export function handleKey(state, view, key, fx) {
  const k = key.toLowerCase();
  if (state.phase === PHASE_TITLE && (key === ' ' || key === 'Enter')) {
    fx(startGame(state));
    return true;
  }
  if (state.phase === PHASE_OVER && k === 'r') {
    fx({ ok: true, kind: 'restart' });
    return true;
  }
  if (state.phase !== PHASE_PLAY) return false;
  if (key === ' ' || key === 'Enter') { fx(endDay(state)); return true; }
  if (k === 'w') { fx(selectTool(state, TOOL_WATER)); return true; }
  if (k === 'x') { fx(selectTool(state, TOOL_SHOVEL)); return true; }
  if (k === 'm') { view.muted = !view.muted; return true; }
  const digit = Number.parseInt(key, 10);
  if (digit >= 1 && digit <= CROPS.length) {
    fx(selectSeed(state, CROPS[digit - 1].id));
    return true;
  }
  return false;
}
