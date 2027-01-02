import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ALJIM_WORKOUT_TEMPLATE,
  DEFAULT_TEMPLATE,
  PRO_FINISHING_TEMPLATE,
  THREE_PT_150_TEMPLATE,
} from '../data/defaultTemplate.ts';
import { getAljimDrillReads, hasAljimAnimation } from './aljimDrills.ts';
import { BALL_RADIUS } from './ballPhysics.ts';
import { B, len, sub } from './courtRig.ts';
import { compileRead, sampleCompiledRead } from './drillEngine.ts';

const ALJIM_DRILLS = ALJIM_WORKOUT_TEMPLATE.blocks.flatMap((b) => b.drills);

test('every Aljim Workout drill has a 3D animation and non-Aljim drills do not', () => {
  assert.equal(ALJIM_DRILLS.length, 24);
  for (const drill of ALJIM_DRILLS) {
    assert.equal(hasAljimAnimation(drill), true, `Missing 3D animation for ${drill.id}`);
  }

  for (const tpl of [DEFAULT_TEMPLATE, THREE_PT_150_TEMPLATE, PRO_FINISHING_TEMPLATE]) {
    for (const block of tpl.blocks) {
      for (const drill of block.drills) {
        assert.equal(
          hasAljimAnimation(drill),
          false,
          `Non-Aljim drill ${drill.id} should not match Aljim animations`,
        );
      }
    }
  }
});

test('all 24 Aljim drills solve valid IK bone lengths, camera angles & ball physics in Solo and Partner modes', () => {
  for (const drill of ALJIM_DRILLS) {
    for (const mode of ['solo', 'partner'] as const) {
      const reads = getAljimDrillReads(drill, mode);
      assert.ok(reads && reads.length > 0, `No reads for ${drill.id} (${mode})`);

      for (const readSpec of reads) {
        assert.ok(readSpec.duration > 2, `Short duration on ${drill.id}:${readSpec.id}`);
        assert.ok(readSpec.camKeys.length >= 2, `Expected multi-angle camera on ${drill.id}:${readSpec.id}`);
        const compiled = compileRead(readSpec);
        if (mode === 'partner') {
          assert.ok(
            compiled.partnerTrack !== null,
            `Expected Brother partner track for ${drill.id}:${readSpec.id}`,
          );
        }

        const steps = 16;
        for (let i = 0; i <= steps; i++) {
          const t = (i / steps) * readSpec.duration;
          const prevT = Math.max(0, t - 0.05);
          const sample = sampleCompiledRead(compiled, t, prevT, 'auto', 0);

          // Check anatomical bone length invariance for Aljim
          const p = sample.player;
          assert.ok(Math.abs(len(sub(p.lk, p.lhip)) - B.thigh) < 0.005);
          assert.ok(Math.abs(len(sub(p.la, p.lk)) - B.shin) < 0.005);
          assert.ok(Math.abs(len(sub(p.rk, p.rhip)) - B.thigh) < 0.005);
          assert.ok(Math.abs(len(sub(p.ra, p.rk)) - B.shin) < 0.005);
          assert.ok(Math.abs(len(sub(p.le, p.ls)) - B.upper) < 0.005);
          assert.ok(Math.abs(len(sub(p.lh, p.le)) - B.fore) < 0.005);
          assert.ok(Math.abs(len(sub(p.re, p.rs)) - B.upper) < 0.005);
          assert.ok(Math.abs(len(sub(p.rh, p.re)) - B.fore) < 0.005);

          // Feet stay on or above court floor
          assert.ok(p.la[1] >= 0.04, `Left ankle underground in ${drill.id} at t=${t}`);
          assert.ok(p.ra[1] >= 0.04, `Right ankle underground in ${drill.id} at t=${t}`);

          // Ball stays finite and above floor plane
          assert.ok(Number.isFinite(sample.ball.p[0]) && Number.isFinite(sample.ball.p[1]) && Number.isFinite(sample.ball.p[2]));
          assert.ok(
            sample.ball.p[1] >= BALL_RADIUS - 0.01,
            `Ball clipped floor (${sample.ball.p[1]}) in ${drill.id} at t=${t}`,
          );
        }
      }
    }
  }
});

test('Aljim shoots left-handed on shooting drills (left shooting hand higher than right guide hand at release)', () => {
  for (const id of ['aljim-form-shooting', 'aljim-3pt-top', 'aljim-free-throws']) {
    const drill = ALJIM_DRILLS.find((d) => d.id === id)!;
    const reads = getAljimDrillReads(drill, 'solo')!;
    const compiled = compileRead(reads[0]);
    const shotSeg = reads[0].ballSegments.find((s) => s.kind === 'shot')!;
    assert.equal(shotSeg.fromHand, 'lh', `${id} should release from Aljim's left hand`);
    const atRelease = sampleCompiledRead(compiled, shotSeg.from, shotSeg.from, 'auto', 0);
    assert.ok(
      atRelease.player.lh[1] > atRelease.player.rh[1] + 0.15,
      `${id} left shooting hand (${atRelease.player.lh[1]}) should be well above right guide hand (${atRelease.player.rh[1]}) at release`,
    );
  }
});

test('multi-option Aljim drills expose multiple cycleable reads', () => {
  const multiIds = [
    'aljim-range-ladder',
    'aljim-elbow-faceup',
    'aljim-3pt-pop-drift',
    'aljim-live-wing-read',
    'aljim-live-elbow-read',
  ];
  for (const id of multiIds) {
    const drill = ALJIM_DRILLS.find((d) => d.id === id)!;
    const reads = getAljimDrillReads(drill, 'solo')!;
    assert.ok(reads.length >= 2, `${id} should have >= 2 reads, got ${reads.length}`);
  }
});

test('With Brother mode never allows Brother to phase through Aljim at any frame', () => {
  for (const drill of ALJIM_DRILLS) {
    const reads = getAljimDrillReads(drill, 'partner')!;
    for (const readSpec of reads) {
      const compiled = compileRead(readSpec);
      const samples = 40;
      for (let i = 0; i <= samples; i++) {
        const t = (i / samples) * readSpec.duration;
        const sample = sampleCompiledRead(compiled, t, Math.max(0, t - 0.05), 'auto', 0);
        assert.ok(sample.partner !== null, `Missing partner in ${drill.id}:${readSpec.id}`);
        const p = sample.player;
        const b = sample.partner;
        const horizDist = Math.hypot(p.pelvis[0] - b.pelvis[0], p.pelvis[2] - b.pelvis[2]);
        assert.ok(
          horizDist >= 0.70,
          `Brother phased too close (${horizDist.toFixed(2)}m) to Aljim in ${drill.id}:${readSpec.id} at t=${t.toFixed(2)}s`,
        );
      }
    }
  }
});
