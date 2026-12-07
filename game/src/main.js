// Lantern League entry point: wires input, simulation, rendering and audio
// into the match loop, and handles title / pause / rematch flow.

import { VIEW } from './config.js';
import { makeRng } from './random.js';
import { Input } from './input.js';
import { MatchAudio } from './audio.js';
import { World } from './world.js';
import { Renderer } from './render.js';
import { parseShotRequest, stagedAim } from './shots.js';

const canvas = document.getElementById('game');
const statusLine = document.getElementById('status');
const shotRequest = parseShotRequest(window.location.search);
const rng = makeRng(shotRequest ? shotRequest.seed * 7919 : (Date.now() % 2147483647));
const audio = new MatchAudio();
const world = new World(rng, audio, (text) => { statusLine.textContent = text; });
const renderer = new Renderer(canvas);
const input = new Input(canvas, VIEW);

let paused = false;
let muted = false;
let lastTimestamp = performance.now();
let shotFrames = 0;

function fitCanvas() {
  renderer.resize();
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

if (shotRequest) {
  world.stageShot(shotRequest.name);
  const aim = stagedAim(shotRequest.name);
  input.mouse.x = aim.x;
  input.mouse.y = aim.y;
} else {
  statusLine.textContent = 'Lantern League. Press Enter to kick off.';
}

function handleFlowKeys() {
  if (input.wasPressed('m')) {
    audio.unlock();
    muted = audio.toggleMute();
  }
  if (world.mode === 'title') {
    if (input.wasPressed('1')) world.difficultyIndex = 0;
    if (input.wasPressed('2')) world.difficultyIndex = 1;
    if (input.wasPressed('3')) world.difficultyIndex = 2;
    if (input.wasPressed('enter') || input.wasPressed(' ') || input.clickPass) {
      audio.unlock();
      world.startMatch();
    }
    return;
  }
  if (world.mode === 'fulltime') {
    if (input.wasPressed('enter') || input.wasPressed('r') || input.clickPass) {
      audio.unlock();
      world.startMatch();
    }
    return;
  }
  if (input.wasPressed('p') || input.wasPressed('escape')) paused = !paused;
  if (input.wasPressed('r')) {
    paused = false;
    world.startMatch();
  }
}

function frame(timestamp) {
  const dt = Math.min(0.033, Math.max(0, (timestamp - lastTimestamp) / 1000));
  lastTimestamp = timestamp;

  if (!shotRequest) {
    handleFlowKeys();
    if (!paused) world.update(dt, input);
  } else {
    // Staged scenes still animate confetti and the crowd, but the match
    // state stays exactly as staged so screenshots are reproducible.
    world.updateConfetti(dt);
    world.crowdExcitement = Math.max(world.crowdExcitement, 0.7);
    shotFrames += 1;
    if (shotFrames === 12) window.__shotReady = true;
  }

  renderer.draw(world, input, paused, muted);
  input.endFrame();
  requestAnimationFrame(frame);
}

window.addEventListener('pointerdown', () => audio.unlock(), { once: true });
window.addEventListener('keydown', () => audio.unlock(), { once: true });
requestAnimationFrame(frame);
