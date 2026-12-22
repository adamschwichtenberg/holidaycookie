// Draws the icing. The simulation's numbers go to the GPU as a half-float height map plus a colour
// map, touching only the tiles that changed; smoothing, normals, crisp colour edges, self-shadow,
// creases and the wet-to-dry sheen are all resolved per pixel in the shader.
import * as THREE from 'three';
import { surf } from './surf.js';
import { field, FIELD_GLSL, N, SPAN, TOP_Y, MAT_Y } from './field.js';
import { TILE, NT, WET_MIN } from './sim.js';

const NN = N * N;
const f32 = new Float32Array(1),
  u32 = new Uint32Array(f32.buffer);
const half = (v) => {
  f32[0] = v;
  const e = (u32[0] >>> 13) - 0x1c000;
  return e > 0 ? e : 0;
};

const LONG_DRY = THREE.DataUtils.toHalfFloat(-900);

const PARS = /* glsl */ `
precision highp int;
uniform sampler2D uC,uDry;uniform float uTime,uSugar;
${FIELD_GLSL}
float gH;vec2 gG;float gWet;float gMetal;float gThin;
vec4 bw(float t){float a=1.-t,t2=t*t;return vec4(a*a*a,3.*t2*t-6.*t2+4.,3.*a*a*a-6.*a*a+4.,t2*t)/6.;}
vec4 bd(float t){float a=1.-t;return vec4(-a*a,3.*t*t-4.*t,-3.*a*a+4.*a,t*t)*.5;}
void icing(inout vec4 diffuseColor){
  vec2 pc=iuv(vW.xz)*768.-.5;vec2 b=floor(pc),f=pc-b;ivec2 ip=ivec2(b);
  vec4 wx=bw(f.x),wy=bw(f.y),dx=bd(f.x),dy=bd(f.y);
  gH=0.;gG=vec2(0.);
  for(int j=0;j<4;j++)for(int i=0;i<4;i++){
    ivec2 q=clamp(ip+ivec2(i-1,j-1),ivec2(0),ivec2(767));float h=texelFetch(uH,q,0).r;
    float k=wx[i]*wy[j];gH+=h*k;gG+=h*vec2(dx[i]*wy[j],wx[i]*dy[j]);
  }
  gH*=uMelt;gG*=uMelt*768./8.6;
  // Winner-takes-all colour: neighbours vote, so borders between icings stay crisp at any zoom.
  vec4 near=texelFetch(uC,clamp(ip+ivec2(step(.5,f)),ivec2(0),ivec2(767)),0);
  vec3 A=near.rgb,B=near.rgb;float sA=1.,sB=0.;
  bool mixed=near.a<.5;
  for(int n=0;n<12&&!mixed;n++){
    ivec2 o=n<4?ivec2((n&1),(n>>1)):n<8?ivec2((n&1)*5-2,((n-4)>>1)*5-2):ivec2(n==8?-2:n==9?3:0,n==10?-2:n==11?3:0);
    vec4 t=texelFetch(uC,clamp(ip+o,ivec2(0),ivec2(767)),0);
    mixed=t.a<.5||any(greaterThan(abs(t.rgb-near.rgb),vec3(.012)));
  }
  if(mixed){
    vec4 c[36];float w[36];sA=-1.;
    for(int j=0;j<6;j++)for(int i=0;i<6;i++){
      vec2 d=vec2(i-2,j-2)-f;vec4 t=texelFetch(uC,clamp(ip+ivec2(i-2,j-2),ivec2(0),ivec2(767)),0);
      c[j*6+i]=t;w[j*6+i]=exp(-dot(d,d)*.40)*step(.5,t.a);
    }
    for(int m=0;m<4;m++){
      int k=14+(m&1)+(m>>1)*6;if(c[k].a<.5)continue;
      vec3 K=c[k].rgb;
      if(sA>=0.&&all(lessThan(abs(K-A),vec3(.012))))continue;
      float s=0.;for(int n=0;n<36;n++)s+=w[n]*float(all(lessThan(abs(c[n].rgb-K),vec3(.012))));
      if(sA<0.){A=K;sA=s;}else if(s>sA){B=A;sB=sA;A=K;sA=s;}else if(s>sB){B=K;sB=s;}
    }
    if(sA<0.){for(int n=0;n<36;n++)if(w[n]>sA){sA=w[n];A=c[n].rgb;}}
    if(sB<=0.){ // the runner-up may sit just outside the centre four
      for(int n=0;n<36;n++)if(w[n]>.08&&!all(lessThan(abs(c[n].rgb-A),vec3(.012))))sB+=w[n];
      if(sB>sA){float bw_=0.;for(int n=0;n<36;n++)if(w[n]>bw_&&!all(lessThan(abs(c[n].rgb-A),vec3(.012)))){bw_=w[n];B=c[n].rgb;}}
      else sB=0.;
    }
  }
  float px=length(fwidth(pc)),r=sB/max(1e-4,sA+sB);
  vec3 col=mix(A,B,smoothstep(.5-.22*px-.05,.5+.22*px+.05,r));
  float dry=texture2D(uDry,iuv(vW.xz)).r;gWet=exp(-max(0.,uTime-dry)*.055)*(1.-uSugar);
  gThin=1.-smoothstep(.004,.030,gH);
  gMetal=step(abs(col.r-.807)+abs(col.g-.434)*1.5+abs(col.b-.0232),.05)*(1.-uSugar);
  col*=mix(.74,1.,smoothstep(.0,.55,min(col.r,min(col.g,col.b))));
  diffuseColor.rgb=mix(col,col*vec3(.90,.78,.60),gThin*.7);
  float lo=mix(.0040,.0012,uSugar);
  diffuseColor.a=smoothstep(lo-fwidth(gH)*.5,lo+max(.0016,fwidth(gH)*.5),gH);
}
`;

function icingMaterial(maskTex) {
  return surf(
    {
      roughness: 0.36,
      alphaTest: 0.5,
      alphaToCoverage: true,
      alphaMap: maskTex,
      envMapIntensity: 0.85,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    },
    {
      uniforms: field,
      vpars: 'uniform sampler2D uH;uniform float uMelt,uLift;',
      vertex: `{vec2 e=vec2(1.35/768.,0.);float h=texture2D(uH,uv).r*2.+texture2D(uH,uv+e.xy).r+texture2D(uH,uv-e.xy).r+texture2D(uH,uv+e.yx).r+texture2D(uH,uv-e.yx).r;
        transformed.y+=h/6.*uMelt*uLift;}`,
      pars: PARS,
      color: "icing(diffuseColor);",
      rough: `float tooth=vn(vW.xz*150.)*.5+vn(vW.xz*310.)*.5;
        roughnessFactor=mix(.37+.07*tooth,.085,gWet);roughnessFactor=mix(roughnessFactor,.32,gMetal*.8);
        if(uSugar>.5)roughnessFactor=.16+.5*h21(floor(iuv(vW.xz)*768.));`,
      metal: 'metalnessFactor=gMetal*.55;',
      normal: `vec2 s=gG;
        if(uSugar>.5){vec2 id=floor(iuv(vW.xz)*768.);s=s*.8+(h22(id)-.5)*1.5;}
        else{float e=.004;float a=vn(vW.xz*120.);s+=vec2(vn((vW.xz+vec2(e,0.))*120.)-a,vn((vW.xz+vec2(0.,e))*120.)-a)*.035*(1.-gWet);}
        wn=vec3(-s.x,1.,-s.y);`,
      sun: `{float s=iShadow(vec3(vW.x,gH,vW.z));
        // light bleeds a little through royal icing: shadows keep the icing's own hue
        gSun=mix(diffuseColor.rgb*.30+.05,vec3(1.),s);}`,
      ao: 'ao=iAO(vec3(vW.x,gH,vW.z));reflectedLight.indirectSpecular*=1.+1.1*gWet;reflectedLight.directSpecular*=1.+.6*gWet;',
    }
  );
}

const tex = (data, type, format, filter) => {
  const t = new THREE.DataTexture(data, N, N, format, type);
  t.minFilter = t.magFilter = filter;
  t.generateMipmaps = false;
  t.needsUpdate = true;
  return t;
};

export class IcingLayer {
  constructor(sim, renderer) {
    this.sim = sim;
    this.renderer = renderer;
    this.group = new THREE.Group();
    this.h = new Uint16Array(NN);
    this.c = new Uint8Array(NN * 4);
    this.hTex = tex(this.h, THREE.HalfFloatType, THREE.RedFormat, THREE.LinearFilter);
    this.cTex = tex(this.c, THREE.UnsignedByteType, THREE.RGBAFormat, THREE.NearestFilter);
    this.cTex.colorSpace = THREE.SRGBColorSpace;
    this.hSrc = tex(this.h, THREE.HalfFloatType, THREE.RedFormat, THREE.LinearFilter);
    this.cSrc = tex(this.c, THREE.UnsignedByteType, THREE.RGBAFormat, THREE.NearestFilter);
    this.cSrc.colorSpace = THREE.SRGBColorSpace;
    this.dry = new Uint16Array(NT * NT);
    this.dryTex = new THREE.DataTexture(this.dry, NT, NT, THREE.RedFormat, THREE.HalfFloatType);
    this.dryTex.minFilter = this.dryTex.magFilter = THREE.LinearFilter;
    field.uH.value = this.hTex;
    field.uC.value = this.cTex;
    field.uDry.value = this.dryTex;
    this.mIn = new Uint8Array(NN);
    this.mOut = new Uint8Array(NN);
    this.mInTex = tex(this.mIn, THREE.UnsignedByteType, THREE.RedFormat, THREE.LinearFilter);
    this.mOutTex = tex(this.mOut, THREE.UnsignedByteType, THREE.RedFormat, THREE.LinearFilter);
    for (const t of [this.mInTex, this.mOutTex]) t.isMask = true;
    this.matIn = icingMaterial(this.mInTex);
    this.matOut = icingMaterial(this.mOutTex);
    // three reads alphaMap from .g; these masks are single channel
    for (const m of [this.matIn, this.matOut]) {
      const f = m.onBeforeCompile;
      m.onBeforeCompile = (s) => {
        f(s);
        s.fragmentShader = s.fragmentShader.replace('#include <alphamap_fragment>', 'diffuseColor.a*=smoothstep(.35,.65,texture2D(alphaMap,vAlphaMapUv).r);');
      };
    }
    this.off = new Uint8Array(NN);
    this.offCount = 0;
    this.ready = false;
    this.box = new THREE.Box2();
    this.at = new THREE.Vector2();
    this.rects = [];
  }
  setSugar(v) {
    field.uSugar.value = v ? 1 : 0;
  }
  setDesign(d) {
    if (this.design !== d) {
      this.design = d;
      for (const m of [this.inner, this.outer]) if (m) (this.group.remove(m), m.userData.full.dispose(), m.userData.flat.dispose());
      const k = d.cookieMask,
        a = this.mIn,
        b = this.mOut;
      for (let j = 0; j < N; j++)
        for (let i = 0; i < N; i++) {
          const p = j * N + i;
          let v = k[p] * 4;
          if (i) v += k[p - 1];
          if (i < N - 1) v += k[p + 1];
          if (j) v += k[p - N];
          if (j < N - 1) v += k[p + N];
          a[p] = (v / 8) * 255;
          b[p] = 255 - a[p];
        }
      this.mInTex.needsUpdate = this.mOutTex.needsUpdate = true;
      const q = d.bounds,
        L = SPAN / 2,
        pad = 0.12;
      this.inner = this.plane(Math.max(-L, q.x0 - pad), Math.min(L, q.x1 + pad), Math.max(-L, q.y0 - pad), Math.min(L, q.y1 + pad), 0.0145, this.matIn);
      this.outer = this.plane(-L, L, -L, L, 0.05, this.matOut);
      this.inner.position.y = TOP_Y + 0.001;
      this.outer.position.y = MAT_Y + 0.001;
      this.group.add(this.inner, this.outer);
      this.lifted = undefined;
    }
    this.full();
  }
  plane(x0, x1, z0, z1, s, mat) {
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, Math.ceil((x1 - x0) / s), Math.ceil((z1 - z0) / s));
    g.rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
    const p = g.attributes.position,
      u = g.attributes.uv;
    for (let i = 0; i < p.count; i++) u.setXY(i, (p.getX(i) + SPAN / 2) / SPAN, (p.getZ(i) + SPAN / 2) / SPAN);
    const m = new THREE.Mesh(g, mat);
    m.receiveShadow = true;
    m.frustumCulled = false;
    m.renderOrder = -5;
    m.userData.full = g;
    m.userData.flat = this.quad(x0, x1, z0, z1);
    return m;
  }
  quad(x0, x1, z0, z1) {
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
    const p = g.attributes.position,
      u = g.attributes.uv;
    for (let i = 0; i < 4; i++) u.setXY(i, (p.getX(i) + SPAN / 2) / SPAN, (p.getZ(i) + SPAN / 2) / SPAN);
    return g;
  }
  /** Real relief costs geometry; from straight overhead a flat card shaded by the height field looks the same. */
  relief(on) {
    if (this.lifted === on || !this.inner) return;
    this.lifted = on;
    for (const m of [this.inner, this.outer]) m.geometry = on ? m.userData.full : m.userData.flat;
  }
  full() {
    this.dry.fill(LONG_DRY);
    this.sim.markDirty(0, 0, N - 1, N - 1);
    this.refresh(true);
  }
  /** Push whatever the simulation changed since last frame. */
  refresh(all = false) {
    const s = this.sim;
    if (!s.dirty) return false;
    const d = s.dirtyTiles,
      R = this.rects;
    R.length = 0;
    // merge dirty tiles into runs, then stack runs with the same extent
    const open = new Map();
    for (let y = 0; y < NT; y++) {
      const seen = new Map();
      for (let x = 0; x < NT; x++) {
        if (!d[y * NT + x]) continue;
        let e = x;
        while (e + 1 < NT && d[y * NT + e + 1]) e++;
        const key = x * 100 + e,
          up = open.get(key);
        if (up) ((up[3] = y), seen.set(key, up));
        else {
          const q = [x, y, e, y];
          R.push(q);
          seen.set(key, q);
        }
        x = e;
      }
      open.clear();
      for (const [k, v] of seen) open.set(k, v);
    }
    const now = half(field.uTime.value);
    // tell the painter which part of the board needs another coat
    const cell = SPAN / N,
      A = (this.area ??= [1e9, 1e9, -1e9, -1e9]);
    for (const [x0, y0, x1, y1] of R) {
      A[0] = Math.min(A[0], x0 * TILE * cell - SPAN / 2);
      A[1] = Math.min(A[1], y0 * TILE * cell - SPAN / 2);
      A[2] = Math.max(A[2], (x1 + 1) * TILE * cell - SPAN / 2);
      A[3] = Math.max(A[3], (y1 + 1) * TILE * cell - SPAN / 2);
    }
    for (const [x0, y0, x1, y1] of R) this.compose(Math.max(0, x0 * TILE - 1), Math.max(0, y0 * TILE - 1), Math.min(N - 1, x1 * TILE + TILE), Math.min(N - 1, y1 * TILE + TILE));
    if (!all) for (let i = 0; i < d.length; i++) if (d[i]) this.dry[i] = now;
    this.dryTex.needsUpdate = true;
    d.fill(0);
    s.dirty = null;
    if (this.outer) this.outer.visible = this.offCount > 0;
    if (!this.ready || all) {
      this.hTex.needsUpdate = this.cTex.needsUpdate = true;
      this.ready = true;
    } else
      for (const [x0, y0, x1, y1] of R) {
        const l = Math.max(0, x0 * TILE - 1),
          u = Math.max(0, y0 * TILE - 1);
        this.box.min.set(l, u);
        this.box.max.set(Math.min(N, (x1 + 1) * TILE + 1), Math.min(N, (y1 + 1) * TILE + 1));
        this.at.set(l, u);
        this.renderer.copyTextureToTexture(this.hSrc, this.hTex, this.box, this.at);
        this.renderer.copyTextureToTexture(this.cSrc, this.cTex, this.box, this.at);
      }
    return true;
  }
  compose(x0, y0, x1, y1) {
    const { T0, Bh, W, C0, Cb, Cw } = this.sim,
      { h, c, off, mIn } = this,
      wet = WET_MIN * 0.22;
    // heights, one cell wider than the block on every side
    const w = x1 - x0 + 3,
      rows = y1 - y0 + 3;
    if (!this.buf || this.buf.length < w * rows) this.buf = new Float32Array(Math.max(w * rows, 4096));
    const H = this.buf;
    for (let r = 0; r < rows; r++) {
      const y = Math.min(N - 1, Math.max(0, y0 - 1 + r)) * N;
      for (let q = 0; q < w; q++) {
        const i = y + Math.min(N - 1, Math.max(0, x0 - 1 + q));
        H[r * w + q] = T0[i] + Bh[i] + W[i];
      }
    }
    // sugar crystals want their grit; icing gets a light binomial so the grid never shows
    const soft = field.uSugar.value < 0.5;
    let n = this.offCount;
    for (let y = y0; y <= y1; y++) {
      let k = (y - y0 + 1) * w + 1;
      for (let i = y * N + x0, e = y * N + x1; i <= e; i++, k++) {
        const v = H[k],
          b = Bh[i],
          p4 = i * 4;
        h[i] = half(
          soft
            ? (v * 4 + (H[k - 1] + H[k + 1] + H[k - w] + H[k + w]) * 2 + H[k - w - 1] + H[k - w + 1] + H[k + w - 1] + H[k + w + 1]) * 0.0625
            : v
        );
        let p = 0;
        if (v > 0.0012) {
          const t = T0[i],
            ww = W[i];
          p = ww > wet ? Cw[i] : b > 0.004 ? Cb[i] : t > 0.002 ? C0[i] : b > 0.0012 ? Cb[i] || C0[i] : ww > 0 ? Cw[i] : 0;
        }
        if (p) {
          c[p4] = p & 255;
          c[p4 + 1] = (p >> 8) & 255;
          c[p4 + 2] = (p >> 16) & 255;
          c[p4 + 3] = 255;
        } else c[p4 + 3] = 0;
        const on = p && v > 0.004 && mIn[i] < 255 ? 1 : 0;
        if (on !== off[i]) {
          n += on - off[i];
          off[i] = on;
        }
      }
    }
    this.offCount = n;
  }
}
