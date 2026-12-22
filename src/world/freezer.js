import * as THREE from 'three';
import { mat, glow, mesh, box, rbox, cyl, canvasTex, textTex, rng, smooth, mergeStatic } from './helpers.js';
import { EXHIBITS } from './exhibits.js';
import { PROJECTS } from '../content.js';

// The walk-in freezer behind the strip curtain, back right corner of the store.
export const FREEZER_X = 7.8;
const DOOR_Z = -6.9;
const HALF = 1.9; // from the middle of the aisle to the glass
const W = 1.5; // one freezer
const H = 2.3;
const DEPTH = 1.05;
const END_Z = -14.9;
const UP = new THREE.Vector3(0, 1, 0);

// three down each side and one at the end; local space is x across the door, z towards the aisle
export const UNITS = PROJECTS.map((_, i) => {
  if (i === PROJECTS.length - 1) return { at: new THREE.Vector3(FREEZER_X, 0, END_Z), turn: 0, side: 0 };
  const s = i % 2 ? 1 : -1;
  return { at: new THREE.Vector3(FREEZER_X + s * HALF, 0, -9.05 - Math.floor(i / 2) * 1.92), turn: -s * (Math.PI / 2), side: s };
});
export const unitPoint = (i, x, y, z) => new THREE.Vector3(x, y, z).applyAxisAngle(UP, UNITS[i].turn).add(UNITS[i].at);

export function buildFreezer(scene) {
  const g = new THREE.Group();
  scene.add(g);
  const r = rng(51);
  const panel = mat('#7f949d', { roughness: 0.5, metalness: 0.15 });
  const dark = mat('#11181d', { roughness: 0.4, metalness: 0.3 });
  const steel = mat('#9fb0b8', { metalness: 0.75, roughness: 0.3 });
  const X0 = FREEZER_X - HALF - DEPTH - 0.1;
  const X1 = FREEZER_X + HALF + DEPTH + 0.1;
  const Z1 = END_Z - DEPTH - 0.1;
  const len = DOOR_Z - Z1;
  const mid = (DOOR_Z + Z1) / 2;

  // ---- insulated shell
  const floorTex = canvasTex(512, 512, (c) => {
    c.fillStyle = '#39464d';
    c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 900; i++) {
      c.fillStyle = r() > 0.4 ? 'rgba(220,240,250,.07)' : 'rgba(0,0,0,.12)';
      c.beginPath();
      c.arc(r() * 512, r() * 512, 1 + r() * 5, 0, 7);
      c.fill();
    }
  });
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
  floorTex.repeat.set(3, 5);
  const floor = mesh(new THREE.PlaneGeometry(X1 - X0, len), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.35 }), FREEZER_X, 0.008, mid, g);
  floor.rotation.x = -Math.PI / 2;
  floor.castShadow = false;
  const roof = box(X1 - X0, 0.1, len, mat('#0d1317', { roughness: 1 }), FREEZER_X, 3.05, mid, g);
  for (const [x, s] of [[X0, 1], [X1, -1]]) box(0.1, 3, len, panel, x - s * 0.02, 1.5, mid, g);
  box(X1 - X0, 3, 0.1, panel, FREEZER_X, 1.5, Z1, g);
  // inside of the store wall, round the doorway
  const DW = 1.5;
  for (const s of [-1, 1]) {
    const w = HALF + DEPTH + 0.1 - DW / 2;
    box(w, 3, 0.06, panel, FREEZER_X + s * (DW / 2 + w / 2), 1.5, DOOR_Z - 0.09, g);
    box(DEPTH + 0.1, 3, 0.06, panel, FREEZER_X + s * (HALF + DEPTH / 2 + 0.05), 1.5, -8.2, g);
    box(0.05, 3, 1.25, panel, FREEZER_X + s * (HALF + 0.02), 1.5, -7.58, g);
  }
  box(DW, 0.8, 0.06, panel, FREEZER_X, 2.6, DOOR_Z - 0.09, g);

  // ---- the freezers
  const frost = canvasTex(512, 768, (c, w, h) => {
    const q = rng(33);
    c.fillStyle = 'rgba(190,220,235,.5)';
    c.fillRect(0, 0, w, h);
    const veil = c.createRadialGradient(w / 2, h * 0.48, 60, w / 2, h * 0.5, 460);
    veil.addColorStop(0, 'rgba(235,248,255,0)');
    veil.addColorStop(1, 'rgba(240,250,255,.9)');
    c.fillStyle = veil;
    c.fillRect(0, 0, w, h);
    // ferns growing in from the edges
    c.lineCap = 'round';
    const fern = (x, y, a, l, d) => {
      if (l < 5 || d > 4) return;
      const [x2, y2] = [x + Math.cos(a) * l, y + Math.sin(a) * l];
      c.strokeStyle = `rgba(255,255,255,${0.5 - d * 0.09})`;
      c.lineWidth = 2.4 - d * 0.5;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x2, y2);
      c.stroke();
      for (let k = 1; k <= 4; k++) for (const s of [-1, 1]) fern(x + (x2 - x) * (k / 4), y + (y2 - y) * (k / 4), a + s * 0.95, l * 0.36 * (1.25 - k * 0.17), d + 1);
    };
    for (let i = 0; i < 30; i++) {
      const e = i % 4;
      const [x, y] = [[q() * w, 0], [w, q() * h], [q() * w, h], [0, q() * h]][e];
      fern(x, y, [Math.PI / 2, Math.PI, -Math.PI / 2, 0][e] + (q() - 0.5) * 1.1, 70 + q() * 110, 0);
    }
  });
  const chunk = new THREE.MeshStandardMaterial({ color: '#8fbccd', roughness: 0.15, transparent: true, opacity: 0.8 });
  const units = PROJECTS.map((project, i) => {
    const u = new THREE.Group();
    u.position.copy(UNITS[i].at);
    u.rotation.y = UNITS[i].turn;
    g.add(u);
    const tint = new THREE.Color(project.color);
    const lining = new THREE.MeshStandardMaterial({ color: new THREE.Color('#0b1218').lerp(tint, 0.07), roughness: 0.5, emissive: tint, emissiveIntensity: 0.02 });
    box(W, H, 0.05, lining, 0, H / 2 + 0.1, -DEPTH + 0.03, u);
    for (const s of [-1, 1]) box(0.05, H, DEPTH, lining, s * (W / 2 - 0.02), H / 2 + 0.1, -DEPTH / 2, u);
    box(W, 0.12, DEPTH, dark, 0, 0.06, -DEPTH / 2, u);
    box(W, 0.05, DEPTH, dark, 0, H + 0.08, -DEPTH / 2, u);
    for (const s of [-1, 1]) box(0.06, H + 0.1, 0.09, dark, s * (W / 2 - 0.03), H / 2 + 0.05, -0.02, u);
    // light strips just inside the frame
    const lamp = glow(tint.clone().lerp(new THREE.Color('#ffffff'), 0.45), 1.5);
    for (const s of [-1, 1]) box(0.018, H - 0.35, 0.02, lamp, s * (W / 2 - 0.09), H / 2 + 0.1, -0.12, u, false);
    // an ice shelf for the object to float over
    const ice = mat('#5f8ca3', { roughness: 0.14, metalness: 0.1, emissive: tint, emissiveIntensity: 0.1 });
    rbox(1.2, 0.42, 0.72, 0.03, ice, 0, 0.33, -0.52, u);
    for (let k = 0; k < 12; k++) {
      const s = 0.05 + r() * 0.08;
      const b = mesh(new THREE.BoxGeometry(s, s, s), chunk, (r() - 0.5) * 1.2, 0.16 + s / 2, -0.12 - r() * 0.1, u, false);
      b.rotation.set(r() * 3, r() * 3, r() * 3);
    }
    // lit header with the project's name
    rbox(W - 0.02, 0.34, 0.1, 0.015, dark, 0, H + 0.33, 0.0, u);
    mesh(new THREE.PlaneGeometry(W - 0.1, 0.28), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: textTex(`${i + 1}  ${project.short}`, { w: 1024, h: 205, size: 104, weight: 800, spacing: 0, color: `#${tint.clone().lerp(new THREE.Color('#fff'), 0.55).getHexString()}` }) }), 0, H + 0.33, 0.055, u, false);

    // the glass door, hinged on the right
    const door = new THREE.Group();
    door.position.set(W / 2 - 0.05, 0, 0.05);
    u.add(door);
    const dw = W - 0.1;
    for (const x of [-0.03, -dw + 0.03]) box(0.06, H - 0.1, 0.045, steel, x, H / 2 + 0.1, 0, door);
    for (const y of [0.18, H + 0.02]) box(dw, 0.06, 0.045, steel, -dw / 2, y, 0, door);
    const glass = new THREE.MeshBasicMaterial({ map: frost, color: '#8fabb8', transparent: true, depthWrite: false, side: THREE.DoubleSide });
    mesh(new THREE.PlaneGeometry(dw - 0.1, H - 0.2), glass, -dw / 2, H / 2 + 0.1, 0, door, false);
    box(0.03, 0.6, 0.03, steel, -dw + 0.06, 1.16, 0.08, door);
    for (const y of [0.9, 1.42]) box(0.024, 0.024, 0.06, steel, -dw + 0.06, y, 0.05, door);
    const handle = new THREE.Object3D();
    handle.position.set(-dw + 0.06, 1.16, 0.08);
    door.add(handle);
    mergeStatic(door);

    const exhibit = EXHIBITS[project.exhibit]();
    exhibit.root.position.set(0, 1.18, -0.5);
    exhibit.root.scale.setScalar(1.12);
    u.add(exhibit.root);
    const hit = mesh(new THREE.BoxGeometry(W, H + 0.5, DEPTH), new THREE.MeshBasicMaterial({ visible: false }), 0, H / 2 + 0.2, -DEPTH / 2 + 0.1, u, false);
    hit.userData.project = i;
    mergeStatic(u, [door, exhibit.root, hit]);
    return { u, door, glass, handle, exhibit, hit, tint, lining, lamp };
  });

  // ---- the strip curtain
  const pvc = new THREE.MeshStandardMaterial({ color: '#cfe9ee', transparent: true, opacity: 0.34, roughness: 0.15, side: THREE.DoubleSide, depthWrite: false });
  const N = 11;
  const strips = Array.from({ length: N }, (_, i) => {
    const s = new THREE.Group();
    s.position.set(FREEZER_X + (i - (N - 1) / 2) * 0.137, 2.2, DOOR_Z + 0.06 + (i % 2) * 0.012);
    scene.add(s);
    mesh(new THREE.PlaneGeometry(0.17, 2.12), pvc, 0, -1.07, 0, s, false);
    return s;
  });

  // ---- cold air lying on the floor
  const wisps = canvasTex(256, 256, (c) => {
    const q = rng(70);
    for (let i = 0; i < 46; i++) {
      const [x, y, s] = [q() * 256, q() * 256, 24 + q() * 44];
      for (const dx of [-256, 0, 256]) for (const dy of [-256, 0, 256]) {
        const m = c.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, s);
        m.addColorStop(0, 'rgba(225,242,250,.16)');
        m.addColorStop(1, 'rgba(225,242,250,0)');
        c.fillStyle = m;
        c.fillRect(0, 0, 256, 256);
      }
    }
  });
  wisps.wrapS = wisps.wrapT = THREE.RepeatWrapping;
  const mist = [0.03, 0.09].map((y, i) => {
    const map = wisps.clone();
    map.repeat.set(1.6 + i * 0.4, 3 + i * 0.5);
    const m = mesh(new THREE.PlaneGeometry(HALF * 2 + 0.1, len - 1.2), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, opacity: 0.5 - i * 0.22 }), FREEZER_X, y, mid - 0.4, g, false);
    m.rotation.x = -Math.PI / 2;
    return { map, i };
  });

  // ---- light: two cold tubes, and one lamp that goes to whichever door is open
  for (const x of [-0.7, 0.7]) box(0.07, 0.04, 6.2, glow('#dff6ff', 1.7), FREEZER_X + x, 2.98, -11, g, false);
  for (const z of [-9, -12.8]) {
    const l = new THREE.PointLight('#c4e8fb', 5, 8, 1.5);
    l.position.set(FREEZER_X, 2.7, z);
    g.add(l);
  }
  const show = new THREE.PointLight('#ffffff', 0, 4, 1.4);
  g.add(show);
  mergeStatic(g, [roof, ...units.map((x) => x.u)]);
  // the roof already shades everything in here, so nothing else needs to cast
  g.traverse((n) => (n.castShadow = n === roof));
  strips.forEach((s) => s.traverse((n) => (n.castShadow = false)));

  let tick = 0;
  const ray = new THREE.Raycaster();
  return {
    group: g,
    handle: (i) => units[i].handle,
    setCurtain: (k) => strips.forEach((s, i) => {
      const d = (i - (N - 1) / 2) / (N / 2);
      const near = Math.max(0, 1 - Math.abs(d) * 0.75);
      s.userData.push = k * near;
      s.userData.lean = k * Math.sign(d || 1) * (0.16 - Math.abs(d) * 0.1);
    }),
    // open: { [project]: 0..1 }
    setDoors(open) {
      let best = 0;
      units.forEach((x, i) => {
        const k = open[i] ?? 0;
        x.door.rotation.y = k * 1.85;
        x.glass.opacity = 0.96 - 0.8 * smooth(0, 0.6, k);
        x.lining.emissiveIntensity = 0.02 + 0.03 * k;
        x.lamp.emissiveIntensity = 1 + 0.6 * k;
        if (k > best) {
          best = k;
          show.position.copy(unitPoint(i, 0, 1.95, 0.1));
          show.color.copy(x.tint).lerp(new THREE.Color('#ffffff'), 0.7);
        }
      });
      show.intensity = 3.4 * best;
    },
    // from out in the store, only the freezer at the far end can be made out
    showAll: (on) => units.forEach((x, i) => (x.exhibit.root.visible = on || i === units.length - 1)),
    showCurtain: (on) => strips.forEach((s) => (s.visible = on)),
    // which freezer is under the pointer? x and y run from -1 to 1
    pick(x, y, camera) {
      ray.setFromCamera({ x, y }, camera);
      return ray.intersectObjects(units.map((u) => u.hit))[0]?.object.userData.project ?? null;
    },
    // behind frost, movement can be coarse: closed freezers take turns
    update(time, calm) {
      const t = calm ? 6 : time;
      tick++;
      units.forEach((x, i) => {
        if (x.door.rotation.y > 0 || (tick + i) % 7 === 0) x.exhibit.update(t + i * 1.7);
      });
      mist.forEach(({ map, i }) => map.offset.set(t * (0.006 + i * 0.004), t * (0.012 - i * 0.007)));
    },
    sway(time, calm) {
      strips.forEach((s, i) => {
        s.rotation.x = 1.0 * (s.userData.push ?? 0) + (calm ? 0 : 0.012 * Math.sin(time * 1.1 + i));
        s.rotation.z = s.userData.lean ?? 0;
      });
    },
  };
}
