// The look that turns with the seasons: changes at midnight on an open deck, and is kept after a reload. Usage: node year.js <screenshot folder>
const { chromium } = require('playwright-core'), fs = require('fs'), os = require('os'), path = require('path'), { spawn } = require('child_process'), assert = require('assert'); const fakes = require('./fakes.js'); 
const out = process.argv[2], only = process.argv[3], dir = fs.mkdtempSync(path.join(os.tmpdir(), 'decklook-')), O = +process.env.SHARD * 20 || 200, P = 24757 + O, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const lum = (h) => { const c = h.match(/\w\w/g).slice(0, 3).map((x) => parseInt(x, 16) / 255).map((v) => (v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
(async () => {
  const obs = fakes.obs(24465 + O, 'pw'), tw = fakes.twitch(24759 + O); tw.ok = 1; obs.stream = tw.live = !process.env.OFFAIR; const poor = [];
  fs.writeFileSync(path.join(dir, 'secrets.json'), JSON.stringify({ obs: { host: '127.0.0.1', port: 24465 + O, password: 'pw' }, twitch: { clientId: 'abcdefghijklmnop', access: 'a1', refresh: 'r1' } }));
  const p = spawn(process.execPath, [path.join(__dirname, '../app/server/main.js'), '--background'], { env: { ...process.env, DECK_DATA: dir, DECK_PORT: P, DECK_FIND: 24758 + O, DECK_TWITCH_ID: `http://127.0.0.1:${24759 + O}/oauth2`, DECK_TWITCH_API: `http://127.0.0.1:${24759 + O}/helix`, DECK_TWITCH_EVENTS: `ws://127.0.0.1:${24759 + O}` }, stdio: 'ignore' }); await sleep(900);
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] }), errors = [];
  try {
    const key = JSON.parse(fs.readFileSync(path.join(dir, 'secrets.json'))).here, g = await (await b.newContext({ timezoneId: 'America/Edmonton', viewport: { width: 1480, height: 924 }, deviceScaleFactor: +process.env.SCALE || 1 })).newPage(); g.setDefaultTimeout(6000);
    g.on('pageerror', (e) => errors.push(e.message)); g.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await g.goto(`http://localhost:${P}/#key=${key}`); await g.locator('.key').nth(20).waitFor(); await sleep(600);
    const at = async (t) => { await g.clock.setFixedTime(new Date(t)); await g.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); return g.evaluate(() => document.documentElement.dataset.theme); };
    await at('2027-12-20T23:59:00-06:00'); await g.locator('#gear').click(); await g.locator('.look.year').click(); await g.locator('.look.year[aria-pressed=true]', { hasText: 'Fall now' }).waitFor(); assert.equal(await g.locator('.look[aria-pressed=true]').count(), 1);
    await g.locator('.look.year').scrollIntoViewIfNeeded(); await g.screenshot({ path: `${out}/year-setup.png` }); await g.getByText('Back to the deck').click(); await g.locator('#tabs button').first().click();
    for (const [t, want] of [['2027-12-20T23:59:30-06:00', 'fall'], ['2027-12-21T00:00:30-06:00', 'winter'], ['2028-03-20T08:00:00-06:00', 'spring'], ['2028-06-21T08:00:00-06:00', 'summer'], ['2028-09-22T08:00:00-06:00', 'fall']]) { assert.equal(await at(t), want, t); assert.equal(await g.evaluate(() => Looks.now === Looks.T[document.documentElement.dataset.theme] && getComputedStyle(document.querySelector('.key[data-color=Amber]')).getPropertyValue('--lamp').trim() === Looks.now.LAMP.Amber), true, 'buttons recolored'); }
    await g.reload(); await g.locator('.key').first().waitFor(); assert.equal(await g.evaluate(() => Looks.id + ' ' + document.documentElement.dataset.theme), 'year fall', 'kept after a reload');
    await g.locator('#gear').click(); await g.locator('.look[data-theme=gothic]').click(); assert.equal(await at('2028-12-25T08:00:00-06:00'), 'gothic', 'other looks stay put');
    assert.deepEqual(errors, []); console.log('Year ok');
  } catch (e) { console.log('FAILED', e.stack.slice(0, 1500), errors.slice(0, 5)); process.exitCode = 1; }
  await b.close(); p.kill(); process.exit();
})();
