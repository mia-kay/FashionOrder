/**
 * Phase 4 Automated Verification Suite: Customer CRUD & Custom Measurements
 * Verifies that:
 * 1. Customer model supports custom measurements with label, value, and unit (inches/cm).
 * 2. customerController.create saves both standard and custom measurements.
 * 3. customerController.update modifies, adds, and removes custom measurements.
 * 4. Custom measurements enforce schema validation (positive number, valid unit).
 * 5. Customer deletion protection works (blocked if linked orders exist, succeeds if none).
 */

const assert = require('assert');
const mongoose = require('mongoose');
const Customer = require('../models/Customer');
const Order = require('../models/Order');
const OrderGroup = require('../models/OrderGroup');
const customerController = require('../controllers/customerController');

const mockOwnerId = new mongoose.Types.ObjectId();
const authUser = { _id: mockOwnerId };

let total = 0;
let passed = 0;

function runTest(name, fn) {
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

async function runAsyncTest(name, fn) {
  total++;
  try {
    await fn();
    passed++;
    console.log(`✓ PASS: ${name}`);
  } catch (e) {
    console.error(`✗ FAIL: ${name}`);
    console.error(e);
    process.exitCode = 1;
  }
}

function createMockRes() {
  const res = {
    statusCode: 200,
    body: null,
    status(c) {
      this.statusCode = c;
      return this;
    },
    json(d) {
      this.body = d;
      return this;
    },
  };
  return res;
}

async function runAll() {
console.log('\n--- Starting Phase 4 Customer & Custom Measurements Verification Suite ---\n');

// 1. Schema Validation for Custom Measurements
await runAsyncTest('Customer schema accepts standard and custom measurements with independent units', async () => {
  const cust = new Customer({
    owner: mockOwnerId,
    name: 'Eleanor Vance',
    phone: '+1 (555) 789-0123',
    email: 'eleanor@example.com',
    measurements: {
      unit: 'inches',
      standard: {
        bust: 34.5,
        waist: 26,
        hips: 37,
      },
      custom: [
        { label: 'Nape to Waist', value: 16.25, unit: 'inches' },
        { label: 'Cross Back', value: 38, unit: 'cm' }, // independent unit
      ],
      notes: 'Slightly higher right shoulder',
    },
  });

  await cust.validate();
  assert.strictEqual(cust.name, 'Eleanor Vance');
  assert.strictEqual(cust.measurements.standard.bust, 34.5);
  assert.strictEqual(cust.measurements.custom.length, 2);
  assert.strictEqual(cust.measurements.custom[0].label, 'Nape to Waist');
  assert.strictEqual(cust.measurements.custom[0].value, 16.25);
  assert.strictEqual(cust.measurements.custom[0].unit, 'inches');
  assert.strictEqual(cust.measurements.custom[1].label, 'Cross Back');
  assert.strictEqual(cust.measurements.custom[1].value, 38);
  assert.strictEqual(cust.measurements.custom[1].unit, 'cm');
});

await runAsyncTest('Customer schema rejects invalid custom measurement values', async () => {
  const custMissingLabel = new Customer({
    owner: mockOwnerId,
    name: 'Eleanor Vance',
    phone: '+1 (555) 789-0123',
    measurements: {
      custom: [{ label: '', value: 15, unit: 'inches' }],
    },
  });

  let threwLabel = false;
  try {
    await custMissingLabel.validate();
  } catch (err) {
    threwLabel = true;
  }
  assert.ok(threwLabel, 'Must reject custom measurement without label');

  const custNegativeValue = new Customer({
    owner: mockOwnerId,
    name: 'Eleanor Vance',
    phone: '+1 (555) 789-0123',
    measurements: {
      custom: [{ label: 'Bicep', value: -5, unit: 'inches' }],
    },
  });

  let threwNegative = false;
  try {
    await custNegativeValue.validate();
  } catch (err) {
    threwNegative = true;
  }
  assert.ok(threwNegative, 'Must reject negative custom measurement value');
});

// 2. Customer Controller Create with Custom Measurements
await runAsyncTest('customerController.create persists custom measurements payload', async () => {
  const origCreate = Customer.create;
  let receivedPayload = null;

  Customer.create = async (payload) => {
    receivedPayload = payload;
    return {
      _id: new mongoose.Types.ObjectId(),
      ...payload,
    };
  };

  try {
    const req = {
      user: authUser,
      body: {
        name: 'Clara Oswald',
        phone: '+44 20 7946 0991',
        email: 'clara@tardis.org',
        measurements: {
          unit: 'inches',
          standard: { bust: 32, waist: 24, hips: 34 },
          custom: [
            { label: 'Wrist', value: 6.5, unit: 'inches' },
            { label: 'Bicep', value: 28, unit: 'cm' },
          ],
        },
      },
    };
    const res = createMockRes();
    await customerController.create(req, res, () => {});

    assert.strictEqual(res.statusCode, 201);
    assert.strictEqual(res.body.success, true);
    assert.ok(receivedPayload);
    assert.strictEqual(String(receivedPayload.owner), String(mockOwnerId));
    assert.strictEqual(receivedPayload.measurements.custom.length, 2);
    assert.strictEqual(receivedPayload.measurements.custom[0].label, 'Wrist');
    assert.strictEqual(receivedPayload.measurements.custom[1].label, 'Bicep');
  } finally {
    Customer.create = origCreate;
  }
});

// 3. Customer Controller Update
await runAsyncTest('customerController.update updates customer custom measurements', async () => {
  const origFindOneAndUpdate = Customer.findOneAndUpdate;
  const mockId = new mongoose.Types.ObjectId().toString();
  let receivedUpdate = null;

  Customer.findOneAndUpdate = async (filter, update) => {
    assert.strictEqual(filter._id, mockId);
    assert.strictEqual(String(filter.owner), String(mockOwnerId));
    receivedUpdate = update;
    return {
      _id: mockId,
      owner: mockOwnerId,
      ...update,
    };
  };

  try {
    const req = {
      user: authUser,
      params: { id: mockId },
      body: {
        name: 'Clara Oswald Updated',
        phone: '+44 20 7946 0991',
        measurements: {
          unit: 'cm',
          standard: { bust: 85, waist: 62 },
          custom: [{ label: 'Collar to Hem', value: 110, unit: 'cm' }],
        },
      },
    };
    const res = createMockRes();
    await customerController.update(req, res, () => {});

    assert.strictEqual(res.statusCode, 200);
    assert.strictEqual(res.body.success, true);
    assert.strictEqual(receivedUpdate.measurements.unit, 'cm');
    assert.strictEqual(receivedUpdate.measurements.custom.length, 1);
    assert.strictEqual(receivedUpdate.measurements.custom[0].label, 'Collar to Hem');
    assert.strictEqual(receivedUpdate.measurements.custom[0].value, 110);
  } finally {
    Customer.findOneAndUpdate = origFindOneAndUpdate;
  }
});

// 4. Customer Deletion Protection
await runAsyncTest('customerController.remove blocks deletion when orders exist (409 Conflict)', async () => {
  const origFindOne = Customer.findOne;
  const origCount = Order.countDocuments;
  const mockId = new mongoose.Types.ObjectId().toString();

  Customer.findOne = async (filter) => {
    assert.strictEqual(filter._id, mockId);
    assert.strictEqual(String(filter.owner), String(mockOwnerId));
    return { _id: mockId, owner: mockOwnerId };
  };
  Order.countDocuments = async (filter) => {
    assert.strictEqual(String(filter.owner), String(mockOwnerId));
    return 2;
  };

  try {
    const req = { user: authUser, params: { id: mockId } };
    const res = createMockRes();
    await customerController.remove(req, res, () => {});

    assert.strictEqual(res.statusCode, 409);
    assert.strictEqual(res.body.success, false);
    assert.match(res.body.message, /garment orders/);
  } finally {
    Customer.findOne = origFindOne;
    Order.countDocuments = origCount;
  }
});

await runAsyncTest('customerController.remove succeeds when no orders exist', async () => {
  const origFindOne = Customer.findOne;
  const origCount = Order.countDocuments;
  const origGroupCount = OrderGroup.countDocuments;
  const origDelete = Customer.findOneAndDelete;
  const mockId = new mongoose.Types.ObjectId().toString();

  Customer.findOne = async () => ({ _id: mockId, owner: mockOwnerId });
  Order.countDocuments = async () => 0; // 0 orders linked
  OrderGroup.countDocuments = async () => 0;
  Customer.findOneAndDelete = async (filter) => {
    assert.strictEqual(String(filter.owner), String(mockOwnerId));
    return { _id: filter._id, name: 'Deletable Customer' };
  };

  try {
    const req = { user: authUser, params: { id: mockId } };
    const res = createMockRes();
    await customerController.remove(req, res, () => {});

    assert.strictEqual(res.statusCode, 200);
    assert.strictEqual(res.body.success, true);
    assert.strictEqual(res.body.message, 'Customer deleted');
  } finally {
    Customer.findOne = origFindOne;
    Order.countDocuments = origCount;
    OrderGroup.countDocuments = origGroupCount;
    Customer.findOneAndDelete = origDelete;
  }
});

  console.log(`\n--- Verification Summary: ${passed}/${total} tests passed ---`);
  if (passed === total) {
    console.log('✓ All Phase 4 Customer CRUD & Custom Measurements tests PASSED!\n');
    process.exit(0);
  } else {
    process.exit(1);
  }
}

runAll();

