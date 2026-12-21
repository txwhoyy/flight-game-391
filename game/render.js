// Renderer: projected 3D archipelago, chase/cockpit aircraft, lit instruments and HUD.
import { ISLANDS, LIVERIES } from './world-data.js';
import { angleWrap } from './flight-model.js';

const PALETTES = {
  day:   { skyTop: '#2e7fc2', skyMid: '#79b7dd', skyLow: '#dff3fb', sea: '#14608f', seaFar: '#3d93c4', sun: '#fff3b0' },
  dusk:  { skyTop: '#3b3f7a', skyMid: '#c96f4a', skyLow: '#ffd9a0', sea: '#274b73', seaFar: '#7a6a8f', sun: '#ffb703' },
  dawn:  { skyTop: '#4a6fa5', skyMid: '#e8a2a2', skyLow: '#fff1d6', sea: '#2c6e8f', seaFar: '#6fa8bf', sun: '#ffe8a3' },
};

export function makeCamera(s, cockpit) {
  const back = cockpit ? 2 : 46, up = cockpit ? 4 : 15;
  return {
    x: s.x - Math.sin(s.heading) * back,
    y: s.y + up,
    z: s.z + Math.cos(s.heading) * back,
    heading: s.heading, pitch: s.pitch, roll: s.roll,
  };
}

function projector(ctx, cam) {
  const W = ctx.canvas.width, H = ctx.canvas.height, f = H * 0.92;
  const sinH = Math.sin(cam.heading), cosH = Math.cos(cam.heading);
  return (x, y, z) => {
    const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
    const cz = dx * sinH - dz * cosH;
    if (cz < 6) return null;
    const cx = dx * cosH + dz * sinH;
    let sx = W / 2 + (cx / cz) * f;
    let sy = H * 0.54 - ((dy + cz * Math.sin(cam.pitch) * 0.55) / cz) * f;
    // Bank the whole world a little against the aircraft roll.
    const a = -cam.roll * 0.55, ox = sx - W / 2, oy = sy - H * 0.54;
    sx = W / 2 + ox * Math.cos(a) - oy * Math.sin(a);
    sy = H * 0.54 + ox * Math.sin(a) + oy * Math.cos(a);
    return { x: sx, y: sy, z: cz, scale: f / cz };
  };
}

function poly(ctx, pts, fill, stroke) {
  if (pts.some((p) => !p)) return false;
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1.5; ctx.stroke(); }
  return true;
}

function discPoints(isl, radius, y, n = 26) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const wobble = 1 + 0.14 * Math.sin(a * 3 + isl.x * 0.01) + 0.08 * Math.cos(a * 5 + isl.z * 0.01);
    pts.push([isl.x + Math.cos(a) * radius * wobble, y, isl.z + Math.sin(a) * radius * wobble]);
  }
  return pts;
}

function drawIsland(ctx, P, isl, s) {
  const beach = discPoints(isl, isl.r, 2).map((p) => P(...p));
  poly(ctx, beach, '#ecd9a0');
  const green = discPoints(isl, isl.r * 0.88, 7).map((p) => P(...p));
  poly(ctx, green, `hsl(${isl.hue} 46% 34%)`);
  const inner = discPoints(isl, isl.r * 0.55, 12).map((p) => P(...p));
  poly(ctx, inner, `hsl(${isl.hue} 52% 40%)`);
  // Volcanic peak as shaded facets so terrain reads as land, not discs.
  const apex = P(isl.x, isl.peak + 14, isl.z);
  const rim = discPoints(isl, isl.r * 0.34, 16, 9);
  for (let i = 0; i < rim.length; i++) {
    const a = P(...rim[i]), b = P(...rim[(i + 1) % rim.length]);
    if (apex && a && b) poly(ctx, [a, b, apex], i % 2 ? `hsl(${isl.hue} 38% 30%)` : `hsl(${isl.hue} 44% 38%)`);
  }
  // Palm/forest speckle and a harbour village cluster.
  for (let i = 0; i < 26; i++) {
    const a = i * 2.399, rr = isl.r * (0.25 + ((i * 37) % 60) / 100);
    const p = P(isl.x + Math.cos(a) * rr, 16, isl.z + Math.sin(a) * rr);
    if (p && p.z < 9000) {
      ctx.fillStyle = 'rgba(18,74,38,.85)';
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.2, p.scale * 7), 0, 7); ctx.fill();
    }
  }
  for (let i = 0; i < 7; i++) {
    const p = P(isl.x + isl.r * 0.42 + (i % 3) * 46, 22, isl.z + isl.r * 0.3 + Math.floor(i / 3) * 46);
    if (p && p.z < 7000) {
      const w = Math.max(2, p.scale * 30);
      ctx.fillStyle = i % 2 ? '#f4ead5' : '#d96f4e';
      ctx.fillRect(p.x - w / 2, p.y - w * 0.7, w, w * 0.7);
      ctx.fillStyle = '#8a4b2a';
      ctx.beginPath(); ctx.moveTo(p.x - w * 0.6, p.y - w * 0.7); ctx.lineTo(p.x, p.y - w * 1.15); ctx.lineTo(p.x + w * 0.6, p.y - w * 0.7); ctx.fill();
    }
  }
  drawRunway(ctx, P, isl, s);
}

function drawRunway(ctx, P, isl, s) {
  const dirX = Math.sin(isl.strip), dirZ = -Math.cos(isl.strip);
  const sideX = Math.cos(isl.strip), sideZ = Math.sin(isl.strip);
  const L = isl.r * 0.62, W = 34;
  const corner = (a, b) => P(isl.x + dirX * a + sideX * b, 15, isl.z + dirZ * a + sideZ * b);
  poly(ctx, [corner(-L, -W), corner(L, -W), corner(L, W), corner(-L, W)], '#3c4148', '#f7f3e3');
  // Centreline dashes, thresholds and edge lights.
  for (let a = -L + 40; a < L - 20; a += 90) {
    poly(ctx, [corner(a, -3), corner(a + 44, -3), corner(a + 44, 3), corner(a, 3)], '#ffffff');
  }
  for (const end of [-L + 18, L - 18]) {
    for (let b = -24; b <= 24; b += 12) poly(ctx, [corner(end - 22, b - 4), corner(end + 22, b - 4), corner(end + 22, b + 4), corner(end - 22, b + 4)], '#ffffff');
  }
  const isTarget = ISLANDS[s.cargoTarget] === isl;
  for (let a = -L; a <= L; a += 110) {
    for (const b of [-W - 8, W + 8]) {
      const p = corner(a, b);
      if (p) { ctx.fillStyle = isTarget ? '#ffd166' : '#bfe9ff'; ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.4, p.scale * 4), 0, 7); ctx.fill(); }
    }
  }
  const label = P(isl.x, 60, isl.z);
  if (label && label.z < 6500) {
    ctx.font = `700 ${Math.max(11, Math.min(21, label.scale * 90))}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(4,30,48,.55)';
    const w = ctx.measureText(isl.name).width + 16;
    ctx.fillRect(label.x - w / 2, label.y - 22, w, 26);
    ctx.fillStyle = isTarget ? '#ffd166' : '#ffffff';
    ctx.fillText(isTarget ? `✉ ${isl.name}` : isl.name, label.x, label.y - 3);
  }
}

function drawRing(ctx, P, ring, s, t) {
  const hit = s.ringsHit.has(ring.id);
  const isNext = ring.id === s.nextRing && !hit;
  const pts = [];
  for (let i = 0; i <= 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    const side = Math.cos(a) * ring.radius, up = Math.sin(a) * ring.radius;
    pts.push(P(ring.x + Math.cos(ring.heading) * side, ring.y + up, ring.z + Math.sin(ring.heading) * side));
  }
  if (pts.some((p) => !p)) return;
  const depth = pts[0].z;
  if (depth > 12000) return;
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.strokeStyle = hit ? 'rgba(120,220,160,.35)' : isNext ? '#ffd166' : 'rgba(255,183,3,.78)';
  ctx.lineWidth = Math.max(2, Math.min(15, pts[0].scale * (isNext ? 15 : 10)));
  ctx.shadowColor = isNext ? '#ffb703' : 'transparent';
  ctx.shadowBlur = isNext ? 18 + Math.sin(t * 5) * 7 : 0;
  ctx.stroke();
  ctx.shadowBlur = 0;
  if (isNext) {
    const top = P(ring.x, ring.y + ring.radius + 260, ring.z);
    const mid = P(ring.x, ring.y, ring.z);
    if (top && mid) {
      ctx.strokeStyle = 'rgba(255,209,102,.55)'; ctx.lineWidth = 3;
      ctx.setLineDash([8, 8]); ctx.beginPath(); ctx.moveTo(mid.x, mid.y); ctx.lineTo(top.x, top.y); ctx.stroke(); ctx.setLineDash([]);
      ctx.font = '800 15px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#fff3b0';
      ctx.fillText(`NEXT RING ${Math.round(depth)} m`, top.x, Math.max(112, top.y - 8));
    }
  }
}

function drawClouds(ctx, P, s, pal) {
  for (let i = 0; i < 42; i++) {
    const x = ((i * 1733) % 22000) - 11000, z = ((i * 2917) % 22000) - 14000;
    const p = P(x, 780 + (i % 5) * 90, z);
    if (!p || p.z > 16000) continue;
    const w = Math.min(240, p.scale * 420);
    ctx.fillStyle = 'rgba(255,255,255,.82)';
    for (const [ox, oy, r] of [[-0.35, 0.05, 0.34], [0, -0.12, 0.46], [0.38, 0.04, 0.32]]) {
      ctx.beginPath(); ctx.ellipse(p.x + ox * w, p.y + oy * w, r * w, r * w * 0.42, 0, 0, 7); ctx.fill();
    }
  }
}

export function drawAircraft(ctx, s, liveryIdx, cockpit, t) {
  const W = ctx.canvas.width, H = ctx.canvas.height;
  const liv = LIVERIES[liveryIdx % LIVERIES.length];
  ctx.save();
  ctx.translate(W / 2, cockpit ? H * 0.86 : H * 0.68);
  ctx.rotate(s.roll * 0.82);
  const bob = Math.sin(t * 2.1) * 3;
  ctx.translate(0, bob - s.pitch * 46);
  if (cockpit) {
    // Nose and glareshield; the lit panel is drawn with the HUD.
    ctx.fillStyle = liv.body;
    ctx.beginPath(); ctx.ellipse(0, 150, 330, 120, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = liv.stripe; ctx.fillRect(-330, 96, 660, 16);
    ctx.fillStyle = 'rgba(20,24,32,.92)';
    ctx.beginPath(); ctx.ellipse(0, 210, 470, 150, 0, Math.PI, 0); ctx.fill();
    ctx.restore(); return;
  }
  const u = 1; // unit scale, aircraft drawn ~560px wide
  // Shadow-side wing, then lit wing, both with livery tips and aileron lines.
  for (const side of [-1, 1]) {
    const grad = ctx.createLinearGradient(0, 0, side * 290, 0);
    grad.addColorStop(0, liv.wing); grad.addColorStop(1, liv.stripe);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(side * 26 * u, -34); ctx.lineTo(side * 292, 22); ctx.lineTo(side * 300, 44);
    ctx.lineTo(side * 40, 26); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(20,30,45,.45)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(side * 150, -2); ctx.lineTo(side * 158, 34); ctx.stroke();
    // Strut down to the fuselage and a blinking nav light.
    ctx.strokeStyle = '#334155'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(side * 128, 18); ctx.lineTo(side * 30, 74); ctx.stroke();
    const blink = Math.sin(t * 6) > 0;
    ctx.fillStyle = side < 0 ? (blink ? '#ff3b30' : '#7f1d1d') : (blink ? '#30d158' : '#14532d');
    ctx.beginPath(); ctx.arc(side * 298, 34, 7, 0, 7); ctx.fill();
  }
  // Tailplane and a tall fin rising behind the cabin, drawn before the fuselage.
  ctx.fillStyle = liv.tail;
  ctx.beginPath(); ctx.moveTo(-124, 104); ctx.lineTo(124, 104); ctx.lineTo(98, 128); ctx.lineTo(-98, 128); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-10, 126); ctx.lineTo(2, -34); ctx.lineTo(34, -22); ctx.lineTo(30, 126); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(20,30,45,.45)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = liv.stripe;
  ctx.beginPath(); ctx.moveTo(4, -18); ctx.lineTo(33, -8); ctx.lineTo(32, 8); ctx.lineTo(6, -2); ctx.closePath(); ctx.fill();
  // Slender fuselage with cabin windows, cheatline, cargo pod and registration.
  const bodyGrad = ctx.createLinearGradient(-52, 0, 52, 0);
  bodyGrad.addColorStop(0, '#cbd5e1'); bodyGrad.addColorStop(0.45, liv.body); bodyGrad.addColorStop(1, '#94a3b8');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath(); ctx.ellipse(0, 30, 46, 112, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(20,30,45,.5)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = liv.stripe;
  ctx.beginPath(); ctx.ellipse(0, 62, 46, 14, 0, 0, Math.PI); ctx.fill();
  ctx.fillStyle = '#12324f';
  for (const wx of [-27, -9, 9, 27]) { ctx.beginPath(); ctx.ellipse(wx, -16, 7.5, 13, 0, 0, 7); ctx.fill(); }
  ctx.fillStyle = 'rgba(174,231,255,.9)';
  for (const wx of [-27, -9, 9, 27]) { ctx.beginPath(); ctx.ellipse(wx - 2, -21, 3.5, 6, 0, 0, 7); ctx.fill(); }
  ctx.fillStyle = '#475569';
  ctx.beginPath(); ctx.ellipse(0, 104, 34, 26, 0, 0, 7); ctx.fill();
  ctx.font = '800 15px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#17324a';
  ctx.fillText('AC-14', 0, 44);
  // Prop blur ahead of the nose, wheels when the gear is down.
  ctx.fillStyle = 'rgba(240,248,255,.28)';
  ctx.beginPath(); ctx.ellipse(0, -78, 96, 17, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(30,41,59,.55)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(0, -78, 96, 17, 0, 0, 7); ctx.stroke();
  if (s.gear) {
    ctx.strokeStyle = '#1f2937'; ctx.lineWidth = 6;
    for (const side of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(side * 34, 96); ctx.lineTo(side * 52, 138); ctx.stroke();
      ctx.fillStyle = '#111827'; ctx.beginPath(); ctx.ellipse(side * 54, 146, 15, 19, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#e5e7eb'; ctx.beginPath(); ctx.arc(side * 54, 146, 6, 0, 7); ctx.fill();
    }
  }
  ctx.restore();
}

function gauge(ctx, x, y, r, frac, label, colour) {
  ctx.fillStyle = '#0b1c2c'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  ctx.strokeStyle = '#ffd682'; ctx.lineWidth = 2; ctx.stroke();
  ctx.strokeStyle = colour; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(x, y, r - 7, Math.PI * 0.75, Math.PI * 0.75 + Math.max(0, Math.min(1, frac)) * Math.PI * 1.5); ctx.stroke();
  ctx.fillStyle = '#fff8e6'; ctx.font = '800 11px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(label, x, y + r + 14);
}

function drawHud(ctx, s, liveryIdx, cockpit) {
  const W = ctx.canvas.width, H = ctx.canvas.height;
  const knots = Math.round(s.speed * 1.94), feet = Math.max(0, Math.round(s.y * 3.28));
  const hdg = Math.round(((s.heading * 180 / Math.PI) % 360 + 360) % 360);
  ctx.textAlign = 'center';
  ctx.lineWidth = 1.5;
  // Compass strip across the top.
  ctx.fillStyle = 'rgba(4,26,42,.66)'; ctx.fillRect(W / 2 - 250, 14, 500, 44);
  ctx.strokeStyle = 'rgba(255,214,130,.8)'; ctx.strokeRect(W / 2 - 250, 14, 500, 44);
  for (let d = -60; d <= 60; d += 15) {
    const val = ((hdg + d) % 360 + 360) % 360;
    const x = W / 2 + d * 4;
    ctx.fillStyle = d === 0 ? '#ffd166' : '#d9ecf7';
    ctx.font = d === 0 ? '800 19px system-ui, sans-serif' : '700 13px system-ui, sans-serif';
    ctx.fillText(val === 0 ? 'N' : val === 90 ? 'E' : val === 180 ? 'S' : val === 270 ? 'W' : String(val).padStart(3, '0'), x, 42);
  }
  ctx.fillStyle = '#ffd166'; ctx.beginPath();
  ctx.moveTo(W / 2 - 8, 58); ctx.lineTo(W / 2 + 8, 58); ctx.lineTo(W / 2, 70); ctx.fill();
  ctx.font = '800 17px system-ui, sans-serif'; ctx.fillStyle = '#ffffff';
  ctx.fillText(`HDG ${String(hdg).padStart(3, '0')}°`, W / 2, 92);
  // Speed and altitude tapes.
  for (const [x, title, value, unit] of [[86, 'SPD', knots, 'kt'], [W - 86, 'ALT', feet, 'ft']]) {
    ctx.fillStyle = 'rgba(4,26,42,.66)'; ctx.fillRect(x - 58, 150, 116, 240);
    ctx.strokeStyle = 'rgba(255,214,130,.8)'; ctx.strokeRect(x - 58, 150, 116, 240);
    ctx.fillStyle = '#aee7ff'; ctx.font = '800 15px system-ui, sans-serif'; ctx.fillText(title, x, 174);
    for (let i = -2; i <= 2; i++) {
      const v = title === 'SPD' ? knots + i * 20 : feet + i * 200;
      ctx.fillStyle = i === 0 ? '#ffd166' : 'rgba(217,236,247,.75)';
      ctx.font = i === 0 ? '800 21px system-ui, sans-serif' : '700 14px system-ui, sans-serif';
      if (v >= 0) ctx.fillText(String(v), x, 262 - i * 36);
    }
    ctx.fillStyle = '#ffffff'; ctx.font = '800 16px system-ui, sans-serif';
    ctx.fillText(`${value} ${unit}`, x, 374);
  }
  // Mission / score plate.
  const target = ISLANDS[s.cargoTarget];
  ctx.fillStyle = 'rgba(4,26,42,.66)'; ctx.fillRect(18, 14, 356, 92);
  ctx.strokeStyle = 'rgba(255,214,130,.8)'; ctx.strokeRect(18, 14, 356, 92);
  ctx.textAlign = 'left'; ctx.fillStyle = '#ffd166'; ctx.font = '800 17px system-ui, sans-serif';
  ctx.fillText(`✉ MAIL → ${target.name}`, 34, 42);
  ctx.fillStyle = '#ffffff'; ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText(`Rings ${s.ringsHit.size}/42 · Strips ${s.stripsVisited.size}/14 · Score ${s.score}`, 34, 68);
  ctx.fillText(`Livery ${liveryIdx + 1}/8 ${LIVERIES[liveryIdx].name}${s.flaps ? ' · FLAPS' : ''}${s.gear ? ' · GEAR' : ''}`, 34, 92);
  // Lit instrument panel along the bottom.
  const panelY = H - 104;
  ctx.fillStyle = 'rgba(7,22,36,.88)'; ctx.fillRect(0, panelY, W, H - panelY);
  ctx.fillStyle = '#ffd682'; ctx.fillRect(0, panelY, W, 3);
  // Artificial horizon.
  const hx = W / 2, hy = panelY + 46;
  ctx.save(); ctx.beginPath(); ctx.arc(hx, hy, 36, 0, 7); ctx.clip();
  ctx.translate(hx, hy); ctx.rotate(-s.roll); ctx.translate(0, s.pitch * 70);
  ctx.fillStyle = '#3d93c4'; ctx.fillRect(-60, -90, 120, 90);
  ctx.fillStyle = '#8a5a33'; ctx.fillRect(-60, 0, 120, 90);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(-60, -1.5, 120, 3);
  ctx.restore();
  ctx.strokeStyle = '#ffd682'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(hx, hy, 36, 0, 7); ctx.stroke();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(hx - 26, hy); ctx.lineTo(hx - 8, hy); ctx.lineTo(hx, hy + 7); ctx.lineTo(hx + 8, hy); ctx.lineTo(hx + 26, hy); ctx.stroke();
  ctx.fillStyle = '#fff8e6'; ctx.font = '800 11px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('ATTITUDE', hx, hy + 52);
  gauge(ctx, hx - 140, hy, 32, s.throttle, 'THROTTLE', '#7ee787');
  gauge(ctx, hx + 140, hy, 32, s.fuel / 100, 'FUEL', s.fuel < 22 ? '#ff6b4a' : '#ffd166');
  gauge(ctx, hx - 246, hy, 32, 1 - s.damage / 100, 'HULL', s.damage > 60 ? '#ff6b4a' : '#aee7ff');
  gauge(ctx, hx + 246, hy, 32, Math.min(1, Math.abs(s.vy || 0) / 24), 'V/S', '#f7a8b8');
  drawMinimap(ctx, s, panelY);
  if (s.stalled) {
    ctx.fillStyle = '#ff3b30'; ctx.font = '900 30px system-ui, sans-serif';
    ctx.fillText('STALL — NOSE DOWN, ADD POWER', W / 2, 150);
  }
  if (s.fuel < 18 && !s.landed) {
    ctx.fillStyle = '#ffb703'; ctx.font = '900 22px system-ui, sans-serif';
    ctx.fillText('LOW FUEL — LAND ON A STRIP TO REFUEL', W / 2, 184);
  }
}

function drawMinimap(ctx, s, panelY) {
  const x0 = ctx.canvas.width - 196, y0 = 404, w = 178, h = 178;
  ctx.fillStyle = 'rgba(6,42,66,.78)'; ctx.fillRect(x0, y0, w, h);
  ctx.strokeStyle = 'rgba(255,214,130,.85)'; ctx.strokeRect(x0, y0, w, h);
  const map = (x, z) => [x0 + w / 2 + x * 0.0082, y0 + h / 2 + z * 0.0082];
  for (let i = 0; i < ISLANDS.length; i++) {
    const isl = ISLANDS[i], [mx, my] = map(isl.x, isl.z);
    ctx.fillStyle = i === s.cargoTarget ? '#ffd166' : s.stripsVisited.has(i) ? '#7ee787' : '#a7c957';
    ctx.beginPath(); ctx.arc(mx, my, Math.max(3, isl.r * 0.0082), 0, 7); ctx.fill();
  }
  const ring = s.rings[s.nextRing];
  if (ring) { const [rx, ry] = map(ring.x, ring.z); ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(rx, ry, 6, 0, 7); ctx.stroke(); }
  const [px, py] = map(s.x, s.z);
  ctx.save(); ctx.translate(px, py); ctx.rotate(s.heading);
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(6, 7); ctx.lineTo(0, 3); ctx.lineTo(-6, 7); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#d9ecf7'; ctx.font = '800 11px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('14 STRIPS', x0 + w / 2, y0 + h - 7);
}

export function drawScene(ctx, s, view) {
  const W = ctx.canvas.width, H = ctx.canvas.height;
  const pal = PALETTES[view.palette] || PALETTES.day;
  const cam = makeCamera(s, view.cockpit);
  const P = projector(ctx, cam);
  const sky = ctx.createLinearGradient(0, 0, 0, H * 0.62);
  sky.addColorStop(0, pal.skyTop); sky.addColorStop(0.62, pal.skyMid); sky.addColorStop(1, pal.skyLow);
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  // Sun with a soft halo, placed by heading so turns move it honestly.
  const sunA = angleWrap(2.25 - s.heading);
  if (Math.abs(sunA) < 1.25) {
    const sx = W / 2 + Math.tan(sunA) * H * 0.92, sy = H * (view.palette === 'day' ? 0.16 : 0.34);
    const halo = ctx.createRadialGradient(sx, sy, 8, sx, sy, 150);
    halo.addColorStop(0, pal.sun); halo.addColorStop(0.25, 'rgba(255,240,180,.75)'); halo.addColorStop(1, 'rgba(255,240,180,0)');
    ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(sx, sy, 150, 0, 7); ctx.fill();
    ctx.fillStyle = pal.sun; ctx.beginPath(); ctx.arc(sx, sy, 34, 0, 7); ctx.fill();
  }
  // Ocean: horizon band plus projected swell lines that stream past.
  const sea = ctx.createLinearGradient(0, H * 0.4, 0, H);
  sea.addColorStop(0, pal.seaFar); sea.addColorStop(1, pal.sea);
  ctx.fillStyle = sea;
  const horizonY = H * 0.54 + Math.sin(s.pitch) * H * 0.5;
  ctx.fillRect(0, Math.max(0, horizonY - 4), W, H);
  // Short foam dashes on a world grid, so the sea streams past without streaks.
  ctx.strokeStyle = 'rgba(255,255,255,.34)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
  for (let gx = -6; gx <= 6; gx++) {
    for (let gz = -8; gz <= 2; gz++) {
      const wx = Math.round(s.x / 900 + gx) * 900 + ((gx * 37 + gz * 91) % 300);
      const wz = Math.round(s.z / 900 + gz) * 900 + ((gx * 53 + gz * 29) % 300);
      const a = P(wx, 0, wz), b = P(wx + 130, 0, wz);
      if (a && b && a.z < 9000) { ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
    }
  }
  drawClouds(ctx, P, s, pal);
  // Islands and rings far-to-near so nearer land overlaps honestly.
  const sorted = [...ISLANDS].sort((a, b) => Math.hypot(s.x - b.x, s.z - b.z) - Math.hypot(s.x - a.x, s.z - a.z));
  for (const isl of sorted) if (Math.hypot(s.x - isl.x, s.z - isl.z) < 17000) drawIsland(ctx, P, isl, s);
  const rings = [...s.rings].sort((a, b) => Math.hypot(s.x - b.x, s.z - b.z) - Math.hypot(s.x - a.x, s.z - a.z));
  for (const ring of rings) drawRing(ctx, P, ring, s, s.time);
  // Exhaust puffs.
  for (const p of s.puffs) {
    const q = P(p.x, p.y, p.z);
    if (q) { ctx.fillStyle = `rgba(255,255,255,${0.34 - p.age * 0.18})`; ctx.beginPath(); ctx.arc(q.x, q.y, 5 + p.age * 22, 0, 7); ctx.fill(); }
  }
  drawAircraft(ctx, s, view.livery, view.cockpit, s.time);
  drawHud(ctx, s, view.livery, view.cockpit);
}
