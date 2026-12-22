// The stage: renderer, window light, the painted board, the cookie itself and the camera.
import * as THREE from 'three';
import { bake, caughtUp } from './gpu.js';
import { surf } from './surf.js';
import { field, hand, FIELD_GLSL, HAND_GLSL, MAT_Y, TOP_Y, SPAN, SUN } from './field.js';
import { buildKitchen } from './kitchen.js';
import { distField, resample } from './design.js';

const clamp = THREE.MathUtils.clamp;

/* ------------------------------------------------------------------ light */

function bakeryEnvironment() {
  // What shiny things in the room get to reflect.
  const s = new THREE.Scene();
  const lit = (r, g, b, k) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r * k, g * k, b * k), side: THREE.DoubleSide });
  const room = new THREE.Mesh(
    new THREE.SphereGeometry(40, 32, 20),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 p;void main(){
        vec3 floorC=vec3(.10,.062,.038),wall=vec3(.42,.34,.27),ceil=vec3(.62,.56,.50);
        vec3 c=mix(floorC,wall,smoothstep(-.25,.12,p.y));c=mix(c,ceil,smoothstep(.25,.95,p.y));
        float w=max(0.,dot(p,normalize(vec3(-.62,.5,-.6))));c+=vec3(.85,.92,1.)*pow(w,5.)*.55;
        vec2 sk=p.xz/max(p.y,.05)-vec2(-.16,-.50);
        c+=vec3(.95,.98,1.)*3.4*step(.05,p.y)*smoothstep(.40,.27,abs(sk.x))*smoothstep(.20,.10,abs(sk.y))*(.25+.75*smoothstep(.010,.024,abs(sk.x)));
        c+=vec3(1.,.66,.36)*pow(max(0.,dot(p,normalize(vec3(.8,.35,.45)))),4.)*.35;
        gl_FragColor=vec4(c,1.);}`,
    })
  );
  s.add(room);
  // The window: six panes, so glossy icing picks up a real window glint.
  const win = new THREE.Group();
  const pane = new THREE.PlaneGeometry(4.6, 5);
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 2; j++) {
      const m = new THREE.Mesh(pane, lit(0.93, 0.97, 1, j ? 15 : 11));
      m.position.set((i - 1) * 5.3, (j - 0.5) * 5.8, 0);
      win.add(m);
    }
  win.position.set(-15, 15.5, -14);
  win.lookAt(0, 0, 0);
  s.add(win);
  const lamp = (x, y, z, r, k) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), lit(1, 0.72, 0.42, k));
    m.position.set(x, y, z);
    s.add(m);
  };
  lamp(13, 11, 9, 1.7, 16);
  lamp(16, 13, -7, 1.3, 14);
  return s;
}

/* ---------------------------------------------------------------- painting */

// The kitchen, cookie and icing are painted into a picture that is kept between frames, together with
// how far away every pixel is. A normal frame shows that picture, drapes the hand's shadow over whatever
// is really there, lets the fairy lights flicker and draws the tool in front. Piping repaints just the
// patch that changed; only a moving camera repaints everything.
function painting() {
  const q = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      depthFunc: THREE.AlwaysDepth,
      toneMapped: false,
      uniforms: { tB: { value: null }, tD: { value: null }, uInv: { value: new THREE.Matrix4() }, ...hand },
      vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `varying vec2 u;uniform sampler2D tB;uniform highp sampler2D tD;uniform mat4 uInv;${HAND_GLSL}
        void main(){vec3 c=texture2D(tB,u).rgb;float z=texture2D(tD,u).r;
        vec4 w=uInv*vec4(vec3(u,z)*2.-1.,1.);
        c*=mix(vec3(.60,.60,.62),vec3(1.),handShade(w.xyz/w.w));
        // lens falloff, warm at the edges
        vec2 e=(u-vec2(.5,.54))/vec2(1.2,1.05);c=mix(c,vec3(.055,.024,.008),.55*clamp((length(e)-.52)/.48,0.,1.));gl_FragColor=vec4(c,1.);gl_FragDepth=z;}`,
    })
  );
  q.frustumCulled = false;
  q.renderOrder = -100;
  return q;
}
function canvasTarget() {
  const rt = new THREE.WebGLRenderTarget(4, 4, { samples: 4, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) });
  rt.texture.colorSpace = THREE.SRGBColorSpace;
  rt.texture.internalFormat = 'RGBA8';
  rt.isXRRenderTarget = true; // three's way of saying: finished colours, exactly as on screen
  return rt;
}

/* ----------------------------------------------------------------- cookie */

const TONES = {
  sugar: { pale: [0.925, 0.775, 0.535], mid: [0.875, 0.665, 0.395], edge: [0.66, 0.385, 0.165], dark: [0.42, 0.21, 0.08] },
  ginger: { pale: [0.585, 0.345, 0.185], mid: [0.5, 0.28, 0.145], edge: [0.335, 0.165, 0.08], dark: [0.19, 0.085, 0.04] },
};

const DOUGH = /* glsl */ `
uniform sampler2D dist;uniform vec3 pale,mid,edge,dark;uniform float seed;
float D(vec2 p){return texture(dist,(p+4.3)/8.6).r;}
float pits(vec2 p){vec2 v=voro(p*9.);float a=smoothstep(.26,.02,v.x)*step(.56,h21(floor(p*9.)+.5));
  vec2 w=voro(p*23.+4.);return a+smoothstep(.30,.05,w.x)*.45*step(.45,vn(p*5.));}
float cracks(vec2 p){vec2 q=p+vec2(fbm3(p*3.),fbm3(p*3.+9.))*.5;vec2 v=voro(q*1.35);
  return smoothstep(.045,.0,v.y-v.x)*smoothstep(.60,.80,fbm3(p*1.1+20.));}
float hgt(vec2 p){float d=D(p);vec2 s=p+seed;
  float h=fbm(s*1.3)*.055+fbm(s*7.)*.020+vn(s*34.)*.0045+vn(s*78.)*.0028;
  h-=pits(s)*.0125;h-=cracks(s)*.016;h-=.055*exp(-d*11.);return h;}
`;

export function cookieLoft(design) {
  // Flat top plus a hand-rolled edge: every outline is swept through a soft shoulder profile.
  const P = [];
  const R = 0.105,
    RV = 0.125,
    steps = 9;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 0.5;
    P.push([R * Math.sin(a), TOP_Y - RV * (1 - Math.cos(a)), Math.sin(a), Math.cos(a)]);
  }
  P.push([R * 1.02, TOP_Y - 0.17, 1, 0], [R * 0.86, MAT_Y + 0.025, 0.9, -0.4], [R * 0.6, MAT_Y, 0.4, -0.9]);
  const pos = [],
    nor = [],
    uv = [],
    idx = [];
  const put = (x, y, z, nx, ny, nz) => {
    pos.push(x, y, z);
    nor.push(nx, ny, nz);
    uv.push((x + SPAN / 2) / SPAN, (z + SPAN / 2) / SPAN);
    return pos.length / 3 - 1;
  };
  const prep = (loop) => {
    const l = resample([...loop, loop[0]], 0.035);
    if (Math.hypot(l[0][0] - l.at(-1)[0], l[0][1] - l.at(-1)[1]) < 0.02) l.pop();
    let s = l;
    for (let k = 0; k < 6; k++)
      s = s.map((p, i) => {
        const a = s[(i + s.length - 1) % s.length],
          b = s[(i + 1) % s.length];
        return [(a[0] + 2 * p[0] + b[0]) / 4, (a[1] + 2 * p[1] + b[1]) / 4];
      });
    return s;
  };
  const wall = (l, sign) => {
    const n = l.length;
    let nn = l.map((_, i) => {
      const a = l[(i + n - 1) % n],
        b = l[(i + 1) % n];
      const dx = b[0] - a[0],
        dz = b[1] - a[1],
        k = Math.hypot(dx, dz) || 1;
      return [(dz / k) * sign, (-dx / k) * sign];
    });
    for (let k = 0; k < 3; k++)
      nn = nn.map((v, i) => {
        const a = nn[(i + n - 1) % n],
          b = nn[(i + 1) % n];
        const x = a[0] + 2 * v[0] + b[0],
          y = a[1] + 2 * v[1] + b[1],
          q = Math.hypot(x, y) || 1;
        return [x / q, y / q];
      });
    const base = pos.length / 3;
    for (let i = 0; i < n; i++) {
      const [x, z] = l[i];
      const wob = 1 + 0.1 * Math.sin(x * 1.9 + z * 1.2) + 0.07 * Math.sin(z * 3.1 - x * 1.6);
      for (const [o, y, no, ny] of P)
        put(l[i][0] + nn[i][0] * o * wob, y, l[i][1] + nn[i][1] * o * wob, nn[i][0] * no, ny, nn[i][1] * no);
    }
    const m = P.length;
    for (let i = 0; i < n; i++)
      for (let j = 0; j < m - 1; j++) {
        const a = base + i * m + j,
          b = base + ((i + 1) % n) * m + j;
        if (sign > 0) idx.push(a, b, a + 1, b, b + 1, a + 1);
        else idx.push(a, a + 1, b, b, a + 1, b + 1);
      }
  };
  const inside = (p, l) => {
    let s = false;
    for (let i = 0, j = l.length - 1; i < l.length; j = i++)
      if (l[i][1] > p[1] !== l[j][1] > p[1] && p[0] < ((l[j][0] - l[i][0]) * (p[1] - l[i][1])) / (l[j][1] - l[i][1]) + l[i][0]) s = !s;
    return s;
  };
  for (const outer of design.outers) {
    const o = prep(outer);
    const hs = design.holes.filter((h) => inside(h[0], outer)).map(prep);
    wall(o, orient(o));
    for (const h of hs) wall(h, -orient(h));
    const shape = new THREE.Shape(o.map(([x, z]) => new THREE.Vector2(x, z)));
    for (const h of hs) shape.holes.push(new THREE.Path(h.map(([x, z]) => new THREE.Vector2(x, z))));
    const g = new THREE.ShapeGeometry(shape, 1);
    const gp = g.attributes.position,
      gi = g.index.array,
      b = pos.length / 3;
    for (let i = 0; i < gp.count; i++) put(gp.getX(i), TOP_Y, gp.getY(i), 0, 1, 0);
    for (let i = 0; i < gi.length; i += 3) {
      const [a, c, d] = [gi[i], gi[i + 1], gi[i + 2]];
      const cr = (gp.getX(c) - gp.getX(a)) * (gp.getY(d) - gp.getY(a)) - (gp.getY(c) - gp.getY(a)) * (gp.getX(d) - gp.getX(a));
      cr > 0 ? idx.push(b + a, b + d, b + c) : idx.push(b + a, b + c, b + d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}
// +1 when (dz,-dx) points out of the enclosed area
function orient(l) {
  let a = 0;
  for (let i = 0, j = l.length - 1; i < l.length; j = i++) a += l[j][0] * l[i][1] - l[i][0] * l[j][1];
  return a > 0 ? 1 : -1;
}

/* ------------------------------------------------------------------ world */

export class World {
  constructor(canvas) {
    this.canvas = canvas;
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: !!window.__HQ, powerPreference: 'high-performance' }));
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.0;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.shadowMap.autoUpdate = false;
    this.shadowDirty = true;
    this.shadowAge = 0;
    this.gl = r.getContext();
    this.lowPower = !window.__HQ && /SwiftShader|llvmpipe|Mali-4|Adreno \(TM\) [345]/i.test(this.gpuName());
    this.dprCap = Math.min(window.devicePixelRatio || 1, 2);
    this.ratio = this.dprCap;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x140c08);
    this.camera = new THREE.PerspectiveCamera(28, 1, 1, 80);
    this.zoom = 1;
    this.pan = new THREE.Vector3();
    this.shot = 'work';
    this.cam = { tilt: 0.24, yaw: 0, dist: 18, tx: 0, tz: 0, sx: 0, sy: 0, fov: 28 };
    this.goal = { ...this.cam };
    this.bounds = { w: 5, h: 5, cx: 0, cy: 0 };
    this.stats = [];
    this.lastAdapt = 0;
    this.front = new THREE.Group(); // what moves with the hand
    this.back = new THREE.Group(); // what gets painted once
    this.quad = painting();
    const under = new THREE.Group(); // three sorts by group first: this one goes before the tools
    under.renderOrder = -1000;
    under.add(this.quad);
    this.scene.add(under, this.front, this.back);
    this.fine = canvasTarget();
    this.quick = canvasTarget(); // smaller, only while the camera travels on slow machines
    this.quickK = 0.35;
    this.stale = true;
    this.patch = null; // world rectangle to repaint
    this.wetUntil = -1;
    this.strip = 0;
  }
  gpuName() {
    const e = this.gl.getExtension('WEBGL_debug_renderer_info');
    return String((e && this.gl.getParameter(e.UNMASKED_RENDERER_WEBGL)) || '');
  }
  async init(progress = () => {}) {
    this.renderer.debug.checkShaderErrors = !!window.__HQ; // asking for errors makes the page wait for the compiler
    const r = this.renderer,
      scene = this.scene;
    // about 45 small jobs; after each one the screen gets a turn
    let jobs = 0;
    const breathe = async () => {
      await caughtUp(this.gl);
      progress(0.1 + 0.5 * Math.min(1, ++jobs / 45), jobs < 30 ? 'Rolling out the mat' : 'Hanging the lights');
    };
    progress(0.04, 'Warming up the kitchen');
    const pm = new THREE.PMREMGenerator(r);
    this.env = scene.environment = pm.fromScene(bakeryEnvironment(), 0.012).texture;
    pm.dispose();
    await breathe();
    scene.environmentIntensity = 0.62;

    const sun = (this.sun = new THREE.DirectionalLight(0xfff0dc, 3.1));
    sun.position.copy(SUN).multiplyScalar(18);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera;
    sc.left = -9;
    sc.right = 9;
    sc.top = 7;
    sc.bottom = -7;
    sc.near = 4;
    sc.far = 32;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.022;
    sun.shadow.radius = 3.2;
    scene.add(sun, sun.target);
    this.q = this.lowPower ? 0.5 : 1;
    const kitchen = new THREE.Group();
    this.back.add(kitchen);
    const { glow, things } = await buildKitchen(r, kitchen, { q: this.q, lowPower: this.lowPower, rest: breathe });
    this.things = things;
    this.twinkle = glow.tick;
    const lights = new THREE.Group(); // after the painting, before the tools
    lights.renderOrder = -900;
    lights.add(glow.mesh);
    this.front.add(lights);
    this.cookieGroup = new THREE.Group();
    scene.add(this.cookieGroup);
    this.distData = new Uint16Array(768 * 768);
    this.distTex = new THREE.DataTexture(this.distData, 768, 768, THREE.RedFormat, THREE.HalfFloatType);
    this.distTex.minFilter = this.distTex.magFilter = THREE.LinearFilter;
  }
  setCookie(design, dough = 'sugar') {
    if (this.design === design && this.dough === dough) return;
    this.design = design;
    this.dough = dough;
    const d = distField(design.cookieMask),
      out = this.distData,
      toH = THREE.DataUtils.toHalfFloat,
      cell = SPAN / 768;
    for (let i = 0; i < d.length; i++) out[i] = d[i] ? toH(Math.min(1.5, d[i] * cell)) : 0;
    this.distTex.needsUpdate = true;
    const c3 = (a) => ({ value: new THREE.Vector3(...a.map((v) => Math.pow(v, 2.2))) });
    const T = TONES[dough];
    const uniforms = { dist: { value: this.distTex }, pale: c3(T.pale), mid: c3(T.mid), edge: c3(T.edge), dark: c3(T.dark), seed: { value: design.id.length * 3.7 } };
    const px = 2048 * this.q;
    // the noisy part is worked out once (relief, pits, cracks, distance to the edge); colour and normals reuse it
    const form = bake(this.renderer, { w: px, float: true, uniforms, body: `${DOUGH}void main(){vec2 p=(u-.5)*8.6,s=p+seed;o=vec4(hgt(p),pits(s),cracks(s),D(p));}` });
    const from = { ...uniforms, F: { value: form } };
    const map = bake(this.renderer, {
      w: px,
      srgb: true,
      uniforms: from,
      body: `uniform sampler2D F;uniform vec3 pale,mid,edge,dark;uniform float seed;void main(){vec2 p=(u-.5)*8.6,s=p+seed;
        vec4 f=texture(F,u);float d=f.a+(fbm(s*2.2)-.5)*.34+(fbm(s*7.)-.5)*.09;
        vec3 c=mix(edge,mid,smoothstep(-.03,.17,d));c=mix(c,pale,smoothstep(.12,.72,d));
        c=mix(c,dark,.55*smoothstep(.035,-.13,d));
        float b=fbm(s*1.7+40.);c=mix(c,mid,smoothstep(.5,.75,b)*.5);
        c=mix(c,edge,smoothstep(.66,.86,vn(s*13.)*.6+vn(s*27.)*.4)*.34);
        c*=.93+.14*vn(s*48.);
        float gr=step(.985,h21(floor(s*62.)));c=mix(c,vec3(.95,.88,.74),gr*.45);
        c*=1.-f.g*.34;c*=1.-f.b*.42;o=vec4(c,1.);}`,
    });
    const nrm = bake(this.renderer, {
      w: px,
      uniforms: from,
      body: `uniform sampler2D F;uniform float seed;void main(){float e=.0075,k=e/8.6;float a=texture(F,u).r;
        vec2 g=vec2(texture(F,u+vec2(k,0)).r-a,texture(F,u+vec2(0,k)).r-a)/e;
        float gr=step(.985,h21(floor(((u-.5)*8.6+seed)*62.)));
        o=vec4(clamp(-g*.5+.5,0.,1.),.80-.45*gr,1.);}`,
    });
    form.free();
    const geo = cookieLoft(design);
    const u = (this.cookieU ??= { tN: { value: null }, cE: { value: null }, cM: { value: null }, cD: { value: null } });
    u.tN.value = nrm;
    u.cE.value = uniforms.edge.value;
    u.cM.value = uniforms.mid.value;
    u.cD.value = uniforms.dark.value;
    // one material for every cookie, so choosing another never recompiles a shader
    const mat = (this.cookieMat ??= surf(
      { map, roughness: 1, envMapIntensity: 0.62 },
      {
        uniforms: { ...field, ...u },
        pars: `uniform sampler2D tN;uniform vec3 cE,cM,cD;${FIELD_GLSL}
          vec4 tn;float side;
          float n3(vec3 p){return mix(vn(p.xy+p.z*1.7),vn(p.zy+p.x*2.3+9.),.5);}`,
        color: `tn=texture2D(tN,vMapUv);side=smoothstep(.02,.20,${TOP_Y.toFixed(2)}-vW.y);
          {vec3 s=mix(cM,cE,.35+.65*n3(vW*vec3(9.,16.,9.)));s=mix(s,cD,.5*smoothstep(.16,.0,vW.y-${MAT_Y.toFixed(2)}));
           s*=1.-.35*smoothstep(.62,.85,n3(vW*vec3(26.,38.,26.)));diffuseColor.rgb=mix(diffuseColor.rgb,s,side);}`,
        rough: 'roughnessFactor=mix(tn.b,.86,side);',
        normal: `vec2 g=(tn.rg*2.-1.)*(1.-side);
          vec3 b=vec3(n3(vW*24.),n3(vW.yzx*24.+5.),n3(vW.zxy*24.+9.))-.5;
          wn=normalize(wn+vec3(g.x,0.,g.y)*1.15+b*.7*side);`,
        sun: `{float s=iShadow(vec3(vW.x,0.,vW.z));gSun=mix(vec3(mix(.10,1.,s)),vec3(1.),side);}`,
        ao: 'ao=mix(iAO(vec3(vW.x,0.,vW.z)),mix(.45,1.,smoothstep(.0,.2,vW.y-.12)),side);',
      }
    ));
    const oldMap = mat.map;
    mat.map = map;
    const old = this.cookie;
    this.cookie = new THREE.Mesh(geo, mat);
    this.cookie.castShadow = this.cookie.receiveShadow = true;
    this.cookie.renderOrder = -4;
    this.cookieGroup.add(this.cookie);
    if (old) {
      this.cookieGroup.remove(old);
      old.geometry.dispose();
      oldMap.free();
      old.userData.nrm.free();
    }
    this.cookie.userData.nrm = nrm;
    this.bounds = design.bounds;
    this.markShadow();
    this.repaint();
  }

  /* camera ------------------------------------------------------------ */
  aim(shot, snap = false) {
    this.shot = shot;
    this.zoom = 1;
    this.pan.set(0, 0, 0);
    this.retarget();
    if (snap) Object.assign(this.cam, this.goal);
  }
  retarget() {
    const b = this.bounds,
      a = this.camera.aspect,
      g = this.goal,
      t0 = Math.tan(THREE.MathUtils.degToRad(14)),
      t = 2 * t0;
    g.fov = 28;
    if (this.shot === 'hero') {
      // exactly where the opening picture was taken from, cropped the way the page crops it,
      // so the picture can turn into the real thing without anything jumping
      const wide = a > 21 / 20;
      g.tilt = wide ? 0.86 : 0.7;
      g.yaw = wide ? -0.2 : 0;
      g.dist = wide ? 19.6 : 34;
      g.sx = wide ? 0.2 : 0;
      g.sy = wide ? 0.115 : 0.235;
      g.fov = 2 * THREE.MathUtils.radToDeg(Math.atan(t0 * Math.min(1, a ? (wide ? 16 / 9 : 1640 / 2250) / a : 1)));
      g.tx = g.tz = 0;
      return;
    } else {
      const dock = this.compact ? 5 : 1.75;
      g.tilt = 0.25;
      g.yaw = 0;
      g.dist = Math.max((b.h * 1.42 + dock) / t, (b.w * 1.06 + (this.compact ? 0.4 : 6)) / (t * a), 10);
      g.sx = 0;
      g.sy = this.compact ? 0.075 : 0.045;
    }
    g.tx = b.cx;
    g.tz = b.cy;
  }
  applyCamera(dt, snap = false) {
    const c = this.cam,
      g = this.goal;
    const k = snap ? 1 : 1 - Math.exp(-dt * (this.shot === 'hero' ? 4.2 : 5.5));
    const zk = snap ? 1 : 1 - Math.exp(-dt * 16);
    c.tilt += (g.tilt - c.tilt) * k;
    c.yaw += (g.yaw - c.yaw) * k;
    c.sx += (g.sx - c.sx) * k;
    c.sy += (g.sy - c.sy) * k;
    c.fov += (g.fov - c.fov) * k;
    const settled = Math.abs(g.tilt - c.tilt) < 0.02;
    const kk = settled ? zk : k;
    c.dist += (g.dist / this.zoom - c.dist) * kk;
    c.tx += (g.tx + this.pan.x - c.tx) * kk;
    c.tz += (g.tz + this.pan.z - c.tz) * kk;
    // arrive, instead of creeping up on the target and repainting everything for another second
    if (!snap && !this.moving) Object.assign(c, g, { dist: g.dist / this.zoom, tx: g.tx + this.pan.x, tz: g.tz + this.pan.z });
    const { tilt, yaw } = c;
    const cam = this.camera,
      s = Math.sin(tilt) * c.dist;
    cam.position.set(c.tx + Math.sin(yaw) * s, TOP_Y + Math.cos(tilt) * c.dist, c.tz + Math.cos(yaw) * s);
    cam.lookAt(c.tx, TOP_Y, c.tz);
    // off-centre framing without skewing perspective toward the edges
    const p = cam.projectionMatrix;
    cam.fov = c.fov;
    cam.updateProjectionMatrix();
    p.elements[8] = -c.sx * 2;
    p.elements[9] = -c.sy * 2;
    cam.projectionMatrixInverse.copy(p).invert();
    cam.updateMatrixWorld();
  }

  /** Is the camera still travelling? The last fraction of a pixel does not count. */
  get moving() {
    const c = this.cam,
      g = this.goal;
    return Math.abs(g.dist / this.zoom - c.dist) > 0.02 || Math.abs(g.tx + this.pan.x - c.tx) + Math.abs(g.tz + this.pan.z - c.tz) > 0.006 || Math.abs(g.sx - c.sx) + Math.abs(g.sy - c.sy) + Math.abs(g.tilt - c.tilt) + Math.abs(g.yaw - c.yaw) + Math.abs(g.fov - c.fov) * 0.05 > 0.002;
  }

  /* sizing ------------------------------------------------------------ */
  maxRatio(w = this.width, h = this.height) {
    const budget = this.lowPower ? 1.1e6 : 3.2e6;
    return clamp(Math.sqrt(budget / Math.max(1, w * h)), Math.min(1, this.dprCap), this.dprCap);
  }
  resize(w, h, force) {
    if (!force && w === this.width && h === this.height) return;
    this.width = w;
    this.height = h;
    this.compact = w < 820;
    this.repaint();
    this.ratio = this.maxRatio(w, h);
    this.wantRatio = 0;
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.rect = null;
    this.retarget();
  }
  /** Keep the hand smooth first: trade resolution for frame rate if this machine is struggling. */
  sync(ms) {
    // with nothing being drawn, frame spacing is simply the display's refresh
    const s = (this.beats ??= []);
    if (s.length < 90 && ms < 40 && s.push(ms) > 20) this.beat = s.slice().sort((a, b) => a - b)[s.length >> 1];
  }
  pace(ms, busyMs) {
    if (ms > 200) return;
    const s = this.stats;
    s.push(ms);
    if (s.length < 30) return;
    const v = s.slice().sort((a, b) => a - b),
      med = v[15],
      slow = v[24],
      beat = clamp(this.beat || 16.7, 7, 17);
    s.length = 0;
    // One slow second can be anything; two in a row is this machine. Stepping back up is allowed once,
    // so the picture settles instead of hunting up and down.
    const now = performance.now(),
      behind = busyMs < med * 0.65 && slow > beat * 1.45;
    this.behind = behind ? (this.behind || 0) + 1 : 0;
    if (this.behind >= 2 && this.ratio > this.floor) {
      this.ceiling = this.ratio * 0.97;
      this.wantRatio = this.ratio * (slow > beat * 2.2 ? 0.75 : 0.87);
      this.lastAdapt = now;
      this.behind = 0;
    } else if (!this.raised && slow < beat * 1.15 && this.ratio < Math.min(this.ceiling || 9, this.maxRatio()) - 0.04 && now - this.lastAdapt > 12000) {
      this.raised = true;
      this.wantRatio = Math.min(this.ratio * 1.1, this.ceiling || 9);
      this.lastAdapt = now;
    }
  }
  get floor() {
    return Math.min(0.85, this.dprCap);
  }
  /** Time real frames before play starts, and begin at a resolution this machine can hold. */
  /** The very first coat, a strip at a time, so the page keeps moving while it dries. */
  async firstCoat(step) {
    this.viewKey = '';
    this.applyCamera(0.016);
    const w = Math.round(this.canvas.width * this.quickK),
      h = Math.round(this.canvas.height * this.quickK),
      n = 8;
    this.quick.setSize(w, h);
    this.mapThings(this.quick);
    if (this.shadowDirty) ((this.renderer.shadowMap.needsUpdate = true), (this.shadowDirty = false));
    this.hold = true;
    for (let i = 0; i < n; i++) {
      const y = Math.floor((h * i) / n);
      this.paint(this.quick, [0, y, w, Math.floor((h * (i + 1)) / n) - y]);
      await caughtUp(this.gl);
      step?.((i + 1) / n);
    }
  }
  async calibrate(at, step) {
    const gl = this.gl,
      px = new Uint8Array(4),
      time = async (f) => {
        await caughtUp(gl); // start from an empty queue, so only this is measured
        const t = performance.now();
        f();
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        return performance.now() - t;
      };
    // a full coat, judged from three strips of the small target (which reads about twice the real cost)
    const w = this.quick.width,
      h = this.quick.height,
      band = Math.floor(h / 6);
    let part = 0;
    for (const k of [0.15, 0.4, 0.65]) part += await time(() => this.paint(this.quick, [0, Math.floor(h * k), w, band]));
    const full = (part * 2) / (this.quickK * this.quickK) / 2;
    step?.(0.5);
    // an ordinary frame: nothing to repaint, just the picture and the hand
    const live = () => this.render(0.016, 0, at);
    await time(live);
    const each = Math.min(await time(live), await time(live));
    this.hold = false;
    this.viewKey = '';
    this.cost = { live: each, full };
    this.stale = true;
    if (window.__HQ) return void (this.quickK = 1);
    const k = Math.min(1, Math.sqrt(7 / each), Math.sqrt(240 / full)),
      was = this.ratio;
    if (k < 0.97) this.setRatio(was * k);
    // sharpness has a floor, so judge the rest by the resolution we really ended up with
    const coat = full * (this.ratio / was) ** 2;
    this.quickK = clamp(Math.sqrt(12 / coat), 0.4, 1);
    this.canSwing = coat * this.quickK ** 2 < 40;
  }
  setRatio(v) {
    this.ratio = clamp(v, this.floor, this.maxRatio());
    this.renderer.setPixelRatio(this.ratio);
  }
  markShadow() {
    this.shadowDirty = true;
  }
  /** Silhouette of whatever is in the hand, seen from the window. */
  castHand(at, pose) {
    hand.uHandOn.value = at ? 1 : 0;
    if (!at) return;
    const r = this.renderer,
      s = this.scene;
    if (!this.hc) {
      const c = (this.hc = new THREE.OrthographicCamera(-3.1, 3.1, 3.1, -3.1, 1, 24));
      c.layers.set(1);
      this.hrt = new THREE.WebGLRenderTarget(512, 512, { depthBuffer: false, format: THREE.RedFormat, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
      this.white = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, depthTest: false });
      hand.uHand.value = this.hrt.texture;
      this.black = new THREE.Color(0);
    }
    const c = this.hc;
    c.position.set(at.x, at.y, at.z).addScaledVector(SUN, 12);
    c.lookAt(at.x, at.y, at.z);
    c.updateMatrixWorld();
    hand.uHandM.value.makeTranslation(0.5, 0.5, 0.5).scale(new THREE.Vector3(0.5, 0.5, 0.5)).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    // the outline only changes when the tool leans, squeezes or is swapped, not when it just travels
    if (pose && pose === this.pose) return;
    this.pose = pose;
    const bg = s.background;
    s.background = null;
    s.overrideMaterial = this.white;
    const a = r.getClearAlpha();
    r.getClearColor(this.black);
    r.setClearColor(0, 1);
    this.back.visible = this.quad.visible = false;
    r.setRenderTarget(this.hrt);
    r.render(s, c);
    r.setRenderTarget(null);
    r.setClearColor(this.black, a);
    s.overrideMaterial = null;
    s.background = bg;
  }
  /** Repaint everything next frame. */
  repaint() {
    this.stale = true;
  }
  /** Repaint one rectangle of the board next frame, given in world units. */
  touch(x0, z0, x1, z1) {
    const p = this.patch;
    if (!p) this.patch = [x0, z0, x1, z1];
    else ((p[0] = Math.min(p[0], x0)), (p[1] = Math.min(p[1], z0)), (p[2] = Math.max(p[2], x1)), (p[3] = Math.max(p[3], z1)));
  }
  /** World rectangle to pixels on a target, allowing for icing height and for shadows that reach out of it. */
  pixels([x0, z0, x1, z1], rt, pad = 0.26) {
    const v = (this.pv ??= new THREE.Vector3());
    let a = 1e9,
      b = 1e9,
      c = -1e9,
      d = -1e9;
    for (const x of [x0 - pad, x1 + pad])
      for (const z of [z0 - pad, z1 + pad])
        for (const y of [MAT_Y, TOP_Y + 0.25]) {
          v.set(x, y, z).project(this.camera);
          a = Math.min(a, v.x);
          b = Math.min(b, v.y);
          c = Math.max(c, v.x);
          d = Math.max(d, v.y);
        }
    const px = (n, w) => clamp(Math.round((n * 0.5 + 0.5) * w), 0, w);
    const X = px(a, rt.width),
      Y = px(b, rt.height);
    return [X, Y, px(c, rt.width) - X, px(d, rt.height) - Y];
  }
  /** Where each thing on the table sits on screen, so a small patch only draws what it can see. */
  mapThings(rt) {
    const v = (this.pv ??= new THREE.Vector3());
    for (const { box, rect } of this.things) {
      rect[0] = rect[1] = 1e9;
      rect[2] = rect[3] = -1e9;
      for (let i = 0; i < 8; i++) {
        v.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).project(this.camera);
        const x = (v.x * 0.5 + 0.5) * rt.width,
          y = (v.y * 0.5 + 0.5) * rt.height;
        rect[0] = Math.min(rect[0], x - 2);
        rect[1] = Math.min(rect[1], y - 2);
        rect[2] = Math.max(rect[2], x + 2);
        rect[3] = Math.max(rect[3], y + 2);
      }
    }
  }
  paint(rt, box) {
    const r = this.renderer;
    if (box) {
      if (box[2] <= 0 || box[3] <= 0) return;
      rt.scissor.set(...box);
    }
    rt.scissorTest = !!box;
    const [x, y, w, h] = box || [0, 0, rt.width, rt.height];
    // the shadow map needs everything, whatever is on screen
    const all = r.shadowMap.needsUpdate;
    for (const { o, rect } of this.things) o.visible = all || (rect[2] > x && rect[0] < x + w && rect[3] > y && rect[1] < y + h);
    this.front.visible = this.quad.visible = false;
    this.back.visible = true;
    r.setRenderTarget(rt);
    r.render(this.scene, this.camera);
    r.setRenderTarget(null);
    for (const { o } of this.things) o.visible = true;
    this.front.visible = this.quad.visible = true;
  }
  render(dt, t, at, pose) {
    const r = this.renderer,
      cam = this.camera;
    // Resizing a canvas wipes it, so a new sharpness only ever takes effect here, right before drawing.
    // Done after a frame, the browser would show the wiped canvas: a black flash.
    if (this.wantRatio) {
      this.setRatio(this.wantRatio);
      this.wantRatio = 0;
    }
    this.applyCamera(dt);
    field.uTime.value = t;
    field.uLift.value = THREE.MathUtils.smoothstep(this.cam.tilt, 0.27, 0.6);
    if (this.shadowDirty) {
      r.shadowMap.needsUpdate = true;
      this.shadowDirty = false;
      this.stale = true;
    }
    // did the view change since the board was painted?
    const e = cam.matrixWorld.elements,
      p = cam.projectionMatrix.elements,
      key = `${e[12].toFixed(4)},${e[13].toFixed(4)},${e[14].toFixed(4)},${p[8].toFixed(5)},${p[9].toFixed(5)},${p[0].toFixed(5)}`;
    const travelling = key !== this.viewKey;
    this.viewKey = key;
    const w = this.canvas.width,
      h = this.canvas.height;
    const rough = this.hold || (this.quickK < 0.95 && travelling);
    if (this.hold) {
      // setting up: the first coat is already on the small target, use it as it is
    } else if (rough) {
      const qw = Math.round(w * this.quickK),
        qh = Math.round(h * this.quickK);
      if (this.quick.width !== qw || this.quick.height !== qh) this.quick.setSize(qw, qh);
      this.mapThings(this.quick);
      this.paint(this.quick);
      this.stale = true; // sharpen as soon as it settles
    } else {
      if (this.fine.width !== w || this.fine.height !== h) (this.fine.setSize(w, h), (this.stale = true));
      if (this.stale || travelling) (this.mapThings(this.fine), this.paint(this.fine), (this.stale = false));
      else {
        if (this.patch) (this.paint(this.fine, this.pixels(this.patch, this.fine)), (this.wetUntil = t + 70));
        if (t < this.wetUntil) {
          // drying is slow: refresh the sheen a thin strip at a time
          const b = this.bounds,
            n = 32,
            z = b.cy - b.h / 2 + (b.h / n) * this.strip;
          this.strip = (this.strip + 1) % n;
          this.paint(this.fine, this.pixels([b.cx - b.w / 2, z, b.cx + b.w / 2, z + b.h / n], this.fine, 0.01));
        }
      }
      this.patch = null;
    }
    this.front.visible = true;
    this.castHand(at, pose);
    this.twinkle(t);
    const u = this.quad.material.uniforms,
      from = rough ? this.quick : this.fine;
    u.uInv.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).invert();
    u.tB.value = from.texture;
    u.tD.value = from.depthTexture;
    this.travelling = travelling;
    const bg = this.scene.background;
    this.scene.background = null;
    this.back.visible = false;
    this.quad.visible = true;
    r.render(this.scene, cam);
    this.back.visible = true;
    this.scene.background = bg;
  }
  /** Screen point → table plane. The canvas fills the window, so no layout read is needed. */
  pick(x, y, h = TOP_Y) {
    const rc = (this.rc ??= new THREE.Raycaster());
    rc.setFromCamera({ x: (x / this.width) * 2 - 1, y: 1 - (y / this.height) * 2 }, this.camera);
    const { origin: o, direction: d } = rc.ray;
    if (d.y > -1e-5) return null;
    const k = (h - o.y) / d.y;
    return { x: o.x + d.x * k, z: o.z + d.z * k };
  }
  snapshot(w, h, hide = [], { tilt = 0.42, yaw = 0, pad = 0.9, fov = 26, alpha = false } = {}) {
    const r = this.renderer,
      b = this.bounds,
      cam = new THREE.PerspectiveCamera(fov, w / h, 0.5, 80);
    const vis = hide.map((o) => o.visible);
    hide.forEach((o) => (o.visible = false));
    this.repaint();
    const lift = field.uLift.value;
    field.uLift.value = THREE.MathUtils.smoothstep(tilt, 0.27, 0.6);
    const t = 2 * Math.tan(THREE.MathUtils.degToRad(fov / 2));
    const d = Math.max((b.h * Math.cos(tilt * 0.7) + pad) / t, (b.w + pad) / (t * cam.aspect));
    const s = Math.sin(tilt) * d;
    cam.position.set(b.cx + Math.sin(yaw) * s, TOP_Y + Math.cos(tilt) * d, b.cy + Math.cos(yaw) * s);
    cam.lookAt(b.cx, TOP_Y, b.cy);
    hand.uHandOn.value = 0;
    this.quad.visible = false;
    r.setPixelRatio(1);
    r.setSize(w, h, false);
    const bg = this.scene.background;
    if (alpha) this.scene.background = null;
    r.render(this.scene, cam);
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    c.getContext('2d').drawImage(r.domElement, 0, 0, w, h);
    this.scene.background = bg;
    field.uLift.value = lift;
    hide.forEach((o, i) => (o.visible = vis[i]));
    r.setPixelRatio(this.ratio);
    r.setSize(this.width, this.height, false);
    this.quad.visible = true;
    this.repaint();
    return c;
  }
}
