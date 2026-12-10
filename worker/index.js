// My Apps Dashboard. The page is a static file in public/; this answers /api/admin.
import { loadAll } from './apps/index.js';

const json = (data, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });

async function sha256(text) {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname !== '/api/admin') return new Response('Not found', { status: 404 });
    if (request.method !== 'GET') return json({ error: 'method' }, 405);
    if (!env.DASH_KEY || env.DASH_KEY.length < 16) return json({ error: 'setup' }, 503);
    // the password travels in a header, never in the address
    const given = request.headers.get('X-Dash-Key') || '';
    if ((await sha256(given)) !== (await sha256(env.DASH_KEY))) return json({ error: 'key' }, 401);
    return json(await loadAll(env));
  }
};
