import * as THREE from 'three';
import { mat, glow, mesh, box, rbox, cyl, ball, canvasTex, rng, lerp, smooth, clamp01, mergeStatic } from './helpers.js';

// One frozen object per project. Each is about a metre wide, centred on the origin,
// facing +z, and returns { root, update(time) }.
const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const flat = (color, k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), toneMapped: false });
const o = new THREE.Object3D();
const p = v();
const c = new THREE.Color();
function instanced(geo, material, n, parent) {
  const m = new THREE.InstancedMesh(geo, material, n);
  m.frustumCulled = false;
  parent.add(m);
  return m;
}
function put(m, i, x, y, z, s = 1, ry = 0, rz = 0) {
  o.position.set(x, y, z);
  o.rotation.set(0, ry, rz);
  typeof s === 'number' ? o.scale.setScalar(s) : o.scale.set(...s);
  o.updateMatrix();
  m.setMatrixAt(i, o.matrix);
}

// ---- a slab of land with four kinds of trouble, and a pin dropped on it
function hazards() {
  const root = new THREE.Group();
  const W = 1.1;
  const D = 0.78;
  const height = (x, z) => 0.05 * Math.sin(x * 7 + 1) * Math.cos(z * 6) + 0.27 * Math.exp(-((x - 0.3) ** 2 + (z + 0.16) ** 2) * 14) - 0.13 * smooth(-0.12, -0.45, x);
  const geo = new THREE.PlaneGeometry(W, D, 60, 44).rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = [];
  for (let i = 0; i < pos.count; i++) {
    const [x, z] = [pos.getX(i), pos.getZ(i)];
    const h = height(x, z);
    pos.setY(i, h);
    c.set('#3f7a3c').lerp(p2.set('#8a7752'), smooth(0.08, 0.2, h)).lerp(p2.set('#f2f6f7'), smooth(0.21, 0.26, h));
    colors.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true }), 0, 0, 0, root);
  // cut sides, following the lie of the land down through topsoil and rock
  const edge = [];
  for (let i = 0; i <= 40; i++) edge.push([-W / 2 + (W * i) / 40, D / 2]);
  for (let i = 1; i <= 30; i++) edge.push([W / 2, D / 2 - (D * i) / 30]);
  for (let i = 1; i <= 40; i++) edge.push([W / 2 - (W * i) / 40, -D / 2]);
  for (let i = 1; i <= 30; i++) edge.push([-W / 2, -D / 2 + (D * i) / 30]);
  for (const [top, bottom, color] of [[(x, z) => height(x, z), (x, z) => height(x, z) - 0.035, '#6b4c31'], [(x, z) => height(x, z) - 0.035, () => -0.34, '#3b2a1f']]) {
    const verts = [];
    edge.slice(0, -1).forEach(([x, z], i) => {
      const [x2, z2] = edge[i + 1];
      const quad = [[x, bottom(x, z), z], [x2, bottom(x2, z2), z2], [x2, top(x2, z2), z2], [x, top(x, z), z]];
      for (const k of [0, 1, 2, 0, 2, 3]) verts.push(...quad[k]);
    });
    const side = new THREE.BufferGeometry();
    side.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    side.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((verts.length / 3) * 2), 2));
    side.computeVertexNormals();
    mesh(side, mat(color, { roughness: 1 }), 0, 0, 0, root);
  }
  // the river, cut through too
  box(0.44, 0.13, D - 0.004, new THREE.MeshStandardMaterial({ color: '#1f6fb0', roughness: 0.2, transparent: true, opacity: 0.6, depthWrite: false }), -0.33, -0.117, 0, root, false);
  const water = mesh(new THREE.PlaneGeometry(0.52, D, 20, 20).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#2f8fd6', roughness: 0.12, metalness: 0.2, transparent: true, opacity: 0.82, flatShading: true }), -0.29, -0.05, 0, root, false);
  // little houses, some regretting the river view
  const r = rng(4);
  for (const [x, z] of [[-0.24, 0.12], [-0.14, 0.24], [-0.33, 0.27], [-0.06, 0.05], [-0.2, -0.16]]) {
    const y = Math.max(-0.07, height(x, z));
    box(0.055, 0.05, 0.05, mat('#e9dcc4'), x, y + 0.025, z, root);
    const roof = cyl(0, 0.045, 0.035, mat('#b3452f'), x, y + 0.066, z, root, 4);
    roof.rotation.y = Math.PI / 4;
  }
  // a forest on the hill, burning at one edge
  const flames = [];
  for (let i = 0; i < 34; i++) {
    const [x, z] = [0.12 + r() * 0.4, -0.34 + r() * 0.42];
    const y = height(x, z);
    if (y > 0.2) continue;
    const burning = x > 0.36;
    cyl(0, 0.026, 0.085, mat(burning ? '#2a1c14' : '#1f5a34', { roughness: 1 }), x, y + 0.045, z, root, 7);
    if (burning) flames.push(mesh(new THREE.ConeGeometry(0.02, 0.09, 7), glow(i % 2 ? '#ff7a1a' : '#ffc23d', 2.2), x, y + 0.1, z, root, false));
  }
  // the fault line
  const crack = [[0.08, 0.38], [0.14, 0.28], [0.2, 0.31], [0.27, 0.2], [0.36, 0.24], [0.43, 0.13], [0.54, 0.16]];
  const fault = glow('#ff3d2e', 1.6);
  for (let i = 0; i < crack.length - 1; i++) {
    const [[a, b], [d, e]] = [crack[i], crack[i + 1]];
    const s = box(Math.hypot(d - a, e - b) + 0.01, 0.016, 0.014, fault, (a + d) / 2, height((a + d) / 2, (b + e) / 2) + 0.006, (b + e) / 2, root, false);
    s.rotation.y = -Math.atan2(e - b, d - a);
  }
  // the storm
  const storm = new THREE.Group();
  storm.position.set(-0.2, 0.42, -0.1);
  root.add(storm);
  const cloud = mat('#77838f', { roughness: 1 });
  for (let i = 0; i < 16; i++) {
    const a = i * 2.4;
    ball(0.05 + r() * 0.05, cloud, Math.cos(a) * (0.05 + i * 0.012), (r() - 0.5) * 0.05, Math.sin(a) * (0.04 + i * 0.008), storm);
  }
  mergeStatic(storm);
  const rain = instanced(new THREE.BoxGeometry(0.003, 0.05, 0.003), flat('#9fd0ff', 0.9), 60, root);
  const drops = Array.from({ length: 60 }, () => [(r() - 0.5) * 0.42, (r() - 0.5) * 0.26, r()]);
  const pin = new THREE.Group();
  root.add(pin);
  const pinMat = mat('#ff4d8d', { roughness: 0.3, emissive: '#ff2d78', emissiveIntensity: 0.6 });
  ball(0.06, pinMat, 0, 0.16, 0, pin);
  cyl(0.05, 0.003, 0.12, pinMat, 0, 0.08, 0, pin, 20);
  ball(0.024, mat('#ffffff'), 0, 0.165, 0.045, pin);
  const ripple = mesh(new THREE.RingGeometry(0.9, 1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff8fbc', transparent: true, depthWrite: false }), 0, 0, 0, root, false);
  mergeStatic(root, [storm, pin, water, ripple, ...flames]);
  const base = water.geometry.attributes.position.clone();
  const stops = [[-0.2, 0.18], [0.3, 0.16], [0.42, -0.14], [0.02, 0.02]];
  return {
    root,
    update(t) {
      const w = water.geometry.attributes.position;
      for (let i = 0; i < w.count; i++) w.setY(i, Math.sin(base.getX(i) * 18 + t * 1.6) * 0.008 + Math.sin(base.getZ(i) * 15 - t * 1.2) * 0.008);
      w.needsUpdate = true;
      storm.rotation.y = t * 0.5;
      flames.forEach((f, i) => f.scale.set(1, 0.8 + 0.35 * Math.sin(t * 6 + i * 2), 1));
      drops.forEach(([x, z, k], i) => put(rain, i, -0.2 + x, lerp(0.4, -0.03, (k + t * 0.9) % 1), -0.1 + z));
      rain.instanceMatrix.needsUpdate = true;
      // the pin hops from one bad idea to the next
      const n = t / 3.2;
      const [a, b] = [stops[Math.floor(n) % 4], stops[Math.floor(n + 1) % 4]];
      const k = smooth(0.72, 1, n % 1);
      const [x, z] = [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];
      const y = Math.max(-0.05, height(x, z));
      pin.position.set(x, y + Math.sin(k * Math.PI) * 0.22, z);
      const pulse = clamp01((n % 1) / 0.5);
      ripple.position.set(x, y + 0.02, z);
      ripple.scale.setScalar(0.02 + pulse * 0.13);
      ripple.material.opacity = (1 - pulse) * 0.9;
    },
  };
}
const p2 = new THREE.Color();

// ---- a call next door that goes by way of space
function starlink() {
  const root = new THREE.Group();
  const R = 0.33;
  const globe = new THREE.Group();
  root.add(globe);
  mesh(new THREE.SphereGeometry(R, 48, 32), mat('#0f2f52', { roughness: 0.35 }), 0, 0, 0, globe);
  // land as raised dots, from a few overlapping blobs
  const blobs = [[0.2, 0.5, 0.5], [0.6, -0.3, 0.42], [2.4, 0.4, 0.62], [3.3, 0.1, 0.5], [4.4, 0.6, 0.5], [4.9, -0.4, 0.42], [1.5, 0.9, 0.3]].map(([a, y, s]) => [v(Math.cos(a) * Math.cos(y), Math.sin(y), Math.sin(a) * Math.cos(y)), s]);
  const spots = [];
  for (let i = 0; i < 2600; i++) {
    const y = 1 - (2 * (i + 0.5)) / 2600;
    const a = i * 2.39996;
    const n = v(Math.cos(a) * Math.sqrt(1 - y * y), y, Math.sin(a) * Math.sqrt(1 - y * y));
    if (blobs.some(([b, s]) => n.angleTo(b) < s + 0.08 * Math.sin(n.x * 9 + n.y * 13))) spots.push(n);
  }
  const land = instanced(new THREE.SphereGeometry(0.0072, 6, 5), mat('#4fc7a0', { emissive: '#1f7a62', emissiveIntensity: 0.6 }), spots.length, globe);
  spots.forEach((n, i) => put(land, i, n.x * R, n.y * R, n.z * R));
  // satellites in neat trains
  const sats = instanced(new THREE.BoxGeometry(0.034, 0.004, 0.014), flat('#dfe9ff', 1.1), 60, root);
  const orbit = (k, lane, out) => out.set(Math.cos(k), 0, Math.sin(k)).multiplyScalar(0.49).applyAxisAngle(v(0, 0, 1), 0.5 + lane * 0.42).applyAxisAngle(v(0, 1, 0), lane * 1.1);
  for (let lane = 0; lane < 3; lane++) {
    const ring = mesh(new THREE.TorusGeometry(0.49, 0.0012, 5, 120).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#8fa8e0', transparent: true, opacity: 0.35 }), 0, 0, 0, root, false);
    ring.quaternion.setFromAxisAngle(v(0, 1, 0), lane * 1.1).multiply(new THREE.Quaternion().setFromAxisAngle(v(0, 0, 1), 0.5 + lane * 0.42));
  }
  // two neighbours, the short way and the scenic way
  const on = (x, y, r = R) => v(x, y, Math.sqrt(Math.max(0, 1 - x * x - y * y))).multiplyScalar(r);
  const [home, friend, abroad] = [on(-0.42, -0.2, R + 0.004), on(-0.18, -0.34, R + 0.004), on(0.62, 0.36, R + 0.004)];
  for (const [q, col] of [[home, '#ffffff'], [friend, '#ffffff'], [abroad, '#ff6fa9']]) ball(0.015, flat(col, 1.3), q.x, q.y, q.z, root);
  const arc = (a, b, lift) => new THREE.QuadraticBezierCurve3(a, a.clone().add(b).normalize().multiplyScalar(lift), b);
  const short = arc(home, friend, R * 1.22);
  const long = new THREE.CurvePath();
  const sat = v(-0.05, 0.38, 0.52);
  long.add(new THREE.LineCurve3(home, sat));
  long.add(new THREE.LineCurve3(sat, abroad));
  long.add(arc(abroad, friend, R * 1.75));
  mesh(new THREE.TubeGeometry(short, 24, 0.0032, 6), flat('#52f0c4', 1.2), 0, 0, 0, root, false);
  for (const curve of long.curves) mesh(new THREE.TubeGeometry(curve, 30, 0.0026, 6), flat('#ff6fa9', 0.8), 0, 0, 0, root, false);
  const big = new THREE.Group();
  big.position.copy(sat);
  root.add(big);
  box(0.06, 0.012, 0.03, mat('#cfd6e2', { metalness: 0.6, roughness: 0.3 }), 0, 0, 0, big);
  box(0.13, 0.004, 0.045, mat('#23428f', { metalness: 0.4, roughness: 0.3, emissive: '#16307a', emissiveIntensity: 0.6 }), 0.1, 0.004, 0, big);
  const quick = ball(0.012, flat('#b6ffe6', 1.6), 0, 0, 0, root);
  const slow = Array.from({ length: 3 }, () => ball(0.012, flat('#ffc0da', 1.6), 0, 0, 0, root));
  return {
    root,
    update(t) {
      globe.rotation.y = t * 0.05;
      for (let i = 0; i < 60; i++) {
        const lane = i % 3;
        orbit(t * 0.12 * (lane === 1 ? -1 : 1) + Math.floor(i / 3) * 0.3142, lane, p);
        put(sats, i, p.x, p.y, p.z, 1, -t * 0.12);
      }
      sats.instanceMatrix.needsUpdate = true;
      big.rotation.y = Math.sin(t * 0.4) * 0.3;
      quick.position.copy(short.getPoint((t * 1.4) % 1));
      slow.forEach((s, i) => s.position.copy(long.getPoint((t * 0.16 + i / 3) % 1)));
    },
  };
}

// ---- code on a conveyor: the scanner shouts, the second light decides if it meant it
function scanner() {
  const root = new THREE.Group();
  const steel = mat('#9aa7ad', { metalness: 0.7, roughness: 0.3 });
  const dark = mat('#15191d', { roughness: 0.5 });
  rbox(1.2, 0.07, 0.4, 0.03, dark, 0, -0.2, 0, root);
  for (const s of [-1, 1]) rbox(1.22, 0.05, 0.03, 0.01, steel, 0, -0.17, s * 0.215, root);
  for (const x of [-0.45, 0.45]) for (const s of [-1, 1]) box(0.035, 0.22, 0.035, steel, x, -0.34, s * 0.15, root);
  const gate = (x, col) => {
    for (const s of [-1, 1]) rbox(0.09, 0.42, 0.06, 0.015, steel, x, 0.02, s * 0.24, root);
    rbox(0.1, 0.09, 0.54, 0.02, steel, x, 0.26, 0, root);
    const m = glow(col, 2);
    box(0.012, 0.012, 0.42, m, x, 0.205, 0, root, false);
    mesh(new THREE.PlaneGeometry(0.42, 0.36), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false }), x, 0.02, 0, root, false).rotation.y = Math.PI / 2;
    return m;
  };
  const red = gate(-0.2, '#ff3d4f');
  const green = gate(0.24, '#38f0b0');
  const code = canvasTex(256, 256, (k) => {
    const r = rng(6);
    k.fillStyle = '#e9eef0';
    k.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 9; i++) {
      let x = 22 + (i % 3) * 18;
      for (let j = 0; j < 3 && x < 200; j++) {
        const w = 22 + r() * 60;
        k.fillStyle = ['#5a6a75', '#8b6bff', '#2a9d8f', '#e07a3c'][Math.floor(r() * 4)];
        k.fillRect(x, 24 + i * 24, Math.min(w, 234 - x), 11);
        x += w + 9;
      }
    }
  });
  const N = 6;
  const blocks = Array.from({ length: N }, () => {
    const m = new THREE.MeshStandardMaterial({ map: code, roughness: 0.4, emissive: '#000000' });
    return mesh(new THREE.BoxGeometry(0.15, 0.15, 0.15), m, 0, -0.08, 0, root);
  });
  // the verdict board
  rbox(0.92, 0.3, 0.03, 0.02, dark, 0, 0.55, -0.12, root);
  let k2;
  const board = canvasTex(736, 240, (k) => (k2 = k));
  const boardMesh = mesh(new THREE.PlaneGeometry(0.88, 0.26), new THREE.MeshBasicMaterial({ map: board }), 0, 0.55, -0.103, root, false);
  for (const s of [-1, 1]) cyl(0.01, 0.01, 0.5, steel, s * 0.4, 0.3, -0.18, root, 10);
  mergeStatic(root, [...blocks, boardMesh]);
  const real = (n) => (n * 7) % 5 === 0;
  let shown = '';
  return {
    root,
    update(t) {
      const run = t * 0.14;
      let verdict = '';
      blocks.forEach((b, i) => {
        const u = run + i / N;
        const n = Math.floor(u) * N + i;
        const x = lerp(-0.62, 0.62, u % 1);
        b.position.x = x;
        b.scale.setScalar(smooth(-0.62, -0.52, x) * (1 - smooth(0.52, 0.62, x)) + 0.001);
        const alarm = smooth(-0.2, -0.16, x);
        const cleared = real(n) ? 0 : smooth(0.24, 0.28, x);
        b.material.emissive.set('#ff2038').multiplyScalar(alarm * (1 - cleared) * 0.75).add(c.set('#16d694').multiplyScalar(cleared * 0.5));
        if (x > -0.2 && x < 0.24) verdict ||= 'alarm';
        if (x >= 0.24 && x < 0.44) verdict = real(n) ? 'real' : 'false';
      });
      red.emissiveIntensity = verdict === 'alarm' ? 2.6 : 1.2;
      green.emissiveIntensity = verdict === 'false' ? 2.8 : 1.2;
      if (verdict === shown) return;
      shown = verdict;
      const [text, col] = { alarm: ['VULNERABLE?!', '#ff6374'], false: ['False alarm', '#52f0c4'], real: ['Real. Fix it.', '#ffc24d'], '': ['Scanning', '#8fa3ad'] }[verdict];
      k2.fillStyle = '#0a0f12';
      k2.fillRect(0, 0, 736, 240);
      k2.fillStyle = col;
      k2.textAlign = 'center';
      k2.textBaseline = 'middle';
      k2.font = '800 88px Archivo, sans-serif';
      k2.fillText(text, 368, 124);
      board.needsUpdate = true;
    },
  };
}

// ---- a heart in ice, and the sound it makes drawn as a picture
function heart() {
  const root = new THREE.Group();
  // radius of the classic heart surface in a direction, found by bisection
  const inside = (x, y, z) => (x * x + 2.25 * y * y + z * z - 1) ** 3 - x * x * z ** 3 - 0.1125 * y * y * z ** 3 < 0;
  const geo = new THREE.SphereGeometry(1, 96, 72);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i).normalize();
    let [a, b] = [0, 1.6];
    for (let k = 0; k < 24; k++) {
      const m = (a + b) / 2;
      inside(p.x * m, p.z * m, p.y * m) ? (a = m) : (b = m);
    }
    p.multiplyScalar(a);
    pos.setXYZ(i, p.x, p.y, p.z * 1.25);
  }
  geo.computeVertexNormals();
  const flesh = new THREE.MeshStandardMaterial({ color: '#8c0f22', roughness: 0.3, emissive: '#6a0716', emissiveIntensity: 0.4 });
  const beat = new THREE.Group();
  beat.position.set(0, 0.02, 0.03);
  root.add(beat);
  mesh(geo, flesh, 0, 0, 0, beat).scale.setScalar(0.27);
  const vessel = (col, w, ...pts) => mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((q) => v(...q))), 30, w, 14), mat(col, { roughness: 0.35 }), 0, 0, 0, beat);
  vessel('#94192c', 0.042, [0.02, 0.18, 0], [0.02, 0.36, -0.01], [0.12, 0.44, -0.03], [0.21, 0.36, -0.06]);
  vessel('#2b468c', 0.036, [-0.09, 0.2, 0], [-0.1, 0.33, 0.01], [-0.12, 0.45, 0]);
  vessel('#2b468c', 0.03, [-0.02, 0.2, 0.05], [-0.05, 0.32, 0.07], [-0.2, 0.37, 0.05]);
  // ice
  const ice = new THREE.MeshStandardMaterial({ color: '#cfeeff', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.13, depthWrite: false });
  mesh(new THREE.BoxGeometry(0.86, 0.98, 0.56), ice, 0, 0.05, 0.06, root, false);
  const edge = mat('#e6f7ff', { emissive: '#9fdcff', emissiveIntensity: 0.12, roughness: 0.2 });
  for (const x of [-0.43, 0.43]) for (const z of [-0.22, 0.34]) box(0.007, 0.98, 0.007, edge, x, 0.05, z, root, false);
  for (const y of [-0.44, 0.54]) for (const z of [-0.22, 0.34]) box(0.86, 0.007, 0.007, edge, 0, y, z, root, false);
  // the spectrogram, scrolling behind
  const beats = (t) => Math.exp(-(((t % 1) - 0.12) ** 2) * 420) + 0.72 * Math.exp(-(((t % 1) - 0.4) ** 2) * 560);
  const spec = canvasTex(512, 256, (k) => {
    const r = rng(2);
    for (let x = 0; x < 128; x++) for (let y = 0; y < 48; y++) {
      const e = beats(x / 32) * Math.exp(-y / 13) * (0.7 + 0.5 * r()) + 0.12 * r() * Math.exp(-y / 24);
      c.setHSL(lerp(0.76, 0.1, clamp01(e * 1.1)), 0.9, clamp01(0.05 + e * 0.6));
      k.fillStyle = `#${c.getHexString()}`;
      k.fillRect(x * 4, 256 - (y + 1) * 5.34, 4, 5.4);
    }
  });
  spec.wrapS = THREE.RepeatWrapping;
  mesh(new THREE.PlaneGeometry(1.22, 1.0), new THREE.MeshBasicMaterial({ map: spec }), 0, 0.1, -0.36, root, false);
  return {
    root,
    update(t) {
      const s = 1 + 0.075 * beats(t * 0.95);
      beat.scale.set(s, 1 + (s - 1) * 0.7, s);
      beat.rotation.y = Math.sin(t * 0.4) * 0.35;
      flesh.emissiveIntensity = 0.3 + (s - 1) * 11;
      spec.offset.x = (t * 0.95) / 4 - 0.5;
    },
  };
}

// ---- a very polite switch being introduced to four thousand strangers
function flood() {
  const root = new THREE.Group();
  const shellMat = mat('#1c2530', { metalness: 0.5, roughness: 0.35 });
  rbox(0.86, 0.17, 0.42, 0.02, shellMat, 0, -0.3, 0, root);
  const port = mat('#06080b', { roughness: 0.6 });
  for (let i = 0; i < 12; i++) for (const y of [-0.27, -0.335]) box(0.044, 0.04, 0.01, port, -0.36 + i * 0.055, y, 0.211, root, false);
  const lamp = Array.from({ length: 4 }, (_, i) => {
    const m = glow('#52f0c4', 1.6);
    box(0.024, 0.024, 0.008, m, 0.33 + (i % 2) * 0.045, -0.275 - Math.floor(i / 2) * 0.05, 0.213, root, false);
    return m;
  });
  // the table where it writes down everyone it meets
  rbox(0.34, 0.78, 0.03, 0.02, mat('#0a0f14'), 0.36, 0.22, -0.16, root);
  const rows = instanced(new THREE.BoxGeometry(0.27, 0.017, 0.006), new THREE.MeshBasicMaterial({ toneMapped: false }), 26, root);
  for (let i = 0; i < 26; i++) put(rows, i, 0.36, -0.125 + i * 0.0275, -0.14);
  // a funnel, and the crowd
  const pipe = mat('#8f9ba6', { metalness: 0.7, roughness: 0.3, side: THREE.DoubleSide });
  mesh(new THREE.CylinderGeometry(0.26, 0.09, 0.2, 32, 1, true), pipe, -0.15, 0.03, 0, root);
  mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.18, 32, 1, true), pipe, -0.15, -0.14, 0, root);
  const N = 210;
  const crowd = instanced(new THREE.BoxGeometry(0.036, 0.036, 0.036), new THREE.MeshStandardMaterial({ roughness: 0.4, emissive: '#5a0a14' }), N, root);
  const r = rng(15);
  const seeds = Array.from({ length: N }, () => [r(), r(), r(), r()]);
  for (let i = 0; i < N; i++) crowd.setColorAt(i, c.set(['#ff4056', '#ff7a3d', '#d42a5b'][i % 3]));
  // one honest packet, trying to get through
  const honest = rbox(0.06, 0.045, 0.045, 0.008, flat('#6dffd2', 1.3), 0, 0, 0, root, false);
  mergeStatic(root, [honest]);
  return {
    root,
    update(t) {
      const cycle = (t % 11) / 11;
      const full = smooth(0.12, 0.55, cycle) * (1 - smooth(0.92, 1, cycle));
      for (let i = 0; i < N; i++) {
        const [a, b, d, e] = seeds[i];
        const live = a < 0.12 + full;
        if (i % 3 === 0) {
          // overflow, heaped round the rim and tumbling off the front
          const k = (t * (0.18 + e * 0.12) + d) % 1;
          const ang = b * 6.28;
          const out = 0.2 + k * 0.32;
          put(crowd, i, -0.15 + Math.cos(ang) * out, 0.15 + 0.12 * k - 1.0 * k * k * (0.6 + e * 0.3) , Math.sin(ang) * out * 0.8, live && full > 0.45 && k < 0.8 ? 1 : 0, t + a * 6, b * 6);
        } else {
          const k = (t * (0.3 + e * 0.15) + d) % 1;
          const y = lerp(0.78, -0.05, k * k);
          const w = lerp(0.3, y < 0.12 ? 0.07 : 0.2, k);
          put(crowd, i, -0.15 + Math.cos(b * 6.28) * w * a, y, Math.sin(b * 6.28) * w * a, live ? 1 : 0, t * 2 + a * 6, b * 6);
        }
      }
      crowd.instanceMatrix.needsUpdate = true;
      const filled = Math.floor(full * 26.9);
      for (let i = 0; i < 26; i++) rows.setColorAt(i, i < 2 ? c.set('#52f0c4') : i < filled ? c.set('#ff4056').multiplyScalar(1.1) : c.set('#1d2a33'));
      rows.instanceColor.needsUpdate = true;
      lamp.forEach((m, i) => m.emissive.set(full > 0.25 + i * 0.2 ? '#ff3040' : '#52f0c4'));
      // quick when it is calm, stuck in the queue when it is not
      honest.position.set(lerp(-0.62, 0.62, (Math.sin(t * lerp(1.6, 0.25, full)) + 1) / 2), -0.43 + Math.abs(Math.sin(t * 3)) * 0.012, 0.3);
    },
  };
}

// ---- three robots hand in their homework; something is crawling on it
function bugs() {
  const root = new THREE.Group();
  const LINES = [['def', ' login(user, pw):'], ['  query', ' = "SELECT * FROM "'], ['  query', ' += user'], ['  key', ' = "hunter2"'], ['  run', '(query)  # trust me'], ['  return', ' True']];
  const sheet = canvasTex(1000, 620, (k) => {
    k.fillStyle = '#101722';
    k.fillRect(0, 0, 1000, 620);
    k.font = '600 47px Menlo, monospace';
    LINES.forEach(([a, b], i) => {
      const y = 92 + i * 90;
      k.fillStyle = '#ff8fb5';
      k.fillText(a, 44, y);
      k.fillStyle = '#d6e4f0';
      k.fillText(b, 44 + k.measureText(a).width, y);
    });
  });
  const slab = new THREE.Group();
  slab.position.set(0, -0.12, 0);
  slab.rotation.x = -0.32;
  root.add(slab);
  rbox(1.12, 0.7, 0.05, 0.025, mat('#29384a', { roughness: 0.4 }), 0, 0, -0.03, slab);
  mesh(new THREE.PlaneGeometry(1.06, 0.657), new THREE.MeshBasicMaterial({ map: sheet }), 0, 0, 0, slab, false);
  const shellMat = [mat('#e04a2f', { roughness: 0.25 }), mat('#7a3fd0', { roughness: 0.25 }), mat('#d99a1c', { roughness: 0.25 })];
  const ink = mat('#0c0c10', { roughness: 0.4 });
  const crew = Array.from({ length: 9 }, (_, i) => {
    const b = new THREE.Group();
    slab.add(b);
    const body = ball(0.03, shellMat[i % 3], 0, 0, 0.012, b);
    body.scale.set(0.8, 1.15, 0.6);
    ball(0.014, ink, 0, 0.035, 0.012, b);
    box(0.003, 0.06, 0.004, ink, 0, -0.002, 0.03, b, false);
    const legs = [-1, 1].flatMap((s) => [-1, 0, 1].map((j) => {
      const l = box(0.034, 0.004, 0.004, ink, s * 0.033, j * 0.018, 0.006, b, false);
      return [l, s, j];
    }));
    return { b, legs, i };
  });
  // the robots who wrote it
  const bots = ['#52d6a8', '#e08a4f', '#6b9cff'].map((col, i) => {
    const h = new THREE.Group();
    h.position.set((i - 1) * 0.36, 0.48, -0.14);
    root.add(h);
    rbox(0.24, 0.19, 0.17, 0.045, mat(col, { roughness: 0.35 }), 0, 0, 0, h);
    rbox(0.19, 0.11, 0.02, 0.009, mat('#0c1116', { roughness: 0.2 }), 0, 0.005, 0.082, h);
    cyl(0.005, 0.005, 0.07, ink, 0, 0.125, 0, h, 8);
    ball(0.016, glow(col, 1.8), 0, 0.165, 0, h);
    const eyes = [-1, 1].map((s) => mesh(new THREE.CircleGeometry(0.017, 20), flat('#eaffff', 1.2), s * 0.042, 0.012, 0.0935, h, false));
    mesh(new THREE.TorusGeometry(0.022, 0.004, 6, 16, Math.PI), flat('#eaffff', 1.1), 0, -0.016, 0.093, h, false).rotation.z = Math.PI;
    return { h, eyes };
  });
  // the inspector
  const lens = new THREE.Group();
  slab.add(lens);
  mesh(new THREE.TorusGeometry(0.105, 0.012, 12, 48), mat('#c9a14a', { metalness: 0.85, roughness: 0.25 }), 0, 0, 0, lens);
  mesh(new THREE.CircleGeometry(0.1, 40), new THREE.MeshBasicMaterial({ color: '#bfeaff', transparent: true, opacity: 0.2, depthWrite: false }), 0, 0, 0, lens, false);
  const grip = cyl(0.014, 0.018, 0.19, mat('#5b3420', { roughness: 0.5 }), 0.145, -0.145, 0, lens, 16);
  grip.rotation.z = Math.PI / 4;
  const spot = (i, t, out) => out.set(0.44 * Math.sin(t * (0.21 + i * 0.013) + i * 2.1), 0.26 * Math.sin(t * (0.29 + i * 0.017) + i * 1.3), 0.008);
  const q = v();
  return {
    root,
    update(t) {
      crew.forEach(({ b, legs, i }) => {
        spot(i, t, b.position);
        spot(i, t + 0.1, q).sub(b.position);
        b.rotation.z = Math.atan2(q.y, q.x) - Math.PI / 2;
        legs.forEach(([l, s, j]) => (l.rotation.z = s * j * 0.5 + 0.35 * Math.sin(t * 13 + j * 2 + s)));
      });
      // chase one bug for a while, then another
      const n = t / 4;
      spot((Math.floor(n) * 4) % 9, t, p);
      spot((Math.floor(n + 1) * 4) % 9, t, q);
      lens.position.lerpVectors(p, q, smooth(0.7, 1, n % 1)).setZ(0.12);
      bots.forEach(({ h, eyes }, i) => {
        h.rotation.y = Math.sin(t * 0.7 + i * 2) * 0.3;
        h.position.y = 0.48 + Math.sin(t * 1.3 + i) * 0.012;
        const shut = (t + i * 1.3) % 3.7 < 0.14 ? 0.12 : 1;
        eyes.forEach((e) => (e.scale.y = shut));
      });
    },
  };
}

// ---- a corn field, read from orbit
function harvest() {
  const root = new THREE.Group();
  box(1.16, 0.14, 0.76, mat('#4b3320', { roughness: 1 }), 0, -0.4, 0, root);
  const NX = 19;
  const NZ = 9;
  const N = NX * NZ;
  const r = rng(28);
  const stalk = instanced(new THREE.CylinderGeometry(0.004, 0.006, 0.26, 6), new THREE.MeshStandardMaterial({ roughness: 0.9 }), N, root);
  const leafGeo = new THREE.PlaneGeometry(0.03, 0.17, 1, 4);
  const lp = leafGeo.attributes.position;
  for (let i = 0; i < lp.count; i++) {
    const k = lp.getY(i) / 0.17 + 0.5;
    lp.setXYZ(i, lp.getX(i) * (1 - k * 0.85), k * 0.12 - k * k * 0.05, k * 0.09);
  }
  leafGeo.computeVertexNormals();
  const leaves = instanced(leafGeo, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.8 }), N * 5, root);
  const cobs = instanced(new THREE.CapsuleGeometry(0.013, 0.04, 4, 10), new THREE.MeshStandardMaterial({ color: '#f2bf35', roughness: 0.5 }), N, root);
  const plants = [];
  for (let a = 0; a < NX; a++) for (let b = 0; b < NZ; b++) {
    const x = -0.53 + a * 0.0589 + (r() - 0.5) * 0.014;
    const z = -0.32 + b * 0.08 + (r() - 0.5) * 0.02;
    const h = 0.85 + r() * 0.3;
    const i = plants.length;
    put(stalk, i, x, -0.33 + 0.13 * h, z, [1, h, 1]);
    for (let l = 0; l < 5; l++) put(leaves, i * 5 + l, x, -0.3 + (0.04 + l * 0.045) * h, z, 0.75 + r() * 0.5, l * 2.4 + r());
    put(cobs, i, x + 0.014, -0.33 + 0.17 * h, z + 0.008, 0.6 + r() * 0.3, 0, -0.3);
    plants.push({ x, grain: x + Math.sin(z * 9) * 0.05 > 0.03, tint: 0.85 + r() * 0.3 });
  }
  // the satellite and what it is looking at
  const sat = new THREE.Group();
  root.add(sat);
  rbox(0.11, 0.09, 0.09, 0.012, mat('#d7b45a', { metalness: 0.7, roughness: 0.35 }), 0, 0, 0, sat);
  for (const s of [-1, 1]) {
    box(0.2, 0.006, 0.09, mat('#23428f', { metalness: 0.4, roughness: 0.3, emissive: '#183a9a', emissiveIntensity: 0.7 }), s * 0.18, 0, 0, sat);
    box(0.03, 0.01, 0.01, mat('#cfd6dc'), s * 0.066, 0, 0, sat);
  }
  cyl(0.03, 0.02, 0.03, mat('#dfe6ea', { roughness: 0.3 }), 0, -0.058, 0, sat, 20);
  const beam = mesh(new THREE.ConeGeometry(0.5, 1, 4, 1, true).translate(0, -0.5, 0).rotateY(Math.PI / 4), new THREE.MeshBasicMaterial({ color: '#8fe8ff', transparent: true, opacity: 0.13, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }), 0, 0, 0, root, false);
  const line = box(0.012, 0.008, 0.76, flat('#a8f0ff', 1.6), 0, -0.05, 0, root, false);
  const green = new THREE.Color('#4f9b3a');
  const gold = new THREE.Color('#d9a23a');
  const plain = new THREE.Color('#6b8a4a');
  let last = -9;
  return {
    root,
    update(t) {
      const k = (t % 9) / 9;
      const scan = lerp(-0.6, 0.6, smooth(0.05, 0.6, k));
      const fade = smooth(0.9, 1, k);
      sat.position.set(scan * 0.8, 0.56 + Math.sin(t) * 0.01, 0);
      sat.rotation.set(0.25, 0.2, Math.sin(t * 0.6) * 0.05);
      beam.position.set(sat.position.x, 0.49, 0);
      beam.scale.set(0.16, 0.6, 1.06);
      beam.visible = line.visible = k > 0.04 && k < 0.62;
      line.position.x = scan * 0.98;
      if (Math.abs(t - last) < 0.07) return;
      last = t;
      // every plant looks the same until the pass goes over it
      plants.forEach(({ x, grain, tint }, i) => {
        const seen = smooth(0, 0.05, scan * 0.98 - x) * (1 - fade);
        c.copy(plain).lerp(grain ? gold : green, seen).multiplyScalar(tint);
        stalk.setColorAt(i, c);
        for (let l = 0; l < 5; l++) leaves.setColorAt(i * 5 + l, c);
      });
      stalk.instanceColor.needsUpdate = leaves.instanceColor.needsUpdate = true;
    },
  };
}

export const EXHIBITS = { hazards, starlink, scanner, heart, flood, bugs, harvest };
