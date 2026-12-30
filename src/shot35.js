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














// ---- Shot 35 — the car goes into the rain; title: തുടരും... Part 2
const s35 = {};

function car35() {
  const g = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ color: 0x0e1114, roughness: 0.62, metalness: 0.08 });
  const glassM = new THREE.MeshStandardMaterial({ color: 0x0b1114, roughness: 0.35, metalness: 0.2 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.62, 4.10), paint); body.position.y = 0.72; g.add(body);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.60, 0.52, 2.05), paint); cabin.position.set(0, 1.24, -0.10); g.add(cabin);
  const rear = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.40, 0.05), glassM); rear.position.set(0, 1.24, -1.14); rear.rotation.x = -0.18; g.add(rear);
  const tyreM = new THREE.MeshStandardMaterial({ color: 0x0d0f10, roughness: 0.95 });
  for (const zz of [1.30, -1.30]) for (const sx of [1, -1]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.22, 14), tyreM);
    w.rotation.z = Math.PI / 2; w.position.set(sx * 0.86, 0.33, zz); g.add(w);
  }
  s35.tails = [];
  for (const sx of [1, -1]) {
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.13, 0.06),
      new THREE.MeshStandardMaterial({ color: 0xff2a12, emissive: 0xff2200, emissiveIntensity: 5.0, roughness: 0.3 }));
    t.position.set(sx * 0.62, 0.86, -2.06); g.add(t);
    s35.tails.push(t);
  }
  const glow = new THREE.PointLight(0xff3a18, 2.6, 9, 2);
  glow.position.set(0, 0.9, -2.3); g.add(glow); s35.glow = glow;
  return g;
}

function title35() {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512;
  const c = cv.getContext('2d');
  c.clearRect(0, 0, 1024, 512);
  c.textAlign = 'center';
  c.fillStyle = 'rgba(255,246,232,0.97)';
  c.font = '600 112px "Noto Sans Malayalam","Manjari",serif';
  c.fillText('തുടരും...', 512, 250);
  c.font = '300 64px Georgia,serif';
  c.fillStyle = 'rgba(255,240,220,0.85)';
  c.fillText('Part 2', 512, 356);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.40, 0.20),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0, depthTest: false, depthWrite: false }));
  m.renderOrder = 20;
  return m;
}

async function buildShot35(T) {
  const shop = world.shop;
  shop.userData.lampScale = 0.55;

  const car = car35();
  scene.add(car); s35.car = car;

  // spray thrown up behind the car
  const sprayTex = (() => {
    const cv = document.createElement('canvas'); cv.width = 128; cv.height = 128;
    const c = cv.getContext('2d');
    const gr = c.createRadialGradient(64, 64, 4, 64, 64, 62);
    gr.addColorStop(0, 'rgba(226,232,236,0.55)');
    gr.addColorStop(0.5, 'rgba(210,220,226,0.18)');
    gr.addColorStop(1, 'rgba(210,220,226,0)');
    c.fillStyle = gr; c.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(cv);
  })();
  s35.spray = [];
  for (let i = 0; i < 10; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: sprayTex, transparent: true, opacity: 0.0, depthWrite: false }));
    sp.scale.setScalar(0.7 + Math.random() * 0.8);
    sp.userData = { ph: Math.random(), drift: (Math.random() - 0.5) * 0.5 };
    scene.add(sp); s35.spray.push(sp);
  }

  // title card, riding with the camera
  scene.add(camera);
  const ti = title35();
  ti.position.set(0, 0.125, -1.15);
  camera.add(ti); s35.title = ti;

  // camera on the roadside, looking after the car
  const cz = -4.0;
  const cx = ROAD.x(cz) + 2.35;
  s35.cam0 = new THREE.Vector3(cx, terrainHeight(cx, cz) + 1.35, cz);
  const az = -24;
  s35.aim0 = new THREE.Vector3(ROAD.x(az) + 0.9, terrainHeight(ROAD.x(az), az) + 0.85, az);
  window.__s35 = s35;
  return s35;
}

function carAt(z) {
  const x = ROAD.x(z) + 0.85;
  const dx = (ROAD.x(z + 0.6) - ROAD.x(z - 0.6)) / 1.2;
  return { x, y: terrainHeight(x, z) + 0.02, rot: Math.atan2(dx, -1) };
}

function updateShot(t) {
  const s = window.__s35;
  if (!s) return true;

  // the car pulls away and shrinks into the rain
  const z = -14.5 - 6.2 * t;
  const p = carAt(z);
  s.car.position.set(p.x, p.y, z);
  s.car.rotation.y = p.rot;
  const fade = Math.min(1, Math.max(0, (t - 0.2) / 2.4));
  s.tails.forEach((m) => { m.material.emissiveIntensity = 4.2 + 0.5 * Math.sin(t * 9); });
  if (s.glow) s.glow.intensity = 2.6 * (1 - 0.35 * fade);

  // spray behind the wheels
  s.spray.forEach((sp, i) => {
    const u = sp.userData;
    const ph = (t * 0.55 + u.ph) % 1;
    sp.position.set(p.x + u.drift * 0.8, p.y + 0.18 + ph * 0.5, z + 1.9 + ph * 1.6);
    sp.material.opacity = 0.20 * Math.sin(Math.PI * ph);
  });

  // a slow push in, and the title comes up at the end
  const push = 1 - 0.05 * Math.min(1, t / 3.2);
  camera.position.set(
    s.aim0.x + (s.cam0.x - s.aim0.x) * push,
    s.cam0.y + (s.aim0.y - s.cam0.y) * (1 - push),
    s.aim0.z + (s.cam0.z - s.aim0.z) * push
  );
  camera.lookAt(s.aim0.x, s.aim0.y, s.aim0.z);
  camera.updateMatrixWorld();
  const tp = Math.min(1, Math.max(0, (t - 1.75) / 1.05));
  s.title.material.opacity = tp;
  s.title.position.y = 0.125 + 0.012 * (1 - tp);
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
  await buildShot35(T);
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
