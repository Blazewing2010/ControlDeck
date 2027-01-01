'use strict';
// The deck you start with. Scene, source, sound and profile buttons are added from your own OBS the first time it connects.
const { A, fresh } = require('../web/actions.js');
const { randomBytes } = require('crypto');
const uid = () => randomBytes(6).toString('hex');
const S = (a, v) => ({ ...fresh(a), ...v });
const B = (label, ...steps) => ({ id: uid(), label, color: A[steps[0].a].color, steps });
// A page where chat takes most of the window. Scenes, sources and sound sit beside it; these buttons run along the bottom.
const chatPage = () => ({ id: 'chat', name: 'Chat', chat: true, buttons: [B('Clip that', S('clip')), B('Mark a highlight', S('mark')), B('Shout out raider', S('shout')), B('', S('chatmode')), B('', S('shield'))] });
const first = () => ({
  v: 2, seeded: false, seen: {}, pages: [
    { id: 'live', name: 'Live', buttons: [B('', S('stream')), B('', S('rec')), B('Clip that', S('clip')), B('Mark a highlight', S('mark')), B('Instant replay', S('replay'))] },
    chatPage(),
    { id: 'scenes', name: 'Scenes', auto: 'scenes', buttons: [] },
    { id: 'sources', name: 'Sources', auto: 'sources', buttons: [] },
    { id: 'sound', name: 'Sound', auto: 'audio', buttons: [B('', S('vol')), B('', S('vol', { what: 'Down' })), B('Mute computer', S('vol', { what: 'Mute' })), B('', S('media')), B('', S('media', { what: 'Next song' })), B('', S('media', { what: 'Last song' }))] },
    { id: 'twitch', name: 'Twitch', buttons: [B('', S('clip', { secs: '15' })), B('', S('clip')), B('', S('clip', { secs: '60' })), B('Mark a highlight', S('mark')), B('Poll: keep going?', S('poll', { title: 'Keep going?', choices: 'Yes\nOne more\nTime for bed' })), B('Predict: will I win?', S('pred', { title: 'Will I win?', choices: 'Yes\nNo' })), B('Shout out raider', S('shout')), B('', S('ad', { secs: '60' })), B('', S('snooze')), B('', S('chatmode')), B('', S('chatmode', { kind: 'Followers only' })), B('', S('chatmode', { kind: 'Subs only' })), B('', S('clear')), B('', S('shield'))] },
    { id: 'computer', name: 'Computer', buttons: [B('Creator dashboard', S('web', { url: 'https://dashboard.twitch.tv' })), B('Switch window', S('keys', { keys: 'Alt+Tab' })), B('Screenshot', S('keys', { keys: 'Win+Shift+S' })), B('', S('vol')), B('', S('vol', { what: 'Down' })), B('', S('lock'))] },
    { id: 'profiles', name: 'Profiles', auto: 'profiles', buttons: [B('', S('vcam')), B('', S('studio')), B('', S('replaybuf'))] }
  ]
});
// Decks made before 1.2.0 get the chat page once, after the first page. Everything else stays as it was.
function upgrade(cfg) {
  if (cfg.v >= 2) return false;
  cfg.v = 2;
  const p = chatPage(), mute = cfg.pages.flatMap((x) => x.buttons).find((b) => b.steps.length === 1 && b.steps[0].a === 'mute');
  if (cfg.pages.some((x) => x.id === p.id)) p.id = uid();
  if (mute) p.buttons.unshift({ ...JSON.parse(JSON.stringify(mute)), id: uid() });
  cfg.pages.splice(1, 0, p);
  return true;
}
// Adds buttons for things in OBS that the deck has not offered before. A button you delete stays deleted.
function seed(cfg, o) {
  if (!cfg.seen[o.coll]) { if (cfg.seeded) return false; cfg.seen[o.coll] = {}; }
  const seen = cfg.seen[o.coll]; let changed = false;
  const add = (page, key, items, make) => {
    const old = seen[key] || (seen[key] = []);
    for (const n of items) if (!old.includes(n)) { old.push(n); changed = true; if (page) page.buttons.push(make(n)); }
  };
  const page = (a) => cfg.pages.find((p) => p.auto === a);
  const scene = (n) => B('', S('scene', { scene: n })), source = (n) => B('', S('source', { source: n })), mute = (n) => B('', S('mute', { input: n }));
  const sources = [...new Set(o.scenes.flatMap((s) => (o.items[s] || []).map((i) => i.name)))].filter((n) => !o.scenes.includes(n));
  const mic = o.audio.find((x) => /mic/i.test(x.name)) || o.audio[0];
  if (!cfg.seeded) {
    const live = cfg.pages.find((p) => p.id === 'live');
    if (live) {
      if (mic) live.buttons.push(B('Mute mic', S('mute', { input: mic.name })));
      live.buttons.push(...o.scenes.slice(0, 6).map(scene), ...sources.slice(0, 6).map(source));
      const brb = o.scenes.find((s) => /brb|be right back|break|away/i.test(s));
      if (brb && mic) live.buttons.push(B('Take a break', S('scene', { scene: brb }), S('mute', { input: mic.name, mode: 'Mute' }), S('say', { text: 'Back in a few minutes!' })));
      live.buttons.push(B('Shout out raider', S('shout')), B('', S('ad')), B('', S('shield')));
    }
    const chat = cfg.pages.find((p) => p.chat); if (chat && mic) chat.buttons.unshift(B('Mute mic', S('mute', { input: mic.name })));
    cfg.seeded = changed = true;
  }
  add(page('scenes'), 'scenes', o.scenes, scene);
  add(page('sources'), 'sources', sources, source);
  add(page('audio'), 'audio', o.audio.map((x) => x.name), mute);
  add(page('profiles'), 'profiles', o.profiles, (n) => B('', S('profile', { profile: n })));
  add(page('profiles'), 'colls', o.colls, (n) => B('', S('coll', { coll: n })));
  return changed;
}
module.exports = { first, seed, uid, upgrade };
