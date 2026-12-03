/* Ecosystem evolution: one fallen beech on a block of forest floor, grown year by year. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { V, mat, mesh, tube, bladeGeometry, frond } from './specimens.js';
import { fbm, seeded, loop, reduced } from './util.js';

const FIRST = 2016, LAST = 2026, R = 3.2;
const clamp01 = THREE.MathUtils.clamp;
const grown = (year, born, span) => { const k = clamp01((year - born) / span, 0, 1); return k * k * (3 - 2 * k); };
const surface = (x, z) => (fbm(x * .9 + 3, z * .9) - .5) * .4;

/* illustrative sample data */
const KEYS = [2016, 2018, 2021, 2024, 2026];
const DATA = { moss: [4, 18, 52, 74, 86], fungi: [2, 9, 17, 14, 11], height: [0, .2, .9, 2.1, 3.4] };
const NOTES = [
  'The beech comes down in a winter storm. Bare bark, deep leaf litter, light reaching the floor.',
  'Bracket fungi and bonnets arrive. Their threads begin to soften the wood from inside.',
  'Moss closes over the trunk and holds water. Fern spores take, and seedlings root in the rot.',
  'The wood is now soft. Saplings compete for the gap and fungal variety starts to settle.',
  'The log is half soil. A young stand shades the ground where it fell.',
];
const at = (list, year) => {
  let i = 0;
  while (i < KEYS.length - 2 && year > KEYS[i + 1]) i++;
  return THREE.MathUtils.lerp(list[i], list[i + 1], clamp01((year - KEYS[i]) / (KEYS[i + 1] - KEYS[i]), 0, 1));
};

function build(scene) {
  const rnd = seeded(101), world = new THREE.Group(), dummy = new THREE.Object3D(), tint = new THREE.Color();
  const updates = [];   // each is called with the current year
  scene.add(world);

  /* the block: bumpy top, three soil horizons */
  const top = new THREE.CircleGeometry(R, 96, 0, Math.PI * 2).rotateX(-Math.PI / 2);
  const disc = new THREE.RingGeometry(0, R, 96, 24).rotateX(-Math.PI / 2), dp = disc.attributes.position;
  for (let i = 0; i < dp.count; i++) dp.setY(i, surface(dp.getX(i), dp.getZ(i)));
  disc.computeVertexNormals(); top.dispose();
  const ground = mesh(disc, mat('#2a2a14', { roughness: 1 }));
  ground.receiveShadow = true;
  world.add(ground);
  const wall = (y0, y1, color, wavy) => {
    const g = new THREE.CylinderGeometry(R, R, 1, 160, 1, true), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), upper = p.getY(i) > 0;
      p.setY(i, upper ? (y0 === 0 ? surface(x, z) : y0 + (fbm(x * 2, z * 2) - .5) * wavy) : y1 + (fbm(x * 2 + 7, z * 2) - .5) * wavy);
    }
    g.computeVertexNormals();
    world.add(mesh(g, mat(color, { roughness: 1 })));
  };
  wall(0, -.42, '#241b0e', .1);
  wall(-.38, -1.05, '#4a361d', .16);
  wall(-1.0, -1.7, '#6a5636', .12);
  world.add(mesh(new THREE.CircleGeometry(R, 96).rotateX(Math.PI / 2), mat('#4d3f28'), [0, -1.7, 0]));

  /* pebbles in the lower horizons */
  for (let i = 0; i < 90; i++) {
    const a = rnd() * 6.283;
    world.add(mesh(new THREE.IcosahedronGeometry(.025 + rnd() * .06, 0), mat('#8d7c5a'), [Math.cos(a) * R, -.6 - rnd() * 1.0, Math.sin(a) * R]));
  }

  /* below ground: roots thicken and fungal threads spread across the cut face */
  const onFace = (a, y, out = .015) => V(Math.cos(a) * (R + out), y, Math.sin(a) * (R + out));
  for (let i = 0; i < 16; i++) {
    let a = (i / 16) * 6.283 + rnd() * .3;
    const born = 2018 + rnd() * 4, points = [onFace(a, surface(Math.cos(a) * R, Math.sin(a) * R))];
    for (let k = 1; k <= 5; k++) { a += (rnd() - .5) * .14; points.push(onFace(a, -k * (.16 + rnd() * .1))); }
    const root = tube(points, .014 + rnd() * .014, mat('#c9b98c'), 40);
    world.add(root);
    updates.push((year) => root.geometry.setDrawRange(0, Math.floor(grown(year, born, 4) * 40) * 48));
  }
  const threads = [];
  for (let i = 0; i < 70; i++) {
    let a = rnd() * 6.283, y = -.08 - rnd() * .5, born = 2016.4 + rnd() * 4.5, heading = (rnd() - .5) * 3;
    for (let k = 0; k < 14; k++) {
      const from = onFace(a, y, .02);
      heading += (rnd() - .5) * 1.1;
      a += Math.cos(heading) * .028; y = clamp01(y + Math.sin(heading) * .07, -1.6, -.05);
      threads.push([born + k * .22, from, onFace(a, y, .02)]);
    }
  }
  threads.sort((p, q) => p[0] - q[0]);
  const web = new THREE.BufferGeometry().setFromPoints(threads.flatMap((t) => [t[1], t[2]]));
  world.add(new THREE.LineSegments(web, new THREE.LineBasicMaterial({ color: '#e9f3bd', transparent: true, opacity: .55 })));
  updates.push((year) => web.setDrawRange(0, threads.filter((t) => t[0] <= year).length * 2));

  /* instanced growth: every item has a birth year and appears at its own pace */
  const swarm = (geo, material, items, span = 1) => {
    const m = new THREE.InstancedMesh(geo, material, items.length);
    items.forEach((it, i) => m.setColorAt(i, tint.set(it.color)));
    m.receiveShadow = true;
    m.frustumCulled = false;
    world.add(m);
    updates.push((year) => {
      items.forEach((it, i) => {
        const k = it.dies ? 1 - grown(year, it.dies, 1.5) * (it.shrink ?? 1) : 1;
        dummy.position.copy(it.at);
        dummy.rotation.set(...it.turn);
        dummy.scale.setScalar(Math.max(1e-4, it.size * grown(year, it.born, span) * k));
        dummy.updateMatrix();
        m.setMatrixAt(i, dummy.matrix);
      });
      m.instanceMatrix.needsUpdate = true;
    });
    return m;
  };
  const pick = (list) => list[(rnd() * list.length) | 0];
  const turn = (tilt) => [(rnd() - .5) * tilt, rnd() * 6.283, (rnd() - .5) * tilt];
  const spot = (limit = R - .12) => {
    const a = rnd() * 6.283, r = Math.sqrt(rnd()) * limit, x = Math.cos(a) * r, z = Math.sin(a) * r;
    return V(x, surface(x, z), z);
  };

  /* last autumn's litter slowly rots away */
  swarm(new THREE.CircleGeometry(1, 6).scale(.5, 1, 1).rotateX(-Math.PI / 2), mat('#ffffff', { roughness: .9 }),
    Array.from({ length: 1100 }, () => ({ at: spot().add(V(0, .025 + rnd() * .02)), turn: turn(.6), size: .07 + rnd() * .09, born: 2000, dies: 2016.5 + rnd() * 9, shrink: .8, color: pick(['#7a5a28', '#8f6c30', '#5d4620', '#9a7a3a']) })));

  /* the fallen beech: bark turns green, then slumps into the soil */
  const log = new THREE.Group();
  const bark = mat('#8a7456', { roughness: .95 });
  const trunk = new THREE.CylinderGeometry(.5, .58, 4.4, 48, 40, false), tp = trunk.attributes.position;
  for (let i = 0; i < tp.count; i++) {
    const x = tp.getX(i), y = tp.getY(i), z = tp.getZ(i), a = Math.atan2(x, z);
    const k = 1 + (fbm(a * 5, y * 2.5) - .5) * .28;
    tp.setX(i, x * k); tp.setZ(i, z * k);
  }
  trunk.computeVertexNormals(); trunk.rotateZ(Math.PI / 2);
  const stem = mesh(trunk, bark);
  stem.castShadow = stem.receiveShadow = true;
  log.add(stem);
  for (const side of [-1, 1]) for (const [r, color] of [[.42, '#c4a06a'], [.3, '#a98552'], [.17, '#c4a06a'], [.06, '#8a6a40']]) {
    log.add(mesh(new THREE.CircleGeometry(r, 40).rotateY(side * Math.PI / 2), mat(color), [side * (2.205 + (.5 - r) * .006), 0, 0]));
  }
  log.position.set(-.1, .46, .35);
  log.rotation.y = .32;
  world.add(log);
  const fresh = new THREE.Color('#8a7456'), rotten = new THREE.Color('#3a2c19');
  updates.push((year) => {
    const rot = grown(year, 2017, 9);
    log.scale.set(1, 1 - rot * .42, 1 + rot * .08);
    log.position.y = .46 - rot * .24;
    bark.color.copy(fresh).lerp(rotten, rot);
  });
  const onLog = (u, a, lift = 0) => V(u * 2.15, Math.cos(a) * (.54 + lift), Math.sin(a) * (.54 + lift));

  /* moss creeps along the trunk from one end, then out over the ground */
  const mossColors = ['#6f9a22', '#8fbc2c', '#557a1c', '#a6c94a'];
  const tuft = new THREE.IcosahedronGeometry(1, 1).scale(1, .6, 1);
  const logMoss = Array.from({ length: 1500 }, () => {
    const u = rnd() * 2 - 1, a = (rnd() - .5) * 2.6;
    return { at: onLog(u, a, -.02), turn: [a, rnd() * 6, 0], size: .035 + rnd() * .06, born: 2016.2 + (u + 1) * 2 + Math.abs(a) * 1.3 + rnd() * 1.8, color: pick(mossColors) };
  });
  const onTrunk = swarm(tuft, mat('#ffffff', { roughness: 1 }), logMoss, 1.4);
  log.add(onTrunk);
  swarm(tuft, mat('#ffffff', { roughness: 1 }), Array.from({ length: 1300 }, () => {
    const p = spot(), near = Math.abs(p.z - .35 + p.x * .33);
    return { at: p, turn: turn(.4), size: .03 + rnd() * .07, born: 2018 + near * 2 + rnd() * 3.5, color: pick(mossColors) };
  }), 1.8);

  /* fungi: a flush of brackets and bonnets that thins out as the wood is used up */
  const cap = new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, .7, 1);
  for (let c = 0; c < 11; c++) {
    const u = rnd() * 1.8 - .9, side = rnd() < .75 ? 1 : -1, a = side * (.7 + rnd() * .8), colour = pick(['#d9a05b', '#e8d9a8', '#c4673a', '#f0e8d0']);
    const born = 2016.8 + rnd() * 3.5, dies = born + 3 + rnd() * 6;
    const cluster = new THREE.Group();
    const skin = mat(colour, { roughness: .5, emissive: colour, emissiveIntensity: .12 });
    for (let i = 0; i < 3 + (rnd() * 4) | 0; i++) {
      const r = .05 + rnd() * .1, h = .06 + rnd() * .16, m = new THREE.Group();
      m.add(mesh(new THREE.CylinderGeometry(r * .22, r * .3, h, 8), mat('#e6dcc0'), [0, h / 2, 0]), mesh(cap, skin, [0, h, 0]));
      m.children[1].scale.setScalar(r);
      m.children[1].castShadow = true;
      m.position.set((rnd() - .5) * .4, (rnd() - .5) * .08, (rnd() - .5) * .18);
      cluster.add(m);
    }
    cluster.position.copy(onLog(u, a, -.03));
    cluster.rotation.x = a * .35;
    log.add(cluster);
    updates.push((year) => cluster.scale.setScalar(Math.max(1e-4, grown(year, born, .8) * (1 - grown(year, dies, 1.5)))));
  }

  /* ferns unroll where the soil stays damp */
  const green = mat('#6f9d28', { emissive: '#121f02' }), rib = mat('#7d9030');
  [[-1.9, 1.5, 2018.4], [1.6, 1.8, 2019.2], [-.3, 2.35, 2020.5], [2.45, .5, 2020], [-2.5, -.4, 2019.6], [.6, -1.1, 2021.2]].forEach(([x, z, born], n) => {
    const fern = new THREE.Group();
    for (let i = 0; i < 7; i++) {
      const f = frond(.75 + rnd() * .35, .45 + rnd() * .4, 15, green, rib, .6, .24);
      f.rotation.y = (i / 7) * 6.283 + n;
      f.traverse((o) => { o.castShadow = true; });
      fern.add(f);
    }
    fern.position.set(x, surface(x, z), z);
    world.add(fern);
    updates.push((year) => fern.scale.setScalar(Math.max(1e-4, grown(year, born, 3.5))));
  });

  /* saplings race for the light gap */
  const wood = mat('#8d7a58'), leafShape = bladeGeometry(1, .6);
  const leafMat = mat('#ffffff', { roughness: .6, emissive: '#0d1702' });
  [[-1.5, -1.35, 2017.6, 3.1], [.5, -2.1, 2019, 2.4], [1.9, -.9, 2018.4, 2.75], [-2.3, .9, 2021, 1.5], [1.1, 1.15, 2022, 1.2]].forEach(([x, z, born, tall]) => {
    const sapling = new THREE.Group();
    const trunkLine = [V(), V((rnd() - .5) * .2, tall * .5), V((rnd() - .5) * .25, tall)];
    const pole = tube(trunkLine, .025 + tall * .012, wood, 20);
    pole.castShadow = true;
    sapling.add(pole);
    const count = Math.round(tall * 130);
    const crown = new THREE.InstancedMesh(leafShape, leafMat, count);
    for (let i = 0; i < count; i++) {
      const h = .35 + rnd() * .68, spread = tall * .27 * Math.sin(Math.PI * Math.min(.97, h * .85)) * Math.sqrt(rnd()), a = rnd() * 6.283;
      dummy.position.set(Math.cos(a) * spread, h * tall, Math.sin(a) * spread);
      dummy.rotation.set(...turn(1.2));
      dummy.scale.setScalar(.12 + rnd() * .12);
      dummy.updateMatrix();
      crown.setMatrixAt(i, dummy.matrix);
      crown.setColorAt(i, tint.set(pick(['#5c8a24', '#7fab30', '#9cc443', '#436b1c'])));
    }
    crown.castShadow = true;
    sapling.add(crown);
    sapling.position.set(x, surface(x, z), z);
    world.add(sapling);
    updates.push((year) => sapling.scale.setScalar(Math.max(1e-4, grown(year, born, LAST + .5 - born))));
  });

  return { world, setYear: (year) => updates.forEach((f) => f(year)) };
}

function succession() {
  const canvas = document.querySelector('#succession-gl');
  const range = document.querySelector('#year');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(26, 1, .1, 100);
  scene.add(new THREE.HemisphereLight('#dfeac4', '#2a2112', 1.5));
  const sun = new THREE.DirectionalLight('#fff3cf', 2.8);
  sun.position.set(-4, 7, 4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1536, 1536);
  Object.assign(sun.shadow.camera, { left: -4.5, right: 4.5, top: 4.5, bottom: -4.5 });
  sun.shadow.bias = -.0005;
  sun.shadow.normalBias = .02;
  const back = new THREE.DirectionalLight('#9fcf5a', 1.2);
  back.position.set(5, 2, -4);
  scene.add(sun, back);
  const { world, setYear } = build(scene);

  /* controls */
  const play = document.querySelector('#play'), marks = [...document.querySelectorAll('[data-year]')];
  const note = document.querySelector('#year-note'), label = document.querySelector('#year-now');
  const out = { moss: document.querySelector('#r-moss'), fungi: document.querySelector('#r-fungi'), height: document.querySelector('#r-height') };
  let year = FIRST, goal = reduced ? 2021 : FIRST, playing = !reduced, shown = -1, angle = .5, drag = null, last = 0, noted = -1, w = 0, h = 0;

  const readouts = () => {
    label.textContent = Math.floor(year + .02);
    out.moss.textContent = Math.round(at(DATA.moss, year));
    out.fungi.textContent = Math.round(at(DATA.fungi, year));
    out.height.textContent = at(DATA.height, year).toFixed(1);
    let i = 0;
    KEYS.forEach((k, n) => { if (year >= k - .05) i = n; });
    if (i !== noted) {
      noted = i;
      note.textContent = NOTES[i];
      marks.forEach((b, n) => b.setAttribute('aria-pressed', n === i));
    }
  };
  const setPlaying = (on) => {
    playing = on;
    play.textContent = on ? '❚❚' : '▶';
    play.setAttribute('aria-label', on ? 'Pause the years' : 'Play the years');
  };

  /* Fit the fully grown plot into the space the text leaves free, whatever angle it is turned to. */
  const head = document.querySelector('.succ-head'), foot = document.querySelector('.succ-foot'), figures = document.querySelector('.succ-readouts');
  const outline = [[3.2, -1.7], [3.2, .25], [2.75, 3.9]]  // [radius, height]: soil base, ground, sapling tops
    .flatMap(([r, y]) => Array.from({ length: 24 }, (_, i) => V(Math.cos(i / 24 * Math.PI * 2) * r, y, Math.sin(i / 24 * Math.PI * 2) * r)));
  let framed = '';
  function frameScene() {
    const key = [w, h, head.offsetHeight].join();
    if (key === framed) return;
    framed = key;
    /* far enough to hold the whole block in tall and wide panels alike */
    const distance = Math.max(20, 19 / Math.max(.45, camera.aspect));
    camera.position.set(0, distance * .43, distance * .9);
    camera.lookAt(0, -.4, 0);
    camera.clearViewOffset();
    camera.zoom = 1;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    const seen = outline.map((p) => p.clone().project(camera));
    const low = Math.min(...seen.map((p) => p.y)), high = Math.max(...seen.map((p) => p.y));
    const reach = Math.max(...seen.map((p) => Math.abs(p.x))) * w / 2;
    const phone = innerWidth <= 900;
    /* the title only gets in the way if the plot is wide enough to run under it */
    const top = phone || w / 2 - reach < head.offsetLeft + head.offsetWidth + 12 ? head.offsetTop + head.offsetHeight + 12 : 16;
    const bottom = (phone ? figures.offsetTop : foot.offsetTop) - 6;
    const ceiling = 1 - (2 * top) / h, floor = 1 - (2 * bottom) / h;
    camera.zoom = Math.min(1, (ceiling - floor) / (high - low));
    const shift = (ceiling + floor) / 2 - ((high + low) / 2) * camera.zoom;
    camera.setViewOffset(w, h, 0, (shift * h) / 2, w, h);
  }

  function draw(t) {
    const dt = Math.max(0, Math.min(t - (last || t), .05)); last = t;
    if (canvas.clientWidth !== w || canvas.clientHeight !== h) {
      w = canvas.clientWidth; h = canvas.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    if (playing) { // ten years in about twenty seconds, resting at the end before starting over
      goal += dt * .5;
      if (goal > LAST + 2.5) goal = FIRST;
      range.value = Math.min(goal, LAST);
    }
    year = reduced ? Math.min(goal, LAST) : year + (Math.min(goal, LAST) - year) * Math.min(1, dt * 5);
    if (Math.abs(year - shown) > .004) { setYear(year); readouts(); shown = year; }
    frameScene();
    if (drag === null && !reduced) angle += dt * .06;
    world.rotation.y = angle;
    renderer.render(scene, camera);
  }
  const redraw = () => { if (reduced) requestAnimationFrame((ms) => draw(ms / 1000)); };

  range.addEventListener('input', () => { setPlaying(false); goal = Number(range.value); redraw(); });
  marks.forEach((b) => b.addEventListener('click', () => { setPlaying(false); goal = range.value = Number(b.dataset.year); redraw(); }));
  play.addEventListener('click', () => {
    if (reduced) return;
    if (!playing) goal = year >= LAST - .05 ? FIRST : year;
    setPlaying(!playing);
  });
  canvas.addEventListener('pointerdown', (e) => { drag = e.clientX; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => { if (drag === null) return; angle += (e.clientX - drag) * .008; drag = e.clientX; redraw(); });
  for (const type of ['pointerup', 'pointercancel']) canvas.addEventListener(type, () => { drag = null; });

  range.value = goal;
  setPlaying(playing);
  loop(canvas, draw);
}

try { succession(); } catch (err) { console.error('succession scene failed', err); }
