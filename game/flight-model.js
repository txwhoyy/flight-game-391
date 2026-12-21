// Flight model: throttle, bank, pitch, fuel, damage, rings and runway landings.
import { ISLANDS, buildRings, islandHeightAt, onRunway } from './world-data.js';

export function newFlight() {
  return {
    x: 0, y: 320, z: 1500, heading: 0.12, pitch: 0.02, roll: 0,
    speed: 68, throttle: 0.72, fuel: 100, damage: 0, score: 0,
    rings: buildRings(), ringsHit: new Set(), nextRing: 0,
    cargoTarget: 1, stripsVisited: new Set([0]), landed: false,
    gear: true, flaps: false, stalled: false, crashed: false,
    message: '', messageUntil: 0, puffs: [], time: 0,
  };
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export function angleWrap(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function stepFlight(s, input, dt) {
  if (s.crashed) return;
  s.time += dt;
  // Controls answer at every speed; authority fades only near the stall.
  const authority = clamp(s.speed / 55, 0.35, 1.15);
  s.roll += (input.roll * 0.95 - s.roll) * Math.min(1, dt * 3.2);
  s.pitch = clamp(s.pitch + input.pitch * dt * 0.55 * authority, -0.62, 0.58);
  if (!input.pitch) s.pitch += (0.01 - s.pitch) * dt * 0.7;
  s.heading = angleWrap(s.heading + Math.sin(s.roll) * dt * 0.62 * authority);
  s.throttle = clamp(s.throttle + input.throttle * dt * 0.55, 0, 1);

  // Energy: throttle pushes, climbing and drag bleed, diving pays back.
  const target = 18 + s.throttle * 105 - Math.sin(s.pitch) * 46 - (s.flaps ? 9 : 0) - (s.gear ? 4 : 0);
  s.speed += (target - s.speed) * Math.min(1, dt * 0.55);
  s.stalled = s.speed < 34 && !s.landed;
  if (s.stalled) s.pitch = Math.max(-0.5, s.pitch - dt * 0.8);

  const vx = Math.sin(s.heading) * Math.cos(s.pitch) * s.speed;
  const vz = -Math.cos(s.heading) * Math.cos(s.pitch) * s.speed;
  const vy = Math.sin(s.pitch) * s.speed - (s.stalled ? 16 : 2.2) + (s.flaps ? 2.4 : 0);
  s.x += vx * dt; s.z += vz * dt; s.y += vy * dt;
  s.vy = vy;
  if (s.throttle > 0.03 && !s.landed) s.fuel = Math.max(0, s.fuel - dt * (0.55 + s.throttle * 1.15));
  if (s.fuel <= 0) s.throttle = Math.max(0, s.throttle - dt * 0.4);

  // Exhaust puffs trail the courier plane.
  if (Math.random() < dt * 22) s.puffs.push({ x: s.x, y: s.y - 2, z: s.z, age: 0 });
  for (const p of s.puffs) p.age += dt;
  s.puffs = s.puffs.filter((p) => p.age < 1.6);

  checkRings(s);
  checkGround(s, dt);
}

function say(s, text) { s.message = text; s.messageUntil = s.time + 3.2; }

function checkRings(s) {
  for (const ring of s.rings) {
    if (s.ringsHit.has(ring.id)) continue;
    const d = Math.hypot(s.x - ring.x, s.y - ring.y, s.z - ring.z);
    if (d < ring.radius) {
      s.ringsHit.add(ring.id);
      s.score += 100;
      s.fuel = Math.min(100, s.fuel + 4);
      say(s, `Ring ${s.ringsHit.size}/42 — +100, splash of fuel`);
      if (s.ringsHit.size === s.rings.length) { s.score += 2000; say(s, 'All 42 rings threaded! +2000'); }
    }
  }
  const open = s.rings.filter((r) => !s.ringsHit.has(r.id));
  if (open.length) {
    open.sort((a, b) => Math.hypot(s.x - a.x, s.z - a.z) - Math.hypot(s.x - b.x, s.z - b.z));
    s.nextRing = open[0].id;
  }
}

function checkGround(s, dt) {
  const ground = islandHeightAt(s.x, s.z);
  const strip = ISLANDS.find((isl) => onRunway(isl, s.x, s.z));
  const floorY = strip ? 14 : Math.max(0, ground);
  if (s.y > floorY + 6) { s.landed = false; return; }

  const aligned = strip && Math.abs(angleWrap(s.heading - strip.strip)) < 0.35;
  const gentle = s.vy > -9 && Math.abs(s.roll) < 0.3 && s.speed < 78;
  if (strip && aligned && gentle && s.gear) {
    if (!s.landed) {
      s.landed = true;
      const first = !s.stripsVisited.has(ISLANDS.indexOf(strip));
      s.stripsVisited.add(ISLANDS.indexOf(strip));
      s.fuel = 100; s.damage = Math.max(0, s.damage - 45);
      let gain = first ? 250 : 60;
      if (ISLANDS.indexOf(strip) === s.cargoTarget) {
        gain += 500;
        s.cargoTarget = (s.cargoTarget + 3) % ISLANDS.length;
        say(s, `Mail delivered at ${strip.name}! +${gain} — refuelled, repaired`);
      } else {
        say(s, `Touchdown at ${strip.name} (${s.stripsVisited.size}/14 strips) +${gain}`);
      }
      s.score += gain;
    }
    s.y = floorY + 6;
    s.pitch += (0 - s.pitch) * dt * 4;
    s.speed = Math.max(0, s.speed - dt * (s.throttle > 0.6 ? -26 : 30));
    if (s.speed > 46 && s.throttle > 0.75) { s.landed = false; s.y += 4; say(s, 'Rolling — airborne again'); }
    return;
  }
  if (s.y <= floorY + 5) {
    const hard = s.vy < -13 || Math.abs(s.roll) > 0.55 || s.speed > 95;
    s.damage = Math.min(100, s.damage + (hard ? 55 : 22));
    if (s.damage >= 100 || hard && s.vy < -24) {
      s.crashed = true;
      say(s, 'Crashed — press R to fly the route again');
    } else {
      say(s, strip ? 'Rough arrival — line up with the strip, gear down' : 'Scraped the terrain — hull damaged');
      s.y = floorY + 26; s.pitch = Math.max(s.pitch, 0.12); s.speed *= 0.82;
    }
  }
}

export function resetFlight(s) {
  const fresh = newFlight();
  Object.assign(s, fresh);
  say(s, 'Back over Tern Cay — 14 strips, 42 rings, one mail sack');
}
