// piiitriii.com: the 3D town home page, the gallery at /list and the hosted games.
// Counts come from the piiitriii Worker's Stats entrypoint (daily totals only, no visitor details).
const fmt = (n) => Number(n).toLocaleString('en-MY');
const shortDay = (d) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const myDay = (t) => new Date(t + 8 * 3600000).toISOString().slice(0, 10); // Malaysia time
const PAGE = { town: '3D town (home)', list: 'Gallery (/list)', ring: 'Ringtone composer', bp: 'Bahasa Perkasa' };
const GAME = { rht: 'Rumah Hantu Tycoon', golf: 'Malaysia Mini Golf', fly: 'Fold & Fly', ria: 'Taman Ria Tycoon', ring: 'Ringtone composer', bp: 'Bahasa Perkasa', print: '3D prints shop', taman: 'Taman Ria Tycoon', jkkk: 'JKKK: Hantu Hunters' };

export default {
  id: 'piiitriii',
  name: 'piiitriii.com',
  async load(env) {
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
    return {
      tiles: [
        { label: 'Page views today', value: fmt(sum((r) => r.kind === 'view' && r.day === today)), note: 'all pages' },
        { label: 'Page views this week', value: fmt(sum((r) => r.kind === 'view' && r.day >= week)), note: 'last 7 days' },
        { label: 'Town visits', value: fmt(sum((r) => r.kind === 'view' && r.k === 'town' && r.day >= week)), note: 'home page, last 7 days' },
        { label: 'Play presses', value: fmt(sum((r) => r.kind === 'play' && r.day >= week)), note: 'town and gallery, 7 days' },
        { label: 'Most played', value: plays7[0] ? plays7[0].label : 'None yet', note: plays7[0] ? fmt(plays7[0].n) + ' presses, 7 days' : 'last 7 days' },
        { label: 'Place cards opened', value: fmt(sum((r) => r.kind === 'card' && r.day >= week)), note: 'in the town, 7 days' },
        ...Object.entries(WAIT).map(([app, n]) => ({ label: n + ' waitlist', value: fmt(lists[app].length), note: fmt(lists[app].filter((r) => r.test).length) + ' want to test, ' + fmt(lists[app].filter((r) => r.at >= now - 7 * 86400000).length) + ' joined this week' }))
      ],
      charts: [
        { title: 'Page views per day', type: 'columns', data: daily },
        { title: 'Play presses by game (30 days)', type: 'bars', data: by('play', '0', GAME) },
        { title: 'Places opened in the town (30 days)', type: 'bars', data: by('card', '0', GAME) },
        { title: 'Page views by page (30 days)', type: 'bars', data: by('view', '0', PAGE) }
      ],
      tables: [
        { title: 'Waitlist sign-ups (newest first)', head: ['Game', 'Email', 'Wants to test', 'Language', 'Signed up from', 'When'], rows: signups.slice(0, 300).map((r) => [WAIT[r.app], r.email, r.test ? 'Yes' : 'No', r.lang === 'ms' ? 'Malay' : 'English', FROM[r.src] || r.src, when(r.at)]) }
      ],
      links: [
        { label: 'Cloudflare Web Analytics', url: 'https://dash.cloudflare.com/?to=/:account/web-analytics', note: 'visitors, countries, devices and load times' },
        { label: 'piiitriii.com', url: 'https://piiitriii.com/', note: 'the live site' }
      ]
    };
  }
};
