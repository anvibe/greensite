/* GPU particle systems for the hero. All motion runs in the vertex shader. */
import * as THREE from 'three';
import { MeshSurfaceSampler } from 'three/addons/math/MeshSurfaceSampler.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { seeded } from './util.js';

/* Shared by every system, and by the solid materials that dissolve in. */
export const uniforms = {
  uTime: { value: 0 },
  uAssemble: { value: 0 },  // 0 scattered, 1 gathered onto the surface
  uReveal: { value: 0 },    // radius of the solid region around uOrigin
  uGlow: { value: 1 },      // brightness of the dissolve edge
  uOrigin: { value: new THREE.Vector3() },
  uPixel: { value: 1 },
  uPointer: { value: new THREE.Vector2(9, 9) },
  uAspect: { value: 1 },
  uHover: { value: 0 },                     // 0..1 while the cursor is on the specimen
  uBrush: { value: new THREE.Vector2() },   // eased cursor position, clip space
  uRes: { value: new THREE.Vector2(1, 1) }, // drawing buffer size
  uGlass: { value: 0 },     // 1 for a specimen with a glass interior
  uDrawn: { value: 2 },     // how far the rising sap has traced it, along aGrow
  uLine: { value: 2 },      // screen height of the sweep: alive below, glass above
};

/* How strongly the cursor is "undoing" a point: shared by the solid surface and its particles. */
const BRUSH = `float brush(vec2 ndc, float aspect){
  vec2 d = (ndc - uBrush) * vec2(aspect, 1.);
  float wobble = sin(d.x*34. + uTime*2.1) * sin(d.y*29. - uTime*1.7) * .018 + sin((d.x+d.y)*71. + uTime*3.) * .007;
  return (.16 * uHover - length(d) - wobble) * step(.001, uHover);   // positive inside the brush
}`;

const FRAGMENT = `varying float vAlpha; varying vec3 vColor;
  void main(){ float d = length(gl_PointCoord - .5);
    float a = smoothstep(.5, .08, d) * vAlpha;
    if (a < .01) discard;
    gl_FragColor = vec4(vColor * a, a); }`;

const HEAD = `attribute vec4 seed; uniform float uTime, uAssemble, uReveal, uPixel, uAspect, uHover; uniform vec3 uOrigin; uniform vec2 uPointer, uBrush;
  varying float vAlpha; varying vec3 vColor;
  float parting = 1.;   // how much the cursor pushes this system aside
  ${BRUSH}
  void emit(vec3 world, float size){
    vec4 mv = viewMatrix * vec4(world, 1.);
    gl_Position = projectionMatrix * mv;
    vec2 away = gl_Position.xy / gl_Position.w - uPointer;   // the cursor parts the spray
    away.x *= uAspect;
    float push = smoothstep(.28, 0., length(away)) * parting;
    gl_Position.xy += normalize(away + 1e-5) * push * .09 * gl_Position.w * vec2(1./uAspect, 1.);
    gl_PointSize = size * 1.65 * uPixel / -mv.z;
  }`;

function system(count, vertex, { extra = {}, position, seedValue = 1 } = {}) {
  const rnd = seeded(seedValue), geo = new THREE.BufferGeometry();
  geo.setAttribute('seed', new THREE.Float32BufferAttribute(Array.from({ length: count * 4 }, rnd), 4));
  geo.setAttribute('position', new THREE.BufferAttribute(position || new Float32Array(count * 3), 3));
  const points = new THREE.Points(geo, new THREE.ShaderMaterial({
    uniforms: { ...uniforms, ...extra },
    vertexShader: HEAD + vertex,
    fragmentShader: FRAGMENT,
    transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending,
  }));
  points.frustumCulled = false;
  return points;
}

/* Point cloud sampled evenly over a model; lives in the model's local space. */
export function surfaceCloud(root, count) {
  root.updateMatrixWorld(true);
  const inverse = root.matrixWorld.clone().invert(), parts = [];
  root.traverse((o) => {
    if (!o.isMesh) return;
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    const only = new THREE.BufferGeometry().setAttribute('position', g.attributes.position.clone());
    parts.push(only.applyMatrix4(inverse.clone().multiply(o.matrixWorld)));
    g.dispose();
  });
  const merged = mergeGeometries(parts);
  const sampler = new MeshSurfaceSampler(new THREE.Mesh(merged)).setRandomGenerator(seeded(8)).build();
  const pos = new Float32Array(count * 3), p = new THREE.Vector3();
  for (let i = 0; i < count; i++) { sampler.sample(p); p.toArray(pos, i * 3); }
  merged.dispose(); parts.forEach((g) => g.dispose());

  return system(count, `void main(){
      vec3 home = (modelMatrix * vec4(position, 1.)).xyz;
      float k = clamp(uAssemble * 1.7 - seed.x * .7, 0., 1.);
      k = 1. - pow(1. - k, 3.);
      vec3 scatter = home + (seed.yzw - .5) * vec3(9., 6., 5.) + vec3(0., 2.5 * seed.x, 0.);
      vec3 world = mix(scatter, home, k);
      float solid = smoothstep(.05, -.35, distance(home, uOrigin) - uReveal);   // 1 once revealed
      float loose = step(.8, seed.w);                                           // a few keep drifting
      float life = fract(uTime * (.12 + seed.x * .2) + seed.y);
      world += (seed.xyz - .5) * (.035 + .5 * life * loose * solid);
      world.y += sin(uTime * 2. + seed.x * 30.) * .012 - life * life * .8 * loose * solid;
      float twinkle = .65 + .35 * sin(uTime * (2. + seed.z * 5.) + seed.y * 40.);
      vAlpha = twinkle * mix(.85, loose * (1. - life) * .8, solid) * smoothstep(0., .15, uAssemble);
      vColor = mix(vec3(.5,.66,.27), vec3(.93,.98,.74), seed.z);

      // under the cursor the surface comes apart again, still hugging its own shape
      vec4 clip = projectionMatrix * viewMatrix * vec4(home, 1.);
      float h = smoothstep(-.025, .07, brush(clip.xy / clip.w, uAspect));
      float phase = uTime * (1.3 + seed.x) + seed.y * 6.2832;
      world += vec3(sin(phase + home.y * 5.), cos(phase * .8 + home.x * 5.), sin(phase * 1.1 + home.z * 5.)) * (.02 + seed.z * seed.z * .09) * h;
      vAlpha = mix(vAlpha, .8 * twinkle, h);
      parting = 0.;
      emit(world, (9. + seed.y * 18.) * (1. + .25 * h));
    }`, { position: pos });
}

/* Spores and pollen shed by the current specimen. Child of the rotating group.
   Each emitter is [x, y, z, radius]. */
export function spores(count) {
  const emitters = Array.from({ length: 4 }, () => new THREE.Vector4());
  const points = system(count, `uniform vec4 uEmit[4]; uniform int uCount; uniform float uSpray;
    void main(){
      vec4 e = uEmit[int(seed.w * float(uCount)) % 4];
      float life = fract(uTime * (.05 + seed.x * .1) + seed.y);
      float a = seed.z * 6.2832 + life * (1.5 + seed.x * 2.) + uTime * .08;
      float r = e.w * (.25 + sqrt(fract(seed.x * 7.31)) * .75 + life * life * (.5 + seed.y));
      float rise = (fract(seed.z * 5.7) - .38) * life * 3.2;
      vec3 local = e.xyz + vec3(cos(a) * r + life * life * 1.3, rise + sin(life * 11. + seed.z * 9.) * .12, sin(a) * r);
      vec3 world = (modelMatrix * vec4(local, 1.)).xyz;
      vAlpha = sin(life * 3.1416) * (.55 + .45 * sin(uTime * 2.5 + seed.y * 50.)) * uSpray * smoothstep(.35, 1., uAssemble);
      vColor = mix(vec3(.62,.8,.3), vec3(.97,.98,.8), seed.x);
      emit(world, 5. + seed.x * seed.x * 22.);
    }`, { extra: { uEmit: { value: emitters }, uCount: { value: 1 }, uSpray: { value: 1 } }, seedValue: 21 });
  points.userData.set = (list) => {
    list.slice(0, 4).forEach((e, i) => emitters[i].set(...e));
    points.material.uniforms.uCount.value = Math.min(4, list.length);
  };
  return points;
}

/* Pollen and mist droplets filling the air at every depth. */
export function atmosphere(count) {
  return system(count, `void main(){
      vec3 world = (seed.xyz - .5) * vec3(24., 12., 12.);
      world.y = mod(world.y - uTime * (.05 + seed.w * .16) + 6., 12.) - 6.;
      world.x += sin(uTime * .25 + seed.w * 20.) * .45;
      float firefly = step(.975, seed.w);
      float twinkle = .5 + .5 * sin(uTime * (.8 + seed.x * 2.5) + seed.y * 60.);
      vAlpha = mix(.12 + .38 * twinkle, twinkle, firefly);
      vColor = mix(vec3(.78,.86,.55), vec3(1.,.86,.45), firefly);
      emit(world, mix(4. + seed.w * 11., 30., firefly));
    }`, { seedValue: 55 });
}

/* Make a lit material appear only inside the reveal radius, with a glowing edge. */
export function dissolvable(material) {
  material.onBeforeCompile = (shader) => {
    for (const k of ['uReveal', 'uOrigin', 'uGlow', 'uTime', 'uHover', 'uBrush', 'uRes', 'uGlass', 'uLine']) shader.uniforms[k] = uniforms[k];
    shader.vertexShader = 'varying vec3 vWorld;\n' + shader.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\n vWorld = (modelMatrix * vec4(transformed, 1.)).xyz;');
    shader.fragmentShader = 'uniform float uReveal, uGlow, uTime, uHover, uGlass, uLine; uniform vec3 uOrigin; uniform vec2 uBrush, uRes; varying vec3 vWorld;\n' + BRUSH + '\n' + shader.fragmentShader
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n float gap = uReveal - distance(vWorld, uOrigin); if (gap < 0.) discard;\n float inside = brush(gl_FragCoord.xy / uRes * 2. - 1., uRes.x / uRes.y); if (inside > 0. && uGlass < .5) discard;\n if (uGlass > .5) { vec2 ndc = gl_FragCoord.xy / uRes * 2. - 1.; if (ndc.y > uLine || (uHover > .001 && length((ndc - uBrush) * vec2(uRes.x / uRes.y, 1.)) < .218 * uHover)) discard; }')
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\n gl_FragColor.rgb += vec3(.9,1.5,.45) * (smoothstep(.2, 0., gap) * uGlow + smoothstep(-.035, 0., inside) * step(.001, uHover) * (1. - uGlass));');
  };
  material.needsUpdate = true;
}
