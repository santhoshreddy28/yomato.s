/* Small interface helpers: haptic taps, add-to-basket flight, favourites, quick search, offline banner. */
import './ux.css';

export const tap = (ms = 8) => { try { navigator.vibrate?.(ms); } catch { /* not supported */ } };

/* ---------- favourites (kept on this device) ---------- */
const FKEY = 'yomato.favs';
let favs = new Set();
try { favs = new Set(JSON.parse(localStorage.getItem(FKEY) || '[]')); } catch { /* private mode */ }
export const isFav = id => favs.has(id);
export function toggleFav(id) {
  favs.has(id) ? favs.delete(id) : favs.add(id);
  try { localStorage.setItem(FKEY, JSON.stringify([...favs])); } catch { /* ignore */ }
  return favs.has(id);
}

/* ---------- quick search + chips (filters the visible cards; no re-render, so typing never loses focus) ---------- */
export const find = { q: '', saved: false, cheap: false };
export const findBarHtml = () => `<div class="findbar" role="search"><label class="find-input"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input id="find-q" type="search" inputmode="search" enterkeyhint="search" autocomplete="off" placeholder="Search the menu" aria-label="Search the menu" value="${find.q.replace(/[&<>"]/g, '')}"></label><button type="button" class="pill find-chip ${find.saved ? 'active' : ''}" data-action="find-chip" data-chip="saved" aria-pressed="${find.saved}">♥ Saved</button><button type="button" class="pill find-chip ${find.cheap ? 'active' : ''}" data-action="find-chip" data-chip="cheap" aria-pressed="${find.cheap}">Under ₹50</button></div>`;
export function applyFind() {
  const grid = document.querySelector('.dish-grid'); if (!grid) return;
  const q = find.q.trim().toLowerCase(); let shown = 0;
  grid.querySelectorAll('.dish').forEach(card => {
    const name = card.dataset.juiceName || '', price = Number(card.dataset.price || 0);
    const hide = (q && !name.includes(q)) || (find.saved && card.dataset.fav !== '1') || (find.cheap && !(price > 0 && price < 50));
    card.classList.toggle('find-hide', !!hide);
    if (!hide && !card.hidden) shown++;
  });
  let empty = grid.parentElement.querySelector('.find-empty');
  const filtering = q || find.saved || find.cheap;
  if (filtering && !shown) {
    if (!empty) { empty = document.createElement('p'); empty.className = 'find-empty'; grid.after(empty); }
    empty.textContent = find.saved && !q && !find.cheap ? 'No saved items yet — tap the heart on anything you love.' : 'Nothing matches that. Try another word.';
  } else empty?.remove();
}
export function onFindInput(e) { if (e.target.id !== 'find-q') return; find.q = e.target.value; applyFind(); }
export function onFindChip(btn) { const k = btn.dataset.chip; find[k] = !find[k]; btn.classList.toggle('active', find[k]); btn.setAttribute('aria-pressed', find[k]); applyFind(); }

/* ---------- a small dot flies from the tapped button into the basket ---------- */
export function flyToCart(from) {
  try {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const a = from.getBoundingClientRect();
    const target = document.querySelector('.dock .dock-price,.dock') || document.querySelector('.tabbar');
    const t = target ? target.getBoundingClientRect() : { left: innerWidth / 2, top: innerHeight - 60, width: 0, height: 0 };
    const dot = document.createElement('i'); dot.className = 'fly-dot'; document.body.append(dot);
    const sx = a.left + a.width / 2 - 8, sy = a.top + a.height / 2 - 8, ex = t.left + Math.min(40, t.width / 2) - 8, ey = t.top + t.height / 2 - 8;
    const anim = dot.animate([{ transform: `translate(${sx}px,${sy}px) scale(1)`, opacity: 1 }, { transform: `translate(${(sx + ex) / 2}px,${Math.min(sy, ey) - 70}px) scale(1.15)`, opacity: 1, offset: .5 }, { transform: `translate(${ex}px,${ey}px) scale(.4)`, opacity: .2 }], { duration: 520, easing: 'cubic-bezier(.4,.1,.3,1)' });
    anim.onfinish = () => { dot.remove(); const d = document.querySelector('.dock'); d?.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.035)' }, { transform: 'scale(1)' }], { duration: 260 }); };
  } catch { /* purely decorative */ }
}

/* ---------- offline banner ---------- */
export function initNetBanner() {
  const el = document.createElement('div'); el.id = 'net-banner'; el.setAttribute('role', 'status'); el.hidden = true; document.body.append(el);
  let t;
  const off = () => { clearTimeout(t); el.className = 'off'; el.textContent = 'You’re offline — reconnecting…'; el.hidden = false; };
  const on = () => { el.className = 'on'; el.textContent = 'Back online'; el.hidden = false; clearTimeout(t); t = setTimeout(() => { el.hidden = true; }, 2200); };
  addEventListener('offline', off); addEventListener('online', on);
  if (navigator.onLine === false) off();
}

/* ---------- CSV download ---------- */
export function downloadCsv(name, rows) {
  const esc = v => { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const blob = new Blob(['﻿' + rows.map(r => r.map(esc).join(',')).join('\n')], { type: 'text/csv;charset=utf-8' });
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name });
  document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}
