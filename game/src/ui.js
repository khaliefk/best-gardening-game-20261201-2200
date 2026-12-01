// DOM interface sync: HUD, the 28-day season calendar with forecast, tool
// buttons, seed shop, harvest basket, bed inspector, garden log and the
// title / help / day-summary / end overlays. State lives in state.js; this
// file only paints it and reports clicks back through callbacks.

import {
  CONTRACTS, COIN_TARGET, CROPS, CROP_BY_ID, SEASONS, STAGE_NAMES, WEATHERS,
  dayInSeason, isContract, seasonOfDay, stageOf,
} from './crops.js';
import { priceToday, scoreOf, soilHealth } from './state.js';

export function grabElements() {
  const byId = (id) => document.getElementById(id);
  return {
    canvas: byId('garden'),
    coins: byId('hud-coins'),
    day: byId('hud-day'),
    energy: byId('hud-energy'),
    score: byId('hud-score'),
    targetText: byId('target-text'),
    targetFill: byId('target-fill'),
    calendar: byId('calendar'),
    forecast: byId('forecast'),
    contractBanner: byId('contract-banner'),
    toolHint: byId('tool-hint'),
    seedList: byId('seed-list'),
    basketList: byId('basket-list'),
    basketTotal: byId('basket-total'),
    inspector: byId('inspector-body'),
    logList: byId('log-list'),
    overlayTitle: byId('overlay-title'),
    overlayHelp: byId('overlay-help'),
    overlaySummary: byId('overlay-summary'),
    overlayEnd: byId('overlay-end'),
    summaryTitle: byId('summary-title'),
    summaryLines: byId('summary-lines'),
    endTitle: byId('end-title'),
    endText: byId('end-text'),
    endStats: byId('end-stats'),
    toast: byId('toast-season'),
    btnEndDay: byId('btn-endday'),
    btnSellAll: byId('btn-sellall'),
    toolButtons: [...document.querySelectorAll('.tool-btn')],
  };
}

const TOOL_HINTS = {
  plant: 'Plant: click an empty bed to sow the selected seed. Beans feed the soil.',
  water: 'Water: the can adds 38 moisture and washes aphids off. Watch the thirst tick on each bed bar.',
  harvest: 'Harvest: click a bed with the gold HARVEST badge to fill the basket, then sell.',
  compost: 'Compost (6 coins): +32 nitrogen and clears soil fatigue so any family grows fresh.',
};

function affinityWord(crop, seasonId) {
  const a = crop.affinity[seasonId] ?? 1;
  const seasonName = SEASONS.find((s) => s.id === seasonId).name;
  if (a >= 1.3) return `loves ${seasonName}`;
  if (a >= 1.05) return 'happy now';
  if (a <= 0.55) return 'struggles now';
  return 'okay now';
}

export function renderCalendar(game, els) {
  const season = seasonOfDay(game.day);
  let html = '';
  for (let d = 1; d <= 28; d++) {
    const s = seasonOfDay(d);
    const classes = ['cal-cell', s.id];
    if (d < game.day) classes.push('past');
    if (d === game.day) classes.push('today');
    if (dayInSeason(d) === 1) classes.push('season-start');
    let icon = '';
    const fi = d - game.day;
    if (fi >= 0 && fi < game.forecast.length) icon = WEATHERS[game.forecast[fi]].icon;
    else if (d < game.day) icon = '✓';
    html += `<div class="${classes.join(' ')}" title="${s.name} Day ${dayInSeason(d)}"><span>${d}</span><span class="cal-weather">${icon}</span></div>`;
  }
  els.calendar.innerHTML = html;
  const fc = game.forecast.slice(0, 3).map((w, i) => `${i === 0 ? 'Today' : `+${i}d`} ${WEATHERS[w].icon} ${WEATHERS[w].name}`).join(' · ');
  els.forecast.textContent = `${season.icon} ${season.name} Day ${dayInSeason(game.day)} of 7 — ${fc}`;
  const contracts = CONTRACTS[season.id].map((id) => `${CROP_BY_ID[id].name} ${priceToday(game, id)}c`).join(' · ');
  els.contractBanner.textContent = `★ Market wants this season (1.5x): ${contracts}`;
}

export function renderHud(game, els) {
  const season = seasonOfDay(game.day);
  els.coins.textContent = String(game.coins);
  els.day.textContent = `${season.name} ${dayInSeason(game.day)} (Day ${game.day}/28)`;
  els.energy.textContent = `${game.energy} ⚡`;
  els.score.textContent = String(scoreOf(game));
  els.targetText.textContent = `${game.coins} / ${COIN_TARGET}`;
  els.targetFill.style.width = `${Math.min(100, (game.coins / COIN_TARGET) * 100)}%`;
  els.btnEndDay.disabled = game.phase !== 'play';
}

export function renderTools(game, els) {
  for (const btn of els.toolButtons) {
    btn.classList.toggle('active', btn.dataset.tool === game.tool);
  }
  els.toolHint.textContent = TOOL_HINTS[game.tool] || '';
}

export function renderSeeds(game, els) {
  const seasonId = seasonOfDay(game.day).id;
  els.seedList.innerHTML = CROPS.map((crop) => {
    const star = isContract(crop.id, seasonId) ? '<span class="star" title="Market contract: sells at 1.5x">★</span>' : '';
    const selected = game.selectedSeed === crop.id && game.tool === 'plant' ? ' selected' : '';
    const afford = game.coins >= crop.seedCost ? '' : ' disabled';
    return `<div class="seed-row${selected}" data-seed="${crop.id}" title="${crop.blurb}">
      <span class="dot" style="background:${crop.fruit}"></span>
      <div class="seed-main">
        <div class="seed-name">${crop.name} ${star}</div>
        <div class="seed-meta">${crop.growDays}d grow · thirst ${crop.thirst} · sells ${priceToday(game, crop.id)}c · ${affinityWord(crop, seasonId)}</div>
      </div>
      <span class="owned">x${game.seeds[crop.id] || 0}</span>
      <button class="mini-btn" type="button" data-buy="${crop.id}"${afford}>Buy ${crop.seedCost}c</button>
    </div>`;
  }).join('');
}

export function renderBasket(game, els) {
  let total = 0;
  els.basketList.innerHTML = CROPS.map((crop) => {
    const n = game.basket[crop.id] || 0;
    const price = priceToday(game, crop.id);
    total += n * price;
    const star = isContract(crop.id, seasonOfDay(game.day).id) ? '<span class="star">★</span>' : '';
    return `<div class="basket-row${n === 0 ? ' empty' : ''}">
      <span class="dot" style="background:${crop.fruit}"></span>
      <div class="seed-main"><div class="seed-name">${crop.name} ${star}</div></div>
      <span class="owned">x${n}</span>
      <span class="price">${price}c ea</span>
      <button class="mini-btn" type="button" data-sell="${crop.id}"${n === 0 ? ' disabled' : ''}>Sell</button>
    </div>`;
  }).join('');
  els.basketTotal.textContent = total > 0 ? `worth ${total} coins today` : 'empty - harvest a mature bed';
  els.btnSellAll.disabled = total === 0;
}

function meter(label, value, cls) {
  const v = Math.round(Math.max(0, Math.min(100, value)));
  return `<div class="meter"><span>${label}</span><div class="meter-track"><div class="meter-fill ${cls}" style="width:${v}%"></div></div><b>${v}</b></div>`;
}

export function renderInspector(game, els) {
  const bed = game.beds[game.selectedBed];
  const crop = bed.cropId ? CROP_BY_ID[bed.cropId] : null;
  let hint;
  if (!crop) hint = bed.fatigue > 0.45 ? 'Tired soil: compost it, plant Sunbeans, or let it rest a day.' : 'Empty and ready. Pick a seed and plant.';
  else if (stageOf(bed.progress) >= 4) hint = 'Mature! Use the Harvest tool, then sell from the basket.';
  else if (bed.aphids) hint = 'Aphids! Water this bed to wash them off.';
  else if (bed.moisture < crop.thirst) hint = `Thirsty: moisture is below the ${crop.thirst} mark. Water it.`;
  else hint = 'Growing well. End the day to advance growth.';
  const title = crop
    ? `Bed ${bed.index + 1}: ${crop.name} — ${STAGE_NAMES[stageOf(bed.progress)]} (${Math.round(bed.progress * 100)}%)`
    : `Bed ${bed.index + 1}: empty${bed.lastFamily ? ` (last: ${bed.lastFamily})` : ''}`;
  els.inspector.innerHTML = `<div class="insp-title">${title}</div>
    ${crop ? meter('Growth', bed.progress * 100, 'growth') : ''}
    ${meter('Moisture', bed.moisture, 'moisture')}
    ${meter('Nitrogen', bed.nitrogen, 'nitrogen')}
    ${meter('Soil fatigue', bed.fatigue * 100, 'fatigue')}
    <div class="insp-hint">${hint}</div>`;
}

export function renderLog(game, els) {
  els.logList.innerHTML = game.log.slice(0, 4).map((line) => `<li>${line}</li>`).join('');
}

export function renderOverlays(game, els) {
  els.overlayTitle.classList.toggle('hidden', game.phase !== 'title');
  els.overlaySummary.classList.toggle('hidden', game.phase !== 'summary');
  const ended = game.phase === 'won' || game.phase === 'lost';
  els.overlayEnd.classList.toggle('hidden', !ended);
  if (game.phase === 'summary' && game.summary) {
    els.summaryTitle.textContent = game.summary.title;
    els.summaryLines.innerHTML = game.summary.lines.map((l) => `<li>${l}</li>`).join('');
  }
  if (ended) {
    const won = game.phase === 'won';
    els.endTitle.textContent = won ? '🏆 Master Gardener!' : 'The year slips away';
    els.endText.textContent = won
      ? `You reached ${game.coins} coins with a living, well-fed garden. The valley market knows your name now.${game.day < 28 ? ' Keep gardening to grow the score, or start a fresh year.' : ''}`
      : `The year ended at ${game.coins} of ${COIN_TARGET} coins. Rotate families, chase the contract stars, and plant slow crops a season early.`;
    const keepBtn = document.getElementById('btn-keep');
    if (keepBtn) keepBtn.classList.toggle('hidden', !(won && game.day < 28));
    els.endStats.innerHTML = `
      <div>Final coins<b>${game.coins}</b></div>
      <div>Score<b>${scoreOf(game)}</b></div>
      <div>Crops harvested<b>${game.harvestedTotal}</b></div>
      <div>Soil health<b>${soilHealth(game)}%</b></div>`;
  }
  if (game.seasonBanner) {
    els.toast.textContent = `${game.seasonBanner.icon} ${game.seasonBanner.name} begins — ${game.seasonBanner.blurb}`;
    els.toast.classList.remove('hidden');
  } else {
    els.toast.classList.add('hidden');
  }
}

export function syncUI(game, els) {
  renderHud(game, els);
  renderCalendar(game, els);
  renderTools(game, els);
  renderSeeds(game, els);
  renderBasket(game, els);
  renderInspector(game, els);
  renderLog(game, els);
  renderOverlays(game, els);
}
