// Shot 3 — "ബാബുവിന്റെ കൈകൾ, ചായ ഒഴിക്കുന്നു, ആവി, പിന്നെ ഒരു ചിരി"
// Babu's hands at the counter: the kettle tilts, tea pours into the glass, steam, then he smiles.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { buildTextures, loadRealTextures } from './tex.js';
import { buildWorld, frondGeometry } from './world.js';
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

async function buildShot4(T) {
  const shop = world.shop;
  const counter = shop.localToWorld(new THREE.Vector3(0.05, 1.01, -1.30));   // counter top, measured off world.js: y 0.98+0.06/2, z -D/2+1.5
  s3.counter = counter;

  // ---- the regulars along the counter: three men, three-quarter away from the lens
  const fwd4 = new THREE.Vector3(Math.sin(shop.rotation.y), 0, Math.cos(shop.rotation.y)).normalize();
  const lat4 = new THREE.Vector3(fwd4.z, 0, -fwd4.x);
  const REGS = [
    { file: '/models/modular_men_Casual2.glb', tint: { skin: '#8a6a4a', cloth: '#a8b6c0', cloth2: '#58636d', trousers: '#7d7d74' }, x: -0.66, yaw: 0.44, h: 0.97,
      p: { armL: -72, armR: 84, elbowL: -8, elbowR: 24, chest: 9, chestYaw: -10, hipsPitch: 3, neck: 4, headYaw: -15, headPitch: -7, hipRoll: -4, hipYaw: 6 } },
    { file: '/models/modular_men_Casual2.glb', tint: { skin: '#7a5236', cloth: '#c6b493', cloth2: '#7a4f33', trousers: '#a89a7c' }, x: 0.03, yaw: -0.32, h: 1.0,
      p: { armL: -78, armR: 76, elbowL: -14, elbowR: 12, chest: -2, chestYaw: 8, neck: -3, headYaw: 12, headPitch: 7, hipRoll: 3, hipYaw: -5 } },
    { file: '/models/modular_men_Casual2.glb', tint: { skin: '#8a5b3a', cloth: '#9c7f2c', cloth2: '#5b4a15', trousers: '#5d5847' }, x: 0.66, yaw: 0.52, h: 0.94,
      p: { armL: -80, armR: 68, elbowL: -16, elbowR: 34, chest: 4, chestYaw: -3, neck: 8, headYaw: 8, headPitch: -5, hipRoll: -2, hipYaw: 3 } },
  ];
  s3.regs = [];
  for (const r of REGS) {
    const c = await loadCharacter(r.file);
    tint(c, r.tint);
    const rx = counter.x + fwd4.x * 0.40 + lat4.x * r.x, rz = counter.z + fwd4.z * 0.40 + lat4.z * r.x;
    c.root.position.set(rx, shop.position.y, rz);
    c.root.rotation.y = Math.atan2(fwd4.x, fwd4.z) + r.yaw;
    c.root.scale.setScalar(r.h);
    pose(c, r.p);
    { const hp = c.bones['HandL'].getWorldPosition(new THREE.Vector3());
      console.error('ARMDBG', r.x, 'handY', (hp.y - c.root.position.y).toFixed(2)); }
    scene.add(c.root);
    c.root.updateMatrixWorld(true);
    s3.regs.push(c);
    const gm = new THREE.MeshStandardMaterial({ color: 0xd8e2e0, roughness: 0.15, metalness: 0.0, transparent: true, opacity: 0.24 });
    const gl = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.026, 0.075, 14, 1, true), gm);
    gl.position.set(counter.x + lat4.x * r.x + fwd4.x * 0.33, counter.y + 0.04, counter.z + lat4.z * r.x + fwd4.z * 0.33);
    scene.add(gl);
  }




  // the open door: a cold wash from the street side, so their faces catch the light as they rise
  const doorLight = new THREE.PointLight(0xbcd6ee, 4.0, 6.5, 2);
  doorLight.position.copy(counter).addScaledVector(fwd4, 3.4).add(new THREE.Vector3(0, 1.15, 0));
  scene.add(doorLight);
  s3.doorLight = doorLight;

  return s3;
}

function updateShot(t) {
  const a = Math.min(1, Math.max(0, t / (window.__DUR || 4)));
  const shop = world.shop;
  const fwd = new THREE.Vector3(Math.sin(shop.rotation.y), 0, Math.cos(shop.rotation.y)).normalize();
  const lat = new THREE.Vector3(fwd.z, 0, -fwd.x);
  const c = s3.counter;
  shop.userData.lampScale = 0.62;
  // the lens tracks along the bench of regulars, left to right, at chest height
  const x = -0.70 + 1.40 * a;
  camera.position.copy(c).addScaledVector(fwd, 3.95).addScaledVector(lat, x).add(new THREE.Vector3(0, 0.80, 0));
  camera.lookAt(c.clone().addScaledVector(fwd, -0.16).add(new THREE.Vector3(0, 0.62, 0)));
  camera.updateMatrixWorld();
  if (window.__frameOn) window.__frameOn(camera);

  // Shot 9: they come up together off the bench, one beat, then hold
  const rise = Math.min(1, Math.max(0, (t - 1.05) / 0.85));
  const rr = rise * rise * (3 - 2 * rise);
  for (const ch of (s3.regs || [])) {
    if (ch.baseY === undefined) ch.baseY = ch.root.position.y;
    ch.root.position.y = ch.baseY + 0.34 * rr;
  }
  if (s3.doorLight) s3.doorLight.intensity = 4.0 + 3.0 * rr;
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
  await buildShot4(T);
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
