// Procedural low-poly humanoid, built step by step with its own materials and a real skeleton.
//
// No imported mesh: the body is assembled from tapered primitives on a bone hierarchy, so every
// limb deforms by rotating a bone (skeletal animation), and skin, cloth, hair and shoes each carry
// their own material so the set's light and fog land on them the way they do on the rest of the
// scene. Proportions are the real ones: 1.72 m tall, shoulder 1.375, hip 0.87, knee 0.455.
import * as THREE from 'three';

const D2R = Math.PI / 180;

function mat(colour, rough, metal, extra = {}) {
  const c = new THREE.Color(colour);
  c.multiplyScalar(0.85);                 // the set's lamp is bright at arm's length
  const m = new THREE.MeshStandardMaterial({
    color: c, roughness: rough, metalness: metal,
    flatShading: true, ...extra,
  });
  return m;
}

// a tapered limb segment between two joints, as a low-sided cylinder
function segment(len, r0, r1, material, sides = 7) {
  const g = new THREE.CylinderGeometry(r1, r0, len, sides, 1, false);
  g.translate(0, -len / 2, 0);           // pivot at the top, so a bone rotation swings it
  const m = new THREE.Mesh(g, material);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

function bone(name, x, y, z) {
  const b = new THREE.Object3D();
  b.name = name;
  b.position.set(x, y, z);
  return b;
}

export function buildBody(spec = {}) {
  const S = {
    height: 1.72,
    skin: '#8a5b3a', hair: '#241a12', cloth: '#c9c2b2', cloth2: '#7a6a52',
    trousers: '#4a4136', shoe: '#241c14', build: 1, vest: false, mundu: false, towel: false,
    ...spec,
  };
  const h = S.height / 1.72;
  const Y = { ankle: 0.085, knee: 0.455, hip: 0.870, waist: 0.980, chest: 1.205, shoulder: 1.375, neck: 1.435, head: 1.575 };
  const W = { shoulder: 0.190 * S.build, hip: 0.100 * S.build };

  const mSkin = mat(S.skin, 0.62, 0.0);
  const mCloth = mat(S.cloth, 0.90, 0.0);
  const mCloth2 = mat(S.cloth2, 0.92, 0.0);
  const mTrouser = mat(S.trousers, 0.94, 0.0);
  const mHair = mat(S.hair, 0.55, 0.0);
  const mShoe = mat(S.shoe, 0.60, 0.0);

  const root = new THREE.Group();
  const bones = {};
  const add = (b, parent) => { (parent || root).add(b); bones[b.name] = b; bones[b.name.replace(/\./g, '')] = b; return b; };

  // ---- skeleton
  const hips = add(bone('Hips', 0, Y.hip * h, 0));
  const spine = add(bone('Spine', 0, (Y.waist - Y.hip) * h, 0), hips);
  const chest = add(bone('Chest', 0, (Y.chest - Y.waist) * h, 0), spine);
  const neck = add(bone('Neck', 0, (Y.neck - Y.chest) * h, 0), chest);
  const head = add(bone('Head', 0, (Y.head - Y.neck) * h, 0), neck);

  const arm = (side, sgn) => {
    const sh = add(bone('Shoulder.' + side, sgn * W.shoulder * 0.86, (Y.shoulder - Y.chest) * h, 0), chest);
    const up = add(bone('UpperArm.' + side, 0, 0, 0), sh);
    const lo = add(bone('LowerArm.' + side, 0, -0.280 * h, 0), up);
    const hd = add(bone('Hand.' + side, 0, -0.255 * h, 0), lo);
    return { sh, up, lo, hd };
  };
  const leg = (side, sgn) => {
    const hp = add(bone('UpperLeg.' + side, sgn * W.hip, 0, 0), hips);
    const kn = add(bone('LowerLeg.' + side, 0, -(Y.hip - Y.knee) * h, 0), hp);
    const ft = add(bone('Foot.' + side, 0, -(Y.knee - Y.ankle) * h, 0), kn);
    return { hp, kn, ft };
  };
  const L = arm('L', -1), R = arm('R', 1);
  const LL = leg('L', -1), RL = leg('R', 1);

  // ---- body: pelvis, torso, chest, neck, head, hair
  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(W.hip * 1.05, W.hip * 1.12, 0.20 * h, 8), mTrouser);
  pelvis.position.y = 0.02 * h; pelvis.castShadow = true; pelvis.receiveShadow = true; hips.add(pelvis);

  // torso: one tapered tube from hip to neck, so there is no seam or gap between waist and chest.
  // It hangs off the Spine bone and the chest rotation carries it, which is how a low-poly body
  // usually works: the silhouette stays closed and the bend reads at the waist.
  const torsoH = (Y.neck - Y.hip) * h;
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(W.shoulder * 0.98, W.hip * 1.30, torsoH, 8), mCloth);
  torso.scale.z = 0.74;
  torso.position.y = ((Y.neck + Y.hip) / 2 - Y.waist) * h;
  torso.castShadow = true; torso.receiveShadow = true; spine.add(torso);
  // shoulder caps, blended into the top of the tube
  for (const sgn of [-1, 1]) {
    const delt = new THREE.Mesh(new THREE.SphereGeometry(0.058 * h, 7, 6), mCloth);
    delt.position.set(sgn * W.shoulder * 0.80, (Y.shoulder - Y.waist) * h, 0);
    delt.scale.set(1, 0.9, 0.85);
    delt.castShadow = true; spine.add(delt);
  }
  // pelvis block, so the hip joint is covered
  const pelvisTop = new THREE.Mesh(new THREE.CylinderGeometry(W.hip * 1.30, W.hip * 1.18, 0.12 * h, 8), mTrouser);
  pelvisTop.scale.z = 0.78;
  pelvisTop.position.y = 0.055 * h; pelvisTop.castShadow = true; pelvis.add(pelvisTop);

  // shirt front panel and collar, so the chest is not one grey tube
  const placket = new THREE.Mesh(new THREE.BoxGeometry(0.05 * h, 0.34 * h, 0.012 * h), mCloth2);
  placket.position.set(0, -0.02 * h, W.shoulder * 0.95); chest.add(placket);
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.055 * h, 0.062 * h, 0.035 * h, 8), mCloth2);
  collar.position.y = (Y.neck - Y.chest) * h * 0.5; chest.add(collar);

  const neckH = (Y.head - 0.055 - Y.neck) * h;
  const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.047 * h, 0.058 * h, neckH + 0.05 * h, 7), mSkin);
  neckMesh.position.y = neckH / 2; neck.add(neckMesh);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.098 * h, 10, 8), mSkin);
  skull.scale.set(0.92, 1.12, 1.0);
  skull.position.y = 0.070 * h; skull.castShadow = true; skull.receiveShadow = true; head.add(skull);
  // jaw so the face is not a ball
  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.115 * h, 0.075 * h, 0.115 * h), mSkin);
  jaw.position.set(0, 0.014 * h, 0.012 * h); head.add(jaw);
  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.101 * h, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.62), mHair);
  hairCap.scale.set(0.95, 1.12, 1.02);
  hairCap.position.y = 0.073 * h; hairCap.castShadow = true; head.add(hairCap);
  // eyes: two dark discs, the only feature that reads at distance
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.012 * h, 6, 5), mat('#2a1c14', 0.35, 0.0));
    eye.position.set(sx * 0.032 * h, 0.074 * h, 0.088 * h); head.add(eye);
  }
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.014 * h, 0.035 * h, 5), mSkin);
  nose.rotation.x = Math.PI * 0.52; nose.position.set(0, 0.058 * h, 0.098 * h); head.add(nose);

  // ---- limbs
  for (const [a, sgn] of [[L, -1], [R, 1]]) {
    const upper = segment(0.280 * h, 0.056 * h, 0.046 * h, mCloth);
    a.up.add(upper);
    const fore = segment(0.255 * h, 0.046 * h, 0.038 * h, S.shortSleeve ? mSkin : mCloth);
    a.lo.add(fore);
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.055 * h, 0.10 * h, 0.075 * h), mSkin);
    hand.position.y = -0.045 * h; hand.castShadow = true; a.hd.add(hand);
    // elbow and shoulder joints, so the silhouette has no gap when the arm bends
    const el = new THREE.Mesh(new THREE.SphereGeometry(0.046 * h, 7, 6), mCloth);
    a.lo.add(el);
  }
  for (const [l] of [[LL], [RL]]) {
    const thigh = segment((Y.hip - Y.knee) * h, 0.082 * h, 0.062 * h, mTrouser);
    l.hp.add(thigh);
    const shin = segment((Y.knee - Y.ankle) * h, 0.062 * h, 0.046 * h, mTrouser);
    l.kn.add(shin);
    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.055 * h, 7, 6), mTrouser);
    l.kn.add(knee);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.085 * h, 0.06 * h, 0.21 * h), mShoe);
    foot.position.set(0, -0.012 * h, 0.055 * h); foot.castShadow = true; foot.receiveShadow = true; l.ft.add(foot);
  }

  // ---- Kerala dressing: a mundu wrapped at the waist, and a towel over the shoulder
  if (S.mundu) {
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.115 * h, 0.165 * h, 0.52 * h, 9, 1, true), mat('#e6ddc4', 0.95, 0.0, { side: THREE.DoubleSide }));
    skirt.position.y = -0.20 * h; skirt.castShadow = true; hips.add(skirt);
    const fold = new THREE.Mesh(new THREE.BoxGeometry(0.10 * h, 0.30 * h, 0.02 * h), mat('#d8cfb4', 0.95, 0.0));
    fold.position.set(0.02 * h, -0.16 * h, 0.155 * h); hips.add(fold);
  }
  if (S.vest) {
    const vest = new THREE.Mesh(new THREE.CylinderGeometry(W.shoulder * 1.04, W.hip * 1.06, 0.42 * h, 8, 1, true), mat(S.vestColour || '#b9ac93', 0.92, 0.0, { side: THREE.DoubleSide }));
    vest.position.y = -0.10 * h; vest.castShadow = true; chest.add(vest);
  }
  if (S.towel) {
    const towel = new THREE.Mesh(new THREE.BoxGeometry(0.075 * h, 0.52 * h, 0.02 * h), mat('#cfc6ae', 0.96, 0.0));
    towel.position.set(-0.13 * h, -0.20 * h, 0.10 * h); towel.rotation.z = 0.12; chest.add(towel);
  }

  const materials = { Skin: mSkin, Cloth: mCloth, Cloth2: mCloth2, Trousers: mTrouser, Hair: mHair, Shoe: mShoe };
  return { root, bones, materials, height: S.height };
}
