// The courier and their rides: walking with stamina, a scooter, a little
// delivery car and Tomas's rowboat. Collision keeps feet out of the river,
// wheels on land and the boat on water, with bridges open to everyone.

import { clamp, dist, pointInRect } from './util.js';
import { WORLD_W, WORLD_H, inWater, onBridge, onRoad } from './world.js';

export function createPlayer(x = 900, y = 1320) {
  return {
    x, y,
    vx: 0, vy: 0,
    facing: 0.4,
    walkPhase: 0,
    moving: false,
    sprinting: false,
    stamina: 100,
    maxStamina: 100,
    speedBoostUntil: 0,
    vehicle: null,
    coat: '#c9552e',
    skin: '#f0c8a0',
    hair: '#3a2a1e',
    satchel: true,
  };
}

export function createVehicles() {
  return [
    {
      id: 'scooter', kind: 'scooter', name: 'Courier Scooter',
      x: 940, y: 1330, angle: -0.25, speed: 0, colour: '#c94f42',
      maxSpeed: 430, accel: 340, turn: 2.6, radius: 30,
    },
    {
      id: 'car', kind: 'car', name: 'Vale Delivery Car',
      x: 1960, y: 1000, angle: 0.1, speed: 0, colour: '#3f7d8c',
      maxSpeed: 560, accel: 300, turn: 1.9, radius: 44,
    },
    {
      id: 'boat', kind: 'boat', name: "Tomas's Rowboat",
      x: 2810, y: 2240, angle: 0.2, speed: 0, colour: '#8c6a42',
      maxSpeed: 240, accel: 150, turn: 1.7, radius: 38,
    },
  ];
}

export function nearestVehicle(vehicles, x, y, maxDist = 120) {
  let best = null;
  let bestD = maxDist;
  for (const v of vehicles) {
    const d = dist(x, y, v.x, v.y);
    if (d < bestD) {
      bestD = d;
      best = v;
    }
  }
  return best;
}

// Can a body of this kind stand at (x, y)? kind: 'foot' | 'wheel' | 'boat'
export function canStand(world, x, y, kind) {
  if (x < 44 || y < 44 || x > WORLD_W - 44 || y > WORLD_H - 44) return false;
  const water = inWater(x, y);
  const bridge = onBridge(x, y);
  if (kind === 'boat') {
    if (!water && !bridge) {
      // Allow nosing up to a bank so the courier can step ashore.
      const nearWater = inWater(x + 40, y) || inWater(x - 40, y) || inWater(x, y + 40) || inWater(x, y - 40);
      if (!nearWater) return false;
    }
  } else if (water && !bridge) {
    return false;
  }
  if (kind !== 'boat') {
    for (const b of world.buildings) {
      if (pointInRect(x, y, b, 8)) return false;
    }
    for (const s of world.stalls) {
      if (x > s.x - s.w / 2 && x < s.x + s.w / 2 && y > s.y - s.h / 2 && y < s.y + s.h / 2) return false;
    }
  }
  return true;
}

function treeBlocks(world, x, y) {
  for (const t of world.trees) {
    const rr = Math.min(20, t.r * 0.45);
    if (dist(x, y, t.x, t.y) < rr) return true;
  }
  return false;
}

export function moveOnFoot(player, world, input, dt, time, upgrades) {
  let mx = 0;
  let my = 0;
  if (input.left) mx -= 1;
  if (input.right) mx += 1;
  if (input.up) my -= 1;
  if (input.down) my += 1;
  const len = Math.hypot(mx, my);
  player.moving = len > 0;
  const wantSprint = input.sprint && player.moving && player.stamina > 1;
  player.sprinting = wantSprint;
  if (len > 0) {
    mx /= len;
    my /= len;
    player.facing = Math.atan2(my, mx);
    let speed = wantSprint ? 330 : 205;
    if (time < player.speedBoostUntil) speed *= 1.22;
    if (!onRoad(player.x, player.y)) speed *= 0.88; // grass is slower than road
    const nx = player.x + mx * speed * dt;
    const ny = player.y + my * speed * dt;
    // Slide along obstacles axis by axis instead of sticking to them.
    if (canStand(world, nx, player.y, 'foot') && !treeBlocks(world, nx, player.y)) player.x = nx;
    if (canStand(world, player.x, ny, 'foot') && !treeBlocks(world, player.x, ny)) player.y = ny;
    player.walkPhase += dt * (wantSprint ? 13 : 9);
    player.vx = mx * speed;
    player.vy = my * speed;
    if (wantSprint) {
      const drain = upgrades.boots ? 13 : 22;
      player.stamina = clamp(player.stamina - drain * dt, 0, player.maxStamina);
    }
    return speed * dt;
  }
  player.vx = 0;
  player.vy = 0;
  player.stamina = clamp(player.stamina + 16 * dt, 0, player.maxStamina);
  return 0;
}

export function driveVehicle(player, vehicle, world, input, dt, upgrades) {
  const kind = vehicle.kind === 'boat' ? 'boat' : 'wheel';
  const topSpeed = vehicle.maxSpeed * (upgrades.tune && vehicle.kind !== 'boat' ? 1.25 : 1);
  const roadGrip = kind === 'boat' || onRoad(vehicle.x, vehicle.y) ? 1 : 0.62;
  if (input.up) vehicle.speed += vehicle.accel * dt;
  if (input.down) vehicle.speed -= vehicle.accel * (vehicle.speed > 10 ? 1.7 : 0.55) * dt;
  if (!input.up && !input.down) {
    const drag = kind === 'boat' ? 0.55 : 0.9;
    vehicle.speed -= vehicle.speed * drag * dt;
    if (Math.abs(vehicle.speed) < 4) vehicle.speed = 0;
  }
  if (input.brake) {
    vehicle.speed -= vehicle.speed * 2.6 * dt;
    if (Math.abs(vehicle.speed) < 6) vehicle.speed = 0;
  }
  vehicle.speed = clamp(vehicle.speed, -topSpeed * 0.38, topSpeed * roadGrip + (roadGrip < 1 ? 60 : 0));
  const steerAuthority = clamp(Math.abs(vehicle.speed) / 140, 0, 1) * (vehicle.speed < 0 ? -1 : 1);
  if (input.left) vehicle.angle -= vehicle.turn * steerAuthority * dt * (input.brake ? 1.45 : 1);
  if (input.right) vehicle.angle += vehicle.turn * steerAuthority * dt * (input.brake ? 1.45 : 1);
  // A whisper of drift: velocity direction lags the nose at speed.
  vehicle.drift = (vehicle.drift || 0) + ((input.left ? -1 : input.right ? 1 : 0) * clamp(Math.abs(vehicle.speed) / topSpeed, 0, 1) * 0.16 - (vehicle.drift || 0)) * Math.min(1, dt * 5);
  const moveAngle = vehicle.angle + vehicle.drift;
  const nx = vehicle.x + Math.cos(moveAngle) * vehicle.speed * dt;
  const ny = vehicle.y + Math.sin(moveAngle) * vehicle.speed * dt;
  let bumped = false;
  if (canStand(world, nx, ny, kind) && (kind === 'boat' || !treeBlocks(world, nx, ny))) {
    vehicle.x = nx;
    vehicle.y = ny;
  } else {
    // Try sliding along one axis before giving up and thudding to a stop.
    if (canStand(world, nx, vehicle.y, kind)) vehicle.x = nx;
    else if (canStand(world, vehicle.x, ny, kind)) vehicle.y = ny;
    else bumped = Math.abs(vehicle.speed) > 90;
    vehicle.speed *= 0.35;
  }
  player.x = vehicle.x;
  player.y = vehicle.y;
  player.facing = vehicle.angle;
  player.moving = Math.abs(vehicle.speed) > 12;
  player.stamina = clamp(player.stamina + 9 * dt, 0, player.maxStamina);
  return { distance: Math.abs(vehicle.speed) * dt, bumped, speedRatio: vehicle.speed / topSpeed };
}

export function enterVehicle(player, vehicle) {
  player.vehicle = vehicle;
  vehicle.speed = 0;
  player.x = vehicle.x;
  player.y = vehicle.y;
}

export function exitVehicle(player, world) {
  const vehicle = player.vehicle;
  if (!vehicle) return null;
  vehicle.speed = 0;
  player.vehicle = null;
  // Step out on whichever side is dry land (or a jetty, for the boat).
  const offsets = [
    [Math.cos(vehicle.angle + Math.PI / 2), Math.sin(vehicle.angle + Math.PI / 2)],
    [Math.cos(vehicle.angle - Math.PI / 2), Math.sin(vehicle.angle - Math.PI / 2)],
    [-Math.cos(vehicle.angle), -Math.sin(vehicle.angle)],
    [Math.cos(vehicle.angle), Math.sin(vehicle.angle)],
  ];
  for (const [ox, oy] of offsets) {
    const x = vehicle.x + ox * (vehicle.radius + 34);
    const y = vehicle.y + oy * (vehicle.radius + 34);
    if (canStand(world, x, y, 'foot')) {
      player.x = x;
      player.y = y;
      return vehicle;
    }
  }
  player.x = vehicle.x;
  player.y = vehicle.y + vehicle.radius + 30;
  return vehicle;
}
