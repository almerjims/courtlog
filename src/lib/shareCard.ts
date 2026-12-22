import {
  computeSessionSummary,
  formatDelta,
  formatDurationShort,
  formatPct,
} from './stats.ts';
import type { WorkoutSession, WorkoutTemplate } from '../types.ts';

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/** Generates a 1080x1350 Strava-style PNG workout summary card and shares or downloads it. */
export async function shareWorkoutCardPNG(
  session: WorkoutSession,
  template: WorkoutTemplate,
  previous: WorkoutSession | null,
  streakDays: number,
  prevTemplate?: WorkoutTemplate | null,
): Promise<'shared' | 'downloaded'> {
  const W = 1080;
  const H = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas not supported.');

  const summary = computeSessionSummary(session, template);
  const prevSummary = previous ? computeSessionSummary(previous, prevTemplate ?? template) : null;
  const grandDelta =
    summary.grandTotal.pct !== null && prevSummary?.grandTotal.pct != null
      ? summary.grandTotal.pct - prevSummary.grandTotal.pct
      : null;

  // 1. Matte Obsidian Background + Warm Top Orange Glow
  ctx.fillStyle = '#0E0F13';
  ctx.fillRect(0, 0, W, H);

  const glow = ctx.createRadialGradient(W * 0.5, -80, 40, W * 0.5, 160, 720);
  glow.addColorStop(0, 'rgba(212, 91, 23, 0.32)');
  glow.addColorStop(1, 'rgba(14, 15, 19, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // Subtle Half-Court Arc Watermark
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(W - 140, 140, 320, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(W - 140, 140, 140, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Outer Card Border Frame
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(40, 40, W - 80, H - 80, 44);
  ctx.stroke();

  // 2. Top Brand Row (3D Logo + COURTLOG + Date)
  const logo = await loadImage('./logo.png');
  if (logo) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(88, 88, 76, 76, 18);
    ctx.clip();
    ctx.drawImage(logo, 88, 88, 76, 76);
    ctx.restore();
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 42px Oswald, sans-serif';
  ctx.fillText('COURTLOG', 184, 140);

  ctx.fillStyle = '#8B91A3';
  ctx.font = '600 28px "Space Grotesk", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(session.date, W - 88, 136);
  ctx.textAlign = 'left';

  // Routine Subtitle
  ctx.fillStyle = '#FF6B2B';
  ctx.font = '700 30px "Space Grotesk", sans-serif';
  ctx.fillText(session.templateName.toUpperCase(), 88, 240);

  // 3. Giant Hero Scoreboard Number
  const heroMain = session.makesOnly
    ? `${summary.grandTotal.makes}`
    : formatPct(summary.grandTotal.pct, 1);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 168px Oswald, sans-serif';
  ctx.fillText(heroMain, 84, 412);

  const heroLabel = session.makesOnly
    ? `SHOTS MADE  (GOAL ${summary.grandTotal.targetMakes})`
    : `OVERALL ACCURACY  ·  ${summary.grandTotal.makes} / ${summary.grandTotal.attempts}`;
  ctx.fillStyle = '#C4C8D4';
  ctx.font = '600 28px "Space Grotesk", sans-serif';
  ctx.fillText(heroLabel, 88, 464);

  // Delta Pill (if previous session exists)
  if (grandDelta !== null) {
    const isUp = grandDelta >= 0;
    const pillText = `${isUp ? '↑' : '↓'} ${formatDelta(grandDelta)} vs last`;
    ctx.font = '700 26px "Space Grotesk", sans-serif';
    const tw = ctx.measureText(pillText).width + 44;
    ctx.fillStyle = isUp ? 'rgba(34, 197, 94, 0.16)' : 'rgba(244, 63, 94, 0.16)';
    ctx.beginPath();
    ctx.roundRect(88, 492, tw, 48, 24);
    ctx.fill();
    ctx.fillStyle = isUp ? '#4ADE80' : '#FB7185';
    ctx.fillText(pillText, 110, 525);
  }

  // 4. 3-Column Telemetry Strip
  const stripY = 580;
  ctx.fillStyle = '#171920';
  ctx.beginPath();
  ctx.roundRect(88, stripY, W - 176, 152, 28);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 2;
  ctx.stroke();

  const cols = [
    {
      label: 'MAKES',
      val: `${summary.grandTotal.makes}/${summary.grandTotal.targetMakes}`,
      color: '#FFFFFF',
    },
    {
      label: session.durationSeconds ? 'DURATION' : 'JUMP SHOTS',
      val: session.durationSeconds
        ? formatDurationShort(session.durationSeconds)
        : formatPct(summary.jumpShots.pct, 0),
      color: '#FF6B2B',
    },
    {
      label: 'DAY STREAK',
      val: `${streakDays}d`,
      color: '#4ADE80',
    },
  ];

  const colW = (W - 176) / 3;
  cols.forEach((c, i) => {
    const cx = 88 + i * colW + 34;
    if (i > 0) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.beginPath();
      ctx.moveTo(88 + i * colW, stripY + 28);
      ctx.lineTo(88 + i * colW, stripY + 124);
      ctx.stroke();
    }
    ctx.fillStyle = '#8B91A3';
    ctx.font = '600 22px "Space Grotesk", sans-serif';
    ctx.fillText(c.label, cx, stripY + 54);
    ctx.fillStyle = c.color;
    ctx.font = '700 46px Oswald, sans-serif';
    ctx.fillText(c.val, cx, stripY + 114);
  });

  // 5. Section Breakdown Bars (up to 6 blocks)
  let rowY = 790;
  ctx.fillStyle = '#8B91A3';
  ctx.font = '700 24px "Space Grotesk", sans-serif';
  ctx.fillText('WORKOUT BREAKDOWN', 88, rowY);
  rowY += 36;

  const skipped = new Set(session.skippedDrillIds ?? []);
  const allBlocks = [
    ...template.blocks,
    ...((session.extraDrills?.length ?? 0) > 0
      ? [{ id: 'extra-drills', name: 'Bonus Drills', drills: session.extraDrills ?? [] }]
      : []),
  ].filter((b) => b.drills.some((d) => !skipped.has(d.id)));

  const blocks = allBlocks.slice(0, 6);
  for (const block of blocks) {
    const bStat = summary.byBlock[block.id];
    if (!bStat) continue;
    const ratio =
      bStat.targetMakes > 0 ? Math.min(1, bStat.makes / bStat.targetMakes) : 0;

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '600 26px "Space Grotesk", sans-serif';
    ctx.fillText(block.name, 88, rowY + 26);

    const rightStat = session.makesOnly
      ? `${bStat.makes}/${bStat.targetMakes}`
      : `${bStat.makes}/${bStat.attempts}  ·  ${formatPct(bStat.pct, 0)}`;
    ctx.fillStyle = '#C4C8D4';
    ctx.textAlign = 'right';
    ctx.fillText(rightStat, W - 88, rowY + 26);
    ctx.textAlign = 'left';

    // Track
    ctx.fillStyle = '#171920';
    ctx.beginPath();
    ctx.roundRect(88, rowY + 40, W - 176, 14, 7);
    ctx.fill();

    // Fill
    if (ratio > 0) {
      ctx.fillStyle = ratio >= 1 ? '#22C55E' : '#D45B17';
      ctx.beginPath();
      ctx.roundRect(88, rowY + 40, Math.max(18, (W - 176) * ratio), 14, 7);
      ctx.fill();
    }

    rowY += 74;
  }

  // 6. Footer & Feel Tags
  if (session.moodTags.length > 0) {
    ctx.fillStyle = '#8B91A3';
    ctx.font = '600 24px "Space Grotesk", sans-serif';
    ctx.fillText(`Feel: ${session.moodTags.join(' · ')}`, 88, H - 110);
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.font = '600 22px "Space Grotesk", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('almerjims.github.io/courtlog', W - 88, H - 110);
  ctx.textAlign = 'left';

  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Export failed.'))), 'image/png'),
  );

  const fileName = `courtlog-${session.date}.png`;
  const file = new File([blob], fileName, { type: 'image/png' });

  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({
        title: `CourtLog — ${session.date}`,
        files: [file],
      });
      return 'shared';
    } catch {
      // Fall through to direct download if share canceled or blocked
    }
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
  return 'downloaded';
}
