// "Corre, Pretexto": corredor infinito de un solo dedo. Simulación a paso fijo; el puntaje son metros (misma fórmula que valida el servidor).
const W = 600, H = 260, GROUND = 216, PX_M = 36, STEP = 1 / 120;
const speedAt = t => Math.min(20, 8 + 0.12 * t); // m/s según segundos de juego

export function createGame(canvas, { onEnd, best = 0 } = {}) {
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = W * dpr; canvas.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const rnd = Math.random;
  let st, buf = 0, raf = 0, last = 0, acc = 0, hold = false, duck = false, over = false, running = false, shake = 0;
  const stars = Array.from({ length: 36 }, () => ({ x: rnd() * W, y: rnd() * 120, r: .5 + rnd() * 1.2, a: .3 + rnd() * .6 }));

  function reset() {
    st = { t: 0, dist: 0, y: GROUND, vy: 0, obs: [], since: 300, off: 0, run: 0, flash: 0 };
    over = false; hold = false; duck = false; shake = 0;
  }
  const onGround = () => st.y >= GROUND - .01;
  function press(kind, on) {
    if (kind === 'duck') { duck = on; return; }
    if (kind === 'jump') {
      hold = on;
      if (on && !over && running) { if (onGround()) st.vy = -800; else buf = .12; }
    }
  }
  function spawn(v) {
    const d = st.dist, r = rnd();
    let o;
    if (d > 120 && r < .26) o = { k: 'fly', w: 34, h: 16, y: GROUND - 34 - 16 + (rnd() < .3 ? -14 : 0) };
    else if (d > 220 && r < .42) o = { k: 'stack', w: 34, h: 58, y: GROUND - 58 };
    else if (r < .7) { const n = d > 260 && rnd() < .4 ? 3 : (rnd() < .5 ? 2 : 1); o = { k: 'crate', n, w: 30 * n, h: 36, y: GROUND - 36 }; }
    else { const n = rnd() < .5 ? 1 : 2; o = { k: 'ice', n, w: 24 * n, h: 26, y: GROUND - 26 }; }
    // un vuelo bajo exige agacharse; uno alto se puede pasar corriendo (la gente prueba ambas cosas)
    if (o.k === 'fly' && o.y < GROUND - 56) o.y = GROUND - 34 - 16;
    o.x = W + 30;
    st.obs.push(o);
    const vpx = v * PX_M;
    st.since = -(vpx * (0.82 + rnd() * .95)) - o.w; // distancia hasta el siguiente
  }
  function hit(o) {
    const h = duck && onGround() ? 28 : 50, w = duck && onGround() ? 34 : 24, px = 70, py = st.y - h;
    const m = 6; // margen de perdón
    return px + m < o.x + o.w - m && px + w - m > o.x + m && py + m < o.y + o.h - m && py + h - m > o.y + m;
  }
  function tick(dt) {
    const v = speedAt(st.t), vpx = v * PX_M;
    st.t += dt; st.dist += v * dt; st.off += vpx * dt; st.run += dt * v;
    // física
    const g = st.vy < 0 && hold ? 1500 : 2700;
    st.vy += g * dt; st.y += st.vy * dt;
    buf = Math.max(0, buf - dt);
    if (st.y >= GROUND) { st.y = GROUND; st.vy = 0; if (buf > 0) { st.vy = -800; buf = 0; } }
    if (duck && !onGround()) st.vy += 3200 * dt; // agacharse en el aire cae más rápido
    // obstáculos
    st.since += vpx * dt;
    if (st.since >= 0 && !(st.obs.length && st.obs[st.obs.length - 1].x > W - 60)) spawn(v);
    st.obs.forEach(o => { o.x -= vpx * dt; });
    st.obs = st.obs.filter(o => o.x + o.w > -20);
    if (st.obs.some(hit)) die();
  }
  function die() { over = true; running = false; shake = .35; st.flash = 1; cancelAnimationFrame(raf); draw(); onEnd && onEnd(Math.floor(st.dist)); }

  function frame(ts) {
    if (!running) return;
    const dt = Math.min(.05, (ts - last) / 1000 || 0); last = ts; acc += dt;
    while (acc >= STEP && running) { tick(STEP); acc -= STEP; }
    draw();
    raf = requestAnimationFrame(frame);
  }

  // ---------- Dibujo ----------
  function draw() {
    ctx.save(); ctx.clearRect(0, 0, W, H);
    if (shake > 0) { ctx.translate((rnd() - .5) * 8, (rnd() - .5) * 8); shake -= .016; }
    const g = ctx.createLinearGradient(0, 0, 0, GROUND); g.addColorStop(0, '#0a0b1f'); g.addColorStop(1, '#2a1230'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    stars.forEach(s => { ctx.globalAlpha = s.a; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 7); ctx.fill(); }); ctx.globalAlpha = 1;
    // luna
    ctx.fillStyle = '#f3e9d8'; ctx.beginPath(); ctx.arc(500, 46, 17, 0, 7); ctx.fill(); ctx.fillStyle = '#2a1230'; ctx.beginPath(); ctx.arc(507, 42, 15, 0, 7); ctx.fill();
    // volcán Tungurahua (parallax lento)
    const ox = -((st.off * .05) % 700);
    for (let k = 0; k < 2; k++) {
      const bx = ox + k * 700; ctx.fillStyle = '#1b1431';
      ctx.beginPath(); ctx.moveTo(bx + 60, GROUND); ctx.lineTo(bx + 250, 80); ctx.lineTo(bx + 290, 74); ctx.lineTo(bx + 340, 92); ctx.lineTo(bx + 520, GROUND); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.beginPath(); ctx.moveTo(bx + 250, 80); ctx.lineTo(bx + 290, 74); ctx.lineTo(bx + 306, 84); ctx.lineTo(bx + 270, 100); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ff6a3a'; ctx.globalAlpha = .55 + .25 * Math.sin(st.t * 3); ctx.beginPath(); ctx.arc(bx + 280, 76, 3, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
    }
    // ciudad (luces)
    const cx = -((st.off * .18) % 300);
    ctx.fillStyle = '#120d22';
    for (let k = -1; k < 4; k++) for (let i = 0; i < 6; i++) {
      const bx = cx + k * 300 + i * 50, bh = 26 + ((i * 37 + k * 11) % 5) * 9;
      ctx.fillRect(bx, GROUND - bh, 40, bh);
      ctx.fillStyle = (i + k) % 2 ? 'rgba(255,200,90,.55)' : 'rgba(255,82,87,.45)'; ctx.fillRect(bx + 8, GROUND - bh + 8, 4, 4); ctx.fillRect(bx + 24, GROUND - bh + 16, 4, 4); ctx.fillStyle = '#120d22';
    }
    // suelo
    ctx.fillStyle = '#17121f'; ctx.fillRect(0, GROUND, W, H - GROUND);
    ctx.strokeStyle = '#FF5257'; ctx.lineWidth = 2; ctx.shadowColor = '#FF5257'; ctx.shadowBlur = 8; ctx.beginPath(); ctx.moveTo(0, GROUND + 1); ctx.lineTo(W, GROUND + 1); ctx.stroke(); ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.lineWidth = 2;
    for (let x = -((st.off) % 60); x < W; x += 60) { ctx.beginPath(); ctx.moveTo(x, GROUND + 14); ctx.lineTo(x + 24, GROUND + 14); ctx.stroke(); }
    st.obs.forEach(drawObs);
    drawPlayer();
    // marcador
    ctx.fillStyle = '#F6F1EE'; ctx.font = '800 22px system-ui,sans-serif'; ctx.textAlign = 'right'; ctx.fillText(Math.floor(st.dist) + ' m', W - 14, 30);
    ctx.font = '600 13px system-ui,sans-serif'; ctx.fillStyle = '#B9B1AD'; ctx.fillText('Mejor hoy ' + Math.max(best, 0) + ' m', W - 14, 50);
    ctx.restore();
  }
  function drawObs(o) {
    if (o.k === 'ice') for (let i = 0; i < o.n; i++) {
      const x = o.x + i * 24; ctx.fillStyle = '#bfeaff'; round(x, o.y, 22, o.h, 5); ctx.fillStyle = 'rgba(255,255,255,.7)'; round(x + 4, o.y + 4, 6, 10, 3);
    } else if (o.k === 'crate') for (let i = 0; i < o.n; i++) {
      const x = o.x + i * 30; ctx.fillStyle = '#d98a1f'; round(x, o.y, 28, o.h, 4); ctx.fillStyle = '#8a4f0c'; ctx.fillRect(x + 3, o.y + 3, 22, 4);
      ctx.fillStyle = '#3b2a12'; [6, 14, 22].forEach(bx => { ctx.fillRect(x + bx - 2, o.y - 6, 4, 8); });
    } else if (o.k === 'stack') {
      ctx.fillStyle = '#d98a1f'; round(o.x, o.y, o.w, o.h, 4); ctx.fillStyle = '#8a4f0c'; ctx.fillRect(o.x + 3, o.y + 28, o.w - 6, 3); ctx.fillRect(o.x + 3, o.y + 3, o.w - 6, 4);
    } else { // tapa voladora
      const cx = o.x + o.w / 2, cy = o.y + o.h / 2; ctx.save(); ctx.translate(cx, cy); ctx.rotate(st.t * 6); ctx.fillStyle = '#FF5257'; ctx.shadowColor = '#FF5257'; ctx.shadowBlur = 10;
      ctx.beginPath(); for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, r = i % 2 ? 11 : 15; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r * .55); } ctx.closePath(); ctx.fill(); ctx.restore();
    }
  }
  function drawPlayer() {
    const x = 70, ducking = duck && onGround(), bob = onGround() && !ducking ? Math.sin(st.run * 2.4) * 1.5 : 0;
    ctx.save();
    if (over) { ctx.translate(x + 12, st.y - 24); ctx.rotate(1.1); ctx.translate(-12, 24); } else ctx.translate(x, st.y + bob);
    const h = ducking ? 28 : 50;
    ctx.translate(0, -h);
    if (ducking) ctx.scale(1.25, .56);
    // botella
    ctx.fillStyle = '#2a1a12'; round(0, 16, 24, 34, 8); round(7, 2, 10, 20, 4);
    ctx.fillStyle = '#FF5257'; ctx.fillRect(7, 0, 10, 4);
    ctx.fillStyle = '#E2CFC8'; round(2, 26, 20, 14, 2); ctx.fillStyle = '#D4141C'; ctx.fillRect(4, 30, 16, 6);
    ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(4, 18, 3, 12);
    ctx.fillStyle = '#fff'; ctx.fillRect(14, 8, 3, 3); ctx.fillStyle = '#111'; ctx.fillRect(15, 9, 1.5, 1.5);
    ctx.restore();
  }
  function round(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); ctx.fill(); }

  function start() { cancelAnimationFrame(raf); reset(); running = true; last = performance.now(); acc = 0; raf = requestAnimationFrame(frame); }
  function stop() { running = false; cancelAnimationFrame(raf); }
  function idle() { reset(); draw(); }

  // teclado y toque directo en el lienzo
  const kd = e => { if (e.repeat || /INPUT|TEXTAREA/.test(e.target.tagName)) return; if (e.code === 'Space' || e.code === 'ArrowUp') { e.preventDefault(); press('jump', true); } else if (e.code === 'ArrowDown') { e.preventDefault(); press('duck', true); } };
  const ku = e => { if (e.code === 'Space' || e.code === 'ArrowUp') press('jump', false); else if (e.code === 'ArrowDown') press('duck', false); };
  addEventListener('keydown', kd); addEventListener('keyup', ku);
  canvas.addEventListener('pointerdown', e => { e.preventDefault(); press('jump', true); });
  addEventListener('pointerup', () => press('jump', false));
  document.addEventListener('visibilitychange', () => { if (document.hidden && running) { running = false; cancelAnimationFrame(raf); draw(); paused = true; } else if (paused) { paused = false; running = true; last = performance.now(); raf = requestAnimationFrame(frame); } });
  let paused = false;
  const destroy = () => { stop(); removeEventListener('keydown', kd); removeEventListener('keyup', ku); };
  idle();
  return { start, stop, press, destroy, idle, setBest: b => { best = b; } };
}
