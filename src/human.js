// The people of the film, built to the reference he sent: small-headed, full-bodied stylised
// humans a little over four heads tall, with real anatomy and a face that carries the
// performance. The reference's register is moulded clay, matte, with a drawn face: almond eyes
// set in sockets with a lid line, brows on the brow ridge, a nose with a bridge and a tip,
// small lips that meet, matte clumped hair, a jaw and a chin.
//
// Same API as the chibi rig (root, headG, arms, legs, face.mouth, face.blink, update(t, opts)),
// so a shot can be built with either one without touching the shot file.
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp01 = (v) => Math.max(0, Math.min(1, v));

function mat(color, rough = 0.6, extra = {}) {
  return new THREE.MeshStandardMaterial({ color: new THREE.Color(color), roughness: rough, metalness: 0.0, envMapIntensity: 0.35, ...extra });
}

function capsule(r, len, material, radial = 18) {
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, Math.max(0.0001, len), 8, radial), material);
  m.castShadow = true;
  return m;
}

function ball(r, material, seg = 24) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.max(12, seg - 6)), material);
  m.castShadow = true;
  return m;
}

function ell(r, material, sx, sy, sz, seg = 24) {
  const m = ball(r, material, seg);
  m.scale.set(sx, sy, sz);
  return m;
}

// a tapered tube between two points, for a limb or a nose bridge
function taper(r0, r1, len, material, radial = 16) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, len, radial, 1), material);
  m.castShadow = true;
  return m;
}

// A rounded box: every vertex pulled toward its corner radius.
function roundBox(w, h, d, r, material, seg = 4) {
  const g = new THREE.BoxGeometry(w, h, d, seg, seg, seg);
  const p = g.attributes.position;
  const hw = w / 2 - r, hh = h / 2 - r, hd = d / 2 - r;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const cx = Math.max(-hw, Math.min(hw, v.x));
    const cy = Math.max(-hh, Math.min(hh, v.y));
    const cz = Math.max(-hd, Math.min(hd, v.z));
    const d3 = V(v.x - cx, v.y - cy, v.z - cz);
    if (d3.lengthSq() > 1e-12) d3.setLength(r);
    p.setXYZ(i, cx + d3.x, cy + d3.y, cz + d3.z);
  }
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, material);
  m.castShadow = true;
  return m;
}

// ---- the head: a skull with cheekbones, a jaw and a chin, not a ball
function headGeometry(hw, hh, hd) {
  const g = new THREE.SphereGeometry(1, 72, 56);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const t = Math.max(0, -y);                       // 0 at the eye line, 1 at the chin
    const jaw = 1 - 0.40 * Math.pow(t, 1.7);         // the jaw narrows below the cheeks
    const cheek = 1 + 0.055 * Math.exp(-Math.pow((y + 0.05) / 0.26, 2));   // cheekbones
    const temple = 1 - 0.030 * Math.exp(-Math.pow((y - 0.62) / 0.22, 2));  // the temple tucks in
    x *= jaw * cheek * temple;
    if (z > 0) {
      z *= 1 + 0.13 * t * t;                         // the chin comes forward
      z *= 1 - 0.05 * Math.exp(-Math.pow((y - 0.05) / 0.10, 2));           // the eye line sits back
    } else {
      z *= 0.965;                                    // a flatter back to the skull
    }
    p.setXYZ(i, x * hw, y * hh, z * hd);
  }
  g.computeVertexNormals();
  return g;
}

// a hair shell with a real hairline: clumped volume, then every vertex below the hairline is
// pulled onto it, so the edge follows the skull instead of tearing
function hairShell(g, nrm, p0, wobAmp) {
  const pos = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const len = Math.max(1e-6, v.length());
    const ang = Math.atan2(v.x, v.z);
    const pol = Math.acos(Math.max(-1, Math.min(1, v.y / len)));
    const crown = 0.070 * Math.max(0, 1 - pol / 1.30);
    // clumped strands: a slow swell with a fast ripple riding on it
    const lumps = 0.042 * Math.sin(ang * 7.0 + 1.1) * Math.sin(pol * 9.0 + 0.6)
                + 0.030 * Math.sin(ang * 13.0 + 2.3) * Math.sin(pol * 15.0)
                + 0.016 * Math.sin(ang * 23.0 + 0.4) * Math.sin(pol * 21.0);
    const swell = Math.min(0.13, Math.max(0, crown + Math.max(0, lumps) * Math.min(1, pol * 3)));
    v.multiplyScalar(1 + swell);
    const wob = wobAmp * (0.05 * Math.sin(ang * 5.0 + 0.8) + 0.022 * Math.sin(ang * 9.0 + 2.1));
    const d = nrm.dot(v.clone().sub(p0)) - wob;
    if (d < 0) v.addScaledVector(nrm, -d);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

export function buildHuman(spec = {}) {
  const H = spec.height || 1.60;
  const build = spec.build || 1.0;
  const skinHex = spec.skin || '#b9784f';
  const skin = mat(skinHex, 0.68);
  const skinDark = mat(spec.skinShade || '#9d6440', 0.7);
  const lip = mat(spec.lip || '#a2604a', 0.55);
  const lipEdge = mat('#6f3a2c', 0.5);
  const shirt = mat(spec.shirt || '#efe4cd', 0.82);
  const shirtDark = mat(spec.shirtShade || '#e6dac2', 0.84);
  const cloth = mat(spec.cloth || '#f2ecdb', 0.86);
  const border = mat(spec.border || '#c19a3c', 0.62);
  const trouser = mat(spec.trousers || '#e4dcc6', 0.85);
  const shoe = mat(spec.shoe || '#2c2119', 0.55);
  const hairM = mat(spec.hair || '#221710', 0.9);
  const eyeWhite = mat('#f7f2e8', 0.4);
  const irisM = mat(spec.iris || '#2a1c12', 0.3);
  const browM = mat(spec.hair || '#221710', 0.88);
  const toothM = mat('#f6f1e4', 0.4);
  const tongueM = mat('#a8554c', 0.55);
  const mouthDark = mat('#4a2320', 0.7);

  // ---- proportions, in fractions of the standing height
  const headH = H * 0.225;                 // a little over four heads tall
  const headW = H * 0.158;
  const headD = H * 0.178;
  const hh = headH / 2, hw = headW / 2, hd = headD / 2;
  const headY = H - hh - H * 0.001;
  const neckY = headY - hh * 0.90;
  const shoulderY = H * 0.748;
  const shoulderHalf = H * 0.090 * build;
  const hipY = H * 0.445;
  const waistY = H * 0.560;

  const root = new THREE.Group();
  root.name = 'human';

  // ---- legs: thigh, knee, shin, cuff, shoe
  const legs = {};
  for (const side of ['L', 'R']) {
    const s = side === 'L' ? 1 : -1;
    const pivot = new THREE.Group();
    pivot.position.set(s * H * 0.042, hipY, 0);
    const thighLen = H * 0.215, shinLen = H * 0.195;
    const legMat = spec.mundu ? skin : trouser;
    const thigh = capsule(H * 0.040, thighLen - H * 0.040, legMat, 18);
    thigh.position.y = -thighLen * 0.5;
    pivot.add(thigh);
    const knee = new THREE.Group();
    knee.position.y = -thighLen;
    pivot.add(knee);
    const kneeBall = ell(H * 0.035, legMat, 1.0, 0.72, 1.0, 16);
    knee.add(kneeBall);
    const shin = capsule(H * 0.032, shinLen - H * 0.032, legMat, 16);
    shin.position.y = -shinLen * 0.5;
    knee.add(shin);
    const foot = new THREE.Group();
    foot.position.y = -shinLen;
    knee.add(foot);
    const boot = roundBox(H * 0.066, H * 0.050, H * 0.130, H * 0.020, shoe, 3);
    boot.position.set(0, -H * 0.012, H * 0.022);
    foot.add(boot);
    const toe = ell(H * 0.032, shoe, 1.0, 0.78, 1.35);
    toe.position.set(0, -H * 0.014, H * 0.072);
    foot.add(toe);
    const sole = roundBox(H * 0.068, H * 0.013, H * 0.138, H * 0.006, mat('#161210', 0.8), 2);
    sole.position.set(0, -H * 0.030, H * 0.024);
    foot.add(sole);
    root.add(pivot);
    legs[side] = { pivot, knee, foot };
  }

  // ---- hips, and the lower garment: a mundu with a coloured border, or trousers
  const hips = capsule(H * 0.058 * build, H * 0.048, spec.mundu ? cloth : trouser, 20);
  hips.scale.set(1.0, 1.0, 0.74);
  hips.position.set(0, hipY + H * 0.034, 0);
  root.add(hips);

  if (spec.mundu) {
    // a wrap from the waist to the ankles, flat in front, with the kasavu border at the hem
    const top = waistY + H * 0.030, hem = H * 0.095;
    const len = top - hem;
    const wrap = new THREE.Mesh(new THREE.CylinderGeometry(H * 0.078 * build, H * 0.088 * build, len, 32, 1, true), cloth);
    wrap.scale.set(1, 1, 0.80);
    wrap.position.set(0, top - len / 2, 0);
    wrap.castShadow = true;
    root.add(wrap);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(H * 0.0885 * build, H * 0.0895 * build, H * 0.032, 32, 1, true), border);
    band.scale.set(1, 1, 0.80);
    band.position.set(0, hem + H * 0.016, 0);
    root.add(band);
    const fold = new THREE.Mesh(new THREE.BoxGeometry(H * 0.030, H * 0.055, H * 0.012), cloth);
    fold.position.set(H * 0.020, top - H * 0.030, H * 0.070);
    fold.rotation.z = 0.12;
    root.add(fold);
  } else {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(H * 0.084 * build, H * 0.086 * build, H * 0.030, 28), trouser);
    band.scale.set(1, 1, 0.78);
    band.position.set(0, hipY + H * 0.056, 0);
    band.castShadow = true;
    root.add(band);
  }

  // ---- torso: a lathe with an oval section, tapering at the waist and widening at the chest
  const profile = [
    [H * 0.080, hipY - H * 0.004],
    [H * 0.082, hipY + H * 0.030],
    [H * 0.080, waistY],
    [H * 0.084, waistY + H * 0.065],
    [H * 0.095 * build, shoulderY - H * 0.045],
    [H * 0.101 * build, shoulderY - H * 0.012],
    [H * 0.070 * build, shoulderY + H * 0.020],
    [H * 0.030, shoulderY + H * 0.032],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const torso = new THREE.Mesh(new THREE.LatheGeometry(profile, 44), shirt);
  torso.scale.set(1, 1, 0.72);
  torso.castShadow = true;
  torso.receiveShadow = true;
  root.add(torso);

  // collar, placket, buttons
  const collarG = new THREE.Group();
  for (const s of [1, -1]) {
    const leaf = roundBox(H * 0.030, H * 0.022, H * 0.010, H * 0.005, shirtDark, 2);
    leaf.position.set(s * H * 0.018, shoulderY + H * 0.022, H * 0.066);
    leaf.rotation.z = s * -0.42;
    leaf.rotation.x = -0.20;
    collarG.add(leaf);
  }
  const placket = roundBox(H * 0.015, H * 0.145, H * 0.009, H * 0.004, shirtDark, 2);
  placket.position.set(0, shoulderY - H * 0.068, H * 0.069);
  collarG.add(placket);
  for (let i = 0; i < 4; i++) {
    const b = ball(H * 0.0052, mat(spec.button || '#d8cbb0', 0.5), 12);
    b.position.set(0, shoulderY - H * 0.020 - i * H * 0.036, H * 0.076);
    collarG.add(b);
  }
  root.add(collarG);

  // ---- arms: shoulder pivot, sleeve, upper arm, elbow, forearm, wrist, hand with fingers
  const arms = {};
  for (const side of ['L', 'R']) {
    const s = side === 'L' ? 1 : -1;
    const pivot = new THREE.Group();
    pivot.position.set(s * shoulderHalf, shoulderY - H * 0.010, 0);
    const upperLen = H * 0.140, foreLen = H * 0.128;
    const upperR = H * 0.030 * build;
    // the sleeve is a tapered tube, not a capsule: a capsule's rounded end sat on the arm and
    // z-fought it, which is what made the cuff seam jagged
    const sleeve = taper(upperR * 1.22, upperR * 1.26, upperLen * 0.64, shirt, 20);
    sleeve.position.y = -upperLen * 0.30;
    pivot.add(sleeve);
    const shoulderCap = ell(upperR * 1.14, shirt, 1.06, 0.94, 1.06, 20);
    shoulderCap.position.y = -H * 0.001;
    pivot.add(shoulderCap);
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(upperR * 1.30, upperR * 1.30, H * 0.011, 22), shirtDark);
    cuff.position.y = -upperLen * 0.615;
    pivot.add(cuff);
    const upper = capsule(upperR, upperLen - upperR, skin, 16);
    upper.position.y = -upperLen * 0.52;
    pivot.add(upper);
    const elbow = new THREE.Group();
    elbow.position.y = -upperLen;
    pivot.add(elbow);
    const fore = capsule(upperR * 0.86, foreLen - upperR, skin, 16);
    fore.position.y = -foreLen * 0.5;
    elbow.add(fore);
    const wrist = new THREE.Group();
    wrist.position.y = -foreLen;
    elbow.add(wrist);

    const hand = new THREE.Group();
    wrist.add(hand);
    const palm = roundBox(H * 0.030, H * 0.042, H * 0.020, H * 0.009, skin, 3);
    palm.position.y = -H * 0.021;
    hand.add(palm);
    for (let i = 0; i < 4; i++) {
      const f = capsule(H * 0.0068, H * 0.026 - H * 0.0068, skin, 10);
      f.position.set((i - 1.5) * H * 0.0074, -H * 0.048, H * 0.001);
      f.rotation.x = 0.10 + i * 0.02;
      hand.add(f);
    }
    const thumb = capsule(H * 0.0078, H * 0.020, skin, 10);
    thumb.position.set(s * H * 0.014, -H * 0.026, H * 0.008);
    thumb.rotation.z = s * -0.85;
    hand.add(thumb);
    root.add(pivot);
    arms[side] = { pivot, elbow, wrist, hand };
  }

  // ---- neck: short and thick, so the head sits on a neck and not on a stick
  const neck = capsule(H * 0.041, H * 0.026, skin, 22);
  neck.position.set(0, neckY - H * 0.006, 0);
  neck.scale.set(1.0, 1.0, 0.92);
  root.add(neck);

  // ---- head
  const headG = new THREE.Group();
  headG.position.set(0, headY, 0);
  root.add(headG);
  const skull = new THREE.Mesh(headGeometry(hw, hh, hd), skin);
  skull.castShadow = true;
  skull.receiveShadow = true;
  headG.add(skull);

  // ears
  for (const s of [1, -1]) {
    const ear = ell(H * 0.016, skin, 0.50, 1.0, 0.70, 16);
    ear.position.set(s * hw * 0.95, -hh * 0.02, -hd * 0.02);
    headG.add(ear);
    const lobe = ell(H * 0.009, skinDark, 0.7, 0.8, 0.7, 12);
    lobe.position.set(s * hw * 0.97, -hh * 0.12, -hd * 0.01);
    headG.add(lobe);
  }

  // ---- the face. Eye units throughout, so every feature keeps its relation to the others.
  const faceZ = (y) => hd * Math.sqrt(Math.max(0.04, 1 - Math.pow(y / hh, 2)));
  const eyeR = hw * 0.270;                 // the white of the eye is about a quarter of the face wide
  const eyeX = hw * 0.380;
  const eyeY = hh * 0.075;
  const zc = faceZ(eyeY) - eyeR * 0.42;    // the eyeball's centre, inside the socket
  const eyes = [];
  for (const s of [1, -1]) {
    const ex = s * eyeX;
    const e = ell(eyeR, eyeWhite, 1.30, 0.98, 0.78, 30);
    e.position.set(ex, eyeY, zc);
    headG.add(e);
    // iris, pupil and glint ride the front of the eyeball, each a flattened disc just proud of it
    const iris = ell(eyeR * 0.62, irisM, 1.0, 1.0, 0.50, 26);
    iris.position.set(ex, eyeY, zc + eyeR * 0.66);
    headG.add(iris);
    const pupil = ell(eyeR * 0.30, mat('#0b0705', 0.3), 1.0, 1.0, 0.30, 18);
    pupil.position.set(ex, eyeY, zc + eyeR * 0.80);
    headG.add(pupil);
    const glint = ell(eyeR * 0.15, mat('#ffffff', 0.2), 1.0, 1.0, 0.28, 12);
    glint.position.set(ex - eyeR * 0.26, eyeY + eyeR * 0.28, zc + eyeR * 0.86);
    headG.add(glint);
    // the upper lid covers the top of the eyeball; its lower edge is the lid line
    const lid = ell(eyeR * 1.04, skin, 1.02, 0.20, 0.95, 24);
    lid.position.set(ex, eyeY + eyeR * 0.70, zc + eyeR * 0.42);
    headG.add(lid);
    const lidLine = ell(eyeR * 1.04, lipEdge, 1.02, 0.045, 0.72, 20);
    lidLine.position.set(ex, eyeY + eyeR * 0.44, zc + eyeR * 0.78);
    headG.add(lidLine);
    const lowLid = ell(eyeR * 0.98, skin, 1.0, 0.11, 0.92, 18);
    lowLid.position.set(ex, eyeY - eyeR * 0.76, zc + eyeR * 0.48);
    headG.add(lowLid);
    eyes.push({ e, iris, pupil, glint, lid, lidLine });
  }

  // brows: on the brow ridge, angled, tapered at both ends, not a bar
  for (const s of [1, -1]) {
    const browY = eyeY + eyeR * 1.22;
    const browZ = faceZ(browY) * 1.0;
    const segs = [[0.26, 0.30], [0.70, 0.36], [1.12, 0.23]];   // [x along the brow, radius]
    for (const [kx, rr] of segs) {
      const bx = s * (eyeX - eyeR * 0.95 + eyeR * kx * 1.5);
      const by = browY + eyeR * (kx - 0.62) * 0.20;            // the arch
      const b = ell(eyeR * rr, browM, 1.55, 0.52, 0.34, 16);
      b.position.set(bx, by, browZ - Math.abs(kx - 0.7) * eyeR * 0.05);
      b.rotation.z = s * (0.18 - kx * 0.10);
      headG.add(b);
    }
  }

  // nose: a bridge out of the brow line, a tip, wings and nostrils
  const noseY = eyeY - eyeR * 2.25;
  const bridgeLen = eyeY + eyeR * 0.35 - noseY;
  const bridge = capsule(eyeR * 0.23, bridgeLen, skin, 18);
  bridge.position.set(0, (eyeY + eyeR * 0.35 + noseY) / 2, faceZ(eyeY) * 0.965);
  bridge.rotation.x = -0.16;
  bridge.scale.set(1.0, 1.0, 0.82);
  headG.add(bridge);
  const tip = ell(eyeR * 0.34, skin, 1.2, 1.0, 1.05, 22);
  tip.position.set(0, noseY, faceZ(noseY) * 1.015);
  headG.add(tip);
  for (const s of [1, -1]) {
    const wing = ell(eyeR * 0.15, skin, 1.0, 0.85, 0.95, 14);
    wing.position.set(s * eyeR * 0.23, noseY - eyeR * 0.04, faceZ(noseY) * 0.99);
    headG.add(wing);
    const nostril = ell(eyeR * 0.085, skinDark, 1.2, 0.8, 0.7, 10);
    nostril.position.set(s * eyeR * 0.17, noseY - eyeR * 0.17, faceZ(noseY) * 1.005);
    headG.add(nostril);
  }

  // mouth: small lips that meet at rest, on a darker edge, opening on teeth and tongue
  const mouthY = eyeY - eyeR * 3.30;
  const mouthZ = faceZ(mouthY) * 0.985;
  const mouthG = new THREE.Group();
  mouthG.position.set(0, mouthY, mouthZ);
  headG.add(mouthG);
  const inside = ell(eyeR * 0.70, mouthDark, 1.70, 0.36, 0.24, 20);
  mouthG.add(inside);
  const upperLip = ell(eyeR * 0.60, lip, 1.55, 0.20, 0.26, 22);
  upperLip.position.set(0, eyeR * 0.075, eyeR * 0.02);
  mouthG.add(upperLip);
  const lowerLip = ell(eyeR * 0.56, lip, 1.50, 0.24, 0.26, 22);
  lowerLip.position.set(0, -eyeR * 0.085, eyeR * 0.015);
  mouthG.add(lowerLip);
  const mouthLine = ell(eyeR * 0.62, lipEdge, 1.62, 0.05, 0.24, 18);
  mouthLine.position.set(0, 0, eyeR * 0.055);
  mouthG.add(mouthLine);
  const teeth = roundBox(eyeR * 1.5, eyeR * 0.14, eyeR * 0.12, eyeR * 0.04, toothM, 2);
  teeth.position.set(0, eyeR * 0.09, eyeR * 0.09);
  mouthG.add(teeth);
  const tongue = ell(eyeR * 0.40, tongueM, 1.4, 0.32, 0.4, 16);
  tongue.position.set(0, -eyeR * 0.12, eyeR * 0.07);
  mouthG.add(tongue);
  inside.scale.y = eyeR * 0.40 * 0.20;
  teeth.visible = false;
  tongue.visible = false;

  // moustache: three tapered strands a side, following the lip
  if (spec.moustache) {
    for (const s of [1, -1]) {
      const strands = [[0.14, 0.36, 0.05], [0.40, 0.32, 0.00], [0.66, 0.22, -0.11]];
      for (const [kx, rr, dy] of strands) {
        const my = noseY - eyeR * 0.30 + eyeR * dy;
        const mo = ell(eyeR * rr, hairM, 1.25, 0.58, 0.38, 16);
        mo.position.set(s * eyeR * kx, my, faceZ(my) * 0.995);
        mo.rotation.z = s * (-0.14 - kx * 0.34);
        headG.add(mo);
      }
    }
  }

  // ---- hair: matte, clumped, cut at a hairline that follows the skull
  const hair = new THREE.Group();
  headG.add(hair);
  if (spec.hairStyle !== 'bald') {
    const hairlineY = hh * 0.44;
    const nrm = V(0, 1, -0.40).normalize();
    const p0 = V(0, hairlineY, hd * 0.92);
    const shell = new THREE.Mesh(hairShell(headGeometry(hw * 1.024, hh * 1.024, hd * 1.032), nrm, p0, hh), hairM.clone());
    shell.material.side = THREE.DoubleSide;
    shell.castShadow = true;
    hair.add(shell);
  }

  // ---- the rig
  const api = {
    root, headG, arms, legs, height: H, headR: hh, headY, isHuman: true,
    face: {
      mouth(v) {
        const o = clamp01(v);
        inside.scale.y = eyeR * 0.40 * (0.20 + o * 1.9);
        mouthLine.visible = o < 0.12;
        teeth.visible = o > 0.08;
        tongue.visible = o > 0.22;
        teeth.position.y = eyeR * 0.09 - o * eyeR * 0.10;
        tongue.position.y = -eyeR * 0.12 - o * eyeR * 0.10;
        upperLip.position.y = eyeR * 0.075 + o * eyeR * 0.13;
        lowerLip.position.y = -eyeR * 0.085 - o * eyeR * 0.26;
      },
      blink(v) {
        const k = 1 - clamp01(v) * 0.9;
        for (const e of eyes) {
          e.e.scale.y = 0.92 * k;
          e.iris.scale.y = k;
          e.pupil.scale.y = k;
          e.lid.position.y = eyeY + eyeR * (0.52 - (1 - k) * 0.30);
          e.lidLine.position.y = eyeY + eyeR * (0.34 - (1 - k) * 0.34);
        }
      },
    },
    update(t, opts = {}) {
      const walking = !!opts.walk;
      const sp = walking ? 5.4 : 1.2;
      const ph = t * sp + (opts.phase || 0);
      const swing = walking ? 0.52 : 0.03;
      const baseY = opts.baseY || 0;
      const breathe = Math.sin(t * 1.35) * H * 0.0035;
      root.position.y = baseY + breathe + (walking ? Math.abs(Math.sin(ph)) * H * 0.008 : 0);
      root.rotation.z = walking ? Math.sin(ph) * 0.012 : Math.sin(t * 0.7) * 0.006;
      arms.L.pivot.rotation.x = Math.sin(ph) * swing;
      arms.R.pivot.rotation.x = -Math.sin(ph) * swing;
      arms.L.pivot.rotation.z = 0.06 + (walking ? 0 : Math.sin(ph * 0.8) * 0.015);
      arms.R.pivot.rotation.z = -0.06 - (walking ? 0 : Math.sin(ph * 0.8) * 0.015);
      arms.L.elbow.rotation.x = walking ? -0.18 - Math.max(0, Math.sin(ph)) * 0.18 : -0.06;
      arms.R.elbow.rotation.x = walking ? -0.18 - Math.max(0, -Math.sin(ph)) * 0.18 : -0.06;
      if (walking) {
        legs.L.pivot.rotation.x = Math.sin(ph) * 0.46;
        legs.R.pivot.rotation.x = -Math.sin(ph) * 0.46;
        legs.L.knee.rotation.x = -Math.max(0, -Math.sin(ph)) * 0.55;
        legs.R.knee.rotation.x = -Math.max(0, Math.sin(ph)) * 0.55;
      } else {
        legs.L.pivot.rotation.x = 0; legs.R.pivot.rotation.x = 0;
        legs.L.knee.rotation.x = 0; legs.R.knee.rotation.x = 0;
      }
      const sip = clamp01(opts.sip || 0);
      if (sip > 0) {
        const a = arms[opts.sipSide === 'L' ? 'L' : 'R'];
        const sgn = opts.sipSide === 'L' ? 1 : -1;
        a.pivot.rotation.x = a.pivot.rotation.x * (1 - sip) - 1.95 * sip;
        a.pivot.rotation.z = a.pivot.rotation.z * (1 - sip) + sgn * 0.30 * sip;
        a.elbow.rotation.x = a.elbow.rotation.x * (1 - sip) - 1.35 * sip;
        headG.rotation.x = headG.rotation.x * (1 - sip) + 0.14 * sip;
      }
      headG.rotation.z = Math.sin(t * 0.85) * 0.022;
      headG.rotation.x = (headG.rotation.x || 0) * 0.6 + Math.sin(t * 0.62) * 0.012;
      if (opts.look != null) headG.rotation.y = Math.sin(t * 0.5) * 0.05 + opts.look * 0.25;
    },
  };
  api.update(0, {});
  return api;
}

// Babu, the tea shop owner: cream shirt, white mundu with a kasavu border, short dark hair,
// moustache. The mundu is what a Kerala tea shop owner of the period wears, and it keeps him
// from reading as a man in a white uniform.
export const HUMAN_CAST = {
  babu: { height: 1.60, build: 1.04, skin: '#b9784f', shirt: '#efe4cd', cloth: '#f2ecdb', border: '#c19a3c', mundu: true, hair: '#221710', hairStyle: 'short', moustache: true },
};
