// Shot 22 — ബാബുവിന്റെ കൈ വിറയ്ക്കുന്നു. ആരും അനങ്ങുന്നില്ല.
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




// ---- Shot 22 — Babu's hand trembles on the counter; nobody moves.
const s22 = {};

async function buildShot22(T) {
  const shop = world.shop;
  shop.userData.lampScale = 0.5;
  const fwd = new THREE.Vector3(Math.sin(shop.rotation.y), 0, Math.cos(shop.rotation.y)).normalize();
  const lat = new THREE.Vector3(fwd.z, 0, -fwd.x).normalize();
  const counter = shop.localToWorld(new THREE.Vector3(0.05, 0.0, -1.30));
  const topY = shop.localToWorld(new THREE.Vector3(0, 1.01, 0)).y;   // counter top, not the floor
  s22.counter = counter; s22.fwd = fwd; s22.lat = lat;

  const ch = await loadCharacter('/models/modular_men_Worker.glb');
  tint(ch, { skin: '#7a5236', hair: '#141210', cloth: '#a8a294', cloth2: '#918b7d', trousers: '#6f6a5e' });
  pose(ch, { armL: 40, armR: 46, elbowL: 66, elbowR: 78, chest: 12, headPitch: 18 });
  const p = new THREE.Vector3(counter.x - fwd.x * 0.34, 0, counter.z - fwd.z * 0.34);
  p.y = terrainHeight(p.x, p.z);
  ch.root.position.copy(p);
  ch.root.rotation.y = Math.atan2(fwd.x, fwd.z) + Math.PI;
  scene.add(ch.root);
  s22.ch = ch;
  ch.root.updateMatrixWorld(true);

  const target = new THREE.Vector3(
    counter.x + fwd.x * 0.16 + lat.x * 0.14, topY + 0.115, counter.z + fwd.z * 0.16 + lat.z * 0.14
  );
  const err = reach(ch, 'R', target, { iters: 16 });
  ch.root.updateMatrixWorld(true);
  s22.reachErr = err;

  const hand = ch.bones['Hand.R'] || ch.bones['HandR'];
  s22.hand = hand;
  const hp = hand.getWorldPosition(new THREE.Vector3());
  s22.hand0 = hp.clone();

  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.030, 0.085, 14),
    new THREE.MeshStandardMaterial({ color: 0x9a8d76, roughness: 0.2, metalness: 0.1, transparent: true, opacity: 0.9 }));
  glass.position.set(hp.x + lat.x * 0.16 + fwd.x * 0.02, topY + 0.05, hp.z + lat.z * 0.16 + fwd.z * 0.02);
  scene.add(glass);
  s22.glass = glass;

  // the counter-top slab blows out under bloom: find it by size + height and knock it back
  shop.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    o.geometry.computeBoundingBox();
    const bb = o.geometry.boundingBox, sz = new THREE.Vector3();
    bb.getSize(sz);
    const wp = o.getWorldPosition(new THREE.Vector3());
    if (sz.x > 1.0 && sz.z > 0.4 && sz.y < 0.16 && Math.abs(wp.y - topY) < 0.25) {
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        if (m && m.color) m.color.multiplyScalar(0.34);
        if (m) { m.roughness = Math.max(m.roughness ?? 0.5, 0.9); m.metalness = 0; }
      }
    }
  });

  s22.cam0 = new THREE.Vector3(hp.x + fwd.x * 0.92 - lat.x * 0.20, topY + 0.50, hp.z + fwd.z * 0.92 - lat.z * 0.20);
  s22.aim0 = new THREE.Vector3(hp.x + lat.x * 0.07, hp.y + 0.02, hp.z + lat.z * 0.07);
  window.__s22 = s22;
  return s22;
}

function updateShot(t) {
  const s22 = window.__s22;
  const tr = 0.0016;
  const jx = tr * (Math.sin(t * 31.0) + 0.6 * Math.sin(t * 47.0));
  const jy = tr * (Math.sin(t * 27.0 + 1.1) + 0.5 * Math.sin(t * 53.0));
  const HX = parseFloat(Q.get('hx') || '1.5');
  if (s22.hand) { s22.hand.rotation.z = HX + jx * 12; s22.hand.rotation.x = jy * 10; }

  camera.position.set(
    s22.cam0.x + 0.012 * Math.sin(t * 0.9) + jx * 0.4,
    s22.cam0.y + 0.004 * Math.sin(t * 1.3),
    s22.cam0.z + 0.010 * Math.sin(t * 0.7)
  );
  camera.lookAt(s22.aim0.x + jx * 0.3, s22.aim0.y + jy * 0.3, s22.aim0.z);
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
  await buildShot22(T);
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
