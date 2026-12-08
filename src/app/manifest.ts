import type { MetadataRoute } from 'next';

/** Web app manifest: lets Jeev be installed to the home screen and open full-screen like a native app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'Jeev',
    short_name: 'Jeev',
    description: 'Personal finance ledger for Sri Lankan bank accounts and cards',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#0b0b0c',
    theme_color: '#0b0b0c',
    categories: ['finance'],
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    // Long-press the home-screen icon for these.
    shortcuts: [
      { name: 'Add transaction', short_name: 'Add', url: '/transaction/new', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
      { name: 'Activity', url: '/activity', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
    ],
  };
}
