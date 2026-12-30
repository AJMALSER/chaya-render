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

// ---- Shot 16 — പഴയ bus പോകുന്നു; ആ ഒറ്റ രൂപം. The old bus goes by; the one figure left.
// Exterior, daytime rain. The bus sweeps across the foreground and takes the frame with it,
// then it is gone and he is still standing there with his bundle.
const s16 = {};

function makeBus() {
  const g = new THREE.Group();
  const cream = new THREE.MeshStandardMaterial({ color: 0xb3a67f, roughness: 0.74, metalness: 0.08 });
  const white = new THREE.MeshStandardMaterial({ color: 0xd6d2c3, roughness: 0.72, metalness: 0.05 });
  const rust  = new THREE.MeshStandardMaterial({ color: 0x6b452b, roughness: 0.92, metalness: 0.04 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x1a242e, roughness: 0.16, metalness: 0.55 });
  const dark  = new THREE.MeshStandardMaterial({ color: 0x15181b, roughness: 0.6, metalness: 0.15 });
  const L = 7.4, Wd = 2.3;

  const lower = new THREE.Mesh(new THREE.BoxGeometry(Wd, 1.02, L), cream); lower.position.y = 1.06; g.add(lower);
  const upper = new THREE.Mesh(new THREE.BoxGeometry(Wd, 1.12, L), white); upper.position.y = 2.13; g.add(upper);
  const roof  = new THREE.Mesh(new THREE.BoxGeometry(Wd + 0.05, 0.13, L + 0.05), white); roof.position.y = 2.73; g.add(roof);
  const skirt = new THREE.Mesh(new THREE.BoxGeometry(Wd + 0.015, 0.34, L), rust); skirt.position.y = 0.63; g.add(skirt);
  const band  = new THREE.Mesh(new THREE.BoxGeometry(Wd + 0.02, 0.10, L), rust); band.position.y = 1.58; g.add(band);

  for (let i = 0; i < 5; i++) {
    const z = -L / 2 + 0.9 + i * 1.42;
    for (const sgn of [1, -1]) {
      const w = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.70, 1.16), glass);
      w.position.set(sgn * (Wd / 2 + 0.004), 2.24, z); g.add(w);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.76, 0.05), white);
      frame.position.set(sgn * (Wd / 2 + 0.006), 2.24, z - 0.60); g.add(frame);
    }
  }
  const ws = new THREE.Mesh(new THREE.BoxGeometry(Wd - 0.22, 0.82, 0.05), glass);
  ws.position.set(0, 2.26, L / 2 + 0.012); g.add(ws);
  const wsF = new THREE.Mesh(new THREE.BoxGeometry(Wd - 0.06, 0.10, 0.08), white);
  wsF.position.set(0, 1.80, L / 2 + 0.02); g.add(wsF);
  const board = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.24, 0.04),
    new THREE.MeshStandardMaterial({ color: 0x2a2118, roughness: 0.8 }));
  board.position.set(0, 2.60, L / 2 + 0.02); g.add(board);
  for (const sgn of [1, -1]) {
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0xf6e2b4, emissive: 0xf0d79a, emissiveIntensity: 1.5, roughness: 0.3 }));
    lamp.position.set(sgn * 0.78, 1.16, L / 2 + 0.03); g.add(lamp);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.10, 0.04),
      new THREE.MeshStandardMaterial({ color: 0x5a1a14, emissive: 0x40100c, emissiveIntensity: 0.6 }));
    tail.position.set(sgn * 0.85, 1.16, -L / 2 - 0.02); g.add(tail);
  }
  // wheels
  const tyre = new THREE.MeshStandardMaterial({ color: 0x14161a, roughness: 0.95 });
  const hub = new THREE.MeshStandardMaterial({ color: 0x8d8f92, roughness: 0.5, metalness: 0.6 });
  s16.wheels = [];
  for (const z of [L / 2 - 1.25, -L / 2 + 1.45]) {
    for (const sgn of [1, -1]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.30, 18), tyre);
      w.rotation.z = Math.PI / 2; w.position.set(sgn * (Wd / 2 - 0.06), 0.52, z); g.add(w);
      const h = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.20, 0.32, 12), hub);
      h.rotation.z = Math.PI / 2; h.position.copy(w.position); g.add(h);
      s16.wheels.push(w, h);
    }
  }
  // roof luggage: two sacks and a box, the village's goods
  const sackM = new THREE.MeshStandardMaterial({ color: 0x8b7a5c, roughness: 0.95 });
  const boxM = new THREE.MeshStandardMaterial({ color: 0x7d6444, roughness: 0.9 });
  const s1 = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 8), sackM);
  s1.scale.set(1.1, 0.75, 0.95); s1.position.set(0.1, 2.94, -1.1); g.add(s1);
  const s2 = new THREE.Mesh(new THREE.SphereGeometry(0.30, 10, 8), sackM);
  s2.scale.set(1.05, 0.7, 0.9); s2.position.set(-0.15, 2.92, 0.7); g.add(s2);
  const bx = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.42, 0.9), boxM);
  bx.position.set(0.05, 2.98, 2.0); g.add(bx);
  // rust patches, so it is an old bus and not a new one
  for (let i = 0; i < 7; i++) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.10 + 0.10 * ((i * 37) % 5) / 5, 0.16 + 0.20 * ((i * 53) % 7) / 7), rust);
    p.position.set((i % 2 ? 1 : -1) * (Wd / 2 + 0.012), 0.95 + 0.25 * ((i * 29) % 6) / 6, -3.0 + i * 0.95);
    g.add(p);
  }
  return g;
}

async function buildShot16(T) {
  const camZ = 8.0;
  const camX = ROAD.x(camZ) + 4.2;
  const figZ = 15.0, figX = ROAD.x(figZ) - 2.6;

  // the old man on the far verge
  const ch = await loadCharacter('/models/modular_men_Casual2.glb');
  tint(ch, { skin: '#6a4830', hair: '#cfccc2', cloth: '#c9cbca', cloth2: '#9aa0a2', trousers: '#e2dccb' });
  pose(ch, { armL: 74, armR: 78, elbowL: 14, elbowR: 16, chest: 9, headPitch: 12, headYaw: 8 });
  ch.root.position.set(figX, terrainHeight(figX, figZ), figZ);
  ch.root.rotation.y = -1.52;
  scene.add(ch.root);
  ch.root.updateMatrixWorld(true);
  s16.man = ch;
  const fwd = new THREE.Vector3(Math.sin(ch.root.rotation.y), 0, Math.cos(ch.root.rotation.y));
  const right = new THREE.Vector3(Math.cos(ch.root.rotation.y), 0, -Math.sin(ch.root.rotation.y));
  const chest = ch.bones['Chest'] || ch.bones['Torso'];
  const cp = chest.getWorldPosition(new THREE.Vector3());
  s16.chest = cp; s16.fwd = fwd; s16.right = right;

  // the bundle he carries: a cloth sack held against the belly with both hands
  const sack = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 10),
    new THREE.MeshStandardMaterial({ color: 0x8f7f63, roughness: 0.95 }));
  sack.scale.set(1.0, 1.15, 0.75);
  const grip = cp.clone().addScaledVector(fwd, 0.20).add(new THREE.Vector3(0, -0.16, 0));
  sack.position.copy(grip).addScaledVector(fwd, -0.02);
  scene.add(sack);
  s16.sack = sack; s16.grip = grip;
  reach(ch, 'L', grip.clone().addScaledVector(right, 0.075).add(new THREE.Vector3(0, 0.02, 0)));
  reach(ch, 'R', grip.clone().addScaledVector(right, -0.075).add(new THREE.Vector3(0, 0.02, 0)));

  // a stick in the right hand, tip in the mud
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.014, 0.95, 6),
    new THREE.MeshStandardMaterial({ color: 0x4a3722, roughness: 0.95 }));
  const hand = ch.bones['Hand.R'] || ch.bones['HandR'];
  if (hand) {
    const hw = hand.getWorldPosition(new THREE.Vector3());
    stick.position.copy(hw).add(new THREE.Vector3(0, -0.42, 0));
    stick.position.y = terrainHeight(figX + 0.2, figZ + 0.1) + 0.46;
    stick.rotation.z = 0.12;
    scene.add(stick);
  }

  // the bus
  const bus = makeBus();
  scene.add(bus);
  s16.bus = bus;

  // camera: low on the near verge, looking across the road at him
  s16.cam0 = new THREE.Vector3(camX, terrainHeight(camX, camZ) + 1.35, camZ);
  s16.look0 = new THREE.Vector3(figX + 0.75, terrainHeight(figX, figZ) + 0.92, figZ + 0.6);

  // a cold key from the sky side so he reads against the wet grey, and a warm shop glow behind
  const key = new THREE.DirectionalLight(0xcfd9e4, 1.15);
  key.position.set(camX + 6, 14, camZ + 8); scene.add(key);
  const warm = new THREE.PointLight(0xffbe7a, 4.2, 16, 2);
  warm.position.set(ROAD.x(-16) - 6.0, terrainHeight(ROAD.x(-16) - 6.0, -16) + 2.2, -16);
  scene.add(warm);

  window.__s16 = s16;
  return s16;
}

function updateShot(t) {
  const s16 = window.__s16;
  const DUR = window.__DUR || 3.2;
  const a = Math.min(1, Math.max(0, t / DUR));
  const e = a * a * (3 - 2 * a);

  // the bus runs from behind the camera out past him
  const SPEED = 10.4;
  const z = 26.0 - SPEED * t;
  const x = ROAD.x(z);
  s16.bus.position.set(x - 0.9, terrainHeight(x, z) - 0.02, z);
  const dx = 0.0238 * Math.cos(z * 0.017) + 0.026 * Math.cos(z * 0.052 + 1.1);
  s16.bus.rotation.y = Math.atan2(dx, 1);
  s16.bus.rotation.z = 0.008 * Math.sin(t * 3.1);
  for (const w of s16.wheels) w.rotation.x -= SPEED * 0.016 / 0.52;

  // camera: a slow push and a small pan that keeps him just off centre
  const cp = s16.cam0.clone().addScaledVector(new THREE.Vector3(-1, 0, -1).normalize(), 0.55 * e);
  cp.y = s16.cam0.y + 0.02 * Math.sin(t * 1.7);
  camera.position.copy(cp);
  camera.lookAt(s16.look0.x - 0.15 * e, s16.look0.y, s16.look0.z);
  camera.updateMatrixWorld();
  if (window.__frameOn) window.__frameOn(camera);

  // he sways a hair, the way an old man stands in the wind
  s16.man.root.rotation.z = 0.010 * Math.sin(t * 1.9);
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
  await buildShot16(T);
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
