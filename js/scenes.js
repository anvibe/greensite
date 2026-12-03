/* All WebGL scenes. Every model is built from primitives in code. */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createEnvironment, ground as groundAt } from './environment.js';
import { createFraming } from './framing.js';
import { uniforms, surfaceCloud, spores, atmosphere, dissolvable } from './particles.js';
import { SPECIMENS, V, mat, mesh, bladeGeometry } from './specimens.js';
import { forestFloor } from './mycelium.js';
import { loop, seeded, reduced } from './util.js';

function stage(canvas, { fov = 35, z = 10 } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .04).texture;
  scene.environmentIntensity = .35;
  const camera = new THREE.PerspectiveCamera(fov, 1, .1, 100);
  camera.position.z = z;
  const key = new THREE.DirectionalLight('#f4f6dc', 2.2); key.position.set(-3, 5, 4);
  const rim = new THREE.DirectionalLight('#9fcf5a', 1.8); rim.position.set(4, 1, -3);
  scene.add(key, rim, new THREE.AmbientLight('#4c5a3c', .8));
  let w = 0, h = 0;
  const resize = () => {
    if (canvas.clientWidth === w && canvas.clientHeight === h) return false;
    w = canvas.clientWidth; h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    return true;
  };
  return { renderer, scene, camera, resize, size: () => [w, h] };
}

/* ---------- hero ---------- */
/* One world, one camera: the specimen's bowl stands on the forest floor. */
const SPOT = 2.5;                        // where the bowl stands, towards the camera (which is at z = 9.5)
const FIT = .856;                        // model units to world units at that distance
const FLOOR = groundAt(0, SPOT) - .02;

function contactShadow() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d'), g = ctx.createRadialGradient(64, 64, 8, 64, 64, 64);
  g.addColorStop(0, 'rgba(0,0,0,.85)'); g.addColorStop(.55, 'rgba(0,0,0,.5)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
  return mesh(new THREE.PlaneGeometry(3.2, 3.2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
}

function hero() {
  const canvas = document.querySelector('#hero-gl');
  const section = canvas.closest('.hero');
  const { renderer, scene: studio, size, resize } = stage(canvas);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const env = createEnvironment({ clearing: { z: SPOT, radius: 2.7 }, skyGlow: .5 });
  const { scene, camera } = env;
  scene.environment = studio.environment;   // soft reflections for the bowl and leaves
  scene.environmentIntensity = .22;

  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), .3, .45, .9));
  composer.addPass(new OutputPass());

  /* a warm pool of light on the specimen, casting real shadows onto the forest floor */
  const sun = new THREE.SpotLight('#f1f6d2', 95, 22, .46, .85, 2);
  sun.position.set(-3.4, FLOOR + 6.5, SPOT + 3);
  sun.target.position.set(0, FLOOR + .8, SPOT);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1536, 1536);
  sun.shadow.bias = -.0004;
  sun.shadow.normalBias = .02;
  const glow = new THREE.PointLight('#b6e05a', 2.2, 4.5, 2);     // the living plant lights its surroundings
  glow.position.set(0, FLOOR + 1.35, SPOT + .5);
  const back = new THREE.DirectionalLight('#9fcf5a', .7);
  back.position.set(4, 1, -3);
  scene.add(sun, sun.target, glow, back);

  const rig = new THREE.Group(), turn = new THREE.Group();
  rig.add(turn); scene.add(rig);

  /* a smooth dark bowl; its base sits at y = 0 and its rim at y = .83 */
  const plinth = new THREE.Group();
  const outline = [[0, 0], [.62, 0], [.86, .06], [1.06, .24], [1.15, .5], [1.13, .7], [1.07, .81], [1.0, .84], [.95, .79], [.93, .68], [0, .68]];
  const bowl = mesh(new THREE.LatheGeometry(outline.map(([x, y]) => new THREE.Vector2(x, y)), 96), mat('#23271c', { roughness: .4, metalness: .3 }));
  bowl.castShadow = bowl.receiveShadow = true;
  plinth.add(bowl);

  const rnd = seeded(2), dummy = new THREE.Object3D(), tint = new THREE.Color();
  const carpet = (count, size, palette, place) => {
    const m = new THREE.InstancedMesh(bladeGeometry(1, .62), mat('#ffffff', { roughness: .65, emissive: '#091002' }), count);
    for (let i = 0; i < count; i++) {
      dummy.scale.setScalar(size * (.55 + rnd()));
      place(dummy.position, dummy.scale);
      dummy.rotation.set((rnd() - .5) * 1.1, rnd() * 6.283, rnd() * .8 - .1);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
      m.setColorAt(i, tint.set(palette[(rnd() * palette.length) | 0]));
    }
    m.frustumCulled = false;
    m.receiveShadow = true;
    return m;
  };
  plinth.add(carpet(480, .13, ['#8fb52e', '#6f9622', '#a8c945'], (p) => { // sprouts filling the bowl
    const a = rnd() * 6.283, r = Math.sqrt(rnd()) * .86;
    p.set(Math.cos(a) * r, .72 + rnd() * .08 + (1 - r) * .07, Math.sin(a) * r);
  }));
  const shadow = contactShadow();
  scene.add(plinth, shadow);

  /* low leaves growing out of the terrain, shorter right around the bowl */
  scene.add(carpet(8000, .19, ['#3f6118', '#2c4712', '#587d1f', '#1f340d', '#749a28'], (p, s) => {
    const x = (rnd() - .5) * 18, z = -3.5 + rnd() * 8;
    const room = THREE.MathUtils.smoothstep(Math.hypot(x, z - SPOT), .8, 2.4);
    s.multiplyScalar(.6 + .4 * room);
    p.set(x, groundAt(x, z) + rnd() ** 2 * (.06 + .22 * room), z);
  }));

  /* two little mushroom families beside the bowl */
  const capSkin = mat('#c9bc7e', { roughness: .5, emissive: '#2c2810' }), stalkSkin = mat('#a99c6c');
  const families = [[-1, [[0, .36, .17], [.18, .42, .14], [-.2, .28, .13], [.06, .2, .13], [.45, .25, .1]]], [1, [[0, .25, .16], [.23, .33, .14], [-.18, .19, .11]]]]
    .map(([side, list]) => {
      const family = new THREE.Group();
      for (const [dx, h, r] of list) {
        const stalk = mesh(new THREE.CylinderGeometry(r * .3, r * .42, h, 10), stalkSkin, [dx, h / 2, dx * .4]);
        const cap = mesh(new THREE.SphereGeometry(r, 20, 10, 0, Math.PI * 2, 0, Math.PI * .5).scale(1, .8, 1), capSkin, [dx, h - .02, dx * .4]);
        stalk.castShadow = cap.castShadow = true;
        family.add(stalk, cap);
      }
      scene.add(family);
      return { family, side };
    });

  const framing = createFraming();
  scene.add(framing.group);

  /* light shafts */
  const shaftMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: uniforms.uTime },
    vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform float uTime; varying vec2 u; void main(){ float a=pow(sin(u.x*3.14159),3.)*u.y*(1.-pow(u.y,8.)); a*=.78+.22*sin(u.x*23.+uTime*.7)*sin(u.x*9.-uTime*.4); gl_FragColor=vec4(.85,.92,.48,a*.12); }',
  });
  for (let i = 0; i < 4; i++) {
    const s = mesh(new THREE.PlaneGeometry(.4 + i * .28, 13), shaftMat, [-2.2 + i * .55, 2.8, 1 - i * .15]);
    s.rotation.z = .55 + i * .045;
    scene.add(s);
  }

  const narrowScreen = innerWidth < 900, density = narrowScreen ? .45 : 1;
  const air = atmosphere(Math.round(9000 * density));
  const shed = spores(Math.round(6000 * density));
  air.renderOrder = shed.renderOrder = 20;   // drawn after the veil that darkens the intro
  scene.add(air);
  turn.add(shed);

  let index = 0, current, specimen, cloud, age = 0, intro = 5, now = 0, paused = reduced, spin = 0, drag = null, redraw;
  const origin = V(), pointer = { x: 0, y: 0 }, eased = { x: 0, y: 0 };
  const ray = new THREE.Raycaster(), cursorAt = new THREE.Vector2(), bounds = new THREE.Box3();
  let hovering = false;
  const two = (n) => String(n).padStart(3, '0');
  /* slideshow: each specimen holds for a while once it has grown, then the next one takes over */
  const HOLD = 7;
  const switcher = document.querySelector('.switcher'), progress = switcher.querySelector('.slide-progress');
  let held = 0;

  function show(i, { first = false, auto = false } = {}) {
    held = 0;
    progress.style.scale = '0 1';
    index = (i + SPECIMENS.length) % SPECIMENS.length;
    for (const old of [current, cloud]) {
      if (!old) continue;
      turn.remove(old);
      old.traverse((o) => { o.geometry?.dispose(); o.material?.dispose?.(); });
    }
    const [name, behaviour, build] = SPECIMENS[index];
    specimen = build();
    current = specimen.group;
    specimen.tick(0, 1); // sample the cloud from the grown form
    current.traverse((o) => {
      if (!o.isMesh) return;
      dissolvable(o.material);
      o.castShadow = !o.material.transparent;
      o.receiveShadow = true;
    });
    cloud = surfaceCloud(current, Math.round(24000 * density));
    cloud.renderOrder = 20;
    turn.add(current, cloud);
    shed.userData.set(specimen.emitters);
    intro = first ? 5.2 : 3;
    age = reduced ? intro + 10 : 0;
    document.querySelector('#specimen-name').setAttribute('aria-live', auto ? 'off' : 'polite'); // don't announce every slide
    document.querySelector('#specimen-name').textContent = name;
    document.querySelector('#specimen-note').textContent = `${name} — ${behaviour}`;
    document.querySelector('#specimen-count').textContent = `Specimen ${two(index + 1)} / ${two(SPECIMENS.length)}`;
    dispatchEvent(new CustomEvent('specimen', { detail: index }));
    redraw?.();
  }

  const frame = (dt) => {
    resize();
    const [w, h] = size(), narrow = w < 900, ratio = renderer.getPixelRatio();
    composer.setPixelRatio(ratio); composer.setSize(w, h);
    uniforms.uPixel.value = ((h * ratio) / 800) * (7 / 11);
    uniforms.uAspect.value = w / h;
    uniforms.uRes.value.set(Math.floor(w * ratio), Math.floor(h * ratio));
    /* a level camera this high puts the foot of the bowl near the bottom of the screen */
    const eye = FLOOR + (narrow ? 1.95 : 2.67);
    const potScale = (narrow ? .62 : 1) * FIT;
    const scale = [.6, .41, .46, .44, .6, .56][index] * potScale;
    plinth.position.set(0, FLOOR, SPOT);
    plinth.scale.setScalar(potScale);
    shadow.position.set(0, FLOOR + .1, SPOT);
    shadow.scale.setScalar(potScale);
    families.forEach(({ family, side }) => {
      family.position.set(side * (narrow ? .98 : 2.5), groundAt(side * 2.5, SPOT + .4), SPOT + .4);
      family.scale.setScalar(narrow ? .55 : 1);
    });
    rig.position.set(0, FLOOR + .78 * potScale + 2.9 * scale, SPOT);
    rig.scale.setScalar(scale);
    air.position.y = eye - .5;
    specimen.tick(uniforms.uTime.value, Math.min(1, age / (intro * 1.15)));

    /* intro: gather the points, then let the solid surface sweep outward */
    const k = Math.min(age / intro, 1);
    const sweep = THREE.MathUtils.smoothstep(k, .3, .92);
    uniforms.uAssemble.value = Math.min(k / .42, 1);
    uniforms.uReveal.value = k >= 1 ? 50 : sweep * 6.6 * rig.scale.x; // life grows up from the soil
    uniforms.uGlow.value = 1 - THREE.MathUtils.smoothstep(k, .82, 1);
    shed.material.uniforms.uSpray.value = .55 + .45 * (index === 1 ? 1 : .4);

    eased.x += (pointer.x - eased.x) * Math.min(1, dt * 3);
    eased.y += (pointer.y - eased.y) * Math.min(1, dt * 3);
    env.update(uniforms.uTime.value, { aspect: w / h, eye, pointer: eased, light: section.dataset.intro ? .25 + .75 * THREE.MathUtils.smoothstep(k, .2, 1) : 1 });
    framing.update(uniforms.uTime.value, { aspect: w / h, eye, lensZ: 9.5, fov: camera.fov });
    scene.updateMatrixWorld();
    camera.updateMatrixWorld();
    uniforms.uOrigin.value.copy(turn.localToWorld(origin.set(0, -3, 0)));

    /* is the cursor on the specimen? ease the brush in and out */
    let over = false;
    if (hovering && drag === null && k >= 1) {
      ray.setFromCamera(cursorAt.set(pointer.x, pointer.y), camera);
      over = ray.ray.intersectsBox(bounds.setFromObject(current));
    }
    const ease = reduced ? 1 : Math.min(1, dt * 6);
    uniforms.uHover.value += ((over ? 1 : 0) - uniforms.uHover.value) * ease;
    if (!over && uniforms.uHover.value < .01) uniforms.uHover.value = 0;
    if (hovering) uniforms.uBrush.value.lerp(cursorAt.set(pointer.x, pointer.y), reduced ? 1 : Math.min(1, dt * 12));

    composer.render();
  };

  loop(canvas, (t) => {
    const dt = Math.max(0, Math.min(t - (now || t), .05)); now = t;
    uniforms.uTime.value = t;
    age += dt;
    if (age > intro) delete section.dataset.intro;
    if (!paused && drag === null) spin += dt * .2;
    const swing = index === 0 || index === 3 || index === 5; // flat forms sway instead of spinning
    turn.rotation.y = swing ? Math.sin(spin * 1.4) * .3 : spin;
    rig.rotation.set(.03, 0, 0);
    frame(dt);

    /* the slideshow waits while someone is exploring the specimen or using the keyboard on the switcher */
    const waiting = paused || reduced || drag !== null || age < intro || uniforms.uHover.value > 0 || switcher.querySelector(':focus-visible');
    if (!waiting) {
      held += dt;
      progress.style.scale = `${Math.min(1, held / HOLD)} 1`;
      if (held >= HOLD) show(index + 1, { auto: true });
    }
  });

  redraw = () => { if (reduced) requestAnimationFrame(() => { turn.rotation.y = index === 0 || index === 3 || index === 5 ? 0 : spin; frame(1); }); };
  if (!reduced) section.dataset.intro = 'on';
  show(0, { first: true });
  addEventListener('pickspecimen', (e) => { if (e.detail !== index) show(e.detail); });

  section.addEventListener('pointermove', (e) => {
    const r = section.getBoundingClientRect();
    pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1;
    pointer.y = 1 - ((e.clientY - r.top) / r.height) * 2;
    hovering = !e.target.closest('a, button, .gauge');
    if (!reduced) uniforms.uPointer.value.set(pointer.x, pointer.y);
    else redraw();
  });
  section.addEventListener('pointerleave', () => { hovering = false; pointer.x = pointer.y = 0; uniforms.uPointer.value.set(9, 9); redraw(); });
  document.querySelectorAll('[data-step]').forEach((b) => b.addEventListener('click', () => show(index + Number(b.dataset.step))));
  const pause = document.querySelector('#pause');
  const label = () => { pause.textContent = paused ? '▶' : '❚❚'; pause.setAttribute('aria-label', paused ? 'Play slideshow' : 'Pause slideshow'); };
  pause.addEventListener('click', () => { paused = !paused; label(); });
  label();
  canvas.addEventListener('pointerdown', (e) => { drag = e.clientX; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => { if (drag === null) return; spin += (e.clientX - drag) * .008; drag = e.clientX; redraw(); });
  for (const type of ['pointerup', 'pointercancel']) canvas.addEventListener(type, () => { drag = null; });
}

for (const build of [hero, forestFloor]) {
  try { build(); } catch (err) { console.error(`${build.name} scene failed`, err); }
}
