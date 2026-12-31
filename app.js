const el = (id) => document.getElementById(id);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
let toastTimer;
function notify(message) {
  el('toast').textContent = message;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el('toast').textContent = ''; }, 2800);
}

function setTheme(light) {
  document.documentElement.classList.toggle('light', light);
  el('theme').setAttribute('aria-pressed', String(light));
}
try { setTheme(localStorage.getItem('lab-theme') === 'light'); } catch {}
el('theme').onclick = () => {
  const light = !document.documentElement.classList.contains('light');
  setTheme(light);
  try { localStorage.setItem('lab-theme', light ? 'light' : 'dark'); } catch {}
};

const field = el('particles');
const fieldContext = field.getContext('2d');
const dots = Array.from({ length: 160 }, () => ({
  x: Math.random(), y: Math.random(), vx: (Math.random() - .5) * .002, vy: (Math.random() - .5) * .002
}));
let pointer = null;
let paused = reduced;
let animation = 0;
function drawField() {
  const width = field.clientWidth;
  const height = field.clientHeight;
  const scale = Math.min(devicePixelRatio || 1, 2);
  if (field.width !== Math.round(width * scale) || field.height !== Math.round(height * scale)) {
    field.width = Math.round(width * scale);
    field.height = Math.round(height * scale);
  }
  fieldContext.setTransform(scale, 0, 0, scale, 0, 0);
  fieldContext.clearRect(0, 0, width, height);
  const hue = Number(el('hue').value);
  const glow = fieldContext.createRadialGradient(width * .55, height * .48, 4, width * .55, height * .48, Math.max(width, height) * .6);
  glow.addColorStop(0, 'hsl(' + hue + ' 55% 25%)');
  glow.addColorStop(1, '#0c0a18');
  fieldContext.fillStyle = glow;
  fieldContext.fillRect(0, 0, width, height);
  const visible = dots.slice(0, Number(el('density').value));
  for (const [index, dot] of visible.entries()) {
    if (!paused) {
      const dx = pointer ? pointer.x - dot.x : 0;
      const dy = pointer ? pointer.y - dot.y : 0;
      const gravity = pointer && Math.hypot(dx, dy) < .28 ? .012 : 0;
      dot.x = (dot.x + dot.vx + dx * gravity + 1) % 1;
      dot.y = (dot.y + dot.vy + dy * gravity + 1) % 1;
    }
    const x = dot.x * width;
    const y = dot.y * height;
    for (let other = 0; other < index; other += 1) {
      const b = visible[other];
      const distance = Math.hypot(x - b.x * width, y - b.y * height);
      if (distance > 74) continue;
      fieldContext.strokeStyle = 'hsla(' + hue + ',90%,76%,' + (1 - distance / 74) * .34 + ')';
      fieldContext.beginPath();
      fieldContext.moveTo(x, y);
      fieldContext.lineTo(b.x * width, b.y * height);
      fieldContext.stroke();
    }
    fieldContext.fillStyle = 'hsl(' + ((hue + index) % 360) + ' 95% 80%)';
    fieldContext.beginPath();
    fieldContext.arc(x, y, index % 7 === 0 ? 2.7 : 1.35, 0, Math.PI * 2);
    fieldContext.fill();
  }
}
function animate() {
  drawField();
  if (!paused) animation = requestAnimationFrame(animate);
}
function paintIfPaused() { if (paused) drawField(); }
function updatePause() {
  el('pause').textContent = paused ? '播放' : '暂停';
  el('pause').setAttribute('aria-pressed', String(paused));
}
el('pause').onclick = () => {
  paused = !paused;
  cancelAnimationFrame(animation);
  updatePause();
  animate();
};
field.onpointermove = (event) => {
  const box = field.getBoundingClientRect();
  pointer = { x: (event.clientX - box.left) / box.width, y: (event.clientY - box.top) / box.height };
};
field.onpointerleave = () => { pointer = null; };
el('density').oninput = paintIfPaused;
el('hue').oninput = paintIfPaused;
addEventListener('resize', paintIfPaused);
updatePause();
animate();

const canvas = el('paint');
const pen = canvas.getContext('2d');
const history = [];
let drawing = null;
function snapshot() {
  history.push(pen.getImageData(0, 0, canvas.width, canvas.height));
  if (history.length > 20) history.shift();
}
function point(event) {
  const box = canvas.getBoundingClientRect();
  return [(event.clientX - box.left) * canvas.width / box.width, (event.clientY - box.top) * canvas.height / box.height];
}
canvas.onpointerdown = (event) => {
  if (drawing !== null || event.button !== 0) return;
  canvas.setPointerCapture(event.pointerId);
  drawing = event.pointerId;
  snapshot();
  const [x, y] = point(event);
  pen.lineWidth = Number(el('stroke').value);
  pen.lineCap = 'round';
  pen.fillStyle = pen.strokeStyle = el('ink').value;
  pen.beginPath();
  pen.arc(x, y, pen.lineWidth / 2, 0, 2 * Math.PI);
  pen.fill();
  pen.beginPath();
  pen.moveTo(x, y);
};
canvas.onpointermove = (event) => {
  if (drawing !== event.pointerId) return;
  const [x, y] = point(event);
  pen.lineTo(x, y);
  pen.stroke();
  pen.beginPath();
  pen.moveTo(x, y);
};
canvas.onlostpointercapture = () => { drawing = null; };
el('undo').onclick = () => {
  const previous = history.pop();
  if (previous) pen.putImageData(previous, 0, 0);
};
el('clear').onclick = () => {
  snapshot();
  pen.clearRect(0, 0, canvas.width, canvas.height);
};
function download(url, name) {
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
}
function downloadBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  download(url, name);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
el('png').onclick = () => canvas.toBlob((blob) => {
  if (blob) downloadBlob(blob, '实验室画板.png');
}, 'image/png');

function updateGradient() {
  const gradient = 'linear-gradient(' + el('angle').value + 'deg, ' + el('color-a').value + ', ' + el('color-b').value + ')';
  el('gradient').style.background = gradient;
  el('css-value').textContent = 'background: ' + gradient + ';';
}
['angle', 'color-a', 'color-b'].forEach((id) => { el(id).oninput = updateGradient; });
el('random').onclick = () => {
  for (const id of ['color-a', 'color-b']) {
    el(id).value = '#' + Math.floor(Math.random() * 0x1000000).toString(16).padStart(6, '0');
  }
  updateGradient();
};
el('copy-css').onclick = async () => {
  try {
    await navigator.clipboard.writeText(el('css-value').textContent);
    notify('CSS 已复制');
  } catch {
    notify('复制权限不可用，可手动选择 CSS。');
  }
};
updateGradient();

let audioContext;
const keyboard = 'asdfghjk';
const notes = ['C4', 'D4', 'E4', 'F4', 'G4', 'A4', 'B4', 'C5'];
const semitones = [-9, -7, -5, -4, -2, 0, 2, 3];
const keyButtons = notes.map((name, index) => {
  const button = document.createElement('button');
  button.textContent = keyboard[index].toUpperCase();
  button.setAttribute('aria-label', name + '，键盘 ' + button.textContent);
  button.onclick = () => playNote(index);
  el('keys').append(button);
  return button;
});
async function playNote(index) {
  const AudioEngine = window.AudioContext || window.webkitAudioContext;
  if (!AudioEngine) {
    notify('当前浏览器不支持合成器。');
    return;
  }
  audioContext ??= new AudioEngine();
  try { await audioContext.resume(); } catch {
    notify('当前浏览器无法播放声音。');
    return;
  }
  const oscillator = audioContext.createOscillator();
  const volume = audioContext.createGain();
  const time = audioContext.currentTime;
  oscillator.frequency.value = 440 * 2 ** (semitones[index] / 12);
  oscillator.type = el('wave').value;
  volume.gain.setValueAtTime(.0001, time);
  volume.gain.exponentialRampToValueAtTime(.12, time + .02);
  volume.gain.exponentialRampToValueAtTime(.0001, time + .35);
  oscillator.connect(volume).connect(audioContext.destination);
  oscillator.start(time);
  oscillator.stop(time + .36);
  const button = keyButtons[index];
  button.classList.add('active');
  setTimeout(() => button.classList.remove('active'), 170);
  el('note').textContent = notes[index] + ' · ' + oscillator.frequency.value.toFixed(1) + ' Hz';
}
el('keys').onkeydown = (event) => {
  const index = keyboard.indexOf(event.key.toLowerCase());
  if (event.key.length === 1 && index >= 0 && !event.repeat) playNote(index);
};

let samples = [];
function updateSignal() {
  const mode = el('signal').value;
  samples = Array.from({ length: 42 }, (_, index) => {
    if (mode === 'pulse') return index % 15 < 5 ? .82 : -.65;
    if (mode === 'noise') return Math.random() * 2 - 1;
    return Math.sin(index * .33);
  });
  el('plot').setAttribute('points', samples.map((value, index) => (index * 10 + 5) + ',' + (60 - value * 48)).join(' '));
  el('stats').textContent = '采样 ' + samples.length + ' 点 · 峰值 ' + Math.max(...samples.map(Math.abs)).toFixed(2);
}
el('signal').onchange = updateSignal;
el('csv').onclick = () => {
  const rows = samples.map((value, index) => index + ',' + value.toFixed(5));
  downloadBlob(new Blob([['sample,value', ...rows].join('\n')], { type: 'text/csv' }), 'signal.csv');
};
updateSignal();

let remaining = 300000;
let deadline = 0;
let tick = 0;
function showTimer() {
  const seconds = Math.ceil(remaining / 1000);
  el('timer').textContent = [Math.floor(seconds / 60), seconds % 60].map((part) => String(part).padStart(2, '0')).join(':');
}
function stopTimer() {
  clearInterval(tick);
  tick = 0;
  el('start').textContent = '开始';
  el('minutes').disabled = false;
}
function updateTimer() {
  remaining = Math.max(0, deadline - Date.now());
  showTimer();
  if (remaining === 0) {
    stopTimer();
    notify('计时完成');
  }
}
function resetTimer() {
  stopTimer();
  const minutes = Math.min(120, Math.max(1, Number(el('minutes').value) || 5));
  el('minutes').value = minutes;
  remaining = minutes * 60000;
  showTimer();
}
el('start').onclick = () => {
  if (tick) {
    updateTimer();
    stopTimer();
    return;
  }
  if (!remaining) resetTimer();
  deadline = Date.now() + remaining;
  el('start').textContent = '暂停';
  el('minutes').disabled = true;
  tick = setInterval(updateTimer, 200);
};
el('reset').onclick = resetTimer;
el('minutes').onchange = resetTimer;

const planets = ['水星', '金星', '地球', '火星', '木星', '土星', '天王星', '海王星'];
function renderPlanets() {
  const query = el('search').value.trim();
  const visible = planets.filter((name) => name.includes(query));
  if (el('sort').value === 'far') visible.reverse();
  el('items').replaceChildren(...(visible.length ? visible : ['没有匹配项']).map((name) => {
    const row = document.createElement('li');
    row.textContent = name;
    return row;
  }));
}
el('search').oninput = renderPlanets;
el('sort').onchange = renderPlanets;
renderPlanets();

el('open').onclick = () => el('modal').showModal();
el('toast-button').onclick = () => notify('提示组件已触发');
el('progress-input').oninput = (event) => {
  el('progress').value = event.target.value;
  el('percent').textContent = event.target.value + '%';
};
