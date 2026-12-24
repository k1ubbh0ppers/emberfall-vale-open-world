// Rendering Emberfall Vale: a top-down canvas valley with pseudo-isometric
// buildings (roofs lifted, walls shaded), hand-drawn landmarks, animated
// water, a rotating ferris wheel and waterwheel, day-night light, weather
// and headlight beams. Every pixel is code; there are no image assets.

import { clamp, lerp, shade, withAlpha, pulse } from './util.js';
import {
  WORLD_W, WORLD_H, TERRAIN, ROADS, PATHS, RIVER_POINTS, RIVER_HALF,
  LAKE, POND, BRIDGES, LANDMARKS, DISTRICTS,
} from './world.js';

export function makeView(w, h, camX, camY, zoom) {
  return {
    w, h, camX, camY, zoom,
    left: camX - w / 2 / zoom,
    right: camX + w / 2 / zoom,
    top: camY - h / 2 / zoom,
    bottom: camY + h / 2 / zoom,
    sx(x) { return (x - camX) * zoom + w / 2; },
    sy(y) { return (y - camY) * zoom + h / 2; },
    wx(px) { return (px - w / 2) / zoom + camX; },
    wy(py) { return (py - h / 2) / zoom + camY; },
    visible(x, y, pad = 120) {
      return x > this.left - pad && x < this.right + pad && y > this.top - pad && y < this.bottom + pad;
    },
  };
}

// Darkness 0 at noon, 1 at midnight; dusk and dawn are the pretty hours.
export function darknessAt(hour) {
  const stops = [
    [0, 0.62], [4.5, 0.62], [6, 0.34], [7.5, 0.08], [10, 0], [16.5, 0],
    [18, 0.14], [19.2, 0.38], [20.5, 0.58], [24, 0.62],
  ];
  for (let i = 0; i < stops.length - 1; i++) {
    const [h0, d0] = stops[i];
    const [h1, d1] = stops[i + 1];
    if (hour >= h0 && hour <= h1) return lerp(d0, d1, (hour - h0) / (h1 - h0 || 1));
  }
  return 0.4;
}

export function duskGlowAt(hour) {
  const dawn = Math.exp(-Math.pow(hour - 6.6, 2) / 1.4);
  const dusk = Math.exp(-Math.pow(hour - 18.7, 2) / 1.8);
  return clamp(Math.max(dawn, dusk), 0, 1);
}

function poly(ctx, view, points) {
  ctx.beginPath();
  points.forEach((p, i) => {
    const x = view.sx(p.x);
    const y = view.sy(p.y);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
}

function drawTerrain(ctx, view, time) {
  // Base meadow with a soft vertical gradient so the valley feels lit.
  const grad = ctx.createLinearGradient(0, 0, 0, view.h);
  grad.addColorStop(0, '#93c273');
  grad.addColorStop(0.55, '#84b768');
  grad.addColorStop(1, '#79ab60');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, view.w, view.h);

  for (const patch of TERRAIN) {
    if (!view.visible(patch.x + patch.w / 2, patch.y + patch.h / 2, Math.max(patch.w, patch.h) / 2)) continue;
    const x = view.sx(patch.x);
    const y = view.sy(patch.y);
    const w = patch.w * view.zoom;
    const h = patch.h * view.zoom;
    ctx.fillStyle = patch.colour;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 46 * view.zoom);
    ctx.fill();
    if (patch.kind === 'field') {
      ctx.strokeStyle = 'rgba(120,90,30,0.35)';
      ctx.lineWidth = Math.max(1, 3 * view.zoom);
      for (let ry = patch.y + 34; ry < patch.y + patch.h - 10; ry += 42) {
        ctx.beginPath();
        ctx.moveTo(view.sx(patch.x + 18), view.sy(ry));
        ctx.lineTo(view.sx(patch.x + patch.w - 18), view.sy(ry + 10));
        ctx.stroke();
      }
    }
    if (patch.kind === 'terraces') {
      for (let i = 0; i < 6; i++) {
        const ty = patch.y + i * (patch.h / 6);
        ctx.fillStyle = i % 2 ? 'rgba(255,255,220,0.10)' : 'rgba(40,80,30,0.12)';
        ctx.fillRect(view.sx(patch.x + 10), view.sy(ty), (patch.w - 20) * view.zoom, (patch.h / 6 - 8) * view.zoom);
        ctx.strokeStyle = 'rgba(90,60,30,0.45)';
        ctx.lineWidth = Math.max(1, 4 * view.zoom);
        ctx.beginPath();
        ctx.moveTo(view.sx(patch.x + 10), view.sy(ty + patch.h / 6 - 8));
        ctx.lineTo(view.sx(patch.x + patch.w - 10), view.sy(ty + patch.h / 6 - 8));
        ctx.stroke();
        // Vine dots along each step.
        ctx.fillStyle = 'rgba(52,110,52,0.8)';
        for (let vx = patch.x + 50; vx < patch.x + patch.w - 40; vx += 64) {
          ctx.beginPath();
          ctx.arc(view.sx(vx), view.sy(ty + patch.h / 12), 9 * view.zoom, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    if (patch.kind === 'plazaStone' || patch.kind === 'marketStone') {
      ctx.strokeStyle = 'rgba(140,110,70,0.30)';
      ctx.lineWidth = 1;
      const step = 64 * view.zoom;
      for (let gx = x; gx < x + w; gx += step) {
        ctx.beginPath(); ctx.moveTo(gx, y); ctx.lineTo(gx, y + h); ctx.stroke();
      }
      for (let gy = y; gy < y + h; gy += step) {
        ctx.beginPath(); ctx.moveTo(x, gy); ctx.lineTo(x + w, gy); ctx.stroke();
      }
    }
    if (patch.kind === 'rock') {
      ctx.fillStyle = 'rgba(90,80,66,0.35)';
      for (let i = 0; i < 14; i++) {
        const rx = patch.x + ((i * 173) % patch.w);
        const ry = patch.y + ((i * 211) % patch.h);
        ctx.beginPath();
        ctx.ellipse(view.sx(rx), view.sy(ry), (26 + (i % 4) * 12) * view.zoom, 16 * view.zoom, i, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Distant valley rim: soft hills beyond the playable edge.
  ctx.fillStyle = 'rgba(70,110,70,0.55)';
  const rim = [
    [0, 0, WORLD_W, 130], [0, WORLD_H - 130, WORLD_W, 130],
    [0, 0, 130, WORLD_H], [WORLD_W - 130, 0, 130, WORLD_H],
  ];
  for (const [x, y, w, h] of rim) {
    ctx.fillRect(view.sx(x), view.sy(y), w * view.zoom, h * view.zoom);
  }
  void time;
}

function drawWater(ctx, view, time, darkness) {
  const waterColour = darkness > 0.4 ? '#2e5a7d' : '#4a90b8';
  const shallow = darkness > 0.4 ? '#3a6d94' : '#6db3d4';
  // River body.
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  poly(ctx, view, RIVER_POINTS);
  ctx.strokeStyle = shallow;
  ctx.lineWidth = (RIVER_HALF * 2 + 36) * view.zoom;
  ctx.stroke();
  poly(ctx, view, RIVER_POINTS);
  ctx.strokeStyle = waterColour;
  ctx.lineWidth = RIVER_HALF * 2 * view.zoom;
  ctx.stroke();
  // Flowing sparkle lines drifting downstream.
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = Math.max(1, 3 * view.zoom);
  ctx.setLineDash([26 * view.zoom, 44 * view.zoom]);
  ctx.lineDashOffset = -time * 46 * view.zoom;
  for (const offset of [-70, 0, 70]) {
    ctx.beginPath();
    RIVER_POINTS.forEach((p, i) => {
      const x = view.sx(p.x + offset);
      const y = view.sy(p.y);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
  }
  ctx.setLineDash([]);
  // Lake and pond.
  for (const body of [LAKE, POND]) {
    if (!view.visible(body.x, body.y, body.rx)) continue;
    ctx.beginPath();
    ctx.ellipse(view.sx(body.x), view.sy(body.y), (body.rx + 22) * view.zoom, (body.ry + 18) * view.zoom, 0, 0, Math.PI * 2);
    ctx.fillStyle = shallow;
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(view.sx(body.x), view.sy(body.y), body.rx * view.zoom, body.ry * view.zoom, 0, 0, Math.PI * 2);
    ctx.fillStyle = waterColour;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.30)';
    ctx.lineWidth = Math.max(1, 2.5 * view.zoom);
    for (let i = 0; i < 4; i++) {
      const rr = 0.35 + i * 0.18 + 0.03 * Math.sin(time * 1.4 + i);
      ctx.beginPath();
      ctx.ellipse(view.sx(body.x), view.sy(body.y), body.rx * rr * view.zoom, body.ry * rr * view.zoom, 0, 0.3, Math.PI * 1.35);
      ctx.stroke();
    }
  }
}

function drawRoads(ctx, view) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const path of PATHS) {
    poly(ctx, view, path.points);
    ctx.strokeStyle = '#c9b183';
    ctx.lineWidth = path.width * view.zoom;
    ctx.stroke();
    poly(ctx, view, path.points);
    ctx.strokeStyle = 'rgba(160,130,85,0.5)';
    ctx.lineWidth = Math.max(1, 2 * view.zoom);
    ctx.setLineDash([8 * view.zoom, 12 * view.zoom]);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  for (const road of ROADS) {
    poly(ctx, view, road.points);
    ctx.strokeStyle = '#8a7a63';
    ctx.lineWidth = (road.width + 14) * view.zoom;
    ctx.stroke();
    poly(ctx, view, road.points);
    ctx.strokeStyle = '#a08a6b';
    ctx.lineWidth = road.width * view.zoom;
    ctx.stroke();
    poly(ctx, view, road.points);
    ctx.strokeStyle = 'rgba(255,244,214,0.85)';
    ctx.lineWidth = Math.max(1.2, 4 * view.zoom);
    ctx.setLineDash([34 * view.zoom, 30 * view.zoom]);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // Bridges: stone deck, plank lines, rails and lamp posts.
  for (const bridge of BRIDGES) {
    if (!view.visible(bridge.x, bridge.y, 340)) continue;
    const x = view.sx(bridge.x - bridge.w / 2);
    const y = view.sy(bridge.y - bridge.h / 2);
    const w = bridge.w * view.zoom;
    const h = bridge.h * view.zoom;
    ctx.fillStyle = 'rgba(40,60,80,0.35)';
    ctx.fillRect(x + 8 * view.zoom, y + 16 * view.zoom, w, h);
    ctx.fillStyle = '#b09a78';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#a08a6b';
    ctx.fillRect(x, y + h * 0.14, w, h * 0.72);
    ctx.strokeStyle = 'rgba(90,70,45,0.55)';
    ctx.lineWidth = Math.max(1, 2.5 * view.zoom);
    for (let px = bridge.x - bridge.w / 2 + 30; px < bridge.x + bridge.w / 2; px += 46) {
      ctx.beginPath();
      ctx.moveTo(view.sx(px), y + h * 0.14);
      ctx.lineTo(view.sx(px), y + h * 0.86);
      ctx.stroke();
    }
    ctx.fillStyle = '#7a6448';
    ctx.fillRect(x, y, w, 9 * view.zoom);
    ctx.fillRect(x, y + h - 9 * view.zoom, w, 9 * view.zoom);
    ctx.strokeStyle = 'rgba(255,244,214,0.9)';
    ctx.lineWidth = Math.max(1.2, 4 * view.zoom);
    ctx.setLineDash([30 * view.zoom, 26 * view.zoom]);
    ctx.beginPath();
    ctx.moveTo(x, y + h / 2);
    ctx.lineTo(x + w, y + h / 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawBuilding(ctx, view, b, time, darkness) {
  if (!view.visible(b.x + b.w / 2, b.y + b.h / 2, 260)) return;
  const z = view.zoom;
  const x = view.sx(b.x);
  const y = view.sy(b.y);
  const w = b.w * z;
  const h = b.h * z;
  const lift = b.height * z;
  // Ground shadow.
  ctx.fillStyle = 'rgba(50,60,40,0.28)';
  ctx.beginPath();
  ctx.ellipse(x + w / 2 + 12 * z, y + h + 8 * z, w * 0.58, 16 * z, 0, 0, Math.PI * 2);
  ctx.fill();
  // South wall.
  ctx.fillStyle = shade(b.wall, 0.92);
  ctx.beginPath();
  ctx.moveTo(x, y + h - lift);
  ctx.lineTo(x + w, y + h - lift);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x, y + h);
  ctx.closePath();
  ctx.fill();
  // East wall, a shade darker for the pseudo-isometric read.
  ctx.fillStyle = shade(b.wall, 0.72);
  ctx.beginPath();
  ctx.moveTo(x + w, y - lift);
  ctx.lineTo(x + w + 14 * z, y - lift + 12 * z);
  ctx.lineTo(x + w + 14 * z, y + h + 12 * z);
  ctx.lineTo(x + w, y + h);
  ctx.closePath();
  ctx.fill();
  // Windows on the south wall, lit warm after dusk.
  const cols = Math.max(2, Math.floor(b.w / 44));
  const rows = Math.max(1, b.floors);
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < rows; r++) {
      const wx = x + (c + 0.5) * (w / cols) - 8 * z;
      const wy = y + h - lift + (r + 0.45) * (lift / rows) - 9 * z;
      const lit = ((b.seed >> (c * 3 + r)) & 3) !== 0;
      ctx.fillStyle = darkness > 0.18 && lit ? '#ffd98a' : '#5a7086';
      ctx.fillRect(wx, wy, 16 * z, 18 * z);
      ctx.strokeStyle = 'rgba(80,60,40,0.6)';
      ctx.lineWidth = 1;
      ctx.strokeRect(wx, wy, 16 * z, 18 * z);
    }
  }
  // Door and awning.
  ctx.fillStyle = '#6d4a2e';
  ctx.fillRect(x + w / 2 - 11 * z, y + h - 34 * z, 22 * z, 34 * z);
  if (b.awning) {
    ctx.fillStyle = b.roof;
    ctx.beginPath();
    ctx.moveTo(x + w * 0.18, y + h - 40 * z);
    ctx.lineTo(x + w * 0.82, y + h - 40 * z);
    ctx.lineTo(x + w * 0.88, y + h - 22 * z);
    ctx.lineTo(x + w * 0.12, y + h - 22 * z);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    for (let i = 0; i < 5; i++) {
      ctx.fillRect(x + w * (0.2 + i * 0.13), y + h - 40 * z, w * 0.06, 17 * z);
    }
  }
  // Roof slab with ridge and tile lines.
  ctx.fillStyle = b.roof;
  ctx.beginPath();
  ctx.roundRect(x - 6 * z, y - lift - 6 * z, w + 12 * z, h + 12 * z, 8 * z);
  ctx.fill();
  ctx.fillStyle = shade(b.roof, 1.14);
  ctx.beginPath();
  ctx.moveTo(x - 6 * z, y - lift + h / 2);
  ctx.lineTo(x + w / 2, y - lift - 16 * z);
  ctx.lineTo(x + w + 6 * z, y - lift + h / 2);
  ctx.lineTo(x + w / 2, y - lift + h * 0.62);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(60,30,20,0.35)';
  ctx.lineWidth = Math.max(1, 2 * z);
  ctx.beginPath();
  ctx.moveTo(x + 8 * z, y - lift + h / 2);
  ctx.lineTo(x + w - 8 * z, y - lift + h / 2);
  ctx.stroke();
  if (b.chimney) {
    const cx = x + w * 0.74;
    const cy = y - lift + h * 0.2;
    ctx.fillStyle = '#8c6a58';
    ctx.fillRect(cx, cy - 20 * z, 16 * z, 24 * z);
    // Drifting chimney smoke.
    for (let i = 0; i < 3; i++) {
      const phase = (time * 0.24 + i / 3 + (b.seed % 10) / 10) % 1;
      ctx.fillStyle = `rgba(245,245,245,${0.34 * (1 - phase)})`;
      ctx.beginPath();
      ctx.arc(cx + 8 * z + phase * 34 * z, cy - 26 * z - phase * 52 * z, (7 + phase * 15) * z, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (b.sign && z > 0.55) {
    ctx.fillStyle = '#4a3421';
    const sw = Math.max(52, b.sign.length * 11) * z;
    ctx.fillRect(x + w / 2 - sw / 2, y + h - lift - 4 * z, sw, 20 * z);
    ctx.fillStyle = '#ffe9bd';
    ctx.font = `700 ${Math.max(9, 13 * z)}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(b.sign, x + w / 2, y + h - lift + 6 * z);
  }
}

function drawTree(ctx, view, tree, time) {
  if (!view.visible(tree.x, tree.y, 130)) return;
  const z = view.zoom;
  const x = view.sx(tree.x);
  const y = view.sy(tree.y);
  const sway = Math.sin(time * 0.9 + tree.seed) * 2.2 * z;
  ctx.fillStyle = 'rgba(45,70,40,0.30)';
  ctx.beginPath();
  ctx.ellipse(x + 10 * z, y + 8 * z, tree.r * 0.9 * z, tree.r * 0.34 * z, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#6d4a2e';
  ctx.fillRect(x - 4 * z, y - 12 * z, 8 * z, 18 * z);
  if (tree.pine) {
    const greens = ['#2f6b4a', '#357a52', '#2a5f42'];
    for (let i = 0; i < 3; i++) {
      const wHalf = tree.r * (1 - i * 0.24) * z;
      const baseY = y - i * tree.r * 0.62 * z;
      ctx.fillStyle = greens[i % greens.length];
      ctx.beginPath();
      ctx.moveTo(x + sway * (i + 1) * 0.4, baseY - tree.r * 1.15 * z);
      ctx.lineTo(x - wHalf, baseY);
      ctx.lineTo(x + wHalf, baseY);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    const base = tree.hue > 0.82 ? '#c97b3f' : tree.hue > 0.62 ? '#7fae4e' : '#5d9a52';
    ctx.fillStyle = shade(base, 0.82);
    ctx.beginPath();
    ctx.arc(x, y - tree.r * 0.55 * z, tree.r * z, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = base;
    ctx.beginPath();
    ctx.arc(x + sway - tree.r * 0.22 * z, y - tree.r * 0.85 * z, tree.r * 0.72 * z, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = shade(base, 1.18);
    ctx.beginPath();
    ctx.arc(x + sway - tree.r * 0.4 * z, y - tree.r * 1.05 * z, tree.r * 0.42 * z, 0, Math.PI * 2);
    ctx.fill();
    if (tree.hue > 0.9) {
      ctx.fillStyle = '#e8a13e';
      for (let i = 0; i < 6; i++) {
        const a = tree.seed + i * 1.05;
        ctx.beginPath();
        ctx.arc(x + Math.cos(a) * tree.r * 0.6 * z, y - tree.r * 0.7 * z + Math.sin(a) * tree.r * 0.4 * z, 4 * z, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

function drawStall(ctx, view, stall) {
  if (!view.visible(stall.x, stall.y, 160)) return;
  const z = view.zoom;
  const x = view.sx(stall.x - stall.w / 2);
  const y = view.sy(stall.y - stall.h / 2);
  const w = stall.w * z;
  const h = stall.h * z;
  ctx.fillStyle = 'rgba(60,50,35,0.30)';
  ctx.fillRect(x + 6 * z, y + h - 4 * z, w, 12 * z);
  ctx.fillStyle = '#8c6a42';
  ctx.fillRect(x + 4 * z, y + h * 0.45, w - 8 * z, h * 0.5);
  // Goods: little coloured piles on the counter.
  const goods = ['#e0584a', '#e8a13e', '#7fae4e', '#a85aa8', '#e8d44e'];
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = goods[(i + stall.seed) % goods.length];
    ctx.beginPath();
    ctx.arc(x + w * (0.16 + i * 0.17), y + h * 0.52, 10 * z, 0, Math.PI * 2);
    ctx.fill();
  }
  // Striped canopy.
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = i % 2 ? '#f4e7cf' : stall.colour;
    ctx.beginPath();
    ctx.moveTo(x + (w / 6) * i, y + h * 0.42);
    ctx.lineTo(x + (w / 6) * (i + 1), y + h * 0.42);
    ctx.lineTo(x + w / 2 + ((w / 6) * (i + 1) - w / 2) * 0.55, y - h * 0.22);
    ctx.lineTo(x + w / 2 + ((w / 6) * i - w / 2) * 0.55, y - h * 0.22);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#6d4a2e';
  ctx.fillRect(x + 2 * z, y + h * 0.4, 5 * z, h * 0.55);
  ctx.fillRect(x + w - 7 * z, y + h * 0.4, 5 * z, h * 0.55);
}

function drawProp(ctx, view, prop) {
  if (!view.visible(prop.x, prop.y, 90)) return;
  const z = view.zoom;
  const x = view.sx(prop.x);
  const y = view.sy(prop.y);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(prop.rot);
  if (prop.kind === 'crate') {
    ctx.fillStyle = '#a87f52';
    ctx.fillRect(-16 * z, -16 * z, 32 * z, 32 * z);
    ctx.strokeStyle = '#7a5a38';
    ctx.lineWidth = 2 * z;
    ctx.strokeRect(-16 * z, -16 * z, 32 * z, 32 * z);
    ctx.beginPath();
    ctx.moveTo(-16 * z, -16 * z); ctx.lineTo(16 * z, 16 * z);
    ctx.moveTo(16 * z, -16 * z); ctx.lineTo(-16 * z, 16 * z);
    ctx.stroke();
  } else if (prop.kind === 'barrel') {
    ctx.fillStyle = '#8c6a42';
    ctx.beginPath(); ctx.ellipse(0, 0, 15 * z, 18 * z, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#5a4028';
    ctx.lineWidth = 2.5 * z;
    ctx.beginPath(); ctx.ellipse(0, -6 * z, 15 * z, 6 * z, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(0, 7 * z, 15 * z, 6 * z, 0, 0, Math.PI * 2); ctx.stroke();
  } else if (prop.kind === 'hay') {
    ctx.fillStyle = '#dfc25e';
    ctx.beginPath(); ctx.ellipse(0, 0, 26 * z, 18 * z, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#b89a3e';
    ctx.lineWidth = 2 * z;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(-22 * z, i * 6 * z);
      ctx.quadraticCurveTo(0, i * 9 * z, 22 * z, i * 6 * z);
      ctx.stroke();
    }
  } else if (prop.kind === 'bench') {
    ctx.fillStyle = '#7a5a38';
    ctx.fillRect(-26 * z, -7 * z, 52 * z, 9 * z);
    ctx.fillRect(-26 * z, 6 * z, 52 * z, 7 * z);
    ctx.fillRect(-22 * z, 12 * z, 6 * z, 10 * z);
    ctx.fillRect(16 * z, 12 * z, 6 * z, 10 * z);
  } else if (prop.kind === 'cart') {
    ctx.fillStyle = '#96714a';
    ctx.fillRect(-30 * z, -16 * z, 60 * z, 32 * z);
    ctx.fillStyle = '#5a4028';
    ctx.beginPath(); ctx.arc(-18 * z, 20 * z, 10 * z, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(18 * z, 20 * z, 10 * z, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c9a94e';
    ctx.beginPath(); ctx.ellipse(0, -8 * z, 24 * z, 13 * z, 0, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = '#6d4a2e';
    ctx.fillRect(-3 * z, -30 * z, 6 * z, 46 * z);
    ctx.fillStyle = '#e8d8ae';
    ctx.fillRect(-24 * z, -34 * z, 48 * z, 15 * z);
    ctx.fillStyle = '#6d4a2e';
    ctx.font = `700 ${11 * z}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.fillText('VALE', 0, -23 * z);
  }
  ctx.restore();
}

function drawLandmark(ctx, view, lm, time, darkness, hour) {
  if (!view.visible(lm.x, lm.y, 420)) return;
  const z = view.zoom;
  const x = view.sx(lm.x);
  const y = view.sy(lm.y);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(z, z);
  if (lm.kind === 'clocktower') {
    ctx.fillStyle = 'rgba(50,55,40,0.3)';
    ctx.beginPath(); ctx.ellipse(16, 66, 74, 18, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c9a87a';
    ctx.fillRect(-42, -190, 84, 252);
    ctx.fillStyle = '#b08c5e';
    ctx.fillRect(18, -190, 24, 252);
    ctx.fillStyle = '#8c5a3e';
    for (let i = 0; i < 6; i++) ctx.fillRect(-42, -150 + i * 38, 84, 5);
    ctx.fillStyle = '#7d4a3a';
    ctx.beginPath();
    ctx.moveTo(-56, -190); ctx.lineTo(0, -268); ctx.lineTo(56, -190); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e8a13e';
    ctx.beginPath(); ctx.arc(0, -276, 9, 0, Math.PI * 2); ctx.fill();
    // Amber clock face showing the real in-game hour.
    const faceGlow = darkness > 0.12 ? '#ffd98a' : '#f7ead0';
    ctx.fillStyle = '#5a4028';
    ctx.beginPath(); ctx.arc(0, -138, 38, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = faceGlow;
    ctx.beginPath(); ctx.arc(0, -138, 32, 0, Math.PI * 2); ctx.fill();
    const hourAngle = ((hour % 12) / 12) * Math.PI * 2 - Math.PI / 2;
    const minAngle = ((hour % 1) * 60 / 60) * Math.PI * 2 - Math.PI / 2;
    ctx.strokeStyle = '#4a3421';
    ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, -138); ctx.lineTo(Math.cos(hourAngle) * 18, -138 + Math.sin(hourAngle) * 18); ctx.stroke();
    ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(0, -138); ctx.lineTo(Math.cos(minAngle) * 26, -138 + Math.sin(minAngle) * 26); ctx.stroke();
    ctx.fillStyle = '#6d4a2e';
    ctx.fillRect(-14, 18, 28, 44);
    ctx.fillStyle = darkness > 0.2 ? '#ffd98a' : '#5a7086';
    ctx.fillRect(-28, -70, 16, 24);
    ctx.fillRect(12, -70, 16, 24);
    ctx.fillRect(-28, -6, 16, 24);
    ctx.fillRect(12, -6, 16, 24);
  } else if (lm.kind === 'fountain') {
    ctx.fillStyle = '#b8a888';
    ctx.beginPath(); ctx.ellipse(0, 0, 118, 84, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#5a9ec4';
    ctx.beginPath(); ctx.ellipse(0, 0, 100, 68, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      const rr = 0.3 + i * 0.26 + 0.04 * Math.sin(time * 2 + i * 2);
      ctx.beginPath(); ctx.ellipse(0, 0, 100 * rr, 68 * rr, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.fillStyle = '#c9b491';
    ctx.fillRect(-12, -64, 24, 66);
    ctx.beginPath(); ctx.ellipse(0, -64, 34, 16, 0, 0, Math.PI * 2); ctx.fill();
    // Water jets arcing out and falling as sparkle.
    ctx.strokeStyle = 'rgba(220,245,255,0.85)';
    ctx.lineWidth = 3.5;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.4;
      ctx.beginPath();
      ctx.moveTo(0, -78);
      ctx.quadraticCurveTo(Math.cos(a) * 52, -104, Math.cos(a) * 84, Math.sin(a) * 48);
      ctx.stroke();
    }
    ctx.fillStyle = '#e8f6ff';
    for (let i = 0; i < 14; i++) {
      const a = i * 2.4;
      const fall = (time * 0.7 + i / 14) % 1;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * (30 + fall * 56), -78 + fall * fall * 76, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    // Festival bunting on poles around the square.
    const flagColours = ['#c94f42', '#e8a13e', '#3f7d8c', '#7fae4e', '#a85aa8'];
    for (let p = 0; p < 4; p++) {
      const a = p * Math.PI / 2 + Math.PI / 4;
      const px = Math.cos(a) * 150;
      const py = Math.sin(a) * 108;
      ctx.strokeStyle = '#6d4a2e';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, py - 74); ctx.stroke();
      const na = (p + 1) * Math.PI / 2 + Math.PI / 4;
      const nx = Math.cos(na) * 150;
      const ny = Math.sin(na) * 108 - 74;
      ctx.strokeStyle = 'rgba(90,70,45,0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px, py - 74);
      ctx.quadraticCurveTo((px + nx) / 2, (py - 74 + ny) / 2 + 26, nx, ny);
      ctx.stroke();
      for (let f = 1; f < 7; f++) {
        const t = f / 7;
        const fx = lerp(px, nx, t);
        const fy = lerp(py - 74, ny, t) + Math.sin(t * Math.PI) * 20;
        ctx.fillStyle = flagColours[(f + p) % flagColours.length];
        ctx.beginPath();
        ctx.moveTo(fx - 8, fy); ctx.lineTo(fx + 8, fy); ctx.lineTo(fx, fy + 16); ctx.closePath(); ctx.fill();
      }
    }
  } else if (lm.kind === 'lighthouse') {
    ctx.fillStyle = 'rgba(50,55,60,0.32)';
    ctx.beginPath(); ctx.ellipse(20, 84, 82, 20, 0, 0, Math.PI * 2); ctx.fill();
    // Striped tapered tower.
    for (let i = 0; i < 5; i++) {
      const ty = 78 - i * 52;
      const half = 44 - i * 4.5;
      ctx.fillStyle = i % 2 ? '#f2ead8' : '#c94f42';
      ctx.beginPath();
      ctx.moveTo(-half, ty);
      ctx.lineTo(half, ty);
      ctx.lineTo(half - 4.5, ty - 52);
      ctx.lineTo(-half + 4.5, ty - 52);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.14)';
      ctx.fillRect(half - 15, ty - 52, 11, 52);
    }
    ctx.fillStyle = '#33415e';
    ctx.fillRect(-34, -196, 68, 16);
    ctx.fillStyle = darkness > 0.1 ? '#ffe9a8' : '#bcd6e8';
    ctx.fillRect(-22, -232, 44, 36);
    ctx.strokeStyle = '#33415e';
    ctx.lineWidth = 4;
    ctx.strokeRect(-22, -232, 44, 36);
    ctx.fillStyle = '#c94f42';
    ctx.beginPath();
    ctx.moveTo(-32, -232); ctx.lineTo(0, -272); ctx.lineTo(32, -232); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#5a4028';
    ctx.fillRect(-12, 36, 24, 42);
    ctx.fillStyle = darkness > 0.2 ? '#ffd98a' : '#5a7086';
    ctx.fillRect(-8, -96, 16, 22);
    ctx.fillRect(-8, -8, 16, 22);
  } else if (lm.kind === 'ferris') {
    ctx.fillStyle = 'rgba(50,55,40,0.28)';
    ctx.beginPath(); ctx.ellipse(10, 118, 130, 22, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#5a6d8c';
    ctx.lineWidth = 9;
    ctx.beginPath(); ctx.moveTo(-86, 118); ctx.lineTo(0, -34); ctx.lineTo(86, 118); ctx.stroke();
    const wheelY = -96;
    const radius = 138;
    const rot = time * 0.14;
    ctx.strokeStyle = '#7d8fb0';
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(0, wheelY, radius, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, wheelY, radius * 0.72, 0, Math.PI * 2); ctx.stroke();
    const cabinColours = ['#c94f42', '#e8a13e', '#3f7d8c', '#7fae4e', '#a85aa8', '#d97b4f'];
    for (let i = 0; i < 12; i++) {
      const a = rot + (i / 12) * Math.PI * 2;
      const cx = Math.cos(a) * radius;
      const cy = wheelY + Math.sin(a) * radius;
      ctx.strokeStyle = 'rgba(90,109,140,0.8)';
      ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(0, wheelY); ctx.lineTo(cx, cy); ctx.stroke();
      // Cabins stay upright as the wheel turns.
      ctx.fillStyle = cabinColours[i % cabinColours.length];
      ctx.beginPath(); ctx.roundRect(cx - 17, cy + 4, 34, 28, 7); ctx.fill();
      ctx.fillStyle = darkness > 0.2 ? '#ffe9a8' : '#d8ecf6';
      ctx.fillRect(cx - 11, cy + 10, 22, 12);
      if (darkness > 0.25) {
        ctx.fillStyle = 'rgba(255,220,140,0.9)';
        ctx.beginPath(); ctx.arc(cx, cy, 4, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.fillStyle = '#33415e';
    ctx.beginPath(); ctx.arc(0, wheelY, 15, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e8a13e';
    ctx.beginPath(); ctx.arc(0, wheelY, 7, 0, Math.PI * 2); ctx.fill();
  } else if (lm.kind === 'waterwheel') {
    ctx.fillStyle = '#a87f52';
    ctx.fillRect(-118, -64, 118, 128);
    ctx.fillStyle = '#8f4a3a';
    ctx.beginPath();
    ctx.moveTo(-128, -64); ctx.lineTo(-59, -112); ctx.lineTo(10, -64); ctx.closePath(); ctx.fill();
    ctx.fillStyle = darkness > 0.2 ? '#ffd98a' : '#5a7086';
    ctx.fillRect(-96, -34, 24, 30);
    ctx.fillRect(-48, -34, 24, 30);
    ctx.fillStyle = '#5a4028';
    ctx.font = '700 17px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('MILL', -59, 34);
    const rot = time * 0.55;
    ctx.save();
    ctx.translate(46, 6);
    ctx.rotate(rot);
    ctx.strokeStyle = '#6d4a2e';
    ctx.lineWidth = 10;
    ctx.beginPath(); ctx.arc(0, 0, 74, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 7;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * 74, Math.sin(a) * 74);
      ctx.stroke();
      ctx.fillStyle = '#8c6a42';
      ctx.save();
      ctx.translate(Math.cos(a) * 74, Math.sin(a) * 74);
      ctx.rotate(a);
      ctx.fillRect(-8, -20, 16, 40);
      ctx.restore();
    }
    ctx.restore();
    ctx.fillStyle = '#4a3421';
    ctx.beginPath(); ctx.arc(46, 6, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(230,248,255,0.8)';
    for (let i = 0; i < 8; i++) {
      const fall = (time * 0.9 + i / 8) % 1;
      ctx.beginPath();
      ctx.arc(46 + (i % 3 - 1) * 26, 60 + fall * 34, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (lm.kind === 'observatory') {
    ctx.fillStyle = 'rgba(50,55,40,0.3)';
    ctx.beginPath(); ctx.ellipse(14, 62, 96, 20, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ddd2bc';
    ctx.fillRect(-78, -46, 156, 108);
    ctx.fillStyle = '#c4b498';
    ctx.fillRect(38, -46, 40, 108);
    ctx.fillStyle = '#8c7a5e';
    ctx.fillRect(-86, -58, 172, 14);
    // Brass dome with an open slit and telescope.
    ctx.fillStyle = '#b08c4e';
    ctx.beginPath(); ctx.arc(0, -58, 66, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#c9a45e';
    ctx.beginPath(); ctx.arc(-14, -58, 54, Math.PI, Math.PI * 1.62); ctx.fill();
    ctx.fillStyle = '#2e3448';
    ctx.beginPath();
    ctx.moveTo(6, -124); ctx.lineTo(30, -118); ctx.lineTo(18, -58); ctx.lineTo(-2, -58);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#d8d8e2';
    ctx.lineWidth = 11; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(8, -66); ctx.lineTo(58, -128); ctx.stroke();
    ctx.strokeStyle = '#8c8ca2';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(48, -114); ctx.lineTo(66, -138); ctx.stroke();
    ctx.fillStyle = darkness > 0.2 ? '#ffd98a' : '#5a7086';
    ctx.fillRect(-58, -18, 22, 30);
    ctx.fillRect(34, -18, 22, 30);
    ctx.fillStyle = '#5a4028';
    ctx.fillRect(-13, 16, 26, 46);
    ctx.fillStyle = '#5a4a8c';
    ctx.font = '700 15px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('STARWATCH', 0, 4);
  } else if (lm.kind === 'station') {
    ctx.fillStyle = 'rgba(50,55,40,0.3)';
    ctx.fillRect(-196, 52, 420, 26);
    // Platform and rails.
    ctx.fillStyle = '#b8a888';
    ctx.fillRect(-210, 34, 420, 44);
    ctx.strokeStyle = '#6d6d78';
    ctx.lineWidth = 5;
    for (const ry of [96, 122]) {
      ctx.beginPath(); ctx.moveTo(-320, ry); ctx.lineTo(320, ry); ctx.stroke();
    }
    ctx.strokeStyle = '#7a5a38';
    ctx.lineWidth = 6;
    for (let tx = -310; tx < 320; tx += 42) {
      ctx.beginPath(); ctx.moveTo(tx, 88); ctx.lineTo(tx, 130); ctx.stroke();
    }
    // Station house.
    ctx.fillStyle = '#e8d8b8';
    ctx.fillRect(-150, -84, 300, 120);
    ctx.fillStyle = '#7d4a3a';
    ctx.beginPath();
    ctx.moveTo(-168, -84); ctx.lineTo(0, -146); ctx.lineTo(168, -84); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#4e5a8c';
    ctx.fillRect(-196, -30, 392, 16);
    ctx.fillStyle = 'rgba(78,90,140,0.55)';
    ctx.fillRect(-196, -14, 392, 48);
    ctx.fillStyle = '#33415e';
    ctx.font = '700 26px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('EMBERFALL VALE', 0, -52);
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = darkness > 0.2 ? '#ffd98a' : '#5a7086';
      ctx.fillRect(-126 + i * 56, -36, 30, 44);
    }
    // A waiting little train: engine and two carriages.
    const trainX = 30 + Math.sin(time * 0.12) * 6;
    ctx.fillStyle = '#3e6d5a';
    ctx.beginPath(); ctx.roundRect(trainX - 210, 58, 150, 52, 12); ctx.fill();
    ctx.fillStyle = '#2e5244';
    ctx.fillRect(trainX - 110, 30, 56, 44);
    ctx.fillStyle = '#33415e';
    ctx.fillRect(trainX - 196, 34, 22, 30);
    ctx.fillStyle = 'rgba(245,245,245,0.75)';
    for (let i = 0; i < 3; i++) {
      const phase = (time * 0.3 + i / 3) % 1;
      ctx.beginPath();
      ctx.arc(trainX - 185 + phase * 30, 24 - phase * 46, 8 + phase * 13, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let car = 0; car < 2; car++) {
      const cx = trainX - 44 + car * 158;
      ctx.fillStyle = car ? '#a85b4a' : '#b5523c';
      ctx.beginPath(); ctx.roundRect(cx, 58, 146, 52, 10); ctx.fill();
      ctx.fillStyle = darkness > 0.2 ? '#ffe9a8' : '#d8ecf6';
      for (let wi = 0; wi < 4; wi++) ctx.fillRect(cx + 14 + wi * 34, 70, 24, 22);
    }
    ctx.fillStyle = '#2e2e38';
    for (let wx = -190; wx < 300; wx += 44) {
      ctx.beginPath(); ctx.arc(trainX + wx, 114, 11, 0, Math.PI * 2); ctx.fill();
    }
  } else if (lm.kind === 'hall') {
    ctx.fillStyle = 'rgba(50,55,40,0.3)';
    ctx.beginPath(); ctx.ellipse(16, 76, 168, 24, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#eed9b4';
    ctx.fillRect(-156, -30, 312, 104);
    // Arched market roof.
    ctx.fillStyle = '#a85b4a';
    ctx.beginPath();
    ctx.moveTo(-168, -30);
    ctx.quadraticCurveTo(0, -168, 168, -30);
    ctx.lineTo(150, -30);
    ctx.quadraticCurveTo(0, -132, -150, -30);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(90,45,30,0.5)';
    ctx.lineWidth = 4;
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 46, -34);
      ctx.quadraticCurveTo(i * 40, -108, i * 18, -128 + Math.abs(i) * 12);
      ctx.stroke();
    }
    for (let i = 0; i < 6; i++) {
      const ax = -128 + i * 52;
      ctx.fillStyle = darkness > 0.2 ? '#ffd98a' : '#7a5a38';
      ctx.beginPath();
      ctx.moveTo(ax, 74); ctx.lineTo(ax, 12);
      ctx.quadraticCurveTo(ax + 17, -14, ax + 34, 12);
      ctx.lineTo(ax + 34, 74); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#5a4028';
    ctx.font = '700 24px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('OLD MARKET HALL', 0, -52);
  } else if (lm.kind === 'jetty') {
    ctx.fillStyle = '#96714a';
    ctx.fillRect(-30, -16, 190, 34);
    ctx.strokeStyle = '#6d4f30';
    ctx.lineWidth = 4;
    for (let px = -20; px < 160; px += 30) {
      ctx.beginPath(); ctx.moveTo(px, -16); ctx.lineTo(px, 18); ctx.stroke();
    }
    ctx.fillStyle = '#5a4028';
    for (const px of [-18, 60, 140]) {
      ctx.beginPath(); ctx.arc(px, 24, 8, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(px, -24, 8, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = '#e8d8ae';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(150, 0, 16, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#c94f42';
    ctx.beginPath(); ctx.arc(150, -16, 6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(150, 16, 6, 0, Math.PI * 2); ctx.fill();
  } else if (lm.kind === 'windmill') {
    ctx.fillStyle = 'rgba(50,55,40,0.3)';
    ctx.beginPath(); ctx.ellipse(14, 70, 72, 18, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e8dcc2';
    ctx.beginPath();
    ctx.moveTo(-46, 68); ctx.lineTo(46, 68); ctx.lineTo(30, -96); ctx.lineTo(-30, -96);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c9b498';
    ctx.beginPath();
    ctx.moveTo(12, 68); ctx.lineTo(46, 68); ctx.lineTo(30, -96); ctx.lineTo(8, -96);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#8f4a3a';
    ctx.beginPath();
    ctx.moveTo(-40, -96); ctx.lineTo(0, -142); ctx.lineTo(40, -96); ctx.closePath(); ctx.fill();
    const rot = time * 0.42;
    ctx.save();
    ctx.translate(0, -104);
    ctx.rotate(rot);
    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.rotate((i / 4) * Math.PI * 2);
      ctx.strokeStyle = '#6d4a2e';
      ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -118); ctx.stroke();
      ctx.fillStyle = 'rgba(244,231,207,0.92)';
      ctx.fillRect(4, -116, 34, 78);
      ctx.strokeStyle = 'rgba(109,74,46,0.6)';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(4, -116, 34, 78);
      ctx.restore();
    }
    ctx.restore();
    ctx.fillStyle = '#5a4028';
    ctx.beginPath(); ctx.arc(0, -104, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(-12, 24, 24, 44);
    ctx.fillStyle = darkness > 0.2 ? '#ffd98a' : '#5a7086';
    ctx.fillRect(-10, -52, 20, 26);
  }
  ctx.restore();
}

export function drawCharacter(ctx, view, person, opts = {}) {
  const z = view.zoom;
  const x = view.sx(person.x);
  const y = view.sy(person.y);
  const scale = (opts.scale || 1) * z;
  const swing = person.moving ? Math.sin(person.walkPhase) : 0;
  const bob = person.moving ? Math.abs(Math.sin(person.walkPhase)) * 3 : Math.sin((opts.time || 0) * 2 + person.x) * 0.8;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  // Shadow.
  ctx.fillStyle = 'rgba(45,55,35,0.35)';
  ctx.beginPath(); ctx.ellipse(3, 16, 17, 6.5, 0, 0, Math.PI * 2); ctx.fill();
  const facingSide = Math.cos(person.facing) >= 0 ? 1 : -1;
  // Legs with a walking swing.
  ctx.strokeStyle = '#4a4238';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-5, 2 - bob);
  ctx.lineTo(-5 + swing * 9, 15);
  ctx.moveTo(5, 2 - bob);
  ctx.lineTo(5 - swing * 9, 15);
  ctx.stroke();
  // Boots.
  ctx.fillStyle = '#3a2e22';
  ctx.beginPath(); ctx.ellipse(-5 + swing * 9 + 2, 16, 6, 3.4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(5 - swing * 9 + 2, 16, 6, 3.4, 0, 0, Math.PI * 2); ctx.fill();
  // Coat body.
  ctx.fillStyle = person.coat;
  ctx.beginPath(); ctx.roundRect(-13, -24 - bob, 26, 30, 9); ctx.fill();
  ctx.fillStyle = shade(person.coat.startsWith('#') ? person.coat : '#888888', 0.78);
  ctx.fillRect(4, -24 - bob, 9, 30);
  // Belt and scarf stripe.
  ctx.fillStyle = '#e8c96a';
  ctx.fillRect(-13, -2 - bob, 26, 4.5);
  // Arms swinging opposite the legs.
  ctx.strokeStyle = person.coat;
  ctx.lineWidth = 7.5;
  ctx.beginPath();
  ctx.moveTo(-12, -18 - bob);
  ctx.lineTo(-17, -4 - bob - swing * 7);
  ctx.moveTo(12, -18 - bob);
  ctx.lineTo(17, -4 - bob + swing * 7);
  ctx.stroke();
  ctx.fillStyle = person.skin;
  ctx.beginPath(); ctx.arc(-17, -3 - bob - swing * 7, 4.4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(17, -3 - bob + swing * 7, 4.4, 0, Math.PI * 2); ctx.fill();
  if (person.satchel) {
    ctx.fillStyle = '#8c6a42';
    ctx.beginPath(); ctx.roundRect(6, -8 - bob, 15, 13, 3); ctx.fill();
    ctx.fillStyle = '#e8c96a';
    ctx.fillRect(11, -4 - bob, 5, 4);
    ctx.strokeStyle = '#6d4f30';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-10, -22 - bob); ctx.lineTo(13, -8 - bob); ctx.stroke();
  }
  // Head, hair and face turned toward travel.
  ctx.fillStyle = person.skin;
  ctx.beginPath(); ctx.arc(0, -34 - bob, 11.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = person.hair;
  ctx.beginPath(); ctx.arc(0, -37 - bob, 11.5, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
  ctx.fillRect(-11.5, -38 - bob, 23, 5);
  ctx.fillStyle = '#2e2e2e';
  ctx.beginPath(); ctx.arc(facingSide * 4.5, -33 - bob, 1.7, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(120,70,50,0.8)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(facingSide * 3, -29.5 - bob, 3.4, 0.15, Math.PI * 0.75);
  ctx.stroke();
  // Hats.
  const hat = person.hat || 'none';
  if (hat === 'cap') {
    ctx.fillStyle = '#33415e';
    ctx.beginPath(); ctx.arc(0, -39 - bob, 12, Math.PI, 0); ctx.fill();
    ctx.fillRect(facingSide > 0 ? 4 : -19, -40 - bob, 15, 4);
  } else if (hat === 'flat') {
    ctx.fillStyle = '#6d5a42';
    ctx.beginPath(); ctx.ellipse(0, -42 - bob, 14, 6, 0, 0, Math.PI * 2); ctx.fill();
  } else if (hat === 'beanie') {
    ctx.fillStyle = '#a83e3e';
    ctx.beginPath(); ctx.arc(0, -38 - bob, 12.4, Math.PI, 0); ctx.fill();
    ctx.fillRect(-12.4, -40 - bob, 24.8, 5);
    ctx.beginPath(); ctx.arc(0, -50 - bob, 4.4, 0, Math.PI * 2); ctx.fill();
  } else if (hat === 'hood') {
    ctx.strokeStyle = person.coat;
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(0, -34 - bob, 13.5, Math.PI * 0.8, Math.PI * 2.2); ctx.stroke();
  } else if (hat === 'scarf') {
    ctx.fillStyle = '#e8a13e';
    ctx.beginPath(); ctx.arc(0, -38 - bob, 12.6, Math.PI * 0.9, Math.PI * 2.1); ctx.fill();
    ctx.fillRect(-13, -27 - bob, 26, 6);
  } else if (hat === 'sun') {
    ctx.fillStyle = '#e8d44e';
    ctx.beginPath(); ctx.ellipse(0, -41 - bob, 19, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(0, -41 - bob, 10, Math.PI, 0); ctx.fill();
  } else if (hat === 'bun') {
    ctx.fillStyle = person.hair;
    ctx.beginPath(); ctx.arc(0, -47 - bob, 6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  // Name label and quest marker float above, unscaled text.
  if (opts.label) {
    ctx.font = '600 12px Georgia, serif';
    ctx.textAlign = 'center';
    const tw = ctx.measureText(opts.label).width + 14;
    ctx.fillStyle = 'rgba(38,32,24,0.72)';
    ctx.beginPath(); ctx.roundRect(x - tw / 2, y - 66 * scale, tw, 19, 9); ctx.fill();
    ctx.fillStyle = '#ffe9bd';
    ctx.textBaseline = 'middle';
    ctx.fillText(opts.label, x, y - 66 * scale + 10);
  }
  if (opts.marker) {
    const bobY = Math.sin((opts.time || 0) * 3.4) * 4;
    ctx.fillStyle = opts.marker === '!' ? '#e8a13e' : '#7fb3b0';
    ctx.beginPath(); ctx.arc(x, y - 86 * scale + bobY, 13, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fff3d8';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = '#3a2a16';
    ctx.font = '800 17px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(opts.marker, x, y - 86 * scale + bobY + 1);
  }
  if (opts.bubble) {
    ctx.font = '500 12.5px Georgia, serif';
    const tw = Math.min(190, ctx.measureText(opts.bubble).width + 20);
    const bx = clamp(x - tw / 2, 8, view.w - tw - 8);
    const by = y - 104 * scale;
    ctx.fillStyle = 'rgba(255,250,238,0.95)';
    ctx.beginPath(); ctx.roundRect(bx, by, tw, 26, 12); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x - 6, by + 24); ctx.lineTo(x + 6, by + 24); ctx.lineTo(x, by + 34);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#4a3a28';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(opts.bubble, bx + tw / 2, by + 13.5);
  }
}

export function drawVehicle(ctx, view, vehicle, time, darkness) {
  const z = view.zoom;
  const x = view.sx(vehicle.x);
  const y = view.sy(vehicle.y);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(vehicle.angle);
  ctx.scale(z, z);
  ctx.fillStyle = 'rgba(45,55,35,0.35)';
  ctx.beginPath(); ctx.ellipse(4, 14, vehicle.radius * 1.05, vehicle.radius * 0.42, 0, 0, Math.PI * 2); ctx.fill();
  if (vehicle.kind === 'scooter') {
    ctx.fillStyle = '#2e2e38';
    ctx.beginPath(); ctx.ellipse(-30, 0, 13, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(32, 0, 13, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = vehicle.colour;
    ctx.beginPath(); ctx.roundRect(-38, -11, 72, 22, 11); ctx.fill();
    ctx.fillStyle = shade(vehicle.colour, 1.2);
    ctx.beginPath(); ctx.roundRect(8, -9, 30, 18, 9); ctx.fill();
    ctx.fillStyle = '#4a3421';
    ctx.beginPath(); ctx.roundRect(-30, -8, 30, 16, 7); ctx.fill();
    ctx.strokeStyle = '#8c8ca2';
    ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(34, 0); ctx.lineTo(44, -14); ctx.moveTo(44, 14); ctx.lineTo(34, 0); ctx.stroke();
    ctx.fillStyle = darkness > 0.15 ? '#ffe9a8' : '#d8ecf6';
    ctx.beginPath(); ctx.arc(42, 0, 6.5, 0, Math.PI * 2); ctx.fill();
    // Delivery box with a letter glyph.
    ctx.fillStyle = '#f4e7cf';
    ctx.beginPath(); ctx.roundRect(-56, -15, 26, 30, 5); ctx.fill();
    ctx.strokeStyle = '#c9552e';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(-51, -8, 16, 12);
    ctx.beginPath(); ctx.moveTo(-51, -8); ctx.lineTo(-43, 0); ctx.lineTo(-35, -8); ctx.stroke();
  } else if (vehicle.kind === 'car') {
    ctx.fillStyle = '#23232e';
    for (const [wx, wy] of [[-38, -24], [38, -24], [-38, 24], [38, 24]]) {
      ctx.beginPath(); ctx.roundRect(wx - 13, wy - 7, 26, 14, 6); ctx.fill();
    }
    ctx.fillStyle = vehicle.colour;
    ctx.beginPath(); ctx.roundRect(-58, -27, 116, 54, 17); ctx.fill();
    ctx.fillStyle = shade(vehicle.colour, 1.16);
    ctx.beginPath(); ctx.roundRect(-58, -27, 116, 20, 15); ctx.fill();
    ctx.fillStyle = '#bcd9ea';
    ctx.beginPath(); ctx.roundRect(-24, -21, 48, 42, 11); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath(); ctx.roundRect(-18, -18, 18, 36, 8); ctx.fill();
    ctx.fillStyle = shade(vehicle.colour, 0.82);
    ctx.beginPath(); ctx.roundRect(28, -24, 26, 48, 10); ctx.fill();
    ctx.fillStyle = '#f4e7cf';
    ctx.fillRect(-52, -16, 18, 32);
    ctx.fillStyle = '#c9552e';
    ctx.font = '800 13px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('POST', -43, 4);
    ctx.fillStyle = darkness > 0.15 ? '#ffe9a8' : '#eef6fa';
    ctx.beginPath(); ctx.ellipse(57, -16, 6, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(57, 16, 6, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c94f42';
    ctx.fillRect(-60, -20, 5, 11);
    ctx.fillRect(-60, 9, 5, 11);
  } else {
    // Rowboat: hull, benches, oars dipping with speed.
    const row = Math.sin(time * (2 + Math.abs(vehicle.speed) / 60)) * clamp(Math.abs(vehicle.speed) / 160, 0, 1);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(-16, 0, 62, 30, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = vehicle.colour;
    ctx.beginPath();
    ctx.moveTo(58, 0);
    ctx.quadraticCurveTo(30, -26, -44, -22);
    ctx.lineTo(-52, 0);
    ctx.lineTo(-44, 22);
    ctx.quadraticCurveTo(30, 26, 58, 0);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c9a87a';
    ctx.beginPath();
    ctx.moveTo(48, 0);
    ctx.quadraticCurveTo(24, -19, -38, -16);
    ctx.lineTo(-44, 0);
    ctx.lineTo(-38, 16);
    ctx.quadraticCurveTo(24, 19, 48, 0);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#8c6a42';
    ctx.fillRect(-26, -17, 12, 34);
    ctx.fillRect(8, -18, 12, 36);
    ctx.strokeStyle = '#6d4f30';
    ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-8, -14); ctx.lineTo(-30 - row * 14, -52); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-8, 14); ctx.lineTo(-30 - row * 14, 52); ctx.stroke();
    ctx.fillStyle = '#c94f42';
    ctx.beginPath(); ctx.arc(38, 0, 7, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawRouteAndMarkers(ctx, view, state) {
  const { route, target, waypoint, time } = state;
  if (route && route.length > 1) {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    poly(ctx, view, route);
    ctx.strokeStyle = 'rgba(58,42,22,0.55)';
    ctx.lineWidth = 9;
    ctx.setLineDash([2, 17]);
    ctx.lineDashOffset = -time * 30;
    ctx.stroke();
    poly(ctx, view, route);
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 6;
    ctx.setLineDash([2, 17]);
    ctx.lineDashOffset = -time * 30;
    ctx.stroke();
    ctx.setLineDash([]);
  }
  if (target) {
    const x = view.sx(target.x);
    const y = view.sy(target.y);
    if (x > -80 && x < view.w + 80 && y > -120 && y < view.h + 80) {
      const beam = ctx.createLinearGradient(0, y - 190, 0, y);
      beam.addColorStop(0, 'rgba(255,209,102,0)');
      beam.addColorStop(1, 'rgba(255,209,102,0.4)');
      ctx.fillStyle = beam;
      ctx.fillRect(x - 17, y - 190, 34, 190);
      const ring = 30 + pulse(time, 3.6) * 16;
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(x, y, ring, ring * 0.42, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#e8a13e';
      ctx.beginPath(); ctx.arc(x, y - 58 - pulse(time, 3.6) * 10, 17, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fff3d8';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = '#3a2a16';
      ctx.font = '800 20px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('!', x, y - 57 - pulse(time, 3.6) * 10);
    }
  }
  if (waypoint) {
    const x = view.sx(waypoint.x);
    const y = view.sy(waypoint.y);
    if (x > -60 && x < view.w + 60 && y > -80 && y < view.h + 60) {
      ctx.strokeStyle = '#7fd4c9';
      ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 52); ctx.stroke();
      ctx.fillStyle = '#3fa8a0';
      ctx.beginPath();
      ctx.moveTo(x, y - 52); ctx.lineTo(x + 30, y - 43); ctx.lineTo(x, y - 34);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(127,212,201,0.8)';
      ctx.beginPath(); ctx.ellipse(x, y, 24 + pulse(time, 3) * 8, 10, 0, 0, Math.PI * 2); ctx.stroke();
    }
  }
}

function drawBadges(ctx, view, badges, time, darkness) {
  for (const badge of badges) {
    if (badge.taken || !view.visible(badge.x, badge.y, 90)) continue;
    const x = view.sx(badge.x);
    const y = view.sy(badge.y) - 14 - pulse(time, 2.6, badge.id) * 8;
    const glow = ctx.createRadialGradient(x, y, 2, x, y, 44);
    glow.addColorStop(0, `rgba(255,190,90,${0.55 + darkness * 0.3})`);
    glow.addColorStop(1, 'rgba(255,190,90,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(x, y, 44, 0, Math.PI * 2); ctx.fill();
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(time * 1.8 + badge.id) * 0.22);
    ctx.fillStyle = '#e8a13e';
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const r = i % 2 ? 8 : 17;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff0c8';
    ctx.beginPath(); ctx.arc(0, 0, 5.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

function drawCat(ctx, view, cat, time) {
  if (!cat || !view.visible(cat.x, cat.y, 90)) return;
  const x = view.sx(cat.x);
  const y = view.sy(cat.y);
  const z = view.zoom;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(z, z);
  ctx.fillStyle = 'rgba(45,55,35,0.32)';
  ctx.beginPath(); ctx.ellipse(2, 9, 17, 5.5, 0, 0, Math.PI * 2); ctx.fill();
  const tail = Math.sin(time * 3.2) * 0.5;
  ctx.strokeStyle = '#d97b2e';
  ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-14, 0);
  ctx.quadraticCurveTo(-26, -8 + tail * 8, -24, -20 + tail * 10);
  ctx.stroke();
  ctx.fillStyle = '#e8913e';
  ctx.beginPath(); ctx.ellipse(0, 0, 18, 11, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(16, -6, 9.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(9, -13); ctx.lineTo(11, -22); ctx.lineTo(16, -14);
  ctx.moveTo(18, -14); ctx.lineTo(23, -22); ctx.lineTo(25, -12);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#b85f1e';
  for (let i = 0; i < 3; i++) ctx.fillRect(-10 + i * 8, -10, 4, 12);
  ctx.fillStyle = '#2e2e2e';
  ctx.beginPath(); ctx.arc(19, -7, 1.7, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.font = '600 11.5px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(38,32,24,0.72)';
  const label = 'Biscuit the cat';
  const tw = ctx.measureText(label).width + 14;
  ctx.beginPath(); ctx.roundRect(x - tw / 2, y - 52 * z, tw, 18, 9); ctx.fill();
  ctx.fillStyle = '#ffe9bd';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x, y - 52 * z + 9.5);
}

export function drawWorld(ctx, view, state) {
  const { world, time, hour, player, npcs, vehicles, npcMarker, cat } = state;
  const darkness = darknessAt(hour);
  drawTerrain(ctx, view, time);
  // Flower meadows and rocks under the roads' edges.
  for (const flower of world.flowers) {
    if (!view.visible(flower.x, flower.y, 40)) continue;
    const colours = ['#e87a9a', '#f4e7a8', '#ffffff', '#c98ae0', '#e8a13e'];
    ctx.fillStyle = colours[Math.floor(flower.hue * colours.length)];
    ctx.beginPath();
    ctx.arc(view.sx(flower.x), view.sy(flower.y), Math.max(1.6, 3.4 * view.zoom), 0, Math.PI * 2);
    ctx.fill();
  }
  drawWater(ctx, view, time, darkness);
  drawRoads(ctx, view);
  for (const rock of world.rocks) {
    if (!view.visible(rock.x, rock.y, 80)) continue;
    ctx.fillStyle = '#9a8f7d';
    ctx.beginPath();
    ctx.ellipse(view.sx(rock.x), view.sy(rock.y), rock.r * view.zoom, rock.r * 0.62 * view.zoom, rock.seed, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.ellipse(view.sx(rock.x) - rock.r * 0.3 * view.zoom, view.sy(rock.y) - rock.r * 0.24 * view.zoom, rock.r * 0.5 * view.zoom, rock.r * 0.28 * view.zoom, rock.seed, 0, Math.PI * 2);
    ctx.fill();
  }
  drawRouteAndMarkers(ctx, view, state);
  drawBadges(ctx, view, world.badges, time, darkness);

  // Depth-sorted solid things: stalls, props, buildings, trees, landmarks,
  // vehicles, people. Sorting by ground Y keeps overlaps believable.
  const solids = [];
  for (const s of world.stalls) solids.push({ y: s.y + s.h / 2, draw: () => drawStall(ctx, view, s) });
  for (const p of world.props) solids.push({ y: p.y, draw: () => drawProp(ctx, view, p) });
  for (const b of world.buildings) solids.push({ y: b.y + b.h, draw: () => drawBuilding(ctx, view, b, time, darkness) });
  for (const t of world.trees) solids.push({ y: t.y + 10, draw: () => drawTree(ctx, view, t, time) });
  for (const lm of LANDMARKS) solids.push({ y: lm.y + 70, draw: () => drawLandmark(ctx, view, lm, time, darkness, hour) });
  for (const v of vehicles) {
    if (player.vehicle !== v) solids.push({ y: v.y + 16, draw: () => drawVehicle(ctx, view, v, time, darkness) });
  }
  for (const npc of npcs) {
    solids.push({
      y: npc.y + 16,
      draw: () => drawCharacter(ctx, view, npc, {
        time,
        label: view.zoom > 0.5 ? npc.name : null,
        marker: npcMarker ? npcMarker(npc) : null,
        bubble: npc.bubbleText && time < (npc.bubbleUntil || 0) && view.zoom > 0.55 ? npc.bubbleText : null,
      }),
    });
  }
  if (cat) solids.push({ y: cat.y + 10, draw: () => drawCat(ctx, view, cat, time) });
  solids.push({
    y: player.y + 18,
    draw: () => {
      if (player.vehicle) {
        drawVehicle(ctx, view, player.vehicle, time, darkness);
        if (player.vehicle.kind !== 'car') {
          const rider = { ...player, x: player.x - Math.cos(player.vehicle.angle) * 8, y: player.y - 16 / view.zoom };
          drawCharacter(ctx, view, rider, { time, scale: 0.92 });
        }
      } else {
        drawCharacter(ctx, view, player, { time, label: 'You · Courier' });
      }
    },
  });
  solids.sort((a, b) => a.y - b.y);
  for (const solid of solids) solid.draw();

  // District name signs fade in when you are looking at the area.
  if (view.zoom < 0.85) {
    ctx.textAlign = 'center';
    for (const d of DISTRICTS) {
      if (!view.visible(d.x, d.y, 300)) continue;
      ctx.font = '700 21px Georgia, serif';
      const label = d.name.toUpperCase();
      const tw = ctx.measureText(label).width + 30;
      const x = view.sx(d.x);
      const y = view.sy(d.y - d.r * 0.72);
      ctx.fillStyle = 'rgba(38,32,24,0.55)';
      ctx.beginPath(); ctx.roundRect(x - tw / 2, y - 16, tw, 32, 16); ctx.fill();
      ctx.fillStyle = '#ffe9bd';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, x, y + 1);
    }
  }
}

export function drawLighting(ctx, view, state) {
  const { hour, time, world, player, weather, upgrades } = state;
  const darkness = darknessAt(hour);
  const dusk = duskGlowAt(hour);
  if (dusk > 0.04) {
    const grad = ctx.createLinearGradient(0, 0, view.w, view.h);
    grad.addColorStop(0, `rgba(255,140,70,${0.16 * dusk})`);
    grad.addColorStop(0.6, `rgba(255,110,90,${0.08 * dusk})`);
    grad.addColorStop(1, `rgba(90,70,140,${0.12 * dusk})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, view.w, view.h);
  }
  if (darkness > 0.02) {
    ctx.fillStyle = `rgba(18,26,58,${darkness * 0.62})`;
    ctx.fillRect(0, 0, view.w, view.h);
    // Star sparkle in the dark, densest toward the top of the frame.
    if (darkness > 0.34) {
      for (let i = 0; i < 90; i++) {
        const sx = ((i * 197.3) % view.w);
        const sy = ((i * 89.7) % (view.h * 0.55));
        const tw = 0.35 + 0.65 * Math.abs(Math.sin(time * 1.6 + i * 1.7));
        ctx.fillStyle = `rgba(255,250,225,${(darkness - 0.3) * tw})`;
        ctx.beginPath();
        ctx.arc(sx, sy, i % 9 === 0 ? 2.1 : 1.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    // Street lamps.
    for (const lamp of world.lamps) {
      if (!view.visible(lamp.x, lamp.y, 160)) continue;
      const x = view.sx(lamp.x);
      const y = view.sy(lamp.y);
      const flicker = 0.9 + 0.1 * Math.sin(time * 7 + lamp.flicker);
      const r = 92 * view.zoom * flicker;
      const glow = ctx.createRadialGradient(x, y - 30 * view.zoom, 2, x, y - 30 * view.zoom, r);
      glow.addColorStop(0, `rgba(255,205,120,${0.5 * darkness})`);
      glow.addColorStop(1, 'rgba(255,205,120,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(x, y - 30 * view.zoom, r, 0, Math.PI * 2); ctx.fill();
    }
    // Lighthouse beam sweeping the lake.
    const lh = LANDMARKS.find((l) => l.id === 'lighthouse');
    if (lh && view.visible(lh.x, lh.y, 1500)) {
      const x = view.sx(lh.x);
      const y = view.sy(lh.y) - 214 * view.zoom;
      const angle = time * 0.36;
      for (const flip of [0, Math.PI]) {
        const a = angle + flip;
        const len = 980 * view.zoom;
        const grad = ctx.createRadialGradient(x, y, 4, x, y, len);
        grad.addColorStop(0, `rgba(255,240,190,${0.42 * darkness})`);
        grad.addColorStop(1, 'rgba(255,240,190,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.arc(x, y, len, a - 0.11, a + 0.11);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = `rgba(255,244,200,${0.9 * darkness})`;
      ctx.beginPath(); ctx.arc(x, y, 13 * view.zoom, 0, Math.PI * 2); ctx.fill();
    }
    // Player lantern and vehicle headlights.
    const px = view.sx(player.x);
    const py = view.sy(player.y) - 18 * view.zoom;
    const lanternR = (upgrades && upgrades.lantern ? 250 : 165) * view.zoom;
    const lantern = ctx.createRadialGradient(px, py, 2, px, py, lanternR);
    lantern.addColorStop(0, `rgba(255,214,150,${0.4 * darkness})`);
    lantern.addColorStop(1, 'rgba(255,214,150,0)');
    ctx.fillStyle = lantern;
    ctx.beginPath(); ctx.arc(px, py, lanternR, 0, Math.PI * 2); ctx.fill();
    if (player.vehicle && player.vehicle.kind !== 'boat') {
      const v = player.vehicle;
      const hx = view.sx(v.x + Math.cos(v.angle) * 52);
      const hy = view.sy(v.y + Math.sin(v.angle) * 52);
      const len = 430 * view.zoom;
      const grad = ctx.createRadialGradient(hx, hy, 4, hx, hy, len);
      grad.addColorStop(0, `rgba(255,238,190,${0.55 * Math.max(darkness, 0.25)})`);
      grad.addColorStop(1, 'rgba(255,238,190,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.arc(hx, hy, len, v.angle - 0.3, v.angle + 0.3);
      ctx.closePath();
      ctx.fill();
    }
    // Fireflies in the dark meadows.
    if (darkness > 0.36 && weather !== 'rain') {
      for (let i = 0; i < 42; i++) {
        const fx = ((i * 311.7 + Math.sin(time * 0.4 + i) * 60) % view.w + view.w) % view.w;
        const fy = ((i * 173.3 + Math.cos(time * 0.33 + i * 2) * 44) % view.h + view.h) % view.h;
        const tw = Math.max(0, Math.sin(time * 2.2 + i * 2.6));
        ctx.fillStyle = `rgba(220,255,160,${tw * 0.75})`;
        ctx.beginPath(); ctx.arc(fx, fy, 2.2, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
  }
  // Lamp posts themselves, drawn over the dark so they read as objects.
  if (darkness > 0.05) {
    for (const lamp of world.lamps) {
      if (!view.visible(lamp.x, lamp.y, 90)) continue;
      const x = view.sx(lamp.x);
      const y = view.sy(lamp.y);
      ctx.strokeStyle = '#3a3f4a';
      ctx.lineWidth = Math.max(1.6, 4 * view.zoom);
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 42 * view.zoom); ctx.stroke();
      ctx.fillStyle = '#ffe2a0';
      ctx.beginPath(); ctx.arc(x, y - 46 * view.zoom, Math.max(2.6, 6.5 * view.zoom), 0, Math.PI * 2); ctx.fill();
    }
  }
  drawWeather(ctx, view, state);
}

function drawWeather(ctx, view, state) {
  const { weather, time } = state;
  if (weather === 'fog') {
    ctx.fillStyle = 'rgba(226,232,238,0.34)';
    ctx.fillRect(0, 0, view.w, view.h);
    for (let i = 0; i < 7; i++) {
      const y = ((i * 149 + time * 14) % (view.h + 220)) - 110;
      const grad = ctx.createLinearGradient(0, y - 70, 0, y + 70);
      grad.addColorStop(0, 'rgba(240,245,248,0)');
      grad.addColorStop(0.5, 'rgba(240,245,248,0.30)');
      grad.addColorStop(1, 'rgba(240,245,248,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, y - 70, view.w, 140);
    }
  } else if (weather === 'rain') {
    ctx.fillStyle = 'rgba(70,90,120,0.16)';
    ctx.fillRect(0, 0, view.w, view.h);
    ctx.strokeStyle = 'rgba(205,228,248,0.55)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i < 150; i++) {
      const rx = ((i * 167.3 + time * 260) % (view.w + 80)) - 40;
      const ry = ((i * 241.7 + time * 720) % (view.h + 60)) - 30;
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 7, ry + 24);
    }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(220,240,255,0.4)';
    for (let i = 0; i < 26; i++) {
      const rx = (i * 211.3) % view.w;
      const ry = (i * 157.9) % view.h;
      const rr = 3 + ((time * 22 + i * 7) % 13);
      ctx.beginPath();
      ctx.ellipse(rx, ry, rr, rr * 0.4, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

export function drawFireworks(ctx, view, fireworks) {
  for (const fw of fireworks) {
    const x = view.sx(fw.x);
    const y = view.sy(fw.y) - fw.height;
    for (const p of fw.particles) {
      ctx.fillStyle = p.colour;
      ctx.globalAlpha = clamp(p.life, 0, 1);
      ctx.beginPath();
      ctx.arc(x + p.x, y + p.y, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

export { withAlpha };
