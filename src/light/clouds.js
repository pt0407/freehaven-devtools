// From open-city-streets (github.com/rami-maalouf/open-city-streets), Copyright (c) 2026
// Rami Maalouf, MIT licence: see LICENSE.txt in this folder. Changed for this game.
// fair weather clouds: one layer that drifts with the wind, takes the light of the hour and
// throws its shade on the land. They are painted a piece at a time onto a round map of the
// sky, sharp towards the skyline, and the dome reads it there: a pixel of sky costs one look.
import * as T from 'three';

// how high a tall cloud grows above its flat base.
export const cloudDepth = 850;

// the shape comes from noise that repeats without a seam: large bodies in red, their bumps
// in green, the same bumps one slice higher in blue and long high streaks in alpha.
const slice = "vec2(.37, .17)";
const pattern = `
  varying vec2 at;
  vec2 spot(vec2 p, vec2 n) {
    p = mod(p, n);
    vec3 v = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973));
    v += dot(v, v.yzx + 33.33);
    return fract((v.xx + v.yz) * v.zy);
  }
  float cells(vec2 p, float n) {
    p *= n;
    vec2 i = floor(p), f = p - i;
    float near = 1.;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(x, y), d = g + spot(i + g, vec2(n)) - f;
      near = min(near, dot(d, d));
    }
    return 1. - sqrt(near);
  }
  float waves(vec2 p, vec2 n) {
    p *= n;
    vec2 i = floor(p), f = p - i, u = f * f * f * (f * (f * 6. - 15.) + 10.);
    float c[4];
    for (int k = 0; k < 4; k++) {
      vec2 g = vec2(k & 1, k >> 1);
      float a = 6.2831853 * spot(i + g, n).x;
      c[k] = dot(vec2(cos(a), sin(a)), f - g);
    }
    return mix(mix(c[0], c[1], u.x), mix(c[2], c[3], u.x), u.y);
  }
  float cellSum(vec2 p, float n) { return .62 * cells(p, n) + .26 * cells(p, n * 2.) + .12 * cells(p, n * 4.); }
  void main() {
    float body = 0., size = .5, streaks = 0.;
    for (int i = 0; i < 5; i++) { body += size * waves(at, vec2(5. * exp2(float(i)))); size *= .55; }
    for (int i = 0; i < 5; i++) streaks += exp2(-.8 * float(i) - 1.) * waves(at + .013 * float(i), vec2(3., 17.) * exp2(float(i)));
    body = clamp(.5 + .95 * body, 0., 1.);
    float bumps = cellSum(at, 8.);
    // round bodies that swell out of the soft field.
    body = clamp((body - (1. - bumps) * .42) / (1. - (1. - bumps) * .42), 0., 1.);
    gl_FragColor = vec4(body, cellSum(at, 22.), cellSum(at + ${slice}, 22.), clamp(.5 + 1.1 * streaks, 0., 1.));
  }`;

const everywhere = 'varying vec2 at;\nvoid main() { at = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }';
const flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
function sheet(fragmentShader, uniforms = {}, vertexShader = everywhere) {
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const mesh = new T.Mesh(geometry, new T.ShaderMaterial({ uniforms, vertexShader, fragmentShader, depthTest: false, depthWrite: false }));
  mesh.frustumCulled = false;
  return mesh;
}

// the pattern of the clouds, painted once. `small` gets its bodies, a byte for each of 256 by
// 256 places: the ground reads its shade from there, beside the noise it reads anyway.
export function cloudPattern(renderer, small) {
  const shape = new T.WebGLRenderTarget(512, 512, {
    depthBuffer: false, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter,
    wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping,
  });
  const mesh = sheet(pattern), few = new T.WebGLRenderTarget(256, 256, { depthBuffer: false }), was = renderer.getRenderTarget(), got = new Uint8Array(256 * 256 * 4);
  for (const target of [shape, few]) { renderer.setRenderTarget(target); renderer.render(mesh, flat); }
  renderer.readRenderTargetPixels(few, 0, 0, 256, 256, got);
  renderer.setRenderTarget(was);
  for (let i = 0; i < small.length; i++) small[i] = got[i * 4];
  few.dispose();
  mesh.geometry.dispose();
  mesh.material.dispose();
  return shape.texture;
}

// the form and the light of a cloud at one place of the layer. h is the height in it from
// nought to one, and level the one of the pattern.
export const cloudForm = `
  // bumps are volumes: a place lies between two slices of the pattern. level slices would hang
  // down from the edge of a cloud like a curtain, so these lean, each size in its own way.
  const highp mat3 largeLean = mat3(.8, -.6, 0., .36, .48, -.8, .48, .64, .6);
  const highp mat3 smallLean = mat3(.6, 0., .8, .48, .8, -.36, -.64, .6, .48);
  float bumpsAt(highp vec3 p, float size, float level) {
    highp float z = p.z / size, i = floor(z);
    float f = z - i;
    vec2 s = textureLod(cloudShape, p.xy / (size * 22.) + i * ${slice}, level).gb;
    return mix(s.x, s.y, f * f * (3. - 2. * f));
  }
  // flat below, round above, and thin where it frays.
  float cloudBody(highp vec2 p, float h, float level, float gathered) {
    return textureLod(cloudShape, p / 9600., level).r + gathered - .5 * h * h - .2 * (1. - smoothstep(0., .1, h));
  }
  float cloudThick(float body, highp vec2 p, highp float high, float level) {
    highp vec3 at = vec3(p, high);
    // the large bumps push the small ones about, and where the field is low no crumbs stay.
    float large = bumpsAt(at * largeLean, 210., level + 1.);
    float small = bumpsAt(at * smallLean + 45. * large, 66., level + 1.);
    return clamp((1.35 * body - .06 - .17 * (1. - large) - .085 * (1. - small)) * 7., 0., 1.);
  }
  // light goes on through a thin cloud, and a thick one sends it back.
  float cloudAhead(float facing) { return .16 + 1.5 * pow(max(0., facing), 9.) + .3 * pow(max(0., facing), 2.); }
  vec3 cloudLight(highp vec2 p, float h, float level, float gathered, float ahead) {
    // how much cloud lies towards the sun.
    float up = h + sun.y * 200. / ${cloudDepth}.;
    float deep = 420. * clamp((textureLod(cloudShape, (p + sun.xz * 200.) / 9600., level + 1.).r + gathered - .5 * up * up) * 5., 0., 1.) * step(up, 1.);
    float reach = .72 * exp(-deep * .011) + .28 * exp(-deep * .0022);
    return cloudSun * reach * (.55 + ahead) + cloudShade * (.5 + .65 * h);
  }`;

// what a ray meets on its way through the layer. rgb is light, alpha what it hides, and
// cloudMet how far away that is in the middle, or nought where the ray meets nothing.
export const cloudsAlong = `
  ${cloudForm}
  highp float cloudMet = 0.;
  // how far away a ray reaches a height above or below the eye, over the round earth.
  highp float heightAlong(highp float rise, highp float up) {
    return 2. * abs(up) / (abs(rise) + sqrt(max(rise * rise + up * 3.14e-7, 0.)));
  }

  vec4 cloudsAlong(vec3 ray, highp float eye, int steps, float jitter) {
    if (cloudAmount <= 0.) return vec4(0.);
    highp float under = cloudHigh - eye, over = under + ${cloudDepth}., start, end;
    if (under > 0.) {
      if (ray.y <= 0.) return vec4(0.);
      start = heightAlong(ray.y, under);
      end = heightAlong(ray.y, over);
    } else if (over < 0.) {
      if (ray.y >= 0.) return vec4(0.);
      start = heightAlong(ray.y, over);
      end = heightAlong(ray.y, under);
    } else {
      start = 0.;
      end = heightAlong(ray.y, ray.y > 0. ? over : under);
    }
    // what is nearer belongs to mist.js.
    start = max(start, 150.);
    float shown = 1. - smoothstep(38000., 60000., start);
    if (shown <= 0. || end <= start) return vec4(0.);
    end = min(end, start + 5200.);
    // long steps look for a cloud. where one begins, the last of them is walked again in short
    // ones, so that its edge is sharp and calm.
    highp float wide = (end - start) / 8., small = wide / 7., last = wide, t = start + wide * jitter;
    bool close = false;
    int misses = 0;
    float level = max(log2(start / 16000.), 0.), facing = dot(ray, sun);
    // clouds gather in some parts of the sky and leave others open. this changes slowly.
    float gathered = cloudGathered(cloudEye + ray.xz * .5 * (start + end));
    float ahead = cloudAhead(facing);
    vec3 sum = vec3(0.);
    float left = 1.;
    highp float met = 0.;
    for (int i = 0; i < steps && left > .03 && t < end + small; i++) {
      highp vec2 p = cloudEye + ray.xz * t;
      highp float high = eye + ray.y * t + t * t * 7.86e-8 - cloudHigh;
      float h = clamp(high / ${cloudDepth}., 0., 1.);
      float body = cloudBody(p, h, level, gathered);
      if (body <= 0.) {
        if (close && ++misses > 3) close = false;
        // the field rises slowly, so a low value says that the next cloud is far away. with
        // steps of one length the grain would hit a thin edge here and miss it beside.
        last = close ? small : clamp(-1200. * body, small, wide);
        t += last;
        continue;
      }
      if (!close) {
        close = true;
        misses = 0;
        t = max(t - last, start) + small * jitter;
        continue;
      }
      float thick = cloudThick(body, p, high, level);
      if (thick > 0.) {
        float gone = 1. - exp(-thick * small * .03);
        sum += left * gone * cloudLight(p, h, level, gathered, ahead);
        met += left * gone * t;
        left *= 1. - gone;
      }
      t += small;
    }
    if (left < .98) cloudMet = met / (1. - left);
    float alpha = (1. - left) / .97;
    sum /= .97;
    alpha = min(alpha, 1.);
    // far clouds melt into the air in front of them.
    vec3 through = passes(start, eye, cloudHigh);
    return vec4(sum * through + skyline(ray) * alpha * (1. - through), alpha) * shown;
  }
`;

const SIDE = 1536, TILES = 8;
// a round map of the sky above: the skyline is its edge, where it is sharpest
export const skyMap = `
  vec2 mapSpot(vec3 ray) { return ray.xz / (1. + max(ray.y, 0.)) * .5 + .5; }`;

// `head` declares what clouds are lit by (shade.js); `uniforms` are what it reads
export class CloudMap {
  constructor(renderer, head, uniforms) {
    this.renderer = renderer;
    const side = () => new T.WebGLRenderTarget(SIDE, SIDE, { depthBuffer: false, internalFormat: 'SRGB8_ALPHA8', magFilter: T.LinearFilter, minFilter: T.LinearFilter });
    this.shown = side();
    this.next = side();
    this.tile = 0;
    this.turn = 0;
    // where the eye was when each was painted, and what the dome reads of it
    this.eyes = [new T.Vector2(), new T.Vector2()];
    this.look = { cloudMap: { value: this.shown.texture }, cloudMoved: { value: new T.Vector2() } };
    this.own = { ...uniforms, cloudEye: { value: this.eyes[1] }, before: { value: null }, movedOn: { value: new T.Vector2() }, keep: { value: 0 }, turn: { value: 0 } };
    this.mesh = sheet(`
      ${head}
      uniform highp vec2 cloudEye, movedOn;
      uniform sampler2D before;
      uniform float keep, turn;
      varying vec2 at;
      ${cloudsAlong}
      ${skyMap}
      void main() {
        highp vec2 p = at * 2. - 1.;
        highp float r2 = dot(p, p);
        gl_FragColor = vec4(0.);
        if (r2 > 1.02) return;
        highp vec3 ray = normalize(vec3(2. * p, max(1. - r2, .004)));
        float noise = fract(52.9829189 * fract(dot(gl_FragCoord.xy + 5.588238 * turn, vec2(.06711056, .00583715))));
        vec4 now = cloudsAlong(ray, 2., 44, noise);
        now.rgb /= 1. + max(now.r, max(now.g, now.b));
        // the grain goes away when a few of them add up.
        if (keep > 0.) {
          highp float high = cloudHigh + 300.;
          now = mix(now, textureLod(before, mapSpot(normalize(vec3(ray.xz * high / max(ray.y, .004) + movedOn, high))), 0.), keep);
        }
        gl_FragColor = now;
      }`, this.own);
  }

  // where: the eye in the whole country's metres and how far the wind has come, together.
  // `all`: another hour or another sky, so none of the old picture stays in the new one, and
  // it is there after a few frames. (Never in one go: a chip kept busy that long is taken
  // for hung, and the system restarts it.)
  update(x, z, all) {
    const { renderer, own } = this;
    if (all) { this.tile = 0; this.hurry = true; }
    let many = this.hurry ? 6 : 1;
    const was = renderer.getRenderTarget();
    while (many-- > 0) {
      if (this.tile === 0) {
        this.eyes[1].set(x, z);
        own.cloudEye.value = this.eyes[1];
        own.before.value = this.shown.texture;
        own.movedOn.value.subVectors(this.eyes[1], this.eyes[0]);
        own.keep.value = this.hurry ? 0 : 0.6;
        own.turn.value = this.turn = (this.turn + 1) % 64;
      }
      const s = SIDE / TILES, i = this.tile % TILES, k = Math.floor(this.tile / TILES);
      this.next.scissorTest = true;
      this.next.scissor.set(i * s, k * s, s, s);
      renderer.setRenderTarget(this.next);
      renderer.render(this.mesh, flat);
      if (++this.tile < TILES * TILES) continue;
      this.tile = many = 0;
      this.hurry = false;
      [this.shown, this.next] = [this.next, this.shown];
      this.eyes.reverse();
      this.look.cloudMap.value = this.shown.texture;
    }
    renderer.setRenderTarget(was);
    this.look.cloudMoved.value.set(x - this.eyes[0].x, z - this.eyes[0].y);
  }
}
