// Yomato "Smash the roach" — portrait 9:16 canvas game. Logical size is 360x640 and is scaled to the frame.
// Five hammer swings. The earlier the roach is smashed, the bigger the discount (see discount.js ROACH_TIERS).
import { GAME_SECONDS, MAX_ATTEMPTS, ROACH_TIERS } from './discount.js';

const W = 360, H = 640, HIT_R = 40;
const TABLE = { top: 250, bottom: 560, left: 34, right: 326 };
const JOKES = [
  'Hehe! Swing and a miss 😂', 'Is that all you got, bro? 🪳', 'My grandma hits harder 😭',
  'Missed me! Skill issue 😎', 'Bonk? Nope. Try again 🤣', 'I run on pure vibes ✨',
  'That hammer needs glasses 🤓', 'Ha ha ha! Too slow! 💨', 'Plot twist: I am the main character 🪳',
];
const FINAL_JOKES = ['HAHAHA! No chances left 😂', 'Roach: 1, You: 0 🪳🏆', 'Better luck next order, champ 🤣'];

/** Mounts the game into `frame`. Calls onEnd({hit, bullseye, accuracy, ringScores, shots, playMs, shotData}) once. Returns { destroy }. */
export function mountGame(frame, onEnd) {
  frame.innerHTML = `<canvas aria-label="Smash the roach game"></canvas><div class="g-timer"><i></i></div><div class="g-ladder" aria-label="Discount for each swing"></div><div class="g-arrows" aria-label="Swings left"></div><div class="g-hint">Tap the roach to smash it</div>`;
  const canvas = frame.querySelector('canvas'), ctx = canvas.getContext('2d');
  const timerBar = frame.querySelector('.g-timer i'), pips = frame.querySelector('.g-arrows'), hint = frame.querySelector('.g-hint'), ladder = frame.querySelector('.g-ladder');
  let scale = 1, raf = 0, last = 0, t = 0, done = false, over = false;
  let swings = 0, hit = false, hammer = null, splat = null, laugh = null, puffs = [], shake = 0;
  const shotData = [];
  const roach = { x: 180, y: 420, tx: 180, ty: 420, a: -Math.PI / 2, wait: 0, speed: 70, leg: 0 };
  frame.__roach = roach;   // read by the automated tests

  const fit = () => { const r = frame.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1); canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr); scale = canvas.width / W; };
  const ro = new ResizeObserver(fit); ro.observe(frame); fit();

  const drawUi = () => {
    pips.innerHTML = Array.from({ length: MAX_ATTEMPTS }, (_, i) => `<span class="${i < MAX_ATTEMPTS - swings ? 'on' : ''}"></span>`).join('');
    ladder.innerHTML = `<b>Swing ${Math.min(swings + (over ? 0 : 1), MAX_ATTEMPTS)} of ${MAX_ATTEMPTS}</b>`;
  };
  drawUi();

  const rand = (a, b) => a + Math.random() * (b - a);
  const pickTarget = () => { roach.tx = rand(TABLE.left + 30, TABLE.right - 30); roach.ty = rand(TABLE.top + 60, TABLE.bottom - 40); };
  pickTarget();

  // ---- drawing -------------------------------------------------------------------------------------------
  function scene() {
    ctx.fillStyle = '#f8efe3'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#6a3e24'; ctx.fillRect(48, 540, 20, 100); ctx.fillRect(292, 540, 20, 100);
    ctx.fillStyle = '#f2b5c9'; ctx.beginPath(); ctx.moveTo(60, TABLE.top); ctx.lineTo(300, TABLE.top); ctx.lineTo(346, 570); ctx.lineTo(14, 570); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e895b0'; ctx.fillRect(14, 570, 332, 14);
  }
  function drawRoach(r, laughing, flat) {
    ctx.save(); ctx.translate(r.x, r.y); ctx.rotate(r.a + Math.PI / 2);
    if (laughing) ctx.rotate(Math.sin(t * 0.03) * 0.18);
    if (flat) ctx.scale(1.35, 0.35);
    const lg = Math.sin(r.leg) * 5;
    ctx.strokeStyle = '#3b1a10'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (let i = -1; i <= 1; i++) for (const s of [-1, 1]) { const o = i * 11 + (i === 0 ? 0 : 0), w = (i % 2 ? lg : -lg) * s; ctx.beginPath(); ctx.moveTo(s * 9, o); ctx.lineTo(s * 24, o + w - 4); ctx.lineTo(s * 30, o + 8 + w); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(-5, -34); ctx.quadraticCurveTo(-18 + lg, -58, -26, -62); ctx.moveTo(5, -34); ctx.quadraticCurveTo(18 - lg, -58, 26, -62); ctx.stroke();   // antennae
    const body = ctx.createRadialGradient(-5, -4, 4, 0, 0, 34); body.addColorStop(0, '#b4442a'); body.addColorStop(1, '#5e1b12');
    ctx.fillStyle = body; ctx.beginPath(); ctx.ellipse(0, 4, 19, 30, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(0, 32); ctx.stroke();
    ctx.fillStyle = '#7a2a1a'; ctx.beginPath(); ctx.ellipse(0, -26, 13, 11, 0, 0, Math.PI * 2); ctx.fill();   // head
    for (const s of [-1, 1]) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(s * 7, -29, 6.4, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(s * 7 + (laughing ? 0 : Math.sin(t * 0.01) * 1.5), -29, flat ? 1 : laughing ? 1.4 : 3, 0, Math.PI * 2); ctx.fill(); }
    if (laughing) { ctx.strokeStyle = '#111'; ctx.lineWidth = 1.8; for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(s * 7, -29, 5, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); } ctx.fillStyle = '#220808'; ctx.beginPath(); ctx.ellipse(0, -19, 7, 4 + Math.abs(Math.sin(t * 0.02)) * 3, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#ff7a8a'; ctx.beginPath(); ctx.ellipse(0, -17, 4, 2.2, 0, 0, Math.PI * 2); ctx.fill(); }
    else { ctx.strokeStyle = '#220808'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, -21, 5, 0.1 * Math.PI, 0.9 * Math.PI); ctx.stroke(); }
    ctx.restore();
  }
  function drawHammer(h) {
    const p = Math.min(1, h.t / 160), swing = h.t < 160 ? p : 1 - Math.min(1, (h.t - 160) / 240);
    ctx.save(); ctx.translate(h.x + 30, h.y - 10); ctx.rotate(-0.9 + swing * 0.9);
    ctx.fillStyle = '#8b5a33'; ctx.fillRect(-6, -120, 12, 130);
    ctx.fillStyle = '#5b3a20'; ctx.fillRect(-6, -120, 12, 8);
    const g = ctx.createLinearGradient(-34, 0, 34, 0); g.addColorStop(0, '#9aa0a8'); g.addColorStop(.5, '#e8ebef'); g.addColorStop(1, '#7c828a');
    ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(-36, -150, 72, 42, 8); ctx.fill();
    ctx.restore();
  }
  function bubble(text, x, y) {
    ctx.save(); ctx.font = '700 15px system-ui,sans-serif'; const w = Math.min(300, ctx.measureText(text).width + 28), bx = Math.max(10, Math.min(W - w - 10, x - w / 2)), by = Math.max(70, y - 100);
    ctx.fillStyle = '#fff'; ctx.strokeStyle = '#3b1a10'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.roundRect(bx, by, w, 38, 14); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - 8, by + 38); ctx.lineTo(x, by + 54); ctx.lineTo(x + 10, by + 38); ctx.fillStyle = '#fff'; ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#3b1a10'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, bx + w / 2, by + 19); ctx.restore();
  }
  function drawSplat(s) {
    ctx.save(); ctx.translate(s.x, s.y); const k = Math.min(1, s.t / 120);
    ctx.fillStyle = '#6b2a14'; ctx.beginPath(); for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2, r = (i % 2 ? 22 : 42) * k; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.8); } ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c47a2a'; ctx.beginPath(); ctx.ellipse(0, 0, 14 * k, 10 * k, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.save(); ctx.font = '900 34px system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 6; ctx.strokeStyle = '#fff'; ctx.fillStyle = '#c1272d'; const txt = 'SMASHED! 💥'; ctx.strokeText(txt, W / 2, 150); ctx.fillText(txt, W / 2, 150); ctx.restore();
  }

  // ---- logic ---------------------------------------------------------------------------------------------
  function finish() {
    if (done) return; done = true; over = true; cancelAnimationFrame(raf);
    const accuracy = hit ? ROACH_TIERS[swings] : 0;
    onEnd({ hit, bullseye: hit && swings === 1, accuracy, ringScores: [], shots: Math.max(1, swings), playMs: Math.max(swings * 400, Math.round(t)), shotData });
  }
  function swing(x, y) {
    if (over || hammer || laugh || splat) return;
    hint.classList.add('off');
    swings++; drawUi();
    const d = Math.hypot(x - roach.x, y - roach.y), killed = d <= HIT_R;
    shotData.push({ at_ms: Math.round(t), x: Math.round(x), y: Math.round(y), hit: killed });
    hammer = { x, y, t: 0, killed };
  }
  function afterHammer(h) {
    hammer = null; shake = 8;
    if (h.killed) { hit = true; over = true; drawUi(); splat = { x: h.x, y: h.y, t: 0 }; setTimeout(finish, 1500); return; }
    for (let i = 0; i < 7; i++) puffs.push({ x: h.x, y: h.y, vx: rand(-60, 60), vy: rand(-70, -10), life: 600 });
    if (swings >= MAX_ATTEMPTS) { over = true; drawUi(); laugh = { t: 0, text: FINAL_JOKES[Math.floor(Math.random() * FINAL_JOKES.length)], final: true }; setTimeout(finish, 2100); }
    else { laugh = { t: 0, text: JOKES[Math.floor(Math.random() * JOKES.length)] }; roach.speed = Math.min(190, roach.speed + 28); }
  }
  function update(dt) {
    if (hammer) { hammer.t += dt * 1000; if (hammer.t >= 400) afterHammer(hammer); }
    if (laugh) { laugh.t += dt * 1000; if (!laugh.final && laugh.t > 1100) { laugh = null; pickTarget(); roach.wait = 0; } }
    if (puffs.length) puffs = puffs.filter(p => (p.life -= dt * 1000, p.x += p.vx * dt, p.y += p.vy * dt, p.life > 0));
    if (splat) { splat.t += dt * 1000; return; }
    if (laugh && laugh.final) return;
    if (laugh) return;   // stays put while cackling
    if (roach.wait > 0) { roach.wait -= dt; roach.leg += dt * 4; return; }
    const dx = roach.tx - roach.x, dy = roach.ty - roach.y, dist = Math.hypot(dx, dy);
    if (dist < 6) { roach.wait = Math.max(0.12, rand(0.35, 0.9) - (roach.speed - 70) / 400); pickTarget(); return; }
    roach.a = Math.atan2(dy, dx); const step = Math.min(dist, roach.speed * dt); roach.x += dx / dist * step; roach.y += dy / dist * step; roach.leg += dt * roach.speed * 0.18;
  }
  function render() {
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.save(); if (shake > 0) { ctx.translate(rand(-shake, shake), rand(-shake, shake)); shake *= 0.86; if (shake < 0.4) shake = 0; }
    scene();
    if (splat) drawSplat(splat); else drawRoach(roach, !!laugh, false);
    for (const p of puffs) { ctx.globalAlpha = Math.max(0, p.life / 600); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(p.x, p.y, 6, 0, Math.PI * 2); ctx.fill(); }
    ctx.globalAlpha = 1;
    if (hammer) drawHammer(hammer);
    if (laugh) bubble(laugh.text, roach.x, roach.y - 30);
    ctx.restore();
  }
  function step(now) {
    if (done) return;
    const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now; t += dt * 1000;
    update(dt); render();
    timerBar.style.transform = `scaleX(${Math.max(0, 1 - t / (GAME_SECONDS * 1000))})`;
    if (!over && t >= GAME_SECONDS * 1000 && !hammer) { over = true; laugh = { t: 0, text: 'Time up! HAHAHA 🤣', final: true }; drawUi(); setTimeout(finish, 1800); }
    raf = requestAnimationFrame(step);
  }
  const pt = ev => { const r = canvas.getBoundingClientRect(); return { x: (ev.clientX - r.left) / r.width * W, y: (ev.clientY - r.top) / r.height * H }; };
  const onDown = ev => { ev.preventDefault(); const p = pt(ev); swing(p.x, p.y); };
  canvas.addEventListener('pointerdown', onDown);
  raf = requestAnimationFrame(step);
  return { destroy() { done = true; cancelAnimationFrame(raf); ro.disconnect(); canvas.removeEventListener('pointerdown', onDown); } };
}
