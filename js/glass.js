/* Glass interior: a see-through twin of the specimen showing its veins, the sap rising and its roots.
   It shows above the sweep line and inside the lens; the living surface shows everywhere else. */
import * as THREE from 'three';
import { uniforms } from './particles.js';
import { seeded } from './util.js';
import { GLASS } from './specimens.js';

const vertexShader = `attribute float aGrow; attribute vec3 aInk; varying float vGrow; varying vec3 vInk, vNormal, vView;
  void main(){ vGrow = aGrow; vInk = aInk; vec4 mv = modelViewMatrix * vec4(position, 1.);
    vNormal = normalMatrix * normal; vView = -mv.xyz; gl_Position = projectionMatrix * mv; }`;

const fragmentShader = `uniform float uTime, uLine, uHover, uDrawn; uniform vec2 uBrush, uRes; varying float vGrow; varying vec3 vInk, vNormal, vView;
  float stroke(float d, float w){ return 1. - smoothstep(w * .5, w * 1.6, d); }
  void main(){
    vec2 ndc = gl_FragCoord.xy / uRes * 2. - 1.;
    float lens = step(length((ndc - uBrush) * vec2(uRes.x / uRes.y, 1.)), .218 * uHover) * step(.001, uHover);
    if (lens < .5 && (ndc.y < uLine || vGrow > uDrawn)) discard;
    float pulse = pow(fract(vGrow * 3.2 - uTime * .55), 6.);          // sap, climbing
    float rim = pow(1. - abs(dot(normalize(vNormal), normalize(vView))), 2.);
    vec3 glass = vec3(.03, .2, .16) * (.3 + rim);
    vec3 vessel = vec3(.45, .9, .3) * (.3 + 1.9 * pulse);
    vec3 color; float solid;                                           // how much it covers what is behind
    float u = vInk.x, across = abs(vInk.y - .5);
    if (vInk.z > 3.5) {                                                 // ribbed cap: meridians and a lit rim
      float ribs = stroke(abs(fract(u * 36.) - .5), fwidth(u * 36.) * .6);
      color = glass * .8 + vec3(.14, .55, .42) * rim * .7 + vessel * ribs * .6;
      solid = .34 + .3 * ribs;
    } else if (vInk.z > 2.5) {                                          // filaments: thousands of them, so keep each faint
      color = vessel * .16 + vec3(.08, .3, .24); solid = .3;
    } else if (vInk.z > 1.5) {                                          // shell: a clear body with a bright edge
      color = glass + vec3(.14, .55, .42) * rim * rim + vessel * pulse * .12;
      solid = .26 + .35 * rim;
    } else if (vInk.z > .5) {                                           // stems and roots are all vessel
      color = vessel * (.45 + .6 * rim); solid = .7;
    } else {
      float edge = stroke(.5 - across, fwidth(vInk.y) * 1.2);
      float mid = stroke(across, fwidth(vInk.y) * .9) * step(u, .9);
      float side = stroke(abs(fract(u * 7. - across * 3.4) - .5), fwidth(u * 7.) * .6) * step(across, .4);
      float vein = max(mid, side * .5);
      color = glass + vec3(.14, .55, .42) * edge * .55 + vessel * vein;
      solid = .34 + .4 * max(vein, edge * .6);
    }
    color += vec3(.3, .42, .24) * pow(abs(normalize(vNormal).y), 2.) * .55;   // catching the light from above
    color += vec3(.3, .5, .18) * exp(-pow((ndc.y - uLine) * 34., 2.)) * (1. - lens);
    gl_FragColor = vec4(color, solid);     // premultiplied: stacked leaves stay legible instead of adding to white
  }`;

const material = (depthTest) => new THREE.ShaderMaterial({
  uniforms: { uTime: uniforms.uTime, uLine: uniforms.uLine, uHover: uniforms.uHover, uDrawn: uniforms.uDrawn, uBrush: uniforms.uBrush, uRes: uniforms.uRes },
  vertexShader, fragmentShader, transparent: true, depthWrite: false, depthTest, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
});

/* roots, in the specimen's own units: the soil is at y = -2.95. aGrow runs below zero, so sap climbs out of them. */
function roots(skin) {
  const rnd = seeded(5), group = new THREE.Group();
  const root = (from, heading, length, radius, grow, depth) => {
    const mid = from.clone().add(new THREE.Vector3(Math.cos(heading) * length * .45, -length * .35, Math.sin(heading) * length * .45));
    const end = mid.clone().add(new THREE.Vector3(Math.cos(heading + (rnd() - .5)) * length * .4, -length * (.25 + rnd() * .3), Math.sin(heading) * length * .4));
    end.y = Math.max(end.y, -4.15);
    const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([from, mid, end]), 14, radius, 5);
    const uv = geo.attributes.uv, n = uv.count;
    geo.setAttribute('aGrow', new THREE.Float32BufferAttribute(Array.from({ length: n }, (_, i) => grow - uv.getX(i) * .14), 1));
    geo.setAttribute('aInk', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [0, 0, 1]).flat(), 3));
    group.add(new THREE.Mesh(geo, skin));
    if (depth < 3) for (let i = 0; i < 2; i++) root(end.y > -4 ? end : mid, heading + (rnd() - .5) * 2.2, length * .68, radius * .65, grow - .13, depth + 1);
  };
  for (let i = 0; i < 6; i++) root(new THREE.Vector3(0, -2.95, 0), i * 1.05 + rnd() * .5, 1.15, .035, 0, 1);
  return group;
}

/* Inside the lens the forest dims, so the glass reads against dark. Drawn before the glass. */
function dimmer() {
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: { uHover: uniforms.uHover, uBrush: uniforms.uBrush, uRes: uniforms.uRes },
    vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `uniform float uHover; uniform vec2 uBrush, uRes;
      void main(){ float d = length((gl_FragCoord.xy / uRes * 2. - 1. - uBrush) * vec2(uRes.x / uRes.y, 1.));
        if (uHover < .001 || d > .218 * uHover) discard;
        gl_FragColor = vec4(.002, .012, .009, .78); }`,
    transparent: true, depthWrite: false, depthTest: false,
  }));
  veil.frustumCulled = false;
  veil.userData.ghost = true;
  veil.renderOrder = 5;
  return veil;
}

/* Parts that don't bring their own aGrow / aInk get them here: grown by height, drawn by kind
   (mesh.userData.glass, see GLASS in specimens.js; otherwise tubes are vessels and the rest shells). */
function prepare(group, meshes) {
  group.updateMatrixWorld(true);
  const inverse = group.matrixWorld.clone().invert(), box = new THREE.Box3(), toGroup = new THREE.Matrix4();
  for (const m of meshes) {
    m.geometry.computeBoundingBox();
    box.union(m.geometry.boundingBox.clone().applyMatrix4(toGroup.multiplyMatrices(inverse, m.matrixWorld)));
  }
  const low = box.min.y, span = box.max.y - low, p = new THREE.Vector3();
  for (const m of meshes) {
    const geo = m.geometry;
    if (geo.attributes.aGrow) continue;
    const kind = m.userData.glass ?? (geo.type === 'TubeGeometry' ? GLASS.vessel : GLASS.shell);
    const { position, uv } = geo.attributes, grow = new Float32Array(position.count), ink = new Float32Array(position.count * 3);
    toGroup.multiplyMatrices(inverse, m.matrixWorld);
    for (let i = 0; i < position.count; i++) {
      grow[i] = THREE.MathUtils.clamp((p.fromBufferAttribute(position, i).applyMatrix4(toGroup).y - low) / span, 0, 1);
      ink.set([uv.getX(i), uv.getY(i), kind], i * 3);
    }
    geo.setAttribute('aGrow', new THREE.BufferAttribute(grow, 1));
    geo.setAttribute('aInk', new THREE.BufferAttribute(ink, 3));
  }
}

/* Give every mesh of the specimen a glass twin, and add the roots. */
export function addGlass(group) {
  const skin = material(true), through = material(false);    // roots are seen through the bowl
  const meshes = [];
  group.traverse((o) => { if (o.isMesh) meshes.push(o); });
  prepare(group, meshes);
  for (const mesh of meshes) {
    mesh.userData.casts = mesh.castShadow;
    const twin = new THREE.Mesh(mesh.geometry, skin);
    twin.userData.ghost = true;
    twin.renderOrder = 6;
    mesh.add(twin);
  }
  const below = roots(through);
  below.traverse((o) => { o.userData.ghost = true; o.renderOrder = 7; });
  group.add(below, dimmer());
}
