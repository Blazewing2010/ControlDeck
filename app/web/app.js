'use strict';
{
const { A, fresh, nameOf, lit } = Deck;
const $ = (id) => document.getElementById(id);
// Builds elements without ever treating names from OBS or chat as HTML
const el = (tag, props, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'on') for (const [n, f] of Object.entries(v)) e.addEventListener(n, f);
    else if (k === 'css') for (const [n, x] of Object.entries(v)) e.style.setProperty(n, x);
    else if (k in e && !k.includes('-') && k !== 'list') e[k] = v; else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...kids.flat().filter((x) => x !== null && x !== undefined && x !== false));
  return e;
};
const btn = (label, click, props) => el('button', { type: 'button', on: { click }, ...props }, label);
const ICONS = {
  scene: 'M3 5h18v12H3zM8 21h8M12 17v4', eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z', stack: 'M12 3 2 8l10 5 10-5zM2 13l10 5 10-5',
  mic: 'M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3', wand: 'M4 20 15 9M17 3v4M15 5h4M20 11v3M18.5 12.5h3M9 4v2M8 5h2',
  cast: 'M12 11a1 1 0 1 0 0 2 1 1 0 0 0 0-2zM8 8a6 6 0 0 0 0 8M16 8a6 6 0 0 1 0 8M5 5a10 10 0 0 0 0 14M19 5a10 10 0 0 1 0 14', rec: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  back: 'M4 12a8 8 0 1 0 3-6.2M4 4v5h5M12 8v4l3 2', swap: 'M4 8h15l-4-4M20 16H5l4 4', key: 'M3 6h18v12H3zM7 10h.01M11 10h.01M15 10h.01M8 14h8', film: 'M4 9h16v11H4zM4 9l2-5h15l-1 5M9 4 7 9M14 4l-2 5',
  flag: 'M5 21V4h13l-3 4 3 4H5', ad: 'M4 10v4h3l8 4V6l-8 4zM18 9a4 4 0 0 1 0 6', clock: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 8v4l3 2', pen: 'M4 20l1-5L16 4l4 4L9 19zM14 6l4 4', poll: 'M5 20V11M12 20V4M19 20v-6',
  star: 'M12 3l2.7 5.7 6.3.8-4.6 4.3 1.2 6.2-5.6-3.1L6.4 20l1.2-6.2L3 9.5l6.3-.8z', chat: 'M4 5h16v11H10l-5 4v-4H4z', shield: 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z', raid: 'M13 3 5 14h6l-1 7 9-12h-6z',
  app: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', vol: 'M4 10v4h3l5 4V6l-5 4zM16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11', play: 'M5 5v14l8-7zM16 5v14M20 5v14', lock: 'M5 11h14v10H5zM8 11V8a4 4 0 0 1 8 0v3',
  web: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18', code: 'M8 7l-5 5 5 5M16 7l5 5-5 5', link: 'M9 15l6-6M10 6l2-2a5 5 0 0 1 7 7l-2 2M14 18l-2 2a5 5 0 0 1-7-7l2-2', plus: 'M12 6v12M6 12h12',
  gear: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM19 12l2-1.500-2-3.500-2.400.900-2.100-1.200L14 4h-4l-.500 2.700-2.100 1.200L5 7l-2 3.500L5 12l-2 1.500L5 17l2.400-.900 2.100 1.200L10 20h4l.500-2.700 2.100-1.200L19 17l2-3.500z'
};
const icon = (n) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', width: 26, height: 26, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.9, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' })) s.setAttribute(k, v); const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', ICONS[n] || ICONS.star); s.append(p); return s; };
const keep = { get(k, or) { try { const v = localStorage.getItem('deck.' + k); return v === null ? or : v; } catch (e) { return or; } }, set(k, v) { try { localStorage.setItem('deck.' + k, v); } catch (e) { /* private mode */ } } };

let deck = null, st = null, requests = {}, page = keep.get('page', ''), editing = false, draft = null, step = 0, armed = '', busy = new Set(), apps = null, recording = false, events = null, setupOpen = false;
const pageNow = () => deck.pages.find((p) => p.id === page) || deck.pages[0];

async function ask(name, body) {
  let r;
  try { r = await fetch('/api/' + name, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) }); } catch (e) { throw new Error('Your computer did not answer'); }
  const d = await r.json().catch(() => ({}));
  if (r.status === 401 && name !== 'pair') { showPair(); throw new Error('This screen needs to be paired again'); }
  if (!r.ok) throw new Error(d.error || 'That did not work');
  return d;
}
const tried = (f) => async (...a) => { try { return await f(...a); } catch (e) { toast(e.message, true); } };
let toastTimer;
function toast(t, bad, link) {
  const b = $('toast'); b.textContent = t; b.className = bad ? 'bad' : ''; b.hidden = false;
  if (link && /^https:\/\//.test(link)) b.append(' ', el('a', { href: link, target: '_blank', rel: 'noopener' }, 'Open'));
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { b.hidden = true; }, bad || link ? 6000 : 2500);
}

// ---------- Deck ----------
function drawTop() {
  const live = st.obs.streaming || st.twitch.live;
  $('title').textContent = pageNow().name;
  $('air').className = live ? 'live' : '';
  tick();
  const bits = [];
  if (st.twitch.live) bits.push(el('span', {}, st.twitch.viewers + ' watching'));
  bits.push(st.obs.connected ? el('span', {}, 'OBS connected') : el('b', {}, st.obs.problem));
  bits.push(st.twitch.connected ? el('span', {}, 'Twitch: ' + st.twitch.login) : el('b', {}, 'Twitch not connected'));
  if (st.obs.profile) bits.push(el('span', {}, 'Profile: ' + st.obs.profile));
  $('status').replaceChildren(...bits);
  $('edit').textContent = editing ? 'Done' : innerWidth < 500 ? 'Program' : 'Program buttons'; $('edit').className = editing ? 'gold' : 'quiet';
  $('undo').hidden = !editing; $('app').classList.toggle('editing', editing); $('app').classList.toggle('live', live);
}
function tick() {
  if (!st) return;
  const live = st.obs.streaming || st.twitch.live, from = st.obs.streamStart || (st.twitch.started ? Date.parse(st.twitch.started) : 0);
  const s = Math.max(0, Math.floor((Date.now() - from) / 1000));
  $('air').textContent = !live ? 'Off air' : from ? `On air ${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}` : 'On air';
}
setInterval(tick, 1000);
function drawTabs() {
  const tabs = deck.pages.map((p) => btn(p.name, () => { page = p.id; keep.set('page', page); draft = null; choosing = ''; draw(); }, { 'aria-pressed': String(p === pageNow()) }));
  if (editing) tabs.push(btn('+', tried(async () => { const r = await ask('edit', { op: 'addPage', name: 'New page' }); page = r.id; draft = null; draw(); }), { className: 'plus', 'aria-label': 'Add a page' }));
  $('tabs').replaceChildren(...tabs);
}
// A page can give most of the window to chat. Its own buttons become a strip, with scenes, sources and sound beside it.
function layout() {
  const big = !!pageNow().chat && !editing, was = $('body').classList.contains('bigchat');
  $('app').classList.toggle('chatting', big); $('body').classList.toggle('bigchat', big); $('grid').hidden = big && !pageNow().buttons.length;
  if (big !== was) { drawSwitches(); toNewest(); }
}
function drawGrid() {
  layout();
  const p = pageNow(), keys = p.buttons.map((b) => {
    const x = draft && draft.id === b.id ? draft : b, s = x.steps[0], d = A[s.a], on = lit(s, st), look = Looks.now, color = look.LAMP[x.color] ? x.color : 'White';
    const name = armed === b.id ? 'Tap again to end' : x.label || nameOf(s, st);
    const tag = x.steps.length > 1 ? x.steps.length + ' steps' : !on ? '' : s.a === 'scene' && !st.obs.streaming ? 'Showing' : d.tag || 'On';
    return el('button', { type: 'button', className: 'key' + (on ? ' lit' : '') + (tag ? ' noted' : '') + (draft && draft.id === b.id ? ' sel' : '') + (busy.has(b.id) ? ' busy' : ''), 'aria-pressed': String(on), 'data-color': color, css: { '--lamp': look.LAMP[color], '--litink': look.LITINK[color], '--c1': look.CLOTH[color][0], '--c2': look.CLOTH[color][1] }, on: { click: (e) => (editing ? pick(b) : press(b, e.currentTarget)) } },
      el('span', { className: 'top' }, icon(x.icon || d.icon), tag ? el('span', { className: 'tag' }, tag) : null), el('span', { className: 'name', lang: 'en' }, name));
  });
  const blank = (label) => el('button', { type: 'button', className: 'key blank', on: { click: () => { editing = true; draft = { id: '', label: '', color: A.scene.color, steps: [fresh('scene')], isNew: true }; step = 0; draw(); } } }, el('span', { className: 'top' }, icon('plus')), el('span', { className: 'name' }, label));
  if (editing) {
    if (draft && draft.isNew) { const k = blank(draft.label || nameOf(draft.steps[0], st)); k.classList.add('sel'); keys.push(k); }
    keys.push(blank('Add'));
  } else if (!st.obs.connected && p.auto && !p.buttons.some((b) => ['scene', 'source', 'mute', 'profile'].includes(b.steps[0].a))) keys.unshift(el('div', { className: 'hint' }, `Your ${p.name.toLowerCase()} will appear here once OBS connects. ${st.obs.problem}.`, btn('Open setup', openSetup, { className: 'bright' })));
  else if (!p.buttons.length) keys.push(el('div', { className: 'hint' }, 'This page is empty.', btn('Add a button', () => { editing = true; draw(); }, { className: 'bright' })));
  const main = $('grid'), at = main.scrollTop, had = document.activeElement && main.contains(document.activeElement) ? [...main.children].indexOf(document.activeElement) : -1;
  main.replaceChildren(...keys); main.scrollTop = at;
  if (had >= 0 && main.children[had]) main.children[had].focus({ preventScroll: true });
}
const ends = (b) => st.obs.streaming && b.steps.some((s) => s.a === 'stream' && s.mode !== 'Go live');
let armTimer;
// A puff of something over the pressed button, where the look has one. It sits above the grid, which is redrawn while it plays.
function sparkle(key) {
  const c = Looks.now.spark; if (!c || !key || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const r = key.getBoundingClientRect(), far = Math.min(r.width, r.height * 1.6) * .62;
  const b = el('div', { className: 'burst', 'aria-hidden': 'true', css: { left: r.left + r.width / 2 + 'px', top: r.top + r.height / 2 + 'px' } }, Array.from({ length: 12 }, (_, i) => { const a = i * Math.PI / 6, d = i % 2 ? far * .68 : far; return el('i', { css: { '--x': Math.cos(a) * d + 'px', '--y': Math.sin(a) * d + 'px', background: c[i % 3] } }); }));
  document.body.append(b); setTimeout(() => b.remove(), 750);
}
async function press(b, key) {
  if (navigator.vibrate) navigator.vibrate(12);
  if (ends(b) && armed !== b.id) { armed = b.id; clearTimeout(armTimer); armTimer = setTimeout(() => { armed = ''; drawGrid(); }, 3000); drawGrid(); return; }
  armed = '';
  if (busy.has(b.id)) return;
  sparkle(key); busy.add(b.id); drawGrid();
  try { const r = await ask('press', { id: b.id }); if (r.text) toast(r.text, false, r.link); } catch (e) { toast(e.message, true); }
  busy.delete(b.id); drawGrid();
}

// ---------- Side: monitor, sound, chat ----------
const faders = new Map();
let switchesAre = '', choosing = '';
// Scenes and sources beside the chat. Each page remembers which ones you left out; anything new in OBS shows until you leave it out.
function drawSwitches() {
  const box = $('switches'), o = st.obs, page = pageNow(), big = $('body').classList.contains('bigchat'); box.hidden = !big;
  if (!big) { choosing = ''; return; }
  const sources = (names) => [...new Set(names.flatMap((n) => (o.items[n] || []).map((i) => i.name)))], here = o.items[o.scene] || [];
  const k = JSON.stringify([o.connected, o.streaming, o.scene, o.scenes, page.id, page.hide, choosing, choosing === 'sources' ? sources(o.scenes) : 0, here.map((i) => [i.name, i.on])]); if (k === switchesAre) return; switchesAre = k;
  const all = () => [...box.querySelectorAll('button')], had = all().indexOf(document.activeElement), at = box.scrollTop;
  const one = (name, on, tag, cls, click) => el('button', { type: 'button', className: 'switch ' + cls, 'aria-pressed': String(on), title: name, on: { click: tried(click) } }, el('b', {}, name), el('span', {}, tag));
  const show = (kind, names, on) => ask('edit', { op: 'chatShow', page: page.id, kind, names, show: on });
  const part = (kind, title, every, normal, empty) => {
    const out = new Set((page.hide || {})[kind] || []), picking = choosing === kind, shown = normal.filter((x) => !out.has(x.name));
    return [el('div', { className: 'switchtop' }, el('h2', {}, title), every.length ? btn(picking ? 'Done' : 'Choose', () => { choosing = picking ? '' : kind; drawSwitches(); }, { className: picking ? 'gold' : 'quiet', 'aria-label': (picking ? 'Done choosing ' : 'Choose which ') + (picking ? kind : kind + ' show here') }) : null),
      picking ? el('p', {}, `Tap the ${kind} you want here. Nothing changes on stream.`) : null,
      picking ? el('div', { className: 'switchset' }, btn('Show all', tried(() => show(kind, every, true))), btn('Show none', tried(() => show(kind, every, false)))) : null,
      picking ? el('div', { className: 'switchset' }, every.map((n) => one(n, !out.has(n), out.has(n) ? 'Left out' : '✓ Shows here', 'choice', () => show(kind, [n], out.has(n))))) : null,
      picking ? null : shown.length ? el('div', { className: 'switchset' }, shown.map((x) => one(x.name, x.on, x.tag, x.cls, () => ask('press', { steps: [x.step] })))) : el('p', {}, normal.length ? 'You left these out. Tap Choose to bring some back.' : empty)];
  };
  box.replaceChildren(...(!o.connected ? [el('p', {}, 'Your scenes and sources will appear here once OBS connects.')] : [
    ...part('scenes', 'Scenes', o.scenes, o.scenes.map((n) => ({ name: n, on: n === o.scene, tag: n !== o.scene ? '' : o.streaming ? 'On air' : 'Showing', cls: 'scene', step: { a: 'scene', scene: n } })), 'OBS has no scenes yet.'),
    ...part('sources', 'Sources in this scene', sources(o.scenes), sources([o.scene]).map((n) => { const on = here.find((i) => i.name === n).on; return { name: n, on, tag: on ? 'Shown' : 'Hidden', cls: 'source', step: { a: 'source', source: n, scene: o.scene, mode: 'Toggle' } }; }), 'This scene has no sources.')].filter(Boolean)));
  box.scrollTop = at; if (had >= 0 && all()[had]) all()[had].focus({ preventScroll: true });
}
function drawSide() {
  drawSwitches();
  const o = st.obs, live = o.streaming || st.twitch.live;
  $('tally').className = live ? 'live' : ''; $('scene').textContent = o.scene || '';
  if (!o.connected) { $('shot').hidden = true; $('nopic').hidden = false; $('nopic').textContent = o.problem; } else if ($('shot').hidden) $('nopic').textContent = 'Waiting for a picture';
  const names = o.audio.map((a) => a.name);
  if (names.join('\n') !== [...faders.keys()].join('\n')) {
    faders.clear();
    $('faders').replaceChildren(...o.audio.map((a) => {
      const f = { held: 0 };
      f.out = el('output'); f.bar = el('i');
      let next = null, sending = false;
      const push = async () => { if (sending) return; sending = true; while (next !== null) { const level = next; next = null; try { await ask('level', { input: a.name, level }); } catch (e) { toast(e.message, true); } } sending = false; };
      f.range = el('input', { type: 'range', min: 0, max: 100, 'aria-label': a.name + ' level', on: { input: () => { f.held = Date.now(); f.out.textContent = f.range.value + '%'; next = +f.range.value; push(); } } });
      faders.set(a.name, f);
      return el('div', { className: 'fader' }, el('b', { title: a.name }, a.name), f.range, f.out, el('span', { className: 'meter' }, f.bar));
    }));
  }
  for (const a of o.audio) { const f = faders.get(a.name); if (Date.now() - f.held > 700) f.range.value = a.level; f.out.textContent = a.muted ? 'Muted' : f.range.value + '%'; f.muted = a.muted; }
  $('say').hidden = !st.twitch.connected;
  if (!$('lines').children.length || $('lines').firstChild.className === 'none') $('lines').replaceChildren(el('p', { className: 'none' }, st.twitch.connected ? 'Quiet so far.' : 'Connect Twitch in Setup to see your chat here.'));
}
function addLine(l) {
  const box = $('lines'), low = box.scrollHeight - box.scrollTop - box.clientHeight < 40;
  if (box.firstChild && box.firstChild.className === 'none') box.replaceChildren();
  box.append(el('p', {}, el('b', { 'data-c': l.color, css: { color: readable(l.color) } }, l.who), ' ' + l.text));
  while (box.children.length > 200) box.firstChild.remove();
  if (low) toNewest(); else $('newest').hidden = false;
}
function toNewest() { $('lines').scrollTop = $('lines').scrollHeight; $('newest').hidden = true; }
$('newest').addEventListener('click', toNewest);
$('lines').addEventListener('scroll', () => { const b = $('lines'); if (b.scrollHeight - b.scrollTop - b.clientHeight < 40) $('newest').hidden = true; });
// Chat text size on the chat screen, remembered by each device
function chatSize(by) { const n = Math.max(16, Math.min(44, (+keep.get('chatsize', 0) || (Math.min(innerWidth, innerHeight) <= 600 ? 18 : 24)) + by)); if (by) keep.set('chatsize', n); document.documentElement.style.setProperty('--chat', n + 'px'); $('smaller').disabled = n <= 16; $('larger').disabled = n >= 44; toNewest(); }
$('smaller').addEventListener('click', () => chatSize(-2)); $('larger').addEventListener('click', () => chatSize(2)); chatSize(0);
// Lifts dark chat colours so names stay readable on a dark panel, and darkens pale ones on a light panel
function readable(c) { if (!/^#[0-9a-f]{6}$/i.test(c)) return 'var(--link)'; if (Looks.now.mine) return Looks.legible(c); let v = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)); const lum = v[0] * .3 + v[1] * .59 + v[2] * .11; if (Looks.now.light) { if (lum > 85) v = v.map((x) => Math.round(x * 85 / lum)); } else if (lum < 140) { const k = (140 - lum) / (255 - lum); v = v.map((x) => Math.round(x + (255 - x) * k)); } return `rgb(${v})`; }
// With an on-screen keyboard open there is little room, so the chat screen shows only chat while you type
$('sayText').addEventListener('focus', () => { $('app').classList.add('typing'); if ($('newest').hidden) toNewest(); }); $('sayText').addEventListener('blur', () => { $('app').classList.remove('typing'); if ($('newest').hidden) toNewest(); });
$('say').querySelector('button').addEventListener('mousedown', (e) => e.preventDefault()); // keeps the keyboard open and the button still
$('say').addEventListener('submit', tried(async (e) => { e.preventDefault(); const t = $('sayText').value.trim(); if (!t) return; await ask('say', { text: t }); $('sayText').value = ''; }));

// ---------- Programming ----------
function pick(b) { draft = JSON.parse(JSON.stringify(b)); step = 0; draw(); if (innerWidth <= 820) scrollTo(0, 0); }
const choices = {
  scenes: (o) => o.scenes, sources: (o) => [...new Set(Object.values(o.items).flat().map((i) => i.name))], audio: (o) => o.audio.map((x) => x.name), profiles: (o) => o.profiles, colls: (o) => o.colls,
  transitions: (o) => o.transitions, filterSources: (o) => Object.keys(o.filters), filters: (o, s) => (o.filters[s.source] || []).map((f) => f.name), hotkeys: (o) => o.hotkeys,
  textInputs: (o) => o.inputs.filter((i) => /text/.test(i.kind)).map((i) => i.name), mediaInputs: (o) => o.inputs.filter((i) => /ffmpeg|vlc/.test(i.kind)).map((i) => i.name), browserInputs: (o) => o.inputs.filter((i) => /browser/.test(i.kind)).map((i) => i.name),
  obsRequests: () => Object.keys(requests), apps: () => (apps || []).map((a) => a.name)
};
const KEYNAMES = { ' ': 'Space', '+': 'Plus', '-': 'Minus', ',': 'Comma', '.': 'Period', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', Escape: 'Esc' };
function field(f, s) {
  const id = 'f-' + f.k, set = (v, redraw) => { s[f.k] = v; if (redraw) drawBuilder(); drawGrid(); };
  const value = s[f.k] === undefined ? '' : s[f.k];
  const box = (...x) => el('div', { className: 'f' }, el('label', { htmlFor: id }, f.label), ...x);
  const chip = (o, v) => btn(o, () => set(v === undefined ? o : v, true), { 'aria-pressed': String(value === (v === undefined ? o : v)) });
  if (f.type === 'mode') return el('div', { className: 'f' }, el('b', {}, f.label), el('div', { className: 'chips' }, f.options.map((o) => chip(o))));
  if (f.type === 'area') return box(el('textarea', { id, rows: f.rows || 3, spellcheck: !f.mono, className: f.mono ? 'mono' : '', placeholder: f.hint || '', value, on: { input: (e) => set(e.target.value) } }));
  if (f.type === 'num') return box(el('input', { id, type: 'number', inputMode: 'numeric', min: f.min, max: f.max, value, on: { input: (e) => set(e.target.value === '' ? '' : Math.max(0, Math.min(f.max, +e.target.value))) } }));
  if (f.type === 'keys') {
    const input = el('input', { id, value, placeholder: f.hint, autocomplete: 'off', on: { input: (e) => set(e.target.value), keydown: (e) => {
      if (!recording) return; e.preventDefault();
      if (['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) return;
      const k = /^(Digit|Key)/.test(e.code) ? e.code.slice(-1) : /^Numpad\d$/.test(e.code) ? e.code : KEYNAMES[e.key] || (e.key.length === 1 ? e.key.toUpperCase() : e.key);
      recording = false; set([e.ctrlKey && 'Ctrl', e.shiftKey && 'Shift', e.altKey && 'Alt', e.metaKey && 'Win', k].filter(Boolean).join('+'), true);
    } } });
    return box(el('div', { className: 'row' }, el('div', { className: 'grow' }, input), btn(recording ? 'Press the keys now' : 'Record', () => { recording = !recording; drawBuilder(); if (recording) $(id).focus(); }, { className: recording ? 'gold' : '' })), el('span', { css: { color: 'var(--dim)' } }, 'For several presses in a row, put a space between them.'));
  }
  if (f.type === 'pick' && !f.from) return box(el('div', { className: 'chips' }, f.options.map((o) => chip(o))), /^(secs)$/.test(f.k) ? el('input', { id, type: 'number', value, on: { input: (e) => set(e.target.value) } }) : null);
  if (f.type === 'pick') {
    if (f.from === 'apps' && !apps) { apps = []; ask('apps').then((r) => { apps = r.apps || []; if (draft) drawBuilder(); }).catch((e) => toast(e.message, true)); }
    const list = choices[f.from](st.obs, s), many = list.length > 14, shown = f.from === 'apps' ? s.name || s.path || '' : value;
    const take = (v) => { if (f.from === 'apps') { const a = apps.find((x) => x.name === v); s.path = a ? a.path : v; s.name = a ? a.name : ''; } else s[f.k] = v; if (f.k === 'source' && s.a === 'filter') s.filter = ''; };
    const free = el('input', { id, value: shown, placeholder: many ? `Search ${list.length} choices` : 'Or type a name', autocomplete: 'off', on: { input: (e) => { take(e.target.value); if (many) fill(e.target.value); if (f.from === 'obsRequests') details(e.target.value); drawGrid(); } } });
    const chips = el('div', { className: 'chips tall' });
    const fill = (q) => { const w = q === shown ? '' : q.toLowerCase(); chips.replaceChildren(...[...list].sort((a, b) => (b === shown) - (a === shown)).filter((x) => x.toLowerCase().includes(w)).slice(0, 60).map((o) => btn(o, () => { take(o); drawBuilder(); drawGrid(); }, { 'aria-pressed': String(shown === o) }))); };
    fill('');
    if (f.optional && value) chips.prepend(btn('Any scene', () => set('', true)));
    const info = el('span', { css: { color: 'var(--dim)' } });
    // Updated in place: redrawing here would swallow the tap that moved focus away from the box
    const details = (v) => { const d = requests[v]; info.textContent = !d ? '' : Object.keys(d).length ? 'Details it takes: ' + Object.entries(d).map(([k, t]) => k + (t[0] === '?' ? ' (optional)' : '')).join(', ') : 'This one needs no details.'; };
    const extra = f.from === 'apps' ? btn('Choose a file on the computer', tried(async () => { toast('Look at your computer screen'); const r = await ask('browse'); if (r.path) { s.path = r.path; s.name = ''; drawBuilder(); drawGrid(); } })) : f.from === 'obsRequests' ? info : null;
    details(value);
    return box(many ? free : null, list.length ? chips : el('span', { css: { color: 'var(--dim)' } }, f.from === 'apps' ? 'Looking for your apps' : st.obs.connected ? 'OBS has none of these yet.' : 'Connect OBS to pick from a list.'), many ? null : free, extra);
  }
  return box(el('input', { id, value, placeholder: f.hint || '', autocomplete: 'off', on: { input: (e) => set(e.target.value) } }));
}
function pageTools() {
  const p = pageNow(), i = deck.pages.indexOf(p), go = (b) => tried(() => ask('edit', { page: p.id, ...b }))();
  return [el('h2', {}, 'Pick a button to change'), el('p', { css: { margin: 0 } }, 'Tap any button to change what it does, or tap Add to make a new one.'),
    el('div', { className: 'f' }, el('label', { htmlFor: 'pname' }, 'Name of this page'), el('div', { className: 'row' }, el('div', { className: 'grow' }, el('input', { id: 'pname', value: p.name, maxLength: 30, on: { change: (e) => go({ op: 'namePage', name: e.target.value }) } })))),
    el('div', { className: 'row' }, btn('Move page left', () => go({ op: 'movePage', by: -1 }), { disabled: i === 0 }), btn('Move page right', () => go({ op: 'movePage', by: 1 }), { disabled: i === deck.pages.length - 1 }), btn('Delete page', () => go({ op: 'dropPage' }), { className: 'danger', disabled: deck.pages.length < 2 })),
    el('label', { className: 'tick' }, el('input', { type: 'checkbox', checked: !!p.chat, on: { change: (e) => go({ op: 'chatPage', on: e.target.checked }) } }), 'Give most of this page to chat'), p.chat ? el('p', { css: { margin: 0 } }, 'To pick which scenes and sources sit beside the chat, press Done, then Choose beside each list.') : ''];
}
function drawBuilder() {
  const box = $('builder'); box.hidden = !editing; $('side').hidden = editing; $('body').classList.toggle('picked', !!(editing && draft));
  if (!editing) return;
  const at = box.scrollTop, chipsAt = box.querySelector('.acts') ? box.querySelector('.acts').scrollTop : 0;
  if (!draft) { box.replaceChildren(...pageTools()); return; }
  const s = draft.steps[step], app = A[s.a].app, p = pageNow();
  const swap = (a) => { draft.steps[step] = fresh(a); if (step === 0) draft.color = A[a].color; drawBuilder(); drawGrid(); };
  const save = tried(async () => { const m = draft.steps.map((x, i) => Deck.missing(x).map((n) => (draft.steps.length > 1 ? `Step ${i + 1}: ` : '') + n)).flat(); if (m.length) return toast('Still needed: ' + m[0], true); const { isNew, ...button } = draft; await ask('edit', { op: 'put', page: p.id, button }); draft = null; draw(); toast('Button saved'); });
  const others = deck.pages.filter((x) => x !== p);
  box.replaceChildren(
    el('div', { className: 'f' }, el('label', { htmlFor: 'bname' }, 'Name'), el('input', { id: 'bname', value: draft.label, placeholder: nameOf(draft.steps[0], st), maxLength: 80, autocomplete: 'off', on: { input: (e) => { draft.label = e.target.value; drawGrid(); } } })),
    el('div', { className: 'f' }, el('b', {}, 'When I tap it'),
      ...draft.steps.map((x, i) => el('div', { className: 'step' }, btn((i ? 'Then: ' : '') + A[x.a].name + (nameOf(x, st) !== A[x.a].name ? ', ' + nameOf(x, st) : ''), () => { step = i; drawBuilder(); }, { 'aria-pressed': String(i === step) }),
        draft.steps.length > 1 ? btn('Up', () => { [draft.steps[i - 1], draft.steps[i]] = [draft.steps[i], draft.steps[i - 1]]; step = i - 1; drawBuilder(); drawGrid(); }, { disabled: i === 0, 'aria-label': 'Move step up' }) : null,
        draft.steps.length > 1 ? btn('×', () => { draft.steps.splice(i, 1); step = Math.min(step, draft.steps.length - 1); drawBuilder(); drawGrid(); }, { 'aria-label': 'Remove step', className: 'x' }) : null)),
      btn('Add another step', () => { draft.steps.push(fresh('wait')); step = draft.steps.length - 1; drawBuilder(); drawGrid(); }, { className: 'dash' })),
    el('div', { className: 'apps', role: 'group', 'aria-label': 'What it controls' }, ['OBS', 'Twitch', 'PC', 'Custom'].map((n) => btn(n, () => swap(Object.keys(A).find((k) => A[k].app === n)), { 'aria-pressed': String(n === app) }))),
    el('div', { className: 'chips tall acts', role: 'group', 'aria-label': 'Action' }, Object.keys(A).filter((k) => A[k].app === app).map((k) => btn(A[k].name, () => { if (k !== s.a) swap(k); }, { 'aria-pressed': String(k === s.a) }))),
    ...A[s.a].fields.map((f) => field(f, s)),
    el('div', { className: 'swatches', role: 'group', 'aria-label': 'Color' }, Object.keys(Looks.now.LAMP).map((c) => btn('', () => { draft.color = c; drawBuilder(); drawGrid(); }, { 'aria-label': c, 'aria-pressed': String(c === draft.color), css: { background: Looks.now.LAMP[c] } }))),
    draft.isNew ? '' : el('div', { className: 'row' },
      btn('◀', tried(() => ask('edit', { op: 'move', page: p.id, id: draft.id, by: -1 })), { 'aria-label': 'Move button back' }), btn('▶', tried(() => ask('edit', { op: 'move', page: p.id, id: draft.id, by: 1 })), { 'aria-label': 'Move button forward' }),
      btn('Copy', tried(async () => { const { id, isNew, ...button } = draft; await ask('edit', { op: 'put', page: p.id, button, at: p.buttons.findIndex((x) => x.id === id) + 1 }); toast('Copied'); })),
      btn('Delete', tried(async () => { const id = draft.id; draft = null; await ask('edit', { op: 'drop', page: p.id, id }); draw(); toast('Button deleted. Undo is at the top.'); }), { className: 'danger' }),
      others.length ? el('select', { 'aria-label': 'Move to another page', on: { change: tried(async (e) => { const to = e.target.value, id = draft.id; draft = null; await ask('edit', { op: 'move', page: p.id, id, to }); draw(); }) } }, el('option', { value: '' }, 'Move to page'), others.map((x) => el('option', { value: x.id }, x.name))) : null),
    el('div', { className: 'row final' }, btn('Save button', save, { className: 'gold grow' }), btn('Try it', tried(async () => { if (ends(draft)) return toast('Save it first, then end your stream from the deck', true); const r = await ask('press', { steps: draft.steps }); toast(r.text || 'Done', false, r.link); })), btn('Cancel', () => { draft = null; draw(); })));
  box.scrollTop = at; const acts = box.querySelector('.acts'); if (acts) { acts.scrollTop = chipsAt; if (!chipsAt) { const on = acts.querySelector('[aria-pressed=true]'); if (on && on.offsetTop > acts.offsetTop + 150) acts.scrollTop = on.offsetTop - acts.offsetTop - 60; } }
}
$('edit').addEventListener('click', () => { editing = !editing; draft = null; recording = false; draw(); });
$('undo').addEventListener('click', tried(async () => { await ask('edit', { op: 'undo' }); draft = null; draw(); }));

// ---------- Looks you make ----------
let making = null, confirmDrop = false;
const recolor = () => { for (const b of document.querySelectorAll('#lines b')) b.style.color = readable(b.dataset.c); };
const keepLook = () => { keep.set('theme', Looks.id); if (Looks.now.mine) keep.set('mine', JSON.stringify(Looks.now.d)); };
// Another screen may have changed or deleted the look this one wears
function freshLook() { if (making || !Looks.now.mine) return; const d = deck.looks.find((l) => l.id === Looks.id); if (d && JSON.stringify(d) === JSON.stringify(Looks.now.d)) return; Looks.set(Looks.id, deck.looks); keepLook(); recolor(); }
const turnYear = () => { if (making || !Looks.turned()) return; Looks.set('year'); recolor(); drawGrid(); }; setInterval(turnYear, 60000); document.addEventListener('visibilitychange', turnYear);
function startMaking(d) { making = { d: Looks.tidy(d || { ...Looks.BLANK, name: '' }), was: Looks.id, picture: '', shown: '' }; if (!d) making.d.id = undefined; drawSetup(); $('setup').scrollTop = 0; }
function stopMaking(id) { making = null; Looks.set(id, deck.looks); keepLook(); recolor(); drawSetup(); }
// Shrinks a picture to a size every screen can load quickly
async function shrink(f) {
  const url = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(f); });
  const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('That file is not a picture this browser can open')); i.src = url; });
  for (const [side, q] of [[1920, .82], [1920, .68], [1600, .6], [1280, .55], [960, .5]]) {
    const k = Math.min(1, side / Math.max(img.width, img.height)), c = el('canvas', { width: Math.max(1, Math.round(img.width * k)), height: Math.max(1, Math.round(img.height * k)) }), x = c.getContext('2d');
    x.fillStyle = making ? making.d.bg : '#000'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height); const out = c.toDataURL('image/jpeg', q); if (out.length < 9e5) return out;
  }
  throw new Error('That picture is too big');
}
function makerPage() {
  const m = making, d = m.d, C = Object.keys(Looks.T.academic.LAMP), show = () => { const t = Looks.make(d); if (m.picture) t.v.scene = `url(${m.picture})`; Looks.wear(t, Looks.id); if (m.picture) document.documentElement.setAttribute('data-pic', 'own'); return t; };
  const sample = el('div', { className: 'sample' }), paint = () => { const t = show(); recolor(); sample.replaceChildren(...[['Gameplay', 'Red', 'scene', 1], ['Alerts', 'Amber', 'eye', 1], ['Starting soon', 'Red', 'scene'], ['Clip that', 'Violet', 'film'], ['Mute mic', 'Green', 'mic'], ['Run 90s ad', 'White', 'ad']].map(([n, c, i, on]) => el('div', { className: 'key' + (on ? ' lit' : ''), 'data-color': c, css: { '--lamp': t.LAMP[c], '--litink': t.LITINK[c], '--c1': t.CLOTH[c][0], '--c2': t.CLOTH[c][1] } }, el('span', { className: 'top' }, icon(i), el('span', { className: 'tag' }, on ? 'On' : '')), el('span', { className: 'name' }, n)))); };
  const set = (k, v) => { d[k] = v; drawSetup(); };
  const color = (label, get, put) => { const a = el('input', { type: 'color', value: get(), 'aria-label': label }), t = el('input', { value: get(), maxLength: 7, spellcheck: false, autocomplete: 'off', 'aria-label': label + ' code' }); const take = (v) => { v = v.trim().toLowerCase(); if (/^[0-9a-f]{6}$/.test(v)) v = '#' + v; if (!/^#[0-9a-f]{6}$/.test(v)) return; put(v); a.value = v; if (document.activeElement !== t) t.value = v; paint(); }; a.addEventListener('input', () => take(a.value)); t.addEventListener('input', () => take(t.value)); return el('label', {}, label, el('span', {}, a, t)); };
  const pick = (label, list, now, go, cls) => el('div', { className: 'f' }, el('b', {}, label), el('div', { className: 'chips ' + (cls || ''), role: 'group', 'aria-label': label }, list.map(([v, n, p]) => el('button', { type: 'button', 'aria-pressed': String(v === now), ...p, on: { click: () => go(v) } }, n))));
  const from = (t, id) => { const probe = el('i', { 'data-theme': id, hidden: true }); document.body.append(probe); const g = getComputedStyle(probe), v = (n, or) => { const x = g.getPropertyValue('--' + n).trim(); return /^#[0-9a-f]{6}$/i.test(x) ? x : /^#[0-9a-f]{3}$/i.test(x) ? '#' + [...x.slice(1)].map((y) => y + y).join('') : or; }; Object.assign(d, { bg: v('bg', d.bg), pick: v('pick', d.pick), lamp: [...t.lamp] }); const f = g.getPropertyValue('--serif').split(',')[0].replace(/"/g, '').trim(); if (Looks.FONTS[f]) d.font = f; d.scene = Looks.SCENES.includes(id) ? id : ''; d.pic = ''; m.picture = ''; probe.remove(); drawSetup(); };
  const file = el('input', { type: 'file', accept: 'image/*', hidden: true, on: { change: tried(async (e) => { const f = e.target.files[0]; if (!f) return; m.picture = await shrink(f); d.scene = ''; d.pic = ''; if (making === m) drawSetup(); }) } });
  const ownPic = !!(m.picture || d.pic), name = el('input', { id: 'lname', value: d.name, maxLength: 30, placeholder: 'My look', autocomplete: 'off', on: { input: (e) => { d.name = e.target.value; } } });
  const save = tried(async () => { const r = await ask('look', { look: d, picture: m.picture || undefined }); if (!deck.looks.some((l) => l.id === r.look.id)) deck.looks.push(r.look); else deck.looks = deck.looks.map((l) => (l.id === r.look.id ? r.look : l)); stopMaking(r.look.id); toast('Look saved. Every screen can wear it.'); });
  const page = el('div', { className: 'wrap' }, el('div', { className: 'row' }, el('h1', { className: 'grow' }, d.id ? 'Change your look' : 'Make your own look'), btn('Cancel', () => stopMaking(m.was)), btn('Save look', save, { className: 'gold' })),
    el('div', { id: 'maker' }, el('section', { className: 'tools' },
      el('div', { className: 'f' }, el('label', { htmlFor: 'lname' }, 'Name'), name),
      pick('Start from the colors of', Object.entries(Looks.T).map(([id, t]) => [id, t.name]), '', (id) => from(Looks.T[id], id)),
      el('div', { className: 'f' }, el('b', {}, 'Colors'), el('div', { className: 'colors' }, color('Background', () => d.bg, (v) => { d.bg = v; }), color('Tabs and accents', () => d.pick, (v) => { d.pick = v; }), ['On air', 'Switched on', 'Third', 'Fourth', 'Fifth', 'Sixth'].map((n, i) => color(i < 2 ? n : n + ' button', () => d.lamp[i], (v) => { d.lamp[i] = v; })))),
      el('p', {}, 'Text color is worked out for you. If a color would be hard to read, the deck shifts its shade a little.'),
      pick('Font', Object.keys(Looks.FONTS).map((f) => [f, f, { css: { 'font-family': `"${f}"`, 'font-size': Math.round(17 * Looks.FONTS[f]) + 'px', 'font-weight': Looks.make({ font: f }).v.hw } }]), d.font, (v) => set('font', v)),
      pick('Button shape', Object.entries(Looks.SHAPES), d.shape, (v) => set('shape', v)),
      pick('Picture on the buttons', Looks.MOTIFS.map((x) => [x, x ? el('i', { css: { '--m': `url(art/m-${x}.svg)` } }) : '✕', { 'aria-label': x || 'None' }]), d.motif, (v) => set('motif', v), 'motifs'),
      el('div', { className: 'f' }, pick('Background picture', Looks.SCENES.map((x) => [x, x ? Looks.T[x].name : 'None']), ownPic ? '-' : d.scene, (v) => { d.pic = ''; m.picture = ''; set('scene', v); }), el('div', { className: 'row' }, btn(ownPic ? 'Choose a different picture' : 'Use a picture of mine', () => file.click(), { className: ownPic ? 'gold' : '' }), file)),
      ownPic ? pick('How strongly your picture shows', [[0, 'Faint'], [1, 'Medium'], [2, 'Full']], d.veil, (v) => set('veil', v)) : null),
    el('section', { className: 'try' }, el('h2', {}, 'How it looks'), sample)));
  paint(); return page;
}

// ---------- Setup ----------
let info = null;
async function openSetup() { setupOpen = true; try { info = await ask('setup'); drawSetup(); } catch (e) { setupOpen = false; toast(e.message, true); } }
function drawSetup() {
  if (!setupOpen || !info) return;
  const box = $('setup'), o = st.obs, t = st.twitch, at = box.scrollTop, redo = async () => { info = await ask('setup'); drawSetup(); };
  const ext = (href, text) => el('a', { href, target: '_blank', rel: 'noopener' }, text);
  const qr = () => { try { const q = qrcode(0, 'M'); q.addData(info.urls[0]); q.make(); const d = el('div', { id: 'qr', role: 'img', 'aria-label': 'QR code for this deck' }); d.innerHTML = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); return d; } catch (e) { return null; } };
  const byHand = () => [
    el('p', {}, 'Twitch asks every program to have its own ID. You make yours once:'),
            el('ol', {}, el('li', {}, 'Go to ', ext('https://dev.twitch.tv/console/apps', 'your Twitch developer apps'), ' and press Register Your Application. Twitch needs two-factor sign-in turned on.'), el('li', {}, 'Name it anything, such as your channel name plus Deck.'), el('li', {}, 'For OAuth Redirect URLs, enter ', el('code', {}, 'http://localhost'), '.'), el('li', {}, 'For Category, choose Broadcaster Suite. For Client Type, choose Public.'), el('li', {}, 'Create it, open Manage, and copy the Client ID here.')),
            (() => { const c = el('input', { id: 'cid', placeholder: 'Client ID', value: info.clientId, autocomplete: 'off' }); return el('div', { className: 'row' }, el('div', { className: 'grow' }, c), btn('Connect Twitch', tried(() => ask('twitch', { clientId: c.value })), { className: 'gold' })); })()];
  if (making) { box.replaceChildren(makerPage()); box.hidden = false; $('app').hidden = true; box.scrollTop = at; return; }
  const wear = (id) => { Looks.set(id, deck.looks); keepLook(); recolor(); drawSetup(); };
  const tile = (id, t, as) => { const b = el('button', { type: 'button', className: as ? 'look year' : 'look', 'data-theme': as || id, 'aria-pressed': String(id === Looks.id), on: { click: () => wear(id) } }, el('b', {}, t.name), el('small', {}, t.say), el('span', { className: 'dots' }, t.lamp.slice(0, 5).map((c) => el('i', { css: { background: c } })))); if (t.mine) Looks.dress(b, t); return b; };
  const own = Looks.now.mine && deck.looks.find((l) => l.id === Looks.id);
  const looks = el('section', {}, el('h2', {}, 'Look'), el('p', {}, 'Each screen can wear its own. This changes only the screen you are on.'),
    el('div', { id: 'looks', role: 'group', 'aria-label': 'Look' }, el('h3', {}, 'Made by you'), deck.looks.map((l) => tile(l.id, Looks.make(l))), el('button', { type: 'button', className: 'look new', on: { click: () => startMaking(null) } }, el('b', {}, 'Make your own'), el('small', {}, 'Colors, font, shape and picture')), Object.entries(Looks.GROUPS).flatMap(([name, ids]) => [el('h3', {}, name), ...ids.map((id) => (id === 'year' ? tile('year', { name: 'Turning year', say: `${Looks.T[Looks.today()].name} now, changes by itself`, lamp: ['#86c458', '#ffc53d', '#d9662c', '#86bdf0'] }, Looks.today()) : tile(id, Looks.T[id])))])),
    own ? el('div', { className: 'row' }, btn('Change ' + (own.name || 'this look'), () => startMaking(own)), btn('Copy it', () => startMaking({ ...own, id: undefined, pic: '', name: (own.name || 'My look').slice(0, 25) + ' 2' })), btn('Delete it', tried(async () => { if (!confirmDrop) { confirmDrop = true; drawSetup(); setTimeout(() => { confirmDrop = false; if (setupOpen && !making) drawSetup(); }, 4000); return; } confirmDrop = false; await ask('dropLook', { id: own.id }); }), { className: 'danger' })) : null);
  if (confirmDrop && own) looks.querySelector('.danger').textContent = 'Tap again to delete it';
  const parts = [
    el('section', {}, el('h2', {}, 'OBS'),
      el('p', { className: o.connected ? 'good' : 'bad' }, o.connected ? `Connected. Collection: ${o.coll}. Profile: ${o.profile}.` : o.problem + '.'),
      o.connected ? null : el('ol', {}, el('li', {}, 'Open OBS on this computer.'), el('li', {}, 'In the Tools menu, choose WebSocket Server Settings.'), el('li', {}, 'Tick Enable WebSocket server, then press OK.'), el('li', {}, 'The deck finds the password by itself and connects within a few seconds.')),
      el('details', {}, el('summary', {}, 'OBS is on another computer, or needs a password'), (() => { const h = el('input', { id: 'oh', placeholder: 'Address, for example 192.168.1.20', value: info.obs.host }), p = el('input', { id: 'op', placeholder: 'Port, usually 4455', inputMode: 'numeric', value: info.obs.port }), w = el('input', { id: 'ow', type: 'password', placeholder: info.obs.password ? 'Password is saved' : 'Password', autocomplete: 'off' }); return el('div', { className: 'f', css: { 'margin-top': '10px' } }, h, p, w, btn('Save and connect', tried(async () => { await ask('obs', { host: h.value, port: p.value, password: w.value || undefined }); toast('Connecting to OBS'); }))); })())),
    el('section', {}, el('h2', {}, 'Twitch'),
      t.connected ? [el('p', { className: 'good' }, 'Connected as ' + t.login + '.'), btn('Disconnect Twitch', tried(() => ask('twitchout')))] :
        t.signin ? [el('p', {}, 'Open this page and check that the code matches, then allow the deck:'), el('div', { className: 'big' }, t.signin.code), /^https:\/\/(www\.)?twitch\.tv\//.test(t.signin.url) ? ext(t.signin.url, 'Open Twitch to finish') : t.signin.url, el('p', {}, 'This screen updates by itself when you are done.')] :
          [t.problem ? el('p', { className: 'bad' }, t.problem) : null,
            ...(info.easy ? [btn('Connect Twitch', tried(() => ask('twitch', {})), { className: 'gold' }), el('details', {}, el('summary', {}, 'Use my own Twitch Client ID'), ...byHand())] : byHand())]),
    el('section', {}, el('h2', {}, 'Screens'),
      el('p', {}, 'On a tablet or phone on the same network, scan this or type the address, then enter the code.'),
      el('div', { className: 'row', css: { 'align-items': 'flex-start', gap: '18px' } }, info.urls.length ? qr() : null, el('div', { className: 'f' }, el('b', {}, 'Address'), ...info.urls.map((u) => el('code', {}, u)), el('b', {}, 'Code'), el('div', { className: 'big' }, info.pin))),
      el('p', {}, 'Android app: open ', el('code', {}, (info.urls[0] || '') + '/control-deck.apk'), ' on the device to install it. It finds this computer by itself.'),
      info.devices.length ? el('div', { className: 'f' }, el('b', {}, 'Paired'), ...info.devices.map((d) => el('div', { className: 'row' }, el('span', { className: 'grow' }, d.name + (d.id === info.here ? ' (this one)' : '')), btn('Forget', tried(async () => { await ask('forget', { id: d.id }); if (d.id !== info.here) await redo(); }))))) : null),
    el('section', {}, el('h2', {}, 'This screen'),
      el('div', { className: 'f' }, el('b', {}, 'Buttons across'), el('div', { className: 'chips' }, [0, 2, 3, 4, 5, 6, 7, 8, 10, 12].map((n) => btn(n ? String(n) : 'Automatic', () => { keep.set('cols', n); columns(); drawSetup(); }, { 'aria-pressed': String(+keep.get('cols', 0) === n) })))),
      el('label', { className: 'tick' }, el('input', { type: 'checkbox', checked: keep.get('watch', '1') === '1', on: { change: (e) => { keep.set('watch', e.target.checked ? '1' : '0'); connect(); } } }), 'Show the live picture from OBS'),
      document.fullscreenEnabled ? btn(document.fullscreenElement ? 'Leave full screen' : 'Full screen', () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).then(drawSetup, () => toast('This browser would not go full screen', true))) : null),
    info.win ? el('section', {}, el('h2', {}, 'This computer'),
      el('p', {}, 'Key presses go to the window you used last, so the deck works while it is open on this screen.'),
      el('label', { className: 'tick' }, el('input', { type: 'checkbox', checked: info.login, on: { change: tried((e) => ask('computer', { what: 'login', on: e.target.checked })) } }), 'Start the deck when I sign in to Windows'),
      el('div', { className: 'row' }, btn('Keep the deck window on top', tried(() => ask('computer', { what: 'ontop', on: true }))), btn('Stop keeping it on top', tried(() => ask('computer', { what: 'ontop', on: false }))), btn('Add a desktop shortcut', tried(async () => { await ask('computer', { what: 'shortcut' }); toast('Shortcut added'); })), btn('Stop the deck', tried(() => ask('computer', { what: 'stop' })), { className: 'danger' }))) : null,
    el('section', {}, el('h2', {}, 'Other programs'),
      el('p', {}, 'Another program can press any button by name. Make it a key, then have it send this:'),
      el('code', {}, `POST ${location.origin}/api/press`), el('code', {}, 'Authorization: Bearer YOUR-KEY'), el('code', {}, '{ "id": "Clip that" }'),
      btn('Make a key', tried(async (e) => { const r = await ask('program', { name: 'Another program' }); e.target.replaceWith(el('div', { className: 'f' }, el('b', {}, 'Copy this now. It is shown once.'), el('code', {}, r.key))); }))),
    el('section', {}, el('h2', {}, 'About'), el('p', {}, 'Control Deck ' + info.version + '. Your buttons and sign-ins are kept here:'), el('code', {}, info.data))
  ];
  box.replaceChildren(el('div', { className: 'wrap' }, el('div', { className: 'row' }, el('h1', { className: 'grow' }, 'Setup'), btn('Back to the deck', () => { setupOpen = false; box.hidden = true; $('app').hidden = false; draw(); }, { className: 'gold' })), looks, el('div', { className: 'cols' }, ...parts.filter(Boolean))));
  box.hidden = false; $('app').hidden = true; box.scrollTop = at;
}
$('gear').append(icon('gear')); $('gear').addEventListener('click', openSetup);

// ---------- Connection ----------
function columns() { const n = +keep.get('cols', 0), w = innerWidth; document.documentElement.style.setProperty('--cols', n || (w < 560 ? 3 : w < 820 ? 4 : w < 1100 ? 4 : w < 1800 ? 6 : 8)); }
addEventListener('resize', () => { columns(); if (st && !setupOpen) { drawTop(); if ($('newest').hidden) toNewest(); } }); columns();
function draw() { if (!deck || !st || setupOpen) return; $('app').hidden = false; $('pair').hidden = true; drawTop(); drawTabs(); drawGrid(); drawSide(); drawBuilder(); }
let shownSetup = '', retry = null;
// The first time, a deck with nothing connected opens on Setup, where the steps are
function welcome() { if (!keep.get('welcomed', '')) setTimeout(() => { if (keep.get('welcomed', '')) return; keep.set('welcomed', '1'); if (st && !editing && !st.obs.connected && !st.twitch.connected && !st.twitch.clientId) openSetup(); }, 4000); }
function on(m) {
  if (m.t === 'hello') { deck = m.deck; deck.looks = deck.looks || []; freshLook(); st = { obs: m.obs, twitch: m.twitch }; requests = m.requests; $('lost').hidden = true; $('lines').replaceChildren(); m.chat.forEach(addLine); draw(); if (setupOpen) openSetup(); else welcome(); }
  else if (!st) return;
  else if (m.t === 'state') {
    const lists = JSON.stringify([st.obs.scenes, st.obs.audio.length, st.obs.connected]); st = { obs: m.obs, twitch: m.twitch };
    if (setupOpen) { const k = JSON.stringify([m.obs.connected, m.obs.problem, m.twitch.connected, m.twitch.signin, m.twitch.problem]); if (k !== shownSetup && !(document.activeElement && document.activeElement.matches('#setup input:not([type=checkbox])'))) drawSetup(); shownSetup = k; return; }
    drawTop(); drawGrid(); drawSide();
    if (editing && lists !== JSON.stringify([st.obs.scenes, st.obs.audio.length, st.obs.connected]) && !$('builder').contains(document.activeElement)) drawBuilder();
  } else if (m.t === 'deck') { const before = JSON.stringify(deck.looks); deck = m.deck; if (JSON.stringify(deck.looks) !== before) { freshLook(); if (setupOpen && !making) drawSetup(); } if (draft && !draft.isNew && !deck.pages.some((p) => p.buttons.some((b) => b.id === draft.id))) draft = null; if (!setupOpen) { drawTop(); drawTabs(); drawGrid(); drawSwitches(); if (!draft) drawBuilder(); } }
  else if (m.t === 'meters') { for (const [n, f] of faders) { const v = f.muted ? 0 : m.m[n] || 0; f.bar.style.clipPath = `inset(0 ${100 - v * 100}% 0 0)`; f.bar.style.setProperty('--level', Math.min(1, v)); } }
  else if (m.t === 'shot') { if (/^data:image\/(jpe?g|png);/.test(m.src)) { $('shot').src = m.src; $('shot').hidden = false; $('nopic').hidden = true; } }
  else if (m.t === 'chat') addLine(m.line);
  else if (m.t === 'toast') toast(m.text);
  else if ((m.t === 'pin' || m.t === 'devices') && setupOpen) openSetup();
}
function connect() {
  if (events) events.close(); clearTimeout(retry);
  const e = events = new EventSource('/api/events?watch=' + keep.get('watch', '1'));
  e.onmessage = (x) => on(JSON.parse(x.data));
  e.onerror = async () => {
    if (events !== e) return; e.close(); events = null;
    const r = await fetch('/api/setup', { method: 'POST', body: '{}' }).catch(() => null);
    if (r && r.status === 401) return showPair();
    if (st) $('lost').hidden = false;
    retry = setTimeout(connect, 2000);
  };
}
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (events) { events.close(); events = null; } clearTimeout(retry); } else if ($('pair').hidden) connect(); });
function showPair() { making = null; if (events) { events.close(); events = null; } setupOpen = false; $('app').hidden = $('setup').hidden = $('lost').hidden = true; $('pair').hidden = false; if (!$('pairName').value) $('pairName').value = /Android/.test(navigator.userAgent) ? (/Mobile/.test(navigator.userAgent) ? 'Phone' : 'Tablet') : 'Browser'; $('pairPin').focus(); }
$('pair').addEventListener('submit', async (e) => { e.preventDefault(); $('pairError').textContent = ''; try { await ask('pair', { pin: $('pairPin').value.trim(), name: $('pairName').value.trim() }); $('pairPin').value = ''; $('pair').hidden = true; connect(); } catch (x) { $('pairError').textContent = x.message; } });
(async () => {
  const k = /^#key=([a-f0-9]{48})$/.exec(location.hash);
  if (k) { history.replaceState(null, '', '/'); await ask('pair', { key: k[1] }).catch(() => {}); }
  connect();
})();
}
