import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { buildTextures, loadRealTextures } from './tex.js';
import { buildWorld, terrainHeight, ROAD } from './world.js';
import { loadCast, pose, tint } from './cast.js';

const W = 1080, H = 1920;
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false });
renderer.setPixelRatio(1);
renderer.setSize(W, H, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, W / H, 0.1, 800);

const GRADE = {
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uRes: { value: new THREE.Vector2(W, H) }, uVig: { value: 0.42 }, uGrain: { value: 0.030 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uTime, uVig, uGrain; uniform vec2 uRes;
    varying vec2 vUv;
    void main(){
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      vec2 d = vUv - 0.5;
      float vig = smoothstep(0.92, 0.18, length(d * vec2(1.02, 0.92)));
      c *= mix(1.0 - uVig, 1.0, vig);
      float l = dot(c, vec3(0.299, 0.587, 0.114));
      c = mix(c, c * vec3(0.93, 1.0, 1.07), (1.0 - l) * 0.30);
      c = mix(c, c * vec3(1.045, 1.0, 0.955), l * 0.22);
      float g = fract(sin(dot(vUv * uRes + uTime * 31.0, vec2(12.9898, 78.233))) * 43758.5453);
      c += (g - 0.5) * uGrain;
      gl_FragColor = vec4(c, 1.0);
    }`
};
class GradePass extends Pass {
  constructor() {
    super();
    this.material = new THREE.ShaderMaterial({ uniforms: THREE.UniformsUtils.clone(GRADE.uniforms), vertexShader: GRADE.vertexShader, fragmentShader: GRADE.fragmentShader, depthTest: false, depthWrite: false });
    this.fsQuad = new FullScreenQuad(this.material);
  }
  render(renderer, writeBuffer, readBuffer) {
    this.material.uniforms.tDiffuse.value = readBuffer.texture;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.fsQuad.render(renderer);
  }
}

let world = null, composer = null;
const errors = [];
window.__errors = errors;

function buildPost() {
  const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, depthBuffer: true, stencilBuffer: false });
  composer = new EffectComposer(renderer, rt);
  composer.setPixelRatio(1); composer.setSize(W, H);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(W * 0.5, H * 0.5), 0.50, 0.75, 0.80));
  composer.addPass(new OutputPass());
  composer.addPass(new GradePass());
}

async function boot() {
  const T = buildTextures();
  await loadRealTextures(T);
  world = buildWorld(scene, T, renderer);
  buildPost();

  const cast = await loadCast('/models/');
  const shop = world.shop;
  const rows = [
    ['babu', -1.1, 0.0, { skin: '#8a5b3a', hair: '#1d1512', cloth: '#e8e2d4' }],
    ['john', 0.0, 0.55, { skin: '#8f6242', hair: '#0e0c0b', cloth: '#14161a' }],
    ['oldman', 1.05, -0.15, { skin: '#7d5236', hair: '#c9c4bb', cloth: '#d9d3c2' }],
    ['goon1', 2.1, -0.5, { skin: '#8a5b3a', hair: '#141110', cloth: '#3a2f28' }],
    ['goon3', 3.05, 0.2, { skin: '#8a5b3a', hair: '#100e0d', cloth: '#4a3a2c' }],
    ['villager', 4.1, -0.1, { skin: '#8f6242', hair: '#241a14', cloth: '#cfc7b4' }],
    ['woman', 5.15, 0.15, { skin: '#8a5b3a', hair: '#161010', cloth: '#b4462f' }]
  ];
  const baseX = shop.position.x + 4.6, baseZ = shop.position.z + 5.4;
  const dirX = Math.cos(shop.rotation.y), dirZ = -Math.sin(shop.rotation.y);
  for (const [key, off, zoff, colours] of rows) {
    const ch = cast[key];
    const x = baseX + dirX * off;
    const z = baseZ + dirZ * off + zoff;
    ch.root.position.set(x, terrainHeight(x, z), z);
    ch.root.rotation.y = shop.rotation.y + (Math.random() - 0.5) * 0.12;
    tint(ch, colours);
    pose(ch, {});
    scene.add(ch.root);
  }
  // cast lineup camera: close, eye level, looking across the row
  camera.position.set(baseX - 0.4, terrainHeight(baseX, baseZ) + 1.72, baseZ + 10.6);
  camera.lookAt(baseX + 1.9, 1.00, baseZ + 1.0);
  camera.updateMatrixWorld();

  renderer.render(scene, camera);
  composer.render(0.016);
  window.__castKeys = Object.keys(cast);
  window.__ready = true;
}

boot().catch((e) => { errors.push(String(e && e.stack || e)); window.__errors = errors; });
