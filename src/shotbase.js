// One renderer, one set, one cast, one grade for all 35 shots.
// Each shot is a definition in shots40.js: where the camera is, who is in frame, what they do.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { ensureMalayalamFont } from './fonts.js';
import { FILM_MODEL, FILM_PERSON } from './filmcast.js';
import { buildTextures, loadRealTextures } from './tex.js';
import { buildWorld, ROAD, terrainHeight } from './world.js';
import { getChar, place, CHAR40 } from './cast40.js';
import { loadClips, bindClip, retargetFor } from './clips.js';
import { reach, pose as poseChar } from './cast3d.js';
import { SHOTS } from './shots40.js';
import { PROP } from './props40.js';

// ---- lip movement: the 40 recorded lines drive the jaw.
// The renders have no lip sync from the clips, so the faces read dead. Each voice WAV was
// measured to an amplitude per frame at 24 fps (data/lipsync.json) and the shot timeline says
// which line is speaking when; the character playing that speaker opens and shuts the mouth
// built in cast3d.addFace. No phonemes - an open-and-shut jaw on the right person, on the beat.
const LIP = (async () => {
  try {
    const [tl, ls] = await Promise.all([
      fetch('/data/timeline40.json').then((r) => r.json()),
      fetch('/data/lipsync.json').then((r) => r.json()),
    ]);
    return { tl, ls };
  } catch (e) { return null; }
})();

export const W = 1080, H = 1920;
const _tmpV = new THREE.Vector3();

const GRADE = {
  uniforms: {
    tDiffuse: { value: null }, uTime: { value: 0 },
    uRes: { value: new THREE.Vector2(W, H) }, uVig: { value: 0.46 }, uGrain: { value: 0.030 }
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uTime, uVig, uGrain; uniform vec2 uRes;
    varying vec2 vUv;
    void main(){
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      vec2 d = vUv - 0.5;
      float vig = smoothstep(0.94, 0.14, length(d * vec2(1.02, 0.92)));
      c *= mix(1.0 - uVig, 1.0, vig);
      float l = dot(c, vec3(0.299, 0.587, 0.114));
      c = mix(c, c * vec3(0.95, 1.0, 1.05), (1.0 - l) * 0.26);
      c = mix(c, c * vec3(1.04, 1.0, 0.96), l * 0.22);
      float g = fract(sin(dot(vUv * uRes + uTime * 31.0, vec2(12.9898, 78.233))) * 43758.5453);
      c += (g - 0.5) * uGrain;
      gl_FragColor = vec4(c, 1.0);
    }`
};

class GradePass extends Pass {
  constructor() {
    super();
    this.material = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.clone(GRADE.uniforms),
      vertexShader: GRADE.vertexShader, fragmentShader: GRADE.fragmentShader,
      depthTest: false, depthWrite: false
    });
    this.fsQuad = new FullScreenQuad(this.material);
  }
  render(renderer, writeBuffer, readBuffer) {
    this.material.uniforms.tDiffuse.value = readBuffer.texture;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.fsQuad.render(renderer);
  }
}

// Three lights for the three times of day the film uses. Same set, same fog, only the sun moves.
export const LIGHT = {
  // The cartoon register: bright saturated daylight, soft shadows, clean surfaces. The noir night
  // preset stays in the file for the old look but no shot uses it while the cartoon cast is on.
  toon:  { fog: { color: '#cfe9f7', density: 0.0006 }, hemi: 1.55,
           grassColor: 0x9a8f5a, groundColor: 0xa2825c,
           sun: { pos: [-46, 72, 30], color: '#fff8e8', intensity: 2.70 },
           fill: 0.30, rainRim: 0.10,
           lampIntensity: 1.1, lampLight: 0.95, exposure: 1.22 },
  // day: midday, but a tea shop at midday is not a lit box. The sun stands on the street side of the
  // shop, so the open front is the only way in and it throws one hard shape across the floor; the
  // hemisphere fill comes down so the inside sits two stops under the street and the far wall falls
  // off into its own shadow. The bulb is off in daylight.
  // a face needs a lit side and a dark side. The hemisphere at 0.85 was filling both, which is why the
  // people on the veranda read as white columns: it is down to 0.40 so the shape of the light survives.
  day:   { fog: { color: '#b3c0c4', density: 0.0085 }, hemi: 0.24,
           grassColor: 0x9d8a4a, groundColor: 0x6d6047,
           sun: { pos: [24.7, 18, 6.0], color: '#ffe6c8', intensity: 1.7 },
           lampIntensity: 0.10, lampLight: 0.12, exposure: 0.96 },
  late:  { fog: { color: '#a39aa0', density: 0.0125 }, hemi: 0.9,
           grassColor: 0xa8873f, groundColor: 0x8a6f4a,
           sun: { pos: [-78, 13, -22], color: '#ffb877', intensity: 2.5 },
           lampIntensity: 4.5, lampLight: 3.2, exposure: 1.05 },
  // shopdusk: the tea shop at dusk in the rain. One warm bulb is the key and the only warm thing
  // in the frame; everything away from it falls into cool shadow. Exposure is held down so a white
  // shirt keeps its folds instead of blowing to paper.
  shopdusk: { fog: { color: '#3c4650', density: 0.013 }, hemi: 0.10,
           grassColor: 0x4a4434, groundColor: 0x38332b,
           sun: { pos: [-58, 24, -22], color: '#9db3cc', intensity: 0.50 },
           fill: 0.34, rainRim: 2.10,
           lampIntensity: 2.4, lampLight: 9.0, exposure: 0.94 },
  // night: the film's register is a figure rimmed against the rain, not a lit face. The frontal fill
  // goes down, the cool edge goes up, and the warm lamps behind carry the silhouette.
  night: { fog: { color: '#38424c', density: 0.0155 }, hemi: 0.58,
           grassColor: 0x4a4230, groundColor: 0x3a352c,
           sun: { pos: [-70, 22, -30], color: '#8ea6c4', intensity: 0.85 },
           fill: 0.30, rainRim: 1.75,
           lampIntensity: 8.5, lampLight: 8.0, exposure: 1.38 },
};

// The shop's floor lines, in world space. The shop sits at (-7.42, -15.5) turned 0.98 rad; its local
// +z runs out of the shop toward the road. Inside the slab ends at out 3.15, the veranda runs from
// there to 4.90, and past that it is the yard.
const SHOP_X = -7.42, SHOP_Z = -15.5, SHOP_YAW = 0.98;
const IN_Y = 0.14, VERANDA_Y = 0.06, YARD_Y = -0.04;
function floorAt(x, z) {
  const fx = Math.sin(SHOP_YAW), fz = Math.cos(SHOP_YAW);
  const out = (x - SHOP_X) * fx + (z - SHOP_Z) * fz;
  if (out <= 3.15) return IN_Y;          // on the slab, inside the shop
  if (out <= 4.90) return VERANDA_Y;     // on the veranda
  return YARD_Y;                         // out in the yard or on the road
}

export async function initShot() {
  const Q = new URLSearchParams(location.search);
  const n = parseInt(Q.get('n') || '1', 10);
  const S = SHOTS[n];
  if (!S) throw new Error('no shot ' + n);
  // framing overrides for a one-off portrait frame
  if (Q.get('fit')) S.fit = +Q.get('fit');
  if (Q.get('eye')) S.eye = +Q.get('eye');
  // cast=pack brings the old realistic rig back for comparison; the film's cast is the cartoon one
  window.__rpm = Q.get('cast') === 'pack';
  // the toon staging and light are a look, not a cast: they stay on for the approved avatars too
  window.__toon = Q.get('toon') !== '0';
  window.__filmNoFlip = Q.get('noflip') === '1';
  if (Q.get('armblend')) window.__armBlend = +Q.get('armblend');
  if (Q.get('armin')) window.__armIn = +Q.get('armin');
  if (Q.get('nohair')) window.__noHair = true;
  if (Q.get('hideshell')) window.__hideShell = true;
  const errors = [];
  window.__errors = errors;

  const canvas = document.getElementById('c');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false });
  renderer.setPixelRatio(1);
  renderer.setSize(W, H, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = Q.get('shadowtype') === 'soft' ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(S.fov || 34, W / H, 0.05, +(Q.get('far') || 240));

  const L = LIGHT[S.light || (window.__toon ? 'toon' : 'day')] || LIGHT.day;
  // a shot that names a filmic preset (dusk, night, shopdusk) keeps its own materials and its own sky:
  // the toon repaint below was overriding the wood, the roof and the palms with flat cartoon colours
  // on every frame, which is most of why the set read as a test scene whatever the lights did
  // day is a filmic preset too. It used to fall through to the cartoon repaint, which strips every
  // map off the set and paints it a flat light wood - that is why no amount of light work moved the
  // inside of the shop in daylight: the surfaces were not being lit, they were being painted.
  const FILMIC = !!(S.light && S.light !== 'toon');
  // Quality knobs that cost nothing visible: MSAA on the composer target, shadow map size,
  // particle counts. Frame rate is bought here, never in resolution or the fog and light.
  const MSAA = parseInt(Q.get('msaa') || '0', 10);
  const QL = {
    shadowMap: parseInt(Q.get('shadow') || '1024', 10),
    shadowRadius: +(Q.get('shrad') || 3),
    shadowBlurSamples: parseInt(Q.get('shblur') || '8', 10),
    rainScale: +(Q.get('rain') || '0.45'),
    grassCount: parseInt(Q.get('grassn') || '1300', 10),
    mistCount: parseInt(Q.get('mist') || '14', 10),
  };
  renderer.toneMappingExposure = S.exposure ?? L.exposure;

  await ensureMalayalamFont();   // every glyph on screen depends on this having finished
  const T = buildTextures();
  await loadRealTextures(T);
  const world = buildWorld(scene, T, renderer, {
    fog: L.fog, hemi: L.hemi, sun: L.sun, lampIntensity: L.lampIntensity, lampLight: L.lampLight,
    fill: L.fill, rainRim: L.rainRim,
    grassColor: L.grassColor, groundColor: L.groundColor, ...QL,
  });
  // the day preset keeps the real materials, so it needs the sky set to daylight by hand. This has to
  // run after the world is built: before it, there is no sky dome in the scene to repaint.
  if (S.light === 'day') {
    scene.traverse((o) => {
      const u = o.material && o.material.uniforms;
      if (u && u.uTop) { u.uTop.value.set('#4a9fd8'); u.uMid.value.set('#9cd2f2'); u.uHorizon.value.set('#e2f1fa'); u.uGlow.value.set('#ffffff'); }
    });
    scene.background = new THREE.Color('#a8d8f0');
    // the fill the toon branch used to hand the day preset does not exist on this path, and the sky
    // dome's own image light was built for the night: give the day scene its own ambient level
    scene.environmentIntensity = 0.16;
    // and a real key standing out on the veranda, aimed through the open front. The sun is too high
    // to come in under a 4.85 m overhang, so the shape of light on the floor is made by this one.
    {
      const sp = world.shop.position, yaw = world.shop.rotation.y;
      const fx = Math.sin(yaw), fz = Math.cos(yaw);
      // the key is the street side, so it is cool: a cold sky light on the face, and the warmth on
      // the cast comes from the shop behind them (below).
      // narrow, and off to one side, so it lays a lit side and a dark side on a face instead of a wash
      const rx = Math.cos(yaw), rz = -Math.sin(yaw);
      const key = new THREE.SpotLight(0xcfdcee, 3.2, 20, 0.46, 0.30, 1.4);
      key.position.set(sp.x + fx * 4.0 + rx * 4.2, 2.55, sp.z + fz * 4.0 + rz * 4.2);
      key.target.position.set(sp.x - fx * 0.2, 0.05, sp.z - fz * 0.2);
      key.castShadow = true;
      key.shadow.mapSize.set(1024, 1024);
      key.shadow.bias = -0.0016;
      key.shadow.camera.near = 0.5; key.shadow.camera.far = 20;
      scene.add(key, key.target);
      window.__dayKey = key;

      // the warm side: the shop's own interior light standing behind the counter and spilling out
      // under the eave, so a man on the veranda gets a warm edge down his back and his face keeps a
      // cool lit side and a warm dark side instead of one flat white
      const warm = new THREE.PointLight(0xffb070, 7.0, 9.0, 1.8);
      warm.position.set(sp.x - fx * 1.3, 2.30, sp.z - fz * 1.3);
      scene.add(warm);
      window.__dayWarm = warm;
      // and a low bounce off the wet yard, warm, so the underside of a face is not dead
      const bounce = new THREE.PointLight(0xffc99a, 1.2, 7.0, 2.0);
      bounce.position.set(sp.x + fx * 1.6, 0.35, sp.z + fz * 1.6);
      scene.add(bounce);
      window.__dayBounce = bounce;
    }
  }


  // ---- cartoon surfaces: the sets were built for a textured, gritty look. In the cartoon register
  // the same geometry keeps its shape but loses its maps and takes a flat, saturated colour, so the
  // shop reads as clean painted wood, the roof as terracotta, the palms as flat green.
  if (window.__toon && !FILMIC) {
    // the sky dome and its image-based light were built for the night look: repaint the dome flat
    // daylight blue and lean the ambient on the hemisphere and sun instead
    scene.traverse((o) => {
      if (!o.isMesh || !o.material || !o.material.map) return;
      const img = o.material.map.image;
      if (img && T.skyEquirect && img === T.skyEquirect.image) {
        o.material.map = null; o.material.color.set('#bfe4f5'); o.material.needsUpdate = true;
      }
    });
    // the sky dome is a shader gradient built for the night: repaint it daylight blue with white clouds
    scene.traverse((o) => {
      const u = o.material && o.material.uniforms;
      if (u && u.uTop) {
        u.uTop.value.set('#3f9fe0'); u.uMid.value.set('#8ed2f4');
        u.uHorizon.value.set('#d9effb'); u.uGlow.value.set('#ffffff');
      }
      // the sky dome is a 700 m sphere of gradient; in this style a flat daylight blue reads better
      if (o.isMesh && o.material && o.material.isShaderMaterial && o.geometry &&
          o.geometry.type === 'SphereGeometry' && o.geometry.parameters && o.geometry.parameters.radius > 300) {
        o.visible = false;
      }
    });
    scene.background = new THREE.Color('#9fd8f4');
    // the image-based fill is the same on every surface and no lamp can out-shout it, so in daylight
    // it is what flattened the inside of the shop to one value. Day keeps a little of it for the
    // street and very little inside.
    scene.environmentIntensity = (S.light === 'day') ? 0.18 : 0.35;
    // the environment is an even fill that no light switch can touch: for the dusk and night presets it
    // has to come almost all the way down or the room stays flat however the lamps are set
    if (scene.background && scene.background.isTexture) scene.background = new THREE.Color('#9fd8f4');
  }
  if (window.__toon && !FILMIC) {
    // PBR surfaces, not flat paint: keep every colour, roughness and normal map, and only tune the
    // grade of the colour so the set reads saturated and clean rather than grey and washed out.
    const TINT = new Map([
      [T.plankColor, { color: '#e0a86a', rough: 0.78 }],
      [T.corrugated, { color: '#c2603f', rough: 0.55, metal: 0.25 }],
      [T.roofColor, { color: '#b0523a', rough: 0.6 }],
      [T.barkColor, { color: '#c79a68', rough: 0.9 }],
      [T.frondColor, { color: '#4fae44', rough: 0.8 }],
      [T.frondAlpha, { color: '#4fae44', rough: 0.8 }],
      [T.canopy, { color: '#49a83f', rough: 0.85 }],
      [T.treeSil, { color: '#49a83f', rough: 0.9 }],
      [T.grassAlpha, { color: '#6f9c3f', rough: 0.9 }],
      [T.groundColor, { color: '#b08a5e', rough: 0.95 }],
      [T.groundRough, { color: '#a2825c', rough: 0.95 }],
      [T.groundNormal, { color: '#a2825c', rough: 0.95 }],
    ]);
    scene.traverse((o) => {
      if (!o.isMesh && !o.isInstancedMesh) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        if (!m || !m.isMeshStandardMaterial) continue;
        if (m.userData && m.userData.keepMap) continue;
        if (m.map === T.rainVeil || m.map === T.blob || m.map === T.mist) continue;
        if (o.userData && o.userData.shopFloor) { m.color.set('#cdc0ad'); m.roughness = 0.9; m.metalness = 0; m.needsUpdate = true; continue; }
        if (m.userData && m.userData.road) { m.color.set('#8fa6bd'); m.roughness = 0.55; m.metalness = 0.12; m.needsUpdate = true; continue; }
        const tint = m.map && TINT.get(m.map);
        if (tint) {
          m.color.set(tint.color);
          if (tint.rough != null) m.roughness = tint.rough;
          m.metalness = tint.metal != null ? tint.metal : 0;
        } else {
          continue;   // untinted surfaces keep their own PBR setup (fewer shader rebuilds, less memory)
        }
        if (m.emissive && m.emissiveIntensity > 0.6) m.emissiveIntensity = 0.6;
        m.needsUpdate = true;
      }
    });
  }

  // ---- camera: the shot states a start and an end, so every move is decided, not drifted
  const v = (a) => new THREE.Vector3(a[0], a[1], a[2]);
  let camFrom = v(S.cam.from), camTo = v(S.cam.to || S.cam.from);
  let lookFrom = v(S.cam.look), lookTo = v(S.cam.lookTo || S.cam.look);
  if (Q.get('cam')) {   // calibration override: cam=x,y,z:lx,ly,lz
    const [a, b] = Q.get('cam').split(':');
    camFrom = v(a.split(',').map(Number)); camTo = camFrom.clone();
    lookFrom = v(b.split(',').map(Number)); lookTo = lookFrom.clone();
  }
  // In the cartoon register the people are shorter and the faces are the point: bring the camera to
  // their eye level and aim at the head, so a shot framed for a 1.7 m figure does not stare at the roof.
  if (window.__toon && (S.cast || []).length) {   // prop inserts keep the lens the script gave them
    const EYE = 1.30, HEAD = 1.42;
    for (const p of [camFrom, camTo]) { if (p.y > EYE + 0.15) p.y = EYE + 0.05; if (p.y < 0.55) p.y = 0.75; }
    for (const p of [lookFrom, lookTo]) { if (p.y > HEAD) p.y = HEAD - 0.10; if (p.y < 0.9) p.y = 1.15; }
    // The shots were framed for a 1.7 m figure in a wide, moody register. In this one the face is the
    // point, so every lens walks in toward what it is looking at. PULL=1 restores the old distance.
    const PULL = S.pull != null ? S.pull : +(Q.get('pull') || '1.0');   // the lens only walks in where a shot says so   // per-shot knob for the camera pass
    const walkIn = (cam, look) => {
      const d = cam.clone().sub(look);
      const len = d.length();
      if (len < 0.4) return;
      const want = Math.max(0.85, len * PULL);
      cam.copy(look).add(d.setLength(want));
    };
    walkIn(camFrom, lookFrom); walkIn(camTo, lookTo);
  }
  const ease = (u) => u * u * (3 - 2 * u);

  // Cartoon staging: in this register the face carries the performance, so nobody is shot from
  // behind or in hard profile. Whatever yaw a shot asks for is pulled round to within a three-quarter
  // of the lens, keeping the side it was already leaning to. A shot that is explicitly about someone
  // turning away sets noFace.
  const camMid = camFrom.clone().lerp(camTo, 0.5);
  window.__camMid = camMid.toArray().map((v) => +v.toFixed(2));
  // probe hooks: the pass needs to measure where the lens actually ended up against where the
  // people and the counter are, in world coordinates, instead of guessing at them
  window.__scene = scene;
  window.__camObj = camera;
  window.__THREE = THREE;
  const faceCam = (deg, pos) => {
    if (!window.__toon || S.noFace) return deg;
    const toCam = Math.atan2(camMid.x - pos.x, camMid.z - pos.z);
    let off = Math.atan2(Math.sin(THREE.MathUtils.degToRad(deg) - toCam),
                         Math.cos(THREE.MathUtils.degToRad(deg) - toCam));
    const LIM = 0.70;            // 40 degrees off the lens: a three-quarter, never a profile
    if (off > LIM) off = LIM;
    if (off < -LIM) off = -LIM;
    return THREE.MathUtils.radToDeg(toCam + off);
  };

  const DAY_LEVEL = (S.light === 'day') ? 0.55 : 3.2;

  // ---- cast
  const cast = [];
  // A SHOT NEVER SHOWS THE SAME PERSON TWICE. The shot data still carries the older draft names, and
  // several of them now resolve to the same approved model, so a four-slot shot would put the same
  // woman in frame twice. One slot per person: the first entry for a model wins, unless a later one
  // is the one with the line, in which case the speaker is the one kept.
  const oneEach = [];
  {
    const slot = new Map();
    for (const c of (S.cast || [])) {
      const key = FILM_PERSON[c.who] || FILM_MODEL[c.who] || c.who;
      if (!slot.has(key)) { slot.set(key, c); oneEach.push(key); continue; }
      const held = slot.get(key);
      if (!held.talk && c.talk) { slot.set(key, c); oneEach[oneEach.indexOf(key)] = key; }
    }
    S.cast = oneEach.map((k) => slot.get(k));
  }
  for (const c of (S.cast || [])) {
    try {
      const ch = await getChar(c.who);
      // GROUND SNAP. The set has three floor lines - the inside slab at 0.14, the veranda at 0.06 and
      // the yard at -0.04 - and each shot used to place its people at whatever height it felt like,
      // which is why men floated and sank from shot to shot. The height now comes from the floor the
      // man is standing on, worked out from where he stands.
      const groundY = floorAt(c.at[0], c.at[2]);
      ch.root.position.set(c.at[0], groundY, c.at[2]);
      ch.root.rotation.y = THREE.MathUtils.degToRad(faceCam(c.yaw ?? 0, ch.root.position));
      scene.add(ch.root);
      ch.root.userData.castRoot = true;
      ch.__who = c.who;
      ch.__animOpts = { talk: c.talk || 0, walk: c.walk || 0, look: c.look || 0, gesture: c.gesture || 0 };
      ch.__act = c.act || null;
      ch.__groundY = ch.root.position.y || 0;
      if (ch.__chibi) ch.__actBones = false;   // the chibi keeps the move, its joints are its own
      if (Q.get('arm') && !ch.__chibi) {   // calibration: swing the arms by hand and look
        const { pose: poseFn } = await import('./cast3d.js');
        poseFn(ch, { armL: +Q.get('arm'), armR: +Q.get('arm'), elbowL: +(Q.get('el') || 6), elbowR: +(Q.get('el') || 6) });
      }
      if (c.pose && !ch.__chibi) {
        const { pose } = await import('./cast3d.js');
        pose(ch, { ...ch.__base, ...c.pose });
      }
      if (Q.get('armdbg')) {
        const cand = ['UpperArm.L', 'UpperArmL', 'LeftArm', 'RightArm', 'LeftForeArm'];
        const found = {};
        for (const n of cand) { const b = ch.bones[n]; found[n] = b ? b.name + ' q=' + b.quaternion.toArray().map((x) => +x.toFixed(2)).join(',') : null; }
        (window.__armDbg = window.__armDbg || []).push({ who: ch.name, found, nBones: Object.keys(ch.bones).length });
      }
      cast.push(ch);
      (window.__castDbg = window.__castDbg || []).push({ who: c.who, yaw: +THREE.MathUtils.radToDeg(ch.root.rotation.y).toFixed(1), wrapped: !!ch.inner, innerYaw: ch.inner ? +THREE.MathUtils.radToDeg(ch.inner.rotation.y).toFixed(1) : null, noFace: !!S.noFace, h: +(ch.height || 0).toFixed(2), head: (() => { const b = ch.bones && (ch.bones.Head || ch.bones.head); if (!b) return null; const v = b.getWorldPosition(new THREE.Vector3()); return [+v.x.toFixed(2), +v.y.toFixed(2), +v.z.toFixed(2)]; })(), faceDot: (() => { const b = ch.bones && ch.bones.Head; if (!b) return null; const q = new THREE.Quaternion(); b.getWorldQuaternion(q); const f = new THREE.Vector3(0,0,1).applyQuaternion(q).normalize(); const p2 = b.getWorldPosition(new THREE.Vector3()); const to = new THREE.Vector3().subVectors(camMid, p2).normalize(); return { dot: +f.dot(to).toFixed(2), fwd: [+f.x.toFixed(2), +f.y.toFixed(2), +f.z.toFixed(2)], to: [+to.x.toFixed(2), +to.y.toFixed(2), +to.z.toFixed(2)] }; })(), dbgRot: (() => { const q = new THREE.Quaternion(); ch.root.getWorldQuaternion(q); const e = new THREE.Euler().setFromQuaternion(q); const arm = ch.root.getObjectByName('Armature'); const qa = new THREE.Quaternion(); if (arm) arm.getWorldQuaternion(qa); const ea = new THREE.Euler().setFromQuaternion(qa); const hips = ch.bones && ch.bones.Hips; const qh = new THREE.Quaternion(); if (hips) hips.getWorldQuaternion(qh); const eh = new THREE.Euler().setFromQuaternion(qh); return { rootY: +(e.y * 180 / Math.PI).toFixed(1), armY: +(ea.y * 180 / Math.PI).toFixed(1), hipsY: +(eh.y * 180 / Math.PI).toFixed(1), parent: ch.root.parent ? (ch.root.parent.name || ch.root.parent.type) : null, auto: ch.root.matrixAutoUpdate }; })(), parentOfMeshes: (() => { let p = null; ch.root.traverse((o) => { if (!p && o.isSkinnedMesh) { const chain = []; let q = o; while (q && q !== ch.root) { chain.push(q.name || q.type); q = q.parent; } p = chain.join('<'); } }); return p; })() });
    } catch (e) { errors.push('cast ' + c.who + ': ' + e.message); }
  }
  // FEET ON THE FLOOR. floorAt gives the height of the ground at the spot, but the model's origin is
  // not at its soles, so a man could stand on the right floor and still hover above it. Measured
  // against the floor he is actually on, then dropped onto it.
  for (const ch of cast) {
    ch.root.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(ch.root);
    const g = floorAt(ch.root.position.x, ch.root.position.z);
    const dy = g - b.min.y;
    if (Math.abs(dy) > 0.004) { ch.root.position.y += dy; ch.root.updateMatrixWorld(true); }
  }
  // NOBODY STANDS INSIDE ANYBODY. The shot data places people by hand and two of them can land on
  // the same spot - her shoulder through his chest. Only a real overlap is corrected (a hand's width
  // apart is blocking, not a fault), and only the later-placed person is moved, so the person the
  // shot was built around keeps the position the shot gave them.
  for (let i = 0; i < cast.length; i++) {
    for (let j = i + 1; j < cast.length; j++) {
      const a = cast[i].root.position, b = cast[j].root.position;
      let dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz);
      const MIN = 0.55;
      if (d >= MIN) continue;
      if (d < 1e-3) { dx = 1; dz = 0; d = 1; }
      const push = MIN - d + 0.02;
      b.x += (dx / d) * push; b.z += (dz / d) * push;
      b.y = floorAt(b.x, b.z);
      cast[j].root.updateMatrixWorld(true);
      (window.__spread = window.__spread || []).push({ a: cast[i].name, b: cast[j].name, was: +d.toFixed(2), push: +push.toFixed(2) });
    }
  }
  // AND NOBODY'S HEAD IS TOUCHING ANYBODY ELSE'S. A body's width at the root still lets two heads
  // meet when people lean in, and two heads meeting in a village tea shop says something the script
  // did not. Measured at head height, and the later-placed person is the one who moves.
  for (let i = 0; i < cast.length; i++) {
    for (let j = i + 1; j < cast.length; j++) {
      const a = cast[i].root.position, b = cast[j].root.position;
      let dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz);
      const MINH = 0.72;
      if (d >= MINH) continue;
      if (d < 1e-3) { dx = 1; dz = 0; d = 1; }
      const push = MINH - d + 0.02;
      b.x += (dx / d) * push; b.z += (dz / d) * push;
      b.y = floorAt(b.x, b.z);
      cast[j].root.updateMatrixWorld(true);
      (window.__headSpread = window.__headSpread || []).push({ a: cast[i].name, b: cast[j].name, was: +d.toFixed(2) });
    }
  }
  // THE GARMENT SITS ON THE FLOOR IT IS ON. The hem offset was computed when the mundu was a
  // different shape, so the cloth hung five centimetres above the boards with a shadow under it.
  // Measured from the garment that is actually there, after everything else is built.
  for (const ch of cast) {
    let cloth = null;
    ch.root.traverse((o) => { if (!cloth && o.name === 'munduCloth') cloth = o; });
    if (!cloth) continue;
    ch.root.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(cloth);
    const g = floorAt(ch.root.position.x, ch.root.position.z);
    const dy = g - b.min.y;
    if (Math.abs(dy) > 0.003) { cloth.position.y += dy; ch.root.updateMatrixWorld(true); }
    (window.__hemFix = window.__hemFix || []).push({ who: ch.name, dy: +dy.toFixed(3) });
  }
  window.__cast = cast;   // probe hook: lets a check measure where the people actually are
  // where each man's feet actually are, so grounding is a number and not an impression
  window.__feet = cast.map((ch) => {
    const b = new THREE.Box3().setFromObject(ch.root);
    return { who: ch.name, minY: +b.min.y.toFixed(3), maxY: +b.max.y.toFixed(3) };
  });
  // ---- the lens does not stand inside the props. A small object within arm's length of the camera
  // fills a third of the frame with a flat slab (a snack packet did exactly that in shot 12), so any
  // small prop that close is switched off for this shot. Large set pieces are left alone.
  if (S.hidePackets) scene.traverse((o) => { if (o.userData && o.userData.hangPacket) o.visible = false; });
  if (window.__toon) {
    const camNear = camMid;
    const keepPts = Object.values(S.propPos || {}).map((q) => new THREE.Vector3(q[0], q[1], q[2]));
    scene.traverse((o) => {
      if (!o.isMesh || o.isInstancedMesh) return;
      if (!o.geometry) return;
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      const bs = o.geometry.boundingSphere;
      if (!bs || bs.radius > 1.2) return;
      let p = o; while (p) { if (p.userData && p.userData.castRoot) return; p = p.parent; }
      const c = o.getWorldPosition(new THREE.Vector3());
      // the shot's own subject is never culled: an insert shot exists to show this object, and
      // switching it off because the lens is close to it is how the glass of tea went missing
      if (keepPts.some((k) => k.distanceTo(c) < 0.4)) return;
      // the lens moves during the shot, so test against the whole camera path, not one point on it
      const seg = camTo.clone().sub(camFrom);
      const len2 = Math.max(1e-6, seg.lengthSq());
      const u = Math.max(0, Math.min(1, c.clone().sub(camFrom).dot(seg) / len2));
      const d = c.distanceTo(camFrom.clone().addScaledVector(seg, u));
      if (d - bs.radius < 1.1) { o.visible = false; window.__culled = (window.__culled || 0) + 1; }
    });
  }

  // ---- staging: a person the set hides is a person the shot does not have. Look from the lens to
  // every head; if the first thing hit is not that person, slide them sideways along the camera's
  // right until the face is clear. Small moves only, so nobody walks out of their own scene.
  if (window.__toon && cast.length) {
    scene.updateMatrixWorld(true);
    const ray = new THREE.Raycaster(); ray.camera = camera;
    const dirR = camMid.clone().sub(lookFrom).setY(0).normalize();
    const right = new THREE.Vector3(-dirR.z, 0, dirR.x);
    for (const ch of cast) {
      const headAt = () => ch.root.position.clone().add(new THREE.Vector3(0, (ch.height || 1.55) * 0.78, 0));
      // three rays per head, because a thin post can cross a face without covering its centre
      const clear = () => {
        const h = headAt();
        const r = (ch.height || 1.55) * 0.225 * 1.12 * 0.62;
        const side = new THREE.Vector3(-(camMid.z - h.z), 0, camMid.x - h.x).normalize();
        for (const off of [0, r, -r]) {
          const t = h.clone().addScaledVector(side, off);
          ray.set(camMid, t.sub(camMid).normalize());
          const hits = ray.intersectObjects(scene.children, true);
          const op = (m) => (m && m.opacity != null ? m.opacity : 1);
          const first = hits.find((x) => x.object.visible && x.object.material && op(x.object.material) > 0.85);
          if (!first) continue;
          let o = first.object, mine = false;
          while (o) { if (o === ch.root) { mine = true; break; } o = o.parent; }
          if (!mine) return false;
        }
        return true;
      };
      if (clear()) continue;
      for (const d of [0.35, -0.35, 0.7, -0.7, 1.05, -1.05, 1.4, -1.4, 1.75, -1.75, 2.1, -2.1]) {
        ch.root.position.addScaledVector(right, d);
        scene.updateMatrixWorld(true);
        if (clear()) break;
        ch.root.position.addScaledVector(right, -d);
        scene.updateMatrixWorld(true);
      }
    }
  }

  // ---- cartoon contact: a soft blob under every person. Real shadow maps at this scale give a hard
  // stamp that fights the flat look; a painted blob is what the reference does.
  const blobShadows = [];
  if (window.__toon) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const cx = c.getContext('2d');
    const gr = cx.createRadialGradient(64, 64, 2, 64, 64, 64);
    gr.addColorStop(0, 'rgba(40,26,14,0.46)'); gr.addColorStop(0.55, 'rgba(40,26,14,0.26)');
    gr.addColorStop(1, 'rgba(40,26,14,0)');
    cx.fillStyle = gr; cx.fillRect(0, 0, 128, 128);
    const bt = new THREE.CanvasTexture(c);
    const bgeo = new THREE.PlaneGeometry(1, 1);
    for (const ch of cast) {
      const mat = new THREE.MeshBasicMaterial({ map: bt, transparent: true, depthWrite: false });
      const m = new THREE.Mesh(bgeo, mat);
      m.rotation.x = -Math.PI / 2; m.renderOrder = 2;
      m.position.set(ch.root.position.x, (ch.root.position.y || 0) + 0.015, ch.root.position.z);
      const sc = ch.__chibi ? 0.95 : 0.75;
      m.scale.set(sc, sc, 1);
      scene.add(m);
      blobShadows.push({ m, ch, base: sc });
    }
    // warm bounce inside the shop: the open front catches the sun and throws it back on the faces
    // the warm bounce that lifts faces inside the shop. It was 0xffd2a0 at 5.2, which is what
    // turned a brown-skinned man's face brick red in a dark frame: the skin's own colour was right,
    // the light on it was too warm and too strong. Cooler and lower, the bulb still carries the warmth.
    // in daylight the sun through the front is the bounce, and a second warm lamp on top of it is
    // what took the cloth to paper: the key is the sun, this only lifts the shadow side a little
    const warm = new THREE.PointLight(0xffe2cc, DAY_LEVEL, 11, 2);
    warm.position.set(0.2, 2.0, 1.2);
    scene.add(warm);
  }
  // every character plays a real clip from the first frame - idle by default, walk when the shot
  // moves them. Hand-authored joint offsets are gone: they read as a mannequin lineup.
  try {
    // The Soldier idle was retargeted onto this rig, and on the film cast it lands hunched, head down,
    // one arm across the body: it reads as a man leaning over a sick bed, not a man behind a counter.
    // The film cast is posed by the act system (pose + per-shot poseTo + look), which is what the
    // approved frames were made with, so the pack's clip is not bound here at all.
    if (Q.get('noclip')) throw new Error('clips skipped (noclip)');
    const C = await loadClips();
    const pick = (name) => C.clips.find((c) => c.name === name) || C.clips[0];
    let seed = n * 7.13;
    for (const ch of cast) {
      if (ch.__chibi) continue;   // a chibi animates from its own pivots
      const walks = Q.get('walk') ? true : !!(ch.__act && ch.__act.from && ch.__act.to);
      const src = walks ? pick('Walk') : pick('Idle');
      const clip = retargetFor(ch, src, C);
      if (!clip) throw new Error('retarget failed for ' + ch.name);
      const off = (seed = seed * 1.618 + 3.7) % Math.max(0.001, clip.duration);
      bindClip(ch, clip, { offset: off, timeScale: walks ? 0.92 : 0.85 + 0.1 * ((n % 3) / 2) });
      ch.__actBones = false;   // clips own the skeleton now
      // the retargeted clip carries its own body yaw on the hips, so a man the shot turned to face
      // the lens ended up in profile. Measured off the chest once, at the clip's first frame, and
      // the root turned by the difference so the shot's yaw still means what it says.
      {
        ch.__mixer.update(0.001);
        ch.root.updateMatrixWorld(true);
        const cb = ch.bones.Chest || ch.bones.Hips;
        if (cb) {
          const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(cb.getWorldQuaternion(new THREE.Quaternion()));
          fwd.y = 0;
          if (fwd.lengthSq() > 1e-6) {
            fwd.normalize();
            const want = new THREE.Vector3(Math.sin(ch.root.rotation.y), 0, Math.cos(ch.root.rotation.y));
            const ang = Math.atan2(want.x, want.z) - Math.atan2(fwd.x, fwd.z);
            ch.root.rotation.y += ang;
            ch.root.updateMatrixWorld(true);
            window.__clipYaw = window.__clipYaw || [];
            window.__clipYaw.push({ who: ch.name, deg: +(ang * 180 / Math.PI).toFixed(1) });
          }
        }
      }
    }
  } catch (e) { errors.push('clips: ' + e.message); }

  window.__animOpts = (ch) => ch.__animOpts || {};

  // which lines fall inside this shot, in shot-local time
  const lipData = await LIP;
  const shotLines = [];
  if (lipData) {
    const sh = (lipData.tl.shots || []).find((x) => x.n === n);
    for (const ln of (sh && sh.lines) || []) {
      const env = lipData.ls[String(ln.n)];
      if (!env || !env.a || !env.a.length) continue;
      shotLines.push({ who: ln.speaker, start: ln.start - sh.start, dur: ln.dur, a: env.a });
    }
  }
  window.__lip = { lines: shotLines.length, n };
  const mouthOf = (ch) => (ch && ch.face && typeof ch.face.mouth === 'function' ? ch.face.mouth.bind(ch.face) : null);
  for (const ch of cast) { ch.__mouth = mouthOf(ch); ch.__open = 0; }

  // Contact shadows: a soft blob under each person so they sit on the ground instead of
  // hovering. One textured quad each, no extra shadow-map cost.
  const blobTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d');
    const gr = x.createRadialGradient(64, 64, 2, 64, 64, 62);
    gr.addColorStop(0, 'rgba(0,0,0,0.62)');
    gr.addColorStop(0.55, 'rgba(0,0,0,0.26)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  for (const ch of cast) {
    const b = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 1.0),
      new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, opacity: 0.85 }));
    b.rotation.x = -Math.PI / 2;
    b.position.set(ch.root.position.x, (ch.root.position.y || 0) + 0.012, ch.root.position.z);
    b.renderOrder = 2;
    scene.add(b);
    ch.__blob = b;
  }

  // ---- framing: keep the direction the shot asked for, but set the distance so the people in
  // the shot actually fit. Hand-guessed distances cropped heads and cut bodies at the frame edge.
  // ONE FRAMER, NOT TWO. This block and the reframe pass below both set the distance from the
  // cast's box, and the box comes from skinned meshes that report bind-pose bounds. Running both
  // meant the second overwrote the first with a distance measured off a body several metres too
  // tall. When the reframe pass is on it is the only framer.
  if (cast.length && S.autoframe !== false && !Q.get('reframe')) {
    const box = new THREE.Box3();
    for (const ch of cast) box.expandByObject(ch.root);
    const c = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    // aim at the chest and head, not at the middle of the body: a standing person framed around
    // their centre puts a counter across half the frame and leaves the face tiny.
    const aimY = c.y + size.y * 0.24;
    lookFrom.set(c.x, aimY, c.z);
    lookTo.set(c.x, aimY, c.z);
    const vfov = THREE.MathUtils.degToRad(camera.fov);
    const hfov = 2 * Math.atan(Math.tan(vfov / 2) * camera.aspect);
    const need = Math.max((size.y / 2) / Math.tan(vfov / 2), (size.x / 2) / Math.tan(hfov / 2));
    const dir = new THREE.Vector3().subVectors(camFrom, c); dir.y = 0;
    if (dir.lengthSq() < 1e-4) dir.set(0, 0, 1);
    dir.normalize();
    const fit = S.fit ?? (cast.length === 1 ? 0.70 : 0.55);               // how much of the frame the group fills
    const dist = Math.max(need / fit, 0.9);
    // eye level for a standing person: just under the top of the head, so the counter reads as a
    // low band instead of a wall across the bottom half of the frame
    const eyeY = S.eye ?? (c.y + size.y * 0.92);
    const from = new THREE.Vector3(c.x + dir.x * dist, eyeY + (S.rise ?? 0.0), c.z + dir.z * dist);
    camFrom.copy(from); camTo.copy(from);
  }

  // ---- props sit at the places the set actually has: the bench under the veranda, the counter
  // top, the yard. A prop added at the world origin lands on the road and is never in frame.
  const SH = { x: -7.42, z: -15.5, yaw: 0.98 };
  const FF = { x: Math.sin(SH.yaw), z: Math.cos(SH.yaw) };
  const LL = { x: Math.cos(SH.yaw), z: -Math.sin(SH.yaw) };
  const at = (out, side, y) => [SH.x + FF.x * out + LL.x * side, y, SH.z + FF.z * out + LL.z * side];
  const POS = {
    bench: at(1.55, -1.25, 0.14),
    glass: at(-0.95, -0.85, 1.01),
    steam: at(-1.45, 0.25, 1.06),
    ledger: at(1.5, -1.3, 0.48),
    coin: at(1.45, -1.15, 0.49),
    sack: at(2.3, 1.7, -0.04),
    umbrella: at(1.9, -0.6, -0.04),
    phone: at(2.4, 0.9, 0.0),
    kettle: at(-1.15, 0.35, 1.02),
    envelope: at(-0.45, 0.15, 1.12),
    car: null, jeep: null,
    rainGlass: null, flash: null,
  };

  // ---- props: anything the shot needs that is not set or person
  const props = {};
  for (const p of (S.props || [])) {
    const [key, ...rest] = p.split(':');
    try {
      const made = PROP[key] ? PROP[key](scene, { camera, cast, n, ...(S.propOpts || {}) }) : null;
      if (made) {
        const pos = (S.propPos && S.propPos[key]) || POS[key];
        if (pos && made.position) made.position.set(pos[0], pos[1], pos[2]);
        props[key] = made;
      }
    } catch (e) { errors.push('prop ' + key + ': ' + e.message); }
  }

  // ---- THE PASS. Most of the shot data's cameras were drafts: they aimed at a roof, a wall or a
  // dark room, and two people a metre and a half apart still stacked one behind the other because
  // the lens looked straight down the line between them. The lens now goes where there is a clear
  // line to the people the shot is about: candidate directions around them are ray-tested against
  // the set, and the clearest one closest to what the shot asked for wins.
  if (Q.get('reframe') && cast.length) {
    // the cast's box is built from their feet, not their meshes: a skinned mesh reports its
    // bind-pose bounds, which run metres past the body, and every height derived from it (the aim
    // point, the eye height the clear-line rays are cast from) landed above the shop.
    const c = new THREE.Vector3();
    let minRootY = Infinity;
    for (const ch of cast) { c.add(ch.root.position); minRootY = Math.min(minRootY, ch.root.position.y); }
    c.divideScalar(cast.length);
    const size = new THREE.Vector3(1.0, 1.85, 1.0);
    c.y = minRootY + size.y * 0.5;
    const aimY = c.y + size.y * 0.30;
    const pts = cast.map((ch) => ch.root.position.clone());
    let axis = new THREE.Vector3(1, 0, 0);
    if (pts.length > 1) {
      let best = -1;
      for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
        const d = pts[i].distanceTo(pts[j]);
        if (d > best) { best = d; axis = pts[j].clone().sub(pts[i]).setY(0).normalize(); }
      }
    } else {
      const q = new THREE.Quaternion(); cast[0].root.getWorldQuaternion(q);
      axis = new THREE.Vector3(1, 0, 0).applyQuaternion(q).setY(0).normalize();
    }
    if (axis.lengthSq() < 1e-4) axis.set(1, 0, 0);
    let halfW = 0.35;
    for (const ch of cast) halfW = Math.max(halfW, Math.abs(ch.root.position.clone().sub(c).dot(axis)) + 0.45);
    // A SKINNED MESH HAS NO USABLE BOX. expandByObject on the avatars returns their bind-pose
    // bounds, which run metres past the body, so size.y came out at several times a person and the
    // lens walked 20 m back to fit it: shot 19 ended up outside the veranda behind a post with the
    // three people a fifth of the frame high. A person in this film is 1.85 m, so the height is
    // taken as that and only the spacing of their feet is measured.
    const personH = 1.85;
    const vfov0 = THREE.MathUtils.degToRad(camera.fov);
    let vfov = vfov0;
    let hfov = 2 * Math.atan(Math.tan(vfov / 2) * camera.aspect);
    const need = Math.max((personH / 2) / Math.tan(vfov / 2), halfW / Math.tan(hfov / 2));
    // main's note: a man at a counter fills a third of the frame, not a tenth of it
    const fit = S.fit ?? (cast.length === 1 ? 0.92 : 0.82);
    // the shot's own camera is the anchor: the pass may move the lens to find a clear line, but it
    // does not get to invent a new distance. Without this, shot 8 (the best frame of the night) was
    // re-framed to 7 m and ended up behind the sign board with one head over the counter.
    const dist0 = Math.max(1.2, Math.hypot(camFrom.x - c.x, camFrom.z - c.z));
    let dist = Math.min(Math.max(need / fit, 1.2), dist0 * 1.35);
    // and never so far that the people stop being the subject: past 7 m the lens opens up instead
    // of backing off, which keeps the camera inside the shop or under the veranda where the shot is
    const FAR = 7.0;
    if (dist > FAR) {
      dist = FAR;
      const hNeed = 2 * Math.atan((halfW * 1.10) / dist);
      vfov = Math.min(THREE.MathUtils.degToRad(56), 2 * Math.atan(Math.tan(hNeed / 2) / camera.aspect));
      camera.fov = THREE.MathUtils.radToDeg(vfov);
      camera.updateProjectionMatrix();
      hfov = 2 * Math.atan(Math.tan(vfov / 2) * camera.aspect);
    }

    // the people themselves must not block the ray: their own bodies, garments and shadow blobs
    const castSet = new Set();
    for (const ch of cast) ch.root.traverse((o) => castSet.add(o));
    const blockers = [];
    scene.traverse((o) => {
      if (!o.isMesh || !o.visible) return;
      for (let q = o; q; q = q.parent) if (castSet.has(q)) return;
      if (o.name === 'mundu' || o.name === 'munduCloth') return;
      if (o.material && o.material.transparent) return;
      blockers.push(o);
    });
    const rc = new THREE.Raycaster();
    const eyeAt = new THREE.Vector3(c.x, c.y + size.y * 0.62, c.z);
    const orig = new THREE.Vector3().subVectors(camFrom, c).setY(0);
    if (orig.lengthSq() < 1e-4) orig.set(0, 0, 1);
    orig.normalize();
    // DETERMINISTIC, AND NEVER BEHIND SOMETHING. Two runs of the same shot had picked different
    // directions on near-tied scores, so shot 8 framed along the counter one minute and behind the
    // price board the next. Directions are now sorted by angle first and a direction only wins if
    // its first hit is clear of the lens with margin; if none is, the shot's own direction is kept
    // and only the distance is corrected, which is always safe.
    let bestDir = null, bestScore = -1;
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      const d = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
      rc.set(eyeAt, d); rc.far = dist + 1.5;
      const hits = rc.intersectObjects(blockers, false);
      const clear = hits.length ? hits[0].distance : dist + 1.5;
      if (clear < dist * 1.06) continue;              // no room for the lens this way
      const score = 1 + 0.6 * d.dot(orig) + Math.min(clear - dist, 6) * 0.05;
      if (score > bestScore + 1e-6) { bestScore = score; bestDir = d; }
    }
    const usedOwn = !bestDir;
    if (!bestDir) bestDir = orig;
    const from = c.clone().addScaledVector(bestDir, dist);
    // low enough that the counter edge and the hands are in the frame and the floor is a strip
    from.y = c.y + size.y * 0.46;
    camFrom.copy(from); camTo.copy(from);
    lookFrom.set(c.x, aimY, c.z); lookTo.set(c.x, aimY, c.z);
    window.__reframe = { dist: +dist.toFixed(2), from: from.toArray().map((v) => +v.toFixed(2)), dir: bestDir.toArray().map((v) => +v.toFixed(2)), score: +bestScore.toFixed(2), blockers: blockers.length, own: usedOwn, fov: +camera.fov.toFixed(1) };
  }

  // probe hook: where the props actually ended up, so an insert shot can be framed from measurement
  window.__propsDbg = {};
  for (const [k, v] of Object.entries(props)) {
    try { const pp = new THREE.Vector3(); v.getWorldPosition(pp); window.__propsDbg[k] = pp.toArray().map((x) => +x.toFixed(2)); } catch (e) {}
  }
  // ---- the pass, for the shots that have no people in them: the subject is the prop the shot is
  // about (a glass of tea, a car, a ledger), and the draft cameras were pointing at a wall.
  if (Q.get('reframe') && !cast.length) {
    const keys = Object.keys(props);
    const subj = keys.length ? props[keys[0]] : null;
    if (subj) {
      const p = new THREE.Vector3(); subj.getWorldPosition(p);
      // a lens 1.5 m away in whatever direction the draft camera happened to sit ends up inside the
      // counter or inside the prop. Walk round the subject instead and take the first direction with
      // a clear line at the distance the shot wants.
      const blockers = [];
      scene.traverse((o) => {
        if (!o.isMesh || !o.visible) return;
        for (let q = o; q; q = q.parent) if (q === subj) return;
      // a transparent flag is not permission to see through it. The price board and the menu are
      // alpha-mapped, so skipping every transparent mesh let the lens settle right behind the
      // board in shot 8 and frame a quarter of the picture with it. Only genuinely see-through
      // surfaces (rain, mist, low-opacity glass) are ignored.
      if (o.material && o.material.transparent && (o.material.opacity ?? 1) < 0.5) return;
        blockers.push(o);
      });
      const rc = new THREE.Raycaster();
      const want = S.closeup ?? 1.4;
      const eye = new THREE.Vector3(p.x, p.y + (S.closeupY ?? 0.35), p.z);
      const orig = new THREE.Vector3().subVectors(camFrom, p).setY(0);
      if (orig.lengthSq() < 1e-4) orig.set(0, 0, 1);
      orig.normalize();
      let bestDir = null, bestScore = -1, bestClear = 0;
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2;
        const d = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
        rc.set(eye, d); rc.far = want + 0.6;
        const hits = rc.intersectObjects(blockers, false);
        const clear = hits.length ? hits[0].distance : want + 0.6;
        if (clear < want) continue;
        const score = 0.8 + 0.5 * d.dot(orig) + Math.min(clear - want, 2) * 0.1;
        if (score > bestScore) { bestScore = score; bestDir = d; bestClear = clear; }
      }
      if (!bestDir) bestDir = orig;
      const from = eye.clone().addScaledVector(bestDir, want);
      camFrom.copy(from); camTo.copy(from);
      lookFrom.copy(p); lookTo.copy(p);
      window.__reframe = { prop: keys[0], from: from.toArray().map((v) => +v.toFixed(2)), clear: +bestClear.toFixed(2) };
    }
  }

  // ---- framing direction: carry the film on wide and medium shots. The cast reads as figures in
  // light and rain, not as faces, so no shot sits closer than S.minDist to the people in it; a
  // close-up of these models is the weakest thing in the film and it is not what the story needs.
  if (cast.length) {
    const MIN_D = S.minDist ?? 0;
    const push = (p, look) => {
      const vv = p.clone().sub(look); const d = vv.length();
      if (d > 0.001 && d < MIN_D) p.copy(look.clone().add(vv.setLength(MIN_D)));
    };
    push(camFrom, lookFrom); push(camTo, lookTo);
  }

  // ---- action: a shot is alive because someone is doing something in it. Each staged action
  // names a hand target on a prop, or a move across the frame; the pose is baked at both ends and
  // the shot plays the movement over its first seconds instead of holding a statue.
  const ACT_BONES = ['Hips', 'Chest', 'Neck', 'Head', 'UpperArm.L', 'UpperArm.R', 'LowerArm.L', 'LowerArm.R', 'Hand.L', 'Hand.R'];
  const boneOf = (ch, n) => ch.bones[n] || ch.bones[n.replace(/[^A-Za-z0-9]/g, '')] || null;
  for (const ch of cast) {
    const A = ch.__act;
    if (!A) continue;
    try {
      const snap = () => { const m = new Map(); for (const n of ACT_BONES) { const b = boneOf(ch, n); if (b) m.set(n, b.quaternion.clone()); } return m; };
      const qa = snap();
      if (A.poseTo) {
        // a staged gesture, expressed in the same pose() vocabulary the shots already use:
        // arms forward to the counter, a hand up to the mouth, a bend over a sack.
        poseChar(ch, { ...ch.__base, ...A.poseTo });
      }
      for (const side of ['L', 'R']) {
        const tgt = A['hand' + side];
        if (!tgt || A.poseTo) continue;
        let p = tgt;
        if (typeof p === 'string') { const pr = props[p]; if (pr) p = [pr.position.x, pr.position.y + 0.10, pr.position.z]; }
        if (!p) continue;
        reach(ch, side, new THREE.Vector3(p[0], p[1], p[2]), { iters: 12 });
        // The reach solves the upper and lower arm only; the hand keeps its rest twist, which on this
        // rig leaves the palm facing back and the thumb out, and the wrist reads as broken. Lay the
        // hand flat: turn it about the forearm's own axis until the palm faces the floor.
        {
          const hd = boneOf(ch, 'Hand.' + side);
          const la = boneOf(ch, 'LowerArm.' + side);
          if (hd && la) {
            const a = la.getWorldPosition(new THREE.Vector3());
            const b = hd.getWorldPosition(new THREE.Vector3());
            const axis = b.clone().sub(a).normalize();
            const deg = Q.get('wrist') != null ? +Q.get('wrist') : (side === 'L' ? -90 : 90);
            const pq = la.getWorldQuaternion(new THREE.Quaternion()).invert();
            const local = axis.clone().applyQuaternion(pq).normalize();
            hd.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(local, THREE.MathUtils.degToRad(deg)));
            hd.updateMatrixWorld(true);
          }
        }
      }
      const { captureBase } = await import('./anim.js');
      captureBase(ch);
      const qb = snap();
      for (const [n, q] of qa) { const b = boneOf(ch, n); if (b) b.quaternion.copy(q); }
      captureBase(ch);
      ch.__actData = { qa, qb, over: A.over ?? 1.5, delay: A.delay ?? 0.3,
                       from: A.from || null, to: A.to || null, yawFrom: A.yawFrom, yawTo: A.yawTo };
    } catch (e) { errors.push('act ' + ch.name + ': ' + e.message); }
  }

  // ---- nothing may stand between the lens and the people: a bush or a palm inside a couple of
  // metres of the camera fills the frame with leaves. Clear a small circle around the camera.
  {
    const mtx = new THREE.Matrix4();
    const pos = new THREE.Vector3();
    const sc = new THREE.Vector3();
    const qt = new THREE.Quaternion();
    let cleared = 0;
    scene.traverse((o) => {
      if (o.isInstancedMesh) {
        if (!o.material || !o.material.alphaTest) return;
        for (let i = 0; i < o.count; i++) {
          o.getMatrixAt(i, mtx);
          mtx.decompose(pos, qt, sc);
          if (pos.distanceTo(camFrom) < 4.0) { mtx.makeScale(0, 0, 0); o.setMatrixAt(i, mtx); cleared++; }
        }
        o.instanceMatrix.needsUpdate = true;
      } else if (o.isMesh && o.material && o.material.alphaTest) {
        o.getWorldPosition(pos);
        if (pos.distanceTo(camFrom) < 3.0) { o.visible = false; cleared++; }
      }
    });
    if (cleared) console.log('cleared ' + cleared + ' foliage in front of the lens');
  }

  // ---- post: bloom for the lamps, bokeh for the shallow depth, then the grade
  const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: MSAA });
  const composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  const focus = S.focus ?? camFrom.distanceTo(lookFrom);
  const bokeh = new BokehPass(scene, camera, { focus, aperture: S.aperture ?? 0.00042, maxblur: S.maxblur ?? 0.0075 });
  const POST = Q.get('post') || 'full';
  if (Q.get('nobokeh') !== '1' && POST === 'full') composer.addPass(bokeh);
  const BR = +(Q.get('bloomres') || '1');
  // bloom is for the lamps in a dark frame. In daylight it lifts every white surface until the cloth
  // loses its folds and the faces go pale, so the day preset keeps it to a trace.
  const BLOOM_STR = S.bloom ?? ((S.light === 'day') ? 0.07 : 0.24);
  const BLOOM_THR = (S.light === 'day') ? 1.35 : 1.02;
  const bloom = new UnrealBloomPass(new THREE.Vector2(W * BR, H * BR), BLOOM_STR, 0.60, BLOOM_THR);
  if (POST === 'full') composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const grade = new GradePass();
  if (FILMIC) scene.environmentIntensity = +(Q.get('envint') ?? 0.06);
  if (window.__toon && !FILMIC) { grade.material.uniforms.uVig.value = 0.12; grade.material.uniforms.uGrain.value = 0.006; }
  if (FILMIC) {
    grade.material.uniforms.uVig.value = +(Q.get('vig') ?? 0.58);
    grade.material.uniforms.uGrain.value = +(Q.get('grain') ?? 0.045);
  }
  grade.renderToScreen = true;
  composer.addPass(grade);

  const update = (t) => {
    const u = S.dur ? Math.min(1, t / S.dur) : 0;
    const e = ease(u);
    camera.position.lerpVectors(camFrom, camTo, e);
    const look = new THREE.Vector3().lerpVectors(lookFrom, lookTo, e);
    camera.lookAt(look);
    if (S.cam.roll) camera.rotation.z += S.cam.roll * e;
    for (const ch of cast) if (ch.__blob) ch.__blob.position.set(ch.root.position.x, (ch.root.position.y || 0) + 0.012, ch.root.position.z);
    for (const ch of cast) {
      const A = ch.__actData;
      if (!A) continue;
      if (ch.__actBones === false) { // clips own the skeleton: keep the move, not the joint offsets
        if (A.from && A.to) {
          const uu = Math.max(0, Math.min(1, (t - A.delay) / Math.max(0.01, A.over)));
          const ee = uu * uu * (3 - 2 * uu);
          ch.root.position.x = A.from[0] + (A.to[0] - A.from[0]) * ee;
          ch.root.position.z = A.from[1] + (A.to[1] - A.from[1]) * ee;
        }
        if (A.yawFrom != null && A.yawTo != null) {
          const uu = Math.max(0, Math.min(1, (t - A.delay) / Math.max(0.01, A.over)));
          const ee = uu * uu * (3 - 2 * uu);
          const y0 = faceCam(A.yawFrom, ch.root.position), y1 = faceCam(A.yawTo, ch.root.position);
          ch.root.rotation.y = THREE.MathUtils.degToRad(y0 + (y1 - y0) * ee);
        }
        continue;
      }
      const u = Math.max(0, Math.min(1, (t - A.delay) / Math.max(0.01, A.over)));
      const e = u * u * (3 - 2 * u);
      for (const [n, qa] of A.qa) { const b = boneOf(ch, n); const qb = A.qb.get(n); if (b && qb) b.quaternion.copy(qa).slerp(qb, e); }
      if (A.from && A.to) {
        ch.root.position.x = A.from[0] + (A.to[0] - A.from[0]) * e;
        ch.root.position.z = A.from[1] + (A.to[1] - A.from[1]) * e;
        ch.__animOpts.walk = (u > 0 && u < 1) ? 0.85 : 0;
      }
      if (A.yawFrom != null && A.yawTo != null) {
        const y0 = faceCam(A.yawFrom, ch.root.position), y1 = faceCam(A.yawTo, ch.root.position);
        ch.root.rotation.y = THREE.MathUtils.degToRad(y0 + (y1 - y0) * e);
      }
    }
    for (const ch of cast) {
      if (!ch.__mixer) continue;
      const last = ch.__lastT ?? 0;
      const dt = Math.max(0, Math.min(0.25, t - last));
      ch.__lastT = t;
      if (dt > 0) ch.__mixer.update(dt);
      // the clip owns the skeleton, so a shot that wants a head up out of the idle's lean has to say
      // so here: the lift is applied on top of whatever the clip wrote this frame

    }
    // cartoon cast: idle or walk, from its own pivots
    for (const ch of cast) {
      if (!ch.__chibi) continue;
      const A = ch.__actData;
      let walking = false;
      if (A && A.from && A.to) {
        const uu = (t - A.delay) / Math.max(0.01, A.over);
        walking = uu > 0 && uu < 1;
      }
      let sip = 0;
      if (S.sip && ch.__who === S.sip.who) {
        const uu = Math.max(0, Math.min(1, (t - S.sip.from) / Math.max(0.01, S.sip.to - S.sip.from)));
        sip = uu * uu * (3 - 2 * uu);
      }
      ch.__chibiAnim.update(t, { walk: walking, baseY: ch.__groundY || 0, sip, sipSide: S.sip && S.sip.side });
      for (const b of blobShadows) {
        if (b.ch !== ch) continue;
        b.m.position.set(ch.root.position.x, (ch.root.position.y || 0) + 0.015, ch.root.position.z);
      }
    }
    if (shotLines.length) {
      for (const ch of cast) {
        let target = 0;
        for (const ln of shotLines) {
          if (ch.__who !== ln.who) continue;
          const local = t - ln.start;
          if (local < -0.05 || local > ln.dur + 0.12) continue;
          const i = Math.max(0, Math.min(ln.a.length - 1, Math.floor(local * 24)));
          target = Math.max(target, ln.a[i]);
        }
        // close faster than it opens, so the jaw does not hang between syllables
        ch.__open = target > (ch.__open || 0) ? target : (ch.__open || 0) * 0.55 + target * 0.45;
        if (ch.__mouth) ch.__mouth(Math.min(1, (ch.__open || 0) * 1.15));
      }
    }
    // the glass travels with the hand: it is set down on the counter until the sip starts
    if (S.sip && props.glass) {
      const ch = cast.find((c) => c.__who === S.sip.who);
      const anim = ch && ch.__chibiAnim;
      if (anim && anim.arms) {
        const uu = Math.max(0, Math.min(1, (t - S.sip.from) / Math.max(0.01, S.sip.to - S.sip.from)));
        const e2 = uu * uu * (3 - 2 * uu);
        const hand = anim.arms[S.sip.side === 'L' ? 'L' : 'R'].hand;
        hand.updateWorldMatrix(true, false);
        const hv = hand.getWorldPosition(new THREE.Vector3());
        if (!props.glass.userData.home) props.glass.userData.home = props.glass.position.clone();
        const home = props.glass.userData.home;
        props.glass.position.set(
          home.x + (hv.x - home.x) * e2,
          home.y + (hv.y + 0.055 - home.y) * e2,
          home.z + (hv.z + 0.02 - home.z) * e2);
        props.glass.visible = true;
      }
    }
    if (S.tick) S.tick(t, { scene, camera, cast, props, world, THREE });
    world.update(t, camera);
    grade.material.uniforms.uTime.value = t;
    if (props.tick) props.tick(t);
  };

  update(0);
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  composer.render(0.016);
  window.__ready = true;
  // diagnostic: which meshes sit between the lens and the subject. Used to find the panel that was
  // filling the lower right of shot 3 without guessing at geometry.
  // everything standing within rad of a point on the ground, whatever it belongs to. Used to name an
  // unknown object in a frame instead of guessing at it.
  // what is at this pixel, named all the way up to the scene. A blob in a frame gets identified by
  // pointing at it instead of by guessing at props.
  window.__pick = (nx, ny) => {
    const rc = new THREE.Raycaster();
    rc.setFromCamera(new THREE.Vector2(nx, ny), camera);
    const hits = rc.intersectObjects(scene.children, true).filter((h) => h.object.visible);
    return hits.slice(0, 4).map((h) => {
      const chain = []; let p = h.object;
      while (p && p !== scene) { chain.unshift((p.name || p.type) + (p.userData && p.userData.src ? '[' + p.userData.src + ']' : '') + (p.isMesh ? '[' + (p.geometry && p.geometry.type) + ']' : '')); p = p.parent; }
      return { dist: +h.distance.toFixed(2), chain: chain.join(' > '),
        mat: h.object.material ? ('#' + (h.object.material.color ? h.object.material.color.getHexString() : '?')) : null,
        point: h.point.toArray().map((v) => +v.toFixed(2)) };
    });
  };

  window.__feetNear = (ax, az, rad) => {
    const out = [];
    scene.traverse((o) => {
      if (!(o.isMesh || o.isSprite) || !o.visible) return;
      const v = new THREE.Vector3(); o.getWorldPosition(v);
      const d = Math.hypot(v.x - ax, v.z - az);
      if (d > rad || v.y > 1.30) return;
      const chain = []; let p = o;
      while (p && p !== scene) { chain.unshift(p.name || p.type); p = p.parent; }
      const m = o.material;
      out.push({ name: o.name || o.type, type: o.type, y: +v.y.toFixed(2), d: +d.toFixed(2),
        geo: o.geometry && o.geometry.type,
        scale: [+o.scale.x.toFixed(2), +o.scale.y.toFixed(2), +o.scale.z.toFixed(2)],
        color: m && m.color ? '#' + m.color.getHexString() : null,
        opacity: m ? m.opacity : null, chain: chain.join('>') });
    });
    out.sort((a, b) => a.d - b.d);
    return out.slice(0, 30);
  };

  window.__near = () => {
    const out = [];
    const c = camera.position.clone();
    const dir = new THREE.Vector3(); camera.getWorldDirection(dir);
    scene.traverse((o) => {
      if (!o.isMesh || !o.visible || !o.geometry) return;
      const b = new THREE.Box3().setFromObject(o);
      const d = b.distanceToPoint(c);
      if (d > 3.2) return;
      const ctr = b.getCenter(new THREE.Vector3());
      const to = ctr.clone().sub(c);
      const along = to.dot(dir);
      if (along < 0.05) return;
      out.push({ name: o.name || o.type, d: +d.toFixed(2), along: +along.toFixed(2), size: b.getSize(new THREE.Vector3()).toArray().map(v => +v.toFixed(2)) });
    });
    return out.sort((a, b) => a.d - b.d).slice(0, 25);
  };
  // diagnostic: the flat saturated rectangles that keep appearing in frames. Anything whose material
  // colour is a strong, bright hue is listed with where it sits.
  window.__satin = () => {
    const out = [];
    scene.traverse((o) => {
      if (!o.isMesh || !o.material || !o.material.color) return;
      const c = o.material.color; const hsl = {}; c.getHSL(hsl);
      if (hsl.s < 0.45 || hsl.l < 0.18 || hsl.l > 0.85) return;
      const p = o.getWorldPosition(new THREE.Vector3());
      const b = new THREE.Box3().setFromObject(o); const sz = b.getSize(new THREE.Vector3());
      out.push({ hex: '#' + c.getHexString(), s: +hsl.s.toFixed(2), l: +hsl.l.toFixed(2), at: p.toArray().map(v => +v.toFixed(2)), size: sz.toArray().map(v => +v.toFixed(2)), vis: o.visible, mat: o.material.type });
    });
    return out.slice(0, 30);
  };
  window.__renderFrame = (t) => {
    update(t);
    // the mundu is cloth, deformed from the hips and thighs once the clips have written the
    // skeleton for this frame; without this it is a rigid tube standing off the floor
    if (window.__cloth) { for (const f of window.__cloth) { try { f(); } catch (e) { errors.push('cloth: ' + e.message); } } }
    if (Q.get('noenv') === '1') { scene.environment = null; }
    if (Q.get('expo')) renderer.toneMappingExposure = +Q.get('expo');
    // head lift LAST, after every clip and pose pass has written the skeleton this frame
    const lift = +(Q.get('hl') ?? S.headLift ?? 0);
    if (lift) {
      const sg = +(Q.get('hlsign') ?? 1);
      for (const c of cast) {
        if (!c.bones) continue;
        if (c.bones.Head) c.bones.Head.rotation.x += sg * lift;
        if (c.bones.Neck) c.bones.Neck.rotation.x += sg * lift * 0.45;
        if (c.bones.Spine2) c.bones.Spine2.rotation.x += sg * lift * 0.18;
        if (c.bones.Spine1) c.bones.Spine1.rotation.x += sg * lift * 0.1;
      }
      window.__liftDbg = { lift, sg, headX: cast[0] && cast[0].bones.Head ? +cast[0].bones.Head.rotation.x.toFixed(3) : null,
        hasHead: !!(cast[0] && cast[0].bones.Head), n: cast.length };
    }
    // measure the facing AFTER the clips have written the skeleton: the setup-time number is taken
    // before the mixer has run and says nothing about what is on screen
    const c0 = cast[0];
    if (c0 && c0.bones && c0.bones.Head) {
      const b = c0.bones.Head;
      const q = new THREE.Quaternion(); b.getWorldQuaternion(q);
      const f = new THREE.Vector3(0, 0, 1).applyQuaternion(q).normalize();
      const p2 = b.getWorldPosition(new THREE.Vector3());
      const to = new THREE.Vector3().subVectors(camMid, p2).normalize();
      window.__faceDotNow = +f.dot(to).toFixed(2);
    }
    // dump what the render is actually about to use: twice now a value was set and the frame did not see it
    {
      const lights = [];
      scene.traverse((o) => { if (o.isLight) lights.push({ t: o.type, i: +(+o.intensity).toFixed(3), vis: o.visible }); });
      window.__lightDump = { env: !!scene.environment, envInt: scene.environmentIntensity ?? null, exposure: renderer.toneMappingExposure, lights };
    }
    composer.render(0.016);
    return true;
  };
  window.__shot = { n, scene, camera, cast, props, world, renderer, S };
  if (!window.THREE) window.THREE = THREE;
}
