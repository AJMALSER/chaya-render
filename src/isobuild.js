// Isolated build test: build one character on his own, with nothing from the shot around him,
// and read the skeleton at three moments so a collapsed rig can be pinned to the step that broke it.
import * as THREE from 'three';
import { getChar } from './cast40.js';

const W = 540, H = 960;
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setSize(W, H, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x5a5a62);
const cam = new THREE.PerspectiveCamera(35, W / H, 0.1, 100);
scene.add(new THREE.HemisphereLight(0xffffff, 0x555555, 1.4));
const d = new THREE.DirectionalLight(0xffffff, 2.2); d.position.set(2, 4, 3); scene.add(d);
const grid = new THREE.GridHelper(4, 8); scene.add(grid);

window.__rpm = 1;          // the film's register: the real rig, not the chibi
const out = { steps: {} };
const snap = (label) => {
  const ch = window.__ch;
  const bones = [];
  ch.root.traverse((o) => { if (o.isBone) { const v = o.getWorldPosition(new THREE.Vector3()); bones.push([o.name, +v.x.toFixed(2), +v.y.toFixed(2), +v.z.toFixed(2)]); } });
  const find = (n) => bones.find((b) => b[0] === n) || null;
  const sk = [];
  ch.root.traverse((o) => { if (o.isSkinnedMesh) { if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); sk.push([o.name, +o.geometry.boundingSphere.radius.toFixed(3), o.skeleton ? o.skeleton.bones.length : -1]); } });
  out.steps[label] = { head: find('Head'), hips: find('Hips'), nBones: bones.length,
    nan: bones.filter((b) => !isFinite(b[1]) || !isFinite(b[2]) || !isFinite(b[3])).length,
    skinned: sk.slice(0, 5), rootScale: ch.root.scale.toArray().map((v) => +v.toFixed(3)) };
};
try {
  const ch = await getChar('babu');
  window.__ch = ch;
  snap('after_getChar');
  ch.root.updateMatrixWorld(true);
  snap('after_update');
  ch.root.position.set(0, 0, 0);
  scene.add(ch.root);
  ch.root.updateMatrixWorld(true);
  snap('in_scene');
  // sleeve geometry census: where does the outfit top actually sit along each arm
  try {
    const ch2 = window.__ch;
    const bones = {}; ch2.root.traverse((o) => { if (o.isBone) bones[o.name] = o; });
    const mk = (a, b) => { const A = bones[a], B = bones[b]; if (!A || !B) return null;
      const p0 = A.getWorldPosition(new THREE.Vector3()), p1 = B.getWorldPosition(new THREE.Vector3());
      const d = p1.clone().sub(p0); const len = d.length(); return { p0, dir: d.normalize(), len }; };
    const arms = { L: mk('LeftArm', 'LeftForeArm'), R: mk('RightArm', 'RightForeArm') };
    out.armLen = { L: arms.L && +arms.L.len.toFixed(3), R: arms.R && +arms.R.len.toFixed(3) };
    // chain census: for every outfit-top triangle within 13 cm of the arm chain, which slice of the
    // arm does it sit in (s / upper-arm length), and how far is it from the chain
    const chn = (a, b, c) => { const A = bones[a], B = bones[b], Cc = bones[c]; if (!A || !B) return null;
      const p0 = A.getWorldPosition(new THREE.Vector3()), p1 = B.getWorldPosition(new THREE.Vector3());
      const p2 = Cc ? Cc.getWorldPosition(new THREE.Vector3()) : null; return { pts: p2 ? [p0, p1, p2] : [p0, p1] }; };
    const chains2 = [chn('LeftArm', 'LeftForeArm', 'LeftHand'), chn('RightArm', 'RightForeArm', 'RightHand')].filter(Boolean);
    const near2 = (c2, p) => { let bestS = 0, bestD = Infinity, acc = 0;
      for (let i = 0; i < c2.pts.length - 1; i++) { const a = c2.pts[i], b = c2.pts[i + 1];
        const ab = b.clone().sub(a); const L = ab.length(); if (L < 1e-6) continue;
        const tt = Math.max(0, Math.min(1, p.clone().sub(a).dot(ab) / (L * L)));
        const q = a.clone().addScaledVector(ab, tt); const d = p.distanceTo(q);
        if (d < bestD) { bestD = d; bestS = acc + tt * L; } acc += L; }
      return { s: bestS, d: bestD }; };
    out.chain = [];
    ch2.root.traverse((o) => {
      if (!/outfit_top/i.test(o.name || '') || !o.geometry || !o.geometry.index) return;
      const g = o.geometry, idx = g.index.array, v2 = new THREE.Vector3(); const hist = {};
      for (let i = 0; i < idx.length; i += 3) {
        const c = new THREE.Vector3();
        for (let k = 0; k < 3; k++) { o.getVertexPosition(idx[i + k], v2); c.add(v2); }
        c.multiplyScalar(1 / 3).applyMatrix4(o.matrixWorld);
        let best = null;
        for (const c2 of chains2) { const up = c2.pts[0].distanceTo(c2.pts[1]); const n = near2(c2, c);
          if (!best || n.d < best.d) best = { d: n.d, rel: n.s / up }; }
        if (!best || best.d > 0.13) continue;
        const k2 = Math.round(best.rel * 10) / 10;
        hist[k2] = (hist[k2] || 0) + 1;
      }
      out.chain.push({ n: o.name, hist });
    });
    out.tops = [];
    ch2.root.traverse((o) => {
      if (!/outfit_top/i.test(o.name || '') || !o.geometry || !o.geometry.index) return;
      const g = o.geometry, idx = g.index.array, v = new THREE.Vector3();
      const bins = {};
      for (let i = 0; i < idx.length; i += 3) {
        const c = new THREE.Vector3();
        for (let k = 0; k < 3; k++) { o.getVertexPosition(idx[i + k], v); c.add(v); }
        c.multiplyScalar(1 / 3).applyMatrix4(o.matrixWorld);
        let best = null, bestOff = 1e9;
        for (const key of ['L', 'R']) { const a = arms[key]; if (!a) continue;
          const al = c.clone().sub(a.p0).dot(a.dir); const of = c.clone().sub(a.p0).addScaledVector(a.dir, -al).length();
          if (of < bestOff) { bestOff = of; best = { key, rel: al / a.len }; } }
        if (!best || bestOff > 0.20) continue;
        const k2 = best.key + ':' + Math.round(best.rel * 10) / 10;
        bins[k2] = (bins[k2] || 0) + 1;
      }
      out.tops.push({ n: o.name, tris: idx.length / 3, bins });
    });
  } catch (e) { out.sleeveErr = String(e).slice(0, 200); }
  // arm calibration: which local-axis rotation on the upper arm actually brings the hand down?
  try {
    const ch3 = window.__ch;
    const B = {}; ch3.root.traverse((o) => { if (o.isBone) B[o.name] = o; });
    const res = {};
    for (const side of ['Left', 'Right']) {
      const up = B[side + 'Arm'], hand = B[side + 'Hand'];
      if (!up || !hand) { res[side] = 'missing'; continue; }
      const rest = up.quaternion.clone();
      const hip = B['Hips'].getWorldPosition(new THREE.Vector3());
      const rows = [];
      const q = new THREE.Quaternion();
      for (const ax of ['x', 'y', 'z']) {
        for (const deg of [-90, -45, 45, 90]) {
          up.quaternion.copy(rest);
          q.setFromAxisAngle(new THREE.Vector3(ax === 'x' ? 1 : 0, ax === 'y' ? 1 : 0, ax === 'z' ? 1 : 0), deg * Math.PI / 180);
          up.quaternion.multiply(q);
          ch3.root.updateMatrixWorld(true);
          const hp = hand.getWorldPosition(new THREE.Vector3());
          rows.push({ ax, deg, handY: +hp.y.toFixed(2), outX: +hp.distanceTo(hip).toFixed(2), hx: +hp.x.toFixed(2), hz: +hp.z.toFixed(2) });
        }
      }
      up.quaternion.copy(rest); ch3.root.updateMatrixWorld(true);
      const restP = hand.getWorldPosition(new THREE.Vector3());
      res[side] = { rest: { y: +restP.y.toFixed(2), out: +restP.distanceTo(hip).toFixed(2) }, rows };
    }
    out.armCal = res;
  } catch (e) { out.armCalErr = String(e).slice(0, 200); }
  cam.position.set(0.45, 1.55, 2.1); cam.lookAt(0, 1.05, 0);
  renderer.render(scene, cam);
} catch (e) {
  out.error = String(e && e.stack || e);
}
window.__out = out;
window.__ready = true;
