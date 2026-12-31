// Every action a button can do. Used by the deck (to draw and edit buttons) and by the server (to run them).
(function (root) {
  const MODE = { k: 'mode', label: 'When I tap it', type: 'mode', options: ['Toggle', 'On', 'Off'], def: 'Toggle' };
  const pick = (k, label, from, more) => ({ k, label, type: 'pick', from, ...more });
  const text = (k, label, hint, more) => ({ k, label, type: 'text', hint, ...more });
  const area = (k, label, hint, more) => ({ k, label, type: 'area', hint, ...more });
  const num = (k, label, def, min, max) => ({ k, label, type: 'num', def, min, max });
  const opt = { optional: true };
  const on = (s, now) => (s.mode === 'Off' ? !now : !!now);
  const src = (o, s) => {
    const inScene = (n) => (o.items[n] || []).find((i) => i.name === s.source);
    if (s.scene) return inScene(s.scene);
    return inScene(o.scene) || Object.keys(o.items).map(inScene).find(Boolean);
  };
  const A = {
    // OBS
    scene: { app: 'OBS', name: 'Switch scene', icon: 'scene', color: 'Red', fields: [pick('scene', 'Which scene?', 'scenes')], lit: (s, t) => t.obs.scene === s.scene, tag: 'On air' },
    source: { app: 'OBS', name: 'Show or hide source', icon: 'eye', color: 'Amber', fields: [pick('source', 'Which source?', 'sources'), MODE, pick('scene', 'In one scene only (optional)', 'scenes', opt)], lit: (s, t) => { const i = src(t.obs, s); return !!i && on(s, i.on); } },
    mute: { app: 'OBS', name: 'Mute or unmute', icon: 'mic', color: 'Red', fields: [pick('input', 'Which sound?', 'audio'), { ...MODE, options: ['Toggle', 'Mute', 'Unmute'] }], lit: (s, t) => { const i = t.obs.audio.find((x) => x.name === s.input); return !!i && (s.mode === 'Unmute' ? !i.muted : i.muted); }, tag: 'Muted' },
    volume: { app: 'OBS', name: 'Set a sound level', icon: 'vol', color: 'Amber', fields: [pick('input', 'Which sound?', 'audio'), num('level', 'Level, 0 to 100', 80, 0, 100)] },
    filter: { app: 'OBS', name: 'Filter on or off', icon: 'wand', color: 'Blue', fields: [pick('source', 'On which source?', 'filterSources'), pick('filter', 'Which filter?', 'filters'), MODE], lit: (s, t) => { const f = (t.obs.filters[s.source] || []).find((x) => x.name === s.filter); return !!f && on(s, f.on); } },
    profile: { app: 'OBS', name: 'Switch profile', icon: 'stack', color: 'Violet', fields: [pick('profile', 'Which profile?', 'profiles')], lit: (s, t) => t.obs.profile === s.profile },
    coll: { app: 'OBS', name: 'Switch scene collection', icon: 'stack', color: 'Violet', fields: [pick('coll', 'Which collection?', 'colls')], lit: (s, t) => t.obs.coll === s.coll },
    stream: { app: 'OBS', name: 'Go live or end stream', icon: 'cast', color: 'Red', fields: [{ ...MODE, options: ['Toggle', 'Go live', 'End stream'] }], lit: (s, t) => t.obs.streaming, tag: 'Live' },
    rec: { app: 'OBS', name: 'Record', icon: 'rec', color: 'Red', fields: [{ ...MODE, options: ['Toggle', 'Start', 'Stop', 'Pause or resume'] }], lit: (s, t) => (s.mode === 'Pause or resume' ? t.obs.recPaused : t.obs.recording) },
    replay: { app: 'OBS', name: 'Save instant replay', icon: 'back', color: 'Amber', fields: [] },
    replaybuf: { app: 'OBS', name: 'Instant replay on or off', icon: 'back', color: 'Amber', fields: [MODE], lit: (s, t) => on(s, t.obs.replay) },
    vcam: { app: 'OBS', name: 'Virtual camera', icon: 'eye', color: 'Blue', fields: [MODE], lit: (s, t) => on(s, t.obs.vcam) },
    trans: { app: 'OBS', name: 'Switch transition', icon: 'swap', color: 'Green', fields: [pick('trans', 'Which transition?', 'transitions'), num('ms', 'Length in milliseconds (optional)', '', 50, 20000)], lit: (s, t) => t.obs.trans === s.trans },
    studio: { app: 'OBS', name: 'Studio mode', icon: 'scene', color: 'Green', fields: [MODE], lit: (s, t) => on(s, t.obs.studio) },
    preview: { app: 'OBS', name: 'Put a scene in preview', icon: 'scene', color: 'Green', fields: [pick('scene', 'Which scene?', 'scenes')], lit: (s, t) => t.obs.studio && t.obs.preview === s.scene, tag: 'Preview' },
    take: { app: 'OBS', name: 'Send preview to air', icon: 'swap', color: 'Red', fields: [] },
    obstext: { app: 'OBS', name: 'Change on-screen text', icon: 'pen', color: 'White', fields: [pick('input', 'Which text source?', 'textInputs'), area('text', 'New text', 'Starting in five minutes')] },
    mediactl: { app: 'OBS', name: 'Control a video or sound', icon: 'play', color: 'Amber', fields: [pick('input', 'Which one?', 'mediaInputs'), { ...MODE, options: ['Play or pause', 'Restart', 'Stop'], def: 'Restart' }] },
    refresh: { app: 'OBS', name: 'Refresh a browser source', icon: 'web', color: 'Blue', fields: [pick('input', 'Which one?', 'browserInputs')] },
    shot: { app: 'OBS', name: 'Save a screenshot', icon: 'film', color: 'White', fields: [text('folder', 'Folder (optional)', 'C:\\Users\\you\\Pictures', opt)] },
    hotkey: { app: 'OBS', name: 'Any OBS hotkey', icon: 'key', color: 'White', fields: [pick('hotkey', 'Which hotkey?', 'hotkeys')] },
    // Twitch
    clip: { app: 'Twitch', name: 'Make a clip', icon: 'film', color: 'Violet', fields: [{ k: 'secs', label: 'How long, in seconds? (5 to 60)', type: 'pick', options: ['15', '30', '60'], def: '30' }, text('title', 'Clip title (optional)', '', opt)] },
    mark: { app: 'Twitch', name: 'Mark a highlight', icon: 'star', color: 'Amber', fields: [text('note', 'Note (optional)', 'Great moment', opt)] },
    say: { app: 'Twitch', name: 'Send a chat message', icon: 'chat', color: 'Violet', fields: [area('text', 'Message', 'Back in five minutes!')] },
    announce: { app: 'Twitch', name: 'Send an announcement', icon: 'ad', color: 'Violet', fields: [area('text', 'Announcement', 'Raid in ten minutes!')] },
    title: { app: 'Twitch', name: 'Change title and game', icon: 'pen', color: 'Violet', fields: [text('title', 'Title', 'Late night horror run', opt), text('game', 'Game or category', 'Just Chatting', opt), text('tags', 'Tags, separated by commas', 'English, Horror', opt)], lit: (s, t) => !!(s.title || s.game) && (!s.title || t.twitch.title === s.title) && (!s.game || (t.twitch.game || '').toLowerCase() === s.game.toLowerCase()) },
    shout: { app: 'Twitch', name: 'Shout out', icon: 'ad', color: 'Violet', fields: [text('who', 'Channel name (leave empty for the last raider)', '', opt)] },
    ad: { app: 'Twitch', name: 'Run an ad', icon: 'ad', color: 'White', fields: [{ k: 'secs', label: 'How long, in seconds?', type: 'pick', options: ['30', '60', '90', '120', '180'], def: '90' }] },
    snooze: { app: 'Twitch', name: 'Snooze next ad', icon: 'clock', color: 'White', fields: [] },
    poll: { app: 'Twitch', name: 'Start a poll', icon: 'poll', color: 'Violet', fields: [text('title', 'Question', 'Next game?'), area('choices', 'Choices, one per line (2 to 5)', 'Horror\nRacing'), num('secs', 'Seconds to vote', 120, 15, 1800)] },
    pollend: { app: 'Twitch', name: 'End the poll', icon: 'poll', color: 'White', fields: [] },
    pred: { app: 'Twitch', name: 'Start a prediction', icon: 'flag', color: 'Violet', fields: [text('title', 'Question', 'Will I win?'), area('choices', 'Outcomes, one per line (2 to 10)', 'Yes\nNo'), num('secs', 'Seconds to predict', 120, 1, 1800)] },
    predend: { app: 'Twitch', name: 'Finish the prediction', icon: 'flag', color: 'White', fields: [{ ...MODE, options: ['First outcome wins', 'Second outcome wins', 'Lock it', 'Cancel and refund'], def: 'First outcome wins' }] },
    chatmode: { app: 'Twitch', name: 'Chat mode', icon: 'chat', color: 'Blue', fields: [{ k: 'kind', label: 'Which mode?', type: 'pick', options: ['Slow', 'Followers only', 'Subs only', 'Emotes only', 'Unique messages'], def: 'Slow' }, MODE], lit: (s, t) => on(s, (t.twitch.modes || {})[s.kind]) },
    clear: { app: 'Twitch', name: 'Clear chat', icon: 'chat', color: 'Red', fields: [] },
    shield: { app: 'Twitch', name: 'Shield mode', icon: 'shield', color: 'Red', fields: [MODE], lit: (s, t) => on(s, t.twitch.shield) },
    timeout: { app: 'Twitch', name: 'Time out or ban someone', icon: 'shield', color: 'Red', fields: [text('who', 'Channel name (leave empty for the last person who chatted)', '', opt), num('secs', 'Seconds (0 is a permanent ban)', 600, 0, 1209600)] },
    raid: { app: 'Twitch', name: 'Start a raid', icon: 'raid', color: 'Red', fields: [text('who', 'Channel to raid', 'channelname')] },
    unraid: { app: 'Twitch', name: 'Cancel the raid', icon: 'raid', color: 'White', fields: [] },
    // Computer
    open: { app: 'PC', name: 'Open an app or file', icon: 'app', color: 'Amber', fields: [pick('path', 'Which app? Or type a path', 'apps')] },
    keys: { app: 'PC', name: 'Press keys', icon: 'key', color: 'White', fields: [{ k: 'keys', label: 'Keys', type: 'keys', hint: 'Ctrl+Shift+M' }] },
    type: { app: 'PC', name: 'Type some text', icon: 'pen', color: 'White', fields: [area('text', 'Text to type', '')] },
    vol: { app: 'PC', name: 'Computer volume', icon: 'vol', color: 'Amber', fields: [{ k: 'what', label: 'What should it do?', type: 'pick', options: ['Up', 'Down', 'Mute'], def: 'Up' }] },
    media: { app: 'PC', name: 'Music controls', icon: 'play', color: 'Amber', fields: [{ k: 'what', label: 'What should it do?', type: 'pick', options: ['Play or pause', 'Next song', 'Last song', 'Stop'], def: 'Play or pause' }] },
    web: { app: 'PC', name: 'Open a web page', icon: 'web', color: 'Amber', fields: [text('url', 'Address', 'https://dashboard.twitch.tv')] },
    window: { app: 'PC', name: 'Bring a window to the front', icon: 'app', color: 'White', fields: [text('title', 'Words in the window title', 'Discord')] },
    script: { app: 'PC', name: 'Run a command or script', icon: 'code', color: 'White', fields: [area('cmd', 'Command', 'python C:\\scripts\\lights.py')] },
    lock: { app: 'PC', name: 'Lock the computer', icon: 'lock', color: 'White', fields: [] },
    // Custom
    code: { app: 'Custom', name: 'Run my own code', icon: 'code', color: 'Amber', fields: [area('code', 'Your code (JavaScript)', 'await obs.scene("Be right back")\nawait obs.mute("Mic/Aux", true)\nawait twitch.clip(30)\nawait wait(5)\nawait twitch.say("Back soon!")', { rows: 7, mono: true })] },
    obsraw: { app: 'Custom', name: 'Any OBS command', icon: 'scene', color: 'Green', fields: [pick('type', 'Command', 'obsRequests'), area('data', 'Details, as JSON', '{ }', { mono: true, optional: true })] },
    twraw: { app: 'Custom', name: 'Any Twitch command', icon: 'star', color: 'Violet', fields: [{ k: 'method', label: 'Method', type: 'pick', options: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE'], def: 'POST' }, text('path', 'Address after /helix. {me} is your channel id', '/channels?broadcaster_id={me}'), area('body', 'Details, as JSON (optional)', '{ }', { mono: true, optional: true })] },
    hook: { app: 'Custom', name: 'Signal another program', icon: 'link', color: 'Blue', fields: [text('url', 'Where to send it', 'http://localhost:5000/button'), area('body', 'Message, as JSON (optional)', '{ "event": "button" }', { mono: true, optional: true })] },
    wait: { app: 'Custom', name: 'Wait a moment', icon: 'clock', color: 'White', fields: [num('secs', 'Seconds', 2, 0, 3600)] }
  };
  function fresh(a) {
    const s = { a };
    for (const f of A[a].fields) if (f.def !== undefined && f.def !== '') s[f.k] = f.def;
    return s;
  }
  function nameOf(s, st) {
    const d = A[s.a];
    if (!d) return 'Unknown';
    switch (s.a) {
      case 'scene': case 'preview': return (s.a === 'preview' ? 'Preview ' : '') + (s.scene || d.name);
      case 'source': return s.source || d.name;
      case 'mute': return 'Mute ' + (s.input || 'sound');
      case 'filter': return s.filter || d.name;
      case 'profile': return s.profile || d.name;
      case 'coll': return s.coll || d.name;
      case 'trans': return s.trans || d.name;
      case 'stream': return st && st.obs.streaming ? 'End stream' : 'Go live';
      case 'clip': return 'Clip ' + (s.secs || 30) + 's';
      case 'ad': return 'Run ' + (s.secs || 90) + 's ad';
      case 'chatmode': return s.kind === 'Slow' ? 'Slow chat' : s.kind || d.name;
      case 'media': return s.what || d.name;
      case 'vol': return 'Volume ' + (s.what || '').toLowerCase();
      case 'keys': return s.keys || d.name;
      case 'title': return s.title || s.game || d.name;
      case 'poll': case 'pred': return s.title || d.name;
      case 'open': return s.path ? 'Open ' + String(s.name || s.path).split(/[\\/]/).pop().replace(/\.(exe|lnk)$/i, '') : d.name;
      case 'hotkey': return s.hotkey || d.name;
      case 'obsraw': return s.type || d.name;
      default: return d.name;
    }
  }
  const missing = (s) => A[s.a].fields.filter((f) => !f.optional && f.type !== 'num' && f.type !== 'mode' && f.def === undefined && !String(s[f.k] || '').trim()).map((f) => f.label);
  const lit = (s, st) => { try { return !!(A[s.a] && A[s.a].lit && st && A[s.a].lit(s, st)); } catch (e) { return false; } };
  const api = { A, fresh, nameOf, missing, lit, findSource: src };
  if (typeof module !== 'undefined') module.exports = api; else root.Deck = api;
})(this);
