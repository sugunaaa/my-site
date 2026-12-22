import * as THREE from 'three';
import { mat, glow, mesh, box, rbox, cyl, canvasTex, textTex, rng, lerp, smooth, mergeStatic } from './helpers.js';
import { buildLobby } from './lobby.js';

// An old through-lift behind the staff lobby. You step in from the lobby; the far side opens onto
// one floor per job. Floors ride past the gate, so the cab itself never moves.
export const LIFT_X = -7.5; // centre of the gate
const SHAFT_Z = -13.12;
const GATE_Z = -12.94;
const STOREY = 4.4;
const OPEN_W = 1.9;
const OPEN_H = 2.12;
const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// key, fill and accent light for each stop: [colour, strength, x, y, z]
const MOODS = [
  [['#ffb970', 0.5, 0, 2, -1], ['#ffb970', 0, 0, 2, -2], ['#ffb970', 0, 0, 2, -3]],
  [['#b48cff', 8, 0, 2.8, -1.4], ['#7a4dff', 10, 0, 1.4, -5.4], ['#36e0d0', 6, 0, 1.2, -3]],
  [['#ffd9a0', 9, 0, 2.8, -2.4], ['#ffb04d', 4, -0.5, 0.95, -4.6], ['#6fe0b5', 3, 0.7, 1.1, -4.7]],
  [['#e4fbff', 10, 0, 2.8, -2], ['#7fe8e0', 7, -1.8, 1.8, -5.2], ['#9fd4ff', 7, 1.8, 1.8, -5.2]],
];

export function buildElevator(scene) {
  const g = new THREE.Group();
  scene.add(g);
  const cab = new THREE.Group();
  g.add(cab);

  // ---- the cab: dark panelling, brass and a tired bulb
  const grain = canvasTex(256, 512, (c, w, h) => {
    const r = rng(3);
    c.fillStyle = '#4a2f20';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 240; i++) {
      c.strokeStyle = r() > 0.5 ? 'rgba(20,10,6,.2)' : 'rgba(150,100,66,.12)';
      c.lineWidth = 0.6 + r() * 2;
      const x = r() * w;
      c.beginPath();
      c.moveTo(x, 0);
      c.bezierCurveTo(x + (r() - 0.5) * 26, h * 0.3, x + (r() - 0.5) * 26, h * 0.7, x + (r() - 0.5) * 12, h);
      c.stroke();
    }
  });
  const walnut = new THREE.MeshStandardMaterial({ map: grain, roughness: 0.42 });
  const walnutDark = new THREE.MeshStandardMaterial({ map: grain, color: '#8a7468', roughness: 0.5 });
  const brass = mat('#a8803f', { metalness: 0.9, roughness: 0.32 });
  const satin = mat('#7d602f', { metalness: 0.5, roughness: 0.8 });
  const iron = mat('#1b1a19', { metalness: 0.5, roughness: 0.5 });
  const [x0, x1, z0, z1] = [-8.95, -6.4, -10.3, GATE_Z];
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  const depth = z0 - z1;
  box(x1 - x0, 0.05, depth + 0.1, mat('#3a1518', { roughness: 0.95 }), cx, 0.005, cz, cab);
  box(x1 - x0, 0.06, depth, walnutDark, cx, 2.62, cz, cab);
  for (const [x, s] of [[x0, 1], [x1, -1]]) {
    box(0.05, 2.6, depth, walnutDark, x, 1.3, cz, cab);
    for (let i = 0; i < 3; i++) for (const [y, h] of [[0.52, 0.8], [1.76, 1.35]])
      rbox(0.03, h, depth / 3 - 0.1, 0.012, walnut, x + s * 0.03, y, z0 - (depth / 3) * (i + 0.5), cab);
    const rail = cyl(0.018, 0.018, depth - 0.3, brass, x + s * 0.09, 1.02, cz, cab, 14);
    rail.rotation.x = Math.PI / 2;
  }
  // front wall round the gate
  const gl = LIFT_X - OPEN_W / 2;
  const gr = LIFT_X + OPEN_W / 2;
  box(gl - x0, 2.6, 0.06, walnut, (gl + x0) / 2, 1.3, z1, cab);
  if (x1 > gr) box(x1 - gr, 2.6, 0.06, walnut, (gr + x1) / 2, 1.3, z1, cab);
  box(OPEN_W, 2.6 - OPEN_H, 0.06, walnut, LIFT_X, (2.6 + OPEN_H) / 2, z1, cab);
  for (const x of [gl, gr]) box(0.035, OPEN_H, 0.09, satin, x, OPEN_H / 2, z1 + 0.005, cab);
  box(OPEN_W + 0.035, 0.035, 0.09, satin, LIFT_X, OPEN_H, z1 + 0.005, cab);
  box(OPEN_W, 0.02, 0.26, brass, LIFT_X, 0.025, z1 - 0.08, cab);

  // ceiling lamp
  cyl(0.24, 0.27, 0.05, brass, cx, 2.57, cz, cab, 36);
  const bulb = glow('#ffc98a', 1.8);
  cyl(0.21, 0.21, 0.02, bulb, cx, 2.54, cz, cab, 36).castShadow = false;
  const lamp = new THREE.PointLight('#ffb765', 4, 6, 1.6);
  lamp.position.set(cx, 2.3, cz + 0.2);
  g.add(lamp);

  // floor buttons beside the gate
  const panel = new THREE.Group();
  panel.position.set((x0 + gl) / 2, 1.2, z1 + 0.035);
  cab.add(panel);
  rbox(0.2, 0.52, 0.02, 0.008, brass, 0, 0, 0, panel);
  const lit = new THREE.Color('#ffb04d');
  const buttons = ['G', '1', '2', '3'].map((label, i) => {
    const y = -0.18 + i * 0.12;
    const m = new THREE.MeshStandardMaterial({ color: '#0d0c0b', emissive: lit, emissiveIntensity: 0.1, roughness: 0.4 });
    cyl(0.034, 0.034, 0.02, m, 0, y, 0.014, panel, 28).rotation.x = Math.PI / 2;
    mesh(new THREE.PlaneGeometry(0.044, 0.044), new THREE.MeshBasicMaterial({ transparent: true, map: textTex(label, { w: 128, h: 128, size: 92, weight: 800, spacing: 0, color: '#ffe9c9' }) }), 0, y, 0.0255, panel, false);
    return m;
  });
  const press = new THREE.Object3D(); // where a finger lands
  panel.add(press);

  // half-moon floor indicator over the gate
  const dial = new THREE.Group();
  dial.position.set(LIFT_X, OPEN_H + 0.1, z1 + 0.04);
  cab.add(dial);
  const face = canvasTex(512, 256, (c, w) => {
    c.fillStyle = '#ead9b4';
    c.beginPath();
    c.arc(w / 2, 250, 244, Math.PI, 0);
    c.fill();
    c.fillStyle = '#2a1a10';
    c.font = '800 62px Archivo, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    ['G', '1', '2', '3'].forEach((s, i) => {
      const a = Math.PI * (0.86 - i * 0.24);
      c.fillText(s, w / 2 + Math.cos(a) * 186, 250 - Math.sin(a) * 186);
    });
  });
  mesh(new THREE.PlaneGeometry(0.56, 0.28), new THREE.MeshBasicMaterial({ map: face, transparent: true, color: '#b99a6a' }), 0, 0.14, 0.004, dial, false);
  mesh(new THREE.TorusGeometry(0.275, 0.012, 10, 40, Math.PI), brass, 0, 0.005, 0.008, dial);
  const needle = new THREE.Group();
  needle.position.set(0, 0.01, 0.014);
  dial.add(needle);
  box(0.009, 0.17, 0.004, iron, 0, 0.085, 0, needle, false);
  cyl(0.018, 0.018, 0.01, brass, 0, 0, 0, needle).rotation.x = Math.PI / 2;

  // ---- folding lattice gate
  const COLS = 9;
  const ROWS = 5;
  const gate = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat('#a8803f', { metalness: 0.7, roughness: 0.62 }), COLS + (COLS - 1) * ROWS * 2);
  gate.frustumCulled = false;
  gate.castShadow = true;
  cab.add(gate);
  const o = new THREE.Object3D();
  let gateK = -1;
  function setGate(k) {
    if (k === gateK) return;
    gateK = k;
    const s = lerp(OPEN_W / (COLS - 1), 0.03, k);
    const L = 0.4;
    let n = 0;
    const put = (x, y, z, w, h, r) => {
      o.position.set(x, y, z);
      o.rotation.z = r;
      o.scale.set(w, h, 0.007);
      o.updateMatrix();
      gate.setMatrixAt(n++, o.matrix);
    };
    for (let i = 0; i < COLS; i++) put(gr - i * s, OPEN_H / 2, GATE_Z - 0.02, 0.016, OPEN_H - 0.05, 0);
    for (let i = 0; i < COLS - 1; i++) for (let j = 0; j < ROWS; j++) for (const d of [-1, 1])
      put(gr - (i + 0.5) * s, 0.22 + (j * (OPEN_H - 0.44)) / (ROWS - 1), GATE_Z - 0.02 + d * 0.007, 0.012, L, d * Math.asin(s / L));
    gate.instanceMatrix.needsUpdate = true;
  }

  // ---- the shaft wall between storeys, with painted floor numbers
  const shaft = new THREE.Group();
  g.add(shaft);
  const bricks = canvasTex(512, 512, (c) => {
    const r = rng(8);
    c.fillStyle = '#15110f';
    c.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 16; y++) for (let x = -1; x < 6; x++) {
      const l = 34 + r() * 22;
      c.fillStyle = `rgb(${l * 1.25},${l * 0.95},${l * 0.82})`;
      c.fillRect(x * 100 + (y % 2) * 50 + 2, y * 32 + 2, 96, 28);
    }
  });
  bricks.wrapS = bricks.wrapT = THREE.RepeatWrapping;
  const band = (from, to) => {
    const geo = new THREE.PlaneGeometry(3.4, to - from);
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 1.9, (uv.getY(i) * (to - from)) / 1.8);
    mesh(geo, new THREE.MeshStandardMaterial({ map: bricks, roughness: 0.95 }), LIFT_X, (from + to) / 2, SHAFT_Z, shaft, false);
  };
  band(-1, STOREY);
  for (let i = 1; i < 3; i++) band(i * STOREY + 2.5, (i + 1) * STOREY);
  for (let i = 1; i <= 3; i++) {
    mesh(new THREE.PlaneGeometry(0.9, 0.9), new THREE.MeshBasicMaterial({ transparent: true, map: textTex(String(i), { w: 256, h: 256, size: 230, weight: 800, color: '#b9975a' }) }), LIFT_X, i * STOREY - 0.85, SHAFT_Z + 0.01, shaft, false);
    box(3.4, 0.03, 0.03, glow('#ffb04d', 1.4), LIFT_X, i * STOREY - 0.06, SHAFT_Z + 0.03, shaft, false);
  }

  const lobby = buildLobby(g);

  // ---- floors
  const floors = [null, networkRoom(), specRoom(), labRoom()];
  floors.forEach((f) => {
    if (!f) return;
    f.root.position.set(LIFT_X, 0, SHAFT_Z);
    mergeStatic(f.root, f.moving);
    g.add(f.root);
  });
  const lights = [0, 1, 2].map(() => {
    const l = new THREE.PointLight('#ffffff', 0, 9, 1.5);
    g.add(l);
    return l;
  });
  mergeStatic(cab, [needle, gate, ...panel.children]);

  const ca = new THREE.Color();
  const cb = new THREE.Color();
  return {
    group: g,
    lobby,
    press,
    // at: height in storeys (0 = the shop), gate: 0 shut to 1 open, call: the lit button
    set({ at = 0, gate: k = 0, call = 0 }) {
      setGate(k);
      shaft.position.y = -at * STOREY;
      floors.forEach((f, i) => {
        if (!f) return;
        f.root.position.y = (i - at) * STOREY;
        f.root.visible = Math.abs(i - at) < 0.85;
      });
      needle.rotation.z = Math.PI * (0.36 - at * 0.24);
      buttons.forEach((m, i) => (m.emissiveIntensity = i === call ? 1.5 : 0.08));
      press.position.set(0, -0.18 + call * 0.12, 0.03);
      const a = Math.min(3, Math.floor(at));
      const b = Math.min(3, a + 1);
      const f = smooth(0.15, 0.85, at - a);
      lights.forEach((l, i) => {
        const A = MOODS[a][i];
        const B = MOODS[b][i];
        l.color.copy(ca.set(A[0])).lerp(cb.set(B[0]), f);
        // the room's own lights fall away as its floor slides out of view
        l.intensity = lerp(A[1], B[1], f) * (1 - 0.6 * Math.sin(Math.PI * (at - a)));
        l.position.set(LIFT_X + lerp(A[2], B[2], f), lerp(A[3], B[3], f), SHAFT_Z + lerp(A[4], B[4], f));
      });
    },
    update(time, calm, moving) {
      const t = calm ? 4 : time;
      lamp.intensity = 4 - (calm ? 0 : moving * (0.8 + 0.7 * Math.sin(time * 9) * Math.sin(time * 4.3)));
      floors.forEach((f) => f?.root.visible && f.update(t));
    },
  };
}

// A plain room shell; every floor is built around the same opening.
function shell(root, w, d, wall, ground, h = 3.1) {
  box(w, 0.05, d, ground, 0, -0.012, -d / 2, root).castShadow = false;
  box(w, 0.08, d, wall, 0, h, -d / 2, root).castShadow = false;
  box(w, h, 0.08, wall, 0, h / 2, -d, root).castShadow = false;
  for (const s of [-1, 1]) {
    box(0.08, h, d, wall, (s * w) / 2, h / 2, -d / 2, root).castShadow = false;
    box((w - OPEN_W) / 2, h, 0.06, wall, s * (OPEN_W / 2 + (w - OPEN_W) / 4), h / 2, 0, root).castShadow = false;
  }
}

// ---- floor 1: a switch room, with the whole network floating in the middle
function networkRoom() {
  const root = new THREE.Group();
  const r = rng(31);
  shell(root, 6.4, 7.4, mat('#15141d', { roughness: 0.85 }), mat('#111119', { roughness: 0.4 }));
  const metal = mat('#0f1016', { metalness: 0.4, roughness: 0.45 });
  const face = canvasTex(256, 896, (c, w, h) => {
    c.fillStyle = '#0c0d13';
    c.fillRect(0, 0, w, h);
    for (let u = 0; u < 21; u++) {
      const y = 8 + u * 42;
      c.fillStyle = u % 5 === 4 ? '#0a0a0f' : '#20222e';
      c.fillRect(10, y, w - 20, 38);
      if (u % 5 === 4) continue;
      for (let i = 0; i < 12; i++) for (const row of [0, 1]) {
        c.fillStyle = '#07080c';
        c.fillRect(52 + i * 15, y + 5 + row * 15, 11, 11);
      }
      c.fillStyle = '#4b3a86';
      c.fillRect(16, y + 6, 24, 5);
    }
  });
  const front = new THREE.MeshStandardMaterial({ map: face, roughness: 0.5, metalness: 0.2 });
  const spots = [];
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) {
    const z = -1.05 - i * 0.84;
    rbox(0.9, 2.3, 0.8, 0.015, metal, s * 2.62, 1.16, z, root);
    const f = mesh(new THREE.PlaneGeometry(0.72, 2.16), front, s * 2.165, 1.16, z, root, false);
    f.rotation.y = -s * (Math.PI / 2);
    for (let u = 0; u < 21; u++) if (u % 5 !== 4) for (let k = 0; k < 8; k++) if (r() < 0.62) spots.push([s * 2.158, 0.115 + (20 - u) * 0.1013 + (r() < 0.5 ? 0.012 : 0.047), z + (r() - 0.5) * 0.48]);
  }
  // blinking port lights
  const leds = new THREE.InstancedMesh(new THREE.BoxGeometry(0.004, 0.012, 0.018), new THREE.MeshBasicMaterial({ toneMapped: false }), spots.length);
  const o = new THREE.Object3D();
  const tones = ['#2ff5c8', '#2ff5c8', '#8b6bff', '#ffb04d'].map((c) => new THREE.Color(c));
  spots.forEach((p, i) => {
    o.position.set(...p);
    o.updateMatrix();
    leds.setMatrixAt(i, o.matrix);
    leds.setColorAt(i, tones[i % 4]);
  });
  leds.frustumCulled = false;
  root.add(leds);

  // cable bundles gathering over the middle
  const cables = ['#5c3fd0', '#1f8f88', '#2a2b38', '#a13c78'].map((c) => mat(c, { roughness: 0.6 }));
  for (let i = 0; i < 20; i++) {
    const s = i % 2 ? 1 : -1;
    const z = -1.1 - r() * 5;
    const x = (r() - 0.5) * 0.3;
    const curve = new THREE.CatmullRomCurve3([v(s * 2.35, 2.25, z), v(s * 1.7, 2.82 - r() * 0.12, z), v(s * 0.8, 2.72 - r() * 0.35, lerp(z, -3.5, 0.6)), v(x, 2.86, -3.5 + (r() - 0.5) * 0.3)]);
    mesh(new THREE.TubeGeometry(curve, 26, 0.012, 6), cables[i % 4], 0, 0, 0, root, false);
  }
  cyl(0.34, 0.26, 0.24, metal, 0, 2.95, -3.5, root, 36);

  // projector table
  cyl(0.62, 0.7, 0.1, metal, 0, 0.74, -3.5, root, 48);
  cyl(0.2, 0.34, 0.7, metal, 0, 0.36, -3.5, root, 32);
  for (const [rad, c] of [[0.6, '#8b6bff'], [0.38, '#2ff5c8']]) mesh(new THREE.TorusGeometry(rad, 0.008, 8, 64), glow(c, 2.2), 0, 0.795, -3.5, root, false).rotation.x = Math.PI / 2;
  mesh(new THREE.CylinderGeometry(1.25, 0.55, 1.6, 48, 1, true), new THREE.MeshBasicMaterial({ color: '#6d4dff', transparent: true, opacity: 0.045, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }), 0, 1.6, -3.5, root, false);

  // the topology: two cores, a ring of switches, a wider ring of devices
  const net = new THREE.Group();
  net.position.set(0, 1.62, -3.5);
  root.add(net);
  const nodes = [];
  const links = [];
  const ring = (n, rad, y, size, tone, phase = 0) => Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2 + phase;
    nodes.push({ p: v(Math.cos(a) * rad, y + (r() - 0.5) * 0.14, Math.sin(a) * rad), size, tone });
    return nodes.length - 1;
  });
  const core = ring(2, 0.17, 0.5, 0.07, 1.5);
  const mid = ring(6, 0.58, 0.1, 0.048, 1.2, 0.3);
  const edge = ring(18, 1.12, -0.36, 0.026, 1);
  links.push([core[0], core[1]]);
  mid.forEach((m, i) => {
    links.push([core[0], m], [core[1], m], [m, mid[(i + 1) % 6]]);
    for (let k = 0; k < 3; k++) links.push([m, edge[(i * 3 + k + 1) % 18]]);
  });
  const violet = new THREE.MeshBasicMaterial({ color: new THREE.Color('#9a7bff').multiplyScalar(1.3), toneMapped: false });
  const teal = new THREE.MeshBasicMaterial({ color: new THREE.Color('#3ff0d2').multiplyScalar(1.2), toneMapped: false });
  const wire = new THREE.MeshBasicMaterial({ color: '#4f3fa8', toneMapped: false });
  nodes.forEach((n) => mesh(new THREE.IcosahedronGeometry(n.size, 2), n.tone > 1 ? violet : teal, ...n.p, net, false));
  links.forEach(([a, b]) => {
    const A = nodes[a].p;
    const B = nodes[b].p;
    const m = mesh(new THREE.CylinderGeometry(0.0035, 0.0035, A.distanceTo(B), 5), wire, 0, 0, 0, net, false);
    m.position.copy(A).add(B).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(v(0, 1, 0), B.clone().sub(A).normalize());
  });
  mergeStatic(net);
  const packets = new THREE.InstancedMesh(new THREE.SphereGeometry(0.013, 8, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffffff').multiplyScalar(1.6), toneMapped: false }), 46);
  packets.frustumCulled = false;
  net.add(packets);
  const p = v();
  let last = -1;
  const c = new THREE.Color();
  return {
    root,
    moving: [net, leds],
    update(time) {
      net.rotation.y = time * 0.12;
      net.position.y = 1.62 + Math.sin(time * 0.8) * 0.02;
      for (let i = 0; i < packets.count; i++) {
        const k = time * (0.35 + (i % 5) * 0.07) + i * 0.37;
        const [a, b] = links[(i * 7 + Math.floor(k) * 11) % links.length];
        o.position.copy(p.lerpVectors(nodes[a].p, nodes[b].p, k % 1));
        o.updateMatrix();
        packets.setMatrixAt(i, o.matrix);
      }
      packets.instanceMatrix.needsUpdate = true;
      if (Math.abs(time - last) < 0.12) return;
      last = time;
      spots.forEach((_, i) => leds.setColorAt(i, c.copy(tones[i % 4]).multiplyScalar(Math.sin(time * (1.5 + (i % 7) * 0.5) + i * 1.7) > -0.2 ? 1.25 : 0.12)));
      leds.instanceColor.needsUpdate = true;
    },
  };
}

// ---- floor 2: a reading room where an agent audits a spec, one vague word at a time
function specRoom() {
  const root = new THREE.Group();
  const r = rng(23);
  shell(root, 6.4, 7.2, mat('#2a2721', { roughness: 0.95 }), mat('#1d2a25', { roughness: 0.6 }));
  const INK = '#2b2a27';
  const sheet = (marks) => canvasTex(256, 340, (c) => {
    c.fillStyle = '#efe6d2';
    c.fillRect(0, 0, 256, 340);
    c.fillStyle = INK;
    c.fillRect(24, 26, 120, 11);
    for (let i = 0; i < 17; i++) {
      const w = i % 5 === 4 ? 90 : 170 + r() * 36;
      if (marks && r() < 0.3) {
        c.fillStyle = '#ffb52e';
        c.fillRect(30 + r() * 90, 53 + i * 16, 56, 12);
      }
      c.fillStyle = 'rgba(43,42,39,.55)';
      c.fillRect(24, 57 + i * 16, w, 4);
    }
  });
  // drafts waiting their turn, pegged on lines down both sides
  const drafts = [false, true].map((marks) => {
    const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.5, 0.66), new THREE.MeshStandardMaterial({ map: sheet(marks), side: THREE.DoubleSide, roughness: 0.95 }), 24);
    m.frustumCulled = false;
    m.castShadow = true;
    root.add(m);
    return m;
  });
  const line = mat('#8a7a5c', { roughness: 0.8 });
  const pegs = [];
  for (const s of [-1, 1]) for (let row = 0; row < 3; row++) {
    const x = s * (2.05 + row * 0.42);
    const y = 1.5 + row * 0.62;
    cyl(0.005, 0.005, 7, line, x, y, -3.6, root, 6).rotation.x = Math.PI / 2;
    for (let i = 0; i < 8; i++) pegs.push([x, y, -0.9 - i * 0.76 - row * 0.2, s, r() * 6.28]);
  }

  // the spec under review
  const LINES = [
    ['The app should load ', 'quickly', '.', 'How many seconds is quickly?'],
    ['It must support ', 'most browsers', '.', 'Which browsers, and versions?'],
    ['Users can ', 'easily export', ' data.', 'Export to which format?'],
    ['Alerts go to the ', 'right people', '.', 'Who gets which alert?'],
  ];
  const W = 1.36;
  const Hh = 1.72;
  const S = 700 / W; // canvas pixels per metre
  const spots = [];
  const big = canvasTex(700, Math.round(700 * (Hh / W)), (c, w, h) => {
    c.fillStyle = '#f3ebd9';
    c.fillRect(0, 0, w, h);
    c.fillStyle = INK;
    c.font = '800 50px Archivo, sans-serif';
    c.fillText('Product requirements', 56, 100);
    c.fillRect(56, 126, w - 112, 3);
    LINES.forEach(([a, b, e], i) => {
      const y = 214 + i * 168;
      c.font = '600 39px Archivo, sans-serif';
      c.fillStyle = INK;
      c.fillText(a + b + e, 56, y);
      const x = 56 + c.measureText(a).width;
      spots.push([x, y, c.measureText(b).width]);
      c.fillStyle = 'rgba(43,42,39,.22)';
      c.fillRect(56, y + 34, w - 130, 8);
      c.fillRect(56, y + 60, w - 220 - i * 40, 8);
    });
  });
  const doc = new THREE.Group();
  doc.position.set(-0.62, 1.66, -4.1);
  doc.rotation.y = 0.1;
  root.add(doc);
  rbox(W + 0.05, Hh + 0.05, 0.02, 0.008, mat('#6f5d3e', { roughness: 0.7 }), 0, 0, -0.014, doc);
  mesh(new THREE.PlaneGeometry(W, Hh), new THREE.MeshBasicMaterial({ map: big, color: '#cbbfaa' }), 0, 0, 0, doc, false);
  for (const s of [-1, 1]) cyl(0.004, 0.004, 0.7, line, s * 0.5, Hh / 2 + 0.35, -0.014, doc, 6);
  const marks = spots.map(([x, y, w]) => {
    const m = mesh(new THREE.PlaneGeometry(w / S + 0.03, 0.1), new THREE.MeshBasicMaterial({ color: '#ffae1f', transparent: true, opacity: 0, depthWrite: false, blending: THREE.MultiplyBlending, premultipliedAlpha: true }), (x + w / 2) / S - W / 2, Hh / 2 - (y - 13) / S, 0.004, doc, false);
    return m;
  });
  const beam = mesh(new THREE.BoxGeometry(W + 0.16, 0.012, 0.012), glow('#ffc65c', 2.6), 0, 0, 0.03, doc, false);
  const wash = mesh(new THREE.PlaneGeometry(W, 0.2), new THREE.MeshBasicMaterial({ color: '#ffb52e', transparent: true, opacity: 0.16, depthWrite: false }), 0, 0, 0.02, doc, false);

  // each flagged gap becomes a question
  const cards = LINES.map(([, , , q], i) => {
    const m = mesh(new THREE.PlaneGeometry(1.12, 0.32), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: canvasTex(672, 192, (c) => {
      c.fillStyle = '#17362d';
      c.beginPath();
      c.roundRect(3, 3, 666, 186, 14);
      c.fill();
      c.strokeStyle = '#5fd6ae';
      c.lineWidth = 4;
      c.stroke();
      c.strokeRect(34, 72, 48, 48);
      c.fillStyle = '#e6fff5';
      c.font = '600 38px Archivo, sans-serif';
      c.fillText(q, 108, 110);
    }) }), 0.86, 0, -3.8, root, false);
    m.rotation.y = -0.14;
    m.userData.y = 1.66 + Hh / 2 - (spots[i][1] - 13) / S;
    return m;
  });

  // the machine it all runs on, right there in the room
  const wood = mat('#4b3724', { roughness: 0.55 });
  rbox(2.9, 0.06, 0.7, 0.015, wood, 0, 0.6, -3.9, root);
  for (const s of [-1, 1]) rbox(0.07, 0.58, 0.6, 0.01, wood, s * 1.3, 0.29, -3.9, root);
  rbox(0.42, 0.13, 0.36, 0.03, mat('#b9b6ab', { metalness: 0.6, roughness: 0.35 }), 0.95, 0.695, -3.85, root);
  box(0.05, 0.008, 0.004, glow('#5fffc0', 2.4), 1.08, 0.69, -3.667, root, false);
  const page = mat('#e2d8c2', { roughness: 0.95 });
  for (let i = 0; i < 16; i++) box(0.3, 0.007, 0.4, page, -0.95 + (r() - 0.5) * 0.03, 0.635 + i * 0.0075, -3.85, root).rotation.y = (r() - 0.5) * 0.24;

  const o = new THREE.Object3D();
  return {
    root,
    moving: [doc, ...drafts, ...cards],
    update(time) {
      pegs.forEach(([x, y, z, s, p], i) => {
        const sway = Math.sin(time * 0.7 + p) * 0.05;
        o.position.set(x + sway * 0.33, y - 0.33, z);
        o.rotation.set(0, -s * 0.85, sway);
        o.updateMatrix();
        drafts[i % 2].setMatrixAt(Math.floor(i / 2), o.matrix);
      });
      drafts.forEach((m) => (m.instanceMatrix.needsUpdate = true));
      // read down the page, leave the questions up, then start again
      const k = (time % 13) / 13;
      const y = lerp(Hh / 2, -Hh / 2, Math.min(1, k / 0.5));
      const fade = 1 - smooth(0.93, 1, k);
      const reading = 1 - smooth(0.5, 0.55, k);
      beam.position.y = y;
      wash.position.y = y + 0.1;
      beam.visible = wash.visible = reading > 0.02;
      wash.material.opacity = 0.16 * reading;
      marks.forEach((m, i) => (m.material.opacity = (y < m.position.y ? Math.min(1, (m.position.y - y) / 0.1) : 0) * fade));
      cards.forEach((m, i) => {
        const on = smooth(0.02, 0.24, marks[i].position.y - y) * fade;
        m.material.opacity = on;
        m.position.set(0.98 - on * 0.12, m.userData.y + Math.sin(time * 0.8 + i) * 0.006, -3.8);
      });
    },
  };
}

// ---- floor 3: a clean lab; a pump on a plinth and a glucose trace it has to predict
function labRoom() {
  const root = new THREE.Group();
  const r = rng(44);
  shell(root, 6.4, 7.2, mat('#35525a', { roughness: 0.8 }), mat('#22363c', { roughness: 0.3 }));
  const white = mat('#dfe9ea', { roughness: 0.35 });
  const chrome = mat('#aebfc4', { metalness: 0.85, roughness: 0.25 });
  const dark = mat('#0c171b', { roughness: 0.35 });
  for (const s of [-1, 1]) box(0.05, 0.03, 6.6, glow('#d8fbff', 1.7), s * 2.2, 3.02, -3.6, root, false);

  // the trace: history solid, several models guessing ahead
  let c;
  const trace = canvasTex(1280, 440, (k) => (c = k));
  rbox(4.75, 1.72, 0.06, 0.03, dark, 0, 1.68, -7.04, root);
  const screen = mesh(new THREE.PlaneGeometry(4.6, 1.58), new THREE.MeshBasicMaterial({ map: trace }), 0, 1.68, -7.0, root, false);
  const glucose = (x) => 0.5 + 0.2 * Math.sin(x * 0.9) + 0.12 * Math.sin(x * 2.1 + 1) + 0.04 * Math.sin(x * 5.3);
  const MODELS = [['#ff8fb5', 0.5], ['#ffd166', -0.38], ['#8fb8ff', 0.24], ['#c69bff', -0.18]];
  function drawTrace(time) {
    const [w, h] = [1280, 440];
    const now = 800;
    const at = (px) => h - glucose(time * 0.35 + (px - now) / 170) * h;
    c.fillStyle = '#071215';
    c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(66,224,178,.13)';
    c.fillRect(0, h * 0.34, w, h * 0.36);
    c.strokeStyle = 'rgba(160,220,225,.1)';
    c.lineWidth = 2;
    c.beginPath();
    for (let x = 80 - ((time * 59.5) % 80); x < w; x += 80) c.moveTo(x, 0), c.lineTo(x, h);
    c.stroke();
    c.lineJoin = 'round';
    c.setLineDash([13, 11]);
    c.lineWidth = 4;
    for (const [col, off] of MODELS) {
      c.strokeStyle = col;
      c.beginPath();
      for (let x = now; x <= w; x += 12) {
        const d = (x - now) / (w - now);
        c.lineTo(x, at(x) + off * d * d * 190 * (0.8 + 0.2 * Math.sin(time * 0.5 + off * 9)));
      }
      c.stroke();
    }
    c.setLineDash([]);
    c.strokeStyle = '#52f0c4';
    c.lineWidth = 7;
    c.beginPath();
    for (let x = 0; x <= now; x += 8) c.lineTo(x, at(x));
    c.stroke();
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.arc(now, at(now), 12, 0, 7);
    c.fill();
    c.fillStyle = 'rgba(210,245,245,.75)';
    c.font = '600 27px Archivo, sans-serif';
    c.fillText('Glucose', 26, 42);
    c.fillText('Predicted', now + 26, 42);
    trace.needsUpdate = true;
  }

  // seven functions, seven proofs
  const tickTex = canvasTex(128, 128, (k) => {
    k.strokeStyle = '#fff';
    k.lineWidth = 7;
    k.beginPath();
    k.roundRect(8, 8, 112, 112, 20);
    k.stroke();
    k.lineWidth = 13;
    k.lineCap = k.lineJoin = 'round';
    k.beginPath();
    k.moveTo(36, 66);
    k.lineTo(56, 87);
    k.lineTo(93, 42);
    k.stroke();
  });
  const ticks = Array.from({ length: 7 }, (_, i) => mesh(new THREE.PlaneGeometry(0.26, 0.26), new THREE.MeshBasicMaterial({ map: tickTex, transparent: true, depthWrite: false }), (i - 3) * 0.42, 2.76, -7.0, root, false));

  // the conditions they were proved against, on both walls
  const code = (rows) => canvasTex(900, 560, (k) => {
    k.fillStyle = '#0a191d';
    k.fillRect(0, 0, 900, 560);
    rows.forEach((t, i) => {
      k.font = '600 42px Menlo, monospace';
      const word = t.trimStart().split(' ')[0];
      const x = 48 + (t.length - t.trimStart().length) * 25;
      k.fillStyle = /requires|ensures|method|invariant|while/.test(word) ? '#52f0c4' : '#d9eef0';
      k.fillText(word, x, 90 + i * 70);
      k.fillStyle = '#d9eef0';
      k.fillText(t.trimStart().slice(word.length), x + k.measureText(word).width, 90 + i * 70);
    });
  });
  [
    ['method Dose(bg: real)', '  returns (u: real)', '  requires bg >= 0.0', '  ensures u >= 0.0', '  ensures u <= maxDose', '  ensures bg < low', '    ==> u == 0.0'],
    ['while i < |readings|', '  invariant i >= 0', '  invariant total >= 0.0', '  invariant total', '    <= dailyLimit', '{ ... }'],
  ].forEach((rows, i) => {
    const s = i ? 1 : -1;
    const m = mesh(new THREE.PlaneGeometry(2.3, 1.43), new THREE.MeshBasicMaterial({ map: code(rows), color: '#c4d4d6' }), s * 3.12, 1.95, -3.9, root, false);
    m.rotation.y = -s * (Math.PI / 2);
    rbox(0.05, 1.53, 2.4, 0.02, dark, s * 3.16, 1.95, -3.9, root);
  });

  // benches of vials
  const vials = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.03, 0.03, 0.12, 14), new THREE.MeshStandardMaterial({ color: '#bfeef0', emissive: '#2fb7a6', emissiveIntensity: 0.4, roughness: 0.15, transparent: true, opacity: 0.8 }), 120);
  const caps = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.026, 0.026, 0.035, 14), new THREE.MeshStandardMaterial({ roughness: 0.5 }), 120);
  const o = new THREE.Object3D();
  const tone = new THREE.Color();
  for (let i = 0; i < 120; i++) {
    const s = i % 2 ? 1 : -1;
    const n = Math.floor(i / 2);
    const x = s * (2.62 + (n % 3) * 0.13);
    const z = -1.1 - Math.floor(n / 3) * 0.27 - (r() - 0.5) * 0.03;
    o.position.set(x, 0.99, z);
    o.updateMatrix();
    vials.setMatrixAt(i, o.matrix);
    o.position.y = 1.067;
    o.updateMatrix();
    caps.setMatrixAt(i, o.matrix);
    caps.setColorAt(i, tone.set(['#ff7f6b', '#eef4f4', '#3bb8a4'][Math.floor(r() * 3)]));
  }
  root.add(vials, caps);
  for (const s of [-1, 1]) {
    rbox(0.72, 0.9, 5.9, 0.02, white, s * 2.78, 0.46, -3.85, root);
    box(0.74, 0.02, 5.92, chrome, s * 2.78, 0.92, -3.85, root);
  }

  // the pump
  cyl(0.46, 0.5, 0.66, white, 0, 0.33, -3.7, root, 56);
  cyl(0.47, 0.47, 0.02, chrome, 0, 0.67, -3.7, root, 56);
  mesh(new THREE.TorusGeometry(0.42, 0.008, 8, 64), glow('#52f0c4', 2.2), 0, 0.685, -3.7, root, false).rotation.x = Math.PI / 2;
  const pump = new THREE.Group();
  pump.position.set(0, 1.0, -3.7);
  root.add(pump);
  rbox(0.4, 0.56, 0.13, 0.055, white, 0, 0, 0, pump);
  rbox(0.32, 0.3, 0.02, 0.009, dark, 0, 0.08, 0.06, pump);
  mesh(new THREE.PlaneGeometry(0.28, 0.24), new THREE.MeshBasicMaterial({ transparent: true, map: canvasTex(280, 240, (k) => {
    k.fillStyle = '#52f0c4';
    k.textAlign = 'center';
    k.font = '800 92px Archivo, sans-serif';
    k.fillText('AUTO', 140, 112);
    k.fillStyle = '#d9eef0';
    k.font = '600 34px Archivo, sans-serif';
    k.fillText('In range', 140, 178);
  }) }), 0, 0.08, 0.0715, pump, false);
  for (const s of [-1, 1]) cyl(0.036, 0.036, 0.02, s < 0 ? chrome : mat('#3bb8a4', { roughness: 0.4 }), s * 0.08, -0.17, 0.064, pump, 28).rotation.x = Math.PI / 2;
  cyl(0.03, 0.034, 0.06, chrome, 0.1, 0.3, 0, pump, 20);
  // tubing loops round the plinth to an infusion patch
  const pts = [v(0.1, 0.33, 0), v(0.13, 0.5, 0.02), v(0.34, 0.5, 0.06)];
  for (let i = 0; i <= 14; i++) {
    const a = 0.2 - (i / 14) * Math.PI * 2.2; // behind the pump first, so it never crosses the screen
    pts.push(v(Math.cos(a) * (0.5 + i * 0.012), 0.3 - i * 0.068, Math.sin(a) * (0.5 + i * 0.012)));
  }
  const tube = new THREE.CatmullRomCurve3(pts);
  mesh(new THREE.TubeGeometry(tube, 160, 0.011, 10), new THREE.MeshStandardMaterial({ color: '#d4fbff', roughness: 0.1, transparent: true, opacity: 0.45, depthWrite: false }), 0, 0, 0, pump, false);
  mergeStatic(pump);
  const drops = Array.from({ length: 9 }, () => mesh(new THREE.SphereGeometry(0.012, 10, 8), glow('#52f0c4', 2), 0, 0, 0, pump, false));

  let last = -1;
  return {
    root,
    moving: [screen, pump, vials, caps, ...ticks],
    update(time) {
      pump.position.y = 1.0 + Math.sin(time * 0.9) * 0.012;
      drops.forEach((d, i) => tube.getPointAt((time * 0.06 + i / 9) % 1, d.position));
      const k = (time % 12) / 12;
      ticks.forEach((m, i) => {
        const on = smooth(0.04 + i * 0.07, 0.08 + i * 0.07, k) * (1 - smooth(0.95, 1, k));
        m.material.color.setRGB(0.32, 0.94, 0.77).multiplyScalar(0.16 + 1.1 * on);
      });
      if (Math.abs(time - last) < 0.06) return;
      last = time;
      drawTrace(time);
    },
  };
}
