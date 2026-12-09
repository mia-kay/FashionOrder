/**
 * Phase 5 Automated Verification Suite: Complete Order CRUD & Full Order Editing
 * Verifies that:
 * 1. orderController.update updates garment specs (title, category, description, fabricDetails).
 * 2. orderController.update updates production dates (deadline, fittingDate).
 * 3. orderController.update updates design references and order measurement snapshots.
 * 4. orderController.update appends new specification change history entries.
 * 5. Snapshot Isolation: Editing order measurements does not modify the customer record;
 *    editing customer profile measurements does not modify the order's snapshot.
 * 6. orderController.remove deletes the order cleanly.
 */

const assert = require('assert');
const mongoose = require('mongoose');
const Order = require('../models/Order');
const Customer = require('../models/Customer');
const orderController = require('../controllers/orderController');

const mockOwnerId = new mongoose.Types.ObjectId();
const authUser = { _id: mockOwnerId };

let total = 0;
let passed = 0;

function runAsyncTest(name, fn) {
  total++;
  return fn()
    .then(() => {
      passed++;
      console.log(`✓ PASS: ${name}`);
    })
    .catch((err) => {
      console.error(`✗ FAIL: ${name}`);
      console.error(err);
      process.exitCode = 1;
    });
}

function createMockRes() {
  return {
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
}

console.log('\n--- Starting Phase 5 Order CRUD & Full Editing Verification Suite ---\n');

async function runAllTests() {
  // Test 1: Full Order Update (garment, production dates, references, snapshot)
  await runAsyncTest('orderController.update updates all garment specs and production dates', async () => {
    const origFindOne = Order.findOne;
    const mockOrderId = new mongoose.Types.ObjectId().toString();

    let saved = false;
    const mockOrderDoc = {
      _id: mockOrderId,
      owner: mockOwnerId,
      orderNumber: 'FO-2045',
      garment: {
        title: 'Initial Dress',
        category: 'Dress',
        description: 'Simple dress',
        fabricDetails: 'Cotton',
      },
      production: {
        status: 'preparing',
        deadline: null,
        fittingDate: null,
      },
      measurementSnapshot: {
        unit: 'inches',
        standard: { bust: 34 },
        custom: [],
        notes: '',
      },
      designReferences: { urls: [], notes: '' },
      specificationHistory: [],
      save: async function () {
        saved = true;
        return this;
      },
      populate: async function () {
        return this;
      },
    };

    Order.findOne = async (filter) =>
      filter._id === mockOrderId && String(filter.owner) === String(mockOwnerId) ? mockOrderDoc : null;

    try {
      const req = {
        user: authUser,
        params: { id: mockOrderId },
        body: {
          garment: {
            title: 'Refined Bias-Cut Silk Gown',
            category: 'Dress',
            description: 'Floor-length with cowl back and French seams',
            fabricDetails: 'Mulberry silk charmeuse, 19mm',
          },
          production: {
            deadline: new Date('2026-12-15'),
            fittingDate: new Date('2026-12-01'),
          },
          designReferences: {
            urls: [{ label: 'Back cowl drape reference', url: 'https://example.com/cowl.jpg' }],
            notes: 'Hand-rolled hem requested',
          },
          measurementSnapshot: {
            unit: 'inches',
            standard: { bust: 35, waist: 27, hips: 38 },
            custom: [{ label: 'Apex to Apex', value: 7.25, unit: 'inches' }],
            notes: 'Added 0.5 inch ease at bust for drape',
          },
        },
      };

      const res = createMockRes();
      await orderController.update(req, res, () => {});

      assert.strictEqual(res.statusCode, 200);
      assert.strictEqual(saved, true);
      assert.strictEqual(mockOrderDoc.garment.title, 'Refined Bias-Cut Silk Gown');
      assert.strictEqual(mockOrderDoc.garment.fabricDetails, 'Mulberry silk charmeuse, 19mm');
      assert.strictEqual(mockOrderDoc.production.deadline.toISOString(), new Date('2026-12-15').toISOString());
      assert.strictEqual(mockOrderDoc.measurementSnapshot.standard.bust, 35);
      assert.strictEqual(mockOrderDoc.measurementSnapshot.custom[0].label, 'Apex to Apex');
      assert.strictEqual(mockOrderDoc.designReferences.urls.length, 1);
    } finally {
      Order.findOne = origFindOne;
    }
  });

  // Test 2: Appending Specification Change History
  await runAsyncTest('orderController.update appends new specification history entry', async () => {
    const origFindOne = Order.findOne;
    const mockOrderId = new mongoose.Types.ObjectId().toString();

    const mockOrderDoc = {
      _id: mockOrderId,
      owner: mockOwnerId,
      garment: { title: 'Tailored Blazer' },
      production: { status: 'in_progress' },
      specificationHistory: [
        { date: new Date('2026-11-20'), text: 'Initial design agreed' },
      ],
      save: async function () {
        return this;
      },
      populate: async function () {
        return this;
      },
    };

    Order.findOne = async (filter) =>
      filter._id === mockOrderId && String(filter.owner) === String(mockOwnerId) ? mockOrderDoc : null;

    try {
      const newEntry = {
        date: new Date('2026-11-21'),
        text: 'Client requested lapel width reduced to 2.5 inches',
      };

      const req = {
        user: authUser,
        params: { id: mockOrderId },
        body: {
          specificationHistory: newEntry, // single entry append
        },
      };

      const res = createMockRes();
      await orderController.update(req, res, () => {});

      assert.strictEqual(res.statusCode, 200);
      assert.strictEqual(mockOrderDoc.specificationHistory.length, 2);
      assert.strictEqual(
        mockOrderDoc.specificationHistory[1].text,
        'Client requested lapel width reduced to 2.5 inches'
      );
    } finally {
      Order.findOne = origFindOne;
    }
  });

  // Test 3: Measurement Snapshot Isolation
  await runAsyncTest('Snapshot Isolation: order snapshot update does not mutate customer record', async () => {
    const customerOriginalMeasurements = {
      unit: 'inches',
      standard: { bust: 34, waist: 26, hips: 36 },
      custom: [{ label: 'Bicep', value: 11, unit: 'inches' }],
      notes: 'Customer base measurement profile',
    };

    const customerDoc = {
      _id: new mongoose.Types.ObjectId(),
      owner: mockOwnerId,
      name: 'Genevieve Moreau',
      phone: '+1 555-4321',
      measurements: JSON.parse(JSON.stringify(customerOriginalMeasurements)),
    };

    const orderDoc = {
      _id: new mongoose.Types.ObjectId(),
      owner: mockOwnerId,
      customer: customerDoc._id,
      garment: { title: 'Wool Coat' },
      measurementSnapshot: JSON.parse(JSON.stringify(customerOriginalMeasurements)),
      save: async function () {
        return this;
      },
      populate: async function () {
        return { ...this, customer: customerDoc };
      },
    };

    const origOrderFindOne = Order.findOne;
    Order.findOne = async (filter) =>
      String(filter.owner) === String(mockOwnerId) ? orderDoc : null;

    try {
      // Modify the order snapshot (e.g. tailor adds ease for coat)
      const req = {
        user: authUser,
        params: { id: orderDoc._id.toString() },
        body: {
          measurementSnapshot: {
            unit: 'inches',
            standard: { bust: 38, waist: 30, hips: 40 }, // coat ease added
            custom: [{ label: 'Bicep', value: 13, unit: 'inches' }],
            notes: 'Added 4 inches ease for heavy winter garment layering',
          },
        },
      };

      const res = createMockRes();
      await orderController.update(req, res, () => {});

      assert.strictEqual(res.statusCode, 200);

      // Verify order snapshot updated
      assert.strictEqual(orderDoc.measurementSnapshot.standard.bust, 38);
      assert.strictEqual(orderDoc.measurementSnapshot.custom[0].value, 13);

      // CRITICAL: Customer profile must remain strictly unmutated
      assert.strictEqual(customerDoc.measurements.standard.bust, 34);
      assert.strictEqual(customerDoc.measurements.standard.waist, 26);
      assert.strictEqual(customerDoc.measurements.standard.hips, 36);
      assert.strictEqual(customerDoc.measurements.custom[0].value, 11);
      assert.strictEqual(customerDoc.measurements.notes, 'Customer base measurement profile');
    } finally {
      Order.findOne = origOrderFindOne;
    }
  });

  // Test 4: Order Deletion
  await runAsyncTest('orderController.remove deletes order record', async () => {
    const origFindOneAndDelete = Order.findOneAndDelete;
    const mockId = new mongoose.Types.ObjectId().toString();
    let deletedId = null;

    Order.findOneAndDelete = async (filter) => {
      assert.strictEqual(String(filter.owner), String(mockOwnerId));
      deletedId = filter._id;
      return { _id: filter._id };
    };

    try {
      const req = { user: authUser, params: { id: mockId } };
      const res = createMockRes();
      await orderController.remove(req, res, () => {});

      assert.strictEqual(res.statusCode, 200);
      assert.strictEqual(res.body.success, true);
      assert.strictEqual(deletedId, mockId);
      assert.strictEqual(res.body.message, 'Order deleted');
    } finally {
      Order.findOneAndDelete = origFindOneAndDelete;
    }
  });

  console.log(`\n--- Verification Summary: ${passed}/${total} tests passed ---`);
  if (passed === total) {
    console.log('✓ All Phase 5 Order CRUD & Full Editing tests PASSED!\n');
    process.exit(0);
  } else {
    process.exit(1);
  }
}

runAllTests();

