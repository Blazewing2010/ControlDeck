// Drives the real deck in a browser against the stand-ins. Usage: node ui.js <screenshot folder>
const { chromium } = require('playwright-core'), fs = require('fs'), os = require('os'), path = require('path'), { spawn } = require('child_process'), assert = require('assert'); const fakes = require('./fakes.js');
const out = process.argv[2], dir = fs.mkdtempSync(path.join(os.tmpdir(), 'deckui-')), P = 14757, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const obs = fakes.obs(14465, 'pw'), tw = fakes.twitch(14759); tw.ok = 1; obs.stream = true;
  fs.writeFileSync(path.join(dir, 'secrets.json'), JSON.stringify({ obs: { host: '127.0.0.1', port: 14465, password: 'pw' }, twitch: { clientId: 'abcdefghijklmnop', access: 'a1', refresh: 'r1' } }));
  const p = spawn(process.execPath, [path.join(__dirname, '../app/server/main.js'), '--background'], { env: { ...process.env, DECK_DATA: dir, DECK_PORT: P, DECK_FIND: 14758, DECK_TWITCH_ID: 'http://127.0.0.1:14759/oauth2', DECK_TWITCH_API: 'http://127.0.0.1:14759/helix', DECK_TWITCH_EVENTS: 'ws://127.0.0.1:14759' }, stdio: ['ignore', 'pipe', 'inherit'] });
  let slog = ''; p.stdout.on('data', (d) => { slog += d; }); await sleep(900);
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] }), errors = [];
  const open = async (o, url) => { const c = await b.newContext(o); c.setDefaultTimeout(6000); const g = await c.newPage(); g.on('pageerror', (e) => errors.push(e.message)); g.on('console', (m) => { if (m.type() === 'error' && !/401|400/.test(m.text())) errors.push(m.text()); }); await g.goto(url); return g; };
  try {
    const key = JSON.parse(fs.readFileSync(path.join(dir, 'secrets.json'))).here, U = `http://localhost:${P}/`;
    const g = await open({ viewport: { width: 1480, height: 924 } }, U + '#key=' + key), k = (n) => g.locator('#grid .key', { hasText: n }).first(), chip = (n) => g.locator('#builder').getByRole('button', { name: n, exact: true });
    await k('Clip that').waitFor(); assert.equal(await g.title(), 'Control Deck'); assert.ok(!g.url().includes('key'));
    for (const [n, t, c] of [['moonrider', 'that jump was unreal', '#FF7F50'], ['pixel_kat', 'CLIP IT', '#0000FF'], ['neonmara', '<img src=x onerror=alert(1)> hi', '']]) tw.say(n, t, c);
    await g.locator('#lines p').nth(2).waitFor(); await sleep(1300); await g.screenshot({ path: out + '/deck.png' });
    // the chat screen: big chat, with scenes, sources and sound beside it
    const talk = ['that jump was unreal', 'first time here, hello from Halifax!', 'CLIP IT CLIP IT', 'what build are you running on this one? I tried the same boss last night and got flattened in about ten seconds', 'the library theme is so cozy', 'good luck on this run'], who = [['moonrider', '#FF7F50'], ['pixel_kat', '#0000FF'], ['neonmara', ''], ['quillandink', '#2E8B57'], ['ravenscroft', '#8A2BE2']];
    for (let i = 0; i < 40; i++) tw.say(who[i % 5][0], talk[i % 6], who[i % 5][1]);
    const tab = (n) => g.locator('#tabs').getByRole('button', { name: n, exact: true }), sw = (n) => g.locator('#switches button', { hasText: n }), atEnd = () => g.evaluate(() => { const l = document.getElementById('lines'); return l.scrollHeight - l.scrollTop - l.clientHeight < 40; });
    await tab('Chat').click(); await sw('Face cam').waitFor(); await sleep(300); await g.screenshot({ path: out + '/chat.png' });
    const share = await g.evaluate(() => { const r = document.getElementById('chat').getBoundingClientRect(); return [r.width / innerWidth, r.height / innerHeight]; }); assert.ok(share[0] > .6 && share[1] > .6, 'chat is the biggest thing: ' + share); assert.ok(await atEnd(), 'newest messages show');
    await sw('Face cam').click(); await g.locator('#switches button[aria-pressed=false]', { hasText: 'Face cam' }).waitFor(); assert.equal(obs.items.Gameplay[1][1], false); await sw('Face cam').click(); await g.locator('#switches button[aria-pressed=true]', { hasText: 'Face cam' }).waitFor();
    await sw('Starting soon').click(); await g.getByText('This scene has no sources.').waitFor(); assert.equal(obs.scene, 'Starting soon'); await sw('Gameplay').click(); await sw('Game capture').waitFor();
    // choosing which scenes and sources sit beside the chat, without touching OBS
    const sets = obs.calls.length, choose = (n) => g.locator('#switches').getByRole('button', { name: n });
    await choose('Choose which scenes').click(); await sw('Ending').click(); await g.locator('.choice[aria-pressed=false]', { hasText: 'Ending' }).waitFor(); await sw('Starting soon').click(); await g.locator('.choice[aria-pressed=false]', { hasText: 'Starting soon' }).waitFor(); await g.screenshot({ path: out + '/chat-choose.png' });
    await choose('Done choosing').click(); assert.equal(await sw('Ending').count(), 0); assert.equal(await sw('Just chatting').count(), 1); assert.equal(obs.calls.length, sets, 'choosing never changes OBS');
    await choose('Choose which sources').click(); await sw('Alerts').click(); await g.locator('.choice[aria-pressed=false]', { hasText: 'Alerts' }).waitFor(); await choose('Done choosing').click(); assert.equal(await sw('Alerts').count(), 0); await g.screenshot({ path: out + '/chat-chosen.png' });
    await choose('Choose which scenes').click(); await choose('Show none').click(); await g.locator('.choice[aria-pressed=false]').nth(4).waitFor(); await choose('Done choosing').click(); await g.getByText('You left these out').waitFor(); await g.reload(); await g.getByText('You left these out').waitFor();
    await choose('Choose which scenes').click(); await choose('Show all').click(); await g.locator('.choice[aria-pressed=true]').nth(4).waitFor(); await choose('Done choosing').click(); await sw('Ending').waitFor();
    await g.locator('#lines').evaluate((l) => { l.scrollTop = 0; }); await sleep(100); tw.say('moonrider', 'are you reading back?', ''); await g.locator('#newest').waitFor(); await g.locator('#newest').click(); assert.ok(await atEnd()); await g.locator('#newest').waitFor({ state: 'hidden' });
    const size = () => g.locator('#lines').evaluate((l) => parseFloat(getComputedStyle(l).fontSize)), was = await size(); await g.locator('#larger').click(); assert.equal(await size(), was + 2); await g.locator('#smaller').click(); assert.ok(await atEnd());
    await g.locator('#edit').click(); await k('Clip that').waitFor(); assert.ok(await g.getByLabel('Give most of this page to chat').isChecked()); await sleep(100); await g.screenshot({ path: out + '/chat-edit.png' }); await g.locator('#edit').click(); await sw('Face cam').waitFor();
    for (const [n, width, height] of [['tablet-tall', 924, 1480], ['small', 1000, 640], ['phone-wide', 915, 412], ['s7-wide', 640, 360], ['s7', 360, 640], ['phone', 412, 915]]) { await g.setViewportSize({ width, height }); await sleep(300); await g.screenshot({ path: `${out}/chat-${n}.png` }); assert.ok(await g.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight + 1), n + ' fits'); assert.ok(await atEnd(), n + ' shows the newest'); }
    // typing with an on-screen keyboard taking the lower part of the screen
    await g.locator('#sayText').focus(); for (const [n, width, height] of [['phone', 412, 560], ['s7', 360, 370], ['tablet', 1480, 520]]) { await g.setViewportSize({ width, height }); await sleep(200); await g.screenshot({ path: `${out}/typing-${n}.png` }); assert.ok(await g.locator('#say button').isVisible() && await atEnd() && await g.evaluate(() => document.getElementById('lines').clientHeight > innerHeight * .3 && document.documentElement.scrollHeight <= innerHeight + 1), n + ' has room to type'); }
    await g.locator('#sayText').fill('on my way'); await g.locator('#say button').click(); await sleep(200); assert.equal(tw.calls.at(-1)[2].message, 'on my way'); assert.ok(await g.evaluate(() => document.activeElement.id === 'sayText')); await g.locator('#sayText').blur();
    await g.setViewportSize({ width: 1480, height: 924 }); await tab('Live').click(); assert.ok(await g.locator('#switches').isHidden()); await sleep(200); await g.screenshot({ path: out + '/live-after.png' });
    await k('Just chatting').click(); await g.locator('.key.lit', { hasText: 'Just chatting' }).waitFor(); assert.equal(obs.scene, 'Just chatting');
    await k('Clip that').click(); await g.locator('#toast', { hasText: 'Clipped the last 30' }).waitFor();
    await k('End stream').click(); await k('Tap again to end').waitFor(); assert.ok(obs.stream); await g.locator('.key', { hasText: 'Tap again to end' }).click(); await k('Go live').waitFor(); assert.ok(!obs.stream);
    // make a button by tapping
    await g.locator('#edit').click(); await k('Add').click(); await chip('Twitch').click(); await chip('Send a chat message').click(); await chip('Save button').click(); await g.locator('#toast', { hasText: 'Still needed' }).waitFor();
    await g.locator('#f-text').fill('Hello all'); await chip('Add another step').click(); await chip('OBS').click(); await chip('Ending').click(); await g.locator('#bname').fill('My closer'); await sleep(100); await g.screenshot({ path: out + '/builder.png' });
    await chip('Save button').click(); await g.locator('#toast', { hasText: 'saved' }).waitFor(); await g.locator('#edit').click(); await k('My closer').click(); await g.locator('#toast', { hasText: 'Ran 2 steps' }).waitFor(); assert.equal(obs.scene, 'Ending'); assert.equal(tw.calls.at(-1)[2].message, 'Hello all');
    // own code, key recording, OBS command search
    await g.locator('#edit').click(); await k('Add').click(); await chip('Custom').click(); await g.locator('#f-code').fill('await obs.scene("Gameplay")'); await chip('Try it').click(); await sleep(300); assert.equal(obs.scene, 'Gameplay');
    await chip('PC').click(); await chip('Press keys').click(); await chip('Record').click(); await g.keyboard.press('Control+Shift+KeyM'); assert.equal(await g.locator('#f-keys').inputValue(), 'Ctrl+Shift+M');
    await chip('Custom').click(); await chip('Any OBS command').click(); await g.locator('#f-type').fill('transitiondur'); await chip('SetCurrentSceneTransitionDuration').click(); await g.getByText('Details it takes: transitionDuration').waitFor(); await chip('Cancel').click();
    await g.locator('.key', { hasText: 'My closer' }).click(); await chip('Delete').click(); await sleep(200); assert.equal(await g.locator('.key', { hasText: 'My closer' }).count(), 0); await g.locator('#undo').click(); await k('My closer').waitFor(); await g.locator('#edit').click();
    await g.locator('#faders input').first().fill('30'); await sleep(200); assert.ok(obs.audio['Mic/Aux'][1] < -20);
    await g.locator('#gear').click(); await g.locator('.big').waitFor(); await g.screenshot({ path: out + '/setup.png' }); const pin = await g.locator('.big').textContent();
    // a phone pairs with the code
    const f = await open({ viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (Linux; Android 14) Mobile' }, U); await f.locator('#pairPin').fill('12'); await f.getByText('Connect', { exact: true }).click(); await f.getByText('That code is not right').waitFor(); await f.locator('#pairPin').fill(pin); await f.getByText('Connect', { exact: true }).click(); await f.locator('.key').first().waitFor(); await sleep(400); await f.screenshot({ path: out + '/phone.png' });
    await f.locator('#edit').click(); await f.locator('.key', { hasText: 'Clip that' }).click(); await sleep(200); await f.screenshot({ path: out + '/phone-builder.png' }); assert.ok(await f.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scroll');
    // both screens follow each other; the phone notices when it is forgotten
    await g.getByText('Phone', { exact: true }).waitFor(); await g.getByText('Forget').click(); await f.locator('#pair').waitFor({ timeout: 8000 });
    // OBS goes away
    await g.getByText('Back to the deck').click(); obs.close(); await g.locator('#nopic', { hasText: 'OBS is not open' }).waitFor(); await g.setViewportSize({ width: 1000, height: 640 }); await sleep(200); await g.screenshot({ path: out + '/offline.png' });
    assert.deepEqual(errors, []); console.log('UI ok');
  } catch (e) { console.log('FAILED', e.stack.slice(0, 900), errors, slog.slice(-500)); process.exitCode = 1; const c = b.contexts()[0]; if (c) await c.pages()[0].screenshot({ path: out + '/fail.png' }); }
  await b.close(); p.kill(); process.exit();
})();
