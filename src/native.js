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
    return r.needsPermission ? 'permission' : 'installing';
  } finally { handle.remove(); }
}
