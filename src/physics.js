// Jolt, the physics engine the Godot game runs on, compiled for the web. Only
// loose things are simulated: fallen bodies, severed parts and wreckage. They
// meet the ground (kerbs included), building walls, cars and the player.
import initJolt from '/vendor/jolt/jolt-physics.wasm-compat.js';
import * as THREE from 'three';

const FIXED = 0, MOVING = 1;
const SAMPLES = 32, CELL = 0.25, TILE = (SAMPLES - 1) * CELL;
const at = new THREE.Vector3(), turn = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);

export let physics = null;

export class Physics {
  static async start(world) {
    const J = await initJolt();
    physics = new Physics(J, world);
    return physics;
  }

  constructor(J, world) {
    this.J = J;
    this.world = world;
    const pairs = new J.ObjectLayerPairFilterTable(2);
    pairs.EnableCollision(FIXED, MOVING);
    pairs.EnableCollision(MOVING, MOVING);
    const broad = new J.BroadPhaseLayerInterfaceTable(2, 2);
    broad.MapObjectToBroadPhaseLayer(FIXED, new J.BroadPhaseLayer(0));
    broad.MapObjectToBroadPhaseLayer(MOVING, new J.BroadPhaseLayer(1));
    const settings = new J.JoltSettings();
    settings.mObjectLayerPairFilter = pairs;
    settings.mBroadPhaseLayerInterface = broad;
    settings.mObjectVsBroadPhaseLayerFilter = new J.ObjectVsBroadPhaseLayerFilterTable(broad, 2, pairs, 2);
    this.jolt = new J.JoltInterface(settings);
    J.destroy(settings);
    this.system = this.jolt.GetPhysicsSystem();
    this.system.SetGravity(new J.Vec3(0, -9.8, 0));
    this.bodies = this.system.GetBodyInterface();

    this.v = new J.Vec3();
    this.w = new J.Vec3();
    this.r = new J.RVec3();
    this.q = new J.Quat(0, 0, 0, 1);
    // which parts of one body pass through each other
    this.filter = new J.GroupFilterTable(14);
    this.filter.AddRef();
    this.groups = 0;

    this.things = new Set();      // everything that can move by itself
    this.ragdolls = new Set();
    this.tiles = new Map();
    this.walls = new Map();
    this.cars = new Map();
    this.player = null;
    this.clock = 0;
  }

  #vec(v, into = this.v) { into.Set(v.x, v.y, v.z); return into; }
  #place(p) { this.r.Set(p.x, p.y, p.z); return this.r; }
  #quat(q) { this.q.Set(q.x, q.y, q.z, q.w); return this.q; }

  // ---- shapes ----

  capsule(length, radius) {
    return new this.J.CapsuleShape(Math.max(0.005, length / 2 - radius), radius);
  }

  // several shapes held together: [{ kind, at, turn, size }]
  compound(parts) {
    const J = this.J;
    const settings = new J.StaticCompoundShapeSettings();
    for (const part of parts) {
      let shape;
      if (part.kind === 'box') {
        const s = part.size;
        shape = new J.BoxShape(this.#vec({ x: s[0], y: s[1], z: s[2] }, this.w), Math.min(0.02, Math.min(...s) * 0.4));
      } else if (part.kind === 'wheel') shape = new J.CylinderShape(part.size[0], part.size[1], 0.02);
      else shape = this.capsule(part.size[0], part.size[1]);
      settings.AddShapeShape(this.#vec(part.at || { x: 0, y: 0, z: 0 }), this.#quat(part.turn || turn.identity()), shape, 0);
    }
    const shape = settings.Create().Get();
    J.destroy(settings);
    return shape;
  }

  // ---- bodies ----

  body(shape, position, quaternion, { mass = 1, friction = 0.75, bounce = 0, linear = 0.15, angular = 1.4, group = null, part = 0, fast = true } = {}) {
    const J = this.J;
    const s = new J.BodyCreationSettings(shape, this.#place(position), this.#quat(quaternion), J.EMotionType_Dynamic, MOVING);
    s.mFriction = friction;
    s.mRestitution = bounce;
    s.mLinearDamping = linear;
    s.mAngularDamping = angular;
    s.mOverrideMassProperties = J.EOverrideMassProperties_CalculateInertia;
    s.mMassPropertiesOverride.mMass = mass;
    if (fast) s.mMotionQuality = J.EMotionQuality_LinearCast;
    if (group != null) {
      s.mCollisionGroup.SetGroupFilter(this.filter);
      s.mCollisionGroup.SetGroupID(group);
      s.mCollisionGroup.SetSubGroupID(part);
    }
    this.#underfoot(position);
    const body = this.bodies.CreateBody(s);
    J.destroy(s);
    this.bodies.AddBody(body.GetID(), J.EActivation_Activate);
    const thing = { body, mass, at: position.clone() };
    this.things.add(thing);
    return thing;
  }

  remove(thing) {
    if (!this.things.delete(thing)) return;
    const id = thing.body.GetID();
    this.bodies.RemoveBody(id);
    this.bodies.DestroyBody(id);
  }

  read(thing, position, quaternion) {
    const p = thing.body.GetPosition();
    position.set(p.GetX(), p.GetY(), p.GetZ());
    if (!quaternion) return position;
    const q = thing.body.GetRotation();
    quaternion.set(q.GetX(), q.GetY(), q.GetZ(), q.GetW());
    return position;
  }

  velocity(thing, out) {
    const v = thing.body.GetLinearVelocity();
    return out.set(v.GetX(), v.GetY(), v.GetZ());
  }

  spin(thing, out) {
    const v = thing.body.GetAngularVelocity();
    return out.set(v.GetX(), v.GetY(), v.GetZ());
  }

  setVelocity(thing, v) { this.bodies.SetLinearVelocity(thing.body.GetID(), this.#vec(v)); }
  setSpin(thing, v) { this.bodies.SetAngularVelocity(thing.body.GetID(), this.#vec(v)); }
  setPosition(thing, p) { this.bodies.SetPosition(thing.body.GetID(), this.#place(p), this.J.EActivation_Activate); }
  setShape(thing, shape) { this.bodies.SetShape(thing.body.GetID(), shape, false, this.J.EActivation_Activate); }
  awake(thing) { return thing.body.IsActive(); }
  wake(thing) { this.bodies.ActivateBody(thing.body.GetID()); }
  sleep(thing) { this.bodies.DeactivateBody(thing.body.GetID()); }

  // ---- joints ----

  // these two parts of a body do not collide with each other
  apart(a, b) { this.filter.DisableCollision(a, b); }

  #join(settings, a, b) {
    const joint = settings.Create(a.body, b.body);
    this.system.AddConstraint(joint);
    this.J.destroy(settings);
    return joint;
  }

  // a knee or elbow: turns about one axis, from `n1` in the parent to `n2` in
  // the child, between `min` and `max` radians
  hinge(parent, child, anchor, axis, n1, n2, min, max) {
    const J = this.J;
    const s = new J.HingeConstraintSettings();
    s.mPoint1 = s.mPoint2 = this.#place(anchor);
    s.mHingeAxis1 = s.mHingeAxis2 = this.#vec(axis);
    s.mNormalAxis1 = this.#vec(n1, this.w);
    s.mNormalAxis2 = this.#vec(n2, this.w);
    s.mLimitsMin = min;
    s.mLimitsMax = max;
    return this.#join(s, parent, child);
  }

  // hip, shoulder, spine, neck: a cone of swing and some twist
  cone(parent, child, anchor, twist1, plane1, twist2, plane2, swing, twist) {
    const J = this.J;
    const s = new J.SwingTwistConstraintSettings();
    s.mPosition1 = s.mPosition2 = this.#place(anchor);
    s.mTwistAxis1 = this.#vec(twist1);
    s.mPlaneAxis1 = this.#vec(plane1, this.w);
    s.mTwistAxis2 = this.#vec(twist2);
    s.mPlaneAxis2 = this.#vec(plane2, this.w);
    s.mNormalHalfConeAngle = s.mPlaneHalfConeAngle = Math.min(Math.PI * 0.95, swing);
    s.mTwistMinAngle = -twist;
    s.mTwistMaxAngle = twist;
    return this.#join(s, parent, child);
  }

  unjoin(joint) { this.system.RemoveConstraint(joint); }

  // ---- the standing world, built only where something is loose ----

  #fixed(shape, position, quaternion) {
    const J = this.J;
    const s = new J.BodyCreationSettings(shape, this.#place(position), this.#quat(quaternion), J.EMotionType_Static, FIXED);
    s.mFriction = 0.8;
    const body = this.bodies.CreateBody(s);
    J.destroy(s);
    this.bodies.AddBody(body.GetID(), J.EActivation_DontActivate);
    return body;
  }

  #drop(body) {
    const id = body.GetID();
    this.bodies.RemoveBody(id);
    this.bodies.DestroyBody(id);
  }

  #ground(i, j) {
    const J = this.J;
    const s = new J.HeightFieldShapeSettings();
    s.mOffset.Set(i * TILE, 0, j * TILE);
    s.mScale.Set(CELL, 1, CELL);
    s.mSampleCount = SAMPLES;
    s.mHeightSamples.resize(SAMPLES * SAMPLES);
    const heights = new Float32Array(J.HEAPF32.buffer, J.getPointer(s.mHeightSamples.data()), SAMPLES * SAMPLES);
    for (let z = 0; z < SAMPLES; z++) {
      for (let x = 0; x < SAMPLES; x++) heights[z * SAMPLES + x] = this.world.floorAt(i * TILE + x * CELL, j * TILE + z * CELL);
    }
    const shape = s.Create().Get();
    J.destroy(s);
    return this.#fixed(shape, at.set(0, 0, 0), turn.identity());
  }

  #wall(seg) {
    const J = this.J;
    const dx = seg.bx - seg.ax, dz = seg.bz - seg.az, long = Math.hypot(dx, dz);
    if (long < 0.05 || seg.base != null) return null;      // rails high over the street are only for those up there
    const floor = this.world.floorAt(seg.ax, seg.az);
    const high = Math.max(0.3, Math.min(seg.top, floor + 9) - floor + 1);
    const shape = new J.BoxShape(this.#vec({ x: long / 2, y: high / 2, z: 0.06 }, this.w), 0.02);
    at.set((seg.ax + seg.bx) / 2, floor - 1 + high / 2, (seg.az + seg.bz) / 2);
    return this.#fixed(shape, at, turn.setFromAxisAngle(UP, Math.atan2(-dz, dx)));
  }

  // make sure there is ground and wall round a point, and note that it is wanted
  #underfoot(p) {
    for (let i = Math.floor((p.x - 1.5) / TILE); i <= Math.floor((p.x + 1.5) / TILE); i++) {
      for (let j = Math.floor((p.z - 1.5) / TILE); j <= Math.floor((p.z + 1.5) / TILE); j++) {
        const key = `${i},${j}`;
        let tile = this.tiles.get(key);
        if (!tile) {
          tile = { body: this.#ground(i, j), walls: [...this.world.near((i + 0.5) * TILE, (j + 0.5) * TILE, TILE * 0.7)], used: 0 };
          this.tiles.set(key, tile);
        }
        tile.used = this.clock;
        for (const seg of tile.walls) {
          let wall = this.walls.get(seg.id);
          if (!wall) {
            wall = { body: this.#wall(seg), used: 0 };
            this.walls.set(seg.id, wall);
          }
          wall.used = this.clock;
        }
      }
    }
  }

  // ---- cars and the player push things about ----

  #kinematic(shape, position, quaternion) {
    const J = this.J;
    const s = new J.BodyCreationSettings(shape, this.#place(position), this.#quat(quaternion), J.EMotionType_Kinematic, MOVING);
    const body = this.bodies.CreateBody(s);
    J.destroy(s);
    this.bodies.AddBody(body.GetID(), J.EActivation_Activate);
    return body;
  }

  #carry(body, position, quaternion, dt) {
    const was = body.GetPosition();
    const jumped = Math.hypot(was.GetX() - position.x, was.GetZ() - position.z) > 3;
    if (jumped) this.bodies.SetPositionAndRotation(body.GetID(), this.#place(position), this.#quat(quaternion), this.J.EActivation_Activate);
    else this.bodies.MoveKinematic(body.GetID(), this.#place(position), this.#quat(quaternion), dt);
  }

  #near(p, reach) {
    for (const thing of this.things) {
      if (Math.abs(thing.at.x - p.x) < reach && Math.abs(thing.at.z - p.z) < reach) return true;
    }
    return false;
  }

  #movers(dt, game) {
    for (const car of game.fleet.cars) {
      let held = this.cars.get(car);
      // a body flung out of a car starts inside it: let it get clear first
      const ghost = car.ghost > this.clock;
      if (ghost || !this.#near(car.pos, 6)) {
        if (held) { this.#drop(held.body); this.cars.delete(car); }
        continue;
      }
      if (!held) {
        const w = car.halfW, l = car.halfL, h = car.height;
        const shape = this.compound([
          { kind: 'box', size: [w * 0.95, h * 0.21, l * 0.96], at: { x: 0, y: h * 0.37, z: 0 } },
          { kind: 'box', size: [w * 0.76, h * 0.19, l * 0.42], at: { x: 0, y: h * 0.77, z: -l * 0.08 } },
        ]);
        held = { body: this.#kinematic(shape, car.mesh.position, car.mesh.quaternion) };
        this.cars.set(car, held);
      }
      held.seen = this.clock;
      this.#carry(held.body, car.mesh.position, car.mesh.quaternion, dt);
    }
    for (const [car, held] of this.cars) if (held.seen !== this.clock) { this.#drop(held.body); this.cars.delete(car); }

    const p = game.player;
    const walking = !p.car && !p.dead && !p.doll && !game.boarding.busy;
    if (walking && this.#near(p.pos, 4)) {
      at.copy(p.pos).y += 0.9;
      if (!this.player) this.player = this.#kinematic(this.capsule(1.7, 0.27), at, turn.identity());
      this.#carry(this.player, at, turn.identity(), dt);
    } else if (this.player) { this.#drop(this.player); this.player = null; }
  }

  // ---- the step ----

  step(dt, game) {
    this.clock += dt;
    dt = Math.min(dt, 1 / 20);
    for (const doll of this.ragdolls) if (!doll.person.root.parent) doll.dispose();
    if (dt <= 0) return;
    for (const thing of this.things) {
      if (!thing.body.IsActive()) continue;
      this.read(thing, thing.at);
      this.#underfoot(thing.at);
    }
    this.#movers(dt, game);
    for (const [key, tile] of this.tiles) if (this.clock - tile.used > 12) { this.#drop(tile.body); this.tiles.delete(key); }
    for (const [key, wall] of this.walls) if (this.clock - wall.used > 14) { if (wall.body) this.#drop(wall.body); this.walls.delete(key); }
    if (this.things.size) this.jolt.Step(dt, Math.max(1, Math.round(dt * 60)));
  }
}
