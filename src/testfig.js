import * as THREE from 'three';
import { loadCharacter, pose, tint, reach } from './cast.js';

const W = 1080, H = 1920;
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene();
scene.background = new THREE.Color('#2a2a2e');
const camera = new THREE.PerspectiveCamera(30, W / H, 0.05, 100);
camera.position.set(0, 1.0, 9.6); camera.lookAt(0, 1.0, 0);
const key = new THREE.DirectionalLight(0xffe2bb, 2.4); key.position.set(-2.5, 3.2, 4); scene.add(key);
scene.add(new THREE.HemisphereLight(0xbfd6e8, 0x3a2a1e, 1.1));
const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.MeshStandardMaterial({ color: '#4a4a4e', roughness: 0.9 }));
floor.rotation.x = -Math.PI / 2; scene.add(floor);

window.__errors = [];
const chars = [];
async function boot() {
  const specs = [
    { url: '/models/modular_men_Farmer.glb', x: -1.05, ry: 0, cols: { skin: '#8a5b3a', hair: '#241a12', cloth: '#6f6355', cloth2: '#b9ac93', trousers: '#e6ddc4' }, p: {} },
    { url: '/models/modular_men_Suit.glb', x: -0.35, ry: -0.9, cols: { skin: '#6d4a33', hair: '#141210', cloth: '#101114', cloth2: '#0c0d0f', trousers: '#141519' }, p: { weight: 0.7, headYaw: 18 } },
    { url: '/models/modular_men_Casual2.glb', x: 0.35, ry: -1.5, cols: { skin: '#6a4830', hair: '#cfccc2', cloth: '#c9cbca', cloth2: '#9aa0a2', trousers: '#e2dccb' }, p: { chest: 10, headPitch: 12, handR: 'grip' } },
    { url: '/models/modular_men_Punk.glb', x: 1.05, ry: 2.9, cols: { skin: '#6f4a2f', hair: '#0e0c0b', cloth: '#3a4a3a', cloth2: '#0d1012', trousers: '#191d21' }, p: { handL: 'point', armL: 30, elbowL: 40 } },
  ];
  for (const s of specs) {
    const ch = await loadCharacter(s.url);
    tint(ch, s.cols);
    pose(ch, Object.assign({ armL: 82, armR: 78, elbowL: 10, elbowR: 14 }, s.p));
    ch.root.position.set(s.x, 0, 0);
    ch.root.rotation.y = s.ry;
    scene.add(ch.root);
    ch.root.updateMatrixWorld(true);
    chars.push(ch);
  }
  window.__ready = true;
}
window.__renderFrame = (t) => {
  window.__curT = t;
  chars.forEach((c, i) => { c.P.smile = Math.sin(t + i); });
  renderer.render(scene, camera);
};
boot().catch((e) => { window.__errors.push(String(e.stack || e)); window.__ready = true; });
