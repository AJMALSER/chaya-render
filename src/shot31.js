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













// ---- Shot 31 — the old man sees John; his eyes fill ("ജോണി...").
const s31 = {};

async function buildShot31(T) {
  const shop = world.shop;
  shop.userData.lampScale = 0.03;

  const ch = await loadCharacter('/models/modular_men_Casual2.glb');
  tint(ch, { skin: '#8a6a4c', hair: '#c6c2ba', cloth: '#6d6659', cloth2: '#635d51', trousers: '#8e897c' });
  // the white garment is the mesh's own material, and it reads white because the sky's
  // reflection sits on top of it (metalness 0.4 from the export): kill the reflection, drop the
  // base colour to a worn grey-brown, and rough it up so the folds catch light instead of glare
  ch.root.traverse((o) => {
    if (!o.isMesh) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      if (!m || !m.color) continue;
      if (/skin|eye|hair|brow(?!n)/i.test(m.name || '')) continue;
      m.color.set('#6b5f4e'); m.roughness = 0.96; m.metalness = 0.0; m.envMapIntensity = 0.0;
          }
  });
  pose(ch, { armL: 70, armR: 66, elbowL: 40, elbowR: 44, chest: 6, headPitch: 4 });
  const zA = 20.2, xA = ROAD.x(zA) - 2.75;
  ch.root.position.set(xA, terrainHeight(xA, zA), zA);
  ch.root.rotation.y = -0.55;
  scene.add(ch.root);
  ch.root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(ch.root);
  ch.y0 = box.min.y;
  ch.head = ch.bones['Head'];
  ch.base = { head: ch.head && ch.head.quaternion.clone() };
  s31.old = ch;

  const hp = new THREE.Vector3();
  ch.head.getWorldPosition(hp);
  s31.headPos = hp.clone();
  const fwd = new THREE.Vector3(Math.sin(ch.root.rotation.y), 0, Math.cos(ch.root.rotation.y));
  const side = new THREE.Vector3(Math.cos(ch.root.rotation.y), 0, -Math.sin(ch.root.rotation.y));
  s31.fwd = fwd; s31.side = side;

  // the wet shine in each eye: a small bright sprite just under the lid line
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const c2 = cv.getContext('2d');
  const g2 = c2.createRadialGradient(32, 32, 1, 32, 32, 30);
  g2.addColorStop(0, 'rgba(255,255,255,0.95)'); g2.addColorStop(0.5, 'rgba(230,240,255,0.35)'); g2.addColorStop(1, 'rgba(255,255,255,0)');
  c2.fillStyle = g2; c2.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(cv);
  s31.tears = [];
  for (const sgn of [1, -1]) {
    const sp = new THREE.Mesh(new THREE.PlaneGeometry(0.011, 0.011),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.0, depthWrite: false, depthTest: false }));
    sp.renderOrder = 8;
    sp.position.copy(hp)
      .addScaledVector(fwd, 0.086)
      .addScaledVector(side, sgn * 0.026);
    sp.position.y += 0.082;
    sp.quaternion.copy(camera.quaternion);
    scene.add(sp);
    s31.tears.push(sp);
  }

  s31.cam0 = new THREE.Vector3(
    hp.x + fwd.x * 1.14 - 0.06,
    hp.y + 0.05,
    hp.z + fwd.z * 1.14
  );
  s31.aim0 = new THREE.Vector3(hp.x + fwd.x * 0.05, hp.y + 0.045, hp.z + fwd.z * 0.05);
  window.__s31 = s31;
  return s31;
}

function updateShot(t) {
  renderer.toneMappingExposure = 0.40;
  const s = window.__s31;

  // he lifts his head a little as he recognises him, then holds
  const rec = Math.max(0, Math.min(1, (t - 0.5) / 1.2));
  if (s.old.head && s.old.base.head) {
    s.old.head.quaternion.copy(s.old.base.head);
    s.old.head.quaternion.multiply(new THREE.Quaternion().setFromEuler(
      new THREE.Euler(-0.10 * rec, 0.05 * rec, 0.02 * rec)));
  }
  s.old.root.updateMatrixWorld(true);

  // the eyes fill, then one blink of shine as it brims
  const wet = Math.max(0, Math.min(1, (t - 0.9) / 1.6));
  const brim = Math.max(0, Math.min(1, (t - 2.1) / 0.7));
  s.tears.forEach((sp, i) => {
    sp.material.opacity = 0.30 * wet + 0.22 * brim * (0.7 + 0.3 * Math.sin(t * 3.0 + i));
    sp.scale.setScalar(0.75 + 0.55 * wet);
    sp.position.y += 0.0;
  });

  const push = 1 - 0.10 * Math.min(1, t / 3.2);
  camera.position.set(
    s.aim0.x + (s.cam0.x - s.aim0.x) * push,
    s.cam0.y + (s.aim0.y - s.cam0.y) * push + 0.004 * Math.sin(t * 1.5),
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
  await buildShot31(T);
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
