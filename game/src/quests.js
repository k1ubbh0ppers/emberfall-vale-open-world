// The courier's work: an eight-chapter main chain that walks and drives the
// player across every district, plus side errands and badge achievements.
// Each quest is a list of stages; a stage is a place to reach and a person
// or landmark to interact with when you get there.

export const MAIN_QUESTS = [
  {
    id: 'first-letter',
    title: 'Chapter 1 · The First Letter',
    giver: 'mira',
    reward: 25,
    fame: 2,
    intro: 'Mira trusts you with a sealed letter for the clocktower keeper.',
    stages: [
      { text: 'Collect the sealed letter from Mira in Old Market', npc: 'mira', x: 860, y: 1260, action: 'Take the letter' },
      { text: 'Deliver it to June by the Clocktower Plaza', npc: 'june', x: 1380, y: 820, action: 'Hand over the letter' },
    ],
    outro: 'June smiles: "Fast feet. The Vale will keep you busy."',
  },
  {
    id: 'medicine-run',
    title: 'Chapter 2 · Medicine Run',
    giver: 'june',
    reward: 40,
    fame: 3,
    intro: 'Fever medicine must reach the lighthouse keeper before dark.',
    stages: [
      { text: 'Pick up the medicine crate from June', npc: 'june', x: 1380, y: 820, action: 'Take the medicine' },
      { text: 'Drive or row east: reach Silas at Lighthouse Point', npc: 'silas', x: 3900, y: 2680, action: 'Deliver the medicine' },
    ],
    outro: 'Silas nods slowly. "The light stays lit tonight, thanks to you."',
  },
  {
    id: 'lost-cat',
    title: 'Chapter 3 · The Lost Cat',
    giver: 'wren',
    reward: 35,
    fame: 3,
    intro: 'Biscuit the market cat has vanished again. Find him.',
    stages: [
      { text: 'Ask Wren where Biscuit was last seen', npc: 'wren', x: 700, y: 1460, action: 'Ask about Biscuit' },
      { text: 'Search the fish stalls at the River Port', x: 2400, y: 2060, action: 'Look under the stalls', cat: true },
      { text: 'Carry Biscuit back to Wren in Old Market', npc: 'wren', x: 700, y: 1460, action: 'Return Biscuit' },
    ],
    outro: 'Biscuit pretends he meant to be found. Wren cries a little.',
  },
  {
    id: 'light-the-beacon',
    title: 'Chapter 4 · Light the Beacon',
    giver: 'silas',
    reward: 55,
    fame: 4,
    intro: 'The lighthouse lamp needs oil from the port before the fog rolls in.',
    stages: [
      { text: 'Collect lamp oil from Tomas at the Ferry Jetty', npc: 'tomas', x: 2660, y: 2200, action: 'Take the oil can' },
      { text: 'Bring the oil to Silas at the Ember Lighthouse', npc: 'silas', x: 3900, y: 2680, action: 'Fill the lamp' },
      { text: 'Light the beacon at the lighthouse door', landmark: 'lighthouse', x: 3980, y: 2600, action: 'Light the beacon' },
    ],
    outro: 'The beam sweeps the lake. Somewhere, a boat changes course for home.',
  },
  {
    id: 'festival-provisions',
    title: 'Chapter 5 · Festival Provisions',
    giver: 'noor',
    reward: 50,
    fame: 4,
    intro: 'The ember festival needs spices, bread and honey before sundown.',
    stages: [
      { text: 'Buy festival spices from Noor in Old Market', npc: 'noor', x: 640, y: 1180, action: 'Collect the spices' },
      { text: 'Collect festival loaves from Ada the baker', npc: 'ada', x: 1460, y: 980, action: 'Collect the loaves' },
      { text: 'Deliver everything to Otto at the Ferris Wheel', npc: 'otto', x: 3240, y: 1920, action: 'Hand over provisions' },
    ],
    outro: 'Otto grins: "Now the festival can smell as good as it looks."',
  },
  {
    id: 'mend-the-wheel',
    title: 'Chapter 6 · Mend the Waterwheel',
    giver: 'gustav',
    reward: 60,
    fame: 5,
    intro: 'The mill wheel has jammed. Bram has the iron pin that fixes it.',
    stages: [
      { text: 'Ask Gustav about the jammed waterwheel', npc: 'gustav', x: 2540, y: 1620, action: 'Inspect the wheel' },
      { text: 'Fetch an iron pin from Bram the blacksmith', npc: 'bram', x: 1700, y: 760, action: 'Take the iron pin' },
      { text: 'Fit the pin at the Mill Waterwheel', landmark: 'waterwheel', x: 2620, y: 1560, action: 'Repair the wheel' },
    ],
    outro: 'The wheel turns, the mill sings, flour dust seasons the air.',
  },
  {
    id: 'star-chart',
    title: 'Chapter 7 · The Star Chart',
    giver: 'priya',
    reward: 70,
    fame: 5,
    intro: 'Priya needs her star chart carried down from the observatory, unfolded.',
    stages: [
      { text: 'Climb to Priya at Starwatch Observatory', npc: 'priya', x: 680, y: 500, action: 'Take the star chart' },
      { text: 'Carry it carefully to Elsie at the Railway Station', npc: 'elsie', x: 1920, y: 2760, action: 'Deliver the chart' },
    ],
    outro: 'Elsie stamps it "FRAGILE" twice. Priya would approve.',
  },
  {
    id: 'ember-festival',
    title: 'Chapter 8 · The Ember Festival',
    giver: 'otto',
    reward: 120,
    fame: 10,
    intro: 'Fireworks, grapes and one last ride: light up the whole valley.',
    stages: [
      { text: 'Collect festival grapes from Rosa on the terraces', npc: 'rosa', x: 980, y: 2540, action: 'Collect the grapes' },
      { text: 'Bring them to Otto at the Harbour Ferris Wheel', npc: 'otto', x: 3240, y: 1920, action: 'Deliver the grapes' },
      { text: 'Light the festival fireworks by the wheel', landmark: 'ferris', x: 3300, y: 1980, action: 'Light the fireworks' },
    ],
    outro: 'The Vale glows ember-gold. You are, officially, its courier.',
  },
];

export const SIDE_QUESTS = [
  {
    id: 'pine-badges', title: 'Pinewood Badge Hunt', giver: 'finn', reward: 30,
    text: 'Find 3 ember badges anywhere in the valley',
    check: (state) => state.badges >= 3,
  },
  {
    id: 'sawmill-lunch', title: 'Lunch for the Sawmill', giver: 'finn', reward: 22,
    text: 'Bring Finn a honey bun from Ada (buy one, then talk to Finn)',
    check: (state) => state.flags.ateBun === false && state.inventory.bun > 0,
  },
  {
    id: 'vine-row', title: 'The Last Vine Row', giver: 'rosa', reward: 26,
    text: 'Visit the Terrace Windmill and the Observatory in one day',
    check: (state) => state.visited.has('windmill') && state.visited.has('observatory'),
  },
];

export const ACHIEVEMENTS = [
  { id: 'first-steps', name: 'First Steps', desc: 'Walk 500 m in the Vale', test: (s) => s.stats.walked > 2000 },
  { id: 'road-runner', name: 'Road Runner', desc: 'Drive 2 km on valley roads', test: (s) => s.stats.driven > 8000 },
  { id: 'bridge-crosser', name: 'Bridge Crosser', desc: 'Cross both stone bridges', test: (s) => s.visited.has('northBridge') && s.visited.has('southBridge') },
  { id: 'badge-5', name: 'Ember Collector', desc: 'Find 5 ember badges', test: (s) => s.badges >= 5 },
  { id: 'badge-15', name: 'Badge Cartographer', desc: 'Find 15 ember badges', test: (s) => s.badges >= 15 },
  { id: 'badge-30', name: 'Keeper of Embers', desc: 'Find all 30 ember badges', test: (s) => s.badges >= 30 },
  { id: 'social', name: 'Valley Regular', desc: 'Talk with 8 townsfolk', test: (s) => s.stats.talkedTo.size >= 8 },
  { id: 'night-owl', name: 'Night Owl', desc: 'Be out after midnight', test: (s) => s.hour < 1.2 && s.stats.walked > 400 },
  { id: 'ferryman', name: 'Ferryman', desc: 'Row the boat across the river', test: (s) => s.flags.rowedAcross === true },
  { id: 'festival', name: 'Festival Courier', desc: 'Finish the main story', test: (s) => s.questIndex >= MAIN_QUESTS.length },
];

export function createQuestState() {
  return {
    questIndex: 0,
    stageIndex: 0,
    completed: [],
    sideDone: [],
    achievements: new Set(),
  };
}

export function currentQuest(qs) {
  return MAIN_QUESTS[qs.questIndex] || null;
}

export function currentStage(qs) {
  const q = currentQuest(qs);
  if (!q) return null;
  return q.stages[qs.stageIndex] || null;
}

// Advance the chain. Returns an event describing what just happened so the
// caller can play sounds, pay rewards and show toasts.
export function advanceQuest(qs) {
  const quest = currentQuest(qs);
  if (!quest) return null;
  qs.stageIndex++;
  if (qs.stageIndex >= quest.stages.length) {
    qs.completed.push(quest.id);
    qs.questIndex++;
    qs.stageIndex = 0;
    return { type: 'quest-complete', quest, next: currentQuest(qs) };
  }
  return { type: 'stage-complete', quest, stage: currentStage(qs) };
}

export function questMarkerForNpc(qs, npcId) {
  const quest = currentQuest(qs);
  if (!quest) return null;
  const stage = currentStage(qs);
  if (stage && stage.npc === npcId) return '!';
  if (quest.giver === npcId && qs.stageIndex === 0) return '?';
  return null;
}
