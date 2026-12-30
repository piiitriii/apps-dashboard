// Costs: what each app costs, worked out from the entries typed in. All amounts are in ringgit.
(() => {
  const el = (tag, text, cls) => { const e = document.createElement(tag); if (text !== undefined) e.textContent = text; if (cls) e.className = cls; return e; };
  const CYCLES = [['once', 'One-off'], ['monthly', 'Monthly'], ['yearly', 'Yearly']];
  const SHARED = 'Shared';
  let items = [], failed = '', editing = 0, api = null, redraw = () => {}, apps = [], form = null, f = {};

  const rm = (n) => 'RM ' + n.toLocaleString('en-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const iso = (d) => d.toLocaleDateString('en-CA');
  const date = (d) => new Date(d + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  const appNames = () => [...new Set([...apps, SHARED, ...items.map((i) => i.app)])];

  // the n-th payment date after the first one; 31 Jan + 1 month stays at the end of February
  function payment(start, cycle, n) {
    const [y, m, d] = start.split('-').map(Number);
    const month = m - 1 + n * (cycle === 'yearly' ? 12 : 1);
    return iso(new Date(y, month, Math.min(d, new Date(y, month + 1, 0).getDate())));
  }
  // what has been paid up to today, the next payment date, and the monthly share while it is running
  function work(i, today = iso(new Date())) {
    const stopped = i.ended && i.ended <= today;
    if (i.cycle === 'once') return { spent: i.start <= today ? i.amount : 0, next: i.start > today ? i.start : '', monthly: 0 };
    let n = 0;
    while (n < 2400 && payment(i.start, i.cycle, n) <= today && (!i.ended || payment(i.start, i.cycle, n) < i.ended)) n++;
    const next = payment(i.start, i.cycle, n);
    const running = !stopped && i.start <= today;
    return { spent: n * i.amount, next: !i.ended || next < i.ended ? next : '', monthly: running ? i.amount / (i.cycle === 'yearly' ? 12 : 1) : 0 };
  }
  function totals(app) {
    const list = items.filter((i) => !app || i.app === app).map((i) => work(i));
    return { monthly: list.reduce((s, w) => s + w.monthly, 0), spent: list.reduce((s, w) => s + w.spent, 0), count: list.length };
  }
  function line(app) {
    const t = totals(app);
    return el('p', t.count ? `Cost: ${rm(t.monthly)} a month · ${rm(t.spent)} spent so far` : 'No costs entered yet', 'sub');
  }

  async function send(method, id, body) {
    try { await request(method, id, body); failed = ''; return true; } catch (e) { failed = 'Could not save. Check your connection and try again.'; return false; } finally { redraw(); }
  }
  async function request(method, id, body) {
    const res = await api('/api/costs' + (id ? '?id=' + id : ''), method, body);
    if (!res.ok) throw new Error(res.status);
    items = (await res.json()).items;
  }

  function field(label, input) {
    const l = el('label', undefined, 'field');
    l.append(el('span', label, 'sub'), input);
    return l;
  }
  // built once, so a redraw never loses what has been typed
  function buildForm() {
    form = el('form', undefined, 'card');
    f = { head: el('h2'), app: el('select'), other: el('input'), name: el('input'), amount: el('input'), cycle: el('select'), start: el('input'), ended: el('input'), save: el('button'), cancel: el('button', 'Cancel') };
    for (const [value, label] of CYCLES) { const o = el('option', label); o.value = value; f.cycle.append(o); }
    f.name.required = f.amount.required = f.start.required = true;
    f.name.maxLength = 140; f.other.maxLength = 60;
    f.amount.type = 'number'; f.amount.min = '0'; f.amount.step = '0.01'; f.amount.inputMode = 'decimal';
    f.start.type = f.ended.type = 'date'; f.cancel.type = 'button';
    f.otherField = field('New app name', f.other);
    f.endedField = field('Stopped on (if cancelled)', f.ended);
    f.app.addEventListener('change', sync); f.cycle.addEventListener('change', sync);
    f.cancel.addEventListener('click', () => { reset(); redraw(); });
    const row = el('div', undefined, 'formrow');
    row.append(field('App', f.app), f.otherField, field('Item', f.name), field('Amount (RM)', f.amount), field('How often', f.cycle), field('First paid on', f.start), f.endedField);
    const buttons = el('div');
    buttons.append(f.save, ' ', f.cancel);
    form.append(f.head, row, buttons);
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      f.save.disabled = true;
      const ok = await send(editing ? 'PUT' : 'POST', editing, {
        app: f.app.value === '+' ? f.other.value.trim() : f.app.value, name: f.name.value, amount: Number(f.amount.value),
        cycle: f.cycle.value, start: f.start.value, ended: f.cycle.value === 'once' ? '' : f.ended.value
      });
      f.save.disabled = false;
      if (ok) { reset(); redraw(); }
    });
    reset();
  }
  function sync() {
    f.otherField.hidden = f.app.value !== '+'; f.other.required = f.app.value === '+';
    f.endedField.hidden = f.cycle.value === 'once';
  }
  function fillApps(choose) {
    const keep = choose || f.app.value;
    f.app.replaceChildren(...[...appNames().map((a) => [a, a]), ['+', 'New app…']].map(([v, t]) => { const o = el('option', t); o.value = v; return o; }));
    if (keep && [...f.app.options].some((o) => o.value === keep)) f.app.value = keep;
    sync();
  }
  function reset() {
    editing = 0;
    f.name.value = f.amount.value = f.ended.value = f.other.value = ''; f.cycle.value = 'monthly'; f.start.value = iso(new Date());
    f.head.textContent = 'Add a cost'; f.save.textContent = 'Add'; f.cancel.hidden = true;
    sync();
  }
  function edit(i) {
    editing = i.id;
    fillApps(i.app);
    f.name.value = i.name; f.amount.value = i.amount; f.cycle.value = i.cycle; f.start.value = i.start; f.ended.value = i.ended;
    f.head.textContent = 'Edit cost'; f.save.textContent = 'Save'; f.cancel.hidden = false;
    sync(); form.scrollIntoView({ block: 'nearest' }); f.name.focus();
  }

  function table(head, rows) {
    const wrap = el('div', undefined, 'scroll'), t = el('table'), h = el('tr');
    for (const x of head) h.append(el('th', x));
    t.append(h);
    for (const r of rows) { const tr = el('tr'); for (const v of r) { const td = el('td'); td.append(v); tr.append(td); } t.append(tr); }
    wrap.append(t);
    return wrap;
  }
  function card(title, ...children) {
    const c = el('section', undefined, 'card');
    c.append(el('h2', title), ...children);
    return c;
  }

  function view() {
    if (!form) buildForm();
    fillApps();
    const all = totals(''), today = iso(new Date()), soon = iso(new Date(Date.now() + 30 * 86400000));
    const due = items.map((i) => ({ i, next: work(i).next })).filter((d) => d.next && d.next >= today && d.next <= soon).sort((a, b) => a.next.localeCompare(b.next));
    const tiles = el('div', undefined, 'tiles four');
    for (const [label, value, note] of [
      ['Per month', rm(all.monthly), 'yearly costs spread out'],
      ['Per year', rm(all.monthly * 12), 'one-off costs not included'],
      ['Spent so far', rm(all.spent), 'including one-off'],
      ['Due in 30 days', rm(due.reduce((s, d) => s + d.i.amount, 0)), due.length + (due.length === 1 ? ' payment' : ' payments')]
    ]) {
      const c = el('div', undefined, 'card');
      c.style.setProperty('--tc', Colors.nth(tiles.children.length + 2));
      c.append(el('div', label, 'sub'), el('div', value, 'big'), el('div', note, 'sub'));
      tiles.append(c);
    }
    const used = appNames().filter((a) => totals(a).count);
    const byApp = card('By app', used.length ? table(['App', 'Per month', 'Per year', 'Spent so far'], used.map((a) => { const t = totals(a); return [a, rm(t.monthly), rm(t.monthly * 12), rm(t.spent)]; })) : el('p', 'Nothing entered yet.', 'sub'));
    const upcoming = card('Coming up', due.length ? table(['Item', 'App', 'Date', 'Amount'], due.map((d) => [d.i.name, d.i.app, date(d.next), rm(d.i.amount)])) : el('p', 'Nothing due in the next 30 days.', 'sub'));
    const pair = el('div', undefined, 'tables');
    pair.append(byApp, upcoming);

    const rows = items.map((i) => {
      const actions = el('div', undefined, 'actions'), change = el('button', 'Edit'), del = el('button', 'Delete');
      change.addEventListener('click', () => edit(i));
      del.addEventListener('click', () => {
        if (del.dataset.sure) return send('DELETE', i.id);
        del.dataset.sure = '1'; del.textContent = 'Tap again to delete';
        setTimeout(() => { delete del.dataset.sure; del.textContent = 'Delete'; }, 3000);
      });
      actions.append(change, del);
      const w = work(i);
      return [i.name, i.app, rm(i.amount), CYCLES.find((c) => c[0] === i.cycle)[1], date(i.start), i.ended ? 'Stopped ' + date(i.ended) : w.next ? date(w.next) : '–', actions];
    });
    const list = card('All entries', rows.length ? table(['Item', 'App', 'Amount', 'How often', 'First paid', 'Next payment', ''], rows) : el('p', 'Add your first cost with the form.', 'sub'));
    return [...(failed ? [el('p', failed, 'card')] : []), tiles, form, pair, list];
  }

  window.Costs = {
    view, line, work,
    setup(options) { api = options.api; redraw = options.redraw; },
    async load(names) {
      apps = names;
      try { await request('GET'); failed = ''; } catch (e) { failed = 'Could not load your costs. Press Refresh to try again.'; }
    },
    clear() { items = []; form = null; }
  };
})();
