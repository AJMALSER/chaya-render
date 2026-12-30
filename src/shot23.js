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





// ---- Shot 23 — the assistant in the mirror: a look, a small smile, then the watch.
const s23 = {};

async function buildShot23(T) {
  const shop = world.shop;
  shop.userData.lampScale = 0.62;
  const fwd = new THREE.Vector3(Math.sin(shop.rotation.y), 0, Math.cos(shop.rotation.y)).normalize();
  const lat = new THREE.Vector3(fwd.z, 0, -fwd.x).normalize();
  s23.fwd = fwd; s23.lat = lat;

  const P = (x, y, z) => shop.localToWorld(new THREE.Vector3(x, y, z));
  const mirrorAt = P(3.52, 1.50, 1.05);
  s23.mirrorAt = mirrorAt;

  const mirror = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.82),
    new THREE.MeshStandardMaterial({ color: 0x9aa4a6, roughness: 0.06, metalness: 1.0 }));
  mirror.position.copy(mirrorAt);
  mirror.rotation.y = shop.rotation.y - Math.PI / 2;
  scene.add(mirror);
  const frameM = new THREE.MeshStandardMaterial({ color: 0x3a2a1c, roughness: 0.7, metalness: 0.1 });
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.88, 0.03), frameM);
  frame.position.copy(mirrorAt); frame.position.add(lat.clone().multiplyScalar(0.012));
  frame.rotation.y = shop.rotation.y - Math.PI / 2;
  scene.add(frame);
  s23.mirror = mirror;

  const ch = await loadCharacter('/models/modular_men_Suit.glb');
  tint(ch, { skin: '#5a3d2b', cloth: '#0f1114', cloth2: '#0b0c0e', trousers: '#141519' });
  pose(ch, { armL: 58, armR: 62, elbowL: 34, elbowR: 30, chest: 4, headPitch: 2 });
  const base = P(1.78, 0.0, 1.05);
  base.y = terrainHeight(base.x, base.z);
  ch.root.position.copy(base);
  ch.root.rotation.y = shop.rotation.y + 0.55;
  scene.add(ch.root);
  s23.ch = ch;
  ch.root.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(ch.root);
  s23.top = box.max.y; s23.y0 = box.min.y;
  s23.head = ch.bones['Head'] || ch.bones['Head'.replace(/[^A-Za-z0-9]/g, '')];

  const wd = new THREE.Vector3(fwd.x * 0.85 + lat.x * 0.52, 0, fwd.z * 0.85 + lat.z * 0.52);
  const wristTarget = new THREE.Vector3(base.x + wd.x * 0.26 + lat.x * 0.10, s23.y0 + 1.28, base.z + wd.z * 0.26 + lat.z * 0.10);
  s23.reachErr = reach(ch, 'L', wristTarget, { iters: 16 });
  ch.root.updateMatrixWorld(true);
  const handL = ch.bones['Hand.L'] || ch.bones['HandL'];
  if (handL) {
    const hp = handL.getWorldPosition(new THREE.Vector3());
    const watch = new THREE.Group();
    const caseM = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.009, 16),
      new THREE.MeshStandardMaterial({ color: 0xc9ced2, roughness: 0.22, metalness: 1.0 }));
    caseM.rotation.z = Math.PI / 2; watch.add(caseM);
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.017, 16),
      new THREE.MeshStandardMaterial({ color: 0xe8e2cf, roughness: 0.35, metalness: 0.1, emissive: 0x2a2418, emissiveIntensity: 0.4 }));
    face.rotation.y = -Math.PI / 2; face.position.x = 0.0055; watch.add(face);
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.005, 6, 18),
      new THREE.MeshStandardMaterial({ color: 0x241a12, roughness: 0.8 }));
    strap.rotation.y = Math.PI / 2; watch.add(strap);
    watch.position.copy(hp);
    scene.add(watch);
    s23.watch = watch;
  }

  const cpos = P(2.66, 1.63, 2.46);
  s23.cam0 = cpos;
  s23.aim0 = new THREE.Vector3(base.x, s23.y0 + 1.50, base.z);
  window.__s23 = s23;
  return s23;
}

function updateShot(t) {
  const s23 = window.__s23;
  const lookDown = Math.max(0, Math.min(1, (t - 1.5) / 0.8));
  if (s23.head) {
    s23.head.rotation.x = 0.10 - 0.42 * lookDown + 0.012 * Math.sin(t * 2.2);
    s23.head.rotation.z = 0.045 * (1 - lookDown);
    s23.head.rotation.y = 0.05 * (1 - lookDown);
  }
  if (Q.get('dbgcam') === '1') {
    const shop = world.shop;
    camera.position.copy(shop.localToWorld(new THREE.Vector3(0.2, 3.4, 4.2)));
    camera.lookAt(shop.localToWorld(new THREE.Vector3(0.3, 1.3, -2.2)));
    camera.updateMatrixWorld();
    return true;
  }
  camera.position.set(s23.cam0.x + 0.010 * Math.sin(t * 0.8), s23.cam0.y + 0.006 * Math.sin(t * 1.1), s23.cam0.z);
  camera.lookAt(s23.aim0.x, s23.aim0.y + 0.004 * Math.sin(t * 1.4), s23.aim0.z);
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
  await buildShot23(T);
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
