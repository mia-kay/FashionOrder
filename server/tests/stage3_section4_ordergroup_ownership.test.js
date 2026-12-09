/**
 * Stage 3 Section 4 Verification Suite:
 * Verifies orderGroupController.js owner isolation, mixed linked + direct-recipient child orders,
 * cross-user primary/child customer linking protection, snapshot preservation, atomic rollback,
 * child order ownership/independence, group updates, and 409 deletion protection
 * against temporary MongoMemoryServer (`fashionorder_test`).
 */

const assert = require('assert');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const Order = require('../models/Order');
const OrderGroup = require('../models/OrderGroup');
const orderGroupController = require('../controllers/orderGroupController');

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
  console.log('\n--- Starting Stage 3 Section 4 OrderGroup Ownership & Multi-Garment Tests ---\n');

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
    const userA = await registerUser(baseUrl, 'Atelier A', 'group_a@test.local');
    const userB = await registerUser(baseUrl, 'Atelier B', 'group_b@test.local');

    const custA1 = await createCustomer(baseUrl, userA.cookie, {
      name: 'Adeline Dupont',
      phone: '555-1001',
      measurements: {
        unit: 'inches',
        standard: { bust: 34, waist: 26, hips: 36 },
        custom: [{ label: 'Hollow to Hem', value: 58, unit: 'inches' }],
      },
    });

    const custA2 = await createCustomer(baseUrl, userA.cookie, {
      name: 'Henri Dupont',
      phone: '555-1002',
      measurements: {
        unit: 'cm',
        standard: { chest: 100, neck: 40, waist: 84 },
      },
    });

    const custB1 = await createCustomer(baseUrl, userB.cookie, {
      name: 'Sabine Laurent',
      phone: '555-2001',
      measurements: {
        unit: 'inches',
        standard: { bust: 35, waist: 27 },
      },
    });

    let groupAId = '';
    let childLinkedA1Id = '';
    let childDirectRecipId = '';
    let addedDirectChildId = '';
    let groupBId = '';

    await runTest('Multi-garment creation supports mixed linked + direct recipients, sets owner, and ignores spoofed owner', async () => {
      const res = await fetch(`${baseUrl}/api/order-groups`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://localhost:5173',
          Cookie: userA.cookie,
        },
        body: JSON.stringify({
          owner: userB.user._id, // Spoofed owner on group
          primaryCustomerId: custA1._id,
          title: 'Dupont Family Wedding',
          notes: 'Ceremony + reception pieces',
          orders: [
            {
              owner: userB.user._id, // Spoofed owner on child 1
              customerId: custA1._id,
              garment: { title: 'Bridal Gown', category: 'Dress' },
              production: { status: 'in_progress', deadline: '2026-08-15' },
              specificationHistory: [{ text: 'Silk organza overlay' }],
            },
            {
              customerId: custA2._id,
              garment: { title: 'Groom Tailored Suit', category: 'Suit' },
              production: { status: 'preparing', fittingDate: '2026-07-20' },
            },
            {
              owner: userB.user._id, // Spoofed owner on direct-recipient child 3
              recipient: { name: 'Claire Martin', phone: '555-9900', notes: 'Bridesmaid' },
              garment: { title: 'Bridesmaid Slip Dress', category: 'Dress' },
              measurementSnapshot: {
                unit: 'cm',
                standard: { bust: 86, waist: 68 },
                custom: [{ label: 'Strap Drop', value: 14, unit: 'cm' }],
                notes: 'Direct bridesmaid measurements',
              },
              production: { status: 'fitting_adjustments' },
            },
          ],
        }),
      });

      assert.strictEqual(res.status, 201);
      const body = await res.json();
      const group = body.data;
      assert.strictEqual(String(group.owner), String(userA.user._id));
      assert.match(group.requestNumber, /^REQ-\d+/);
      assert.strictEqual(group.garmentCount, 3);
      assert.strictEqual(group.statusCounts.in_progress, 1);
      assert.strictEqual(group.statusCounts.preparing, 1);
      assert.strictEqual(group.statusCounts.fitting_adjustments, 1);
      assert.strictEqual(group.orders.length, 3);

      for (const child of group.orders) {
        assert.strictEqual(String(child.owner), String(userA.user._id));
        assert.strictEqual(String(child.orderGroup._id), String(group._id));
      }

      const bridalChild = group.orders[0];
      assert.strictEqual(bridalChild.measurementSnapshot.standard.bust, 34);
      assert.strictEqual(bridalChild.measurementSnapshot.custom[0].label, 'Hollow to Hem');
      assert.strictEqual(bridalChild.specificationHistory.length, 1);

      const directChild = group.orders[2];
      assert.strictEqual(directChild.customer, null);
      assert.strictEqual(directChild.recipient.name, 'Claire Martin');
      assert.strictEqual(directChild.measurementSnapshot.standard.bust, 86);
      assert.strictEqual(directChild.measurementSnapshot.custom[0].unit, 'cm');

      groupAId = group._id;
      childLinkedA1Id = bridalChild._id;
      childDirectRecipId = directChild._id;

      // User B creates their own multi-garment group
      const resB = await fetch(`${baseUrl}/api/order-groups`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://localhost:5173',
          Cookie: userB.cookie,
        },
        body: JSON.stringify({
          primaryCustomerId: custB1._id,
          title: 'Laurent Gala',
          orders: [
            {
              customerId: custB1._id,
              garment: { title: 'Velvet Cape', category: 'Other' },
            },
            {
              recipient: { name: 'Lucie Laurent' },
              garment: { title: 'Silk Skirt', category: 'Skirt' },
            },
          ],
        }),
      });
      assert.strictEqual(resB.status, 201);
      groupBId = (await resB.json()).data._id;
    });

    await runTest('Cross-user primaryCustomerId and cross-user child customerId linking are blocked (404) with no partial records', async () => {
      const beforeGroupCount = await OrderGroup.countDocuments({ owner: userB.user._id });
      const beforeOrderCount = await Order.countDocuments({ owner: userB.user._id });

      // Cross-user primaryCustomerId
      const badPrimaryRes = await fetch(`${baseUrl}/api/order-groups`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://localhost:5173',
          Cookie: userB.cookie,
        },
        body: JSON.stringify({
          primaryCustomerId: custA1._id,
          title: 'Hijacked Primary',
          orders: [{ recipient: { name: 'Guest' }, garment: { title: 'Dress' } }],
        }),
      });
      assert.strictEqual(badPrimaryRes.status, 404);

      // Own primaryCustomerId, but child 2 attempts to link User A's customerId
      const badChildRes = await fetch(`${baseUrl}/api/order-groups`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://localhost:5173',
          Cookie: userB.cookie,
        },
        body: JSON.stringify({
          primaryCustomerId: custB1._id,
          title: 'Sneaky Child Link',
          orders: [
            { customerId: custB1._id, garment: { title: 'Valid Child' } },
            { customerId: custA2._id, garment: { title: 'Cross-user Child' } },
          ],
        }),
      });
      assert.strictEqual(badChildRes.status, 404);

      assert.strictEqual(
        await OrderGroup.countDocuments({ owner: userB.user._id }),
        beforeGroupCount
      );
      assert.strictEqual(
        await Order.countDocuments({ owner: userB.user._id }),
        beforeOrderCount
      );
    });

    await runTest('OrderGroup listing and customerId filtering are strictly owner-scoped', async () => {
      const listA = await (
        await fetch(`${baseUrl}/api/order-groups`, { headers: { Cookie: userA.cookie } })
      ).json();
      assert.strictEqual(listA.count, 1);
      assert.strictEqual(listA.data[0]._id, groupAId);
      assert.strictEqual(listA.data[0].garmentCount, 3);

      const listB = await (
        await fetch(`${baseUrl}/api/order-groups`, { headers: { Cookie: userB.cookie } })
      ).json();
      assert.strictEqual(listB.count, 1);
      assert.strictEqual(listB.data[0]._id, groupBId);

      // Filtering by User A's customerId while logged in as User B returns 0
      const crossFilter = await (
        await fetch(`${baseUrl}/api/order-groups?customerId=${custA1._id}`, {
          headers: { Cookie: userB.cookie },
        })
      ).json();
      assert.strictEqual(crossFilter.count, 0);
    });

    await runTest('User B cannot read, update, addOrder to, or delete User A’s OrderGroup (404)', async () => {
      const getRes = await fetch(`${baseUrl}/api/order-groups/${groupAId}`, {
        headers: { Cookie: userB.cookie },
      });
      assert.strictEqual(getRes.status, 404);

      const putRes = await fetch(`${baseUrl}/api/order-groups/${groupAId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://localhost:5173',
          Cookie: userB.cookie,
        },
        body: JSON.stringify({ title: 'Tampered Group', owner: userB.user._id }),
      });
      assert.strictEqual(putRes.status, 404);

      const addOrderRes = await fetch(`${baseUrl}/api/order-groups/${groupAId}/orders`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://localhost:5173',
          Cookie: userB.cookie,
        },
        body: JSON.stringify({
          customerId: custB1._id,
          garment: { title: 'Injected Child' },
        }),
      });
      assert.strictEqual(addOrderRes.status, 404);

      // Should return 404 (not 409) to avoid leaking child order existence cross-tenant
      const delRes = await fetch(`${baseUrl}/api/order-groups/${groupAId}`, {
        method: 'DELETE',
        headers: { Origin: 'http://localhost:5173', Cookie: userB.cookie },
      });
      assert.strictEqual(delRes.status, 404);
    });

    await runTest('User A can add a direct-recipient child order, update child orders independently, and preserve snapshots', async () => {
      // Add direct-recipient child via POST /api/order-groups/:id/orders
      const addRes = await fetch(`${baseUrl}/api/order-groups/${groupAId}/orders`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://localhost:5173',
          Cookie: userA.cookie,
        },
        body: JSON.stringify({
          owner: userB.user._id, // Spoofed owner ignored
          recipient: { name: 'Margot Moreau', phone: '555-7777', notes: 'Flower girl' },
          garment: { title: 'Organza Sash Dress', category: 'Dress' },
          measurementSnapshot: { unit: 'inches', standard: { bust: 24, waist: 22 } },
        }),
      });
      assert.strictEqual(addRes.status, 201);
      const added = (await addRes.json()).data;
      assert.strictEqual(String(added.owner), String(userA.user._id));
      assert.strictEqual(added.recipient.name, 'Margot Moreau');
      addedDirectChildId = added._id;

      // Update primary customer measurements; child bridal gown snapshot must remain 34
      const custPut = await fetch(`${baseUrl}/api/customers/${custA1._id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://localhost:5173',
          Cookie: userA.cookie,
        },
        body: JSON.stringify({
          measurements: { unit: 'inches', standard: { bust: 38, waist: 30 } },
        }),
      });
      assert.strictEqual(custPut.status, 200);

      // Update direct-recipient child status & specs independently; User B cannot touch it
      const statusB = await fetch(`${baseUrl}/api/orders/${childDirectRecipId}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://localhost:5173',
          Cookie: userB.cookie,
        },
        body: JSON.stringify({ status: 'completed' }),
      });
      assert.strictEqual(statusB.status, 404);

      const statusA = await fetch(`${baseUrl}/api/orders/${childDirectRecipId}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://localhost:5173',
          Cookie: userA.cookie,
        },
        body: JSON.stringify({ status: 'completed' }),
      });
      assert.strictEqual(statusA.status, 200);

      // Verify group summary reflects 4 orders and snapshot preservation
      const groupGet = await (
        await fetch(`${baseUrl}/api/order-groups/${groupAId}`, {
          headers: { Cookie: userA.cookie },
        })
      ).json();
      assert.strictEqual(groupGet.data.garmentCount, 4);
      assert.strictEqual(groupGet.data.statusCounts.completed, 1);

      const bridal = groupGet.data.orders.find((o) => o._id === childLinkedA1Id);
      assert.strictEqual(bridal.measurementSnapshot.standard.bust, 34);
    });

    await runTest('User A can update OrderGroup metadata without altering owner', async () => {
      const putRes = await fetch(`${baseUrl}/api/order-groups/${groupAId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://localhost:5173',
          Cookie: userA.cookie,
        },
        body: JSON.stringify({
          owner: userB.user._id, // Spoofed owner ignored
          title: 'Dupont Family Wedding (Updated)',
          notes: 'Updated shared notes',
        }),
      });
      assert.strictEqual(putRes.status, 200);
      const updated = (await putRes.json()).data;
      assert.strictEqual(updated.title, 'Dupont Family Wedding (Updated)');
      assert.strictEqual(String(updated.owner), String(userA.user._id));
    });

    await runTest('OrderGroup create rolls back group and partially created child orders on failure', async () => {
      const origOrderCreate = Order.create.bind(Order);
      let calls = 0;

      const beforeGroupCount = await OrderGroup.countDocuments({ owner: userA.user._id });
      const beforeOrderCount = await Order.countDocuments({ owner: userA.user._id });

      Order.create = async (payload) => {
        calls++;
        if (calls === 2) {
          throw new Error('Simulated child write failure');
        }
        return origOrderCreate(payload);
      };

      let caught = null;
      const mockRes = {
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

      try {
        await orderGroupController.create(
          {
            user: { _id: userA.user._id },
            body: {
              primaryCustomerId: custA1._id,
              title: 'Rollback Test Group',
              orders: [
                { customerId: custA1._id, garment: { title: 'Child 1' } },
                { recipient: { name: 'Guest 2' }, garment: { title: 'Child 2' } },
              ],
            },
          },
          mockRes,
          (err) => {
            caught = err;
          }
        );
      } finally {
        Order.create = origOrderCreate;
      }

      assert.ok(caught, 'Expected simulated failure to be forwarded to error middleware');
      assert.strictEqual(
        await OrderGroup.countDocuments({ owner: userA.user._id }),
        beforeGroupCount,
        'Group must be rolled back'
      );
      assert.strictEqual(
        await Order.countDocuments({ owner: userA.user._id }),
        beforeOrderCount,
        'First child order must be rolled back'
      );
    });

    await runTest('Deletion protection blocks deleting non-empty OrderGroup (409) and allows deleting once children are removed', async () => {
      const blockedDel = await fetch(`${baseUrl}/api/order-groups/${groupAId}`, {
        method: 'DELETE',
        headers: { Origin: 'http://localhost:5173', Cookie: userA.cookie },
      });
      assert.strictEqual(blockedDel.status, 409);

      // Delete all 4 child orders belonging to groupA
      const groupGet = await (
        await fetch(`${baseUrl}/api/order-groups/${groupAId}`, {
          headers: { Cookie: userA.cookie },
        })
      ).json();

      for (const child of groupGet.data.orders) {
        const delChild = await fetch(`${baseUrl}/api/orders/${child._id}`, {
          method: 'DELETE',
          headers: { Origin: 'http://localhost:5173', Cookie: userA.cookie },
        });
        assert.strictEqual(delChild.status, 200);
      }

      // Now User A can delete the empty group
      const okDel = await fetch(`${baseUrl}/api/order-groups/${groupAId}`, {
        method: 'DELETE',
        headers: { Origin: 'http://localhost:5173', Cookie: userA.cookie },
      });
      assert.strictEqual(okDel.status, 200);

      const confirmGone = await fetch(`${baseUrl}/api/order-groups/${groupAId}`, {
        headers: { Cookie: userA.cookie },
      });
      assert.strictEqual(confirmGone.status, 404);
      assert.ok(addedDirectChildId);
    });
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await mongoose.disconnect();
    await mongod.stop();
  }

  console.log(`\nStage 3 Section 4 Tests Complete: ${passed}/${total} passed.\n`);
}

runAll().catch((err) => {
  console.error(err);
  process.exit(1);
});
