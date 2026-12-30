// Babu's body, built on the Ready Player Me skeleton.
//
// The avatar's clothing mesh is the jacket, the sleeves and the hands in one piece, and its
// sleeves are bound to the wrong bones, so it shears when the arms move. This keeps only the
// hands from that mesh and builds a plain cream shirt with short sleeves, plus the bare arm
// skin, on the bones themselves so it follows the skeleton in animation.
import * as THREE from 'three';

const flat = (c, rough = 0.85) => new THREE.MeshStandardMaterial({
  color: new THREE.Color(c), roughness: rough, metalness: 0.0, envMapIntensity: 0.25,
});

function segMesh(bone, fromWorld, toWorld, rTop, rBot, mat, seg = 16) {
  const a = bone.worldToLocal(fromWorld.clone());
  const b = bone.worldToLocal(toWorld.clone());
  const dir = b.clone().sub(a);
  const len = dir.length();
  if (len < 1e-4) return null;
  dir.normalize();
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, len, seg, 1, false), mat);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  m.position.copy(a).addScaledVector(dir, len / 2);
  m.castShadow = true;
  bone.add(m);
  return m;
}

export // drop the small separate pieces of a garment mesh: the bow tie, the rose, the pocket square
function stripSmall(mesh, keepFraction = 0.22) {
  const g = mesh.geometry;
  if (!g || !g.index) return 0;
  const pos = g.attributes.position, idx = g.index.array;
  const par = new Int32Array(pos.count);
  for (let i = 0; i < pos.count; i++) par[i] = i;
  const find = (a) => { while (par[a] !== a) { par[a] = par[par[a]]; a = par[a]; } return a; };
  for (let i = 0; i < idx.length; i += 3) { const a = find(idx[i]), b = find(idx[i + 1]), c = find(idx[i + 2]); par[b] = a; par[c] = a; }
  const counts = new Map();
  for (let i = 0; i < pos.count; i++) { const r = find(i); counts.set(r, (counts.get(r) || 0) + 1); }
  const biggest = Math.max(...counts.values());
  const out = [];
  for (let i = 0; i < idx.length; i += 3) {
    const r = find(idx[i]);
    if ((counts.get(r) || 0) >= biggest * keepFraction) out.push(idx[i], idx[i + 1], idx[i + 2]);
  }
  if (out.length && out.length < idx.length) {
    g.setIndex(new THREE.Uint32BufferAttribute(out, 1));
    g.computeVertexNormals();
  }
  return idx.length - out.length;
}

export function attachWorld(root, mesh, bone) {
  mesh.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(bone.matrixWorld).invert();
  const m = new THREE.Matrix4().multiplyMatrices(inv, mesh.matrixWorld);
  m.decompose(mesh.position, mesh.quaternion, mesh.scale);
  bone.add(mesh);
}

// a tube through a list of rings: [{y, rx, rz, cx?, cz?}], closed with a top cap ring
function shell(rings, seg = 26, capTop = true, capBottom = false) {
  const pos = [], idx = [];
  for (const r of rings) {
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * Math.PI * 2;
      pos.push((r.cx || 0) + Math.cos(a) * r.rx, r.y, (r.cz || 0) + Math.sin(a) * r.rz);
    }
  }
  for (let k = 0; k < rings.length - 1; k++) {
    for (let i = 0; i < seg; i++) {
      const a = k * seg + i, b = k * seg + (i + 1) % seg;
      const c = (k + 1) * seg + i, d = (k + 1) * seg + (i + 1) % seg;
      idx.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// keep only the hand triangles of the clothing mesh, coloured as skin
function keepHands(mesh, mat) {
  const g = mesh.geometry;
  if (!g || !g.index) return 0;
  const sk = g.attributes.skinIndex, sw = g.attributes.skinWeight || g.attributes.skinWeights;
  if (!sk || !sw || !mesh.skeleton) return 0;
  const handBones = new Set();
  mesh.skeleton.bones.forEach((b, i) => { if (/Hand/.test(b.name || '')) handBones.add(i); });
  const isHand = new Uint8Array(sk.count);
  for (let i = 0; i < sk.count; i++) {
    let w = 0;
    for (let k = 0; k < 4; k++) if (handBones.has(sk.getComponent(i, k))) w += sw.getComponent(i, k);
    isHand[i] = w > 0.35 ? 1 : 0;
  }
  const idx = g.index.array, out = [];
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i], b = idx[i + 1], c = idx[i + 2];
    if (isHand[a] && isHand[b] && isHand[c]) out.push(a, b, c);
  }
  if (!out.length) return 0;
  g.setIndex(new THREE.Uint32BufferAttribute(out, 1));
  g.computeVertexNormals();
  mesh.material = mat;
  mesh.frustumCulled = false;
  return out.length / 3;
}

// the avatar's own hair, with only the hat islands dropped.
// The headwear mesh holds the hat and the hair together; by vertex count the islands are the hat
// rim, the hat crown, then the hair (a fringe over the brow) and two thin hat arcs. Keeping the
// hair islands and leaving the avatar's own material on them is what restores the 17:44 head.
export function ownHair(root, meshes, look = {}) {
  const m = meshes['Wolf3D_Headwear'];
  if (!m || !m.geometry || !m.geometry.index) return 0;
  m.visible = true;
  const g = m.geometry, pos = g.attributes.position, idx = g.index.array;
  const par = new Int32Array(pos.count);
  for (let i = 0; i < pos.count; i++) par[i] = i;
  const find = (a) => { while (par[a] !== a) { par[a] = par[par[a]]; a = par[a]; } return a; };
  for (let i = 0; i < idx.length; i += 3) { const a = find(idx[i]), b2 = find(idx[i + 1]), c = find(idx[i + 2]); par[b2] = a; par[c] = a; }
  const counts = new Map();
  for (let i = 0; i < pos.count; i++) { const r = find(i); counts.set(r, (counts.get(r) || 0) + 1); }
  const order = [...counts.entries()].sort((a, b2) => b2[1] - a[1]).map((e) => e[0]);
  const keepIslands = new Set((look.hairIslands || [2, 5]).map((n) => order[n]).filter((x) => x !== undefined));
  // optional crop: drop geometry that hangs below a world height, so a long style reads as a
  // short crop without modelling anything new
  const cropY = look.hairCropY;
  m.updateMatrixWorld(true);
  const vy = new Float32Array(pos.count);
  if (cropY !== undefined) {
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld); vy[i] = v.y; }
  }
  // reshape the crown island into a short crop: scale it about its own centre and nudge it
  const crownRoot = order[1];
  if (crownRoot !== undefined && look.crownScale) {
    const [sx, sy, sz] = look.crownScale;
    const [ox, oy, oz] = look.crownOffset || [0, 0, 0];
    const set = new Set();
    for (let i = 0; i < pos.count; i++) if (find(i) === crownRoot) set.add(i);
    let c = new THREE.Vector3(), n = 0;
    for (const i of set) { c.add(new THREE.Vector3(pos.getX(i), pos.getY(i), pos.getZ(i))); n++; }
    if (n) {
      c.multiplyScalar(1 / n);
      for (const i of set) {
        pos.setXYZ(i, c.x + (pos.getX(i) - c.x) * sx + ox, c.y + (pos.getY(i) - c.y) * sy + oy, c.z + (pos.getZ(i) - c.z) * sz + oz);
      }
      // flatten the fedora's centre crease so the top reads as a crop, not a hat
      if (look.crownFlatten) {
        let ymax = -9;
        for (const i of set) ymax = Math.max(ymax, pos.getY(i));
        const cut = ymax - look.crownFlatten;
        for (const i of set) if (pos.getY(i) > cut) pos.setY(i, cut);
      }
      pos.needsUpdate = true;
    }
  }
  const out = [];
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i], b2 = idx[i + 1], c = idx[i + 2];
    if (!keepIslands.has(find(a))) continue;
    if (cropY !== undefined && (vy[a] < cropY || vy[b2] < cropY || vy[c] < cropY)) continue;
    out.push(a, b2, c);
  }
  if (!out.length) return 0;
  g.setIndex(new THREE.Uint32BufferAttribute(out, 1));
  g.computeVertexNormals();
  m.frustumCulled = false;
  if (look.hairTint) m.material = new THREE.MeshStandardMaterial({ color: new THREE.Color(look.hairTint), roughness: 0.9, metalness: 0.0, envMapIntensity: 0.15 });
  return out.length / 3;
}

export function buildBody(root, meshes, look = {}) {
  root.updateMatrixWorld(true);
  const bones = {};
  root.traverse((o) => { if (o.isBone) bones[o.name] = o; });
  const skin = flat(look.armSkin || '#a9784f', 0.7);
  const cloth = flat(look.shirt || '#efe4cd', 0.9);

  const top = meshes['Wolf3D_Outfit_Top'];
  let hands = (top && !look.keepGarment) ? keepHands(top, skin) : 0;
  if (top && (look.hideTop || (!hands && !look.ownShirt))) top.visible = false;
  if (top && look.keepGarment) { top.visible = true; top.material = cloth; top.castShadow = true; }
  // keep the avatar's own shirt: drop the sleeve triangles (they are bound to the wrong bones)
  // and leave the torso, collar and neck opening that came with the model
  if (top && look.suitShirt) {
    top.visible = true;
    if (look.rebind && top.bindMatrix) { top.bindMatrix.identity(); top.bindMatrixInverse.copy(top.bindMatrix).invert(); }
    top.material = cloth;
    const before = top.geometry.index.count;
    stripSmall(top, 0.22);
    window.__ownShirt = { before, after: top.geometry.index.count };
  }
  if (top && look.ownShirt && !look.suitShirt) {
    top.visible = true;
    const g = top.geometry;
    const sk = g.attributes.skinIndex, sw = g.attributes.skinWeight || g.attributes.skinWeights;
    const armIdx = new Set();
    top.skeleton.bones.forEach((bn, i) => { if (/^(Left|Right)(Arm|ForeArm|Hand|Shoulder)$/.test(bn.name || '')) armIdx.add(i); });
    const armW = new Float32Array(sk.count);
    for (let i = 0; i < sk.count; i++) {
      let w = 0;
      for (let k = 0; k < 4; k++) if (armIdx.has(sk.getComponent(i, k))) w += sw.getComponent(i, k);
      armW[i] = w;
    }
    const idx = g.index.array, keep = [];
    for (let i = 0; i < idx.length; i += 3) {
      const a = idx[i], b2 = idx[i + 1], c = idx[i + 2];
      if (armW[a] > 0.08 || armW[b2] > 0.08 || armW[c] > 0.08) continue;
      keep.push(a, b2, c);
    }
    g.setIndex(new THREE.Uint32BufferAttribute(keep, 1));
    g.computeVertexNormals();
    top.material = cloth;
    top.frustumCulled = false;
    window.__ownShirt = keep.length / 3;
  }

  const W = (b) => b.getWorldPosition(new THREE.Vector3());
  const parent = root.parent || root;
  const limb = (mat, seg) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, seg, 1, false), mat); m.castShadow = true; parent.add(m); return m; };
  const ball = (mat, r) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), mat); m.castShadow = true; parent.add(m); return m; };
  const place = (m, a, b2, r) => {
    const d = b2.clone().sub(a); const len = d.length();
    if (len < 1e-4) return;
    m.position.copy(a).addScaledVector(d, 0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
    m.scale.set(r, len, r);
  };
  const rig = [];
  for (const side of ['Left', 'Right']) {
    const arm = bones[side + 'Arm'], fore = bones[side + 'ForeArm'], hand = bones[side + 'Hand'];
    if (!arm || !fore || !hand) continue;
    const lip = new THREE.Mesh(new THREE.TorusGeometry(1, 0.14, 8, 20), cloth);
    lip.castShadow = true; parent.add(lip);
    const FING = ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'];
    const fingers = [];
    for (const f of FING) {
      const chain = [];
      for (let i = 1; i <= 4; i++) { const bb = bones[side + 'Hand' + f + i]; if (bb) chain.push(bb); }
      for (let i = 0; i < chain.length - 1; i++) {
        fingers.push({ a: chain[i], b: chain[i + 1], mesh: limb(skin, 8), r: f === 'Thumb' ? 0.0105 : 0.0086 });
      }
      if (chain.length) fingers.push({ tip: chain[chain.length - 1], mesh: ball(skin, f === 'Thumb' ? 0.0105 : 0.0086) });
    }
    const palm = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), skin);
    palm.castShadow = true; parent.add(palm);
    rig.push({ side, arm, fore, hand, palm, fingers,
      sleeve: limb(cloth, 18), upper: limb(skin, 16), lower: limb(skin, 16),
      elbow: ball(skin, 0.036), shoulder: ball(cloth, 0.050), lip, hideSleeve: !!look.suitShirt });
  }
  function fitArms() {
    for (const r of rig) {
      const s = W(r.arm), e = W(r.fore), w = W(r.hand);
      const up = e.clone().sub(s); const L = up.length(); const dir = up.clone().normalize();
      const cuff = s.clone().addScaledVector(dir, L * 0.56);
      place(r.sleeve, s, cuff, 0.050);
      const showSleeve = !r.hideSleeve && !look.keepGarment;
      r.sleeve.visible = showSleeve; r.shoulder.visible = showSleeve; r.lip.visible = showSleeve;
      r.upper.visible = !look.keepGarment; r.lower.visible = !look.keepGarment; r.elbow.visible = !look.keepGarment;
      place(r.upper, cuff, e, 0.043);
      place(r.lower, e, w, 0.034);
      r.elbow.position.copy(e);
      r.lip.position.copy(cuff);
      r.lip.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
      r.shoulder.position.copy(s); r.shoulder.scale.set(1.02, 0.92, 1.02);
      r.lip.scale.setScalar(0.052);
      // palm from the wrist to the knuckles
      const knuck = W(bones[r.side + 'HandMiddle1'] || r.hand);
      const d2 = knuck.clone().sub(w);
      const pl = Math.max(0.04, d2.length() * 1.25);
      r.palm.position.copy(w).addScaledVector(d2.clone().normalize(), pl * 0.42);
      r.palm.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d2.clone().normalize());
      r.palm.scale.set(0.062, pl, 0.026);
      for (const f of r.fingers) {
        if (f.tip) { f.mesh.position.copy(W(f.tip)); continue; }
        place(f.mesh, W(f.a), W(f.b), f.r);
      }
    }
  }
  // relaxed curl: the finger bones rest splayed, so bend them into a soft fist
  {
    const CURL = [0.42, 0.34, 0.26, 0.18];
    for (const side of ['Left', 'Right']) {
      for (const f of ['Index', 'Middle', 'Ring', 'Pinky']) {
        for (let i = 1; i <= 4; i++) {
          const bb = bones[side + 'Hand' + f + i];
          if (bb) bb.rotation.x += CURL[i - 1];
        }
      }
      for (let i = 1; i <= 4; i++) {
        const tb = bones[side + 'HandThumb' + i];
        if (tb) tb.rotation.x += 0.16;
      }
    }
    root.updateMatrixWorld(true);
  }
  fitArms();
  window.__fitArms = fitArms;

  // the shirt: one clean shell over the torso, waist to collar
  // the shell follows the avatar's own bones so it fits any build
  const bp = (n) => { const bb = bones[n]; if (!bb) return null; const v = new THREE.Vector3(); bb.getWorldPosition(v); return v; };
  const hipV = bp('Hips'), waV = bp('Spine1') || bp('Spine'), chV = bp('Spine2'), nkV = bp('Neck'), armV = bp('LeftArm');
  const hipY = hipV ? hipV.y : 0.95, waY = waV ? waV.y : 1.14, chY = chV ? chV.y : 1.26;
  const nkY = nkV ? nkV.y : 1.41, shX = armV ? Math.abs(armV.x) : 0.152, armY = armV ? armV.y : 1.39;
  const rings = [
    { y: hipY + 0.040, rx: shX * 0.86, rz: shX * 0.60 },
    { y: waY, rx: shX * 0.88, rz: shX * 0.60 },
    { y: (waY + chY) / 2, rx: shX * 1.00, rz: shX * 0.66 },
    { y: chY, rx: shX * 1.09, rz: shX * 0.70 },
    { y: armY - 0.020, rx: shX * 1.26, rz: shX * 0.78 },
    { y: armY + 0.030, rx: shX * 1.22, rz: shX * 0.76 },
    { y: nkY - 0.020, rx: shX * 0.86, rz: shX * 0.60 },
    { y: nkY + 0.012, rx: shX * 0.46, rz: shX * 0.36 },
  ];
  const shirt = new THREE.Mesh(shell(rings, 28), cloth);
  shirt.visible = !(look.ownShirt || look.suitShirt || look.keepGarment);
  shirt.castShadow = true;
  shirt.name = 'ShirtShell';
  const spine = bones.Spine2 || bones.Spine1 || bones.Spine;
  if (spine) attachWorld(root, shirt, spine); else (root.parent || root).add(shirt);

  // the hem: a folded band that closes the bottom of the shell so it reads as cloth over the mundu
  const hemBand = new THREE.Mesh(new THREE.TorusGeometry(shX * 0.86, 0.009, 8, 30), cloth);
  hemBand.rotation.x = Math.PI / 2;
  hemBand.scale.set(1, 0.60 / 0.86, 1);
  hemBand.position.set(0, hipY + 0.040, 0);
  hemBand.castShadow = true;
  hemBand.visible = !look.keepGarment;
  if (spine) attachWorld(root, hemBand, spine); else (root.parent || root).add(hemBand);

  // collar band
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.064, 0.011, 10, 26), cloth);
  collar.visible = !(look.ownShirt || look.suitShirt || look.keepGarment);
  collar.rotation.x = Math.PI / 2;
  collar.scale.set(1, 1, 0.86);
  collar.position.set(0, nkY - 0.006, 0.004);
  collar.castShadow = true;
  if (spine) attachWorld(root, collar, spine); else (root.parent || root).add(collar);

  // placket and buttons down the front
  const placket = new THREE.Mesh(new THREE.BoxGeometry(0.030, 0.375, 0.012), cloth);
  placket.visible = !(look.ownShirt || look.suitShirt || look.keepGarment);
  placket.position.set(0, (waY + chY) / 2 - 0.01, shX * 0.70);
  if (spine) attachWorld(root, placket, spine); else (root.parent || root).add(placket);
  for (let i = 0; i < 5; i++) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.0085, 10, 8), flat('#e6dcc6', 0.8));
    b.visible = !(look.ownShirt || look.suitShirt || look.keepGarment);
    b.position.set(0, waY - 0.02 + i * (chY - waY) * 0.30, shX * 0.755);
    if (spine) attachWorld(root, b, spine); else (root.parent || root).add(b);
  }

  // sandals: a dark sole and a strap across the foot, on the foot bones
  for (const side of ['Left', 'Right']) {
    const ft = bones[side + 'Foot'], toe = bones[side + 'ToeBase'] || bones[side + 'Toe'];
    if (!ft) continue;
    const fp = new THREE.Vector3(); ft.getWorldPosition(fp);
    const tp = new THREE.Vector3(); if (toe) toe.getWorldPosition(tp); else tp.copy(fp).add(new THREE.Vector3(0, 0, 0.12));
    const len = Math.max(0.14, Math.abs(tp.z - fp.z) * 0.95 + 0.055);
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.074, 0.028, len), flat(look.shoe || '#3a2a1e', 0.9));
    sole.position.set(fp.x, fp.y - 0.058, (fp.z + tp.z) / 2 + 0.030);
    sole.castShadow = true; sole.receiveShadow = true;
    root.parent ? root.parent.add(sole) : root.add(sole);
    if (ft) attachWorld(root, sole, ft);
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.016, 0.038), flat(look.shoe || '#3a2a1e', 0.9));
    strap.position.set(fp.x, fp.y - 0.030, fp.z + 0.035);
    strap.castShadow = true;
    attachWorld(root, strap, ft);
  }

  window.__body = { hands, rig: rig.length };
  return { hands, skin, cloth };
}
