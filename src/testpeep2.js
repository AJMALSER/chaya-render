import { preparePeep, composePeep } from './peeps.js';
const cv = document.getElementById('c'), ctx = cv.getContext('2d');
window.__errors = [];
(async () => {
  try {
    const prep = await preparePeep({ pose: 'standing/resting-1', head: 'Shaved 1', facial: 'Moustache 3', faces: { closed: 'Calm', open: 'Explaining', smile: 'Smile' } });
    window.__keys = Object.keys(prep.faces).join(',') + ' | ' + Object.entries(prep.faces).map(([k,v]) => k + ':' + v.width + 'x' + v.height).join(' ');
    const cols = { skin: '#8a5b3a', cloth: '#d8cdb6', mundu: '#efe7d2', legs: '#8a5b3a', hair: '#241a12', ink: '#2a1a10' };
    ctx.fillStyle = '#3a3b42'; ctx.fillRect(0, 0, 1080, 1920);
    const a = document.createElement('canvas'); a.width = 1024; a.height = 2048;
    composePeep(prep, cols, 'closed', a.getContext('2d'), 1024, 2048, false);
    ctx.drawImage(a, 20, 20, 500, 1000);
    const b = document.createElement('canvas'); b.width = 1024; b.height = 2048;
    composePeep(prep, cols, 'open', b.getContext('2d'), 1024, 2048, true);
    ctx.drawImage(b, 540, 20, 500, 1000);
    window.__ready = true;
  } catch (e) { window.__errors.push(String(e.stack || e)); window.__ready = true; }
})();
window.__renderFrame = () => {};
