// Canvas rendering for Seasonbound Sprouts: sky and weather, the twelve
// raised beds with crops at every growth stage, the gardener holding the
// active tool (the watering can pours real droplets), and transient effects.
// All art is drawn with paths at runtime; the game ships no image files.

import { CROP_BY_ID, WEATHERS, seasonOfDay, stageOf } from './crops.js';
import { clamp } from './rng.js';

export const VIEW_W = 780;
export const VIEW_H = 600;

const BED_X0 = 30;
const BED_Y0 = 138;
const BED_W = 168;
const BED_H = 116;
const GAP_X = 14;
const GAP_Y = 15;
const COLS = 4;

export function bedRect(i) {
  const col = i % COLS;
  const row = Math.floor(i / COLS);
  return {
    x: BED_X0 + col * (BED_W + GAP_X),
    y: BED_Y0 + row * (BED_H + GAP_Y),
    w: BED_W,
    h: BED_H,
    cx: BED_X0 + col * (BED_W + GAP_X) + BED_W / 2,
    cy: BED_Y0 + row * (BED_H + GAP_Y) + BED_H / 2,
  };
}

export function bedAt(px, py) {
  for (let i = 0; i < 12; i++) {
    const r = bedRect(i);
    if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) return i;
  }
  return -1;
}

function mixColor(a, b, t) {
  const pa = [parseInt(a.slice(1, 3), 16), parseInt(a.slice(3, 5), 16), parseInt(a.slice(5, 7), 16)];
  const pb = [parseInt(b.slice(1, 3), 16), parseInt(b.slice(3, 5), 16), parseInt(b.slice(5, 7), 16)];
  const c = pa.map((v, i) => Math.round(v + (pb[i] - v) * clamp(t, 0, 1)));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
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

function leaf(ctx, x, y, len, angle, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(len / 2, 0, len / 2, len / 4.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,60,25,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(1, 0);
  ctx.lineTo(len - 2, 0);
  ctx.stroke();
  ctx.restore();
}

function drawFruit(ctx, crop, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  if (crop.shape === 'pods') {
    ctx.fillStyle = crop.fruit;
    roundRect(ctx, -3 * s, -10 * s, 6 * s, 16 * s, 3 * s);
    ctx.fill();
    ctx.strokeStyle = 'rgba(120,80,0,0.5)';
    ctx.stroke();
  } else if (crop.shape === 'peppers') {
    ctx.fillStyle = crop.fruit;
    ctx.beginPath();
    ctx.moveTo(0, -8 * s);
    ctx.bezierCurveTo(7 * s, -6 * s, 6 * s, 6 * s, 0, 10 * s);
    ctx.bezierCurveTo(-6 * s, 6 * s, -7 * s, -6 * s, 0, -8 * s);
    ctx.fill();
    ctx.fillStyle = '#2f7d32';
    ctx.fillRect(-4 * s, -11 * s, 8 * s, 3.4 * s);
  } else if (crop.shape === 'squash') {
    ctx.fillStyle = crop.fruit;
    ctx.beginPath();
    ctx.ellipse(0, 2 * s, 11 * s, 8 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(140,70,0,0.55)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(0, 2 * s, 5.5 * s, 8 * s, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#6d4c1f';
    ctx.fillRect(-1.6 * s, -9 * s, 3.2 * s, 4 * s);
  } else if (crop.shape === 'melon') {
    ctx.fillStyle = crop.fruit;
    ctx.beginPath();
    ctx.arc(0, 0, 10 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e9e2ff';
    ctx.beginPath();
    ctx.arc(3.4 * s, -1.5 * s, 6.4 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = crop.fruit;
    ctx.beginPath();
    ctx.arc(5.6 * s, -2.4 * s, 5.2 * s, 0, Math.PI * 2);
    ctx.fill();
  } else if (crop.shape === 'roots') {
    ctx.fillStyle = crop.fruit;
    ctx.beginPath();
    ctx.moveTo(-6 * s, -4 * s);
    ctx.lineTo(6 * s, -4 * s);
    ctx.lineTo(0, 11 * s);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(20,80,110,0.5)';
    ctx.stroke();
  } else {
    // leaves rosette fruit: pale heart leaves
    leaf(ctx, 0, 0, 13 * s, -0.5, crop.fruit);
    leaf(ctx, 0, 0, 13 * s, -2.6, crop.fruit);
    leaf(ctx, 0, 0, 11 * s, -1.55, '#ffffff');
  }
  ctx.restore();
}

function drawCrop(ctx, bed, r, time) {
  const crop = CROP_BY_ID[bed.cropId];
  const stage = stageOf(bed.progress);
  const sway = Math.sin(time / 700 + bed.index * 1.7) * (stage >= 2 ? 2.2 : 0.8);
  const baseX = r.cx;
  const soilY = r.y + r.h - 26;
  const spots = [-46, 0, 46];

  if (stage === 0) {
    for (const dx of spots) {
      ctx.fillStyle = '#8a6a45';
      ctx.beginPath();
      ctx.ellipse(baseX + dx, soilY + 4, 15, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f5e6b8';
      for (let k = -1; k <= 1; k++) {
        ctx.beginPath();
        ctx.arc(baseX + dx + k * 6, soilY + 1, 2.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    return;
  }

  const heights = [0, 22, 40, 56, 66];
  const h = heights[stage];
  for (const dx of spots) {
    const x = baseX + dx;
    const topX = x + sway;
    const topY = soilY - h;
    ctx.strokeStyle = '#2e6b34';
    ctx.lineWidth = stage >= 3 ? 4 : 3;
    ctx.beginPath();
    ctx.moveTo(x, soilY + 4);
    ctx.quadraticCurveTo(x + sway * 0.4, soilY - h / 2, topX, topY);
    ctx.stroke();
    const leafCount = [0, 2, 4, 5, 6][stage];
    for (let i = 0; i < leafCount; i++) {
      const t = 0.3 + (i / Math.max(1, leafCount)) * 0.62;
      const lx = x + sway * t;
      const ly = soilY + 4 - h * t;
      const side = i % 2 === 0 ? 1 : -1;
      leaf(ctx, lx, ly, 15 + stage * 2.4, side > 0 ? -0.55 : Math.PI + 0.55, crop.leaf);
    }
    leaf(ctx, topX, topY, 13 + stage * 2, -1.25, crop.leaf);
    leaf(ctx, topX, topY, 13 + stage * 2, -1.9, crop.leaf);
    if (stage === 3) {
      ctx.fillStyle = crop.fruit;
      ctx.globalAlpha = 0.75;
      for (const [bx, by] of [[-8, -8], [8, -4], [0, -14]]) {
        ctx.beginPath();
        ctx.arc(topX + bx, topY + by, 3.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    if (stage === 4) {
      const bounce = Math.sin(time / 380 + bed.index + dx) * 1.4;
      if (crop.shape === 'squash' || crop.shape === 'melon' || crop.shape === 'roots') {
        drawFruit(ctx, crop, x - 12, soilY + 2 + bounce * 0.3, 1);
        drawFruit(ctx, crop, x + 13, soilY + 4 - bounce * 0.3, 0.9);
      } else {
        drawFruit(ctx, crop, topX - 10, topY + 8 + bounce, 1);
        drawFruit(ctx, crop, topX + 11, topY + 12 - bounce, 0.92);
        drawFruit(ctx, crop, topX, topY - 4 + bounce * 0.6, 0.85);
      }
    }
  }

  if (bed.aphids) {
    ctx.fillStyle = '#2b2b2b';
    for (let i = 0; i < 9; i++) {
      const ax = baseX + Math.sin(i * 12.9 + bed.index) * 52;
      const ay = soilY - 18 - ((i * 7) % 30);
      ctx.beginPath();
      ctx.arc(ax, ay, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawBed(ctx, game, bed, view, time) {
  const r = bedRect(bed.index);
  const crop = bed.cropId ? CROP_BY_ID[bed.cropId] : null;
  const mature = crop && stageOf(bed.progress) >= 4;

  // Wooden frame.
  ctx.fillStyle = '#8a5a33';
  roundRect(ctx, r.x - 3, r.y - 3, r.w + 6, r.h + 6, 9);
  ctx.fill();
  ctx.fillStyle = '#a06a3a';
  roundRect(ctx, r.x, r.y, r.w, r.h, 7);
  ctx.fill();

  // Soil: pale and dusty when dry, dark and rich when watered.
  const soil = mixColor('#cfa873', '#54371f', bed.moisture / 100);
  ctx.fillStyle = soil;
  roundRect(ctx, r.x + 6, r.y + 6, r.w - 12, r.h - 12, 5);
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.14)';
  for (let i = 0; i < 14; i++) {
    const sx = r.x + 12 + ((Math.sin(i * 37.7 + bed.index * 9.1) * 0.5 + 0.5) * (r.w - 24));
    const sy = r.y + 12 + ((Math.cos(i * 23.3 + bed.index * 5.7) * 0.5 + 0.5) * (r.h - 30));
    ctx.beginPath();
    ctx.arc(sx, sy, 1.7, 0, Math.PI * 2);
    ctx.fill();
  }
  if (bed.nitrogen > 72) {
    ctx.fillStyle = 'rgba(140,255,150,0.5)';
    for (let i = 0; i < 5; i++) {
      const sx = r.x + 18 + ((Math.sin(i * 51 + bed.index) * 0.5 + 0.5) * (r.w - 36));
      ctx.beginPath();
      ctx.arc(sx, r.y + r.h - 16, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (crop) drawCrop(ctx, bed, r, time);
  else {
    ctx.fillStyle = 'rgba(255,248,225,0.75)';
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(bed.fatigue > 0.45 ? 'tired soil - compost?' : 'empty bed', r.cx, r.cy + 4);
  }

  // Moisture bar along the bed foot.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  roundRect(ctx, r.x + 10, r.y + r.h - 13, r.w - 20, 6, 3);
  ctx.fill();
  ctx.fillStyle = bed.moisture < 28 ? '#e8a13c' : '#4db8ff';
  roundRect(ctx, r.x + 10, r.y + r.h - 13, (r.w - 20) * clamp(bed.moisture / 100, 0, 1), 6, 3);
  ctx.fill();
  if (crop) {
    const tx = r.x + 10 + (r.w - 20) * clamp(crop.thirst / 100, 0, 1);
    ctx.fillStyle = '#fff8e1';
    ctx.fillRect(tx - 1, r.y + r.h - 15, 2, 10);
  }

  if (mature) {
    const pulse = 0.55 + Math.sin(time / 300 + bed.index) * 0.25;
    ctx.strokeStyle = `rgba(255,217,61,${pulse})`;
    ctx.lineWidth = 3;
    roundRect(ctx, r.x - 5, r.y - 5, r.w + 10, r.h + 10, 10);
    ctx.stroke();
    ctx.fillStyle = '#ffd93d';
    roundRect(ctx, r.cx - 34, r.y - 16, 68, 17, 8);
    ctx.fill();
    ctx.fillStyle = '#5b3a00';
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('HARVEST', r.cx, r.y - 3.5);
  }

  const thirsty = crop && bed.moisture < crop.thirst * 0.55;
  if (thirsty || bed.aphids) {
    ctx.fillStyle = bed.aphids ? '#3b2d4d' : '#1d6fb8';
    ctx.beginPath();
    ctx.arc(r.x + r.w - 8, r.y + 8, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(bed.aphids ? '!' : '💧', r.x + r.w - 8, r.y + 12);
  }

  if (view.hoverBed === bed.index && game.phase === 'play') {
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 2;
    roundRect(ctx, r.x - 2, r.y - 2, r.w + 4, r.h + 4, 8);
    ctx.stroke();
  }
  if (game.selectedBed === bed.index) {
    ctx.strokeStyle = '#fff3c4';
    ctx.lineWidth = 3;
    roundRect(ctx, r.x - 6, r.y - 6, r.w + 12, r.h + 12, 11);
    ctx.stroke();
  }
  if (game.cursorBed === bed.index && game.phase === 'play') {
    ctx.strokeStyle = 'rgba(30,30,30,0.55)';
    ctx.setLineDash([5, 4]);
    ctx.lineWidth = 2;
    roundRect(ctx, r.x - 9, r.y - 9, r.w + 18, r.h + 18, 12);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawSky(ctx, game, time) {
  const season = seasonOfDay(game.day);
  const grad = ctx.createLinearGradient(0, 0, 0, 150);
  grad.addColorStop(0, season.sky[0]);
  grad.addColorStop(1, season.sky[1]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // Sun with a soft halo.
  const sunX = 678;
  const sunY = 52;
  ctx.fillStyle = 'rgba(255,220,90,0.3)';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd93d';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 26, 0, Math.PI * 2);
  ctx.fill();

  // Drifting clouds.
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  for (let i = 0; i < 4; i++) {
    const cx = ((time / (90 + i * 30) + i * 220) % (VIEW_W + 180)) - 90;
    const cy = 30 + i * 16;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 42, 14, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 26, cy + 4, 30, 11, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - 28, cy + 5, 28, 10, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Rolling hills and a picket fence behind the beds.
  ctx.fillStyle = season.id === 'winter' ? '#dfe9f5' : season.id === 'autumn' ? '#c9a35c' : '#7fbf6a';
  ctx.beginPath();
  ctx.ellipse(150, 148, 300, 52, 0, Math.PI, Math.PI * 2);
  ctx.ellipse(600, 150, 330, 58, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f7ead2';
  for (let x = 8; x < VIEW_W; x += 26) {
    ctx.fillRect(x, 104, 9, 30);
    ctx.beginPath();
    ctx.moveTo(x, 104);
    ctx.lineTo(x + 4.5, 97);
    ctx.lineTo(x + 9, 104);
    ctx.fill();
  }
  ctx.fillRect(0, 112, VIEW_W, 5);
  ctx.fillRect(0, 124, VIEW_W, 5);

  // Ground and the gardener's path.
  ctx.fillStyle = season.id === 'winter' ? '#e8eef7' : season.id === 'autumn' ? '#a8b06a' : '#69a854';
  ctx.fillRect(0, 132, VIEW_W, VIEW_H - 132);
  ctx.fillStyle = '#d9c39a';
  ctx.fillRect(0, 540, VIEW_W, 60);
  ctx.fillStyle = 'rgba(120,90,40,0.25)';
  for (let x = 16; x < VIEW_W; x += 52) {
    ctx.beginPath();
    ctx.ellipse(x, 568, 16, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawWeatherFx(ctx, game, time) {
  const w = game.weather;
  if (w === 'rain' || w === 'storm') {
    ctx.strokeStyle = 'rgba(70,140,220,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    const n = w === 'storm' ? 90 : 55;
    for (let i = 0; i < n; i++) {
      const x = ((i * 67 + time / 6) % (VIEW_W + 40)) - 20;
      const y = ((i * 97 + time / 2.4) % 560);
      ctx.moveTo(x, y);
      ctx.lineTo(x - 4, y + 13);
    }
    ctx.stroke();
  }
  if (seasonOfDay(game.day).id === 'winter') {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 40; i++) {
      const x = ((i * 53 + time / 22 + Math.sin(time / 500 + i) * 8) % VIEW_W);
      const y = ((i * 71 + time / 9) % 560);
      ctx.beginPath();
      ctx.arc(x, y, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawWateringCan(ctx, x, y, tilt, pouring) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  // Can body.
  ctx.fillStyle = '#2a9d8f';
  roundRect(ctx, -16, -12, 34, 24, 5);
  ctx.fill();
  ctx.fillStyle = '#21867a';
  roundRect(ctx, -16, 4, 34, 8, 4);
  ctx.fill();
  // Handle.
  ctx.strokeStyle = '#1d6f64';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, -14, 12, Math.PI, Math.PI * 2);
  ctx.stroke();
  // Spout and rose head.
  ctx.fillStyle = '#2a9d8f';
  ctx.beginPath();
  ctx.moveTo(16, -4);
  ctx.lineTo(38, -14);
  ctx.lineTo(41, -7);
  ctx.lineTo(18, 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#1d6f64';
  ctx.beginPath();
  ctx.ellipse(41, -10, 5, 7, 0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (pouring) {
    ctx.fillStyle = 'rgba(77,184,255,0.85)';
    for (let i = 0; i < 7; i++) {
      const dx = 34 + i * 3.2;
      const dy = -8 + i * i * 0.55;
      ctx.beginPath();
      ctx.arc(x + dx, y + dy, 2.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawGardener(ctx, game, time) {
  const activeBed = game.waterFx ? game.waterFx.bed : game.selectedBed;
  const r = bedRect(activeBed);
  const gx = clamp(r.cx - 70, 52, VIEW_W - 60);
  const gy = 548;
  const bob = Math.sin(time / 500) * 1.6;
  const pouring = !!game.waterFx;

  // Shadow, legs, overalls, shirt.
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.beginPath();
  ctx.ellipse(gx, gy + 40, 24, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3a5a8c';
  ctx.fillRect(gx - 13, gy + 16 + bob, 10, 22);
  ctx.fillRect(gx + 3, gy + 16 + bob, 10, 22);
  ctx.fillStyle = '#5b3a1e';
  ctx.fillRect(gx - 15, gy + 36 + bob, 13, 5);
  ctx.fillRect(gx + 2, gy + 36 + bob, 13, 5);
  ctx.fillStyle = '#3a5a8c';
  roundRect(ctx, gx - 15, gy - 8 + bob, 30, 28, 6);
  ctx.fill();
  ctx.fillStyle = '#e76f51';
  roundRect(ctx, gx - 17, gy - 24 + bob, 34, 18, 6);
  ctx.fill();
  // Head and straw hat.
  ctx.fillStyle = '#f2c79b';
  ctx.beginPath();
  ctx.arc(gx, gy - 32 + bob, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e9c46a';
  ctx.beginPath();
  ctx.ellipse(gx, gy - 40 + bob, 20, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  roundRect(ctx, gx - 10, gy - 50 + bob, 20, 11, 5);
  ctx.fill();
  ctx.fillStyle = '#264653';
  ctx.beginPath();
  ctx.arc(gx + 4, gy - 32 + bob, 1.6, 0, Math.PI * 2);
  ctx.fill();

  // Arm plus the tool in hand: the active tool is always visible.
  const handX = gx + 24;
  const handY = gy - 12 + bob;
  ctx.strokeStyle = '#e76f51';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(gx + 12, gy - 18 + bob);
  ctx.lineTo(handX, handY);
  ctx.stroke();

  if (game.tool === 'water' || pouring) {
    drawWateringCan(ctx, handX + 12, handY - 2, pouring ? 0.5 : 0.08, pouring);
    if (pouring && game.waterFx) {
      const target = bedRect(game.waterFx.bed);
      // Droplets ride a shallow arc from the rose head down onto the bed.
      const sx = handX + 56;
      const sy = handY - 14;
      const ex = target.cx + 18;
      const ey = target.y + target.h - 34;
      const mx = (sx + ex) / 2;
      const my = Math.min(sy, ey) - 26;
      ctx.fillStyle = 'rgba(77,184,255,0.85)';
      for (let i = 0; i < 18; i++) {
        const t = ((time / 300 + i / 18) % 1);
        const x = (1 - t) * (1 - t) * sx + 2 * (1 - t) * t * mx + t * t * (ex + Math.sin(i * 9.3) * 26);
        const y = (1 - t) * (1 - t) * sy + 2 * (1 - t) * t * my + t * t * ey;
        ctx.beginPath();
        ctx.arc(x, y, 2.1, 0, Math.PI * 2);
        ctx.fill();
      }
      // Splash ring where the water lands.
      ctx.strokeStyle = 'rgba(77,184,255,0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(ex, ey + 6, 26 + Math.sin(time / 120) * 4, 6, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (game.tool === 'plant') {
    ctx.fillStyle = '#b07d4f';
    roundRect(ctx, handX, handY - 6, 22, 18, 4);
    ctx.fill();
    ctx.fillStyle = '#8a5a33';
    ctx.fillRect(handX, handY - 6, 22, 5);
    ctx.fillStyle = '#f5e6b8';
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(handX + 5 + i * 4.5, handY - 8, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
    const crop = CROP_BY_ID[game.selectedSeed];
    if (crop) drawFruit(ctx, crop, handX + 34, handY - 4, 0.8);
  } else if (game.tool === 'harvest') {
    ctx.fillStyle = '#b07d4f';
    ctx.beginPath();
    ctx.moveTo(handX - 4, handY - 4);
    ctx.lineTo(handX + 30, handY - 4);
    ctx.lineTo(handX + 25, handY + 14);
    ctx.lineTo(handX + 1, handY + 14);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#8a5a33';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(handX + 13, handY - 5, 13, Math.PI, Math.PI * 2);
    ctx.stroke();
    const some = Object.keys(game.basket).find((id) => game.basket[id] > 0) || 'sunbean';
    drawFruit(ctx, CROP_BY_ID[some], handX + 13, handY - 8, 0.85);
  } else {
    // compost sack with a leaf badge
    ctx.fillStyle = '#7a6a53';
    roundRect(ctx, handX, handY - 8, 24, 22, 6);
    ctx.fill();
    leaf(ctx, handX + 6, handY + 6, 13, -0.7, '#7fc8a9');
  }
}

function drawFx(ctx, game) {
  for (const fx of game.fx) {
    const r = bedRect(fx.bed);
    const a = clamp(1 - fx.t / 1.6, 0, 1);
    ctx.globalAlpha = a;
    if (fx.kind === 'plant') {
      ctx.fillStyle = '#8ce68c';
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const d = 8 + fx.t * 22;
        ctx.beginPath();
        ctx.arc(r.cx + Math.cos(ang) * d, r.cy + Math.sin(ang) * d * 0.5, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (fx.text) {
      ctx.font = '700 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      const y = r.y + 26 - fx.t * 26;
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(30,40,20,0.75)';
      ctx.strokeText(fx.text, r.cx, y);
      ctx.fillStyle = fx.kind === 'harvest' ? '#ffd93d' : '#eaffea';
      ctx.fillText(fx.text, r.cx, y);
    }
    ctx.globalAlpha = 1;
  }
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  return {
    draw(game, view, time) {
      ctx.clearRect(0, 0, VIEW_W, VIEW_H);
      drawSky(ctx, game, time);
      for (const bed of game.beds) drawBed(ctx, game, bed, view, time);
      drawWeatherFx(ctx, game, time);
      drawGardener(ctx, game, time);
      drawFx(ctx, game);
      // Weather ribbon on the sky so the day reads at a glance.
      const w = WEATHERS[game.weather];
      ctx.fillStyle = 'rgba(20,40,30,0.55)';
      roundRect(ctx, 12, 10, 168, 26, 13);
      ctx.fill();
      ctx.fillStyle = '#fff8e1';
      ctx.font = '600 13px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`${w.icon} ${w.name} today`, 24, 27);
    },
  };
}
