import { BANKS } from '@/core/bank-names';
import { cleanDomain } from '@/core/sms-ai';
import { MERCHANT_DOMAINS } from '@/core/merchants';

/** Known merchant and bank sites. Others must at least be a plain website host (see `cleanDomain`); the request only ever goes to Google's icon service, never to the site itself. */
const ALLOWED = new Set<string>([...MERCHANT_DOMAINS, ...BANKS.map(bank => bank.domain)]);

const ONE_HOUR = 60 * 60;
const ONE_WEEK = ONE_HOUR * 24 * 7;

/** Fetches a site icon; null when there isn't one. Google answers unknown sites with a 404 plus a generic globe. */
async function fetchIcon(domain: string): Promise<Response | null> {
  const response = await fetch(`https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`, {
    signal: AbortSignal.timeout(5000),
  }).catch(() => null);
  return response?.ok && (response.headers.get('content-type') ?? '').startsWith('image/') ? response : null;
}

/**
 * Serves a site's icon through our own server so the browser never contacts the icon service directly,
 * and so it can be cached by the CDN. Responds 404 when there is no usable icon; the UI then falls back.
 */
export async function GET(_request: Request, ctx: RouteContext<'/api/logo/[domain]'>) {
  const { domain } = await ctx.params;
  if (!ALLOWED.has(domain) && cleanDomain(domain) !== domain) return new Response('Unknown domain', { status: 404 });

  // The icon service occasionally fails for a site it normally serves, so try twice.
  let upstream = await fetchIcon(domain);
  if (!upstream) upstream = await fetchIcon(domain);
  // Cache misses briefly so a flaky miss doesn't hide a logo for a week.
  if (!upstream) return new Response('No logo', { status: 404, headers: { 'Cache-Control': `public, max-age=${ONE_HOUR}` } });
  const type = upstream.headers.get('content-type') ?? 'image/png';

  return new Response(await upstream.arrayBuffer(), {
    headers: { 'Content-Type': type, 'Cache-Control': `public, max-age=${ONE_WEEK}, stale-while-revalidate=${ONE_WEEK}` },
  });
}
