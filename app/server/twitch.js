'use strict';
// Twitch: device-code sign-in, the Helix API, live status, and chat over EventSub.
const { EventEmitter } = require('events');
const ID = process.env.DECK_TWITCH_ID || 'https://id.twitch.tv/oauth2';
const API = process.env.DECK_TWITCH_API || 'https://api.twitch.tv/helix';
const EVENTS = process.env.DECK_TWITCH_EVENTS || 'wss://eventsub.wss.twitch.tv/ws';
const SCOPES = 'clips:edit channel:manage:broadcast channel:edit:commercial channel:read:ads channel:manage:ads channel:manage:polls channel:manage:predictions channel:manage:raids channel:manage:redemptions channel:manage:vips channel:manage:moderators channel:read:subscriptions channel:manage:schedule channel:manage:videos user:read:chat user:write:chat moderation:read moderator:manage:announcements moderator:manage:shoutouts moderator:manage:chat_messages moderator:manage:chat_settings moderator:manage:shield_mode moderator:manage:banned_users moderator:manage:blocked_terms moderator:manage:automod moderator:manage:warnings moderator:read:chatters moderator:read:followers';
const MODES = { Slow: 'slow_mode', 'Followers only': 'follower_mode', 'Subs only': 'subscriber_mode', 'Emotes only': 'emote_mode', 'Unique messages': 'unique_chat_mode' };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

class Twitch extends EventEmitter {
  constructor(store) {
    super();
    this.store = store; // { get(), set(patch) } for clientId, access, refresh, user
    this.chat = [];
    this.state = { connected: false, clientId: false, login: '', live: false, viewers: 0, title: '', game: '', modes: {}, shield: false, signin: null, problem: '' };
  }
  change(p) { Object.assign(this.state, p); this.emit('state'); }
  async start() {
    const s = this.store.get();
    this.change({ clientId: !!s.clientId });
    if (!s.access) return;
    try { await this.begin(); } catch (e) {
      this.change({ problem: e.message });
      if (this.store.get().access) this.again = setTimeout(() => this.start(), 30000);
    }
  }
  form(url, data) { return fetch(url, { method: 'POST', body: new URLSearchParams(data), signal: AbortSignal.timeout(15000) }); }
  // Sign in: Twitch shows a page where the person says yes. No password or secret passes through here.
  async signin(clientId) {
    clientId = String(clientId || '').trim();
    if (!/^[a-z0-9]{10,60}$/i.test(clientId)) throw new Error('That does not look like a Twitch Client ID');
    const r = await this.form(ID + '/device', { client_id: clientId, scopes: SCOPES });
    const d = await r.json();
    if (!r.ok) throw new Error('Twitch said: ' + (d.message || r.status));
    this.store.set({ clientId });
    const run = this.run = {};
    this.change({ clientId: true, problem: '', signin: { url: d.verification_uri, code: d.user_code } });
    (async () => {
      const end = Date.now() + d.expires_in * 1000;
      while (Date.now() < end && this.run === run) {
        await wait((d.interval || 5) * 1000);
        if (this.run !== run) return;
        let t, ok;
        try { const q = await this.form(ID + '/token', { client_id: clientId, scopes: SCOPES, device_code: d.device_code, grant_type: 'urn:ietf:params:oauth:grant-type:device_code' }); ok = q.ok; t = await q.json(); } catch { continue; }
        if (ok) { this.store.set({ access: t.access_token, refresh: t.refresh_token }); this.change({ signin: null }); return this.start(); }
        if (!/pending/i.test(t.message || '')) return this.change({ signin: null, problem: 'Twitch sign-in stopped: ' + (t.message || 'try again') });
      }
      if (this.run === run) this.change({ signin: null, problem: 'The sign-in code ran out. Try again.' });
    })();
  }
  signout() {
    this.run = null; clearInterval(this.timer); clearTimeout(this.again); this.closeChat();
    this.store.set({ access: '', refresh: '', user: null }); this.chat = [];
    this.change({ connected: false, login: '', live: false, viewers: 0, title: '', game: '', modes: {}, shield: false, signin: null, problem: '' });
  }
  // Refresh tokens work only once, so everyone waits for the same refresh.
  refresh() {
    if (!this.refreshing) this.refreshing = (async () => {
      const s = this.store.get();
      const r = await this.form(ID + '/token', { client_id: s.clientId, grant_type: 'refresh_token', refresh_token: s.refresh });
      const d = await r.json().catch(() => ({}));
      if (r.status === 400 || r.status === 401) { this.signout(); throw new Error('Twitch needs you to sign in again'); }
      if (!r.ok) throw new Error('Twitch is not answering');
      this.store.set({ access: d.access_token, refresh: d.refresh_token });
    })().finally(() => { this.refreshing = null; });
    return this.refreshing;
  }
  async api(method, path, body, second) {
    const s = this.store.get(), used = s.access;
    if (!used) throw new Error('Twitch is not connected yet');
    const r = await fetch(API + path, { method, headers: { 'Client-Id': s.clientId, Authorization: 'Bearer ' + used, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(15000) });
    if (r.status === 401 && !second) { if (this.refreshing || this.store.get().access === used) await this.refresh(); return this.api(method, path, body, true); }
    const t = await r.text();
    let d = {}; try { d = t ? JSON.parse(t) : {}; } catch { /* not JSON */ }
    if (!r.ok) throw new Error('Twitch said: ' + (d.message || r.status));
    return d;
  }
  async begin() {
    const u = (await this.api('GET', '/users')).data[0];
    this.me = u.id;
    this.store.set({ user: { id: u.id, login: u.login } });
    this.change({ connected: true, login: u.display_name || u.login, problem: '' });
    clearInterval(this.timer);
    this.timer = setInterval(() => this.look().catch(() => {}), 20000);
    this.openChat();
    await this.look().catch(() => {});
  }
  async look() {
    const me = this.me, soft = (p) => p.catch(() => null);
    const [st, ch, set, sh] = await Promise.all([soft(this.api('GET', `/streams?user_id=${me}`)), soft(this.api('GET', `/channels?broadcaster_id=${me}`)), soft(this.api('GET', `/chat/settings?broadcaster_id=${me}&moderator_id=${me}`)), soft(this.api('GET', `/moderation/shield_mode?broadcaster_id=${me}&moderator_id=${me}`))]);
    const p = {};
    if (st) { const x = st.data[0]; p.live = !!x; p.viewers = x ? x.viewer_count : 0; p.started = x ? x.started_at : ''; }
    if (ch && ch.data[0]) { p.title = ch.data[0].title; p.game = ch.data[0].game_name; }
    if (set && set.data[0]) p.modes = Object.fromEntries(Object.entries(MODES).map(([k, v]) => [k, !!set.data[0][v]]));
    if (sh && sh.data[0]) p.shield = sh.data[0].is_active;
    if (this.state.connected) this.change(p);
  }
  // Chat
  openChat(url) {
    const old = this.ws, ws = new WebSocket(url || EVENTS);
    if (!url) this.closeChat();
    this.ws = ws;
    let quiet = null;
    const alive = (s) => { clearTimeout(quiet); quiet = setTimeout(() => ws.close(), (s || 30) * 1000 + 10000); };
    ws.onmessage = async (e) => {
      const m = JSON.parse(e.data), kind = m.metadata.message_type;
      if (kind === 'session_welcome') {
        this.keep = m.payload.session.keepalive_timeout_seconds; alive(this.keep);
        if (url && old) { old.onclose = null; old.close(); return; }
        const sub = (type, condition) => this.api('POST', '/eventsub/subscriptions', { type, version: '1', condition, transport: { method: 'websocket', session_id: m.payload.session.id } }).catch((x) => this.emit('log', type + ': ' + x.message));
        await sub('channel.chat.message', { broadcaster_user_id: this.me, user_id: this.me });
        await sub('channel.raid', { to_broadcaster_user_id: this.me });
        return;
      }
      alive(this.keep);
      if (kind === 'session_reconnect') this.openChat(m.payload.session.reconnect_url);
      if (kind === 'notification') {
        const ev = m.payload.event;
        if (m.payload.subscription.type === 'channel.raid') { this.raider = { id: ev.from_broadcaster_user_id, name: ev.from_broadcaster_user_name }; this.emit('toast', `${ev.from_broadcaster_user_name} raided with ${ev.viewers}`); } else {
          if (ev.chatter_user_id !== this.me) this.chatter = { id: ev.chatter_user_id, name: ev.chatter_user_name };
          const line = { id: ev.message_id, who: ev.chatter_user_name, color: ev.color || '', text: ev.message.text };
          this.chat = this.chat.concat(line).slice(-200); this.emit('chat', line);
        }
      }
    };
    ws.onerror = () => {};
    ws.onclose = () => { clearTimeout(quiet); if (this.ws === ws && this.state.connected) setTimeout(() => { if (this.ws === ws) this.openChat(); }, 5000); };
  }
  closeChat() { if (this.ws) { const w = this.ws; this.ws = null; w.onclose = null; w.close(); } }
  // Friendly helpers, also handed to custom code
  async who(name) {
    const login = String(name).trim().replace(/^@/, '').toLowerCase();
    const u = (await this.api('GET', '/users?login=' + encodeURIComponent(login))).data[0];
    if (!u) throw new Error(`Twitch has no channel called "${name}"`);
    return { id: u.id, name: u.display_name };
  }
  async clip(secs, title) {
    const q = new URLSearchParams({ broadcaster_id: this.me || '', duration: String(Math.max(5, Math.min(60, +secs || 30))) });
    if (title) q.set('title', title);
    const c = (await this.api('POST', '/clips?' + q)).data[0];
    return { id: c.id, url: 'https://clips.twitch.tv/' + c.id, edit: c.edit_url };
  }
  async say(text) {
    const r = await this.api('POST', '/chat/messages', { broadcaster_id: this.me, sender_id: this.me, message: String(text).slice(0, 500) });
    const m = r.data && r.data[0];
    if (m && m.is_sent === false) throw new Error('Twitch held the message: ' + ((m.drop_reason || {}).message || 'no reason given'));
  }
  mark(note) { return this.api('POST', '/streams/markers', { user_id: this.me, ...(note ? { description: String(note).slice(0, 140) } : {}) }); }
  async channel({ title, game, tags }) {
    const b = {};
    if (title) b.title = title;
    if (game) {
      const l = (await this.api('GET', '/search/categories?query=' + encodeURIComponent(game))).data;
      const g = l.find((x) => x.name.toLowerCase() === game.toLowerCase()) || l[0];
      if (!g) throw new Error(`Twitch has no category called "${game}"`);
      b.game_id = g.id;
    }
    if (tags) b.tags = tags.split(',').map((x) => x.replace(/[^\p{L}\p{N}]/gu, '').slice(0, 25)).filter(Boolean).slice(0, 10);
    if (!Object.keys(b).length) throw new Error('Give this button a title or a game');
    await this.api('PATCH', `/channels?broadcaster_id=${this.me}`, b);
    await this.look().catch(() => {});
  }
  async mode(kind, on) {
    const k = MODES[kind]; if (!k) throw new Error('Unknown chat mode');
    const v = on === undefined ? !this.state.modes[kind] : !!on;
    await this.api('PATCH', `/chat/settings?broadcaster_id=${this.me}&moderator_id=${this.me}`, { [k]: v });
    this.change({ modes: { ...this.state.modes, [kind]: v } }); return v;
  }
  async shield(on) { const v = on === undefined ? !this.state.shield : !!on; await this.api('PUT', `/moderation/shield_mode?broadcaster_id=${this.me}&moderator_id=${this.me}`, { is_active: v }); this.change({ shield: v }); return v; }
  async current(kind) { const x = (await this.api('GET', `/${kind}?broadcaster_id=${this.me}&first=1`)).data[0]; if (!x || !['ACTIVE', 'LOCKED'].includes(x.status)) throw new Error(kind === 'polls' ? 'There is no poll running' : 'There is no prediction running'); return x; }
}
module.exports = { Twitch };
