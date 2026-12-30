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















// ---- Shot 33 — a look from the car at the old board; the glass is raised.
const s33 = {};

function streakTex() {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 512;
  const c = cv.getContext('2d');
  c.clearRect(0, 0, 256, 512);
  for (let i = 0; i < 90; i++) {
    const x = Math.random() * 256, y = Math.random() * 512, h = 30 + Math.random() * 150;
    const g = c.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.4, 'rgba(235,245,255,0.30)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.strokeStyle = g; c.lineWidth = 0.6 + Math.random() * 1.4;
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + (Math.random() - 0.5) * 4, y + h); c.stroke();
  }
  for (let i = 0; i < 70; i++) {
    const x = Math.random() * 256, y = Math.random() * 512, r = 1 + Math.random() * 3.2;
    c.fillStyle = 'rgba(240,248,255,' + (0.12 + Math.random() * 0.22).toFixed(2) + ')';
    c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
  }
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

async function buildShot33(T) {
  const shop = world.shop;
  shop.userData.lampScale = 0.6;

  // the old board hanging under the shop eave
  const board = new THREE.Group();
  const woodM = new THREE.MeshStandardMaterial({ color: 0x6a5a44, roughness: 0.9 });
  const face = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.46, 0.035), woodM);
  board.add(face);
  const rimM = new THREE.MeshStandardMaterial({ color: 0x3f3428, roughness: 0.92 });
  for (const yy of [0.245, -0.245]) {
    const r = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.035, 0.05), rimM);
    r.position.y = yy; board.add(r);
  }
  // faded lettering: a few soft strokes, unreadable at distance, like an old painted sign
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256;
  const c = cv.getContext('2d');
  c.fillStyle = '#6a5a44'; c.fillRect(0, 0, 512, 256);
  c.strokeStyle = 'rgba(38,30,22,0.75)'; c.lineWidth = 7; c.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const x = 46 + i * 88;
    c.beginPath(); c.moveTo(x, 96); c.bezierCurveTo(x + 14, 62, x + 34, 62, x + 40, 96);
    c.bezierCurveTo(x + 30, 130, x + 12, 128, x + 6, 150); c.stroke();
  }
  c.strokeStyle = 'rgba(38,30,22,0.4)'; c.lineWidth = 4;
  for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(60 + i * 110, 196); c.lineTo(150 + i * 110, 196); c.stroke(); }
  const bt = new THREE.CanvasTexture(cv);
  const paint = new THREE.Mesh(new THREE.PlaneGeometry(0.90, 0.44),
    new THREE.MeshStandardMaterial({ map: bt, roughness: 0.92 }));
  paint.position.z = 0.019; board.add(paint);

  const bp = new THREE.Vector3(shop.position.x + 3.2, shop.position.y + 2.05, shop.position.z + 2.9);
  board.position.copy(bp);
  board.rotation.y = 0.98 + Math.PI;   // facing the road
  s33.board = board;   // not added: the shop's own painted sign is the old board in this shot

  // the car: window frame in the near field
  const frameM = new THREE.MeshStandardMaterial({ color: 0x0c0d0f, roughness: 0.7 });
  const frame = new THREE.Group();
  const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.10, 1.6, 0.10), frameM);
  sideL.position.set(-0.62, 0, 0); frame.add(sideL);
  const sideR = sideL.clone(); sideR.position.x = 0.62; frame.add(sideR);
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.11, 0.10), frameM);
  top.position.set(0, 0.62, 0); frame.add(top);
  const bottom = top.clone(); bottom.position.y = -0.66; frame.add(bottom);
  frame.visible = false;   // at 0.62 m the posts sit outside a 21-degree horizontal frame anyway
  scene.add(frame); s33.frame = frame;

  // rain on the window glass, just in front of the lens
  const st = streakTex();
  const rainGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.19, 0.35),
    new THREE.MeshBasicMaterial({ map: st, transparent: true, opacity: 0.34, depthWrite: false, depthTest: false }));
  st.repeat.set(2.0, 2.4);
  rainGlass.renderOrder = 12;
  scene.add(rainGlass); s33.rainGlass = rainGlass; s33.st = st;

  // the glass of tea raised into the near field
  const glass = new THREE.Group();
  const gm = new THREE.MeshStandardMaterial({ color: 0x9fb8c2, roughness: 0.10, metalness: 0.05, transparent: true, opacity: 0.20 });
  const gb = new THREE.Mesh(new THREE.CylinderGeometry(0.040, 0.031, 0.105, 20, 1, true), gm);
  gb.position.y = 0.052; glass.add(gb);
  glass.add(new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.031, 0.008, 20), gm));
  const tea = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.036, 0.006, 20),
    new THREE.MeshStandardMaterial({ color: 0x4a2609, roughness: 0.14, metalness: 0.15 }));
  tea.position.y = 0.090; glass.add(tea);
  const brew = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.027, 0.072, 18),
    new THREE.MeshStandardMaterial({ color: 0x7a3d0e, roughness: 0.22, metalness: 0.05 }));
  brew.position.y = 0.052; glass.add(brew);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.0405, 0.0032, 6, 24),
    new THREE.MeshStandardMaterial({ color: 0x8d949a, roughness: 0.28, metalness: 0.55 }));
  rim.rotation.x = Math.PI / 2; rim.position.y = 0.104; glass.add(rim);
  scene.add(camera);
  camera.add(glass); glass.position.set(0.070, -0.30, -0.62); s33.glass = glass;

  s33.cam0 = new THREE.Vector3(ROAD.x(-3.6) + 1.25, terrainHeight(ROAD.x(-3.6), -3.6) + 1.28, -3.6);
  s33.aim0 = new THREE.Vector3(shop.position.x + 1.1, shop.position.y + 1.55, shop.position.z + 2.6);
  window.__s33 = s33;
  return s33;
}

function updateShot(t) {
  const s = window.__s33;
  const cam = camera;

  // the window frame and the rain glass ride with the camera
  s.frame.position.copy(cam.position);
  s.frame.quaternion.copy(cam.quaternion);
  s.frame.translateZ(-0.62);
  s.frame.updateMatrixWorld(true);
  s.rainGlass.position.copy(cam.position);
  s.rainGlass.quaternion.copy(cam.quaternion);
  s.rainGlass.translateZ(-0.50);
  s.st.offset.y = -0.10 * t;
  s.st.offset.x = 0.004 * Math.sin(t * 2.0);

  // the glass comes up into the bottom of frame
  const up = Math.max(0, Math.min(1, (t - 0.5) / 1.3));
  s.glass.position.set(0.070, -0.30 + 0.13 * up, -0.62);
  s.glass.rotation.set(0, 0, 0.10 * Math.sin(t * 2.0));

  const push = 1 - 0.07 * Math.min(1, t / 3.2);
  cam.position.set(
    s.aim0.x + (s.cam0.x - s.aim0.x) * push,
    s.cam0.y + 0.006 * Math.sin(t * 1.5),
    s.aim0.z + (s.cam0.z - s.aim0.z) * push
  );
  cam.lookAt(s.aim0.x, s.aim0.y, s.aim0.z);
  cam.updateMatrixWorld();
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
  await buildShot33(T);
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
