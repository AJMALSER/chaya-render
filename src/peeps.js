// Hand-drawn cast from Open Peeps (Pablo Stanley, CC0 / public domain).
// Atoms: body pose, head, face, facial hair. Each atom is a white fill path plus a
// black line path, so recolouring is a string replace before rasterising: white ->
// the character's colour, black -> warm ink.
const POSE = '/assets/peeps/pose/';
const HEAD = '/assets/peeps/head/';
const FACE = '/assets/peeps/face/';
const FHAIR = '/assets/peeps/facial-hair/';
const PAD = 560, VW = 1645, VH = 3060, POSE_H = 2500;

const cache = new Map();

function recolour(svg, { fill, ink, dropFill }) {
  let s = svg;
  if (dropFill) s = s.replace(/#FFFFFF/gi, 'none');
  else if (fill) s = s.replace(/#FFFFFF/gi, fill);
  if (ink) s = s.replace(/#000000/gi, ink);
  return s;
}

function loadSvg(path) {
  if (!cache.has(path)) cache.set(path, fetch(path).then((r) => (r.ok ? r.text() : Promise.reject(new Error('404 ' + path)))));
  return cache.get(path);
}

async function imgFrom(text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'image/svg+xml' }));
  const img = new Image();
  img.src = url;
  await img.decode();
  return img;
}

export async function part(path, opts = {}) {
  return imgFrom(recolour(await loadSvg(path), opts));
}

// preload every atom a character can use, then compose synchronously per frame
export async function preparePeep(spec) {
  const { pose, head, facial, faces } = spec;
  const prep = { pose: POSE + pose + '.svg', head: HEAD + head + '.svg', facial: facial ? FHAIR + facial + '.svg' : null, faces: {} };
  prep.bodyFill = await part(prep.pose, { fill: '#ffffff', ink: '#ffffff' });
  prep.bodyInk = await part(prep.pose, { dropFill: true, ink: '#ffffff' });
  prep.headImg = await part(prep.head, { fill: '#ffffff', ink: '#ffffff' });
  prep.headInk = await part(prep.head, { dropFill: true, ink: '#ffffff' });
  if (prep.facial) {
    prep.facialFill = await part(prep.facial, { fill: '#ffffff', ink: '#ffffff' });
    prep.facialInk = await part(prep.facial, { dropFill: true, ink: '#ffffff' });
  }
  for (const [k, name] of Object.entries(faces || {})) prep.faces[k] = await part(FACE + name + '.svg', { ink: '#ffffff' });
  return prep;
}

function scratch(owner, key, w, h) {
  const c = owner[key] || (owner[key] = document.createElement('canvas'));
  if (c.width < w || c.height < h) { c.width = Math.max(c.width, w); c.height = Math.max(c.height, h); }
  const g = c.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, c.width, c.height);
  return { c, g };
}

function tintLayer(ctx, img, colour, dx, dy, dw, dh) {
  const { c, g } = scratch(tintLayer, '_t', Math.ceil(dw), Math.ceil(dh));
  g.drawImage(img, 0, 0, dw, dh);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = colour;
  g.fillRect(0, 0, dw, dh);
  g.globalCompositeOperation = 'source-over';
  ctx.drawImage(c, 0, 0, dw, dh, dx, dy, dw, dh);
}

function inkLayer(ctx, inkImg, clipImg, colour, dx, dy, dw, dh) {
  const { c, g } = scratch(inkLayer, '_t', Math.ceil(dw), Math.ceil(dh));
  g.drawImage(inkImg, 0, 0, dw, dh);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = colour;
  g.fillRect(0, 0, dw, dh);
  g.globalCompositeOperation = 'destination-in';
  g.drawImage(clipImg, 0, 0, dw, dh);
  g.globalCompositeOperation = 'source-over';
  ctx.drawImage(c, 0, 0, dw, dh, dx, dy, dw, dh);
}

export function composePeep(prep, cols, faceKey, ctx, W, H, mirror) {
  const k = (H / 2.05) / ((POSE_H + 545) / 1.72);       // peep units -> texture pixels
  const dw = VW * k, dh = VH * k;
  const footY = H - 0.055 * (H / 2.05);
  const dx = (W - dw) / 2;
  const dy = footY - (PAD + POSE_H) * k;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, W, H);
  ctx.save();
  if (mirror) { ctx.translate(W, 0); ctx.scale(-1, 1); }

  const ink = cols.ink || '#2a1a10';
  const B = cols.bands || { shirt: 1100, trouser: 2400 };

  // body: silhouette banded into shirt / mundu / legs / shoes, then the lines on top
  const { c: bc, g: bg } = scratch(composePeep, '_b', VW, VH);
  bg.drawImage(prep.bodyFill, 0, PAD, VW, POSE_H);
  bg.globalCompositeOperation = 'source-atop';
  const bands = [
    [0, PAD + B.shirt, cols.cloth],
    [PAD + B.shirt, PAD + B.trouser, cols.mundu || cols.cloth2 || cols.cloth],
    [PAD + B.trouser, PAD + 2445, cols.legs || cols.skin],
    [PAD + 2445, VH, cols.shoe || '#241c14'],
  ];
  for (const [y0, y1, col] of bands) { bg.fillStyle = col; bg.fillRect(0, y0, VW, y1 - y0); }
  bg.globalCompositeOperation = 'source-over';
  ctx.drawImage(bc, dx, dy, dw, dh);
  inkLayer(ctx, prep.bodyInk, prep.bodyFill, ink, dx, dy + PAD * k, VW * k, POSE_H * k);

  // head
  const hx = 515, hy = PAD + 10 - 505;
  const hdx = dx + hx * k, hdy = dy + hy * k;
  const hw = prep.headImg.width * k, hh2 = prep.headImg.height * k;
  tintLayer(ctx, prep.headImg, cols.skin, hdx, hdy, hw, hh2);
  inkLayer(ctx, prep.headInk, prep.headImg, ink, hdx, hdy, hw, hh2);

  // facial hair: a third of the atom, sitting on the upper lip
  if (prep.facial) {
    const fs = 0.32;
    const fw = prep.facialFill.width * fs * k, fh = prep.facialFill.height * fs * k;
    const fdx = hdx + 267 * k - fw / 2, fdy = hdy + 424 * k - fh / 2;
    tintLayer(ctx, prep.facialFill, cols.hair, fdx, fdy, fw, fh);
    inkLayer(ctx, prep.facialInk, prep.facialFill, ink, fdx, fdy, fw, fh);
  }

  // face
  const face = prep.faces[faceKey] || prep.faces.closed || Object.values(prep.faces)[0];
  if (face) {
    const fs = 1.30;
    const fw = face.width * fs * k, fh = face.height * fs * k;
    const fdx = hdx + 267 * k - fw / 2, fdy = hdy + 355 * k - fh / 2;
    tintLayer(ctx, face, ink, fdx, fdy, fw, fh);
  }
  ctx.restore();
}

export const POSES = {
  stand: 'standing/shirt-3', blazer: 'standing/blazer-3', ease: 'standing/easing-1',
  arms: 'standing/crossed_arms-1', point: 'standing/pointing_finger-1',
  walk1: 'standing/walking-1', walk2: 'standing/walking-2', walk3: 'standing/walking-3',
  rest: 'standing/resting-1', rest2: 'standing/resting-2', shirt2: 'standing/shirt-2',
  shirt4: 'standing/shirt-4', dots: 'standing/polka_dots',
};
