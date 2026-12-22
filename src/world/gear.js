import * as THREE from 'three';
import { mat, glow, mesh, rbox, cyl, canvasTex, mergeStatic } from './helpers.js';

const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// ---- RGB lighting: one flowing colour ramp shared by every strip
const ramp = canvasTex(256, 1, (c, w) => {
  const g = c.createLinearGradient(0, 0, w, 0);
  ['#ff2f8e', '#a33bff', '#3d5bff', '#19d3e6', '#3d5bff', '#a33bff', '#ff2f8e'].forEach((col, i, a) => g.addColorStop(i / (a.length - 1), col));
  c.fillStyle = g;
  c.fillRect(0, 0, w, 1);
});
ramp.wrapS = THREE.RepeatWrapping;
export const rgb = new THREE.MeshBasicMaterial({ map: ramp, color: new THREE.Color(1.45, 1.45, 1.45), toneMapped: false });
export const flowRgb = (time) => (ramp.offset.x = -time * 0.07);
// a straight strip from a to b; `at` shifts its place on the colour ramp
export function strip(a, b, parent, thick = 0.014, at = 0) {
  const A = v(...a);
  const B = v(...b);
  const len = A.distanceTo(B);
  const g = new THREE.BoxGeometry(len, thick, thick);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) g.attributes.uv.setXY(i, at + (p.getX(i) / len + 0.5) * len * 0.35, 0.5);
  const m = mesh(g, rgb, 0, 0, 0, parent, false);
  m.position.copy(A).add(B).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(v(1, 0, 0), B.sub(A).normalize());
  return m;
}

const roundRect = (w, h, r) => {
  const s = new THREE.Shape();
  const x = w / 2;
  const y = h / 2;
  s.moveTo(-x + r, -y).lineTo(x - r, -y).quadraticCurveTo(x, -y, x, -y + r).lineTo(x, y - r).quadraticCurveTo(x, y, x - r, y);
  s.lineTo(-x + r, y).quadraticCurveTo(-x, y, -x, y - r).lineTo(-x, -y + r).quadraticCurveTo(-x, -y, -x + r, -y);
  return s;
};

// ---- gaming chair: racing shell, side wings, neck and lumbar cushions
export function makeGamingChair(parent) {
  const g = new THREE.Group();
  parent.add(g);
  const leather = mat('#17181c', { roughness: 0.46 });
  const accent = mat('#d42f77', { roughness: 0.5 });
  const shell = mat('#0c0d0f', { roughness: 0.38 });
  const metal = mat('#74797d', { metalness: 0.85, roughness: 0.3 });

  // seat with raised bolsters
  rbox(0.4, 0.09, 0.5, 0.04, leather, 0, 0.45, 0.02, g);
  for (const s of [-1, 1]) {
    const b = rbox(0.09, 0.1, 0.5, 0.04, leather, s * 0.225, 0.475, 0.02, g);
    b.rotation.z = s * 0.25;
    rbox(0.012, 0.03, 0.46, 0.006, accent, s * 0.272, 0.47, 0.02, g);
  }
  rbox(0.42, 0.03, 0.44, 0.012, shell, 0, 0.395, 0, g);

  // back
  const back = new THREE.Group();
  back.position.set(0, 0.47, -0.3);
  back.rotation.x = -0.1;
  g.add(back);
  const outline = (k) => {
    const s = new THREE.Shape();
    s.moveTo(-0.2 * k, 0).lineTo(0.2 * k, 0);
    s.bezierCurveTo(0.24 * k, 0.12, 0.23 * k, 0.24, 0.25 * k, 0.36).bezierCurveTo(0.29 * k, 0.5, 0.29 * k, 0.6, 0.22 * k, 0.67);
    s.bezierCurveTo(0.17 * k, 0.71, 0.18 * k, 0.8, 0.15 * k, 0.88).quadraticCurveTo(0.13 * k, 0.92, 0, 0.92).quadraticCurveTo(-0.13 * k, 0.92, -0.15 * k, 0.88);
    s.bezierCurveTo(-0.18 * k, 0.8, -0.17 * k, 0.71, -0.22 * k, 0.67).bezierCurveTo(-0.29 * k, 0.6, -0.29 * k, 0.5, -0.25 * k, 0.36).bezierCurveTo(-0.23 * k, 0.24, -0.24 * k, 0.12, -0.2 * k, 0);
    return s;
  };
  const slab = (shape, depth, bevel, material, z) => mesh(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, curveSegments: 14 }), material, 0, 0, z, back);
  const holes = outline(1);
  for (const s of [-1, 1]) {
    const slot = new THREE.Path();
    slot.absellipse(s * 0.085, 0.735, 0.045, 0.019, 0, Math.PI * 2);
    holes.holes.push(slot);
    // wings that wrap round the ribs and shoulders
    const wing = rbox(0.055, 0.34, 0.12, 0.027, leather, s * 0.252, 0.5, 0.05, back);
    wing.rotation.set(0, -s * 0.45, -s * 0.04);
    const low = rbox(0.055, 0.28, 0.11, 0.027, leather, s * 0.225, 0.17, 0.045, back);
    low.rotation.y = -s * 0.5;
    const trim = rbox(0.012, 0.28, 0.012, 0.005, accent, s * 0.23, 0.5, 0.106, back);
    trim.rotation.z = -s * 0.05;
    const stripe = rbox(0.03, 0.56, 0.012, 0.005, accent, s * 0.135, 0.36, 0.044, back);
    stripe.rotation.z = -s * 0.05;
  }
  slab(holes, 0.02, 0.018, leather, 0);
  slab(outline(0.93), 0.012, 0.012, shell, -0.035);
  rbox(0.2, 0.09, 0.05, 0.024, accent, 0, 0.83, 0.05, back); // neck cushion
  rbox(0.1, 0.42, 0.03, 0.012, shell, 0, 0, -0.05, back);

  // armrests, gas lift and star base
  for (const s of [-1, 1]) {
    rbox(0.085, 0.028, 0.26, 0.013, shell, s * 0.335, 0.645, 0.04, g);
    rbox(0.035, 0.22, 0.06, 0.012, shell, s * 0.335, 0.53, 0, g);
    rbox(0.16, 0.022, 0.06, 0.008, shell, s * 0.27, 0.41, 0, g);
  }
  cyl(0.028, 0.028, 0.28, metal, 0, 0.27, 0, g, 16);
  cyl(0.045, 0.05, 0.06, shell, 0, 0.12, 0, g, 16);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    const leg = rbox(0.055, 0.032, 0.31, 0.014, shell, Math.sin(a) * 0.17, 0.1, Math.cos(a) * 0.17, g);
    leg.rotation.y = a;
    rbox(0.014, 0.006, 0.2, 0.002, accent, Math.sin(a) * 0.19, 0.118, Math.cos(a) * 0.19, g).rotation.y = a;
    cyl(0.032, 0.032, 0.045, shell, Math.sin(a) * 0.31, 0.034, Math.cos(a) * 0.31, g, 16).rotation.set(0, a, Math.PI / 2);
  }
  mergeStatic(g);
}

// ---- things worn on the head; fitted in the model's rest pose, then attached to the head bone
export function addGlasses({ root, bones }) {
  root.updateMatrixWorld(true);
  const l = bones.Bip01_LEye.getWorldPosition(v());
  const r = bones.Bip01_REye.getWorldPosition(v());
  const g = new THREE.Group();
  g.position.copy(l.clone().add(r).multiplyScalar(0.5)).add(v(0, -0.004, 0.022));
  const half = Math.abs(l.x - r.x) / 2 + 0.0015;
  const frame = new THREE.MeshStandardMaterial({ color: '#0b0b0d', roughness: 0.28 });
  const lens = new THREE.MeshBasicMaterial({ color: '#dfeef5', transparent: true, opacity: 0.045, depthWrite: false });
  const rim = roundRect(0.0565, 0.037, 0.006);
  rim.holes.push(roundRect(0.048, 0.0285, 0.0045));
  const rimGeo = new THREE.ExtrudeGeometry(rim, { depth: 0.0025, bevelEnabled: true, bevelSize: 0.0006, bevelThickness: 0.0008, bevelSegments: 2 });
  const hinge = half + 0.0285;
  for (const s of [-1, 1]) {
    const e = new THREE.Group();
    e.position.x = s * half;
    e.rotation.y = s * 0.08;
    g.add(e);
    mesh(rimGeo, frame, 0, 0, 0, e);
    mesh(new THREE.ShapeGeometry(roundRect(0.05, 0.03, 0.005)), lens, 0, 0, 0.001, e, false);
    const arm = new THREE.CatmullRomCurve3([v(s * hinge, 0.012, -0.001), v(s * 0.0745, 0.011, -0.03), v(s * 0.079, 0.006, -0.08), v(s * 0.077, -0.012, -0.102)]);
    const temple = mesh(new THREE.TubeGeometry(arm, 24, 0.0021, 8), frame, 0, 0, 0, g);
    temple.scale.y = 1.0;
  }
  rbox(0.014, 0.005, 0.0035, 0.0015, frame, 0, 0.005, 0.002, g);
  root.add(g);
  root.updateMatrixWorld(true);
  bones.Bip01_Head.attach(g);
}

export function addHeadphones({ root, bones }) {
  const g = new THREE.Group();
  g.position.set(0, 1.585, -0.042);
  const black = mat('#141519', { roughness: 0.4 });
  const pad = mat('#24252b', { roughness: 0.9 });
  const pink = mat('#d42f77', { roughness: 0.4 });
  // band: a flat strap over the crown with a soft lining
  const arc = (rx, ry, w, t, material) => {
    const pts = Array.from({ length: 41 }, (_, i) => {
      const a = Math.PI * (0.02 + (0.96 * i) / 40);
      return [Math.cos(a) * rx, Math.sin(a) * ry, Math.cos(a) / rx, Math.sin(a) / ry];
    });
    const pos = [];
    const idx = [];
    pts.forEach(([x, y, nx, ny]) => {
      const n = Math.hypot(nx, ny);
      for (const [o, z] of [[0, -w], [t, -w * 0.8], [t, w * 0.8], [0, w]]) pos.push(x + (nx / n) * o, y + (ny / n) * o, z);
    });
    for (let i = 0; i < 40; i++) for (let k = 0; k < 4; k++) {
      const a = i * 4 + k;
      const b = i * 4 + ((k + 1) % 4);
      idx.push(a, b, a + 4, b, b + 4, a + 4);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    const flat = geo.toNonIndexed();
    flat.computeVertexNormals();
    return mesh(flat, material, 0, 0, 0, g);
  };
  const both = (m) => ((m = m.clone()), (m.side = THREE.DoubleSide), m);
  arc(0.111, 0.166, 0.016, 0.006, both(black));
  arc(0.1, 0.159, 0.012, 0.008, both(pad));
  for (const s of [-1, 1]) {
    const cup = new THREE.Group();
    cup.position.set(s * 0.112, -0.004, 0);
    cup.rotation.set(0, 0, (-s * Math.PI) / 2);
    cup.scale.set(1.18, 1, 1);
    g.add(cup);
    cyl(0.036, 0.042, 0.022, black, 0, 0.012, 0, cup, 36);
    mesh(new THREE.TorusGeometry(0.031, 0.011, 12, 36), pad, 0, -0.006, 0, cup).rotation.x = Math.PI / 2;
    mesh(new THREE.TorusGeometry(0.031, 0.0022, 8, 40), glow('#ff4d94', 2), 0, 0.0235, 0, cup, false).rotation.x = Math.PI / 2;
    cyl(0.014, 0.014, 0.003, pink, 0, 0.0245, 0, cup, 24);
    rbox(0.01, 0.05, 0.022, 0.004, black, s * 0.117, 0.036, 0, g);
  }
  // microphone boom
  const boom = new THREE.CatmullRomCurve3([v(0.116, -0.025, 0.012), v(0.108, -0.058, 0.05), v(0.075, -0.07, 0.092)]);
  mesh(new THREE.TubeGeometry(boom, 20, 0.0022, 8), black, 0, 0, 0, g);
  const tip = mesh(new THREE.CapsuleGeometry(0.0055, 0.012, 6, 12), pad, 0.07, -0.0705, 0.0955, g);
  tip.rotation.set(0, 0.9, Math.PI / 2);
  root.updateMatrixWorld(true);
  root.add(g);
  root.updateMatrixWorld(true);
  bones.Bip01_Head.attach(g);
}
