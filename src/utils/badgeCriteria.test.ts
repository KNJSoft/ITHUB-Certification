import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BADGE_CHALLENGE_PRESETS,
  BADGE_CRITERIA_CATALOG,
  BADGE_CRITERIA_CATEGORIES,
  BADGE_CRITERIA_LABELS,
  BADGE_CRITERIA_MAP,
  filterBadgeCriteria,
  formatBadgeRule,
  getCriteriaCategoryLabel,
} from './badgeCriteria';

test('badge criteria catalog exposes at least 50 unique, backend-safe criteria across all categories', () => {
  assert.ok(BADGE_CRITERIA_CATALOG.length >= 50, `Expected >= 50 criteria, got ${BADGE_CRITERIA_CATALOG.length}`);
  assert.equal(BADGE_CRITERIA_CATALOG.length, 60);

  const ids = BADGE_CRITERIA_CATALOG.map((c) => c.id);
  assert.equal(new Set(ids).size, ids.length, 'Criteria IDs must be unique');

  for (const item of BADGE_CRITERIA_CATALOG) {
    assert.ok(item.id.length <= 40, `Criteria key ${item.id} exceeds Django CharField(max_length=40)`);
    assert.ok(item.label.trim().length > 0);
    assert.ok(item.description.trim().length > 0);
    assert.ok(item.defaultThreshold >= 1);
    const formatted = formatBadgeRule(item.id, item.defaultThreshold);
    assert.ok(!formatted.includes('objectif(s)'), `Missing formatter for ${item.id}: ${formatted}`);
  }

  for (const cat of BADGE_CRITERIA_CATEGORIES) {
    const count = BADGE_CRITERIA_CATALOG.filter((c) => c.category === cat.id).length;
    assert.ok(count >= 3, `Category ${cat.id} should have at least 3 criteria`);
  }
});

test('filterBadgeCriteria filters by category and French keyword query', () => {
  const all = filterBadgeCriteria('', 'all');
  assert.equal(all.length, BADGE_CRITERIA_CATALOG.length);

  const speed = filterBadgeCriteria('speedrun', 'all');
  assert.equal(speed.length, 1);
  assert.equal(speed[0].id, 'speedrun_passes');

  const prestigeBinary = filterBadgeCriteria('top 3', 'prestige');
  assert.equal(prestigeBinary.length, 2);
  assert.ok(prestigeBinary.every((item) => item.isBinary === true));
});

test('presets and labels align strictly with catalog keys', () => {
  for (const preset of BADGE_CHALLENGE_PRESETS) {
    assert.ok(BADGE_CRITERIA_MAP[preset.criteria_type], `Unknown preset criteria: ${preset.criteria_type}`);
    assert.ok(BADGE_CRITERIA_LABELS[preset.criteria_type]);
    assert.ok(getCriteriaCategoryLabel(preset.criteria_type).length > 0);
  }
});
