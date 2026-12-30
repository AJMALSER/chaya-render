import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { register, captureBase, animateAll } from './anim.js';
import { buildBody } from './body3d.js';

const loader = new GLTFLoader();

// A rim term on every character material: the reference look has a soft light wrapping the edge
// of the body, which is what makes the figure sit in fog instead of looking cut out of it.
function rimify(m, colour, strength) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uRimColour = { value: new THREE.Color(colour) };
    sh.uniforms.uRim = { value: strength };
    sh.fragmentShader = 'uniform vec3 uRimColour;\nuniform float uRim;\n' + sh.fragmentShader.replace(
      '#include <dithering_fragment>',
      `#include <dithering_fragment>
       vec3 rimVd = normalize(vViewPosition);
       float rimF = pow(1.0 - clamp(dot(normalize(normal), rimVd), 0.0, 1.0), 2.6);
       gl_FragColor.rgb += uRimColour * rimF * uRim;`
    );
  };
  m.needsUpdate = true;
  return m;
}

// Run the animation before the shot draws its frame: the shot's own renderFrame does update+draw
// in one call, so the rig is advanced first and the shot draws on top of it.
try {
  let cur = null;
  Object.defineProperty(window, '__renderFrame', {
    configurable: true,
    get() { return cur; },
    set(fn) {
      cur = function (t) { animateAll(t, window.__animOpts || null); return fn(t); };
    },
  });
} catch (e) { /* no window: still renders, just unanimated */ }

// fine woven-cloth normal so clothing is not flat plastic
let CLOTH_NORMAL = null;
function clothNormal() {
  if (CLOTH_NORMAL) return CLOTH_NORMAL;
  const N = 128;
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(N, N);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      // weave: warp and weft threads crossing, plus fibre noise
      const weave = (Math.sin(x * Math.PI / 2) * 0.5 + Math.sin(y * Math.PI / 2) * 0.5) * 22;
      const n = (rnd() - 0.5) * 30 + weave;
      const i = (y * N + x) * 4;
      img.data[i] = 128 + n;
      img.data[i + 1] = 128 + (rnd() - 0.5) * 34;
      img.data[i + 2] = 255;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  CLOTH_NORMAL = new THREE.CanvasTexture(c);
  CLOTH_NORMAL.wrapS = CLOTH_NORMAL.wrapT = THREE.RepeatWrapping;
  CLOTH_NORMAL.repeat.set(6, 6);
  return CLOTH_NORMAL;
}

// Quaternius Universal Modular Men/Women (CC0-1.0).
// Rig bone names: Hips, Abdomen, Torso, Chest, Neck, Head, Shoulder.L/R,
// UpperArm.L/R, LowerArm.L/R, Hand.L/R, UpperLeg.L/R, LowerLeg.L/R, Foot.L/R.
const LOOKS = {
  Farmer:   { cloth: '#c9c2b2', cloth2: '#8a7a5c', trousers: '#5a4c3a', hair: '#241a12', skin: '#7a5236', build: 1.06, mundu: true, vest: true },
  Suit:     { cloth: '#2b2b30', cloth2: '#d8d2c4', trousers: '#2b2b30', hair: '#1d1610', skin: '#8a5b3a', build: 1.04 },
  Casual2:  { cloth: '#b9c3cb', cloth2: '#6b6f74', trousers: '#8f8a7c', hair: '#9a938a', skin: '#7d5a3e', build: 0.98 },
  Punk:     { cloth: '#4a4a4e', cloth2: '#7a2a24', trousers: '#3a3a3e', hair: '#1d1610', skin: '#8a5b3a', build: 1.02 },
  Adventurer:{ cloth: '#8a7a52', cloth2: '#5c4a2a', trousers: '#4a4136', hair: '#2a1d12', skin: '#8a5b3a', build: 1.00 },
  Worker:   { cloth: '#c8bfa6', cloth2: '#8a7a5c', trousers: '#4a4136', hair: '#241a12', skin: '#6f4a2e', build: 1.00, mundu: true },
  Swat:     { cloth: '#3a3a3e', cloth2: '#2a2a2e', trousers: '#3a3a3e', hair: '#1d1610', skin: '#8a5b3a', build: 1.02 },
};

export async function loadCharacter(url) {
  const key = (/modular_(?:men|women)_(\w+)\.glb/.exec(url || '') || [])[1] || 'Worker';
  if (window.__procCast === true) {
    const ch = buildBody(LOOKS[key] || LOOKS.Worker);
    ch.roleKey = key;
    ch.__armsAlreadyDown = true;
    ch.__groundY = 0;
    register(ch);
    return ch;
  }
  const gltf = await loader.loadAsync(url);
  const root = gltf.scene;
  const bones = {};
  const materials = {};
  root.traverse((o) => {
    if (o.isBone) bones[o.name] = o;
    if (o.isMesh || o.isSkinnedMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        if (!m) continue;
        materials[m.name] = m;
        const skin = /skin/i.test(m.name);
        const eye = /eye|brow|hair/i.test(m.name);
        m.envMapIntensity = skin ? 0.55 : (eye ? 0.4 : 0.42);
        if (skin) {
          m.roughness = 0.78; m.metalness = 0.0;
          rimify(m, '#ffd7b0', 0.10);
        } else if (!eye) {
          // cloth: matte, with a fine weave normal so it stops reading as plastic
          m.roughness = 0.88; m.metalness = 0.0;
          rimify(m, '#cfe0ff', 0.14);
          m.normalMap = clothNormal();
          m.normalScale = new THREE.Vector2(0.45, 0.45);
          m.needsUpdate = true;
        } else {
          m.roughness = Math.min(1, (m.roughness ?? 0.6) + 0.1);
          rimify(m, '#ffe6c8', 0.12);
        }
      }
    }
  });
  // Ready Player Me / Mixamo rigs name the same joints differently. Alias them so pose()
  // and reach() work on either rig without a second code path.
  const alias = { LeftArm: 'UpperArm.L', RightArm: 'UpperArm.R', LeftForeArm: 'LowerArm.L', RightForeArm: 'LowerArm.R',
    LeftHand: 'Hand.L', RightHand: 'Hand.R', LeftShoulder: 'Shoulder.L', RightShoulder: 'Shoulder.R',
    LeftUpLeg: 'UpperLeg.L', RightUpLeg: 'UpperLeg.R', LeftLeg: 'LowerLeg.L', RightLeg: 'LowerLeg.R',
    LeftFoot: 'Foot.L', RightFoot: 'Foot.R', LeftToeBase: 'Toe.L', RightToeBase: 'Toe.R' };
  for (const [a, b] of Object.entries(alias)) if (bones[a] && !bones[b]) bones[b] = bones[a];
  // GLTFLoader sanitises names (UpperArm.L -> UpperArmL); index both forms
  for (const [k, v] of Object.entries(bones)) {
    const norm = k.replace(/[^A-Za-z0-9]/g, '');
    if (!(norm in bones)) bones[norm] = v;
  }
  // measure and normalise to a real human height, feet on the ground
  const box = new THREE.Box3().setFromObject(root);
  const size = new THREE.Vector3();
  box.getSize(size);
  const h = size.y || 1;
  const scale = 1.72 / h;
  root.scale.multiplyScalar(scale);
  const box2 = new THREE.Box3().setFromObject(root);
  root.position.y -= box2.min.y;
  const ch = { root, bones, materials, height: 1.72 };
  ch.__groundY = root.position.y;
  register(ch);
  return ch;
}

export function tint(ch, { skin, hair, cloth, cloth2, trousers }) {
  const m = ch.materials;
  const match = (re) => Object.keys(m).filter((k) => re.test(k));
  for (const k of match(/skin/i)) if (skin) m[k].color.set(skin);
  for (const k of match(/hair|brow/i)) if (hair) m[k].color.set(hair);
  // clothing materials vary by outfit; tint every non-skin, non-eye material
  // NOTE: /brow/ also matches 'Brown' and 'LightBrown', which are the models' main body
  // garments - the tint never reached the shirt because of it. Require brow not followed by n.
  const keep = /skin|eye|hair|brow(?!n)|white/i;
  let i = 0;
  for (const name of Object.keys(m)) {
    if (keep.test(name)) continue;
    const target = i === 0 ? cloth : (i === 1 ? (cloth2 || cloth) : (trousers || cloth));
    if (target) m[name].color.set(target);
    i++;
  }
}

// A-pose -> relaxed standing pose, plus small per-character variation.
export function pose(ch, opts = {}) {
  const b = ch.bones;
  const R = THREE.MathUtils.degToRad;
  const get = (name) => b[name] || b[name.replace(/[^A-Za-z0-9]/g, '')];
  const set = (name, x, y, z) => {
    const bone = get(name);
    if (!bone) return;
    bone.rotation.set(R(x), R(y), R(z));
  };
  // arms down at the sides: rotate about the character's forward axis
  ch.root.updateMatrixWorld(true);
  const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(ch.root.quaternion).normalize();
  const down = (name, sign, deg) => {
    const bone = get(name);
    if (!bone) return;
    bone.rotateOnWorldAxis(fwd, R(sign * deg));
  };
  if (!ch.__armsAlreadyDown) {
    down('UpperArm.L', 1, opts.armL ?? 80);
    down('UpperArm.R', -1, opts.armR ?? 80);
  }
  down('LowerArm.L', 1, opts.elbowL ?? 6);
  down('LowerArm.R', -1, opts.elbowR ?? 6);
  // the elbow bends about the character's RIGHT axis, not its forward axis: rotating the
  // forearm about forward only swings it out sideways, which is why the hands never came
  // forward. Negative angles bring the hand toward the front of the body.
  const side = new THREE.Vector3(1, 0, 0).applyQuaternion(ch.root.quaternion).normalize();
  const bend = (name, deg) => {
    const bone = get(name);
    if (bone && deg) bone.rotateOnWorldAxis(side, R(deg));
  };
  // the two arms are mirror images, so a forward bend needs opposite signs: with the same
  // sign both hands ended up on the same side of the body, one arm crossing in front of the other
  bend('UpperArm.L', opts.shoulderFwdL ?? opts.shoulderFwd ?? 0);
  bend('UpperArm.R', -(opts.shoulderFwdR ?? opts.shoulderFwd ?? 0));
  bend('LowerArm.L', opts.elbowFwdL ?? opts.elbowFwd ?? 0);
  bend('LowerArm.R', -(opts.elbowFwdR ?? opts.elbowFwd ?? 0));
  // wrist: the palm turns in toward the thigh, so the hand rotates about the arm's own down axis
  const downAxis = new THREE.Vector3(0, -1, 0).applyQuaternion(ch.root.quaternion).normalize();
  const wrist = (name, deg) => {
    const bone = get(name);
    if (bone && deg) bone.rotateOnWorldAxis(downAxis, R(deg));
  };
  wrist('Hand.L', opts.wristL ?? 0);
  wrist('Hand.R', opts.wristR ?? 0);
  ch.root.updateMatrixWorld(true);
  // slight weight shift and head attitude
  // NOTE: set() already converts degrees, so pass degrees here. Passing R(x) converted twice
  // and left every spine, neck and head angle at a fifty-seventh of its intent.
  set('Hips', opts.hipsPitch ?? 0, opts.hipYaw ?? 0, opts.hipRoll ?? 0);
  set('Chest', opts.chest ?? 0, opts.chestYaw ?? 0, 0);
  set('Neck', opts.neck ?? 0, opts.headYaw ?? 0, opts.headTilt ?? 0);
  set('Head', opts.headPitch ?? 0, 0, 0);
  // heads read small at cinematic distance; nudge them up
  window.__poseDbg = { chestOpt: opts.chest ?? null, chestRot: +(get('Chest') ? get('Chest').rotation.x : -1).toFixed(3), hipsOpt: opts.hipsPitch ?? null, hipsRot: +(get('Hips') ? get('Hips').rotation.x : -1).toFixed(3) };
  const head = get('Head');
  if (head) head.scale.multiplyScalar(opts.headScale ?? 1.16);
  captureBase(ch);
  return ch;
}

// ------------------------------------------------------------------ face ----
// The packs ship a flat face: no mouth, bar brows. These are real features
// parented to the Head bone, so they follow head turns and can be driven for
// expression and dialogue.
export function addFace(ch, opts = {}) {
  const b = ch.bones;
  const head = b.Head || Object.values(b).find((x) => /^head$/i.test(x.name));
  if (!head) return null;
  ch.root.updateMatrixWorld(true);

  // ---- 1. measure the head from the vertices actually weighted to the Head bone,
  //         expressed in the head's own frame (no world-space guessing)
  const meshes = [];
  ch.root.traverse((o) => { if (o.isSkinnedMesh && o.geometry && o.geometry.attributes.skinIndex) meshes.push(o); });
  const hq = head.getWorldQuaternion(new THREE.Quaternion());
  const invHq = hq.clone().invert();
  const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(hq).normalize();
  // vertical comes from the world up, not the bone's own axis: the head bone's local frame is
  // tilted on this rig, which threw every feature up onto the forehead
  const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), fwd).normalize();
  const up = new THREE.Vector3().crossVectors(fwd, right).normalize();
  const base = new THREE.Vector3();
  head.getWorldPosition(base);
  const bu = base.dot(up), br = base.dot(right), bf = base.dot(fwd);

  let uMin = Infinity, uMax = -Infinity, rMin = Infinity, rMax = -Infinity, fMin = Infinity, fMax = -Infinity, n = 0;
  const v = new THREE.Vector3();
  for (const m of meshes) {
    const arr = m.skeleton.bones;
    let hi = arr.indexOf(head);
    if (hi < 0) hi = arr.findIndex((bn) => /head/i.test(bn.name));
    if (hi < 0) continue;
    const si = m.geometry.attributes.skinIndex, sw = m.geometry.attributes.skinWeight, pos = m.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      let w = 0;
      for (let k = 0; k < 4; k++) if (si.getComponent(i, k) === hi) w += sw.getComponent(i, k);
      if (w < 0.5) continue;
      m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld);
      const du = v.dot(up) - bu, dr = v.dot(right) - br, df = v.dot(fwd) - bf;
      if (du < uMin) uMin = du; if (du > uMax) uMax = du;
      if (dr < rMin) rMin = dr; if (dr > rMax) rMax = dr;
      if (df < fMin) fMin = df; if (df > fMax) fMax = df;
      n++;
    }
  }
  if (!n) { uMin = -0.11; uMax = 0.11; rMin = -0.075; rMax = 0.075; fMin = -0.08; fMax = 0.08; }
  let hh = uMax - uMin;
  let depth = fMax - fMin;
  const meas = { hh: +hh.toFixed(4), depth: +depth.toFixed(4), rw: +(rMax - rMin).toFixed(4), n };
  // the measurement is only trustworthy in human-head range; otherwise fall back to the
  // head bone, which sits at the skull base
  const sane = hh > 0.13 && hh < 0.42 && Math.abs((rMax - rMin)) < 0.42 && n > 30;
  if (!sane) {
    hh = 0.24; depth = 0.20;
    uMin = -0.02; uMax = 0.22; rMin = -0.085; rMax = 0.085; fMin = -0.09; fMax = 0.11;
  }
  // the head-weighted vertex box on this rig stops short of the jaw, so its centre sits too
  // high on the skull. Anchor on the head bone instead, which is where the jaw joint is, and
  // use the measurement only for the surface raycast depth.
  const C = base.clone().addScaledVector(up, opts.faceY ?? 0.108).addScaledVector(fwd, 0.020);
  const hw = (rMax - rMin) / 2;

  // ---- 2. the face frame: +x = his right, +y = up, +z = out of the face
  const faceQ = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, fwd));
  // the group is built in world space (metres) and attached to the head at the very end,
  // so the rig's own bone scale never touches the feature sizes
  const group = new THREE.Group();

  // ---- 3. put every feature on the real surface: ray from in front, back at the head
  const ray = new THREE.Raycaster();
  const back = fwd.clone().negate();
  const surface = (lat, vert) => {
    // start a full metre in front of the head so the ray always begins outside the skull
    const o = C.clone().addScaledVector(right, lat).addScaledVector(up, vert).addScaledVector(fwd, 1.0);
    ray.set(o, back);
    ray.far = 1.6;
    const hits = ray.intersectObjects(meshes, false);
    for (const h of hits) if (h.face) return h.point.clone();
    return C.clone().addScaledVector(right, lat).addScaledVector(up, vert).addScaledVector(fwd, depth / 2);
  };
  const frame = (wp) => {
    const g = new THREE.Group();
    g.position.copy(wp);
    g.quaternion.copy(faceQ);
    group.add(g);
    return g;
  };

  // ---- 4. materials
  const skinMat = ch.materials.Skin || Object.values(ch.materials)[0];
  const skin = new THREE.MeshStandardMaterial({
    color: (skinMat && skinMat.color) ? skinMat.color.clone() : new THREE.Color('#8a5b3a'),
    roughness: 0.62, metalness: 0.0, envMapIntensity: 0.5
  });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1d1410, roughness: 0.6, metalness: 0.0 });
  const white = new THREE.MeshStandardMaterial({ color: 0x574a3e, roughness: 0.70, metalness: 0.0, envMapIntensity: 0.25 });
  const irisMat = new THREE.MeshStandardMaterial({ color: opts.iris || 0x2b1c12, roughness: 0.20, metalness: 0.0, envMapIntensity: 1.0 });
  const lip = new THREE.MeshStandardMaterial({
    color: (skinMat && skinMat.color) ? skinMat.color.clone().multiplyScalar(0.62) : new THREE.Color('#6b4230'),
    roughness: 0.5, metalness: 0.0
  });
  const mouthMat = new THREE.MeshStandardMaterial({ color: 0x1a0d0b, roughness: 0.85, metalness: 0.0 });

  // ---- 5. proportions, all as fractions of head height
  // vertical anchor is the chin (the lowest head-weighted vertex), not the box centre,
  // because the box includes the hair volume above the skull
  const eyeSep = 0.036;
  const eyeVert = 0.012;
  const eyeR = 0.0134;

  const eyes = [];
  for (const sgn of [-1, 1]) {
    const p = surface(sgn * eyeSep, eyeVert);
    const eyeG = frame(p.clone().addScaledVector(fwd, eyeR * 0.45));
    const ball = new THREE.Mesh(new THREE.SphereGeometry(eyeR, 16, 12), white);
    ball.scale.set(1.0, 0.80, 0.45);
    eyeG.add(ball);
    const ir = new THREE.Mesh(new THREE.SphereGeometry(eyeR * 0.42, 12, 10), irisMat);
    ir.position.set(0, 0, eyeR * 0.26);
    ir.scale.set(1, 1, 0.42);
    eyeG.add(ir);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(eyeR * 0.20, 8, 8), dark);
    pupil.position.set(0, 0, eyeR * 0.36);
    pupil.scale.set(1, 1, 0.42);
    eyeG.add(pupil);
    const lidG = new THREE.Group();
    const lid = new THREE.Mesh(new THREE.SphereGeometry(eyeR * 1.04, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.46), skin);
    lid.position.z = -eyeR * 0.02;
    lidG.add(lid);
    lidG.rotation.x = -0.62;
    const lash = new THREE.Mesh(new THREE.BoxGeometry(eyeR * 2.05, eyeR * 0.16, eyeR * 0.30), dark);
    lash.position.set(0, eyeR * 0.52, eyeR * 0.52);
    eyeG.add(lash);
    eyeG.add(lidG);
    eyes.push({ eyeG, lidG, sgn });
  }

  const browVert = 0.039;
  const brows = [];
  for (const sgn of [-1, 1]) {
    const p = surface(sgn * eyeSep, browVert);
    const browG = frame(p.clone().addScaledVector(fwd, 0.004));
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.008, 0.010), dark);
    brow.rotation.z = sgn * -0.16;
    browG.add(brow);
    brows.push({ browG, brow, sgn });
  }

  const noseW = 0.016;
  const noseLen = 0.026;
  const noseVert = -0.004;
  const noseG = frame(surface(0, noseVert));
  const nose = new THREE.Mesh(new THREE.CylinderGeometry(noseW * 0.34, noseW * 0.60, noseLen, 6), skin);
  nose.rotation.x = Math.PI / 2 - 0.16;
  nose.position.z = noseLen * 0.30;
  noseG.add(nose);
  const noseBase = new THREE.Mesh(new THREE.SphereGeometry(noseW * 0.55, 10, 8), skin);
  noseBase.scale.set(1.0, 0.55, 0.5);
  noseBase.position.set(0, -noseLen * 0.16, noseLen * 0.12);
  noseG.add(noseBase);

  const mouthW = 0.033;
  const mouthVert = -0.037;
  const mouthG = frame(surface(0, mouthVert).addScaledVector(fwd, 0.003));
  const cavity = new THREE.Mesh(new THREE.BoxGeometry(mouthW, 0.009, 0.008), mouthMat);
  cavity.position.z = 0.002;
  mouthG.add(cavity);
  const upperLip = new THREE.Mesh(new THREE.BoxGeometry(mouthW * 1.06, 0.007, 0.009), lip);
  upperLip.position.set(0, 0.007, 0.002);
  mouthG.add(upperLip);
  const lowerLip = new THREE.Mesh(new THREE.BoxGeometry(mouthW * 0.94, 0.008, 0.009), lip);
  lowerLip.position.set(0, -0.008, 0.002);
  mouthG.add(lowerLip);

  group.traverse((m) => { if (m.isMesh) m.castShadow = false; });
  ch.root.updateMatrixWorld(true);
  head.attach(group);          // world transform preserved; the group now rides the head
  ch.root.updateMatrixWorld(true);

  ch.face = {
    group, eyes, brows, nose, noseG, mouthG, cavity, upperLip, lowerLip,
    dbg: Object.assign(meas, { used: sane ? 'measured' : 'bone', hh, depth, hw: +hw.toFixed(4), C: [+C.x.toFixed(3), +C.y.toFixed(3), +C.z.toFixed(3)] }),
    blink(v2) {
      const a = Math.max(0, Math.min(1, v2));
      for (const e of eyes) e.lidG.rotation.x = -0.62 + a * 1.9;
    },
    mouth(open, shape = 0) {
      const o = Math.max(0, Math.min(1, open));
      cavity.scale.y = 0.3 + o * 2.6;
      cavity.scale.x = 1.0 - Math.abs(shape) * 0.16;
      upperLip.position.y = 0.007 + o * 0.005;
      lowerLip.position.y = -0.008 - o * 0.008;
      upperLip.rotation.z = shape * 0.22;
      lowerLip.rotation.z = shape * 0.16;
    },
    brow(raise = 0, tilt = 0) {
      for (const e of brows) {
        e.brow.rotation.z = e.sgn * (-0.16 + tilt * 0.30);
        e.brow.position.y = raise * 0.012 * hh;
      }
    }
  };
  ch.face.blink(opts.blink ?? 0.0);
  ch.face.mouth(opts.mouth ?? 0.04, opts.mouthShape ?? 0);
  return ch.face;
}

export async function loadCast(base) {
  const files = {
    babu: 'modular_men_Farmer.glb',
    john: 'modular_men_Suit.glb',
    oldman: 'modular_men_Casual2.glb',
    goon1: 'modular_men_Punk.glb',
    woman: 'modular_women_Casual.glb',
    goon3: 'modular_men_Adventurer.glb',
    villager: 'modular_men_Worker.glb'
  };
  const out = {};
  for (const [k, f] of Object.entries(files)) {
    out[k] = await loadCharacter(base + f);
  }
  return out;
}

// ------------------------------------------------------------------ reach ---
// Put a hand where you want it. Guessing pose() angles for a two-handed grip wasted a
// whole run: the arms kept ending up sideways or behind the back. This does a small
// coordinate descent on the shoulder (two world axes) and the elbow (one) until the
// hand lands on the target, so the caller only has to say where the hand goes.
export function reach(ch, side, target, opts = {}) {
  const b = ch.bones;
  const pick = (n) => b[n] || b[n.replace(/[^A-Za-z0-9]/g, '')];
  const ua = pick('UpperArm.' + side), la = pick('LowerArm.' + side), hd = pick('Hand.' + side);
  if (!ua || !la || !hd) return 99;
  const baseU = ua.quaternion.clone(), baseL = la.quaternion.clone();
  const sideAx = new THREE.Vector3(1, 0, 0).applyQuaternion(ch.root.quaternion).normalize();
  const upAx = new THREE.Vector3(0, 1, 0);
  const p = [0, 0, 0];
  const apply = () => {
    ua.quaternion.copy(baseU); la.quaternion.copy(baseL);
    ua.rotateOnWorldAxis(sideAx, THREE.MathUtils.degToRad(p[0]));
    ua.rotateOnWorldAxis(upAx, THREE.MathUtils.degToRad(p[1]));
    la.rotateOnWorldAxis(sideAx, THREE.MathUtils.degToRad(p[2]));
    ch.root.updateMatrixWorld(true);
    return hd.getWorldPosition(new THREE.Vector3()).distanceTo(target);
  };
  let best = apply();
  const steps = opts.steps || [24, -24, 10, -10, 4, -4, 1.5, -1.5];
  for (let it = 0; it < (opts.iters || 9); it++) {
    for (let i = 0; i < 3; i++) {
      for (const d of steps) {
        p[i] += d;
        const e = apply();
        if (e < best - 1e-4) best = e; else p[i] -= d;
      }
    }
  }
  apply();
  return best;
}
