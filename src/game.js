// Yomato "Smash the roach" — portrait 9:16 canvas game. Logical size is 360x640 and is scaled to the frame.
// Five hammer swings. The earlier the roach is smashed, the bigger the discount (see discount.js ROACH_TIERS).
import { GAME_SECONDS, MAX_ATTEMPTS, ROACH_TIERS } from './discount.js';

const W = 360, H = 640, HIT_R = 46;
const TABLE = { top: 250, bottom: 560, left: 34, right: 326 };
const JOKES = [
  'Hehe! Missed me 😂', 'Is that all you got, bro? 🪳', 'My grandma hits harder 😭',
  'Missed me! Skill issue 😎', 'Bonk? Nope. Try again 🤣', 'I run on pure vibes ✨',
  'That hammer needs glasses 🤓', 'Ha ha ha! Too slow! 💨', 'Plot twist: I am the main character 🪳',
];
const FINAL_JOKES = ['HAHAHA! No chances left 😂', 'Roach: 1, You: 0 🏆', 'Better luck next order, champ 🤣'];

/** Mounts the game into `frame`. Calls onEnd({hit, bullseye, accuracy, ringScores, shots, playMs, shotData}) once. Returns { destroy }. */
export function mountGame(frame, onEnd) {
  frame.innerHTML = `<canvas aria-label="Smash the roach game"></canvas><div class="g-timer"><i></i></div><div class="g-ladder" aria-label="Chances left"></div><div class="g-arrows" aria-label="Chances left"></div><div class="g-hint">Tap the roach to smash it</div>`;
  const canvas = frame.querySelector('canvas'), ctx = canvas.getContext('2d');
  const timerBar = frame.querySelector('.g-timer i'), pips = frame.querySelector('.g-arrows'), hint = frame.querySelector('.g-hint'), ladder = frame.querySelector('.g-ladder');
  let scale = 1, raf = 0, last = 0, t = 0, done = false, over = false;
  let swings = 0, hit = false, hammer = null, splat = null, laugh = null, puffs = [], shake = 0;
  const shotData = [];
  const roach = { x: 180, y: 420, tx: 180, ty: 420, face: 1, wait: 0, speed: 330, leg: 0, retarget: 0 };
  frame.__roach = roach;   // read by the automated tests

  const fit = () => { const r = frame.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1); canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr); scale = canvas.width / W; };
  const ro = new ResizeObserver(fit); ro.observe(frame); fit();

  const drawUi = () => {
    pips.innerHTML = Array.from({ length: MAX_ATTEMPTS }, (_, i) => `<span class="${i < MAX_ATTEMPTS - swings ? 'on' : ''}"></span>`).join('');
    const left = MAX_ATTEMPTS - swings; ladder.innerHTML = `<b>${left} ${left === 1 ? 'chance' : 'chances'}</b>`;
  };
  drawUi();

  const rand = (a, b) => a + Math.random() * (b - a);
  const pickTarget = () => { roach.tx = rand(TABLE.left + 30, TABLE.right - 30); roach.ty = rand(TABLE.top + 60, TABLE.bottom - 40); };
  pickTarget();

  // ---- drawing -------------------------------------------------------------------------------------------
  function scene() {
    ctx.fillStyle = '#f3e6d6'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#7a4a2a'; for (const x of [34, 300]) { ctx.fillRect(x, 560, 26, 90); ctx.beginPath(); ctx.arc(x + 13, 590, 15, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.arc(x + 13, 625, 12, 0, Math.PI * 2); ctx.fill(); }
    const cloth = ctx.createLinearGradient(0, TABLE.top, 0, 600); cloth.addColorStop(0, '#f7cadb'); cloth.addColorStop(1, '#ea9db8');
    ctx.fillStyle = cloth; ctx.beginPath(); ctx.moveTo(70, TABLE.top); ctx.lineTo(290, TABLE.top); ctx.lineTo(352, 580); ctx.lineTo(8, 580); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.beginPath(); ctx.moveTo(70, TABLE.top); ctx.lineTo(290, TABLE.top); ctx.lineTo(300, TABLE.top + 60); ctx.lineTo(60, TABLE.top + 60); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e48aa9'; for (let x = 8; x < 352; x += 24) { ctx.beginPath(); ctx.arc(x + 12, 580, 12, 0, Math.PI); ctx.fill(); }
  }
  function drawRoach(r, laughing, flat) {
    ctx.save(); ctx.translate(r.x, r.y + 20);
    if (r.face < 0) ctx.scale(-1, 1);
    const bob = Math.abs(Math.sin(r.leg)) * 4, step = Math.sin(r.leg) * 7;
    if (laughing) ctx.rotate(Math.sin(t * 0.03) * 0.12);
    ctx.fillStyle = 'rgba(0,0,0,.14)'; ctx.beginPath(); ctx.ellipse(0, 4, 24, 6, 0, 0, Math.PI * 2); ctx.fill();   // shadow
    ctx.translate(0, -bob);
    ctx.strokeStyle = '#3b1a10'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-8, -6); ctx.lineTo(-10 + step, 2); ctx.moveTo(8, -6); ctx.lineTo(10 - step, 2); ctx.stroke();                       // legs
    ctx.beginPath(); ctx.moveTo(-17, -26); ctx.lineTo(-27, -22 + step * .4); ctx.moveTo(17, -26); ctx.lineTo(27, -22 - step * .4); ctx.stroke();      // arms
    ctx.beginPath(); ctx.moveTo(-6, -66); ctx.quadraticCurveTo(-18 + step * .4, -86, -30, -88); ctx.moveTo(6, -66); ctx.quadraticCurveTo(18 - step * .4, -86, 30, -90); ctx.stroke();   // antennae
    const body = ctx.createRadialGradient(-7, -34, 5, 0, -30, 38); body.addColorStop(0, '#c4553a'); body.addColorStop(.55, '#8f2a1a'); body.addColorStop(1, '#4e140c');
    ctx.fillStyle = body; ctx.beginPath(); ctx.ellipse(0, -30, 22, 34, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -56); ctx.lineTo(0, -2); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.beginPath(); ctx.ellipse(-9, -42, 5, 12, .3, 0, Math.PI * 2); ctx.fill();   // shine
    for (const sx of [-1, 1]) { ctx.fillStyle = '#fff'; ctx.strokeStyle = '#3b1a10'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(sx * 9, -58, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(sx * 9 + (laughing ? 0 : r.face * 2.5), -57, laughing ? 2 : 4, 0, Math.PI * 2); ctx.fill(); }
    if (laughing) { ctx.strokeStyle = '#111'; ctx.lineWidth = 2; for (const sx of [-1, 1]) { ctx.beginPath(); ctx.arc(sx * 9, -58, 6, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); }
      ctx.fillStyle = '#2a0a0a'; ctx.beginPath(); ctx.ellipse(0, -40, 9, 5 + Math.abs(Math.sin(t * 0.02)) * 5, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#ff7a8a'; ctx.beginPath(); ctx.ellipse(0, -37, 5, 2.6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#7fd0ff'; ctx.beginPath(); ctx.arc(-18, -50 + (t * .05 % 14), 3, 0, Math.PI * 2); ctx.arc(18, -50 + (t * .05 % 14), 3, 0, Math.PI * 2); ctx.fill(); }
    else { ctx.strokeStyle = '#220808'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(0, -42, 7, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke(); }
    ctx.restore();
  }
  function drawHammer(h) {
    const k = Math.min(1, h.t / 140), down = k * k, up = h.t > 240 ? Math.min(1, (h.t - 240) / 160) : 0;
    ctx.save(); ctx.globalAlpha = 1 - up * .8; ctx.translate(h.x - 8, h.y - 6 - (1 - down) * 170 - up * 40); ctx.rotate((1 - down) * -0.5);
    const wood = ctx.createLinearGradient(0, -12, 0, 12); wood.addColorStop(0, '#9b6a44'); wood.addColorStop(.5, '#6b4327'); wood.addColorStop(1, '#4a2c18');
    ctx.fillStyle = wood; ctx.beginPath(); ctx.roundRect(22, -11, 190, 22, 11); ctx.fill();                    // handle
    const met = ctx.createLinearGradient(0, -34, 0, 34); met.addColorStop(0, '#f2f4f7'); met.addColorStop(.5, '#aeb4bc'); met.addColorStop(1, '#6d737b');
    ctx.fillStyle = met; ctx.beginPath(); ctx.roundRect(-8, -30, 42, 60, 6); ctx.fill();                       // head
    ctx.beginPath(); ctx.moveTo(-8, -30); ctx.quadraticCurveTo(-52, -42, -62, -4); ctx.quadraticCurveTo(-40, -22, -8, -14); ctx.closePath(); ctx.fill();   // claw
    ctx.fillStyle = '#d6dadf'; ctx.beginPath(); ctx.roundRect(-14, 14, 10, 34, 4); ctx.fill();                  // striking face
    ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(20, -30, 4, 60);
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
    else { laugh = { t: 0, text: JOKES[Math.floor(Math.random() * JOKES.length)] }; roach.speed = Math.min(620, roach.speed + 55); roach.x = rand(TABLE.left + 30, TABLE.right - 30); roach.y = rand(TABLE.top + 60, TABLE.bottom - 40);; /* after a miss it blinks to a new spot */ }
  }
  function update(dt) {
    if (hammer) { hammer.t += dt * 1000; if (hammer.t >= 400) afterHammer(hammer); }
    if (laugh) { laugh.t += dt * 1000; if (!laugh.final && laugh.t > 1100) { laugh = null; pickTarget(); roach.wait = 0; } }
    if (puffs.length) puffs = puffs.filter(p => (p.life -= dt * 1000, p.x += p.vx * dt, p.y += p.vy * dt, p.life > 0));
    if (splat) { splat.t += dt * 1000; return; }
    if (laugh && laugh.final) return;
    if (laugh) return;   // stays put while cackling
    roach.retarget -= dt;
    if (roach.wait > 0) { roach.wait -= dt; roach.leg += dt * 16; return; }
    const dx = roach.tx - roach.x, dy = roach.ty - roach.y, dist = Math.hypot(dx, dy);
    if (dist < 8 || roach.retarget <= 0) {                           // keeps changing its mind: zig-zags, fakes, stops for a blink
      if (Math.random() < 0.18) { roach.wait = rand(0.04, 0.12); }
      pickTarget(); roach.retarget = rand(0.12, 0.38);
      if (Math.random() < 0.22) { roach.x += rand(-70, 70); roach.y += rand(-50, 50); roach.x = Math.max(TABLE.left + 25, Math.min(TABLE.right - 25, roach.x)); roach.y = Math.max(TABLE.top + 55, Math.min(TABLE.bottom - 35, roach.y)); }   // sudden hop
      return;
    }
    roach.face = dx >= 0 ? 1 : -1;
    const step = Math.min(dist, roach.speed * dt); roach.x += dx / dist * step; roach.y += dy / dist * step; roach.leg += dt * 22;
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
