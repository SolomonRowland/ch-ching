// Renders icons/logo.svg to every PNG size the app needs. Run: node tools/make-icons.js (needs Playwright).
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const dir = path.join(__dirname, '..', 'icons');
const svg = fs.readFileSync(path.join(dir, 'logo.svg'), 'utf8');
// The cent mark already sits inside the middle 80%, so the same art works as the maskable icon.
const maskable = svg;
const badge = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"><path d="M690 352a212 212 0 1 0 0 320" fill="none" stroke="#000" stroke-width="110" stroke-linecap="round"/><path d="M520 190V834" stroke="#000" stroke-width="80" stroke-linecap="round"/></svg>';
const jobs = [['icon-512.png', 512, svg], ['icon-192.png', 192, svg], ['logo-256.png', 256, svg], ['apple-touch-icon.png', 180, svg], ['favicon-32.png', 32, svg], ['icon-1024.png', 1024, svg], ['icon-maskable-512.png', 512, maskable], ['badge-96.png', 96, badge]];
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
