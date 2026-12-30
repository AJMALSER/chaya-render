// Procedural skeletal animation for the rigged cast.
//
// The character packs ship no animation clips, so the motion is authored here on the real
// skeleton: breathing, weight shifts, head business, hand and finger life, talking gestures and
// a walk cycle. Every channel is a rotation on a bone the rig already has, so the skin deforms
// with it - this is skeletal animation, not a transform on the whole figure.
import * as THREE from 'three';

const R = THREE.MathUtils.degToRad;
const CHARS = [];
const D2 = Math.PI * 2;

function bone(ch, name) {
  const b = ch.bones;
  return b[name] || b[name.replace(/[^A-Za-z0-9]/g, '')] || null;
}

// per-character phase so a group does not move in lockstep
function seedOf(ch) {
  if (ch.__seed == null) {
    let s = 0;
    for (const c of String(ch.roleKey || ch.height || 'x')) s = (s * 31 + c.charCodeAt(0)) % 9973;
    ch.__seed = s / 9973;
  }
  return ch.__seed;
}

export function register(ch) { CHARS.push(ch); ch.__anim = { base: new Map() }; return ch; }

// snapshot the pose the shot asked for, so every frame animates from it rather than drifting
export function captureBase(ch) {
  if (!ch.__anim) return;
  ch.__anim.base.clear();
  for (const name of ['Hips', 'Chest', 'Neck', 'Head', 'UpperArm.L', 'UpperArm.R', 'LowerArm.L',
    'LowerArm.R', 'Hand.L', 'Hand.R', 'Shoulder.L', 'Shoulder.R', 'UpperLeg.L', 'UpperLeg.R',
    'LowerLeg.L', 'LowerLeg.R', 'Foot.L', 'Foot.R']) {
    const b = bone(ch, name);
    if (b) ch.__anim.base.set(name, b.rotation.clone());
  }
}

function add(ch, name, dx, dy, dz) {
  const b = bone(ch, name);
  const base = ch.__anim && ch.__anim.base.get(name);
  if (!b) return;
  if (base) b.rotation.set(base.x + R(dx || 0), base.y + R(dy || 0), base.z + R(dz || 0));
  else b.rotation.set(R(dx || 0), R(dy || 0), R(dz || 0));
}

// opts: {talk: 0..1, walk: 0..1, walkSpeed, look: 0..1, gesture: 0..1}
export function animate(ch, t, opts = {}) {
  if (!ch.__anim) return;
  const s = seedOf(ch);
  const talk = opts.talk || 0;
  const walk = opts.walk || 0;
  const speed = opts.walkSpeed || 1.0;
  const breathe = Math.sin(D2 * 0.22 * t + s * D2);
  const sway = Math.sin(D2 * 0.11 * t + s * D2);
  const shift = Math.sin(D2 * 0.077 * t + s * 3.1);
  const nod = Math.sin(D2 * 0.31 * t + s * 1.7);
  const look = Math.sin(D2 * 0.043 * t + s * 5.3);

  // breathing in the chest and a counter-move in the hips: the whole body is alive
  add(ch, 'Chest', -0.55 * breathe, 0, 0.35 * shift);
  add(ch, 'Hips', 0.25 * shift, 1.1 * shift, 0.9 * shift);
  add(ch, 'Neck', -0.35 * breathe + 0.4 * nod * (0.4 + talk), 0, -0.5 * shift);

  // head business: slow look-around, and when talking, nods and small turns on the beat
  const headYaw = (opts.look === 0 ? 0 : 5.5 * look) + talk * 3.2 * Math.sin(D2 * 0.55 * t + s * 2.2);
  const headPitch = 1.6 * nod + talk * 2.6 * Math.sin(D2 * 0.9 * t + s * 4.4);
  add(ch, 'Head', headPitch, headYaw, 0.8 * shift);

  // arms: hang with a little life, and gesture while talking
  const gest = talk * (0.5 + 0.5 * Math.sin(D2 * 0.42 * t + s * 1.3));
  add(ch, 'Shoulder.L', 0.4 * breathe, 0, 0);
  add(ch, 'Shoulder.R', 0.4 * breathe, 0, 0);
  add(ch, 'UpperArm.L', 1.1 * sway - 7 * gest, 0, -2.2 * breathe - 5 * gest);
  add(ch, 'UpperArm.R', 1.1 * sway - 9 * gest, 0, 2.2 * breathe + 7 * gest);
  add(ch, 'LowerArm.L', -3 * gest + 1.5 * sway, 0, 0);
  add(ch, 'LowerArm.R', -4 * gest + 1.5 * sway, 0, 0);
  add(ch, 'Hand.L', 2 * sway, 0, 1.5 * breathe);
  add(ch, 'Hand.R', 2 * sway, 0, -1.5 * breathe);

  // walk: legs swing, arms counter-swing, the pelvis rises and falls
  if (walk > 0.001) {
    const ph = D2 * 0.95 * speed * t + s * D2;
    const legA = 26 * walk, armA = 18 * walk;
    add(ch, 'UpperLeg.L', legA * Math.sin(ph), 0, 0);
    add(ch, 'UpperLeg.R', -legA * Math.sin(ph), 0, 0);
    add(ch, 'LowerLeg.L', Math.max(0, 34 * walk * Math.sin(ph + 1.9)), 0, 0);
    add(ch, 'LowerLeg.R', Math.max(0, 34 * walk * Math.sin(ph + 1.9 + Math.PI)), 0, 0);
    add(ch, 'Foot.L', -8 * walk * Math.sin(ph + 0.6), 0, 0);
    add(ch, 'Foot.R', -8 * walk * Math.sin(ph + 0.6 + Math.PI), 0, 0);
    add(ch, 'UpperArm.L', armA * Math.sin(ph + Math.PI), 0, 0);
    add(ch, 'UpperArm.R', armA * Math.sin(ph), 0, 0);
    add(ch, 'Hips', 1.5 * walk * Math.sin(2 * ph), 0, 2.5 * walk * Math.sin(ph));
  }
  if (ch.root) ch.root.position.y = (ch.__groundY ?? ch.root.position.y);
}

export function animateAll(t, optsOf) {
  for (const ch of CHARS) animate(ch, t, (optsOf && optsOf(ch)) || {});
}
