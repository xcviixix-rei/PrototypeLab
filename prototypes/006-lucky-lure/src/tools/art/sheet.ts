// Dev contact sheet: every sprite at 4x (open /artsheet.html on the dev server).
import { SPECIES } from '../../src/data/species';
import { fishFrames } from '../../src/r2d/fishart';

const S = 2.5;
const ids = SPECIES.map(s => s.id);
const cols = 6, cw = 80, ch = 44;
const cv = document.getElementById('sheet') as HTMLCanvasElement;
cv.width = cols * cw; cv.height = Math.ceil(ids.length / cols) * ch + 4;
cv.style.width = cv.width * S + 'px';
const x = cv.getContext('2d')!;
x.imageSmoothingEnabled = false;
x.fillStyle = '#3a6a8a'; x.fillRect(0, 0, cv.width, cv.height);
let t = 0;
const draw = () => {
  x.fillStyle = '#3a6a8a'; x.fillRect(0, 0, cv.width, cv.height);
  ids.forEach((id, i) => {
    const f = fishFrames(id)[Math.floor(t * 8) % 4];
    const X = (i % cols) * cw, Y = Math.floor(i / cols) * ch;
    x.fillStyle = (i % 2) ? '#356282' : '#3a6a8a'; x.fillRect(X, Y, cw, ch);
    x.drawImage(f, X + Math.round((cw - f.width) / 2), Y + Math.round((ch - 8 - f.height) / 2));
    x.fillStyle = '#ffffff'; x.font = '6px monospace'; x.fillText(id, X + 2, Y + ch - 3);
  });
  t += 1 / 60;
  requestAnimationFrame(draw);
};
draw();
