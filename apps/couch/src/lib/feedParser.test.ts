import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cleanHeadline, detectPlatform, extractShowTitle, parseFeed } from './feedParser.ts';

const now = new Date('2026-12-05T12:00:00Z');

const RSS = `<?xml version="1.0"?>
<rss version="2.0"><channel><title>Example</title>
  <item>
    <title>The Empress Season 3 Release Date Set for January 15 on Netflix - Example News</title>
    <link>https://example.com/empress</link>
    <description>&lt;p&gt;The show returns on Netflix.&lt;/p&gt;</description>
    <pubDate>Fri, 04 Dec 2026 09:00:00 GMT</pubDate>
  </item>
  <item>
    <title>Local bake sale raises money</title>
    <link>https://example.com/bake</link>
  </item>
</channel></rss>`;

const ATOM = `<?xml version="1.0"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <entry>
    <title>Severance Season 3 premieres on Apple TV+ in 2027</title>
    <link href="https://example.com/sev"/>
    <updated>2026-12-04T09:00:00Z</updated>
  </entry>
</feed>`;

test('#169 an RSS feed becomes leads and skips unrelated items', () => {
  const leads = parseFeed(RSS, 'Example', now);
  assert.equal(leads.length, 1);
  const [lead] = leads;
  assert.equal(lead?.showTitle, 'The Empress');
  assert.equal(lead?.platformId, 'netflix');
  assert.equal(lead?.sourceName, 'Example');
  assert.equal(lead?.sourceUrl, 'https://example.com/empress');
  assert.equal(lead?.parsedDateIso?.slice(5), '01-15');
  assert.equal(lead?.datePrecision, 'exact');
  assert.equal(lead?.confirmationStatus, 'unconfirmed');
});

test('#169 an Atom feed reads link hrefs and the updated date', () => {
  const [lead] = parseFeed(ATOM, 'Atom example', now);
  assert.equal(lead?.platformId, 'apple-tv-plus');
  assert.equal(lead?.sourceUrl, 'https://example.com/sev');
  assert.equal(lead?.publishedAt, '2026-12-04T09:00:00.000Z');
});

test('#169 an empty or non-feed document gives no leads', () => {
  assert.deepEqual(parseFeed('<html><body>nope</body></html>', 'x', now), []);
  assert.deepEqual(parseFeed('', 'x', now), []);
});

test('#169 headline helpers strip the publisher suffix and find platform and title', () => {
  assert.equal(cleanHeadline('Show Returns - Some Publisher'), 'Show Returns');
  assert.equal(detectPlatform('coming to Disney Plus').id, 'disney-plus');
  assert.equal(detectPlatform('nothing here').id, 'unknown');
  assert.equal(extractShowTitle('Netflix sets ‘The Empress’ Season 3'), 'The Empress');
});
