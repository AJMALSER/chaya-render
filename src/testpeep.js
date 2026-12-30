import { drawPeep, POSES } from './peeps.js';
const W = 1080, H = 1920;
const cv = document.getElementById('c');
const ctx = cv.getContext('2d');
ctx.fillStyle = '#33343a'; ctx.fillRect(0, 0, W, H);
window.__errors = [];
const SPECS = [
  { pose: POSES.stand, head: 'Afro', face: 'Smile', cols: { skin: '#8a5b3a', cloth: '#d8cdb6', mundu: '#efe7d2', legs: '#8a5b3a', hair: '#241a12', ink: '#2a1a10' } },
  { pose: POSES.blazer1, head: 'Bangs', face: 'Calm', cols: { skin: '#6d4a33', cloth: '#1c1e24', mundu: '#141519', legs: '#141519', hair: '#141210', ink: '#20140e' } },
  { pose: POSES.lean, head: 'Bun', face: 'Awe', facial: 'Full 2', cols: { skin: '#6a4830', cloth: '#cfc6ae', mundu: '#e6ddc4', legs: '#6a4830', hair: '#cfccc2', ink: '#2a1a10' } },
  { pose: POSES.point, head: 'Bantu Knots', face: 'Angry with Fang', cols: { skin: '#6f4a2f', cloth: '#3f4a3c', mundu: '#262b22', legs: '#262b22', hair: '#0e0c0b', ink: '#1c120c' } },
];
async function boot() {
  try {
    for (let i = 0; i < SPECS.length; i++) {
      const x = 30 + (i % 2) * 520, y = 40 + Math.floor(i / 2) * 900;
      const img = await drawPeep(SPECS[i]);
      ctx.drawImage(img, x, y, 500, 500 * img.height / img.width);
    }
    window.__ready = true;
  } catch (e) { window.__errors.push(String(e.stack || e)); window.__ready = true; }
}
window.__renderFrame = () => {};
boot();
