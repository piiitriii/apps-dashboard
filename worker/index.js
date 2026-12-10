// My Apps Dashboard. The page is a static file in public/; this answers /api/admin (stats) and /api/plans.
import { loadAll } from './apps/index.js';
import { cleanItem } from './plans.js';
export { Plans } from './plans.js';

const json = (data, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });

async function sha256(text) {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// every change answers with the whole list, so the page is always up to date
async function plans(request, env, url) {
  const store = env.PLANS.get(env.PLANS.idFromName('main'));
  const method = request.method, id = Number(url.searchParams.get('id'));
  if (!['GET', 'POST', 'PUT', 'DELETE'].includes(method)) return json({ error: 'method' }, 405);
  if ((method === 'PUT' || method === 'DELETE') && !(Number.isInteger(id) && id > 0)) return json({ error: 'id' }, 400);
  if (method === 'DELETE') await store.remove(id);
  if (method === 'POST' || method === 'PUT') {
    const raw = await request.text();
    if (raw.length > 10000) return json({ error: 'size' }, 413);
    let item = null;
    try { item = cleanItem(JSON.parse(raw)); } catch {}
    if (!item) return json({ error: 'item' }, 400);
    if (method === 'PUT') await store.change(id, item);
    else if (!(await store.add(item))) return json({ error: 'full' }, 429);
  }
  return json({ items: await store.list() });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!['/api/admin', '/api/plans'].includes(url.pathname)) return new Response('Not found', { status: 404 });
    if (!env.DASH_KEY || env.DASH_KEY.length < 16) return json({ error: 'setup' }, 503);
    // the password travels in a header, never in the address
    const given = request.headers.get('X-Dash-Key') || '';
    if ((await sha256(given)) !== (await sha256(env.DASH_KEY))) return json({ error: 'key' }, 401);
    if (url.pathname === '/api/plans') return plans(request, env, url);
    if (request.method !== 'GET') return json({ error: 'method' }, 405);
    return json(await loadAll(env));
  }
};
