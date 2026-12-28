// How hurt someone is, as in the Godot game. Where a blow lands decides what it
// does: a bullet to the head kills, to the trunk it bleeds them, to a leg it
// leaves them limping, to an arm it spoils their aim. Small wounds clot.

const PART = { head: 4, chest: 1.3, belly: 1, arm_l: 0.5, arm_r: 0.5, leg_l: 0.65, leg_r: 0.65 };
// a fist or a bumper is not a bullet: where it lands matters far less
const BLUNT = { head: 1.5, arm_l: 0.4, arm_r: 0.4, leg_l: 0.6, leg_r: 0.6 };
const DOWN_AT = 26;          // shot in the trunk and this low: cannot stand
const KNOCK_OUT = 55;        // blows adding to this put someone out cold

export class Injuries {
  constructor() {
    this.hp = 100;
    this.bleeding = 0;       // health lost a second
    this.limp = [0, 0];      // left, right leg: 0 sound .. 1 useless
    this.arm = 0;
    this.daze = 0;
    this.dead = false;
    this.down = false;       // alive, on the ground, not getting up
    this.outCold = 0;
    this.wounds = 0;
  }

  // kind: bullet, blade, melee, fist or blunt force. returns '', 'killed', 'downed' or 'knocked_out'
  take({ part = 'belly', damage, kind = 'force' }) {
    if (this.dead) return '';
    const cuts = kind === 'bullet' || kind === 'blade';
    const hurt = damage * ((cuts ? PART : BLUNT)[part] ?? 1);
    if (kind === 'fist') {
      // fists bruise and daze; they do not kill, and it takes a few clean ones to put a grown adult out
      this.hp = Math.max(Math.min(this.hp, 30), this.hp - hurt * 0.2);
      this.daze += part === 'head' ? 17 : part === 'chest' || part === 'belly' ? 7 : 3;
    } else this.hp -= hurt;
    const leg = part === 'leg_r' ? 1 : part === 'leg_l' ? 0 : -1;
    if (cuts) {
      this.wounds++;
      const trunk = part === 'head' || part === 'chest' || part === 'belly';
      this.bleeding = Math.min(9, this.bleeding + hurt * (trunk ? 0.045 : 0.022));
      if (leg >= 0) this.limp[leg] = Math.min(1, this.limp[leg] + 0.7);
      if (part.startsWith('arm')) this.arm = Math.min(1, this.arm + 0.6);
    } else if (kind === 'melee') {
      this.daze += hurt * (part === 'head' ? 1.4 : 0.7);
      if (leg >= 0) this.limp[leg] = Math.min(1, this.limp[leg] + 0.12);
    }
    // a bullet with its weight still behind it, not a spent pellet
    if (this.hp <= 0 || (kind === 'bullet' && part === 'head' && damage >= 8)) return this.#die();
    if (cuts && this.hp < DOWN_AT && (part === 'chest' || part === 'belly') && !this.down) { this.down = true; return 'downed'; }
    if ((kind === 'melee' || kind === 'fist') && this.daze >= KNOCK_OUT && this.outCold <= 0) { this.daze = 0; this.outCold = 12; return 'knocked_out'; }
    return '';
  }

  // struck by a car: badly enough and something is broken
  crash(speed) {
    // no two go the same way: how they land matters as much as the speed
    const force = Math.max(0, speed - 3) ** 2 * (0.4 + Math.random() * 0.35);
    if (force <= 0 || this.dead) return '';
    const result = this.take({ part: 'belly', damage: force, kind: 'force' });
    if (result) return result;
    if (force > 12) this.limp[Math.random() < 0.5 ? 0 : 1] = Math.min(1, force / 60);
    if (force > 48 && !this.down) { this.down = true; return 'downed'; }
    return '';
  }

  // a limb or the head taken off
  lose(cut) {
    this.wounds++;
    if (cut === 'head' || cut === 'torso') return this.#die();
    this.hp = Math.min(this.hp, 55);
    this.bleeding = /^(hand|foot)/.test(cut) ? 5 : 9;
    this.down = true;
    if (/^(thigh|shin|foot)/.test(cut)) this.limp[cut.endsWith('_r') ? 1 : 0] = 1;
    else this.arm = 1;
    return 'downed';
  }

  #die() {
    this.hp = 0;
    this.dead = true;
    this.down = false;
    return 'killed';
  }

  // call each frame; returns 'killed' if the bleeding finishes them
  step(dt) {
    this.daze = Math.max(0, this.daze - dt * 5);
    this.outCold = Math.max(0, this.outCold - dt);
    if (this.dead || this.bleeding <= 0) return '';
    this.hp -= this.bleeding * dt;
    this.bleeding = Math.max(0, this.bleeding - dt * (this.bleeding < 1.2 ? 0.09 : 0.025));
    return this.hp <= 0 ? this.#die() : '';
  }

  // how much of their walking pace is left
  pace() {
    const [a, b] = this.limp;
    return Math.max(0.25, Math.min(1, 1 - 0.55 * Math.max(a, b) - 0.25 * Math.min(a, b) - (this.hp < 45 ? 0.2 : 0)));
  }
}
