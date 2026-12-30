// Shot 20 — boot -> കൈലി -> chain -> കൊള്ളി. Four hard cuts, a drum on each.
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


// ---- Shot 20 — boot -> കൈലി -> chain -> കൊള്ളി. ചിരി. drum on every cut.
const s20 = {};

function makeBoot() {
  const g = new THREE.Group();
  const leather = new THREE.MeshStandardMaterial({ color: 0x33291f, roughness: 0.42, metalness: 0.2 });
  const sole = new THREE.MeshStandardMaterial({ color: 0x0b0a09, roughness: 0.85 });
  const soleM = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.05, 0.33), sole);
  soleM.position.set(0, 0.025, 0.04); g.add(soleM);
  const up = new THREE.Mesh(new THREE.BoxGeometry(0.128, 0.13, 0.26), leather);
  up.position.set(0, 0.115, 0.03); g.add(up);
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.17, 0.135), leather);
  shaft.position.set(0, 0.235, -0.055); g.add(shaft);
  const toe = new THREE.Mesh(new THREE.BoxGeometry(0.128, 0.075, 0.10), leather);
  toe.position.set(0, 0.078, 0.185); g.add(toe);
  for (let i = 0; i < 3; i++) {
    const lace = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.008, 0.012), new THREE.MeshStandardMaterial({ color: 0x6b6259, roughness: 0.8 }));
    lace.position.set(0, 0.16 + i * 0.028, 0.055 - i * 0.02); g.add(lace);
  }
  const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.062, 0.52, 12),
    new THREE.MeshStandardMaterial({ color: 0x1b2026, roughness: 0.95 }));
  calf.position.set(0, 0.50, -0.06); g.add(calf);
  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.078, 0.055, 12),
    new THREE.MeshStandardMaterial({ color: 0x0f1114, roughness: 0.9 }));
  cuff.position.set(0, 0.30, -0.055); g.add(cuff);
  return g;
}

function makePuddle(r, y) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 128, 128);
  g.filter = 'blur(6px)';
  const grd = g.createRadialGradient(64, 64, 10, 64, 64, 62);
  grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.72, 'rgba(255,255,255,0.85)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.beginPath(); g.ellipse(64, 64, 60, 46, 0.2, 0, 7); g.fill();
  const tex = new THREE.CanvasTexture(c);
  const m = new THREE.Mesh(new THREE.CircleGeometry(r, 40), new THREE.MeshStandardMaterial({
    color: 0x1d2327, roughness: 0.06, metalness: 0.55, alphaMap: tex, transparent: true, depthWrite: false
  }));
  m.rotation.x = -Math.PI / 2; m.position.y = y;
  return m;
}

async function buildShot20(T) {
  const cz = 2.4, cx = ROAD.x(cz) + 0.55;
  const gy = terrainHeight(cx, cz);
  s20.gy = gy;

  const ch = await loadCharacter('/models/modular_men_Punk.glb');
  tint(ch, { skin: '#6f4a2f', hair: '#0e0c0b', cloth: '#14171a', cloth2: '#0d1012', trousers: '#191d21' });
  ch.root.position.set(cx, gy, cz);
  ch.root.rotation.y = 0.28;
  scene.add(ch.root);
  s20.ch = ch;

  const box = new THREE.Box3().setFromObject(ch.root);
  const h = box.max.y - box.min.y;
  s20.y0 = box.min.y; s20.h = h;
  s20.waist = box.min.y + 0.53 * h;
  s20.neck = box.min.y + 0.80 * h;
  s20.face = box.min.y + 0.885 * h;

  const fwd = new THREE.Vector3(Math.sin(ch.root.rotation.y), 0, Math.cos(ch.root.rotation.y));
  const right = new THREE.Vector3(Math.cos(ch.root.rotation.y), 0, -Math.sin(ch.root.rotation.y));
  s20.fwd = fwd; s20.right = right;

  // ---- കൈലി: the mundu hitched up at the waist, gold border, one fold tucked in
  const cloth = new THREE.MeshStandardMaterial({ color: 0xb3ab98, roughness: 1.0, side: THREE.DoubleSide });
  const kaili = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.285, 0.62, 20, 1, true), cloth);
  kaili.position.y = s20.waist - 0.20;
  ch.root.add(kaili);
  const border = new THREE.Mesh(new THREE.CylinderGeometry(0.248, 0.250, 0.035, 20, 1, true),
    new THREE.MeshStandardMaterial({ color: 0xb08a2e, roughness: 0.55, metalness: 0.45, side: THREE.DoubleSide }));
  border.position.y = s20.waist + 0.095;
  ch.root.add(border);
  const fold = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.062, 0.028), cloth);
  fold.position.set(0.10, s20.waist + 0.06, 0.235); fold.rotation.z = 0.22; ch.root.add(fold);
  s20.kaili = [kaili, border, fold];

  // ---- chain: a gold link round the neck with a small pendant
  const gold = new THREE.MeshStandardMaterial({ color: 0xd9a83a, roughness: 0.24, metalness: 1.0 });
  const chain = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.0105, 8, 28), gold);
  chain.position.set(0, s20.neck - 0.02, 0.012); chain.rotation.x = Math.PI / 2 + 0.18; ch.root.add(chain);
  const chain2 = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.008, 8, 28), gold);
  chain2.position.set(0, s20.neck - 0.075, 0.02); chain2.rotation.x = Math.PI / 2 + 0.22; ch.root.add(chain2);
  const pend = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.07, 0.012), gold);
  pend.position.set(0, s20.neck - 0.16, 0.055); pend.rotation.x = 0.2; ch.root.add(pend);
  s20.chain = [chain, chain2, pend];

  // ---- boot, stepping down into the puddle
  const bx = cx + right.x * 0.16 + fwd.x * 0.42, bz = cz + right.z * 0.16 + fwd.z * 0.42;
  const puddle = makePuddle(0.62, gy + 0.012);
  puddle.position.set(bx, gy + 0.012, bz);
  scene.add(puddle);
  s20.puddle = puddle;
  const boot = makeBoot();
  boot.position.set(bx, gy + 0.02, bz);
  boot.rotation.y = ch.root.rotation.y + 0.5;
  scene.add(boot);
  s20.boot = boot; s20.bootBase = boot.position.clone();

  // splash ring for the boot landing
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.05, 0.075, 28),
    new THREE.MeshBasicMaterial({ color: 0xbfc9cc, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.set(bx, gy + 0.02, bz);
  scene.add(ring);
  s20.ring = ring;

  // ---- കൊള്ളി: a match in front of the face
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.004, 0.105, 6),
    new THREE.MeshStandardMaterial({ color: 0xcdbfa2, roughness: 0.9 }));
  stick.position.set(-0.155, s20.face - 0.185, 0.215); stick.rotation.z = 0.42; stick.rotation.x = 0.12;
  ch.root.add(stick);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.0075, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0xffb457, emissive: 0xff8a1e, emissiveIntensity: 5.0 }));
  tip.position.set(-0.150, s20.face - 0.140, 0.222); ch.root.add(tip);
  const flame = new THREE.Mesh(new THREE.SphereGeometry(0.0135, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: 0.85 }));
  flame.position.copy(tip.position); flame.position.y += 0.014; ch.root.add(flame);
  const mlight = new THREE.PointLight(0xffb066, 0.0, 3.2, 2);
  mlight.position.copy(flame.position); mlight.position.z += 0.06; ch.root.add(mlight);
  const camMatch = new THREE.Group();
  const stick2 = stick.clone(); stick2.position.set(0, 0, 0); stick2.rotation.set(0.1, 0, -0.30); stick2.scale.setScalar(1.0);
  const tip2 = tip.clone(); tip2.position.set(0.031, 0.086, 0.006); tip2.scale.setScalar(1.0);
  const flame2 = flame.clone(); flame2.position.copy(tip2.position); flame2.position.y += 0.016; flame2.scale.setScalar(0.55);
  camMatch.add(stick2, tip2, flame2);
  camMatch.position.set(-0.088, -0.062, -0.30);
  camera.add(camMatch);
  scene.add(camera);
  s20.camMatch = camMatch;
  s20.match = [stick, tip, flame, mlight];

  // a soft fill so the close cuts are not crushed to black
  const fill = new THREE.PointLight(0xcfe0ff, 1.1, 5.5, 2);
  scene.add(fill); s20.fill = fill;

  window.__s20 = s20;
  return s20;
}

function updateShot(t) {
  const s20 = window.__s20;
  const idx = Math.max(0, Math.min(31, Math.floor(t * 10 + 1e-6)));
  const cut = idx < 8 ? 0 : idx < 16 ? 1 : idx < 24 ? 2 : 3;
  const local = idx - cut * 8;              // 0..7 inside the cut
  const u = local / 7;
  const ch = s20.ch, fwd = s20.fwd, right = s20.right;
  const cp = ch.root.position;

  s20.kaili.forEach((m) => { m.visible = cut >= 1; });
  s20.chain.forEach((m) => { m.visible = cut >= 2; });
  s20.boot.visible = cut === 0;
  ch.root.visible = cut !== 0;
  s20.puddle.visible = cut === 0;
  s20.match.forEach((m) => { m.visible = cut === 3; });
  s20.camMatch.visible = cut === 3;

  if (cut === 0) {
    // the boot comes down into the water
    const land = Math.min(1, local / 4);
    const y = s20.bootBase.y + 0.19 * (1 - land) * (1 - land);
    s20.boot.position.set(s20.bootBase.x, y, s20.bootBase.z);
    s20.boot.rotation.x = -0.10 * (1 - land);
    const rp = Math.max(0, (local - 4) / 3);
    s20.ring.material.opacity = 0.55 * (1 - rp);
    const rs = 1 + rp * 7;
    s20.ring.scale.set(rs, rs, 1);
    const cpv = new THREE.Vector3(s20.bootBase.x, 0, s20.bootBase.z);
    const back = 1.30 - 0.08 * u;
    camera.position.set(cpv.x + right.x * 0.52 - fwd.x * back, s20.gy + 0.46, cpv.z + right.z * 0.52 - fwd.z * back);
    camera.lookAt(cpv.x + right.x * 0.02, s20.gy + 0.075, cpv.z + right.z * 0.02);
  } else if (cut === 1) {
    // the mundu, hitched: a slow drift down the waist
    const d = 1.50 - 0.09 * u;
    camera.position.set(cp.x + fwd.x * d + right.x * 0.20, s20.waist + 0.13, cp.z + fwd.z * d + right.z * 0.20);
    camera.lookAt(cp.x + right.x * 0.02, s20.waist - 0.03, cp.z + right.z * 0.02);
  } else if (cut === 2) {
    // the chain
    const d = 0.95 - 0.06 * u;
    camera.position.set(cp.x + fwd.x * d + right.x * 0.11, s20.neck + 0.04, cp.z + fwd.z * d + right.z * 0.11);
    camera.lookAt(cp.x, s20.neck - 0.09, cp.z);
  } else {
    // the match, then the grin
    const d = 0.92 - 0.06 * u;
    camera.position.set(cp.x + fwd.x * d + right.x * 0.15, s20.face + 0.02, cp.z + fwd.z * d + right.z * 0.15);
    camera.lookAt(cp.x, s20.face - 0.01, cp.z);
    const lit = Math.min(1, Math.max(0, (local - 1) / 2));
    const flick = 0.85 + 0.15 * Math.sin(t * 47.0) + 0.1 * Math.sin(t * 31.0);
    s20.match[3].intensity = 1.15 * lit * flick;
    s20.match[2].scale.setScalar(0.7 + 0.45 * lit * flick);
    s20.match[1].material.emissiveIntensity = 0.4 + 2.2 * lit;
  }
  s20.fill.position.copy(camera.position).add(new THREE.Vector3(0, 0.25, 0));
  s20.fill.intensity = cut === 0 ? 2.4 : cut === 1 ? 1.2 : 0.35;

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
  await buildShot20(T);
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
