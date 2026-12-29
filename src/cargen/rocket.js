// What a car with thrusters carries besides a car: ten nozzles for cold
// compressed air, the two bottles that feed them, fans that suck it on to the
// road with skirts to keep the air out, and a flap in the tail.
//
// The nozzles come in three sets: `back` pushes it on, `down` lifts and rolls
// it, `front` stops it. Where each one ended up is kept in the template as
// `jets`, for the plumes: see thrusters.js.
import * as THREE from 'three';
import { LOOK, Soup } from './shape.js';

const UP = new THREE.Vector3(0, 1, 0);
const spin = (d) => { const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, new THREE.Vector3(...d).normalize())); return [e.x, e.y, e.z]; };
const lathe = (points, n) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), n);

// a bell with its mouth at `p`, blowing along `d`
function nozzle(soup, { p, d, r }, far, lite) {
  const n = far ? 8 : lite ? 12 : 24, turn = spin(d);
  if (far) { soup.add(new THREE.CylinderGeometry(r, r * 0.6, r * 2, n), LOOK.burnt, p, turn); return; }
  soup.add(lathe([[r * 0.5, -r * 2.6], [r * 0.58, -r * 2.2], [r * 0.58, -r * 1.9], [r * 0.5, -r * 1.85], [r * 0.56, -r * 1.5], [r * 0.82, -r * 0.7], [r, 0], [r * 0.93, r * 0.03]], n), LOOK.burnt, p, turn);
  // looking in: walls that face the middle, down to a black throat
  soup.add(lathe([[r * 0.93, r * 0.03], [r * 0.74, -r * 0.7], [r * 0.4, -r * 1.5]].reverse(), n).scale(1, 1, 1), LOOK.steel, p, turn);
  soup.add(new THREE.CircleGeometry(r * 0.42, n).rotateX(-Math.PI / 2).translate(0, -r * 1.45, 0), LOOK.well, p, turn);
}

export function rocketGear({ m, shape, helm, soup, out, extras, extra, box, both, patch, far, lite, front, back, seat, cabin }) {
  const { W, z, zF, zR, Ra, lower, upper } = shape;
  const jets = [];
  both((s) => {
    for (const x of [0.2, 0.52]) jets.push({ set: 'back', p: [s * x, back.Y(x > 0.4 ? 0.35 : 0.31), back.z + 0.045], d: [0, -0.04, -1], r: x > 0.4 ? 0.078 : 0.094 });
    jets.push({ set: 'front', side: s, p: [s * front.hw * 0.57, front.Y(0.42), front.z - 0.05], d: [s * 0.12, -0.2, 1], r: 0.05 });
    jets.push({ set: 'down', side: s, end: 1, p: [s * (W / 2 - 0.055), 0.062, zF - Ra - 0.035], d: [s * 0.16, -1, 0], r: 0.047 });
    jets.push({ set: 'down', side: s, end: -1, p: [s * (W / 2 - 0.075), 0.092, zR - Ra - 0.05], d: [s * 0.16, -1, 0], r: 0.052 });
  });

  // the flap that is its wing, let in flush with the tail
  const flap = extra(), fz = z(0.972), fy = lower(fz)[11][1], fw = lower(fz)[9][0] * 2;
  box(flap.blade, fw * 0.98, 0.016, 0.2, LOOK.gloss, 0, fy + 0.004, fz, 0.006, [0.05, 0, 0]);
  for (const x of [-0.42, 0.42]) box(flap.detail, 0.03, 0.12, 0.07, LOOK.steel, x, fy - 0.062, fz, 0.008);
  extras.flap = flap;

  // the light at the back runs on round the corner, along the top of the dark part
  both((s) => patch(soup, z(0.996), z(0.925), () => 5.05, (f) => 5.4 - 0.22 * f, s, LOOK.tail, { lift: far ? 0.012 : 0.009, nz: far ? 2 : 16, nt: 2 }));

  if (!far) {
    // skirts: a tray along each side that rides just off the road
    const a = zF - Ra - 0.14, b = zR + Ra + 0.05, long = a - b, mid = (a + b) / 2;
    both((s) => {
      const x = s * (W / 2 - 0.085);
      box(soup, 0.13, 0.026, long, LOOK.carbon, x, 0.082, mid, 0.008);
      box(soup, 0.012, 0.045, long * 0.985, LOOK.rubber, x + s * 0.058, 0.052, mid, 0.003);
      for (let i = 0; i < 4; i++) box(soup, 0.05, 0.018, long / 4 - 0.05, LOOK.steel, x + s * 0.022, 0.102, a - long * (i + 0.5) / 4, 0.004);
      // what it sees with instead of mirrors
      patch(soup, zF - Ra - 0.015, zF - Ra - 0.25, (f) => 6.7 + 0.2 * f, () => 6.985, s, LOOK.gloss, { lift: 0.006, nz: 3, nt: 1 });
      patch(soup, zF - Ra - 0.17, zF - Ra - 0.225, () => 6.89, () => 6.965, s, LOOK.reflector, { lift: 0.009, nz: 1, nt: 1 });
    });
    // two fans under the floor
    const n = lite ? 14 : 26;
    for (const zz of [mid + 0.46, mid - 0.46]) {
      const y = lower(zz)[0][1] - 0.066;
      soup.add(new THREE.TorusGeometry(0.31, 0.022, lite ? 4 : 8, n), LOOK.carbon, [0, y, zz], [Math.PI / 2, 0, 0]);
      soup.add(new THREE.CircleGeometry(0.3, n), LOOK.well, [0, y + 0.012, zz], [Math.PI / 2, 0, 0]);
      soup.add(new THREE.CylinderGeometry(0.07, 0.05, 0.04, n), LOOK.steel, [0, y - 0.002, zz]);
      for (let k = 0; k < 9; k++) { const t = k / 9 * Math.PI * 2; soup.add(new THREE.BoxGeometry(0.23, 0.004, 0.075), LOOK.darkAlloy, [Math.cos(t) * 0.18, y - 0.004, zz - Math.sin(t) * 0.18], [0.5, t, 0]); }
    }

    // the big bottle, strapped in where the passenger would be
    const bottle = (r, l, at, rot, straps) => {
      const g = new THREE.CapsuleGeometry(r, l, lite ? 4 : 8, lite ? 14 : 26);
      soup.add(g, LOOK.carbon, at, rot);
      const along = new THREE.Vector3(0, 1, 0).applyEuler(new THREE.Euler(...rot));
      for (const k of straps) soup.add(new THREE.CylinderGeometry(r + 0.005, r + 0.005, 0.045, lite ? 14 : 26, 1, true), LOOK.steel, along.clone().multiplyScalar(k * l).add(new THREE.Vector3(...at)).toArray(), rot);
      const tip = (k) => along.clone().multiplyScalar(k).add(new THREE.Vector3(...at)).toArray();
      soup.add(new THREE.CylinderGeometry(0.032, 0.045, 0.07, 10), LOOK.brass, tip(l / 2 + r + 0.02), rot);
      return tip;
    };
    const x = seat.x, y = seat.floor + 0.27, zz = seat.z + 0.02;
    const tip = bottle(0.2, 0.62, [x, y, zz], [Math.PI / 2, 0, 0], [-0.38, 0.38]);
    box(soup, 0.42, 0.09, 0.8, LOOK.cabin, x, seat.floor + 0.05, zz, 0.02);
    const neck = tip(0.31 + 0.2 + 0.06);
    box(soup, 0.07, 0.07, 0.05, LOOK.steel, ...neck, 0.01);
    soup.add(new THREE.CylinderGeometry(0.036, 0.036, 0.022, lite ? 10 : 20), LOOK.chrome, [neck[0], neck[1] + 0.055, neck[2] - 0.03], [Math.PI / 2 - 0.5, 0, 0]);
    soup.add(new THREE.CircleGeometry(0.031, lite ? 10 : 20), LOOK.white, [neck[0], neck[1] + 0.061, neck[2] - 0.043], [0.5, Math.PI, 0]);
    // the second one across the back, under the glass
    const bz = z(0.725), by = upper(bz)[5][1] - 0.165;
    bottle(0.115, 0.7, [0, by, bz], [0, 0, Math.PI / 2], [-0.36, 0.36]);
    for (const s of [-1, 1]) box(soup, 0.05, 0.12, 0.2, LOOK.steel, s * 0.25, by - 0.1, bz, 0.01);
    // a braided line from one to the other, behind the seats
    const line = new THREE.CatmullRomCurve3([[neck[0], neck[1] - 0.03, neck[2]], [neck[0] - 0.22 * Math.sign(-x), y - 0.12, zz + 0.2], [neck[0] - 0.22 * Math.sign(-x), y - 0.1, zz - 0.35], [-0.42, by - 0.02, Math.max(cabin[0] + 0.1, bz + 0.25)], [-0.44, by, bz + 0.02]].map((p) => new THREE.Vector3(...p)));
    soup.add(new THREE.TubeGeometry(line, lite ? 12 : 26, 0.013, 5), LOOK.steel);
    if (m.yoke) {
      const [wx, wy, wz] = seat.wheel;
      for (const s of [-1, 1]) {
        box(helm, 0.034, 0.13, 0.036, LOOK.leather, wx + s * 0.165, wy + 0.012, wz, 0.014, [-0.35, 0, -s * 0.12]);
        box(helm, 0.13, 0.036, 0.03, LOOK.leather, wx + s * 0.1, wy - 0.055, wz + 0.02, 0.012, [-0.35, 0, s * 0.2]);
      }
      box(helm, 0.12, 0.075, 0.032, LOOK.gloss, wx, wy - 0.028, wz + 0.01, 0.012, [-0.35, 0, 0]);
    }
  }

  // The nose and tail are pulled into shape after everything is made. The bells
  // must stay round, so each is moved as one piece to where its mouth went.
  return {
    fit(bend) {
      const fitted = { back: [], down: [], front: [] };
      for (const j of jets) {
        const probe = new Soup();
        probe.p.push(...j.p); probe.n.push(0, 0, j.set === 'front' ? 1 : -1);
        bend(probe);
        const at = { ...j, p: probe.p.slice(0, 3) };
        nozzle(out.body.detail, at, far, lite);
        fitted[j.set].push({ p: at.p, d: j.d, r: j.r, side: j.side || 0, end: j.end || 0 });
      }
      return fitted;
    },
  };
}
