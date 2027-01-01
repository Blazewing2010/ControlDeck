// Every look: measures text contrast in the real page, checks that nothing overflows, and takes pictures. Usage: node looks.js <screenshot folder> [look,look]. SHARD=1, 2 and so on lets several run at once. OFFAIR=1 shows the deck when not streaming.
const { chromium } = require('playwright-core'), fs = require('fs'), os = require('os'), path = require('path'), { spawn } = require('child_process'), assert = require('assert'); const fakes = require('./fakes.js'); const { T } = require('../app/web/themes.js');
const out = process.argv[2], only = process.argv[3], dir = fs.mkdtempSync(path.join(os.tmpdir(), 'decklook-')), O = +process.env.SHARD * 20 || 0, P = 24757 + O, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const lum = (h) => { const c = h.match(/\w\w/g).slice(0, 3).map((x) => parseInt(x, 16) / 255).map((v) => (v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
(async () => {
  const obs = fakes.obs(24465 + O, 'pw'), tw = fakes.twitch(24759 + O); tw.ok = 1; obs.stream = tw.live = !process.env.OFFAIR; const poor = [];
  fs.writeFileSync(path.join(dir, 'secrets.json'), JSON.stringify({ obs: { host: '127.0.0.1', port: 24465 + O, password: 'pw' }, twitch: { clientId: 'abcdefghijklmnop', access: 'a1', refresh: 'r1' } }));
  const p = spawn(process.execPath, [path.join(__dirname, '../app/server/main.js'), '--background'], { env: { ...process.env, DECK_DATA: dir, DECK_PORT: P, DECK_FIND: 24758 + O, DECK_TWITCH_ID: `http://127.0.0.1:${24759 + O}/oauth2`, DECK_TWITCH_API: `http://127.0.0.1:${24759 + O}/helix`, DECK_TWITCH_EVENTS: `ws://127.0.0.1:${24759 + O}` }, stdio: 'ignore' }); await sleep(900);
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] }), errors = [];
  try {
    const key = JSON.parse(fs.readFileSync(path.join(dir, 'secrets.json'))).here, g = await (await b.newContext({ viewport: { width: 1480, height: 924 }, deviceScaleFactor: +process.env.SCALE || 1 })).newPage(); g.setDefaultTimeout(6000);
    g.on('pageerror', (e) => errors.push(e.message)); g.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await g.goto(`http://localhost:${P}/#key=${key}`); await g.locator('.key').nth(20).waitFor(); await sleep(600);
    const talk = ['that jump was unreal', 'first time here, hello from Halifax!', 'CLIP IT CLIP IT', 'what build are you running on this one? I got flattened in ten seconds', 'love this look', 'good luck on this run'], who = [['moonrider', '#FF7F50'], ['pixel_kat', '#0000FF'], ['neonmara', ''], ['quillandink', '#2E8B57'], ['ravenscroft', '#8A2BE2']];
    for (let i = 0; i < 30; i++) tw.say(who[i % 5][0], talk[i % 6], who[i % 5][1]);
    for (const id of only ? only.split(',') : Object.keys(T)) {
      await g.setViewportSize({ width: 1480, height: 924 }); await g.locator('#gear').click(); await g.locator(`.look[data-theme=${id}]:not(.year)`).click(); await g.locator('.look[aria-pressed=true]', { hasText: T[id].name }).waitFor(); await sleep(200); await g.screenshot({ path: `${out}/${id}-setup.png` });
      const v = await g.evaluate(() => { const c = getComputedStyle(document.documentElement); return Object.fromEntries(['bg', 'panel', 'raise', 'ink', 'dim', 'well', 'on', 'onink', 'red', 'redink', 'pick', 'pickink', 'good', 'bad', 'link', 'toast', 'toastink', 'edge'].map((n) => [n, c.getPropertyValue('--' + n).trim()])); });
      const full = (h) => (h.length === 4 ? '#' + [...h.slice(1)].map((x) => x + x).join('') : h), need = (what, a, c, min = 4.5) => { const r = ratio(full(a), full(c)); if (r < min) poor.push(`${id}: ${what} ${r.toFixed(2)}`); };
      for (const s of ['bg', 'panel', 'raise', 'well']) need('text on ' + s, v.ink, v[s]); for (const s of ['bg', 'panel']) { need('quiet text on ' + s, v.dim, v[s]); need('warning on ' + s, v.bad, v[s]); } need('good', v.good, v.panel); need('link', v.link, v.panel); need('gold', v.onink, v.on); need('red', v.redink, v.red); need('pick', v.pickink, v.pick); need('toast', v.toastink, v.toast); need('edge', v.edge, v.panel, 3);
      for (const c of Object.keys(T[id].LAMP)) { need(c + ' lit', T[id].LITINK[c], T[id].LAMP[c]); for (const x of T[id].CLOTH[c]) need(c + ' unlit', v.ink, x); }
      await g.getByText('Back to the deck').click(); await g.locator('#tabs button').first().click(); await g.mouse.move(5, 5); await sleep(250); await g.screenshot({ path: `${out}/${id}.png` });
      const cut = await g.evaluate(() => [...document.querySelectorAll('.key .name,#tabs button,#edit')].filter((e) => e.scrollHeight > e.clientHeight + 6 || e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent)); assert.deepEqual(cut, [], id + ' cuts names short');
      const names = await g.evaluate(() => [...document.querySelectorAll('#lines b')].slice(-5).map((e) => getComputedStyle(e).color.match(/\d+/g).slice(0, 3).map((x) => (+x).toString(16).padStart(2, '0')).join(''))); for (const n of names) need('chat name ' + n, '#' + n, v.panel, 3.5);
      await g.locator('#edit').click(); await g.locator('.key').nth(2).click(); await sleep(150); await g.screenshot({ path: `${out}/${id}-edit.png` }); await g.locator('#edit').click();
      await g.locator('#tabs').getByRole('button', { name: 'Chat', exact: true }).click(); await g.mouse.move(5, 5); await sleep(200); await g.screenshot({ path: `${out}/${id}-chat.png` });
      for (const [n, width, height] of [['phone', 412, 915], ['wide', 915, 412]]) { await g.setViewportSize({ width, height }); await sleep(200); await g.screenshot({ path: `${out}/${id}-${n}.png` }); assert.ok(await g.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight + 1), `${id} fits ${n}`); }
    }
    await g.reload(); await g.locator('.key').first().waitFor(); assert.equal(await g.evaluate(() => document.documentElement.dataset.theme), only ? only.split(',').at(-1) : Object.keys(T).at(-1), 'the look is remembered');
    assert.deepEqual(errors, []); assert.deepEqual(poor, []); console.log('Looks ok');
  } catch (e) { console.log('FAILED', e.stack.slice(0, 1500), errors.slice(0, 5)); process.exitCode = 1; }
  await b.close(); p.kill(); process.exit();
})();
