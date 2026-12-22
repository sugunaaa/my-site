import * as THREE from 'three';
import { clamp01, smooth } from './world/helpers.js';
import { LIFT_X } from './world/elevator.js';
import { FREEZER_X } from './world/freezer.js';
import { TILL_TIME } from './world/till.js';

/*
 * Every walk in the game. A journey runs from one place to another and is made of legs
 * (cross the store, go through the cooler door...). Each leg describes itself as plain
 * functions of its own clock, so skipping is just jumping to the end.
 *
 *   walks  paths on foot, with start and finish times
 *   hands  things her right hand reaches for
 *   cam    [time, x, y, z, lookX, lookY, lookZ], plus 'cut' to jump to a new shot
 *   secret, staff, landing, entrance, curtain, shelf   how far each door is open, 0 to 1
 *   push   when her hands are on the cart, 0 to 1; till counts seconds at the checkout
 *   see    which parts of the world are drawn
 */
const path = (...pts) => new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
const heading = ([x, z], [x1, z1]) => Math.atan2(x1 - x, z1 - z);
const pace = (s) => s * 0.7 + smooth(0, 1, s) * 0.3;

// where people stop
const STREET = [0, 10.6];
const FRONT = [0, 0.6];
const COOLER = [1.2, -5.5];
const STAFF = [-8.42, -6.4];
const DESK = [1.25, -13.45];
const CALL = [-6.62, -9.62];
const CAB = [-8.5, -12.32];
const AISLE = [-5.9, -4.7]; // in the store, just outside the staff door
const DRINKS = [0.45, -4.6]; // in the store, just outside the pink cooler door

const CHILL = [FREEZER_X, -5.7]; // in front of the freezer curtain
export const COLD = [FREEZER_X - 0.42, -8.75]; // inside, looking down the aisle
const FROZEN = [6.95, -4.6]; // in the store, just outside the freezer
const NICHE = [8.2, 0]; // facing the wall of cereal, aisle 7½
export const NOOK = [11, 0.02]; // in the library, between the two books
const SHELF = [8.05, 0.8]; // in the store, just outside the library

const GRAB = [1.3, 1.6]; // at the handle of the cart, facing the street
const LANE = [-3.8, 4.3]; // beside the billing counter
const TILLSIDE = [-1.3, 3.5]; // in the store, on the way back from it

const STREETWARD = 0; // facing the front windows
const EAST = Math.PI / 2; // facing the right-hand wall
const AWAY = Math.PI; // facing the back of the store
const FACE = {
  cooler: heading(COOLER, [1.42, -5.93]),
  staff: heading(STAFF, [-8.2, -6.78]),
  desk: heading(DESK, [3.1, -14.5]),
  aisle: 0.55,
  drinks: 0.3,
  frozen: 0.3,
  shelf: Math.PI + 0.35,
  tillside: 0.3,
};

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
const store = () => ({ store: true });
const fromList = (t) => 1 - smooth(0, 0.5, t); // folding the list away
const CAM_FRONT = [0.1, 1.85, 4.5, 0.05, 1.28, -3];
const CAM_AISLE = [-4.3, 1.72, -1.7, -5.05, 1.2, -5.3];
const CAM_DRINKS = [1.0, 1.72, -1.3, 1.45, 1.2, -5.3];
const CAM_NICHE = [6.85, 1.68, -1.9, 8.8, 1.28, 0.2];
export const CAM_NOOK = [9.5, 1.74, 0.3, 12.8, 1.3, -0.02];
const CAM_SHELF = [7.6, 1.72, -2.5, 7.15, 1.2, 1.5];
const CAM_CART = [-0.35, 1.7, 4.5, 1.2, 1.02, 2.0];
const CAM_BILL = [-7.15, 1.68, 5.35, -4.6, 1.1, 5.3]; // from behind the counter, where a cashier would be
const CAM_TILLSIDE = [-0.85, 1.72, 6.9, -0.72, 1.2, 3.0];
const CAM_FROZEN = [7.5, 1.72, -1.3, 7.95, 1.2, -5.3];
export const CAM_COLD = [FREEZER_X + 0.1, 1.68, -7.15, FREEZER_X + 0.1, 1.42, -12.2];
const CAM_CAB = [-7.5, 1.55, -10.5, LIFT_X, 1.55, -13];

// ---- crossing the store
const legs = {
  frontToCooler: {
    length: 2.7,
    walks: [walk(0, 2.7, AWAY, FACE.cooler, FRONT, [0, -1], [0.2, -3], COOLER)],
    read: fromList,
    see: store,
    cam: [[0, ...CAM_FRONT], [1.4, -0.35, 1.75, 1.2, 0.6, 1.3, -5.5]],
  },
  aisleToCooler: {
    length: 3.5,
    walks: [walk(0, 3.5, FACE.aisle, FACE.cooler, AISLE, [-4.2, -4.3], [-1.2, -4.4], COOLER)],
    read: fromList,
    see: store,
    cam: [[0, ...CAM_AISLE], [1.7, -3.7, 1.7, -2.75, -2.6, 1.25, -5.0]],
  },
  frontToStaff: {
    length: 5.4,
    walks: [walk(0, 5.4, AWAY, FACE.staff, FRONT, [0, -1.8], [-1.5, -3.9], [-5.2, -4.4], [-7.7, -5.2], STAFF)],
    read: fromList,
    see: store,
    cam: [[0, ...CAM_FRONT], [1.4, 0.15, 1.75, 1.3, -1.2, 1.3, -4.5], [3.0, -0.8, 1.7, -2.0, -5.0, 1.3, -5.2], [4.5, -4.2, 1.66, -3.3, -7.9, 1.3, -6.4]],
  },
  drinksToCooler: {
    length: 1.2,
    walks: [walk(0, 1.2, FACE.drinks, FACE.cooler, DRINKS, [0.7, -4.95], COOLER)],
    read: fromList,
    see: store,
    cam: [[0, ...CAM_DRINKS]],
  },
  drinksToStaff: {
    length: 4.6,
    walks: [walk(0, 4.6, FACE.drinks, FACE.staff, DRINKS, [-1.5, -4.9], [-5.2, -4.8], [-7.7, -5.3], STAFF)],
    read: fromList,
    see: store,
    get cam() {
      const [w] = this.walks;
      return [[0, ...CAM_DRINKS], follow(w, 1.5, -0.7, 1.7, -2.0), follow(w, 2.6, -2.8, 1.68, -2.55), follow(w, 3.7, -4.9, 1.66, -3.0)];
    },
  },
  aisleToStaff: {
    length: 1.8,
    walks: [walk(0, 1.8, FACE.aisle, FACE.staff, AISLE, [-7.3, -4.9], STAFF)],
    read: fromList,
    see: store,
    cam: [[0, ...CAM_AISLE]],
  },
};

// ---- to and from the freezer, back right
const both = () => ({ store: true, freezer: true });
const soon = (at) => (t) => ({ store: true, freezer: t > at });
// the last stretch is the same whichever way she came
const toCurtain = (w, ...at) => at.map((t, i) => follow(w, t, [0.9, 3.2, 5.2, 6.7][i + 4 - at.length], 1.68, [-2.35, -2.6, -2.7, -2.9][i + 4 - at.length]));
legs.frontToFreezer = {
  length: 5.2,
  walks: [walk(0, 5.2, AWAY, AWAY, FRONT, [0, -1.8], [1.5, -3.9], [5.2, -4.5], [7.2, -4.75], CHILL)],
  read: fromList,
  see: soon(1),
  get cam() {
    return [[0, ...CAM_FRONT], [1.4, -0.15, 1.75, 1.3, 1.2, 1.3, -4.5], ...toCurtain(this.walks[0], 2.5, 3.3, 4.0, 4.7)];
  },
};
legs.drinksToFreezer = {
  length: 4.5,
  walks: [walk(0, 4.5, FACE.drinks, AWAY, DRINKS, [2.2, -4.75], [5.2, -4.6], [7.2, -4.75], CHILL)],
  read: fromList,
  see: soon(1),
  get cam() {
    return [[0, ...CAM_DRINKS], ...toCurtain(this.walks[0], 1.9, 2.9, 3.9)];
  },
};
legs.aisleToFreezer = {
  length: 7,
  walks: [walk(0, 7, FACE.aisle, AWAY, AISLE, [-4.2, -4.4], [0, -4.5], [5.2, -4.6], [7.2, -4.75], CHILL)],
  read: fromList,
  see: soon(3),
  get cam() {
    const [w] = this.walks;
    return [[0, ...CAM_AISLE], follow(w, 2, -3.2, 1.7, -2.2), ...toCurtain(w, 3.4, 4.5, 5.5, 6.4)];
  },
};
legs.frozenToFreezer = {
  length: 1.3,
  walks: [walk(0, 1.3, FACE.frozen, AWAY, FROZEN, [7.5, -4.9], CHILL)],
  read: fromList,
  see: both,
  cam: [[0, ...CAM_FROZEN]],
};
legs.frozenToCooler = {
  length: 4.2,
  walks: [walk(0, 4.2, FACE.frozen, FACE.cooler, FROZEN, [5.2, -4.4], [2.4, -4.4], COOLER)],
  read: fromList,
  see: (t) => ({ store: true, freezer: t < 1.6 }),
  get cam() {
    const [w] = this.walks;
    return [[0, ...CAM_FROZEN], follow(w, 0.8, 7.1, 1.71, -2.6), follow(w, 1.6, 5.5, 1.7, -2.8), follow(w, 2.8, 2.6, 1.68, -2.2)];
  },
};
legs.frozenToStaff = {
  length: 7.2,
  walks: [walk(0, 7.2, FACE.frozen, FACE.staff, FROZEN, [5.2, -4.4], [0, -4.5], [-5.2, -4.7], [-7.7, -5.3], STAFF)],
  read: fromList,
  see: (t) => ({ store: true, freezer: t < 1.6 }),
  get cam() {
    const [w] = this.walks;
    return [[0, ...CAM_FROZEN], follow(w, 0.8, 7.1, 1.71, -2.6), follow(w, 1.6, 5.5, 1.7, -2.8), follow(w, 3.2, 1.4, 1.7, -2.0), follow(w, 4.7, -2.4, 1.68, -2.4), follow(w, 6.2, -4.9, 1.66, -3.0)];
  },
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
legs.freezerToFrozen = leaveFreezer(FROZEN, 3.8, FACE.frozen, [], () => [[4.6, ...CAM_FROZEN]], {
  length: 4.6,
  read: (t) => smooth(3.7, 4.5, t),
  see: both,
});
legs.freezerToCooler = leaveFreezer(COOLER, 6.2, FACE.cooler, [[6.6, -4.7], [4.6, -4.5], [2.4, -4.5]], (w) => [follow(w, 4.0, 5.2, 1.7, -2.8), follow(w, 5.2, 2.4, 1.68, -2.2)]);
legs.freezerToStaff = leaveFreezer(STAFF, 9, FACE.staff, [[6.6, -4.7], [4.6, -4.5], [0, -4.5], [-5.2, -4.7], [-7.7, -5.3]], (w) => [
  follow(w, 3.9, 5.2, 1.7, -2.8),
  follow(w, 5.4, 1.4, 1.7, -2.0),
  follow(w, 6.8, -2.4, 1.68, -2.4),
  follow(w, 8.1, -4.9, 1.66, -3.0),
]);

// ---- to and from aisle 7½, a gap in the right-hand wall
const shop = () => ({ store: true });
// down the middle aisle to the cart, the camera backing away in front of her
const toCart = (w, end = w.to) => [follow(w, end - 2.5, 0.75, 1.7, 0.4), follow(w, end - 1.3, 0.15, 1.7, 2.9), [end, ...CAM_CART]];
const DOWN = [[1.9, -3.9], [1.25, -1.6]];
// round the end of the last shelf and up to the boxes, arriving at `end`
const toBoxes = (w, end = w.to) => [follow(w, end - 2.3, 5.0, 1.7, -2.9), follow(w, end - 1.2, 6.3, 1.7, -3.5), [end, ...CAM_NICHE]];
const ROUND = [[5.0, -4.2], [7.2, -3.6], [7.75, -1.7]];
const toNiche = (from, a0, seconds, pts, cam) => {
  const w = walk(0, seconds, a0, EAST, from, ...pts, NICHE);
  return { length: seconds, walks: [w], read: fromList, see: shop, cam: [...cam(w), ...toBoxes(w)] };
};
legs.frontToNiche = toNiche(FRONT, AWAY, 6.4, [[0, -1.8], [1.5, -3.9], ...ROUND], (w) => [[0, ...CAM_FRONT], [1.4, -0.15, 1.75, 1.3, 1.2, 1.3, -4.5], follow(w, 2.8, 2.2, 1.7, -2.2)]);
legs.drinksToNiche = toNiche(DRINKS, FACE.drinks, 5.7, [[2.2, -4.75], ...ROUND], (w) => [[0, ...CAM_DRINKS], follow(w, 1.9, 2.4, 1.7, -2.2)]);
legs.aisleToNiche = toNiche(AISLE, FACE.aisle, 8.3, [[-4.2, -4.4], [0, -4.5], ...ROUND], (w) => [[0, ...CAM_AISLE], follow(w, 2, -3.2, 1.7, -2.2), follow(w, 3.6, 0.2, 1.7, -2.0), follow(w, 4.8, 2.6, 1.7, -2.3)]);
legs.frozenToNiche = {
  ...toNiche(FROZEN, FACE.frozen, 2.8, [[7.2, -3.7], [7.75, -1.7]], () => []),
  see: (t) => ({ store: true, freezer: t < 0.6 }),
  get cam() {
    const [w] = this.walks;
    return [[0, ...CAM_FROZEN], [0.6, 5.3, 1.7, -3.1, 7.1, 1.2, -4.0, 'cut'], follow(w, 1.6, 6.3, 1.7, -3.5), [2.8, ...CAM_NICHE]];
  },
};
legs.freezerToNiche = leaveFreezer(NICHE, 5.3, EAST, [[7.75, -4.7], [7.35, -3.6], [7.75, -1.7]], (w) => [[w.reaches(-5.0), 5.2, 1.7, -3.1, 7.3, 1.2, -4.3, 'cut'], ...toBoxes(w).slice(1)]);
legs.shelfToNiche = { length: 1.2, walks: [walk(0, 1.2, FACE.shelf, EAST, SHELF, [7.75, 0.35], NICHE)], read: fromList, see: shop, cam: [[0, ...CAM_SHELF], [1.2, ...CAM_NICHE]] };

// where to go once back in the shop, starting from beside the boxes
const FROM_BOXES = {
  cooler: [COOLER, 5.0, FACE.cooler, [[7.4, -2.7], [6.7, -4.0], [4.8, -4.4], [2.4, -4.4]], (w, t) => [follow(w, t + 1.6, 3.6, 1.7, -2.5), follow(w, t + 2.7, 1.9, 1.68, -2.2)]],
  staff: [STAFF, 8.0, FACE.staff, [[7.4, -2.7], [6.7, -4.0], [4.8, -4.4], [0, -4.5], [-5.2, -4.7], [-7.7, -5.3]], (w, t) => [follow(w, t + 1.6, 3.4, 1.7, -2.4), follow(w, t + 3.1, 0.4, 1.7, -2.0), follow(w, t + 4.4, -2.6, 1.68, -2.4), follow(w, t + 5.6, -4.9, 1.66, -3.0)]],
  freezer: [CHILL, 3.6, AWAY, [[7.5, -2.7], [7.7, -4.5]], null],
  cart: [GRAB, 7.4, STREETWARD, [[7.4, -2.7], [6.7, -4.0], [4.8, -4.4], ...DOWN], (w, t) => [follow(w, t + 1.5, 3.6, 1.7, -2.7), follow(w, w.to - 3.5, 1.5, 1.7, -2.6), ...toCart(w).slice(1)]],
};
// two shots: from the next aisle over as she rounds the shelf, or from behind on the way to the freezer
const roundTheShelf = (w, rest) => {
  const t = w.reaches(-1.3);
  if (!rest) return [[t, 6.95, 1.72, 0.7, 7.6, 1.2, -3.0, 'cut'], [w.to, 7.45, 1.68, -2.7, FREEZER_X, 1.3, -6.5]];
  return [[t, 4.9, 1.7, -3.6, 7.45, 1.2, -2.2, 'cut'], ...rest(w, t)];
};
for (const [name, [to, seconds, a1, pts, rest]] of Object.entries(FROM_BOXES)) {
  const w = walk(0, seconds, FACE.shelf, a1, SHELF, [7.75, -0.4], ...pts, to);
  legs[`shelfTo_${name}`] = {
    length: seconds, walks: [w], read: fromList,
    see: name === 'freezer' ? (t) => ({ store: true, freezer: t > w.reaches(-1.3) - 0.05 }) : shop,
    cam: [[0, ...CAM_SHELF], ...roundTheShelf(w, rest)],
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
for (const [name, [to, seconds, a1, pts, rest]] of Object.entries(FROM_BOXES))
  legs[`libraryTo_${name}`] = leaveLibrary(to, seconds + 1.9, a1, [[7.75, -1.0], ...pts], (w, cut) => [[cut, 7.1, 1.7, -2.5, 8.8, 1.28, 0.1, 'cut'], ...roundTheShelf(w, rest)], name === 'freezer' ? { see: (t) => ({ store: true, library: t < 3.2, freezer: t >= 3.2 }) } : {});
legs.libraryToShelf = leaveLibrary(SHELF, 3.4, FACE.shelf, [[7.8, 0.35]], (w, cut) => [[cut, ...CAM_SHELF, 'cut']], { length: 4.2, read: (t) => smooth(3.3, 4.1, t) });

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

// ---- leaving Suguna's room, straight on to wherever is next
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
legs.deskToStaff = leaveRoom(STAFF, 8.2, FACE.staff, [[1.0, -5.1], [-1.5, -5.0], [-5.2, -4.8], [-7.7, -5.3]], (w) => [
  follow(w, 5.0, -0.9, 1.7, -2.0),
  follow(w, 6.2, -2.8, 1.68, -2.55),
  follow(w, 7.3, -4.9, 1.66, -3.0),
]);

legs.deskToFreezer = leaveRoom(CHILL, 7.9, AWAY, [[1.9, -5.0], [3.2, -4.7], [5.2, -4.6], [7.2, -4.75]], (w) => toCurtain(w, 5.3, 6.4, 7.3), {
  see: (t, cut) => (t < cut ? { secret: true } : { store: true, secret: t < 5, freezer: t >= 5 }),
});
legs.deskToNiche = leaveRoom(NICHE, 9.6, EAST, [[1.9, -5.0], [3.2, -4.6], ...ROUND], (w) => [follow(w, 5.6, 1.4, 1.7, -2.0), ...toBoxes(w)]);
legs.deskToDrinks = leaveRoom(DRINKS, 4.4, FACE.drinks, [], () => [[5.2, ...CAM_DRINKS]], {
  length: 5.2,
  read: (t) => smooth(4.3, 5.1, t),
});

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
legs.liftToCooler = leaveLift(COOLER, 7.4, FACE.cooler, [[-6.6, -5.0], [-4.2, -4.9], [-1.2, -5.0]], (w) => [
  follow(w, 4.6, -4.3, 1.7, -2.3),
  follow(w, 5.7, -2.8, 1.68, -2.55),
  follow(w, 6.7, -1.2, 1.65, -2.4),
]);
legs.liftToFreezer = leaveLift(CHILL, 10.2, AWAY, [[-6.6, -5.0], [-4.2, -4.6], [0, -4.5], [5.2, -4.6], [7.2, -4.75]], (w) => [follow(w, 4.4, -4.3, 1.7, -2.3), follow(w, 5.4, -2.4, 1.68, -2.3), ...toCurtain(w, 6.6, 7.7, 8.7, 9.6)], {
  see: (t, cut) => (t < cut ? { lift: true } : { store: true, lift: t < 5, freezer: t >= 5 }),
});
legs.liftToNiche = leaveLift(NICHE, 11.8, EAST, [[-6.6, -5.0], [-4.2, -4.6], [0, -4.5], ...ROUND], (w) => [follow(w, 4.4, -4.3, 1.7, -2.3), follow(w, 5.4, -2.4, 1.68, -2.3), follow(w, 7.0, 0.4, 1.7, -2.0), follow(w, 8.3, 2.8, 1.7, -2.3), ...toBoxes(w)]);
legs.liftToAisle = leaveLift(AISLE, 4.6, FACE.aisle, [], () => [[5.4, ...CAM_AISLE]], {
  length: 5.4,
  read: (t) => smooth(4.5, 5.3, t),
});

// ---- the opening: across the car park and in
const ENTER = 4.4;
const CAM_STREET = [0, 1.75, 18.2, 0, 1.75, 8];
legs.outside = { length: 0, walks: [walk(1, 2, AWAY, AWAY, STREET, FRONT)], see: () => ({ store: true, outdoors: true }), cam: [[0, ...CAM_STREET]] };
legs.enter = {
  length: ENTER + 0.9,
  walks: [walk(0, ENTER, AWAY, AWAY, STREET, [0, 7], FRONT)],
  entrance: (t) => smooth(0, 0.8, t) - smooth(ENTER - 0.6, ENTER + 0.3, t),
  read: (t) => smooth(ENTER - 0.1, ENTER + 0.7, t),
  see: () => ({ store: true, outdoors: true }),
  cam: [[0, ...CAM_STREET], [2, 0, 1.75, 12.2, 0, 1.6, 4], [3.7, 0, 1.8, 6.6, 0, 1.4, -2], [ENTER + 0.9, ...CAM_FRONT]],
};

// ---- the cart, the billing counter, and back
const fetchCart = (from, a0, seconds, pts, cam, extra = {}) => {
  const w = walk(0, seconds, a0, STREETWARD, from, ...pts, GRAB);
  return { length: seconds, walks: [w], read: fromList, see: shop, cam: cam(w), ...extra };
};
legs.frontToCart = fetchCart(FRONT, AWAY, 2.2, [[0.35, 0.05], [1.1, 0.15]], () => [[0, ...CAM_FRONT], [2.2, ...CAM_CART]]);
legs.drinksToCart = fetchCart(DRINKS, FACE.drinks, 3.6, [[1.0, -3.2], [1.2, -1.2]], (w) => [[0, ...CAM_DRINKS], ...toCart(w).slice(1)]);
legs.aisleToCart = fetchCart(AISLE, FACE.aisle, 6.4, [[-4.2, -4.4], [-0.6, -4.2], [1.0, -2.6]], (w) => [[0, ...CAM_AISLE], follow(w, 2, -3.0, 1.7, -2.4), ...toCart(w)]);
legs.frozenToCart = fetchCart(FROZEN, FACE.frozen, 6.0, [[5.2, -4.4], ...DOWN], (w) => [[0, ...CAM_FROZEN], follow(w, 0.8, 7.1, 1.71, -2.6), follow(w, 1.6, 5.5, 1.7, -2.8), follow(w, 2.7, 1.3, 1.7, -2.4), ...toCart(w).slice(1)], { see: (t) => ({ store: true, freezer: t < 1.6 }) });
legs.tillsideToCart = fetchCart(TILLSIDE, FACE.tillside, 3.0, [[-0.7, 2.2], [0.3, 0.4], [1.15, 0.4]], () => [[0, ...CAM_TILLSIDE], [3.0, ...CAM_CART]]);
legs.deskToCart = leaveRoom(GRAB, 8.4, STREETWARD, [[1.5, -4.6], [1.25, -1.6]], (w) => toCart(w).slice(1));
legs.liftToCart = leaveLift(GRAB, 10.6, STREETWARD, [[-6.6, -5.0], [-4.2, -4.6], [-0.6, -4.2], [1.0, -2.6]], (w) => [follow(w, 4.4, -4.3, 1.7, -2.3), follow(w, 5.6, -2.4, 1.68, -2.4), ...toCart(w)]);
legs.freezerToCart = leaveFreezer(GRAB, 8.6, STREETWARD, [[6.6, -4.7], [4.6, -4.5], ...DOWN], (w) => [follow(w, 4.1, 5.2, 1.7, -2.8), follow(w, 4.95, 1.3, 1.7, -2.4), ...toCart(w).slice(1)]);

const PUSHED = 4.9; // when the cart comes to rest
const SCAN = PUSHED + 0.25;
legs.checkout = {
  length: SCAN + TILL_TIME,
  walks: [
    walk(0.4, PUSHED, STREETWARD, STREETWARD, GRAB, [1.15, 2.75], [0.2, 3.25], [-2.4, 3.1], [-3.45, 3.35], LANE),
    walk(PUSHED + 0.1, PUSHED + 0.8, STREETWARD, -EAST, LANE, [-3.78, 4.36], [-3.82, 4.42]),
  ],
  push: (t) => smooth(-0.1, 0.4, t) * (1 - smooth(PUSHED - 0.1, PUSHED + 0.4, t)),
  till: (t) => t - SCAN,
  see: shop,
  get cam() {
    const [w] = this.walks;
    return [[0, ...CAM_CART], follow(w, 1.4, -1.2, 1.7, 5.7, 0.5), follow(w, 2.7, -1.6, 1.68, 6.2, 0.5), [3.5, -7.0, 1.72, 4.9, -3.9, 1.05, 3.7, 'cut'], [SCAN, ...CAM_BILL]];
  },
};

// from the front of the store on to anywhere: the walks from the entrance, with a longer run-up
const ONWARD = {
  cooler: [COOLER, 2.7, FACE.cooler, [[0, -1], [0.2, -3]], (w, d) => [[d + 1.4, -0.35, 1.75, 1.2, 0.6, 1.3, -5.5]]],
  staff: [STAFF, 5.4, FACE.staff, [[0, -1.8], [-1.5, -3.9], [-5.2, -4.4], [-7.7, -5.2]], (w, d) => legs.frontToStaff.cam.slice(1).map(([t, ...row]) => [d + t, ...row])],
  freezer: [CHILL, 5.2, AWAY, [[0, -1.8], [1.5, -3.9], [5.2, -4.5], [7.2, -4.75]], (w, d) => [[d + 1.4, -0.15, 1.75, 1.3, 1.2, 1.3, -4.5], ...toCurtain(w, d + 2.5, d + 3.3, d + 4.0, d + 4.7)]],
  boxes: [NICHE, 6.4, EAST, [[0, -1.8], [1.5, -3.9], ...ROUND], (w, d) => [[d + 1.4, -0.15, 1.75, 1.3, 1.2, 1.3, -4.5], follow(w, d + 2.8, 2.2, 1.7, -2.2), ...toBoxes(w)]],
};
for (const [name, [to, seconds, a1, pts, cam]] of Object.entries(ONWARD)) {
  const see = (d) => (name === 'freezer' ? soon(d + 1) : shop);
  const near = walk(0, seconds + 1.5, FACE.tillside, a1, TILLSIDE, [-0.6, 2.4], [0, 0.8], ...pts, to);
  legs[`tillsideTo_${name}`] = { length: near.to, walks: [near], read: fromList, see: see(1.5), cam: [[0, ...CAM_TILLSIDE], [1.5, -0.1, 1.82, 4.9, 0, 1.28, -2], ...cam(near, 1.5)] };
  const far = walk(0.1, seconds + 2.7, -EAST, a1, LANE, [-3.3, 3.5], [-1.4, 3.2], [-0.1, 1.2], ...pts, to);
  legs[`tillTo_${name}`] = { length: far.to, walks: [far], see: see(2.7), cam: [[...follow(far, 0, -0.5, 1.72, 6.4), 'cut'], follow(far, 1.3, -0.3, 1.76, 5.9), [2.7, -0.1, 1.82, 4.9, 0, 1.28, -2], ...cam(far, 2.7)] };
}
legs.tillToTillside = {
  length: 3.1,
  walks: [walk(0.1, 2.3, -EAST, FACE.tillside, LANE, [-3.3, 3.5], [-2.0, 3.1], TILLSIDE)],
  read: (t) => smooth(2.2, 3.0, t),
  see: shop,
  cam: [[0, -1.3, 1.72, 6.9, -2.6, 1.2, 3.6, 'cut'], [3.0, ...CAM_TILLSIDE]],
};

function journey(...names) {
  let start = 0;
  const parts = names.map((n) => {
    const part = { ...legs[n], start };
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

// one entry per way of getting somewhere: ROUTES[to][from]
export const ROUTES = {
  title: { title: journey('outside') },
  enter: { title: journey('enter') },
  whoami: {
    enter: journey('frontToCooler', 'meetSuguna'),
    byStaff: journey('aisleToCooler', 'meetSuguna'),
    byCooler: journey('drinksToCooler', 'meetSuguna'),
    experience: journey('liftToCooler', 'meetSuguna'),
    projects: journey('freezerToCooler', 'meetSuguna'),
    byFreezer: journey('frozenToCooler', 'meetSuguna'),
    education: journey('libraryTo_cooler', 'meetSuguna'),
    byLibrary: journey('shelfTo_cooler', 'meetSuguna'),
    contact: journey('tillTo_cooler', 'meetSuguna'),
    byTill: journey('tillsideTo_cooler', 'meetSuguna'),
  },
  experience: {
    enter: journey('frontToStaff', 'takeElevator'),
    byStaff: journey('aisleToStaff', 'takeElevator'),
    byCooler: journey('drinksToStaff', 'takeElevator'),
    whoami: journey('deskToStaff', 'takeElevator'),
    projects: journey('freezerToStaff', 'takeElevator'),
    byFreezer: journey('frozenToStaff', 'takeElevator'),
    education: journey('libraryTo_staff', 'takeElevator'),
    byLibrary: journey('shelfTo_staff', 'takeElevator'),
    contact: journey('tillTo_staff', 'takeElevator'),
    byTill: journey('tillsideTo_staff', 'takeElevator'),
  },
  projects: {
    enter: journey('frontToFreezer', 'enterFreezer'),
    byCooler: journey('drinksToFreezer', 'enterFreezer'),
    byStaff: journey('aisleToFreezer', 'enterFreezer'),
    byFreezer: journey('frozenToFreezer', 'enterFreezer'),
    whoami: journey('deskToFreezer', 'enterFreezer'),
    experience: journey('liftToFreezer', 'enterFreezer'),
    education: journey('libraryTo_freezer', 'enterFreezer'),
    byLibrary: journey('shelfTo_freezer', 'enterFreezer'),
    contact: journey('tillTo_freezer', 'enterFreezer'),
    byTill: journey('tillsideTo_freezer', 'enterFreezer'),
  },
  education: {
    enter: journey('frontToNiche', 'openShelf'),
    byCooler: journey('drinksToNiche', 'openShelf'),
    byStaff: journey('aisleToNiche', 'openShelf'),
    byFreezer: journey('frozenToNiche', 'openShelf'),
    byLibrary: journey('shelfToNiche', 'openShelf'),
    whoami: journey('deskToNiche', 'openShelf'),
    experience: journey('liftToNiche', 'openShelf'),
    projects: journey('freezerToNiche', 'openShelf'),
    contact: journey('tillTo_boxes', 'openShelf'),
    byTill: journey('tillsideTo_boxes', 'openShelf'),
  },
  contact: {
    enter: journey('frontToCart', 'checkout'),
    byCooler: journey('drinksToCart', 'checkout'),
    byStaff: journey('aisleToCart', 'checkout'),
    byFreezer: journey('frozenToCart', 'checkout'),
    byLibrary: journey('shelfTo_cart', 'checkout'),
    byTill: journey('tillsideToCart', 'checkout'),
    whoami: journey('deskToCart', 'checkout'),
    experience: journey('liftToCart', 'checkout'),
    projects: journey('freezerToCart', 'checkout'),
    education: journey('libraryTo_cart', 'checkout'),
  },
  // back in the store, just outside each room
  byCooler: { whoami: journey('deskToDrinks') },
  byStaff: { experience: journey('liftToAisle') },
  byFreezer: { projects: journey('freezerToFrozen') },
  byLibrary: { education: journey('libraryToShelf') },
  byTill: { contact: journey('tillToTillside') },
};
