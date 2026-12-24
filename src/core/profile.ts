/** Who uses Jeev on this device, remembered so the picture is there at once when the app opens, also without a connection. */
export interface Profile {
  name: string | null;
  email: string | null;
  /** A small picture chosen on this device, as a `data:` address. It isn't uploaded anywhere. */
  photo: string | null;
}

export const NO_PROFILE: Profile = { name: null, email: null, photo: null };

export function parseProfile(text: string | null): Profile {
  if (!text) return NO_PROFILE;
  try {
    const value = JSON.parse(text) as Partial<Profile> | null;
    const string = (v: unknown) => (typeof v === 'string' && v ? v : null);
    const photo = string(value?.photo);
    return { name: string(value?.name), email: string(value?.email), photo: photo?.startsWith('data:image/') ? photo : null };
  } catch { return NO_PROFILE; }
}

/** The profile once this person has signed in. Someone else's picture doesn't carry over. */
export function signedInAs(current: Profile, user: { name?: string | null; email: string }): Profile {
  const same = current.email === null || current.email === user.email;
  return { name: user.name?.trim() || null, email: user.email, photo: same ? current.photo : null };
}

/** The letter shown without a picture, or null when nothing is known yet. */
export function initialOf({ name, email }: Pick<Profile, 'name' | 'email'>): string | null {
  const first = [...(name ?? email ?? '').trim()][0];
  return first ? first.toLocaleUpperCase() : null;
}

/** The largest centred square of a picture, for cropping it to a circle. */
export function centreSquare(width: number, height: number): { x: number; y: number; side: number } {
  const side = Math.min(width, height);
  return { x: (width - side) / 2, y: (height - side) / 2, side };
}
