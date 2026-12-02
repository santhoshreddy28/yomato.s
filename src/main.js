import { state, STATUSES, AGENTS, money, cartEntries, cartCount, subtotal, uid, persist, maxQty, findMenuItem, pruneCarts, issueChallenge, submitGameResult, previewDiscount, placeOrder, updateOrder, saveItem, addItem, removeItem, updateShifts, syncGameCycle } from './store.js';
import '@fontsource-variable/fraunces';
import '@fontsource-variable/dm-sans';
import { mountGame } from './game.js';
import { SHIFTS, DEMO, shiftState, bookingShift, nextBookingIn, hms } from './shifts.js';
import { arrowRewardsForScores, computeDiscount } from './discount.js';
import { CLOUD, sb } from './supabase.js';
import * as cloud from './cloud.js';
import { staffUnlocked, staffLock, staffLogin } from './staff.js';

const app = document.querySelector('#app');
const DEV_TICKER_STARTED = performance.now();
const DEV_TICKER_SECONDS = 18.67;
let juiceFilter = 'All';
let deferredInstallPrompt = null;
const isStandaloneApp = window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true;
const isMobileDevice = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || window.innerWidth <= 760;
const showMobileUtilityButtons = isMobileDevice && !isStandaloneApp;
// Re-rendering a section replaces the ticker node. Keep its phase tied to the
// page clock so changing sections never makes the rolling line jump to start.
const tickerStyle = seconds => `style="--ticker-delay:-${((performance.now() / 1000) % seconds).toFixed(3)}s"`;
/** Juice is paused; only the food portals remain active. */
const PORTAL_OVERRIDE = import.meta.env.VITE_NATIVE_PORTAL || '';
const PATH_SCOPE = /\/delivery1(?:\/|$)/i.test(location.pathname) ? 'juices'
  : /\/1121(?:\/|$)/i.test(location.pathname) ? 'food' : null;
const DELIVERY_SCOPE = window.ANNAM_DELIVERY_SCOPE || PATH_SCOPE;
const PATH_PORTAL = /\/A1121(?:\/|$)/i.test(location.pathname) ? 'admin' : PATH_SCOPE ? 'delivery' : '';
const PORTAL = ['admin', 'delivery'].includes(window.ANNAM_PORTAL) ? window.ANNAM_PORTAL
  : ['admin', 'delivery'].includes(PORTAL_OVERRIDE) ? PORTAL_OVERRIDE : PATH_PORTAL || 'student';
const PORTAL_ROLE = PORTAL;
// Do not render the student's default Food page while the saved section order
// is still being hydrated. The old default was visible for a moment, then the
// async config switched it to the first configured section (usually Maggie).
let studentBootReady = PORTAL !== 'student';
const BUSINESS = 'food';
const ROOT = PORTAL === 'student' ? './' : '../';
// Staff endpoints:  /1121/ (delivery)   /A1121/ (admin)
const PORTAL_URL = { student: ROOT, admin: ROOT + 'A1121/', delivery: ROOT + '1121/' };
const IMG_BASE = ROOT + 'images/foods/';
const money2 = n => '₹' + Number(n || 0).toFixed(2);
const esc = (s = '') => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const ICON = {
  download: '<path d="M12 4v11"/><path d="M7 11l5 5 5-5"/><path d="M5 20h14"/>', menu: '<path d="M4 6h16M4 12h16M4 18h10"/>', orders: '<path d="M7 4h10a1 1 0 0 1 1 1v15l-3-2-3 2-3-2-3 2V5a1 1 0 0 1 1-1z"/><path d="M9 9h6M9 13h4"/>',
  user: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20c0-3.6 3.1-6 7-6s7 2.4 7 6"/>', cart: '<path d="M4 5h2l2 10h9l2-7H7"/><circle cx="10" cy="19" r="1.2"/><circle cx="17" cy="19" r="1.2"/>',
  grid: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
  bike: '<circle cx="6" cy="16" r="3"/><circle cx="18" cy="16" r="3"/><path d="M6 16l4-8h5l3 8M10 8H8"/>', clock: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',
  search: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4-4"/>', back: '<path d="M15 5l-7 7 7 7"/>', close: '<path d="M6 6l12 12M18 6L6 18"/>', edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>', trash: '<path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12"/>', image: '<rect x="3.5" y="5" width="17" height="14" rx="2.5"/><circle cx="9" cy="10" r="1.6"/><path d="M4 17l5-4.5 4 3.5 3-2.5 4 3.5"/>', bolt: '<path d="M13 3L5 13h6l-1 8 8-10h-6z"/>', truck: '<path d="M3 7h11v9H3zM14 10h4l3 3v3h-7"/><circle cx="7" cy="17.5" r="1.6"/><circle cx="17" cy="17.5" r="1.6"/>',
};
const ico = n => `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[n]}</svg>`;

/* ---------------- navigation ---------------- */
const NAV = {
  student: [['menu', 'Snacks', 'menu'], ['maggie', 'Maggie', 'menu'], ['juices', 'Fresh juice / Bakery', 'menu'], ['orders', 'My orders', 'orders']],
  admin: [['overview', 'Dashboard', 'grid'], ['orders', 'Orders', 'orders'], ['settings-admin', 'Settings', 'clock'], ['game-admin', 'Game', 'bolt']],
  delivery: [['active-deliveries', 'Accept orders', 'bike'], ['delivery-menu', 'Menu & availability', 'menu'], ['delivery-profit', 'Earnings', 'grid']],
};
const navItems = () => {
  if (PORTAL === 'admin') {
    const pages = { rice: 'food-menu', maggie: 'maggie-menu', juices: 'juice-menu' };
    const sectionLinks = orderedSections().map(s => [pages[s.section], sectionName(s.section), 'menu']).filter(x => x[0]);
    return [NAV.admin[0], NAV.admin[1], ...sectionLinks, NAV.admin[2], NAV.admin[3]];
  }
  if (PORTAL === 'student') {
    const pages = { rice: 'menu', maggie: 'maggie', juices: 'juices' };
    const sectionLinks = orderedSections().map(s => [pages[s.section], sectionName(s.section), 'menu']).filter(x => x[0]);
    return [...sectionLinks, NAV.student.find(x => x[0] === 'orders')];
  }
  return NAV[PORTAL] || NAV[state.role];
};
// The Student/Admin/Delivery preview switch exists only for local demo use (npm run dev, or add ?demo to the address). Students never see it.
const HOME = { student: 'menu', admin: 'overview', delivery: 'active-deliveries' };
state.business = BUSINESS;
// The Food delivery portal is named "food" externally, but its persisted
// section key is "rice". Passing "food" into section-scoped Supabase RPCs
// causes the login refresh to fail with "Invalid section".
if (PORTAL === 'delivery' && DELIVERY_SCOPE) state.section = DELIVERY_SCOPE === 'food' ? 'rice' : DELIVERY_SCOPE;
state.role = PORTAL_ROLE; state.page = HOME[PORTAL];   // each endpoint is locked to its own portal


function brand() { return `<div class="brand" aria-label="Yomato"><span class="brand-word"><b class="bw-yo">yo</b><span class="bw-mato">mato</span></span></div>`; }
function header() {
  const notify = isStandaloneApp && typeof Notification !== 'undefined' && Notification.permission !== 'granted' ? `<button class="signout notify-btn" data-action="enable-notifications">Enable notifications</button>` : '';
  const install = '';
  return `<header class="topbar">${brand()}
  <nav class="top-links">${navItems().map(([id, label]) => `<button class="nav-btn ${state.page === id ? 'active' : ''}" data-action="nav" data-page="${id}">${label}</button>`).join('')}</nav>
  <div class="top-actions">${notify}${install}${!CLOUD && PORTAL !== 'student' ? `<span class="who">${state.role === 'admin' ? 'Admin' : 'Delivery'}</span><button class="signout" data-action="signout">Sign out</button>` : ''}${CLOUD && PORTAL !== 'student' ? `<span class="who">${esc(state.role === 'student' ? (state.profile.name || '').split(' ')[0] : state.role[0].toUpperCase() + state.role.slice(1))}</span><button class="signout" data-action="signout">Sign out</button>` : ''}
</div></header>`;
}
function developmentNotice() {
  if (!state.portalNotice?.enabled) return '';
  return `<div class="development-notice"><div class="development-notice-track"><span>${esc(state.portalNotice.text)}</span><i>✦</i><span>${esc(state.portalNotice.text)}</span></div></div>`;
}
function mobileNav() {
  if (PORTAL === 'student') return '';
  const items = navItems().map(([id, label, ic]) => `<button class="${state.page === id ? 'active' : ''}" data-action="nav" data-page="${id}">${ico(ic)}<span>${label}</span></button>`);
  return `<nav class="mobile-nav" style="--n:${items.length}">${items.join('')}</nav>`;
}
function mobileSectionNav() {
  if (PORTAL !== 'student') return '';
  return `<nav class="mobile-section-nav" aria-label="Student sections">${navItems().map(([id, label]) => `<button class="${state.page === id ? 'active' : ''}" data-action="nav" data-page="${id}">${label}</button>`).join('')}</nav>`;
}
function pageHead(title, sub = '', right = '') { return `<div class="page-head"><div><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ''}</div>${right}</div>`; }
const empty = msg => `<div class="empty-state">${msg}</div>`;
const sectionName = s => ({ rice: 'Snacks', maggie: 'Maggie', juices: 'Fresh juice / Bakery' }[s] || s);
const DEFAULT_SECTIONS = [{ section: 'rice', position: 1, discount_step: 0, order_step: 10, enabled: true }, { section: 'maggie', position: 2, discount_step: 0, order_step: 10, enabled: false }, { section: 'juices', position: 3, discount_step: 0, order_step: 10, enabled: false }];
const orderedSections = () => [...(state.sections?.length ? state.sections : DEFAULT_SECTIONS)].sort((a, b) => a.position - b.position);
const firstStudentPage = () => ({ rice: 'menu', maggie: 'maggie', juices: 'juices' }[orderedSections()[0]?.section] || 'menu');
const sectionTabs = (action = 'section-select') => `<div class="tabs section-tabs">${orderedSections().map(s => `<button class="tab ${state.section === s.section ? 'active' : ''}" data-action="${action}" data-section="${s.section}">${sectionName(s.section)}</button>`).join('')}</div>`;
const deliveryManagedSections = () => DELIVERY_SCOPE === 'juices' ? ['juices', 'maggie'] : [DELIVERY_SCOPE === 'food' ? 'rice' : (DELIVERY_SCOPE || 'rice')];
const activeMenu = () => state.menu.filter(x => {
  const section = x.section || 'rice';
  if (PORTAL === 'delivery') return deliveryManagedSections().includes(section) && section === state.section;
  return section === state.section;
});
const activeOrders = () => state.orders.filter(o => (o.business || 'food') === state.business);

/* ---------------- student ---------------- */
const imgSrc = im => (/^(data:|https?:|blob:)/.test(im) ? im : IMG_BASE + im);
const JUICE_IMG_BASE = ROOT + 'images/juices/';
const juiceImgSrc = im => {
  if (/^(data:|https?:|blob:)/.test(im || '')) return im;
  const raw = String(im || '');
  const relative = raw.replace(/^.*?generated\//i, 'generated/');
  if (/black-coffee\.png$/i.test(relative)) return JUICE_IMG_BASE + relative;
  const imagePath = relative.replace(/\.png$/i, '.jpg');
  return JUICE_IMG_BASE + imagePath;
};
function photo(item) {
  return item.image
    ? `<img src="${esc(imgSrc(item.image))}" alt="${esc(item.name)}" data-media="menu" decoding="async" fetchpriority="high">`
    : `<span class="ph">${esc(item.name[0])}</span>`;
}
function foodHeroPhoto(item) {
  // Food gets the dedicated dark editorial hero treatment. Juice/Bakery and
  // Maggie continue using their own menu artwork and card layouts.
  if ((item.section || 'rice') === 'rice') return `<img src="${esc(ROOT + 'images/foods/spicy-masala-rice.png')}" alt="${esc(item.name)}" data-media="menu" decoding="async" fetchpriority="high">`;
  return photo(item);
}
function juicePhoto(item) {
  return item.image
    ? `<img src="${esc(juiceImgSrc(item.image))}" alt="${esc(item.name)}" data-media="menu" loading="eager" decoding="async">`
    : `<span class="juice-fallback">${esc(item.name[0] || '✦')}</span>`;
}
const todayItem = () => {
  const inSection = state.menu.filter(item => (item.section || 'rice') === state.section && item.available && item.stock !== 0);
  // Maggie can offer several live variants. Keep the student's selected
  // variant when they switch customization instead of jumping back to the
  // first item on every render.
  const selected = state.section === 'maggie' ? inSection.find(item => state.cart[item.id]) : null;
  return selected || inSection[0];
};
function counterHTML(nextOnly = false) {
  const st = shiftState(), s = st.open || st.next;
  return `<div class="status-card ${st.open && !nextOnly ? 'live' : ''}"><div><span class="k">${st.open && !nextOnly ? 'Reservations close in' : 'Reservations open in'}</span><b id="counter" data-mode="${nextOnly ? 'next' : 'shift'}">${hms(nextOnly ? nextBookingIn() : st.open ? st.closesIn : st.opensIn)}</b></div>
  <i class="sep"></i><div><span class="k">Delivered between</span><b class="t">${s.del}</b></div></div>`;
}
function orderBox(item) {
  const qty = state.cart[item.id] || 1, can = true;
  const sectionOpen = state.sections.find(s => s.section === state.section)?.enabled !== false;
  const shift = shiftState(), completed = state.section === 'rice' && !shift.open && shift.key === 'n1t' && !DEMO;
  const gamePromo = state.gameConfig.enabled && !state.gamePlayed
    ? '<p class="game-promo-note">Play the game for a discount.</p>' : '';
  return `<div class="today-row"><div class="price-wrap"><span class="price">${money(item.price * qty)}</span><small>${qty > 1 ? qty + ' plates' : 'One plate'}</small></div><div class="qty-control"><button data-action="qty" data-id="${item.id}" data-delta="-1" aria-label="One less" ${qty <= 1 ? 'disabled' : ''}>−</button><span>${qty}</span><button data-action="qty" data-id="${item.id}" data-delta="1" aria-label="One more" ${qty >= maxQty(item) ? 'disabled' : ''}>+</button></div></div>
  <button class="primary-btn full big" data-action="checkout" ${can && sectionOpen ? '' : 'disabled'}>${can && sectionOpen ? 'Book this item' : completed ? 'Booking completed' : sectionOpen ? 'Bookings closed' : 'Section currently closed'}</button>${gamePromo}`;
}
// Live counter: ticks every second; the section re-renders only when a booking window opens or closes.
let lastShiftKey = shiftState().key;
setInterval(() => {
  if (!CLOUD && syncGameCycle()) { lastShiftKey = shiftState().key; if (['menu', 'maggie', 'juices', 'bakery'].includes(state.page)) refreshCart(); else render(); }
  const el = document.getElementById('counter'); if (!el) return;
  const st = shiftState();
  if (st.key !== lastShiftKey) { lastShiftKey = st.key; refreshCart(); return; }
  el.textContent = hms(el.dataset.mode === 'next' ? nextBookingIn() : st.open ? st.closesIn : st.opensIn);
}, 1000);
function maggieMenuPage() {
  const items = state.menu.filter(item => item.section === 'maggie' && item.available && item.stock !== 0);
  if (!items.length) return `<section class="today closed"><div class="today-body"><p class="eyebrow"><span>Maggie</span></p><h1>Maggie is being prepared.</h1><p class="desc">Please check back when the available Maggie choices are updated.</p></div></section>`;
  const cards = items.map(item => {
    const qty = state.cart[item.id] || 0;
    const stock = item.stock != null && item.stock <= 5 ? `<span class="maggie-stock-alert">Only ${item.stock} left</span>` : '';
    return `<article class="maggie-card"><div class="maggie-card-art">${photo(item)}<span class="maggie-card-badge">Fresh pick</span>${stock}</div><div class="maggie-card-body"><span class="eyebrow">MAGGIE</span><h2>${esc(item.name)}</h2><p>${esc(item.desc || 'Freshly prepared noodles.')}</p><div class="maggie-card-foot"><strong>${money(item.price)}</strong><div class="qty-control" aria-label="${esc(item.name)} quantity"><button type="button" data-action="qty" data-id="${esc(item.id)}" data-delta="-1" aria-label="Remove one" ${qty <= 0 ? 'disabled' : ''}>−</button><span>${qty}</span><button type="button" data-action="maggie-add" data-id="${esc(item.id)}" aria-label="Add one">＋</button></div></div></div></article>`;
  }).join('');
  return `<section class="maggie-page"><div class="maggie-page-head"><span class="juice-kicker">The Maggie counter</span><h1>Choose your Maggie</h1><p>Several freshly prepared choices can be added to one order.</p></div><div class="maggie-grid">${cards}</div>${cartEntries().length ? `<div class="juice-basket-bar"><span><b>${cartCount()}</b> item${cartCount() === 1 ? '' : 's'} added · ${money(subtotal())}</span><button class="juice-book-btn" data-action="checkout">Order now ↗</button></div>` : ''}</section>`;
}
function menuPage() {
  if (state.section === 'juices' || state.page === 'juices' || state.page === 'juice-menu') return juiceBakeryPage();
  if (state.section === 'maggie') return maggieMenuPage();
  const item = todayItem();
  if (!item || state.sections.find(s => s.section === state.section)?.enabled === false) {
    const foodOpen = state.section === 'rice' && state.sections.find(s => s.section === 'rice')?.enabled !== false;
    return `<section class="today closed"><div class="today-body"><p class="eyebrow"><span>${sectionName(state.section)}</span></p><h1>${foodOpen ? 'Today’s menu is being updated.' : 'This section is currently closed.'}</h1><p class="desc">${foodOpen ? 'Please check back while we prepare today’s menu.' : `Please check back when bookings open for ${sectionName(state.section).toLowerCase()}.`}</p></div></section>`;
  }
  if (item.stock === 0) return state.section === 'rice'
    ? `<section class="today closed sold-out"><div class="today-body"><p class="eyebrow"><span>Today · Fully booked</span></p><h1>All available plates have been booked.</h1><p class="desc">Please check back when the menu is refreshed.</p></div></section>`
    : `<section class="today closed sold-out"><div class="today-body"><p class="eyebrow"><span>${sectionName(state.section)} · Sold out</span></p><h1>This item is sold out.</h1><p class="desc">Please check back when the section is updated.</p></div></section>`;
  state.cart = { [item.id]: Math.min(state.cart[item.id] || 1, maxQty(item)) || 1 };
  const day = new Date().toLocaleDateString(undefined, { weekday: 'long' });
  const maggieChoices = state.section === 'maggie' ? state.menu.filter(x => x.section === 'maggie' && x.available && x.stock !== 0) : [];
  const customization = maggieChoices.length > 1 ? `<div class="maggie-customization"><div><span class="maggie-customization-kicker">Choose your style</span><strong>One Maggie customization</strong></div><div class="maggie-customization-list">${maggieChoices.map(choice => `<button type="button" class="maggie-customization-btn ${choice.id === item.id ? 'active' : ''}" data-action="maggie-customize" data-id="${esc(choice.id)}"><span>${esc(choice.name.replace(/\s*maggie\s*/i, '').trim() || choice.name)}</span>${choice.stock != null && choice.stock < 5 ? `<small>Only ${choice.stock} left</small>` : ''}</button>`).join('')}</div></div>` : '';
  return `<section class="today"><div class="today-art"><div class="arch"><div class="arch-in">${photo(item)}</div></div></div>
  <div class="today-body"><p class="eyebrow"><span>Today’s meal · ${day}</span></p><h1>${esc(item.name)}</h1><p class="desc">${esc(item.desc)}</p><div class="orn" aria-hidden="true"><i></i></div>
  <div id="order-box">${customization}${item.stock != null && item.stock <= 5 ? `<div class="stock-warning" role="status">ONLY ${item.stock} LEFT</div>` : ''}${orderBox(item)}</div></div></section>`;
}
function juiceBakeryPage() {
  const section = state.sections.find(s => s.section === 'juices');
  const juiceOrder = ['fresh lemon', 'jeera water', 'black salt lemonade', 'sugar lemonade', 'banana shake', 'oreo shake', 'cold coffee', 'butterscotch coffee', 'hazelnut coffee', 'vanilla coffee', 'classic coffee', 'hot chocolate', 'salt popcorn', 'butter popcorn', 'chilli popcorn'];
  const items = state.menu.filter(item => (item.section || 'rice') === 'juices' && item.available && item.stock !== 0).sort((a, b) => { const ai = juiceOrder.findIndex(x => a.name.toLowerCase().includes(x)); const bi = juiceOrder.findIndex(x => b.name.toLowerCase().includes(x)); return (ai < 0 ? 999 : ai) - (bi < 0 ? 999 : bi) || a.name.localeCompare(b.name); });
  if (section?.enabled === false) return `<section class="juice-page juice-closed"><div class="juice-hero-copy"><span class="juice-kicker">Fresh juice · Bakery</span><h1>Freshly made treats,<br><em>coming your way.</em></h1><p>Juices, coffee, popcorn and bakery favourites will be available when this section opens.</p><div class="juice-status-pill">Bookings are currently closed</div></div></section>`;
  const cards = items.map(item => { const qty = state.cart[item.id] || 0; const category = item.name.toLowerCase().includes('popcorn') ? 'Popcorn' : item.name.toLowerCase().includes('coffee') || item.name.toLowerCase().includes('chocolate') ? 'Café' : 'Drinks'; const stockNote = item.stock != null && item.stock <= 5 ? `<div class="stock-warning" role="status">ONLY ${item.stock} LEFT</div>` : ''; return `<article class="juice-card" data-juice-name="${esc(item.name.toLowerCase())}" data-juice-category="${category}"><div class="juice-card-art">${juicePhoto(item)}<span class="juice-card-badge">Fresh pick</span>${stockNote}</div><div class="juice-card-body"><span class="juice-card-type">${esc(category)}</span><h3>${esc(item.name)}</h3><p>${esc(item.desc || 'Prepared fresh for you.')}</p><div class="juice-card-foot"><strong>${money(item.price)}</strong><div class="juice-order-control" aria-label="${esc(item.name)} order quantity"><button type="button" data-action="qty" data-id="${esc(item.id)}" data-delta="-1" aria-label="Remove one ${esc(item.name)}">−</button><span>${qty}</span><button type="button" data-action="juice-add" data-id="${esc(item.id)}" aria-label="Add one ${esc(item.name)}">＋</button></div></div></div></article>`; }).join('');
  return `<section class="juice-page"><div class="juice-hero-copy"><span class="juice-kicker">Fresh juice · Bakery</span><h1>Bright sips,<br><em>crunchy delights.</em></h1><p>Choose your favourites and add several items to one combined order.</p><div class="juice-hero-tags"><span>🥤 Fresh drinks</span><span>🍿 Popcorn</span><span>☕ Cozy coffee</span></div></div><div class="juice-showcase"><div class="juice-showcase-ticker"><div class="juice-showcase-ticker-track"><span>FRESH JUICE / BAKERY SECTION　✦　DO VISIT　✦　</span><span aria-hidden="true">FRESH JUICE / BAKERY SECTION　✦　DO VISIT　✦　</span></div></div><div class="juice-orbit"></div><div class="juice-showcase-card"><span>Today’s picks</span><strong class="juice-showcase-title">Made for your break</strong></div></div><div class="juice-toolbar"><div><span class="juice-kicker">The counter</span><h2>Choose your treats</h2></div><span class="juice-note">Add several · One booking</span></div><div class="juice-tools"><div class="juice-filters" role="group" aria-label="Filter treats"><button type="button" class="juice-filter ${juiceFilter === 'All' ? 'active' : ''}" data-action="juice-filter" data-filter="All">All treats</button><button type="button" class="juice-filter ${juiceFilter === 'Drinks' ? 'active' : ''}" data-action="juice-filter" data-filter="Drinks">🥤 Drinks</button><button type="button" class="juice-filter ${juiceFilter === 'Café' ? 'active' : ''}" data-action="juice-filter" data-filter="Café">☕ Café</button><button type="button" class="juice-filter ${juiceFilter === 'Popcorn' ? 'active' : ''}" data-action="juice-filter" data-filter="Popcorn">🍿 Popcorn</button></div></div><div class="juice-grid" id="juice-grid">${cards || `<div class="juice-empty"><span>✦</span><h3>Fresh picks are being prepared</h3><p>Fresh picks are being prepared.</p></div>`}</div>${cartEntries().length ? `<div class="juice-basket-bar"><span><b>${cartCount()}</b> item${cartCount() === 1 ? '' : 's'} added · ${money(subtotal())}</span><button class="juice-book-btn" data-action="checkout">Order now ↗</button></div>` : ''}</section>`;
}
function filterJuiceCatalog(filter = document.querySelector('.juice-filter.active')?.dataset.filter || 'All') {
  juiceFilter = filter;
  let visible = 0;
  document.querySelectorAll('#juice-grid .juice-card').forEach(card => {
    const matchesFilter = filter === 'All' || card.dataset.juiceCategory === filter;
    card.hidden = !matchesFilter;
    if (!card.hidden) visible++;
  });
  const count = document.querySelector('#juice-result-count');
  if (count) count.textContent = `${visible} ${visible === 1 ? 'treat' : 'treats'}`;
}
function orderCard(o, allowCancel = false) {
  return `<div class="order-card ${o.section === 'juices' ? 'juice-order' : ''}">${o.section === 'juices' ? '<div class="juice-order-ribbon">Fresh juice · Bakery</div>' : ''}<div class="order-head"><span class="order-id">Ref. ${esc(o.id)}</span><span class="status ${statusClass(o.status)}">${esc(o.status)}</span></div>
  <div class="order-items">${o.items.map(i => `${i.qty} × ${esc(i.name)}`).join(' · ')}</div>${o.review && state.role !== 'student' ? `<div class="review-summary">Student rating: ${'★'.repeat(o.review.rating)}${'☆'.repeat(5 - o.review.rating)}${o.review.improvement ? ` · ${esc(o.review.improvement)}` : ''}</div>` : ''}
  ${o.shift ? `<div class="order-shift">Delivery between <b>${esc(o.shift.delivery)}</b></div>` : ''}
  ${o.deliveryOtp ? `<div class="order-otp">Delivery OTP <strong>${esc(o.deliveryOtp)}</strong></div>` : ''}
  <div class="order-meta"><span>Block ${esc(o.customer.block)} · Room ${esc(o.customer.room)}</span><span>${new Date(o.createdAt).toLocaleString()}</span>
  <strong>${o.discount ? `<s>${money(o.subtotal)}</s> ` : ''}${money(o.total)}</strong></div>${o.status === 'Delivered' && state.role === 'student' ? (o.review ? `<div class="review-summary">Rated ${'★'.repeat(o.review.rating)}${'☆'.repeat(5 - o.review.rating)}${o.review.improvement ? ` · ${esc(o.review.improvement)}` : ''}</div>` : `<button class="secondary-btn rate-food-btn" data-action="rate-order" data-id="${esc(o.id)}">Rate your snacks</button>`) : ''}${allowCancel && ['Placed', 'Accepted', 'Preparing', 'Ready for pickup'].includes(o.status) ? `<button class="cancel-order-btn" data-action="cancel-order" data-id="${esc(o.id)}">Cancel order</button>` : ''}</div>`;
}
function foodRatingModal(orderId) {
  openModal(`${modalHead('Rate your snacks')}<form id="review-form" class="food-review-form" data-order="${esc(orderId)}"><p class="review-question">How was your order?</p><div class="rating-stars" role="radiogroup" aria-label="Rating">${[1,2,3,4,5].map(n => `<label><input type="radio" name="rating" value="${n}" ${n === 5 ? 'checked' : ''}><span aria-hidden="true">★</span><em>${n}</em></label>`).join('')}</div><div class="field full-width"><label>What could we improve?</label><textarea name="improvement" rows="5" maxlength="500" placeholder="Tell us what would make it better"></textarea></div><button class="primary-btn full review-submit-btn" type="submit">Submit review</button></form>`, 'review');
}
const STEP = { Placed: 0, Accepted: 0, Preparing: 1, 'Ready for pickup': 1, 'Out for delivery': 2, Delivered: 3 };
function tracker(o) {
  if (o.status === 'Cancelled') return '';
  const at = STEP[o.status] ?? 0;
  return `<ol class="tracker">${['Received', 'Preparing', 'On the way', 'Delivered'].map((l, i) => `<li class="${i < at ? 'done' : i === at ? 'now' : ''}"><i></i><span>${l}</span></li>`).join('')}</ol>`;
}
function studentOrders() {
  const mine = CLOUD ? state.orders : state.orders.filter(o => !state.profile.phone || o.customer.phone === state.profile.phone);
  return `<div class="wrap">${pageHead('My orders', 'Your meals, from our kitchen to your door.')}${mine.length ? mine.map(o => orderCard(o, false).replace(/<\/div>$/, tracker(o) + '</div>')).join('') : empty('Your reservations will appear here.')}</div>`;
}
function fields(p, showMaggieOption = false, maggieTotals = null) {
  return `<div class="field full-width"><label>Full name</label><input name="name" value="${esc(p.name)}" placeholder="Your name" autocomplete="name" required></div>
  <div class="field full-width"><label>Mobile number</label><input name="phone" value="${esc(p.phone)}" inputmode="numeric" pattern="[0-9]{10}" maxlength="10" placeholder="10-digit mobile number" autocomplete="tel" required></div>
  <div class="field"><label>Block</label><select name="block"><option value="A" ${p.block === 'A' ? 'selected' : ''}>Block A</option><option value="B" ${p.block === 'B' ? 'selected' : ''}>Block B</option></select></div>
  <div class="field"><label>Room number</label><input name="room" value="${esc(p.room)}" inputmode="numeric" pattern="[0-9]{3,4}" maxlength="4" placeholder="Enter your room number" required></div>
  ${showMaggieOption ? `<div class="field full-width maggie-option-wrap"><div class="maggie-option-heading"><span class="maggie-option-kicker">One customization</span><strong>Make it yours</strong></div><label class="option-check"><input type="checkbox" name="maggieVegetables" value="1"> <span>Add vegetables <b>+ ₹10</b><small>Fresh vegetables added to your Maggie</small></span></label><strong id="maggie-price-preview" data-with="${maggieTotals?.withVeg || 0}" data-without="${maggieTotals?.withoutVeg || 0}">${money(maggieTotals?.withoutVeg || 0)}</strong></div>` : ''}
  <div class="field full-width order-note-field"><label>Order note <span>(optional · 60 characters)</span></label><textarea name="orderNote" rows="3" maxlength="60" placeholder="Any extra request for the kitchen?"></textarea></div>`;
}
/** Room 612 → floor 6, 1012 → floor 10, 1121 → floor 11. */
const floorOf = room => Math.floor((parseInt(String(room).replace(/\D/g, ''), 10) || 0) / 100);
const statusClass = s => ({ 'Delivered': 'delivered', 'Ready for pickup': 'ready', 'Out for delivery': 'ready', 'Preparing': 'preparing', 'Cancelled': 'cancelled' }[s] || '');

/* ---------------- admin ---------------- */
function adminOverview() {
  const orders = activeOrders(), live = orders.filter(o => o.status !== 'Cancelled');
  const active = live.filter(o => o.status !== 'Delivered'), done = live.filter(o => o.status === 'Delivered');
  const revenue = done.reduce((a, o) => a + o.total, 0);
  const tally = {}; live.forEach(o => o.items.forEach(i => tally[i.name] = (tally[i.name] || 0) + i.qty));
  const top = Object.entries(tally).sort((a, b) => b[1] - a[1]).slice(0, 5), topMax = top[0]?.[1] || 1;
  const blocks = ['A', 'B'].map(b => [b, live.filter(o => o.customer.block === b).length]);
  const profitRows = orderedSections().map(s => {
    const archived = state.profitTotals.find(x => x.section === s.section) || {};
    const current = live.filter(o => o.status === 'Delivered' && (o.section || 'rice') === s.section);
    const items = Number(archived.delivered_items || 0) + current.reduce((n, o) => n + o.items.reduce((m, i) => m + Number(i.qty || 0), 0), 0);
    const sales = Number(archived.subtotal || 0) + current.reduce((n, o) => n + Number(o.subtotal || 0), 0);
    const discount = Number(archived.game_discount || 0) + current.reduce((n, o) => n + Number(o.discount || 0), 0);
    const admin = Math.max(0, items * 10 - discount), delivery = Math.max(0, sales - items * 10);
    return `<div class="profit-inline"><strong>${sectionName(s.section)}</strong><span>Delivery share <b>${money(delivery)}</b></span><span>Admin share <b>${money(admin)}</b></span><span>Discount <b>${money(discount)}</b></span></div>`;
  }).join('');
  return `${pageHead('Dashboard', 'Today’s hostel snacks operations')}
  <div class="stat-grid">${[['Total orders', live.length], ['Active', active.length], ['Delivered', done.length], ['Delivered revenue', money(revenue)]].map(([l, v]) => `<div class="stat"><div class="label">${l}</div><div class="value">${v}</div></div>`).join('')}</div>
  <div class="panel"><h3>Total retained profit</h3><p class="muted small">These totals remain after a section’s order records are cleared.</p>${profitRows || '<p class="muted small">No profit recorded yet.</p>'}</div>
  <div class="two-col"><div class="panel"><h3>Top items</h3>${top.length ? top.map(([n, q]) => `<div class="bar-row"><span>${esc(n)}</span><div class="bar"><i style="width:${q / topMax * 100}%"></i></div><b>${q}</b></div>`).join('') : '<p class="muted small">No sales yet.</p>'}</div>
  <div class="panel"><h3>Orders by block</h3>${blocks.map(([b, n]) => `<div class="bar-row"><span>Block ${b}</span><div class="bar"><i style="width:${live.length ? n / live.length * 100 : 0}%"></i></div><b>${n}</b></div>`).join('')}</div></div>
  <div class="section-heading"><h2>Recent orders</h2><button class="link-btn" data-action="nav" data-page="orders">Manage orders →</button></div>
  ${orders.length ? orders.slice(0, 5).map(orderCard).join('') : empty('New student orders will appear here.')}`;
}
let adminFilter = 'all';
function adminOrders() {
  const list = activeOrders().filter(o => adminFilter === 'all' || (adminFilter === 'active' ? !['Delivered', 'Cancelled'].includes(o.status) : o.status === 'Delivered'));
  const tabs = [['all', 'All'], ['active', 'Active'], ['done', 'Delivered']];
  return `${pageHead('Orders', 'Update status and assign delivery agents')}
  <div class="tabs">${tabs.map(([v, t]) => `<button class="tab ${adminFilter === v ? 'active' : ''}" data-action="admin-filter" data-filter="${v}">${t}</button>`).join('')}</div>
  ${list.length ? `<div class="table-wrap"><table class="data-table"><thead><tr><th>Order</th><th>Student</th><th>Location</th><th>Items</th><th>Total</th><th>Status</th><th>Agent</th></tr></thead><tbody>${list.map(o => `<tr>
    <td><strong>${esc(o.id)}</strong><br><span class="muted">${new Date(o.createdAt).toLocaleTimeString()}</span></td>
    <td>${esc(o.customer.name)}<br><span class="muted">${esc(o.customer.phone)}</span></td>
    <td>${esc(o.customer.block)} · ${esc(o.customer.floor)}F · ${esc(o.customer.room)}${o.shift ? `<br><span class="muted">${esc(o.shift.label)}</span>` : ''}</td>
    <td>${o.items.map(i => `${i.qty}× ${esc(i.name)}`).join('<br>')}</td>
    <td>${money(o.total)}${o.discount ? `<br><span class="muted">−${money(o.discount)}</span>` : ''}</td>
    <td><select class="select-small" data-order-status="${o.id}" ${['Cancelled', 'Delivered'].includes(o.status) ? 'disabled' : ''}>${STATUSES.filter(s => s !== 'Delivered' || o.status === 'Delivered').map(s => `<option ${o.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select></td>
    <td><select class="select-small" data-agent="${o.id}">${AGENTS.map(a => `<option ${o.agent === a ? 'selected' : ''}>${a}</option>`).join('')}</select></td></tr>`).join('')}</tbody></table></div>` : empty('No orders to show.')}`;
}
function adminMenu() {
  const items = activeMenu(), itemLabel = sectionName(state.section).toLowerCase() + ' item';
  const cfg = state.sections.find(s => s.section === state.section) || { position: 1, order_step: 10, discount_step: 0, enabled: false };
  const moveControls = PORTAL === 'admin' ? `<span>Move section:</span><button class="secondary-btn" type="button" data-action="section-move" data-section="${state.section}" data-direction="up">Up</button><button class="secondary-btn" type="button" data-action="section-move" data-section="${state.section}" data-direction="down">Down</button>` : '';
  return `${pageHead('Menu', 'Edit each section, rotate the order, and set its growing discount', `<button class="primary-btn" data-action="add-food">+ Add ${itemLabel}</button>`)}
  <div class="panel section-settings"><strong>${sectionName(state.section)} bookings</strong><button class="secondary-btn" data-action="section-toggle">${cfg.enabled ? 'Turn section off' : 'Turn section on'}</button>${moveControls}</div>
  <div class="table-wrap"><table class="data-table menu-table"><thead><tr><th>Dish</th><th>Price</th><th>Stock</th><th>Available today</th><th></th></tr></thead><tbody>${items.map(item => `<tr>
    <td><div class="dish-cell"><button class="thumb thumb-btn" data-action="edit-food" data-id="${item.id}" aria-label="Change photo of ${esc(item.name)}" title="Change photo">${photo(item)}<span class="thumb-cam">${ico('image')}</span></button><div><strong>${esc(item.name)}</strong><br><span class="muted">${esc(item.desc)}</span></div></div></td>
    <td data-label="Price"><label class="inline-input">₹<input aria-label="Price for ${esc(item.name)}" type="number" min="1" value="${item.price}" data-price="${item.id}"></label></td>
    <td data-label="Stock"><input class="stock-input" aria-label="Stock for ${esc(item.name)}" type="number" min="0" placeholder="∞" value="${item.stock ?? ''}" data-stock="${item.id}"></td>
    <td data-label="Today"><button class="toggle ${item.available ? 'on' : ''}" data-action="toggle-food" data-id="${item.id}" aria-label="Toggle ${esc(item.name)}" aria-pressed="${item.available}"></button></td>
    <td><div class="row-actions"><button class="icon-btn" data-action="edit-food" data-id="${item.id}" aria-label="Edit ${esc(item.name)}" title="Edit">${ico('edit')}</button><button class="icon-btn danger" data-action="delete-food" data-id="${item.id}" aria-label="Delete ${esc(item.name)}" title="Delete">${ico('trash')}</button></div></td></tr>`).join('')}</tbody></table></div>
  <p class="footer-note">Tap a photo or the pencil to edit the ${itemLabel} name, description, photo, price and stock. Leave stock empty for unlimited. Stock reduces automatically when orders are placed and returns if an order is cancelled.</p>`;
}
const hhmm = ([h, m]) => String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
function adminShifts() {
  const s = SHIFTS[0], f = (k, label, v) => `<div class="field"><label>${label}</label><input type="time" name="${k}" value="${hhmm(v)}" required></div>`;
  return `${pageHead('Shifts', 'Booking and delivery times shown to students')}
  <form id="shifts-form" class="shift-admin"><div class="panel"><h3>Daily booking shift</h3><div class="form-grid">
    ${f('open', 'Booking opens', s.open)}${f('close', 'Booking closes', s.close)}${f('ds', 'Delivery starts', s.dStart)}${f('de', 'Delivery ends', s.dEnd)}</div></div>
  <div><button class="primary-btn" type="submit">Save times</button></div></form>
  <p class="footer-note">Times use the device clock (IST on the hostel's devices). Booking closes automatically when a window ends.</p>`;
}
function adminSettings() {
  return `${pageHead('Settings', 'Booking times, section access, update notice and history controls')}
  <div class="panel settings-block"><h3>Student update line</h3><p class="muted small">Currently: the website is being updated; orders placed during this period will be cancelled automatically.</p><form id="portal-notice-form"><div class="field full-width"><label>Notice text</label><input name="noticeText" value="${esc(state.portalNotice?.text || 'The website is currently being updated — orders placed during this period will be cancelled automatically.')}"></div><div class="button-row"><button class="primary-btn" type="submit">Save update line</button><button class="secondary-btn" type="button" data-action="toggle-portal-notice">${state.portalNotice?.enabled ? 'Turn line off' : 'Show line'}</button></div></form></div>
  <div class="panel settings-block"><h3>Section bookings &amp; order</h3><p class="muted small">Move sections freely; reaching the end wraps to the other side.</p><div class="settings-section-list">${orderedSections().map(s => `<div class="settings-section-row"><strong>${sectionName(s.section)}</strong><span class="settings-section-state ${s.enabled ? 'on' : 'off'}">${s.enabled ? 'On' : 'Off'}</span><button class="secondary-btn" type="button" data-action="section-toggle" data-section="${s.section}">${s.enabled ? 'Turn off' : 'Turn on'}</button><button class="secondary-btn" type="button" data-action="section-move" data-section="${s.section}" data-direction="up">Up</button><button class="secondary-btn" type="button" data-action="section-move" data-section="${s.section}" data-direction="down">Down</button></div>`).join('')}</div></div>
  <div class="panel danger-panel settings-block"><h3>Clear past order records</h3><p class="muted small">Profit totals are retained, but the selected section’s order details and delivery records are deleted.</p><div class="button-row">${orderedSections().map(s => `<button class="secondary-btn danger" data-action="clear-section-orders" data-section="${s.section}">Clear ${sectionName(s.section)}</button>`).join('')}</div></div>`;
}
function adminGame() {
  return `${pageHead('Game controls')}
  <form id="game-form" class="game-settings-inline"><h2>Game settings</h2><div class="game-settings-fields">
    <label class="game-toggle"><input name="enabled" type="checkbox" ${state.gameConfig.enabled ? 'checked' : ''}> Students can play</label>
    <div class="field"><label>Minimum discount (₹)</label><input name="minDiscount" type="number" min="0" step="1" value="${state.gameConfig.minDiscount}" required></div>
    <div class="field"><label>Maximum discount (₹)</label><input name="maxDiscount" type="number" min="0" max="10" step="1" value="${Math.min(10, state.gameConfig.maxDiscount)}" required></div>
    <div class="field"><label>Target speed (1–10×)</label><input name="targetSpeed" type="number" min="1" max="10" step="0.1" value="${state.gameConfig.targetSpeed}" required></div>
  </div><div class="button-row"><button class="primary-btn" type="submit">Save game settings</button><button class="secondary-btn game-visibility-btn" type="button" data-action="toggle-game">${state.gameConfig.enabled ? 'Hide game from students' : 'Show game to students'}</button></div></form>
  <div class="game-actions-only"><button class="secondary-btn" type="button" data-action="trial-game">Play a trial game</button>
  <button class="secondary-btn" type="button" data-action="replay-all-students">Replay for all played students</button></div>`;
}

/* photo upload: resized in the browser so it stays small and sharp */
let pendingImage, pendingBlob;   // pendingImage: undefined = unchanged, null = removed, string = new data URL (preview); pendingBlob = file to upload in cloud mode
function readPhoto(file) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file), im = new Image();
    im.onload = () => {
      // centre-crop to portrait 4:5 (the student frame), max 800×1000 — so a photo always fills the frame, with no gaps
      const R = 0.8; let sw = im.width, sh = im.height;
      if (sw / sh > R) sw = Math.round(sh * R); else sh = Math.round(sw / R);
      const k = Math.min(1, 800 / sw), c = document.createElement('canvas');
      c.width = Math.round(sw * k); c.height = Math.round(sh * k);
      c.getContext('2d').drawImage(im, (im.width - sw) / 2, (im.height - sh) / 2, sw, sh, 0, 0, c.width, c.height); URL.revokeObjectURL(url); c.toBlob(blob => res({ url: c.toDataURL('image/jpeg', 0.86), blob }), 'image/jpeg', 0.86);
    };
    im.onerror = () => { URL.revokeObjectURL(url); rej(new Error('bad image')); }; im.src = url;
  });
}
function foodModal(id) {
  const item = id ? activeMenu().find(x => x.id === id) : null; pendingImage = undefined; pendingBlob = undefined;
  const preview = item?.image ? `<img src="${esc(imgSrc(item.image, item.business))}" alt="">` : `<span class="ph">${esc((item?.name || '+')[0])}</span>`;
  openModal(`${modalHead(item ? 'Edit snack item' : 'Add snack item')}<form id="food-form" class="form-grid" data-id="${item ? item.id : ''}">
    <div class="field full-width"><label>Photo</label><div class="photo-edit"><div class="photo-preview" id="photo-preview">${preview}</div>
      <div class="photo-btns"><span class="muted small">Cropped to a portrait frame, so it always fills the picture.</span><label class="secondary-btn file-btn">${ico('image')} ${item?.image ? 'Change photo' : 'Upload photo'}<input type="file" accept="image/*" id="photo-input" hidden></label>${item?.image ? '<button type="button" class="link-btn" data-action="remove-photo">Remove photo</button>' : ''}</div></div></div>
    <div class="field full-width"><label>Name</label><input name="name" required placeholder="e.g. Lemon Rice" value="${esc(item?.name || '')}"></div>
    <div class="field full-width"><label>Description</label><input name="desc" placeholder="Short description" value="${esc(item?.desc || '')}"></div>
    <div class="field"><label>Price (₹)</label><input name="price" type="number" min="1" required value="${item ? item.price : ''}"></div>
    <div class="field"><label>Stock (optional)</label><input name="stock" type="number" min="0" placeholder="Unlimited" value="${item?.stock ?? ''}"></div>
    <div class="field full-width"><button class="primary-btn full" type="submit">${item ? 'Save changes' : 'Add to menu'}</button></div></form>`, 'food');
}

/* ---------------- delivery ---------------- */
const roomNum = r => parseInt(String(r).replace(/\D/g, ''), 10) || 0;
function deliveryCard(o, compact = false) {
  const go = o.status === 'Ready for pickup' || o.status === 'Out for delivery';   // contact shown only once the order is in a delivery agent's hands
  const action = o.status === 'Placed' ? `<button class="primary-btn full" data-action="delivery-status" data-status="Accepted" data-id="${o.id}">Accept order</button>`
    : o.status === 'Accepted' ? `<button class="primary-btn full" data-action="delivery-status" data-status="Preparing" data-id="${o.id}">Start preparing</button>`
    : o.status === 'Preparing' ? `<button class="primary-btn full" data-action="delivery-status" data-status="Ready for pickup" data-id="${o.id}">Ready for pickup</button>`
    : o.status === 'Ready for pickup' ? `<button class="primary-btn full" data-action="pickup" data-id="${o.id}">Picked up</button>`
    : o.status === 'Out for delivery' ? `<form class="otp-form" data-otp-order="${esc(o.id)}"><label>Student’s 4-digit OTP</label><div><input name="otp" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{4}" maxlength="4" required placeholder="Enter OTP"><button class="primary-btn" type="submit">Verify &amp; deliver</button></div></form>`
    : o.status === 'Delivered' ? '' : `<div class="muted small center">Kitchen: ${esc(o.status)}</div>`;
  return `<article class="delivery-card ${go ? '' : 'waiting'}"><div class="d-top"><div class="d-room">${compact ? 'Room' : 'Floor ' + esc(o.customer.floor) + ' · Room'} ${esc(o.customer.room)}</div><span class="status ${statusClass(o.status)}">${esc(o.status)}</span></div>
  <div class="d-items">${o.items.map(i => `${i.qty} × ${esc(i.name)}`).join(' · ')}</div>
  ${o.note ? `<div class="delivery-order-note"><span>Order note</span>${esc(o.note)}</div>` : ''}
  <div class="d-meta"><span>${o.shift ? esc(o.shift.label) + ' · ' : ''}${esc(o.customer.name)} · ${esc(o.id)}</span><b>${money(o.total)}</b></div>
  ${go ? `<a class="call-link" href="tel:${esc(o.customer.phone)}">Call ${esc(o.customer.phone)}</a>` : ''}${action}</article>`;
}
const deliveryScopeName = () => DELIVERY_SCOPE === 'juices' ? 'Fresh juice / Bakery + Maggie' : 'Snacks';
const deliveryScopedOrders = () => activeOrders().filter(o => deliveryManagedSections().includes(o.section || 'rice'));
function deliveryProfitPage() {
  // Earnings are historical until an admin explicitly clears that section.
  // Do not filter by calendar day: midnight must not erase the delivery view.
  const orders = deliveryScopedOrders().filter(o => o.status === 'Delivered');
  const totalItems = orders.reduce((n, o) => n + o.items.reduce((m, i) => m + Number(i.qty || 0), 0), 0);
  const deliveryShare = orders.reduce((n, o) => n + Math.max(0, Number(o.subtotal || 0) - (o.items.reduce((m, i) => m + Number(i.qty || 0), 0) * 10)), 0);
  const itemShare = totalItems * 10;
  const gameDiscount = orders.reduce((n, o) => n + Number(o.discount || 0), 0);
  const adminShare = Math.max(0, itemShare - gameDiscount);
  const archived = state.profitTotals.filter(x => deliveryManagedSections().includes(x.section));
  const archivedItems = archived.reduce((n, x) => n + Number(x.delivered_items || 0), 0), archivedSales = archived.reduce((n, x) => n + Number(x.subtotal || 0), 0), archivedDiscount = archived.reduce((n, x) => n + Number(x.game_discount || 0), 0);
  const retainedDelivery = Math.max(0, archivedSales - archivedItems * 10) + deliveryShare;
  const retainedAdmin = Math.max(0, archivedItems * 10 - archivedDiscount) + adminShare;
  const retainedDiscount = archivedDiscount + gameDiscount;
  const rows = orders.map(o => {
    const count = o.items.reduce((n, i) => n + Number(i.qty || 0), 0);
    const itemFee = count * 10, game = Number(o.discount || 0), delivery = Math.max(0, Number(o.subtotal || 0) - itemFee), admin = Math.max(0, itemFee - game);
    return `<article class="profit-card"><div class="profit-card-head"><strong>${esc(o.id)}</strong><span>Delivered</span></div><div class="profit-items">${o.items.map(i => `${i.qty} × ${esc(i.name)}`).join(' · ')}</div><div class="profit-share-grid"><div><span>Delivery person share</span><b>${money(delivery)}</b><small>${money(o.subtotal)} − ${money(itemFee)} item fee</small></div><div><span>Admin share</span><b>${money(admin)}</b><small>${money(itemFee)} − ${money(game)} game discount</small></div></div><div class="profit-grid"><span>Item sales <b>${money(o.subtotal)}</b></span><span>Game discount <b>${money(game)}</b></span><span>Student paid <b>${money(o.total)}</b></span></div></article>`;
  }).join('');
  return `${pageHead(`${deliveryScopeName()} · Earnings`, 'Per-order calculation for this delivery portal')}
    <div class="profit-summary"><div><span>Delivered orders</span><b>${orders.length}</b></div><div><span>Delivered items</span><b>${totalItems}</b></div><div class="share-box"><span>Delivery person share</span><b>${money(deliveryShare)}</b><small>Order sales − ₹10 × delivered items</small></div><div class="share-box"><span>Admin share</span><b>${money(adminShare)}</b><small>${money(itemShare)} − game discount</small></div><div class="share-box"><span>Total game discount</span><b>${money(gameDiscount)}</b><small>All delivered orders</small></div><div class="share-box"><span>Total delivery share</span><b>${money(retainedDelivery)}</b><small>Includes cleared history</small></div></div>
    <div class="profit-list">${rows || empty('Delivered orders will appear here.')}</div>`;
}
function deliveryMenu() {
  // Delivery staff get the same menu editor as admin, scoped by their portal.
  // This exposes add/edit/delete, price, stock, item availability and section on/off.
  const sections = deliveryManagedSections().filter(section => state.sections.some(s => s.section === section));
  const tabs = sections.length > 1
    ? `<div class="panel delivery-managed-tabs"><strong>Manage section</strong><div class="tabs section-tabs">${sections.map(section => `<button class="tab ${state.section === section ? 'active' : ''}" data-action="section-select" data-section="${section}">${sectionName(section)}</button>`).join('')}</div><p class="muted small">You have full menu and availability access for both sections.</p></div>`
    : '';
  return `${tabs}${adminMenu()}`;
}
function deliveryPage() {
  if (state.page === 'delivery-profit') return deliveryProfitPage();
  if (state.page === 'delivery-menu') return deliveryMenu();
  const orders = deliveryScopedOrders();
  const active = orders.filter(o => !['Delivered', 'Cancelled'].includes(o.status));
  const floorN = o => Number(o.customer.floor) || floorOf(o.customer.room);
  const floors = [...new Set(active.map(floorN))].sort((x, y) => y - x);          // floors: highest first
  const col = (b, list) => `<div class="block-col"><h4>Block ${b}<span>${list.length}</span></h4>${list.length
    ? list.sort((x, y) => roomNum(y.customer.room) - roomNum(x.customer.room)).map(o => deliveryCard(o, true)).join('')   // rooms: highest first
    : '<div class="none">No orders</div>'}</div>`;
  const sections = floors.map(f => { const here = active.filter(o => floorN(o) === f); return `<section class="floor-group"><div class="floor-head"><h3>Floor ${f}</h3><span>${here.length} ${here.length === 1 ? 'order' : 'orders'}</span></div><div class="block-cols">${['A', 'B'].map(b => col(b, here.filter(o => o.customer.block === b))).join('')}</div></section>`; }).join('');
  const notice = '';
  return `${pageHead(`${deliveryScopeName()} orders`, 'Accept, prepare, pick up, and deliver orders', notice)}${sections || empty(`No ${deliveryScopeName()} orders right now.`)}`;
}

/* ---------------- shell ---------------- */
function pageContent() {
  if (state.role === 'student') return state.page === 'orders' ? studentOrders() : state.page === 'profile' ? profilePage() : menuPage();
  if (state.role === 'admin') return state.page === 'orders' ? adminOrders() : ['food-menu', 'maggie-menu', 'juice-menu', 'menu-admin'].includes(state.page) ? adminMenu() : state.page === 'settings-admin' ? adminSettings() : state.page === 'game-admin' ? adminGame() : adminOverview();
  return state.page === 'delivery-menu' || state.page === 'delivery-profit' || state.page === 'active-deliveries' ? deliveryPage() : deliveryPage();
}
let lastMobileNavKey = '';
function render() {
  // The splash is already mounted during cloud startup. Keeping this guard
  // here prevents any event/poll-triggered render from flashing Food before
  // the configured first section has been loaded.
  if (PORTAL === 'student' && !studentBootReady) return;
  const hero = '';
  app.innerHTML = `<div class="app-shell role-${state.role}${hero}">${header()}${developmentNotice()}${mobileSectionNav()}<main class="page" id="page">${pageContent()}</main>${mobileNav()}</div>`;
  const juicePage = document.querySelector('.juice-page');
  if (juicePage) juicePage.querySelector('.juice-toolbar')?.insertAdjacentHTML('beforebegin', `<div class="yomato-ticker" aria-label="Yomato fresh sips"><div class="yomato-ticker-track" ${tickerStyle(8)}><div class="yomato-ticker-set"><span>YOMATO</span><span>FRESH SIPS</span><span>MADE FOR YOUR BREAK</span><span>환영합니다</span></div><div class="yomato-ticker-set" aria-hidden="true"><span>YOMATO</span><span>FRESH SIPS</span><span>MADE FOR YOUR BREAK</span><span>환영합니다</span></div><div class="yomato-ticker-set" aria-hidden="true"><span>YOMATO</span><span>FRESH SIPS</span><span>MADE FOR YOUR BREAK</span><span>환영합니다</span></div><div class="yomato-ticker-set" aria-hidden="true"><span>YOMATO</span><span>FRESH SIPS</span><span>MADE FOR YOUR BREAK</span><span>환영합니다</span></div></div></div>`);
  document.querySelectorAll('img[data-media]').forEach(img => {
    const frame = img.parentElement;
    frame?.classList.add('media-loading');
    const ready = () => { frame?.classList.remove('media-loading'); img.classList.add('media-ready'); };
    img.addEventListener('load', ready, { once: true });
    img.addEventListener('error', () => {
      const fallback = img.src.replace(/\.jpg(?=$|[?#])/i, '.png');
      if (!img.dataset.pngFallback && fallback !== img.src) {
        img.dataset.pngFallback = '1';
        img.classList.remove('media-error');
        img.src = fallback;
        frame?.classList.add('media-loading');
        return;
      }
      frame?.classList.remove('media-loading');
      img.classList.add('media-error');
    });
    if (img.complete) img.naturalWidth ? ready() : img.dispatchEvent(new Event('error'));
  });
  const activeMobileSection = document.querySelector('.mobile-section-nav .active');
  const mobileNavKey = `${state.page}:${state.section}`;
  const shouldMoveMobileNav = mobileNavKey !== lastMobileNavKey;
  lastMobileNavKey = mobileNavKey;
  if (activeMobileSection && shouldMoveMobileNav) requestAnimationFrame(() => {
    const strip = activeMobileSection.parentElement;
    const target = activeMobileSection.offsetLeft - (strip.clientWidth - activeMobileSection.offsetWidth) / 2;
    strip.scrollTo({ left: Math.max(0, Math.min(target, strip.scrollWidth - strip.clientWidth)), behavior: 'smooth' });
  });
}
function renderNavigation() {
  // The app redraws the shell when changing sections. Keep that redraw
  // synchronous so the header and page never flash between views.
  render();
}
function refreshCart() {
  const item = todayItem(), box = document.getElementById('order-box');
  if (item && box) box.innerHTML = orderBox(item);
}
let toastTimer = 0;
function showToast(msg, duration = 2400) {
  clearTimeout(toastTimer);
  document.querySelector('.toast')?.remove();
  const el = Object.assign(document.createElement('div'), { className: 'toast', textContent: msg, role: 'status' });
  document.body.append(el); toastTimer = setTimeout(() => el.remove(), duration);
}
function openModal(content, kind = '') {
  document.querySelector('.modal-backdrop')?.remove();
  const back = document.createElement('div'); back.className = 'modal-backdrop';
  back.innerHTML = `<section class="modal" data-kind="${kind}" role="dialog" aria-modal="true">${content}</section>`;
  back.addEventListener('mousedown', e => { if (e.target === back) closeModal(); });
  document.body.append(back);
}
const closeModal = () => document.querySelector('.modal-backdrop')?.remove();
const modalHead = t => `<div class="modal-head"><h2>${t}</h2><button class="close-btn" data-action="close-modal" aria-label="Close">${ico('close')}</button></div>`;

/* ---------------- cart & checkout ---------------- */
function checkoutModal() {
  if (!state.checkoutKey) state.checkoutKey = uid();   // one key per order attempt => submit can never create two orders
  const canPlayNow = state.gameConfig.enabled;
  const playLabel = !state.gameConfig.enabled ? 'Game temporarily unavailable' : 'Continue to booking confirmation';
  const maggieTotals = state.section === 'maggie' ? { withVeg: subtotal() + 10 * cartCount(), withoutVeg: subtotal() } : null;
  openModal(`${modalHead('Where shall we bring it?')}<form id="checkout-form" class="form-grid">${fields(state.profile, state.section === 'maggie', maggieTotals)}<p class="audience-note full-width">Available only for BS-13 residents.</p>
  <div class="field full-width"><button class="primary-btn full" type="submit">${playLabel}</button></div></form>`, state.section === 'juices' ? 'juice-checkout' : 'checkout');
}
function readCheckout() {
  const d = Object.fromEntries(new FormData(document.querySelector('#checkout-form')).entries());
  if (!/^[0-9]{10}$/.test(d.phone || '')) { showToast('Enter a valid 10-digit mobile number'); return null; }
  if (!/^[0-9]{3,4}$/.test(d.room || '')) { showToast('Enter a valid room number'); return null; }
  d.maggieVegetables = d.maggieVegetables === '1'; d.orderNote = String(d.orderNote || '').trim().slice(0, 60); d.floor = String(floorOf(d.room)); state.checkout = d; state.profile = d; persist(); return d;
}
const checkoutSubtotal = () => subtotal() + (state.section === 'maggie' && state.checkout?.maggieVegetables === true ? 10 * cartCount() : 0);
const discountNow = () => {
  if (CLOUD) {
    const reward = state.cloudGame;
    if (!reward) return 0;
    const score = Math.max(0, Math.min(1, Number(reward.accuracy || 0)));
    const allowance = cartCount() > 0 ? 10 + (cartCount() - 1) * 5 : 0;
    return Math.min(checkoutSubtotal(), Math.round(allowance * score));
  }
  const challengeId = state.challengeId;
  return challengeId ? previewDiscount(challengeId) : 0;
};
function bookingConfirmationModal() {
  const customer = state.checkout || {};
  openModal(`${modalHead('Confirm your booking details')}<div class="booking-lock-box"><strong>Please verify your details before continuing.</strong><div class="booking-lock-details"><span>${esc(customer.name || '')}</span><span>Block ${esc(customer.block || '')} · Room ${esc(customer.room || '')}</span><span>${esc(customer.phone || '')}</span></div></div><div class="field full-width"><button class="primary-btn full" data-action="confirm-booking-warning">Confirm booking</button><button class="secondary-btn full" data-action="back-to-checkout">Go back</button></div>`, state.section === 'juices' ? 'juice-checkout' : 'checkout');
}
function bookingWarningModal() {
  openModal(`${modalHead('Important booking notice')}<div class="booking-lock-box"><strong>There is no cancellation after booking.</strong><p>Once you continue, this order is locked. Do you want to continue?</p></div><div class="field full-width"><button class="primary-btn full" data-action="booking-warning-yes">Yes, confirm</button><button class="secondary-btn full" data-action="back-to-checkout">No, go back</button></div>`, state.section === 'juices' ? 'juice-checkout' : 'checkout');
}
function gameChoiceModal() {
  openModal(`${modalHead('Play for a surprise discount?')}<div class="booking-lock-box"><strong>Your booking is confirmed.</strong><p>Choose whether you want to play the game. If you choose No, the order will be confirmed immediately without a game discount.</p></div><div class="field full-width"><button class="primary-btn full" data-action="play-game-yes">Yes, play the game</button><button class="secondary-btn full" data-action="play-game-no">No, confirm order</button></div>`, state.section === 'juices' ? 'juice-checkout' : 'checkout');
}
function confirmOrderAutomatically() {
  finalOrderModal();
  const button = document.querySelector('#place-order');
  if (button) submitOrder(button);
}
async function launchGame() {
  if (!state.gameConfig.enabled) { showToast('The game is temporarily unavailable.'); confirmOrderAutomatically(); return; }
  closeModal(); state.cloudGame = null;
  if (CLOUD) { try { const challenge = await cloud.startGame(state.section); state.challengeId = challenge.id; state.challengeMinDiscount = Number(challenge.min_discount); state.challengeMaxDiscount = Number(challenge.max_discount); state.gamePlayed = true; state.gameConfig = { ...state.gameConfig, minDiscount: challenge.min_discount, maxDiscount: challenge.max_discount, targetSpeed: challenge.target_speed }; } catch (e) { showToast(e.message); if (/already used/i.test(e.message)) state.gamePlayed = true; confirmOrderAutomatically(); return; } } else { try { issueChallenge(); } catch (e) { showToast(e.message); confirmOrderAutomatically(); return; } }
  const layer = document.createElement('div'); layer.className = 'game-screen';
  layer.innerHTML = `<div class="game-frame"><div class="game-stage"></div><button class="game-back" aria-label="Exit game">${ico('back')}</button></div>`;
  document.body.append(layer);
  const frame = layer.querySelector('.game-frame');
  const leave = () => { game.destroy(); layer.remove(); };
  const game = mountGame(layer.querySelector('.game-stage'), async result => {
    let earned;
    if (CLOUD) { try { const r = await cloud.submitGame(state.challengeId, result); state.cloudGame = r.hit == null ? null : { hit: r.hit, bullseye: r.bullseye, accuracy: r.accuracy, arrows: r.arrows, ringScores: result.ringScores, arrowRewards: (r.arrow_rewards || []).map(Number), discount: Number(r.reward_amount), minDiscount: state.challengeMinDiscount ?? state.gameConfig.minDiscount, maxDiscount: state.challengeMaxDiscount ?? state.gameConfig.maxDiscount }; } catch { state.cloudGame = null; } earned = discountNow(); }
    else earned = submitGameResult(state.challengeId, result);
    frame.querySelector('.game-back').remove();
    const scorePercent = Math.round(Number(state.cloudGame?.accuracy ?? result.accuracy ?? 0) * 100);
    const arrowPercent = (result.ringScores || []).map((ring, i) => `Arrow ${i + 1}: ${Math.round(Math.max(0, Math.min(5, Number(ring) || 0)) * 20)}%`).join(' · ');
    frame.insertAdjacentHTML('beforeend', `<div class="game-result"><div><p class="r-title">${result.hit ? 'Well aimed' : 'Thank you for playing'}</p><div class="r-amount">${money(earned)} off</div><p class="r-sub">${arrowPercent}<br>Combined score: ${scorePercent}% · Score-based discount applied</p><button class="primary-btn full" id="apply-reward">Continue</button></div></div>`);
    frame.querySelector('#apply-reward').addEventListener('click', () => { leave(); confirmOrderAutomatically(); });
  }, { targetSpeed: state.gameConfig.targetSpeed });
  layer.querySelector('.game-back').addEventListener('click', () => { leave(); state.challengeId = null; state.cloudGame = null; confirmOrderAutomatically(); });
}
function launchTrialGame() {
  const config = { ...state.gameConfig };
  const layer = document.createElement('div'); layer.className = 'game-screen';
  layer.innerHTML = `<div class="game-frame"><div class="game-stage"></div><button class="game-back" aria-label="Exit trial game">${ico('back')}</button></div>`;
  document.body.append(layer);
  const frame = layer.querySelector('.game-frame');
  const leave = () => { game.destroy(); layer.remove(); };
  const game = mountGame(layer.querySelector('.game-stage'), result => {
    const payouts = arrowRewardsForScores(result.ringScores, config.minDiscount, config.maxDiscount);
    const amount = computeDiscount({ subtotal: Number.MAX_SAFE_INTEGER, ringScores: result.ringScores, minDiscount: config.minDiscount, maxDiscount: config.maxDiscount });
    frame.querySelector('.game-back').remove();
    const payoutLines = payouts.map((value, i) => `Arrow ${i + 1}: ${money2(value)}`).join(' · ');
    frame.insertAdjacentHTML('beforeend', `<div class="game-result"><div><p class="r-title">Trial complete</p><div class="r-amount">${money(amount)} sample discount</div><p class="r-sub">${payoutLines}<br>Missed arrows earn ₹0 · No student reward was saved</p><button class="primary-btn full" id="finish-trial">Finish trial</button></div></div>`);
    frame.querySelector('#finish-trial').addEventListener('click', leave);
  }, { targetSpeed: config.targetSpeed });
  layer.querySelector('.game-back').addEventListener('click', leave);
}
function reviewModal() {
  const total = checkoutSubtotal(), discount = discountNow();
  const actionLabel = 'Confirm order';
  openModal(`${modalHead(state.section === 'juices' ? 'Your fresh order' : 'Your order')}<div class="review-lines">${cartEntries().map(({ item, qty }) => `<div class="cart-row"><strong>${qty} × ${esc(item.name)}</strong><b>${money(qty * item.price)}</b></div>`).join('')}</div>
  <div class="summary-line"><span>Subtotal</span><strong>${money(total)}</strong></div>
  <div class="summary-line"><span>Discount</span><strong class="accent">−${money(discount)}</strong></div>
  <div class="summary-line total"><span>Total</span><strong>${money(total - discount)}</strong></div>
  <button class="primary-btn full" id="place-order" data-action="place-order" data-label="${actionLabel} · ${money(total - discount)}">${actionLabel} · ${money(total - discount)}</button><p class="footer-note">Payment is settled directly with the hostel kitchen.</p>`, state.section === 'juices' ? 'juice-review' : 'review');
}
function finalOrderModal() {
  const total = checkoutSubtotal(), discount = discountNow();
  const actionLabel = 'Confirm booking';
  openModal(`${modalHead('Booking ready')}<div class="review-lines">${cartEntries().map(({ item, qty }) => `<div class="cart-row"><strong>${qty} × ${esc(item.name)}</strong><b>${money(qty * item.price)}</b></div>`).join('')}</div>
  <div class="summary-line"><span>Subtotal</span><strong>${money(total)}</strong></div>
  <div class="summary-line"><span>Game discount</span><strong class="accent">−${money(discount)}</strong></div>
  <div class="summary-line total"><span>Amount to pay</span><strong>${money(total - discount)}</strong></div>
  <p class="booking-final-note">This booking is locked and cannot be cancelled.</p>
  <button class="primary-btn full" id="place-order" data-action="place-order" data-label="${actionLabel} · ${money(total - discount)}">${actionLabel} · ${money(total - discount)}</button>`, state.section === 'juices' ? 'juice-review' : 'review');
}
async function submitOrder(btn) {
  if (state.placing) return;
  state.placing = true; btn.disabled = true; btn.textContent = 'Reserving…';
  if (CLOUD) {   // the server recomputes prices, stock, shift and discount; a retry with the same key returns the same order
    const label = btn.dataset.label;
    try {
      await cloud.placeOrder({ key: state.checkoutKey, items: cartEntries().map(({ item, qty }) => ({ id: item.id, qty })), customer: { ...state.checkout, maggie_vegetables: state.checkout?.maggieVegetables !== false }, challengeId: state.challengeId || null });
      state.cart = {}; state.challengeId = null; state.cloudGame = null; state.pendingGameReward = null; state.challengeMinDiscount = null; state.challengeMaxDiscount = null; state.checkoutKey = null; state.profile = { ...state.profile, ...state.checkout }; persist();
      lastSig = await cloud.refreshData(); state.placing = false; closeModal(); state.page = 'orders'; render(); showToast('Your meal is reserved. Thank you.');
    } catch (e) { state.placing = false; btn.disabled = false; btn.textContent = label; showToast(e.message); }
    return;
  }
  const r = placeOrder({ key: state.checkoutKey, customer: { ...state.checkout }, challengeId: state.challengeId || state.pendingGameReward?.id });
  state.placing = false;
  if (!r.ok) { btn.disabled = false; showToast(r.error); closeModal(); render(); return; }
  closeModal(); state.role = 'student'; state.page = 'orders'; render(); showToast(r.duplicate ? 'Already reserved' : 'Your meal is reserved. Thank you.');
}

/* ---------------- events ---------------- */
function changeQty(id, d) {
  const item = findMenuItem(id); if (!item) return;
  const next = Math.min(maxQty(item), Math.max(0, (state.cart[id] || 0) + d));
  if (next) state.cart = { ...state.cart, [id]: next }; else { const cart = { ...state.cart }; delete cart[id]; state.cart = cart; }
  persist();
  if (state.section === 'juices') { const scrollY = window.scrollY; const selectedFilter = document.querySelector('.juice-filter.active')?.dataset.filter || juiceFilter; juiceFilter = selectedFilter; render(); requestAnimationFrame(() => { window.scrollTo(0, scrollY); filterJuiceCatalog(selectedFilter); }); }
  else refreshCart();
}
/** Runs a server action, then reloads data and redraws. Errors are shown and the screen is re-synced from the server. */
async function run(fn, okMsg) {
  const scrollY = window.scrollY;
  try { const result = await fn(); lastSig = await cloud.refreshData(); render(); requestAnimationFrame(() => window.scrollTo({ top: scrollY, left: 0, behavior: 'auto' })); if (okMsg) showToast(typeof okMsg === 'function' ? okMsg(result) : okMsg); }
  catch (e) { showToast(e.message || 'Something went wrong'); try { lastSig = await cloud.refreshData(); } catch {} render(); requestAnimationFrame(() => window.scrollTo({ top: scrollY, left: 0, behavior: 'auto' })); }
}
// Delivery status actions should feel immediate. The old path waited for a
// complete menu/orders/settings refresh before repainting the card, which made
// the button appear stuck and then caused the list to jump. Update this order
// locally as soon as the status RPC succeeds, while syncing the full state in
// the background.
async function updateDeliveryStatus(id, status, button, okMsg = '') {
  button.disabled = true;
  button.textContent = 'Updating…';
  try {
    await cloud.setStatus(id, status);
    const order = state.orders.find(o => o.id === id);
    if (order) order.status = status;
    render();
    if (okMsg) showToast(okMsg);
    cloud.refreshData().then(sig => { lastSig = sig; render(); }).catch(() => {});
  } catch (e) {
    button.disabled = false;
    showToast(e.message || 'Could not update order');
  }
}
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-action]'); if (!b) return;
  const id = b.dataset.id;
  switch (b.dataset.action) {
    case 'nav': {
      const page = b.dataset.page;
      state.business = 'food';
      const nextSection = ({ menu: 'rice', maggie: 'maggie', juices: 'juices', bakery: 'bakery', 'food-menu': 'rice', 'maggie-menu': 'maggie', 'juice-menu': 'juices' }[page] || state.section);
      state.section = nextSection;
       state.page = page; state.query = ''; window.scrollTo({ top: 0, left: 0, behavior: 'auto' }); renderNavigation();
      if (CLOUD) {
        const requestedSection = state.section;
         cloud.refreshData().then(sig => { if (state.section === requestedSection) lastSig = sig; }).catch(() => {});
      }
      break;
    }
    case 'section-select': {
       state.section = b.dataset.section; window.scrollTo({ top: 0, left: 0, behavior: 'auto' }); renderNavigation();
      if (CLOUD) {
        const requestedSection = state.section;
         cloud.refreshData().then(sig => { if (state.section === requestedSection) lastSig = sig; }).catch(() => {});
      }
      break;
    }
    case 'toggle-portal-notice': {
      const next = { ...state.portalNotice, enabled: !state.portalNotice?.enabled };
      if (CLOUD) await run(() => cloud.savePortalNotice(next), next.enabled ? 'Student update line is on' : 'Student update line is off');
      else { state.portalNotice = next; persist(); render(); showToast(next.enabled ? 'Student update line is on' : 'Student update line is off'); }
      break;
    }
    case 'section-toggle': {
      const s = state.sections.find(x => x.section === (b.dataset.section || state.section));
      if (s) { s.enabled = !s.enabled; if (CLOUD) await run(() => cloud.saveSections(state.sections), `${sectionName(s.section)} bookings ${s.enabled ? 'opened' : 'closed'}`); else { persist(); render(); showToast(`${sectionName(s.section)} bookings ${s.enabled ? 'opened' : 'closed'}`); } }
      break;
    }
    case 'clear-section-orders': {
      if (PORTAL !== 'admin') break;
      const section = b.dataset.section;
      if (!section) break;
      const label = sectionName(section);
      if (!confirm(`Clear every past and current ${label} order and its details? This cannot be undone.`)) break;
      if (!CLOUD) { state.orders = state.orders.filter(o => (o.section || 'rice') !== section); persist(); render(); showToast(`${label} order records cleared`); break; }
      await run(() => cloud.clearSectionOrders(section), `${label} order records cleared`);
      break;
    }
    case 'enable-notifications': if (typeof Notification !== 'undefined') {
      if (Notification.permission === 'denied') { showToast('Notifications are blocked. Open this site’s browser/app settings and allow notifications.'); break; }
      Notification.requestPermission().then(p => { showToast(p === 'granted' ? `Notifications enabled for ${sectionName(state.section)}` : 'Notifications remain off'); render(); });
    } break;
    case 'install-app': {
      if (PORTAL !== 'delivery') break;
      if (typeof Notification === 'undefined') { showToast('This browser cannot enable notifications.'); break; }
      if (Notification.permission === 'denied') { showToast('Allow notifications in browser settings before installing the delivery app.'); break; }
      const permission = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
      if (permission !== 'granted') { showToast('Notifications are required for the delivery app.'); break; }
      if (!deferredInstallPrompt) { showToast('Use your browser menu and choose Add to home screen.'); break; }
      deferredInstallPrompt.prompt();
      const choice = await deferredInstallPrompt.userChoice;
      if (choice?.outcome === 'accepted') showToast('Delivery app installed.');
      deferredInstallPrompt = null; render();
      break;
    }
    case 'section-move': {
      const section = b.dataset.section || state.section;
      const list = orderedSections(), i = list.findIndex(s => s.section === section);
      const j = b.dataset.direction === 'up' ? (i - 1 + list.length) % list.length : (i + 1) % list.length;
      if (i >= 0 && j >= 0 && j < list.length) {
        [list[i].position, list[j].position] = [list[j].position, list[i].position];
        state.sections = [...state.sections];
        const snapshot = state.sections.map(s => ({ ...s }));
        render();
        if (CLOUD) {
          showToast('Saving section order…');
          cloud.saveSections(snapshot).then(() => {
            showToast('Section order saved');
            return cloud.refreshData();
          }).then(sig => { if (sig) { lastSig = sig; render(); } }).catch(e => showToast(e.message || 'Could not save section order'));
        } else { persist(); showToast('Section order saved'); }
      }
      break;
    }
    case 'maggie-customize': {
      if (state.section !== 'maggie') break;
      const choice = state.menu.find(x => x.id === id && x.section === 'maggie' && x.available && x.stock !== 0);
      if (!choice) { showToast('That Maggie customization is unavailable'); break; }
      state.cart = { [choice.id]: Math.min(maxQty(choice), 1) };
      persist(); render();
      break;
    }
    case 'toggle-game': {
      if (PORTAL_ROLE !== 'admin') break;
      const next = { ...state.gameConfig, enabled: !state.gameConfig.enabled };
      if (CLOUD) await run(() => cloud.saveGameConfig(next), next.enabled ? 'Game shown to students' : 'Game hidden from students');
      else { state.gameConfig = next; persist(); render(); showToast(next.enabled ? 'Game shown to students' : 'Game hidden from students'); }
      break;
    }
    case 'student-orders-filter': state.ordersTab = b.dataset.filter; render(); break;
    case 'rate-order': if (state.role === 'student') foodRatingModal(id); break;
    case 'qty': changeQty(id, Number(b.dataset.delta)); break;
    case 'close-modal': closeModal(); break;
    case 'juice-add': {
      const item = state.menu.find(x => x.id === id && (x.section || 'rice') === 'juices' && x.available && x.stock !== 0);
      if (!item) { showToast('This item is no longer available'); break; }
      state.section = 'juices'; const juiceCart = Object.fromEntries(Object.entries(state.cart).filter(([cartId]) => state.menu.find(x => x.id === cartId)?.section === 'juices')); const next = Math.min(maxQty(item), (juiceCart[item.id] || 0) + 1); state.cart = { ...juiceCart, [item.id]: next }; persist(); const scrollY = window.scrollY; const selectedFilter = juiceFilter; render(); requestAnimationFrame(() => { window.scrollTo(0, scrollY); filterJuiceCatalog(selectedFilter); }); showToast(`${item.name} added to basket`); break;
    }
    case 'maggie-add': {
      const item = state.menu.find(x => x.id === id && x.section === 'maggie' && x.available && x.stock !== 0);
      if (!item) { showToast('This Maggie is no longer available'); break; }
      const next = Math.min(maxQty(item), (state.cart[item.id] || 0) + 1);
      state.cart = { ...state.cart, [item.id]: next }; persist(); render(); showToast(`${item.name} added to basket`); break;
    }
    case 'juice-select': {
      const item = state.menu.find(x => x.id === id && (x.section || 'rice') === 'juices' && x.available && x.stock !== 0);
      if (!item) break;
      state.section = 'juices'; const cart = Object.fromEntries(Object.entries(state.cart).filter(([cartId]) => state.menu.find(x => x.id === cartId)?.section === 'juices'));
      if (cart[id]) delete cart[id]; else cart[id] = 1;
      state.cart = cart; persist(); render(); break;
    }
    case 'checkout': closeModal(); checkoutModal(); break;
    case 'booking-warning-yes': closeModal(); state.bookingConfirmed = true; gameChoiceModal(); break;
    case 'play-game-yes': closeModal(); launchGame(); break;
    case 'play-game-no': closeModal(); confirmOrderAutomatically(); break;
    case 'juice-filter': juiceFilter = b.dataset.filter; document.querySelectorAll('.juice-filter').forEach(x => x.classList.toggle('active', x === b)); filterJuiceCatalog(juiceFilter); break;
    case 'confirm-booking-warning': closeModal(); bookingWarningModal(); break;
    case 'back-to-checkout': closeModal(); checkoutModal(); break;
    case 'place-order': submitOrder(b); break;
    case 'trial-game': if (PORTAL_ROLE === 'admin') launchTrialGame(); break;
    case 'replay-all-students': if (PORTAL_ROLE === 'admin') { if (CLOUD) run(() => cloud.grantGameReplayAll(), count => count ? `Another chance granted to ${count} student${count === 1 ? '' : 's'}` : 'No played students need another chance'); else showToast('Student game access requires the connected portal.'); } break;
    case 'add-food': foodModal(); break;
    case 'edit-food': foodModal(id); break;
    case 'remove-photo': pendingImage = null; document.getElementById('photo-preview').innerHTML = '<span class="ph">–</span>'; b.remove(); break;
    case 'delete-food': { const it = activeMenu().find(x => x.id === id); if (it && confirm(`Delete “${it.name}” from the menu? Past orders keep their record.`)) { if (CLOUD) await run(() => cloud.deleteMenuItem(id), 'Menu item deleted'); else { removeItem(id); render(); showToast('Menu item deleted'); } } break; }
    case 'toggle-food': {
      const f = activeMenu().find(x => x.id === id); if (!f) break;
      const on = !f.available; state.cart = {};
      if (CLOUD) { await run(() => (state.section !== 'rice' || PORTAL === 'delivery') ? cloud.setSectionItemAvailable(id, on) : cloud.setTodayMeal(on ? id : null), on ? `${f.name} is available today` : `${f.name} is unavailable`); break; }
      if (state.section === 'rice') state.menu.filter(x => (x.section || 'rice') === state.section).forEach(x => x.available = false);
      f.available = on; persist(); render(); showToast(on ? `${f.name} is available today` : `${f.name} is unavailable`); break;
    }
    case 'admin-filter': adminFilter = b.dataset.filter; render(); break;
    case 'delivery-status': if (CLOUD) await updateDeliveryStatus(id, b.dataset.status, b); else { updateOrder(id, { status: b.dataset.status }); render(); } break;
    case 'pickup': if (CLOUD) await updateDeliveryStatus(id, 'Out for delivery', b); else { updateOrder(id, { status: 'Out for delivery' }); render(); } break;
    case 'deliver': if (CLOUD) await run(() => cloud.setStatus(id, 'Delivered'), 'Marked delivered'); else { updateOrder(id, { status: 'Delivered' }); render(); showToast('Marked delivered'); } break;
    case 'cancel-order': if (confirm('Cancel this order?')) { if (CLOUD) await run(() => cloud.cancelMyOrder(id), 'Order cancelled'); else { updateOrder(id, { status: 'Cancelled' }); render(); showToast('Order cancelled'); } } break;
    case 'signout': if (CLOUD) await cloud.signOut(); else { staffLock(PORTAL); authMsg = ''; authScreen(); } break;
    case 'retry-student': location.reload(); break;
    case 'auth-mode': authMode = authMode === 'signin' ? 'signup' : 'signin'; authMsg = ''; authScreen(); break;
  }
});
// A missing/broken photo must never show a different food: fall back to a neutral tile.
document.addEventListener('error', e => { const img = e.target; if (img.tagName === 'IMG' && img.closest('.arch,.hero-pack,.thumb')) { img.replaceWith(Object.assign(document.createElement('span'), { className: 'ph', textContent: (img.alt || '?')[0] })); } }, true);

document.addEventListener('change', e => {   // the photo picker lives inside a modal (outside #app)
  const t = e.target; if (t.id !== 'photo-input') return;
  const f = t.files[0]; if (!f) return;
  readPhoto(f).then(({ url, blob }) => { pendingImage = url; pendingBlob = blob; document.getElementById('photo-preview').innerHTML = `<img src="${url}" alt="">`; }).catch(() => showToast('Could not read that image'));
});
document.addEventListener('change', e => {
  if (e.target.name !== 'maggieVegetables') return;
  const preview = document.querySelector('#maggie-price-preview');
  if (!preview) return;
  preview.textContent = money(e.target.checked ? preview.dataset.with : preview.dataset.without);
});
app.addEventListener('change', async e => {
  const t = e.target;
  if (t.dataset.orderStatus) { if (CLOUD) await run(() => cloud.setStatus(t.dataset.orderStatus, t.value)); else { updateOrder(t.dataset.orderStatus, { status: t.value }); render(); } }
  if (t.dataset.agent) { if (CLOUD) await run(() => cloud.setAgent(t.dataset.agent, t.value), 'Agent assigned'); else { updateOrder(t.dataset.agent, { agent: t.value }); showToast('Agent assigned'); } }
  if (t.dataset.price) { const item = activeMenu().find(x => x.id === t.dataset.price), v = Number(t.value); if (item && v > 0) { if (CLOUD) await run(() => cloud.patchItem(item.id, { price: v }), 'Price updated'); else { item.price = v; persist(); showToast('Price updated'); } } else render(); }
  if (t.dataset.sectionDiscount) { const s = state.sections.find(x => x.section === t.dataset.sectionDiscount); if (s) { s.discount_step = Math.max(0, Number(t.value) || 0); if (CLOUD) await run(() => cloud.saveSections(state.sections), 'Discount growth saved'); else { persist(); render(); } } return; }
  if (t.dataset.sectionStep) { const s = state.sections.find(x => x.section === t.dataset.sectionStep); if (s) { s.order_step = Math.max(1, Math.floor(Number(t.value) || 1)); if (CLOUD) await run(() => cloud.saveSections(state.sections), 'Order step saved'); else { persist(); render(); } } return; }
  if (t.dataset.stock !== undefined && CLOUD) { const item = activeMenu().find(x => x.id === t.dataset.stock); if (item) await run(() => cloud.patchItem(item.id, { stock: t.value === '' ? null : Math.max(0, Math.floor(Number(t.value))) }), 'Stock updated'); return; }
  if (t.dataset.stock !== undefined) { const item = activeMenu().find(x => x.id === t.dataset.stock); if (item) { item.stock = t.value === '' ? null : Math.max(0, Math.floor(Number(t.value))); if (item.stock != null && state.cart[item.id] > item.stock) { item.stock ? state.cart[item.id] = item.stock : delete state.cart[item.id]; } persist(); render(); showToast('Stock updated'); } }
});
document.addEventListener('submit', e => {
  e.preventDefault(); const f = e.target, d = Object.fromEntries(new FormData(f).entries());
  if (f.id === 'checkout-form') { if (readCheckout()) bookingConfirmationModal(); }
  else if (f.id === 'food-form') {
    const data = { name: d.name.trim(), desc: d.desc.trim() || 'Freshly prepared', price: Math.max(1, Math.round(Number(d.price))), stock: d.stock === '' ? null : Math.max(0, Math.floor(Number(d.stock))), section: state.section };
    const editing = f.dataset.id, photo = pendingImage === undefined ? undefined : (pendingImage === null ? null : pendingBlob);
    if (CLOUD) { closeModal(); showToast('Saving…'); run(() => editing ? cloud.saveMenuItem(editing, data, photo) : cloud.addMenuItem(data, photo), editing ? 'Saved' : 'Added — switch it on to serve it today'); return; }
    if (editing) { if (pendingImage !== undefined) data.image = pendingImage; saveItem(editing, data); closeModal(); render(); showToast('Saved'); }
    else { addItem({ ...data, image: pendingImage || null }); closeModal(); render(); showToast('Added — switch it on to serve it today'); }
  }
  else if (f.id === 'shifts-form') {
    const tm = v => v.split(':').map(Number);
    const list = [{ open: tm(d.open), close: tm(d.close), dStart: tm(d.ds), dEnd: tm(d.de) }];
    if (CLOUD) { run(() => cloud.saveShifts(list), 'Shift times saved'); return; }
    updateShifts(list); render(); showToast('Shift times saved');
  }
  else if (f.id === 'portal-notice-form') {
    const text = String(d.noticeText || '').trim() || 'The website is currently being updated — orders placed during this period will be cancelled automatically.';
    const next = { ...state.portalNotice, text };
    if (CLOUD) { run(() => cloud.savePortalNotice(next), 'Update line saved'); return; }
    state.portalNotice = next; persist(); render(); showToast('Update line saved');
  }
  else if (f.id === 'game-form') {
    const minDiscount = Math.floor(Number(d.minDiscount)), maxDiscount = Math.floor(Number(d.maxDiscount));
    if (!Number.isFinite(minDiscount) || !Number.isFinite(maxDiscount) || minDiscount < 0 || maxDiscount < minDiscount || maxDiscount > 10) { showToast('Discounts must be between ₹0 and ₹10'); return; }
    const config = { enabled: f.elements.enabled.checked, minDiscount, maxDiscount: Math.min(10, maxDiscount), targetSpeed: Math.min(10, Math.max(1, Number(d.targetSpeed))) };
    if (CLOUD) { run(() => cloud.saveGameConfig(config), 'Game settings saved'); return; }
    state.gameConfig = config; persist(); render(); showToast('Game settings saved');
  }
  else if (f.id === 'game-replay-form') {
    if (!CLOUD) { showToast('Student game access requires the connected portal.'); return; }
    run(() => cloud.grantGameReplay(d.phone), 'Another game chance is available for that student');
  }
  else if (f.id === 'review-form') {
    const order = state.orders.find(o => o.id === f.dataset.order), rating = Math.max(1, Math.min(5, Number(d.rating) || 5));
    if (!order) return;
    if (CLOUD) { closeModal(); run(() => cloud.submitReview(order.uuid, rating, d.improvement?.trim() || ''), 'Thanks for rating your snacks'); }
    else { order.review = { rating, improvement: d.improvement?.trim() || '' }; persist(); closeModal(); render(); showToast('Thanks for rating your snacks'); }
  }
  else if (f.matches('.otp-form')) {
    if (!CLOUD) { showToast('OTP verification requires the secure Supabase backend.'); return; }
    run(() => cloud.verifyDeliveryOtp(f.dataset.otpOrder, d.otp), 'Order marked delivered');
  }
  else if (f.id === 'auth-form') { doAuth(d, f.querySelector('button[type=submit]')); }
});

/* ---------------- cloud: sign-in, startup, live refresh ---------------- */
let authMode = 'signin', authMsg = '', lastSig = '', pollTimer = 0, seenDeliveryOrders = new Set(), seenDeliveryOrderStates = new Map(), seenDeliveryReviews = new Set(), seenStudentOrderStates = new Map(), startupSplashStartedAt = 0;
async function requestStudentNotifications() {
  if (PORTAL !== 'student' || !isStandaloneApp || typeof Notification === 'undefined' || Notification.permission !== 'default') return;
  try { await Notification.requestPermission(); } catch {}
}
function studentStartupError(message) {
  app.innerHTML = `<div class="auth"><div class="auth-card">${brand()}<h1>Yomato is starting</h1><p class="auth-sub">${esc(message || 'We could not connect to the student dashboard yet.')}</p><button class="primary-btn full big" data-action="retry-student">Try again</button></div></div>`;
}
function studentStartupSplash() {
  startupSplashStartedAt = performance.now();
  app.innerHTML = `<div class="startup-splash" role="status" aria-live="polite"><div class="startup-loading-pill"><i aria-hidden="true"></i><span>Preparing your menu</span></div></div>`;
}
function authScreen() {
  const staff = PORTAL !== 'student', su = !staff && authMode === 'signup';
const deliveryTitle = DELIVERY_SCOPE === 'juices' ? 'Fresh Juice / Bakery delivery sign in' : DELIVERY_SCOPE === 'maggie' ? 'Maggie delivery sign in' : 'Snacks delivery sign in';
  const deliverySub = DELIVERY_SCOPE ? `Staff only. Sign in to manage ${deliveryScopeName()} orders.` : 'Staff only. Enter your email and password.';
  app.innerHTML = `<div class="auth"><div class="auth-card">${brand()}
    <h1>${su ? 'Create your account' : staff ? (PORTAL_ROLE === 'admin' ? 'Admin sign in' : deliveryTitle) : 'Welcome'}</h1><p class="auth-sub">${su ? 'A few details so we can bring your meal to the right door.' : staff ? deliverySub : 'Please sign in to reserve today’s meal.'}</p>
    <form id="auth-form" class="form-grid">
      ${su ? `<div class="field full-width"><label>Full name</label><input name="name" autocomplete="name" required></div>
      <div class="field full-width"><label>Mobile number</label><input name="phone" inputmode="numeric" pattern="[0-9]{10}" maxlength="10" placeholder="10-digit mobile number" autocomplete="tel" required></div>
      <div class="field"><label>Block</label><select name="block"><option value="A">Block A</option><option value="B">Block B</option></select></div>
      <div class="field"><label>Room number</label><input name="room" inputmode="numeric" pattern="[0-9]{3,4}" maxlength="4" placeholder="Enter your room number" required></div>` : ''}
      <div class="field full-width"><label>${!CLOUD && staff ? `${PORTAL_ROLE === 'admin' ? 'Admin' : 'Delivery'} ID` : 'Email'}</label><input name="email" ${!CLOUD && staff ? '' : 'type="email"'} autocomplete="${!CLOUD && staff ? 'username' : 'email'}" ${!CLOUD && staff ? 'autocapitalize="characters"' : ''} required></div>
      <div class="field full-width"><label>Password</label><input name="password" type="password" ${!CLOUD && staff ? '' : 'minlength="6" '}autocomplete="${su ? 'new-password' : 'current-password'}" required></div>
      ${authMsg ? `<p class="auth-msg full-width" role="status">${esc(authMsg)}</p>` : ''}
      <div class="field full-width"><button class="primary-btn full big" type="submit">${su ? 'Create account' : 'Sign in'}</button></div>
    </form>
    ${staff ? '' : `<p class="auth-switch">${su ? 'Already have an account?' : 'New here?'} <button class="link-btn" data-action="auth-mode">${su ? 'Sign in' : 'Create an account'}</button></p>`}</div></div>`;
}
async function doAuth(d, btn) {
  btn.disabled = true; authMsg = '';
  try {
    if (authMode === 'signup' && PORTAL === 'student') {
      const signedIn = await cloud.signUp({ email: d.email.trim(), password: d.password, name: d.name.trim(), phone: d.phone, block: d.block, room: d.room });
      if (!signedIn) { authMode = 'signin'; authMsg = 'Account created. Check your email to confirm it, then sign in.'; authScreen(); return; }
    } else if (!CLOUD) { staffLogin(PORTAL, d.email, d.password); render(); return; }
    else await cloud.signIn(d.email.trim(), d.password);
    await enterApp();
  } catch (e) { authMsg = e.message; authScreen(); }
}
async function enterApp() {
  const p = await cloud.loadProfile(); if (!p) { authScreen(); return; }
  const wrongDeliveryScope = PORTAL_ROLE === 'delivery' && DELIVERY_SCOPE && (p.deliveryScope || 'food') !== DELIVERY_SCOPE;
  if (p.role !== PORTAL_ROLE || (PORTAL_ROLE !== 'student' && !['both', BUSINESS].includes(p.business || 'food')) || wrongDeliveryScope) {   // wrong door: keep staff access limited to its assigned service
    // Never let a session from another staff portal fall through to a generic
    // delivery route. End that session and require the credentials belonging
    // to the URL that was opened.
    if (wrongDeliveryScope || p.role !== PORTAL_ROLE) {
      await cloud.signOut();
      authMsg = wrongDeliveryScope ? `Sign in with the ${deliveryScopeName()} delivery account.` : `This account cannot access the ${PORTAL} portal.`;
      authScreen();
    }
    return;
  }
  state.profile = { name: p.name, phone: p.phone, block: p.block || 'A', floor: p.floor, room: p.room, email: p.email, deliveryScope: p.deliveryScope };
  state.gamePlayed = p.gamePlayed;
  state.business = BUSINESS; state.role = PORTAL_ROLE; state.page = HOME[PORTAL];
  lastSig = await cloud.refreshData();
  if (PORTAL === 'student') { state.page = firstStudentPage(); state.section = orderedSections()[0]?.section || 'rice'; studentBootReady = true; }
  const splashRemaining = Math.max(0, 3500 - (performance.now() - startupSplashStartedAt));
  if (splashRemaining) await new Promise(resolve => setTimeout(resolve, splashRemaining));
  if (state.role === 'delivery') {
    seenDeliveryOrders = new Set(state.orders.map(o => o.id));
    seenDeliveryOrderStates = new Map(state.orders.map(o => [o.id, o.status]));
    seenDeliveryReviews = new Set(state.orders.filter(o => o.review).map(o => o.id));
  }
  if (state.role === 'student') { seenStudentOrderStates = new Map(state.orders.map(o => [o.id, o.status])); requestStudentNotifications(); }
  render();
  clearInterval(pollTimer); pollTimer = setInterval(poll, 2000);
}
async function poll() {
  if (document.hidden || !sb) return;
  try {
    const before = seenDeliveryOrders;
    const sig = await cloud.refreshData();
    if (state.role === 'delivery' && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      const fresh = state.orders.filter(o => !before.has(o.id) && deliveryManagedSections().includes(o.section || 'rice') && !['Delivered', 'Cancelled'].includes(o.status));
      fresh.forEach(o => new Notification(`New ${sectionName(o.section || 'rice')} order`, { body: `${o.items.map(i => `${i.qty} × ${i.name}`).join(', ')} · Room ${o.customer.room}` }));
      state.orders.filter(o => deliveryManagedSections().includes(o.section || 'rice')).forEach(o => {
        const previous = seenDeliveryOrderStates.get(o.id);
        if (previous && previous !== o.status) new Notification(`Order ${o.status}`, { body: `${o.items.map(i => `${i.qty} × ${i.name}`).join(', ')} · Room ${o.customer.room}` });
        if (o.review && !seenDeliveryReviews.has(o.id)) new Notification('New snacks review', { body: `${o.review.rating}/5 rating received for order ${o.id}.` });
      });
    }
    if (state.role === 'delivery') {
      seenDeliveryOrders = new Set(state.orders.map(o => o.id));
      seenDeliveryOrderStates = new Map(state.orders.map(o => [o.id, o.status]));
      seenDeliveryReviews = new Set(state.orders.filter(o => o.review).map(o => o.id));
    }
    if (state.role === 'student' && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      state.orders.forEach(o => {
        const previous = seenStudentOrderStates.get(o.id);
        if (o.status === 'Out for delivery' && previous !== 'Out for delivery') {
          new Notification('Yomato order is out for delivery', { body: `${o.items.map(i => `${i.qty} × ${i.name}`).join(', ')} · Your delivery is on the way.` });
        }
      });
    }
    if (state.role === 'student') seenStudentOrderStates = new Map(state.orders.map(o => [o.id, o.status]));
    if (sig === lastSig) return;
    const busy = document.querySelector('.modal-backdrop,.game-screen') || document.activeElement?.closest?.('#page input,#page select');
    if (!busy) { lastSig = sig; render(); }   // if the person is mid-edit, redraw on the next poll instead
  } catch { /* offline: try again next time */ }
}
if (CLOUD) {
  studentStartupSplash();
  sb.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_OUT') { clearInterval(pollTimer); state.cart = {}; authMode = 'signin'; authMsg = ''; if (PORTAL === 'student') location.reload(); else authScreen(); } });
  (async () => {
    let s = await cloud.getSession();
    if (PORTAL === 'student') { if (!s) await cloud.signInGuest(); return enterApp(); }   // students: no login screen
    if (s?.user?.is_anonymous) { await sb.auth.signOut({ scope: 'local' }); s = null; }  // a student's guest session must not block the staff sign-in
    return s ? enterApp() : authScreen();
  })().catch(e => { if (PORTAL === 'student') { console.error('Student startup failed', e); studentStartupError(`Could not start the dashboard: ${e?.message || 'connection error'}`); } else { authMsg = 'Could not reach the server. Check your connection and refresh.'; authScreen(); } });
} else if (PORTAL !== 'student' && !staffUnlocked(PORTAL)) authScreen();
else { pruneCarts(); if (PORTAL === 'student') { state.page = firstStudentPage(); state.section = orderedSections()[0]?.section || 'rice'; studentBootReady = true; } render(); }
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredInstallPrompt = e; render(); });
if (import.meta.env.PROD && 'serviceWorker' in navigator && location.protocol.startsWith('http')) window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
