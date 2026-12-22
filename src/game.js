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
import { buildElevator, LIFT_X } from './world/elevator.js';
import { buildFreezer } from './world/freezer.js';
import { buildLibrary } from './world/library.js';
import { buildTill, CART_REACH } from './world/till.js';
import { buildDairy } from './world/dairy.js';
import { buildSemicolon } from './world/semicolon.js';
import { makeBrowse, FREEZERS, LIBRARY } from './browse.js';
import { ROUTES, TAKE } from './journeys.js';
import { loadPeople } from './world/people.js';
import { makePlayer, makeCoder } from './world/cast.js';
import { clamp01, keyframes, smooth, lerp } from './world/helpers.js';

const turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
const PARTS = { store: false, secret: false, lift: false, freezer: false, library: false, outdoors: false };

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
  const lift = buildElevator(scene);
  const freezer = buildFreezer(scene);
  const library = buildLibrary(scene);
  const till = buildTill(store.group);
  const dairy = buildDairy(store.group);
  const semicolon = buildSemicolon(store.group);
  let served = 0; // cartons of milk so far
  // places with things in them to open
  const browsing = {
    projects: { room: freezer, press: false, ...makeBrowse(FREEZERS) },
    education: { room: library, press: true, ...makeBrowse(LIBRARY) },
  };
  const here = () => (arrived() ? browsing[current] : undefined);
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
  let journey = ROUTES.title.title; // how she got, or is getting, to `current`
  let seen = PARTS;
  let t = 0;
  let playing = false;
  let done = null;
  let talking = 0;
  let talkTarget = 0;
  let clock = 0;
  let desk = 0; // 0 = sitting height, 1 = standing
  let deskTarget = 0;
  // the elevator's journey: storey to storey, `t` seconds in
  let ride = { from: 0, to: 0, t: 0, length: 0 };
  let rideDone = null;
  const parked = (floor) => ({ from: floor, to: floor, t: 0, length: 0 });
  let greet = 0; // seconds since she turned to say hello
  const arrived = () => t >= journey.length;

  // Dim the shop lights as the player steps into the passage.
  function mood(k) {
    hemi.intensity = lerp(0.8, 0.3, k);
    sun.intensity = lerp(1.1, 0.12, k);
    scene.environmentIntensity = lerp(0.22, 0.12, k);
    scene.background.copy(sky).lerp(night, k);
    scene.fog.color.copy(scene.background);
    bloom.strength = lerp(0.3, 0.4, k);
  }

  const held = new THREE.Vector3();
  const slot = new THREE.Vector3();

  // Position and heading at a fraction `u` of a walk.
  function stand({ curve, a0, a1, uIn, uOut }, u) {
    const p = curve.getPointAt(u);
    const d = curve.getTangentAt(Math.min(0.995, Math.max(0.005, u)));
    let a = Math.atan2(d.x, d.z);
    a = turn(a0, a, smooth(0, uIn, u));
    a = turn(a, a1, smooth(uOut, 1, u));
    return { p, a };
  }
  function place(path, u) {
    const { p, a } = stand(path, u);
    player.root.position.copy(p);
    player.root.rotation.y = a;
    return u * path.curve.getLength();
  }

  // Where the elevator is, how far its gate is open, and what she is doing about it.
  function rideNow() {
    const { from, to, t: r, length } = ride;
    if (!length) return { at: to, gate: to ? 1 : 0, press: 0, moving: 0 };
    const shut = from ? 0.9 : 0.55;
    const opens = length - 1.1;
    const k = clamp01((r - shut) / (opens - shut));
    return {
      at: lerp(from, to, smooth(0, 1, smooth(0, 1, k)) * 0.5 + smooth(0, 1, k) * 0.5),
      gate: Math.max(from ? 1 - smooth(0.1, 0.9, r) : 0, to ? smooth(opens, length - 0.1, r) : 0),
      press: smooth(0, 0.4, r) * (1 - smooth(0.65, 1.15, r)),
      moving: smooth(0, 0.12, k) * (1 - smooth(0.9, 1, k)),
    };
  }

  // `centre` slides a phone's picture left, to put an open book in the middle
  function aside(k, centre = 0) {
    const [w, h] = [window.innerWidth, window.innerHeight];
    if (w > 900) camera.setViewOffset(w, h, k * 215, 0, w, h);
    else camera.setViewOffset(w, h, centre * w * 0.13, k * h * 0.23, w, h);
  }

  // Place everything for the moment `t` of the current journey.
  function pose() {
    const cab = rideNow();
    const { parts, shots } = journey;
    const part = parts.findLast((p) => t >= p.start);
    const local = t - part.start;

    // a door can still be swinging shut while she is on to the next leg
    const door = (name) => Math.max(...parts.map((p) => p[name]?.(t - p.start) ?? 0));
    store.setEntrance(door('entrance'));
    store.setSecretDoor(door('secret'));
    store.setStaffDoor(door('staff'));
    dairy.setDoor(door('milkDoor'));
    freezer.setCurtain(door('curtain'));
    library.setShelf(door('shelf'));
    const shopping = here()?.now();
    freezer.setDoors((current === 'projects' && shopping?.open) || {});
    library.setOpen((current === 'education' && shopping?.open) || {});
    if (seen.library) library.group.updateMatrixWorld();
    if (seen.freezer) freezer.group.updateMatrixWorld();
    store.group.updateMatrixWorld();
    lift.set({ at: cab.at, gate: cab.gate, call: ride.to });
    lift.lobby.set({ doors: door('landing'), ...part.lobby?.(local), level: seen.store ? smooth(0.1, 1, door('staff')) : 1 });
    lift.group.updateMatrixWorld();

    const path = part.walks.findLast((w) => local >= w.from) ?? part.walks[0];
    let distance = place(path, path.at(local));
    let walk = 0;
    for (const w of part.walks) walk += smooth(w.from, w.from + 0.35, local) - smooth(w.to - 0.4, w.to, local);
    let hand = null;
    let reach = 0;
    for (const p of parts) for (const h of p.hands ?? []) {
      const k = smooth(h.from, h.held, t - p.start) - smooth(h.let, h.to, t - p.start);
      if (k > 0) [hand, reach] = [h, k];
    }
    if (shopping) {
      player.root.position.copy(shopping.position);
      player.root.rotation.y = shopping.angle;
      ({ distance, walk, reach } = shopping);
    }
    const pressing = ride.length > 0;
    // the cart rolls ahead of her while she pushes it, and otherwise stays where she left it
    const rolling = part.walks.find((w) => w.pushing && local >= w.from);
    const take = part.take?.(local) ?? -1;
    let cart = typeof part.park === 'function' ? part.park(local) : part.park;
    if (rolling) {
      const { p, a } = stand(rolling, rolling.at(local));
      cart = { x: p.x + Math.sin(a) * CART_REACH, z: p.z + Math.cos(a) * CART_REACH, a };
    }
    const tidied = typeof part.park === 'function' && cart !== part.park(0); // put back by the doors, empty
    till.set(cart, part.till?.(local) ?? -1, (id) => tidied || (id === 'milk' && take >= 0 && take < TAKE.drop));
    // the milk: served, turned round, carried and put in the cart
    player.root.updateMatrixWorld();
    dairy.set({
      time: clock, cow: part.milk?.(local) ?? -1, flip: part.flip?.(local) ?? -1, take, times: TAKE, again: served > 1,
      waiting: current === 'milk' && arrived(), angle: player.root.rotation.y,
      held: player.root.localToWorld(held.set(-0.1, 0.98, 0.36)), slot: till.slot('milk', slot),
    });
    if (take > 0 && take < TAKE.done) [hand, reach] = [{ on: 'carton' }, smooth(0.05, TAKE.reach, take) - smooth(TAKE.drop, TAKE.done, take)];
    const targets = { cooler: store.handle, staff: store.staffHandle, call: lift.lobby.call, shelf: library.tap, milk: dairy.handle, carton: dairy.grab };
    player.set({
      distance, walk, time: clock,
      read: part.read?.(local) ?? 0,
      push: part.push?.(local) ?? 0,
      reach: pressing ? cab.press : reach,
      press: pressing || (shopping ? here().press : !!hand?.press),
      handle: pressing ? lift.press : shopping ? (reach > 0 ? here().room.handle(shopping.at) : null) : targets[hand?.on] ?? null,
    });
    mood(part.mood?.(local) ?? 0);
    const turnK = part.turn?.(local) ?? 0;
    secret.setTurn(turnK);
    secret.setDesk(smooth(0, 1, desk));
    secret.coder.set({ look: turnK, greet, talk: talking, time: clock });

    const [x, y, z, lx, ly, lz] = keyframes(shots.findLast((s) => t >= s[0][0]) ?? shots[0], t);
    const sway = playing ? 0 : 1;
    // step back on tall screens so the whole sign fits, then ease in while walking
    const narrow = clamp01((1.3 - camera.aspect) / 0.84);
    const back = current === 'title' ? 1 : current === 'enter' ? 1 - smooth(0, 2.4, t) : current === 'leave' ? smooth(journey.length - 2.4, journey.length, t) : 0;
    camera.position.set(x + Math.sin(clock * 0.5) * 0.025 * sway, y + Math.sin(clock * 0.7) * 0.015 * sway, z + back * narrow * 6.5);
    // on phones, aim between Suguna and her dog so both fit
    const pan = current === 'whoami' ? narrow * 0.34 * smooth(journey.length - 1.7, journey.length, t) : 0;
    camera.position.x += pan * 0.6;
    camera.lookAt(lx + pan, ly, lz);
    if (current === 'experience' && cab.at > 0) {
      // lean out over the threshold while the gate is open; shudder a little on the move
      const out = smooth(0.25, 1, cab.gate);
      const shake = calm.matches ? 0 : cab.moving * 0.004;
      camera.position.set(LIFT_X + Math.sin(clock * 31) * shake + Math.sin(clock * 0.5) * 0.02, lerp(1.55, 1.6, out) + Math.sin(clock * 43) * shake, lerp(-10.5, -12.8, out) + narrow * 0.4 * out);
      camera.lookAt(LIFT_X, lerp(1.55, 1.2, out), -16.7);
      // slide the picture aside to make room for the job details
      aside(out);
    } else if (browsing[current]) {
      if (shopping) {
        const c = shopping.cam;
        const drift = calm.matches ? 0 : 1;
        camera.position.set(c.x + Math.sin(clock * 0.5) * 0.02 * drift, c.y + Math.sin(clock * 0.7) * 0.012 * drift, c.z);
        camera.rotation.set(c.pitch, c.yaw, 0, 'YXZ');
      }
      const book = current === 'education' && shopping ? Math.max(0, ...Object.values(shopping.open)) : 0;
      aside(smooth(journey.length - 1.6, journey.length, t), smooth(0, 0.4, book));
    } else if (current === 'contact') {
      // a phone needs to stand further back to fit the counter in
      if (part.till && x < -6) camera.position.x -= narrow * 1.1;
      aside(smooth(journey.length - 1.6, journey.length, t));
    } else if (camera.view?.enabled) camera.clearViewOffset();
  }

  function frame(dt) {
    clock += dt;
    if (current !== 'whoami') deskTarget = 0;
    if (!seen.secret) desk = 0;
    const step = calm.matches ? 1 : dt / 2.6; // a desk motor takes its time
    desk += Math.max(-step, Math.min(step, deskTarget - desk));
    talking += (talkTarget - talking) * Math.min(1, dt * 6);
    greet = current === 'whoami' && t > journey.length - 1.05 ? greet + dt : 0;
    browsing[current]?.step(dt);
    if (ride.length) {
      ride.t = Math.min(ride.length, ride.t + dt);
      if (ride.t >= ride.length) {
        ride = parked(ride.to);
        const cb = rideDone;
        rideDone = null;
        cb?.();
      }
    }
    if (playing) {
      t = Math.min(journey.length, t + dt);
      if (t >= journey.length) {
        playing = false;
        const cb = done;
        done = null;
        pose();
        cb?.();
      }
    }
    // only draw, and light, the part of the world the camera can see
    const part = journey.parts.findLast((p) => t >= p.start);
    seen = { ...PARTS, ...part.see(t - part.start) };
    semicolon.set(arrived() || !playing ? current : null, clock, dt);
    pose();
    film.uniforms.time.value = calm.matches ? 0 : clock % 10;
    store.update(clock, calm.matches);
    if (seen.secret) secret.update(clock, calm.matches, greet > 0 ? 1 : 0);
    const riding = current === 'experience' && arrived();
    const { at, moving } = rideNow();
    if (seen.lift) lift.update(clock, calm.matches, moving);
    lift.group.visible = seen.lift;
    lift.lobby.group.visible = !riding;
    // the floor's shine belongs to the ground you are standing on, so it fades between storeys
    const shine = riding ? 1 - smooth(0, 0.06, Math.abs(at - Math.round(at))) : 1;
    gloss.material.uniforms.strength.value = seen.lift && !seen.store ? shine * 0.55 : 1;
    gloss.visible = shine > 0;
    store.group.visible = seen.store;
    store.setOutdoorLights(seen.outdoors);
    secret.group.visible = seen.secret;
    freezer.group.visible = seen.freezer;
    freezer.showAll(!!part.curtain);
    freezer.showCurtain(seen.store || seen.freezer);
    store.hideChill(seen.freezer);
    freezer.sway(clock, calm.matches);
    if (seen.freezer) freezer.update(clock, calm.matches);
    library.group.visible = seen.library;
    library.showShelf(seen.store || seen.library);
    store.hideDusk(seen.library);
    if (seen.library) library.update(clock, calm.matches);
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
  const warm = (to, from, at, floor = 0) => {
    current = to;
    journey = ROUTES[to][from];
    t = at;
    ride = parked(floor);
    frame(0);
  };
  const tour = (to) => {
    const { parts, length } = ROUTES[to].enter;
    for (const p of parts) for (const k of [0.3, 0.75]) warm(to, 'enter', p.start + p.length * k);
    warm(to, 'enter', length);
  };
  // everything in the freezer and the library comes into view at once, so load all of it here
  const everything = (room, on) => room.group.traverse((n) => (n.frustumCulled = !on && !n.isInstancedMesh));
  till.fill(['whoami', 'experience', 'projects', 'education', 'milk']);
  tour('whoami');
  tour('experience');
  for (const floor of [1, 2, 3]) warm('experience', 'enter', 99, floor);
  everything(freezer, true);
  tour('projects');
  everything(freezer, false);
  everything(library, true);
  tour('education');
  for (const book of [0, 1]) {
    browsing.education.reset(book);
    frame(0);
  }
  browsing.education.reset();
  everything(library, false);
  tour('contact');
  tour('milk');
  till.fill(['mystery']);
  frame(0);
  till.fill([]);
  warm('title', 'title', 0);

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
    // walk to a place from wherever she is now
    play(name) {
      journey = ROUTES[name][current] ?? Object.values(ROUTES[name])[0];
      current = name;
      if (name === 'milk') served++;
      t = 0;
      greet = 0;
      playing = true;
      ride = parked(0);
      rideDone = null;
      browsing[name]?.reset();
      return new Promise((resolve) => (done = resolve));
    },
    skip() {
      if (playing) t = journey.length;
      if (ride.length) ride.t = ride.length;
      browsing[current]?.skip();
    },
    // take the elevator to a floor; resolves once the gate is open
    ride(floor) {
      if (ride.length || ride.to === floor) return Promise.resolve();
      const from = ride.to;
      if (calm.matches) {
        ride = parked(floor);
        return Promise.resolve();
      }
      ride = { from, to: floor, t: 0, length: (from ? 0.9 : 0.55) + 1.5 + 0.75 * Math.abs(floor - from) + 1.1 };
      return new Promise((resolve) => (rideDone = resolve));
    },
    // walk to a freezer or book and open it (null closes up and steps back); resolves once it is open
    browse(i) {
      const place = browsing[current];
      const finished = place.go(i);
      if (calm.matches) place.skip();
      return finished;
    },
    // which freezer or book is at this point of the window?
    itemAt(x, y) {
      return here() === undefined ? null : here().room.pick((x / window.innerWidth) * 2 - 1, 1 - (y / window.innerHeight) * 2, camera);
    },
    // is the carton of milk waiting to be clicked, and is it at this point of the window?
    cartonAt: (x, y) => current === 'milk' && arrived() && dairy.hit((x / window.innerWidth) * 2 - 1, 1 - (y / window.innerHeight) * 2, camera),
    // the hunt for the semicolon
    hunt: (on) => semicolon.hunt(on),
    get hunting() {
      return semicolon.hunting;
    },
    semicolonAt: (x, y) => semicolon.hit((x / window.innerWidth) * 2 - 1, 1 - (y / window.innerHeight) * 2, camera),
    foundSemicolon() {
      semicolon.found();
      dairy.found();
      till.found();
      store.returnSemicolon();
    },
    // what is in the cart: the places she has been
    fillCart: (ids) => till.fill(ids),
    raiseDesk: (on) => (deskTarget = on ? 1 : 0),
    setTalking: (on) => (talkTarget = on ? 1 : 0),
    // development helper: freeze any scene at any moment
    seek(name, from, at, floor = 0, door = null) {
      browsing[name]?.reset(door);
      ride = parked(floor);
      journey = ROUTES[name][from];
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
