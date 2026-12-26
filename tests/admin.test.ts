import { beforeEach, describe, expect, it } from 'vitest';
import { store } from '../src/shared/admin/store';
const as = (app: 'firm' | 'platform' | 'ops', id: string) => { store.app = app; store.commit({ ...store.w, me: { ...store.w.me, [app]: id } }); };
beforeEach(() => store.reset());
describe('two-person approval', () => {
  it('applies the change only after a second person approves', () => { const a = store.w.approvals.find(x => x.id === 'R1')!, path = a.changes[0].path, tid = path.split('#')[1].split('.')[0], mode = () => store.w.traders.find(t => t.id === tid)!.mode; as('firm', 'asha'); expect(mode()).toBe('Paper'); expect(store.decide('R1', true, 'ok')).toBe(''); expect(mode()).toBe('Live'); expect(store.decide('R1', true, 'again')).toMatch(/already/); });
  it('never lets anyone approve their own request', () => { as('firm', 'tom'); store.request('Limit', 'Mine', [{ label: '', from: '', path: 'policy.id', to: 'X' }]); expect(store.decide(store.w.approvals[0].id, true, 'ok')).toMatch(/someone else/); expect(store.w.policy.id).toBe('RP-19'); });
  it('refuses roles that cannot approve, missing reasons and failed checks', () => { as('firm', 'meera'); expect(store.decide('R1', true, 'ok')).toMatch(/cannot approve/); as('firm', 'asha'); expect(store.decide('R1', true, ' ')).toMatch(/reason/); as('firm', 'kiran'); store.request('X', 'Bad check', [], [['Test', false]]); as('firm', 'asha'); expect(store.decide(store.w.approvals[0].id, true, 'ok')).toMatch(/check/); });
  it('changes nothing when declined', () => { as('platform', 'haas'); expect(store.decide('R4', false, 'no')).toBe(''); expect(store.w.ceilings.Crypto[1]).toBe(4); });
  it('writes who, what and why to the audit log', () => { as('platform', 'haas'); store.decide('R4', true, 'Agreed'); expect(store.w.ceilings.Crypto[1]).toBe(3); expect(store.w.audit[0]).toMatchObject({ who: 'L. Haas', action: 'Approved', reason: 'Agreed' }); });
});
