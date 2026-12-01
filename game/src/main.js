// Verdant Rows — boot and frame loop: build the world, stage a screenshot
// scene when ?shot= asks for one, and otherwise run the game live.
import gardenAudio from './audio.js';
import { createWorld } from './garden.js';
import { attachInput } from './input.js';
import { VIEW_H, VIEW_W, drawWorld } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') ?? '1') || 1;

/** The live session: the world, the cursor, and the audio voice. */
const session = {
  world: shotName ? stageShot(shotName, seed) : createWorld(seed),
  mouse: { x: 640, y: 360, inside: false },
  audio: gardenAudio,
};
if (shotName && session.world.mouse) session.mouse = session.world.mouse;

attachInput(canvas, session, gardenAudio);
window.__verdant = session;

let lastStatus = '';
function announceStatus() {
  const world = session.world;
  const text = `Verdant Rows. Day ${world.day} of 28, ${world.coins} coins, ` +
    `${world.plots.filter((p) => p.crop !== null).length} crops planted, ` +
    `${world.plots.filter((p) => p.progress >= 1).length} ready to harvest.`;
  if (text !== lastStatus) {
    lastStatus = text;
    status.textContent = text;
  }
}

if (shotName) {
  // A screenshot scene: one fixed frame, no animation, so the same seed
  // always renders the same pixels.
  drawWorld(ctx, session.world, session.mouse, 1200);
  announceStatus();
  window.__verdantReady = true;
} else {
  const frame = (time) => {
    drawWorld(ctx, session.world, session.mouse, time);
    announceStatus();
    window.__verdantReady = true;
    window.requestAnimationFrame(frame);
  };
  window.requestAnimationFrame(frame);
}

export { VIEW_H, VIEW_W };
