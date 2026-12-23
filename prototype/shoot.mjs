// node shoot.mjs <folder>: plays each world as a person would, once wrong and once right.
import { createRequire } from 'node:module'; import { execSync, spawn } from 'node:child_process';
let pw; const require = createRequire(import.meta.url); try { pw = require('playwright'); } catch { pw = require(`${execSync('npm root -g').toString().trim()}/playwright`); }
const out = process.argv[2], srv = spawn('python3', ['-m', 'http.server', '8125', '-d', import.meta.dirname], { stdio: 'ignore' }); await new Promise((r) => setTimeout(r, 700));
const b = await pw.chromium.launch();
try { await Promise.all([[0, 'weight', 'heavy', 1440, 900, 'en'], [1, 'place', 'thin', 1440, 900, 'hi'], [2, 'motion', 'curls', 1440, 900, 'en'], [2, 'motion', 'curls', 390, 844, 'hi']].map(async ([w, slot, tile, W, H, lang]) => {
  const p = await b.newPage({ viewport: { width: W, height: H } }), tag = `${out}/w${w}-${W}`;
  p.on('pageerror', (e) => console.log(tag, 'ERROR', String(e))); await p.goto(`http://localhost:8125/?world=${w}&lang=${lang}`);
  const idle = () => p.waitForFunction(() => document.querySelector('#go') && !document.querySelector('#go').disabled, null, { timeout: 40000 });
  await idle(); await p.screenshot({ path: `${tag}-1.png` });
  const box = await p.locator('#world').boundingBox(), u = box.width / 1920;
  for (const [m, dx, dy] of [[1, -95, 110], [4, -95, 110], [2, -60, 150]]) {
    await p.check(`input[name=ball][value="${m}"]`); const x = box.x + 188 * u, y = 926 * u + (await p.locator('#world').boundingBox()).y;
    await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + dx * u, y + dy * u, { steps: 3 }); await p.mouse.up(); await idle();
  }
  await p.screenshot({ path: `${tag}-2.png` });
  await p.click('#prove'); await idle(); await p.screenshot({ path: `${tag}-3.png` });
  await p.check(`input[name=${slot}][value=${tile}]`); await p.click('#prove'); await idle(); await p.waitForTimeout(1600); await p.screenshot({ path: `${tag}-4.png`, fullPage: W < 500 });
  console.log(tag, await p.locator('.note').innerText(), 'overflow', await p.evaluate(() => document.documentElement.scrollWidth - innerWidth));
})); } finally { await b.close(); srv.kill(); }
