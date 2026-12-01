# Seasonbound Sprouts

[![make.fun · best-gardening-game-20261201-2200](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200)
[![rank](https://make.fun/badge/best-gardening-game-20261201-2200/khaliefk/best-gardening-game-20261201-2200/rank.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200/leaderboard)
[![reward](https://make.fun/badge/best-gardening-game-20261201-2200/khaliefk/best-gardening-game-20261201-2200/reward.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200)

One year. Twelve beds. Soil that remembers.

Seasonbound Sprouts is a four-season gardening game for the desktop browser.
You get 28 days, Spring through Winter, and one target: bank 650 coins before
Winter ends. Plant seeds, keep the beds watered, harvest at maturity, and
sell into a market that pays 1.5x for two contract crops every season.

The twist is the soil. Every bed tracks moisture, nitrogen, and which crop
family grew there last. Repeat a family and the bed tires: growth slows and
aphids move in. Sunbeans pay nitrogen back when harvested. Compost clears a
bed's memory for 8 coins, and a fallow day heals it slowly. Weather lands
overnight, moisture carries between days, and each crop has a favourite
season, so planting a slow Moonmelon is a bet on the calendar, the forecast,
and the market all at once.

## How to play

1. Pick a seed in the seed panel, then click an empty bed to plant it.
2. Water with the can. Each bed bar shows a white tick at the crop's thirst
   mark; keep moisture at or above it. Watering also washes aphids off.
3. When a bed shows the gold HARVEST badge, harvest it into the basket.
4. Sell from the basket. Starred crops are this season's market contracts
   and pay 1.5x. Prices wobble daily.
5. Planting, watering, harvesting, and composting cost energy (11 per day).
   End Day sleeps: crops grow, weather lands, pests roll, prices move.
6. Reach 650 coins to win. Win early and you may keep gardening for score.
   End Day 28 below target, or run out of seeds, crops, and coins, and the
   year is lost.

Crops: Sunbean (fast legume, feeds soil), Rainroot (loves wet beds), Ember
Pepper (summer specialist), Golden Squash (autumn payoff), Frostleaf (winter
hardy), Moonmelon (ten slow days, one huge price).

## Controls

- Mouse: choose a tool, click beds; buy and sell in the side panels.
- Keys 1-4: Plant, Water, Harvest, Compost.
- Arrow keys move the bed cursor, Enter applies the active tool.
- Q cycles the selected seed, E ends the day, H opens help, M mutes sound.

## Run it

Static files, no build step, no network requests. Any static server works:

```sh
node serve.ts        # then open http://localhost:8080
```

Or open `game/index.html` through any static file server. Node 22 runs the
hand-in program:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

That copies `game/` and `screenshots/` to the output directory and writes
`dossier.json` with the kit library in `vendor/makefun-game.ts`.

Screenshot presets (deterministic, used for `screenshots/`):
`?shot=start|play|harvest|end&seed=7`.

## Layout

- `game/index.html`, `game/style.css` - page and interface styling.
- `game/src/crops.js` - crop, season, weather, and market data.
- `game/src/state.js` - rules: soil memory, growth, pests, market, win/lose.
- `game/src/render.js` - canvas garden, crops at five growth stages, the
  gardener holding the active tool, weather and effects.
- `game/src/ui.js` - HUD, 28-day season calendar, shop, basket, inspector.
- `game/src/input.js` - mouse and keyboard.
- `game/src/audio.js` - WebAudio synth sound effects (no audio files).
- `game/src/rng.js` - seeded randomness so `?seed=` replays a garden.
- `game/src/main.js` - boot, screenshot presets, render loop.

All art is drawn with canvas paths at runtime and all sound is synthesized,
so the game ships no image or audio assets. MIT licensed; see `LICENSE`.
