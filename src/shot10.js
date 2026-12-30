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
async function buildShot10(T) {
  const s10 = {};
  const z0 = -40;
  const roadX = ROAD.x(z0);
  const gy = terrainHeight(roadX, z0);
  s10.ground = new THREE.Vector3(roadX, gy, z0);

  // wet mud that has pulled back from the shoe: a shallow ring of water, then dry ground
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.20, 0.52, 40),
    new THREE.MeshStandardMaterial({ color: 0x1d1a16, roughness: 0.06, metalness: 0.15, transparent: true, opacity: 0.92 }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(roadX, gy + 0.008, z0);
  scene.add(ring);
  const mud = new THREE.Mesh(new THREE.CircleGeometry(0.52, 40),
    new THREE.MeshStandardMaterial({ color: 0x2a2118, roughness: 0.35, metalness: 0.05 }));
  mud.rotation.x = -Math.PI / 2;
  mud.position.set(roadX, gy + 0.006, z0);
  scene.add(mud);

  // the shoe comes off a real character mesh: primitives always read as stacked boxes at this scale
  const ch = await loadCharacter('/models/modular_men_Suit.glb');
  tint(ch, { skin: '#6d4a33', cloth: '#101114', cloth2: '#0c0d0f', trousers: '#141519' });
  pose(ch, { armL: 86, armR: 86, elbowL: 6, elbowR: 6, shoulderFwd: 0, elbowFwdL: 4, elbowFwdR: 4, chest: 0, headPitch: -6 });
  ch.root.position.set(roadX, gy, z0 + 0.10);
  ch.root.rotation.y = 2.55;
  scene.add(ch.root);
  ch.root.updateMatrixWorld(true);
  const foot = (ch.bones['Foot.R'] || ch.bones.FootR || ch.bones['Toe.R'] || ch.bones.ToeR);
  const footPos = foot ? foot.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3(roadX, gy + 0.06, z0);
  s10.foot = footPos;
  s10.ch = ch;
  s10.shoe = ch.root;

  // rain hitting the water ring: a handful of expanding rings, staggered
  s10.drops = [];
  for (let i = 0; i < 7; i++) {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.02, 0.026, 22),
      new THREE.MeshBasicMaterial({ color: 0xbfd0dc, transparent: true, opacity: 0.0, side: THREE.DoubleSide, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    const ang = i * 0.9, rad = 0.24 + (i % 3) * 0.07;
    m.position.set(roadX + Math.cos(ang) * rad, gy + 0.012, z0 + Math.sin(ang) * rad);
    scene.add(m);
    s10.drops.push({ m, t0: i * 0.37 });
  }

  // one hard key from above-right for the specular on the leather, plus a cool sky fill
  const key = new THREE.SpotLight(0xfff2dc, 26, 3.2, 0.55, 0.5, 1.4);
  key.position.set(roadX + 0.55, gy + 1.25, z0 - 0.35);
  key.target.position.set(roadX, gy + 0.05, z0);
  key.castShadow = true;
  key.shadow.mapSize.set(512, 512);
  scene.add(key, key.target);
  s10.key = key;
  window.__s10 = s10;
  return s10;
}

function updateShot(t) {
  const s10 = window.__s10;
  const a = Math.min(1, Math.max(0, t / (window.__DUR || 3.2)));
  const e = a * a * (3 - 2 * a);
  const g = s10.ground;
  // lens down at the puddle, just above the water, pushing in a little
  const f = s10.foot;
  camera.position.set(f.x + 0.50 - 0.05 * e, f.y + 0.29, f.z + 0.84 - 0.07 * e);
  camera.lookAt(f.x - 0.02, f.y + 0.03, f.z + 0.02);
  camera.updateMatrixWorld();
  if (window.__frameOn) window.__frameOn(camera);

  for (const d of s10.drops) {
    const lt = ((t - d.t0) % 1.9);
    const k = Math.max(0, Math.min(1, lt / 1.9));
    const sc = 1 + 3 * k;
    d.m.scale.set(sc, sc, sc);
    d.m.material.opacity = 0.30 * (1 - k);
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
  await buildShot10(T);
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
