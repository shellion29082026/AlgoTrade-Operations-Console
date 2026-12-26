import { useSyncExternalStore } from 'react';
import { seed, type World } from './seed';
export type AppId = 'firm' | 'platform' | 'ops';
const KEY = 'admin-world-v1';
declare const __DEMO__: boolean;
/** The preview keeps invented data in the browser. The real apps get everything from the server, which checks every change again. */
export const PREVIEW = typeof __DEMO__ === 'undefined' || __DEMO__;
export class ApiError extends Error { constructor(public status: number, m: string) { super(m); } }
export async function staffApi<T = any>(method: string, path: string, body?: unknown): Promise<T> {
  let r: Response; try { r = await fetch(`/api/staff${path}`, { method, credentials: 'same-origin', headers: method === 'GET' ? {} : { 'Content-Type': 'application/json' }, body: method === 'GET' ? undefined : JSON.stringify(body ?? {}) }); } catch { throw new ApiError(0, 'The server cannot be reached. Check your connection.'); }
  const d = await r.json().catch(() => ({ error: 'The server gave an unexpected reply. Try again.' })); if (!r.ok) throw new ApiError(r.status, d.error); return d;
}
export type Op = { path: string; to?: unknown; add?: unknown; at?: 'start' | 'end' };
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b), WHOLE = ['firmStop', 'published'], SKIP = ['audit', 'seq', 'me', 'approvals', 'staff', 'live', 'v', 'started', 'keys'];
/** Turns an edited copy into the smallest list of changes, so the server can check each one. */
export function diff(a: any, b: any, path = ''): Op[] {
  if (same(a, b)) return []; if (WHOLE.includes(path)) return [{ path, to: b }]; const at = (k: string) => (path ? `${path}.${k}` : k);
  if (Array.isArray(a) && Array.isArray(b)) {
    const rows = [...a, ...b].every(x => x && typeof x === 'object' && !Array.isArray(x)), ids = rows && [...a, ...b].every(x => typeof x.id === 'string');
    if (ids) return b.flatMap((x, i) => { const o = a.find(y => y.id === x.id); return o ? diff(o, x, at(`#${x.id}`)) : [{ path, add: x, at: i === 0 && b.length > 1 ? 'start' as const : 'end' as const }]; });
    if (rows && b.length === a.length + 1) return same(b.slice(1), a) ? [{ path, add: b[0], at: 'start' }] : [{ path, add: b[b.length - 1], at: 'end' }];
    if (a.length === b.length) return b.flatMap((x, i) => diff(a[i], x, at(String(i)))); return [{ path, to: b }];
  }
  if (a && b && typeof a === 'object' && typeof b === 'object' && !Array.isArray(a) && !Array.isArray(b)) return Object.keys(b).filter(k => path || !SKIP.includes(k)).flatMap(k => diff(a[k], b[k], at(k)));
  return [{ path, to: b }];
}
/**
 * In the preview, all three admin apps share this one browser store. In the real apps it is a copy of what the server allows this person to see.
 * Every change goes through change(), request() and decide().
 */
class Store {
  w: World; private subs = new Set<() => void>(); private v = 0; app: AppId = 'firm';
  /** Remote only: becomes true when the server accepted the last change. Success messages wait for it. */
  last: Promise<boolean> = Promise.resolve(true); onError: (m: string) => void = () => {}; onSignedOut: () => void = () => {}; private tag = ''; private draft: Partial<World['brand']> = {}; private server: World | null = null; offline = '';
  constructor() { if (!PREVIEW) { this.w = {} as World; return; } this.w = this.read() ?? seed(); try { addEventListener('storage', e => { if (e.key === KEY) { this.w = this.read() ?? this.w; this.ping(); } }); } catch { /* no window */ } }
  private read(): World | null { try { const d = JSON.parse(localStorage.getItem(KEY) ?? 'null'); return d?.v === 1 ? d : null; } catch { return null; } }
  subscribe = (f: () => void) => { this.subs.add(f); return () => { this.subs.delete(f); }; }; version = () => this.v; ping = () => { this.v++; this.subs.forEach(f => f()); };
  me() { return this.w.staff.find(s => s.id === this.w.me[this.app] && (PREVIEW || s.app === this.app))!; }
  async load() { try { const r = await staffApi('GET', `/${this.app}/world?tag=${this.tag}`); this.offline = ''; if (!r.same) { this.tag = r.tag; this.server = r.world; this.w = { ...r.world, brand: { ...r.world.brand, ...this.draft } }; } this.ping(); } catch (e: any) { if (e.status === 401) { this.tag = ''; this.onSignedOut(); } else { this.offline = e.message; this.ping(); } throw e; } }
  forget() { this.tag = ''; this.draft = {}; this.server = null; }
  /** Sends something to the server and then reads the result back. On refusal, the screen returns to what the server has. */
  send(path: string, body: unknown, done?: () => void): Promise<boolean> { this.last = staffApi('POST', `/${this.app}/${path}`, body).then(async () => { done?.(); await this.load().catch(() => {}); return true; }, e => { if (e.status === 401) this.onSignedOut(); if (this.server) this.w = { ...this.server, brand: { ...this.server.brand, ...this.draft } }; this.ping(); this.onError(e.message); return false; }); return this.last; }
  /** Changes data and always writes who, what and why to the audit log. */
  change(action: string, item: string, f: (w: World) => void, reason = '') { const w = structuredClone(this.w); f(w); if (!PREVIEW) { const pub = !same(w.published, this.w.published), ops = [...(pub ? diff({ brand: this.server!.brand }, { brand: w.brand }) : []), ...diff(this.w, w)]; if (!ops.length) return; this.w = w; this.ping(); void this.send('change', { action, item, reason, ops }, () => { if (pub) this.draft = {}; }); return; } w.audit.unshift({ id: `a${++w.seq}`, t: Date.now(), who: this.me().name, app: this.app, action, item, reason }); if (w.audit.length > 400) w.audit.pop(); this.commit(w); }
  commit(w: World) { if (!PREVIEW) { this.draft = Object.fromEntries(Object.entries(w.brand).filter(([k, v]) => !same(v, (this.server!.brand as any)[k]))); this.w = w; this.ping(); return; } this.w = w; try { localStorage.setItem(KEY, JSON.stringify(w)); } catch { /* storage full or blocked: kept in memory */ } this.ping(); }
  request(kind: string, title: string, changes: Change[], checks: [string, boolean][] = [], reason = '') { if (!PREVIEW) { void this.send('request', { kind, title, reason, changes }); return; } this.change('Asked for approval', title, w => { w.approvals.unshift({ id: `R${++w.seq}`, app: this.app, kind, title, by: this.me().id, t: Date.now(), state: 'Waiting', changes, checks, reason }); }, reason); }
  /** The second pair of eyes. Returns why it was refused, or an empty string. */
  decide(id: string, yes: boolean, reason: string): string {
    const a = this.w.approvals.find(x => x.id === id), m = this.me(); if (!a || a.state !== 'Waiting') return 'This request was already decided.';
    if (a.by === m.id) return 'You asked for this change, so someone else must decide.'; if (!m.can.includes(a.app === 'ops' ? 'stop' : 'approve')) return `${m.role} cannot approve changes.`; if (yes && a.checks.some(c => !c[1])) return 'A required check has not passed.'; if (!reason.trim()) return 'Write a reason first.'; if (!PREVIEW) { void this.send('decide', { id, yes, reason }); return ''; }
    this.change(yes ? 'Approved' : 'Declined', a.title, w => { const r = w.approvals.find(x => x.id === id)!; r.state = yes ? 'Approved' : 'Declined'; r.decidedBy = m.id; r.decidedAt = Date.now(); r.note = reason; if (yes) for (const c of r.changes) setPath(w, c.path, c.to); }, reason); return '';
  }
  reset() { this.commit(seed()); }
}
export interface Change { label: string; from: string; path: string; to: unknown; show?: string }
/** Paths look like traders.#TW-20377.mode, where # finds a row by its id. */
export function setPath(w: any, path: string, to: unknown) { const k = path.split('.'); let o = w; for (const p of k.slice(0, -1)) o = p[0] === '#' ? o.find((x: any) => x.id === p.slice(1)) : o[p]; if (o) o[k[k.length - 1]] = to; }
export const store = new Store();
export const useWorld = () => { useSyncExternalStore(store.subscribe, store.version); return store.w; };
const F = (o: Intl.DateTimeFormatOptions) => { const f = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', ...o }); return (t: number) => (t ? f.format(t) : 'Never'); };
export const day = F({ day: '2-digit', month: 'short', year: 'numeric' }), when = F({ day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }), time = F({ hour: '2-digit', minute: '2-digit', second: '2-digit' });
export const lakh = (n: number) => (n >= 1e7 ? `₹${(n / 1e7).toFixed(1)} Cr` : n >= 1e5 ? `₹${(n / 1e5).toFixed(1)} L` : `₹${Math.round(n).toLocaleString('en-IN')}`), num = (n: number) => n.toLocaleString('en-IN'), usd = (n: number) => `$${n.toLocaleString('en-US')}`, pct = (n: number, d = 1, s = false) => `${n < 0 ? '−' : s && n > 0 ? '+' : ''}${Math.abs(n).toFixed(d)}%`;
export const ago = (t: number) => { const m = Math.max(0, Math.round((Date.now() - t) / 6e4)); return m < 1 ? 'Now' : m < 60 ? `${m} min` : m < 1440 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${Math.floor(m / 1440)} days`; };
