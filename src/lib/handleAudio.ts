// Pure Web Audio API oscillator cues for on-court Handle Sprint (zero external audio files)

let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedCtx) sharedCtx = new AudioCtx();
    if (sharedCtx.state === 'suspended') {
      void sharedCtx.resume();
    }
    return sharedCtx;
  } catch {
    return null;
  }
}

export function unlockHandleAudio(): void {
  getAudioContext();
}

function playToneSequence(
  notes: { freq: number; start: number; dur: number; gain?: number; type?: OscillatorType }[],
  muted: boolean,
): void {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    for (const n of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = n.type ?? 'triangle';
      osc.frequency.setValueAtTime(n.freq, now + n.start);
      const peak = n.gain ?? 0.22;
      gain.gain.setValueAtTime(0.001, now + n.start);
      gain.gain.linearRampToValueAtTime(peak, now + n.start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + n.start + n.dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + n.start);
      osc.stop(now + n.start + n.dur + 0.02);
    }
  } catch {
    // Ignore if audio playback is blocked
  }
}

/** Crisp rising double-beep for interval / work start */
export function playStartCue(muted: boolean): void {
  playToneSequence(
    [
      { freq: 880, start: 0, dur: 0.12, gain: 0.24 },
      { freq: 1175, start: 0.13, dur: 0.2, gain: 0.28 },
    ],
    muted,
  );
}

/** Clear descending double-beep for rest / stop */
export function playRestCue(muted: boolean): void {
  playToneSequence(
    [
      { freq: 660, start: 0, dur: 0.13, gain: 0.22 },
      { freq: 440, start: 0.14, dur: 0.22, gain: 0.24 },
    ],
    muted,
  );
}

/** Subtle 3-2-1 warning pip */
export function playCountdownPip(muted: boolean): void {
  playToneSequence([{ freq: 587, start: 0, dur: 0.08, gain: 0.16, type: 'sine' }], muted);
}

/** High-energy triple-pulse burst beep (Tier 3/4 Block 2 sprint bursts) */
export function playBurstCue(muted: boolean): void {
  playToneSequence(
    [
      { freq: 1046, start: 0, dur: 0.08, gain: 0.26, type: 'square' },
      { freq: 1046, start: 0.1, dur: 0.08, gain: 0.26, type: 'square' },
      { freq: 1397, start: 0.2, dur: 0.18, gain: 0.28, type: 'triangle' },
    ],
    muted,
  );
}

/** Upbeat 3-note chime when finishing a block or workout */
export function playCompleteCue(muted: boolean): void {
  playToneSequence(
    [
      { freq: 523.25, start: 0, dur: 0.12, gain: 0.22 },
      { freq: 659.25, start: 0.13, dur: 0.12, gain: 0.24 },
      { freq: 1046.5, start: 0.26, dur: 0.28, gain: 0.28 },
    ],
    muted,
  );
}
