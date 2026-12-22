import * as THREE from 'three';
import { mat, glow, mesh, box, rbox, cyl, canvasTex, textTex, rng, mergeStatic } from './helpers.js';

// The staff-only lobby between the store and the elevator: lockers, a rota, and a call button.
const [X0, X1, Z0, Z1, H] = [-8.98, -5.5, -6.95, -10.24, 2.75];
const [DL, DR, DH] = [-8.15, -6.85, 2.12]; // elevator doorway

export function buildLobby(parent) {
  const g = new THREE.Group();
  parent.add(g);
  const cx = (X0 + X1) / 2;
  const cz = (Z0 + Z1) / 2;
  const w = X1 - X0;
  const d = Z0 - Z1;
  const upper = mat('#b9b49d', { roughness: 0.9 });
  const lower = mat('#3f5a55', { roughness: 0.45 });
  const trim = mat('#1c2422', { roughness: 0.5 });
  const brass = mat('#8f6d36', { metalness: 0.6, roughness: 0.62 });
  const steel = mat('#8f9a9c', { metalness: 0.7, roughness: 0.35 });

  // ---- shell: gloss paint to waist height, tired cream above
  const lino = canvasTex(512, 512, (c) => {
    const r = rng(9);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      c.fillStyle = (i + j) % 2 ? '#6b2f2c' : '#8d8a78';
      c.fillRect(i * 128, j * 128, 128, 128);
    }
    for (let i = 0; i < 1500; i++) {
      c.fillStyle = r() > 0.5 ? 'rgba(0,0,0,.12)' : 'rgba(255,255,255,.07)';
      c.fillRect(r() * 512, r() * 512, 2 + r() * 4, 1 + r() * 2);
    }
  });
  lino.wrapS = lino.wrapT = THREE.RepeatWrapping;
  lino.repeat.set(w / 1.6, d / 1.6);
  const floor = mesh(new THREE.PlaneGeometry(w, d + 0.1), new THREE.MeshStandardMaterial({ map: lino, roughness: 0.45 }), cx, 0.012, cz, g);
  floor.rotation.x = -Math.PI / 2;
  floor.castShadow = false;
  box(w, 0.08, d, mat('#8c8876', { roughness: 1 }), cx, H + 0.04, cz, g);
  // a wall panel in two colours with a dark line between; u runs along the wall
  const wall = (x, z, len, side, y0 = 0) => {
    const put = (a, b, m, t = 0.08) => (side ? box(t, b - a, len, m, x, (a + b) / 2, z, g) : box(len, b - a, t, m, x, (a + b) / 2, z, g));
    if (y0 < 1.2) put(y0, 1.2, lower);
    if (y0 < 1.2) put(1.2, 1.235, trim, 0.095);
    put(Math.max(y0, 1.235), H, upper);
  };
  wall(X0, cz, d, true);
  wall(X1, cz, d, true);
  wall((X0 + DL) / 2, Z1, DL - X0, false);
  wall((DR + X1) / 2, Z1, X1 - DR, false);
  wall((DL + DR) / 2, Z1, DR - DL, false, DH);
  // the back of the store wall, either side of the staff door
  wall((X0 - 8.3) / 2, Z0 - 0.05, -8.3 - X0, false);
  wall((-7.33 + X1) / 2, Z0 - 0.05, X1 + 7.33, false);
  wall(-7.815, Z0 - 0.05, 0.97, false, 2.16);

  // ---- elevator doorway: brass surround and two sliding leaves
  for (const x of [DL, DR]) box(0.09, DH + 0.05, 0.16, brass, x, DH / 2, Z1 + 0.01, g);
  box(DR - DL + 0.09, 0.09, 0.16, brass, (DL + DR) / 2, DH + 0.02, Z1 + 0.01, g);
  const half = (DR - DL) / 2;
  const leafMat = mat('#6a4a2f', { metalness: 0.35, roughness: 0.4 });
  const leaves = [-1, 1].map((s) => {
    const leaf = new THREE.Group();
    g.add(leaf);
    box(half, DH, 0.03, leafMat, 0, DH / 2, 0, leaf);
    // a sunburst split down the middle
    for (let i = 0; i < 6; i++) {
      const a = (i / 5) * (Math.PI / 2);
      const L = 0.5;
      const ray = box(0.012, L, 0.006, brass, s * (-half / 2 + Math.cos(a) * (L / 2 + 0.05)), 1.2 + Math.sin(a) * (L / 2 + 0.05), 0.018, leaf, false);
      ray.rotation.z = s * (a - Math.PI / 2);
    }
    for (const y of [0.25, 0.32, 0.95, 1.02]) box(half - 0.06, 0.01, 0.006, brass, 0, y, 0.018, leaf, false);
    mergeStatic(leaf);
    return leaf;
  });
  const setDoors = (k) => leaves.forEach((l, i) => l.position.set((DL + DR) / 2 + (i ? 1 : -1) * (half / 2 + k * (half - 0.03)), 0, Z1 - 0.06));

  // ---- floor lamps over the door
  rbox(0.86, 0.2, 0.04, 0.012, trim, (DL + DR) / 2, DH + 0.27, Z1 + 0.06, g);
  const lamps = ['G', '1', '2', '3'].map((s, i) => {
    const m = new THREE.MeshBasicMaterial({ map: textTex(s, { w: 128, h: 128, size: 100, weight: 800, spacing: 0, color: '#ffffff' }), transparent: true, depthWrite: false });
    mesh(new THREE.PlaneGeometry(0.15, 0.15), m, (DL + DR) / 2 + (i - 1.5) * 0.2, DH + 0.27, Z1 + 0.085, g, false);
    return m;
  });

  // ---- call button
  rbox(0.13, 0.26, 0.02, 0.008, brass, -6.47, 1.16, Z1 + 0.05, g);
  const ring = new THREE.MeshStandardMaterial({ color: '#2b1c0d', emissive: '#ffb04d', emissiveIntensity: 0.12, roughness: 0.4 });
  const button = cyl(0.034, 0.034, 0.024, ring, -6.47, 1.17, Z1 + 0.062, g, 28);
  button.rotation.x = Math.PI / 2;
  mesh(new THREE.PlaneGeometry(0.1, 0.034), new THREE.MeshBasicMaterial({ transparent: true, map: textTex('CALL', { w: 192, h: 64, size: 50, weight: 800, spacing: 4, color: '#241607' }) }), -6.47, 1.255, Z1 + 0.0615, g, false);
  const call = new THREE.Object3D();
  call.position.set(-6.47, 1.17, Z1 + 0.08);
  g.add(call);

  // ---- lockers and a bench along the right wall
  const doorMat = mat('#6f8f8a', { roughness: 0.45, metalness: 0.3 });
  for (let i = 0; i < 5; i++) {
    const z = -7.4 - i * 0.42;
    rbox(0.4, 1.85, 0.41, 0.008, trim, X1 - 0.25, 0.98, z, g);
    rbox(0.02, 1.78, 0.38, 0.006, doorMat, X1 - 0.455, 0.98, z, g);
    for (let k = 0; k < 4; k++) box(0.006, 0.012, 0.2, trim, X1 - 0.467, 1.68 - k * 0.04, z, g, false);
    box(0.02, 0.1, 0.02, steel, X1 - 0.475, 1.02, z + 0.13, g);
  }
  const tape = mesh(new THREE.PlaneGeometry(0.3, 0.08), new THREE.MeshBasicMaterial({ color: '#c9c3ad', map: canvasTex(300, 80, (c) => {
    c.fillStyle = '#efe9d6';
    c.fillRect(0, 0, 300, 80);
    c.fillStyle = '#26221c';
    c.font = '400 62px "Reenie Beanie", cursive';
    c.textAlign = 'center';
    c.fillText('do not feed', 150, 58);
  }) }), X1 - 0.468, 1.36, -8.24, g, false);
  tape.rotation.y = -Math.PI / 2;

  // ---- rota and time clock on the left wall
  rbox(0.03, 0.8, 1.15, 0.01, mat('#5d3c22', { roughness: 0.7 }), X0 + 0.055, 1.72, -8.75, g);
  const rota = mesh(new THREE.PlaneGeometry(1.07, 0.72), new THREE.MeshStandardMaterial({ roughness: 0.95, map: canvasTex(856, 576, (c) => {
    c.fillStyle = '#a9794a';
    c.fillRect(0, 0, 856, 576);
    c.fillStyle = '#f0ead8';
    c.fillRect(40, 36, 500, 500);
    c.fillStyle = '#22201c';
    c.font = '800 46px Archivo, sans-serif';
    c.fillText('This week', 70, 100);
    c.font = '400 56px "Reenie Beanie", cursive';
    [['Mon', 'nobody'], ['Tue', 'nobody'], ['Wed', 'the lemons'], ['Thu', 'nobody'], ['Fri', 'you']].forEach(([a, b], i) => {
      c.fillText(a, 72, 180 + i * 76);
      c.fillText(b, 220, 180 + i * 76);
    });
    c.fillStyle = '#ffd0de';
    c.fillRect(590, 70, 210, 210);
    c.fillStyle = '#22201c';
    c.fillText('smile, the', 606, 150);
    c.fillText('milk can see', 602, 214);
  }) }), X0 + 0.075, 1.72, -8.75, g, false);
  rota.rotation.y = Math.PI / 2;
  rbox(0.16, 0.36, 0.28, 0.02, steel, X0 + 0.12, 1.45, -7.75, g);
  const dial = mesh(new THREE.CircleGeometry(0.09, 30), new THREE.MeshBasicMaterial({ color: '#d9d2bd' }), X0 + 0.202, 1.52, -7.75, g, false);
  dial.rotation.y = Math.PI / 2;
  box(0.004, 0.065, 0.007, trim, X0 + 0.205, 1.545, -7.75, g, false);
  box(0.004, 0.007, 0.05, trim, X0 + 0.205, 1.52, -7.77, g, false);

  // a mop, resting
  cyl(0.15, 0.12, 0.28, mat('#d3b12a', { roughness: 0.5 }), X0 + 0.28, 0.15, -9.9, g, 24);
  const mop = cyl(0.012, 0.012, 1.5, mat('#c7a77a'), X0 + 0.2, 0.88, -9.98, g, 10);
  mop.rotation.z = 0.12;

  // ---- one strip light
  box(0.14, 0.05, 1.3, trim, cx + 0.1, H - 0.03, cz, g, false);
  const tube = glow('#fff1d0', 1.6);
  box(0.07, 0.03, 1.2, tube, cx + 0.1, H - 0.065, cz, g, false);
  const light = new THREE.PointLight('#ffe9c0', 0, 6, 1.4);
  light.position.set(cx + 0.1, H - 0.35, cz + 0.3);
  g.add(light);
  mergeStatic(g, [...leaves, button]);

  const on = new THREE.Color('#ffc26b').multiplyScalar(1.5);
  const off = new THREE.Color('#5a4a34');
  setDoors(0);
  return {
    group: g,
    call,
    set({ doors = 0, lit = false, floor = 0, level = 1 }) {
      setDoors(doors);
      ring.emissiveIntensity = lit ? 1.6 : 0.12;
      lamps.forEach((m, i) => m.color.copy(i === floor ? on : off));
      light.intensity = 6 * level;
      tube.emissiveIntensity = 0.15 + 1.45 * level;
    },
  };
}
