import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { COLLECTOR_ATTRIBUTION, type CollectorOutput } from '../src/types/collector.ts';

test('COLLECTOR_ATTRIBUTION credits TVmaze and links CC BY-SA 4.0', () => {
  assert.equal(
    COLLECTOR_ATTRIBUTION.tvmaze,
    'Show data from TVmaze (https://www.tvmaze.com), licensed CC BY-SA'
  );
  assert.equal(COLLECTOR_ATTRIBUTION.license, 'https://creativecommons.org/licenses/by-sa/4.0/');
});

test('the published Upcoming file has file-level attribution and still has leads', () => {
  const path = join(dirname(fileURLToPath(import.meta.url)), '../public/data/upcoming-releases.json');
  const data = JSON.parse(readFileSync(path, 'utf8')) as CollectorOutput;
  assert.equal(typeof data.generatedAt, 'string');
  assert.deepEqual(data.attribution, COLLECTOR_ATTRIBUTION);
  assert.ok(Array.isArray(data.leads));
  assert.equal(data.leads.length, data.totalLeads);
});

test('an older Upcoming file without attribution still has a readable leads list', () => {
  const raw = JSON.stringify({
    generatedAt: '2026-11-01T00:00:00.000Z',
    feedsPolled: [],
    totalRawItems: 0,
    totalLeads: 1,
    upcomingCount: 1,
    availableNowCount: 0,
    leads: [{ id: 'x', showTitle: 'Example' }],
  });
  const data = JSON.parse(raw) as CollectorOutput;
  assert.equal(data.attribution, undefined);
  assert.equal(data.leads[0]?.showTitle, 'Example');
});
