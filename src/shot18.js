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

// ---- Shot 18 — വെള്ളത്തിൽ അപ്പൂപ്പന്റെ നിഴൽ; ജീപ്പ് ടയർ അത് ചിതറിക്കുന്നു.
// The old man's shadow lies in the puddle; a jeep tyre rolls through and breaks it.
const s18 = {};

function shadowTex() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 256, 256);
  g.filter = 'blur(9px)';
  g.fillStyle = 'rgba(6,10,12,0.86)';
  // head
  g.beginPath(); g.ellipse(128, 62, 26, 30, 0, 0, 7); g.fill();
  // shoulders and body, wider at the bottom
  g.beginPath();
  g.moveTo(96, 92); g.quadraticCurveTo(128, 80, 160, 92);
  g.quadraticCurveTo(186, 150, 196, 232);
  g.lineTo(60, 232);
  g.quadraticCurveTo(70, 150, 96, 92);
  g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function splashTex() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 2, 32, 32, 30);
  grd.addColorStop(0, 'rgba(220,232,238,0.95)');
  grd.addColorStop(0.5, 'rgba(190,208,218,0.55)');
  grd.addColorStop(1, 'rgba(180,200,210,0)');
  g.fillStyle = grd; g.beginPath(); g.arc(32, 32, 30, 0, 7); g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

async function buildShot18(T) {
  const pz = 4.0, px = ROAD.x(pz) + 2.0;
  const gy = terrainHeight(px, pz);
  s18.gy = gy;

  // the puddle: dark water that takes the sky
  const ac = document.createElement('canvas'); ac.width = ac.height = 256;
  const ag = ac.getContext('2d');
  const rg = ag.createRadialGradient(128, 128, 40, 128, 128, 128);
  rg.addColorStop(0, 'rgba(255,255,255,1)');
  rg.addColorStop(0.72, 'rgba(255,255,255,1)');
  rg.addColorStop(1, 'rgba(255,255,255,0)');
  ag.fillStyle = rg; ag.fillRect(0, 0, 256, 256);
  const alphaT = new THREE.CanvasTexture(ac);
  const pud = new THREE.Mesh(new THREE.CircleGeometry(1.45, 48),
    new THREE.MeshStandardMaterial({ color: 0x0a1114, roughness: 0.20, metalness: 0.55,
      transparent: true, alphaMap: alphaT, depthWrite: false }));
  pud.rotation.x = -Math.PI / 2;
  pud.position.set(px, gy + 0.10, pz);
  pud.renderOrder = 1;
  pud.scale.set(1.0, 1.35, 1);
  scene.add(pud);
  s18.pud = pud;

  // the old man, standing at the far edge with his bundle
  const ch = await loadCharacter('/models/modular_men_Casual2.glb');
  tint(ch, { skin: '#6a4830', hair: '#cfccc2', cloth: '#c9cbca', cloth2: '#9aa0a2', trousers: '#e2dccb' });
  pose(ch, { armL: 79, armR: 81, elbowL: 8, elbowR: 10, chest: 9, headPitch: 12 });
  ch.root.position.set(px + 0.55, terrainHeight(px + 0.55, pz + 1.9), pz + 1.9);
  ch.root.rotation.y = -0.35;
  scene.add(ch.root);
  ch.root.updateMatrixWorld(true);
  s18.man = ch;

  // his shadow lying in the water, between him and the lens
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(1.10, 1.70),
    new THREE.MeshBasicMaterial({ map: shadowTex(), transparent: true, opacity: 0.82, depthWrite: false }));
  sh.rotation.x = -Math.PI / 2;
  sh.rotation.z = -0.22;
  sh.position.set(px + 0.10, gy + 0.135, pz + 0.50);
  sh.renderOrder = 3;
  scene.add(sh);
  s18.shadow = sh;

  // ripple rings for when the tyre goes through
  s18.rings = [];
  for (let i = 0; i < 4; i++) {
    const r = new THREE.Mesh(new THREE.RingGeometry(0.06, 0.085, 40),
      new THREE.MeshBasicMaterial({ color: 0xd6e2e8, transparent: true, opacity: 0.0, depthWrite: false, side: THREE.DoubleSide }));
    r.rotation.x = -Math.PI / 2;
    r.position.set(px, gy + 0.140, pz);
    r.renderOrder = 2;
    scene.add(r);
    s18.rings.push(r);
  }

  // the jeep tyre
  const tyreM = new THREE.MeshStandardMaterial({ color: 0x0f1113, roughness: 0.92 });
  const lugM = new THREE.MeshStandardMaterial({ color: 0x14171a, roughness: 0.95 });
  const tyre = new THREE.Group();
  const carcass = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.34, 24), tyreM);
  carcass.rotation.z = Math.PI / 2;
  tyre.add(carcass);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    for (const sgn of [1, -1]) {
      const lug = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.09, 0.11), lugM);
      lug.position.set(sgn * 0.14, Math.cos(a) * 0.56, Math.sin(a) * 0.56);
      lug.rotation.x = -a;
      tyre.add(lug);
    }
  }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.20, 0.36, 12),
    new THREE.MeshStandardMaterial({ color: 0x3a3d40, roughness: 0.6, metalness: 0.5 }));
  hub.rotation.z = Math.PI / 2; tyre.add(hub);
  // a sliver of chassis above, so it is a jeep and not a loose wheel
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.30, 1.0),
    new THREE.MeshStandardMaterial({ color: 0x2b3324, roughness: 0.7, metalness: 0.2 }));
  chassis.position.y = 0.62; tyre.add(chassis);
  scene.add(tyre);
  tyre.scale.setScalar(0.85);
  s18.tyre = tyre;
  s18.carcass = carcass;

  // splash: soft sprites thrown up when the tyre breaks the water
  const st = splashTex();
  s18.drops = [];
  for (let i = 0; i < 46; i++) {
    const d = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.05),
      new THREE.MeshBasicMaterial({ map: st, transparent: true, opacity: 0.0, depthWrite: false, blending: THREE.AdditiveBlending }));
    scene.add(d);
    s18.drops.push(d);
  }

  // camera: down at the water, looking along the puddle at the shadow
  s18.cam0 = new THREE.Vector3(px - 0.25, gy + 0.62, pz - 3.10);
  s18.look0 = new THREE.Vector3(px + 0.05, gy + 0.30, pz + 0.55);

  const key = new THREE.PointLight(0xb9cbdc, 1.5, 4.0, 2);
  key.position.set(px - 1.2, gy + 1.1, pz + 0.6); scene.add(key);
  const warm = new THREE.PointLight(0xffc78e, 2.2, 9, 2);
  warm.position.set(ROAD.x(-15) - 6, gy + 2.0, -14); scene.add(warm);

  if (window.__dbg) {
    if (window.__dbg.rainNear) window.__dbg.rainNear.visible = true;
    if (window.__dbg.rainMid) window.__dbg.rainMid.visible = true;
  }
  window.__s18 = s18;
  return s18;
}

function updateShot(t) {
  const s18 = window.__s18;
  const DUR = window.__DUR || 3.2;
  const a = Math.min(1, Math.max(0, t / DUR));
  const e = a * a * (3 - 2 * a);
  const gy = s18.gy;

  // the tyre comes in from the right and goes through the shadow
  const tt = 1.70;
  const x = (s18.cam0.x + 1.75) - (t - tt) * 2.8;
  s18.tyre.position.set(x, gy + 0.58, 4.55);
  s18.tyre.rotation.x = -(t - tt) * 2.8 / 0.47;
  s18.tyre.visible = t > tt - 0.9;
  s18.carcass.visible = s18.tyre.visible;

  // the shadow shivers before it is broken, then goes
  const hit = Math.max(0, Math.min(1, (t - tt) / 0.35));
  s18.shadow.material.opacity = 0.82 * (1 - hit * 0.85);
  s18.shadow.scale.set(1 + 0.06 * Math.sin(t * 9), 1 + 0.06 * Math.cos(t * 8.5), 1);

  // rings race out from the tyre
  s18.rings.forEach((r, i) => {
    const p = Math.max(0, (t - tt - i * 0.10) / 1.1);
    const k = Math.min(1, p);
    if (p <= 0) { r.material.opacity = 0; return; }
    r.scale.setScalar(0.35 + k * 6.5);
    r.material.opacity = 0.42 * (1 - k);
  });

  // splash
  s18.drops.forEach((d, i) => {
    const delay = (i % 7) * 0.035;
    const p = (t - tt - delay) / 0.95;
    if (p <= 0 || p >= 1) { d.material.opacity = 0; return; }
    const ang = (i / 46) * Math.PI * 2;
    const sp = 0.9 + (i % 5) * 0.28;
    d.position.set(x + Math.cos(ang) * sp * p * 0.75, gy + 0.14 + Math.sin(Math.PI * p) * (0.35 + (i % 4) * 0.10), 4.55 + Math.sin(ang) * sp * p * 0.55);
    d.lookAt(camera.position);
    d.scale.setScalar(1.4 - 0.9 * p);
    d.material.opacity = 0.75 * (1 - p);
  });

  // camera: a slow creep in over the water, never above knee height
  const cp = s18.cam0.clone().addScaledVector(new THREE.Vector3(0.12, 0.0, 1).normalize(), 0.28 * e);
  cp.y = s18.cam0.y + 0.006 * Math.sin(t * 1.6);
  camera.position.copy(cp);
  camera.lookAt(s18.look0.x, s18.look0.y + 0.02 * e, s18.look0.z + 0.10 * e);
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
  await buildShot18(T);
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
