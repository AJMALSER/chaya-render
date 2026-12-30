// Shot 2 — "ഓലത്തുമ്പിലെ തുള്ളി വീഴുന്നു, സമോവറിലെ ആവി"
// A drop gathers at the tip of a palm frond and falls onto the samovar; steam drifts.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { buildTextures, loadRealTextures } from './tex.js';
import { buildWorld, frondGeometry } from './world.js';

const W = 1080, H = 1920;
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

function buildShot2(T) {
  const shop = world.shop;
  const samovar = shop.localToWorld(new THREE.Vector3(-1.1, 1.17, -1.3)); // lid height
  const group = new THREE.Group();
  scene.add(group);

  // --- hero frond: one big leaf entering from the upper left, tip over the samovar
  const frondMap = T.frondColor.clone(); frondMap.needsUpdate = true;
  frondMap.wrapS = frondMap.wrapT = THREE.RepeatWrapping; frondMap.repeat.set(2.2, 1);
  const frondAlpha = T.frondAlpha.clone(); frondAlpha.needsUpdate = true;
  frondAlpha.wrapS = frondAlpha.wrapT = THREE.RepeatWrapping; frondAlpha.repeat.set(2.2, 1);
  const frondMat = new THREE.MeshStandardMaterial({
    map: frondMap, alphaMap: frondAlpha, alphaTest: 0.38, side: THREE.DoubleSide,
    color: 0x93a87a, roughness: 0.7, metalness: 0.0, envMapIntensity: 0.9,
    emissive: 0x0a1206, emissiveIntensity: 1.0
  });
  const tipTarget = new THREE.Vector3(samovar.x + 0.08, samovar.y + 0.50, samovar.z + 0.16);
  const frond = new THREE.Mesh(frondGeometry(2.4, 1.05, 0.16, 18), frondMat);
  // frond geometry runs along +X with its tip at the far end; aim the tip at the target
  const dir = new THREE.Vector3(-0.46, -0.78, 0.10).normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir);
  frond.quaternion.copy(q);
  frond.position.copy(tipTarget).addScaledVector(dir, -2.36);
  frond.castShadow = true;
  group.add(frond);
  // find the real tip vertex so the drop hangs off the leaf, not off a guess
  frond.updateMatrixWorld(true);
  {
    const pos = frond.geometry.attributes.position;
    let best = -1e9, bi = 0;
    for (let i = 0; i < pos.count; i++) { const x = pos.getX(i); if (x > best) { best = x; bi = i; } }
    const v = new THREE.Vector3(pos.getX(bi), pos.getY(bi), pos.getZ(bi)).applyMatrix4(frond.matrixWorld);
    tipTarget.copy(v);
  }
  // a second, shorter leaf behind for depth
  const frond2 = new THREE.Mesh(frondGeometry(1.9, 0.85, 0.2, 16), frondMat);
  const dir2 = new THREE.Vector3(-0.80, -0.52, 0.28).normalize();
  frond2.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir2);
  frond2.position.copy(tipTarget).addScaledVector(dir2, -1.85).add(new THREE.Vector3(-0.1, 0.05, 0.30));
  group.add(frond2);

  // --- the drop: two falls in four seconds
  const dropMat = new THREE.MeshStandardMaterial({
    color: 0xeaf6fa, roughness: 0.06, metalness: 0.0, transparent: true, opacity: 0.82,
    envMapIntensity: 2.6
  });
  for (const t0 of [0.55, 2.45]) {
    const d = new THREE.Mesh(new THREE.SphereGeometry(0.038, 14, 12), dropMat);
    d.position.copy(tipTarget);
    d.scale.set(1, 1, 1);
    scene.add(d);
    dropState.drops.push({ mesh: d, t0, tip: tipTarget.clone(), fallen: false });
  }

  // splash ring on the samovar lid
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xcfe6ee, transparent: true, opacity: 0.0, side: THREE.DoubleSide, depthWrite: false });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.02, 0.05, 24), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.copy(samovar).add(new THREE.Vector3(0.0, 0.02, 0.0));
  scene.add(ring);
  dropState.ring = ring;

  // --- steam from the samovar: soft sprites rising and drifting
  const steamMat = () => new THREE.SpriteMaterial({
    map: T.blob, color: 0xf3f6f2, transparent: true, opacity: 0.0,
    depthWrite: false, blending: THREE.NormalBlending, fog: true
  });
  for (let i = 0; i < 10; i++) {
    const sp = new THREE.Sprite(steamMat());
    const seed = Math.random();
    sp.position.copy(samovar).add(new THREE.Vector3(
      (Math.random() - 0.5) * 0.1, 0.02 + Math.random() * 0.1, (Math.random() - 0.5) * 0.1));
    const s = 0.16 + Math.random() * 0.22;
    sp.scale.set(s, s, 1);
    scene.add(sp);
    dropState.steam.push({ sp, seed, base: sp.position.clone(), size: s, speed: 0.22 + Math.random() * 0.2 });
  }

  return { samovar, tipTarget };
}

function updateShot(t) {
  // camera: slow push in and tilt down, following the fall line
  const a = Math.min(1, Math.max(0, t / (window.__DUR || 4)));
  const e = a * a * (3 - 2 * a);
  const s = dropState.samovar;
  const camA = new THREE.Vector3(s.x + 0.98, s.y + 0.66, s.z + 1.82);
  const camB = new THREE.Vector3(s.x + 0.76, s.y + 0.58, s.z + 1.50);
  camera.position.lerpVectors(camA, camB, e);
  const tgtA = new THREE.Vector3(s.x + 0.03, s.y + 0.46, s.z + 0.04);
  const tgtB = new THREE.Vector3(s.x + 0.02, s.y + 0.36, s.z + 0.03);
  camera.lookAt(tgtA.lerp(tgtB, e));
  camera.updateMatrixWorld();

  // drops: swell, release, fall, impact
  for (const d of dropState.drops) {
    const dt = t - d.t0;
    if (dt < 0) { d.mesh.visible = false; continue; }
    d.mesh.visible = true;
    if (dt < 0.95) {
      const k = Math.min(1, dt / 0.95);
      const sc = 0.35 + 0.65 * k;
      d.mesh.position.copy(d.tip).add(new THREE.Vector3(0, -0.03 * k, 0));
      d.mesh.scale.set(sc, sc * (1.0 + 0.35 * k), sc);
    } else if (dt < 1.30) {
      const k = (dt - 0.95) / 0.35;
      const y = d.tip.y - 0.50 * k * k;
      d.mesh.position.set(d.tip.x, Math.max(y, s.y + 0.03), d.tip.z);
      d.mesh.scale.set(0.72, 1.25, 0.72);
    } else {
      d.mesh.visible = false;
    }
  }

  // splash ring: expand and fade right after each impact
  const impacts = [0.55 + 1.30, 2.45 + 1.30];
  let ringK = 0;
  for (const ti of impacts) {
    const dt = t - ti;
    if (dt >= 0 && dt < 0.45) ringK = Math.max(ringK, 1 - dt / 0.45);
  }
  const ring = dropState.ring;
  const rk = ringK;
  ring.scale.setScalar(1 + (1 - rk) * 4.2);
  ring.material.opacity = rk * 0.5;

  // steam: rise, drift, fade in and out on a loop
  for (const s2 of dropState.steam) {
    const ph = (t * s2.speed + s2.seed * 2.4) % 1;
    s2.sp.position.set(
      s2.base.x + Math.sin(ph * 6.0 + s2.seed * 8) * 0.075 * ph + 0.06 * ph,
      s2.base.y + ph * 0.95,
      s2.base.z + Math.cos(ph * 5.2 + s2.seed * 6) * 0.06 * ph
    );
    const sc = s2.size * (0.55 + ph * 2.1);
    s2.sp.scale.set(sc, sc, 1);
    s2.sp.material.opacity = Math.sin(Math.PI * Math.min(1, ph * 1.15)) * 0.26;
  }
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
  if (NOENV) { scene.environment = null; scene.environmentIntensity = 0; }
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
  const props = buildShot2(T);
  dropState.samovar = props.samovar;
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
