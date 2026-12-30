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

// ---- Shot 15 — one sip: the head bows, and for a moment the face lets go
async function buildShot15(T) {
  const s15 = {};
  const z0 = -21.5, x0 = ROAD.x(z0) + 3.4;
  const gy = terrainHeight(x0, z0);

  const ch = await loadCharacter('/models/modular_men_Suit.glb');
  tint(ch, { skin: '#5a3d2b', cloth: '#0a0b0d', cloth2: '#08090a', trousers: '#0c0d0f' });
  pose(ch, { armL: 80, armR: 80, elbowL: 6, elbowR: 6, chest: -1, headPitch: -1 });
  ch.root.position.set(x0, gy, z0);
  ch.root.rotation.y = 1.35;
  scene.add(ch.root);
  ch.root.updateMatrixWorld(true);
  s15.man = ch;
  const headB = ch.bones['Head'] || ch.bones.Head;
  const hp = headB.getWorldPosition(new THREE.Vector3());
  const fwd = new THREE.Vector3(Math.sin(ch.root.rotation.y), 0, Math.cos(ch.root.rotation.y));
  const right = new THREE.Vector3(Math.cos(ch.root.rotation.y), 0, -Math.sin(ch.root.rotation.y));
  s15.hp = hp; s15.fwd = fwd; s15.right = right;

  const card = new THREE.Mesh(new THREE.PlaneGeometry(8, 8),
    new THREE.MeshBasicMaterial({ color: 0x05070a, side: THREE.DoubleSide }));
  card.position.copy(hp).addScaledVector(fwd, -0.55);
  card.position.y = hp.y + 0.1;
  card.rotation.y = ch.root.rotation.y;
  scene.add(card);

  const rim = new THREE.PointLight(0xbfd6ee, 2.0, 1.5, 2);
  rim.position.copy(hp).addScaledVector(right, -0.32).addScaledVector(fwd, 0.12).add(new THREE.Vector3(0, 0.30, 0));
  scene.add(rim);
  s15.rim = rim;

  // the tumbler comes to his mouth in his right hand
  const glass = new THREE.Group();
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.030, 0.082, 16, 1, true),
    new THREE.MeshStandardMaterial({ color: 0xd8d2c6, roughness: 0.18, transparent: true, opacity: 0.40, side: THREE.DoubleSide }));
  glass.add(cup);
  const tea = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.027, 0.056, 14),
    new THREE.MeshStandardMaterial({ color: 0x6b3a18, roughness: 0.3 }));
  tea.position.y = -0.012; glass.add(tea);
  scene.add(glass);
  s15.glass = glass;

  // hand to the mouth, then the glass rides just in front of the lips
  const mouth = hp.clone().addScaledVector(fwd, 0.10).add(new THREE.Vector3(0, -0.055, 0));
  const e2 = reach(ch, 'R', mouth.clone().addScaledVector(right, -0.030).add(new THREE.Vector3(0, -0.010, 0)));
  s15.reachErr = [0, e2];
  s15.hL = ch.bones['Hand.L'] || ch.bones.HandL;
  s15.hR = ch.bones['Hand.R'] || ch.bones.HandR;
  ch.root.updateMatrixWorld(true);

  // the smile that comes at the end, as in Shot 11
  const smileG = new THREE.Group();
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.0045, 5, 16, Math.PI * 0.9),
    new THREE.MeshBasicMaterial({ color: 0x1d100c }));
  smile.rotation.z = -Math.PI / 2 - (Math.PI * 0.9) / 2;
  smileG.add(smile);
  smileG.visible = false;
  scene.add(smileG);
  s15.smile = smileG;

  if (window.__dbg) {
    if (window.__dbg.rainNear) window.__dbg.rainNear.visible = true;
    if (window.__dbg.rainMid) window.__dbg.rainMid.visible = true;
  }
  window.__s15 = s15;
  return s15;
}

function updateShot(t) {
  const s15 = window.__s15;
  const a = Math.min(1, Math.max(0, t / (window.__DUR || 3.2)));
  const e = a * a * (3 - 2 * a);
  const hp = s15.hp, fwd = s15.fwd, right = s15.right;

  // the glass tips toward the mouth, then away again
  const tip = Math.min(1, Math.max(0, (t - 0.5) / 1.4));
  const tt = tip * tip * (3 - 2 * tip);
  const hl = s15.hL.getWorldPosition(new THREE.Vector3());
  const hr = s15.hR.getWorldPosition(new THREE.Vector3());
  s15.glass.position.copy(hr).addScaledVector(fwd, 0.048).add(new THREE.Vector3(0, 0.045 - 0.012 * tt, 0));
  s15.glass.rotation.z = 0.10 + 0.22 * tt;

  // the head bows into the sip
  const headB = s15.man.bones['Head'] || s15.man.bones.Head;
  if (headB) headB.rotation.x = THREE.MathUtils.degToRad(-1 + 6 * tt);

  // the smile arrives last, small
  const sm0 = Math.min(1, Math.max(0, (t - 1.9) / 1.0));
  const sm = sm0 * sm0 * (3 - 2 * sm0);
  const mpos = hp.clone().addScaledVector(fwd, 0.095).add(new THREE.Vector3(0, -0.150, 0));
  s15.smile.position.copy(mpos);
  s15.smile.rotation.y = s15.man.root.rotation.y;
  const ss = 0.5 + 0.5 * sm;
  s15.smile.scale.set(ss, ss * (0.35 + 0.65 * sm), 1);
  s15.smile.visible = sm > 0.03;

  const cp = hp.clone().addScaledVector(fwd, 0.95 - 0.10 * e).addScaledVector(right, 0.10);
  cp.y = hp.y - 0.02;
  camera.position.copy(cp);
  camera.lookAt(hp.x, hp.y - 0.10, hp.z);
  camera.updateMatrixWorld();
  if (window.__frameOn) window.__frameOn(camera);
  s15.rim.intensity = 2.0 * (0.93 + 0.07 * Math.sin(t * 2.1));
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
  await buildShot15(T);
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
