import * as THREE from 'three';
import { UNITS, unitPoint } from './world/freezer.js';
import { COLD, CAM_COLD } from './journeys.js';
import { clamp01, lerp, smooth } from './world/helpers.js';

// Wandering between freezers. Everything is a function of the seconds since she set off.
const look = (from, to) => {
  const d = to.clone().sub(from);
  return { x: from.x, y: from.y, z: from.z, yaw: Math.atan2(-d.x, -d.z), pitch: Math.atan2(d.y, Math.hypot(d.x, d.z)) };
};
const facing = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
const turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;

const doorway = {
  position: new THREE.Vector3(COLD[0], 0, COLD[1]),
  grip: Math.PI,
  rest: Math.PI,
  cam: look(new THREE.Vector3(...CAM_COLD.slice(0, 3)), new THREE.Vector3(...CAM_COLD.slice(3))),
  side: 0,
};
const spots = UNITS.map(({ side }, i) => {
  const position = unitPoint(i, -0.88, 0, 0.55);
  return {
    position,
    grip: facing(position, unitPoint(i, -0.64, 0, 0.13)),
    rest: facing(position, unitPoint(i, 0.1, 0, -0.45)),
    cam: look(unitPoint(i, -0.06, 1.5, 2.3), unitPoint(i, -0.12, 1.17, -0.5)),
    side,
  };
});
const spot = (i) => (i === null ? doorway : spots[i]);

export function makeBrowse() {
  let at = null; // the open freezer, or null for the doorway
  let trip = null;
  let done = null;

  function plan(from, to) {
    const [a, b] = [spot(from), spot(to)];
    const mid = a.position.clone().add(b.position).multiplyScalar(0.5);
    mid.x = lerp(mid.x, UNITS[UNITS.length - 1].at.x, 0.7);
    const curve = new THREE.CatmullRomCurve3([a.position, mid, b.position], false, 'centripetal');
    const start = from === null ? 0.05 : 0.35;
    const stop = start + Math.max(1.1, curve.getLength() / 2.1);
    return { from, to, a, b, curve, start, stop, t: 0, length: to === null ? stop + 0.1 : stop + 1.35 };
  }

  return {
    reset(i = null) {
      at = i;
      trip = null;
      done = null;
    },
    go(i) {
      if (trip || at === i) return Promise.resolve();
      trip = plan(at, i);
      return new Promise((resolve) => (done = resolve));
    },
    skip() {
      if (trip) trip.t = trip.length;
    },
    step(dt) {
      if (!trip) return;
      trip.t = Math.min(trip.length, trip.t + dt);
      if (trip.t < trip.length) return;
      at = trip.to;
      trip = null;
      const cb = done;
      done = null;
      cb?.();
    },
    now() {
      if (!trip) {
        const s = spot(at);
        return { at, position: s.position, angle: s.rest, distance: 0, walk: 0, reach: 0, open: at === null ? {} : { [at]: 1 }, cam: s.cam };
      }
      const { from, to, a, b, curve, start, stop, t } = trip;
      const s = clamp01((t - start) / (stop - start));
      const u = s * 0.6 + smooth(0, 1, s) * 0.4;
      const d = curve.getTangentAt(Math.min(0.99, Math.max(0.01, u)));
      let angle = turn(a.rest, Math.atan2(d.x, d.z), smooth(start - 0.3, start + 0.4, t));
      angle = turn(angle, b.grip, smooth(stop - 0.5, stop, t));
      angle = turn(angle, b.rest, smooth(stop + 0.7, stop + 1.3, t));
      const open = {};
      if (from !== null) open[from] = 1 - smooth(0, 0.75, t);
      if (to !== null) open[to] = smooth(stop + 0.15, stop + 1.15, t);
      const k = smooth(0.1, stop + 0.35, t);
      // crossing the aisle, the camera hangs back so she can pass in front of it
      const back = a.side * b.side < 0 ? 1.25 * Math.sin(Math.PI * k) : 0;
      const mix = (n) => lerp(a.cam[n], b.cam[n], k);
      return {
        at: to,
        position: curve.getPointAt(u),
        angle,
        distance: u * curve.getLength(),
        walk: smooth(start, start + 0.3, t) - smooth(stop - 0.35, stop, t),
        reach: to === null ? 0 : smooth(stop - 0.35, stop + 0.12, t) - smooth(stop + 0.5, stop + 1.05, t),
        open,
        cam: { x: mix('x'), y: mix('y'), z: Math.min(CAM_COLD[2], mix('z') + back), yaw: mix('yaw'), pitch: mix('pitch') },
      };
    },
  };
}
