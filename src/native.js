// Everything that only matters inside the Android app (Capacitor) or around it.
export const isNativeApp = !!(typeof window !== 'undefined' && window.Capacitor?.isNativePlatform?.());
/** Where the APK is hosted. Override with VITE_APK_URL (e.g. a GitHub release link). */
export const apkUrl = import.meta.env.VITE_APK_URL || './downloads/yomato.apk';

/** True only when the APK really exists, so the download button never leads to a 404. */
export async function checkApk() {
  if (isNativeApp) return false;
  try { const r = await fetch(apkUrl, { method: 'HEAD', cache: 'no-store' }); return r.ok && !/text\/html/i.test(r.headers.get('content-type') || ''); }
  catch { return false; }
}

/** Status bar colour + hardware back button. `onBack()` returns true when it handled the press. */
export async function initNative(onBack) {
  if (!isNativeApp) return;
  try {
    const { StatusBar, Style } = await import('@capacitor/status-bar');
    await StatusBar.setStyle({ style: Style.Dark });
    await StatusBar.setBackgroundColor({ color: '#2a1b14' });
    await StatusBar.setOverlaysWebView({ overlay: false });
  } catch { /* plugin missing: cosmetic only */ }
  try {
    const { App } = await import('@capacitor/app');
    App.addListener('backButton', () => { if (!onBack()) App.exitApp(); });
  } catch { /* plugin missing: Android default (exit) */ }
}

/* In-app update prompt. The installed build number is compared with version.json, which the APK
   workflow publishes next to the APK. GitHub raw is used so it works from inside the app. */
const REPO = import.meta.env.VITE_GITHUB_REPO || 'santhoshreddy28/yomato.s';
export const UPDATE_APK_URL = `https://raw.githubusercontent.com/${REPO}/main/public/downloads/yomato.apk`;
export async function checkUpdate() {
  if (!isNativeApp) return null;
  try {
    const { App } = await import('@capacitor/app');
    const installed = parseInt((await App.getInfo()).build, 10) || 0;
    const r = await fetch(`https://raw.githubusercontent.com/${REPO}/main/public/downloads/version.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!r.ok) return null;
    const latest = await r.json();
    return latest.versionCode > installed ? latest : null;
  } catch { return null; }
}
/** Downloads inside the app and opens Android's installer. onProgress(percent). Resolves with a status string. */
export async function installUpdate(onProgress) {
  const Updater = window.Capacitor.registerPlugin('ApkUpdater');
  const handle = await Updater.addListener('progress', e => onProgress?.(e.percent));
  try {
    const r = await Updater.downloadAndInstall({ url: UPDATE_APK_URL });
    return r.needsPermission ? 'permission' : r.downloading ? 'busy' : 'installing';
  } finally { handle.remove(); }
}

/* ---------- alerts: native notifications inside the APK, the Web Notification API elsewhere ---------- */
let notifId = Math.floor(Date.now() / 1000) % 1000000, LN = null;
async function ln() { return LN || (LN = (await import('@capacitor/local-notifications')).LocalNotifications); }
/** Ask for permission and create the high-priority channel. Returns true when alerts can be shown. */
export async function initAlerts() {
  if (isNativeApp) {
    try {
      const L = await ln(); const st = await L.checkPermissions();
      const ok = st.display === 'granted' || (await L.requestPermissions()).display === 'granted';
      await L.createChannel({ id: 'orders', name: 'Order alerts', description: 'New orders and delivery updates', importance: 5, visibility: 1, vibration: true, sound: 'default', lights: true });
      return ok;
    } catch { return false; }
  }
  return typeof Notification !== 'undefined' && Notification.permission === 'granted';
}
export async function notify(title, body) {
  if (body && typeof body === 'object') body = body.body;
  body = String(body ?? '');
  if (isNativeApp) { try { const L = await ln(); await L.schedule({ notifications: [{ id: ++notifId % 2147483000, title, body, channelId: 'orders' }] }); } catch { /* ignore */ } return; }
  if (typeof Notification !== 'undefined' && Notification.permission === 'granted') { try { new Notification(title, { body }); } catch { /* ignore */ } }
}
/** Delivery riders: keep the app running in the background while they are online. */
export async function setOnline(on, cfg) {
  if (!isNativeApp) return false;
  try { const K = window.Capacitor.registerPlugin('KeepAlive'); await (on ? K.start(cfg || {}) : K.stop()); return on && !!cfg; } catch { return false; }
}

/** Installed build number (Android versionCode), or 0 when not inside the APK. */
export async function installedBuild() {
  if (!isNativeApp) return 0;
  try { const { App } = await import('@capacitor/app'); return parseInt((await App.getInfo()).build, 10) || 0; } catch { return 0; }
}
/**
 * Forced-update gate. `fetchConfig` returns { latest, min, url } from the database.
 * → { required: bool, optional: bool, url }. Never throws: on any failure the app simply keeps working.
 */
export async function checkVersionGate(fetchConfig) {
  const none = { required: false, optional: false, url: 'https://xomato.vercel.app' };
  if (!isNativeApp) return none;
  try {
    const [installed, cfg] = await Promise.all([installedBuild(), fetchConfig()]);
    if (!installed || !cfg) return none;
    return { required: cfg.min > 0 && installed < cfg.min, optional: cfg.latest > 0 && installed < cfg.latest, url: cfg.url || none.url };
  } catch { return none; }
}

/** Runs `cb` each time the app comes back to the foreground (APK only). */
export async function onAppResume(cb) {
  if (!isNativeApp) return;
  try { const { App } = await import('@capacitor/app'); App.addListener('appStateChange', s => { if (s.isActive) cb(); }); } catch { /* ignore */ }
}
