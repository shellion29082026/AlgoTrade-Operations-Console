import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Btn, Card, Field, Note, Row } from '@ui';
import { appUrl } from './links';
import { staffApi, store, type AppId } from './store';
interface Me { name: string; email: string; apps: AppId[] }
const NAMES = { firm: 'Firm admin', platform: 'Super admin', ops: 'Operations' };
/** Nothing from the admin apps is shown, or even downloaded, before the server knows who this is. */
export function StaffGate({ app, sub, children }: { app: AppId; sub: string; children: (signOut: () => void, apps: AppId[]) => ReactNode }) {
  const [me, setMe] = useState<Me | null | undefined>(undefined), [ready, setReady] = useState(false), [down, setDown] = useState('');
  const enter = async (m: Me) => { setMe(m); setDown(''); if (m.apps.includes(app)) try { await store.load(); setReady(true); } catch (e: any) { if (e.status !== 401) setDown(e.message); } }, leave = () => { store.forget(); setReady(false); setMe(null); };
  useEffect(() => { store.onSignedOut = leave; document.title = NAMES[app]; staffApi('GET', '/me').then(r => enter(r.me), e => { if (e.status !== 401) setDown(e.message); setMe(null); }); }, []);
  const out = () => { void staffApi('POST', '/logout').catch(() => {}); leave(); };
  if (ready && me) return <>{children(out, me.apps)}</>;
  return <main className="main" style={{ maxWidth: 440, margin: '6vh auto 0' }}><div className="logo" style={{ padding: 0 }}><span className="mk" /><span>{NAMES[app]}<small>{sub === NAMES[app] ? 'Staff only' : sub}</small></span></div>{down && <Note k="r">{down}</Note>}
    {me === undefined ? <p role="status">Opening.</p> : me && !me.apps.includes(app) ? <Card title="No access to this app"><p>{me.name}, your account does not include {NAMES[app].toLowerCase()}.</p><br /><Row>{me.apps.map(a => <a key={a} className="btn" href={appUrl(a)}>Open {NAMES[a].toLowerCase()}</a>)}<Btn onClick={out}>Sign out</Btn></Row></Card> : me ? <p role="status">Loading.</p> : <SignIn done={enter} />}</main>;
}
function SignIn({ done }: { done: (m: Me) => void }) {
  const [mode, setMode] = useState<'in' | 'forgot'>('in'), [ch, setCh] = useState(''), [email, setEmail] = useState(''), [pass, setPass] = useState(''), [code, setCode] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const go = async (e: FormEvent) => { e.preventDefault(); setBusy(true); setErr(''); try { if (!ch) { const r = await staffApi('POST', mode === 'in' ? '/login' : '/forgot', mode === 'in' ? { email, password: pass } : { email }); setCh(r.challenge); setCode(''); if (mode === 'forgot') setPass(''); } else { const r = await staffApi('POST', mode === 'in' ? '/verify' : '/reset', { challenge: ch, code, password: pass }); setPass(''); done(r.me); return; } } catch (x: any) { setErr(x.message); } setBusy(false); };
  const swap = (m: typeof mode) => { setMode(m); setCh(''); setErr(''); setPass(''); };
  return <Card title={ch ? 'Enter your code' : mode === 'in' ? 'Staff sign-in' : 'Set or reset password'}><form onSubmit={go}>{!ch ? <><Field label="Work email" type="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} required autoFocus />{mode === 'in' && <Field label="Password" type="password" autoComplete="current-password" value={pass} onChange={e => setPass(e.target.value)} required />}</> : <><p className="m" style={{ marginBottom: 12 }}>{mode === 'in' ? `We sent a 6-digit code to ${email}.` : `If ${email} has access, a 6-digit code is on its way.`}</p><Field label="Code" inputMode="numeric" autoComplete="one-time-code" value={code} onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} required autoFocus />{mode === 'forgot' && <Field label="New password" type="password" autoComplete="new-password" hint="12 characters or more." minLength={12} value={pass} onChange={e => setPass(e.target.value)} required />}</>}
    {err && <Note k="r">{err}</Note>}<br /><Btn type="submit" k="p w" disabled={busy || (!!ch && code.length !== 6)}>{ch ? (mode === 'in' ? 'Sign in' : 'Save password') : 'Send code'}</Btn></form><br /><button className="link" onClick={() => swap(mode === 'in' ? 'forgot' : 'in')}>{mode === 'in' ? 'Set or reset password' : 'Back to sign-in'}</button></Card>;
}
