import * as THREE from 'three';
import { makeNoise3, mulberry32, fbm, clamp, smoothstep } from './noise.js';
import { buildTree, crossCard } from './tree.js';
import { buildLeafCluster } from './leafcluster.js';

export const SKY = {
  top: new THREE.Color('#9dab9f'),
  horizon: new THREE.Color('#d8ddca'),
  fog: new THREE.Color('#d3d9c9'),
  sun: new THREE.Color('#ffd9a4'),
  mossA: new THREE.Color('#43602a'),
  mossB: new THREE.Color('#5c7532'),
  leafGlow: new THREE.Color('#9dc24a')
};

export const SUN_DIR = new THREE.Vector3(0.46, 0.27, 0.55).normalize();

export function terrainHeight(x, z, noise) {
  const n = noise || terrainNoise;
  return (
    fbm(n, x * 0.014, 0.5, z * 0.014, 4) * 3.4 +
    fbm(n, x * 0.06, 1.5, z * 0.06, 3) * 0.55 +
    fbm(n, x * 0.19, 3.1, z * 0.19, 2) * 0.26 +
    fbm(n, x * 0.62, 7.3, z * 0.62, 2) * 0.075
  );
}
const terrainNoise = makeNoise3(404);

export function buildWorld(scene, T, renderer, opts = {}) {
  const rnd = mulberry32(90210);
  const uniforms = {
    uTime: { value: 0 },
    uSunDir: { value: SUN_DIR.clone() },
    uMossTex: { value: T.mossNoise },
    uMossA: { value: SKY.mossA },
    uMossB: { value: SKY.mossB },
    uLeafGlow: { value: SKY.leafGlow },
    uWind: { value: 1.0 }
  };

  const disposables = [];
  const track = (o) => { disposables.push(o); return o; };

  // ---------------------------------------------------------------- sky ----
  const skyGeo = track(new THREE.SphereGeometry(320, 32, 16));
  const skyMat = track(new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      uTop: { value: SKY.top }, uHorizon: { value: SKY.horizon },
      uSun: { value: SUN_DIR.clone() }, uSunColor: { value: SKY.sun }
    },
    vertexShader: `varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      varying vec3 vDir; uniform vec3 uTop; uniform vec3 uHorizon; uniform vec3 uSun; uniform vec3 uSunColor;
      void main(){
        vec3 d = normalize(vDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 col = mix(uHorizon, uTop, pow(h, 0.55));
        float sunAmt = pow(max(dot(d, normalize(uSun)), 0.0), 6.0);
        col += uSunColor * sunAmt * 0.18;
        col = mix(col, uHorizon * 1.02, pow(1.0 - h, 7.0) * 0.55);
        col *= 0.90;
        gl_FragColor = vec4(col, 1.0);
      }`
  }));
  const sky = new THREE.Mesh(skyGeo, skyMat);
  sky.frustumCulled = false;
  scene.add(sky);

  // sky-based image lighting
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  const envSky = new THREE.Mesh(skyGeo, skyMat);
  envScene.add(envSky);
  const envRT = pmrem.fromScene(envScene, 0.04, 1, 500);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.95;
  pmrem.dispose();

  scene.fog = new THREE.FogExp2(SKY.fog.getHex(), 0.0062);

  // --------------------------------------------------------------- light ---
  const hemi = new THREE.HemisphereLight(0xcfdcd6, 0x33401f, 0.52);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xffd79c, 3.4);
  sun.position.copy(SUN_DIR).multiplyScalar(80);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 20;
  sun.shadow.camera.far = 200;
  const S = 32;
  sun.shadow.camera.left = -S; sun.shadow.camera.right = S;
  sun.shadow.camera.top = S; sun.shadow.camera.bottom = -S;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.06;
  sun.shadow.radius = 7;
  sun.shadow.blurSamples = 16;
  sun.shadow.camera.updateProjectionMatrix();
  scene.add(sun);
  scene.add(sun.target);

  // -------------------------------------------------------------- ground ---
  const groundNoise = makeNoise3(777);
  const th = (x, z) => terrainHeight(x, z, groundNoise);
  const GS = 300, GSEG = 176;
  const groundGeo = track(new THREE.PlaneGeometry(GS, GS, GSEG, GSEG));
  groundGeo.rotateX(-Math.PI / 2);
  const gp = groundGeo.attributes.position;
  const gcol = new Float32Array(gp.count * 3);
  const cMoss = new THREE.Color('#7d8f4c');
  const cMoss2 = new THREE.Color('#93a463');
  const cSoil = new THREE.Color('#77684c');
  for (let i = 0; i < gp.count; i++) {
    const x = gp.getX(i), z = gp.getZ(i);
    const y = terrainHeight(x, z, groundNoise);
    gp.setY(i, y);
    const patch = fbm(groundNoise, x * 0.05, 3.0, z * 0.05, 3);
    const m = clamp(0.78 + patch * 0.85, 0, 1);
    const c = cMoss.clone().lerp(cMoss2, clamp(patch + 0.5, 0, 1)).lerp(cSoil, (1 - m) * 0.75);
    const shade = 0.9 + 0.25 * clamp(fbm(groundNoise, x * 0.15, 9, z * 0.15, 2) + 0.5, 0, 1);
    gcol[i * 3] = c.r * shade; gcol[i * 3 + 1] = c.g * shade; gcol[i * 3 + 2] = c.b * shade;
  }
  groundGeo.setAttribute('color', new THREE.BufferAttribute(gcol, 3));
  groundGeo.computeVertexNormals();
  const floorMap = T.floor || T.ground;
  const floorNrm = T.floorNormal || T.groundNormal || null;
  if (floorMap && floorMap !== T.ground) { floorMap.wrapS = floorMap.wrapT = THREE.RepeatWrapping; floorMap.repeat.set(56, 56); floorMap.anisotropy = 8; floorMap.needsUpdate = true; }
  if (floorNrm) { floorNrm.wrapS = floorNrm.wrapT = THREE.RepeatWrapping; floorNrm.repeat.set(56, 56); floorNrm.anisotropy = 8; floorNrm.needsUpdate = true; }
  const groundMat = track(new THREE.MeshStandardMaterial({
    map: floorMap, vertexColors: true, roughness: 0.98, metalness: 0.0, color: 0xeeeade,
    normalMap: floorNrm,
    normalScale: new THREE.Vector2(1.15, 1.15)
  }));
  // blend a second litter texture at a different scale so the repeat stops reading
  if (T.ground && T.ground !== floorMap) {
    const second = T.ground;
    second.wrapS = second.wrapT = THREE.RepeatWrapping;
    second.repeat.set(19, 19);
    second.needsUpdate = true;
    groundMat.onBeforeCompile = (shader) => {
      shader.uniforms.uFloor2 = { value: second };
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform sampler2D uFloor2;')
        .replace('#include <map_fragment>', `#include <map_fragment>
          {
            vec3 f2 = texture2D(uFloor2, vMapUv * 1.0).rgb;
            float g2 = dot(f2, vec3(0.333));
            diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * (0.55 + g2 * 0.95), 0.55);
            diffuseColor.rgb *= 0.94 + 0.12 * texture2D(uFloor2, vMapUv * 3.7).g;
          }`);
    };
    groundMat.needsUpdate = true;
  }
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.receiveShadow = true;
  scene.add(ground);

  // ------------------------------------------------------------ materials --
  function cardMaterial(tex, { alphaTest = 0.45, windAmp = 0.10, glow = 1.0, color = 0xffffff, roughness = 0.85, normalMap = null, normalScale = 1.0 } = {}) {
    const mat = new THREE.MeshStandardMaterial({
      map: tex, alphaTest, side: THREE.DoubleSide, roughness, metalness: 0.0,
      color, transparent: false,
      normalMap: normalMap || null, normalScale: new THREE.Vector2(normalScale, normalScale)
    });
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = uniforms.uTime;
      shader.uniforms.uSunDir = uniforms.uSunDir;
      shader.uniforms.uLeafGlow = uniforms.uLeafGlow;
      shader.uniforms.uWind = uniforms.uWind;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>
          attribute float aSway;
          attribute float aLeaf;
          uniform float uTime;
          uniform float uWind;
          varying vec3 vWPos;
          varying vec3 vWNormal;
          varying float vShade;
          varying float vLeaf;
          attribute float aShade;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          #ifdef USE_INSTANCING
            vec3 instOrigin = (instanceMatrix * vec4(0.0,0.0,0.0,1.0)).xyz;
            vec3 objNormalI = mat3(instanceMatrix) * objectNormal;
          #else
            vec3 instOrigin = vec3(0.0);
            vec3 objNormalI = objectNormal;
          #endif
          float ph = instOrigin.x * 0.42 + instOrigin.z * 0.31;
          float w = sin(uTime * 0.85 + ph) * 0.6 + sin(uTime * 1.63 + ph * 1.9) * 0.28;
          float amp = aSway * ${windAmp.toFixed(3)} * uWind;
          transformed.x += w * amp;
          transformed.z += cos(uTime * 0.72 + ph * 1.4) * amp * 0.8;
          transformed.y += sin(uTime * 1.1 + ph * 2.3) * amp * 0.25;
          vWNormal = normalize(mat3(modelMatrix) * objNormalI);
          vShade = aShade;
          vLeaf = aLeaf;
          #ifdef USE_INSTANCING
            vWPos = (modelMatrix * instanceMatrix * vec4(transformed,1.0)).xyz;
          #else
            vWPos = (modelMatrix * vec4(transformed,1.0)).xyz;
          #endif`);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>
          uniform vec3 uSunDir; uniform vec3 uLeafGlow;
          varying vec3 vWPos; varying vec3 vWNormal; varying float vShade; varying float vLeaf;`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          {
            float hAO = mix(0.34, 1.0, smoothstep(0.5, 16.0, vWPos.y));
            diffuseColor.rgb *= hAO * mix(0.55, 1.05, vShade);
            float lv = clamp(vLeaf, 0.0, 1.0);
            diffuseColor.rgb *= 0.78 + 0.40 * lv;
            diffuseColor.rgb *= mix(vec3(1.14, 1.02, 0.74), vec3(0.88, 1.02, 0.96), lv);
          }`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          {
            vec3 vdir = normalize(cameraPosition - vWPos);
            float bback = clamp(dot(-vWNormal, uSunDir), 0.0, 1.0);
            float brim = pow(1.0 - clamp(abs(dot(vWNormal, vdir)), 0.0, 1.0), 1.7);
            float lv2 = clamp(vLeaf, 0.0, 1.0);
            float toward = clamp(dot(vdir, uSunDir), 0.0, 1.0);
            float trans = pow(toward, 2.4);
            totalEmissiveRadiance += uLeafGlow * ${glow.toFixed(2)} * (bback * 0.85 + brim * 0.55) * (0.65 + 0.7 * lv2);
            totalEmissiveRadiance += uLeafGlow * trans * ${(glow * 1.1).toFixed(2)} * (0.35 + 0.65 * lv2);
          }`);
    };
    return track(mat);
  }

  const barkMat = track(new THREE.MeshStandardMaterial({
    map: T.bark, normalMap: T.barkNormal, normalScale: new THREE.Vector2(1.70, 1.70),
    bumpMap: T.barkBump, bumpScale: 1.40, roughness: 0.96, metalness: 0.0, color: 0x6e5f4b
  }));
  barkMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uMossTex = uniforms.uMossTex;
    shader.uniforms.uMossA = uniforms.uMossA;
    shader.uniforms.uMossB = uniforms.uMossB;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute float aHeight; attribute float aAO; attribute float aSway;
        uniform float uTime;
        varying float vHeight; varying float vAO; varying vec2 vBUv; varying vec3 vWPos; varying vec2 vInst;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vBUv = uv;
        #ifdef USE_INSTANCING
          vec3 instOrigin = (instanceMatrix * vec4(0.0,0.0,0.0,1.0)).xyz;
        #else
          vec3 instOrigin = vec3(0.0);
        #endif
        float bend = aSway * 0.05;
        transformed.x += sin(uTime * 0.5 + instOrigin.x * 0.2 + instOrigin.z * 0.17) * bend;
        transformed.z += cos(uTime * 0.44 + instOrigin.x * 0.15 + instOrigin.z * 0.21) * bend;
        vHeight = aHeight; vAO = aAO; vInst = instOrigin.xz;
        #ifdef USE_INSTANCING
          vWPos = (modelMatrix * instanceMatrix * vec4(transformed,1.0)).xyz;
        #else
          vWPos = (modelMatrix * vec4(transformed,1.0)).xyz;
        #endif`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform sampler2D uMossTex; uniform vec3 uMossA; uniform vec3 uMossB;
        varying float vHeight; varying float vAO; varying vec2 vBUv; varying vec3 vWPos; varying vec2 vInst;`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        float vMoss = 0.0; float vMossFil = 0.0;
        {
          float lum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
          float patchN = texture2D(uMossTex, vec2(vWPos.x * 0.03 + vWPos.z * 0.024, vWPos.y * 0.010)).r;
          float trunkVar = fract(sin(dot(vInst, vec2(12.9898, 78.233))) * 43758.5453);
          float limit = 0.02 + 0.19 * patchN + 0.09 * trunkVar;
          float climb = clamp(vHeight / max(limit, 0.02), 0.0, 1.0);
          // the climb limit itself wobbles with the grain, so the top edge is ragged
          float climbN = climb + (texture2D(uMossTex, vec2(vBUv.x * 18.0, vWPos.y * 1.1)).r - 0.5) * 0.55;
          float heightMask = 1.0 - smoothstep(0.20, 1.05, climbN);
          float grain = texture2D(uMossTex, vec2(vBUv.x * 30.0, vWPos.y * 0.30)).r;
          float grain2 = texture2D(uMossTex, vec2(vBUv.x * 74.0 + 0.37, vWPos.y * 0.85)).r;
          float filament = grain * 0.62 + grain2 * 0.38;
          float blob = texture2D(uMossTex, vec2(vBUv.x * 3.2 + patchN * 2.0, vWPos.y * 0.26)).r;
          float edge = smoothstep(0.40, 0.58, blob * 0.62 + patchN * 0.50 + filament * 0.18);
          float gaps = 1.0 - smoothstep(0.30, 0.68, lum);
          float m = heightMask * edge * (0.55 + 0.65 * gaps);
          m *= 0.40 + 0.60 * smoothstep(0.18, 0.66, filament);
          m = clamp(m, 0.0, 1.0);
          float clump = texture2D(uMossTex, vec2(vBUv.x * 11.0, vWPos.y * 2.4)).r;
          vec3 mossCol = mix(uMossA, uMossB, clamp(filament * 0.65 + clump * 0.5, 0.0, 1.0));
          mossCol *= 0.52 + 0.84 * filament;
          mossCol *= 0.86 + 0.28 * patchN;
          mossCol = mix(mossCol, vec3(dot(mossCol, vec3(0.333))), 0.28);
          mossCol *= 1.04;
          mossCol = mix(mossCol, mossCol * vec3(0.84, 0.96, 0.70), smoothstep(0.55, 1.0, climb));
          diffuseColor.rgb = mix(diffuseColor.rgb, mossCol, m);
          diffuseColor.rgb *= vAO;
          vMoss = m; vMossFil = filament;
        }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 1.0, vMoss * 0.85);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          float gx = dFdx(vMossFil * 9.0);
          float gy = dFdy(vMossFil * 9.0);
          normal = normalize(normal + vec3(-gx, -gy, 0.0) * 0.55 * vMoss);
        }`);
  };

  const frondMat = cardMaterial(T.leaf, { alphaTest: 0.45, windAmp: 0.085, glow: 0.38, roughness: 0.8, color: 0xdde4cc });
  const clusterMat = cardMaterial(T.leaf, { alphaTest: 0.45, windAmp: 0.07, glow: 0.32, roughness: 0.85, color: 0xdde4cc });
  const leafCardMat = cardMaterial(T.leafClump, { alphaTest: 0.38, windAmp: 0.05, glow: 0.22, roughness: 0.9, color: 0xffffff, normalMap: T.leafNormal, normalScale: 1.0 });
  const canopyCardMat = cardMaterial(T.canopyClump || T.leafClump, { alphaTest: 0.34, windAmp: 0.045, glow: 0.26, roughness: 0.9, color: 0xffffff, normalMap: T.leafNormal, normalScale: 1.1 });
  // moss growth: small crossed quads carrying the moss photo, so the patch edge
  // has a real silhouette against the sky instead of a flat decal on the bark
  const lichenMat = cardMaterial(T.mossPatch, { alphaTest: 0.42, windAmp: 0.03, glow: 0.06, roughness: 0.98, color: 0x6d8a42, normalMap: T.mossNormal, normalScale: 1.2 });
  const fernMat = cardMaterial(T.fern, { alphaTest: 0.42, windAmp: 0.12, glow: 0.2, color: 0xa8b295, normalMap: T.fernNormal, normalScale: 0.9 });

  // ----------------------------------------------------------- card geoms ---
  const leafGeo = track(buildLeafCluster({ seed: 5, leaves: 22, length: 1.15, leafLength: 0.17, leafWidth: 0.085 }));
  const leafGeoBig = track(buildLeafCluster({ seed: 9, leaves: 34, length: 1.6, leafLength: 0.22, leafWidth: 0.11 }));
  const lichenGeo = track(crossCard(2, 1, 1, 0.05, 0.34));
  const fernGeo = track(crossCard(3, 1, 2, 0.30, 1.00));
  const clusterGeo = leafGeoBig;

  // one card carries a whole clump of leaves, so a cluster costs 8 triangles instead of 68
  function cardGeometry(w, h, seg, bend) {
    const g = new THREE.PlaneGeometry(w, h, seg, seg);
    const pos = g.attributes.position;
    const sway = [], shade = [], leaf = [];
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i);
      pos.setZ(i, bend * (1.0 - (x * x + y * y) * 1.6));
      sway.push(0.55 + 0.45 * (y / h + 0.5));
      shade.push(0.86);
      leaf.push(0.5);
    }
    g.setAttribute('aSway', new THREE.Float32BufferAttribute(sway, 1));
    g.setAttribute('aShade', new THREE.Float32BufferAttribute(shade, 1));
    g.setAttribute('aLeaf', new THREE.Float32BufferAttribute(leaf, 1));
    g.computeVertexNormals();
    return g;
  }
  const leafCardGeo = track(cardGeometry(1, 1, 1, 0.10));
  const ensureLeafAttr = (g) => {
    if (!g.getAttribute('aLeaf')) {
      const n = g.getAttribute('position').count;
      g.setAttribute('aLeaf', new THREE.Float32BufferAttribute(new Float32Array(n).fill(0.5), 1));
    }
    return g;
  };
  [leafGeo, leafGeoBig, lichenGeo, fernGeo].forEach(ensureLeafAttr);

  // ------------------------------------------------------------ tree plan ---
  // closed drift path the camera follows
  const pathPts = [];
  const pathN = 9;
  for (let i = 0; i < pathN; i++) {
    const a = (i / pathN) * Math.PI * 2;
    const r = 19 + Math.sin(i * 1.9) * 6.5;
    pathPts.push(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r));
  }
  const pathCurve = new THREE.CatmullRomCurve3(pathPts, true, 'catmullrom', 0.5);
  const pathSamples = pathCurve.getSpacedPoints(240);
  const distToPath = (x, z) => {
    let best = 1e9;
    for (let i = 0; i < pathSamples.length; i++) {
      const dx = pathSamples[i].x - x, dz = pathSamples[i].z - z;
      const d = dx * dx + dz * dz;
      if (d < best) best = d;
    }
    return Math.sqrt(best);
  };

  // archetypes
  const nearArch = [], midArch = [], farArch = [];
  for (let i = 0; i < 6; i++) nearArch.push(buildTree({ seed: 100 + i, detail: 1.0, foliage: 1.0, height: 22 + i * 2.4, baseRadius: 0.5 + i * 0.09 }));
  for (let i = 0; i < 5; i++) midArch.push(buildTree({ seed: 200 + i, detail: 0.5, foliage: 0.75, height: 21 + i * 2.6, baseRadius: 0.44 }));
  for (let i = 0; i < 4; i++) farArch.push(buildTree({ seed: 300 + i, detail: 0.26, foliage: 0.45, height: 22 + i * 2.2, baseRadius: 0.46 }));

  const placements = [];
  const occupied = [];
  function tryPlace(minD, maxD, minDist, tier, pool, pathBias) {
    for (let attempt = 0; attempt < 1200; attempt++) {
      let x, z;
      if (pathBias) {
        const p = pathCurve.getPointAt(rnd());
        const a = rnd() * Math.PI * 2;
        const d = minD + Math.pow(rnd(), 0.8) * (maxD - minD);
        x = p.x + Math.cos(a) * d;
        z = p.z + Math.sin(a) * d;
      } else {
        const a = rnd() * Math.PI * 2;
        const r = Math.sqrt(rnd()) * maxD;
        x = Math.cos(a) * r; z = Math.sin(a) * r;
      }
      if (distToPath(x, z) < 2.5) continue;
      let ok = true;
      for (const o of occupied) {
        const dx = o.x - x, dz = o.z - z;
        if (dx * dx + dz * dz < minDist * minDist) { ok = false; break; }
      }
      if (!ok) continue;
      occupied.push({ x, z });
      placements.push({
        arch: pool[Math.floor(rnd() * pool.length)], tier, x, z,
        rot: rnd() * Math.PI * 2, scale: 0.85 + rnd() * 0.4, hVar: rnd() * 0.18
      });
      return true;
    }
    return false;
  }
  for (let i = 0; i < 34; i++) tryPlace(2.9, 30, 4.0, 0, nearArch, true);
  for (let i = 0; i < 52; i++) tryPlace(26, 62, 5.0, 1, midArch, true);
  for (let i = 0; i < 56; i++) tryPlace(58, 122, 6.5, 2, farArch, false);

  // instancing, split into angular sectors so off-screen trees are culled
  const SECTORS = 6;
  const sectorOf = (x, z) => Math.floor((((Math.atan2(z, x) + Math.PI) / (Math.PI * 2)) * SECTORS)) % SECTORS;
  const allArch = [...nearArch, ...midArch, ...farArch];
  const archIndex = new Map();
  allArch.forEach((a, i) => archIndex.set(a, i));

  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const sc3 = new THREE.Vector3();
  const yAxis = new THREE.Vector3(0, 1, 0);

  for (const p of placements) {
    const y = th(p.x, p.z) - 0.12;
    q.setFromAxisAngle(yAxis, p.rot);
    sc3.set(p.scale, p.scale * (1 + p.hVar), p.scale);
    p.m = new THREE.Matrix4().compose(new THREE.Vector3(p.x, y, p.z), q, sc3);
    p.sector = sectorOf(p.x, p.z);
  }

  const treeColliders = [];
  const treeGroups = new Map();
  for (const p of placements) {
    const key = archIndex.get(p.arch) + ':' + p.sector;
    if (!treeGroups.has(key)) treeGroups.set(key, []);
    treeGroups.get(key).push(p);
    treeColliders.push({ x: p.x, z: p.z, r: p.arch.radius * p.scale });
  }
  for (const [key, list] of treeGroups) {
    const arch = allArch[parseInt(key.split(':')[0], 10)];
    const mesh = new THREE.InstancedMesh(arch.geometry, barkMat, list.length);
    list.forEach((p, i) => mesh.setMatrixAt(i, p.m));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.castShadow = list[0].tier === 0;
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    scene.add(mesh);
  }

  // foliage cards, bucketed per sector
  const frondBuckets = Array.from({ length: SECTORS }, () => ({ m: [], t: [] }));
  const lichenBuckets = Array.from({ length: SECTORS }, () => ({ m: [], t: [] }));
  for (const p of placements) {
    const b = frondBuckets[p.sector], lb = lichenBuckets[p.sector];
    for (const f of p.arch.fronds) {
      b.m.push(new THREE.Matrix4().multiplyMatrices(p.m, f.m));
      b.t.push(f.tint);
    }
    for (const l of p.arch.lichens) {
      lb.m.push(new THREE.Matrix4().multiplyMatrices(p.m, l.m));
      lb.t.push(l.tint);
    }
  }

  function shuffle(a, b) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      const t = a[i]; a[i] = a[j]; a[j] = t;
      if (b) { const u = b[i]; b[i] = b[j]; b[j] = u; }
    }
  }

  const col = new THREE.Color();
  const cardMeshes = [];
  function makeCards(geo, mat, buckets) {
    for (const bucket of buckets) {
      if (!bucket.m.length) continue;
      shuffle(bucket.m, bucket.t);
      const mesh = new THREE.InstancedMesh(geo, mat, bucket.m.length);
      bucket.m.forEach((m, i) => {
        mesh.setMatrixAt(i, m);
        const t = bucket.t[i];
        // t now carries depth: lower = deeper inside the crown, higher = sunlit edge
        const dpt = 0.48 + 0.5 * t;
        col.setRGB(Math.min(1.3, 0.62 + 0.5 * t) * dpt, Math.min(1.3, 0.78 + 0.34 * t) * dpt, Math.min(1.25, 0.5 + 0.42 * t) * dpt);
        mesh.setColorAt(i, col);
      });
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
      scene.add(mesh);
      cardMeshes.push({ mesh, base: bucket.m.length });
    }
  }
  const clusterBuckets = Array.from({ length: SECTORS }, () => ({ m: [], t: [] }));
  for (const p of placements) {
    const b = clusterBuckets[p.sector];
    const H = p.arch.height * p.scale;
    const n = p.tier === 0 ? 20 : p.tier === 1 ? 10 : 4;
    for (let i = 0; i < n * 2; i++) {
      const t = 0.58 + Math.pow(rnd(), 0.7) * 0.44;
      const az = rnd() * Math.PI * 2;
      const rad = (0.6 + rnd() * 2.6) * (1.2 - t) * (p.tier === 0 ? 1.0 : 1.4);
      const px = p.x + Math.cos(az) * rad;
      const pz = p.z + Math.sin(az) * rad;
      if (distToPath(px, pz) < 3.2 && rnd() < 0.6) continue;
      const py = th(p.x, p.z) + H * t;
      const size = (p.tier === 0 ? 2.5 : 3.1) * (0.8 + rnd() * 0.6);
      q.setFromEuler(new THREE.Euler(rnd() * Math.PI * 2, rnd() * Math.PI * 2, rnd() * Math.PI * 2));
      m4.compose(new THREE.Vector3(px, py, pz), q, new THREE.Vector3(size, size * (0.8 + rnd() * 0.4), size));
      b.m.push(m4.clone());
      b.t.push(0.7 + rnd() * 0.6);
    }
  }
  // canopy mass: big overlapping clumps so the crown closes over the camera
  for (const p of placements) {
    if (p.tier === 2) continue;
    const b = clusterBuckets[p.sector];
    const H = p.arch.height * p.scale;
    const nm = p.tier === 0 ? 17 : 11;
    for (let i = 0; i < nm; i++) {
      const t = 0.70 + rnd() * 0.30;
      const az = rnd() * Math.PI * 2;
      const rad = (0.4 + rnd() * 2.2) * (1.15 - t);
      const px = p.x + Math.cos(az) * rad, pz = p.z + Math.sin(az) * rad;
      const py = th(p.x, p.z) + H * t;
      const size = (p.tier === 0 ? 5.6 : 7.2) * (0.75 + rnd() * 0.55);
      q.setFromEuler(new THREE.Euler(rnd() * 6.28, rnd() * 6.28, rnd() * 6.28));
      m4.compose(new THREE.Vector3(px, py, pz), q, new THREE.Vector3(size, size * (0.7 + rnd() * 0.5), size));
      b.m.push(m4.clone());
      b.t.push(0.30 + rnd() * 0.40);
    }
  }

  makeCards(leafCardGeo, leafCardMat, frondBuckets);
  makeCards(lichenGeo, lichenMat, lichenBuckets);
  makeCards(leafCardGeo, canopyCardMat, clusterBuckets);

  // ----------------------------------------------------------- ferns/floor ---
  const fernMats = [];
  const fernTints = [];
  const occSources = [];
  const fernCount = 4200;
  for (let i = 0; i < fernCount; i++) {
    const t = rnd();
    const pp = pathCurve.getPointAt(t);
    const a = rnd() * Math.PI * 2;
    const d = 1.9 + Math.pow(rnd(), 0.75) * 26;
    const x = pp.x + Math.cos(a) * d, z = pp.z + Math.sin(a) * d;
    const y = th(x, z);
    const s = 0.40 + Math.pow(rnd(), 1.25) * 0.62;
    q.setFromEuler(new THREE.Euler(-0.1 - rnd() * 0.3, rnd() * Math.PI * 2, (rnd() - 0.5) * 0.35));
    m4.compose(new THREE.Vector3(x, y + 0.05, z), q, new THREE.Vector3(s * 0.9, s, s));
    fernMats.push(m4.clone());
    fernTints.push(0.7 + rnd() * 0.45);
    occSources.push({ x, z, r: s * 1.35 });
  }
  shuffle(fernMats, fernTints);
  const fernMesh = new THREE.InstancedMesh(fernGeo, fernMat, fernMats.length);
  fernMats.forEach((m, i) => {
    fernMesh.setMatrixAt(i, m);
    const t = fernTints[i];
    col.setRGB(Math.min(1.3, 0.86 + 0.3 * t), Math.min(1.3, 0.92 + 0.24 * t), Math.min(1.25, 0.8 + 0.3 * t));
    fernMesh.setColorAt(i, col);
  });
  fernMesh.instanceMatrix.needsUpdate = true;
  if (fernMesh.instanceColor) fernMesh.instanceColor.needsUpdate = true;
  fernMesh.computeBoundingSphere();
  scene.add(fernMesh);

  // moss clumps / low ground cover
  const clumpGeo = track(new THREE.IcosahedronGeometry(1, 0));
  {
    const cp = clumpGeo.attributes.position;
    for (let i = 0; i < cp.count; i++) {
      const x = cp.getX(i), y = cp.getY(i), z = cp.getZ(i);
      const d = 1 + 0.35 * fbm(makeNoise3(9), x * 2, y * 2, z * 2, 2);
      cp.setXYZ(i, x * d, Math.max(-0.1, y) * 0.45 * d, z * d);
    }
    clumpGeo.computeVertexNormals();
  }
  const clumpMat = track(new THREE.MeshStandardMaterial({ map: T.mossPatch, roughness: 1.0, metalness: 0, color: 0x46602a }));
  const clumpMats = [];
  const clumpCount = 2600;
  for (let i = 0; i < clumpCount; i++) {
    const t = rnd();
    const pp = pathCurve.getPointAt(t);
    const a = rnd() * Math.PI * 2;
    const d = 1.0 + Math.pow(rnd(), 0.7) * 30;
    const x = pp.x + Math.cos(a) * d, z = pp.z + Math.sin(a) * d;
    const y = th(x, z);
    const s = 0.05 + Math.pow(rnd(), 2.6) * 0.16;
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd() * Math.PI * 2);
    m4.compose(new THREE.Vector3(x, y + s * 0.06, z), q, new THREE.Vector3(s * (0.9 + rnd() * 0.7), s * 0.6, s * (0.9 + rnd() * 0.7)));
    clumpMats.push(m4.clone());
  }
  const clumpMesh = new THREE.InstancedMesh(clumpGeo, clumpMat, clumpMats.length);
  clumpMats.forEach((m, i) => clumpMesh.setMatrixAt(i, m));
  clumpMesh.instanceMatrix.needsUpdate = true;
  clumpMesh.receiveShadow = true;
  scene.add(clumpMesh);

  // leaf litter: scattered cards, clumped hard around trunk bases and fern roots
  const litterMat = track(new THREE.MeshStandardMaterial({
    map: T.leaf, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 1.0, metalness: 0.0, color: 0xffffff
  }));
  const litterGeo = track(new THREE.PlaneGeometry(1, 1));
  litterGeo.rotateX(-Math.PI / 2);
  const litterMats = [];
  const litterCols = [];
  const pushLitter = (x, z, s2) => {
    const y = th(x, z) + 0.010 + rnd() * 0.012;
    q.setFromEuler(new THREE.Euler(-Math.PI / 2 + (rnd() - 0.5) * 0.22, rnd() * Math.PI * 2, (rnd() - 0.5) * 0.32));
    m4.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(s2, s2, s2 * (0.7 + rnd() * 0.6)));
    litterMats.push(m4.clone());
    const warm = rnd();
    col.setRGB(0.42 + warm * 0.40, 0.31 + warm * 0.30, 0.17 + warm * 0.16);
    const f = 0.72 + rnd() * 0.55;
    litterCols.push(col.clone().multiplyScalar(f));
  };
  for (const t of treeColliders) {
    const n = 30 + Math.floor(rnd() * 22);
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2;
      const d = Math.max(0.35, t.r) + Math.pow(rnd(), 1.7) * Math.max(2.2, t.r * 7);
      pushLitter(t.x + Math.cos(a) * d, t.z + Math.sin(a) * d, 0.09 + rnd() * 0.26);
    }
  }
  for (const src of occSources) {
    if (rnd() > 0.45) continue;
    const n = 1 + Math.floor(rnd() * 4);
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2;
      const d = src.r * (0.4 + rnd() * 1.5);
      pushLitter(src.x + Math.cos(a) * d, src.z + Math.sin(a) * d, 0.07 + rnd() * 0.17);
    }
  }
  for (let i = 0; i < 2400; i++) {
    const t = rnd();
    const pp = pathCurve.getPointAt(t);
    const a = rnd() * Math.PI * 2;
    const d = 0.8 + Math.pow(rnd(), 0.65) * 24;
    pushLitter(pp.x + Math.cos(a) * d, pp.z + Math.sin(a) * d, 0.07 + rnd() * 0.2);
  }
  const litterMesh = new THREE.InstancedMesh(litterGeo, litterMat, litterMats.length);
  litterMats.forEach((m, i) => {
    litterMesh.setMatrixAt(i, m);
    litterMesh.setColorAt(i, litterCols[i]);
  });
  litterMesh.instanceMatrix.needsUpdate = true;
  if (litterMesh.instanceColor) litterMesh.instanceColor.needsUpdate = true;
  litterMesh.receiveShadow = true;
  litterMesh.computeBoundingSphere();
  scene.add(litterMesh);

  // ------------------------------------------------------ undergrowth ------
  // root flares: a ring of buttress roots at every trunk base
  {
    const flareGeo = track(new THREE.CylinderGeometry(0.10, 0.34, 1.0, 6, 1, true));
    const flareMats = [];
    for (const t of treeColliders) {
      const n = 4 + Math.floor(rnd() * 3);
      const baseY = th(t.x, t.z);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + rnd() * 0.5;
        const rr = Math.max(0.30, t.r * 0.85);
        const len = Math.max(0.7, t.r * (1.5 + rnd() * 1.2));
        const dir = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
        const pos = new THREE.Vector3(t.x + dir.x * (rr + len * 0.32), baseY + len * 0.16, t.z + dir.z * (rr + len * 0.32));
        const qq = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dir.x * 0.62, 1, dir.z * 0.62).normalize());
        flareMats.push(new THREE.Matrix4().compose(pos, qq, new THREE.Vector3(len * 0.55, len, len * 0.55)));
      }
    }
    const flareMat = track(new THREE.MeshStandardMaterial({ map: T.bark, normalMap: T.barkNormal, normalScale: new THREE.Vector2(1.4, 1.4), roughness: 0.95, metalness: 0.0, color: 0x8b7a61 }));
    const flareMesh = new THREE.InstancedMesh(flareGeo, flareMat, flareMats.length);
    flareMats.forEach((m, i) => flareMesh.setMatrixAt(i, m));
    flareMesh.instanceMatrix.needsUpdate = true;
    flareMesh.castShadow = true;
    flareMesh.receiveShadow = true;
    flareMesh.computeBoundingSphere();
    scene.add(flareMesh);
  }

  // fallen logs lying across the floor
  {
    const logGeo = track(new THREE.CylinderGeometry(0.5, 0.42, 1, 9, 3));
    const logs = [];
    for (let i = 0; i < 7; i++) {
      const t = 0.08 + rnd() * 0.84;
      const pp = pathCurve.getPointAt(t);
      const a = rnd() * Math.PI * 2;
      const d = 2.6 + rnd() * 9;
      const x = pp.x + Math.cos(a) * d, z = pp.z + Math.sin(a) * d;
      const len = 3.4 + rnd() * 4.2;
      const rad = 0.22 + rnd() * 0.16;
      const qq = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, rnd() * Math.PI * 2, 0, 'YXZ'));
      logs.push(new THREE.Matrix4().compose(
        new THREE.Vector3(x, th(x, z) + rad * 0.72, z), qq, new THREE.Vector3(rad * 2, len, rad * 2)));
    }
    const logMesh = new THREE.InstancedMesh(logGeo, barkMat, logs.length);
    logs.forEach((m, i) => logMesh.setMatrixAt(i, m));
    logMesh.instanceMatrix.needsUpdate = true;
    logMesh.castShadow = true;
    logMesh.receiveShadow = true;
    logMesh.computeBoundingSphere();
    scene.add(logMesh);
  }

  // low broadleaf plants filling the gaps between ferns
  {
    const plantMats = [];
    const plantCols = [];
    for (let i = 0; i < 1800; i++) {
      const t = rnd();
      const pp = pathCurve.getPointAt(t);
      const a = rnd() * Math.PI * 2;
      const d = 1.2 + Math.pow(rnd(), 0.7) * 24;
      const x = pp.x + Math.cos(a) * d, z = pp.z + Math.sin(a) * d;
      const s = 0.30 + Math.pow(rnd(), 1.4) * 0.55;
      q.setFromEuler(new THREE.Euler(-0.15 - rnd() * 0.35, rnd() * Math.PI * 2, (rnd() - 0.5) * 0.4));
      m4.compose(new THREE.Vector3(x, th(x, z) + 0.02, z), q, new THREE.Vector3(s, s, s));
      plantMats.push(m4.clone());
      const g = 0.42 + rnd() * 0.34;
      plantCols.push(new THREE.Color(g * 0.82, g, g * 0.55));
    }
    const plantMesh = new THREE.InstancedMesh(leafCardGeo, leafCardMat, plantMats.length);
    plantMats.forEach((m, i) => { plantMesh.setMatrixAt(i, m); plantMesh.setColorAt(i, plantCols[i]); });
    plantMesh.instanceMatrix.needsUpdate = true;
    if (plantMesh.instanceColor) plantMesh.instanceColor.needsUpdate = true;
    plantMesh.computeBoundingSphere();
    scene.add(plantMesh);
  }

  // contact shadow discs under trunks
  const discGeo = track(new THREE.PlaneGeometry(1, 1));
  discGeo.rotateX(-Math.PI / 2);
  const discMat = track(new THREE.MeshBasicMaterial({
    map: T.contact, transparent: true, opacity: 0.34, depthWrite: false,
    color: 0x1a1f14, blending: THREE.NormalBlending
  }));
  const discMesh = new THREE.InstancedMesh(discGeo, discMat, treeColliders.length);
  treeColliders.forEach((t, i) => {
    const y = th(t.x, t.z) + 0.02;
    const s = Math.max(3.2, t.r * 9);
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd() * 6.28);
    m4.compose(new THREE.Vector3(t.x, y, t.z), q, new THREE.Vector3(s, 1, s));
    discMesh.setMatrixAt(i, m4);
  });
  discMesh.instanceMatrix.needsUpdate = true;
  discMesh.renderOrder = 1;
  scene.add(discMesh);

  // ------------------------------------------------------------------ mist ---
  const mistGroup = new THREE.Group();
  const mistSprites = [];
  const mistBands = [
    { r0: 5, r1: 15, y: 0.6, size: 15, op: 0.20, n: 10, col: 0xdde5da },
    { r0: 13, r1: 33, y: 2.0, size: 28, op: 0.17, n: 9, col: 0xd6e0d6 },
    { r0: 30, r1: 62, y: 4.4, size: 48, op: 0.16, n: 8, col: 0xd0dbd2 },
    { r0: 56, r1: 115, y: 7.6, size: 74, op: 0.20, n: 7, col: 0xcbd7cf }
  ];
  for (const band of mistBands) {
    for (let i = 0; i < band.n; i++) {
      const mat = new THREE.SpriteMaterial({
        map: T.mist, transparent: true, depthWrite: false, opacity: band.op * (0.8 + rnd() * 0.4),
        color: band.col, fog: true
      });
      const sp = new THREE.Sprite(mat);
      const a = rnd() * Math.PI * 2;
      const r = band.r0 + rnd() * (band.r1 - band.r0);
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      const scale = band.size * (0.7 + rnd() * 0.7);
      sp.position.set(x, th(x, z) + band.y + rnd() * 2.2, z);
      sp.scale.set(scale, scale * 0.42, 1);
      sp.userData = { baseX: x, baseZ: z, speed: 0.10 + rnd() * 0.20, phase: rnd() * 6.28, baseY: sp.position.y };
      mistGroup.add(sp);
      mistSprites.push(sp);
    }
  }
  scene.add(mistGroup);

  // ------------------------------------------------------------ light shafts ---
  const shaftMat = track(new THREE.MeshBasicMaterial({
    map: T.shaft, transparent: true, opacity: 0.55, depthWrite: false,
    blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false, color: 0xfff6e0
  }));
  const shaftGeo = track(new THREE.PlaneGeometry(1, 1));
  const shafts = [];
  const sunYaw = Math.atan2(SUN_DIR.x, SUN_DIR.z);
  for (let i = 0; i < 14; i++) {
    const m = new THREE.Mesh(shaftGeo, shaftMat);
    const a = rnd() * Math.PI * 2;
    const r = 6 + rnd() * 26;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    m.position.set(x, th(x, z) + 11, z);
    m.scale.set(3 + rnd() * 7, 40 + rnd() * 18, 1);
    m.rotation.set(0.24 + rnd() * 0.1, sunYaw + (rnd() - 0.5) * 0.6, -0.10 + rnd() * 0.22);
    m.renderOrder = 3;
    scene.add(m);
    shafts.push(m);
  }

  // (the old additive sun-glow sprite is gone: real bloom in the composer replaces it)

  // --------------------------------------------------------------- motes ----
  const moteCount = 900;
  const motePos = new Float32Array(moteCount * 3);
  const motePhase = new Float32Array(moteCount);
  for (let i = 0; i < moteCount; i++) {
    const a = rnd() * Math.PI * 2, r = 2 + Math.sqrt(rnd()) * 30;
    motePos[i * 3] = Math.cos(a) * r;
    motePos[i * 3 + 1] = 0.6 + rnd() * 14;
    motePos[i * 3 + 2] = Math.sin(a) * r;
    motePhase[i] = rnd() * 6.28;
  }
  const moteGeo = track(new THREE.BufferGeometry());
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  moteGeo.setAttribute('aPhase', new THREE.BufferAttribute(motePhase, 1));
  const moteMat = track(new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    uniforms: { uTime: uniforms.uTime, uMap: { value: T.mist }, uPix: { value: 1 } },
    vertexShader: `
      attribute float aPhase; varying float vA; uniform float uTime; uniform float uPix;
      void main(){
        vec3 p = position;
        p.x += sin(uTime * 0.23 + aPhase) * 0.9;
        p.y += sin(uTime * 0.31 + aPhase * 1.7) * 0.5;
        p.z += cos(uTime * 0.19 + aPhase * 0.8) * 0.9;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = (10.0 + 16.0 * fract(aPhase)) * uPix / max(1.0, -mv.z * 0.22);
        gl_Position = projectionMatrix * mv;
        vA = 0.25 + 0.35 * sin(uTime * 0.7 + aPhase);
      }`,
    fragmentShader: `
      uniform sampler2D uMap; varying float vA;
      void main(){
        vec2 uv = gl_PointCoord;
        float d = length(uv - 0.5);
        float a = smoothstep(0.5, 0.0, d) * max(0.0, vA) * 0.5;
        gl_FragColor = vec4(vec3(1.0, 0.99, 0.9) * a, a);
      }`
  }));
  const motes = new THREE.Points(moteGeo, moteMat);
  motes.frustumCulled = false;
  scene.add(motes);

  // --------------------------------------------------------------- update ---
  const tmp = new THREE.Vector3();
  function update(t, camera) {
    uniforms.uTime.value = t;
    for (const s of mistSprites) {
      const u = s.userData;
      s.position.x = u.baseX + Math.sin(t * u.speed + u.phase) * 4.5;
      s.position.z = u.baseZ + Math.cos(t * u.speed * 0.8 + u.phase) * 4.5;
      s.position.y = u.baseY + Math.sin(t * 0.18 + u.phase) * 0.6;
    }
    // keep the shadow frustum around the camera
    if (sun.castShadow && camera) {
      sun.target.position.set(camera.position.x, th(camera.position.x, camera.position.z), camera.position.z);
      sun.position.copy(sun.target.position).addScaledVector(SUN_DIR, 90);
      sun.target.updateMatrixWorld();
    }
    motes.rotation.y = t * 0.004;
  }

  // ------------------------- soil darkening at the real bases of things -----
  {
    const OGS = 340;
    const half = GS * 0.5;
    const cell = GS / OGS;
    const field = new Float32Array(OGS * OGS);
    const stamp = (x, z, r, w) => {
      const cx = (x + half) / cell, cz = (z + half) / cell;
      const rr = Math.max(0.6, r / cell);
      const i0 = Math.max(0, Math.floor(cx - rr)), i1 = Math.min(OGS - 1, Math.ceil(cx + rr));
      const j0 = Math.max(0, Math.floor(cz - rr)), j1 = Math.min(OGS - 1, Math.ceil(cz + rr));
      for (let j = j0; j <= j1; j++) {
        for (let i = i0; i <= i1; i++) {
          const dx = i + 0.5 - cx, dz = j + 0.5 - cz;
          const d = Math.sqrt(dx * dx + dz * dz) / rr;
          if (d > 1) continue;
          const k = 1 - d * d;
          const o = j * OGS + i;
          field[o] = Math.min(1.5, field[o] + w * k * k);
        }
      }
    };
    for (const t of treeColliders) stamp(t.x, t.z, Math.max(2.4, t.r * 5.4), 1.0);
    for (const src of occSources) stamp(src.x, src.z, src.r * 1.6, 0.20);
    const sampleF = (x, z) => {
      const fx = (x + half) / cell - 0.5, fz = (z + half) / cell - 0.5;
      const i = Math.floor(fx), j = Math.floor(fz);
      const tx = fx - i, tz = fz - j;
      const g = (a, b) => field[Math.min(OGS - 1, Math.max(0, b)) * OGS + Math.min(OGS - 1, Math.max(0, a))];
      return (g(i, j) * (1 - tx) + g(i + 1, j) * tx) * (1 - tz) + (g(i, j + 1) * (1 - tx) + g(i + 1, j + 1) * tx) * tz;
    };
    const cDark = new THREE.Color('#2f3320');
    const cV = new THREE.Color();
    for (let i = 0; i < gp.count; i++) {
      const o = clamp(sampleF(gp.getX(i), gp.getZ(i)), 0, 1);
      cV.setRGB(gcol[i * 3], gcol[i * 3 + 1], gcol[i * 3 + 2]);
      cV.multiplyScalar(1 - 0.42 * o).lerp(cDark, 0.34 * o);
      gcol[i * 3] = cV.r; gcol[i * 3 + 1] = cV.g; gcol[i * 3 + 2] = cV.b;
    }
    groundGeo.attributes.color.needsUpdate = true;
  }

  // ------------------------------------------------------------- quality ----
  const base = {
    fern: fernMats.length,
    clump: clumpMats.length
  };
  function setQuality(level, rendererRef) {
    const preset = [
      { dpr: 1.0, shadow: false, dens: 0.42, mist: 0.35, shafts: false },
      { dpr: 1.15, shadow: 512, dens: 0.62, mist: 0.6, shafts: true },
      { dpr: 1.5, shadow: 1024, dens: 0.82, mist: 0.85, shafts: true },
      { dpr: 2.0, shadow: 2048, dens: 1.0, mist: 1.0, shafts: true }
    ][clamp(level, 0, 3)];
    const r = rendererRef || renderer;
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, preset.dpr));
    for (const c of cardMeshes) c.mesh.count = Math.max(24, Math.round(c.base * preset.dens));
    fernMesh.count = Math.max(150, Math.round(base.fern * preset.dens));
    clumpMesh.count = Math.max(200, Math.round(base.clump * preset.dens));
    mistSprites.forEach((s, i) => { s.visible = i < Math.round(mistSprites.length * preset.mist); });
    shafts.forEach((s) => { s.visible = preset.shafts; });
    if (preset.shadow) {
      sun.castShadow = true;
      if (sun.shadow.mapSize.x !== preset.shadow) {
        sun.shadow.mapSize.set(preset.shadow, preset.shadow);
        if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
      }
    } else {
      sun.castShadow = false;
    }
    return preset;
  }

  return {
    update, setQuality, uniforms, sun, sky, pathCurve,
    terrainHeight: (x, z) => th(x, z),
    treeColliders,
    stats: {
      trees: placements.length,
      fronds: frondBuckets.reduce((n, b) => n + b.m.length, 0),
      lichens: lichenBuckets.reduce((n, b) => n + b.m.length, 0),
      ferns: base.fern,
      clumps: base.clump
    },
    dispose() {
      for (const d of disposables) d.dispose && d.dispose();
    }
  };
}
