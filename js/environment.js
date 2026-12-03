/* Procedural 3D forest interior: ground, trunks, ferns, mossy rocks, glowing fungi and mist. */
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { fbm, seeded } from './util.js';

const FOG = new THREE.Color('#172610');
const smooth = THREE.MathUtils.smoothstep;

const pathX = (z) => 1.4 + Math.sin(z * .12) * 2.5 * smooth(-z, 0, 20);
export function ground(x, z) {
  const d = Math.abs(x - pathX(z));
  return -.2 + Math.max(0, d - 4) * .2 + (fbm(x * .35, z * .35) - .5) * 1.1 * smooth(d, .5, 3.5) + smooth(-z, 40, 80) * fbm(x * .06, z * .06) * 6;
}

/* A tall trunk with flared roots and a gentle lean. */
function trunkGeometry(seed) {
  const g = new THREE.CylinderGeometry(.55, 1, 1, 14, 24, true).translate(0, .5, 0), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(x, z);
    const k = 1 + Math.max(0, .12 - y) * 7 * (.5 + .5 * Math.sin(a * 5 + seed)) + (fbm(a * 5 + seed, y * 18) - .5) * .45;
    p.setXYZ(i, x * k + Math.sin(y * 3 + seed) * .8 * y, y, z * k);
  }
  g.computeVertexNormals();
  return g;
}

export function rockGeometry(detail = 5) {
  const raw = new THREE.IcosahedronGeometry(1, detail);
  raw.deleteAttribute('normal'); raw.deleteAttribute('uv');
  const g = mergeVertices(raw), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    v.multiplyScalar(.7 + fbm(v.x * 1.7 + 5, v.y * 1.7 + v.z * 1.9) * .6 + fbm(v.x * 6 + v.z * 4, v.y * 6 - v.z * 3) * .13);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

/* A fern frond fan made of thin leaflets. */
function fernGeometry() {
  const pos = [], rnd = seeded(9);
  for (let f = 0; f < 7; f++) {
    const a = (f / 7) * Math.PI * 2, reach = .7 + rnd() * .4;
    const spine = (t) => new THREE.Vector3(Math.cos(a) * t * reach, Math.sin(t * 2.3) * .6 * reach, Math.sin(a) * t * reach);
    for (let i = 1; i < 12; i++) {
      const p = spine(i / 12), q = spine((i + .7) / 12), len = .2 * (1 - i / 13);
      for (const side of [-1, 1]) {
        const tip = p.clone().add(new THREE.Vector3(-Math.sin(a) * side * len, -len * .25, Math.cos(a) * side * len));
        pos.push(...p.toArray(), ...q.toArray(), ...tip.toArray());
      }
    }
  }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

const NOISE = `
  float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
  float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
  float fbm(vec2 p){ return noise(p)*.55 + noise(p*2.1)*.3 + noise(p*4.3)*.15; }`;

/* clearing: keeps tall growth away from a specimen standing at (0, z) and out of the sightline */
export function createEnvironment({ seed = 3, clearing = null, skyGlow = 1 } = {}) {
  const blocked = (x, z) => clearing !== null && Math.abs(x) < clearing.radius && z > clearing.z - 1.6;
  const rnd = seeded(seed);
  const scene = new THREE.Scene();
  scene.background = FOG;
  scene.fog = new THREE.FogExp2(FOG, .028);
  const camera = new THREE.PerspectiveCamera(46, 1, .1, 200);
  const time = { value: 0 };

  scene.add(new THREE.HemisphereLight('#b7cf93', '#0a0c06', 1.15));
  const moon = new THREE.DirectionalLight('#e6f0bc', 2.5); moon.position.set(-8, 12, -6);
  const fill = new THREE.DirectionalLight('#5f7c52', .8); fill.position.set(6, 4, 8);
  scene.add(moon, fill);

  /* sky with a pale break in the cloud above the valley */
  const sky = new THREE.Mesh(new THREE.SphereGeometry(150, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uFog: { value: FOG }, uGlow: { value: skyGlow } },
    vertexShader: 'varying vec3 d; void main(){ d=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform vec3 uFog; uniform float uGlow; varying vec3 d; ${NOISE}
      void main(){ float glow = exp(-dot(d.xy-vec2(.02,.17), d.xy-vec2(.02,.17))*11.) * step(d.z,0.);
        float cloud = fbm(d.xy*7.);
        vec3 c = mix(uFog, vec3(.012,.022,.01), smoothstep(.12,.6,d.y));
        c += vec3(.27,.34,.17) * glow * (.65 + cloud*.7) * uGlow;
        gl_FragColor = vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  }));
  scene.add(sky);

  /* terrain */
  const land = new THREE.PlaneGeometry(130, 110, 260, 220).rotateX(-Math.PI / 2).translate(0, 0, -42);
  const lp = land.attributes.position;
  for (let i = 0; i < lp.count; i++) lp.setY(i, ground(lp.getX(i), lp.getZ(i)));
  land.computeVertexNormals();
  const terrain = new THREE.Mesh(land, new THREE.MeshStandardMaterial({ color: '#141b0d', roughness: 1 }));
  terrain.receiveShadow = true;
  scene.add(terrain);

  /* instancing helper */
  const dummy = new THREE.Object3D(), tint = new THREE.Color();
  function scatter(geo, material, count, place) {
    const mesh = new THREE.InstancedMesh(geo, material, count);
    let n = 0;
    for (let tries = 0; n < count && tries < count * 8; tries++) {
      dummy.position.set(0, 0, 0); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1);
      const color = place(dummy);
      if (!color) continue;
      dummy.updateMatrix();
      mesh.setMatrixAt(n, dummy.matrix);
      mesh.setColorAt(n, tint.set(color));
      n++;
    }
    mesh.count = n;
    mesh.frustumCulled = false;
    scene.add(mesh);
  }

  /* old-growth trunks, open down the middle */
  const bark = new THREE.MeshStandardMaterial({ roughness: 1 });
  for (const variant of [1, 2]) {
    scatter(trunkGeometry(variant * 2.3), bark, 85, (o) => {
      const z = -3 - rnd() ** .9 * 62, x = (rnd() - .5) * (30 - z * 1.15);
      const d = Math.abs(x - pathX(z));
      if (d < 4 + smooth(z, -16, -3) * 3) return null;
      const r = .18 + rnd() ** 2 * .75;
      o.position.set(x, ground(x, z) - .3, z);
      o.scale.set(r, 15 + rnd() * 10, r);
      o.rotation.set((rnd() - .5) * .1, rnd() * 6, (rnd() - .5) * .13);
      return ['#2a2a1c', '#33351f', '#22251a', '#384028'][(rnd() * 4) | 0];
    });
  }

  /* high canopy */
  scatter(new THREE.CircleGeometry(1, 6).scale(.5, 1, 1), new THREE.MeshStandardMaterial({ roughness: .9, side: THREE.DoubleSide }), 3200, (o) => {
    const z = -10 - rnd() * 55, x = (rnd() - .5) * (36 - z);
    const y = 7 + rnd() * 9 + Math.max(0, 5 - Math.abs(x)) * .8;
    o.position.set(x, y, z);
    o.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
    o.scale.setScalar(.3 + rnd() * .9);
    return ['#1d2c14', '#2c4019', '#141f0f', '#3b5220'][(rnd() * 4) | 0];
  });

  /* mossy rocks along the clearing */
  const stone = new THREE.MeshStandardMaterial({ roughness: .95 });
  const rock = rockGeometry(4);
  scatter(rock, stone, 520, (o) => {
    const z = 6 - rnd() ** 1.7 * 44, side = rnd() < .5 ? -1 : 1;
    const off = 1.25 + rnd() ** 1.6 * 6, x = pathX(z) + side * off;
    if (blocked(x, z)) return null;
    const s = (.07 + rnd() ** 2.6 * .46) * (off < 1.8 ? .6 : 1);
    o.position.set(x, ground(x, z) + s * .15, z);
    o.scale.set(s * (1 + rnd() * .6), s * (.45 + rnd() * .35), s * (1 + rnd() * .4));
    o.rotation.set(rnd() * .4, rnd() * 6, rnd() * .4);
    return ['#243016', '#1a2110', '#33441c', '#2b2d1f', '#40521f'][(rnd() * 5) | 0];
  });
  scatter(fernGeometry(), new THREE.MeshStandardMaterial({ roughness: .7, side: THREE.DoubleSide }), 1500, (o) => {
    const z = 6.5 - rnd() ** 1.5 * 30, side = rnd() < .5 ? -1 : 1, x = pathX(z) + side * (1.5 + rnd() ** 1.3 * 10);
    if (blocked(x, z)) return null;
    o.position.set(x, ground(x, z) - .05, z);
    o.scale.setScalar(.3 + rnd() ** 1.5 * 1.1); o.rotation.y = rnd() * 6;
    return ['#33501c', '#4a6b24', '#243817', '#5f7d2c'][(rnd() * 4) | 0];
  });

  /* overhanging foliage, top left: drooping sprays of small leaves */
  const leaf = new THREE.CircleGeometry(.07, 5).scale(.42, 1.5, 1);
  const sprays = Array.from({ length: 70 }, () => {
    const start = new THREE.Vector3(-8.6 + rnd() ** 1.3 * 4.8, 7 - rnd() * 1.4, -1.5 + rnd() * 2.5);
    const drop = (.5 + rnd() * 1.9) * (1 - Math.max(0, start.x + 6) * .2);
    return new THREE.CatmullRomCurve3([start,
      start.clone().add(new THREE.Vector3(.25 + rnd() * .3, -drop * .45, 0)),
      start.clone().add(new THREE.Vector3(.3 + rnd() * .4, -drop, 0))]);
  });
  scatter(leaf, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .55 }), 5200, (o) => {
    sprays[(rnd() * sprays.length) | 0].getPoint(rnd(), o.position);
    o.position.x += (rnd() - .5) * .3; o.position.y += (rnd() - .5) * .16; o.position.z += (rnd() - .5) * .3;
    o.rotation.set((rnd() - .5) * 1.6, rnd() * 3, (rnd() - .5) * 2);
    o.scale.setScalar(.45 + rnd() * .8);
    return ['#22361a', '#3b5724', '#172612', '#57712c'][(rnd() * 4) | 0];
  });

  /* leaf litter */
  scatter(new THREE.CircleGeometry(1, 5).scale(.09, .16, 1).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ roughness: .8, side: THREE.DoubleSide }), 2600, (o) => {
    const z = 7 - rnd() ** 1.4 * 24, x = pathX(z) + (rnd() - .5) * 11;
    o.position.set(x, ground(x, z) + .04, z);
    o.rotation.set((rnd() - .5) * .8, rnd() * 6, (rnd() - .5) * .8);
    o.scale.setScalar(.5 + rnd());
    return ['#4a3b18', '#5a4a1e', '#303a14', '#6b5226', '#26300f'][(rnd() * 5) | 0];
  });

  /* clusters of small glowing mushrooms */
  const clusters = Array.from({ length: 22 }, () => {
    const z = 4 - rnd() * 24, side = rnd() < .5 ? -1 : 1;
    return [pathX(z) + side * (1.8 + rnd() * 5), z];
  });
  const stems = [];
  const capShape = new THREE.SphereGeometry(1, 12, 8, 0, Math.PI * 2, 0, Math.PI * .5);
  scatter(capShape, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), 130, (o) => {
    const [cx, cz] = clusters[(rnd() * clusters.length) | 0];
    const x = cx + (rnd() - .5) * .8, z = cz + (rnd() - .5) * .8, h = .1 + rnd() * .32;
    if (blocked(x, z)) return null;
    o.position.set(x, ground(x, z) + h, z);
    o.scale.setScalar(.03 + rnd() * .09);
    stems.push([x, ground(x, z), z, h]);
    return ['#8fd45a', '#c8e87a', '#5fbf6a', '#e0b660'][(rnd() * 4) | 0];
  });
  let stem = 0;
  scatter(new THREE.CylinderGeometry(.012, .018, 1, 5).translate(0, .5, 0), new THREE.MeshStandardMaterial({ roughness: .8 }), stems.length, (o) => {
    const [x, y, z, h] = stems[stem++ % stems.length];
    o.position.set(x, y, z); o.scale.y = h;
    return '#8a9a66';
  });

  /* mist banks */
  [[-6, 1.2, .2], [-14, 1.5, .34], [-24, 2.4, .42], [-38, 4, .5], [-56, 7, .5]].forEach(([z, y, strength], i) => {
    const mist = new THREE.Mesh(new THREE.PlaneGeometry(26 - z * 1.8, y * 3), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uTime: time, uStrength: { value: strength }, uSeed: { value: i * 7.3 } },
      vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform float uTime, uStrength, uSeed; varying vec2 u; ${NOISE}
        void main(){ float n = fbm(vec2(u.x*7. + uTime*.045 + uSeed, u.y*3. - uTime*.015));
          float edge = smoothstep(0.,.35,u.y) * smoothstep(1.,.4,u.y) * smoothstep(0.,.2,u.x) * smoothstep(1.,.8,u.x);
          gl_FragColor = vec4(.22,.31,.17, edge * smoothstep(.25,.85,n) * uStrength);
          #include <colorspace_fragment>
        }`,
    }));
    mist.position.set(0, y * .55, z);
    scene.add(mist);
  });

  /* veil used to bring the valley up out of darkness */
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false,
    uniforms: { uDark: { value: 0 } },
    vertexShader: 'void main(){ gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: 'uniform float uDark; void main(){ gl_FragColor=vec4(.002,.005,.001,uDark); }',
  }));
  veil.frustumCulled = false; veil.renderOrder = 10;
  scene.add(veil);

  /* eye: a level camera at that height with a fixed lens, so a foreground object stays composed */
  function update(t, { aspect, pointer = { x: 0, y: 0 }, light = 1, eye = null }) {
    time.value = t;
    camera.aspect = aspect;
    camera.fov = eye === null && aspect < 1 ? 62 : 46;
    camera.position.set(pointer.x * .35, (eye ?? 2.35) + pointer.y * .18, 9.5);
    camera.lookAt(0, eye ?? 2.05, -14);
    camera.updateProjectionMatrix();
    veil.material.uniforms.uDark.value = (1 - light) * .85;
  }
  return { scene, camera, update };
}
