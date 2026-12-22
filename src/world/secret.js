import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mat, glow, mesh, box, rbox, cyl, ball, canvasTex, textTex, rng, lerp, mergeStatic } from './helpers.js';
import { strip, rgb, flowRgb } from './gear.js';
import { makeDog, makePouf } from './dog.js';
import { DOOR_X, COOLER_Z } from './supermarket.js';

export const ROOM_Z = -10.5; // doorway between passage and room
const BACK_Z = -16.1;
const X0 = -1.2;
const X1 = 5.6;
const H = 3.2;
const POUF = 0.42;
const DOG_X = 3.72;
const DOG_Z = -14.6;
const RISE = 0.36; // how far the desk travels from sitting to standing

export function buildSecret(scene, coder) {
  const g = new THREE.Group();
  scene.add(g);
  const plum = mat('#14171b', { roughness: 0.8 });
  const wallMat = mat('#262e33', { roughness: 0.9 });
  const dark = mat('#131518', { roughness: 0.45 });

  // ---- passage
  const pz0 = COOLER_Z - 0.02;
  const pLen = pz0 - ROOM_Z;
  const pc = (pz0 + ROOM_Z) / 2;
  const floorMat = mat('#191d20', { roughness: 0.35 });
  box(1.3, 0.04, 1, floorMat, DOOR_X, 0, COOLER_Z - 0.45, g);
  box(2.4, 0.04, pLen - 0.9, floorMat, DOOR_X, 0, pc - 0.45, g);
  for (const s of [-1, 1]) {
    box(0.03, 2.5, 0.9, plum, DOOR_X + s * 0.63, 1.25, COOLER_Z - 0.5, g);
    box(0.55, H, 0.08, plum, DOOR_X + s * 0.93, H / 2, COOLER_Z - 0.98, g);
    box(0.1, H, pLen - 0.9, wallMat, DOOR_X + s * 1.2, H / 2, pc - 0.45, g);
  }
  box(1.4, 0.06, 1, plum, DOOR_X, 2.5, COOLER_Z - 0.5, g);
  box(1.4, H - 2.45, 0.08, plum, DOOR_X, (H + 2.45) / 2, COOLER_Z - 0.98, g);
  box(2.6, 0.1, pLen - 0.8, plum, DOOR_X, H, pc - 0.45, g);
  // glowing ribs that draw you down the passage, breathing one after another
  const ribs = [-7.15, -7.8, -8.45, -9.1, -9.75].map((z, i) => {
    const m = glow(new THREE.Color().setHSL([0.93, 0.95, 0.99, 0.5, 0.48][i], 0.85, 0.55), 1);
    for (const s of [-1, 1]) box(0.022, 2.96, 0.022, m, DOOR_X + s * 1.12, 1.5, z, g, false);
    box(2.26, 0.022, 0.022, m, DOOR_X, 2.98, z, g, false);
    return m;
  });
  const passLights = [['#ff4d94', -7.6], ['#39d6c4', -9.4]].map(([c, z]) => {
    const l = new THREE.PointLight(c, 2.4, 4.2, 1.7);
    l.position.set(DOOR_X, 2.5, z);
    g.add(l);
    return l;
  });

  // ---- wall with doorway, and the board above it
  const doorW = 1.6;
  const doorH = 2.2;
  const dl = DOOR_X - doorW / 2;
  const dr = DOOR_X + doorW / 2;
  const front = (x0, x1, y0, y1) => box(x1 - x0, y1 - y0, 0.14, wallMat, (x0 + x1) / 2, (y0 + y1) / 2, ROOM_Z, g);
  front(X0, dl, 0, H);
  front(dr, X1, 0, H);
  front(dl, dr, doorH, H);
  const trim = mat('#0d0f11', { roughness: 0.4 });
  for (const x of [dl, dr]) box(0.1, doorH, 0.22, trim, x, doorH / 2, ROOM_Z, g);
  box(doorW + 0.2, 0.1, 0.22, trim, DOOR_X, doorH + 0.02, ROOM_Z, g);

  const board = new THREE.Group();
  board.position.set(DOOR_X, 2.62, ROOM_Z + 0.14);
  g.add(board);
  rbox(2.12, 0.6, 0.06, 0.01, mat('#0b0c0e', { roughness: 0.4 }), 0, 0, 0, board);
  const neonTex = canvasTex(1024, 290, (c, w, h) => {
    c.lineWidth = 4;
    c.strokeStyle = '#5fe8d6';
    c.strokeRect(16, 16, w - 32, h - 32);
    c.font = '500 108px Archivo, sans-serif';
    c.letterSpacing = '10px';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = '#ff6f91';
    c.fillText('YOUR GIRL CODER', w / 2, h / 2 + 5, w - 110);
  });
  const neon = new THREE.MeshBasicMaterial({ map: neonTex, transparent: true, toneMapped: false });
  mesh(new THREE.PlaneGeometry(2.05, 0.56), neon, 0, 0, 0.046, board, false);
  const boardLight = new THREE.PointLight('#ff7d98', 3.2, 4.5, 1.8);
  boardLight.position.set(DOOR_X, 2.35, ROOM_Z + 0.75);
  g.add(boardLight);

  // ---- room shell
  const cx = (X0 + X1) / 2;
  const cz = (ROOM_Z + BACK_Z) / 2;
  const dz = ROOM_Z - BACK_Z;
  box(X1 - X0, 0.04, dz, floorMat, cx, 0, cz, g);
  box(X1 - X0 + 0.2, 0.1, dz + 0.2, plum, cx, H, cz, g);
  box(X1 - X0 + 0.2, H, 0.1, wallMat, cx, H / 2, BACK_Z, g);
  box(0.1, H, dz, wallMat, X0, H / 2, cz, g);
  box(0.1, H, dz, wallMat, X1, H / 2, cz, g);
  const rug = cyl(1.45, 1.45, 0.02, mat('#3a1c2a', { roughness: 1 }), 2.6, 0.035, -14.1, g, 48);
  rug.castShadow = false;
  cyl(1.2, 1.2, 0.022, mat('#4b2435', { roughness: 1 }), 2.6, 0.037, -14.1, g, 48).castShadow = false;
  // LED strip round the back wall
  strip([X0 + 0.1, H - 0.12, BACK_Z + 0.09], [X1 - 0.1, H - 0.12, BACK_Z + 0.09], g, 0.024);
  // and a frame of light on the wall behind the desk
  const [fl, fr, ft, fb] = [1.0, 4.0, 1.98, 0.5];
  const fz = BACK_Z + 0.07;
  strip([fl, ft, fz], [fr, ft, fz], g, 0.018);
  strip([fr, ft, fz], [fr, fb, fz], g, 0.018, 1.05);
  strip([fl, ft, fz], [fl, fb, fz], g, 0.018);

  // ---- sit-stand desk: `top` and everything on it rides on two telescopic legs
  const desk = new THREE.Group();
  desk.position.set(2.5, 0, -15.42);
  g.add(desk);
  const top = new THREE.Group();
  desk.add(top);
  const wood = mat('#5a4030', { roughness: 0.42 });
  const steel = mat('#2a2d31', { metalness: 0.5, roughness: 0.42 });
  const inner = mat('#8b9094', { metalness: 0.8, roughness: 0.3 });
  rbox(2.7, 0.035, 0.82, 0.014, wood, 0, 0.7325, 0, top);
  for (const x of [-1.05, 1.05]) {
    rbox(0.075, 0.03, 0.72, 0.012, steel, x, 0.035, 0, desk);
    box(0.085, 0.6, 0.065, steel, x, 0.33, -0.04, desk);
    box(0.06, 0.52, 0.042, inner, x, 0.455, -0.04, top);
    box(0.07, 0.025, 0.6, steel, x, 0.702, 0, top);
  }
  box(2.1, 0.04, 0.05, steel, 0, 0.695, -0.04, top);
  strip([-1.3, 0.708, 0.395], [1.3, 0.708, 0.395], top, 0.012);
  // height controller under the front edge
  rbox(0.13, 0.024, 0.04, 0.008, dark, 0.95, 0.7, 0.4, top);
  mesh(new THREE.PlaneGeometry(0.034, 0.013), glow('#d9fff4', 1.6), 0.922, 0.7, 0.4205, top, false);
  for (const x of [0.962, 0.985]) mesh(new THREE.CircleGeometry(0.0055, 3), glow('#ff6fa9', 1.6), x, 0.7, 0.4205, top, false).rotation.z = x < 0.97 ? Math.PI / 2 : -Math.PI / 2;

  const screens = makeScreens();
  function monitor(w, h, tex, x, y, z, ry) {
    const m = new THREE.Group();
    m.position.set(x, y, z);
    m.rotation.y = ry;
    top.add(m);
    rbox(w + 0.03, h + 0.03, 0.035, 0.012, dark, 0, 0, 0, m);
    mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }), 0, 0, 0.0185, m, false);
    rbox(0.05, y - 0.75, 0.03, 0.01, dark, 0, -(y - 0.75) / 2, -0.045, m);
    rbox(0.28, 0.014, 0.2, 0.006, dark, 0, -(y - 0.757), -0.02, m);
  }
  monitor(1.12, 0.64, screens.wide.tex, -0.7, 1.24, -0.2, 0.14);
  monitor(0.5, 0.9, screens.tall.tex, 0.2, 1.33, -0.19, 0.02);

  // mechanical keyboard, lit from underneath
  const kb = new THREE.Group();
  kb.position.set(-0.05, 0.764, 0.27);
  kb.rotation.x = 0.06;
  top.add(kb);
  rbox(0.47, 0.022, 0.172, 0.009, mat('#1a1b20', { roughness: 0.5 }), 0, 0, 0, kb);
  const under = mesh(new THREE.PlaneGeometry(0.45, 0.152), rgb, 0, 0.0116, 0, kb, false);
  under.rotation.x = -Math.PI / 2;
  const U = 0.0285;
  const ROWS = [[1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.4], [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2.4], [1.5, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.9], [1.8, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2.6], [2.3, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.5, 1, 0.6], [1.3, 1.3, 1.3, 6, 1.2, 1.2, 1, 1, 1.1]];
  const caps = new THREE.InstancedMesh(new RoundedBoxGeometry(1, 1, 1, 2, 0.16), new THREE.MeshStandardMaterial({ roughness: 0.55 }), ROWS.flat().length);
  const o = new THREE.Object3D();
  const kc = new THREE.Color();
  let ki = 0;
  ROWS.forEach((row, ry) => {
    let x = -0.2195;
    row.forEach((w, i) => {
      o.position.set(x + (w * U) / 2, 0.0185, (ry - 2.5) * 0.0252);
      o.scale.set(w * U - 0.0045, 0.012, 0.0207);
      o.updateMatrix();
      caps.setMatrixAt(ki, o.matrix);
      caps.setColorAt(ki++, kc.set(w > 5 || (!ry && !i) || (ry === 2 && i === row.length - 1) ? '#e23c86' : w === 1 && ry ? '#8e91a6' : '#2f3244'));
      x += w * U;
    });
  });
  caps.castShadow = caps.receiveShadow = true;
  kb.add(caps);
  // desk mat, mouse, mug
  rbox(0.86, 0.004, 0.32, 0.002, mat('#20222b', { roughness: 1 }), 0.08, 0.7515, 0.24, top);
  const mouse = mesh(new THREE.SphereGeometry(1, 24, 16), mat('#34363f', { roughness: 0.5 }), 0.32, 0.758, 0.27, top);
  mouse.scale.set(0.03, 0.026, 0.052);
  cyl(0.041, 0.038, 0.095, mat('#d9d6cd'), -1.12, 0.798, 0.14, top, 32);
  mesh(new THREE.TorusGeometry(0.027, 0.006, 10, 24), mat('#d9d6cd'), -1.17, 0.8, 0.14, top);

  // desk light: a slim aluminium stem with a floating LED bar
  const alu = mat('#c3c7ca', { metalness: 0.85, roughness: 0.32 });
  cyl(0.07, 0.07, 0.012, alu, 1.12, 0.756, -0.2, top, 48);
  cyl(0.006, 0.006, 0.56, alu, 1.12, 1.04, -0.2, top, 16);
  const bar = new THREE.Group();
  bar.position.set(1.0, 1.31, -0.13);
  bar.rotation.y = 0.35;
  top.add(bar);
  rbox(0.56, 0.012, 0.034, 0.005, alu, 0, 0, 0, bar);
  rbox(0.53, 0.005, 0.022, 0.002, glow('#ffe7c4', 3.2), 0, -0.0075, 0, bar, false);

  const pc_ = new THREE.Group();
  pc_.position.set(1.62, 0, -0.02);
  desk.add(pc_);
  rbox(0.26, 0.56, 0.52, 0.02, dark, 0, 0.29, 0, pc_);
  for (const y of [0.16, 0.42]) mesh(new THREE.TorusGeometry(0.075, 0.011, 10, 28), glow(y < 0.3 ? '#38d9c6' : '#ff4d94', 1.8), 0, y, 0.265, pc_, false);

  // wall shelf with books, a plant and two framed prints
  const shelfY = 2.18;
  box(1.5, 0.04, 0.24, wood, 4.55, shelfY, BACK_Z + 0.18, g);
  const r = rng(9);
  let bx = 3.88;
  while (bx < 4.75) {
    const w = 0.035 + r() * 0.035;
    const h = 0.2 + r() * 0.12;
    box(w, h, 0.17, mat(['#5d1f28', '#9a7a35', '#1d4a48', '#b9b3a2', '#6e4153', '#22303f'][Math.floor(r() * 6)]), bx + w / 2, shelfY + 0.02 + h / 2, BACK_Z + 0.18, g);
    bx += w + 0.004;
  }
  const plant = (x, y, z, k) => {
    const p = new THREE.Group();
    p.position.set(x, y, z);
    p.scale.setScalar(k);
    g.add(p);
    cyl(0.12, 0.09, 0.18, mat('#5b5f60'), 0, 0.09, 0, p);
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4;
      const leaf = ball(0.1, mat(i % 2 ? '#24503a' : '#31654a', { roughness: 0.55 }), Math.cos(a) * 0.11, 0.3 + (i % 3) * 0.07, Math.sin(a) * 0.11, p);
      leaf.scale.set(0.42, 1.35, 0.18);
      leaf.rotation.set(Math.sin(a) * 0.7, -a, -Math.cos(a) * 0.7);
    }
  };
  plant(5.05, shelfY + 0.02, BACK_Z + 0.2, 0.7);
  plant(-0.55, 0.02, -15.5, 2.2);

  const print = (text, bg, fg, x, y, w, h, size) => {
    rbox(w + 0.07, h + 0.07, 0.03, 0.01, trim, x, y, BACK_Z + 0.07, g);
    mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: textTex(text, { w: 512, h: Math.round((512 * h) / w), size, bg, color: fg }), roughness: 0.9 }), x, y, BACK_Z + 0.09, g, false);
  };
  print('{ }', '#c9c4b4', '#15181a', 0.05, 2.05, 0.62, 0.8, 250);
  print('stay curious', '#16181b', '#f08bb4', 0.85, 2.3, 0.62, 0.4, 72);

  // beanbag
  const bag = ball(0.48, mat('#23373a', { roughness: 1 }), -0.35, 0.3, -13.6, g);
  bag.scale.set(1, 0.68, 1);

  // ---- lights
  const add = (color, i, dist, x, y, z) => {
    const l = new THREE.PointLight(color, i, dist, 1.6);
    l.position.set(x, y, z);
    g.add(l);
    return l;
  };
  const screenGlow = add('#9fe9ff', 2.2, 4, 2.0, 1.3, -15.05);
  add('#ffe9d6', 15, 7, 3.3, 1.75, -12.7); // key light on Suguna's face once she turns
  add('#ff4d94', 4.5, 6, 0.6, 2.7, -15.2);
  const wallGlow = add('#a33bff', 3, 4, 3.7, 1.5, -15.75);

  // ---- Suguna
  g.add(coder.root);

  // ---- her shih tzu, up on a pouf beside her
  makePouf(g, DOG_X, DOG_Z, POUF);
  const dog = makeDog();
  dog.root.position.set(DOG_X, POUF - 0.012, DOG_Z);
  dog.root.rotation.y = -0.3;
  dog.root.scale.setScalar(1.12);
  g.add(dog.root);

  mergeStatic(top);
  mergeStatic(g, [coder.root, top, dog.root]);

  let last = -1;
  return {
    group: g,
    coder,
    // turn: 0 = facing her monitors, 1 = facing the visitor
    setTurn(k) {
      coder.root.rotation.y = Math.PI * (1 - k) - 0.07 * k;
      // she rolls aside as she turns, clear of her keyboard and screens
      coder.root.position.set(lerp(2.45, 3.1, k), 0.03, lerp(-14.62, -14.5, k));
    },
    setDesk: (k) => (top.position.y = k * RISE),
    update(time, calm, attention) {
      flowRgb(calm ? 0 : time);
      dog.update(time, attention, calm);
      if (!calm) wallGlow.color.setHSL(0.76 + 0.14 * Math.sin(time * 0.5), 0.9, 0.6);
      const beat = calm ? 0 : time * 1.6;
      ribs.forEach((m, i) => (m.emissiveIntensity = 0.75 + 0.5 * Math.sin(beat - i * 0.9)));
      passLights.forEach((l, i) => (l.intensity = 2.3 + 0.5 * Math.sin(beat - i * 2.4)));
      screenGlow.intensity = 2.4 + Math.sin(time * 3) * 0.12;
      if (time - last > 0.1) {
        last = time;
        screens.draw(time);
      }
    },
  };
}

// ---- live code on the two monitors
const CODE = `package main

import (
  "context"
  "log"
  "net"

  "google.golang.org/grpc"
)

// stay curious, break things, learn
func main() {
  lis, err := net.Listen("tcp", ":8080")
  if err != nil {
    log.Fatal(err)
  }

  srv := grpc.NewServer()
  RegisterStoreServer(srv, &store{
    aisle: "cold drinks",
    secret: true,
  })

  log.Println("store is open")
  srv.Serve(lis)
}

func (s *store) Hello(
  ctx context.Context, r *Visitor,
) (*Reply, error) {
  return &Reply{
    Text: "Hey, how is it going?",
  }, nil
}`.split('\n');

const LOG = [
  ['$ python train.py', '#ffd27a'], ['device: cuda', '#8b93b5'], ['epoch 1  loss 0.914', '#cdd3ee'], ['epoch 2  loss 0.553', '#cdd3ee'], ['epoch 3  loss 0.287', '#cdd3ee'],
  ['epoch 4  loss 0.121', '#cdd3ee'], ['saved model.pt', '#7ee0a5'], ['', ''], ['$ go test ./...', '#ffd27a'], ['ok  store/aisle', '#7ee0a5'], ['ok  store/cooler', '#7ee0a5'],
  ['ok  store/secret', '#7ee0a5'], ['', ''], ['$ npm run dev', '#ffd27a'], ['ready in 212 ms', '#7ee0a5'], ['', ''], ['$ agent run --task list', '#ffd27a'], ['> read shopping list', '#ff9db4'],
  ['> find milk', '#ff9db4'], ['> find eggs', '#ff9db4'], ['> find ladybug ...', '#ff9db4'], ['', ''],
];

function tint(line) {
  if (line.trim().startsWith('//')) return [[line, '#6f7aa5']];
  return line
    .split(/("[^"]*"|\b(?:package|import|func|if|return|nil|true|context|error)\b)/)
    .filter(Boolean)
    .map((s) => [s, s[0] === '"' ? '#ffd27a' : /^(package|import|func|if|return|nil|true)$/.test(s) ? '#ff8fab' : '#d5dbf5']);
}

function makeScreens() {
  const wide = canvasTex(1024, 585, () => {});
  const tall = canvasTex(512, 922, () => {});
  const tinted = CODE.map(tint);
  const total = CODE.join('\n').length;

  function draw(time) {
    // editor: types the file out, scrolling to keep the cursor in view
    let { ctx: c, w, h } = wide.userData;
    c.fillStyle = '#1a1b2e';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#141526';
    c.fillRect(0, 0, 150, h);
    c.fillRect(0, 0, w, 40);
    c.fillStyle = '#2a2c4a';
    c.fillRect(150, 0, 170, 40);
    c.font = '20px Menlo, Consolas, monospace';
    c.fillStyle = '#d5dbf5';
    c.fillText('store.go', 178, 27);
    ['main.go', 'store.go', 'agent.py', 'train.py', 'App.jsx', 'db.sql', 'run.sh'].forEach((f, i) => {
      c.fillStyle = i === 1 ? '#ff8fab' : '#6f7aa5';
      c.fillText(f, 20, 78 + i * 34);
    });
    let left = Math.floor((time * 16 + 260) % (total + 60));
    const LH = 31;
    let cursorLine = 0;
    let acc = 0;
    for (let i = 0; i < CODE.length; i++) {
      if (acc + CODE[i].length >= left) {
        cursorLine = i;
        break;
      }
      acc += CODE[i].length + 1;
      cursorLine = i;
    }
    const first = Math.max(0, cursorLine - 14);
    c.font = '23px Menlo, Consolas, monospace';
    const cw = c.measureText('M').width;
    acc = 0;
    for (let i = 0; i <= cursorLine; i++) {
      const room = left - acc;
      acc += CODE[i].length + 1;
      if (i < first) continue;
      const y = 78 + (i - first) * LH;
      c.fillStyle = '#474c70';
      c.fillText(String(i + 1).padStart(2), 168, y);
      let x = 222;
      let n = room;
      for (const [s, col] of tinted[i]) {
        const part = s.slice(0, Math.max(0, n));
        c.fillStyle = col;
        c.fillText(part, x, y);
        x += part.length * cw;
        n -= s.length;
      }
      if (i === cursorLine && time % 1 < 0.6) {
        c.fillStyle = '#ffd27a';
        c.fillRect(x + 2, y - 20, 11, 25);
      }
    }
    wide.needsUpdate = true;

    // terminal: slow scroll
    ({ ctx: c, w, h } = tall.userData);
    c.fillStyle = '#12101c';
    c.fillRect(0, 0, w, h);
    c.font = '27px Menlo, Consolas, monospace';
    const shift = time * 1.4;
    const whole = Math.floor(shift);
    for (let i = 0; i < 26; i++) {
      const [s, col] = LOG[(i + whole) % LOG.length];
      c.fillStyle = col || '#fff';
      c.fillText(s, 26, 40 + (i - (shift - whole)) * 37);
    }
    tall.needsUpdate = true;
  }
  draw(0);
  return { wide: { tex: wide }, tall: { tex: tall }, draw };
}
