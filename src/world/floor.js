import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';

// A soft mirror laid over the floors: polished vinyl inside, wet asphalt outside.
export function makeGloss() {
  const gloss = new Reflector(new THREE.PlaneGeometry(40, 48), {
    textureWidth: 640,
    textureHeight: 400,
    multisample: 0,
    clipBias: 0.002,
    shader: {
      name: 'FloorGloss',
      uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, strength: { value: 1 } },
      vertexShader: /* glsl */ `
        uniform mat4 textureMatrix;
        varying vec4 vUvp;
        varying vec3 vWorld;
        void main() {
          vUvp = textureMatrix * vec4(position, 1.0);
          vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D tDiffuse;
        uniform float strength;
        varying vec4 vUvp;
        varying vec3 vWorld;
        void main() {
          vec2 uv = vUvp.xy / vUvp.w;
          float outside = smoothstep(7.9, 8.3, vWorld.z);
          vec2 p = vWorld.xz;
          float puddle = sin(p.x * 1.3 + sin(p.y * 0.9) * 1.7) * sin(p.y * 1.7 + sin(p.x * 0.7) * 1.4);
          uv += outside * vec2(sin(p.y * 38.0), sin(p.x * 31.0)) * 0.0016;
          float spread = mix(0.0035, 0.006, outside);
          vec3 sum = vec3(0.0);
          float total = 0.0;
          for (int i = -3; i <= 3; i++) {
            for (int j = -1; j <= 1; j++) {
              float w = 1.0 / (1.0 + float(i * i) * 0.35 + float(j * j));
              sum += min(texture2D(tDiffuse, uv + vec2(float(j) * 0.6, float(i)) * spread).rgb, vec3(2.0)) * w;
              total += w;
            }
          }
          float facing = abs(normalize(cameraPosition - vWorld).y);
          float fresnel = mix(0.16, 0.72, pow(1.0 - facing, 3.0));
          float wet = mix(1.0, 0.45 + 0.75 * smoothstep(-0.35, 0.5, puddle), outside);
          gl_FragColor = vec4(sum / total, fresnel * wet * strength);
        }`,
    },
  });
  gloss.material.transparent = true;
  gloss.material.depthWrite = false;
  gloss.rotation.x = -Math.PI / 2;
  gloss.position.set(0, 0.024, 1);
  return gloss;
}
