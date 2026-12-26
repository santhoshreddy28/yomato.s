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
  return false;   // Christmas theme switched off (preview with ?xmas). Previously: m === 12 && day >= 12 && day <= 31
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
      <circle cx="338" cy="48" r="46" fill="url(#xm-moon)"/>${MOON_SVG.replace('<svg class="sp-moon" viewBox', '<svg class="xm-realmoon" x="314" y="24" width="48" height="48" viewBox')}
      <path class="xm-shoot" d="M0 0L-34 -14" stroke="#fff" stroke-width="1.6" stroke-linecap="round" style="${phase(9, 2)}"/>
      <g class="xm-far" style="${phase(15, 4)}"><path d="M0 0l9-2 3 3-9 3z" fill="#f4dc9a"/><path d="M-4 4h14" stroke="#f4dc9a" stroke-width="1.2" opacity=".7"/><ellipse cx="-12" cy="0" rx="5" ry="1.8" fill="#241822"/><ellipse cx="-22" cy="1" rx="5" ry="1.8" fill="#241822"/><circle cx="-4" cy="1" r="1.2" fill="#ff4d5e"/></g>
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
    <p>Late-night study fuel, delivered to your room.</p>${offers ? '' : '<span class="xm-soon">🎁 Christmas offers · 20–25 Dec</span>'}
  </div>
  <div class="xm-tiles">
    <div class="xm-tile"><small>${c.done ? 'Today' : 'Until Christmas'}</small><b data-xmas-count>${countText(c)}</b></div>
    <button type="button" class="xm-tile" data-action="nav" data-page="${esc(top ? top.page : 'menu')}"><small>Top pick</small><b>${top ? esc(top.name) : 'See the menu'}</b></button>
    <button type="button" class="xm-tile" data-action="xmas-offers"><small>Christmas offers</small><b>${offers ? offers + ' live' : '20–25 Dec'}</b></button>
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

const MOON_SVG = `<svg class="sp-moon" viewBox="0 0 200 200" aria-hidden="true">
  <defs>
    <clipPath id="mn-c"><circle cx="100" cy="100" r="98"/></clipPath>
    <radialGradient id="mn-base" cx=".38" cy=".34" r=".78"><stop offset="0" stop-color="#fffdf2"/><stop offset=".55" stop-color="#e9e3cf"/><stop offset="1" stop-color="#b9b2a0"/></radialGradient>
    <radialGradient id="mn-shade" cx=".36" cy=".32" r=".8"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset=".86" stop-color="#1b1a16" stop-opacity=".42"/><stop offset="1" stop-color="#0c0b09" stop-opacity=".78"/></radialGradient>
    <radialGradient id="mn-pit"><stop offset="0" stop-color="#6f6a5c" stop-opacity=".55"/><stop offset=".7" stop-color="#7d786a" stop-opacity=".3"/><stop offset="1" stop-color="#7d786a" stop-opacity="0"/></radialGradient>
    <filter id="mn-blur" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="5"/></filter>
    <filter id="mn-soft"><feGaussianBlur stdDeviation="1.1"/></filter>
    <filter id="mn-grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="3" seed="4" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 .5  0 0 0 0 .48  0 0 0 0 .42  0 0 0 .9 -.28"/></filter>
    <filter id="mn-tex" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".022 .03" numOctaves="5" seed="11" result="t"/><feColorMatrix in="t" type="matrix" values="0 0 0 0 .36  0 0 0 0 .34  0 0 0 0 .3  .0 .0 1.7 0 -.62"/></filter>
  </defs>
  <g clip-path="url(#mn-c)">
    <circle cx="100" cy="100" r="100" fill="url(#mn-base)"/>
    <rect width="200" height="200" filter="url(#mn-tex)" opacity=".7"/>
    <g filter="url(#mn-blur)" fill="#8a8575" opacity=".52">
      <ellipse cx="70" cy="64" rx="22" ry="17" transform="rotate(-18 70 64)"/>
      <ellipse cx="108" cy="58" rx="15" ry="12"/>
      <ellipse cx="128" cy="84" rx="19" ry="14" transform="rotate(14 128 84)"/>
      <ellipse cx="92" cy="104" rx="14" ry="10" transform="rotate(-10 92 104)"/>
      <ellipse cx="52" cy="102" rx="16" ry="26" transform="rotate(8 52 102)"/>
      <ellipse cx="122" cy="116" rx="9" ry="7"/>
    </g>
    <g filter="url(#mn-soft)">
      <circle cx="146" cy="138" r="13" fill="url(#mn-pit)"/><circle cx="146" cy="138" r="13" fill="none" stroke="#fffdf0" stroke-opacity=".5" stroke-width="1.3" stroke-dasharray="40 100"/>
      <circle cx="82" cy="148" r="10" fill="url(#mn-pit)"/><circle cx="82" cy="148" r="10" fill="none" stroke="#fffdf0" stroke-opacity=".45" stroke-width="1.2" stroke-dasharray="30 80"/>
      <circle cx="110" cy="40" r="7" fill="url(#mn-pit)"/>
      <circle cx="154" cy="96" r="6" fill="url(#mn-pit)"/>
      <circle cx="58" cy="132" r="8" fill="url(#mn-pit)"/>
      <circle cx="120" cy="164" r="6" fill="url(#mn-pit)"/>
      <circle cx="40" cy="72" r="5" fill="url(#mn-pit)"/>
      <circle cx="134" cy="56" r="4.5" fill="url(#mn-pit)"/>
    </g>
    <g stroke="#fffdf0" stroke-opacity=".28" stroke-width=".7" fill="none"><path d="M100 20 L104 52 M100 20 L90 48 M100 20 L118 44 M100 20 L82 38"/></g>
    <circle cx="100" cy="20" r="3.4" fill="#fffef6" opacity=".9"/>
    <rect width="200" height="200" filter="url(#mn-grain)" opacity=".35"/>
    <circle cx="100" cy="100" r="100" fill="url(#mn-shade)"/>
  </g>
</svg>`;


/** A snow-dusted fir: stacked, ragged tiers shaded light-to-dark, a trunk and snow caught on each tier. */
function fir(r, cx, base, h, w, snow, lights = false) {
  const n = 6 + Math.round(r() * 2), top = base - h; let body = '', caps = '';
  for (let i = 0; i < n; i++) {
    const t0 = i / n, t1 = (i + 1) / n, y0 = top + h * Math.max(0, t0 - .1) * .94, y1 = top + h * (.12 + t1 * .86), w1 = w * (.22 + .78 * t1), w0 = w * (.1 + .78 * t0) * .9;
    let edge = ''; const teeth = 5;
    for (let k = 0; k <= teeth; k++) { const f = k / teeth, x = cx + w1 - 2 * w1 * f, y = y1 + (k % 2 ? -h * .018 : h * .012) + (r() - .5) * h * .01; edge += ` L${x.toFixed(1)} ${y.toFixed(1)}`; }
    body += `<path d="M${(cx).toFixed(1)} ${y0.toFixed(1)} L${(cx + w0).toFixed(1)} ${(y0 + (y1 - y0) * .35).toFixed(1)} L${(cx + w1).toFixed(1)} ${y1.toFixed(1)}${edge} L${(cx - w1).toFixed(1)} ${y1.toFixed(1)} L${(cx - w0).toFixed(1)} ${(y0 + (y1 - y0) * .35).toFixed(1)}Z"/>`;
    if (snow) { const sy = y0 + (y1 - y0) * .34; caps += `<path d="M${cx.toFixed(1)} ${y0.toFixed(1)} L${(cx + w0 * .9 + (w1 - w0) * .3).toFixed(1)} ${sy.toFixed(1)} Q${(cx + w1 * .5).toFixed(1)} ${(sy + h * .03).toFixed(1)} ${cx.toFixed(1)} ${(sy + h * .012).toFixed(1)} Q${(cx - w1 * .5).toFixed(1)} ${(sy + h * .03).toFixed(1)} ${(cx - w0 * .9 - (w1 - w0) * .3).toFixed(1)} ${sy.toFixed(1)}Z"/>`; }
  }
  let bulbs = '';
  if (lights) { const cols = ['#ff5a5f', '#ffd166', '#7ae0ff', '#9bff9b', '#ff9bd2']; for (let i = 0; i < 16; i++) { const t = .18 + r() * .74, y = top + h * t, half = w * (.2 + .78 * t) * .85, xx = cx + (r() * 2 - 1) * half; bulbs += `<circle class="fr-bulb" cx="${xx.toFixed(1)}" cy="${y.toFixed(1)}" r="${(2 + r() * 1.4).toFixed(1)}" fill="${cols[i % 5]}" style="${phase(1.6 + r() * 2, r() * 3)}"/>`; } }
  return `<g><rect x="${(cx - w * .06).toFixed(1)}" y="${(base - h * .06).toFixed(1)}" width="${(w * .12).toFixed(1)}" height="${(h * .08).toFixed(1)}" fill="#2a1a12"/><g fill="url(#fr-g)">${body}</g>${snow ? `<g fill="#f3f7fc" opacity=".92">${caps}</g>` : ''}${bulbs}<path d="M${cx.toFixed(1)} ${top.toFixed(1)}L${(cx + w * .1).toFixed(1)} ${(top + h * .3).toFixed(1)}L${(cx - w * .1).toFixed(1)} ${(top + h * .3).toFixed(1)}Z" fill="#fff" opacity=".35"/></g>`;
}
function forest(seed) {
  const r = rng(seed); let far = '', mid = '', near = '';
  for (let i = 0; i < 34; i++) { const x = r() * 1240 - 20, h = 70 + r() * 60; far += fir(r, x, 292, h, h * .27, false); }
  for (let i = 0; i < 17; i++) { const x = r() * 1240 - 20, h = 120 + r() * 80; mid += fir(r, x, 298, h, h * .3, true); }
  for (const x of [26, 96, 1112, 1184, 640 + (r() - .5) * 80, 330, 900]) { const h = 200 + r() * 70; near += fir(r, x, 306, h, h * .32, true, true); }
  return `<svg class="sp-forest" viewBox="0 0 1200 300" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <defs><linearGradient id="fr-g" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2f7d5c"/><stop offset=".5" stop-color="#1a5a42"/><stop offset="1" stop-color="#0b3024"/></linearGradient>
      <linearGradient id="fr-haze" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2d5b6e" stop-opacity="0"/><stop offset="1" stop-color="#2d5b6e" stop-opacity=".55"/></linearGradient></defs>
    <g opacity=".5" style="filter:saturate(.6) brightness(.8)">${far}</g><rect y="150" width="1200" height="150" fill="url(#fr-haze)"/>
    <g opacity=".85">${mid}</g><g>${near}</g></svg>`;
}
export function xmasSplash(brandHtml) {
  const r = rng(31); let st = '', sn = '', tr = '';
  for (let i = 0; i < 70; i++) { const big = r() > .88; st += `<i class="sp-star${big ? ' big' : ''}" style="left:${(r() * 100).toFixed(1)}%;top:${(r() * 62).toFixed(1)}%;${phase(2.5 + r() * 4, r() * 6)}"></i>`; }
  for (let i = 0; i < 40; i++) sn += `<i class="sp-flake" style="left:${(r() * 104 - 2).toFixed(1)}%;--s:${(2 + r() * 3).toFixed(1)}px;--dx:${Math.round((r() - .5) * 90)}px;opacity:${(.45 + r() * .5).toFixed(2)};${phase(8 + r() * 8, r() * 16)}"></i>`;
  for (let i = 1; i <= 8; i++) tr += `<i class="sp-spark" style="animation-delay:${(i * .09).toFixed(2)}s;--k:${(1 - i * .09).toFixed(2)}"></i>`;
  const T = '__BOB__';
  return `<div class="startup-splash xm-splash" role="status" aria-live="polite">
  <div class="sp-sky" aria-hidden="true">
    <div class="sp-stars">${st}</div>
    <div class="sp-aurora"></div><div class="sp-aurora sp-aurora2"></div>
    <div class="sp-moonwrap">${MOON_SVG}</div>
    <i class="sp-shoot s1"></i><i class="sp-shoot s2"></i><i class="sp-shoot s3"></i><div class="sp-cloud c1"></div><div class="sp-cloud c2"></div>
        ${forest(77)}
    <svg class="sp-hills" viewBox="0 0 1200 200" preserveAspectRatio="none">
      <path d="M0 80C160 40 330 90 520 64S900 30 1200 72V200H0Z" fill="#0d3a2c"/>
      <path d="M0 130C180 96 350 136 560 118S960 100 1200 126V200H0Z" fill="#e8eef8"/>
      <path d="M0 160C200 138 420 168 640 154S1000 140 1200 158V200H0Z" fill="#cfdaee"/>
    </svg>
    <div class="sp-sparks">${tr}</div><div class="sp-fly"><i class="sp-gift g1"></i><i class="sp-gift g2"></i><svg class="sp-santa" viewBox="0 0 262 90">${sleigh.replace(T, phase(2.4))}</svg></div>
    <svg class="sp-cabin" viewBox="0 0 120 100" aria-hidden="true">
      <g class="cb-smoke"><circle cx="86" cy="22" r="5"/><circle cx="86" cy="22" r="5"/><circle cx="86" cy="22" r="5"/></g>
      <rect x="80" y="26" width="11" height="22" fill="#4a2c20"/><rect x="78" y="24" width="15" height="4" fill="#f3f7fc"/>
      <path d="M8 52 60 14l52 38Z" fill="#f3f7fc"/><path d="M14 52 60 18l46 34Z" fill="#3b2418"/><path d="M8 52 60 14l52 38" fill="none" stroke="#f3f7fc" stroke-width="5" stroke-linejoin="round"/>
      <rect x="20" y="52" width="80" height="40" fill="#5a3826"/><rect x="20" y="52" width="80" height="4" fill="#3b2418"/>
      <g stroke="#3f2618" stroke-width=".8" opacity=".7"><path d="M20 62h80M20 72h80M20 82h80"/></g>
      <rect class="cb-win" x="30" y="62" width="18" height="16" rx="2" fill="#ffc861"/><rect class="cb-win cb-win2" x="72" y="62" width="18" height="16" rx="2" fill="#ffc861"/>
      <path d="M39 62v16M30 70h18M81 62v16M72 70h18" stroke="#3b2418" stroke-width="1.4"/>
      <rect x="54" y="66" width="12" height="26" rx="2" fill="#2f1d13"/><circle cx="63" cy="80" r="1" fill="#f1c75c"/>
      <ellipse cx="60" cy="94" rx="58" ry="6" fill="#e8eef8"/>
    </svg>
    <div class="sp-snow">${sn}</div>
  </div>
  <div class="sp-center"><div class="splash-logo">${brandHtml}</div><div class="splash-bar"><i></i></div><span class="splash-text">Preparing your menu</span></div>
</div>`;
}

/* ---------- "Christmas offers begin" ad shown once after loading ---------- */
const istYear = () => new Date(Date.now() + 19800000).getUTCFullYear();
const adWindow = () => { const y = istYear(); return { start: Date.UTC(y, 11, 20, 15, 30), end: Date.UTC(y, 11, 25, 18, 30) }; };   // 20 Dec 9:00 PM IST → end of 25 Dec IST
export const xmasAdDue = () => { try { if (sessionStorage.getItem('yomato.xmasad')) return false; } catch { /* ignore */ } return Date.now() < adWindow().end; };
function adParts(ms) { const s = Math.max(0, Math.floor(ms / 1000)); return [Math.floor(s / 86400), Math.floor(s % 86400 / 3600), Math.floor(s % 3600 / 60), s % 60].map(n => String(n).padStart(2, '0')); }
function adMarkup() {
  const w = adWindow(), live = Date.now() >= w.start, [d, h, m, s] = adParts((live ? w.end : w.start) - Date.now());
  const r = rng(9); let flakes = '', bulbs = '';
  for (let i = 0; i < 22; i++) flakes += `<i style="left:${(r() * 100).toFixed(1)}%;--s:${(2 + r() * 3).toFixed(1)}px;--dx:${Math.round((r() - .5) * 60)}px;${phase(7 + r() * 6, r() * 12)}"></i>`;
  const cols = ['#ff5a5f', '#ffd166', '#7ae0ff', '#9bff9b', '#ff9bd2'];
  for (let i = 0; i < 14; i++) bulbs += `<b style="background:${cols[i % 5]};color:${cols[i % 5]};${phase(1.8 + (i % 3) * .5, i * .31)}"></b>`;
  return `<div class="xa-card" role="dialog" aria-modal="true" aria-labelledby="xa-title">
    <div class="xa-snow" aria-hidden="true">${flakes}</div><div class="xa-lights" aria-hidden="true">${bulbs}</div>
    <button type="button" class="xa-close" data-xa-close aria-label="Close">✕</button>
    <div class="xa-star" aria-hidden="true">✦</div>
    <p class="xa-kicker">${live ? 'Happening now' : 'Coming soon'}</p>
    <h2 id="xa-title">Christmas Offers<br><em>${live ? 'are live!' : 'begin soon'}</em></h2>
    <p class="xa-sub">${live ? 'Grab them before they end on 25 December.' : 'Starts 20 December at 9:00 PM and runs till 25 December.'}</p>
    <p class="xa-label">${live ? 'Offers end in' : 'Offers begin in'}</p>
    <div class="xa-count" data-xa-count>${[['Days', d], ['Hours', h], ['Mins', m], ['Secs', s]].map(([l, v]) => `<div><b>${v}</b><small>${l}</small></div>`).join('')}</div>
    <button type="button" class="xa-cta" data-xa-close>${live ? 'Start ordering' : 'Got it'}</button>
    <button type="button" class="xa-skip" data-xa-close>Skip</button>
  </div>`;
}
let adTimer = 0;
export function showXmasAd() {
  if (document.getElementById('xm-ad') || !xmasAdDue()) return;
  try { sessionStorage.setItem('yomato.xmasad', '1'); } catch { /* ignore */ }
  const host = document.createElement('div'); host.id = 'xm-ad'; host.innerHTML = adMarkup(); document.body.appendChild(host);
  const close = () => { clearInterval(adTimer); host.classList.add('out'); document.removeEventListener('keydown', esc); setTimeout(() => host.remove(), 260); };
  const esc = e => { if (e.key === 'Escape') close(); };
  host.addEventListener('click', e => { if (e.target === host || e.target.closest('[data-xa-close]')) close(); });
  document.addEventListener('keydown', esc);
  const tick = () => { const w = adWindow(), live = Date.now() >= w.start, el = host.querySelector('[data-xa-count]'); if (!el) return;
    const p = adParts((live ? w.end : w.start) - Date.now()); el.querySelectorAll('b').forEach((b, i) => { if (b.textContent !== p[i]) b.textContent = p[i]; }); };
  adTimer = setInterval(tick, 1000);
  const bar = document.createElement('div'); bar.className = 'xa-bar'; bar.innerHTML = '<i></i>'; host.querySelector('.xa-card')?.appendChild(bar);
  setTimeout(() => { if (document.body.contains(host)) close(); }, 5000);   // auto-dismiss after 5 s
}
