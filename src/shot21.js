// Shot 21 — മൂന്നുപേർ V shape-ൽ. കടക്കാർ തല താഴ്ത്തുന്നു.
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



// ---- Shot 21 — three of them in a V, the shop folk lower their heads.
const s21 = {};

async function buildShot21(T) {
  const shop = world.shop;
  shop.userData.lampScale = 0.55;
  const sp = shop.position;
  const fwd = new THREE.Vector3(Math.sin(shop.rotation.y), 0, Math.cos(shop.rotation.y)).normalize();
  const lat = new THREE.Vector3(fwd.z, 0, -fwd.x).normalize();
  s21.fwd = fwd; s21.lat = lat; s21.shop = shop;

  const camD = 12.6;
  const cpos = new THREE.Vector3(sp.x + fwd.x * camD, 0, sp.z + fwd.z * camD);
  cpos.y = terrainHeight(cpos.x, cpos.z) + 1.74;
  s21.cam0 = cpos;
  const aim = new THREE.Vector3(sp.x + fwd.x * 1.6, sp.y + 1.55, sp.z + fwd.z * 1.6);
  s21.aim = aim;

  const thugTint = [
    { skin: '#6f4a2f', hair: '#0e0c0b', cloth: '#14171a', cloth2: '#0d1012', trousers: '#191d21' },
    { skin: '#7d5334', hair: '#100d0c', cloth: '#20242a', cloth2: '#15181c', trousers: '#22262b' },
    { skin: '#68452c', hair: '#0b0a0a', cloth: '#181c20', cloth2: '#0f1214', trousers: '#1c2024' }
  ];
  s21.men = [];
  const specs = [
    { model: '/models/modular_men_Punk.glb', off: 0.0, d: 5.2 },
    { model: '/models/modular_men_Casual2.glb', off: -1.05, d: 6.1 },
    { model: '/models/modular_men_Casual2.glb', off: 1.05, d: 6.3 }
  ];
  for (let i = 0; i < 3; i++) {
    const ch = await loadCharacter(specs[i].model);
    tint(ch, thugTint[i]);
    pose(ch, { armL: 76, armR: 74, elbowL: 10, elbowR: 12, chest: 4, headPitch: 6 });
    const d = specs[i].d;
    const p = new THREE.Vector3(sp.x + fwd.x * d + lat.x * specs[i].off, 0, sp.z + fwd.z * d + lat.z * specs[i].off);
    p.y = terrainHeight(p.x, p.z);
    ch.root.position.copy(p);
    ch.root.rotation.y = Math.atan2(-fwd.x, -fwd.z);
    scene.add(ch.root);
    s21.men.push({ ch, off: specs[i].off, d, phase: i * 1.7 });
  }

  const counter = shop.localToWorld(new THREE.Vector3(0.05, 0.0, -1.30));
  s21.folk = [];
  const folkSpecs = [
    { model: '/models/modular_men_Worker.glb', tint: { skin: '#7a5236', hair: '#141210', cloth: '#d8d3c4', cloth2: '#b9b3a4', trousers: '#8d8778' }, r: -0.35 },
    { model: '/models/modular_men_Casual2.glb', tint: { skin: '#6a4830', hair: '#cfccc2', cloth: '#c9cbca', cloth2: '#9aa0a2', trousers: '#e2dccb' }, r: 0.55 }
  ];
  for (let i = 0; i < 2; i++) {
    const ch = await loadCharacter(folkSpecs[i].model);
    tint(ch, folkSpecs[i].tint);
    pose(ch, { armL: 70, armR: 72, elbowL: 26, elbowR: 22, chest: 8, headPitch: 10 });
    const p = new THREE.Vector3(counter.x + fwd.x * 0.55 + lat.x * folkSpecs[i].r, 0, counter.z + fwd.z * 0.55 + lat.z * folkSpecs[i].r);
    p.y = terrainHeight(p.x, p.z);
    ch.root.position.copy(p);
    ch.root.rotation.y = Math.atan2(fwd.x, fwd.z) + Math.PI + (i ? 0.15 : -0.1);
    scene.add(ch.root);
    s21.folk.push({ ch, head: ch.bones['Head'] || ch.bones['Head'.replace(/[^A-Za-z0-9]/g, '')] });
  }
  window.__s21 = s21;
  return s21;
}

function updateShot(t) {
  const s21 = window.__s21;
  const DUR = window.__DUR || 3.2;
  const u = Math.min(1, t / DUR);

  s21.men.forEach((m) => {
    const step = Math.min(1, u * 1.15);
    const dd = m.d - 1.05 * step;
    const p = new THREE.Vector3(
      s21.shop.position.x + s21.fwd.x * dd + s21.lat.x * m.off,
      0,
      s21.shop.position.z + s21.fwd.z * dd + s21.lat.z * m.off
    );
    p.y = terrainHeight(p.x, p.z) + 0.022 * Math.abs(Math.sin(t * 4.6 + m.phase));
    m.ch.root.position.copy(p);
    m.ch.root.rotation.z = 0.018 * Math.sin(t * 4.6 + m.phase);
  });

  const down = Math.max(0, Math.min(1, (t - 1.5) / 1.2));
  s21.folk.forEach((f) => {
    if (f.head) f.head.rotation.x = 0.55 * down;
    f.ch.root.rotation.x = 0.06 * down;
  });

  camera.position.copy(s21.cam0);
  camera.position.y += 0.012 * Math.sin(t * 1.7);
  camera.position.x += 0.05 * (u - 0.5);
  camera.lookAt(s21.aim.x, s21.aim.y + 0.02 * Math.sin(t * 1.1), s21.aim.z);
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
  await buildShot21(T);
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
