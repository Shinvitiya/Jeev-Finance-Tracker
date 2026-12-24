'use client';

import { useSyncExternalStore } from 'react';
import { centreSquare, NO_PROFILE, parseProfile, signedInAs, type Profile } from '@/core/profile';

const KEY = 'jeev.profile';
/** Sharp at the largest size it is shown (64px) on a 3x screen, and only about 10 KB. */
const PHOTO_PX = 192;

let profile: Profile | null = null;
const listeners = new Set<() => void>();

function current(): Profile {
  if (!profile) {
    try { profile = parseProfile(localStorage.getItem(KEY)); } catch { profile = NO_PROFILE; }
  }
  return profile;
}

function save(next: Profile): void {
  localStorage.setItem(KEY, JSON.stringify(next));
  profile = next;
  listeners.forEach(notify => notify());
}

function subscribe(notify: () => void): () => void {
  listeners.add(notify);
  return () => { listeners.delete(notify); };
}

export function useProfile(): Profile {
  return useSyncExternalStore(subscribe, current, () => NO_PROFILE);
}

/** Remembers who signed in, so the right letter or picture shows the next time the app opens. */
export function rememberUser(user: { name?: string | null; email: string }): void {
  const next = signedInAs(current(), user);
  if (JSON.stringify(next) === JSON.stringify(current())) return;
  try { save(next); } catch {
    // Storage is full or off: it shows until the app closes.
    profile = next;
    listeners.forEach(notify => notify());
  }
}

/** Crops a picture to a small square and keeps it on this device. Throws if the file can't be read as a picture. */
export async function setPhoto(file: File): Promise<void> {
  const address = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = address;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = PHOTO_PX;
    const { x, y, side } = centreSquare(image.naturalWidth, image.naturalHeight);
    const paint = canvas.getContext('2d');
    if (!paint || !side) throw new Error('The picture could not be drawn');
    paint.imageSmoothingQuality = 'high';
    paint.drawImage(image, x, y, side, side, 0, 0, PHOTO_PX, PHOTO_PX);
    save({ ...current(), photo: canvas.toDataURL('image/jpeg', 0.85) });
  } finally { URL.revokeObjectURL(address); }
}

export function removePhoto(): void {
  save({ ...current(), photo: null });
}
