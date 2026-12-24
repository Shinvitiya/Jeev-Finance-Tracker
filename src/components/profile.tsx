'use client';

import { Camera, User } from 'lucide-react';
import Link from 'next/link';
import { useRef, useState } from 'react';
import { initialOf } from '@/core/profile';
import { removePhoto, setPhoto, useProfile } from '@/lib/profile';

/** The person's picture in a circle, or their initial without one. */
function Avatar({ className }: { className: string }) {
  const profile = useProfile();
  const initial = initialOf(profile);
  return (
    <span aria-hidden className={`flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-surface-alt font-medium text-ink ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- a picture kept on this device, already at its size */}
      {profile.photo ? <img src={profile.photo} alt="" className="size-full object-cover" /> : initial ?? <User className="size-1/2" strokeWidth={1.75} />}
    </span>
  );
}

/** At the top left of every main page. It opens Settings. */
export function ProfileButton() {
  return (
    <Link href="/settings" aria-label="Your profile and settings" className="relative shrink-0 rounded-full transition-transform after:absolute after:-inset-1 active:scale-95">
      <Avatar className="size-9 text-sm" />
    </Link>
  );
}

/** Who is using Jeev, at the top of Settings. The picture is changed by tapping it. */
export function ProfileHeading() {
  const { name, email, photo } = useProfile();
  const picker = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);

  async function choose(file: File | undefined) {
    if (!file) return;
    setError(null);
    try { await setPhoto(file); } catch { setError('That picture could not be used. Try another one.'); }
  }

  const link = 'relative text-muted after:absolute after:-inset-x-1 after:-inset-y-2.5 active:opacity-60';
  return (
    <section className="mb-6">
      <div className="flex items-center gap-4">
        <button type="button" onClick={() => picker.current?.click()} aria-label={photo ? 'Change your picture' : 'Add a picture'} className="relative shrink-0 rounded-full transition-transform active:scale-95">
          <Avatar className="size-16 text-2xl" />
          <span aria-hidden className="absolute -bottom-0.5 -right-0.5 flex size-6 items-center justify-center rounded-full bg-ink text-background ring-2 ring-background"><Camera size={13} strokeWidth={2} /></span>
        </button>
        <div className="min-w-0 flex-1">
          <p className="truncate text-base font-medium">{name ?? email ?? 'You'}</p>
          {name && email ? <p className="truncate text-sm text-muted">{email}</p> : null}
          <p className="mt-1 flex gap-4 text-xs">
            <button type="button" onClick={() => picker.current?.click()} className={link}>{photo ? 'Change picture' : 'Add a picture'}</button>
            {photo ? <button type="button" onClick={removePhoto} className={link}>Remove</button> : null}
          </p>
        </div>
        <input ref={picker} type="file" accept="image/*" hidden onChange={event => { void choose(event.target.files?.[0]); event.target.value = ''; }} />
      </div>
      {error ? <p role="alert" className="mt-3 text-sm text-expense">{error}</p> : null}
    </section>
  );
}
