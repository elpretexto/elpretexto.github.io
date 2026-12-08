// "Corre, Pretexto": corredor infinito de un solo dedo. Simulación a paso fijo; el puntaje son metros (misma fórmula que valida el servidor).
const W = 520, H = 640, GROUND = 596, PX_M = 36, STEP = 1 / 120;
const speedAt = t => Math.min(24, 9 + 0.16 * t); // m/s según segundos de juego (el servidor valida con la misma fórmula)

const IM = {};
['mascota-vaso', 'obs-hielo', 'obs-caja', 'obs-tapa', 'obs-torre', 'obs-barril', 'obs-limon', 'obs-chile', 'obs-pina'].forEach(n => { const i = new Image(); i.src = '../img/club/' + n + '.webp'; IM[n] = i; });
const spr = (c, n, x, y, w, h) => { const i = IM[n]; if (i && i.complete && i.naturalWidth) c.drawImage(i, x, y, w, h); };

export function createGame(canvas, { onEnd, best = 0 } = {}) {
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = W * dpr; canvas.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const rnd = Math.random;
  let st, buf = 0, shootBuf = 0, raf = 0, last = 0, acc = 0, hold = false, duck = false, over = false, running = false, shake = 0;
  const stars = Array.from({ length: 36 }, () => ({ x: rnd() * W, y: rnd() * 380, r: .5 + rnd() * 1.2, a: .3 + rnd() * .6 }));

  const AMMO = 3;
  function reset() {
    st = { t: 0, dist: 0, y: GROUND, vy: 0, obs: [], since: 120, off: 0, run: 0, flash: 0, bul: [], fx: [], ammo: AMMO, rch: 0, cd: 0, kick: 0 };
    over = false; hold = false; duck = false; shake = 0;
  }
  const onGround = () => st.y >= GROUND - .01;
  function press(kind, on) {
    if (kind === 'duck') { duck = on; return; }
    if (kind === 'shoot') { if (on && !over && running) shoot(); return; }
    if (kind === 'jump') {
      hold = on;
      if (on && !over && running) { if (onGround()) st.vy = -800; else buf = .12; }
    }
  }
  // Tipos: saltar (hielo, caja, torre, chile) · agacharse (tapa) · disparar (limón, piñas, barril) · mixtos
  function mk(k, vpx, n = 1) {
    if (k === 'fly') return { k, w: 36, h: 36, y: GROUND - 66, shoot: 1 };           // tapa: agáchate (o dispara)
    if (k === 'stack') return { k, w: 50, h: 68, y: GROUND - 68 };                    // torre: salta
    if (k === 'wall') return { k, w: 52, h: 136, y: GROUND - 136 };                   // pared doble: salto sostenido
    if (k === 'chile') return { k, w: 36, h: 62, y: GROUND - 62, sp: vpx * .5, shoot: 1 }; // chile veloz: salta o dispara
    if (k === 'barril') return { k, w: 54, h: 100, y: GROUND - 100, shoot: 1 };       // barril alto: salto largo o dispara
    if (k === 'pina') return { k, w: 58, h: 222, y: GROUND - 222, shoot: 1, hp: 2 }; // piñón: solo se pasa disparando (2 tiros)
    if (k === 'limon') return { k, w: 56, h: 40, y: GROUND - 84, shoot: 1, sp: vpx * .12, ph: rnd() * 6 }; // limón volador: dispara
    if (k === 'crate') return { k, n, w: 54 * n, h: 50, y: GROUND - 50, shoot: 1 };
    return { k: 'ice', n, w: 34 * n, h: 34, y: GROUND - 34, shoot: 1 };
  }
  const COMBOS = [
    [['crate', 'fly'], .6], [['fly', 'ice'], .5], [['ice', 'ice', 'ice'], .22], [['stack', 'fly'], .62], [['ice', 'crate'], .3],
    [['fly', 'fly'], .35], [['crate', 'crate', 'fly'], .6], [['fly', 'stack'], .55], [['crate', 'limon'], .55], [['limon', 'fly'], .5],
    [['chile', 'fly'], .55], [['ice', 'limon', 'crate'], .5], [['barril', 'fly'], .6], [['limon', 'limon'], .4]
  ];
  function spawn(v) {
    const d = st.dist, vpx = v * PX_M, t = rnd();
    let seq, gap = 0;
    if (d > 90 && t < .30) [seq, gap] = COMBOS[Math.floor(rnd() * COMBOS.length)];
    else if (d > 300 && t < .38) seq = ['pina'];
    else if (d > 150 && t < .50) seq = [rnd() < .5 ? 'chile' : 'limon'];
    else if (d > 220 && t < .56) seq = ['barril'];
    else if (d > 420 && t < .61) seq = ['wall'];
    else if (d > 40 && t < .76) seq = ['fly'];
    else if (d > 100 && t < .84) seq = ['stack'];
    else if (t < .93) seq = ['crate'];
    else seq = ['ice'];
    let off = 0;
    seq.forEach((k, i) => {
      const n = k === 'crate' ? (d > 160 && rnd() < .45 ? 2 : 1) : k === 'ice' ? (rnd() < .5 ? 2 : 1) : 1;
      const o = mk(k, vpx, n); o.x = W + 30 + off; st.obs.push(o);
      off += o.w + (i < seq.length - 1 ? vpx * gap : 0);
    });
    const lo = Math.max(.5, .85 - d / 1200), nxt = vpx * (lo + rnd() * .7) * (seq[0] === 'chile' ? 1.5 : seq[0] === 'pina' ? 1.3 : seq[0] === 'wall' ? 1.25 : 1);
    st.since = -(off + nxt); // distancia hasta el siguiente grupo
  }
  // ---------- Disparo ----------
  function shoot() {
    if (st.ammo <= 0 || st.cd > 0) return;
    const ducking = duck && onGround();
    st.ammo--; st.cd = .2; st.kick = .12;
    st.bul.push({ x: 96, y: st.y - (ducking ? 14 : 34), vx: 980 });
    st.fx.push({ k: 'muz', x: 100, y: st.y - (ducking ? 14 : 34), t: 0 });
  }
  const bhit = (b, o) => b.x + 8 > o.x && b.x - 8 < o.x + o.w && b.y + 7 > o.y && b.y - 7 < o.y + o.h;
  function bullets(dt) {
    st.cd = Math.max(0, st.cd - dt); st.kick = Math.max(0, st.kick - dt);
    if (st.ammo < AMMO) { st.rch += dt; if (st.rch >= 1.5) { st.rch = 0; st.ammo++; } } else st.rch = 0;
    for (const b of st.bul) {
      b.x += b.vx * dt;
      for (const o of st.obs) {
        if (o.dead || !bhit(b, o)) continue;
        b.x = 9999;
        if (!o.shoot) { st.fx.push({ k: 'ping', x: o.x, y: b.y, t: 0 }); break; }
        if (o.hp && --o.hp > 0) { o.hurt = .15; st.fx.push({ k: 'ping', x: o.x, y: b.y, t: 0 }); break; }
        o.dead = true; st.fx.push({ k: 'pop', x: o.x + o.w / 2, y: o.y + o.h / 2, t: 0, s: Math.max(o.w, o.h) });
        break;
      }
    }
    st.bul = st.bul.filter(b => b.x < W + 20);
    st.obs = st.obs.filter(o => !o.dead);
    st.fx.forEach(f => { f.t += dt; });
    st.fx = st.fx.filter(f => f.t < .4);
    st.obs.forEach(o => { if (o.hurt) o.hurt = Math.max(0, o.hurt - dt); });
  }
  function hit(o) {
    const h = duck && onGround() ? 28 : 50, w = duck && onGround() ? 38 : 32, px = 66, py = st.y - h;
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
    st.obs.forEach(o => { o.x -= (vpx + (o.sp || 0)) * dt; if (o.k === 'limon') o.y = GROUND - 84 + Math.sin(st.t * 4 + o.ph) * 34; });
    bullets(dt);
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

  // ---------- Dibujo (paleta de la marca: rojo, negro, blanco y hueso) ----------
  const INK = '#0A0A0C', RED = '#D4141C', REDH = '#FF2D37', BONE = '#E2CFC8';
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  function box(x, y, w, h, r, fill, lw = 3) { rr(x, y, w, h, r); ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.stroke(); }
  function circ(x, y, r, fill, lw = 2.5) { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.stroke(); }
  function line(x1, y1, x2, y2, w = 3.5) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.strokeStyle = INK; ctx.stroke(); }
  function sparkle(x, y, s, a) { ctx.globalAlpha = a; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(x, y - s); ctx.quadraticCurveTo(x + s * .12, y - s * .12, x + s, y); ctx.quadraticCurveTo(x + s * .12, y + s * .12, x, y + s); ctx.quadraticCurveTo(x - s * .12, y + s * .12, x - s, y); ctx.quadraticCurveTo(x - s * .12, y - s * .12, x, y - s); ctx.fill(); ctx.globalAlpha = 1; }
  function shelfItem(k, x, base) {
    ctx.fillStyle = '#7a0b11';
    if (k % 3 === 0) { rr(x, base - 38, 14, 38, 3); ctx.fill(); rr(x + 4, base - 52, 6, 16, 2); ctx.fill(); }
    else if (k % 3 === 1) { rr(x, base - 30, 18, 30, 3); ctx.fill(); rr(x + 5, base - 42, 8, 14, 2); ctx.fill(); }
    else { ctx.beginPath(); ctx.moveTo(x, base - 30); ctx.lineTo(x + 20, base - 30); ctx.quadraticCurveTo(x + 20, base - 12, x + 12, base - 10); ctx.lineTo(x + 12, base - 2); ctx.lineTo(x + 18, base - 2); ctx.lineTo(x + 18, base); ctx.lineTo(x + 2, base); ctx.lineTo(x + 2, base - 2); ctx.lineTo(x + 8, base - 2); ctx.lineTo(x + 8, base - 10); ctx.quadraticCurveTo(x, base - 12, x, base - 30); ctx.fill(); }
  }
  function draw() {
    ctx.save(); ctx.clearRect(0, 0, W, H);
    if (shake > 0) { ctx.translate((rnd() - .5) * 8, (rnd() - .5) * 8); shake -= .016; }
    const g = ctx.createLinearGradient(0, 0, 0, GROUND); g.addColorStop(0, '#0A0A0C'); g.addColorStop(.6, '#3a070c'); g.addColorStop(1, '#a30f17'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    stars.forEach((s, i) => sparkle(s.x, s.y, s.r * 2.6, .25 + .5 * Math.abs(Math.sin(st.t * 1.4 + i))));
    // repisas de bar con botellas y copas (parallax)
    const ox = -((st.off * .1) % 360), SH = [190, 280, 370, 460, 550];
    for (let k = -1; k < 3; k++) for (let i = 0; i < 6; i++) SH.forEach((y, j) => shelfItem(i + j + k * 6, ox * (1 + j * .2) + k * 360 + 10 + j * 14 + i * 60, y));
    ctx.fillStyle = '#8f0e15'; SH.forEach(y => ctx.fillRect(0, y, W, 5));
    ctx.fillStyle = REDH; ctx.globalAlpha = .5; SH.forEach(y => ctx.fillRect(0, y + 5, W, 2)); ctx.globalAlpha = 1;
    // barra (suelo)
    ctx.fillStyle = INK; ctx.fillRect(0, GROUND, W, H - GROUND);
    ctx.fillStyle = REDH; ctx.shadowColor = REDH; ctx.shadowBlur = 10; ctx.fillRect(0, GROUND - 1, W, 4); ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (let x = -((st.off) % 64); x < W; x += 64) { ctx.beginPath(); ctx.moveTo(x, GROUND + 16); ctx.lineTo(x + 26, GROUND + 16); ctx.stroke(); }
    st.obs.forEach(drawObs);
    drawPlayer();
    drawFx();
    ctx.textAlign = 'right'; ctx.lineJoin = 'round'; ctx.font = '400 28px "Bagel Fat One",Impact,"Arial Black",system-ui,sans-serif';
    ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.fillStyle = '#fff'; const sc = Math.floor(st.dist) + ' m'; ctx.strokeText(sc, W - 14, 32); ctx.fillText(sc, W - 14, 32);
    ctx.font = '800 13px system-ui,sans-serif'; ctx.lineWidth = 4; const bt = 'Mejor hoy ' + Math.max(best, 0) + ' m'; ctx.strokeText(bt, W - 14, 52); ctx.fillStyle = BONE; ctx.fillText(bt, W - 14, 52);
    // munición
    ctx.textAlign = 'left'; ctx.font = '800 12px system-ui,sans-serif'; ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.fillStyle = BONE; ctx.strokeText('MUNICIÓN', 14, 24); ctx.fillText('MUNICIÓN', 14, 24);
    for (let i = 0; i < AMMO; i++) { const x = 22 + i * 24, full = i < st.ammo; circ(x, 46, 8, full ? REDH : 'rgba(10,10,12,.55)', 2.5); if (!full && i === st.ammo) { ctx.beginPath(); ctx.moveTo(x, 46); ctx.arc(x, 46, 8, -Math.PI / 2, -Math.PI / 2 + st.rch / 1.5 * Math.PI * 2); ctx.closePath(); ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.fill(); } }
    ctx.restore();
  }
  function drawObs(o) {
    if (o.hurt) { ctx.save(); ctx.globalAlpha = .55 + .45 * Math.sin(o.hurt * 90); }
    if (o.k === 'ice') for (let i = 0; i < o.n; i++) spr(ctx, 'obs-hielo', o.x + i * 34 - 3, o.y - 3, 40, 40);
    else if (o.k === 'chile') spr(ctx, 'obs-chile', o.x - 10, o.y - 8, 56, 72);
    else if (o.k === 'limon') { const fl = Math.sin(st.t * 18) * .08; ctx.save(); ctx.translate(o.x + o.w / 2, o.y + o.h / 2); ctx.rotate(fl); spr(ctx, 'obs-limon', -52, -37, 104, 74); ctx.restore(); }
    else if (o.k === 'barril') spr(ctx, 'obs-barril', o.x - 14, o.y - 12, 84, 112);
    else if (o.k === 'pina') spr(ctx, 'obs-pina', o.x - 38, o.y - 6, 138, 228);
    else if (o.k === 'crate') for (let i = 0; i < o.n; i++) spr(ctx, 'obs-caja', o.x + i * 54 - 5, o.y + o.h + 3 - 62, 64, 62);
    else if (o.k === 'stack') spr(ctx, 'obs-torre', o.x - 5, o.y - 2, 60, 72);
    else if (o.k === 'wall') { spr(ctx, 'obs-torre', o.x - 4, o.y + 64, 60, 72); spr(ctx, 'obs-torre', o.x - 4, o.y - 8, 60, 72); }
    else { ctx.save(); ctx.translate(o.x + o.w / 2, o.y + o.h / 2); ctx.rotate(Math.sin(st.t * 7) * .22); spr(ctx, 'obs-tapa', -22, -22, 44, 47); ctx.restore(); }
    if (o.hurt) ctx.restore();
  }
  function drawFx() {
    st.bul.forEach(b => { ctx.save(); ctx.globalAlpha = .45; ctx.fillStyle = '#fff'; ctx.fillRect(b.x - 34, b.y - 2, 30, 4); ctx.restore(); circ(b.x, b.y, 7, REDH, 2.5); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(b.x - 2, b.y - 2, 2, 0, 7); ctx.fill(); });
    st.fx.forEach(f => {
      const p = f.t / .4;
      ctx.save(); ctx.globalAlpha = 1 - p; ctx.lineWidth = 4; ctx.strokeStyle = f.k === 'pop' ? '#fff' : REDH; ctx.fillStyle = f.k === 'pop' ? REDH : '#fff';
      if (f.k === 'pop') { ctx.beginPath(); ctx.arc(f.x, f.y, 10 + p * (f.s * .6), 0, 7); ctx.stroke(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + p, r = 8 + p * f.s * .7; ctx.beginPath(); ctx.arc(f.x + Math.cos(a) * r, f.y + Math.sin(a) * r, 5 * (1 - p) + 1, 0, 7); ctx.fill(); } }
      else if (f.k === 'ping') { ctx.beginPath(); ctx.arc(f.x, f.y, 4 + p * 12, 0, 7); ctx.stroke(); }
      else { ctx.beginPath(); ctx.arc(f.x, f.y, 6 + p * 8, 0, 7); ctx.fillStyle = '#fff'; ctx.fill(); }
      ctx.restore();
    });
  }
  function drawPlayer() {
    const cx = 80, ducking = duck && onGround(), air = !onGround(), step = Math.floor(st.run * 1.5) % 2;
    ctx.save();
    // sombra
    ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.beginPath(); ctx.ellipse(cx, GROUND + 3, air ? 14 : 22, 4, 0, 0, 7); ctx.fill();
    if (over) { ctx.translate(cx, st.y - 24); ctx.rotate(1.1); ctx.translate(-cx, 24 - st.y); }
    ctx.translate(cx, st.y); if (ducking) ctx.scale(1.25, .56); else if (air) ctx.scale(.94, 1.07);
    if (!over && onGround() && !ducking) ctx.translate(0, -Math.abs(Math.sin(st.run * 2.4)) * 3.5);
    if (step && !air) ctx.scale(-1, 1);
    spr(ctx, 'mascota-vaso', -26, -68, 52, 67);
    ctx.restore();
  }
  function round() { /* compat */ }

  function start() { cancelAnimationFrame(raf); reset(); running = true; last = performance.now(); acc = 0; raf = requestAnimationFrame(frame); }
  function stop() { running = false; cancelAnimationFrame(raf); }
  function idle() { reset(); draw(); }

  // teclado y toque directo en el lienzo
  const kd = e => { if (e.repeat || /INPUT|TEXTAREA/.test(e.target.tagName)) return; if (e.code === 'Space' || e.code === 'ArrowUp') { e.preventDefault(); press('jump', true); } else if (e.code === 'ArrowDown') { e.preventDefault(); press('duck', true); } else if (e.code === 'KeyX' || e.code === 'KeyF' || e.code === 'ArrowRight') { e.preventDefault(); press('shoot', true); } };
  const ku = e => { if (e.code === 'Space' || e.code === 'ArrowUp') press('jump', false); else if (e.code === 'ArrowDown') press('duck', false); };
  addEventListener('keydown', kd); addEventListener('keyup', ku);
  addEventListener('pointerup', () => press('jump', false));
  document.addEventListener('visibilitychange', () => { if (document.hidden && running) { running = false; cancelAnimationFrame(raf); draw(); paused = true; } else if (paused) { paused = false; running = true; last = performance.now(); raf = requestAnimationFrame(frame); } });
  let paused = false;
  const destroy = () => { stop(); removeEventListener('keydown', kd); removeEventListener('keyup', ku); };
  idle();
  return { start, stop, press, destroy, idle, setBest: b => { best = b; } };
}
