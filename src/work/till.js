// The till every shop uses: a screen with real buttons, a drawer that springs
// out, notes and coins picked one at a time, a card reader. A job brings what
// is being sold; this does the money.
import { Board } from './desk.js';
import { Item } from '../acts/items.js';

export const money = (n) => `$${(Math.round(n * 100) / 100).toFixed(2)}`;
const NOTES = [20, 10, 5, 1], COINS = [25, 10, 5, 1];
const cents = (n) => Math.round(n * 100);

// a flat button with words on it
export function key(g, board, x, y, w, h, words, colour, press, { ink = '#fff', size = 30, hint = '', off = false } = {}) {
  const b = board.button(x, y, w, h, press, hint || words), lit = board.lit(x, y) && !off;
  b.off = off;
  g.fillStyle = off ? '#2b3036' : colour; g.beginPath(); g.roundRect(x, y, w, h, 10); g.fill();
  if (lit) { g.strokeStyle = '#ffd65c'; g.lineWidth = 6; g.stroke(); }
  g.fillStyle = off ? '#6a727c' : ink; g.font = `700 ${size}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  words.split('\n').forEach((line, i, all) => g.fillText(line, x + w / 2, y + h / 2 + (i - (all.length - 1) / 2) * size * 1.15, w - 12));
}

export class Till {
  // `at`: the middle of the drawer's box on the counter; `mat`: where money changes hands; `reader`: the card reader's place
  constructor(b, { at, mat, reader, name = 'GREENWAY MARKET', extra = null, turn = -0.35 }) {
    Object.assign(this, { b, at, mat, name, extra, lines: [], mode: 'sale', open: 0, wantOpen: 0, stock: [], given: [], paid: 0 });
    const [x, y, z] = at;
    b.till = this;
    b.set('tillbox', at);
    this.drawer = b.put('drawer', [x, y + 0.012, z]);
    this.drawer.live = false;
    this.drawer.box.min.z = 0.17; this.drawer.box.min.y = 0; this.drawer.press3 = [0, 0.06, 0.21]; this.drawer.flat = true;
    b.set('tillpost', [x - 0.02, y + 0.135, z - 0.05], turn);
    b.set('receiptprinter', [x + 0.15, y + 0.135, z + 0.08], turn);
    b.set('terminal', reader, Math.PI);
    this.reader = reader;
    const s = Math.sin(turn), c = Math.cos(turn), out = 0.0275;
    this.screen = new Board(b, { at: [x - 0.02 + s * out, y + 0.435, z - 0.05 + c * out], w: 0.345, h: 0.225, wide: 860, yaw: turn, tilt: -0.32, glow: 1.15, draw: (g, W, H, board) => this.#draw(g, W, H, board) });
    b.zone('mat', mat, [0.13, 0.075]);
    b.zone('drawer', [x, y, z + 0.36], [0.27, 0.24], { off: true });
    b.every((dt) => this.#slide(dt));
  }

  get total() { return this.lines.reduce((s, l) => s + cents(l.price), 0) / 100; }
  add(name, price) { this.lines.push({ name, price }); this.screen.redraw(); }

  #slide(dt) {
    const was = this.open;
    this.open += (this.wantOpen - this.open) * (1 - Math.exp(-(this.wantOpen ? 11 : 9) * dt));
    if (Math.abs(was - this.open) < 1e-5) return;
    const off = this.open * 0.37, [x, y, z] = this.at;
    this.drawer.obj.position.z = z + off;
    for (const p of this.stock) p.obj.position.z = p.home.at.z = z + off + p.own;
    if (!this.wantOpen && this.open < 0.03 && this.stock.length) { for (const p of this.stock) p.remove(); this.stock.length = 0; }
  }

  spring() {
    const { b } = this, [x, y, z] = this.at;
    this.wantOpen = 1;
    b.sound.ping?.(); b.sound.burst(0.2, 0.12, 700, 120);
    if (this.stock.length) return;
    NOTES.forEach((n, i) => this.#pile(`notes${n}`, `note${n}`, n, x - 0.165 + i * 0.11, y + 0.021, -0.075, Math.PI / 2));
    COINS.forEach((n, i) => this.#pile(`coins${n}`, `coin${n}`, n / 100, x - 0.165 + i * 0.11, y + 0.021, 0.124, 0));
    this.b.zones.get('drawer').off = false;
  }
  #pile(kind, one, worth, x, y, own, yaw) {
    const pile = this.b.put(kind, [x, y, this.at[2] + own], yaw, { hint: worth < 1 ? `${Math.round(worth * 100)}¢` : `$${worth}` });
    pile.own = own; pile.worth = worth; pile.easy = 0.004;
    pile.take = () => {
      if (this.mode !== 'change') { if (this.mode === 'cash') this.b.desk.note('Put their money in the drawer first'); return false; }
      const p = pile.at, bit = this.b.put(one, [p.x, p.y + 0.012, p.z], yaw, { hint: 'Take it back', lift: 0.045 });
      bit.worth = worth;
      bit.drop = (zone) => { if (zone?.name === 'mat') this.#lay(bit); else bit.remove(); return true; };
      bit.tap = () => this.#lay(bit);
      this.b.grab(bit);
      return false;
    };
    this.stock.push(pile);
  }
  // on the mat, each a little over the last
  #lay(bit) {
    const { b, mat } = this, n = this.given.length, coin = bit.worth < 1;
    if (this.given.includes(bit)) return;
    this.given.push(bit);
    bit.take = () => { this.given.splice(this.given.indexOf(bit), 1); this.screen.redraw(); b.sound.burst(0.04, 0.05, 1400, 600); b.fly(bit, [this.at[0], this.at[1] + 0.05, this.at[2] + 0.3], 0, 0.22, 0.08, 0, () => bit.remove()); return false; };
    bit.tap = null;
    const k = coin ? this.given.filter((g) => g.worth < 1).length : n - this.given.filter((g) => g.worth < 1).length;
    b.fly(bit, coin ? [mat[0] + 0.065 + (k % 3) * 0.022, mat[1] + 0.004 + n * 0.0006, mat[2] + 0.03 - Math.floor((k - 1) / 3) * 0.022] : [mat[0] - 0.05 + k * 0.007, mat[1] + 0.004 + n * 0.0008, mat[2] + (k % 2) * 0.008], coin ? k : 0.08 * (k % 3 - 1), 0.2, 0.04, 0);
    if (coin) b.sound.tone?.(2600 + bit.worth * 900, 0.035, 0.09); else b.sound.burst(0.05, 0.08, 2600, 900, 'highpass');
    this.screen.redraw();
  }
  get laid() { return this.given.reduce((s, g) => s + cents(g.worth), 0) / 100; }

  start() { this.lines.length = 0; this.mode = 'sale'; this.paid = 0; this.asked = false; this.screen.redraw(); }

  // the money: answers with how well it was done
  *pay(guest, cash) {
    const { b, mat } = this, due = this.total;
    this.mode = 'ask'; this.due = due; this.screen.redraw();
    guest.call(cash ? 'Cash, please.' : 'I’ll pay by card.');
    if (!cash) {
      b.desk.goal('Press CARD on the screen');
      this.how = null;
      yield () => this.how;
      if (this.how === 'cash') { guest.call('No, by card.'); this.how = null; yield () => this.how === 'card'; }
      this.mode = 'card'; this.screen.redraw(); b.desk.goal('');
      const card = new Item('card'), [x, y, z] = this.reader;
      yield guest.do(function* (a) {
        a.body.attach('R', card, card.grips.main);
        yield a.hold('R', [0.32, 0.16, 0.0], [-0.2, 0.2, 0.95], [-0.9, 0, 0.2], 0.4);
        yield a.offer('R', b.world3([x, y + 0.105, z - 0.03]), 0.55, b.heading(0));
        yield 0.5;
      });
      b.sound.tone(1200, 0.06, 0.1); b.sound.tone(1650, 0.06, 0.14, null, 0.12);
      this.mode = 'done'; this.screen.redraw();
      guest.do(function* (a) { yield a.free('R', 0.5); a.body.detach('R', b.root).dispose(); });
      yield 0.7;
      return 1;
    }
    this.how = null;
    b.desk.goal('Press CASH on the screen');
    yield () => this.how;
    if (this.how === 'card') { guest.call('Oh, I have cash.'); this.how = null; yield () => this.how === 'cash'; }
    // the note they would have: the next one up, or a few together
    const up = [5, 10, 20, 50].filter((n) => n > due), note = up.length ? up[Math.random() < 0.65 ? 0 : Math.min(1, up.length - 1)] : 50, many = Math.ceil(due / note), held = [];
    this.paid = many * note; this.mode = 'cash'; this.screen.redraw();
    for (let i = 0; i < many; i++) {
      const bill = new Item(`note${note}`);
      yield guest.do(function* (a) {
        a.body.attach('R', bill, bill.grips.main);
        yield a.hold('R', [0.32, 0.14, -0.02], [-0.3, 0, 0.95], [0, -1, 0], 0.35);
        yield a.put('R', b.world3([mat[0] - 0.02 + i * 0.01, mat[1] + 0.004 + i * 0.002, mat[2]]), b.heading(0), { parent: b.root, seconds: 0.5 });
      });
      const thing = b.put(bill, [bill.object.position.x, bill.object.position.y, bill.object.position.z], bill.object.rotation.y, { take: true, hint: `Take the $${note}` });
      thing.taken = () => this.wantOpen || this.spring();
      const away = () => { held.push(thing); b.fly(thing, [this.at[0] - 0.165 + Math.max(0, NOTES.indexOf(note)) * 0.11, this.at[1] + 0.036, this.at[2] + 0.295], Math.PI / 2, 0.25, 0.06, 0, () => thing.remove()); return true; };
      thing.drop = (zone) => zone?.name === 'drawer' && away(); thing.tap = away;
      thing.easy = 0.015;
    }
    guest.do(function* (a) { yield a.free('R', 0.5); });
    b.desk.goal(`Take the ${many > 1 ? 'notes' : 'note'} and put ${many > 1 ? 'them' : 'it'} in the drawer`);
    yield () => held.length >= many;
    this.mode = 'change'; this.screen.redraw();
    let good = 1;
    for (;;) {
      b.desk.goal(`Count out ${money(this.paid - due)} in change, then shut the drawer`);
      this.drawer.live = true; this.drawer.hint = 'Shut the drawer';
      this.shut = false;
      this.drawer.press = () => { this.shut = true; };
      yield () => this.shut;
      const off = cents(this.laid) - cents(this.paid - due);
      if (!off) break;
      good = Math.max(0.35, good - 0.35);
      if (off < 0) { guest.call(`I think I’m ${money(-off / 100)} short.`); b.sound.tone(180, 0.1, 0.2); b.desk.pop('Not enough', mat, '#ff8a7a'); continue; }
      // too much: some say so, and some do not
      if (Math.random() < 0.5) { guest.call('That’s too much, you’ve overpaid me.'); continue; }
      guest.call('Thanks!'); b.desk.pop(`Overpaid ${money(off / 100)}`, mat, '#ff8a7a');
      break;
    }
    this.drawer.live = false; this.drawer.press = null; this.wantOpen = 0; b.zones.get('drawer').off = true;
    b.sound.burst(0.18, 0.1, 420, 90);
    this.mode = 'done'; this.screen.redraw(); b.desk.goal('');
    const bits = this.given.splice(0);
    yield guest.do(function* (a) { yield a.to('R', b.world3([mat[0], mat[1] + 0.05, mat[2]]), [0, -0.5, 0.85], [0, -0.85, -0.5], 0.5); yield 0.1; for (const bit of bits) bit.remove(); a.free('R', 0.5)(0); });
    return good;
  }

  #draw(g, W, H, board) {
    g.fillStyle = '#12161b'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#1f5a3a'; g.fillRect(0, 0, W, 54);
    const say = (words, x, y, size, ink = '#e8edf2', align = 'left', weight = 600) => { g.fillStyle = ink; g.font = `${weight} ${size}px system-ui, sans-serif`; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(words, x, y); };
    say(this.name, 20, 28, 26, '#fff', 'left', 800); say('LANE 2', W - 20, 28, 24, '#cfe8d8', 'right');
    g.fillStyle = '#f6f7f4'; g.fillRect(16, 68, 440, H - 84);
    const seen = this.lines.slice(-8);
    seen.forEach((l, i) => { say(l.name, 32, 96 + i * 42, 27, '#1b1f24'); say(money(l.price), 440, 96 + i * 42, 27, '#1b1f24', 'right'); });
    g.fillStyle = '#d9ddd6'; g.fillRect(16, H - 98, 440, 82);
    say('TOTAL', 32, H - 57, 30, '#1b1f24', 'left', 800); say(money(this.total), 440, H - 57, 44, '#1b1f24', 'right', 800);
    const x = 474, w = W - x - 16;
    if (this.mode === 'sale') { const y = this.extra ? this.extra(g, board, x, 68, w, H - 84 - 108) : 68; void y; key(g, board, x, H - 98, w, 82, 'TOTAL', '#2f8f55', () => { this.asked = true; this.b.sound.tone(900, 0.04, 0.06); }, { size: 38, off: !this.lines.length }); } else if (this.mode === 'ask') {
      say('How are they paying?', x, 96, 30);
      key(g, board, x, 126, w, 150, 'CASH', '#2f8f55', () => { this.how = 'cash'; this.b.sound.tone(900, 0.04, 0.06); }, { size: 48 });
      key(g, board, x, 292, w, 150, 'CARD', '#2a6fb8', () => { this.how = 'card'; this.b.sound.tone(900, 0.04, 0.06); }, { size: 48 });
    } else if (this.mode === 'card') { say('Waiting for card…', x, 110, 32); say(money(this.due), x, 180, 60, '#fff', 'left', 800); } else if (this.mode === 'done') { say('PAID', x, 120, 56, '#6fe08a', 'left', 800); say('Thank you', x, 180, 32); } else {
      say('Cash given', x, 96, 28, '#a9b4bf'); say(money(this.paid), W - 20, 96, 32, '#fff', 'right');
      say('Change due', x, 158, 28, '#a9b4bf'); say(money(this.paid - this.due), W - 20, 206, 62, '#ffd65c', 'right', 800);
      if (this.mode === 'change') { say('Counted out', x, 288, 28, '#a9b4bf'); const right = cents(this.laid) === cents(this.paid - this.due); say(money(this.laid), W - 20, 334, 56, right ? '#6fe08a' : '#fff', 'right', 800); }
    }
  }
}
