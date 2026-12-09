/**
 * Stage 4A Automated Server Tests: Order Date, Snapshot Cloning & Append-Only Spec History
 * Verifies:
 * 1. Order schema defaults production.orderDate and accepts backdated orderDate values.
 * 2. orderController.create deep-clones customer measurements when measurementSnapshot is omitted.
 * 3. orderController.update updates production.orderDate and rejects empty garment.title.
 * 4. orderController.update appends specificationHistory entries strictly without overwriting prior history.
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

async function run() {
  console.log('\n--- Starting Stage 4A Server Order Integrity Tests ---\n');

  await runAsyncTest('Order schema sets default production.orderDate and accepts backdated dates', async () => {
    const defaultOrder = new Order({
      owner: mockOwnerId,
      customer: new mongoose.Types.ObjectId(),
      garment: { title: 'Silk Dress' },
    });
    await defaultOrder.validate();
    assert.ok(defaultOrder.production.orderDate instanceof Date);

    const backdated = new Date('2026-10-15T00:00:00.000Z');
    const backdatedOrder = new Order({
      owner: mockOwnerId,
      customer: new mongoose.Types.ObjectId(),
      garment: { title: 'Wool Suit' },
      production: { orderDate: backdated },
    });
    await backdatedOrder.validate();
    assert.strictEqual(backdatedOrder.production.orderDate.toISOString(), backdated.toISOString());
  });

  await runAsyncTest('orderController.create deep-clones customer measurements into snapshot', async () => {
    const origFindOne = Customer.findOne;
    const origCreate = Order.create;
    const custId = new mongoose.Types.ObjectId();

    const customerMeasurements = {
      unit: 'inches',
      standard: { bust: 34, waist: 26 },
      custom: [{ label: 'Bicep', value: 11, unit: 'inches' }],
      notes: 'Base posture note',
    };

    Customer.findOne = async (filter) => {
      assert.strictEqual(String(filter.owner), String(mockOwnerId));
      return {
        _id: custId,
        owner: mockOwnerId,
        name: 'Adeline',
        measurements: customerMeasurements,
      };
    };

    let capturedPayload = null;
    Order.create = async (payload) => {
      capturedPayload = payload;
      return {
        ...payload,
        _id: new mongoose.Types.ObjectId(),
        populate: async () => payload,
      };
    };

    try {
      const req = {
        user: authUser,
        body: {
          customerId: custId.toString(),
          garment: { title: 'Linen Blazer' },
          production: { orderDate: '2026-11-10' },
        },
      };
      const res = createMockRes();
      await orderController.create(req, res, () => {});

      assert.strictEqual(res.statusCode, 201);
      assert.strictEqual(String(capturedPayload.owner), String(mockOwnerId));
      assert.strictEqual(
        new Date(capturedPayload.production.orderDate).toISOString().slice(0, 10),
        '2026-11-10'
      );

      // Mutating customer source measurements after creation must not affect captured snapshot
      customerMeasurements.standard.bust = 99;
      customerMeasurements.custom[0].value = 99;
      assert.strictEqual(capturedPayload.measurementSnapshot.standard.bust, 34);
      assert.strictEqual(capturedPayload.measurementSnapshot.custom[0].value, 11);
    } finally {
      Customer.findOne = origFindOne;
      Order.create = origCreate;
    }
  });

  await runAsyncTest('orderController.update appends specificationHistory even if array passed and preserves prior entries', async () => {
    const origFindOne = Order.findOne;
    const orderId = new mongoose.Types.ObjectId().toString();

    const existingOrder = {
      _id: orderId,
      owner: mockOwnerId,
      garment: { title: 'Silk Gown', category: 'Dress', description: '', fabricDetails: '' },
      production: { orderDate: new Date('2026-11-01'), deadline: null, fittingDate: null, status: 'preparing' },
      specificationHistory: [
        { date: new Date('2026-11-01'), text: 'Initial agreement' },
      ],
      save: async function () {
        return this;
      },
      populate: async function () {
        return this;
      },
    };

    Order.findOne = async (filter) => {
      assert.strictEqual(String(filter.owner), String(mockOwnerId));
      return existingOrder;
    };

    try {
      const res = createMockRes();
      await orderController.update(
        {
          user: authUser,
          params: { id: orderId },
          body: {
            production: { orderDate: '2026-11-03' },
            specificationHistory: [
              { text: '  Raised hemline by 1 inch  ' },
              { text: '   ' },
            ],
          },
        },
        res,
        () => {}
      );

      assert.strictEqual(res.statusCode, 200);
      assert.strictEqual(existingOrder.production.orderDate.toISOString().slice(0, 10), '2026-11-03');
      assert.strictEqual(existingOrder.specificationHistory.length, 2);
      assert.strictEqual(existingOrder.specificationHistory[0].text, 'Initial agreement');
      assert.strictEqual(existingOrder.specificationHistory[1].text, 'Raised hemline by 1 inch');
    } finally {
      Order.findOne = origFindOne;
    }
  });

  await runAsyncTest('orderController.update rejects blank garment.title', async () => {
    const origFindOne = Order.findOne;
    Order.findOne = async (filter) => {
      assert.strictEqual(String(filter.owner), String(mockOwnerId));
      return {
        _id: 'o1',
        owner: mockOwnerId,
        garment: { title: 'Existing' },
        production: {},
      };
    };

    try {
      const res = createMockRes();
      await orderController.update(
        { user: authUser, params: { id: 'o1' }, body: { garment: { title: '   ' } } },
        res,
        () => {}
      );
      assert.strictEqual(res.statusCode, 400);
      assert.match(res.body.message, /Garment name is required/);
    } finally {
      Order.findOne = origFindOne;
    }
  });

  console.log(`\n--- Summary: ${passed}/${total} tests passed ---\n`);
  process.exit(passed === total ? 0 : 1);
}

run();
