// Renders icons/logo.svg to every PNG size the app needs. Run: node tools/make-icons.js (needs Playwright).
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const dir = path.join(__dirname, '..', 'icons');
const svg = fs.readFileSync(path.join(dir, 'logo.svg'), 'utf8');
// The maskable icon keeps the mark inside the middle 80% so phones can crop it to any shape.
const maskable = svg.replace('/>\n', '/>\n<g transform="translate(102 102) scale(.8)">').replace('</svg>', '</g></svg>');
const badge = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"><path d="M680 358a205 205 0 1 0 0 308" fill="none" stroke="#000" stroke-width="110" stroke-linecap="round"/><path d="M512 220v80 M512 724v80" stroke="#000" stroke-width="110" stroke-linecap="round"/></svg>';
const jobs = [['icon-512.png', 512, svg], ['icon-192.png', 192, svg], ['apple-touch-icon.png', 180, svg], ['favicon-32.png', 32, svg], ['icon-1024.png', 1024, svg], ['icon-maskable-512.png', 512, maskable], ['badge-96.png', 96, badge]];
(async () => {
  const b = await chromium.launch();
  for (const [name, size, s] of jobs) {
    const p = await b.newPage({ viewport: { width: size, height: size } });
    await p.setContent(`<html><body style="margin:0;background:transparent">${s.replace('<svg ', `<svg width="${size}" height="${size}" `)}</body></html>`);
    await p.screenshot({ path: path.join(dir, name), omitBackground: true });
    await p.close();
  }
  await b.close();
})();
