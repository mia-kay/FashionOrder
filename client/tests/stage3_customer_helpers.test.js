/**
 * Stage 3 Automated Unit Tests: Customer Helpers
 * Exercises runtime behavior of customerHelpers.js:
 * - Form validation (required name and phone)
 * - Payload normalization (trimming, custom measurement filtering, independent units)
 * - Form state mapping and blank customer initialization
 * - Matching linked orders to a customer across populated and raw ID references
 */

import assert from 'assert';
import {
  STANDARD_MEASUREMENT_FIELDS,
  createBlankCustomer,
  customerToFormState,
  validateCustomerForm,
  buildCustomerPayload,
  filterOrdersForCustomer,
  filterCustomersByQuery,
  getCustomerOptionLabel,
} from '../src/utils/customerHelpers.js';

let total = 0;
let passed = 0;

function test(name, fn) {
  total++;
  try {
    fn();
    passed++;
    console.log(`PASS: ${name}`);
  } catch (err) {
    console.error(`FAIL: ${name}`);
    console.error(err);
    process.exitCode = 1;
  }
}

console.log('\n--- Stage 3 Customer Helpers Unit Tests ---\n');

test('STANDARD_MEASUREMENT_FIELDS exposes all 8 frozen standard measurement keys', () => {
  assert.strictEqual(STANDARD_MEASUREMENT_FIELDS.length, 8);
  const keys = STANDARD_MEASUREMENT_FIELDS.map(([k]) => k);
  assert.deepStrictEqual(keys, [
    'bust',
    'waist',
    'hips',
    'shoulderWidth',
    'sleeveLength',
    'fullLength',
    'inseam',
    'neck',
  ]);
});

test('validateCustomerForm rejects missing or whitespace-only name/phone', () => {
  assert.strictEqual(
    validateCustomerForm({ name: '', phone: '555-1234' }),
    'Name and phone number are required.'
  );
  assert.strictEqual(
    validateCustomerForm({ name: 'Adeline', phone: '   ' }),
    'Name and phone number are required.'
  );
  assert.strictEqual(validateCustomerForm({ name: 'Adeline', phone: '555-1234' }), '');
});

test('buildCustomerPayload filters invalid custom rows and preserves independent units', () => {
  const payload = buildCustomerPayload({
    name: '  Adeline Dupont  ',
    phone: ' +33 6 12 34 56 78 ',
    email: ' adeline@example.com ',
    notes: ' Prefers silk lining ',
    measurements: {
      unit: 'inches',
      standard: { bust: 34.5, waist: null },
      custom: [
        { _id: 'cm1', label: ' Nape to Waist ', value: '16.25', unit: 'inches' },
        { label: 'Cross Back', value: '38', unit: 'cm' },
        { label: '   ', value: '12', unit: 'cm' },
        { label: 'Missing value', value: '', unit: 'inches' },
        { label: 'Bad value', value: 'abc', unit: 'cm' },
        { label: 'Fallback unit', value: 0 },
      ],
      notes: ' High right shoulder ',
    },
  });

  assert.strictEqual(payload.name, 'Adeline Dupont');
  assert.strictEqual(payload.phone, '+33 6 12 34 56 78');
  assert.strictEqual(payload.email, 'adeline@example.com');
  assert.strictEqual(payload.notes, 'Prefers silk lining');
  assert.strictEqual(payload.measurements.unit, 'inches');
  assert.deepStrictEqual(payload.measurements.standard, { bust: 34.5, waist: null });
  assert.strictEqual(payload.measurements.notes, 'High right shoulder');
  assert.deepStrictEqual(payload.measurements.custom, [
    { _id: 'cm1', label: 'Nape to Waist', value: 16.25, unit: 'inches' },
    { label: 'Cross Back', value: 38, unit: 'cm' },
    { label: 'Fallback unit', value: 0, unit: 'inches' },
  ]);
});

test('customerToFormState clones customer cleanly and defaults missing custom units', () => {
  const blank = createBlankCustomer();
  assert.strictEqual(blank.measurements.unit, 'inches');
  assert.deepStrictEqual(blank.measurements.custom, []);

  const original = {
    _id: 'cust1',
    name: 'Clara',
    phone: '123',
    measurements: {
      unit: 'cm',
      standard: { bust: 88 },
      custom: [{ _id: 'c1', label: 'Wrist', value: 15 }],
    },
  };
  const state = customerToFormState(original);
  state.measurements.standard.bust = 90;
  assert.strictEqual(original.measurements.standard.bust, 88);
  assert.strictEqual(state.measurements.custom[0].unit, 'cm');
});

test('filterOrdersForCustomer matches populated customer objects and raw ID strings', () => {
  const orders = [
    { _id: 'o1', customer: { _id: 'c1', name: 'A' } },
    { _id: 'o2', customer: 'c1' },
    { _id: 'o3', customer: { _id: 'c2', name: 'B' } },
    { _id: 'o4', customer: null },
  ];

  const matched = filterOrdersForCustomer(orders, 'c1');
  assert.deepStrictEqual(
    matched.map((o) => o._id),
    ['o1', 'o2']
  );
  assert.deepStrictEqual(filterOrdersForCustomer(orders, ''), []);
  assert.deepStrictEqual(filterOrdersForCustomer(null, 'c1'), []);
});

test('filterCustomersByQuery matches customer name and phone number case-insensitively', () => {
  const customers = [
    { _id: 'c1', name: 'Ama Mensah', phone: '024-555-0101', email: 'ama@example.com' },
    { _id: 'c2', name: 'Ama Owusu', phone: '+233 20 888 1234', email: '' },
    { _id: 'c3', name: 'Kofi Boateng', phone: '055 999 4411', email: 'kofi@example.com' },
  ];

  assert.strictEqual(filterCustomersByQuery(customers, '').length, 3);
  assert.strictEqual(filterCustomersByQuery(customers, '   ').length, 3);

  const byFirstName = filterCustomersByQuery(customers, 'ama');
  assert.deepStrictEqual(
    byFirstName.map((c) => c._id),
    ['c1', 'c2']
  );

  const byFullName = filterCustomersByQuery(customers, '  AMA OWUSU ');
  assert.deepStrictEqual(
    byFullName.map((c) => c._id),
    ['c2']
  );

  const byPhone = filterCustomersByQuery(customers, '888');
  assert.deepStrictEqual(
    byPhone.map((c) => c._id),
    ['c2']
  );

  const byDigitsOnly = filterCustomersByQuery(customers, '0245550101');
  assert.deepStrictEqual(
    byDigitsOnly.map((c) => c._id),
    ['c1']
  );

  assert.deepStrictEqual(filterCustomersByQuery(customers, 'Nonexistent'), []);
  assert.deepStrictEqual(filterCustomersByQuery(null, 'ama'), []);
});

test('getCustomerOptionLabel formats customer name and optional phone cleanly', () => {
  assert.strictEqual(
    getCustomerOptionLabel({ name: 'Ama Mensah', phone: '024-555-0101' }),
    'Ama Mensah • 024-555-0101'
  );
  assert.strictEqual(getCustomerOptionLabel({ name: 'Ama Mensah' }), 'Ama Mensah');
  assert.strictEqual(getCustomerOptionLabel(null), '');
});

console.log(`\n--- Summary: ${passed}/${total} tests passed ---\n`);
if (passed !== total) {
  process.exit(1);
}
