import * as THREE from 'three';
import { mat, glow, mesh, box, rbox, cyl, canvasTex, textTex, smooth, clamp01, lerp, mergeStatic, Stock } from './helpers.js';
import { STORE, CONTACT } from '../content.js';
import { milkCarton } from './dairy.js';

// The cart, and a billing counter that nobody is running.
export const TILL = [-5, 5.4]; // its middle; the belt runs from the shelves towards the street
export const CART_REACH = 0.85; // from whoever is pushing to the middle of the cart
const TOP = 0.93;
const FIRST = 0.1; // seconds until the first thing leaves the cart
const HOP = 0.75;
const RIDE = 1.5;
const PRINT = 1.5;
const LAST = 2.1; // when the last thing leaves the cart, at the latest
export const TILL_TIME = LAST + HOP + RIDE + 0.1 + PRINT;

const wireMat = mat('#aab4b6', { metalness: 0.85, roughness: 0.3 });
const Y = new THREE.Vector3(0, 1, 0);
function rod(parent, a, b, r = 0.004, material = wireMat) {
  const [p, q] = [new THREE.Vector3(...a), new THREE.Vector3(...b)];
  const d = q.clone().sub(p);
  const m = mesh(new THREE.CylinderGeometry(r, r, d.length(), 6), material, 0, 0, 0, parent);
  m.position.copy(p.add(q).multiplyScalar(0.5));
  m.quaternion.setFromUnitVectors(Y, d.normalize());
}

function buildCart() {
  const g = new THREE.Group(); // rolls along +z
  // the basket narrows towards the front and towards the floor
  const at = (u, v, k) => {
    const z = lerp(-0.42, 0.46, v) + (v - 0.5) * 0.1 * k;
    const half = lerp(0.2, 0.27, k) * lerp(1, 0.8, v);
    const y = lerp(lerp(0.46, 0.52, v), lerp(0.98, 0.9, v), k);
    return [lerp(-half, half, u), y, z];
  };
  for (let i = 0; i <= 18; i++) for (const u of [0, 1]) rod(g, at(u, i / 18, 0), at(u, i / 18, 1), 0.0028);
  for (let i = 0; i <= 10; i++) {
    for (const v of [0, 1]) rod(g, at(i / 10, v, 0), at(i / 10, v, 1), 0.0028);
    rod(g, at(i / 10, 0, 0), at(i / 10, 1, 0), 0.0028);
  }
  for (const k of [0, 0.25, 0.5, 0.75, 1]) {
    const r = k === 1 || k === 0 ? 0.0075 : 0.0032;
    rod(g, at(0, 0, k), at(0, 1, k), r);
    rod(g, at(1, 0, k), at(1, 1, k), r);
    rod(g, at(0, 0, k), at(1, 0, k), r);
    rod(g, at(0, 1, k), at(1, 1, k), r);
  }
  // frame, handle and castors
  const dark = mat('#1b2023', { roughness: 0.5 });
  for (const s of [-1, 1]) {
    rod(g, [s * 0.25, 1.03, -0.47], [s * 0.21, 0.46, -0.36], 0.012);
    rod(g, [s * 0.21, 0.46, -0.36], [s * 0.25, 0.14, -0.4], 0.012);
    rod(g, [s * 0.25, 0.14, -0.4], [s * 0.18, 0.14, 0.44], 0.012);
    rod(g, [s * 0.2, 0.47, 0.1], [s * 0.18, 0.14, 0.44], 0.01);
    for (const [x, z] of [[0.25, -0.4], [0.18, 0.44]]) {
      const w = cyl(0.055, 0.055, 0.026, dark, s * x, 0.056, z - 0.02, g, 20);
      w.rotation.z = Math.PI / 2;
      box(0.036, 0.06, 0.02, wireMat, s * x, 0.12, z - 0.01, g);
    }
  }
  rod(g, [-0.18, 0.14, 0.44], [0.18, 0.14, 0.44], 0.012);
  rod(g, [-0.27, 1.03, -0.47], [0.27, 1.03, -0.47], 0.012);
  rod(g, [-0.2, 1.03, -0.47], [0.2, 1.03, -0.47], 0.018, mat('#d94b86', { roughness: 0.45 }));
  mergeStatic(g);
  return g;
}

// ---- one thing to buy for each place that has been visited
const card = (w, h, draw) => new THREE.MeshStandardMaterial({ map: canvasTex(w, h, draw), roughness: 0.5 });
const THINGS = {
  whoami(g) {
    const [geo, glass] = Stock.shape('bottle');
    glass.color.set('#ff6fa9');
    glass.emissive.set('#8a1f4c');
    glass.emissiveIntensity = 0.35;
    mesh(geo, glass, 0, 0, 0, g).scale.set(0.085, 0.27, 0.085);
  },
  experience(g) {
    // a staff badge, propped up on its clip
    const face = card(300, 420, (c) => {
      c.fillStyle = '#eef0ea';
      c.fillRect(0, 0, 300, 420);
      c.fillStyle = '#0f5a4a';
      c.fillRect(0, 0, 300, 110);
      c.fillStyle = '#eef0ea';
      c.textAlign = 'center';
      c.font = '800 58px Archivo, sans-serif';
      c.fillText('STAFF', 150, 78);
      c.fillStyle = '#ff9a4d';
      c.beginPath();
      c.arc(150, 222, 66, 0, 7);
      c.fill();
      c.fillStyle = '#15181a';
      c.font = '800 38px Archivo, sans-serif';
      c.fillText('ALL FLOORS', 150, 350, 260);
      c.font = '500 26px Archivo, sans-serif';
      c.fillText('1, 2 and 3', 150, 388);
    });
    const b = new THREE.Group();
    b.rotation.x = -0.35;
    g.add(b);
    rbox(0.16, 0.225, 0.012, 0.005, mat('#dfe4de', { roughness: 0.4 }), 0, 0.12, 0, b);
    for (const s of [1, -1]) mesh(new THREE.PlaneGeometry(0.15, 0.21), face, 0, 0.12, s * 0.0068, b).rotation.y = s > 0 ? 0 : Math.PI;
    rbox(0.05, 0.03, 0.02, 0.006, wireMat, 0, 0.24, 0, b);
  },
  projects(g) {
    // something with curly brackets, frozen solid
    const code = canvasTex(256, 256, (c) => {
      c.fillStyle = '#eaffff';
      c.textAlign = 'center';
      c.font = '800 190px Archivo, sans-serif';
      c.fillText('{ }', 128, 190);
    });
    const ink = new THREE.MeshBasicMaterial({ map: code, transparent: true, side: THREE.DoubleSide, depthWrite: false });
    mesh(new THREE.PlaneGeometry(0.15, 0.15), ink, 0, 0.1, 0, g, false);
    mesh(new THREE.PlaneGeometry(0.15, 0.15), ink, 0, 0.1, 0, g, false).rotation.y = Math.PI / 2;
    const ice = new THREE.MeshStandardMaterial({ color: '#8fd3f0', transparent: true, opacity: 0.5, roughness: 0.08, emissive: '#1d5f80', emissiveIntensity: 0.5 });
    rbox(0.2, 0.2, 0.2, 0.025, ice, 0, 0.1, 0, g);
  },
  education(g) {
    const leather = mat('#2c4f86', { roughness: 0.5 });
    const pages = mat('#efe5cd', { roughness: 0.95 });
    for (const s of [-1, 1]) {
      box(0.125, 0.008, 0.18, leather, s * 0.064, 0.004, 0, g);
      box(0.118, 0.018, 0.168, pages, s * 0.06, 0.017, 0, g);
    }
    const cut = (w, h, z, draw) => {
      const m = new THREE.MeshStandardMaterial({ map: canvasTex(w * 1600, h * 1600, draw), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.9 });
      mesh(new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0), m, 0, 0.025, z, g);
    };
    cut(0.2, 0.16, -0.03, (c, w) => {
      c.fillStyle = '#ffb648';
      c.beginPath();
      c.arc(w * 0.62, w * 0.36, w * 0.26, 0, 7);
      c.fill();
    });
    cut(0.2, 0.1, 0.02, (c, w, h) => {
      c.fillStyle = '#f3ead6';
      c.fillRect(w * 0.08, h * 0.35, w * 0.84, h);
      c.fillStyle = '#c65b3f';
      c.beginPath();
      c.moveTo(0, h * 0.38);
      c.lineTo(w * 0.5, 0);
      c.lineTo(w, h * 0.38);
      c.fill();
      c.fillStyle = '#33507e';
      for (let i = 0; i < 5; i++) c.fillRect(w * (0.15 + i * 0.155), h * 0.52, w * 0.08, h * 0.48);
    });
  },
  milk(g) {
    // back to front, so the notice shows
    const { geometry, skin } = milkCarton();
    mesh(geometry, skin, 0, 0, 0, g).rotation.y = Math.PI;
  },
  mystery(g) {
    const face = card(256, 256, (c) => {
      c.fillStyle = '#17191b';
      c.fillRect(0, 0, 256, 256);
      c.fillStyle = '#ff6fa9';
      c.textAlign = 'center';
      c.font = '800 210px Archivo, sans-serif';
      c.fillText('?', 128, 202);
    });
    box(0.21, 0.21, 0.21, face, 0, 0.105, 0, g);
  },
};
// everything keeps its own place in the cart, whatever order it is collected in
const SLOTS = { whoami: [-0.09, -0.22], experience: [0.09, -0.05], projects: [-0.08, 0.13], education: [0.07, 0.28], milk: [0.09, -0.27], mystery: [-0.04, 0] };
const BAGGED = [[-0.13, 0.83], [0.13, 0.84], [0.12, 0.6], [-0.15, 0.6], [0, 0.72]];

export function buildTill(store) {
  // ---- the counter, seen by customers from +x and by the cashier from -x
  const g = new THREE.Group();
  g.position.set(TILL[0], 0, TILL[1]);
  store.add(g);
  const body = mat('#23292c', { roughness: 0.6 });
  const steel = mat('#8d989b', { metalness: 0.8, roughness: 0.35 });
  const black = mat('#101315', { roughness: 0.6 });
  box(0.86, 0.1, 2.36, black, 0, 0.05, 0, g);
  rbox(0.92, 0.78, 2.42, 0.02, body, 0, 0.49, 0, g);
  rbox(0.98, 0.045, 2.48, 0.012, steel, 0, 0.895, 0, g);
  box(0.012, 0.05, 2.3, glow('#ff6fa9', 0.9), 0.466, 0.7, 0, g, false);
  box(0.012, 0.05, 2.3, glow('#ff6fa9', 0.9), -0.466, 0.7, 0, g, false);
  for (const s of [-1, 1]) box(0.025, 0.035, 1.5, steel, s * 0.27 + 0.06, 0.93, -0.42, g);
  const tread = canvasTex(64, 512, (c) => {
    c.fillStyle = '#1c2023';
    c.fillRect(0, 0, 64, 512);
    c.fillStyle = '#2a3034';
    for (let i = 0; i < 16; i++) c.fillRect(0, i * 32, 64, 3);
  });
  tread.wrapS = tread.wrapT = THREE.RepeatWrapping;
  const belt = mesh(new THREE.PlaneGeometry(0.5, 1.5), new THREE.MeshStandardMaterial({ map: tread, roughness: 0.7 }), 0.06, 0.931, -0.42, g);
  belt.rotation.x = -Math.PI / 2;
  // scanner: a dark glass plate with a red line in it, and a hoop over the belt
  box(0.5, 0.012, 0.22, mat('#07090a', { roughness: 0.1 }), 0.06, 0.926, 0.44, g);
  const line = box(0.44, 0.004, 0.012, new THREE.MeshBasicMaterial({ color: '#ff3b30' }), 0.06, 0.935, 0.44, g, false);
  const fan = mesh(new THREE.PlaneGeometry(0.44, 0.34), new THREE.MeshBasicMaterial({ color: '#ff4a3d', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }), 0.06, 1.1, 0.44, g, false);

  // the till's own little screen, turned to whoever is behind the counter
  const post = new THREE.Group();
  post.position.set(0.3, 0.9, 0.5);
  g.add(post);
  cyl(0.014, 0.018, 0.42, steel, 0, 0.21, 0, post);
  const head = new THREE.Group();
  head.position.y = 0.5;
  head.rotation.set(0, -Math.PI / 2, 0);
  post.add(head);
  rbox(0.46, 0.32, 0.035, 0.01, black, 0, 0, 0, head);
  const display = canvasTex(660, 450, () => {});
  mesh(new THREE.PlaneGeometry(0.43, 0.293), new THREE.MeshBasicMaterial({ map: display }), 0, 0, 0.0185, head, false);
  function write(n, items, printed) {
    const c = display.userData.ctx;
    c.fillStyle = '#04120f';
    c.fillRect(0, 0, 660, 450);
    c.textAlign = 'left';
    c.fillStyle = '#7dffd0';
    c.font = '800 40px Archivo, sans-serif';
    c.fillText(n < 0 ? 'NEXT, PLEASE' : printed ? 'THANK YOU' : 'SCANNING', 34, 66);
    c.fillStyle = 'rgba(125,255,208,.35)';
    c.fillRect(34, 88, 592, 3);
    c.fillStyle = '#d9fff2';
    c.font = '600 38px Archivo, sans-serif';
    items.slice(0, Math.max(0, n)).forEach((id, i) => c.fillText(`1 × ${CONTACT.scans[id]}`, 34, 148 + i * 56, 592));
    if (printed) {
      c.fillStyle = '#ff9cc4';
      c.fillText('Total: one conversation', 34, 400, 592);
    }
    display.needsUpdate = true;
  }

  // ---- receipt printer, on the cashier's side
  rbox(0.22, 0.15, 0.2, 0.02, black, -0.36, 0.99, -0.2, g);
  box(0.02, 0.006, 0.15, steel, -0.36, 1.067, -0.2, g);
  const LONG = 0.5;
  const slip = canvasTex(256, 1024, (c, w, h) => {
    c.fillStyle = '#f4f1e6';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#23282b';
    c.textAlign = 'center';
    c.font = '800 34px Archivo, sans-serif';
    c.fillText(STORE.toUpperCase(), w / 2, 62, 236);
    c.textAlign = 'left';
    c.font = '500 21px Archivo, sans-serif';
    CONTACT.lines.forEach(([n, what], i) => c.fillText(`${n} × ${what}`, 18, 150 + i * 62, 220));
    c.fillRect(18, 480, 220, 3);
    c.font = '800 26px Archivo, sans-serif';
    c.fillText('TOTAL', 18, 530);
    c.font = '500 21px Archivo, sans-serif';
    CONTACT.links.forEach(([text], i) => c.fillText(text, 18, 640 + i * 50));
    for (let i = 0; i < 40; i++) c.fillRect(18 + i * 5.5, 860, 1 + ((i * 7) % 4), 90);
  });
  const ROWS = 30;
  const strip = new THREE.PlaneGeometry(0.13, 1, 1, ROWS);
  const paper = mesh(strip, new THREE.MeshStandardMaterial({ map: slip, side: THREE.DoubleSide, roughness: 0.9, emissive: '#ffffff', emissiveMap: slip, emissiveIntensity: 0.15 }), -0.36, 1.066, -0.2, g);
  paper.frustumCulled = false;
  // the paper stands up out of the slot, print side to the cashier, and curls away at the top
  function print(k) {
    paper.visible = k > 0.01;
    const { position, uv, normal } = strip.attributes;
    const length = LONG * k;
    let [x, y] = [0, 0];
    for (let j = 0; j <= ROWS; j++) {
      const d = (length * j) / ROWS; // from the slot
      const bend = 0.12 - 1.1 * smooth(0.12, 0.6, d);
      if (j) {
        x -= (Math.sin(bend) * length) / ROWS;
        y += (Math.cos(bend) * length) / ROWS;
      }
      for (const s of [0, 1]) {
        const i = j * 2 + s;
        position.setXYZ(i, x, y, s ? 0.065 : -0.065);
        normal.setXYZ(i, -Math.cos(bend), -Math.sin(bend), 0);
        uv.setXY(i, s, 1 - (length - d) / LONG);
      }
    }
    position.needsUpdate = uv.needsUpdate = normal.needsUpdate = true;
  }

  // ---- lane light on a pole
  cyl(0.02, 0.02, 1.5, steel, 0.4, 1.65, -1.12, g);
  rbox(0.12, 0.34, 0.6, 0.02, black, 0.4, 2.5, -1.12, g);
  const sign = textTex('1', { w: 256, h: 256, size: 190, weight: 800, color: '#ffe9f2' });
  for (const s of [-1, 1]) mesh(new THREE.PlaneGeometry(0.3, 0.3), new THREE.MeshBasicMaterial({ map: sign, transparent: true }), 0.4 + s * 0.062, 2.5, -1.2, g, false).rotation.y = (s * Math.PI) / 2;
  const lamp = box(0.13, 0.16, 0.12, new THREE.MeshBasicMaterial({ color: '#ff3b30' }), 0.4, 2.5, -0.92, g, false);
  // "back in five minutes", for some time now
  const note = mesh(new THREE.PlaneGeometry(0.3, 0.2), new THREE.MeshStandardMaterial({ roughness: 0.9, map: canvasTex(480, 320, (c) => {
    c.fillStyle = '#e9e6d9';
    c.fillRect(0, 0, 480, 320);
    c.fillStyle = '#1c2126';
    c.textAlign = 'center';
    c.font = '400 92px "Reenie Beanie", cursive';
    c.fillText('back in 5', 240, 130);
    c.fillText('(years)', 240, 230);
  }) }), 0.475, 0.5, -0.75, g);
  note.rotation.set(0, Math.PI / 2, 0.04);
  mergeStatic(g, [belt, line, fan, post, paper, lamp, note]);
  mergeStatic(post, [head]);

  const cart = buildCart();
  store.add(cart);
  const things = Object.fromEntries(Object.entries(THINGS).map(([id, make]) => {
    const t = new THREE.Group();
    make(t);
    store.add(t);
    return [id, t];
  }));

  let items = [];
  let shown = '';
  const from = new THREE.Vector3();
  const to = new THREE.Vector3();
  const spot = (out, x, y, z) => out.set(TILL[0] + x, y, TILL[1] + z);

  return {
    fill(ids) {
      items = ids.filter((id) => THINGS[id]).slice(0, BAGGED.length);
      for (const [id, t] of Object.entries(things)) t.visible = items.includes(id);
      shown = '';
    },
    found: () => (things.milk.children[0].material = milkCarton().thanks),
    // where something goes in the cart
    slot: (id, out) => cart.localToWorld(out.set(SLOTS[id][0], 0.5 + (SLOTS[id][1] + 0.42) * 0.07, SLOTS[id][1])),
    // where the cart is, how many seconds the till has been working (below zero: not yet), and what isn't in it yet
    set({ x, z, a }, t, missing = () => false) {
      cart.position.set(x, 0, z);
      cart.rotation.y = a;
      cart.updateMatrixWorld();
      const gap = items.length > 1 ? Math.min(0.62, (LAST - FIRST) / (items.length - 1)) : 0;
      let scanned = 0;
      let flash = 0;
      let running = 0;
      items.forEach((id, i) => {
        const thing = things[id];
        thing.visible = !missing(id);
        const [sx, sz] = SLOTS[id];
        cart.localToWorld(from.set(sx, 0.5 + (sz + 0.42) * 0.07, sz));
        const s = t - FIRST - i * gap;
        // up and out of the cart by itself, over to the belt
        const hop = smooth(0, HOP, s);
        spot(to, 0.06, 0.932, -0.95);
        thing.position.lerpVectors(from, to, hop);
        thing.position.y += Math.sin(clamp01(s / HOP) * Math.PI) * 0.5;
        thing.rotation.y = lerp(a + (id === 'milk' ? 0 : i % 2 ? 0.4 : -0.5), -Math.PI / 2 + 0.15 - 2 * Math.PI, hop);
        if (s > HOP) {
          const k = clamp01((s - HOP) / RIDE);
          const [bx, bz] = BAGGED[i];
          thing.position.z = lerp(to.z, TILL[1] + bz, k);
          thing.position.x = lerp(to.x, TILL[0] + bx, smooth(0.78, 1, k));
          if (k < 1) running = 1;
          const pass = (0.44 + 0.95) / (bz + 0.95);
          if (k < 1) flash = Math.max(flash, 1 - Math.abs(k - pass) / 0.12);
          if (k >= pass) scanned++;
        }
      });
      const done = items.length ? FIRST + (items.length - 1) * gap + HOP + RIDE + 0.1 : Infinity;
      const printed = clamp01((t - done) / PRINT);
      print(t < 0 ? 0 : printed);
      tread.offset.y = running ? (t / RIDE) * 1.2 : 0;
      fan.material.opacity = 0.5 * clamp01(flash);
      line.material.color.set(flash > 0 ? '#ffb1a8' : '#ff3b30');
      lamp.material.color.set(t < 0 ? '#ff3b30' : flash > 0.3 ? '#eafff6' : '#38e0a0');
      const state = `${t < 0 ? -1 : scanned}${printed > 0}`;
      if (state !== shown) write(t < 0 ? -1 : scanned, items, t >= 0 && printed > 0);
      shown = state;
    },
  };
}
