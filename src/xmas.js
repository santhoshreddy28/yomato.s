import './xmas.css';

/* Christmas Week dashboard.
   Everything here is original artwork drawn as inline SVG and animated with CSS transforms/opacity only
   (no layout, no JS timers per frame), so it stays smooth. Each animation's phase is derived from the real
   clock, so when the page re-renders (cart changes, refreshes) the animation carries on instead of restarting. */

const IST = 19800000;
/** Shown automatically 12–31 December (India time). Add ?xmas to the address to preview it on any day. */
export function xmasActive() {
  try { const q = new URLSearchParams(location.search); if (q.has('xmas')) return true; if (q.has('doom')) return false; } catch { /* ignore */ }
  const d = new Date(Date.now() + IST), m = d.getUTCMonth() + 1, day = d.getUTCDate();
  return m === 12 && day >= 12 && day <= 31;
}

function untilChristmas() {
  const now = Date.now() + IST, y = new Date(now).getUTCFullYear();
  let target = Date.UTC(y, 11, 25);
  const ms = target - now;
  if (ms <= 0) return { done: true, days: 0, hours: 0, mins: 0 };
  return { done: false, days: Math.floor(ms / 864e5), hours: Math.floor(ms % 864e5 / 36e5), mins: Math.floor(ms % 36e5 / 6e4) };
}
const countText = c => c.done ? 'Merry Christmas!' : c.days > 0 ? `${c.days}d ${c.hours}h` : `${c.hours}h ${c.mins}m`;

/* deterministic pseudo-random numbers, so flakes and stars sit in the same place on every render */
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
/** Negative delay = "already this far into the loop", measured from the real clock. */
const phase = (dur, off = 0) => { const T = Date.now() / 1000; return `animation-duration:${dur}s;animation-delay:-${((((T - off) % dur) + dur) % dur).toFixed(2)}s`; };

function stars() {
  const r = rng(11); let out = '';
  for (let i = 0; i < 26; i++) {
    const x = (r() * 400).toFixed(1), y = (r() * 120).toFixed(1), s = (0.6 + r() * 1.2).toFixed(1), d = 2.5 + r() * 3;
    out += `<circle class="xm-star" cx="${x}" cy="${y}" r="${s}" style="${phase(d, r() * 5)}"/>`;
  }
  return out;
}
function snow() {
  const r = rng(5); let out = '';
  for (let i = 0; i < 30; i++) {
    const x = (r() * 420 - 10).toFixed(1), s = (1 + r() * 2.2).toFixed(1), d = 6 + r() * 8, dx = Math.round((r() - .5) * 46), o = (0.45 + r() * 0.5).toFixed(2);
    out += `<circle class="xm-flake" cx="${x}" cy="-6" r="${s}" opacity="${o}" style="--dx:${dx}px;${phase(d, r() * 10)}"/>`;
  }
  return out;
}
function bulbs() {
  const cols = ['#ff4d5e', '#ffd166', '#5ee7a8', '#6ec6ff'];
  let out = '';
  for (let i = 0; i < 14; i++) {
    const x = 14 + i * 28.4, y = 9 + Math.sin(i * 0.9) * 3 + (i % 2 ? 3 : 0);
    out += `<g class="xm-bulb" style="${phase(2.4, i * 0.6)}"><line x1="${x}" y1="${y - 5}" x2="${x}" y2="${y}" stroke="#14301f" stroke-width="1.2"/><ellipse cx="${x}" cy="${y + 3}" rx="2.6" ry="3.6" fill="${cols[i % 4]}"/></g>`;
  }
  return out;
}
function treeLights() {
  const pts = [[60, 188], [72, 176], [50, 170], [64, 160], [78, 196], [46, 198], [58, 150], [68, 142], [54, 130]], cols = ['#ff4d5e', '#ffd166', '#6ec6ff', '#5ee7a8'];
  return pts.map(([x, y], i) => `<circle class="xm-bulb" cx="${x}" cy="${y}" r="2.4" fill="${cols[i % 4]}" style="${phase(1.8 + (i % 3) * 0.5, i * 0.4)}"/>`).join('');
}

/** Santa (original drawing) hangs from a rope, sways, and works his legs and arms while he climbs. */
const SANTA = `
<g class="xm-sway" style="${'' /* phase added below */}">
  <rect x="48.5" y="-170" width="3" height="228" rx="1.5" fill="#d9b988"/>
  <g class="xm-leg xm-legl"><rect x="36" y="98" width="12" height="20" rx="5" fill="#b81f33"/><rect x="33" y="114" width="17" height="11" rx="5" fill="#241f2e"/></g>
  <g class="xm-leg xm-legr"><rect x="52" y="98" width="12" height="20" rx="5" fill="#b81f33"/><rect x="50" y="114" width="17" height="11" rx="5" fill="#241f2e"/></g>
  <g class="xm-sack"><circle cx="75" cy="82" r="14" fill="#8b5a2b"/><path d="M69 70q6-6 12 0" stroke="#5d3a1a" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="75" cy="68" r="3" fill="#f4c430"/></g>
  <rect x="31" y="54" width="38" height="46" rx="15" fill="#d7263d"/>
  <rect x="46.5" y="56" width="7" height="42" rx="3" fill="#fff"/>
  <rect x="31" y="81" width="38" height="8" fill="#2a2433"/><rect x="44" y="79.5" width="12" height="11" rx="2.5" fill="#f4c430"/><rect x="47" y="83" width="6" height="4" rx="1" fill="#2a2433"/>
  <rect x="30" y="94" width="40" height="7" rx="3.5" fill="#fff"/>
  <g transform="translate(34 62)"><g class="xm-arm xm-arml"><rect x="-5" y="-3" width="10" height="22" rx="5" fill="#c21f35"/><circle cx="0" cy="20" r="5.5" fill="#fff"/></g></g>
  <g transform="translate(66 62)"><g class="xm-arm xm-armr"><rect x="-5" y="-3" width="10" height="22" rx="5" fill="#c21f35"/><circle cx="0" cy="20" r="5.5" fill="#fff"/></g></g>
  <circle cx="50" cy="38" r="15" fill="#f6c9a5"/>
  <circle cx="42.5" cy="42" r="3.4" fill="#f4a39a" opacity=".7"/><circle cx="57.5" cy="42" r="3.4" fill="#f4a39a" opacity=".7"/>
  <circle cx="44.5" cy="35.5" r="1.7" fill="#2a2433"/><circle cx="55.5" cy="35.5" r="1.7" fill="#2a2433"/>
  <path d="M33 40q0 24 17 26q17-2 17-26q-6 9-17 9q-11 0-17-9z" fill="#fff"/>
  <ellipse cx="44" cy="46" rx="6" ry="3" fill="#f3f3f7"/><ellipse cx="56" cy="46" rx="6" ry="3" fill="#f3f3f7"/>
  <circle cx="50" cy="41.5" r="3" fill="#ee9a8d"/>
  <path d="M33 30q2-24 22-27q14-2 20 12q-9-2-14 2q-2 7-2 13z" fill="#d7263d"/>
  <rect x="31" y="27" width="40" height="10" rx="5" fill="#fff"/>
  <circle cx="77" cy="16" r="6" fill="#fff"/>
</g>`;

export function xmasHero({ name = '', top = null, offers = 0 } = {}) {
  const c = untilChristmas();
  const hello = name ? `All the best, ${String(name).split(' ')[0].replace(/[<>&"]/g, '')}` : 'All the best';
  const esc = t => String(t).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  return `<section class="xm" aria-label="Exam week">
  <div class="xm-scene">
    <svg viewBox="0 0 400 260" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Santa Claus lowering himself on a rope to a snowy chimney under a starry sky">
      <defs>
        <linearGradient id="xm-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b1233"/><stop offset=".55" stop-color="#27255e"/><stop offset="1" stop-color="#5b3d86"/></linearGradient>
        <radialGradient id="xm-moon" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff8dc"/><stop offset=".6" stop-color="#ffe9a8" stop-opacity=".5"/><stop offset="1" stop-color="#ffe9a8" stop-opacity="0"/></radialGradient>
        <linearGradient id="xm-aur" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#3ee6b0" stop-opacity="0"/><stop offset=".5" stop-color="#5ee7ff" stop-opacity=".5"/><stop offset="1" stop-color="#b57cff" stop-opacity="0"/></linearGradient>
        <linearGradient id="xm-snow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#cfd9f5"/></linearGradient>
      </defs>
      <rect width="400" height="260" fill="url(#xm-sky)"/>
      <g class="xm-aurora"><path d="M-20 70C60 20 140 90 220 40S360 60 430 30V90C340 120 260 70 190 100S50 120-20 100Z" fill="url(#xm-aur)" style="${phase(14)}"/></g>
      <g>${stars()}</g>
      <circle cx="338" cy="48" r="46" fill="url(#xm-moon)"/><circle cx="338" cy="48" r="15" fill="#fff3c4"/><circle cx="332" cy="44" r="3" fill="#f0dd9a" opacity=".6"/><circle cx="343" cy="53" r="2" fill="#f0dd9a" opacity=".6"/>
      <path d="M0 196Q60 150 130 190T260 180T400 170V260H0Z" fill="#3a3f7a"/>
      <path d="M0 214Q80 184 170 210T330 204T400 198V260H0Z" fill="#4b528f"/>
      <g class="xm-trees"><g fill="#0f4d3a"><path d="M100 214 118 168 136 214Z"/><path d="M108 188 118 154 128 188Z"/><path d="M14 218 32 172 50 218Z"/></g><g fill="#0c3b2c"><path d="M150 220 164 184 178 220Z"/></g></g>
      <g>
        <rect x="262" y="222" width="140" height="40" fill="#2b2f55"/>
        <rect x="278" y="232" width="20" height="16" rx="2" fill="#ffd77a" class="xm-win" style="${phase(5)}"/><rect x="330" y="232" width="20" height="16" rx="2" fill="#ffd77a" class="xm-win" style="${phase(7, 2)}"/>
        <path d="M244 226L330 166L416 226Z" fill="#1d2142"/><path d="M244 226L330 166L416 226L406 226L330 174L254 226Z" fill="url(#xm-snow)"/>
      </g>
      <g class="xm-gift-wrap"><g class="xm-gift" style="${phase(16)}"><rect x="291" y="132" width="18" height="16" rx="2" fill="#e63950"/><rect x="298" y="132" width="4" height="16" fill="#ffd166"/><rect x="291" y="138" width="18" height="4" fill="#ffd166"/><path d="M300 132q-7-8-9-2t9 2zM300 132q7-8 9-2t-9 2z" fill="#ffd166"/></g></g>
      <rect x="289" y="158" width="24" height="42" rx="2" fill="#7a3b30"/><path d="M289 170h24M289 182h24" stroke="#5e2c24" stroke-width="1.5"/>
      <ellipse cx="301" cy="158" rx="15" ry="5" fill="url(#xm-snow)"/><ellipse cx="301" cy="159" rx="9" ry="2.6" fill="#1a1a2a"/>
      <g class="xm-smoke"><circle cx="301" cy="150" r="4" style="${phase(5)}"/><circle cx="301" cy="150" r="5" style="${phase(5, 1.7)}"/><circle cx="301" cy="150" r="3.5" style="${phase(5, 3.3)}"/></g>
      <g transform="translate(258 0) scale(.85)"><g class="xm-rig" style="${phase(16)}">${SANTA.replace('class="xm-sway" style=""', `class="xm-sway" style="${phase(3.4)}"`)}</g></g>
      <g class="xm-treebig"><path d="M64 214 64 200" stroke="#5a3820" stroke-width="7"/><path d="M60 204 30 204 60 168 90 204Z" fill="#14683f"/><path d="M60 176 38 176 60 146 82 176Z" fill="#188049"/><path d="M60 150 44 150 60 124 76 150Z" fill="#1d9556"/><path class="xm-topstar" d="M60 112l3.2 7.2 7.8.7-5.9 5.2 1.8 7.7-6.9-4.1-6.9 4.1 1.8-7.7-5.9-5.2 7.8-.7z" fill="#ffd166" style="${phase(3)}"/>${treeLights()}</g>
      <path d="M0 238Q70 222 150 236T300 232T400 236V260H0Z" fill="url(#xm-snow)"/>
      <g>${snow()}</g>
      <path d="M0 6Q100 22 200 8T400 8" stroke="#14301f" stroke-width="1.6" fill="none"/>${bulbs()}
    </svg>
  </div>
  <div class="xm-copy">
    <span class="xm-chip">✦ Exam Week</span>
    <h2>${esc(hello)}!</h2>
    <p>Late-night study fuel, delivered to your room.</p>${offers ? '' : '<span class="xm-soon">🎁 Christmas offers · 18–25 Dec</span>'}
  </div>
  <div class="xm-tiles">
    <div class="xm-tile"><small>${c.done ? 'Today' : 'Until Christmas'}</small><b data-xmas-count>${countText(c)}</b></div>
    <button type="button" class="xm-tile" data-action="nav" data-page="${esc(top ? top.page : 'menu')}"><small>Top pick</small><b>${top ? esc(top.name) : 'See the menu'}</b></button>
    <button type="button" class="xm-tile" data-action="xmas-offers"><small>Christmas offers</small><b>${offers ? offers + ' live' : '18–25 Dec'}</b></button>
  </div>
</section>`;
}

/** Keeps the countdown text current without re-rendering the page (so no animation ever restarts). */
let ticker = 0;
export function startXmasTicker() {
  if (ticker) return;
  ticker = setInterval(() => {
    const els = document.querySelectorAll('[data-xmas-count]');
    if (els.length) { const t = countText(untilChristmas()); els.forEach(e => { if (e.textContent !== t) e.textContent = t; }); }
  }, 30000);
}

/** Whole-app Christmas theme: a body class (colours, backgrounds, every screen) plus one fixed snowfall layer.
    The layer lives outside the re-rendering app root, so it never restarts or flickers. */
export function mountXmasPage() {
  document.body.classList.add('xmas');
  if (document.getElementById('xm-page')) return;
  const r = rng(77); let flakes = '';
  for (let i = 0; i < 16; i++) {
    const s = (2.5 + r() * 3.5).toFixed(1), d = 9 + r() * 9;
    flakes += `<i style="left:${(r() * 100).toFixed(1)}%;width:${s}px;height:${s}px;--dx:${Math.round((r() - .5) * 90)}px;opacity:${(0.5 + r() * 0.4).toFixed(2)};${phase(d, r() * 20)}"></i>`;
  }
  const el = document.createElement('div');
  el.id = 'xm-page'; el.setAttribute('aria-hidden', 'true');
  el.innerHTML = `<div class="xmp-snow">${flakes}</div>`;
  document.body.appendChild(el);
}

/** Premium loading scene: Santa's sleigh and reindeer glide across a snowy night sky.
    Clock-based phases keep it moving from the first frame (no restart when the screen is replaced). */
const sleigh = `
<g class="sl-bob" style="${'__BOB__'}">
  <g class="sl-deer"><g fill="#241822">
    <ellipse cx="206" cy="52" rx="21" ry="9.5"/><path d="M222 48c5-6 8-12 14-14l4 5c-2 4-3 8-6 12z"/><circle cx="240" cy="36" r="5.2"/>
    <ellipse cx="150" cy="54" rx="19" ry="9"/><path d="M165 50c4-6 7-11 12-13l4 5c-2 4-3 7-5 11z"/><circle cx="183" cy="39" r="4.8"/>
  </g>
  <g stroke="#241822" stroke-width="3" stroke-linecap="round" fill="none"><path d="M241 31l-3-12M238 24l-6-3M243 31l5-11M246 24l5-3M184 34l-3-11M181 27l-6-3M186 34l5-10"/>
    <g class="sl-leg"><path d="M196 60l-6 16M214 60l6 15"/></g><g class="sl-leg sl-leg2"><path d="M200 60l-3 17M216 60l8 12M140 61l-6 16M158 61l6 14"/></g></g>
  <circle cx="244" cy="36.5" r="1.9" fill="#ff4d5e"/></g>
  <path d="M104 48C128 40 150 44 168 52M170 52C196 42 220 46 236 40" fill="none" stroke="#f1dca0" stroke-width="1.1" opacity=".85"/>
  <g class="sl-body">
    <path d="M10 70H92c10 0 16-8 14-18" fill="none" stroke="#f1c75c" stroke-width="3.2" stroke-linecap="round"/>
    <path d="M20 66V44c0-5 4-8 9-8h66c-1 10-3 14-9 16H42c-6 0-10 4-11 14z" fill="#c9243a"/>
    <path d="M20 66V44c0-5 4-8 9-8h8c-3 10-4 20-8 30z" fill="#a31a2e"/>
    <path d="M30 44h62" stroke="#f1c75c" stroke-width="1.6" opacity=".9"/>
    <circle cx="36" cy="32" r="14" fill="#7a4a2a"/><path d="M30 20q6-5 12 0" stroke="#f1c75c" stroke-width="2.4" fill="none" stroke-linecap="round"/><circle cx="36" cy="19" r="2.6" fill="#f1c75c"/>
    <rect x="22" y="38" width="11" height="9" rx="2" fill="#2f8f68" transform="rotate(-8 27 42)"/><rect x="25" y="38" width="3" height="9" fill="#f1dca0" transform="rotate(-8 27 42)"/>
    <ellipse cx="68" cy="34" rx="11" ry="12" fill="#d7263d"/><path d="M58 40h20v6H58z" fill="#2a2433"/><rect x="64" y="39" width="8" height="8" rx="1.6" fill="#f1c75c"/>
    <circle cx="70" cy="20" r="8" fill="#f6c9a5"/><path d="M62 21q0 14 8 15q8-1 8-15q-3 5-8 5q-5 0-8-5z" fill="#fff"/><circle cx="66.5" cy="19" r="1.1" fill="#2a2433"/><circle cx="73.5" cy="19" r="1.1" fill="#2a2433"/><circle cx="70" cy="22" r="1.6" fill="#ee9a8d"/>
    <path d="M62 17q2-14 15-14q8 0 9 9q-6-2-9 1q-1 5-1 7z" fill="#d7263d"/><rect x="61" y="14.5" width="22" height="5" rx="2.5" fill="#fff"/><circle cx="87" cy="9" r="3.4" fill="#fff"/>
    <path d="M78 36c10 0 16 4 22 8" stroke="#c21f35" stroke-width="5" stroke-linecap="round" fill="none"/><circle cx="101" cy="45" r="3" fill="#fff"/>
  </g>
</g>`;

export function xmasSplash(brandHtml) {
  const r = rng(31); let st = '', sn = '', tr = '';
  for (let i = 0; i < 30; i++) st += `<circle class="sp-star" cx="${(r() * 400).toFixed(1)}" cy="${(r() * 420).toFixed(1)}" r="${(.5 + r() * 1.1).toFixed(1)}" style="${phase(2.5 + r() * 4, r() * 6)}"/>`;
  for (let i = 0; i < 26; i++) sn += `<circle class="sp-flake" cx="${(r() * 420 - 10).toFixed(1)}" cy="-8" r="${(1.2 + r() * 2).toFixed(1)}" opacity="${(.5 + r() * .45).toFixed(2)}" style="--dx:${Math.round((r() - .5) * 50)}px;${phase(8 + r() * 7, r() * 14)}"/>`;
  for (let i = 0; i < 7; i++) tr += `<g class="sp-trail" style="${phase(11, -(i * .32) + 5.2)}"><path d="M0 0l2.6 6L9 8.6 2.6 11 0 17-2.6 11-9 8.6l6.4-2.6z" fill="#f4dc9a" opacity="${(.9 - i * .11).toFixed(2)}" transform="scale(${(1 - i * .1).toFixed(2)})"/></g>`;
  const T = '__BOB__';
  return `<div class="startup-splash xm-splash" role="status" aria-live="polite">
  <svg class="sp-sky" viewBox="0 0 400 800" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs>
      <linearGradient id="sp-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#060d24"/><stop offset=".5" stop-color="#10274a"/><stop offset=".82" stop-color="#1b4a52"/><stop offset="1" stop-color="#174536"/></linearGradient>
      <radialGradient id="sp-moon" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff6d8"/><stop offset=".35" stop-color="#ffe9a8" stop-opacity=".55"/><stop offset="1" stop-color="#ffe9a8" stop-opacity="0"/></radialGradient>
      <linearGradient id="sp-aur" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#3ee6b0" stop-opacity="0"/><stop offset=".5" stop-color="#6ee7d0" stop-opacity=".34"/><stop offset="1" stop-color="#9c8cff" stop-opacity="0"/></linearGradient>
      <linearGradient id="sp-hill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#cdd9ee"/></linearGradient>
    </defs>
    <rect width="400" height="800" fill="url(#sp-bg)"/>
    <g>${st}</g>
    <path class="sp-aurora" d="M-30 230C60 170 150 250 230 190S350 210 440 150V250C350 300 260 240 180 280S40 300-30 270Z" fill="url(#sp-aur)" style="${phase(16)}"/>
    <circle cx="318" cy="118" r="78" fill="url(#sp-moon)"/><circle cx="318" cy="118" r="26" fill="#fff4cd"/><circle cx="308" cy="111" r="4.5" fill="#efdc9a" opacity=".55"/><circle cx="326" cy="127" r="3" fill="#efdc9a" opacity=".55"/>
    <g class="sp-cloud" style="${phase(60)}" fill="#2a4572" opacity=".55"><ellipse cx="90" cy="320" rx="70" ry="11"/><ellipse cx="140" cy="312" rx="40" ry="9"/></g>
    <g class="sp-cloud sp-cloud2" style="${phase(80, 20)}" fill="#2a4572" opacity=".45"><ellipse cx="300" cy="400" rx="80" ry="12"/><ellipse cx="260" cy="392" rx="44" ry="9"/></g>
    <g class="sp-fly" style="${phase(11, -2)}">${tr}</g>
    <g class="sp-fly sp-santa" style="${phase(11, 0)}"><g transform="scale(1.2)">${sleigh.replace(T, phase(2.4))}</g></g>
    <path d="M0 700C70 668 150 700 230 684S350 676 400 690V800H0Z" fill="#0d3a2c"/>
    <g fill="#0a2d22"><path d="M24 706 40 660 56 706Z"/><path d="M32 684 40 646 48 684Z"/><path d="M330 700 346 648 362 700Z"/><path d="M338 676 346 636 354 676Z"/><path d="M360 712 372 676 384 712Z"/></g>
    <path d="M0 742C90 716 170 742 250 728S360 722 400 734V800H0Z" fill="url(#sp-hill)"/>
    <g>${sn}</g>
  </svg>
  <div class="sp-center"><div class="splash-logo">${brandHtml}</div><div class="splash-bar"><i></i></div><span class="splash-text">Preparing your menu</span></div>
</div>`;
}
