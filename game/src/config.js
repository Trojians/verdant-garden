// Verdant Garden — tuning and content (crops, seasons, weather, quests).
// One place for every number the rules use, so balancing is editing data,
// not logic. All growth is in "growth points": a watered plot earns points
// at the end of each day, faster when its crop loves the season.

export const VIEW_W = 1280;
export const VIEW_H = 800;

// The garden: 6 beds across, 4 down. Plots are addressed 0..23, row-major.
export const COLS = 6;
export const ROWS = 4;
export const PLOT_COUNT = COLS * ROWS;

// A season is 7 days; a year is 4 seasons, 28 days, then the year ends.
export const DAYS_PER_SEASON = 7;
export const SEASON_COUNT = 4;
export const YEAR_DAYS = DAYS_PER_SEASON * SEASON_COUNT;

export const SEASONS = [
  { id: 'spring', name: 'Spring', short: 'SPR', leaf: '#7ec850', skyTop: '#bfe6f2', skyBot: '#eaf7e2', accent: '#5da24a', hint: 'Cool and kind — almost everything grows.' },
  { id: 'summer', name: 'Summer', short: 'SUM', leaf: '#4da33c', skyTop: '#a5dcf5', skyBot: '#fdf3c8', accent: '#e0a100', hint: 'Hot sun — tomatoes and sunflowers race ahead.' },
  { id: 'autumn', name: 'Autumn', short: 'AUT', leaf: '#c97b2e', skyTop: '#f2d3a0', skyBot: '#f7e8c8', accent: '#c96a1e', hint: 'Crisp air — pumpkins and carrots love it.' },
  { id: 'winter', name: 'Winter', short: 'WIN', leaf: '#8fb8c9', skyTop: '#cdd9e2', skyBot: '#eef2f4', accent: '#5b7d94', hint: 'Frost — nothing sprouts. Harvest what is ripe.' },
];

// Growth points a watered plot earns at the end of a day, by season match.
export const GROWTH_FAVORED = 2;
export const GROWTH_NEUTRAL = 1;
export const GROWTH_OUT = 0;

// Soil moisture 0..100. A crop advances at day end only while moisture is
// at least this high; water carries over, so one watering lasts ~2 days.
export const MOISTURE_NEED = 25;
export const MOISTURE_WATERED = 100;
export const DRY_SUNNY = 40;
export const DRY_CLOUDY = 25;
export const DRY_RAINY = 0;

// A crop that ends two days in a row too dry withers and must be shovelled.
export const WITHER_DRY_DAYS = 2;

export const WEATHERS = {
  sunny: { id: 'sunny', name: 'Sunny', glyph: '☀', dry: DRY_SUNNY },
  cloudy: { id: 'cloudy', name: 'Cloudy', glyph: '☁', dry: DRY_CLOUDY },
  rainy: { id: 'rainy', name: 'Rainy', glyph: '☂', dry: DRY_RAINY },
};

// Crops. growth: points to mature. seasons: favored / neutral / out-of-season.
// A crop out of season never sprouts — the choice of what to plant now
// versus what the season rewards is the game's central decision.
export const CROPS = [
  { id: 'radish', name: 'Radish', cost: 3, sell: 8, growth: 2, color: '#d94f5c', leafColor: '#4da33c', favored: ['spring', 'autumn'], neutral: ['summer'], blurb: 'Fast and forgiving.' },
  { id: 'lettuce', name: 'Lettuce', cost: 4, sell: 10, growth: 3, color: '#7ec850', leafColor: '#5da24a', favored: ['spring'], neutral: ['autumn'], blurb: 'Loves cool spring.' },
  { id: 'carrot', name: 'Carrot', cost: 5, sell: 14, growth: 4, color: '#e8821e', leafColor: '#4da33c', favored: ['autumn'], neutral: ['spring', 'summer'], blurb: 'Sweetens in autumn.' },
  { id: 'sunflower', name: 'Sunflower', cost: 6, sell: 18, growth: 4, color: '#f2b705', leafColor: '#4da33c', favored: ['summer'], neutral: ['spring'], blurb: 'Tall, bright, sunny.' },
  { id: 'tomato', name: 'Tomato', cost: 8, sell: 24, growth: 6, color: '#e23b2e', leafColor: '#3f7d33', favored: ['summer'], neutral: ['spring'], blurb: 'Summer gold.' },
  { id: 'pumpkin', name: 'Pumpkin', cost: 12, sell: 40, growth: 8, color: '#e8821e', leafColor: '#3f7d33', favored: ['autumn'], neutral: ['summer'], blurb: 'Slow, heavy, worth it.' },
];

export const CROP_BY_ID = Object.fromEntries(CROPS.map((c) => [c.id, c]));

// One quest per season, paid in coins when its harvest count is reached.
export const QUESTS = [
  { season: 'spring', name: 'Spring Harvest', need: 6, crop: null, reward: 25, text: 'Harvest any 6 crops' },
  { season: 'summer', name: 'Tomato Time', need: 4, crop: 'tomato', reward: 40, text: 'Harvest 4 tomatoes' },
  { season: 'autumn', name: 'Pumpkin Patch', need: 3, crop: 'pumpkin', reward: 60, text: 'Harvest 3 pumpkins' },
  { season: 'winter', name: 'Frost Harvest', need: 4, crop: null, reward: 30, text: 'Harvest any 4 crops' },
];

export const START_COINS = 40;
export const START_SEEDS = { radish: 3, lettuce: 2, carrot: 2, sunflower: 1, tomato: 1, pumpkin: 0 };

export const TOOL_SEED = 'seed';
export const TOOL_WATER = 'water';
export const TOOL_SHOVEL = 'shovel';

export const PHASE_TITLE = 'title';
export const PHASE_PLAY = 'play';
export const PHASE_OVER = 'over';

/** Season id for a day number (1-based). */
export function seasonOfDay(day) {
  return SEASONS[Math.min(SEASON_COUNT - 1, Math.floor((day - 1) / DAYS_PER_SEASON))].id;
}

/** Day number within its season (1-based). */
export function dayInSeason(day) {
  return ((day - 1) % DAYS_PER_SEASON) + 1;
}

/** Growth points per watered day for a crop in a season. */
export function growthRate(crop, seasonId) {
  if (crop.favored.includes(seasonId)) return GROWTH_FAVORED;
  if (crop.neutral.includes(seasonId)) return GROWTH_NEUTRAL;
  return GROWTH_OUT;
}

/** Visual stage 0..3 from growth points: seed, sprout, growing, mature. */
export function stageOf(crop, growth) {
  if (growth >= crop.growth) return 3;
  if (growth <= 0) return 0;
  const frac = growth / crop.growth;
  if (frac < 0.34) return 1;
  return 2;
}
