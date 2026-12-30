// The film's cast on the clean character path: the approved avatars, dressed the way the approved
// line-ups were dressed, so the shots and the line-ups show the same people.
// owner = rpm_m6, helper = rpm_m3, woman = rpm_f5. This mirrors filmchar.html.
import * as THREE from 'three';
import { addMundu, addSetMundu } from './rpmdress.js';

export const FILM_MODEL = {
  babu: 'rpm_m6.glb',        // the owner
  babu_young: 'rpm_m3.glb',  // the helper
  soman: 'rpm_m1.glb', kunhappu: 'rpm_m2.glb', dasan: 'rpm_m4.glb', mani: 'rpm_m5.glb',
  john: 'rpm_m4.glb', philip: 'rpm_m5.glb', suni: 'rpm_f5.glb',
};

const ROLE = {
  babu: { shortSleeve: false, hair: 'rpm_m6.glb', moustache: true }, // the sleeve cut left a hole at the bicep: a whole shirt reads better than a torn one
  babu_young: { shortSleeve: false, hair: 'rpm_m6.glb' },
  suni: { woman: true },
};

export function filmLook(name) { return ROLE[name] || { shortSleeve: true }; }

function measure(ch) {
  const box = new THREE.Box3().setFromObject(ch.root);
  const H = box.max.y - box.min.y;
  let shoeTop = box.min.y + H * 0.055;
  ch.root.traverse((o) => {
    if (o.name !== 'Wolf3D_Outfit_Footwear') return;
    const p = o.geometry && o.geometry.attributes.position; if (!p) return;
    const m = o.matrixWorld; let mx = -1e9;
    for (let v = 0; v < p.count; v++) mx = Math.max(mx, m.elements[1]*p.getX(v) + m.elements[5]*p.getY(v) + m.elements[9]*p.getZ(v) + m.elements[13]);
    if (mx > shoeTop) shoeTop = mx;
  });
  return { H, shoeTop, minY: box.min.y };
}

export function filmDress(ch, name) {
  const look = filmLook(name);
  // the RPM avatars are modelled facing -z and the film's staging turns people by yaw assuming +z,
  // so the rig is turned round once here and every yaw in the shot data then means what it says
  ch.root.updateMatrixWorld(true);
  window.__filmDbg = { name, children: ch.root.children.map((c) => c.name || c.type) };

  ch.root.traverse((o) => {
    if (o.name === 'Wolf3D_Outfit_Top') o.material = new THREE.MeshStandardMaterial({ color: new THREE.Color('#efe4cd'), roughness: 0.9, metalness: 0 });
    if (o.name === 'Wolf3D_Outfit_Footwear') o.material = new THREE.MeshStandardMaterial({ color: new THREE.Color('#3a2a1e'), roughness: 0.85, metalness: 0 });
  });

  if (look.shortSleeve) {
    ch.root.traverse((o) => {
      if (o.name !== 'Wolf3D_Outfit_Top') return;
      const g = o.geometry, sk = g.attributes.skinIndex, sw = g.attributes.skinWeight || g.attributes.skinWeights;
      if (!g.index || !sk) { window.__filmDbg.noSkin = true; return; }
      const cut = new Set();
      o.skeleton.bones.forEach((bn, i) => { if (/^(Left|Right)(ForeArm|Hand|HandIndex1)$/.test(bn.name || '')) cut.add(i); });
      const idx = g.index.array, keep = [];
      for (let i = 0; i < idx.length; i += 3) {
        let drop = false;
        for (let k = 0; k < 3; k++) {
          const v = idx[i + k]; let best = -1, bw = 0;
          for (let j = 0; j < 4; j++) { const w = sw.getComponent(v, j); if (w > bw) { bw = w; best = sk.getComponent(v, j); } }
          if (cut.has(best)) { drop = true; break; }
        }
        if (!drop) keep.push(idx[i], idx[i + 1], idx[i + 2]);
      }
      g.setIndex(new THREE.Uint32BufferAttribute(keep, 1));
      g.computeVertexNormals();
      window.__filmDbg.cut = idx.length - keep.length;
    });
  }

  {
    const bodies = [];
    ch.root.traverse((o) => { if (o.name === 'Wolf3D_Body') bodies.push(o); });
    for (const b of bodies) {
      const g = b.geometry, sk = g.attributes.skinIndex, sw = g.attributes.skinWeight || g.attributes.skinWeights;
      if (!g.index || !sk) continue;
      const legBones = new Set();
      b.skeleton.bones.forEach((bn, i) => { if (/^(Left|Right)(UpLeg|Leg|Foot|ToeBase|Toe)$/.test(bn.name || '')) legBones.add(i); });
      const idx = g.index.array, keep = [];
      for (let i = 0; i < idx.length; i += 3) {
        let drop = false;
        for (let k = 0; k < 3; k++) {
          const v = idx[i + k]; let best = -1, bw = 0;
          for (let j = 0; j < 4; j++) { const w = sw.getComponent(v, j); if (w > bw) { bw = w; best = sk.getComponent(v, j); } }
          if (legBones.has(best)) { drop = true; break; }
        }
        if (!drop) keep.push(idx[i], idx[i + 1], idx[i + 2]);
      }
      g.setIndex(new THREE.Uint32BufferAttribute(keep, 1));
    }
  }

  ch.root.updateMatrixWorld(true);
  const m = measure(ch);
  window.__hemY = m.shoeTop + m.H * 0.006;
  window.__filmDbg.hemY = +window.__hemY.toFixed(3);
  window.__filmDbg.H = +m.H.toFixed(3);
  const LOOK = { cloth: '#f6f1e2', border: '#c19a3c', mundu: true, shoe: '#3a2a1e' };
  if (look.woman) addSetMundu(ch.root, { ...LOOK, pallu: false, fit: true });
  else addMundu(ch.root, LOOK);
  ch.root.updateMatrixWorld(true);
  ch.height = m.H;
  return ch;
}

// the avatars are modelled facing -z and the film's staging turns people by yaw assuming +z.
// pose() rewrites the rig, so the turn has to be applied after it, not before.
export function filmFlip(ch) {
  if (window.__filmNoFlip) return ch;
  // The avatar's own root carries the Z-up -> Y-up conversion, so adding to rotation.y does not
  // turn him about the world's vertical. A plain group with a clean rotation.y = PI does, and the
  // shot's yaw then goes on the group, which is the character's own space.
  const inner = ch.root;
  const wrap = new THREE.Group();
  wrap.name = 'filmChar';
  wrap.rotation.y = Math.PI;
  wrap.add(inner);
  ch.root = wrap;
  ch.inner = inner;
  wrap.updateMatrixWorld(true);
  window.__filmDbg.wrapped = true;
  return ch;
}
