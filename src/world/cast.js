import * as THREE from 'three';
import { mat, mesh, clamp01, smooth, lerp } from './helpers.js';
import { makeGamingChair, addGlasses, addHeadphones } from './gear.js';
import { Poser, pingPong, STRIDE_LENGTH } from './people.js';

const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const q = () => new THREE.Quaternion();

// Turn a bone by a world-space rotation, blended by weight.
const parentQ = q();
const boneQ = q();
function turnBone(bone, rotation, weight) {
  bone.parent.getWorldQuaternion(parentQ);
  bone.getWorldQuaternion(boneQ);
  const goal = parentQ.invert().multiply(rotation).multiply(boneQ);
  bone.quaternion.slerp(goal, weight);
  bone.updateWorldMatrix(false, true);
}
const pos = (b) => b.getWorldPosition(v());

// Bend an arm so the wrist reaches a point; `pole` is where the elbow should drift.
function reachTo(bones, side, target, pole, weight) {
  if (weight < 0.001) return;
  const upper = bones[`Bip01_${side}_UpperArm`];
  const fore = bones[`Bip01_${side}_Forearm`];
  const hand = bones[`Bip01_${side}_Hand`];
  const s = pos(upper);
  const e = pos(fore);
  const h = pos(hand);
  const a = s.distanceTo(e);
  const b = e.distanceTo(h);
  const dir = target.clone().sub(s);
  const d = Math.min(dir.length(), (a + b) * 0.995);
  dir.normalize();
  const along = (a * a - b * b + d * d) / (2 * d);
  const out = Math.sqrt(Math.max(0, a * a - along * along));
  const side_ = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize();
  const elbow = s.clone().addScaledVector(dir, along).addScaledVector(side_, out);
  const wrist = s.clone().addScaledVector(dir, d);
  turnBone(upper, q().setFromUnitVectors(e.clone().sub(s).normalize(), elbow.clone().sub(s).normalize()), weight);
  const e2 = pos(fore);
  turnBone(fore, q().setFromUnitVectors(pos(hand).sub(e2).normalize(), wrist.sub(e2).normalize()), weight);
}

// Point the fingers one way and the palm another.
function aimHand(bones, side, fingers, palm, weight) {
  if (weight < 0.001) return;
  const hand = bones[`Bip01_${side}_Hand`];
  const at = pos(hand);
  const f = pos(bones[`Bip01_${side}_Finger2`]).sub(at).normalize();
  const across = pos(bones[`Bip01_${side}_Finger4`]).sub(pos(bones[`Bip01_${side}_Finger1`])).normalize();
  const n = side === 'R' ? v().crossVectors(f, across) : v().crossVectors(across, f);
  const frame = (x, y) => {
    const X = x.clone().normalize();
    const Y = y.clone().addScaledVector(X, -y.dot(X)).normalize();
    return new THREE.Matrix4().makeBasis(X, Y, v().crossVectors(X, Y));
  };
  const r = frame(fingers, palm).multiply(frame(f, n).transpose());
  turnBone(hand, q().setFromRotationMatrix(r), weight);
}

// Curl fingers towards the palm; `amount(n)` gives the angle per joint for finger n.
function curl(bones, side, palm, amount) {
  const wrist = pos(bones[`Bip01_${side}_Hand`]);
  const f = pos(bones[`Bip01_${side}_Finger2`]).sub(wrist).normalize();
  const axis = v().crossVectors(f, palm).normalize();
  for (const n of [1, 2, 3, 4]) {
    const r = q().setFromAxisAngle(axis, amount(n));
    for (const joint of ['', '1', '2']) {
      const b = bones[`Bip01_${side}_Finger${n}${joint}`];
      if (b) turnBone(b, r, 1);
    }
  }
}

function blink(person, time, offset) {
  const k = (time + offset) % 4.1;
  const shut = k < 0.2 ? Math.sin((k / 0.2) * Math.PI) : 0;
  person.face('blinkL', shut);
  person.face('blinkR', shut);
}
const nod = (bone, axis, angle, root) => turnBone(bone, q().setFromAxisAngle(axis.clone().applyQuaternion(root.getWorldQuaternion(q())), angle), 1);
const X = v(1, 0, 0);
const Y = v(0, 1, 0);

// ---- the visitor
export function makePlayer(person, clips) {
  const { root, bones } = person;
  const { stride, idle, door } = clips;
  const poser = new Poser(person, { stride, idle, door });

  const paper = mesh(new THREE.PlaneGeometry(0.15, 0.21), mat('#e9e6d9', { side: THREE.DoubleSide, roughness: 0.95 }), 0, 1.17, 0.37, root);
  paper.rotation.set(0.6, 0, 0); // top edge leans away from her
  paper.visible = false;

  const world = (x, y, z) => root.localToWorld(v(x, y, z));
  const facing = (x, y, z) => v(x, y, z).applyQuaternion(root.getWorldQuaternion(q()));

  return {
    root,
    // distance: metres walked; walk / reach / read / push: 0..1 blends; handle: what the right hand grips
    set({ distance = 0, walk = 0, reach = 0, read = 0, push = 0, handle = null, press = false, time = 0 }) {
      const w = clamp01(walk);
      poser.pose({
        stride: [((distance / STRIDE_LENGTH) % 1) * stride.duration, w],
        idle: [pingPong(time, idle.duration), (1 - w) * (1 - reach)],
        door: [1.65, (1 - w) * reach],
      });
      root.updateMatrixWorld(true);
      if (handle && press) {
        // one finger out, the rest folded
        reachTo(bones, 'R', handle.getWorldPosition(v()).add(facing(-0.01, -0.03, -0.175)), facing(-0.6, -1, -0.1), reach);
        aimHand(bones, 'R', facing(0.05, 0.12, 1), facing(0.35, -1, 0), reach);
        curl(bones, 'R', facing(0.35, -1, 0), (n) => (n === 1 ? 0.04 : 0.8) * reach);
      } else if (handle) {
        reachTo(bones, 'R', handle.getWorldPosition(v()).add(facing(0.03, -0.01, -0.085)), facing(-0.5, -1, -0.2), reach);
        aimHand(bones, 'R', facing(0, 0.1, 1), facing(1, 0, 0), reach);
        curl(bones, 'R', facing(1, 0, 0), () => 0.75 * reach);
      }
      if (read > 0.001) {
        reachTo(bones, 'R', world(-0.125, 1.06, 0.28), facing(-0.7, -1, -0.3), read);
        reachTo(bones, 'L', world(0.125, 1.06, 0.28), facing(0.7, -1, -0.3), read);
        aimHand(bones, 'R', facing(0.45, 0.65, 0.6), facing(0.6, 0.15, -0.6), read);
        curl(bones, 'R', facing(0.6, 0.15, -0.6), () => 0.12 * read);
        aimHand(bones, 'L', facing(-0.45, 0.65, 0.6), facing(-0.6, 0.15, -0.6), read);
        curl(bones, 'L', facing(-0.6, 0.15, -0.6), () => 0.12 * read);
        nod(bones.Bip01_Neck, X, 0.24 * read, root);
        nod(bones.Bip01_Head, X, 0.16 * read, root);
      }
      if (push > 0.001) {
        for (const [side, s] of [['R', -1], ['L', 1]]) {
          reachTo(bones, side, world(s * 0.17, 1.07, 0.3), facing(s * 0.7, -1, -0.5), push);
          aimHand(bones, side, facing(-s * 0.06, -0.12, 1), facing(0, -1, 0.1), push);
          curl(bones, side, facing(0, -1, 0.1), () => 0.7 * push);
        }
      }
      paper.visible = read > 0.6;
      blink(person, time, 1.3);
    },
  };
}

// ---- Suguna, in her chair
const LOWER = /^Bip01(_Pelvis|_[LR]_(Thigh|Calf|Foot|Toe0))?\./;
const LEAN = /^Bip01_Spine1?\./;
const RIGHT_ARM = /^Bip01_R_/;
const HEAD = /^Bip01_(Neck|Head)\./;
const only = (clip, test, name) => new THREE.AnimationClip(name, clip.duration, clip.tracks.filter((t) => test(t.name)));

// A relaxed wave: the elbow stays by the ribs, the forearm swings from it, the hand trails a beat behind.
// Returns angles for `g` seconds after she turns round.
const WAVE = { up: 0.25, ready: 0.95, end: 2.75, down: 3.55, beat: 2.05 };
function waveAt(g) {
  const lift = smooth(WAVE.up, WAVE.ready, g) * (1 - smooth(WAVE.end, WAVE.down, g));
  const swing = (t) => {
    const k = t - (WAVE.ready - 0.2);
    // strokes start wide, then settle
    const size = smooth(0, 0.35, k) * (1 - 0.45 * smooth(0.5, 1.9, k)) * (1 - smooth(1.7, 2.15, k));
    return Math.sin(k * WAVE.beat * Math.PI * 2) * size;
  };
  return { lift, arm: swing(g), hand: swing(g - 0.075), tips: swing(g - 0.12) };
}

export function makeCoder(person, clips) {
  const { chair, talk } = clips;
  addGlasses(person);
  addHeadphones(person);
  const seat = new THREE.Group();
  makeGamingChair(seat);
  seat.add(person.root);
  const { root, bones } = person;

  // seated legs always play; the upper body is layered on top
  const poser = new Poser(person, {
    legs: only(chair, (n) => LOWER.test(n) || LEAN.test(n), 'legs'),
    rest: only(chair, (n) => !LOWER.test(n) && !LEAN.test(n), 'rest'),
    talk: only(talk, (n) => !LOWER.test(n) && !LEAN.test(n), 'talk'),
  });

  return {
    root: seat,
    // look: 0 = at the keyboard, 1 = turned to the visitor. greet: seconds since she turned.
    set({ look = 0, greet = 0, talk: speaking = 0, time = 0 }) {
      const working = 1 - smooth(0, 0.45, look);
      const wave = waveAt(greet);
      const w = wave.lift;
      const t = speaking * (1 - w);
      const rest = 1 - t;
      const breath = pingPong(time, chair.duration);
      poser.pose({
        legs: [breath, 1],
        rest: [breath, rest],
        talk: [pingPong(time, talk.duration), t],
      });
      root.updateMatrixWorld(true);

      if (working > 0.001) {
        const world = (x, y, z) => root.localToWorld(v(x, y, z));
        const facing = (x, y, z) => v(x, y, z).applyQuaternion(root.getWorldQuaternion(q()));
        for (const [side, s] of [['R', -1], ['L', 1]]) {
          const drift = Math.sin(time * 1.3 + s) * 0.018;
          reachTo(bones, side, world(s * 0.095 + drift, 0.825 + Math.abs(Math.sin(time * 5.5 + s)) * 0.006, 0.36), facing(s * 0.6, -1, -0.5), working);
          aimHand(bones, side, facing(-s * 0.12, -0.16, 1), facing(0, -1, 0), working);
          curl(bones, side, facing(0, -1, 0), (n) => (0.16 + 0.14 * Math.max(0, Math.sin(time * (8.5 + (n % 3)) + n * 2.4 + s * 2))) * working);
        }
        nod(bones.Bip01_Neck, Y, Math.sin(time * 0.45) * 0.12 * working, root);
        nod(bones.Bip01_Head, X, 0.1 * working, root);
      }
      if (w > 0.001) {
        const facing = (x, y, z) => v(x, y, z).applyQuaternion(root.getWorldQuaternion(q()));
        const shoulder = pos(bones.Bip01_R_UpperArm);
        const upper = shoulder.distanceTo(pos(bones.Bip01_R_Forearm));
        const fore = pos(bones.Bip01_R_Forearm).distanceTo(pos(bones.Bip01_R_Hand));
        const out = facing(-0.42 - wave.arm * 0.03, -0.8, 0.42).normalize();
        const lean = -0.2 + wave.arm * 0.25; // forearm angle from upright, seen from the front
        const fold = lerp(1.1, 0.3, smooth(0.35, 1, w)); // unfolds upwards from the lap
        const wrist = shoulder.clone().addScaledVector(out, upper).addScaledVector(facing(Math.sin(lean) * Math.cos(fold), Math.cos(lean) * Math.cos(fold), Math.sin(fold)), fore);
        reachTo(bones, 'R', wrist, out, w);
        const tilt = -0.12 + wave.hand * 0.5;
        const palm = facing(0.12, -0.12, 1);
        aimHand(bones, 'R', facing(Math.sin(tilt), Math.cos(tilt), 0.1), palm, smooth(0.15, 0.85, w));
        curl(bones, 'R', palm, (n) => (0.06 + n * 0.035 + Math.abs(wave.tips) * 0.05) * w);
        nod(bones.Bip01_Head, v(0, 0, 1), (-0.09 - wave.arm * 0.012) * w, root);
      }
      // hold eye contact, with small natural movements
      nod(bones.Bip01_Head, X, (0.03 * Math.sin(time * 1.9) * speaking - 0.03) * look, root);
      nod(bones.Bip01_Neck, Y, (0.1 + 0.05 * Math.sin(time * 0.8)) * look, root);

      // speech: drift between mouth shapes at a talking pace
      const syllable = Math.max(0, Math.sin(time * 11.5) * 0.6 + Math.sin(time * 7.3 + 1) * 0.5) * speaking;
      const shape = 0.5 + 0.5 * Math.sin(time * 3.7);
      person.face('aa', syllable * 0.55 * shape);
      person.face('oh', syllable * 0.5 * (1 - shape));
      person.face('ee', syllable * 0.3 * Math.abs(Math.sin(time * 2.3)));
      person.face('pp', speaking * 0.4 * Math.max(0, Math.sin(time * 5.1 + 2)) * (1 - Math.min(1, syllable * 2)));
      const smile = look * (1.4 - 0.65 * speaking);
      person.face('smileL', smile);
      person.face('smileR', smile * 0.92);
      person.face('brow', look * (0.12 + 0.25 * speaking * Math.max(0, Math.sin(time * 1.6))));
      blink(person, time, 0);
    },
  };
}
