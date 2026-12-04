// Mobile (Capacitor) integration: status bar, Android back button and optional push notifications.
// All calls are no-ops in a normal browser or the desktop app.
import { api } from './api';

type Cap = { isNativePlatform?: () => boolean; getPlatform?: () => string; Plugins?: Record<string, any> };

function cap(): Cap | undefined {
  return (window as unknown as { Capacitor?: Cap }).Capacitor;
}

export function isNative() {
  return !!cap()?.isNativePlatform?.();
}

export function initNative() {
  const c = cap();
  if (!c?.isNativePlatform?.()) return;
  document.documentElement.classList.add('native', 'platform-' + c.getPlatform?.());
  const { StatusBar, App } = c.Plugins || {};
  StatusBar?.setOverlaysWebView?.({ overlay: false }).catch?.(() => {});
  App?.addListener?.('backButton', ({ canGoBack }: { canGoBack: boolean }) => {
    if (canGoBack) window.history.back(); else App.exitApp();
  });
}

/**
 * Registers this phone for push notifications (needs Firebase for Android / APNs for iOS,
 * see docs/MOBILE.md). Called after sign-in when the community turned push on.
 */
export async function registerPush() {
  const c = cap();
  const Push = c?.Plugins?.PushNotifications;
  if (!c?.isNativePlatform?.() || !Push || localStorage.getItem('cn.pushEnabled') !== '1') return;
  try {
    const perm = await Push.requestPermissions();
    if (perm.receive !== 'granted') return;
    Push.addListener('registration', (t: { value: string }) => {
      api.put('/api/auth/me', { pushToken: t.value, pushPlatform: c.getPlatform?.() === 'ios' ? 'IOS' : 'ANDROID' }).catch(() => {});
    });
    Push.addListener('pushNotificationActionPerformed', (a: any) => {
      const link = a?.notification?.data?.link;
      if (link) window.location.hash = '/' + (link === 'requests' ? 'maintenance' : link);
    });
    await Push.register();
  } catch { /* push not configured */ }
}
