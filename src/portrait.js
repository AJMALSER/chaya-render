// Character portraits — one character per image, tea-shop light, six-step treatment.
// usage: portrait.html?c=john
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { buildTextures, loadRealTextures } from './tex.js';
import { buildWorld, terrainHeight } from './world.js';
import { loadCast, pose, tint, addFace } from './cast.js';

const W = 1080, H = 1920;
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false });
renderer.setPixelRatio(1);
renderer.setSize(W, H, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(46, W / H, 0.05, 800);

// ACES + cool shadows / warm highlights / vignette / grain
const GRADE = {
  uniforms: {
    tDiffuse: { value: null }, uTime: { value: 0 },
    uRes: { value: new THREE.Vector2(W, H) }, uVig: { value: 0.52 }, uGrain: { value: 0.034 },
    uSat: { value: 1.0 }, uCool: { value: 0.0 }
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uTime, uVig, uGrain, uSat, uCool; uniform vec2 uRes;
    varying vec2 vUv;
    void main(){
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      vec2 d = vUv - 0.5;
      float vig = smoothstep(0.95, 0.14, length(d * vec2(1.0, 0.94)));
      c *= mix(1.0 - uVig, 1.0, vig);
      float l = dot(c, vec3(0.299, 0.587, 0.114));
      c = mix(vec3(l), c, uSat);                        // flat daylight can pull colour down
      c = mix(c, c * vec3(0.93, 1.0, 1.07), uCool * 0.5); // and cool the whole frame
      c = mix(c, c * vec3(0.92, 1.0, 1.10), (1.0 - l) * 0.34);   // cool shadows
      c = mix(c, c * vec3(1.06, 1.0, 0.93), l * 0.30);           // warm highlights
      c = pow(max(c, 0.0), vec3(0.98, 1.0, 1.02));
      float g = fract(sin(dot(vUv * uRes + uTime * 27.0, vec2(12.9898, 78.233))) * 43758.5453);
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

const CAST = {
  john: { file: 'modular_men_Suit.glb', colours: { skin: '#8f6242', hair: '#0e0c0b', cloth: '#14161a', trousers: '#101216' },
    pose: { armL: 74, armR: 82, chest: -0.0524, chestYaw: 0.1047, headYaw: -0.384, headPitch: 0.0349, hipYaw: 0.0698 } },
  babu: { turn: 1.18, fov: 42, dist: 1.02, mundu: false, file: 'modular_men_Worker.glb',
    colours: { skin: '#8a5b3a', hair: '#1d1512', cloth: '#c6b99c', cloth2: '#7d5236', trousers: '#b3a483' },
    hide: ['^worker_yellow$'],   // the hard hat comes off
    towel: true,
    map: { Worker_Vest: '#c6b99c', LightBrown: '#7d5236', Brown: '#7d5236', Brown2: '#7d5236', Grey: '#8a5b3a', Black: '#4a3a2a' },
    pose: { armL: 72, armR: 74, elbowL: 4, elbowR: 4, shoulderFwd: -10, elbowFwdL: -52, elbowFwdR: 46, chest: 0.0524, chestYaw: -0.1047, headYaw: 0.0698, headPitch: -0.0349, hipYaw: -0.0524 }, glass: true, cloth: true },
  oldman: { turn: 1.12, fov: 40, dist: 2.75, mundu: true, bag: true, neckTowel: true, file: 'modular_men_Casual2.glb',
    colours: { skin: '#8a5533', hair: '#4a423a', cloth: '#4e5a63', cloth2: '#44505a', trousers: '#4a453c' },
    light: { rim: 3.0, kick: 2.0, fill: 1.5, exposure: 0.90 }, day: true, gradeSat: 0.42, gradeCool: 0.6,
    hide: ['^Hair$'],
    map: { LightBrown: '#4e5a63', White: '#44505a', Red_Dark: '#4a453c', LightBlue: '#3f4a52', Skin_Darker: '#7c4a2c', Skin: '#8a5533' },
    clothCols: { mundu: '#8d8471', hem: '#4c463a', scale: 0.90, pleats: 0, fold: false },
    bagCols: { bag: '#3d372e', strap: '#2b2620' },
    pose: { armL: 80, armR: 78, elbowL: 4, elbowR: 4, shoulderFwd: 13, elbowFwd: 5, wristL: 82, wristR: -82, hipsPitch: 3, chest: 14, chestYaw: 2, neck: 11, headYaw: -3, headPitch: -11, hipYaw: 2 } },
  goon1: { turn: 0.68, fov: 46, dist: 0.95, file: 'modular_men_Casual2.glb', sandals: true,
    colours: { skin: '#7c4f31', hair: '#171310', cloth: '#5d6152', cloth2: '#4c5044', trousers: '#33415c' },
    map: { LightBrown: '#5d6152', White: '#4c5044', Red_Dark: '#33415c', LightBlue: '#2a3348', Skin: '#7c4f31', Skin_Darker: '#6b432a', Hair: '#171310' },
    checkShirt: { light: '#7c8069', dark: '#332f28' },
    light: { rim: 1.6, kick: 0.9, fill: 0.22, exposure: 0.90 },
    side: { intensity: 10 },
    pose: { armL: 70, armR: 66, elbowL: 5, elbowR: 5, shoulderFwd: 4, chest: 6, chestYaw: -8, neck: 5, headYaw: 12, headPitch: -8, hipYaw: 8 } },
  goon3: { turn: 0.66, fov: 40, dist: 1.5, file: 'modular_men_Adventurer.glb', colours: { skin: '#7d5236', hair: '#100e0d', cloth: '#4a3a2c', trousers: '#33302a' },
    pose: { armL: 84, armR: 74, chest: 3, chestYaw: 7, headYaw: -9, headPitch: 1, hipYaw: -4 } }
};

// Mundu and shoulder towel, built in world space and attached to the bones at the end,
// the same way the face geometry is attached, so the rig's bone scale never touches them.
function addCloth(ch) {
  ch.root.updateMatrixWorld(true);
  const hips = ch.bones.Hips || ch.bones.Pelvis || ch.bones.Spine;
  const chest = ch.bones.Chest || ch.bones.Spine2 || ch.bones.Spine;
  // the character's own axes: offsets must follow the body, not the world
  const box = new THREE.Box3().setFromObject(ch.root);
  const H = Math.max(1.2, box.max.y - box.min.y);
  const waistY = box.min.y + H * 0.56;
  const shoulderY = box.min.y + H * 0.82;
  const cx = (box.min.x + box.max.x) / 2, cz = (box.min.z + box.max.z) / 2;
  const rq = ch.root.getWorldQuaternion(new THREE.Quaternion());
  const side = new THREE.Vector3(1, 0, 0).applyQuaternion(rq).normalize();
  const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(rq).normalize();
  const yaw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(fwd.x, fwd.z));

  const CC = ch.__clothCols || {};
  const dirt = (() => {
    const c = document.createElement('canvas'); c.width = 4; c.height = 128;
    const x = c.getContext('2d');
    const gr = x.createLinearGradient(0, 0, 0, 128);
    gr.addColorStop(0.0, '#ffffff'); gr.addColorStop(0.55, '#c8c2b4'); gr.addColorStop(1.0, '#5b5346');
    x.fillStyle = gr; x.fillRect(0, 0, 4, 128);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const munduMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(CC.mundu ?? '#c7bfa6'), map: dirt, roughness: 0.97, metalness: 0.0, side: THREE.DoubleSide });
  const hemMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(CC.hem ?? '#8b8269'), roughness: 1.0, metalness: 0.0, side: THREE.DoubleSide });
  const foldMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(CC.fold ?? '#c9c0a6'), roughness: 0.95, metalness: 0.0, side: THREE.DoubleSide });
  const towelMat = new THREE.MeshStandardMaterial({ color: 0x9a9184, roughness: 0.97, metalness: 0.0 });
  const towelMat2 = new THREE.MeshStandardMaterial({ color: 0x7d7568, roughness: 0.97, metalness: 0.0 });

  if (hips && ch.__mundu !== false) {
    const hp = new THREE.Vector3(cx, waistY, cz);
    const g = new THREE.Group();
    const munduH = Math.max(0.55, waistY - (box.min.y + 0.09));
    // a wrapped cloth, not a cylinder: narrow at the waist, widest at the knee, tapering to the hem
    const prof = [
      [0.132, 0.00], [0.146, -0.10], [0.158, -0.22], [0.163, -0.34],
      [0.160, -0.46], [0.151, -0.56], [0.140, -0.62]
    ].map(([r, y]) => new THREE.Vector2(r * (CC.scale ?? 1), y * (munduH / 0.62)));
    const skirt = new THREE.Mesh(new THREE.LatheGeometry(prof, 22), munduMat);
    skirt.position.copy(hp);
    g.add(skirt);
    // the tuck: a vertical fold down the front
    if (CC.fold !== false) {
    const fold = new THREE.Mesh(new THREE.BoxGeometry(0.085, munduH * 0.72, 0.026), foldMat);
    fold.position.copy(hp).addScaledVector(fwd, 0.172 * (CC.scale ?? 1)).add(new THREE.Vector3(0, -munduH * 0.40, 0));
    fold.quaternion.copy(yaw);
    g.add(fold);
    }
    // three soft pleats gathered to one side
    for (let k = 0; k < (CC.pleats ?? 3); k++) {
      const pl = new THREE.Mesh(new THREE.BoxGeometry(0.045, munduH * (0.52 - k * 0.06), 0.020), k % 2 ? foldMat : munduMat);
      pl.position.copy(hp)
        .addScaledVector(side, -0.10 - k * 0.035)
        .addScaledVector(fwd, 0.145 - k * 0.02)
        .add(new THREE.Vector3(0, -munduH * (0.38 + k * 0.03), 0));
      pl.quaternion.copy(yaw);
      pl.rotation.z += (k - 1) * 0.05;
      g.add(pl);
    }
    // darker hem where it meets the ankle
    const hem = new THREE.Mesh(new THREE.CylinderGeometry(0.163 * (CC.scale ?? 1), 0.158 * (CC.scale ?? 1), 0.055, 22, 1, true), hemMat);
    hem.position.copy(hp).add(new THREE.Vector3(0, -munduH * 0.60, 0));
    g.add(hem);
    g.traverse((m) => { if (m.isMesh) m.castShadow = false; });
    hips.attach(g);
  }
  if (chest) {
    const cp = new THREE.Vector3(cx, shoulderY, cz);
    const g = new THREE.Group();
    // over the shoulder
    const over = new THREE.Mesh(new THREE.BoxGeometry(0.070, 0.026, 0.175), towelMat);
    over.position.copy(cp).addScaledVector(side, -0.105).add(new THREE.Vector3(0, 0.03, 0));
    over.quaternion.copy(yaw);
    g.add(over);
    // hanging down the chest
    const front = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.255, 0.018), towelMat2);
    front.position.copy(cp).addScaledVector(side, -0.105).addScaledVector(fwd, 0.098).add(new THREE.Vector3(0, -0.13, 0));
    front.quaternion.copy(yaw);
    g.add(front);
    // and a shorter tail down the back
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.155, 0.016), towelMat2);
    back.position.copy(cp).addScaledVector(side, -0.105).addScaledVector(fwd, -0.080).add(new THREE.Vector3(0, -0.075, 0));
    back.quaternion.copy(yaw);
    g.add(back);
    g.traverse((m) => { if (m.isMesh) m.castShadow = false; });
    chest.attach(g);
  }
}

// a cheap checked shirt: a real check pattern, not a flat colour
function checkTex(base, line, line2) {
  const N = 256, c = document.createElement('canvas'); c.width = c.height = N;
  const x = c.getContext('2d');
  x.fillStyle = base; x.fillRect(0, 0, N, N);
  const band = N / 8;
  x.fillStyle = line;
  for (let i = 0; i < N; i += band * 2) { x.fillRect(i, 0, band, N); x.fillRect(0, i, N, band); }
  x.globalAlpha = 0.5; x.fillStyle = line2;
  for (let i = band; i < N; i += band * 2) { x.fillRect(i, 0, band * 0.32, N); x.fillRect(0, i, N, band * 0.32); }
  x.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(6, 6);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// a cheap checked shirt built as a low-poly lathe with per-face vertex colours, because these
// free meshes carry no UVs, so a check texture has nowhere to land
function addCheckShirt(ch, cc = {}) {
  ch.root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(ch.root);
  const H = Math.max(1.2, box.max.y - box.min.y);
  const waistY = box.min.y + H * 0.50;
  const shoulderY = box.min.y + H * 0.815;
  const cx = (box.min.x + box.max.x) / 2, cz = (box.min.z + box.max.z) / 2;
  const rq = ch.root.getWorldQuaternion(new THREE.Quaternion());
  const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(rq).normalize();
  const yaw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(fwd.x, fwd.z));
  const nP = 26, seg = 40;
  const pts = [];
  for (let i = 0; i <= nP; i++) {
    const t = i / nP;                        // 0 at the waist, 1 at the shoulders
    const y = waistY + (shoulderY - waistY) * t;
    const r = 0.150 + 0.052 * Math.sin(Math.PI * (0.15 + 0.75 * t)) - 0.012 * t;
    pts.push(new THREE.Vector2(r, y - waistY));
  }
  const geo = new THREE.LatheGeometry(pts, seg);
  const light = new THREE.Color(cc.light ?? '#b9b79a');
  const dark = new THREE.Color(cc.dark ?? '#3f3529');
  const cols = [];
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const p = Math.floor(i / (nP + 1)), q = i % (nP + 1);
    const band = (Math.floor(p / 2) + Math.floor(q / 2)) % 2 === 0;   // squares about 6 cm across
    const c = band ? light.clone() : dark.clone();
    c.offsetHSL(0, 0, (Math.random() - 0.5) * 0.045);   // worn, not printed
    cols.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, metalness: 0.0, side: THREE.DoubleSide });
  const shirt = new THREE.Mesh(geo, mat);
  shirt.position.set(cx, waistY, cz);
  shirt.quaternion.copy(yaw);
  shirt.scale.set(1, 1, 0.72);              // a torso is wider than it is deep
  const chest = ch.bones.Chest || ch.bones.Spine2 || ch.bones.Spine;
  shirt.castShadow = false;
  if (chest) chest.attach(shirt); else ch.root.add(shirt);
}

// dusty sandals: a worn sole and a strap under each foot
function addSandals(ch) {
  ch.root.updateMatrixWorld(true);
  const rq = ch.root.getWorldQuaternion(new THREE.Quaternion());
  const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(rq).normalize();
  const mat = new THREE.MeshStandardMaterial({ color: 0x6b5844, roughness: 1.0, metalness: 0.0 });
  const mat2 = new THREE.MeshStandardMaterial({ color: 0x554636, roughness: 1.0, metalness: 0.0 });
  for (const n of ['Foot.L', 'FootL', 'Foot.R', 'FootR']) {
    const b = ch.bones[n];
    if (!b) continue;
    const p = b.getWorldPosition(new THREE.Vector3());
    const g = new THREE.Group();
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.118, 0.020, 0.275), mat);
    sole.position.set(0, 0.010, 0.035);
    g.add(sole);
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.028, 0.048), mat2);
    strap.position.set(0, 0.040, 0.010);
    g.add(strap);
    g.position.copy(p).addScaledVector(fwd, 0.01);
    g.quaternion.copy(rq);
    g.traverse((m) => { if (m.isMesh) m.castShadow = false; });
    ch.root.attach(g);
  }
}

// a small towel knotted round the neck: a ring at the throat and two short tails on the chest
function addNeckTowel(ch) {
  ch.root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(ch.root);
  const H = Math.max(1.2, box.max.y - box.min.y);
  const cx = (box.min.x + box.max.x) / 2, cz = (box.min.z + box.max.z) / 2;
  const rq = ch.root.getWorldQuaternion(new THREE.Quaternion());
  const side = new THREE.Vector3(1, 0, 0).applyQuaternion(rq).normalize();
  const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(rq).normalize();
  const yaw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(fwd.x, fwd.z));
  const mat = new THREE.MeshStandardMaterial({ color: 0x8f8676, roughness: 0.98, metalness: 0.0 });
  const mat2 = new THREE.MeshStandardMaterial({ color: 0x7a7264, roughness: 0.98, metalness: 0.0 });
  const neckY = box.min.y + H * 0.855;
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.060, 0.017, 8, 16), mat);
  ring.rotation.x = Math.PI / 2;
  ring.position.set(cx, neckY, cz);
  ring.quaternion.multiply(yaw);
  g.add(ring);
  const knot = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.048, 0.040), mat2);
  knot.position.set(cx, neckY - 0.028, cz).addScaledVector(fwd, 0.062);
  knot.quaternion.copy(yaw);
  g.add(knot);
  for (let k = 0; k < 2; k++) {
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.16 - k * 0.04, 0.016), k ? mat2 : mat);
    tail.position.copy(new THREE.Vector3(cx, neckY - 0.10 - k * 0.02, cz))
      .addScaledVector(fwd, 0.075 + k * 0.012)
      .addScaledVector(side, k ? 0.035 : -0.02);
    tail.quaternion.copy(yaw);
    tail.rotation.z += k ? -0.16 : 0.10;
    g.add(tail);
  }
  const chest = ch.bones.Chest || ch.bones.Spine2 || ch.bones.Spine;
  g.traverse((m) => { if (m.isMesh) m.castShadow = false; });
  if (chest) chest.attach(g);
}

// a small tea glass in the free hand: cheap, and it gives the arm something to do
function addGlass(ch) {
  ch.root.updateMatrixWorld(true);
  const hand = ch.bones['Hand.R'] || ch.bones.HandR || ch.bones['Hand.L'] || ch.bones.HandL;
  if (!hand) return;
  const p = hand.getWorldPosition(new THREE.Vector3());
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0xdfe4e0, roughness: 0.18, metalness: 0.0, transparent: true, opacity: 0.55, envMapIntensity: 1.4 });
  const tea = new THREE.MeshStandardMaterial({ color: 0x6b3a12, roughness: 0.35, metalness: 0.0 });
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.022, 0.062, 12, 1, true), mat);
  cup.position.set(p.x, p.y + 0.045, p.z);
  g.add(cup);
  const liquid = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.024, 0.030, 12), tea);
  liquid.position.set(p.x, p.y + 0.030, p.z);
  g.add(liquid);
  g.traverse((m) => { if (m.isMesh) m.castShadow = false; });
  hand.attach(g);
}

// a wiping cloth in the free hand
function addHandCloth(ch) {
  ch.root.updateMatrixWorld(true);
  const hand = ch.bones['Hand.L'] || ch.bones.HandL || ch.bones['Hand.R'] || ch.bones.HandR;
  if (!hand) return;
  const p = hand.getWorldPosition(new THREE.Vector3());
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0x9d9282, roughness: 0.99, metalness: 0.0 });
  const rag = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.085, 0.022), mat);
  rag.position.set(p.x, p.y - 0.02, p.z);
  rag.rotation.set(0.35, 0.4, 0.2);
  g.add(rag);
  g.traverse((m) => { if (m.isMesh) m.castShadow = false; });
  hand.attach(g);
}

// a cloth bag on a strap: the old man's one possession
function addBag(ch) {
  ch.root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(ch.root);
  const H = Math.max(1.2, box.max.y - box.min.y);
  const cx = (box.min.x + box.max.x) / 2, cz = (box.min.z + box.max.z) / 2;
  const rq = ch.root.getWorldQuaternion(new THREE.Quaternion());
  const side = new THREE.Vector3(1, 0, 0).applyQuaternion(rq).normalize();
  const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(rq).normalize();
  const yaw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(fwd.x, fwd.z));
  const chest = ch.bones.Chest || ch.bones.Spine2 || ch.bones.Spine;
  const BC = ch.__bagCols || {};
  const bagMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(BC.bag ?? '#8c7f68'), roughness: 0.99, metalness: 0.0 });
  const strapMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(BC.strap ?? '#6f6555'), roughness: 0.99, metalness: 0.0 });
  const g = new THREE.Group();
  const bagY = box.min.y + H * 0.455;
  const bagPos = new THREE.Vector3(cx, bagY, cz).addScaledVector(side, 0.185).addScaledVector(fwd, 0.055);
  const bag = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.26, 0.12), bagMat);
  bag.position.copy(bagPos);
  bag.quaternion.copy(yaw);
  g.add(bag);
  // a real strap: shoulder on the far side, down across to the bag at the hip, and the short
  // run back over the shoulder so it does not read as a line painted on the chest
  const shoulderPt = new THREE.Vector3(cx, box.min.y + H * 0.845, cz).addScaledVector(side, -0.075);
  const bagTop = bagPos.clone().add(new THREE.Vector3(0, 0.115, 0)).addScaledVector(side, 0.02);
  const span = bagTop.clone().sub(shoulderPt);
  const strap = new THREE.Mesh(new THREE.BoxGeometry(0.042, span.length(), 0.016), strapMat);
  strap.position.copy(shoulderPt).addScaledVector(span, 0.5).addScaledVector(fwd, 0.055);
  strap.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), span.clone().normalize());
  strap.quaternion.premultiply(yaw);
  g.add(strap);
  const over = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.030, 0.16), strapMat);
  over.position.copy(shoulderPt).addScaledVector(fwd, 0.01);
  over.quaternion.copy(yaw);
  g.add(over);
  g.traverse((m) => { if (m.isMesh) m.castShadow = false; });
  (chest || ch.root).attach(g);
}

let composer = null, grade = null, shafts = [];
const errors = [];
window.__errors = errors;

function buildPost() {
  const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, depthBuffer: true, stencilBuffer: false });
  composer = new EffectComposer(renderer, rt);
  composer.setPixelRatio(1);
  composer.setSize(W, H);
  composer.addPass(new RenderPass(scene, camera));
  // bloom only on genuinely bright things (bulb, rim light, wet specular)
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(W * 0.5, H * 0.5), 0.46, 0.72, 0.86));
  composer.addPass(new OutputPass());
  grade = new GradePass();
  composer.addPass(grade);
}

async function boot() {
  const key = (new URLSearchParams(location.search).get('c') || 'john').toLowerCase();
  const spec = CAST[key] || CAST.john;
  const T = buildTextures();
  await loadRealTextures(T);
  const world = buildWorld(scene, T, renderer);
  buildPost();

  const shop = world.shop;
  const front = new THREE.Vector3(Math.sin(shop.rotation.y), 0, Math.cos(shop.rotation.y)).normalize();
  const lat = new THREE.Vector3(front.z, 0, -front.x);
  const baseX = shop.position.x + front.x * 3.6 + lat.x * 1.1;
  const baseZ = shop.position.z + front.z * 3.6 + lat.z * 1.1;
  const gy = terrainHeight(baseX, baseZ);

  // ---- step 3: real mirrored-camera reflection on the wet ground under him
  const reflector = new Reflector(new THREE.PlaneGeometry(9, 9), {
    textureWidth: 540, textureHeight: 960, color: 0x8a8f8c
  });
  reflector.rotation.x = -Math.PI / 2;
  reflector.position.set(baseX, gy + 0.012, baseZ);
  reflector.material.transparent = true;
  reflector.material.opacity = 0.42;
  reflector.material.depthWrite = false;
  scene.add(reflector);

  // ---- step 5: warm shafts from the shop bulb through the rain
  const shaftMat = new THREE.MeshBasicMaterial({
    color: 0xffb469, transparent: true, opacity: 0.085, blending: THREE.AdditiveBlending,
    depthWrite: false, side: THREE.DoubleSide, fog: false
  });
  for (let i = 0; i < 5; i++) {
    const g = new THREE.PlaneGeometry(0.55 + i * 0.12, 7.5 + i * 0.5);
    const m = new THREE.Mesh(g, shaftMat.clone());
    m.material.opacity = 0.055 - i * 0.007;
    m.position.set(baseX - 2.1 + i * 0.55, gy + 2.6, baseZ - 1.4 + i * 0.35);
    m.rotation.set(0.22, 0.35 + i * 0.1, 0.30);
    scene.add(m);
    shafts.push(m);
  }

  // ---- the character
  const cast = await loadCast('/models/');
  const ch = await (async () => {
    const { loadCharacter } = await import('./cast.js');
    return loadCharacter('/models/' + spec.file);
  })();
  tint(ch, spec.colours);
  for (const re of (spec.hide || [])) {
    for (const [k, m] of Object.entries(ch.materials || {})) if (new RegExp(re, 'i').test(k)) m.visible = false;
  }
  if (spec.map) for (const [k, v] of Object.entries(spec.map)) if (ch.materials[k]) ch.materials[k].color.set(v);
  ch.__mundu = spec.mundu !== false;
  ch.__clothCols = spec.clothCols;
  ch.__bagCols = spec.bagCols;
  if (spec.neckTowel) addNeckTowel(ch);
  if (spec.check) {
    for (const k of (spec.check.materials || [])) {
      const m = ch.materials[k];
      if (!m) continue;
      m.map = checkTex(spec.check.base ?? '#8d8f7a', spec.check.line ?? '#54463a', spec.check.line2 ?? '#3b342c');
      m.color.set('#ffffff');
      m.roughness = 0.94;
      m.needsUpdate = true;
    }
  }
  if (spec.sandals) addSandals(ch);
  if (spec.checkShirt) addCheckShirt(ch, spec.checkShirt);
  if (spec.towel || spec.mundu) addCloth(ch);
  if (spec.glass) addGlass(ch);
  if (spec.cloth) addHandCloth(ch);
  if (spec.bag) addBag(ch);
  pose(ch, spec.pose);
  {
    const head = ch.bones.Head, chestB = ch.bones.Chest, hipsB = ch.bones.Hips;
    const hp = head ? head.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3();
    window.__stats = Object.assign({}, window.__stats || {}, {
      hands: (() => {
        // measured in the character's own frame, so a hand on the wrong side shows up as a sign
        ch.root.updateMatrixWorld(true);
        const bb = new THREE.Box3().setFromObject(ch.root);
        const Hm = Math.max(0.5, bb.max.y - bb.min.y);
        const out = { height: +Hm.toFixed(2) };
        for (const n of ['Hand.L', 'Hand.R']) {
          const b = ch.bones[n] || ch.bones[n.replace(/[^A-Za-z0-9]/g, '')];
          if (!b) { out[n] = null; continue; }
          const p = ch.root.worldToLocal(b.getWorldPosition(new THREE.Vector3()));
          out[n] = { side: +(p.x / Hm).toFixed(2), fwd: +(p.z / Hm).toFixed(2), up: +(p.y / Hm).toFixed(2) };
        }
        return out;
      })(),
      poseDbg: Object.assign({}, window.__poseDbg, { chest: +(chestB ? chestB.rotation.x : -1).toFixed(3), hips: +(hipsB ? hipsB.rotation.x : -1).toFixed(3), headY: +hp.y.toFixed(3), headZ: +hp.z.toFixed(3) })
    });
  }
  if (new URLSearchParams(location.search).get('dbgmat')) {
    // DBGMAT: paint every material a distinct colour so we can name the hat and the gloves
    const PAL = { LightBlue: 0xff0000, Brown: 0x00ff00, Skin: 0x0000ff, Beige: 0xffff00, Brown2: 0xff00ff, Eyebrows: 0x00ffff, Red: 0xff8800, Eye: 0x8800ff };
    for (const [k, m] of Object.entries(ch.materials || {})) {
      const key = Object.keys(PAL).find((p) => k.toLowerCase().includes(p.toLowerCase()));
      if (key && m.color) m.color.setHex(PAL[key]);
    }
  }
  if (spec.face) addFace(ch, spec.face);   // faceless cast by decision: no attached features on these heads
  if (ch.face && ch.face.dbg) window.__faceDbg = ch.face.dbg;
  ch.root.position.set(baseX, gy, baseZ);

  scene.add(ch.root);
  ch.root.updateMatrixWorld(true);

  // ---- camera: chest-up, low angle, three-quarter away, so the shop bulb rims him
  //      instead of lighting his face. This is the presence shot: silhouette first.
  const chest = new THREE.Vector3(baseX, gy + 1.45, baseZ);
  const dist = spec.dist ?? 1;
  const camPos = new THREE.Vector3(
    shop.position.x + front.x * (3.6 + 1.55 * dist) + lat.x * (1.1 + 0.45 * dist),
    gy + 1.26,
    shop.position.z + front.z * (3.6 + 1.55 * dist) + lat.z * (1.1 + 0.45 * dist)
  );
  // turn him away from the lens: about a hundred degrees, so we get shoulder, jaw and
  // the back of the skull against the bulb, with only a sliver of face catching light
  ch.root.rotation.y = Math.atan2(camPos.x - baseX, camPos.z - baseZ) + (spec.turn ?? 1.16);
  camera.position.copy(camPos);
  camera.fov = spec.fov ?? 42;
  camera.updateProjectionMatrix();
  camera.lookAt(chest.x, gy + 1.42, chest.z);
  camera.updateMatrixWorld();

  // ---- heavy backlight: a warm rim from the shop side, and a cool whisper from the lens
  const L = spec.light || {};
  const day = !!spec.day;
  const rim = new THREE.PointLight(day ? 0xcdd7da : 0xffb066, L.rim ?? 13.5, 6.4, 2.0);
  rim.position.set(baseX - front.x * 1.05 + lat.x * 0.30, gy + 1.62, baseZ - front.z * 1.05 + lat.z * 0.30);
  scene.add(rim);
  const kick = new THREE.PointLight(day ? 0xd6dde0 : 0xffd2a0, L.kick ?? 4.4, 2.8, 2.0);
  kick.position.set(baseX + lat.x * 0.85, gy + 1.95, baseZ + lat.z * 0.85);
  scene.add(kick);
  if (spec.side) {
    const sl = new THREE.PointLight(0xffffff, spec.side.intensity ?? 9, 4.2, 2.0);
    sl.position.set(baseX + lat.x * 1.15 - front.x * 0.25, gy + 1.86, baseZ + lat.z * 1.15 - front.z * 0.25);
    scene.add(sl);
  }
  const coolFill = new THREE.DirectionalLight(0x9fb6c8, L.fill ?? 0.42);
  coolFill.position.set(camPos.x - baseX, 2.0, camPos.z - baseZ);
  coolFill.target.position.set(baseX, gy + 1.4, baseZ);
  scene.add(coolFill, coolFill.target);
  renderer.toneMappingExposure = L.exposure ?? 0.98;
  if (day) {
    // flat grey daylight: kill the warm bulb, flatten the air, fill from the sky
    const u = shop.userData || {};
    if (u.lampLight) { u.lampScale = 0.06; u.lampLight.intensity *= 0.06; }
    if (u.innerLight) u.innerLight.intensity *= 0.06;
    if (u.bulb && u.bulb.material) u.bulb.material.color.set('#e2e6e4');
    window.__shaftScale = 0.05;
    for (let i = 0; i < shafts.length; i++) shafts[i].material.opacity *= 0.05;
    if (u.glow && u.glow.material) { u.glow.material.opacity *= 0.12; u.glow.material.color.set('#c9d2d4'); }
    if (u.bulb && u.bulb.material) u.bulb.material.color.set('#dfe4e2');
    const hemi = scene.children.find((o) => o.isHemisphereLight);
    if (hemi) { hemi.intensity = 1.8; hemi.color.set('#dfe8ea'); hemi.groundColor.set('#4a5250'); }
    if (scene.fog) scene.fog.color.set('#b4bfc1');
    if (grade) { grade.material.uniforms.uSat.value = spec.gradeSat ?? 0.55; grade.material.uniforms.uCool.value = spec.gradeCool ?? 0.5; }
    coolFill.intensity = (L.fill ?? 0.42);
  }

  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  world.update(0.6, camera);
  composer.render(0.016);
  window.__cast = key;
  window.__stats = Object.assign({}, window.__stats || {}, { face: window.__faceDbg });
  window.__renderFrame = (t) => {
    const ss = window.__shaftScale ?? 1;
    for (let i = 0; i < shafts.length; i++) shafts[i].material.opacity = (0.055 - i * 0.007) * (0.85 + 0.15 * Math.sin(t * 0.9 + i)) * ss;
    world.update(t, camera);
    if (grade) grade.material.uniforms.uTime.value = t;
    composer.render(0.016);
    return true;
  };
  window.__ready = true;
}

boot().catch((e) => { errors.push(String(e && e.stack || e)); window.__errors = errors; });
