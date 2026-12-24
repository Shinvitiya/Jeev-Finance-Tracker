/** The app lock on this device. It holds no secret: the key stays in the phone's own keychain, and this only says which one. */
export interface LockRecord {
  /** The passkey made for the lock, base64url. */
  credentialId: string;
  /** Whose password opens the app when the phone can't check the person. */
  email: string;
  /** How long Jeev can be out of sight before it locks. */
  afterMs: number;
}

export const LOCK_DELAYS = [
  { ms: 0, label: 'Right away' }, { ms: 60_000, label: 'After 1 minute' }, { ms: 5 * 60_000, label: 'After 5 minutes' }, { ms: 15 * 60_000, label: 'After 15 minutes' },
] as const;
export const DEFAULT_LOCK_DELAY = 60_000;

/** Reads what was stored, or null when there is no lock or it can't be understood. */
export function parseLock(text: string | null): LockRecord | null {
  if (!text) return null;
  try {
    const { credentialId, email, afterMs } = JSON.parse(text) as Partial<LockRecord>;
    if (typeof credentialId !== 'string' || !/^[\w-]+$/.test(credentialId) || typeof email !== 'string' || !email) return null;
    return { credentialId, email, afterMs: LOCK_DELAYS.some(d => d.ms === afterMs) ? afterMs! : DEFAULT_LOCK_DELAY };
  } catch { return null; }
}

/** Whether coming back to the app should lock it. A clock that went backwards counts as too long. */
export function lockDue(hiddenAt: number | null, now: number, afterMs: number): boolean {
  if (hiddenAt === null) return false;
  return now < hiddenAt || now - hiddenAt >= afterMs;
}

/** Whether the phone says it checked the person (face, finger or passcode) and not just that someone tapped. WebAuthn, "authenticator data". */
export function personVerified(authenticatorData: Uint8Array): boolean {
  return authenticatorData.length >= 37 && (authenticatorData[32] & 0x04) !== 0;
}

export function toBase64Url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function fromBase64Url(text: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
}
