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

// ---- Shot 17 — trembling hand: the medicine slip and a wet note.
const s17 = {};

function paperTex(kind) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = kind === 'slip' ? 700 : 256;
  const g = c.getContext('2d');
  if (kind === 'slip') {
    g.fillStyle = '#e6e0cd'; g.fillRect(0, 0, 512, 700);
    g.fillStyle = '#d8d0b8'; g.fillRect(0, 0, 512, 60);
    g.strokeStyle = '#7a6f56'; g.lineWidth = 3;
    g.strokeRect(14, 14, 484, 672);
    g.fillStyle = '#2f2a22';
    g.font = 'bold 34px sans-serif'; g.fillText('MEDICINE', 40, 118);
    g.font = '26px sans-serif';
    const lines = ['Tab. 1 - morning', 'Tab. 1 - night', 'one week', '', 'Dr. Ramesh', 'PHC'];
    let y = 190;
    for (const l of lines) { g.fillText(l, 44, y); y += 74; }
    g.strokeStyle = '#3a332a'; g.lineWidth = 4;
    g.beginPath(); g.moveTo(300, 560); g.bezierCurveTo(340, 520, 380, 600, 430, 545); g.stroke();
    g.globalAlpha = 0.20; g.fillStyle = '#6b6350';
    for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(40 + i * 54, 300 + (i % 4) * 90, 26 + (i % 3) * 12, 0, 7); g.fill(); }
    g.globalAlpha = 1;
  } else {
    g.fillStyle = '#c9c2a6'; g.fillRect(0, 0, 512, 256);
    g.strokeStyle = '#8a7f63'; g.lineWidth = 4; g.strokeRect(10, 10, 492, 236);
    g.fillStyle = '#3d3a2c'; g.font = 'bold 120px serif'; g.fillText('100', 150, 190);
    g.strokeStyle = '#5c5340'; g.lineWidth = 3; g.strokeRect(30, 40, 90, 130);
    g.fillStyle = '#4a4436'; g.font = '30px sans-serif'; g.fillText('Rs', 200, 60);
    g.globalAlpha = 0.30; g.fillStyle = '#5f5844';
    for (let i = 0; i < 7; i++) { g.beginPath(); g.arc(60 + i * 66, 80 + (i % 3) * 70, 30 + (i % 4) * 14, 0, 7); g.fill(); }
    g.globalAlpha = 1;
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

async function buildShot17(T) {
  const z0 = -2.0, x0 = ROAD.x(z0) + 2.4;
  const gy = terrainHeight(x0, z0);

  const ch = await loadCharacter('/models/modular_men_Casual2.glb');
  tint(ch, { skin: '#6a4830', hair: '#cfccc2', cloth: '#c9cbca', cloth2: '#9aa0a2', trousers: '#e2dccb' });
  pose(ch, { armL: 16, armR: 52, elbowL: 22, elbowR: 74, chest: 10, headPitch: 16, headYaw: -6 });
  ch.root.position.set(x0, gy, z0);
  ch.root.rotation.y = 0.35;
  scene.add(ch.root);
  ch.root.updateMatrixWorld(true);
  s17.man = ch;

  const fwd = new THREE.Vector3(Math.sin(ch.root.rotation.y), 0, Math.cos(ch.root.rotation.y));
  const right = new THREE.Vector3(Math.cos(ch.root.rotation.y), 0, -Math.sin(ch.root.rotation.y));
  s17.fwd = fwd; s17.right = right;

  const handB = ch.bones['Hand.R'] || ch.bones['HandR'];
  s17.handB = handB;
  const hp = handB.getWorldPosition(new THREE.Vector3());
  s17.hp = hp;

  const grp = new THREE.Group();
  const slip = new THREE.Mesh(new THREE.PlaneGeometry(0.098, 0.134, 6, 6),
    new THREE.MeshStandardMaterial({ map: paperTex('slip'), roughness: 0.82, metalness: 0.0, side: THREE.DoubleSide }));
  slip.position.set(0, 0.010, 0);
  grp.add(slip);
  const note = new THREE.Mesh(new THREE.PlaneGeometry(0.116, 0.058, 8, 4),
    new THREE.MeshStandardMaterial({ map: paperTex('note'), roughness: 0.30, metalness: 0.0, side: THREE.DoubleSide }));
  note.position.set(0.006, -0.016, 0.006);
  note.rotation.z = -0.12;
  grp.add(note);
  const pg = note.geometry.attributes.position;
  for (let i = 0; i < pg.count; i++) {
    const x = pg.getX(i), y = pg.getY(i);
    pg.setZ(i, 0.010 * Math.sin((x / 0.058) * 2.2) + 0.006 * (y / 0.029));
  }
  pg.needsUpdate = true; note.geometry.computeVertexNormals();
  scene.add(grp);
  s17.grp = grp;
  s17.slip = slip; s17.note = note;

  const skinM = new THREE.MeshStandardMaterial({ color: 0x6a4830, roughness: 0.72 });
  const thumb = new THREE.Mesh(new THREE.BoxGeometry(0.030, 0.052, 0.026), skinM);
  thumb.position.set(-0.040, 0.006, 0.012); thumb.rotation.z = 0.5;
  grp.add(thumb);

  const card = new THREE.Mesh(new THREE.PlaneGeometry(4, 4),
    new THREE.MeshBasicMaterial({ color: 0x05070a, side: THREE.DoubleSide }));
  card.position.copy(hp).addScaledVector(fwd, -0.42).add(new THREE.Vector3(0, 0.02, 0));
  card.rotation.y = ch.root.rotation.y;
  scene.add(card);
  s17.card = card;

  const rim = new THREE.PointLight(0xc6d8ea, 0.34, 1.8, 2);
  rim.position.copy(hp).addScaledVector(right, -0.22).addScaledVector(fwd, -0.06).add(new THREE.Vector3(0, 0.14, 0));
  scene.add(rim);
  const key = new THREE.PointLight(0xffc98c, 0.11, 2.0, 2);
  key.position.copy(hp).addScaledVector(fwd, 0.26).addScaledVector(right, 0.16).add(new THREE.Vector3(0, 0.12, 0));
  scene.add(key);
  s17.rim = rim; s17.key = key;

  s17.baseRot = { x: handB.rotation.x, y: handB.rotation.y, z: handB.rotation.z };

  if (window.__dbg) {
    if (window.__dbg.rainNear) window.__dbg.rainNear.visible = true;
    if (window.__dbg.rainMid) window.__dbg.rainMid.visible = true;
  }
  window.__s17 = s17;
  return s17;
}

function updateShot(t) {
  const s17 = window.__s17;
  const DUR = window.__DUR || 3.2;
  const a = Math.min(1, Math.max(0, t / DUR));
  const e = a * a * (3 - 2 * a);

  const sh = (f, ph) => Math.sin(t * f + ph) + 0.5 * Math.sin(t * f * 2.7 + ph * 1.9);
  const b = s17.baseRot;
  s17.handB.rotation.x = b.x + 0.030 * sh(31.0, 0.4);
  s17.handB.rotation.y = b.y + 0.022 * sh(27.0, 1.7);
  s17.handB.rotation.z = b.z + 0.026 * sh(35.0, 3.1);
  s17.man.root.updateMatrixWorld(true);

  const hw = s17.handB.getWorldPosition(new THREE.Vector3());
  const hq = s17.handB.getWorldQuaternion(new THREE.Quaternion());
  const paper = hw.clone().addScaledVector(s17.fwd, 0.085).add(new THREE.Vector3(0, 0.018, 0));
  const cp = paper.clone().addScaledVector(s17.fwd, 0.300 - 0.030 * e).addScaledVector(s17.right, 0.300)
    .add(new THREE.Vector3(0, 0.110 + 0.004 * Math.sin(t * 2.1), 0));
  camera.position.copy(cp);
  camera.lookAt(paper.x, paper.y + 0.004, paper.z);
  camera.updateMatrixWorld();
  if (window.__frameOn) window.__frameOn(camera);

  // the papers turn to the lens, so the writing is legible, and shake in the hand
  s17.grp.position.copy(hw).addScaledVector(s17.fwd, 0.085).add(new THREE.Vector3(0, 0.018, 0));
  const m = new THREE.Matrix4().lookAt(s17.grp.position, cp, new THREE.Vector3(0, 1, 0));
  s17.grp.quaternion.setFromRotationMatrix(m);
  s17.grp.rotateY(Math.PI);
  s17.grp.rotateZ(0.10 + 0.13 * sh(23.0, 2.2));
  s17.grp.rotateX(0.16 * sh(19.0, 0.9));
  s17.grp.rotateY(0.10 * sh(17.0, 1.1));

  s17.rim.intensity = 0.34 * (0.93 + 0.07 * Math.sin(t * 2.7));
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
  bloom = new UnrealBloomPass(new THREE.Vector2(W * bloomScale, H * bloomScale), 0.22, 0.8, 0.88);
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
  renderer.toneMappingExposure = 0.82;
  await buildShot17(T);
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
