/** Which install flow to show. `null` means a device we don't guide (desktop): Jeev is built for phones. */
export type InstallPlatform = 'ios' | 'android';

/** Reads the platform from the user agent. iPadOS reports a Mac user agent, so a touch-screen "Macintosh" counts as iOS. */
export function detectInstallPlatform(userAgent: string, maxTouchPoints = 0): InstallPlatform | null {
  if (/android/i.test(userAgent)) return 'android';
  if (/iphone|ipad|ipod/i.test(userAgent)) return 'ios';
  if (/macintosh/i.test(userAgent) && maxTouchPoints > 1) return 'ios';
  return null;
}

/**
 * Whether Settings should offer the "add to home screen" help: on a phone, and not once Jeev is installed (running inside
 * the installed app) or the person has said they already added it. Unlike the popup, "Not now" does not hide it: this is
 * where someone who dismissed the popup comes back.
 */
export function shouldShowInstallHelp({ platform, standalone, hidden }: {
  platform: InstallPlatform | null;
  standalone: boolean;
  hidden: boolean;
}): boolean {
  return platform != null && !standalone && !hidden;
}

/** How long "Not now" keeps the prompt away. */
export const INSTALL_SNOOZE_MS = 7 * 24 * 60 * 60 * 1000;

/** Offer to install only in a mobile browser tab, never inside the installed app, and not again soon after "Not now". */
export function shouldOfferInstall({ platform, standalone, dismissedAt, now }: {
  platform: InstallPlatform | null;
  standalone: boolean;
  dismissedAt: number | null;
  now: number;
}): boolean {
  if (!platform || standalone) return false;
  return dismissedAt == null || now - dismissedAt >= INSTALL_SNOOZE_MS;
}
