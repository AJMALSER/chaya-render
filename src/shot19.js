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

// ---- Shot 19 — ജീപ്പ് camera-യിലേക്ക്, skid, ചെളി lens-ൽ.
// The jeep comes at the lens, skids, and throws mud on the glass.
const s19 = {};

function mudTex() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 128, 128);
  g.filter = 'blur(3px)';
  g.fillStyle = 'rgba(46,34,22,0.95)';
  g.beginPath(); g.ellipse(64, 64, 40, 30, 0.4, 0, 7); g.fill();
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    g.beginPath(); g.ellipse(64 + Math.cos(a) * 34, 64 + Math.sin(a) * 26, 9 + (i % 3) * 5, 7 + (i % 4) * 3, a, 0, 7); g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeJeep() {
  const g = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ color: 0x2b3324, roughness: 0.62, metalness: 0.25 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x101314, roughness: 0.8 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x18222a, roughness: 0.15, metalness: 0.6 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0x9aa0a3, roughness: 0.35, metalness: 0.7 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.78, 3.45), paint); body.position.y = 0.86; g.add(body);
  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.30, 1.05), paint); hood.position.set(0, 1.34, 1.15); g.add(hood);
  const tub = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.46, 1.90), paint); tub.position.set(0, 1.46, -0.65); g.add(tub);
  const ws = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.60, 0.06), glass); ws.position.set(0, 1.72, 0.52); ws.rotation.x = 0.12; g.add(ws);
  const wsF = new THREE.Mesh(new THREE.BoxGeometry(1.60, 0.07, 0.09), paint); wsF.position.set(0, 2.03, 0.50); g.add(wsF);
  // grille with its slots
  const gr = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.52, 0.07), dark); gr.position.set(0, 1.10, 1.74); g.add(gr);
  for (let i = 0; i < 7; i++) {
    const sl = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.40, 0.05), chrome);
    sl.position.set(-0.58 + i * 0.19, 1.10, 1.78); g.add(sl);
  }
  const bumper = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.16, 0.16), chrome); bumper.position.set(0, 0.62, 1.80); g.add(bumper);
  // headlights
  s19.lamps = [];
  for (const sgn of [1, -1]) {
    const l = new THREE.Mesh(new THREE.CircleGeometry(0.135, 16),
      new THREE.MeshStandardMaterial({ color: 0xfff3d4, emissive: 0xffe9b8, emissiveIntensity: 3.2, roughness: 0.2 }));
    l.position.set(sgn * 0.52, 1.20, 1.79); g.add(l);
    const pl = new THREE.PointLight(0xffe6b8, 2.6, 26, 2);
    pl.position.set(sgn * 0.52, 1.20, 2.0); g.add(pl);
    s19.lamps.push(l, pl);
  }
  // wheels
  s19.wheels = [];
  const tyreM = new THREE.MeshStandardMaterial({ color: 0x121416, roughness: 0.94 });
  for (const zz of [1.20, -1.15]) {
    for (const sgn of [1, -1]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.26, 16), tyreM);
      w.rotation.z = Math.PI / 2; w.position.set(sgn * 0.86, 0.44, zz); g.add(w);
      s19.wheels.push(w);
    }
  }
  // a little grime so it is not a showroom jeep
  const mud = new THREE.MeshStandardMaterial({ color: 0x3a2b1c, roughness: 0.95 });
  for (let i = 0; i < 6; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.10, 0.05), mud);
    m.position.set(-0.7 + i * 0.28, 0.55 + (i % 3) * 0.18, 1.74);
    g.add(m);
  }
  return g;
}

async function buildShot19(T) {
  const cz = -3.0, cx = ROAD.x(cz) + 1.0;
  const gy = terrainHeight(cx, cz);
  s19.gy = gy;

  const jeep = makeJeep();
  scene.add(jeep);
  s19.jeep = jeep;

  // mud on the lens: sprites pinned just in front of the camera
  const mt = mudTex();
  s19.splats = [];
  for (let i = 0; i < 7; i++) {
    const sp = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5),
      new THREE.MeshBasicMaterial({ map: mt, transparent: true, opacity: 0.0, depthTest: false, depthWrite: false }));
    sp.renderOrder = 20;
    sp.position.set(-0.22 + (i % 3) * 0.20, -0.10 + Math.floor(i / 3) * 0.22, -0.26);
    camera.add(sp);
    s19.splats.push(sp);
  }
  scene.add(camera);

  // the road, wet, with the jeep's light on it: camera low
  s19.cam0 = new THREE.Vector3(cx, gy + 0.52, cz);
  s19.look0 = new THREE.Vector3(ROAD.x(6.0) - 0.4, gy + 0.85, 6.0);

  if (window.__dbg) {
    if (window.__dbg.rainNear) window.__dbg.rainNear.visible = true;
    if (window.__dbg.rainMid) window.__dbg.rainMid.visible = true;
  }
  window.__s19 = s19;
  return s19;
}

function updateShot(t) {
  const s19 = window.__s19;
  const DUR = window.__DUR || 3.2;
  const a = Math.min(1, Math.max(0, t / DUR));
  const gy = s19.gy;

  // in fast, then the skid: the nose swings left and the tail comes round
  const skid = Math.max(0, Math.min(1, (t - 2.05) / 0.9));
  const z = Math.max(4.6, 26.0 - 8.6 * t - 1.4 * skid * skid);
  const x = ROAD.x(z) + 0.9 * skid * skid;
  s19.jeep.position.set(x, gy - 0.02, z);
  s19.jeep.rotation.y = Math.PI + Math.atan2(0.0238 * Math.cos(z * 0.017) + 0.026 * Math.cos(z * 0.052 + 1.1), 1)
    - 0.34 * skid * skid;
  s19.jeep.rotation.z = -0.045 * skid;
  s19.jeep.rotation.x = 0.02 * Math.sin(t * 6.0);
  for (const w of s19.wheels) w.rotation.x -= 8.6 * 0.016 / 0.44;

  // the headlights swing across the lens as it skids
  s19.lamps.forEach((l, i) => {
    if (i % 2 === 1) l.intensity = 2.6 + 0.6 * Math.sin(t * 3.0);
  });

  // camera: fixed, low, the road running away from it, a hair of shake as the jeep comes
  const shake = Math.min(1, Math.max(0, (t - 1.9) / 0.6)) * 0.006;
  camera.position.set(s19.cam0.x + shake * Math.sin(t * 41), s19.cam0.y + shake * Math.cos(t * 37), s19.cam0.z);
  camera.lookAt(s19.look0.x, s19.look0.y + 0.02 * Math.sin(t * 1.4), s19.look0.z);
  camera.updateMatrixWorld();

  // the mud arrives just before the cut
  s19.splats.forEach((sp, i) => {
    const t0 = 2.86 + i * 0.07;
    const p = (t - t0) / 0.32;
    if (p <= 0) { sp.material.opacity = 0; return; }
    sp.material.opacity = Math.min(1, p) * 0.72;
    const sc = 0.30 + Math.min(1, p) * (0.34 + (i % 3) * 0.12);
    sp.scale.set(sc, sc, 1);
    sp.rotation.z = i * 1.1;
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
  await buildShot19(T);
  buildPost();
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = !FAST;
  updateShot(0);
  world.update(0, camera);
  composer.render(0.016);
  window.__ready = true;
  window.__renderFrame = (t) => {
    updateShot(t);
    world.update(t, camera);
    if (grade) grade.material.uniforms.uTime.value = t;
    drawFrame();
    return true;
  };
}

boot().catch((e) => { errors.push(String(e && e.stack || e)); window.__errors = errors; });
