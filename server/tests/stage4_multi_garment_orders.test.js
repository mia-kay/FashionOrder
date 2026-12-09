/**
 * Stage 1 Backend Verification Suite: OrderGroup & Multi-Garment Customer Requests
 * Verifies:
 * 1. OrderGroup schema validation & REQ-XXXX requestNumber generation.
 * 2. Order schema supports either linked Customer OR non-profile recipient.name, rejecting when both missing.
 * 3. orderGroupController.create validates inputs, persists parent + mixed child orders with isolated snapshots,
 *    and rolls back cleanly if a child order write fails.
 * 4. orderController.list includes non-profile recipient.name and recipient.phone in search queries.
 * 5. orderController.update validates non-profile recipient updates.
 * 6. orderGroupController.remove blocks deletion (409) when child garments exist and succeeds when empty.
 * 7. customerController.remove blocks deletion (409) when referenced as OrderGroup.primaryCustomer.
 */

const assert = require('assert');
const mongoose = require('mongoose');
const OrderGroup = require('../models/OrderGroup');
const Order = require('../models/Order');
const Customer = require('../models/Customer');
const orderGroupController = require('../controllers/orderGroupController');
const orderController = require('../controllers/orderController');
const customerController = require('../controllers/customerController');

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

async function runAll() {
  console.log('\n--- Starting Stage 1 Multi-Garment OrderGroup Tests ---\n');

  await runAsyncTest('OrderGroup schema generates REQ-XXXX and requires primaryCustomer and title', async () => {
    const valid = new OrderGroup({
      owner: mockOwnerId,
      primaryCustomer: new mongoose.Types.ObjectId(),
      title: 'Dupont Family Wedding',
    });
    await valid.validate();
    assert.match(valid.requestNumber, /^REQ-\d{4,}/);

    const missingTitle = new OrderGroup({
      owner: mockOwnerId,
      primaryCustomer: new mongoose.Types.ObjectId(),
      title: '   ',
    });
    let threw = false;
    try {
      await missingTitle.validate();
    } catch {
      threw = true;
    }
    assert.ok(threw, 'OrderGroup must require title');
  });

  await runAsyncTest('Order schema accepts customer OR recipient.name and rejects when both missing', async () => {
    const withCustomer = new Order({
      owner: mockOwnerId,
      customer: new mongoose.Types.ObjectId(),
      garment: { title: 'Standalone Gown' },
    });
    await withCustomer.validate();

    const withRecipient = new Order({
      owner: mockOwnerId,
      customer: null,
      recipient: { name: 'Claire Martin', phone: '+1 555-2222' },
      garment: { title: 'Bridesmaid Dress' },
    });
    await withRecipient.validate();

    const withNeither = new Order({
      owner: mockOwnerId,
      customer: null,
      recipient: { name: '   ' },
      garment: { title: 'Orphan Garment' },
    });
    let threw = false;
    try {
      await withNeither.validate();
    } catch {
      threw = true;
    }
    assert.ok(threw, 'Order must reject missing customer and recipient.name');
  });

  await runAsyncTest('orderGroupController.create creates parent request + mixed child garments with isolated snapshots', async () => {
    const primaryId = new mongoose.Types.ObjectId();
    const otherCustId = new mongoose.Types.ObjectId();

    const origCustFindOne = Customer.findOne;
    const origGroupCreate = OrderGroup.create;
    const origOrderCreate = Order.create;

    const customersMap = {
      [String(primaryId)]: {
        _id: primaryId,
        owner: mockOwnerId,
        name: 'Adeline Dupont',
        measurements: { unit: 'inches', standard: { bust: 34 }, custom: [] },
      },
      [String(otherCustId)]: {
        _id: otherCustId,
        owner: mockOwnerId,
        name: 'Marie Dupont',
        measurements: { unit: 'cm', standard: { bust: 90, waist: 72 }, custom: [] },
      },
    };

    Customer.findOne = async (filter) => {
      assert.strictEqual(String(filter.owner), String(mockOwnerId));
      return customersMap[String(filter._id)] || null;
    };

    const createdGroupId = new mongoose.Types.ObjectId();
    OrderGroup.create = async (payload) => ({
      _id: createdGroupId,
      requestNumber: 'REQ-4521',
      ...payload,
      populate: async () => ({
        _id: createdGroupId,
        requestNumber: 'REQ-4521',
        ...payload,
        primaryCustomer: customersMap[String(payload.primaryCustomer)],
      }),
    });

    const createdOrders = [];
    Order.create = async (payload) => {
      const doc = {
        _id: new mongoose.Types.ObjectId(),
        orderNumber: `FO-${1000 + createdOrders.length}`,
        ...payload,
        populate: async () => ({
          ...doc,
          customer: payload.customer ? customersMap[String(payload.customer)] : null,
          orderGroup: { _id: createdGroupId, requestNumber: 'REQ-4521', title: 'Dupont Wedding' },
        }),
      };
      createdOrders.push(doc);
      return doc;
    };

    try {
      const req = {
        user: authUser,
        body: {
          primaryCustomerId: String(primaryId),
          title: 'Dupont Wedding',
          notes: 'Ivory palette',
          orders: [
            {
              customerId: String(otherCustId),
              garment: { title: 'Mother of Bride Suit', category: 'Suit' },
              production: { status: 'in_progress', deadline: '2026-12-10' },
            },
            {
              recipient: { name: 'Claire (Bridesmaid)', phone: '555-8888' },
              garment: { title: 'Silk Slip Dress', category: 'Dress' },
              measurementSnapshot: {
                unit: 'inches',
                standard: { bust: 32, waist: 25 },
                custom: [{ label: 'Hem Length', value: 42, unit: 'inches' }],
              },
              production: { status: 'preparing', fittingDate: '2026-12-01' },
            },
          ],
        },
      };

      const res = createMockRes();
      await orderGroupController.create(req, res, () => {});

      assert.strictEqual(res.statusCode, 201);
      assert.strictEqual(res.body.success, true);
      assert.strictEqual(res.body.data.garmentCount, 2);
      assert.strictEqual(res.body.data.orders.length, 2);
      assert.strictEqual(String(res.body.data.owner), String(mockOwnerId));

      // Child 1 got Marie's measurements, not Adeline's
      assert.strictEqual(String(createdOrders[0].owner), String(mockOwnerId));
      assert.strictEqual(createdOrders[0].measurementSnapshot.unit, 'cm');
      assert.strictEqual(createdOrders[0].measurementSnapshot.standard.bust, 90);
      assert.strictEqual(String(createdOrders[0].orderGroup), String(createdGroupId));

      // Child 2 has non-profile recipient and its own measurements (never Adeline's 34 bust)
      assert.strictEqual(String(createdOrders[1].owner), String(mockOwnerId));
      assert.strictEqual(createdOrders[1].customer, null);
      assert.strictEqual(createdOrders[1].recipient.name, 'Claire (Bridesmaid)');
      assert.strictEqual(createdOrders[1].measurementSnapshot.standard.bust, 32);
      assert.strictEqual(createdOrders[1].production.status, 'preparing');
    } finally {
      Customer.findOne = origCustFindOne;
      OrderGroup.create = origGroupCreate;
      Order.create = origOrderCreate;
    }
  });

  await runAsyncTest('orderGroupController.create rolls back group and created children on failure', async () => {
    const primaryId = new mongoose.Types.ObjectId();
    const origCustFindOne = Customer.findOne;
    const origGroupCreate = OrderGroup.create;
    const origOrderCreate = Order.create;
    const origOrderDelete = Order.findOneAndDelete;
    const origGroupDelete = OrderGroup.findOneAndDelete;

    Customer.findOne = async (filter) => {
      assert.strictEqual(String(filter.owner), String(mockOwnerId));
      return { _id: primaryId, owner: mockOwnerId, measurements: { unit: 'inches', standard: {} } };
    };
    const groupId = new mongoose.Types.ObjectId();
    OrderGroup.create = async (p) => ({ _id: groupId, ...p });

    let createCalls = 0;
    const firstOrderId = new mongoose.Types.ObjectId();
    Order.create = async () => {
      createCalls++;
      if (createCalls === 2) throw new Error('Simulated DB write error');
      return { _id: firstOrderId, populate: async () => ({ _id: firstOrderId }) };
    };

    const deletedOrders = [];
    const deletedGroups = [];
    Order.findOneAndDelete = async (filter) => {
      assert.strictEqual(String(filter.owner), String(mockOwnerId));
      deletedOrders.push(String(filter._id));
    };
    OrderGroup.findOneAndDelete = async (filter) => {
      assert.strictEqual(String(filter.owner), String(mockOwnerId));
      deletedGroups.push(String(filter._id));
    };

    let nextErr = null;
    try {
      await orderGroupController.create(
        {
          user: authUser,
          body: {
            primaryCustomerId: String(primaryId),
            title: 'Rollback Test',
            orders: [
              { customerId: String(primaryId), garment: { title: 'Garment 1' } },
              { recipient: { name: 'Guest' }, garment: { title: 'Garment 2' } },
            ],
          },
        },
        createMockRes(),
        (err) => {
          nextErr = err;
        }
      );

      assert.ok(nextErr);
      assert.deepStrictEqual(deletedOrders, [String(firstOrderId)]);
      assert.deepStrictEqual(deletedGroups, [String(groupId)]);
    } finally {
      Customer.findOne = origCustFindOne;
      OrderGroup.create = origGroupCreate;
      Order.create = origOrderCreate;
      Order.findOneAndDelete = origOrderDelete;
      OrderGroup.findOneAndDelete = origGroupDelete;
    }
  });

  await runAsyncTest('orderController.list searches non-profile recipient name and phone safely', async () => {
    const origCustFind = Customer.find;
    const origOrderFind = Order.find;
    let receivedFilter = null;

    Customer.find = () => ({ select: async () => [] });
    Order.find = (filter) => {
      receivedFilter = filter;
      return { populate: () => ({ sort: async () => [] }) };
    };

    try {
      const res = createMockRes();
      await orderController.list({ user: authUser, query: { search: 'Claire (555)' } }, res, () => {});
      assert.strictEqual(res.statusCode, 200);
      assert.strictEqual(String(receivedFilter.owner), String(mockOwnerId));
      const recNameReg = receivedFilter.$or.find((f) => f['recipient.name'])?.['recipient.name'];
      const recPhoneReg = receivedFilter.$or.find((f) => f['recipient.phone'])?.['recipient.phone'];
      assert.ok(recNameReg instanceof RegExp);
      assert.ok(recPhoneReg instanceof RegExp);
      assert.ok(recNameReg.test('Claire (555)'));
    } finally {
      Customer.find = origCustFind;
      Order.find = origOrderFind;
    }
  });

  await runAsyncTest('orderController.update allows editing non-profile recipient and rejects blank name', async () => {
    const origFindOne = Order.findOne;
    const doc = {
      _id: 'o1',
      owner: mockOwnerId,
      customer: null,
      recipient: { name: 'Claire', phone: '111', notes: '' },
      garment: { title: 'Dress' },
      production: {},
      save: async function () { return this; },
      populate: async function () { return this; },
    };
    Order.findOne = async (filter) => {
      assert.strictEqual(String(filter.owner), String(mockOwnerId));
      return doc;
    };

    try {
      const badRes = createMockRes();
      await orderController.update(
        { user: authUser, params: { id: 'o1' }, body: { recipient: { name: '  ' } } },
        badRes,
        () => {}
      );
      assert.strictEqual(badRes.statusCode, 400);

      const goodRes = createMockRes();
      await orderController.update(
        { user: authUser, params: { id: 'o1' }, body: { recipient: { name: 'Claire Martin', phone: '555-9999' } } },
        goodRes,
        () => {}
      );
      assert.strictEqual(goodRes.statusCode, 200);
      assert.strictEqual(doc.recipient.name, 'Claire Martin');
      assert.strictEqual(doc.recipient.phone, '555-9999');
    } finally {
      Order.findOne = origFindOne;
    }
  });

  await runAsyncTest('orderGroupController.remove blocks deletion (409) when child orders exist and succeeds when empty', async () => {
    const origFindOne = OrderGroup.findOne;
    const origCount = Order.countDocuments;
    const origDelete = OrderGroup.findOneAndDelete;

    OrderGroup.findOne = async (filter) => {
      assert.strictEqual(String(filter.owner), String(mockOwnerId));
      return { _id: filter._id, owner: mockOwnerId };
    };
    Order.countDocuments = async () => 2;
    try {
      const blockedRes = createMockRes();
      await orderGroupController.remove({ user: authUser, params: { id: 'g1' } }, blockedRes, () => {});
      assert.strictEqual(blockedRes.statusCode, 409);
      assert.match(blockedRes.body.message, /garment orders/);

      Order.countDocuments = async () => 0;
      OrderGroup.findOneAndDelete = async (filter) => {
        assert.strictEqual(String(filter.owner), String(mockOwnerId));
        return { _id: filter._id };
      };
      const okRes = createMockRes();
      await orderGroupController.remove({ user: authUser, params: { id: 'g1' } }, okRes, () => {});
      assert.strictEqual(okRes.statusCode, 200);
      assert.strictEqual(okRes.body.success, true);
    } finally {
      OrderGroup.findOne = origFindOne;
      Order.countDocuments = origCount;
      OrderGroup.findOneAndDelete = origDelete;
    }
  });

  await runAsyncTest('customerController.remove blocks deletion (409) when referenced by OrderGroup.primaryCustomer', async () => {
    const origFindOne = Customer.findOne;
    const origOrderCount = Order.countDocuments;
    const origGroupCount = OrderGroup.countDocuments;
    const origCustDelete = Customer.findOneAndDelete;

    Customer.findOne = async (filter) => {
      assert.strictEqual(String(filter.owner), String(mockOwnerId));
      return { _id: filter._id, owner: mockOwnerId };
    };
    Order.countDocuments = async () => 0;
    OrderGroup.countDocuments = async () => 1;

    try {
      const blockedRes = createMockRes();
      await customerController.remove({ user: authUser, params: { id: 'c1' } }, blockedRes, () => {});
      assert.strictEqual(blockedRes.statusCode, 409);
      assert.match(blockedRes.body.message, /customer requests/);

      OrderGroup.countDocuments = async () => 0;
      Customer.findOneAndDelete = async (filter) => {
        assert.strictEqual(String(filter.owner), String(mockOwnerId));
        return { _id: filter._id };
      };
      const okRes = createMockRes();
      await customerController.remove({ user: authUser, params: { id: 'c1' } }, okRes, () => {});
      assert.strictEqual(okRes.statusCode, 200);
    } finally {
      Customer.findOne = origFindOne;
      Order.countDocuments = origOrderCount;
      OrderGroup.countDocuments = origGroupCount;
      Customer.findOneAndDelete = origCustDelete;
    }
  });

  console.log(`\n--- Summary: ${passed}/${total} tests passed ---\n`);
  process.exit(passed === total ? 0 : 1);
}

runAll();
