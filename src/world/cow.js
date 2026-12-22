import * as THREE from 'three';
import { mesh, canvasTex, smooth, clamp01, lerp, rng } from './helpers.js';

/*
 * A cow, sculpted from a distance field: soft shapes are blended together, then turned into
 * a mesh with surface nets. The head looks along +z with its poll (top of the neck) at the origin.
 */
const { hypot, min, max, abs, sin } = Math;
const ellipsoid = (cx, cy, cz, rx, ry, rz) => (x, y, z) => {
  const [a, b, c] = [(x - cx) / rx, (y - cy) / ry, (z - cz) / rz];
  const k = hypot(a, b, c);
  return k < 1e-6 ? -min(rx, ry, rz) : (k * (k - 1)) / hypot(a / rx, b / ry, c / rz);
};
const limb = ([ax, ay, az], [bx, by, bz], r0, r1) => {
  const [dx, dy, dz] = [bx - ax, by - ay, bz - az];
  const l = dx * dx + dy * dy + dz * dz;
  return (x, y, z) => {
    const k = clamp01(((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / l);
    return hypot(x - ax - dx * k, y - ay - dy * k, z - az - dz * k) - lerp(r0, r1, k);
  };
};
const blend = (a, b, k) => {
  const h = max(k - abs(a - b), 0) / k;
  return min(a, b) - h * h * k * 0.25;
};
const melt = (k, ...parts) => (x, y, z) => parts.reduce((d, p) => blend(d, p(x, y, z), k), 9);
const carve = (body, k, ...holes) => (x, y, z) => holes.reduce((d, h) => -blend(-d, h(x, y, z), k), body(x, y, z));

function sculpt(field, lo, hi, step, paint) {
  const n = lo.map((v, i) => Math.ceil((hi[i] - v) / step) + 1);
  const at = (i, j, k) => i + n[0] * (j + n[1] * k);
  const d = new Float32Array(n[0] * n[1] * n[2]);
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) d[at(i, j, k)] = field(lo[0] + i * step, lo[1] + j * step, lo[2] + k * step);
  const id = new Int32Array(d.length).fill(-1);
  const [pos, nor, col, uv, index] = [[], [], [], [], []];
  const e = step * 0.5;
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
    let [sx, sy, sz, hits] = [0, 0, 0, 0];
    for (let a = 0; a < 8; a++) for (const bit of [1, 2, 4]) {
      if (a & bit) continue;
      const b = a | bit;
      const [p, q] = [[a & 1, (a >> 1) & 1, a >> 2], [b & 1, (b >> 1) & 1, b >> 2]];
      const [u, v] = [d[at(i + p[0], j + p[1], k + p[2])], d[at(i + q[0], j + q[1], k + q[2])]];
      if (u < 0 === v < 0) continue;
      const m = u / (u - v);
      sx += lerp(p[0], q[0], m);
      sy += lerp(p[1], q[1], m);
      sz += lerp(p[2], q[2], m);
      hits++;
    }
    if (!hits) continue;
    const [x, y, z] = [lo[0] + (i + sx / hits) * step, lo[1] + (j + sy / hits) * step, lo[2] + (k + sz / hits) * step];
    id[at(i, j, k)] = pos.length / 3;
    pos.push(x, y, z);
    const g = [field(x + e, y, z) - field(x - e, y, z), field(x, y + e, z) - field(x, y - e, z), field(x, y, z + e) - field(x, y, z - e)];
    const l = hypot(...g) || 1;
    nor.push(g[0] / l, g[1] / l, g[2] / l);
    uv.push(x * 5, (y - z) * 2.2);
    const c = paint(x, y, z);
    col.push(c.r, c.g, c.b);
  }
  const quad = (a, b, c, e2, flip) => (flip ? index.push(a, c, b, b, c, e2) : index.push(a, b, c, b, e2, c));
  for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) {
    const inside = d[at(i, j, k)] < 0;
    if (inside !== d[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j - 1, k)], id[at(i, j, k)], !inside);
    if (inside !== d[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k - 1)], id[at(i, j, k)], !inside);
    if (inside !== d[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i - 1, j, k)], id[at(i, j, k)], !inside);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(index);
  return geo;
}

const WHITE = new THREE.Color('#e9e2d6');
const BLACK = new THREE.Color('#17120f');
const PINK = new THREE.Color('#b5736a');
const wobble = (x, y, z) => sin(x * 23 + y * 9) * 0.35 + sin(y * 17 - z * 21 + 1) * 0.4 + sin(z * 13 + x * 31) * 0.25;
const mix = (a, b, k) => a.clone().lerp(b, k);
const face = (x, y, z) => {
  // a white blaze that widens down to a pink nose
  const blaze = 0.034 + 0.05 * smooth(-0.1, -0.24, y) + 0.014 * wobble(x, y, z);
  const coat = mix(WHITE, BLACK, smooth(blaze - 0.008, blaze + 0.008, abs(x + 0.008)) * smooth(-0.24, -0.215, y + 0.02 * wobble(z, x, y)));
  return mix(coat, PINK, smooth(0.375, 0.41, z + 0.01 * wobble(x, y, z)));
};
const hide = (x, y, z) => mix(BLACK, WHITE, smooth(-0.1, 0.0, wobble(x * 0.22, y * 0.25, z * 0.22)));

export function buildCow() {
  const root = new THREE.Group();
  const r = rng(12);
  const hair = canvasTex(256, 256, (c) => {
    c.fillStyle = '#808080';
    c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 5200; i++) {
      c.strokeStyle = r() > 0.5 ? 'rgba(255,255,255,.28)' : 'rgba(0,0,0,.3)';
      const [x, y] = [r() * 256, r() * 256];
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + (r() - 0.5) * 5, y + 9 + r() * 12);
      c.stroke();
    }
  });
  hair.colorSpace = THREE.NoColorSpace;
  hair.wrapS = hair.wrapT = THREE.RepeatWrapping;
  const fur = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, bumpMap: hair, bumpScale: 1.6 });
  const plain = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...o });
  const black = plain('#1a1512', { bumpMap: hair, bumpScale: 1.2 });
  const horn = plain('#cdbb95', { roughness: 0.45 });

  // neck and barrel, mostly lost in the dark behind her
  const body = melt(0.2, limb([0, -0.07, -0.06], [0, -0.22, -0.75], 0.125, 0.27), ellipsoid(0, -0.28, -1.5, 0.42, 0.44, 0.85));
  mesh(sculpt(body, [-0.5, -0.8, -2.45], [0.5, 0.25, 0.12], 0.045, hide), fur, 0, 0, 0, root);

  const head = new THREE.Group();
  root.add(head);
  const pair = (f) => [f(-1), f(1)];
  const skull = carve(
    melt(
      0.07,
      ellipsoid(0, -0.01, 0.04, 0.118, 0.115, 0.125),
      limb([0, -0.03, 0.1], [0, -0.2, 0.29], 0.092, 0.072),
      ...pair((s) => ellipsoid(s * 0.088, -0.045, 0.125, 0.042, 0.036, 0.045)),
      ...pair((s) => ellipsoid(s * 0.056, -0.13, 0.12, 0.052, 0.09, 0.09)),
      ellipsoid(0, -0.245, 0.355, 0.098, 0.066, 0.08),
    ),
    0.022,
    ...pair((s) => ellipsoid(s * 0.056, -0.222, 0.435, 0.021, 0.013, 0.03)),
    ...pair((s) => ellipsoid(s * 0.12, -0.049, 0.165, 0.03, 0.028, 0.026)),
  );
  mesh(sculpt(skull, [-0.2, -0.36, -0.14], [0.2, 0.16, 0.48], 0.0095, face), fur, 0, 0, 0, head);

  const jaw = new THREE.Group();
  jaw.position.set(0, -0.12, 0.06);
  head.add(jaw);
  const chin = melt(0.05, limb([0, -0.05, 0.04], [0, -0.175, 0.255], 0.06, 0.045), ellipsoid(0, -0.182, 0.275, 0.07, 0.036, 0.055));
  mesh(sculpt(chin, [-0.12, -0.26, -0.06], [0.12, 0.06, 0.37], 0.01, (x, y, z) => mix(WHITE, PINK, smooth(0.29, 0.32, z))), fur, 0, 0, 0, jaw);
  // a wisp of hay, for something to chew
  for (let i = 0; i < 5; i++) {
    const straw = mesh(new THREE.CylinderGeometry(0.0022, 0.0016, 0.13 + r() * 0.06, 5), plain('#c9a94e'), 0.055 + r() * 0.025, -0.152 - r() * 0.012, 0.285 + r() * 0.03, jaw);
    straw.rotation.set(r() * 0.7, 0, -1.0 - r() * 0.8);
  }

  const wet = new THREE.MeshPhysicalMaterial({ color: '#2c1409', roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.04 });
  const glint = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const rim = plain('#8a6a60', { roughness: 0.6 });
  const lids = [];
  const ears = [];
  const leaf = new THREE.SphereGeometry(1, 24, 16);
  for (const s of [-1, 1]) {
    const eye = new THREE.Group();
    eye.position.set(s * 0.099, -0.047, 0.146);
    eye.rotation.y = s * 0.62;
    head.add(eye);
    mesh(new THREE.SphereGeometry(0.036, 24, 18), wet, 0, 0, 0, eye, false);
    // a pale rim, so the eye shows against black fur
    mesh(new THREE.TorusGeometry(0.0335, 0.0055, 10, 32), rim, 0, 0, 0.0105, eye, false);
    mesh(new THREE.SphereGeometry(0.0072, 12, 10), glint, -s * 0.012 + 0.006, 0.014, 0.029, eye, false);
    const lid = mesh(new THREE.SphereGeometry(0.0395, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), black, 0, 0, 0, eye, false);
    lids.push(lid);
    for (let i = 0; i < 9; i++) {
      const a = (i / 8 - 0.5) * 2.1;
      const lash = mesh(new THREE.CylinderGeometry(0.0004, 0.0011, 0.024, 4), black, sin(a) * 0.044, 0.004, Math.cos(a) * 0.044, lid, false);
      lash.rotation.set(1.25 * Math.cos(a), 0, -1.25 * sin(a));
    }
    const ear = new THREE.Group();
    ear.position.set(s * 0.1, 0.035, 0.0);
    head.add(ear);
    const outer = mesh(leaf, black, s * 0.105, 0, 0, ear);
    outer.scale.set(0.118, 0.05, 0.022);
    const inner = mesh(leaf, plain('#b98079', { roughness: 0.9 }), s * 0.108, -0.002, 0.011, ear, false);
    inner.scale.set(0.094, 0.034, 0.016);
    ears.push(ear);
    // short horns, turned up at the ends
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(s * 0.066, 0.08, 0.02), new THREE.Vector3(s * 0.13, 0.095, 0.03), new THREE.Vector3(s * 0.13, 0.15, 0.05));
    for (let i = 0; i < 9; i++) mesh(new THREE.SphereGeometry(lerp(0.021, 0.006, i / 8), 12, 10), horn, ...curve.getPoint(i / 8).toArray(), head);
  }
  // a yellow tag in one ear
  const tag = mesh(new THREE.PlaneGeometry(0.062, 0.072), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.5, map: canvasTex(128, 148, (c) => {
    c.fillStyle = '#f0bf1c';
    c.fillRect(0, 0, 128, 148);
    c.fillStyle = '#1b1508';
    c.textAlign = 'center';
    c.font = '800 74px Archivo, sans-serif';
    c.fillText('01', 64, 104);
  }) }), 0.13, -0.045, 0.03, ears[1]);
  tag.rotation.x = -0.12;
  // and a curly fringe
  for (let i = 0; i < 26; i++) {
    const [u, w] = [(r() - 0.5) * 2, r()];
    const lock = mesh(new THREE.ConeGeometry(0.0095, 0.05 + r() * 0.03, 6), black, u * 0.05, 0.108 - w * 0.035 - u * u * 0.014, 0.045 + w * 0.062, head, false);
    lock.rotation.set(2.5 - w * 0.4 + r() * 0.4, 0, u * 0.7 + (r() - 0.5) * 0.7);
  }

  // one front hoof, for serving customers
  const leg = new THREE.Group(); // reaches along +z
  mesh(new THREE.CylinderGeometry(0.036, 0.05, 0.75, 18), plain('#ded6c8', { bumpMap: hair, bumpScale: 1.2 }), 0, 0, -0.44, leg).rotation.x = Math.PI / 2;
  mesh(new THREE.SphereGeometry(0.043, 18, 14), plain('#d6cdbd'), 0, 0, -0.075, leg);
  for (const s of [-1, 1]) {
    const toe = mesh(new THREE.CylinderGeometry(0.02, 0.027, 0.075, 14), plain('#2b2420', { roughness: 0.4 }), s * 0.0205, -0.004, -0.02, leg);
    toe.rotation.x = Math.PI / 2;
  }

  return {
    root,
    leg,
    // chew: 0..1; look: turn towards someone
    set({ time, chew = 1, look = 0, nod = 0 }) {
      const c = time * 5.2;
      jaw.rotation.x = 0.07 * chew * (0.5 - 0.5 * Math.cos(c));
      jaw.position.x = 0.017 * chew * sin(c);
      jaw.rotation.z = 0.05 * chew * sin(c);
      head.rotation.set(nod + 0.02 * sin(time * 0.9), look + 0.03 * sin(time * 0.43), 0.025 * sin(time * 0.6));
      const k = time % 3.7;
      const shut = k < 0.32 ? sin((k / 0.32) * Math.PI) : 0;
      lids.forEach((l) => (l.rotation.x = lerp(-0.6, 1.15, shut)));
      // each ear flicks when it feels like it
      ears.forEach((ear, i) => {
        const f = (time + i * 1.9) % 4.6;
        const flick = f < 0.45 ? sin((f / 0.45) * Math.PI * 3) * (1 - f / 0.45) : 0;
        ear.rotation.set(0, (i ? -1 : 1) * 0.28, (i ? 1 : -1) * (-0.2 + flick * 0.45));
      });
    },
  };
}
