/* Foliage that frames the hero, placed in the same 3D world as everything else:
   soft leaves close to the lens and hanging sprays a little further back. */
import * as THREE from 'three';
import { bladeGeometry, mat } from './specimens.js';
import { seeded } from './util.js';

/* an out-of-focus leaf painted into a texture (shadow blur works in every browser) */
function softLeaf(body, light) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d'), off = 1000;
  const shape = (grow, color, blur) => {
    ctx.shadowColor = color; ctx.shadowBlur = blur; ctx.shadowOffsetX = off; ctx.fillStyle = '#000';
    ctx.save(); ctx.translate(128 - off, 128); ctx.scale(grow, grow); ctx.beginPath();
    ctx.moveTo(-100, 0);
    ctx.bezierCurveTo(-50, -72, 45, -58, 100, 0);
    ctx.bezierCurveTo(40, 62, -52, 68, -100, 0);
    ctx.fill(); ctx.restore();
  };
  shape(1, body, 26);
  shape(.55, light, 40);
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/* anchors are fractions of the screen: [x, y, size as a fraction of height, angle, distance from the lens] */
const NEAR = [[.015, .3, .34, -.35, 3], [-.02, .45, .28, .45, 3.4], [.02, .77, .36, -.2, 2.8], [.02, .92, .3, -.8, 3.2], [.17, 1.05, .28, -.45, 3.6],
  [.99, .2, .33, 2.55, 3.1], [1.03, .31, .27, 3.4, 3.5], [.98, .66, .37, 3.3, 2.8], [1.02, .75, .3, 2.5, 3.3], [.9, 1.06, .3, -2.4, 3.4]];
const SPRAYS = [[.03, -.01, 90], [.17, -.03, 120], [.27, -.04, 60], [.8, -.01, 120], [.89, .07, 80], [.97, -.02, 70]];

export function createFraming() {
  const group = new THREE.Group(), rnd = seeded(91);
  const textures = [softLeaf('#4b7a1f', '#8cc236'), softLeaf('#315719', '#5f9028')];
  const plane = new THREE.PlaneGeometry(1, 1);
  const near = NEAR.map((anchor, i) => {
    const m = new THREE.Mesh(plane, new THREE.MeshBasicMaterial({ map: textures[i % 3 ? 1 : 0], transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    group.add(m);
    return { m, anchor };
  });

  const blade = bladeGeometry(1, .55), skin = mat('#ffffff', { roughness: .55, emissive: '#0a1303' });
  const dummy = new THREE.Object3D(), tint = new THREE.Color();
  const sprays = SPRAYS.map(([x, y, count]) => {
    const m = new THREE.InstancedMesh(blade, skin, count);
    for (let i = 0; i < count; i++) {
      const drop = rnd() ** 1.6;
      dummy.position.set((rnd() - .5) * 1.5 * (1 - drop * .6), -drop * 1.1 + .15, (rnd() - .5) * .8);
      dummy.rotation.set((rnd() - .5) * 1.4, (rnd() - .5) * 1.4, rnd() * 6.283);
      dummy.scale.setScalar(.13 + rnd() * .2);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
      m.setColorAt(i, tint.set(['#1f3a10', '#2f5517', '#45701c', '#182c0e', '#628c26'][(rnd() * 5) | 0]));
    }
    group.add(m);
    return { m, x, y };
  });

  /* keep every leaf on its anchor whatever the shape of the screen */
  function update(t, { aspect, eye, lensZ, fov }) {
    const tall = 2 * Math.tan(THREE.MathUtils.degToRad(fov / 2)), narrow = aspect < 1;
    near.forEach(({ m, anchor: [x, y, size, angle, d] }, i) => {
      const h = tall * d;
      m.position.set((x - .5) * h * aspect, eye + (.5 - y) * h, lensZ - d);
      m.scale.setScalar(size * h * (narrow ? .6 : 1));
      m.rotation.z = angle + Math.sin(t * .55 + i * 1.7) * .035;
    });
    sprays.forEach(({ m, x, y }, i) => {
      const d = 6.2, h = tall * d;
      m.position.set((x - .5) * h * aspect, eye + (.5 - y) * h, lensZ - d);
      m.scale.setScalar(narrow ? .6 : 1);
      m.rotation.z = Math.sin(t * .45 + i * 2.1) * .025;
    });
  }
  return { group, update };
}
