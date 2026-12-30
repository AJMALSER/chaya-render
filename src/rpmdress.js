// Dressing the Ready Player Me base for this film.
//
// The avatar arrives in a hat, bow tie, waistcoat, jacket with a rose, and baked textures. This
// keeps the head, hands and skeleton that make it a real person, and puts the film's clothes on:
// flat cream cloth, no accessories, a mundu wrapped at the waist with a fold and pleats, hem
// above the ankle so the feet and lower legs show.
import * as THREE from 'three';
import { buildBody, ownHair, attachWorld } from './body.js';

const flat = (c, rough = 0.85) => new THREE.MeshStandardMaterial({
  color: new THREE.Color(c), roughness: rough, metalness: 0.0, envMapIntensity: 0.25,
});

// drop the small connected components that are accessories (the bow tie, the rose, the pocket
// square): they are separate islands of geometry inside the garment mesh
export function stripSmallIslands(mesh, keepFraction = 0.18) {
  const g = mesh.geometry;
  if (!g || !g.index) return;
  const pos = g.attributes.position;
  const idx = g.index.array;
  const parent = new Int32Array(pos.count);
  for (let i = 0; i < pos.count; i++) parent[i] = i;
  const find = (a) => { while (parent[a] !== a) { parent[a] = parent[parent[a]]; a = parent[a]; } return a; };
  const union = (a, b) => { const ra = find(a), rb = find(b); if (ra !== rb) parent[rb] = ra; };
  for (let i = 0; i < idx.length; i += 3) { union(idx[i], idx[i + 1]); union(idx[i + 1], idx[i + 2]); }
  const counts = new Map();
  for (let i = 0; i < pos.count; i++) { const r = find(i); counts.set(r, (counts.get(r) || 0) + 1); }
  const biggest = Math.max(...counts.values());
  const keep = new Set();
  for (const [r, n] of counts) if (n >= biggest * keepFraction) keep.add(r);
  const out = [];
  for (let i = 0; i < idx.length; i += 3) {
    if (keep.has(find(idx[i]))) out.push(idx[i], idx[i + 1], idx[i + 2]);
  }
  if (out.length && out.length < idx.length) {
    g.setIndex(new THREE.Uint32BufferAttribute(out, 1));
    g.computeVertexNormals();
  }
}

export function dressRpm(root, look = {}, opts = {}) {
  root.updateMatrixWorld(true);
  const meshes = {};
  root.traverse((o) => {
    if (o.isMesh || o.isSkinnedMesh) meshes[o.name] = o;
  });
  const byMat = (re) => Object.values(meshes).filter((m) => m.material && re.test(m.material.name || ''));

  // the hat shares the headwear material with the hair, so it is cut off by geometry in the page;
  // only a mesh actually named for headwear is hidden outright
  for (const [nm, m] of Object.entries(meshes)) if (/headwear/i.test(nm)) m.visible = false;
  if (opts.ownHair) window.__ownHair = ownHair(root, meshes, look);
  // the beard mesh also carries the moustache; keep it only when the role wants one
  for (const m of byMat(/beard/i)) m.visible = look.moustache !== false;

  // skin: keep the head texture (it carries lips, brows and nostrils) and tint it per character
  const skinTint = new THREE.Color(look.skin || '#b9784f');
  for (const nm of ['Wolf3D_Head', 'Wolf3D_Body']) {
    const m = meshes[nm];
    if (!m) continue;
    const mat = m.material.clone();
    if (Array.isArray(look.skinRGB)) mat.color.setRGB(look.skinRGB[0], look.skinRGB[1], look.skinRGB[2]);
    else mat.color = skinTint.clone();
    mat.roughness = 0.72;
    mat.metalness = 0.0;
    mat.envMapIntensity = 0.3;
    m.material = mat;
  }

  // clothes: flat cloth, no baked garment texture, no bow tie or rose
  const top = meshes['Wolf3D_Outfit_Top'];
  if (top) {
    // NOTE: re-indexing this mesh corrupts its skinning (spikes above the head), so the
    // bow tie and rose are covered by cloth pieces added over them instead.
    top.material = flat(look.shirt || '#efe4cd', 0.88);
  }
  const bottom = meshes['Wolf3D_Outfit_Bottom'];
  if (bottom) bottom.visible = look.mundu ? false : true;
  if (bottom && !look.mundu) bottom.material = flat(look.trousers || '#3a3630', 0.9);
  const feet = meshes['Wolf3D_Outfit_Footwear'];
  if (feet) feet.material = flat(look.shoe || '#2c2119', 0.6);

  // the garment's own sleeve region skins to the wrong bones, so it is cut out and rebuilt
  if (opts.newBody) {
    window.__cut = 0;
    buildBody(root, meshes, look);
  } else {
    window.__cut = opts.noCut ? 0 : cutSleeves(top, meshes, root);
  }
  if (!opts.ownHair) addHair(root, meshes, look);
  // the avatar's own moustache (Wolf3D_Beard) is kept; a modelled one double-prints
  // the garment's own collar is kept: a separate ring reads as a doughnut at this scale

  return { meshes };
}

// the mundu: cloth wrapped at the waist, a fold and pleats in front, hem above the ankle
export function addMundu(root, look = {}) {
  const box = new THREE.Box3().setFromObject(root);
  const H = box.max.y - box.min.y;
  // find the hips bone so the wrap sits on the body and moves with it
  let hips = null;
  root.traverse((o) => { if (!hips && /^Hips$/i.test(o.name || '')) hips = o; });
  const parent = hips || root;
  const hipY = hips ? hips.getWorldPosition(new THREE.Vector3()).y : box.min.y + H * 0.52;

  // fit mode: one straight piece of cloth from the waist to the hem, its width taken from the
  // body it is on, tucked up under the top so no waistband shows. No flare, no front panel.
  if (look.fit) {
    const cloth0 = flat(look.cloth || '#f2ecdb', 0.9);
    const border0 = flat(look.border || '#c19a3c', 0.7);
    let rmax = 0;
    const v = new THREE.Vector3();
    root.traverse((o) => {
      if (!o.geometry || !o.geometry.attributes || !o.geometry.attributes.position) return;
      if (!/Wolf3D_(Body|Outfit_Bottom)$/i.test(o.name || '')) return;
      const pos = o.geometry.attributes.position, m = o.matrixWorld, n = pos.count;
      for (let k = 0; k < n; k += 2) {
        v.set(pos.getX(k), pos.getY(k), pos.getZ(k)).applyMatrix4(m);
        if (Math.abs(v.x) > H * 0.05) continue;
        if (v.y > hipY + H * 0.06) continue;
        const rr = Math.hypot(v.x, v.z);
        if (rr > rmax) rmax = rr;
      }
    });
    const r = Math.min(H * 0.125, Math.max(H * 0.055, rmax)) + H * 0.004;
    const topY = hipY + H * 0.030;
    const hemY = (typeof window !== 'undefined' && window.__hemY) ? window.__hemY : box.min.y + H * 0.030;
    const bandH = Math.min(H * 0.05, (topY - hemY) * 0.22);
    const wrap = new THREE.Mesh(new THREE.CylinderGeometry(r, r, topY - hemY - bandH, 40, 1, true), cloth0);
    wrap.scale.set(1, 1, 0.88);
    wrap.position.y = topY - (topY - hemY - bandH) / 2;
    wrap.castShadow = true; wrap.receiveShadow = true;
    wrap.name = 'mundu';
    const band = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.002, r * 1.002, bandH, 40, 1, true), border0);
    band.scale.set(1, 1, 0.88);
    band.position.y = hemY + bandH / 2;
    band.castShadow = true;
    band.name = 'munduKasavu';
    root.add(wrap); root.add(band);
    return { skirt: wrap, band };
  }
  // A MUNDU IS CLOTH, NOT A TUBE. What was here was four single-segment cylinders stacked on the
  // hips: a perfect circle with a flat gold band standing off the floor like a bucket, and it could
  // not bend because it had no height segments at all. This is one surface, fourteen rows down it,
  // wider at the hem than at the waist, with a fan of pleats at the front that closes at the waist
  // and opens toward the hem, deformed every frame from the hips and the two thigh bones.
  const clothHex = look.cloth || '#c3b795';
  const borderHex = look.border || '#a8842e';
  const topY = hipY + H * 0.020;
  const hem = (typeof window !== 'undefined' && window.__hemY) ? window.__hemY : box.min.y + H * 0.030;
  const len = Math.max(0.2, topY - hem);
  const N = 48, M = 14;
  const rTop = H * 0.098, rHem = H * 0.126, FLATZ = 0.78;
  const pos = [], col = [], idx = [];
  const cCloth = new THREE.Color(clothHex), cBorder = new THREE.Color(borderHex);
  for (let j = 0; j <= M; j++) {
    const v = j / M, ease = v * v * (3 - 2 * v);
    const r0 = rTop + (rHem - rTop) * ease;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      const da = Math.atan2(Math.sin(a), Math.cos(a));          // 0 is the front of the garment
      const inFan = Math.max(0, 1 - Math.abs(da) / 0.55);
      const ridge = 0.5 + 0.5 * Math.cos(da * 11);              // the pleat fan: ridge, groove, ridge
      const band = v > 0.93 ? H * 0.004 : 0;   // the kasavu stands a little proud of the cloth
      const r = r0 + H * 0.026 * inFan * ridge * (0.15 + 0.85 * v) + band;
      pos.push(Math.sin(a) * r, -v * len, Math.cos(a) * r * FLATZ);
      const c = v > 0.93 ? cBorder : cCloth;
      col.push(c.r, c.g, c.b);
    }
  }
  for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) {
    const a0 = j * N + i, b0 = j * N + ((i + 1) % N), a1 = (j + 1) * N + i, b1 = (j + 1) * N + ((i + 1) % N);
    idx.push(a0, a1, b0, b0, a1, b1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const clothMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0, side: THREE.DoubleSide });
  const garment = new THREE.Mesh(geo, clothMat);
  garment.name = 'mundu';
  garment.castShadow = true; garment.receiveShadow = true;

  const g = new THREE.Group();
  g.name = 'munduCloth';
  g.add(garment);
  const holder = new THREE.Group();
  holder.position.copy(hips ? hips.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3(0, hipY, 0));
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  holder.position.applyMatrix4(inv);
  holder.add(g);
  root.add(holder);
  root.updateMatrixWorld(true);

  // ---- the deform. Rest state is captured once, with the character still at the origin, and each
  // frame the hips and the two thighs carry the cloth: the waist rigid, the hem free, a soft falloff
  // between them, and the left and right halves of the hem following their own thigh.
  {
    const bones = {};
    root.traverse((o) => { if (o.isBone) bones[o.name] = o; });
    const hipB = bones.Hips;
    const thL = bones['UpperLeg.L'] || bones.UpperLegL;
    const thR = bones['UpperLeg.R'] || bones.UpperLegR;
    if (hipB && thL && thR) {
      const chain = [hipB, thL, thR];
      const restInv = chain.map((b) => b.matrixWorld.clone().invert());
      const hp = hipB.getWorldPosition(new THREE.Vector3());
      const lp = thL.getWorldPosition(new THREE.Vector3());
      const leftSign = (lp.x - hp.x) >= 0 ? 1 : -1;   // measured, not assumed
      const restV = [];
      const hv = new THREE.Vector3();
      for (let i = 0; i < pos.length; i += 3) {
        hv.set(pos[i], pos[i + 1], pos[i + 2]).applyMatrix4(holder.matrixWorld);
        restV.push(hv.clone());
      }
      const tmp = new THREE.Vector3(), acc = new THREE.Vector3();
      const mH = new THREE.Matrix4(), mL = new THREE.Matrix4(), mR = new THREE.Matrix4();
      const update = () => {
        root.updateMatrixWorld(true);
        mH.multiplyMatrices(hipB.matrixWorld, restInv[0]);
        mL.multiplyMatrices(thL.matrixWorld, restInv[1]);
        mR.multiplyMatrices(thR.matrixWorld, restInv[2]);
        const invHolder = new THREE.Matrix4().copy(holder.matrixWorld).invert();
        const arr = garment.geometry.attributes.position.array;
        for (let k = 0, o3 = 0; k < restV.length; k++, o3 += 3) {
          const rv = restV[k];
          const t = Math.min(1, Math.max(0, (topY - rv.y) / len));
          const swing = t * t * (3 - 2 * t);
          // which thigh owns this column: 1 fully left, 0 fully right, blended across the middle
          const sSide = Math.min(1, Math.max(0, 0.5 + (rv.x * leftSign) / 0.24));
          acc.set(0, 0, 0);
          tmp.copy(rv).applyMatrix4(mH); acc.addScaledVector(tmp, 1 - swing);
          if (swing > 0) {
            tmp.copy(rv).applyMatrix4(mL); acc.addScaledVector(tmp, swing * sSide);
            tmp.copy(rv).applyMatrix4(mR); acc.addScaledVector(tmp, swing * (1 - sSide));
          }
          acc.applyMatrix4(invHolder);
          arr[o3] = acc.x; arr[o3 + 1] = acc.y; arr[o3 + 2] = acc.z;
        }
        garment.geometry.attributes.position.needsUpdate = true;
        garment.geometry.computeVertexNormals();
      };
      window.__cloth = window.__cloth || [];
      window.__cloth.push(update);
      garment.userData.clothVerts = restV.length;
    }
  }
  root.add(holder);
  return g;
}

// SHORT SLEEVE AS CLOTH. The cut on the top mesh leaves an open, serrated edge with no thickness,
// and a mesh parented to an RPM bone inflates, because this rig's bones carry a scale. So the
// sleeve is a surface in the character's own space, rebuilt every frame from the two arm joints:
// a tube from just inside the shoulder down to two-thirds of the upper arm, with a small flare at
// the hem, so the cut edge of the garment is covered by cloth that has an outside and an inside.
export function addClothSleeves(root, look = {}) {
  const box = new THREE.Box3().setFromObject(root);
  const H = box.max.y - box.min.y;
  const bones = {};
  root.traverse((o) => { if (o.isBone) bones[o.name] = o; });
  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(look.sleeve || '#e7dcc4'), roughness: 0.93, metalness: 0, side: THREE.DoubleSide });
  const N = 16, M = 5, parts = [];
  for (const side of ['Left', 'Right']) {
    const up = bones[side + 'Arm'], lo = bones[side + 'ForeArm'];
    if (!up || !lo) continue;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((M + 1) * N * 3), 3));
    const idx = [];
    for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) {
      const a0 = j * N + i, b0 = j * N + ((i + 1) % N), a1 = (j + 1) * N + i, b1 = (j + 1) * N + ((i + 1) % N);
      idx.push(a0, a1, b0, b0, a1, b1);
    }
    geo.setIndex(idx);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = 'sleeve' + side;
    mesh.castShadow = true; mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    root.add(mesh);
    parts.push({ mesh, up, lo });
  }
  const inv = new THREE.Matrix4();
  const A = new THREE.Vector3(), B = new THREE.Vector3(), dir = new THREE.Vector3();
  const u = new THREE.Vector3(), w = new THREE.Vector3(), p = new THREE.Vector3(), tmp = new THREE.Vector3();
  const update = () => {
    root.updateMatrixWorld(true);
    inv.copy(root.matrixWorld).invert();
    for (const part of parts) {
      A.copy(part.up.getWorldPosition(tmp)).applyMatrix4(inv);
      B.copy(part.lo.getWorldPosition(tmp)).applyMatrix4(inv);
      dir.copy(B).sub(A);
      const L = dir.length();
      if (L < 1e-4) continue;
      dir.normalize();
      u.set(0, 1, 0);
      if (Math.abs(dir.y) > 0.9) u.set(1, 0, 0);
      w.copy(dir).cross(u).normalize();
      u.copy(w).cross(dir).normalize();
      const arr = part.mesh.geometry.attributes.position.array;
      const t0 = -0.10, t1 = 0.66;
      for (let j = 0; j <= M; j++) {
        const t = t0 + (t1 - t0) * (j / M);
        const flare = j === M ? 1.12 : 1;
        const r = H * 0.031 * flare;
        for (let i = 0; i < N; i++) {
          const a = (i / N) * Math.PI * 2;
          p.copy(A).addScaledVector(dir, t * L).addScaledVector(u, Math.cos(a) * r).addScaledVector(w, Math.sin(a) * r);
          const k = (j * N + i) * 3;
          arr[k] = p.x; arr[k + 1] = p.y; arr[k + 2] = p.z;
        }
      }
      part.mesh.geometry.attributes.position.needsUpdate = true;
      part.mesh.geometry.computeVertexNormals();
    }
  };
  update();
  window.__cloth = window.__cloth || [];
  window.__cloth.push(update);
  window.__sleeveDbg = parts.map((q) => q.mesh.name);
  return parts.length;
}

// drop the garment triangles that are skinned to the arms, then dress the arms ourselves
function cutSleeves(top, meshes, root) {
  if (!top || !top.geometry || !top.geometry.index) return 0;
  const g = top.geometry;
  const sk = g.attributes.skinIndex, sw = (g.attributes.skinWeight || g.attributes.skinWeights);
  if (!sk || !sw || !top.skeleton) return 0;
  const armBones = new Set();
  top.skeleton.bones.forEach((b, i) => { if (/^(Left|Right)(Arm|ForeArm|Hand|Shoulder)$/i.test(b.name || '')) armBones.add(i); });
  const isArm = new Uint8Array(sk.count);
  for (let i = 0; i < sk.count; i++) {
    let w = 0;
    for (let k = 0; k < 4; k++) if (armBones.has(sk.getComponent(i, k))) w += sw.getComponent(i, k);
    isArm[i] = w > 0.5 ? 1 : 0;
  }
  const pos = g.attributes.position;
  const wide = new Uint8Array(pos.count);
  for (let i = 0; i < pos.count; i++) wide[i] = (Math.abs(pos.getX(i)) > 0.225 || pos.getY(i) > 1.52) ? 1 : 0;
  const idx = g.index.array, out = [];
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i], b = idx[i + 1], c = idx[i + 2];
    if (wide[a] || wide[b] || wide[c]) continue;
    if (isArm[a] && isArm[b] && isArm[c]) continue;
    out.push(a, b, c);
  }
  if (!out.length) return 0;
  g.setIndex(new THREE.Uint32BufferAttribute(out, 1));
  g.computeVertexNormals();
  addSleeves(root, top.skeleton.bones);
  return idx.length - out.length;
}

// cream sleeve to the elbow, rolled cuff, then bare forearm skin down to the wrist.
// The arm is measured shoulder -> hand, which holds whichever way the bone chain is oriented.
function attachToBone(mesh, bone) {
  mesh.updateMatrix();
  const inv = new THREE.Matrix4().copy(bone.matrixWorld).invert();
  const m = new THREE.Matrix4().multiplyMatrices(inv, mesh.matrixWorld);
  m.decompose(mesh.position, mesh.quaternion, mesh.scale);
  bone.add(mesh);
}

function addSleeves(root, boneList) {
  const byName = {};
  for (const b of boneList) byName[b.name] = b;
  const shirt = new THREE.MeshStandardMaterial({ color: new THREE.Color('#efe4cd'), roughness: 0.88 });
  const roll = new THREE.MeshStandardMaterial({ color: new THREE.Color('#e8dcc2'), roughness: 0.9 });
  const skin = new THREE.MeshStandardMaterial({ color: new THREE.Color('#8d5a37'), roughness: 0.74 });
  const dbg = [];
  for (const side of ['Left', 'Right']) {
    const up = byName[side + 'Arm'], lo = byName[side + 'ForeArm'], hand = byName[side + 'Hand'];
    if (!up || !hand) continue;
    const a = up.getWorldPosition(new THREE.Vector3());
    const c = hand.getWorldPosition(new THREE.Vector3());
    dbg.push(side + ' ' + a.toArray().map((x) => +x.toFixed(2)).join(',') + ' -> ' + c.toArray().map((x) => +x.toFixed(2)).join(','));
    const dir = c.clone().sub(a);
    const len = dir.length();
    if (len < 0.05) continue;
    dir.normalize();
    const elbow = a.clone().addScaledVector(dir, len * 0.55);
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.056, len * 0.55, 18, 1, true), shirt);
    sleeve.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    sleeve.position.copy(a).addScaledVector(dir, len * 0.275);
    sleeve.castShadow = true;
    (root.parent || root).add(sleeve);
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.016, 12, 24), roll);
    cuff.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
    cuff.position.copy(elbow);
    cuff.castShadow = true;
    (root.parent || root).add(cuff);
    const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.041, len * 0.47, 16, 1, true), skin);
    fore.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    fore.position.copy(elbow).addScaledVector(dir, len * 0.235);
    fore.castShadow = true;
    (root.parent || root).add(fore);
  }
  window.__sleeveDbg = dbg;
}

// short dark hair over the skull, replacing the avatar's hat-and-long-hair mesh.
// Anchored on the Head bone with fixed metric sizes: a skinned head's Box3 is not trustworthy.
export function addHair(root, meshes, look = {}) {
  let headBone = null; root.traverse((o) => { if (!headBone && /^Head$/i.test(o.name || '')) headBone = o; });
  if (!headBone) return null;
  const hy = headBone.getWorldPosition(new THREE.Vector3()).y;
  const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(look.hair || '#1c120c'), roughness: 0.95, metalness: 0.0, envMapIntensity: 0.15 });

  // the crop is a shell that follows the skull: it keeps the back and sides down to the ears
  // and rises at the front to a hairline above the brow, instead of sitting on top like a cap
  const base = new THREE.SphereGeometry(1, 34, 26);
  const pos = base.attributes.position, idx = base.index.array;
  const hairline = (z) => (z > 0 ? 0.24 - 0.66 * z : -0.44 - 0.20 * -z);
  const keep = [];
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i], b2 = idx[i + 1], c = idx[i + 2];
    const cz = (pos.getZ(a) + pos.getZ(b2) + pos.getZ(c)) / 3;
    const cy = (pos.getY(a) + pos.getY(b2) + pos.getY(c)) / 3;
    if (cy > hairline(cz)) keep.push(a, b2, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', pos.clone());
  if (base.attributes.normal) g.setAttribute('normal', base.attributes.normal.clone());
  g.setIndex(keep);
  const hair = new THREE.Mesh(g, mat);
  hair.scale.set(0.104, 0.121, 0.110);
  hair.position.set(0, hy + 0.046, -0.006);
  hair.castShadow = true;
  const grp = new THREE.Group();
  grp.add(hair);
  (root.parent || root).add(grp);
  grp.updateMatrixWorld(true);
  attachWorld(root, grp, headBone);
  return grp;
}

// a trimmed moustache, modelled rather than borrowed from the avatar's full beard
export function addMoustache(root, meshes, look = {}) {
  let headBone = null; root.traverse((o) => { if (!headBone && /^Head$/i.test(o.name || '')) headBone = o; });
  if (!headBone) return null;
  const hy = headBone.getWorldPosition(new THREE.Vector3()).y;
  const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(look.hair || '#1c120c'), roughness: 0.95 });
  const g = new THREE.Group();
  for (const sgn of [-1, 1]) {
    const half = new THREE.Mesh(new THREE.CapsuleGeometry(0.0095, 0.032, 4, 10), mat);
    half.rotation.z = Math.PI / 2;
    half.rotation.y = sgn * 0.30;
    half.position.set(sgn * 0.021, hy + 0.002, 0.081);
    half.scale.set(1, 1, 0.7);
    half.castShadow = true;
    g.add(half);
  }
  (root.parent || root).add(g);
  return g;
}

// a collar that covers the bow tie the avatar arrives with
export function addCollar(root, meshes, look = {}) {
  const head = meshes['Wolf3D_Head'];
  if (!head) return null;
  let hb = null; root.traverse((o) => { if (!hb && /^Head$/i.test(o.name || '')) hb = o; });
  const headBoneY = hb ? hb.getWorldPosition(new THREE.Vector3()).y : 1.505;
  const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(look.shirt || '#efe4cd'), roughness: 0.85 });
  const c = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.013, 12, 28), mat);
  c.rotation.x = Math.PI / 2;
  c.scale.set(1.02, 1.10, 1.0);
  c.position.set(0, (headBoneY || 1.5) - 0.085, 0.006);
  c.castShadow = true;
  (root.parent || root).add(c);
  let neck = null; root.traverse((o) => { if (!neck && /^Neck$/i.test(o.name || '')) neck = o; });
  // world space: the neck bone carries a scale
  return c;
}

// a trimmed moustache, modelled rather than borrowed from the avatar's full beard

// the set mundu: the Kerala two piece. A white mundu with the kasavu border, like the men's, and a
// white top with the gold edged pallu over one shoulder, its pleats fanned down the back.
export function addSetMundu(root, look = {}) {
  const skirt = addMundu(root, look);

  const box = new THREE.Box3().setFromObject(root);
  const H = box.max.y - box.min.y;
  let hips = null, chest = null, top = null;
  root.traverse((o) => {
    if (!hips && /^Hips$/i.test(o.name || '')) hips = o;
    if (!chest && /^(Spine2|Chest|UpperChest)$/i.test(o.name || '')) chest = o;
    if (!top && o.name === 'Wolf3D_Outfit_Top') top = o;
  });
  const hipY = hips ? hips.getWorldPosition(new THREE.Vector3()).y : box.min.y + H * 0.52;
  const chestY = chest ? chest.getWorldPosition(new THREE.Vector3()).y : box.min.y + H * 0.72;
  const shoulderY = chestY + H * 0.085;

  // how far the torso cloth actually sticks out, so the pallu lies on the body and not inside it
  const radii = [];
  if (top && top.geometry && top.geometry.attributes.position) {
    const pos = top.geometry.attributes.position, m = top.matrixWorld, n = pos.count;
    const v = new THREE.Vector3();
    for (let y = box.min.y + H * 0.38; y <= shoulderY + H * 0.02; y += H * 0.025) {
      let mx = 0;
      for (let i = 0; i < n; i += 2) {
        v.set(pos.getX(i), pos.getY(i), pos.getZ(i)).applyMatrix4(m);
        if (Math.abs(v.y - y) > H * 0.018) continue;
        if (Math.abs(v.x) > H * 0.075) continue;
        const rr = Math.hypot(v.x, v.z);
        if (rr > mx) mx = rr;
      }
      if (mx > 0) radii.push([y, mx]);
    }
  }
  const radAt = (y) => {
    if (!radii.length) return H * 0.112;
    if (y <= radii[0][0]) return radii[0][1];
    for (let i = 1; i < radii.length; i++) {
      if (y <= radii[i][0]) {
        const a = radii[i - 1], b = radii[i];
        return a[1] + (b[1] - a[1]) * ((y - a[0]) / Math.max(1e-6, b[0] - a[0]));
      }
    }
    return radii[radii.length - 1][1];
  };
  const rOf = (y) => Math.min(H * 0.16, Math.max(H * 0.075, radAt(y))) + H * 0.006;

  // one continuous panel of cloth: tucked at her right waist, up across the chest, over the left
  // shoulder, then down the back to the right waist, with the pleats fanned inside it
  const KEYS = [
    [-0.55, hipY + H * 0.010, H * 0.150],
    [-0.18, hipY + H * 0.105, H * 0.145],
    [ 0.24, chestY + H * 0.030, H * 0.130],
    [ 0.60, shoulderY - H * 0.012, H * 0.105],
    [ 0.95, shoulderY + H * 0.014, H * 0.095],
    [ 1.30, shoulderY - H * 0.022, H * 0.105],
    [ 1.75, chestY + H * 0.020, H * 0.130],
    [ 2.10, hipY + H * 0.120, H * 0.145],
    [ 2.40, hipY + H * 0.010, H * 0.150],
  ];
  const S = [];
  for (let k = 0; k < KEYS.length - 1; k++) {
    const steps = 8;
    for (let i = 0; i < steps; i++) {
      const t = i / steps, u = t * t * (3 - 2 * t);
      S.push([KEYS[k][0] + (KEYS[k + 1][0] - KEYS[k][0]) * u,
              KEYS[k][1] + (KEYS[k + 1][1] - KEYS[k][1]) * u,
              KEYS[k][2] + (KEYS[k + 1][2] - KEYS[k][2]) * u]);
    }
  }
  S.push(KEYS[KEYS.length - 1].slice());
  const arc = S.map(([phi, y]) => phi * rOf(y));

  const clothMat = flat(look.cloth || '#f6f1e2', 0.9);
  const borderMat = flat(look.border || '#c19a3c', 0.7);
  clothMat.side = THREE.DoubleSide; borderMat.side = THREE.DoubleSide;
  const g = new THREE.Group();
  g.name = 'pallu';

  // a strip of cloth `wf` of the panel width wide, its middle `off` widths across from the centreline
  const strip = (off, wf, mat, lift) => {
    const P = (i, d) => {
      const phi = S[i][0], y = S[i][1];
      const r = rOf(y) + lift;
      const i0 = Math.max(0, i - 1), i1 = Math.min(S.length - 1, i + 1);
      const da = arc[i1] - arc[i0], dy = S[i1][1] - S[i0][1];
      const len = Math.hypot(da, dy) || 1;
      const pa = dy / len, py = -da / len;         // unit perpendicular, measured across the cloth
      return [r * Math.sin(phi) + Math.cos(phi) * pa * d, y + py * d, r * Math.cos(phi) - Math.sin(phi) * pa * d];
    };
    const pos = [];
    for (let i = 0; i < S.length - 1; i++) {
      const w0 = S[i][2], w1 = S[i + 1][2];
      const a0 = P(i, (off - wf * 0.5) * w0), b0 = P(i, (off + wf * 0.5) * w0);
      const a1 = P(i + 1, (off - wf * 0.5) * w1), b1 = P(i + 1, (off + wf * 0.5) * w1);
      pos.push(...a0, ...a1, ...b0, ...b0, ...a1, ...b1);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true; m.receiveShadow = true;
    g.add(m);
    return m;
  };

  if (look.pallu === false) { root.add(g); return { skirt, pallu: g }; }
  const L = H * 0.005;
  strip(0, 1.0, clothMat, L);                       // the panel itself
  strip(-0.5, 0.09, borderMat, L * 1.4);            // gold border down one long edge
  strip(0.5, 0.09, borderMat, L * 1.4);             // and the other
  for (const o of [-0.36, -0.18, 0, 0.18, 0.36]) strip(o, 0.055, clothMat, L * 1.8);  // the folds

  root.add(g);
  return { skirt, pallu: g };
}

// A cotton shawl over both shoulders, hanging down the front and lying on the body. Built as a
// lathe whose radius is measured off the garment at each height, so it sits on the cloth instead
// of floating. phi 0 is +z (the way the characters face), so the opening is at the front centre.
export function addShawl(root, look = {}) {
  const box = new THREE.Box3().setFromObject(root);
  const H = box.max.y - box.min.y;
  let chest = null, hips = null, top = null;
  root.traverse((o) => {
    if (!chest && /^(Spine2|Chest|UpperChest)$/i.test(o.name || '')) chest = o;
    if (!hips && /^Hips$/i.test(o.name || '')) hips = o;
    if (!top && /Wolf3D_Outfit_Top|Wolf3D_Body/.test(o.name || '')) top = o;
  });
  const hipY = hips ? hips.getWorldPosition(new THREE.Vector3()).y : box.min.y + H * 0.52;
  const chestY = chest ? chest.getWorldPosition(new THREE.Vector3()).y : box.min.y + H * 0.72;
  const shoulderY = chestY + H * 0.085;

  // measure the body radius at each height from the garment's own vertices
  const samples = [];
  if (top && top.geometry && top.geometry.attributes.position) {
    const pos = top.geometry.attributes.position, m = top.matrixWorld, n = pos.count;
    const v = new THREE.Vector3();
    for (let y = box.min.y + H * 0.35; y <= shoulderY + H * 0.03; y += H * 0.02) {
      let mx = 0;
      for (let i = 0; i < n; i += 2) {
        v.set(pos.getX(i), pos.getY(i), pos.getZ(i)).applyMatrix4(m);
        if (Math.abs(v.y - y) > H * 0.016) continue;
        if (Math.abs(v.x) > H * 0.085) continue;
        const rr = Math.hypot(v.x, v.z);
        if (rr > mx) mx = rr;
      }
      if (mx > 0) samples.push([y, mx]);
    }
  }
  const radAt = (y) => {
    if (!samples.length) return H * 0.105;
    if (y <= samples[0][0]) return samples[0][1];
    for (let i = 1; i < samples.length; i++) {
      if (y <= samples[i][0]) {
        const a = samples[i - 1], b = samples[i];
        return a[1] + (b[1] - a[1]) * ((y - a[0]) / Math.max(1e-6, b[0] - a[0]));
      }
    }
    return samples[samples.length - 1][1];
  };

  const pts = [];
  const topY = shoulderY + H * 0.004;
  const botY = hipY + H * 0.010;
  const N = 14;
  for (let i = 0; i <= N; i++) {
    const y = topY + (botY - topY) * (i / N);
    const r = Math.min(H * 0.15, Math.max(H * 0.07, radAt(y))) + H * 0.011;
    pts.push(new THREE.Vector2(r, y));
  }
  const mat = flat(look.shawl || '#ded6c2', 0.95);
  mat.side = THREE.DoubleSide;
  const gap = 0.62;                                   // the opening at the front centre
  const sh = new THREE.Mesh(new THREE.LatheGeometry(pts, 30, gap, Math.PI * 2 - gap * 2), mat);
  sh.name = 'shawl';
  sh.castShadow = true; sh.receiveShadow = true;
  // a dull border along the bottom edge, so the cloth has a finished hem
  const hemPts = pts.slice(-2).map((p) => new THREE.Vector2(p.x + H * 0.001, p.y));
  const hem = new THREE.Mesh(new THREE.LatheGeometry(hemPts, 30, gap, Math.PI * 2 - gap * 2), flat(look.shawlHem || '#b9ae95', 0.9));
  hem.material.side = THREE.DoubleSide;
  hem.name = 'shawlHem';
  root.add(sh); root.add(hem);
  return sh;
}
