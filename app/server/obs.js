'use strict';
// Talks to OBS through its built-in WebSocket server (protocol v5) and keeps a live copy of its state.
const { EventEmitter } = require('events');
const { createHash } = require('crypto');
const fs = require('fs');
const path = require('path');
const REQUESTS = require('./obs-requests.json');
const sha = (s) => createHash('sha256').update(s).digest('base64');
const blank = () => ({ connected: false, problem: 'Looking for OBS', scenes: [], items: {}, audio: [], inputs: [], filters: {}, transitions: [], profiles: [], colls: [], hotkeys: [], scene: '', preview: '', trans: '', profile: '', coll: '', studio: false, streaming: false, recording: false, recPaused: false, replay: false, vcam: false });

class Obs extends EventEmitter {
  constructor(settings) {
    super();
    this.settings = settings; this.state = blank(); this.waiting = new Map(); this.n = 0; this.meters = {};
  }
  // OBS keeps its own connection details in a file, so nobody has to copy a password.
  target() {
    const s = this.settings();
    let file = {};
    try { file = JSON.parse(fs.readFileSync(path.join(process.env.APPDATA || '', 'obs-studio', 'plugin_config', 'obs-websocket', 'config.json'), 'utf8')); } catch { /* not there */ }
    return { url: `ws://${s.host || '127.0.0.1'}:${s.port || file.server_port || 4455}`, password: s.password || file.server_password || '', off: !s.host && file.server_enabled === false };
  }
  start() { this.stopped = false; this.connect(); }
  stop() { this.stopped = true; clearTimeout(this.retry); if (this.ws) this.ws.close(); }
  restart() { clearTimeout(this.retry); if (this.ws) this.ws.close(); else this.connect(); }
  connect() {
    if (this.ws || this.stopped) return;
    const t = this.target();
    const ws = this.ws = new WebSocket(t.url);
    let why = t.off ? 'OBS is not accepting connections yet' : 'OBS is not open';
    ws.onmessage = (e) => { try { this.message(JSON.parse(e.data), t); } catch (err) { this.emit('log', 'OBS message: ' + err.message); } };
    ws.onerror = () => {};
    ws.onclose = (e) => {
      if (this.ws !== ws) return;
      this.ws = null;
      if (e.code === 4009) why = 'OBS did not accept the password';
      for (const w of this.waiting.values()) { clearTimeout(w.timer); w.no(new Error('OBS disconnected')); }
      this.waiting.clear();
      this.state = { ...blank(), problem: why };
      this.emit('state');
      if (!this.stopped) this.retry = setTimeout(() => this.connect(), 3000);
    };
  }
  message(m, t) {
    if (m.op === 0) {
      const d = { rpcVersion: 1, eventSubscriptions: 2047 | (1 << 16) };
      if (m.d.authentication) d.authentication = sha(sha(t.password + m.d.authentication.salt) + m.d.authentication.challenge);
      this.ws.send(JSON.stringify({ op: 1, d }));
    } else if (m.op === 2) this.refresh();
    else if (m.op === 5) this.event(m.d.eventType, m.d.eventData || {});
    else if (m.op === 7) {
      const w = this.waiting.get(m.d.requestId);
      if (!w) return;
      this.waiting.delete(m.d.requestId); clearTimeout(w.timer);
      if (m.d.requestStatus.result) w.yes(m.d.responseData || {});
      else w.no(new Error(m.d.requestStatus.comment || `OBS refused ${w.type}`));
    }
  }
  call(type, data) {
    if (!this.ws || this.ws.readyState !== 1) return Promise.reject(new Error(this.state.problem || 'OBS is not connected'));
    const id = String(++this.n);
    return new Promise((yes, no) => {
      const timer = setTimeout(() => { this.waiting.delete(id); no(new Error('OBS did not answer')); }, 10000);
      this.waiting.set(id, { yes, no, timer, type });
      this.ws.send(JSON.stringify({ op: 6, d: { requestType: type, requestId: id, requestData: data || {} } }));
    });
  }
  async refresh() {
    if (this.busy) { this.again = true; return; }
    this.busy = true;
    const ws = this.ws, q = (t, d) => this.call(t, d).catch(() => null);
    try {
      const [sl, il, tl, pl, cl, stu, str, rec, rb, vc, gl, hk] = await Promise.all(['GetSceneList', 'GetInputList', 'GetSceneTransitionList', 'GetProfileList', 'GetSceneCollectionList', 'GetStudioModeEnabled', 'GetStreamStatus', 'GetRecordStatus', 'GetReplayBufferStatus', 'GetVirtualCamStatus', 'GetGroupList', 'GetHotkeyList'].map((t) => q(t)));
      if (!sl || this.ws !== ws) return;
      const s = { ...blank(), connected: true, problem: '' };
      s.scenes = sl.scenes.map((x) => x.sceneName).reverse();
      s.scene = sl.currentProgramSceneName; s.preview = sl.currentPreviewSceneName || '';
      const item = (scene) => (i) => ({ id: i.sceneItemId, name: i.sourceName, on: i.sceneItemEnabled, scene });
      const lists = await Promise.all([...s.scenes.map((n) => q('GetSceneItemList', { sceneName: n })), ...(gl ? gl.groups : []).map((n) => q('GetGroupSceneItemList', { sceneName: n }))]);
      const groups = {};
      (gl ? gl.groups : []).forEach((n, i) => { const l = lists[s.scenes.length + i]; groups[n] = l ? l.sceneItems.map(item(n)) : []; });
      s.scenes.forEach((n, i) => {
        const own = lists[i] ? lists[i].sceneItems.map(item(n)).reverse() : [];
        s.items[n] = own.concat(own.flatMap((x) => groups[x.name] || []));
      });
      s.inputs = (il ? il.inputs : []).map((x) => ({ name: x.inputName, kind: x.unversionedInputKind || x.inputKind }));
      const names = [...new Set([...s.inputs.map((x) => x.name), ...s.scenes])];
      const [aud, fil] = await Promise.all([
        Promise.all(s.inputs.map(async (x) => { const [m, v] = await Promise.all([q('GetInputMute', { inputName: x.name }), q('GetInputVolume', { inputName: x.name })]); return m && v ? { name: x.name, muted: m.inputMuted, level: toLevel(v.inputVolumeDb) } : null; })),
        Promise.all(names.map((n) => q('GetSourceFilterList', { sourceName: n })))]);
      s.audio = aud.filter(Boolean);
      names.forEach((n, i) => { if (fil[i] && fil[i].filters.length) s.filters[n] = fil[i].filters.map((f) => ({ name: f.filterName, on: f.filterEnabled })); });
      if (tl) { s.transitions = tl.transitions.map((x) => x.transitionName); s.trans = tl.currentSceneTransitionName; }
      if (pl) { s.profiles = pl.profiles; s.profile = pl.currentProfileName; }
      if (cl) { s.colls = cl.sceneCollections; s.coll = cl.currentSceneCollectionName; }
      s.hotkeys = hk ? hk.hotkeys : [];
      s.studio = !!(stu && stu.studioModeEnabled);
      if (str) { s.streaming = str.outputActive; s.streamStart = str.outputActive ? Date.now() - str.outputDuration : 0; }
      if (rec) { s.recording = rec.outputActive; s.recPaused = rec.outputPaused; }
      s.replay = !!(rb && rb.outputActive); s.vcam = !!(vc && vc.outputActive);
      if (this.ws !== ws) return;
      this.state = s;
      this.emit('state'); this.emit('ready');
    } finally {
      this.busy = false;
      if (this.again) { this.again = false; this.refresh(); }
    }
  }
  soon() { clearTimeout(this.later); this.later = setTimeout(() => this.refresh(), 150); }
  event(type, d) {
    const s = this.state, aud = (n) => s.audio.find((x) => x.name === n);
    switch (type) {
      case 'InputVolumeMeters': {
        const m = {};
        for (const i of d.inputs) { const p = Math.max(0, ...i.inputLevelsMul.map((c) => c[1] || 0)); m[i.inputName] = p > 0 ? Math.max(0, Math.min(1, (20 * Math.log10(p) + 60) / 60)) : 0; }
        this.meters = m; this.emit('meters'); return;
      }
      case 'CurrentProgramSceneChanged': s.scene = d.sceneName; break;
      case 'CurrentPreviewSceneChanged': s.preview = d.sceneName; break;
      case 'SceneItemEnableStateChanged': for (const l of Object.values(s.items)) for (const i of l) if (i.scene === d.sceneName && i.id === d.sceneItemId) i.on = d.sceneItemEnabled; break;
      case 'InputMuteStateChanged': if (aud(d.inputName)) aud(d.inputName).muted = d.inputMuted; break;
      case 'InputVolumeChanged': if (aud(d.inputName)) aud(d.inputName).level = toLevel(d.inputVolumeDb); break;
      case 'SourceFilterEnableStateChanged': { const f = (s.filters[d.sourceName] || []).find((x) => x.name === d.filterName); if (f) f.on = d.filterEnabled; break; }
      case 'CurrentSceneTransitionChanged': s.trans = d.transitionName; break;
      case 'CurrentProfileChanged': s.profile = d.profileName; this.soon(); break;
      case 'StudioModeStateChanged': s.studio = d.studioModeEnabled; this.soon(); break;
      case 'StreamStateChanged': s.streaming = d.outputActive; s.streamStart = d.outputActive ? s.streamStart || Date.now() : 0; break;
      case 'RecordStateChanged': s.recording = d.outputActive || d.outputState === 'OBS_WEBSOCKET_OUTPUT_PAUSED'; s.recPaused = d.outputState === 'OBS_WEBSOCKET_OUTPUT_PAUSED'; break;
      case 'ReplayBufferStateChanged': s.replay = d.outputActive; break;
      case 'VirtualcamStateChanged': s.vcam = d.outputActive; break;
      case 'CurrentSceneCollectionChanging': return;
      case 'CurrentSceneCollectionChanged': case 'SceneCollectionListChanged': case 'ProfileListChanged': case 'SceneListChanged': case 'SceneNameChanged':
      case 'SceneItemCreated': case 'SceneItemRemoved': case 'SceneItemListReindexed': case 'InputCreated': case 'InputRemoved': case 'InputNameChanged':
      case 'SourceFilterCreated': case 'SourceFilterRemoved': case 'SourceFilterNameChanged': this.soon(); return;
      default: return;
    }
    this.emit('state');
  }
  // Friendly helpers, also handed to custom code
  need(list, name, what) { if (!list.includes(name)) throw new Error(this.state.connected ? `OBS has no ${what} called "${name}"` : this.state.problem); }
  async scene(name) { this.need(this.state.scenes, name, 'scene'); await this.call('SetCurrentProgramScene', { sceneName: name }); }
  async source(name, show, scene) {
    if (!this.state.connected) throw new Error(this.state.problem);
    const i = require('../web/actions.js').findSource(this.state, { source: name, scene });
    if (!i) throw new Error(`OBS has no source called "${name}"${scene ? ` in ${scene}` : ''}`);
    await this.call('SetSceneItemEnabled', { sceneName: i.scene, sceneItemId: i.id, sceneItemEnabled: show === undefined ? !i.on : !!show });
  }
  async mute(name, mute) { this.need(this.state.audio.map((x) => x.name), name, 'sound'); await (mute === undefined ? this.call('ToggleInputMute', { inputName: name }) : this.call('SetInputMute', { inputName: name, inputMuted: !!mute })); }
  async volume(name, level) { await this.call('SetInputVolume', { inputName: name, inputVolumeDb: toDb(level) }); }
  async filter(source, name, enable) {
    const f = (this.state.filters[source] || []).find((x) => x.name === name);
    if (!f) throw new Error(`"${source}" has no filter called "${name}"`);
    await this.call('SetSourceFilterEnabled', { sourceName: source, filterName: name, filterEnabled: enable === undefined ? !f.on : !!enable });
  }
  async profile(name) { this.need(this.state.profiles, name, 'profile'); await this.call('SetCurrentProfile', { profileName: name }); }
}
// Sliders follow the way OBS feels: 0 is silent, 100 is full, with decibels in between.
function toLevel(db) { return db <= -60 ? 0 : Math.max(0, Math.min(100, Math.round(Math.pow((db + 60) / 60, 2) * 100))); }
function toDb(level) { const l = Math.max(0, Math.min(100, +level || 0)); return l === 0 ? -100 : Math.sqrt(l / 100) * 60 - 60; }
module.exports = { Obs, REQUESTS, toLevel, toDb };
