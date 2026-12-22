// The icing height field, as the shaders see it. The simulation owns the numbers;
// everything that sits on or under icing samples the same textures from here.
import * as THREE from 'three';

export const N = 768;
export const SPAN = 8.6;
export const MAT_Y = 0.12;
export const TOP_Y = 0.36;
export const SUN = new THREE.Vector3(-5.6, 8.6, -5.2).normalize();

const blank = new THREE.DataTexture(new Uint16Array(4), 1, 1, THREE.RGBAFormat, THREE.HalfFloatType);
blank.needsUpdate = true;

export const field = {
  uH: { value: blank }, // height (half float, linear)
  uC: { value: blank }, // colour (sRGB, nearest)
  uDry: { value: blank }, // per-tile time of last touch
  uTime: { value: 0 },
  uMelt: { value: 1 }, // 1 = as piped, 0 = gone
  uSugar: { value: 0 },
  uLift: { value: 0 }, // real relief for low camera angles; from overhead the shading carries it
  uSun: { value: SUN },
};

export const FIELD_GLSL = /* glsl */ `
uniform sampler2D uH; uniform float uMelt; uniform vec3 uSun;
vec2 iuv(vec2 p){return (p+4.3)/8.6;}
float iH(vec2 p){return texture2D(uH,iuv(p)).r*uMelt;}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
// Soft self-shadow: walk the height field toward the window.
float iShadow(vec3 P){
  float s=1.,j=ign(gl_FragCoord.xy);
  for(int i=0;i<9;i++){
    float t=.012+(float(i)+j*.8)*.021;
    float over=iH(P.xz+uSun.xz*t)-(P.y+uSun.y*t);
    s=min(s,1.-smoothstep(-.10,.42,over/t));
    if(s<.02)break;
  }
  return s;
}
// Crease occlusion from two rings of neighbours.
float iAO(vec3 P){
  float o=0.;float a=ign(gl_FragCoord.xy+3.7)*.785;
  for(int i=0;i<8;i++){
    float t=a+float(i)*.7853982;vec2 d=vec2(cos(t),sin(t));
    o+=clamp((iH(P.xz+d*.035)-P.y)/.035,0.,1.2)*.6+clamp((iH(P.xz+d*.1)-P.y)/.1,0.,1.)*.75;
  }
  return 1./(1.+o*.30);
}
`;

/** The held tool's shadow: one small silhouette, softened with distance from the nozzle. */
export const hand = {
  uHand: { value: null },
  uHandM: { value: new THREE.Matrix4() },
  uHandOn: { value: 0 },
};
export const HAND_GLSL = /* glsl */ `
uniform sampler2D uHand;uniform mat4 uHandM;uniform float uHandOn;
float handShade(vec3 w){
  if(uHandOn<.5)return 1.;
  vec2 q=(uHandM*vec4(w,1.)).xy;vec2 a=abs(q-.5);if(max(a.x,a.y)>.49)return 1.;
  if(textureLod(uHand,q,5.).r<.004)return 1.; // nowhere near it: most of the screen leaves here
  float r=.0035+.052*smoothstep(.0,.5,length(q-.5)),l=max(0.,log2(r*512.*.55)),j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832,s=0.;
  for(int i=0;i<4;i++){float t=float(i)*2.3999632+j*.25;s+=textureLod(uHand,q+vec2(cos(t),sin(t))*r*sqrt((float(i)+.5)/4.)*.8,l).r;}
  return 1.-s/4.;
}
`;

const CH = THREE.ShaderChunk;
/** lights chunk where the window light is also shadowed by the icing itself */
export const LIGHTS = CH.lights_fragment_begin.replace(
  'getDirectionalLightInfo( directionalLight, directLight );',
  'getDirectionalLightInfo( directionalLight, directLight ); directLight.color *= gSun;'
);
