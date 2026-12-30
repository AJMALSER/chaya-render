// Studio test for the procedural body: neutral ground, low warm sun, fog, three characters at
// a fixed distance, so proportions and materials can be judged without a set in the way.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { loadCharacter, pose } from './cast3d.js';
import { register, captureBase, animateAll } from './anim.js';

const W = 1080, H = 1920;
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#8d9aa4');
scene.fog = new THREE.Fog('#8d9aa4', 8, 34);

const camera = new THREE.PerspectiveCamera(30, W / H, 0.1, 200);
camera.position.set(0.6, 1.35, 6.2);
camera.lookAt(0, 0.95, 0);

// ground: warm, matte, a little variation
const g = new THREE.Mesh(new THREE.CircleGeometry(40, 48),
  new THREE.MeshStandardMaterial({ color: '#6b5a3a', roughness: 0.95, metalness: 0 }));
g.rotation.x = -Math.PI / 2; g.receiveShadow = true; scene.add(g);

// low sun, long shadows
const sun = new THREE.DirectionalLight('#ffd9a8', 3.2);
sun.position.set(-7, 3.2, 5);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -9; sun.shadow.camera.right = 9;
sun.shadow.camera.top = 9; sun.shadow.camera.bottom = -9;
sun.shadow.bias = -0.0008;
scene.add(sun);
scene.add(new THREE.HemisphereLight('#b9cbd8', '#4a3d28', 0.75));

const LOOKS = [
  { cloth: '#c9c2b2', cloth2: '#8a7a5c', trousers: '#5a4c3a', hair: '#241a12', skin: '#7a5236', build: 1.06, mundu: true, vest: true },
  { cloth: '#2b2b30', cloth2: '#d8d2c4', trousers: '#2b2b30', hair: '#1d1610', skin: '#8a5b3a', build: 1.04 },
  { cloth: '#b9c3cb', cloth2: '#6b6f74', trousers: '#8f8a7c', hair: '#9a938a', skin: '#7d5a3e', build: 0.98 },
];
const FILES = ['/models/modular_men_Farmer.glb', '/models/modular_men_Suit.glb', '/models/modular_men_Worker.glb'];
const chars = [];
(async () => {
  for (let i = 0; i < FILES.length; i++) {
    const ch = await loadCharacter(FILES[i]);
    ch.root.position.set((i - 1) * 0.95, 0, 0);
    ch.root.rotation.y = (i - 1) * -0.22;
    pose(ch, { armL: 78, armR: 78, elbowL: 6, elbowR: 6, chest: 2 });
    scene.add(ch.root);
    chars.push(ch);
  }
  window.__ready = true;
})();

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new OutputPass());

window.__ready = true;
window.__renderFrame = (t) => {
  animateAll(t, () => ({ talk: 0, walk: 0 }));
  composer.render(0.016);
  return true;
};
