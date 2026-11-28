import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseColor,
  snapLatticeCells,
  getPreloaderSchedule,
  getDieFaceSpecs,
  computeTrackerConfidence,
  computeDieScrollTransform,
  stepSketchIndex,
  computePspScrollChoreography,
  GREETINGS,
  SKETCH_WORKS,
} from './portfolioLogic';

test('parseColor parses hex, rgb, hsl, and css var fallback correctly', () => {
  assert.deepEqual(parseColor('#ffffff', [0, 0, 0, 1]), [1, 1, 1, 1]);
  assert.deepEqual(parseColor('#000', [1, 1, 1, 1]), [0, 0, 0, 1]);
  assert.deepEqual(parseColor('rgba(255, 0, 0, 0.5)', [0, 0, 0, 1]), [1, 0, 0, 0.5]);
  assert.deepEqual(parseColor('var(--accent, #00ff00)', [0, 0, 0, 1]), [0, 1, 0, 1]);
  assert.deepEqual(parseColor('invalid', [0.2, 0.3, 0.4, 1]), [0.2, 0.3, 0.4, 1]);
});

test('snapLatticeCells returns 3 nearest non-containing lattice cells', () => {
  const cells = snapLatticeCells(0.5, 0.5, 0.27, 0.27 * 0.6, 3);
  assert.equal(cells.length, 3);
  for (const c of cells) {
    assert.ok(Number.isFinite(c.x) && Number.isFinite(c.y));
    assert.ok(Math.hypot(c.x - 0.5, c.y - 0.5) > 0.05);
  }
});

test('getPreloaderSchedule produces ordered greeting events and curtain lift timing', () => {
  const schedule = getPreloaderSchedule(GREETINGS, 240);
  assert.equal(schedule.greetingEvents.length, GREETINGS.length);
  assert.equal(schedule.greetingEvents[0].word, 'H E L L O');
  assert.equal(schedule.greetingEvents[0].showAtMs, 0);
  assert.ok(schedule.liftCurtainAtMs > schedule.greetingEvents[GREETINGS.length - 1].showAtMs);
  assert.ok(schedule.completeAtMs > schedule.liftCurtainAtMs);
});

test('getDieFaceSpecs defines 6 faces with 21 total pips and opposite faces summing to 7', () => {
  const faces = getDieFaceSpecs();
  assert.equal(faces.length, 6);
  const totalPips = faces.reduce((acc, f) => acc + f.coords.length, 0);
  assert.equal(totalPips, 21);

  const byNormal = (nx: number, ny: number, nz: number) =>
    faces.find((f) => f.normal[0] === nx && f.normal[1] === ny && f.normal[2] === nz)!;

  assert.equal(byNormal(0, 0, 1).faceValue + byNormal(0, 0, -1).faceValue, 7);
  assert.equal(byNormal(0, 1, 0).faceValue + byNormal(0, -1, 0).faceValue, 7);
  assert.equal(byNormal(1, 0, 0).faceValue + byNormal(-1, 0, 0).faceValue, 7);
});

test('computeTrackerConfidence stays within bounded 3-decimal range', () => {
  const val = Number(computeTrackerConfidence(1.23, 4.56));
  assert.ok(val >= 0.98 && val <= 0.999);
});

test('computeDieScrollTransform rolls die left and exits screen on scroll', () => {
  const start = computeDieScrollTransform(0, 900, 7.5);
  assert.equal(start.progress, 0);
  assert.equal(start.offsetX, 0);
  assert.equal(start.rollRotZ, 0);
  assert.equal(start.hudOpacity, 1);

  const mid = computeDieScrollTransform(324, 900, 7.5);
  assert.ok(mid.progress > 0 && mid.progress < 1);
  assert.ok(mid.offsetX < 0);
  assert.ok(mid.rollRotZ > 0);
  assert.equal(mid.hudOpacity, 0);

  const end = computeDieScrollTransform(800, 900, 7.5);
  assert.equal(end.progress, 1);
  assert.equal(end.offsetX, -7.5);
  assert.equal(end.hudOpacity, 0);
});

test('stepSketchIndex cycles wrap-around for up, down, left, right', () => {
  assert.equal(SKETCH_WORKS.length, 5);
  assert.equal(stepSketchIndex(0, 'right'), 1);
  assert.equal(stepSketchIndex(0, 'down'), 1);
  assert.equal(stepSketchIndex(0, 'left'), 4);
  assert.equal(stepSketchIndex(0, 'up'), 4);
  assert.equal(stepSketchIndex(4, 'right'), 0);
});

test('computePspScrollChoreography moves PSP right->center->left and About Me left->center->right', () => {
  const vh = 900;
  const h = 2160; // 2.4 * vh

  const pre = computePspScrollChoreography(950, h, vh);
  assert.equal(pre.phase, 'pre');
  assert.equal(pre.pspNormX, 1);
  assert.equal(pre.aboutMeNormX, -1);
  assert.equal(pre.aboutMeOpacity, 0);

  const entering = computePspScrollChoreography(400, h, vh);
  assert.equal(entering.phase, 'enter');
  assert.ok(entering.pspNormX > 0 && entering.pspNormX < 1);
  assert.ok(entering.aboutMeNormX < 0 && entering.aboutMeNormX > -1);

  const centered = computePspScrollChoreography(-200, h, vh);
  assert.equal(centered.phase, 'center');
  assert.equal(centered.pspNormX, 0);
  assert.equal(centered.aboutMeNormX, 0);
  assert.equal(centered.aboutMeOpacity, 1);
  assert.equal(centered.isInteractive, true);

  const exiting = computePspScrollChoreography(-950, h, vh);
  assert.equal(exiting.phase, 'exit');
  assert.ok(exiting.pspNormX < 0 && exiting.pspNormX > -1);
  assert.ok(exiting.aboutMeNormX > 0 && exiting.aboutMeNormX < 1);

  const post = computePspScrollChoreography(-1300, h, vh);
  assert.equal(post.phase, 'post');
  assert.equal(post.pspNormX, -1);
  assert.equal(post.aboutMeNormX, 1);
  assert.equal(post.aboutMeOpacity, 0);
});
