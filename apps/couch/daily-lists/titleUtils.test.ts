import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pruneStaleLeads, stripHtml } from './titleUtils.ts';

test('pruneStaleLeads drops available-now leads older than 14 days and keeps the rest', () => {
  const now = new Date('2026-11-25T12:00:00Z');
  const leads = [
    { id: 'old', availabilityStatus: 'available-now', parsedDateIso: '2026-11-10' },
    { id: 'edge', availabilityStatus: 'available-now', parsedDateIso: '2026-11-11' },
    { id: 'recent', availabilityStatus: 'available-now', parsedDateIso: '2026-11-20' },
    { id: 'upcoming-past', availabilityStatus: 'upcoming', parsedDateIso: '2026-01-01' },
    { id: 'nodate', availabilityStatus: 'upcoming', parsedDateIso: null },
  ];
  assert.deepEqual(pruneStaleLeads(leads, now).map((l) => l.id), ['edge', 'recent', 'upcoming-past', 'nodate']);
});

test('stripHtml removes tags, decodes entities once, and keeps &amp;lt; as literal text', () => {
  assert.equal(stripHtml('<p>Tom &amp; Jerry &quot;Live&quot; &lt;3</p>'), 'Tom & Jerry "Live" <3');
  assert.equal(stripHtml('Use &amp;lt;b&amp;gt; for bold'), 'Use &lt;b&gt; for bold');
});
