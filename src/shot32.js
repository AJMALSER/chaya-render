// Shot 23 — അസിസ്റ്റന്റ് mirror-ൽ നോക്കി ചിരിക്കുന്നു, watch നോക്കുന്നു.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { buildTextures, loadRealTextures } from './tex.js';
import { buildWorld, frondGeometry, ROAD, terrainHeight } from './world.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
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














// ---- Shot 32 — John does not turn; he sets an old one-rupee coin on the bench ("ടിങ്").
const s32 = {};

async function buildShot32(T) {
  const shop = world.shop;
  shop.userData.lampScale = 0.6;

  // a plain wooden bench at the roadside
  const bench = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x5a4430, roughness: 0.82 });
  const wood2 = new THREE.MeshStandardMaterial({ color: 0x4a3626, roughness: 0.86 });
  for (let i = 0; i < 3; i++) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.045, 0.13), wood);
    p.position.set(0, 0.46, -0.16 + i * 0.16); bench.add(p);
  }
  const back = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.30, 0.04), wood);
  back.position.set(0, 0.72, -0.24); back.rotation.x = -0.10; bench.add(back);
  for (const sx of [-0.62, 0.62]) {
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.46, 0.40), wood2);
    l.position.set(sx, 0.23, -0.02); bench.add(l);
  }
  const zB = 13.6, xB = ROAD.x(zB) + 1.95;
  bench.position.set(xB, terrainHeight(xB, zB), zB);
  bench.rotation.y = -0.42 + Math.PI;   // backrest away from John so the seat is visible
  scene.add(bench); s32.bench = bench;
  const topY = bench.position.y + 0.485;

  // John, standing at the bench, not turning
  const ch = await loadCharacter('/models/modular_men_Suit.glb');
  tint(ch, { skin: '#6a4a33', cloth: '#101216', cloth2: '#0b0d10', trousers: '#15171b' });
  pose(ch, { armL: 72, armR: 60, elbowL: 30, elbowR: 40, chest: 2, headPitch: 0 });
  const xJ = xB - 0.62, zJ = zB - 0.62;   // right at the bench: his arm must reach the seat
  ch.root.position.set(xJ, terrainHeight(xJ, zJ), zJ);
  ch.root.rotation.y = Math.atan2(xB - xJ, zB - zJ);
  scene.add(ch.root);
  ch.root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(ch.root);
  ch.y0 = box.min.y;
  ch.head = ch.bones['Head'];
  ch.base = { head: ch.head && ch.head.quaternion.clone() };
  s32.john = ch;

  const fwd = new THREE.Vector3(Math.sin(ch.root.rotation.y), 0, Math.cos(ch.root.rotation.y));
  const coinSpot0 = new THREE.Vector3(xB - 0.16, topY + 0.006, zB + 0.06);
  s32.coinSpot = coinSpot0;
  let coinSpot = coinSpot0;
  // his right hand reaches down to the bench top
  s32.reachR = reach(ch, 'R', coinSpot.clone().add(new THREE.Vector3(0, 0.10, 0)), { iters: 22 });
  ch.root.updateMatrixWorld(true);
  s32.handR = ch.bones['Hand.R'] || ch.bones['HandR'];
  if (s32.handR) {
    const hp0 = new THREE.Vector3();
    s32.handR.getWorldPosition(hp0);
    // the coin lands where his hand actually is, on the seat
    coinSpot = new THREE.Vector3(hp0.x, topY + 0.006, hp0.z);
    s32.coinSpot = coinSpot;
  }

  // the coin: an old one-rupee piece, worn brass
  const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.0035, 22),
    new THREE.MeshStandardMaterial({ color: 0x9a7a3c, roughness: 0.32, metalness: 0.85, emissive: 0x120c02, emissiveIntensity: 0.4 }));
  coin.rotation.x = Math.PI / 2; coin.rotation.z = 0.2;
  scene.add(coin); s32.coin = coin;
  s32.handStart = new THREE.Vector3();
  if (s32.handR) s32.handR.getWorldPosition(s32.handStart);

  s32.cam0 = new THREE.Vector3(coinSpot.x + 1.05, topY + 0.55, coinSpot.z + 0.85);
  s32.aim0 = new THREE.Vector3(coinSpot.x - 0.05, topY + 0.05, coinSpot.z - 0.02);
  window.__s32 = s32;
  return s32;
}

function updateShot(t) {
  const s = window.__s32;

  // the hand comes down with the coin, sets it, and lifts away
  const down = Math.max(0, Math.min(1, (t - 0.35) / 0.85));
  const away = Math.max(0, Math.min(1, (t - 1.55) / 0.9));
  s.john.root.updateMatrixWorld(true);
  const hp = new THREE.Vector3();
  if (s.handR) s.handR.getWorldPosition(hp);
  const lift = 0.10 * (1 - down);   // the coin stays on the seat once set
  s.coin.position.set(
    hp.x + (s.coinSpot.x - hp.x) * down,
    s.coinSpot.y + lift,
    hp.z + (s.coinSpot.z - hp.z) * down
  );
  s.coin.rotation.z = 0.2 + 0.5 * (1 - down);

  // John's head stays level, fixed on the shop; only a tiny rain-tremor
  if (s.john.head && s.john.base.head) {
    s.john.head.quaternion.copy(s.john.base.head);
    s.john.head.quaternion.multiply(new THREE.Quaternion().setFromEuler(
      new THREE.Euler(0.004 * Math.sin(t * 7.0), 0, 0)));
  }

  // the coin catches the light as it settles
  s.coin.material.emissiveIntensity = 0.4 + 0.9 * Math.max(0, Math.sin(Math.min(1, (t - 1.2) / 0.8) * Math.PI));

  const push = 1 - 0.06 * Math.min(1, t / 3.2);
  camera.position.set(
    s.aim0.x + (s.cam0.x - s.aim0.x) * push,
    s.cam0.y + 0.004 * Math.sin(t * 1.4),
    s.aim0.z + (s.cam0.z - s.aim0.z) * push
  );
  camera.lookAt(s.aim0.x, s.aim0.y, s.aim0.z);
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
  if (Q.get('grass') === 'lambert') {
    scene.traverse((o) => {
      if (o.isInstancedMesh) {
        const m = o.material;
        o.material = new THREE.MeshLambertMaterial({ color: m.color ? m.color.clone() : 0x445533, map: m.map || null, transparent: !!m.transparent, alphaTest: m.alphaTest || 0, side: m.side });
      }
    });
  }
  await buildShot32(T);
  buildPost();
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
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
