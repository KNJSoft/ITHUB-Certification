import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildStudentScoreSeries,
  buildSvgAreaSeries,
  computeDonutArc,
  formatBadgeRule,
  formatPollCountdown,
  validateThemePollInput,
} from './communityStats';

test('validateThemePollInput enforces at least 2 distinct themes and expiration date', () => {
  assert.equal(
    validateThemePollInput({
      title: 'Prochain atelier Cloud',
      expirationDate: '2026-12-30T18:00',
      options: [{ title: 'Docker & Kubernetes' }],
    }),
    'Un vote doit contenir au minimum 2 thèmes proposés.',
  );

  assert.equal(
    validateThemePollInput({
      title: 'Prochain atelier Cloud',
      expirationDate: '2026-12-30T18:00',
      options: [{ title: 'Docker' }, { title: 'docker' }],
    }),
    'Veuillez proposer au moins 2 thèmes distincts.',
  );

  assert.equal(
    validateThemePollInput({
      title: 'Prochain atelier Cloud',
      expirationDate: '',
      options: [{ title: 'Docker' }, { title: 'Terraform' }],
    }),
    "Veuillez définir une date d'expiration pour le vote.",
  );

  assert.equal(
    validateThemePollInput({
      title: 'Prochain atelier Cloud',
      expirationDate: '2026-12-30T18:00',
      options: [{ title: 'Docker' }, { title: 'Terraform' }],
    }),
    null,
  );
});

test('buildSvgAreaSeries generates valid SVG line and area coordinates', () => {
  const result = buildSvgAreaSeries(
    [
      { label: '01/12', value: 0 },
      { label: '02/12', value: 50 },
      { label: '03/12', value: 100 },
    ],
    300,
    120,
    { top: 10, right: 10, bottom: 20, left: 10 },
    100,
  );

  assert.equal(result.points.length, 3);
  assert.equal(result.points[0].y, 100);
  assert.equal(result.points[2].y, 10);
  assert.ok(result.linePath.startsWith('M '));
  assert.ok(result.areaPath.endsWith(' Z'));
});

test('computeDonutArc clamps percentage and calculates circumference offset', () => {
  const half = computeDonutArc(50, 40);
  assert.equal(half.clampedPct, 50);
  assert.ok(Math.abs(half.strokeDashoffset - half.circumference / 2) < 0.05);

  const over = computeDonutArc(140, 40);
  assert.equal(over.clampedPct, 100);
  assert.equal(over.strokeDashoffset, 0);
});

test('buildStudentScoreSeries sorts chronologically and slices latest items', () => {
  const series = buildStudentScoreSeries([
    { id: '2', quiz: 'q2', quiz_title: 'Docker Basics', score: 90, passed: true, attempt_date: '2026-12-02T10:00:00Z' },
    { id: '1', quiz: 'q1', quiz_title: 'Python Intro', score: 65, passed: false, attempt_date: '2026-12-01T10:00:00Z' },
  ]);
  assert.deepEqual(series, [
    { label: 'Python Intro', value: 65 },
    { label: 'Docker Basics', value: 90 },
  ]);
});

test('formatBadgeRule and formatPollCountdown produce readable French labels', () => {
  assert.equal(formatBadgeRule('certifications_count', 3), '3 certifications');
  assert.equal(formatBadgeRule('points_reached', 500), '500 points cumulés');
  assert.equal(formatPollCountdown('2026-12-01T00:00:00Z', new Date('2026-12-02T00:00:00Z').getTime()), 'Clôturé');
});
