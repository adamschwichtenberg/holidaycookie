// Things you hold: three piping bags, the sugar shaker, the string of icing, falling crystals.
import * as THREE from 'three';
import { surf as base } from './surf.js';
import { SUGAR_COLORS } from './sugar.js';

const surf = (a, b, M) => base(a, { ...b, hand: false }, M);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);
const lathe = (pts, n) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n);
const col = (h) => new THREE.Color(h);

const steel = () =>
  surf(
    { color: 0xf2f3f3, metalness: 0.86, roughness: 0.26, envMapIntensity: 2.6 },
    { rough: 'roughnessFactor+=.10*vn(vec2(vO.y*90.,atan(vO.z,vO.x)*2.));' }
  );

const nozzleGeo = (bore, len, base) =>
  lathe([[bore * 0.72, 0.03], [bore * 0.84, 0], [bore * 1.06, 0.005], [bore * 1.14, 0.03], [bore * 0.5 + base * 0.52, len * 0.54], [base * 0.98, len], [base * 1.05, len + 0.03], [base * 1.04, len + 0.08], [base * 0.8, len + 0.1]], 56);

function pipingBag(bore, tipLen, wide) {
  const g = new THREE.Group();
  // Nozzle: spun steel cone, rolled hem, dark bore
  const st = steel();
  const base = wide ? 0.25 : 0.2;
  const cone = new THREE.Mesh(nozzleGeo(bore, tipLen, base), st);
  const hole = new THREE.Mesh(new THREE.CircleGeometry(bore * 0.78, 24).rotateX(Math.PI / 2).translate(0, 0.012, 0), new THREE.MeshBasicMaterial({ color: 0x120c0a }));
  // Bag: one skin whose pleats deepen toward the twist, then flare out as the gathered tail
  const y0 = tipLen + 0.015,
    prof = [[0.215, 0], [0.25, 0.1], [0.36, 0.5], [0.56, 1.15], [0.72, 1.8], [0.765, 2.25], [0.7, 2.68], [0.48, 3.02], [0.21, 3.24], [0.125, 3.36], [0.15, 3.46], [0.29, 3.72], [0.45, 4.05], [0.53, 4.32]].map(([r, y]) => new THREE.Vector2(r * (wide ? 1.06 : 1), y));
  const curve = new THREE.SplineCurve(prof),
    NU = 108,
    NV = 64,
    pos = [],
    uv = [],
    idx = [];
  for (let j = 0; j <= NV; j++) {
    const t = j / NV,
      p = curve.getPoint(t),
      y = p.y;
    const gather = THREE.MathUtils.smoothstep(y, 2.35, 3.3),
      tail = THREE.MathUtils.smoothstep(y, 3.4, 4.2),
      foot = 1 - THREE.MathUtils.smoothstep(y, 0.02, 0.65);
    for (let i = 0; i <= NU; i++) {
      const a = (i / NU) * Math.PI * 2,
        spin = a + gather * 0.9 + tail * 0.5;
      let k = 1 + 0.012 * Math.sin(a * 3 + y * 1.7) + 0.01 * Math.sin(a * 5 - y * 2.6 + 1);
      k += 0.016 * Math.pow(Math.abs(Math.sin(a * 2 + y * 0.9)), 9) * (1 - gather);
      k += (gather * (1 - tail * 0.35) * 0.105 + foot * 0.022) * (Math.abs(Math.sin(spin * 9 + Math.sin(a * 4) * 0.7)) - 0.5) * 2;
      k += tail * 0.24 * Math.sin(spin * 8 + 1.2 * Math.sin(a * 3));
      const r = p.x * k;
      pos.push(Math.cos(a) * r, y + tail * 0.09 * Math.sin(a * 5 + 2), Math.sin(a) * r);
      uv.push(i / NU, t);
      if (j < NV && i < NU) {
        const q = j * (NU + 1) + i;
        idx.push(q, q + NU + 1, q + 1, q + 1, q + NU + 1, q + NU + 2);
      }
    }
  }
  const skin = new THREE.BufferGeometry();
  skin.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  skin.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  skin.setIndex(idx);
  skin.computeVertexNormals();
  // weld the shading seam
  const nn = skin.attributes.normal;
  for (let j = 0; j <= NV; j++) {
    const a = j * (NU + 1),
      b = a + NU;
    const x = nn.getX(a) + nn.getX(b),
      y = nn.getY(a) + nn.getY(b),
      z = nn.getZ(a) + nn.getZ(b),
      l = Math.hypot(x, y, z) || 1;
    nn.setXYZ(a, x / l, y / l, z / l);
    nn.setXYZ(b, x / l, y / l, z / l);
  }
  const uIce = { value: col('#ffffff') };
  const film = surf(
    { roughness: 0.19, envMapIntensity: 1.15, side: THREE.DoubleSide },
    {
      uniforms: { uIce },
      pars: 'uniform vec3 uIce;',
      color: `float a=atan(vO.z,vO.x);float lvl=2.62+.10*sin(a*2.+1.)+.05*sin(a*5.);
        float ice=1.-smoothstep(lvl-.05,lvl+.07,vO.y);float smear=(1.-smoothstep(lvl,lvl+.5,vO.y))*smoothstep(.35,.8,vn(vec2(cos(a),sin(a))*2.+vO.y));
        vec3 V=normalize(cameraPosition-vW);float fr=pow(1.-abs(dot(V,normalize(vec3(vO.x,.0,vO.z)))),2.);
        vec3 plastic=vec3(.80,.81,.80);
        vec3 k=uIce*(.74+.16*vn(vec2(cos(a),sin(a))*1.5+vO.y*1.1));
        diffuseColor.rgb=mix(plastic,mix(k,plastic,.015+fr*.05),clamp(max(ice,smear*.55),0.,1.));`,
    }
  );
  const bag = new THREE.Mesh(skin, film);
  bag.position.y = y0;
  // Baker's twine round the neck
  const twine = [];
  for (let i = 0; i <= 90; i++) {
    const a = (i / 90) * Math.PI * 2 * 3;
    twine.push(V(Math.cos(a) * 0.152, 3.3 + i * 0.0011, Math.sin(a) * 0.152));
  }
  const tw = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(twine), 220, 0.024, 8),
    surf({ roughness: 0.9 }, { color: 'float s=step(.5,fract(vU.x*46.+vU.y));diffuseColor.rgb=mix(S(vec3(.95,.92,.86)),S(vec3(.74,.10,.13)),s);' })
  );
  tw.position.y = y0;
  g.add(cone, hole, bag, tw);
  g.userData = { uIce, bag, tip: cone, hole, bore, tipLen, base };
  return g;
}

function shakerJar() {
  const g = new THREE.Group();
  const uIce = { value: col('#cc2233') };
  const lid = new THREE.Mesh(
    lathe([[0, 0], [0.7, 0], [0.76, 0.02], [0.79, 0.07], [0.79, 0.44], [0.81, 0.46], [0.81, 0.5], [0.76, 0.52]], 72),
    surf(
      { color: 0xe3e5e6, metalness: 1, roughness: 0.2, envMapIntensity: 1.6 },
      { normal: 'float a=atan(vO.z,vO.x);float k=step(.1,vO.y)*step(vO.y,.42)*step(.77,length(vO.xz));wn=normalize(wn+vec3(-sin(a),0.,cos(a))*sin(a*72.)*.45*k);' }
    )
  );
  const holes = new THREE.InstancedMesh(new THREE.CircleGeometry(0.036, 12).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x15100d }), 37);
  let n = 0;
  const m = new THREE.Matrix4();
  for (let r = 0; r < 4; r++) for (let i = 0, k = r ? r * 6 : 1; i < k; i++) holes.setMatrixAt(n++, m.makeTranslation(Math.cos((i / k) * 6.283) * r * 0.17, -0.002, Math.sin((i / k) * 6.283) * r * 0.17));
  const sugar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.665, 0.665, 1, 56, 1),
    surf(
      { roughness: 0.5 },
      {
        uniforms: { uIce },
        pars: 'uniform vec3 uIce;',
        color: 'vec2 q=vec2(atan(vO.z,vO.x)*13.,vO.y*42.);if(abs(vO.y)>.499)q=vO.xz*22.;q+=h22(floor(q*1.7))*.8;float s=h21(floor(q*1.7));diffuseColor.rgb=uIce*(.42+.8*s);',
        rough: 'roughnessFactor=.12+.7*h21(floor(q*1.7)+4.);',
        normal: 'wn=normalize(wn+vec3(h22(floor(q*1.7)),h21(floor(q*1.7)+9.)).xzy*.9-.45);',
      }
    )
  );
  const glass = new THREE.Mesh(
    lathe([[0.7, 0.42], [0.735, 0.5], [0.735, 2.55], [0.7, 2.78], [0.58, 2.9], [0.2, 2.93], [0, 2.92]], 72),
    new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.03, transparent: true, opacity: 0.2, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 2.2, depthWrite: false })
  );
  glass.renderOrder = 6;
  const label = new THREE.Mesh(
    new THREE.CylinderGeometry(0.742, 0.742, 0.82, 60, 1, true),
    surf(
      { roughness: 0.8 },
      { uniforms: { uIce }, pars: 'uniform vec3 uIce;', color: 'float e=min(vU.y,1.-vU.y);float l=step(.07,e)*step(e,.12);diffuseColor.rgb=mix(S(vec3(.96,.93,.86)),uIce*.8,l+.0);' }
    )
  );
  label.position.y = 1.55;
  g.add(sugar, lid, holes, label, glass);
  g.userData = { uIce, sugar };
  return g;
}

export class HeldTools {
  constructor(scene) {
    this.root = new THREE.Group();
    this.root.visible = false;
    scene.add(this.root);
    this.models = { fine: pipingBag(0.046, 0.66, false), std: pipingBag(0.078, 0.6, false), flood: pipingBag(0.118, 0.56, true), shaker: shakerJar() };
    for (const m of Object.values(this.models)) ((m.visible = false), this.root.add(m));
    // layer 1 is what throws the hand shadow
    this.root.traverse((o) => (o.layers.enable(1), o.renderOrder || (o.renderOrder = -10)));
    this.current = null;
    // lean reacts to the hand: a damped spring on cursor velocity
    this.lean = { x: 0, z: 0, vx: 0, vz: 0, px: 0, pz: 0, init: false };
    this.sq = 0;
  }
  get visibleModel() {
    return this.models[this.current];
  }
  /** Radius of the current opening, in world units. */
  get bore() {
    const u = this.models[this.current]?.userData;
    return u?.bore ? (u.open || u.bore) * 0.5 * 0.82 : 0.03;
  }
  setColor(id, hex) {
    const u = this.models[id]?.userData;
    if (!u) return;
    u.uIce.value.set(hex);
    u.hole?.material.color.set(hex).multiplyScalar(0.5);
  }
  select(id) {
    this.current = id;
    for (const [k, m] of Object.entries(this.models)) m.visible = k === id;
  }
  setFloodTip(r) {
    const u = this.models.flood.userData,
      k = THREE.MathUtils.clamp(r * 1.12, 0.075, 0.215) / u.bore;
    u.open = u.bore * k;
    u.hole.scale.set(k, 1, k);
    u.tip.geometry.dispose();
    u.tip.geometry = nozzleGeo(u.bore * k, u.tipLen, u.base);
  }
  place(x, y, z, { dt = 0.016, squeeze = 0, shake = 0, fill = 1 } = {}) {
    const m = this.models[this.current];
    if (!m) return;
    const l = this.lean;
    if (!l.init) ((l.px = x), (l.pz = z), (l.init = true));
    const vx = THREE.MathUtils.clamp((x - l.px) / Math.max(dt, 0.004), -14, 14),
      vz = THREE.MathUtils.clamp((z - l.pz) / Math.max(dt, 0.004), -14, 14);
    l.px = x;
    l.pz = z;
    const h = Math.min(dt, 0.033);
    l.vx += ((-vx * 0.034 - l.x) * 150 - l.vx * 19) * h;
    l.vz += ((-vz * 0.034 - l.z) * 150 - l.vz * 19) * h;
    l.x += l.vx * h;
    l.z += l.vz * h;
    m.position.set(x, y, z);
    if (this.current === 'shaker') {
      m.quaternion.setFromUnitVectors(UP, V(0.16 + l.x * 0.8 + shake * 0.5, 1, -0.26 + l.z * 0.8).normalize());
      m.scale.setScalar(0.6);
      const f = Math.max(0.03, fill) * 2.1;
      m.userData.sugar.scale.y = f;
      m.userData.sugar.position.y = 0.5 + f / 2;
      return;
    }
    m.quaternion.setFromUnitVectors(UP, V(0.74 + l.x, 0.74, -0.5 + l.z).normalize());
    m.scale.setScalar(0.5);
    this.sq += (squeeze - this.sq) * (1 - Math.exp(-dt * 26));
    m.userData.bag.scale.set(1 - 0.075 * this.sq, 1, 1 + 0.06 * this.sq);
  }
}

/* The string of icing between nozzle and cookie. */
const SIDES = 12;
export class IcingString {
  constructor(scene, rings = 120) {
    this.max = rings;
    const n = rings * SIDES;
    this.pos = new Float32Array(n * 3);
    this.nor = new Float32Array(n * 3);
    this.cl = new Float32Array(n * 3);
    const idx = [];
    for (let i = 0; i < rings - 1; i++)
      for (let j = 0; j < SIDES; j++) {
        const a = i * SIDES + j,
          b = i * SIDES + ((j + 1) % SIDES);
        idx.push(a, a + SIDES, b, b, a + SIDES, b + SIDES);
      }
    const g = (this.geo = new THREE.BufferGeometry());
    const at = (d) => new THREE.BufferAttribute(d, 3).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', (this.aP = at(this.pos)));
    g.setAttribute('normal', (this.aN = at(this.nor)));
    g.setAttribute('color', (this.aC = at(this.cl)));
    g.setIndex(idx);
    g.setDrawRange(0, 0);
    this.mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.14, envMapIntensity: 0.9, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.layers.enable(1);
    this.mesh.renderOrder = -9;
    scene.add(this.mesh);
    this.pal = new Map();
    this.col = col('#fff');
  }
  setColor(h) {
    this.col.set(h);
  }
  colorOf(p) {
    let c = this.pal.get(p);
    if (!c) this.pal.set(p, (c = new THREE.Color(((p & 255) << 16) | (p & 0xff00) | ((p >> 16) & 255))));
    return c;
  }
  clear() {
    this.geo.setDrawRange(0, 0);
  }
  update(parcels, nozzle, flowing, tool, groundAt, t) {
    const path = [];
    for (const p of parcels) {
      const tl = p.chain.tool,
        age = Math.min(1, (t - p.t) / tl.fall);
      const r = Math.max(0.012, tl.R * 0.74 * Math.pow(Math.max(0.45, p.rad), 0.7)) * (1 + 0.25 * age * age);
      path.push([p.x, groundAt(p.x, p.z) + p.h, p.z, r, this.colorOf(p.chain.color)]);
    }
    if (flowing) {
      // always joined: from where icing last touched down, up to the bore
      const c = parcels.at(-1)?.chain;
      if (c?.last && !c.dome) path.unshift([c.last[0], groundAt(c.last[0], c.last[1]) - 0.01, c.last[1], c.R * 0.9, this.colorOf(c.color)]);
      path.push([nozzle.x, nozzle.y + 0.02, nozzle.z, nozzle.r, this.col]);
    }
    if (path.length < 2) {
      this.clear();
      return;
    }
    const step = Math.max(1, Math.ceil(path.length / (this.max - 2)));
    const s = path.filter((_, i) => i % step === 0 || i === path.length - 1),
      n = Math.min(this.max, s.length);
    let k = 0;
    for (let i = 0; i < n; i++) {
      const a = s[Math.max(0, i - 1)],
        b = s[Math.min(n - 1, i + 1)],
        p = s[i];
      let dx = b[0] - a[0],
        dy = b[1] - a[1],
        dz = b[2] - a[2];
      const L = Math.hypot(dx, dy, dz) || 1;
      dx /= L;
      dy /= L;
      dz /= L;
      let ux = Math.abs(dx) > 0.9 ? 0 : 1,
        uz = ux ? 0 : 1;
      let ax = dy * uz,
        ay = dz * ux - dx * uz,
        az = -dy * ux;
      const q = Math.hypot(ax, ay, az) || 1;
      ax /= q;
      ay /= q;
      az /= q;
      const bx = dy * az - dz * ay,
        by = dz * ax - dx * az,
        bz = dx * ay - dy * ax;
      for (let j = 0; j < SIDES; j++, k += 3) {
        const c = Math.cos((j / SIDES) * 6.2832),
          e = Math.sin((j / SIDES) * 6.2832);
        const nx = ax * c + bx * e,
          ny = ay * c + by * e,
          nz = az * c + bz * e;
        this.nor[k] = nx;
        this.nor[k + 1] = ny;
        this.nor[k + 2] = nz;
        this.pos[k] = p[0] + nx * p[3];
        this.pos[k + 1] = p[1] + ny * p[3];
        this.pos[k + 2] = p[2] + nz * p[3];
        this.cl[k] = p[4].r;
        this.cl[k + 1] = p[4].g;
        this.cl[k + 2] = p[4].b;
      }
    }
    this.aP.needsUpdate = this.aN.needsUpdate = this.aC.needsUpdate = true;
    this.geo.setDrawRange(0, (n - 1) * SIDES * 6);
  }
}

/* Sanding sugar in the air. */
export class Crystals {
  constructor(scene, cap = 2600) {
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1.3, 1.3, 1.3), new THREE.MeshStandardMaterial({ roughness: 0.12, envMapIntensity: 1.6 }), cap);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
    this.m = new THREE.Matrix4();
    this.q = new THREE.Quaternion();
    this.e = new THREE.Euler();
    this.p = V(0, 0, 0);
    this.s = V(1, 1, 1);
    this.colors = [...SUGAR_COLORS.red, [0, 0, 0], ...SUGAR_COLORS.green].map((c) => new THREE.Color().setRGB(c[0] / 255, c[1] / 255, c[2] / 255, THREE.SRGBColorSpace));
    this.mesh.setColorAt(0, this.colors[0]);
  }
  update(sim, y, t) {
    for (let i = 0; i < sim.n; i++) {
      this.p.set(sim.x[i], y + sim.y[i], sim.z[i]);
      this.e.set(i * 0.7 + t * 9, i * 1.3 + t * 7, i);
      this.m.compose(this.p, this.q.setFromEuler(this.e), this.s.setScalar(sim.sz[i] * 0.85));
      this.mesh.setMatrixAt(i, this.m);
      this.mesh.setColorAt(i, this.colors[sim.col[i]] || this.colors[0]);
    }
    this.mesh.count = sim.n;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}
