(() => {
  const get = (id) => document.getElementById(id);
  const value = (id) => Number(get(id).value);
  const clamp = (number, min, max) => Math.max(min, Math.min(max, number));
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const circle = Math.PI * 2;

  function surface(id, render) {
    const canvas = get(id);
    const context = canvas.getContext('2d');
    if (!context) return;
    let width = 0;
    let height = 0;
    let frame = 0;
    let last = null;
    let visible = false;
    let running = false;
    function paint(delta = 0) {
      if (width && height) render(context, width, height, delta);
    }
    function loop(time) {
      frame = 0;
      paint(last === null ? 0 : Math.min((time - last) / 1000, .033));
      last = time;
      if (running && visible) frame = requestAnimationFrame(loop);
    }
    function sync() {
      if (running && visible && !frame) {
        last = null;
        frame = requestAnimationFrame(loop);
      } else if ((!running || !visible) && frame) {
        cancelAnimationFrame(frame);
        frame = 0;
      }
    }
    new ResizeObserver(() => {
      const scale = Math.min(devicePixelRatio || 1, 2);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      context.setTransform(scale, 0, 0, scale, 0, 0);
      paint();
    }).observe(canvas);
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    }).observe(canvas);
    return { canvas, paint, run(active) { running = active; sync(); } };
  }

  function toggle(button, active, stopLabel, startLabel) {
    button.textContent = active ? stopLabel : startLabel;
    button.setAttribute('aria-pressed', String(active));
  }

  const orbit = { yaw: .35, pitch: -.55, spinning: !reducedMotion };
  const mesh = [];
  const rings = 32;
  const segments = 14;
  function vertex(u, v) {
    const angle = u / rings * circle;
    const tube = v / segments * circle;
    const radius = 1 + .34 * Math.cos(tube);
    return [radius * Math.cos(angle), .34 * Math.sin(tube), radius * Math.sin(angle)];
  }
  for (let u = 0; u < rings; u += 1) {
    for (let v = 0; v < segments; v += 1) {
      mesh.push([vertex(u, v), vertex(u + 1, v), vertex(u + 1, v + 1), vertex(u, v + 1)]);
    }
  }

  function drawOrbit(ctx, width, height, delta) {
    orbit.yaw += delta * .58;
    const sineYaw = Math.sin(orbit.yaw);
    const cosineYaw = Math.cos(orbit.yaw);
    const sinePitch = Math.sin(orbit.pitch);
    const cosinePitch = Math.cos(orbit.pitch);
    const scale = Math.min(width, height) * .32 * value('orbit-zoom') / 100;
    ctx.fillStyle = '#0c0a18';
    ctx.fillRect(0, 0, width, height);
    const faces = mesh.map((face, index) => {
      const points = face.map(([x, y, z]) => {
        const depth = z * cosineYaw - x * sineYaw;
        const rotatedX = x * cosineYaw + z * sineYaw;
        const rotatedY = y * cosinePitch - depth * sinePitch;
        const rotatedZ = y * sinePitch + depth * cosinePitch;
        const perspective = 4.8 / (4.8 - rotatedZ);
        return [width / 2 + rotatedX * perspective * scale, height / 2 + rotatedY * perspective * scale, rotatedZ];
      });
      return { index, points, depth: points.reduce((sum, point) => sum + point[2], 0) / 4 };
    });
    faces.sort((a, b) => a.depth - b.depth);
    const solid = get('orbit-mode').value === 'solid';
    for (const { index, points, depth } of faces) {
      ctx.beginPath();
      points.forEach(([x, y], corner) => corner ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
      ctx.closePath();
      const hue = 190 + Math.floor(index / segments) * 4;
      if (solid) {
        ctx.fillStyle = 'hsl(' + hue + ' 78% ' + (42 + depth * 15) + '%)';
        ctx.fill();
      }
      ctx.lineWidth = solid ? .65 : 1;
      ctx.strokeStyle = solid ? '#e8ddff60' : 'hsla(' + hue + ',90%,72%,' + (.32 + (depth + 1.4) * .18) + ')';
      ctx.stroke();
    }
  }

  const view = surface('orbit-canvas', drawOrbit);
  function setSpin(active) {
    orbit.spinning = active;
    view.run(active);
    toggle(get('orbit-spin'), active, '暂停旋转', '自动旋转');
  }
  setSpin(orbit.spinning);
  let orbitDrag = null;
  view.canvas.onpointerdown = (event) => {
    if (orbitDrag || event.button !== 0) return;
    view.canvas.setPointerCapture(event.pointerId);
    orbitDrag = { id: event.pointerId, x: event.clientX, y: event.clientY };
    setSpin(false);
  };
  function rotate(x, y) {
    orbit.yaw += x;
    orbit.pitch = clamp(orbit.pitch + y, -1.55, 1.55);
    view.paint();
  }
  view.canvas.onpointermove = (event) => {
    if (orbitDrag?.id !== event.pointerId) return;
    rotate((event.clientX - orbitDrag.x) * .012, (event.clientY - orbitDrag.y) * .012);
    orbitDrag.x = event.clientX;
    orbitDrag.y = event.clientY;
  };
  view.canvas.onlostpointercapture = () => { orbitDrag = null; };
  function zoom(change) {
    get('orbit-zoom').value = clamp(value('orbit-zoom') + change, 65, 145);
    view.paint();
  }
  view.canvas.addEventListener('wheel', (event) => {
    if (document.activeElement !== view.canvas && !event.shiftKey) return;
    event.preventDefault();
    zoom(-Math.sign(event.deltaY) * 5);
  }, { passive: false });
  view.canvas.onclick = () => view.canvas.focus({ preventScroll: true });
  view.canvas.onkeydown = (event) => {
    const directions = { ArrowLeft: [-.12, 0], ArrowRight: [.12, 0], ArrowUp: [0, -.12], ArrowDown: [0, .12] };
    const direction = directions[event.key];
    if (direction) {
      event.preventDefault();
      setSpin(false);
      rotate(...direction);
    } else if (['+', '=', '-'].includes(event.key)) {
      event.preventDefault();
      zoom(event.key === '-' ? -5 : 5);
    }
  };
  get('orbit-help').textContent = '拖拽旋转。点击画布后用滚轮缩放，也可用方向键和 + / − 操作。';
  get('orbit-mode').onchange = () => view.paint();
  get('orbit-zoom').oninput = () => view.paint();
  get('orbit-spin').onclick = () => setSpin(!orbit.spinning);
  get('orbit-reset').onclick = () => {
    orbit.yaw = .35;
    orbit.pitch = -.55;
    get('orbit-zoom').value = 100;
    view.paint();
  };

  const world = { width: 640, height: 400, balls: [], held: null, running: !reducedMotion };
  const maxBalls = 24;
  const stepSize = 1 / 120;
  let accumulated = 0;
  function hitWalls(ball, bounce) {
    if (ball.x < ball.r || ball.x > world.width - ball.r) {
      ball.x = clamp(ball.x, ball.r, world.width - ball.r);
      ball.vx = Math.sign(world.width / 2 - ball.x) * Math.abs(ball.vx) * bounce;
    }
    if (ball.y < ball.r || ball.y > world.height - ball.r) {
      ball.y = clamp(ball.y, ball.r, world.height - ball.r);
      ball.vy = Math.sign(world.height / 2 - ball.y) * Math.abs(ball.vy) * bounce;
      if (Math.abs(ball.vy) < 16) ball.vy = 0;
    }
  }
  function collide(a, b, bounce) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const distance = Math.hypot(dx, dy);
    const overlap = a.r + b.r - distance;
    if (overlap <= 0) return;
    const nx = distance ? dx / distance : 1;
    const ny = distance ? dy / distance : 0;
    const ia = a === world.held?.ball ? 0 : 1 / (a.r * a.r);
    const ib = b === world.held?.ball ? 0 : 1 / (b.r * b.r);
    const separation = overlap / (ia + ib);
    a.x -= nx * separation * ia;
    a.y -= ny * separation * ia;
    b.x += nx * separation * ib;
    b.y += ny * separation * ib;
    const approach = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
    if (approach >= 0) return;
    const impulse = -(1 + bounce) * approach / (ia + ib);
    a.vx -= impulse * nx * ia;
    a.vy -= impulse * ny * ia;
    b.vx += impulse * nx * ib;
    b.vy += impulse * ny * ib;
  }
  function physicsStep() {
    const gravity = value('gravity');
    const bounce = value('bounce') / 100;
    for (const ball of world.balls) {
      if (ball === world.held?.ball) continue;
      ball.vy += gravity * stepSize;
      ball.x += ball.vx * stepSize;
      ball.y += ball.vy * stepSize;
      hitWalls(ball, bounce);
    }
    world.balls.forEach((ball, index) => {
      for (let second = index + 1; second < world.balls.length; second += 1) {
        collide(ball, world.balls[second], bounce);
      }
      if (ball !== world.held?.ball) hitWalls(ball, bounce);
    });
  }
  function drawPhysics(ctx, width, height, delta) {
    accumulated += delta;
    while (accumulated >= stepSize) {
      physicsStep();
      accumulated -= stepSize;
    }
    ctx.fillStyle = '#0c0a18';
    ctx.fillRect(0, 0, width, height);
    ctx.save();
    ctx.scale(width / world.width, height / world.height);
    ctx.fillStyle = '#655885';
    for (let y = 20; y < world.height; y += 27) {
      for (let x = 20; x < world.width; x += 27) ctx.fillRect(x, y, 1, 1);
    }
    for (const { x, y, r, hue } of world.balls) {
      const color = ctx.createRadialGradient(x - r * .3, y - r * .35, 1, x, y, r);
      color.addColorStop(0, 'hsl(' + hue + ' 95% 91%)');
      color.addColorStop(1, 'hsl(' + hue + ' 73% 49%)');
      ctx.beginPath();
      ctx.arc(x, y, r, 0, circle);
      ctx.fillStyle = color;
      ctx.fill();
    }
    ctx.restore();
  }
  const sandbox = surface('physics-canvas', drawPhysics);
  function updateCount() {
    get('physics-count').textContent = world.balls.length + ' / ' + maxBalls + ' 个球';
    get('physics-add').disabled = world.balls.length >= maxBalls;
  }
  function addBall(x = 90 + Math.random() * 460, y = 48 + Math.random() * 115) {
    if (world.balls.length >= maxBalls) return;
    const r = 14 + Math.random() * 12;
    world.balls.push({
      x: clamp(x, r, world.width - r), y: clamp(y, r, world.height - r), r,
      vx: (Math.random() - .5) * 250, vy: -60,
      hue: 165 + Math.random() * 148
    });
    updateCount();
    sandbox.paint();
  }
  function resetBalls() {
    world.held = null;
    world.balls = [];
    accumulated = 0;
    for (let index = 0; index < 7; index += 1) addBall(83 + index * 77, 62 + index % 3 * 59);
  }
  function pointerPosition(event) {
    const bounds = sandbox.canvas.getBoundingClientRect();
    return [(event.clientX - bounds.left) * world.width / bounds.width, (event.clientY - bounds.top) * world.height / bounds.height];
  }
  sandbox.canvas.onpointerdown = (event) => {
    if (world.held || event.button !== 0) return;
    const [x, y] = pointerPosition(event);
    const ball = world.balls.findLast((item) => Math.hypot(item.x - x, item.y - y) <= item.r);
    if (!ball) {
      addBall(x, y);
      return;
    }
    sandbox.canvas.setPointerCapture(event.pointerId);
    ball.vx = 0;
    ball.vy = 0;
    world.held = { ball, id: event.pointerId, timestamp: event.timeStamp, dx: ball.x - x, dy: ball.y - y };
  };
  sandbox.canvas.onpointermove = (event) => {
    const held = world.held;
    if (held?.id !== event.pointerId) return;
    const [x, y] = pointerPosition(event);
    const { ball } = held;
    const elapsed = Math.max((event.timeStamp - held.timestamp) / 1000, .016);
    const nextX = clamp(x + held.dx, ball.r, world.width - ball.r);
    const nextY = clamp(y + held.dy, ball.r, world.height - ball.r);
    ball.vx = clamp((nextX - ball.x) / elapsed, -900, 900);
    ball.vy = clamp((nextY - ball.y) / elapsed, -900, 900);
    ball.x = nextX;
    ball.y = nextY;
    held.timestamp = event.timeStamp;
    sandbox.paint();
  };
  function releaseBall(event) {
    const held = world.held;
    if (held?.id !== event.pointerId) return;
    if (event.type !== 'pointerup' || event.timeStamp - held.timestamp > 100) {
      held.ball.vx = 0;
      held.ball.vy = 0;
    }
    world.held = null;
  }
  sandbox.canvas.onpointerup = releaseBall;
  sandbox.canvas.onpointercancel = releaseBall;
  sandbox.canvas.onlostpointercapture = releaseBall;
  function setPhysics(active) {
    world.running = active;
    sandbox.run(active);
    toggle(get('physics-run'), active, '暂停', '播放');
  }
  get('physics-add').onclick = () => addBall();
  get('physics-reset').onclick = resetBalls;
  get('physics-run').onclick = () => setPhysics(!world.running);
  resetBalls();
  setPhysics(world.running);

  let phase = 0;
  let ribbonRunning = !reducedMotion;
  function drawRibbon(ctx, width, height, delta) {
    phase = (phase + delta * value('tempo') / 36) % circle;
    ctx.fillStyle = '#0c0a18';
    ctx.fillRect(0, 0, width, height);
    const amplitude = height * .004 * value('amplitude');
    const frequency = value('frequency');
    const spread = value('spread') / 100;
    const lines = 29;
    const padding = width * .048;
    const points = Math.max(96, Math.ceil(width / 4));
    ctx.lineWidth = 1.25;
    for (let line = 0; line < lines; line += 1) {
      ctx.beginPath();
      for (let index = 0; index <= points; index += 1) {
        const t = index / points;
        const envelope = Math.sin(Math.PI * t) ** .72;
        const wave = Math.sin(t * frequency * circle + phase + line * spread) * .72;
        const overtone = Math.cos(t * circle * (frequency + 1) - phase * 2 + line * .12) * .28;
        const y = height / 2 + (wave + overtone) * amplitude * envelope + (line / (lines - 1) - .5) * height * .14;
        const x = padding + t * (width - 2 * padding);
        if (index) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      }
      ctx.strokeStyle = 'hsla(' + (166 + line * 4.8) + ',90%,70%,.72)';
      ctx.stroke();
    }
  }
  const ribbon = surface('ribbon-canvas', drawRibbon);
  function setRibbon(active) {
    ribbonRunning = active;
    ribbon.run(active && value('tempo') > 0);
    toggle(get('ribbon-run'), active, '暂停', '播放');
  }
  function updateControls() {
    for (const id of ['gravity', 'bounce', 'amplitude', 'frequency', 'spread', 'tempo']) {
      get(id + '-value').value = value(id) + (id === 'bounce' ? '%' : '');
    }
    ribbon.run(ribbonRunning && value('tempo') > 0);
    ribbon.paint();
  }
  for (const id of ['gravity', 'bounce', 'amplitude', 'frequency', 'spread', 'tempo']) {
    get(id).oninput = updateControls;
  }
  const presets = [[65, 2, 21, 85], [34, 6, 62, 120], [52, 4, 13, 45], [42, 3, 33, 65]];
  let preset = 0;
  get('ribbon-preset').onclick = () => {
    const settings = presets[preset];
    preset = (preset + 1) % presets.length;
    ['amplitude', 'frequency', 'spread', 'tempo'].forEach((id, index) => { get(id).value = settings[index]; });
    updateControls();
  };
  get('ribbon-run').onclick = () => setRibbon(!ribbonRunning);
  setRibbon(ribbonRunning);
  updateControls();
})();
