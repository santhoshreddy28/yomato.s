import { addCombo, comboParts, comboLive } from './store.js';
import { state, STATUSES, AGENTS, money, cartEntries, cartCount, subtotal, uid, persist, maxQty, findMenuItem, pruneCarts, issueChallenge, submitGameResult, previewDiscount, placeOrder, updateOrder, saveItem, addItem, removeItem, updateShifts, syncGameCycle } from './store.js';
import '@fontsource-variable/fraunces';
import '@fontsource-variable/dm-sans';
import { mountGame } from './game.js';
import { tap, isFav, toggleFav, findBarHtml, applyFind, onFindInput, onFindChip, flyToCart, initNetBanner, downloadCsv } from './ux.js';
import { doomActive, doomHero, startDoomTicker, mountDoomPage } from './doom.js';
import { xmasActive, xmasHero, startXmasTicker, mountXmasPage, xmasSplash, showXmasAd } from './xmas.js';
try { const weak = (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4; if (weak || /Android/i.test(navigator.userAgent)) document.documentElement.classList.add('lite'); } catch { /* ignore */ }
if (doomActive()) mountDoomPage(); else if (xmasActive()) mountXmasPage();   // Christmas theme for every screen: loading, login, student, delivery, admin
import { SHIFTS, DEMO, shiftState, bookingShift, nextBookingIn, hms } from './shifts.js';
import { arrowRewardsForScores, computeDiscount } from './discount.js';
import { CLOUD, sb } from './supabase.js';
import * as cloud from './cloud.js';
import { staffLock, staffLogin, staffEmail, staffRoleFromSession } from './staff.js';
import { initNative, isNativeApp, apkUrl, checkApk, checkUpdate, installUpdate, initAlerts, notify, setOnline, checkVersionGate, onAppResume, installedBuild } from './native.js';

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
/* One app, two doors. Students never see a login (they onboard once with their room);
   staff use the "Staff sign in" link (/?staff) and sign in with a username + password. Their account role
   (admin | delivery) decides which console opens — see enterApp(). */
const STAFF_ROLES = ['admin', 'delivery'];
/* Staff stay signed in (and in staff mode) until they press Sign out: the choice is remembered on the device. */
const staffFlag = { get: () => { try { return localStorage.getItem('yomato.staff') === '1'; } catch { return false; } }, set: on => { try { on ? localStorage.setItem('yomato.staff', '1') : (localStorage.removeItem('yomato.staff'), localStorage.removeItem('yomato.staffPage')); } catch { /* ignore */ } } };
async function leaveStaff() { staffFlag.set(false); quietSignOut = true; try { if (sb) await sb.auth.signOut({ scope: 'local' }); } catch { /* ignore */ } location.href = location.pathname; }
const MODE = new URLSearchParams(location.search).has('staff') || staffFlag.get() ? 'staff' : 'student';
let PORTAL = 'student', PORTAL_ROLE = 'student', DELIVERY_SCOPE = null;
// Do not render the student's default Food page while the saved section order
// is still being hydrated. The old default was visible for a moment, then the
// async config switched it to the first configured section (usually Maggie).
let studentBootReady = false;
const BUSINESS = 'food';
const ROOT = './';
const IMG_BASE = ROOT + 'images/foods/';
const money2 = n => '₹' + Number(n || 0).toFixed(2);
const esc = (s = '') => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------------- icons ---------------- */
const ICON = {
  download: '<path d="M12 4v11"/><path d="M7 11l5 5 5-5"/><path d="M5 20h14"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h10"/>',
  orders: '<path d="M7 3.5h10a1 1 0 0 1 1 1V20l-3-2-3 2-3-2-3 2V4.5a1 1 0 0 1 1-1z"/><path d="M9 8.5h6M9 12.5h4"/>',
  user: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20c0-3.6 3.1-6 7-6s7 2.4 7 6"/>',
  cart: '<path d="M5 8h14l-1.2 11a1 1 0 0 1-1 .9H7.2a1 1 0 0 1-1-.9z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/>',
  grid: '<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>',
  bike: '<circle cx="6" cy="16.5" r="3"/><circle cx="18" cy="16.5" r="3"/><path d="M6 16.5l3.5-7h5l3.5 7M9.5 9.5H7.5M14 6h2.5"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  search: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4-4"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
  trash: '<path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12"/>',
  image: '<rect x="3.5" y="5" width="17" height="14" rx="2.5"/><circle cx="9" cy="10" r="1.6"/><path d="M4 17l5-4.5 4 3.5 3-2.5 4 3.5"/>',
  bolt: '<path d="M13 3L5 13h6l-1 8 8-10h-6z"/>',
  truck: '<path d="M3 7h11v9H3zM14 10h4l3 3v3h-7"/><circle cx="7" cy="17.5" r="1.6"/><circle cx="17" cy="17.5" r="1.6"/>',
  pin: '<path d="M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/>',
  phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A15 15 0 0 1 4 5a1 1 0 0 1 1-1z"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  chevron: '<path d="M9 5l7 7-7 7"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  leaf: '<path d="M5 19c0-8 5-13 14-14 0 9-5 14-13 14"/><path d="M5 19c3-4 6-7 9-9"/>',
  flame: '<path d="M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z"/>',
  wallet: '<rect x="3.5" y="6" width="17" height="13" rx="3"/><path d="M16 12.5h4.5v3H16a1.5 1.5 0 0 1 0-3zM6 6l9-2.5V6"/>',
  chart: '<path d="M5 19V10M12 19V5M19 19v-6"/>',
  settings: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
  store: '<path d="M4 9l1.5-5h13L20 9M4 9v10.5h16V9M4 9a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0A2.7 2.7 0 0 0 20 9"/>',
  logout: '<path d="M10 5H6a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h4M14 8l4 4-4 4M18 12H9"/>',
  sparkle: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 17v4M17 19h4"/>',
  bowl: '<path d="M3.5 11h17a8.5 8.5 0 0 1-17 0z"/><path d="M9 7.5c0-1.5 1-1.5 1-3.5M14 7.5c0-1.5 1-1.5 1-3.5"/>',
  cup: '<path d="M5.5 9h10v5a5 5 0 0 1-10 0z"/><path d="M15.5 10h2a2 2 0 0 1 0 4h-2M8.5 5c0 1 1 1 1 2M12 5c0 1 1 1 1 2"/>',
  bell: '<path d="M6 17v-6a6 6 0 0 1 12 0v6l1.5 1.5h-15zM10 21h4"/>',
  star: '<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9 6.8 19.7l1-5.9L3.5 9.7l5.9-.8z"/>',
  gift: '<rect x="4" y="9" width="16" height="11" rx="2"/><path d="M12 9v11M4 13h16M12 9c-2.5 0-4-1-4-2.5S10 4 12 9c2-5 4-3.5 4-2.5S14.500 9 12 9z"/>',
  box: '<path d="M4 8l8-4 8 4v8l-8 4-8-4z"/><path d="M4 8l8 4 8-4M12 12v8"/>',
};
const ico = (n, cls = '') => `<svg class="ico ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[n] || ''}</svg>`;

/* ---------------- illustrated fallbacks ----------------
   Items without a photo (Maggie, new menu items) get a soft illustration instead of a grey letter tile. */
const ILLUS = {
  noodles: `<svg viewBox="0 0 200 200" aria-hidden="true"><defs><linearGradient id="il-nb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff8a5b"/><stop offset="1" stop-color="#e8452a"/></linearGradient></defs>
    <ellipse cx="100" cy="172" rx="62" ry="7" fill="#000" opacity=".12"/>
    <path d="M62 82c-2-14 10-14 8-26M92 78c-3-14 9-14 6-30M122 82c-2-12 8-12 6-24" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".55"/>
    <g fill="none" stroke="#ffc94d" stroke-width="7" stroke-linecap="round"><path d="M46 108c14-18 24 10 38-6s22 10 36-6 22 8 34-4"/><path d="M52 118c12-14 22 8 34-4s22 8 34-4 20 6 30-4"/><path d="M60 98c10-10 18 6 28-2s18 6 28-2 16 4 24-2"/></g>
    <path d="M30 112h140c0 36-26 56-70 56s-70-20-70-56z" fill="url(#il-nb)"/><path d="M30 112h140" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".35"/>
    <circle cx="78" cy="106" r="5" fill="#59b36b"/><circle cx="120" cy="100" r="4.5" fill="#e8452a"/><circle cx="142" cy="108" r="4" fill="#59b36b"/></svg>`,
  rice: `<svg viewBox="0 0 200 200" aria-hidden="true"><defs><linearGradient id="il-rb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2f9a6a"/><stop offset="1" stop-color="#17704a"/></linearGradient></defs>
    <ellipse cx="100" cy="172" rx="62" ry="7" fill="#000" opacity=".12"/>
    <path d="M42 112c0-34 26-52 58-52s58 18 58 52z" fill="#fff6dc"/><path d="M60 100c10-18 28-26 40-26s30 8 40 26" fill="none" stroke="#f3e0aa" stroke-width="4" stroke-linecap="round"/>
    <g fill="#ffd36a"><circle cx="86" cy="88" r="4"/><circle cx="112" cy="82" r="4"/><circle cx="100" cy="98" r="4"/></g>
    <path d="M96 62c6-14 22-14 26-6-8 2-16 4-26 6z" fill="#59b36b"/>
    <path d="M30 112h140c0 36-26 56-70 56s-70-20-70-56z" fill="url(#il-rb)"/><path d="M30 112h140" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".3"/></svg>`,
  shake: `<svg viewBox="0 0 200 200" aria-hidden="true"><defs><linearGradient id="il-sh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe3b8"/><stop offset="1" stop-color="#f2a65a"/></linearGradient></defs>
    <ellipse cx="100" cy="176" rx="46" ry="6" fill="#000" opacity=".12"/>
    <path d="M118 22l-10 70" stroke="#e8452a" stroke-width="6" stroke-linecap="round"/>
    <path d="M58 56h84l-10 112a8 8 0 0 1-8 7H76a8 8 0 0 1-8-7z" fill="#fff" opacity=".55"/>
    <path d="M62 84h76l-8 84a6 6 0 0 1-6 6H76a6 6 0 0 1-6-6z" fill="url(#il-sh)"/>
    <path d="M58 56c6-14 20-14 26-4 6-10 22-10 28 0 6-8 20-8 28 4z" fill="#fff"/><path d="M62 84h76" stroke="#fff" stroke-width="4" opacity=".6"/>
    <circle cx="84" cy="122" r="5" fill="#fff" opacity=".5"/><circle cx="112" cy="140" r="4" fill="#fff" opacity=".5"/></svg>`,
  coffee: `<svg viewBox="0 0 200 200" aria-hidden="true"><defs><linearGradient id="il-cf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b9764a"/><stop offset="1" stop-color="#6b3c22"/></linearGradient></defs>
    <ellipse cx="100" cy="174" rx="56" ry="7" fill="#000" opacity=".12"/>
    <path d="M78 54c-3-10 7-10 4-22M104 54c-3-10 7-10 4-22M128 54c-3-10 7-10 4-22" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".6"/>
    <path d="M142 92h10a18 18 0 0 1 0 36h-14" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round"/>
    <path d="M48 76h98v42c0 28-18 48-49 48s-49-20-49-48z" fill="#fff"/>
    <path d="M56 84h82v34c0 22-14 38-41 38s-41-16-41-38z" fill="url(#il-cf)"/><ellipse cx="97" cy="86" rx="40" ry="6" fill="#f3d6b3"/></svg>`,
  popcorn: `<svg viewBox="0 0 200 200" aria-hidden="true"><defs><linearGradient id="il-pc" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ff5a3d"/><stop offset=".5" stop-color="#e8452a"/><stop offset="1" stop-color="#ff5a3d"/></linearGradient></defs>
    <ellipse cx="100" cy="176" rx="56" ry="7" fill="#000" opacity=".12"/>
    <g fill="#fff3c9" stroke="#ffd36a" stroke-width="3"><circle cx="64" cy="70" r="16"/><circle cx="90" cy="54" r="18"/><circle cx="120" cy="58" r="17"/><circle cx="142" cy="76" r="15"/><circle cx="104" cy="78" r="16"/><circle cx="78" cy="88" r="14"/></g>
    <path d="M56 92h88l-12 80H68z" fill="url(#il-pc)"/><path d="M80 92l4 80M100 92v80M120 92l-4 80" stroke="#fff" stroke-width="9" opacity=".92"/></svg>`,
};
const illusFor = item => {
  const t = `${item.name || ''} ${item.desc || ''}`.toLowerCase();
  if (/maggie|noodle|pasta/.test(t)) return 'noodles';
  if (/popcorn|fries|chips|snack/.test(t)) return 'popcorn';
  if (/coffee|chocolate|tea\b|latte|espresso/.test(t)) return 'coffee';
  if (/shake|juice|lemon|jeera water|soda|mojito|drink/.test(t)) return 'shake';
  return item.section === 'maggie' ? 'noodles' : item.section === 'juices' ? 'shake' : 'rice';
};
const illustration = item => `<span class="illus illus-${illusFor(item)}">${ILLUS[illusFor(item)]}</span>`;

/* ---------------- navigation ---------------- */
const NAV = {
  student: [['menu', 'Snacks', 'menu'], ['maggie', 'Maggie', 'menu'], ['juices', 'Fresh juice / Bakery', 'menu'], ['orders', 'My orders', 'orders'], ['reviews', 'Reviews', 'star']],
  admin: [['overview', 'Dashboard', 'grid'], ['orders', 'Orders', 'orders'], ['settings-admin', 'Settings', 'settings'], ['game-admin', 'Game', 'bolt']],
  delivery: [['active-deliveries', 'Orders', 'bike'], ['delivery-menu', 'Menu', 'menu'], ['delivery-combos', 'Combos', 'gift'], ['delivery-profit', 'Earnings', 'wallet']],
};
const navItems = () => {
  if (PORTAL === 'admin') {
    const pages = { rice: 'food-menu', maggie: 'maggie-menu', juices: 'juice-menu' };
    const sectionLinks = orderedSections().map(s => [pages[s.section], sectionName(s.section), s.section === 'juices' ? 'cup' : s.section === 'maggie' ? 'flame' : 'bowl']).filter(x => x[0]);
    return [NAV.admin[0], NAV.admin[1], ...sectionLinks, ['reviews-admin', 'Reviews', 'star'], ['promos', 'Promotions', 'gift'], NAV.admin[2], NAV.admin[3]];
  }
  if (PORTAL === 'student') {
    const pages = { rice: 'menu', maggie: 'maggie', juices: 'juices' };
    const sectionLinks = orderedSections().map(s => [pages[s.section], sectionName(s.section), 'menu']).filter(x => x[0]);
    return [...sectionLinks, NAV.student.find(x => x[0] === 'orders'), ...(state.reviewsOn !== false ? [NAV.student.find(x => x[0] === 'reviews')] : [])];
  }
  return (NAV[PORTAL] || NAV[state.role]).filter(x => x[0] !== 'delivery-combos' || PORTAL !== 'delivery' || DELIVERY_SCOPE === 'juices');
};
// Each endpoint is locked to its own portal; the student/admin/delivery preview switch exists only in local demo mode.
const HOME = { student: 'menu', admin: 'overview', delivery: 'active-deliveries' };
// The Food delivery portal is named "food" externally, but its persisted
// section key is "rice". Passing "food" into section-scoped Supabase RPCs
// causes the login refresh to fail with "Invalid section".
function setPortal(role, scope = null) {
  PORTAL = PORTAL_ROLE = role; DELIVERY_SCOPE = role === 'delivery' ? (scope || 'food') : null;
  state.business = BUSINESS; state.role = role; state.page = HOME[role];
  if (role === 'delivery') state.section = DELIVERY_SCOPE === 'food' ? 'rice' : DELIVERY_SCOPE;
}
setPortal('student');

const sectionName = s => ({ rice: 'Snacks', maggie: 'Maggie', juices: 'Fresh juice / Bakery', store: 'Store offer' }[s] || s);
const STUDENT_LABEL = { combos: 'Combos', menu: 'Snacks', maggie: 'Maggie', juices: 'Juice & Bakery' };
const CHIP_ICON = { combos: 'gift', reviews: 'star',  menu: 'bowl', maggie: 'flame', juices: 'cup' };
const DEFAULT_SECTIONS = [{ section: 'rice', position: 1, discount_step: 0, order_step: 10, enabled: true }, { section: 'maggie', position: 2, discount_step: 0, order_step: 10, enabled: false }, { section: 'juices', position: 3, discount_step: 0, order_step: 10, enabled: false }];
const orderedSections = () => [...(state.sections?.length ? state.sections : DEFAULT_SECTIONS)].sort((a, b) => a.position - b.position);
const firstStudentPage = () => ({ rice: 'menu', maggie: 'maggie', juices: 'juices' }[orderedSections()[0]?.section] || 'menu');
const deliveryManagedSections = () => DELIVERY_SCOPE === 'juices' ? ['juices', 'maggie'] : [DELIVERY_SCOPE === 'food' ? 'rice' : (DELIVERY_SCOPE || 'rice')];
const byOrder = (a, b) => (a.order ?? 1e9) - (b.order ?? 1e9);   // admin-chosen order first, everything else keeps its usual order
const TOP_N = 5;
const topRank = (item, list) => list.some(x => x.order != null) ? (list.indexOf(item) < TOP_N ? list.indexOf(item) + 1 : 0) : 0;
/* Maggie customizations (Vegetables, Peri peri …) are ordinary priced menu items tagged "[addon]" in their description,
   so pricing, stock, ordering and the admin/delivery menu editors all keep working without any database change. */
const ADDON_TAG = '[addon]';
const isAddon = x => x.section === 'maggie' && String(x.desc || '').startsWith(ADDON_TAG);
const addonsOnMenu = () => state.menu.filter(x => isAddon(x) && x.available && x.stock !== 0).sort(byOrder);
const pickedAddons = new Set();   // customizations ticked on the Maggie card while the basket has no Maggie yet
const maggieBowls = () => Object.entries(state.cart).reduce((n, [id, q]) => { const it = findMenuItem(id); return n + (it && it.section === 'maggie' && !isAddon(it) ? q : 0); }, 0);
/** With bowls in the basket the basket itself is the truth; otherwise the ticks on the card are. */
const addonOn = id => maggieBowls() ? (state.cart[id] || 0) > 0 : pickedAddons.has(id);
const snapPicked = () => { if (maggieBowls()) { pickedAddons.clear(); for (const a of state.menu) if (isAddon(a) && (state.cart[a.id] || 0) > 0) pickedAddons.add(a.id); } };
const activeMenu = () => state.menu.filter(x => {
  const section = x.section || 'rice';
  if (PORTAL === 'delivery') return deliveryManagedSections().includes(section) && section === state.section;
  return section === state.section;
}).sort((a, b) => (isAddon(a) - isAddon(b)) || byOrder(a, b));
const activeOrders = () => state.orders.filter(o => (o.business || 'food') === state.business);

/* ---------------- small helpers ---------------- */
const istHour = () => Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', hourCycle: 'h23' }).format(new Date()));
const greeting = () => { const h = istHour(); return h < 5 ? 'Late-night cravings' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : h < 21 ? 'Good evening' : 'Good night'; };
const initials = (n = '') => String(n).trim().split(/\s+/).map(x => x[0]).slice(0, 2).join('').toUpperCase() || '·';
const timeAgo = ts => { const m = Math.max(0, Math.round((Date.now() - ts) / 60000)); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : new Date(ts).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }); };
const TAGS = [[/mint|pudina|palak|spinach|herb|coriander/i, 'Herby'], [/tang|tamarind|gongura|tomato|lemon/i, 'Tangy'], [/spic|masala|chilli|pepper/i, 'Spicy'], [/curd|cooling|chill|cold|iced/i, 'Cooling'], [/cheese|creamy|cream|smooth|shake/i, 'Creamy'], [/ghee|cumin|jeera|aromatic|fragrant/i, 'Aromatic'], [/hazelnut|vanilla|butterscotch|chocolate|oreo|sweet/i, 'Sweet'], [/potato|aloo|hearty/i, 'Hearty']];
const dishTags = item => { const t = `${item.name} ${item.desc}`; return TAGS.filter(([re]) => re.test(t)).map(x => x[1]).slice(0, 3); };
const vegMark = () => '<span class="veg" title="Pure vegetarian" aria-label="Pure vegetarian"></span>';

function brand() { return `<div class="brand" aria-label="Yomato"><span class="brand-mark"><svg viewBox="0 0 128 128" aria-hidden="true"><path d="M31 68h66a33 33 0 0 1-66 0z" fill="#fbf3e4"/><path d="M52 105h24" fill="none" stroke="#fbf3e4" stroke-width="6.5" stroke-linecap="round"/><path d="M60 20l4.2 11.6L76 36l-11.8 4.4L60 52 55.8 40.4 44 36l11.8-4.4z" fill="#fbf3e4"/><path d="M87 30l2.2 5.8 5.8 2.2-5.8 2.2L87 46l-2.2-5.8-5.8-2.2 5.8-2.2z" fill="#fbf3e4" opacity=".8"/></svg></span><span class="brand-word">yomato</span></div>`; }
const portalLabel = () => PORTAL === 'admin' ? 'Admin console' : DELIVERY_SCOPE === 'juices' ? 'Juice & Bakery delivery' : 'Snacks delivery';
const who = () => CLOUD ? esc(state.role === 'student' ? (state.profile.name || '').split(' ')[0] : state.role[0].toUpperCase() + state.role.slice(1)) : (state.role === 'admin' ? 'Admin' : 'Delivery');
const addressText = () => state.profile.room ? `Block ${esc(state.profile.block || 'A')} · Room ${esc(state.profile.room)}` : 'Add your room';

/* ---------------- shell pieces ---------------- */
function header() {
  const notify = isStandaloneApp && typeof Notification !== 'undefined' && Notification.permission !== 'granted' ? `<button class="icon-btn" data-action="enable-notifications" aria-label="Enable notifications" title="Enable notifications">${ico('bell')}</button>` : '';
  if (PORTAL === 'student') {
    const active = activeStudentOrders().length;
    return `<header class="topbar">${brand()}
    <nav class="top-links" aria-label="Main">${studentTabs().map(t => `<button class="nav-btn ${t.active ? 'active' : ''}" data-action="nav" data-page="${t.page}">${t.label}${t.badge ? `<i class="badge-dot">${t.badge}</i>` : ''}</button>`).join('')}</nav>
    <div class="top-actions">${notify}<button class="loc-chip" data-action="edit-address" aria-label="Change delivery address">${ico('pin')}<span><small>Deliver to</small><b>${addressText()}</b></span>${ico('chevron', 'chev')}</button></div></header>`;
  }
  return `<header class="topbar">${brand()}<span class="portal-pill">${esc(portalLabel())}</span>
  <nav class="top-links" aria-label="Main">${PORTAL === 'delivery' ? navItems().map(([id, label, ic]) => `<button class="nav-btn ${state.page === id ? 'active' : ''}" data-action="nav" data-page="${id}">${label}</button>`).join('') : ''}</nav>
  <div class="top-actions">${notify}<span class="who"><i>${initials(who())}</i>${who()}</span><button class="signout" data-action="signout" aria-label="Sign out">${ico('logout')}<span>Sign out</span></button></div></header>`;
}
function sidebar() {
  if (PORTAL !== 'admin') return '';
  return `<aside class="sidebar">${brand()}<span class="portal-pill">Admin console</span>
  <nav aria-label="Admin">${(() => { const groups = { overview: 'Overview', orders: 'Overview', 'food-menu': 'Menus', 'maggie-menu': 'Menus', 'juice-menu': 'Menus', 'reviews-admin': 'Growth', promos: 'Growth', 'settings-admin': 'System', 'game-admin': 'System' }; let last = ''; return navItems().map(([id, label, ic]) => { const g = groups[id] || ''; const head = g && g !== last ? `<small class="side-group">${g}</small>` : ''; last = g || last; return `${head}<button class="side-link ${state.page === id ? 'active' : ''}" data-action="nav" data-page="${id}">${ico(ic)}<span>${label}</span></button>`; }).join(''); })()}</nav>
  <div class="side-foot"><span class="who"><i>${initials(who())}</i>${who()}</span><button class="signout" data-action="signout">${ico('logout')}<span>Sign out</span></button></div></aside>`;
}
function developmentNotice() {
  if (!state.portalNotice?.enabled) return '';
  return `<div class="development-notice"><div class="development-notice-track"><span>${esc(state.portalNotice.text)}</span><i>✦</i><span>${esc(state.portalNotice.text)}</span><i>✦</i></div></div>`;
}
const activeStudentOrders = () => (CLOUD ? state.orders : state.orders.filter(o => !state.profile.phone || o.customer.phone === state.profile.phone)).filter(o => !['Delivered', 'Cancelled'].includes(o.status));
function studentTabs() {
  const n = activeStudentOrders().length;
  return [{ page: firstStudentPage(), label: 'Menu', ic: 'home', active: !['orders', 'reviews'].includes(state.page), badge: 0 }, { page: 'orders', label: 'My orders', ic: 'orders', active: state.page === 'orders', badge: n }, ...(state.reviewsOn !== false ? [{ page: 'reviews', label: 'Reviews', ic: 'star', active: state.page === 'reviews', badge: 0 }] : [])];
}
function tabbar() {
  if (PORTAL === 'student') {
    return `<nav class="tabbar tabbar-student" aria-label="Main">${studentTabs().map(t => `<button class="${t.active ? 'active' : ''}" data-action="nav" data-page="${t.page}">${ico(t.ic === 'home' ? 'bowl' : t.ic)}<span>${t.label}</span>${t.badge ? `<i class="badge-dot">${t.badge}</i>` : ''}</button>`).join('')}</nav>`;
  }
  const items = navItems().map(([id, label, ic]) => `<button class="${state.page === id ? 'active' : ''}" data-action="nav" data-page="${id}">${ico(ic)}<span>${label}</span></button>`);
  return `<nav class="tabbar ${items.length > 5 ? 'scroll' : ''}" style="--n:${items.length}" aria-label="Main">${items.join('')}</nav>`;
}
function sectionChips() {
  return `<nav class="chips" aria-label="Sections">${navItems().filter(x => x[0] !== 'orders').map(([id, label]) => `<button class="chip ${state.page === id ? 'active' : ''}" data-action="nav" data-page="${id}">${ico(CHIP_ICON[id] || 'menu')}<span>${STUDENT_LABEL[id] || label}</span></button>`).join('')}</nav>`;
}
function pageHead(title, sub = '', right = '') { return `<div class="page-head"><div><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ''}</div>${right}</div>`; }
const empty = (msg, cta = '') => `<div class="empty-state"><span class="empty-ico">${ico('box')}</span><p>${msg}</p>${cta}</div>`;

/* ---------------- media ---------------- */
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
/** Photo when the item has one, otherwise a matching illustration — never a blank letter tile. */
function itemArt(item) {
  if (!item.image) return illustration(item);
  const src = (item.section || 'rice') === 'juices' ? juiceImgSrc(item.image) : imgSrc(item.image);
  return `<img src="${esc(src)}" alt="${esc(item.name)}" data-media="menu">`;
}
const photo = itemArt, juicePhoto = itemArt;
const todayItem = () => state.menu.find(item => (item.section || 'rice') === state.section && item.available && item.stock !== 0);

/* ---------------- student: status + hero ---------------- */
function counterHTML(nextOnly = false) {
  const st = shiftState(), s = st.open || st.next;
  const live = st.open && !nextOnly;
  return `<div class="status-card ${live ? 'live' : ''}"><div class="sc-main"><span class="sc-dot" aria-hidden="true"></span><div><span class="k">${live ? 'Bookings close in' : 'Bookings open in'}</span><b id="counter" data-mode="${nextOnly ? 'next' : 'shift'}">${hms(nextOnly ? nextBookingIn() : st.open ? st.closesIn : st.opensIn)}</b></div></div>
  <div class="sc-side"><span class="k">${ico('bike')} Delivered between</span><b class="t">${s.del}</b></div></div>`;
}
const HERO_COPY = {
  rice: ['Crunchy, savoury snacks,', 'at your door.'],
  maggie: ['Maggie nights,', 'done right.'],
  juices: ['Cold sips, coffee', '& crunchy bites.'],
};
function studentHero(nextOnly = false) {
  const first = (state.profile.name || '').split(' ')[0], [a, b] = HERO_COPY[state.section] || HERO_COPY.rice;
  const slim = PORTAL === 'student' && (xmasActive() || doomActive()) && !['orders', 'reviews'].includes(state.page);   // the seasonal banner already greets them: keep this one to a slim strip so the menu starts sooner
  return `<section class="hero${slim ? ' hero-slim' : ''}"><span class="hero-glow" aria-hidden="true"></span><span class="hero-grain" aria-hidden="true"></span>
  <p class="hero-hello">${greeting()}${first ? `, ${esc(first)}` : ''} ${ico('sparkle')}</p><h1>${a}<br><em>${b}</em></h1>
  <div class="status-pill"><span class="sc-dot" aria-hidden="true"></span><b>Ordering open</b><i></i><span>${ico('bike')} Delivered to your room</span></div></section>`;
}
function xmasBlock() {
  if (PORTAL !== 'student' || !(xmasActive() || doomActive())) return '';
  if (['orders', 'reviews'].includes(state.page)) return '';
  const doom = doomActive(); doom ? startDoomTicker() : startXmasTicker();
  const pageOf = { rice: 'menu', maggie: 'maggie', juices: 'juices' };
  const sec = orderedSections()[0]?.section || 'rice';
  const first = state.menu.filter(x => (x.section || 'rice') === sec && x.available !== false && x.stock !== 0).sort(byOrder)[0];
  return (doom ? doomHero : xmasHero)({ name: state.profile?.name, top: first ? { name: first.name, page: pageOf[sec] || 'menu' } : null, offers: state.promos.filter(promoLive).length });
}
const studentPage = (inner, nextOnly = false) => `<div class="student-page">${apkSlot()}${xmasBlock()}${studentHero(nextOnly)}${sectionChips()}${promoStrip()}${inner}<p class="page-foot">Yomato · BS-13 hostel${document.documentElement.dataset.build ? ` · app build ${document.documentElement.dataset.build}` : ''} · <a href="./?staff">Staff sign in</a></p></div>`;
const unit = () => state.section === 'maggie' ? 'bowl' : 'plate';
function orderBox(item) {
  const qty = state.cart[item.id] || 1;
  const sectionOpen = state.sections.find(s => s.section === state.section)?.enabled !== false;
  const note = state.gameConfig.enabled && !state.gamePlayed && sectionOpen ? `<p class="dock-note game-promo-note">${ico('gift')} Play the game for a discount.</p>` : '';
  return `${note}<div class="dock-inner"><div class="dock-price"><b>${money(item.price * qty)}</b><small>${qty > 1 ? `${qty} ${unit()}s` : `One ${unit()}`}</small></div>
  <div class="qty-control" role="group" aria-label="Quantity"><button data-action="qty" data-id="${item.id}" data-delta="-1" aria-label="One less" ${qty <= 1 ? 'disabled' : ''}>${ico('minus')}</button><span>${qty}</span><button data-action="qty" data-id="${item.id}" data-delta="1" aria-label="One more" ${qty >= maxQty(item) ? 'disabled' : ''}>${ico('plus')}</button></div>
  <button class="primary-btn dock-cta" data-action="checkout" ${sectionOpen ? '' : 'disabled'}>${sectionOpen ? 'Book this item' : 'Section currently closed'}${sectionOpen ? ico('chevron') : ''}</button></div>`;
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

function menuPage() {
  if (state.section === 'juices' || state.page === 'juices' || state.page === 'juice-menu') return juiceBakeryPage();
  if (state.section === 'maggie') return maggieMenuPage();
  const item = todayItem(), sectionOpen = state.sections.find(s => s.section === state.section)?.enabled !== false;
  const name = sectionName(state.section).toLowerCase();
  if (!item || !sectionOpen) {
    const foodOpen = state.section === 'rice' && sectionOpen;
    return studentPage(`<section class="state-card"><span class="state-ico">${ico(foodOpen ? 'clock' : 'store')}</span><h2>${foodOpen ? 'Today’s menu is being updated' : 'This section is taking a break'}</h2><p>${foodOpen ? 'The kitchen is finalising today’s snacks. Check back in a moment.' : `Bookings for ${esc(name)} will open soon. Meanwhile, have a look at the other sections.`}</p></section>`, true);
  }
  if (item.stock === 0) return studentPage(`<section class="state-card"><span class="state-ico">${ico('box')}</span><h2>${state.section === 'rice' ? 'All plates have been booked' : 'This item is sold out'}</h2><p>${state.section === 'rice' ? 'Thank you for the love. Check back when the menu is refreshed.' : 'Please check back when the section is updated.'}</p></section>`, true);
  state.cart = { ...Object.fromEntries(Object.entries(state.cart).filter(([cid]) => state.combos.some(c => c.id === cid))), [item.id]: Math.min(state.cart[item.id] || 1, maxQty(item)) || 1 };   // today's meal, plus any combos already in the basket
  const day = new Date().toLocaleDateString(undefined, { weekday: 'long' });
  const tags = dishTags(item);
  const others = state.menu.filter(x => (x.section || 'rice') === state.section && x.id !== item.id && !x.available);
  const rail = others.length ? `<section class="rail"><div class="rail-head"><h3>Also on the menu</h3><span>Rotates through the week</span></div><div class="rail-track">${others.map(o => `<article class="mini"><div class="mini-art">${itemArt(o)}</div><b>${esc(o.name)}</b><span>${money(o.price)}</span><em>Not today</em></article>`).join('')}</div></section>` : '';
  return studentPage(`<article class="feature"><div class="feature-art">${state.section === 'rice' ? `<img src="${esc(ROOT + 'images/foods/spicy-masala-rice.png')}" alt="${esc(item.name)}" data-media="menu">` : itemArt(item)}<span class="badge badge-top">${state.section === 'rice' ? `Today’s special · ${day}` : 'Available now'}</span>${item.stock != null && item.stock <= 5 ? `<span class="stock-warning" role="status">Only ${item.stock} left</span>` : ''}</div>
  <div class="feature-body"><div class="feature-title">${vegMark()}<h2>${esc(item.name)}</h2></div><p class="feature-desc">${esc(item.desc)}</p>
  ${tags.length ? `<div class="tags">${tags.map(t => `<span>${t}</span>`).join('')}</div>` : ''}
  <ul class="facts"><li>${ico('bike')}<span><small>Delivery</small><b>To your room</b></span></li><li>${ico('leaf')}<span><small>Diet</small><b>Pure veg</b></span></li><li>${ico('pin')}<span><small>Serving</small><b>BS-13 · Blocks A &amp; B</b></span></li></ul></div></article>${rail}
  <div class="dock" id="order-box">${orderBox(item)}</div>`);
}
function maggieExtras() {
  const list = addonsOnMenu(); if (!list.length) return { chips: '', add: 0 };
  const add = list.filter(a => addonOn(a.id)).reduce((s, a) => s + a.price, 0);
  return { add, chips: `<div class="addons" role="group" aria-label="Customize your Maggie"><small>Customize</small>${list.map(a => `<button type="button" class="addon-chip ${addonOn(a.id) ? 'on' : ''}" data-action="addon-toggle" data-id="${esc(a.id)}" aria-pressed="${addonOn(a.id)}"><i>${addonOn(a.id) ? '✓' : '+'}</i>${esc(a.name)} <b>+${money(a.price)}</b></button>`).join('')}</div>` };
}
function dishCard(item, category, addAction, rank = 0, extra = { chips: '', add: 0 }) {
  const qty = state.cart[item.id] || 0;
  const control = qty ? `<div class="stepper" aria-label="${esc(item.name)} quantity"><button type="button" data-action="qty" data-id="${esc(item.id)}" data-delta="-1" aria-label="Remove one ${esc(item.name)}">${ico('minus')}</button><span>${qty}</span><button type="button" data-action="${addAction}" data-id="${esc(item.id)}" aria-label="Add one more ${esc(item.name)}">${ico('plus')}</button></div>`
    : `<button type="button" class="add-btn" data-action="${addAction}" data-id="${esc(item.id)}" aria-label="Add ${esc(item.name)}">ADD ${ico('plus')}</button>`;
  return `<article class="dish ${qty ? 'in-bag' : ''}" data-juice-name="${esc(item.name.toLowerCase())}" data-juice-category="${esc(category)}" data-price="${Number(item.price) || 0}" data-fav="${isFav(item.id) ? 1 : 0}"><div class="dish-art">${itemArt(item)}<button type="button" class="fav-btn ${isFav(item.id) ? 'on' : ''}" data-action="fav" data-id="${esc(item.id)}" aria-label="Save ${esc(item.name)}" aria-pressed="${isFav(item.id)}"><span>${isFav(item.id) ? '♥' : '♡'}</span></button>${rank ? `<span class="top-pick" title="Top pick #${rank}">★ Top pick</span>` : ''}${item.stock != null && item.stock <= 5 ? `<span class="stock-warning" role="status">Only ${item.stock} left</span>` : ''}</div>
    <div class="dish-body"><div class="dish-top">${vegMark()}<span class="dish-cat">${esc(category)}</span></div><h3>${esc(item.name)}</h3><p>${esc(item.desc || 'Prepared fresh for you.')}</p>${extra.chips}<div class="dish-foot"><strong>${money(item.price + extra.add)}</strong>${control}</div></div></article>`;
}
const basketDock = () => cartEntries().length ? `<div class="dock basket"><div class="dock-inner"><div class="dock-price"><b>${cartCount()} item${cartCount() === 1 ? '' : 's'}</b><small>${money(subtotal())}</small></div><button class="primary-btn dock-cta" data-action="checkout">View basket &amp; order${ico('chevron')}</button></div></div>` : '';
function maggieMenuPage() {
  const items = state.menu.filter(item => item.section === 'maggie' && !isAddon(item) && item.available && item.stock !== 0).sort(byOrder);
  const sectionOpen = state.sections.find(s => s.section === 'maggie')?.enabled !== false;
  if (!items.length || !sectionOpen) return studentPage(`<section class="state-card"><span class="state-ico">${ico('flame')}</span><h2>${sectionOpen ? 'Maggie is being prepared' : 'This section is taking a break'}</h2><p>Please check back when the available Maggie choices are updated.</p></section>`);
  return studentPage(`<section class="cafe"><div class="cafe-head"><div><h2>Choose your Maggie</h2><p>Pick your extras on the card — the price updates as you choose.</p></div></div>
  ${findBarHtml()}<div class="dish-grid" id="maggie-grid">${items.map(i => dishCard(i, 'Maggie', 'maggie-add', topRank(i, items), maggieExtras())).join('')}</div></section>${basketDock()}`);
}
function juiceBakeryPage() {
  const section = state.sections.find(s => s.section === 'juices');
  const juiceOrder = ['fresh lemon', 'jeera water', 'black salt lemonade', 'sugar lemonade', 'banana shake', 'oreo shake', 'cold coffee', 'butterscotch coffee', 'hazelnut coffee', 'vanilla coffee', 'classic coffee', 'hot chocolate', 'salt popcorn', 'butter popcorn', 'chilli popcorn'];
  const items = state.menu.filter(item => (item.section || 'rice') === 'juices' && item.available && item.stock !== 0).sort((a, b) => byOrder(a, b) || (() => { const ai = juiceOrder.findIndex(x => a.name.toLowerCase().includes(x)); const bi = juiceOrder.findIndex(x => b.name.toLowerCase().includes(x)); return (ai < 0 ? 999 : ai) - (bi < 0 ? 999 : bi) || a.name.localeCompare(b.name); })());
  if (section?.enabled === false) return studentPage(`<section class="state-card"><span class="state-ico">${ico('cup')}</span><h2>The counter is closed for now</h2><p>Juices, coffee, popcorn and bakery favourites will be available when this section opens.</p></section>`);
  const catOf = item => { const n = item.name.toLowerCase(); return n.includes('popcorn') ? 'Popcorn' : n.includes('coffee') || n.includes('chocolate') ? 'Café' : 'Drinks'; };
  const cards = items.map(item => dishCard(item, catOf(item), 'juice-add', topRank(item, items))).join('');
  const filters = [['All', 'All'], ['Drinks', 'Drinks'], ['Café', 'Café'], ['Popcorn', 'Popcorn']];
  const ticker = ['YOMATO', 'FRESH SIPS', 'MADE FOR YOUR BREAK', '환영합니다'].map(t => `<span>${t}</span>`).join('');
  const tickerHTML = `<div class="yomato-ticker" aria-hidden="true"><div class="yomato-ticker-track" style="--ticker-delay:-${((performance.now() / 1000) % 8).toFixed(3)}s">${`<div class="yomato-ticker-set">${ticker}</div>`.repeat(4)}</div></div>`;
  return studentPage(`${tickerHTML}${comboDeals()}<section class="cafe"><div class="cafe-head"><div><h2>The counter</h2><p>Add as many as you like — they arrive in one order.</p></div></div>
  <div class="filters" role="group" aria-label="Filter treats">${filters.map(([v, l]) => `<button type="button" class="pill ${juiceFilter === v ? 'active' : ''} juice-filter" data-action="juice-filter" data-filter="${v}">${l}</button>`).join('')}</div>
  ${findBarHtml()}<div class="dish-grid" id="juice-grid">${cards || `<div class="empty-state"><span class="empty-ico">${ico('cup')}</span><p>Fresh picks are being prepared.</p></div>`}</div></section>${basketDock()}`);
}
function filterJuiceCatalog(filter = document.querySelector('.juice-filter.active')?.dataset.filter || 'All') {
  juiceFilter = filter;
  document.querySelectorAll('#juice-grid .dish').forEach(card => { card.hidden = !(filter === 'All' || card.dataset.juiceCategory === filter); });
  applyFind();
}

/* ---------------- student: orders ---------------- */
const STEP = { Placed: 0, Accepted: 0, Preparing: 1, 'Ready for pickup': 1, 'Out for delivery': 2, Delivered: 3 };
const HEADLINE = { Placed: 'Order received', Accepted: 'Kitchen accepted your order', Preparing: 'Being prepared', 'Ready for pickup': 'Packed and ready', 'Out for delivery': 'On the way to your room', Delivered: 'Delivered', Cancelled: 'Order cancelled' };
const statusClass = s => ({ 'Delivered': 'delivered', 'Ready for pickup': 'ready', 'Out for delivery': 'ontheway', 'Preparing': 'preparing', 'Accepted': 'preparing', 'Cancelled': 'cancelled' }[s] || 'placed');
function tracker(o) {
  if (o.status === 'Cancelled') return '';
  const at = STEP[o.status] ?? 0, steps = [['Received', 'check'], ['Preparing', 'flame'], ['On the way', 'bike'], ['Delivered', 'pin']];
  return `<ol class="tracker" style="--at:${at}" aria-label="Order progress">${steps.map(([l, ic], i) => `<li class="${i < at ? 'done' : i === at ? 'now' : ''}"><i>${i < at ? ico('check') : ico(ic)}</i><span>${l}</span></li>`).join('')}</ol>`;
}
const otpBlock = o => o.deliveryOtp ? `<div class="otp-card"><div><span class="k">Delivery OTP</span><p>Share this with your delivery partner at the door.</p></div><div class="otp-digits" aria-label="OTP ${esc(o.deliveryOtp)}">${[...String(o.deliveryOtp)].map(d => `<i>${esc(d)}</i>`).join('')}</div></div>` : '';
const itemLines = o => `<ul class="lines">${o.items.map(i => `<li><span class="qty-badge">${i.qty}×</span><span>${esc(i.name)}</span><b>${money(i.price * i.qty)}</b></li>`).join('')}</ul>`;
const billLines = o => `<div class="bill"><div><span>Item total</span><b>${money(o.subtotal)}</b></div>${o.discount ? `<div class="save"><span>${ico('gift')} Game discount</span><b>−${money(o.discount)}</b></div>` : ''}<div class="grand"><span>To pay on delivery</span><b>${money(o.total)}</b></div></div>`;
function liveOrderCard(o) {
  const eta = o.shift?.delivery ? `Arriving between <b>${esc(o.shift.delivery)}</b>` : 'Delivered straight to your room';
  const cancel = ['Placed', 'Accepted', 'Preparing', 'Ready for pickup'].includes(o.status);
  return `<article class="order-live st-${statusClass(o.status)}"><div class="ol-top"><div><span class="eyebrow">Order ${esc(o.id)} · ${timeAgo(o.createdAt)}</span><h3>${HEADLINE[o.status] || esc(o.status)}</h3><p>${eta}</p></div><span class="status ${statusClass(o.status)}">${esc(o.status)}</span></div>
  ${tracker(o)}${otpBlock(o)}${itemLines(o)}${o.note ? `<div class="order-note"><span>Your note</span>${esc(o.note)}</div>` : ''}${billLines(o)}<div class="ol-foot"><span>${ico('pin')} Block ${esc(o.customer.block)} · Room ${esc(o.customer.room)}</span></div></article>`;
}
function orderCard(o, allowCancel = false) {   // compact receipt: past orders, admin recent orders
  const student = state.role === 'student';
  return `<article class="order-card ${o.status === 'Cancelled' ? 'is-cancelled' : ''}"><div class="order-head"><div><span class="order-id">${esc(o.id)}</span><span class="muted small">${o.section === 'juices' ? 'Juice & Bakery' : sectionName(o.section || 'rice')} · ${new Date(o.createdAt).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</span></div><span class="status ${statusClass(o.status)}">${esc(o.status)}</span></div>
  <div class="order-items">${o.items.map(i => `${i.qty} × ${esc(i.name)}`).join(' · ')}</div>
  ${o.review && !student ? `<div class="review-summary">${'★'.repeat(o.review.rating)}${'☆'.repeat(5 - o.review.rating)}${o.review.improvement ? ` · ${esc(o.review.improvement)}` : ''}</div>` : ''}
  <div class="order-meta"><span>${ico('pin')} Block ${esc(o.customer.block)} · Room ${esc(o.customer.room)}${student ? '' : ` · ${esc(o.customer.name)}`}</span><strong>${o.discount ? `<s>${money(o.subtotal)}</s> ` : ''}${money(o.total)}</strong></div>
  ${student && o.section !== 'store' && ['Delivered', 'Cancelled'].includes(o.status) ? `<button class="secondary-btn reorder-btn" data-action="reorder" data-id="${esc(o.id)}">${ico('bolt')} Order again</button>` : ''}${o.status === 'Delivered' && student && (state.reviewsOn !== false || o.review) ? (o.review ? `<div class="review-summary">You rated ${'★'.repeat(o.review.rating)}${'☆'.repeat(5 - o.review.rating)}${o.review.improvement ? ` · ${esc(o.review.improvement)}` : ''} <button class="link-btn" data-action="rate-order" data-id="${esc(o.id)}">Edit</button></div>` : `<button class="secondary-btn rate-food-btn" data-action="rate-order" data-id="${esc(o.id)}">${ico('star')} Rate your order</button>`) : ''}${allowCancel && ['Placed', 'Accepted', 'Preparing', 'Ready for pickup'].includes(o.status) ? `<button class="cancel-order-btn" data-action="cancel-order" data-id="${esc(o.id)}">Cancel order</button>` : ''}</article>`;
}
function foodRatingModal(orderId) {
  const prev = state.orders.find(o => o.id === orderId)?.review, cur = prev?.rating || 0;
  // Stars are in natural 1→5 order, left to right. The highlight is driven by the checked radio (see syncStars).
  openModal(`${modalHead(prev ? 'Edit your rating' : 'How was your order?')}<form id="review-form" class="food-review-form" data-order="${esc(orderId)}"><p class="review-question">Tap a star to rate your order.</p><div class="rating-stars" role="radiogroup" aria-label="Rating">${[1, 2, 3, 4, 5].map(n => `<label class="${n <= cur ? 'on' : ''}" title="${n} star${n > 1 ? 's' : ''}"><input type="radio" name="rating" value="${n}" ${n === cur ? 'checked' : ''} aria-label="${n} star${n > 1 ? 's' : ''}"><span aria-hidden="true">★</span></label>`).join('')}</div><p class="rating-readout" aria-live="polite">${cur ? `${cur} / 5` : 'Choose 1 to 5 stars'}</p><div class="field full-width"><label>What could we improve?</label><textarea name="improvement" rows="4" maxlength="500" placeholder="Tell us what would make it better">${esc(prev?.improvement || '')}</textarea></div><button class="primary-btn full review-submit-btn" type="submit">${prev ? 'Update review' : 'Submit review'}</button></form>`, 'review');
}
/** Lights stars 1..n for the chosen rating and updates the readout. */
function syncStars(form) {
  const n = Number(form.querySelector('input[name=rating]:checked')?.value || 0);
  form.querySelectorAll('.rating-stars label').forEach((l, i) => l.classList.toggle('on', i < n));
  const out = form.querySelector('.rating-readout'); if (out) out.textContent = n ? `${n} / 5` : 'Choose 1 to 5 stars';
}
document.addEventListener('change', e => { if (e.target.name === 'rating' && e.target.form?.querySelector('.rating-stars')) syncStars(e.target.form); });
function studentOrders() {
  const mine = CLOUD ? state.orders : state.orders.filter(o => !state.profile.phone || o.customer.phone === state.profile.phone);
  const live = mine.filter(o => !['Delivered', 'Cancelled'].includes(o.status)), past = mine.filter(o => ['Delivered', 'Cancelled'].includes(o.status));
  const browse = `<button class="primary-btn" data-action="nav" data-page="${firstStudentPage()}">Browse the menu</button>`;
  return `<div class="wrap orders-wrap">${pageHead('Your orders', 'Track what’s on its way and revisit what you’ve enjoyed.')}
  ${live.length ? `<h2 class="group-title"><i class="live-dot"></i>In progress</h2>${live.map(liveOrderCard).join('')}` : ''}
  ${past.length ? `<h2 class="group-title">Past orders</h2>${past.map(o => orderCard(o, false)).join('')}` : ''}
  ${mine.length ? '' : empty('Your orders will show up here, with live tracking, as soon as you book.', browse)}</div>`;
}
function fields(p) {
  return `<div class="field full-width"><label>Full name</label><input name="name" value="${esc(p.name)}" placeholder="Your name" autocomplete="name" required></div>
  <div class="field full-width"><label>Mobile number</label><input name="phone" value="${esc(p.phone)}" inputmode="numeric" pattern="[0-9]{10}" maxlength="10" placeholder="10-digit mobile number" autocomplete="tel" required></div>
  ${blockRoomFields(p)}`;
}
const blockRoomFields = p => `<div class="field"><label>Block</label><select name="block"><option value="A" ${p.block === 'A' ? 'selected' : ''}>Block A</option><option value="B" ${p.block === 'B' ? 'selected' : ''}>Block B</option></select></div>
  <div class="field"><label>Room number</label><input name="room" value="${esc(p.room)}" inputmode="numeric" pattern="[0-9]{3,4}" maxlength="4" placeholder="Room number" required></div>`;
/** Only the per-order extras: optional Maggie vegetables and a short kitchen note. */
const checkoutExtras = (showMaggieOption, maggieTotals) => `
  ${showMaggieOption ? `<div class="field full-width maggie-option-wrap"><label class="option-check"><input type="checkbox" name="maggieVegetables" value="1"> <span>Add vegetables <b>+ ₹10</b><small>Fresh vegetables added to your Maggie</small></span></label><strong id="maggie-price-preview" data-with="${maggieTotals?.withVeg || 0}" data-without="${maggieTotals?.withoutVeg || 0}">${money(maggieTotals?.withoutVeg || 0)}</strong></div>` : ''}
  <div class="field full-width order-note-field"><label>Order note <span>(optional · 60 characters)</span></label><textarea name="orderNote" rows="2" maxlength="60" placeholder="Any extra request for the kitchen?"></textarea></div>`;
/** Room 612 → floor 6, 1012 → floor 10, 1121 → floor 11. */
const floorOf = room => Math.floor((parseInt(String(room).replace(/\D/g, ''), 10) || 0) / 100);

/* Money split per delivered order: admin keeps ₹10 (the student's game discount comes out of it),
   ₹5 is the delivery fee (paid to the delivery person, shown on its own line), and the delivery
   person's share is what is left of what the student paid. */
const ADMIN_CUT = 10, DELIVERY_CUT = 5;
function orderSplit(o) {
  const game = Number(o.discount || 0), paid = Number(o.total || 0);
  const admin = Math.max(0, ADMIN_CUT - game);
  return { game, paid, admin, delivery: DELIVERY_CUT, rider: Math.max(0, paid - admin - DELIVERY_CUT) };
}
const sumSplits = list => list.reduce((a, o) => { const x = orderSplit(o); a.orders++; a.admin += x.admin; a.delivery += x.delivery; a.rider += x.rider; a.game += x.game; a.paid += x.paid; return a; }, { orders: 0, admin: 0, delivery: 0, rider: 0, game: 0, paid: 0 });
/** Adds the totals kept from cleared order history (see clear_section_orders). */
const withArchive = (t, rows) => rows.reduce((a, r) => ({ ...a, orders: a.orders + Number(r.delivered_orders || 0), admin: a.admin + Number(r.admin_share || 0), delivery: a.delivery + Number(r.delivery_fee || 0), rider: a.rider + Number(r.rider_share || 0), game: a.game + Number(r.game_discount || 0) }), t);
/** Permanent totals: from the earnings ledger when the migration is applied, else the old calculation. */
function earnTotals(sections, delivered) {
  if (CLOUD && state.ledger) return state.ledger.filter(r => sections.includes(r.section === 'bakery' ? 'juices' : r.section)).reduce((a, r) => ({ orders: a.orders + r.orders, admin: a.admin + r.admin, delivery: a.delivery + r.delivery, rider: a.rider + r.rider, game: a.game + r.game, paid: a.paid + r.paid }), { orders: 0, admin: 0, delivery: 0, rider: 0, game: 0, paid: 0 });
  return withArchive(sumSplits(delivered), state.profitTotals.filter(x => sections.includes(x.section)));
}
const splitCells = x => `<span>Paid <b>${money(x.paid)}</b></span><span>Admin <b>${money(x.admin)}</b></span><span>Delivery ₹${DELIVERY_CUT} <b>${money(x.delivery)}</b></span><span>Delivery person <b>${money(x.rider)}</b></span>`;

/* ---------------- live reviews (today) ---------------- */
const istDay = ms => new Date(ms + 19800000).toISOString().slice(0, 10);   // calendar day in Asia/Kolkata (UTC+5:30, no DST)
const istDate = iso => new Date(iso).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric' });
function liveReviews() {
  if (CLOUD) return state.yReviews;
  return adminReviewList().map(r => ({ ...r, reviewer: 'Anonymous student' }));   // every review, newest first
}
const starRow = n => `<span class="stars" role="img" aria-label="${n} out of 5 stars">${'★'.repeat(n)}<i>${'★'.repeat(5 - n)}</i></span>`;
let reviewFilter = 'all';
const ago = iso => { const m = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000)); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.floor(m / 60)} h ago` : istDate(iso); };
const filterReviews = list => reviewFilter === 'all' ? list : reviewFilter === 'low' ? list.filter(r => r.rating <= 3) : list.filter(r => r.rating === Number(reviewFilter));
function reviewSummary() {
  return `<div class="rv-filters" role="group" aria-label="Filter reviews">${[['all', 'Latest'], ['5', '5★'], ['4', '4★'], ['low', '3★ & below']].map(([k, l]) => `<button type="button" class="chip ${reviewFilter === k ? 'active' : ''}" data-action="review-filter" data-value="${k}">${l}</button>`).join('')}</div>`;
}
const MOODS = { 5: 'Loved it', 4: 'Really good', 3: 'It was okay', 2: 'Could be better', 1: 'Not happy' };
function reviewCards(list, admin) {
  const shown = filterReviews(list).slice().sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  if (!shown.length) return `<p class="muted small rv-none">No ${reviewFilter === 'all' ? '' : 'matching '}reviews to show.</p>`;
  return `<div class="review-list">${shown.map(r => {
    const who = admin ? (r.admin ? 'Added by admin' : 'Student') : (r.reviewer || 'Student');
    const dishes = String(r.items || '').split(',').map(x => x.trim()).filter(Boolean).slice(0, 4);
    return `<article class="review-card rv-t${r.rating}"><header class="rv-head"><span class="rv-badge"><b>${r.rating}</b><em>★</em></span><div class="rv-title"><strong>${MOODS[r.rating] || 'Reviewed'}</strong>${starRow(r.rating)}</div><time class="rv-time">${ago(r.createdAt)}</time></header>
    ${dishes.length ? `<div class="rv-dishes">${dishes.map(d => `<span>${esc(d)}</span>`).join('')}</div>` : ''}
    ${r.text ? `<blockquote>${esc(r.text)}</blockquote>` : '<p class="muted small rv-nocomment">Rated without a comment.</p>'}
    <footer class="rv-foot"><span class="rv-avatar" aria-hidden="true">${esc(who.trim().charAt(0).toUpperCase() || 'S')}</span><span class="rv-who">${esc(who)}</span>${admin ? `<button class="icon-btn danger" data-action="delete-review" data-id="${esc(r.id)}" aria-label="Delete review">${ico('trash')}</button>` : ''}</footer></article>`;
  }).join('')}</div>`;
}
function reviewsPage() {
  if (state.reviewsOn === false) return `<div class="wrap">${pageHead('Reviews', '')}${empty('Reviews are switched off right now.')}</div>`;
  const list = liveReviews();
  return `<div class="wrap">${pageHead('Reviews', 'What students are saying about our food.', '<span class="live-pill"><i></i>Live</span>')}
  ${list.length ? reviewSummary() + reviewCards(list, false) : empty('No reviews yet. They appear here the moment students rate their orders.')}</div>`;
}

/* ---------------- admin: reviews ---------------- */
/* Reviews are their own records: clearing order history never removes them. Only the buttons here do. */
function adminReviewList() {
  if (CLOUD) return state.adminReviews;
  const live = state.orders.filter(o => o.review).map(o => ({ id: `order:${o.id}`, rating: o.review.rating, text: o.review.improvement || '', items: o.items.map(i => i.name).join(', '), createdAt: o.review.createdAt || new Date(o.createdAt).toISOString(), admin: false }));
  return [...live, ...state.reviewStore].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}
function adminReviews() {
  const list = adminReviewList();
  return `${pageHead('Reviews', 'Everything students said, plus reviews you add yourself', `<div class="head-actions"><button class="toggle-pill ${state.reviewsOn !== false ? 'on' : ''}" data-action="toggle-reviews" aria-pressed="${state.reviewsOn !== false}"><i></i><span>Reviews ${state.reviewsOn !== false ? 'ON' : 'OFF'}</span></button><button class="primary-btn" data-action="add-review">${ico('plus')} Add review</button></div>`)}
  ${state.reviewsOn === false ? '<p class="audience-note">Reviews are OFF: students can’t rate orders and don’t see the Reviews tab. Existing reviews are kept.</p>' : ''}
  ${list.length ? reviewSummary() + reviewCards(list, true) : empty('No reviews yet.')}
  <div class="panel danger-panel settings-block"><h3>Delete all reviews</h3><p class="muted small">Removes every review permanently. This is separate from “Clear past order records”, which never touches reviews.</p><button class="danger-btn" data-action="clear-reviews">Delete all reviews</button></div>`;
}
function addReviewModal() {
  openModal(`${modalHead('Add a review')}<form id="admin-review-form" class="form-grid"><div class="field full-width"><label>Food item</label><input name="item" required maxlength="80"></div><div class="field full-width"><label>Rating</label><div class="rating-stars" role="radiogroup" aria-label="Rating">${[1, 2, 3, 4, 5].map(n => `<label title="${n} star${n > 1 ? 's' : ''}"><input type="radio" name="rating" value="${n}" aria-label="${n} star${n > 1 ? 's' : ''}"><span aria-hidden="true">★</span></label>`).join('')}</div><p class="rating-readout">Choose 1 to 5 stars</p></div><div class="field full-width"><label>Review</label><textarea name="text" rows="3" maxlength="500"></textarea></div><div class="field full-width"><label>Date</label><input name="at" type="datetime-local" value="${toLocalInput(new Date().toISOString())}" required></div><div class="field full-width"><button class="primary-btn full" type="submit">Add review</button></div></form>`, 'food');
}

/* ---------------- promotions ---------------- */
const promoLive = p => p.active && (!p.starts || Date.parse(p.starts) <= Date.now()) && (!p.ends || Date.parse(p.ends) > Date.now());
const toLocalInput = iso => { if (!iso) return ''; const d = new Date(iso), n = v => String(v).padStart(2, '0'); return `${d.getFullYear()}-${n(d.getMonth() + 1)}-${n(d.getDate())}T${n(d.getHours())}:${n(d.getMinutes())}`; };
const fromLocalInput = v => v ? new Date(v).toISOString() : null;
const promoArt = p => p.image ? `<img src="${esc(p.image)}" alt="">` : `<span class="ph">${ico('gift')}</span>`;
function promoStrip() {
  if (PORTAL !== 'student') return '';
  const list = state.promos.filter(promoLive).sort((a, b) => (a.position || 0) - (b.position || 0));
  if (!list.length) return '';
  return `<section class="promo-strip" aria-label="Offers">${list.map(p => `<article class="promo-card"><div class="promo-art">${promoArt(p)}</div><div class="promo-body"><span class="promo-tag">Live offer</span><h4>${esc(p.title)}</h4>${p.desc ? `<p>${esc(p.desc)}</p>` : ''}${p.price != null || p.regular != null ? `<div class="promo-price">${p.price != null ? `<span>${money(p.price)}</span>` : ''}${p.regular != null && p.regular !== p.price ? `<s>${money(p.regular)}</s>` : ''}</div>` : ''}${p.ends ? `<span class="promo-end">Ends ${istDate(p.ends)}</span>` : ''}<button class="primary-btn promo-cta" data-action="promo-cta" data-id="${esc(p.id)}">${esc(p.cta)}</button></div></article>`).join('')}</section>`;
}
function adminPromos() {
  const list = [...state.promos].sort((a, b) => (a.position || 0) - (b.position || 0));
  return `${pageHead('Store / Promotions', 'Offers and ads shown to students at the top of the menu', `<div class="head-actions"><button class="secondary-btn" data-action="clear-store-orders">${ico('trash')} Clear promotion orders${state.orders.filter(o => o.section === 'store').length ? ` (${state.orders.filter(o => o.section === 'store').length})` : ''}</button><button class="primary-btn" data-action="add-promo">${ico('plus')} Add promotion</button></div>`)}
  ${list.length ? `<div class="promo-admin-list">${list.map(p => { const live = promoLive(p); return `<article class="promo-row card ${p.active ? '' : 'off'}"><div class="promo-art">${promoArt(p)}</div><div><strong>${esc(p.title)}</strong><br><small>${live ? 'Live now' : !p.active ? 'Disabled' : (p.starts && Date.parse(p.starts) > Date.now() ? 'Scheduled' : 'Expired')}${p.price != null ? ` · ${money(p.price)}` : ''}${p.regular != null ? ` (was ${money(p.regular)})` : ''}${p.starts ? ` · from ${istDate(p.starts)}` : ''}${p.ends ? ` · until ${istDate(p.ends)}` : ''}</small></div><div class="row-actions"><button class="toggle ${p.active ? 'on' : ''}" data-action="toggle-promo" data-id="${esc(p.id)}" aria-label="Enable ${esc(p.title)}" aria-pressed="${p.active}"></button><button class="icon-btn" data-action="edit-promo" data-id="${esc(p.id)}" aria-label="Edit ${esc(p.title)}">${ico('edit')}</button><button class="icon-btn danger" data-action="delete-promo" data-id="${esc(p.id)}" aria-label="Delete ${esc(p.title)}">${ico('trash')}</button></div></article>`; }).join('')}</div>` : empty('No promotions yet. Add one and it appears in the student app straight away.')}
  <p class="footer-note">Promotions are advertisements, separate from the food menu. Disabled and expired ones are hidden from students.</p>`;
}
function promoModal(id) {
  const p = id ? state.promos.find(x => x.id === id) : null; pendingImage = undefined; pendingBlob = undefined;
  const preview = p?.image ? `<img src="${esc(p.image)}" alt="">` : `<span class="ph">${ico('image')}</span>`;
  openModal(`${modalHead(p ? 'Edit promotion' : 'Add promotion')}<form id="promo-form" class="form-grid" data-id="${p ? esc(p.id) : ''}">
    <div class="field full-width"><label>Image</label><div class="photo-edit"><div class="photo-preview" id="photo-preview">${preview}</div><div class="photo-btns"><label class="secondary-btn file-btn">${ico('image')} ${p?.image ? 'Change image' : 'Upload image'}<input type="file" accept="image/*" id="photo-input" hidden></label></div></div></div>
    <div class="field full-width"><label>Title</label><input name="title" required maxlength="80" value="${esc(p?.title || '')}"></div>
    <div class="field full-width"><label>Short description</label><input name="desc" maxlength="240" value="${esc(p?.desc || '')}"></div>
    <div class="field"><label>Promo price (₹)</label><input name="price" type="number" min="0" step="1" value="${p?.price ?? ''}"></div>
    <div class="field"><label>Regular price (₹)</label><input name="regular" type="number" min="0" step="1" value="${p?.regular ?? ''}"></div>
    <div class="field"><label>Button label</label><input name="cta" maxlength="24" required value="${esc(p?.cta || 'Order now')}"></div>
    <div class="field"><label>Button link (optional)</label><input name="url" type="url" placeholder="https://…" value="${esc(p?.url || '')}"></div>
    <div class="field"><label>Starts</label><input name="starts" type="datetime-local" value="${toLocalInput(p?.starts)}"></div>
    <div class="field"><label>Expires</label><input name="ends" type="datetime-local" value="${toLocalInput(p?.ends)}"></div>
    <div class="field full-width"><label class="option-check"><input type="checkbox" name="active" ${!p || p.active ? 'checked' : ''}> <span>Enabled</span></label></div>
    <div class="field full-width"><button class="primary-btn full" type="submit">${p ? 'Save changes' : 'Publish promotion'}</button></div></form>`, 'food');
}

/* ---------------- forced update ---------------- */
function updateRequiredScreen(url) {
  clearInterval(pollTimer);
  app.innerHTML = `<div class="update-required" role="alertdialog" aria-labelledby="ur-title"><div class="ur-card">${brand()}<h1 id="ur-title">Your App Version Has Expired!</h1><p>A new version of Yomato is available. Please install the latest version to continue using the application.</p><button class="primary-btn" data-action="get-latest" data-url="${esc(url)}">Download Latest Version</button></div></div>`;
}

/* ---------------- admin ---------------- */
const PIPELINE = [['Placed', 'Placed'], ['Accepted', 'Accepted'], ['Preparing', 'Preparing'], ['Ready for pickup', 'Ready'], ['Out for delivery', 'On the way'], ['Delivered', 'Delivered']];
function adminOverview() {
  const orders = activeOrders(), live = orders.filter(o => o.status !== 'Cancelled');
  const active = live.filter(o => o.status !== 'Delivered'), done = live.filter(o => o.status === 'Delivered');
  const revenue = done.reduce((a, o) => a + o.total, 0);
  const tally = {}; live.forEach(o => o.items.forEach(i => tally[i.name] = (tally[i.name] || 0) + i.qty));
  const top = Object.entries(tally).sort((a, b) => b[1] - a[1]).slice(0, 5), topMax = top[0]?.[1] || 1;
  const blocks = ['A', 'B'].map(b => [b, live.filter(o => o.customer.block === b).length]);
  const profitRows = orderedSections().map(sec => {
    const t = earnTotals([sec.section], live.filter(o => o.status === 'Delivered' && (o.section || 'rice') === sec.section));
    return `<div class="profit-inline"><strong>${ico(sec.section === 'juices' ? 'cup' : 'bowl')}${sectionName(sec.section)} <small>${t.orders} orders</small></strong><span>Admin share <b>${money(t.admin)}</b></span><span>Delivery (₹${DELIVERY_CUT}/order) <b>${money(t.delivery)}</b></span><span>Delivery person share <b>${money(t.rider)}</b></span><span>Game discount <b>${money(t.game)}</b></span></div>`;
  }).join('');
  const splitRows = done.slice(0, 40).map(o => { const x = orderSplit(o); return `<article class="split-row"><div class="split-top"><strong>${esc(o.id)}</strong><span class="muted small">Room ${esc(o.customer.room)} · ${sectionName(o.section || 'rice')}</span></div><div class="split-cells">${splitCells(x)}</div>${x.game ? `<small class="muted">Game discount ${money(x.game)} deducted from admin’s ${money(ADMIN_CUT)}</small>` : ''}</article>`; }).join('');
  const kpis = [['Total orders', live.length, 'orders', 'brand'], ['In progress', active.length, 'flame', 'amber'], ['Delivered', done.length, 'check', 'green'], ['Delivered revenue', money(revenue), 'wallet', 'ink']];
  const counts = PIPELINE.map(([s, l]) => [l, live.filter(o => o.status === s).length]);
  return `${pageHead(`${greeting().replace("Late-night cravings", "Hello")}, Admin`, 'Here’s how the hostel snacks kitchen is doing today', `<button class="secondary-btn" data-action="export-report">${ico('orders')} Download today’s report</button>`)}
  <div class="kpi-grid">${kpis.map(([l, v, ic, tone]) => `<div class="kpi tone-${tone} ${v === 0 || v === money(0) ? 'is-zero' : ''}"><div class="label"><span class="kpi-ico">${ico(ic)}</span>${l}</div><div class="value">${v === 0 || v === money(0) ? '–' : v}</div></div>`).join('')}</div>
  <div class="panel pipeline-panel"><h3>Order pipeline</h3><div class="pipeline">${counts.map(([l, n], i) => `<div class="pipe ${n ? 'has' : ''}"><b>${n || '–'}</b><span>${l}</span>${i < counts.length - 1 ? '<i></i>' : ''}</div>`).join('')}</div></div>
  <div class="two-col"><div class="panel"><h3>Top items</h3>${top.length ? top.map(([n, q]) => `<div class="bar-row"><span>${esc(n)}</span><div class="bar"><i style="width:${q / topMax * 100}%"></i></div><b>${q}</b></div>`).join('') : '<p class="muted small">No sales yet.</p>'}</div>
  <div class="panel"><h3>Orders by block</h3>${blocks.map(([b, n]) => `<div class="bar-row"><span>Block ${b}</span><div class="bar"><i style="width:${live.length ? n / live.length * 100 : 0}%"></i></div><b>${n}</b></div>`).join('')}</div></div>
  <div class="panel"><h3>Order split</h3><p class="muted small">Per order: admin ${money(ADMIN_CUT)} minus the game discount · ${money(DELIVERY_CUT)} delivery · the rest to the delivery person. Totals stay after a section’s orders are cleared.</p><div class="profit-inline-list">${profitRows || '<p class="muted small">No profit recorded yet.</p>'}</div></div>
  <div class="panel"><h3>Order-wise split</h3>${splitRows ? `<div class="split-list">${splitRows}</div>` : '<p class="muted small">Delivered orders will appear here with their split.</p>'}</div>
  <div class="section-heading"><h2>Recent orders</h2><button class="link-btn" data-action="nav" data-page="orders">Manage orders ${ico('chevron')}</button></div>
  <div class="card-grid">${orders.length ? orders.slice(0, 6).map(o => orderCard(o)).join('') : empty('New student orders will appear here.')}</div>`;
}
let adminFilter = 'all';
/** Store / promotion orders go only to the admin: they hand the item over and enter the student's OTP here. */
function storeAdminBlock(o) {
  const open = !['Delivered', 'Cancelled'].includes(o.status);
  return `${o.section === 'store' ? `<div class="store-tag">${ico('gift')} Store order · no game discount · admin only</div>` : ''}${o.fulfilmentNote ? `<div class="order-note"><span>Handover note</span>${esc(o.fulfilmentNote)}</div>` : ''}${open ? `<form class="store-otp-form" data-store-order="${esc(o.id)}"><label>Student’s 4-digit OTP</label><div><input name="otp" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{4}" maxlength="4" required placeholder="• • • •"></div><input name="note" maxlength="200" placeholder="Other details (optional) — e.g. paid cash, handed to roommate"><button class="primary-btn full" type="submit">Verify OTP &amp; mark delivered</button></form>` : ''}`;
}
const admFind = { q: '', sec: 'all' };
function applyAdminFind() {
  const grid = document.querySelector('.ticket-grid'); if (!grid) return;
  const q = admFind.q.trim().toLowerCase(); let shown = 0;
  grid.querySelectorAll('.ticket').forEach(t => { const hide = (q && !t.dataset.search.includes(q)) || (admFind.sec !== 'all' && t.dataset.section !== admFind.sec); t.classList.toggle('find-hide', !!hide); if (!hide) shown++; });
  let m = grid.parentElement.querySelector('.find-empty');
  if (!shown && (q || admFind.sec !== 'all')) { if (!m) { m = document.createElement('p'); m.className = 'find-empty'; grid.after(m); } m.textContent = 'No orders match that.'; } else m?.remove();
}
function adminOrders() {
  const all = activeOrders();
  const f = { all: () => true, active: o => !['Delivered', 'Cancelled'].includes(o.status), done: o => o.status === 'Delivered' };
  const list = all.filter(f[adminFilter] || f.all);
  const tabs = [['all', 'All'], ['active', 'Active'], ['done', 'Delivered']];
  const secs = orderedSections().map(x => x.section).filter(k => all.some(o => (o.section || 'rice') === k));
  return `${pageHead('Orders', 'Update status and assign delivery agents')}
  <div class="findbar adm-find"><label class="find-input"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input id="adm-q" type="search" autocomplete="off" placeholder="Search order, name, phone or room" aria-label="Search orders" value="${esc(admFind.q)}"></label>${secs.length > 1 ? `<button type="button" class="tab pill find-chip ${admFind.sec === 'all' ? 'active' : ''}" data-action="adm-sec" data-sec="all">All sections</button>${secs.map(k => `<button type="button" class="tab pill find-chip ${admFind.sec === k ? 'active' : ''}" data-action="adm-sec" data-sec="${esc(k)}">${esc(sectionName(k))}</button>`).join('')}` : ''}</div>
  <div class="tabs">${tabs.map(([v, t]) => `<button class="tab pill ${adminFilter === v ? 'active' : ''}" data-action="admin-filter" data-filter="${v}">${t}<em>${all.filter(f[v]).length}</em></button>`).join('')}</div>
  ${list.length ? `<div class="ticket-grid">${list.map(o => `<article class="ticket st-${statusClass(o.status)}" data-section="${esc(o.section || 'rice')}" data-search="${esc([o.id, o.customer.name, o.customer.phone, o.customer.room, 'block ' + o.customer.block].join(' ').toLowerCase())}"><div class="ticket-head"><div><strong>${esc(o.id)}</strong><span class="muted small">${timeAgo(o.createdAt)}${o.shift ? ' · ' + esc(o.shift.label) : ''}</span></div><span class="status ${statusClass(o.status)}">${esc(o.status)}</span></div>
    <div class="ticket-who"><i>${initials(o.customer.name)}</i><div><b>${esc(o.customer.name)}</b><span class="muted small">${esc(o.customer.phone)} · Block ${esc(o.customer.block)} · ${esc(o.customer.floor)}F · Room ${esc(o.customer.room)}</span></div></div>
    <ul class="lines">${o.items.map(i => `<li><span class="qty-badge">${i.qty}×</span><span>${esc(i.name)}</span><b>${money(i.price * i.qty)}</b></li>`).join('')}</ul>
    ${o.note ? `<div class="order-note"><span>Order note</span>${esc(o.note)}</div>` : ''}
    ${storeAdminBlock(o)}
    <div class="ticket-total"><span>${o.discount ? `Discount −${money(o.discount)}` : 'Total'}</span><strong>${money(o.total)}</strong></div>
    <div class="ticket-ctl"><label>Status<select class="select-small" data-order-status="${o.id}">${STATUSES.filter(s => s !== 'Delivered' || o.status === 'Delivered').map(s => `<option ${o.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
    <label>Agent<select class="select-small" data-agent="${o.id}">${AGENTS.map(a => `<option ${o.agent === a ? 'selected' : ''}>${a}</option>`).join('')}</select></label></div>
    ${o.status === 'Cancelled' ? '' : `<button class="secondary-btn danger-btn full" data-action="staff-cancel" data-id="${o.id}">Cancel order</button>`}</article>`).join('')}</div>` : empty('No orders to show.')}`;
}
function addonRow(a) {
  return `<div class="addon-row ${a.available ? 'on' : ''}"><div class="addon-name"><b>${esc(a.name)}</b><small>${a.available ? 'Shown to students' : 'Hidden'}</small></div>
    <label class="addon-price">₹<input aria-label="Price for ${esc(a.name)}" type="number" min="0" value="${a.price}" data-price="${a.id}"></label>
    <button type="button" class="switch ${a.available ? 'on' : ''}" data-action="toggle-addon" data-id="${a.id}" role="switch" aria-checked="${a.available}" aria-label="${a.available ? 'Hide' : 'Show'} ${esc(a.name)}"><i></i></button>
    <button class="icon-btn" data-action="edit-food" data-id="${a.id}" aria-label="Rename ${esc(a.name)}" title="Rename">${ico('edit')}</button>
    <button class="icon-btn danger" data-action="delete-food" data-id="${a.id}" aria-label="Delete ${esc(a.name)}" title="Delete">${ico('trash')}</button></div>`;
}
const addonPanel = list => `<div class="panel addon-panel"><div class="addon-head"><div><h3>${ico('sparkle')} Maggie customizations</h3><p class="muted small">Extras students can tick on the Maggie card. Each one adds its price once per bowl.</p></div><button class="secondary-btn" data-action="add-addon">${ico('plus')} Add customization</button></div>${list.length ? list.map(addonRow).join('') : '<p class="muted small">No customizations yet — add Vegetables, Peri peri or anything else.</p>'}</div>`;
function adminMenu() {
  const allItems = activeMenu(), addons = allItems.filter(isAddon), items = allItems.filter(x => !isAddon(x)), itemLabel = sectionName(state.section).toLowerCase() + ' item';
  const cfg = state.sections.find(s => s.section === state.section) || { position: 1, order_step: 10, discount_step: 0, enabled: false };
  const moveControls = PORTAL === 'admin' ? `<span class="muted small">Order</span><button class="secondary-btn" type="button" data-action="section-move" data-section="${state.section}" data-direction="up">${ico('back', 'rot90')} Up</button><button class="secondary-btn" type="button" data-action="section-move" data-section="${state.section}" data-direction="down">${ico('back', 'rot-90')} Down</button>` : '';
  return `${pageHead('Menu', 'Edit each section, rotate the order, and set its growing discount', `<button class="primary-btn" data-action="add-food">${ico('plus')} Add ${itemLabel}</button>`)}
  ${state.section === 'maggie' ? addonPanel(addons) : ''}
  <div class="panel section-settings"><div><strong>${sectionName(state.section)} bookings</strong><span class="settings-section-state ${cfg.enabled ? 'on' : 'off'}">${cfg.enabled ? 'Open' : 'Closed'}</span></div><div class="row-actions"><button class="secondary-btn" data-action="section-toggle">${cfg.enabled ? 'Turn section off' : 'Turn section on'}</button>${moveControls}</div></div>
  <p class="muted small top-hint">The first ${TOP_N} items are your <b>Top picks</b>: students see them first with a ★ tag. Use ▲ ▼ or Pin to choose and order them.</p>
  <div class="menu-grid">${items.map((item, idx) => `<article class="menu-card ${item.available ? 'is-on' : ''}"><button class="menu-card-art thumb-btn" data-action="edit-food" data-id="${item.id}" aria-label="Change photo of ${esc(item.name)}" title="Change photo">${itemArt(item)}<span class="thumb-cam">${ico('image')} Edit</span></button>
    <div class="menu-card-body"><div class="menu-card-top"><div>${idx < TOP_N ? `<span class="top-chip">★ Top ${idx + 1}</span>` : ''}${item.stock != null && item.stock <= 5 ? `<span class="low-chip">${item.stock <= 0 ? 'Sold out' : `Low · ${item.stock} left`}</span>` : ''}<strong>${esc(item.name)}</strong><span class="muted small">${esc(item.desc)}</span></div><button class="toggle ${item.available ? 'on' : ''}" data-action="toggle-food" data-id="${item.id}" aria-label="Toggle ${esc(item.name)}" aria-pressed="${item.available}"></button></div>
    <div class="menu-card-fields"><label>Price<span class="inline-input">₹<input aria-label="Price for ${esc(item.name)}" type="number" min="1" value="${item.price}" data-price="${item.id}"></span></label><label>Stock<input class="stock-input" aria-label="Stock for ${esc(item.name)}" type="number" min="0" placeholder="∞" value="${item.stock ?? ''}" data-stock="${item.id}"></label>
    <div class="row-actions"><button class="icon-btn" data-action="item-move" data-dir="up" data-id="${item.id}" aria-label="Move ${esc(item.name)} up" title="Move up" ${idx === 0 ? 'disabled' : ''}>↑</button><button class="icon-btn" data-action="item-move" data-dir="down" data-id="${item.id}" aria-label="Move ${esc(item.name)} down" title="Move down" ${idx === items.length - 1 ? 'disabled' : ''}>↓</button><button class="icon-btn" data-action="item-pin" data-id="${item.id}" aria-label="Pin ${esc(item.name)} to the top" title="Pin to top" ${idx === 0 ? 'disabled' : ''}>📌</button><button class="icon-btn" data-action="edit-food" data-id="${item.id}" aria-label="Edit ${esc(item.name)}" title="Edit">${ico('edit')}</button><button class="icon-btn danger" data-action="delete-food" data-id="${item.id}" aria-label="Delete ${esc(item.name)}" title="Delete">${ico('trash')}</button></div></div></div></article>`).join('')}</div>
  <p class="footer-note">Tap a photo or the pencil to edit the ${itemLabel} name, description, photo, price and stock. Leave stock empty for unlimited. Stock reduces automatically when orders are placed and returns if an order is cancelled.</p>`;
}
const hhmm = ([h, m]) => String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
function adminSettings() {
  const s = SHIFTS[0], f = (k, label, v) => `<div class="field"><label>${label}</label><input type="time" name="${k}" value="${hhmm(v)}" required></div>`;
  return `${pageHead('Settings', 'Section access, update notice and history controls')}
  <div class="panel settings-block"><h3>${ico('bell')} Student update line</h3><p class="muted small">Shown as a scrolling banner at the top of the student app.</p><form id="portal-notice-form"><div class="field full-width"><label>Notice text</label><input name="noticeText" value="${esc(state.portalNotice?.text || 'The website is currently being updated — orders placed during this period will be cancelled automatically.')}"></div><div class="button-row"><button class="primary-btn" type="submit">Save update line</button><button class="secondary-btn" type="button" data-action="toggle-portal-notice">${state.portalNotice?.enabled ? 'Turn line off' : 'Show line'}</button></div></form></div>
  <div class="panel settings-block"><h3>${ico('store')} Section bookings &amp; order</h3><p class="muted small">Move sections freely; reaching the end wraps to the other side.</p><div class="settings-section-list">${orderedSections().map(s => `<div class="settings-section-row"><strong>${ico(s.section === 'juices' ? 'cup' : 'bowl')}${sectionName(s.section)}</strong><span class="settings-section-state ${s.enabled ? 'on' : 'off'}">${s.enabled ? 'On' : 'Off'}</span><div class="row-actions"><button class="secondary-btn" data-action="section-toggle" data-section="${s.section}">${s.enabled ? 'Turn off' : 'Turn on'}</button><button class="secondary-btn" data-action="section-move" data-section="${s.section}" data-direction="up">Up</button><button class="secondary-btn" data-action="section-move" data-section="${s.section}" data-direction="down">Down</button></div></div>`).join('')}</div></div>
  <div class="panel settings-block"><h3>${ico('bolt')} App version control</h3><p class="muted small">Customers are only asked to update when “Latest build” is higher than the build they have installed, so admin-only releases stay silent for them (staff always see new builds). Raise it only for releases customers need. Android builds below the minimum see a full-screen “update required” page. Use the build number of “Build Android APK” (e.g. 27). 0 = nobody is prompted or blocked.</p><form id="version-form" class="form-grid"><div class="field"><label>Latest build</label><input name="latest" type="number" min="0" step="1" value="${state.versionCfg?.latest ?? 0}" required></div><div class="field"><label>Minimum supported build</label><input name="min" type="number" min="0" step="1" value="${state.versionCfg?.min ?? 0}" required></div><div class="field full-width"><label>Download page</label><input name="url" type="url" value="${esc(state.versionCfg?.url || 'https://xomato.vercel.app')}" required></div><div class="field full-width"><button class="primary-btn" type="submit">Save version settings</button></div></form></div>
  <div class="panel danger-panel settings-block"><h3>${ico('trash')} Clear past order records</h3><p class="muted small">Earnings are kept permanently in the ledger. Only the selected section’s order details and delivery records are removed from view.</p><div class="button-row">${orderedSections().map(s => `<button class="secondary-btn danger" data-action="clear-section-orders" data-section="${s.section}">Clear ${sectionName(s.section)}</button>`).join('')}</div></div>`;
}
function adminGame() {
  return `${pageHead('Game controls', 'The smash-the-roach mini-game students can play for a discount')}
  <form id="game-form" class="panel game-settings-inline"><h3>${ico('bolt')} Game settings</h3><div class="game-settings-fields">
    <label class="game-toggle"><input name="enabled" type="checkbox" ${state.gameConfig.enabled ? 'checked' : ''}> Students can play</label>
    <div class="field"><label>Minimum discount (₹)</label><input name="minDiscount" type="number" min="0" step="1" value="${state.gameConfig.minDiscount}" required></div>
    <div class="field"><label>Maximum discount (₹)</label><input name="maxDiscount" type="number" min="0" max="10" step="1" value="${Math.min(10, state.gameConfig.maxDiscount)}" required></div>
    <div class="field full-width"><label>Target speed (1–10×)</label><input name="targetSpeed" type="number" min="1" max="10" step="0.1" value="${state.gameConfig.targetSpeed}" required><div class="speed-presets" role="group" aria-label="Speed presets">${[1, 2.4, 3, 4, 5.5, 7, 10].map(v => `<button type="button" class="chip ${Number(state.gameConfig.targetSpeed) === v ? 'active' : ''}" data-action="speed-preset" data-value="${v}">${v}×</button>`).join('')}</div></div>
  </div><div class="button-row"><button class="primary-btn" type="submit">Save game settings</button><button class="secondary-btn game-visibility-btn" type="button" data-action="toggle-game">${state.gameConfig.enabled ? 'Hide game from students' : 'Show game to students'}</button></div></form>
  <div class="game-actions-only"><button class="secondary-btn" type="button" data-action="trial-game">${ico('bolt')} Play a trial game</button>
  <button class="secondary-btn" type="button" data-action="replay-all-students">${ico('sparkle')} Replay for all played students</button></div>`;
}

/* photo upload: resized in the browser so it stays small and sharp */
let pendingImage, pendingBlob;   // pendingImage: undefined = unchanged, null = removed, string = new data URL (preview); pendingBlob = file to upload in cloud mode
function readPhoto(file) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file), im = new Image();
    im.onload = () => {
      // centre-crop to portrait 4:5 (matches the existing menu photos), max 800×1000 — so a photo always fills the frame
      const R = 0.8; let sw = im.width, sh = im.height;
      if (sw / sh > R) sw = Math.round(sh * R); else sh = Math.round(sw / R);
      const k = Math.min(1, 800 / sw), c = document.createElement('canvas');
      c.width = Math.round(sw * k); c.height = Math.round(sh * k);
      c.getContext('2d').drawImage(im, (im.width - sw) / 2, (im.height - sh) / 2, sw, sh, 0, 0, c.width, c.height); URL.revokeObjectURL(url); c.toBlob(blob => res({ url: c.toDataURL('image/jpeg', 0.86), blob }), 'image/jpeg', 0.86);
    };
    im.onerror = () => { URL.revokeObjectURL(url); rej(new Error('bad image')); }; im.src = url;
  });
}
function foodModal(id, addonMode = false) {
  const item = id ? activeMenu().find(x => x.id === id) : null; addonMode = addonMode || (item && isAddon(item)); pendingImage = undefined; pendingBlob = undefined;
  const preview = item?.image ? `<img src="${esc(imgSrc(item.image, item.business))}" alt="">` : `<span class="ph">${ico('image')}</span>`;
  if (addonMode) { openModal(`${modalHead(item ? 'Edit customization' : 'Add customization')}<form id="food-form" class="form-grid" data-id="${item ? item.id : ''}" data-addon="1">
    <div class="field full-width"><label>Name</label><input name="name" required maxlength="40" placeholder="e.g. Extra cheese" value="${esc(item?.name || '')}"></div>
    <div class="field full-width"><label>Extra price per bowl (₹)</label><input name="price" type="number" min="0" required value="${item ? item.price : 10}"></div>
    <div class="field full-width"><button class="primary-btn full" type="submit">${item ? 'Save changes' : 'Add customization'}</button></div></form>`, 'food'); return; }
  openModal(`${modalHead(item ? 'Edit snack item' : 'Add snack item')}<form id="food-form" class="form-grid" data-id="${item ? item.id : ''}">
    <div class="field full-width"><label>Photo</label><div class="photo-edit"><div class="photo-preview" id="photo-preview">${preview}</div>
      <div class="photo-btns"><span class="muted small">Cropped to a portrait frame, so it always fills the picture.</span><label class="secondary-btn file-btn">${ico('image')} ${item?.image ? 'Change photo' : 'Upload photo'}<input type="file" accept="image/*" id="photo-input" hidden></label>${item?.image ? '<button type="button" class="link-btn" data-action="remove-photo">Remove photo</button>' : ''}</div></div></div>
    <div class="field full-width"><label>Name</label><input name="name" required placeholder="e.g. Lemon Rice" value="${esc(item?.name || '')}"></div>
    <div class="field full-width"><label>Description</label><input name="desc" placeholder="Short description" value="${esc(item?.desc || '')}"></div>
    <div class="field"><label>Category</label><select name="section">${orderedSections().map(x => `<option value="${x.section}" ${(item?.section || state.section) === x.section ? 'selected' : ''}>${sectionName(x.section)}</option>`).join('')}</select></div>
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
    : o.status === 'Preparing' ? `<button class="primary-btn full" data-action="delivery-status" data-status="Ready for pickup" data-id="${o.id}">Mark ready for pickup</button>`
    : o.status === 'Ready for pickup' ? `<button class="primary-btn full" data-action="pickup" data-id="${o.id}">Picked up · start delivery</button>`
    : o.status === 'Out for delivery' ? `<form class="otp-form" data-otp-order="${esc(o.id)}"><label>Student’s 4-digit OTP</label><div><input name="otp" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{4}" maxlength="4" required placeholder="• • • •"><button class="primary-btn" type="submit">Verify &amp; deliver</button></div></form>`
    : o.status === 'Delivered' ? '' : `<div class="muted small center">Kitchen: ${esc(o.status)}</div>`;
  const at = STEP[o.status] ?? 0;
  return `<article class="task st-${statusClass(o.status)} ${go ? '' : 'waiting'}"><div class="d-top"><div class="d-room"><small>${compact ? '' : 'Floor ' + esc(o.customer.floor) + ' · '}Block ${esc(o.customer.block)}</small><b>Room ${esc(o.customer.room)}</b></div><span class="status ${statusClass(o.status)}">${esc(o.status)}</span></div>
  <div class="mini-steps" style="--at:${at}"><i class="${at >= 0 ? 'on' : ''}"></i><i class="${at >= 1 ? 'on' : ''}"></i><i class="${at >= 2 ? 'on' : ''}"></i><i class="${at >= 3 ? 'on' : ''}"></i></div>
  <ul class="lines">${o.items.map(i => `<li><span class="qty-badge">${i.qty}×</span><span>${esc(i.name)}</span></li>`).join('')}</ul>
  ${o.note ? `<div class="order-note"><span>Order note</span>${esc(o.note)}</div>` : ''}
  <div class="d-meta"><span>${ico('user')}${esc(o.customer.name)} · ${esc(o.id)}</span><b>${money(o.total)}</b></div>
  ${go ? `<a class="call-link" href="tel:${esc(o.customer.phone)}">${ico('phone')} Call ${esc(o.customer.phone)}</a>` : ''}${action}${['Delivered', 'Cancelled'].includes(o.status) ? '' : `<button class="secondary-btn danger-btn full" data-action="staff-cancel" data-id="${o.id}">Cancel order</button>`}</article>`;
}
const deliveryScopeName = () => DELIVERY_SCOPE === 'juices' ? 'Fresh juice / Bakery + Maggie' : 'Snacks';
const deliveryScopedOrders = () => activeOrders().filter(o => deliveryManagedSections().includes(o.section || 'rice'));
function deliveryProfitPage() {
  // Earnings are historical until an admin explicitly clears that section: midnight must not erase them.
  const orders = deliveryScopedOrders().filter(o => o.status === 'Delivered');
  const totalItems = orders.reduce((n, o) => n + o.items.reduce((m, i) => m + Number(i.qty || 0), 0), 0);
  // Clearing the delivery history zeroes everything except the delivery person's share, which is permanent.
  const kept = earnTotals(deliveryManagedSections(), orders), live = sumSplits(orders);
  const t = { ...live, rider: kept.rider };
  const rows = orders.map(o => {
    const x = orderSplit(o);
    return `<article class="profit-card"><div class="profit-card-head"><strong>${esc(o.id)}</strong><span>Delivered</span></div><div class="profit-items">${o.items.map(i => `${i.qty} × ${esc(i.name)}`).join(' · ')}</div><div class="profit-share-grid"><div><span>Your share</span><b>${money(x.rider)}</b><small>${money(x.paid)} − ${money(x.admin)} admin − ${money(x.delivery)} delivery</small></div><div><span>Delivery fee</span><b>${money(x.delivery)}</b><small>Yours · ${money(x.rider + x.delivery)} in total</small></div></div><div class="profit-grid"><span>Admin share <b>${money(x.admin)}</b></span><span>Game discount <b>${money(x.game)}</b></span><span>Student paid <b>${money(x.paid)}</b></span></div></article>`;
  }).join('');
  return `${pageHead('Earnings', `${deliveryScopeName()} · per-order calculation`)}
    <div class="earn-hero"><span class="k">Your total earnings</span><b>${money(t.rider + t.delivery)}</b><small>Delivery person share + ${money(DELIVERY_CUT)} delivery fee per order</small></div>
    <div class="profit-summary"><div><span>Delivered orders</span><b>${t.orders}</b></div><div><span>Delivered items</span><b>${totalItems}</b></div><div class="share-box"><span>Delivery person share</span><b>${money(t.rider)}</b><small>Student paid − admin − ${money(DELIVERY_CUT)}</small></div><div class="share-box"><span>Delivery fee (${money(DELIVERY_CUT)}/order)</span><b>${money(t.delivery)}</b><small>Goes to the delivery person</small></div><div class="share-box"><span>Admin share</span><b>${money(t.admin)}</b><small>${money(ADMIN_CUT)} per order − game discount</small></div><div class="share-box"><span>Game discount</span><b>${money(t.game)}</b><small>This history only</small></div></div>
    <div class="profit-list">${rows || empty('Delivered orders will appear here.')}</div>`;
}
function deliveryMenu() {   // delivery staff get the same menu editor as admin, scoped by their portal
  const sections = deliveryManagedSections().filter(section => state.sections.some(s => s.section === section));
  const tabs = sections.length > 1 ? `<div class="tabs">${sections.map(section => `<button class="tab pill ${state.section === section ? 'active' : ''}" data-action="section-select" data-section="${section}">${sectionName(section)}</button>`).join('')}</div>` : '';
  return `${tabs}${adminMenu()}`;
}
/* ---------------- combos: two existing items sold together at one price ---------------- */
let comboDraft = { a: '', b: '', price: '' };
const comboPickable = () => state.menu.filter(x => !isAddon(x)).sort((x, y) => (x.section || '').localeCompare(y.section || '') || x.name.localeCompare(y.name));
const comboPair = c => comboParts(c).map(p => p ? `<span class="cb-pic">${itemArt(p)}</span>` : '<span class="cb-pic cb-gone"></span>').join('<i class="cb-plus">+</i>');
function comboOptions(selected) {
  const groups = {};
  for (const x of comboPickable()) (groups[x.section || 'rice'] ||= []).push(x);
  return `<option value="">Choose an item…</option>` + Object.entries(groups).map(([sec, list]) => `<optgroup label="${esc(sectionName(sec))}">${list.map(x => `<option value="${esc(x.id)}" ${x.id === selected ? 'selected' : ''}>${esc(x.name)} · ${money(x.price)}</option>`).join('')}</optgroup>`).join('');
}
function deliveryCombos() {
  const a = state.menu.find(x => x.id === comboDraft.a), b = state.menu.find(x => x.id === comboDraft.b);
  const slot = (it, label) => `<div class="cb-slot">${it ? `<span class="cb-pic">${itemArt(it)}</span><b>${esc(it.name)}</b><small>${money(it.price)} alone</small>` : `<span class="cb-pic cb-empty">?</span><b>${label}</b><small>Pick below</small>`}</div>`;
  const sum = a && b ? a.price + b.price : 0;
  const list = state.combos.filter(c => c.section === 'juices');
  return `${pageHead('Combos', 'Pair any two existing items and set one combo price')}
  <section class="panel cb-form"><div class="cb-preview">${slot(a, 'First item')}<i class="cb-plus">+</i>${slot(b, 'Second item')}</div>
    <div class="cb-fields"><label>First item<select data-combo-sel="a">${comboOptions(comboDraft.a)}</select></label>
    <label>Second item<select data-combo-sel="b">${comboOptions(comboDraft.b)}</select></label>
    <label>Combo price (₹)<input type="number" inputmode="decimal" min="1" step="1" data-combo-price value="${esc(comboDraft.price)}" placeholder="${sum ? `Separately ${sum}` : 'e.g. 99'}"></label></div>
    <button class="primary-btn" data-action="create-combo">${ico('plus')} Create combo</button></section>
  <h3 class="cb-title">Your combos <span>${list.length}</span></h3>
  ${list.length ? `<div class="cb-list">${list.map(c => `<article class="panel cb-row"><div class="cb-pair">${comboPair(c)}</div><div class="cb-info"><strong>${esc(c.name)}</strong><small>${comboLive(c) ? 'Visible to students' : c.available ? 'Hidden — one of the items is unavailable' : 'Hidden from students'}</small></div>
    <label class="cb-price">₹<input type="number" min="1" step="1" data-combo-edit="${esc(c.id)}" value="${c.price}" aria-label="Combo price"></label>
    <button type="button" class="switch ${c.available ? 'on' : ''}" data-action="combo-toggle" data-id="${esc(c.id)}" role="switch" aria-checked="${c.available}" aria-label="${c.available ? 'Hide' : 'Show'} combo"><i></i></button>
    <button class="secondary-btn" data-action="combo-delete" data-id="${esc(c.id)}" aria-label="Delete combo">${ico('trash')}</button></article>`).join('')}</div>` : empty('No combos yet. Pick two items above and set a price.')}`;
}
function comboDeals() {
  const list = state.combos.filter(c => c.section === 'juices' && comboLive(c)).sort((x, y) => x.price - y.price);
  if (!list.length) return '';
  return `<section class="combo-deals" aria-label="Combo deals"><div class="cd-head"><span class="cd-badge">${ico('gift')} Combo deals</span><small>Two favourites, one price</small></div><div class="cd-grid" id="combo-grid">${list.map(c => {
    const qty = state.carts[c.section]?.[c.id] || 0, parts = comboParts(c), save = parts[0].price + parts[1].price - c.price;
    return `<article class="dish combo ${qty ? 'in-bag' : ''}" data-id="${esc(c.id)}"><div class="dish-art cb-art">${comboPair(c)}${save > 0 ? `<span class="cd-save">Save ${money(save)}</span>` : ''}</div><div class="dish-body"><h3>${esc(c.name)}</h3><div class="dish-foot"><strong>${money(c.price)}</strong>${qty ? `<div class="stepper"><button type="button" data-action="combo-qty" data-id="${esc(c.id)}" data-delta="-1" aria-label="Remove one">${ico('minus')}</button><span>${qty}</span><button type="button" data-action="combo-qty" data-id="${esc(c.id)}" data-delta="1" aria-label="Add one">${ico('plus')}</button></div>` : `<button type="button" class="add-btn" data-action="combo-qty" data-id="${esc(c.id)}" data-delta="1">ADD ${ico('plus')}</button>`}</div></div></article>`;
  }).join('')}</div></section>`;
}
function deliveryPage() {
  if (state.page === 'delivery-profit') return deliveryProfitPage();
  if (state.page === 'delivery-menu') return deliveryMenu();
  if (state.page === 'delivery-combos') return deliveryCombos();
  const orders = deliveryScopedOrders();
  const active = orders.filter(o => !['Delivered', 'Cancelled'].includes(o.status));
  const floorN = o => Number(o.customer.floor) || floorOf(o.customer.room);
  const floors = [...new Set(active.map(floorN))].sort((x, y) => y - x);          // floors: highest first
  const col = (b, list) => `<div class="block-col"><h4>Block ${b}<span>${list.length}</span></h4>${list.length
    ? list.sort((x, y) => roomNum(y.customer.room) - roomNum(x.customer.room)).map(o => deliveryCard(o, true)).join('')   // rooms: highest first
    : '<div class="none">No orders</div>'}</div>`;
  const sections = floors.map(f => { const here = active.filter(o => floorN(o) === f); return `<section class="floor-group"><div class="floor-head"><h3>Floor ${f}</h3><span>${here.length} ${here.length === 1 ? 'order' : 'orders'}</span></div><div class="block-cols">${['A', 'B'].map(b => col(b, here.filter(o => o.customer.block === b))).join('')}</div></section>`; }).join('');
  const n = s => active.filter(o => s.includes(o.status)).length;
  const summary = `<div class="summary-chips"><div><b>${n(['Placed']) || '–'}</b><span>New</span></div><div><b>${n(['Accepted', 'Preparing']) || '–'}</b><span>In kitchen</span></div><div><b>${n(['Ready for pickup']) || '–'}</b><span>To pick up</span></div><div><b>${n(['Out for delivery']) || '–'}</b><span>On the way</span></div></div>`;
  return `${pageHead(`${deliveryScopeName()} orders`, 'Accept, prepare, pick up, and deliver — highest floor first')}${summary}${sections || empty(`No ${deliveryScopeName()} orders right now.`)}`;
}

/* ---------------- shell ---------------- */
function pageContent() {
  if (state.role === 'student') return state.page === 'orders' ? studentOrders() : state.page === 'reviews' ? reviewsPage() : menuPage();
  if (state.role === 'admin') return state.page === 'orders' ? adminOrders() : ['food-menu', 'maggie-menu', 'juice-menu', 'menu-admin'].includes(state.page) ? adminMenu() : state.page === 'settings-admin' ? adminSettings() : state.page === 'promos' ? adminPromos() : state.page === 'reviews-admin' ? adminReviews() : state.page === 'game-admin' ? adminGame() : adminOverview();
  return deliveryPage();
}
/* Redraws by comparing with what is already on screen: untouched parts (the hero scene, header, chips) stay in place,
   so only what really changed is replaced — no re-creating animated artwork on every section switch or poll. */
const PLAIN = h => h.replace(/ ?media-(?:ready|instant|loading)/g, '').replace(/ class=""/g, '').replace(/animation-delay:\s*-?[\d.]+s;?/g, '');   // wall-clock animation offsets change every draw but mean the same scene
function morphInto(root, html) {
  const next = document.createElement('div'); next.innerHTML = html;
  const keyOf = el => el.nodeType === 1 ? el.tagName + (el.className && typeof el.className === 'string' ? '' : '') : '#';
  const sync = (a, b) => {
    for (const at of [...a.attributes]) if (!b.hasAttribute(at.name)) a.removeAttribute(at.name);
    for (const at of [...b.attributes]) if (a.getAttribute(at.name) !== at.value) a.setAttribute(at.name, at.value);
  };
  const walk = (cur, nxt) => {
    const A = [...cur.childNodes], B = [...nxt.childNodes];
    B.forEach((nb, i) => {
      const na = A[i];
      if (!na) { cur.appendChild(nb); return; }
      if (na.nodeType === 3 && nb.nodeType === 3) { if (na.data !== nb.data) na.data = nb.data; return; }
      if (na.nodeType !== 1 || nb.nodeType !== 1 || keyOf(na) !== keyOf(nb)) { cur.replaceChild(nb, na); return; }
      if (PLAIN(na.outerHTML) === PLAIN(nb.outerHTML)) return;                     // identical: leave it alone
      if (na.tagName === 'IMG' || na.tagName === 'INPUT' || na.tagName === 'SELECT' || na.tagName === 'TEXTAREA' || na.namespaceURI.includes('svg')) { cur.replaceChild(nb, na); return; }
      sync(na, nb); walk(na, nb);
    });
    for (let i = A.length - 1; i >= B.length; i--) cur.removeChild(A[i]);
  };
  if (!root.firstElementChild || root.firstElementChild.className !== next.firstElementChild?.className) { root.innerHTML = html; return; }
  walk(root, next);
}
let animatePage = true, lastNavKey = '';
const shownMedia = new Set();   // image URLs that have already faded in once
function render() {
  // The splash is already mounted during cloud startup. Keeping this guard
  // here prevents any event/poll-triggered render from flashing Food before
  // the configured first section has been loaded.
  if (PORTAL === 'student' && !studentBootReady) return;
  const navNow = `${state.page}:${state.section}:${state.role}`; animatePage = navNow !== lastNavKey; lastNavKey = navNow;
  const hadFindId = ['find-q', 'adm-q'].includes(document.activeElement?.id) ? document.activeElement.id : null, hadFind = hadFindId ? document.activeElement.selectionStart : null;
  morphInto(app, `<div class="app-shell role-${state.role}">${sidebar()}<div class="shell-main">${header()}${developmentNotice()}<main class="page${animatePage ? ' enter' : ''}" id="page">${pageContent()}</main></div>${tabbar()}</div>`);
  applyFind(); applyAdminFind();
  if (hadFind != null) { const f = document.getElementById(hadFindId); if (f) { f.focus({ preventScroll: true }); try { f.setSelectionRange(hadFind, hadFind); } catch { /* ignore */ } } }
  document.querySelectorAll('img[data-media]').forEach(img => {
    const frame = img.parentElement;
    // A picture already shown once is drawn at full opacity straight away: re-renders (section switch, 2-second refresh) must never replay its fade-in.
    if (shownMedia.has(img.getAttribute('src')) || (img.complete && img.naturalWidth)) { shownMedia.add(img.getAttribute('src')); img.classList.add('media-ready', 'media-instant'); }
    else frame?.classList.add('media-loading');
    const ready = () => { shownMedia.add(img.getAttribute('src')); frame?.classList.remove('media-loading'); img.classList.add('media-ready'); };
    img.addEventListener('load', ready, { once: true });
    img.addEventListener('error', () => {
      const fallback = img.src.replace(/\.jpg(?=$|[?#])/i, '.png');
      if (!img.dataset.pngFallback && fallback !== img.src) {
        img.dataset.pngFallback = '1';
        img.src = fallback;
        return;
      }
      // never leave a broken image: swap in the matching illustration
      const it = findMenuItem(img.closest('[data-id]')?.dataset.id) || { name: img.alt, section: state.section };
      frame?.classList.remove('media-loading');
      img.replaceWith(Object.assign(document.createElement('span'), { className: `illus illus-${illusFor(it)}`, innerHTML: ILLUS[illusFor(it)] }));
    });
    if (img.complete) img.naturalWidth ? ready() : img.dispatchEvent(new Event('error'));
  });
  const activeChip = document.querySelector('.chips .active');
  const navKey = `${state.page}:${state.section}`, moveNav = navKey !== lastMobileNavKey;
  lastMobileNavKey = navKey;
  if (activeChip && moveNav) requestAnimationFrame(() => {
    const strip = activeChip.parentElement;
    strip.scrollTo({ left: Math.max(0, activeChip.offsetLeft - (strip.clientWidth - activeChip.offsetWidth) / 2), behavior: 'smooth' });
  });
}
let lastMobileNavKey = '';
function renderNavigation() { render(); }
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
function addressModal(returnTo = '') {
  state.addressReturn = returnTo;
  openModal(`${modalHead(returnTo ? 'Where shall we bring it?' : 'Delivery details')}<form id="address-form" class="form-grid">${fields(state.profile)}<div class="field full-width"><button class="primary-btn full" type="submit">${returnTo ? 'Save & continue' : 'Save details'}</button></div></form>`, 'checkout');
}
function storeBuyModal(p) {
  if (!profileComplete(state.profile)) { addressModal(''); showToast('Add your delivery details, then tap the offer again'); return; }
  const pr = state.profile;
  openModal(`${modalHead('Confirm your purchase')}<div class="form-grid store-buy">
  <div class="store-buy-item full-width"><div class="promo-art">${promoArt(p)}</div><div><strong>${esc(p.title)}</strong>${p.desc ? `<span class="muted small">${esc(p.desc)}</span>` : ''}<div class="promo-price"><span>${money(p.price)}</span>${p.regular != null && p.regular !== p.price ? `<s>${money(p.regular)}</s>` : ''}</div></div></div>
  <div class="deliver-card full-width"><span class="dc-ico">${ico('pin')}</span><div><small>Delivering to</small><b>${esc(pr.name)}</b><span>Block ${esc(pr.block)} · Room ${esc(pr.room)}</span><span>+91 ${esc(pr.phone)}</span></div><button type="button" class="link-btn" data-action="change-address" data-back="store:${esc(p.id)}">Change</button></div>
  <p class="audience-note full-width">${ico('gift')} Store offers don’t use the game or any discount. Your order goes straight to the admin, who delivers it and checks the OTP you’ll see in My orders.</p>
  <div class="field full-width"><button class="primary-btn full" data-action="store-confirm" data-id="${esc(p.id)}">Confirm &amp; buy · ${money(p.price)}</button><button type="button" class="secondary-btn full" data-action="close-modal">Cancel</button></div></div>`, 'checkout');
}
/** The basket shown inside the checkout sheet: change quantities, remove items and see the total before confirming. */
function coCartHtml() {
  const veg = state.section === 'maggie' && document.querySelector('#checkout-form [name=maggieVegetables]')?.checked;
  const lines = cartEntries(), base = subtotal(), extra = veg ? 10 * cartCount() : 0;
  return `<div class="co-lines">${lines.map(({ item, qty }) => `<div class="co-line"><div class="co-name"><strong>${esc(item.name)}</strong><small>${money(item.price)} each</small></div>
    <div class="qty-control" role="group" aria-label="${esc(item.name)} quantity"><button type="button" data-action="co-qty" data-id="${esc(item.id)}" data-delta="-1" aria-label="${qty <= 1 ? 'Remove' : 'One less'}">${ico('minus')}</button><span>${qty}</span><button type="button" data-action="co-qty" data-id="${esc(item.id)}" data-delta="1" aria-label="One more" ${qty >= maxQty(item) ? 'disabled' : ''}>${ico('plus')}</button></div>
    <b class="co-sum">${money(item.price * qty)}</b><button type="button" class="icon-btn danger" data-action="co-remove" data-id="${esc(item.id)}" aria-label="Remove ${esc(item.name)}">${ico('trash')}</button></div>`).join('')}</div>
  <div class="summary-line"><span>Items (${cartCount()})</span><strong>${money(base)}</strong></div>
  ${extra ? `<div class="summary-line"><span>Vegetables</span><strong>${money(extra)}</strong></div>` : ''}
  <div class="summary-line total"><span>Basket total</span><strong>${money(base + extra)}</strong></div>
  <small class="muted">Any game discount is applied after you confirm.</small>`;
}
function paintCheckoutCart() {
  const box = document.getElementById('co-cart'); if (!box) return;
  if (!cartCount()) { closeModal(); render(); showToast('Your basket is empty'); return; }
  box.innerHTML = coCartHtml();
  const go = document.querySelector('[data-action=cart-continue]'); if (go) go.textContent = `Continue · ${money(subtotal())}`;
  const pv = document.querySelector('#maggie-price-preview');
  if (pv) { pv.dataset.with = subtotal() + 10 * cartCount(); pv.dataset.without = subtotal(); pv.textContent = money(document.querySelector('#checkout-form [name=maggieVegetables]')?.checked ? pv.dataset.with : pv.dataset.without); }
}
/** Step 1 after choosing items: review the cart, change quantities or remove items, then continue to the booking details. */
function cartModal() {
  if (!cartCount()) { showToast('Your cart is empty'); return; }
  openModal(`${modalHead('Your cart')}<div class="co-cart full-width"><div id="co-cart">${coCartHtml()}</div><button type="button" class="link-btn" data-action="close-modal">+ Add more items</button></div>
  <div class="field full-width"><button class="primary-btn full" data-action="cart-continue">Continue · ${money(subtotal())}</button></div>`, state.section === 'juices' ? 'juice-checkout' : 'checkout');
}
function checkoutModal() {
  if (!profileComplete(state.profile)) { addressModal('checkout'); return; }   // normally never: onboarding collects this once
  if (!state.checkoutKey) state.checkoutKey = uid();   // one key per order attempt => submit can never create two orders
  const p = state.profile;
  const playLabel = !state.gameConfig.enabled ? 'Game temporarily unavailable' : 'Continue to booking confirmation';
  const maggieTotals = state.section === 'maggie' ? { withVeg: subtotal() + 10 * cartCount(), withoutVeg: subtotal() } : null;
  openModal(`${modalHead('Almost there')}<form id="checkout-form" class="form-grid">
  <div class="co-cart full-width"><h4>Your basket</h4><div id="co-cart">${coCartHtml()}</div><button type="button" class="link-btn" data-action="close-modal">+ Add more items</button></div>
  <div class="deliver-card full-width"><span class="dc-ico">${ico('pin')}</span><div><small>Delivering to</small><b>${esc(p.name)}</b><span>Block ${esc(p.block)} · Room ${esc(p.room)}</span><span>+91 ${esc(p.phone)}</span></div><button type="button" class="link-btn" data-action="change-address">Change</button></div>
  ${checkoutExtras(false, maggieTotals)}<p class="audience-note full-width">${ico('pin')} Available only for BS-13 residents.</p>
  <div class="field full-width"><button class="primary-btn full" type="submit">${playLabel}</button></div></form>`, state.section === 'juices' ? 'juice-checkout' : 'checkout');
}
function readCheckout() {
  const form = Object.fromEntries(new FormData(document.querySelector('#checkout-form')).entries());
  const err = validateDetails(state.profile); if (err) { closeModal(); addressModal('checkout'); showToast(err); return null; }
  const d = { ...state.profile, maggieVegetables: false, orderNote: String(form.orderNote || '').trim().slice(0, 60) };
  d.floor = String(floorOf(d.room)); state.checkout = d; persist(); return d;
}
const checkoutSubtotal = () => subtotal();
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
/** While a game is on screen: no pull-to-refresh, no F5 / Ctrl+R, and the browser asks before a reload or close. */
function lockRefresh() {
  document.documentElement.classList.add('in-game');
  const beforeUnload = e => { e.preventDefault(); e.returnValue = ''; };
  const keys = e => { if (e.key === 'F5' || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'r')) { e.preventDefault(); e.stopPropagation(); } };
  const touch = e => { if (e.touches.length > 1 || e.cancelable) e.preventDefault(); };
  window.addEventListener('beforeunload', beforeUnload); window.addEventListener('keydown', keys, true); document.addEventListener('touchmove', touch, { passive: false });
  return () => { document.documentElement.classList.remove('in-game'); window.removeEventListener('beforeunload', beforeUnload); window.removeEventListener('keydown', keys, true); document.removeEventListener('touchmove', touch); };
}
async function launchGame() {
  if (!state.gameConfig.enabled) { showToast('The game is temporarily unavailable.'); confirmOrderAutomatically(); return; }
  closeModal(); state.cloudGame = null;
  if (CLOUD) { try { const challenge = await cloud.startGame(state.section); state.challengeId = challenge.id; state.challengeMinDiscount = Number(challenge.min_discount); state.challengeMaxDiscount = Number(challenge.max_discount); state.gamePlayed = true; state.gameConfig = { ...state.gameConfig, minDiscount: challenge.min_discount, maxDiscount: challenge.max_discount, targetSpeed: challenge.target_speed }; } catch (e) { showToast(e.message); if (/already used/i.test(e.message)) state.gamePlayed = true; confirmOrderAutomatically(); return; } } else { try { issueChallenge(); } catch (e) { showToast(e.message); confirmOrderAutomatically(); return; } }
  const layer = document.createElement('div'); layer.className = 'game-screen';
  layer.innerHTML = `<div class="game-frame"><div class="game-stage"></div><button class="game-back" aria-label="Exit game">${ico('back')}</button></div>`;
  document.body.append(layer);
  const unlock = lockRefresh();
  const frame = layer.querySelector('.game-frame');
  const leave = () => { unlock(); game.destroy(); layer.remove(); };
  const game = mountGame(layer.querySelector('.game-stage'), async result => {
    let earned;
    if (CLOUD) { try { const r = await cloud.submitGame(state.challengeId, result); state.cloudGame = r.hit == null ? null : { hit: r.hit, bullseye: r.bullseye, accuracy: r.accuracy, arrows: r.arrows, ringScores: result.ringScores, arrowRewards: (r.arrow_rewards || []).map(Number), discount: Number(r.reward_amount), minDiscount: state.challengeMinDiscount ?? state.gameConfig.minDiscount, maxDiscount: state.challengeMaxDiscount ?? state.gameConfig.maxDiscount }; } catch { state.cloudGame = null; } earned = discountNow(); }
    else earned = submitGameResult(state.challengeId, result);
    frame.querySelector('.game-back').remove();
    const rTitle = result.hit ? 'Smashed it! 🔨' : 'The roach got away 😂';
    frame.insertAdjacentHTML('beforeend', `<div class="game-result"><div><p class="r-title">${rTitle}</p><p class="r-sub">${result.hit ? 'Your reward is added to your order.' : 'No chances left. Better luck next time!'}</p><button class="primary-btn full" id="apply-reward">Continue</button></div></div>`);
    frame.querySelector('#apply-reward').addEventListener('click', () => { leave(); confirmOrderAutomatically(); });
  }, { targetSpeed: state.gameConfig.targetSpeed });
  layer.querySelector('.game-back').addEventListener('click', () => { leave(); state.challengeId = null; state.cloudGame = null; confirmOrderAutomatically(); });
}
function launchTrialGame() {
  const config = { ...state.gameConfig };
  const layer = document.createElement('div'); layer.className = 'game-screen';
  layer.innerHTML = `<div class="game-frame"><div class="game-stage"></div><button class="game-back" aria-label="Exit trial game">${ico('back')}</button></div>`;
  document.body.append(layer);
  const unlock = lockRefresh();
  const frame = layer.querySelector('.game-frame');
  const leave = () => { unlock(); game.destroy(); layer.remove(); };
  const game = mountGame(layer.querySelector('.game-stage'), result => {
    frame.querySelector('.game-back').remove();
    frame.insertAdjacentHTML('beforeend', `<div class="game-result"><div><p class="r-title">Trial complete</p><p class="r-sub">${result.hit ? `Roach smashed on try ${result.shots}` : 'The roach escaped'} · No student reward was saved</p><button class="primary-btn full" id="finish-trial">Finish trial</button></div></div>`);
    frame.querySelector('#finish-trial').addEventListener('click', leave);
  }, { targetSpeed: config.targetSpeed });
  layer.querySelector('.game-back').addEventListener('click', leave);
}
function reviewModal() {
  const total = checkoutSubtotal(), discount = discountNow();
  const actionLabel = 'Confirm reservation';
  openModal(`${modalHead(state.section === 'juices' ? 'Your fresh order' : 'Your reservation')}<div class="review-lines">${cartEntries().map(({ item, qty }) => `<div class="cart-row"><strong>${qty} × ${esc(item.name)}</strong><b>${money(qty * item.price)}</b></div>`).join('')}</div>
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
function orderError(btn, msg) {   // shown inside the sheet (a toast alone vanishes in 2 seconds)
  btn.disabled = false;
  let box = document.querySelector('.order-error');
  if (!box) { box = document.createElement('p'); box.className = 'order-error'; box.setAttribute('role', 'alert'); btn.before(box); }
  box.textContent = msg; showToast(msg, 6000);
}
async function submitOrder(btn) {
  if (state.placing) return;
  state.placing = true; btn.disabled = true; btn.textContent = 'Reserving…'; document.querySelector('.order-error')?.remove();
  if (CLOUD) {   // the server recomputes prices, stock, shift and discount; a retry with the same key returns the same order
    const label = btn.dataset.label;
    try {
      if (!state.checkoutKey) state.checkoutKey = crypto.randomUUID();
      const slow = new Promise((_, no) => setTimeout(() => no(new Error('This is taking too long. Check your connection and tap Confirm again — you will not be charged twice.')), 25000));
      await Promise.race([cloud.placeOrder({ key: state.checkoutKey, items: cartEntries().map(({ item, qty }) => ({ id: item.id, qty })), customer: { ...state.checkout, maggie_vegetables: false }, challengeId: state.challengeId || null }), slow]);
    } catch (e) { state.placing = false; btn.textContent = label; orderError(btn, e.message || 'Could not place the order. Please try again.'); return; }
    // The order exists now. Whatever happens while refreshing the screen must not look like a failed order.
    state.cart = {}; state.challengeId = null; state.cloudGame = null; state.pendingGameReward = null; state.challengeMinDiscount = null; state.challengeMaxDiscount = null; state.checkoutKey = null; state.profile = { ...state.profile, ...state.checkout }; persist();
    try { lastSig = await cloud.refreshData(); } catch { /* the 2-second poll will catch up */ }
    state.placing = false; closeModal(); state.page = 'orders'; render(); celebrate();
    return;
  }
  const r = placeOrder({ key: state.checkoutKey, customer: { ...state.checkout }, challengeId: state.challengeId || state.pendingGameReward?.id });
  state.placing = false;
  if (!r.ok) { btn.disabled = false; showToast(r.error); closeModal(); render(); return; }
  closeModal(); state.role = 'student'; state.page = 'orders'; render(); if (r.duplicate) showToast('Already reserved'); else celebrate();
}

function celebrate() {
  document.querySelector('.celebrate')?.remove();
  const el = document.createElement('div'); el.className = 'celebrate'; el.setAttribute('role', 'status');
  el.innerHTML = `<div class="confetti" aria-hidden="true">${Array.from({ length: 28 }, (_, i) => `<i style="--x:${(i * 37) % 100}%;--d:${(i % 7) * 0.08}s;--c:${i % 4};--r:${(i * 53) % 360}deg"></i>`).join('')}</div><div class="celebrate-card"><span class="tick">${ico('check')}</span><h2>Order placed!</h2><p>The kitchen has your order. Track it live below.</p></div>`;
  el.addEventListener('click', () => el.remove()); document.body.append(el); setTimeout(() => el.remove(), 2600);
}
/* ---------------- events ---------------- */
/** After switching sections, put the tab the person tapped back at the same spot on screen (page heights above it can differ a little). */
/** Swap the page like a cross-fade of the old and new picture (browser view transition), so there is never an empty or half-drawn frame. */
function smoothSwap(change) { change(); }   // the page is patched in place (see morphInto), so an instant swap is the smoothest thing — no full-page snapshots to blink or lag
function holdSpot(y, top0, selector) {
  const fix = () => {
    window.scrollTo({ top: y, left: 0, behavior: 'instant' });   // the page has smooth scrolling on, which would glide (and look like blinking)
    const el = [...document.querySelectorAll(selector)].filter(e => e.getBoundingClientRect().height > 0).sort((p, q) => Math.abs(p.getBoundingClientRect().top - top0) - Math.abs(q.getBoundingClientRect().top - top0))[0];
    if (el) window.scrollBy({ top: el.getBoundingClientRect().top - top0, left: 0, behavior: 'instant' });
  };
  document.body.classList.add('keep-spot'); setTimeout(() => document.body.classList.remove('keep-spot'), 600);
  fix(); requestAnimationFrame(fix);
}
function keepScrollRender() {
  const scrollY = window.scrollY, selectedFilter = document.querySelector('.juice-filter.active')?.dataset.filter || juiceFilter;
  juiceFilter = selectedFilter; render();
  requestAnimationFrame(() => { window.scrollTo(0, scrollY); filterJuiceCatalog(selectedFilter); });
}
/** A customization can never be ordered more times than there are Maggie bowls in the basket. */
function clampAddons() {
  const bowls = Object.entries(state.cart).reduce((n, [id, q]) => { const it = findMenuItem(id); return n + (it && it.section === 'maggie' && !isAddon(it) ? q : 0); }, 0);
  const cart = { ...state.cart };
  for (const id of Object.keys(cart)) { const it = findMenuItem(id); if (it && isAddon(it) && cart[id] > bowls) { if (bowls) cart[id] = bowls; else delete cart[id]; } }
  state.cart = cart;
}
function changeQty(id, d) {
  const item = findMenuItem(id); if (!item) return;
  snapPicked();
  const next = Math.min(maxQty(item), Math.max(0, (state.cart[id] || 0) + d));
  if (next) state.cart = { ...state.cart, [id]: next }; else { const cart = { ...state.cart }; delete cart[id]; state.cart = cart; }
  clampAddons(); persist();
  if (state.section === 'juices' || state.section === 'maggie') keepScrollRender();
  else refreshCart();
}
/** Runs a server action, then reloads data and redraws. Errors are shown and the screen is re-synced from the server. */
/** Turns raw network / database errors into something a person can act on. */
function friendlyError(e) {
  const m = String(e?.message || e || '');
  if (/failed to fetch|networkerror|load failed|network request/i.test(m) || navigator.onLine === false) return 'Can’t reach the server. Check your connection and try again.';
  if (/jwt|token.*expired|not authenticated|invalid login/i.test(m)) return 'Your session expired. Please sign in again.';
  if (/row-level security|permission denied|not allowed/i.test(m)) return 'You don’t have permission to do that.';
  if (/duplicate key|already exists/i.test(m)) return 'That already exists.';
  return m || 'Something went wrong. Please try again.';
}
async function run(fn, okMsg) {
  const scrollY = window.scrollY;
  try { const result = await fn(); lastSig = await cloud.refreshData(); render(); requestAnimationFrame(() => window.scrollTo({ top: scrollY, left: 0, behavior: 'auto' })); if (okMsg) showToast(typeof okMsg === 'function' ? okMsg(result) : okMsg); }
  catch (e) { showToast(friendlyError(e)); try { lastSig = await cloud.refreshData(); } catch {} render(); requestAnimationFrame(() => window.scrollTo({ top: scrollY, left: 0, behavior: 'auto' })); }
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
document.addEventListener('input', e => { onFindInput(e); if (e.target.id === 'adm-q') { admFind.q = e.target.value; applyAdminFind(); } });
initNetBanner();
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-action]'); if (!b) return;
  const id = b.dataset.id;
  if (['maggie-add', 'juice-add', 'qty', 'co-qty', 'checkout', 'cart-continue', 'place-order', 'fav'].includes(b.dataset.action)) tap();
  if (['maggie-add', 'juice-add'].includes(b.dataset.action)) flyToCart(b);
  switch (b.dataset.action) {
    case 'fav': { const on = toggleFav(id); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); const sp = b.querySelector('span'); if (sp) sp.textContent = on ? '♥' : '♡'; const card = b.closest('.dish'); if (card) card.dataset.fav = on ? '1' : '0'; applyFind(); break; }
    case 'find-chip': onFindChip(b); break;
    case 'adm-sec': admFind.sec = b.dataset.sec; document.querySelectorAll('[data-action=adm-sec]').forEach(x => x.classList.toggle('active', x === b)); applyAdminFind(); break;
    case 'export-report': {
      const ist = t => new Date(t + 19800000).toISOString().slice(0, 10), today = ist(Date.now());
      const mine = state.orders.filter(o => o.createdAt && ist(o.createdAt) === today);
      if (!mine.length) { showToast('No orders yet today'); break; }
      const when = t => new Date(t + 19800000).toISOString().slice(11, 16);
      const rows = [['Order', 'Time (IST)', 'Section', 'Block', 'Room', 'Items', 'Subtotal', 'Discount', 'Total', 'Status']];
      for (const o of mine) rows.push([o.id, when(o.createdAt), sectionName(o.section || 'rice'), o.customer?.block || '', o.customer?.room || '', (o.items || []).map(i => `${i.name} x${i.qty}`).join('; '), o.subtotal ?? '', o.discount ?? '', o.total ?? '', o.status]);
      const done = mine.filter(o => o.status === 'Delivered');
      rows.push([], ['Orders', mine.length], ['Delivered', done.length], ['Delivered revenue', done.reduce((a, o) => a + (Number(o.total) || 0), 0)]);
      downloadCsv(`yomato-report-${today}.csv`, rows); showToast('Report downloaded'); break;
    }
    case 'nav': {
      const page = b.dataset.page, prevPage = state.page;
      state.business = 'food';
      const nextSection = ({ menu: 'rice', maggie: 'maggie', juices: 'juices', bakery: 'bakery', 'food-menu': 'rice', 'maggie-menu': 'maggie', 'juice-menu': 'juices' }[page] || state.section);
      state.section = nextSection;
       state.page = page; if (MODE === 'staff') try { localStorage.setItem('yomato.staffPage', page); } catch { /* ignore */ }
       state.query = '';
       const sameSpot = ['menu', 'maggie', 'juices', 'bakery', 'food-menu', 'maggie-menu', 'juice-menu'].includes(page) && ['menu', 'maggie', 'juices', 'bakery', 'food-menu', 'maggie-menu', 'juice-menu'].includes(b.dataset.from || prevPage);   // switching between sections keeps the reading position
       const keepY = window.scrollY, top0 = b.getBoundingClientRect().top; if (sameSpot) document.body.classList.add('keep-spot');
       if (sameSpot) smoothSwap(() => { renderNavigation(); holdSpot(keepY, top0, `[data-action=nav][data-page="${CSS.escape(page)}"]`); });
       else if (page !== prevPage) { document.body.classList.add('keep-spot'); setTimeout(() => document.body.classList.remove('keep-spot'), 600); smoothSwap(() => { window.scrollTo({ top: 0, left: 0, behavior: 'instant' }); renderNavigation(); }); }   // other pages: one soft cross-fade, no second entrance animation
       else renderNavigation();
       if (page === 'reviews' && CLOUD) cloud.refreshData().then(() => render()).catch(() => {});
      if (CLOUD) {
        const requestedSection = state.section;
         cloud.refreshData().then(sig => { if (state.section === requestedSection) lastSig = sig; }).catch(() => {});
      }
      break;
    }
    case 'section-select': {
       state.section = b.dataset.section; { const y = window.scrollY, top0 = b.getBoundingClientRect().top; document.body.classList.add('keep-spot'); smoothSwap(() => { renderNavigation(); holdSpot(y, top0, `[data-action=section-select][data-section="${CSS.escape(b.dataset.section)}"]`); }); }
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
      if (!CLOUD) {
        const gone = state.orders.filter(o => (o.section || 'rice') === section && o.status === 'Delivered'), x = sumSplits(gone);   // earnings outlive the cleared records
        if (gone.length) { const row = state.profitTotals.find(r => r.section === section) || (state.profitTotals.push({ section, delivered_orders: 0, admin_share: 0, delivery_fee: 0, rider_share: 0, game_discount: 0 }), state.profitTotals.at(-1)); row.delivered_orders += x.orders; row.admin_share += x.admin; row.delivery_fee += x.delivery; row.rider_share += x.rider; row.game_discount += x.game; }
        state.orders.filter(o => (o.section || 'rice') === section && o.review).forEach(o => state.reviewStore.push({ id: uid(), rating: o.review.rating, text: o.review.improvement || '', items: o.items.map(i => i.name).join(', '), createdAt: o.review.createdAt || new Date(o.createdAt).toISOString(), admin: false }));   // reviews outlive the order records
        state.orders = state.orders.filter(o => (o.section || 'rice') !== section); persist(); render(); showToast(`${label} order records cleared`); break; }
      await run(() => cloud.clearSectionOrders(section), `${label} order records cleared`);
      break;
    }
    case 'enable-notifications': if (typeof Notification !== 'undefined') {
      if (Notification.permission === 'denied') { showToast('Notifications are blocked. Open this site’s browser/app settings and allow notifications.'); break; }
      Notification.requestPermission().then(p => { showToast(p === 'granted' ? `Notifications enabled for ${sectionName(state.section)}` : 'Notifications remain off'); render(); });
    } break;
    case 'section-move': {
      const section = b.dataset.section || state.section;
      const list = orderedSections(), i = list.findIndex(x => x.section === section);
      if (i < 0 || list.length < 2) break;
      const j = (i + (b.dataset.direction === 'up' ? -1 : 1) + list.length) % list.length;   // past either end it wraps round
      // Move exactly one step and renumber 1..n, so ties or gaps in the saved positions can never freeze a section.
      const next = list.map(x => ({ ...x })); next.splice(j, 0, next.splice(i, 1)[0]); next.forEach((x, k) => { x.position = k + 1; });
      state.sections = next; state.sectionsHold = Date.now() + 8000;   // the 2-second refresh must not undo the move while it saves
      render();
      if (CLOUD) {
        cloud.saveSections(next.map(x => ({ ...x }))).then(() => { state.sectionsHold = 0; showToast('Section order saved'); return cloud.refreshData(); })
          .then(sig => { if (sig) { lastSig = sig; render(); } }).catch(e => { state.sectionsHold = 0; showToast(e.message || 'Could not save section order'); });
      } else { persist(); showToast('Section order saved'); }
      break;
    }
    case 'edit-address': closeModal(); addressModal(); break;
    case 'change-address': closeModal(); addressModal(b.dataset.back || 'checkout'); break;
    case 'toggle-pw': { const i = b.closest('.pw-wrap')?.querySelector('input'); if (i) { const show = i.type === 'password'; i.type = show ? 'text' : 'password'; b.textContent = show ? 'Hide' : 'Show'; } break; }
    case 'install-help': openModal(`${modalHead('Phone blocking the install?')}<div class="help-steps">
      <p class="muted small">Yomato is a new app that isn’t on the Play Store yet, so Samsung and Google show a warning. It is safe to continue — follow these steps.</p>
      <ol><li><b>Download</b> the APK. If Chrome says “this type of file can harm your device”, tap <b>OK</b>.</li>
      <li>If it says <b>“unknown apps” not allowed</b>: tap <b>Settings</b> → switch on <b>Allow from this source</b> → go back and tap Install.</li>
      <li>If <b>Play Protect</b> says “App blocked” or “Unsafe app”: tap <b>More details</b> → <b>Install anyway</b>.</li>
      <li>On <b>Samsung</b> with no “Install anyway” button: open <b>Settings → Security and privacy → Auto Blocker</b> and switch it <b>off</b>, install Yomato, then switch it back on.</li>
      <li>Updating an older Yomato that won’t install? <b>Uninstall</b> the old app first.</li></ol>
      <p class="help-alt"><b>Still stuck?</b> Use Chrome’s menu (⋮) → <b>Add to Home screen</b>. You get the same Yomato on your home screen without installing an APK.</p></div>`); break;
    case 'update-app': {
      if (upd.busy) break;   // the card is redrawn by every refresh: a second tap must never start a second download
      upd.busy = true; upd.pct = -1; upd.msg = ''; paintUpdate();
      installUpdate(p => { upd.pct = p; paintUpdate(); })
        .then(r => { if (r === 'busy') return; upd.busy = false; upd.msg = r === 'permission' ? 'Allow installs for Yomato in the screen that opened, then tap Update again' : 'Tap Install in the box that appears'; paintUpdate(); })
        .catch(e => { upd.busy = false; upd.msg = /already downloading/i.test(e?.message || '') ? '' : 'Update failed: ' + (e?.message || 'check your connection'); if (!upd.msg) upd.busy = true; paintUpdate(); });
      break;
    }
    case 'get-apk': if (!apkReady) { e.preventDefault(); showToast('The Android app is being prepared — please try again shortly.'); } break;
    case 'dismiss-apk': try { sessionStorage.setItem('yomato.apk.dismissed', '1'); } catch {} document.querySelectorAll('.apk-slot').forEach(x => { x.innerHTML = ''; }); break;
    case 'toggle-game': {
      if (PORTAL_ROLE !== 'admin') break;
      const next = { ...state.gameConfig, enabled: !state.gameConfig.enabled };
      if (CLOUD) await run(() => cloud.saveGameConfig(next), next.enabled ? 'Game shown to students' : 'Game hidden from students');
      else { state.gameConfig = next; persist(); render(); showToast(next.enabled ? 'Game shown to students' : 'Game hidden from students'); }
      break;
    }
    case 'maggie-add': {
      const item = state.menu.find(x => x.id === id && x.section === 'maggie' && x.available && x.stock !== 0);
      if (!item) { showToast('This Maggie is no longer available'); break; }
      const on = addonsOnMenu().filter(a => addonOn(a.id));   // the extras currently ticked, whether or not a bowl is already in the basket
      const cart = { ...state.cart, [item.id]: Math.min(maxQty(item), (state.cart[item.id] || 0) + 1) };
      for (const a of on) cart[a.id] = Math.min(maxQty(a), (cart[a.id] || 0) + 1);
      state.cart = cart; clampAddons(); persist(); keepScrollRender(); showToast(on.length ? `${item.name} with extras added` : `${item.name} added to basket`); break;
    }
    case 'addon-toggle': {
      const a = findMenuItem(id); if (!a) break;
      const bowls = maggieBowls();
      if (bowls) {   // a bowl is already in the basket: the tick applies to every bowl, and un-ticking removes the extra
        const cart = { ...state.cart }; if ((cart[id] || 0) > 0) delete cart[id]; else cart[id] = Math.min(maxQty(a), bowls);
        state.cart = cart; persist(); snapPicked();
      } else if (pickedAddons.has(id)) pickedAddons.delete(id); else pickedAddons.add(id);
      keepScrollRender(); break;
    }
    case 'reorder': {
      const o = state.orders.find(x => x.id === id); if (!o) break;
      const section = o.section || 'rice', cart = {};
      for (const i of o.items) { const m = findMenuItem(i.id); if (m && m.available && m.stock !== 0) cart[m.id] = Math.min(i.qty, maxQty(m)); }
      if (!Object.keys(cart).length) { showToast('Those items aren’t available right now'); break; }
      state.section = section; state.cart = section === 'rice' ? { [Object.keys(cart)[0]]: Object.values(cart)[0] } : cart; persist();
      state.page = { rice: 'menu', maggie: 'maggie', juices: 'juices' }[section] || 'menu'; window.scrollTo({ top: 0 }); render();
      showToast(Object.keys(cart).length < o.items.length ? 'Added what’s available today' : 'Your usual is in the basket'); break;
    }
    case 'student-orders-filter': state.ordersTab = b.dataset.filter; render(); break;
    case 'rate-order': if (state.role === 'student') { if (state.reviewsOn === false) { showToast('Reviews are switched off right now'); break; } foodRatingModal(id); } break;
    case 'qty': changeQty(id, Number(b.dataset.delta)); break;
    case 'co-qty': changeQty(id, Number(b.dataset.delta)); paintCheckoutCart(); break;
    case 'co-remove': { snapPicked(); const rest = { ...state.cart }; delete rest[id]; state.cart = rest; clampAddons(); persist(); if (state.section === 'juices' || state.section === 'maggie') keepScrollRender(); else refreshCart(); paintCheckoutCart(); break; }
    case 'close-modal': closeModal(); break;
    case 'store-confirm': {
      const p = state.promos.find(x => x.id === id); if (!p || state.placing) break;
      state.placing = true; b.disabled = true; b.textContent = 'Placing order…'; document.querySelector('.order-error')?.remove();
      try {
        if (!state.storeKey) state.storeKey = uid();
        if (CLOUD) { await cloud.placeStoreOrder(state.storeKey, p.id, state.profile); try { lastSig = await cloud.refreshData(); } catch { /* poll catches up */ } }
        else {
          const otp = String(1000 + Math.floor(Math.random() * 9000));
          state.orders.unshift({ id: 'ST-' + String(Date.now()).slice(-6), key: state.storeKey, business: 'food', section: 'store', shift: null, createdAt: Date.now(), customer: { ...state.profile, floor: String(floorOf(state.profile.room)) }, items: [{ id: null, name: p.title, qty: 1, price: p.price }], note: '', subtotal: p.price, discount: 0, total: p.price, status: 'Placed', agent: 'Unassigned', deliveryOtp: otp });
          persist();
        }
        state.storeKey = null; state.placing = false; closeModal(); state.page = 'orders'; render(); celebrate();
      } catch (e) { state.placing = false; b.disabled = false; b.textContent = 'Confirm & buy'; orderError(b, e.message || 'Could not place the order. Please try again.'); }
      break;
    }
    case 'juice-add': {
      const item = state.menu.find(x => x.id === id && (x.section || 'rice') === 'juices' && x.available && x.stock !== 0);
      if (!item) { showToast('This item is no longer available'); break; }
      state.section = 'juices'; const juiceCart = Object.fromEntries(Object.entries(state.cart).filter(([cartId]) => findMenuItem(cartId)?.section === 'juices')); const next = Math.min(maxQty(item), (juiceCart[item.id] || 0) + 1); state.cart = { ...juiceCart, [item.id]: next }; persist(); const scrollY = window.scrollY; keepScrollRender(); showToast(`${item.name} added to basket`); break;
    }
    case 'juice-select': {
      const item = state.menu.find(x => x.id === id && (x.section || 'rice') === 'juices' && x.available && x.stock !== 0);
      if (!item) break;
      state.section = 'juices'; const cart = Object.fromEntries(Object.entries(state.cart).filter(([cartId]) => findMenuItem(cartId)?.section === 'juices'));
      if (cart[id]) delete cart[id]; else cart[id] = 1;
      state.cart = cart; persist(); render(); break;
    }
    case 'checkout': closeModal(); cartModal(); break;
    case 'xmas-offers': document.querySelector('.promo-strip')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); break;
    case 'cart-continue': closeModal(); checkoutModal(); break;
    case 'booking-warning-yes': closeModal(); state.bookingConfirmed = true; gameChoiceModal(); break;
    case 'play-game-yes': closeModal(); launchGame(); break;
    case 'play-game-no': closeModal(); confirmOrderAutomatically(); break;
    case 'juice-filter': juiceFilter = b.dataset.filter; document.querySelectorAll('.juice-filter').forEach(x => x.classList.toggle('active', x === b)); filterJuiceCatalog(juiceFilter); break;
    case 'confirm-booking-warning': closeModal(); bookingWarningModal(); break;
    case 'back-to-checkout': closeModal(); checkoutModal(); break;
    case 'place-order': submitOrder(b); break;
    case 'trial-game': if (PORTAL_ROLE === 'admin') launchTrialGame(); break;
    case 'replay-all-students': if (PORTAL_ROLE === 'admin') { if (CLOUD) run(() => cloud.grantGameReplayAll(), count => count ? `Another chance granted to ${count} student${count === 1 ? '' : 's'}` : 'No played students need another chance'); else showToast('Student game access requires the connected portal.'); } break;
    case 'speed-preset': { const input = document.querySelector('#game-form [name=targetSpeed]'); if (input) { input.value = b.dataset.value; document.querySelectorAll('.speed-presets .chip').forEach(c => c.classList.toggle('active', c === b)); } break; }
    case 'item-move': case 'item-pin': {
      const list = activeMenu(), i = list.findIndex(x => x.id === id); if (i < 0) break;
      const to = b.dataset.action === 'item-pin' ? 0 : i + (b.dataset.dir === 'up' ? -1 : 1);
      if (to < 0 || to >= list.length || to === i) break;
      const next = [...list]; next.splice(to, 0, next.splice(i, 1)[0]);
      const changes = next.map((x, k) => [x, k + 1]).filter(([x, k]) => x.order !== k);
      if (CLOUD) await run(() => cloud.setMenuOrder(changes.map(([x, k]) => [x.id, k])), 'Menu order saved');
      else { changes.forEach(([x, k]) => saveItem(x.id, { order: k })); render(); showToast('Menu order saved'); }
      break;
    }
    case 'review-filter': reviewFilter = b.dataset.value; render(); break;
    case 'toggle-reviews': {
      const next = state.reviewsOn === false;
      if (CLOUD) await run(() => cloud.setReviewsEnabled(next), next ? 'Reviews turned on' : 'Reviews turned off');
      else { state.reviewsOn = next; persist(); render(); showToast(next ? 'Reviews turned on' : 'Reviews turned off'); }
      break;
    }
    case 'add-review': addReviewModal(); break;
    case 'delete-review': if (confirm('Delete this review?')) { if (CLOUD) await run(() => cloud.deleteReview(id), 'Review deleted'); else if (id.startsWith('order:')) { const o = state.orders.find(x => `order:${x.id}` === id); if (o) delete o.review; persist(); render(); showToast('Review deleted'); } else { state.reviewStore = state.reviewStore.filter(x => x.id !== id); persist(); render(); showToast('Review deleted'); } } break;
    case 'clear-reviews': if (confirm('Delete ALL reviews permanently? This cannot be undone.')) { if (CLOUD) await run(() => cloud.clearReviews(), n => `${n || 0} reviews deleted`); else { state.orders.forEach(o => { delete o.review; }); state.reviewStore = []; persist(); render(); showToast('All reviews deleted'); } } break;
    case 'clear-store-orders': {
      const mine = state.orders.filter(o => o.section === 'store'), open = mine.filter(o => !['Delivered', 'Cancelled'].includes(o.status)).length;
      if (!mine.length) { showToast('No promotion orders to clear'); break; }
      if (!confirm(`Delete all ${mine.length} promotion order${mine.length > 1 ? 's' : ''}${open ? ` (including ${open} still open)` : ''}? Food orders, earnings, reviews and the promotions themselves are not touched.`)) break;
      if (CLOUD) await run(() => cloud.clearStoreOrders(), n => `${n || 0} promotion orders cleared`);
      else { state.orders = state.orders.filter(o => o.section !== 'store'); persist(); render(); showToast(`${mine.length} promotion orders cleared`); }
      break;
    }
    case 'add-promo': promoModal(); break;
    case 'edit-promo': promoModal(id); break;
    case 'toggle-promo': { const p = state.promos.find(x => x.id === id); if (!p) break; if (CLOUD) await run(() => cloud.togglePromotion(id, !p.active), p.active ? 'Promotion disabled' : 'Promotion enabled'); else { p.active = !p.active; persist(); render(); } break; }
    case 'delete-promo': { const p = state.promos.find(x => x.id === id); if (p && confirm(`Delete “${p.title}”?`)) { if (CLOUD) await run(() => cloud.deletePromotion(id), 'Promotion deleted'); else { state.promos = state.promos.filter(x => x.id !== id); persist(); render(); showToast('Promotion deleted'); } } break; }
    case 'promo-cta': { const p = state.promos.find(x => x.id === id); if (!p) break; if (/^https?:\/\//i.test(p.url)) window.open(p.url, '_blank', 'noopener'); else if (p.price != null) storeBuyModal(p); else { state.page = firstStudentPage(); window.scrollTo({ top: 0 }); render(); } break; }
    case 'get-latest': if (/^https:\/\//i.test(b.dataset.url || '')) location.href = b.dataset.url; break;
    case 'create-combo': {
      const a = state.menu.find(x => x.id === comboDraft.a), bItem = state.menu.find(x => x.id === comboDraft.b), price = Number(comboDraft.price);
      if (!a || !bItem) { showToast('Choose two items for the combo'); break; }
      if (a.id === bItem.id) { showToast('Pick two different items'); break; }
      if (!(price > 0)) { showToast('Enter a combo price'); break; }
      const section = 'juices';   // combos are sold in the Fresh juice / Bakery section
      if (CLOUD) {
        await run(async () => { await cloud.addCombo({ a, b: bItem, price, section }); await cloud.refreshData(); const c = state.combos.find(x => x.desc.startsWith(`[combo:${a.id},${bItem.id}]`) && !x.available); if (c) await cloud.setItemAvailableDirect(c.id, true); }, 'Combo created');
      } else { addCombo({ a, b: bItem, price, section }); showToast('Combo created'); }
      comboDraft = { a: '', b: '', price: '' }; render(); break; }
    case 'combo-toggle': { const c = state.combos.find(x => x.id === id); if (!c) break; const on = !c.available;
      if (CLOUD) { await run(() => cloud.setItemAvailableDirect(id, on), on ? 'Combo shown to students' : 'Combo hidden'); break; }
      c.available = on; persist(); render(); showToast(on ? 'Combo shown to students' : 'Combo hidden'); break; }
    case 'combo-delete': { const c = state.combos.find(x => x.id === id); if (c && confirm(`Delete the combo “${c.name}”?`)) { if (CLOUD) await run(() => cloud.deleteMenuItem(id), 'Combo deleted'); else { removeItem(id); render(); showToast('Combo deleted'); } } break; }
    case 'combo-qty': {
      const c = state.combos.find(x => x.id === id && comboLive(x)); if (!c) { showToast('This combo is no longer available'); break; }
      state.section = c.section;
      const keep = Object.fromEntries(Object.entries(state.cart).filter(([cid]) => cid === c.id || (findMenuItem(cid)?.section === c.section)));
      const next = Math.max(0, Math.min(10, (keep[c.id] || 0) + Number(b.dataset.delta || 1)));
      if (next) keep[c.id] = next; else delete keep[c.id];
      state.cart = keep; persist(); keepScrollRender(); break; }
    case 'add-food': foodModal(); break;
    case 'add-addon': foodModal(null, true); break;
    case 'toggle-addon': { const f = activeMenu().find(x => x.id === id); if (!f) break; const on = !f.available;
      if (CLOUD) { await run(() => cloud.setItemAvailableDirect(id, on), on ? `${f.name} shown to students` : `${f.name} hidden`); break; }
      f.available = on; persist(); render(); showToast(on ? `${f.name} shown to students` : `${f.name} hidden`); break; }
    case 'edit-food': foodModal(id); break;
    case 'remove-photo': pendingImage = null; document.getElementById('photo-preview').innerHTML = '<span class="ph">–</span>'; b.remove(); break;
    case 'delete-food': { const it = activeMenu().find(x => x.id === id); if (it && confirm(`Delete “${it.name}” from the menu? Past orders keep their record.`)) { if (CLOUD) await run(() => cloud.deleteMenuItem(id), 'Menu item deleted'); else { removeItem(id); render(); showToast('Menu item deleted'); } } break; }
    case 'toggle-food': {
      const f = activeMenu().find(x => x.id === id); if (!f) break;
      const on = !f.available; state.cart = {};
      if (CLOUD) { await run(() => (f.section === 'maggie' ? cloud.setItemAvailableDirect : cloud.setSectionItemAvailable)(id, on), on ? `${f.name} is available today` : `${f.name} is unavailable`); break; }
      if (state.section === 'rice') state.menu.filter(x => (x.section || 'rice') === state.section).forEach(x => x.available = false);
      f.available = on; persist(); render(); showToast(on ? `${f.name} is available today` : `${f.name} is unavailable`); break;
    }
    case 'admin-filter': adminFilter = b.dataset.filter; render(); break;
    case 'delivery-status': if (CLOUD) await updateDeliveryStatus(id, b.dataset.status, b); else { updateOrder(id, { status: b.dataset.status }); render(); } break;
    case 'pickup': if (CLOUD) await updateDeliveryStatus(id, 'Out for delivery', b); else { updateOrder(id, { status: 'Out for delivery' }); render(); } break;
    case 'deliver': if (CLOUD) await run(() => cloud.setStatus(id, 'Delivered'), 'Marked delivered'); else { updateOrder(id, { status: 'Delivered' }); render(); showToast('Marked delivered'); } break;
    case 'staff-cancel': if (!confirm('Cancel this order? The student will see it as cancelled.')) break;
      if (CLOUD) await run(() => (PORTAL === 'admin' ? cloud.setStoreStatus : cloud.setStatus)(id, 'Cancelled'), 'Order cancelled'); else { updateOrder(id, { status: 'Cancelled' }); render(); showToast('Order cancelled'); } break;
    case 'cancel-order': if (confirm('Cancel this order?')) { if (CLOUD) await run(() => cloud.cancelMyOrder(id), 'Order cancelled'); else { updateOrder(id, { status: 'Cancelled' }); render(); showToast('Order cancelled'); } } break;
    case 'to-student': leaveStaff(); break;
    case 'signout': stopNativeAlerts(); staffFlag.set(false); if (CLOUD) await cloud.signOut(); else { staffLock(); setPortal('student'); authMsg = ''; authScreen(); } break;
    case 'retry-student': location.reload(); break;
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
  paintCheckoutCart();
});
app.addEventListener('change', async e => {
  const t = e.target;
  if (t.dataset.orderStatus) { if (CLOUD) await run(() => cloud.setStoreStatus(t.dataset.orderStatus, t.value)); else { updateOrder(t.dataset.orderStatus, { status: t.value }); render(); } }
  if (t.dataset.agent) { if (CLOUD) await run(() => cloud.setAgent(t.dataset.agent, t.value), 'Agent assigned'); else { updateOrder(t.dataset.agent, { agent: t.value }); showToast('Agent assigned'); } }
  if (t.dataset.comboSel) { comboDraft[t.dataset.comboSel] = t.value; render(); }
  if (t.dataset.comboPrice !== undefined) comboDraft.price = t.value;
  if (t.dataset.comboEdit) { const c = state.combos.find(x => x.id === t.dataset.comboEdit), v = Number(t.value); if (c && v > 0) { if (CLOUD) await run(() => cloud.patchItem(c.id, { price: v }), 'Combo price updated'); else { c.price = v; persist(); showToast('Combo price updated'); } } }
  if (t.dataset.price) { const item = activeMenu().find(x => x.id === t.dataset.price), v = Number(t.value); if (item && v > 0) { if (CLOUD) await run(() => cloud.patchItem(item.id, { price: v }), 'Price updated'); else { item.price = v; persist(); showToast('Price updated'); } } else render(); }
  if (t.dataset.sectionDiscount) { const s = state.sections.find(x => x.section === t.dataset.sectionDiscount); if (s) { s.discount_step = Math.max(0, Number(t.value) || 0); if (CLOUD) await run(() => cloud.saveSections(state.sections), 'Discount growth saved'); else { persist(); render(); } } return; }
  if (t.dataset.sectionStep) { const s = state.sections.find(x => x.section === t.dataset.sectionStep); if (s) { s.order_step = Math.max(1, Math.floor(Number(t.value) || 1)); if (CLOUD) await run(() => cloud.saveSections(state.sections), 'Order step saved'); else { persist(); render(); } } return; }
  if (t.dataset.stock !== undefined && CLOUD) { const item = activeMenu().find(x => x.id === t.dataset.stock); if (item) await run(() => cloud.patchItem(item.id, { stock: t.value === '' ? null : Math.max(0, Math.floor(Number(t.value))) }), 'Stock updated'); return; }
  if (t.dataset.stock !== undefined) { const item = activeMenu().find(x => x.id === t.dataset.stock); if (item) { item.stock = t.value === '' ? null : Math.max(0, Math.floor(Number(t.value))); if (item.stock != null && state.cart[item.id] > item.stock) { item.stock ? state.cart[item.id] = item.stock : delete state.cart[item.id]; } persist(); render(); showToast('Stock updated'); } }
});
document.addEventListener('submit', e => {
  e.preventDefault(); const f = e.target, d = Object.fromEntries(new FormData(f).entries());
  if (f.id === 'address-form') {
    const err = validateDetails(d); if (err) { showToast(err); return; }
    const back = state.addressReturn; state.addressReturn = '';
    saveStudentDetails(d, f.querySelector('button[type=submit]')).then(() => { closeModal(); if (back === 'checkout') checkoutModal(); else if (back.startsWith('store:')) { const sp = state.promos.find(x => x.id === back.slice(6)); render(); if (sp) storeBuyModal(sp); } else { render(); showToast('Delivery details saved'); } });
  }
  else if (f.id === 'welcome-form') {
    const err = validateDetails(d); if (err) { showToast(err); return; }
    saveStudentDetails(d, f.querySelector('button[type=submit]')).then(() => { if (CLOUD) enterApp(); else startStudentDemo(); });
  }
  else if (f.id === 'checkout-form') { if (readCheckout()) bookingConfirmationModal(); }
  else if (f.id === 'food-form') {
    const isAdd = f.dataset.addon === '1';
    const data = isAdd ? { name: d.name.trim(), desc: `${ADDON_TAG} Maggie customization`, price: Math.max(0, Math.round(Number(d.price))), stock: 999, section: 'maggie' }
      : { name: d.name.trim(), desc: d.desc.trim() || 'Freshly prepared', price: Math.max(1, Math.round(Number(d.price))), stock: d.stock === '' ? null : Math.max(0, Math.floor(Number(d.stock))), section: d.section || state.section };
    const editing = f.dataset.id, photo = pendingImage === undefined ? undefined : (pendingImage === null ? null : pendingBlob);
    if (CLOUD) { closeModal(); showToast('Saving…'); run(() => editing ? cloud.saveMenuItem(editing, data, photo) : cloud.addMenuItem(data, photo), editing ? 'Saved' : (isAdd ? 'Customization added — switch it on to show it' : 'Added — switch it on to serve it today')); return; }
    if (editing) { if (pendingImage !== undefined) data.image = pendingImage; saveItem(editing, data); closeModal(); render(); showToast('Saved'); }
    else { addItem({ ...data, image: pendingImage || null }); closeModal(); render(); showToast(isAdd ? 'Customization added — switch it on to show it' : 'Added — switch it on to serve it today'); }
  }
  else if (f.id === 'admin-review-form') {
    const rating = Math.round(Number(d.rating));
    if (!(rating >= 1 && rating <= 5)) { showToast('Tap a star from 1 to 5 first'); return; }
    const at = fromLocalInput(d.at) || new Date().toISOString(), item = d.item.trim(), text = (d.text || '').trim();
    if (CLOUD) { closeModal(); run(() => cloud.addReview(item, rating, text, at), 'Review added'); return; }
    state.reviewStore.push({ id: uid(), rating, text, items: item, createdAt: at, admin: true }); persist(); closeModal(); render(); showToast('Review added');
  }
  else if (f.id === 'promo-form') {
    const num = v => v === '' || v == null ? null : Math.max(0, Number(v));
    const data = { title: d.title.trim(), desc: (d.desc || '').trim(), price: num(d.price), regular: num(d.regular), cta: d.cta.trim() || 'Order now', url: (d.url || '').trim(), active: !!f.querySelector('[name=active]').checked, starts: fromLocalInput(d.starts), ends: fromLocalInput(d.ends) };
    if (data.starts && data.ends && Date.parse(data.ends) <= Date.parse(data.starts)) { showToast('Expiry must be after the start'); return; }
    const editing = f.dataset.id, photo = pendingImage === undefined ? undefined : (pendingImage === null ? null : pendingBlob);
    if (CLOUD) { closeModal(); showToast('Saving…'); run(() => cloud.savePromotion(editing || null, data, photo), editing ? 'Promotion saved' : 'Promotion published'); return; }
    const row = { ...data, image: pendingImage === undefined ? (state.promos.find(x => x.id === editing)?.image || '') : (pendingImage || '') };
    if (editing) Object.assign(state.promos.find(x => x.id === editing), row); else state.promos.push({ id: uid(), position: state.promos.length, ...row });
    persist(); closeModal(); render(); showToast(editing ? 'Promotion saved' : 'Promotion published');
  }
  else if (f.id === 'version-form') {
    const cfg = { latest: Math.max(0, Math.floor(Number(d.latest))), min: Math.max(0, Math.floor(Number(d.min))), url: d.url.trim() };
    if (cfg.min > cfg.latest) { showToast('Minimum build cannot be higher than the latest build'); return; }
    if (!CLOUD) { state.versionCfg = cfg; render(); showToast('Version settings need the Supabase backend to take effect'); return; }
    run(async () => { await cloud.setAppVersionConfig(cfg); state.versionCfg = cfg; }, 'Version settings saved');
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
    const order = state.orders.find(o => o.id === f.dataset.order), rating = Math.round(Number(d.rating));
    if (!order) return;
    if (!(rating >= 1 && rating <= 5)) { showToast('Tap a star from 1 to 5 first'); return; }
    if (CLOUD) { closeModal(); run(() => cloud.submitReview(order.uuid, rating, d.improvement?.trim() || ''), 'Thanks for rating your order'); }
    else { order.review = { rating, improvement: d.improvement?.trim() || '', createdAt: new Date().toISOString() }; persist(); closeModal(); render(); showToast('Thanks for rating your order'); }
  }
  else if (f.matches('.store-otp-form')) {
    if (!CLOUD) {   // demo: check against the OTP shown to the student
      const o = state.orders.find(x => x.id === f.dataset.storeOrder);
      if (!o || String(d.otp) !== String(o.deliveryOtp)) { showToast('That OTP is incorrect.'); return; }
      updateOrder(o.id, { status: 'Delivered', fulfilmentNote: String(d.note || '').trim().slice(0, 200) }); render(); showToast('Order marked delivered'); return;
    }
    run(() => cloud.completeStoreOrder(f.dataset.storeOrder, d.otp, d.note), 'Order marked delivered');
  }
  else if (f.matches('.otp-form')) {
    if (!CLOUD) { showToast('OTP verification requires the secure Supabase backend.'); return; }
    run(() => cloud.verifyDeliveryOtp(f.dataset.otpOrder, d.otp), 'Order marked delivered');
  }
  else if (f.id === 'auth-form') { doAuth(d, f.querySelector('button[type=submit]')); }
});

/* ---------------- sign-in: students onboard once, staff use username + password ---------------- */
let authMsg = '', lastUser = '', lastSig = '', pollTimer = 0, seenDeliveryOrders = new Set(), seenDeliveryOrderStates = new Map(), seenDeliveryReviews = new Set(), seenStudentOrderStates = new Map(), startupSplashStartedAt = 0, quietSignOut = false;
const STUDENT_KEY = 'yomato.student.v1';
const readSavedStudent = () => { try { return JSON.parse(localStorage.getItem(STUDENT_KEY) || 'null') || {}; } catch { return {}; } };
const writeSavedStudent = d => { try { localStorage.setItem(STUDENT_KEY, JSON.stringify({ name: d.name, phone: d.phone, block: d.block, room: d.room })); } catch { /* private mode */ } };
const profileComplete = p => !!p && String(p.name || '').trim().length >= 2 && /^[0-9]{10}$/.test(p.phone || '') && /^[0-9]{3,4}$/.test(p.room || '') && ['A', 'B'].includes(p.block);
function validateDetails(d) {
  if (String(d.name || '').trim().length < 2) return 'Enter your full name';
  if (!/^[0-9]{10}$/.test(d.phone || '')) return 'Enter a valid 10-digit mobile number';
  if (!['A', 'B'].includes(d.block)) return 'Choose Block A or B';
  if (!/^[0-9]{3,4}$/.test(d.room || '')) return 'Enter a valid room number';
  return '';
}
/** Remembers the student's details on this device (and in their account when the database allows it). */
async function saveStudentDetails(d, btn) {
  const details = { name: String(d.name).trim().replace(/\s+/g, ' '), phone: d.phone, block: d.block, room: d.room, floor: String(floorOf(d.room)) };
  if (btn) { btn.disabled = true; btn.textContent = 'Saving…'; }
  writeSavedStudent(details);
  state.profile = { ...state.profile, ...details };
  if (CLOUD) { try { await cloud.saveProfile(details); } catch (e) { console.warn('Profile will sync with the next order', e); } } else persist();
  return details;
}
async function requestStudentNotifications() {
  if (isNativeApp) { initAlerts(); return; }
  if (PORTAL !== 'student' || !isStandaloneApp || typeof Notification === 'undefined' || Notification.permission !== 'default') return;
  try { await Notification.requestPermission(); } catch {}
}
function studentStartupError(message) {
  app.innerHTML = `<div class="auth"><div class="auth-card">${brand()}<h1>Yomato is starting</h1><p class="auth-sub">${esc(message || 'We could not connect to the student dashboard yet.')}</p><button class="primary-btn full big" data-action="retry-student">Try again</button></div></div>`;
}
function studentStartupSplash() {
  startupSplashStartedAt = performance.now();
  app.innerHTML = xmasActive() && !doomActive() ? xmasSplash(brand()) : `<div class="startup-splash" role="status" aria-live="polite"><div class="splash-logo">${brand()}</div><div class="splash-bar"><i></i></div><span class="splash-text">Preparing your menu</span></div>`;
}
/* "Get the app" prompt: only on Android phones using a browser, and only when an APK is actually hosted. */
let apkReady = false;
const apkVisible = () => !isNativeApp && !isStandaloneApp && /Android/i.test(navigator.userAgent) && !(() => { try { return sessionStorage.getItem('yomato.apk.dismissed'); } catch { return false; } })();
let updateInfo = null;
let customerUpdateOpen = false;   // students are only prompted when the admin raises "Latest build" (admin-only releases stay silent)
const updateForMe = () => updateInfo && (PORTAL !== 'student' || customerUpdateOpen);
const upd = { busy: false, pct: -1, msg: '' };   // survives re-renders, so the card always shows the real download state
const updMsg = () => upd.busy ? (upd.pct >= 0 ? `Downloading update… ${upd.pct}%` : 'Downloading update…') : (upd.msg || 'Get the latest look and improvements');
const updBtn = () => upd.busy ? 'Downloading…' : (upd.msg.startsWith('Update failed') ? 'Try again' : 'Update now');
const updateCard = () => updateForMe() ? `<div class="apk-card update"><span class="apk-ico">${ico('download')}</span><div class="apk-copy"><b>New Yomato update</b><small data-update-msg>${esc(updMsg())}</small></div><button class="primary-btn apk-btn" data-action="update-app" ${upd.busy ? 'disabled' : ''}>${updBtn()}</button></div>` : '';
function paintUpdate() {
  document.querySelectorAll('.apk-card.update').forEach(card => { const m = card.querySelector('[data-update-msg]'), bt = card.querySelector('[data-action=update-app]'); if (m) m.textContent = updMsg(); if (bt) { bt.disabled = upd.busy; bt.textContent = updBtn(); } });
}
const apkCard = () => updateCard() || (apkVisible() ? `<div class="apk-card"><span class="apk-ico">${ico('download')}</span><div class="apk-copy"><b>Get the Yomato app</b><small>Full-screen, faster ordering on Android</small></div><a class="primary-btn apk-btn" href="${esc(apkUrl)}" download="yomato.apk" data-action="get-apk">Download APK</a><button class="apk-x" data-action="dismiss-apk" aria-label="Dismiss">×</button><button class="apk-help" data-action="install-help">Install blocked or “unknown app”? Tap for help</button></div>` : '');
const apkSlot = () => `<div class="apk-slot">${apkCard()}</div>`;
checkUpdate().then(u => { updateInfo = u; document.querySelectorAll('.apk-slot').forEach(x => { x.innerHTML = apkCard(); }); });
/** Coming back to the app re-checks for an update, so the admin raising "Latest build" shows up without closing the app. */
async function recheckUpdate() {
  try {
    updateInfo = await checkUpdate();
    if (CLOUD) { const g = await checkVersionGate(cloud.getAppVersionConfig); customerUpdateOpen = !!g?.optional; }
    document.querySelectorAll('.apk-slot').forEach(x => { x.innerHTML = apkCard(); });
  } catch { /* the app keeps working */ }
}
onAppResume(recheckUpdate);
installedBuild().then(b => { if (b) document.documentElement.dataset.build = String(b); });
checkApk().then(ok => { apkReady = ok; document.querySelectorAll('.apk-slot').forEach(x => { x.innerHTML = apkCard(); }); });

function welcomeScreen() {
  const p = state.profile || {};
  app.innerHTML = `<div class="auth role-student welcome"><div class="auth-side" aria-hidden="true"><span class="hero-glow"></span><span class="hero-grain"></span><div class="auth-art">${ILLUS.rice}${ILLUS.noodles}${ILLUS.coffee}</div><p>Hot meals,<br><em>cold sips.</em></p></div>
  <div class="auth-card">${brand()}${apkSlot()}
    <h1>Welcome to Yomato</h1><p class="auth-sub">Tell us where to deliver once — we’ll remember it. You can change it any time from the top right.</p>
    <form id="welcome-form" class="form-grid" autocomplete="on">
      <div class="field full-width"><label for="w-name">Full name</label><input id="w-name" name="name" value="${esc(p.name)}" autocomplete="name" placeholder="Your name" required></div>
      <div class="field full-width"><label for="w-phone">Mobile number</label><input id="w-phone" name="phone" value="${esc(p.phone)}" inputmode="numeric" pattern="[0-9]{10}" maxlength="10" placeholder="10-digit mobile number" autocomplete="tel" required></div>
      <div class="field full-width"><label>Block</label><div class="seg" role="radiogroup" aria-label="Block"><label><input type="radio" name="block" value="A" ${p.block !== 'B' ? 'checked' : ''}><span>Block A</span></label><label><input type="radio" name="block" value="B" ${p.block === 'B' ? 'checked' : ''}><span>Block B</span></label></div></div>
      <div class="field full-width"><label for="w-room">Room number</label><input id="w-room" name="room" value="${esc(p.room)}" inputmode="numeric" pattern="[0-9]{3,4}" maxlength="4" placeholder="Room number" required></div>
      <p class="audience-note full-width">${ico('pin')} Available only for BS-13 residents.</p>
      <div class="field full-width"><button class="primary-btn full big" type="submit">Start ordering ${ico('chevron')}</button></div>
    </form>
    <p class="auth-switch">Hostel staff? <a class="link-btn" href="./?staff">Staff sign in</a></p></div></div>`;
}
/** Staff door: one page for admins and delivery partners. The account's role decides what opens. */
function authScreen() {
  app.innerHTML = `<div class="auth role-staff"><div class="auth-side" aria-hidden="true"><span class="hero-glow"></span><span class="hero-grain"></span><div class="auth-art">${ILLUS.rice}${ILLUS.noodles}${ILLUS.coffee}</div><p>Run the kitchen,<br><em>smoothly.</em></p></div>
  <div class="auth-card">${brand()}
    <h1>Staff sign in</h1><p class="auth-sub">Admins and delivery partners: sign in with your username and password.</p>
    <form id="auth-form" class="form-grid" autocomplete="on">
      <div class="field full-width"><label for="s-user">Username</label><input id="s-user" name="username" value="${esc(lastUser)}" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="Username" required></div>
      <div class="field full-width"><label for="s-pass">Password</label><div class="pw-wrap"><input id="s-pass" name="password" type="password" autocomplete="current-password" required><button type="button" class="pw-toggle" data-action="toggle-pw" aria-label="Show or hide password">Show</button></div></div>
      ${authMsg ? `<p class="auth-msg full-width" role="alert">${esc(authMsg)}</p>` : ''}
      <div class="field full-width"><button class="primary-btn full big" type="submit">Sign in</button></div>
    </form>
    <p class="auth-switch">Ordering food? <button type="button" class="link-btn" data-action="to-student">Open the student app</button></p></div></div>`;
  if (lastUser) document.querySelector('#s-pass')?.focus();
}
async function doAuth(d, btn) {
  btn.disabled = true; btn.textContent = 'Signing in…'; authMsg = '';
  try {
    const username = String(d.username || '').trim(); lastUser = username;
    if (!username || !d.password) throw new Error('Enter your username and password.');
    if (!CLOUD) { const r = staffLogin(username, d.password); setPortal(r.role, r.scope); pruneCarts(); render(); return; }
    await cloud.signIn(staffEmail(username), d.password);
    await enterApp();
  } catch (e) { authMsg = /invalid login|invalid credentials/i.test(e.message) ? 'Wrong username or password. Please try again.' : e.message; authScreen(); }
}
async function enterApp() {
  let p = await cloud.loadProfile();
  if (!p) { if (MODE === 'staff') authScreen(); else studentStartupError('We could not load your profile. Please try again.'); return; }
  if (MODE === 'staff') {
    // Role-based access: the account (not the page) decides which console opens.
    if (!STAFF_ROLES.includes(p.role) || !['both', BUSINESS].includes(p.business || 'food')) {
      staffFlag.set(false); await cloud.signOut(); authMsg = 'This account does not have staff access.'; authScreen(); return;
    }
    staffFlag.set(true); setPortal(p.role, p.deliveryScope);
  } else {
    if (STAFF_ROLES.includes(p.role)) { staffFlag.set(true); location.reload(); return; }   // a staff session opens the staff console, never the student app
    if (p.role !== 'student') {
      quietSignOut = true; try { await sb.auth.signOut({ scope: 'local' }); await cloud.signInGuest(); } finally { quietSignOut = false; }
      p = await cloud.loadProfile();
      if (!p) { studentStartupError('We could not load your profile. Please try again.'); return; }
    }
    const saved = readSavedStudent();
    if (!profileComplete(p) && profileComplete(saved)) { p = { ...p, ...saved, floor: String(floorOf(saved.room)) }; cloud.saveProfile(saved).catch(() => {}); }
    if (!profileComplete(p)) { state.profile = { ...state.profile, name: p.name || '', phone: p.phone || '', block: p.block || 'A', room: p.room || '', floor: p.floor || '1' }; welcomeScreen(); return; }
    setPortal('student');
  }
  state.profile = { name: p.name, phone: p.phone, block: p.block || 'A', floor: p.floor, room: p.room, email: p.email, deliveryScope: p.deliveryScope };
  state.gamePlayed = p.gamePlayed;
  lastSig = await cloud.refreshData();
  if (PORTAL === 'admin' && CLOUD) cloud.getAppVersionConfig().then(c => { if (c) state.versionCfg = c; }).catch(() => {});
  if (PORTAL === 'student') { state.page = firstStudentPage(); state.section = orderedSections()[0]?.section || 'rice'; studentBootReady = true; }
  const splashRemaining = PORTAL === 'student' ? Math.max(0, (xmasActive() && !doomActive() ? 6000 : 1200) - (performance.now() - startupSplashStartedAt)) : 0;
  if (splashRemaining) await new Promise(resolve => setTimeout(resolve, splashRemaining));
  if (state.role === 'delivery' || state.role === 'admin') startNativeAlerts();
  if (state.role === 'delivery' || state.role === 'admin') { seenDeliveryOrders = new Set(state.orders.map(o => o.id)); seenDeliveryOrderStates = new Map(state.orders.map(o => [o.id, o.status])); seenDeliveryReviews = new Set(state.orders.filter(o => o.review).map(o => o.id)); }
  if (state.role === 'student') { seenStudentOrderStates = new Map(state.orders.map(o => [o.id, o.status])); requestStudentNotifications(); syncStudentTracking(); }
  if (PORTAL === 'student') { smoothSwap(render); if (xmasActive() && !doomActive()) setTimeout(showXmasAd, 700); } else render();   // students get the "Christmas offers begin" card once per launch
  if (MODE === 'staff') {   // reopen on the page they were using
    let saved = null; try { saved = localStorage.getItem('yomato.staffPage'); } catch { /* ignore */ }
    if (saved && saved !== state.page && document.querySelector(`[data-action="nav"][data-page="${CSS.escape(saved)}"]`)) { state.page = saved; render(); }
  }
  clearInterval(pollTimer); pollTimer = setInterval(poll, 2000);
}
/* Staff alerts in the APK: a native Android service checks for new orders itself (the page is frozen in the background). */
let nativeAlerts = false;
async function startNativeAlerts() {
  initAlerts();
  if (!isNativeApp) return;
  try {
    let token = localStorage.getItem('yomato.alertToken');
    if (!token) { token = await cloud.registerAlertDevice(); localStorage.setItem('yomato.alertToken', token); }
    nativeAlerts = await setOnline(true, { url: cloud.backend.url, key: cloud.backend.key, token });
  } catch { nativeAlerts = false; await setOnline(true); }   // migration not applied yet: keep the app alive and fall back to in-page alerts
}
let studentTracking = false;
/** Student, APK only: while an order is active, a native service watches its status so updates arrive with the app in the background. */
async function syncStudentTracking() {
  if (!isNativeApp || !CLOUD || state.role !== 'student') return;
  const active = state.orders.some(o => !['Delivered', 'Cancelled'].includes(o.status));
  if (active && !studentTracking) {
    studentTracking = true;
    try {
      let token = localStorage.getItem('yomato.studentAlertToken');
      if (!token) { token = await cloud.registerAlertDevice(); localStorage.setItem('yomato.studentAlertToken', token); }
      studentTracking = await setOnline(true, { url: cloud.backend.url, key: cloud.backend.key, token, mode: 'student' });
    } catch { studentTracking = false; /* migration not run yet: the in-app alerts still work */ }
  } else if (!active && studentTracking) { studentTracking = false; await setOnline(false); }
}
async function stopNativeAlerts() {
  nativeAlerts = false;
  let token = null; try { token = localStorage.getItem('yomato.alertToken'); localStorage.removeItem('yomato.alertToken'); } catch { /* ignore */ }
  await setOnline(false);
  if (token && CLOUD) cloud.revokeAlertDevice(token);
}
async function poll() {
  if ((document.hidden && !isNativeApp) || !sb) return;   // in the APK keep polling so riders are alerted in the background
  try {
    const before = seenDeliveryOrders;
    const sig = await cloud.refreshData();
    if (state.role === 'delivery' || state.role === 'admin') {
      const mine = o => state.role === 'admin' || deliveryManagedSections().includes(o.section || 'rice');
      const fresh = nativeAlerts ? [] : state.orders.filter(o => !before.has(o.id) && mine(o) && !['Delivered', 'Cancelled'].includes(o.status));
      fresh.forEach(o => notify(`New ${sectionName(o.section || 'rice')} order`, { body: `${o.items.map(i => `${i.qty} × ${i.name}`).join(', ')} · Room ${o.customer.room}` }));
      state.orders.filter(mine).forEach(o => {
        const previous = seenDeliveryOrderStates.get(o.id);
        if (previous && previous !== o.status) notify(`Order ${o.status}`, { body: `${o.items.map(i => `${i.qty} × ${i.name}`).join(', ')} · Room ${o.customer.room}` });
        if (o.review && !seenDeliveryReviews.has(o.id)) notify('New order review', { body: `${o.review.rating}/5 rating received for order ${o.id}.` });
      });
    }
    if (state.role === 'delivery' || state.role === 'admin') { seenDeliveryOrders = new Set(state.orders.map(o => o.id)); seenDeliveryOrderStates = new Map(state.orders.map(o => [o.id, o.status])); seenDeliveryReviews = new Set(state.orders.filter(o => o.review).map(o => o.id)); }
    if (state.role === 'student') {
      state.orders.forEach(o => {
        const previous = seenStudentOrderStates.get(o.id);
        const msg = { Accepted: ['Order accepted', 'We have accepted your order.'], Preparing: ['Preparing your order', 'Your food is being prepared.'], 'Ready for pickup': ['Order is ready', 'Your order is packed and ready.'], 'Out for delivery': ['Out for delivery', 'Your order is on the way. Keep your OTP ready.'], Delivered: ['Order delivered', 'Enjoy! Tap to rate your order.'], Cancelled: ['Order cancelled', 'Your order was cancelled.'] }[o.status];
        if (previous && previous !== o.status && msg && !studentTracking) notify(msg[0], { body: `${msg[1]} ${o.items.map(i => `${i.qty} × ${i.name}`).join(', ')}` });
      });
    }
    if (state.role === 'student') { seenStudentOrderStates = new Map(state.orders.map(o => [o.id, o.status])); syncStudentTracking(); }
    if (sig === lastSig) return;
    const busy = document.querySelector('.modal-backdrop,.game-screen') || document.activeElement?.closest?.('#page input,#page select');
    if (!busy) { lastSig = sig; render(); }   // if the person is mid-edit, redraw on the next poll instead
  } catch { /* offline: try again next time */ }
}
function startStudentDemo() {
  pruneCarts(); setPortal('student');
  if (!profileComplete(state.profile)) { welcomeScreen(); return; }
  state.page = firstStudentPage(); state.section = orderedSections()[0]?.section || 'rice'; studentBootReady = true; smoothSwap(render);
  if (xmasActive() && !doomActive()) setTimeout(showXmasAd, 700);   // one "Christmas offers begin" card per launch, after the loading screen
}
if (MODE === 'staff') document.title = 'Yomato · Staff';
if (CLOUD) {
  if (MODE === 'student') studentStartupSplash();
  sb.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_OUT' && !quietSignOut) { clearInterval(pollTimer); state.cart = {}; authMsg = ''; if (MODE === 'student') location.reload(); else authScreen(); } });
  (async () => {
    // APK only: an installed build below the configured minimum cannot continue (browsers are never blocked).
    const gate = await Promise.race([checkVersionGate(cloud.getAppVersionConfig), new Promise(r => setTimeout(() => r(null), 4000))]);
    if (gate?.required) { updateRequiredScreen(gate.url); return; }
    if (gate?.optional) { customerUpdateOpen = true; document.querySelectorAll('.apk-slot').forEach(x => { x.innerHTML = apkCard(); }); }
    let s = await cloud.getSession();
    if (MODE === 'student') { if (!s) await cloud.signInGuest(); return enterApp(); }   // students: silent session, then a one-time details screen
    if (s?.user?.is_anonymous) { quietSignOut = true; try { await sb.auth.signOut({ scope: 'local' }); } finally { quietSignOut = false; } s = null; }  // a student's guest session must not block staff sign-in
    return s ? enterApp() : authScreen();
  })().catch(e => { if (MODE === 'student') { console.error('Student startup failed', e); studentStartupError(`Could not start the dashboard: ${e?.message || 'connection error'}`); } else { authMsg = 'Could not reach the server. Check your connection and refresh.'; authScreen(); } });
} else if (MODE === 'staff') {
  const r = staffRoleFromSession();
  if (r) { setPortal(r.role, r.scope); pruneCarts(); render(); } else authScreen();
} else startStudentDemo();
const netBanner = () => { document.querySelector('.net-banner')?.remove(); if (!navigator.onLine) document.body.insertAdjacentHTML('beforeend', '<div class="net-banner" role="status">You’re offline — showing the last saved menu</div>'); };
document.addEventListener('visibilitychange', () => { if (CLOUD && !document.hidden) { sb.auth.getSession().catch(() => {}); poll(); } });
window.addEventListener('online', () => { netBanner(); if (CLOUD) poll(); }); window.addEventListener('offline', netBanner);
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredInstallPrompt = e; render(); });
if (import.meta.env.PROD && !isNativeApp && 'serviceWorker' in navigator && location.protocol.startsWith('http')) window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));

/* Android hardware back: close a sheet, else step back to the home tab, else leave the app. */
function handleBack() {
  if (document.querySelector('.update-required')) return false;           // expired build: Back leaves the app
  if (document.querySelector('.modal-backdrop')) { closeModal(); return true; }
  if (document.querySelector('.game-screen')) return true;               // never drop a game mid-shot
  if (MODE === 'staff' && document.querySelector('.auth')) { leaveStaff(); return true; }
  if (document.querySelector('.auth,.startup-splash')) return false;
  const home = PORTAL === 'student' ? firstStudentPage() : HOME[PORTAL];
  if (state.page !== home) {
    const tab = document.querySelector(`[data-action="nav"][data-page="${home}"]`);
    if (tab) tab.click(); else { state.page = home; render(); }
    return true;
  }
  return false;
}
initNative(handleBack);
