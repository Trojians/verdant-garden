// Verdant Garden — the screenshot scenes behind ?shot=cover|plant|harvest|autumn.
// Each scene plays the real rules forward from a fresh world — the same
// plant/water/end-day calls the player uses — then frames the moment. The
// same seed always grows the same garden, so re-shooting gives the same frame.
import { CROPS } from './config.js';
import { layout } from './render.js';
import {
  createWorld, startGame, selectSeed, selectTool, buySeed, plantPlot, waterPlot,
  clickPlot, endDay, season,
} from './world.js';

/** Water every planted bed, then end the day — what a careful player does. */
function tendAndEnd(state, view, fx, times) {
  for (let n = 0; n < times; n += 1) {
    for (let i = 0; i < state.plots.length; i += 1) {
      if (state.plots[i].crop) fx(waterPlot(state, i));
    }
    fx(endDay(state));
  }
}

function plant(state, view, fx, index, cropId) {
  fx(selectSeed(state, cropId));
  fx(plantPlot(state, index));
}

function plotCenter(index) {
  const r = layout().plots[index];
  return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
}

function setBanner(view, title, sub) {
  view.banner = { title, sub, from: 1200, until: 3600 };
}

export const SHOT_NAMES = ['cover', 'plant', 'harvest', 'autumn'];

/** Stage `name` on a fresh seeded world. `fx` is the game's action handler. */
export function stageShot(state, view, name, fx) {
  view.clock = 1200; // staging happens at a fixed clock; the frame renders at 1600
  fx(startGame(state));
  if (name === 'cover') {
    // Day 1: a mixed bed. Day 2: pick the first radishes, replant. Day 3:
    // beds at every stage — ripe radish and lettuce, growing carrots and
    // sunflowers, young tomatoes — and the can in hand.
    fx(buySeed(state, 'tomato'));
    fx(buySeed(state, 'sunflower'));
    plant(state, view, fx, 0, 'radish');
    plant(state, view, fx, 1, 'radish');
    plant(state, view, fx, 2, 'radish');
    plant(state, view, fx, 6, 'lettuce');
    plant(state, view, fx, 7, 'lettuce');
    plant(state, view, fx, 12, 'carrot');
    plant(state, view, fx, 13, 'carrot');
    plant(state, view, fx, 18, 'tomato');
    plant(state, view, fx, 19, 'tomato');
    plant(state, view, fx, 8, 'sunflower');
    plant(state, view, fx, 14, 'sunflower');
    tendAndEnd(state, view, fx, 1);
    fx(clickPlot(state, 0));
    fx(clickPlot(state, 1));
    fx(buySeed(state, 'radish'));
    fx(buySeed(state, 'radish'));
    plant(state, view, fx, 0, 'radish');
    plant(state, view, fx, 1, 'radish');
    tendAndEnd(state, view, fx, 1);
    fx(selectTool(state, 'water'));
    const c = plotCenter(18);
    view.mouse = { x: c.x, y: c.y - 10, inside: true };
    view.hoverPlot = 18;
    setBanner(view, 'Day 3 · Spring', 'Sunny — the beds are drinking');
  } else if (name === 'plant') {
    // Day 1, fresh soil: the first seeds go in, the first beds get water.
    plant(state, view, fx, 0, 'radish');
    plant(state, view, fx, 1, 'radish');
    plant(state, view, fx, 6, 'lettuce');
    plant(state, view, fx, 12, 'carrot');
    fx(waterPlot(state, 0));
    fx(waterPlot(state, 1));
    fx(selectSeed(state, 'radish'));
    const c = plotCenter(2);
    view.mouse = { x: c.x, y: c.y - 10, inside: true };
    view.hoverPlot = 2;
    state.message = 'Plant a seed, then water it — growth needs damp soil.';
  } else if (name === 'harvest') {
    // Summer, day 8: tomatoes planted on day 1 ripen as the season turns.
    fx(buySeed(state, 'tomato'));
    fx(buySeed(state, 'tomato'));
    fx(buySeed(state, 'tomato'));
    plant(state, view, fx, 0, 'tomato');
    plant(state, view, fx, 1, 'tomato');
    plant(state, view, fx, 2, 'tomato');
    plant(state, view, fx, 3, 'tomato');
    plant(state, view, fx, 8, 'sunflower');
    plant(state, view, fx, 6, 'radish');
    tendAndEnd(state, view, fx, 6);
    fx(clickPlot(state, 6));
    tendAndEnd(state, view, fx, 1);
    fx(clickPlot(state, 0));
    const c = plotCenter(1);
    view.mouse = { x: c.x, y: c.y - 10, inside: true };
    view.hoverPlot = 1;
    setBanner(view, 'Day 8 · Summer', 'Sunny — tomatoes love it');
  } else if (name === 'autumn') {
    // Autumn, day 19: pumpkins planted on the first autumn day are ripe.
    tendAndEnd(state, view, fx, 14);
    fx(buySeed(state, 'pumpkin'));
    fx(buySeed(state, 'pumpkin'));
    fx(buySeed(state, 'pumpkin'));
    plant(state, view, fx, 0, 'pumpkin');
    plant(state, view, fx, 1, 'pumpkin');
    plant(state, view, fx, 2, 'pumpkin');
    plant(state, view, fx, 6, 'carrot');
    plant(state, view, fx, 7, 'carrot');
    tendAndEnd(state, view, fx, 4);
    fx(clickPlot(state, 0));
    const c = plotCenter(1);
    view.mouse = { x: c.x, y: c.y - 10, inside: true };
    view.hoverPlot = 1;
    setBanner(view, 'Day 19 · Autumn', 'Crisp air — pumpkins are ready');
  } else {
    throw new Error(`unknown shot ${name}`);
  }
  // The day banner and the action particles are live-play feedback: in a
  // still frame they would hide the beds, so the shot keeps only the
  // floating coin text, which shows a harvest happening.
  view.particles = [];
  view.banner = null;
  view.clock = 1600; // the frame the screenshot takes
}

export function freshWorldForShot(seed) {
  return createWorld(seed);
}
