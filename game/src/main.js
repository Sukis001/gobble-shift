// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer paints
// what is there. Screens: title, play, paused, caught, escaped.
//
// ?seed=N fixes the per-level PRNG seeds. ?shot=title|play|rescue|end (with &seed=N)
// stages a deterministic scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.

import { BTN_RESTART, BTN_START, STEP, VIEW_H, VIEW_W } from './config.js';
import { createWorld, EV_ALARM, EV_HURT, EV_LOSE, EV_PICKUP, EV_RESCUE, EV_TOSS, EV_WIN } from './world.js';
import {
  SCREEN_CAUGHT, SCREEN_ESCAPED, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE,
} from './world.js';
import { ACT_CONFIRM, ACT_PAUSE, ACT_RESTART, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25; // longest frame caught up on; a longer stall is dropped

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 20261129;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(seed);
const renderer = createRenderer(canvas);
const audio = createAudio();
world.resetGame();

function announce(message) {
  if (status) status.textContent = message;
}

function playEvents(events) {
  if (events & EV_PICKUP) audio.pickup();
  if (events & EV_TOSS) audio.toss();
  if (events & EV_RESCUE) audio.rescue();
  if (events & EV_ALARM) audio.alarm();
  if (events & EV_HURT) audio.hurt();
  if (events & EV_WIN) audio.win();
  if (events & EV_LOSE) audio.lose();
}

function inRect(click, r) {
  return click.x >= r.x && click.x <= r.x + r.w && click.y >= r.y && click.y <= r.y + r.h;
}

function runShot(name) {
  const screen = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, VIEW_W, VIEW_H);
  const { state } = world;
  let accumulator = 0;
  let last = performance.now();

  function startRun() {
    world.resetGame();
    state.screen = SCREEN_PLAY;
    announce('Playing. Sneak past the farmers, find the key, reach the exit.');
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;

    const actions = input.takeActions();
    const clicks = input.takeClicks();
    if (clicks.length) audio.unlock();

    if (state.screen === SCREEN_TITLE) {
      if ((actions & ACT_CONFIRM) || clicks.some((c) => inRect(c, BTN_START))) {
        audio.unlock();
        startRun();
      }
    } else if (state.screen === SCREEN_CAUGHT || state.screen === SCREEN_ESCAPED) {
      if ((actions & (ACT_RESTART | ACT_CONFIRM))
        || clicks.some((c) => inRect(c, BTN_RESTART))) {
        audio.unlock();
        startRun();
      }
    } else if (state.screen === SCREEN_PAUSED) {
      if (actions & (ACT_PAUSE | ACT_CONFIRM)) state.screen = SCREEN_PLAY;
    } else if (state.screen === SCREEN_PLAY) {
      if (actions & ACT_PAUSE) {
        state.screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (actions & ACT_RESTART) {
        world.loadLevel(state.levelIndex); // restart the level, keep score and lives
        announce('Level restarted.');
      }
    }

    if (state.screen === SCREEN_PLAY) {
      const move = input.move();
      let stepActions = actions & ~ACT_CONFIRM & ~ACT_PAUSE & ~ACT_RESTART;
      while (accumulator >= STEP && state.screen === SCREEN_PLAY) {
        const events = world.stepPlay(move, stepActions);
        stepActions = 0; // edge-triggered actions fire on the first step of the frame only
        playEvents(events);
        accumulator -= STEP;
        if (state.screen === SCREEN_CAUGHT) announce(`Caught! Final score ${state.score}. Press R to try again.`);
        if (state.screen === SCREEN_ESCAPED) announce(`Escaped! Final score ${state.score}. Press R to play again.`);
      }
    } else {
      accumulator = 0;
      state.tick += 1; // menu screens still animate (oven glow, cone sweeps stay frozen-safe)
    }
    renderer.draw(state, state.screen);
  }

  announce('Gobble Shift — the Great Turkey Escape. Press Enter or click Start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
