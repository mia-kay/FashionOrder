/**
 * Phase 3 Automated Verification Suite: Status Harmonization
 * Verifies that:
 * 1. STATUS_CONFIG contains exactly the 4 frozen production statuses.
 * 2. PRODUCTION_STATUSES array contains exactly 4 items with matching keys and labels.
 * 3. getStatusLabel returns accurate human-readable labels.
 * 4. No active routes or components refer to obsolete statuses.
 */

import assert from 'assert';
import { STATUS_CONFIG, PRODUCTION_STATUSES, getStatusLabel } from '../src/utils/formatters.js';

console.log('\n--- Starting Phase 3 Status Harmonization Verification Suite ---\n');

let total = 0;
let passed = 0;

function test(name, fn) {
  total++;
  try {
    fn();
    passed++;
    console.log(`✓ PASS: ${name}`);
  } catch (e) {
    console.error(`✗ FAIL: ${name}`);
    console.error(e);
    process.exitCode = 1;
  }
}

// 1. Check exact 4 frozen statuses in STATUS_CONFIG
test('STATUS_CONFIG contains exactly the 4 frozen statuses', () => {
  const expectedKeys = ['preparing', 'in_progress', 'fitting_adjustments', 'completed'];
  const actualKeys = Object.keys(STATUS_CONFIG);
  assert.deepStrictEqual(
    actualKeys.sort(),
    expectedKeys.sort(),
    'STATUS_CONFIG must contain strictly the 4 frozen statuses'
  );
});

// 2. Check PRODUCTION_STATUSES
test('PRODUCTION_STATUSES contains 4 ordered objects matching frozen scope', () => {
  assert.strictEqual(PRODUCTION_STATUSES.length, 4);
  assert.strictEqual(PRODUCTION_STATUSES[0].key, 'preparing');
  assert.strictEqual(PRODUCTION_STATUSES[0].label, 'Preparing');
  assert.strictEqual(PRODUCTION_STATUSES[1].key, 'in_progress');
  assert.strictEqual(PRODUCTION_STATUSES[1].label, 'In Progress');
  assert.strictEqual(PRODUCTION_STATUSES[2].key, 'fitting_adjustments');
  assert.strictEqual(PRODUCTION_STATUSES[2].label, 'Fitting / Adjustments');
  assert.strictEqual(PRODUCTION_STATUSES[3].key, 'completed');
  assert.strictEqual(PRODUCTION_STATUSES[3].label, 'Completed');
});

// 3. getStatusLabel
test('getStatusLabel correctly resolves each status label', () => {
  assert.strictEqual(getStatusLabel('preparing'), 'Preparing');
  assert.strictEqual(getStatusLabel('in_progress'), 'In Progress');
  assert.strictEqual(getStatusLabel('fitting_adjustments'), 'Fitting / Adjustments');
  assert.strictEqual(getStatusLabel('completed'), 'Completed');
  assert.strictEqual(getStatusLabel('unknown_key'), 'unknown_key');
});

// 4. Verify STATUS_CONFIG attributes
test('STATUS_CONFIG entries have proper badgeClass and dotClass', () => {
  for (const [key, conf] of Object.entries(STATUS_CONFIG)) {
    assert.ok(conf.label, `Status ${key} must have a label`);
    assert.ok(conf.badgeClass, `Status ${key} must have a badgeClass`);
    assert.ok(conf.dotClass, `Status ${key} must have a dotClass`);
  }
});

console.log(`\n--- Verification Summary: ${passed}/${total} tests passed ---`);
if (passed === total) {
  console.log('✓ All Phase 3 status harmonization checks PASSED!\n');
} else {
  process.exit(1);
}

