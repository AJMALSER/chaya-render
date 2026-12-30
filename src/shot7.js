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
import { loadCharacter, pose, tint } from './cast.js';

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

// ---- Shot 7 — the rain curtain tears open: headlights first, then the shape
async function buildShot7(T) {
  const s7 = s3;
  const z0 = -40;
  const roadX = ROAD.x(z0);
  const gy = terrainHeight(roadX, z0);
  s7.ground = new THREE.Vector3(roadX, gy, z0);

  // the shot is at night: pull the whole scene down, then let the headlights do the work
  scene.traverse((o) => { if (o.isLight) o.intensity *= 0.30; });
  const amb = new THREE.AmbientLight(0x223046, 0.42); scene.add(amb);

  // the car: a dark slab that only becomes a shape as the lights bite into the rain
  const car = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x0a0a0c, roughness: 0.32, metalness: 0.30 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.58, 4.30), bodyMat);
  body.position.y = 0.60; car.add(body);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.60, 0.52, 2.10), bodyMat);
  cabin.position.set(0, 1.12, -0.18); car.add(cabin);
  const screen = new THREE.Mesh(new THREE.BoxGeometry(1.50, 0.40, 0.04),
    new THREE.MeshStandardMaterial({ color: 0x9fb6c8, roughness: 0.08, metalness: 0.30, emissive: 0x2b3a48, emissiveIntensity: 0.9 }));
  screen.position.set(0, 1.12, 0.90); car.add(screen);
  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.30, 0.20, 0.06),
    new THREE.MeshStandardMaterial({ color: 0x1a1a1e, roughness: 0.5 }));
  grille.position.set(0, 0.52, 2.15); car.add(grille);
  for (const sx of [-0.62, 0.62]) {
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.10, 0.05, 16),
      new THREE.MeshStandardMaterial({ color: 0xfff3d0, emissive: 0xffeec0, emissiveIntensity: 3.0 }));
    lamp.rotation.x = Math.PI / 2; lamp.position.set(sx, 0.62, 2.17); car.add(lamp);
  }
  car.position.set(roadX, gy, z0 - 15.0);
  scene.add(car);
  s7.car = car;

  // the two beams: additive glows that bloom before the body reads
  s7.glows = [];
  for (const sx of [-0.62, 0.62]) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.blob, color: 0xfff0c8, transparent: true,
      opacity: 0.0, depthWrite: false, blending: THREE.AdditiveBlending }));
    sp.scale.set(0.34, 0.34, 1);
    sp.position.set(roadX + sx, gy + 0.62, z0 - 15.0 + 2.18);
    scene.add(sp);
    s7.glows.push(sp);
  }
  const beam = new THREE.SpotLight(0xffeec4, 0, 34, 0.42, 0.55, 1.2);
  beam.position.set(roadX, gy + 0.66, z0 - 12.9);
  beam.target.position.set(roadX, gy + 0.2, z0 + 6);
  scene.add(beam, beam.target);
  s7.beam = beam;

  // a rain curtain between the car and the lens, and a second one closer in
  s7.veils = [];
  for (const [dz, w, h, op] of [[-9.5, 16, 7, 0.55], [-5.0, 13, 6, 0.40], [-1.6, 10, 5, 0.26]]) {
    const v = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ map: T.rainVeil, color: 0xbfd0e0, transparent: true, opacity: op,
        depthWrite: false, side: THREE.DoubleSide }));
    v.position.set(roadX, gy + h * 0.42, z0 + dz);
    scene.add(v);
    s7.veils.push({ m: v, base: op, sp: 0.35 + Math.random() * 0.4 });
  }

  // wet ground under the beams
  const sheen = new THREE.Mesh(new THREE.PlaneGeometry(9, 22),
    new THREE.MeshStandardMaterial({ color: 0x0d1013, roughness: 0.16, metalness: 0.30,
      transparent: true, opacity: 0.85 }));
  sheen.rotation.x = -Math.PI / 2;
  sheen.position.set(roadX, gy + 0.012, z0 - 4);
  scene.add(sheen);

  // keep the world's own rain alive: this shot is the rain
  if (window.__dbg) {
    if (window.__dbg.rainMid) window.__dbg.rainMid.visible = true;
    if (window.__dbg.rainNear) window.__dbg.rainNear.visible = true;
  }
  window.__s7 = s7;
  return s7;
}

function updateShot(t) {
  const s7 = window.__s7;
  const a = Math.min(1, Math.max(0, t / (window.__DUR || 4)));
  const e = a * a * (3 - 2 * a);
  const g = s7.ground;
  // low, close to the road, looking straight down it
  camera.position.set(g.x + 0.35, g.y + 0.62, g.z + 3.2);
  camera.lookAt(new THREE.Vector3(g.x - 0.1, g.y + 0.95, g.z - 14.0));
  camera.updateMatrixWorld();

  // the car closes from 15 m to 6 m; the lights come up first
  const dist = 15.0 - 9.0 * e;
  s7.car.position.z = g.z - dist;
  const lit = Math.min(1, Math.max(0, (t - 0.15) / 1.10));
  for (const sp of s7.glows) {
    sp.position.z = g.z - dist + 2.18;
    sp.material.opacity = 0.55 * lit;
    const sc = (0.22 + 0.30 * lit) * (1 + 0.08 * Math.sin(t * 9.0));
    sp.scale.set(sc, sc, 1);
  }
  s7.beam.intensity = 14 * lit;
  s7.beam.position.z = g.z - dist + 2.1;
  // the curtain drifts toward the lens and thins as the car breaks through it
  s7.veils.forEach((v, i) => {
    v.m.position.z = g.z + [-9.5, -5.0, -1.6][i] + 0.55 * e;
    v.m.material.opacity = v.base * (0.75 + 0.25 * Math.sin(t * v.sp * 6.0));
    v.m.material.map.offset.y = (t * v.sp) % 1;
  });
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
    const amb = new THREE.AmbientLight(0xffd9b0, 0.55); scene.add(amb);
    const key = new THREE.PointLight(0xffe2bd, 4.5, 14, 2); key.position.copy(camera.position).add(new THREE.Vector3(0.9, 1.5, 0.5)); scene.add(key);
    const fill = new THREE.PointLight(0xbfd4ff, 2.2, 10, 2); fill.position.copy(camera.position).add(new THREE.Vector3(-1.3, 0.9, -0.5)); scene.add(fill);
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
  await buildShot7(T);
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
