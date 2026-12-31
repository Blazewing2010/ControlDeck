// Stand-ins for OBS (WebSocket v5) and Twitch, for tests only.
const http = require('http'); const { createHash } = require('crypto'); const { WebSocketServer } = require('ws');
const sha = (s) => createHash('sha256').update(s).digest('base64');
exports.obs = (port, password) => {
  const S = { scene: 'Gameplay', preview: 'Gameplay', studio: false, stream: false, rec: false, replay: false, vcam: false, profile: 'Streaming 1080p', coll: 'Main show', trans: 'Fade', calls: [],
    scenes: ['Starting soon', 'Gameplay', 'Just chatting', 'Be right back', 'Ending'], items: { Gameplay: [['Game capture', 1], ['Face cam', 1], ['Alerts', 1]], 'Just chatting': [['Face cam', 1], ['Chat box', 0]] }, group: [['Webcam frame', 1]],
    audio: { 'Mic/Aux': [false, -5], 'Desktop Audio': [false, -12], Music: [true, -20] }, filters: { 'Face cam': [['Green screen', true]] } };
  S.items.Gameplay.push(['Cam group', 1]);
  const wss = new WebSocketServer({ port }); const all = new Set();
  const ev = (eventType, eventData) => all.forEach((w) => w.send(JSON.stringify({ op: 5, d: { eventType, eventIntent: 1, eventData } })));
  const items = (n) => (n === 'Cam group' ? S.group : S.items[n] || []);
  const H = {
    GetSceneList: () => ({ currentProgramSceneName: S.scene, currentPreviewSceneName: S.studio ? S.preview : null, scenes: [...S.scenes].reverse().map((sceneName) => ({ sceneName })) }),
    GetInputList: () => ({ inputs: [...Object.keys(S.audio).map((inputName) => ({ inputName, unversionedInputKind: 'wasapi' })), { inputName: 'Face cam', unversionedInputKind: 'dshow_input' }, { inputName: 'Title', unversionedInputKind: 'text_gdiplus' }] }),
    GetSceneTransitionList: () => ({ currentSceneTransitionName: S.trans, transitions: ['Cut', 'Fade', 'Stinger'].map((transitionName) => ({ transitionName })) }),
    GetProfileList: () => ({ currentProfileName: S.profile, profiles: ['Streaming 1080p', 'Recording 4K'] }), GetSceneCollectionList: () => ({ currentSceneCollectionName: S.coll, sceneCollections: ['Main show', 'Podcast'] }),
    GetStudioModeEnabled: () => ({ studioModeEnabled: S.studio }), GetStreamStatus: () => ({ outputActive: S.stream, outputDuration: 6127000 }), GetRecordStatus: () => ({ outputActive: S.rec, outputPaused: false }),
    GetReplayBufferStatus: () => ({ outputActive: S.replay }), GetVirtualCamStatus: () => { throw 'no camera'; }, GetGroupList: () => ({ groups: ['Cam group'] }), GetHotkeyList: () => ({ hotkeys: Array.from({ length: 40 }, (_, i) => 'Hotkey.' + i) }),
    GetSceneItemList: (d) => ({ sceneItems: items(d.sceneName).map((x, i) => ({ sceneItemId: i + 1, sourceName: x[0], sceneItemEnabled: !!x[1] })) }), GetGroupSceneItemList: (d) => H.GetSceneItemList(d),
    GetInputMute: (d) => { if (!S.audio[d.inputName]) throw 'no audio'; return { inputMuted: S.audio[d.inputName][0] }; }, GetInputVolume: (d) => { if (!S.audio[d.inputName]) throw 'no audio'; return { inputVolumeDb: S.audio[d.inputName][1] }; },
    GetSourceFilterList: (d) => ({ filters: (S.filters[d.sourceName] || []).map((f) => ({ filterName: f[0], filterEnabled: f[1] })) }),
    SetCurrentProgramScene: (d) => { S.scene = d.sceneName; ev('CurrentProgramSceneChanged', { sceneName: S.scene }); }, SetSceneItemEnabled: (d) => { items(d.sceneName)[d.sceneItemId - 1][1] = d.sceneItemEnabled; ev('SceneItemEnableStateChanged', d); },
    ToggleInputMute: (d) => H.SetInputMute({ inputName: d.inputName, inputMuted: !S.audio[d.inputName][0] }), SetInputMute: (d) => { S.audio[d.inputName][0] = d.inputMuted; ev('InputMuteStateChanged', d); }, SetInputVolume: (d) => { S.audio[d.inputName][1] = d.inputVolumeDb; ev('InputVolumeChanged', d); },
    SetSourceFilterEnabled: (d) => { S.filters[d.sourceName][0][1] = d.filterEnabled; ev('SourceFilterEnableStateChanged', d); }, SetCurrentProfile: (d) => { S.profile = d.profileName; ev('CurrentProfileChanged', d); },
    StartStream: () => { S.stream = true; ev('StreamStateChanged', { outputActive: true, outputState: 'OBS_WEBSOCKET_OUTPUT_STARTED' }); }, StopStream: () => { S.stream = false; ev('StreamStateChanged', { outputActive: false }); },
    SetCurrentSceneTransitionDuration: () => ({}), GetVersion: () => ({ obsVersion: '32' }), GetSourceScreenshot: () => ({ imageData: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkmMlQDwADJAFfiShqGQAAAABJRU5ErkJggg==' })
  };
  wss.on('connection', (w) => {
    const salt = 's', challenge = 'c';
    w.send(JSON.stringify({ op: 0, d: { rpcVersion: 1, authentication: { salt, challenge } } }));
    w.on('close', () => all.delete(w));
    w.on('message', (raw) => {
      const m = JSON.parse(raw);
      if (m.op === 1) { if (m.d.authentication !== sha(sha(password + salt) + challenge)) return w.close(4009); all.add(w); return w.send(JSON.stringify({ op: 2, d: { negotiatedRpcVersion: 1 } })); }
      const { requestType: t, requestId, requestData } = m.d; if (!/^Get/.test(t)) S.calls.push([t, requestData]);
      let responseData, ok = true, comment; try { if (!H[t]) throw 'unknown request ' + t; responseData = H[t](requestData); } catch (e) { ok = false; comment = String(e); }
      w.send(JSON.stringify({ op: 7, d: { requestType: t, requestId, requestStatus: { result: ok, code: ok ? 100 : 600, comment }, responseData } }));
    });
  });
  S.timer = setInterval(() => ev('InputVolumeMeters', { inputs: [{ inputName: 'Mic/Aux', inputLevelsMul: [[.2, .3, .3]] }, { inputName: 'Desktop Audio', inputLevelsMul: [[.05, .1, .1]] }] }), 50);
  S.close = () => { clearInterval(S.timer); all.forEach((w) => w.close()); wss.close(); };
  return S;
};
exports.twitch = (port) => {
  const T = { calls: [], ok: 0, access: 'a1', refresh: 'r1', refreshes: 0, live: true, chat: new Set(), modes: {} };
  const srv = http.createServer(async (q, r) => {
    let b = ''; for await (const c of q) b += c; const u = new URL(q.url, 'http://x'), p = u.pathname; const out = (c, v) => { r.writeHead(c); r.end(v === undefined ? '' : JSON.stringify(v)); };
    if (p === '/oauth2/device') return out(200, { device_code: 'd', user_code: 'ABCDEFGH', verification_uri: 'https://www.twitch.tv/activate?device-code=ABCDEFGH', interval: 1, expires_in: 100 });
    if (p === '/oauth2/token') { const f = new URLSearchParams(b); if (f.get('grant_type') === 'refresh_token') { if (f.get('refresh_token') !== T.refresh) return out(400, { message: 'Invalid refresh token' }); T.refreshes++; T.access = 'a' + (T.refreshes + 1); T.refresh = 'r' + (T.refreshes + 1); return out(200, { access_token: T.access, refresh_token: T.refresh }); } return T.ok ? out(200, { access_token: T.access, refresh_token: T.refresh }) : out(400, { message: 'authorization_pending' }); }
    if (q.headers.authorization !== 'Bearer ' + T.access) return out(401, { message: 'Invalid OAuth token' });
    const h = p.replace('/helix', ''); if (q.method !== 'GET') T.calls.push([q.method, h + u.search, b ? JSON.parse(b) : null]);
    if (h === '/users') return out(200, { data: [u.searchParams.get('login') ? { id: '77', login: u.searchParams.get('login'), display_name: u.searchParams.get('login') } : { id: '42', login: 'streamer', display_name: 'Streamer' }] });
    if (h === '/streams') return out(200, { data: T.live ? [{ viewer_count: 214, started_at: new Date(Date.now() - 6127000).toISOString() }] : [] });
    if (h === '/channels' && q.method === 'GET') return out(200, { data: [{ title: 'Late night', game_name: 'Just Chatting' }] });
    if (h === '/chat/settings') return out(200, { data: [{ slow_mode: false }] }); if (h === '/moderation/shield_mode') return out(200, { data: [{ is_active: false }] });
    if (h === '/clips') return out(202, { data: [{ id: 'CoolClip', edit_url: 'https://x' }] }); if (h === '/streams/markers') return out(200, { data: [{ position_seconds: 6127 }] });
    if (h === '/chat/messages') return out(200, { data: [{ is_sent: true }] }); if (h === '/search/categories') return out(200, { data: [{ id: '9', name: 'Chess' }] });
    return out(q.method === 'DELETE' || q.method === 'PATCH' ? 204 : 200, q.method === 'DELETE' || q.method === 'PATCH' ? undefined : { data: [{}] });
  }).listen(port);
  const wss = new WebSocketServer({ server: srv });
  wss.on('connection', (w) => { T.chat.add(w); w.send(JSON.stringify({ metadata: { message_type: 'session_welcome' }, payload: { session: { id: 's1', keepalive_timeout_seconds: 10 } } })); });
  const note = (type, event) => T.chat.forEach((w) => w.send(JSON.stringify({ metadata: { message_type: 'notification' }, payload: { subscription: { type }, event } })));
  T.say = (name, text, color) => note('channel.chat.message', { chatter_user_id: '5', chatter_user_name: name, message_id: String(Math.random()), color, message: { text } });
  T.raid = (n) => note('channel.raid', { from_broadcaster_user_id: '88', from_broadcaster_user_name: n, viewers: 30 });
  T.close = () => srv.close();
  return T;
};
