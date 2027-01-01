import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DAILY_LISTS_ATTRIBUTION, type DailyListsOutput, type UpcomingReleaseLead } from '../src/types/dailyLists';
import {
  computeAvailabilityStatus,
  leadId,
  mergeLead,
  onlyScheduleLeads,
  polishTitle,
  pruneStaleLeads,
  AVAILABLE_NOW_KEEP_DAYS,
  SCHEDULE_SOURCE,
} from './titleUtils';
import { fetchTvMazeScheduleLeads } from './tvmazeClient';

async function run() {
  const now = new Date();
  const feedsPolled: DailyListsOutput['feedsPolled'] = [];
  const candidates: UpcomingReleaseLead[] = [];

  console.log('[daily-lists] Fetching TVmaze web/streaming schedules (global + US, past 7 to next 14 days)…');
  const tvmaze = await fetchTvMazeScheduleLeads(now, 7, 14);
  feedsPolled.push(...tvmaze.feeds);
  const totalRawItems = tvmaze.rawItemCount;
  const tvmazeScheduleLeadCount = tvmaze.leads.length;
  candidates.push(...tvmaze.leads);
  console.log(
    `[daily-lists] TVmaze schedule: ${tvmaze.rawItemCount} raw episodes -> ${tvmazeScheduleLeadCount} mapped leads on tracked platforms`
  );

  const defaultFile = path.join(os.tmpdir(), 'horsepocket-couch-daily-lists', 'upcoming-releases.json');
  const previousFile = path.resolve(process.argv[2] ?? defaultFile);
  const publicOut = path.resolve(process.argv[3] ?? defaultFile);
  const nowIso = now.toISOString();

  // Only TVmaze schedule leads are included. Leads from publisher feeds in older files are dropped here.
  const loaded = loadExistingLeads(previousFile, nowIso);
  const existingLeads = onlyScheduleLeads(loaded);
  console.log(`[daily-lists] Dropped ${loaded.length - existingLeads.length} non-TVmaze leads from the existing file`);

  const incomingMap = new Map<string, UpcomingReleaseLead>();
  for (const lead of candidates) {
    const existing = incomingMap.get(lead.id);
    incomingMap.set(lead.id, existing ? mergeLead(existing, lead, nowIso) : lead);
  }

  const mergedMap = new Map<string, UpcomingReleaseLead>();
  for (const lead of existingLeads) {
    mergedMap.set(lead.id, lead);
  }
  for (const lead of incomingMap.values()) {
    const prev = mergedMap.get(lead.id);
    mergedMap.set(lead.id, prev ? mergeLead(prev, lead, nowIso) : lead);
  }

  // Re-clean titles, re-key after polish, and refresh availability (never drop past dates).
  const rekeyed = new Map<string, UpcomingReleaseLead>();
  for (const lead of mergedMap.values()) {
    const cleanedTitle = polishTitle(lead.showTitle);
    const id = leadId(cleanedTitle, lead.platformId) || lead.id;
    const updated: UpcomingReleaseLead = {
      ...lead,
      id,
      showTitle: cleanedTitle,
      availabilityStatus: computeAvailabilityStatus(lead.parsedDateIso, now),
    };
    const prev = rekeyed.get(id);
    rekeyed.set(id, prev ? mergeLead(prev, updated, nowIso) : updated);
  }

  let allLeads = Array.from(rekeyed.values()).sort((a, b) => b.confidenceScore - a.confidenceScore);

  // Drop schedule leads (including older copies in the file) for shows that are not English or missing a language.
  const rejectedShowIds = new Set(tvmaze.rejectedShowIds);
  allLeads = allLeads.filter(
    (l) => !(l.sourceName === SCHEDULE_SOURCE && l.tvmaze && rejectedShowIds.has(l.tvmaze.showId))
  );

  // If the schedule fetch failed or came back empty, keep its last good items (skip the last-mention expiry).
  const exemptSources = new Set<string>();
  if (tvmaze.rawItemCount === 0 || tvmaze.feeds.every((f) => f.status === 'error')) exemptSources.add(SCHEDULE_SOURCE);

  const beforePrune = allLeads.length;
  allLeads = pruneStaleLeads(allLeads, now, AVAILABLE_NOW_KEEP_DAYS, exemptSources);
  console.log(`[daily-lists] Pruned ${beforePrune - allLeads.length} expired leads (matched leads expire ${AVAILABLE_NOW_KEEP_DAYS} days after release, or after last mention if undated)`);
  allLeads.sort((a, b) => b.confidenceScore - a.confidenceScore);
  const upcomingCount = allLeads.filter((l) => l.availabilityStatus === 'upcoming').length;
  const availableNowCount = allLeads.filter((l) => l.availabilityStatus === 'available-now').length;

  const output: DailyListsOutput = {
    generatedAt: nowIso,
    attribution: DAILY_LISTS_ATTRIBUTION,
    feedsPolled,
    totalRawItems,
    totalLeads: allLeads.length,
    upcomingCount,
    availableNowCount,
    leads: allLeads,
  };

  fs.mkdirSync(path.dirname(publicOut), { recursive: true });
  fs.writeFileSync(publicOut, JSON.stringify(output, null, 2));

  const confirmedCount = allLeads.filter((l) => l.confirmationStatus === 'confirmed').length;

  console.log(
    `[daily-lists] Done. TVmaze schedule leads=${tvmazeScheduleLeadCount} (raw episodes=${tvmaze.rawItemCount}); merged historical total=${allLeads.length} (${upcomingCount} upcoming, ${availableNowCount} available now, ${confirmedCount} confirmed) -> ${publicOut}`
  );
  for (const l of allLeads.slice(0, 12)) {
    console.log(
      `  • [${l.availabilityStatus === 'available-now' ? 'AVAILABLE NOW' : 'UPCOMING'} ${l.confirmationStatus.toUpperCase()} ${l.confidenceScore}] ${l.showTitle} | ${l.platformName} | date=${l.parsedDateIso ?? l.extractedDateText ?? 'none'} (${l.datePrecision}) | src=${l.sourceName}`
    );
  }
}

function loadExistingLeads(filePath: string, nowIso: string): UpcomingReleaseLead[] {
  if (!fs.existsSync(filePath)) return [];
  try {
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8')) as Partial<DailyListsOutput>;
    const leads = Array.isArray(parsed.leads) ? parsed.leads : [];
    return leads.map((lead) => {
      const cleanedTitle = polishTitle(lead.showTitle || '');
      const parsedDateIso = lead.parsedDateIso ?? null;
      return {
        ...lead,
        id: leadId(cleanedTitle, lead.platformId || 'unknown') || lead.id,
        showTitle: cleanedTitle,
        firstSeenAt: lead.firstSeenAt || lead.publishedAt || nowIso,
        lastSeenAt: lead.lastSeenAt || nowIso,
        confirmationStatus: lead.confirmationStatus === 'confirmed' ? 'confirmed' : 'unconfirmed',
        availabilityStatus: computeAvailabilityStatus(parsedDateIso),
        matchedKeywords: lead.matchedKeywords || [],
        confidenceScore: lead.confidenceScore ?? 0,
        datePrecision: lead.datePrecision || 'none',
        extractedDateText: lead.extractedDateText ?? null,
        parsedDateIso,
        rawHeadline: lead.rawHeadline || '',
        sourceName: lead.sourceName || '',
        sourceUrl: lead.sourceUrl || '',
        publishedAt: lead.publishedAt || nowIso,
        platformId: lead.platformId || 'unknown',
        platformName: lead.platformName || 'Multi / Unspecified',
      } as UpcomingReleaseLead;
    });
  } catch (err) {
    console.warn('[daily-lists] Could not read existing leads file:', (err as Error).message);
    return [];
  }
}

run().catch((err) => {
  console.error('[daily-lists] Fatal error:', err);
  process.exit(1);
});
