import * as THREE from 'three';
import { buildTextures } from './textures.js';
import { buildWorld } from './world.js';
import { EffectComposer } from '../vendor/addons/postprocessing/EffectComposer.js';
import { RenderPass } from '../vendor/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from '../vendor/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from '../vendor/addons/postprocessing/OutputPass.js';
import { Pass, FullScreenQuad } from '../vendor/addons/postprocessing/Pass.js';

const params = new URLSearchParams(location.search);
const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
const errors = [];
window.addEventListener('error', (e) => errors.push(String(e.message || e.error)));
const _cerr = console.error.bind(console);
console.error = (...a) => { try { errors.push(a.map((x) => String(x)).join(' ').slice(0, 500)); } catch (_) {} _cerr(...a); };
window.addEventListener('unhandledrejection', (e) => errors.push('promise: ' + String(e.reason)));

const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({
  canvas, antialias: true, alpha: false, powerPreference: 'high-performance', stencil: false
});
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
renderer.setSize(innerWidth, innerHeight, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.VSMShadowMap;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.08, 460);
camera.position.set(0, 2, 0);

const loaderEl = document.getElementById('loader');
const loaderBar = document.getElementById('bar');
const loaderMsg = document.getElementById('loadmsg');
const hintEl = document.getElementById('hint');

let world = null;
let ready = false;

function setProgress(p, msg) {
  if (loaderBar) loaderBar.style.width = Math.round(p * 100) + '%';
  if (loaderMsg && msg) loaderMsg.textContent = msg;
}

async function boot() {
  const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));
  setProgress(0.06, 'preparing the air');
  await nextFrame();
  const tA = performance.now();
  const texLoader = new THREE.TextureLoader();
  const loadTex = (url, srgb, repeat, aniso) => new Promise((res) => {
    texLoader.load(url, (t) => {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(repeat[0], repeat[1]);
      t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      t.anisotropy = aniso;
      t.needsUpdate = true;
      res(t);
    }, undefined, () => res(null));
  });
  const [barkColor, barkNormal, groundColor, groundNormal, leafsetColor, leafsetAlpha, foliageColor, foliageAlpha, mossColor, floorColor, floorNormal, fernColor, fernAlpha] = await Promise.all([
    loadTex('./tex/bark_color.jpg', true, [2, 2], 8),
    loadTex('./tex/bark_normal.jpg', false, [2, 2], 8),
    loadTex('./tex/ground_color.jpg', true, [110, 110], 8),
    loadTex('./tex/ground_normal.jpg', false, [110, 110], 8),
    loadTex('./tex/leafset_color.jpg', true, [1, 1], 4),
    loadTex('./tex/leafset_alpha.jpg', false, [1, 1], 4),
    loadTex('./tex/foliage_color.jpg', true, [1, 1], 4),
    loadTex('./tex/foliage_alpha.jpg', false, [1, 1], 4),
    loadTex('./tex/moss_color.jpg', true, [1, 1], 4),
    loadTex('./tex/floor_color.jpg', true, [1, 1], 8),
    loadTex('./tex/floor_normal.jpg', false, [1, 1], 8),
    loadTex('./tex/fern_color.jpg', true, [1, 1], 4),
    loadTex('./tex/fern_alpha.jpg', false, [1, 1], 4)
  ]);
  const T = buildTextures({ barkColor, barkNormal, groundColor, groundNormal, leafsetColor, leafsetAlpha, foliageColor, foliageAlpha, mossColor, floorColor, floorNormal, fernColor, fernAlpha });
  if (params.has('diag')) console.log('tex ms', Math.round(performance.now() - tA));
  setProgress(0.3, 'growing trunks branch by branch');
  await nextFrame();
  const tB = performance.now();
  world = buildWorld(scene, T, renderer);
  if (postEnabled) {
    try { buildPost(innerWidth, innerHeight); } catch (e) { errors.push('post: ' + (e && e.message)); }
  }
  if (params.has('diag')) console.log('world ms', Math.round(performance.now() - tB));
  setProgress(0.8, 'moss, ferns, mist');
  if (params.has('diag')) console.log('stats', JSON.stringify(world.stats));
  await nextFrame();

  const forceQ = params.has('q') ? parseInt(params.get('q'), 10) : null;
  const startLevel = forceQ != null && !isNaN(forceQ)
    ? forceQ
    : (isTouch ? 1 : 3);
  quality = startLevel;
  world.setQuality(quality, renderer);
  onResize();

  setProgress(1, 'entering the forest');
  await nextFrame();
  await nextFrame();

  if (!isTouch) hintEl.textContent = 'drag to look  ·  w a s d to walk';
  if (params.has('shadowdebug')) {
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(6, 10, 6),
      new THREE.MeshStandardMaterial({ color: 0xff3322, roughness: 0.8 })
    );
    box.position.copy(camera.position).add(new THREE.Vector3(4, 4, -10));
    box.castShadow = true;
    box.receiveShadow = true;
    scene.add(box);
    window.__forest.testBox = box;
  }
  loaderEl.classList.add('gone');
  setTimeout(() => { hintEl.classList.add('show'); }, 900);
  setTimeout(() => { hintEl.classList.remove('show'); }, 9000);
  document.body.classList.add('live');
  ready = true;
  clock.start();
  animate();
}

// ------------------------------------------------------------------ camera --
const UP = new THREE.Vector3(0, 1, 0);
const state = {
  mode: 'drift',
  t: 0.02,
  freePos: new THREE.Vector3(),
  yaw: 0, pitch: 0,
  yawTarget: 0, pitchTarget: 0,
  idle: 0,
  blend: 0
};
const keys = new Set();
const stick = { active: false, x: 0, y: 0 };
let quality = 3;
let qualityHold = 0;

const clock = new THREE.Clock(false);
let elapsed = 0;

function nearestPathT(pos) {
  let bestT = 0, bestD = Infinity;
  for (let i = 0; i < 200; i++) {
    const t = i / 200;
    const p = world.pathCurve.getPointAt(t);
    const d = p.distanceToSquared(pos);
    if (d < bestD) { bestD = d; bestT = t; }
  }
  return bestT;
}

const tmpV = new THREE.Vector3();
const tmpF = new THREE.Vector3();

function updateCamera(dt) {
  const curve = world.pathCurve;
  const pathLen = curve.getLength();
  const speed = 0.85; // m/s drift

  const moving = stick.active && (Math.abs(stick.x) + Math.abs(stick.y) > 0.08);
  const keyMove = keys.has('w') || keys.has('s') || keys.has('a') || keys.has('d') ||
    keys.has('arrowup') || keys.has('arrowdown') || keys.has('arrowleft') || keys.has('arrowright');

  if (moving || keyMove) {
    if (state.mode !== 'walk') {
      state.mode = 'walk';
      state.freePos.copy(camera.position);
    }
    state.idle = 0;
  } else if (state.mode === 'walk') {
    state.idle += dt;
    if (state.idle > 9) state.mode = 'return';
  } else if (state.mode === 'return') {
    state.idle += dt;
    state.t = nearestPathT(camera.position);
  }

  if (state.mode === 'drift') {
    if (!params.has('still')) state.t = (state.t + (speed * dt) / pathLen) % 1;
    const p = curve.getPointAt(state.t);
    const ground = world.terrainHeight(p.x, p.z);
    camera.position.set(p.x, ground + 1.72 + Math.sin(elapsed * 0.55) * 0.018, p.z);
  } else if (state.mode === 'walk') {
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    fwd.y = 0; fwd.normalize();
    const right = new THREE.Vector3().crossVectors(fwd, UP).normalize();
    let mx = 0, mz = 0;
    if (keys.has('w') || keys.has('arrowup')) mz += 1;
    if (keys.has('s') || keys.has('arrowdown')) mz -= 1;
    if (keys.has('d') || keys.has('arrowright')) mx += 1;
    if (keys.has('a') || keys.has('arrowleft')) mx -= 1;
    if (stick.active) { mx += stick.x; mz -= stick.y; }
    const len = Math.hypot(mx, mz);
    if (len > 0.001) {
      mx /= len; mz /= len;
      const sp = 2.1 * dt * Math.min(1, len);
      state.freePos.addScaledVector(fwd, mz * sp).addScaledVector(right, mx * sp);
    }
    // keep inside the forest and out of trunks
    const r = Math.hypot(state.freePos.x, state.freePos.z);
    if (r > 92) { state.freePos.x *= 92 / r; state.freePos.z *= 92 / r; }
    for (const c of world.treeColliders || []) {
      const dx = state.freePos.x - c.x, dz = state.freePos.z - c.z;
      const d = Math.hypot(dx, dz);
      const min = c.r + 0.55;
      if (d < min && d > 0.0001) {
        state.freePos.x = c.x + (dx / d) * min;
        state.freePos.z = c.z + (dz / d) * min;
      }
    }
    const ground = world.terrainHeight(state.freePos.x, state.freePos.z);
    camera.position.set(state.freePos.x, ground + 1.72 + Math.sin(elapsed * 1.6) * 0.012 * Math.min(1, len), state.freePos.z);
  } else if (state.mode === 'return') {
    const p = curve.getPointAt(state.t);
    const ground = world.terrainHeight(p.x, p.z);
    const target = new THREE.Vector3(p.x, ground + 1.72, p.z);
    camera.position.lerp(target, 1 - Math.pow(0.0015, dt));
    if (camera.position.distanceTo(target) < 0.25) state.mode = 'drift';
  }

  // orientation: drift looks along the path, walking looks where the user points
  state.yaw += (state.yawTarget - state.yaw) * Math.min(1, dt * 9);
  state.pitch += (state.pitchTarget - state.pitch) * Math.min(1, dt * 9);

  if (state.mode === 'drift' || state.mode === 'return') {
    const tan = curve.getTangentAt(state.t);
    tmpF.set(tan.x, tan.y, tan.z).normalize();
  } else {
    tmpF.set(0, 0, -1).applyQuaternion(camera.quaternion);
    tmpF.y = 0;
    if (tmpF.lengthSq() < 1e-5) tmpF.set(0, 0, -1);
    tmpF.normalize();
  }
  const baseYaw = Math.atan2(tmpF.x, tmpF.z);
  const basePitch = Math.asin(THREE.MathUtils.clamp(tmpF.y, -1, 1));
  const drift = state.mode === 'drift' ? Math.sin(elapsed * 0.21) * 0.06 : 0;
  const yaw = baseYaw + state.yaw + drift;
  const pitch = basePitch + state.pitch + Math.sin(elapsed * 0.33) * 0.012;
  const look = new THREE.Vector3(
    Math.sin(yaw) * Math.cos(pitch),
    Math.sin(pitch),
    Math.cos(yaw) * Math.cos(pitch)
  );
  camera.lookAt(camera.position.clone().add(look));
}

// ------------------------------------------------------------------ input --
let dragging = false, lastX = 0, lastY = 0, pointerId = null;

canvas.addEventListener('pointerdown', (e) => {
  if (e.target !== canvas) return;
  dragging = true; pointerId = e.pointerId;
  lastX = e.clientX; lastY = e.clientY;
  canvas.setPointerCapture(e.pointerId);
  state.idle = 0;
});
canvas.addEventListener('pointermove', (e) => {
  if (!dragging || e.pointerId !== pointerId) return;
  const dx = e.clientX - lastX, dy = e.clientY - lastY;
  lastX = e.clientX; lastY = e.clientY;
  const k = 0.0032;
  state.yawTarget = THREE.MathUtils.clamp(state.yawTarget - dx * k, -2.6, 2.6);
  state.pitchTarget = THREE.MathUtils.clamp(state.pitchTarget - dy * k, -1.1, 1.0);
});
const endDrag = (e) => {
  if (e.pointerId !== pointerId) return;
  dragging = false; pointerId = null;
};
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);

addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
    keys.add(k); e.preventDefault();
  }
});
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
addEventListener('blur', () => keys.clear());

// touch joystick
const stickEl = document.getElementById('stick');
const knobEl = document.getElementById('knob');
if (stickEl && isTouch) {
  stickEl.style.display = 'block';
  let sid = null;
  const rect = () => stickEl.getBoundingClientRect();
  const update = (e) => {
    const r = rect();
    let x = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
    let y = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
    const l = Math.hypot(x, y);
    if (l > 1) { x /= l; y /= l; }
    stick.x = x; stick.y = y; stick.active = true;
    knobEl.style.transform = `translate(${x * 26}px, ${y * 26}px)`;
  };
  stickEl.addEventListener('pointerdown', (e) => {
    sid = e.pointerId; stickEl.setPointerCapture(sid); update(e); e.preventDefault();
  });
  stickEl.addEventListener('pointermove', (e) => {
    if (e.pointerId !== sid) return; update(e); e.preventDefault();
  });
  const stop = (e) => {
    if (e.pointerId !== sid) return;
    sid = null; stick.x = 0; stick.y = 0; stick.active = false;
    knobEl.style.transform = 'translate(0px,0px)';
  };
  stickEl.addEventListener('pointerup', stop);
  stickEl.addEventListener('pointercancel', stop);
}

// --------------------------------------------------------------- resize ----
function onResize() {
  const w = innerWidth, h = innerHeight;
  camera.aspect = w / h;
  camera.fov = w / h < 0.75 ? 66 : 60;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
  if (world) world.setQuality(quality, renderer);
  syncPost();
}
addEventListener('resize', onResize);
addEventListener('orientationchange', () => setTimeout(onResize, 250));

// --------------------------------------------------------------- quality ---
let perfAccum = 0, perfFrames = 0, goodWindows = 0;
function adaptQuality(dt) {
  if (params.has('q')) return;
  perfAccum += dt; perfFrames++;
  if (perfFrames < 50) return;
  const avgFps = perfFrames / perfAccum;
  perfAccum = 0; perfFrames = 0;
  if (qualityHold > 0) { qualityHold--; return; }
  if (avgFps < 36 && quality > 0) {
    quality--; qualityHold = 3;
    world.setQuality(quality, renderer);
    if (fpsEl) fpsEl.textContent = '';
  } else if (avgFps > 57 && quality < 3) {
    goodWindows++;
    if (goodWindows >= 4) { quality++; goodWindows = 0; qualityHold = 4; world.setQuality(quality, renderer); }
  } else {
    goodWindows = 0;
  }
}

// ------------------------------------------------------------------ post ---
// Depth of field: no second scene render. It reads the depth the main render
// already wrote, so it costs one full-screen pass with six taps.
const DOF_SHADER = {
  uniforms: {
    tDiffuse: { value: null },
    tDepth: { value: null },
    uNear: { value: 0.1 },
    uFar: { value: 400.0 },
    uFocus: { value: 16.0 },
    uRange: { value: 26.0 },
    uMaxBlur: { value: 3.2 },
    uTexel: { value: new THREE.Vector2(1 / 800, 1 / 600) }
  },
  vertexShader: `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform sampler2D tDepth;
    uniform float uNear, uFar, uFocus, uRange, uMaxBlur;
    uniform vec2 uTexel;
    varying vec2 vUv;
    void main() {
      float d = texture2D(tDepth, vUv).x;
      float z = (uNear * uFar) / max(0.0001, (uFar - d * (uFar - uNear)));
      float coc = clamp((abs(z - uFocus) - uRange * 0.35) / uRange, 0.0, 1.0);
      coc = coc * coc;
      vec4 base = texture2D(tDiffuse, vUv);
      vec2 r = uTexel * uMaxBlur * coc;
      vec3 acc = base.rgb * 0.24;
      acc += texture2D(tDiffuse, vUv + vec2( r.x,  r.y * 0.4)).rgb * 0.16;
      acc += texture2D(tDiffuse, vUv + vec2(-r.x,  r.y * 0.4)).rgb * 0.16;
      acc += texture2D(tDiffuse, vUv + vec2( r.x * 0.4, -r.y)).rgb * 0.16;
      acc += texture2D(tDiffuse, vUv + vec2(-r.x * 0.4, -r.y)).rgb * 0.16;
      acc += texture2D(tDiffuse, vUv + vec2( r.x * 0.9, -r.y * 0.6)).rgb * 0.06;
      acc += texture2D(tDiffuse, vUv + vec2(-r.x * 0.9,  r.y * 0.6)).rgb * 0.06;
      gl_FragColor = vec4(acc, base.a);
    }
  `
};
class DofPass extends Pass {
  constructor(camera) {
    super();
    this.camera = camera;
    this.material = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.clone(DOF_SHADER.uniforms),
      vertexShader: DOF_SHADER.vertexShader,
      fragmentShader: DOF_SHADER.fragmentShader
    });
    this.material.depthTest = false;
    this.material.depthWrite = false;
    this.material.blending = THREE.NoBlending;
    this.fsQuad = new FullScreenQuad(this.material);
    this.depthTex = null;
  }
  render(renderer, writeBuffer, readBuffer) {
    const u = this.material.uniforms;
    u.tDiffuse.value = readBuffer.texture;
    u.tDepth.value = this.depthTex || readBuffer.depthTexture;
    u.uNear.value = this.camera.near;
    u.uFar.value = this.camera.far;
    u.uTexel.value.set(1 / Math.max(1, readBuffer.width), 1 / Math.max(1, readBuffer.height));
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    renderer.clear(true, true, true);
    this.fsQuad.render(renderer);
  }
}

let composer = null, bloomPass = null, dofPass = null;
const postEnabled = !params.has('nopost');

function buildPost(w, h) {
  const dpr = renderer.getPixelRatio();
  const rw = Math.max(2, Math.floor(w * dpr)), rh = Math.max(2, Math.floor(h * dpr));
  const rt = new THREE.WebGLRenderTarget(rw, rh, {
    type: THREE.HalfFloatType, depthBuffer: true, stencilBuffer: false
  });
  rt.depthTexture = new THREE.DepthTexture(rw, rh);
  rt.depthTexture.type = THREE.UnsignedIntType;
  composer = new EffectComposer(renderer, rt);
  composer.setPixelRatio(dpr);
  composer.setSize(w, h);
  const rp = new RenderPass(scene, camera);
  bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.34, 0.62, 0.88);
  dofPass = new DofPass(camera);
  dofPass.depthTex = null;   // use the buffer that actually received the depth
  const out = new OutputPass();
  composer.addPass(rp);
  // DoF pass is built but NOT in the chain: it renders the frame black on this
  // renderer (depth-sampling ShaderPass). Bloom + Output only until it is fixed.
  composer.addPass(bloomPass);
  composer.addPass(out);
  renderer.info.autoReset = false;
  syncPost();
}

function syncPost() {
  if (!composer) return;
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.setSize(innerWidth, innerHeight);
  if (bloomPass) bloomPass.enabled = quality >= 1 && !params.has('nobloom');
  if (dofPass) dofPass.enabled = quality >= 2 && !params.has('nodof');
}

// ------------------------------------------------------------------ loop ---
let fps = 0, fpsSmooth = 0;
const fpsEl = document.getElementById('fps');
let frames = 0, fpsTimer = 0;

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(0.1, clock.getDelta());
  elapsed += dt;

  updateCamera(dt);
  world.update(elapsed, camera);
  if (composer) {
    renderer.info.reset();
    composer.render(dt);
  } else {
    renderer.render(scene, camera);
  }

  if (dt > 0) fpsSmooth = fpsSmooth * 0.92 + (1 / dt) * 0.08;
  frames++; fpsTimer += dt;
  if (fpsTimer > 0.5) {
    fps = Math.round(frames / fpsTimer);
    frames = 0; fpsTimer = 0;
    if (fpsEl) fpsEl.textContent = fps + ' fps · q' + quality;
  }
  adaptQuality(dt);

  if (!window.__forest) window.__forest = {};
  window.__forest.fps = fpsSmooth;
  window.__forest.quality = quality;
  window.__forest.triangles = renderer.info.render.triangles;
  window.__forest.calls = renderer.info.render.calls;
  window.__forest.errors = errors;
  if (!window.__forest.dbg) window.__forest.dbg = { renderer, scene, world, camera, THREE };
}

// grain overlay
(function grain() {
  const el = document.getElementById('grain');
  if (!el) return;
  const c = document.createElement('canvas');
  c.width = c.height = 96;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(96, 96);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 120 + Math.random() * 135;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 26;
  }
  ctx.putImageData(img, 0, 0);
  el.style.backgroundImage = `url(${c.toDataURL()})`;
})();

window.__forest = { ready: false, fps: 0, quality, errors };
boot().then(() => { window.__forest.ready = true; }).catch((err) => {
  errors.push('boot: ' + (err && err.message ? err.message : String(err)));
  if (loaderMsg) loaderMsg.textContent = 'Could not start the scene';
  console.error(err);
});
