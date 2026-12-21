// Archipelago Courier entry: input, game loop, camera/livery switching, engine sound.
import { newFlight, stepFlight, resetFlight } from './flight-model.js';
import { drawScene } from './render.js';
import { ISLANDS } from './world-data.js';

const canvas = document.getElementById('sky');
const ctx = canvas.getContext('2d');
const titleCard = document.getElementById('title-card');
const toast = document.getElementById('toast');
const params = new URLSearchParams(location.search);

const state = newFlight();
const view = { cockpit: false, livery: 0, palette: 'day' };
const keys = new Set();
let started = false;
let audio = null;

function toastSay(text) { toast.textContent = text; }

// Deterministic screenshot scenes: real renders of this same game code, posed in flight.
function poseScene(n) {
  started = true;
  titleCard.classList.add('hidden');
  if (n === 1) { // Cover: chase view, ring ahead, Tern Cay runway beyond.
    Object.assign(state, { x: -180, y: 360, z: 1750, heading: 0.08, pitch: 0.02, roll: -0.12, speed: 74, throttle: 0.78, fuel: 86, score: 700 });
    state.ringsHit = new Set([0, 1, 2, 3, 4, 5, 6]); state.nextRing = 7;
    state.rings[7] = { ...state.rings[7], x: -60, y: 372, z: 1080, heading: 0.08, radius: 66 };
    state.rings[8] = { ...state.rings[8], x: 60, y: 400, z: 260, heading: 0.08, radius: 60 };
    view.livery = 0; view.palette = 'day'; view.cockpit = false;
  } else if (n === 2) { // Cockpit over the archipelago, instruments lit.
    Object.assign(state, { x: 900, y: 560, z: -500, heading: 0.55, pitch: -0.02, roll: 0.18, speed: 88, throttle: 0.84, fuel: 64, score: 1450, cargoTarget: 3 });
    state.ringsHit = new Set([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    state.rings[12] = { ...state.rings[12], x: 1750, y: 540, z: -1750, heading: 0.55 };
    state.nextRing = 12;
    view.livery = 1; view.palette = 'day'; view.cockpit = true;
  } else if (n === 3) { // Low final approach to Brass Atoll strip, gear and flaps.
    const isl = ISLANDS[1];
    Object.assign(state, {
      x: isl.x - Math.sin(isl.strip) * 1750, z: isl.z + Math.cos(isl.strip) * 1750,
      y: 270, heading: isl.strip, pitch: -0.05, roll: 0.03, speed: 52, throttle: 0.42,
      fuel: 38, damage: 18, score: 2300, cargoTarget: 1, gear: true, flaps: true,
    });
    state.ringsHit = new Set(Array.from({ length: 19 }, (_, i) => i));
    view.livery = 3; view.palette = 'dawn'; view.cockpit = false;
  } else if (n === 4) { // Dusk bank over Violet Reef in the violet livery.
    Object.assign(state, { x: 6100, y: 640, z: 350, heading: -0.5, pitch: 0.05, roll: -0.48, speed: 96, throttle: 0.9, fuel: 72, score: 3100, cargoTarget: 6 });
    state.ringsHit = new Set(Array.from({ length: 27 }, (_, i) => i));
    state.rings[27] = { ...state.rings[27], x: 5650, y: 660, z: -650, heading: -0.5 };
    state.nextRing = 27;
    view.livery = 2; view.palette = 'dusk'; view.cockpit = false;
  }
  state.time = 12.4;
  drawScene(ctx, state, view);
}

function startAudio() {
  if (audio) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ac = new AC();
    const osc = ac.createOscillator(); osc.type = 'sawtooth'; osc.frequency.value = 72;
    const gain = ac.createGain(); gain.gain.value = 0.035;
    const filter = ac.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 420;
    osc.connect(filter).connect(gain).connect(ac.destination);
    osc.start();
    audio = { ac, osc, gain, muted: false };
  } catch { audio = null; }
}

function begin() {
  started = true;
  titleCard.classList.add('hidden');
  startAudio();
  toastSay('Mail aboard — thread a gold ring or land at Brass Atoll');
}

document.getElementById('start-button').addEventListener('click', begin);
addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  keys.add(k);
  if (!started && (k === ' ' || k === 'enter')) begin();
  if (k === 'c') { view.cockpit = !view.cockpit; toastSay(view.cockpit ? 'Cockpit view' : 'Chase view'); }
  if (k === 'l') { view.livery = (view.livery + 1) % 8; toastSay(`Livery ${view.livery + 1}/8`); }
  if (k === 'f') { state.flaps = !state.flaps; toastSay(state.flaps ? 'Flaps down' : 'Flaps up'); }
  if (k === 'g') { state.gear = !state.gear; toastSay(state.gear ? 'Gear down' : 'Gear up'); }
  if (k === 'r') { resetFlight(state); toastSay(state.message); }
  if (k === 'm' && audio) { audio.muted = !audio.muted; audio.gain.gain.value = audio.muted ? 0 : 0.035; }
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
});
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));

// Mouse steering: drag to bank and pitch, wheel for throttle.
let drag = null;
canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY }; if (!started) begin(); });
addEventListener('pointerup', () => { drag = null; });
addEventListener('pointermove', (e) => {
  if (!drag) return;
  state.roll = Math.max(-1, Math.min(1, (e.clientX - drag.x) / 160));
  state.pitch = Math.max(-0.6, Math.min(0.55, (drag.y - e.clientY) / 240));
});
canvas.addEventListener('wheel', (e) => {
  state.throttle = Math.max(0, Math.min(1, state.throttle - Math.sign(e.deltaY) * 0.06));
}, { passive: true });

function readInput() {
  return {
    roll: (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0) || (drag ? state.roll : 0),
    pitch: (keys.has('arrowup') ? 1 : 0) - (keys.has('arrowdown') ? 1 : 0),
    throttle: (keys.has('w') ? 1 : 0) - (keys.has('s') ? 1 : 0),
  };
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (started) {
    stepFlight(state, readInput(), dt);
    if (state.message && state.time < state.messageUntil) toastSay(state.message);
    else if (toast.textContent === state.message) toastSay('');
    if (audio && !audio.muted) audio.osc.frequency.value = 52 + state.throttle * 74 + state.speed * 0.12;
  } else {
    state.time += dt; // gentle idle drift behind the title card
    state.roll = Math.sin(state.time * 0.4) * 0.12;
  }
  drawScene(ctx, state, view);
  requestAnimationFrame(frame);
}

const scene = Number(params.get('scene') || 0);
if (scene >= 1 && scene <= 4) poseScene(scene);
else requestAnimationFrame(frame);
