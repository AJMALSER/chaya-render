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












// ---- Shot 30 — hot tea in trembling hands (Babu: "drink it without fear").
const s30 = {};

async function buildShot30(T) {
  const shop = world.shop;
  shop.userData.lampScale = 0.03;

  const mk = async (model, pos, rotY, tintArgs, poseArgs) => {
    const ch = await loadCharacter(model);
    tint(ch, tintArgs);
    // the vest blows out under the lamp: ch.materials is keyed by name and can hold a different
    // instance than the mesh actually renders, so walk the meshes and darken any near-white cloth
    ch.root.traverse((o) => {
      if (!o.isMesh) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      if (!m || !m.color) continue;
      if (/skin|eye|hair|brow(?!n)/i.test(m.name || '')) continue;
      const c = m.color, lum = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
      if (lum > 0.26) { m.color.set('#6d6659'); m.roughness = 0.92; m.metalness = 0.0; m.envMapIntensity = 0.08; }
    }
  });
    pose(ch, poseArgs);
    const gy = terrainHeight(pos.x, pos.z);
    ch.root.position.set(pos.x, gy, pos.z);
    ch.root.rotation.y = rotY;
    scene.add(ch.root);
    ch.root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(ch.root);
    ch.y0 = box.min.y; ch.top = box.max.y;
    ch.head = ch.bones['Head'];
    ch.armL = ch.bones['UpperArm.L'] || ch.bones['UpperArmL'];
    ch.armR = ch.bones['UpperArm.R'] || ch.bones['UpperArmR'];
    ch.base = { armL: ch.armL && ch.armL.quaternion.clone(), armR: ch.armR && ch.armR.quaternion.clone(),
                head: ch.head && ch.head.quaternion.clone() };
    return ch;
  };

  // the old man, chest and hands only in frame
  const zA = 20.2, xA = ROAD.x(zA) - 2.75;
  const old = await mk('/models/modular_men_Casual2.glb', { x: xA, z: zA }, -0.55,
    { skin: '#8a6a4c', hair: '#c6c2ba', cloth: '#6d6659', cloth2: '#635d51', trousers: '#8e897c' },
    { armL: 62, armR: 58, elbowL: 52, elbowR: 56, chest: 8, headPitch: 12 });
  s30.old = old;

  const fwd = new THREE.Vector3(Math.sin(old.root.rotation.y), 0, Math.cos(old.root.rotation.y));
  const grip = new THREE.Vector3(old.root.position.x + fwd.x * 0.44, old.y0 + 1.16, old.root.position.z + fwd.z * 0.44);
  s30.grip = grip;
  s30.reachL = reach(old, 'L', grip.clone().add(new THREE.Vector3(0, 0, 0)), { iters: 20 });
  s30.reachR = reach(old, 'R', grip.clone().add(new THREE.Vector3(0, 0, 0)), { iters: 20 });
  old.root.updateMatrixWorld(true);

  // the glass of hot tea
  const glass = new THREE.Group();
  const gm = new THREE.MeshStandardMaterial({ color: 0x9fb8c2, roughness: 0.10, metalness: 0.05, transparent: true, opacity: 0.5 });
  const gb = new THREE.Mesh(new THREE.CylinderGeometry(0.040, 0.031, 0.105, 20, 1, true), gm);
  gb.position.y = 0.052; glass.add(gb);
  glass.add(new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.031, 0.008, 20), gm));
  const tea = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.036, 0.006, 20),
    new THREE.MeshStandardMaterial({ color: 0x4a2609, roughness: 0.14, metalness: 0.15, emissive: 0x1e0d02, emissiveIntensity: 0.5 }));
  tea.position.y = 0.090; glass.add(tea);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.0405, 0.0032, 6, 24),
    new THREE.MeshStandardMaterial({ color: 0x2a3238, roughness: 0.3, metalness: 0.4 }));
  rim.rotation.x = Math.PI / 2; rim.position.y = 0.104; glass.add(rim);
  glass.position.copy(grip).addScaledVector(fwd, 0.075); glass.position.y += 0.045;
  scene.add(glass); s30.glass = glass;

  // steam: a handful of soft sprites rising off the tea
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const cx2 = cv.getContext('2d');
  const gr = cx2.createRadialGradient(32, 32, 2, 32, 32, 30);
  gr.addColorStop(0, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  cx2.fillStyle = gr; cx2.fillRect(0, 0, 64, 64);
  const stex = new THREE.CanvasTexture(cv);
  s30.steam = [];
  for (let i = 0; i < 9; i++) {
    const sp = new THREE.Mesh(new THREE.PlaneGeometry(0.10, 0.10),
      new THREE.MeshBasicMaterial({ map: stex, transparent: true, opacity: 0.42, depthWrite: false }));
    sp.position.copy(grip).add(new THREE.Vector3(0, 0.12, 0));
    scene.add(sp); s30.steam.push(sp);
  }

  s30.cam0 = new THREE.Vector3(grip.x + fwd.x * 1.35 - 0.16, grip.y + 0.40, grip.z + fwd.z * 1.35);
  s30.aim0 = new THREE.Vector3(grip.x, grip.y + 0.10, grip.z);
  window.__s30 = s30;
  return s30;
}

function updateShot(t) {
  renderer.toneMappingExposure = 0.42;
  const s = window.__s30;
  const fwd30 = new THREE.Vector3(Math.sin(s.old.root.rotation.y), 0, Math.cos(s.old.root.rotation.y));
  const put = (ch, key, ax, ay, az) => {
    const b = ch[key];
    if (!b || !ch.base[key]) return;
    b.quaternion.copy(ch.base[key]);
    b.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(ax, ay, az)));
  };

  // the hands tremble: a small shake on the whole grip, glass included
  const sh = 0.006 * Math.sin(t * 11.0) + 0.003 * Math.sin(t * 23.0);
  const sh2 = 0.005 * Math.sin(t * 13.0 + 1.1);
  s.glass.position.set(s.grip.x + fwd30.x * 0.075 + sh, s.grip.y + 0.045 + sh2 * 0.4, s.grip.z + fwd30.z * 0.075 + sh2);
  s.glass.rotation.z = 0.06 * Math.sin(t * 12.0);
  put(s.old, 'armR', 0.05 * Math.sin(t * 11.0), 0, 0.03 * Math.sin(t * 9.0));
  put(s.old, 'head', 0.10 + 0.02 * Math.sin(t * 1.2), 0, 0);

  // steam rises and fades
  s.steam.forEach((sp, i) => {
    const p = ((t * 0.42 + i / s.steam.length) % 1);
    sp.position.set(s.grip.x + 0.05 * Math.sin(p * 6.0 + i), s.grip.y + 0.06 + p * 0.42, s.grip.z + 0.04 * Math.cos(p * 5.0 + i));
    sp.material.opacity = 0.55 * Math.sin(Math.PI * p) * (1 - 0.35 * p);
    sp.scale.setScalar(0.7 + 1.5 * p);
  });

  s.old.root.updateMatrixWorld(true);

  const push = 1 - 0.04 * Math.min(1, t / 3.2);
  camera.position.set(
    s.aim0.x + (s.cam0.x - s.aim0.x) * push,
    s.cam0.y + 0.005 * Math.sin(t * 1.6),
    s.aim0.z + (s.cam0.z - s.aim0.z) * push
  );
  camera.lookAt(s.aim0.x, s.aim0.y, s.aim0.z);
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
  await buildShot30(T);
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
