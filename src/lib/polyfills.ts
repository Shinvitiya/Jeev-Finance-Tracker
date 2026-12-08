import { uuidFromBytes } from '@/core/ids';

/**
 * `crypto.randomUUID` is missing on non-secure origins, such as a phone opening the dev server over plain http. Neon's auth
 * client calls it the moment it is imported, which would stop the whole app from loading there, so add it before that
 * import runs. Import this module first. It does nothing where the function already exists.
 */
if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.randomUUID !== 'function') {
  Object.defineProperty(globalThis.crypto, 'randomUUID', {
    configurable: true,
    writable: true,
    value: () => uuidFromBytes(globalThis.crypto.getRandomValues(new Uint8Array(16))),
  });
}
