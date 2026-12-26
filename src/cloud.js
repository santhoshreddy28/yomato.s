// Shared-backend layer (Supabase). Every function throws Error(message) on failure; the UI shows the message.
import { sb } from './supabase.js';
import { state, findMenuItem, pruneCarts, isComboRow, comboTag } from './store.js';
import { SHIFTS, setShifts, setServerClock } from './shifts.js';

const fail = r => { if (r.error) throw new Error(r.error.message || 'Something went wrong'); return r.data; };
const tm = s => String(s).split(':').slice(0, 2).map(Number);
const hhmm = ([h, m]) => String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');

/* ---- auth ---- */
export const getSession = async () => (await sb.auth.getSession()).data.session;
export async function signIn(email, password) { fail(await sb.auth.signInWithPassword({ email, password })); }
/** → true when signed in straight away, false when the project requires e-mail confirmation first. */
export async function signUp({ email, password, name, phone, block, room }) {
  const d = fail(await sb.auth.signUp({ email, password, options: { data: { full_name: name, phone, block, room } } }));
  return !!d.session;
}
export const signOut = () => sb.auth.signOut();
/** Stores the student's name, mobile, block and room on their account (needs the save_student_profile migration). */
export async function saveProfile({ name, phone, block, room }) { fail(await sb.rpc('save_student_profile', { p_name: name, p_phone: phone, p_block: block, p_room: room })); }
/** Students have no login screen: each browser gets a silent anonymous session (needs "Anonymous sign-ins" switched on in Supabase). */
export async function signInGuest() { fail(await sb.auth.signInAnonymously()); }
export async function loadProfile() {
  const s = await getSession(); if (!s) return null;
  const p = fail(await sb.from('profiles').select('*').eq('id', s.user.id).single());
  return { role: p.role, business: p.business || 'food', deliveryScope: p.delivery_scope || null, name: p.full_name, phone: p.phone, block: p.block, floor: String(p.floor), room: p.room, email: s.user.email, gamePlayed: !!p.game_played };
}

/* ---- reading ---- */
const juiceArtwork = name => {
  const n = String(name || '').toLowerCase();
  if (n.includes('oreo')) return 'generated/oreo-shake.jpg';
  if (n.includes('banana')) return 'generated/banana-shake.jpg';
  if (n.includes('hot chocolate')) return 'generated/hot-chocolate.jpg';
  if (n.includes('black salt')) return 'generated/black-salt-lemonade.jpg';
  if (n.includes('sugar lemonade')) return 'generated/sugar-lemonade.jpg';
  if (n.includes('jeera water')) return 'generated/jeera-water.jpg';
  if (n.includes('fresh lemon') || n.includes('lemon water') || n.includes('lemonade')) return 'generated/lemonade-spiced.jpg';
  if (n.includes('chilli') && n.includes('popcorn')) return 'generated/chilli-popcorn.jpg';
  if (n.includes('butter') && n.includes('popcorn')) return 'generated/butter-popcorn.jpg';
  if ((n.includes('salt') || n.includes('salty')) && n.includes('popcorn')) return 'generated/salt-popcorn.jpg';
  if (n.includes('butterscotch')) return 'generated/butterscotch-coffee.jpg';
  if (n.includes('hazelnut')) return 'generated/hazelnut-coffee.jpg';
  if (n.includes('vanilla') && n.includes('coffee')) return 'generated/vanilla-coffee.jpg';
  if (n.includes('black coffee')) return 'generated/black-coffee.png';
  if (n.includes('classic') && n.includes('coffee')) return 'generated/classic-coffee.jpg';
  if (n.includes('cold coffee')) return 'generated/cold-coffee.jpg';
  return null;
};
const mapItem = m => {
  const section = m.section || (m.business === 'drinks' ? 'juices' : 'rice');
  // Keep the public Snacks label consistent while preserving the database
  // item id and section key used by ordering and stock updates.
  const name = section === 'rice' && /^pudina\s+rice$/i.test(String(m.name || '')) ? 'Puffed Rice' : m.name;
  return { id: m.id, name, desc: m.description, price: Number(m.price), available: m.is_available, stock: m.stock, order: m.sort_order ?? null, image: juiceArtwork(m.name) || String(m.image || '').replace(/^generated\/(.*)\.png$/i, 'generated/$1.jpg'), section };
};
const mapOrder = (o, otps = {}, reviews = {}) => {
  const business = 'food';
  return {
  id: o.code, uuid: o.id, key: o.idempotency_key, business, section: o.section || 'rice', createdAt: Date.parse(o.created_at),
  deliveryOtp: otps[o.id],
  shift: o.shift ? { id: o.shift, label: 'Shift ' + o.shift, delivery: SHIFTS.find(s => s.id === o.shift)?.del || '' } : null,
  customer: { name: o.customer_name, phone: o.phone, block: o.block, floor: String(o.floor), room: o.room },
  note: o.order_note || o.note || '', fulfilmentNote: o.fulfilment_note || '',
  items: (o.order_items || []).map(i => ({ id: i.menu_item_id, name: i.item_name, qty: i.quantity, price: Number(i.unit_price) })),
  subtotal: Number(o.subtotal), discount: Number(o.discount), total: Number(o.total), status: o.status, agent: o.agent, review: reviews[o.id] || null,
};
};
/** Loads menu, shift times and orders into `state`. Returns a signature so callers can tell if anything changed. */
export async function refreshData() {
  fail(await sb.rpc('sync_daily_stock'));
  const [menu, shifts, orders, booking, otpResult, gameConfigResult, gameRewardResult, sectionResult, noticeResult, reviewsResult, profitResult, ledgerResult, promoResult, yReviewResult, adminReviewResult, reviewsFlag] = await Promise.all([
    sb.from('menu_items').select('*').order('created_at').order('name'),
    sb.from('shift_config').select('*').order('id'),
    sb.from('orders').select('*, order_items(*)').order('created_at', { ascending: false }).limit(300),
    sb.rpc('get_booking_info'),
    state.role === 'student' ? sb.rpc('get_my_delivery_otps') : Promise.resolve({ data: [], error: null }),
    sb.rpc('get_game_config', { p_section: state.section || 'rice' }),
    state.role === 'student' ? sb.rpc('get_my_game_reward', { p_section: state.section || 'rice' }) : Promise.resolve({ data: null, error: null }),
    sb.rpc('get_section_config'),
    sb.rpc('get_portal_notice'),
    sb.from('order_reviews').select('*'),
    sb.rpc('get_profit_totals'),
    state.role === 'student' ? Promise.resolve({ data: null, error: { message: 'skip' } }) : sb.rpc('get_earnings_summary'),
    sb.from('promotions').select('*').order('position').order('created_at', { ascending: false }),
    state.role === 'student' && state.page === 'reviews' ? sb.rpc('get_all_reviews').then(r => r.error ? sb.rpc('get_today_reviews') : r) : Promise.resolve({ data: null, error: { message: 'skip' } }),
    state.role === 'admin' ? sb.rpc('admin_list_reviews') : Promise.resolve({ data: null, error: { message: 'skip' } }),
    sb.rpc('get_reviews_enabled'),
  ]);
  const info = fail(booking);
  setServerClock(Date.parse(info.server_now) - Date.now());
  setShifts([{ open: tm(info.open_t), close: tm(info.close_t), dStart: tm(info.deliver_start), dEnd: tm(info.deliver_end) }]);
  fail(shifts);
  const menuItems = fail(menu).map(m => ({ ...mapItem(m), business: m.business || 'food' }));
  // Drinks are delivered through the same student menu, even though older rows
  // use business='drinks'. Normalize both businesses into the food storefront.
  const foodRows = menuItems.filter(item => item.business === 'food' || item.business === 'drinks').map(item => ({ ...item, business: 'food', section: item.section === 'bakery' ? 'juices' : item.section }));
  state.menu = foodRows.filter(item => !isComboRow(item));
  state.combos = foodRows.filter(isComboRow);   // combos live beside the section menus, not inside them
  pruneCarts();
  const sectionConfig = fail(sectionResult).map(x => ({ ...x, position: Number(x.position), discount_step: Number(x.discount_step), order_step: Number(x.order_step) }));
  if (sectionConfig.length) {
    const fallback = [{ section: 'rice', position: 1, discount_step: 0, order_step: 10, enabled: true }, { section: 'maggie', position: 2, discount_step: 0, order_step: 10, enabled: false }, { section: 'juices', position: 3, discount_step: 0, order_step: 10, enabled: false }];
    // Older databases returned only enabled sections. Treat missing rows as
    // disabled so the first enabled section—not the legacy Food fallback—opens.
    if (!(state.sectionsHold > Date.now())) state.sections = fallback.map(base => {
      const found = sectionConfig.find(x => x.section === base.section);
      return found ? { ...base, ...found } : { ...base, enabled: false };
    });
  }
  const otpMap = Object.fromEntries(fail(otpResult).map(x => [x.order_id, x.otp]));
  // Reviews and the notice are optional during rollout; missing migrations
  // must not prevent the student or staff dashboard from starting.
  const reviewMap = Object.fromEntries((reviewsResult?.error ? [] : (reviewsResult.data || [])).map(r => [r.order_id, { rating: r.rating, improvement: r.improvement, createdAt: r.created_at }]));
  state.orders = fail(orders).map(o => mapOrder(o, otpMap, reviewMap));
  state.gameConfig = { ...fail(gameConfigResult), enabled: false };   // game paused (GAME_PAUSED in store.js)
  state.portalNotice = noticeResult?.error ? { enabled: false, text: '' } : (noticeResult.data || { enabled: false, text: '' });
  state.profitTotals = profitResult?.error ? [] : (profitResult.data || []);
  // Ledger totals are permanent. Until the migration is applied the old calculation keeps working (ledger = null).
  if (state.role !== 'student') state.ledger = ledgerResult?.error ? null : (ledgerResult.data || []).map(r => ({ section: r.section, orders: Number(r.delivered_orders), items: Number(r.items), paid: Number(r.paid), game: Number(r.game_discount), admin: Number(r.admin_share), delivery: Number(r.delivery_fee), rider: Number(r.rider_share) }));
  if (state.role === 'admin' && !adminReviewResult?.error) state.adminReviews = (adminReviewResult.data || []).map(r => ({ id: r.review_id, rating: Number(r.rating), text: r.improvement || '', items: r.item_names || '', createdAt: r.created_at, admin: !!r.added_by_admin }));
  state.reviewsOn = reviewsFlag?.error ? true : reviewsFlag.data !== false;   // before the SQL is run, reviews simply stay on
  state.promos = promoResult?.error ? [] : (promoResult.data || []).map(mapPromo);
  if (state.role === 'student' && state.page === 'reviews' && !yReviewResult?.error) state.yReviews = (yReviewResult.data || []).map(r => ({ id: r.review_id, rating: Number(r.rating), text: r.improvement, items: r.item_names, createdAt: r.created_at, date: r.review_date, reviewer: r.reviewer }));
  state.gamePlayed = !!state.gameConfig.played;
  const reward = fail(gameRewardResult);
  state.pendingGameReward = reward ? { id: reward.id, hit: reward.hit, bullseye: reward.bullseye, accuracy: Number(reward.accuracy), scorePercent: Number(reward.score_percent ?? Number(reward.accuracy) * 100), arrows: reward.arrows, arrowRewards: Array.isArray(reward.arrow_rewards) ? reward.arrow_rewards.map(Number) : [], minDiscount: Number(reward.min_discount), maxDiscount: Number(reward.max_discount), discount: reward.discount == null ? null : Number(reward.discount) } : null;
  return JSON.stringify([state.menu, state.orders, state.sections, state.gameConfig, state.pendingGameReward, state.profitTotals, state.ledger, state.promos, state.yReviews, state.adminReviews, SHIFTS.map(s => s.book + s.del)]);
}

/* ---- ordering ---- */
export async function startGame(section = state.section || 'rice') { return fail(await sb.rpc('start_game', { p_section: section })); }
export async function saveGameConfig(config) { return fail(await sb.rpc('save_game_config', { p_enabled: config.enabled, p_min_discount: config.minDiscount, p_max_discount: config.maxDiscount, p_target_speed: config.targetSpeed })); }
export async function savePortalNotice(notice) { return fail(await sb.rpc('save_portal_notice', { p_enabled: notice.enabled, p_text: notice.text })); }
export async function submitReview(orderId, rating, improvement) { return fail(await sb.rpc('submit_order_review', { p_order: orderId, p_rating: rating, p_improvement: improvement })); }
export async function grantGameReplay(phone) { return fail(await sb.rpc('grant_game_replay', { p_phone: phone })); }
export async function grantGameReplayAll() { return fail(await sb.rpc('grant_game_replay_all')); }
export const submitGame = (id, { hit, shots, playMs }) => sb.rpc('submit_roach_game', { p_id: id, p_hit: !!hit, p_attempt: shots, p_played_ms: Math.round(playMs) }).then(fail);
export async function placeOrder({ key, items, customer, challengeId }) {
  return fail(await sb.rpc('place_order', {
    p_key: key, p_items: items.map(({ id, qty }) => ({ id, qty })),
    p_details: { name: customer.name, phone: customer.phone, block: customer.block, room: customer.room, note: customer.orderNote || '', business: state.business || 'food', section: state.section || 'rice', maggie_vegetables: false }, p_challenge: challengeId || '00000000-0000-0000-0000-000000000000',
  }));
}

export async function placeStoreOrder(key, promoId, customer) {
  return fail(await sb.rpc('place_store_order', { p_key: key, p_promo: promoId, p_details: { name: customer.name, phone: customer.phone, block: customer.block, room: customer.room } }));
}
export async function setStoreStatus(code, status) { fail(await sb.rpc('admin_set_order_status', { p_id: uuidOf(code), p_status: status })); }
export async function completeStoreOrder(code, otp, note) {
  const result = fail(await sb.rpc('admin_complete_order', { p_id: uuidOf(code), p_otp: otp, p_note: note || '' }));
  if (!result?.ok) throw new Error(result?.message || 'That OTP is incorrect.');
  return result;
}

/* ---- orders (admin / delivery) ---- */
const uuidOf = code => state.orders.find(o => o.id === code)?.uuid;
export async function setStatus(code, status) { fail(await sb.rpc('set_food_order_status', { p_id: uuidOf(code), p_status: status })); }
export async function cancelMyOrder(code) { fail(await sb.rpc('cancel_my_order', { p_id: uuidOf(code) })); }
export async function verifyDeliveryOtp(code, otp) {
  const result = fail(await sb.rpc('verify_delivery_otp', { p_id: uuidOf(code), p_otp: otp }));
  if (!result?.ok) throw new Error(result?.message || 'That OTP is incorrect.');
  return result;
}
export async function setAgent(code, agent) { fail(await sb.rpc('set_order_agent', { p_id: uuidOf(code), p_agent: agent })); }

/* ---- menu (admin) ---- */
const PHOTO_BUCKET = 'food-photos';
async function uploadPhoto(blob) {
  const path = `${crypto.randomUUID()}.jpg`;
  fail(await sb.storage.from(PHOTO_BUCKET).upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000' }));
  return sb.storage.from(PHOTO_BUCKET).getPublicUrl(path).data.publicUrl;
}
const dropPhoto = url => { const m = String(url || '').match(new RegExp(`/${PHOTO_BUCKET}/([^/?]+)$`)); if (m) sb.storage.from(PHOTO_BUCKET).remove([m[1]]); };
/** photo: undefined = keep, null = remove, Blob = new upload */
export async function saveMenuItem(id, { name, desc, price, stock, section }, photo) {
  const patch = { name, description: desc, price, stock, daily_stock_limit: stock, section };
  const old = findMenuItem(id)?.image;
  if (photo !== undefined) { patch.image = photo ? await uploadPhoto(photo) : null; }
  // Menu items are stored in the unified food catalogue. Older staff profiles
  // may still carry business='drinks', which otherwise makes delivery edits
  // silently miss the row or fail the RLS policy.
  fail(await sb.from('menu_items').update(patch).eq('id', id).eq('business', 'food'));
  if (photo !== undefined) dropPhoto(old);
}
export async function addMenuItem({ name, desc, price, stock, section }, photo) {
  const image = photo ? await uploadPhoto(photo) : null;
  fail(await sb.from('menu_items').insert({ name, description: desc, price, stock, daily_stock_limit: stock, image, is_available: false, business: 'food', section }));
}
export async function addCombo({ a, b, price, section }) {
  fail(await sb.from('menu_items').insert({ name: `${a.name} + ${b.name}`, description: comboTag(a.id, b.id), price, stock: 999, daily_stock_limit: 999, image: null, is_available: false, business: 'food', section }));
}
export async function deleteMenuItem(id) {
  const old = state.menu.find(x => x.id === id)?.image;
  fail(await sb.from('menu_items').delete().eq('id', id).eq('business', 'food')); dropPhoto(old);
}
export async function setTodayMeal(id) { fail(await sb.rpc('set_today_meal', { p_id: id })); }
export async function setSectionItemAvailable(id, available) { fail(await sb.rpc('set_section_item_available', { p_id: id, p_available: available })); }
/** Maggie items (the bowl and its customizations) are switched on and off one by one. Older databases' set_section_item_available
    switched every other Maggie item off, so these write the flag directly. */
export async function setItemAvailableDirect(id, available) { fail(await sb.from('menu_items').update({ is_available: !!available }).eq('id', id).eq('business', 'food')); }
export async function patchItem(id, patch) {
  const update = Object.hasOwn(patch, 'stock') ? { ...patch, daily_stock_limit: patch.stock } : patch;
  fail(await sb.from('menu_items').update(update).eq('id', id).eq('business', 'food'));
}
export async function saveShifts(list) {
  const x = list[0];
  fail(await sb.from('shift_config').update({ open_t: hhmm(x.open), close_t: hhmm(x.close), deliver_start: hhmm(x.dStart), deliver_end: hhmm(x.dEnd) }).eq('id', 1));
}
export async function saveSections(sections) { fail(await sb.rpc('save_section_config', { p_sections: sections })); }
export async function clearSectionOrders(section) { return fail(await sb.rpc('clear_section_orders', { p_section: section })); }

/* ---- promotions (admin) ---- */
export const mapPromo = p => ({ id: p.id, title: p.title, desc: p.description || '', image: p.image || '', price: p.price == null ? null : Number(p.price), regular: p.regular_price == null ? null : Number(p.regular_price), cta: p.cta_label || 'Order now', url: p.cta_url || '', active: p.is_active !== false, starts: p.starts_at || null, ends: p.ends_at || null, position: p.position || 0 });
/** photo: undefined = keep, null = remove, Blob = new upload */
export async function savePromotion(id, d, photo) {
  const row = { title: d.title, description: d.desc, price: d.price, regular_price: d.regular, cta_label: d.cta, cta_url: d.url || null, is_active: d.active, starts_at: d.starts, ends_at: d.ends };
  if (photo !== undefined) row.image = photo ? await uploadPhoto(photo) : null;
  const old = state.promos.find(x => x.id === id)?.image;
  if (id) fail(await sb.from('promotions').update(row).eq('id', id)); else fail(await sb.from('promotions').insert(row));
  if (id && photo !== undefined) dropPhoto(old);
}
export async function setReviewsEnabled(on) { return fail(await sb.rpc('set_reviews_enabled', { p_on: !!on })); }
export async function clearStoreOrders() { return Number(fail(await sb.rpc('admin_clear_store_orders'))) || 0; }
export async function deletePromotion(id) {
  const old = state.promos.find(x => x.id === id)?.image;
  fail(await sb.from('promotions').delete().eq('id', id)); dropPhoto(old);
}
export const togglePromotion = async (id, active) => fail(await sb.from('promotions').update({ is_active: active }).eq('id', id));

/* ---- app version gate ---- */
export async function getAppVersionConfig() {
  const { data, error } = await sb.rpc('get_app_version_config');
  if (error) throw new Error(error.message);
  const r = Array.isArray(data) ? data[0] : data;
  return r ? { latest: Number(r.latest_version_code) || 0, min: Number(r.min_version_code) || 0, url: r.update_url || '' } : null;
}
export const setAppVersionConfig = async ({ latest, min, url }) => fail(await sb.rpc('set_app_version_config', { p_latest: latest, p_min: min, p_url: url || null }));

/* ---- reviews (admin) ---- */
export const addReview = async (item, rating, text, at) => fail(await sb.rpc('admin_add_review', { p_item: item, p_rating: rating, p_text: text, p_at: at }));
export const deleteReview = async id => fail(await sb.rpc('admin_delete_review', { p_id: id }));
export const clearReviews = async () => fail(await sb.rpc('admin_clear_reviews'));

/* ---- background order alerts (APK) ---- */
export const registerAlertDevice = async () => fail(await sb.rpc('register_alert_device'));
export const revokeAlertDevice = async token => { try { await sb.rpc('revoke_alert_device', { p_token: token }); } catch { /* best effort */ } };
export const backend = { url: import.meta.env.VITE_SUPABASE_URL, key: import.meta.env.VITE_SUPABASE_ANON_KEY };

/** pairs = [[itemId, position]]. Position 1 = first on the menu. */
export async function setMenuOrder(pairs) {
  const results = await Promise.all(pairs.map(([id, n]) => sb.from('menu_items').update({ sort_order: n }).eq('id', id).eq('business', 'food')));
  const bad = results.find(r => r.error);
  if (bad) throw new Error(/sort_order/.test(bad.error.message) ? 'Run the latest SQL update (menu order) in Supabase first.' : bad.error.message);
}
