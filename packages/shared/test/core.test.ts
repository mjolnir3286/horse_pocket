import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  LEGAL_TERMS_VERSION,
  acknowledgeLegalNotice,
  assetUrl,
  createResetPlan,
  hasAcknowledgedLegalNotice,
  legalAckKey,
  legalPageUrl,
  safeHttpUrl,
} from '../src/core/index.ts';

class MemoryStorage {
  private map = new Map<string, string>();
  get length() {
    return this.map.size;
  }
  key(i: number) {
    return [...this.map.keys()][i] ?? null;
  }
  getItem(k: string) {
    return this.map.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.map.set(k, v);
  }
  removeItem(k: string) {
    this.map.delete(k);
  }
}

test('legal acknowledgment is per app and per terms version', () => {
  const s = new MemoryStorage() as unknown as Storage;
  assert.equal(legalAckKey('shed'), 'shed_legal_ack_v1');
  assert.equal(hasAcknowledgedLegalNotice('shed', LEGAL_TERMS_VERSION, s), false);
  acknowledgeLegalNotice('shed', LEGAL_TERMS_VERSION, s);
  assert.equal(hasAcknowledgedLegalNotice('shed', LEGAL_TERMS_VERSION, s), true);
  assert.equal(hasAcknowledgedLegalNotice('couch', LEGAL_TERMS_VERSION, s), false);
  assert.equal(hasAcknowledgedLegalNotice('shed', 'newer', s), false);
  s.setItem('shed_legal_ack_v1', 'not json');
  assert.equal(hasAcknowledgedLegalNotice('shed', LEGAL_TERMS_VERSION, s), false);
});

test('reset plan owns the app prefix, including the legal acknowledgment, and nothing else', () => {
  const plan = createResetPlan({ appId: 'shed', basePath: '/horse_pocket/shed/', extraKeys: ['old_key'] });
  assert.ok(plan.ownsKey(legalAckKey('shed')));
  assert.ok(plan.ownsKey('shed_profile'));
  assert.ok(plan.ownsKey('old_key'));
  assert.ok(!plan.ownsKey('couch_legal_ack_v1'));
  assert.ok(!plan.ownsKey('shedding'));
  assert.equal(plan.cachePrefix, 'shed-');
});

test('safeHttpUrl allows http(s) only', () => {
  assert.ok(safeHttpUrl('https://example.com/a'));
  assert.equal(safeHttpUrl('javascript:alert(1)'), null);
  assert.equal(safeHttpUrl('data:text/html,x'), null);
  assert.equal(safeHttpUrl(''), null);
});

test('assetUrl and legalPageUrl join with one slash', () => {
  assert.equal(assetUrl('/horse_pocket/shed/', 'sw.js'), '/horse_pocket/shed/sw.js');
  assert.equal(assetUrl('/horse_pocket/shed', '/sw.js'), '/horse_pocket/shed/sw.js');
  assert.equal(legalPageUrl('terms', '../'), '../terms/');
  assert.equal(legalPageUrl('privacy'), '/horse_pocket/privacy/');
});
