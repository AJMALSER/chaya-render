// The named cast of "ഒരു ചായക്കടയും ഒരു നാടും".
// Every person is one body off the same rig, told apart by build, age, colour and posture,
// because the film keeps them in the same clothes through all 35 shots.
import { loadCharacter, tint, pose, addFace } from './cast3d.js';
import { buildChibi, CHIBI_CAST } from './chibi.js';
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
      const isTop = /top|shirt|jacket/i.test(nm), isBottom = /bottom|trouser|pant/i.test(nm), isShoe = /footwear|shoe/i.test(nm);
      if (isTop || isBottom || isShoe) {
        // the RPM garments carry an emissive term that lifts them to white whatever the light
        if (m.emissive) m.emissive.setRGB(0, 0, 0);
        m.emissiveMap = null; m.emissiveIntensity = 0;
        if ('sheen' in m) m.sheen = 0;
        if ('specularIntensity' in m) m.specularIntensity = 0;
        m.roughness = 1.0; m.metalness = 0.0;
      }
      if (isTop) { m.map = null; m.color.set(look.shirt || '#d8d0bc'); m.needsUpdate = true; }
      else if (isBottom) { m.map = null; m.color.set(look.trousers || '#e6e0d2'); m.needsUpdate = true; }
      else if (isShoe) { m.map = null; m.color.set(look.shoe || '#3a3128'); m.needsUpdate = true; }
    }
    ch.root.traverse((o) => {
      if (!o.isMesh) return;
      if (/beard/i.test(o.name)) o.visible = look.beard !== false;
      if (/headwear/i.test(o.name)) o.visible = look.hat === true;
      // replace the garment material outright: editing the captured material left the mesh
      // drawing with a second one, which is why the shirt stayed white through every tint
      const flat = (c) => new THREE.MeshStandardMaterial({ color: new THREE.Color(c), roughness: 1.0, metalness: 0.0, envMapIntensity: 0.15, side: THREE.FrontSide });
      if (/outfit_top/i.test(o.name)) o.material = flat(look.shirt || '#d8d0bc');
      else if (/outfit_bottom/i.test(o.name)) o.material = flat(look.trousers || '#e6e0d2');
      else if (/outfit_footwear/i.test(o.name)) o.material = flat(look.shoe || '#3a3128');
    });
    (window.__dressDbg = window.__dressDbg || []).push({ who: ch.name, mats: Object.keys(ch.materials || {}).map((k) => k + '=' + ((ch.materials[k] && ch.materials[k].color && ch.materials[k].color.getHexString()) || '?') + (ch.materials[k] && ch.materials[k].map ? '+map' : '')) });
  }

  // ---- strip the RPM outfit's accessories: the bow tie and the rose are separate islands of
  // geometry inside Wolf3D_Outfit_Top, so they are found as small connected components and
  // dropped, leaving a plain shirt that can be tinted for any role.
  if (look.stripAccessories) {
    let top = null;
    ch.root.traverse((o) => { if (!top && /outfit_top/i.test(o.name || '')) top = o; });
    if (top && top.geometry && top.geometry.index) {
      const g = top.geometry, pos = g.attributes.position, idx = g.index.array;
      const n = pos.count;
      const parent = new Int32Array(n);
      for (let i = 0; i < n; i++) parent[i] = i;
      const find = (x) => { while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; };
      const union = (a, b) => { const ra = find(a), rb = find(b); if (ra !== rb) parent[rb] = ra; };
      for (let t = 0; t < idx.length; t += 3) { union(idx[t], idx[t + 1]); union(idx[t], idx[t + 2]); }
      const comp = new Map();
      for (let t = 0; t < idx.length; t += 3) {
        const r = find(idx[t]);
        let c = comp.get(r);
        if (!c) { c = { tris: 0, min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9] }; comp.set(r, c); }
        c.tris++;
        for (let k = 0; k < 3; k++) {
          const v = idx[t + k];
          const x = pos.getX(v), y = pos.getY(v), z = pos.getZ(v);
          if (x < c.min[0]) c.min[0] = x; if (x > c.max[0]) c.max[0] = x;
          if (y < c.min[1]) c.min[1] = y; if (y > c.max[1]) c.max[1] = y;
          if (z < c.min[2]) c.min[2] = z; if (z > c.max[2]) c.max[2] = z;
        }
      }
      const bb = new THREE.Box3().setFromBufferAttribute(pos);
      const drop = new Set();
      for (const [root, c] of comp) {
        const dx = c.max[0] - c.min[0], dy = c.max[1] - c.min[1], dz = c.max[2] - c.min[2];
        const biggest = Math.max(dx, dy, dz);
        // small, and sitting in front of the chest: a tie, a rose, a pocket square
        if (biggest < 0.16 && (c.min[2] + c.max[2]) / 2 > (bb.min.z + bb.max.z) / 2 + 0.02) drop.add(root);
      }
      if (drop.size) {
        const keep = [];
        for (let t = 0; t < idx.length; t += 3) if (!drop.has(find(idx[t]))) keep.push(idx[t], idx[t + 1], idx[t + 2]);
        g.setIndex(keep);
        window.__stripDbg = { components: comp.size, dropped: drop.size, trisBefore: idx.length / 3, trisAfter: keep.length / 3 };
      }
    }
  }

  // ---- hair: the RPM head is bald without its cowboy hat. A dome parented to the head bone:
  // a skull-clone shell kept drawing with the head's own surface colour through the skin matrix,
  // and a dome on the bone is cheaper and predictable - it follows the head because the bone does.
  if (look.hairShell && !window.__noHair) {
    let headMesh = null, headBone = null;
    ch.root.traverse((o) => {
      if (!headMesh && /wolf3d_head$/i.test(o.name || '')) headMesh = o;
      if (!headBone && /^(head|mixamorighead)$/i.test(o.name || '')) headBone = o;
    });
    if (headMesh && headBone) {
      ch.root.updateMatrixWorld(true);
      const bb = new THREE.Box3().setFromObject(headMesh);
      const size = bb.getSize(new THREE.Vector3());
      const ctr = bb.getCenter(new THREE.Vector3());
      const r = size.x * 0.44;
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(1, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
        new THREE.MeshStandardMaterial({ color: new THREE.Color(look.hair || '#241a12'), roughness: 1.0, metalness: 0, envMapIntensity: 0 })
      );
      const ry = size.y * 0.26;
      const top = new THREE.Vector3(ctr.x, bb.min.y + size.y * 0.72 + 0.248 * ry, ctr.z - size.z * 0.02);
      const local = headBone.worldToLocal(top.clone());
      const bs = headBone.getWorldScale(new THREE.Vector3());
      dome.position.copy(local);
      dome.scale.set(r / bs.x, ry / bs.y, size.z * 0.52 / bs.z);
      dome.castShadow = false;
      headBone.add(dome);
      (window.__hairDbg = window.__hairDbg || []).push({ who: ch.name, dome: true, r: +r.toFixed(3), headH: +size.y.toFixed(3), col: look.hair || '#241a12' });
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
    if (/^hair|^eyebrow|^eye/i.test(nm)) { o.visible = false; continue; }   // the moustache stays: addFace() does not build one
    if (/^skin|^earring|^visor/i.test(nm)) continue;
    box.setFromObject(o);
    const cy = (box.min.y + box.max.y) / 2;
    const top = box.max.y;
    // anything above the jaw that is not skin, eye, brow or mouth is hair or headwear: paint it
    // as hair, never as cloth. The Farmer's hair is a colour-named material, so the chest rule
    // was painting it the shirt colour and it read as a white cap.
    if (box.min.y > 1.45 && !/^skin|^eye|^eyebrow|^moustache|^red/i.test(nm)) {
      setCol(o.material, look.hair);
      if (o.material.isMeshStandardMaterial) { o.material.roughness = 1.0; o.material.metalness = 0.0; o.material.envMapIntensity = 0.05; }
      continue;
    }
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
    shirt: '#b0a894', trousers: '#c2bba8', shoe: '#4a4038',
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

const RPM = { file: 'readyplayer.me', keepTextures: true, hairShell: true, stripAccessories: true, scale: 1.0,
  base: { armL: 78, armR: 78, elbowL: 12, elbowR: 12, chest: 1, headScale: 1.0 } };

// The ten of the film on the textured body: one face is all this model has, so they are told
// apart by age, hair, beard, cloth, build and posture. The script's colours are kept.
export const RPM_CAST = {
  babu:       { shirt: '#7d7563', trousers: '#9a927f', shoe: '#3a3128', hair: '#241a12', beard: false, scale: 1.00, build: 1.02,
                base: { armL: 78, armR: 78, elbowL: 14, elbowR: 14, chest: 1, headPitch: 2 } },
  babu_young: { shirt: '#aeb8b2', trousers: '#8d7a52', shoe: '#332b22', hair: '#1c140e', beard: false, scale: 0.99, build: 0.97,
                base: { armL: 80, armR: 80, elbowL: 10, elbowR: 10, chest: -2 } },
  kunhappu:   { shirt: '#a89f8c', trousers: '#d6cfbd', shoe: '#3a3128', hair: '#c9c2b4', beard: true, scale: 0.94, build: 0.94,
                base: { armL: 74, armR: 74, elbowL: 18, elbowR: 18, chest: 6, headPitch: 5 } },
  philip:     { shirt: '#2f3440', trousers: '#232733', shoe: '#14161a', hair: '#14100c', beard: false, scale: 1.03, build: 1.00,
                base: { armL: 81, armR: 81, elbowL: 8, elbowR: 8, chest: 0 } },
  john:       { shirt: '#15171c', trousers: '#101216', shoe: '#0c0d10', hair: '#0e0b08', beard: false, scale: 1.05, build: 1.04,
                base: { armL: 83, armR: 83, elbowL: 6, elbowR: 6, chest: -1 } },
  soman:      { shirt: '#b0a894', trousers: '#c2bba8', shoe: '#4a4038', hair: '#cfc9bd', beard: true, scale: 1.03, build: 1.0,
                base: { armL: 82, armR: 82, elbowL: 9, elbowR: 9, chest: -3 } },
  dasan:      { shirt: '#7a6a52', trousers: '#6d6152', shoe: '#332b22', hair: '#241a12', beard: true, scale: 1.01, build: 1.03,
                base: { armL: 79, armR: 79, elbowL: 12, elbowR: 12, chest: 2 } },
  suni:       { shirt: '#4a5a6a', trousers: '#3c3f42', shoe: '#2a2622', hair: '#1a1209', beard: false, scale: 1.02, build: 0.98,
                base: { armL: 76, armR: 76, elbowL: 16, elbowR: 16, chest: -4 } },
  mani:       { shirt: '#6b5a44', trousers: '#4f463a', shoe: '#2a2622', hair: '#241a10', beard: true, scale: 1.00, build: 1.05,
                base: { armL: 77, armR: 77, elbowL: 15, elbowR: 15, chest: -2 } },
  varkey:     { shirt: '#6f6a60', trousers: '#645e55', shoe: '#3a3128', hair: '#a9a196', beard: true, scale: 0.97, build: 0.99,
                base: { armL: 80, armR: 80, elbowL: 11, elbowR: 11, chest: 1 } },
};

export async function getChar(name, base = 'models/') {
  // Cartoon style (main's direction, 16:25): the cast is built from rounded primitives, not
  // loaded from the realistic packs. window.__rpm=1 still brings the old rig back for comparison.
  if (!window.__rpm) {
    // the shots were framed for a 1.7 m figure; a chibi keeps its proportions but is built to
    // a height that keeps those compositions (and the camera heights) working
    const base = CHIBI_CAST[name] || CHIBI_CAST.babu;
    const spec = Object.assign({}, base, { name, height: (base.height || 1.3) * 1.22 });
    const ch = buildChibi(spec);
    ch.name = name; ch.spec = spec; ch.__chibi = true; ch.__chibiAnim = ch;
    ch.bones = {}; ch.materials = {}; ch.__base = {};
    ch.height = spec.height || 1.3;
    return ch;
  }
  if (window.__rpm) {
    if (cache.has('rpm:' + name)) return cache.get('rpm:' + name);
    // the helper is the owner's size and build, not the smaller spec his draft name carried: two
    // men from one village are the same height and the same colour, and only hair and moustache
    // separate them (main, 23:38)
    const { FILM_PERSON } = await import('./filmcast.js');
    const person = FILM_PERSON[name] || name;
    const specSrc = (person === 'helper') ? RPM_CAST.babu : (RPM_CAST[name] || RPM_CAST.babu);
    const spec = Object.assign({}, RPM, specSrc);
    // the approved cast: the avatar files the line-ups were approved on, dressed the same way
    const { FILM_MODEL, filmDress, filmFlip } = await import('./filmcast.js');
    const ch = await loadCharacter(base + (FILM_MODEL[name] || 'readyplayer.me.glb'));
    window.__castSrc = window.__castSrc || {}; window.__castSrc[name] = FILM_MODEL[name] || 'readyplayer.me.glb';
    ch.root.traverse((o) => { o.userData.src = name + '=' + (FILM_MODEL[name] || 'readyplayer.me.glb'); });
    ch.name = name; ch.spec = spec;
    ch.root.scale.multiplyScalar(spec.scale || 1);
    if (spec.build && ch.bones && ch.bones.Chest) ch.bones.Chest.scale.x *= spec.build;
    // dress() is the cartoon dresser: it paints every garment a flat colour by where the mesh sits
    // on the body and it does the same to the head and hair materials, which is what flattened the
    // approved face texture (the moustache) and turned the hair into a shiny shell. The sheet this
    // character was approved on never ran it: filmchar.html recolours the top, cuts the sleeves and
    // hangs the mundu. filmDress() is that step, so the film runs that and only that.
    filmDress(ch, name);
    pose(ch, spec.base);
    filmFlip(ch);
    ch.__base = { ...spec.base };
    // NOTE: this branch returns before addFace() runs, so the film cast wears the avatar's own face.
    // rpm_m6 has no moustache/beard mesh (checked the glb), so there is none to restore.
    cache.set('rpm:' + name, ch);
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