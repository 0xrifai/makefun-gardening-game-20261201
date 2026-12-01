// Verdant Rows — garden rules: crops, soil, seasons, weather and the economy.
// Every rule the game plays by lives here. Rendering, input and sound live in
// their own files; this one only decides what happens when the player acts.
export const SEASONS = [
  { name: 'Spring', color: '#7ec850', dark: '#4d8a2e', bonus: 'pea' },
  { name: 'Summer', color: '#f2b234', dark: '#a87414', bonus: 'tomato' },
  { name: 'Autumn', color: '#d97b2f', dark: '#96501a', bonus: 'melon' },
  { name: 'Winter', color: '#7fb2d9', dark: '#4a7396', bonus: 'frost' },
];

export const CROPS = [
  { id: 'pea', name: 'Peabud', cost: 3, growDays: 2, sell: 7, season: 0, color: '#58a83c', fruit: '#8ee06a', blurb: 'Fast & cheap' },
  { id: 'tomato', name: 'Ember Tomato', cost: 6, growDays: 3, sell: 15, season: 1, color: '#d94f30', fruit: '#ff7a59', blurb: 'Steady earner' },
  { id: 'melon', name: 'Moonmelon', cost: 12, growDays: 5, sell: 32, season: 2, color: '#3f8f5f', fruit: '#c4ec9e', blurb: 'Slow & rich' },
  { id: 'frost', name: 'Frostberry', cost: 10, growDays: 4, sell: 30, season: 3, color: '#5b7fd4', fruit: '#a9c2ff', blurb: 'Winter star' },
];

export const DAYS_PER_SEASON = 7;
export const YEAR_DAYS = 28;
export const PLOT_COUNT = 12;
export const GROW_MOISTURE = 15;
export const START_COINS = 40;

/** A small deterministic RNG so a seed always replays the same weather. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function nextRandom() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function cropById(id) {
  return CROPS.find((crop) => crop.id === id) ?? null;
}

export function seasonIndexOfDay(day) {
  return Math.min(SEASONS.length - 1, Math.floor((day - 1) / DAYS_PER_SEASON));
}

export function seasonOfDay(day) {
  return SEASONS[seasonIndexOfDay(day)];
}

export function dayInSeason(day) {
  return ((day - 1) % DAYS_PER_SEASON) + 1;
}

/** Growth stage 0 sprout, 1 growing, 2 bushy, 3 mature and ready. */
export function stageOf(progress) {
  if (progress >= 1) return 3;
  if (progress >= 0.66) return 2;
  if (progress >= 0.33) return 1;
  return 0;
}

export function isMature(plot) {
  return plot.crop !== null && plot.progress >= 1;
}

/** A fresh garden: damp soil, a few starter seeds and the first day of spring. */
export function createWorld(seed = 1) {
  const rng = mulberry32(seed);
  const world = {
    seed,
    day: 1,
    coins: START_COINS,
    seeds: { pea: 2, tomato: 1, melon: 0, frost: 1 },
    harvest: { pea: 0, tomato: 0, melon: 0, frost: 0 },
    plots: Array.from({ length: PLOT_COUNT }, () => ({ crop: null, progress: 0, moisture: 55 })),
    weather: 'sun',
    tool: 'seed',
    selected: 'pea',
    screen: 'title',
    paused: false,
    muted: false,
    todayEarned: 0,
    todayHarvested: 0,
    totalEarned: 0,
    notice: 'Welcome to Verdant Rows — pick a seed, click a bed, and grow!',
    summary: null,
    finalScore: 0,
    rng,
  };
  world.weather = rollWeather(world);
  return world;
}

/** Tomorrow's weather, drawn from the world's own seeded stream. */
export function rollWeather(world) {
  const roll = world.rng();
  if (roll < 0.55) return 'sun';
  if (roll < 0.8) return 'cloud';
  return 'rain';
}

/** What one crop sells for today: +50% when its season is the current one. */
export function sellPriceFor(world, cropId) {
  const crop = cropById(cropId);
  if (!crop) return 0;
  const bonus = seasonOfDay(world.day).bonus === cropId;
  return Math.round(crop.sell * (bonus ? 1.5 : 1));
}

/** The coin value of everything sitting in the harvest basket, at base prices. */
export function harvestValue(world) {
  return CROPS.reduce((sum, crop) => sum + world.harvest[crop.id] * crop.sell, 0);
}

export function matureCount(world) {
  return world.plots.filter(isMature).length;
}

export function plantedCount(world) {
  return world.plots.filter((plot) => plot.crop !== null).length;
}

/** Buy one seed of a crop when the coins cover it; also selects that seed. */
export function buySeed(world, cropId) {
  const crop = cropById(cropId);
  if (!crop || world.coins < crop.cost) return false;
  world.coins -= crop.cost;
  world.seeds[cropId] += 1;
  world.selected = cropId;
  world.tool = 'seed';
  world.notice = `Bought 1 ${crop.name} seed for ${crop.cost} coins.`;
  return true;
}

/** Sow the selected seed in an empty plot. */
export function plantAt(world, index) {
  const plot = world.plots[index];
  if (!plot || plot.crop !== null) return false;
  if (world.seeds[world.selected] <= 0) {
    world.notice = `No ${cropById(world.selected).name} seeds — buy more in the shop.`;
    return false;
  }
  world.seeds[world.selected] -= 1;
  plot.crop = world.selected;
  plot.progress = 0;
  world.notice = `Planted ${cropById(world.selected).name}. Keep its soil damp!`;
  return true;
}

/** Soak one plot to full moisture. */
export function waterAt(world, index) {
  const plot = world.plots[index];
  if (!plot) return false;
  plot.moisture = 100;
  world.notice = 'Watered! Damp soil carries growth into tomorrow.';
  return true;
}

/** Pick a mature crop: coins now, one more in the harvest basket. */
export function harvestAt(world, index) {
  const plot = world.plots[index];
  if (!plot || !isMature(plot)) return false;
  const price = sellPriceFor(world, plot.crop);
  const name = cropById(plot.crop).name;
  const bonus = seasonOfDay(world.day).bonus === plot.crop;
  world.coins += price;
  world.harvest[plot.crop] += 1;
  world.todayEarned += price;
  world.todayHarvested += 1;
  world.totalEarned += price;
  plot.crop = null;
  plot.progress = 0;
  plot.moisture = 40;
  world.notice = `Harvested ${name} for ${price} coins${bonus ? ' — season bonus!' : '.'}`;
  return true;
}

/**
 * End the day: crops on damp soil grow, soil dries (rain soaks it instead),
 * the calendar turns, and a summary appears. After day 28 the year is over.
 */
export function endDay(world) {
  if (world.screen !== 'play' && world.screen !== 'summary') return false;
  const raining = world.weather === 'rain';
  let grown = 0;
  for (const plot of world.plots) {
    if (plot.crop === null) continue;
    if (raining) plot.moisture = 100;
    if (plot.moisture >= GROW_MOISTURE) {
      const before = plot.progress;
      plot.progress = Math.min(1, plot.progress + 1 / cropById(plot.crop).growDays);
      if (plot.progress > before) grown += 1;
    }
    plot.moisture = raining ? 100 : Math.max(0, plot.moisture - (world.weather === 'cloud' ? 15 : 25));
  }
  const earned = world.todayEarned;
  const picked = world.todayHarvested;
  world.summary = {
    day: world.day,
    season: seasonOfDay(world.day).name,
    weather: world.weather,
    grown,
    earned,
    picked,
    mature: matureCount(world),
  };
  world.todayEarned = 0;
  world.todayHarvested = 0;
  world.day += 1;
  if (world.day > YEAR_DAYS) {
    world.finalScore = world.coins + harvestValue(world);
    world.screen = 'over';
    world.notice = `Year complete! Final score ${world.finalScore}. Press R to play again.`;
    return true;
  }
  world.weather = rollWeather(world);
  world.screen = 'summary';
  world.notice = `Day ${world.day} — ${seasonOfDay(world.day).name}, ${world.weather === 'rain' ? 'rainy' : world.weather === 'cloud' ? 'cloudy' : 'sunny'}.`;
  return true;
}

/** A brand-new year with a fresh random seed. */
export function restartWorld() {
  return createWorld((Math.random() * 1000000000) | 0);
}
