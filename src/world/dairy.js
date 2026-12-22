import * as THREE from 'three';
import { mat, glow, mesh, box, canvasTex, textTex, mergeStatic, smooth, lerp, clamp01 } from './helpers.js';
import { buildCow } from './cow.js';

// The milk fridge, in the row of drinks coolers, and whatever is behind the milk.
export const MILK_X = -3.25;
const FACE_Z = -6; // front of the coolers
const WIDE = 1.3;
const BAY = 1.1; // the tall shelf at eye level
const [CW, CH] = [0.145, 0.3];
const COLS = 7;
const PITCH = 0.165;

// Three sides of one carton: front, back, and side.
const label = (notice) => canvasTex(1536, 1024, (c) => {
  const blue = '#1c3f94';
  c.fillStyle = '#f3f1ea';
  c.fillRect(0, 0, 1536, 1024);
  c.textAlign = 'center';
  // front
  c.fillStyle = blue;
  c.fillRect(0, 640, 512, 384);
  c.beginPath();
  c.moveTo(0, 660);
  c.bezierCurveTo(130, 560, 260, 740, 512, 610);
  c.lineTo(512, 700);
  c.lineTo(0, 700);
  c.fill();
  c.font = '800 176px Archivo, sans-serif';
  c.fillText('MILK', 256, 500, 460);
  c.fillStyle = '#f3f1ea';
  c.font = '800 60px Archivo, sans-serif';
  c.fillText('FRESH', 256, 800);
  c.font = '500 40px Archivo, sans-serif';
  c.fillText('allegedly', 256, 852);
  c.fillText('0% bugs', 256, 960);
  // back: a notice
  c.save();
  c.translate(512, 0);
  c.fillStyle = notice.color;
  c.fillRect(24, 306, 464, 104);
  c.fillStyle = '#f3f1ea';
  c.font = '800 92px Archivo, sans-serif';
  c.letterSpacing = '6px';
  c.fillText(notice.title, 259, 391, 440);
  c.letterSpacing = '0px';
  c.fillStyle = '#17191b';
  c.fillRect(126, 432, 260, 262);
  c.fillStyle = '#ff7db4';
  c.font = '800 300px Archivo, sans-serif';
  c.fillText(';', 256, 634);
  c.fillStyle = '#17191b';
  c.font = '800 56px Archivo, sans-serif';
  c.fillText('ONE SEMICOLON', 256, 762, 464);
  c.font = '600 42px Archivo, sans-serif';
  c.fillText(notice.lines[0], 256, 824, 464);
  c.fillText(notice.lines[1], 256, 880, 464);
  c.fillStyle = notice.color;
  c.fillText(notice.lines[2], 256, 952, 464);
  c.restore();
  // side
  c.fillStyle = blue;
  c.fillRect(1024, 640, 512, 384);
  c.font = '600 40px Archivo, sans-serif';
  c.fillText('best before: probably', 1280, 470, 460);
});

const paper = (notice) => new THREE.MeshStandardMaterial({ map: label(notice), color: '#c4c4be', roughness: 0.5, side: THREE.DoubleSide });
let made = null;
// one carton, shared by the fridge and the cart; its notice changes once the semicolon turns up
export const milkCarton = () => (made ??= {
  geometry: cartonGeometry(),
  skin: paper({ color: '#c4281f', title: 'MISSING', lines: ['Last seen on line 42', 'Nothing works without it', 'If found, click it'] }),
  thanks: paper({ color: '#17744f', title: 'FOUND', lines: ['Back on the sign outside', 'Everything compiles again', 'Thank you!'] }),
});
const FLOAT = [-0.17, 1.27, 0.5]; // where the served carton hangs in the air to be read

function cartonGeometry() {
  const [w, top, fin] = [CW / 2, CH * 0.7, CH * 0.94];
  const p = [];
  const quad = (a, b, c, d) => p.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (const s of [1, -1]) {
    // the two broad faces, sloping in to the fold, then the fold itself
    quad([-s * w, 0, s * w], [s * w, 0, s * w], [s * w, top, s * w], [-s * w, top, s * w]);
    quad([-s * w, top, s * w], [s * w, top, s * w], [s * w, fin, s * 0.004], [-s * w, fin, s * 0.004]);
    quad([-s * w, fin, s * 0.004], [s * w, fin, s * 0.004], [s * w, CH, s * 0.004], [-s * w, CH, s * 0.004]);
    // the sides, and the tucked-in gable above them
    quad([s * w, 0, s * w], [s * w, 0, -s * w], [s * w, top, -s * w], [s * w, top, s * w]);
    p.push(s * w, top, s * w, s * w, top, -s * w, s * w * 0.8, fin, 0);
  }
  const uv = [];
  for (let i = 0; i < p.length; i += 9) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = p.slice(i, i + 9);
    const nx = (by - ay) * (cz - az) - (bz - az) * (cy - ay);
    const nz = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    const side = Math.abs(nx) > Math.abs(nz) * 1.2;
    for (let k = i; k < i + 9; k += 3) {
      const u = clamp01((side ? -Math.sign(nx) * p[k + 2] : Math.sign(nz) * p[k]) / CW + 0.5);
      uv.push(((side ? 2 : nz > 0 ? 0 : 1) + lerp(0.004, 0.996, u)) / 3, p[k + 1] / CH);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

const turnTo = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;

export function buildDairy(store) {
  const g = new THREE.Group();
  g.position.set(MILK_X, 0, FACE_Z);
  store.add(g);
  const black = mat('#14181a', { roughness: 0.45, metalness: 0.2 });
  const steel = mat('#8f9a9c', { metalness: 0.75, roughness: 0.3 });
  const lining = new THREE.MeshStandardMaterial({ color: '#9fb0b5', emissive: '#a9cbe0', emissiveIntensity: 0.1, roughness: 0.6 });
  const shelves = [0.22, 0.66, BAY, 1.88];
  for (const s of [-1, 1]) box(0.03, 2.4, 0.75, lining, s * (WIDE / 2 - 0.012), 1.2, -0.4, g, false);
  for (const y of shelves) box(WIDE - 0.04, 0.018, 0.66, lining, 0, y, -0.36, g, false);
  box(WIDE, BAY, 0.04, lining, 0, BAY / 2, -0.72, g, false);
  box(WIDE, 0.55, 0.04, lining, 0, 1.88 + 0.275, -0.72, g, false);
  box(WIDE - 0.1, 0.02, 0.03, glow('#e6f6ff', 1.6), 0, 2.33, -0.1, g, false);
  mesh(new THREE.PlaneGeometry(1.0, 0.15), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: textTex('MILK', { w: 512, h: 77, size: 60, spacing: 22, weight: 800, color: '#ffffff' }) }), 0, 2.57, 0.1, g, false);
  // closes the back of the tall shelf until there is something to see through it
  const shut = box(WIDE, 0.78, 0.04, lining, 0, BAY + 0.39, -0.72, g, false);

  const { geometry: carton, skin, thanks } = milkCarton();
  const x = (c) => (c - (COLS - 1) / 2) * PITCH;
  const z = (d) => -0.13 - d * 0.165;
  const still = [];
  const loose = []; // the ones in the middle of the tall shelf
  for (let c = 0; c < COLS; c++) for (let d = 0; d < 3; d++) {
    for (const y of [shelves[0], shelves[1], 1.88]) still.push([x(c), y + 0.01, z(d)]);
    for (let row = 0; row < 2; row++) {
      const at = [x(c), BAY + 0.01 + row * CH, z(d)];
      if (c === 0 || c === COLS - 1) still.push(at);
      else loose.push({ at, c, d, row, body: mesh(carton, skin, ...at, g, false) });
    }
  }
  const pile = new THREE.InstancedMesh(carton, skin, still.length);
  still.forEach((p, i) => pile.setMatrixAt(i, new THREE.Matrix4().makeTranslation(...p)));
  pile.receiveShadow = true;
  g.add(pile);

  const door = new THREE.Group();
  door.position.set(WIDE / 2, 0, 0);
  g.add(door);
  box(WIDE, 0.16, 0.08, black, 0, 0.08, 0, g);
  for (const s of [-1, 1]) box(0.055, 2.24, 0.055, black, -WIDE / 2 + s * (WIDE / 2 - 0.03), 1.28, 0, door);
  for (const y of [0.18, 2.38]) box(WIDE - 0.02, 0.055, 0.055, black, -WIDE / 2, y, 0, door);
  mesh(new THREE.PlaneGeometry(WIDE - 0.1, 2.16), new THREE.MeshBasicMaterial({ color: '#7f9aa0', transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide }), -WIDE / 2, 1.28, 0, door, false);
  box(0.025, 0.9, 0.04, steel, -WIDE + 0.12, 1.2, 0.06, door);
  const handle = new THREE.Object3D();
  handle.position.set(-WIDE + 0.12, 1.16, 0.08);
  door.add(handle);
  mergeStatic(door);

  // ---- behind the milk: a dim stockroom, and its only member of staff
  const backstage = new THREE.Group();
  g.add(backstage);
  const gloom = new THREE.MeshBasicMaterial({ color: '#0b0d0e' });
  box(2.6, 3, 0.05, gloom, 0, 1.5, -3.6, backstage, false);
  for (const s of [-1, 1]) box(0.05, 3, 2.7, gloom, s * 1.3, 1.5, -2.25, backstage, false);
  box(2.6, 0.05, 2.7, gloom, 0, 2.95, -2.25, backstage, false);
  box(2.6, 0.05, 2.7, gloom, 0, 0, -2.25, backstage, false);
  const bulb = mesh(new THREE.SphereGeometry(0.045, 16, 12), glow('#ffc46b', 3), 0.42, 1.8, -2.4, backstage, false);
  const lamp = new THREE.PointLight('#ffb765', 0, 4, 1.6);
  lamp.position.set(0.5, 1.95, -1.6);
  const front = new THREE.PointLight('#e9f6ff', 0, 2.4, 1.6);
  front.position.set(-0.25, 1.75, 0.75);
  backstage.add(lamp, front);
  const cow = buildCow();
  cow.root.traverse((n) => (n.castShadow = false));
  cow.root.scale.setScalar(1.12);
  backstage.add(cow.root, cow.leg);
  // hung over the counter once she has served someone
  const plaque = mesh(new THREE.PlaneGeometry(0.62, 0.095), new THREE.MeshBasicMaterial({ map: canvasTex(1024, 157, (c) => {
    c.fillStyle = '#d9a520';
    c.fillRect(0, 0, 1024, 157);
    c.strokeStyle = c.fillStyle = '#241a05';
    c.lineWidth = 6;
    c.strokeRect(12, 12, 1000, 133);
    c.textAlign = 'center';
    c.font = '800 74px Archivo, sans-serif';
    c.fillText('EMPLOYEE OF THE MONTH', 512, 105, 950);
  }) }), 0, 1.845, -0.02, backstage, false);

  // the one she serves
  const treat = mesh(carton, skin, 0, 0, 0, g);
  const grab = new THREE.Object3D(); // where a hand takes hold of it
  g.add(grab);
  const spot = new THREE.Vector3();
  const goal = new THREE.Vector3();
  const ray = new THREE.Raycaster();
  const target = new THREE.Sphere();

  return {
    handle,
    setDoor: (k) => (door.rotation.y = k * 2),
    grab,
    found: () => (treat.material = thanks),
    // `cow`, `flip` and `take` are seconds since each began, or below zero when it hasn't.
    // `held` is in front of her and `slot` its place in the cart, both in the world.
    set({ time, cow: t = -1, flip = -1, take = -1, again = false, waiting = false, held, slot, angle = 0, times }) {
      // once she is on her way, the cow goes back to work and the shelf fills up again
      const over = take < 0 ? 0 : clamp01((take - 2.2) / 1.2);
      const on = t > 0 && over < 1;
      const pulled = over > 0 ? 2.9 * (1 - over) : t;
      backstage.visible = on;
      shut.visible = !on;
      for (const l of loose) {
        const [px, py, pz] = l.at;
        l.body.position.set(px, py, pz);
        l.body.rotation.set(0, 0, 0);
        l.body.visible = true;
        if (on) {
          // one is taken from behind, then another, then all of them
          const first = l.c === 3 && l.row === 1;
          const second = l.c === 4 && l.row === 1;
          const start = first ? 0 : second ? 0.75 : 1.5 + Math.abs(l.c - 3) * 0.1 + (1 - l.row) * 0.12;
          const k = pulled - start - (2 - l.d) * 0.05;
          l.body.position.z = pz - 0.9 * smooth(0, 0.42, k);
          l.body.position.y = py - 1.2 * Math.max(0, k - 0.3) ** 2 * 4;
          l.body.rotation.x = -1.4 * smooth(0.25, 0.7, k);
          l.body.visible = k < 0.75;
        }
      }
      if (on) {
        const come = smooth(2.5, 3.9, t) * (1 - smooth(0, 0.5, over));
        lamp.intensity = 3 * smooth(1.9, 2.6, t) * (1 - over);
        front.intensity = 0.9 * come * (1 - 0.88 * smooth(0, 0.8, flip)); // the carton floats right past it
        bulb.visible = t > 1.9;
        cow.root.position.set(0.02, 1.565 + 0.015 * Math.sin(t * 5) * (1 - come), lerp(-2.0, -0.56, come));
        cow.set({ time, chew: smooth(3.9, 4.4, t), look: -0.16 * smooth(4, 5, t), nod: 0.12 * (1 - come) });
        plaque.visible = again;
      }
      // she serves: a carton arrives by hoof
      const served = lerp(-0.95, -0.12, smooth(5.2, 6.2, t));
      cow.leg.position.set(0.29, BAY + 0.1, served - 0.085 - 0.95 * smooth(6.6, 7.4, t));
      cow.leg.visible = t > 5 && t < 8;
      treat.visible = t > 5 && take < (times?.drop ?? 1);
      if (!treat.visible) return;
      // it rocks a little until somebody clicks it
      const nudge = waiting ? Math.max(0, Math.sin(time * 1.6)) ** 4 : 0;
      treat.position.set(0.29, BAY + 0.01 + 0.012 * nudge, served);
      treat.rotation.set(0, 0.16 * nudge * Math.sin(time * 17), 0);
      if (flip > 0) {
        const out = smooth(0, 1.3, flip);
        const spin = smooth(0.7, 2.0, flip);
        treat.position.lerp(spot.set(FLOAT[0], FLOAT[1] + 0.008 * Math.sin(time * 1.3), FLOAT[2]), out);
        treat.rotation.set(0.03 * Math.sin(time * 0.9) * out, Math.PI * spin + 0.07 * Math.sin(time * 0.7) * spin, 0.02 * Math.sin(time) * out);
      }
      if (take > 0) {
        const pull = smooth(times.reach, times.pull, take);
        const drop = smooth(times.over, times.drop, take);
        g.worldToLocal(goal.copy(held));
        treat.position.lerp(goal, pull);
        g.worldToLocal(goal.copy(slot));
        treat.position.lerp(goal, drop);
        treat.position.y += Math.sin(drop * Math.PI) * 0.22;
        treat.rotation.set(0, turnTo(turnTo(treat.rotation.y, angle, pull), Math.PI, drop), 0);
      }
      // her palm goes against its right side
      grab.position.copy(treat.position);
      grab.position.x -= Math.cos(angle) * 0.1;
      grab.position.z += Math.sin(angle) * 0.1;
      grab.position.y += 0.13;
    },
    // is the carton at this point of the picture? A little generous, for fingers
    hit(x, y, camera) {
      if (!treat.visible) return false;
      ray.setFromCamera(new THREE.Vector2(x, y), camera);
      treat.getWorldPosition(target.center).y += CH / 2;
      target.radius = 0.2;
      return ray.ray.intersectsSphere(target);
    },
  };
}
