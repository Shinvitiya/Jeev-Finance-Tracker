import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

/** The key that protects stored secrets. It lives only in the server's environment, never in the database or the browser. */
function key(): Buffer {
  const secret = process.env.JEEV_SECRET;
  if (!secret || secret.length < 24) throw new Error('JEEV_SECRET is not set on the server');
  return createHash('sha256').update(secret).digest();
}

/** AES-256-GCM, so a changed or forged value fails to decrypt instead of returning garbage. */
export function encryptSecret(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key(), iv);
  const body = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  return ['v1', iv.toString('base64url'), cipher.getAuthTag().toString('base64url'), body.toString('base64url')].join('.');
}

export function decryptSecret(stored: string): string | null {
  const [version, iv, tag, body] = stored.split('.');
  if (version !== 'v1' || !iv || !tag || !body) return null;
  try {
    const decipher = createDecipheriv('aes-256-gcm', key(), Buffer.from(iv, 'base64url'));
    decipher.setAuthTag(Buffer.from(tag, 'base64url'));
    return Buffer.concat([decipher.update(Buffer.from(body, 'base64url')), decipher.final()]).toString('utf8');
  } catch {
    return null;
  }
}
