/**
 * Phase 7: End-to-End Workflow Verification Suite
 *
 * Simulates a complete, realistic atelier session executing all 12 workflows:
 * 1. Dashboard loads correctly (active/completed counts, customer count, recent work)
 * 2. Create customer with standard measurements
 * 3. Add custom measurements with independent units
 * 4. View, search, and edit customer profile
 * 5. Create garment order linked to customer
 * 6. Confirm order receives the correct measurement snapshot baseline
 * 7. View and edit complete order specifications and dates
 * 8. Add, edit, and remove design references
 * 9. Record specification changes and confirm previous history is preserved
 * 10. Change production status using only the 4 approved statuses (rejecting invalid ones)
 * 11. Confirm editing order snapshot never alters customer's profile measurements
 * 12. Delete order successfully (and confirm customer deletion protection releases)
 *
 * Runs 100% in-memory without requiring external databases or internet access.
 */

const assert = require('assert');
const mongoose = require('mongoose');
const Customer = require('../models/Customer');
const Order = require('../models/Order');
const customerController = require('../controllers/customerController');
const orderController = require('../controllers/orderController');

const mockOwnerId = new mongoose.Types.ObjectId();
const authUser = { _id: mockOwnerId };

let totalChecks = 0;
let passedChecks = 0;

function runWorkflowStep(name, fn) {
  totalChecks++;
  try {
    fn();
    passedChecks++;
    console.log(`  ✓ Step Passed: ${name}`);
  } catch (err) {
    console.error(`  ✗ Step Failed: ${name}`);
    console.error(err);
    process.exitCode = 1;
  }
}

async function runAsyncWorkflowStep(name, fn) {
  totalChecks++;
  try {
    await fn();
    passedChecks++;
    console.log(`  ✓ Step Passed: ${name}`);
  } catch (err) {
    console.error(`  ✗ Step Failed: ${name}`);
    console.error(err);
    process.exitCode = 1;
  }
}

function createMockRes() {
  return {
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
}

// In-memory data store simulating database state
const inMemoryStore = {
  customers: new Map(),
  orders: new Map(),
};

// Wire Mongoose model methods to in-memory store for realistic full-system simulation
function setupInMemoryStore() {
  function matchesOwner(doc, filter) {
    if (!filter?.owner) return true;
    return String(doc.owner) === String(filter.owner);
  }

  // Customer model bindings
  Customer.find = function (filter = {}) {
    let results = Array.from(inMemoryStore.customers.values()).filter((c) => matchesOwner(c, filter));
    if (filter.$or) {
      results = results.filter((cust) => {
        return filter.$or.some((condition) => {
          if (condition.name && condition.name.test(cust.name)) return true;
          if (condition.phone && condition.phone.test(cust.phone)) return true;
          if (condition.email && condition.email.test(cust.email)) return true;
          return false;
        });
      });
    }
    return {
      sort: () => results,
      select: () => results.map((c) => ({ _id: c._id })),
    };
  };

  Customer.findOne = async function (filter = {}) {
    const strId = filter._id?.toString();
    const doc = inMemoryStore.customers.get(strId);
    if (!doc || !matchesOwner(doc, filter)) return null;
    return JSON.parse(JSON.stringify(doc));
  };

  Customer.create = async function (payload) {
    const id = new mongoose.Types.ObjectId().toString();
    // Validate through Mongoose schema
    const schemaDoc = new Customer({ _id: id, ...payload });
    await schemaDoc.validate();
    const plainDoc = schemaDoc.toObject();
    plainDoc._id = id;
    inMemoryStore.customers.set(id, plainDoc);
    return plainDoc;
  };

  Customer.findOneAndUpdate = async function (filter = {}, payload) {
    const strId = filter._id?.toString();
    if (!inMemoryStore.customers.has(strId)) return null;
    const existing = inMemoryStore.customers.get(strId);
    if (!matchesOwner(existing, filter)) return null;
    const updated = {
      ...existing,
      ...payload,
      measurements: {
        ...existing.measurements,
        ...(payload.measurements || {}),
      },
    };
    inMemoryStore.customers.set(strId, updated);
    return updated;
  };

  Customer.findOneAndDelete = async function (filter = {}) {
    const strId = filter._id?.toString();
    if (!inMemoryStore.customers.has(strId)) return null;
    const doc = inMemoryStore.customers.get(strId);
    if (!matchesOwner(doc, filter)) return null;
    inMemoryStore.customers.delete(strId);
    return doc;
  };

  // Order model bindings
  Order.find = function (filter = {}) {
    let results = Array.from(inMemoryStore.orders.values()).filter((o) => matchesOwner(o, filter));

    if (filter['production.status']) {
      results = results.filter((o) => o.production?.status === filter['production.status']);
    }

    if (filter.$or) {
      results = results.filter((order) => {
        return filter.$or.some((condition) => {
          if (condition.orderNumber && condition.orderNumber.test(order.orderNumber)) return true;
          if (condition['garment.title'] && condition['garment.title'].test(order.garment?.title)) return true;
          if (condition.customer && condition.customer.$in) {
            const matchesCust = condition.customer.$in.some(
              (cid) => cid.toString() === order.customer?.toString()
            );
            if (matchesCust) return true;
          }
          return false;
        });
      });
    }

    return {
      populate: () => ({
        sort: () =>
          results.map((o) => ({
            ...o,
            customer: inMemoryStore.customers.get(o.customer?.toString()) || null,
          })),
      }),
    };
  };

  Order.findOne = function (filter = {}) {
    const strId = filter._id?.toString();
    const doc = inMemoryStore.orders.get(strId);
    if (!doc || !matchesOwner(doc, filter)) {
      return {
        populate: async () => null,
        then: (resolve) => Promise.resolve(null).then(resolve),
      };
    }
    const populated = {
      ...doc,
      customer: inMemoryStore.customers.get(doc.customer?.toString()) || null,
      save: async function () {
        inMemoryStore.orders.set(strId, {
          ...doc,
          garment: this.garment,
          production: this.production,
          measurementSnapshot: this.measurementSnapshot,
          designReferences: this.designReferences,
          specificationHistory: this.specificationHistory,
          orderNotes: this.orderNotes,
        });
        return this;
      },
      populate: async function () {
        return this;
      },
    };
    return {
      populate: async () => populated,
      then: (resolve) => Promise.resolve(populated).then(resolve),
    };
  };

  Order.create = async function (payload) {
    const id = new mongoose.Types.ObjectId().toString();
    const orderDoc = new Order({ _id: id, ...payload });
    await orderDoc.validate();
    const plainDoc = orderDoc.toObject();
    plainDoc._id = id;
    inMemoryStore.orders.set(id, plainDoc);
    return {
      ...plainDoc,
      populate: async () => ({
        ...plainDoc,
        customer: inMemoryStore.customers.get(plainDoc.customer?.toString()),
      }),
    };
  };

  Order.findOneAndUpdate = function (filter = {}, update) {
    const strId = filter._id?.toString();
    return {
      populate: async function () {
        if (!inMemoryStore.orders.has(strId)) return null;
        const doc = inMemoryStore.orders.get(strId);
        if (!matchesOwner(doc, filter)) return null;
        if (update['production.status']) {
          doc.production = doc.production || {};
          doc.production.status = update['production.status'];
        }
        inMemoryStore.orders.set(strId, doc);
        return {
          ...doc,
          customer: inMemoryStore.customers.get(doc.customer?.toString()) || null,
        };
      },
    };
  };

  Order.findOneAndDelete = async function (filter = {}) {
    const strId = filter._id?.toString();
    if (!inMemoryStore.orders.has(strId)) return null;
    const doc = inMemoryStore.orders.get(strId);
    if (!matchesOwner(doc, filter)) return null;
    inMemoryStore.orders.delete(strId);
    return doc;
  };

  Order.countDocuments = async function (filter = {}) {
    let results = Array.from(inMemoryStore.orders.values()).filter((o) => matchesOwner(o, filter));
    if (filter.customer) {
      results = results.filter((o) => o.customer?.toString() === filter.customer.toString());
    }
    return results.length;
  };
}

async function runEndToEndVerification() {
  console.log('\n======================================================');
  console.log('   FashionOrder End-to-End System Workflow Verification');
  console.log('======================================================\n');

  setupInMemoryStore();

  let customerId = null;
  let orderId = null;

  // Workflow 1: Dashboard loads correctly (initial empty atelier state)
  await runAsyncWorkflowStep('1. Dashboard loads correctly with zero counts initially', async () => {
    const resOrders = createMockRes();
    await orderController.list({ user: authUser, query: { status: 'all' } }, resOrders, () => {});
    const resCust = createMockRes();
    await customerController.list({ user: authUser, query: {} }, resCust, () => {});

    assert.strictEqual(resOrders.statusCode, 200);
    assert.strictEqual(resCust.statusCode, 200);
    assert.strictEqual(resOrders.body.count, 0);
    assert.strictEqual(resCust.body.count, 0);
  });

  // Workflow 2: Create a customer with standard measurements
  await runAsyncWorkflowStep('2. Create a customer with standard measurements', async () => {
    const res = createMockRes();
    const payload = {
      name: 'Adeline Dupont',
      phone: '+1 (555) 234-5678',
      email: 'adeline@example.com',
      notes: 'Late afternoon fitting preference',
      measurements: {
        unit: 'inches',
        standard: {
          bust: 35,
          waist: 27,
          hips: 37,
          shoulderWidth: 15.5,
          sleeveLength: 23,
          fullLength: 56,
          inseam: 29,
          neck: 13.5,
        },
        custom: [],
        notes: 'Slightly higher right shoulder',
      },
    };

    await customerController.create({ user: authUser, body: payload }, res, () => {});
    assert.strictEqual(res.statusCode, 201);
    assert.ok(res.body.data._id);
    assert.strictEqual(String(res.body.data.owner), String(mockOwnerId));
    assert.strictEqual(res.body.data.name, 'Adeline Dupont');
    assert.strictEqual(res.body.data.measurements.standard.bust, 35);

    customerId = res.body.data._id;
  });

  // Workflow 3: Add custom measurements with independent units
  await runAsyncWorkflowStep('3. Add custom measurements with independent units (cm and inches)', async () => {
    const res = createMockRes();
    const updatePayload = {
      measurements: {
        unit: 'inches',
        custom: [
          { label: 'Nape to Waist', value: 16.25, unit: 'inches' },
          { label: 'Cross Back', value: 38, unit: 'cm' }, // independent unit
          { label: 'Bicep', value: 11.5, unit: 'inches' },
        ],
      },
    };

    await customerController.update({ user: authUser, params: { id: customerId }, body: updatePayload }, res, () => {});
    assert.strictEqual(res.statusCode, 200);
    const updated = res.body.data;
    assert.strictEqual(updated.measurements.custom.length, 3);
    assert.strictEqual(updated.measurements.custom[1].label, 'Cross Back');
    assert.strictEqual(updated.measurements.custom[1].unit, 'cm');
  });

  // Workflow 4: View, search, and edit customer profile
  await runAsyncWorkflowStep('4. View and search customer profiles safely', async () => {
    const resSearch = createMockRes();
    // Search with special phone characters (+1 (555))
    await customerController.list({ user: authUser, query: { search: '+1 (555)' } }, resSearch, () => {});
    assert.strictEqual(resSearch.statusCode, 200);
    assert.strictEqual(resSearch.body.count, 1);
    assert.strictEqual(resSearch.body.data[0].name, 'Adeline Dupont');
  });

  // Workflow 5: Create a garment order linked to a customer
  await runAsyncWorkflowStep('5. Create a garment order linked to customer with initial change note', async () => {
    const res = createMockRes();
    const orderPayload = {
      customerId: customerId,
      garment: {
        title: 'Ivory Bias-Cut Silk Evening Gown',
        category: 'Dress',
        description: 'Floor-length bias-cut silk gown with cowl drape and low back.',
        fabricDetails: '100% Silk Charmeuse, 19mm, Ivory',
      },
      production: {
        deadline: new Date('2026-12-20'),
        fittingDate: new Date('2026-12-05'),
        status: 'preparing',
      },
      specificationHistory: [
        { text: 'Agreed 1 inch extra hem allowance for high heels' },
      ],
    };

    await orderController.create({ user: authUser, body: orderPayload }, res, () => {});
    assert.strictEqual(res.statusCode, 201);
    const created = res.body.data;
    assert.ok(created._id);
    assert.strictEqual(String(created.owner), String(mockOwnerId));
    assert.match(created.orderNumber, /^FO-\d{4,}/);
    assert.strictEqual(created.customer?.name, 'Adeline Dupont');
    assert.strictEqual(created.specificationHistory.length, 1);
    assert.strictEqual(created.specificationHistory[0].text, 'Agreed 1 inch extra hem allowance for high heels');

    orderId = created._id;
  });

  // Workflow 6: Confirm the order receives the correct measurement snapshot
  await runWorkflowStep('6. Confirm order measurement snapshot matches customer profile baseline', () => {
    const storedOrder = inMemoryStore.orders.get(orderId);
    assert.ok(storedOrder.measurementSnapshot);
    assert.strictEqual(storedOrder.measurementSnapshot.standard.bust, 35);
    assert.strictEqual(storedOrder.measurementSnapshot.standard.waist, 27);
    assert.strictEqual(storedOrder.measurementSnapshot.custom.length, 3);
    assert.strictEqual(storedOrder.measurementSnapshot.custom[1].label, 'Cross Back');
    assert.strictEqual(storedOrder.measurementSnapshot.custom[1].unit, 'cm');
  });

  // Workflow 7: View and edit the complete order
  await runAsyncWorkflowStep('7. View and edit complete order specifications and dates', async () => {
    const resGet = createMockRes();
    await orderController.get({ user: authUser, params: { id: orderId } }, resGet, () => {});
    assert.strictEqual(resGet.statusCode, 200);
    assert.strictEqual(resGet.body.data.garment.title, 'Ivory Bias-Cut Silk Evening Gown');

    const resUpdate = createMockRes();
    const updatePayload = {
      garment: {
        title: 'Ivory Bias-Cut Silk Evening Gown (Final Design)',
        category: 'Dress',
        description: 'Updated with French seams and delicate hand-rolled cowl drape.',
        fabricDetails: '100% Silk Charmeuse, 19mm Ivory + Silk Habotai Lining',
      },
      production: {
        deadline: new Date('2026-12-22'), // Adjusted deadline
        fittingDate: new Date('2026-12-08'),
      },
    };

    await orderController.update({ user: authUser, params: { id: orderId }, body: updatePayload }, resUpdate, () => {});
    assert.strictEqual(resUpdate.statusCode, 200);
    assert.strictEqual(resUpdate.body.data.garment.title, 'Ivory Bias-Cut Silk Evening Gown (Final Design)');
    assert.strictEqual(new Date(resUpdate.body.data.production.deadline).toISOString(), new Date('2026-12-22').toISOString());
  });

  // Workflow 8: Add, edit and remove design references
  await runAsyncWorkflowStep('8. Add, edit and remove design reference URLs and design notes', async () => {
    const res = createMockRes();
    const refPayload = {
      designReferences: {
        urls: [
          { label: 'Back Drape Inspiration', url: 'https://atelier.example.com/drape.jpg' },
          { label: 'Fabric Color Swatch', url: 'https://atelier.example.com/ivory.jpg' },
        ],
        notes: 'Hand-rolled edges around cowl neckline',
      },
    };

    await orderController.update({ user: authUser, params: { id: orderId }, body: refPayload }, res, () => {});
    assert.strictEqual(res.statusCode, 200);
    assert.strictEqual(res.body.data.designReferences.urls.length, 2);
    assert.strictEqual(res.body.data.designReferences.notes, 'Hand-rolled edges around cowl neckline');

    // Remove one reference URL
    const resRemove = createMockRes();
    const removeRefPayload = {
      designReferences: {
        urls: [{ label: 'Back Drape Inspiration', url: 'https://atelier.example.com/drape.jpg' }],
        notes: 'Hand-rolled edges around cowl neckline',
      },
    };
    await orderController.update({ user: authUser, params: { id: orderId }, body: removeRefPayload }, resRemove, () => {});
    assert.strictEqual(resRemove.statusCode, 200);
    assert.strictEqual(resRemove.body.data.designReferences.urls.length, 1);
  });

  // Workflow 9: Record specification changes and confirm previous history is preserved
  await runAsyncWorkflowStep('9. Record specification changes and confirm chronological preservation', async () => {
    const res = createMockRes();
    const specChange = {
      date: new Date('2026-11-21'),
      text: 'First fitting: Customer requested armhole raised by 0.5 inches',
    };

    await orderController.update({ user: authUser, params: { id: orderId }, body: { specificationHistory: specChange } }, res, () => {});
    assert.strictEqual(res.statusCode, 200);

    const updatedOrder = inMemoryStore.orders.get(orderId);
    assert.strictEqual(updatedOrder.specificationHistory.length, 2);
    assert.strictEqual(updatedOrder.specificationHistory[0].text, 'Agreed 1 inch extra hem allowance for high heels');
    assert.strictEqual(updatedOrder.specificationHistory[1].text, 'First fitting: Customer requested armhole raised by 0.5 inches');
  });

  // Workflow 10: Change production status using only the four approved statuses
  await runAsyncWorkflowStep('10. Progress order status through all 4 approved statuses and reject invalid ones', async () => {
    // 10a: Try invalid legacy status (cutting) -> must reject
    const resInvalid = createMockRes();
    await orderController.status({ user: authUser, params: { id: orderId }, body: { status: 'cutting' } }, resInvalid, () => {});
    assert.strictEqual(resInvalid.statusCode, 400);

    // 10b: Progress through 4 frozen statuses: preparing -> in_progress -> fitting_adjustments -> completed
    const statuses = ['in_progress', 'fitting_adjustments', 'completed'];
    for (const st of statuses) {
      const resStatus = createMockRes();
      await orderController.status({ user: authUser, params: { id: orderId }, body: { status: st } }, resStatus, () => {});
      assert.strictEqual(resStatus.statusCode, 200);
      assert.strictEqual(resStatus.body.data.production.status, st);
    }
  });

  // Workflow 11: Confirm editing order snapshot never changes customer current measurements
  await runAsyncWorkflowStep('11. Snapshot Isolation: editing order snapshot leaves customer profile unmutated', async () => {
    const res = createMockRes();
    const snapshotUpdate = {
      measurementSnapshot: {
        unit: 'inches',
        standard: { bust: 36.5, waist: 28.5 }, // Altered for garment ease
        custom: [{ label: 'Nape to Waist', value: 17, unit: 'inches' }],
        notes: 'Added ease for lining and movement',
      },
    };

    await orderController.update({ user: authUser, params: { id: orderId }, body: snapshotUpdate }, res, () => {});
    assert.strictEqual(res.statusCode, 200);

    // Verify order has updated snapshot
    const currentOrder = inMemoryStore.orders.get(orderId);
    assert.strictEqual(currentOrder.measurementSnapshot.standard.bust, 36.5);

    // Verify customer profile remains strictly pristine
    const currentCustomer = inMemoryStore.customers.get(customerId);
    assert.strictEqual(currentCustomer.measurements.standard.bust, 35);
    assert.strictEqual(currentCustomer.measurements.standard.waist, 27);
    assert.strictEqual(currentCustomer.measurements.custom.length, 3);
    assert.strictEqual(currentCustomer.measurements.custom[1].label, 'Cross Back');
  });

  // Workflow 12: Delete an order successfully (and confirm customer deletion protection releases)
  await runAsyncWorkflowStep('12. Delete order successfully and verify customer delete protection releases', async () => {
    // 12a: Verify customer cannot be deleted while order exists (409 Conflict)
    const resBlocked = createMockRes();
    await customerController.remove({ user: authUser, params: { id: customerId } }, resBlocked, () => {});
    assert.strictEqual(resBlocked.statusCode, 409);
    assert.match(resBlocked.body.message, /garment orders/);

    // 12b: Delete the order
    const resDeleteOrder = createMockRes();
    await orderController.remove({ user: authUser, params: { id: orderId } }, resDeleteOrder, () => {});
    assert.strictEqual(resDeleteOrder.statusCode, 200);
    assert.strictEqual(inMemoryStore.orders.has(orderId), false);

    // 12c: Customer can now be cleanly deleted
    const resDeleteCust = createMockRes();
    await customerController.remove({ user: authUser, params: { id: customerId } }, resDeleteCust, () => {});
    assert.strictEqual(resDeleteCust.statusCode, 200);
    assert.strictEqual(inMemoryStore.customers.has(customerId), false);
  });

  // Workflow summary
  console.log('\n======================================================');
  console.log(`   End-to-End Workflow Result: ${passedChecks}/${totalChecks} steps passed`);
  console.log('======================================================\n');

  if (passedChecks === totalChecks) {
    console.log('✓ All 12 Frozen MVP workflows successfully verified end-to-end!\n');
    process.exit(0);
  } else {
    process.exit(1);
  }
}

runEndToEndVerification();
