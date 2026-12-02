// Verdant Garden — the rules. Pure logic, no DOM, no canvas: a state plus
// the actions a player (or the screenshot stager) can take on it.
// Water and soil carry between days: one watering keeps a plot damp for
// about two days, rain waters everything for free, and a crop left dry for
// two day-ends withers.
import {
  COLS, ROWS, PLOT_COUNT, CROPS, CROP_BY_ID, QUESTS, SEASONS,
  START_COINS, START_SEEDS, TOOL_SEED, TOOL_WATER, TOOL_SHOVEL,
  PHASE_TITLE, PHASE_PLAY, PHASE_OVER, YEAR_DAYS, DAYS_PER_SEASON,
  MOISTURE_NEED, MOISTURE_WATERED, WEATHERS,
  seasonOfDay, dayInSeason, growthRate, stageOf,
} from './config.js';
import { createRandom } from './random.js';

export const EVENT_PLANT = 'plant';
export const EVENT_WATER = 'water';
export const EVENT_HARVEST = 'harvest';
export const EVENT_CLEAR = 'clear';
export const EVENT_ERROR = 'error';
export const EVENT_DAY = 'day';
export const EVENT_QUEST = 'quest';
export const EVENT_BUY = 'buy';

function emptyPlot() {
  return { crop: null, growth: 0, moisture: 0, dry: 0, withered: false };
}

function weatherTable(rng) {
  const table = [];
  for (let i = 0; i < YEAR_DAYS; i += 1) {
    const r = rng.next();
    table.push(r < 0.5 ? 'sunny' : r < 0.8 ? 'cloudy' : 'rainy');
  }
  return table;
}

export function createWorld(seed) {
  const rng = createRandom(seed);
  const weather = weatherTable(rng);
  const state = {
    seed,
    phase: PHASE_TITLE,
    day: 1,
    weather,
    coins: START_COINS,
    earned: 0,
    seeds: { ...START_SEEDS },
    basket: {},
    basketValue: 0,
    plots: Array.from({ length: PLOT_COUNT }, emptyPlot),
    tool: TOOL_SEED,
    selectedSeed: 'radish',
    questIndex: 0,
    questProgress: 0,
    questDone: false,
    stats: { planted: 0, watered: 0, harvested: 0 },
    message: 'Welcome to Verdant Garden — pick a seed and plant it.',
  };
  return state;
}

export function season(state) {
  return SEASONS[Math.min(SEASONS.length - 1, Math.floor((state.day - 1) / DAYS_PER_SEASON))];
}

export function weatherToday(state) {
  // After the year ends the day counter runs past the table: keep showing
  // the last day's weather instead of reading past the end.
  const day = Math.min(state.day, YEAR_DAYS);
  return WEATHERS[state.weather[day - 1]];
}

export function weatherTomorrow(state) {
  if (state.day >= YEAR_DAYS) return null;
  return WEATHERS[state.weather[state.day]];
}

export function quest(state) {
  return QUESTS[state.questIndex];
}

export function plotRowCol(index) {
  return { row: Math.floor(index / COLS), col: index % COLS };
}

export function isMature(plot) {
  if (!plot.crop || plot.withered) return false;
  return plot.growth >= CROP_BY_ID[plot.crop].growth;
}

export function plotStage(plot) {
  if (!plot.crop) return -1;
  if (plot.withered) return -2;
  return stageOf(CROP_BY_ID[plot.crop], plot.growth);
}

function fail(message) {
  return { ok: false, kind: EVENT_ERROR, message };
}

export function startGame(state) {
  state.phase = PHASE_PLAY;
  state.message = 'Day 1 of Spring — plant something!';
  return { ok: true, kind: EVENT_DAY, message: state.message };
}

export function selectSeed(state, cropId) {
  if (!CROP_BY_ID[cropId]) return fail('No such seed.');
  state.selectedSeed = cropId;
  state.tool = TOOL_SEED;
  const crop = CROP_BY_ID[cropId];
  const rate = growthRate(crop, seasonOfDay(state.day));
  const pace = rate === 2 ? 'loves this season' : rate === 1 ? 'grows slowly now' : 'will not sprout this season';
  state.message = `${crop.name} selected — ${crop.blurb} It ${pace}.`;
  return { ok: true, kind: EVENT_PLANT, message: state.message };
}

export function buySeed(state, cropId) {
  const crop = CROP_BY_ID[cropId];
  if (!crop) return fail('No such seed.');
  if (state.coins < crop.cost) return fail(`Need ${crop.cost} coins for ${crop.name} seed.`);
  state.coins -= crop.cost;
  state.seeds[cropId] = (state.seeds[cropId] ?? 0) + 1;
  state.message = `Bought 1 ${crop.name} seed for ${crop.cost} coins.`;
  return { ok: true, kind: EVENT_BUY, message: state.message };
}

export function selectTool(state, tool) {
  state.tool = tool;
  state.message = tool === TOOL_WATER
    ? 'Watering can in hand — click a bed to water it.'
    : tool === TOOL_SHOVEL
      ? 'Shovel in hand — click a bed to clear it.'
      : 'Pick a seed, then click an empty bed to plant.';
  return { ok: true, kind: EVENT_PLANT, message: state.message };
}

/** Click a plot with the current tool. Returns what happened, for sounds and particles. */
export function clickPlot(state, index) {
  const plot = state.plots[index];
  if (!plot) return fail('No such bed.');
  if (state.phase !== PHASE_PLAY) return fail('');

  if (isMature(plot)) {
    return harvestPlot(state, index);
  }
  if (state.tool === TOOL_WATER) return waterPlot(state, index);
  if (state.tool === TOOL_SHOVEL) return clearPlot(state, index);
  return plantPlot(state, index);
}

export function plantPlot(state, index) {
  const plot = state.plots[index];
  if (plot.crop) return fail(plot.withered ? 'Withered — shovel it clear first.' : 'Already planted here.');
  const cropId = state.selectedSeed;
  const crop = CROP_BY_ID[cropId];
  if ((state.seeds[cropId] ?? 0) <= 0) return fail(`Out of ${crop.name} seeds — buy more in the pouch.`);
  if (growthRate(crop, seasonOfDay(state.day)) === 0) {
    return fail(`${crop.name} will not sprout in ${season(state).name} — try another seed.`);
  }
  state.seeds[cropId] -= 1;
  plot.crop = cropId;
  plot.growth = 0;
  plot.dry = 0;
  plot.withered = false;
  state.stats.planted += 1;
  state.message = `Planted ${crop.name}. Water it so it grows.`;
  return { ok: true, kind: EVENT_PLANT, message: state.message, plot: index };
}

export function waterPlot(state, index) {
  const plot = state.plots[index];
  if (plot.withered) return fail('Withered — shovel it clear first.');
  plot.moisture = MOISTURE_WATERED;
  plot.dry = 0;
  state.stats.watered += 1;
  state.message = plot.crop ? `Watered the ${CROP_BY_ID[plot.crop].name}.` : 'Watered the soil.';
  return { ok: true, kind: EVENT_WATER, message: state.message, plot: index };
}

export function clearPlot(state, index) {
  const plot = state.plots[index];
  if (!plot.crop) return fail('Nothing to clear here.');
  const name = CROP_BY_ID[plot.crop].name;
  state.plots[index] = emptyPlot();
  state.message = plot.withered ? `Cleared the withered ${name}.` : `Cleared the ${name}.`;
  return { ok: true, kind: EVENT_CLEAR, message: state.message, plot: index };
}

export function harvestPlot(state, index) {
  const plot = state.plots[index];
  if (!isMature(plot)) return fail('Not ripe yet — give it another day or two.');
  const crop = CROP_BY_ID[plot.crop];
  state.basket[crop.id] = (state.basket[crop.id] ?? 0) + 1;
  state.basketValue += crop.sell;
  state.coins += crop.sell;
  state.earned += crop.sell;
  state.stats.harvested += 1;
  state.plots[index] = emptyPlot();
  state.plots[index].moisture = 30;
  const q = quest(state);
  let questEvent = null;
  if (!state.questDone && (!q.crop || q.crop === crop.id)) {
    state.questProgress += 1;
    if (state.questProgress >= q.need) {
      state.questDone = true;
      state.coins += q.reward;
      state.earned += q.reward;
      questEvent = { ok: true, kind: EVENT_QUEST, message: `Quest complete: ${q.name} — +${q.reward} coins!` };
    }
  }
  state.message = `Harvested ${crop.name} — sold for ${crop.sell} coins.`;
  const event = { ok: true, kind: EVENT_HARVEST, message: state.message, plot: index, crop: crop.id, coins: crop.sell };
  if (questEvent) event.quest = questEvent;
  return event;
}

/** End the day: crops grow on damp soil, soil dries, rain waters all. */
export function endDay(state) {
  if (state.phase !== PHASE_PLAY) return fail('');
  const today = weatherToday(state);
  const seasonId = seasonOfDay(state.day);
  let grew = 0;
  let withered = 0;
  for (const plot of state.plots) {
    if (!plot.crop || plot.withered) continue;
    if (today.id === 'rainy') plot.moisture = MOISTURE_WATERED;
    if (plot.moisture >= MOISTURE_NEED) {
      const rate = growthRate(CROP_BY_ID[plot.crop], seasonId);
      if (rate > 0) {
        plot.growth += rate;
        grew += 1;
      }
      plot.dry = 0;
    } else {
      plot.dry += 1;
      if (plot.dry >= 2) {
        plot.withered = true;
        withered += 1;
      }
    }
    plot.moisture = Math.max(0, plot.moisture - today.dry);
    if (today.id === 'rainy') plot.moisture = MOISTURE_WATERED;
  }
  state.day += 1;
  const nextSeason = seasonOfDay(state.day);
  if (state.day > YEAR_DAYS) {
    state.phase = PHASE_OVER;
    state.message = 'The year is over — what a garden!';
    return { ok: true, kind: EVENT_DAY, message: state.message, grew, withered, yearOver: true };
  }
  if (nextSeason !== seasonId) {
    state.questIndex = Math.min(QUESTS.length - 1, state.questIndex + 1);
    state.questProgress = 0;
    state.questDone = false;
  }
  const s = season(state);
  const bits = [];
  if (grew > 0) bits.push(`${grew} crop${grew === 1 ? '' : 's'} grew`);
  if (withered > 0) bits.push(`${withered} withered`);
  state.message = `Day ${state.day} of ${s.name} — ${today.name.toLowerCase()}${bits.length ? ` · ${bits.join(', ')}` : ''}.`;
  return {
    ok: true, kind: EVENT_DAY, message: state.message, grew, withered,
    seasonChanged: nextSeason !== seasonId, weather: today.id,
  };
}

/** End-of-year summary for the game-over screen. */
export function summary(state) {
  let bestCrop = null;
  let bestCount = 0;
  for (const [id, count] of Object.entries(state.basket)) {
    if (count > bestCount) { bestCount = count; bestCrop = id; }
  }
  return {
    days: YEAR_DAYS,
    harvested: state.stats.harvested,
    planted: state.stats.planted,
    watered: state.stats.watered,
    earned: state.earned,
    coins: state.coins,
    bestCrop: bestCrop ? CROP_BY_ID[bestCrop].name : '—',
    bestCount,
  };
}

export { COLS, ROWS, CROPS };
