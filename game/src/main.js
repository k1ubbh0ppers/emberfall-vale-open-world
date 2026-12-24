// Emberfall Vale — Open World Courier. Main loop and game state: a courier
// crossing one hand-drawn valley on foot, scooter, car and rowboat, through
// an eight-chapter story, day-night light and changing weather.

import { clamp, dist, lerp } from './util.js';
import {
  buildWorld, computeRoute, districtAt, landmarkById, LANDMARKS, BRIDGES,
} from './world.js';
import { createNpcs, updateNpcs, nearestNpc, npcById, SHOPS } from './npcs.js';
import {
  createQuestState, currentQuest, currentStage, advanceQuest,
  questMarkerForNpc, SIDE_QUESTS, ACHIEVEMENTS,
} from './quests.js';
import {
  createPlayer, createVehicles, nearestVehicle, moveOnFoot, driveVehicle,
  enterVehicle, exitVehicle,
} from './player.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { makeView, drawWorld, drawLighting, drawFireworks } from './render.js';
import {
  drawHud, drawBigMap, drawTitle, drawMinimap, minimapRect,
  bigMapTransform, titleButtons,
} from './hud.js';

const SAVE_KEY = 'emberfall-vale-save-v1';
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const shotMode = params.get('shot');
const seed = Number(params.get('seed') || 1) || 1;

const state = {
  w: 1280,
  h: 720,
  mode: 'title', // title | play
  time: 0,
  hour: 17.2,
  weather: 'clear',
  weatherTimer: 95,
  world: buildWorld(seed),
  player: createPlayer(900, 1320),
  vehicles: createVehicles(),
  npcs: createNpcs(),
  questState: createQuestState(),
  coins: 30,
  fame: 0,
  badges: 0,
  inventory: { bun: 0 },
  upgrades: {},
  flags: {},
  visited: new Set(),
  explored: new Set(),
  revealedBadges: new Set(),
  stats: { walked: 0, driven: 0, talkedTo: new Set() },
  camera: { x: 2050, y: 1500, zoom: 0.36 },
  waypoint: null,
  dialogue: null,
  shop: null,
  journalOpen: false,
  helpOpen: false,
  paused: false,
  mapOpen: false,
  infoCard: null,
  toasts: [],
  fireworks: [],
  cat: null,
  prompt: null,
  soundOn: true,
  hasSave: false,
  saveTimer: 0,
  stepTimer: 0,
  festivalMode: false,
  shot: shotMode,
};

const input = new Input(canvas);
const sound = new SoundBank();

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  state.w = window.innerWidth;
  state.h = window.innerHeight;
  canvas.width = Math.round(state.w * dpr);
  canvas.height = Math.round(state.h * dpr);
  canvas.style.width = `${state.w}px`;
  canvas.style.height = `${state.h}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

function toast(text, icon = '✦', kind = 'info') {
  state.toasts.push({ text, icon, kind, ttl: 4.2 });
  if (state.toasts.length > 3) state.toasts.shift();
}

function stageTarget() {
  const stage = currentStage(state.questState);
  if (!stage) return null;
  if (stage.npc) {
    const npc = npcById(state.npcs, stage.npc);
    if (npc) return { x: npc.x, y: npc.y };
  }
  return { x: stage.x, y: stage.y };
}

function routeTarget() {
  return state.waypoint || stageTarget();
}

function currentRoute() {
  const target = routeTarget();
  if (!target) return null;
  return computeRoute(state.player.x, state.player.y, target.x, target.y);
}

function saveGame() {
  if (state.shot) return;
  try {
    const data = {
      questIndex: state.questState.questIndex,
      stageIndex: state.questState.stageIndex,
      completed: state.questState.completed,
      sideDone: state.questState.sideDone,
      achievements: [...state.questState.achievements],
      coins: state.coins,
      fame: state.fame,
      badgesTaken: state.world.badges.filter((b) => b.taken).map((b) => b.id),
      revealedBadges: [...state.revealedBadges],
      upgrades: state.upgrades,
      inventory: state.inventory,
      player: { x: state.player.x, y: state.player.y },
      hour: state.hour,
      visited: [...state.visited],
      explored: [...state.explored],
      festivalMode: state.festivalMode,
    };
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    state.hasSave = true;
  } catch (err) {
    // Storage can be unavailable (private mode); the game still plays.
  }
}

function loadSave() {
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (!raw) return false;
    const data = JSON.parse(raw);
    state.questState.questIndex = data.questIndex || 0;
    state.questState.stageIndex = data.stageIndex || 0;
    state.questState.completed = data.completed || [];
    state.questState.sideDone = data.sideDone || [];
    state.questState.achievements = new Set(data.achievements || []);
    state.coins = data.coins ?? 30;
    state.fame = data.fame || 0;
    for (const id of data.badgesTaken || []) {
      const badge = state.world.badges[id];
      if (badge) badge.taken = true;
    }
    state.badges = state.world.badges.filter((b) => b.taken).length;
    state.revealedBadges = new Set(data.revealedBadges || []);
    state.upgrades = data.upgrades || {};
    state.inventory = data.inventory || { bun: 0 };
    if (data.player) {
      state.player.x = data.player.x;
      state.player.y = data.player.y;
    }
    state.hour = data.hour ?? 17.2;
    state.visited = new Set(data.visited || []);
    state.explored = new Set(data.explored || []);
    state.festivalMode = Boolean(data.festivalMode);
    return true;
  } catch (err) {
    return false;
  }
}

try {
  state.hasSave = Boolean(window.localStorage.getItem(SAVE_KEY));
} catch (err) {
  state.hasSave = false;
}

function startGame(continueSave) {
  if (continueSave && loadSave()) {
    toast('Welcome back, courier. Your route is restored.', '↻');
  } else {
    state.questState = createQuestState();
    state.coins = 30;
    state.fame = 0;
    state.badges = 0;
    state.player = createPlayer(900, 1320);
    state.hour = 17.2;
    const quest = currentQuest(state.questState);
    if (quest) toast(`${quest.title}: ${quest.intro}`, '✉', 'quest');
  }
  state.mode = 'play';
  state.camera.x = state.player.x;
  state.camera.y = state.player.y;
  state.camera.zoom = 0.95;
  sound.resume();
  sound.questNew();
  syncCat();
}

function syncCat() {
  const quest = currentQuest(state.questState);
  if (quest && quest.id === 'lost-cat' && state.questState.stageIndex >= 1) {
    if (!state.cat) state.cat = { x: 2400, y: 2060, following: state.questState.stageIndex >= 2 };
    state.cat.following = state.questState.stageIndex >= 2;
  } else {
    state.cat = null;
  }
}

function launchFireworks(x, y, count = 5) {
  const colours = ['#ffd166', '#ff8fa3', '#7fd4c9', '#c98ae0', '#8fd46a', '#ffb36a'];
  for (let i = 0; i < count; i++) {
    const particles = [];
    const colour = colours[i % colours.length];
    for (let p = 0; p < 46; p++) {
      const angle = (p / 46) * Math.PI * 2;
      const speed = 60 + Math.random() * 130;
      particles.push({
        x: 0, y: 0,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 1,
        colour: p % 5 === 0 ? '#fff6dd' : colour,
      });
    }
    state.fireworks.push({
      x: x + (Math.random() - 0.5) * 420,
      y,
      height: 240 + Math.random() * 160,
      delay: i * 0.45,
      particles,
    });
  }
  sound.firework();
}

function completeStage() {
  const event = advanceQuest(state.questState);
  if (!event) return;
  if (event.type === 'quest-complete') {
    const bonus = state.upgrades.satchel ? Math.round(event.quest.reward * 1.2) : event.quest.reward;
    state.coins += bonus;
    state.fame += event.quest.fame;
    toast(`${event.quest.title} complete · +${bonus} coins · +${event.quest.fame} fame`, '★', 'quest');
    toast(event.quest.outro, '✉');
    sound.questDone();
    sound.coin();
    if (event.quest.id === 'light-the-beacon') {
      state.hour = Math.max(state.hour, 19.1);
      toast('The Ember Lighthouse beam sweeps Mirror Lake.', 'L');
    }
    if (event.quest.id === 'ember-festival') {
      state.festivalMode = true;
      state.hour = 20.2;
      launchFireworks(3300, 1980, 9);
      toast('The Ember Festival begins. The whole valley glows.', '✦', 'quest');
    }
    if (event.next) {
      setTimeout(() => toast(`${event.next.title}: ${event.next.intro}`, '✉', 'quest'), 900);
    }
  } else {
    toast(`Done. Next: ${event.stage.text}`, '→', 'quest');
    sound.questNew();
  }
  syncCat();
  saveGame();
}

function talkTo(npc) {
  state.stats.talkedTo.add(npc.id);
  npc.talked = true;
  // Side errands complete by reporting back to their giver.
  for (const side of SIDE_QUESTS) {
    if (side.giver === npc.id && !state.questState.sideDone.includes(side.id) && side.check(state)) {
      state.questState.sideDone.push(side.id);
      state.coins += side.reward;
      if (side.id === 'sawmill-lunch') state.inventory.bun = Math.max(0, state.inventory.bun - 1);
      toast(`Side errand complete: ${side.title} · +${side.reward} coins`, '★', 'quest');
      sound.questDone();
    }
  }
  state.dialogue = { npc, line: 0, text: npc.lines[0], shopHint: Boolean(npc.shop) };
  sound.talk();
}

function buyItem(index) {
  const shop = state.shop;
  if (!shop) return;
  const item = shop.def.items[index];
  if (!item) return;
  if (state.upgrades[item.effect] === true) {
    toast(`${item.name} is already yours.`, '✓');
    return;
  }
  if (state.coins < item.price) {
    toast(`Not enough coins for ${item.name} (${item.price} needed).`, '●');
    sound.bump();
    return;
  }
  state.coins -= item.price;
  sound.coin();
  if (item.effect === 'stamina' && item.id === 'bun') {
    state.inventory.bun++;
    toast('Honey bun in your satchel. Press R to eat, or give it to Finn.', '◍');
  } else if (item.effect === 'stamina') {
    state.player.stamina = state.player.maxStamina;
    toast(`${item.name} eaten. Stamina restored.`, '◍');
  } else if (item.effect === 'pie') {
    state.player.stamina = state.player.maxStamina;
    state.player.speedBoostUntil = state.time + 45;
    toast('Berry pie! Full stamina and a spring in your step.', '◍');
  } else if (item.effect === 'tea') {
    state.player.stamina = clamp(state.player.stamina + 45, 0, state.player.maxStamina);
    toast('Ember tea warms you through.', '◍');
  } else if (item.effect === 'badgemap') {
    const hidden = state.world.badges
      .filter((b) => !b.taken && !state.revealedBadges.has(b.id))
      .sort((a, b) => dist(state.player.x, state.player.y, a.x, a.y) - dist(state.player.x, state.player.y, b.x, b.y))
      .slice(0, 5);
    for (const badge of hidden) state.revealedBadges.add(badge.id);
    toast(`Noor marks ${hidden.length} ember badges on your big map (M).`, '★');
  } else {
    state.upgrades[item.effect] = true;
    toast(`${item.name} acquired.`, '★');
  }
  saveGame();
}

function interact() {
  const stage = currentStage(state.questState);
  const target = stageTarget();
  if (stage && target && dist(state.player.x, state.player.y, target.x, target.y) < 145) {
    state.dialogue = null;
    completeStage();
    return;
  }
  if (state.dialogue) {
    const npc = state.dialogue.npc;
    state.dialogue.line++;
    if (state.dialogue.line >= npc.lines.length) {
      state.dialogue = null;
    } else {
      state.dialogue.text = npc.lines[state.dialogue.line];
      sound.talk();
    }
    return;
  }
  const npc = nearestNpc(state.npcs, state.player.x, state.player.y, 120);
  if (npc) talkTo(npc);
}

function toggleVehicle() {
  if (state.player.vehicle) {
    const vehicle = exitVehicle(state.player, state.world);
    if (vehicle && vehicle.kind === 'boat') sound.splash();
    toast(`You step off the ${vehicle ? vehicle.name : 'vehicle'}.`, '⬢');
    sound.setEngine(false);
    return;
  }
  const vehicle = nearestVehicle(state.vehicles, state.player.x, state.player.y, 130);
  if (vehicle) {
    enterVehicle(state.player, vehicle);
    if (vehicle.kind === 'boat') sound.splash();
    else sound.doorBell();
    toast(`${vehicle.name}: W/S drive · A/D steer · Space brake · E get off`, '⬢');
  }
}

function handleAction(key) {
  if (state.mode === 'title') {
    if (key === 'enter' || key === ' ') startGame(false);
    if (key === 'c') startGame(true);
    if (key === 'h') state.helpOpen = !state.helpOpen;
    return;
  }
  if (key === 'escape') {
    if (state.shop) state.shop = null;
    else if (state.dialogue) state.dialogue = null;
    else if (state.mapOpen) state.mapOpen = false;
    else if (state.journalOpen) state.journalOpen = false;
    else if (state.helpOpen) state.helpOpen = false;
    else if (state.infoCard) state.infoCard = null;
    else state.paused = !state.paused;
    return;
  }
  if (key === 'p') state.paused = !state.paused;
  if (state.paused) return;
  if (key === 'm') { state.mapOpen = !state.mapOpen; sound.talk(); }
  if (key === 'j') state.journalOpen = !state.journalOpen;
  if (key === 'h') state.helpOpen = !state.helpOpen;
  if (key === 'n') {
    state.soundOn = sound.toggle();
    toast(`Sound ${state.soundOn ? 'on' : 'off'}.`, '♪');
  }
  if (key === 't') {
    state.hour = (state.hour + 1) % 24;
    toast('An hour passes over the Vale.', '◷');
    if (Math.abs(state.hour - 19) < 0.6) sound.clockChime();
  }
  if (key === 'e' && !state.mapOpen) toggleVehicle();
  if (key === 'f' && !state.mapOpen) interact();
  if (key === 'b') {
    const npc = state.dialogue ? state.dialogue.npc : nearestNpc(state.npcs, state.player.x, state.player.y, 130);
    if (npc && npc.shop) {
      state.shop = { npc, def: SHOPS[npc.shop] };
      sound.doorBell();
    }
  }
  if (key === 'r' && state.inventory.bun > 0) {
    state.inventory.bun--;
    state.flags.ateBun = true;
    state.player.stamina = state.player.maxStamina;
    toast('Honey bun eaten. Stamina restored.', '◍');
    sound.pickup();
  }
  if (state.shop && ['1', '2', '3'].includes(key)) buyItem(Number(key) - 1);
}

function handleClick(click) {
  if (!click) return;
  sound.resume();
  if (state.mode === 'title') {
    const buttons = titleButtons(state.w, state.h);
    const inside = (r) => click.x >= r.x && click.x <= r.x + r.w && click.y >= r.y && click.y <= r.y + r.h;
    if (inside(buttons.start)) startGame(false);
    else if (inside(buttons.cont)) startGame(true);
    return;
  }
  if (state.mapOpen) {
    const t = bigMapTransform(state.w, state.h);
    const wx = (click.x - t.ox) / t.scale;
    const wy = (click.y - t.oy) / t.scale;
    if (wx >= 0 && wx <= 4400 && wy >= 0 && wy <= 3400) {
      state.waypoint = { x: wx, y: wy };
      const district = districtAt(wx, wy);
      toast(`Waypoint set near ${district ? district.name : 'the valley'}. Follow the teal flag.`, '⚑');
      sound.pickup();
    }
    return;
  }
  const mm = minimapRect(state.w);
  if (click.x >= mm.x && click.x <= mm.x + mm.w && click.y >= mm.y && click.y <= mm.y + mm.h) {
    const scale = Math.min(mm.w / 4400, mm.h / 3400);
    const ox = mm.x + (mm.w - 4400 * scale) / 2;
    const oy = mm.y + (mm.h - 3400 * scale) / 2;
    const wx = (click.x - ox) / scale;
    const wy = (click.y - oy) / scale;
    if (wx >= 0 && wx <= 4400 && wy >= 0 && wy <= 3400) {
      state.waypoint = { x: wx, y: wy };
      toast('Waypoint set. The dashed route now leads there.', '⚑');
      sound.pickup();
    }
    return;
  }
  // World click: inspect a person or landmark.
  const view = makeView(state.w, state.h, state.camera.x, state.camera.y, state.camera.zoom);
  const wx = view.wx(click.x);
  const wy = view.wy(click.y);
  const npc = nearestNpc(state.npcs, wx, wy, 90);
  if (npc) {
    state.infoCard = {
      title: npc.name,
      subtitle: npc.role,
      body: npc.lines[0] + (npc.shop ? ' Press B near them to open their shop.' : ''),
    };
    return;
  }
  for (const lm of LANDMARKS) {
    if (dist(wx, wy, lm.x, lm.y) < 170) {
      state.infoCard = { title: lm.name, subtitle: 'Landmark', body: lm.blurb };
      state.visited.add(lm.id);
      return;
    }
  }
  state.infoCard = null;
}

function updatePrompt() {
  state.prompt = null;
  if (state.mode !== 'play' || state.mapOpen || state.paused) return;
  const stage = currentStage(state.questState);
  const target = stageTarget();
  if (stage && target && dist(state.player.x, state.player.y, target.x, target.y) < 145) {
    state.prompt = `F · ${stage.action}`;
    return;
  }
  if (state.dialogue) return;
  const vehicle = state.player.vehicle || nearestVehicle(state.vehicles, state.player.x, state.player.y, 130);
  const npc = nearestNpc(state.npcs, state.player.x, state.player.y, 120);
  if (npc && !state.player.vehicle) {
    state.prompt = `F · Talk to ${npc.name}${npc.shop ? ' · B shop' : ''}`;
  } else if (vehicle) {
    state.prompt = state.player.vehicle
      ? `E · Get off the ${vehicle.name}`
      : `E · Ride the ${vehicle.name}`;
  }
}

function checkPickupsAndVisits() {
  const p = state.player;
  for (const badge of state.world.badges) {
    if (!badge.taken && dist(p.x, p.y, badge.x, badge.y) < 52) {
      badge.taken = true;
      state.badges++;
      state.coins += 8;
      toast(`Ember badge found (${state.badges}/30) · +8 coins`, '★');
      sound.pickup();
      saveGame();
    }
  }
  for (const lm of LANDMARKS) {
    if (dist(p.x, p.y, lm.x, lm.y) < 210 && !state.visited.has(lm.id)) {
      state.visited.add(lm.id);
      toast(`Discovered: ${lm.name}`, lm.icon);
    }
  }
  for (const bridge of BRIDGES) {
    if (Math.abs(p.x - bridge.x) < bridge.w / 2 && Math.abs(p.y - bridge.y) < bridge.h / 2) {
      if (!state.visited.has(bridge.id)) {
        state.visited.add(bridge.id);
        toast(`Crossing the ${bridge.name}.`, '≋');
      }
    }
  }
  if (state.waypoint && dist(p.x, p.y, state.waypoint.x, state.waypoint.y) < 70) {
    state.waypoint = null;
    toast('Waypoint reached.', '⚑');
    sound.pickup();
  }
  const cell = `${Math.floor(p.x / 275)},${Math.floor(p.y / 275)}`;
  state.explored.add(cell);
}

function checkAchievements() {
  for (const ach of ACHIEVEMENTS) {
    if (!state.questState.achievements.has(ach.id) && ach.test(state)) {
      state.questState.achievements.add(ach.id);
      toast(`Achievement: ${ach.name} — ${ach.desc}`, '★', 'quest');
      sound.questDone();
    }
  }
}

function update(dt) {
  state.time += dt;
  for (const toastItem of state.toasts) toastItem.ttl -= dt;
  state.toasts = state.toasts.filter((t) => t.ttl > 0);
  // Fireworks particles.
  for (const fw of state.fireworks) {
    if (fw.delay > 0) {
      fw.delay -= dt;
      continue;
    }
    for (const p of fw.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 130 * dt;
      p.vx *= 0.985;
      p.life -= dt * 0.55;
    }
  }
  state.fireworks = state.fireworks.filter((fw) => fw.delay > 0 || fw.particles.some((p) => p.life > 0));

  if (state.mode === 'title') {
    // Slow panorama drift behind the title.
    if (!state.shot) {
      state.camera.x = 2050 + Math.sin(state.time * 0.05) * 260;
      state.camera.y = 1500 + Math.cos(state.time * 0.04) * 140;
    }
    updateNpcs(state.npcs, dt, state.time, state.player);
    return;
  }
  if (state.paused || state.mapOpen || state.journalOpen || state.helpOpen) return;

  state.hour = (state.hour + dt / 34) % 24;
  state.weatherTimer -= dt;
  if (state.weatherTimer <= 0) {
    state.weatherTimer = 80 + Math.random() * 70;
    const roll = Math.random();
    state.weather = roll < 0.62 ? 'clear' : roll < 0.82 ? 'fog' : 'rain';
    if (state.weather !== 'clear') toast(state.weather === 'fog' ? 'Fog drifts in from Mirror Lake.' : 'A soft rain crosses the valley.', '≋');
  }

  const move = input.move;
  const frozen = Boolean(state.shot);
  if (!frozen) {
    if (state.player.vehicle) {
      const beforeX = state.player.x;
      const result = driveVehicle(state.player, state.player.vehicle, state.world, move, dt, state.upgrades);
      state.stats.driven += result.distance;
      if (result.bumped) sound.bump();
      sound.setEngine(state.player.vehicle.kind !== 'boat', result.speedRatio);
      if (state.player.vehicle.kind === 'boat') {
        const crossed = (beforeX - 2900) * (state.player.x - 2900) < 0;
        if (crossed) state.flags.rowedAcross = true;
      }
    } else {
      sound.setEngine(false);
      const walked = moveOnFoot(state.player, state.world, move, dt, state.time, state.upgrades);
      state.stats.walked += walked;
      if (state.player.moving) {
        state.stepTimer -= dt;
        if (state.stepTimer <= 0) {
          state.stepTimer = state.player.sprinting ? 0.27 : 0.38;
          sound.step(state.player.sprinting);
        }
      }
    }
    updateNpcs(state.npcs, dt, state.time, state.player);
    if (state.cat) {
      if (state.cat.following) {
        const d = dist(state.cat.x, state.cat.y, state.player.x, state.player.y);
        if (d > 90) {
          const angle = Math.atan2(state.player.y - state.cat.y, state.player.x - state.cat.x);
          const speed = d > 420 ? 520 : 300;
          state.cat.x += Math.cos(angle) * speed * dt;
          state.cat.y += Math.sin(angle) * speed * dt;
        }
      } else {
        state.cat.x = 2400 + Math.sin(state.time * 0.5) * 46;
        state.cat.y = 2060 + Math.cos(state.time * 0.37) * 26;
      }
    }
    checkPickupsAndVisits();
    checkAchievements();
    sound.ambient(dt, state.hour, state.weather);
    state.saveTimer -= dt;
    if (state.saveTimer <= 0) {
      state.saveTimer = 6;
      saveGame();
    }
    // Camera follows with a lookahead in the direction of travel.
    const lookX = state.player.vehicle
      ? Math.cos(state.player.vehicle.angle) * clamp(Math.abs(state.player.vehicle.speed) * 0.42, 0, 230)
      : Math.cos(state.player.facing) * (state.player.moving ? 70 : 0);
    const lookY = state.player.vehicle
      ? Math.sin(state.player.vehicle.angle) * clamp(Math.abs(state.player.vehicle.speed) * 0.42, 0, 230)
      : Math.sin(state.player.facing) * (state.player.moving ? 70 : 0);
    const follow = 1 - Math.pow(0.0018, dt);
    state.camera.x = lerp(state.camera.x, state.player.x + lookX, follow);
    state.camera.y = lerp(state.camera.y, state.player.y + lookY, follow);
  } else if (state.shot === 'foot') {
    state.player.walkPhase += dt * 9;
    updateNpcs(state.npcs, dt * 0.35, state.time, state.player);
  }
  updatePrompt();
}

function hudState(view) {
  const quest = currentQuest(state.questState);
  const stage = currentStage(state.questState);
  const target = routeTarget();
  const district = districtAt(state.player.x, state.player.y);
  return {
    ...state,
    quest,
    stage,
    target: stageTarget(),
    route: currentRoute(),
    targetDist: target ? dist(state.player.x, state.player.y, target.x, target.y) : null,
    districtName: district ? district.name : 'Emberfall Vale',
    view,
    mouse: input.mouse,
  };
}

function render() {
  const view = makeView(state.w, state.h, state.camera.x, state.camera.y, state.camera.zoom);
  const hs = hudState(view);
  const renderState = {
    ...state,
    route: hs.route,
    target: hs.target,
    npcMarker: (npc) => questMarkerForNpc(state.questState, npc.id),
  };
  drawWorld(ctx, view, renderState);
  drawLighting(ctx, view, renderState);
  drawFireworks(ctx, view, state.fireworks);
  if (state.mode === 'title') {
    drawMinimap(ctx, hs);
    drawTitle(ctx, hs);
    if (state.helpOpen) drawHud(ctx, { ...hs, journalOpen: false, mapOpen: false });
    return;
  }
  if (state.mapOpen) {
    drawBigMap(ctx, hs);
    return;
  }
  drawHud(ctx, hs);
}

let lastTimestamp = performance.now();
function frame(now) {
  const dt = clamp((now - lastTimestamp) / 1000, 0, 0.05);
  lastTimestamp = now;
  for (const key of input.drainActions()) handleAction(key);
  handleClick(input.takeClick());
  const wheel = input.takeWheel();
  if (wheel !== 0 && state.mode === 'play' && !state.mapOpen) {
    state.camera.zoom = clamp(state.camera.zoom * (wheel > 0 ? 0.9 : 1.11), 0.7, 1.6);
  }
  update(dt);
  render();
  requestAnimationFrame(frame);
}

// Deterministic screenshot scenes: ?shot=cover|foot|drive|map&seed=1
function setupShot() {
  if (!shotMode) return;
  state.coins = 148;
  state.fame = 9;
  if (shotMode === 'cover') {
    state.mode = 'title';
    state.hour = 18.62;
    state.weather = 'clear';
    state.player = createPlayer(2050, 1010);
    state.player.facing = 0.3;
    const coverCar = state.vehicles.find((v) => v.id === 'car');
    coverCar.x = 2280;
    coverCar.y = 950;
    coverCar.angle = 0.08;
    const coverScooter = state.vehicles.find((v) => v.id === 'scooter');
    coverScooter.x = 2050;
    coverScooter.y = 1010;
    coverScooter.angle = 0.3;
    enterVehicle(state.player, coverScooter);
    state.questState.questIndex = 1;
    state.questState.stageIndex = 1;
    state.camera = { x: 2150, y: 1480, zoom: 0.38 };
    state.badges = 6;
    for (let i = 0; i < 6; i++) state.world.badges[i].taken = true;
  } else if (shotMode === 'foot') {
    state.mode = 'play';
    state.hour = 17.35;
    state.weather = 'clear';
    state.player = createPlayer(838, 1342);
    state.player.facing = -0.5;
    state.player.moving = true;
    state.player.walkPhase = 1.1;
    state.questState.questIndex = 4;
    state.questState.stageIndex = 0;
    state.camera = { x: 880, y: 1260, zoom: 1.02 };
    const mira = npcById(state.npcs, 'mira');
    mira.x = 930;
    mira.y = 1288;
    mira.facing = 2.6;
    state.dialogue = {
      npc: mira,
      line: 0,
      text: 'Festival spices from Noor, loaves from Ada, then east to the ferris wheel. You have the route, courier.',
      shopHint: false,
    };
    state.badges = 6;
  } else if (shotMode === 'drive') {
    state.mode = 'play';
    state.hour = 19.05;
    state.weather = 'clear';
    state.questState.questIndex = 1;
    state.questState.stageIndex = 1;
    const car = state.vehicles.find((v) => v.id === 'car');
    car.x = 2860;
    car.y = 2420;
    car.angle = 0.02;
    car.speed = 392;
    state.player = createPlayer(car.x, car.y);
    enterVehicle(state.player, car);
    car.speed = 392;
    const boat = state.vehicles.find((v) => v.id === 'boat');
    boat.x = 2870;
    boat.y = 2230;
    state.camera = { x: 3060, y: 2330, zoom: 0.8 };
    state.badges = 9;
  } else if (shotMode === 'map') {
    state.mode = 'play';
    state.mapOpen = true;
    state.hour = 18.2;
    state.player = createPlayer(1580, 1080);
    state.player.facing = 0.3;
    state.questState.questIndex = 4;
    state.questState.stageIndex = 2;
    state.waypoint = { x: 3980, y: 2600 };
    state.badges = 11;
    for (let i = 0; i < 11; i++) state.world.badges[i].taken = true;
    for (let i = 11; i < 19; i++) state.revealedBadges.add(i);
    for (let gy = 0; gy < 13; gy++) {
      for (let gx = 0; gx < 16; gx++) {
        if ((gx * 7 + gy * 11) % 9 !== 0) state.explored.add(`${gx},${gy}`);
      }
    }
    state.camera = { x: 2200, y: 1700, zoom: 0.4 };
  }
  syncCat();
  updatePrompt();
}

setupShot();
window.__emberfall = state;
requestAnimationFrame(frame);
