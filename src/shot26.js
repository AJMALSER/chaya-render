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








// ---- Shot 26 — tracking in front of him, walking, one sip.
const s26 = {};

function glass26() {
  const g = new THREE.Group();
  const gm = new THREE.MeshStandardMaterial({ color: 0xdfe9ec, roughness: 0.08, metalness: 0.0, transparent: true, opacity: 0.34 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.024, 0.088, 20, 1, true), gm);
  body.position.y = 0.044; g.add(body);
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.007, 20), gm));
  const tea = new THREE.Mesh(new THREE.CylinderGeometry(0.0295, 0.0275, 0.005, 20),
    new THREE.MeshStandardMaterial({ color: 0x6d3f16, roughness: 0.22, metalness: 0.1, emissive: 0x2a1405, emissiveIntensity: 0.5 }));
  tea.position.y = 0.070; g.add(tea);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.0312, 0.0022, 8, 22), gm);
  rim.rotation.x = Math.PI / 2; rim.position.y = 0.088; g.add(rim);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.019, 0.0035, 8, 18, Math.PI * 1.35), gm);
  handle.position.set(-0.030, 0.046, 0); handle.rotation.z = -0.5; g.add(handle);
  return g;
}

async function buildShot26(T) {
  const shop = world.shop;
  shop.userData.lampScale = 0.55;
  const cz = 9.0, cx = ROAD.x(cz) + 0.55;
  const gy = terrainHeight(cx, cz);
  s26.gy = gy;

  const ch = await loadCharacter('/models/modular_men_Suit.glb');
  tint(ch, { skin: '#6a4a33', cloth: '#101216', cloth2: '#0b0d10', trousers: '#15171b' });
  pose(ch, { armL: 58, armR: 58, elbowL: 34, elbowR: 30, chest: 2, headPitch: 0 });
  ch.root.position.set(cx, gy, cz);
  ch.root.rotation.y = Math.PI;
  scene.add(ch.root);
  s26.ch = ch;
  ch.root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(ch.root);
  s26.y0 = box.min.y; s26.top = box.max.y;
  s26.head = ch.bones['Head'] || ch.bones['Head'.replace(/[^A-Za-z0-9]/g, '')];
  s26.armL = ch.bones['UpperArm.L'] || ch.bones['UpperArmL'];
  s26.armR = ch.bones['UpperArm.R'] || ch.bones['UpperArmR'];
  s26.legL = ch.bones['UpperLeg.L'] || ch.bones['UpperLegL'] || ch.bones['Thigh.L'] || ch.bones['ThighL'];
  s26.legR = ch.bones['UpperLeg.R'] || ch.bones['UpperLegR'] || ch.bones['Thigh.R'] || ch.bones['ThighR'];
  s26.foreL = ch.bones['LowerArm.L'] || ch.bones['Forearm.L'] || ch.bones['ForearmL'] || ch.bones['LowerArmL'];

  const fwd = new THREE.Vector3(Math.sin(ch.root.rotation.y), 0, Math.cos(ch.root.rotation.y));
  const right = new THREE.Vector3(Math.cos(ch.root.rotation.y), 0, -Math.sin(ch.root.rotation.y));

  const target = new THREE.Vector3(
    ch.root.position.x + fwd.x * 0.24 + right.x * 0.02,
    s26.y0 + 1.12,
    ch.root.position.z + fwd.z * 0.24 + right.z * 0.02
  );
  s26.reachErr = reach(ch, 'L', target, { iters: 18 });
  ch.root.updateMatrixWorld(true);
  const hand = ch.bones['Hand.L'] || ch.bones['HandL'];
  s26.hand = hand;
  const glass = glass26();
  scene.add(glass);
  s26.glass = glass;
  s26.glassOff = new THREE.Vector3(fwd.x * 0.035, -0.020, fwd.z * 0.035);

  const fill = new THREE.PointLight(0xd8e6ff, 1.3, 5.0, 2);
  scene.add(fill); s26.fill = fill;

  s26.base = {};
  [s26.armL, s26.armR, s26.legL, s26.legR, s26.foreL, s26.head].forEach((b, i) => {
    if (b) s26.base[i] = b.quaternion.clone();
  });
  s26.bones = [s26.armL, s26.armR, s26.legL, s26.legR, s26.foreL, s26.head];
  s26.cx = cx; s26.cz = cz; s26.fwd = fwd; s26.right = right;
  window.__s26 = s26;
  return s26;
}

function updateShot(t) {
  const s = window.__s26;
  const ch = s.ch;
  const speed = 1.05;
  const dz = speed * t;
  ch.root.position.z = s.cz - dz;
  ch.root.position.x = ROAD.x(ch.root.position.z) + 0.55;
  ch.root.position.y = terrainHeight(ch.root.position.x, ch.root.position.z);
  ch.root.updateMatrixWorld(true);

  const ph = t * 6.4;
  const put = (i, ax, ay, az) => {
    const b = s26.bones[i];
    if (!b) return;
    b.quaternion.copy(s26.base[i]);
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(ax, ay, az));
    b.quaternion.multiply(q);
  };
  const up = Math.max(0, Math.min(1, (t - 1.6) / 0.55)) * (1 - Math.max(0, Math.min(1, (t - 2.55) / 0.5)));
  put(2, Math.sin(ph) * 0.42, 0, 0);            // leg L
  put(3, -Math.sin(ph) * 0.42, 0, 0);           // leg R
  put(1, Math.sin(ph) * 0.28, 0, 0);            // arm R swings
  put(0, -0.34 * up + Math.sin(ph + Math.PI) * 0.07 * (1 - up), 0, 0);   // glass arm lifts for the sip
  put(4, -0.14 * up, 0, 0);                     // forearm folds
  put(5, 0.06 + 0.30 * up, -0.05, 0);           // head tips to the glass

  if (s.glass && s.hand) {
    ch.root.updateMatrixWorld(true);
    s.hand.getWorldPosition(s.glass.position);
    s.glass.position.add(s.glassOff);
    s.glass.quaternion.identity();
  }
  const camZ = ch.root.position.z - 2.15;
  const camX = ROAD.x(camZ) + 0.55 - 0.10;
  camera.position.set(camX, s.gy + 1.34 + 0.008 * Math.sin(t * 1.6), camZ);
  camera.lookAt(ch.root.position.x, s.y0 + 1.24, ch.root.position.z);
  s.fill.position.copy(camera.position).add(new THREE.Vector3(0, 0.2, 0));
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
  await buildShot26(T);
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
