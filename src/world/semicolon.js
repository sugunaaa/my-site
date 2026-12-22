import * as THREE from 'three';
import { mesh, smooth } from './helpers.js';

// The missing semicolon. It is somewhere different each time she stops in the store.
const HIDING = {
  byCooler: [[1.95, 0, -5.68], -0.3],
  byStaff: [[-3.5, 0, -5.68], -0.2],
  byFreezer: [[7.0, 0, -5.6], -0.1],
  byLibrary: [[8.35, 0, -3.1], -1.5],
};

export function buildSemicolon(store) {
  const g = new THREE.Group();
  store.add(g);
  const pink = new THREE.MeshStandardMaterial({ color: '#ff5fa6', emissive: '#ff2f88', emissiveIntensity: 0.35, roughness: 0.35 });
  const body = new THREE.Group();
  g.add(body);
  mesh(new THREE.SphereGeometry(0.042, 24, 18), pink, 0, 0.2, 0, body);
  // a comma: a dot with a tail curling away
  const tail = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0.085, 0), new THREE.Vector3(0.038, 0.045, 0), new THREE.Vector3(-0.024, 0.004, 0));
  for (let i = 0; i <= 14; i++) mesh(new THREE.SphereGeometry(0.042 * (1 - i / 14) ** 0.6 + 0.004, 18, 14), pink, ...tail.getPoint(i / 14).toArray(), body);
  const white = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const dark = new THREE.MeshBasicMaterial({ color: '#1a0a12' });
  for (const s of [-1, 1]) {
    mesh(new THREE.SphereGeometry(0.0125, 14, 10), white, s * 0.016, 0.206, 0.034, body, false);
    mesh(new THREE.SphereGeometry(0.0065, 10, 8), dark, s * 0.016, 0.205, 0.0445, body, false);
  }
  g.visible = false;
  const ray = new THREE.Raycaster();
  // easier to click than it is to see
  const target = new THREE.Sphere();
  let hunting = false;
  let since = -1; // seconds since it was found

  return {
    get hunting() {
      return hunting;
    },
    hunt: (on) => ((hunting = on), (since = -1)),
    set(place, time, dt) {
      const spot = HIDING[place];
      if (since >= 0) since += dt;
      g.visible = !!spot && (hunting || (since >= 0 && since < 2.4));
      if (!g.visible) return;
      g.position.set(...spot[0]);
      g.rotation.y = spot[1];
      const hop = since < 0 ? 0 : Math.abs(Math.sin(since * 5)) * 0.32 * (1 - smooth(1.4, 2.2, since));
      body.position.y = hop + 0.006 * Math.sin(time * 2.2);
      body.rotation.set(0, since < 0 ? 0.3 * Math.sin(time * 0.8) : since * 9, 0.06 * Math.sin(time * 1.7));
      body.scale.setScalar(since < 0 ? 1 : 1 - smooth(1.9, 2.4, since));
    },
    hit(x, y, camera) {
      if (!hunting || !g.visible) return false;
      ray.setFromCamera(new THREE.Vector2(x, y), camera);
      target.center.copy(g.position).y += 0.12;
      target.radius = 0.2;
      return ray.ray.intersectsSphere(target);
    },
    found() {
      hunting = false;
      since = 0;
    },
  };
}
