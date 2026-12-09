/**
 * Verification Script for Temporary Local MongoDB Testing Environment
 *
 * Verifies:
 * 1. Temporary MongoDB instance starts cleanly using local temporary storage.
 * 2. Mongoose connects successfully to the local loopback instance.
 * 3. Express server starts on port 5000.
 * 4. GET /api/health returns HTTP 200 with healthy payload.
 * 5. A customer test record can be created, retrieved and deleted through HTTP REST API against real MongoDB storage.
 * 6. Shutting down the runner stops both Express and MongoDB cleanly.
 */

const assert = require('assert');
const http = require('http');
const mongoose = require('mongoose');
const { start } = require('../dev-memory');

function httpRequest(options, postData = null) {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => {
        let json = null;
        try {
          json = JSON.parse(data);
        } catch {
          json = data;
        }
        resolve({ statusCode: res.statusCode, headers: res.headers, body: json });
      });
    });

    req.on('error', (err) => reject(err));

    if (postData) {
      req.write(typeof postData === 'string' ? postData : JSON.stringify(postData));
    }
    req.end();
  });
}

async function runVerification() {
  console.log('\n======================================================');
  console.log('   Testing Temporary MongoDB Testing Environment');
  console.log('======================================================\n');

  let runner = null;

  try {
    // 1. Start temporary environment
    runner = await start('5000');
    assert.ok(runner, 'Runner instance must be returned');
    assert.ok(runner.uri, 'MongoDB URI must exist');
    assert.match(runner.uri, /^mongodb:\/\/127\.0\.0\.1:/, 'URI must be local loopback only');
    console.log('✓ PASS: Temporary MongoDB instance started on local loopback');

    // 2. Verify Mongoose connection state
    assert.strictEqual(mongoose.connection.readyState, 1, 'Mongoose must be connected (readyState = 1)');
    console.log('✓ PASS: Mongoose connected successfully to temporary MongoDB');

    // 3. Verify Express server health check on port 5000
    const healthRes = await httpRequest({
      hostname: '127.0.0.1',
      port: 5000,
      path: '/api/health',
      method: 'GET',
    });

    assert.strictEqual(healthRes.statusCode, 200);
    assert.strictEqual(healthRes.body.status, 'healthy');
    console.log('✓ PASS: Express server running on port 5000; GET /api/health returned HTTP 200');

    // 4. Authenticate temporary test user for protected REST API lifecycle
    const regRes = await httpRequest(
      {
        hostname: '127.0.0.1',
        port: 5000,
        path: '/api/auth/register',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://localhost:5173',
        },
      },
      {
        name: 'Temporary Test Tailor',
        email: 'temptailor@example.com',
        password: 'tempPassword123',
      }
    );

    assert.strictEqual(regRes.statusCode, 201);
    const rawCookie = Array.isArray(regRes.headers['set-cookie'])
      ? regRes.headers['set-cookie'][0]
      : regRes.headers['set-cookie'];
    assert.ok(rawCookie, 'Auth cookie must be issued');
    const authCookie = rawCookie.split(';')[0];

    // 5. Test Record Lifecycle: Create
    const newCustomerPayload = {
      name: 'Temporary Test Client',
      phone: '+1 (555) 019-2834',
      email: 'testclient@example.com',
      measurements: {
        unit: 'inches',
        standard: { bust: 36, waist: 28, hips: 38 },
        custom: [{ label: 'Nape to Waist', value: 16.5, unit: 'inches' }],
      },
    };

    const createRes = await httpRequest(
      {
        hostname: '127.0.0.1',
        port: 5000,
        path: '/api/customers',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://localhost:5173',
          Cookie: authCookie,
        },
      },
      newCustomerPayload
    );

    assert.strictEqual(createRes.statusCode, 201);
    assert.strictEqual(createRes.body.success, true);
    const createdId = createRes.body.data._id;
    assert.ok(createdId, 'Record ID must be returned');
    console.log(`✓ PASS: Created test customer record via REST API (ID: ${createdId})`);

    // 6. Test Record Lifecycle: Retrieve
    const getRes = await httpRequest({
      hostname: '127.0.0.1',
      port: 5000,
      path: `/api/customers/${createdId}`,
      method: 'GET',
      headers: {
        Cookie: authCookie,
      },
    });

    assert.strictEqual(getRes.statusCode, 200);
    assert.strictEqual(getRes.body.data.name, 'Temporary Test Client');
    assert.strictEqual(getRes.body.data.measurements.custom[0].label, 'Nape to Waist');
    console.log('✓ PASS: Retrieved test customer record from temporary database');

    // 7. Test Record Lifecycle: Delete
    const deleteRes = await httpRequest({
      hostname: '127.0.0.1',
      port: 5000,
      path: `/api/customers/${createdId}`,
      method: 'DELETE',
      headers: {
        Origin: 'http://localhost:5173',
        Cookie: authCookie,
      },
    });

    assert.strictEqual(deleteRes.statusCode, 200);
    assert.strictEqual(deleteRes.body.success, true);
    console.log('✓ PASS: Deleted test customer record via REST API');

    // Confirm deletion
    const verifyDeleteRes = await httpRequest({
      hostname: '127.0.0.1',
      port: 5000,
      path: `/api/customers/${createdId}`,
      method: 'GET',
      headers: {
        Cookie: authCookie,
      },
    });
    assert.strictEqual(verifyDeleteRes.statusCode, 404);
    console.log('✓ PASS: Verified test record is completely removed (HTTP 404)');

    // 7. Verify Clean Shutdown
    console.log('\nTesting graceful shutdown...');
    await runner.stop();
    assert.strictEqual(mongoose.connection.readyState, 0, 'Mongoose must be disconnected after shutdown');
    console.log('✓ PASS: Express server closed and temporary MongoDB stopped cleanly');

    console.log('\n======================================================');
    console.log('   All Temporary MongoDB Environment Checks PASSED!');
    console.log('======================================================\n');
    process.exit(0);
  } catch (err) {
    console.error('\n✗ Verification Failed with error:', err);
    if (runner) {
      try {
        await runner.stop();
      } catch {}
    }
    process.exit(1);
  }
}

runVerification();

