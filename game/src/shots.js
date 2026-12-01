// Verdant Rows — screenshot scenes for ?shot=title|play|harvest|season&seed=1.
// Each scene plays the real rules forward with a simple autopilot (harvest what
// is ripe, buy the season's seed, sow every empty bed, water the dry ones, end
// the day), so the frame is what a short game really looks like — and the same
// seed always gives the same frame.
import { CROPS, buySeed, createWorld, cropById, endDay, harvestAt, isMature, plantAt, seasonOfDay, waterAt } from './garden.js';

/** One autopilot day: pick, shop, sow, soak, sleep. `pick` false leaves ripe crops standing. */
function autopilotDay(world, pick = true) {
  if (pick) {
    for (let i = 0; i < world.plots.length; i += 1) {
      if (isMature(world.plots[i])) harvestAt(world, i);
    }
  }
  const bonus = seasonOfDay(world.day).bonus;
  const bonusCrop = cropById(bonus);
  const empty = world.plots.filter((plot) => plot.crop === null).length;
  const owned = CROPS.reduce((n, crop) => n + world.seeds[crop.id], 0);
  // Stock up like a real gardener: enough seed to fill every empty bed, a mixed
  // basket — the season's crop first, then one of each other crop so the beds
  // show different plants on different schedules, then cheap filler.
  const wantOrder = [bonus, 'tomato', 'melon', 'frost', 'pea'];
  for (let n = owned; n < empty; n += 1) {
    const pick = wantOrder.find((id) => world.seeds[id] < (id === bonus ? 4 : 2) && world.coins >= cropById(id).cost)
      ?? (world.coins >= 3 ? 'pea' : null);
    if (!pick) break;
    buySeed(world, pick);
  }
  for (let i = 0; i < world.plots.length; i += 1) {
    const plot = world.plots[i];
    if (plot.crop !== null) continue;
    const pick = world.seeds[bonus] > 0 ? bonus : ['pea', 'tomato', 'frost', 'melon'].find((id) => world.seeds[id] > 0);
    if (!pick) break;
    world.selected = pick;
    world.tool = 'seed';
    plantAt(world, i);
  }
  for (let i = 0; i < world.plots.length; i += 1) {
    if (world.plots[i].moisture < 75) waterAt(world, i);
  }
  endDay(world);
  world.screen = 'play';
}

/** Run the autopilot for `days` days from a fresh world. */
function runDays(world, days, pick = true) {
  for (let d = 0; d < days; d += 1) autopilotDay(world, pick);
  return world;
}

/**
 * Stage the named scene on a fresh seeded world and return it. The cursor is
 * parked over a bed so the watering can in hand shows in every frame.
 */
export function stageShot(name, seed = 1) {
  const world = createWorld(seed);
  world.mouse = { x: 620, y: 300, inside: true };
  if (name === 'play') {
    runDays(world, 6);
    world.screen = 'play';
    world.tool = 'water';
    world.notice = 'Mid-season — water the dry beds before nightfall.';
    return world;
  }
  if (name === 'harvest') {
    runDays(world, 8);
    // Two days without picking, so ripe crops stand in the beds.
    runDays(world, 2, false);
    let picked = 0;
    for (let i = 0; i < world.plots.length && picked < 2; i += 1) {
      if (isMature(world.plots[i])) {
        harvestAt(world, i);
        picked += 1;
      }
    }
    world.screen = 'play';
    world.tool = 'harvest';
    world.notice = 'A full basket and ripe beds — harvest time!';
    world.mouse = { x: 690, y: 300, inside: true };
    return world;
  }
  if (name === 'season') {
    runDays(world, 11);
    endDay(world);
    world.screen = 'summary';
    world.mouse = { x: 1100, y: 200, inside: true };
    return world;
  }
  runDays(world, 3);
  world.screen = 'title';
  return world;
}
