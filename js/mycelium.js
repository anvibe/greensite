/* The forest floor: click anywhere and a mycelium network grows, fruits and links up. */
import * as THREE from 'three';
import { loop, seeded, fbm, reduced } from './util.js';

const MAX_SEGMENTS = 14000, MAX_CAPS = 90, SPORES_PER_CAP = 14;
const height = (x, z) => (fbm(x * .45 + 3, z * .45) - .5) * .9 + (fbm(x * 2, z * 2) - .5) * .12;

export function forestFloor() {
  const canvas = document.querySelector('#floor-gl');
  const status = document.querySelector('#floor-status');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#080b06');
  scene.fog = new THREE.Fog('#080b06', 12, 24);
  const camera = new THREE.PerspectiveCamera(40, 1, .1, 60);
  camera.position.set(0, 9.5, 7); camera.lookAt(0, 0, .3);
  scene.add(new THREE.HemisphereLight('#8fa56a', '#0a0804', .9));
  const sun = new THREE.DirectionalLight('#dce8b0', 1.1); sun.position.set(-5, 6, 2); scene.add(sun);

  const rnd = seeded(73), dummy = new THREE.Object3D(), color = new THREE.Color();

  /* soil, litter and moss */
  const soil = new THREE.PlaneGeometry(30, 20, 220, 150).rotateX(-Math.PI / 2), sp = soil.attributes.position, tones = [];
  for (let i = 0; i < sp.count; i++) {
    const x = sp.getX(i), z = sp.getZ(i);
    sp.setY(i, height(x, z));
    color.set('#171208').lerp(new THREE.Color('#1c2a10'), THREE.MathUtils.smoothstep(fbm(x * .8, z * .8 + 9), .45, .7)).multiplyScalar(.7 + rnd() * .6);
    tones.push(color.r, color.g, color.b);
  }
  soil.setAttribute('color', new THREE.Float32BufferAttribute(tones, 3));
  soil.computeVertexNormals();
  scene.add(new THREE.Mesh(soil, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })));

  const scatter = (geo, count, scale, palette, lift) => {
    const m = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: .95, side: THREE.DoubleSide }), count);
    for (let i = 0; i < count; i++) {
      const x = (rnd() - .5) * 26, z = (rnd() - .5) * 17;
      dummy.position.set(x, height(x, z) + lift, z);
      dummy.rotation.set((rnd() - .5) * .7, rnd() * 6, (rnd() - .5) * .7);
      dummy.scale.setScalar(scale * (.4 + rnd()));
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
      m.setColorAt(i, color.set(palette[(rnd() * palette.length) | 0]));
    }
    scene.add(m);
  };
  scatter(new THREE.CircleGeometry(1, 6).scale(.5, 1, 1).rotateX(-Math.PI / 2), 1100, .17, ['#3b2c12', '#4a3a18', '#27300f', '#51401c'], .03);
  scatter(new THREE.IcosahedronGeometry(1, 0), 900, .06, ['#232017', '#34301f', '#191a10'], .02);
  scatter(new THREE.ConeGeometry(.3, 1, 4), 2400, .11, ['#33481a', '#4d6724', '#25360f'], .03);

  /* hyphae: one preallocated ring buffer of flat ribbons, revealed by birth time */
  const pos = new Float32Array(MAX_SEGMENTS * 18), birth = new Float32Array(MAX_SEGMENTS * 6).fill(1e9), across = new Float32Array(MAX_SEGMENTS * 6);
  const hyphae = new THREE.BufferGeometry()
    .setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage))
    .setAttribute('birth', new THREE.BufferAttribute(birth, 1).setUsage(THREE.DynamicDrawUsage))
    .setAttribute('across', new THREE.BufferAttribute(across, 1).setUsage(THREE.DynamicDrawUsage));
  const time = { value: 0 };
  const lines = new THREE.Mesh(hyphae, new THREE.ShaderMaterial({
    uniforms: { uTime: time }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'attribute float birth, across; varying float b, a; void main(){ b=birth; a=across; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform float uTime; varying float b, a;
      void main(){ float age = uTime - b; if (age < 0.) discard;
        float tip = exp(-age * 2.2);
        float pulse = pow(.5 + .5 * sin(b * 5. - uTime * 2.4), 12.);
        vec3 c = mix(vec3(.45,.62,.28), vec3(.93,1.,.68), max(tip, pulse * .8));
        float soft = 1. - abs(a);
        gl_FragColor = vec4(c * (.55 + tip * 1.2 + pulse * .6), soft * (.65 + .35 * tip)); }`,
  }));
  lines.frustumCulled = false;
  scene.add(lines);
  let cursor = 0, dirty = false;
  function segment(a, b, wa, wb, at) {
    const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz) || 1, nx = -dz / len, nz = dx / len;
    const corner = (p, w, side) => [p.x + nx * w * side, height(p.x, p.z) + .09, p.z + nz * w * side];
    const quad = [[a, wa, -1], [a, wa, 1], [b, wb, 1], [a, wa, -1], [b, wb, 1], [b, wb, -1]];
    quad.forEach(([p, w, side], i) => {
      pos.set(corner(p, w, side), cursor * 18 + i * 3);
      birth[cursor * 6 + i] = at + (p === b ? .06 : 0);
      across[cursor * 6 + i] = side;
    });
    cursor = (cursor + 1) % MAX_SEGMENTS;
    dirty = true;
  }

  /* fruiting bodies and their spores */
  const capGeo = new THREE.ConeGeometry(1.15, 1, 20, 4, true).translate(0, .35, 0);
  const capPos = capGeo.attributes.position;
  for (let i = 0; i < capPos.count; i++) { // round the cone into a bell cap
    const k = 1 - (capPos.getY(i) + .15), r = Math.hypot(capPos.getX(i), capPos.getZ(i)) || 1e-4;
    const round = Math.sin(Math.min(1, k) * Math.PI / 2) * 1.15 / r;
    if (k > .001) capPos.setXYZ(i, capPos.getX(i) * round, capPos.getY(i), capPos.getZ(i) * round);
  }
  capGeo.computeVertexNormals();
  const caps = new THREE.InstancedMesh(capGeo, new THREE.MeshStandardMaterial({ color: '#c99b62', emissive: '#6b5a1e', emissiveIntensity: .55, roughness: .4, side: THREE.DoubleSide }), MAX_CAPS);
  const stalks = new THREE.InstancedMesh(new THREE.CylinderGeometry(.22, .32, 1, 8).translate(0, .5, 0), new THREE.MeshStandardMaterial({ color: '#c9c8a4', emissive: '#3c4420' }), MAX_CAPS);
  caps.frustumCulled = stalks.frustumCulled = false;
  caps.count = stalks.count = 0;
  scene.add(caps, stalks);
  const fruit = [];
  let fruitCursor = 0;

  const sporePos = new Float32Array(MAX_CAPS * SPORES_PER_CAP * 3).fill(99);
  const sporeGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(sporePos, 3));
  const sporePoints = new THREE.Points(sporeGeo, new THREE.PointsMaterial({ color: '#d5e6a4', size: .05, transparent: true, opacity: .8, depthWrite: false, blending: THREE.AdditiveBlending }));
  sporePoints.frustumCulled = false;
  scene.add(sporePoints);

  /* growth */
  const nodes = [];           // {x, z, net}
  let tips = [], networks = 0, links = 0, now = 0, nextStep = 0;
  function inoculate(x, z) {
    const net = ++networks;
    for (let i = 0; i < 9; i++) tips.push({ x, z, a: (i / 9) * 6.283 + Math.random() * .4, w: .06, life: 22 + Math.random() * 20, net, linked: false });
    sprout(x, z, 1.35);
    report();
  }
  function sprout(x, z, size = 1) {
    fruit[fruitCursor] = { x, z, born: now + .4 + Math.random(), size: (.045 + Math.random() * .065) * size, tilt: (Math.random() - .5) * .35 };
    fruitCursor = (fruitCursor + 1) % MAX_CAPS;
  }
  const report = () => { status.textContent = `Networks ${networks} · Connections ${links}`; };

  function grow(at) {
    const next = [];
    for (const t of tips) {
      t.a += (Math.random() - .5) * .75;
      const nx = t.x + Math.cos(t.a) * .17, nz = t.z + Math.sin(t.a) * .17;
      const w = Math.max(.008, t.w * .955);
      const other = !t.linked && nodes.find((n) => n.net !== t.net && Math.abs(n.x - nx) < .22 && Math.abs(n.z - nz) < .22);
      segment({ x: t.x, z: t.z }, { x: nx, z: nz }, t.w * .5, w * .5, at);
      if (other) { // two networks meet
        segment({ x: nx, z: nz }, other, w * .6, .03, at);
        links++; sprout(other.x, other.z, 1.1); report();
        continue;
      }
      nodes.push({ x: nx, z: nz, net: t.net });
      if (nodes.length > 2500) nodes.shift();
      Object.assign(t, { x: nx, z: nz, w, life: t.life - 1 });
      if (Math.random() < .011) sprout(nx, nz);
      if (t.life > 0 && Math.abs(nx) < 13 && Math.abs(nz) < 8.5) {
        next.push(t);
        if (Math.random() < .09 && next.length < 150) next.push({ ...t, a: t.a + (Math.random() < .5 ? -1 : 1) * (.6 + Math.random() * .6), w: w * .75, life: t.life * .7 });
      }
    }
    tips = next;
  }

  const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3();
  function settle() { // with reduced motion, show the finished network at once
    while (tips.length) grow(now - 5);
    fruit.forEach((f) => { f.born = now - 5; });
    draw(now);
  }
  canvas.addEventListener('pointerdown', (e) => {
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
    if (!ray.ray.intersectPlane(plane, hit)) return;
    inoculate(hit.x, hit.z);
    if (reduced) settle();
  });
  document.querySelector('#sow').addEventListener('click', () => {
    inoculate((Math.random() - .5) * 8, (Math.random() - .5) * 5);
    if (reduced) settle();
  });

  let w = 0, h = 0, seededOnce = false;
  function draw(t) {
    now = t; time.value = t;
    if (canvas.clientWidth !== w || canvas.clientHeight !== h) {
      w = canvas.clientWidth; h = canvas.clientHeight;
      renderer.setSize(w, h, false);
      camera.aspect = w / h; camera.fov = w / h < 1 ? 58 : 40; camera.updateProjectionMatrix();
    }
    if (!seededOnce) {
      seededOnce = true;
      inoculate(-4.2, .6); inoculate(.4, -.8);
      if (reduced) { settle(); return; }
    }
    if (tips.length && t >= nextStep) { grow(t); nextStep = t + .055; }
    if (dirty) { for (const k of ['position', 'birth', 'across']) hyphae.attributes[k].needsUpdate = true; dirty = false; }

    caps.count = stalks.count = fruit.length;
    fruit.forEach((f, i) => {
      const k = THREE.MathUtils.clamp((t - f.born) / 1.4, 0, 1), s = f.size * (1 - (1 - k) ** 3), y = height(f.x, f.z);
      dummy.rotation.set(f.tilt, 0, f.tilt);
      dummy.position.set(f.x, y, f.z); dummy.scale.set(s * .75, s * 2.4, s * .75); dummy.updateMatrix(); stalks.setMatrixAt(i, dummy.matrix);
      dummy.position.set(f.x, y + s * 2.1, f.z); dummy.scale.set(s * 1.25, s * 1.1, s * 1.25); dummy.updateMatrix(); caps.setMatrixAt(i, dummy.matrix);
      for (let j = 0; j < SPORES_PER_CAP; j++) {
        const o = (i * SPORES_PER_CAP + j) * 3, life = (t * (.12 + (j % 5) * .025) + j * .618 + i * .37) % 1;
        sporePos[o] = k < .8 ? 99 : f.x + Math.sin(j * 2.4 + life * 4) * (.08 + life * .45);
        sporePos[o + 1] = y + s * 2.2 + life * 1.7;
        sporePos[o + 2] = f.z + Math.cos(j * 2.4 + life * 3) * (.08 + life * .35);
      }
    });
    caps.instanceMatrix.needsUpdate = stalks.instanceMatrix.needsUpdate = true;
    sporeGeo.attributes.position.needsUpdate = true;
    renderer.render(scene, camera);
  }
  loop(canvas, draw);
}
