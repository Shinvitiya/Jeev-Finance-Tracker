import { useSyncExternalStore } from 'react';
import { detectInstallPlatform, shouldShowInstallHelp, type InstallPlatform } from '@/core/install-platform';

const HIDDEN_KEY = 'jeev.install.helpHidden';
const CHANGED = 'jeev:install-help-changed';

/** True inside the installed app (launched from the home screen), on iOS and on browsers that report display-mode. */
export function isStandalone(): boolean {
  return window.matchMedia('(display-mode: standalone)').matches
    || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

function hiddenFlag(): boolean {
  try { return localStorage.getItem(HIDDEN_KEY) === '1'; } catch { return false; }
}

/** The facts the help depends on, as one string so React can tell when they change: "platform|standalone|hidden". */
function read(): string {
  const platform = detectInstallPlatform(navigator.userAgent, navigator.maxTouchPoints) ?? '';
  return [platform, isStandalone() ? 'standalone' : '', hiddenFlag() ? 'hidden' : ''].join('|');
}

function subscribe(onChange: () => void): () => void {
  const display = window.matchMedia('(display-mode: standalone)');
  window.addEventListener(CHANGED, onChange);
  window.addEventListener('storage', onChange);
  display.addEventListener('change', onChange);
  return () => {
    window.removeEventListener(CHANGED, onChange);
    window.removeEventListener('storage', onChange);
    display.removeEventListener('change', onChange);
  };
}

/** Whether this is an iPhone or iPad, where the screen lock is Face ID. False on the server and until the page is in the browser. */
export function useIsApple(): boolean {
  return useSyncExternalStore(subscribe, () => detectInstallPlatform(navigator.userAgent, navigator.maxTouchPoints) === 'ios', () => false);
}

/** "I already added it": hides the Settings help in this browser. Inside the installed app it is hidden anyway. */
export function hideInstallHelp(): void {
  try { localStorage.setItem(HIDDEN_KEY, '1'); } catch { /* private browsing: it just stays visible */ }
  window.dispatchEvent(new Event(CHANGED));
}

/**
 * Whether to show "Add to Home Screen" help in Settings, and the visitor's platform. Not known on the server, so it is
 * hidden until the page is in the browser. Jeev can only tell it is installed from inside the installed app: a browser
 * tab cannot see whether the home-screen copy exists, which is why there is also the "I already added it" button.
 */
export function useInstallHelp(): { platform: InstallPlatform | null; show: boolean } {
  const [platform, standalone, hidden] = useSyncExternalStore(subscribe, read, () => '||').split('|');
  const known = (platform || null) as InstallPlatform | null;
  return { platform: known, show: shouldShowInstallHelp({ platform: known, standalone: standalone === 'standalone', hidden: hidden === 'hidden' }) };
}
