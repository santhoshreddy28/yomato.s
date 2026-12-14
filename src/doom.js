import '@fontsource-variable/oswald';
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

function stars() { const r = rng(21); let o = ''; for (let i = 0; i < 14; i++) o += `<circle class="dm-star" cx="${(r() * 400).toFixed(1)}" cy="${(r() * 70).toFixed(1)}" r="${(.4 + r() * .8).toFixed(1)}" style="${phase(3 + r() * 4, r() * 6)}"/>`; return o; }
function ash() { const r = rng(9); let o = ''; for (let i = 0; i < 22; i++) o += `<circle class="dm-ash" cx="${(r() * 420 - 10).toFixed(1)}" cy="-6" r="${(.8 + r() * 1.6).toFixed(1)}" style="--dx:${Math.round((r() - .3) * 50)}px;${phase(9 + r() * 9, r() * 18)}"/>`; return o; }
function embers() { const r = rng(14); let o = ''; for (let i = 0; i < 12; i++) o += `<circle class="dm-ember" cx="${(r() * 400).toFixed(1)}" cy="250" r="${(.8 + r() * 1.4).toFixed(1)}" style="--dx:${Math.round((r() - .5) * 50)}px;${phase(6 + r() * 6, r() * 12)}"/>`; return o; }
function ruins() {
  // broken towers: [x, width, height, lean]
  const t = [[-6, 36, 66, 0], [26, 20, 118, 3], [44, 34, 82, 0], [80, 16, 138, -4], [94, 40, 70, 0], [134, 28, 96, 2], [160, 22, 58, 0], [180, 30, 112, -3], [208, 38, 74, 0], [244, 22, 128, 4], [264, 36, 66, 0], [300, 24, 104, -2], [322, 36, 80, 0], [356, 30, 120, 3], [384, 30, 70, 0]];
  let o = '';
  t.forEach(([x, w, h, l], i) => { const y = 238 - h; o += `<path d="M${x} 238V${y + 8 + (i % 3) * 4}l${w * .3 + l} -${6 + (i % 4) * 3} ${w * .25} ${5 + (i % 2) * 6} ${w * .45 - l} -${4 + (i % 3) * 2}V238z"/>`; });
  return `<g fill="#060303">${o}</g>`;
}

export function doomHero({ name = '', top = null, offers = 0 } = {}) {
  const first = name ? String(name).split(' ')[0] : '';
  return `<section class="dm" aria-label="Doomsday week">
  <div class="dm-scene"><svg viewBox="0 0 400 260" preserveAspectRatio="xMidYMid slice" role="img" aria-label="A black eclipse over a ruined skyline under an ember-orange sky">
    <defs>
      <linearGradient id="dm-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#070405"/><stop offset=".45" stop-color="#2a0e09"/><stop offset=".8" stop-color="#8a3110"/><stop offset="1" stop-color="#e0701f"/></linearGradient>
      <radialGradient id="dm-halo" cx=".5" cy=".5" r=".5"><stop offset=".3" stop-color="#ffd9a0" stop-opacity=".0"/><stop offset=".42" stop-color="#ffb35c" stop-opacity=".55"/><stop offset=".6" stop-color="#ff6a1a" stop-opacity=".22"/><stop offset="1" stop-color="#ff6a1a" stop-opacity="0"/></radialGradient>
      <linearGradient id="dm-ground" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1a0a06"/><stop offset="1" stop-color="#050202"/></linearGradient>
    </defs>
    <rect width="400" height="260" fill="url(#dm-sky)"/>
    <g>${stars()}</g>
    <circle cx="292" cy="88" r="112" fill="url(#dm-halo)" class="dm-pulse" style="${phase(7)}"/>
    <circle cx="292" cy="88" r="43" fill="#050203"/>
    <circle cx="292" cy="88" r="43.6" fill="none" stroke="#ffd08a" stroke-width="1.6" stroke-opacity=".95"/>
    <path d="M262 62a43 43 0 0 1 24-17" fill="none" stroke="#fff4dc" stroke-width="3" stroke-linecap="round" class="dm-flare" style="${phase(7)}"/>
    <circle cx="259" cy="66" r="4" fill="#fff4dc" class="dm-flare" style="${phase(7)}"/>
    <g class="dm-rays" style="${phase(120)}" stroke="#ffb35c" stroke-opacity=".16" stroke-width="1"><path d="M292 88 292 -40M292 88 380 -20M292 88 430 88M292 88 380 200M292 88 204 -20M292 88 154 88M292 88 204 200"/></g>
    ${ruins()}
    <path d="M0 238C80 232 160 242 240 236S360 240 400 234V260H0z" fill="url(#dm-ground)"/>
    <g fill="none" stroke="#ff7a1f" stroke-linecap="round" class="dm-crack" style="${phase(6)}"><path d="M40 252 70 244 96 250 128 242M210 254 236 246 262 252 296 244 330 250" stroke-width="1.4"/></g>
    <g fill="#c9b9a8" opacity=".75">${ash()}</g>
    <g fill="#ff9a3c">${embers()}</g>
  </svg></div>
  <div class="dm-copy">
    <span class="dm-chip">Exam week</span>
    <h2>${first ? `<small>${esc(first)},</small>` : ''}Survive<br>the week</h2>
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

/** One fixed layer of drifting ash, outside the re-rendering app root. */
export function mountDoomPage() {
  document.body.classList.add('doom');
  if (document.getElementById('dm-page')) return;
  const r = rng(55); let e = '';
  for (let i = 0; i < 18; i++) { const z = (2 + r() * 3).toFixed(1); e += `<i style="left:${(r() * 100).toFixed(1)}%;width:${z}px;height:${z}px;--dx:${Math.round((r() - .3) * 70)}px;${phase(16 + r() * 14, r() * 30)}"></i>`; }
  const el = document.createElement('div'); el.id = 'dm-page'; el.setAttribute('aria-hidden', 'true'); el.innerHTML = e; document.body.appendChild(el);
}
