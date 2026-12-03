/* The six living specimens. Each returns { group, emitters, tick(time, grown) }.
   Models stand on y = -2.9 and reach about y = 1.6. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { seeded, fbm } from './util.js';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .6, metalness: .05, side: THREE.DoubleSide, ...o });
export const mesh = (geo, material, pos) => { const m = new THREE.Mesh(geo, material); if (pos) m.position.set(...pos); return m; };
/* how a part looks as glass: leaf (veins, from uv), vessel, shell, filament (thin and dense), ribbed (a cap) */
export const GLASS = { leaf: 0, vessel: 1, shell: 2, filament: 3, ribbed: 4 };
const as = (kind, m) => { m.userData.glass = GLASS[kind]; return m; };
export const tube = (points, radius, material, segments = 40) =>
  mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), segments, radius, 8), material);
const ease = (x) => 1 - Math.pow(1 - THREE.MathUtils.clamp(x, 0, 1), 3);
const UP = V(0, 1, 0);

/* a pointed leaf blade lying along +x */
export function bladeGeometry(length, width, curl = .15) {
  const g = new THREE.PlaneGeometry(1, 1, 8, 4), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) + .5, v = p.getY(i) * 2;
    const half = Math.sin(Math.PI * Math.min(.98, u * .92 + .04)) ** .8 * width * .5 * (1 - .1 * Math.abs(Math.sin(u * 26)));
    p.setXYZ(i, u * length, v * v * half * .35 - u * u * curl * length, v * half);
  }
  g.computeVertexNormals();
  return g;
}

/* What the glass interior needs for each vertex: how far along the plant it is (aGrow, 0 at the soil),
   and where it lies on its own leaf or stem (aInk: along, across, 1 for stem). */
function inkable(geo, grow, stem = 0) {
  const n = geo.attributes.position.count, uv = geo.attributes.uv;
  geo.setAttribute('aGrow', new THREE.Float32BufferAttribute(Array.from({ length: n }, (_, i) => grow(i)), 1));
  geo.setAttribute('aInk', new THREE.Float32BufferAttribute(Array.from({ length: n }, (_, i) => [uv.getX(i), uv.getY(i), stem]).flat(), 3));
}

/* one frond: a bowed stem carrying paired leaflets */
export function frond(reach, rise, leaflets, material, stemMaterial, roll = 0, leafScale = .3) {
  const spine = new THREE.CatmullRomCurve3([V(), V(reach * .25, rise * .75), V(reach * .62, rise), V(reach, rise * .68)]);
  const parts = [];
  for (let i = 1; i < leaflets; i++) {
    const t = i / leaflets, at = spine.getPoint(t), dir = spine.getTangent(t);
    const len = reach * leafScale * Math.sin(Math.PI * Math.min(.95, t * .85 + .1)) * (1 - t * .35);
    for (const side of [-1, 1]) {
      const leaf = bladeGeometry(len, len * .3);
      inkable(leaf, (k) => t * .78 + (leaf.attributes.position.getX(k) / len) * .22); // read before the leaf is turned
      leaf.rotateY(-side * 1.15);
      leaf.rotateX(roll); // tip the blade towards the viewer
      leaf.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(1), V(dir.x, dir.y, 0).normalize()));
      leaf.translate(at.x, at.y, at.z);
      parts.push(leaf);
    }
  }
  const g = new THREE.Group();
  const stalk = new THREE.TubeGeometry(spine, 30, .028, 6);
  inkable(stalk, (k) => stalk.attributes.uv.getX(k) * .8, 1);
  g.add(mesh(mergeGeometries(parts), material), mesh(stalk, stemMaterial));
  return g;
}

function fern() {
  const group = new THREE.Group();
  const greens = ['#8fbd24', '#6f9d18', '#aed336'].map((c) => mat(c, { emissive: '#172802', roughness: .55 }));
  const stem = mat('#8ca832', { emissive: '#1d2c04' });
  /* [reach, rise, heading]: a fan that opens towards the viewer */
  const fan = [[3.9, 1.35, .05], [3.8, 1.4, Math.PI - .08], [3.3, 2.75, -.25], [3.2, 2.85, Math.PI + .22], [1.9, 3.5, .3], [1.7, 3.55, Math.PI - .35],
    [2.7, .6, -.95], [2.6, .65, Math.PI + 1], [1.5, 2.6, -1.9]];
  const fronds = fan.map(([reach, rise, heading], i) => {
    const f = frond(reach, rise, 23, greens[i % 3], stem, Math.cos(heading) * 1.05, Math.min(.23, .7 / reach));
    f.rotation.y = heading;
    f.position.y = -2.95;
    group.add(f);
    return f;
  });
  return {
    group, emitters: [[0, -1, 0, 2.4]],
    tick(t, grown) { // procedural unfurling, then a slow breeze
      fronds.forEach((f, i) => {
        const g = ease(grown * 1.6 - i * .05);
        f.scale.setScalar(.12 + .88 * g);
        f.rotation.z = (1 - g) * 1.1 + Math.sin(t * .8 + i) * .025;
      });
    },
  };
}

function fungi() {
  const group = new THREE.Group(), caps = [], emitters = [];
  const gill = mat('#9dff8a', { emissive: '#35c94c', emissiveIntensity: .85 });
  const stem = mat('#b9e6a0', { emissive: '#2f8a3a', emissiveIntensity: .55 });
  const capMat = mat('#ffffff', { vertexColors: true, roughness: .55, emissive: '#0c0610' });
  const dark = new THREE.Color('#3a0f30'), rimColor = new THREE.Color('#436b3c'), c = new THREE.Color();
  [[0, 1, 0, 1.55, .0], [-1.45, -.25, .45, 1, .25], [1.4, -.65, .35, .9, -.28], [.55, -1.45, 1, .55, -.12]].forEach(([x, y, z, r, lean], n) => {
    const m = new THREE.Group();
    const profile = Array.from({ length: 20 }, (_, i) => { const t = i / 19; return new THREE.Vector2(Math.max(.001, r * Math.sin(t * Math.PI / 2)), r * .95 * (Math.cos(t * Math.PI / 2) ** .75)); });
    const cap = new THREE.LatheGeometry(profile, 96), p = cap.attributes.position, colors = [];
    for (let i = 0; i < p.count; i++) {
      const radial = Math.hypot(p.getX(i), p.getZ(i)) / r, ridge = Math.abs(Math.sin(Math.atan2(p.getX(i), p.getZ(i)) * 24));
      p.setY(i, p.getY(i) + ridge * .035 * radial * r);
      c.copy(dark).lerp(rimColor, radial ** 3).multiplyScalar(.8 + ridge * .35);
      colors.push(c.r, c.g, c.b);
    }
    cap.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    cap.computeVertexNormals();
    m.add(as('ribbed', mesh(cap, capMat)));
    const blades = Array.from({ length: 54 }, (_, i) => {
      const b = new THREE.PlaneGeometry(r * .86, r * .2, 6, 1).translate(r * .52, 0, 0), q = b.attributes.position;
      for (let k = 0; k < q.count; k++) q.setY(k, q.getY(k) * (q.getY(k) < 0 ? Math.sin(Math.PI * q.getX(k) / r) : 0) + .06 * r * (1 - q.getX(k) / r));
      return b.rotateY((i / 54) * Math.PI * 2);
    });
    m.add(as('leaf', mesh(mergeGeometries(blades), gill)));
    m.position.set(x, y, z);
    m.rotation.z = lean;
    group.add(m, tube([V(x * .25, -2.9, z * .3), V(x * .55 - lean, (y - 2.9) * .5, z * .8), V(x, y + .1, z)], .07 + r * .07, stem));
    caps.push(m);
    emitters.push([x, y - .05, z, r * .9]);
  });
  return {
    group, emitters,
    tick(t, grown) {
      caps.forEach((cap, i) => {
        const g = ease(grown * 1.5 - i * .1);
        cap.scale.set(.35 + .65 * g, .7 + .3 * g + Math.sin(t * 1.3 + i) * .02, .35 + .65 * g);
      });
    },
  };
}

function seeds() {
  const group = new THREE.Group(), head = new THREE.Group(), rnd = seeded(19);
  const silk = mat('#f6f4e8', { emissive: '#7d846a', emissiveIntensity: .6 }), husk = mat('#b49a6c'), core = mat('#c9a98a', { roughness: .8 });
  const seedGeometry = () => {
    const parts = [new THREE.CylinderGeometry(.006, .006, 1, 3).translate(0, .5, 0), new THREE.ConeGeometry(.035, .2, 5).rotateX(Math.PI).translate(0, .1, 0)];
    for (let i = 0; i < 18; i++) {
      const hair = new THREE.CylinderGeometry(.0035, .0035, .48, 3).translate(0, .24, 0);
      hair.rotateZ(1.05 + rnd() * .35).rotateY((i / 18) * Math.PI * 2).translate(0, 1, 0);
      parts.push(hair);
    }
    return mergeGeometries(parts);
  };
  const base = seedGeometry(), attached = [], drifting = [];
  for (let i = 0; i < 150; i++) {
    const y = 1 - (i / 149) * 1.85, r = Math.sqrt(1 - y * y), a = i * 2.399;
    const dir = V(Math.cos(a) * r, y, Math.sin(a) * r).normalize();
    const g = base.clone().scale(1, 1.35 + rnd() * .15, 1);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, dir));
    attached.push(g);
  }
  head.add(as('filament', mesh(mergeGeometries(attached), silk)), mesh(new THREE.IcosahedronGeometry(.34, 3), core));
  head.position.y = .1;
  group.add(head, tube([V(.35, -2.9), V(-.2, -1.8, .1), V(0, -.8), V(0, 0)], .055, mat('#8aa05a')));
  for (let i = 0; i < 12; i++) {
    const s = new THREE.Group();
    s.add(as('filament', mesh(base, silk)), mesh(new THREE.SphereGeometry(.04, 6, 6), husk));
    s.scale.setScalar(.55);
    group.add(s);
    drifting.push({ s, off: rnd(), y: (rnd() - .4) * 2.4, z: (rnd() - .5) * 2.4, speed: .06 + rnd() * .05 });
  }
  return {
    group, emitters: [[0, .1, 0, 1.7]],
    tick(t, grown) { // wind: the head sways, loose seeds sail off
      head.scale.setScalar(.25 + .75 * ease(grown));
      head.rotation.set(Math.sin(t * 1.7) * .035, t * .05, Math.sin(t * 1.1) * .05);
      for (const d of drifting) {
        const life = (t * d.speed + d.off) % 1;
        d.s.visible = grown > .9;
        d.s.position.set(.9 + life * 5, d.y + Math.sin(life * 9 + d.off * 6) * .35 + life * .9, d.z + Math.sin(life * 5) * .4);
        d.s.rotation.set(Math.sin(t + d.off * 9) * .4, t * .4, -.5 - Math.sin(t * .8 + d.off) * .3);
        d.s.scale.setScalar(.55 * Math.sin(Math.PI * life));
      }
    },
  };
}

function microbes() {
  const group = new THREE.Group(), disc = new THREE.Group(), rnd = seeded(27);
  const wall = mat('#bfe8d8', { emissive: '#2c6b57', emissiveIntensity: .8, roughness: .2 });
  const green = mat('#8fb83f', { emissive: '#33480c', roughness: .4 });
  const glass = mat('#9fd9d0', { transparent: true, opacity: .16, roughness: .05, depthWrite: false });
  for (const [r, w] of [[2.15, .05], [1.95, .02], [1.1, .018], [.35, .04]]) disc.add(as('vessel', mesh(new THREE.TorusGeometry(r, w, 10, 140), wall)));
  disc.add(mesh(new THREE.SphereGeometry(2.1, 48, 24).scale(1, 1, .16), glass));
  const ribs = [], spines = [];
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2, end = i % 2 ? 1.95 : 1.55;
    ribs.push(new THREE.CylinderGeometry(.012, .02, end - .35, 5).translate(0, .35 + (end - .35) / 2, 0).rotateZ(a));
    spines.push(new THREE.ConeGeometry(.025, .3 + rnd() * .15, 5).translate(0, 2.34, 0).rotateZ(a));
  }
  disc.add(as('vessel', mesh(mergeGeometries(ribs), wall)), as('vessel', mesh(mergeGeometries(spines), wall)));
  const cells = Array.from({ length: 230 }, () => {
    const a = rnd() * 6.283, r = .45 + Math.sqrt(rnd()) * 1.4;
    return new THREE.SphereGeometry(.035 + rnd() * .075, 10, 8).scale(1, 1.5, .7).rotateZ(a - Math.PI / 2).translate(Math.cos(a) * r, Math.sin(a) * r, (rnd() - .5) * .35);
  });
  disc.add(mesh(mergeGeometries(cells), green), mesh(new THREE.SphereGeometry(.2, 24, 16), mat('#d5e6a4', { emissive: '#6d8030' })));
  disc.position.y = -.45;
  group.add(disc);
  const swimmers = Array.from({ length: 7 }, (_, i) => {
    const s = new THREE.Group();
    s.add(mesh(new THREE.SphereGeometry(.2, 18, 12).scale(1.7, 1, 1), glass), mesh(new THREE.SphereGeometry(.07, 10, 8), green),
      tube([V(-.32), V(-.55, .1), V(-.75, -.06), V(-.95, .04)], .008, wall, 20));
    group.add(s);
    return { s, r: 2.5 + rnd() * .6, a: (i / 7) * 6.283, y: -.45 + (rnd() - .5) * 2.4, speed: .16 + rnd() * .2 };
  });
  return {
    group, emitters: [[0, -.45, 0, 2.3]],
    tick(t, grown) { // cellular movement
      const pulse = Math.sin(t * 1.4) * .025;
      disc.scale.set((.3 + .7 * ease(grown)) * (1 + pulse), (.3 + .7 * ease(grown)) * (1 - pulse), 1);
      disc.rotation.z = t * .06;
      for (const w of swimmers) {
        const a = w.a + t * w.speed;
        w.s.visible = grown > .8;
        w.s.position.set(Math.cos(a) * w.r, w.y + Math.sin(t * 2 + w.a) * .12, Math.sin(a) * w.r * .6);
        w.s.rotation.set(0, -a - Math.PI / 2, Math.sin(t * 6 + w.a) * .12);
      }
    },
  };
}

function moss() {
  const group = new THREE.Group(), ball = new THREE.Group(), rnd = seeded(31);
  const R = 1.35;
  ball.add(mesh(new THREE.IcosahedronGeometry(R * .94, 5), mat('#283825', { roughness: 1 })));
  const tones = ['#5d7a2c', '#859c58', '#a7bf4e'];
  const tufts = tones.map((color) => {
    const parts = [];
    for (let i = 0; i < 1300; i++) {
      const y = 1 - 2 * rnd(), a = rnd() * 6.283, r = Math.sqrt(1 - y * y), n = V(Math.cos(a) * r, y, Math.sin(a) * r);
      const bump = R * (.93 + fbm(n.x * 3 + 4, n.y * 3 + n.z * 2) * .16);
      const t = new THREE.ConeGeometry(.028, .1 + rnd() * .1, 4);
      t.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, n)).translate(n.x * bump, n.y * bump, n.z * bump);
      parts.push(t);
    }
    const m = mesh(mergeGeometries(parts), mat(color, { roughness: .9, emissive: '#101a06' }));
    ball.add(m);
    return m;
  });
  const leaf = mat('#97b44f', { emissive: '#1c2a08' }), stem = mat('#6d7a3a');
  const sprigs = Array.from({ length: 8 }, (_, i) => {
    const f = frond(1.25 + rnd() * .6, .45 + rnd() * .7, 14, leaf, stem);
    f.position.y = R * .78; f.rotation.y = i * 2.399;
    ball.add(f);
    return f;
  });
  ball.position.y = -1.65;
  group.add(ball);
  return {
    group, emitters: [[0, -1.65, 0, 1.5]],
    tick(t, grown) { // organic expansion
      tufts.forEach((m, i) => m.scale.setScalar(.7 + .3 * ease(grown * 1.5 - i * .2) + Math.sin(t * .9 + i * 2) * .006));
      sprigs.forEach((s, i) => s.scale.setScalar(.05 + .95 * ease(grown * 2 - 1 - i * .04)));
      ball.rotation.z = Math.sin(t * .6) * .035;
    },
  };
}

function flower() {
  const group = new THREE.Group(), head = new THREE.Group(), pivots = [];
  const petalMat = mat('#dcebf2', { transparent: true, opacity: .5, roughness: .25, emissive: '#4d6b7a', emissiveIntensity: .7, depthWrite: false });
  const vein = mat('#f4fbff', { emissive: '#9ab8c6', transparent: true, opacity: .75 });
  [[11, 2.3, 1.15, .35], [9, 1.85, 1.35, .75], [7, 1.35, 1.05, 1.1]].forEach(([count, len, width, open], ring) => {
    for (let i = 0; i < count; i++) {
      const g = new THREE.PlaneGeometry(1, 1, 14, 10), p = g.attributes.position;
      for (let k = 0; k < p.count; k++) {
        const u = p.getX(k) + .5, v = p.getY(k) * 2, half = Math.sin(Math.PI * (u * .8)) ** .65 * width * .5;
        p.setXYZ(k, u * len, v * v * half * .55 + u * u * .35 + Math.sin(v * 9 + u * 5) * .03 * u, v * half);
      }
      g.computeVertexNormals();
      const veins = [-.55, 0, .55].map((v) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 8 }, (_, k) => {
        const u = (k / 7) * .88, half = Math.sin(Math.PI * (u * .8)) ** .65 * width * .5;
        return V(u * len, v * v * half * .55 + u * u * .35, v * half);
      })), 14, .006, 3));
      const swing = new THREE.Group(), turn = new THREE.Group();
      swing.add(as('leaf', mesh(g, petalMat)), as('vessel', mesh(mergeGeometries(veins), vein)));
      turn.rotation.y = (i / count) * Math.PI * 2 + ring * .4;
      turn.add(swing);
      head.add(turn);
      pivots.push({ swing, open: open + (i % 2) * .08, ring });
    }
  });
  const gold = mat('#fff2c4', { emissive: '#d8b866', emissiveIntensity: 1.1 });
  const rnd = seeded(37);
  for (let i = 0; i < 90; i++) {
    const a = rnd() * 6.283, r = rnd() * .45, top = V(Math.cos(a) * r * 1.4, .55 + rnd() * .35, Math.sin(a) * r * 1.4);
    head.add(tube([V(Math.cos(a) * r * .4), V(top.x * .6, top.y * .7, top.z * .6), top], .008, gold, 8), mesh(new THREE.SphereGeometry(.032, 6, 6), gold, top.toArray()));
  }
  head.position.y = -.75;
  head.rotation.x = .62; // face the visitor
  group.add(head, tube([V(-.3, -2.9), V(.2, -2), V(0, -.8)], .08, mat('#7d9458')));
  return {
    group, emitters: [[0, .1, 0, .8]],
    tick(t, grown) { // petals open from bud, then breathe
      for (const p of pivots) {
        const g = ease(grown * 1.4 - p.ring * .18);
        p.swing.rotation.z = THREE.MathUtils.lerp(1.45, p.open, g) + Math.sin(t * .7 + p.ring) * .045;
      }
    },
  };
}

export const SPECIMENS = [
  ['Fern', 'Procedural growth', fern],
  ['Fungi', 'Spore emission', fungi],
  ['Seeds', 'Wind simulation', seeds],
  ['Microorganisms', 'Cellular movement', microbes],
  ['Moss', 'Organic expansion', moss],
  ['Bloom', 'Petals opening', flower],
];
