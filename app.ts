/// <reference lib="dom" />

import { SkiAudio } from './audio.ts';
import {
  bridgeHalfWidth,
  type Cue,
  gateHalfWidth,
  gatesPerLevel,
  maxFrameTime,
  ringBonus,
  Run,
  sightDistance,
} from './course.ts';
import { GamepadControls } from './gamepad.ts';
import { save, saved, showResults } from './scores.ts';
import { touchTurn } from './steering.ts';
import { World } from './world.ts';

const element = (id: string) => document.getElementById(id)!;
const view = element('view3d');

function createWorld() {
  try {
    return new World(view);
  } catch (error) {
    element('loadMessage').textContent =
      'Could not start Snow Ride. Check that WebGL 2 is enabled and reload.';
    throw error;
  }
}

const world = createWorld();
const score = element('score');
const best = element('highScore');
const level = element('level');
const cue = element('cue');
const direction = element('direction');
const soundButton = element('soundButton');
const progress = element('progress');
const flags = Array.from({ length: gatesPerLevel }, () => document.createElement('i'));
progress.append(...flags);

type State = 'ready' | 'riding' | 'paused' | 'over';
let state: State = 'ready';
let run = new Run();
let highScore = Number.parseInt(saved('highScore'), 10) || 0;
let record = false;
let lastTime = performance.now();
let elapsed = 0;
let dirty = true;
best.textContent = String(highScore);

let muted = saved('muted') === 'true';
let context: AudioContext | undefined;
let audio: SkiAudio | undefined;
function enableSound() {
  if (muted) return;
  try {
    // Create/resume the context synchronously from a user gesture on mobile.
    if (!context) {
      context = new AudioContext();
      audio = new SkiAudio(context);
    }
    if (context.state !== 'running') void context.resume().catch(() => {});
  } catch {
    // Keep controls and scoring available even without Web Audio.
    soundButton.hidden = true;
  }
}

function soundIcon() {
  const action = muted ? 'Enable sound' : 'Mute sound';
  soundButton.classList.toggle('muted', muted);
  soundButton.setAttribute('aria-label', action);
  soundButton.title = action + ' (M)';
}

function toggleSound() {
  muted = !muted;
  save('muted', String(muted));
  enableSound();
  audio?.mute(muted);
  soundIcon();
}
soundIcon();

function play(event: Cue, side?: number) {
  if (!muted) audio?.play(event, side, run.landingForce, run.speed);
  if (event === 'land' && !world.reducedMotion.matches) void gamepads.land(run.landingForce);
  if (event === 'gift' || event === 'level' || event === 'ring') {
    cue.textContent = event === 'level' ? `Level ${run.level}` : event === 'ring' ? `+${ringBonus}` : '+10';
    cue.classList.toggle('gold', event === 'ring');
    cue.classList.remove('pop');
    // Allow successive pickups to retrigger the same animation.
    void cue.offsetWidth;
    cue.classList.add('pop');
  }
}

function updateHUD() {
  const value = run.score;
  if (score.textContent !== String(value)) score.textContent = String(value);
  if (value > highScore) {
    highScore = value;
    record = true;
    best.textContent = String(value);
    save('highScore', String(value));
  }
  if (progress.dataset.passed !== String(run.passed)) {
    level.textContent = String(run.level);
    progress.dataset.passed = String(run.passed);
    const passed = run.passed % gatesPerLevel;
    progress.setAttribute('aria-label', `${passed} of ${gatesPerLevel} gates`);
    flags.forEach((flag, i) => flag.classList.toggle('passed', i < passed));
  }
}

// Keep the next pair of flags legible against the hills and trees at a
// distance. As the gate fills the view only show a cue if it is off-screen.
function indicateGate() {
  const gate = run.gates[0];
  if (!gate || gate.s - run.player.s > sightDistance || (run.flight && run.player.s < run.flight.ringS)) {
    direction.hidden = true;
    return;
  }
  const ahead = gate.s - run.player.s;
  const dx = gate.x - run.player.x;
  const width = gate.jump?.bridge ? bridgeHalfWidth : gateHalfWidth;
  const outside = Math.abs(dx) > width + world.viewWidth(ahead) * 0.9;
  direction.hidden = !outside && ahead < 50;
  if (direction.hidden) return;
  direction.classList.toggle('jump', !!gate.jump);
  direction.classList.toggle('high', !!gate.jump?.high);
  direction.classList.toggle('bridge', !!gate.jump?.bridge);
  const { x, y } = world.projectGate(gate, ahead);
  const side = outside || Math.abs(x) > 0.9;
  const left = side ? (dx < 0 ? 24 : innerWidth - 24) : (1 + x) * innerWidth / 2;
  const top = side ? innerHeight * 0.42 : (1 - y) * innerHeight / 2 - 17;
  const opacity = Math.min(1, (sightDistance - ahead) / 50, outside ? 1 : (ahead - 50) / 32);
  const angle = side ? -90 * Math.sign(dx) : 0;
  direction.style.opacity = String(opacity);
  direction.style.transform = `translate(${left}px,${top}px) translate(-50%,-50%) rotate(${angle}deg)`;
}

const keys = new Set<string>();
const pointers = new Map<number, number>();

function setState(next: State) {
  document.body.dataset.state = state = next;
  lastTime = performance.now();
  dirty = true;
  if (next !== 'riding') {
    cue.classList.remove('pop');
    cue.textContent = '';
    keys.clear();
    pointers.clear();
    audio?.coastToStop();
  }
}

function start() {
  if (state === 'riding') return;
  enableSound();
  if (state === 'over') {
    run = new Run();
    record = false;
    world.reset();
  }
  updateHUD();
  setState('riding');
}

function pause() {
  if (state === 'riding') setState('paused');
  else if (state === 'paused') start();
}

for (const id of ['startButton', 'restartButton', 'resumeButton']) {
  element(id).addEventListener('click', start);
}
element('pauseButton').addEventListener('click', pause);
soundButton.addEventListener('click', toggleSound);

const directions = new Map([['arrowleft', -1], ['a', -1], ['arrowright', 1], ['d', 1]]);
document.addEventListener('keydown', (event) => {
  if (event.target instanceof HTMLInputElement || event.ctrlKey || event.altKey || event.metaKey) return;
  const key = event.key.toLowerCase();
  if (event.repeat) return;
  if (key === 'm') toggleSound();
  if (key === 'p' || key === 'escape') pause();
  if (key === ' ' || key === 'enter') {
    if (event.target instanceof HTMLButtonElement || event.target instanceof HTMLAnchorElement) return;
    event.preventDefault();
    start();
  }
  if (directions.has(key) && (state === 'ready' || state === 'riding')) {
    event.preventDefault();
    if (state === 'ready') start();
    else enableSound();
    keys.add(key);
  }
});
document.addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));

function pointerTurn(event: PointerEvent) {
  if (event.pointerType === 'mouse') return event.clientX < innerWidth / 2 ? -1 : 1;
  return touchTurn(event.clientX, innerWidth);
}
view.addEventListener('pointerdown', (event) => {
  if (event.button !== 0 || (state !== 'ready' && state !== 'riding')) return;
  if (state === 'ready') start();
  else enableSound();
  view.setPointerCapture(event.pointerId);
  pointers.set(event.pointerId, pointerTurn(event));
});
view.addEventListener('pointermove', (event) => {
  if (pointers.has(event.pointerId)) pointers.set(event.pointerId, pointerTurn(event));
});
function releasePointer(event: PointerEvent) {
  const held = pointers.delete(event.pointerId);
  if (held && event.type === 'pointerup' && context?.state === 'suspended') enableSound();
}
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
  view.addEventListener(type, releasePointer);
}

const gamepads = new GamepadControls();
let gamepadsAllowed = true;
addEventListener('gamepadconnected', () => {
  gamepadsAllowed = true;
});
function readControls() {
  let pads: (Gamepad | null)[] | undefined;
  if (gamepadsAllowed) {
    try {
      pads = navigator.getGamepads?.();
    } catch {
      // Embedding pages can disable the Gamepad API.
      gamepadsAllowed = false;
    }
  }
  let steering = 0;
  for (const key of keys) steering = directions.get(key) ?? 0;
  // Map preserves press order as fingers slide. The newest thumb steers
  // until it lifts, then the other thumb resumes at its current position.
  for (const turn of pointers.values()) steering = turn;
  return gamepads.read(pads ?? [], start, steering);
}

addEventListener('blur', () => {
  if (state === 'riding') setState('paused');
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (state === 'riding') setState('paused');
    if (context?.state === 'running') void context.suspend().catch(() => {});
  }
});
addEventListener('resize', () => {
  world.resize();
  dirty = true;
});

// A single loop owns the clock, including gamepad restart and pause. Never
// integrate a tab's entire background time or stack loops on rapid restarts.
function animate(now: number) {
  requestAnimationFrame(animate);
  const steering = readControls();
  if (!dirty && state !== 'ready' && state !== 'riding') return;
  const frameTime = Math.max(0, (now - lastTime) / 1000);
  if (state === 'ready' && !dirty && frameTime < 0.03) return;
  const dt = Math.min(maxFrameTime, frameTime);
  lastTime = now;
  if (state === 'riding') {
    world.adjustResolution(frameTime);
    run.advance(dt, steering, play);
    updateHUD();
    if (run.failure) {
      setState('over');
      element('failReason').textContent = run.failure;
      void showResults(run.score, run.level, record);
    } else if (!muted) audio?.ride(run, steering);
  }
  if (state === 'ready' || state === 'riding') elapsed += dt;
  world.draw(run, elapsed, dt, state === 'riding' ? steering : 0);
  if (state === 'riding') indicateGate();
  dirty = false;
}

document.body.dataset.state = state;
requestAnimationFrame(animate);
