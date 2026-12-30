// The film's cast on the clean character path: the approved avatars, dressed the way the approved
// line-ups were dressed, so the shots and the line-ups show the same people.
// owner = rpm_m6, helper = rpm_m3, woman = rpm_f5. This mirrors filmchar.html.
import * as THREE from 'three';
import { addMundu, addSetMundu, addClothSleeves } from './rpmdress.js';

// THE FILM HAS THREE PEOPLE AND NOBODY ELSE: the owner, the helper, and the woman. The shot data
// still carries the older character names from the drafts, and those names used to pull raw pack
// avatars out of the pack - which is how a blond bearded man and a fair-haired woman ended up in a
// Kerala tea shop. Every name now resolves to one of the three approved models by role, and there
// is no name left that can reach another avatar.
export const FILM_MODEL = {
  // the owner: dark hair, moustache, cream tee
  babu: 'rpm_m6.glb',
  // the helper is the same body as the owner, not a second downloaded boy. One model, two men,
  // told apart by hair and by what they do (main, 23:14).
  babu_young: 'rpm_m6.glb', soman: 'rpm_m6.glb', kunhappu: 'rpm_m6.glb',
  dasan: 'rpm_m6.glb', john: 'rpm_m6.glb', philip: 'rpm_m6.glb',
  // the woman: dark hair, mundu
  suni: 'rpm_f5.glb', mani: 'rpm_f5.glb',
};

// who each draft name actually is. Two men share a model, so the model file is not the identity:
// the person is. The dedupe in shotbase keys on this.
export const FILM_PERSON = {
  babu: 'owner',
  babu_young: 'helper', soman: 'helper', kunhappu: 'helper',
  dasan: 'helper', john: 'helper', philip: 'helper',
  suni: 'woman', mani: 'woman',
};

// the helper: the owner's body, a button shirt, no moustache, and a hair tone of his own
const HELPER = { shortSleeve: false, moustache: false, hairTone: '#4a3423' };

const ROLE = {
  babu: { shortSleeve: true, hair: 'rpm_m6.glb', moustache: true }, // the approved sheet was shot with shortsleeve=1
  babu_young: HELPER, soman: HELPER, kunhappu: HELPER,
  dasan: HELPER, john: HELPER, philip: HELPER,
  suni: { woman: true }, mani: { woman: true },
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

  // ONE WARDROBE FOR THE WHOLE CAST. Every avatar in the pack ships the same slots: a top, a pair
  // of modern trousers, footwear, and on most of them a pair of spectacles. Recolouring the top and
  // hanging the mundu over the body's legs left the trousers mesh and the glasses still drawing, so
  // whichever man was not the owner came out as the avatar he was downloaded as (a boy in jeans and
  // glasses) standing in a tea shop. The trousers are hidden because the mundu is the legwear now,
  // and the glasses are hidden because nobody in this cast wears them.
  ch.root.traverse((o) => {
    if (o.name === 'Wolf3D_Outfit_Top') o.material = new THREE.MeshStandardMaterial({ color: new THREE.Color('#c9bd9e'), roughness: 0.97, metalness: 0 });
    // CHEPPAL, NOT BARE FEET. Hiding this mesh removed the feet with it, because the foot geometry
    // lives inside the footwear mesh, and giving it the body's skin material turned it into a pink
    // slipper. A man in a mundu at a village tea shop wears leather cheppal, so the mesh stays and
    // is recoloured to dark brown leather. Recoloured in place: a replacement material compiles a
    // new shader and stalls the frame.
    // the footwear mesh will not travel with the foot in this pipeline, so it goes, and the mundu
    // is taken down to the floor instead: no shoes on the ground beside a man, no gap at the ankle.
    if (o.name === 'Wolf3D_Outfit_Footwear') o.visible = false;
    if (/^(Wolf3D_Outfit_Bottom|Wolf3D_Glasses)$/.test(o.name || '')) o.visible = false;
    // the helper has no moustache, and his hair is a shade off the owner's so the two men read as
    // two men rather than as one man twice
    if (look.moustache !== true && o.name === 'Wolf3D_Beard') o.visible = false;
    // recoloured in place, not replaced: a new material means a new shader program, and under this
    // renderer that compile stalls the frame for a minute
    if (look.hairTone && o.name === 'Wolf3D_Hair' && o.material && o.material.color) {
      o.material.color.set(look.hairTone);
    }
  });

  if (look.shortSleeve) {
    // Cut the sleeve at the elbow in world space, not by bone weight. The weight cut took every
    // triangle the forearm and hand bones carry, which is the whole sleeve on this rig, and left a
    // loose cuff ring floating at the wrist. A plane through the elbow joint keeps the sleeve that
    // covers the upper arm and stops it just above the elbow, which is what the approved sheet shows.
    ch.root.updateMatrixWorld(true);
    const bones = {};
    ch.root.traverse((o) => { if (o.isBone) bones[o.name] = o; });
    const side = (a, b) => {
      const up = bones[a], lo = bones[b];
      if (!up || !lo) return null;
      const p0 = up.getWorldPosition(new THREE.Vector3());
      const p1 = lo.getWorldPosition(new THREE.Vector3());
      const dir = p1.clone().sub(p0);
      const len = dir.length();
      return { p0, dir: dir.normalize(), len };
    };
    // the sleeve is a tube that follows the whole arm, so a single axis measured at the shoulder
    // misses it below the elbow, where the forearm swings away. Walk the arm as a chain instead:
    // shoulder, elbow, wrist. A triangle is dropped when its nearest point on that chain sits past
    // the elbow, which cuts the sleeve just above the elbow wherever the arm is pointing.
    const chain = (a, b, c) => {
      const A = bones[a], B = bones[b], Cc = bones[c];
      if (!A || !B) return null;
      const p0 = A.getWorldPosition(new THREE.Vector3());
      const p1 = B.getWorldPosition(new THREE.Vector3());
      const p2 = Cc ? Cc.getWorldPosition(new THREE.Vector3()) : null;
      return { pts: p2 ? [p0, p1, p2] : [p0, p1] };
    };
    const chains = [chain('LeftArm', 'LeftForeArm', 'LeftHand'), chain('RightArm', 'RightForeArm', 'RightHand')].filter(Boolean);
    // nearest point on a polyline: returns the arc length at that point and the distance to it
    const nearest = (ch2, p) => {
      let bestS = 0, bestD = Infinity, acc = 0;
      for (let i = 0; i < ch2.pts.length - 1; i++) {
        const a = ch2.pts[i], b = ch2.pts[i + 1];
        const ab = b.clone().sub(a); const L = ab.length(); if (L < 1e-6) continue;
        const t = Math.max(0, Math.min(1, p.clone().sub(a).dot(ab) / (L * L)));
        const q = a.clone().addScaledVector(ab, t);
        const d = p.distanceTo(q);
        if (d < bestD) { bestD = d; bestS = acc + t * L; }
        acc += L;
      }
      return { s: bestS, d: bestD };
    };
    const tops = [];
    ch.root.traverse((o) => { if (/outfit_top/i.test(o.name || '') && o.geometry && o.geometry.index) tops.push(o); });
    const v = new THREE.Vector3();
    for (const top of tops) {
      const g = top.geometry, idx = g.index.array, keep = [];
      for (let i = 0; i < idx.length; i += 3) {
        const c = new THREE.Vector3();
        for (let k = 0; k < 3; k++) { top.getVertexPosition(idx[i + k], v); c.add(v); }
        c.multiplyScalar(1 / 3).applyMatrix4(top.matrixWorld);
        let drop = false;
        for (const ch2 of chains) {
          const up = ch2.pts[0].distanceTo(ch2.pts[1]);      // the upper arm's own length
          const n = nearest(ch2, c);
          if (n.d < 0.13 && n.s > up * 0.60) { drop = true; break; }
        }
        if (!drop) keep.push(idx[i], idx[i + 1], idx[i + 2]);
      }
      g.setIndex(new THREE.Uint32BufferAttribute(keep, 1));
      // the dropped triangles leave a serrated edge; pulling the vertices that sit just past the
      // cut back onto it straightens that edge into a line, without the long stretched panels a
      // clamp on its own produced when the whole forearm sleeve was dragged onto the plane
      {
        const pos = g.attributes.position;
        const inv = top.matrixWorld.clone().invert();
        const w = new THREE.Vector3();
        for (let i = 0; i < pos.count; i++) {
          w.set(pos.getX(i), pos.getY(i), pos.getZ(i)).applyMatrix4(top.matrixWorld);
          for (const ch2 of chains) {
            const up = ch2.pts[0].distanceTo(ch2.pts[1]);
            const dir = ch2.pts[1].clone().sub(ch2.pts[0]).normalize();
            const rel = w.clone().sub(ch2.pts[0]);
            const along = rel.dot(dir);
            const off = rel.addScaledVector(dir, -along).length();
            const cutS = up * 0.60;
            if (off < 0.13 && along > cutS && along < cutS + 0.07) {
              const c = w.clone().addScaledVector(dir, cutS - along).applyMatrix4(inv);
              pos.setXYZ(i, c.x, c.y, c.z);
              break;
            }
          }
        }
        pos.needsUpdate = true;
      }
      g.computeVertexNormals();
      window.__filmDbg.cut = idx.length - keep.length;
      window.__filmDbg.sleeves = addClothSleeves(ch.root, {});
    }
    // (a hem ring was tried here: on this rig it reads as a hoop standing off the sleeve, so the
    // sleeve keeps its cut edge and the fix belongs in the cut itself, not in a ring laid on top)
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
  window.__hemY = m.minY + m.H * 0.004;   // to the floor: the cast has no footwear to stand on
  window.__filmDbg.hemY = +window.__hemY.toFixed(3);
  window.__filmDbg.H = +m.H.toFixed(3);
  // the cloth has a tone of its own: at #f6f1e2 a white mundu in daylight clipped to paper with no folds
  const LOOK = { cloth: '#c3b795', border: '#a8842e', mundu: true, shoe: '#3a2a1e', skin: look.woman ? '#8a5433' : undefined };
  // the woman goes through the same cloth path as the men: her garment was still the old rigid
  // cylinder, which is why she read as a modern woman in a tube skirt standing in a village shop
  if (look.woman) {
    addMundu(ch.root, { ...LOOK, pallu: false });
    // SLEEVES: TRIED AND REVERTED. A cylinder parented to the upper-arm bone inflates into a puffed
    // sleeve the size of a bolster, whatever scale compensation is applied, because the RPM rig's
    // bones carry a scale the mesh inherits. The woman keeps her avatar's own top for now; giving her
    // sleeves needs a sleeve built the way the mundu was, as a cloth surface deformed from the bone
    // each frame, not a mesh parented under it.

  }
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
