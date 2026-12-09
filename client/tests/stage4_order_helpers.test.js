/**
 * Stage 4A Automated Unit Tests: Order Helpers
 * Exercises runtime behavior of client/src/utils/orderHelpers.js:
 * - Date input conversions and orderDate fallback for legacy records
 * - Design reference URL validation (http/https only) and normalization
 * - Measurement snapshot cleaning with independent custom measurement units
 * - Specification change entry builder (only creates entry for non-blank text)
 */

import assert from 'assert';
import {
  GARMENT_CATEGORIES,
  VALID_ORDER_STATUSES,
  resolveOrderStatusFilter,
  buildStatusSearchParams,
  toDateInputValue,
  getTodayDateInputValue,
  getEffectiveOrderDate,
  isValidReferenceUrl,
  cleanDesignReferenceUrls,
  cleanMeasurementSnapshot,
  createSpecificationChangeEntry,
  getOrderRecipientInfo,
  getOrderGroupRef,
  buildGarmentOrderPayload,
  createBlankGarmentEntry,
  validateGarmentEntry,
} from '../src/utils/orderHelpers.js';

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

console.log('\n--- Stage 4A Order Helpers Unit Tests ---\n');

test('GARMENT_CATEGORIES matches the 7 frozen schema categories', () => {
  assert.deepStrictEqual(GARMENT_CATEGORIES, [
    'Dress',
    'Suit',
    'Skirt',
    'Trousers',
    'Blouse',
    'Traditional/Ceremonial',
    'Other',
  ]);
});

test('toDateInputValue and getTodayDateInputValue format dates safely', () => {
  assert.strictEqual(toDateInputValue('2026-11-25T14:00:00.000Z'), '2026-11-25');
  assert.strictEqual(toDateInputValue(null), '');
  assert.strictEqual(toDateInputValue('not-a-date'), '');
  assert.match(getTodayDateInputValue(), /^\d{4}-\d{2}-\d{2}$/);
});

test('getEffectiveOrderDate prefers production.orderDate and falls back to createdAt', () => {
  assert.strictEqual(
    getEffectiveOrderDate({
      createdAt: '2026-11-20T10:00:00.000Z',
      production: { orderDate: '2026-11-18T00:00:00.000Z' },
    }),
    '2026-11-18T00:00:00.000Z'
  );
  assert.strictEqual(
    getEffectiveOrderDate({
      createdAt: '2026-11-20T10:00:00.000Z',
      production: { deadline: '2026-12-01' },
    }),
    '2026-11-20T10:00:00.000Z'
  );
  assert.strictEqual(getEffectiveOrderDate(null), null);
});

test('isValidReferenceUrl accepts http/https URLs and rejects unsafe or malformed URLs', () => {
  assert.strictEqual(isValidReferenceUrl('https://example.com/gown.jpg'), true);
  assert.strictEqual(isValidReferenceUrl('http://atelier.local/ref'), true);
  assert.strictEqual(isValidReferenceUrl('javascript:alert(1)'), false);
  assert.strictEqual(isValidReferenceUrl('not a url'), false);
  assert.strictEqual(isValidReferenceUrl(''), false);
});

test('cleanDesignReferenceUrls trims labels/urls and drops blank rows', () => {
  const cleaned = cleanDesignReferenceUrls([
    { _id: 'r1', label: ' Back drape ', url: ' https://example.com/back.png ' },
    { label: 'Missing URL', url: '   ' },
    { label: '', url: 'https://example.com/front.png' },
  ]);
  assert.deepStrictEqual(cleaned, [
    { _id: 'r1', label: 'Back drape', url: 'https://example.com/back.png' },
    { label: '', url: 'https://example.com/front.png' },
  ]);
});

test('cleanMeasurementSnapshot filters invalid custom rows and preserves independent units', () => {
  const cleaned = cleanMeasurementSnapshot({
    unit: 'inches',
    standard: { bust: 35, waist: null },
    custom: [
      { _id: 'c1', label: ' Cross Back ', value: '38', unit: 'cm' },
      { label: ' ', value: 12, unit: 'inches' },
      { label: 'Wrist', value: '', unit: 'inches' },
      { label: 'Bicep', value: 11 },
    ],
    notes: ' Added ease for lining ',
  });

  assert.strictEqual(cleaned.unit, 'inches');
  assert.deepStrictEqual(cleaned.standard, { bust: 35, waist: null });
  assert.strictEqual(cleaned.notes, 'Added ease for lining');
  assert.deepStrictEqual(cleaned.custom, [
    { _id: 'c1', label: 'Cross Back', value: 38, unit: 'cm' },
    { label: 'Bicep', value: 11, unit: 'inches' },
  ]);
});

test('createSpecificationChangeEntry returns null for empty text and trims valid text', () => {
  assert.strictEqual(createSpecificationChangeEntry('   '), null);
  assert.strictEqual(createSpecificationChangeEntry(null), null);
  const d = new Date('2026-11-25T12:00:00.000Z');
  assert.deepStrictEqual(
    createSpecificationChangeEntry('  Shortened sleeve by 1cm  ', d),
    { date: d, text: 'Shortened sleeve by 1cm' }
  );
});

test('resolveOrderStatusFilter accepts frozen statuses and safely defaults invalid params to all', () => {
  assert.deepStrictEqual(VALID_ORDER_STATUSES, [
    'preparing',
    'in_progress',
    'fitting_adjustments',
    'completed',
  ]);
  assert.strictEqual(resolveOrderStatusFilter('completed'), 'completed');
  assert.strictEqual(resolveOrderStatusFilter('in_progress'), 'in_progress');
  assert.strictEqual(resolveOrderStatusFilter('preparing'), 'preparing');
  assert.strictEqual(resolveOrderStatusFilter('fitting_adjustments'), 'fitting_adjustments');
  assert.strictEqual(resolveOrderStatusFilter('cutting'), 'all');
  assert.strictEqual(resolveOrderStatusFilter(''), 'all');
  assert.strictEqual(resolveOrderStatusFilter(null), 'all');
  assert.strictEqual(resolveOrderStatusFilter(undefined), 'all');
});

test('buildStatusSearchParams synchronizes URLSearchParams cleanly for status filters', () => {
  const initial = new URLSearchParams('status=preparing');
  const nextCompleted = buildStatusSearchParams(initial, 'completed');
  assert.strictEqual(nextCompleted.get('status'), 'completed');

  const nextAll = buildStatusSearchParams(nextCompleted, 'all');
  assert.strictEqual(nextAll.has('status'), false);

  const nextInvalid = buildStatusSearchParams(nextCompleted, 'invalid_status');
  assert.strictEqual(nextInvalid.has('status'), false);
});

test('getOrderRecipientInfo resolves linked Customer, non-profile recipient, and fallback cleanly', () => {
  const linked = getOrderRecipientInfo({
    customer: { _id: 'c1', name: 'Adeline', phone: '555-0100', email: 'a@example.com' },
    recipient: { name: 'Ignored' },
  });
  assert.strictEqual(linked.isLinkedCustomer, true);
  assert.strictEqual(linked.customerId, 'c1');
  assert.strictEqual(linked.name, 'Adeline');

  const adhoc = getOrderRecipientInfo({
    customer: null,
    recipient: { name: '  Claire Martin ', phone: '555-0200', notes: 'Bridesmaid' },
  });
  assert.strictEqual(adhoc.isLinkedCustomer, false);
  assert.strictEqual(adhoc.customerId, null);
  assert.strictEqual(adhoc.name, 'Claire Martin');
  assert.strictEqual(adhoc.notes, 'Bridesmaid');

  const empty = getOrderRecipientInfo({});
  assert.strictEqual(empty.name, 'Unassigned Customer');
});

test('getOrderGroupRef returns parent request summary when populated and null otherwise', () => {
  assert.strictEqual(getOrderGroupRef({ orderGroup: null }), null);
  assert.deepStrictEqual(
    getOrderGroupRef({
      orderGroup: { _id: 'g1', title: 'Dupont Wedding', requestNumber: 'REQ-1001' },
    }),
    { _id: 'g1', title: 'Dupont Wedding', requestNumber: 'REQ-1001' }
  );
});

test('buildGarmentOrderPayload isolates measurements for linked vs non-profile recipients', () => {
  const customerMap = {
    c1: {
      _id: 'c1',
      measurements: { unit: 'inches', standard: { bust: 36 }, custom: [], notes: 'Primary' },
    },
  };

  const linkedPayload = buildGarmentOrderPayload(
    {
      recipientMode: 'customer',
      customerId: 'c1',
      garment: { title: 'Silk Gown', category: 'Dress' },
      orderDate: '2026-11-20',
      initialSpecNote: '  Extra hem  ',
    },
    customerMap
  );
  assert.strictEqual(linkedPayload.customerId, 'c1');
  assert.strictEqual(linkedPayload.measurementSnapshot.standard.bust, 36);
  assert.strictEqual(linkedPayload.specificationHistory.length, 1);

  const nonProfilePayload = buildGarmentOrderPayload(
    {
      recipientMode: 'recipient',
      customerId: 'c1',
      recipient: { name: 'Claire', phone: '555-9000' },
      measurementSnapshot: { unit: 'cm', standard: { bust: 84 }, custom: [] },
      garment: { title: 'Bridesmaid Dress', category: 'Dress' },
      initialSpecNote: '   ',
    },
    customerMap
  );
  assert.strictEqual(nonProfilePayload.customerId, undefined);
  assert.strictEqual(nonProfilePayload.recipient.name, 'Claire');
  assert.strictEqual(nonProfilePayload.measurementSnapshot.unit, 'cm');
  assert.strictEqual(nonProfilePayload.measurementSnapshot.standard.bust, 84);
  assert.strictEqual(nonProfilePayload.specificationHistory.length, 0);
});

test('validateGarmentEntry enforces garment title, recipient selection, and reference URL safety', () => {
  const blank = createBlankGarmentEntry('2026-11-25');
  assert.match(validateGarmentEntry(blank, 'c1', 'Garment 1'), /Garment name is required/);

  blank.garment.title = 'Evening Gown';
  assert.strictEqual(validateGarmentEntry(blank, 'c1', 'Garment 1'), '');

  blank.recipientMode = 'recipient';
  assert.match(validateGarmentEntry(blank, 'c1', 'Garment 1'), /recipient's name/);

  blank.recipient.name = 'Claire';
  assert.strictEqual(validateGarmentEntry(blank, 'c1', 'Garment 1'), '');

  blank.refs = [{ label: 'Bad', url: 'javascript:alert(1)' }];
  assert.match(validateGarmentEntry(blank, 'c1', 'Garment 1'), /http:\/\/ or https:\/\//);
});

console.log(`\n--- Summary: ${passed}/${total} tests passed ---\n`);
if (passed !== total) {
  process.exit(1);
}
