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






// ---- Shot 24 — door, shoe, water. Three cuts, 32 frames at 10 fps.
const s24 = {};

function makeBoot24() {
  const g = new THREE.Group();
  const leather = new THREE.MeshStandardMaterial({ color: 0x3f342a, roughness: 0.34, metalness: 0.25 });
  const soleM = new THREE.MeshStandardMaterial({ color: 0x0a0a09, roughness: 0.85 });
  const sole = new THREE.Mesh(new THREE.BoxGeometry(0.150, 0.052, 0.345), soleM);
  sole.position.set(0, 0.026, 0.045); g.add(sole);
  const up = new THREE.Mesh(new THREE.BoxGeometry(0.132, 0.135, 0.275), leather);
  up.position.set(0, 0.118, 0.035); g.add(up);
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.128, 0.175, 0.14), leather);
  shaft.position.set(0, 0.242, -0.055); g.add(shaft);
  const toe = new THREE.Mesh(new THREE.BoxGeometry(0.132, 0.078, 0.105), leather);
  toe.position.set(0, 0.080, 0.190); g.add(toe);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.066, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), leather);
  cap.rotation.x = Math.PI / 2; cap.position.set(0, 0.078, 0.232); g.add(cap);
  const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.064, 0.56, 14),
    new THREE.MeshStandardMaterial({ color: 0x171b20, roughness: 0.95 }));
  calf.position.set(0, 0.52, -0.06); g.add(calf);
  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.080, 0.055, 14),
    new THREE.MeshStandardMaterial({ color: 0x0d0f12, roughness: 0.9 }));
  cuff.position.set(0, 0.31, -0.055); g.add(cuff);
  return g;
}

function makePuddle24(r) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 128, 128);
  g.filter = 'blur(7px)';
  const grd = g.createRadialGradient(64, 64, 8, 64, 64, 62);
  grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.7, 'rgba(255,255,255,0.8)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.beginPath(); g.ellipse(64, 64, 60, 44, 0.15, 0, 7); g.fill();
  const tex = new THREE.CanvasTexture(c);
  const m = new THREE.Mesh(new THREE.CircleGeometry(r, 40), new THREE.MeshStandardMaterial({
    color: 0x1b2125, roughness: 0.05, metalness: 0.6, alphaMap: tex, transparent: true, depthWrite: false
  }));
  m.rotation.x = -Math.PI / 2;
  return m;
}

async function buildShot24(T) {
  const shop = world.shop;
  shop.userData.lampScale = 0.52;
  const P = (x, y, z) => shop.localToWorld(new THREE.Vector3(x, y, z));
  const fwd = new THREE.Vector3(Math.sin(shop.rotation.y), 0, Math.cos(shop.rotation.y)).normalize();
  const lat = new THREE.Vector3(fwd.z, 0, -fwd.x).normalize();

  // ---- the door: a plank panel hinged on the shop's front edge
  const pivot = new THREE.Group();
  pivot.position.copy(P(-1.62, 0, 2.74));
  pivot.rotation.y = shop.rotation.y;
  scene.add(pivot);
  const wood = new THREE.MeshStandardMaterial({ color: 0x5a3c24, roughness: 0.72, metalness: 0.06 });
  const plankW = 1.10, plankH = 2.04;
  for (let i = 0; i < 5; i++) {
    const pl = new THREE.Mesh(new THREE.BoxGeometry(plankW / 5 - 0.008, plankH, 0.052), wood);
    pl.position.set(0.55 - plankW / 2 + (i + 0.5) * (plankW / 5), plankH / 2 + 0.03, 0);
    pivot.add(pl);
  }
  const brace = new THREE.Mesh(new THREE.BoxGeometry(plankW * 0.98, 0.075, 0.062), wood);
  brace.position.set(0.55, 0.42, 0.006); pivot.add(brace);
  const brace2 = new THREE.Mesh(new THREE.BoxGeometry(plankW * 0.98, 0.075, 0.062), wood);
  brace2.position.set(0.55, 1.66, 0.006); pivot.add(brace2);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 10),
    new THREE.MeshStandardMaterial({ color: 0xb99a5c, roughness: 0.3, metalness: 1.0 }));
  knob.position.set(0.98, 1.02, -0.05); pivot.add(knob);
  s24.pivot = pivot;
  s24.doorBase = shop.rotation.y;

  // door posts
  const postM = new THREE.MeshStandardMaterial({ color: 0x4a3320, roughness: 0.8 });
  [-1.68, -0.44].forEach((x) => {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.09, 2.16, 0.10), postM);
    p.position.copy(P(x, 1.08, 2.74)); scene.add(p);
  });

  // warm light inside the doorway
  const warm = new THREE.PointLight(0xffb066, 2.0, 6.0, 2);
  warm.position.copy(P(-1.0, 1.65, 1.85)); scene.add(warm);
  s24.warm = warm;

  // ---- the wet threshold and the puddle outside
  const stepAt = P(-1.05, 0, 3.02);
  const gy = terrainHeight(stepAt.x, stepAt.z);
  s24.gy = gy;
  const step = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.10, 0.42),
    new THREE.MeshStandardMaterial({ color: 0x5b5852, roughness: 0.85 }));
  step.position.set(stepAt.x, gy + 0.02, stepAt.z); step.rotation.y = shop.rotation.y; scene.add(step);
  const puddle = makePuddle24(0.78);
  puddle.position.set(stepAt.x + fwd.x * 0.18, gy + 0.045, stepAt.z + fwd.z * 0.18);
  scene.add(puddle); s24.puddle = puddle;

  // ---- the boot
  const boot = makeBoot24();
  boot.position.set(stepAt.x + fwd.x * 0.10, gy + 0.085, stepAt.z + fwd.z * 0.10);
  boot.rotation.y = shop.rotation.y + Math.PI - 1.05;   // three-quarters, toe visible
  scene.add(boot);
  s24.boot = boot; s24.bootBase = boot.position.clone();

  // ---- splash: droplets thrown up from the landing
  const N = 150;
  const pos = new Float32Array(N * 3);
  const vel = [];
  for (let i = 0; i < N; i++) {
    const a = Math.random() * Math.PI * 2, sp = 0.35 + Math.random() * 1.5;
    vel.push(new THREE.Vector3(Math.cos(a) * sp * 0.55, 0.55 + Math.random() * 1.7, Math.sin(a) * sp * 0.55));
  }
  const pgeo = new THREE.BufferGeometry();
  pgeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(pgeo, new THREE.PointsMaterial({
    color: 0xe4edf0, size: 0.014, transparent: true, opacity: 0.0, depthWrite: false, sizeAttenuation: true
  }));
  scene.add(pts);
  s24.pts = pts; s24.vel = vel; s24.origin = new THREE.Vector3(stepAt.x, gy + 0.07, stepAt.z + 0.10);

  const ring = new THREE.Mesh(new THREE.RingGeometry(0.04, 0.062, 30),
    new THREE.MeshBasicMaterial({ color: 0xd6e2e5, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(s24.origin.x, gy + 0.052, s24.origin.z);
  scene.add(ring); s24.ring = ring;

  const fill = new THREE.PointLight(0xdce8ff, 0.9, 4.5, 2);
  scene.add(fill); s24.fill = fill;

  s24.P = P; s24.fwd = fwd; s24.lat = lat;
  s24.cut0 = P(0.78, 1.42, 0.30);
  s24.aim0 = P(-1.05, 1.12, 2.74);
  s24.cut1 = P(-1.02, 0.60, 4.06);
  s24.aim1 = new THREE.Vector3(stepAt.x, gy + 0.22, stepAt.z);
  s24.cut2 = P(-1.02, 0.64, 3.66);
  s24.aim2 = new THREE.Vector3(s24.origin.x, gy + 0.05, s24.origin.z);

  window.__s24 = s24;
  return s24;
}

function updateShot(t) {
  const s = window.__s24;
  const idx = Math.max(0, Math.min(31, Math.floor(t * 10 + 1e-6)));
  const cut = idx < 12 ? 0 : idx < 22 ? 1 : 2;
  const local = idx - (cut === 0 ? 0 : cut === 1 ? 12 : 22);
  const span = cut === 0 ? 11 : 9;
  const u = local / span;

  s.boot.visible = cut >= 1;
  s.ring.visible = cut >= 1;
  s.pts.visible = cut >= 1;

  if (cut === 0) {
    // the door swings open and hits its stop
    const swing = Math.min(1, local / 7);
    const e = 1 - Math.pow(1 - swing, 2.2);
    const jolt = local >= 7 && local <= 9 ? Math.exp(-(local - 7) * 1.4) : 0;
    s.pivot.rotation.y = s.doorBase - 1.58 * e + 0.05 * jolt;
    s.warm.intensity = 2.0 + 0.5 * e;
    camera.position.set(s.cut0.x, s.cut0.y + 0.010 * u, s.cut0.z + 0.05 * u);
    camera.lookAt(s.aim0.x, s.aim0.y + 0.012 * Math.sin(t * 2.0) + 0.018 * jolt, s.aim0.z);
  } else if (cut === 1) {
    // the boot comes down onto the step
    const land = Math.min(1, local / 5);
    const y = s.bootBase.y + 0.24 * (1 - land) * (1 - land);
    s.boot.position.set(s.bootBase.x, y, s.bootBase.z);
    s.boot.rotation.x = -0.16 * (1 - land);
    const tp = Math.max(0, (local - 5) / 4);
    s.ring.material.opacity = 0.6 * (1 - tp);
    const rs = 1 + tp * 8;
    s.ring.scale.set(rs, rs, 1);
    camera.position.set(s.cut1.x, s.cut1.y - 0.03 * u, s.cut1.z + 0.06 * u);
    camera.lookAt(s.aim1.x, s.aim1.y, s.aim1.z);
  } else {
    // the splash, macro, low across the water
    const land = 1;
    s.boot.position.copy(s.bootBase);
    const tp = Math.min(1, local / 8);
    s.ring.material.opacity = 0.55 * (1 - tp);
    const rs = 1.4 + tp * 9;
    s.ring.scale.set(rs, rs, 1);
    camera.position.set(s.cut2.x + 0.02 * u, s.cut2.y + 0.01 * u, s.cut2.z);
    camera.lookAt(s.aim2.x, s.aim2.y + 0.02, s.aim2.z);
  }

  // droplets: live from the landing onward
  const tau = Math.max(0, (idx - 17) * 0.1);
  const arr = s.pts.geometry.attributes.position.array;
  for (let i = 0; i < s.vel.length; i++) {
    const v = s.vel[i];
    arr[i * 3] = s.origin.x + v.x * tau;
    arr[i * 3 + 1] = s.origin.y + v.y * tau - 4.9 * tau * tau;
    arr[i * 3 + 2] = s.origin.z + v.z * tau;
  }
  s.pts.geometry.attributes.position.needsUpdate = true;
  s.pts.material.opacity = cut >= 1 && idx >= 17 ? Math.max(0, 0.8 - tau * 0.55) : 0;

  s.fill.position.copy(camera.position).add(new THREE.Vector3(0, 0.22, 0));
  s.fill.intensity = cut === 0 ? 1.6 : cut === 1 ? 2.4 : 1.7;

  camera.updateMatrixWorld();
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
  await buildShot24(T);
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
