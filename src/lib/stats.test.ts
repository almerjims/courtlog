import assert from 'node:assert/strict';
import {
  ALJIM_WORKOUT_TEMPLATE,
  BUILTIN_TEMPLATES,
  DEFAULT_TEMPLATE,
  getDrillDescription,
  getLightDaySkipIds,
  getTodayWeeklyPlanDay,
  PRO_FINISHING_TEMPLATE,
  templateSupportsPartnerMode,
  THREE_PT_150_TEMPLATE,
} from '../data/defaultTemplate.ts';
import {
  applySpotTally,
  buildSessionsCSV,
  buildTextSummary,
  computeAllDirectionalSplit,
  computeAllDrillRankings,
  computeCourtZoneStats,
  computeMoodInsights,
  computePersonalRecords,
  computeSessionSummary,
  computeStreaks,
  computeWeeklyVolume,
  detectNewPRs,
  drillDelta,
  formatClock,
  formatDurationShort,
} from './stats.ts';
import {
  DEFAULT_PROFILE_ID,
  createEmptyDraft,
  parseBackupJSON,
  storageKeyFor,
} from './storage.ts';
import {
  GIST_FILE,
  SyncError,
  createPrivateGist,
  fetchGistState,
  mapSyncError,
  mergeInitialProfileStates,
  parseRemoteSyncState,
  reconcileSyncStates,
  resolveSyncConflict,
  serializeSyncState,
  updateGistState,
  type SyncedProfileState,
} from './sync.ts';
import {
  FULL_DYLAN_SEGMENTS,
  TIER4_LIVE_CUES,
  createDefaultHandleTemplate,
  getSuggestedWorkoutKey,
  getTierForMinutes,
  getTierProgress,
  getTotalActiveMinutes,
  migrateLegacyHandleTemplate,
  resolveDrillParams,
} from './handleEngine.ts';

// 1. Built-in routine target totals (200, 150, 70)
const emptyDraft = createEmptyDraft(DEFAULT_TEMPLATE, '2026-12-10');
const emptySummary = computeSessionSummary(emptyDraft, DEFAULT_TEMPLATE);
assert.equal(emptySummary.grandTotal.targetMakes, 200, 'Default routine target must equal 200');
assert.equal(emptySummary.grandTotal.pct, null, 'Empty session pct must be null');
assert.equal(
  computeSessionSummary(createEmptyDraft(THREE_PT_150_TEMPLATE, '2026-12-10'), THREE_PT_150_TEMPLATE)
    .grandTotal.targetMakes,
  150,
  '150-Make 3PT routine target must equal 150',
);
assert.equal(
  computeSessionSummary(createEmptyDraft(PRO_FINISHING_TEMPLATE, '2026-12-10'), PRO_FINISHING_TEMPLATE)
    .grandTotal.targetMakes,
  70,
  'Pro Level Finishing routine target must equal 70 (60 layups + 10 FT)',
);

// 2. Populated session math (Mid-Range, 3PT, Jump Shots = Mid + 3PT, Grand Total)
const s1 = createEmptyDraft(DEFAULT_TEMPLATE, '2026-12-10');
s1.id = 's1';
s1.drills['form-shooting'] = { drillId: 'form-shooting', makes: 25, attempts: 30, targetMakes: 25 };
s1.drills['rw-going-left'] = { drillId: 'rw-going-left', makes: 10, attempts: 15, targetMakes: 10 };
s1.drills['lw-going-right'] = { drillId: 'lw-going-right', makes: 10, attempts: 20, targetMakes: 10 };
s1.drills['3pt-left-corner'] = { drillId: '3pt-left-corner', makes: 10, attempts: 25, targetMakes: 10 };
s1.drills['3pt-right-corner'] = { drillId: '3pt-right-corner', makes: 10, attempts: 20, targetMakes: 10 };
s1.drills['free-throws'] = { drillId: 'free-throws', makes: 5, attempts: 5, targetMakes: 5 };

const sum1 = computeSessionSummary(s1, DEFAULT_TEMPLATE);
assert.equal(sum1.midRange.makes, 20);
assert.equal(sum1.midRange.attempts, 35);
assert.equal(sum1.threePoint.makes, 20);
assert.equal(sum1.threePoint.attempts, 45);
assert.equal(sum1.jumpShots.makes, 40);
assert.equal(sum1.jumpShots.attempts, 80);
assert.equal(sum1.jumpShots.pct, 50);
assert.equal(sum1.grandTotal.makes, 70);
assert.equal(sum1.grandTotal.attempts, 115);

// 3. Delta calculation
const s2 = createEmptyDraft(DEFAULT_TEMPLATE, '2026-12-11');
s2.id = 's2';
s2.drills['rw-going-left'] = { drillId: 'rw-going-left', makes: 10, attempts: 12, targetMakes: 10 };
const d = drillDelta(s2.drills['rw-going-left'], s1.drills['rw-going-left'], false, false);
assert.ok(d !== null && Math.abs(d - (83.3333 - 66.6667)) < 0.01);

// 4. Streaks (consecutive days including yesterday)
const streaks = computeStreaks([s1, s2], '2026-12-12');
assert.equal(streaks.current, 2);
assert.equal(streaks.best, 2);
assert.equal(streaks.totalMakes, 80);

// 5. Directional split & drill rankings
const split = computeAllDirectionalSplit([s1], [DEFAULT_TEMPLATE]);
assert.equal(split.midLeft.makes, 10);
assert.equal(split.midRight.makes, 10);
assert.equal(split.threeLeft.makes, 10);
assert.equal(split.threeRight.makes, 10);

const rankings = computeAllDrillRankings([s1], [DEFAULT_TEMPLATE]);
assert.equal(rankings.hottest[0].drillId, 'free-throws');
assert.equal(rankings.coldest[0].drillId, '3pt-left-corner');

// 6. Backup validation rejects attempts < makes
assert.throws(
  () =>
    parseBackupJSON(
      JSON.stringify({
        version: 1,
        templates: [DEFAULT_TEMPLATE],
        sessions: [
          {
            ...s1,
            drills: {
              'form-shooting': { drillId: 'form-shooting', makes: 10, attempts: 5, targetMakes: 25 },
            },
          },
        ],
      }),
    ),
  /attempts cannot be less than makes/,
);

// 7. Timer formatting checks
assert.equal(formatClock(65), '01:05');
assert.equal(formatClock(3661), '1:01:01');
assert.equal(formatDurationShort(2535), '42m 15s');
assert.equal(formatDurationShort(null), '');

// 10. Personal Records & New PR detection
s1.drills['free-throws'] = { drillId: 'free-throws', makes: 5, attempts: 5, targetMakes: 5, bestStreak: 5 };
const prs = computePersonalRecords([s1], [DEFAULT_TEMPLATE]);
assert.equal(prs.mostMakes?.makes, 70);
assert.equal(prs.bestMakeStreak?.streak, 5);
const s3 = createEmptyDraft(DEFAULT_TEMPLATE, '2026-12-12');
s3.id = 's3';
s3.drills['free-throws'] = { drillId: 'free-throws', makes: 10, attempts: 10, targetMakes: 10, bestStreak: 10 };
s3.drills['form-shooting'] = { drillId: 'form-shooting', makes: 65, attempts: 70, targetMakes: 25 };
const newPRs = detectNewPRs(s3, [s1], [DEFAULT_TEMPLATE]);
assert.ok(newPRs.some((b) => b.includes('Best Accuracy')));
assert.ok(newPRs.some((b) => b.includes('Most Makes')));
assert.ok(newPRs.some((b) => b.includes('Best Streak')));

// 11. On-the-fly skipped drills & extra drills
const customDraft = createEmptyDraft(DEFAULT_TEMPLATE, '2026-12-20');
customDraft.skippedDrillIds = ['form-shooting']; // skips 25 makes
customDraft.extraDrills = [
  { id: 'extra-1', name: 'Deep Logo 3s', targetMakes: 15, category: 'three', direction: 'neutral' },
];
customDraft.drills['extra-1'] = { drillId: 'extra-1', makes: 10, attempts: 20, targetMakes: 15 };
const customSum = computeSessionSummary(customDraft, DEFAULT_TEMPLATE);
assert.equal(customSum.grandTotal.targetMakes, 200 - 25 + 15);
assert.equal(customSum.threePoint.makes, 10);
assert.equal(customSum.threePoint.attempts, 20);

// 12. Weekly volume bucketing (8 Monday-to-Sunday weeks)
const weekly = computeWeeklyVolume([s1, s2], 4, '2026-12-12');
assert.equal(weekly.length, 4);
assert.equal(weekly[weekly.length - 1].makes, 80);
assert.equal(weekly[weekly.length - 1].workouts, 2);

// 13. Mood / Feel vs. Accuracy insights
s1.moodTags = ['Locked In'];
s2.moodTags = ['Tired Legs'];
const moods = computeMoodInsights([s1, s2], [DEFAULT_TEMPLATE]);
assert.equal(moods.length, 2);
assert.equal(moods[0].tag, 'Tired Legs'); // s2 is 10/12 (83.3%) > s1 70/115 (60.9%)
assert.equal(moods[1].tag, 'Locked In');

// 14. Multi-template Court Zone map + Drill Rankings + Directional Split
const s3pt = createEmptyDraft(THREE_PT_150_TEMPLATE, '2026-12-15');
s3pt.id = 's3pt';
const threeSpot = THREE_PT_150_TEMPLATE.blocks[0].drills[0];
s3pt.drills[threeSpot.id] = { drillId: threeSpot.id, makes: 20, attempts: 25, targetMakes: threeSpot.targetMakes };
const zones = computeCourtZoneStats([s1, s3pt], [DEFAULT_TEMPLATE, THREE_PT_150_TEMPLATE]);
assert.equal(zones['3pt-left-corner'].makes, 30); // 10 from 200-Make + 20 from 150-Make 3PT
assert.equal(zones['3pt-right-corner'].makes, 10);
assert.equal(zones.freethrow.makes, 5);
assert.equal(zones.paint.makes, 25);
const allRank = computeAllDrillRankings([s1, s3pt], [DEFAULT_TEMPLATE, THREE_PT_150_TEMPLATE]);
assert.ok(allRank.hottest.length === 3);
const allSplit = computeAllDirectionalSplit([s1, s3pt], [DEFAULT_TEMPLATE, THREE_PT_150_TEMPLATE]);
assert.equal(allSplit.midLeft.makes, 10);
assert.equal(allSplit.threeRight.makes, 10);

// 15. CSV Export formatting (escapes commas, quotes & spreadsheet formula prefixes)
s1.notes = '=SUM(A1), "locked in"';
const csv = buildSessionsCSV([s1], [DEFAULT_TEMPLATE]);
assert.ok(csv.startsWith('Date,Routine,Duration (min),Makes,Attempts,FG%'));
assert.ok(csv.includes('"\'=SUM(A1), ""locked in"""'));

// 16. Backup validation rejects malformed templates, NaN makes, and invalid moodTags
assert.throws(
  () =>
    parseBackupJSON(
      JSON.stringify({
        version: 1,
        templates: [{ id: 'bad', name: 'Bad' }],
        sessions: [],
      }),
    ),
  /missing required fields/,
);
assert.throws(
  () =>
    parseBackupJSON(
      JSON.stringify({
        version: 1,
        templates: [DEFAULT_TEMPLATE],
        sessions: [
          {
            ...s1,
            drills: {
              'form-shooting': { drillId: 'form-shooting', makes: 'abc', attempts: 10, targetMakes: 25 },
            },
          },
        ],
      }),
    ),
  /non-negative number/,
);

// 17. Skipped drills are excluded from streaks & personal record streaks
const skippedSess = createEmptyDraft(DEFAULT_TEMPLATE, '2026-12-21');
skippedSess.id = 'skip1';
skippedSess.drills['free-throws'] = {
  drillId: 'free-throws',
  makes: 10,
  attempts: 10,
  targetMakes: 5,
  bestStreak: 10,
};
skippedSess.skippedDrillIds = ['free-throws'];
assert.equal(computeStreaks([skippedSess], '2026-12-21').totalMakes, 0);
assert.equal(computePersonalRecords([skippedSess], [DEFAULT_TEMPLATE]).bestMakeStreak, null);

// 18. Cross-template text summary evaluates previous session with its own template
const crossText = buildTextSummary(s3pt, THREE_PT_150_TEMPLATE, s1, DEFAULT_TEMPLATE);
assert.ok(crossText.includes('vs prev'), 'Cross-template summary should include vs prev delta');

// 19. Multi-user storage keys preserve exact legacy keys for existing phones & isolate additional users
assert.equal(storageKeyFor('sessions', DEFAULT_PROFILE_ID), 'courtlog_sessions_v1');
assert.equal(storageKeyFor('templates', DEFAULT_PROFILE_ID), 'courtlog_templates_v1');
assert.equal(storageKeyFor('weeklyGoal', DEFAULT_PROFILE_ID), 'courtlog_weekly_goal_v1');
assert.equal(storageKeyFor('sessions', 'user-2'), 'courtlog_u_user-2_sessions_v1');
assert.notEqual(
  storageKeyFor('sessions', DEFAULT_PROFILE_ID),
  storageKeyFor('sessions', 'user-2'),
);

// 20. Private Gist sync serialization, conflict resolution, initial safe merge & error mapping
const baseSync: SyncedProfileState = {
  version: 1,
  updatedAt: '2026-12-20T08:00:00.000Z',
  profileName: 'Player 1',
  templates: [DEFAULT_TEMPLATE],
  sessions: [s1],
  weeklyGoal: 1000,
};
const serialized = serializeSyncState({
  ...baseSync,
  token: 'ghp_secret',
  gistId: 'gist-1',
} as SyncedProfileState & { token: string; gistId: string });
const parsedSync = JSON.parse(serialized);
assert.ok(!('token' in parsedSync), 'Sync payload must never leak GitHub token');
assert.ok(!('gistId' in parsedSync), 'Sync payload must never leak Gist ID');
assert.equal(parseRemoteSyncState(''), null);
assert.equal(parseRemoteSyncState('{}'), null);
assert.equal(parseRemoteSyncState(serialized)?.sessions.length, 1);
assert.throws(() => parseRemoteSyncState('{bad'), /invalid JSON/i);

const newerSync: SyncedProfileState = {
  ...baseSync,
  updatedAt: '2026-12-20T10:00:00.000Z',
  sessions: [s2],
};
assert.equal(resolveSyncConflict(baseSync, newerSync), 'remote');
assert.equal(resolveSyncConflict(newerSync, baseSync), 'local');
assert.equal(resolveSyncConflict(newerSync, { ...newerSync }), 'equal');

// Initial merge preserves existing phone sessions alongside remote sessions
const mergedInit = mergeInitialProfileStates(baseSync, newerSync);
assert.equal(mergedInit.sessions.length, 2, 'Initial link must keep both local phone and remote sessions');
assert.match(mapSyncError(new SyncError('unauth', { status: 401 })).message, /401/);
assert.match(mapSyncError(new SyncError('missing', { status: 404 })).message, /404/);
assert.match(mapSyncError(new SyncError('limit', { status: 429 })).message, /rate limit/i);
assert.equal(mapSyncError(new TypeError('Failed to fetch')).status, 'offline');

// 21. Mocked GitHub Gist API roundtrip (POST, truncated raw_url GET, PATCH)
let lastMethod = '';
let lastBody = '';
const mockFetch = (async (url: string | URL, init?: RequestInit) => {
  lastMethod = init?.method ?? 'GET';
  lastBody = String(init?.body ?? '');
  if (lastMethod === 'POST') {
    return new Response(JSON.stringify({ id: 'gist-777' }), { status: 201 });
  }
  if (lastMethod === 'PATCH') {
    return new Response(JSON.stringify({ id: 'gist-777' }), { status: 200 });
  }
  if (String(url).includes('raw.githubusercontent')) {
    return new Response(serialized, { status: 200 });
  }
  return new Response(
    JSON.stringify({
      files: {
        [GIST_FILE]: {
          truncated: true,
          raw_url: 'https://raw.githubusercontent.com/u/raw/courtlog-state.json',
        },
      },
    }),
    { status: 200 },
  );
}) as unknown as typeof fetch;

const created = await createPrivateGist('tok_abc', baseSync, mockFetch);
assert.equal(created.gistId, 'gist-777');
assert.equal(JSON.parse(lastBody).public, false);
const pulled = await fetchGistState('tok_abc', 'gist-777', mockFetch);
assert.equal(pulled?.sessions[0].id, 's1');
await updateGistState('tok_abc', 'gist-777', newerSync, mockFetch);
assert.equal(lastMethod, 'PATCH');

// 22. End-of-spot tally helper (Hit Goal + Misses)
const tallyStandard = applySpotTally(
  { drillId: 'd1', makes: 0, attempts: 0, targetMakes: 10 },
  3,
  false,
);
assert.equal(tallyStandard.makes, 10);
assert.equal(tallyStandard.attempts, 13);

const tallyPerfect = applySpotTally(
  { drillId: 'd1', makes: 0, attempts: 0, targetMakes: 10 },
  0,
  false,
);
assert.equal(tallyPerfect.makes, 10);
assert.equal(tallyPerfect.attempts, 10);

const tallyMakesOnly = applySpotTally(
  { drillId: 'd1', makes: 2, attempts: null, targetMakes: 10 },
  4,
  true,
);
assert.equal(tallyMakesOnly.makes, 10);
assert.equal(tallyMakesOnly.attempts, null);

const tallyClamped = applySpotTally(
  { drillId: 'd1', makes: 0, attempts: 0, targetMakes: 10 },
  -5,
  false,
);
assert.equal(tallyClamped.attempts, 10);

// 23. Handle Sprint time-based progression engine & Auto vs Override resolution
assert.equal(getTierForMinutes(0).level, 1);
assert.equal(getTierForMinutes(124).level, 1);
assert.equal(getTierForMinutes(125).level, 2);
assert.equal(getTierForMinutes(249).level, 2);
assert.equal(getTierForMinutes(250).level, 3);
assert.equal(getTierForMinutes(374).level, 3);
assert.equal(getTierForMinutes(375).level, 4);
assert.equal(getTierForMinutes(999).level, 4);

const prog142 = getTierProgress(142);
assert.equal(prog142.tier.level, 2);
assert.equal(prog142.minutesRemaining, 108);
assert.equal(getTierProgress(400).nextTier, null);

assert.equal(getSuggestedWorkoutKey([]), 'A');
assert.equal(
  getSuggestedWorkoutKey([
    { id: 'h1', date: '2026-12-20', workoutKey: 'A', durationSeconds: 600, tierLevel: 1, completedBlocks: 2, createdAt: 100 },
  ]),
  'B',
);
assert.equal(
  getTotalActiveMinutes([
    { id: 'h1', date: '2026-12-20', workoutKey: 'A', durationSeconds: 900, tierLevel: 1, completedBlocks: 4, createdAt: 100 },
    { id: 'h2', date: '2026-12-21', workoutKey: 'B', durationSeconds: 300, tierLevel: 1, completedBlocks: 1, createdAt: 200 },
  ]),
  20,
);

const defHandle = createDefaultHandleTemplate();
assert.equal(defHandle.A.length, 4);
assert.equal(defHandle.B.length, 4);

const t1Block1 = resolveDrillParams(defHandle.A[0].drills[0], 1, getTierForMinutes(0));
assert.equal(t1Block1.workSeconds, 45);
assert.equal(t1Block1.restSeconds, 15);
const t4Block1 = resolveDrillParams(defHandle.A[0].drills[0], 1, getTierForMinutes(400));
assert.equal(t4Block1.workSeconds, 60);
assert.equal(t4Block1.restSeconds, 0);
const customOverride = resolveDrillParams(
  { ...defHandle.A[0].drills[0], workSeconds: 30, restSeconds: 20 },
  1,
  getTierForMinutes(400),
);
assert.equal(customOverride.workSeconds, 30);
assert.equal(customOverride.restSeconds, 20);
const t1Attacks = resolveDrillParams(defHandle.A[3].drills[1], 4, getTierForMinutes(0));
assert.equal(t1Attacks.displayName, 'Hesitation → Burst to Rim');
assert.equal(t1Attacks.startingSpot, 'Wings (3-pt line)');
assert.equal(t1Attacks.targetReps, 20);
const t2Attacks = resolveDrillParams(defHandle.A[3].drills[1], 4, getTierForMinutes(125));
assert.equal(t2Attacks.displayName, 'Inside-Out → Tight Cross → Jump Stop');
assert.equal(t2Attacks.startingSpot, 'Top of the key');
assert.equal(t2Attacks.targetReps, 24);
const t3Attacks = resolveDrillParams(defHandle.A[3].drills[1], 4, getTierForMinutes(250));
assert.equal(t3Attacks.displayName, 'Retreat → Change-of-Pace Attack');
assert.equal(t3Attacks.startingSpot, 'Wings & Top');
assert.equal(t3Attacks.targetReps, 28);
const t4Attacks = resolveDrillParams(defHandle.A[3].drills[1], 4, getTierForMinutes(400));
assert.equal(t4Attacks.randomCues, true);
assert.equal(t4Attacks.targetReps, 30);
assert.equal(TIER4_LIVE_CUES.length, 3);
assert.equal(FULL_DYLAN_SEGMENTS.length, 3);
const migrated = migrateLegacyHandleTemplate({
  ...defHandle,
  A: defHandle.A.map((b) =>
    b.blockNumber === 4 ? { ...b, title: 'Brakes & Ant-Man Live Attacks' } : b,
  ),
});
assert.equal(migrated.A[3].title, 'Brakes & Dylan Harper Live Attacks');

// Handle Sprint dates count toward unified Home day streak
const combinedStreak = computeStreaks([s1, s2], '2026-12-12', ['2026-12-12']);
assert.equal(combinedStreak.current, 3);
assert.equal(combinedStreak.best, 3);

// Handle Sprint multi-user storage keys & Gist sync merge
assert.equal(storageKeyFor('handleSessions', DEFAULT_PROFILE_ID), 'courtlog_handle_sessions_v1');
assert.equal(storageKeyFor('handleSessions', 'user-2'), 'courtlog_u_user-2_handleSessions_v1');
const syncWithHandle = serializeSyncState({
  ...baseSync,
  handleSessions: [
    { id: 'hs-1', date: '2026-12-24', workoutKey: 'A', durationSeconds: 1500, tierLevel: 1, completedBlocks: 4, manual: true, createdAt: 1 },
  ],
  handleTemplate: defHandle,
});
const parsedHandleSync = parseRemoteSyncState(syncWithHandle);
assert.equal(parsedHandleSync?.handleSessions?.length, 1);
assert.equal(parsedHandleSync?.handleTemplate?.A.length, 4);
const mergedHandleSync = mergeInitialProfileStates(
  {
    ...baseSync,
    handleSessions: [
      { id: 'hs-local', date: '2026-12-23', workoutKey: 'B', durationSeconds: 1200, tierLevel: 1, completedBlocks: 4, createdAt: 1 },
    ],
  },
  parsedHandleSync!,
);
assert.equal(mergedHandleSync.handleSessions?.length, 2);

// Every built-in drill has a plain-English guide & custom descriptions override it
for (const tpl of BUILTIN_TEMPLATES) {
  for (const block of tpl.blocks) {
    for (const drill of block.drills) {
      const guide = getDrillDescription(drill);
      assert.ok(guide && guide.length >= 20, `Missing guide for built-in drill ${drill.id}`);
    }
  }
}
assert.equal(
  getDrillDescription({
    id: 'copy-999',
    name: 'Retreat Between-the-Legs: Right Hand First',
  })?.includes('retreat dribble'),
  true,
  'Duplicated built-in drills should resolve their guide by name',
);
assert.equal(
  getDrillDescription({
    id: 'form-shooting',
    name: 'Form Shooting',
    description: 'Custom coach note',
  }),
  'Custom coach note',
);

// Aljim Workout: target makes, Solo vs With Brother guides, Light Day skips, and 7-day weekly plan
assert.equal(
  computeSessionSummary(
    createEmptyDraft(ALJIM_WORKOUT_TEMPLATE, '2026-12-10'),
    ALJIM_WORKOUT_TEMPLATE,
  ).grandTotal.targetMakes,
  305,
  'Aljim Workout full target must equal 305 makes',
);
assert.equal(templateSupportsPartnerMode(ALJIM_WORKOUT_TEMPLATE), true);
assert.equal(templateSupportsPartnerMode(DEFAULT_TEMPLATE), false);
assert.equal(ALJIM_WORKOUT_TEMPLATE.weeklyPlan?.length, 7, 'Weekly plan must cover all 7 days');
assert.equal(getTodayWeeklyPlanDay(ALJIM_WORKOUT_TEMPLATE, '2027-01-04')?.shortDay, 'Mon');
assert.equal(getTodayWeeklyPlanDay(ALJIM_WORKOUT_TEMPLATE, '2027-01-03')?.shortDay, 'Sun');

for (const block of ALJIM_WORKOUT_TEMPLATE.blocks) {
  for (const drill of block.drills) {
    const soloGuide = getDrillDescription(drill, 'solo');
    const brotherGuide = getDrillDescription(drill, 'partner');
    assert.ok(soloGuide && soloGuide.length >= 20, `Missing solo guide for ${drill.id}`);
    assert.ok(brotherGuide && brotherGuide.length >= 20, `Missing partner guide for ${drill.id}`);
    assert.notEqual(
      soloGuide,
      brotherGuide,
      `Solo and With Brother guides should differ for ${drill.id}`,
    );
  }
}

const aljimLightSkipIds = getLightDaySkipIds(ALJIM_WORKOUT_TEMPLATE);
assert.equal(aljimLightSkipIds.length, 12, 'Light Day should skip 12 high-impact drills');
const aljimLightDraft = createEmptyDraft(ALJIM_WORKOUT_TEMPLATE, '2027-01-05', {
  partnerMode: 'partner',
  skippedDrillIds: aljimLightSkipIds,
});
assert.equal(aljimLightDraft.partnerMode, 'partner');
assert.equal(
  computeSessionSummary(aljimLightDraft, ALJIM_WORKOUT_TEMPLATE).grandTotal.targetMakes,
  185,
  'Aljim Workout Light Day target must equal 185 makes',
);
const aljimSummaryText = buildTextSummary(aljimLightDraft, ALJIM_WORKOUT_TEMPLATE, null);
assert.ok(
  aljimSummaryText.includes('With Brother'),
  'Text summary should include With Brother mode label',
);
assert.throws(
  () =>
    parseBackupJSON(
      JSON.stringify({
        version: 1,
        templates: [ALJIM_WORKOUT_TEMPLATE],
        sessions: [{ ...aljimLightDraft, partnerMode: 'invalid' }],
      }),
    ),
  /invalid partnerMode/,
);

// Phase 1 regression checks: future-dated streak safety, mixed PR streaks, 2-device offline merge, malformed backups & custom handleTemplates
const futureSession = createEmptyDraft(DEFAULT_TEMPLATE, '2026-12-20');
futureSession.id = 'future-1';
const todaySess = createEmptyDraft(DEFAULT_TEMPLATE, '2026-12-12');
todaySess.id = 'today-1';
const yesterdaySess = createEmptyDraft(DEFAULT_TEMPLATE, '2026-12-11');
yesterdaySess.id = 'yest-1';
assert.equal(
  computeStreaks([yesterdaySess, todaySess, futureSession], '2026-12-12').current,
  2,
  'Future-dated session must not wipe active current streak to 0',
);
const mixedPRs = computePersonalRecords([todaySess], [DEFAULT_TEMPLATE], ['2026-12-11', '2026-12-10']);
assert.equal(mixedPRs.longestDayStreak, 3, 'Personal records longest streak must include Handle Drills dates');

// 2-device offline conflict reconciliation merges both devices instead of wiping one
const offlineLocal = {
  version: 1 as const,
  updatedAt: '2026-12-12T08:00:00.000Z',
  templates: [DEFAULT_TEMPLATE],
  sessions: [todaySess],
  weeklyGoal: 1000,
};
const offlineRemote = {
  version: 1 as const,
  updatedAt: '2026-12-12T09:00:00.000Z',
  templates: [DEFAULT_TEMPLATE],
  sessions: [yesterdaySess],
  weeklyGoal: 1000,
};
const rec = reconcileSyncStates(offlineLocal, offlineRemote, '2026-12-12T07:00:00.000Z');
assert.equal(rec.action, 'merged');
assert.equal(rec.state?.sessions.length, 2, 'Both offline workouts must survive 2-device merge');

// Malformed backup payloads rejected safely
assert.throws(
  () =>
    parseBackupJSON(
      JSON.stringify({
        version: 1,
        templates: [DEFAULT_TEMPLATE],
        sessions: [{ ...todaySess, date: 'not-a-date' }],
      }),
    ),
  /YYYY-MM-DD/,
);
assert.throws(
  () =>
    parseBackupJSON(
      JSON.stringify({
        version: 1,
        templates: [DEFAULT_TEMPLATE],
        sessions: [{ ...todaySess, skippedDrillIds: 'bad' }],
      }),
    ),
  /skippedDrillIds/,
);
const badHandleFiltered = parseBackupJSON(
  JSON.stringify({
    version: 1,
    templates: [DEFAULT_TEMPLATE],
    sessions: [],
    handleSessions: [
      { id: 'bad-1', date: '2026-12-12', workoutKey: 'Z', durationSeconds: NaN, tierLevel: 1, completedBlocks: 1, createdAt: 1 },
    ],
  }),
);
assert.equal(badHandleFiltered.handleSessions?.length, 0, 'Malformed handle sessions must be filtered out');

console.log('All CourtLog stats, storage, multi-user, sync & Handle Sprint self-checks passed.');
