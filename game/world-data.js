// Archipelago Courier world data: every count in the title lives here as real data.
// 14 island airstrips, 42 target rings (3 per island), 8 paint liveries.

export const ISLANDS = [
  { name: 'Tern Cay',       x: 0,     z: 0,     r: 620, peak: 90,  strip: 0.2,  hue: 96 },
  { name: 'Brass Atoll',    x: 2600,  z: -1800, r: 540, peak: 60,  strip: 1.1,  hue: 84 },
  { name: 'Mango Shoal',    x: -2400, z: -2600, r: 700, peak: 150, strip: -0.6, hue: 112 },
  { name: 'Kite Island',    x: 5200,  z: -4200, r: 580, peak: 120, strip: 0.7,  hue: 74 },
  { name: 'Saltpan Isle',   x: -5200, z: -5200, r: 760, peak: 210, strip: 1.5,  hue: 128 },
  { name: 'Coral Hook',     x: 1400,  z: -6800, r: 500, peak: 55,  strip: -1.2, hue: 88 },
  { name: 'Violet Reef',    x: 7600,  z: -1400, r: 660, peak: 180, strip: 0.4,  hue: 104 },
  { name: 'Pandan Bay',     x: -7800, z: -1600, r: 600, peak: 130, strip: 2.2,  hue: 118 },
  { name: 'Lantern Rock',   x: 4200,  z: 2600,  r: 520, peak: 240, strip: -0.3, hue: 68 },
  { name: 'Driftwood Cay',  x: -4200, z: 2400,  r: 640, peak: 95,  strip: 0.9,  hue: 92 },
  { name: 'Saffron Isle',   x: 900,   z: 5200,  r: 720, peak: 170, strip: 1.9,  hue: 80 },
  { name: 'Monsoon Point',  x: 8600,  z: -6800, r: 800, peak: 280, strip: -0.9, hue: 122 },
  { name: 'Quiet Lagoon',   x: -9000, z: -7600, r: 560, peak: 75,  strip: 0.1,  hue: 100 },
  { name: 'Far Beacon',     x: 200,   z: -11200, r: 840, peak: 320, strip: 1.3, hue: 108 },
];

export const LIVERIES = [
  { name: 'Sunpost Cream', body: '#f7ead2', stripe: '#d94f30', wing: '#f2c14e', tail: '#274c77' },
  { name: 'Lagoon Teal',   body: '#dff6f2', stripe: '#0e7c86', wing: '#37b8a5', tail: '#0b3b4f' },
  { name: 'Violet Dusk',   body: '#efe6ff', stripe: '#7b4bb7', wing: '#b388eb', tail: '#33204f' },
  { name: 'Coral Runner',  body: '#fff0e6', stripe: '#ff6b4a', wing: '#ffb703', tail: '#7f1d1d' },
  { name: 'Pandan Green',  body: '#eef7dc', stripe: '#4c956c', wing: '#a7c957', tail: '#1b4332' },
  { name: 'Midnight Mail', body: '#dbe7ff', stripe: '#274c77', wing: '#5b8e7d', tail: '#101d33' },
  { name: 'Saffron Post',  body: '#fff6d8', stripe: '#e09f3e', wing: '#f4d35e', tail: '#7c4a03' },
  { name: 'Rose Atoll',    body: '#ffe8ef', stripe: '#d64570', wing: '#f7a8b8', tail: '#5c164e' },
];

// Three rings arc away from each island toward its neighbour: 14 * 3 = 42.
export function buildRings() {
  const rings = [];
  for (let i = 0; i < ISLANDS.length; i++) {
    const a = ISLANDS[i];
    const b = ISLANDS[(i + 1) % ISLANDS.length];
    for (let k = 0; k < 3; k++) {
      const t = 0.22 + k * 0.24;
      rings.push({
        id: rings.length,
        x: a.x + (b.x - a.x) * t + Math.sin(i * 2.3 + k) * 260,
        z: a.z + (b.z - a.z) * t + Math.cos(i * 1.7 + k) * 260,
        y: 240 + ((i * 37 + k * 91) % 260),
        heading: Math.atan2(b.x - a.x, -(b.z - a.z)),
        radius: 62 - k * 7,
        island: a.name,
      });
    }
  }
  return rings;
}

export const MISSIONS = [
  { kind: 'cargo', label: 'Deliver the mail sacks', detail: 'Land gently on the marked strip to refuel and repair.' },
  { kind: 'rings', label: 'Thread the gold rings', detail: 'Each ring pays 100 and tops up a splash of fuel.' },
  { kind: 'tour', label: 'Archipelago tour', detail: 'Touch down on as many of the 14 strips as you can.' },
];

export function islandHeightAt(x, z) {
  let best = 0;
  for (const isl of ISLANDS) {
    const d = Math.hypot(x - isl.x, z - isl.z);
    if (d < isl.r) {
      const dome = Math.cos((d / isl.r) * Math.PI * 0.5);
      best = Math.max(best, isl.peak * dome * dome + 8);
    }
  }
  return best;
}

export function nearestStrip(x, z) {
  let best = null;
  for (const isl of ISLANDS) {
    const d = Math.hypot(x - isl.x, z - isl.z);
    if (!best || d < best.dist) best = { island: isl, dist: d };
  }
  return best;
}

// Is (x,z) on island's runway rectangle? Runway runs along isl.strip heading.
export function onRunway(isl, x, z) {
  const dx = x - isl.x, dz = z - isl.z;
  const along = dx * Math.sin(isl.strip) - dz * Math.cos(isl.strip);
  const across = dx * Math.cos(isl.strip) + dz * Math.sin(isl.strip);
  return Math.abs(along) < isl.r * 0.62 && Math.abs(across) < 34;
}
