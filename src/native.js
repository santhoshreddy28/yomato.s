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
