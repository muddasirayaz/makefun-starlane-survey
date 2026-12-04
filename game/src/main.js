// Boot and the one loop for Starlane Survey. Input is read every
// frame, the world advances in fixed steps, and the renderer paints
// the map, the ship, the resource figures and the discovery log.
// Screens: title, play, paused, and the survey results.
//
// ?seed=N fixes the starfield. ?shot=start|play|scan|end stages that
// scene instead of running the loop, paints it several times so the
// canvas composites, then sets window.__shotReady for a screenshot.

import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_DISCOVERED, EVENT_LOST, EVENT_WON } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_SCAN, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const SHOT_PAINTS = 6;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off: the best survey then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, world.nearestUndiscovered());
    painted += 1;
    if (painted < SHOT_PAINTS) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function launch() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Survey launched. Fly to a marked site and scan it.');
  }

  function finish() {
    screen = SCREEN_OVER;
    if (world.state.ship.science > best) {
      best = world.state.ship.science;
      saveBest(best);
    }
    announce(world.state.won ? `Survey complete. Science ${world.state.ship.science}.` : `Survey ended. Science ${world.state.ship.science}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) launch();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Flying again.');
    }
    return actions;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = handleActions();
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { x: 0, y: 0, thrust: false, scan: false }, true);
      accumulator = 0;
    } else if (screen === SCREEN_PLAY) {
      const vector = input.thrustVector();
      const stepInput = { ...vector, scan: Boolean(actions & ACTION_SCAN) };
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        const events = world.step(STEP, stepInput, false);
        stepInput.scan = false;
        accumulator -= STEP;
        if (events & EVENT_DISCOVERED) {
          const lastLog = world.state.log[world.state.log.length - 1];
          announce(`Discovery logged. ${lastLog}`);
        }
        if (events & (EVENT_WON | EVENT_LOST)) finish();
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, world.nearestUndiscovered());
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Starlane Survey. Press Space or click to launch.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
