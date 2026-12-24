// The people of Emberfall Vale: fourteen named townsfolk who patrol, keep
// shop, hand out errands and gossip about the valley. Dialogue is multi-line
// and advances with F; two of them run shops, three offer side errands.

import { dist } from './util.js';

export const NPC_DEFS = [
  {
    id: 'mira', name: 'Mira Bell', role: 'Postmistress', x: 860, y: 1280,
    coat: '#b5523c', skin: '#f0c8a0', hair: '#5a3a28', hat: 'cap',
    patrol: [[860, 1280], [700, 1340], [940, 1330]],
    lines: [
      'You must be the new courier. The satchel suits you.',
      'Every letter in the Vale crosses my counter first. Even the ones with jam on them.',
      'Take Market Row east if you are in a hurry. The fountain shortcut floods after rain.',
    ],
  },
  {
    id: 'tomas', name: 'Tomas Reed', role: 'Ferryman', x: 2660, y: 2200,
    coat: '#3f6d8c', skin: '#d9a878', hair: '#2e2e2e', hat: 'flat',
    patrol: [[2660, 2200], [2580, 2280], [2660, 2200]],
    lines: [
      'River is kind today. She is not always.',
      'My rowboat is yours if you treat her gentle. Press E at the jetty.',
      'Bridges are for carts. Boats are for people with stories.',
    ],
  },
  {
    id: 'ada', name: 'Ada Fenn', role: 'Baker', x: 1460, y: 940,
    coat: '#e0a13e', skin: '#f4d0b0', hair: '#8c5a2e', hat: 'bun',
    patrol: [[1460, 940], [1520, 1000]],
    shop: 'bakery',
    lines: [
      'Warm rolls, courier. You look like a person who skips breakfast.',
      'A honey bun restores more stamina than pride does. Trust me.',
      'If you smell cinnamon near the plaza, that is my doing.',
    ],
  },
  {
    id: 'bram', name: 'Bram Odo', role: 'Blacksmith', x: 1700, y: 760,
    coat: '#5a4a42', skin: '#c98e62', hair: '#1e1e1e', hat: 'none',
    patrol: [[1700, 760], [1640, 840]],
    shop: 'smith',
    lines: [
      'Mind the sparks. Mind them more than the horses do.',
      'I can tune that scooter of yours. Faster legs, faster letters.',
      'A bigger satchel carries more parcels. Simple arithmetic.',
    ],
  },
  {
    id: 'wren', name: 'Wren Hallow', role: 'Cat keeper', x: 700, y: 1460,
    coat: '#6d9a4e', skin: '#f0c8a0', hair: '#c96a45', hat: 'hood',
    patrol: [[700, 1460], [820, 1500], [640, 1520]],
    lines: [
      'Have you seen Biscuit? Orange, smug, answers to nothing.',
      'He hides where the fish stalls are. Or the cheese. He is not loyal.',
      'Bring him home and I will owe you a favour and a pie.',
    ],
  },
  {
    id: 'silas', name: 'Silas Vane', role: 'Lighthouse keeper', x: 3900, y: 2680,
    coat: '#33415e', skin: '#e8b890', hair: '#d8d8d8', hat: 'beanie',
    patrol: [[3900, 2680], [3980, 2720]],
    lines: [
      'The lamp drinks oil and gives back safe boats. Fair trade.',
      'Fog on the lake eats sound first, then light. Keep the beam turning.',
      'Thirty ember badges are scattered in this valley. I have found four. In forty years.',
    ],
  },
  {
    id: 'priya', name: 'Priya Nair', role: 'Astronomer', x: 680, y: 500,
    coat: '#5a4a8c', skin: '#a8744a', hair: '#1e1e2e', hat: 'none',
    patrol: [[680, 500], [600, 560]],
    lines: [
      'The observatory dome sticks when it rains. Everything sticks when it rains.',
      'Tonight the Ember constellation rises over Pinewood. Worth the climb.',
      'Star charts are fragile. Couriers who fold them get remembered. Unkindly.',
    ],
  },
  {
    id: 'gustav', name: 'Gustav Lind', role: 'Miller', x: 2540, y: 1620,
    coat: '#8c7a4e', skin: '#f0c8a0', hair: '#7a6a4a', hat: 'flat',
    patrol: [[2540, 1620], [2620, 1700]],
    lines: [
      'The waterwheel sings when the river is high. Today she hums.',
      'Flour dust gets everywhere. I season my own soup by walking past it.',
      'If the wheel stops, the whole valley eats flat bread. No pressure.',
    ],
  },
  {
    id: 'noor', name: 'Noor Haddad', role: 'Market trader', x: 560, y: 1260,
    coat: '#a83e6d', skin: '#c98e62', hair: '#2e1e1e', hat: 'scarf',
    patrol: [[560, 1260], [520, 1400], [620, 1480]],
    shop: 'market',
    lines: [
      'Spices from three valleys, courier. Smell first, buy second.',
      'Festival week empties my stall by noon. Bring a list and elbows.',
      'The ferris wheel lights look best from my corner. I charge nothing for the view.',
    ],
  },
  {
    id: 'elsie', name: 'Elsie Park', role: 'Stationmaster', x: 1920, y: 2760,
    coat: '#3e6d5a', skin: '#f4d0b0', hair: '#3a3a3a', hat: 'cap',
    patrol: [[1920, 2760], [2040, 2760], [1980, 2680]],
    lines: [
      'Two trains a day. One is early, one is a rumour.',
      'Parcels for the city go on the morning train. Mind the whistle.',
      'I have stamped ten thousand tickets and remember every destination.',
    ],
  },
  {
    id: 'finn', name: 'Finn Alder', role: 'Sawmill hand', x: 3560, y: 860,
    coat: '#7d5a3a', skin: '#e8b890', hair: '#5a3a28', hat: 'beanie',
    patrol: [[3560, 860], [3680, 820], [3620, 940]],
    lines: [
      'Pinewood smells like work and rain. Best smell there is.',
      'Watch for badges on the pine trail. Someone hides them for fun.',
      'If you hear the saw stop, it is lunch. Everything stops for lunch.',
    ],
  },
  {
    id: 'rosa', name: 'Rosa Marín', role: 'Vine keeper', x: 980, y: 2540,
    coat: '#7d3e5a', skin: '#d9a878', hair: '#2e1e2e', hat: 'sun',
    patrol: [[980, 2540], [860, 2620], [1040, 2700]],
    lines: [
      'The terraces catch the last sun. That is the whole secret.',
      'Grapes first, gossip second. Usually.',
      'The windmill sails tell the weather better than the almanac.',
    ],
  },
  {
    id: 'otto', name: 'Otto Krell', role: 'Ferris operator', x: 3240, y: 1920,
    coat: '#4e5a8c', skin: '#f0c8a0', hair: '#8c8c8c', hat: 'flat',
    patrol: [[3240, 1920], [3360, 1920]],
    lines: [
      'Twelve cabins, one creak, zero regrets.',
      'From the top you can see the lighthouse wink. Worth a coin.',
      'Festival fireworks launch from my field. Best seat in the Vale.',
    ],
  },
  {
    id: 'june', name: 'June Okafor', role: 'Healer', x: 1380, y: 840,
    coat: '#e8e2d4', skin: '#8c5a3a', hair: '#1e1e1e', hat: 'scarf',
    patrol: [[1380, 840], [1460, 900]],
    lines: [
      'Medicine travels fast or not at all, courier. That is the job.',
      'Rest when the stamina bar complains. It complains before you fall.',
      'The port road is quickest to the lighthouse, if your wheels behave.',
    ],
  },
];

export const SHOPS = {
  bakery: {
    title: "Ada's Bakery",
    items: [
      { id: 'bun', name: 'Honey bun', price: 6, desc: 'Into your satchel; R eats it, Finn loves them', effect: 'stamina' },
      { id: 'pie', name: 'Berry pie', price: 14, desc: 'Stamina + speed for a while', effect: 'pie' },
      { id: 'tea', name: 'Ember tea', price: 4, desc: 'A warm pause, small stamina', effect: 'tea' },
    ],
  },
  smith: {
    title: "Bram's Smithy",
    items: [
      { id: 'satchel', name: 'Bigger satchel', price: 60, desc: 'Carry more, earn +20% quest coins', effect: 'satchel' },
      { id: 'tune', name: 'Scooter tune-up', price: 80, desc: 'Vehicle top speed +25%', effect: 'tune' },
      { id: 'boots', name: 'Courier boots', price: 45, desc: 'Sprint drains stamina 40% slower', effect: 'boots' },
    ],
  },
  market: {
    title: "Noor's Spice Stall",
    items: [
      { id: 'snack', name: 'Trail snacks', price: 5, desc: 'Restores stamina fully', effect: 'stamina' },
      { id: 'lantern', name: 'Pocket lantern', price: 35, desc: 'A brighter light at night', effect: 'lantern' },
      { id: 'map', name: 'Badge rumour map', price: 25, desc: 'Marks 5 ember badges on the big map', effect: 'badgemap' },
    ],
  },
};

export function createNpcs() {
  return NPC_DEFS.map((def, i) => ({
    ...def,
    x: def.x,
    y: def.y,
    homeX: def.x,
    homeY: def.y,
    waypoint: i % def.patrol.length,
    wait: (i * 1.7) % 4,
    facing: 0.6,
    walkPhase: i * 1.3,
    moving: false,
    speed: 52 + (i % 4) * 9,
    bubbleTimer: 4 + (i * 2.3) % 9,
    bubbleText: null,
    talked: false,
  }));
}

const IDLE_BUBBLES = [
  'Lovely dusk coming.', 'Mind the cart!', 'Fresh bread soon.', 'River is high today.',
  'Festival soon!', 'Where is that cat?', 'Stars tonight, maybe.', 'My feet ache.',
  'Good road, this.', 'Tea. I need tea.',
];

export function updateNpcs(npcs, dt, time, player) {
  for (const npc of npcs) {
    npc.bubbleTimer -= dt;
    if (npc.bubbleTimer <= 0) {
      npc.bubbleTimer = 7 + Math.random() * 8;
      npc.bubbleText = IDLE_BUBBLES[Math.floor(Math.random() * IDLE_BUBBLES.length)];
      npc.bubbleUntil = time + 3.2;
    }
    const nearPlayer = dist(npc.x, npc.y, player.x, player.y) < 150;
    if (nearPlayer) {
      npc.moving = false;
      npc.facing = Math.atan2(player.y - npc.y, player.x - npc.x);
      continue;
    }
    if (npc.wait > 0) {
      npc.wait -= dt;
      npc.moving = false;
      continue;
    }
    const target = npc.patrol[npc.waypoint % npc.patrol.length];
    const d = dist(npc.x, npc.y, target[0], target[1]);
    if (d < 14) {
      npc.waypoint++;
      npc.wait = 1.6 + Math.random() * 2.6;
      npc.moving = false;
      continue;
    }
    const angle = Math.atan2(target[1] - npc.y, target[0] - npc.x);
    npc.facing = angle;
    npc.x += Math.cos(angle) * npc.speed * dt;
    npc.y += Math.sin(angle) * npc.speed * dt;
    npc.walkPhase += dt * 7;
    npc.moving = true;
  }
}

export function nearestNpc(npcs, x, y, maxDist = 110) {
  let best = null;
  let bestD = maxDist;
  for (const npc of npcs) {
    const d = dist(x, y, npc.x, npc.y);
    if (d < bestD) {
      bestD = d;
      best = npc;
    }
  }
  return best;
}

export function npcById(npcs, id) {
  return npcs.find((n) => n.id === id) || null;
}
