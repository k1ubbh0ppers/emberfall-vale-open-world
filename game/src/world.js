// Emberfall Vale world data: one hand-laid valley town, generated once from a
// fixed seed so every visit (and every screenshot) shows the same place.
// The valley is 4400 x 3400 world units. A river bends down the east side,
// crossed by two stone bridges; six districts sit around a road network.

import { makeRng, clamp, dist, distanceToPolyline, pointInEllipse, pointInRect } from './util.js';

export const WORLD_W = 4400;
export const WORLD_H = 3400;

export const DISTRICTS = [
  { id: 'market', name: 'Old Market', x: 760, y: 1320, r: 470, tint: '#e8b36a', blurb: 'Stalls, spice smoke and the courier board.' },
  { id: 'plaza', name: 'Clocktower Plaza', x: 1580, y: 940, r: 520, tint: '#d98e6a', blurb: 'The town heart, under the amber clock.' },
  { id: 'port', name: 'River Port', x: 2520, y: 2160, r: 500, tint: '#7fb3b0', blurb: 'Cranes, crates and the ferry jetty.' },
  { id: 'terraces', name: 'Terraced Hills', x: 920, y: 2620, r: 560, tint: '#9dbb6a', blurb: 'Vine steps and farm lanes to the south-west.' },
  { id: 'pinewood', name: 'Pinewood', x: 3620, y: 760, r: 560, tint: '#5f8f6e', blurb: 'Tall pines, a sawmill and quiet cabins.' },
  { id: 'lighthouse', name: 'Lighthouse Point', x: 3860, y: 2720, r: 520, tint: '#8fa3c7', blurb: 'The striped beacon over Mirror Lake.' },
];

export const LANDMARKS = [
  { id: 'clocktower', name: 'Amber Clocktower', kind: 'clocktower', x: 1580, y: 820, icon: 'T', blurb: 'Its amber face glows from dusk to dawn.' },
  { id: 'fountain', name: 'Fountain Square', kind: 'fountain', x: 1580, y: 1080, icon: 'F', blurb: 'Coin-bright water and festival bunting.' },
  { id: 'lighthouse', name: 'Ember Lighthouse', kind: 'lighthouse', x: 3980, y: 2600, icon: 'L', blurb: 'Guides lake boats home through the fog.' },
  { id: 'ferris', name: 'Harbour Ferris Wheel', kind: 'ferris', x: 3300, y: 1980, icon: 'W', blurb: 'Slow cabins over the east bank fairground.' },
  { id: 'waterwheel', name: 'Mill Waterwheel', kind: 'waterwheel', x: 2620, y: 1560, icon: 'M', blurb: 'Turns the flour mill on the river bend.' },
  { id: 'observatory', name: 'Starwatch Observatory', kind: 'observatory', x: 620, y: 430, icon: 'O', blurb: 'A brass dome on the north-west hill.' },
  { id: 'station', name: 'Vale Railway Station', kind: 'station', x: 1980, y: 2820, icon: 'S', blurb: 'Two trains a day, always smelling of pine.' },
  { id: 'marketHall', name: 'Old Market Hall', kind: 'hall', x: 760, y: 1180, icon: 'H', blurb: 'Arched roof, forty stalls, one famous cat.' },
  { id: 'jetty', name: 'Ferry Jetty', kind: 'jetty', x: 2760, y: 2240, icon: 'J', blurb: 'Row across when the bridges feel far.' },
  { id: 'windmill', name: 'Terrace Windmill', kind: 'windmill', x: 560, y: 2400, icon: 'V', blurb: 'Sails creak over the vine terraces.' },
];

export function landmarkById(id) {
  return LANDMARKS.find((l) => l.id === id) || null;
}

export function districtAt(x, y) {
  let best = null;
  let bestD = Infinity;
  for (const d of DISTRICTS) {
    const dd = dist(x, y, d.x, d.y) - d.r;
    if (dd < bestD) {
      bestD = dd;
      best = d;
    }
  }
  return best;
}

// The river: a bending spine down the east side of the valley.
export const RIVER_POINTS = [
  { x: 2960, y: -80 }, { x: 2880, y: 420 }, { x: 2980, y: 900 },
  { x: 2860, y: 1400 }, { x: 2940, y: 1900 }, { x: 2820, y: 2400 },
  { x: 2920, y: 2900 }, { x: 3060, y: 3480 },
];
export const RIVER_HALF = 132;

export const LAKE = { x: 3560, y: 3020, rx: 620, ry: 300 };
export const POND = { x: 1120, y: 560, rx: 260, ry: 150 };

export const BRIDGES = [
  { id: 'northBridge', name: 'North Stone Bridge', x: 2945, y: 940, w: 430, h: 118 },
  { id: 'southBridge', name: 'South Stone Bridge', x: 2845, y: 2420, w: 430, h: 118 },
];

export function riverCentreX(y) {
  for (let i = 0; i < RIVER_POINTS.length - 1; i++) {
    const a = RIVER_POINTS[i];
    const b = RIVER_POINTS[i + 1];
    if (y >= a.y && y <= b.y) {
      const t = (y - a.y) / (b.y - a.y || 1);
      return a.x + (b.x - a.x) * t;
    }
  }
  return RIVER_POINTS[RIVER_POINTS.length - 1].x;
}

export function onBridge(x, y) {
  return BRIDGES.some((b) => x >= b.x - b.w / 2 && x <= b.x + b.w / 2 && y >= b.y - b.h / 2 && y <= b.y + b.h / 2);
}

export function inWater(x, y) {
  if (Math.abs(x - riverCentreX(y)) < RIVER_HALF) return true;
  if (pointInEllipse(x, y, LAKE)) return true;
  if (pointInEllipse(x, y, POND)) return true;
  return false;
}

// Roads: named polylines with a carriageway width. Paths are narrower lanes.
export const ROADS = [
  { name: 'Market Row', width: 92, points: [{ x: 240, y: 1320 }, { x: 760, y: 1320 }, { x: 1220, y: 1200 }, { x: 1580, y: 1080 }, { x: 2100, y: 1000 }, { x: 2620, y: 960 }, { x: 3160, y: 940 }, { x: 3620, y: 880 }] },
  { name: 'Clocktower Avenue', width: 96, points: [{ x: 1580, y: 240 }, { x: 1580, y: 820 }, { x: 1580, y: 1080 }, { x: 1620, y: 1700 }, { x: 1860, y: 2300 }, { x: 1980, y: 2820 }, { x: 1980, y: 3220 }] },
  { name: 'Port Road', width: 88, points: [{ x: 1620, y: 1700 }, { x: 2100, y: 1960 }, { x: 2520, y: 2160 }, { x: 2760, y: 2320 }, { x: 2845, y: 2420 }, { x: 3300, y: 2440 }, { x: 3720, y: 2600 }, { x: 3980, y: 2600 }] },
  { name: 'Terrace Lane', width: 76, points: [{ x: 760, y: 1320 }, { x: 700, y: 1900 }, { x: 820, y: 2400 }, { x: 920, y: 2620 }, { x: 1400, y: 2760 }, { x: 1980, y: 2820 }] },
  { name: 'Pinewood Track', width: 78, points: [{ x: 3160, y: 940 }, { x: 3400, y: 820 }, { x: 3620, y: 760 }, { x: 3920, y: 700 }, { x: 4160, y: 760 }] },
  { name: 'East Bank Road', width: 84, points: [{ x: 3300, y: 700 }, { x: 3260, y: 1300 }, { x: 3300, y: 1980 }, { x: 3300, y: 2440 }, { x: 3560, y: 2720 }] },
  { name: 'Observatory Climb', width: 64, points: [{ x: 1100, y: 760 }, { x: 860, y: 580 }, { x: 620, y: 430 }] },
  { name: 'North Field Road', width: 72, points: [{ x: 240, y: 700 }, { x: 1100, y: 700 }, { x: 1580, y: 640 }, { x: 2200, y: 700 }, { x: 2720, y: 820 }] },
  { name: 'Mill Lane', width: 66, points: [{ x: 2100, y: 1000 }, { x: 2380, y: 1280 }, { x: 2620, y: 1560 }, { x: 2520, y: 1960 }] },
  { name: 'Lakeside Promenade', width: 70, points: [{ x: 3300, y: 2440 }, { x: 3380, y: 2680 }, { x: 3720, y: 2760 }, { x: 4040, y: 2720 }] },
];

export const PATHS = [
  { name: 'Fountain Walk', width: 34, points: [{ x: 1580, y: 1080 }, { x: 1360, y: 1080 }, { x: 1220, y: 1200 }] },
  { name: 'Market Alley', width: 30, points: [{ x: 760, y: 1180 }, { x: 760, y: 980 }, { x: 980, y: 900 }] },
  { name: 'Jetty Steps', width: 32, points: [{ x: 2520, y: 2160 }, { x: 2660, y: 2200 }, { x: 2760, y: 2240 }] },
  { name: 'Vine Steps', width: 30, points: [{ x: 920, y: 2620 }, { x: 760, y: 2520 }, { x: 560, y: 2400 }] },
  { name: 'Pine Trail', width: 32, points: [{ x: 3620, y: 760 }, { x: 3560, y: 1080 }, { x: 3480, y: 1400 }] },
  { name: 'Beacon Path', width: 32, points: [{ x: 3980, y: 2600 }, { x: 4100, y: 2820 }, { x: 4040, y: 3000 }] },
];

export function nearestRoadDistance(x, y) {
  let best = Infinity;
  for (const road of ROADS) {
    const r = distanceToPolyline(x, y, road.points);
    best = Math.min(best, r.d - road.width / 2);
  }
  for (const path of PATHS) {
    const r = distanceToPolyline(x, y, path.points);
    best = Math.min(best, r.d - path.width / 2);
  }
  return best;
}

export function onRoad(x, y) {
  return nearestRoadDistance(x, y) < 6 || onBridge(x, y);
}

// Terrain patches painted under everything: meadows, fields, terraces, rock.
export const TERRAIN = [
  { kind: 'meadow', x: 300, y: 300, w: 1500, h: 620, colour: '#8fbf6f' },
  { kind: 'meadow', x: 1900, y: 260, w: 760, h: 560, colour: '#86b96a' },
  { kind: 'field', x: 330, y: 1560, w: 620, h: 420, colour: '#d9b45f' },
  { kind: 'field', x: 1080, y: 1560, w: 560, h: 380, colour: '#c9a94e' },
  { kind: 'field', x: 1960, y: 1180, w: 560, h: 420, colour: '#b7c25e' },
  { kind: 'terraces', x: 300, y: 2260, w: 1150, h: 760, colour: '#7fae5c' },
  { kind: 'forestFloor', x: 3180, y: 240, w: 1080, h: 1050, colour: '#5d8a5e' },
  { kind: 'forestFloor', x: 240, y: 240, w: 700, h: 520, colour: '#6d9a63' },
  { kind: 'rock', x: 360, y: 220, w: 640, h: 420, colour: '#9a8f7d' },
  { kind: 'rock', x: 3820, y: 2220, w: 520, h: 560, colour: '#a3967f' },
  { kind: 'sand', x: 2620, y: 1980, w: 420, h: 520, colour: '#e3cf9d' },
  { kind: 'sand', x: 3180, y: 2620, w: 980, h: 260, colour: '#e8d5a4' },
  { kind: 'plazaStone', x: 1280, y: 700, w: 620, h: 560, colour: '#cfb491' },
  { kind: 'marketStone', x: 430, y: 980, w: 700, h: 640, colour: '#d8bc8e' },
];

const ROOF_COLOURS = ['#b5523c', '#c96a45', '#8f4a3a', '#a85b4a', '#7d5a8c', '#4f7d8c', '#c98a3d', '#94503f'];
const WALL_COLOURS = ['#f2dfc2', '#eed3ae', '#e6c9a3', '#f4e7cf', '#e8d8bd', '#dfc7a8', '#f0dcc0'];
const SIGN_WORDS = ['BAKERY', 'TEA', 'BOOKS', 'SMITH', 'CAFE', 'INN', 'FLORIST', 'TAILOR', 'SPICES', 'HONEY', 'POST', 'CLOCKS', 'CHEESE', 'TOYS', 'HERBS', 'BOATS'];

function blockedForBuilding(x, y, w, h) {
  const cx = x + w / 2;
  const cy = y + h / 2;
  if (inWater(cx, cy) || inWater(x, y) || inWater(x + w, y + h)) return true;
  if (onBridge(cx, cy)) return true;
  if (nearestRoadDistance(cx, cy) < Math.max(w, h) * 0.55) return true;
  for (const lm of LANDMARKS) {
    if (dist(cx, cy, lm.x, lm.y) < 190) return true;
  }
  if (dist(cx, cy, 1580, 1080) < 240) return true; // fountain square stays open
  if (dist(cx, cy, 760, 1320) < 200) return true; // market crossroads
  return false;
}

function generateBuildings(rng) {
  const buildings = [];
  const clusters = [
    { x: 760, y: 1320, spread: 470, count: 46, tall: 0.5 },
    { x: 1580, y: 940, spread: 520, count: 52, tall: 0.85 },
    { x: 2520, y: 2160, spread: 460, count: 36, tall: 0.35 },
    { x: 920, y: 2620, spread: 500, count: 30, tall: 0.25 },
    { x: 3620, y: 760, spread: 480, count: 28, tall: 0.3 },
    { x: 3720, y: 2520, spread: 420, count: 26, tall: 0.3 },
    { x: 3300, y: 1700, spread: 380, count: 24, tall: 0.4 },
    { x: 1980, y: 2680, spread: 400, count: 24, tall: 0.4 },
    { x: 2200, y: 760, spread: 420, count: 22, tall: 0.35 },
  ];
  let id = 0;
  for (const cluster of clusters) {
    let placed = 0;
    let guard = 0;
    while (placed < cluster.count && guard < 2400) {
      guard++;
      const angle = rng() * Math.PI * 2;
      const radius = Math.pow(rng(), 0.65) * cluster.spread;
      const cx = cluster.x + Math.cos(angle) * radius;
      const cy = cluster.y + Math.sin(angle) * radius * 0.82;
      const w = 74 + rng() * 96;
      const h = 62 + rng() * 80;
      const x = cx - w / 2;
      const y = cy - h / 2;
      if (x < 90 || y < 90 || x + w > WORLD_W - 90 || y + h > WORLD_H - 90) continue;
      if (blockedForBuilding(x, y, w, h)) continue;
      const rect = { x, y, w, h };
      let overlaps = false;
      for (const b of buildings) {
        if (x < b.x + b.w + 17 && x + w + 17 > b.x && y < b.y + b.h + 17 && y + h + 17 > b.y) {
          overlaps = true;
          break;
        }
      }
      if (overlaps) continue;
      const floors = 1 + Math.floor(rng() * (rng() < cluster.tall ? 4 : 2));
      buildings.push({
        id: id++,
        ...rect,
        height: 26 + floors * 17 + rng() * 10,
        floors,
        roof: ROOF_COLOURS[Math.floor(rng() * ROOF_COLOURS.length)],
        wall: WALL_COLOURS[Math.floor(rng() * WALL_COLOURS.length)],
        sign: rng() < 0.42 ? SIGN_WORDS[Math.floor(rng() * SIGN_WORDS.length)] : null,
        seed: Math.floor(rng() * 100000),
        chimney: rng() < 0.55,
        awning: rng() < 0.4,
      });
      placed++;
    }
  }
  return buildings;
}

function generateTrees(rng, buildings) {
  const trees = [];
  const groves = [
    { x: 3620, y: 700, spread: 620, count: 150, pine: 0.9 },
    { x: 560, y: 480, spread: 420, count: 70, pine: 0.5 },
    { x: 1300, y: 420, spread: 520, count: 60, pine: 0.3 },
    { x: 2300, y: 1500, spread: 420, count: 46, pine: 0.4 },
    { x: 3400, y: 1450, spread: 420, count: 60, pine: 0.7 },
    { x: 900, y: 2920, spread: 620, count: 54, pine: 0.2 },
    { x: 4050, y: 1500, spread: 380, count: 48, pine: 0.8 },
    { x: 420, y: 1750, spread: 380, count: 40, pine: 0.3 },
  ];
  for (const grove of groves) {
    let placed = 0;
    let guard = 0;
    while (placed < grove.count && guard < 1600) {
      guard++;
      const angle = rng() * Math.PI * 2;
      const radius = Math.pow(rng(), 0.6) * grove.spread;
      const x = grove.x + Math.cos(angle) * radius;
      const y = grove.y + Math.sin(angle) * radius * 0.8;
      if (x < 60 || y < 60 || x > WORLD_W - 60 || y > WORLD_H - 60) continue;
      if (inWater(x, y) || onBridge(x, y)) continue;
      if (nearestRoadDistance(x, y) < 34) continue;
      let inside = false;
      for (const b of buildings) {
        if (pointInRect(x, y, b, 22)) { inside = true; break; }
      }
      if (inside) continue;
      for (const lm of LANDMARKS) {
        if (dist(x, y, lm.x, lm.y) < 120) { inside = true; break; }
      }
      if (inside) continue;
      trees.push({
        x, y,
        r: 26 + rng() * 30,
        pine: rng() < grove.pine,
        hue: rng(),
        seed: Math.floor(rng() * 100000),
      });
      placed++;
    }
  }
  // Avenues of street trees along the two grand roads.
  for (const road of [ROADS[0], ROADS[1]]) {
    for (let i = 0; i < road.points.length - 1; i++) {
      const a = road.points[i];
      const b = road.points[i + 1];
      const len = dist(a.x, a.y, b.x, b.y);
      const steps = Math.floor(len / 210);
      for (let s = 1; s < steps; s++) {
        const t = s / steps;
        const x = a.x + (b.x - a.x) * t;
        const y = a.y + (b.y - a.y) * t;
        const nx = -(b.y - a.y) / (len || 1);
        const ny = (b.x - a.x) / (len || 1);
        for (const side of [-1, 1]) {
          const tx = x + nx * side * (road.width / 2 + 42);
          const ty = y + ny * side * (road.width / 2 + 42);
          if (inWater(tx, ty)) continue;
          let inside = false;
          for (const bd of buildings) if (pointInRect(tx, ty, bd, 16)) { inside = true; break; }
          if (!inside) trees.push({ x: tx, y: ty, r: 30 + rng() * 12, pine: false, hue: rng(), seed: Math.floor(rng() * 100000) });
        }
      }
    }
  }
  return trees;
}

function generateLamps(rng) {
  const lamps = [];
  for (const road of ROADS) {
    for (let i = 0; i < road.points.length - 1; i++) {
      const a = road.points[i];
      const b = road.points[i + 1];
      const len = dist(a.x, a.y, b.x, b.y);
      const steps = Math.max(1, Math.floor(len / 300));
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const x = a.x + (b.x - a.x) * t;
        const y = a.y + (b.y - a.y) * t;
        const nx = -(b.y - a.y) / (len || 1);
        const ny = (b.x - a.x) / (len || 1);
        const side = (s + i) % 2 === 0 ? 1 : -1;
        const lx = x + nx * side * (road.width / 2 + 16);
        const ly = y + ny * side * (road.width / 2 + 16);
        if (!inWater(lx, ly) || onBridge(lx, ly)) lamps.push({ x: lx, y: ly, flicker: rng() * 10 });
      }
    }
  }
  return lamps;
}

function generateStalls(rng) {
  const stalls = [];
  const spots = [
    [640, 1240], [880, 1240], [640, 1420], [880, 1420], [540, 1210], [990, 1210],
    [700, 1120], [830, 1120], [1460, 1180], [1700, 1180], [1460, 980], [1700, 980],
    [2400, 2060], [2640, 2060], [3220, 1880], [3380, 1880],
  ];
  const colours = ['#c94f42', '#3f7d8c', '#e0a13e', '#6d9a4e', '#8c5aa8', '#d97b4f'];
  spots.forEach(([x, y], i) => {
    stalls.push({ x, y, w: 86, h: 58, colour: colours[i % colours.length], seed: Math.floor(rng() * 100000) });
  });
  return stalls;
}

function generateCratesAndProps(rng) {
  const props = [];
  const kinds = ['crate', 'barrel', 'cart', 'hay', 'bench', 'signpost'];
  const anchors = [
    [2520, 2160], [760, 1320], [1580, 1080], [1980, 2820], [3620, 760], [3300, 1980], [920, 2620],
  ];
  for (const [ax, ay] of anchors) {
    for (let i = 0; i < 16; i++) {
      const x = ax + (rng() - 0.5) * 640;
      const y = ay + (rng() - 0.5) * 480;
      if (inWater(x, y) || nearestRoadDistance(x, y) < 8) continue;
      props.push({ kind: kinds[Math.floor(rng() * kinds.length)], x, y, seed: Math.floor(rng() * 100000), rot: rng() * Math.PI * 2 });
    }
  }
  return props;
}

// Thirty ember badges hidden around the valley for explorers.
export const BADGE_SPOTS = [
  [620, 330], [1120, 430], [1580, 700], [2050, 560], [2560, 760], [3220, 560],
  [3980, 620], [4160, 1080], [3480, 1400], [3300, 1760], [2620, 1420], [2200, 1300],
  [1760, 1400], [980, 900], [470, 1080], [420, 1620], [980, 1760], [1420, 1960],
  [1980, 2260], [2440, 2400], [3180, 2260], [3720, 2320], [4120, 2960], [3560, 2620],
  [2920, 2760], [2300, 3000], [1600, 3000], [920, 2400], [560, 2260], [360, 2860],
];

export function buildWorld(seed = 1) {
  const rng = makeRng(987654321 + seed * 7919);
  const buildings = generateBuildings(rng);
  const trees = generateTrees(rng, buildings);
  const lamps = generateLamps(rng);
  const stalls = generateStalls(rng);
  const props = generateCratesAndProps(rng);
  const badges = BADGE_SPOTS.map(([x, y], i) => ({ id: i, x, y, taken: false }));
  const flowers = [];
  for (let i = 0; i < 420; i++) {
    const x = 120 + rng() * (WORLD_W - 240);
    const y = 120 + rng() * (WORLD_H - 240);
    if (inWater(x, y) || nearestRoadDistance(x, y) < 10) continue;
    flowers.push({ x, y, hue: rng(), seed: Math.floor(rng() * 100000) });
  }
  const rocks = [];
  for (let i = 0; i < 90; i++) {
    const x = 100 + rng() * (WORLD_W - 200);
    const y = 100 + rng() * (WORLD_H - 200);
    if (inWater(x, y) || nearestRoadDistance(x, y) < 26) continue;
    rocks.push({ x, y, r: 12 + rng() * 30, seed: Math.floor(rng() * 100000) });
  }
  return { buildings, trees, lamps, stalls, props, badges, flowers, rocks };
}

// Route helper: if the target is across the river, walk the line via the
// nearer bridge so the dashed navigation route reads like real directions.
export function computeRoute(fromX, fromY, toX, toY) {
  const fromSide = Math.sign(fromX - riverCentreX(fromY));
  const toSide = Math.sign(toX - riverCentreX(toY));
  if (fromSide === 0 || toSide === 0 || fromSide === toSide) {
    return [{ x: fromX, y: fromY }, { x: toX, y: toY }];
  }
  let bridge = BRIDGES[0];
  let best = Infinity;
  for (const b of BRIDGES) {
    const cost = dist(fromX, fromY, b.x, b.y) + dist(b.x, b.y, toX, toY);
    if (cost < best) {
      best = cost;
      bridge = b;
    }
  }
  const west = { x: bridge.x - bridge.w / 2 - 60, y: bridge.y };
  const east = { x: bridge.x + bridge.w / 2 + 60, y: bridge.y };
  const entry = fromSide < 0 ? west : east;
  const exit = fromSide < 0 ? east : west;
  return [
    { x: fromX, y: fromY },
    entry,
    { x: bridge.x, y: bridge.y },
    exit,
    { x: toX, y: toY },
  ];
}

export function clampToWorld(x, y, margin = 46) {
  return {
    x: clamp(x, margin, WORLD_W - margin),
    y: clamp(y, margin, WORLD_H - margin),
  };
}
