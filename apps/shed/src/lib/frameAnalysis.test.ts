import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assessFrame, checkScanConfig, nextHintState, type FrameMetrics } from '@hp/shared/frame-analysis';
import { isPoorRead } from './frameAnalysis.ts';
import { CAPTURE_PAD, FRAME_ASPECT, SCAN_HINTS, SCAN_THRESHOLDS } from '../config/scanThresholds.ts';

// The camera logic lives in @hp/shared (tested there). These pin Shed's own
// values, which must not change when the shared version moves.
test('Shed keeps its label frame, limits, and hints', () => {
  assert.equal(FRAME_ASPECT, 0.75);
  assert.equal(CAPTURE_PAD, 0.1);
  assert.deepEqual(SCAN_THRESHOLDS, {
    ANALYSIS_WIDTH: 240,
    ANALYSIS_INTERVAL_MS: 250,
    MIN_BRIGHTNESS: 70,
    MAX_BRIGHTNESS: 205,
    GLARE_LEVEL: 250,
    MAX_GLARE_SHARE: 0.06,
    MIN_CONTRAST: 18,
    MIN_SHARPNESS: 0.15,
    MAX_MOTION: 8,
    STABLE_SAMPLES: 2,
    ANNOUNCE_INTERVAL_MS: 3000,
    POOR_READ_MIN_FOUND: 4,
    POOR_READ_MAX_UNSURE: 3,
  });
  assert.deepEqual(SCAN_HINTS, {
    starting: 'Starting camera…',
    dark: 'Too dark. Find more light.',
    bright: 'Too bright. Move out of direct light.',
    glare: 'Glare on the label. Tilt the package a little.',
    moving: 'Hold steady.',
    'no-label': 'Line up the Nutrition Facts label in the frame.',
    blurry: 'Blurry. Hold still or move back a little.',
    ok: 'Looks good. Take the photo.',
  });
  assert.deepEqual(checkScanConfig({ thresholds: SCAN_THRESHOLDS, frameAspect: FRAME_ASPECT, capturePad: CAPTURE_PAD }), []);
});

test('the shared checks give the same answers with Shed\'s limits', () => {
  const good: FrameMetrics = { brightness: 150, contrast: 50, glare: 0, sharpness: 0.8, motion: 1 };
  assert.equal(assessFrame(good, SCAN_THRESHOLDS), 'ok');
  assert.equal(assessFrame({ ...good, brightness: 69 }, SCAN_THRESHOLDS), 'dark');
  assert.equal(assessFrame({ ...good, brightness: 206 }, SCAN_THRESHOLDS), 'bright');
  assert.equal(assessFrame({ ...good, glare: 0.07 }, SCAN_THRESHOLDS), 'glare');
  assert.equal(assessFrame({ ...good, motion: 9 }, SCAN_THRESHOLDS), 'moving');
  assert.equal(assessFrame({ ...good, contrast: 17 }, SCAN_THRESHOLDS), 'no-label');
  assert.equal(assessFrame({ ...good, sharpness: 0.14 }, SCAN_THRESHOLDS), 'blurry');
  let s = nextHintState({ shown: null, pending: null, count: 0 }, 'dark', SCAN_THRESHOLDS.STABLE_SAMPLES);
  s = nextHintState(s, 'ok', SCAN_THRESHOLDS.STABLE_SAMPLES);
  assert.equal(s.shown, 'dark');
  s = nextHintState(s, 'ok', SCAN_THRESHOLDS.STABLE_SAMPLES);
  assert.equal(s.shown, 'ok');
});

test('poor read detection', () => {
  assert.equal(isPoorRead(5, 0), false);
  assert.equal(isPoorRead(2, 0), true);
  assert.equal(isPoorRead(5, 3), true);
});
