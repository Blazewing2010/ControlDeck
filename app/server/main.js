'use strict';
// Control Deck: runs on the streaming computer and serves the deck to every paired screen.
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), dgram = require('dgram');
const { randomBytes, randomInt, createHash, timingSafeEqual } = require('crypto');
const { spawn } = require('child_process');
const { Obs, REQUESTS } = require('./obs.js');
const { Twitch } = require('./twitch.js');
const { Pc, WIN } = require('./pc.js');
const { first, seed, uid, upgrade } = require('./defaults.js');
const { A } = require('../web/actions.js');
const Looks = require('../web/themes.js');

const ROOT = path.join(__dirname, '..'), WEB = path.join(ROOT, 'web');
// Settings live in the Windows profile, so that a new version never replaces them. An older copy keeps the folder it already uses.
const HERE = path.join(ROOT, 'data');
const DATA = process.env.DECK_DATA || (fs.existsSync(path.join(HERE, 'secrets.json')) || !WIN || !process.env.LOCALAPPDATA ? HERE : path.join(process.env.LOCALAPPDATA, 'Control Deck'));
const VERSION = '1.4.0';
const { clientId: OURS } = require('./twitch-app.json'); // when set, people can sign in to Twitch without registering anything
const PORT = +process.env.DECK_PORT || 4747, FIND = +process.env.DECK_FIND || 4748;
const QUIET = process.argv.includes('--background');
fs.mkdirSync(DATA, { recursive: true });
const file = (n) => path.join(DATA, n);
const read = (n, or) => {
  for (const f of [file(n), file(n + '.bak')]) try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { /* try the next */ }
  return or();
};
const write = (n, v) => { const f = file(n); fs.writeFileSync(f + '.new', JSON.stringify(v, null, 1)); try { fs.copyFileSync(f, f + '.bak'); } catch { /* first save */ } fs.renameSync(f + '.new', f); };
const log = (m) => { const l = `${new Date().toISOString()} ${m}`; try { console.log(l); } catch { /* no window to print to */ } try { if (fs.existsSync(file('log.txt')) && fs.statSync(file('log.txt')).size > 5e5) fs.renameSync(file('log.txt'), file('log-old.txt')); fs.appendFileSync(file('log.txt'), l + '\n'); } catch { /* logging must never stop the deck */ } };
process.on('unhandledRejection', (e) => log('error: ' + (e && e.stack || e)));
process.on('uncaughtException', (e) => { log('error: ' + e.stack); if (e.code === 'EADDRINUSE') process.exit(1); });

const cfg = read('deck.json', first); const upgraded = upgrade(cfg); cfg.looks = Array.isArray(cfg.looks) ? cfg.looks.map(Looks.tidy).filter((l) => l.id) : [];
const secret = read('secrets.json', () => ({}));
secret.here = secret.here || randomBytes(24).toString('hex'); secret.devices = secret.devices || []; secret.twitch = secret.twitch || {}; secret.obs = secret.obs || {};
const saveSecret = () => write('secrets.json', secret);
saveSecret();
const saveDeck = () => { write('deck.json', cfg); send({ t: 'deck', deck: { pages: cfg.pages, looks: cfg.looks } }); };

const obs = new Obs(() => secret.obs);
const twitch = new Twitch({ get: () => secret.twitch, set: (p) => { Object.assign(secret.twitch, p); saveSecret(); } });
const pc = new Pc(log);
const press = async (which) => {
  const w = String(which).toLowerCase();
  const all = cfg.pages.flatMap((p) => p.buttons), { nameOf } = require('../web/actions.js');
  const b = all.find((x) => x.id === which) || all.find((x) => (x.label || nameOf(x.steps[0], state())).toLowerCase() === w);
  if (!b) throw new Error(`There is no button called "${which}"`);
  return run(b.steps);
};
const run = require('./run.js')({ obs, twitch, pc, log, press });
obs.on('log', log); twitch.on('log', log);

// Every open screen listens on one stream of events
const screens = new Set();
const send = (m, to) => { const d = `data: ${JSON.stringify(m)}\n\n`; for (const s of to ? [to] : screens) if (m.t !== 'meters' || s.res.writableLength < 65536) s.res.write(d); };
const state = () => ({ obs: obs.state, twitch: twitch.state });
let due = null;
const changed = () => { if (!due) due = setTimeout(() => { due = null; send({ t: 'state', ...state() }); }, 40); };
obs.on('state', changed); twitch.on('state', changed);
obs.on('ready', () => { if (seed(cfg, obs.state)) saveDeck(); });
let lastMeters = 0;
obs.on('meters', () => { const n = Date.now(); if (screens.size && n - lastMeters > 90) { lastMeters = n; send({ t: 'meters', m: obs.meters }); } });
twitch.on('chat', (line) => send({ t: 'chat', line }));
twitch.on('toast', (text) => send({ t: 'toast', text }));
let shooting = false;
setInterval(async () => {
  if (shooting || !obs.state.connected || ![...screens].some((s) => s.watch)) return;
  shooting = true;
  try { const r = await obs.call('GetSourceScreenshot', { sourceName: obs.state.scene, imageFormat: 'jpg', imageWidth: 480, imageCompressionQuality: 60 }); for (const s of screens) if (s.watch && s.res.writableLength < 65536) send({ t: 'shot', src: r.imageData }, s); } catch { /* a scene change can interrupt it */ } finally { shooting = false; }
}, 1000);
if (upgraded) saveDeck();
setInterval(() => { for (const s of screens) s.res.write(': still here\n\n'); }, 15000);

// Pairing: a six digit code shown on a screen that is already paired
const hash = (k) => createHash('sha256').update(k).digest('hex');
let pin = '', wrong = 0, locked = 0;
const newPin = () => { pin = String(randomInt(0, 1e6)).padStart(6, '0'); wrong = 0; };
newPin(); setInterval(() => { newPin(); send({ t: 'pin' }); }, 10 * 60000);
const same = (a, b) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
const device = (req) => {
  const c = /(?:^|;\s*)deck=([a-f0-9]{48})/.exec(req.headers.cookie || ''), b = /^Bearer ([a-f0-9]{48})$/.exec(req.headers.authorization || '');
  const k = b ? b[1] : c ? c[1] : '';
  if (!k) return null;
  if (same(k, secret.here)) return { id: 'here', name: 'This computer' };
  const h = hash(k); return secret.devices.find((d) => same(d.hash, h)) || null;
};
const addDevice = (name, kind) => { const key = randomBytes(24).toString('hex'); const d = { id: uid(), name: String(name || 'New screen').slice(0, 40), kind, hash: hash(key), added: Date.now() }; secret.devices.push(d); saveSecret(); send({ t: 'devices' }); return key; };
const cookie = (k) => `deck=${k}; Path=/; HttpOnly; SameSite=Strict; Max-Age=34560000`;
const addresses = () => Object.entries(os.networkInterfaces()).flatMap(([n, l]) => l.filter((a) => a.family === 'IPv4' && !a.internal && !a.address.startsWith('169.254.')).map((a) => ({ n, a: a.address, odd: /vethernet|virtual|vmware|wsl|docker|hyper-v|loopback|tailscale|zerotier|wireguard|vpn/i.test(n) }))).sort((x, y) => x.odd - y.odd || y.a.startsWith('192.168.') - x.a.startsWith('192.168.')).map((x) => `http://${x.a}:${PORT}`);

// Changes to the deck itself
const undo = [];
const text = (v, n) => String(v == null ? '' : v).slice(0, n);
function clean(b) {
  const steps = (Array.isArray(b.steps) ? b.steps : []).filter((s) => s && A[s.a]).map((s) => { const o = { a: s.a }; for (const f of A[s.a].fields) if (s[f.k] !== undefined && s[f.k] !== '') o[f.k] = f.type === 'num' ? +s[f.k] : text(s[f.k], 20000); if (s.name) o.name = text(s.name, 200); return o; });
  if (!steps.length) throw new Error('A button needs at least one step');
  return { id: /^[a-f0-9]{12}$/.test(b.id) ? b.id : uid(), label: text(b.label, 80), color: text(b.color, 12), ...(b.icon ? { icon: text(b.icon, 12) } : {}), steps };
}
const edits = {
  put({ page, button, at }) { const p = find(page), b = clean(button), i = p.buttons.findIndex((x) => x.id === b.id); if (i >= 0) p.buttons[i] = b; else p.buttons.splice(at === undefined ? p.buttons.length : at, 0, b); return { id: b.id }; },
  drop({ page, id }) { const p = find(page); p.buttons = p.buttons.filter((x) => x.id !== id); },
  move({ page, id, by, to }) {
    const p = find(page), i = p.buttons.findIndex((x) => x.id === id); if (i < 0) return;
    const [b] = p.buttons.splice(i, 1);
    if (to && to !== page) find(to).buttons.push(b); else p.buttons.splice(Math.max(0, Math.min(p.buttons.length, i + (+by || 0))), 0, b);
  },
  addPage({ name }) { const p = { id: uid(), name: text(name, 30) || 'New page', buttons: [] }; cfg.pages.push(p); return { id: p.id }; },
  namePage({ page, name }) { find(page).name = text(name, 30) || 'Page'; },
  dropPage({ page }) { if (cfg.pages.length < 2) throw new Error('Keep at least one page'); find(page); cfg.pages = cfg.pages.filter((p) => p.id !== page); },
  chatPage({ page, on }) { const p = find(page); if (on) p.chat = true; else delete p.chat; },
  chatShow({ page, kind, names, show }) {
    const p = find(page); if (!['scenes', 'sources'].includes(kind) || !Array.isArray(names)) throw new Error('Unknown change');
    const out = new Set((p.hide || {})[kind] || []); for (const n of names.slice(0, 1000)) { if (show) out.delete(text(n, 400)); else out.add(text(n, 400)); }
    p.hide = { ...p.hide, [kind]: [...out].slice(-2000) };
  },
  movePage({ page, by }) { const i = cfg.pages.indexOf(find(page)); const [p] = cfg.pages.splice(i, 1); cfg.pages.splice(Math.max(0, Math.min(cfg.pages.length, i + (+by || 0))), 0, p); }
};
const find = (id) => { const p = cfg.pages.find((x) => x.id === id); if (!p) throw new Error('That page is gone'); return p; };

// Looks people made, shared by every screen. A background picture is kept as its own file beside the settings.
const PICS = file('looks'), picFile = (l) => path.join(PICS, `${l.id}-${l.pic}.jpg`);
const dropPic = (l) => { if (l && l.pic) fs.rmSync(picFile(l), { force: true }); };

const START = ['Control Deck.exe', 'Control Deck.cmd'].map((f) => path.join(ROOT, '..', f)).find((f) => fs.existsSync(f)) || path.join(ROOT, '..', 'Control Deck.exe');
let appList = null;
const api = {
  async press({ steps, id }) { return id ? press(id) : run(clean({ steps }).steps); },
  async edit(b) {
    if (b.op === 'undo') { if (!undo.length) throw new Error('Nothing to undo'); cfg.pages = JSON.parse(undo.pop()); saveDeck(); return {}; }
    if (!Object.hasOwn(edits, b.op)) throw new Error('Unknown change');
    const before = JSON.stringify(cfg.pages); let r;
    try { r = edits[b.op](b); } catch (e) { cfg.pages = JSON.parse(before); throw e; }
    undo.push(before); if (undo.length > 50) undo.shift(); saveDeck(); return r || {};
  },
  async look({ look, picture }) {
    const l = Looks.tidy(look), i = cfg.looks.findIndex((x) => x.id === l.id), old = cfg.looks[i]; if (!old) { l.id = uid(); if (cfg.looks.length >= 200) throw new Error('That is a lot of looks. Delete one first.'); }
    if (picture) {
      const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(picture), b = m && Buffer.from(m[1], 'base64');
      if (!b || b[0] !== 0xff || b[1] !== 0xd8) throw new Error('That picture could not be read');
      l.pic = randomBytes(8).toString('hex'); fs.mkdirSync(PICS, { recursive: true }); fs.writeFileSync(picFile(l), b);
    } else if (l.pic && (!old || old.pic !== l.pic)) l.pic = '';
    if (old && old.pic !== l.pic) dropPic(old);
    if (old) cfg.looks[i] = l; else cfg.looks.push(l);
    saveDeck(); return { look: l };
  },
  async dropLook({ id }) { dropPic(cfg.looks.find((l) => l.id === id)); cfg.looks = cfg.looks.filter((l) => l.id !== id); saveDeck(); },
  async level({ input, level }) { await obs.volume(input, level); },
  async say({ text: t }) { await twitch.say(t); },
  async apps() { return { apps: appList || (appList = await pc.apps()) }; },
  async browse() { return { path: await pc.ask({ do: 'browse' }, 600000) }; },
  async setup(b, dev) { return { version: VERSION, data: DATA, easy: !!OURS, pin, urls: addresses(), pc: os.hostname(), win: WIN, here: dev.id, devices: secret.devices.map(({ id, name, added }) => ({ id, name, added })), obs: { host: secret.obs.host || '', port: secret.obs.port || '', password: !!secret.obs.password }, clientId: secret.twitch.clientId || '', login: await pc.ask({ do: 'login?' }).catch(() => false) }; },
  async forget({ id }) { secret.devices = secret.devices.filter((d) => d.id !== id); saveSecret(); for (const s of screens) if (s.dev === id) s.res.end(); send({ t: 'devices' }); },
  async program({ name }) { return { key: addDevice(name || 'Another program', 'program') }; },
  async obs({ host, port, password }) { secret.obs = { host: text(host, 200).trim(), port: +port || '', password: password === undefined ? secret.obs.password : text(password, 200) }; saveSecret(); obs.restart(); },
  async twitch({ clientId }) { await twitch.signin(clientId || OURS || secret.twitch.clientId); },
  async twitchout() { twitch.signout(); },
  async computer({ what, on }) {
    if (what === 'login') await pc.ask({ do: 'login', on: !!on, text: START, folder: path.dirname(START) });
    if (what === 'shortcut') await pc.ask({ do: 'shortcut', text: START, folder: path.dirname(START) });
    if (what === 'ontop') await pc.ask({ do: 'ontop', on: !!on });
    if (what === 'stop') setTimeout(() => { obs.stop(); pc.stop(); process.exit(0); }, 200);
  }
};
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.apk': 'application/vnd.android.package-archive' };
const FILES = new Map();
(function walk(d, u) { for (const e of fs.readdirSync(d, { withFileTypes: true })) e.isDirectory() ? walk(path.join(d, e.name), u + e.name + '/') : FILES.set(u + e.name, path.join(d, e.name)); })(WEB, '/');
FILES.set('/', FILES.get('/index.html'));

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://deck'), p = url.pathname;
  const reply = (code, v, h) => { res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...h }); res.end(JSON.stringify(v)); };
  try {
    if (req.method === 'GET' && FILES.has(p)) {
      const f = FILES.get(p);
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer', 'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'" });
      return fs.createReadStream(f).pipe(res);
    }
    if (p === '/api/hello') return reply(200, { app: 'control-deck' });
    // Web pages from elsewhere may not talk to the deck
    if (req.headers.origin && req.headers.origin !== 'http://' + req.headers.host) return reply(403, { error: 'Not allowed' });
    const dev = device(req);
    if (req.method === 'GET' && p === '/api/events') {
      if (!dev) return reply(401, { error: 'Not paired' });
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' });
      const s = { res, dev: dev.id, watch: url.searchParams.get('watch') === '1' };
      screens.add(s); req.on('close', () => screens.delete(s));
      return send({ t: 'hello', deck: { pages: cfg.pages, looks: cfg.looks }, ...state(), chat: twitch.chat, requests: REQUESTS }, s);
    }
    if (req.method === 'GET' && p.startsWith('/looks/')) {
      const l = dev && cfg.looks.find((x) => x.pic && p === `/looks/${x.id}-${x.pic}.jpg`); if (!l || !fs.existsSync(picFile(l))) return reply(404, { error: 'Not found' });
      res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' }); return fs.createReadStream(picFile(l)).pipe(res);
    }
    if (req.method !== 'POST' || !p.startsWith('/api/')) return reply(404, { error: 'Not found' });
    let raw = ''; req.setEncoding('utf8');
    for await (const c of req) { raw += c; if (raw.length > 1e6) return reply(413, { error: 'Too big' }); }
    const body = raw ? JSON.parse(raw) : {}, name = p.slice(5);
    if (name === 'pair') {
      if (body.key) { const d = device({ headers: { authorization: 'Bearer ' + body.key } }); return d ? reply(200, {}, { 'Set-Cookie': cookie(body.key) }) : reply(401, { error: 'That link has expired' }); }
      if (Date.now() < locked) return reply(429, { error: 'Too many wrong codes. Wait a minute, then use the new code.' });
      if (!same(text(body.pin, 6).padEnd(6), pin)) { if (++wrong >= 5) { newPin(); locked = Date.now() + 60000; send({ t: 'pin' }); } return reply(401, { error: 'That code is not right' }); }
      newPin(); send({ t: 'pin' });
      return reply(200, {}, { 'Set-Cookie': cookie(addDevice(body.name, 'screen')) });
    }
    if (!dev) return reply(401, { error: 'Not paired' });
    if (!Object.hasOwn(api, name)) return reply(404, { error: 'Not found' });
    return reply(200, (await api[name](body, dev)) || {});
  } catch (e) { log(`${p}: ${e.message}`); if (!res.headersSent) reply(400, { error: e.message }); else res.end(); }
});

// The deck's own window on this computer
function openWindow() {
  const url = `http://localhost:${PORT}/#key=${secret.here}`;
  if (!WIN) return log('open ' + url);
  const at = [process.env['ProgramFiles(x86)'], process.env.ProgramFiles, process.env.LOCALAPPDATA].filter(Boolean);
  const exe = [...at.map((d) => path.join(d, 'Microsoft', 'Edge', 'Application', 'msedge.exe')), ...at.map((d) => path.join(d, 'Google', 'Chrome', 'Application', 'chrome.exe'))].find((f) => fs.existsSync(f));
  const p = exe ? spawn(exe, ['--app=' + url, '--user-data-dir=' + path.join(DATA, 'window'), '--window-size=1480,960', '--no-first-run', '--no-default-browser-check'], { detached: true, stdio: 'ignore' }) : spawn('explorer.exe', [url], { detached: true, stdio: 'ignore' });
  p.on('error', (e) => log('window: ' + e.message)); p.unref();
}
(async () => {
  const other = await new Promise((done) => http.get({ host: '127.0.0.1', port: PORT, path: '/api/hello', timeout: 8000 }, (r) => { let t = ''; r.on('data', (d) => { t += d; }); r.on('end', () => { try { done(JSON.parse(t)); } catch { done(null); } }); }).on('timeout', function () { this.destroy(); }).on('error', () => done(null)));
  if (other && other.app === 'control-deck') { if (!QUIET) openWindow(); return setTimeout(() => process.exit(0), 500); }
  server.listen(PORT, '0.0.0.0', () => {
    log('Control Deck is running on port ' + PORT);
    obs.start(); twitch.start(); pc.start();
    if (!QUIET) openWindow();
  });
  // Lets the Android app find this computer on the home network
  const u = dgram.createSocket({ type: 'udp4', reuseAddr: true });
  u.on('message', (m, r) => { if (String(m) === 'control-deck?') u.send(JSON.stringify({ app: 'control-deck', port: PORT, name: os.hostname() }), r.port, r.address); });
  u.on('error', (e) => { log('finder: ' + e.message); u.close(); });
  u.bind(FIND);
})();
