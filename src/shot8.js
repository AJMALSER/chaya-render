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

// ---- Shot 8 — in the dark behind: John's hand and jaw only. A finger moves; the car stops.
async function buildShot8(T) {
  const s8 = {};
  const z0 = -40;
  const roadX = ROAD.x(z0);
  const gy = terrainHeight(roadX, z0);
  s8.ground = new THREE.Vector3(roadX, gy, z0);

  renderer.toneMappingExposure = 0.46;   // the shot is nearly black: jaw edge and knuckles only
  // night: drop everything, then rebuild only what this shot needs
  scene.traverse((o) => { if (o.isLight) o.intensity *= 0.12; });
  if (window.__dbg) {
    if (window.__dbg.rainNear) window.__dbg.rainNear.visible = false;
    if (window.__dbg.rainMid) window.__dbg.rainMid.visible = false;
    if (window.__dbg.veils) window.__dbg.veils.forEach((v) => { v.visible = false; });
  }

  // the car shell: a dark box that fills the frame, with a window strip on the right
  const shellMat = new THREE.MeshStandardMaterial({ color: 0x0a0b0d, roughness: 0.55, metalness: 0.2, side: THREE.DoubleSide });
  const shell = new THREE.Mesh(new THREE.BoxGeometry(3.0, 1.9, 3.8), shellMat);
  shell.position.set(roadX, gy + 0.95, z0 - 8.0);
  s8.shell = shell;   // not added: the night world is already dark, the box only blocked the frame
  // window: a plane just outside the shell on the +x side, showing rain streaks that stop with the car
  const winMat = new THREE.MeshBasicMaterial({ map: T.rainVeil, color: 0x9fb4c8, transparent: true, opacity: 0.5, depthWrite: false });
  const win = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.72), winMat);
  win.rotation.y = -Math.PI / 2;
  win.position.set(roadX + 1.01, gy + 1.10, z0 - 8.4);
  scene.add(win);
  s8.win = win;

  // John: dark suit, seated, seen three-quarter from behind so the face never lands on the lens
  const ch = await loadCharacter('/models/modular_men_Suit.glb');
  tint(ch, { skin: '#6d4a33', cloth: '#141518', cloth2: '#0e0f11', trousers: '#101114' });
  pose(ch, { armL: 84, armR: 88, elbowL: 6, elbowR: 10, shoulderFwdL: -6, shoulderFwdR: -14,
             elbowFwdL: 30, elbowFwdR: 48, chest: -2, headYaw: 64, headPitch: 2 });
  ch.root.position.set(roadX + 0.30, gy + 0.62, z0 - 8.35);
  ch.root.rotation.y = -2.28;          // three-quarter away: jaw and cheek edge catch the rim, not the face
  scene.add(ch.root);
  ch.root.updateMatrixWorld(true);
  s8.john = ch;
  const hand = ch.bones['Hand.R'] || ch.bones.HandR;
  s8.hand = hand ? hand.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3(roadX + 0.55, gy + 1.05, z0 - 7.9);
  const head = ch.bones['Head'] || ch.bones.Head;
  s8.jaw = head ? head.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3(roadX + 0.28, gy + 1.55, z0 - 8.3);

  // rim light from behind-left, cold, plus a weak warm bounce from the floor
  const rim = new THREE.DirectionalLight(0xa8ccf0, 2.1);
  rim.position.set(s8.jaw.x - 1.6, s8.jaw.y + 0.7, s8.jaw.z - 1.4);
  rim.target.position.copy(s8.jaw);
  scene.add(rim, rim.target);
  const bounce = new THREE.PointLight(0x4a3420, 1.5, 3.2, 2);
  bounce.position.set(s8.hand.x + 0.35, s8.hand.y - 0.45, s8.hand.z + 0.5);
  scene.add(bounce);
  s8.rim = rim;

  window.__s8 = s8;
  return s8;
}

function updateShot(t) {
  const s8 = window.__s8;
  const a = Math.min(1, Math.max(0, t / (window.__DUR || 3.2)));
  const e = a * a * (3 - 2 * a);
  // camera sits low and close, between the jaw and the hand, drifting in a little
  const ry = s8.john.root.rotation.y;
  const fwd = new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry));
  const right = new THREE.Vector3(Math.cos(ry), 0, -Math.sin(ry));
  const mid = s8.jaw.clone().lerp(s8.hand, 0.50);
  const cam = s8.hand.clone()
    .add(right.clone().multiplyScalar(1.62 - 0.10 * e))
    .add(fwd.clone().multiplyScalar(0.62));
  cam.y = s8.jaw.y - 0.26 - 0.03 * e;
  camera.position.copy(cam);
  camera.lookAt(mid);
  camera.updateMatrixWorld();
  if (window.__frameOn) window.__frameOn(camera);

  // one finger moves once: the whole hand lifts a few millimetres and settles
  const tap = Math.max(0, Math.sin(Math.min(1, Math.max(0, (t - 0.9) / 0.9)) * Math.PI));
  if (s8.handBone === undefined) {
    s8.handBone = s8.john.bones['Hand.R'] || s8.john.bones.HandR || null;
  }
  if (s8.handBone) {
    if (!s8.handRest) s8.handRest = s8.handBone.rotation.clone();
    s8.handBone.rotation.x = s8.handRest.x - tap * 0.10;
    s8.handBone.rotation.z = s8.handRest.z + tap * 0.06;
  }
  // the rain on the glass runs, slows and stops as the car comes to rest at 2.3 s
  const stop = Math.min(1, Math.max(0, (t - 1.9) / 0.5));
  const speed = 1 - stop;
  s8.win.material.map.offset.y = (s8.win.material.map.offset.y || 0) - 0.0;
  s8.win.material.map.offset.x = (0.9 * Math.max(0, t - 0.4) - 0.45 * Math.max(0, t - 1.9)) % 1;
  s8.win.material.opacity = 0.50 * (1 - 0.25 * stop);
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
  await buildShot8(T);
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
