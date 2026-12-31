'use strict';
// Runs the steps of a button, one after another.
const { A, fresh, missing, nameOf } = require('../web/actions.js');
const wait = (secs) => new Promise((r) => setTimeout(r, Math.max(0, +secs || 0) * 1000));
const want = (mode, on, off) => (mode === on ? true : mode === off ? false : undefined);
const json = (t, what) => { if (!String(t || '').trim()) return undefined; try { return JSON.parse(t); } catch (e) { throw new Error(`The ${what} is not valid JSON: ${e.message}`); } };
const lines = (t) => String(t || '').split('\n').map((x) => x.trim()).filter(Boolean);
const AsyncFunction = (async () => {}).constructor;

module.exports = ({ obs, twitch, pc, log, press }) => {
  const st = () => obs.state;
  const me = () => { if (!twitch.me) throw new Error('Twitch is not connected yet'); return twitch.me; };
  const out = (kind, active, start, stop) => (mode, a, b) => { const w = want(mode, a, b); const go = w === undefined ? !active() : w; return go === active() ? null : obs.call(go ? start : stop); };
  const rec = out('rec', () => st().recording, 'StartRecord', 'StopRecord'), stream = out('stream', () => st().streaming, 'StartStream', 'StopStream');
  const buf = out('replay', () => st().replay, 'StartReplayBuffer', 'StopReplayBuffer'), cam = out('vcam', () => st().vcam, 'StartVirtualCam', 'StopVirtualCam');
  const R = {
    scene: (s) => obs.scene(s.scene),
    source: (s) => obs.source(s.source, want(s.mode, 'On', 'Off'), s.scene || undefined),
    mute: (s) => obs.mute(s.input, want(s.mode, 'Mute', 'Unmute')),
    volume: (s) => obs.volume(s.input, s.level),
    filter: (s) => obs.filter(s.source, s.filter, want(s.mode, 'On', 'Off')),
    profile: (s) => obs.profile(s.profile),
    coll: (s) => obs.call('SetCurrentSceneCollection', { sceneCollectionName: s.coll }),
    stream: (s) => stream(s.mode, 'Go live', 'End stream'),
    rec: (s) => (s.mode === 'Pause or resume' ? obs.call('ToggleRecordPause') : rec(s.mode, 'Start', 'Stop')),
    replay: async () => { if (!st().replay && st().connected) throw new Error('Turn on instant replay first, then this saves the last moments'); await obs.call('SaveReplayBuffer'); return 'Replay saved'; },
    replaybuf: (s) => buf(s.mode, 'On', 'Off'),
    vcam: (s) => cam(s.mode, 'On', 'Off'),
    trans: async (s) => { await obs.call('SetCurrentSceneTransition', { transitionName: s.trans }); if (s.ms) await obs.call('SetCurrentSceneTransitionDuration', { transitionDuration: +s.ms }); },
    studio: (s) => { const w = want(s.mode, 'On', 'Off'); return obs.call('SetStudioModeEnabled', { studioModeEnabled: w === undefined ? !st().studio : w }); },
    preview: (s) => obs.call('SetCurrentPreviewScene', { sceneName: s.scene }),
    take: () => obs.call('TriggerStudioModeTransition'),
    obstext: (s) => obs.call('SetInputSettings', { inputName: s.input, inputSettings: { text: s.text }, overlay: true }),
    mediactl: (s) => obs.call('TriggerMediaInputAction', { inputName: s.input, mediaAction: 'OBS_WEBSOCKET_MEDIA_INPUT_ACTION_' + ({ Restart: 'RESTART', Stop: 'STOP' }[s.mode] || 'PLAY_PAUSE') }),
    refresh: (s) => obs.call('PressInputPropertiesButton', { inputName: s.input, propertyName: 'refreshnocache' }),
    shot: async (s) => {
      const dir = s.folder || (await obs.call('GetRecordDirectory')).recordDirectory, sep = /\\/.test(dir) ? '\\' : '/';
      const file = dir.replace(/[\\/]$/, '') + sep + 'Screenshot ' + new Date().toLocaleString('sv').replace(/:/g, '-') + '.png';
      await obs.call('SaveSourceScreenshot', { sourceName: st().scene, imageFormat: 'png', imageFilePath: file }); return 'Screenshot saved';
    },
    hotkey: (s) => obs.call('TriggerHotkeyByName', { hotkeyName: s.hotkey }),
    clip: async (s) => { const c = await twitch.clip(s.secs, s.title); return { text: `Clipped the last ${s.secs || 30} seconds`, link: c.url }; },
    mark: async (s) => { const d = (await twitch.mark(s.note)).data[0]; const p = d ? d.position_seconds : 0; return 'Highlight marked at ' + new Date(p * 1000).toISOString().slice(11, 19); },
    say: async (s) => { await twitch.say(s.text); return 'Message sent'; },
    announce: async (s) => { await twitch.api('POST', `/chat/announcements?broadcaster_id=${me()}&moderator_id=${me()}`, { message: s.text.slice(0, 500) }); return 'Announcement sent'; },
    title: async (s) => { await twitch.channel(s); return 'Title and game updated'; },
    shout: async (s) => { const w = s.who ? await twitch.who(s.who) : twitch.raider; if (!w) throw new Error('Nobody has raided since the deck started. Give this button a name.'); await twitch.api('POST', `/chat/shoutouts?from_broadcaster_id=${me()}&to_broadcaster_id=${w.id}&moderator_id=${me()}`); return 'Shouted out ' + w.name; },
    ad: async (s) => { const d = (await twitch.api('POST', '/channels/commercial', { broadcaster_id: me(), length: +s.secs || 90 })).data[0] || {}; return d.message || `Running a ${d.length || s.secs} second ad`; },
    snooze: async () => { await twitch.api('POST', `/channels/ads/schedule/snooze?broadcaster_id=${me()}`); return 'Next ad pushed back 5 minutes'; },
    poll: async (s) => { await twitch.api('POST', '/polls', { broadcaster_id: me(), title: s.title.slice(0, 60), choices: lines(s.choices).slice(0, 5).map((title) => ({ title: title.slice(0, 25) })), duration: +s.secs || 120 }); return 'Poll started'; },
    pollend: async () => { const p = await twitch.current('polls'); await twitch.api('PATCH', '/polls', { broadcaster_id: me(), id: p.id, status: 'TERMINATED' }); return 'Poll ended'; },
    pred: async (s) => { await twitch.api('POST', '/predictions', { broadcaster_id: me(), title: s.title.slice(0, 45), outcomes: lines(s.choices).slice(0, 10).map((title) => ({ title: title.slice(0, 25) })), prediction_window: +s.secs || 120 }); return 'Prediction started'; },
    predend: async (s) => {
      const p = await twitch.current('predictions'), b = { broadcaster_id: me(), id: p.id };
      if (s.mode === 'Lock it') b.status = 'LOCKED'; else if (s.mode === 'Cancel and refund') b.status = 'CANCELED'; else { b.status = 'RESOLVED'; b.winning_outcome_id = p.outcomes[s.mode === 'Second outcome wins' ? 1 : 0].id; }
      await twitch.api('PATCH', '/predictions', b); return 'Prediction: ' + s.mode.toLowerCase();
    },
    chatmode: async (s) => `${s.kind} chat ${await twitch.mode(s.kind, want(s.mode, 'On', 'Off')) ? 'on' : 'off'}`,
    clear: async () => { await twitch.api('DELETE', `/moderation/chat?broadcaster_id=${me()}&moderator_id=${me()}`); return 'Chat cleared'; },
    shield: async (s) => `Shield mode ${await twitch.shield(want(s.mode, 'On', 'Off')) ? 'on' : 'off'}`,
    timeout: async (s) => { const w = s.who ? await twitch.who(s.who) : twitch.chatter; if (!w) throw new Error('Nobody has chatted yet'); const n = +s.secs; await twitch.api('POST', `/moderation/bans?broadcaster_id=${me()}&moderator_id=${me()}`, { data: { user_id: w.id, ...(n ? { duration: n } : {}) } }); return (n ? 'Timed out ' : 'Banned ') + w.name; },
    raid: async (s) => { const w = await twitch.who(s.who); await twitch.api('POST', `/raids?from_broadcaster_id=${me()}&to_broadcaster_id=${w.id}`); return 'Raiding ' + w.name; },
    unraid: async () => { await twitch.api('DELETE', `/raids?broadcaster_id=${me()}`); return 'Raid cancelled'; },
    open: (s) => pc.open(s.path), keys: (s) => pc.keys(s.keys), type: (s) => pc.type(s.text), vol: (s) => pc.volume(s.what), media: (s) => pc.media(s.what),
    web: (s) => pc.web(s.url), window: (s) => pc.front(s.title), script: async (s) => (await pc.run(s.cmd)).split('\n').pop().slice(0, 120) || null, lock: () => pc.lock(),
    code: async (s) => {
      const kit = {
        obs: { scene: (n) => obs.scene(n), source: (n, on, scene) => obs.source(n, on, scene), mute: (n, on) => obs.mute(n, on), volume: (n, l) => obs.volume(n, l), filter: (a, b, on) => obs.filter(a, b, on), profile: (n) => obs.profile(n), call: (t, d) => obs.call(t, d), get state() { return obs.state; } },
        twitch: { clip: (n, t) => twitch.clip(n, t), say: (t) => twitch.say(t), mark: (n) => twitch.mark(n), title: (o) => twitch.channel(o), chatMode: (k, on) => twitch.mode(k, on), shield: (on) => twitch.shield(on), api: (m, p, b) => twitch.api(m, String(p).replaceAll('{me}', me()), b), get state() { return twitch.state; } },
        pc: { open: (p) => pc.open(p), web: (u) => pc.web(u), keys: (k) => pc.keys(k), type: (t) => pc.type(t), volume: (w) => pc.volume(w), media: (w) => pc.media(w), front: (w) => pc.front(w), run: (c) => pc.run(c), lock: () => pc.lock() },
        deck: { press }, wait, log, require
      };
      const r = await new AsyncFunction(...Object.keys(kit), s.code)(...Object.values(kit));
      return typeof r === 'string' ? r : null;
    },
    obsraw: async (s) => { const r = await obs.call(s.type, json(s.data, 'details')); const t = JSON.stringify(r); return t === '{}' ? null : t.slice(0, 200); },
    twraw: async (s) => { const r = await twitch.api(s.method, s.path.replaceAll('{me}', me()), json(String(s.body || '').replaceAll('{me}', me()), 'details')); const t = JSON.stringify(r); return t === '{}' ? null : t.slice(0, 200); },
    hook: async (s) => { const b = json(s.body, 'message'); const r = await fetch(s.url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b === undefined ? {} : b), signal: AbortSignal.timeout(10000) }).catch(() => { throw new Error('Nothing answered at ' + s.url); }); if (!r.ok) throw new Error('The other program answered ' + r.status); },
    wait: (s) => wait(s.secs)
  };
  return async function run(steps) {
    let last = null;
    for (const [i, given] of steps.entries()) {
      let s = given;
      try {
        if (!A[s.a]) throw new Error('This button uses an action I do not know');
        s = { ...fresh(s.a), ...s };
        const m = missing(s); if (m.length) throw new Error('This button still needs: ' + m[0]);
        const r = await R[s.a](s); if (r) last = typeof r === 'string' ? { text: r } : r;
      } catch (e) { throw new Error((steps.length > 1 ? `Step ${i + 1}, ${nameOf(s, { obs: st() })}: ` : '') + e.message); }
    }
    return steps.length > 1 ? { text: `Ran ${steps.length} steps`, link: last && last.link } : last;
  };
};
module.exports.known = () => Object.keys(A);
