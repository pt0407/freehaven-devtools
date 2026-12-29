// What the player has chosen, kept in the browser: graphics, what is on screen,
// sound, mouse and camera, the rules of the city, and which key does what.

const KEY = 'freehaven.settings';
const stored = (name) => { try { return localStorage.getItem(name); } catch { return null; } };

export const DEFAULTS = {
  // graphics
  preset: 'high', ultra: false, resolution: 1.25, dynamic: true, shadows: 'medium', shadowRange: 1, detail: 1, view: 1,
  people: 1, cars: 1, parked: 1, riders: 1, fps: 0, brightness: 1, fov: 66,
  // on screen
  hud: true, hudSize: 1, minimap: true, mapSize: 1, mapZoom: 1, crosshair: true, crossColour: '#ffffff', counter: false,
  subtitles: 1, markers: true, units: 'mph',
  // sound
  volume: 1,
  // mouse and camera
  sensX: 1, sensY: 1, aimSens: 0.8, invertY: false, aimToggle: false, sprintToggle: false, pace: 'walk', camera: 1, shake: true,
  // the city
  weather: 'auto', timeSpeed: 1, police: true, cameras: true, gore: true,
};

export const PRESETS = {
  low: { ultra: false, resolution: 0.85, shadows: 'off', detail: 0.6, view: 0.6, people: 0.4, cars: 0.5, parked: 0.6, riders: 0.4 },
  medium: { ultra: false, resolution: 1, shadows: 'low', detail: 0.8, view: 0.8, people: 0.7, cars: 0.75, parked: 0.85, riders: 0.7 },
  high: { ultra: false, resolution: 1.25, shadows: 'medium', detail: 1, view: 1, people: 1, cars: 1, parked: 1, riders: 1 },
  ultra: { ultra: true, resolution: 1.5, shadows: 'high', detail: 1.15, view: 1.2, people: 1, cars: 1, parked: 1, riders: 1 },
};

// [name, the key the game is written for, what it does, group]
export const ACTIONS = [
  ['forward', 'KeyW', 'Forward / accelerate', 'Moving'], ['back', 'KeyS', 'Back / brake', 'Moving'], ['left', 'KeyA', 'Left', 'Moving'], ['right', 'KeyD', 'Right', 'Moving'],
  ['sprint', 'ShiftLeft', 'Run', 'Moving'], ['jump', 'Space', 'Jump, vault, climb · handbrake', 'Moving'], ['jog', 'AltLeft', 'Jog (or walk)', 'Moving'],
  ['crouch', 'KeyC', 'Crouch, slide when running · car editor', 'Moving'], ['roll', 'KeyX', 'Combat roll · second car feature', 'Moving'],
  ['use', 'KeyE', 'Use, get in, pick up', 'Doing'], ['phone', 'KeyO', 'Phone', 'Doing'], ['map', 'KeyM', 'Big map', 'Doing'], ['bag', 'KeyI', 'Bag', 'Doing'],
  ['treat', 'KeyH', 'Treat wounds · horn', 'Doing'], ['eat', 'KeyG', 'Eat or drink · carry a body', 'Doing'], ['grab', 'KeyF', 'Grab, drag, throw · car feature', 'Doing'],
  ['mask', 'KeyN', 'Bandana', 'Doing'], ['hands', 'KeyB', 'Hands up', 'Doing'], ['car', 'KeyP', 'Have your car brought', 'Doing'], ['lights', 'KeyL', 'Headlights', 'Doing'], ['hail', 'KeyY', 'Wave down a cab', 'Doing'], ['wait', 'KeyT', 'Wait three hours', 'Doing'],
  ['wheel', 'Tab', 'Weapon wheel (hold)', 'Weapons'], ['reload', 'KeyR', 'Reload', 'Weapons'], ['aim', 'KeyQ', 'Aim down the sights', 'Weapons'], ['last', 'KeyZ', 'Last weapon', 'Weapons'],
  ['view', 'KeyV', 'First / third person', 'Game'], ['ultra', 'KeyU', 'Ultra graphics', 'Game'], ['sound', 'KeyK', 'Sound on / off', 'Game'], ['fps', 'F3', 'Frame rate', 'Game'],
  ['skip', 'Enter', 'Skip a line of talk', 'Game'], ['skipAll', 'Backspace', 'Skip the ride', 'Game'],
];

const NAMES = { ShiftLeft: 'Shift', ShiftRight: 'Right Shift', AltLeft: 'Alt', AltRight: 'Right Alt', ControlLeft: 'Ctrl', ControlRight: 'Right Ctrl', MetaLeft: 'Cmd', Space: 'Space',
  Backspace: 'Backspace', Enter: 'Enter', Tab: 'Tab', CapsLock: 'Caps', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Backquote: '`', Minus: '-', Equal: '=',
  BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: '’', Comma: ',', Period: '.', Slash: '/', Backslash: '\\' };

class Settings {
  constructor() {
    let saved = {};
    try { saved = JSON.parse(stored(KEY)) || {}; } catch { /* a damaged entry: start again */ }
    this.values = { ...DEFAULTS, ultra: stored('freehaven.ultra') === '1', ...saved.values };
    this.binds = { ...saved.binds };
    this.#map();
  }

  save() {
    try { localStorage.setItem(KEY, JSON.stringify({ values: this.values, binds: this.binds })); } catch { /* private window */ }
  }

  set(name, value) {
    this.values[name] = value;
    this.save();
  }

  reset() {
    this.values = { ...DEFAULTS };
    this.save();
  }

  // ---- keys ----

  key(name) { return this.binds[name] || ACTIONS.find((a) => a[0] === name)[1]; }

  // the key he pressed, as the game knows it; null if it has been given away
  canonical(code) {
    return this.table.has(code) ? this.table.get(code) : code;
  }

  bind(name, code) {
    const was = this.key(name);
    // whoever had that key takes this one's old key
    const other = ACTIONS.find((a) => a[0] !== name && this.key(a[0]) === code);
    if (other) this.binds[other[0]] = was;
    this.binds[name] = code;
    for (const [id, def] of ACTIONS) if (this.binds[id] === def) delete this.binds[id];
    this.#map();
    this.save();
  }

  resetKeys() {
    this.binds = {};
    this.#map();
    this.save();
  }

  #map() {
    this.table = new Map();
    for (const [id, def] of ACTIONS) if (this.key(id) !== def) this.table.set(def, null);
    for (const [id, def] of ACTIONS) if (this.key(id) !== def) this.table.set(this.key(id), def);
  }

  keyName(code) { return NAMES[code] || code.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num '); }

  // on-screen hints name the keys he has chosen
  // the key that does what `def` does unless it has been changed
  name(def) { const a = ACTIONS.find((x) => x[1] === def); return a ? this.keyName(this.key(a[0])) : this.keyName(def); }

  hint(text) {
    if (!text || !this.table.size) return text;
    const named = (def) => { const a = ACTIONS.find((x) => x[1] === def); return a ? this.keyName(this.key(a[0])) : this.keyName(def); };
    return String(text)
      .replace(/\bW A S D\b/g, ['KeyW', 'KeyA', 'KeyS', 'KeyD'].map(named).join(' '))
      .replace(/(^|[\s·.?!])([BCEFGHILMNOPQRTUVXYZ])(?=\s{2,}| to | beside )/g, (all, lead, letter) => lead + named(`Key${letter}`));
  }
}

export const settings = new Settings();
