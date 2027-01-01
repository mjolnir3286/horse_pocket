import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { UpcomingReleaseLead } from '../types/dailyLists';
import {
  filterUpcomingByType,
  freshUpcomingMovies,
  normalizeUpcomingMovies,
  sortUpcomingItems,
  UPCOMING_TYPE_FILTERS,
  type UpcomingItem,
  type UpcomingMovie,
} from './upcomingMovies';

const today = '2026-12-19';

function raw(id: number, title: string, release_date: string, popularity: number, extra: Record<string, unknown> = {}) {
  return { id, title, release_date, popularity, poster_path: '/p' + id + '.jpg', overview: '', ...extra };
}

function lead(id: string, showTitle: string, date: string | null, extra: Partial<UpcomingReleaseLead> = {}): UpcomingReleaseLead {
  return {
    id,
    showTitle,
    platformId: 'netflix',
    platformName: 'Netflix',
    rawHeadline: showTitle,
    sourceName: 'TVmaze',
    sourceUrl: '',
    publishedAt: '2026-12-01T00:00:00.000Z',
    firstSeenAt: '2026-12-01T00:00:00.000Z',
    lastSeenAt: '2026-12-01T00:00:00.000Z',
    extractedDateText: date,
    parsedDateIso: date,
    datePrecision: date ? 'exact' : 'none',
    confirmationStatus: 'confirmed',
    availabilityStatus: 'upcoming',
    confidenceScore: 0.9,
    matchedKeywords: [],
    ...extra,
  };
}

function movie(id: number, title: string, releaseDate: string): UpcomingMovie {
  return { id, title, releaseDate, posterPath: null, overview: '', popularity: 1 };
}

describe('normalizeUpcomingMovies', () => {
  it('keeps titled movies with a real release date from today on, most popular first', () => {
    const body = {
      results: [
        raw(1, 'Soon', '2026-12-25', 5),
        raw(2, 'Big', '2027-03-19', 20),
        raw(3, 'Opened', '2026-12-18', 50),
        raw(4, '   ', '2027-01-01', 40),
        raw(5, 'No date', '', 30),
        raw(6, 'Bad date', '2027-02-30', 30),
        raw(7, 'Today', today, 1),
        raw(2, 'Big again', '2027-03-19', 20),
        raw(8, 'Adult', '2027-01-02', 99, { adult: true }),
        null,
      ],
    };
    const out = normalizeUpcomingMovies(body, today);
    assert.deepEqual(out.map((m) => m.title), ['Big', 'Soon', 'Today']);
    assert.equal(out[0].posterPath, '/p2.jpg');
  });

  it('caps the list and handles a missing or odd body', () => {
    const results = Array.from({ length: 20 }, (_, i) => raw(i + 1, 'M' + i, '2027-01-10', 100 - i));
    assert.equal(normalizeUpcomingMovies({ results }, today).length, 15);
    assert.deepEqual(normalizeUpcomingMovies(null, today), []);
    assert.deepEqual(normalizeUpcomingMovies({ results: 'x' }, today), []);
  });

  it('drops movies that opened since the list was cached', () => {
    const list = [movie(1, 'Yesterday', '2026-12-18'), movie(2, 'Today', today)];
    assert.deepEqual(freshUpcomingMovies(list, today).map((m) => m.title), ['Today']);
  });
});

describe('sortUpcomingItems', () => {
  const now = new Date('2026-12-19T12:00:00');
  const items = [
    { kind: 'lead' as const, lead: lead('a', 'Show A', '2026-12-25') },
    { kind: 'lead' as const, lead: lead('b', 'Show B', '2027-01-20') },
    { kind: 'lead' as const, lead: lead('c', 'Show C', null) },
    { kind: 'movie' as const, movie: movie(1, 'Movie X', '2026-12-23') },
    { kind: 'movie' as const, movie: movie(2, 'Movie Y', '2027-02-01') },
  ];
  const names = (list: ReturnType<typeof sortUpcomingItems>) =>
    list.map((i) => (i.kind === 'lead' ? i.lead.showTitle : i.movie.title));

  it('sorts movies by release date among TV episodes, soonest first, undated last', () => {
    assert.deepEqual(names(sortUpcomingItems(items, 'date-soonest', now)), ['Movie X', 'Show A', 'Show B', 'Movie Y', 'Show C']);
  });

  it('sorts latest first, with undated still last', () => {
    assert.deepEqual(names(sortUpcomingItems(items, 'date-latest', now)), ['Movie Y', 'Show B', 'Show A', 'Movie X', 'Show C']);
  });

  it('sorts both by title A to Z', () => {
    assert.deepEqual(names(sortUpcomingItems(items, 'title-az', now)), ['Movie X', 'Movie Y', 'Show A', 'Show B', 'Show C']);
  });

  it('puts movies after TV episodes, by date, for platform and confidence sorts', () => {
    assert.deepEqual(names(sortUpcomingItems(items, 'provider-az', now)).slice(-2), ['Movie X', 'Movie Y']);
    assert.deepEqual(names(sortUpcomingItems(items, 'confidence', now)).slice(-2), ['Movie X', 'Movie Y']);
  });

  it('keeps TV-only order the same as before when there are no movies', () => {
    const leads = items.filter((i) => i.kind === 'lead');
    assert.deepEqual(names(sortUpcomingItems(leads, 'date-soonest', now)), ['Show A', 'Show B', 'Show C']);
  });
});

describe('filterUpcomingByType (#371)', () => {
  const now = new Date('2026-12-19T12:00:00');
  const items: UpcomingItem[] = [
    { kind: 'lead', lead: lead('a', 'Show A', '2026-12-25') },
    { kind: 'movie', movie: movie(1, 'Movie X', '2026-12-20') },
    { kind: 'lead', lead: lead('b', 'Show B', '2027-01-05') },
    { kind: 'movie', movie: movie(2, 'Movie Y', '2027-02-01') },
  ];
  const names = (list: UpcomingItem[]) => list.map((i) => (i.kind === 'lead' ? i.lead.showTitle : i.movie.title));

  it('offers All, Shows, and Movies', () => {
    assert.deepEqual(
      UPCOMING_TYPE_FILTERS.map((o) => [o.value, o.label]),
      [
        ['all', 'All'],
        ['tv', 'Shows'],
        ['movie', 'Movies'],
      ]
    );
  });

  it('All keeps episodes and movies in their order', () => {
    assert.deepEqual(names(filterUpcomingByType(items, 'all')), ['Show A', 'Movie X', 'Show B', 'Movie Y']);
  });

  it('Shows keeps only TVmaze episodes', () => {
    assert.deepEqual(names(filterUpcomingByType(items, 'tv')), ['Show A', 'Show B']);
  });

  it('Movies keeps only TMDB movies', () => {
    assert.deepEqual(names(filterUpcomingByType(items, 'movie')), ['Movie X', 'Movie Y']);
  });

  it('works with sorting and gives an empty list when a type has nothing', () => {
    assert.deepEqual(names(sortUpcomingItems(filterUpcomingByType(items, 'movie'), 'date-latest', now)), ['Movie Y', 'Movie X']);
    assert.deepEqual(names(sortUpcomingItems(filterUpcomingByType(items, 'tv'), 'title-az', now)), ['Show A', 'Show B']);
    const showsOnly = items.filter((i) => i.kind === 'lead');
    assert.deepEqual(filterUpcomingByType(showsOnly, 'movie'), []);
    assert.deepEqual(filterUpcomingByType([], 'all'), []);
  });
});
