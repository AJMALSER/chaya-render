// The cast, in the style he asked for: a 3D cartoon reel - rounded chibi bodies, oversized
// heads, big white eyes with large dark pupils, a small brow, a mouth that opens for dialogue,
// tiny hands, flat colour clothing. No textures, no grit.
//
// Nothing here is skinned and nothing is retargeted: the body is a small hierarchy of rounded
// primitives with real pivots at the shoulders and hips, so an idle and a walk are a few sines
// on those pivots. That is what a cartoon needs and it cannot fall into a rest pose.
import * as THREE from 'three';

// the reference is moulded plastic: smooth, slightly glossy, flat colour
const mat = (color, rough = 0.42) => new THREE.MeshStandardMaterial({ color: new THREE.Color(color), roughness: rough, metalness: 0.0, envMapIntensity: 0.55 });

function capsule(r, len, material, radial = 14) {
  const g = new THREE.CapsuleGeometry(r, Math.max(0.0001, len), 6, radial);
  const m = new THREE.Mesh(g, material);
  m.castShadow = true;
  m.receiveShadow = false;
  return m;
}

function sphere(r, material, seg = 18) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.max(8, seg - 4)), material);
  m.castShadow = true;
  return m;
}

// spec: height, build, skin, shirt, trousers, hair, style bits
export function buildChibi(spec = {}) {
  const H = spec.height || 1.30;              // total height, head included
  const build = spec.build || 1.0;            // torso width multiplier
  const root = new THREE.Group();
  root.name = spec.name || 'chibi';

  const skinM = mat(spec.skin || '#c98d63', 0.5);
  const shirtM = mat(spec.shirt || '#e8ddc8');
  const trouserM = mat(spec.trousers || '#5a6f96');
  const shoeM = mat(spec.shoe || '#3a3128');
  const hairM = mat(spec.hair || '#20160f', 0.95);
  const darkM = mat('#1b1410', 0.95);
  const whiteM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42, metalness: 0, envMapIntensity: 0.5, emissive: 0x3a3a3a, emissiveIntensity: 0.30 });

  const headR = H * 0.225;
  const headY = H - headR - H * 0.002;
  const torsoR = H * 0.142 * build;
  const torsoLen = H * 0.150;
  const torsoY = H * 0.360;
  const hipY = H * 0.235;
  const legR = H * 0.062;
  const legLen = H * 0.128;
  const armR = H * 0.042;
  const armLen = H * 0.140;
  const shoulderY = H * 0.520;

  // ---- torso: a rounded barrel, slightly narrower at the waist
  const torso = capsule(torsoR, torsoLen, shirtM);
  torso.position.y = torsoY;
  torso.scale.set(1.0, 1.0, 0.82);
  root.add(torso);

  // mundu / trouser block over the hips
  const hips = capsule(torsoR * 0.95, H * 0.06, trouserM);
  hips.position.y = hipY + H * 0.02;
  hips.scale.set(1.0, 1.0, 0.86);
  root.add(hips);

  // ---- head
  const headG = new THREE.Group();
  headG.position.y = headY;
  root.add(headG);
  const head = sphere(headR, skinM, 24);
  head.scale.set(1.12, 0.98, 1.03);   // rounder and wider than tall, as in the reference
  headG.add(head);

  // ears
  for (const s of [-1, 1]) {
    const ear = sphere(headR * 0.20, skinM, 12);
    ear.position.set(s * headR * 0.96, -headR * 0.05, -headR * 0.02);
    headG.add(ear);
  }

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(headR * 0.34, headR * 0.40, H * 0.05, 14), skinM);
  neck.position.y = torsoY + torsoLen * 0.5 + H * 0.012;
  root.add(neck);

  // ---- face: big white eyes, large pupils, small brows, simple mouth
  const eyeR = headR * 0.340;
  const eyeX = headR * 0.420;
  const eyeY = -headR * 0.165;
  const eyeZ = headR * 0.80;
  const eyes = [];
  for (const s of [-1, 1]) {
    const e = sphere(eyeR, whiteM, 18);
    e.position.set(s * eyeX, eyeY, eyeZ);
    e.scale.set(1, 1.02, 0.62);
    e.castShadow = false;
    headG.add(e);
    const pupil = sphere(eyeR * 0.54, darkM, 16);
    pupil.position.set(s * eyeX, eyeY - eyeR * 0.02, eyeZ + eyeR * 0.58);
    pupil.scale.set(1, 1.05, 0.42);
    headG.add(pupil);
    const glint = sphere(eyeR * 0.24, new THREE.MeshBasicMaterial({ color: 0xffffff }), 12);
    glint.position.set(s * eyeX - eyeR * 0.26, eyeY + eyeR * 0.34, eyeZ + eyeR * 0.52);
    headG.add(glint);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(headR * 0.34, headR * 0.028, headR * 0.045), hairM);
    brow.position.set(s * eyeX, eyeY + eyeR * 1.22, eyeZ + eyeR * 0.08);
    brow.rotation.z = s * 0.03;
    headG.add(brow);
    eyes.push({ e, pupil });
  }

  const nose = sphere(headR * 0.10, skinM, 10);
  nose.position.set(0, -headR * 0.19, headR * 0.93);
  nose.scale.set(1, 0.8, 0.7);
  headG.add(nose);

  // the mouth opens: scale y from a line to an oval
  const mouthG = new THREE.Group();
  mouthG.position.set(0, -headR * 0.33, headR * 0.94);
  headG.add(mouthG);
  const mouthM = mat('#6d2b26', 0.8);
  const mouthParts = [];
  for (const [mx, my, ms] of [[-0.115, 0.020, 0.085], [0, -0.006, 0.105], [0.115, 0.020, 0.085]]) {
    const part = sphere(headR * ms, mouthM, 14);
    part.position.set(headR * mx, headR * my, 0);
    part.scale.set(1.15, 0.30, 0.45);
    mouthG.add(part);
    mouthParts.push(part);
  }

  // ---- hair, moustache, headwear: a few rounded shapes in flat colour
  const hair = new THREE.Group();
  headG.add(hair);
  const hairStyle = spec.hairStyle || 'short';
  if (hairStyle !== 'bald') {
    // a cap cut on a smooth sphere: high segment counts so the hairline is a clean curve, and a
    // row of small overlapping lobes along the front so the edge is a fringe, not a hard circle
    const capGeo = new THREE.SphereGeometry(headR * 1.035, 48, 32, 0, Math.PI * 2, 0, Math.PI * 0.52);
    {   // wave the bottom edge into a fringe: a straight cut reads as a helmet
      const pa = capGeo.attributes.position;
      for (let i = 0; i < pa.count; i++) {
        const x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i);
        if (y > -headR * 0.10) continue;
        const th = Math.atan2(x, z);
        const wave = Math.sin(th * 3.0) * 0.075 + Math.sin(th * 7.0 + 1.2) * 0.032;
        pa.setY(i, y + wave * headR * (y < -headR * 0.16 ? 1.0 : 0.35));
      }
      capGeo.computeVertexNormals();
    }
    const cap = new THREE.Mesh(capGeo, hairM);
    cap.position.set(0, headR * 0.305, -headR * 0.04);
    cap.rotation.x = -0.12;
    cap.scale.set(1.10, 1.0, 1.02);
    hair.add(cap);
    if (hairStyle === 'short') {
      const back = sphere(headR * 0.86, hairM, 18);
      back.scale.set(1.02, 0.72, 0.70);
      back.position.set(0, headR * 0.20, -headR * 0.46);
      hair.add(back);
    }
  }
  if (hairStyle === 'topknot') {
    const knot = sphere(headR * 0.20, hairM, 12);
    knot.position.set(0, headR * 1.06, -headR * 0.18);
    hair.add(knot);
  }
  if (spec.moustache) {
    for (const s of [-1, 1]) {
      const m = sphere(headR * 0.13, hairM, 12);
      m.scale.set(1.25, 0.55, 0.6);
      m.position.set(s * headR * 0.16, -headR * 0.26, headR * 0.92);
      headG.add(m);
    }
  }
  if (spec.beard) {
    const b = sphere(headR * 0.72, hairM, 16);
    b.scale.set(1.0, 0.62, 0.55);
    b.position.set(0, -headR * 0.52, headR * 0.42);
    headG.add(b);
  }
  if (spec.hat === 'cap') {
    const crown = new THREE.Mesh(new THREE.SphereGeometry(headR * 0.98, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), mat(spec.hatColor || '#2f4f8a'));
    crown.position.y = headR * 0.30;
    headG.add(crown);
    const peak = new THREE.Mesh(new THREE.BoxGeometry(headR * 1.1, headR * 0.07, headR * 0.5), mat(spec.hatColor || '#2f4f8a'));
    peak.position.set(0, headR * 0.34, headR * 0.82);
    headG.add(peak);
  }

  // ---- collar / buttons: two simple details, no more
  if (spec.collar) {
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(torsoR * 0.52, torsoR * 0.62, H * 0.03, 14), mat(spec.collar));
    collar.position.y = torsoY + torsoLen * 0.5 + torsoR * 0.55;
    root.add(collar);
  }
  if (spec.buttons) {
    for (let i = 0; i < 3; i++) {
      const b = sphere(H * 0.012, mat('#f2efe6'), 8);
      b.position.set(0, torsoY + H * 0.075 - i * H * 0.055, torsoR * 0.80);
      root.add(b);
    }
  }

  // ---- arms: pivot at the shoulder, capsule hanging down, tiny hand
  const arms = {};
  for (const s of [-1, 1]) {
    const side = s < 0 ? 'L' : 'R';
    const pivot = new THREE.Group();
    pivot.position.set(s * (torsoR * 0.78 + armR * 0.15), shoulderY - H * 0.030, 0);
    root.add(pivot);
    const upper = capsule(armR, armLen, shirtM);
    upper.position.y = -armLen * 0.5 - armR * 0.5;
    pivot.add(upper);
    const hand = sphere(H * 0.072, skinM, 14);
    hand.position.y = -armLen - armR * 1.0;
    hand.scale.set(1.0, 1.05, 0.92);
    pivot.add(hand);
    const thumb = sphere(H * 0.032, skinM, 10);
    thumb.position.set(s * -H * 0.055, -armLen - armR * 0.55, H * 0.030);
    pivot.add(thumb);
    arms[side] = { pivot, hand };
  }

  // ---- legs: pivot at the hip
  const legs = {};
  for (const s of [-1, 1]) {
    const side = s < 0 ? 'L' : 'R';
    const pivot = new THREE.Group();
    pivot.position.set(s * torsoR * 0.42, hipY, 0);
    root.add(pivot);
    const leg = capsule(legR, legLen, trouserM);
    leg.position.y = -legLen * 0.5 - legR * 0.4;
    pivot.add(leg);
    const foot = sphere(H * 0.055, shoeM, 12);
    foot.scale.set(1.0, 0.62, 1.35);
    foot.position.set(0, -legLen - legR * 0.9, H * 0.022);
    pivot.add(foot);
    legs[side] = { pivot, foot };
  }

  // ---- animation: idle by default, walk when the shot moves the character
  let open = 0;
  const api = {
    root, headG, arms, legs, height: H, headR,
    face: {
      mouth(v) { open = Math.max(0, Math.min(1, v)); },
      blink(v) {
        for (const { e, pupil } of eyes) { e.scale.y = 1.02 * (1 - v * 0.92); pupil.scale.y = 1.05 * (1 - v * 0.92); }
      },
    },
    update(t, opts = {}) {
      const walking = !!opts.walk;
      const sp = walking ? 6.2 : 1.5;
      const ph = t * sp + (opts.phase || 0);
      const swing = walking ? 0.62 : 0.045;
      arms.L.pivot.rotation.x = Math.sin(ph) * swing;
      arms.R.pivot.rotation.x = -Math.sin(ph) * swing;
      arms.L.pivot.rotation.z = 0.05 + (walking ? 0 : Math.sin(ph * 0.7) * 0.02);
      arms.R.pivot.rotation.z = -0.05 - (walking ? 0 : Math.sin(ph * 0.7) * 0.02);
      if (walking) {
        legs.L.pivot.rotation.x = Math.sin(ph) * 0.52;
        legs.R.pivot.rotation.x = -Math.sin(ph) * 0.52;
      } else {
        legs.L.pivot.rotation.x = 0;
        legs.R.pivot.rotation.x = 0;
      }
      // a hand that has to reach the face: the tea glass, the cup, the bite. The arm is short, so the
      // shoulder turns and the body leans a little; the hand ends up beside the mouth, not in the air.
      const sip = Math.max(0, Math.min(1, opts.sip || 0));
      if (sip > 0) {
        const a = arms[opts.sipSide === 'L' ? 'L' : 'R'];
        const sgn = opts.sipSide === 'L' ? 1 : -1;
        a.pivot.rotation.x = a.pivot.rotation.x * (1 - sip) - 2.30 * sip;
        a.pivot.rotation.z = a.pivot.rotation.z * (1 - sip) + sgn * 0.34 * sip;
        headG.rotation.x = headG.rotation.x * (1 - sip) + 0.16 * sip;
      }
      const bob = walking ? Math.abs(Math.sin(ph)) * H * 0.018 : Math.sin(t * 1.5) * H * 0.006;
      root.position.y = (opts.baseY || 0) + bob;
      headG.rotation.z = Math.sin(t * 0.9) * 0.03;
      headG.rotation.x = Math.sin(t * 0.7) * 0.02;
      // the mouth: a line at rest, an oval on the vowel
      for (const part of mouthParts) { part.scale.y = 0.26 + open * 1.10; part.scale.x = 1.15 - open * 0.18; }
      mouthG.position.y = -headR * 0.33 - open * headR * 0.02;
    },
  };
  api.update(0, {});
  return api;
}

// The ten people of the film, told apart by colour, build, height and hair.
export const CHIBI_CAST = {
  babu: { height: 1.32, build: 1.02, skin: '#b9784f', shirt: '#efe4cd', trousers: '#e4dcc6', hair: '#221710', hairStyle: 'short', moustache: true, collar: false },
  babu_young: { height: 1.33, build: 0.98, skin: '#bd7d54', shirt: '#f4efe2', trousers: '#e6dfcb', hair: '#241a12', hairStyle: 'short' },
  soman: { height: 1.28, build: 1.10, skin: '#a96a44', shirt: '#d9cdb2', trousers: '#cfc3a8', hair: '#cfc7b8', hairStyle: 'bald', moustache: true },
  dasan: { height: 1.36, build: 1.04, skin: '#a96a44', shirt: '#7fb0a8', trousers: '#efe8d6', hair: '#241a12', hairStyle: 'short' },
  philip: { height: 1.31, build: 1.00, skin: '#c08a5e', shirt: '#2f6ea8', trousers: '#26405c', hair: '#1b130d', hairStyle: 'short', collar: true, buttons: true },
  john: { height: 1.38, build: 1.06, skin: '#a96a44', shirt: '#2c3a4a', trousers: '#243040', hair: '#150f0a', hairStyle: 'short', collar: true, buttons: true },
  suni: { height: 1.34, build: 0.96, skin: '#b0724a', shirt: '#e2793a', trousers: '#3f5b8a', hair: '#1a1209', hairStyle: 'short', buttons: true },
  mani: { height: 1.30, build: 1.02, skin: '#a2673f', shirt: '#5f8f57', trousers: '#4a4a42', hair: '#241a10', hairStyle: 'short' },
  varkey: { height: 1.27, build: 1.08, skin: '#9c6240', shirt: '#c9c2ae', trousers: '#8a8371', hair: '#a9a196', hairStyle: 'bald', moustache: true, hat: 'cap', hatColor: '#2f4f8a' },
  varkey_phone: { height: 1.27, build: 1.08, skin: '#9c6240', shirt: '#c9c2ae', trousers: '#8a8371', hair: '#a9a196', hairStyle: 'bald', moustache: true, hat: 'cap', hatColor: '#2f4f8a' },
  kunhappu: { height: 1.22, build: 1.12, skin: '#96603c', shirt: '#8d8a6e', trousers: '#5d5140', hair: '#c8c1b4', hairStyle: 'short', moustache: true },
};
