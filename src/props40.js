// The objects the film actually needs in frame. Built from primitives so they match the cast's
// low-poly language, and placed relative to the shop so they line up shot to shot.
import * as THREE from 'three';

const M = (o) => new THREE.MeshStandardMaterial(o);

const GLASS_MAT = () => M({ color: 0xdfe6e4, roughness: 0.12, metalness: 0.0, transparent: true, opacity: 0.34, envMapIntensity: 1.4, side: THREE.DoubleSide });
const TEA_MAT = () => M({ color: 0x8a4a1e, roughness: 0.25, metalness: 0.0, transparent: true, opacity: 0.85 });

export function teaGlass(scale = 1) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.033, 0.105, 14, 1, true), GLASS_MAT());
  body.position.y = 0.052; g.add(body);
  const tea = new THREE.Mesh(new THREE.CylinderGeometry(0.037, 0.031, 0.082, 14), TEA_MAT());
  tea.position.y = 0.045; g.add(tea);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.033, 0.006, 14), GLASS_MAT());
  base.position.y = 0.003; g.add(base);
  g.scale.setScalar(scale);
  return g;
}

export function steam(count = 18, spread = 0.030, height = 0.42) {
  const g = new THREE.Group();
  const tex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d');
    const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,0.85)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const parts = [];
  for (let i = 0; i < count; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0.0, depthWrite: false, color: 0xf2f6f7 }));
    s.scale.setScalar(0.07 + Math.random() * 0.05);
    // a plume, not a bead necklace: every puff is spread evenly along the column and each one is
    // wider than the gap to the next, so the sprites overlap into one soft ribbon that thins as it
    // rises. The old spacing left air between them and the column read as separate white dots.
    s.userData = { ph: i / count, dx: (Math.random() - 0.5) * spread, sp: 0.34 };
    g.add(s); parts.push(s);
  }
  g.userData.tick = (t) => {
    for (const s of parts) {
      const u = ((t * s.userData.sp + s.userData.ph) % 1);
      s.position.set(s.userData.dx * u * 2.2, u * height, s.userData.dx * u);
      s.scale.setScalar(0.075 + u * 0.16);
      s.material.opacity = 0.17 * Math.sin(Math.PI * Math.min(1, u * 1.05)) * (1 - u * 0.55);
    }
  };
  return g;
}

export function bench(len = 2.1) {
  const g = new THREE.Group();
  const wood = M({ color: 0x6b5540, roughness: 0.85 });
  const seat = new THREE.Mesh(new THREE.BoxGeometry(len, 0.07, 0.42), wood);
  seat.position.y = 0.44; g.add(seat);
  for (const s of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.44, 0.36), wood);
    leg.position.set(s * (len / 2 - 0.16), 0.22, 0); g.add(leg);
  }
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}

export function umbrella() {
  const g = new THREE.Group();
  const cloth = M({ color: 0x14171a, roughness: 0.55, side: THREE.DoubleSide });
  const canopy = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.26, 12, 1, true), cloth);
  canopy.position.y = 1.02; g.add(canopy);
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.0, 8), M({ color: 0x2a2a2a, roughness: 0.5, metalness: 0.4 }));
  stick.position.y = 0.55; g.add(stick);
  const hook = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.011, 6, 12, Math.PI), M({ color: 0x2a2a2a, roughness: 0.4, metalness: 0.5 }));
  hook.position.y = 0.05; hook.rotation.z = Math.PI / 2; g.add(hook);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

export function sack() {
  const g = new THREE.Group();
  const jute = M({ color: 0x9a8256, roughness: 0.95 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), jute);
  body.scale.set(1, 0.85, 0.75); body.position.y = 0.24; g.add(body);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.16, 0.16, 10), jute);
  neck.position.y = 0.48; g.add(neck);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}

export function ledger() {
  const g = new THREE.Group();
  const cover = M({ color: 0x8a3a2a, roughness: 0.8 });
  const paper = M({ color: 0xd8cfb4, roughness: 0.95 });
  const b = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.022, 0.28), cover);
  b.position.y = 0.011; g.add(b);
  const p = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.020, 0.27), paper);
  p.position.y = 0.014; g.add(p);
  return g;
}

export function coin() {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.0135, 0.0135, 0.0022, 20),
    M({ color: 0xb08a3c, roughness: 0.42, metalness: 0.85 }));
  m.castShadow = true;
  return m;
}

export function phone() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.008, 0.125), M({ color: 0x1a1c1e, roughness: 0.45, metalness: 0.3 }));
  g.add(body);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.052, 0.095), M({ color: 0x9fb6c8, emissive: 0x6f8fa8, emissiveIntensity: 1.6, roughness: 0.2 }));
  screen.rotation.x = -Math.PI / 2; screen.position.y = 0.0045; g.add(screen);
  return g;
}

// Varkey's black car: a long saloon, glass you can see through only when the window is down.
export function car() {
  const g = new THREE.Group();
  const paint = M({ color: 0x0e1012, roughness: 0.22, metalness: 0.65, envMapIntensity: 1.3 });
  const glass = M({ color: 0x0d1318, roughness: 0.08, metalness: 0.5, transparent: true, opacity: 0.72 });
  const chrome = M({ color: 0xb9bfc2, roughness: 0.28, metalness: 0.9 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.62, 4.6), paint); body.position.y = 0.72; g.add(body);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.52, 2.3), paint); cabin.position.set(0, 1.22, -0.25); g.add(cabin);
  const wind = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.46, 0.06), glass); wind.position.set(0, 1.24, 0.92); wind.rotation.x = 0.34; g.add(wind);
  const rear = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.44, 0.06), glass); rear.position.set(0, 1.24, -1.42); rear.rotation.x = -0.30; g.add(rear);
  for (const s of [-1, 1]) {
    const side = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.40, 2.1), glass);
    side.position.set(s * 0.865, 1.24, -0.25); g.add(side);
  }
  for (const zz of [1.45, -1.45]) for (const s of [-1, 1]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.24, 16), M({ color: 0x101214, roughness: 0.95 }));
    w.rotation.z = Math.PI / 2; w.position.set(s * 0.9, 0.34, zz); g.add(w);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.25, 12), chrome);
    hub.rotation.z = Math.PI / 2; hub.position.set(s * 0.9, 0.34, zz); g.add(hub);
  }
  for (const s of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.CircleGeometry(0.10, 14), M({ color: 0xfff4dc, emissive: 0xffeccc, emissiveIntensity: 2.2 }));
    hl.position.set(s * 0.6, 0.80, 2.31); g.add(hl);
  }
  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.20, 0.06), chrome); grille.position.set(0, 0.80, 2.30); g.add(grille);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}

export function jeep() {
  const g = new THREE.Group();
  const paint = M({ color: 0x2b3324, roughness: 0.6, metalness: 0.25 });
  const dark = M({ color: 0x101314, roughness: 0.8 });
  const chrome = M({ color: 0x9aa0a3, roughness: 0.35, metalness: 0.7 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.78, 3.45), paint); body.position.y = 0.86; g.add(body);
  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.30, 1.05), paint); hood.position.set(0, 1.34, 1.15); g.add(hood);
  const tub = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.46, 1.90), paint); tub.position.set(0, 1.46, -0.65); g.add(tub);
  const gr = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.52, 0.07), dark); gr.position.set(0, 1.10, 1.74); g.add(gr);
  const bumper = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.16, 0.16), chrome); bumper.position.set(0, 0.62, 1.80); g.add(bumper);
  const lamps = [];
  for (const s of [-1, 1]) {
    const l = new THREE.Mesh(new THREE.CircleGeometry(0.135, 16), M({ color: 0xfff3d4, emissive: 0xffe9b8, emissiveIntensity: 3.4, roughness: 0.2 }));
    l.position.set(s * 0.52, 1.20, 1.79); g.add(l); lamps.push(l);
    const pl = new THREE.PointLight(0xffe6b8, 2.4, 22, 2);
    pl.position.set(s * 0.52, 1.20, 2.0); g.add(pl);
  }
  for (const zz of [1.20, -1.15]) for (const s of [-1, 1]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.26, 16), M({ color: 0x121416, roughness: 0.94 }));
    w.rotation.z = Math.PI / 2; w.position.set(s * 0.86, 0.44, zz); g.add(w);
  }
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  g.userData.lamps = lamps;
  return g;
}

// Rain running down a pane of glass, for the shots framed through a windscreen or window.
export function rainGlass() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 1024;
  const g2 = c.getContext('2d');
  g2.clearRect(0, 0, 512, 1024);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.4),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.5, depthWrite: false }));
  const drops = [];
  for (let i = 0; i < 70; i++) drops.push({ x: Math.random() * 512, y: Math.random() * 1024, r: 1.5 + Math.random() * 4, v: 12 + Math.random() * 40 });
  mesh.userData.tick = (t) => {
    g2.clearRect(0, 0, 512, 1024);
    g2.fillStyle = 'rgba(220,235,240,0.5)';
    for (const d of drops) {
      const y = (d.y + t * d.v) % 1024;
      g2.beginPath(); g2.ellipse(d.x, y, d.r * 0.7, d.r * 1.5, 0, 0, 7); g2.fill();
      g2.fillRect(d.x - d.r * 0.2, y, d.r * 0.4, Math.min(60, d.r * 8));
    }
    tex.needsUpdate = true;
  };
  return mesh;
}

// The memory flash: a hard white bloom over the frame, used twice in the film.
export function flash() {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(30, 40),
    new THREE.MeshBasicMaterial({ color: 0xfff4e2, transparent: true, opacity: 0, depthTest: false }));
  m.renderOrder = 999;
  return m;
}

// The brass kettle that pours the tea, and the tumbler it pours into.
export function kettle() {
  const g = new THREE.Group();
  const brass = M({ color: 0x9a7638, roughness: 0.34, metalness: 0.85, envMapIntensity: 1.2 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 10), brass);
  body.scale.set(1, 0.85, 1); body.position.y = 0.085; g.add(body);
  const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.020, 0.13, 8), brass);
  spout.position.set(0.10, 0.10, 0); spout.rotation.z = -0.9; g.add(spout);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.009, 6, 14, Math.PI), brass);
  handle.position.set(-0.07, 0.13, 0); handle.rotation.z = -0.4; g.add(handle);
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.02, 12), brass);
  lid.position.y = 0.155; g.add(lid);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

export function envelope() {
  const g = new THREE.Group();
  const paper = M({ color: 0xd9cfae, roughness: 0.92 });
  const b = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.012, 0.13), paper);
  b.castShadow = true; g.add(b);
  return g;
}

export const PROP = {
  envelope: (scene) => { const g = envelope(); scene.add(g); return g; },
  kettle: (scene) => { const g = kettle(); scene.add(g); return g; },
  glass: (scene) => { const g = teaGlass(); scene.add(g); return g; },
  steam: (scene) => { const g = steam(); scene.add(g); return g; },
  bench: (scene) => { const g = bench(); scene.add(g); return g; },
  umbrella: (scene) => { const g = umbrella(); scene.add(g); return g; },
  sack: (scene) => { const g = sack(); scene.add(g); return g; },
  ledger: (scene) => { const g = ledger(); scene.add(g); return g; },
  coin: (scene) => { const g = coin(); scene.add(g); return g; },
  phone: (scene) => { const g = phone(); scene.add(g); return g; },
  car: (scene) => { const g = car(); scene.add(g); return g; },
  jeep: (scene) => { const g = jeep(); scene.add(g); return g; },
  rainGlass: (scene) => { const g = rainGlass(); scene.add(g); return g; },
  flash: (scene) => { const g = flash(); scene.add(g); return g; },
};
