// Colours for the dashboard: one colour per app, and a set of colours for tiles and bar rows.
// The colour values live in index.html (light and dark), so this file only picks names.
(() => {
  const PALETTE = ['blue', 'violet', 'teal', 'orange', 'pink', 'green', 'amber', 'red'];
  const APPS = { 'Rumah Hantu Tycoon': 'violet', 'rumah-hantu': 'violet', Sorak: 'orange', sorak: 'orange', 'piiitriii.com': 'teal', piiitriii: 'teal', Shared: 'slate', all: 'blue', plans: 'blue', costs: 'amber' };
  // a new app gets a steady colour from its name
  function app(name) {
    if (APPS[name]) return APPS[name];
    let h = 0;
    for (const ch of String(name || '')) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return ['pink', 'green', 'blue', 'red', 'amber'][h % 5];
  }
  const v = (c) => 'var(--' + c + ')';
  window.Colors = {
    app: (name) => v(app(name)),
    nth: (i) => v(PALETTE[i % PALETTE.length]),
    paint(node, name) { node.style.setProperty('--accent', v(app(name))); return node; }
  };
})();
