// piiitriii.com: the 3D town home page, the gallery at /list and the hosted games.
// Counts come from the piiitriii Worker's Stats entrypoint: daily totals, plus a visit log (referrer, place, device, network, half the IP).
const fmt = (n) => Number(n).toLocaleString('en-MY');
const shortDay = (d) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const myDay = (t) => new Date(t + 8 * 3600000).toISOString().slice(0, 10); // Malaysia time
const PAGE = { town: '3D town (home)', list: 'Gallery (/list)', ring: 'Ringtone composer', bp: 'Bahasa Perkasa' };
const GAME = { rht: 'Rumah Hantu Tycoon', golf: 'Malaysia Mini Golf', fly: 'Fold & Fly', ria: 'Taman Ria Tycoon', ring: 'Ringtone composer', bp: 'Bahasa Perkasa', print: '3D prints shop', taman: 'Taman Ria Tycoon', jkkk: 'JKKK: Hantu Hunters' };

// Where visitors come from. The piiitriii Worker logs each page visit with its referrer, place, device and network, and half of the IP address.
const SOURCES = [
  [/(^|\.)facebook\.com$|^fb\.me$|^facebook$/, 'Facebook'], [/(^|\.)instagram\.com$|^instagram$/, 'Instagram'], [/(^|\.)tiktok\.com$|^tiktok$/, 'TikTok'],
  [/(^|\.)google\.[a-z.]+$|googlequicksearchbox|^google$/, 'Google'], [/(^|\.)bing\.com$/, 'Bing'], [/(^|\.)youtube\.com$|^youtube$/, 'YouTube'],
  [/^t\.co$|(^|\.)x\.com$|(^|\.)twitter\.com$/, 'X (Twitter)'], [/(^|\.)reddit\.com$/, 'Reddit'], [/whatsapp/, 'WhatsApp'], [/telegram|^t\.me$/, 'Telegram'],
  [/(^|\.)rumahhantu\.com$/, 'rumahhantu.com'], [/(^|\.)piiitriii\.com$/, 'Inside piiitriii.com']
];
const source = (r) => {
  const k = r.utm || r.ref;
  if (!k) return 'Direct (typed, bookmark or chat app)';
  for (const [re, name] of SOURCES) if (re.test(k)) return name;
  return k;
};
// big cloud companies: a visit from their network is almost always a test browser or a bot, not a person
const CLOUD = /google cloud|google llc|amazon|aws|microsoft|azure|digitalocean|ovh|hetzner|linode|akamai|oracle|alibaba|tencent|cloudflare|vultr|leaseweb|contabo|choopa|m247|datacamp|scaleway/i;
let regionNames = null;
try { regionNames = new Intl.DisplayNames(['en'], { type: 'region' }); } catch (e) {}
const country = (c) => { if (!c) return 'Unknown'; try { return (regionNames && regionNames.of(c)) || c; } catch (e) { return c; } };
const who = (r) => r.me ? 'You' : r.here ? 'Maybe you (same connection as you now)' : CLOUD.test(r.net || '') ? 'Test browser or bot' : 'Visitor';
const DEV = { phone: 'Phone', tablet: 'Tablet', computer: 'Computer' };
const tally = (list, f) => { const m = {}; for (const r of list) { const k = f(r); m[k] = (m[k] || 0) + 1; } return Object.entries(m).sort((a, b) => b[1] - a[1]).map(([label, n]) => ({ label, n })); };

export default {
  id: 'piiitriii',
  name: 'piiitriii.com',
  async load(env, request) {
    if (!env.PIII) throw Object.assign(new Error('setup'), { setup: 'Not connected yet: the PIII service binding is missing.' });
    const { now, rows } = await env.PIII.read(30);
    const today = myDay(now), week = myDay(now - 6 * 86400000);
    const sum = (f) => rows.filter(f).reduce((a, r) => a + r.n, 0);
    const by = (kind, from, names) => {
      const m = {};
      for (const r of rows) if (r.kind === kind && r.day >= from) m[r.k] = (m[r.k] || 0) + r.n;
      return Object.entries(m).sort((a, b) => b[1] - a[1]).map(([k, n]) => ({ label: names[k] || k, n }));
    };
    const daily = [];
    for (let i = 29; i >= 0; i--) {
      const day = myDay(now - i * 86400000);
      daily.push({ label: shortDay(day), n: sum((r) => r.kind === 'view' && r.day === day) });
    }
    const plays7 = by('play', week, GAME);
    // waitlists for games that aren't out yet; the emails stay in this private dashboard
    const WAIT = { jkkk: 'JKKK: Hantu Hunters', taman: 'Taman Ria Tycoon', sorak: 'Sorak' }, FROM = { trial: 'end of the free trial', 'trial-end': 'end of the free trial', 'trial-lock': 'a locked feature in the trial', town: 'town card', list: 'gallery card' };
    const lists = {};
    for (const app of Object.keys(WAIT)) { try { lists[app] = (await env.PIII.waitlist(app)).rows || []; } catch (e) { lists[app] = []; } }
    const when = (t) => new Date(t).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kuala_Lumpur' });
    const signups = Object.entries(lists).flatMap(([app, l]) => l.map((r) => ({ ...r, app }))).sort((a, b) => b.at - a.at);
    // visit log; missing until the piiitriii Worker has its visit log, so the rest still loads
    let vis = null, meLink = '';
    try {
      const viewerIp = request ? request.headers.get('cf-connecting-ip') || '' : '';
      vis = (await env.PIII.visits(30, viewerIp)).rows || [];
      meLink = await env.PIII.meLink();
    } catch (e) { vis = null; }
    const v7 = vis ? vis.filter((r) => r.at >= now - 7 * 86400000) : [];
    const people = v7.filter((r) => !r.me && !r.here && !CLOUD.test(r.net || ''));
    const visitTiles = vis ? [
      { label: 'Visits by other people', value: fmt(people.length), note: 'last 7 days, not you, no test browsers' },
      { label: 'Your own visits', value: fmt(v7.filter((r) => r.me || r.here).length), note: 'last 7 days, marked or same connection' },
      { label: 'Top source', value: people.length ? tally(people, source)[0].label : 'None yet', note: 'where other people came from, 7 days' }
    ] : [];
    const visitCharts = vis ? [
      { title: 'Where visitors came from (7 days, not you)', type: 'bars', data: tally(people, source) },
      { title: 'Visitor countries (7 days, not you)', type: 'bars', data: tally(people, (r) => country(r.country)) },
      { title: 'Phone or computer (7 days, not you)', type: 'bars', data: tally(people, (r) => DEV[r.dev] || 'Other') },
      { title: 'Who visited (7 days)', type: 'bars', data: tally(v7, who) }
    ] : [];
    const visitTable = vis
      ? { title: 'Latest visits (newest first)', head: ['When', 'Who', 'Page', 'Came from', 'Place', 'Device', 'Network', 'IP (first half)'],
          rows: vis.slice(0, 200).map((r) => [when(r.at), who(r), PAGE[r.page] || r.page, source(r), [r.city, country(r.country)].filter(Boolean).join(', '), (DEV[r.dev] || r.dev) + ', ' + r.br + ' on ' + r.os, r.net || '-', r.ip || '-']) }
      : { title: 'Latest visits', head: ['Status'], rows: [['Visitor details start once the piiitriii.com update is live.']] };
    return {
      tiles: [
        { label: 'Page views today', value: fmt(sum((r) => r.kind === 'view' && r.day === today)), note: 'all pages' },
        { label: 'Page views this week', value: fmt(sum((r) => r.kind === 'view' && r.day >= week)), note: 'last 7 days' },
        { label: 'Town visits', value: fmt(sum((r) => r.kind === 'view' && r.k === 'town' && r.day >= week)), note: 'home page, last 7 days' },
        { label: 'Play presses', value: fmt(sum((r) => r.kind === 'play' && r.day >= week)), note: 'town and gallery, 7 days' },
        { label: 'Most played', value: plays7[0] ? plays7[0].label : 'None yet', note: plays7[0] ? fmt(plays7[0].n) + ' presses, 7 days' : 'last 7 days' },
        { label: 'Place cards opened', value: fmt(sum((r) => r.kind === 'card' && r.day >= week)), note: 'in the town, 7 days' },
        ...visitTiles,
        ...Object.entries(WAIT).map(([app, n]) => ({ label: n + ' waitlist', value: fmt(lists[app].length), note: fmt(lists[app].filter((r) => r.test).length) + ' want to test, ' + fmt(lists[app].filter((r) => r.at >= now - 7 * 86400000).length) + ' joined this week' }))
      ],
      charts: [
        { title: 'Page views per day', type: 'columns', data: daily },
        { title: 'Play presses by game (30 days)', type: 'bars', data: by('play', '0', GAME) },
        { title: 'Places opened in the town (30 days)', type: 'bars', data: by('card', '0', GAME) },
        { title: 'Page views by page (30 days)', type: 'bars', data: by('view', '0', PAGE) },
        ...visitCharts
      ],
      tables: [
        visitTable,
        { title: 'Waitlist sign-ups (newest first)', head: ['Game', 'Email', 'Wants to test', 'Language', 'Signed up from', 'When'], rows: signups.slice(0, 300).map((r) => [WAIT[r.app], r.email, r.test ? 'Yes' : 'No', r.lang === 'ms' ? 'Malay' : 'English', FROM[r.src] || r.src, when(r.at)]) }
      ],
      links: [
        ...(meLink ? [{ label: 'Mark this phone or PC as mine', url: meLink, note: 'open it once on each phone, PC and browser you use; those visits then show as You and are left out of the visitor counts' },
          { label: 'Unmark this browser', url: 'https://piiitriii.com/api/me?off=1', note: 'if you marked a browser that is not yours' }] : []),
        { label: 'Cloudflare Web Analytics', url: 'https://dash.cloudflare.com/?to=/:account/web-analytics', note: 'visitors, countries, devices and load times' },
        { label: 'piiitriii.com', url: 'https://piiitriii.com/', note: 'the live site' }
      ]
    };
  }
};
