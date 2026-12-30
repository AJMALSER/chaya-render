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

// ---- Shot 13 — the glass in both hands at the counter: he will not drink it yet
async function buildShot13(T) {
  const s13 = {};
  const shop = world.shop;
  shop.updateMatrixWorld(true);
  const L = (x, y, z) => shop.localToWorld(new THREE.Vector3(x, y, z));
  s13.L = L;
  s13.floorY = shop.position.y + 0.14;
  shop.userData.lampScale = 0.55;
  // the counter top is a pale slab right under the lens: it blows out and blooms
  shop.traverse((o) => {
    if (!o.isMesh || !o.material || !o.material.color) return;
    const bb = new THREE.Box3().setFromObject(o);
    const sz = bb.getSize(new THREE.Vector3());
    const wide = sz.x > 3.0 || sz.z > 3.0;
    if (wide && bb.max.y > 0.90 && bb.max.y < 1.12) {   // the counter top slab
      o.material = o.material.clone();
      o.material.color.setHex(0x5c4e3e);
      o.material.envMapIntensity = 0.15;
      o.material.roughness = 0.85;
    }
  });
  renderer.toneMappingExposure = 0.84;   // the pale counter top blows out at full exposure

  // he stands at the counter, facing it
  const p = L(-0.15, 0, -0.55);
  const ch = await loadCharacter('/models/modular_men_Suit.glb');
  tint(ch, { skin: '#5d4030', cloth: '#101114', cloth2: '#0c0d0f', trousers: '#141519' });
  pose(ch, { armL: 74, armR: 74, elbowL: 4, elbowR: 4, chest: 3, headPitch: 5, headYaw: 3 });
  ch.root.position.set(p.x, s13.floorY, p.z);
  ch.root.rotation.y = shop.rotation.y + Math.PI;
  scene.add(ch.root);
  ch.root.updateMatrixWorld(true);
  s13.man = ch;
  const hL = ch.bones['Hand.L'] || ch.bones.HandL;
  const hR = ch.bones['Hand.R'] || ch.bones.HandR;
  const headB = ch.bones['Head'] || ch.bones.Head;
  s13.hL = hL; s13.hR = hR; s13.headB = headB;

  // both hands to the glass: solve the arms instead of guessing angles
  {
    const hp = headB.getWorldPosition(new THREE.Vector3());
    const fwd = new THREE.Vector3(Math.sin(ch.root.rotation.y), 0, Math.cos(ch.root.rotation.y));
    const rt = new THREE.Vector3(fwd.z, 0, -fwd.x);
    const tgt = hp.clone().addScaledVector(fwd, 0.17).add(new THREE.Vector3(0, -0.27, 0));
    const e1 = reach(ch, 'L', tgt.clone().addScaledVector(rt, 0.045));
    const e2 = reach(ch, 'R', tgt.clone().addScaledVector(rt, -0.045));
    ch.root.updateMatrixWorld(true);
    s13.reachErr = [e1, e2];
  }

  // the tumbler of tea, held in both hands
  const glass = new THREE.Group();
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.037, 0.031, 0.085, 16, 1, true),
    new THREE.MeshStandardMaterial({ color: 0xd8d2c6, roughness: 0.18, metalness: 0.0, transparent: true, opacity: 0.42, side: THREE.DoubleSide }));
  glass.add(cup);
  const tea = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.028, 0.062, 14),
    new THREE.MeshStandardMaterial({ color: 0x6b3a18, roughness: 0.25, metalness: 0.05, transparent: true, opacity: 0.9 }));
  tea.position.y = -0.008; glass.add(tea);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.004, 14),
    new THREE.MeshStandardMaterial({ color: 0xb9b2a6, roughness: 0.4 }));
  base.position.y = -0.044; glass.add(base);
  scene.add(glass);
  s13.glass = glass;

  // steam: a few soft sprites drifting up off the tea
  const steam = [];
  for (let i = 0; i < 7; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: T.blob, color: 0xf3e6d2, transparent: true, opacity: 0.0, depthWrite: false, blending: THREE.AdditiveBlending
    }));
    sp.scale.set(0.10, 0.10, 1);
    sp.userData = { t: i / 7, x: (Math.random() - 0.5) * 0.03 };
    scene.add(sp);
    steam.push(sp);
  }
  s13.steam = steam;

  // light: the counter bulb above, a cool edge from the street behind him
  const key = new THREE.PointLight(0xffcf9a, 2.4, 3.0, 2);
  key.position.copy(L(0.85, 2.72, -0.95));
  scene.add(key);
  const rim = new THREE.PointLight(0xa8c6e8, 7.0, 6, 2);
  rim.position.copy(L(0.2, 2.0, 2.6));
  scene.add(rim);

  if (window.__dbg && window.__dbg.rainMid) window.__dbg.rainMid.visible = true;
  window.__s13 = s13;
  return s13;
}

function updateShot(t) {
  const s13 = window.__s13;
  const a = Math.min(1, Math.max(0, t / (window.__DUR || 3.2)));
  const e = a * a * (3 - 2 * a);
  const L = s13.L;
  // the glass rides in both hands
  const hl = s13.hL.getWorldPosition(new THREE.Vector3());
  const hr = s13.hR.getWorldPosition(new THREE.Vector3());
  const mid = hl.clone().add(hr).multiplyScalar(0.5);
  s13.glass.position.copy(mid).add(new THREE.Vector3(0, 0.045, 0));

  // steam drifts up and fades
  s13.steam.forEach((sp, i) => {
    const ph = (t * 0.42 + sp.userData.t) % 1;
    sp.position.set(s13.glass.position.x + sp.userData.x * (1 + ph * 2.2),
                    s13.glass.position.y + 0.05 + ph * 0.30,
                    s13.glass.position.z + Math.sin(ph * 5 + i) * 0.012);
    sp.material.opacity = 0.26 * Math.sin(Math.PI * ph) * (0.6 + 0.4 * Math.sin(t * 3 + i));
    sp.scale.setScalar(0.07 + ph * 0.13);
  });

  const cp = L(0.58, 1.36, -2.62 + 0.26 * e);
  camera.position.copy(cp);
  camera.lookAt(mid.x, mid.y + 0.10, mid.z);
  camera.updateMatrixWorld();
  if (window.__frameOn) window.__frameOn(camera);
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
  await buildShot13(T);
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
