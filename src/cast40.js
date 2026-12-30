// The named cast of "ഒരു ചായക്കടയും ഒരു നാടും".
// Every person is one body off the same rig, told apart by build, age, colour and posture,
// because the film keeps them in the same clothes through all 35 shots.
import { loadCharacter, tint, pose, addFace } from './cast3d.js';
import * as THREE from 'three';

// These packs name their materials by colour, not by garment, so tinting by name paints a man
// one flat colour. This dresses him by where each mesh sits on the body instead: the material
// that covers the chest is the shirt, the one at the hips and below is the mundu or trousers,
// the one at the ankles is the shoe. Skin, hair and brows are named, so they are direct.
export function dress(ch, look) {
  ch.root.updateMatrixWorld(true);
  const box = new THREE.Box3();
  const setCol = (m, c) => { if (m && c && m.color) m.color.set(c); };
  for (const name of Object.keys(ch.materials)) {
    const m = ch.materials[name];
    if (/^skin/i.test(name)) { setCol(m, name === 'Skin_Darker' ? look.skinShade || look.skin : look.skin); continue; }
    if (/^eyebrow|^moustache/i.test(name)) { setCol(m, look.brow || look.hair); continue; }
    if (/^hair/i.test(name)) { setCol(m, look.hair); continue; }
    if (/^eye/i.test(name)) continue;
    if (/^white$/i.test(name) && look.collar) { setCol(m, look.collar); continue; }
  }
  // garments: classify every other mesh by the height of its own bounds
  const meshes = [];
  ch.root.traverse((o) => { if ((o.isMesh || o.isSkinnedMesh) && o.material) meshes.push(o); });
  for (const o of meshes) {
    const nm = o.material.name || '';
    if (/^skin|^hair|^eyebrow|^moustache|^eye|^earring|^visor/i.test(nm)) continue;
    box.setFromObject(o);
    const cy = (box.min.y + box.max.y) / 2;
    const top = box.max.y;
    // anything above the jaw that is not skin, eye, brow or mouth is hair or headwear: paint it
    // as hair, never as cloth. The Farmer's hair is a colour-named material, so the chest rule
    // was painting it the shirt colour and it read as a white cap.
    if (box.min.y > 1.45 && !/^skin|^eye|^eyebrow|^moustache|^red/i.test(nm)) { setCol(o.material, look.hair); continue; }
    // a hat sits entirely above the jaw line and is not one of the face materials
    if (box.min.y > 1.52 && !/^skin|^eye|^eyebrow|^hair|^moustache|^red/i.test(nm)) { o.visible = false; continue; }
    if (look.shoe && top < 0.22) setCol(o.material, look.shoe);
    else if (look.trousers && cy < 0.92) setCol(o.material, look.trousers);
    else if (look.shirt && cy >= 0.92) setCol(o.material, look.shirt);
    else if (look.trousers) setCol(o.material, look.trousers);
  }
}

const FILE = {
  Farmer: 'modular_men_Farmer.glb',
  Suit: 'modular_men_Suit.glb',
  Casual2: 'modular_men_Casual2.glb',
  Punk: 'modular_men_Punk.glb',
  Adventurer: 'modular_men_Adventurer.glb',
  Worker: 'modular_men_Worker.glb',
};

// skin: warm dark south-Indian tones; hair goes grey for the two old men.
export const CHAR40 = {
  soman: { file: 'Adventurer', scale: 0.96, skin: '#7d5238', hair: '#cfc9bd',
    shirt: '#e6e1d2', trousers: '#e2dccb', shoe: '#4a4038',
    base: { armL: 82, armR: 82, elbowL: 8, elbowR: 8, chest: -3, neck: 3, headScale: 1.14 } },

  babu: { file: 'Casual2', scale: 1.0, skin: '#744a2e', hair: '#1e150e',
    shirt: '#dcdcd2', trousers: '#8d7a52', shoe: '#3a3128',
    base: { armL: 80, armR: 80, elbowL: 10, elbowR: 10, chest: 1, headScale: 1.13 } },

  kunhappu: { file: 'Casual2', scale: 0.92, skin: '#66412a', hair: '#c8c1b4', brow: '#a89f92',
    shirt: '#9c8f74', trousers: '#7a6a4c', shoe: '#33291f',
    base: { armL: 76, armR: 76, elbowL: 14, elbowR: 14, chest: -9, hipsPitch: 4, neck: 7, headScale: 1.12 } },

  dasan: { file: 'Casual2', scale: 1.02, skin: '#734a30', hair: '#241a12',
    shirt: '#8a9a94', trousers: '#d8d2bf', shoe: '#3d342b',
    base: { armL: 80, armR: 80, elbowL: 9, elbowR: 9, chest: 0, headScale: 1.13 } },

  philip: { file: 'Suit', scale: 1.0, skin: '#8a5b3a', hair: '#1c140e', collar: '#e4dfd2',
    shirt: '#2a3038', trousers: '#242a31', shoe: '#141416',
    base: { armL: 79, armR: 79, elbowL: 12, elbowR: 12, chest: 2, headScale: 1.13 } },

  john: { file: 'Suit', scale: 1.04, skin: '#744a2e', hair: '#140e08', collar: '#ded8ca',
    shirt: '#15171a', trousers: '#121417', shoe: '#0e0f11',
    base: { armL: 78, armR: 78, elbowL: 10, elbowR: 10, chest: 3, headScale: 1.14 } },

  suni: { file: 'Punk', scale: 1.05, skin: '#7d5334', hair: '#1a1209',
    shirt: '#3b3b40', trousers: '#2f2f36', shoe: '#1a1a1c',
    base: { armL: 74, armR: 74, elbowL: 16, elbowR: 16, chest: 4, headScale: 1.14 } },

  mani: { file: 'Punk', scale: 1.0, skin: '#6f472c', hair: '#241a10',
    shirt: '#4a4a42', trousers: '#3a3a34', shoe: '#211c17',
    base: { armL: 80, armR: 80, elbowL: 10, elbowR: 10, chest: 1, headScale: 1.13 } },

  varkey: { file: 'Casual2', scale: 0.98, skin: '#66412a', hair: '#a9a196', brow: '#8f887e',
    shirt: '#8e8c82', trousers: '#4b4941', shoe: '#2e2823',
    base: { armL: 80, armR: 80, elbowL: 12, elbowR: 12, chest: -2, headScale: 1.12 } },

  babu_young: { file: 'Casual2', scale: 0.99, skin: '#7d5238', hair: '#241a10',
    shirt: '#dcdcd2', trousers: '#8d7a52', shoe: '#3a3128',
    base: { armL: 80, armR: 80, elbowL: 9, elbowR: 9, chest: 2, headScale: 1.14 } },
};

const cache = new Map();

export async function getChar(name, base = 'models/') {
  const spec = CHAR40[name];
  if (!spec) throw new Error('no such character: ' + name);
  if (cache.has(name)) return cache.get(name);
  const ch = await loadCharacter(base + FILE[spec.file]);
  ch.name = name;
  ch.spec = spec;
  ch.root.scale.multiplyScalar(spec.scale);
  pose(ch, spec.base);
  dress(ch, spec);
  // The packs already model eyes, brows and a mouth ('Eye', 'Eyebrows', 'Red'), so the extra
  // face geometry sat on top of them and floated above the head. The model's own face is used.
  ch.__base = { ...spec.base };
  cache.set(name, ch);
  return ch;
}

// Put a character in the scene at a ground position, facing a yaw in degrees.
export function place(ch, x, z, yawDeg, scene, y) {
  ch.root.position.set(x, y ?? ch.__groundY ?? 0, z);
  ch.root.rotation.y = THREE.MathUtils.degToRad(yawDeg);
  if (scene && !ch.root.parent) scene.add(ch.root);
  return ch;
}