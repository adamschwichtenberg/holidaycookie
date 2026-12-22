// The stencil: edible-ink guide lines that drape over whatever has already been piped.
import * as THREE from 'three';
import { field, SPAN, TOP_Y } from './field.js';

const PX = 1720;
const px = (v) => ((v + SPAN / 2) / SPAN) * PX;
const U = PX / SPAN;

const want = { value: new THREE.Color(-1, -1, -1) };
const drape = (mat, lift) => {
  mat.onBeforeCompile = (s) => {
    s.uniforms.uH = field.uH;
    s.uniforms.uMelt = field.uMelt;
    s.uniforms.uLift = field.uLift;
    s.uniforms.uC = field.uC;
    s.uniforms.uWant = want;
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uC;uniform vec3 uWant;').replace(
      '#include <map_fragment>',
      // the guide bows out wherever its own colour is already down
      `#include <map_fragment>
{float k=0.;for(int i=0;i<9;i++){vec4 c=texture2D(uC,vMapUv+vec2(float(i%3)-1.,float(i/3)-1.)*.0016);vec3 d=abs(c.rgb-uWant);k+=step(.5,c.a)*step(max(d.r,max(d.g,d.b)),.012);}
diffuseColor.a*=1.-.96*smoothstep(.2,.8,k/9.);}`
    );
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uH;uniform float uMelt,uLift;float hh(vec2 p){return texture2D(uH,p).r;}')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
{float e=.0026;float h=max(max(hh(uv),hh(uv+vec2(e,0.))),max(max(hh(uv-vec2(e,0.)),hh(uv+vec2(0.,e))),hh(uv-vec2(0.,e))));transformed.y+=h*uMelt*uLift+${lift};}`
      );
  };
  mat.customProgramCacheKey = () => 'drape' + lift;
  mat.toneMapped = false;
  mat.polygonOffset = true;
  mat.polygonOffsetFactor = mat.polygonOffsetUnits = -4;
  return mat;
};

export class Overlay {
  constructor() {
    const c = (this.canvas = document.createElement('canvas'));
    c.width = c.height = PX;
    this.x = c.getContext('2d');
    this.tex = new THREE.CanvasTexture(c);
    this.tex.flipY = false;
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 4;
    this.mat = drape(new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthWrite: false }), '.008');
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), this.mat);
    this.mesh.renderOrder = 8;
    this.mesh.visible = false;
    this.pd = new Uint8Array(768 * 768 * 4);
    this.pt = new THREE.DataTexture(this.pd, 768, 768);
    this.pt.colorSpace = THREE.SRGBColorSpace;
    this.pt.magFilter = this.pt.minFilter = THREE.LinearFilter;
    this.pmesh = new THREE.Mesh(new THREE.BufferGeometry(), drape(new THREE.MeshBasicMaterial({ map: this.pt, transparent: true, depthWrite: false }), '.006'));
    this.pmesh.renderOrder = 7;
    this.pmesh.visible = false;
    this.group = new THREE.Group();
    this.group.add(this.pmesh, this.mesh);
    for (const m of this.group.children) ((m.frustumCulled = false), (m.position.y = TOP_Y + 0.002));
    this.key = '';
  }
  setDesign(d) {
    if (this.design === d) return;
    this.design = d;
    this.key = '';
    const b = d.bounds,
      L = SPAN / 2,
      x0 = Math.max(-L, b.x0 - 0.2),
      x1 = Math.min(L, b.x1 + 0.2),
      z0 = Math.max(-L, b.y0 - 0.2),
      z1 = Math.min(L, b.y1 + 0.2);
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, Math.ceil((x1 - x0) / 0.025), Math.ceil((z1 - z0) / 0.025));
    g.rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
    const p = g.attributes.position,
      u = g.attributes.uv;
    for (let i = 0; i < p.count; i++) u.setXY(i, (p.getX(i) + L) / SPAN, (p.getZ(i) + L) / SPAN);
    this.full?.dispose();
    this.flat?.dispose();
    this.full = g;
    const f = (this.flat = new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0, (z0 + z1) / 2));
    for (let i = 0; i < 4; i++) f.attributes.uv.setXY(i, (f.attributes.position.getX(i) + L) / SPAN, (f.attributes.position.getZ(i) + L) / SPAN);
    this.lifted = undefined;
    this.relief(true);
  }
  relief(on) {
    if (this.lifted === on || !this.full) return;
    this.lifted = on;
    this.changed = true;
    this.mesh.geometry = this.pmesh.geometry = on ? this.full : this.flat;
  }
  show(v) {
    if (this.mesh.visible !== v) this.changed = true;
    this.mesh.visible = v;
  }
  draw(d, states, hexOf) {
    const key = d ? d.id + states.join() : '';
    if (key === this.key) return;
    this.key = key;
    const x = this.x;
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.clearRect(0, 0, PX, PX);
    this.tex.needsUpdate = this.changed = true;
    if (!d) return;
    x.lineCap = x.lineJoin = 'round';
    const ink = (path, w, active) => {
      if (active) {
        x.setLineDash([U * 0.085, U * 0.075]);
        x.lineWidth = w * U + 5;
        x.strokeStyle = 'rgba(38,20,12,.78)';
        x.stroke(path);
        x.lineWidth = w * U;
        x.strokeStyle = '#fffdf6';
        x.stroke(path);
      } else {
        x.setLineDash([U * 0.03, U * 0.055]);
        x.lineWidth = w * U * 0.75;
        x.strokeStyle = 'rgba(64,34,20,.5)';
        x.stroke(path);
      }
    };
    const trace = (list, close) => {
      const p = new Path2D();
      for (const l of list) {
        l.forEach(([a, b], i) => (i ? p.lineTo(px(a), px(b)) : p.moveTo(px(a), px(b))));
        if (close) p.closePath();
      }
      return p;
    };
    const now = d.steps[states.indexOf('active')];
    if (now) want.value.set(hexOf(now.color));
    else want.value.setRGB(-1, -1, -1);
    const order = d.steps.map((_, i) => i).filter((i) => states[i] !== 'done');
    order.sort((a, b) => (states[a] === 'active') - (states[b] === 'active'));
    for (const i of order) {
      const s = d.steps[i],
        g = s.guide,
        on = states[i] === 'active',
        c = hexOf(s.color);
      if (g.loops) {
        const p = trace(g.loops, true);
        if (s.kind === 'flood') {
          if (!on) continue;
          x.save();
          x.clip(p, 'evenodd');
          x.setLineDash([]);
          x.globalAlpha = 0.34;
          x.fillStyle = c;
          x.fill(p, 'evenodd');
          x.globalAlpha = 0.85;
          // fine stipple in the target colour, ringed so it reads on any base
          const st = U * 0.17;
          x.beginPath();
          const b = d.bounds;
          for (let y = px(b.y0), k = 0; y < px(b.y1); y += st * 0.87, k++)
            for (let q = px(b.x0) + (k & 1 ? st / 2 : 0); q < px(b.x1); q += st) (x.moveTo(q + 3.4, y), x.arc(q, y, 3.4, 0, 7));
          x.lineWidth = 2;
          x.strokeStyle = 'rgba(38,20,12,.45)';
          x.stroke();
          x.fillStyle = '#fffdf6';
          x.fill();
          x.restore();
        }
        ink(p, on ? 0.022 : 0.012, on);
      }
      if (g.lines) ink(trace(g.lines, false), on ? 0.022 : 0.012, on);
      if (g.dots) {
        x.setLineDash([]);
        for (const [a, b, r] of g.dots) {
          x.beginPath();
          x.arc(px(a), px(b), r * U + 1, 0, 7);
          x.lineWidth = on ? 7 : 2.5;
          x.strokeStyle = on ? 'rgba(38,20,12,.78)' : 'rgba(64,34,20,.5)';
          x.stroke();
          if (!on) continue;
          x.lineWidth = 3.4;
          x.strokeStyle = '#fffdf6';
          x.stroke();
          x.globalAlpha = 0.5;
          x.fillStyle = c;
          x.fill();
          x.globalAlpha = 1;
        }
      }
      if (g.text) {
        const t = g.text;
        x.setLineDash([]);
        x.font = `${t.size * U}px ${t.font}`;
        x.textAlign = 'center';
        x.textBaseline = 'alphabetic';
        const at = [t.text, px(t.x), px(t.y)];
        if (on) {
          x.lineWidth = 7;
          x.strokeStyle = 'rgba(38,20,12,.78)';
          x.strokeText(...at);
          x.lineWidth = 3;
          x.strokeStyle = '#fffdf6';
          x.strokeText(...at);
          x.globalAlpha = 0.55;
          x.fillStyle = c;
          x.fillText(...at);
          x.globalAlpha = 1;
        } else {
          x.lineWidth = 2;
          x.strokeStyle = 'rgba(64,34,20,.45)';
          x.strokeText(...at);
        }
      }
    }
  }
  setPreview(cells, rgb, a = 70) {
    if (this.pmesh.visible || cells?.length) this.changed = true;
    const d = this.pd;
    if (this.prev) for (const i of this.prev) d[i * 4 + 3] = 0;
    else if (!cells?.length) return;
    if (cells?.length) {
      for (let k = 0; k < cells.length; k++) {
        const i = cells[k] * 4;
        d[i] = rgb[0];
        d[i + 1] = rgb[1];
        d[i + 2] = rgb[2];
        d[i + 3] = a;
      }
      this.prev = cells;
      this.pmesh.visible = true;
    } else {
      this.prev = null;
      this.pmesh.visible = false;
    }
    this.pt.needsUpdate = this.changed = true;
  }
}
