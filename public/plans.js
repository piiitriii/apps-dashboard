// Development plans: add items per app and move them from Planned to Done.
(() => {
  const el = (tag, text, cls) => { const e = document.createElement(tag); if (text !== undefined) e.textContent = text; if (cls) e.className = cls; return e; };
  const STATUS = [['planned', 'Planned'], ['doing', 'In progress'], ['done', 'Done']];
  let items = [], failed = '', filter = '', editing = 0, api = null, redraw = () => {}, apps = [], form = null, f = {};

  const today = () => new Date().toLocaleDateString('en-CA');
  const date = (d) => new Date(d + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  const appNames = () => [...new Set([...apps, ...items.map((i) => i.app)])];

  async function request(method, id, body) {
    const res = await api('/api/plans' + (id ? '?id=' + id : ''), method, body);
    if (!res.ok) throw new Error(res.status);
    items = (await res.json()).items;
  }
  async function send(method, id, body) {
    try { await request(method, id, body); failed = ''; return true; } catch (e) { failed = 'Could not save. Check your connection and try again.'; return false; } finally { redraw(); }
  }

  function progress(app) {
    const list = items.filter((i) => !app || i.app === app);
    const done = list.filter((i) => i.status === 'done').length;
    const doing = list.filter((i) => i.status === 'doing').length;
    return { total: list.length, done, doing, pct: list.length ? Math.round((done / list.length) * 100) : 0 };
  }
  function meter(app, title) {
    const p = progress(app), box = Colors.paint(el('div', undefined, 'meter'), app || 'plans');
    const head = el('div', undefined, 'mhead');
    head.append(el('strong', title), el('span', p.total ? `${p.done} of ${p.total} done (${p.pct}%) · ${p.doing} in progress` : 'No plans yet', 'sub'));
    const track = el('div', undefined, 'track'), fill = el('i');
    fill.style.width = p.pct + '%'; track.append(fill);
    box.append(head, track);
    return box;
  }

  function field(label, input) {
    const l = el('label', undefined, 'field');
    l.append(el('span', label, 'sub'), input);
    return l;
  }
  function select(options) {
    const s = el('select');
    for (const [value, label] of options) { const o = el('option', label); o.value = value; s.append(o); }
    return s;
  }
  // the form is built once, so a redraw never loses what has been typed
  function buildForm() {
    form = el('form', undefined, 'card planform');
    f = {
      head: el('h2'), app: el('select'), other: el('input'), title: el('input'), status: select(STATUS),
      due: el('input'), notes: el('textarea'), save: el('button'), cancel: el('button', 'Cancel')
    };
    f.title.required = true; f.title.maxLength = 140; f.other.maxLength = 60; f.notes.maxLength = 2000; f.notes.rows = 2;
    f.due.type = 'date'; f.cancel.type = 'button';
    f.otherField = field('New app name', f.other);
    f.app.addEventListener('change', () => { f.otherField.hidden = f.app.value !== '+'; f.other.required = f.app.value === '+'; });
    f.cancel.addEventListener('click', () => { reset(); redraw(); });
    const row = el('div', undefined, 'formrow');
    row.append(field('App', f.app), f.otherField, field('Plan', f.title), field('Status', f.status), field('Target date (optional)', f.due));
    const buttons = el('div');
    buttons.append(f.save, ' ', f.cancel);
    form.append(f.head, row, field('Notes (optional)', f.notes), buttons);
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const app = f.app.value === '+' ? f.other.value.trim() : f.app.value;
      f.save.disabled = true;
      const ok = await send(editing ? 'PUT' : 'POST', editing, { app, title: f.title.value, notes: f.notes.value, status: f.status.value, due: f.due.value });
      f.save.disabled = false;
      if (ok) { reset(); redraw(); }
    });
    reset();
  }
  function fillApps(choose) {
    const keep = choose || f.app.value;
    f.app.replaceChildren(...[...appNames().map((a) => [a, a]), ['+', 'New app…']].map(([v, t]) => { const o = el('option', t); o.value = v; return o; }));
    if (keep && [...f.app.options].some((o) => o.value === keep)) f.app.value = keep;
    f.otherField.hidden = f.app.value !== '+'; f.other.required = f.app.value === '+';
  }
  function reset() {
    editing = 0;
    f.title.value = f.notes.value = f.due.value = f.other.value = ''; f.status.value = 'planned';
    f.head.textContent = 'Add a plan'; f.save.textContent = 'Add'; f.cancel.hidden = true;
  }
  function edit(i) {
    editing = i.id;
    fillApps(i.app);
    f.title.value = i.title; f.notes.value = i.notes; f.status.value = i.status; f.due.value = i.due;
    f.head.textContent = 'Edit plan'; f.save.textContent = 'Save'; f.cancel.hidden = false;
    form.scrollIntoView({ block: 'nearest' }); f.title.focus();
  }

  function itemCard(i) {
    const c = Colors.paint(el('div', undefined, 'item'), i.app);
    c.append(el('strong', i.title), el('div', i.app, 'sub'));
    if (i.notes) c.append(el('p', i.notes, 'notes'));
    if (i.due) c.append(el('div', (i.status !== 'done' && i.due < today() ? '⚠ Overdue: ' : 'Target: ') + date(i.due), 'sub'));
    const bar = el('div', undefined, 'actions'), move = select(STATUS), change = el('button', 'Edit'), del = el('button', 'Delete');
    move.value = i.status; move.setAttribute('aria-label', 'Status of ' + i.title);
    move.addEventListener('change', () => send('PUT', i.id, { ...i, status: move.value }));
    change.addEventListener('click', () => edit(i));
    del.addEventListener('click', () => {
      if (del.dataset.sure) return send('DELETE', i.id);
      del.dataset.sure = '1'; del.textContent = 'Tap again to delete';
      setTimeout(() => { delete del.dataset.sure; del.textContent = 'Delete'; }, 3000);
    });
    bar.append(move, change, del);
    c.append(bar);
    return c;
  }

  function view() {
    if (!form) buildForm();
    fillApps(filter);
    const chips = el('div', undefined, 'chips');
    for (const [value, label] of [['', 'All apps'], ...appNames().map((a) => [a, a])]) {
      const b = Colors.paint(el('button', label), value || 'plans');
      b.setAttribute('aria-pressed', filter === value);
      b.addEventListener('click', () => { filter = value; redraw(); });
      chips.append(b);
    }
    const meters = el('section', undefined, 'card');
    meters.append(el('h2', 'Progress'), ...(filter ? [filter] : appNames()).map((a) => meter(a, a)));
    const board = el('div', undefined, 'board');
    const shown = items.filter((i) => !filter || i.app === filter);
    for (const [status, label] of STATUS) {
      const list = shown.filter((i) => i.status === status);
      if (status === 'done') list.sort((a, b) => b.updated - a.updated);
      const col = el('section', undefined, 'card status-' + status);
      col.append(el('h2', `${label} (${list.length})`), ...(list.length ? list.map(itemCard) : [el('p', 'Nothing here.', 'sub')]));
      board.append(col);
    }
    return [...(failed ? [el('p', failed, 'card')] : []), chips, form, meters, board];
  }

  window.Plans = {
    view, meter,
    setup(options) { api = options.api; redraw = options.redraw; },
    show(app) { filter = app; },
    async load(names) {
      apps = names;
      try { await request('GET'); failed = ''; } catch (e) { failed = 'Could not load your plans. Press Refresh to try again.'; }
    },
    clear() { items = []; filter = ''; form = null; }
  };
})();
