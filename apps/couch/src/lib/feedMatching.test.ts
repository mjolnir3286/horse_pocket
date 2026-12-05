import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseFeed } from './feedParser.ts';
import { matchLeadsToTvmaze, type TvmazeMatch } from './feedMatching.ts';

const now = new Date('2026-12-05T12:00:00Z');

function match(name: string, extra: Partial<TvmazeMatch> = {}): TvmazeMatch {
  return { showId: 1, matchedName: name, language: 'English', ...extra };
}

const feed = (title: string) =>
  `<rss><channel><item><title>${title}</title><link>https://example.com/a</link></item></channel></rss>`;

test('#169 a lead with a TVmaze match and a next episode becomes confirmed with that date', async () => {
  const leads = parseFeed(feed('Severance Season 3 premieres on Apple TV+'), 'Example', now);
  const lookup = async (t: string) => (t === 'Severance' ? match('Severance', { nextEpisodeAirDate: '2027-01-17' }) : undefined);
  const out = await matchLeadsToTvmaze(leads, lookup, now);
  assert.equal(out.leads.length, 1);
  assert.equal(out.leads[0]?.confirmationStatus, 'confirmed');
  assert.equal(out.leads[0]?.parsedDateIso, '2027-01-17');
  assert.equal(out.leads[0]?.availabilityStatus, 'upcoming');
  assert.equal(out.confirmed, 1);
});

test('#169 a lead with no tight match is dropped', async () => {
  const leads = parseFeed(feed('Mystery Show Season 2 premieres on Netflix'), 'Example', now);
  const out = await matchLeadsToTvmaze(leads, async () => undefined, now);
  assert.deepEqual(out.leads, []);
  assert.equal(out.dropped, 1);
});

test('#169 a multi-title headline keeps only the pieces that match', async () => {
  const leads = parseFeed(feed('Stick and Being Huemann premiere on Apple TV+ this fall'), 'Example', now);
  assert.equal(leads.length, 1);
  const lookup = async (t: string) => (t === 'Stick' ? match('Stick') : undefined);
  const out = await matchLeadsToTvmaze(leads, lookup, now);
  assert.deepEqual(out.leads.map((l) => l.showTitle), ['Stick']);
});

test('#169 an earlier match is re-checked, and lookups stop at the limit', async () => {
  const [lead] = parseFeed(feed('Severance Season 3 premieres on Apple TV+'), 'Example', now);
  assert.ok(lead);
  const bad = { ...lead, tvmaze: match('Severance: The Prequel') };
  const good = { ...lead, id: 'other', tvmaze: match('Severance') };
  let calls = 0;
  const lookup = async () => {
    calls += 1;
    return undefined;
  };
  const out = await matchLeadsToTvmaze([bad, good], lookup, now);
  assert.deepEqual(out.leads.map((l) => l.id), ['other']);
  assert.equal(calls, 0);

  const limited = await matchLeadsToTvmaze([lead], async () => match('Severance'), now, 0);
  assert.deepEqual(limited.leads, []);
});
