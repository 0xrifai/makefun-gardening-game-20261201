// Verdant Rows — every pixel on screen: beds, crops at each growth stage, the
// watering-can cursor, the shop, the harvest basket and the season calendar.
// Layout is fixed for a 1280x720 canvas so screenshots always frame the same way.
import { CROPS, SEASONS, cropById, dayInSeason, harvestValue, isMature, matureCount, plantedCount, seasonIndexOfDay, seasonOfDay, sellPriceFor, stageOf } from './garden.js';

export const VIEW_W = 1280;
export const VIEW_H = 720;

const LEFT_X = 8;
const LEFT_W = 216;
const GARDEN_X = 232;
const GARDEN_W = 712;
const RIGHT_X = 952;
const RIGHT_W = 320;
const TOP_H = 64;
const BOTTOM_Y = 656;

const BED_H = 176;
const BED_GAP = 12;
const PLOT_W = 162;
const PLOT_H = 152;
const PLOT_GAP = 12;

/** Plot rectangles, bed-major: bed 0 holds plots 0-3, bed 1 holds 4-7, bed 2 holds 8-11. */
export function plotRects() {
  const rects = [];
  for (let bed = 0; bed < 3; bed += 1) {
    const bedY = 84 + bed * (BED_H + BED_GAP);
    for (let col = 0; col < 4; col += 1) {
      rects.push({
        x: GARDEN_X + 8 + col * (PLOT_W + PLOT_GAP),
        y: bedY + 12,
        w: PLOT_W,
        h: PLOT_H,
      });
    }
  }
  return rects;
}

export function plotAt(x, y) {
  const rects = plotRects();
  for (let i = 0; i < rects.length; i += 1) {
    const r = rects[i];
    if (x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) return i;
  }
  return -1;
}

export function shopRowRects() {
  return CROPS.map((_, i) => ({ x: LEFT_X + 8, y: 108 + i * 70, w: LEFT_W - 16, h: 62 }));
}

export function shopItemAt(x, y) {
  const rows = shopRowRects();
  for (let i = 0; i < rows.length; i += 1) {
    const r = rows[i];
    if (x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) return CROPS[i].id;
  }
  return null;
}

export function toolButtonRects() {
  const tools = ['seed', 'water', 'harvest'];
  return tools.map((tool, i) => ({ tool, x: LEFT_X + 8 + i * 68, y: 588, w: 62, h: 48 }));
}

export function toolButtonAt(x, y) {
  for (const r of toolButtonRects()) {
    if (x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) return r.tool;
  }
  return null;
}

export function endDayButtonRect() {
  return { x: RIGHT_X + 8, y: 588, w: RIGHT_W - 16, h: 48 };
}

export function endDayButtonAt(x, y) {
  const r = endDayButtonRect();
  return x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
}

export function summaryButtonRect() {
  return { x: 490, y: 470, w: 300, h: 52 };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, title) {
  ctx.fillStyle = 'rgba(255, 251, 235, 0.94)';
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = '#b8a67a';
  ctx.lineWidth = 2;
  ctx.stroke();
  if (title) {
    ctx.fillStyle = '#5d4a26';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(title, x + 12, y + 22);
  }
}

function drawLeaf(ctx, x, y, angle, length, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(length / 2, 0, length / 2, length / 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** One crop plant at its growth stage, drawn from the plot's soil line up. */
function drawCrop(ctx, crop, stage, cx, soilY, time) {
  const sway = Math.sin(time / 700 + cx) * 2;
  ctx.strokeStyle = '#3d7a2e';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  if (stage === 0) {
    ctx.beginPath();
    ctx.moveTo(cx, soilY);
    ctx.lineTo(cx + sway, soilY - 14);
    ctx.stroke();
    drawLeaf(ctx, cx + sway, soilY - 14, -0.6, 16, '#69b34c');
    drawLeaf(ctx, cx + sway, soilY - 14, 0.6, 16, '#79c25e');
    return;
  }
  const height = stage === 1 ? 34 : stage === 2 ? 52 : 62;
  ctx.beginPath();
  ctx.moveTo(cx, soilY);
  ctx.quadraticCurveTo(cx + sway, soilY - height / 2, cx + sway * 1.5, soilY - height);
  ctx.stroke();
  drawLeaf(ctx, cx + sway * 0.7, soilY - height * 0.35, -0.7, 24, '#58a83c');
  drawLeaf(ctx, cx + sway * 0.7, soilY - height * 0.55, 0.7, 24, '#69b34c');
  drawLeaf(ctx, cx + sway, soilY - height * 0.8, -0.3, 22, '#79c25e');
  if (stage === 2) {
    ctx.fillStyle = crop.color;
    ctx.beginPath();
    ctx.arc(cx + sway - 12, soilY - height * 0.7, 5, 0, Math.PI * 2);
    ctx.arc(cx + sway + 12, soilY - height * 0.6, 5, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  // Mature: the crop's own fruit, unmistakable at a glance.
  ctx.fillStyle = crop.fruit;
  ctx.strokeStyle = crop.color;
  ctx.lineWidth = 1.5;
  if (crop.id === 'pea') {
    for (const [dx, dy] of [[-16, -34], [4, -44], [16, -28]]) {
      ctx.save();
      ctx.translate(cx + dx + sway, soilY + dy);
      ctx.rotate(dx * 0.03);
      ctx.beginPath();
      ctx.ellipse(0, 0, 5, 13, 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  } else if (crop.id === 'melon') {
    ctx.beginPath();
    ctx.arc(cx + sway, soilY - 16, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#2f6b45';
    ctx.beginPath();
    ctx.arc(cx + sway, soilY - 16, 11, 0, Math.PI * 2);
    ctx.stroke();
  } else if (crop.id === 'frost') {
    for (const [dx, dy] of [[-14, -30], [0, -42], [14, -30], [-6, -22], [8, -20]]) {
      ctx.beginPath();
      ctx.arc(cx + dx + sway, soilY + dy, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else {
    for (const [dx, dy] of [[-15, -32], [2, -46], [15, -30]]) {
      ctx.beginPath();
      ctx.arc(cx + dx + sway, soilY + dy, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }
  // Ready sparkle.
  const tw = 0.6 + 0.4 * Math.sin(time / 240 + cx);
  ctx.fillStyle = `rgba(255, 236, 140, ${tw})`;
  ctx.beginPath();
  ctx.moveTo(cx + 26, soilY - 58);
  ctx.lineTo(cx + 30, soilY - 50);
  ctx.lineTo(cx + 38, soilY - 58);
  ctx.lineTo(cx + 30, soilY - 66);
  ctx.closePath();
  ctx.fill();
}

function drawWateringCan(ctx, x, y, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#4a90c2';
  ctx.strokeStyle = '#2f6b8f';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-14, -6);
  ctx.lineTo(10, -6);
  ctx.lineTo(14, 10);
  ctx.lineTo(-10, 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(10, -2);
  ctx.lineTo(26, -14);
  ctx.lineTo(30, -10);
  ctx.lineTo(14, 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(-14, -2, 7, Math.PI * 0.5, Math.PI * 1.5);
  ctx.stroke();
  ctx.fillStyle = '#7fc4e8';
  for (const [dx, dy] of [[30, -6], [34, -2], [28, 0]]) {
    ctx.beginPath();
    ctx.arc(dx, dy, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawWeatherIcon(ctx, weather, x, y) {
  ctx.save();
  ctx.translate(x, y);
  if (weather === 'sun') {
    ctx.fillStyle = '#ffcf3d';
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffcf3d';
    ctx.lineWidth = 3;
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 15, Math.sin(a) * 15);
      ctx.lineTo(Math.cos(a) * 20, Math.sin(a) * 20);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = '#e8e8e8';
    ctx.beginPath();
    ctx.arc(-8, 2, 9, 0, Math.PI * 2);
    ctx.arc(2, -3, 11, 0, Math.PI * 2);
    ctx.arc(11, 3, 8, 0, Math.PI * 2);
    ctx.fill();
    if (weather === 'rain') {
      ctx.strokeStyle = '#4a90c2';
      ctx.lineWidth = 2.5;
      for (const dx of [-8, 0, 8]) {
        ctx.beginPath();
        ctx.moveTo(dx, 12);
        ctx.lineTo(dx - 2, 20);
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

function drawTopBar(ctx, world) {
  ctx.fillStyle = '#3e5c2a';
  ctx.fillRect(0, 0, VIEW_W, TOP_H);
  ctx.fillStyle = '#f4ead0';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('VERDANT ROWS', 16, 40);
  // Coins, top centre.
  ctx.fillStyle = '#ffcf3d';
  ctx.beginPath();
  ctx.arc(600, 32, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#b8860b';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#7a5c00';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('¢', 600, 37);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`${world.coins} coins`, 622, 41);
  // Day, season and weather, top right.
  const season = seasonOfDay(world.day);
  ctx.textAlign = 'right';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText(`Day ${world.day} / ${28} · ${season.name}`, 1180, 30);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = '#d9e8c8';
  ctx.fillText(world.weather === 'rain' ? 'Rain — soil soaked!' : world.weather === 'cloud' ? 'Cloudy — slow drying' : 'Sunny — soil dries fast', 1180, 52);
  drawWeatherIcon(ctx, world.weather, 1225, 32);
}

function drawShop(ctx, world) {
  panel(ctx, LEFT_X, 72, LEFT_W, 344, 'SEED SHOP — click to buy');
  const rows = shopRowRects();
  CROPS.forEach((crop, i) => {
    const r = rows[i];
    const selected = world.selected === crop.id && world.tool === 'seed';
    ctx.fillStyle = selected ? '#fff3c4' : '#ffffff';
    roundRect(ctx, r.x, r.y, r.w, r.h, 8);
    ctx.fill();
    ctx.strokeStyle = selected ? '#d9a400' : '#cbbd97';
    ctx.lineWidth = selected ? 3 : 1.5;
    ctx.stroke();
    ctx.fillStyle = crop.color;
    ctx.beginPath();
    ctx.arc(r.x + 18, r.y + 20, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2e2110';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(crop.name, r.x + 34, r.y + 18);
    ctx.fillStyle = '#6b5a35';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText(`${crop.growDays}d · sells ${crop.sell}¢ · ${crop.blurb}`, r.x + 34, r.y + 36);
    const bonus = SEASONS[crop.season].name;
    ctx.fillStyle = crop.season === seasonIndexOfDay(world.day) ? '#b8860b' : '#8a7a55';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText(`${crop.season === seasonIndexOfDay(world.day) ? '★ ' : ''}${bonus} +50%`, r.x + 34, r.y + 52);
    ctx.fillStyle = '#2e2110';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`${crop.cost}¢`, r.x + r.w - 10, r.y + 20);
    ctx.fillStyle = '#5d4a26';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(`owned ${world.seeds[crop.id]}`, r.x + r.w - 10, r.y + 52);
    ctx.textAlign = 'left';
  });
  // Seed pouch, in its own panel under the shop.
  panel(ctx, LEFT_X, 428, LEFT_W, 220, 'SEED POUCH');
  ctx.fillStyle = '#6b5a35';
  ctx.font = '13px system-ui, sans-serif';
  const pouch = CROPS.map((c) => `${c.name} ×${world.seeds[c.id]}`).join('   ');
  ctx.fillText(pouch, LEFT_X + 20, 478, LEFT_W - 40);
  ctx.fillText(`Keys 1-4 pick a seed · W water · H harvest`, LEFT_X + 12, 508, LEFT_W - 24);
  ctx.fillText(`N end day · P pause · M mute · R restart`, LEFT_X + 12, 530, LEFT_W - 24);
  // Tool buttons.
  for (const r of toolButtonRects()) {
    const active = world.tool === r.tool;
    ctx.fillStyle = active ? '#7ec850' : '#ffffff';
    roundRect(ctx, r.x, r.y, r.w, r.h, 8);
    ctx.fill();
    ctx.strokeStyle = active ? '#4d8a2e' : '#cbbd97';
    ctx.lineWidth = active ? 3 : 1.5;
    ctx.stroke();
    ctx.fillStyle = active ? '#ffffff' : '#5d4a26';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(r.tool === 'seed' ? 'SEED' : r.tool === 'water' ? 'WATER' : 'PICK', r.x + r.w / 2, r.y + 29);
    ctx.textAlign = 'left';
  }
}

function drawGarden(ctx, world, mouse, time) {
  const season = seasonOfDay(world.day);
  panel(ctx, GARDEN_X, 72, GARDEN_W, 576, `THE BEDS — ${season.name} · Day ${world.day} of ${28}`);
  const rects = plotRects();
  world.plots.forEach((plot, i) => {
    const r = rects[i];
    const hover = mouse.x >= r.x && mouse.x < r.x + r.w && mouse.y >= r.y && mouse.y < r.y + r.h;
    // Raised-bed frame.
    ctx.fillStyle = '#8a6a42';
    roundRect(ctx, r.x - 4, r.y - 4, r.w + 8, r.h + 8, 10);
    ctx.fill();
    // Soil: darker when damp.
    const damp = plot.moisture / 100;
    const soilR = Math.round(122 - damp * 52);
    const soilG = Math.round(90 - damp * 34);
    const soilB = Math.round(52 - damp * 16);
    ctx.fillStyle = `rgb(${soilR}, ${soilG}, ${soilB})`;
    roundRect(ctx, r.x, r.y, r.w, r.h, 8);
    ctx.fill();
    if (hover) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      roundRect(ctx, r.x, r.y, r.w, r.h, 8);
      ctx.stroke();
    }
    // Soil furrows.
    ctx.strokeStyle = 'rgba(0,0,0,0.12)';
    ctx.lineWidth = 2;
    for (const fy of [r.y + 52, r.y + 98]) {
      ctx.beginPath();
      ctx.moveTo(r.x + 8, fy);
      ctx.lineTo(r.x + r.w - 8, fy);
      ctx.stroke();
    }
    const cx = r.x + r.w / 2;
    const soilY = r.y + r.h - 42;
    if (plot.crop) {
      const crop = cropById(plot.crop);
      drawCrop(ctx, crop, stageOf(plot.progress), cx, soilY, time);
      if (isMature(plot)) {
        ctx.fillStyle = '#2e7d1e';
        ctx.font = 'bold 13px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('READY — click to pick!', cx, r.y + 24);
        ctx.textAlign = 'left';
      } else {
        ctx.fillStyle = '#f4ead0';
        ctx.font = '12px system-ui, sans-serif';
        ctx.textAlign = 'center';
        const pct = Math.round(plot.progress * 100);
        ctx.fillText(`${crop.name} · ${pct}%`, cx, r.y + 24);
        ctx.textAlign = 'left';
      }
    } else {
      ctx.fillStyle = 'rgba(244, 234, 208, 0.75)';
      ctx.font = '13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('empty — click to sow', cx, r.y + 78);
      ctx.textAlign = 'left';
    }
    // Moisture bar.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    roundRect(ctx, r.x + 12, r.y + r.h - 22, r.w - 24, 10, 5);
    ctx.fill();
    ctx.fillStyle = plot.moisture < 20 ? '#e07840' : '#4aa3d8';
    if (plot.moisture > 0) {
      roundRect(ctx, r.x + 12, r.y + r.h - 22, (r.w - 24) * (plot.moisture / 100), 10, 5);
      ctx.fill();
    }
    ctx.fillStyle = '#f4ead0';
    ctx.font = '10px system-ui, sans-serif';
    ctx.fillText(plot.moisture < 20 ? 'DRY — water me!' : `soil ${Math.round(plot.moisture)}%`, r.x + 12, r.y + r.h - 26);
  });
  // The watering can in hand, following the cursor over the beds.
  if (mouse.inside) drawWateringCan(ctx, mouse.x + 18, mouse.y - 6, 1);
}

function drawCalendar(ctx, world) {
  panel(ctx, RIGHT_X, 72, RIGHT_W, 250, 'SEASON CALENDAR — 4 seasons × 7 days');
  const cellW = 30;
  const cellH = 30;
  const labelX = RIGHT_X + 14;
  const gridX = RIGHT_X + 86;
  SEASONS.forEach((season, s) => {
    const y = 108 + s * 44;
    ctx.fillStyle = season.dark;
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(season.name, labelX, y + 20);
    ctx.fillStyle = '#8a7a55';
    ctx.font = '10px system-ui, sans-serif';
    ctx.fillText(`★ ${cropById(season.bonus).name}`, labelX, y + 33);
    for (let d = 0; d < 7; d += 1) {
      const day = s * 7 + d + 1;
      const cx = gridX + d * (cellW + 3);
      const isCurrent = day === world.day;
      const isPast = day < world.day;
      ctx.fillStyle = isCurrent ? '#ffd94d' : isPast ? '#d8cba6' : '#ffffff';
      roundRect(ctx, cx, y, cellW, cellH, 6);
      ctx.fill();
      ctx.strokeStyle = isCurrent ? '#b8860b' : '#cbbd97';
      ctx.lineWidth = isCurrent ? 3 : 1;
      ctx.stroke();
      ctx.fillStyle = isCurrent ? '#5d3d00' : '#5d4a26';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(day), cx + cellW / 2, y + 20);
      ctx.textAlign = 'left';
    }
  });
  ctx.fillStyle = '#6b5a35';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText(`Today is Day ${world.day} — ${seasonOfDay(world.day).name}, day ${dayInSeason(world.day)} of 7.`, RIGHT_X + 14, 300);
  ctx.fillText(`Each season pays +50% for its ★ crop.`, RIGHT_X + 14, 316);
}

function drawHarvest(ctx, world) {
  panel(ctx, RIGHT_X, 334, RIGHT_W, 180, 'HARVEST BASKET');
  let y = 372;
  CROPS.forEach((crop) => {
    ctx.fillStyle = crop.color;
    ctx.beginPath();
    ctx.arc(RIGHT_X + 28, y - 4, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2e2110';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText(`${crop.name}`, RIGHT_X + 44, y);
    ctx.textAlign = 'right';
    ctx.fillText(`×${world.harvest[crop.id]}  ·  ${world.harvest[crop.id] * crop.sell}¢`, RIGHT_X + RIGHT_W - 16, y);
    ctx.textAlign = 'left';
    y += 28;
  });
  ctx.strokeStyle = '#cbbd97';
  ctx.beginPath();
  ctx.moveTo(RIGHT_X + 14, y);
  ctx.lineTo(RIGHT_X + RIGHT_W - 14, y);
  ctx.stroke();
  y += 24;
  ctx.fillStyle = '#2e2110';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(`Basket value: ${harvestValue(world)}¢`, RIGHT_X + 14, y);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = '#6b5a35';
  ctx.fillText(`Planted ${plantedCount(world)}/12 · ready ${matureCount(world)} · earned ${world.totalEarned}¢`, RIGHT_X + 14, y + 22);
  // End Day button.
  const b = endDayButtonRect();
  ctx.fillStyle = world.screen === 'play' ? '#5da83c' : '#9a9a9a';
  roundRect(ctx, b.x, b.y, b.w, b.h, 10);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(world.screen === 'play' ? 'END DAY  (N)' : 'END DAY', b.x + b.w / 2, b.y + 31);
  ctx.textAlign = 'left';
}

function drawBottomBar(ctx, world) {
  ctx.fillStyle = '#3e5c2a';
  ctx.fillRect(0, BOTTOM_Y, VIEW_W, VIEW_H - BOTTOM_Y);
  // Tool in hand.
  drawWateringCan(ctx, 34, BOTTOM_Y + 34, 1.1);
  ctx.fillStyle = '#f4ead0';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  const toolText = world.tool === 'water'
    ? 'Watering can in hand — click a bed to soak it'
    : world.tool === 'harvest'
      ? 'Hands ready — click a glowing crop to pick it'
      : `Seeds in hand: ${cropById(world.selected).name} — click an empty bed to sow`;
  ctx.fillText(toolText, 84, BOTTOM_Y + 28);
  ctx.fillStyle = '#d9e8c8';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText(world.notice, 84, BOTTOM_Y + 50);
  ctx.textAlign = 'right';
  ctx.fillText(world.paused ? 'PAUSED — P to resume' : world.muted ? 'Muted (M)' : 'M mute · P pause · R restart', VIEW_W - 16, BOTTOM_Y + 40);
  ctx.textAlign = 'left';
}

function overlay(ctx, alpha) {
  ctx.fillStyle = `rgba(20, 30, 12, ${alpha})`;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

function overlayPanel(ctx, x, y, w, h) {
  ctx.fillStyle = '#fffbe9';
  roundRect(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = '#b8a67a';
  ctx.lineWidth = 3;
  ctx.stroke();
}

function drawTitle(ctx, world) {
  overlay(ctx, 0.45);
  overlayPanel(ctx, 340, 130, 600, 420);
  ctx.fillStyle = '#3e5c2a';
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('VERDANT ROWS', 640, 210);
  ctx.fillStyle = '#6b5a35';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('Sow, water and harvest through the seasons', 640, 248);
  ctx.fillStyle = '#2e2110';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('12 beds · 4 crops · soil that remembers yesterday', 640, 292);
  ctx.fillText('Plant what the season rewards — or what pays fastest.', 640, 318);
  ctx.fillText('Rain soaks every bed. Dry soil grows nothing.', 640, 344);
  ctx.fillStyle = '#5da83c';
  roundRect(ctx, 460, 372, 360, 54, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText('CLICK OR PRESS ENTER TO PLAY', 640, 406);
  ctx.fillStyle = '#6b5a35';
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText('Mouse: click beds, shop and buttons · Keys: 1-4 seed · W water · H pick', 640, 458);
  ctx.fillText('N end day · P pause · M mute · R restart', 640, 482);
  if (world.totalEarned > 0) {
    ctx.fillStyle = '#b8860b';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(`Best year so far: ${world.finalScore}¢`, 640, 516);
  }
  ctx.textAlign = 'left';
}

function drawSummary(ctx, world) {
  overlay(ctx, 0.4);
  const s = world.summary;
  overlayPanel(ctx, 390, 150, 500, 360);
  ctx.fillStyle = '#3e5c2a';
  ctx.font = 'bold 32px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`Day ${s.day} complete`, 640, 205);
  ctx.fillStyle = '#2e2110';
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText(`${s.season} · ${s.weather === 'rain' ? 'rainy — every bed soaked' : s.weather === 'cloud' ? 'cloudy' : 'sunny'}`, 640, 240);
  ctx.fillText(`${s.grown} crop${s.grown === 1 ? '' : 's'} grew · ${s.picked} picked · ${s.earned}¢ earned today`, 640, 278);
  ctx.fillText(`${s.mature} crop${s.mature === 1 ? '' : 's'} ready to pick · ${world.coins}¢ in the purse`, 640, 308);
  ctx.fillStyle = '#6b5a35';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('Soil moisture carries into tomorrow — water the dry beds!', 640, 348);
  const b = summaryButtonRect();
  ctx.fillStyle = '#5da83c';
  roundRect(ctx, b.x, b.y, b.w, b.h, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText(`BEGIN DAY ${world.day}  (N)`, 640, b.y + 34);
  ctx.textAlign = 'left';
}

function drawGameOver(ctx, world) {
  overlay(ctx, 0.55);
  overlayPanel(ctx, 390, 170, 500, 320);
  ctx.fillStyle = '#3e5c2a';
  ctx.font = 'bold 36px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('THE YEAR IS DONE', 640, 230);
  ctx.fillStyle = '#2e2110';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText(`Final score: ${world.finalScore}¢`, 640, 280);
  ctx.fillText(`Coins ${world.coins}¢ + basket ${harvestValue(world)}¢`, 640, 312);
  ctx.fillText(`Total earned over the year: ${world.totalEarned}¢`, 640, 344);
  ctx.fillStyle = '#6b5a35';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('Press R to plant a brand-new year.', 640, 392);
  ctx.textAlign = 'left';
}

/** Draw the whole game for this frame. `mouse` is {x, y, inside}. */
export function drawWorld(ctx, world, mouse, time) {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  sky.addColorStop(0, '#bfe3a8');
  sky.addColorStop(1, '#8fbf6f');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawTopBar(ctx, world);
  drawShop(ctx, world);
  drawGarden(ctx, world, mouse, time);
  drawCalendar(ctx, world);
  drawHarvest(ctx, world);
  drawBottomBar(ctx, world);
  if (world.screen === 'title') drawTitle(ctx, world);
  else if (world.screen === 'summary') drawSummary(ctx, world);
  else if (world.screen === 'over') drawGameOver(ctx, world);
  if (world.paused && world.screen === 'play') {
    overlay(ctx, 0.35);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', 640, 360);
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText('Press P to keep gardening', 640, 396);
    ctx.textAlign = 'left';
  }
}
