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









// ---- Shot 27 — the face-off: the glass offered, the goonda stepping back.
const s27 = {};

async function buildShot27(T) {
  const shop = world.shop;
  shop.userData.lampScale = 0.6;

  const mk = async (model, pos, rotY, tintArgs, poseArgs) => {
    const ch = await loadCharacter(model);
    tint(ch, tintArgs);
    pose(ch, poseArgs);
    const gy = terrainHeight(pos.x, pos.z);
    ch.root.position.set(pos.x, gy, pos.z);
    ch.root.rotation.y = rotY;
    scene.add(ch.root);
    ch.root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(ch.root);
    ch.y0 = box.min.y; ch.top = box.max.y;
    ch.head = ch.bones['Head'] || ch.bones['Head'.replace(/[^A-Za-z0-9]/g, '')];
    ch.armL = ch.bones['UpperArm.L'] || ch.bones['UpperArmL'];
    ch.armR = ch.bones['UpperArm.R'] || ch.bones['UpperArmR'];
    ch.foreL = ch.bones['LowerArm.L'] || ch.bones['Forearm.L'] || ch.bones['ForearmL'] || ch.bones['LowerArmL'];
    ch.base = { armL: ch.armL && ch.armL.quaternion.clone(), armR: ch.armR && ch.armR.quaternion.clone(),
                foreL: ch.foreL && ch.foreL.quaternion.clone(), head: ch.head && ch.head.quaternion.clone() };
    return ch;
  };

  const zJ = 11.6;
  const john = await mk('/models/modular_men_Suit.glb', { x: ROAD.x(zJ) + 0.35, z: zJ }, 0.10,
    { skin: '#6a4a33', cloth: '#101216', cloth2: '#0b0d10', trousers: '#15171b' },
    { armL: 58, armR: 58, elbowL: 34, elbowR: 30, chest: 2, headPitch: 0 });
  s27.john = john;

  const zS = 15.4;
  const suni = await mk('/models/modular_men_Punk.glb', { x: ROAD.x(zS) - 0.95, z: zS }, Math.PI + 0.12,
    { skin: '#6f4a2f', hair: '#0e0c0b', cloth: '#14171a', cloth2: '#0d1012', trousers: '#191d21' },
    { armL: 74, armR: 72, elbowL: 38, elbowR: 34, chest: 3, headPitch: 0 });
  s27.suni = suni;

  const zG = 15.2;
  const goon = await mk('/models/modular_men_Casual2.glb', { x: ROAD.x(zG) + 0.62, z: zG }, Math.PI - 0.18,
    { skin: '#7a5539', hair: '#100d0b', cloth: '#23272b', cloth2: '#1a1e21', trousers: '#22262a' },
    { armL: 56, armR: 56, elbowL: 26, elbowR: 26, chest: 1, headPitch: 2 });
  s27.goon = goon; s27.goonZ = goon.root.position.z;

  const fwd = new THREE.Vector3(Math.sin(john.root.rotation.y), 0, Math.cos(john.root.rotation.y));
  const target = new THREE.Vector3(john.root.position.x + fwd.x * 0.52, john.y0 + 1.18, john.root.position.z + fwd.z * 0.52);
  s27.reachErr = reach(john, 'L', target, { iters: 18 });
  john.root.updateMatrixWorld(true);
  const hand = john.bones['Hand.L'] || john.bones['HandL'];
  s27.hand = hand;
  const glass = new THREE.Group();
  const gm = new THREE.MeshStandardMaterial({ color: 0xdfe9ec, roughness: 0.08, metalness: 0.0, transparent: true, opacity: 0.36 });
  const gb = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.024, 0.088, 20, 1, true), gm);
  gb.position.y = 0.044; glass.add(gb);
  glass.add(new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.007, 20), gm));
  const tea = new THREE.Mesh(new THREE.CylinderGeometry(0.0295, 0.0275, 0.005, 20),
    new THREE.MeshStandardMaterial({ color: 0x6d3f16, roughness: 0.22, metalness: 0.1, emissive: 0x2a1405, emissiveIntensity: 0.5 }));
  tea.position.y = 0.070; glass.add(tea);
  scene.add(glass);
  s27.glass = glass;
  s27.glassOff = new THREE.Vector3(fwd.x * 0.035, -0.020, fwd.z * 0.035);

  const fill = new THREE.PointLight(0xd8e6ff, 3.2, 9.0, 2);
  scene.add(fill); s27.fill = fill;

  s27.cam0 = new THREE.Vector3(ROAD.x(21.4) + 0.35, terrainHeight(ROAD.x(21.4), 21.4) + 1.58, 21.4);
  s27.aim0 = new THREE.Vector3((john.root.position.x + suni.root.position.x) / 2 + 0.28, john.y0 + 1.12, 13.5);
  window.__s27 = s27;
  return s27;
}

function updateShot(t) {
  const s = window.__s27;
  const put = (ch, key, ax, ay, az) => {
    const b = ch[key === 'armL' ? 'armL' : key === 'armR' ? 'armR' : key === 'foreL' ? 'foreL' : 'head'];
    if (!b || !ch.base[key]) return;
    b.quaternion.copy(ch.base[key]);
    b.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(ax, ay, az)));
  };

  // John offers the glass
  const offer = Math.max(0, Math.min(1, (t - 1.2) / 0.9));
  put(s.john, 'armL', -0.55 * offer, 0, 0);
  put(s.john, 'foreL', -0.25 * offer, 0, 0);
  put(s.john, 'head', 0.02, 0.06 * offer, 0);

  // the goonda recognises him and steps back
  const back = Math.max(0, Math.min(1, (t - 1.5) / 1.1));
  s.goon.root.position.z = s.goonZ + 0.42 * back;
  put(s.goon, 'head', -0.18 * back, 0.30 * back, 0);
  put(s.goon, 'armR', -0.30 * back, 0, 0.18 * back);

  // Suni's slow look across at him
  put(s.suni, 'head', 0.02, -0.10 * back, 0);

  s.john.root.updateMatrixWorld(true);
  s.goon.root.updateMatrixWorld(true);
  if (s.hand) {
    s.hand.getWorldPosition(s.glass.position);
    s.glass.position.add(s.glassOff);
    s.glass.quaternion.identity();
  }

  const push = 1 - 0.06 * Math.min(1, t / 3.2);
  camera.position.set(
    s.aim0.x + (s.cam0.x - s.aim0.x) * push,
    s.cam0.y + 0.008 * Math.sin(t * 1.5),
    s.aim0.z + (s.cam0.z - s.aim0.z) * push
  );
  camera.lookAt(s.aim0.x, s.aim0.y, s.aim0.z);
  s.fill.position.copy(camera.position).add(new THREE.Vector3(0, 0.25, 0));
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
  await buildShot27(T);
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
