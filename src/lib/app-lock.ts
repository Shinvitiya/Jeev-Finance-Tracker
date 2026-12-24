'use client';

import { useSyncExternalStore } from 'react';
import { DEFAULT_LOCK_DELAY, fromBase64Url, lockDue, parseLock, personVerified, toBase64Url, type LockRecord } from '@/core/app-lock';

/*
 * The app lock: asks for Face ID (or the phone's passcode) before showing anything. It uses a passkey that only this device
 * checks, so it works offline and no server is involved. It hides the screen; it does not encrypt what is stored on the phone.
 *
 * `data-locked` on <html> hides every page (see globals.css). It is set here and not in a component, so nothing shows in the
 * moment before React draws the lock screen.
 */
const KEY = 'jeev.lock';
export type LockState = 'off' | 'locked' | 'open';

let lock: LockRecord | null = null;
let state: LockState | null = null;
let hiddenAt: number | null = null;
const listeners = new Set<() => void>();

function stored(): LockRecord | null {
  try { return parseLock(localStorage.getItem(KEY)); } catch { return null; }
}

function set(next: LockState): void {
  state = next;
  document.documentElement.toggleAttribute('data-locked', next === 'locked');
  listeners.forEach(notify => notify());
}

function store(record: LockRecord | null): void {
  if (record) localStorage.setItem(KEY, JSON.stringify(record));
  else localStorage.removeItem(KEY);
  lock = record;
}

/** Opening the app always starts locked. */
function current(): LockState {
  if (state === null) {
    lock = stored();
    state = lock ? 'locked' : 'off';
    document.documentElement.toggleAttribute('data-locked', state === 'locked');
  }
  return state;
}

function onVisibility(): void {
  if (!lock) return;
  const hidden = document.visibilityState === 'hidden';
  if (hidden) hiddenAt = Date.now();
  else if (state === 'open' && lockDue(hiddenAt, Date.now(), lock.afterMs)) set('locked');
  // Blank while out of sight, so the app switcher has nothing to show.
  document.documentElement.toggleAttribute('data-covered', hidden);
}

/** Another tab turned the lock on, off or changed it. */
function onStorage(event: StorageEvent): void {
  if (event.key !== KEY && event.key !== null) return;
  lock = stored();
  if (!lock) set('off');
  else if (state === 'off') set('open');
  else listeners.forEach(notify => notify());
}

function subscribe(notify: () => void): () => void {
  if (listeners.size === 0) {
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('storage', onStorage);
  }
  listeners.add(notify);
  return () => {
    listeners.delete(notify);
    if (listeners.size > 0) return;
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('storage', onStorage);
  };
}

export function useLockState(): LockState {
  return useSyncExternalStore(subscribe, current, () => 'off');
}

/** The lock's settings, or null when it is off. */
export function useLock(): LockRecord | null {
  return useSyncExternalStore(subscribe, () => { current(); return lock; }, () => null);
}

/** Whether this device can check who is holding it. False over plain http, where browsers switch this off. */
export async function canLock(): Promise<boolean> {
  try { return typeof PublicKeyCredential !== 'undefined' && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable(); } catch { return false; }
}

const random = (bytes: number) => crypto.getRandomValues(new Uint8Array(bytes));

/** Makes the passkey, which asks for Face ID once, and turns the lock on. Throws if it was cancelled. */
export async function turnOnLock(email: string): Promise<void> {
  const made = await navigator.credentials.create({
    publicKey: {
      challenge: random(32), rp: { name: 'Jeev' }, user: { id: random(16), name: 'Jeev app lock', displayName: 'Jeev app lock' },
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' }, attestation: 'none', timeout: 60_000,
    },
  });
  if (!made) throw new Error('No passkey was made');
  store({ credentialId: toBase64Url(new Uint8Array((made as PublicKeyCredential).rawId)), email, afterMs: DEFAULT_LOCK_DELAY });
  set('open');
}

export function turnOffLock(): void {
  store(null);
  set('off');
}

export function setLockDelay(afterMs: number): void {
  if (!lock) return;
  store({ ...lock, afterMs });
  listeners.forEach(notify => notify());
}

/** Keeps the password fallback on the account that is signed in, if someone else signs in on this phone. */
export function setLockEmail(email: string): void {
  if (lock && state === 'open' && lock.email !== email) {
    store({ ...lock, email });
    listeners.forEach(notify => notify());
  }
}

let asking: AbortController | null = null;

/** Asks the phone to check the person, and opens the app if it did. Asking again replaces a question still on screen. */
export async function unlock(): Promise<boolean> {
  if (!lock) return false;
  asking?.abort();
  const mine = asking = new AbortController();
  const answer = await navigator.credentials.get({
    signal: mine.signal,
    publicKey: { challenge: random(32), allowCredentials: [{ type: 'public-key', id: fromBase64Url(lock.credentialId), transports: ['internal'] }], userVerification: 'required', timeout: 60_000 },
  }) as PublicKeyCredential | null;
  if (!answer || !personVerified(new Uint8Array((answer.response as AuthenticatorAssertionResponse).authenticatorData))) return false;
  openLock();
  return true;
}

/** Opens the app. Only after the phone or the account's password has confirmed who it is. */
export function openLock(): void {
  hiddenAt = null;
  set('open');
}
