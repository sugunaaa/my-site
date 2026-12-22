import * as THREE from 'three';
import { mat, glow, mesh, box, rbox, cyl, ball, canvasTex, rng, smooth, clamp01, lerp, mergeStatic, Stock } from './helpers.js';
import { POPUPS } from './popups.js';
import { EDUCATION } from '../content.js';

// Aisle 7½: a small library behind a wall of cereal, off the right-hand side of the store.
export const WALL_X = 9;
export const GAP = { width: 1.92, height: 2.24 }; // the hole in the store wall
const X1 = 14.8;
const HALF = 3.1;
const H = 3.5;
const UP = new THREE.Vector3(0, 1, 0);

// each book faces back down the room; local x runs to the reader's right, z towards them
const FACING = -Math.PI / 2;
export const BOOKS = EDUCATION.map((_, i) => new THREE.Vector3(12.75, 0, (i - (EDUCATION.length - 1) / 2) * 2.5));
export const bookPoint = (i, x, y, z) => new THREE.Vector3(x, y, z).applyAxisAngle(UP, FACING).add(BOOKS[i]);
const TABLE = 0.84;

export function buildLibrary(scene) {
  const g = new THREE.Group();
  scene.add(g);
  const r = rng(75);
  const wood = mat('#2c1b14', { roughness: 0.55 });
  const deep = mat('#170e0b', { roughness: 0.8 });
  const brass = mat('#b08a45', { metalness: 0.85, roughness: 0.3 });
  const mid = (WALL_X + X1) / 2;
  const len = X1 - WALL_X;

  // ---- shell: boards, a long rug, a dark ceiling
  const boards = canvasTex(512, 512, (c) => {
    for (let i = 0; i < 8; i++) {
      c.fillStyle = `hsl(18, 34%, ${12 + r() * 5}%)`;
      c.fillRect(0, i * 64, 512, 64);
      c.fillStyle = 'rgba(0,0,0,.5)';
      c.fillRect(0, i * 64, 512, 2);
      c.fillRect(r() * 512, i * 64, 2, 64);
      for (let k = 0; k < 14; k++) {
        c.fillStyle = `rgba(0,0,0,${r() * 0.16})`;
        c.fillRect(0, i * 64 + r() * 62, 512, 1 + r() * 2);
      }
    }
  });
  boards.wrapS = boards.wrapT = THREE.RepeatWrapping;
  boards.repeat.set(3, 3);
  const lay = (w, d, material, x, y, z) => {
    const m = mesh(new THREE.PlaneGeometry(w, d), material, x, y, z, g);
    m.rotation.x = -Math.PI / 2;
    m.castShadow = false;
  };
  lay(len, HALF * 2, new THREE.MeshStandardMaterial({ map: boards, roughness: 0.6 }), mid, 0.03, 0);
  const rug = canvasTex(1024, 384, (c, w, h) => {
    c.fillStyle = '#4c1626';
    c.fillRect(0, 0, w, h);
    for (const [inset, col, lw] of [[14, '#c79a4e', 6], [34, '#1f3550', 14], [56, '#c79a4e', 4]]) {
      c.strokeStyle = col;
      c.lineWidth = lw;
      c.strokeRect(inset, inset, w - inset * 2, h - inset * 2);
    }
    for (let i = 0; i < 9; i++) for (let j = 0; j < 3; j++) {
      const [x, y] = [120 + i * 98, 108 + j * 84];
      c.fillStyle = (i + j) % 2 ? '#c79a4e' : '#2a4a68';
      c.beginPath();
      c.moveTo(x, y - 28);
      c.lineTo(x + 28, y);
      c.lineTo(x, y + 28);
      c.lineTo(x - 28, y);
      c.fill();
    }
  });
  lay(3.4, 1.7, new THREE.MeshStandardMaterial({ map: rug, roughness: 1 }), 11.0, 0.036, 0);
  const roof = box(len, 0.1, HALF * 2, deep, mid, H + 0.05, 0, g);
  for (let i = 0; i < 4; i++) box(0.12, 0.14, HALF * 2, wood, WALL_X + 1 + i * 1.35, H - 0.07, 0, g);
  for (const s of [-1, 1]) box(len, H, 0.1, deep, mid, H / 2, s * (HALF + 0.05), g);
  box(0.1, H, HALF * 2, deep, X1 + 0.05, H / 2, 0, g);
  // the back of the store wall, round the gap
  const side = HALF - GAP.width / 2;
  for (const s of [-1, 1]) box(0.05, H, side, deep, WALL_X + 0.14, H / 2, s * (GAP.width / 2 + side / 2), g);
  box(0.05, H - GAP.height, GAP.width, deep, WALL_X + 0.14, (H + GAP.height) / 2, 0, g);

  // ---- books on every wall
  const SPINES = ['#6a3a38', '#3d4c58', '#4b5a48', '#8a7450', '#564a56', '#75503c', '#38424a', '#a3946f', '#5a3a40', '#4a5f60'];
  const placed = [];
  const loose = [];
  const DEPTH = 0.26;
  // a run of shelves: from (x, z) along a direction, books facing into the room
  function shelves(x0, z0, dx, dz, length, face, skip) {
    const put = (along, y, w, h, d, material) => {
      const m = box(w, h, d, material, x0 + dx * along + Math.sin(face) * (DEPTH / 2), y, z0 + dz * along + Math.cos(face) * (DEPTH / 2), g, false);
      m.rotation.y = face;
    };
    for (let row = 0; row <= 7; row++) put(length / 2, 0.12 + row * 0.46, length, 0.03, DEPTH, wood);
    const bays = Math.max(1, Math.round(length / 1.1));
    for (let i = 0; i <= bays; i++) put((length * i) / bays, 1.72, 0.04, 3.28, DEPTH + 0.02, wood);
    for (let row = 0; row < 7; row++) {
      let a = 0.05;
      while (a < length - 0.06) {
        const w = 0.022 + r() * 0.036;
        const h = 0.25 + r() * 0.15;
        const y = 0.135 + row * 0.46;
        const [x, z] = [x0 + dx * (a + w / 2), z0 + dz * (a + w / 2)];
        a += w + 0.002;
        if (r() < 0.05) a += 0.06 + r() * 0.12; // a gap where something was borrowed
        if (skip?.(x, y + h / 2, z)) continue;
        const b = { x, y, z, w, h, d: 0.17 + r() * 0.05, face, color: SPINES[Math.floor(r() * SPINES.length)], phase: r() * 30 };
        (r() < 0.018 && y > 0.5 ? loose : placed).push(b);
      }
    }
  }
  const moonY = 2.35;
  shelves(WALL_X + 0.3, -HALF, 1, 0, len - 0.6, 0);
  shelves(WALL_X + 0.3, HALF, 1, 0, len - 0.6, Math.PI);
  shelves(X1, -HALF + 0.3, 0, 1, HALF * 2 - 0.6, -Math.PI / 2, (x, y, z) => Math.hypot(y - moonY, z) < 1.0);
  for (const s of [-1, 1]) shelves(WALL_X + 0.17, s > 0 ? GAP.width / 2 + 0.1 : -HALF + 0.3, 0, 1, side - 0.4, Math.PI / 2);
  const o = new THREE.Object3D();
  const c = new THREE.Color();
  const spines = (list) => {
    const m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ roughness: 0.7 }), list.length);
    m.frustumCulled = false;
    list.forEach((b, i) => m.setColorAt(i, c.set(b.color).multiplyScalar(0.75 + r() * 0.5)));
    g.add(m);
    return m;
  };
  const shelve = (m, i, b, out = 0) => {
    const back = b.d / 2 + 0.03 + out;
    o.position.set(b.x + Math.sin(b.face) * back, b.y, b.z + Math.cos(b.face) * back);
    o.rotation.set(0, b.face, 0);
    o.scale.set(b.w, b.h, b.d);
    o.updateMatrix();
    m.setMatrixAt(i, o.matrix);
  };
  const still = spines(placed);
  placed.forEach((b, i) => shelve(still, i, b));
  const restless = spines(loose);

  // ---- a round window with somebody else's moon in it
  const moon = canvasTex(512, 512, (k) => {
    const sky = k.createRadialGradient(256, 256, 40, 256, 256, 256);
    sky.addColorStop(0, '#33506e');
    sky.addColorStop(1, '#0b1626');
    k.fillStyle = sky;
    k.fillRect(0, 0, 512, 512);
    k.fillStyle = '#e9f1ff';
    k.beginPath();
    k.arc(300, 210, 92, 0, 7);
    k.fill();
    k.fillStyle = 'rgba(120,150,190,.35)';
    for (const [x, y, s] of [[276, 190, 20], [326, 236, 15], [318, 178, 9], [282, 246, 11]]) {
      k.beginPath();
      k.arc(x, y, s, 0, 7);
      k.fill();
    }
    k.fillStyle = '#ffffff';
    for (let i = 0; i < 50; i++) k.fillRect(r() * 512, r() * 512, 2, 2);
  });
  const pane = mesh(new THREE.CircleGeometry(0.86, 64), new THREE.MeshBasicMaterial({ map: moon }), X1 - 0.29, moonY, 0, g, false);
  pane.rotation.y = -Math.PI / 2;
  const frame = mesh(new THREE.TorusGeometry(0.88, 0.055, 14, 72), wood, X1 - 0.3, moonY, 0, g);
  frame.rotation.y = Math.PI / 2;
  box(0.05, 1.74, 0.035, wood, X1 - 0.31, moonY, 0, g);
  box(0.05, 0.035, 1.74, wood, X1 - 0.31, moonY, 0, g);
  // a ladder nobody has come down from
  for (const s of [-1, 1]) {
    const rail = box(0.045, 3.15, 0.045, brass, 13.55 + s * 0.2, 1.6, -HALF + 0.52, g);
    rail.rotation.x = -0.12;
  }
  for (let i = 0; i < 8; i++) box(0.4, 0.03, 0.05, wood, 13.55, 0.3 + i * 0.37, -HALF + 0.67 - i * 0.045, g);

  // ---- the two big books
  const tomes = EDUCATION.map((school, i) => {
    const t = new THREE.Group();
    t.position.copy(BOOKS[i]);
    t.rotation.y = FACING;
    g.add(t);
    const tint = new THREE.Color(school.color);
    cyl(0.07, 0.1, TABLE - 0.1, wood, 0, (TABLE - 0.1) / 2 + 0.03, 0, t, 24);
    cyl(0.32, 0.36, 0.06, wood, 0, 0.06, 0, t, 40);
    rbox(1.24, 0.06, 0.82, 0.02, wood, 0, TABLE - 0.04, 0, t);
    rbox(1.27, 0.018, 0.85, 0.008, brass, 0, TABLE - 0.07, 0, t);
    const leather = new THREE.MeshStandardMaterial({ color: tint.clone().multiplyScalar(0.32), roughness: 0.5 });
    const pages = mat('#e9dfc6', { roughness: 0.95 });
    const edges = mat('#cdbf9d', { roughness: 1 });
    const T = 0.05;
    const half = (parent, up) => {
      box(0.53, 0.014, 0.7, leather, 0.265, up ? T + 0.007 : -0.007, 0, parent);
      box(0.5, T, 0.66, edges, 0.25, T / 2, 0, parent);
      box(0.498, 0.002, 0.658, pages, 0.25, up ? -0.0005 : T + 0.0005, 0, parent);
    };
    const book = new THREE.Group();
    book.position.set(0, TABLE + 0.005, 0);
    t.add(book);
    half(book, false);
    const cover = new THREE.Group(); // swings over the spine, from right to left
    cover.position.y = T + 0.003;
    book.add(cover);
    half(cover, true);
    const title = mesh(new THREE.PlaneGeometry(0.48, 0.64), new THREE.MeshBasicMaterial({ transparent: true, map: canvasTex(480, 640, (k) => {
      k.strokeStyle = k.fillStyle = '#ffdf97';
      k.lineWidth = 5;
      k.strokeRect(26, 26, 428, 588);
      k.lineWidth = 2;
      k.strokeRect(38, 38, 404, 564);
      k.textAlign = 'center';
      k.font = '800 58px Archivo, sans-serif';
      school.cover.forEach((line, n) => k.fillText(line, 240, 270 + n * 66, 372));
      k.font = '500 30px Archivo, sans-serif';
      k.fillText(`Volume ${i + 1}`, 240, 130);
      k.fillText(school.years, 240, 540);
    }) }), 0.265, T + 0.016, 0, cover, false);
    title.rotation.x = -Math.PI / 2;
    mergeStatic(cover);
    const popup = POPUPS[school.popup]();
    popup.root.position.set(0, T + 0.008, 0);
    book.add(popup.root);
    const touch = new THREE.Object3D(); // where she taps the cover
    touch.position.set(-0.3, TABLE + 0.2, 0.2);
    t.add(touch);
    // a shaded lamp overhead
    cyl(0.006, 0.006, 0.75, brass, 0, H - 0.4, 0.05, t, 8);
    mesh(new THREE.ConeGeometry(0.2, 0.17, 32, 1, true), mat('#1d4a40', { roughness: 0.35, side: THREE.DoubleSide, emissive: '#0c3a2e', emissiveIntensity: 0.6 }), 0, H - 0.8, 0.05, t);
    ball(0.045, glow('#ffd9a0', 2.2), 0, H - 0.86, 0.05, t);
    const lamp = new THREE.PointLight('#ffc98a', 5, 6, 1.4);
    lamp.position.set(0, H - 0.95, 0.35);
    t.add(lamp);
    const hit = mesh(new THREE.BoxGeometry(1.4, 1.7, 1), new THREE.MeshBasicMaterial({ visible: false }), 0, 1, 0, t, false);
    hit.userData.item = i;
    mergeStatic(t, [book, hit]);
    return { cover, popup, touch, lamp, hit };
  });

  // light spilling in behind her
  const fill = new THREE.PointLight('#ffb878', 4, 7, 1.4);
  fill.position.set(10.2, 2.9, 0);
  g.add(fill);

  // ---- a few books that have learned to fly
  const wing = new THREE.PlaneGeometry(0.17, 0.25).rotateX(-Math.PI / 2).translate(0.085, 0, 0);
  const leaf = mat('#e9dfc6', { roughness: 0.9, side: THREE.DoubleSide, emissive: '#e9dfc6', emissiveIntensity: 0.12 });
  const birds = Array.from({ length: 5 }, (_, i) => {
    const b = new THREE.Group();
    g.add(b);
    const hide = mat(SPINES[(i * 3) % SPINES.length], { roughness: 0.6, side: THREE.DoubleSide });
    const wings = [1, -1].map((s) => {
      const w = new THREE.Group();
      w.scale.x = s;
      b.add(w);
      mesh(wing, leaf, 0, 0.006, 0, w, false);
      mesh(wing, hide, 0.004, -0.004, 0, w, false).scale.setScalar(1.06);
      return [w, s];
    });
    return { b, wings, i };
  });
  mergeStatic(g, [roof, still, restless, ...tomes.map((t) => t.cover.parent.parent), ...birds.map((x) => x.b)]);

  // ---- the way in: forty-odd boxes of the same cereal, which fold themselves aside
  const [COLS, ROWS] = [8, 7];
  const [bw, bh] = [GAP.width / COLS, GAP.height / ROWS];
  const boxes = new THREE.InstancedMesh(...Stock.shape('box:7'), COLS * ROWS);
  boxes.frustumCulled = false;
  boxes.castShadow = boxes.receiveShadow = true;
  scene.add(boxes);
  let shown = -1;
  function setShelf(k) {
    if (k === shown) return;
    shown = k;
    for (let a = 0; a < COLS; a++) for (let b = 0; b < ROWS; b++) {
      const s = a < COLS / 2 ? -1 : 1;
      const n = s < 0 ? COLS / 2 - 1 - a : a - COLS / 2; // columns out from the middle
      const wave = (n + Math.abs(b - 3) * 0.7) / 5.1;
      const e = smooth(0, 1, clamp01((k - wave * 0.5) / 0.5));
      // step back out of the row, turn edge on, then pack against the side
      const shut = (a - (COLS - 1) / 2) * bw;
      const packed = s * (GAP.width / 2 - 0.06 - (COLS / 2 - 1 - n) * 0.118);
      o.position.set(WALL_X - 0.02 + Math.sin(e * Math.PI) * 0.17, b * bh + 0.004, lerp(shut, packed, smooth(0.25, 1, e)));
      o.rotation.set(0, -Math.PI / 2 - s * (Math.PI / 2) * smooth(0, 0.7, e), 0);
      o.scale.set(bw - 0.004, bh - 0.004, 0.115);
      o.updateMatrix();
      boxes.setMatrixAt(b * COLS + a, o.matrix);
    }
    boxes.instanceMatrix.needsUpdate = true;
  }
  setShelf(0);
  const tap = new THREE.Object3D(); // the one box that gives
  tap.position.set(WALL_X - 0.09, 1.36, 0.14);
  scene.add(tap);

  // nothing under this roof is reached by the shop's lights, so only she and the paper cast
  g.traverse((n) => (n.castShadow = n === roof));

  const ray = new THREE.Raycaster();
  return {
    group: g,
    tap,
    setShelf,
    showShelf: (on) => (boxes.visible = on),
    handle: (i) => tomes[i].touch,
    // open: { [book]: 0..1 }
    setOpen: (open) => tomes.forEach((t, i) => {
      const k = open[i] ?? 0;
      t.cover.rotation.z = Math.PI * smooth(0, 0.5, k);
      t.popup.stand(clamp01((k - 0.36) / 0.64));
      t.lamp.intensity = 5 + 1.5 * smooth(0.2, 0.8, k);
    }),
    pick(x, y, camera) {
      ray.setFromCamera({ x, y }, camera);
      return ray.intersectObjects(tomes.map((t) => t.hit))[0]?.object.userData.item ?? null;
    },
    update(time, calm) {
      const t = calm ? 6 : time;
      loose.forEach((b, i) => shelve(restless, i, b, 0.12 * smooth(0.55, 1, Math.sin(t * 0.5 + b.phase))));
      restless.instanceMatrix.needsUpdate = true;
      tomes.forEach((x) => x.popup.root.visible && x.popup.update(t));
      birds.forEach(({ b, wings, i }) => {
        const a = t * (0.22 + i * 0.02) + i * 1.257;
        b.position.set(11.9 + Math.cos(a) * (1.5 + (i % 2) * 0.4), 2.62 + 0.14 * Math.sin(t * 0.8 + i * 2), Math.sin(a) * (1.7 - (i % 3) * 0.25));
        b.rotation.set(0.12, Math.PI - a, 0);
        const flap = 0.35 + 0.5 * Math.sin(t * 5 + i * 1.7) * smooth(-0.4, 0.3, Math.sin(t * 0.7 + i));
        wings.forEach(([w, s]) => (w.rotation.z = s * flap));
      });
    },
  };
}
