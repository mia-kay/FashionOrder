/**
 * Stage 2 Verification Suite: Auth Models, Password Hashing, JWT Cookies,
 * Rate Limiting, Auth Middleware, and Ownership Schema Requirements.
 *
 * Uses temporary in-memory/loopback test harnesses; leaves no persistent DB records.
 */

const assert = require('assert');
const http = require('http');
const express = require('express');
const cookieParser = require('cookie-parser');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');

const User = require('../models/User');
const Customer = require('../models/Customer');
const Order = require('../models/Order');
const OrderGroup = require('../models/OrderGroup');
const authController = require('../controllers/authController');
const { requireAuth } = require('../middleware/authMiddleware');
const authRoutes = require('../routes/authRoutes');
const { COOKIE_NAME, signAuthToken, verifyAuthToken } = require('../utils/jwt');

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

function createMockRes() {
  return {
    statusCode: 200,
    body: null,
    cookies: {},
    clearedCookies: {},
    status(code) {
      this.statusCode = code;
      return this;
    },
    cookie(name, val, opts) {
      this.cookies[name] = { val, opts };
      return this;
    },
    clearCookie(name, opts) {
      this.clearedCookies[name] = { opts };
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

async function runAll() {
  console.log('\n--- Starting Stage 2 Auth & Ownership Model Tests ---\n');

  await runTest('User schema validates email/name/passwordHash and hides passwordHash in toSafeObject', async () => {
    const valid = new User({
      name: '  Claire Atelier  ',
      email: 'CLAIRE@Atelier.com ',
      passwordHash: '$2a$10$examplehashvalue12345678901234567890',
    });
    await valid.validate();
    assert.strictEqual(valid.name, 'Claire Atelier');
    assert.strictEqual(valid.email, 'claire@atelier.com');

    const safe = valid.toSafeObject();
    assert.strictEqual(safe.email, 'claire@atelier.com');
    assert.strictEqual(safe.passwordHash, undefined);

    const invalidEmail = new User({
      name: 'Claire',
      email: 'not-an-email',
      passwordHash: 'hash',
    });
    let threw = false;
    try {
      await invalidEmail.validate();
    } catch {
      threw = true;
    }
    assert.ok(threw, 'User schema should reject invalid email format');
  });

  await runTest('JWT utility signs and verifies tokens', async () => {
    const id = new mongoose.Types.ObjectId();
    const token = signAuthToken(id);
    const decoded = verifyAuthToken(token);
    assert.strictEqual(decoded.sub, String(id));
  });

  await runTest('Customer, Order, and OrderGroup require an owner ObjectId', async () => {
    const ownerId = new mongoose.Types.ObjectId();

    for (const [label, createBad, createGood] of [
      [
        'Customer',
        () => new Customer({ name: 'Ada', phone: '555-0100' }),
        () => new Customer({ owner: ownerId, name: 'Ada', phone: '555-0100' }),
      ],
      [
        'Order',
        () => new Order({ customer: new mongoose.Types.ObjectId(), garment: { title: 'Gown' } }),
        () =>
          new Order({
            owner: ownerId,
            customer: new mongoose.Types.ObjectId(),
            garment: { title: 'Gown' },
          }),
      ],
      [
        'OrderGroup',
        () => new OrderGroup({ primaryCustomer: new mongoose.Types.ObjectId(), title: 'Bridal' }),
        () =>
          new OrderGroup({
            owner: ownerId,
            primaryCustomer: new mongoose.Types.ObjectId(),
            title: 'Bridal',
          }),
      ],
    ]) {
      let failedWithoutOwner = false;
      try {
        await createBad().validate();
      } catch {
        failedWithoutOwner = true;
      }
      assert.ok(failedWithoutOwner, `${label} must fail validation without owner`);
      await createGood().validate();
    }
  });

  await runTest('authController register, login, duplicate rejection, and logout', async () => {
    const usersByEmail = new Map();
    const usersById = new Map();

    const origFindOne = User.findOne;
    const origCreate = User.create;
    const origFindById = User.findById;

    User.findOne = (query) => ({
      select: (fields) => ({
        lean: async () => {
          const found = usersByEmail.get(query.email);
          return found ? { _id: found._id } : null;
        },
        then: (resolve, reject) => {
          const found = usersByEmail.get(query.email);
          Promise.resolve(found || null).then(resolve, reject);
        },
      }),
    });

    User.create = async ({ name, email, passwordHash }) => {
      const id = new mongoose.Types.ObjectId();
      const doc = new User({ _id: id, name, email, passwordHash });
      await doc.validate();
      const saved = {
        _id: id,
        name: doc.name,
        email: doc.email,
        passwordHash: doc.passwordHash,
        createdAt: new Date(),
        toSafeObject: () => ({
          _id: id,
          name: doc.name,
          email: doc.email,
          createdAt: saved.createdAt,
        }),
      };
      usersByEmail.set(doc.email, saved);
      usersById.set(String(id), saved);
      return saved;
    };

    User.findById = (id) => ({
      select: () => ({
        lean: async () => {
          const u = usersById.get(String(id));
          return u ? { _id: u._id, name: u.name, email: u.email, createdAt: u.createdAt } : null;
        },
      }),
    });

    try {
      // Short password rejected
      const shortRes = createMockRes();
      await authController.register(
        { body: { name: 'Atelier One', email: 'one@atelier.test', password: 'short' } },
        shortRes,
        (err) => {
          throw err;
        }
      );
      assert.strictEqual(shortRes.statusCode, 400);

      // Valid registration
      const regRes = createMockRes();
      await authController.register(
        { body: { name: 'Atelier One', email: 'One@Atelier.Test', password: 'strongPassword123' } },
        regRes,
        (err) => {
          throw err;
        }
      );
      assert.strictEqual(regRes.statusCode, 201);
      assert.strictEqual(regRes.body.data.email, 'one@atelier.test');
      assert.strictEqual(regRes.body.data.passwordHash, undefined);
      assert.ok(regRes.cookies[COOKIE_NAME]?.val, 'Should set auth cookie on register');
      assert.strictEqual(regRes.cookies[COOKIE_NAME].opts.httpOnly, true);

      const stored = usersByEmail.get('one@atelier.test');
      assert.notStrictEqual(stored.passwordHash, 'strongPassword123');
      assert.ok(await bcrypt.compare('strongPassword123', stored.passwordHash));

      // Duplicate email rejected with 409
      const dupRes = createMockRes();
      await authController.register(
        { body: { name: 'Atelier Dup', email: 'one@atelier.test', password: 'strongPassword123' } },
        dupRes,
        (err) => {
          throw err;
        }
      );
      assert.strictEqual(dupRes.statusCode, 409);

      // Login with wrong password -> 401
      const badLoginRes = createMockRes();
      await authController.login(
        { body: { email: 'one@atelier.test', password: 'wrongPassword' } },
        badLoginRes,
        (err) => {
          throw err;
        }
      );
      assert.strictEqual(badLoginRes.statusCode, 401);
      assert.strictEqual(badLoginRes.body.message, 'Invalid email or password.');

      // Login with unknown email -> same generic 401
      const unknownRes = createMockRes();
      await authController.login(
        { body: { email: 'nobody@atelier.test', password: 'wrongPassword' } },
        unknownRes,
        (err) => {
          throw err;
        }
      );
      assert.strictEqual(unknownRes.statusCode, 401);
      assert.strictEqual(unknownRes.body.message, 'Invalid email or password.');

      // Valid login -> 200 + cookie
      const okLoginRes = createMockRes();
      await authController.login(
        { body: { email: 'ONE@atelier.test', password: 'strongPassword123' } },
        okLoginRes,
        (err) => {
          throw err;
        }
      );
      assert.strictEqual(okLoginRes.statusCode, 200);
      assert.ok(okLoginRes.cookies[COOKIE_NAME]?.val, 'Should set auth cookie on login');

      // requireAuth rejects missing/invalid cookies and accepts valid cookie
      const unauthRes = createMockRes();
      let nextCalled = false;
      await requireAuth({ cookies: {} }, unauthRes, () => {
        nextCalled = true;
      });
      assert.strictEqual(unauthRes.statusCode, 401);
      assert.strictEqual(nextCalled, false);

      const authReq = { cookies: { [COOKIE_NAME]: okLoginRes.cookies[COOKIE_NAME].val } };
      const authRes = createMockRes();
      await requireAuth(authReq, authRes, () => {
        nextCalled = true;
      });
      assert.strictEqual(nextCalled, true);
      assert.strictEqual(authReq.user.email, 'one@atelier.test');

      // logout clears cookie
      const logoutRes = createMockRes();
      authController.logout({}, logoutRes);
      assert.strictEqual(logoutRes.statusCode, 200);
      assert.ok(logoutRes.clearedCookies[COOKIE_NAME], 'Should clear auth cookie on logout');
    } finally {
      User.findOne = origFindOne;
      User.create = origCreate;
      User.findById = origFindById;
    }
  });

  await runTest('authRoutes enforces rate limiting on login/register', async () => {
    const app = express();
    app.use(express.json());
    app.use(cookieParser());
    app.use('/api/auth', authRoutes);

    const server = await new Promise((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });

    const origFindOne = User.findOne;
    User.findOne = () => ({
      select: () => Promise.resolve(null),
    });

    try {
      const { port } = server.address();
      let got429 = false;
      for (let i = 0; i < 18; i++) {
        const resp = await fetch(`http://127.0.0.1:${port}/api/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: 'test@example.com', password: 'password123' }),
        });
        if (resp.status === 429) {
          got429 = true;
          break;
        }
      }
      assert.ok(got429, 'Login endpoint must return 429 when rate limit is exceeded');
    } finally {
      User.findOne = origFindOne;
      await new Promise((resolve) => server.close(resolve));
    }
  });

  console.log(`\nStage 2 Tests Complete: ${passed}/${total} passed.\n`);
}

runAll().catch((err) => {
  console.error(err);
  process.exit(1);
});
