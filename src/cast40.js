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
  if (look.keepTextures) {
    // a textured human: keep its face, hair and clothes, only matte the cloth so the bulb
    // does not blow it out, and show or hide the beard and headwear this role wants
    for (const [nm, m] of Object.entries(ch.materials || {})) {
      if (!m) continue;
      if (/beard|headwear/i.test(nm)) { m.visible = look[nm.toLowerCase().includes('beard') ? 'beard' : 'hat'] !== false; }
      if (m.isMeshStandardMaterial) { m.roughness = Math.max(0.7, m.roughness ?? 0.8); m.metalness = 0; m.envMapIntensity = 0.3; }
      // the RPM outfit is textured; a colour multiply is enough to move it from a wedding
      // suit to a tea-shop shirt and mundu without losing the cloth detail
      // the RPM outfit is one baked texture with a bow tie and a rose in it: tinting cannot
      // remove them, so the garment maps are dropped and the cloth is a flat colour
      if (/outfit_top/i.test(nm) && look.shirt) { m.map = null; m.color.set(look.shirt); m.needsUpdate = true; }
      else if (/outfit_bottom/i.test(nm) && look.trousers) { m.map = null; m.color.set(look.trousers); m.needsUpdate = true; }
      else if (/outfit_footwear/i.test(nm) && look.shoe) { m.map = null; m.color.set(look.shoe); m.needsUpdate = true; }
      else if (/outfit_top|outfit_bottom|outfit_footwear/i.test(nm)) { m.map = null; m.color.set('#8a7f6c'); m.needsUpdate = true; }
    }
    ch.root.traverse((o) => { if (o.isMesh && /beard/i.test(o.name)) o.visible = look.beard !== false; if (o.isMesh && /headwear/i.test(o.name)) o.visible = look.hat === true; });
  }

  // ---- hair: the RPM head is bald without its cowboy hat, so the hair is built from the head
  // mesh itself: a clone pushed out along the skull normals, with the triangles below the
  // hairline dropped. Because it is the head's own topology it follows the temples and the nape.
  if (look.hairShell && !window.__noHair) {
    let headMesh = null;
    ch.root.traverse((o) => { if (!headMesh && /wolf3d_head$/i.test(o.name || '')) headMesh = o; });
    if (headMesh && headMesh.geometry) {
      const g = headMesh.geometry.clone();
      const pos = g.attributes.position, nor = g.attributes.normal;
      if (nor) for (let i = 0; i < pos.count; i++) {
        pos.setXYZ(i, pos.getX(i) + nor.getX(i) * 0.011, pos.getY(i) + nor.getY(i) * 0.011, pos.getZ(i) + nor.getZ(i) * 0.011);
      }
      g.computeBoundingBox();
      const bb = g.boundingBox, h = bb.max.y - bb.min.y;
      const idx = g.index ? Array.from(g.index.array) : null;
      if (idx) {
        const keep = [];
        for (let t = 0; t < idx.length; t += 3) {
          const a = idx[t], b = idx[t + 1], c = idx[t + 2];
          const cy = (pos.getY(a) + pos.getY(b) + pos.getY(c)) / 3;
          const cz = (pos.getZ(a) + pos.getZ(b) + pos.getZ(c)) / 3;
          const cx = (pos.getX(a) + pos.getX(b) + pos.getX(c)) / 3;
          const yn = (cy - bb.min.y) / h;
          // hairline: high across the forehead, lower at the temples and the nape
          const front = Math.max(0, cz) / Math.max(1e-4, bb.max.z);
          const side = Math.min(1, Math.abs(cx) / Math.max(1e-4, Math.max(Math.abs(bb.max.x), Math.abs(bb.min.x))));
          const line = 0.78 + 0.04 * front - 0.16 * side - 0.30 * Math.max(0, -cz) / Math.max(1e-4, -bb.min.z);
          if (yn > line) keep.push(a, b, c);
        }
        g.setIndex(keep);
      }
      const hairMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(look.hair || '#241a12'), roughness: 1.0, metalness: 0, envMapIntensity: 0, side: THREE.DoubleSide, depthWrite: true });
      // a fresh SkinnedMesh bound to the same skeleton: cloning a skinned mesh keeps the
      // original material alive and the shell came out skin-coloured
      const hairMesh = headMesh.isSkinnedMesh
        ? new THREE.SkinnedMesh(g, hairMat)
        : new THREE.Mesh(g, hairMat);
      if (headMesh.isSkinnedMesh) {
        hairMesh.bindMode = headMesh.bindMode;
        hairMesh.bind(headMesh.skeleton, headMesh.bindMatrix);
      }
      hairMesh.position.copy(headMesh.position);
      hairMesh.quaternion.copy(headMesh.quaternion);
      hairMesh.scale.copy(headMesh.scale);
      hairMesh.frustumCulled = false;
      hairMesh.castShadow = false;
      hairMesh.material.side = THREE.DoubleSide;
      hairMesh.material.map = null;
      hairMesh.material.needsUpdate = true;
      headMesh.parent.add(hairMesh);
      (window.__hairDbg = window.__hairDbg || []).push({ who: ch.name, found: !!headMesh, tris: g.index ? g.index.count / 3 : -1,
        color: hairMat.color.getHexString(), map: !!hairMat.map, visible: hairMesh.visible,
        parent: hairMesh.parent && hairMesh.parent.name, pos: hairMesh.position.toArray(),
        isSkinned: !!hairMesh.isSkinnedMesh, side: hairMesh.material.side, inScene: !!hairMesh.parent });
    }
  }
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
    // the packs' eyes are dark bars and their brows float: addFace() builds both properly
    if (/^hair|^eyebrow|^moustache|^eye/i.test(nm)) { o.visible = false; continue; }
    if (/^skin|^earring|^visor/i.test(nm)) continue;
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
    // cloth is matte: no specular lobe, no environment sheen, so the bulb cannot blow it out
    if (o.material.isMeshStandardMaterial) {
      o.material.roughness = 1.0; o.material.metalness = 0.0;
      o.material.envMapIntensity = 0.0; o.material.flatShading = true;
      o.material.needsUpdate = true;
    }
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
    shirt: '#cfc9b8', trousers: '#d8d2c0', shoe: '#4a4038',
    base: { armL: 82, armR: 82, elbowL: 8, elbowR: 8, chest: -3, neck: 3, headScale: 1.14 } },

  babu: { file: 'Casual2', scale: 1.0, skin: '#744a2e', hair: '#241a12',
    shirt: '#c3b9a4', trousers: '#8d7a52', shoe: '#3a3128',
    base: { armL: 80, armR: 80, elbowL: 10, elbowR: 10, chest: 1, headScale: 1.13 } },

  kunhappu: { file: 'Casual2', scale: 0.92, skin: '#66412a', hair: '#c8c1b4', brow: '#a89f92',
    shirt: '#6f6552', trousers: '#5d5140', shoe: '#33291f',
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

const RPM = { file: 'readyplayer.me', keepTextures: true, hairShell: true, scale: 1.0,
  base: { armL: 78, armR: 78, elbowL: 12, elbowR: 12, chest: 1, headScale: 1.0 } };

export async function getChar(name, base = 'models/') {
  if (window.__rpm) {
    const spec = Object.assign({}, RPM, CHAR40[name] || {});
    const ch = await loadCharacter(base + 'readyplayer.me.glb');
    ch.name = name; ch.spec = spec;
    ch.root.scale.multiplyScalar(spec.scale || 1);
    dress(ch, spec);
    ch.__base = { ...spec.base };
    return ch;
  }
  const spec = CHAR40[name];
  if (!spec) throw new Error('no such character: ' + name);
  if (!window.__rpm && cache.has(name)) return cache.get(name);
  const ch = await loadCharacter(base + FILE[spec.file]);
  ch.name = name;
  ch.spec = spec;
  ch.root.scale.multiplyScalar(spec.scale);
  pose(ch, spec.base);
  dress(ch, spec);
  // The packs' own face is a pair of detached brow bars and a mouth that never reads at phone
  // distance, and their hair is a spiked helmet. addFace() raycasts every feature onto the real
  // skull surface, so the mouth and brows sit on the face; a flat-shaded cap gives the hair
  // volume and a hairline. The packs' versions are hidden in dress().
  const face = addFace(ch, { faceY: 0.104, iris: 0x2a1a10, blink: 0.22 });
  if (face) {
    const d = face.dbg;
    const hairCol = new THREE.Color(spec.hair);
    const hairMat = new THREE.MeshStandardMaterial({ color: hairCol, roughness: 1.0, metalness: 0, flatShading: true, envMapIntensity: 0 });
    const hairUnder = new THREE.MeshStandardMaterial({ color: hairCol.clone().multiplyScalar(0.62), roughness: 1.0, metalness: 0, flatShading: true, envMapIntensity: 0 });
    // a bowl cut, not a beret: the rim of the dome lands on the forehead so the hairline reads,
    // and the sides come down past the temples the way a Malayali man's hair sits
    const hh = d.hh || 0.24, ry = hh * 0.27;
    const cap = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.60), hairMat);
    cap.scale.set((d.hw || 0.085) * 1.10, ry, (d.depth || 0.20) * 0.66);
    cap.position.set(d.C[0], d.C[1] + 0.044 + Math.cos(Math.PI * 0.60) * ry * -1, d.C[2] - 0.008);
    cap.castShadow = false;
    // break the perfect dome: nudge every vertex a few millimetres, deterministically
    const pa = cap.geometry.attributes.position;
    for (let i = 0; i < pa.count; i++) {
      const k = Math.sin(i * 12.9898) * 43758.5453, j = k - Math.floor(k);
      pa.setXYZ(i, pa.getX(i) * (0.97 + j * 0.07), pa.getY(i) * (0.97 + (1 - j) * 0.06), pa.getZ(i) * (0.97 + j * 0.06));
    }
    pa.needsUpdate = true; cap.geometry.computeVertexNormals();
    // the darker under-layer sits a hair outside the cap and reads along the hairline
    const under = new THREE.Mesh(cap.geometry, hairUnder);
    under.scale.copy(cap.scale).multiplyScalar(1.02);
    under.position.copy(cap.position);
    under.position.y -= 0.006;
    under.position.z -= 0.020;   // only the back and sides show, so the front hairline stays clean
    under.castShadow = false;
    face.group.add(under);
    face.group.add(cap);
  }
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