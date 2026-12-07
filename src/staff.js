// Staff authentication is handled by Supabase in deployed builds: the username is the
// part before "@" of the staff e-mail (admin → admin@yomato.in). Nothing secret is bundled.
const DOMAIN = import.meta.env.VITE_STAFF_EMAIL_DOMAIN || 'yomato.in';
export const staffEmail = username => { const u = String(username || '').trim().toLowerCase(); return u.includes('@') ? u : `${u}@${DOMAIN}`; };

// Demo mode (no Supabase configured) only ever unlocks in `npm run dev`, with throw-away logins.
const KEY = 'yomato.staff.';
const DEMO = { admin: { role: 'admin', password: 'admin123' }, delivery: { role: 'delivery', scope: 'food', password: 'delivery123' }, delivery1: { role: 'delivery', scope: 'juices', password: 'delivery123' } };
const get = k => { try { return sessionStorage.getItem(KEY + k); } catch { return null; } };
const set = (k, v) => { try { v == null ? sessionStorage.removeItem(KEY + k) : sessionStorage.setItem(KEY + k, v); } catch { /* ignore */ } };
/** Role (and delivery scope) of an already-unlocked demo session, or null. */
export function staffRoleFromSession() {
  if (get('admin') === '1') return { role: 'admin', scope: null };
  if (get('delivery') === '1') return { role: 'delivery', scope: get('scope') || 'food' };
  return null;
}
// Backwards-compatible guard used by the app shell before rendering a staff portal.
export const staffUnlocked = portal => staffRoleFromSession()?.role === portal;
export const staffLock = () => { set('admin', null); set('delivery', null); set('scope', null); };
export function staffLogin(username, password) {
  if (!import.meta.env.DEV) throw new Error('Staff sign-in needs the connected Supabase project.');
  const acct = DEMO[String(username).trim().toLowerCase()];
  if (!acct || acct.password !== password) throw new Error('Wrong username or password. Please try again.');
  staffLock(); set(acct.role, '1'); if (acct.scope) set('scope', acct.scope);
  return { role: acct.role, scope: acct.scope || null };
}
