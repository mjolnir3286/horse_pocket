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
  formatStorageSize,
  hasSaveFailed,
  isStorageNearlyFull,
  LOCAL_STORAGE_LIMIT_CHARS,
  measureLocalStorage,
  safeHttpUrl,
  saveUserData,
  subscribeSaveStatus,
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

class FullStorage extends MemoryStorage {
  setItem(): void {
    throw new DOMException('full', 'QuotaExceededError');
  }
}

test('saveUserData reports a failed save once and clears it on the next good save', () => {
  let calls = 0;
  const off = subscribeSaveStatus(() => calls++);
  assert.equal(saveUserData('shed_x', { a: 1 }, new FullStorage() as unknown as Storage), false);
  assert.equal(saveUserData('shed_x', { a: 2 }, new FullStorage() as unknown as Storage), false);
  assert.equal(hasSaveFailed(), true);
  assert.equal(calls, 1);
  assert.equal(saveUserData('shed_x', { a: 3 }, new MemoryStorage() as unknown as Storage), true);
  assert.equal(hasSaveFailed(), false);
  assert.equal(calls, 2);
  off();
});

test('measureLocalStorage counts this app and the whole site', () => {
  const s = new MemoryStorage() as unknown as Storage;
  s.setItem('shed_log', 'abcd');
  s.setItem('couch_follows', 'xy');
  const usage = measureLocalStorage('shed', s);
  assert.equal(usage.appChars, 'shed_log'.length + 4);
  assert.equal(usage.originChars, usage.appChars + 'couch_follows'.length + 2);
  assert.equal(isStorageNearlyFull(usage), false);
  assert.equal(isStorageNearlyFull({ appChars: 0, originChars: LOCAL_STORAGE_LIMIT_CHARS * 0.8 }), true);
});

test('formatStorageSize uses B, KB, and MB', () => {
  assert.equal(formatStorageSize(500), '500 B');
  assert.equal(formatStorageSize(2048), '2 KB');
  assert.equal(formatStorageSize(1.5 * 1024 * 1024), '1.5 MB');
});
