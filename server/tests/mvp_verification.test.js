/**
 * FashionOrder Frozen MVP Complete Verification Test Suite
 *
 * Comprehensive end-to-end unit and integration test suite covering:
 * 1. Customer CRUD (name, phone, standard measurements, custom measurements with independent units)
 * 2. Customer Search (regex safety on phone numbers and special characters)
 * 3. Customer Deletion Protection (prevent delete if active orders exist)
 * 4. Order Generation & Schema (FO-XXXX pattern, duplicate candidate collision handling)
 * 5. Order Creation & Specification History (persisting initial change logs)
 * 6. Order Full Editing (garment specifications, dates, references, snapshot)
 * 7. Specification Change History Append (chronological logging without overwrite)
 * 8. Measurement Snapshot Isolation (bidirectional non-mutation between order and customer)
 * 9. Production Status Transitions (strictly enforcing preparing, in_progress, fitting_adjustments, completed)
 * 10. Order Deletion
 *
 * Runs 100% in-memory without external database connections.
 */

const assert = require('assert');
const mongoose = require('mongoose');
const { escapeRegex } = require('../utils/regex');
const Customer = require('../models/Customer');
const Order = require('../models/Order');
const OrderGroup = require('../models/OrderGroup');
const customerController = require('../controllers/customerController');
const orderController = require('../controllers/orderController');

const mockOwnerId = new mongoose.Types.ObjectId();
const authUser = { _id: mockOwnerId };

let totalTests = 0;
let passedTests = 0;

function runSyncTest(name, fn) {
  totalTests++;
  try {
    fn();
    passedTests++;
    console.log(`  ✓ PASS: ${name}`);
  } catch (err) {
    console.error(`  ✗ FAIL: ${name}`);
    console.error(err);
    process.exitCode = 1;
  }
}

async function runAsyncTest(name, fn) {
  totalTests++;
  try {
    await fn();
    passedTests++;
    console.log(`  ✓ PASS: ${name}`);
  } catch (err) {
    console.error(`  ✗ FAIL: ${name}`);
    console.error(err);
    process.exitCode = 1;
  }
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

async function runAllTests() {
  console.log('\n======================================================');
  console.log('   FashionOrder Frozen MVP Complete Verification');
  console.log('======================================================\n');

  // --- SECTION 1: Customer Schema & Custom Measurements ---
  console.log('--- 1. Customer Schema & Measurements ---');

  await runAsyncTest('Customer schema validates required fields and accepts custom measurements with independent units', async () => {
    const cust = new Customer({
      owner: mockOwnerId,
      name: 'Genevieve Moreau',
      phone: '+33 1 42 68 55 00',
      email: 'genevieve@example.fr',
      notes: 'Prefers fitting appointments in late afternoon',
      measurements: {
        unit: 'cm',
        standard: { bust: 88, waist: 68, hips: 94 },
        custom: [
          { label: 'Nape to Waist', value: 41, unit: 'cm' },
          { label: 'Bicep', value: 11.5, unit: 'inches' }, // independent unit
        ],
        notes: 'Sloping left shoulder by 0.5cm',
      },
    });

    await cust.validate();
    assert.strictEqual(cust.name, 'Genevieve Moreau');
    assert.strictEqual(cust.measurements.unit, 'cm');
    assert.strictEqual(cust.measurements.standard.bust, 88);
    assert.strictEqual(cust.measurements.custom.length, 2);
    assert.strictEqual(cust.measurements.custom[0].unit, 'cm');
    assert.strictEqual(cust.measurements.custom[1].unit, 'inches');
  });

  await runAsyncTest('Customer schema rejects missing required fields and invalid custom measurements', async () => {
    const missingPhone = new Customer({ owner: mockOwnerId, name: 'No Phone' });
    let phoneErr = false;
    try {
      await missingPhone.validate();
    } catch {
      phoneErr = true;
    }
    assert.ok(phoneErr, 'Must reject customer without phone');

    const badCustom = new Customer({
      owner: mockOwnerId,
      name: 'Valid Name',
      phone: '123456',
      measurements: {
        custom: [{ label: '', value: 10, unit: 'inches' }],
      },
    });
    let customErr = false;
    try {
      await badCustom.validate();
    } catch {
      customErr = true;
    }
    assert.ok(customErr, 'Must reject custom measurement without label');
  });

  // --- SECTION 2: Customer Controller CRUD & Search ---
  console.log('\n--- 2. Customer Controller CRUD & Search ---');

  await runAsyncTest('customerController.create validates input and saves profile', async () => {
    const resBad = createMockRes();
    await customerController.create({ user: authUser, body: { name: '', phone: '' } }, resBad, () => {});
    assert.strictEqual(resBad.statusCode, 400);

    const origCreate = Customer.create;
    Customer.create = async (payload) => ({ _id: new mongoose.Types.ObjectId(), ...payload });
    try {
      const resGood = createMockRes();
      await customerController.create(
        { user: authUser, body: { name: 'Adeline Dupont', phone: '+1 (555) 234-5678' } },
        resGood,
        () => {}
      );
      assert.strictEqual(resGood.statusCode, 201);
      assert.strictEqual(resGood.body.data.name, 'Adeline Dupont');
      assert.strictEqual(String(resGood.body.data.owner), String(mockOwnerId));
    } finally {
      Customer.create = origCreate;
    }
  });

  await runAsyncTest('customerController.list safely handles special characters in phone search', async () => {
    const origFind = Customer.find;
    let queryReceived = null;
    Customer.find = (q) => {
      queryReceived = q;
      return { sort: () => [] };
    };

    try {
      const res = createMockRes();
      let nextCalled = false;
      await customerController.list({ user: authUser, query: { search: '+1 (555) 234' } }, res, (err) => {
        if (err) nextCalled = true;
      });

      assert.strictEqual(nextCalled, false, 'Search must not throw regex error');
      assert.strictEqual(res.statusCode, 200);
      assert.strictEqual(String(queryReceived.owner), String(mockOwnerId));
      assert.ok(queryReceived.$or);
      const phoneReg = queryReceived.$or.find((f) => f.phone)?.phone;
      assert.ok(phoneReg instanceof RegExp);
      assert.ok(phoneReg.test('+1 (555) 234'));
    } finally {
      Customer.find = origFind;
    }
  });

  await runAsyncTest('customerController.remove enforces order deletion protection (409 Conflict)', async () => {
    const origFindOne = Customer.findOne;
    const origCount = Order.countDocuments;
    const mockCustId = new mongoose.Types.ObjectId().toString();
    Customer.findOne = async (filter) => {
      assert.strictEqual(String(filter.owner), String(mockOwnerId));
      return { _id: mockCustId, owner: mockOwnerId };
    };
    Order.countDocuments = async (filter) => {
      assert.strictEqual(String(filter.owner), String(mockOwnerId));
      return 1;
    };

    try {
      const res = createMockRes();
      await customerController.remove(
        { user: authUser, params: { id: mockCustId } },
        res,
        () => {}
      );
      assert.strictEqual(res.statusCode, 409);
      assert.match(res.body.message, /garment orders/);
    } finally {
      Customer.findOne = origFindOne;
      Order.countDocuments = origCount;
    }
  });

  // --- SECTION 3: Order Number Generation & Collision Safety ---
  console.log('\n--- 3. Order Number Generation & Collision Safety ---');

  await runAsyncTest('Order schema auto-generates FO-XXXX orderNumber pattern', async () => {
    const order = new Order({
      owner: mockOwnerId,
      customer: new mongoose.Types.ObjectId(),
      garment: { title: 'Silk Gown' },
    });
    await order.validate();
    assert.ok(order.orderNumber);
    assert.match(order.orderNumber, /^FO-\d{4,}/);
  });

  await runAsyncTest('Order schema retries on candidate collision when connected', async () => {
    const origFindOne = Order.findOne;
    const origReadyState = mongoose.connection.readyState;
    mongoose.connection.readyState = 1;

    let calls = 0;
    Order.findOne = (query) => {
      calls++;
      return {
        lean: async () => (calls <= 2 ? { orderNumber: query.orderNumber } : null),
      };
    };

    try {
      const order = new Order({
        owner: mockOwnerId,
        customer: new mongoose.Types.ObjectId(),
        garment: { title: 'Tuxedo' },
      });
      await order.validate();
      assert.ok(order.orderNumber);
      assert.ok(calls >= 3, 'Must have retried after detecting collision');
    } finally {
      Order.findOne = origFindOne;
      mongoose.connection.readyState = origReadyState;
    }
  });

  // --- SECTION 4: Order Creation & Specification History ---
  console.log('\n--- 4. Order Creation & Initial History ---');

  await runAsyncTest('orderController.create copies customer measurements and stores specificationHistory', async () => {
    const mockCustId = new mongoose.Types.ObjectId();
    const origFindOne = Customer.findOne;
    const origCreate = Order.create;

    Customer.findOne = async (filter) => {
      assert.strictEqual(String(filter.owner), String(mockOwnerId));
      return {
        _id: mockCustId,
        owner: mockOwnerId,
        name: 'Adeline Dupont',
        measurements: {
          unit: 'inches',
          standard: { bust: 36, waist: 28, hips: 38 },
          custom: [{ label: 'Wrist', value: 6.5, unit: 'inches' }],
        },
      };
    };

    let createdDoc = null;
    Order.create = async (payload) => {
      createdDoc = payload;
      return {
        ...payload,
        _id: new mongoose.Types.ObjectId(),
        populate: async () => ({ ...payload, customer: { _id: mockCustId, name: 'Adeline Dupont' } }),
      };
    };

    try {
      const req = {
        user: authUser,
        body: {
          customerId: mockCustId.toString(),
          garment: {
            title: 'Bias Cut Evening Dress',
            category: 'Dress',
            description: 'Silk crepe de chine floor length',
            fabricDetails: '100% Silk Crepe',
          },
          production: { deadline: '2026-12-20', status: 'preparing' },
          specificationHistory: [{ text: 'Agreed 1 inch extra hem allowance' }],
        },
      };

      const res = createMockRes();
      await orderController.create(req, res, () => {});

      assert.strictEqual(res.statusCode, 201);
      assert.strictEqual(String(createdDoc.owner), String(mockOwnerId));
      assert.strictEqual(createdDoc.garment.title, 'Bias Cut Evening Dress');
      assert.strictEqual(createdDoc.measurementSnapshot.standard.bust, 36);
      assert.strictEqual(createdDoc.measurementSnapshot.custom[0].label, 'Wrist');
      assert.strictEqual(createdDoc.specificationHistory.length, 1);
      assert.strictEqual(createdDoc.specificationHistory[0].text, 'Agreed 1 inch extra hem allowance');
    } finally {
      Customer.findOne = origFindOne;
      Order.create = origCreate;
    }
  });

  // --- SECTION 5: Full Order Editing & Specification History Append ---
  console.log('\n--- 5. Full Order Editing & History Appending ---');

  await runAsyncTest('orderController.update saves all garment specs and appends specification history', async () => {
    const mockOrderId = new mongoose.Types.ObjectId().toString();
    const origFindOne = Order.findOne;

    const mockOrder = {
      _id: mockOrderId,
      owner: mockOwnerId,
      garment: { title: 'Old Title', category: 'Dress' },
      production: { status: 'preparing', deadline: null, fittingDate: null },
      specificationHistory: [{ date: new Date('2026-11-20'), text: 'Initial design agreed' }],
      measurementSnapshot: { unit: 'inches', standard: { bust: 34 }, custom: [] },
      designReferences: { urls: [], notes: '' },
      save: async function () {
        return this;
      },
      populate: async function () {
        return this;
      },
    };

    Order.findOne = async (filter) => {
      assert.strictEqual(String(filter.owner), String(mockOwnerId));
      return mockOrder;
    };

    try {
      const req = {
        user: authUser,
        params: { id: mockOrderId },
        body: {
          garment: {
            title: 'Refined Evening Gown',
            category: 'Dress',
            description: 'French seams and cowl back',
            fabricDetails: 'Silk Charmeuse 19mm',
          },
          production: {
            deadline: new Date('2026-12-15'),
            fittingDate: new Date('2026-12-05'),
          },
          designReferences: {
            urls: [{ label: 'Neckline sketch', url: 'https://example.com/sketch.png' }],
            notes: 'Hand-rolled hem requested',
          },
          specificationHistory: {
            date: new Date('2026-11-21'),
            text: 'Client requested cowl drape lowered by 2 inches',
          },
        },
      };

      const res = createMockRes();
      await orderController.update(req, res, () => {});

      assert.strictEqual(res.statusCode, 200);
      assert.strictEqual(mockOrder.garment.title, 'Refined Evening Gown');
      assert.strictEqual(mockOrder.garment.fabricDetails, 'Silk Charmeuse 19mm');
      assert.strictEqual(mockOrder.designReferences.urls.length, 1);
      assert.strictEqual(mockOrder.specificationHistory.length, 2);
      assert.strictEqual(mockOrder.specificationHistory[0].text, 'Initial design agreed');
      assert.strictEqual(
        mockOrder.specificationHistory[1].text,
        'Client requested cowl drape lowered by 2 inches'
      );
    } finally {
      Order.findOne = origFindOne;
    }
  });

  // --- SECTION 6: Measurement Snapshot Isolation ---
  console.log('\n--- 6. Measurement Snapshot Isolation ---');

  await runAsyncTest('Snapshot Isolation: editing order snapshot never alters customer profile measurements', async () => {
    const customerProfile = {
      _id: new mongoose.Types.ObjectId(),
      owner: mockOwnerId,
      name: 'Adeline Dupont',
      measurements: {
        unit: 'inches',
        standard: { bust: 34, waist: 26, hips: 36 },
        custom: [{ label: 'Nape to Waist', value: 16, unit: 'inches' }],
      },
    };

    const orderDoc = {
      _id: new mongoose.Types.ObjectId(),
      owner: mockOwnerId,
      customer: customerProfile._id,
      garment: { title: 'Winter Coat' },
      measurementSnapshot: JSON.parse(JSON.stringify(customerProfile.measurements)),
      save: async function () {
        return this;
      },
      populate: async function () {
        return { ...this, customer: customerProfile };
      },
    };

    const origFindOne = Order.findOne;
    Order.findOne = async (filter) => {
      assert.strictEqual(String(filter.owner), String(mockOwnerId));
      return orderDoc;
    };

    try {
      // Tailor alters order snapshot (adding ease for heavy wool lining)
      const req = {
        user: authUser,
        params: { id: orderDoc._id.toString() },
        body: {
          measurementSnapshot: {
            unit: 'inches',
            standard: { bust: 38, waist: 30, hips: 40 }, // altered for this garment
            custom: [{ label: 'Nape to Waist', value: 16.5, unit: 'inches' }],
            notes: 'Added 4 inches ease for coat layering',
          },
        },
      };

      const res = createMockRes();
      await orderController.update(req, res, () => {});

      assert.strictEqual(res.statusCode, 200);
      assert.strictEqual(orderDoc.measurementSnapshot.standard.bust, 38);

      // Customer profile must remain strictly unmutated
      assert.strictEqual(customerProfile.measurements.standard.bust, 34);
      assert.strictEqual(customerProfile.measurements.standard.waist, 26);
      assert.strictEqual(customerProfile.measurements.standard.hips, 36);
      assert.strictEqual(customerProfile.measurements.custom[0].value, 16);
    } finally {
      Order.findOne = origFindOne;
    }
  });

  // --- SECTION 7: Production Status Transitions ---
  console.log('\n--- 7. Production Status Transitions ---');

  await runAsyncTest('orderController.status enforces strictly the 4 frozen production statuses', async () => {
    // Legacy / invalid status
    const resBad = createMockRes();
    await orderController.status(
      { user: authUser, params: { id: '123' }, body: { status: 'cutting' } },
      resBad,
      () => {}
    );
    assert.strictEqual(resBad.statusCode, 400);
    assert.strictEqual(resBad.body.message, 'Invalid production status');

    // Valid frozen MVP status
    const origFindOneAndUpdate = Order.findOneAndUpdate;
    Order.findOneAndUpdate = (filter, update) => {
      assert.strictEqual(String(filter.owner), String(mockOwnerId));
      assert.strictEqual(update['production.status'], 'in_progress');
      return {
        populate: async () => ({ _id: filter._id, production: { status: 'in_progress' } }),
      };
    };

    try {
      const resGood = createMockRes();
      await orderController.status(
        { user: authUser, params: { id: '123' }, body: { status: 'in_progress' } },
        resGood,
        () => {}
      );
      assert.strictEqual(resGood.statusCode, 200);
      assert.strictEqual(resGood.body.data.production.status, 'in_progress');
    } finally {
      Order.findOneAndUpdate = origFindOneAndUpdate;
    }
  });

  // --- SECTION 8: Order Deletion ---
  console.log('\n--- 8. Order Deletion ---');

  await runAsyncTest('orderController.remove cleanly deletes garment order', async () => {
    const origDelete = Order.findOneAndDelete;
    const mockId = new mongoose.Types.ObjectId().toString();
    let deletedId = null;

    Order.findOneAndDelete = async (filter) => {
      assert.strictEqual(String(filter.owner), String(mockOwnerId));
      deletedId = filter._id;
      return { _id: filter._id };
    };

    try {
      const res = createMockRes();
      await orderController.remove({ user: authUser, params: { id: mockId } }, res, () => {});
      assert.strictEqual(res.statusCode, 200);
      assert.strictEqual(deletedId, mockId);
      assert.strictEqual(res.body.message, 'Order deleted');
    } finally {
      Order.findOneAndDelete = origDelete;
    }
  });

  // --- Final Summary ---
  console.log('\n======================================================');
  console.log(`   Verification Summary: ${passedTests}/${totalTests} tests passed`);
  console.log('======================================================\n');
  if (passedTests === totalTests) {
    console.log('✓ All Frozen MVP verification tests PASSED!\n');
    process.exit(0);
  } else {
    process.exit(1);
  }
}

runAllTests();

