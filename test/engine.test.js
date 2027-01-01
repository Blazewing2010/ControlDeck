const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path'), { spawn } = require('child_process');
const fakes = require('./fakes.js'); const P = 14747, dir = fs.mkdtempSync(path.join(os.tmpdir(), 'deck-')); const U = `http://127.0.0.1:${P}`; const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let obs, tw, p, key, st = {}, deck, msgs = [];
const until = async (f, what) => { for (let i = 0; i < 100; i++) { try { if (await f()) return; } catch { /* not yet */ } await sleep(50); } assert.fail('never: ' + what); };
const ask = async (n, b, h) => { const r = await fetch(`${U}/api/${n}`, { method: 'POST', headers: { Authorization: 'Bearer ' + key, ...h }, body: JSON.stringify(b || {}) }); return { code: r.status, h: r.headers, ...(await r.json()) }; };
const listen = async () => { const r = await fetch(`${U}/api/events`, { headers: { Authorization: 'Bearer ' + key } }); (async () => { let b = ''; const d = new TextDecoder(); try { for await (const c of r.body) { b += d.decode(c, { stream: true }); let i; while ((i = b.indexOf('\n\n')) >= 0) { const l = b.slice(0, i); b = b.slice(i + 2); if (!l.startsWith('data')) continue; const m = JSON.parse(l.slice(6)); if (m.t !== 'meters') msgs.push(m); if (m.obs) st = { obs: m.obs, twitch: m.twitch }; if (m.deck) deck = m.deck; } } } catch { /* closed */ } })(); };
const boot = async () => { p = spawn(process.execPath, [path.join(__dirname, '../app/server/main.js'), '--background'], { env: { ...process.env, DECK_DATA: dir, DECK_PORT: P, DECK_FIND: 14748, DECK_TWITCH_ID: 'http://127.0.0.1:14749/oauth2', DECK_TWITCH_API: 'http://127.0.0.1:14749/helix', DECK_TWITCH_EVENTS: 'ws://127.0.0.1:14749' } }); await until(async () => (await fetch(U + '/api/hello')).ok, 'server up'); key = JSON.parse(fs.readFileSync(path.join(dir, 'secrets.json'))).here; await listen(); };
const run = (...steps) => ask('press', { steps });
test.before(async () => { obs = fakes.obs(14455, 'pw'); tw = fakes.twitch(14749); fs.writeFileSync(path.join(dir, 'secrets.json'), JSON.stringify({ obs: { host: '127.0.0.1', port: 14455, password: 'pw' } })); await boot(); });
test.after(() => { p.kill(); obs.close(); tw.close(); tw.chat.forEach((w) => w.terminate()); setTimeout(() => process.exit(), 200); });

test('fills the deck from OBS', async () => { await until(() => st.obs.connected && deck.pages.find((x) => x.id === 'scenes').buttons.length === 5, 'seeded'); assert.equal(deck.pages.find((x) => x.auto === 'sources').buttons.length, 6); assert.ok(deck.pages[0].buttons.some((b) => b.label === 'Take a break')); });
test('OBS actions change OBS and light up', async () => {
  assert.equal((await run({ a: 'scene', scene: 'Just chatting' })).code, 200); await until(() => st.obs.scene === 'Just chatting', 'scene');
  await run({ a: 'source', source: 'Chat box', mode: 'Toggle' }); await until(() => st.obs.items['Just chatting'].find((x) => x.name === 'Chat box').on, 'source on');
  await run({ a: 'source', source: 'Webcam frame', mode: 'Off' }); assert.equal(obs.group[0][1], false);
  await run({ a: 'mute', input: 'Mic/Aux', mode: 'Mute' }); await run({ a: 'mute', input: 'Mic/Aux', mode: 'Mute' }); assert.equal(obs.audio['Mic/Aux'][0], true);
  await run({ a: 'filter', source: 'Face cam', filter: 'Green screen', mode: 'Toggle' }); assert.equal(obs.filters['Face cam'][0][1], false);
  await run({ a: 'profile', profile: 'Recording 4K' }); assert.equal(obs.profile, 'Recording 4K');
  await run({ a: 'stream', mode: 'Go live' }); await run({ a: 'stream', mode: 'Go live' }); assert.equal(obs.calls.filter((c) => c[0] === 'StartStream').length, 1);
  await run({ a: 'obsraw', type: 'SetCurrentSceneTransitionDuration', data: '{"transitionDuration":500}' }); assert.equal(obs.calls.at(-1)[1].transitionDuration, 500);
  await ask('level', { input: 'Music', level: 50 }); await until(() => st.obs.audio.find((x) => x.name === 'Music').level === 50, 'level round trip');
});
test('says plainly what went wrong', async () => { const r = await run({ a: 'scene', scene: 'Nope' }); assert.equal(r.code, 400); assert.match(r.error, /no scene called "Nope"/); assert.match((await run({ a: 'scene' })).error, /still needs/); assert.match((await run({ a: 'clip' })).error, /not connected/); });
test('Twitch sign in, actions, chat, raid', async () => {
  await ask('twitch', { clientId: 'abcdefghijklmnop' }); await until(() => st.twitch.signin && st.twitch.signin.code === 'ABCDEFGH', 'code'); tw.ok = 1; await until(() => st.twitch.connected && st.twitch.live, 'signed in');
  const c = await run({ a: 'clip', secs: '60', title: 'wow' }); assert.match(c.link, /CoolClip/); assert.match(tw.calls.at(-1)[1], /broadcaster_id=42&duration=60&title=wow/);
  assert.equal((await run({ a: 'mark' })).text, 'Highlight marked at 01:42:07');
  await run({ a: 'poll', title: 'Q', choices: 'a\n\nb', secs: 60 }); assert.deepEqual(tw.calls.at(-1)[2].choices, [{ title: 'a' }, { title: 'b' }]);
  await run({ a: 'title', title: 'New', game: 'chess' }); assert.deepEqual(tw.calls.at(-1)[2], { title: 'New', game_id: '9' });
  await until(() => tw.chat.size && tw.calls.filter((x) => x[1].startsWith('/eventsub')).length === 2, 'subscribed'); tw.say('neon', 'hi <b>', '#111111'); await until(() => msgs.some((m) => m.t === 'chat' && m.line.text === 'hi <b>'), 'chat');
  tw.raid('Raider'); await until(() => msgs.some((m) => m.t === 'toast'), 'raid'); assert.equal((await run({ a: 'shout' })).text, 'Shouted out Raider');
  await run({ a: 'twraw', method: 'PATCH', path: '/x?b={me}', body: '{"id":"{me}"}' }); assert.deepEqual(tw.calls.at(-1), ['PATCH', '/x?b=42', { id: '42' }]);
});
test('an expired sign in refreshes once for many calls', async () => { tw.access = 'gone'; const r = await Promise.all([1, 2, 3, 4].map(() => run({ a: 'mark' }))); assert.ok(r.every((x) => x.code === 200)); assert.equal(tw.refreshes, 1); });
test('own code, waits and several steps', async () => { const r = await run({ a: 'code', code: 'await obs.scene("Ending"); await obs.mute("Mic/Aux", false); await twitch.say("x"); return "did it";' }); assert.equal(r.text, 'did it'); assert.equal(obs.scene, 'Ending'); assert.equal((await run({ a: 'wait', secs: 0.01 }, { a: 'scene', scene: 'Gameplay' })).text, 'Ran 2 steps'); assert.match((await run({ a: 'wait', secs: 0 }, { a: 'code', code: 'nope(' })).error, /^Step 2/); assert.match((await run({ a: 'script', cmd: 'echo hi' })).text, /hi/); });
test('editing, undo, and surviving a restart', async () => {
  const { id } = await ask('edit', { op: 'put', page: 'live', button: { label: 'Mine', color: 'Red', steps: [{ a: 'keys', keys: 'Ctrl+F1' }] } }); await until(() => deck.pages[0].buttons.at(-1).id === id, 'added');
  await ask('edit', { op: 'move', page: 'live', id, to: 'twitch' }); await until(() => deck.pages.find((x) => x.id === 'twitch').buttons.at(-1).id === id, 'moved'); await ask('edit', { op: 'drop', page: 'twitch', id }); await ask('edit', { op: 'undo' }); await until(() => deck.pages.find((x) => x.id === 'twitch').buttons.at(-1).id === id, 'undone');
  assert.equal((await ask('press', { id: 'mine' })).code, 200); assert.equal((await ask('edit', { op: 'constructor' })).code, 400);
  const scenes = deck.pages.find((x) => x.id === 'scenes').buttons[0].id; await ask('edit', { op: 'drop', page: 'scenes', id: scenes }); p.kill(); await sleep(300); st = {}; await boot(); await until(() => st.obs.connected && st.twitch.connected, 'back'); await sleep(200); assert.equal(deck.pages.find((x) => x.id === 'scenes').buttons.length, 4, 'a deleted scene button stays deleted');
});
test('strangers are kept out', async () => {
  const bad = { Authorization: '' }; for (const n of ['press', 'edit', 'setup', 'program', 'computer']) assert.equal((await ask(n, {}, bad)).code, 401, n); assert.equal((await fetch(U + '/api/events')).status, 401);
  assert.equal((await ask('press', { id: 'mine' }, { Origin: 'http://evil.example' })).code, 403); assert.equal((await fetch(U + '/../server/main.js')).status, 404); assert.equal((await fetch(U + '/%2e%2e/data/secrets.json')).status, 404);
  const { pin } = await ask('setup'); const r = await ask('pair', { pin, name: 'Tab' }, bad); assert.equal(r.code, 200); const cookie = r.h.get('set-cookie').split(';')[0]; assert.match(r.h.get('set-cookie'), /HttpOnly; SameSite=Strict/);
  assert.equal((await ask('setup', {}, { ...bad, cookie })).code, 200); const s = await ask('setup'); assert.notEqual(s.pin, pin); await ask('forget', { id: s.devices[0].id }); assert.equal((await ask('setup', {}, { ...bad, cookie })).code, 401);
  for (let i = 0; i < 5; i++) await ask('pair', { pin: '0' }, bad); assert.equal((await ask('pair', { pin: (await ask('setup')).pin }, bad)).code, 429);
});
test('reconnects when OBS restarts', async () => { obs.close(); await until(() => !st.obs.connected, 'noticed'); obs = fakes.obs(14455, 'pw'); await until(() => st.obs.connected, 'reconnected'); });
test('older decks gain the chat page once', () => {
  const { first, upgrade } = require('../app/server/defaults.js'), old = first(); old.v = 1; old.pages = old.pages.filter((p) => !p.chat); old.pages[0].buttons.push({ id: 'aaaaaaaaaaaa', label: 'Mute mic', color: 'Red', steps: [{ a: 'mute', input: 'Mic' }] });
  const names = old.pages.map((p) => p.name); assert.ok(upgrade(old)); assert.ok(old.pages[1].chat); assert.equal(old.pages[1].buttons[0].label, 'Mute mic'); assert.notEqual(old.pages[1].buttons[0].id, 'aaaaaaaaaaaa');
  assert.deepEqual(old.pages.filter((p) => !p.chat).map((p) => p.name), names); old.pages.splice(1, 1); assert.equal(upgrade(old), false); assert.equal(old.pages.length, names.length, 'a deleted chat page stays deleted');
});

test('the turning year changes on the first day of each season', () => {
  const { season } = require('../app/web/themes.js'), on = (m, d, z = 'America/Edmonton') => season(new Date(2027, m - 1, d, 12), z);
  for (const [m, d, name] of [[1, 1, 'winter'], [3, 19, 'winter'], [3, 20, 'spring'], [6, 20, 'spring'], [6, 21, 'summer'], [9, 21, 'summer'], [9, 22, 'fall'], [12, 20, 'fall'], [12, 21, 'winter'], [12, 31, 'winter']]) assert.equal(on(m, d), name, `${m}/${d}`);
  assert.equal(on(1, 1, 'Australia/Sydney'), 'summer'); assert.equal(on(7, 1, 'America/Sao_Paulo'), 'winter'); assert.equal(on(1, 1, ''), 'winter');
});

test('every look is in one group of the picker', () => {
  const { T, GROUPS } = require('../app/web/themes.js'), all = Object.values(GROUPS).flat(); assert.deepEqual([...all].sort(), [...Object.keys(T), 'year'].sort());
});
