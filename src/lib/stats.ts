import type {
  DrillLog,
  StatLine,
  TemplateDrill,
  WorkoutSession,
  WorkoutTemplate,
} from '../types.ts';

export function todayISO(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function calcPct(makes: number, attempts: number | null): number | null {
  if (attempts === null || attempts <= 0) return null;
  return (makes / attempts) * 100;
}

export function formatPct(pct: number | null, decimals = 1): string {
  return pct === null ? '—' : `${pct.toFixed(decimals)}%`;
}

export function formatDelta(delta: number | null): string {
  if (delta === null) return '';
  const sign = delta > 0 ? '+' : '';
  return `${sign}${delta.toFixed(1)}%`;
}

export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatDurationShort(totalSeconds: number | null | undefined): string {
  if (!totalSeconds || totalSeconds <= 0) return '';
  const s = Math.floor(totalSeconds);
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) return `${hrs}h ${mins}m`;
  if (mins > 0) return `${mins}m ${secs}s`;
  return `${secs}s`;
}

export function formatTimeOfDay(ms: number | null | undefined): string {
  if (!ms) return '';
  return new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

export function flattenDrills(template: WorkoutTemplate): TemplateDrill[] {
  return template.blocks.flatMap((b) => b.drills);
}

export function sumLogs(
  drills: TemplateDrill[],
  logs: Record<string, DrillLog>,
  makesOnly: boolean,
): StatLine {
  let makes = 0;
  let attempts = 0;
  let targetMakes = 0;
  let hasTrackedAttempts = false;

  for (const drill of drills) {
    const log = logs[drill.id];
    targetMakes += log?.targetMakes ?? drill.targetMakes;
    if (!log) continue;
    makes += log.makes;
    if (!makesOnly && log.attempts !== null && log.attempts > 0) {
      attempts += log.attempts;
      hasTrackedAttempts = true;
    }
  }

  return {
    makes,
    attempts,
    targetMakes,
    pct: hasTrackedAttempts ? calcPct(makes, attempts) : null,
  };
}

export interface SessionSummary {
  byBlock: Record<string, StatLine>;
  midRange: StatLine;
  threePoint: StatLine;
  jumpShots: StatLine; // Mid-Range + 3PT
  freeThrows: StatLine;
  warmup: StatLine;
  grandTotal: StatLine;
}

export function computeSessionSummary(
  session: Pick<WorkoutSession, 'drills' | 'makesOnly' | 'skippedDrillIds' | 'extraDrills'>,
  template: WorkoutTemplate,
): SessionSummary {
  const skipped = new Set(session.skippedDrillIds ?? []);
  const extras = (session.extraDrills ?? []).filter((d) => !skipped.has(d.id));
  const templateDrills = flattenDrills(template).filter((d) => !skipped.has(d.id));
  const allDrills = [...templateDrills, ...extras];
  const byBlock: Record<string, StatLine> = {};

  for (const block of template.blocks) {
    const activeBlockDrills = block.drills.filter((d) => !skipped.has(d.id));
    byBlock[block.id] = sumLogs(activeBlockDrills, session.drills, session.makesOnly);
  }
  if (extras.length > 0) {
    byBlock['extra-drills'] = sumLogs(extras, session.drills, session.makesOnly);
  }

  const midDrills = allDrills.filter((d) => d.category === 'midrange');
  const threeDrills = allDrills.filter((d) => d.category === 'three');
  const ftDrills = allDrills.filter((d) => d.category === 'freethrow');
  const warmupDrills = allDrills.filter((d) => d.category === 'warmup');

  return {
    byBlock,
    midRange: sumLogs(midDrills, session.drills, session.makesOnly),
    threePoint: sumLogs(threeDrills, session.drills, session.makesOnly),
    jumpShots: sumLogs([...midDrills, ...threeDrills], session.drills, session.makesOnly),
    freeThrows: sumLogs(ftDrills, session.drills, session.makesOnly),
    warmup: sumLogs(warmupDrills, session.drills, session.makesOnly),
    grandTotal: sumLogs(allDrills, session.drills, session.makesOnly),
  };
}

/** Find the most recent completed session strictly before the given date (or before a session's date/time). */
export function findPreviousSession(
  sessions: WorkoutSession[],
  currentDate: string,
  excludeId?: string,
): WorkoutSession | null {
  const candidates = sessions
    .filter((s) => s.id !== excludeId && s.date <= currentDate)
    .sort((a, b) => (a.date === b.date ? b.createdAt - a.createdAt : b.date.localeCompare(a.date)));
  // Prefer strictly earlier date; fall back to earlier same-day session if backfilling multiple
  return candidates.find((s) => s.date < currentDate) ?? candidates[0] ?? null;
}

export function drillDelta(
  current: DrillLog | undefined,
  previous: DrillLog | undefined,
  currentMakesOnly: boolean,
  previousMakesOnly: boolean,
): number | null {
  if (!current || !previous || currentMakesOnly || previousMakesOnly) return null;
  const curPct = calcPct(current.makes, current.attempts);
  const prevPct = calcPct(previous.makes, previous.attempts);
  if (curPct === null || prevPct === null) return null;
  return curPct - prevPct;
}

/** Compute consecutive day streak ending today or yesterday, plus best streak. */
export function computeStreaks(sessions: WorkoutSession[], refDate = todayISO()): {
  current: number;
  best: number;
  weeklyMakes: number;
  totalMakes: number;
} {
  const uniqueDates = Array.from(new Set(sessions.map((s) => s.date))).sort();

  const totalMakes = sessions.reduce(
    (sum, s) => sum + Object.values(s.drills).reduce((ds, l) => ds + l.makes, 0),
    0,
  );

  const refMs = Date.parse(`${refDate}T00:00:00Z`);
  const sevenDaysAgoMs = refMs - 6 * 86_400_000;
  const weeklyMakes = sessions.reduce((sum, s) => {
    const ms = Date.parse(`${s.date}T00:00:00Z`);
    if (ms >= sevenDaysAgoMs && ms <= refMs) {
      return sum + Object.values(s.drills).reduce((ds, l) => ds + l.makes, 0);
    }
    return sum;
  }, 0);

  if (uniqueDates.length === 0) {
    return { current: 0, best: 0, weeklyMakes, totalMakes };
  }

  let best = 1;
  let run = 1;
  for (let i = 1; i < uniqueDates.length; i++) {
    const prev = Date.parse(`${uniqueDates[i - 1]}T00:00:00Z`);
    const cur = Date.parse(`${uniqueDates[i]}T00:00:00Z`);
    if (cur - prev === 86_400_000) {
      run += 1;
      if (run > best) best = run;
    } else {
      run = 1;
    }
  }

  const lastDate = uniqueDates[uniqueDates.length - 1];
  const diffFromRef = refMs - Date.parse(`${lastDate}T00:00:00Z`);
  let current = 0;
  if (diffFromRef === 0 || diffFromRef === 86_400_000) {
    current = 1;
    for (let i = uniqueDates.length - 2; i >= 0; i--) {
      const next = Date.parse(`${uniqueDates[i + 1]}T00:00:00Z`);
      const prev = Date.parse(`${uniqueDates[i]}T00:00:00Z`);
      if (next - prev === 86_400_000) current += 1;
      else break;
    }
  }

  return { current, best, weeklyMakes, totalMakes };
}

export interface RankedDrillStat {
  drillId: string;
  name: string;
  category: TemplateDrill['category'];
  makes: number;
  attempts: number;
  pct: number;
}

export function computeDrillRankings(
  sessions: WorkoutSession[],
  template: WorkoutTemplate,
): { hottest: RankedDrillStat[]; coldest: RankedDrillStat[] } {
  const drills = flattenDrills(template);
  const agg = new Map<string, { makes: number; attempts: number }>();

  for (const s of sessions) {
    if (s.makesOnly) continue;
    for (const [id, log] of Object.entries(s.drills)) {
      if (log.attempts === null || log.attempts <= 0) continue;
      const cur = agg.get(id) ?? { makes: 0, attempts: 0 };
      cur.makes += log.makes;
      cur.attempts += log.attempts;
      agg.set(id, cur);
    }
  }

  const ranked: RankedDrillStat[] = [];
  for (const d of drills) {
    const row = agg.get(d.id);
    if (!row || row.attempts <= 0) continue;
    ranked.push({
      drillId: d.id,
      name: d.name,
      category: d.category,
      makes: row.makes,
      attempts: row.attempts,
      pct: (row.makes / row.attempts) * 100,
    });
  }

  const sortedDesc = [...ranked].sort((a, b) => b.pct - a.pct);
  const hottest = sortedDesc.slice(0, 3);
  const coldest = [...ranked].sort((a, b) => a.pct - b.pct).slice(0, 3);
  return { hottest, coldest };
}

export interface DirectionalSplit {
  midLeft: StatLine;
  midRight: StatLine;
  threeLeft: StatLine;
  threeRight: StatLine;
  overallLeft: StatLine;
  overallRight: StatLine;
}

export function computeDirectionalSplit(
  sessions: WorkoutSession[],
  template: WorkoutTemplate,
): DirectionalSplit {
  const drills = flattenDrills(template);
  const tally = (
    catFilter: (d: TemplateDrill) => boolean,
    dir: 'left' | 'right',
  ): StatLine => {
    const matching = new Set(
      drills.filter((d) => d.direction === dir && catFilter(d)).map((d) => d.id),
    );
    let makes = 0;
    let attempts = 0;
    for (const s of sessions) {
      if (s.makesOnly) continue;
      for (const [id, log] of Object.entries(s.drills)) {
        if (!matching.has(id) || log.attempts === null || log.attempts <= 0) continue;
        makes += log.makes;
        attempts += log.attempts;
      }
    }
    return { makes, attempts, targetMakes: 0, pct: calcPct(makes, attempts) };
  };

  return {
    midLeft: tally((d) => d.category === 'midrange', 'left'),
    midRight: tally((d) => d.category === 'midrange', 'right'),
    threeLeft: tally((d) => d.category === 'three', 'left'),
    threeRight: tally((d) => d.category === 'three', 'right'),
    overallLeft: tally((d) => d.category === 'midrange' || d.category === 'three', 'left'),
    overallRight: tally((d) => d.category === 'midrange' || d.category === 'three', 'right'),
  };
}

export function buildTextSummary(
  session: WorkoutSession,
  template: WorkoutTemplate,
  previous: WorkoutSession | null,
): string {
  const summary = computeSessionSummary(session, template);
  const prevSummary = previous ? computeSessionSummary(previous, template) : null;
  const lines: string[] = [];

  const grandDelta =
    summary.grandTotal.pct !== null && prevSummary?.grandTotal.pct != null
      ? ` (${formatDelta(summary.grandTotal.pct - prevSummary.grandTotal.pct)} vs prev)`
      : '';

  lines.push(`CourtLog — ${session.date} (${session.templateName})`);
  lines.push(
    `Grand Total: ${summary.grandTotal.makes}${
      session.makesOnly ? ' makes' : `/${summary.grandTotal.attempts} (${formatPct(summary.grandTotal.pct)})${grandDelta}`
    }`,
  );
  lines.push(
    `Jump Shots: ${summary.jumpShots.makes}${
      session.makesOnly ? '' : `/${summary.jumpShots.attempts} (${formatPct(summary.jumpShots.pct)})`
    } | Mid: ${formatPct(summary.midRange.pct)} | 3PT: ${formatPct(summary.threePoint.pct)}`,
  );

  if (session.durationSeconds && session.durationSeconds > 0) {
    const windowStr =
      session.startedAt && session.endedAt
        ? ` (${formatTimeOfDay(session.startedAt)} – ${formatTimeOfDay(session.endedAt)})`
        : '';
    lines.push(`Duration: ${formatDurationShort(session.durationSeconds)}${windowStr}`);
  }

  if (session.moodTags.length > 0) {
    lines.push(`Feel: ${session.moodTags.join(', ')}`);
  }

  lines.push('');
  const skipped = new Set(session.skippedDrillIds ?? []);
  const allBlocks = [
    ...template.blocks,
    ...((session.extraDrills?.length ?? 0) > 0
      ? [{ id: 'extra-drills', name: 'Bonus Drills', drills: session.extraDrills ?? [] }]
      : []),
  ];

  for (const block of allBlocks) {
    const activeDrills = block.drills.filter((d) => !skipped.has(d.id));
    if (activeDrills.length === 0) continue;
    const bStat = summary.byBlock[block.id];
    if (!bStat) continue;
    lines.push(
      `[${block.name}] ${bStat.makes}${
        session.makesOnly ? '' : `/${bStat.attempts} (${formatPct(bStat.pct)})`
      }`,
    );
    for (const drill of activeDrills) {
      const log = session.drills[drill.id];
      if (!log || (log.makes === 0 && !log.attempts)) continue;
      const pct = session.makesOnly ? '' : ` (${formatPct(calcPct(log.makes, log.attempts))})`;
      const d = drillDelta(log, previous?.drills[drill.id], session.makesOnly, previous?.makesOnly ?? true);
      const dStr = d !== null ? ` [${formatDelta(d)}]` : '';
      const streakStr = log.bestStreak && log.bestStreak > 0 ? ` (${log.bestStreak} in a row)` : '';
      lines.push(
        `  - ${drill.name}: ${log.makes}${session.makesOnly ? '' : `/${log.attempts ?? 0}`}${pct}${dStr}${streakStr}`,
      );
    }
  }

  if (session.notes.trim()) {
    lines.push('');
    lines.push(`Notes: ${session.notes.trim()}`);
  }

  return lines.join('\n');
}

export interface PersonalRecords {
  bestAccuracy: { pct: number; makes: number; attempts: number; date: string } | null;
  bestThreePct: { pct: number; makes: number; attempts: number; date: string } | null;
  mostMakes: { makes: number; date: string; templateName: string } | null;
  bestMakeStreak: { streak: number; date: string } | null;
  fastestGoal: { durationSeconds: number; date: string; templateName: string } | null;
  longestDayStreak: number;
}

export function computePersonalRecords(
  sessions: WorkoutSession[],
  templates: WorkoutTemplate[],
): PersonalRecords {
  let bestAccuracy: PersonalRecords['bestAccuracy'] = null;
  let bestThreePct: PersonalRecords['bestThreePct'] = null;
  let mostMakes: PersonalRecords['mostMakes'] = null;
  let bestMakeStreak: PersonalRecords['bestMakeStreak'] = null;
  let fastestGoal: PersonalRecords['fastestGoal'] = null;

  for (const s of sessions) {
    const tpl = templates.find((t) => t.id === s.templateId) ?? templates[0];
    if (!tpl) continue;
    const sum = computeSessionSummary(s, tpl);

    if (!s.makesOnly && sum.grandTotal.attempts >= 10 && sum.grandTotal.pct !== null) {
      if (!bestAccuracy || sum.grandTotal.pct > bestAccuracy.pct) {
        bestAccuracy = {
          pct: sum.grandTotal.pct,
          makes: sum.grandTotal.makes,
          attempts: sum.grandTotal.attempts,
          date: s.date,
        };
      }
    }

    if (!s.makesOnly && sum.threePoint.attempts >= 10 && sum.threePoint.pct !== null) {
      if (!bestThreePct || sum.threePoint.pct > bestThreePct.pct) {
        bestThreePct = {
          pct: sum.threePoint.pct,
          makes: sum.threePoint.makes,
          attempts: sum.threePoint.attempts,
          date: s.date,
        };
      }
    }

    if (sum.grandTotal.makes > 0 && (!mostMakes || sum.grandTotal.makes > mostMakes.makes)) {
      mostMakes = {
        makes: sum.grandTotal.makes,
        date: s.date,
        templateName: s.templateName,
      };
    }

    for (const log of Object.values(s.drills)) {
      if (log.bestStreak && log.bestStreak > 0) {
        if (!bestMakeStreak || log.bestStreak > bestMakeStreak.streak) {
          bestMakeStreak = { streak: log.bestStreak, date: s.date };
        }
      }
    }

    if (
      s.durationSeconds &&
      s.durationSeconds > 0 &&
      sum.grandTotal.targetMakes > 0 &&
      sum.grandTotal.makes >= sum.grandTotal.targetMakes
    ) {
      if (!fastestGoal || s.durationSeconds < fastestGoal.durationSeconds) {
        fastestGoal = {
          durationSeconds: s.durationSeconds,
          date: s.date,
          templateName: s.templateName,
        };
      }
    }
  }

  return {
    bestAccuracy,
    bestThreePct,
    mostMakes,
    bestMakeStreak,
    fastestGoal,
    longestDayStreak: computeStreaks(sessions).best,
  };
}

export function detectNewPRs(
  candidate: WorkoutSession,
  existingSessions: WorkoutSession[],
  templates: WorkoutTemplate[],
): string[] {
  if (existingSessions.length === 0) return [];
  const prev = computePersonalRecords(existingSessions, templates);
  const tpl = templates.find((t) => t.id === candidate.templateId) ?? templates[0];
  if (!tpl) return [];
  const sum = computeSessionSummary(candidate, tpl);
  const badges: string[] = [];

  if (
    !candidate.makesOnly &&
    sum.grandTotal.attempts >= 10 &&
    sum.grandTotal.pct !== null &&
    (!prev.bestAccuracy || sum.grandTotal.pct > prev.bestAccuracy.pct)
  ) {
    badges.push(`Best Accuracy (${sum.grandTotal.pct.toFixed(1)}%)`);
  }

  if (
    !candidate.makesOnly &&
    sum.threePoint.attempts >= 10 &&
    sum.threePoint.pct !== null &&
    (!prev.bestThreePct || sum.threePoint.pct > prev.bestThreePct.pct)
  ) {
    badges.push(`Best 3PT (${sum.threePoint.pct.toFixed(1)}%)`);
  }

  if (prev.mostMakes && sum.grandTotal.makes > prev.mostMakes.makes) {
    badges.push(`Most Makes (${sum.grandTotal.makes})`);
  }

  const maxStreak = Math.max(0, ...Object.values(candidate.drills).map((d) => d.bestStreak ?? 0));
  if (maxStreak > 0 && (!prev.bestMakeStreak || maxStreak > prev.bestMakeStreak.streak)) {
    badges.push(`Best Streak (${maxStreak} in a row)`);
  }

  if (
    candidate.durationSeconds &&
    candidate.durationSeconds > 0 &&
    sum.grandTotal.makes >= sum.grandTotal.targetMakes &&
    prev.fastestGoal &&
    candidate.durationSeconds < prev.fastestGoal.durationSeconds
  ) {
    badges.push(`Fastest Routine (${formatDurationShort(candidate.durationSeconds)})`);
  }

  return badges;
}

export interface WeeklyVolumePoint {
  weekLabel: string;
  weekStart: string;
  makes: number;
  attempts: number;
  workouts: number;
  pct: number | null;
}

/** Aggregate makes, attempts, and workout counts across the last N Monday-to-Sunday weeks. */
export function computeWeeklyVolume(
  sessions: WorkoutSession[],
  weeks = 8,
  refDate = todayISO(),
): WeeklyVolumePoint[] {
  const ref = new Date(`${refDate}T00:00:00Z`);
  // Shift to Monday of the current week (ISO week starts Monday = 1, Sunday = 0 -> -6)
  const day = ref.getUTCDay();
  const mondayOffset = day === 0 ? -6 : 1 - day;
  const currentMondayMs = ref.getTime() + mondayOffset * 86_400_000;

  const buckets: {
    startMs: number;
    endMs: number;
    weekStart: string;
    weekLabel: string;
    makes: number;
    attempts: number;
    workouts: number;
  }[] = [];

  for (let i = weeks - 1; i >= 0; i--) {
    const startMs = currentMondayMs - i * 7 * 86_400_000;
    const endMs = startMs + 6 * 86_400_000;
    const d = new Date(startMs);
    const weekStart = d.toISOString().slice(0, 10);
    const weekLabel = `${d.getUTCMonth() + 1}/${d.getUTCDate()}`;
    buckets.push({ startMs, endMs, weekStart, weekLabel, makes: 0, attempts: 0, workouts: 0 });
  }

  for (const s of sessions) {
    const ms = Date.parse(`${s.date}T00:00:00Z`);
    if (Number.isNaN(ms)) continue;
    for (const b of buckets) {
      if (ms >= b.startMs && ms <= b.endMs) {
        const skipped = new Set(s.skippedDrillIds ?? []);
        let makes = 0;
        let attempts = 0;
        for (const [id, log] of Object.entries(s.drills)) {
          if (skipped.has(id)) continue;
          makes += log.makes;
          if (!s.makesOnly && log.attempts !== null) attempts += log.attempts;
        }
        b.makes += makes;
        b.attempts += attempts;
        b.workouts += 1;
        break;
      }
    }
  }

  return buckets.map((b) => ({
    weekLabel: b.weekLabel,
    weekStart: b.weekStart,
    makes: b.makes,
    attempts: b.attempts,
    workouts: b.workouts,
    pct: calcPct(b.makes, b.attempts),
  }));
}

export interface MoodInsight {
  tag: string;
  workouts: number;
  makes: number;
  attempts: number;
  pct: number | null;
}

/** Correlate mood/feel tags with actual shooting accuracy across sessions. */
export function computeMoodInsights(
  sessions: WorkoutSession[],
  templates: WorkoutTemplate[],
): MoodInsight[] {
  const agg = new Map<string, { workouts: number; makes: number; attempts: number }>();

  for (const s of sessions) {
    if (s.moodTags.length === 0) continue;
    const tpl = templates.find((t) => t.id === s.templateId) ?? templates[0];
    if (!tpl) continue;
    const sum = computeSessionSummary(s, tpl);
    for (const tag of s.moodTags) {
      const cur = agg.get(tag) ?? { workouts: 0, makes: 0, attempts: 0 };
      cur.workouts += 1;
      cur.makes += sum.grandTotal.makes;
      if (!s.makesOnly) cur.attempts += sum.grandTotal.attempts;
      agg.set(tag, cur);
    }
  }

  return Array.from(agg.entries())
    .map(([tag, row]) => ({
      tag,
      workouts: row.workouts,
      makes: row.makes,
      attempts: row.attempts,
      pct: calcPct(row.makes, row.attempts),
    }))
    .sort((a, b) => (b.pct ?? -1) - (a.pct ?? -1));
}

export type CourtZoneKey =
  | '3pt-left-corner'
  | '3pt-left-wing'
  | '3pt-top-of-key'
  | '3pt-right-wing'
  | '3pt-right-corner';

function classifyThreePointZone(drill: TemplateDrill): CourtZoneKey | null {
  if (drill.category !== 'three') return null;
  if (
    drill.id === '3pt-left-corner' ||
    drill.id === '3pt-left-wing' ||
    drill.id === '3pt-top-of-key' ||
    drill.id === '3pt-right-wing' ||
    drill.id === '3pt-right-corner'
  ) {
    return drill.id;
  }
  const n = drill.name.toLowerCase();
  if (n.includes('corner')) {
    if (n.includes('left') || drill.direction === 'left') return '3pt-left-corner';
    if (n.includes('right') || drill.direction === 'right') return '3pt-right-corner';
  }
  if (n.includes('wing') || n.includes('slot')) {
    if (n.includes('left') || drill.direction === 'left') return '3pt-left-wing';
    if (n.includes('right') || drill.direction === 'right') return '3pt-right-wing';
  }
  if (n.includes('top') || n.includes('key') || n.includes('center')) {
    return '3pt-top-of-key';
  }
  return null;
}

/** Aggregate 5-spot 3PT zone stats across all templates & bonus drills. */
export function computeCourtZoneStats(
  sessions: WorkoutSession[],
  templates: WorkoutTemplate[],
): Record<CourtZoneKey, { makes: number; attempts: number; pct: number | null }> {
  const out: Record<CourtZoneKey, { makes: number; attempts: number; pct: number | null }> = {
    '3pt-left-corner': { makes: 0, attempts: 0, pct: null },
    '3pt-left-wing': { makes: 0, attempts: 0, pct: null },
    '3pt-top-of-key': { makes: 0, attempts: 0, pct: null },
    '3pt-right-wing': { makes: 0, attempts: 0, pct: null },
    '3pt-right-corner': { makes: 0, attempts: 0, pct: null },
  };

  for (const s of sessions) {
    if (s.makesOnly) continue;
    const tpl = templates.find((t) => t.id === s.templateId) ?? templates[0];
    const allDrills = [...(tpl ? flattenDrills(tpl) : []), ...(s.extraDrills ?? [])];
    const skipped = new Set(s.skippedDrillIds ?? []);

    for (const d of allDrills) {
      if (skipped.has(d.id)) continue;
      const zone = classifyThreePointZone(d);
      if (!zone) continue;
      const log = s.drills[d.id];
      if (!log || log.attempts === null || log.attempts <= 0) continue;
      out[zone].makes += log.makes;
      out[zone].attempts += log.attempts;
    }
  }

  for (const key of Object.keys(out) as CourtZoneKey[]) {
    out[key].pct = calcPct(out[key].makes, out[key].attempts);
  }
  return out;
}

/** Multi-template drill rankings (works accurately across all routines + bonus drills). */
export function computeAllDrillRankings(
  sessions: WorkoutSession[],
  templates: WorkoutTemplate[],
): { hottest: RankedDrillStat[]; coldest: RankedDrillStat[] } {
  const meta = new Map<string, { name: string; category: TemplateDrill['category'] }>();
  for (const t of templates) {
    for (const d of flattenDrills(t)) {
      meta.set(d.id, { name: d.name, category: d.category });
    }
  }

  const agg = new Map<string, { makes: number; attempts: number }>();
  for (const s of sessions) {
    if (s.makesOnly) continue;
    const skipped = new Set(s.skippedDrillIds ?? []);
    for (const extra of s.extraDrills ?? []) {
      if (!meta.has(extra.id)) meta.set(extra.id, { name: extra.name, category: extra.category });
    }
    for (const [id, log] of Object.entries(s.drills)) {
      if (skipped.has(id) || log.attempts === null || log.attempts <= 0) continue;
      const cur = agg.get(id) ?? { makes: 0, attempts: 0 };
      cur.makes += log.makes;
      cur.attempts += log.attempts;
      agg.set(id, cur);
    }
  }

  const ranked: RankedDrillStat[] = [];
  for (const [id, row] of agg.entries()) {
    const info = meta.get(id);
    if (!info || row.attempts <= 0) continue;
    ranked.push({
      drillId: id,
      name: info.name,
      category: info.category,
      makes: row.makes,
      attempts: row.attempts,
      pct: (row.makes / row.attempts) * 100,
    });
  }

  const hottest = [...ranked].sort((a, b) => b.pct - a.pct).slice(0, 3);
  const coldest = [...ranked].sort((a, b) => a.pct - b.pct).slice(0, 3);
  return { hottest, coldest };
}

/** Multi-template Left vs Right directional split. */
export function computeAllDirectionalSplit(
  sessions: WorkoutSession[],
  templates: WorkoutTemplate[],
): DirectionalSplit {
  const drillMap = new Map<string, TemplateDrill>();
  for (const t of templates) {
    for (const d of flattenDrills(t)) {
      drillMap.set(d.id, d);
    }
  }

  const tally = (
    catFilter: (d: TemplateDrill) => boolean,
    dir: 'left' | 'right',
  ): StatLine => {
    let makes = 0;
    let attempts = 0;
    for (const s of sessions) {
      if (s.makesOnly) continue;
      const skipped = new Set(s.skippedDrillIds ?? []);
      const extraMap = new Map((s.extraDrills ?? []).map((d) => [d.id, d]));
      for (const [id, log] of Object.entries(s.drills)) {
        if (skipped.has(id) || log.attempts === null || log.attempts <= 0) continue;
        const d = drillMap.get(id) ?? extraMap.get(id);
        if (!d || d.direction !== dir || !catFilter(d)) continue;
        makes += log.makes;
        attempts += log.attempts;
      }
    }
    return { makes, attempts, targetMakes: 0, pct: calcPct(makes, attempts) };
  };

  return {
    midLeft: tally((d) => d.category === 'midrange', 'left'),
    midRight: tally((d) => d.category === 'midrange', 'right'),
    threeLeft: tally((d) => d.category === 'three', 'left'),
    threeRight: tally((d) => d.category === 'three', 'right'),
    overallLeft: tally((d) => d.category === 'midrange' || d.category === 'three', 'left'),
    overallRight: tally((d) => d.category === 'midrange' || d.category === 'three', 'right'),
  };
}

function csvCell(val: string | number): string {
  const s = String(val);
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

/** Build an Excel / Google Sheets compatible CSV of all saved workouts. */
export function buildSessionsCSV(
  sessions: WorkoutSession[],
  templates: WorkoutTemplate[],
): string {
  const headers = [
    'Date',
    'Routine',
    'Duration (min)',
    'Makes',
    'Attempts',
    'FG%',
    'Mid-Range%',
    '3PT%',
    'FT%',
    'Feel',
    'Notes',
  ];
  const rows = [headers.map(csvCell).join(',')];

  for (const s of sessions) {
    const tpl = templates.find((t) => t.id === s.templateId) ?? templates[0];
    if (!tpl) continue;
    const sum = computeSessionSummary(s, tpl);
    const durMin =
      s.durationSeconds && s.durationSeconds > 0
        ? (s.durationSeconds / 60).toFixed(1)
        : '';
    rows.push(
      [
        s.date,
        s.templateName,
        durMin,
        sum.grandTotal.makes,
        s.makesOnly ? '' : sum.grandTotal.attempts,
        s.makesOnly || sum.grandTotal.pct === null ? '' : `${sum.grandTotal.pct.toFixed(1)}%`,
        s.makesOnly || sum.midRange.pct === null ? '' : `${sum.midRange.pct.toFixed(1)}%`,
        s.makesOnly || sum.threePoint.pct === null ? '' : `${sum.threePoint.pct.toFixed(1)}%`,
        s.makesOnly || sum.freeThrows.pct === null ? '' : `${sum.freeThrows.pct.toFixed(1)}%`,
        s.moodTags.join(' | '),
        s.notes.replace(/\r?\n/g, ' '),
      ]
        .map(csvCell)
        .join(','),
    );
  }
  return rows.join('\n');
}
