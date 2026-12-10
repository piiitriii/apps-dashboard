// Development plans, kept in this Worker's own database (a Durable Object).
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
