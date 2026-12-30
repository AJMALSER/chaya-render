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














// ---- Shot 34 — Babu opens the dusty ledger: "ജോണിക്കുട്ടി — ഒരു ചായ — കടം", and the coin is under it.
const s34 = {};

function pageTex(write) {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 640;
  const c = cv.getContext('2d');
  c.fillStyle = '#cdbc92'; c.fillRect(0, 0, 512, 640);
  // age mottling and foxing
  for (let i = 0; i < 220; i++) {
    const x = Math.random() * 512, y = Math.random() * 640, r = 4 + Math.random() * 40;
    c.fillStyle = 'rgba(' + (150 + Math.random() * 40 | 0) + ',' + (120 + Math.random() * 30 | 0) + ',80,' + (0.05 + Math.random() * 0.10).toFixed(2) + ')';
    c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
  }
  c.strokeStyle = 'rgba(120,100,70,0.30)'; c.lineWidth = 1.2;
  for (let y = 70; y < 620; y += 34) { c.beginPath(); c.moveTo(30, y); c.lineTo(482, y); c.stroke(); }
  if (write) {
    c.fillStyle = 'rgba(38,28,22,0.92)';
    c.textBaseline = 'alphabetic';
    const lines = ['ജോണിക്കുട്ടി', 'ഒരു ചായ', 'കടം'];
    c.font = '600 38px "Noto Sans Malayalam","Manjari","Rachana",serif';
    lines.forEach((s, i) => c.fillText(s, 44, 168 + i * 58));
    c.strokeStyle = 'rgba(38,28,22,0.85)'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(46, 232); c.lineTo(300, 232); c.stroke();
    // a few older entries above, faded
    c.fillStyle = 'rgba(50,40,32,0.32)';
    for (let i = 0; i < 4; i++) {
      const y = 70 + i * 34;
      c.fillRect(46, y - 12, 120 + Math.random() * 200, 3);
      c.fillRect(300, y - 12, 60 + Math.random() * 90, 3);
    }
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

async function buildShot34(T) {
  const shop = world.shop;
  shop.userData.lampScale = 0.62;

  const L = (x, y, z) => shop.localToWorld(new THREE.Vector3(x, y, z));
  const counterY = shop.localToWorld(new THREE.Vector3(0, 1.01, 0)).y;
  const bookC = L(0.10, counterY + 0.012, -0.32);

  // ---- the ledger, open on the counter
  const book = new THREE.Group();
  book.position.copy(bookC);
  book.rotation.y = shop.rotation.y + 0.06;
  const coverM = new THREE.MeshStandardMaterial({ color: 0x3b2a1c, roughness: 0.88 });
  const PW = 0.235, PH = 0.33;
  for (const sx of [-1, 1]) {
    const cvr = new THREE.Mesh(new THREE.BoxGeometry(PW + 0.02, 0.010, PH + 0.02), coverM);
    cvr.position.set(sx * (PW / 2 + 0.004), 0.004, 0); book.add(cvr);
    const stack = new THREE.Mesh(new THREE.BoxGeometry(PW - 0.006, 0.016, PH - 0.006),
      new THREE.MeshStandardMaterial({ color: 0xc4b28a, roughness: 0.96 }));
    stack.position.set(sx * (PW / 2 + 0.004), 0.014, 0); book.add(stack);
  }
  // left page: the older entries; right page: Johnikutty's line and the coin
  const pgL = new THREE.Mesh(new THREE.PlaneGeometry(PW - 0.01, PH - 0.01),
    new THREE.MeshStandardMaterial({ map: pageTex(false), roughness: 0.95 }));
  pgL.rotation.x = -Math.PI / 2; pgL.position.set(-(PW / 2 + 0.004), 0.0225, 0); book.add(pgL);
  const pgR = new THREE.Mesh(new THREE.PlaneGeometry(PW - 0.01, PH - 0.01),
    new THREE.MeshStandardMaterial({ map: pageTex(true), roughness: 0.95 }));
  pgR.rotation.x = -Math.PI / 2; pgR.position.set(PW / 2 + 0.004, 0.0225, 0); book.add(pgR);
  scene.add(book); s34.book = book;

  // the coin, sitting low on the right page
  const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.0035, 26),
    new THREE.MeshStandardMaterial({ color: 0xc8b06a, roughness: 0.30, metalness: 0.85 }));
  coin.position.set(0.055, 0.028, 0.085); book.add(coin); s34.coin = coin;
  scene.add(coin);
  coin.position.copy(bookC).add(new THREE.Vector3(0.055, 0.026, 0.085).applyAxisAngle(new THREE.Vector3(0, 1, 0), book.rotation.y));
  s34.coinY = coin.position.y;

  // the counter's front, in shadow: without it the shot looks under the slab at his legs
  const apron = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.20, 0.10),
    new THREE.MeshStandardMaterial({ color: 0x171310, roughness: 0.95 }));
  const ap = L(0.10, counterY - 0.62, 0.10);
  apron.position.copy(ap);
  apron.rotation.y = shop.rotation.y;
  scene.add(apron); s34.apron = apron;

  // ---- Babu behind the counter, leaning over the book
  const babu = await loadCharacter('/models/modular_men_Worker.glb');
  tint(babu, { skin: '#5c3f2c', cloth: '#d9d2c4', cloth2: '#8a8578', trousers: '#1b1f24' });
  const bpos = L(0.10, 0, -0.58);
  babu.root.position.set(bpos.x, bpos.y, bpos.z);
  babu.root.rotation.y = shop.rotation.y + Math.PI;
  scene.add(babu.root); s34.babu = babu;
  pose(babu, { armL: 58, armR: 54, elbowL: 46, elbowR: 50, chest: 26, headPitch: 34, hipsPitch: 8 });
  const hL = reach(babu, 'L', L(-0.06, counterY + 0.03, -0.34), { iters: 30 });
  reach(babu, 'R', L(0.26, counterY + 0.03, -0.40), { iters: 30 });
  babu.root.updateMatrixWorld(true);

  // dust in the lamp light over the book
  const motes = [];
  const dustM = new THREE.SpriteMaterial({ color: 0xfff0d0, transparent: true, opacity: 0.0, depthWrite: false });
  for (let i = 0; i < 14; i++) {
    const sp = new THREE.Sprite(dustM.clone());
    sp.scale.setScalar(0.0025 + Math.random() * 0.0035);
    sp.userData = { ph: Math.random() * 6.28, sp: 0.10 + Math.random() * 0.22, y0: Math.random() * 0.34, x: (Math.random() - 0.5) * 0.42, z: (Math.random() - 0.5) * 0.34 };
    sp.position.copy(bookC).add(new THREE.Vector3(sp.userData.x, 0.02 + sp.userData.y0, sp.userData.z));
    scene.add(sp); motes.push(sp);
  }
  s34.motes = motes;

  // ---- camera: over the book, Babu's face above it
  s34.cam0 = L(0.19, counterY + 0.60, 0.05);
  s34.aim0 = L(0.17, counterY + 0.02, -0.34);
  s34.bookC = bookC;
  window.__s34 = s34;
  return s34;
}

function updateShot(t) {
  const s = window.__s34;
  if (!s) return true;

  // a slow push in on the page, breathing slightly
  const push = 1 - 0.10 * Math.min(1, t / 3.2);
  const cx = s.aim0.x + (s.cam0.x - s.aim0.x) * push;
  const cy = s.aim0.y + (s.cam0.y - s.aim0.y) * push;
  const cz = s.aim0.z + (s.cam0.z - s.aim0.z) * push;
  camera.position.set(cx, cy + 0.006 * Math.sin(t * 1.7), cz);
  camera.lookAt(s.aim0.x, s.aim0.y + 0.01, s.aim0.z);
  camera.updateMatrixWorld();
  if (window.__frameOn) window.__frameOn(camera);

  // his right hand slides down the page, reading; the left holds the page edge
  // dust drifts through the lamp light
  if (s.motes) for (const sp of s.motes) {
    const u = sp.userData;
    const ph = (t * u.sp + u.ph) % 1;
    sp.position.y = s.bookC.y + 0.02 + u.y0 + ph * 0.26;
    sp.position.x = s.bookC.x + u.x + 0.012 * Math.sin(t * 0.9 + u.ph);
    sp.position.z = s.bookC.z + u.z + 0.010 * Math.cos(t * 0.7 + u.ph);
    sp.material.opacity = 0.16 * Math.sin(Math.PI * ph);
  }
  // the coin catches the lamp: a small glint pulse
  const gl = 0.5 + 0.5 * Math.sin(t * 2.4 - 0.6);
  if (s.coin) {
    s.coin.position.y = s.coinY + 0.0004 * gl;
    s.coin.rotation.y = 0.4 * t;
  }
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
  await buildShot34(T);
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
