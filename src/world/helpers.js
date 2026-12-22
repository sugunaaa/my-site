import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// identical materials are shared, which lets their meshes be merged below
const shared = new Map();
export function mat(color, o = {}) {
  const key = color + JSON.stringify(o);
  if (!shared.has(key)) shared.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...o }));
  return shared.get(key);
}
export const glow = (color, intensity = 1.5) =>
  new THREE.MeshStandardMaterial({ color: '#000', emissive: color, emissiveIntensity: intensity });

export function mesh(geo, material, x = 0, y = 0, z = 0, parent, shadow = true) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.castShadow = shadow;
  m.receiveShadow = shadow;
  parent?.add(m);
  return m;
}
export const box = (w, h, d, material, x, y, z, parent, shadow) =>
  mesh(new THREE.BoxGeometry(w, h, d), material, x, y, z, parent, shadow);
export const rbox = (w, h, d, r, material, x, y, z, parent, shadow) =>
  mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), material, x, y, z, parent, shadow);
export const cyl = (r1, r2, h, material, x, y, z, parent, seg = 20) =>
  mesh(new THREE.CylinderGeometry(r1, r2, h, seg), material, x, y, z, parent);
export const ball = (r, material, x, y, z, parent) =>
  mesh(new THREE.SphereGeometry(r, 28, 20), material, x, y, z, parent);

// Fuse meshes that never move into one mesh per material: hundreds fewer draw calls.
export function mergeStatic(root, moving = []) {
  root.updateMatrixWorld(true);
  const inverse = root.matrixWorld.clone().invert();
  const bins = new Map();
  (function walk(node) {
    if (moving.includes(node)) return;
    if (node.isMesh && !node.isInstancedMesh && !Array.isArray(node.material) && !node.material.transparent) {
      const key = `${node.material.uuid}${node.castShadow}${node.receiveShadow}`;
      if (!bins.has(key)) bins.set(key, []);
      bins.get(key).push(node);
    }
    node.children.forEach(walk);
  })(root);
  for (const list of bins.values()) {
    if (list.length < 2) continue;
    const parts = list.map((m) => {
      const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
      return g.applyMatrix4(inverse.clone().multiply(m.matrixWorld));
    });
    const fused = new THREE.Mesh(mergeGeometries(parts), list[0].material);
    fused.castShadow = list[0].castShadow;
    fused.receiveShadow = list[0].receiveShadow;
    list.forEach((m) => m.removeFromParent());
    root.add(fused);
  }
}

export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  draw(ctx, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.userData = { ctx, w, h };
  return t;
}

export function textTex(text, { w = 1024, h = 256, size = 130, color = '#fff', bg = null, weight = 600, spacing = 4 } = {}) {
  return canvasTex(w, h, (c) => {
    if (bg) {
      c.fillStyle = bg;
      c.fillRect(0, 0, w, h);
    }
    c.font = `${weight} ${size}px Archivo, sans-serif`;
    c.letterSpacing = `${spacing}px`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = color;
    c.fillText(text, w / 2, h / 2 + size * 0.04, w * 0.94);
  });
}

// Small seeded generator, so the store looks the same on every visit.
export function rng(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export const clamp01 = (v) => Math.min(1, Math.max(0, v));
export const smooth = (a, b, v) => {
  const x = clamp01((v - a) / (b - a));
  return x * x * (3 - 2 * x);
};
export const lerp = (a, b, k) => a + (b - a) * k;

// Smooth interpolation through [time, ...values] rows (cubic Hermite, flat ends).
export function keyframes(rows, t) {
  const n = rows.length;
  if (t <= rows[0][0]) return rows[0].slice(1);
  if (t >= rows[n - 1][0]) return rows[n - 1].slice(1);
  let i = 0;
  while (t > rows[i + 1][0]) i++;
  const a = rows[i];
  const b = rows[i + 1];
  const h = b[0] - a[0];
  const s = (t - a[0]) / h;
  const slope = (j, k) => (j <= 0 || j >= n - 1 ? 0 : (rows[j + 1][k] - rows[j - 1][k]) / (rows[j + 1][0] - rows[j - 1][0]));
  const s2 = s * s;
  const s3 = s2 * s;
  return a.slice(1).map((_, idx) => {
    const k = idx + 1;
    return (
      (2 * s3 - 3 * s2 + 1) * a[k] + (s3 - 2 * s2 + s) * h * slope(i, k) + (-2 * s3 + 3 * s2) * b[k] + (s3 - s2) * h * slope(i + 1, k)
    );
  });
}

// Invented products. Each entry is [name, small print, background, ink, motif].
const LABELS = [
  ['NOTHING', 'now with less', '#e9e6dc', '#15181a', 'ring'],
  ['TUESDAY', 'family size', '#d8342b', '#f6efe0', 'bars'],
  ['ECHO', 'echo echo echo', '#11756f', '#eaf6ef', 'rings'],
  ['POSSIBLY SOUP', 'do not ask', '#e8b51e', '#1a1712', 'eye'],
  ['SPARE TIME', 'best before now', '#16181b', '#f08bb4', 'dots'],
  ['FOG', 'unscented', '#b9c8cc', '#22343a', 'bars'],
  ['WHO', 'extra strength', '#ee5d93', '#20101a', 'eye'],
  ['DOOR FLAKES', 'may open', '#2747a8', '#f2e9cf', 'door'],
  ['LEFTOVER SKY', 'serves one', '#7fb8d6', '#132330', 'ring'],
  ['SALT?', 'question mark', '#f3f1ea', '#c8281f', 'dots'],
];

function drawLabel(c, [name, small, bg, ink, motif], x) {
  const w = 192;
  const h = 256;
  c.save();
  c.translate(x, 0);
  c.beginPath();
  c.rect(0, 0, w, h);
  c.clip();
  c.fillStyle = bg;
  c.fillRect(0, 0, w, h);
  c.fillStyle = c.strokeStyle = ink;
  c.lineWidth = 7;
  const cy = 158;
  const circle = (r, fill) => {
    c.beginPath();
    c.arc(w / 2, cy, r, 0, 7);
    fill ? c.fill() : c.stroke();
  };
  if (motif === 'ring') circle(42);
  if (motif === 'rings') [16, 32, 48].forEach((r) => circle(r));
  if (motif === 'bars') for (let i = 0; i < 6; i++) c.fillRect(34, 112 + i * 16, 124, 3 + i * 1.8);
  if (motif === 'dots') for (let i = 0; i < 16; i++) {
    c.beginPath();
    c.arc(48 + (i % 4) * 32, 114 + Math.floor(i / 4) * 29, 3 + i * 0.6, 0, 7);
    c.fill();
  }
  if (motif === 'eye') {
    c.beginPath();
    c.ellipse(w / 2, cy, 62, 34, 0, 0, 7);
    c.stroke();
    circle(17, true);
  }
  if (motif === 'door') {
    c.strokeRect(66, 108, 60, 96);
    c.beginPath();
    c.arc(114, 160, 5, 0, 7);
    c.fill();
  }
  c.textAlign = 'center';
  const words = name.split(' ');
  const size = words.length > 1 ? 34 : name.length > 5 ? 38 : 54;
  c.font = `800 ${size}px Archivo, sans-serif`;
  words.forEach((t, i) => c.fillText(t, w / 2, (words.length > 1 ? 46 : 68) + i * 36, w - 22));
  c.font = '500 15px Archivo, sans-serif';
  c.fillText(small, w / 2, 236);
  c.restore();
}

// Collects product placements, then turns each kind into one instanced mesh.
// Boxes and cans take a label number; bottles and fruit take a colour.
export class Stock {
  constructor() {
    this.items = {};
  }
  put(shape, look, x, y, z, w, h, d = w, rot = 0) {
    const key = shape === 'box' || shape === 'can' ? `${shape}:${look % LABELS.length}` : shape;
    (this.items[key] ||= []).push({ color: look, x, y, z, w, h, d, rot });
  }
  static shape(key) {
    const [shape, n] = key.split(':');
    const v = (x, y) => new THREE.Vector2(x, y);
    if (shape === 'box') {
      const map = canvasTex(192, 256, (c) => drawLabel(c, LABELS[n], 0));
      return [new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ map, roughness: 0.42 })];
    }
    if (shape === 'can') {
      const map = canvasTex(384, 256, (c) => [0, 192].forEach((x) => drawLabel(c, LABELS[n], x)));
      const steel = new THREE.MeshStandardMaterial({ color: '#b9bfc0', metalness: 0.85, roughness: 0.3 });
      return [new THREE.CylinderGeometry(0.5, 0.5, 1, 20).translate(0, 0.5, 0), [new THREE.MeshStandardMaterial({ map, roughness: 0.3, metalness: 0.15 }), steel, steel]];
    }
    if (shape === 'bottle')
      return [
        new THREE.LatheGeometry([v(0, 0), v(0.46, 0), v(0.5, 0.04), v(0.5, 0.58), v(0.4, 0.7), v(0.17, 0.82), v(0.16, 0.93), v(0.2, 0.93), v(0.2, 1), v(0, 1)], 14),
        new THREE.MeshStandardMaterial({ roughness: 0.32 }),
      ];
    return [new THREE.SphereGeometry(0.5, 16, 12).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ roughness: 0.38 })];
  }
  build(parent) {
    const o = new THREE.Object3D();
    const c = new THREE.Color();
    for (const [key, list] of Object.entries(this.items)) {
      const m = new THREE.InstancedMesh(...Stock.shape(key), list.length);
      list.forEach((p, i) => {
        o.position.set(p.x, p.y, p.z);
        o.rotation.y = p.rot;
        o.scale.set(p.w, p.h, p.d);
        o.updateMatrix();
        m.setMatrixAt(i, o.matrix);
        if (!key.includes(':')) m.setColorAt(i, c.set(p.color));
      });
      m.receiveShadow = true;
      parent.add(m);
    }
  }
}
export const LABEL_COUNT = LABELS.length;
