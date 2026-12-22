// The still life around the mat. Everything is modelled in code: evergreen sprigs, pinecones,
// cinnamon, star anise, tin cutters, a stoneware bowl of nonpareils, linen, candy canes, fairy lights.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { surf } from './surf.js';
import { seeded } from './gpu.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const mesh = (g, m) => {
  const o = new THREE.Mesh(g, m);
  o.castShadow = o.receiveShadow = true;
  return o;
};
const lin = (r, g, b) => new THREE.Color().setRGB(r, g, b, THREE.SRGBColorSpace);
const M4 = new THREE.Matrix4(),
  Q = new THREE.Quaternion(),
  UP = V(0, 1, 0);

/* evergreen ---------------------------------------------------------- */
function needleGeo() {
  // a slim, slightly bent four-sided blade, base at origin, pointing +Y
  const g = new THREE.CylinderGeometry(0.16, 0.42, 1, 3, 2, true);
  g.translate(0, 0.5, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    const taper = y > 0.95 ? 0.15 : 1;
    p.setXYZ(i, p.getX(i) * taper * 0.05 + y * y * 0.09, y, p.getZ(i) * taper * 0.032);
  }
  g.computeVertexNormals();
  return g;
}
let greens, stems;
class Greenery {
  constructor(r) {
    this.r = r;
    this.m = [];
    this.c = [];
    this.wood = [];
  }
  twig(a, dir, len, w, depth = 0) {
    const r = this.r,
      pts = [a.clone()];
    let p = a.clone(),
      d = dir.clone().normalize();
    const n = Math.max(4, Math.round(len / 0.22));
    for (let i = 0; i < n; i++) {
      d.x += (r() - 0.5) * 0.16;
      d.z += (r() - 0.5) * 0.16;
      d.y += (r() - 0.5) * 0.08 - (p.y - 0.12) * 0.18;
      d.normalize();
      p = p.clone().addScaledVector(d, len / n);
      p.y = Math.max(0.05, p.y);
      pts.push(p);
    }
    const c = new THREE.CatmullRomCurve3(pts);
    this.wood.push(new THREE.TubeGeometry(c, n * 2, w, 5));
    const count = Math.round(len * 78);
    const hue = r();
    for (let i = 0; i < count; i++) {
      const t = (i + r()) / count,
        o = c.getPoint(t),
        tan = c.getTangent(t);
      const roll = i * 2.399963 + r() * 0.6;
      const side = V(-tan.z, 0, tan.x).normalize(),
        up = side.clone().cross(tan).normalize();
      const out = side.multiplyScalar(Math.cos(roll)).addScaledVector(up, Math.sin(roll) * 0.8);
      const lean = 0.72 + r() * 0.35 + t * 0.5;
      const v = tan.clone().multiplyScalar(lean).add(out);
      if (o.y + v.y * 0.3 < 0.02) v.y = Math.abs(v.y) * 0.4;
      v.normalize();
      const L = (0.27 + r() * 0.15) * (t > 0.88 ? 0.8 : 1);
      Q.setFromUnitVectors(UP, v);
      M4.compose(o, Q, V(L * 1.15, L, L * 1.15));
      this.m.push(M4.clone());
      const k = r();
      this.c.push(lin(0.1 + 0.13 * k * k + 0.1 * t * k, 0.23 + 0.17 * k + 0.07 * t, 0.135 + 0.07 * hue + 0.03 * k));
    }
    if (depth < 2)
      for (let i = 0; i < (depth ? 2 : 6); i++) {
        const t = 0.12 + (i / (depth ? 2 : 6)) * 0.7 + r() * 0.05;
        const o = c.getPoint(t),
          tan = c.getTangent(t),
          s = i % 2 ? 1 : -1,
          an = s * (0.62 + r() * 0.3);
        const e = V(tan.x * Math.cos(an) - tan.z * Math.sin(an), tan.y + 0.04, tan.x * Math.sin(an) + tan.z * Math.cos(an));
        this.twig(o, e, len * (0.52 - t * 0.28) * (0.85 + r() * 0.3), w * 0.62, depth + 1);
      }
  }
  build(scene, needles) {
    const g = new THREE.InstancedMesh(
      needles,
      (greens ??= surf({ roughness: 0.46, side: THREE.DoubleSide, envMapIntensity: 0.7 }, { color: 'diffuseColor.rgb*=mix(.42,1.18,vO.y);' })),
      this.m.length
    );
    this.m.forEach((m, i) => (g.setMatrixAt(i, m), g.setColorAt(i, this.c[i])));
    g.castShadow = g.receiveShadow = true;
    scene.add(g);
    scene.add(mesh(mergeGeometries(this.wood), (stems ??= new THREE.MeshStandardMaterial({ color: lin(0.3, 0.2, 0.13), roughness: 0.9 }))));
  }
}

/* bits and pieces ----------------------------------------------------- */
function berries(scene, r, at) {
  const g = new THREE.SphereGeometry(1, 22, 16);
  const list = [];
  for (const [x, z, n, s] of at)
    for (let i = 0; i < n; i++) {
      const a = r() * 6.28,
        d = Math.sqrt(r()) * s;
      list.push([x + Math.cos(a) * d, z + Math.sin(a) * d, r.range(0.105, 0.15)]);
    }
  // push overlapping berries apart
  for (let k = 0; k < 30; k++)
    for (const a of list)
      for (const b of list) {
        if (a === b) continue;
        const dx = b[0] - a[0],
          dz = b[1] - a[1],
          d = Math.hypot(dx, dz) || 0.01,
          o = a[2] + b[2] - d;
        if (o > 0) {
          a[0] -= (dx / d) * o * 0.5;
          a[1] -= (dz / d) * o * 0.5;
          b[0] += (dx / d) * o * 0.5;
          b[1] += (dz / d) * o * 0.5;
        }
      }
  const m = new THREE.InstancedMesh(
    g,
    surf(
      { color: lin(0.7, 0.045, 0.06), roughness: 0.2, envMapIntensity: 1.1 },
      {
        color: `float cap=smoothstep(.965,.99,vO.y);diffuseColor.rgb*=.82+.4*fbm3(vO.xz*3.+vW.xz);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.03,.012,.008),cap);`,
        rough: 'roughnessFactor+=.12*vn(vO.xy*9.);',
      }
    ),
    list.length
  );
  list.forEach(([x, z, s], i) => {
    Q.setFromEuler(new THREE.Euler(r.range(-0.7, 0.7), r() * 6, r.range(-0.7, 0.7)));
    m.setMatrixAt(i, M4.compose(V(x, s * 0.98 + (i % 4 === 0 ? 0.12 : 0), z), Q, V(s, s, s)));
    m.setColorAt(i, new THREE.Color().setScalar(r.range(0.75, 1.12)));
  });
  m.castShadow = m.receiveShadow = true;
  scene.add(m);
}

function cinnamon(r, len) {
  // a quill: bark curled in from both edges
  const pts = [],
    back = [];
  const curl = (s) => {
    for (let i = 0; i <= 26; i++) {
      const t = i / 26,
        a = Math.PI / 2 + s * (0.05 + t * 7.4),
        R = 0.155 * (1 - t * 0.62);
      const cx = s * 0.13 * (1 - 0.1 * t);
      pts.push([cx + Math.cos(a) * R, Math.sin(a) * R]);
      back.push([cx + Math.cos(a) * (R - 0.02), Math.sin(a) * (R - 0.02)]);
    }
  };
  curl(1);
  const A = pts.splice(0),
    B = back.splice(0);
  curl(-1);
  const line = [...A.slice().reverse(), ...pts],
    inner = [...B.slice().reverse(), ...back];
  const s = new THREE.Shape([...line, ...inner.reverse()].map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false, steps: 8 });
  g.translate(0, 0, -len / 2);
  const p = g.attributes.position;
  const ph = r() * 9;
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i);
    p.setX(i, p.getX(i) * (1 + 0.06 * Math.sin(z * 2.1 + ph)) + 0.018 * Math.sin(z * 3 + ph));
    p.setY(i, p.getY(i) * (1 + 0.06 * Math.cos(z * 1.7 + ph)));
  }
  g.computeVertexNormals();
  return g;
}
const barkMat = () =>
  surf(
    { color: lin(0.52, 0.265, 0.135), roughness: 0.78 },
    {
      color: `float b=fbm(vec2(vO.z*1.4,atan(vO.y,vO.x)*5.+vO.x*20.));float st=vn(vec2(vO.z*3.,vO.x*90.+vO.y*70.));
        diffuseColor.rgb*=.55+.75*b;diffuseColor.rgb*=.82+.3*st;`,
      normal: `float e=.01;float a=vn(vec2(vO.z*2.,vO.x*70.+vO.y*60.));float c=vn(vec2(vO.z*2.,(vO.x+e)*70.+(vO.y+e)*60.));wn=normalize(wn+vec3(1.,0.,1.)*(a-c)*.35);`,
    }
  );

function anise() {
  const parts = [],
    seeds = [];
  for (let k = 0; k < 8; k++) {
    const len = 0.40 + 0.06 * Math.sin(k * 5.3),
      nU = 14,
      nV = 12;
    const g = new THREE.PlaneGeometry(1, 1, nU, nV);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) + 0.5,
        v = (p.getY(i) + 0.5) * Math.PI * 1.72 - Math.PI * 1.36; // open boat
      const w = 0.098 * Math.pow(Math.sin(Math.PI * Math.min(1, u * 0.86 + 0.1)), 0.7);
      const h = w * 1.05;
      p.setXYZ(i, 0.05 + u * len, Math.sin(v) * h * -1 * -1 + 0.1 + u * u * 0.05, Math.cos(v) * w);
    }
    g.computeVertexNormals();
    const s = new THREE.SphereGeometry(1, 14, 10).scale(0.085, 0.05, 0.045).translate(0.05 + len * 0.5, 0.115, 0);
    const R = new THREE.Matrix4().makeRotationY((k / 8) * Math.PI * 2 + 0.05 * Math.sin(k * 9));
    parts.push(g.applyMatrix4(R));
    seeds.push(s.applyMatrix4(R));
  }
  return [mergeGeometries(parts), mergeGeometries(seeds)];
}

function pinecone(r) {
  const s = new THREE.SphereGeometry(1, 8, 6);
  const p = s.attributes.position;
  for (let i = 0; i < p.count; i++) {
    // scale: thin woody petal, thicker lip at the tip
    const z = p.getZ(i),
      t = (z + 1) / 2;
    p.setXYZ(i, p.getX(i) * (0.5 + 0.5 * t) * 0.17, p.getY(i) * (0.022 + 0.05 * t * t) + t * t * 0.055, t * 0.36);
  }
  s.computeVertexNormals();
  const N = 120,
    m = new THREE.InstancedMesh(
      s,
      surf(
        { roughness: 0.8 },
        {
          color: `float t=vO.z/.36;vec3 a=S(vec3(.23,.135,.08)),b=S(vec3(.56,.39,.25));diffuseColor.rgb*=mix(a,b,smoothstep(.55,1.,t));
            diffuseColor.rgb*=.7+.5*vn(vO.xz*60.);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.78,.76,.72),smoothstep(.86,1.,t)*smoothstep(.45,.6,vn(vW.xz*9.))*.55);`,
        }
      ),
      N
    );
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1),
      a = i * 2.399963,
      y = 0.08 + t * 1.12,
      R = 0.30 * Math.sin(Math.PI * Math.min(0.97, 0.2 + t * 0.78));
    const pitch = THREE.MathUtils.lerp(0.45, -1.15, t);
    const e = new THREE.Euler(pitch, a, 0, 'YXZ');
    Q.setFromEuler(e);
    const k = (0.75 + 0.45 * Math.sin(Math.PI * (0.2 + t * 0.7))) * r.range(0.92, 1.06);
    m.setMatrixAt(i, M4.compose(V(Math.sin(a) * R * 0.62, y, Math.cos(a) * R * 0.62), Q, V(k, k, k)));
    m.setColorAt(i, new THREE.Color().setScalar(r.range(0.8, 1.15)));
  }
  m.castShadow = m.receiveShadow = true;
  return m;
}

function cutter(points, h = 0.62) {
  // folded tin strip with a rolled top edge
  const c = new THREE.CatmullRomCurve3(points.map(([x, z]) => V(x, 0, z)), true, 'catmullrom', 0.12);
  const n = 260,
    P = c.getSpacedPoints(n);
  const pos = [],
    idx = [];
  for (let i = 0; i <= n; i++) {
    const p = P[i];
    pos.push(p.x, 0, p.z, p.x, h, p.z);
    if (i < n) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  const top = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P.slice(0, n).map((p) => V(p.x, h, p.z)), true), n, 0.026, 8, true);
  const o = new THREE.Group();
  const tin = surf(
    { color: lin(0.93, 0.91, 0.87), metalness: 1, roughness: 0.3, side: THREE.DoubleSide, envMapIntensity: 2.3 },
    { rough: 'roughnessFactor+=.22*fbm3(vO.xz*4.+vO.y*3.);', normal: 'wn=normalize(wn+vec3(vn(vO.xy*7.)-.5,0.,vn(vO.zy*7.)-.5)*.10);' }
  );
  o.add(mesh(g, tin), mesh(top, tin));
  return o;
}

const lathe = (pts, n = 72) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n);

function bowl(scene, r, x, z, s) {
  const g = new THREE.Group();
  const prof = [[0.0, 0.03], [0.48, 0.03], [0.52, 0], [0.6, 0], [0.62, 0.05], [0.86, 0.26], [1.04, 0.56], [1.1, 0.8], [1.115, 0.835], [1.09, 0.86], [1.05, 0.835], [0.98, 0.58], [0.8, 0.31], [0.5, 0.16], [0, 0.13]];
  const c = new THREE.SplineCurve(prof.map(([a, b]) => new THREE.Vector2(a, b))).getPoints(90);
  c.forEach((p) => (p.x = Math.max(0, p.x)));
  g.add(
    mesh(
      new THREE.LatheGeometry(c, 96),
      surf(
        { color: lin(0.9, 0.87, 0.81), roughness: 0.22, envMapIntensity: 1 },
        {
          color: `float sp=step(.80,vn(vO.xz*38.+vO.y*31.))*step(.5,vn(vO.xz*15.+vO.y*9.));diffuseColor.rgb=mix(diffuseColor.rgb,S(vec3(.34,.23,.16)),sp*.65);
          float rim=smoothstep(.79,.845,vO.y);diffuseColor.rgb=mix(diffuseColor.rgb,S(vec3(.47,.29,.17)),rim*.85);
          diffuseColor.rgb=mix(diffuseColor.rgb,S(vec3(.60,.47,.35)),1.-smoothstep(.04,.1,vO.y));`,
          normal: 'wn=normalize(wn+vec3(0.,sin(vO.y*70.)*.035,0.));',
        }
      )
    )
  );
  // nonpareils
  const cols = [lin(0.78, 0.09, 0.12), lin(0.95, 0.93, 0.88), lin(0.95, 0.93, 0.88), lin(0.14, 0.42, 0.25), lin(0.89, 0.65, 0.2)];
  const n = 780,
    b = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ roughness: 0.34 }), n);
  Q.identity();
  for (let i = 0; i < n; i++) {
    const a = i * 2.399963,
      d = Math.sqrt(i / n) * 0.93,
      R = r.range(0.034, 0.045);
    const y = 0.58 + 0.13 * Math.cos(d * 1.6) + r() * 0.05;
    b.setMatrixAt(i, M4.compose(V(Math.cos(a) * d + r.range(-0.02, 0.02), y, Math.sin(a) * d + r.range(-0.02, 0.02)), Q, V(R, R, R)));
    b.setColorAt(i, cols[Math.floor(r() * cols.length)]);
  }
  b.receiveShadow = true;
  g.add(b);
  const bed = new THREE.Mesh(new THREE.CircleGeometry(0.95, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: lin(0.3, 0.14, 0.1), roughness: 1 }));
  bed.position.y = 0.57;
  g.add(bed);
  g.position.set(x, 0, z);
  g.scale.setScalar(s);
  scene.add(g);
  // a few that got away
  const m = 70,
    f = new THREE.InstancedMesh(b.geometry, b.material, m);
  for (let i = 0; i < m; i++) {
    const a = r() * 6.28,
      d = s * (1.15 + Math.pow(r(), 2.2) * 1.5),
      R = r.range(0.034, 0.045);
    const px = x + Math.cos(a) * d,
      pz = z + Math.sin(a) * d;
    const onMat = Math.abs(px) < 5.75 && Math.abs(pz) < 4.3;
    f.setMatrixAt(i, M4.compose(V(px, R + (onMat ? 0.12 : 0), pz), Q, V(R, R, R)));
    f.setColorAt(i, cols[Math.floor(r() * cols.length)]);
  }
  f.castShadow = f.receiveShadow = true;
  scene.add(f);
}

function candyCane() {
  const pts = [];
  for (let i = 0; i <= 16; i++) pts.push(V(0, 0, 1.5 - i * 0.14));
  for (let i = 1; i <= 16; i++) {
    const a = (i / 16) * Math.PI * 1.08;
    pts.push(V(0.42 - Math.cos(a) * 0.42, 0, -0.74 - Math.sin(a) * 0.42));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const g = new THREE.TubeGeometry(curve, 150, 0.118, 22);
  const ends = [0, 1].map((t) => new THREE.SphereGeometry(0.118, 18, 12).translate(...curve.getPoint(t).toArray()));
  const mat = surf(
    { roughness: 0.16, envMapIntensity: 1.1 },
    {
      color: `float s=vU.x*13.-vU.y;float f=fract(s);float w=fwidth(s)*1.2;
        float a=smoothstep(.0,w,f)*(1.-smoothstep(.40,.40+w,f));float b=smoothstep(.62,.62+w,f)*(1.-smoothstep(.69,.69+w,f));
        diffuseColor.rgb=mix(S(vec3(.97,.94,.90)),S(vec3(.76,.05,.09)),max(a,b));`,
    }
  );
  const o = new THREE.Group();
  o.add(mesh(g, mat), ...ends.map((e) => mesh(e, new THREE.MeshStandardMaterial({ color: lin(0.95, 0.92, 0.88), roughness: 0.2 }))));
  return o;
}

function linen(w, h) {
  const g = new THREE.PlaneGeometry(w, h, 150, 110).rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i),
      u = x / w + 0.5,
      v = z / h + 0.5;
    let y = 0.045;
    y += 0.085 * Math.pow(Math.max(0, Math.sin(x * 1.5 + z * 0.8 + Math.sin(z * 1.1) * 0.7)), 3);
    y += 0.12 * Math.pow(Math.max(0, Math.sin(x * 0.55 - z * 1.25 + 1.3 + Math.sin(x * 0.7) * 0.5)), 8);
    y += 0.012 * Math.sin(x * 6 + z * 2) * Math.sin(z * 5);
    const e = Math.min(u, 1 - u, v, 1 - v);
    y = y * Math.min(1, e * 9 + 0.25) + (e < 0.02 ? 0.012 : 0);
    p.setXYZ(i, x + 0.09 * Math.sin(z * 1.4) + 0.05 * Math.sin(z * 4), y, z + 0.1 * Math.sin(x * 1.2 + 1) + 0.04 * Math.sin(x * 5));
  }
  g.computeVertexNormals();
  return mesh(
    g,
    surf(
      { color: lin(0.88, 0.84, 0.76), roughness: 0.95, side: THREE.DoubleSide },
      {
        color: `vec2 c=vU*vec2(${(w * 34).toFixed(1)},${(h * 34).toFixed(1)});float aa=clamp(1.2-fwidth(c.x)*1.1,0.,1.);
          float wv=sin(c.x*3.14159)*sin(c.y*3.14159);diffuseColor.rgb*=1.-.13*aa+.17*wv*aa;diffuseColor.rgb*=.9+.2*vn(vec2(c.x*.5,c.y*.04))*vn(vec2(c.x*.04,c.y*.5))*2.;
          float d=min(vU.x,1.-vU.x)*${w.toFixed(2)};float st=step(.34,d)*step(d,.56)+step(.64,d)*step(d,.70)+step(.20,d)*step(d,.26);
          float e2=min(vU.y,1.-vU.y)*${h.toFixed(2)};st=max(st,step(.34,e2)*step(e2,.56)+step(.64,e2)*step(e2,.70)+step(.20,e2)*step(e2,.26));
          diffuseColor.rgb=mix(diffuseColor.rgb,S(vec3(.60,.12,.13))*(.86+.2*wv*aa),clamp(st,0.,1.)*.92);`,
        normal: `vec2 c=vU*vec2(${(w * 34).toFixed(1)},${(h * 34).toFixed(1)})*3.14159;float aa=clamp(1.2-fwidth(c.x)*.35,0.,1.);wn=normalize(wn+vec3(cos(c.x)*sin(c.y),0.,cos(c.y)*sin(c.x))*.22*aa);`,
      }
    )
  );
}

function spoon() {
  const h = lathe([[0, 0], [0.085, 0.02], [0.11, 0.12], [0.085, 1.4], [0.075, 2.6], [0.1, 3.15], [0.05, 3.3], [0, 3.32]], 20).rotateX(Math.PI / 2);
  const b = new THREE.SphereGeometry(1, 36, 24);
  const p = b.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    if (y > 0) y = Math.min(y * 0.6, 0.62 - y * 0.95); // scooped out
    p.setXYZ(i, x * 0.42, y * 0.2, z * 0.6 - 0.45);
  }
  b.computeVertexNormals();
  h.scale(1, 0.8, 1);
  const o = new THREE.Group(),
    m = surf(
      { color: lin(0.75, 0.55, 0.35), roughness: 0.55, side: THREE.DoubleSide },
      { color: 'float g=fbm(vec2(vO.x*22.+vO.y*9.,vO.z*1.6));diffuseColor.rgb*=.72+.55*g;diffuseColor.rgb*=.92+.14*vn(vec2(vO.x*120.,vO.z*5.));' }
    );
  o.add(mesh(h, m), mesh(b, m));
  return o;
}

function fairyLights(scene, r, path) {
  const c = new THREE.CatmullRomCurve3(path.map(([x, z], i) => V(x, 0.035 + (i % 3 === 0 ? 0.1 : 0.02), z)), false, 'catmullrom', 0.6);
  scene.add(mesh(new THREE.TubeGeometry(c, 420, 0.011, 5), new THREE.MeshStandardMaterial({ color: lin(0.8, 0.45, 0.26), metalness: 1, roughness: 0.35, envMapIntensity: 1.6 })));
  const n = Math.round(c.getLength() / 0.78);
  const uT = { value: 0 };
  const seat = [];
  for (let i = 0; i < n; i++) {
    const p = c.getPointAt((i + 0.5) / n);
    p.y += 0.055;
    seat.push([p, r()]);
  }
  const bulb = new THREE.InstancedMesh(new THREE.SphereGeometry(0.052, 14, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 3.3, 1.5) }), n);
  // light pooled on the table + a small halo, one additive quad each
  const qg = new THREE.InstancedBufferGeometry();
  const pl = new THREE.PlaneGeometry(1, 1);
  qg.index = pl.index;
  qg.setAttribute('position', pl.attributes.position);
  qg.setAttribute('seat', new THREE.InstancedBufferAttribute(new Float32Array(seat.flatMap(([p, k]) => [p.x, p.y, p.z, k])), 4));
  qg.instanceCount = n;
  const glow = new THREE.Mesh(
    qg,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { t: uT },
      vertexShader: `attribute vec4 seat;uniform float t;varying vec2 p;varying float k;
        void main(){p=position.xy*1.444;k=.76+.17*sin(t*(.6+seat.w*1.1)+seat.w*40.)+.09*sin(t*(2.1+seat.w*2.7)+seat.w*90.);
        vec4 m=modelViewMatrix*vec4(seat.xyz,1.);m.xy+=position.xy*1.66;m.z+=.1;gl_Position=projectionMatrix*m;}`,
      fragmentShader: `varying vec2 p;varying float k;void main(){float d=length(p);if(d>.722)discard;
        float f=(1.-d);vec3 c=vec3(1.,.52,.18)*(max(0.,pow(f,2.6)*.30-.0107)+pow(f,9.)*1.1)*k;gl_FragColor=vec4(c,1.);}`,
    })
  );
  glow.frustumCulled = false;
  glow.renderOrder = 2;
  Q.identity();
  seat.forEach(([p], i) => bulb.setMatrixAt(i, M4.compose(p, Q, V(1, 1.15, 1))));
  scene.add(bulb);
  return { mesh: glow, tick: (t) => (uT.value = t) };
}

/* arrangement --------------------------------------------------------- */
export async function buildProps(scene, { lowPower, rest }) {
  const r = seeded(20261221);
  const needles = needleGeo();
  const sprig = async (...a) => {
    const g = new Greenery(r);
    g.twig(...a);
    g.build(scene, needles);
    await rest();
  };
  await sprig(V(-9.3, 0.1, -2.1), V(0.42, 0.06, -0.62), 3.6, 0.05);
  await sprig(V(-9.6, 0.1, -4.9), V(1, 0.05, 0.02), 4.3, 0.055);
  await sprig(V(9.9, 0.1, 4.7), V(-0.9, 0.05, -0.2), 3.3, 0.05);
  await sprig(V(9.8, 0.1, 5.6), V(-0.35, 0.05, -1), 3.4, 0.05);
  if (!lowPower) {
    await sprig(V(-7.2, 0.1, -5.9), V(0.9, 0.04, 0.12), 3.8, 0.05);
    await sprig(V(-10.4, 0.1, -0.4), V(0.35, 0.05, -0.8), 2.8, 0.045);
  }
  berries(scene, r, [[-6.75, -4.35, 7, 0.4], [-7.7, -2.55, 6, 0.36], [7.35, 4.5, 7, 0.42], [-4.4, -4.95, 4, 0.25]]);

  const place = (o, x, z, ry = 0, s = 1, y = 0) => {
    o.position.set(x, y, z);
    o.rotation.y = ry;
    o.scale.setScalar(s);
    scene.add(o);
    return o;
  };
  await rest();
  const cone = pinecone(r);
  cone.rotation.set(1.28, 0, 0.5);
  cone.position.set(-8.35, 0.34, -3.75);
  cone.scale.setScalar(1.15);
  scene.add(cone);
  const cone2 = pinecone(r);
  cone2.rotation.set(1.35, 0, -1.9);
  cone2.position.set(8.6, 0.3, 3.1);
  cone2.scale.setScalar(0.95);
  scene.add(cone2);

  const bark = barkMat();
  [[-7.55, 3.05, 1.12, 2.2], [-7.4, 3.5, 1.28, 2.4], [-7.62, 3.3, 0.94, 2.1]].forEach(([x, z, a, l], i) =>
    place(mesh(cinnamon(r, l), bark), x, z, a, 1, i === 2 ? 0.42 : 0.16)
  );
  const [pod, seed] = anise();
  const podM = surf(
    { color: lin(0.42, 0.21, 0.115), roughness: 0.68, side: THREE.DoubleSide },
    { color: 'diffuseColor.rgb*=.6+.7*fbm3(vO.xz*14.);if(!gl_FrontFacing)diffuseColor.rgb*=1.25;' }
  );
  const seedM = new THREE.MeshStandardMaterial({ color: lin(0.45, 0.19, 0.08), roughness: 0.14, envMapIntensity: 1.3 });
  for (const [x, z, a, s] of [[-6.55, 2.25, 0.3, 1.25], [-8.3, 1.75, 1.1, 1.05], [7.15, -1.05, 0.8, 1.1]]) {
    const o = new THREE.Group();
    o.add(mesh(pod, podM), mesh(seed, seedM));
    place(o, x, z, a, s, 0.02);
  }

  await rest();
  const star = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2,
      R = i % 2 ? 0.44 : 0.98;
    star.push([Math.cos(a) * R, Math.sin(a) * R]);
  }
  place(cutter(star), 7.5, 0.75, 0.35, 1);
  const tree = [[0, -1.15], [0.5, -0.45], [0.27, -0.4], [0.74, 0.22], [0.42, 0.26], [0.95, 0.9], [0.2, 0.9], [0.2, 1.2], [-0.2, 1.2], [-0.2, 0.9], [-0.95, 0.9], [-0.42, 0.26], [-0.74, 0.22], [-0.27, -0.4], [-0.5, -0.45]];
  place(cutter(tree, 0.55), -7.45, 0.25, -0.4, 1.02);
  bowl(scene, r, 7.95, -3.35, 1.18);

  await rest();
  const cloth = linen(6.4, 4.6);
  place(cloth, 9.0, 3.4, -0.42);
  place(candyCane(), 7.0, 2.75, 0.62, 1, 0.24);
  place(candyCane(), 7.55, 3.05, -2.35, 0.94, 0.36);
  place(spoon(), -6.9, 5.1, -1.2, 1.05, 0.22);

  const glow = fairyLights(scene, r, [
    [-12, 4.6], [-10.2, 3.9], [-8.9, 4.9], [-7.6, 4.35], [-6.7, 1.3], [-6.35, -0.6], [-6.9, -1.6], [-6.3, -3.3], [-5.6, -4.75], [-3.7, -5.1],
    [-1.6, -4.8], [0.6, -5.2], [2.9, -4.8], [4.9, -5.15], [6.3, -4.9], [6.35, -2.6], [6.25, -0.6], [8.9, -0.9], [9.4, 0.9], [11.6, 1.2],
  ]);
  return glow;
}
