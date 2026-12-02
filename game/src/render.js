// Verdant Garden — everything the eye sees, drawn on one canvas.
// The garden is the hero: beds fill the middle, the seed pouch sits left,
// the harvest basket and the season's quest sit right, the calendar and
// the weather sit on top. No images, no fonts to fetch — every plant is
// drawn from the same shapes at every stage, so a sprout is recognisable
// as the same plant as its ripe fruit.
import {
  VIEW_W, VIEW_H, COLS, ROWS, CROPS, CROP_BY_ID, SEASONS,
  TOOL_WATER, TOOL_SHOVEL, PHASE_TITLE, PHASE_PLAY, PHASE_OVER,
  seasonOfDay, dayInSeason, growthRate,
} from './config.js';
import { isMature, plotStage, season, weatherToday, weatherTomorrow, quest, summary } from './world.js';

const TOP_H = 64;
const LEFT = { x: 16, y: 76, w: 184, h: 708 };
const RIGHT = { x: 1080, y: 76, w: 184, h: 708 };
const GARDEN = { x: 216, y: 92, w: 848 };
const PLOT = 128;
const GAP = 14;
const PLOT_X0 = GARDEN.x + 5;
const PLOT_Y0 = 92;

/** Every clickable rectangle, in one place, so input and drawing agree. */
export function layout() {
  const plots = [];
  for (let r = 0; r < ROWS; r += 1) {
    for (let c = 0; c < COLS; c += 1) {
      plots.push({
        x: PLOT_X0 + c * (PLOT + GAP), y: PLOT_Y0 + r * (PLOT + GAP), w: PLOT, h: PLOT,
        index: r * COLS + c,
      });
    }
  }
  const packets = CROPS.map((crop, i) => {
    const y = 128 + i * 72;
    return {
      crop: crop.id, x: LEFT.x + 8, y, w: LEFT.w - 16, h: 64,
      buy: { x: LEFT.x + LEFT.w - 58, y: y + 8, w: 48, h: 48 },
    };
  });
  return {
    plots,
    packets,
    waterTool: { x: LEFT.x + 8, y: 128 + CROPS.length * 72 + 16, w: LEFT.w - 16, h: 46 },
    shovelTool: { x: LEFT.x + 8, y: 128 + CROPS.length * 72 + 70, w: LEFT.w - 16, h: 46 },
    endDay: { x: VIEW_W - 136, y: 12, w: 120, h: 40 },
    mute: { x: VIEW_W - 152, y: 12, w: 0, h: 0 },
    titleStart: { x: VIEW_W / 2 - 170, y: 560, w: 340, h: 56 },
    restart: { x: VIEW_W / 2 - 170, y: 590, w: 340, h: 56 },
  };
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, s, x, y, font, color, align = 'left', baseline = 'alphabetic') {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  ctx.fillText(s, x, y);
}

function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function leaf(ctx, x, y, len, angle, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(len / 2, 0, len / 2, len / 3.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function soilColor(moisture) {
  // Damp soil is dark, dry soil is pale: moisture you can see at a glance.
  const t = moisture / 100;
  const r = Math.round(168 - 62 * t);
  const g = Math.round(118 - 42 * t);
  const b = Math.round(72 - 26 * t);
  return `rgb(${r},${g},${b})`;
}

function drawCrop(ctx, crop, stage, cx, baseY, size, timeMs) {
  const s = size;
  const sway = Math.sin(timeMs / 900 + cx) * 0.02;
  ctx.save();
  ctx.translate(cx, baseY);
  ctx.rotate(sway);
  if (stage === 0) {
    ctx.fillStyle = '#6b4a2f';
    ellipse(ctx, 0, -4, s * 0.16, s * 0.07);
    ctx.fillStyle = '#3d2b1a';
    ellipse(ctx, -s * 0.06, -8, s * 0.03, s * 0.03);
    ellipse(ctx, s * 0.05, -7, s * 0.03, s * 0.03);
    ellipse(ctx, 0, -10, s * 0.03, s * 0.03);
  } else if (stage === 1) {
    ctx.strokeStyle = crop.leafColor;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -s * 0.16); ctx.stroke();
    leaf(ctx, 0, -s * 0.12, s * 0.22, -0.7, crop.leafColor);
    leaf(ctx, 0, -s * 0.12, s * 0.22, 0.7, crop.leafColor);
  } else if (stage === 2) {
    ctx.strokeStyle = crop.leafColor;
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -s * 0.3); ctx.stroke();
    leaf(ctx, 0, -s * 0.18, s * 0.3, -0.6, crop.leafColor);
    leaf(ctx, 0, -s * 0.22, s * 0.3, 0.6, crop.leafColor);
    leaf(ctx, 0, -s * 0.28, s * 0.24, -1.2, crop.leafColor);
    leaf(ctx, 0, -s * 0.28, s * 0.24, 1.2, crop.leafColor);
  } else {
    drawRipe(ctx, crop, s);
  }
  ctx.restore();
}

function drawRipe(ctx, crop, s) {
  ctx.strokeStyle = crop.leafColor;
  ctx.lineWidth = 4;
  if (crop.id === 'sunflower') {
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -s * 0.52); ctx.stroke();
    leaf(ctx, 0, -s * 0.25, s * 0.3, -0.7, crop.leafColor);
    leaf(ctx, 0, -s * 0.25, s * 0.3, 0.7, crop.leafColor);
    const cy = -s * 0.6;
    ctx.fillStyle = '#f2b705';
    for (let i = 0; i < 10; i += 1) {
      const a = (i / 10) * Math.PI * 2;
      ctx.beginPath();
      ctx.ellipse(Math.cos(a) * s * 0.2, cy + Math.sin(a) * s * 0.2, s * 0.11, s * 0.05, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#6b4a1e';
    ellipse(ctx, 0, cy, s * 0.15, s * 0.15);
    return;
  }
  if (crop.id === 'pumpkin') {
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -s * 0.2); ctx.stroke();
    leaf(ctx, 0, -s * 0.12, s * 0.3, -0.8, crop.leafColor);
    ctx.fillStyle = crop.color;
    ellipse(ctx, 0, -s * 0.16, s * 0.3, s * 0.22);
    ctx.strokeStyle = '#c96a1e';
    ctx.lineWidth = 2;
    for (const dx of [-0.14, 0, 0.14]) {
      ctx.beginPath();
      ctx.ellipse(dx * s, -s * 0.16, s * 0.06, s * 0.2, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    return;
  }
  if (crop.id === 'tomato') {
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -s * 0.34); ctx.stroke();
    ctx.fillStyle = crop.leafColor;
    ellipse(ctx, -s * 0.14, -s * 0.2, s * 0.2, s * 0.13);
    ellipse(ctx, s * 0.14, -s * 0.26, s * 0.2, s * 0.13);
    ellipse(ctx, 0, -s * 0.34, s * 0.2, s * 0.12);
    ctx.fillStyle = crop.color;
    ellipse(ctx, -s * 0.16, -s * 0.3, s * 0.09, s * 0.09);
    ellipse(ctx, s * 0.14, -s * 0.24, s * 0.09, s * 0.09);
    ellipse(ctx, 0, -s * 0.42, s * 0.09, s * 0.09);
    return;
  }
  if (crop.id === 'lettuce') {
    ctx.fillStyle = crop.leafColor;
    ellipse(ctx, 0, -s * 0.12, s * 0.26, s * 0.16);
    ctx.fillStyle = crop.color;
    ellipse(ctx, -s * 0.1, -s * 0.2, s * 0.2, s * 0.13);
    ellipse(ctx, s * 0.1, -s * 0.2, s * 0.2, s * 0.13);
    ellipse(ctx, 0, -s * 0.28, s * 0.18, s * 0.12);
    return;
  }
  if (crop.id === 'carrot') {
    ctx.fillStyle = crop.color;
    ctx.beginPath();
    ctx.moveTo(-s * 0.1, -s * 0.12);
    ctx.lineTo(s * 0.1, -s * 0.12);
    ctx.lineTo(0, s * 0.12);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = crop.leafColor;
    ctx.lineWidth = 3;
    for (const a of [-0.6, 0, 0.6]) {
      ctx.beginPath(); ctx.moveTo(0, -s * 0.12); ctx.lineTo(Math.sin(a) * s * 0.14, -s * 0.12 - Math.cos(a) * s * 0.18); ctx.stroke();
    }
    return;
  }
  // radish: red root half-buried, leaves on top.
  ctx.fillStyle = crop.color;
  ellipse(ctx, 0, -s * 0.06, s * 0.17, s * 0.16);
  ctx.fillStyle = '#f4f1e6';
  ellipse(ctx, 0, s * 0.05, s * 0.09, s * 0.05);
  leaf(ctx, 0, -s * 0.18, s * 0.22, -0.7, crop.leafColor);
  leaf(ctx, 0, -s * 0.18, s * 0.22, 0.7, crop.leafColor);
}

function drawWithered(ctx, cx, baseY, s) {
  ctx.save();
  ctx.translate(cx, baseY);
  ctx.strokeStyle = '#8a6d4b';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(6, -s * 0.15, -s * 0.08, -s * 0.2); ctx.stroke();
  ctx.fillStyle = '#a08c5a';
  leaf(ctx, -s * 0.06, -s * 0.18, s * 0.18, -1.4, '#a08c5a');
  leaf(ctx, -s * 0.02, -s * 0.12, s * 0.16, 0.9, '#8a6d4b');
  ctx.restore();
}

function drawWeatherGlyph(ctx, weather, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  if (weather.id === 'sunny') {
    ctx.strokeStyle = '#e0a100';
    ctx.lineWidth = 3;
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * size * 0.55, Math.sin(a) * size * 0.55);
      ctx.lineTo(Math.cos(a) * size * 0.8, Math.sin(a) * size * 0.8);
      ctx.stroke();
    }
    ctx.fillStyle = '#f2b705';
    ellipse(ctx, 0, 0, size * 0.42, size * 0.42);
  } else {
    ctx.fillStyle = '#eef2f4';
    ellipse(ctx, -size * 0.25, size * 0.1, size * 0.32, size * 0.24);
    ellipse(ctx, size * 0.15, size * 0.05, size * 0.36, size * 0.28);
    ellipse(ctx, size * 0.05, -size * 0.15, size * 0.3, size * 0.22);
    if (weather.id === 'rainy') {
      ctx.strokeStyle = '#5b8fd6';
      ctx.lineWidth = 3;
      for (const dx of [-0.3, 0, 0.3]) {
        ctx.beginPath();
        ctx.moveTo(dx * size, size * 0.35);
        ctx.lineTo(dx * size - size * 0.08, size * 0.6);
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

function drawCoin(ctx, x, y, r) {
  ctx.fillStyle = '#f2b705';
  ellipse(ctx, x, y, r, r);
  ctx.strokeStyle = '#c98f00';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
  text(ctx, '¢', x, y + r * 0.45, `bold ${Math.round(r * 1.1)}px system-ui, sans-serif`, '#8a6100', 'center', 'alphabetic');
}

function drawWateringCan(ctx, x, y, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#5b8fd6';
  rr(ctx, -16, -12, 30, 20, 5);
  ctx.fill();
  ctx.strokeStyle = '#5b8fd6';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(14, -6); ctx.lineTo(28, -16); ctx.stroke();
  ctx.fillStyle = '#7fb0e8';
  ellipse(ctx, 29, -17, 5, 4);
  ctx.strokeStyle = '#3f6ea8';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(-18, -2, 8, Math.PI * 0.6, Math.PI * 1.5); ctx.stroke();
  ctx.restore();
}

function wrapText(ctx, s, font, maxW) {
  ctx.font = font;
  const words = s.split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (ctx.measureText(next).width > maxW && line) {
      lines.push(line);
      line = w;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function drawPanel(ctx, x, y, w, h, title) {
  ctx.fillStyle = 'rgba(255,255,255,0.82)';
  rr(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,70,40,0.18)';
  ctx.lineWidth = 1;
  ctx.stroke();
  if (title) text(ctx, title, x + 12, y + 26, 'bold 15px system-ui, sans-serif', '#5a4632');
}

export function draw(ctx, state, view) {
  const timeMs = view.clock;
  const s = season(state);
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, s.skyTop);
  grad.addColorStop(1, s.skyBot);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // Lawn with a few fixed blades and flowers, placed by a tiny hash so the
  // frame is identical every render.
  ctx.fillStyle = s.leaf;
  for (let i = 0; i < 90; i += 1) {
    const hx = (i * 137.5) % VIEW_W;
    const hy = 660 + ((i * 89.3) % 120);
    ctx.globalAlpha = 0.16;
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + 3, hy - 9); ctx.lineTo(hx + 6, hy); ctx.closePath(); ctx.fill();
  }
  ctx.globalAlpha = 1;

  drawTopBar(ctx, state, view);
  if (state.phase === PHASE_TITLE) { drawTitle(ctx, state, view); return; }
  drawPouch(ctx, state, view);
  drawGarden(ctx, state, view);
  drawBasket(ctx, state, view);
  drawBottomBar(ctx, state, view);
  drawEffects(ctx, view);
  if (state.phase === PHASE_OVER) drawGameOver(ctx, state, view);
}

function drawTopBar(ctx, state, view) {
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fillRect(0, 0, VIEW_W, TOP_H);
  ctx.fillStyle = '#5a4632';
  ctx.fillRect(0, TOP_H - 2, VIEW_W, 2);
  const s = season(state);
  text(ctx, 'Verdant Garden', 20, 40, 'bold 26px Georgia, serif', '#3f5a2e');
  drawWateringCan(ctx, 236, 34, 0.8);

  // Season calendar: the season name, 7 day dots, and the weather.
  const cx = 430;
  text(ctx, `Day ${state.day} · ${s.name}`, cx, 28, 'bold 17px system-ui, sans-serif', '#3f5a2e');
  for (let i = 0; i < 7; i += 1) {
    const dx = cx + 14 + i * 20;
    ctx.fillStyle = i < dayInSeason(state.day) ? s.accent : '#d8cfc0';
    ellipse(ctx, dx, 46, 6, 6);
  }
  drawWeatherGlyph(ctx, weatherToday(state), 620, 30, 16);
  text(ctx, weatherToday(state).name, 644, 36, '15px system-ui, sans-serif', '#5a4632');
  const tomorrow = weatherTomorrow(state);
  text(ctx, tomorrow ? `Tomorrow: ${tomorrow.name}` : 'Last day of the year', 700, 36, '13px system-ui, sans-serif', '#8a7a64');

  drawCoin(ctx, 900, 32, 12);
  text(ctx, `${state.coins}`, 918, 38, 'bold 18px system-ui, sans-serif', '#5a4632');
  text(ctx, `★ ${state.earned} earned`, 985, 38, 'bold 16px system-ui, sans-serif', '#8a6100');

  const b = layout().endDay;
  const hover = view.mouse.x >= b.x && view.mouse.x <= b.x + b.w && view.mouse.y >= b.y && view.mouse.y <= b.y + b.h;
  ctx.fillStyle = hover ? '#6fae4e' : '#5da24a';
  rr(ctx, b.x, b.y, b.w, b.h, 10);
  ctx.fill();
  text(ctx, state.phase === PHASE_PLAY ? 'End Day ⏎' : 'End Day', b.x + b.w / 2, b.y + 27, 'bold 16px system-ui, sans-serif', '#ffffff', 'center');
}

function drawPouch(ctx, state, view) {
  drawPanel(ctx, LEFT.x, LEFT.y, LEFT.w, LEFT.h, 'Seed Pouch');
  const lay = layout();
  for (const p of lay.packets) {
    const crop = CROP_BY_ID[p.crop];
    const selected = state.tool === 'seed' && state.selectedSeed === p.crop;
    ctx.fillStyle = selected ? '#e8f3d8' : '#f7f3ea';
    rr(ctx, p.x, p.y, p.w, p.h, 10);
    ctx.fill();
    ctx.strokeStyle = selected ? '#5da24a' : 'rgba(90,70,40,0.15)';
    ctx.lineWidth = selected ? 2 : 1;
    ctx.stroke();
    ctx.fillStyle = crop.color;
    ellipse(ctx, p.x + 22, p.y + 24, 11, 11);
    ctx.fillStyle = crop.leafColor;
    ellipse(ctx, p.x + 22, p.y + 12, 6, 4);
    text(ctx, crop.name, p.x + 40, p.y + 22, 'bold 14px system-ui, sans-serif', '#3f3a30');
    const rate = growthRate(crop, seasonOfDay(state.day));
    const pace = rate === 2 ? '★ in season' : rate === 1 ? 'grows slowly' : 'won’t sprout';
    text(ctx, pace, p.x + 40, p.y + 40, '11px system-ui, sans-serif', rate === 0 ? '#b0503c' : '#7a6a54');
    text(ctx, `Owned ${state.seeds[p.crop] ?? 0}`, p.x + 40, p.y + 55, '11px system-ui, sans-serif', '#7a6a54');
    ctx.fillStyle = state.coins >= crop.cost ? '#5da24a' : '#b0a894';
    rr(ctx, p.buy.x, p.buy.y, p.buy.w, p.buy.h, 8);
    ctx.fill();
    text(ctx, `BUY`, p.buy.x + p.buy.w / 2, p.buy.y + 19, 'bold 11px system-ui, sans-serif', '#ffffff', 'center');
    drawCoin(ctx, p.buy.x + p.buy.w / 2, p.buy.y + 35, 7);
    text(ctx, `${crop.cost}`, p.buy.x + p.buy.w / 2 + 10, p.buy.y + 39, '11px system-ui, sans-serif', '#ffffff', 'center');
  }
  text(ctx, 'Tools', LEFT.x + 12, lay.waterTool.y - 8, 'bold 15px system-ui, sans-serif', '#5a4632');
  for (const [rect, label, active, key] of [
    [lay.waterTool, 'Watering Can', state.tool === TOOL_WATER, 'W'],
    [lay.shovelTool, 'Shovel', state.tool === TOOL_SHOVEL, 'X'],
  ]) {
    ctx.fillStyle = active ? '#dbeafe' : '#f7f3ea';
    rr(ctx, rect.x, rect.y, rect.w, rect.h, 10);
    ctx.fill();
    ctx.strokeStyle = active ? '#5b8fd6' : 'rgba(90,70,40,0.15)';
    ctx.lineWidth = active ? 2 : 1;
    ctx.stroke();
    if (label === 'Watering Can') drawWateringCan(ctx, rect.x + 26, rect.y + 24, 0.8);
    else { ctx.strokeStyle = '#8a6d4b'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(rect.x + 18, rect.y + 34); ctx.lineTo(rect.x + 30, rect.y + 14); ctx.stroke(); ctx.fillStyle = '#8a6d4b'; ellipse(ctx, rect.x + 31, rect.y + 12, 6, 4); }
    text(ctx, label, rect.x + 46, rect.y + 29, 'bold 13px system-ui, sans-serif', '#3f3a30');
    text(ctx, `[${key}]`, rect.x + rect.w - 12, rect.y + 29, '12px system-ui, sans-serif', '#8a7a64', 'right');
  }
  text(ctx, 'Keys 1–6 pick a seed.', LEFT.x + 12, lay.shovelTool.y + 74, '12px system-ui, sans-serif', '#8a7a64');
  text(ctx, 'Click a ripe crop to', LEFT.x + 12, lay.shovelTool.y + 92, '12px system-ui, sans-serif', '#8a7a64');
  text(ctx, 'harvest it — any tool.', LEFT.x + 12, lay.shovelTool.y + 110, '12px system-ui, sans-serif', '#8a7a64');
}

function drawGarden(ctx, state, view) {
  const lay = layout();
  for (const r of lay.plots) {
    const plot = state.plots[r.index];
    ctx.fillStyle = soilColor(plot.moisture);
    rr(ctx, r.x, r.y, r.w, r.h, 14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(60,40,20,0.25)';
    ctx.lineWidth = 1;
    ctx.stroke();
    // Furrows.
    ctx.strokeStyle = 'rgba(60,40,20,0.18)';
    for (let i = 1; i < 4; i += 1) {
      ctx.beginPath(); ctx.moveTo(r.x + 12, r.y + (r.h / 4) * i); ctx.lineTo(r.x + r.w - 12, r.y + (r.h / 4) * i); ctx.stroke();
    }
    const cx = r.x + r.w / 2;
    const baseY = r.y + r.h - 34;
    if (plot.withered) {
      drawWithered(ctx, cx, baseY, 64);
      text(ctx, 'withered', cx, r.y + r.h - 12, '11px system-ui, sans-serif', '#e8dcc8', 'center');
    } else if (plot.crop) {
      const crop = CROP_BY_ID[plot.crop];
      const stage = plotStage(plot);
      drawCrop(ctx, crop, stage, cx, baseY, 76, view.clock);
      if (isMature(plot)) {
        const pulse = 1 + Math.sin(view.clock / 300) * 0.06;
        ctx.save();
        ctx.translate(cx, r.y + 20);
        ctx.scale(pulse, pulse);
        ctx.fillStyle = '#f2b705';
        ellipse(ctx, 0, 0, 26, 11);
        ctx.restore();
        text(ctx, 'RIPE!', cx, r.y + 24, 'bold 11px system-ui, sans-serif', '#5a3a00', 'center');
      } else if (growthRate(crop, seasonOfDay(state.day)) === 0) {
        text(ctx, 'too cold / hot', cx, r.y + r.h - 12, '11px system-ui, sans-serif', '#f4e8d0', 'center');
      }
    }
    // Moisture bar along the plot's foot.
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    rr(ctx, r.x + 14, r.y + r.h - 10, r.w - 28, 5, 2);
    ctx.fill();
    ctx.fillStyle = '#5b8fd6';
    rr(ctx, r.x + 14, r.y + r.h - 10, (r.w - 28) * (plot.moisture / 100), 5, 2);
    ctx.fill();
    // Hover outline + watering can in hand.
    if (view.hoverPlot === r.index) {
      ctx.strokeStyle = state.tool === TOOL_WATER ? '#5b8fd6' : '#ffffff';
      ctx.lineWidth = 3;
      rr(ctx, r.x - 2, r.y - 2, r.w + 4, r.h + 4, 16);
      ctx.stroke();
    }
  }
  if (state.tool === TOOL_WATER && view.mouse.inside) {
    drawWateringCan(ctx, view.mouse.x, view.mouse.y - 6, 1.0);
    ctx.fillStyle = '#5b8fd6';
    for (let i = 0; i < 3; i += 1) {
      ellipse(ctx, view.mouse.x + 26 + i * 5, view.mouse.y + 4 + i * 7, 2.5, 3.5);
    }
  }
}

function drawBasket(ctx, state, view) {
  drawPanel(ctx, RIGHT.x, RIGHT.y, RIGHT.w, RIGHT.h, 'Harvest Basket');
  let y = RIGHT.y + 52;
  let any = false;
  for (const crop of CROPS) {
    const count = state.basket[crop.id] ?? 0;
    if (!count) continue;
    any = true;
    ctx.fillStyle = crop.color;
    ellipse(ctx, RIGHT.x + 24, y + 6, 8, 8);
    text(ctx, `${crop.name} × ${count}`, RIGHT.x + 40, y + 10, '14px system-ui, sans-serif', '#3f3a30');
    text(ctx, `${count * crop.sell}`, RIGHT.x + RIGHT.w - 14, y + 10, 'bold 14px system-ui, sans-serif', '#8a6100', 'right');
    y += 26;
  }
  if (!any) text(ctx, 'Nothing harvested yet.', RIGHT.x + 12, y + 8, '13px system-ui, sans-serif', '#8a7a64');
  y += 18;
  ctx.fillStyle = '#5a4632';
  ctx.fillRect(RIGHT.x + 12, y, RIGHT.w - 24, 1);
  y += 22;
  text(ctx, `Basket value: ${state.basketValue} coins`, RIGHT.x + 12, y, 'bold 13px system-ui, sans-serif', '#5a4632');

  // Quest.
  const q = quest(state);
  const qy = y + 26;
  ctx.fillStyle = state.questDone ? '#e8f3d8' : '#fdf3c8';
  rr(ctx, RIGHT.x + 8, qy, RIGHT.w - 16, 108, 10);
  ctx.fill();
  text(ctx, `Quest — ${q.name}`, RIGHT.x + 18, qy + 22, 'bold 13px system-ui, sans-serif', '#5a4632');
  text(ctx, q.text, RIGHT.x + 18, qy + 42, '12px system-ui, sans-serif', '#7a6a54');
  const frac = Math.min(1, state.questProgress / q.need);
  ctx.fillStyle = '#e8e0d0';
  rr(ctx, RIGHT.x + 18, qy + 56, RIGHT.w - 36, 10, 5);
  ctx.fill();
  ctx.fillStyle = '#5da24a';
  rr(ctx, RIGHT.x + 18, qy + 56, (RIGHT.w - 36) * frac, 10, 5);
  ctx.fill();
  text(ctx, state.questDone ? `Done! +${q.reward} coins` : `${state.questProgress} / ${q.need}`, RIGHT.x + 18, qy + 88, '12px system-ui, sans-serif', state.questDone ? '#3f5a2e' : '#7a6a54');

  // Almanac: what loves this season.
  const ay = qy + 128;
  text(ctx, 'Almanac — this season', RIGHT.x + 12, ay, 'bold 14px system-ui, sans-serif', '#5a4632');
  const s = season(state);
  const loved = CROPS.filter((c) => c.favored.includes(s.id));
  const slow = CROPS.filter((c) => !c.favored.includes(s.id) && growthRate(c, s.id) === 1);
  const none = CROPS.filter((c) => growthRate(c, s.id) === 0);
  let ly = ay + 24;
  for (const [mark, names, color] of [
    ['★ ', loved.map((c) => c.name), '#3f5a2e'],
    ['~ ', slow.map((c) => c.name), '#7a6a54'],
    ['✕ ', none.length ? none.map((c) => c.name) : ['everything sprouts'], '#b0503c'],
  ]) {
    const lines = wrapText(ctx, mark + names.join(', '), '13px system-ui, sans-serif', RIGHT.w - 24);
    for (const line of lines) {
      text(ctx, line, RIGHT.x + 12, ly, '13px system-ui, sans-serif', color);
      ly += 20;
    }
  }
  for (const line of wrapText(ctx, s.hint, '12px system-ui, sans-serif', RIGHT.w - 24)) {
    text(ctx, line, RIGHT.x + 12, ly + 8, '12px system-ui, sans-serif', '#8a7a64');
    ly += 18;
  }
}

function drawBottomBar(ctx, state, view) {
  const x = GARDEN.x;
  const y = 668;
  text(ctx, state.message, x, y + 16, '15px system-ui, sans-serif', '#3f3a30');
  text(ctx, 'Click a bed to plant · W water can · X shovel · Space ends the day · M mute', x, y + 44, '13px system-ui, sans-serif', '#7a6a54');
  const sel = CROP_BY_ID[state.selectedSeed];
  text(ctx, `In hand: ${state.tool === 'water' ? 'Watering Can' : state.tool === 'shovel' ? 'Shovel' : `${sel.name} seed (${state.seeds[state.selectedSeed] ?? 0} left)`}`, x, y + 70, '13px system-ui, sans-serif', '#5a4632');
  if (view.toast && view.clock < view.toast.until) {
    const alpha = Math.min(1, (view.toast.until - view.clock) / 400);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#3f5a2e';
    const w = ctx.measureText(view.toast.text).width + 28;
    rr(ctx, VIEW_W / 2 - w / 2, 700, w, 34, 17);
    ctx.fill();
    text(ctx, view.toast.text, VIEW_W / 2, 723, 'bold 15px system-ui, sans-serif', '#ffffff', 'center');
    ctx.globalAlpha = 1;
  }
}

function drawEffects(ctx, view) {
  for (const p of view.particles) {
    const age = view.clock - p.born;
    if (age < 0 || age > p.life) continue;
    ctx.globalAlpha = 1 - age / p.life;
    ctx.fillStyle = p.color;
    ellipse(ctx, p.x + p.vx * (age / 1000), p.y + p.vy * (age / 1000) + 60 * (age / 1000) * (age / 1000), p.size, p.size);
  }
  ctx.globalAlpha = 1;
  for (const f of view.floats) {
    const age = view.clock - f.born;
    if (age < 0 || age > f.life) continue;
    ctx.globalAlpha = 1 - age / f.life;
    text(ctx, f.text, f.x, f.y - 40 * (age / f.life), 'bold 18px system-ui, sans-serif', f.color, 'center');
  }
  ctx.globalAlpha = 1;
  if (view.banner && view.clock < view.banner.until) {
    const alpha = Math.min(1, (view.banner.until - view.clock) / 500, (view.clock - view.banner.from) / 200 + 0.2);
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.fillStyle = 'rgba(40,50,30,0.55)';
    ctx.fillRect(0, 300, VIEW_W, 110);
    text(ctx, view.banner.title, VIEW_W / 2, 348, 'bold 40px Georgia, serif', '#ffffff', 'center');
    if (view.banner.sub) text(ctx, view.banner.sub, VIEW_W / 2, 384, '18px system-ui, sans-serif', '#f4ead2', 'center');
    ctx.globalAlpha = 1;
  }
}

function drawTitle(ctx, state, view) {
  ctx.fillStyle = 'rgba(30,40,25,0.45)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const px = VIEW_W / 2 - 320;
  const py = 120;
  ctx.fillStyle = 'rgba(255,253,245,0.96)';
  rr(ctx, px, py, 640, 470, 18);
  ctx.fill();
  ctx.strokeStyle = '#5da24a';
  ctx.lineWidth = 2;
  ctx.stroke();
  drawWateringCan(ctx, VIEW_W / 2, py + 66, 1.6);
  text(ctx, 'Verdant Garden', VIEW_W / 2, py + 130, 'bold 44px Georgia, serif', '#3f5a2e', 'center');
  text(ctx, 'Plant it. Water it. Watch it grow — across four seasons.', VIEW_W / 2, py + 168, '16px system-ui, sans-serif', '#7a6a54', 'center');
  const lines = [
    'Pick a seed from the pouch, click an empty bed to plant it.',
    'Water keeps soil damp for about two days — rain waters free.',
    'Crops grow faster in the season they love, and never out of it.',
    'Harvest ripe crops for coins, finish the season quest,',
    'and see the whole year through: 28 days, then the harvest tally.',
  ];
  lines.forEach((line, i) => text(ctx, line, VIEW_W / 2, py + 214 + i * 28, '15px system-ui, sans-serif', '#3f3a30', 'center'));
  const b = layout().titleStart;
  const hover = view.mouse.x >= b.x && view.mouse.x <= b.x + b.w && view.mouse.y >= b.y && view.mouse.y <= b.y + b.h;
  ctx.fillStyle = hover ? '#6fae4e' : '#5da24a';
  rr(ctx, b.x, b.y, b.w, b.h, 12);
  ctx.fill();
  text(ctx, 'Start Planting  (Space)', b.x + b.w / 2, b.y + 36, 'bold 18px system-ui, sans-serif', '#ffffff', 'center');
}

function drawGameOver(ctx, state, view) {
  ctx.fillStyle = 'rgba(30,40,25,0.5)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const sum = summary(state);
  const px = VIEW_W / 2 - 300;
  const py = 130;
  ctx.fillStyle = 'rgba(255,253,245,0.97)';
  rr(ctx, px, py, 600, 440, 18);
  ctx.fill();
  ctx.strokeStyle = '#e0a100';
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, 'The Year Is Over', VIEW_W / 2, py + 62, 'bold 38px Georgia, serif', '#3f5a2e', 'center');
  text(ctx, 'Your garden gave its all. Here is the harvest tally:', VIEW_W / 2, py + 96, '15px system-ui, sans-serif', '#7a6a54', 'center');
  const rows = [
    ['Crops planted', `${sum.planted}`],
    ['Crops harvested', `${sum.harvested}`],
    ['Times watered', `${sum.watered}`],
    ['Best crop', `${sum.bestCrop} × ${sum.bestCount}`],
    ['Coins earned', `${sum.earned}`],
    ['Coins in hand', `${sum.coins}`],
  ];
  rows.forEach(([label, value], i) => {
    const y = py + 140 + i * 36;
    text(ctx, label, VIEW_W / 2 - 180, y, '16px system-ui, sans-serif', '#3f3a30');
    text(ctx, value, VIEW_W / 2 + 180, y, 'bold 16px system-ui, sans-serif', '#3f5a2e', 'right');
  });
  const verdict = sum.harvested >= 20 ? 'A bumper year — the garden sang!'
    : sum.harvested >= 10 ? 'A good year — the beds did their work.'
    : 'A quiet year — next spring, plant boldly.';
  text(ctx, verdict, VIEW_W / 2, py + 140 + rows.length * 36 + 8, 'italic 17px Georgia, serif', '#5a4632', 'center');
  const b = layout().restart;
  const hover = view.mouse.x >= b.x && view.mouse.x <= b.x + b.w && view.mouse.y >= b.y && view.mouse.y <= b.y + b.h;
  ctx.fillStyle = hover ? '#6fae4e' : '#5da24a';
  rr(ctx, b.x, b.y, b.w, b.h, 12);
  ctx.fill();
  text(ctx, 'Play Again  (R)', b.x + b.w / 2, b.y + 36, 'bold 18px system-ui, sans-serif', '#ffffff', 'center');
}
