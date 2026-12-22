// The kitchen: walnut table, baking mat and everything lying around them. Real geometry with real light,
// but it never moves, so it is painted once and only painted again when the camera does (see world.js).
import * as THREE from 'three';
import { bakeSlowly } from './gpu.js';
import { surf } from './surf.js';
import { MAT_Y } from './field.js';
import { buildProps } from './props.js';

const MAT_W = 11.6,
  MAT_H = 8.7;
const TABLE = [26, 17.33];

const WOOD = /* glsl */ `
vec4 wood(vec2 p){ // rgb albedo (linear), a = height
  float pw=2.36;float id=floor(p.y/pw);float y=p.y-id*pw;
  float off=h11(id+3.)*40.;vec2 q=vec2(p.x+off,p.y);
  float cut=floor((p.x+off)/11.3);float cx=(p.x+off)-cut*11.3;float pid=h21(vec2(id,cut));
  q+=pid*31.;
  float warp=fbm(vec2(q.x*.16,q.y*.55))*2.;
  float k=voro(vec2(q.x*.10,q.y*.42)+pid*9.).x;float knot=smoothstep(.16,.0,k);
  float ring=sin((q.y*2.4+warp*6.5+knot*7.+pid*20.)*2.3);
  float grain=fbm(vec2(q.x*.9,q.y*16.+warp*5.));
  float fine=vn(vec2(q.x*2.2,q.y*74.));
  float pore=smoothstep(.72,.93,vn(vec2(q.x*2.8,q.y*46.+warp*3.)))*smoothstep(.35,.7,fbm3(q*vec2(.8,2.)));
  vec3 a=S(vec3(.315,.215,.150)),b=S(vec3(.175,.112,.076)),c=S(vec3(.445,.325,.235));
  vec3 col=mix(a,b,smoothstep(-.4,.95,ring)*.62);col=mix(col,c,smoothstep(.42,.78,grain)*.42);
  col*=.80+.36*fine;col*=mix(1.,.36,pore);col=mix(col,b*.42,knot*.85);
  col*=mix(.74,1.22,pid);
  float gap=min(min(y,pw-y),min(cx,11.3-cx));
  float seam=smoothstep(.0,.035,gap),edge=smoothstep(.0,.13,gap);
  col*=mix(.10,1.,seam)*mix(.8,1.,edge);
  float worn=fbm(p*.35+4.);col=mix(col,col*1.22+vec3(.008),smoothstep(.52,.72,worn)*.6);
  float h=grain*.35+fine*.18-pore*.55+ring*.05+edge*.5+seam*1.2;
  return vec4(col,h);
}
float flour(vec2 p,float d){
  float m=fbm(p*.62+11.)+d;float g=vn(p*42.)*.5+vn(p*95.)*.5;
  return smoothstep(.62,.98,m)*smoothstep(.30,.80,g+smoothstep(.66,1.,m)*.35);
}`;


/** The wood is worked out once; colour, grain relief and gloss all come from that one pass. */
async function tableTextures(r, w, h, rest) {
  const wrap = THREE.MirroredRepeatWrapping,
    p = `vec2 s=vec2(${TABLE[0]},${TABLE[1]}),p=(u-.5)*s;p.y=-p.y;`;
  const form = await bakeSlowly(r, rest, { w, h, float: true, wrap, body: `${WOOD}void main(){${p}o=wood(p);}` }, 12);
  const uniforms = { F: { value: form } };
  const map = await bakeSlowly(r, rest, {
    w,
    h,
    srgb: true,
    wrap,
    uniforms,
    body: `uniform sampler2D F;${WOOD}void main(){${p}vec4 c=texture(F,u);
      vec2 a=abs(p)-vec2(5.9,4.45);float d=length(max(a,0.))+min(max(a.x,a.y),0.);
      float f=flour(p,.13*exp(-max(d,0.)*.9)-.07);
      vec3 col=mix(c.rgb,vec3(.74,.70,.64),f*.62);
      col*=1.-.55*exp(-max(d,0.)*5.);o=vec4(col,1.);}`,
  });
  const nrm = await bakeSlowly(r, rest, {
    w,
    h,
    wrap,
    uniforms,
    body: `uniform sampler2D F;${WOOD}void main(){${p}float e=.011;
      float c=texture(F,u).a,x=texture(F,u+vec2(e/s.x,0)).a-c,z=texture(F,u-vec2(0,e/s.y)).a-c;
      vec2 a=abs(p)-vec2(5.9,4.45);float d=length(max(a,0.));
      float f=flour(p,.13*exp(-max(d,0.)*.9)-.07);
      vec2 g=clamp(vec2(x,z)*.55,-.6,.6)*(1.-f*.7);
      float ro=.40+.22*fbm(p*1.3)+.35*f+.25*clamp(-c+.9,0.,1.);
      o=vec4(-g*.5+.5,clamp(ro,0.,1.),1.);}`,
  });
  form.free();
  return { map, nrm };
}

function matPrint(w, h) {
  // Screen-printed guides: concentric inch circles, ruler ticks, maker's mark.
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const x = c.getContext('2d');
  const e = w / MAT_W;
  x.strokeStyle = x.fillStyle = '#fff';
  x.translate(w / 2, h / 2);
  x.lineCap = 'butt';
  for (let d = 2; d <= 8; d++) {
    x.lineWidth = e * (d % 2 ? 0.01 : 0.018);
    x.setLineDash(d % 2 ? [e * 0.05, e * 0.06] : []);
    x.beginPath();
    x.arc(0, 0, (d / 2) * e, 0, 7);
    x.stroke();
  }
  x.setLineDash([]);
  const bx = MAT_W / 2 - 0.34,
    by = MAT_H / 2 - 0.34;
  x.lineWidth = e * 0.02;
  x.beginPath();
  x.roundRect(-bx * e, -by * e, 2 * bx * e, 2 * by * e, e * 0.34);
  x.stroke();
  x.lineWidth = e * 0.011;
  for (let i = -44; i <= 44; i++) {
    const p = i / 8;
    const l = i % 8 === 0 ? 0.2 : i % 4 === 0 ? 0.13 : 0.07;
    if (Math.abs(p) < bx - 0.4)
      for (const s of [-1, 1]) {
        x.beginPath();
        x.moveTo(p * e, s * by * e);
        x.lineTo(p * e, s * (by - l) * e);
        x.stroke();
      }
    if (Math.abs(p) < by - 0.4)
      for (const s of [-1, 1]) {
        x.beginPath();
        x.moveTo(s * bx * e, p * e);
        x.lineTo(s * (bx - l) * e, p * e);
        x.stroke();
      }
  }
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.font = `600 ${e * 0.13}px "Rosario",sans-serif`;
  for (let i = -5; i <= 5; i++) if (i) x.fillText(Math.abs(i), i * e, (by - 0.31) * e);
  for (const d of [4, 6, 8]) {
    x.save();
    x.rotate(-0.62);
    x.globalCompositeOperation = 'destination-out';
    x.fillRect(-e * 0.17, -(d / 2) * e - e * 0.06, e * 0.34, e * 0.12);
    x.globalCompositeOperation = 'source-over';
    x.fillText(d + '″', 0, -(d / 2) * e);
    x.restore();
  }
  x.textAlign = 'right';
  x.font = `${e * 0.27}px "Oleo Script",serif`;
  x.fillText('Holiday Bakeshop', (bx - 0.36) * e, (by - 0.62) * e);
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 4;
  return t;
}

const roundedRect = (w, h, r) => {
  const s = new THREE.Shape(),
    x = -w / 2,
    y = -h / 2;
  s.moveTo(x + r, y).lineTo(x + w - r, y);
  s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0);
  s.lineTo(x + w, y + h - r);
  s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2);
  s.lineTo(x + r, y + h);
  s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI);
  s.lineTo(x, y + r);
  s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
  return s;
};

async function buildMat(r, group, q, rest) {
    const w = 2560 * q,
      h = Math.round((w * MAT_H) / MAT_W);
    const print = matPrint(w, h);
    const body = `${WOOD}uniform sampler2D ink;
      float weave(vec2 p){vec2 s=p*34.;return sin(s.x)*sin(s.y);}
      float hh(vec2 p){return weave(p)*.10+fbm3(p*1.6)*.5-texture(ink,p/vec2(${MAT_W},-${MAT_H})+.5).a*.12;}`;
    const map = await bakeSlowly(r, rest, {
      w,
      h,
      srgb: true,
      uniforms: { ink: { value: print } },
      body: `${body}void main(){vec2 p=(u-.5)*vec2(${MAT_W},-${MAT_H});
        float ink1=texture(ink,u).a;
        vec3 c=mix(S(vec3(.128,.225,.205)),S(vec3(.172,.280,.250)),fbm(p*.5));
        c*=.93+.10*weave(p)+.06*vn(p*60.);
        float st=smoothstep(.55,.75,fbm(p*.9+30.));c*=1.-st*.13;
        c=mix(c,S(vec3(.86,.84,.76)),ink1*(.70+.22*vn(p*16.))*.82);
        float r=length(p);float f=flour(p*1.05+3.,.10*smoothstep(3.3,5.2,r)-.10);
        float smear=smoothstep(.52,.8,fbm(vec2(p.x*.7+p.y*.4,p.y*2.6-p.x*.9)))*smoothstep(2.5,4.4,r);
        c=mix(c,vec3(.82,.79,.73),clamp(f*.6+smear*.025,0.,.8));o=vec4(c,1.);}`,
    });
    const nrm = await bakeSlowly(r, rest, {
      w,
      h,
      uniforms: { ink: { value: print } },
      body: `${body}void main(){vec2 p=(u-.5)*vec2(${MAT_W},-${MAT_H});float e=.012;float a=hh(p);
        vec2 g=vec2(hh(p+vec2(e,0))-a,hh(p+vec2(0,e))-a)*.32/e*.05;
        float r=length(p);float f=flour(p*1.05+3.,.10*smoothstep(3.3,5.2,r)-.10);
        o=vec4(clamp(-g,-1.,1.)*.5+.5,clamp(.47+.12*fbm(p*2.)+f*.4+texture(ink,u).a*.08,0.,1.),1.);}`,
    });
    const g = new THREE.ExtrudeGeometry(roundedRect(MAT_W - 0.05, MAT_H - 0.05, 0.55), {
      depth: 0.05,
      bevelThickness: 0.035,
      bevelSize: 0.03,
      bevelSegments: 4,
      curveSegments: 20,
    });
    g.rotateX(-Math.PI / 2).translate(0, MAT_Y - 0.085, 0);
    const p = g.attributes.position,
      uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / MAT_W + 0.5, 0.5 - p.getZ(i) / MAT_H);
    const mat = surf(
      { map, roughness: 1, envMapIntensity: 0.8 },
      {
        uniforms: { tN: { value: nrm } },
        pars: `uniform sampler2D tN;vec4 tn;`,
        color: 'tn=texture2D(tN,vMapUv);',
        rough: 'roughnessFactor=tn.b;',
        normal: 'vec2 g=tn.rg*2.-1.;wn=normalize(wn+vec3(g.x,0.,g.y)*step(.8,wn.y));',
      }
    );
    const m = new THREE.Mesh(g, mat);
    m.receiveShadow = m.castShadow = true;
    m.renderOrder = 4;
    group.add(m);
}

export async function buildKitchen(r, group, { q, lowPower, rest }) {
  const t = await tableTextures(r, 3072 * q, 2048 * q, rest);
  const table = new THREE.Mesh(
    new THREE.PlaneGeometry(TABLE[0] * 3, TABLE[1] * 3).rotateX(-Math.PI / 2),
    surf(
      { map: t.map, roughness: 1, envMapIntensity: 0.75 },
      {
        uniforms: { tN: { value: t.nrm } },
        pars: 'uniform sampler2D tN;vec4 tn;',
        color: 'tn=texture2D(tN,vMapUv);',
        rough: 'roughnessFactor=tn.b;',
        normal: 'vec2 g=tn.rg*2.-1.;wn=vec3(g.x,1.,g.y);',
      }
    )
  );
  const uv = table.geometry.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 3 - 1, uv.getY(i) * 3 - 1);
  table.receiveShadow = true;
  table.renderOrder = 5;
  group.add(table);
  await buildMat(r, group, q, rest);
  // each thing on the table knows its own extent, so repainting a patch of icing never touches the pine needles
  const still = new THREE.Group();
  group.add(still);
  const glow = await buildProps(still, { lowPower, rest });
  still.updateMatrixWorld(true);
  const things = still.children.map((o) => ({ o, box: new THREE.Box3().setFromObject(o), rect: [0, 0, 0, 0] }));
  return { glow, things };
}
