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











// ---- Shot 29 — the jeep reverses; John does not move; the assistant holds an umbrella over the old man.
const s29 = {};

function makeJeep29() {
  const g = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ color: 0x2b3324, roughness: 0.62, metalness: 0.25 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x101314, roughness: 0.8 });
  const glassM = new THREE.MeshStandardMaterial({ color: 0x18222a, roughness: 0.15, metalness: 0.6 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0x9aa0a3, roughness: 0.35, metalness: 0.7 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.78, 3.45), paint); body.position.y = 0.86; g.add(body);
  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.30, 1.05), paint); hood.position.set(0, 1.34, 1.15); g.add(hood);
  const tub = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.46, 1.90), paint); tub.position.set(0, 1.46, -0.65); g.add(tub);
  const ws = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.60, 0.06), glassM); ws.position.set(0, 1.72, 0.52); ws.rotation.x = 0.12; g.add(ws);
  const gr = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.52, 0.07), dark); gr.position.set(0, 1.10, 1.74); g.add(gr);
  for (let i = 0; i < 7; i++) {
    const sl = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.40, 0.05), chrome);
    sl.position.set(-0.58 + i * 0.19, 1.10, 1.78); g.add(sl);
  }
  const bumper = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.16, 0.16), chrome); bumper.position.set(0, 0.62, 1.80); g.add(bumper);
  s29.lamps = [];
  for (const sgn of [1, -1]) {
    const l = new THREE.Mesh(new THREE.CircleGeometry(0.135, 16),
      new THREE.MeshStandardMaterial({ color: 0xfff3d4, emissive: 0xffe9b8, emissiveIntensity: 3.2, roughness: 0.2 }));
    l.position.set(sgn * 0.52, 1.20, 1.79); g.add(l);
    const pl = new THREE.PointLight(0xffe6b8, 2.2, 22, 2);
    pl.position.set(sgn * 0.52, 1.20, 2.0); g.add(pl);
    s29.lamps.push(l, pl);
  }
  s29.wheels = [];
  const tyreM = new THREE.MeshStandardMaterial({ color: 0x121416, roughness: 0.94 });
  for (const zz of [1.20, -1.15]) {
    for (const sgn of [1, -1]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.26, 16), tyreM);
      w.rotation.z = Math.PI / 2; w.position.set(sgn * 0.86, 0.44, zz); g.add(w);
      s29.wheels.push(w);
    }
  }
  return g;
}

function makeUmbrella29() {
  const g = new THREE.Group();
  const cloth = new THREE.MeshStandardMaterial({ color: 0x14181c, roughness: 0.72, side: THREE.DoubleSide });
  const dome = new THREE.Mesh(new THREE.ConeGeometry(0.72, 0.34, 14, 1, true), cloth);
  dome.position.y = 0.17; g.add(dome);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.15, 8),
    new THREE.MeshStandardMaterial({ color: 0x6b6f72, roughness: 0.4, metalness: 0.6 }));
  shaft.position.y = -0.40; g.add(shaft);
  return g;
}

async function buildShot29(T) {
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
    ch.base = { armL: ch.armL && ch.armL.quaternion.clone(), armR: ch.armR && ch.armR.quaternion.clone(),
                head: ch.head && ch.head.quaternion.clone() };
    return ch;
  };

  // John, standing in the road, back to camera, not moving.
  const zJ = 11.6;
  const john = await mk('/models/modular_men_Suit.glb', { x: ROAD.x(zJ) + 0.35, z: zJ }, 0.10,
    { skin: '#6a4a33', cloth: '#101216', cloth2: '#0b0d10', trousers: '#15171b' },
    { armL: 76, armR: 76, elbowL: 30, elbowR: 30, chest: 1, headPitch: 0 });
  s29.john = john;

  // the old man at the roadside with his glass, and the assistant holding the umbrella over him
  const zA = 20.2, xA = ROAD.x(zA) - 2.75;
  const old = await mk('/models/modular_men_Casual2.glb', { x: xA, z: zA }, -0.55,
    { skin: '#8a6a4c', hair: '#d8d6d2', cloth: '#e6e3dc', cloth2: '#d8d4cb', trousers: '#c9c5bc' },
    { armL: 68, armR: 62, elbowL: 40, elbowR: 52, chest: 6, headPitch: 8 });
  s29.old = old;

  const zAs = 20.5, xAs = xA + 0.95;
  const asst = await mk('/models/modular_men_Suit.glb', { x: xAs, z: zAs }, -0.35,
    { skin: '#6a4a33', cloth: '#14161a', cloth2: '#0d0f12', trousers: '#181b1f' },
    { armL: 74, armR: 56, elbowL: 34, elbowR: 26, chest: 2, headPitch: 4 });
  s29.asst = asst;

  const umb = makeUmbrella29();
  umb.position.set(xA + 0.18, old.y0 + 2.06, zA + 0.06);
  umb.rotation.z = 0.14; umb.rotation.x = -0.10;
  scene.add(umb); s29.umb = umb;
  s29.reachU = reach(asst, 'R', new THREE.Vector3(umb.position.x, old.y0 + 1.66, umb.position.z + 0.03), { iters: 20 });
  asst.root.updateMatrixWorld(true);
  // his raised hand sits under the shaft
  if (asst.bones['Hand.R'] || asst.bones['HandR']) {
    const h = asst.bones['Hand.R'] || asst.bones['HandR'];
    asst.root.updateMatrixWorld(true);
    const hp = new THREE.Vector3(); h.getWorldPosition(hp);
    s29.umbHand = hp.clone();
  }

  const jeep = makeJeep29();
  jeep.rotation.y = Math.PI;                       // nose toward the shop, backing away up the road
  jeep.position.set(ROAD.x(18.4), terrainHeight(ROAD.x(18.4), 18.4), 18.4);
  scene.add(jeep);
  s29.jeep = jeep; s29.jeepZ = 18.4;

  s29.cam0 = new THREE.Vector3(ROAD.x(7.6) + 0.85, terrainHeight(ROAD.x(7.6), 7.6) + 1.46, 7.6);
  s29.aim0 = new THREE.Vector3(ROAD.x(19.0) - 0.55, john.y0 + 1.16, 19.0);
  window.__s29 = s29;
  return s29;
}

function updateShot(t) {
  const s = window.__s29;
  const put = (ch, key, ax, ay, az) => {
    const b = ch[key];
    if (!b || !ch.base[key]) return;
    b.quaternion.copy(ch.base[key]);
    b.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(ax, ay, az)));
  };

  // the jeep backs away, slowly, then faster
  const back = 1.9 * t + 0.55 * t * t;
  s.jeep.position.z = s.jeepZ + back;
  s.jeep.position.x = ROAD.x(s.jeep.position.z) + 0.55;
  s.jeep.position.y = terrainHeight(s.jeep.position.x, s.jeep.position.z);
  for (const w of s.wheels) w.rotation.x -= 0.030 * (1.9 + 1.1 * t);

  // John does not move, does not turn.
  put(s.john, 'head', 0, 0, 0);

  // the old man's hand trembles round the glass; the assistant holds the umbrella steady
  const tr = 0.02 * Math.sin(t * 9.0);
  put(s.old, 'armR', tr, 0, tr * 0.6);
  put(s.old, 'head', 0.02 * Math.sin(t * 1.3), 0.02 * Math.sin(t * 0.9), 0);
  put(s.asst, 'armR', 0.03 * Math.sin(t * 0.8), 0, 0.02 * Math.sin(t * 1.1));
  s.umb.rotation.z = 0.14 + 0.012 * Math.sin(t * 1.7);

  s.john.root.updateMatrixWorld(true);
  s.old.root.updateMatrixWorld(true);

  const push = 1 - 0.05 * Math.min(1, t / 3.2);
  camera.position.set(
    s.aim0.x + (s.cam0.x - s.aim0.x) * push,
    s.cam0.y + 0.007 * Math.sin(t * 1.3),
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
  await buildShot29(T);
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
