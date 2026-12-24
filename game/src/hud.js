// Heads-up display for Emberfall Vale: quest tracker, minimap, full valley
// map with legend, journal, help, shop and dialogue panels, title screen,
// toasts and the off-screen objective arrow. All drawn on the game canvas.

import { clamp, wrapText, fillRoundRect, formatDistance, formatClock, pulse } from './util.js';
import {
  WORLD_W, WORLD_H, DISTRICTS, LANDMARKS, ROADS, PATHS, RIVER_POINTS,
  RIVER_HALF, LAKE, POND, BRIDGES,
} from './world.js';
import { MAIN_QUESTS, SIDE_QUESTS, ACHIEVEMENTS } from './quests.js';
import { KEY_HELP } from './input.js';

const PANEL = 'rgba(34,28,20,0.82)';
const PANEL_EDGE = 'rgba(255,217,150,0.55)';
const INK = '#fff3d8';
const DIM = '#d8c9a8';
const GOLD = '#ffd166';

export function minimapRect(w) {
  return { x: w - 252, y: 16, w: 236, h: 182 };
}

function panel(ctx, x, y, w, h, r = 14) {
  fillRoundRect(ctx, x, y, w, h, r, PANEL, PANEL_EDGE);
}

function text(ctx, str, x, y, font, colour = INK, align = 'left') {
  ctx.font = font;
  ctx.fillStyle = colour;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
}

// Shared simplified map drawing used by both the minimap and the big map.
// transform maps world coordinates to screen: {ox, oy, scale}.
function drawMapBase(ctx, t, opts = {}) {
  const X = (wx) => t.ox + wx * t.scale;
  const Y = (wy) => t.oy + wy * t.scale;
  ctx.save();
  ctx.beginPath();
  ctx.rect(t.ox, t.oy, WORLD_W * t.scale, WORLD_H * t.scale);
  ctx.clip();
  ctx.fillStyle = opts.parchment ? '#e9dcbc' : '#7fae66';
  ctx.fillRect(t.ox, t.oy, WORLD_W * t.scale, WORLD_H * t.scale);
  // District tints.
  for (const d of DISTRICTS) {
    ctx.fillStyle = d.tint + (opts.parchment ? '55' : '66');
    ctx.beginPath();
    ctx.ellipse(X(d.x), Y(d.y), d.r * t.scale, d.r * 0.8 * t.scale, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Forest mass in Pinewood.
  ctx.fillStyle = opts.parchment ? 'rgba(80,130,85,0.5)' : 'rgba(52,105,66,0.65)';
  ctx.beginPath();
  ctx.ellipse(X(3680), Y(720), 620 * t.scale, 520 * t.scale, 0, 0, Math.PI * 2);
  ctx.fill();
  // River and lakes.
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  RIVER_POINTS.forEach((p, i) => {
    if (i === 0) ctx.moveTo(X(p.x), Y(p.y));
    else ctx.lineTo(X(p.x), Y(p.y));
  });
  ctx.strokeStyle = '#4a90b8';
  ctx.lineWidth = Math.max(3, RIVER_HALF * 2 * t.scale);
  ctx.stroke();
  for (const body of [LAKE, POND]) {
    ctx.fillStyle = '#4a90b8';
    ctx.beginPath();
    ctx.ellipse(X(body.x), Y(body.y), body.rx * t.scale, body.ry * t.scale, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Paths then roads.
  for (const path of PATHS) {
    ctx.beginPath();
    path.points.forEach((p, i) => {
      if (i === 0) ctx.moveTo(X(p.x), Y(p.y));
      else ctx.lineTo(X(p.x), Y(p.y));
    });
    ctx.strokeStyle = opts.parchment ? '#c4a878' : '#c9b183';
    ctx.lineWidth = Math.max(1.2, path.width * t.scale);
    ctx.stroke();
  }
  for (const road of ROADS) {
    ctx.beginPath();
    road.points.forEach((p, i) => {
      if (i === 0) ctx.moveTo(X(p.x), Y(p.y));
      else ctx.lineTo(X(p.x), Y(p.y));
    });
    ctx.strokeStyle = opts.parchment ? '#a8845a' : '#e5d3a8';
    ctx.lineWidth = Math.max(2, road.width * t.scale);
    ctx.stroke();
  }
  // Bridges highlighted.
  for (const bridge of BRIDGES) {
    ctx.fillStyle = '#8c6a42';
    ctx.fillRect(X(bridge.x - bridge.w / 2), Y(bridge.y - bridge.h / 2), bridge.w * t.scale, Math.max(3, bridge.h * t.scale));
  }
  ctx.restore();
  return { X, Y };
}

function drawMapMarkers(ctx, t, state, opts = {}) {
  const X = (wx) => t.ox + wx * t.scale;
  const Y = (wy) => t.oy + wy * t.scale;
  const time = state.time;
  // Route line.
  if (state.route && state.route.length > 1) {
    ctx.beginPath();
    state.route.forEach((p, i) => {
      if (i === 0) ctx.moveTo(X(p.x), Y(p.y));
      else ctx.lineTo(X(p.x), Y(p.y));
    });
    ctx.strokeStyle = '#e8a13e';
    ctx.lineWidth = opts.big ? 4 : 3;
    ctx.setLineDash([7, 6]);
    ctx.lineDashOffset = -time * 22;
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // Revealed badges.
  if (state.revealedBadges) {
    ctx.fillStyle = '#e8a13e';
    for (const badge of state.world.badges) {
      if (badge.taken || !state.revealedBadges.has(badge.id)) continue;
      ctx.beginPath();
      ctx.arc(X(badge.x), Y(badge.y), opts.big ? 5 : 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Landmark icons.
  for (const lm of LANDMARKS) {
    const x = X(lm.x);
    const y = Y(lm.y);
    ctx.fillStyle = '#33415e';
    ctx.beginPath();
    ctx.arc(x, y, opts.big ? 13 : 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffe9bd';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    text(ctx, lm.icon, x, y + (opts.big ? 5 : 4), `800 ${opts.big ? 14 : 10.5}px Georgia, serif`, '#ffe9bd', 'center');
    if (opts.big) {
      text(ctx, lm.name, x, y + 30, '600 12.5px Georgia, serif', '#4a3a28', 'center');
    }
  }
  // Waypoint flag.
  if (state.waypoint) {
    const x = X(state.waypoint.x);
    const y = Y(state.waypoint.y);
    ctx.strokeStyle = '#2e7d76';
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 20); ctx.stroke();
    ctx.fillStyle = '#3fa8a0';
    ctx.beginPath();
    ctx.moveTo(x, y - 20); ctx.lineTo(x + 15, y - 15); ctx.lineTo(x, y - 10);
    ctx.closePath(); ctx.fill();
  }
  // Quest target.
  if (state.target) {
    const x = X(state.target.x);
    const y = Y(state.target.y);
    const ring = (opts.big ? 17 : 13) + pulse(time, 3.6) * 6;
    ctx.strokeStyle = '#e8a13e';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, y, ring, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#e8a13e';
    ctx.beginPath(); ctx.arc(x, y, opts.big ? 13 : 10.5, 0, Math.PI * 2); ctx.fill();
    text(ctx, '!', x, y + 6, `800 ${opts.big ? 17 : 14}px Georgia, serif`, '#3a2a16', 'center');
  }
  // Player arrow.
  const px = X(state.player.x);
  const py = Y(state.player.y);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(state.player.facing);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#c9552e';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(opts.big ? 15 : 12, 0);
  ctx.lineTo(-9, -8);
  ctx.lineTo(-4, 0);
  ctx.lineTo(-9, 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function drawMinimap(ctx, state) {
  const rect = minimapRect(state.w);
  panel(ctx, rect.x - 6, rect.y - 6, rect.w + 12, rect.h + 40, 16);
  const scale = Math.min(rect.w / WORLD_W, rect.h / WORLD_H);
  const t = {
    ox: rect.x + (rect.w - WORLD_W * scale) / 2,
    oy: rect.y + (rect.h - WORLD_H * scale) / 2,
    scale,
  };
  drawMapBase(ctx, t);
  drawMapMarkers(ctx, t, state);
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(t.ox, t.oy, WORLD_W * scale, WORLD_H * scale);
  text(ctx, 'N', rect.x + rect.w - 8, rect.y + 15, '800 13px Georgia, serif', GOLD, 'center');
  const district = state.districtName || 'Emberfall Vale';
  text(ctx, district, rect.x + 4, rect.y + rect.h + 24, '700 14.5px Georgia, serif', INK);
  text(ctx, 'M map · click = waypoint', rect.x + rect.w, rect.y + rect.h + 24, '500 11px Georgia, serif', DIM, 'right');
  return rect;
}

export function bigMapTransform(w, h) {
  const legendW = 252;
  const availW = w - legendW - 70;
  const availH = h - 138;
  const scale = Math.min(availW / WORLD_W, availH / WORLD_H);
  return {
    ox: 36 + (availW - WORLD_W * scale) / 2,
    oy: 96 + (availH - WORLD_H * scale) / 2,
    scale,
    legendX: w - legendW - 24,
  };
}

export function drawBigMap(ctx, state) {
  const { w, h } = state;
  ctx.fillStyle = 'rgba(24,20,14,0.88)';
  ctx.fillRect(0, 0, w, h);
  text(ctx, 'EMBERFALL VALE', 40, 48, '800 30px Georgia, serif', GOLD);
  text(ctx, 'Click anywhere to set a navigation waypoint · M or Esc to close', 40, 70, '500 14px Georgia, serif', DIM);
  const t = bigMapTransform(w, h);
  // Parchment sheet.
  fillRoundRect(ctx, t.ox - 12, t.oy - 12, WORLD_W * t.scale + 24, WORLD_H * t.scale + 24, 14, '#efe2c2', '#a8845a');
  drawMapBase(ctx, t, { parchment: true });
  // Explored fog: cells you have not visited stay misty.
  if (state.explored) {
    const cell = 275;
    ctx.save();
    ctx.beginPath();
    ctx.rect(t.ox, t.oy, WORLD_W * t.scale, WORLD_H * t.scale);
    ctx.clip();
    ctx.fillStyle = 'rgba(120,125,140,0.30)';
    for (let gy = 0; gy < WORLD_H / cell; gy++) {
      for (let gx = 0; gx < WORLD_W / cell; gx++) {
        if (!state.explored.has(`${gx},${gy}`)) {
          ctx.fillRect(t.ox + gx * cell * t.scale, t.oy + gy * cell * t.scale, cell * t.scale + 1, cell * t.scale + 1);
        }
      }
    }
    ctx.restore();
  }
  // District names.
  for (const d of DISTRICTS) {
    const x = t.ox + d.x * t.scale;
    const y = t.oy + (d.y - d.r * 0.55) * t.scale;
    ctx.font = '800 16px Georgia, serif';
    const label = d.name.toUpperCase();
    const tw = ctx.measureText(label).width + 22;
    fillRoundRect(ctx, x - tw / 2, y - 15, tw, 29, 14, 'rgba(58,42,22,0.72)');
    text(ctx, label, x, y + 5, '800 15px Georgia, serif', '#ffe9bd', 'center');
  }
  drawMapMarkers(ctx, t, state, { big: true });
  ctx.strokeStyle = '#a8845a';
  ctx.lineWidth = 2;
  ctx.strokeRect(t.ox, t.oy, WORLD_W * t.scale, WORLD_H * t.scale);
  text(ctx, 'N ↑', t.ox + WORLD_W * t.scale - 26, t.oy + 26, '800 17px Georgia, serif', '#4a3a28', 'center');

  // Legend column.
  const lx = t.legendX;
  panel(ctx, lx, 78, 228, h - 104, 16);
  text(ctx, 'LANDMARKS', lx + 18, 104, '800 16px Georgia, serif', GOLD);
  let ly = 128;
  for (const lm of LANDMARKS) {
    ctx.fillStyle = '#33415e';
    ctx.beginPath(); ctx.arc(lx + 28, ly - 5, 11, 0, Math.PI * 2); ctx.fill();
    text(ctx, lm.icon, lx + 28, ly, '800 12px Georgia, serif', '#ffe9bd', 'center');
    text(ctx, lm.name, lx + 48, ly, '600 13.5px Georgia, serif', INK);
    ly += 24;
  }
  ly += 6;
  text(ctx, 'ROUTES', lx + 18, ly, '800 16px Georgia, serif', GOLD);
  ly += 23;
  const routeRows = [
    ['#e8a13e', 'Dashed amber: quest route (via bridges)'],
    ['#3fa8a0', 'Teal flag: your waypoint'],
    ['#ffffff', 'White arrow: you, the courier'],
    ['#e8a13e', 'Amber dots: revealed ember badges'],
  ];
  for (const [colour, label] of routeRows) {
    ctx.fillStyle = colour;
    ctx.beginPath(); ctx.arc(lx + 28, ly - 5, 6, 0, Math.PI * 2); ctx.fill();
    const lines = wrapText(ctx, label, 160);
    ctx.font = '500 12.5px Georgia, serif';
    lines.forEach((line, i) => text(ctx, line, lx + 48, ly + i * 15, '500 12.5px Georgia, serif', DIM));
    ly += Math.max(21, lines.length * 15 + 4);
  }
  ly += 2;
  text(ctx, 'DISTRICTS', lx + 18, ly, '800 16px Georgia, serif', GOLD);
  ly += 22;
  for (const d of DISTRICTS) {
    ctx.fillStyle = d.tint;
    ctx.beginPath(); ctx.arc(lx + 28, ly - 5, 7, 0, Math.PI * 2); ctx.fill();
    text(ctx, d.name, lx + 48, ly, '600 13px Georgia, serif', INK);
    ly += 20;
  }
  return t;
}

function drawQuestTracker(ctx, state) {
  const { quest, stage, targetDist } = state;
  const x = 16;
  const y = 16;
  const w = 352;
  if (!quest) {
    panel(ctx, x, y, w, 86);
    text(ctx, '★ THE VALE IS YOURS', x + 16, y + 30, '800 16px Georgia, serif', GOLD);
    const lines = wrapText(ctx, 'Main story complete. Hunt the 30 ember badges, help neighbours, watch the festival lights.', w - 32);
    ctx.font = '500 13.5px Georgia, serif';
    lines.forEach((line, i) => text(ctx, line, x + 16, y + 54 + i * 18, '500 13.5px Georgia, serif', DIM));
    return y + 86;
  }
  ctx.font = '600 14.5px Georgia, serif';
  const stageLines = wrapText(ctx, stage ? stage.text : '', w - 96);
  const h = 64 + stageLines.length * 19;
  panel(ctx, x, y, w, h);
  ctx.fillStyle = '#e8a13e';
  ctx.beginPath(); ctx.arc(x + 30, y + 34, 17, 0, Math.PI * 2); ctx.fill();
  text(ctx, '!', x + 30, y + 41, '800 21px Georgia, serif', '#3a2a16', 'center');
  text(ctx, quest.title.toUpperCase(), x + 58, y + 30, '800 15.5px Georgia, serif', GOLD);
  stageLines.forEach((line, i) => {
    text(ctx, line, x + 58, y + 54 + i * 19, '600 14.5px Georgia, serif', INK);
  });
  text(ctx, `Reward ${quest.reward} coins · +${quest.fame} fame`, x + 58, y + h - 12, '500 12px Georgia, serif', DIM);
  if (targetDist != null) {
    text(ctx, `➤ ${formatDistance(targetDist)}`, x + w - 16, y + h - 12, '800 14.5px Georgia, serif', '#7fd4c9', 'right');
  }
  return y + h;
}

function drawStatusBar(ctx, state, topY) {
  const x = 16;
  const y = topY + 10;
  const w = 352;
  panel(ctx, x, y, w, 74);
  const weatherLabel = { clear: 'Clear', fog: 'Fog', rain: 'Rain' }[state.weather] || state.weather;
  const weatherIcon = { clear: '☀', fog: '≋', rain: '☂' }[state.weather] || '';
  text(ctx, `◷ ${formatClock(state.hour)}  ${weatherIcon} ${weatherLabel}`, x + 16, y + 26, '700 15px Georgia, serif', INK);
  text(ctx, `● ${state.coins} coins`, x + 176, y + 26, '700 15px Georgia, serif', GOLD);
  text(ctx, `★ ${state.badges}/30`, x + 282, y + 26, '700 15px Georgia, serif', '#ffb36a');
  text(ctx, `Fame ${state.fame}`, x + 16, y + 50, '600 13px Georgia, serif', DIM);
  // Stamina bar.
  const barX = x + 92;
  const barW = w - 108;
  fillRoundRect(ctx, barX, y + 40, barW, 13, 6, 'rgba(255,255,255,0.16)');
  const frac = clamp(state.player.stamina / state.player.maxStamina, 0, 1);
  const colour = frac > 0.35 ? '#8fd46a' : frac > 0.15 ? '#e8c96a' : '#e0584a';
  if (frac > 0.01) fillRoundRect(ctx, barX, y + 40, Math.max(12, barW * frac), 13, 6, colour);
  text(ctx, 'stamina', barX + 8, y + 50.5, '700 10px Georgia, serif', '#2e3a22');
  return y + 74;
}

function drawToasts(ctx, state) {
  let y = 18;
  for (const toast of state.toasts) {
    const alpha = clamp(toast.ttl / 0.6, 0, 1);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = '700 15px Georgia, serif';
    const tw = Math.min(state.w - 80, ctx.measureText(toast.text).width + 52);
    const x = state.w / 2 - tw / 2;
    fillRoundRect(ctx, x, y, tw, 40, 20, toast.kind === 'quest' ? 'rgba(120,74,20,0.92)' : PANEL, PANEL_EDGE);
    text(ctx, toast.icon || '✦', x + 24, y + 26, '800 16px Georgia, serif', GOLD, 'center');
    text(ctx, toast.text, x + 42, y + 26, '700 15px Georgia, serif', INK);
    ctx.restore();
    y += 48;
  }
}

function drawEdgeArrow(ctx, state) {
  if (!state.target || !state.view) return;
  const view = state.view;
  const tx = view.sx(state.target.x);
  const ty = view.sy(state.target.y);
  if (tx > 50 && tx < state.w - 50 && ty > 50 && ty < state.h - 50) return;
  const cx = state.w / 2;
  const cy = state.h / 2;
  const angle = Math.atan2(ty - cy, tx - cx);
  // Keep the arrow clear of the minimap, tracker and speedometer panels.
  const ex = clamp(tx, 70, state.w - 292);
  const ey = clamp(ty, 150, state.h - 170);
  ctx.save();
  ctx.translate(ex, ey);
  ctx.rotate(angle);
  ctx.fillStyle = '#e8a13e';
  ctx.strokeStyle = '#fff3d8';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(24, 0); ctx.lineTo(-12, -14); ctx.lineTo(-4, 0); ctx.lineTo(-12, 14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  if (state.targetDist != null) {
    text(ctx, formatDistance(state.targetDist), ex, ey + 34, '800 13.5px Georgia, serif', GOLD, 'center');
  }
}

function drawPrompt(ctx, state) {
  if (!state.prompt) return;
  ctx.font = '700 16px Georgia, serif';
  const tw = ctx.measureText(state.prompt).width + 44;
  const x = state.w / 2 - tw / 2;
  const y = state.h - 92;
  fillRoundRect(ctx, x, y, tw, 42, 21, 'rgba(34,28,20,0.9)', GOLD);
  text(ctx, state.prompt, state.w / 2, y + 27, '700 16px Georgia, serif', INK, 'center');
}

function drawSpeedometer(ctx, state) {
  if (!state.player.vehicle) return;
  const v = state.player.vehicle;
  const kmh = Math.round(Math.abs(v.speed) / 7.2);
  const x = state.w - 196;
  const y = state.h - 128;
  panel(ctx, x, y, 180, 104, 16);
  text(ctx, v.name.toUpperCase(), x + 90, y + 26, '800 12.5px Georgia, serif', GOLD, 'center');
  text(ctx, String(kmh), x + 74, y + 72, '800 42px Georgia, serif', INK, 'center');
  text(ctx, 'km/h', x + 126, y + 72, '600 14px Georgia, serif', DIM, 'center');
  const frac = clamp(Math.abs(v.speed) / v.maxSpeed, 0, 1);
  fillRoundRect(ctx, x + 18, y + 84, 144, 9, 4, 'rgba(255,255,255,0.16)');
  if (frac > 0.01) fillRoundRect(ctx, x + 18, y + 84, Math.max(9, 144 * frac), 9, 4, '#7fd4c9');
}

function drawDialogue(ctx, state) {
  const d = state.dialogue;
  if (!d) return;
  const w = Math.min(680, state.w - 60);
  const x = state.w / 2 - w / 2;
  const y = state.h - 196;
  panel(ctx, x, y, w, 142, 18);
  ctx.fillStyle = d.npc.coat;
  ctx.beginPath(); ctx.arc(x + 44, y + 48, 27, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = d.npc.skin;
  ctx.beginPath(); ctx.arc(x + 44, y + 40, 15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = d.npc.hair;
  ctx.beginPath(); ctx.arc(x + 44, y + 35, 15, Math.PI, 0); ctx.fill();
  text(ctx, d.npc.name, x + 86, y + 40, '800 19px Georgia, serif', GOLD);
  text(ctx, d.npc.role, x + 86, y + 62, '600 13px Georgia, serif', DIM);
  ctx.font = '500 16.5px Georgia, serif';
  const lines = wrapText(ctx, d.text, w - 120);
  lines.slice(0, 3).forEach((line, i) => {
    text(ctx, line, x + 86, y + 90 + i * 21, '500 16.5px Georgia, serif', INK);
  });
  const hint = d.shopHint ? 'F next · B shop · Esc close' : 'F next · Esc close';
  text(ctx, hint, x + w - 18, y + 128, '600 12.5px Georgia, serif', DIM, 'right');
}

function drawShop(ctx, state) {
  const shop = state.shop;
  if (!shop) return;
  const w = 380;
  const x = state.w - w - 24;
  const y = 252;
  const h = 92 + shop.def.items.length * 74;
  panel(ctx, x, y, w, h, 18);
  text(ctx, shop.def.title.toUpperCase(), x + 20, y + 36, '800 18px Georgia, serif', GOLD);
  text(ctx, `● ${state.coins}`, x + w - 20, y + 36, '800 16px Georgia, serif', GOLD, 'right');
  shop.def.items.forEach((item, i) => {
    const iy = y + 56 + i * 74;
    const owned = state.upgrades[item.effect] === true;
    const afford = state.coins >= item.price;
    fillRoundRect(ctx, x + 16, iy, w - 32, 64, 12, 'rgba(255,243,216,0.08)', 'rgba(255,217,150,0.3)');
    ctx.fillStyle = owned ? '#7fae6a' : afford ? '#e8a13e' : '#8c8c8c';
    ctx.beginPath(); ctx.arc(x + 44, iy + 32, 16, 0, Math.PI * 2); ctx.fill();
    text(ctx, owned ? '✓' : String(i + 1), x + 44, iy + 38, '800 16px Georgia, serif', '#2e2416', 'center');
    text(ctx, item.name, x + 72, iy + 27, '700 16px Georgia, serif', INK);
    text(ctx, item.desc, x + 72, iy + 49, '500 12.5px Georgia, serif', DIM);
    text(ctx, owned ? 'owned' : `${item.price} ●`, x + w - 32, iy + 38, '800 15px Georgia, serif', afford || owned ? GOLD : '#e08a7a', 'right');
  });
  text(ctx, 'Press 1-3 to buy · Esc to close', x + w / 2, y + h - 14, '600 12.5px Georgia, serif', DIM, 'center');
}

function drawJournal(ctx, state) {
  if (!state.journalOpen) return;
  const w = Math.min(760, state.w - 60);
  const h = Math.min(600, state.h - 70);
  const x = state.w / 2 - w / 2;
  const y = state.h / 2 - h / 2;
  panel(ctx, x, y, w, h, 20);
  text(ctx, 'COURIER JOURNAL', x + 28, y + 42, '800 24px Georgia, serif', GOLD);
  text(ctx, `● ${state.coins} coins · fame ${state.fame} · ★ ${state.badges}/30 badges`, x + w - 28, y + 42, '700 14px Georgia, serif', DIM, 'right');
  let ly = y + 78;
  MAIN_QUESTS.forEach((quest, i) => {
    const done = i < state.questState.questIndex;
    const active = i === state.questState.questIndex;
    ctx.fillStyle = done ? '#7fae6a' : active ? '#e8a13e' : 'rgba(255,255,255,0.25)';
    ctx.beginPath(); ctx.arc(x + 42, ly - 6, 13, 0, Math.PI * 2); ctx.fill();
    text(ctx, done ? '✓' : active ? '!' : '·', x + 42, ly, '800 15px Georgia, serif', '#2e2416', 'center');
    text(ctx, quest.title, x + 68, ly, `700 15.5px Georgia, serif`, done ? DIM : INK);
    text(ctx, `${quest.reward} ●`, x + w - 28, ly, '700 13.5px Georgia, serif', GOLD, 'right');
    ly += 21;
    const detail = done ? quest.outro : active && state.stage ? state.stage.text : quest.intro;
    ctx.font = '500 12.5px Georgia, serif';
    const lines = wrapText(ctx, detail, w - 150);
    lines.slice(0, 2).forEach((line) => {
      text(ctx, line, x + 68, ly, '500 12.5px Georgia, serif', DIM);
      ly += 16;
    });
    ly += 7;
  });
  ly += 2;
  text(ctx, 'SIDE ERRANDS', x + 28, ly, '800 15px Georgia, serif', GOLD);
  ly += 24;
  for (const side of SIDE_QUESTS) {
    const done = state.questState.sideDone.includes(side.id);
    text(ctx, `${done ? '✓' : '○'} ${side.title} — ${side.text}`, x + 36, ly, '500 13px Georgia, serif', done ? DIM : INK);
    text(ctx, `${side.reward} ●`, x + w - 28, ly, '700 12.5px Georgia, serif', GOLD, 'right');
    ly += 21;
  }
  ly += 6;
  text(ctx, 'ACHIEVEMENTS', x + 28, ly, '800 15px Georgia, serif', GOLD);
  ly += 24;
  const cols = 2;
  ACHIEVEMENTS.forEach((ach, i) => {
    const got = state.questState.achievements.has(ach.id);
    const ax = x + 36 + (i % cols) * (w / 2 - 20);
    const ay = ly + Math.floor(i / cols) * 21;
    text(ctx, `${got ? '★' : '☆'} ${ach.name}`, ax, ay, '600 12.5px Georgia, serif', got ? '#ffb36a' : DIM);
  });
  text(ctx, 'J or Esc to close', x + w / 2, y + h - 16, '600 12.5px Georgia, serif', DIM, 'center');
}

function drawHelp(ctx, state) {
  if (!state.helpOpen) return;
  const w = 560;
  const h = 96 + KEY_HELP.length * 27;
  const x = state.w / 2 - w / 2;
  const y = state.h / 2 - h / 2;
  panel(ctx, x, y, w, h, 20);
  text(ctx, 'HOW TO COURIER', x + 28, y + 44, '800 24px Georgia, serif', GOLD);
  text(ctx, 'Deliver across the whole valley: on foot, by scooter, car or rowboat.', x + 28, y + 70, '500 14px Georgia, serif', DIM);
  let ly = y + 104;
  for (const [key, desc] of KEY_HELP) {
    fillRoundRect(ctx, x + 28, ly - 17, 168, 23, 7, 'rgba(255,243,216,0.12)');
    text(ctx, key, x + 38, ly, '700 12.5px Georgia, serif', GOLD);
    text(ctx, desc, x + 212, ly, '500 13.5px Georgia, serif', INK);
    ly += 27;
  }
  text(ctx, 'H or Esc to close', x + w / 2, y + h - 16, '600 12.5px Georgia, serif', DIM, 'center');
}

function drawPause(ctx, state) {
  if (!state.paused) return;
  ctx.fillStyle = 'rgba(20,16,10,0.55)';
  ctx.fillRect(0, 0, state.w, state.h);
  const w = 420;
  const h = 300;
  const x = state.w / 2 - w / 2;
  const y = state.h / 2 - h / 2;
  panel(ctx, x, y, w, h, 22);
  text(ctx, 'PAUSED', state.w / 2, y + 66, '800 38px Georgia, serif', GOLD, 'center');
  text(ctx, 'The Vale holds its breath.', state.w / 2, y + 96, 'italic 500 15px Georgia, serif', DIM, 'center');
  const rows = [
    ['P / Esc', 'Resume'],
    ['M', 'Valley map'],
    ['J', 'Quest journal'],
    ['H', 'Help'],
    ['N', `Sound ${state.soundOn ? 'on' : 'off'}`],
  ];
  let ly = y + 140;
  for (const [key, desc] of rows) {
    text(ctx, key, x + 90, ly, '800 15px Georgia, serif', GOLD, 'right');
    text(ctx, desc, x + 116, ly, '500 15px Georgia, serif', INK);
    ly += 32;
  }
}

function drawInfoCard(ctx, state) {
  const card = state.infoCard;
  if (!card) return;
  const w = 330;
  const x = 16;
  const y = state.h - 196;
  panel(ctx, x, y, w, 150, 18);
  text(ctx, card.title, x + 20, y + 38, '800 19px Georgia, serif', GOLD);
  text(ctx, card.subtitle, x + 20, y + 62, '600 13px Georgia, serif', '#7fd4c9');
  ctx.font = '500 14px Georgia, serif';
  const lines = wrapText(ctx, card.body, w - 40);
  lines.slice(0, 3).forEach((line, i) => {
    text(ctx, line, x + 20, y + 90 + i * 19, '500 14px Georgia, serif', INK);
  });
  text(ctx, 'Click elsewhere to dismiss', x + w - 16, y + 138, '500 11.5px Georgia, serif', DIM, 'right');
}

export function drawHud(ctx, state) {
  const trackerBottom = drawQuestTracker(ctx, state);
  drawStatusBar(ctx, state, trackerBottom);
  drawMinimap(ctx, state);
  drawEdgeArrow(ctx, state);
  drawToasts(ctx, state);
  if (!state.dialogue) drawPrompt(ctx, state);
  drawSpeedometer(ctx, state);
  drawInfoCard(ctx, state);
  drawDialogue(ctx, state);
  drawShop(ctx, state);
  drawJournal(ctx, state);
  drawHelp(ctx, state);
  drawPause(ctx, state);
  // Bottom-left control reminder, small and out of the way.
  if (!state.journalOpen && !state.helpOpen && !state.paused) {
    text(ctx, 'WASD move · Shift sprint · E vehicle · F talk · M map · J journal · H help',
      16, state.h - 16, '600 12.5px Georgia, serif', 'rgba(255,243,216,0.85)');
  }
}

export function titleButtons(w, h) {
  const panelW = Math.min(520, w * 0.46);
  return {
    start: { x: 52, y: h - 238, w: panelW - 104, h: 56 },
    cont: { x: 52, y: h - 168, w: panelW - 104, h: 48 },
    panelW,
  };
}

export function drawTitle(ctx, state) {
  const { w, h, time } = state;
  const buttons = titleButtons(w, h);
  const panelW = buttons.panelW;
  // Left title panel with a dusk gradient, world panorama stays visible.
  const grad = ctx.createLinearGradient(0, 0, panelW + 160, 0);
  grad.addColorStop(0, 'rgba(28,20,34,0.93)');
  grad.addColorStop(0.78, 'rgba(48,28,36,0.86)');
  grad.addColorStop(1, 'rgba(48,28,36,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, panelW + 160, h);
  // Stars in the panel sky.
  for (let i = 0; i < 70; i++) {
    const sx = (i * 173.3) % (panelW + 60);
    const sy = (i * 97.7) % (h * 0.5);
    const tw = 0.4 + 0.6 * Math.abs(Math.sin(time * 1.8 + i * 2.1));
    ctx.fillStyle = `rgba(255,244,210,${0.75 * tw})`;
    ctx.beginPath(); ctx.arc(sx, sy, i % 8 === 0 ? 2 : 1.2, 0, Math.PI * 2); ctx.fill();
  }
  // Ember badge emblem.
  ctx.save();
  ctx.translate(88, 92);
  ctx.rotate(Math.sin(time * 1.4) * 0.08);
  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 62);
  glow.addColorStop(0, 'rgba(255,180,90,0.65)');
  glow.addColorStop(1, 'rgba(255,180,90,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(0, 0, 62, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e8a13e';
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const r = i % 2 ? 17 : 36;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff0c8';
  ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  text(ctx, 'EMBERFALL', 52, 196, '800 64px Georgia, serif', '#ffe9bd');
  text(ctx, 'VALE', 52, 258, '800 64px Georgia, serif', GOLD);
  text(ctx, '— OPEN WORLD COURIER —', 54, 292, '700 17px Georgia, serif', '#7fd4c9');
  ctx.font = '500 16px Georgia, serif';
  const blurb = wrapText(ctx,
    'One valley, six districts, two bridges and a satchel of letters. Walk the market lanes, ride the scooter, drive the port road, row the river — and light the ember festival.',
    panelW - 104);
  blurb.forEach((line, i) => text(ctx, line, 52, 330 + i * 23, '500 16px Georgia, serif', '#f0e2c4'));

  const features = [
    '8-chapter story · 14 townsfolk · 3 shops',
    'Scooter, delivery car and rowboat',
    'Day-night cycle, fog and rain, 30 hidden badges',
  ];
  let fy = 330 + blurb.length * 23 + 22;
  for (const feature of features) {
    text(ctx, '✦', 54, fy, '800 15px Georgia, serif', GOLD);
    text(ctx, feature, 78, fy, '600 14.5px Georgia, serif', '#e8d8ae');
    fy += 26;
  }

  // Menu buttons.
  const drawButton = (rect, label, sub, primary) => {
    const hover = state.mouse && state.mouse.x >= rect.x && state.mouse.x <= rect.x + rect.w
      && state.mouse.y >= rect.y && state.mouse.y <= rect.y + rect.h;
    fillRoundRect(ctx, rect.x, rect.y, rect.w, rect.h, 16,
      primary ? (hover ? '#f0b04e' : '#e8a13e') : 'rgba(255,243,216,0.12)',
      primary ? '#ffe9bd' : PANEL_EDGE);
    text(ctx, label, rect.x + 24, rect.y + rect.h / 2 + 7, '800 20px Georgia, serif',
      primary ? '#3a2a16' : INK);
    if (sub) {
      text(ctx, sub, rect.x + rect.w - 20, rect.y + rect.h / 2 + 6, '600 13px Georgia, serif',
        primary ? 'rgba(58,42,22,0.75)' : DIM, 'right');
    }
  };
  drawButton(buttons.start, '▶  Start delivering', 'Enter', true);
  drawButton(buttons.cont, state.hasSave ? '↻  Continue saved route' : '↻  Continue (no save yet)', 'C', false);
  text(ctx, 'WASD move · E vehicle · F talk · M map · J journal · H help · wheel zoom',
    52, h - 88, '600 13px Georgia, serif', DIM);
  text(ctx, 'A hand-drawn valley. No downloads, no network — just the road.',
    52, h - 62, 'italic 500 13px Georgia, serif', 'rgba(216,201,168,0.8)');

  // Quest chip over the panorama so the cover shows the task at a glance.
  if (state.quest) {
    const chipW = 372;
    const chipX = w - chipW - 24;
    const chipY = h - 118;
    panel(ctx, chipX, chipY, chipW, 92, 16);
    ctx.fillStyle = '#e8a13e';
    ctx.beginPath(); ctx.arc(chipX + 32, chipY + 34, 17, 0, Math.PI * 2); ctx.fill();
    text(ctx, '!', chipX + 32, chipY + 41, '800 21px Georgia, serif', '#3a2a16', 'center');
    text(ctx, state.quest.title.toUpperCase(), chipX + 60, chipY + 30, '800 15px Georgia, serif', GOLD);
    ctx.font = '600 14px Georgia, serif';
    const lines = wrapText(ctx, state.stage ? state.stage.text : '', chipW - 84);
    lines.slice(0, 2).forEach((line, i) => {
      text(ctx, line, chipX + 60, chipY + 54 + i * 19, '600 14px Georgia, serif', INK);
    });
  }
  return buttons;
}
