import * as THREE from 'three';
import { mesh, canvasTex, rng, smooth, clamp01 } from './helpers.js';

// Paper worlds that stand up out of a book. One pixel is a millimetre, y runs down as in any canvas.
const PAPER = '#f3ead6';
const shapes = (c) => {
  const cut = (fill, path) => {
    c.beginPath();
    path(c);
    c.closePath();
    c.lineJoin = 'round';
    c.strokeStyle = PAPER;
    c.lineWidth = 11;
    c.stroke();
    c.fillStyle = fill;
    c.fill();
  };
  const ink = (fill, path) => {
    c.beginPath();
    path(c);
    c.fillStyle = fill;
    c.fill();
  };
  const line = (color, w, ...pts) => {
    c.beginPath();
    pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.strokeStyle = color;
    c.lineWidth = w;
    c.lineCap = c.lineJoin = 'round';
    c.stroke();
  };
  const text = (s, x, y, size, color, font = `800 ${size}px Archivo, sans-serif`) => {
    c.font = font;
    c.fillStyle = color;
    c.textAlign = 'center';
    c.fillText(s, x, y);
  };
  return { cut, ink, line, text };
};
const paper = (map) => new THREE.MeshStandardMaterial({ map, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.95, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.3 });

function builder() {
  const root = new THREE.Group();
  const layers = [];
  // a sheet hinged along its bottom edge; `rise` is when it gets up, 0 to 1
  function sheet(w, h, x, z, rise, draw, parent) {
    const map = canvasTex(Math.round(w * 1000), Math.round(h * 1000), (c, W, H) => draw(shapes(c), W, H, c));
    const hinge = new THREE.Group();
    hinge.position.set(x, 0, z);
    (parent ?? root).add(hinge);
    const m = mesh(new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0), paper(map), 0, 0, 0, hinge);
    if (!parent) layers.push([hinge, rise]);
    return { hinge, map, m };
  }
  const stand = (k) => {
    root.visible = k > 0.01;
    for (const [hinge, rise] of layers) {
      const s = clamp01((k - rise) / 0.42);
      // over a little, then back to straight
      const up = s === 1 ? 1 : 1 + 2.2 * (s - 1) ** 3 + 1.2 * (s - 1) ** 2;
      hinge.rotation.x = (-Math.PI / 2) * (1 - up) * 0.98;
      hinge.scale.setScalar(0.25 + 0.75 * smooth(0, 0.7, s));
      hinge.visible = s > 0;
    }
  };
  return { root, sheet, stand };
}
// a little screen drawn afresh a dozen times a second
function screen(map, every, draw) {
  let last = -1;
  return (t) => {
    const n = Math.floor(t / every);
    if (n === last) return;
    last = n;
    draw(map.userData.ctx, n * every);
    map.needsUpdate = true;
  };
}
const block = (x, y, w, h) => (c) => c.rect(x, y, w, h);
const disc = (x, y, r) => (c) => c.arc(x, y, r, 0, Math.PI * 2);

function tree({ cut, ink, line }, x, y, s, leaf, dark) {
  cut('#6b4a34', block(x - 7 * s, y - 80 * s, 14 * s, 80 * s));
  cut(leaf, (c) => {
    for (const [a, b, r] of [[-34, -92, 34], [34, -96, 36], [0, -128, 42], [0, -88, 34]]) {
      c.moveTo(x + (a + r) * s, y + b * s);
      c.arc(x + a * s, y + b * s, r * s, 0, 7);
    }
  });
  for (const [a, b, r] of [[-34, -92, 34], [34, -96, 36], [0, -128, 42], [0, -88, 34]]) ink(leaf, disc(x + a * s, y + b * s, r * s));
  for (const [a, b] of [[-26, -80], [12, -108], [40, -82], [-4, -140]]) line(dark, 5 * s, [x + a * s, y + b * s], [x + (a + 14) * s, y + (b + 6) * s]);
}
function palm({ cut, line }, x, y, h) {
  line(PAPER, 20, [x, y], [x + 8, y - h]);
  line('#7a5638', 11, [x, y], [x + 8, y - h]);
  for (const a of [-2.9, -2.3, -1.57, -0.85, -0.25]) {
    const [dx, dy] = [Math.cos(a) * 66, Math.sin(a) * 40];
    cut('#3f8a5b', (c) => {
      c.moveTo(x + 8, y - h);
      c.quadraticCurveTo(x + 8 + dx * 0.6, y - h + dy - 22, x + 8 + dx, y - h + dy + 26);
      c.quadraticCurveTo(x + 8 + dx * 0.5, y - h + dy + 2, x + 8, y - h);
    });
  }
}

// ---- Bangalore: circuits, signals and a first program
function signals() {
  const { root, sheet, stand } = builder();
  const back = sheet(0.98, 0.74, 0, -0.24, 0.02, ({ cut, ink, line }) => {
    cut('#ef7f52', disc(610, 330, 210));
    for (let i = 0; i < 5; i++) ink('#f6a765', block(395, 350 + i * 36, 430, 7 + i * 3));
    cut('#7b4a78', (c) => {
      c.moveTo(6, 740);
      c.lineTo(6, 520);
      c.bezierCurveTo(200, 430, 330, 560, 500, 500);
      c.bezierCurveTo(680, 430, 800, 540, 974, 470);
      c.lineTo(974, 740);
    });
    // the transmitter
    const [x, top, base] = [205, 70, 660];
    for (const s of [-1, 1]) line(PAPER, 24, [x, top], [x + s * 82, base]);
    for (const s of [-1, 1]) line('#c4463c', 12, [x, top], [x + s * 82, base]);
    for (let i = 0; i < 7; i++) {
      const [a, b] = [0.12 + i * 0.125, 0.12 + (i + 1) * 0.125];
      const y = (k) => top + (base - top) * k;
      line(PAPER, 18, [x - 82 * a, y(a)], [x + 82 * b, y(b)]);
      line(i % 2 ? '#c4463c' : '#efe3cb', 9, [x - 82 * a, y(a)], [x + 82 * b, y(b)]);
      line(i % 2 ? '#c4463c' : '#efe3cb', 9, [x + 82 * a, y(a)], [x - 82 * b, y(b)]);
    }
    cut('#ffd35c', disc(x, top, 17));
  });
  sheet(0.84, 0.44, 0.05, -0.1, 0.14, (d) => {
    const { cut, ink, text } = d;
    palm(d, 62, 436, 250);
    palm(d, 778, 436, 215);
    cut('#e8c892', block(130, 130, 580, 306));
    cut('#c65b3f', block(116, 106, 608, 34));
    for (let r = 0; r < 3; r++) for (let i = 0; i < 9; i++) if (Math.abs(i - 4) > 1) ink(r === 1 && i === 7 ? '#ffe08a' : '#41627c', block(156 + i * 60, 164 + r * 86, 38, 52));
    cut('#f4deb0', block(312, 66, 216, 370));
    text('BNMIT', 420, 124, 52, '#8a3426');
    for (let i = 0; i < 3; i++) ink('#41627c', block(340 + i * 56, 156, 40, 84));
    ink('#5c3324', (c) => {
      c.moveTo(368, 436);
      c.lineTo(368, 330);
      c.arc(420, 330, 52, Math.PI, 0);
      c.lineTo(472, 436);
    });
  });
  const scope = sheet(0.36, 0.29, 0.3, 0.06, 0.32, ({ cut, ink }) => {
    cut('#3b4e63', (c) => c.roundRect(8, 8, 344, 274, 26));
    for (const [y, f] of [[62, '#ffb25e'], [122, '#e8dcc4'], [182, '#e8dcc4'], [236, '#e0523f']]) ink(f, disc(312, y, 15));
  });
  const old = sheet(0.32, 0.3, -0.31, 0.06, 0.38, ({ cut, ink }) => {
    cut('#d8c7a2', (c) => c.roundRect(10, 8, 300, 224, 24));
    cut('#c2ae86', block(110, 232, 100, 26));
    cut('#d8c7a2', block(60, 254, 200, 40));
    for (let i = 0; i < 9; i++) ink('#9b8a66', block(76 + i * 19, 266, 12, 14));
  });
  sheet(0.96, 0.15, 0, 0.2, 0.5, ({ cut, ink, line }) => {
    cut('#1f7a5c', block(6, 96, 948, 54));
    for (let i = 0; i < 22; i++) line('#7fd6a8', 4, [30 + i * 42, 146], [30 + i * 42, 118], [52 + i * 42, 106]);
    // resistor, chip, capacitor, light
    line('#c9c2b4', 7, [60, 104], [60, 58], [230, 58], [230, 104]);
    cut('#d9b98a', (c) => c.roundRect(88, 36, 114, 44, 20));
    ['#8a4b2a', '#1c1c1c', '#d23f31', '#c9a23a'].forEach((f, i) => ink(f, block(106 + i * 22, 38, 9, 40)));
    for (let i = 0; i < 6; i++) line('#c9c2b4', 7, [372 + i * 36, 104], [372 + i * 36, 74]);
    cut('#22272e', block(350, 26, 226, 56));
    ink('#5a6470', disc(372, 54, 8));
    cut('#3a63b0', (c) => c.roundRect(680, 14, 60, 88, 14));
    ink('#9dc0f5', block(692, 18, 12, 80));
    line('#c9c2b4', 7, [842, 104], [842, 70]);
    line('#c9c2b4', 7, [864, 104], [864, 70]);
    cut('#ff5b4a', (c) => {
      c.moveTo(822, 74);
      c.lineTo(822, 44);
      c.arc(853, 44, 31, Math.PI, 0);
      c.lineTo(884, 74);
    });
  });
  const face = (parent, w, h, x, y, W, H) => {
    const map = canvasTex(W, H, () => {});
    mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide }), x, y, 0.004, parent, false);
    return map;
  };
  const trace = screen(face(scope.hinge, 0.25, 0.22, -0.035, 0.145, 250, 220), 1 / 14, (c, t) => {
    c.fillStyle = '#06201b';
    c.fillRect(0, 0, 250, 220);
    c.strokeStyle = 'rgba(120,255,210,.16)';
    c.lineWidth = 2;
    for (let i = 1; i < 6; i++) c.strokeRect(-5, i * 37, 270, 0.1), c.strokeRect(i * 42, -5, 0.1, 240);
    c.strokeStyle = '#7dffd0';
    c.lineWidth = 6;
    c.beginPath();
    for (let x = 0; x <= 250; x += 4) c.lineTo(x, 110 + Math.sin(x * 0.055 + t * 5) * 58 * (0.65 + 0.35 * Math.sin(x * 0.013 + t)));
    c.stroke();
  });
  const LINE = 'Hello, world';
  const hello = screen(face(old.hinge, 0.25, 0.165, 0, 0.182, 380, 250), 1 / 10, (c, t) => {
    c.fillStyle = '#1b1206';
    c.fillRect(0, 0, 380, 250);
    c.fillStyle = '#ffb648';
    c.textAlign = 'left';
    c.font = '700 42px Menlo, monospace';
    c.fillText('> run', 26, 68);
    const n = Math.floor(((t % 6) - 0.8) * 9);
    c.fillText(LINE.slice(0, Math.max(0, n)), 26, 140);
    if (t % 1 < 0.55) c.fillRect(28, 178, 24, 36);
  });
  const rings = Array.from({ length: 3 }, () => mesh(new THREE.RingGeometry(0.93, 1, 48), new THREE.MeshBasicMaterial({ color: '#ffd98a', transparent: true, depthWrite: false, side: THREE.DoubleSide }), -0.285, 0.67, 0.012, back.hinge, false));
  return {
    root,
    stand,
    update(t) {
      trace(t);
      hello(t);
      rings.forEach((r, i) => {
        const k = (t * 0.45 + i / 3) % 1;
        r.scale.setScalar(0.02 + k * 0.19);
        r.material.opacity = (1 - k) * 0.85;
      });
    },
  };
}

// ---- Davis: bicycles, a cow, and a well-guarded server
function davis() {
  const { root, sheet, stand } = builder();
  sheet(0.98, 0.76, 0, -0.24, 0.02, ({ cut, ink, line, text }) => {
    cut('#f0c14b', disc(640, 250, 130));
    cut('#c99a45', (c) => {
      c.moveTo(6, 760);
      c.lineTo(6, 520);
      c.bezierCurveTo(240, 420, 420, 560, 620, 480);
      c.bezierCurveTo(780, 420, 880, 500, 974, 460);
      c.lineTo(974, 760);
    });
    // the water tower
    for (const x of [130, 190, 250, 310]) line(PAPER, 22, [x, 640], [220 + (x - 220) * 0.8, 250]);
    for (const x of [130, 190, 250, 310]) line('#8fa3b4', 11, [x, 640], [220 + (x - 220) * 0.8, 250]);
    line('#8fa3b4', 8, [142, 500], [298, 500]);
    line('#8fa3b4', 8, [148, 380], [292, 380]);
    cut('#dfe7ee', (c) => {
      c.moveTo(80, 150);
      c.quadraticCurveTo(220, 20, 360, 150);
      c.lineTo(360, 210);
      c.quadraticCurveTo(220, 320, 80, 210);
    });
    ink('#2a4f8c', block(86, 146, 268, 66));
    text('DAVIS', 220, 200, 62, '#f3c64e');
  });
  sheet(0.9, 0.4, 0.03, -0.1, 0.14, (d) => {
    const { cut, ink } = d;
    cut('#efe0c2', block(150, 150, 600, 246));
    cut('#b5553a', (c) => {
      c.moveTo(126, 152);
      c.lineTo(196, 86);
      c.lineTo(704, 86);
      c.lineTo(774, 152);
    });
    cut('#efe0c2', block(380, 40, 140, 356));
    cut('#b5553a', (c) => {
      c.moveTo(364, 44);
      c.lineTo(450, 6);
      c.lineTo(536, 44);
    });
    ink('#fff6df', disc(450, 96, 32));
    ink('#2a4f8c', block(447, 74, 6, 24));
    ink('#2a4f8c', block(447, 93, 22, 6));
    for (let i = 0; i < 9; i++) if (i !== 4) ink('#3d5a7c', (c) => {
      const x = 172 + i * 64;
      c.moveTo(x, 396);
      c.lineTo(x, 250);
      c.arc(x + 22, 250, 22, Math.PI, 0);
      c.lineTo(x + 44, 396);
    });
    ink('#6d3b2a', (c) => {
      c.moveTo(418, 396);
      c.lineTo(418, 270);
      c.arc(450, 270, 32, Math.PI, 0);
      c.lineTo(482, 396);
    });
    for (let i = 0; i < 9; i++) if (i !== 4) ink('#3d5a7c', block(176 + i * 64, 172, 34, 30));
    tree(d, 82, 396, 1.35, '#4d8a4a', '#2f6135');
    tree(d, 826, 396, 1.2, '#5f9a4f', '#3b7038');
  });
  const rack = sheet(0.3, 0.36, 0.31, 0.03, 0.32, ({ cut, ink }) => {
    cut('#29384c', (c) => c.roundRect(10, 8, 180, 348, 14));
    for (let i = 0; i < 7; i++) ink('#3d526c', block(26, 26 + i * 46, 148, 34));
    cut('#f0c14b', (c) => c.roundRect(136, 196, 152, 130, 18));
    ink('#6b4d10', disc(212, 246, 16));
    ink('#6b4d10', block(205, 250, 14, 42));
  });
  const shackle = sheet(0.12, 0.12, 0.062, 0.002, 0, (_, W, H, c) => {
    for (const [col, w] of [[PAPER, 34], ['#b9c4cf', 20]]) {
      c.strokeStyle = col;
      c.lineWidth = w;
      c.beginPath();
      c.moveTo(24, 130);
      c.lineTo(24, 58);
      c.arc(60, 58, 36, Math.PI, 0);
      c.lineTo(96, 130);
      c.stroke();
    }
  }, rack.hinge);
  const lights = Array.from({ length: 14 }, (_, i) => mesh(new THREE.CircleGeometry(0.0055, 12), new THREE.MeshBasicMaterial({ toneMapped: false }), -0.112 + (i % 2) * 0.022, 0.318 - Math.floor(i / 2) * 0.046, 0.004, rack.hinge, false));
  // the campus bicycle, wheels and all
  const bike = sheet(0.34, 0.33, 0, 0.12, 0.45, ({ cut, ink, line }) => {
    const [hub, rear, seat, bars] = [[172, 262], [78, 262], [132, 176], [236, 150]];
    for (const [col, w] of [[PAPER, 20], ['#d5483c', 10]]) {
      line(col, w, rear, seat, hub, rear);
      line(col, w, seat, [234, 172], hub);
      line(col, w, [262, 262], bars, [262, 140]);
    }
    line('#22272e', 12, [112, 172], [150, 172]);
    // the rider, late for class
    for (const [col, w] of [[PAPER, 34], ['#33507e', 22]]) line(col, w, [134, 162], [190, 196], [176, 262]);
    for (const [col, w] of [[PAPER, 44], ['#ef9f3a', 32]]) line(col, w, [138, 150], [172, 92]);
    for (const [col, w] of [[PAPER, 24], ['#a9714b', 12]]) line(col, w, [174, 102], [214, 138], [250, 140]);
    cut('#a9714b', disc(188, 52, 25));
    cut('#1d1512', disc(158, 58, 13));
    cut('#2a4f8c', (c) => c.arc(186, 46, 29, Math.PI, 0));
    ink('#22272e', disc(172, 262, 9));
  });
  const wheels = [-0.092, 0.092].map((x) => {
    const map = canvasTex(140, 140, (c) => {
      const { line } = shapes(c);
      for (const [col, w] of [[PAPER, 17], ['#1f242b', 9]]) {
        c.strokeStyle = col;
        c.lineWidth = w;
        c.beginPath();
        c.arc(70, 70, 56, 0, 7);
        c.stroke();
      }
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 4;
        line('#8d98a4', 5, [70 - Math.cos(a) * 52, 70 - Math.sin(a) * 52], [70 + Math.cos(a) * 52, 70 + Math.sin(a) * 52]);
      }
    });
    return mesh(new THREE.PlaneGeometry(0.14, 0.14), paper(map), x, 0.068, 0.004, bike.hinge);
  });
  const meadow = sheet(0.98, 0.09, 0, 0.23, 0.55, ({ cut, ink }) => {
    const r = rng(8);
    cut('#5e9a45', (c) => {
      c.moveTo(6, 90);
      c.lineTo(6, 44);
      for (let x = 6; x < 970; x += 22) {
        c.lineTo(x + 8, 18 + r() * 22);
        c.lineTo(x + 20, 46);
      }
      c.lineTo(974, 90);
    });
    for (let i = 0; i < 16; i++) ink(i % 2 ? '#f7d560' : '#ffffff', disc(40 + r() * 900, 56 + r() * 24, 6));
  });
  meadow.hinge.renderOrder = 1;
  const cow = sheet(0.32, 0.24, -0.31, 0.185, 0.5, ({ cut, ink, line }) => {
    for (const x of [78, 112, 196, 228]) cut('#f7f2e8', block(x, 150, 20, 86));
    for (const x of [78, 112, 196, 228]) ink('#2a2320', block(x, 222, 20, 14));
    cut('#f7f2e8', (c) => c.roundRect(60, 72, 200, 100, 40));
    for (const [x, y, a, b] of [[112, 104, 34, 24], [186, 134, 30, 22], [226, 96, 20, 16]]) ink('#2a2320', (c) => c.ellipse(x, y, a, b, 0.3, 0, 7));
    line(PAPER, 14, [258, 92], [286, 120], [282, 160]);
    line('#2a2320', 6, [258, 92], [286, 120], [282, 160]);
  });
  const head = sheet(0.13, 0.13, -0.115, 0.004, 0, ({ cut, ink }) => {
    cut('#2a2320', (c) => c.ellipse(24, 48, 18, 10, 0.4, 0, 7));
    cut('#2a2320', (c) => c.ellipse(106, 48, 18, 10, -0.4, 0, 7));
    cut('#f7f2e8', (c) => c.roundRect(34, 20, 62, 90, 26));
    cut('#eda9a0', (c) => c.ellipse(65, 98, 32, 20, 0, 0, 7));
    for (const x of [52, 78]) ink('#2a2320', disc(x, 52, 6));
    for (const x of [55, 75]) ink('#8d5148', disc(x, 98, 4));
  }, cow.hinge);
  head.hinge.position.y = 0.085;
  const c = new THREE.Color();
  return {
    root,
    stand,
    update(t) {
      // across and back again, turning at the edges of the page
      const lap = (t * 0.075) % 1;
      const out = lap < 0.5;
      const x = out ? -0.34 + lap * 2 * 0.68 : 0.34 - (lap - 0.5) * 2 * 0.68;
      bike.hinge.position.x = x;
      bike.hinge.position.y = Math.abs(Math.sin(t * 5)) * 0.003;
      bike.hinge.rotation.y = out ? Math.PI * (1 - smooth(0, 0.03, lap)) : Math.PI * smooth(0.5, 0.53, lap);
      wheels.forEach((w) => (w.rotation.z = -t * 3.2));
      head.hinge.rotation.z = Math.sin(t * 1.1) * 0.12;
      head.hinge.position.y = 0.085 - 0.03 * smooth(0.4, 0.9, Math.sin(t * 0.5));
      shackle.hinge.position.y = 0.155 + 0.014 * smooth(0.94, 1, Math.sin(t * 0.9));
      lights.forEach((l, i) => l.material.color.copy(c.set(Math.sin(t * (2 + (i % 5) * 0.7) + i * 2) > 0 ? '#62f0b0' : '#1d5a48')));
    },
  };
}

export const POPUPS = { signals, davis };
