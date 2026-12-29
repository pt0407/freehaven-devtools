// The clothes shop: its counter, the shelf of folded shirts, the security tags.
import * as THREE from 'three';
import { addKinds, look, DARK, CHROME, WHITE, WOOD, BRUSHED } from './kit.js';

const PI = Math.PI, mixed = (a, b, k) => new THREE.Color(a).lerp(new THREE.Color(b), Math.min(1, Math.max(0, k)));
const oak = look((p) => mixed(0xc9a273, 0xa87e4e, 0.5 + 0.5 * Math.sin(p.x * 46 + Math.sin(p.z * 7 + p.y * 9) * 2)), 0.45, 0, 0.2);
addKinds({
  shopcounter: { name: 'Counter', make(c) { c.box(2.72, 0.04, 0.78, oak, [0, 0.9, -0.63], null, 0.2); c.box(2.66, 0.86, 0.68, look(0x26282b, 0.6), [0, 0.44, -0.62], null, 0.02); for (let i = 0; i < 34; i++) c.box(0.05, 0.84, 0.024, look(0x33363a, 0.5), [-1.3 + i * 0.0788, 0.45, -0.975], null, 0.3); for (let i = 0; i < 5; i++) { c.box(0.5, 0.66, 0.018, look(0x34373b, 0.5), [-1.06 + i * 0.53, 0.47, -0.272], null, 0.3); c.rod(0.006, 0.006, 0.26, CHROME, [-1.06 + i * 0.53, 0.74, -0.25], [0, 0, PI / 2]); } c.box(0.62, 0.003, 0.72, look(0x3b3f45, 0.95, 0, 0.3), [0, 0.9215, -0.62], null, 0.2); }, shape: [], grips: {} },
  cubby: { name: 'Shelf', make(c) { const W = 0.8, D = 0.3; for (let i = 0; i < 5; i++) c.box(W, 0.012, D, oak, [0, 0.006 + i * 0.118, 0], null, 0.2); for (const x of [-0.394, -0.133, 0.133, 0.394]) c.box(0.012, 0.484, D, oak, [x, 0.242, 0], null, 0.2); c.box(W, 0.484, 0.008, look(0x9a7348, 0.7), [0, 0.242, -D / 2 + 0.004], null, 0.1); }, shape: [], grips: {} },
  // a folded shirt as it lies on the shelf; its colour is given to it there
  foldedpile: { name: 'Shirts', make(c) { for (let k = 0; k < 3; k++) c.skin(20, 46, (u, v) => { const a = v * PI * 2, sq = (q) => Math.sign(q) * Math.pow(Math.abs(q), 0.32), s = Math.pow(Math.sin(Math.min(1, Math.max(0, u)) * PI), 0.22), y = k * 0.027 + (0.5 - 0.5 * Math.cos(u * PI)) * 0.0255 + 0.0012 * Math.sin(a * 5 + k * 3); return [sq(Math.cos(a)) * 0.116 * s + Math.sin(k * 5) * 0.002, y, sq(Math.sin(a)) * 0.13 * s]; }, look(0xffffff, 0.92, 0, 0.35)); }, shape: [], grips: {} },
  detacher: { name: 'Tag remover', make(c) { c.box(0.24, 0.022, 0.2, DARK, [0, 0.011, 0], null, 0.3); c.rod(0.036, 0.042, 0.022, BRUSHED, [0, 0.03, 0], null, null, 36); c.rod(0.014, 0.014, 0.012, look(0x0c0c0d, 0.6), [0, 0.0365, 0]); c.box(0.03, 0.006, 0.014, look(0x37c268, 0.3), [0.085, 0.0235, 0.075], null, 0.3); }, shape: [], grips: {} },
  hardtag: { name: 'Tag', make(c) { c.spin([[0, 0], [0.018, 0], [0.024, 0.004], [0.024, 0.008], [0.016, 0.014], [0.006, 0.017], [0, 0.0172]], look(0xd9dadb, 0.4), null, null, null, 32); c.box(0.02, 0.009, 0.036, look(0xd9dadb, 0.4), [0, 0.0055, 0.026], null, 0.4); }, shape: [], grips: {} },
});
void WHITE; void WOOD;
