/**
 * Phase 2 Automated Verification Suite: Backend Bug Fixes & API Hardening
 * Verifies:
 * 1. Safe regex escaping prevents crashes on special characters in searches.
 * 2. Order number generation and duplicate collision handling.
 * 3. specificationHistory preservation during order creation.
 * 4. Input validation rules for Customer and Order endpoints.
 *
 * Runs completely in-memory without connecting to external databases.
 */

const assert = require('assert');
const mongoose = require('mongoose');
const { escapeRegex } = require('../utils/regex');
const Order = require('../models/Order');
const Customer = require('../models/Customer');
const orderController = require('../controllers/orderController');
const customerController = require('../controllers/customerController');

const mockOwnerId = new mongoose.Types.ObjectId();
const authUser = { _id: mockOwnerId };

// Test harness
let totalTests = 0;
let passedTests = 0;

function runTest(description, testFn) {
  totalTests++;
  try {
    testFn();
    passedTests++;
    console.log(`✓ PASS: ${description}`);
  } catch (err) {
    console.error(`✗ FAIL: ${description}`);
    console.error(err);
    process.exitCode = 1;
  }
}

async function runAsyncTest(description, testFn) {
  totalTests++;
  try {
    await testFn();
    passedTests++;
    console.log(`✓ PASS: ${description}`);
  } catch (err) {
    console.error(`✗ FAIL: ${description}`);
    console.error(err);
    process.exitCode = 1;
  }
}

function createMockRes() {
  const res = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.body = data;
      return this;
    },
  };
  return res;
}

console.log('\n--- Starting Phase 2 Verification Suite ---\n');

// 1. Regex escaping checks
runTest('escapeRegex correctly escapes regex metacharacters', () => {
  const dangerous = '+1 (555) 123-4567 [test] {order}? *special* ^start$';
  const escaped = escapeRegex(dangerous);
  assert.strictEqual(
    escaped,
    '\\+1 \\(555\\) 123-4567 \\[test\\] \\{order\\}\\? \\*special\\* \\^start\\$'
  );
  // Verify it creates a valid RegExp without throwing SyntaxError
  const reg = new RegExp(escaped, 'i');
  assert.ok(reg.test('+1 (555) 123-4567 [test] {order}? *special* ^start$'));
});

runTest('Unescaped regex with special characters throws SyntaxError, but escaped does not', () => {
  const badInput = '+1 (555';
  assert.throws(() => {
    new RegExp(badInput, 'i');
  }, SyntaxError);

  const safe = escapeRegex(badInput);
  assert.doesNotThrow(() => {
    const reg = new RegExp(safe, 'i');
    assert.ok(reg.test('+1 (555) 000'));
  });
});

// 2. Order number generation and collision handling
runAsyncTest('Order schema generates FO-XXXX order number for new orders', async () => {
  const order = new Order({
    owner: mockOwnerId,
    customer: new mongoose.Types.ObjectId(),
    garment: { title: 'Linen Dress' },
  });
  await order.validate();
  assert.ok(order.orderNumber, 'orderNumber must be generated');
  assert.match(order.orderNumber, /^FO-\d{4,}/, 'orderNumber must match FO-XXXX pattern');
});

runAsyncTest('Order schema retries on duplicate candidate collision', async () => {
  const origFindOne = Order.findOne;
  const origReadyState = mongoose.connection.readyState;
  mongoose.connection.readyState = 1; // Simulate connected database
  let findCalls = 0;
  // Simulate collision on first 2 candidate attempts
  Order.findOne = function (query) {
    findCalls++;
    return {
      lean: async () => {
        if (findCalls <= 2) {
          return { orderNumber: query.orderNumber }; // candidate already exists
        }
        return null; // candidate available on attempt 3
      },
    };
  };

  try {
    const order = new Order({
      owner: mockOwnerId,
      customer: new mongoose.Types.ObjectId(),
      garment: { title: 'Silk Blazer' },
    });
    await order.validate();
    assert.ok(order.orderNumber, 'orderNumber must be generated');
    assert.strictEqual(findCalls >= 3, true, 'Must have queried for duplicate candidates and retried');
  } finally {
    Order.findOne = origFindOne;
    mongoose.connection.readyState = origReadyState;
  }
});

// 3. Customer validation & special-character search
runAsyncTest('Customer create rejects missing name or phone', async () => {
  const reqMissingName = { user: authUser, body: { name: '', phone: '+1 555-0100' } };
  const res1 = createMockRes();
  await customerController.create(reqMissingName, res1, () => {});
  assert.strictEqual(res1.statusCode, 400);
  assert.strictEqual(res1.body.success, false);

  const reqMissingPhone = { user: authUser, body: { name: 'Alice', phone: '   ' } };
  const res2 = createMockRes();
  await customerController.create(reqMissingPhone, res2, () => {});
  assert.strictEqual(res2.statusCode, 400);
  assert.strictEqual(res2.body.success, false);
});

runAsyncTest('Customer list handles special characters in search without regex crash', async () => {
  const origFind = Customer.find;
  let receivedFilter = null;
  Customer.find = function (filter) {
    receivedFilter = filter;
    return {
      sort: () => [{ name: 'Test Customer', phone: '+1 (555) 234' }],
    };
  };

  try {
    const req = { user: authUser, query: { search: '+1 (555' } };
    const res = createMockRes();
    let nextCalled = false;
    await customerController.list(req, res, (err) => {
      if (err) nextCalled = true;
    });

    assert.strictEqual(nextCalled, false, 'Must not throw an unhandled regex error to next()');
    assert.strictEqual(res.statusCode, 200);
    assert.strictEqual(String(receivedFilter.owner), String(mockOwnerId));
    assert.ok(receivedFilter.$or, 'Must construct an $or filter for search');
    // Ensure the regex compiled safely
    const phoneReg = receivedFilter.$or.find((f) => f.phone)?.phone;
    assert.ok(phoneReg instanceof RegExp, 'Phone filter must be a safe RegExp');
    assert.ok(phoneReg.test('+1 (555) 234'));
  } finally {
    Customer.find = origFind;
  }
});

// 4. Order create validation & specificationHistory persistence
runAsyncTest('Order create rejects missing customerId or garment title', async () => {
  const reqNoCustomer = {
    user: authUser,
    body: { garment: { title: 'Evening Gown' } },
  };
  const res1 = createMockRes();
  await orderController.create(reqNoCustomer, res1, () => {});
  assert.strictEqual(res1.statusCode, 400);
  assert.strictEqual(res1.body.success, false);

  const reqNoTitle = {
    user: authUser,
    body: { customerId: new mongoose.Types.ObjectId().toString(), garment: { title: '   ' } },
  };
  const res2 = createMockRes();
  await orderController.create(reqNoTitle, res2, () => {});
  assert.strictEqual(res2.statusCode, 400);
  assert.strictEqual(res2.body.success, false);
});

runAsyncTest('Order create preserves and persists specificationHistory', async () => {
  const mockCustomerId = new mongoose.Types.ObjectId();
  const origCustFindOne = Customer.findOne;
  const origOrderCreate = Order.create;

  let createdOrderPayload = null;

  Customer.findOne = async (filter) => {
    assert.strictEqual(String(filter.owner), String(mockOwnerId));
    return {
      _id: mockCustomerId,
      owner: mockOwnerId,
      measurements: { unit: 'inches', standard: { bust: 36 } },
    };
  };

  Order.create = async (payload) => {
    createdOrderPayload = payload;
    return {
      ...payload,
      _id: new mongoose.Types.ObjectId(),
      populate: async () => ({
        ...payload,
        customer: { _id: mockCustomerId, name: 'Sample Client' },
      }),
    };
  };

  try {
    const initialHistory = [
      { text: 'Customer requested 2 inches extra length on hem' },
      { text: 'Fabric changed from cotton to silk chiffon' },
    ];

    const req = {
      user: authUser,
      body: {
        customerId: mockCustomerId.toString(),
        garment: {
          title: 'Bridal Gown',
          category: 'Dress',
          description: 'A-line floor length gown',
        },
        specificationHistory: initialHistory,
        production: {
          status: 'preparing',
          deadline: '2026-12-01',
        },
      },
    };

    const res = createMockRes();
    await orderController.create(req, res, () => {});

    assert.strictEqual(res.statusCode, 201);
    assert.strictEqual(res.body.success, true);
    assert.ok(createdOrderPayload, 'Order.create must have been invoked');
    assert.strictEqual(String(createdOrderPayload.owner), String(mockOwnerId));
    assert.deepStrictEqual(
      createdOrderPayload.specificationHistory,
      initialHistory,
      'specificationHistory must be passed to Order.create without being dropped'
    );
  } finally {
    Customer.findOne = origCustFindOne;
    Order.create = origOrderCreate;
  }
});

// 5. Order list search with special characters
runAsyncTest('Order list handles special characters in search safely', async () => {
  const origCustFind = Customer.find;
  const origOrderFind = Order.find;
  let receivedOrderFilter = null;

  Customer.find = function (custFilter) {
    assert.strictEqual(String(custFilter.owner), String(mockOwnerId));
    return {
      select: async () => [{ _id: new mongoose.Types.ObjectId() }],
    };
  };

  Order.find = function (filter) {
    receivedOrderFilter = filter;
    return {
      populate: () => ({
        sort: async () => [],
      }),
    };
  };

  try {
    const req = { user: authUser, query: { search: '+1 (555) [Dress]?' } };
    const res = createMockRes();
    let nextCalled = false;
    await orderController.list(req, res, (err) => {
      if (err) nextCalled = true;
    });

    assert.strictEqual(nextCalled, false, 'Order search must not crash with regex error');
    assert.strictEqual(res.statusCode, 200);
    assert.strictEqual(String(receivedOrderFilter.owner), String(mockOwnerId));
    assert.ok(receivedOrderFilter.$or, 'Must construct $or filter for order search');
    const orderReg = receivedOrderFilter.$or.find((f) => f.orderNumber)?.orderNumber;
    assert.ok(orderReg instanceof RegExp, 'orderNumber filter must be a safe RegExp');
  } finally {
    Customer.find = origCustFind;
    Order.find = origOrderFind;
  }
});

// 6. Production status validation
runAsyncTest('Order status update enforces frozen MVP status values', async () => {
  // Disallowed / legacy status
  const reqInvalid = {
    user: authUser,
    params: { id: new mongoose.Types.ObjectId().toString() },
    body: { status: 'cutting' }, // 'cutting' was an old status, not allowed in frozen MVP
  };
  const res1 = createMockRes();
  await orderController.status(reqInvalid, res1, () => {});
  assert.strictEqual(res1.statusCode, 400);
  assert.strictEqual(res1.body.message, 'Invalid production status');

  // Empty status
  const reqEmpty = {
    user: authUser,
    params: { id: new mongoose.Types.ObjectId().toString() },
    body: {},
  };
  const res2 = createMockRes();
  await orderController.status(reqEmpty, res2, () => {});
  assert.strictEqual(res2.statusCode, 400);
  assert.strictEqual(res2.body.message, 'Invalid production status');

  // Valid frozen MVP status
  const origFindOneAndUpdate = Order.findOneAndUpdate;
  const targetId = new mongoose.Types.ObjectId().toString();
  Order.findOneAndUpdate = (filter, update) => {
    assert.strictEqual(filter._id, targetId);
    assert.strictEqual(String(filter.owner), String(mockOwnerId));
    assert.strictEqual(update['production.status'], 'fitting_adjustments');
    return {
      populate: async () => ({ _id: targetId, production: { status: 'fitting_adjustments' } }),
    };
  };

  try {
    const reqValid = {
      user: authUser,
      params: { id: targetId },
      body: { status: 'fitting_adjustments' },
    };
    const res3 = createMockRes();
    await orderController.status(reqValid, res3, () => {});
    assert.strictEqual(res3.statusCode, 200);
    assert.strictEqual(res3.body.data.production.status, 'fitting_adjustments');
  } finally {
    Order.findOneAndUpdate = origFindOneAndUpdate;
  }
});

// Summary reporting
setTimeout(() => {
  console.log(`\n--- Verification Summary: ${passedTests}/${totalTests} tests passed ---`);
  if (passedTests === totalTests) {
    console.log('✓ All Phase 2 backend bug fixes and hardening verifications PASSED!\n');
    process.exit(0);
  } else {
    console.error(`✗ ${totalTests - passedTests} tests failed.\n`);
    process.exit(1);
  }
}, 500);
