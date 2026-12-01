// Game state and rules: planting, watering, soil memory, overnight growth,
// weather, pests, the market, and win / lose checks. Rendering and DOM live
// in render.js and ui.js; this file never touches the page.

import {
  BED_COUNT, COIN_TARGET, COMPOST_COST, CROP_BY_ID, CROPS, DAILY_ENERGY,
  SEASONS, START_COINS, WEATHERS, YEAR_DAYS, isContract, seasonOfDay, sellPrice, stageOf,
} from './crops.js';
import { clamp, makeRng, rngRange } from './rng.js';

export function emptyBed(i) {
  return {
    index: i,
    cropId: null,
    progress: 0,
    moisture: 45,
    nitrogen: 60,
    lastFamily: null,
    fatigue: 0, // 0 fresh .. 1 exhausted by repeating a family
    thirstyDays: 0,
    aphids: false,
    plantedDay: 0,
  };
}

export function createGame(seed) {
  const rng = makeRng(seed || 7);
  const game = {
    seed: seed || 7,
    rng,
    day: 1,
    coins: START_COINS,
    energy: DAILY_ENERGY,
    beds: Array.from({ length: BED_COUNT }, (_, i) => emptyBed(i)),
    seeds: { sunbean: 3, rainroot: 2, emberpepper: 1, goldsquash: 0, frostleaf: 0, moonmelon: 0 },
    basket: Object.fromEntries(CROPS.map((c) => [c.id, 0])),
    tool: 'plant',
    selectedSeed: 'sunbean',
    selectedBed: 0,
    cursorBed: 0,
    weather: 'sunny',
    forecast: [],
    wobble: {},
    log: [],
    harvestedTotal: 0,
    earnedTotal: 0,
    phase: 'title', // title | play | summary | won | lost
    summary: null,
    seasonBanner: null,
    fx: [], // transient effects: {kind, bed, t, text}
    waterFx: null, // {bed, t} while the can pours
    lastAction: '',
  };
  rollForecast(game);
  rollMarket(game);
  pushLog(game, 'Spring Day 1. Plant Sunbeans, keep beds watered, chase the market stars.');
  return game;
}

export function pushLog(game, text) {
  game.log.unshift(text);
  if (game.log.length > 6) game.log.length = 6;
}

function weatherPool(seasonId) {
  if (seasonId === 'spring') return ['sunny', 'cloudy', 'rain', 'rain', 'cloudy'];
  if (seasonId === 'summer') return ['sunny', 'sunny', 'cloudy', 'rain', 'storm'];
  if (seasonId === 'autumn') return ['sunny', 'cloudy', 'cloudy', 'rain', 'sunny'];
  return ['cloudy', 'frost', 'sunny', 'frost', 'rain'];
}

export function rollForecast(game) {
  game.forecast = [];
  for (let d = game.day; d < Math.min(YEAR_DAYS, game.day + 4); d++) {
    const pool = weatherPool(seasonOfDay(d).id);
    game.forecast.push(pool[Math.floor(game.rng() * pool.length) % pool.length]);
  }
  game.weather = game.forecast[0] || 'sunny';
}

export function rollMarket(game) {
  game.wobble = {};
  for (const crop of CROPS) game.wobble[crop.id] = rngRange(game.rng, 0.85, 1.2);
}

export function priceToday(game, cropId) {
  return sellPrice(CROP_BY_ID[cropId], seasonOfDay(game.day).id, game.wobble[cropId]);
}

export function soilHealth(game) {
  const sum = game.beds.reduce((s, b) => s + (b.nitrogen * 0.6 + (1 - b.fatigue) * 40), 0);
  return Math.round(sum / game.beds.length);
}

export function scoreOf(game) {
  return game.coins + game.harvestedTotal * 2 + soilHealth(game);
}

function spendEnergy(game) {
  if (game.energy <= 0) {
    pushLog(game, 'Out of energy for today. Press End Day (E) to sleep.');
    return false;
  }
  game.energy -= 1;
  return true;
}

export function addFx(game, kind, bed, text) {
  game.fx.push({ kind, bed, t: 0, text: text || '' });
  if (game.fx.length > 24) game.fx.shift();
}

export function plantSeed(game, bedIndex) {
  const bed = game.beds[bedIndex];
  const crop = CROP_BY_ID[game.selectedSeed];
  if (bed.cropId) { pushLog(game, 'That bed is already growing. Harvest or wait.'); return false; }
  if ((game.seeds[crop.id] || 0) <= 0) { pushLog(game, `No ${crop.name} seeds left. Buy some in the seed shop.`); return false; }
  if (!spendEnergy(game)) return false;
  game.seeds[crop.id] -= 1;
  bed.cropId = crop.id;
  bed.progress = 0.02;
  bed.thirstyDays = 0;
  bed.aphids = false;
  bed.plantedDay = game.day;
  const tired = bed.lastFamily === crop.family && bed.fatigue > 0.3;
  addFx(game, 'plant', bedIndex, crop.name);
  pushLog(game, tired
    ? `Planted ${crop.name} in tired ${crop.family} soil. It will grow slowly.`
    : `Planted ${crop.name}. Keep moisture near ${crop.thirst}+.`);
  game.lastAction = 'plant';
  return true;
}

export function waterBed(game, bedIndex) {
  const bed = game.beds[bedIndex];
  if (!spendEnergy(game)) return false;
  bed.moisture = clamp(bed.moisture + 38, 0, 100);
  game.waterFx = { bed: bedIndex, t: 0 };
  if (bed.aphids) {
    bed.aphids = false;
    pushLog(game, 'Water washed the aphids off. The crop breathes again.');
  } else {
    pushLog(game, bed.cropId ? `Watered the ${CROP_BY_ID[bed.cropId].name}.` : 'Watered the empty bed. Moist soil waits well.');
  }
  game.lastAction = 'water';
  return true;
}

export function harvestBed(game, bedIndex) {
  const bed = game.beds[bedIndex];
  if (!bed.cropId) { pushLog(game, 'Nothing to harvest in that bed.'); return false; }
  if (stageOf(bed.progress) < 4) {
    pushLog(game, `${CROP_BY_ID[bed.cropId].name} is still growing (${Math.round(bed.progress * 100)}%).`);
    return false;
  }
  if (!spendEnergy(game)) return false;
  const crop = CROP_BY_ID[bed.cropId];
  let units = crop.yield;
  if (bed.aphids) units = Math.max(1, units - 1);
  if (bed.fatigue > 0.6) units = Math.max(1, units - 1);
  game.basket[crop.id] += units;
  game.harvestedTotal += units;
  bed.nitrogen = clamp(bed.nitrogen - crop.draw, 0, 100);
  bed.fatigue = clamp(bed.fatigue + (bed.lastFamily === crop.family ? 0.55 : 0.3), 0, 1);
  bed.lastFamily = crop.family;
  bed.cropId = null;
  bed.progress = 0;
  bed.aphids = false;
  bed.thirstyDays = 0;
  addFx(game, 'harvest', bedIndex, `+${units} ${crop.name}`);
  pushLog(game, crop.draw < 0
    ? `Harvested ${units} ${crop.name}. The legume fed the soil back.`
    : `Harvested ${units} ${crop.name} into the basket.`);
  game.lastAction = 'harvest';
  return true;
}

export function compostBed(game, bedIndex) {
  const bed = game.beds[bedIndex];
  if (game.coins < COMPOST_COST) { pushLog(game, `Compost costs ${COMPOST_COST} coins. Sell a harvest first.`); return false; }
  if (!spendEnergy(game)) return false;
  game.coins -= COMPOST_COST;
  bed.nitrogen = clamp(bed.nitrogen + 32, 0, 100);
  bed.fatigue = 0;
  bed.lastFamily = null;
  addFx(game, 'compost', bedIndex, 'Soil restored');
  pushLog(game, 'Compost worked in. Nitrogen up, soil memory cleared.');
  game.lastAction = 'compost';
  return true;
}

export function applyTool(game, bedIndex) {
  game.selectedBed = bedIndex;
  game.cursorBed = bedIndex;
  if (game.phase !== 'play') return false;
  if (game.tool === 'plant') return plantSeed(game, bedIndex);
  if (game.tool === 'water') return waterBed(game, bedIndex);
  if (game.tool === 'harvest') return harvestBed(game, bedIndex);
  if (game.tool === 'compost') return compostBed(game, bedIndex);
  return false;
}

export function buySeed(game, cropId) {
  const crop = CROP_BY_ID[cropId];
  if (game.coins < crop.seedCost) { pushLog(game, `A ${crop.name} seed costs ${crop.seedCost} coins.`); return false; }
  game.coins -= crop.seedCost;
  game.seeds[cropId] += 1;
  game.selectedSeed = cropId;
  game.tool = 'plant';
  pushLog(game, `Bought a ${crop.name} seed.`);
  return true;
}

export function sellCrop(game, cropId) {
  const units = game.basket[cropId] || 0;
  if (units <= 0) return false;
  const price = priceToday(game, cropId);
  const gain = units * price;
  game.basket[cropId] = 0;
  game.coins += gain;
  game.earnedTotal += gain;
  const star = isContract(cropId, seasonOfDay(game.day).id) ? ' Contract price!' : '';
  pushLog(game, `Sold ${units} ${CROP_BY_ID[cropId].name} for ${gain} coins.${star}`);
  checkWin(game);
  return true;
}

export function sellAll(game) {
  let any = false;
  for (const crop of CROPS) if ((game.basket[crop.id] || 0) > 0) { sellCrop(game, crop.id); any = true; }
  return any;
}

function growthFactor(game, bed, crop, season, weather) {
  let f = (crop.affinity[season.id] ?? 1) * season.growth;
  // Moisture: full speed at or above the crop's thirst, slower below it.
  if (bed.moisture >= crop.thirst) f *= crop.id === 'rainroot' && bed.moisture > 62 ? 1.3 : 1.05;
  else f *= 0.35 + 0.65 * (bed.moisture / Math.max(1, crop.thirst));
  // Nitrogen and soil memory.
  if (bed.nitrogen < 25) f *= 0.55;
  else if (bed.nitrogen > 70) f *= 1.12;
  if (bed.lastFamily === crop.family) f *= 1 - bed.fatigue * 0.45;
  if (bed.aphids) f *= 0.5;
  if (weather === 'frost' && !crop.hardy) f *= 0.35;
  if (weather === 'storm') f *= 0.85;
  return f;
}

// Sleep: weather lands, beds drink and dry, crops grow, pests roll, the
// market re-prices, and the calendar turns. Returns a summary for the modal.
export function endDay(game) {
  if (game.phase !== 'play') return null;
  const season = seasonOfDay(game.day);
  const weather = WEATHERS[game.weather] || WEATHERS.sunny;
  const lines = [];
  let matured = 0;
  let pestHits = 0;

  for (const bed of game.beds) {
    bed.moisture = clamp(bed.moisture + weather.moisture - season.evap, 0, 100);
    if (!bed.cropId) {
      bed.nitrogen = clamp(bed.nitrogen + 4, 0, 100);
      bed.fatigue = clamp(bed.fatigue - 0.12, 0, 1);
      continue;
    }
    const crop = CROP_BY_ID[bed.cropId];
    const before = stageOf(bed.progress);
    const gain = (growthFactor(game, bed, crop, season, weather.id) / crop.growDays) * 0.88;
    bed.progress = clamp(bed.progress + gain, 0, 1);
    // A growing crop sips nitrogen every night; legumes sip least.
    bed.nitrogen = clamp(bed.nitrogen - (crop.family === 'legume' ? 1 : 3), 0, 100);
    if (bed.moisture < crop.thirst * 0.55) bed.thirstyDays += 1;
    else bed.thirstyDays = 0;
    // Stressed or tired-soil crops invite aphids.
    const stressed = bed.thirstyDays >= 2 || (bed.lastFamily === crop.family && bed.fatigue > 0.5);
    if (!bed.aphids && stressed && game.rng() < 0.55) { bed.aphids = true; pestHits += 1; }
    if (before < 4 && stageOf(bed.progress) >= 4) matured += 1;
  }

  lines.push(`${season.name} weather: ${weather.name}. ${weather.moisture > 0 ? `Beds gained ${weather.moisture} moisture.` : 'Beds dried under the sky.'}`);
  if (matured > 0) lines.push(`${matured} crop${matured > 1 ? 's' : ''} reached maturity. Harvest with the basket tool.`);
  if (pestHits > 0) lines.push(`Aphids settled on ${pestHits} stressed crop${pestHits > 1 ? 's' : ''}. Watering washes them off.`);
  const thirsty = game.beds.filter((b) => b.cropId && b.moisture < CROP_BY_ID[b.cropId].thirst * 0.55).length;
  if (thirsty > 0) lines.push(`${thirsty} bed${thirsty > 1 ? 's are' : ' is'} thirsty. The can is your friend.`);

  const oldSeason = season.id;
  game.day += 1;
  game.energy = DAILY_ENERGY;
  game.waterFx = null;

  if (game.day > YEAR_DAYS) {
    game.day = YEAR_DAYS;
    game.phase = game.coins >= COIN_TARGET ? 'won' : 'lost';
    game.summary = { title: game.phase === 'won' ? 'Year complete' : 'The year ends', lines };
    return game.summary;
  }

  rollForecast(game);
  rollMarket(game);
  const nextSeason = seasonOfDay(game.day);
  if (nextSeason.id !== oldSeason) {
    game.seasonBanner = nextSeason;
    lines.push(`${nextSeason.name} begins. ${nextSeason.blurb}`);
  }
  const tomorrow = game.forecast[1];
  if (tomorrow) lines.push(`Forecast: ${WEATHERS[tomorrow].name} tomorrow.`);
  game.summary = { title: `Day ${game.day} - ${nextSeason.name}`, lines };
  game.phase = 'summary';
  checkStalled(game);
  return game.summary;
}

export function dismissSummary(game) {
  if (game.phase === 'summary') game.phase = 'play';
  game.seasonBanner = null;
}

export function checkWin(game) {
  if (game.phase === 'play' && !game.endless && game.coins >= COIN_TARGET) {
    game.phase = 'won';
    pushLog(game, `Target reached: ${game.coins} coins. Master Gardener!`);
  }
}

// After an early win the player may keep tending the garden for score; the
// year still ends on Day 28, where the final verdict is read again.
export function keepGardening(game) {
  if (game.phase !== 'won') return false;
  game.endless = true;
  game.phase = 'play';
  pushLog(game, 'Target banked. Now grow the score until Winter ends.');
  return true;
}

function checkStalled(game) {
  const anyCrop = game.beds.some((b) => b.cropId);
  const anySeed = Object.values(game.seeds).some((n) => n > 0);
  const anyHarvest = Object.values(game.basket).some((n) => n > 0);
  const cheapest = Math.min(...CROPS.map((c) => c.seedCost));
  if (!anyCrop && !anySeed && !anyHarvest && game.coins < cheapest) {
    game.phase = 'lost';
    game.summary = { title: 'The garden stalls', lines: ['No seeds, no crops, and not enough coins to start again.'] };
  }
}

export function tickFx(game, dt) {
  for (const fx of game.fx) fx.t += dt;
  game.fx = game.fx.filter((fx) => fx.t < 1.6);
  if (game.waterFx) {
    game.waterFx.t += dt;
    if (game.waterFx.t > 1.1 && !game.shotWaterLoop) game.waterFx = null;
    else if (game.waterFx.t > 1.1) game.waterFx.t = 0.25;
  }
}

// ---- screenshot presets: build a garden worth looking at, deterministically ----

function setBed(game, i, cropId, progress, moisture, nitrogen, extra) {
  const bed = game.beds[i];
  bed.cropId = cropId;
  bed.progress = progress;
  bed.moisture = moisture;
  bed.nitrogen = nitrogen;
  bed.plantedDay = Math.max(1, game.day - 4);
  if (extra) Object.assign(bed, extra);
}

export function applyShotPreset(game, shot) {
  game.phase = 'play';
  if (shot === 'start') {
    game.day = 9; // early summer, lush title backdrop
    game.coins = 132;
    game.energy = 11;
    game.tool = 'water';
    setBed(game, 0, 'sunbean', 1, 58, 74);
    setBed(game, 1, 'rainroot', 0.8, 76, 66);
    setBed(game, 2, 'emberpepper', 0.55, 49, 58);
    setBed(game, 3, 'sunbean', 0.3, 52, 70);
    setBed(game, 4, 'moonmelon', 0.62, 61, 64);
    setBed(game, 5, 'rainroot', 1, 71, 55);
    setBed(game, 6, 'emberpepper', 0.22, 44, 62);
    setBed(game, 7, 'goldsquash', 0.48, 57, 60);
    setBed(game, 8, 'sunbean', 0.85, 63, 78);
    setBed(game, 9, null, 0, 40, 48, { lastFamily: 'root', fatigue: 0.4 });
    setBed(game, 10, 'moonmelon', 0.35, 55, 57);
    setBed(game, 11, 'rainroot', 0.12, 68, 69);
    game.seeds = { sunbean: 3, rainroot: 2, emberpepper: 2, goldsquash: 1, frostleaf: 1, moonmelon: 1 };
    game.basket = { sunbean: 3, rainroot: 4, emberpepper: 0, goldsquash: 0, frostleaf: 0, moonmelon: 0 };
    game.selectedBed = 11;
    game.cursorBed = 11;
    game.waterFx = { bed: 11, t: 0.45 };
    game.shotWaterLoop = true;
    game.phase = 'title';
  } else if (shot === 'play') {
    game.day = 12; // mid summer, can in hand mid-pour
    game.coins = 214;
    game.energy = 9;
    game.tool = 'water';
    setBed(game, 0, 'emberpepper', 1, 52, 61);
    setBed(game, 1, 'sunbean', 0.62, 57, 76);
    setBed(game, 2, 'moonmelon', 0.78, 64, 59);
    setBed(game, 3, 'rainroot', 0.34, 73, 64);
    setBed(game, 4, 'emberpepper', 0.5, 47, 55, { aphids: true });
    setBed(game, 5, 'sunbean', 1, 60, 80);
    setBed(game, 6, 'goldsquash', 0.66, 54, 57);
    setBed(game, 7, 'moonmelon', 0.2, 50, 62);
    setBed(game, 8, 'rainroot', 0.88, 78, 52);
    setBed(game, 9, 'emberpepper', 0.12, 43, 66);
    setBed(game, 10, null, 0, 38, 44, { lastFamily: 'gourd', fatigue: 0.55 });
    setBed(game, 11, 'sunbean', 0.45, 59, 72);
    game.seeds = { sunbean: 2, rainroot: 3, emberpepper: 2, goldsquash: 2, frostleaf: 0, moonmelon: 1 };
    game.basket = { sunbean: 6, rainroot: 4, emberpepper: 3, goldsquash: 0, frostleaf: 0, moonmelon: 0 };
    game.harvestedTotal = 21;
    game.selectedBed = 11;
    game.cursorBed = 11;
    game.waterFx = { bed: 11, t: 0.5 };
    game.shotWaterLoop = true;
    addFx(game, 'harvest', 0, '+3 Ember Pepper');
  } else if (shot === 'harvest') {
    game.day = 19; // autumn harvest rush
    game.coins = 356;
    game.energy = 10;
    game.tool = 'harvest';
    setBed(game, 0, 'goldsquash', 1, 55, 58);
    setBed(game, 1, 'moonmelon', 1, 62, 54);
    setBed(game, 2, 'goldsquash', 0.82, 51, 60);
    setBed(game, 3, 'rainroot', 1, 74, 57);
    setBed(game, 4, 'frostleaf', 0.58, 46, 63);
    setBed(game, 5, 'moonmelon', 0.9, 66, 52);
    setBed(game, 6, 'sunbean', 0.4, 53, 74);
    setBed(game, 7, 'goldsquash', 1, 49, 56);
    setBed(game, 8, 'rainroot', 0.66, 70, 61);
    setBed(game, 9, 'frostleaf', 0.25, 44, 67);
    setBed(game, 10, 'moonmelon', 0.55, 58, 59);
    setBed(game, 11, 'sunbean', 0.95, 61, 77);
    game.seeds = { sunbean: 1, rainroot: 2, emberpepper: 0, goldsquash: 1, frostleaf: 3, moonmelon: 1 };
    game.basket = { sunbean: 3, rainroot: 8, emberpepper: 0, goldsquash: 4, frostleaf: 0, moonmelon: 2 };
    game.harvestedTotal = 47;
    game.selectedBed = 0;
    addFx(game, 'harvest', 1, '+2 Moonmelon');
    addFx(game, 'harvest', 3, '+4 Rainroot');
  } else if (shot === 'end') {
    game.day = 28;
    game.coins = 742;
    game.energy = 11;
    game.tool = 'harvest';
    setBed(game, 0, 'frostleaf', 1, 50, 66);
    setBed(game, 1, 'rainroot', 1, 68, 60);
    setBed(game, 2, 'frostleaf', 0.85, 47, 70);
    setBed(game, 3, 'goldsquash', 1, 52, 58);
    setBed(game, 4, 'moonmelon', 1, 63, 55);
    setBed(game, 5, 'frostleaf', 0.6, 45, 72);
    setBed(game, 6, 'rainroot', 0.9, 71, 59);
    setBed(game, 7, 'sunbean', 1, 57, 79);
    setBed(game, 8, 'frostleaf', 1, 49, 68);
    setBed(game, 9, 'moonmelon', 0.75, 60, 57);
    setBed(game, 10, 'rainroot', 0.5, 66, 62);
    setBed(game, 11, 'frostleaf', 0.35, 44, 71);
    game.seeds = { sunbean: 2, rainroot: 2, emberpepper: 1, goldsquash: 1, frostleaf: 2, moonmelon: 1 };
    game.basket = { sunbean: 3, rainroot: 4, emberpepper: 0, goldsquash: 2, frostleaf: 6, moonmelon: 2 };
    game.harvestedTotal = 83;
    game.earnedTotal = 866;
    game.selectedBed = 4;
    game.phase = 'won';
  }
  rollForecast(game);
  rollMarket(game);
  if (shot === 'start') game.phase = 'title';
  if (shot === 'end') game.phase = 'won';
  const shotLogs = {
    start: ['Summer Day 2. Peppers love this heat; keep the can moving.', 'Harvested 4 Rainroot into the basket.'],
    play: ['Watered the Sunbean. Moisture is above its thirst mark.', 'Aphids on the Ember Pepper. One watering washes them off.', 'Sold 3 Ember Pepper at the contract price.'],
    harvest: ['Golden Squash is mature. Autumn pays 1.5x for it.', 'Harvested 2 Moonmelon into the basket.', 'Frostleaf planted for the cold weeks ahead.'],
    end: ['Winter Day 7. The year closes with a full basket.', 'Sold 6 Frostleaf at the winter contract price.'],
  };
  if (shotLogs[shot]) game.log = shotLogs[shot];
  return game;
}

export { SEASONS };
