/**
 * Stage 3 Section 2 Verification Suite:
 * Verifies customerController.js owner isolation, anti-spoofing, validation, and 409 deletion protection
 * against a live temporary MongoMemoryServer (`fashionorder_test`) and Express server.
 */

const assert = require('assert');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const Order = require('../models/Order');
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

async function runAll() {
  console.log('\n--- Starting Stage 3 Section 2 Customer Ownership Tests ---\n');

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
    const userA = await registerUser(baseUrl, 'Atelier A', 'atelierA@test.local');
    const userB = await registerUser(baseUrl, 'Atelier B', 'atelierB@test.local');

    let customerAId = '';
    let customerBId = '';

    await runTest('Customer creation assigns authenticated owner and ignores client-supplied owner ID', async () => {
      const res = await fetch(`${baseUrl}/api/customers`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://localhost:5173',
          Cookie: userA.cookie,
        },
        body: JSON.stringify({
          owner: userB.user._id, // Attempted spoof
          name: 'Adeline Dupont',
          phone: '555-1111',
          email: 'adeline@client.test',
          notes: 'Silk preference',
          measurements: {
            unit: 'inches',
            standard: { bust: 34, waist: 26 },
            custom: [{ label: 'Nape to Waist', value: 40, unit: 'cm' }],
            notes: 'Sloped right shoulder',
          },
        }),
      });

      assert.strictEqual(res.status, 201);
      const body = await res.json();
      assert.strictEqual(String(body.data.owner), String(userA.user._id));
      assert.strictEqual(body.data.name, 'Adeline Dupont');
      assert.strictEqual(body.data.measurements.custom[0].unit, 'cm');
      customerAId = body.data._id;

      // User B creates their own customer
      const resB = await fetch(`${baseUrl}/api/customers`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://localhost:5173',
          Cookie: userB.cookie,
        },
        body: JSON.stringify({
          name: 'Beatrice Laurent',
          phone: '555-2222',
        }),
      });
      assert.strictEqual(resB.status, 201);
      const bodyB = await resB.json();
      assert.strictEqual(String(bodyB.data.owner), String(userB.user._id));
      customerBId = bodyB.data._id;
    });

    await runTest('Customer validation rejects missing name or phone (400)', async () => {
      const res = await fetch(`${baseUrl}/api/customers`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://localhost:5173',
          Cookie: userA.cookie,
        },
        body: JSON.stringify({ name: '   ', phone: '555-0000' }),
      });
      assert.strictEqual(res.status, 400);
    });

    await runTest('Customer list and search return only the authenticated user’s records', async () => {
      const listARes = await fetch(`${baseUrl}/api/customers`, {
        headers: { Cookie: userA.cookie },
      });
      const listA = await listARes.json();
      assert.strictEqual(listA.count, 1);
      assert.strictEqual(listA.data[0]._id, customerAId);

      // Searching for User B's customer name returns 0 results for User A
      const searchARes = await fetch(`${baseUrl}/api/customers?search=Beatrice`, {
        headers: { Cookie: userA.cookie },
      });
      const searchA = await searchARes.json();
      assert.strictEqual(searchA.count, 0);

      const listBRes = await fetch(`${baseUrl}/api/customers`, {
        headers: { Cookie: userB.cookie },
      });
      const listB = await listBRes.json();
      assert.strictEqual(listB.count, 1);
      assert.strictEqual(listB.data[0]._id, customerBId);
    });

    await runTest('User B cannot retrieve, update, or delete User A’s customer (404)', async () => {
      const getRes = await fetch(`${baseUrl}/api/customers/${customerAId}`, {
        headers: { Cookie: userB.cookie },
      });
      assert.strictEqual(getRes.status, 404);

      const putRes = await fetch(`${baseUrl}/api/customers/${customerAId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://localhost:5173',
          Cookie: userB.cookie,
        },
        body: JSON.stringify({ name: 'Hijacked Name', owner: userB.user._id }),
      });
      assert.strictEqual(putRes.status, 404);

      const delRes = await fetch(`${baseUrl}/api/customers/${customerAId}`, {
        method: 'DELETE',
        headers: {
          Origin: 'http://localhost:5173',
          Cookie: userB.cookie,
        },
      });
      assert.strictEqual(delRes.status, 404);

      // Confirm User A's customer is intact
      const verifyARes = await fetch(`${baseUrl}/api/customers/${customerAId}`, {
        headers: { Cookie: userA.cookie },
      });
      assert.strictEqual(verifyARes.status, 200);
      const verifyA = await verifyARes.json();
      assert.strictEqual(verifyA.data.name, 'Adeline Dupont');
    });

    await runTest('User A update preserves owner even if spoofed owner is sent in PUT body', async () => {
      const putRes = await fetch(`${baseUrl}/api/customers/${customerAId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://localhost:5173',
          Cookie: userA.cookie,
        },
        body: JSON.stringify({
          owner: userB.user._id, // Spoofed owner on update
          name: 'Adeline Dupont-Morel',
          phone: '555-1111',
          notes: 'Updated note',
        }),
      });
      assert.strictEqual(putRes.status, 200);
      const putBody = await putRes.json();
      assert.strictEqual(putBody.data.name, 'Adeline Dupont-Morel');
      assert.strictEqual(String(putBody.data.owner), String(userA.user._id));
    });

    await runTest('Deletion protections (409) remain intact for orders and order groups without leaking across users', async () => {
      // Link an Order owned by User A
      const order = await Order.create({
        owner: userA.user._id,
        customer: customerAId,
        garment: { title: 'Evening Gown' },
      });

      // User B still receives 404 (does not see 409 oracle)
      const delB = await fetch(`${baseUrl}/api/customers/${customerAId}`, {
        method: 'DELETE',
        headers: {
          Origin: 'http://localhost:5173',
          Cookie: userB.cookie,
        },
      });
      assert.strictEqual(delB.status, 404);

      // User A receives 409 due to linked Order
      const delAOrder = await fetch(`${baseUrl}/api/customers/${customerAId}`, {
        method: 'DELETE',
        headers: {
          Origin: 'http://localhost:5173',
          Cookie: userA.cookie,
        },
      });
      assert.strictEqual(delAOrder.status, 409);

      await Order.findByIdAndDelete(order._id);

      // Link an OrderGroup owned by User A
      const group = await OrderGroup.create({
        owner: userA.user._id,
        primaryCustomer: customerAId,
        title: 'Wedding Suite',
      });

      const delAGroup = await fetch(`${baseUrl}/api/customers/${customerAId}`, {
        method: 'DELETE',
        headers: {
          Origin: 'http://localhost:5173',
          Cookie: userA.cookie,
        },
      });
      assert.strictEqual(delAGroup.status, 409);

      await OrderGroup.findByIdAndDelete(group._id);

      // Now deletion succeeds for User A
      const delSuccess = await fetch(`${baseUrl}/api/customers/${customerAId}`, {
        method: 'DELETE',
        headers: {
          Origin: 'http://localhost:5173',
          Cookie: userA.cookie,
        },
      });
      assert.strictEqual(delSuccess.status, 200);
    });
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await mongoose.disconnect();
    await mongod.stop();
  }

  console.log(`\nStage 3 Section 2 Tests Complete: ${passed}/${total} passed.\n`);
}

runAll().catch((err) => {
  console.error(err);
  process.exit(1);
});
