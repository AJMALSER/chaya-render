import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function rng(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const ROAD = {
  x: (z) => 1.4 * Math.sin(z * 0.017) + 0.5 * Math.sin(z * 0.052 + 1.1),
  width: 5.0
};

export function terrainHeight(x, z) {
  const rx = ROAD.x(z);
  const d = Math.abs(x - rx);
  let h =
    0.62 * Math.sin(x * 0.045 + 0.7) * Math.cos(z * 0.035) +
    0.30 * Math.sin(z * 0.09 + 1.1) * Math.cos(x * 0.061 + 2.0) +
    0.16 * Math.sin(x * 0.21) * Math.sin(z * 0.17);
  const flat = Math.exp(-Math.pow(d / 8.0, 2));
  h = h * (1 - flat) - 0.04 * flat;
  const far = Math.max(0, -z - 95);
  h += Math.min(9.0, far * 0.12);
  return h;
}

// ------------------------------------------------------------------- sky ----
function makeSky() {
  const geo = new THREE.SphereGeometry(700, 32, 24);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTop: { value: new THREE.Color('#6a7b85') },
      uMid: { value: new THREE.Color('#9dabb1') },
      uHorizon: { value: new THREE.Color('#cdd2cc') },
      uGlow: { value: new THREE.Color('#e8e2d2') }
    },
    vertexShader: `
      varying vec3 vDir;
      void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }
    `,
    fragmentShader: `
      uniform vec3 uTop, uMid, uHorizon, uGlow;
      varying vec3 vDir;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vnoise(vec2 p){
        vec2 i = floor(p), f = fract(p);
        vec2 u = f*f*(3.0-2.0*f);
        return mix(mix(hash(i), hash(i+vec2(1,0)), u.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), u.x), u.y);
      }
      float fbm(vec2 p){
        float v = 0.0, a = 0.5;
        for (int i = 0; i < 5; i++){ v += a*vnoise(p); p *= 2.03; a *= 0.5; }
        return v;
      }
      void main(){
        float y = clamp(vDir.y*0.5+0.5, 0.0, 1.0);
        vec3 c = mix(uHorizon, uMid, smoothstep(0.5, 0.60, y));
        c = mix(c, uTop, smoothstep(0.58, 0.9, y));
        float glow = pow(max(0.0, dot(normalize(vec3(vDir.x, 0.0, vDir.z)), normalize(vec3(-0.30, 0.0, -0.95)))), 2.5);
        glow *= smoothstep(0.60, 0.47, y) * smoothstep(0.30, 0.46, y);
        c += uGlow * glow * 0.55;
        vec2 cp = vec2(atan(vDir.z, vDir.x) * 1.6, vDir.y * 4.2);
        float n = fbm(cp * 1.35 + vec2(3.1, 1.7));
        float n2 = fbm(cp * 3.1 + vec2(8.4, 2.2));
        float cl = smoothstep(0.38, 0.78, n * 0.75 + n2 * 0.35);
        float band = smoothstep(0.02, 0.34, vDir.y);
        vec3 cloudDark = vec3(0.28, 0.32, 0.35);
        vec3 cloudLight = vec3(0.80, 0.82, 0.81);
        vec3 cloud = mix(cloudDark, cloudLight, smoothstep(0.35, 0.85, n2));
        c = mix(c, cloud, cl * band * 1.0);
        gl_FragColor = vec4(c, 1.0);
      }
    `
  });
  return new THREE.Mesh(geo, mat);
}

// ------------------------------------------------------------------ palms ---
function trunkGeometry(height, lean, seed) {
  const pts = [];
  const segs = 10;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    pts.push(new THREE.Vector3(
      lean.x * Math.pow(t, 1.7) + Math.sin(t * 3 + seed) * 0.14,
      height * t,
      lean.z * Math.pow(t, 1.7) + Math.cos(t * 2.4 + seed) * 0.14
    ));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const radial = 8;
  const geo = new THREE.TubeGeometry(curve, 16, 0.24, radial, false);
  const pos = geo.attributes.position;
  const rings = 17, per = radial + 1;
  for (let i = 0; i < rings; i++) {
    const t = i / (rings - 1);
    const s = 1.0 - 0.34 * t;
    const c = curve.getPointAt(Math.min(1, t));
    for (let j = 0; j < per; j++) {
      const idx = i * per + j;
      const x = pos.getX(idx), y = pos.getY(idx), z = pos.getZ(idx);
      pos.setXYZ(idx, c.x + (x - c.x) * s, y, c.z + (z - c.z) * s);
    }
  }
  geo.computeVertexNormals();
  return { geo, curve, top: curve.getPointAt(1) };
}

export function frondGeometry(len, width, droop, segs = 14) {
  const pos = [], uv = [], idx = [], nrm = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const x = t * len;
    const y = -droop * len * t * t;
    const w = width * (0.42 + 0.85 * Math.sin(Math.PI * Math.min(1, t * 1.1))) * (1 - 0.35 * t);
    for (let s = -1; s <= 1; s += 2) {
      pos.push(x, y, (s * w) / 2);
      uv.push(t, s > 0 ? 1 : 0);
      nrm.push(0, 1, 0);
    }
    if (i < segs) {
      const a = i * 2, b = i * 2 + 1, c = i * 2 + 2, d = i * 2 + 3;
      idx.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setIndex(idx);
  return g;
}

const PALM_TYPES = {};

function palmMaterials(T) {
  if (PALM_TYPES.frond) return PALM_TYPES;
  PALM_TYPES.frond = new THREE.MeshStandardMaterial({
    map: T.frondColor || T.frondAlpha, alphaMap: T.frondAlpha,
    alphaTest: 0.38, side: THREE.DoubleSide,
    color: 0x8b9c72, roughness: 0.72, metalness: 0.0, envMapIntensity: 0.85,
    emissive: 0x0a1206, emissiveIntensity: 1.0
  });
  PALM_TYPES.dead = new THREE.MeshStandardMaterial({
    map: T.frondColor || T.frondAlpha, alphaMap: T.frondAlpha,
    alphaTest: 0.38, side: THREE.DoubleSide,
    color: 0x8a7550, roughness: 0.9, emissive: 0x0a0806, emissiveIntensity: 1.0
  });
  PALM_TYPES.bark = new THREE.MeshStandardMaterial({
    map: T.barkColor, normalMap: T.barkNormal, normalScale: new THREE.Vector2(0.5, 0.5),
    color: 0xc3b6a2, roughness: 0.95, metalness: 0.0, envMapIntensity: 0.5
  });
  return PALM_TYPES;
}

function makePalm(T, seed, opts = {}) {
  const r = rng(seed);
  const M = palmMaterials(T);
  const height = opts.height || 9 + r() * 6;
  const lean = new THREE.Vector3((r() - 0.5) * 3.2, 0, (r() - 0.5) * 3.2);
  const { geo, top } = trunkGeometry(height, lean, seed);
  const trunk = new THREE.Mesh(geo, M.bark);
  trunk.castShadow = true; trunk.receiveShadow = true;

  const crown = new THREE.Group();
  crown.position.copy(top);
  const fronds = [];
  const live = [], dead = [];
  const n = 26;
  for (let i = 0; i < n; i++) {
    const len = 3.6 + r() * 2.4;
    const droop = 0.30 + r() * 0.40;
    const g = frondGeometry(len, 0.95 + r() * 0.45, droop);
    g.rotateY((i / n) * Math.PI * 2 + r() * 0.28);
    g.rotateZ(-0.10 + r() * 0.95);
    live.push(g);
  }
  for (let i = 0; i < 3; i++) {
    const g = frondGeometry(2.4 + r() * 0.8, 1.1, 0.45);
    g.rotateY(r() * 6.28);
    g.rotateZ(-0.9 + r() * 0.25);
    dead.push(g);
  }
  // one merged mesh per material: the crown sways as a whole instead of 26 draw calls
  const liveGeo = mergeGeometries(live, false);
  const deadGeo = mergeGeometries(dead, false);
  const liveMesh = new THREE.Mesh(liveGeo, M.frond);
  const deadMesh = new THREE.Mesh(deadGeo, M.dead);
  liveMesh.castShadow = true; deadMesh.castShadow = true;
  crown.add(liveMesh, deadMesh);
  // coconuts at the crown base
  const cocoMat = new THREE.MeshStandardMaterial({ color: 0x6b5a34, roughness: 0.85 });
  for (let i = 0; i < 4; i++) {
    const c = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 6), cocoMat);
    const a = (i / 4) * 6.28 + r();
    c.position.set(Math.cos(a) * 0.22, -0.12 - r() * 0.15, Math.sin(a) * 0.22);
    c.scale.y = 1.15;
    crown.add(c);
  }
  const group = new THREE.Group();
  group.add(trunk, crown);
  group.userData = { crown, fronds: [], phase: r() * 6.28, sway: 0.018 + r() * 0.022 };
  return group;
}


// Wet puddles: reflect the same sky gradient the camera sees, with fresnel.
function makePuddleMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      uTop: { value: new THREE.Color('#5d6f79') },
      uMid: { value: new THREE.Color('#9dabb1') },
      uHorizon: { value: new THREE.Color('#cdd2cc') },
      uGlow: { value: new THREE.Color('#f0ead8') },
      uFogColor: { value: new THREE.Color('#9fadb0') },
      uFogDensity: { value: 0.0058 },
      uMud: { value: new THREE.Color('#101210') },
      uOpacity: { value: 0.80 },
      uTime: { value: 0.0 },
      uShopPos: { value: new THREE.Vector3(0, 2.4, 0) }
    },
    vertexShader: `
      varying vec3 vWorld; varying vec3 vNormalW; varying float vDepth; varying vec2 vUv;
      void main(){
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vUv = uv;
        vec4 mv = viewMatrix * wp;
        vDepth = -mv.z;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform vec3 uTop, uMid, uHorizon, uGlow, uFogColor, uMud, uShopPos;
      uniform float uFogDensity, uOpacity, uTime;
      varying vec3 vWorld; varying vec3 vNormalW; varying float vDepth; varying vec2 vUv;
      vec3 sky(vec3 d){
        float y = clamp(d.y*0.5+0.5, 0.0, 1.0);
        vec3 c = mix(uHorizon, uMid, smoothstep(0.50, 0.60, y));
        c = mix(c, uTop, smoothstep(0.58, 0.90, y));
        float glow = pow(max(0.0, dot(normalize(vec3(d.x,0.0,d.z)), normalize(vec3(-0.30,0.0,-0.95)))), 2.5);
        glow *= smoothstep(0.60, 0.47, y) * smoothstep(0.30, 0.46, y);
        return c + uGlow*glow*0.65;
      }
      void main(){
        vec3 V = normalize(cameraPosition - vWorld);
        vec3 N = normalize(vNormalW);
        vec3 R = reflect(-V, N);
        // wind ripple: bends the reflection so it breaks into bands instead of a flat sheet
        vec2 rp = vWorld.xz * 2.2 + vec2(uTime * 0.55, uTime * 0.31);
        float w1 = sin(rp.x * 2.7 + sin(rp.y * 1.9) * 1.6);
        float w2 = sin(rp.y * 3.9 - sin(rp.x * 1.4) * 1.4);
        float w3 = sin((rp.x + rp.y) * 6.3 + uTime * 1.7);
        R.xz += vec2(w1 * 0.055 + w3 * 0.02, w2 * 0.055 - w3 * 0.02);
        R.y = abs(R.y);
        vec3 refl = sky(R);
        float fres = pow(1.0 - clamp(dot(V, N), 0.0, 1.0), 3.0);
        fres = mix(0.34, 1.0, fres);
        vec3 c = mix(uMud, refl * 1.02, fres * 0.96);
        // the shop's warm bulb smeared along the reflected ray
        vec3 toL = uShopPos - vWorld;
        float tl = max(dot(toL, R), 0.0);
        float dl = length(toL - R * tl);
        float warm = exp(-dl * dl * 0.055) * 0.85;
        warm *= smoothstep(0.0, 1.2, tl);
        c += vec3(1.0, 0.60, 0.26) * warm;
        float f = 1.0 - exp(-pow(uFogDensity*vDepth, 2.0));
        c = mix(c, uFogColor, f);
        vec2 pc = vUv - 0.5;
        float ang = atan(pc.y, pc.x);
        float rad = length(pc) * 2.0;
        float wob = 1.0 + 0.16 * sin(ang * 3.0 + 1.7) + 0.09 * sin(ang * 5.0 - 0.6) + 0.05 * sin(ang * 9.0 + 2.3);
        float edge = smoothstep(1.0, 0.55, rad / wob);
        vec3 shore = mix(uMud * 1.35, c, smoothstep(0.0, 0.35, 1.0 - rad / wob));
        gl_FragColor = vec4(shore, uOpacity * edge);
      }
    `
  });
}

// set from the light preset before the set is built: in daylight the shop's bulb is a dead fixture
// and the interior is lit by the sun through the open front, not by the lamp.
let DAYLIGHT = false;

// ------------------------------------------------------------------- shop ---
function makeShop(T, seed = 3) {
  const g = new THREE.Group();
  const r = rng(seed);
  const W = 7.6, D = 5.6, H = 3.0;

  const woodMat = new THREE.MeshStandardMaterial({ map: T.plankColor, normalMap: T.plankNormal || null, roughnessMap: T.plankRough || null, color: 0xa89583, roughness: 0.82, metalness: 0.0, envMapIntensity: 0.6 });
  const darkWood = new THREE.MeshStandardMaterial({ map: T.plankColor, color: 0x54473a, roughness: 0.88, metalness: 0.0, envMapIntensity: 0.45 });
  const roofMat = new THREE.MeshStandardMaterial({ map: T.corrugated, normalMap: T.corrugatedNormal || null, roughnessMap: T.corrugatedRough || null, color: 0x6d675f, roughness: 0.62, metalness: 0.38, envMapIntensity: 1.0 });

  // TWO FLOOR LINES AND A STEP. The inside floor is a slab whose top is 0.14; the veranda is its own
  // platform in front of it at 0.06, ten centimetres above the yard, and the slab's own front face is
  // the riser between them. Every character stands on one line or the other, so his feet land.
  // THE SHOP FLOOR IS NOT A MIRROR. A rough slab with metalness and a high environment reflection
  // read as polished stone: a reflective band across the bottom of the frame with the light lying on
  // it, in a village tea shop in the rain. It is packed earth and rough cement, so it takes the same
  // rough tone as the ground outside, with no metalness and almost no reflection.
  const slab = new THREE.Mesh(new THREE.BoxGeometry(W + 0.7, 0.24, D + 0.7), new THREE.MeshStandardMaterial({ color: 0x4a443b, roughness: 0.96, metalness: 0.0, envMapIntensity: 0.10 }));
  slab.position.set(0, 0.02, 0); slab.receiveShadow = true; slab.userData.shopFloor = true; g.add(slab);
  const VY = 0.06, VFRONT = 4.90, VBACK = D / 2 + 0.35;
  const veranda = new THREE.Mesh(new THREE.BoxGeometry(W + 1.7, 0.10, VFRONT - VBACK),
    new THREE.MeshStandardMaterial({ map: T.plankColor, normalMap: T.plankNormal || null, color: 0x6f5b45, roughness: 0.88, metalness: 0.0, envMapIntensity: 0.55 }));
  veranda.position.set(0, VY - 0.05, (VFRONT + VBACK) / 2);
  veranda.receiveShadow = true; veranda.castShadow = true; veranda.userData.veranda = true; g.add(veranda);
  // the front edge board of the veranda, so the platform has a face and not a cut
  const vEdge = new THREE.Mesh(new THREE.BoxGeometry(W + 1.7, 0.13, 0.06), darkWood);
  vEdge.position.set(0, VY - 0.055, VFRONT); vEdge.castShadow = true; g.add(vEdge);

  const back = new THREE.Mesh(new THREE.BoxGeometry(W, H, 0.16), woodMat);
  back.position.set(0, H / 2, -D / 2); back.castShadow = true; back.receiveShadow = true; g.add(back);
  for (const s of [-1, 1]) {
    const side = new THREE.Mesh(new THREE.BoxGeometry(0.16, H, D), woodMat);
    side.position.set((s * W) / 2, H / 2, 0); side.castShadow = true; side.receiveShadow = true; g.add(side);
  }
  const innerMat = new THREE.MeshStandardMaterial({
    map: T.plankColor, color: 0x5b4b3c, emissive: 0xffb070, emissiveIntensity: 0.035, roughness: 0.92
  });
  const inner = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.3, H - 0.35), innerMat);
  inner.position.set(0, H / 2 - 0.1, -D / 2 + 0.12); g.add(inner);
  // the shop has a ceiling. Without one the inside of the frame looked up into the underside of the
  // roof tiles, which read as an open box rather than a room.
  {
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, D),
      new THREE.MeshStandardMaterial({ map: T.plankColor, color: 0x6a5946, roughness: 0.94, metalness: 0.0, envMapIntensity: 0.25, side: THREE.DoubleSide }));
    ceil.rotation.x = Math.PI / 2;
    ceil.position.set(0, H - 0.04, 0);
    ceil.receiveShadow = true;
    g.add(ceil);
    // joists under it, so the ceiling is a built thing and not a lid
    for (let i = 0; i < 5; i++) {
      const j = new THREE.Mesh(new THREE.BoxGeometry(W - 0.1, 0.09, 0.09), darkWood);
      j.position.set(0, H - 0.10, -D / 2 + 0.6 + i * ((D - 1.2) / 4));
      j.castShadow = true; g.add(j);
    }
  }

  const shelf = new THREE.Mesh(new THREE.BoxGeometry(W - 1.6, 0.06, 0.28), darkWood);
  shelf.position.set(0, 1.62, -D / 2 + 0.34); shelf.castShadow = true; g.add(shelf);
  const jarMat = new THREE.MeshStandardMaterial({ color: 0xb9955f, roughness: 0.42, metalness: 0.0, envMapIntensity: 0.55, transparent: true, opacity: 0.80 });
  const labelMat = new THREE.MeshStandardMaterial({ color: 0xd8cba8, roughness: 0.92, metalness: 0.0, envMapIntensity: 0.25 });
  // the fills were five different browns seen through a transparent jar, and at a few metres the
  // colour noise aliased into a bright strip of bars along the shelf. One muted tone, and a jar that
  // is less see-through, so the shelf reads as tins rather than as a rainbow.
  const fillCols = [0x5b3a20, 0x5b3a20, 0x54351d, 0x5b3a20, 0x54351d];
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < 7; i++) {
      const hh = 0.17 + ((i + row) % 3) * 0.045;
      const jx = -2.35 + i * 0.78 + row * 0.18;
      const jy = row === 0 ? 1.652 : 1.337;   // the tin's foot on the board, not in the air above it
      const j = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.058, hh, 12, 1, true), jarMat);
      j.position.set(jx, jy + hh / 2, -D / 2 + 0.30);
      j.castShadow = true; g.add(j);
      const fill = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.052, hh * 0.62, 10),
        new THREE.MeshStandardMaterial({ color: fillCols[(i + row) % fillCols.length], roughness: 0.85 }));
      fill.position.set(jx, jy + hh * 0.33, -D / 2 + 0.30);
      g.add(fill);
      const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.012, 12),
        new THREE.MeshStandardMaterial({ color: 0x9aa0a6, roughness: 0.35, metalness: 0.9 }));
      lid.position.set(jx, jy + hh + 0.006, -D / 2 + 0.30);
      g.add(lid);
      // a paper label round the tin, with a darker band above it
      const label = new THREE.Mesh(new THREE.CylinderGeometry(0.0635, 0.0605, hh * 0.34, 12, 1, true), labelMat);
      label.position.set(jx, jy + hh * 0.40, -D / 2 + 0.30);
      g.add(label);
    }
  }
  // second shelf for the upper row
  const shelf2 = new THREE.Mesh(new THREE.BoxGeometry(W - 1.6, 0.05, 0.26), darkWood);
  shelf2.position.set(0, 1.31, -D / 2 + 0.30); shelf2.castShadow = true; g.add(shelf2);
  // a lit front edge on each board. In the dusk light the top of a shelf and the wall behind it are
  // the same value, so the board disappeared and the tins read as floating. The edge is the one
  // surface that catches the bulb, and it is what tells the eye there is a shelf there.
  {
    const edgeMat = new THREE.MeshStandardMaterial({ color: 0x8a6a45, roughness: 0.7, metalness: 0.0, envMapIntensity: 0.35 });
    const e1 = new THREE.Mesh(new THREE.BoxGeometry(W - 1.6, 0.022, 0.012), edgeMat);
    e1.position.set(0, 1.632, -D / 2 + 0.34 + 0.14); g.add(e1);
    const e2 = new THREE.Mesh(new THREE.BoxGeometry(W - 1.6, 0.02, 0.012), edgeMat);
    e2.position.set(0, 1.322, -D / 2 + 0.30 + 0.13); g.add(e2);
  }
  // a patched panel of plaster where the boards were repaired, and the dark gap where two have shrunk
  const plaster = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.05),
    new THREE.MeshStandardMaterial({ color: 0x8d8579, roughness: 0.98, metalness: 0.0, envMapIntensity: 0.25 }));
  plaster.position.set(-1.75, 1.92, -D / 2 + 0.014); g.add(plaster);
  const plasterEdge = new THREE.Mesh(new THREE.PlaneGeometry(1.19, 1.09),
    new THREE.MeshStandardMaterial({ color: 0x4a4238, roughness: 1.0, envMapIntensity: 0.15 }));
  plasterEdge.position.set(-1.75, 1.92, -D / 2 + 0.008); g.add(plasterEdge);
  const gap = new THREE.Mesh(new THREE.BoxGeometry(0.022, H * 0.55, 0.02),
    new THREE.MeshStandardMaterial({ color: 0x120d09, roughness: 1.0, metalness: 0.0, envMapIntensity: 0.0 }));
  gap.position.set(0.62, H * 0.42, -D / 2 + 0.016); g.add(gap);

  // (the old floating wall bulb is gone: the hanging bulb is the only source in the set now)

  for (const x of [-W / 2 + 0.25, W / 2 - 0.25]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.17, H, 0.17), darkWood);
    p.position.set(x, H / 2, D / 2 - 0.1); p.castShadow = true; g.add(p);
  }
  // the posts at the eave, standing on the veranda and carrying the front of the roof: without them
  // the overhang floated out over nothing and the front of the shop had no structure at all
  for (const x of [-W / 2 - 0.55, W / 2 + 0.55]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.16, H + 0.06, 0.16), darkWood);
    p.position.set(x, VY + (H + 0.06) / 2, VFRONT - 0.16); p.castShadow = true; p.receiveShadow = true; g.add(p);
  }
  // the beam that ties them to the roof line
  const eaveBeam = new THREE.Mesh(new THREE.BoxGeometry(W + 1.5, 0.15, 0.13), darkWood);
  eaveBeam.position.set(0, H - 0.02, VFRONT - 0.16); eaveBeam.castShadow = true; g.add(eaveBeam);

  // ---- Kerala tiled roof: steep clay-tile pitch, deep front overhang on posts
  const roofTile = new THREE.MeshStandardMaterial({
    map: T.roofColor || T.corrugated, normalMap: T.roofNormal || null,
    roughnessMap: T.roofRough || null, color: 0xb2705a, roughness: 0.86, metalness: 0.0,
    envMapIntensity: 0.9, side: THREE.DoubleSide
  });
  const eaveY = H - 0.08, slope = 0.44;
  const frontRun = D / 2 + 2.05, backRun = D / 2 + 0.75;
  const ridgeY = eaveY + frontRun * Math.tan(slope);
  for (const [s, run] of [[1, frontRun], [-1, backRun]]) {
    const len = run / Math.cos(slope);
    const p = new THREE.Mesh(new THREE.PlaneGeometry(W + 2.0, len), roofTile);
    p.rotation.x = -Math.PI / 2 + s * slope;
    p.position.set(0, eaveY + (run / 2) * Math.tan(slope), (s * run) / 2);
    p.castShadow = true; p.receiveShadow = true;
    g.add(p);
    // eave fascia
    const f = new THREE.Mesh(new THREE.BoxGeometry(W + 2.0, 0.13, 0.05), darkWood);
    f.position.set(0, eaveY - 0.02, s * run); f.castShadow = true; g.add(f);
  }
  const ridge = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, W + 2.0, 10, 1, false, 0, Math.PI), roofTile);
  ridge.rotation.z = Math.PI / 2; ridge.position.set(0, ridgeY + 0.03, 0);
  ridge.castShadow = true; g.add(ridge);

  // soffit: planked underside of the front overhang
  const soffit = new THREE.Mesh(new THREE.PlaneGeometry(W + 1.9, frontRun - D / 2 + 0.1),
    new THREE.MeshStandardMaterial({ map: T.plankColor, color: 0x9a7d5e, roughness: 0.9, metalness: 0.0, emissive: 0x2a1a0e, emissiveIntensity: 0.35, side: THREE.DoubleSide }));
  soffit.rotation.x = Math.PI / 2;
  soffit.position.set(0, eaveY - 0.12, (D / 2 + frontRun) / 2);
  soffit.receiveShadow = true;
  g.add(soffit);

  // veranda posts carrying the front eave
  const postMat = new THREE.MeshStandardMaterial({ map: T.plankColor, color: 0x7a5c42, roughness: 0.9, metalness: 0.0, envMapIntensity: 0.5 });
  for (const x of [-(W / 2 - 0.45), W / 2 - 0.45]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.15, eaveY, 0.15), postMat);
    p.position.set(x, eaveY / 2, frontRun - 0.16);
    p.castShadow = true; p.receiveShadow = true; g.add(p);
  }
  // cross beam under the eave
  const beam = new THREE.Mesh(new THREE.BoxGeometry(W + 1.9, 0.14, 0.12), postMat);
  beam.position.set(0, eaveY - 0.16, frontRun - 0.18); beam.castShadow = true; g.add(beam);

  // wet concrete step at the entrance
  const step = new THREE.Mesh(new THREE.BoxGeometry(W - 0.2, 0.14, 1.15),
    new THREE.MeshStandardMaterial({ color: 0x4a4741, roughness: 0.28, metalness: 0.05, envMapIntensity: 1.5 }));
  step.position.set(0, 0.06, D / 2 + 0.62); step.receiveShadow = true; g.add(step);

  // hanging snack packets along a wire under the eave
  const packetCols = [0xe8c33a, 0xd8452f, 0xe07f2c, 0x3f7fc4, 0xe0e0d2, 0x8dbb4a, 0xc23b7a];
  const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, W - 0.5, 4),
    new THREE.MeshStandardMaterial({ color: 0x2a2723, roughness: 0.9 }));
  wire.rotation.z = Math.PI / 2; wire.position.set(0, eaveY - 0.34, frontRun - 0.55); g.add(wire);
  // six packets, each a real little foil bag with thickness, hanging at their own heights. Sixteen
  // flat double-sided planes in seven bright colours read as sticky notes on the wall, which is
  // exactly what they looked like in every wide frame.
  for (let i = 0; i < 0; i++) {   // the row is out: on the wall they read as coloured cards, not as bags
    const col = new THREE.Color(packetCols[i % packetCols.length]).multiplyScalar(0.72);
    const pk = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.145, 0.028),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.62, metalness: 0.08, envMapIntensity: 0.7 }));
    const px = -W / 2 + 1.35 + i * ((W - 2.7) / 5);
    pk.position.set(px, eaveY - 0.44 - 0.10 - (i % 3) * 0.035, frontRun - 0.55 + (r() - 0.5) * 0.05);
    pk.rotation.y = (r() - 0.5) * 0.5;
    pk.rotation.z = (r() - 0.5) * 0.10;
    pk.castShadow = true;
    pk.userData.hangPacket = true;
    g.add(pk);
  }

  // blackboard with Malayalam prices, hung under the eave
  const boardG = new THREE.Group();
  const boardFace = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 0.78),
    new THREE.MeshStandardMaterial({ map: T.board, roughness: 0.72, metalness: 0.0, envMapIntensity: 0.8, userData: { keepMap: true } }));
  boardFace.position.z = 0.021; boardG.add(boardFace);
  const boardBack = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.85, 0.035),
    new THREE.MeshStandardMaterial({ map: T.plankColor, color: 0x5b4632, roughness: 0.85 }));
  boardG.add(boardBack);
  // the board hung far enough left that the frame cut it in half: a blackboard sliced by the edge
  // reads as a mistake. It is inboard by 0.6 m so it sits whole in the frame.
  boardG.position.set(-W / 2 + 3.05, eaveY - 1.14, frontRun - 0.50);
  boardG.rotation.y = 0.32;
  boardG.rotation.x = -0.06;
  boardG.traverse(o => { o.castShadow = true; });
  g.add(boardG);

  // open wooden shutters on the front face, either side of the serving opening
  const shutterMat = new THREE.MeshStandardMaterial({ map: T.plankColor, normalMap: T.plankNormal || null, color: 0x8d7154, roughness: 0.85, metalness: 0.0, envMapIntensity: 0.55 });
  // the shutters are folded back flat against the front wall, not swung across the opening. Standing
  // them across the front closed the shop: it was the shutters, not the roof, that kept the daylight
  // off the floor, and the street could not be seen out of it either.
  for (const sgn of [-1, 1]) {
    for (let k = 0; k < 2; k++) {
      const sh = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.45, 0.05), shutterMat);
      sh.position.set(sgn * (W / 2 - 0.05 - k * 0.10), 1.62, D / 2 - 0.30 - k * 0.07);
      sh.rotation.y = sgn * (1.42 + k * 0.06);
      sh.castShadow = true; sh.receiveShadow = true;
      g.add(sh);
    }
  }

  const counterMat = new THREE.MeshStandardMaterial({ map: T.plankColor, normalMap: T.plankNormal || null, color: 0x9c7b58, roughness: 0.78, metalness: 0.0, envMapIntensity: 0.7 });
  // COUNTER HEIGHT, ONCE, FOR THE WHOLE FILM. The floor is 0.14 and a 1.75 m man's hip sits 0.98
  // above his feet, so his hip is at 1.12 in world. The counter top was at 1.00, a hand's width low,
  // and the front face was built to that; the whole thing moves up so the top is at 1.14, which puts
  // it just above the hip where a tea shop counter belongs.
  const CTR_TOP = 1.14;
  const counter = new THREE.Mesh(new THREE.BoxGeometry(W - 1.4, CTR_TOP - 0.06 - 0.14, 0.7), counterMat);
  counter.position.set(0, 0.14 + (CTR_TOP - 0.06 - 0.14) / 2, -D / 2 + 1.5); counter.castShadow = true; counter.receiveShadow = true; g.add(counter);
  const counterTop = new THREE.Mesh(new THREE.BoxGeometry(W - 1.2, 0.06, 0.8),
    new THREE.MeshStandardMaterial({ map: T.plankColor, color: 0x6d5233, roughness: 0.62, metalness: 0.0, envMapIntensity: 0.7 }));
  counterTop.position.set(0, CTR_TOP - 0.03, -D / 2 + 1.5); counterTop.castShadow = true; counterTop.receiveShadow = true; g.add(counterTop);
  // THE FRONT OF THE COUNTER IS NOT A BLANK SLAB. From inside the shop at a man's height the front
  // board took the lower forty percent of shot 3 as one flat dark panel with nothing for the eye to
  // land on. A real tea shop counter is boarded up out of odd planks: vertical battens with a shadow
  // gap between them, the darker seams catching the light, and a kick board along the floor.
  {
    const cw = W - 1.4, frontZ = -D / 2 + 1.5 + 0.35;
    const battenMat = new THREE.MeshStandardMaterial({ map: T.plankColor, color: 0x6f563c, roughness: 0.86, metalness: 0, envMapIntensity: 0.45 });
    const gapMat = new THREE.MeshStandardMaterial({ color: 0x241a12, roughness: 0.95, metalness: 0 });
    const n = 7, span = cw - 0.5;
    for (let i = 0; i < n; i++) {
      const x = -span / 2 + (span * i) / (n - 1);
      const seam = new THREE.Mesh(new THREE.BoxGeometry(0.05, CTR_TOP - 0.10, 0.02), gapMat);
      seam.position.set(x, 0.14 + (CTR_TOP - 0.10) / 2, frontZ + 0.008); g.add(seam);
      const bat = new THREE.Mesh(new THREE.BoxGeometry(0.10, CTR_TOP - 0.12, 0.03), battenMat);
      bat.position.set(x + 0.075, 0.14 + (CTR_TOP - 0.12) / 2, frontZ + 0.015);
      bat.castShadow = true; bat.receiveShadow = true; g.add(bat);
    }
    // kick board, set back at the floor so the bottom of the frame has a line and a shadow in it
    const kick = new THREE.Mesh(new THREE.BoxGeometry(cw - 0.2, 0.10, 0.05), gapMat);
    kick.position.set(0, 0.17, frontZ + 0.03); kick.receiveShadow = true; g.add(kick);
  }

  // THE COUNTER'S FRONT FACE. It was a plain box seen side on, which read as a crate. Boards run
  // across the customer side, a rail caps them at the bottom and a worn lip caps them at the top.
  {
    const frontZ = -D / 2 + 1.5 + 0.36;
    const boardMat = new THREE.MeshStandardMaterial({ map: T.plankColor, normalMap: T.plankNormal || null, color: 0x8a6c4c, roughness: 0.86, metalness: 0.0, envMapIntensity: 0.5 });
    const fh = 1.05;   // the front boards run from the kick rail to just under the top
    for (let i = 0; i < 7; i++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.60, fh, 0.028), boardMat);
      b.position.set(-(W - 1.4) / 2 + 0.34 + i * 0.66, 0.14 + fh / 2, frontZ + 0.014);
      b.castShadow = true; b.receiveShadow = true; g.add(b);
    }
    const rail = new THREE.Mesh(new THREE.BoxGeometry(W - 1.4, 0.075, 0.05), darkWood);
    rail.position.set(0, 0.20, frontZ + 0.02); rail.castShadow = true; g.add(rail);
    const lip = new THREE.Mesh(new THREE.BoxGeometry(W - 1.4, 0.045, 0.055), darkWood);
    lip.position.set(0, CTR_TOP - 0.09, frontZ + 0.02); lip.castShadow = true; g.add(lip);
  }

  // the worn front edge of the counter: years of forearms and trays have taken the finish off
  const worn = new THREE.Mesh(new THREE.BoxGeometry(W - 1.2, 0.028, 0.07),
    new THREE.MeshStandardMaterial({ color: 0x6f573c, roughness: 0.95, metalness: 0.0, envMapIntensity: 0.3 }));
  worn.position.set(0, CTR_TOP + 0.002, -D / 2 + 1.5 + 0.365); worn.receiveShadow = true; g.add(worn);
  // rings where wet glasses have stood, so the top is not a clean slab
  const ringMat = new THREE.MeshStandardMaterial({ color: 0x5c4a33, roughness: 1.0, transparent: true, opacity: 0.5 });
  for (let i = 0; i < 7; i++) {
    const rr = 0.035 + (i % 3) * 0.014;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.0045, 6, 20), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(-1.55 + i * 0.52 + (r() - 0.5) * 0.2, 1.012, -D / 2 + 1.5 + (r() - 0.5) * 0.34);
    g.add(ring);
  }

  const bench = new THREE.Mesh(new THREE.BoxGeometry(W - 2.0, 0.09, 0.55), woodMat);
  bench.position.set(0, 0.60, D / 2 - 0.8); bench.castShadow = true; bench.receiveShadow = true; g.add(bench);
  // the legs were 0.45 m deep and stood at +-1.7, which put one of them directly behind a person's
  // hem: in the frame it read as a dark blob at their feet, not as a bench leg. Slimmer, and out at
  // the ends of the bench where a leg belongs.
  // the plank was carried on two legs 3.9 m apart, so from the side the middle of it had nothing
  // under it and the bench read as a floating board. A trestle pair in the middle, where a bench of
  // this length would have one.
  for (const x of [-1.95, -0.75, 0.75, 1.95]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.60, 0.28), darkWood);
    leg.position.set(x, 0.30, D / 2 - 0.8); leg.castShadow = true; g.add(leg);
  }

  const brass = new THREE.MeshStandardMaterial({ color: 0xa88040, roughness: 0.3, metalness: 0.88, envMapIntensity: 1.3 });
  const samovar = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.23, 0.44, 18), brass);
  body.position.y = 0.22; samovar.add(body);
  const top = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 10, 0, 6.28, 0, Math.PI / 2), brass);
  top.position.y = 0.44; samovar.add(top);
  const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.037, 0.28, 8), brass);
  spout.position.set(0.23, 0.31, 0); spout.rotation.z = -0.7; samovar.add(spout);
  // the brass samovar used to stand here, at the left edge of the counter. In the dusk framing it was
  // cropped by the frame and read as a stray metal bar hanging into shot, so it is out of the set.
  samovar.position.set(-1.1, 1.21, -D / 2 + 1.5);
  samovar.traverse(o => { o.castShadow = true; });
  samovar.visible = false;

  const steel = new THREE.MeshStandardMaterial({ color: 0xc2c5c9, roughness: 0.26, metalness: 0.96, envMapIntensity: 1.5 });
  for (let i = 0; i < 3; i++) {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.043, 0.037, 0.1, 12), steel);
    c.position.set(0.5 + i * 0.22, 1.26, -D / 2 + 1.5 + (r() - 0.5) * 0.25);
    c.castShadow = true; c.visible = false;   // loose tumblers at the frame edge: they read as stray metal
    g.add(c);
  }

  // ---- counter clutter: stack of plates, small kettle, tumblers
  const plateMat = new THREE.MeshStandardMaterial({ color: 0xd9d2c4, roughness: 0.35, metalness: 0.05, envMapIntensity: 1.1 });
  for (let i = 0; i < 5; i++) {
    const pl = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.10, 0.012, 16), plateMat);
    pl.position.set(1.55, 1.02 + i * 0.014, -D / 2 + 1.45);
    pl.castShadow = true; g.add(pl);
  }
  // ---- a glass of tea on the counter, still steaming: the warm thing the whole shot hangs on
  const teaGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.043, 0.037, 0.105, 14),
    new THREE.MeshStandardMaterial({ color: 0xd8cfc0, roughness: 0.28, metalness: 0.0, transparent: true, opacity: 0.72, envMapIntensity: 1.3 }));
  teaGlass.position.set(0.42, 1.03, -D / 2 + 1.28);
  g.add(teaGlass);
  const teaLiquid = new THREE.Mesh(new THREE.CylinderGeometry(0.040, 0.035, 0.062, 14),
    new THREE.MeshStandardMaterial({ color: 0x8a4a1c, roughness: 0.4, metalness: 0.0, emissive: 0x2a1204, emissiveIntensity: 0.6 }));
  teaLiquid.position.set(0.42, 1.005, -D / 2 + 1.28);
  g.add(teaLiquid);
  const steamG = new THREE.Group();
  steamG.name = 'steamPuffs';
  for (let i = 0; i < 10; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: T.blob, color: 0xfff3e2, transparent: true, opacity: 0.0, depthWrite: false, blending: THREE.NormalBlending, fog: true
    }));
    const y0 = 1.09 + i * 0.028;
    sp.userData.y0 = y0; sp.userData.s0 = 0.05 + i * 0.012; sp.userData.ph = i / 10;
    sp.position.set(0.42 + (r() - 0.5) * 0.03, y0, -D / 2 + 1.28 + (r() - 0.5) * 0.02);
    sp.scale.setScalar(sp.userData.s0);
    steamG.add(sp);
  }
  g.add(steamG);

  const kettle = new THREE.Group();
  const kb = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.115, 0.16, 14), steel);
  kb.position.y = 0.08; kettle.add(kb);
  const klid = new THREE.Mesh(new THREE.SphereGeometry(0.10, 12, 6, 0, 6.28, 0, Math.PI / 2), steel);
  klid.position.y = 0.16; kettle.add(klid);
  const kspout = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.16, 6), steel);
  kspout.position.set(0.12, 0.12, 0); kspout.rotation.z = -0.9; kettle.add(kspout);
  kettle.position.set(0.75, 1.01, -D / 2 + 1.55);
  kettle.traverse(o => { o.castShadow = true; });
  kettle.visible = false;   // the steel kettle on the counter read as a bare metal sphere in frame
  g.add(kettle);

  // ---- the window: the rain is running down it, and the wet street beyond is the only cool light
  {
    const wg = new THREE.Group();
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.02, 0.56),
      new THREE.MeshBasicMaterial({ color: 0x101c26 }));
    wg.add(glass);
    const wetStreet = new THREE.Mesh(new THREE.PlaneGeometry(1.02, 0.56),
      new THREE.MeshBasicMaterial({ color: 0x2b4a5e, transparent: true, opacity: 0.55, depthWrite: false }));
    wetStreet.position.z = 0.002; wg.add(wetStreet);
    const streakMat = new THREE.MeshBasicMaterial({ color: 0xbfd8e6, transparent: true, opacity: 0.34, depthWrite: false });
    const streakMat2 = new THREE.MeshBasicMaterial({ color: 0xe6f2fa, transparent: true, opacity: 0.55, depthWrite: false });
    for (let i = 0; i < 26; i++) {
      const hh = 0.05 + r() * 0.34;
      const st = new THREE.Mesh(new THREE.PlaneGeometry(0.0035 + r() * 0.006, hh), i % 4 ? streakMat : streakMat2);
      st.position.set(-0.48 + r() * 0.96, -0.26 + r() * (0.56 - hh) + hh / 2 - 0.02, 0.006);
      wg.add(st);
    }
    const fr = new THREE.MeshStandardMaterial({ color: 0x2c2218, roughness: 0.9, metalness: 0.0, envMapIntensity: 0.3 });
    for (const [bw, bh, bx, by] of [[1.10, 0.05, 0, 0.305], [1.10, 0.05, 0, -0.305], [0.05, 0.66, -0.525, 0], [0.05, 0.66, 0.525, 0], [0.035, 0.56, 0, 0]]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.04), fr);
      bar.position.set(bx, by, 0.01); wg.add(bar);
    }
    const sill = new THREE.Mesh(new THREE.BoxGeometry(1.20, 0.05, 0.12), fr);
    sill.position.set(0, -0.345, 0.05); wg.add(sill);
    wg.position.set(-2.95, 2.02, -D / 2 + 0.014);
    wg.scale.setScalar(1.12);
    g.add(wg);
  }

  // ---- wall calendar on the back wall
  const cal = new THREE.Mesh(new THREE.PlaneGeometry(0.30, 0.45),
    new THREE.MeshStandardMaterial({ map: T.calendar, roughness: 0.85, metalness: 0.0, envMapIntensity: 0.5, userData: { keepMap: true } }));
  cal.position.set(1.9, 2.16, -D / 2 + 0.10);
  g.add(cal);

  // ---- snack shelf on the right wall: rows of small packets
  const snackCols = [0xe2b93a, 0xc8402f, 0x3f7fc4, 0x8dbb4a, 0xe07f2c, 0xd9d2c4];
  const shelfR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 2.2), darkWood);
  shelfR.position.set(W / 2 - 0.22, 1.35, -0.4); g.add(shelfR);
  for (let i = 0; i < 14; i++) {
    const pk = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.15, 0.13),
      new THREE.MeshStandardMaterial({ color: snackCols[i % snackCols.length], roughness: 0.6, metalness: 0.1, envMapIntensity: 1.0 }));
    pk.position.set(W / 2 - 0.24, 1.42, -1.4 + i * 0.145);
    pk.rotation.y = (r() - 0.5) * 0.2;
    pk.castShadow = true; g.add(pk);
  }

  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.021, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffe6c4 }));
  bulb.position.set(-0.55, H - 1.08, -D / 2 + 1.35);
  g.add(bulb);
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.4, 4), darkWood);
  const fitting = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.030, 0.045, 12),
    new THREE.MeshStandardMaterial({ color: 0x8a6a3a, roughness: 0.42, metalness: 0.85, envMapIntensity: 1.0 }));
  fitting.position.set(bulb.position.x, bulb.position.y + 0.048, bulb.position.z); g.add(fitting);
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.095, 0.075, 16, 1, true),
    new THREE.MeshStandardMaterial({ color: 0x2f4a3a, roughness: 0.55, metalness: 0.25, side: THREE.DoubleSide, envMapIntensity: 0.6 }));
  shade.position.set(bulb.position.x, bulb.position.y + 0.088, bulb.position.z); g.add(shade);
  cord.geometry.dispose(); cord.geometry = new THREE.CylinderGeometry(0.006, 0.006, 1.08, 4);
  cord.position.set(-0.55, H - 0.54, -D / 2 + 1.35); g.add(cord);

  const lampLight = new THREE.PointLight(0xffb063, 5.0, 3.4, 2.2);
  lampLight.position.set(-0.55, H - 1.16, -D / 2 + 1.35);
  g.add(lampLight);

  const innerLight = new THREE.PointLight(0xffb070, 0.42, 6, 2.0);
  innerLight.position.set(0, 2.2, -D / 2 + 1.6);
  g.add(innerLight);


  // in daylight the bulb is off: the glass stays in its shade as a dead fixture, and the halo, the
  // hot core and the wet-floor smear that were built to sell a dusk source all go
  if (DAYLIGHT) { bulb.visible = false; }
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: T.blob, color: 0xffb877, transparent: true, opacity: 0.55, depthWrite: false,
    blending: THREE.AdditiveBlending, fog: false
  }));
  glow.position.copy(bulb.position);
  glow.scale.set(0.62, 0.62, 1);
  glow.material.opacity = 0.38;
  g.add(glow);
  // a small bright core inside the halo, so the source itself reads as hot
  const core = new THREE.Sprite(new THREE.SpriteMaterial({
    map: T.blob, color: 0xfff0d2, transparent: true, opacity: 0.95, depthWrite: false,
    blending: THREE.AdditiveBlending, fog: false
  }));
  core.position.copy(bulb.position);
  core.scale.set(0.26, 0.26, 1);
  g.add(core);
  // the warm pool the bulb throws on the boards behind and around it
  const pool = new THREE.SpotLight(0xffb877, 0.0, 6.5, 0.72, 0.9, 1.7);
  pool.position.copy(bulb.position);
  pool.target.position.set(bulb.position.x + 0.15, 1.0, -D / 2 + 1.2);
  g.add(pool); g.add(pool.target);
  // a wet floor: the bulb smeared down the damp boards under it
  const sheen = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 2.6),
    new THREE.MeshBasicMaterial({ map: T.blob, color: 0xffb877, transparent: true, opacity: 0.30,
      depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  sheen.rotation.x = -Math.PI / 2;
  sheen.position.set(bulb.position.x + 0.1, 0.03, -D / 2 + 1.9);
  sheen.material.opacity = 0.22;
  g.add(sheen);
  // the bulb's smear on the wet boards belongs to the dusk shots; in daylight it is a pool of light
  // lying on dry ground with nothing casting it
  if (DAYLIGHT) sheen.visible = false;

  const windowFill = new THREE.PointLight(0x6f9ecb, 4.6, 5.2, 2.0);
  windowFill.position.set(-1.5, 2.0, -D / 2 + 0.55);
  g.add(windowFill);
  const _q = new URLSearchParams(location.search);
  if (_q.get('nolamp') === '1') window.__noLamp = true;
  if (_q.get('nopool') === '1') pool.intensity = 0;
  if (_q.get('noinner') === '1') innerMat.emissiveIntensity = 0;
  if (_q.get('nowinfill') === '1') windowFill.intensity = 0;
  if (_q.get('noinnerlight') === '1') innerLight.intensity = 0;
  const doorwayRim = new THREE.PointLight(0x8fb4d8, 5.0, 7.0, 2.0);
  doorwayRim.position.set(1.5, 1.85, D / 2 - 0.5);
  g.add(doorwayRim);
  // the two fills were built to fake a dusk bounce. In daylight they are what made the pendant's
  // underside read as a lit bulb and put a hot patch on the back wall, so they come down with the lamp.
  if (DAYLIGHT) {
    glow.visible = false; core.visible = false; sheen.visible = false;
    pool.intensity = 0; lampLight.intensity = 0.0;
    windowFill.intensity = 1.1; doorwayRim.intensity = 1.3;
    // the bulb is off, but the inside of the shade still caught the daylight key and read as a lit
    // lamp in a day shot. A dead fixture has a dark underside, so the shade goes dark with the bulb.
    shade.material.color.set(0x1c2a20);
    shade.material.envMapIntensity = 0.12;
  }
  g.userData = { bulb, lampLight, innerLight, glow, steam: steamG, windowFill, doorwayRim };
  return g;
}

// ----------------------------------------------------------------- houses ---
function makeHouse(T, seed) {
  const r = rng(seed);
  const g = new THREE.Group();
  const w = 5.5 + r() * 3, d = 4.5 + r() * 2.5, h = 2.5 + r() * 0.9;
  const wallMat = new THREE.MeshStandardMaterial({
    map: T.plankColor, color: new THREE.Color().setHSL(0.09, 0.12, 0.34 + r() * 0.14),
    roughness: 0.95, metalness: 0.0, envMapIntensity: 0.35
  });
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
  body.position.y = h / 2; body.castShadow = true; body.receiveShadow = true; g.add(body);
  const roofMat = new THREE.MeshStandardMaterial({ color: new THREE.Color().setHSL(0.030, 0.26, 0.15 + r() * 0.07), roughness: 0.75, metalness: 0.05, envMapIntensity: 0.8 });
  for (const s of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w + 1.0, d * 0.66), roofMat);
    p.rotation.x = -Math.PI / 2 + s * 0.44;
    p.position.set(0, h + 0.52, s * d * 0.25);
    p.castShadow = true; p.receiveShadow = true;
    g.add(p);
  }
  const door = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 1.95), new THREE.MeshStandardMaterial({ color: 0x241d16, roughness: 0.9 }));
  door.position.set(-w * 0.2, 0.98, d / 2 + 0.012); g.add(door);
  if (r() > 0.4) {
    const win = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.5), new THREE.MeshStandardMaterial({ color: 0xffc98a, emissive: 0xffa54e, emissiveIntensity: 0.65 }));
    win.position.set(w * 0.25, h * 0.62, d / 2 + 0.012); g.add(win);
  }
  return g;
}

// ------------------------------------------------------------------- rain ---
function makeRain(seed, count, box, opts = {}) {
  const r = rng(seed);
  const base = new THREE.PlaneGeometry(1, 1);
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = base.index;
  geo.attributes.position = base.attributes.position;
  geo.attributes.uv = base.attributes.uv;
  const off = new Float32Array(count * 3), spd = new Float32Array(count), seedA = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    off[i * 3] = r() * box.x;
    off[i * 3 + 1] = r() * box.y;
    off[i * 3 + 2] = r() * box.z;
    spd[i] = (opts.speed || 14) * (0.72 + r() * 0.6);
    seedA[i] = r();
  }
  geo.setAttribute('aOffset', new THREE.InstancedBufferAttribute(off, 3));
  geo.setAttribute('aSpeed', new THREE.InstancedBufferAttribute(spd, 1));
  geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seedA, 1));
  geo.instanceCount = count;
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4);

  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false,
    uniforms: {
      uTime: { value: 0 }, uCam: { value: new THREE.Vector3() },
      uBox: { value: box }, uWidth: { value: opts.width || 0.012 },
      uLen: { value: opts.len || 0.55 }, uOpacity: { value: opts.opacity ?? 0.3 },
      uColor: { value: new THREE.Color(opts.color || '#dbe6ec') },
      uFadeNear: { value: opts.fadeNear ?? 2.0 }, uFadeFar: { value: opts.fadeFar ?? 120.0 },
      // the shop has a roof. Rain that keeps falling inside it is the one thing in the frame that
      // cannot be true, and a single streak drifting through the shelves reads as a scratch on the
      // lens. This cylinder is the shop's interior, and rain is faded out inside it.
      uDryC: { value: new THREE.Vector3(...(opts.dryC || [0, 0, 0])) }, uDryR: { value: opts.dryR || 0 }
    },
    vertexShader: `
      attribute vec3 aOffset; attribute float aSpeed; attribute float aSeed;
      uniform float uTime; uniform vec3 uCam; uniform vec3 uBox;
      uniform float uWidth, uLen, uFadeNear, uFadeFar;
      uniform vec3 uDryC; uniform float uDryR;
      varying float vA; varying float vSeed;
      void main(){
        float fall = mod(aOffset.y - uTime*aSpeed, uBox.y);
        vec3 world = vec3(
          uCam.x + mod(aOffset.x + uTime*1.4 + aSeed*7.0, uBox.x) - uBox.x*0.5,
          uCam.y + fall - uBox.y*0.55,
          uCam.z + mod(aOffset.z, uBox.z) - uBox.z*0.5
        );
        vec4 mv = viewMatrix * vec4(world, 1.0);
        float dist = -mv.z;
        float grow = 1.0 + dist*0.014;
        mv.xy += vec2((uv.x-0.5)*uWidth*grow, (uv.y-0.5)*uLen*grow);
        mv.x += mv.y*0.05;
        vA = smoothstep(0.0, 0.25, fall/uBox.y) * smoothstep(1.0, 0.75, fall/uBox.y)
           * smoothstep(uFadeFar, uFadeFar*0.35, dist) * smoothstep(uFadeNear, uFadeNear*2.5, dist);
        if (uDryR > 0.0) {
          vec3 dh = world - uDryC;
          float inCyl = (1.0 - smoothstep(uDryR * 0.88, uDryR, length(dh.xz)))
                      * (1.0 - smoothstep(1.45, 1.95, abs(dh.y)));
          vA *= (1.0 - inCyl);
        }
        vSeed = aSeed;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor; uniform float uOpacity; varying float vA; varying float vSeed;
      void main(){
        gl_FragColor = vec4(uColor, vA*uOpacity*(0.55+0.45*vSeed));
      }
    `
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  return mesh;
}

function makeSplashes(seed, count, radius, center) {
  const r = rng(seed);
  const base = new THREE.PlaneGeometry(1, 1);
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = base.index;
  geo.attributes.position = base.attributes.position;
  geo.attributes.uv = base.attributes.uv;
  const off = new Float32Array(count * 3), ph = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * radius;
    off[i * 3] = Math.cos(a) * d;
    off[i * 3 + 1] = 0;
    off[i * 3 + 2] = Math.sin(a) * d;
    ph[i] = r();
  }
  geo.setAttribute('aOffset', new THREE.InstancedBufferAttribute(off, 3));
  geo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(ph, 1));
  geo.instanceCount = count;
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false,
    uniforms: { uTime: { value: 0 }, uTex: { value: null } },
    vertexShader: `
      attribute vec3 aOffset; attribute float aPhase;
      uniform float uTime;
      varying vec2 vUv; varying float vA;
      void main(){
        float t = fract(uTime*0.85 + aPhase);
        float s = mix(0.10, 0.55, t);
        vec4 mv = viewMatrix * vec4(aOffset + vec3(${center.x.toFixed(3)}, ${center.y.toFixed(3)}, ${center.z.toFixed(3)}), 1.0);
        mv.xy += vec2((uv.x-0.5)*s*2.0, (uv.y-0.5)*s*0.9);
        vUv = uv;
        float dist = -mv.z;
        vA = (1.0-t)*(1.0-t) * smoothstep(26.0, 6.0, dist) * smoothstep(1.5, 4.0, dist);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform sampler2D uTex; varying vec2 vUv; varying float vA;
      void main(){
        float a = texture2D(uTex, vUv).a * vA * 0.6;
        gl_FragColor = vec4(vec3(0.88,0.92,0.95), a);
      }
    `
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  return mesh;
}

// ------------------------------------------------------------------ world ---
export function buildWorld(scene, T, renderer, opts = {}) {
  const r = rng(2026);
  const stats = {};

  const sky = makeSky();
  scene.add(sky);

  // image-based light from the same sky the camera sees
  const pmrem = new THREE.PMREMGenerator(renderer);
  const eq = T.skyEquirect.clone();
  eq.mapping = THREE.EquirectangularReflectionMapping;
  eq.colorSpace = THREE.SRGBColorSpace;
  eq.needsUpdate = true;
  const envRT = pmrem.fromEquirectangular(eq);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 1.0;

  const FOG = opts.fog || { color: '#9fadb0', density: 0.0058 };
  scene.fog = new THREE.FogExp2(new THREE.Color(FOG.color), FOG.density);

  // ---- lighting
  scene.add(new THREE.HemisphereLight(0xc8d5da, 0x333a26, opts.hemi ?? 0.95));
  const SUN = opts.sun || {};
  const sun = new THREE.DirectionalLight(SUN.color || 0xe2e8ea, SUN.intensity ?? 1.65);
  sun.position.set(...(SUN.pos || [-46, 62, -18]));
  sun.castShadow = true;
  const SM = opts.shadowMap || 1536;
  sun.shadow.mapSize.set(SM, SM);
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 260;
  const S = 46;
  sun.shadow.camera.left = -S; sun.shadow.camera.right = S;
  sun.shadow.camera.top = S; sun.shadow.camera.bottom = -S;
  sun.shadow.bias = -0.0018;
  sun.shadow.normalBias = 0.35;
  sun.shadow.radius = opts.shadowRadius ?? 6;
  sun.shadow.blurSamples = opts.shadowBlurSamples ?? 16;
  sun.target.position.set(-4, 0, -18);
  scene.add(sun, sun.target);
  const rim = new THREE.DirectionalLight(0x9fb6c4, 0.5);
  rim.position.set(34, 20, 46);
  scene.add(rim);
  // a bulb alone flattens a face. A cool fill from the doorway side and a rain-coloured rim
  // from the open front give the head a second edge without touching the warm key.
  const fill = new THREE.DirectionalLight(0xa8c2d8, opts.fill ?? 0.62);
  fill.position.set(-26, 12, 34);
  scene.add(fill);
  const rainRim = new THREE.DirectionalLight(0xcfdae2, opts.rainRim ?? 0.85);
  rainRim.position.set(12, 9, 44);
  scene.add(rainRim);

  // ---- ground
  const gSize = 560, gSeg = 150;
  const gGeo = new THREE.PlaneGeometry(gSize, gSize, gSeg, gSeg);
  gGeo.rotateX(-Math.PI / 2);
  const gp = gGeo.attributes.position;
  for (let i = 0; i < gp.count; i++) {
    const x = gp.getX(i), z = gp.getZ(i) - 50;
    gp.setXYZ(i, x, terrainHeight(x, z), z);
  }
  gGeo.computeVertexNormals();
  const groundMat = new THREE.MeshStandardMaterial({
    map: T.groundColor, roughnessMap: T.groundRough, normalMap: T.groundNormal,
    normalScale: new THREE.Vector2(0.35, 0.35),
    color: opts.groundColor ?? 0x4d4335, roughness: 0.92, metalness: 0.04, envMapIntensity: 0.55
  });
  const ground = new THREE.Mesh(gGeo, groundMat);
  ground.receiveShadow = false;
  scene.add(ground);

  // ---- road ribbon (wet, with wheel ruts)
  const roadGeo = (() => {
    const pos = [], uv = [], idx = [];
    const halfW = ROAD.width / 2;
    let i = 0;
    for (let z = 80; z >= -180; z -= 2, i++) {
      const cx = ROAD.x(z);
      const dx = (ROAD.x(z - 0.5) - ROAD.x(z + 0.5));
      const nx = 1 / Math.hypot(dx, 0.5);
      const y = terrainHeight(cx, z) + 0.02;
      pos.push(cx - halfW * nx, y, z + halfW * dx, cx + halfW * nx, y, z - halfW * dx);
      uv.push(0, i * 0.12, 1, i * 0.12);
      if (i > 0) {
        const a = (i - 1) * 2, b = a + 1, c = i * 2, d = c + 1;
        idx.push(a, c, b, b, c, d);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  })();
  const roadMap = T.groundColor.clone();
  roadMap.repeat.set(1.6, 1); roadMap.needsUpdate = true;
  const roadRough = T.groundRough.clone();
  roadRough.repeat.set(1.6, 1); roadRough.needsUpdate = true;
  const roadMat = new THREE.MeshStandardMaterial({
    map: roadMap, roughnessMap: roadRough, normalMap: T.groundNormal,
    normalScale: new THREE.Vector2(0.30, 0.30),
    color: 0x8f8268, roughness: 1.0, metalness: 0.06, envMapIntensity: 1.2, userData: { road: true }
  });
  const road = new THREE.Mesh(roadGeo, roadMat);
  road.receiveShadow = false;
  scene.add(road);

  // ---- lane dashes: in the cartoon register the road reads as flat blue-grey with white dashes
  const dashMat = new THREE.MeshStandardMaterial({ color: 0xf2f5f2, roughness: 0.8, metalness: 0, emissive: 0x222222, emissiveIntensity: 0.05, userData: { keepMap: true } });
  const dashes = [];
  // the lane dashes stop short of the shop: one of them used to land on the yard by the post and read
  // as a white strip lying on the ground
  for (let z = -70; window.__dashes !== false && z <= 70; z += 7) {
    if (Math.hypot(ROAD.x(z) - (-7.42), z - (-15.5)) < 13) continue;
    const d = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 2.6), dashMat);
    d.rotation.x = -Math.PI / 2;
    d.position.set(ROAD.x(z), terrainHeight(ROAD.x(z), z) + 0.02, z);
    scene.add(d);
    dashes.push(d);
  }

  // ---- puddles (mirror the sky)
  const puddleMat = makePuddleMaterial();
  const puddles = [];
  const puddleSpots = [
    [0.3, 14, 3.2, 1.9], [-1.1, 2, 3.8, 2.2], [1.3, -8, 2.6, 1.5],
    [-0.5, -18, 4.0, 2.3], [1.5, -30, 3.2, 1.8], [-1.3, -44, 3.4, 2.0],
    [0.7, 26, 2.8, 1.6], [-2.4, 38, 2.4, 1.4], [0.2, -6, 1.6, 1.0]
  ];
  for (const [dx, z, rx, rz] of puddleSpots) {
    const geo = new THREE.CircleGeometry(1, 28);
    geo.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(geo, puddleMat);
    m.scale.set(rx, 1, rz);
    m.position.set(ROAD.x(z) + dx, terrainHeight(ROAD.x(z), z) + 0.035, z);
    scene.add(m);
    puddles.push(m);
  }


  // ---- contact shadows
  const shadowTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(0,0,0,0.85)');
    g.addColorStop(0.55, 'rgba(0,0,0,0.35)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const contactMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.55, depthWrite: false, color: 0x000000 });
  function contactShadow(x, z, radius) {
    const g = new THREE.PlaneGeometry(radius * 2, radius * 2);
    g.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(g, contactMat);
    m.position.set(x, terrainHeight(x, z) + 0.045, z);
    m.renderOrder = 1;
    scene.add(m);
  }

  // ---- tea shop
  DAYLIGHT = (opts.lampIntensity ?? 1) < 0.5;   // the day preset runs the bulb at 0.10
  const shop = makeShop(T);
  const shopZ = -15.5, shopX = ROAD.x(shopZ) - 7.2;
  shop.position.set(shopX, terrainHeight(shopX, shopZ), shopZ);
  shop.rotation.y = 0.98;
  scene.add(shop);


  // warm light spilling from the shop onto the wet ground
  {
    const g2 = new THREE.PlaneGeometry(5.5, 7.5);
    g2.rotateX(-Math.PI / 2);
    const m2 = new THREE.MeshBasicMaterial({
      map: T.blob, color: 0xff8f42, transparent: true, opacity: 0.22,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: true
    });
    const spill = new THREE.Mesh(g2, m2);
    spill.position.set(shopX + 4.2, terrainHeight(shopX, shopZ) + 0.06, shopZ + 0.5);
    scene.add(spill);
  }


  // warm reflections of the shop light on the wet road
  for (let i = 0; i < 4; i++) {
    const g3 = new THREE.PlaneGeometry(4.5 + i * 1.4, 12 + i * 3);
    g3.rotateX(-Math.PI / 2);
    const m3 = new THREE.MeshBasicMaterial({
      map: T.blob, color: 0xff8f42, transparent: true, opacity: 0.075 - i * 0.012,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: true
    });
    const r3 = new THREE.Mesh(g3, m3);
    const rx = shopX + 4.6 + i * 1.1, rz = shopZ + 7.0 + i * 3.4;
    r3.position.set(rx, terrainHeight(rx, rz) + 0.05, rz);
    r3.rotation.y = 0.98;
    scene.add(r3);
  }
  contactShadow(shopX, shopZ, 6.5);
  puddleMat.uniforms.uShopPos.value.set(
    shopX + Math.sin(shop.rotation.y) * 2.6 + 0.4,
    terrainHeight(shopX, shopZ) + 2.5,
    shopZ + Math.cos(shop.rotation.y) * 2.6
  );
  // ---- lamps: real emissive bulbs so the night shots have a source in frame, not only spill
  if (opts.lamps !== false) {
    const bulbMat = new THREE.MeshStandardMaterial({ color: 0xffe2b0, emissive: 0xffc470, emissiveIntensity: Math.min(3, opts.lampIntensity ?? 6), roughness: 0.4 });
    const bulbs = [];
    const sx = shop.position.x, sz = shop.position.z;
    const addBulb = (x, y, z) => {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10), bulbMat);
      b.position.set(x, y, z); scene.add(b); bulbs.push(b);
      const pl = new THREE.PointLight(0xffb765, (opts.lampLight ?? 6.5) * 0.55, 4.5, 2.4);
      pl.position.set(x, y - 0.30, z + 0.35); scene.add(pl);
      return b;
    };
    // these were inside the shop's own footprint, so they read as two floating white discs on the wall
    // behind the counter. Move them out past the veranda, where they belong.
    addBulb(sx - 1.6, 2.62, sz + 3.4);
    addBulb(sx + 1.6, 2.62, sz + 3.4);
    // the shop's own light is the hanging bulb inside the set; the old wall discs read as a second
    // source in frame, so the interior lamp is off by default now
    if (opts.lampInside === true) addBulb(sx + 0.2, 2.66, sz - 1.2);
    // a bare bulb with no shade, glowing in a daylight shot, is a white ball hanging in the air:
    // the bulbs are for the night frames, and in daylight they are off with the rest of the lamps
    if (DAYLIGHT) { for (const b of bulbs) b.visible = false; }
    stats.bulbs = bulbs;
  }

  // ---- houses
  const houseSpots = [
    [-22, -30, 0.5], [20, -40, -0.4], [-30, -62, 0.9], [16, -74, -0.7],
    [-18, -96, 0.3], [30, -104, -0.2], [-36, -18, 0.8], [26, -16, -0.6]
  ];
  for (let i = 0; i < houseSpots.length; i++) {
    const [x, z, rot] = houseSpots[i];
    const h = makeHouse(T, 100 + i);
    h.position.set(x, terrainHeight(x, z), z);
    h.rotation.y = rot;
    scene.add(h);
    contactShadow(x, z, 5.5);
  }

  // ---- palms: kept off the camera axis so the road stays readable
  const palms = [];
  let pi = 0;
  for (let i = 0; i < 26; i++) {
    const z = 44 - i * 7.6 + (r() - 0.5) * 5;
    const side = i % 2 === 0 ? -1 : 1;
    const off = 6.5 + r() * 11;
    const x = ROAD.x(z) + side * off;
    const p = makePalm(T, 500 + pi++, { height: 9 + r() * 6 });
    p.position.set(x, terrainHeight(x, z) - 0.1, z);
    p.rotation.y = r() * 6.28;
    scene.add(p);
    palms.push(p);
    contactShadow(x, z, 2.2);
  }
  for (const [x, z] of [[-16, 40], [17, 34], [-19, 26], [21, 20]]) {
    const p = makePalm(T, 500 + pi++, { height: 12 + r() * 4 });
    p.position.set(x, terrainHeight(x, z) - 0.1, z);
    p.rotation.y = r() * 6.28;
    scene.add(p);
    palms.push(p);
  }

  // palms close to the shop: crowns overhang the frame and break the roofline
  for (const [dx, dz, h] of [[-1.6, -4.2, 16.5], [7.6, 1.2, 14.5], [-10.5, 5.0, 15.0]]) {
    const px = shopX + dx, pz = shopZ + dz;
    const p = makePalm(T, 900 + pi++, { height: h });
    p.position.set(px, terrainHeight(px, pz) - 0.1, pz);
    p.rotation.y = r() * 6.28;
    scene.add(p);
    palms.push(p);
    contactShadow(px, pz, 2.4);
  }

  // ---- grass
  const grassMat = new THREE.MeshStandardMaterial({
    map: T.grassAlpha, alphaMap: T.grassAlpha, alphaTest: 0.45, side: THREE.DoubleSide,
    color: opts.grassColor ?? 0x49522f, roughness: 0.9, metalness: 0.0, envMapIntensity: 0.6
  });
  const gGeo2 = new THREE.PlaneGeometry(0.8, 0.8);
  gGeo2.translate(0, 0.4, 0);
  const grassCount = opts.grassCount ?? 4200;
  const grass = new THREE.InstancedMesh(gGeo2, grassMat, grassCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < grassCount; i++) {
    const z = 50 - r() * 170;
    const side = r() > 0.5 ? 1 : -1;
    const x = ROAD.x(z) + side * (2.6 + Math.pow(r(), 0.6) * 24);
    dummy.position.set(x, terrainHeight(x, z), z);
    dummy.rotation.y = r() * 6.28;
    const s = 0.45 + r() * 0.95;
    dummy.scale.set(s, s * (0.7 + r() * 0.9), s);
    // the shop is an indoor set: no ground layer may grow inside its footprint
    if (Math.hypot(x - shop.position.x, z - shop.position.z) < 7.2) dummy.scale.set(0, 0, 0);
    dummy.updateMatrix();
    grass.setMatrixAt(i, dummy.matrix);
    grass.setColorAt(i, new THREE.Color().setHSL(0.22 + (r() - 0.5) * 0.06, 0.40 + r() * 0.22, 0.30 + r() * 0.16));
  }
  grass.instanceMatrix.needsUpdate = true;
  if (grass.instanceColor) grass.instanceColor.needsUpdate = true;
  scene.add(grass);
  stats.grass = grass;


  // ---- roadside bushes
  const bushMat = new THREE.MeshStandardMaterial({
    map: T.canopy, alphaMap: T.canopy, alphaTest: 0.35, side: THREE.DoubleSide,
    color: 0x33421f, roughness: 0.92, metalness: 0.0, envMapIntensity: 0.5
  });
  const bushGeo = new THREE.PlaneGeometry(2.2, 1.5);
  stats.bushMat = bushMat;
  const bushCount = opts.bushCount ?? 1400;
  const bushes = new THREE.InstancedMesh(bushGeo, bushMat, bushCount);
  for (let i = 0; i < bushCount; i++) {
    const z = 48 - r() * 165;
    const side = r() > 0.5 ? 1 : -1;
    let x = ROAD.x(z) + side * (6.6 + Math.pow(r(), 0.7) * 24);
    // keep the bushes off the shop's veranda and out of its doorway: nothing green between a lens and an actor
    if (Math.hypot(x + 7.42, z + 15.5) < 14.0) x = ROAD.x(z) + side * (14.1 + Math.abs(x - ROAD.x(z)) % 16);
    dummy.position.set(x, terrainHeight(x, z) + 0.35, z);
    dummy.rotation.set(0, r() * 6.28, (r() - 0.5) * 0.25);
    const s2 = 0.7 + r() * 1.5;
    dummy.scale.set(s2, s2 * (0.7 + r() * 0.6), s2);
    dummy.updateMatrix();
    bushes.setMatrixAt(i, dummy.matrix);
    bushes.setColorAt(i, new THREE.Color().setHSL(0.25 + (r() - 0.5) * 0.07, 0.42 + r() * 0.25, 0.26 + r() * 0.14));
  }
  bushes.instanceMatrix.needsUpdate = true;
  if (bushes.instanceColor) bushes.instanceColor.needsUpdate = true;
  bushes.castShadow = false;
  scene.add(bushes);

  // ---- instanced palms and lollipop trees: hundreds of them, varied in size, rotation and tint,
  // so the roadside reads as a planted world instead of a repeated prop. One merged geometry each,
  // one draw call, per-instance colour.
  const mergeGeo = (geos) => {
    const total = geos.reduce((n, g) => n + g.attributes.position.count, 0);
    const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), uv = new Float32Array(total * 2);
    const idx = [];
    let vo = 0, po = 0, uo = 0;
    for (const g of geos) {
      const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, ix = g.index;
      pos.set(p.array, po); nor.set(n.array, po);
      if (u) uv.set(u.array, uo);
      if (ix) for (let i = 0; i < ix.count; i++) idx.push(ix.array[i] + vo);
      else for (let i = 0; i < p.count; i++) idx.push(i + vo);
      vo += p.count; po += p.count * 3; uo += p.count * 2;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(idx);
    return g;
  };

  // palm: a tapered trunk and eight solid fronds, all flat colour
  const palmParts = [];
  const trunkG = new THREE.CylinderGeometry(0.16, 0.30, 7.2, 8);
  trunkG.translate(0, 3.6, 0);
  palmParts.push(trunkG);
  for (let i = 0; i < 8; i++) {
    const f = new THREE.PlaneGeometry(3.4, 0.85, 4, 1);
    const pa = f.attributes.position;
    for (let k = 0; k < pa.count; k++) {
      const x = pa.getX(k);
      pa.setY(k, pa.getY(k) * (1 - Math.abs(x) / 2.1));   // taper the frond to a point
      pa.setZ(k, Math.sin((x / 1.7) * 1.2) * 0.35);        // droop
    }
    f.computeVertexNormals();
    f.translate(1.55, 7.1, 0);
    f.rotateY((i / 8) * Math.PI * 2);
    f.rotateZ(-0.18);
    palmParts.push(f);
  }
  const palmGeo = mergeGeo(palmParts);
  // a merged tree cannot be one colour: the trunk and the fronds are separate meshes so the trunk
  // stays bark brown instead of the whole palm reading as a green pole
  const palmTrunkGeo = mergeGeo([palmParts[0]]);
  const palmCrownGeo = mergeGeo(palmParts.slice(1));
  // a palm against the sky is a silhouette, not a green cutout: the flat colour was the cutout. Dark,
  // matte, and it barely takes the sky light, so it reads as a shape in front of the sky.
  const palmMat = new THREE.MeshStandardMaterial({ color: 0x2b3a24, roughness: 1.0, metalness: 0, side: THREE.DoubleSide, envMapIntensity: 0.10 });
  const palmTrunkMat = new THREE.MeshStandardMaterial({ color: 0xb08a5e, roughness: 0.92, metalness: 0 });
  const palmN = 240;
  const palmTrunkInst = new THREE.InstancedMesh(palmTrunkGeo, palmTrunkMat, palmN);
  const palmInst = new THREE.InstancedMesh(palmCrownGeo, palmMat, palmN);
  palmInst.castShadow = false;
  for (let i = 0; i < palmN; i++) {
    const z = 70 - r() * 220;
    const side = r() > 0.5 ? 1 : -1;
    const x = ROAD.x(z) + side * (9 + Math.pow(r(), 0.55) * 46);
    dummy.position.set(x, terrainHeight(x, z), z);
    dummy.rotation.set(0, r() * 6.28, (r() - 0.5) * 0.06);
    const s3 = 0.75 + r() * 0.75;
    dummy.scale.set(s3, s3 * (0.85 + r() * 0.5), s3);
    dummy.updateMatrix();
    palmInst.setMatrixAt(i, dummy.matrix);
    palmTrunkInst.setMatrixAt(i, dummy.matrix);
    const tint = new THREE.Color().setHSL(0.27 + (r() - 0.5) * 0.05, 0.45 + r() * 0.2, 0.34 + r() * 0.12);
    palmInst.setColorAt(i, tint);
  }
  palmInst.instanceMatrix.needsUpdate = true;
  if (palmInst.instanceColor) palmInst.instanceColor.needsUpdate = true;
  palmTrunkInst.instanceMatrix.needsUpdate = true;
  scene.add(palmTrunkInst);
  scene.add(palmInst);
  stats.palms = palmInst;

  // lollipop tree: a straight trunk and a round crown
  const lollyParts = [];
  const lt = new THREE.CylinderGeometry(0.16, 0.22, 3.2, 8); lt.translate(0, 1.6, 0);
  lollyParts.push(lt);
  const lc = new THREE.SphereGeometry(1.35, 12, 10); lc.translate(0, 3.7, 0);
  lollyParts.push(lc);
  const lollyTrunkGeo = mergeGeo([lollyParts[0]]);
  const lollyCrownGeo = mergeGeo([lollyParts[1]]);
  const lollyMat = new THREE.MeshStandardMaterial({ color: 0x4aa845, roughness: 0.85, metalness: 0 });
  const lollyTrunkMat = new THREE.MeshStandardMaterial({ color: 0xa87c52, roughness: 0.92, metalness: 0 });
  const lollyN = 160;
  const lollyTrunkInst = new THREE.InstancedMesh(lollyTrunkGeo, lollyTrunkMat, lollyN);
  const lollyInst = new THREE.InstancedMesh(lollyCrownGeo, lollyMat, lollyN);
  for (let i = 0; i < lollyN; i++) {
    const z = 60 - r() * 200;
    const side = r() > 0.5 ? 1 : -1;
    const x = ROAD.x(z) + side * (7 + Math.pow(r(), 0.6) * 34);
    dummy.position.set(x, terrainHeight(x, z), z);
    dummy.rotation.set(0, r() * 6.28, 0);
    const s4 = 0.7 + r() * 0.8;
    dummy.scale.set(s4, s4 * (0.9 + r() * 0.4), s4);
    dummy.updateMatrix();
    lollyInst.setMatrixAt(i, dummy.matrix);
    lollyTrunkInst.setMatrixAt(i, dummy.matrix);
    lollyInst.setColorAt(i, new THREE.Color().setHSL(0.26 + (r() - 0.5) * 0.06, 0.5 + r() * 0.2, 0.32 + r() * 0.14));
  }
  lollyInst.instanceMatrix.needsUpdate = true;
  if (lollyInst.instanceColor) lollyInst.instanceColor.needsUpdate = true;
  lollyTrunkInst.instanceMatrix.needsUpdate = true;
  scene.add(lollyTrunkInst);
  scene.add(lollyInst);
  stats.lollies = lollyInst;


  // distant hill ridge, silhouetted into the mist
  {
    const segs = 120, span = 1100, baseZ = -235;
    const pos = [], idx = [];
    for (let i = 0; i <= segs; i++) {
      const x = -span / 2 + (i / segs) * span;
      const h = 12 + 9 * Math.sin(i * 0.13) + 5 * Math.sin(i * 0.37 + 2.0) + 2.5 * Math.sin(i * 1.1);
      pos.push(x, -4, baseZ, x, h, baseZ);
      if (i < segs) {
        const a = i * 2;
        idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = new THREE.MeshBasicMaterial({ color: 0x6b7873, fog: true });
    const ridge = new THREE.Mesh(g, m);
    scene.add(ridge);
  }

  // ---- distant treeline (tree silhouettes, fogged)
  const treeMat = new THREE.SpriteMaterial({ map: T.treeSil, color: 0x394434, transparent: true, opacity: 0.85, depthWrite: false, fog: true });
  for (let i = 0; i < 44; i++) {
    const z = -70 - r() * 95;
    const x = (r() - 0.5) * 220;
    if (Math.abs(x - ROAD.x(z)) < 9 && z > -95) continue;
    const s = 10 + r() * 12;
    const sp = new THREE.Sprite(treeMat);
    sp.position.set(x, terrainHeight(x, z) + s * 0.26, z);
    sp.scale.set(s, s * 1.1, 1);
    scene.add(sp);
  }

  // ---- mist
  const mists = [];
  for (let i = 0; i < (opts.mistCount ?? 22); i++) {
    const z = 40 - r() * 150;
    const x = ROAD.x(z) + (r() - 0.5) * 70;
    const s = 30 + r() * 46;
    const mat = new THREE.SpriteMaterial({ map: T.mist, color: 0xc9d3d2, transparent: true, opacity: 0.06 + r() * 0.07, depthWrite: false, fog: true });
    const sp = new THREE.Sprite(mat);
    sp.position.set(x, terrainHeight(x, z) + 1.6 + r() * 4.0, z);
    sp.scale.set(s, s * 0.42, 1);
    sp.userData = { phase: r() * 6.28, baseX: sp.position.x, speed: 0.06 + r() * 0.09 };
    scene.add(sp);
    mists.push(sp);
  }

  // ---- rain
  const RAIN = opts.rainScale ?? 1;
  const DRY = { dryC: [shopX, terrainHeight(shopX, shopZ) + 1.45, shopZ], dryR: 3.9 };
  const rainNear = makeRain(7, Math.round(7000 * RAIN), new THREE.Vector3(64, 34, 64), { speed: 16, len: 0.34, width: 0.007, opacity: 0.22, fadeNear: 1.2, fadeFar: 60, ...DRY });
  const rainMid = makeRain(19, Math.round(6000 * RAIN), new THREE.Vector3(160, 50, 160), { speed: 21, len: 0.55, width: 0.012, opacity: 0.10, color: '#c6d3da', fadeNear: 14, fadeFar: 170, ...DRY });
  scene.add(rainNear, rainMid);

  const veils = [];
  for (const [rad, h, op] of [[70, 100, 0.05], [115, 130, 0.04]]) {
    const g = new THREE.CylinderGeometry(rad, rad, h, 40, 1, true);
    const map = T.rainVeil.clone();
    map.repeat.set(3, 2); map.needsUpdate = true;
    const m = new THREE.MeshStandardMaterial({
      map, transparent: true, opacity: op, depthWrite: false,
      side: THREE.DoubleSide, roughness: 1, color: 0xdbe5ea, userData: { keepMap: true }
    });
    const mesh = new THREE.Mesh(g, m);
    mesh.position.set(0, h / 2 - 10, -40);
    scene.add(mesh);
    veils.push(mesh);
  }

  // the rain splash rings read as white curved streaks lying on the ground rather than as water, so
  // they are out. The wet earth and the shop's reflection in the puddles carry the rain instead.
  const splashes = makeSplashes(31, 500, 18, new THREE.Vector3(ROAD.x(4), terrainHeight(ROAD.x(4), 4) + 0.04, 4));
  splashes.visible = false;
  splashes.material.uniforms.uTex.value = T.ripple;
  scene.add(splashes);

  // ---- roof drip line
  const dripGeo = new THREE.BufferGeometry();
  const dripPos = new Float32Array(64 * 3);
  dripGeo.setAttribute('position', new THREE.BufferAttribute(dripPos, 3));
  const drip = new THREE.Points(dripGeo, new THREE.PointsMaterial({ color: 0xd6e4ea, size: 0.09, map: T.blob, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }));
  drip.frustumCulled = false;
  scene.add(drip);
  const dripOrigin = new THREE.Vector3();
  shop.localToWorld(dripOrigin.set(0, 3.0, 3.9));

  stats.palms = palms.length;
  stats.puddles = puddles.length;

  const camPos = new THREE.Vector3();

  function update(t, camera) {
    camPos.copy(camera.position);
    rainNear.material.uniforms.uTime.value = t;
    rainNear.material.uniforms.uCam.value.copy(camPos);
    rainMid.material.uniforms.uTime.value = t * 0.85;
    rainMid.material.uniforms.uCam.value.copy(camPos);
    splashes.material.uniforms.uTime.value = t;
    puddleMat.uniforms.uTime.value = t;

    for (let i = 0; i < veils.length; i++) {
      veils[i].material.map.offset.y = -t * (0.05 + i * 0.02);
      veils[i].rotation.y = t * 0.003 * (i + 1);
    }
    for (const m of mists) {
      m.position.x = m.userData.baseX + Math.sin(t * m.userData.speed + m.userData.phase) * 5.0;
      m.material.rotation = Math.sin(t * 0.05 + m.userData.phase) * 0.12;
    }
    for (const p of palms) {
      const { crown, fronds, phase, sway } = p.userData;
      const gust = Math.sin(t * 1.15 + phase) * 0.5 + Math.sin(t * 0.37 + phase * 2) * 0.5;
      crown.rotation.z = gust * sway;
      crown.rotation.x = Math.sin(t * 0.83 + phase) * sway * 0.7;
      for (const f of fronds) f.rotation.z = f.userData.base + Math.sin(t * 2.1 + f.userData.phase) * 0.03;
    }
    const fl = 0.95 + Math.sin(t * 9.3) * 0.018 + Math.sin(t * 23.7) * 0.012;
    shop.userData.lampLight.intensity = window.__noLamp ? 0 : 3.2 * fl * (shop.userData.lampScale ?? 1);

    const st = shop.userData.steam;
    if (st) {
      for (let i = 0; i < st.children.length; i++) {
        const sp = st.children[i];
        const u = ((t * 0.42 + sp.userData.ph) % 1);
        sp.position.y = sp.userData.y0 + u * 0.30;
        sp.material.opacity = 0.085 * Math.sin(Math.PI * Math.min(1, u * 1.15));
        sp.scale.setScalar(sp.userData.s0 * (0.85 + u * 1.9));
      }
    }
    const p = drip.geometry.attributes.position;
    for (let i = 0; i < 64; i++) {
      const ph = (i * 0.137) % 1;
      const u = ((t * 0.55 + ph) % 1);
      const edgeX = ((i % 8) / 7 - 0.5) * 6.6;
      const px = dripOrigin.x + Math.cos(shop.rotation.y) * edgeX;
      const pz = dripOrigin.z - Math.sin(shop.rotation.y) * edgeX;
      p.setXYZ(i, px, dripOrigin.y - u * 2.7, pz + 0.1);
    }
    p.needsUpdate = true;
  }

  window.__dbg = { veils, mists, rainNear, rainMid, splashes, bushes, ground, road, sky, scene };
  return { update, stats, shop, palms, sun, sky };
}
