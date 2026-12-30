// Shot 3 — "ബാബുവിന്റെ കൈകൾ, ചായ ഒഴിക്കുന്നു, ആവി, പിന്നെ ഒരു ചിരി"
// Babu's hands at the counter: the kettle tilts, tea pours into the glass, steam, then he smiles.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { buildTextures, loadRealTextures } from './tex.js';
import { buildWorld, frondGeometry, ROAD, terrainHeight } from './world.js';
import { loadCharacter, pose, tint, reach } from './cast.js';

const W = 1080, H = 1920;
const ARM_REST = {};   // bind-pose arm quaternions, captured before the first pose() call
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false });
renderer.setPixelRatio(1);
renderer.setSize(W, H, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
const Q = new URLSearchParams(location.search);
const FAST = Q.get('fast') === '1';
const NOPOST = Q.get('nopost') === '1';
const NOENV = Q.get('noenv') === '1';
const ENVSIZE = +(Q.get('envsize') || 0);   // rebuild the IBL from a smaller equirect
const NOSHADOW = Q.get('noshadow') === '1' || FAST;
renderer.shadowMap.enabled = !NOSHADOW;              // shadows are baked once; off in the fast profile
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(38, W / H, 0.05, 800);

const GRADE = {
  uniforms: {
    tDiffuse: { value: null }, uTime: { value: 0 },
    uRes: { value: new THREE.Vector2(W, H) }, uVig: { value: 0.46 }, uGrain: { value: 0.032 }
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uTime, uVig, uGrain; uniform vec2 uRes;
    varying vec2 vUv;
    void main(){
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      vec2 d = vUv - 0.5;
      float vig = smoothstep(0.92, 0.16, length(d * vec2(1.02, 0.92)));
      c *= mix(1.0 - uVig, 1.0, vig);
      float l = dot(c, vec3(0.299, 0.587, 0.114));
      c = mix(c, c * vec3(0.94, 1.0, 1.06), (1.0 - l) * 0.28);
      c = mix(c, c * vec3(1.05, 1.0, 0.95), l * 0.24);
      float g = fract(sin(dot(vUv * uRes + uTime * 31.0, vec2(12.9898, 78.233))) * 43758.5453);
      c += (g - 0.5) * uGrain;
      gl_FragColor = vec4(c, 1.0);
    }`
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

let world = null, composer = null, grade = null, bloom = null;
const errors = [];
window.__errors = errors;

// ---------------------------------------------------------------- props ----
const dropState = { drops: [], steam: [], ring: null };

const s3 = {};

// ---- Shot 14 — only the eye. No blink. Three seconds of not blinking.
async function buildShot14(T) {
  const s14 = {};
  const z0 = -21.5, x0 = ROAD.x(z0) + 3.4;
  const gy = terrainHeight(x0, z0);

  const ch = await loadCharacter('/models/modular_men_Suit.glb');
  tint(ch, { skin: '#5a3d2b', cloth: '#0a0b0d', cloth2: '#08090a', trousers: '#0c0d0f' });
  pose(ch, { armL: 80, armR: 80, elbowL: 6, elbowR: 6, chest: -1, headPitch: -2 });
  ch.root.position.set(x0, gy, z0);
  ch.root.rotation.y = 1.35;
  scene.add(ch.root);
  ch.root.updateMatrixWorld(true);
  s14.man = ch;
  const headB = ch.bones['Head'] || ch.bones.Head;
  const hp = headB.getWorldPosition(new THREE.Vector3());
  const fwd = new THREE.Vector3(Math.sin(ch.root.rotation.y), 0, Math.cos(ch.root.rotation.y));
  const right = new THREE.Vector3(Math.cos(ch.root.rotation.y), 0, -Math.sin(ch.root.rotation.y));
  s14.hp = hp; s14.fwd = fwd; s14.right = right;

  // the night closes in behind him: a black card, so nothing of the street reads
  const card = new THREE.Mesh(new THREE.PlaneGeometry(8, 8),
    new THREE.MeshBasicMaterial({ color: 0x05070a, side: THREE.DoubleSide }));
  card.position.copy(hp).addScaledVector(fwd, -0.55);
  card.position.y = hp.y + 0.1;
  card.rotation.y = ch.root.rotation.y;
  scene.add(card);

  // one cold edge on the brow and the eye, almost nothing else
  const rim = new THREE.PointLight(0xbfd6ee, 1.9, 1.3, 2);
  rim.position.copy(hp).addScaledVector(right, -0.30).addScaledVector(fwd, 0.10).add(new THREE.Vector3(0, 0.34, 0));
  scene.add(rim);
  const fill = new THREE.PointLight(0xffc98c, 0.0, 1.4, 2);
  fill.position.copy(hp).addScaledVector(fwd, 0.55).add(new THREE.Vector3(0, -0.10, 0));
  scene.add(fill);
  s14.rim = rim;

  // a catchlight in the eye: without it the eye is a dead slab at this distance
  const glint = new THREE.Mesh(new THREE.SphereGeometry(0.0090, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0xf2f7ff }));
  scene.add(glint);
  s14.glint = glint;

  if (window.__dbg) {
    if (window.__dbg.rainNear) window.__dbg.rainNear.visible = true;
    if (window.__dbg.rainMid) window.__dbg.rainMid.visible = true;
  }
  window.__s14 = s14;
  return s14;
}

function updateShot(t) {
  const s14 = window.__s14;
  const a = Math.min(1, Math.max(0, t / (window.__DUR || 3.2)));
  const e = a * a * (3 - 2 * a);
  const hp = s14.hp, fwd = s14.fwd, right = s14.right;
  const eye = hp.clone().addScaledVector(fwd, 0.075).addScaledVector(right, 0.030).add(new THREE.Vector3(0, 0.045, 0));
  // a slow push, and the head comes a hair toward the lens
  const cp = eye.clone().addScaledVector(fwd, 0.86 - 0.10 * e).addScaledVector(right, 0.05);
  cp.y = eye.y + 0.005;
  camera.position.copy(cp);
  camera.lookAt(eye.x, eye.y - 0.005, eye.z);
  camera.updateMatrixWorld();
  if (window.__frameOn) window.__frameOn(camera);
  s14.rim.intensity = 1.9 * (0.92 + 0.08 * Math.sin(t * 2.3));
  // the catchlight sits on the eye and drifts a hair with the push-in
  s14.glint.position.copy(eye).addScaledVector(fwd, 0.032).addScaledVector(right, -0.006 + 0.002 * e);
  s14.glint.scale.setScalar(0.9 + 0.25 * e);
  return true;
}

function drawFrame() {
  if (NOPOST) renderer.render(scene, camera); else composer.render(0.016);
}

function buildPost() {
  const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, depthBuffer: true, stencilBuffer: false });
  composer = new EffectComposer(renderer, rt);
  composer.setPixelRatio(1);
  composer.setSize(W, H);
  composer.addPass(new RenderPass(scene, camera));
  const bloomScale = FAST ? 0.28 : 0.5;
  bloom = new UnrealBloomPass(new THREE.Vector2(W * bloomScale, H * bloomScale), 0.42, 0.8, 0.82);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  grade = new GradePass();
  composer.addPass(grade);
}

async function boot() {
  const T = buildTextures();
  await loadRealTextures(T);
  world = buildWorld(scene, T, renderer);
  if (NOENV) {
    // environment map off: stand in for it with a warm ambient plus a key and a fill, tuned by eye,
    // and clamp metalness so brass and glass do not turn black with no environment to reflect
    scene.environment = null; scene.environmentIntensity = 0;
    const amb = new THREE.AmbientLight(0xffd9b0, 0.85); scene.add(amb);
    const key = new THREE.PointLight(0xffe2bd, 6.0, 9, 2); key.position.copy(camera.position).add(new THREE.Vector3(0.4, 0.9, 0.2)); scene.add(key);
    const fill = new THREE.PointLight(0xbfd4ff, 1.4, 7, 2); fill.position.copy(camera.position).add(new THREE.Vector3(-1.0, 0.6, -0.6)); scene.add(fill);
    scene.traverse((o) => {
      if (!o.isMesh || !o.material) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) { if (m && m.isMeshStandardMaterial) { m.metalness = Math.min(m.metalness ?? 0, 0.3); m.envMapIntensity = 0; } }
    });
  }
  if (Q.get('grass') === 'lambert') {
    scene.traverse((o) => {
      if (o.isInstancedMesh) {
        const m = o.material;
        o.material = new THREE.MeshLambertMaterial({ color: m.color ? m.color.clone() : 0x445533, map: m.map || null, transparent: !!m.transparent, alphaTest: m.alphaTest || 0, side: m.side });
      }
    });
  }
  if (Q.get('grass') === '0') {
    scene.traverse((o) => { if (o.isInstancedMesh) o.visible = false; });
  }
  if (ENVSIZE) {
    const src = T.skyEquirect;
    const c = document.createElement('canvas');
    c.width = ENVSIZE; c.height = ENVSIZE / 2;
    c.getContext('2d').drawImage(src.image, 0, 0, c.width, c.height);
    const small = new THREE.CanvasTexture(c);
    small.mapping = THREE.EquirectangularReflectionMapping;
    small.colorSpace = THREE.SRGBColorSpace;
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromEquirectangular(small).texture;
  }
  // the camera sits inside the shop: the near rain layer and rain veils would fill the frame
  if (window.__dbg) {
    if (window.__dbg.rainNear) window.__dbg.rainNear.visible = false;
    if (window.__dbg.veils) window.__dbg.veils.forEach((v) => { v.visible = false; });
    if (window.__dbg.splashes) window.__dbg.splashes.visible = false;
  }
  await buildShot14(T);
  buildPost();
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = !FAST;
  if (FAST && window.__dbg && window.__dbg.rainMid) window.__dbg.rainMid.visible = false;
  updateShot(0);
  world.update(0, camera);
  composer.render(0.016);
  window.__ready = true;
  window.__renderFrame = (t) => {
    const DUR = window.__DUR || 4;
    updateShot(t);
    world.update(t, camera);
    if (grade) grade.material.uniforms.uTime.value = t;
    drawFrame();
    return true;
  };
}

boot().catch((e) => { errors.push(String(e && e.stack || e)); window.__errors = errors; });
