// Gives the free Vercel address the same entry points that the Cloudflare Worker
// gives 20261104.xyz. The API functions in /api do not pass through this file,
// except /api/local-food, which only exists on Cloudflare.
import { next, rewrite } from '@vercel/functions';
import { installLink } from './lib/install-link.mjs';

// This workers.dev address keeps working without the paid custom domain.
const FOOD_SERVICE = 'https://work-routine.shift-cal.workers.dev';
const KNOWN_VISITOR = /(?:^|;\s*)(?:__Host-work-routine-ready=1|__Host-shiftcal-(?:google|apple)=[^;]+)(?:;|$)/;

// The Hobby plan allows 12 Node.js functions and /api already has 12. A Node.js
// middleware counts as one more, so this file has to stay on the edge runtime.
export const config = { runtime: 'edge', matcher: ['/', '/install', '/api/local-food'] };

export async function localFood(request, send = fetch) {
  const url = new URL(request.url);
  const headers = new Headers({ Accept: 'application/json' });
  for (const name of ['cookie', 'content-type']) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  // The food service accepts votes from its own origin only. Translate ours and
  // leave every other origin as it is, so cross-site votes are still refused.
  const origin = request.headers.get('origin');
  if (origin) headers.set('origin', origin === url.origin ? FOOD_SERVICE : origin);
  const hasBody = !['GET', 'HEAD'].includes(request.method);
  try {
    const response = await send(FOOD_SERVICE + '/api/local-food' + url.search, {
      method: request.method,
      headers,
      body: hasBody ? await request.text() : undefined,
      redirect: 'manual',
      signal: AbortSignal.timeout(15000)
    });
    const result = new Headers({ 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
    for (const name of ['content-type', 'allow']) {
      const value = response.headers.get(name);
      if (value) result.set(name, value);
    }
    for (const cookie of response.headers.getSetCookie()) result.append('Set-Cookie', cookie);
    return new Response(response.body, { status: response.status, headers: result });
  } catch {
    return Response.json({ message: '연결이 지연되고 있어요. 잠시 후 다시 시도해 주세요.' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
}

export default function middleware(request) {
  const url = new URL(request.url);
  if (url.pathname === '/api/local-food') return localFood(request);
  if (url.pathname === '/install') return installLink(request);
  // New visitors see the introduction. Anyone who has opened or signed in to the
  // app before goes straight to their schedule.
  if (KNOWN_VISITOR.test(request.headers.get('cookie') || '') || url.searchParams.get('open') === 'bus-search') return next();
  return rewrite(new URL('/welcome.html' + url.search, url));
}
