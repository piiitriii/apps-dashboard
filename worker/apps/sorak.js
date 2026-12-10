// Sorak runs on Firebase. This reads totals only, with a read-only service account kept in the
// Cloudflare secret SORAK_SERVICE_ACCOUNT. No names, emails or locations leave this file.
const DAY = 86400000;
const CACHE_MS = 5 * 60000; // keeps Firebase reads low
const fmt = (n) => Number(n).toLocaleString('en-MY');
const dayOf = (t) => new Date(t + 8 * 3600000).toISOString().slice(0, 10); // Malaysia time
const shortDay = (d) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const b64 = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64text = (obj) => b64(new TextEncoder().encode(JSON.stringify(obj)));
const SETUP = 'Not connected yet. Add the SORAK_SERVICE_ACCOUNT secret in Cloudflare.';
let cache = null;

async function accessToken(account) {
  const now = Math.floor(Date.now() / 1000);
  const claims = b64text({ alg: 'RS256', typ: 'JWT' }) + '.' + b64text({
    iss: account.client_email, aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600,
    scope: 'https://www.googleapis.com/auth/datastore https://www.googleapis.com/auth/identitytoolkit'
  });
  const der = Uint8Array.from(atob(account.private_key.replace(/-----[^-]+-----|\s/g, '')), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(claims)));
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: claims + '.' + b64(sig) })
  });
  if (!res.ok) throw new Error('token ' + res.status);
  return (await res.json()).access_token;
}

async function call(url, token, body) {
  const res = await fetch(url, {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(10000)
  });
  if (!res.ok) throw new Error(res.status + ' ' + (await res.text()).slice(0, 300));
  return res.json();
}

async function count(project, token, collectionId, { everywhere = false, status } = {}) {
  const query = { from: [{ collectionId, allDescendants: everywhere }] };
  if (status) query.where = { fieldFilter: { field: { fieldPath: 'status' }, op: 'EQUAL', value: { stringValue: status } } };
  const out = await call(`https://firestore.googleapis.com/v1/projects/${project}/databases/(default)/documents:runAggregationQuery`, token,
    { structuredAggregationQuery: { structuredQuery: query, aggregations: [{ alias: 'n', count: {} }] } });
  return Number(out[0].result.aggregateFields.n.integerValue);
}

async function users(project, token) {
  const all = [];
  let page = '';
  for (let i = 0; i < 20; i++) { // up to 20,000 accounts
    const out = await call(`https://identitytoolkit.googleapis.com/v1/projects/${project}/accounts:batchGet?maxResults=1000${page && '&nextPageToken=' + encodeURIComponent(page)}`, token);
    all.push(...(out.users || []));
    page = out.nextPageToken || '';
    if (!page) return { all, partial: false };
  }
  return { all, partial: true };
}

export function summarise(list, now) {
  // supporters on the web page sign in anonymously: no email and no sign-in provider
  const real = list.filter((u) => u.email || (u.providerUserInfo || []).length);
  const lastSeen = (u) => Math.max(Number(u.lastLoginAt) || 0, Date.parse(u.lastRefreshAt || '') || 0);
  const active = (ms) => real.filter((u) => lastSeen(u) > now - ms).length;
  const daily = [];
  for (let i = 29; i >= 0; i--) {
    const day = dayOf(now - i * DAY);
    daily.push({ label: shortDay(day), n: real.filter((u) => dayOf(Number(u.createdAt)) === day).length });
  }
  const google = real.filter((u) => (u.providerUserInfo || []).some((p) => p.providerId === 'google.com')).length;
  return { runners: real.length, supporters: list.length - real.length, active1: active(DAY), active7: active(7 * DAY), active30: active(30 * DAY), google, daily };
}

export default {
  id: 'sorak',
  name: 'Sorak',
  async load(env) {
    if (cache && Date.now() - cache.at < CACHE_MS) return cache.data;
    let account;
    try { account = JSON.parse(env.SORAK_SERVICE_ACCOUNT); } catch {}
    if (!account?.private_key || !account.client_email || !account.project_id) throw Object.assign(new Error('setup'), { setup: SETUP });
    const project = account.project_id, token = await accessToken(account);
    const [u, runs, live, cheers, activities] = await Promise.all([
      users(project, token),
      count(project, token, 'runs'),
      count(project, token, 'runs', { status: 'active' }),
      count(project, token, 'cheers', { everywhere: true }),
      count(project, token, 'history', { everywhere: true })
    ]);
    const s = summarise(u.all, Date.now());
    const data = {
      tiles: [
        { label: 'Accounts', value: fmt(s.runners) + (u.partial ? '+' : ''), note: fmt(s.google) + ' use Google' },
        { label: 'Active today', value: fmt(s.active1), note: 'last 24 hours' },
        { label: 'Active this week', value: fmt(s.active7), note: fmt(s.active30) + ' in 30 days' },
        { label: 'Supporters', value: fmt(s.supporters), note: 'web page, no account' },
        { label: 'Live now', value: fmt(live), note: 'runs in progress' },
        { label: 'Activities saved', value: fmt(activities), note: 'in runner histories' },
        { label: 'Shared runs', value: fmt(runs), note: 'not yet cleaned up' },
        { label: 'Cheers', value: fmt(cheers), note: 'not yet cleaned up' }
      ],
      charts: [{ title: 'New accounts per day', type: 'columns', data: s.daily }],
      tables: [],
      links: [{ label: 'Firebase console', url: `https://console.firebase.google.com/project/${project}/overview`, note: 'usage, errors and quota' }]
    };
    cache = { at: Date.now(), data };
    return data;
  }
};
