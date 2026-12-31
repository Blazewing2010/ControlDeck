'use strict';
// Controls this computer. On Windows a small PowerShell helper does the work; elsewhere it only logs (for testing).
const { spawn } = require('child_process');
const path = require('path');
const WIN = process.platform === 'win32';
class Pc {
  constructor(log) { this.log = log; this.waiting = new Map(); this.n = 0; this.done = []; }
  start() {
    if (!WIN || this.p) return;
    const p = this.p = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-STA', '-File', path.join(__dirname, 'pc-helper.ps1')], { windowsHide: true });
    let buf = '';
    p.stdout.setEncoding('utf8');
    p.stdout.on('data', (d) => {
      buf += d; let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
        if (!line.startsWith('{')) continue;
        let m; try { m = JSON.parse(line); } catch { continue; }
        const w = this.waiting.get(m.id); if (!w) continue;
        this.waiting.delete(m.id); clearTimeout(w.timer);
        if (m.ok) w.yes(m.value); else w.no(new Error(m.error));
      }
    });
    p.stderr.on('data', (d) => this.log('helper: ' + String(d).trim()));
    p.on('error', (e) => this.log('helper: ' + e.message));
    p.on('close', () => { this.p = null; for (const w of this.waiting.values()) { clearTimeout(w.timer); w.no(new Error('The computer helper stopped. Try again.')); } this.waiting.clear(); });
  }
  stop() { if (this.p) this.p.kill(); }
  ask(m, ms) {
    if (!WIN) { this.done.push(m); this.log('pc: ' + JSON.stringify(m)); return Promise.resolve(m.do === 'apps' ? [{ name: 'Discord', path: 'shell:AppsFolder\\Discord' }] : m.do === 'login?' ? false : ''); }
    this.start();
    const id = ++this.n;
    return new Promise((yes, no) => {
      const timer = setTimeout(() => { this.waiting.delete(id); no(new Error('The computer helper did not answer')); }, ms || 20000);
      this.waiting.set(id, { yes, no, timer });
      this.p.stdin.write(Buffer.from(JSON.stringify({ ...m, id })).toString('base64') + '\n');
    });
  }
  keys(text) { return this.ask({ do: 'keys', text: String(text), back: true }); }
  type(text) { return this.ask({ do: 'type', text: String(text) }); }
  volume(what) { return this.ask({ do: 'keys', text: { Up: 'volumeup volumeup', Down: 'volumedown volumedown', Mute: 'volumemute' }[what] || 'volumemute' }); }
  media(what) { return this.ask({ do: 'keys', text: { 'Next song': 'medianext', 'Last song': 'medialast', Stop: 'mediastop' }[what] || 'mediaplay' }); }
  front(words) { return this.ask({ do: 'front', text: String(words) }); }
  lock() { return this.ask({ do: 'lock' }); }
  apps() { return this.ask({ do: 'apps' }); }
  open(what) { return this.ask({ do: 'open', text: String(what) }); }
  web(url) { const u = new URL(/^[a-z]+:\/\//i.test(url) ? url : 'https://' + url); if (!/^https?:$/.test(u.protocol)) throw new Error('That is not a web address'); return this.open(u.href); }
  // Starts a command and gives back what it printed if it finishes within ten seconds.
  run(cmd) {
    return new Promise((yes, no) => {
      const p = WIN ? spawn('cmd.exe', ['/d', '/s', '/c', `"${cmd}"`], { windowsHide: true, windowsVerbatimArguments: true, cwd: process.env.USERPROFILE }) : spawn('sh', ['-c', cmd]);
      let out = '', err = '';
      p.stdout.on('data', (d) => { if (out.length < 1e5) out += d; }); p.stderr.on('data', (d) => { if (err.length < 1e4) err += d; });
      const timer = setTimeout(() => yes(out.trim()), 10000);
      p.on('error', (e) => { clearTimeout(timer); no(e); });
      p.on('close', (c) => { clearTimeout(timer); if (c) no(new Error((err.trim().split('\n').pop() || 'The command ended with code ' + c).slice(0, 200))); else yes(out.trim()); });
    });
  }
}
module.exports = { Pc, WIN };
