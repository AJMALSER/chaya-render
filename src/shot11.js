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

// ---- Shot 10 — the shining shoe in the mud: the mud will not touch him
// ---- Shot 11 — the umbrella snaps open; as it rises: an eye, then a small smile
async function buildShot11(T) {
  const s11 = {};
  const z0 = -40;
  const roadX = ROAD.x(z0);
  const gy = terrainHeight(roadX, z0);
  s11.ground = new THREE.Vector3(roadX, gy, z0);

  const ch = await loadCharacter('/models/modular_men_Suit.glb');
  tint(ch, { skin: '#6d4a33', cloth: '#101114', cloth2: '#0c0d0f', trousers: '#141519' });
  pose(ch, { armL: 84, armR: 96, elbowL: 6, elbowR: 26, shoulderFwdL: 0, shoulderFwdR: -18,
             elbowFwdL: 4, elbowFwdR: 34, chest: -2, headYaw: 6, headPitch: -3 });
  ch.root.position.set(roadX, gy, z0);
  ch.root.rotation.y = 2.62;
  scene.add(ch.root);
  ch.root.updateMatrixWorld(true);
  s11.john = ch;
  const headB = ch.bones['Head'] || ch.bones.Head;
  const headPos = headB ? headB.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3(roadX, gy + 1.62, z0);
  s11.head = headPos;
  const handB = ch.bones['Hand.R'] || ch.bones.HandR;
  s11.hand = handB ? handB.getWorldPosition(new THREE.Vector3()) : headPos.clone().add(new THREE.Vector3(0.25, -0.35, 0.1));

  // the umbrella: canopy (a cone shell), shaft, ferrule; the canopy opens from a closed spike
  const um = new THREE.Group();
  const clothMat = new THREE.MeshStandardMaterial({ color: 0x0b0c0e, roughness: 0.30, metalness: 0.10, side: THREE.DoubleSide });
  const canopy = new THREE.Mesh(new THREE.ConeGeometry(0.58, 0.30, 14, 1, true), clothMat);
  canopy.position.y = 0.16;
  um.add(canopy);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.95, 8),
    new THREE.MeshStandardMaterial({ color: 0x2a2c30, roughness: 0.35, metalness: 0.5 }));
  shaft.position.y = -0.34; um.add(shaft);
  const spike = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.07, 8),
    new THREE.MeshStandardMaterial({ color: 0x3a3d42, roughness: 0.3, metalness: 0.6 }));
  spike.position.y = 0.36; um.add(spike);
  um.position.copy(headPos).add(new THREE.Vector3(0, 0.52, 0));
  scene.add(um);
  s11.umbrella = um;
  s11.canopy = canopy;
  s11.headB = headB;

  // a small mouth so the smile can land: the models carry no mouth of their own
  const smileG = new THREE.Group();
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.027, 0.0050, 5, 16, Math.PI * 0.9),
    new THREE.MeshBasicMaterial({ color: 0x1d100c }));
  smile.rotation.z = -Math.PI / 2 - (Math.PI * 0.9) / 2;
  smileG.add(smile);
  scene.add(smileG);
  s11.smile = smileG;

  // one soft key on the face, cool rim from the street: the eye has to read under the rim
  const key = new THREE.PointLight(0xffe6c4, 3.0, 2.6, 2);
  key.position.copy(headPos).add(new THREE.Vector3(0.55, 0.35, 0.75));
  scene.add(key);
  const rim = new THREE.PointLight(0xa9c8e8, 2.2, 2.6, 2);
  rim.position.copy(headPos).add(new THREE.Vector3(-0.55, 0.5, -0.55));
  scene.add(rim);
  s11.key = key;
  window.__s11 = s11;
  return s11;
}

function updateShot(t) {
  const s11 = window.__s11;
  const a = Math.min(1, Math.max(0, t / (window.__DUR || 3.2)));
  const e = a * a * (3 - 2 * a);
  const h = s11.head;
  // low, close, looking up: the rim lifts and the eye comes out from under it
  const ry = s11.john.root.rotation.y;
  const fwd = new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry));
  const right = new THREE.Vector3(Math.cos(ry), 0, -Math.sin(ry));
  const cp = h.clone().addScaledVector(fwd, 1.16 - 0.10 * e).addScaledVector(right, 0.16);
  cp.y = h.y - 0.02 + 0.03 * e;
  camera.position.copy(cp);
  camera.lookAt(h.x, h.y + 0.14 + 0.05 * e, h.z);
  camera.updateMatrixWorld();
  if (window.__frameOn) window.__frameOn(camera);

  // snap open at 0.35 s, then the whole thing rides up 0.34 m
  const open = Math.min(1, Math.max(0, (t - 0.30) / 0.30));
  const o = open * open * (3 - 2 * open);
  const sc = 0.10 + 0.90 * o;
  s11.canopy.scale.set(sc, 0.35 + 0.65 * o, sc);
  const rise = Math.min(1, Math.max(0, (t - 0.55) / 1.6));
  const rr = rise * rise * (3 - 2 * rise);
  s11.umbrella.position.copy(h).addScaledVector(right, -0.44).add(new THREE.Vector3(0, 0.50 + 0.34 * rr, 0));
  s11.umbrella.rotation.z = 0.22 - 0.10 * rr;

  // the smile arrives late and small: the corners lift a little
  const sm0 = Math.min(1, Math.max(0, (t - 1.30) / 1.10));
  const sm = sm0 * sm0 * (3 - 2 * sm0);
  if (s11.headB) {
    const hp = s11.headB.getWorldPosition(new THREE.Vector3());
    s11.smile.position.copy(hp).addScaledVector(fwd, 0.082).add(new THREE.Vector3(0, 0.026, 0));
    s11.smile.rotation.y = ry;
    const ss = 0.45 + 0.55 * sm;
    s11.smile.scale.set(ss, ss * (0.30 + 0.70 * sm), 1);
    s11.smile.visible = sm > 0.02;
  }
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
  await buildShot11(T);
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
