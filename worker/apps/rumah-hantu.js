const fmt = (n) => Number(n).toLocaleString('en-MY');
const shortDay = (d) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });

function ago(t, now) {
  const m = Math.max(0, Math.round((now - t) / 60000));
  return m < 60 ? m + ' min ago' : m < 1440 ? Math.floor(m / 60) + ' h ago' : Math.floor(m / 1440) + ' d ago';
}

export default {
  id: 'rumah-hantu',
  name: 'Rumah Hantu Tycoon',
  async load(env) {
    const s = await env.RHT.read();
    const pct = (n) => (s.parks ? Math.round((n / s.parks) * 100) : 0) + '%';
    const park = (r) => [(r.park ? r.park + ' · ' : '') + r.name + (r.bankrupt ? ' (bankrupt)' : ''), r.day, '★' + r.rating.toFixed(1), fmt(r.money), r.hantu, fmt(r.served), r.md === 'T' ? 'Paid' : 'Free', ago(r.t, s.now)];
    const head = ['Park / player', 'Day', 'Rating', 'Cash (RM)', 'Hantu', 'Served', 'Mode', 'Last seen'];
    return {
      tiles: [
        { label: 'Players', value: fmt(s.players), note: 'all time' },
        { label: 'Active today', value: fmt(s.active1), note: 'last 24 hours' },
        { label: 'Active this week', value: fmt(s.active7), note: fmt(s.active30) + ' in 30 days' },
        { label: 'Parks', value: fmt(s.parks), note: 'leaderboard ' + Math.round((s.parks / s.maxRows) * 100) + '% full' },
        { label: 'Visitors served', value: fmt(s.served), note: 'all parks' },
        { label: 'Bankrupt', value: pct(s.bankrupt), note: 'of parks' },
        { label: 'Paid entry', value: pct(s.paid), note: 'of parks' },
        { label: 'Hall of Fame', value: fmt(s.hall), note: '5-star parks' },
        { label: 'Bug reports', value: fmt(s.bugs24), note: 'last 24 hours' },
        { label: 'Feedback', value: fmt(s.feedback24), note: 'last 24 hours' }
      ],
      charts: [
        { title: 'Players per day', type: 'columns', data: s.daily.map((d) => ({ label: shortDay(d.day), n: d.players })) },
        { title: 'New players per day', type: 'columns', data: s.daily.map((d) => ({ label: shortDay(d.day), n: d.fresh })) },
        { title: 'Parks by days played', type: 'bars', data: s.days },
        { title: 'Parks by current rating', type: 'bars', data: s.ratings }
      ],
      tables: [
        { title: 'Last played', head, rows: s.recent.map(park) },
        { title: 'Highest rated', head, rows: s.top.map(park) }
      ],
      links: [
        { label: 'Cloudflare Web Analytics', url: 'https://dash.cloudflare.com/?to=/:account/web-analytics', note: 'visits and where players come from' },
        { label: 'Google Search Console', url: 'https://search.google.com/search-console', note: 'how people find the game' }
      ]
    };
  }
};
