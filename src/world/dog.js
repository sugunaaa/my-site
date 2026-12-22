import * as THREE from 'three';
import { mat, mesh, cyl, canvasTex, rng } from './helpers.js';

// A sitting shih tzu. The coat is thousands of small locks of hair laid over simple shapes.
const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const WHITE = '#cfc5b6';
const GOLD = '#8a5a30';
const DARK = '#5e3a20';

const strands = () => {
  const r = rng(5);
  return canvasTex(128, 256, (c, w, h) => {
    for (let i = 0; i < 46; i++) {
      const x = 14 + ((r() + r()) / 2) * (w - 28);
      const len = h * (0.6 + r() * 0.4);
      const l = 190 + r() * 65;
      c.strokeStyle = `rgb(${l},${l},${l})`;
      c.lineWidth = i < 12 ? 6 : 2.5 + r() * 2.5;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(x, -4);
      c.quadraticCurveTo(x + (r() - 0.5) * 22, len * 0.6, w / 2 + (x - w / 2) * 0.55, len - 5);
      c.stroke();
    }
  });
};

export function makeDog() {
  const root = new THREE.Group();
  const r = rng(21);
  const coat = new THREE.MeshStandardMaterial({ map: strands(), roughness: 0.85, side: THREE.DoubleSide, alphaTest: 0.35 });
  // light both faces of a lock the same way, so none turn black
  coat.onBeforeCompile = (shader) => {
    const chunk = THREE.ShaderChunk.normal_fragment_begin.replace(/gl_FrontFacing \? 1\.0 : - ?1\.0/, '1.0');
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', chunk);
  };
  const lockGeo = new THREE.PlaneGeometry(1, 1, 2, 4).translate(0, -0.5, 0);
  const lp = lockGeo.attributes.position;
  const ln = lockGeo.attributes.normal;
  for (let i = 0; i < lp.count; i++) {
    const y = -lp.getY(i);
    lp.setZ(i, 0.2 * Math.sin(y * 2.4));
    ln.setXYZ(i, 0, 0.3, 0.95); // shade the coat as one soft surface
  }

  // blobs: [centre, radii, count, lock length, colour(p), flow(p, n)]
  function fur(parent, blobs, skip = () => false) {
    const m = new THREE.InstancedMesh(lockGeo, coat, blobs.reduce((s, b) => s + b[2], 0));
    const o = new THREE.Matrix4();
    const c = new THREE.Color();
    let k = 0;
    for (const [at, rad, count, len, colour, flow] of blobs) {
      const under = mesh(new THREE.SphereGeometry(1, 20, 16), mat(typeof colour === 'string' ? colour : WHITE, { roughness: 1 }), ...at, parent);
      under.scale.set(...rad).multiplyScalar(0.96);
      for (let i = 0; i < count; i++) {
        const y = 1 - (2 * (i + 0.5)) / count;
        const a = i * 2.39996;
        const s = Math.sqrt(1 - y * y);
        const d = v(s * Math.cos(a), y, s * Math.sin(a));
        const p = v(at[0] + d.x * rad[0], at[1] + d.y * rad[1], at[2] + d.z * rad[2]);
        const n = v(d.x / rad[0], d.y / rad[1], d.z / rad[2]).normalize();
        if (skip(p, n)) continue;
        const dir = (flow ? flow(p, n) : v(0, -1, 0)).add(v(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(0.26)).addScaledVector(n, 0.2).normalize();
        const down = dir.clone().negate();
        const x = v().crossVectors(down, n).normalize();
        const z = v().crossVectors(x, down);
        const L = len * (0.75 + r() * 0.5);
        o.makeBasis(x.multiplyScalar(0.0085 + L * 0.07), down.multiplyScalar(L), z.multiplyScalar(L)).setPosition(p.addScaledVector(n, 0.001));
        m.setMatrixAt(k, o);
        c.set(typeof colour === 'string' ? colour : colour(p));
        m.setColorAt(k++, c.multiplyScalar(0.86 + r() * 0.2));
      }
    }
    m.count = k;
    m.receiveShadow = true;
    m.frustumCulled = false;
    parent.add(m);
  }

  // ---- body: a golden saddle over white
  const body = new THREE.Group();
  root.add(body);
  const saddle = (p) => (p.y > 0.13 && p.z < 0.02 + Math.sin(p.x * 60) * 0.01 ? (r() < 0.25 ? DARK : GOLD) : WHITE);
  const down = (p, n) => v(n.x * 0.25, -1, n.z * 0.2);
  fur(body, [
    [[0, 0.13, -0.045], [0.088, 0.125, 0.1], 2700, 0.0672, saddle, down],
    [[0, 0.165, 0.035], [0.068, 0.095, 0.062], 1560, 0.0672, WHITE, down],
    [[0.068, 0.062, -0.02], [0.055, 0.062, 0.085], 1140, 0.0504, (p) => (p.y > 0.09 && p.z < 0 ? GOLD : WHITE), down],
    [[-0.068, 0.062, -0.02], [0.055, 0.062, 0.085], 1140, 0.0504, WHITE, down],
    [[0.038, 0.06, 0.082], [0.026, 0.07, 0.027], 690, 0.0358, WHITE, down],
    [[-0.038, 0.06, 0.082], [0.026, 0.07, 0.027], 690, 0.0358, WHITE, down],
    [[0.04, 0.016, 0.1], [0.027, 0.016, 0.034], 390, 0.0202, WHITE, (p, n) => v(n.x, -0.5, 1)],
    [[-0.04, 0.016, 0.1], [0.027, 0.016, 0.034], 390, 0.0202, WHITE, (p, n) => v(n.x, -0.5, 1)],
    [[0.092, 0.016, 0.055], [0.027, 0.016, 0.042], 390, 0.0202, WHITE, (p, n) => v(n.x, -0.5, 1)],
    [[-0.092, 0.016, 0.055], [0.027, 0.016, 0.042], 390, 0.0202, WHITE, (p, n) => v(n.x, -0.5, 1)],
  ]);

  // plumed tail, carried over the back
  const tail = new THREE.Group();
  tail.position.set(0, 0.1, -0.14);
  body.add(tail);
  fur(tail, [
    [[0, 0.04, -0.015], [0.016, 0.05, 0.016], 390, 0.0672, WHITE, (p, n) => v(n.x, 0.2, -0.6)],
    [[0.02, 0.1, 0.005], [0.022, 0.035, 0.03], 570, 0.084, (p) => (p.y > 0.11 ? GOLD : WHITE), (p, n) => v(0.6 + n.x, -0.5, n.z)],
  ]);

  // ---- head: flat muzzle, moustache, long ears and a topknot
  const head = new THREE.Group();
  head.position.set(0, 0.268, 0.055);
  root.add(head);
  const eyes = [v(0.029, 0.008, 0.054), v(-0.029, 0.008, 0.054)];
  const nose = v(0, -0.004, 0.077);
  const mask = (p) => (Math.abs(p.x) > 0.02 + Math.max(0, 0.03 - p.y) * 0.25 ? (r() < 0.3 ? DARK : GOLD) : WHITE);
  const side = (k) => (p, n) => v(k * 0.35 + n.x * 0.1, -1, n.z * 0.25);
  fur(head, [
    [[0, 0.016, 0], [0.064, 0.058, 0.06], 2550, 0.0381, mask, (p, n) => v(p.x * 14, p.y > 0.05 ? 0.1 : -0.6, p.z > 0.02 && p.y > 0.02 ? -0.6 : -0.1)],
    [[0.017, -0.022, 0.056], [0.023, 0.018, 0.018], 450, 0.0403, WHITE, (p, n) => v(0.7, -0.8, 0.1)],
    [[-0.017, -0.022, 0.056], [0.023, 0.018, 0.018], 450, 0.0403, WHITE, (p, n) => v(-0.7, -0.8, 0.1)],
    [[0, -0.044, 0.04], [0.024, 0.016, 0.022], 390, 0.0381, WHITE, () => v(0, -1, 0.1)],
    [[0.066, 0.012, -0.008], [0.014, 0.042, 0.026], 780, 0.084, (p) => (r() < 0.5 ? DARK : GOLD), side(1)],
    [[-0.066, 0.012, -0.008], [0.014, 0.042, 0.026], 780, 0.084, (p) => (r() < 0.5 ? DARK : GOLD), side(-1)],
    [[0, 0.079, 0.008], [0.013, 0.012, 0.013], 330, 0.047, (p) => (Math.abs(p.x) < 0.006 ? WHITE : GOLD), (p, n) => v(n.x * 1.3, 0.75, n.z * 0.9)],
  ], (p) => eyes.some((e) => p.distanceTo(e) < 0.019 || (Math.abs(p.x - e.x) < 0.014 && p.y > e.y && p.y < e.y + 0.03 && p.z > 0.02)) || p.distanceTo(nose) < 0.018);

  const wet = new THREE.MeshStandardMaterial({ color: '#0a0706', roughness: 0.08 });
  for (const e of eyes) {
    mesh(new THREE.SphereGeometry(0.0145, 20, 16), wet, e.x, e.y, e.z - 0.004, head);
    mesh(new THREE.SphereGeometry(0.0022, 8, 8), new THREE.MeshBasicMaterial({ color: '#ffffff' }), e.x + 0.004, e.y + 0.0055, e.z + 0.0088, head, false);
  }
  const n = mesh(new THREE.SphereGeometry(0.012, 20, 14), mat('#0d0a0a', { roughness: 0.3 }), nose.x, nose.y, nose.z - 0.001, head);
  n.scale.set(1.15, 0.8, 0.7);
  const tongue = mesh(new THREE.SphereGeometry(0.008, 14, 10), mat('#d9707f', { roughness: 0.4 }), 0, -0.033, 0.0725, head);
  tongue.scale.set(0.9, 1.2, 0.45);
  // a small bow holding the topknot
  const ribbon = mat('#ff4d94', { roughness: 0.5 });
  for (const s of [-1, 1]) {
    const loop = mesh(new THREE.SphereGeometry(0.0145, 14, 10), ribbon, s * 0.015, 0.074, 0.034, head);
    loop.scale.set(1, 0.65, 0.4);
    loop.rotation.z = s * 0.35;
  }
  mesh(new THREE.SphereGeometry(0.0045, 10, 8), ribbon, 0, 0.074, 0.037, head);

  // collar tag
  mesh(new THREE.SphereGeometry(0.008, 14, 10), mat('#d8b25a', { metalness: 0.9, roughness: 0.25 }), 0, 0.2, 0.112, body).scale.z = 0.4;

  return {
    root,
    // attention: 0..1, perks up and wags when the visitor is being greeted
    update(time, attention, calm) {
      if (calm) return;
      body.scale.set(1 + Math.sin(time * 2.6) * 0.006, 1 + Math.sin(time * 2.6) * 0.008, 1);
      const slow = Math.sin(time * 0.55) * Math.sin(time * 0.31 + 1);
      head.rotation.set(0.04 * Math.sin(time * 0.9), -0.25 * (1 - attention) + slow * 0.22, 0.2 * Math.sin(time * 0.42) ** 5);
      tail.rotation.z = Math.sin(time * 11) * 0.3 * (0.35 + 0.65 * attention);
    },
  };
}

export function makePouf(parent, x, z, h) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  parent.add(g);
  const cloth = mat('#3b3f58', { roughness: 1 });
  const pts = [[0, 0], [0.19, 0], [0.215, 0.03], [0.222, h / 2], [0.215, h - 0.04], [0.19, h - 0.008], [0, h - 0.018]].map(([a, b]) => new THREE.Vector2(a, b));
  mesh(new THREE.LatheGeometry(new THREE.SplineCurve(pts.slice(1, 6)).getPoints(24).concat(pts[6]), 40), cloth, 0, 0, 0, g);
  for (const y of [0.05, h - 0.045]) mesh(new THREE.TorusGeometry(0.2175, 0.005, 8, 48), mat('#23263a', { roughness: 1 }), 0, y, 0, g).rotation.x = Math.PI / 2;
  cyl(0.2, 0.2, 0.012, mat('#0f1012'), 0, 0.006, 0, g);
}
