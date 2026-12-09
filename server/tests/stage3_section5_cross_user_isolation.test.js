/**
 * Stage 3 Section 5 Verification Suite:
 * Comprehensive bidirectional cross-user isolation (User A <-> User B)
 * including direct-recipient orders without linked customer profiles,
 * customers, standalone orders, and OrderGroups against temporary MongoMemoryServer (`fashionorder_test`).
 */

const assert = require('assert');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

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
  console.log('\n--- Starting Stage 3 Section 5 Bidirectional & Direct-Recipient Isolation Tests ---\n');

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
    const userA = await registerUser(baseUrl, 'Maison Alpha', 'alpha@atelier.local');
    const userB = await registerUser(baseUrl, 'Maison Beta', 'beta@atelier.local');

    // Create User A and User B customers
    const custARes = await fetch(`${baseUrl}/api/customers`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'http://localhost:5173',
        Cookie: userA.cookie,
      },
      body: JSON.stringify({
        name: 'Alpha Client',
        phone: '555-0001',
        measurements: { unit: 'inches', standard: { bust: 34 } },
      }),
    });
    assert.strictEqual(custARes.status, 201);
    const custA = (await custARes.json()).data;

    const custBRes = await fetch(`${baseUrl}/api/customers`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'http://localhost:5173',
        Cookie: userB.cookie,
      },
      body: JSON.stringify({
        name: 'Beta Client',
        phone: '555-0002',
        measurements: { unit: 'cm', standard: { bust: 92 } },
      }),
    });
    assert.strictEqual(custBRes.status, 201);
    const custB = (await custBRes.json()).data;

    // Create direct-recipient orders (customer: null) for both User A and User B
    let directOrderA = null;
    let directOrderB = null;
    let groupB = null;

    await runTest('Direct-recipient orders without linked customer profiles assign owner and stay isolated', async () => {
      const resA = await fetch(`${baseUrl}/api/orders`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://localhost:5173',
          Cookie: userA.cookie,
        },
        body: JSON.stringify({
          owner: userB.user._id, // Spoofed owner ignored
          recipient: { name: 'Direct Guest A', phone: '555-8100', notes: 'Choir soloist' },
          garment: { title: 'Gold Brocade Stole', category: 'Other' },
          measurementSnapshot: { unit: 'inches', standard: { shoulderWidth: 16 } },
        }),
      });
      assert.strictEqual(resA.status, 201);
      directOrderA = (await resA.json()).data;
      assert.strictEqual(directOrderA.customer, null);
      assert.strictEqual(String(directOrderA.owner), String(userA.user._id));

      const resB = await fetch(`${baseUrl}/api/orders`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://localhost:5173',
          Cookie: userB.cookie,
        },
        body: JSON.stringify({
          recipient: { name: 'Direct Guest B', phone: '555-8200', notes: 'Page boy' },
          garment: { title: 'Linen Waistcoat', category: 'Suit' },
          measurementSnapshot: { unit: 'cm', standard: { chest: 76 } },
        }),
      });
      assert.strictEqual(resB.status, 201);
      directOrderB = (await resB.json()).data;
      assert.strictEqual(directOrderB.customer, null);
      assert.strictEqual(String(directOrderB.owner), String(userB.user._id));

      // Owner can edit direct recipient safely
      const editA = await fetch(`${baseUrl}/api/orders/${directOrderA._id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://localhost:5173',
          Cookie: userA.cookie,
        },
        body: JSON.stringify({
          recipient: { name: 'Direct Guest A Edited', phone: '555-8101', notes: 'Soloist' },
        }),
      });
      assert.strictEqual(editA.status, 200);
      assert.strictEqual((await editA.json()).data.recipient.name, 'Direct Guest A Edited');

      // User B cannot search, view, edit, status-update, or delete User A's direct-recipient order
      const searchB = await (
        await fetch(`${baseUrl}/api/orders?search=Direct%20Guest%20A`, {
          headers: { Cookie: userB.cookie },
        })
      ).json();
      assert.strictEqual(searchB.count, 0);

      assert.strictEqual(
        (await fetch(`${baseUrl}/api/orders/${directOrderA._id}`, { headers: { Cookie: userB.cookie } })).status,
        404
      );
      assert.strictEqual(
        (
          await fetch(`${baseUrl}/api/orders/${directOrderA._id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:5173', Cookie: userB.cookie },
            body: JSON.stringify({ recipient: { name: 'Hijacked' } }),
          })
        ).status,
        404
      );
      assert.strictEqual(
        (
          await fetch(`${baseUrl}/api/orders/${directOrderA._id}/status`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:5173', Cookie: userB.cookie },
            body: JSON.stringify({ status: 'completed' }),
          })
        ).status,
        404
      );
      assert.strictEqual(
        (
          await fetch(`${baseUrl}/api/orders/${directOrderA._id}`, {
            method: 'DELETE',
            headers: { Origin: 'http://localhost:5173', Cookie: userB.cookie },
          })
        ).status,
        404
      );
    });

    await runTest('User A cannot access, modify, link, or delete User B’s customers, orders, or OrderGroups', async () => {
      // Create an OrderGroup + linked order + direct child under User B
      const groupBRes = await fetch(`${baseUrl}/api/order-groups`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://localhost:5173',
          Cookie: userB.cookie,
        },
        body: JSON.stringify({
          primaryCustomerId: custB._id,
          title: 'Beta Bridal Suite',
          orders: [
            { customerId: custB._id, garment: { title: 'Beta Gown' } },
            { recipient: { name: 'Beta Bridesmaid' }, garment: { title: 'Beta Slip' } },
          ],
        }),
      });
      assert.strictEqual(groupBRes.status, 201);
      groupB = (await groupBRes.json()).data;

      // User A cannot see User B's customers, orders, or groups in list endpoints
      const listCustA = await (await fetch(`${baseUrl}/api/customers`, { headers: { Cookie: userA.cookie } })).json();
      assert.strictEqual(listCustA.data.some((c) => c._id === custB._id), false);

      const listOrdersA = await (await fetch(`${baseUrl}/api/orders`, { headers: { Cookie: userA.cookie } })).json();
      assert.strictEqual(listOrdersA.data.some((o) => o._id === directOrderB._id), false);
      assert.strictEqual(listOrdersA.data.some((o) => o._id === groupB.orders[0]._id), false);

      const listGroupsA = await (await fetch(`${baseUrl}/api/order-groups`, { headers: { Cookie: userA.cookie } })).json();
      assert.strictEqual(listGroupsA.count, 0);

      // User A cannot read, edit, or delete User B's customer
      assert.strictEqual((await fetch(`${baseUrl}/api/customers/${custB._id}`, { headers: { Cookie: userA.cookie } })).status, 404);
      assert.strictEqual(
        (
          await fetch(`${baseUrl}/api/customers/${custB._id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:5173', Cookie: userA.cookie },
            body: JSON.stringify({ name: 'Hijacked Beta Client' }),
          })
        ).status,
        404
      );
      assert.strictEqual(
        (
          await fetch(`${baseUrl}/api/customers/${custB._id}`, {
            method: 'DELETE',
            headers: { Origin: 'http://localhost:5173', Cookie: userA.cookie },
          })
        ).status,
        404
      );

      // User A cannot read, edit, status-update, or delete User B's direct-recipient or group-child orders
      for (const targetOrderId of [directOrderB._id, groupB.orders[0]._id, groupB.orders[1]._id]) {
        assert.strictEqual(
          (await fetch(`${baseUrl}/api/orders/${targetOrderId}`, { headers: { Cookie: userA.cookie } })).status,
          404
        );
        assert.strictEqual(
          (
            await fetch(`${baseUrl}/api/orders/${targetOrderId}`, {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:5173', Cookie: userA.cookie },
              body: JSON.stringify({ garment: { title: 'Tampered' } }),
            })
          ).status,
          404
        );
        assert.strictEqual(
          (
            await fetch(`${baseUrl}/api/orders/${targetOrderId}/status`, {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:5173', Cookie: userA.cookie },
              body: JSON.stringify({ status: 'completed' }),
            })
          ).status,
          404
        );
        assert.strictEqual(
          (
            await fetch(`${baseUrl}/api/orders/${targetOrderId}`, {
              method: 'DELETE',
              headers: { Origin: 'http://localhost:5173', Cookie: userA.cookie },
            })
          ).status,
          404
        );
      }

      // User A cannot read, update, addOrder to, or delete User B's OrderGroup
      assert.strictEqual(
        (await fetch(`${baseUrl}/api/order-groups/${groupB._id}`, { headers: { Cookie: userA.cookie } })).status,
        404
      );
      assert.strictEqual(
        (
          await fetch(`${baseUrl}/api/order-groups/${groupB._id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:5173', Cookie: userA.cookie },
            body: JSON.stringify({ title: 'Tampered Group' }),
          })
        ).status,
        404
      );
      assert.strictEqual(
        (
          await fetch(`${baseUrl}/api/order-groups/${groupB._id}/orders`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:5173', Cookie: userA.cookie },
            body: JSON.stringify({ customerId: custA._id, garment: { title: 'Sneaky' } }),
          })
        ).status,
        404
      );
      assert.strictEqual(
        (
          await fetch(`${baseUrl}/api/order-groups/${groupB._id}`, {
            method: 'DELETE',
            headers: { Origin: 'http://localhost:5173', Cookie: userA.cookie },
          })
        ).status,
        404
      );

      // User A cannot link User B's customer or group when creating new orders/groups
      assert.strictEqual(
        (
          await fetch(`${baseUrl}/api/orders`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:5173', Cookie: userA.cookie },
            body: JSON.stringify({ customerId: custB._id, garment: { title: 'Cross Link' } }),
          })
        ).status,
        404
      );
      assert.strictEqual(
        (
          await fetch(`${baseUrl}/api/order-groups`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:5173', Cookie: userA.cookie },
            body: JSON.stringify({
              primaryCustomerId: custB._id,
              title: 'Cross Group',
              orders: [{ customerId: custA._id, garment: { title: 'Dress' } }],
            }),
          })
        ).status,
        404
      );
    });
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await mongoose.disconnect();
    await mongod.stop();
  }

  console.log(`\nStage 3 Section 5 Tests Complete: ${passed}/${total} passed.\n`);
}

runAll().catch((err) => {
  console.error(err);
  process.exit(1);
});
