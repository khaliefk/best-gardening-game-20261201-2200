// Crop, season, weather and market data for Seasonbound Sprouts.
//
// The twist lives here and in state.js: the soil remembers. Every bed tracks
// moisture, nitrogen and which crop family grew there last, so planting the
// same family twice in a row tires the bed and invites aphids, while the
// legume Sunbean pays nitrogen back. Seasons and weather bend each crop's
// growth, and the market pays half again for two contract crops each season, so
// what to plant now is a real bet on what the season will reward.

export const SEASON_DAYS = 7;
export const YEAR_DAYS = SEASON_DAYS * 4;
export const COIN_TARGET = 650;
export const START_COINS = 50;
export const DAILY_ENERGY = 11;
export const COMPOST_COST = 8;
export const BED_COUNT = 12;

export const SEASONS = [
  { id: 'spring', name: 'Spring', icon: '🌱', sky: ['#bfe8ff', '#eafbe7'], evap: 14, growth: 1.05, blurb: 'Mild days, frequent rain. Roots and beans race ahead.' },
  { id: 'summer', name: 'Summer', icon: '☀️', sky: ['#8fd4ff', '#fff3c4'], evap: 26, growth: 1.1, blurb: 'Hot sun drinks the beds dry. Peppers and melons love it.' },
  { id: 'autumn', name: 'Autumn', icon: '🍂', sky: ['#ffd9a0', '#fff0d6'], evap: 16, growth: 1.0, blurb: 'Harvest prices peak. Squash and melons pay best now.' },
  { id: 'winter', name: 'Winter', icon: '❄️', sky: ['#c9d8f2', '#f4f8ff'], evap: 8, growth: 0.72, blurb: 'Short cold days. Only hardy Frostleaf thrives; frost bites the rest.' },
];

export const WEATHERS = {
  sunny: { id: 'sunny', name: 'Sunny', icon: '☀️', moisture: 0 },
  cloudy: { id: 'cloudy', name: 'Cloudy', icon: '☁️', moisture: 4 },
  rain: { id: 'rain', name: 'Rain', icon: '🌧️', moisture: 34 },
  storm: { id: 'storm', name: 'Storm', icon: '⛈️', moisture: 48 },
  frost: { id: 'frost', name: 'Frost', icon: '🥶', moisture: 2 },
};

// affinity: growth multiplier per season id. thirst: soil moisture the crop
// wants each day. draw: nitrogen taken from the bed at harvest (negative
// means the crop gives nitrogen back). hardy: shrugs off frost.
export const CROPS = [
  {
    id: 'sunbean', name: 'Sunbean', family: 'legume', seedCost: 6, growDays: 4, thirst: 24,
    price: 7, yield: 3, draw: -14, hardy: false,
    affinity: { spring: 1.35, summer: 1.1, autumn: 0.85, winter: 0.4 },
    leaf: '#3fa34d', fruit: '#ffd93d', shape: 'pods',
    blurb: 'Fast legume. Feeds the soil nitrogen when harvested.',
  },
  {
    id: 'rainroot', name: 'Rainroot', family: 'root', seedCost: 7, growDays: 5, thirst: 42,
    price: 9, yield: 3, draw: 13, hardy: false,
    affinity: { spring: 1.4, summer: 0.8, autumn: 1.2, winter: 0.6 },
    leaf: '#2e8b6e', fruit: '#7fd4ff', shape: 'roots',
    blurb: 'Loves wet beds. Grows faster while soil stays soaked.',
  },
  {
    id: 'emberpepper', name: 'Ember Pepper', family: 'fruit', seedCost: 11, growDays: 7, thirst: 32,
    price: 14, yield: 3, draw: 18, hardy: false,
    affinity: { spring: 0.9, summer: 1.5, autumn: 0.7, winter: 0.2 },
    leaf: '#2f7d32', fruit: '#e63946', shape: 'peppers',
    blurb: 'Slow, fiery, valuable. A summer specialist.',
  },
  {
    id: 'goldsquash', name: 'Golden Squash', family: 'gourd', seedCost: 13, growDays: 8, thirst: 28,
    price: 19, yield: 2, draw: 20, hardy: false,
    affinity: { spring: 0.7, summer: 1.1, autumn: 1.6, winter: 0.2 },
    leaf: '#558b2f', fruit: '#f59e0b', shape: 'squash',
    blurb: 'Big autumn payoff. Plant in late summer, sell in fall.',
  },
  {
    id: 'frostleaf', name: 'Frostleaf', family: 'leaf', seedCost: 8, growDays: 6, thirst: 18,
    price: 12, yield: 3, draw: 11, hardy: true,
    affinity: { spring: 0.85, summer: 0.5, autumn: 1.1, winter: 1.65 },
    leaf: '#7fc8a9', fruit: '#d8f3dc', shape: 'leaves',
    blurb: 'Winter hardy. Wilts in summer heat, shines in the cold.',
  },
  {
    id: 'moonmelon', name: 'Moonmelon', family: 'gourd', seedCost: 18, growDays: 10, thirst: 36,
    price: 30, yield: 2, draw: 22, hardy: false,
    affinity: { spring: 1.0, summer: 1.3, autumn: 1.3, winter: 0.3 },
    leaf: '#2f7d5c', fruit: '#9d6bff', shape: 'melon',
    blurb: 'Ten slow days, one huge price. Hates thirsty, stressed soil.',
  },
];

export const CROP_BY_ID = Object.fromEntries(CROPS.map((c) => [c.id, c]));

// Two contract crops per season pay 1.5x. The calendar and market panel
// show them with a star so the planting bet is always visible.
export const CONTRACTS = {
  spring: ['rainroot', 'sunbean'],
  summer: ['emberpepper', 'moonmelon'],
  autumn: ['goldsquash', 'moonmelon'],
  winter: ['frostleaf', 'rainroot'],
};

export function seasonOfDay(day) {
  const idx = Math.min(3, Math.floor((day - 1) / SEASON_DAYS));
  return SEASONS[idx];
}

export function dayInSeason(day) {
  return ((day - 1) % SEASON_DAYS) + 1;
}

export function isContract(cropId, seasonId) {
  return (CONTRACTS[seasonId] || []).includes(cropId);
}

// Today's selling price for one harvested unit: base price bent by the
// season contract and a daily market wobble stored on the game state.
export function sellPrice(crop, seasonId, wobble) {
  const contractBonus = isContract(crop.id, seasonId) ? 1.5 : 1;
  return Math.max(1, Math.round(crop.price * contractBonus * (wobble ?? 1)));
}

export function stageOf(progress) {
  if (progress >= 1) return 4;
  if (progress >= 0.72) return 3;
  if (progress >= 0.45) return 2;
  if (progress >= 0.18) return 1;
  return 0;
}

export const STAGE_NAMES = ['Seed', 'Sprout', 'Young', 'Budding', 'Mature'];
