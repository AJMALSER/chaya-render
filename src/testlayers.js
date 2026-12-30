import { preparePeep } from './peeps.js';
const cv = document.getElementById('c'), ctx = cv.getContext('2d');
window.__errors = [];
(async () => {
  try {
    const prep = await preparePeep({ pose: 'standing/shirt-3', head: 'Shaved 1', facial: 'Moustache 3', faces: { closed: 'Calm' } });
    ctx.fillStyle = '#e8e4dc'; ctx.fillRect(0, 0, 1080, 1920);
    const info = [['bodyFill', prep.bodyFill], ['bodyInk', prep.bodyInk], ['headFill', prep.headImg], ['headInk', prep.headInk]]
      .map(([n, im]) => n + ' ' + im.naturalWidth + 'x' + im.naturalHeight).join(' | ');
    window.__info = info;
    ctx.fillStyle = '#000'; ctx.font = '20px sans-serif'; ctx.fillText(info, 20, 30);
    ctx.drawImage(prep.bodyFill, 20, 60, 500, 900);
    ctx.drawImage(prep.bodyInk, 540, 60, 500, 900);
    window.__ready = true;
  } catch (e) { window.__errors.push(String(e.stack || e)); window.__ready = true; }
})();
window.__renderFrame = () => {};
