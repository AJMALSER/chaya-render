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







// ---- Shot 25 — John in the rain, a glass of tea in his hand, not a drop spilled.
const s25 = {};

async function buildShot25(T) {
  const shop = world.shop;
  shop.userData.lampScale = 0.55;
  const cz = 6.2, cx = ROAD.x(cz) + 0.75;
  const gy = terrainHeight(cx, cz);
  s25.gy = gy;

  const ch = await loadCharacter('/models/modular_men_Suit.glb');
  tint(ch, { skin: '#6a4a33', cloth: '#101216', cloth2: '#0b0d10', trousers: '#15171b' });
  pose(ch, { armL: 58, armR: 58, elbowL: 34, elbowR: 30, chest: 2, headPitch: -1 });
  ch.root.position.set(cx, gy, cz);
  ch.root.rotation.y = 2.05;
  scene.add(ch.root);
  s25.ch = ch;
  ch.root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(ch.root);
  s25.y0 = box.min.y;
  s25.top = box.max.y;
  s25.head = ch.bones['Head'] || ch.bones['Head'.replace(/[^A-Za-z0-9]/g, '')];

  const fwd = new THREE.Vector3(Math.sin(ch.root.rotation.y), 0, Math.cos(ch.root.rotation.y));
  const right = new THREE.Vector3(Math.cos(ch.root.rotation.y), 0, -Math.sin(ch.root.rotation.y));
  s25.fwd = fwd; s25.right = right;

  // right hand up in front of the chest, holding the glass level
  const target = new THREE.Vector3(
    ch.root.position.x + fwd.x * 0.20 - right.x * 0.02,
    s25.y0 + 1.05,
    ch.root.position.z + fwd.z * 0.20 - right.z * 0.02
  );
  s25.reachErr = reach(ch, 'L', target, { iters: 18 });
  ch.root.updateMatrixWorld(true);
  const handR = ch.bones['Hand.L'] || ch.bones['HandL'];
  s25.handR = handR;

  // ---- the glass
  const glass = new THREE.Group();
  const glassMat = new THREE.MeshStandardMaterial({ color: 0xdfe9ec, roughness: 0.08, metalness: 0.0, transparent: true, opacity: 0.34 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.024, 0.088, 20, 1, true), glassMat);
  body.position.y = 0.044; glass.add(body);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.007, 20), glassMat);
  glass.add(base);
  const tea = new THREE.Mesh(new THREE.CylinderGeometry(0.0295, 0.0275, 0.005, 20),
    new THREE.MeshStandardMaterial({ color: 0x6d3f16, roughness: 0.22, metalness: 0.1, emissive: 0x2a1405, emissiveIntensity: 0.5 }));
  tea.position.y = 0.070; glass.add(tea);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.0312, 0.0022, 8, 22), glassMat);
  rim.rotation.x = Math.PI / 2; rim.position.y = 0.088; glass.add(rim);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.019, 0.0035, 8, 18, Math.PI * 1.35), glassMat);
  handle.position.set(-0.030, 0.046, 0); handle.rotation.z = -0.5; glass.add(handle);
  if (handR) {
    const hp = handR.getWorldPosition(new THREE.Vector3());
    glass.position.copy(hp);
    glass.position.y -= 0.028;
    glass.position.add(new THREE.Vector3(fwd.x * 0.012, 0, fwd.z * 0.012));
  } else {
    glass.position.copy(target);
  }
  scene.add(glass);
  s25.glass = glass;

  // a thin wisp of steam off the tea
  const N = 26;
  const sp = new Float32Array(N * 3);
  const seed = [];
  for (let i = 0; i < N; i++) seed.push({ a: Math.random() * 6.283, r: Math.random() * 0.012, ph: Math.random() });
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const steam = new THREE.Points(sg, new THREE.PointsMaterial({
    color: 0xe8e2d6, size: 0.011, transparent: true, opacity: 0.16, depthWrite: false
  }));
  scene.add(steam);
  s25.steam = steam; s25.seed = seed;

  const fill = new THREE.PointLight(0xd8e6ff, 1.2, 5.0, 2);
  scene.add(fill); s25.fill = fill;

  s25.cam0 = new THREE.Vector3(cx + fwd.x * 1.92, gy + 1.38, cz + fwd.z * 1.92);
  s25.aim0 = new THREE.Vector3(cx, gy + 1.26, cz);
  window.__s25 = s25;
  return s25;
}

function updateShot(t) {
  const s = window.__s25;
  const u = Math.min(1, t / 3.2);
  const push = 1 - 0.10 * u;
  camera.position.set(
    s.cam0.x - (s.cam0.x - s.aim0.x) * (1 - push) * 0.0,
    s.cam0.y + 0.010 * Math.sin(t * 0.9),
    s.cam0.z
  );
  camera.position.x = s.aim0.x + (s.cam0.x - s.aim0.x) * push;
  camera.position.z = s.aim0.z + (s.cam0.z - s.aim0.z) * push;
  camera.lookAt(s.aim0.x, s.aim0.y + 0.004 * Math.sin(t * 1.3), s.aim0.z);
  if (s.head) {
    s.head.rotation.x = 0.06 + 0.03 * Math.sin(t * 0.8);
    s.head.rotation.y = -0.06;
  }
  if (s.glass) s.glass.rotation.y += 0.0;
  if (s.steam) {
    const arr = s.steam.geometry.attributes.position.array;
    const gp = s.glass.position;
    for (let i = 0; i < s.seed.length; i++) {
      const sd = s.seed[i];
      const life = ((t * 0.42 + sd.ph) % 1);
      arr[i * 3] = gp.x + Math.cos(sd.a) * (sd.r + life * 0.030);
      arr[i * 3 + 1] = gp.y + 0.095 + life * 0.26;
      arr[i * 3 + 2] = gp.z + Math.sin(sd.a) * (sd.r + life * 0.030);
    }
    s.steam.geometry.attributes.position.needsUpdate = true;
    s.steam.material.opacity = 0.17;
  }
  s.fill.position.copy(camera.position).add(new THREE.Vector3(0, 0.20, 0));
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
  await buildShot25(T);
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
