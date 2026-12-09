/**
 * Stage 3 Section 3 Verification Suite:
 * Verifies orderPayload.js & orderController.js owner isolation, customer-linking protection,
 * measurement snapshot isolation, OrderGroup-linking protection, spec history, status changes,
 * and CRUD preservation against temporary MongoMemoryServer (`fashionorder_test`).
 */

const assert = require('assert');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const OrderGroup = require('../models/OrderGroup');

let total = 0;
let passed = 0;

async function runTest(name, fn) {
  total++;
  try {
    await fn();
    passed++;
    console.log(`✓ PASS: ${name}`);
  } catch (err) {
    console.error(`✗ FAIL: ${name}`);
    console.error(err);
    process.exitCode = 1;
  }
}

function extractCookie(setCookieHeader) {
  assert.ok(setCookieHeader, 'Expected Set-Cookie header');
  const raw = Array.isArray(setCookieHeader) ? setCookieHeader[0] : setCookieHeader;
  return raw.split(';')[0];
}

async function registerUser(baseUrl, name, email) {
  const res = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: 'http://localhost:5173',
    },
    body: JSON.stringify({ name, email, password: 'password1234' }),
  });
  assert.strictEqual(res.status, 201);
  const body = await res.json();
  return {
    user: body.data,
    cookie: extractCookie(res.headers.get('set-cookie')),
  };
}

async function createCustomer(baseUrl, cookie, payload) {
  const res = await fetch(`${baseUrl}/api/customers`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: 'http://localhost:5173',
      Cookie: cookie,
    },
    body: JSON.stringify(payload),
  });
  assert.strictEqual(res.status, 201);
  return (await res.json()).data;
}

async function runAll() {
  console.log('\n--- Starting Stage 3 Section 3 Order Ownership & Snapshot Tests ---\n');

  process.env.NODE_ENV = 'test';
  const mongod = await MongoMemoryServer.create({
    instance: { dbName: 'fashionorder_test' },
  });
  const uri = mongod.getUri();
  process.env.MONGODB_URI = uri;

  await mongoose.connect(uri);
  const app = require('../server');

  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    const userA = await registerUser(baseUrl, 'Atelier A', 'order_a@test.local');
    const userB = await registerUser(baseUrl, 'Atelier B', 'order_b@test.local');

    const customerA = await createCustomer(baseUrl, userA.cookie, {
      name: 'Clara Vance',
      phone: '555-3100',
      measurements: {
        unit: 'inches',
        standard: { bust: 36, waist: 28, hips: 38 },
        custom: [{ label: 'Bicep', value: 12.5, unit: 'inches' }],
        notes: 'Initial profile fit',
      },
    });

    const customerB = await createCustomer(baseUrl, userB.cookie, {
      name: 'Diana Moreau',
      phone: '555-4200',
      measurements: {
        unit: 'cm',
        standard: { bust: 90, waist: 70 },
      },
    });

    let orderAId = '';
    let orderANumber = '';
    let orderBId = '';

    await runTest('Standalone order creation sets authenticated owner, ignores spoofed owner, and clones snapshot', async () => {
      const res = await fetch(`${baseUrl}/api/orders`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://localhost:5173',
          Cookie: userA.cookie,
        },
        body: JSON.stringify({
          owner: userB.user._id, // Spoofed owner
          customerId: customerA._id,
          garment: {
            title: 'Ivory Silk Gown',
            category: 'Dress',
            description: 'Bias cut silk gown',
            fabricDetails: '100% Mulberry Silk',
          },
          production: {
            orderDate: '2026-06-01',
            status: 'preparing',
          },
          specificationHistory: [{ text: 'Initial agreement: cowl back' }],
        }),
      });

      assert.strictEqual(res.status, 201);
      const body = await res.json();
      assert.strictEqual(String(body.data.owner), String(userA.user._id));
      assert.strictEqual(body.data.measurementSnapshot.standard.bust, 36);
      assert.strictEqual(body.data.measurementSnapshot.custom[0].label, 'Bicep');
      assert.strictEqual(body.data.specificationHistory.length, 1);

      orderAId = body.data._id;
      orderANumber = body.data.orderNumber;

      // User B creates their own standalone order
      const resB = await fetch(`${baseUrl}/api/orders`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://localhost:5173',
          Cookie: userB.cookie,
        },
        body: JSON.stringify({
          customerId: customerB._id,
          garment: { title: 'Navy Wool Suit', category: 'Suit' },
        }),
      });
      assert.strictEqual(resB.status, 201);
      orderBId = (await resB.json()).data._id;
    });

    await runTest('Updating customer measurements preserves historical order measurementSnapshot', async () => {
      const updateCust = await fetch(`${baseUrl}/api/customers/${customerA._id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://localhost:5173',
          Cookie: userA.cookie,
        },
        body: JSON.stringify({
          measurements: {
            unit: 'inches',
            standard: { bust: 39, waist: 31, hips: 41 },
            custom: [],
          },
        }),
      });
      assert.strictEqual(updateCust.status, 200);

      const orderRes = await fetch(`${baseUrl}/api/orders/${orderAId}`, {
        headers: { Cookie: userA.cookie },
      });
      assert.strictEqual(orderRes.status, 200);
      const order = (await orderRes.json()).data;
      assert.strictEqual(order.measurementSnapshot.standard.bust, 36);
      assert.strictEqual(order.measurementSnapshot.custom[0].value, 12.5);
    });

    await runTest('User B cannot link User A’s customer or copy User A’s measurements into an order (404)', async () => {
      const res = await fetch(`${baseUrl}/api/orders`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://localhost:5173',
          Cookie: userB.cookie,
        },
        body: JSON.stringify({
          customerId: customerA._id,
          garment: { title: 'Attempted Measurement Theft' },
        }),
      });
      assert.strictEqual(res.status, 404);
    });

    await runTest('User B cannot link a new order to User A’s OrderGroup (404)', async () => {
      const groupA = await OrderGroup.create({
        owner: userA.user._id,
        primaryCustomer: customerA._id,
        title: 'Vance Wedding',
      });

      const resB = await fetch(`${baseUrl}/api/orders`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://localhost:5173',
          Cookie: userB.cookie,
        },
        body: JSON.stringify({
          orderGroupId: groupA._id,
          customerId: customerB._id,
          garment: { title: 'Injected Garment' },
        }),
      });
      assert.strictEqual(resB.status, 404);

      // User A CAN link to User A's own OrderGroup
      const resA = await fetch(`${baseUrl}/api/orders`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://localhost:5173',
          Cookie: userA.cookie,
        },
        body: JSON.stringify({
          orderGroupId: groupA._id,
          customerId: customerA._id,
          garment: { title: 'Reception Dress' },
        }),
      });
      assert.strictEqual(resA.status, 201);
      const created = (await resA.json()).data;
      assert.strictEqual(String(created.orderGroup._id), String(groupA._id));
      assert.strictEqual(String(created.owner), String(userA.user._id));

      // Clean up child order and group so count assertions stay clear
      await fetch(`${baseUrl}/api/orders/${created._id}`, {
        method: 'DELETE',
        headers: { Origin: 'http://localhost:5173', Cookie: userA.cookie },
      });
      await OrderGroup.findByIdAndDelete(groupA._id);
    });

    await runTest('Order listing and searching by garment, customer name, or orderNumber are owner-scoped', async () => {
      const listA = await (await fetch(`${baseUrl}/api/orders`, { headers: { Cookie: userA.cookie } })).json();
      assert.strictEqual(listA.count, 1);
      assert.strictEqual(listA.data[0]._id, orderAId);

      // Searching by User B's customer name or garment returns 0 for User A
      const searchBName = await (
        await fetch(`${baseUrl}/api/orders?search=Diana`, { headers: { Cookie: userA.cookie } })
      ).json();
      assert.strictEqual(searchBName.count, 0);

      // Searching User A's orderNumber by User B returns 0
      const searchANumFromB = await (
        await fetch(`${baseUrl}/api/orders?search=${encodeURIComponent(orderANumber)}`, {
          headers: { Cookie: userB.cookie },
        })
      ).json();
      assert.strictEqual(searchANumFromB.count, 0);

      // Searching User A's customer name by User A returns 1
      const searchAName = await (
        await fetch(`${baseUrl}/api/orders?search=Clara`, { headers: { Cookie: userA.cookie } })
      ).json();
      assert.strictEqual(searchAName.count, 1);
    });

    await runTest('User B cannot read, update, change status on, or delete User A’s order (404)', async () => {
      const getRes = await fetch(`${baseUrl}/api/orders/${orderAId}`, {
        headers: { Cookie: userB.cookie },
      });
      assert.strictEqual(getRes.status, 404);

      const putRes = await fetch(`${baseUrl}/api/orders/${orderAId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://localhost:5173',
          Cookie: userB.cookie,
        },
        body: JSON.stringify({ garment: { title: 'Tampered Title' }, owner: userB.user._id }),
      });
      assert.strictEqual(putRes.status, 404);

      const patchRes = await fetch(`${baseUrl}/api/orders/${orderAId}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://localhost:5173',
          Cookie: userB.cookie,
        },
        body: JSON.stringify({ status: 'completed' }),
      });
      assert.strictEqual(patchRes.status, 404);

      const delRes = await fetch(`${baseUrl}/api/orders/${orderAId}`, {
        method: 'DELETE',
        headers: { Origin: 'http://localhost:5173', Cookie: userB.cookie },
      });
      assert.strictEqual(delRes.status, 404);
    });

    await runTest('User A can update order specs, append specificationHistory, update status, and delete order', async () => {
      const putRes = await fetch(`${baseUrl}/api/orders/${orderAId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://localhost:5173',
          Cookie: userA.cookie,
        },
        body: JSON.stringify({
          owner: userB.user._id, // Spoofed owner ignored
          garment: { title: 'Ivory Silk Evening Gown', category: 'Dress' },
          specificationHistory: { text: 'Raised neckline by 1 cm' },
        }),
      });
      assert.strictEqual(putRes.status, 200);
      const updated = (await putRes.json()).data;
      assert.strictEqual(String(updated.owner), String(userA.user._id));
      assert.strictEqual(updated.garment.title, 'Ivory Silk Evening Gown');
      assert.strictEqual(updated.specificationHistory.length, 2);
      assert.strictEqual(updated.specificationHistory[0].text, 'Initial agreement: cowl back');
      assert.strictEqual(updated.specificationHistory[1].text, 'Raised neckline by 1 cm');

      const patchRes = await fetch(`${baseUrl}/api/orders/${orderAId}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://localhost:5173',
          Cookie: userA.cookie,
        },
        body: JSON.stringify({ status: 'in_progress' }),
      });
      assert.strictEqual(patchRes.status, 200);
      assert.strictEqual((await patchRes.json()).data.production.status, 'in_progress');

      const delRes = await fetch(`${baseUrl}/api/orders/${orderAId}`, {
        method: 'DELETE',
        headers: { Origin: 'http://localhost:5173', Cookie: userA.cookie },
      });
      assert.strictEqual(delRes.status, 200);

      // User B's order remains untouched
      const getB = await fetch(`${baseUrl}/api/orders/${orderBId}`, {
        headers: { Cookie: userB.cookie },
      });
      assert.strictEqual(getB.status, 200);
    });
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await mongoose.disconnect();
    await mongod.stop();
  }

  console.log(`\nStage 3 Section 3 Tests Complete: ${passed}/${total} passed.\n`);
}

runAll().catch((err) => {
  console.error(err);
  process.exit(1);
});
