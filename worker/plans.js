// Development plans and costs, kept in this Worker's own database (a Durable Object).
import { DurableObject } from 'cloudflare:workers';

export const STATUSES = ['planned', 'doing', 'done'];
const MAX_ITEMS = 2000;

export class Plans extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS items (
      id INTEGER PRIMARY KEY AUTOINCREMENT, app TEXT NOT NULL, title TEXT NOT NULL, notes TEXT NOT NULL,
      status TEXT NOT NULL, due TEXT NOT NULL, created INTEGER NOT NULL, updated INTEGER NOT NULL)`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS costs (
      id INTEGER PRIMARY KEY AUTOINCREMENT, app TEXT NOT NULL, name TEXT NOT NULL, amount REAL NOT NULL,
      cycle TEXT NOT NULL, start TEXT NOT NULL, ended TEXT NOT NULL)`);
  }

  list() {
    return this.sql.exec('SELECT * FROM items ORDER BY due = \'\', due, id').toArray();
  }

  add(i) {
    if (this.sql.exec('SELECT COUNT(*) AS n FROM items').one().n >= MAX_ITEMS) return false;
    const now = Date.now();
    this.sql.exec('INSERT INTO items (app, title, notes, status, due, created, updated) VALUES (?, ?, ?, ?, ?, ?, ?)',
      i.app, i.title, i.notes, i.status, i.due, now, now);
    return true;
  }

  change(id, i) {
    this.sql.exec('UPDATE items SET app = ?, title = ?, notes = ?, status = ?, due = ?, updated = ? WHERE id = ?',
      i.app, i.title, i.notes, i.status, i.due, Date.now(), id);
    return true;
  }

  remove(id) {
    this.sql.exec('DELETE FROM items WHERE id = ?', id);
    return true;
  }

  listCosts() {
    return this.sql.exec('SELECT * FROM costs ORDER BY app, name, id').toArray();
  }

  addCost(c) {
    if (this.sql.exec('SELECT COUNT(*) AS n FROM costs').one().n >= MAX_ITEMS) return false;
    this.sql.exec('INSERT INTO costs (app, name, amount, cycle, start, ended) VALUES (?, ?, ?, ?, ?, ?)', c.app, c.name, c.amount, c.cycle, c.start, c.ended);
    return true;
  }

  changeCost(id, c) {
    this.sql.exec('UPDATE costs SET app = ?, name = ?, amount = ?, cycle = ?, start = ?, ended = ? WHERE id = ?', c.app, c.name, c.amount, c.cycle, c.start, c.ended, id);
    return true;
  }

  removeCost(id) {
    this.sql.exec('DELETE FROM costs WHERE id = ?', id);
    return true;
  }
}

const text = (v, max) => (typeof v === 'string' ? Array.from(v.trim()).slice(0, max).join('') : '');

// returns a clean item, or null when something required is missing or wrong
export function cleanItem(b) {
  const item = {
    app: text(b?.app, 60), title: text(b?.title, 140), notes: text(b?.notes, 2000),
    status: STATUSES.includes(b?.status) ? b.status : null,
    due: /^\d{4}-\d{2}-\d{2}$/.test(b?.due || '') ? b.due : ''
  };
  return item.app && item.title && item.status ? item : null;
}

// the same for a cost entry; amounts are in ringgit
export function cleanCost(b) {
  const day = (v) => (/^(19|20)\d{2}-\d{2}-\d{2}$/.test(v || '') ? v : '');
  const cost = {
    app: text(b?.app, 60), name: text(b?.name, 140),
    amount: typeof b?.amount === 'number' && b.amount >= 0 && b.amount <= 1e7 ? Math.round(b.amount * 100) / 100 : null,
    cycle: ['once', 'monthly', 'yearly'].includes(b?.cycle) ? b.cycle : null,
    start: day(b?.start), ended: day(b?.ended)
  };
  return cost.app && cost.name && cost.amount !== null && cost.cycle && cost.start ? cost : null;
}
