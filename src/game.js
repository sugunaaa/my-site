import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildSupermarket } from './world/supermarket.js';
import { makeGloss } from './world/floor.js';
import { buildSecret } from './world/secret.js';
import { loadPeople } from './world/people.js';
import { makePlayer, makeCoder } from './world/cast.js';
import { clamp01, keyframes, smooth, lerp } from './world/helpers.js';

const V = (x, z) => new THREE.Vector3(x, 0, z);
const path = (...pts) => new THREE.CatmullRomCurve3(pts.map(([x, z]) => V(x, z)), false, 'centripetal');
const turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;

/*
 * A scene is a pure function of its own clock: pose(t) places the player, doors,
 * lights and camera for any t. Skipping is just jumping to t = length.
 * Camera rows: [time, x, y, z, lookX, lookY, lookZ]
 */
const ENTER_PATH = path([0, 10.6], [0, 7], [0, 0.6]);
const TO_COOLER = path([0, 0.6], [0, -1], [0.2, -3], [1.2, -5.5]);
const TO_ROOM = path([1.2, -5.5], [1.72, -6.3], [1.95, -8], [1.95, -10.5], [1.25, -13.45]);

const ENTER = 4.4;
const WALK_A = 2.7;
const DOOR = 1.4;
const WALK_B = 3.5;

const SCENES = {
  title: { length: 0, cam: [[0, 0, 1.75, 18.2, 0, 1.75, 8]] },
  enter: {
    length: ENTER + 0.9,
    cam: [
      [0, 0, 1.75, 18.2, 0, 1.75, 8],
      [2, 0, 1.75, 12.2, 0, 1.6, 4],
      [3.7, 0, 1.8, 6.6, 0, 1.4, -2],
      [ENTER + 0.9, 0.1, 1.85, 4.5, 0.05, 1.28, -3],
    ],
  },
  whoami: {
    length: WALK_A + DOOR + WALK_B + 1.3,
    cam: [
      [0, 0.1, 1.85, 4.5, 0.05, 1.28, -3],
      [1.4, -0.35, 1.75, 1.2, 0.6, 1.3, -5.5],
      [2.7, -0.55, 1.62, -2.5, 1.7, 1.35, -6.6],
      [4.1, 0.7, 1.62, -3.0, 1.95, 1.6, -9],
      [5.1, 1.68, 1.68, -5.1, 1.95, 1.65, -10],
      [6.2, 1.95, 1.68, -8.0, 2.05, 1.5, -13],
      [7.2, 2.3, 1.6, -10.4, 2.4, 1.2, -15],
      [8.9, 2.95, 1.4, -12.3, 2.86, 0.78, -14.9],
    ],
  },
};

export async function createGame(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;

  const scene = new THREE.Scene();
  const sky = new THREE.Color('#0c1519');
  const night = new THREE.Color('#08090b');
  scene.background = sky.clone();
  scene.fog = new THREE.FogExp2('#0c1519', 0.022);
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const hemi = new THREE.HemisphereLight('#dff5ee', '#5f6f70', 0.8);
  const sun = new THREE.DirectionalLight('#e4fff6', 1.1);
  sun.position.set(-2.5, 14, 5);
  sun.target.position.set(0, 0, -1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 14, bottom: -14, near: 1, far: 36 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  scene.add(hemi, sun, sun.target);

  const store = buildSupermarket(scene);
  const people = await loadPeople();
  const secret = buildSecret(scene, makeCoder(people.coder, people.clips));
  const gloss = makeGloss();
  scene.add(gloss);
  const player = makePlayer(people.player, people.clips);
  scene.add(player.root);

  const camera = new THREE.PerspectiveCamera(46, 1, 0.06, 90);
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0, 0.5, 0.92);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  // dark corners and a little film grain, like security footage
  const film = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, time: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform float time; varying vec2 vUv;
      void main(){
        vec3 c = texture2D(tDiffuse, vUv).rgb;
        float d = length((vUv - 0.5) * vec2(1.05, 1.0));
        c *= 1.0 - 0.62 * smoothstep(0.34, 0.86, d);
        float n = fract(sin(dot(gl_FragCoord.xy + time * 61.0, vec2(12.9898, 78.233))) * 43758.5453);
        gl_FragColor = vec4(c + (n - 0.5) * 0.035, 1.0);
      }`,
  });
  composer.addPass(film);

  let quality = 1; // lowered automatically on slower graphics hardware
  function resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, w < 800 ? 1.5 : 2) * quality;
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    composer.setPixelRatio(dpr);
    composer.setSize(w, h);
    camera.aspect = w / h;
    // keep enough of the scene in view on tall phone screens
    camera.fov = w / h >= 1.3 ? 46 : Math.min(74, 46 + (1.3 - w / h) * 34);
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  // ---- state
  let current = 'title';
  let t = 0;
  let playing = false;
  let done = null;
  let talking = 0;
  let talkTarget = 0;
  let clock = 0;
  let desk = 0; // 0 = sitting height, 1 = standing
  let deskTarget = 0;
  let greet = 0; // seconds since she turned to say hello

  // Dim the shop lights as the player steps into the passage.
  function mood(k) {
    hemi.intensity = lerp(0.8, 0.3, k);
    sun.intensity = lerp(1.1, 0.12, k);
    scene.environmentIntensity = lerp(0.22, 0.12, k);
    scene.background.copy(sky).lerp(night, k);
    scene.fog.color.copy(scene.background);
    bloom.strength = lerp(0.3, 0.4, k);
  }

  function place(curve, u, headingFrom, headingTo, uIn = 0.12, uOut = 0.85) {
    const p = curve.getPointAt(u);
    const d = curve.getTangentAt(Math.min(0.995, Math.max(0.005, u)));
    let a = Math.atan2(d.x, d.z);
    a = turn(headingFrom, a, smooth(0, uIn, u));
    a = turn(a, headingTo, smooth(uOut, 1, u));
    player.root.position.copy(p);
    player.root.rotation.y = a;
    return u * curve.getLength();
  }

  const AWAY = Math.PI; // facing the back of the store
  const TO_HANDLE = Math.atan2(1.42 - 1.2, -5.93 + 5.5);
  const TO_CODER = Math.atan2(3.1 - 1.25, -14.5 + 13.45);

  function pose() {
    let camT = t;
    let turnK = 0;
    if (current === 'title') {
      store.setEntrance(0);
      store.setSecretDoor(0);
      place(ENTER_PATH, 0, AWAY, AWAY);
      player.set({ time: clock });
      mood(0);
    } else if (current === 'enter') {
      const u = smooth(0, 1, t / ENTER) * 0.4 + (Math.min(t, ENTER) / ENTER) * 0.6;
      const distance = place(ENTER_PATH, u, AWAY, AWAY);
      store.setEntrance(smooth(0, 0.8, t) - smooth(ENTER - 0.6, ENTER + 0.3, t));
      player.set({ distance, walk: smooth(0, 0.35, t) - smooth(ENTER - 0.4, ENTER, t), read: smooth(ENTER - 0.1, ENTER + 0.7, t), time: clock });
      mood(0);
    } else {
      const doorEnd = WALK_A + DOOR;
      const read = 1 - smooth(0, 0.5, t);
      let distance;
      let walk = 0;
      let reach = 0;
      if (t < doorEnd) {
        const s = Math.min(1, t / WALK_A);
        distance = place(TO_COOLER, s * 0.6 + smooth(0, 1, s) * 0.4, AWAY, TO_HANDLE);
        walk = smooth(0, 0.35, t) - smooth(WALK_A - 0.4, WALK_A, t);
        reach = smooth(WALK_A - 0.45, WALK_A + 0.1, t) - smooth(doorEnd - 0.85, doorEnd - 0.25, t);
      } else {
        const s = Math.min(1, (t - doorEnd) / WALK_B);
        distance = place(TO_ROOM, s * 0.6 + smooth(0, 1, s) * 0.4, TO_HANDLE, TO_CODER);
        walk = smooth(doorEnd, doorEnd + 0.35, t) - smooth(doorEnd + WALK_B - 0.45, doorEnd + WALK_B, t);
      }
      store.setEntrance(0);
      store.setSecretDoor(smooth(WALK_A + 0.15, doorEnd + 0.15, t));
      store.group.updateMatrixWorld();
      player.set({ distance, walk, reach, read, handle: store.handle, time: clock });
      mood(smooth(WALK_A + 0.5, WALK_A + DOOR + 1.1, t));
      const arrive = doorEnd + WALK_B;
      turnK = smooth(arrive - 0.4, arrive + 0.9, t);
    }
    secret.setTurn(turnK);
    secret.setDesk(smooth(0, 1, desk));
    secret.coder.set({ look: turnK, greet, talk: talking, time: clock });

    const [x, y, z, lx, ly, lz] = keyframes(SCENES[current].cam, camT);
    const sway = playing ? 0 : 1;
    // step back on tall screens so the whole sign fits, then ease in while walking
    const narrow = clamp01((1.3 - camera.aspect) / 0.84);
    const back = current === 'title' ? 1 : current === 'enter' ? 1 - smooth(0, 2.4, t) : 0;
    camera.position.set(x + Math.sin(clock * 0.5) * 0.025 * sway, y + Math.sin(clock * 0.7) * 0.015 * sway, z + back * narrow * 6.5);
    // on phones, aim between Suguna and her dog so both fit
    const pan = current === 'whoami' ? narrow * 0.34 * smooth(7.2, 8.9, t) : 0;
    camera.position.x += pan * 0.6;
    camera.lookAt(lx + pan, ly, lz);
  }

  function frame(dt) {
    clock += dt;
    if (current !== 'whoami') desk = deskTarget = 0;
    const step = calm.matches ? 1 : dt / 2.6; // a desk motor takes its time
    desk += Math.max(-step, Math.min(step, deskTarget - desk));
    talking += (talkTarget - talking) * Math.min(1, dt * 6);
    greet = current === 'whoami' && t > WALK_A + DOOR + WALK_B + 0.25 ? greet + dt : 0;
    if (playing) {
      t = Math.min(SCENES[current].length, t + dt);
      if (t >= SCENES[current].length) {
        playing = false;
        const cb = done;
        done = null;
        pose();
        cb?.();
      }
    }
    pose();
    film.uniforms.time.value = calm.matches ? 0 : clock % 10;
    store.update(clock, calm.matches);
    if (current === 'whoami') secret.update(clock, calm.matches, greet > 0 ? 1 : 0);
    // only draw, and light, the part of the world the camera can see
    const inside = current === 'whoami';
    store.group.visible = !(inside && t > 7);
    store.setOutdoorLights(!inside);
    secret.group.visible = inside && t > WALK_A;
    composer.render(dt);
  }

  let slow = 0;
  function watchSpeed(dt) {
    if (dt > 0.2) return; // tab was in the background
    slow = Math.max(0, slow + (dt > 0.02 ? 1 : -1));
    if (slow > 30 && quality > 0.5) {
      quality -= 0.15;
      slow = 0;
      resize();
    }
  }

  // Draw each lighting setup once now, so nothing stalls mid-walk later.
  for (const [name, at] of [['whoami', 1], ['whoami', 3.8], ['whoami', 8.9], ['title', 0]]) {
    current = name;
    t = at;
    frame(0);
  }

  const timer = new THREE.Timer();
  timer.connect(document);
  renderer.setAnimationLoop((now) => {
    timer.update(now);
    const dt = timer.getDelta();
    watchSpeed(dt);
    frame(Math.min(dt, 0.25)); // real time, so walks last the same on any device
  });

  return {
    get scene() {
      return current;
    },
    play(name) {
      current = name;
      t = 0;
      greet = 0;
      playing = true;
      return new Promise((resolve) => (done = resolve));
    },
    // cut to the first frame of a scene and hold there
    show(name) {
      current = name;
      t = 0;
      playing = false;
      done = null;
      greet = talking = 0;
    },
    skip() {
      if (playing) t = SCENES[current].length;
    },
    raiseDesk: (on) => (deskTarget = on ? 1 : 0),
    setTalking: (on) => (talkTarget = on ? 1 : 0),
    // development helper: freeze any scene at any moment
    seek(name, at) {
      current = name;
      t = at;
      playing = false;
      done = null;
      frame(0.016);
    },
    info: renderer.info,
    camera,
    draw: () => composer.render(0),
  };
}
