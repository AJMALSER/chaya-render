// Dressing the Ready Player Me base for this film.
//
// The avatar arrives in a hat, bow tie, waistcoat, jacket with a rose, and baked textures. This
// keeps the head, hands and skeleton that make it a real person, and puts the film's clothes on:
// flat cream cloth, no accessories, a mundu wrapped at the waist with a fold and pleats, hem
// above the ankle so the feet and lower legs show.
import * as THREE from 'three';

const flat = (c, rough = 0.85) => new THREE.MeshStandardMaterial({
  color: new THREE.Color(c), roughness: rough, metalness: 0.0, envMapIntensity: 0.25,
});

// drop the small connected components that are accessories (the bow tie, the rose, the pocket
// square): they are separate islands of geometry inside the garment mesh
function stripSmallIslands(mesh, keepFraction = 0.18) {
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
  // the beard mesh also carries the moustache; keep it only when the role wants one
  for (const m of byMat(/beard/i)) m.visible = look.moustache !== false;

  // skin: keep the head texture (it carries lips, brows and nostrils) and tint it per character
  const skinTint = new THREE.Color(look.skin || '#b9784f');
  for (const nm of ['Wolf3D_Head', 'Wolf3D_Body']) {
    const m = meshes[nm];
    if (!m) continue;
    const mat = m.material.clone();
    mat.color = skinTint.clone().multiplyScalar(1.0);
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

  addHair(root, meshes, look);
  addCollar(root, meshes, look);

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

  const cloth = flat(look.cloth || '#f2ecdb', 0.9);
  const border = flat(look.border || '#c19a3c', 0.7);
  const top = hipY + H * 0.045;
  const hem = box.min.y + H * 0.075;               // the feet and the lower shin stay visible
  const len = Math.max(0.2, top - hem);
  const g = new THREE.Group();
  g.name = 'mundu';

  // the wrap: wider at the hem than at the waist, flattened front to back
  const wrap = new THREE.Mesh(new THREE.CylinderGeometry(H * 0.105, H * 0.125, len, 40, 1, true), cloth);
  wrap.scale.set(1, 1, 0.78);
  wrap.position.y = -len / 2;
  wrap.castShadow = true;
  g.add(wrap);

  // the kasavu border at the hem
  const band = new THREE.Mesh(new THREE.CylinderGeometry(H * 0.1255, H * 0.1265, H * 0.030, 40, 1, true), border);
  band.scale.set(1, 1, 0.78);
  band.position.y = -len + H * 0.015;
  g.add(band);

  // the fold: a flat panel down the front, and pleats beside it
  const panel = new THREE.Mesh(new THREE.BoxGeometry(H * 0.115, len * 0.92, H * 0.012), cloth);
  panel.position.set(-H * 0.010, -len * 0.52, H * 0.082);
  panel.rotation.z = 0.03;
  panel.castShadow = true;
  g.add(panel);
  for (let i = 0; i < 3; i++) {
    const pl = new THREE.Mesh(new THREE.BoxGeometry(H * 0.020, len * 0.90, H * 0.010), cloth);
    pl.position.set(H * 0.030 + i * H * 0.021, -len * 0.52, H * 0.078 - i * H * 0.004);
    pl.rotation.z = -0.05 - i * 0.02;
    g.add(pl);
  }

  // the tuck at the waist
  const tuck = new THREE.Mesh(new THREE.CylinderGeometry(H * 0.107, H * 0.109, H * 0.028, 40), cloth);
  tuck.scale.set(1, 1, 0.80);
  tuck.position.y = -H * 0.010;
  g.add(tuck);

  const holder = new THREE.Group();
  holder.position.copy(hips ? hips.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3(0, hipY, 0));
  // the group is placed in world space, so undo the root transform
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  holder.position.applyMatrix4(inv);
  holder.add(g);
  root.add(holder);
  return g;
}

// short dark hair over the skull, replacing the avatar's hat-and-long-hair mesh
export function addHair(root, meshes, look = {}) {
  const head = meshes['Wolf3D_Head'];
  if (!head) return null;
  const box = new THREE.Box3().setFromObject(head);
  const h = box.max.y - box.min.y;
  const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(look.hair || '#1c120c'), roughness: 0.98, metalness: 0.0 });
  const g = new THREE.Group();
  const cap = new THREE.Mesh(new THREE.SphereGeometry(1, 26, 18, 0, Math.PI * 2, 0, Math.PI * 0.62), mat);
  cap.scale.set(h * 0.30, h * 0.26, h * 0.32);
  cap.position.set(0, box.max.y - h * 0.16, -h * 0.01);
  cap.castShadow = true;
  g.add(cap);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9 - 0.5) * 2.3;
    const c = new THREE.Mesh(new THREE.SphereGeometry(h * 0.055, 10, 8), mat);
    c.position.set(Math.sin(a) * h * 0.24, box.max.y - h * 0.13 + Math.cos(a) * h * 0.01, Math.cos(a) * h * 0.22);
    c.scale.set(1, 0.7, 0.9);
    g.add(c);
  }
  root.add(g);
  let headBone = null; root.traverse((o) => { if (!headBone && /^Head$/i.test(o.name || '')) headBone = o; });
  if (headBone) headBone.attach(g);
  return g;
}

// a collar that covers the bow tie the avatar arrives with
export function addCollar(root, meshes, look = {}) {
  const head = meshes['Wolf3D_Head'];
  if (!head) return null;
  const box = new THREE.Box3().setFromObject(head);
  const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(look.shirt || '#efe4cd'), roughness: 0.85 });
  const c = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.026, 12, 30), mat);
  c.rotation.x = Math.PI / 2;
  c.scale.set(1.05, 1.25, 1.0);
  c.position.set(0, box.min.y + 0.045, 0.012);
  c.castShadow = true;
  root.add(c);
  let neck = null; root.traverse((o) => { if (!neck && /^Neck$/i.test(o.name || '')) neck = o; });
  if (neck) neck.attach(c);
  return c;
}
