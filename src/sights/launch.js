// The rocket at the space centre leaves twice a day. While it goes: the seconds since
// its fire was lit (index.js keeps them as `moves.launch`, below nought when it stands
// ready), smoke that rolls out from the pad, a trail up the sky, light and a roar.
import { PAD } from './spaceport.js';

const TIMES = [11, 21], r = () => Math.random() - 0.5;
export class Launch {
  constructor(game, moves) { this.game = game; this.moves = moves; moves.launch = -1; this.hour = null; this.told = null; this.puff = this.jet = 0; }
  go() { if (this.moves.launch < 0) { this.moves.launch = 0; this.game.audio?.burst?.(0.9, 26, 150, 46); this.game.audio?.burst?.(0.5, 14, 900, 200, 'bandpass', 1.5); } }
  // `e`: the place, as index.js holds it, or nothing when he is nowhere near
  update(dt, e) {
    const { clock, fx, state, hud, weather } = this.game, now = clock.hour, was = this.hour; this.hour = now;
    if (this.moves.launch < 0) {
      if (!e || was === null) return; if (now < was || now - was > 1) return;       // midnight, or he slept
      for (const t of TIMES) { if (e.d < 3000 && was < t - 1 / 6 && now >= t - 1 / 6) hud?.toast('ROCKET LAUNCH IN TEN MINUTES'); if (was < t && now >= t) { if ((weather?.wet ?? 0) > 0.05) { if (e.d < 3000) hud?.toast('LAUNCH CALLED OFF: WEATHER'); } else this.go(); } }
      return;
    }
    const t = this.moves.launch += dt; if (t > 260) { this.moves.launch = -1; return; } if (!e || t > 75) return;
    const { site } = e, c = Math.cos(site.turn), s = Math.sin(site.turn), up = 1.9 * t * t, u = PAD.u + Math.max(0, t - 14) ** 2 * 0.9, x = site.x + u * c - PAD.v * s - state.fx, z = site.z + u * s + PAD.v * c - state.fz, base = site.y + PAD.y, y = base + 9 + up;
    const day = Math.max(0.12, Math.min(1, (now - 5.6) / 1.6, (20 - now) / 1.4)), tone = (v, warm) => (Math.round(255 * Math.min(1, v * day + warm)) << 16) | (Math.round(255 * Math.min(1, v * day * 0.98 + warm * 0.7)) << 8) | Math.round(255 * Math.min(1, v * day * 0.95 + warm * 0.4)), near = Math.max(0, 1 - up / 260);
    // smoke across the ground while it is low, then one long pillar behind it
    this.puff += dt * (near > 0 ? 16 : 7); while (this.puff > 1) { this.puff--; if (near > 0) { const a = Math.random() * 6.283, v = 16 + Math.random() * 30; fx.smoke.emit(x + Math.cos(a) * 8, base + 3 + Math.random() * 6, z + Math.sin(a) * 8, { vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: 2 + Math.random() * 4, life: 16 + Math.random() * 8, size: 16, grow: 5, color: tone(0.86 - Math.random() * 0.16, 0.3 * near * (1 - day)), alpha: 0.5, drag: 0.35 }); } if (t > 1.5) fx.smoke.emit(x + r() * 4, y - 40 - Math.random() * 3.8 * t * 0.15, z + r() * 4, { vx: r() * 2 + 1, vz: r() * 2, vy: -4, life: 30, size: 12 + t * 0.4, grow: 1.6, color: tone(0.93, 0.12 * (1 - day)), alpha: 0.6, drag: 0.4 }); }
    this.jet += dt * 34; while (this.jet > 1) { this.jet--; fx.fire.emit(x + r() * 5, y - 6 - Math.random() * 30, z + r() * 5, { vy: -70, vx: r() * 8, vz: r() * 8, life: 0.45, size: 11 + Math.random() * 7, grow: 8, color: Math.random() < 0.5 ? 0xffa04a : 0xff7a2a, alpha: 0.5 }); }
    if (near > 0 && e.d < 1200 && Math.random() < dt * 6) fx.flash({ x, y: base + 12, z }, 90, 0xffa860);
    // the ground shakes for whoever stands near
    if (e.d < 900 && this.game.player) this.game.player.shake = Math.max(this.game.player.shake, 0.3 * near * (1 - Math.max(0, e.d) / 900));
  }
}
