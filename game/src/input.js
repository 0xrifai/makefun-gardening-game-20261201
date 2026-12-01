// Verdant Rows — mouse and keyboard: every click and key, and what it does.
// The session object holds the live world so R can swap in a fresh year.
import { buySeed, cropById, endDay, harvestAt, plantAt, restartWorld, waterAt } from './garden.js';
import { endDayButtonAt, plotAt, shopItemAt, summaryButtonRect, toolButtonAt } from './render.js';

/** Click a plot with the current tool: sow, soak or pick, whichever fits. */
function applyToolAt(session, index, audio) {
  const world = session.world;
  const plot = world.plots[index];
  if (!plot) return;
  if (world.tool === 'water') {
    if (waterAt(world, index)) audio.water();
    return;
  }
  if (world.tool === 'harvest') {
    if (harvestAt(world, index)) {
      audio.harvest();
      audio.coin();
    } else {
      world.notice = 'Nothing ripe there yet — let it grow.';
      audio.denied();
    }
    return;
  }
  if (plot.crop === null) {
    if (plantAt(world, index)) audio.plant();
    else audio.denied();
    return;
  }
  if (plot.progress >= 1) {
    if (harvestAt(world, index)) {
      audio.harvest();
      audio.coin();
    }
    return;
  }
  if (plot.moisture < 60) {
    if (waterAt(world, index)) audio.water();
    return;
  }
  world.notice = `${cropById(plot.crop).name} is growing — keep its soil damp.`;
}

function canvasPoint(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * 1280,
    y: ((event.clientY - rect.top) / rect.height) * 720,
  };
}

/** Wire mouse and keyboard to the game. Returns nothing; mutates the session. */
export function attachInput(canvas, session, audio) {
  canvas.addEventListener('pointermove', (event) => {
    const point = canvasPoint(canvas, event);
    session.mouse.x = point.x;
    session.mouse.y = point.y;
    session.mouse.inside = true;
  });
  canvas.addEventListener('pointerleave', () => {
    session.mouse.inside = false;
  });

  canvas.addEventListener('pointerdown', (event) => {
    const world = session.world;
    audio.ensure();
    audio.startMusic();
    if (world.paused) return;
    const point = canvasPoint(canvas, event);
    session.mouse.x = point.x;
    session.mouse.y = point.y;
    session.mouse.inside = true;
    if (world.screen === 'title') {
      world.screen = 'play';
      world.notice = 'Day 1 — sow your first seeds!';
      audio.chime();
      return;
    }
    if (world.screen === 'summary') {
      const b = summaryButtonRect();
      if (point.x >= b.x && point.x < b.x + b.w && point.y >= b.y && point.y < b.y + b.h) {
        world.screen = 'play';
        audio.chime();
      }
      return;
    }
    if (world.screen !== 'play') return;
    const shopId = shopItemAt(point.x, point.y);
    if (shopId !== null) {
      if (buySeed(world, shopId)) audio.coin();
      else {
        world.notice = `Not enough coins for ${cropById(shopId).name} — harvest first!`;
        audio.denied();
      }
      return;
    }
    const tool = toolButtonAt(point.x, point.y);
    if (tool !== null) {
      world.tool = tool;
      world.notice = tool === 'water' ? 'Watering can in hand — click a bed to soak it.' : tool === 'harvest' ? 'Hands ready — click a glowing crop to pick it.' : `Seeds in hand: ${cropById(world.selected).name}.`;
      audio.plant();
      return;
    }
    if (endDayButtonAt(point.x, point.y)) {
      if (endDay(world)) audio.chime();
      return;
    }
    const plot = plotAt(point.x, point.y);
    if (plot >= 0) applyToolAt(session, plot, audio);
  });

  window.addEventListener('keydown', (event) => {
    const world = session.world;
    const key = event.key.toLowerCase();
    if (key === 'm') {
      world.muted = !world.muted;
      audio.setMuted(world.muted);
      return;
    }
    if (key === 'r') {
      session.world = restartWorld();
      session.world.screen = 'play';
      session.world.notice = 'A brand-new year — fresh soil, fresh chances!';
      audio.ensure();
      return;
    }
    if (key === 'p' && world.screen === 'play') {
      world.paused = !world.paused;
      return;
    }
    if (world.paused) return;
    if (world.screen === 'title' && (key === 'enter' || key === ' ')) {
      audio.ensure();
      audio.startMusic();
      world.screen = 'play';
      audio.chime();
      return;
    }
    if (world.screen === 'summary' && (key === 'n' || key === 'enter' || key === ' ')) {
      world.screen = 'play';
      audio.chime();
      return;
    }
    if (world.screen !== 'play') return;
    audio.ensure();
    if (key >= '1' && key <= '4') {
      const crops = ['pea', 'tomato', 'melon', 'frost'];
      world.selected = crops[Number(key) - 1];
      world.tool = 'seed';
      world.notice = `Seeds in hand: ${cropById(world.selected).name}.`;
      return;
    }
    if (key === 'w') {
      world.tool = 'water';
      world.notice = 'Watering can in hand — click a bed to soak it.';
      return;
    }
    if (key === 'h') {
      world.tool = 'harvest';
      world.notice = 'Hands ready — click a glowing crop to pick it.';
      return;
    }
    if (key === 'n') {
      if (endDay(world)) audio.chime();
    }
  });
}
