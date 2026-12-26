import { computeDiscount, sanitizeResult } from './discount.js';
import { bookingShift, setShifts, shiftConfig } from './shifts.js';
import { CLOUD } from './supabase.js';

const KEY = 'hosteleats.v3', OLD_KEYS = ['hosteleats.v2', 'hosteleats.demo.v1'];
export const STATUSES = ['Placed', 'Accepted', 'Preparing', 'Ready for pickup', 'Out for delivery', 'Delivered', 'Cancelled'];
export const AGENTS = ['Unassigned', 'Delivery 1', 'Delivery 2', 'Delivery 3'];
const CHALLENGE_TTL = 3 * 60 * 1000;

export const seedMenu = [
  { id: 'pudina', name: 'Puffed Rice', desc: 'Spiced puffed rice with fresh herbs and savoury crunch', price: 70, image: 'pudina-rice.jpg', section: 'rice' },
  { id: 'tomato', name: 'Tomato Rice', desc: 'Tangy tomato masala with rice', price: 70, image: 'tomato-rice.jpg' },
  { id: 'jeera', name: 'Jeera Rice', desc: 'Cumin, ghee and fragrant basmati', price: 70, image: 'jeera-rice.jpg' },
  { id: 'aloo', name: 'Aloo Rice', desc: 'Spiced potato tossed with rice', price: 70, image: 'aloo-rice.jpg' },
  { id: 'palak', name: 'Palak Rice', desc: 'Spinach, mild spices and rice', price: 70, image: 'palak-rice.jpg' },
  { id: 'gongura', name: 'Gongura Rice', desc: 'A bold Andhra-style tangy favourite', price: 70, image: 'gongura-rice.jpg' },
  { id: 'curd', name: 'Curd Rice', desc: 'Cooling, creamy and lightly tempered', price: 70, image: 'curd-rice.jpg' },
  { id: 'pulihora', name: 'Pulihora', desc: 'Classic tamarind rice (Tiger Rice)', price: 70, image: 'tiger-rice-pulihora.jpg' },
  { id: 'masala-maggie', name: 'Masala Maggie', desc: 'Classic masala noodles, made to order', price: 59, image: null, section: 'maggie', available: true },
  { id: 'addon-veg', name: 'Vegetables', desc: '[addon] Fresh vegetables', price: 10, image: null, section: 'maggie', available: true },
  { id: 'addon-peri', name: 'Peri peri', desc: '[addon] Peri peri seasoning', price: 10, image: null, section: 'maggie', available: true },
  { id: 'oreo-shake', name: 'Oreo Shake', desc: 'Creamy chocolate cookie shake', price: 60, image: 'generated/oreo-shake.png', section: 'juices' },
  { id: 'banana-shake', name: 'Banana Shake', desc: 'Smooth banana milkshake', price: 50, image: 'generated/banana-shake.png', section: 'juices' },
  { id: 'cold-coffee', name: 'Cold Coffee', desc: 'Chilled creamy coffee blend', price: 50, image: 'generated/cold-coffee.png', section: 'juices' },
  { id: 'butterscotch-coffee', name: 'Butterscotch Coffee', desc: 'Creamy iced coffee with butterscotch', price: 55, image: 'generated/butterscotch-coffee.png', section: 'juices' },
  { id: 'hazelnut-coffee', name: 'Hazelnut Coffee', desc: 'Creamy iced coffee with roasted hazelnut', price: 55, image: 'generated/hazelnut-coffee.png', section: 'juices' },
  { id: 'vanilla-coffee', name: 'Vanilla Coffee', desc: 'Smooth vanilla iced coffee', price: 55, image: 'generated/vanilla-coffee.png', section: 'juices' },
  { id: 'classic-coffee', name: 'Classic Coffee', desc: 'A classic hot coffee', price: 35, image: 'generated/classic-coffee.png', section: 'juices' },
].map((i, n) => ({ ...i, section: i.section || 'rice', available: i.available ?? n === 0, stock: null }));

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw);
    for (const k of OLD_KEYS) {                     // older versions: keep orders/profile, reset menu (all items now ₹70)
      const old = localStorage.getItem(k);
      if (old) { const o = JSON.parse(old); delete o.menu; return o; }
    }
  } catch { /* ignore */ }
  return {};
}
const loaded = load();
const saved = CLOUD ? { cart: loaded.cart, carts: loaded.carts } : loaded;   // cloud mode: menu/orders come from the server, never from this device
if (Array.isArray(saved.shifts) && saved.shifts.length) { try { setShifts(saved.shifts); } catch { /* keep defaults */ } }
const allMenu = CLOUD ? [] : (saved.menu || seedMenu).map(m => {
  const seed = seedMenu.find(s => s.id === m.id);
  return { stock: null, ...m, image: (seed && /^[a-z-]+(-cut\.webp|-3d\.webp|-photo\.webp|\.jpg|\.png)$/.test(m.image || '')) ? seed.image : (m.image || seed?.image || null) };
});
const menu = allMenu.filter(m => (m.business || 'food') === 'food');
const localGameCycleKey = () => `${new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())}|${JSON.stringify(shiftConfig())}`;
const initialGameCycleKey = localGameCycleKey();
const savedGameMin = Math.max(0, Math.floor(Number(saved.gameConfig?.minDiscount ?? 4) || 0));
const savedGameMax = Math.max(savedGameMin, Math.floor(Number(saved.gameConfig?.maxDiscount ?? 9) || 0));

// Only one meal may be live; normalise older saved data.
let live = false;
for (const m of menu) { if (m.available && (m.section || 'rice') === 'rice') { if (live) m.available = false; live = true; } }   // one live meal in the food section; other sections may list several

export const state = {
  role: 'student', page: 'menu', menuTab: 'all', query: '', business: 'food', section: 'rice', ordersTab: 'food',
  sections: saved.sections || [{ section: 'rice', position: 1, discount_step: 10, order_step: 10, enabled: true }, { section: 'maggie', position: 2, discount_step: 10, order_step: 10, enabled: true }, { section: 'juices', position: 3, discount_step: 10, order_step: 10, enabled: true }, { section: 'bakery', position: 4, discount_step: 10, order_step: 10, enabled: true }],
  menu, combos: saved.combos || [], orders: saved.orders || [], carts: saved.carts || { rice: saved.cart || {}, maggie: {}, juices: {}, bakery: {} },
  get cart() { return this.carts[this.section] || (this.carts[this.section] = {}); },
  set cart(value) { this.carts[this.section] = value || {}; },
  profile: saved.profile || { name: '', phone: '', block: 'A', floor: '1', room: '' },
  challenges: saved.challenges || {},
  gamePlayedBySection: saved.gamePlayedBySection || { rice: saved.gameCycleKey ? saved.gameCycleKey === initialGameCycleKey && !!saved.gamePlayed : !!saved.gamePlayed || Object.keys(saved.challenges || {}).length > 0 },
  get gamePlayed() { return !!this.gamePlayedBySection[this.section]; },
  set gamePlayed(value) { this.gamePlayedBySection[this.section] = !!value; },
  gameCycleKey: initialGameCycleKey,
  gameConfig: { ...(saved.gameConfig ? { ...saved.gameConfig, minDiscount: savedGameMin, maxDiscount: savedGameMax } : { enabled: true, minDiscount: 4, maxDiscount: 9, targetSpeed: 2.4 }), enabled: false },
  portalNotice: saved.portalNotice || { enabled: false, text: 'Some parts of the website are being updated — you can still order your snacks and get them delivered to your room.' },
  pendingGameRewards: saved.pendingGameRewards || {},
  get pendingGameReward() { return this.pendingGameRewards[this.section] || null; },
  set pendingGameReward(value) { if (value) this.pendingGameRewards[this.section] = value; else delete this.pendingGameRewards[this.section]; },
  versionCfg: null,
  adminReviews: [],      // cloud: every review (admin only)
  reviewsOn: saved.reviewsOn !== false,   // admin switch: students can rate / see reviews
  reviewStore: saved.reviewStore || [],   // demo: reviews kept after order records are cleared / added by admin
  profitTotals: saved.profitTotals || [],      // legacy retained totals (kept only as a fallback before the ledger migration is applied)
  ledger: null,          // permanent earnings per section from the ledger (null = ledger migration not applied yet)
  promos: saved.promos || [],   // promotions (cloud: from the database; demo: saved locally)
  yReviews: [],          // yesterday's reviews from other students
  checkout: null,        // delivery details of the order being placed
  checkoutKey: null,     // idempotency key for the order being placed
  challengeId: null,     // game challenge for the order being placed
  placing: false,
};

const snapshot = () => JSON.stringify(CLOUD ? { carts: state.carts, gamePlayedBySection: state.gamePlayedBySection, pendingGameRewards: state.pendingGameRewards } : { menu: state.menu.map(x => ({ ...x, business: 'food' })), combos: state.combos, orders: state.orders, carts: state.carts, profile: state.profile, sections: state.sections, challenges: state.challenges, gamePlayed: state.gamePlayed, gamePlayedBySection: state.gamePlayedBySection, pendingGameRewards: state.pendingGameRewards, gameCycleKey: localGameCycleKey(), gameConfig: state.gameConfig, portalNotice: state.portalNotice, promos: state.promos, reviewStore: state.reviewStore, reviewsOn: state.reviewsOn, profitTotals: state.profitTotals, shifts: shiftConfig() });
let persistTimer = 0;
export function persist() {
  clearTimeout(persistTimer);
  persistTimer = setTimeout(() => {
    try {
      localStorage.setItem(KEY, snapshot());
    } catch { /* storage full/blocked: app keeps working in memory */ }
  }, 60);
}
window.addEventListener('pagehide', () => { clearTimeout(persistTimer); try { localStorage.setItem(KEY, snapshot()); } catch {} });

export const money = n => '₹' + Number(n || 0).toFixed(0);
export const findMenuItem = id => state.menu.find(x => x.id === id) || state.combos.find(x => x.id === id);
/** A combo is a normal menu row whose description starts with [combo:idA,idB]; it is kept apart from the section menus. */
const COMBO_TAG = /^\[combo:([^,\]]+),([^\]]+)\]/;
export const isComboRow = i => COMBO_TAG.test(String(i?.desc || ''));
export const comboTag = (a, b) => `[combo:${a},${b}]`;
export const comboParts = c => { const m = String(c?.desc || '').match(COMBO_TAG); return m ? [m[1], m[2]].map(id => state.menu.find(x => x.id === id) || null) : [null, null]; };
/** A combo can be ordered only while both of its items are on the menu. */
export const comboLive = c => c.available && c.stock !== 0 && comboParts(c).every(p => p && p.available && p.stock !== 0);
export const cartEntries = () => Object.entries(state.cart).map(([id, qty]) => ({ item: findMenuItem(id), qty })).filter(x => x.item && x.qty > 0);
export const cartCount = () => cartEntries().reduce((a, x) => a + x.qty, 0);
export const subtotal = () => cartEntries().reduce((a, x) => a + x.item.price * x.qty, 0);
export const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));

export function maxQty(item) { return item.stock == null ? 99 : Math.max(0, item.stock); }
export function isAvailable(item) { return item.available && (item.stock == null || item.stock > 0); }
// Remove yesterday's selections (deleted, unavailable, or sold-out items) as
// soon as the current menu is known. This prevents a stale basket from
// repeatedly blocking checkout on the next day.
export function pruneCarts() {
  let changed = false;
  for (const [section, cart] of Object.entries(state.carts || {})) {
    const next = {};
    for (const [id, rawQty] of Object.entries(cart || {})) {
      const item = findMenuItem(id), qty = Math.floor(Number(rawQty) || 0);
      if (!item || !isAvailable(item) || qty <= 0) { changed = true; continue; }
      const capped = Math.min(qty, maxQty(item));
      if (capped !== qty) changed = true;
      if (capped > 0) next[id] = capped;
    }
    if (JSON.stringify(next) !== JSON.stringify(cart || {})) changed = true;
    state.carts[section] = next;
  }
  if (changed) persist();
  return changed;
}

// ---- Game challenge ledger (trusted side) -------------------------------------------------------------
export function issueChallenge() {
  if (!state.gameConfig.enabled) throw new Error('The game is temporarily unavailable.');
  const now = Date.now();
  for (const [k, c] of Object.entries(state.challenges)) if (now - c.issuedAt > 24 * 3600e3) delete state.challenges[k];
  const id = uid();
  state.challenges[id] = { id, issuedAt: now, expiresAt: now + CHALLENGE_TTL, result: null, used: false, minDiscount: state.gameConfig.minDiscount, maxDiscount: state.gameConfig.maxDiscount };
  state.challengeId = id;
  state.gamePlayed = true;
  persist();
  return id;
}
/** Record the game outcome once. Returns the discount the student has earned for the *current* cart. */
export function submitGameResult(id, raw) {
  const c = state.challenges[id];
  if (!c || c.used || c.result || Date.now() > c.expiresAt) return 0;
  c.result = sanitizeResult(raw);
  persist();
  return previewDiscount(id);
}
export function previewDiscount(id) {
  const c = state.challenges[id];
  if (!c || c.used || !c.result) return 0;
  const score = Math.max(0, Math.min(1, Number(c.result.accuracy || 0)));
  const allowance = cartCount() > 0 ? 10 + (cartCount() - 1) * 5 : 0;
  return Math.min(subtotal(), Math.round(allowance * score));
}

// ---- Orders ---------------------------------------------------------------------------------------------
/** Creates the order. Idempotent on `key`: a repeat call returns the already-created order. */
export function placeOrder({ key, customer, challengeId }) {
  const existing = state.orders.find(o => o.key === key);
  if (existing) return { ok: true, order: existing, duplicate: true };
  const entries = cartEntries();
  if (!entries.length) return { ok: false, error: 'Your cart is empty' };
  const shift = { id: null, label: 'Direct booking', del: '' };   // snacks no longer use a reservation window
  for (const { item, qty } of entries) {
    if (!item.available) return { ok: false, error: `${item.name} is no longer available` };
    if (item.stock != null && qty > item.stock) return { ok: false, error: `Only ${item.stock} left of ${item.name}` };
  }
  const sub = subtotal();
  const discount = challengeId ? (state.pendingGameReward?.id === challengeId && state.pendingGameReward.discount != null ? Math.min(sub, state.pendingGameReward.discount) : previewDiscount(challengeId)) : 0;   // never taken from the client
  if (challengeId && state.challenges[challengeId]) state.challenges[challengeId].used = true;
  const order = {
    id: 'AN-' + String(Date.now()).slice(-6), key, business: state.business || 'food', section: state.section || 'rice', shift: { id: shift.id, label: shift.label, delivery: shift.del }, createdAt: Date.now(), customer, gameChallengeId: challengeId || null,
    items: entries.map(({ item, qty }) => ({ id: item.id, name: item.name, qty, price: item.price })),
    note: String(customer.orderNote || '').slice(0, 60), subtotal: sub, discount, total: Math.max(0, sub - discount), status: 'Placed', agent: 'Unassigned',
  };
  for (const { item, qty } of entries) if (item.stock != null) item.stock -= qty;
  state.orders.unshift(order);
  state.cart = {}; state.profile = customer; state.challengeId = null; state.pendingGameReward = null; state.checkoutKey = null;
  persist();
  return { ok: true, order };
}

export function updateOrder(id, patch) {
  const o = state.orders.find(x => x.id === id);
  if (!o || o.status === 'Cancelled') return;   // cancelled orders are final (stock already restored)
  if (patch.status === 'Cancelled' && o.status !== 'Cancelled') {
    for (const i of o.items) { const m = findMenuItem(i.id); if (m && m.stock != null) m.stock += i.qty; }
    const challenge = o.gameChallengeId && state.challenges[o.gameChallengeId];
    if (challenge?.result) { challenge.used = false; state.pendingGameReward = { id: challenge.id, ...challenge.result, minDiscount: challenge.minDiscount ?? state.gameConfig.minDiscount, maxDiscount: challenge.maxDiscount ?? state.gameConfig.maxDiscount, discount: o.discount }; }
  }
  Object.assign(o, patch);
  persist();
}

// ---- Admin: menu management -----------------------------------------------------------------------------
export function saveItem(id, patch) {
  const m = findMenuItem(id); if (!m) return null;
  Object.assign(m, patch);
  if (state.cart[id] && m.stock != null && state.cart[id] > m.stock) { m.stock ? state.cart[id] = m.stock : delete state.cart[id]; }
  persist(); return m;
}
export function addItem(data) {
  const m = { id: 'custom-' + uid(), available: false, business: state.business || 'food', section: state.section || 'rice', ...data };
  state.menu.push({ ...m, business: 'food' }); persist(); return m;
}
export function addCombo({ a, b, price, section }) {
  const c = { id: 'combo-' + uid(), name: `${a.name} + ${b.name}`, desc: comboTag(a.id, b.id), price: Number(price), available: true, stock: 999, image: null, business: 'food', section };
  state.combos.push(c); persist(); return c;
}
export function removeItem(id) {
  state.combos = state.combos.filter(x => x.id !== id);
  state.menu = state.menu.filter(x => x.id !== id); delete state.cart[id]; persist();
}
export function syncGameCycle() {
  const key = localGameCycleKey();
  if (key === state.gameCycleKey) return false;
  state.gameCycleKey = key; state.gamePlayedBySection = {}; state.pendingGameRewards = {}; persist(); return true;
}
export function updateShifts(list) { setShifts(list); syncGameCycle(); persist(); }
