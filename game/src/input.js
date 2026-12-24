// Keyboard and mouse for Emberfall Vale. Held keys feed movement; single
// presses are queued as actions the main loop drains each frame, so a tap
// is never lost between frames.

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.actions = [];
    this.mouse = { x: 0, y: 0, down: false, clicked: null, wheel: 0 };
    this.bind();
  }

  bind() {
    window.addEventListener('keydown', (e) => {
      const key = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) e.preventDefault();
      if (!e.repeat) this.actions.push(key);
      this.keys.add(key);
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.key.toLowerCase());
    });
    window.addEventListener('blur', () => this.keys.clear());
    this.canvas.addEventListener('mousemove', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.mouse.x = e.clientX - rect.left;
      this.mouse.y = e.clientY - rect.top;
    });
    this.canvas.addEventListener('mousedown', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.mouse.down = true;
      this.mouse.clicked = { x: e.clientX - rect.left, y: e.clientY - rect.top, button: e.button };
    });
    window.addEventListener('mouseup', () => {
      this.mouse.down = false;
    });
    this.canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.mouse.wheel += Math.sign(e.deltaY);
    }, { passive: false });
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  get move() {
    const k = this.keys;
    return {
      left: k.has('a') || k.has('arrowleft'),
      right: k.has('d') || k.has('arrowright'),
      up: k.has('w') || k.has('arrowup'),
      down: k.has('s') || k.has('arrowdown'),
      sprint: k.has('shift'),
      brake: k.has(' '),
    };
  }

  drainActions() {
    const out = this.actions;
    this.actions = [];
    return out;
  }

  takeClick() {
    const click = this.mouse.clicked;
    this.mouse.clicked = null;
    return click;
  }

  takeWheel() {
    const wheel = this.mouse.wheel;
    this.mouse.wheel = 0;
    return wheel;
  }
}

export const KEY_HELP = [
  ['W A S D / Arrows', 'Walk, or drive when in a vehicle'],
  ['Shift', 'Sprint (drains stamina)'],
  ['E', 'Get on / off scooter, car or rowboat'],
  ['F', 'Talk, deliver, pick up, light, repair'],
  ['B', "Open a shopkeeper's shop"],
  ['R', 'Eat a honey bun from your satchel'],
  ['Space', 'Brake and handbrake drift'],
  ['M', 'Full valley map (click to set a waypoint)'],
  ['J', 'Quest journal'],
  ['H', 'Help panel'],
  ['P / Esc', 'Pause'],
  ['N', 'Sound on / off'],
  ['T', 'Wait an hour (watch the light change)'],
  ['Mouse wheel', 'Zoom camera 0.7x to 1.6x'],
  ['Click minimap', 'Set a navigation waypoint'],
  ['Click a person / landmark', 'Open their info card'],
  ['1 - 3', 'Buy shop items when a shop is open'],
];
