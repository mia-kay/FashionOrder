/**
 * Stage 3 Section 1 Verification Suite:
 * Verifies server.js middleware stack:
 * - /api/health remains accessible
 * - /api/customers, /api/orders, /api/order-groups reject unauthenticated requests (401)
 * - /api/auth register, me, login, logout lifecycle works with HttpOnly cookie over HTTP
 * - CORS enforces allowlisted origins with credentials
 * - CSRF protection blocks untrusted Origin/Referer, form-encoded payloads, and headerless cookie mutations
 *
 * Uses temporary MongoMemoryServer on 127.0.0.1 (`fashionorder_test`).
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

async function runAll() {
  console.log('\n--- Starting Stage 3 Section 1 Server Security Tests ---\n');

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
    await runTest('Health endpoint is accessible and reports healthy', async () => {
      const res = await fetch(`${baseUrl}/api/health`);
      assert.strictEqual(res.status, 200);
      const data = await res.json();
      assert.strictEqual(data.status, 'healthy');
    });

    await runTest('Protected resource routes return 401 without authentication', async () => {
      for (const path of ['/api/customers', '/api/orders', '/api/order-groups', '/api/auth/me']) {
        const res = await fetch(`${baseUrl}${path}`);
        assert.strictEqual(res.status, 401, `Expected 401 for unauthenticated GET ${path}`);
      }

      const postRes = await fetch(`${baseUrl}/api/customers`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://localhost:5173',
        },
        body: JSON.stringify({ name: 'Unauth Client', phone: '555-0000' }),
      });
      assert.strictEqual(postRes.status, 401);
    });

    await runTest('CORS allows configured dev origin with credentials and omits header for untrusted origin', async () => {
      const allowedRes = await fetch(`${baseUrl}/api/health`, {
        headers: { Origin: 'http://localhost:5173' },
      });
      assert.strictEqual(
        allowedRes.headers.get('access-control-allow-origin'),
        'http://localhost:5173'
      );
      assert.strictEqual(allowedRes.headers.get('access-control-allow-credentials'), 'true');

      const blockedRes = await fetch(`${baseUrl}/api/health`, {
        headers: { Origin: 'https://evil.example.com' },
      });
      assert.strictEqual(blockedRes.headers.get('access-control-allow-origin'), null);
    });

    let authCookie = '';

    await runTest('Auth register -> /me -> logout -> login lifecycle works via HTTP cookie', async () => {
      const regRes = await fetch(`${baseUrl}/api/auth/register`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://localhost:5173',
        },
        body: JSON.stringify({
          name: 'Maison Celine',
          email: 'celine@maison.test',
          password: 'securePassword99',
        }),
      });
      assert.strictEqual(regRes.status, 201);
      const regData = await regRes.json();
      assert.strictEqual(regData.data.email, 'celine@maison.test');
      assert.strictEqual(regData.data.passwordHash, undefined);

      authCookie = extractCookie(regRes.headers.get('set-cookie'));

      const meRes = await fetch(`${baseUrl}/api/auth/me`, {
        headers: { Cookie: authCookie },
      });
      assert.strictEqual(meRes.status, 200);
      const meData = await meRes.json();
      assert.strictEqual(meData.data.email, 'celine@maison.test');

      const logoutRes = await fetch(`${baseUrl}/api/auth/logout`, {
        method: 'POST',
        headers: {
          Origin: 'http://localhost:5173',
          Cookie: authCookie,
        },
      });
      assert.strictEqual(logoutRes.status, 200);

      const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://localhost:5173',
        },
        body: JSON.stringify({
          email: 'celine@maison.test',
          password: 'securePassword99',
        }),
      });
      assert.strictEqual(loginRes.status, 200);
      authCookie = extractCookie(loginRes.headers.get('set-cookie'));
    });

    await runTest('CSRF protection blocks untrusted Origin, untrusted Referer, form payloads, and headerless cookie mutations', async () => {
      // 1. Untrusted Origin
      const badOriginRes = await fetch(`${baseUrl}/api/customers`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'https://attacker.example',
          Cookie: authCookie,
        },
        body: JSON.stringify({ name: 'Test', phone: '123' }),
      });
      assert.strictEqual(badOriginRes.status, 403);

      // 2. Untrusted Referer without Origin
      const badRefererRes = await fetch(`${baseUrl}/api/customers`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Referer: 'https://attacker.example/exploit.html',
          Cookie: authCookie,
        },
        body: JSON.stringify({ name: 'Test', phone: '123' }),
      });
      assert.strictEqual(badRefererRes.status, 403);

      // 3. Simple form Content-Type blocked even from allowed origin
      const formTypeRes = await fetch(`${baseUrl}/api/customers`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Origin: 'http://localhost:5173',
          Cookie: authCookie,
        },
        body: 'name=Test&phone=123',
      });
      assert.strictEqual(formTypeRes.status, 403);

      // 4. Cookie-authenticated mutation with no Origin, Referer, or X-Requested-With blocked
      const noHeaderRes = await fetch(`${baseUrl}/api/auth/logout`, {
        method: 'POST',
        headers: {
          Cookie: authCookie,
        },
      });
      assert.strictEqual(noHeaderRes.status, 403);

      // 5. Same mutation succeeds with X-Requested-With header
      const validHeaderRes = await fetch(`${baseUrl}/api/auth/logout`, {
        method: 'POST',
        headers: {
          'X-Requested-With': 'FashionOrder',
          Cookie: authCookie,
        },
      });
      assert.strictEqual(validHeaderRes.status, 200);
    });
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await mongoose.disconnect();
    await mongod.stop();
  }

  console.log(`\nStage 3 Section 1 Tests Complete: ${passed}/${total} passed.\n`);
}

runAll().catch((err) => {
  console.error(err);
  process.exit(1);
});
