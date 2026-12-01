// Mouse and keyboard input: canvas bed picking, tool and seed shortcuts,
// the keyboard bed cursor, and button wiring for the shop, basket and
// overlays. Every action routes through state.js so rules live in one place.

import { CROPS } from './crops.js';
import { VIEW_H, VIEW_W, bedAt } from './render.js';
import {
  applyTool, buySeed, dismissSummary, endDay, keepGardening, sellAll, sellCrop,
} from './state.js';
import {
  sfxCoin, sfxCompost, sfxDayEnd, sfxDeny, sfxHarvest, sfxLose, sfxPlant, sfxWater, sfxWin,
} from './audio.js';

const TOOL_KEYS = { 1: 'plant', 2: 'water', 3: 'harvest', 4: 'compost' };

function canvasPoint(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * VIEW_W,
    y: ((event.clientY - rect.top) / rect.height) * VIEW_H,
  };
}

function playActionSfx(game, ok) {
  if (!ok) { sfxDeny(); return; }
  if (game.lastAction === 'plant') sfxPlant();
  else if (game.lastAction === 'water') sfxWater();
  else if (game.lastAction === 'harvest') sfxHarvest();
  else if (game.lastAction === 'compost') sfxCompost();
}

export function bindInput(game, els, hooks) {
  const { sync, restart, toggleSound, showHelp, hideHelp } = hooks;
  const view = hooks.view;

  function useToolAt(bedIndex) {
    if (bedIndex < 0) return;
    const before = game.phase;
    const ok = applyTool(game, bedIndex);
    playActionSfx(game, ok);
    if (game.phase === 'won' && before !== 'won') sfxWin();
    sync();
  }

  function doEndDay() {
    if (game.phase !== 'play') return;
    endDay(game);
    sfxDayEnd();
    if (game.phase === 'won') sfxWin();
    if (game.phase === 'lost') sfxLose();
    sync();
  }

  els.canvas.addEventListener('mousemove', (event) => {
    const p = canvasPoint(els.canvas, event);
    view.hoverBed = bedAt(p.x, p.y);
  });
  els.canvas.addEventListener('mouseleave', () => { view.hoverBed = -1; });
  els.canvas.addEventListener('click', (event) => {
    const p = canvasPoint(els.canvas, event);
    useToolAt(bedAt(p.x, p.y));
  });

  for (const btn of els.toolButtons) {
    btn.addEventListener('click', () => {
      game.tool = btn.dataset.tool;
      sync();
    });
  }

  els.seedList.addEventListener('click', (event) => {
    const buyBtn = event.target.closest('[data-buy]');
    if (buyBtn) {
      if (buySeed(game, buyBtn.dataset.buy)) sfxCoin();
      else sfxDeny();
      sync();
      return;
    }
    const row = event.target.closest('[data-seed]');
    if (row) {
      game.selectedSeed = row.dataset.seed;
      game.tool = 'plant';
      sync();
    }
  });

  els.basketList.addEventListener('click', (event) => {
    const sellBtn = event.target.closest('[data-sell]');
    if (!sellBtn) return;
    if (sellCrop(game, sellBtn.dataset.sell)) {
      sfxCoin();
      if (game.phase === 'won') sfxWin();
    }
    sync();
  });

  els.btnSellAll.addEventListener('click', () => {
    if (sellAll(game)) {
      sfxCoin();
      if (game.phase === 'won') sfxWin();
    }
    sync();
  });

  els.btnEndDay.addEventListener('click', doEndDay);

  document.getElementById('btn-start').addEventListener('click', () => {
    if (game.phase === 'title') game.phase = 'play';
    sync();
  });
  document.getElementById('btn-title-help').addEventListener('click', showHelp);
  document.getElementById('btn-help').addEventListener('click', showHelp);
  document.getElementById('btn-help-close').addEventListener('click', hideHelp);
  document.getElementById('btn-continue').addEventListener('click', () => {
    dismissSummary(game);
    sync();
  });
  document.getElementById('btn-again').addEventListener('click', restart);
  document.getElementById('btn-keep').addEventListener('click', () => {
    if (keepGardening(game)) sync();
  });
  document.getElementById('btn-restart').addEventListener('click', restart);
  document.getElementById('btn-sound').addEventListener('click', toggleSound);

  window.addEventListener('keydown', (event) => {
    const key = event.key;
    if (key === 'Escape') { hideHelp(); return; }
    if (game.phase === 'title' && (key === 'Enter' || key === ' ')) {
      game.phase = 'play';
      sync();
      event.preventDefault();
      return;
    }
    if (game.phase === 'summary' && (key === 'Enter' || key === ' ')) {
      dismissSummary(game);
      sync();
      event.preventDefault();
      return;
    }
    if ((game.phase === 'won' || game.phase === 'lost') && key === 'Enter') { restart(); return; }
    if (game.phase !== 'play') return;

    if (TOOL_KEYS[key]) { game.tool = TOOL_KEYS[key]; sync(); return; }
    if (key === 'q' || key === 'Q') {
      const idx = CROPS.findIndex((c) => c.id === game.selectedSeed);
      game.selectedSeed = CROPS[(idx + 1) % CROPS.length].id;
      game.tool = 'plant';
      sync();
      return;
    }
    if (key === 'e' || key === 'E') { doEndDay(); return; }
    if (key === 'h' || key === 'H') { showHelp(); return; }
    if (key === 'm' || key === 'M') { toggleSound(); return; }

    const col = game.cursorBed % 4;
    const row = Math.floor(game.cursorBed / 4);
    if (key === 'ArrowLeft') game.cursorBed = row * 4 + Math.max(0, col - 1);
    else if (key === 'ArrowRight') game.cursorBed = row * 4 + Math.min(3, col + 1);
    else if (key === 'ArrowUp') game.cursorBed = Math.max(0, row - 1) * 4 + col;
    else if (key === 'ArrowDown') game.cursorBed = Math.min(2, row + 1) * 4 + col;
    else if (key === 'Enter') { useToolAt(game.cursorBed); return; }
    else return;
    game.selectedBed = game.cursorBed;
    sync();
    event.preventDefault();
  });

  return { useToolAt, doEndDay };
}
