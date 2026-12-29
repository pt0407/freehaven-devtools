// In the clothes shop: what they bring is folded, the size they want is found on
// the shelf, the security tag taken off, then the bag and the till.
import * as THREE from 'three';
import { Till } from '../till.js';
import { Shirt, FOLD } from '../shirt.js';
import { Item } from '../../acts/items.js';
import { clay } from '../../acts/clay.js';

const PI = Math.PI, TOP = 0.922, V = (...a) => new THREE.Vector3(...a), pick = (list) => list[Math.floor(Math.random() * list.length)], clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const COLOURS = [['navy', 0x22304f], ['red', 0x9c2a26], ['green', 0x3c5a40], ['cream', 0xe2d6b8]], SIZES = ['S', 'M', 'L'], PRICE = { navy: 24, red: 22, green: 26, cream: 28 };
const FLAT = [0, TOP + 0.002, -0.6], SHELF = [-0.88, TOP, -0.8], PAD = [0.46, TOP, -0.76], BAG = [0.5, TOP, -0.47], MAT = [0.73, TOP, -0.35];

export default {
  id: 'sales', title: 'Sales assistant', unit: 'Customers', room: 'work_store', rounds: 4, top: TOP, pay: 104, roam: [0.55, 0.6], minutes: 110,
  eye: [0, 1.68, 0.02], look: [0, 1.2, -0.86], fov: 68, tip: 0.24, pan: 0.18, area: { x: [-1.2, 1.2], z: [-0.98, -0.27] }, left: [-0.33, TOP + 0.02, -0.3],
  *play(b) {
    const { desk, sound } = b, S = (b.sales = {}), till = new Till(b, { at: [1.02, TOP, -0.7], mat: MAT, reader: [0.72, TOP, -0.93], name: 'NORTH & PIKE' });
    b.set('shopcounter', [0, 0, 0]); b.set('paydish', MAT); b.set('cubby', SHELF); b.set('detacher', PAD);
    b.zone('pad', PAD, [0.15, 0.13]); b.zone('bag', BAG, [0.17, 0.13]); b.zone('flat', FLAT, [0.34, 0.33]); b.zone('over', [0.1, TOP, -0.95], [0.5, 0.08]);
    b.heightAt = (p) => (b.held?.shirt && Math.hypot(p.x - PAD[0], p.z - PAD[2]) < 0.14 ? TOP + 0.05 : b.held?.shirt && S.bag && !S.bag.gone && Math.hypot(p.x - BAG[0], p.z - BAG[2]) < 0.15 ? TOP + 0.13 : TOP);

    // ---- the shelf: a pile of each colour in each size ----
    const dyes = [];
    COLOURS.forEach(([name, hex], row) => SIZES.forEach((size, col) => {
      const at = [SHELF[0] - 0.262 + col * 0.262, TOP + 0.013 + (3 - row) * 0.118, SHELF[2] + 0.015], pile = b.put('foldedpile', at, 0, { hint: `${name}, ${size}` }), dye = clay(); dye.color.set(hex).convertSRGBToLinear(); dye.color.set(hex); pile.item.mesh.material = dye; dyes.push(dye);
      const tag = new Shirt(hex, size).tag.clone(); tag.rotation.set(PI / 2, 0, 0); tag.position.set(0.05, 0.03, 0.134); pile.obj.add(tag); pile.easy = 0; pile.press3 = [0, 0.05, 0.12];
      pile.take = () => {
        const t = garment(new Shirt(hex, size).shut(), name, size, [at[0], at[1] + 0.03, at[2] + 0.12]); t.fresh = true; ready(t);
        t.drop = (zone, p) => { if (p.x < -0.42) { t.remove(); return true; } t.fresh = false; return settle(t)(zone, p); }; b.grab(t); return false;
      };
    }));

    const garment = (shirt, name, size, at) => {
      const t = b.put(shirt, at, 0, { lift: 0.05 }); Object.assign(t, { shirt: true, colour: name, size, tagged: true, scanned: false });
      const tag = (t.tag = new Item('hardtag').object); tag.position.set(-0.07, shirt.folded ? 0.03 : 0.01, -0.2); t.obj.add(tag);
      t.hint = () => (t.item.folded ? (t.tagged ? `${name} tee, ${size}: tag still on` : `${name} tee, ${size}`) : 'Fold it: drag a sleeve in, or the hem up');
      return t;
    };
    // folded: it can be lifted
    const ready = (t) => { t.hold = null; t.touch = null; t.take = true; t.box.setFromCenterAndSize(V(0, 0.02, -0.15), V(0.26, 0.05, 0.37)); t.grip = { on: [0.118, 0.018, -0.12], thumb: [-0.35, 0.55, 0.75], fingers: [-0.86, -0.5, -0.12], r: 0.016, along: 0.1, over: [0.8, 0.5], loose: 0.55 }; t.item.grips = { main: t.grip }; t.drop = settle(t); };
    const settle = (t) => (zone, p) => {
      if (zone?.name === 'pad') { const at = V(PAD[0], TOP + 0.046, PAD[2] + 0.15); t.home.at.copy(at); t.home.yaw = 0; b.fly(t, at, 0, 0.16, 0.01, 0, () => { if (!t.tagged) return; t.tagged = false; t.tag.removeFromParent(); sound.burst(0.05, 0.05, 1500, 500); sound.tone(1650, 0.05, 0.09); t.scanned = true; till.add(`Tee ${t.colour} ${t.size}`, PRICE[t.colour]); desk.pop(`$${PRICE[t.colour]}`, [PAD[0], TOP + 0.16, PAD[2]], '#ffffff'); }); return true; }
      if (zone?.name === 'bag' && S.bag && !S.shut) {
        if (t.tagged) { desk.note('Take the security tag off first'); } else { S.inside.push(t); t.live = false; const n = S.inside.length; b.fly(t, V(BAG[0], TOP + 0.015 + n * 0.034, BAG[2] + 0.05), 0, 0.26, 0.08, 0, () => { sound.burst(0.08, 0.18, 3200, 1100, 'highpass'); }); t.obj.scale.setScalar(0.7); return true; }
      }
      const at = V(clamp(p.x, -0.34, 0.24), TOP + 0.002, -0.42); if (S.lying && !S.lying.item.folded && S.lying !== t) at.x = 0.24; t.home.at.copy(at); t.home.yaw = 0; b.fly(t, at, 0, 0.16, 0.01, 0); sound.burst(0.06, 0.08, 500, 180); return true;
    };
    // spread out on the counter: a sleeve or the hem taken hold of and turned over
    const spread = (t) => {
      t.box.setFromCenterAndSize(V(0, 0.01, 0), V(0.72, 0.03, 0.68)); t.easy = 0; let part = -1, from = 0; t.whole = [[0.5, 0.6, 0.4], [0.5, 0.6, 0.4], [0.55, 0.6, 0.4], [0.6, 0.6, 0.4]]; t.way = [-0.35, -0.6, -0.7]; t.palm = [0, -0.75, 0.6];
      const where = () => [b.point.x - t.at.x, b.point.z - t.at.z]; let angle = 0;
      t.touch = () => { const [x, z] = where(); return V(t.at.x + clamp(x, -0.36, 0.36), TOP + 0.02 + (part >= 0 ? Math.sin(angle) * 0.1 : 0), t.at.z + clamp(z, -0.33, 0.33)); };
      t.hold = (dt, held) => {
        const [x, z] = where();
        if (part < 0 || held < 0.02) { part = t.item.part(x, z); if (part === 2 && !(t.item.turned[0] && t.item.turned[1])) { desk.note('Sleeves first, then the hem'); part = -1; } from = part === 2 ? z - FOLD.HALF : Math.abs(x) - FOLD.SIDE; if (part < 0) return; sound.burst(0.05, 0.1, 900, 400); }
        const now = part === 2 ? z - FOLD.HALF : part ? x - FOLD.SIDE : -x - FOLD.SIDE; angle = Math.acos(clamp(now / Math.max(0.04, from), -1, 1)); t.item.fold(part, angle);
      };
      t.let = () => { if (part < 0) return; const k = part, was = angle, to = angle > PI * 0.5 ? PI : 0; part = -1; b.tween(0.16, (u) => t.item.fold(k, was + (to - was) * u), () => { t.item.fold(k, to); if (to) sound.burst(0.07, 0.09, 700, 240); if (t.item.folded) { ready(t); t.tag.position.y = 0.032; desk.pop('Folded', t.at, '#6fe08a'); } }); };
    };

    b.next = () => {
      const o = S.order; if (!o || S.paying) return ['wait', '']; const shirts = [...b.things].filter((t) => t.shirt && !t.fresh);
      const open = shirts.find((t) => !t.item.folded); if (open) return ['fold', open.item.turned[0] && open.item.turned[1] ? 'Now drag the hem up to the collar' : 'Fold the shirt: drag each sleeve in to the middle', open];
      const tagged = shirts.find((t) => t.tagged); if (tagged) return ['tag', 'Put it on the tag remover by the till', tagged];
      const loose = shirts.find((t) => t.live && !S.inside.includes(t)); if (loose) return ['bag', 'Into the bag', loose];
      const want = o.find((w) => !S.inside.some((t) => t.colour === w.colour && t.size === w.size && !t.used)); if (want) return ['fetch', `Find the ${want.colour} one in ${want.size} on the shelf`, want];
      return till.asked ? ['wait', ''] : ['total', 'Press TOTAL on the screen'];
    };

    let line = null;
    const come = () => { const g = b.guest(null, [2.8 + Math.random(), -3.6]); g.go(1.5, -2.3, 0.2); g.clip = pick(['waiting', 'phone', 'look_around']); return g; };
    line = come();
    yield* b.shift(function* (round) {
      const guest = line; line = round + 1 < b.score.of ? come() : null; guest.clip = null;
      yield guest.go(0.12, -1.55, 0);
      S.inside = []; S.shut = false; S.paying = false; S.bag = b.put('paperbag', [BAG[0], TOP, BAG[2]], 0.08, { heavy: true, lift: 0.04 }); S.bag.live = false; till.start();
      const [c1] = pick(COLOURS), s1 = pick(SIZES), [c2] = pick(COLOURS.filter(([n]) => n !== c1)), s2 = pick(SIZES);
      const order = [{ colour: c1, size: s1, lay: true }]; if (round % 2 || Math.random() < 0.4) order.push({ colour: c2, size: s2, lay: false }); if (round === 0) order.push({ colour: c1, size: SIZES[(SIZES.indexOf(s1) + 1) % 3], lay: false });
      S.order = order; const asked = b.time, par = 40 + order.length * 22;
      // laid on the counter as it comes off the hanger
      const t = (S.lying = garment(new Shirt(COLOURS.find(([n]) => n === c1)[1], s1), c1, s1, [FLAT[0], TOP + 0.16, FLAT[2]])); spread(t); t.live = false; b.fly(t, [FLAT[0], TOP + 0.002, FLAT[2]], 0, 0.35, 0, 0, () => { t.live = true; sound.burst(0.09, 0.14, 700, 200); });
      guest.call(order.length > 1 ? `This one, and do you have it in ${order[1].colour === c1 ? `a ${order[1].size}` : `${order[1].colour}, ${order[1].size}`}?` : pick(['Just this one, please.', 'I’ll take this.']), 3.4); guest.clip = 'waiting';
      let beat = 0;
      const show = () => { if ((beat -= 1 / 60) > 0) return; beat = 0.3; desk.ticket('now', { title: 'Customer wants', lines: order.map((w) => [`${w.colour} tee, ${w.size}`, S.inside.some((q) => q.colour === w.colour && q.size === w.size)]), left: clamp(1 - (b.time - asked) / par, 0, 1) }); };
      yield () => { show(); desk.goal(round < 2 ? b.next()[1] : ''); return till.asked; };
      S.paying = true; desk.goal(''); guest.clip = null; guest.go(0.52, -1.5, 0); b.stand(0.5, 0, -0.1); b.look([0.42, 1.64, 0.02], [0.62, 1.02, -0.8], 62);
      let good = 1; const notes = [], left = [...S.inside]; for (const w of order) { const i = left.findIndex((q) => q.colour === w.colour && q.size === w.size); if (i < 0) { good -= 0.35; notes.push(`where’s the ${w.colour} one?`); } else left.splice(i, 1); }
      if (left.length) { good -= 0.2 * left.length; notes.push('I didn’t want that one'); }
      yield 0.4; guest.clip = 'idle'; good -= 1 - (yield* till.pay(guest, Math.random() < 0.4));
      desk.goal('Hand them the bag'); S.shut = true; const { bag } = S; let handed = false; bag.live = true; bag.take = true;
      bag.taken = () => { for (const q of S.inside) bag.obj.attach(q.obj); }; bag.drop = (zone, at) => { if (at.z > -0.72) return false; handed = true; b.rest(bag, at.clone().setZ(-0.9), TOP); return true; }; bag.tap = () => { handed = true; b.fly(bag, [0.4, TOP, -0.9], 0, 0.45, 0.12, 0); };
      yield () => handed; desk.goal(''); desk.ticket('now', null); bag.live = false; yield 0.3;
      const inside = S.inside, item = b.give(bag); for (const q of inside) b.things.delete(q); guest.onGone = () => { for (const q of inside) q.item.dispose(); };
      good = clamp(good - clamp((b.time - asked - par - 26) / par, 0, 0.6) * 0.35, 0, 1);
      guest.call(good > 0.85 ? pick(['Thank you so much!', 'Love it. Bye!', 'Great, thanks.']) : notes[0] ? `Um, ${notes[0]}` : 'Finally.'); desk.pop(good > 0.9 ? 'Perfect' : good > 0.7 ? 'Good' : 'Hmm', [0.4, 1.3, -0.95], good > 0.7 ? '#6fe08a' : '#ff8a7a');
      guest.do(function* (a) { yield a.take('R', item, { seconds: 0.5 }); yield a.carry('R', [0.26, 0.24, -0.62], 0.5); }); guest.go(-1.4, -3.4); guest.go(-1.8, -6);
      guest.do(function* () { b.tween(0.01, () => {}, () => guest.remove()); yield 0.1; }); b.stand(); b.lookBack(); S.order = null;
      return { good, tip: 0 };
    }, (i, n) => `Customer ${i + 1} of ${n}`);
    for (const d of dyes) d.dispose();
  },
};
