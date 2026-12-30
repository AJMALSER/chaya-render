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










// ---- Shot 28 — Suni takes the glass in both hands; it rattles, the match falls, the shirt opens.
const s28 = {};

async function buildShot28(T) {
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
    ch.head = ch.bones['Head'];
    ch.armL = ch.bones['UpperArm.L'] || ch.bones['UpperArmL'];
    ch.armR = ch.bones['UpperArm.R'] || ch.bones['UpperArmR'];
    ch.foreL = ch.bones['LowerArm.L'] || ch.bones['Forearm.L'] || ch.bones['ForearmL'] || ch.bones['LowerArmL'];
    ch.foreR = ch.bones['LowerArm.R'] || ch.bones['Forearm.R'] || ch.bones['ForearmR'] || ch.bones['LowerArmR'];
    ch.handL = ch.bones['Hand.L'] || ch.bones['HandL'];
    ch.handR = ch.bones['Hand.R'] || ch.bones['HandR'];
    ch.chest = ch.bones['Chest'] || ch.bones['Spine2'];
    ch.base = { armL: ch.armL && ch.armL.quaternion.clone(), armR: ch.armR && ch.armR.quaternion.clone(),
                foreL: ch.foreL && ch.foreL.quaternion.clone(), foreR: ch.foreR && ch.foreR.quaternion.clone(),
                head: ch.head && ch.head.quaternion.clone() };
    return ch;
  };

  // Suni, facing back down the road toward camera.
  const zS = 15.4;
  const suni = await mk('/models/modular_men_Punk.glb', { x: ROAD.x(zS) - 0.55, z: zS }, Math.PI + 0.06,
    { skin: '#6f4a2f', hair: '#0e0c0b', cloth: '#14171a', cloth2: '#0d1012', trousers: '#191d21' },
    { armL: 62, armR: 60, elbowL: 46, elbowR: 44, chest: 4, headPitch: 6 });
  s28.suni = suni;

  // John in frame left, arm out, glass at his hand.
  const zJ = 14.15;
  const john = await mk('/models/modular_men_Suit.glb', { x: ROAD.x(zJ) + 1.15, z: zJ }, 0.06,
    { skin: '#6a4a33', cloth: '#101216', cloth2: '#0b0d10', trousers: '#15171b' },
    { armL: 46, armR: 74, elbowL: 22, elbowR: 30, chest: 2, headPitch: 0 });
  s28.john = john;

  const fwd = new THREE.Vector3(Math.sin(suni.root.rotation.y), 0, Math.cos(suni.root.rotation.y));
  const side = new THREE.Vector3(Math.cos(suni.root.rotation.y), 0, -Math.sin(suni.root.rotation.y));
  const grip = new THREE.Vector3(
    suni.root.position.x + fwd.x * 0.50,
    suni.y0 + 1.14,
    suni.root.position.z + fwd.z * 0.50
  );
  s28.grip = grip;
  const tL = grip.clone().addScaledVector(side, 0.115);
  const tR = grip.clone().addScaledVector(side, -0.115);
  s28.reachL = reach(suni, 'L', tL, { iters: 20 });
  s28.reachR = reach(suni, 'R', tR, { iters: 20 });
  suni.root.updateMatrixWorld(true);

  // the glass
  const glass = new THREE.Group();
  const gm = new THREE.MeshStandardMaterial({ color: 0xeef6f8, roughness: 0.05, metalness: 0.0, transparent: true, opacity: 0.62 });
  const gb = new THREE.Mesh(new THREE.CylinderGeometry(0.040, 0.031, 0.105, 20, 1, true), gm);
  gb.position.y = 0.044; glass.add(gb);
  glass.add(new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.007, 20), gm));
  const tea = new THREE.Mesh(new THREE.CylinderGeometry(0.0295, 0.0275, 0.005, 20),
    new THREE.MeshStandardMaterial({ color: 0x6d3f16, roughness: 0.22, metalness: 0.1, emissive: 0x2a1405, emissiveIntensity: 0.5 }));
  tea.position.y = 0.070; glass.add(tea);
  scene.add(glass);
  s28.glass = glass;

  // John's hand hold point (start of the glass)
  john.root.updateMatrixWorld(true);
  s28.hand = john.bones['Hand.L'] || john.bones['HandL'];
  s28.handStart = new THREE.Vector3();
  if (s28.hand) s28.hand.getWorldPosition(s28.handStart);

  // the match
  const match = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.075, 0.007),
    new THREE.MeshStandardMaterial({ color: 0xc9b48c, roughness: 0.8 }));
  match.position.set(suni.root.position.x + fwd.x * 0.20, suni.y0 + 1.60, suni.root.position.z + fwd.z * 0.20);
  scene.add(match);
  s28.match = match;
  s28.match0 = match.position.clone();
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.0075, 8, 6),
    new THREE.MeshStandardMaterial({ color: 0x331409, emissive: 0xff5a12, emissiveIntensity: 2.4 }));
  tip.position.y = -0.040; match.add(tip); s28.tip = tip;

  // the shirt opening (dark V under the collar, scaled open)
  const open = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.30),
    new THREE.MeshStandardMaterial({ color: 0x6a4529, roughness: 0.75 }));
  open.position.set(suni.root.position.x + fwd.x * 0.155, suni.y0 + 1.22, suni.root.position.z + fwd.z * 0.155);
  open.rotation.y = suni.root.rotation.y;
  open.scale.set(0.001, 0.001, 1);
  scene.add(open);
  s28.open = open;

  const fill = new THREE.PointLight(0xffe8d0, 2.6, 6.0, 2);
  scene.add(fill); s28.fill = fill;

  s28.cam0 = new THREE.Vector3(ROAD.x(13.15) + 0.40, terrainHeight(ROAD.x(13.15), 13.15) + 1.47, 13.15);
  s28.aim0 = new THREE.Vector3(grip.x + 0.06, suni.y0 + 1.28, grip.z);
  window.__s28 = s28;
  return s28;
}

function updateShot(t) {
  const s = window.__s28;
  const put = (ch, key, ax, ay, az) => {
    const b = ch[key];
    if (!b || !ch.base[key]) return;
    b.quaternion.copy(ch.base[key]);
    b.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(ax, ay, az)));
  };

  // John's hand withdraws after the handover
  const give = Math.max(0, Math.min(1, (t - 0.6) / 0.7));
  put(s.john, 'armL', -0.20 * give, 0, 0);
  put(s.john, 'head', 0.02, 0.05, 0);

  // Suni looks down at the glass
  const look = Math.max(0, Math.min(1, (t - 0.9) / 0.9));
  put(s.suni, 'head', 0.16 * look, -0.04, 0);

  // glass: John's hand -> Suni's grip, then a small rattle
  s.john.root.updateMatrixWorld(true);
  const gp = new THREE.Vector3();
  if (s.hand) s.hand.getWorldPosition(gp);
  const gx = gp.x + (s.grip.x - gp.x) * give;
  const gy = gp.y + (s.grip.y - gp.y) * give;
  const gz = gp.z + (s.grip.z - gp.z) * give;
  const rattle = Math.max(0, Math.min(1, (t - 1.5) / 0.5));
  const amp = 0.0035 * rattle;
  s.glass.position.set(gx + amp * Math.sin(t * 61.0), gy - 0.02 + amp * Math.sin(t * 47.0 + 1.3), gz + amp * Math.cos(t * 53.0));
  s.glass.rotation.z = 0.05 * rattle * Math.sin(t * 44.0);
  s.glass.rotation.x = 0.04 * rattle * Math.sin(t * 39.0 + 0.7);

  // the match leaves his fingers and falls
  const fall = Math.max(0, Math.min(1, (t - 1.7) / 1.1));
  if (fall <= 0) {
    s.match.position.copy(s.match0);
    s.match.rotation.set(0, 0, 0);
  } else {
    const f = fall;
    s.match.position.set(s.match0.x + 0.05 * f, s.match0.y - (1.30) * f * f, s.match0.z + 0.10 * f);
    s.match.rotation.set(1.2 * f, 0.4 * f, 0.9 * f);
  }
  s.tip.material.emissiveIntensity = 2.4 * (1 - fall) + 0.15;

  // the shirt opens
  const und = Math.max(0, Math.min(1, (t - 2.3) / 0.9));
  s.open.scale.set(0.001 + 0.98 * und, 0.001 + 0.96 * und, 1);
  put(s.suni, 'armL', 0.10 * und, 0, -0.06 * und);

  s.suni.root.updateMatrixWorld(true);

  const push = 1 - 0.05 * Math.min(1, t / 3.2);
  camera.position.set(
    s.aim0.x + (s.cam0.x - s.aim0.x) * push,
    s.cam0.y + 0.006 * Math.sin(t * 1.4),
    s.aim0.z + (s.cam0.z - s.aim0.z) * push
  );
  camera.lookAt(s.aim0.x, s.aim0.y, s.aim0.z);
  s.fill.position.set(camera.position.x - 0.4, camera.position.y + 0.35, camera.position.z);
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
  await buildShot28(T);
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
