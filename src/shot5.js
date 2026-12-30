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

async function buildShot5(T) {
  const shop = world.shop;
  const counter = shop.localToWorld(new THREE.Vector3(0.05, 1.01, -1.30));   // counter top, measured off world.js: y 0.98+0.06/2, z -D/2+1.5
  s3.counter = counter;

  // ---- a glass of tea on the counter, close: the ripples spreading, one laugh fewer each
  const fwd5 = new THREE.Vector3(Math.sin(shop.rotation.y), 0, Math.cos(shop.rotation.y)).normalize();
  const lat5 = new THREE.Vector3(fwd5.z, 0, -fwd5.x);
  const gpos = counter.clone().addScaledVector(fwd5, 0.16).addScaledVector(lat5, -0.04);
  // the counter top is a pale stone that blows out at macro distance: darken it for this shot only
  scene.traverse((o) => {
    if (o.isMesh && o.material && o.material.color && o.position.y > 0.9 && o.position.y < 1.1 && o.geometry && o.geometry.parameters && Math.abs((o.geometry.parameters.depth || 0) - 0.8) < 0.02) {
      o.material = o.material.clone(); o.material.color.setHex(0x4e3c2c); o.material.roughness = 0.78;
    }
  });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0xdfe8e4, roughness: 0.12, metalness: 0.0, transparent: true, opacity: 0.07, envMapIntensity: 0.35, depthWrite: false });
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.037, 0.030, 0.105, 24, 1, true), glassMat);
  glass.position.copy(gpos).add(new THREE.Vector3(0, 0.0525, 0));
  scene.add(glass);
  const teaMat = new THREE.MeshStandardMaterial({ color: 0x6e3a12, roughness: 0.20, metalness: 0.0, emissive: 0x2a1404, emissiveIntensity: 0.18 });
  const tea = new THREE.Mesh(new THREE.CircleGeometry(0.032, 28), teaMat);
  tea.rotation.x = -Math.PI / 2;
  tea.position.copy(gpos).add(new THREE.Vector3(0, 0.086, 0));
  scene.add(tea);
  s3.tea = tea;
  // the tea is not a flat disc: a body of liquid inside the glass, a warm rim on the surface,
  // and a contact shadow under the glass so it sits on the counter instead of floating over it
  const teaCv = document.createElement('canvas'); teaCv.width = teaCv.height = 128;
  const tctx = teaCv.getContext('2d');
  const tg = tctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  tg.addColorStop(0, '#4e2206'); tg.addColorStop(0.62, '#8a4a15'); tg.addColorStop(1, '#bd7a32');
  tctx.fillStyle = tg; tctx.fillRect(0, 0, 128, 128);
  const teaTex = new THREE.CanvasTexture(teaCv);
  teaTex.colorSpace = THREE.SRGBColorSpace;
  teaMat.map = null;
  teaMat.color.set('#4a2208');
  teaMat.emissiveIntensity = 0.04;
  teaMat.metalness = 0.0;
  teaMat.roughness = 0.16;
  teaMat.needsUpdate = true;
  const teaBody = new THREE.Mesh(new THREE.CylinderGeometry(0.0335, 0.0285, 0.086, 24, 1, true),
    new THREE.MeshStandardMaterial({ color: 0x401c06, roughness: 0.40, metalness: 0.0, transparent: true, opacity: 0.94,
      side: THREE.DoubleSide, emissive: 0x120701, emissiveIntensity: 0.05 }));
  teaBody.position.copy(gpos).add(new THREE.Vector3(0, 0.043, 0));
  scene.add(teaBody);
  const teaRim = new THREE.Mesh(new THREE.TorusGeometry(0.0322, 0.0009, 8, 40),
    new THREE.MeshStandardMaterial({ color: 0xffd9a0, roughness: 0.26, metalness: 0.0,
      emissive: 0xffb257, emissiveIntensity: 0.10, transparent: true, opacity: 0.45 }));
  teaRim.rotation.x = -Math.PI / 2;
  teaRim.position.copy(tea.position).add(new THREE.Vector3(0, 0.0018, 0));
  scene.add(teaRim);
  // the shop lamp sits right over the counter and blows the surface flat: rake it from the
  // side instead so the liquid reads as a surface with depth, not a lit disc
  const rake = new THREE.PointLight(0xffd2a0, 0.55, 2.0, 2);
  rake.position.copy(gpos).addScaledVector(lat5, 0.60).add(new THREE.Vector3(0, 0.34, 0));
  scene.add(rake);
  const rakeFill = new THREE.PointLight(0xbcd0e8, 0.18, 1.8, 2);
  rakeFill.position.copy(gpos).addScaledVector(lat5, -0.40).add(new THREE.Vector3(0, 0.22, 0));
  scene.add(rakeFill);
  const teaShadow = new THREE.Mesh(new THREE.CircleGeometry(0.043, 32),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.26, depthWrite: false }));
  teaShadow.rotation.x = -Math.PI / 2;
  teaShadow.position.copy(gpos).add(new THREE.Vector3(0, 0.0014, 0));
  scene.add(teaShadow);
  s3.ripples = [];
  for (let i = 0; i < 3; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.0075, 0.0015, 6, 28),
      new THREE.MeshStandardMaterial({ color: 0xc98a3f, roughness: 0.34, transparent: true, opacity: 0.34 }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.copy(tea.position).add(new THREE.Vector3(0, 0.0012, 0));
    scene.add(ring);
    s3.ripples.push(ring);
  }

  return s3;
}

function updateShot(t) {
  const a = Math.min(1, Math.max(0, t / (window.__DUR || 4)));
  const shop = world.shop;
  const fwd = new THREE.Vector3(Math.sin(shop.rotation.y), 0, Math.cos(shop.rotation.y)).normalize();
  shop.userData.lampScale = 0.22;
  const g = s3.tea.position;
  // a slow push in on the surface, lens just above the rim
  camera.position.copy(g).addScaledVector(fwd, 0.34 - 0.07 * a).add(new THREE.Vector3(0, 0.155, 0));
  camera.lookAt(g.clone().add(new THREE.Vector3(0, -0.004, 0)));
  camera.updateMatrixWorld();
  for (let i = 0; i < s3.ripples.length; i++) {
    const ph = ((t * 0.42) + i / s3.ripples.length) % 1;
    const r = s3.ripples[i];
    r.scale.setScalar(0.55 + ph * 3.4);
    r.material.opacity = 0.34 * (1 - ph);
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
    const key = new THREE.PointLight(0xffe2bd, 9.0, 14, 2); key.position.copy(camera.position).add(new THREE.Vector3(0.9, 1.5, 0.5)); scene.add(key);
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
  await buildShot5(T);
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
