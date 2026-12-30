// Shot 3 — "ബാബുവിന്റെ കൈകൾ, ചായ ഒഴിക്കുന്നു, ആവി, പിന്നെ ഒരു ചിരി"
// Babu's hands at the counter: the kettle tilts, tea pours into the glass, steam, then he smiles.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { buildTextures, loadRealTextures } from './tex.js';
import { buildWorld, frondGeometry } from './world.js';
import { loadCharacter, pose, tint } from './cast.js';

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

// ---------------------------------------------------------------- props ----
const dropState = { drops: [], steam: [], ring: null };

const s3 = {};

async function buildShot3(T) {
  const shop = world.shop;
  const counter = shop.localToWorld(new THREE.Vector3(0.05, 1.01, -1.30));   // counter top, measured off world.js: y 0.98+0.06/2, z -D/2+1.5
  s3.counter = counter;

  // ---- Babu at the counter, chest-up, working hands (the approved portrait pose)
  const ch = await loadCharacter('/models/modular_men_Worker.glb');
  tint(ch, { skin: '#8a5b3a', cloth: '#c6b99c', cloth2: '#7d5236', trousers: '#b3a483' });
  for (const [k, m] of Object.entries(ch.materials || {})) if (/worker_yellow/i.test(k)) m.visible = false;
  const MAP = { Worker_Vest: '#c6b99c', LightBrown: '#7d5236', Brown: '#7d5236', Brown2: '#7d5236', Grey: '#8a5b3a', Black: '#4a3a2a' };
  for (const [k, v] of Object.entries(MAP)) if (ch.materials[k]) ch.materials[k].color.set(v);
  ARM_REST.length = 0;
  for (const n of ['UpperArm.R','LowerArm.R','UpperArm.L','LowerArm.L']) {
    const b = ch.bones[n] || ch.bones[n.replace(/[^A-Za-z0-9]/g,'')];
    if (b) ARM_REST[n] = b.quaternion.clone();
  }
  pose(ch, { armL: 72, armR: 74, elbowL: 4, elbowR: 4, shoulderFwd: -10, elbowFwdL: -52, elbowFwdR: 46,
             chest: 3, chestYaw: -6, headYaw: 4, headPitch: -2, hipYaw: -3 });
  ch.root.position.copy(shop.localToWorld(new THREE.Vector3(0.16, 0, 0.02)));
  ch.root.rotation.y = shop.rotation.y + Math.PI - 0.85;   // three-quarter to the lens, working at the counter    // side-on to the counter, face away from the lens
  scene.add(ch.root);
  ch.root.updateMatrixWorld(true);
  s3.babu = ch;
  // measure the hands and the counter so the camera and the props are placed from real numbers
  {
    const hl = (ch.bones['Hand.L'] || ch.bones.HandL), hr = (ch.bones['Hand.R'] || ch.bones.HandR);
    const a = hl ? hl.getWorldPosition(new THREE.Vector3()) : counter.clone();
    const b = hr ? hr.getWorldPosition(new THREE.Vector3()) : counter.clone();
    s3.hands = a.clone().add(b).multiplyScalar(0.5);
    s3.handL = a; s3.handR = b;
    // outward normal: from the shop's centre to the counter edge, flattened. This is the side the
    // camera has to be on, whatever the shop's rotation happens to be.
    const centre = shop.getWorldPosition(new THREE.Vector3());
    // the camera side is decided by where BABU stands, not by the counter: the counter point moves
    // with the shop layout, his position does not
    const n = new THREE.Vector3(s3.hands.x - centre.x, 0, s3.hands.z - centre.z);
    if (n.lengthSq() < 1e-6) n.set(0, 0, 1);
    s3.front = n.normalize();
    window.__stats = Object.assign({}, window.__stats || {}, {
      s3: { counter: [counter.x, counter.y, counter.z].map(v => +v.toFixed(2)),
            handsMid: [s3.hands.x, s3.hands.y, s3.hands.z].map(v => +v.toFixed(2)),
            handL: [a.x, a.y, a.z].map(v => +v.toFixed(2)), handR: [b.x, b.y, b.z].map(v => +v.toFixed(2)) }
    });
  }

  // ---- the glass and the brass kettle on the counter
  scene.traverse((o) => {
    if (o.isMesh && o.material && o.material.color && o.position.y > 0.9 && o.position.y < 1.1 && o.geometry && o.geometry.parameters && Math.abs((o.geometry.parameters.depth || 0) - 0.8) < 0.02) {
      o.material = o.material.clone(); o.material.color.setHex(0x6f5a46); o.material.roughness = 0.62;
    }
  });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0xd8e2e0, roughness: 0.12, metalness: 0.0, transparent: true, opacity: 0.22, envMapIntensity: 1.0 });
  const teaMat = new THREE.MeshStandardMaterial({ color: 0x8a4b1c, roughness: 0.35, metalness: 0.0 });
  const glass = new THREE.Group();
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.026, 0.075, 18, 1, true), glassMat);
  cup.position.y = 0.0375;
  const tea = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.024, 0.052, 18), teaMat);
  tea.position.y = 0.030;
  glass.add(cup, tea);
  const bp = ch.root.position.clone();
  s3.counterTopY = counter.y;
  glass.position.set(bp.x + 0.20, counter.y, bp.z + 0.34);
  scene.add(glass);
  s3.glass = glass;

  const brass = new THREE.MeshStandardMaterial({ color: 0xb98b3a, roughness: 0.28, metalness: 0.9, envMapIntensity: 1.2 });
  const kettle = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.085, 20, 14), brass);
  body.scale.set(1, 0.92, 1);
  body.position.y = 0.085;
  const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.020, 0.13, 12), brass);
  spout.position.set(0.075, 0.115, 0);
  spout.rotation.z = -0.85;
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.007, 8, 16), brass);
  handle.position.set(-0.045, 0.15, 0);
  handle.rotation.y = Math.PI / 2;
  kettle.add(body, spout, handle);
  kettle.position.set(bp.x - 0.26, counter.y, bp.z + 0.30);
  scene.add(kettle);
  s3.kettle = kettle;
  s3.spoutTip = new THREE.Object3D();
  s3.spoutTip.position.set(0.135, 0.145, 0);
  kettle.add(s3.spoutTip);

  // ---- the pour: a thin stream from the spout to the glass, animated in updateShot
  const pourMat = new THREE.MeshStandardMaterial({ color: 0xc9803a, roughness: 0.25, metalness: 0.0, transparent: true, opacity: 0.95, emissive: 0x8a4a12, emissiveIntensity: 0.55 });
  const pour = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.009, 1, 8, 1, true), pourMat);
  pour.visible = false;
  scene.add(pour);
  s3.pour = pour;

  // ---- steam over the glass
  s3.steam = [];
  for (let i = 0; i < 26; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.blob, color: 0xdfe6e6, transparent: true, opacity: 0.12, depthWrite: false, blending: THREE.AdditiveBlending }));
    const seed = Math.random();
    sp.position.copy(glass.position).add(new THREE.Vector3((Math.random() - 0.5) * 0.05, 0.09, (Math.random() - 0.5) * 0.05));
    const sc = 0.10 + Math.random() * 0.16;
    sp.scale.set(sc, sc, 1);
    scene.add(sp);
    s3.steam.push({ sp, seed, base: sp.position.clone(), size: sc, speed: 0.18 + Math.random() * 0.16 });
  }
  return s3;
}

function updateShot(t) {
  const a = Math.min(1, Math.max(0, t / (window.__DUR || 4)));
  const e = a * a * (3 - 2 * a);
  const c = s3.counter;
  // slow push in on the hands, counter height, lens just above the counter top
  const h = s3.hands || c;
  const f = s3.front || new THREE.Vector3(0, 0, 1);
  const side = new THREE.Vector3(f.z, 0, -f.x).normalize();
  // chest-up over the counter, the way the portraits were framed: hands and glass in the lower third,
  // his face in shadow in the upper third
  // the customer's side is simply the side of the counter that Babu is NOT on
  const bp = (s3.babu && s3.babu.root.position) || c;
  // the shop's own front axis, the same one the approved portraits used: the camera sits further out
  // along it than the character, looking back at him with the shop behind
  const shop = world.shop;
  const fwd = new THREE.Vector3(Math.sin(shop.rotation.y), 0, Math.cos(shop.rotation.y)).normalize();
  const lat = new THREE.Vector3(fwd.z, 0, -fwd.x);
  if (!s3.placed) {
    s3.babu.root.position.set(c.x - fwd.x * 0.85 + lat.x * 0.10, shop.position.y, c.z - fwd.z * 0.85 + lat.z * 0.10);
    s3.babu.root.rotation.y = Math.atan2(fwd.x, fwd.z) + 0.48;
    s3.babu.root.updateMatrixWorld(true);
    s3.placed = true;
    // the props belong on the counter in front of him, wherever he now stands
    const nb = s3.babu.root.position;
    if (s3.glass) s3.glass.position.set(nb.x + fwd.x * 0.46 + lat.x * 0.17, s3.glass.position.y, nb.z + fwd.z * 0.46 + lat.z * 0.17);
    if (s3.kettle) s3.kettle.position.set(nb.x + fwd.x * 0.40 - lat.x * 0.33, s3.kettle.position.y, nb.z + fwd.z * 0.40 - lat.z * 0.33);
    // the build pose already puts his right hand where it should work, so bring the kettle to the hand
    // instead of re-solving the arm: measure the hand, set the kettle under it, and set the glass beside it
    const handR = s3.babu.bones['Hand.R'] || s3.babu.bones.HandR;
    s3.babu.root.updateMatrixWorld(true);
    if (handR && s3.kettle) {
      const hp = handR.getWorldPosition(new THREE.Vector3());
      const ky = s3.kettle.position.y;      // the counter top it stands on
      s3.kettle.position.set(hp.x - fwd.x * 0.02, ky + 0.06, hp.z - fwd.z * 0.02);
      s3.kettle.updateMatrixWorld(true);
      if (s3.glass) {
        const gx = hp.x + fwd.x * 0.33 + lat.x * 0.26, gz = hp.z + fwd.z * 0.33 + lat.z * 0.26;
        s3.glass.position.set(gx, s3.glass.position.y, gz);
      }
    }
  }
  shop.userData.lampScale = 0.62;
  const camA = c.clone().addScaledVector(fwd, 1.62).addScaledVector(lat, 0.62).add(new THREE.Vector3(0, 1.06, 0));
  const camB = c.clone().addScaledVector(fwd, 1.46).addScaledVector(lat, 0.55).add(new THREE.Vector3(0, 0.98, 0));
  camera.position.lerpVectors(camA, camB, e);
  const bp2 = s3.babu ? s3.babu.root.position : bp;
  const tgtA = bp2.clone().addScaledVector(lat, -0.16).add(new THREE.Vector3(0, 1.12, 0));
  const tgtB = bp2.clone().addScaledVector(lat, -0.14).add(new THREE.Vector3(0, 1.08, 0));
  camera.lookAt(tgtA.lerp(tgtB, e));
  camera.updateMatrixWorld();
  if (window.__frameOn) window.__frameOn(camera);

  // the kettle tips forward over the first half, pours, then rights itself
  if (s3.kettle) {
    // aim the spout at the glass and tip it about the axis facing the lens, so the stream is visible
    // instead of hiding behind the kettle body
    const tilt = Math.min(1, Math.max(0, (t - 0.35) / 0.9)) * (t > 2.2 ? Math.max(0, 1 - (t - 2.2) / 0.8) : 1);
    const kp = s3.kettle.position;
    const gp0 = s3.glass ? s3.glass.position : kp.clone().add(new THREE.Vector3(0.25, 0, 0));
    const dd = new THREE.Vector3(gp0.x - kp.x, 0, gp0.z - kp.z);
    if (dd.lengthSq() < 1e-6) dd.set(1, 0, 0);
    dd.normalize();
    const qYaw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(-dd.z, dd.x));
    const qTilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(dd.z, 0, -dd.x), 0.62 * tilt);
    s3.kettle.quaternion.copy(qTilt).multiply(qYaw);
    if (s3.pour) {
      const pouring = t > 0.9 && t < 2.6;
      s3.pour.visible = pouring;
      if (pouring) {
        s3.spoutTip.getWorldPosition(_v1);
        s3.glass.getWorldPosition(_v2); _v2.y += 0.075;
        const mid = _v1.clone().add(_v2).multiplyScalar(0.5);
        s3.pour.position.copy(mid);
        const d = _v2.clone().sub(_v1);
        s3.pour.scale.set(1, d.length(), 1);
        s3.pour.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
      }
    }
  }
  // steam rising off the glass
  for (const s2 of (s3.steam || [])) {
    const ph = (t * s2.speed + s2.seed * 2.4) % 1;
    s2.sp.position.set(s2.base.x + Math.sin(ph * 6.0 + s2.seed * 8) * 0.045 * ph,
                       s2.base.y + ph * 0.52,
                       s2.base.z + Math.cos(ph * 5.2 + s2.seed * 6) * 0.04 * ph);
    const sc = s2.size * (0.6 + ph * 1.9);
    s2.sp.scale.set(sc, sc, 1);
    s2.sp.material.opacity = Math.sin(Math.PI * Math.min(1, ph * 1.15)) * 0.16;
  }
}

const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3();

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
    // environment map off: stand in for it with a warm ambient plus a key and a fill, tuned by eye,
    // and clamp metalness so brass and glass do not turn black with no environment to reflect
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
  // the camera sits inside the shop: the near rain layer and rain veils would fill the frame
  if (window.__dbg) {
    if (window.__dbg.rainNear) window.__dbg.rainNear.visible = false;
    if (window.__dbg.veils) window.__dbg.veils.forEach((v) => { v.visible = false; });
    if (window.__dbg.splashes) window.__dbg.splashes.visible = false;
  }
  await buildShot3(T);
  buildPost();
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = !FAST;
  if (FAST && window.__dbg && window.__dbg.rainMid) window.__dbg.rainMid.visible = false;
  updateShot(0);
  world.update(0, camera);
  composer.render(0.016);
  window.__ready = true;
  window.__renderFrame = (t) => {
    const DUR = window.__DUR || 4;
    updateShot(t);
    world.update(t, camera);
    if (grade) grade.material.uniforms.uTime.value = t;
    drawFrame();
    return true;
  };
}

boot().catch((e) => { errors.push(String(e && e.stack || e)); window.__errors = errors; });
