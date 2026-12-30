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

async function buildShot6(T) {
  const shop = world.shop;
  const counter = shop.localToWorld(new THREE.Vector3(0.05, 1.01, -1.30));   // counter top, measured off world.js: y 0.98+0.06/2, z -D/2+1.5
  s3.counter = counter;

  // ---- Shot 6: a tyre throws a wall of muddy water across the road
  const z0 = -40.0;
  const roadX = ROAD.x(z0);
  const gy = terrainHeight(roadX, z0);
  s3.ground = new THREE.Vector3(roadX, gy, z0);

  const puddleMat = new THREE.MeshStandardMaterial({ color: 0x2b241c, roughness: 0.52, metalness: 0.0, transparent: true, opacity: 0.85 });
  const puddle = new THREE.Mesh(new THREE.CircleGeometry(1.6, 36), puddleMat);
  puddle.rotation.x = -Math.PI / 2;
  puddle.scale.set(1, 0.62, 1);
  puddle.position.set(roadX, gy + 0.02, z0);
  scene.add(puddle);

  const tyreMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1c, roughness: 0.75, metalness: 0.0 });
  const tyre = new THREE.Group();
  const rubber = new THREE.Mesh(new THREE.TorusGeometry(0.30, 0.115, 12, 28), tyreMat);
  rubber.rotation.z = 0;
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.18, 20),
    new THREE.MeshStandardMaterial({ color: 0x6a6a6e, roughness: 0.4, metalness: 0.35 }));
  hub.rotation.x = Math.PI / 2;
  tyre.add(rubber, hub);
  tyre.position.set(roadX - 2.4, gy + 0.33, z0);
  scene.add(tyre);
  s3.tyre = tyre;

  const wallMat = new THREE.MeshStandardMaterial({ color: 0xa07a4c, roughness: 0.42, metalness: 0.0,
    emissive: 0x241a0e, emissiveIntensity: 0.6,
    alphaMap: T.mist, transparent: true, opacity: 0.0, side: THREE.DoubleSide, depthWrite: false });
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.0, 1, 1), wallMat);
  wall.position.set(roadX, gy, z0);
  scene.add(wall);
  s3.wall = wall;

  s3.spray = [];
  for (let i = 0; i < 60; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.blob, color: 0xa08a68, transparent: true, opacity: 0, depthWrite: false }));
    const sc = 0.05 + Math.random() * 0.13;
    sp.scale.set(sc, sc, 1);
    scene.add(sp);
    s3.spray.push({ sp, vx: (Math.random() - 0.25) * 2.4, vy: 1.5 + Math.random() * 2.6, vz: (Math.random() - 0.5) * 1.3, seed: Math.random() });
  }

  return s3;
}

function updateShot(t) {
  const a = Math.min(1, Math.max(0, t / (window.__DUR || 4)));
  const e = a * a * (3 - 2 * a);
  const g = s3.ground;
  const camA = new THREE.Vector3(g.x + 0.02, g.y + 0.62, g.z + 3.10);
  const camB = new THREE.Vector3(g.x + 0.01, g.y + 0.58, g.z + 2.85);
  camera.position.lerpVectors(camA, camB, e);
  camera.lookAt(new THREE.Vector3(g.x, g.y + 0.74 + 0.05 * e, g.z - 0.30));
  camera.updateMatrixWorld();

  // the tyre sweeps left to right through the puddle
  const tp = Math.min(1, Math.max(0, (t - 0.35) / 2.00));
  s3.tyre.position.set(g.x - 0.78 + 1.56 * tp, g.y + 0.33, g.z + 0.12);
  s3.tyre.rotation.z = -tp * 9.5;

  // the sheet of muddy water rises as the tyre passes, then drops away
  const rise = Math.min(1, Math.max(0, (t - 1.00) / 0.55));
  const fall = t > 2.90 ? Math.max(0, 1 - (t - 2.90) / 1.00) : 1;
  const hgt = 1.40 * rise * fall;
  s3.wall.scale.set(1.65 + 0.35 * rise, Math.max(0.001, hgt), 1);
  s3.wall.position.set(g.x, g.y + hgt * 0.5 - 0.06, g.z - 0.38);
  s3.wall.material.opacity = 0.92 * rise * fall;

  for (const d of s3.spray) {
    const lt = Math.max(0, t - 1.25);
    if (lt <= 0 || lt > 2.1) { d.sp.material.opacity = 0; continue; }
    const py = g.y + 0.2 + d.vy * lt - 4.9 * lt * lt * 0.5;
    d.sp.position.set(g.x + 0.4 + d.vx * lt, Math.max(g.y + 0.03, py), g.z + d.vz * lt);
    d.sp.material.opacity = Math.max(0, 0.8 * (1 - lt / 2.1));
  }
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
  await buildShot6(T);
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
