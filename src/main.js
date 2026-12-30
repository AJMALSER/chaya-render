import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { buildTextures, loadRealTextures } from './tex.js';
import { buildWorld } from './world.js';

const W = 1080, H = 1920;
const canvas = document.getElementById('c');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false });
renderer.setPixelRatio(1);
renderer.setSize(W, H, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, W / H, 0.1, 800);

// ---------------------------------------------------------------- grade ----
const GRADE = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uRes: { value: new THREE.Vector2(W, H) },
    uVig: { value: 0.42 },
    uGrain: { value: 0.030 }
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uTime, uVig, uGrain; uniform vec2 uRes;
    varying vec2 vUv;
    void main(){
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      vec2 d = vUv - 0.5;
      float vig = smoothstep(0.92, 0.18, length(d * vec2(1.02, 0.92)));
      c *= mix(1.0 - uVig, 1.0, vig);
      float l = dot(c, vec3(0.299, 0.587, 0.114));
      c = mix(c, c * vec3(0.93, 1.0, 1.07), (1.0 - l) * 0.30);
      c = mix(c, c * vec3(1.045, 1.0, 0.955), l * 0.22);
      float g = fract(sin(dot(vUv * uRes + uTime * 31.0, vec2(12.9898, 78.233))) * 43758.5453);
      c += (g - 0.5) * uGrain;
      gl_FragColor = vec4(c, 1.0);
    }
  `
};
class GradePass extends Pass {
  constructor() {
    super();
    this.material = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.clone(GRADE.uniforms),
      vertexShader: GRADE.vertexShader, fragmentShader: GRADE.fragmentShader,
      depthTest: false, depthWrite: false
    });
    this.fsQuad = new FullScreenQuad(this.material);
  }
  render(renderer, writeBuffer, readBuffer) {
    this.material.uniforms.tDiffuse.value = readBuffer.texture;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.fsQuad.render(renderer);
  }
}

// ------------------------------------------------------------- camera rig --
// Shot 1: high above the treetops, slowly tilting down to the road and the shop.
let POS_KEYS = [
  [0.0, new THREE.Vector3(7.0, 24.0, 44.0)],
  [0.34, new THREE.Vector3(4.6, 19.5, 34.0)],
  [0.66, new THREE.Vector3(2.9, 13.0, 21.0)],
  [0.86, new THREE.Vector3(2.2, 7.2, 9.5)],
  [1.0, new THREE.Vector3(1.6, 4.1, 3.2)]
];
let TGT_KEYS = [
  [0.0, new THREE.Vector3(1.5, 11.0, -55.0)],
  [0.34, new THREE.Vector3(0.0, 6.5, -42.0)],
  [0.66, new THREE.Vector3(-3.4, 2.2, -22.0)],
  [0.86, new THREE.Vector3(-4.2, 1.9, -16.0)],
  [1.0, new THREE.Vector3(-4.3, 1.55, -12.6)]
];

function aimAtShop(sp) {
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  POS_KEYS = [
    [0.0, V(7.0, 24.0, 44.0)],
    [0.34, V(4.6, 19.5, 34.0)],
    [0.62, V(sp.x + 13.0, 12.0, sp.z + 24.0)],
    [0.86, V(sp.x + 12.0, 5.2, sp.z + 11.5)],
    [1.0, V(sp.x + 8.8, 1.80, sp.z + 7.2)]
  ];
  TGT_KEYS = [
    [0.0, V(1.5, 11.0, -55.0)],
    [0.34, V(0.0, 6.5, -42.0)],
    [0.62, V(sp.x + 1.0, 4.2, sp.z + 2.0)],
    [0.86, V(sp.x + 1.1, 2.2, sp.z + 0.8)],
    [1.0, V(sp.x + 0.7, 2.45, sp.z + 0.7)]
  ];
}

function sampleKeys(keys, t) {
  if (t <= keys[0][0]) return keys[0][1].clone();
  for (let i = 1; i < keys.length; i++) {
    if (t <= keys[i][0]) {
      const [t0, v0] = keys[i - 1], [t1, v1] = keys[i];
      let a = (t - t0) / (t1 - t0);
      a = a * a * (3 - 2 * a);
      return v0.clone().lerp(v1, a);
    }
  }
  return keys[keys.length - 1][1].clone();
}

let world = null, composer = null, bloom = null, grade = null;
let errors = [];
window.__errors = errors;

function buildPost() {
  const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, depthBuffer: true, stencilBuffer: false });
  composer = new EffectComposer(renderer, rt);
  composer.setPixelRatio(1);
  composer.setSize(W, H);
  composer.addPass(new RenderPass(scene, camera));
  bloom = new UnrealBloomPass(new THREE.Vector2(W * 0.5, H * 0.5), 0.50, 0.75, 0.80);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  grade = new GradePass();
  composer.addPass(grade);
}

function setCamera(t) {
  const pos = sampleKeys(POS_KEYS, t);
  const tgt = sampleKeys(TGT_KEYS, t);
  // tiny hand-held float so the frame is not mechanical
  pos.x += Math.sin(t * 0.9) * 0.05;
  pos.y += Math.sin(t * 1.3 + 1.0) * 0.04;
  camera.position.copy(pos);
  camera.lookAt(tgt);
  camera.updateMatrixWorld();
}

function renderAt(t) {
  // camera keys are normalised 0..1; t arrives in seconds of the shot
  const DUR = window.__DUR || 4;
  setCamera(Math.max(0, Math.min(1, t / DUR)));
  world.update(t, camera);
  if (grade) grade.material.uniforms.uTime.value = t;
  if (composer) composer.render(0.016);
  else renderer.render(scene, camera);
}

async function boot() {
  const T = buildTextures();
  await loadRealTextures(T);
  world = buildWorld(scene, T, renderer);
  if (world.shop) aimAtShop(world.shop.position);
  buildPost();
  // static sun shadows: render the shadow map once instead of every frame
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  // one warm-up render so shaders compile before the frame loop starts
  renderAt(0);
  window.__ready = true;
  window.__stats = world.stats;
  window.__renderFrame = (t) => { renderAt(t); return true; };
}

boot().catch((e) => {
  errors.push(String(e && e.stack || e));
  window.__errors = errors;
});
