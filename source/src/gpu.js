// Small GPU texture baker + the GLSL noise library every material shares.
import * as THREE from 'three';

export const NOISE = /* glsl */ `
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.1;a*=.5;}return s/.97;}
float fbm3(vec2 p){float a=.5,s=0.;for(int i=0;i<3;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.1;a*=.5;}return s/.875;}
vec2 voro(vec2 p){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
  vec2 g=vec2(x,y),o=h22(i+g);float d=length(g+o-f);if(d<a){b=a;a=d;}else if(d<b)b=d;}return vec2(a,b);}
vec3 S(vec3 c){return pow(c,vec3(2.2));}
`;

const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
quad.frustumCulled = false;
const cam = new THREE.Camera();
const programs = new Map();

/** Render a fragment `body` (which must set `o`) into a mip-mapped texture, once. */
function* baking(renderer, { w, h = w, body, uniforms = {}, srgb = false, wrap = THREE.ClampToEdgeWrapping, aniso = 8, float = false }, strips) {
  const rt = new THREE.WebGLRenderTarget(w, h, {
    depthBuffer: false,
    generateMipmaps: !float,
    minFilter: float ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter,
    type: float ? THREE.HalfFloatType : THREE.UnsignedByteType,
    magFilter: THREE.LinearFilter,
    colorSpace: srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace,
    wrapS: wrap,
    wrapT: wrap,
    anisotropy: aniso,
  });
  let mat = programs.get(body);
  if (mat) for (const k in uniforms) mat.uniforms[k].value = uniforms[k].value;
  else programs.set(body, (mat = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, u]) => [k, { value: u.value }])),
    depthTest: false,
    depthWrite: false,
    vertexShader: 'out vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `precision highp float;in vec2 u;out vec4 o;${NOISE}\n${body}`,
  })));
  const mips = rt.texture.generateMipmaps;
  for (let i = 0; i < strips; i++) {
    const y = Math.floor((h * i) / strips);
    rt.scissorTest = strips > 1;
    rt.scissor.set(0, y, w, Math.floor((h * (i + 1)) / strips) - y);
    rt.texture.generateMipmaps = mips && i === strips - 1;
    quad.material = mat;
    for (const k in uniforms) mat.uniforms[k].value = uniforms[k].value;
    const prev = renderer.getRenderTarget(),
      clear = renderer.autoClear;
    renderer.autoClear = false;
    renderer.setRenderTarget(rt);
    renderer.render(quad, cam);
    renderer.setRenderTarget(prev);
    renderer.autoClear = clear;
    if (i < strips - 1) yield;
  }
  rt.texture.free = () => rt.dispose();
  return rt.texture;
}

export const bake = (renderer, o) => {
  const g = baking(renderer, o, 1);
  return g.next().value;
};
/** Resolves once the graphics card has caught up, without holding the page still while it does. */
export function caughtUp(gl) {
  const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  gl.flush();
  const t0 = performance.now();
  return new Promise((ok) => {
    const look = () => {
      const s = f ? gl.clientWaitSync(f, 0, 0) : gl.WAIT_FAILED;
      if (s === gl.TIMEOUT_EXPIRED && performance.now() - t0 < 20000 && !gl.isContextLost()) return void setTimeout(look, 4);
      gl.deleteSync(f);
      ok();
    };
    setTimeout(look, 0);
  });
}
/** The same, a strip at a time with a pause between, so the menu stays responsive meanwhile. */
export async function bakeSlowly(renderer, rest, o, strips = 6) {
  const g = baking(renderer, o, strips);
  for (;;) {
    const { done, value } = g.next();
    await rest();
    if (done) return value;
  }
}

/** Tiny seeded RNG so the still life is arranged the same way every time. */
export function seeded(n) {
  let s = n >>> 0;
  const r = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let e = Math.imul(s ^ (s >>> 15), s | 1);
    e ^= e + Math.imul(e ^ (e >>> 7), e | 61);
    return ((e ^ (e >>> 14)) >>> 0) / 4294967296;
  };
  r.range = (a, b) => a + (b - a) * r();
  return r;
}
