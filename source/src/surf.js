// One hook for all custom surfaces: a PBR material plus GLSL snippets.
//   color  : edit `diffuseColor`      rough : edit `roughnessFactor`
//   metal  : edit `metalnessFactor`   normal: set `wn` (world normal)
//   sun    : set `gSun`               ao    : set `ao`
import * as THREE from 'three';
import { NOISE } from './gpu.js';
import { LIGHTS, HAND_GLSL, hand } from './field.js';

let n = 0;
export function surf(params, p = {}, Mat = THREE.MeshStandardMaterial) {
  const m = new Mat(params);
  const key = 'surf' + ++n;
  m.onBeforeCompile = (s) => {
    const lit = p.hand === true;
    Object.assign(s.uniforms, p.uniforms || {}, lit ? hand : {});
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vW;varying vec3 vO;varying vec2 vU;\n${p.vpars || ''}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${p.vnormal || ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${p.vertex || ''}`)
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
vO=position;vU=uv;
vec4 _w=vec4(transformed,1.);
#ifdef USE_INSTANCING
_w=instanceMatrix*_w;
#endif
vW=(modelMatrix*_w).xyz;`
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying vec3 vW;varying vec3 vO;varying vec2 vU;vec3 gSun=vec3(1.);\n${NOISE}\n${lit ? HAND_GLSL : ''}\n${p.pars || ''}`
      )
      .replace('#include <map_fragment>', `#include <map_fragment>\n${p.color || ''}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${p.rough || ''}`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n${p.metal || ''}`)
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>\n${
          p.normal
            ? `{vec3 wn=inverseTransformDirection(normal,viewMatrix);${p.normal}\nnormal=normalize((viewMatrix*vec4(normalize(wn),0.)).xyz);nonPerturbedNormal=normal;}`
            : ''
        }${p.sun || ''}${lit ? 'gSun*=handShade(vW);' : ''}`
      )
      .replace('#include <lights_fragment_begin>', LIGHTS)
      .replace(
        '#include <aomap_fragment>',
        p.ao ? `{float ao=1.;${p.ao}\nreflectedLight.indirectDiffuse*=ao;reflectedLight.directDiffuse*=mix(1.,ao,.35);reflectedLight.indirectSpecular*=ao*ao;}` : ''
      );
  };
  m.customProgramCacheKey = () => key;
  return m;
}
