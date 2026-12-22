import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// Realistic people and motion capture from Microsoft's Rocketbox library (MIT, see public/people).
const BASE = `${import.meta.env.BASE_URL}people/`;
export const STRIDE_LENGTH = 1.582; // metres covered by one loop of the walk clip

async function texture(name, colour) {
  const t = await new THREE.TextureLoader().loadAsync(`${BASE}${name}.webp`);
  t.anisotropy = 8;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (colour) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

async function loadPerson(name) {
  const [gltf, body, bodyN, head, headN, cards, hair] = await Promise.all([
    new GLTFLoader().loadAsync(`${BASE}${name}.glb`),
    texture(`${name}_body_color`, true),
    texture(`${name}_body_normal`),
    texture(`${name}_head_color`, true),
    texture(`${name}_head_normal`),
    texture(`${name}_opacity_color`, true),
    name === 'coder' ? texture('coder_hair_color', true) : null,
  ]);
  const looks = {
    body: new THREE.MeshStandardMaterial({ map: body, normalMap: bodyN, roughness: 0.82 }),
    head: new THREE.MeshStandardMaterial({ map: head, normalMap: headN, roughness: 0.85, envMapIntensity: 0.6 }),
    // hair strands and lashes are cards with a cut-out texture
    opacity: new THREE.MeshStandardMaterial({ map: cards, roughness: 0.8, side: THREE.DoubleSide, alphaTest: 0.3, alphaToCoverage: true }),
    hair: hair && new THREE.MeshStandardMaterial({ map: hair, roughness: 0.7, envMapIntensity: 0.5, side: THREE.DoubleSide, alphaTest: 0.3, alphaToCoverage: true }),
  };
  const root = new THREE.Group();
  const model = gltf.scene;
  model.scale.setScalar(0.01); // authored in centimetres
  root.add(model);
  const bones = {};
  const faces = [];
  model.traverse((n) => {
    if (n.isBone) bones[n.name] = n;
    if (!n.isMesh) return;
    n.material = looks[n.name];
    n.castShadow = n.receiveShadow = true;
    n.frustumCulled = false;
    if (n.morphTargetDictionary) faces.push(n);
  });
  return {
    root,
    model,
    bones,
    face(name, v) {
      for (const f of faces) {
        const i = f.morphTargetDictionary[name];
        if (i !== undefined) f.morphTargetInfluences[i] = v;
      }
    },
  };
}

export async function loadPeople() {
  const [player, coder, motion] = await Promise.all([loadPerson('player'), loadPerson('coder'), new GLTFLoader().loadAsync(`${BASE}motion.glb`)]);
  const clips = Object.fromEntries(motion.animations.map((c) => [c.name, c]));
  // the game moves people along its own paths, so walk clips step on the spot
  for (const name of ['walk', 'stride']) {
    const p = clips[name].tracks.find((t) => t.name === 'Bip01.position');
    const n = p.times.length;
    const travel = p.values[(n - 1) * 3 + 2] - p.values[2];
    for (let i = 0; i < n; i++) p.values[i * 3 + 2] -= (travel * i) / (n - 1);
  }
  return { player, coder, clips };
}

// Plays any mix of clips at exact times, so a scene can be posed at any moment.
export class Poser {
  constructor(person, clips) {
    this.mixer = new THREE.AnimationMixer(person.model);
    this.actions = {};
    for (const [name, clip] of Object.entries(clips)) {
      const a = this.mixer.clipAction(clip);
      a.play();
      a.paused = true;
      a.setEffectiveWeight(0);
      this.actions[name] = a;
    }
  }
  // mix: { clipName: [seconds, weight] }
  pose(mix) {
    for (const [name, a] of Object.entries(this.actions)) {
      const [t, w] = mix[name] ?? [0, 0];
      a.time = t;
      a.enabled = w > 0.0001;
      a.setEffectiveWeight(w);
    }
    this.mixer.update(0);
  }
}

// back-and-forth looping hides the seam in clips that do not loop
export const pingPong = (t, length) => {
  const k = t % (length * 2);
  return k < length ? k : length * 2 - k;
};
