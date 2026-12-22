import { STORE } from '../content.js';
import * as THREE from 'three';
import { mat, glow, mesh, box, rbox, cyl, canvasTex, textTex, rng, mergeStatic, Stock, LABEL_COUNT } from './helpers.js';
import { FREEZER_X } from './freezer.js';
import { GAP } from './library.js';
import { MILK_X } from './dairy.js';

export const DOOR_X = 1.95; // the cooler door that hides the passageway
export const COOLER_Z = -6;
const UNIT = 1.3;
const HALF_W = 9;
const FRONT_Z = 8;
const H = 4.2;

export function buildSupermarket(scene) {
  const g = new THREE.Group();
  scene.add(g);
  const rand = rng(77);
  const stock = new Stock();
  const wallMat = mat('#aab8b2', { roughness: 0.9 });
  const black = mat('#14181a', { roughness: 0.45, metalness: 0.2 });
  const steel = mat('#8f9a9c', { metalness: 0.75, roughness: 0.3 });
  const shelf = mat('#dfe4e0', { roughness: 0.4 });
  const rack = mat('#879294', { roughness: 0.8 });
  const tube = glow('#e6fff6', 2.1);
  const badTube = glow('#e6fff6', 2.1); // the one that never quite works

  // ---- shell
  const tiles = canvasTex(512, 512, (c) => {
    c.fillStyle = '#c3cbc6';
    c.fillRect(0, 0, 512, 512);
    const r = rng(5);
    for (let i = 0; i < 2600; i++) {
      c.fillStyle = r() > 0.5 ? 'rgba(40,60,60,.13)' : 'rgba(255,255,255,.2)';
      c.fillRect(r() * 512, r() * 512, 1 + r() * 3, 1 + r() * 3);
    }
    c.strokeStyle = 'rgba(30,45,45,.35)';
    c.lineWidth = 2;
    c.strokeRect(0, 0, 256, 256);
    c.strokeRect(256, 256, 256, 256);
    c.strokeRect(0, 0, 512, 512);
  });
  tiles.wrapS = tiles.wrapT = THREE.RepeatWrapping;
  tiles.repeat.set(12, 9.3);
  const floor = mesh(new THREE.PlaneGeometry(HALF_W * 2, 14), new THREE.MeshStandardMaterial({ map: tiles, roughness: 0.4 }), 0, 0, 1, g);
  floor.rotation.x = -Math.PI / 2;
  floor.castShadow = false;

  // the corner beside the coolers, in front of the elevator
  const cornerTiles = tiles.clone();
  cornerTiles.repeat.set(1.567, 0.598);
  cornerTiles.offset.set(0, 0.3);
  const corner = mesh(new THREE.PlaneGeometry(2.35, 0.9), new THREE.MeshStandardMaterial({ map: cornerTiles, roughness: 0.4 }), -7.825, 0, -6.45, g);
  corner.rotation.x = -Math.PI / 2;
  corner.castShadow = false;

  // and its twin on the right, in front of the freezer
  const coldTiles = cornerTiles.clone();
  const coldCorner = mesh(new THREE.PlaneGeometry(2.35, 0.9), new THREE.MeshStandardMaterial({ map: coldTiles, roughness: 0.4 }), 7.825, 0, -6.45, g);
  coldCorner.rotation.x = -Math.PI / 2;
  coldCorner.castShadow = false;

  const ceiling = box(HALF_W * 2, 0.1, 15, mat('#10151a', { roughness: 1 }), 0, H + 0.05, 0.6, g);
  ceiling.castShadow = false;
  for (const x of [-6.4, -4.3, 0, 4.3, 6.4])
    for (const z of [-3.6, -0.2, 3.2, 6.4]) {
      box(0.2, 0.07, 2.7, black, x, H - 0.42, z, g, false);
      box(0.09, 0.05, 2.6, x === 0 && z === 3.2 ? badTube : tube, x, H - 0.47, z, g, false);
    }
  for (const z of [-4.6, -1.6, 1.6, 4.8]) box(HALF_W * 2, 0.09, 0.09, black, 0, H - 0.2, z, g, false);
  for (const s of [-1, 1]) {
    const duct = cyl(0.26, 0.26, 14, steel, s * 2.3, H - 0.32, 1, g, 20);
    duct.rotation.x = Math.PI / 2;
    duct.castShadow = false;
    if (s < 0) box(0.2, H, 15, wallMat, s * HALF_W, H / 2, 0.6, g).castShadow = false;
  }

  // ---- right wall, with a gap for aisle 7½ (world/library.js fills it with boxes)
  const right = (z0, z1, y0, y1) => (box(0.2, y1 - y0, z1 - z0, wallMat, HALF_W, (y0 + y1) / 2, (z0 + z1) / 2, g).castShadow = false);
  const opening = GAP.width / 2;
  right(-6.9, -opening, 0, H);
  right(opening, 8.1, 0, H);
  right(-opening, opening, GAP.height, H);
  for (const z of [-opening - 0.04, opening + 0.04]) box(0.3, GAP.height + 0.08, 0.08, black, HALF_W - 0.04, (GAP.height + 0.08) / 2, z, g);
  box(0.3, 0.08, GAP.width + 0.16, black, HALF_W - 0.04, GAP.height + 0.04, 0, g);
  box(0.02, 0.03, GAP.width, glow('#ffd9a0', 1.5), HALF_W - 0.2, GAP.height + 0.02, 0, g, false);
  // stands in for the library while it isn't being drawn
  const dusk = mesh(new THREE.PlaneGeometry(GAP.width, GAP.height), new THREE.MeshBasicMaterial({ color: '#0d0705' }), HALF_W + 0.1, GAP.height / 2, 0, g, false);
  dusk.rotation.y = -Math.PI / 2;

  // ---- back wall (leaves a hole for the hidden passage)
  const holeL = DOOR_X - UNIT / 2;
  const holeR = DOOR_X + UNIT / 2;
  const back = COOLER_Z - 0.9;
  const wall = (x0, x1, y0, y1) => (box(x1 - x0, y1 - y0, 0.1, wallMat, (x0 + x1) / 2, (y0 + y1) / 2, back, g).castShadow = false);
  const [staffL, staffR, staffH] = [-8.3, -7.33, 2.16];
  wall(-HALF_W, staffL, 0, H);
  wall(staffL, staffR, staffH, H);
  // and another behind the milk
  const [milkL, milkR] = [MILK_X - 0.6, MILK_X + 0.6];
  wall(staffR, milkL, 0, H);
  wall(milkL, milkR, 0, 1.08);
  wall(milkL, milkR, 1.9, H);
  wall(milkR, holeL, 0, H);
  const [coldL, coldR, coldH] = [FREEZER_X - 0.75, FREEZER_X + 0.75, 2.2];
  wall(holeR, coldL, 0, H);
  wall(coldL, coldR, coldH, H);
  wall(coldR, HALF_W, 0, H);
  wall(holeL, holeR, 2.45, H);

  // ---- drinks coolers: every door holds one colour, repeated perfectly
  const HUES = ['#4a0d16', '#8f1420', '#d43a1e', '#ee8a1b', '#e9c832', '#6fae3f', '#ff4d9a', '#1b8f86', '#1f63b8', '#2a2f8f'];
  const inside = new THREE.MeshStandardMaterial({ color: '#cfe6e4', emissive: '#8fd0c9', emissiveIntensity: 0.2, roughness: 0.6 });
  const pinkInside = new THREE.MeshStandardMaterial({ color: '#f2c9da', emissive: '#ff5fa6', emissiveIntensity: 0.3, roughness: 0.6 });
  const glass = new THREE.MeshBasicMaterial({ color: '#5f7f80', transparent: true, opacity: 0.13, depthWrite: false });

  function unit(parent, x, z, depth, target, i, rows, lining) {
    box(UNIT, 2.3, 0.04, lining, x, 1.3, z - depth, parent, false);
    for (let s = 0; s < 5; s++) {
      const y = 0.22 + s * 0.44;
      box(UNIT - 0.04, 0.018, depth - 0.06, rack, x, y, z - depth / 2, parent, false);
      const can = s % 2 === 1;
      for (let n = 0; n < 9; n++)
        for (let d = 0; d < rows; d++)
          can
            ? target.put('can', i * 3 + 1, x + (n - 4) * 0.128, y + 0.01, z - 0.14 - d * 0.15, 0.108, 0.2, 0.108, -Math.PI / 2)
            : target.put('bottle', HUES[i], x + (n - 4) * 0.128, y + 0.01, z - 0.14 - d * 0.15, 0.1, 0.34);
    }
    box(UNIT, 0.16, 0.08, black, x, 0.08, z, parent);
    for (const s of [-1, 1]) box(0.055, 2.24, 0.055, black, x + s * (UNIT / 2 - 0.03), 1.28, z, parent);
    for (const y of [0.18, 2.38]) box(UNIT - 0.02, 0.055, 0.055, black, x, y, z, parent);
    mesh(new THREE.PlaneGeometry(UNIT - 0.1, 2.16), glass, x, 1.28, z, parent, false);
    box(0.025, 0.9, 0.04, steel, x - UNIT / 2 + 0.12, 1.2, z + 0.06, parent);
  }
  for (let i = 0; i < 10; i++) {
    const x = (i - 4.5) * UNIT;
    if (i === 6 || i === 2) continue; // the hidden door, and the milk (world/dairy.js)
    unit(g, x, COOLER_Z, 0.72, stock, i, 3, inside);
    for (const s of [-1, 1]) box(0.03, 2.4, 0.75, inside, x + s * (UNIT / 2 - 0.012), 1.2, COOLER_Z - 0.4, g, false);
  }
  box(UNIT * 10 + 0.3, 0.72, 0.98, black, 0, 2.8, COOLER_Z - 0.4, g);
  const lit = (text, w, h, o, x, y, z, parent = g) =>
    mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: textTex(text, o), transparent: true, depthWrite: false }), x, y, z, parent, false);
  lit('COLD DRINKS', 3.5, 0.44, { w: 1024, h: 130, size: 92, spacing: 34, weight: 600, color: '#d9fff4' }, 0, 2.8, COOLER_Z + 0.1);
  box(UNIT * 10 + 0.3, 0.035, 0.05, glow('#bdfff0', 1.8), 0, 2.43, COOLER_Z + 0.08, g, false);
  for (const s of [-1, 1]) box(0.15, 3.16, 0.98, black, s * (UNIT * 5 + 0.075), 1.58, COOLER_Z - 0.4, g);
  for (const [x, c, i] of [[-1.6, '#9ff5e6', 4.5], [DOOR_X, '#ff5fa6', 3.4]]) {
    const l = new THREE.PointLight(c, i, 5.5, 1.7);
    l.position.set(x, x < 0 ? 2.75 : 1.5, COOLER_Z + 1.5); // the left one hangs clear of her head
    g.add(l);
  }

  // ---- the secret door: the only pink one, its shelves fixed to its back
  const secretDoor = new THREE.Group();
  secretDoor.position.set(holeR, 0, COOLER_Z);
  g.add(secretDoor);
  const handle = new THREE.Object3D(); // where a hand grips the secret door
  handle.position.set(-UNIT + 0.12, 1.16, 0.08);
  secretDoor.add(handle);
  const doorStock = new Stock();
  unit(secretDoor, -UNIT / 2, 0, 0.3, doorStock, 6, 1, pinkInside);
  const panel = mat('#262b2e', { metalness: 0.1, roughness: 0.8 });
  box(UNIT - 0.02, 2.4, 0.03, panel, -UNIT / 2, 1.22, -0.33, secretDoor);
  const stencil = mesh(
    new THREE.PlaneGeometry(1.0, 0.5),
    new THREE.MeshBasicMaterial({
      transparent: true,
      map: canvasTex(512, 256, (c) => {
        c.fillStyle = '#ff7db4';
        c.textAlign = 'center';
        c.font = '800 62px Archivo, sans-serif';
        c.fillText('THIS IS NOT', 256, 100);
        c.fillText('A DOOR', 256, 172);
      }),
    }),
    -UNIT / 2, 1.62, -0.347, secretDoor, false,
  );
  stencil.rotation.y = Math.PI;
  doorStock.build(secretDoor);

  // ---- STAFF ONLY: the heavy landing door of an old elevator, back left corner
  const enamel = mat('#3f5a55', { roughness: 0.5, metalness: 0.2 });
  for (const x of [staffL - 0.05, staffR + 0.05]) box(0.1, staffH + 0.1, 0.2, black, x, (staffH + 0.1) / 2, back + 0.04, g);
  box(staffR - staffL + 0.2, 0.1, 0.2, black, (staffL + staffR) / 2, staffH + 0.05, back + 0.04, g);
  const staffDoor = new THREE.Group();
  staffDoor.position.set(staffR, 0, back + 0.04);
  g.add(staffDoor);
  const sw = staffR - staffL;
  rbox(sw - 0.02, staffH - 0.02, 0.05, 0.01, enamel, -sw / 2, staffH / 2, 0, staffDoor);
  for (const y of [0.42, staffH - 0.22]) rbox(sw - 0.18, 0.02, 0.06, 0.006, mat('#324a46', { roughness: 0.5 }), -sw / 2, y, 0, staffDoor);
  mesh(new THREE.TorusGeometry(0.135, 0.018, 12, 40), steel, -sw / 2, 1.66, 0.028, staffDoor);
  mesh(new THREE.CircleGeometry(0.13, 40), glow('#ff9d45', 0.55), -sw / 2, 1.66, 0.028, staffDoor, false);
  mesh(new THREE.PlaneGeometry(0.7, 0.35), new THREE.MeshBasicMaterial({ transparent: true, map: canvasTex(512, 256, (c) => {
    c.fillStyle = '#d9d2bd';
    c.textAlign = 'center';
    c.font = '800 88px Archivo, sans-serif';
    c.fillText('STAFF', 256, 108);
    c.fillText('ONLY', 256, 196);
  }) }), -sw / 2, 1.2, 0.027, staffDoor, false);
  box(0.03, 0.34, 0.03, steel, -sw + 0.1, 1.14, 0.085, staffDoor);
  for (const y of [0.98, 1.3]) box(0.022, 0.022, 0.07, steel, -sw + 0.1, y, 0.05, staffDoor);
  const staffHandle = new THREE.Object3D();
  staffHandle.position.set(-sw + 0.1, 1.14, 0.085);
  staffDoor.add(staffHandle);
  // a lit elevator arrow, in case anyone who isn't staff is wondering
  rbox(1.0, 0.24, 0.07, 0.01, black, (staffL + staffR) / 2, 2.5, back + 0.1, g);
  lit('ELEVATOR \u2191', 0.94, 0.18, { w: 768, h: 147, size: 96, weight: 800, spacing: 6, color: '#ffb45e' }, (staffL + staffR) / 2, 2.5, back + 0.14);

  // ---- the walk-in freezer: a strip curtain with cold light behind it, back right corner
  for (const x of [coldL - 0.05, coldR + 0.05]) box(0.1, coldH + 0.1, 0.2, steel, x, (coldH + 0.1) / 2, back + 0.04, g);
  box(coldR - coldL + 0.2, 0.1, 0.2, steel, FREEZER_X, coldH + 0.05, back + 0.04, g);
  rbox(1.7, 0.42, 0.08, 0.01, black, FREEZER_X, 2.62, back + 0.1, g);
  lit('FROZEN IDEAS', 1.6, 0.32, { w: 1024, h: 205, size: 112, weight: 800, spacing: 8, color: '#bfeaff' }, FREEZER_X, 2.62, back + 0.145);
  // stands in for the cold room while it isn't being drawn
  const chill = mesh(new THREE.PlaneGeometry(1.5, coldH), new THREE.MeshBasicMaterial({ color: '#4d6c79' }), FREEZER_X, coldH / 2, back - 0.02, g, false);

  // ---- shelving aisles
  // aisle 7½ is signed where it actually is
  const half = lit('7½', 0.62, 0.31, { w: 256, h: 128, size: 104, weight: 800, spacing: 0, color: '#ffd9a0' }, HALF_W - 0.13, 2.62, 0);
  half.rotation.y = -Math.PI / 2;

  const floaters = [];
  function gondola(cx, len, number, sign, look) {
    box(1.0, 0.14, len, black, cx, 0.07, 0, g);
    box(0.05, 1.95, len, shelf, cx, 1.05, 0, g);
    box(1.02, 0.04, len, black, cx, 2.03, 0, g);
    for (const s of [-1, 1])
      for (let lv = 0; lv < 4; lv++) {
        const y = 0.16 + lv * 0.46;
        box(0.47, 0.025, len, shelf, cx + s * 0.26, y, 0, g);
        box(0.012, 0.05, len, mat('#e8ece6', { emissive: '#dffcf2', emissiveIntensity: 0.25 }), cx + s * 0.5, y, 0, g, false);
        // long runs of one identical product
        let z = -len / 2 + 0.1;
        while (z < len / 2 - 0.25) {
          const label = Math.floor(rand() * LABEL_COUNT);
          const isCan = rand() > 0.66;
          const w = isCan ? 0.135 : 0.2 + rand() * 0.05;
          const h = isCan ? 0.19 : 0.3 + rand() * 0.07;
          const n = isCan ? 6 : 4 + Math.floor(rand() * 4);
          for (let k = 0; k < n && z < len / 2 - w - 0.04; k++) {
            stock.put(isCan ? 'can' : 'box', label, cx + s * 0.35, y + 0.013, z + w / 2, isCan ? w : 0.13, h, w, isCan ? (s > 0 ? 0 : Math.PI) : 0);
            z += w + 0.007;
          }
          z += 0.012;
        }
      }
    // end cap: a neat stack, and one item that has come loose from gravity
    const ez = len / 2 + 0.26;
    box(1.0, 0.36, 0.46, black, cx, 0.18, ez, g);
    for (let r = 0; r < 3; r++) for (let i = 0; i < 4; i++) stock.put('box', look, cx + (i - 1.5) * 0.235, 0.36 + r * 0.31, ez, 0.225, 0.305, 0.3);
    const f = new THREE.Mesh(...Stock.shape(`box:${look}`));
    f.scale.set(0.225, 0.305, 0.15);
    f.position.set(cx, 1.55, ez);
    f.userData = { y: 1.52, phase: cx };
    f.castShadow = true;
    g.add(f);
    floaters.push(f);
    // hanging sign
    const sg = new THREE.Group();
    sg.position.set(cx, 3.02, len / 2 - 0.2);
    g.add(sg);
    box(1.6, 0.58, 0.05, black, 0, 0, 0, sg);
    const t = canvasTex(512, 186, (c) => {
      c.fillStyle = '#e4fff7';
      c.font = '800 128px Archivo, sans-serif';
      c.fillText(number, 24, 138);
      const tx = 24 + c.measureText(number).width + 26;
      c.font = '500 46px Archivo, sans-serif';
      sign.forEach((line, i) => c.fillText(line, tx, 80 + i * 56));
    });
    mesh(new THREE.PlaneGeometry(1.56, 0.56), new THREE.MeshBasicMaterial({ map: t, transparent: true }), 0, 0, 0.028, sg, false);
    for (const s of [-1, 1]) cyl(0.006, 0.006, 0.9, steel, s * 0.7, 0.72, 0, sg, 6);
  }
  gondola(-2.7, 4.4, '4', ['Snacks', 'Regrets'], 6);
  gondola(2.7, 4.4, '4', ['Pantry', 'Echoes'], 3);
  gondola(-6, 4.4, '0', ['Breakfast', 'again'], 7);
  gondola(6, 4.4, '7½', ['Parties', 'Fog'], 1);

  // ---- black lemons, front right
  for (let i = 0; i < 3; i++) {
    const x = 4.7 + (i - 1) * 0.84;
    box(0.78, 0.62, 1.3, black, x, 0.31, 5.1, g);
    for (let layer = 0; layer < 2; layer++)
      for (let a = 0; a < 5 - layer; a++)
        for (let b = 0; b < 8 - layer; b++)
          stock.put('ball', i === 1 ? '#e7d21f' : '#17191b', x + (a - (4 - layer) / 2) * 0.135, 0.62 + layer * 0.1, 5.1 + (b - (7 - layer) / 2) * 0.15, 0.125, 0.125, 0.15);
  }
  box(1.5, 0.34, 0.03, black, 4.7, 1.5, 4.5, g);
  lit('LEMONS (REAL)', 1.42, 0.28, { w: 768, h: 150, size: 78, weight: 700, color: '#f4e96a' }, 4.7, 1.5, 4.52);
  for (const s of [-1, 1]) cyl(0.012, 0.012, 1.4, steel, 4.7 + s * 0.6, 0.8, 4.49, g, 8);

  // ---- storefront: a plain dark box, lit from within
  const fw = 0.24;
  const facade = mat('#2a3236', { roughness: 0.85 });
  const doorH = 2.8;
  for (const s of [-1, 1]) {
    box(HALF_W - 1.6, 0.35, fw, facade, s * (1.6 + (HALF_W - 1.6) / 2), 0.175, FRONT_Z, g);
    mesh(new THREE.PlaneGeometry(HALF_W - 1.8, doorH - 0.35), glass, s * (1.6 + (HALF_W - 1.6) / 2), 0.35 + (doorH - 0.35) / 2, FRONT_Z, g, false);
    for (const x of [1.66, 4.1, 6.5, 8.9]) box(0.1, doorH, fw + 0.06, black, s * x, doorH / 2, FRONT_Z, g);
  }
  box(HALF_W * 2 + 0.2, 2.6, fw, facade, 0, doorH + 1.3, FRONT_Z, g);
  box(HALF_W * 2 + 0.6, 0.12, 0.6, black, 0, doorH + 2.62, FRONT_Z, g);
  box(HALF_W * 2 + 0.2, 0.14, 1.5, black, 0, doorH + 0.08, FRONT_Z + 0.75, g);
  box(HALF_W * 2, 0.025, 0.04, glow('#d8fff4', 1.7), 0, doorH + 0.0, FRONT_Z + 1.46, g, false);

  // channel letters, one of them failing
  const NAME = STORE.toUpperCase();
  const probe = document.createElement('canvas').getContext('2d');
  probe.font = '800 200px Archivo, sans-serif';
  const widths = [...NAME].map((ch) => probe.measureText(ch).width / 200);
  // any name is kept to a width that fits a phone screen
  const natural = widths.reduce((a, b) => a + b, 0) * 1.12 + 0.17 * (NAME.length - 1);
  const wide = [...'SUPERMARKET'].reduce((a, ch) => a + probe.measureText(ch).width / 200, 0) * 1.12 + 0.17 * 10;
  const fit = Math.min(1, (wide * 0.98) / natural);
  const size = 1.12 * fit;
  const gap = 0.17 * fit;
  const sign = new THREE.Group();
  g.add(sign);
  let lx = -(widths.reduce((a, b) => a + b, 0) * size + gap * (NAME.length - 1)) / 2;
  const letters = [...NAME].map((ch, i) => {
    const w = widths[i] * size;
    const m = new THREE.MeshBasicMaterial({ color: new THREE.Color('#e6fff7').multiplyScalar(1.35), transparent: true, depthWrite: false, map: textTex(ch, { w: 256, h: 256, size: 200, weight: 800, spacing: 0 }) });
    mesh(new THREE.PlaneGeometry((256 / 200) * size, (256 / 200) * size), m, lx + w / 2, doorH + 1.4, FRONT_Z + 0.16, sign, false);
    lx += w + gap;
    return m;
  });
  // for whoever finds the missing semicolon
  const found = mesh(new THREE.PlaneGeometry((256 / 200) * size, (256 / 200) * size), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff7db4').multiplyScalar(1.5), transparent: true, depthWrite: false, map: textTex(';', { w: 256, h: 256, size: 200, weight: 800, spacing: 0 }) }), lx + 0.12 * size, doorH + 1.4, FRONT_Z + 0.16, sign, false);
  found.visible = false;
  const signLight = new THREE.PointLight('#d8fff2', 16, 10, 1.6);
  signLight.position.set(0, doorH + 1.2, FRONT_Z + 2.2);
  g.add(signLight);
  const outdoor = [signLight];

  const slide = [-1, 1].map((s) => {
    const d = new THREE.Group();
    d.position.set(s * 0.8, 0, FRONT_Z + 0.02);
    g.add(d);
    for (const x of [-0.77, 0.77]) box(0.05, doorH - 0.05, 0.05, black, x, doorH / 2, 0, d);
    for (const y of [0.06, doorH - 0.06]) box(1.58, 0.06, 0.05, black, 0, y, 0, d);
    mesh(new THREE.PlaneGeometry(1.5, doorH - 0.15), glass, 0, doorH / 2, 0, d, false);
    return d;
  });
  const doorway = new THREE.PointLight('#dcfff4', 9, 8, 1.5);
  doorway.position.set(0, 2.4, FRONT_Z + 0.9);
  g.add(doorway);
  outdoor.push(doorway);

  // ---- an empty car park, and two moons
  box(60, 0.1, 24, mat('#23292d', { roughness: 0.95 }), 0, -0.056, 20.2, g).castShadow = false;
  const paint = mat('#7f8a8a', { roughness: 1 });
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) box(0.1, 0.012, 3.4, paint, s * (3.4 + i * 2.7), -0.002, 13, g, false);
  for (const [x, y, r, c] of [[-10.5, 12.4, 0.62, '#e9f3ea'], [-8.6, 11.7, 0.26, '#f3a9c6']])
    mesh(new THREE.CircleGeometry(r, 40), new THREE.MeshBasicMaterial({ color: c, fog: false }), x, y, -14, g, false);
  for (const s of [-1, 1]) {
    cyl(0.05, 0.07, 5.4, black, s * 7.6, 2.7, 11.4, g, 12);
    box(0.7, 0.08, 0.22, black, s * 7.3, 5.4, 11.4, g);
    box(0.5, 0.02, 0.16, glow('#ffb45e', 2.4), s * 7.25, 5.35, 11.4, g, false);
    const l = new THREE.PointLight('#ff9d45', 26, 10, 1.7);
    l.position.set(s * 7.2, 5.1, 11.5);
    g.add(l);
    outdoor.push(l);
  }

  stock.build(g);
  mergeStatic(secretDoor);
  mergeStatic(staffDoor);
  mergeStatic(g, [secretDoor, staffDoor, ...slide, ...floaters]);

  return {
    hideChill: (on) => (chill.visible = !on),
    hideDusk: (on) => (dusk.visible = !on),
    group: g,
    handle,
    staffHandle,
    setStaffDoor: (k) => (staffDoor.rotation.y = k * 1.85),
    setOutdoorLights: (on) => outdoor.forEach((l) => (l.visible = on)),
    setEntrance: (k) => slide.forEach((d, i) => (d.position.x = (i ? 1 : -1) * (0.8 + k * 1.42))),
    returnSemicolon() {
      found.visible = true;
      sign.scale.setScalar(0.95);
      sign.position.set(-0.22, (doorH + 1.4) * 0.05, (FRONT_Z + 0.16) * 0.05);
    },
    setSecretDoor: (k) => (secretDoor.rotation.y = k * 2.0),
    update(time, calm) {
      floaters.forEach((f) => {
        f.position.y = f.userData.y + 0.07 + Math.sin(time * 0.9 + f.userData.phase) * 0.05;
        f.rotation.set(Math.sin(time * 0.5) * 0.12, time * 0.35 + f.userData.phase, 0.1);
      });
      // gentle dips, never a strobe
      const dip = calm ? 1 : 1 - 0.75 * Math.pow(Math.max(0, Math.sin(time * 1.7) * Math.sin(time * 0.6 + 1)), 6);
      badTube.emissiveIntensity = 2.1 * dip;
      letters[7].opacity = calm ? 1 : 0.35 + 0.65 * dip;
    },
  };
}
