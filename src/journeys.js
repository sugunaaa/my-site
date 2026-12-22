import * as THREE from 'three';
import { clamp01, smooth } from './world/helpers.js';
import { LIFT_X } from './world/elevator.js';
import { FREEZER_X } from './world/freezer.js';
import { TILL_TIME, CART_REACH } from './world/till.js';

/*
 * Every walk in the game. A journey runs from one place to another and is made of legs:
 * out of a room to the cart, push the cart to the next stop, park it, go in. Each leg describes
 * itself as plain functions of its own clock, so skipping is just jumping to the end.
 *
 *   walks  paths on foot, with start and finish times; `pushing` ones take the cart along
 *   park   where the cart stands whenever she isn't pushing it
 *   push   when her hands are on the cart, 0 to 1; till counts seconds at the checkout
 *   hands  things her right hand reaches for
 *   cam    [time, x, y, z, lookX, lookY, lookZ], plus 'cut' to jump to a new shot
 *   secret, staff, landing, entrance, curtain, shelf, milkDoor   how far each door is open, 0 to 1
 *   milk, flip, take   seconds since the cow, the turning carton, and the picking up began
 *   see    which parts of the world are drawn
 */
const path = (...pts) => new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
const heading = ([x, z], [x1, z1]) => Math.atan2(x1 - x, z1 - z);
const pace = (s) => s * 0.7 + smooth(0, 1, s) * 0.3;

// where people stop
const STREET = [0, 10.6];
const COOLER = [1.2, -5.5];
const STAFF = [-8.42, -6.4];
const DESK = [1.25, -13.45];
const CALL = [-6.62, -9.62];
const CAB = [-8.5, -12.32];
const CHILL = [FREEZER_X, -5.7]; // in front of the freezer curtain
export const COLD = [FREEZER_X - 0.42, -8.75]; // inside, looking down the aisle
const NICHE = [8.2, 0]; // facing the wall of cereal, aisle 7½
export const NOOK = [11, 0.02]; // in the library, between the two books
const MILK = [-4.0, -5.5]; // at the milk fridge
const GRAB = [1.3, 1.6]; // at the front of the middle aisle, facing the street
const LANE = [-3.8, 4.3]; // beside the billing counter
const DOORS = 8; // how deep the front doors are

const STREETWARD = 0; // facing the front windows
const EAST = Math.PI / 2; // facing the right-hand wall
const AWAY = Math.PI; // facing the back of the store
const FACE = {
  cooler: heading(COOLER, [1.42, -5.93]),
  staff: heading(STAFF, [-8.2, -6.78]),
  desk: heading(DESK, [3.1, -14.5]),
  milk: heading(MILK, [-3.78, -5.93]),
};

// Where she stands when the cart is parked. `rest` is the way she turns to read the list.
const parked = ([x, z], a) => ({ x: x + Math.sin(a) * CART_REACH, z: z + Math.cos(a) * CART_REACH, a });
const node = (at, a, rest, cam) => ({ at, a, rest, cam, cart: parked(at, a) });
const NODES = {
  front: node([0, 0.6], AWAY, AWAY, [0.1, 1.85, 4.5, 0.05, 1.28, -3]),
  cooler: node([0.2, -4.35], AWAY, 0.3, [0.85, 1.72, -1.3, 0.8, 1.2, -5.3]),
  left: node([-5.1, -4.35], AWAY, 0.3, [-4.5, 1.72, -1.2, -4.5, 1.2, -5.3]), // for the elevator and the milk
  freezer: node([5.7, -4.35], AWAY, 0.3, [6.75, 1.72, -1.95, 6.15, 1.2, -5.3]),
  boxes: node([7.1, -3.3], AWAY, -1.15, [4.3, 1.72, -2.75, 7.3, 1.15, -3.75]),
  till: node(LANE, STREETWARD, -EAST, null),
  grab: node(GRAB, STREETWARD, STREETWARD, null),
};
const START = [1.1, 3.4];
const HOME = parked(START, AWAY); // where the cart waits for the next customer

function walk(from, to, a0, a1, ...pts) {
  const curve = path(...pts);
  const length = curve.getLength();
  return {
    curve, from, to, a0, a1, length,
    uIn: Math.min(0.35, 1.2 / length),
    uOut: 1 - Math.min(0.35, 1.2 / length),
    at: (t) => pace(clamp01((t - from) / (to - from))),
    // the moment she first gets to a given depth in the building (or, along x, distance from its middle)
    reaches(goal, axis = 'z') {
      const side = Math.sign(goal - pts[0][axis === 'z' ? 1 : 0]);
      for (let t = from; t < to; t += 0.02) if ((curve.getPointAt(this.at(t))[axis] - goal) * side >= 0) return t;
      return to;
    },
  };
}
// a camera row that keeps her in frame, looking slightly ahead of her
const follow = (w, t, x, y, z, ahead = 0.25) => {
  const p = w.curve.getPointAt(w.at(Math.min(w.to, t + ahead)));
  return [t, x, y, z, p.x, 1.15, p.z];
};
const shop = () => ({ store: true });
const both = () => ({ store: true, freezer: true });
const fromList = (t) => 1 - smooth(0, 0.5, t); // folding the list away
const CAM_NICHE = [6.85, 1.68, -1.9, 8.8, 1.28, 0.2];
export const CAM_NOOK = [9.5, 1.74, 0.3, 12.8, 1.3, -0.02];
const CAM_BILL = [-7.15, 1.68, 5.35, -4.6, 1.1, 5.3]; // from behind the counter, where a cashier would be
export const CAM_COLD = [FREEZER_X + 0.1, 1.68, -7.15, FREEZER_X + 0.1, 1.42, -12.2];
const CAM_CAB = [-7.5, 1.55, -10.5, LIFT_X, 1.55, -13];
const CAM_STREET = [0, 1.75, 18.2, 0, 1.75, 8];
const legs = {};

// ---- pushing the cart from one stop to another
const HEAD = 1.0; // room to swing the cart round when setting off, and again when parking
function between(from, to) {
  const [[ax, az], [bx, bz]] = [NODES[from].at, NODES[to].at];
  if (from === 'till') return [[-2.9, 3.75], [-1.5, 3.3], [-0.25, 1.9], ...(to === 'grab' ? [] : [[0, 0.2]]), ...between('front', to)];
  if (to === 'grab') {
    if (from === 'front') return [[0.05, -0.5], [0.65, -1.15], [1.25, -0.5]]; // about turn
    const side = Math.sign(1.25 - ax);
    const across = Math.abs(1.25 - ax) > 2.5 ? [[ax + side * HEAD, az + 0.45], [1.25 - side * 1.7, -3.7]] : [[ax + 0.45, az + 0.45]];
    return [...across, [1.25, -2.5], [1.25, -0.6]];
  }
  const side = Math.sign(bx - ax);
  if (from === 'front') return Math.abs(bx) < 1 ? [[0, -1.5], [bx * 0.7, -3]] : [[0, -1.5], [side * 0.7, -3.2], [side * 1.9, -3.85], [bx - side * HEAD, bz + 0.42]];
  if (Math.abs(bx - ax) < 2.5) return [[(ax + bx) / 2, Math.max(az, bz) + 0.12]];
  return [[ax + side * HEAD, az + 0.42], [bx - side * HEAD, bz + 0.42]];
}
// The camera goes ahead of the cart along the coolers, and down the middle aisle behind or in front of her.
function escort(w, side, t0) {
  const rows = [];
  let last = null;
  for (let t = t0; ; t = Math.min(w.to, t + 0.8)) {
    const p = w.curve.getPointAt(w.at(t));
    const zone = p.z < -2.7 && Math.abs(side) ? 'coolers' : 'aisle';
    const row = zone === 'coolers'
      ? [t, Math.max(-8.2, Math.min(8.3, p.x + side * 3.1)), 1.72, side > 0 && p.x > 4.8 ? -1.6 : -2.65, // back into the last aisle where there is room
         p.x + side * 0.45, 1.02, p.z - 0.1]
      : p.z > 2.2 ? [t, -0.2, 1.76, 6.7, p.x, 1.1, p.z] : [t, 0.15, 1.74, p.z + 3.6, p.x * 0.8, 1.12, p.z - 0.4];
    if (zone !== last) row.push('cut');
    rows.push(row);
    last = zone;
    if (t >= w.to) return rows;
  }
}
const slide = (at, a0, a1, from, to) => walk(from, to, a0, a1, [at[0] - 0.05, at[1]], [at[0], at[1] + 0.015], [at[0] + 0.05, at[1]]);
function push(from, to, { stopped, keep }) {
  const [a, b] = [NODES[from], NODES[to]];
  const pts = [a.at, ...between(from, to), b.at];
  const go = stopped ? 1.0 : 0.35;
  const seconds = path(...pts).getLength() / 1.95;
  const w = { ...walk(go, go + seconds, a.a, b.a, ...pts), pushing: true };
  const side = to === 'grab' ? Math.sign(1.25 - a.at[0]) : Math.sign(b.at[0] - (from === 'till' ? 0 : a.at[0]));
  const lead = escort(w, from === 'front' && to === 'cooler' ? 0 : side, stopped ? go : 0);
  const still = stopped && a.cam ? [[0, ...a.cam], [go - 0.02, ...a.cam]] : [];
  if (from === 'front') lead[0].splice(7); // keeps rolling from behind her
  return {
    length: w.to + (keep ? 0 : 0.3),
    walks: stopped && a.rest !== a.a ? [slide(a.at, a.rest, a.a, 0, 0.6), w] : [w],
    park: a.cart,
    push: (t) => smooth(go - 0.4, go, t) * (keep ? 1 : 1 - smooth(w.to - 0.05, w.to + 0.35, t)),
    read: stopped && from !== 'till' ? fromList : undefined,
    see: from === 'freezer' ? (t) => ({ store: true, freezer: t < (stopped ? go : 0.01) }) : shop,
    cam: [...still, ...(still.length || from !== 'till' ? lead : [[0, ...lead[0].slice(1)], ...lead.slice(1)])],
  };
}

// ---- from the parked cart to each door
const approach = (at, a1, spot, seconds, pts, cam, see = shop) => (stopped) => ({
  length: seconds,
  walks: [walk(0, seconds, stopped ? NODES[at].rest : NODES[at].a, a1, NODES[at].at, ...pts, spot)],
  park: NODES[at].cart,
  read: stopped ? fromList : undefined,
  see,
  cam: cam.map((row, i) => (i ? row : [...row, 'cut'])),
});
const APPROACH = {
  whoami: approach('cooler', FACE.cooler, COOLER, 1.2, [[0.8, -4.4]], [[0, -1.1, 1.7, -2.1, 0.9, 1.2, -5.4]]),
  experience: approach('left', FACE.staff, STAFF, 2.2, [[-6.0, -4.4], [-7.6, -5.2]], [[0, -4.3, 1.68, -2.6, -6.5, 1.25, -5.4], [1.8, -5.9, 1.65, -3.4, -8.0, 1.25, -6.6]]),
  projects: approach('freezer', AWAY, CHILL, 1.6, [[6.6, -4.4], [7.5, -4.8]], [[0, 6.6, 1.7, -2.4, 7.1, 1.2, -5.2]], both),
  education: approach('boxes', EAST, NICHE, 2.1, [[7.35, -2.5], [7.7, -1.2]], [[0, 5.3, 1.7, -3.2, 7.5, 1.2, -2.4], [1.1, 6.5, 1.7, -3.1, 7.9, 1.2, -1.0], [2.1, ...CAM_NICHE]]),
  milk: approach('left', FACE.milk, MILK, 1.1, [[-4.65, -4.55]], [[0, -2.9, 1.7, -2.5, -4.1, 1.25, -5.5]]),
};

// ---- through the strip curtain
legs.enterFreezer = {
  length: 4,
  walks: [walk(0, 3.1, AWAY, AWAY, CHILL, [FREEZER_X, -6.9], [FREEZER_X - 0.1, -7.8], COLD)],
  // the strips fall shut behind her before the camera follows
  curtain: (t) => smooth(0.15, 0.85, t) * (1 - smooth(1.7, 2.6, t)),
  mood: (t) => 0.75 * smooth(0.6, 2.8, t),
  see: (t) => ({ store: t < 3.5, freezer: true }),
  cam: [
    [0.3, 7.55, 1.66, -3.4, FREEZER_X, 1.35, -7.5],
    [1.7, FREEZER_X, 1.64, -5.0, FREEZER_X, 1.4, -9.5],
    [2.7, FREEZER_X + 0.05, 1.65, -6.1, FREEZER_X + 0.05, 1.41, -11],
    [3.4, FREEZER_X + 0.08, 1.66, -7.0, FREEZER_X + 0.08, 1.42, -12],
    [4, ...CAM_COLD],
  ],
};
function leaveFreezer(to, seconds, a1, pts, cam, extra = {}) {
  const w = walk(0.1, seconds, AWAY, a1, COLD, [FREEZER_X - 0.1, -7.9], [FREEZER_X, -6.9], [FREEZER_X - 0.1, -5.9], ...pts, to);
  const cut = w.reaches(-7.7);
  const out = w.reaches(-6.8);
  return {
    length: seconds,
    walks: [w],
    curtain: (t) => -smooth(out - 0.75, out - 0.15, t) * (1 - smooth(out + 0.25, out + 1.1, t)),
    mood: (t) => (t < cut ? 0.75 : 0),
    see: (t) => ({ store: true, freezer: t < out + 2 }),
    cam: [
      [0, FREEZER_X + 0.7, 1.7, -11.4, FREEZER_X - 0.2, 1.25, -8.2, 'cut'],
      [cut - 0.02, FREEZER_X + 0.6, 1.7, -11.0, FREEZER_X - 0.1, 1.25, -7.4],
      [cut, 7.0, 1.7, -2.6, FREEZER_X, 1.25, -6.8, 'cut'],
      [out + 0.4, 7.0, 1.7, -2.7, FREEZER_X - 0.2, 1.25, -5.8],
      ...cam(w),
    ],
    ...extra,
    ...(extra.see && { see: (t) => extra.see(t, cut) }),
  };
}

// she presses one box and the rest get out of the way
legs.openShelf = {
  length: 5.2,
  walks: [walk(1.75, 4.2, EAST, EAST, NICHE, [9.2, 0], NOOK)],
  hands: [{ on: 'shelf', from: -0.3, held: 0.2, let: 0.45, to: 1.0, press: true }],
  shelf: (t) => clamp01((t - 0.35) / 1.7) * (1 - smooth(4.3, 5.1, t)),
  mood: (t) => smooth(1.2, 3.6, t),
  see: (t) => ({ store: t < 4.2, library: true }),
  cam: [
    [0.2, ...CAM_NICHE],
    [1.7, 6.95, 1.66, -0.95, 9.6, 1.32, 0.05],
    [2.9, 7.7, 1.66, -0.06, 11.4, 1.34, 0.05],
    [4.0, 9.1, 1.68, 0.1, 12.6, 1.3, 0.1],
    [5.2, ...CAM_NOOK],
  ],
};
function leaveLibrary(to, seconds, a1, pts, cam, extra = {}) {
  const w = walk(0.1, seconds, EAST, a1, NOOK, [10.2, 0.05], [9.2, 0], [8.3, -0.05], ...pts, to);
  const cut = w.reaches(9.5, 'x');
  const out = w.reaches(9.0, 'x');
  return {
    length: seconds,
    walks: [w],
    shelf: (t) => clamp01((t - out + 1.5) / 1.4) * (1 - smooth(out + 0.8, out + 1.9, t)),
    mood: (t) => (t < cut ? 1 : 0),
    see: (t) => ({ store: true, library: t < out + 2 }),
    cam: [
      [0, 12.0, 1.72, 0.75, 9.6, 1.3, -0.05, 'cut'],
      [cut - 0.02, 11.7, 1.72, 0.65, 9.0, 1.3, 0],
      ...cam(w, cut),
    ],
    ...extra,
  };
}

// ---- through the pink cooler door and down the passage to Suguna
legs.meetSuguna = {
  length: 6.2,
  walks: [walk(1.4, 4.9, FACE.cooler, FACE.desk, COOLER, [1.72, -6.3], [1.95, -8], [1.95, -10.5], DESK)],
  hands: [{ on: 'cooler', from: -0.45, held: 0.1, let: 0.55, to: 1.15 }],
  secret: (t) => smooth(0.15, 1.55, t),
  mood: (t) => smooth(0.5, 2.5, t),
  turn: (t) => smooth(4.5, 5.8, t),
  see: (t) => ({ store: t < 4.3, secret: true }),
  cam: [
    [0, -0.55, 1.62, -2.5, 1.7, 1.35, -6.6],
    [1.4, 0.7, 1.62, -3.0, 1.95, 1.6, -9],
    [2.4, 1.68, 1.68, -5.1, 1.95, 1.65, -10],
    [3.5, 1.95, 1.68, -8.0, 2.05, 1.5, -13],
    [4.5, 2.3, 1.6, -10.4, 2.4, 1.2, -15],
    [6.2, 2.95, 1.4, -12.3, 2.86, 0.78, -14.9],
  ],
};

// ---- staff door, lobby, call button, then the elevator
const toCall = walk(1.3, 3.2, FACE.staff, AWAY, STAFF, [-7.95, -6.85], [-7.5, -7.9], CALL);
const toCab = walk(5.5, 7.5, AWAY, AWAY, CALL, [-7.35, -9.75], [-7.6, -10.9], CAB);
legs.takeElevator = {
  length: 8.1,
  walks: [toCall, toCab],
  hands: [
    { on: 'staff', from: -0.4, held: 0.1, let: 0.55, to: 1.15 },
    { on: 'call', from: 3.0, held: 3.45, let: 3.7, to: 4.2, press: true },
  ],
  staff: (t) => smooth(0.15, 1.5, t),
  landing: (t) => smooth(4.8, 5.7, t),
  // the car comes down to meet her once she has pressed the button
  lobby: (t) => ({ lit: t > 3.45 && t < 4.9, floor: 2 - Math.floor(clamp01((t - 3.5) / 1.1) * 2) }),
  mood: (t) => 0.55 * smooth(0.8, 2.6, t) + 0.45 * smooth(6.2, 7.8, t),
  see: (t) => ({ store: t < 4, lift: true }),
  cam: [
    [0.4, -6.6, 1.62, -4.1, -8.1, 1.3, -7],
    [1.7, -7.65, 1.65, -5.3, -7.7, 1.35, -8.5],
    [2.8, -7.85, 1.65, -7.0, -7.0, 1.3, -10.2],
    [3.9, -8.15, 1.6, -7.5, -6.95, 1.3, -10.2],
    [5.4, -7.95, 1.6, -7.6, -7.3, 1.32, -10.5],
    [6.8, -7.55, 1.58, -9.0, -7.6, 1.4, -12],
    [8.1, ...CAM_CAB],
  ],
};

// ---- leaving Suguna's room
function leaveRoom(to, seconds, a1, pts, cam, extra = {}) {
  const w = walk(0.1, seconds, FACE.desk, a1, DESK, [1.9, -11.6], [1.95, -10.5], [1.95, -8], [1.75, -6.3], ...pts, to);
  const cut = w.reaches(-9.2);
  const out = w.reaches(-6.4);
  return {
    length: seconds,
    walks: [w],
    // seen from the store, the door is shut until she pushes it from behind
    secret: (t) => (t < cut ? 1 : smooth(out - 0.95, out - 0.25, t) * (1 - smooth(out + 0.8, out + 1.7, t))),
    mood: (t) => (t < cut ? 1 : 0),
    turn: (t) => 1 - smooth(0.3, 1.6, t),
    see: (t) => (t < cut ? { secret: true } : { store: true, secret: t < out + 1.8 }),
    cam: [
      [0, 0.2, 1.8, -15.0, 2.15, 1.0, -12.9, 'cut'],
      [cut - 0.02, 0.5, 1.75, -14.7, 2.2, 1.1, -11.4],
      [cut, -0.5, 1.7, -2.1, 1.9, 1.3, -6.4, 'cut'],
      [out + 0.5, -0.8, 1.7, -2.2, 1.0, 1.25, -5.8],
      ...cam(w),
    ],
    ...extra,
    ...(extra.see && { see: (t) => extra.see(t, cut) }),
  };
}

// ---- leaving the elevator: out through the lobby and back into the store
function leaveLift(to, seconds, a1, pts, cam, extra = {}) {
  const w = walk(0.5, seconds, AWAY, a1, CAB, [-7.65, -11.5], [-7.5, -10.3], [-7.7, -8.6], [-7.82, -6.9], [-7.75, -6.0], ...pts, to);
  const cut = w.reaches(-8.3);
  const out = w.reaches(-6.9);
  return {
    length: seconds,
    walks: [w],
    landing: (t) => smooth(0, 0.8, t),
    staff: (t) => (t < cut ? 0 : smooth(out - 0.75, out - 0.1, t) * (1 - smooth(out + 0.9, out + 1.9, t))),
    lobby: () => ({ lit: false, floor: 0 }),
    mood: (t) => (t < cut ? 0.55 : 0),
    see: (t) => (t < cut ? { lift: true } : { store: true, lift: t < out + 2 }),
    cam: [
      [0, -6.1, 1.65, -7.6, -7.55, 1.3, -10.4, 'cut'],
      [cut - 0.02, -6.1, 1.65, -7.45, -7.55, 1.3, -9.4],
      [cut, -5.0, 1.7, -3.3, -7.8, 1.25, -6.9, 'cut'],
      [out + 0.5, -4.9, 1.7, -3.0, -7.4, 1.25, -6.0],
      ...cam(w),
    ],
    ...extra,
    ...(extra.see && { see: (t) => extra.see(t, cut) }),
  };
}

// Out of each room to the cart. She either stops there and reads the list, or takes the cart and goes.
const OUT = {
  whoami: ['cooler', leaveRoom, 4.7, [[1.35, -5.1], [0.8, -4.05]]],
  experience: ['left', leaveLift, 5.3, [[-6.5, -4.75], [-5.7, -4.0]]],
  projects: ['freezer', leaveFreezer, 4.4, [[6.9, -4.6], [6.25, -4.0]]],
  education: ['boxes', leaveLibrary, 4.6, [[7.75, -1.0], [7.45, -2.4]]],
};
for (const [room, [at, leave, seconds, pts]] of Object.entries(OUT)) {
  const n = NODES[at];
  const shot = room === 'education' ? (w, cut) => [[cut, 6.2, 1.72, -3.5, 8.6, 1.28, -0.1, 'cut'], [cut + 1.5, 5.6, 1.72, -3.2, 7.7, 1.2, -1.9]] : () => [];
  const see = room === 'projects' ? { see: both } : {};
  legs[`${room}Out`] = { ...leave(n.at, seconds, n.a, pts, (w, cut) => [...shot(w, cut), [seconds, ...n.cam]], see), park: n.cart };
  legs[`${room}Stop`] = { ...leave(n.at, seconds, n.rest, pts, (w, cut) => [...shot(w, cut), [seconds + 0.6, ...n.cam]], { ...see, length: seconds + 0.9, read: (t) => smooth(seconds - 0.1, seconds + 0.7, t) }), park: n.cart };
}

// ---- the milk fridge: the door swings open, and then something is not right
const OPENED = 1.7;
const standing = (at, a) => [walk(98, 99, a, a, at, [at[0] + 0.1, at[1]])];
const CAM_COW = [-3.2, 1.57, -4.7, -3.22, 1.46, -6.5];
const CAM_CARTON = [-3.4, 1.5, -4.76, -3.41, 1.4, -5.6];
legs.openMilk = {
  length: OPENED + 7.6,
  walks: standing(MILK, FACE.milk),
  hands: [{ on: 'milk', from: -0.45, held: 0.1, let: 0.55, to: 1.15 }],
  milkDoor: (t) => smooth(0.15, 1.5, t),
  milk: (t) => t - OPENED,
  see: shop,
  cam: [[0.2, -2.75, 1.62, -3.1, -3.55, 1.3, -6], [OPENED, -3.2, 1.6, -3.7, -3.3, 1.42, -6.5], [OPENED + 2.4, -3.2, 1.58, -4.1, -3.25, 1.45, -6.5], [OPENED + 4, ...CAM_COW]],
};
// the carton floats over and turns its back
legs.flipCarton = {
  length: 2.5,
  walks: standing(MILK, FACE.milk),
  park: NODES.left.cart,
  milkDoor: () => 1,
  milk: () => 99,
  flip: (t) => t,
  see: shop,
  cam: [[0, ...CAM_COW], [1.7, ...CAM_CARTON]],
};
// then she takes it, and puts it in the cart. The game times her hand by TAKE.
export const TAKE = { reach: 0.65, pull: 1.15, over: 2.95, drop: 3.4, done: 3.75 };
function takeCarton(flipped, stops) {
  const { at, a, rest, cam, cart } = NODES.left;
  return {
    length: stops ? 5.3 : TAKE.done + 0.35,
    walks: [walk(1.15, 2.9, FACE.milk, a, MILK, [-4.25, -4.85], [-4.7, -4.12], at), ...(stops ? [slide(at, a, rest, 4.0, 4.7)] : [])],
    park: cart,
    milkDoor: (t) => 1 - smooth(1.4, 2.6, t),
    milk: () => 99,
    flip: (t) => (flipped ? 99 : t * 3),
    take: (t) => t,
    read: stops ? (t) => smooth(4.5, 5.2, t) : undefined,
    see: shop,
    cam: [
      [0, ...(flipped ? CAM_CARTON : CAM_COW)],
      [1.2, -3.3, 1.62, -4.1, -3.7, 1.35, -5.7],
      [1.25, -2.85, 1.72, -3.5, -4.55, 1.05, -5.0, 'cut'],
      [3.7, -3.2, 1.75, -3.75, -5.0, 0.92, -4.8],
      ...(stops ? [[5.2, ...cam]] : []),
    ],
  };
}
legs.milkOut = takeCarton(false, false);
legs.milkStop = takeCarton(false, true);
legs.flipOut = takeCarton(true, false);
legs.flipStop = takeCarton(true, true);

// ---- the opening: across the car park, in, and straight to the cart
legs.outside = { length: 0, walks: [walk(1, 2, AWAY, AWAY, STREET, START)], park: HOME, see: () => ({ store: true, outdoors: true }), cam: [[0, ...CAM_STREET]] };
legs.enter = {
  length: 6.7,
  walks: [walk(0, 3.4, AWAY, AWAY, STREET, [0, 8], [0.5, 5.4], START), { ...walk(3.9, 5.7, AWAY, AWAY, START, [0.8, 2.3], [0.15, 1.5], NODES.front.at), pushing: true }],
  park: HOME,
  push: (t) => smooth(3.4, 3.9, t) * (1 - smooth(5.7, 6.1, t)),
  entrance: (t) => smooth(0, 0.8, t) - smooth(2.3, 3.2, t),
  read: (t) => smooth(5.9, 6.6, t),
  see: () => ({ store: true, outdoors: true }),
  cam: [[0, ...CAM_STREET], [2, 0, 1.75, 12.2, 0.2, 1.6, 4], [3.6, 0.2, 1.8, 7.4, 0.7, 1.35, 0], [6.6, ...NODES.front.cam]],
};

// ---- the billing counter
const PUSHED = 4.7; // when the cart comes to rest
const SCAN = PUSHED + 0.25;
legs.checkout = {
  length: SCAN + TILL_TIME,
  walks: [
    { ...walk(0, PUSHED, STREETWARD, STREETWARD, GRAB, [1.15, 2.75], [0.2, 3.25], [-2.4, 3.1], [-3.45, 3.35], LANE), pushing: true },
    walk(PUSHED + 0.1, PUSHED + 0.8, STREETWARD, -EAST, LANE, [-3.78, 4.36], [-3.82, 4.42]),
  ],
  park: NODES.till.cart,
  push: (t) => 1 - smooth(PUSHED - 0.1, PUSHED + 0.4, t),
  till: (t) => t - SCAN,
  see: shop,
  get cam() {
    const [w] = this.walks;
    return [follow(w, 0, -0.2, 1.72, 5.4), follow(w, 1.4, -1.2, 1.7, 5.9, 0.5), follow(w, 2.7, -1.6, 1.68, 6.2, 0.5), [3.4, -7.0, 1.72, 4.9, -3.9, 1.05, 3.7, 'cut'], [SCAN, ...CAM_BILL]];
  },
};

// ---- out through the front doors, ending on the very picture the game opens with
function walkOut(from, pts) {
  const n = NODES[from];
  const [x, z] = [-0.3, STREET[1]];
  const way = [n.at, ...pts, [0, 6.6], [0, 8.6], [x, z]];
  const end = 0.1 + path(...way).getLength() / 2.05;
  const out = walk(0.1, end, n.rest, STREETWARD, ...way);
  const cut = out.reaches(4.6);
  const door = out.reaches(DOORS);
  return {
    length: end + 1.5,
    walks: [out, walk(end, end + 0.9, STREETWARD, AWAY, [x, z], [x / 2, z + 0.02], STREET)],
    // someone puts the cart back while nobody is looking
    park: (t) => (t < cut ? n.cart : HOME),
    read: from === 'front' ? fromList : undefined,
    entrance: (t) => smooth(door - 1.3, door - 0.5, t) - smooth(door + 0.7, door + 1.6, t),
    see: () => ({ store: true, outdoors: true }),
    cam: [
      ...(from === 'front' ? [[0, ...n.cam]] : [[...follow(out, 0, -0.5, 1.72, 6.6), 'cut']]),
      ...(cut > 0.6 ? [follow(out, cut - 0.02, -1.6, 1.74, 6.9)] : []),
      [cut, 1.5, 1.7, 13.6, 0, 1.35, 6, 'cut'],
      [end - 1.2, 0.9, 1.72, 15.6, 0, 1.45, 7.4],
      [end + 1.5, ...CAM_STREET],
    ],
  };
}
legs.out_front = walkOut('front', [[0.35, 1.9], [0.2, 4]]);
legs.out_grab = walkOut('grab', [[0.65, 1.9], [0.35, 3.3], [0.1, 5]]);
legs.out_till = walkOut('till', [[-3.3, 3.5], [-1.4, 3.3], [-0.2, 4.7]]);

function journey(...names) {
  let start = 0;
  let park;
  const parts = names.map((n) => {
    // the cart stays put until somebody moves it
    const part = { ...legs[n], start, park: legs[n].park ?? park };
    park = part.park;
    start += part.length;
    return part;
  });
  const shots = [];
  for (const p of parts) for (const [at, ...row] of p.cam) {
    const cut = row[6] === 'cut';
    if (cut || !shots.length) shots.push([]);
    shots.at(-1).push([p.start + at, ...row.slice(0, 6)]);
  }
  return { parts, shots, length: start };
}

// ---- every way of getting from one place to another: ROUTES[to][from]
const ROOMS = { whoami: ['cooler', 'meetSuguna'], experience: ['left', 'takeElevator'], projects: ['freezer', 'enterFreezer'], education: ['boxes', 'openShelf'], milk: ['left', 'openMilk'] };
// places she can set off from: [stop, already standing at the cart, how she gets to it]
const FROM = {
  enter: ['front', true], byCooler: ['cooler', true], byStaff: ['left', true], byFreezer: ['freezer', true], byLibrary: ['boxes', true], byMilk: ['left', true], contact: ['till', true],
  ...Object.fromEntries(Object.entries(ROOMS).map(([room, [at]]) => [room, [at, false, `${room}Out`]])),
  flip: ['left', false, 'flipOut'],
};
const add = (name, leg) => ((legs[name] ??= leg()), name);
const pushed = (at, to, stopped, keep = false) => add(`push_${at}_${to}_${stopped}_${keep}`, () => push(at, to, { stopped, keep }));
export const ROUTES = {
  title: { title: journey('outside'), leave: journey('outside') },
  enter: { title: journey('enter') },
  contact: {},
  leave: { enter: journey('out_front'), contact: journey('out_till') },
  flip: { milk: journey('flipCarton') },
  // back in the store, beside the cart, just outside each room
  byCooler: { whoami: journey('whoamiStop') },
  byStaff: { experience: journey('experienceStop') },
  byFreezer: { projects: journey('projectsStop') },
  byLibrary: { education: journey('educationStop') },
  byMilk: { milk: journey('milkStop'), flip: journey('flipStop') },
};
for (const [from, [at, stopped, out]] of Object.entries(FROM)) {
  const first = out ? [out] : [];
  for (const [room, [stop, inside]] of Object.entries(ROOMS)) {
    if (room === from) continue;
    const near = at === stop;
    const door = add(`to_${room}_${near && stopped}`, () => APPROACH[room](near && stopped));
    (ROUTES[room] ??= {})[from] = journey(...first, ...(near ? [] : [pushed(at, stop, stopped)]), door, inside);
  }
  ROUTES.contact[from] = from === 'contact' ? undefined : journey(...first, pushed(at, 'grab', stopped, true), 'checkout');
  ROUTES.leave[from] ??= journey(...first, pushed(at, 'grab', stopped), 'out_grab');
}
