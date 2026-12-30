// 2D illustrated cast for the chaayakkada film.
//
// The sets, rain, light and grade stay 3D. Every character is a drawn figure on a
// camera-facing plane: a small 3D skeleton in the figure's own space is projected
// orthographically into the drawing, so a pose is real joint angles with real
// foreshortening, and the result is rendered as a drawn illustration (warm outline,
// two-tone shading) instead of flat cut-out art.
//
// The plane is a MeshStandardMaterial so the shop lamp, sky light and bloom fall on it
// like everything else, and it casts a real shadow on the floor.
import * as THREE from 'three';
import { preparePeep, composePeep } from './peeps.js';

// character -> drawn parts (Open Peeps atoms)
const PEEP = {
  babu:   { pose: 'standing/easing-1', head: 'Shaved 1', facial: 'Moustache 3',
            faces: { closed: 'Calm', open: 'Explaining', smile: 'Smile' },
            scale: 1.08, bands: { shirt: 1100, trouser: 2400 } },
  john:   { pose: 'standing/blazer-3', head: 'Short 1', facial: null,
            faces: { closed: 'Serious', open: 'Explaining', smile: 'Contempt' },
            scale: 1.02, bands: { shirt: 1050, trouser: 2380 } },
  oldman: { pose: 'standing/easing-2', head: 'Gray Short', facial: 'Full 2',
            faces: { closed: 'Solemn', open: 'Awe', smile: 'Smile' },
            scale: 0.94, bands: { shirt: 1080, trouser: 2390 } },
  goon1:  { pose: 'standing/crossed_arms-1', head: 'Shaved 3', facial: 'Moustache 1',
            faces: { closed: 'Serious', open: 'Rage', smile: 'Cheeky' },
            scale: 1.00, bands: { shirt: 1060, trouser: 2380 } },
  goon3:  { pose: 'standing/pointing_finger-1', head: 'Mohawk 2', facial: 'Goatee 1',
            faces: { closed: 'Contempt', open: 'Rage', smile: 'Cheeky' },
            scale: 1.01, bands: { shirt: 1060, trouser: 2380 } },
  villager: { pose: 'standing/easing-1', head: 'Short 2', facial: null,
            faces: { closed: 'Calm', open: 'Explaining', smile: 'Smile' },
            scale: 1.00, bands: { shirt: 1060, trouser: 2380 } },
  reg3:   { pose: 'standing/resting-1', head: 'Flat Top', facial: null,
            faces: { closed: 'Serious', open: 'Explaining', smile: 'Cheeky' },
            scale: 1.00, bands: { shirt: 1060, trouser: 2380 } },
  woman:  { pose: 'standing/walking-1', head: 'Medium 2', facial: null,
            faces: { closed: 'Calm', open: 'Explaining', smile: 'Smile' },
            scale: 1.00, bands: { shirt: 1060, trouser: 2380 } },
};
const PEEP_W = 1645, PEEP_H = 3060, PEEP_PAD = 560;
const PEEP_FEET = PEEP_PAD + 2480, PEEP_TOP = PEEP_PAD - 545;


const D2R = Math.PI / 180;

// body metrics, metres, feet on y=0
const M = {
  ankle: 0.085, knee: 0.455, hip: 0.870, waist: 0.980, chest: 1.205,
  shoulder: 1.375, neck: 1.435, headY: 1.575, headTop: 1.725,
  shoulderX: 0.190, hipX: 0.100,
  upperArm: 0.280, forearm: 0.255, hand: 0.175,
  thigh: 0.430, shin: 0.385,
  headW: 0.152, headH: 0.225,
};

const ROLES = {
  Farmer: 'babu', Suit: 'john', Casual2: 'oldman', Punk: 'goon1',
  Adventurer: 'goon3', Worker: 'villager', Casual: 'woman',
};

// per-role silhouette and wardrobe; colours come from tint()
const ROLE = {
  babu:   { build: 1.00, vest: true, mundu: true, towel: true, moust: true, hair: 'crop',  stoop: 0.0 },
  john:   { build: 1.04, suit: true,  mundu: false, towel: false, moust: false, hair: 'slick', stoop: 0.0 },
  oldman: { build: 0.94, vest: false, mundu: true, towel: false, moust: true, hair: 'white', stoop: 0.55 },
  goon1:  { build: 1.06, checks: true, mundu: false, towel: false, moust: false, hair: 'buzz', stoop: 0.0 },
  goon3:  { build: 1.02, checks: true, mundu: false, towel: false, moust: false, hair: 'buzz', stoop: 0.05 },
  villager: { build: 0.98, mundu: true, towel: false, moust: false, hair: 'crop', stoop: 0.05 },
  young:  { build: 0.96, mundu: false, towel: false, moust: false, hair: 'crop', stoop: 0.0 },
  woman:  { build: 0.92, mundu: false, saree: true, towel: false, moust: false, hair: 'long', stoop: 0.0 },
};

// role that speaks each voice take (build_audio.py PLACE stems)
const VOICE_ROLE = { dasan: 'goon3', babu: 'babu', soman: 'villager', assistant: 'villager', suni: 'goon1', oldman: 'oldman', goonda: 'goon1' };

// ---- framing standard -------------------------------------------------------
// A single character is framed as a medium shot: head = 25% of the frame height,
// measured through the shot's own camera, so every shot lands the same size without
// moving its camera. Group shots (more than one figure in the scene) keep their own
// lens: there the group fills the width instead.
const FRAME = { headFrac: 0.25 };
let FIGCOUNT = 0;

let LASTFIG = null;

export function frameOn(camera) {
  if (location.search.includes('nofit')) return;
  if (FIGCOUNT !== 1 || !LASTFIG) return;
  const ch = LASTFIG, sc = ch.root.scale.y || 1;
  const head = new THREE.Vector3(0, 1.575 * sc, 0).add(ch.root.position);
  const d = camera.position.distanceTo(head);
  if (!(d > 0.2)) return;
  const fov = THREE.MathUtils.radToDeg(2 * Math.atan((0.225 * sc) / (2 * FRAME.headFrac * d)));
  camera.fov = Math.min(80, Math.max(3, fov));
  camera.updateProjectionMatrix();
  camera.lookAt(head.clone().add(new THREE.Vector3(0, -0.035 * sc, 0)));
  camera.updateMatrixWorld();
  ch.framed = { d: +d.toFixed(2), fov: +camera.fov.toFixed(1) };
  if (!ch.frameLogged) { ch.frameLogged = true; console.error('FRAME', ch.roleKey, JSON.stringify(ch.framed)); }
}
window.__frameOn = frameOn;

let GRAIN = null;
function grainPattern(ctx) {
  if (GRAIN) return ctx.createPattern(GRAIN, 'repeat');
  const N = 128, c = document.createElement('canvas');
  c.width = c.height = N;
  const g = c.getContext('2d');
  const img = g.createImageData(N, N);
  let seed = 991;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < N * N; i++) {
    const v = 118 + (rnd() - 0.5) * 150;
    img.data[i * 4] = v; img.data[i * 4 + 1] = v * 0.99; img.data[i * 4 + 2] = v * 0.95;
    img.data[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  GRAIN = c;
  return ctx.createPattern(GRAIN, 'repeat');
}
let TALK = null;          // {shot: {role: [open per frame]}}
let TALK_TRIED = false;

function shotNumber() {
  const m = /shot(\d+)/.exec(location.pathname + location.search);
  return m ? parseInt(m[1], 10) : 0;
}

function talkAt(role) {
  if (!TALK || !role) return 0;
  const n = shotNumber();
  const forShot = TALK[String(n)];
  if (!forShot) return 0;
  const arr = forShot[role];
  if (!arr || !arr.length) return 0;
  const t = window.__curT || 0;
  const i = Math.max(0, Math.min(arr.length - 1, Math.round(t * 10)));
  return arr[i] || 0;
}

// the pages assign window.__renderFrame once the scene is built; wrap it so the
// figures know the exact time of the frame being drawn
try {
  let cur = null;
  Object.defineProperty(window, '__renderFrame', {
    configurable: true,
    get() { return cur; },
    set(fn) {
      cur = function (t) { window.__curT = t; return fn(t); };
    },
  });
} catch (e) { /* older browser: talk stays closed */ }

// ------------------------------------------------------------------ skeleton --
// Two-bone IK: mid joint between a and b, lengths l1/l2, pole hint for the bend.
function ik(a, b, l1, l2, pole) {
  const d = new THREE.Vector3().subVectors(b, a);
  let dist = d.length() || 1e-4;
  const maxD = (l1 + l2) * 0.999;
  if (dist > maxD) { d.multiplyScalar(maxD / dist); dist = maxD; }
  const dir = d.clone().normalize();
  const cosA = Math.max(-1, Math.min(1, (l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist)));
  const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
  const n = pole.clone().sub(dir.clone().multiplyScalar(pole.dot(dir))).normalize();
  return a.clone().addScaledVector(dir, l1 * cosA).addScaledVector(n, l1 * sinA);
}

const D = (v) => (v || 0) * D2R;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

function rotY(v, a) { const c = Math.cos(a), s = Math.sin(a); return V(v.x * c + v.z * s, v.y, -v.x * s + v.z * c); }
function rotX(v, a) { const c = Math.cos(a), s = Math.sin(a); return V(v.x, v.y * c - v.z * s, v.y * s + v.z * c); }
function rotZ(v, a) { const c = Math.cos(a), s = Math.sin(a); return V(v.x * c - v.y * s, v.x * s + v.y * c, v.z); }

// Build the joint positions for a pose. Local space: +x his right, +y up, +z forward.
export function solvePose(P) {
  const role = ROLE[P.role] || ROLE.villager;
  const stoop = (role.stoop || 0) * 14;
  const J = {};
  const weight = P.weight || 0;                 // -1..1, + = weight on his right leg
  const hipRoll = D(P.hipRoll || 0) + weight * 0.055;
  const pitch = D(P.hipsPitch || 0) + D(P.chest || 0) * 0.35 + D(stoop);
  const yaw = D(P.hipYaw || 0) + D(P.chestYaw || 0);

  // pelvis: shifts over the weighted leg and drops a touch
  const pelvis = V(weight * 0.030, M.hip - 0.012 - Math.abs(weight) * 0.008 - (P.crouch || 0) * 0.05, 0);
  J.pelvis = pelvis;

  // feet stay planted: solve the legs up from the ground so the weight is real
  const stance = 0.098;
  const aL = V(-stance + (P.footSpreadL || 0), M.ankle, (P.footFwdL || 0) * 0.10);
  const aR = V(stance + (P.footSpreadR || 0), M.ankle, (P.footFwdR || 0) * 0.10);
  J.ankleL = aL; J.ankleR = aR;
  const hipL = pelvis.clone().add(V(-M.hipX, 0.02, 0));
  const hipR = pelvis.clone().add(V(M.hipX, 0.02, 0));
  J.hipL = hipL; J.hipR = hipR;
  const kneePole = V(0, 0, 1).add(V(0.35 * (P.kneeOut || 0), 0, 0));
  J.kneeL = ik(hipL, aL, M.thigh, M.shin, kneePole);
  J.kneeR = ik(hipR, aR, M.thigh, M.shin, kneePole);
  // toe direction, for the shoe
  J.toeL = aL.clone().add(V(-0.02, -0.055, 0.115));
  J.toeR = aR.clone().add(V(0.02, -0.055, 0.115));

  // spine: pelvis -> waist -> chest, with a small S so it is not a plank
  const spineDir = rotY(rotX(V(0, 1, 0), -pitch), yaw);
  const waist = pelvis.clone().addScaledVector(spineDir, M.waist - M.hip).add(V(0, 0, -0.012));
  const chest = waist.clone().addScaledVector(spineDir, M.chest - M.waist);
  J.waist = waist; J.chest = chest;
  const neck = chest.clone().addScaledVector(spineDir, M.neck - M.chest);
  J.neck = neck;

  // shoulders ride the chest, rolled with the pelvis and yawed with the chest
  const rightAx = rotY(rotZ(V(1, 0, 0), hipRoll * 0.5), yaw);
  const shC = chest.clone().addScaledVector(spineDir, M.shoulder - M.chest);
  J.shoulderC = shC;
  J.shoulderL = shC.clone().addScaledVector(rightAx, -M.shoulderX * (P.build || 1));
  J.shoulderR = shC.clone().addScaledVector(rightAx, M.shoulderX * (P.build || 1));

  // head: neck pitch + yaw + tilt
  const headDir = rotY(rotX(V(0, 1, 0), -D(P.headPitch || 0) - D(P.neck || 0)), yaw + D(P.headYaw || 0));
  const headBase = neck.clone();
  const headC = headBase.clone().addScaledVector(headDir, M.headY - M.neck).add(V(0, 0.004, 0.006));
  J.headBase = headBase; J.head = headC;
  J.headDir = headDir;
  J.headRoll = D(P.headTilt || 0) + hipRoll * 0.3;
  J.headYawRel = yaw + D(P.headYaw || 0);

  // arms: angle below horizontal (80 = hanging), then forward swing, then elbow
  for (const side of ['L', 'R']) {
    const sgn = side === 'L' ? -1 : 1;
    const hang = P['arm' + side] != null ? P['arm' + side] : 80;
    const swing = P['shoulderFwd' + side] != null ? P['shoulderFwd' + side] : (P.shoulderFwd || 0);
    const elb = P['elbow' + side] != null ? P['elbow' + side] : 8;
    const elbF = P['elbowFwd' + side] != null ? P['elbowFwd' + side] : (P.elbowFwd || 0);
    const out = sgn * (90 - hang) * D2R;                 // swing out to the side
    let up = rotZ(V(0, -1, 0), -out);
    up = rotX(up, -D(swing));                            // bring it forward
    up = rotY(up, yaw * 0.6);
    const sh = J['shoulder' + side];
    if (P.reach && P.reach[side]) {
      const t = P.reach[side];
      const tw = V(t.x, t.y, t.z || 0);
      const pole = V(sgn * 0.75, -0.30, 0.55);
      const el2 = ik(sh, tw, M.upperArm, M.forearm, pole);
      J['elbow' + side] = el2;
      J['wrist' + side] = tw;
      J['armDir' + side] = tw.clone().sub(el2).normalize();
      continue;
    }
    const el = sh.clone().addScaledVector(up.normalize(), M.upperArm);
    let fd = up.clone();
    fd = rotX(fd, -D(elbF));
    fd = rotZ(fd, -sgn * D(elb) * 0.55);
    const wr = el.clone().addScaledVector(fd.normalize(), M.forearm);
    J['elbow' + side] = el;
    J['wrist' + side] = wr;
    J['armDir' + side] = fd.clone().normalize();
  }
  return J;
}

// -------------------------------------------------------------------- colour --
function hex(c) {
  if (typeof c === 'number') return '#' + c.toString(16).padStart(6, '0');
  return c || '#888888';
}
function mix(a, b, t) {
  const pa = parseInt(hex(a).slice(1), 16), pb = parseInt(hex(b).slice(1), 16);
  const r = Math.round(((pa >> 16) & 255) * (1 - t) + ((pb >> 16) & 255) * t);
  const g = Math.round(((pa >> 8) & 255) * (1 - t) + ((pb >> 8) & 255) * t);
  const bl = Math.round((pa & 255) * (1 - t) + (pb & 255) * t);
  return '#' + ((1 << 24) + (r << 16) + (g << 8) + bl).toString(16).slice(1);
}
const OUTLINE_OF = (c) => mix(c, '#2a1a10', 0.74);
const SHADOW_OF = (c) => mix(c, '#1d1712', 0.34);
const LIGHT_OF = (c) => mix(c, '#ffe9c8', 0.24);

// --------------------------------------------------------------------- shapes --
function lerpP(a, b, t) { return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: (a.z || 0) + ((b.z || 0) - (a.z || 0)) * t }; }
function dirOf(a, b) { const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1; return { x: dx / l, y: dy / l }; }

// one continuous tapered limb through its joints: no ball joints, no stacked tubes
function limbPath(ctx, pts, ws, fill, lw) {
  const L = [], R = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], w = ws[i];
    let nx, ny;
    if (i === 0) { const d = dirOf(p, pts[1]); nx = -d.y; ny = d.x; }
    else if (i === pts.length - 1) { const d = dirOf(pts[i - 1], p); nx = -d.y; ny = d.x; }
    else {
      const d1 = dirOf(pts[i - 1], p), d2 = dirOf(p, pts[i + 1]);
      const n1 = { x: -d1.y, y: d1.x }, n2 = { x: -d2.y, y: d2.x };
      let mx = n1.x + n2.x, my = n1.y + n2.y;
      const m = Math.hypot(mx, my) || 1;
      const dot = Math.max(0.42, (mx / m) * n1.x + (my / m) * n1.y);
      nx = mx / m / dot; ny = my / m / dot;
    }
    L.push({ x: p.x + nx * w, y: p.y + ny * w });
    R.push({ x: p.x - nx * w, y: p.y - ny * w });
  }
  ctx.beginPath();
  const start = pts[0], sdir = dirOf(pts[0], pts[1]);
  ctx.arc(start.x, start.y, ws[0], Math.atan2(-sdir.x, sdir.y) + Math.PI, Math.atan2(sdir.y, sdir.x) + Math.PI, true);
  for (let i = 0; i < L.length; i++) ctx.lineTo(L[i].x, L[i].y);
  const end = pts[pts.length - 1], edir = dirOf(pts[pts.length - 2], end);
  ctx.arc(end.x, end.y, ws[ws.length - 1], Math.atan2(edir.y, edir.x) - Math.PI, Math.atan2(edir.y, edir.x), false);
  for (let i = R.length - 1; i >= 0; i--) ctx.lineTo(R[i].x, R[i].y);
  ctx.closePath();
  ctx.fillStyle = fill; ctx.fill();
  if (lw) { ctx.lineWidth = lw; ctx.strokeStyle = OUTLINE_OF(fill); ctx.lineJoin = 'round'; ctx.stroke(); }
}

function poly(ctx, pts, fill, lw, close = true) {
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  if (close) ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (lw) { ctx.lineWidth = lw; ctx.strokeStyle = OUTLINE_OF(fill || '#888'); ctx.lineJoin = 'round'; ctx.stroke(); }
}

// two-tone shading inside a filled shape: cool shade on the shadow side, warm edge on the other
function shadeIn(ctx, base, x0, x1) {
  const g = ctx.createLinearGradient(x0, 0, x1, 0);
  g.addColorStop(0, 'rgba(255,238,210,0.13)');
  g.addColorStop(0.42, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(22,15,9,0.34)');
  ctx.fillStyle = g;
  ctx.fill();
}

function armDraw(ctx, S, side, P, cols, lw) {
  const k = S.k;
  const sh = S['shoulder' + side], el = S['elbow' + side], wr = S['wrist' + side];
  const short = !!cols.shortSleeve;
  const sleevePt = short ? lerpP(sh, el, 0.55) : lerpP(el, wr, 0.88);
  const sleeveCol = mix(cols.cloth, '#ffffff', 0.06);
  const shIn = { x: sh.x + (sh.x > S.neck.x ? -0.008 : 0.008) * k, y: sh.y + 0.026 * k };
  limbPath(ctx, [shIn, el, sleevePt], [0.032 * k, 0.028 * k, 0.026 * k], sleeveCol, lw);
  // crease at the elbow and a fold at the shoulder
  ctx.save();
  ctx.strokeStyle = 'rgba(24,16,10,0.22)'; ctx.lineWidth = Math.max(1, 0.006 * k);
  ctx.beginPath();
  ctx.moveTo(el.x - 0.020 * k, el.y - 0.014 * k);
  ctx.quadraticCurveTo(el.x, el.y + 0.004 * k, el.x + 0.020 * k, el.y - 0.012 * k);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(sh.x - 0.016 * k, sh.y + 0.060 * k);
  ctx.quadraticCurveTo(sh.x + 0.004 * k, sh.y + 0.090 * k, sh.x + 0.014 * k, sh.y + 0.070 * k);
  ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, S.W, S.H);
  ctx.restore();
  // bare forearm from the cuff
  limbPath(ctx, [sleevePt, wr], [0.025 * k, 0.021 * k], cols.skin, lw);
  // cuff
  limbPath(ctx, [lerpP(sleevePt, sh, 0.10), sleevePt], [0.027 * k, 0.025 * k], mix(sleeveCol, '#000000', 0.18), lw * 0.7);
  return wr;
}

function handDraw(ctx, S, wr, dir, P, pose, cols, lw) {
  const k = S.k;
  const d = S.pdir(dir);
  const ang = Math.atan2(d.y, d.x) + Math.PI / 2;
  ctx.save();
  ctx.translate(wr.x, wr.y);
  ctx.rotate(ang);
  const w = 0.030 * k, h = 0.062 * k;
  const fill = cols.skin;
  const palm = (rx, ry, yy) => {
    ctx.beginPath(); ctx.ellipse(0, yy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = fill; ctx.fill();
    ctx.lineWidth = lw; ctx.strokeStyle = OUTLINE_OF(fill); ctx.stroke();
  };
  if (pose === 'grip') {
    palm(w * 0.95, h * 0.34, h * 0.20);
    // fingers curled round whatever the hand holds
    ctx.beginPath();
    ctx.ellipse(0, h * 0.26, w * 0.44, h * 0.22, 0, 0, Math.PI * 2);
    ctx.fillStyle = mix(fill, '#2a1a10', 0.26); ctx.fill();
    ctx.lineWidth = lw * 0.8; ctx.strokeStyle = OUTLINE_OF(fill); ctx.stroke();
  } else if (pose === 'point') {
    palm(w * 0.92, h * 0.30, h * 0.18);
    limbPath(ctx, [{ x: -w * 0.18, y: h * 0.28 }, { x: -w * 0.12, y: h * 0.95 }], [w * 0.26, w * 0.20], fill, lw * 0.85);
  } else if (pose === 'open') {
    palm(w * 1.10, h * 0.34, h * 0.22);
    for (let i = -1; i <= 1; i++) {
      limbPath(ctx, [{ x: i * w * 0.48, y: h * 0.32 }, { x: i * w * 0.62, y: h * 0.82 }], [w * 0.24, w * 0.19], fill, lw * 0.8);
    }
  } else {
    palm(w * 0.90, h * 0.32, h * 0.20);
    for (let i = -1; i <= 1; i++) {
      limbPath(ctx, [{ x: i * w * 0.34, y: h * 0.30 }, { x: i * w * 0.36, y: h * 0.62 }], [w * 0.19, w * 0.16], mix(fill, '#000000', 0.05), lw * 0.7);
    }
  }
  ctx.restore();
}

function legDraw(ctx, S, side, P, cols, lw) {
  const k = S.k;
  const hip = S['hip' + side], knee = S['knee' + side], ank = S['ankle' + side];
  const trouser = cols.legCol || cols.trousers;
  limbPath(ctx, [hip, knee, ank], [0.068 * k, 0.050 * k, 0.038 * k], trouser, lw);
  ctx.save();
  ctx.strokeStyle = 'rgba(20,14,9,0.20)'; ctx.lineWidth = Math.max(1, 0.006 * k);
  ctx.beginPath();
  ctx.moveTo(knee.x - 0.024 * k, knee.y - 0.012 * k);
  ctx.quadraticCurveTo(knee.x, knee.y + 0.006 * k, knee.x + 0.024 * k, knee.y - 0.010 * k);
  ctx.stroke();
  ctx.restore();
  // ankle + shoe, pointed the way the foot faces
  const fwd = S.pdir(new THREE.Vector3(0, 0, 1));
  const fl = Math.hypot(fwd.x, fwd.y) || 1;
  const dx = fwd.x / fl * 0.125 * k, dy = -fwd.y / fl * 0.070 * k;
  ctx.beginPath();
  ctx.moveTo(ank.x - 0.030 * k, ank.y + 0.010 * k);
  ctx.quadraticCurveTo(ank.x + dx * 0.35, ank.y - 0.005 * k, ank.x + dx, ank.y + dy);
  ctx.quadraticCurveTo(ank.x + dx * 0.6, ank.y + 0.030 * k, ank.x - 0.026 * k, ank.y + 0.028 * k);
  ctx.closePath();
  ctx.fillStyle = cols.shoe || '#241c14'; ctx.fill();
  ctx.lineWidth = lw; ctx.strokeStyle = OUTLINE_OF(cols.shoe || '#241c14'); ctx.stroke();
}

function torsoDraw(ctx, S, P, cols, role, lw) {
  const k = S.k;
  const hipL = S.hipL, hipR = S.hipR, shL = S.shoulderL, shR = S.shoulderR, nk = S.neck, wst = S.waist;
  const body = () => {
    ctx.beginPath();
    ctx.moveTo(hipL.x - 0.098 * k, hipL.y + 0.03 * k);
    ctx.quadraticCurveTo(hipL.x - 0.112 * k, wst.y, wst.x - 0.132 * k, wst.y - 0.02 * k);
    ctx.bezierCurveTo(shL.x - 0.062 * k, shL.y - 0.10 * k, shL.x - 0.034 * k, shL.y - 0.020 * k, shL.x + 0.014 * k, shL.y - 0.014 * k);
    ctx.quadraticCurveTo(nk.x - 0.052 * k, nk.y - 0.012 * k, nk.x - 0.036 * k, nk.y);
    ctx.lineTo(nk.x + 0.036 * k, nk.y);
    ctx.quadraticCurveTo(nk.x + 0.052 * k, nk.y - 0.012 * k, shR.x - 0.014 * k, shR.y - 0.014 * k);
    ctx.bezierCurveTo(shR.x + 0.034 * k, shR.y - 0.020 * k, shR.x + 0.062 * k, shR.y - 0.10 * k, wst.x + 0.132 * k, wst.y - 0.02 * k);
    ctx.quadraticCurveTo(hipR.x + 0.112 * k, wst.y, hipR.x + 0.098 * k, hipR.y + 0.03 * k);
    ctx.quadraticCurveTo((hipR.x + hipL.x) / 2, hipL.y + 0.06 * k, hipL.x - 0.098 * k, hipL.y + 0.03 * k);
    ctx.closePath();
  };
  body();
  ctx.fillStyle = cols.cloth; ctx.fill();
  ctx.save(); body(); ctx.clip();
  shadeIn(ctx, cols.cloth, hipL.x - 0.3 * k, hipR.x + 0.3 * k);
  // cloth folds: two soft creases down the front
  ctx.strokeStyle = 'rgba(0,0,0,0.13)'; ctx.lineWidth = Math.max(1, 0.008 * k);
  for (const o of [-0.055, 0.02, 0.07]) {
    ctx.beginPath();
    ctx.moveTo(wst.x + o * k, wst.y - 0.02 * k);
    ctx.quadraticCurveTo(wst.x + o * k + 0.01 * k, wst.y - 0.20 * k, wst.x + o * k * 0.7, shL.y + 0.02 * k);
    ctx.stroke();
  }
  ctx.restore();
  ctx.lineWidth = lw; ctx.strokeStyle = OUTLINE_OF(cols.cloth); body(); ctx.stroke();

  if (role.suit) {
    const cxm = nk.x;
    const collarY = nk.y + 0.010 * k;
    // shirt under the jacket
    poly(ctx, [
      { x: cxm - 0.048 * k, y: collarY }, { x: cxm + 0.048 * k, y: collarY },
      { x: cxm + 0.030 * k, y: collarY + 0.235 * k }, { x: cxm - 0.030 * k, y: collarY + 0.235 * k },
    ], cols.shirt || '#cfc8ba', lw * 0.7);
    // tie
    const ty = collarY + 0.012 * k;
    poly(ctx, [
      { x: cxm - 0.015 * k, y: ty }, { x: cxm + 0.015 * k, y: ty },
      { x: cxm + 0.020 * k, y: ty + 0.135 * k }, { x: cxm, y: ty + 0.175 * k },
      { x: cxm - 0.020 * k, y: ty + 0.135 * k },
    ], cols.tie || '#24262c', lw * 0.55);
    // lapels: from the collar out to the shoulder, down to the button
    for (const sgn of [-1, 1]) {
      poly(ctx, [
        { x: cxm + sgn * 0.020 * k, y: collarY },
        { x: cxm + sgn * 0.072 * k, y: collarY + 0.095 * k },
        { x: cxm + sgn * 0.052 * k, y: collarY + 0.255 * k },
        { x: cxm + sgn * 0.018 * k, y: collarY + 0.200 * k },
      ], mix(cols.cloth, '#ffffff', 0.07), lw * 0.6);
    }
    // jacket opening
    ctx.beginPath();
    ctx.moveTo(cxm + 0.006 * k, collarY + 0.200 * k);
    ctx.lineTo(cxm + 0.006 * k, wst.y + 0.010 * k);
    ctx.lineWidth = lw * 0.7; ctx.strokeStyle = OUTLINE_OF(cols.cloth); ctx.stroke();
  } else if (role.vest) {
    const cxm = nk.x;
    const collarY = nk.y + 0.012 * k;
    const vestCol = cols.vest || cols.cloth2 || '#b9ac93';
    poly(ctx, [
      { x: cxm - 0.072 * k, y: collarY + 0.045 * k },
      { x: cxm - 0.058 * k, y: wst.y - 0.030 * k },
      { x: cxm - 0.010 * k, y: wst.y - 0.045 * k },
      { x: cxm + 0.010 * k, y: wst.y - 0.045 * k },
      { x: cxm + 0.058 * k, y: wst.y - 0.030 * k },
      { x: cxm + 0.072 * k, y: collarY + 0.045 * k },
      { x: cxm + 0.028 * k, y: collarY + 0.062 * k },
      { x: cxm, y: collarY + 0.145 * k },
      { x: cxm - 0.028 * k, y: collarY + 0.062 * k },
    ], vestCol, lw * 0.7);
    ctx.fillStyle = 'rgba(38,26,16,0.45)';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.arc(cxm, collarY + 0.030 * k + i * 0.068 * k, 0.006 * k, 0, Math.PI * 2); ctx.fill();
    }
    // shirt collar
    poly(ctx, [
      { x: cxm - 0.034 * k, y: nk.y - 0.004 * k }, { x: cxm - 0.010 * k, y: collarY + 0.055 * k },
      { x: cxm, y: collarY + 0.010 * k }, { x: cxm + 0.010 * k, y: collarY + 0.055 * k },
      { x: cxm + 0.034 * k, y: nk.y - 0.004 * k },
    ], mix(cols.cloth, '#ffffff', 0.28), lw * 0.6);
  }
  if (role.checks) {
    ctx.save(); body(); ctx.clip();
    ctx.strokeStyle = mix(cols.cloth, '#e8e0cf', 0.30);
    ctx.lineWidth = Math.max(1, 0.011 * k);
    const top = nk.y + 0.02 * k, bot = hipL.y;
    for (let i = -8; i < 16; i++) {
      ctx.beginPath(); ctx.moveTo(hipL.x + i * 0.042 * k, bot); ctx.lineTo(hipL.x + i * 0.042 * k + 0.12 * k, top); ctx.stroke();
    }
    for (let i = -6; i < 14; i++) {
      const yy = top + i * 0.040 * k;
      ctx.beginPath(); ctx.moveTo(hipL.x - 0.2 * k, yy); ctx.lineTo(hipR.x + 0.2 * k, yy); ctx.stroke();
    }
    ctx.restore();
  }
  if (role.mundu) {
    const wy = wst.y + 0.012 * k;
    const kl = S.kneeL, kr = S.kneeR;
    const hemY = (kl.y + kr.y) / 2 + 0.010 * k;
    const munduCol = cols.mundu || cols.trousers || '#e6ddc4';
    const p0 = { x: hipL.x - 0.092 * k, y: wy };
    const p1 = { x: hipR.x + 0.092 * k, y: wy };
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.quadraticCurveTo(p1.x + 0.020 * k, wy + 0.16 * k, kr.x + 0.080 * k, hemY);
    ctx.quadraticCurveTo((kl.x + kr.x) / 2, hemY + 0.040 * k, kl.x - 0.080 * k, hemY);
    ctx.quadraticCurveTo(p0.x - 0.020 * k, wy + 0.16 * k, p0.x, p0.y);
    ctx.closePath();
    ctx.fillStyle = munduCol; ctx.fill();
    ctx.save(); ctx.clip();
    shadeIn(ctx, munduCol, p0.x - 0.05 * k, p1.x + 0.05 * k);
    ctx.strokeStyle = 'rgba(74,54,32,0.22)'; ctx.lineWidth = Math.max(1, 0.009 * k);
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo((p0.x + p1.x) / 2 + i * 0.034 * k, wy + 0.03 * k);
      ctx.quadraticCurveTo((p0.x + p1.x) / 2 + i * 0.040 * k, wy + 0.20 * k, (p0.x + p1.x) / 2 + i * 0.050 * k, hemY + 0.02 * k);
      ctx.stroke();
    }
    // shadow under the waist fold
    const g = ctx.createLinearGradient(0, wy, 0, wy + 0.09 * k);
    g.addColorStop(0, 'rgba(30,20,12,0.34)'); g.addColorStop(1, 'rgba(30,20,12,0)');
    ctx.fillStyle = g; ctx.fillRect(p0.x - 0.1 * k, wy, (p1.x - p0.x) + 0.2 * k, 0.09 * k);
    ctx.restore();
    ctx.lineWidth = lw; ctx.strokeStyle = OUTLINE_OF(munduCol);
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y);
    ctx.stroke();
    poly(ctx, [
      { x: p0.x, y: wy }, { x: p1.x, y: wy },
      { x: p1.x, y: wy + 0.030 * k }, { x: p0.x, y: wy + 0.030 * k },
    ], mix(munduCol, '#000000', 0.18), lw * 0.6);
  }
  if (role.towel) {
    limbPath(ctx, [
      { x: shL.x + 0.010 * k, y: shL.y - 0.010 * k },
      { x: shL.x + 0.055 * k, y: shL.y + 0.16 * k },
      { x: shL.x + 0.075 * k, y: shL.y + 0.34 * k },
    ], [0.026 * k, 0.032 * k, 0.028 * k], cols.towel || '#cfc6ae', lw * 0.8);
  }
}

function headDraw(ctx, S, P, cols, role, lw) {
  const k = S.k, c = S.head;
  const yaw = (P.__yawRel || 0) + D(P.headYaw || 0);
  const turn = Math.max(-1, Math.min(1, Math.sin(yaw)));
  const front = Math.cos(yaw);
  const hw = 0.090 * k, hh = 0.124 * k;
  const rx = hw * (0.40 + 0.60 * Math.abs(front));
  const ry = hh;
  const sc = P.headScale || 1;
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.rotate(S.headRoll || 0);
  ctx.scale(sc, sc);

  const skull = () => {
    ctx.beginPath();
    ctx.moveTo(-rx, -ry * 0.10);
    ctx.bezierCurveTo(-rx * 1.02, -ry * 1.02, -rx * 0.60, -ry * 1.10, 0, -ry * 1.10);
    ctx.bezierCurveTo(rx * 0.60, -ry * 1.10, rx * 1.02, -ry * 1.02, rx, -ry * 0.10);
    ctx.bezierCurveTo(rx * 0.96, ry * 0.48, rx * 0.66, ry * 0.90, turn * rx * 0.08, ry * 0.96);
    ctx.bezierCurveTo(-rx * 0.66, ry * 0.90, -rx * 0.96, ry * 0.48, -rx, -ry * 0.10);
    ctx.closePath();
  };
  skull();
  ctx.fillStyle = cols.skin; ctx.fill();
  ctx.save(); skull(); ctx.clip(); shadeIn(ctx, cols.skin, -rx * 1.4, rx * 1.4); ctx.restore();
  ctx.lineWidth = lw; ctx.strokeStyle = OUTLINE_OF(cols.skin); skull(); ctx.stroke();

  // ear on the far side of the turn
  const earX = -turn * rx * 0.84;
  ctx.beginPath();
  ctx.ellipse(earX, ry * 0.06, rx * 0.11, ry * 0.13, 0, 0, Math.PI * 2);
  ctx.fillStyle = mix(cols.skin, '#7a4a30', 0.20); ctx.fill();
  ctx.lineWidth = lw * 0.8; ctx.strokeStyle = OUTLINE_OF(cols.skin); ctx.stroke();

  // hair
  const hair = cols.hair || '#221a14';
  const hrx = rx * 1.05;
  const capY = role.hair === 'buzz' ? -ry * 0.30 : -ry * 0.12;
  const topY = -ry * 1.16;
  ctx.beginPath();
  ctx.moveTo(-hrx, capY);
  ctx.bezierCurveTo(-hrx * 0.80, topY * 0.72, -hrx * 0.46, topY, 0, topY);
  ctx.bezierCurveTo(hrx * 0.46, topY, hrx * 0.80, topY * 0.72, hrx, capY);
  if (role.hair === 'long') {
    ctx.bezierCurveTo(hrx * 1.10, ry * 0.30, hrx * 0.92, ry * 0.66, hrx * 0.86, ry * 0.78);
    ctx.bezierCurveTo(hrx * 0.70, ry * 0.10, hrx * 0.62, -ry * 0.30, 0, -ry * 0.34);
    ctx.bezierCurveTo(-hrx * 0.62, -ry * 0.30, -hrx * 0.70, ry * 0.10, -hrx * 0.86, ry * 0.78);
    ctx.bezierCurveTo(-hrx * 0.92, ry * 0.66, -hrx * 1.10, ry * 0.30, -hrx, capY);
  } else {
    ctx.bezierCurveTo(hrx * 0.80, -ry * 0.52, -hrx * 0.80, -ry * 0.52, -hrx, capY);
  }
  ctx.closePath();
  ctx.fillStyle = hair; ctx.fill();
  ctx.lineWidth = lw * 0.9; ctx.strokeStyle = OUTLINE_OF(hair); ctx.stroke();
  // a couple of strands so it reads as drawn hair, not a helmet
  ctx.strokeStyle = mix(hair, '#ffffff', 0.20); ctx.lineWidth = Math.max(1, lw * 0.45); ctx.lineCap = 'round';
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.moveTo(i * rx * 0.42 - rx * 0.10, -ry * 0.86);
    ctx.quadraticCurveTo(i * rx * 0.46, -ry * 0.56, i * rx * 0.40 + turn * rx * 0.10, -ry * 0.34);
    ctx.stroke();
  }

  // ---- face
  const fx = turn * rx * 0.34;
  const open = Math.max(0, Math.min(1, P.__mouth || 0));
  const curve = P.__smile || 0;
  const lid = Math.max(0.05, Math.min(1, P.eyeOpen == null ? 1 : P.eyeOpen));
  const profile = Math.abs(front) < 0.40;
  const eyeY = -ry * 0.02, eyeDX = rx * 0.38, eyeW = rx * 0.24, eyeH = ry * 0.15 * lid;

  const eye = (ex) => {
    ctx.beginPath();
    ctx.moveTo(ex - eyeW, eyeY);
    ctx.quadraticCurveTo(ex, eyeY - eyeH * 1.5, ex + eyeW, eyeY);
    ctx.quadraticCurveTo(ex, eyeY + eyeH * 0.55, ex - eyeW, eyeY);
    ctx.closePath();
    ctx.fillStyle = '#e9e0cf'; ctx.fill();
    ctx.lineWidth = lw * 0.7; ctx.strokeStyle = mix(cols.skin, '#2a1a10', 0.60); ctx.stroke();
    const ix = ex + turn * rx * 0.05;
    ctx.beginPath(); ctx.arc(ix, eyeY - eyeH * 0.15, Math.min(eyeW * 0.52, ry * 0.062), 0, Math.PI * 2);
    ctx.fillStyle = cols.iris || '#2b1c12'; ctx.fill();
    ctx.beginPath(); ctx.arc(ix + ry * 0.018, eyeY - eyeH * 0.15 - ry * 0.020, ry * 0.020, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,252,244,0.8)'; ctx.fill();
    ctx.beginPath();
    ctx.moveTo(ex - eyeW, eyeY);
    ctx.quadraticCurveTo(ex, eyeY - eyeH * 1.6, ex + eyeW, eyeY);
    ctx.lineWidth = lw * 1.15; ctx.strokeStyle = '#241710'; ctx.stroke();
  };
  if (!profile) { eye(fx - eyeDX); eye(fx + eyeDX); }
  else eye(fx + Math.sign(turn) * rx * 0.16);

  // brows
  const browY = -ry * 0.30 + (P.browRaise || 0) * ry * 0.10;
  const bt = (P.browTilt || 0);
  const brow = (bx, sgn) => {
    ctx.beginPath();
    ctx.moveTo(bx - rx * 0.22, browY + sgn * bt * ry * 0.05);
    ctx.quadraticCurveTo(bx, browY - ry * 0.075 - sgn * bt * ry * 0.07, bx + rx * 0.22, browY - sgn * bt * ry * 0.015);
    ctx.lineWidth = lw * 1.45; ctx.strokeStyle = cols.brow || mix(hair, '#000000', 0.25);
    ctx.lineCap = 'round'; ctx.stroke();
  };
  if (!profile) { brow(fx - eyeDX, 1); brow(fx + eyeDX, -1); }
  else brow(fx + Math.sign(turn) * rx * 0.14, turn < 0 ? 1 : -1);

  // cheek and jaw shadow, so the face has planes rather than being flat
  ctx.save();
  ctx.beginPath(); skull(); ctx.clip();
  const cg = ctx.createLinearGradient(fx - rx * 0.9, 0, fx + rx * 0.9, 0);
  cg.addColorStop(0, 'rgba(255,238,210,0.10)');
  cg.addColorStop(0.55, 'rgba(0,0,0,0)');
  cg.addColorStop(1, 'rgba(30,16,8,0.22)');
  ctx.fillStyle = cg; ctx.fillRect(-rx * 1.4, -ry * 1.4, rx * 2.8, ry * 2.8);
  ctx.restore();

  // nose
  ctx.beginPath();
  if (profile) {
    const nx = fx + Math.sign(turn) * rx * 0.52;
    ctx.moveTo(nx - Math.sign(turn) * rx * 0.10, -ry * 0.20);
    ctx.quadraticCurveTo(nx + Math.sign(turn) * rx * 0.20, ry * 0.10, nx - Math.sign(turn) * rx * 0.06, ry * 0.16);
  } else {
    ctx.moveTo(fx + turn * rx * 0.06, -ry * 0.20);
    ctx.quadraticCurveTo(fx + turn * rx * 0.14 + rx * 0.06, ry * 0.10, fx + turn * rx * 0.14, ry * 0.17);
  }
  ctx.lineWidth = lw * 1.05; ctx.strokeStyle = mix(cols.skin, '#4a2a18', 0.50); ctx.lineCap = 'round'; ctx.stroke();
  // nostril tick and a soft shadow under the nose
  ctx.beginPath();
  ctx.moveTo(fx + turn * rx * 0.14 - rx * 0.05, ry * 0.17);
  ctx.quadraticCurveTo(fx + turn * rx * 0.14, ry * 0.21, fx + turn * rx * 0.14 + rx * 0.06, ry * 0.16);
  ctx.lineWidth = lw * 0.8; ctx.strokeStyle = mix(cols.skin, '#4a2a18', 0.38); ctx.stroke();

  // mouth
  const my = ry * 0.58;
  const mw = (profile ? rx * 0.17 : rx * 0.25);
  const mx = profile ? fx + Math.sign(turn) * rx * 0.36 : fx;
  const op = open * ry * 0.24;
  ctx.beginPath();
  ctx.moveTo(mx - mw, my);
  ctx.quadraticCurveTo(mx, my - ry * 0.04 + curve * ry * 0.05, mx + mw, my);
  if (op > 0.0005) {
    ctx.quadraticCurveTo(mx, my + op + ry * 0.05, mx - mw, my);
    ctx.closePath();
    ctx.fillStyle = '#3a1b14'; ctx.fill();
    ctx.lineWidth = lw * 0.8; ctx.strokeStyle = '#2a140f'; ctx.stroke();
    if (op > ry * 0.11) {
      ctx.beginPath();
      ctx.moveTo(mx - mw * 0.78, my + ry * 0.015);
      ctx.quadraticCurveTo(mx, my + ry * 0.055, mx + mw * 0.78, my + ry * 0.015);
      ctx.lineWidth = lw * 0.75; ctx.strokeStyle = 'rgba(238,230,212,0.85)'; ctx.stroke();
    }
  } else {
    ctx.lineWidth = lw * 1.05; ctx.strokeStyle = mix(cols.skin, '#4a2318', 0.55); ctx.stroke();
  }
  if (role.moust) {
    ctx.beginPath();
    ctx.moveTo(mx - mw * 1.30, my - ry * 0.10);
    ctx.quadraticCurveTo(mx, my - ry * 0.19, mx + mw * 1.30, my - ry * 0.10);
    ctx.quadraticCurveTo(mx, my - ry * 0.02, mx - mw * 1.30, my - ry * 0.10);
    ctx.fillStyle = cols.hair || '#241a12'; ctx.fill();
    ctx.lineWidth = lw * 0.6; ctx.strokeStyle = OUTLINE_OF(cols.hair || '#241a12'); ctx.stroke();
  }
  ctx.restore();
}

// ---------------------------------------------------------------------- draw --
function projectJoints(J, yawRel, cx, footY, s) {
  const P = {};
  for (const k of Object.keys(J)) {
    const v = J[k];
    if (v && v.isVector3) {
      if (/^armDir|^headDir/.test(k)) continue;
      const r = rotY(v, yawRel);
      P[k] = { x: cx + r.x * s, y: footY - r.y * s, z: r.z };
    } else P[k] = v;
  }
  return P;
}

function drawFigure(ch, camAngle) {
  const ctx = ch.ctx, P = ch.P, k = ch.s, cx = ch.W / 2;
  const yawRel = ch.root.rotation.y - camAngle;
  P.__yawRel = yawRel;
  const talk = talkAt(P.role);
  const smile = P.smile || 0;
  const faceKey = talk > 0.22 ? 'open' : (smile > 0.4 ? 'smile' : 'closed');
  const mirror = Math.sin(yawRel) > 0;
  if (!ch.prep) { ctx.clearRect(0, 0, ch.W, ch.H); return; }
  const cols = Object.assign({}, ch.cols);
  cols.bands = ch.peep.bands;
  composePeep(ch.prep, cols, faceKey, ctx, ch.W, ch.H, mirror);
  ch.tex.needsUpdate = true;
}

// ---------------------------------------------------------------- character --
const DEFAULTS = {
  armL: 80, armR: 80, elbowL: 8, elbowR: 8, elbowFwdL: 0, elbowFwdR: 0,
  shoulderFwdL: 0, shoulderFwdR: 0, weight: 0, chest: 0, headPitch: 0, headYaw: 0,
  headTilt: 0, handL: 'rest', handR: 'rest', eyeOpen: 1, browRaise: 0, browTilt: 0,
  mouth: 0, smile: 0, build: 1,
};

export async function loadCharacter(url, opts = {}) {
  const m = /modular_(?:men|women)_(\w+)\.glb/.exec(url || '') || [];
  const roleKey = opts.roleKey || ROLES[m[1]] || 'villager';
  const role = Object.assign({}, ROLE[roleKey], opts.role || {});
  const hi = opts.hiRes ? 2 : 1;
  const W = 1024 * hi, H = 2048 * hi;
  const s = H / 2.05;

  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.anisotropy = 4;

  // The drawing keeps its drawn values: mostly self-lit, with a little scene light on top so it
  // still sits in the room. Lit only by the set it blew out under the shop lamp and crushed to
  // black on the dark jacket.
  const mat = new THREE.MeshStandardMaterial({
    map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.62,
    color: 0x2a2a2a, transparent: false, alphaTest: 0.5, roughness: 0.95, metalness: 0.0,
    envMapIntensity: 0.2, side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(W / s, H / s), mat);
  mesh.position.y = H / s / 2 - 0.055;
  mesh.castShadow = true;
  mesh.receiveShadow = false;

  const pivot = new THREE.Group();
  pivot.add(mesh);
  const root = new THREE.Group();
  root.add(pivot);

  // bones keep the old rig's names so the shots' prop attachment and aiming still work
  const boneSpace = new THREE.Group();
  root.add(boneSpace);
  const bones = {};
  const mk = (n) => { const o = new THREE.Object3D(); o.name = n; boneSpace.add(o); bones[n] = o; return o; };
  ['Head', 'Neck', 'Chest', 'Hips', 'Hand.L', 'Hand.R', 'Foot.L', 'Foot.R',
    'UpperArm.L', 'UpperArm.R', 'LowerArm.L', 'LowerArm.R', 'UpperLeg.L', 'UpperLeg.R',
    'LowerLeg.L', 'LowerLeg.R'].forEach((n) => { mk(n); bones[n.replace(/\./g, '')] = bones[n]; });

  const cast = PEEP[opts.peepKey || roleKey] || PEEP[roleKey] || PEEP.villager;
  const ch = {
    root, pivot, mesh, mat, tex, canvas, ctx, W, H, s, role, roleKey, peep: cast,
    bones, materials: { Skin: { color: new THREE.Color('#8a5b3a') } },
    height: 1.72, P: Object.assign({}, DEFAULTS, { role: roleKey, build: role.build || 1 }),
    cols: { skin: '#8a5b3a', hair: '#241a12', cloth: '#6a6257', cloth2: '#b9ac93', trousers: '#4a4136', mundu: '#e6ddc4', shirt: '#d9d3c6' },
    dirty: true, lastYaw: 1e9, lastMouth: -1,
  };
  ch.materials = new Proxy({}, {
    get: (t, key) => ({ color: { set: (c) => { ch.cols.skin = hex(c); ch.dirty = true; } } }),
  });

  try { ch.prep = await preparePeep({ pose: cast.pose, head: cast.head, facial: cast.facial, faces: cast.faces }); }
  catch (e) { window.__errors && window.__errors.push('peep ' + roleKey + ': ' + e.message); }

  FIGCOUNT++;
  LASTFIG = ch;
  mesh.onBeforeRender = (renderer, scene, camera) => {
    const camAngle = Math.atan2(camera.position.x - root.position.x, camera.position.z - root.position.z);
    root.updateMatrixWorld(true);
    const wp = new THREE.Vector3();
    root.getWorldPosition(wp);
    pivot.rotation.y = camAngle - ch.root.rotation.y;
    pivot.updateMatrixWorld(true);
    boneSpace.quaternion.copy(ch.root.quaternion).invert();
    const yawRel = ch.root.rotation.y - camAngle;
    const talk = talkAt(ch.P.role);
    if (ch.dirty || Math.abs(yawRel - ch.lastYaw) > 0.012 || Math.abs(talk - ch.lastMouth) > 0.04) {
      ch.lastYaw = yawRel; ch.lastMouth = talk; ch.dirty = false;
      drawFigure(ch, camAngle);
      updateBones(ch, yawRel);
    }
  };
  return ch;
}

function updateBones(ch, yawRel) {
  const k = ch.s, cx = ch.W / 2, footY = ch.H - 0.055 * k;
  const J = solvePose(ch.P);
  const map = { Head: 'head', Neck: 'neck', Chest: 'chest', Hips: 'pelvis',
    'Hand.L': 'wristL', 'Hand.R': 'wristR', 'Foot.L': 'ankleL', 'Foot.R': 'ankleR',
    'UpperArm.L': 'shoulderL', 'UpperArm.R': 'shoulderR', 'LowerArm.L': 'elbowL', 'LowerArm.R': 'elbowR',
    'UpperLeg.L': 'hipL', 'UpperLeg.R': 'hipR', 'LowerLeg.L': 'kneeL', 'LowerLeg.R': 'kneeR' };
  for (const [bone, joint] of Object.entries(map)) {
    const v = J[joint];
    if (!v) continue;
    const r = rotY(v, yawRel);
    const o = ch.bones[bone];
    if (o) o.position.set(r.x, r.y, r.z);
  }
}

export function tint(ch, o = {}) {
  const c = ch.cols;
  if (o.skin) c.skin = hex(o.skin);
  if (o.hair) { c.hair = hex(o.hair); c.brow = hex(o.hair); }
  if (o.cloth) c.cloth = hex(o.cloth);
  if (o.cloth2) { c.cloth2 = hex(o.cloth2); c.vest = hex(o.cloth2); c.shirt = mix(hex(o.cloth2), '#ffffff', 0.55); }
  if (o.trousers) { c.trousers = hex(o.trousers); c.mundu = hex(o.trousers); }
  c.shoe = mix(c.trousers, '#000000', 0.45);
  c.tie = mix(c.cloth, '#000000', 0.35);
  c.towel = mix(c.cloth2 || c.cloth, '#ffffff', 0.45);
  ch.dirty = true;
  return ch;
}

export function pose(ch, o = {}) {
  Object.assign(ch.P, o);
  if (o.role) ch.P.role = o.role;
  ch.dirty = true;
  return ch;
}

// Put a hand on a world-space point: 2D IK inside the figure's own plane.
export function reach(ch, side, target, opts = {}) {
  const wp = new THREE.Vector3();
  ch.root.getWorldPosition(wp);
  const rel = target.clone().sub(wp);
  const yawRel = ch.P.__yawRel || 0;
  const local = rotY(rel, -yawRel);
  ch.P.reach = ch.P.reach || {};
  ch.P.reach[side] = { x: local.x, y: local.y, z: local.z };
  ch.dirty = true;
  // report how close the hand can get
  const J = solvePose(ch.P);
  const wr = J['wrist' + side];
  return wr ? +wr.distanceTo(new THREE.Vector3(local.x, local.y, local.z)).toFixed(3) : 99;
}

export function addFace(ch) { return ch; }

export async function loadCast(base) {
  const files = {
    babu: 'modular_men_Farmer.glb', john: 'modular_men_Suit.glb', oldman: 'modular_men_Casual2.glb',
    goon1: 'modular_men_Punk.glb', woman: 'modular_women_Casual.glb',
    goon3: 'modular_men_Adventurer.glb', villager: 'modular_men_Worker.glb',
  };
  const out = {};
  for (const [k, f] of Object.entries(files)) out[k] = await loadCharacter(base + f);
  return out;
}
