// Seasonbound Sprouts entry point: builds the game from the URL seed,
// applies a screenshot preset when ?shot= asks for one, wires input and UI,
// and runs the render loop. The simulation itself is turn-based (days), so
// the loop only animates water, sway, weather and floating effects.

import { createRenderer } from './render.js';
import { applyShotPreset, createGame, tickFx } from './state.js';
import { grabElements, syncUI } from './ui.js';
import { bindInput } from './input.js';
import { isMuted, setMuted } from './audio.js';

function readParams() {
  const params = new URLSearchParams(window.location.search);
  const seed = Number.parseInt(params.get('seed') || '7', 10);
  return {
    seed: Number.isFinite(seed) ? seed : 7,
    shot: params.get('shot') || '',
  };
}

function boot() {
  const { seed, shot } = readParams();
  const els = grabElements();
  const renderer = createRenderer(els.canvas);
  const view = { hoverBed: -1 };
  let game = createGame(seed);
  if (shot) applyShotPreset(game, shot);

  const soundBtn = document.getElementById('btn-sound');
  function sync() {
    syncUI(game, els);
  }
  function restart() {
    const fresh = createGame(seed);
    // Keep object identity for the input closures: copy fields across.
    for (const key of Object.keys(game)) delete game[key];
    Object.assign(game, fresh);
    game.phase = 'play';
    sync();
  }
  function toggleSound() {
    setMuted(!isMuted());
    soundBtn.textContent = isMuted() ? 'Sound: off' : 'Sound: on';
  }
  function showHelp() {
    els.overlayHelp.classList.remove('hidden');
  }
  function hideHelp() {
    els.overlayHelp.classList.add('hidden');
  }

  bindInput(game, els, { sync, restart, toggleSound, showHelp, hideHelp, view });
  sync();

  // Expose a small handle for local play-testing and screenshot checks.
  window.seasonbound = { game, sync };

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    tickFx(game, dt);
    renderer.draw(game, view, now);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

boot();
