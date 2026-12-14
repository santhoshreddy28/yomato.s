import '@fontsource/chakra-petch/500.css';
import '@fontsource/chakra-petch/600.css';
import '@fontsource/chakra-petch/700.css';
import './doom.css';

/* Original "Doomsday week" theme: gunmetal, toxic emerald glow, a cracked ring in the sky, ember drift.
   Everything is our own artwork (inline SVG + CSS transform/opacity animation). Animation phases come from the
   wall clock so a page re-render never restarts or jumps them. */
const IST = 19800000;
export function doomActive() {
  try { const q = new URLSearchParams(location.search); if (q.has('doom')) return true; if (q.has('xmas')) return false; } catch { /* ignore */ }
  const d = new Date(Date.now() + IST), m = d.getUTCMonth() + 1, day = d.getUTCDate();
  return m === 12 && day >= 14 && day <= 20;
}
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const phase = (dur, off = 0) => { const T = Date.now() / 1000; return `animation-duration:${dur}s;animation-delay:-${((((T - off) % dur) + dur) % dur).toFixed(2)}s`; };
const esc = t => String(t).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));

/** Time left until 21 Dec 00:00 IST, when the week ends. */
function left() {
  const now = Date.now() + IST, y = new Date(now).getUTCFullYear(), ms = Math.max(0, Date.UTC(y, 11, 21) - now);
  return [Math.floor(ms / 864e5), Math.floor(ms % 864e5 / 36e5), Math.floor(ms % 36e5 / 6e4)];
}
const two = n => String(n).padStart(2, '0');
const clockHtml = () => { const [d, h, m] = left(); return [[d, 'days'], [h, 'hrs'], [m, 'min']].map(([v, l]) => `<span><b>${two(v)}</b><i>${l}</i></span>`).join('<em>:</em>'); };

function stars() { const r = rng(21); let o = ''; for (let i = 0; i < 22; i++) o += `<circle class="dm-star" cx="${(r() * 400).toFixed(1)}" cy="${(r() * 130).toFixed(1)}" r="${(.5 + r()).toFixed(1)}" style="${phase(3 + r() * 4, r() * 6)}"/>`; return o; }
function embers() { const r = rng(9); let o = ''; for (let i = 0; i < 18; i++) o += `<circle class="dm-ember" cx="${(r() * 400).toFixed(1)}" cy="262" r="${(.8 + r() * 1.6).toFixed(1)}" style="--dx:${Math.round((r() - .5) * 60)}px;${phase(7 + r() * 7, r() * 14)}"/>`; return o; }
function skyline() {
  // ruined hostel blocks: [x, width, height]
  const b = [[0, 34, 62], [30, 26, 96], [54, 40, 70], [92, 22, 118], [112, 44, 80], [158, 30, 58], [186, 24, 104], [208, 46, 72], [252, 28, 90], [278, 38, 60], [314, 26, 112], [338, 34, 78], [370, 36, 94]];
  const r = rng(4); let o = '', w = '';
  b.forEach(([x, wd, h], i) => {
    const y = 236 - h; o += `<path d="M${x} 236V${y + (i % 3) * 5}l${wd * .35} -${4 + (i % 4) * 3} ${wd * .3} ${3 + (i % 2) * 4} ${wd * .35} -3V236z"/>`;
    if (i % 2 === 0) w += `<rect class="dm-win" x="${x + 6}" y="${y + 16}" width="5" height="7" rx="1" style="${phase(5 + r() * 5, r() * 9)}"/>`;
  });
  return `<g fill="#06090b">${o}</g><g fill="#ffb347">${w}</g>`;
}

export function doomHero({ name = '', top = null, offers = 0 } = {}) {
  const first = name ? String(name).split(' ')[0] : '';
  return `<section class="dm" aria-label="Doomsday week">
  <div class="dm-scene"><svg viewBox="0 0 400 260" preserveAspectRatio="xMidYMid slice" role="img" aria-label="A cracked glowing ring above a ruined skyline at night">
    <defs>
      <linearGradient id="dm-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#04060a"/><stop offset=".6" stop-color="#0a1a17"/><stop offset="1" stop-color="#143a30"/></linearGradient>
      <radialGradient id="dm-glow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#3dffb0" stop-opacity=".5"/><stop offset=".55" stop-color="#1fc98a" stop-opacity=".16"/><stop offset="1" stop-color="#1fc98a" stop-opacity="0"/></radialGradient>
      <linearGradient id="dm-ring" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#b6ffe0"/><stop offset=".5" stop-color="#2fe39f"/><stop offset="1" stop-color="#0f8f63"/></linearGradient>
      <linearGradient id="dm-fog" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2fe39f" stop-opacity="0"/><stop offset="1" stop-color="#2fe39f" stop-opacity=".22"/></linearGradient>
    </defs>
    <rect width="400" height="260" fill="url(#dm-sky)"/>
    <g>${stars()}</g>
    <circle cx="286" cy="96" r="118" fill="url(#dm-glow)" class="dm-pulse" style="${phase(6)}"/>
    <g class="dm-ringwrap">
      <g class="dm-spin" style="${phase(60)}"><circle cx="286" cy="96" r="70" fill="none" stroke="url(#dm-ring)" stroke-width="3.2" stroke-dasharray="150 22 90 16 120 30 14 18"/><circle cx="286" cy="96" r="58" fill="none" stroke="#2fe39f" stroke-opacity=".45" stroke-width="1" stroke-dasharray="3 7"/></g>
      <g class="dm-spin dm-rev" style="${phase(90)}"><circle cx="286" cy="96" r="84" fill="none" stroke="#2fe39f" stroke-opacity=".28" stroke-width="1.2" stroke-dasharray="34 12 6 12"/></g>
      <g stroke="#7bffc9" stroke-opacity=".55" stroke-width="1" fill="none" stroke-linecap="round"><path d="M286 96 258 70 246 52 232 46M286 96 318 74 332 50M286 96 300 132 292 160M286 96 252 112 238 130"/></g>
      <circle cx="286" cy="96" r="7" fill="#d9fff0" class="dm-core" style="${phase(3)}"/>
    </g>
    ${skyline()}
    <rect x="0" y="150" width="400" height="110" fill="url(#dm-fog)"/>
    <path d="M0 236H400V260H0z" fill="#04070a"/>
    <g fill="#ff9d3d" opacity=".9">${embers()}</g>
  </svg></div>
  <div class="dm-copy">
    <span class="dm-chip">⚠ Exam week protocol</span>
    <h2>${first ? esc(first) + ', s' : 'S'}urvive the week.</h2>
    <p>Supply drops to your room, any hour.</p>
    <div class="dm-clock" data-doom-clock aria-label="Time left in the week">${clockHtml()}</div>
  </div>
  <div class="dm-tiles">
    <button type="button" class="dm-tile" data-action="nav" data-page="${esc(top ? top.page : 'menu')}"><small>Top supply</small><b>${top ? esc(top.name) : 'See the menu'}</b></button>
    <button type="button" class="dm-tile" data-action="xmas-offers"><small>Christmas offers</small><b>${offers ? offers + ' live' : '18–25 Dec'}</b></button>
  </div>
</section>`;
}

let ticker = 0;
export function startDoomTicker() {
  if (ticker) return;
  ticker = setInterval(() => { const h = clockHtml(); document.querySelectorAll('[data-doom-clock]').forEach(e => { if (e.innerHTML !== h) e.innerHTML = h; }); }, 30000);
}

/** One fixed ember layer outside the re-rendering app root. */
export function mountDoomPage() {
  document.body.classList.add('doom');
  if (document.getElementById('dm-page')) return;
  const r = rng(55); let e = '';
  for (let i = 0; i < 16; i++) { const z = (2 + r() * 3).toFixed(1); e += `<i style="left:${(r() * 100).toFixed(1)}%;width:${z}px;height:${z}px;--dx:${Math.round((r() - .5) * 80)}px;${phase(14 + r() * 14, r() * 28)}"></i>`; }
  const el = document.createElement('div'); el.id = 'dm-page'; el.setAttribute('aria-hidden', 'true'); el.innerHTML = e; document.body.appendChild(el);
}
