// On the till: goods come along the belt, each goes over the scanner the right
// way round and into the bag, heavy things first; loose fruit is weighed and
// rung up by its picture; then the money.
import { GOODS, PRODUCE } from '../kit.js';
import { Item } from '../../acts/items.js';
import { key, money, Till } from '../till.js';

const TOP = 0.9, pick = (list) => list[Math.floor(Math.random() * list.length)], shuffle = (list) => { for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; } return list; };
// how big each is, and whether so many would go into one bag, packed as they should be
const sizes = {};
const size = (kind) => (sizes[kind] ||= (() => { const g = new Item(kind).mesh.geometry; g.computeBoundingBox(); const { min, max } = g.boundingBox; return [max.x - min.x, max.y - min.y]; })());
const fits = (kinds) => { const high = [0, 0]; for (const k of [...kinds].sort((a, b) => (GOODS[b] || PRODUCE[b]).weight - (GOODS[a] || PRODUCE[a]).weight)) { const [w, h] = size(k); if (w > 0.16) high[0] = high[1] = Math.max(...high) + h; else high[high[0] <= high[1] ? 0 : 1] += h; } return Math.max(...high) < 0.5; };
const HELLO = ['Hi there.', 'Morning.', 'Hey, how’s it going?', 'Hello!', 'Just these, thanks.'], BYE = ['Have a good one.', 'Thanks, bye!', 'Take care.', 'Thank you!'];
const BAG = [0.48, 0.572, -0.61], MAT = [0.48, 0.902, -0.925];

export default {
  id: 'cashier', title: 'Cashier', unit: 'Customers', room: 'work_shop', rounds: 5, top: TOP, pay: 96,
  eye: [0.02, 1.64, -0.02], look: [0.04, 1.2, -0.92], fov: 66, tip: 0.17, pan: 0.34, area: { x: [-0.98, 0.98], z: [-0.98, -0.2] },
  *play(b) {
    b.set('checkout', [0, 0, 0]);
    b.set('paydish', MAT);
    const belt = [], { desk, sound } = b;
    let bag = null, weigh = null, good = 1;
    b.heightAt = (p) => (Math.abs(p.x - BAG[0]) < 0.19 && Math.abs(p.z - BAG[2]) < 0.15 && b.held ? 1.03 : TOP);
    b.zone('scan', [0, TOP, -0.63], [0.17, 0.19]);
    b.zone('bag', [BAG[0], TOP, BAG[2]], [0.18, 0.2]);
    const till = new Till(b, {
      at: [0.92, TOP, -0.7], mat: MAT, reader: [0.71, TOP, -0.93],
      extra: (g, board, x, y, w, h) => {
        g.fillStyle = '#e8edf2'; g.font = '600 28px system-ui, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle';
        g.fillText(weigh ? `${weigh.pounds.toFixed(2)} lb. What is it?` : 'Loose fruit: weigh it', x, y + 18);
        const half = (w - 12) / 2, tall = (h - 44) / 2 - 6;
        Object.entries(PRODUCE).forEach(([id, f], i) => {
          const bx = x + (i % 2) * (half + 12), by = y + 40 + Math.floor(i / 2) * (tall + 10);
          key(g, board, bx, by, half, tall, `${f.name}\n$${f.perPound}/lb`, ['#a8302a', '#c8701a', '#a8951c', '#8a8a22'][i], () => ring(id), { size: 25, off: !weigh });
        });
      },
    });
    const ring = (id) => {
      if (!weigh) return;
      const f = PRODUCE[id];
      till.add(`${f.name} ${weigh.pounds.toFixed(2)} lb`, Math.round(weigh.pounds * f.perPound * 100) / 100);
      sound.tone(1750, 0.05, 0.09);
      if (id !== weigh.kind) { good -= 0.2; desk.pop(`Those are ${PRODUCE[weigh.kind].name.toLowerCase()}`, [0, 1.05, -0.63], '#ff8a7a'); } else desk.pop('✓', [0, 1.05, -0.63], '#6fe08a');
      b.stand(); b.lookBack();
      weigh.done = true; weigh.hint = 'Into the bag'; weigh = null; till.screen.redraw();
    };

    // the belt runs up to the scanner and stops there
    b.every((dt) => {
      let edge = -0.36, moved = false;
      for (const t of belt) {
        const x = edge - t.wide / 2;
        if (!t.held && !t.flight) {
          const now = t.home.at.x, to = Math.min(x, now + 0.42 * dt);
          if (to > now) { t.home.at.x = to; moved = true; }
          t.obj.position.x = t.home.at.x;
        }
        edge = Math.min(edge, t.home.at.x) - t.wide / 2 - 0.035;
      }
      if (moved && (this.hum = (this.hum || 0) - dt) < 0) { this.hum = 0.16; sound.burst(0.012, 0.2, 240, 200); }
    });
    b.other = () => { const t = b.held; if (t?.goods) { b.spin(); t.turned = !t.turned; t.over = 0; } };

    const lay = (kind, x) => {
      const fruit = PRODUCE[kind], spec = fruit || GOODS[kind], yaw = (Math.random() - 0.5) * 0.7;
      const t = b.put(kind, [x, TOP, -0.64 + (Math.random() - 0.5) * 0.16], yaw, { take: true, goods: true, kind, spec, lift: 0.03, hint: spec.name });
      const c = Math.abs(Math.cos(yaw)), s = Math.abs(Math.sin(yaw)), size = t.box.getSize(t.home.at.clone());
      t.wide = size.x * c + size.z * s; t.size = size;
      t.turned = !(!fruit && Math.random() < 0.28);           // its bars are on the side away from the glass
      if (fruit) t.pounds = Math.round((0.7 + Math.random() * 1.9) * 100) / 100;
      t.saying = () => (t.stuck ? 'Right-click to turn it round' : t.done ? 'Into the bag' : fruit ? 'Onto the scale' : 'Over the scanner');
      t.moved = (dt, at, speed) => {
        if (t.done || fruit) return;
        if (Math.abs(at.x) < 0.12 && Math.abs(at.z + 0.63) < 0.16) {
          t.over = (t.over || 0) + dt;
          if (!t.turned) { if (t.over > 0.22 && !t.stuck) { t.stuck = true; sound.tone(210, 0.07, 0.16); desk.pop('No read', [0, 1.05, -0.63], '#ffb28a'); } return; }
          if (speed > 2.6) { t.over = 0; if (!t.fast) { t.fast = true; desk.pop('Too fast', [0, 1.05, -0.63], '#ffb28a'); } return; }
          if (t.over > 0.07) { t.done = true; t.stuck = false; till.add(spec.name, spec.price); sound.tone(1750, 0.07, 0.09); desk.pop(money(spec.price), [0, 1.05, -0.63], '#6fe08a'); t.hint = 'Into the bag'; }
        } else { t.over = 0; t.fast = false; }
      };
      t.drop = (zone, at) => {
        if (zone?.name === 'bag') {
          if (!t.done) { desk.note(fruit ? 'Weigh it first' : 'It hasn’t been scanned'); return false; }
          into(t); return true;
        }
        if (zone?.name === 'scan') {
          b.rest(t, zone.at.clone().setX(at.x * 0.4)); off(t);
          if (fruit && !t.done) { b.stand(0.32, 0, -0.1); b.look([0.32, 1.63, 0], [0.52, 1.08, -0.8], 64); weigh = t; till.screen.redraw(); sound.tone(700, 0.03, 0.06); }
          sound.burst(0.06, 0.07, 700, 200); return true;
        }
        if (t.done) { b.rest(t, at, TOP); off(t); return true; }
        if (weigh === t) { weigh = null; till.screen.redraw(); }
        return false;
      };
      t.got = () => { if (weigh === t && !t.done) { weigh = null; till.screen.redraw(); } if (belt.includes(t) && t.done) off(t); };
      return t;
    };
    const off = (t) => { const i = belt.indexOf(t); if (i >= 0) belt.splice(i, 1); };

    // packed in two columns, or right across
    const into = (t) => {
      off(t);
      const wide = t.size.x > 0.16, side = wide ? 0 : bag.high[0] <= bag.high[1] ? 0 : 1, y = wide ? Math.max(...bag.high) : bag.high[side];
      const under = bag.inside.filter((o) => (o.side === side || o.across || wide));
      if (t.spec.weight >= 2 && under.some((o) => o.spec.weight === 0 && !o.crushed)) {
        const o = under.find((p) => p.spec.weight === 0 && !p.crushed); o.crushed = true; good -= 0.18;
        b.tween(0.3, () => {}, () => { o.obj.scale.y *= 0.62; sound.burst(0.16, 0.2, 3200, 500, 'highpass'); });
        guest.call(o.kind === 'eggs' ? 'Careful, my eggs!' : o.kind === 'bread' ? 'You’re squashing the bread.' : 'Those are chips under there!');
      }
      t.side = side; t.across = wide; t.live = false;
      const x = BAG[0] + (wide ? 0 : side ? 0.075 : -0.075), top = y + t.size.y * 1.01;
      if (wide) bag.high = [top, top]; else bag.high[side] = top;
      bag.inside.push(t);
      b.fly(t, [x - (t.box.min.x + t.box.max.x) / 2, BAG[1] + 0.004 + y, BAG[2] + (0.17 - Math.min(0.17, t.size.z)) * (Math.random() - 0.5) * 0.8], 0, 0.32, 0.04, 0, () => sound.burst(0.07, 0.09, 520, 130));
    };
    const open = () => {
      bag = b.put('paperbag', [BAG[0], BAG[1], BAG[2]], 0, { hint: 'Hand them the bag', heavy: true, lift: 0.04, reach: 0.25 });
      bag.live = false; bag.inside = []; bag.high = [0, 0];
      sound.burst(0.07, 0.22, 3800, 1200, 'highpass');
    };

    let guest = null, next = null;
    const come = () => { const g = b.guest(null, [-3.4 - Math.random(), -1.62]); g.go(-1.55, -1.5, 0); g.clip = pick(['waiting', 'look_around', 'idle']); return g; };
    next = come();
    yield* b.shift(function* (round) {
      guest = next; next = round + 1 < b.score.of ? come() : null;
      good = 1;
      till.start(); open();
      const list = Math.random() < 0.75 ? [pick(Object.keys(PRODUCE))] : [], many = 4 + Math.min(2, round);
      for (const k of shuffle(Object.keys(GOODS))) if (list.length < many && fits([...list, k])) list.push(k);
      shuffle(list);
      guest.clip = null;
      yield guest.go(-0.72, -1.42, 0);
      guest.call(pick(HELLO));
      guest.clip = 'waiting';
      let x = -0.62;
      for (const kind of list) {
        const t = lay(kind, x);
        x -= t.wide / 2 + 0.03; t.home.at.x = x; t.obj.position.x = x; x -= t.wide / 2;
        belt.push(t);
        t.obj.scale.setScalar(0.001);
        b.tween(0.18, (k) => t.obj.scale.setScalar(Math.max(0.001, k)));
        sound.burst(0.05, 0.06, 620, 180);
        yield 0.22;
      }
      const began = b.time, all = list.length;
      if (!round) desk.goal('Drag each thing over the scanner, then into the bag. Heavy things first'); else desk.goal('');
      yield () => { if (bag.inside.length >= 2 && !round) desk.goal(''); return bag.inside.length >= all; };
      guest.clip = null;
      guest.go(0.42, -1.4, 0);
      desk.goal('Press TOTAL on the screen');
      b.stand(0.42, 0, -0.12);
      b.look([0.42, 1.62, 0.02], [0.68, 0.98, -0.72], 60);
      yield () => till.asked;
      guest.clip = 'idle';
      good -= 1 - (yield* till.pay(guest, Math.random() < 0.6 || !round));
      // the bag over the counter
      desk.goal('Hand them the bag');
      bag.live = true;
      let handed = false;
      bag.take = true;
      bag.taken = () => { for (const t of bag.inside) bag.obj.attach(t.obj); };
      bag.drop = (zone, at) => { if (at.z > -0.72 && Math.abs(at.x - BAG[0]) < 0.25) return false; handed = true; b.rest(bag, at.clone().setZ(Math.min(at.z, -0.84)), TOP); return true; };
      bag.tap = () => { handed = true; b.fly(bag, [0.36, TOP, -0.86], 0, 0.45, 0.12, 0); };
      yield () => handed;
      desk.goal('');
      bag.live = false;
      yield 0.35;
      const mine = bag, item = b.give(mine), leaving = guest;
      for (const t of mine.inside) b.things.delete(t);
      leaving.onGone = () => { for (const t of mine.inside) t.item.dispose?.(); };
      leaving.call(good > 0.8 ? pick(BYE) : 'Hm. Bye.');
      leaving.do(function* (a) { yield a.take('R', item, { seconds: 0.5 }); yield a.carry('R', [0.26, 0.24, -0.62], 0.5); });
      leaving.go(2.3, -1.5); leaving.go(2.5, 1.4);
      leaving.do(function* () { b.tween(0.01, () => {}, () => leaving.remove()); yield 0.1; });
      b.stand(); b.lookBack();
      const slow = Math.max(0, (b.time - began - (24 + all * 5.5)) / 60);
      return { good: good - Math.min(0.3, slow * 0.4) };
    }, (i, n) => `Customer ${i + 1} of ${n}`);
  },
};
