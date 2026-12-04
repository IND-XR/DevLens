
import assert from "node:assert/strict";
import test from "node:test";

import express from "express";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";

import User, {
  hashPassword,
  isValidPassword,
  MIN_PASSWORD_LENGTH,
  MAX_PASSWORD_BYTES,
} from "../models/User.js";

import {
  requireAuth,
} from "../middleware/authMiddleware.js";

import {
  errorMiddleware,
} from "../middleware/errorMiddleware.js";

import {
  createAuthRouter,
} from "../routes/auth.js";

import usersRouter from "../routes/users.js";

/* ========================================
   Test Configuration
   ======================================== */

const TEST_SECRET =
  "devlens-test-secret-not-for-production-123456";

const USER_ID =
  new mongoose.Types.ObjectId().toString();

const ORIGINAL_PASSWORD =
  "OriginalPass123";

const NEW_PASSWORD =
  "NewSecurePass456";

/* ========================================
   Test Utilities
   ======================================== */

function configureTestSecret(t) {
  const previousSecret =
    process.env.JWT_SECRET;

  process.env.JWT_SECRET =
    TEST_SECRET;

  t.after(() => {
    if (previousSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET =
        previousSecret;
    }
  });
}

function createToken({
  userId = USER_ID,
  tokenVersion = 0,
  expiresIn = "1h",
  secret = TEST_SECRET,
  algorithm = "HS256",
} = {}) {
  return jwt.sign(
    {
      userId,
      tokenVersion,
    },
    secret,
    {
      expiresIn,
      algorithm,
    }
  );
}

function createMockResponse() {
  return {
    statusCode: 200,
    body: null,
    headersSent: false,

    status(code) {
      this.statusCode = code;
      return this;
    },

    json(body) {
      this.body = body;
      return this;
    },
  };
}

async function executeAuth(token) {
  const req = {
    headers: token
      ? {
          authorization:
            `Bearer ${token}`,
        }
      : {},
  };

  const res = createMockResponse();

  let nextCalled = false;
  let nextError = null;

  await requireAuth(
    req,
    res,
    (error) => {
      nextCalled = true;
      nextError = error || null;
    }
  );

  return {
    req,
    res,
    nextCalled,
    nextError,
  };
}

function mockUserLookup(
  t,
  tokenVersion = 0
) {
  t.mock.method(
    User,
    "findById",
    () => ({
      select: async () => ({
        _id: USER_ID,
        id: USER_ID,
        name: "Test User",
        email: "test@example.com",
        tokenVersion,
        password: "hidden-password",
        passwordResetTokenHash:
          "hidden-reset-token",
      }),
    })
  );
}

async function createTestApi(t, app) {
  const server = await new Promise(
    (resolve, reject) => {
      const instance = app.listen(
        0,
        "127.0.0.1",
        () => resolve(instance)
      );

      instance.once("error", reject);
    }
  );

  t.after(async () => {
    await new Promise(
      (resolve, reject) => {
        server.close((error) =>
          error
            ? reject(error)
            : resolve()
        );
      }
    );
  });

  const baseUrl =
    `http://127.0.0.1:${server.address().port}`;

  return {
    async request(
      path,
      {
        method = "POST",
        body,
        token,
      } = {}
    ) {
      const headers = {
        "Content-Type":
          "application/json",
      };

      if (token) {
        headers.Authorization =
          `Bearer ${token}`;
      }

      const response = await fetch(
        `${baseUrl}${path}`,
        {
          method,
          headers,
          body:
            body === undefined
              ? undefined
              : JSON.stringify(body),
        }
      );

      return {
        status: response.status,
        body: await response.json(),
      };
    },
  };
}

/* ========================================
   Password Validation Tests
   ======================================== */

test(
  "password validation accepts a valid password",
  () => {
    assert.equal(
      isValidPassword(
        ORIGINAL_PASSWORD
      ),
      true
    );
  }
);

test(
  "password validation rejects short passwords",
  () => {
    assert.equal(
      isValidPassword(
        "a".repeat(
          MIN_PASSWORD_LENGTH - 1
        )
      ),
      false
    );
  }
);

test(
  "password validation rejects invalid input types",
  () => {
    const invalidPasswords = [
      null,
      undefined,
      12345678,
      {},
      [],
      true,
    ];

    for (
      const password of invalidPasswords
    ) {
      assert.equal(
        isValidPassword(password),
        false
      );
    }
  }
);

test(
  "password validation enforces bcrypt byte limit",
  () => {
    assert.equal(
      isValidPassword(
        "a".repeat(
          MAX_PASSWORD_BYTES
        )
      ),
      true
    );

    assert.equal(
      isValidPassword(
        "a".repeat(
          MAX_PASSWORD_BYTES + 1
        )
      ),
      false
    );
  }
);

test(
  "password validation counts UTF-8 bytes",
  () => {
    assert.equal(
      isValidPassword(
        "é".repeat(36)
      ),
      true
    );

    assert.equal(
      isValidPassword(
        "é".repeat(37)
      ),
      false
    );
  }
);

/* ========================================
   Password Hashing Tests
   ======================================== */

test(
  "password hashing produces a valid bcrypt hash",
  async () => {
    const hash =
      await hashPassword(
        ORIGINAL_PASSWORD
      );

    assert.notEqual(
      hash,
      ORIGINAL_PASSWORD
    );

    assert.equal(
      bcrypt.getRounds(hash),
      12
    );

    assert.equal(
      await bcrypt.compare(
        ORIGINAL_PASSWORD,
        hash
      ),
      true
    );

    assert.equal(
      await bcrypt.compare(
        "WrongPassword123",
        hash
      ),
      false
    );
  }
);

test(
  "password hashing rejects invalid passwords",
  async () => {
    await assert.rejects(
      () => hashPassword("short")
    );

    await assert.rejects(
      () => hashPassword(
        "a".repeat(73)
      )
    );
  }
);

/* ========================================
   Sensitive Field Protection
   ======================================== */

test(
  "user serialization removes sensitive fields",
  () => {
    const user = new User({
      name: "Test User",
      email: "test@example.com",
      password: ORIGINAL_PASSWORD,
      passwordResetTokenHash:
        "private-reset-hash",
      passwordResetExpiresAt:
        new Date(),
      tokenVersion: 4,
    });

    for (
      const output of [
        user.toJSON(),
        user.toObject(),
      ]
    ) {
      assert.equal(
        output.name,
        "Test User"
      );

      assert.equal(
        output.password,
        undefined
      );

      assert.equal(
        output.passwordResetTokenHash,
        undefined
      );

      assert.equal(
        output.passwordResetExpiresAt,
        undefined
      );

      assert.equal(
        output.tokenVersion,
        undefined
      );
    }
  }
);

test(
  "new users default to token version zero",
  () => {
    const user = new User({
      name: "Test User",
      email: "test@example.com",
      password: ORIGINAL_PASSWORD,
    });

    assert.equal(
      user.tokenVersion,
      0
    );
  }
);

/* ========================================
   JWT Authentication Tests
   ======================================== */

test(
  "authentication rejects missing token",
  async () => {
    const result =
      await executeAuth(null);

    assert.equal(
      result.res.statusCode,
      401
    );

    assert.equal(
      result.nextCalled,
      false
    );
  }
);

test(
  "authentication rejects malformed JWT",
  async (t) => {
    configureTestSecret(t);

    const result =
      await executeAuth(
        "invalid.jwt.token"
      );

    assert.equal(
      result.res.statusCode,
      401
    );
  }
);

test(
  "authentication rejects invalid JWT signature",
  async (t) => {
    configureTestSecret(t);

    const token = createToken({
      secret:
        "incorrect-signing-secret",
    });

    const result =
      await executeAuth(token);

    assert.equal(
      result.res.statusCode,
      401
    );
  }
);

test(
  "authentication rejects expired JWT",
  async (t) => {
    configureTestSecret(t);

    const token = createToken({
      expiresIn: -10,
    });

    const result =
      await executeAuth(token);

    assert.equal(
      result.res.statusCode,
      401
    );

    assert.match(
      result.res.body.error,
      /expired/i
    );
  }
);

test(
  "authentication rejects disallowed JWT algorithm",
  async (t) => {
    configureTestSecret(t);

    const token = createToken({
      algorithm: "HS384",
    });

    const result =
      await executeAuth(token);

    assert.equal(
      result.res.statusCode,
      401
    );
  }
);

test(
  "authentication rejects invalid user identifiers",
  async (t) => {
    configureTestSecret(t);

    const token = createToken({
      userId: "invalid-user-id",
    });

    const result =
      await executeAuth(token);

    assert.equal(
      result.res.statusCode,
      401
    );
  }
);

test(
  "authentication rejects negative token versions",
  async (t) => {
    configureTestSecret(t);

    const token = createToken({
      tokenVersion: -1,
    });

    const result =
      await executeAuth(token);

    assert.equal(
      result.res.statusCode,
      401
    );
  }
);

test(
  "authentication accepts matching token versions",
  async (t) => {
    configureTestSecret(t);
    mockUserLookup(t, 3);

    const token = createToken({
      tokenVersion: 3,
    });

    const result =
      await executeAuth(token);

    assert.equal(
      result.nextCalled,
      true
    );

    assert.equal(
      result.nextError,
      null
    );

    assert.equal(
      result.req.user.email,
      "test@example.com"
    );

    assert.equal(
      result.req.user.password,
      undefined
    );

    assert.equal(
      result.req.user
        .passwordResetTokenHash,
      undefined
    );

    assert.equal(
      result.req.user.tokenVersion,
      undefined
    );
  }
);

test(
  "authentication rejects revoked JWT sessions",
  async (t) => {
    configureTestSecret(t);
    mockUserLookup(t, 2);

    const token = createToken({
      tokenVersion: 1,
    });

    const result =
      await executeAuth(token);

    assert.equal(
      result.res.statusCode,
      401
    );

    assert.equal(
      result.res.body.code,
      "SESSION_REVOKED"
    );

    assert.equal(
      result.nextCalled,
      false
    );
  }
);

test(
  "legacy JWT works for token version zero",
  async (t) => {
    configureTestSecret(t);
    mockUserLookup(t, 0);

    const legacyToken = jwt.sign(
      {
        userId: USER_ID,
      },
      TEST_SECRET,
      {
        expiresIn: "1h",
        algorithm: "HS256",
      }
    );

    const result =
      await executeAuth(
        legacyToken
      );

    assert.equal(
      result.nextCalled,
      true
    );

    assert.equal(
      result.nextError,
      null
    );
  }
);

test(
  "legacy JWT is rejected after session revocation",
  async (t) => {
    configureTestSecret(t);
    mockUserLookup(t, 1);

    const legacyToken = jwt.sign(
      {
        userId: USER_ID,
      },
      TEST_SECRET,
      {
        expiresIn: "1h",
        algorithm: "HS256",
      }
    );

    const result =
      await executeAuth(
        legacyToken
      );

    assert.equal(
      result.res.statusCode,
      401
    );

    assert.equal(
      result.res.body.code,
      "SESSION_REVOKED"
    );
  }
);

/* ========================================
   Authentication Route Tests
   ======================================== */

test(
  "registration rejects invalid email and password types",
  async (t) => {
    const app = express();

    app.use(express.json());

    app.use(
      "/api/auth",
      createAuthRouter({
        UserModel: {
          async create() {
            assert.fail(
              "Invalid input must not reach database"
            );
          },
        },
      })
    );

    app.use(errorMiddleware);

    const api =
      await createTestApi(t, app);

    const invalidEmail =
      await api.request(
        "/api/auth/register",
        {
          body: {
            name: "Test User",
            email: {
              $ne: null,
            },
            password:
              ORIGINAL_PASSWORD,
          },
        }
      );

    assert.equal(
      invalidEmail.status,
      400
    );

    const invalidPassword =
      await api.request(
        "/api/auth/register",
        {
          body: {
            name: "Test User",
            email:
              "test@example.com",
            password: 12345678,
          },
        }
      );

    assert.equal(
      invalidPassword.status,
      400
    );
  }
);

test(
  "login rejects malformed database query input",
  async (t) => {
    const app = express();

    app.use(express.json());

    app.use(
      "/api/auth",
      createAuthRouter({
        UserModel: {
          findOne() {
            assert.fail(
              "Invalid email must not reach database"
            );
          },
        },
      })
    );

    app.use(errorMiddleware);

    const api =
      await createTestApi(t, app);

    const result =
      await api.request(
        "/api/auth/login",
        {
          body: {
            email: {
              $ne: null,
            },
            password:
              ORIGINAL_PASSWORD,
          },
        }
      );

    assert.equal(
      result.status,
      401
    );
  }
);

test(
  "login issues JWT with current token version",
  async (t) => {
    configureTestSecret(t);

    const app = express();

    app.use(express.json());

    app.use(
      "/api/auth",
      createAuthRouter({
        UserModel: {
          findOne({ email }) {
            assert.equal(
              email,
              "test@example.com"
            );

            return {
              select: async (
                fields
              ) => {
                assert.match(
                  fields,
                  /\+tokenVersion/
                );

                return {
                  _id: USER_ID,
                  id: USER_ID,
                  name: "Test User",
                  email,
                  tokenVersion: 5,

                  async comparePassword(
                    password
                  ) {
                    return (
                      password ===
                      ORIGINAL_PASSWORD
                    );
                  },
                };
              },
            };
          },
        },
      })
    );

    app.use(errorMiddleware);

    const api =
      await createTestApi(t, app);

    const result =
      await api.request(
        "/api/auth/login",
        {
          body: {
            email:
              " TEST@example.com ",
            password:
              ORIGINAL_PASSWORD,
          },
        }
      );

    assert.equal(
      result.status,
      200
    );

    const payload = jwt.verify(
      result.body.token,
      TEST_SECRET,
      {
        algorithms: ["HS256"],
      }
    );

    assert.equal(
      payload.userId,
      USER_ID
    );

    assert.equal(
      payload.tokenVersion,
      5
    );

    assert.equal(
      result.body.user.tokenVersion,
      undefined
    );
  }
);

/* ========================================
   Password Change Integration Test
   ======================================== */

test(
  "password change hashes once and revokes old sessions",
  async (t) => {
    configureTestSecret(t);

    const state = {
      _id: USER_ID,
      id: USER_ID,
      name: "Test User",
      email: "test@example.com",

      password:
        await hashPassword(
          ORIGINAL_PASSWORD
        ),

      tokenVersion: 0,

      passwordResetTokenHash:
        "existing-reset-token",

      passwordResetExpiresAt:
        new Date(
          Date.now() + 60000
        ),
    };

    t.mock.method(
      User,
      "findById",
      () => ({
        select: async () => ({
          ...state,

          async comparePassword(
            password
          ) {
            return bcrypt.compare(
              password,
              this.password
            );
          },
        }),
      })
    );

    t.mock.method(
      User,
      "updateOne",
      async (filter, update) => {
        if (
          filter._id !== state._id ||
          filter.password !==
            state.password
        ) {
          return {
            matchedCount: 0,
            modifiedCount: 0,
          };
        }

        Object.assign(
          state,
          update.$set || {}
        );

        for (
          const [key, value]
          of Object.entries(
            update.$inc || {}
          )
        ) {
          state[key] =
            (state[key] ?? 0) +
            value;
        }

        for (
          const key of Object.keys(
            update.$unset || {}
          )
        ) {
          delete state[key];
        }

        return {
          matchedCount: 1,
          modifiedCount: 1,
        };
      }
    );

    const app = express();

    app.use(express.json());

    app.use(
      "/api/users",
      usersRouter
    );

    app.use(errorMiddleware);

    const api =
      await createTestApi(t, app);

    const oldToken = createToken({
      tokenVersion: 0,
    });

    const result =
      await api.request(
        "/api/users/change-password",
        {
          method: "PUT",
          token: oldToken,
          body: {
            currentPassword:
              ORIGINAL_PASSWORD,

            newPassword:
              NEW_PASSWORD,
          },
        }
      );

    assert.equal(
      result.status,
      200
    );

    assert.equal(
      await bcrypt.compare(
        NEW_PASSWORD,
        state.password
      ),
      true
    );

    assert.equal(
      await bcrypt.compare(
        ORIGINAL_PASSWORD,
        state.password
      ),
      false
    );

    assert.equal(
      state.tokenVersion,
      1
    );

    assert.equal(
      state.passwordResetTokenHash,
      undefined
    );

    assert.equal(
      state.passwordResetExpiresAt,
      undefined
    );

    const oldSession =
      await api.request(
        "/api/users/profile",
        {
          method: "GET",
          token: oldToken,
        }
      );

    assert.equal(
      oldSession.status,
      401
    );

    assert.equal(
      oldSession.body.code,
      "SESSION_REVOKED"
    );

    const newSession =
      await api.request(
        "/api/users/profile",
        {
          method: "GET",

          token: createToken({
            tokenVersion: 1,
          }),
        }
      );

    assert.equal(
      newSession.status,
      200
    );

    assert.equal(
      newSession.body.user.password,
      undefined
    );
  }
);

/* ========================================
   Error Middleware Security Tests
   ======================================== */

test(
  "internal server errors do not expose sensitive details",
  () => {
    const error = new Error(
      "Private database connection and API credentials"
    );

    const req = {
      method: "GET",
      route: {
        path: "/test",
      },
    };

    const res =
      createMockResponse();

    errorMiddleware(
      error,
      req,
      res,
      () => {}
    );

    assert.equal(
      res.statusCode,
      500
    );

    assert.equal(
      res.body.error,
      "Something went wrong"
    );

    assert.equal(
      res.body.stack,
      undefined
    );
  }
);

test(
  "malformed JSON errors return safe HTTP 400 response",
  () => {
    const error = new SyntaxError(
      "Private request body"
    );

    error.type =
      "entity.parse.failed";

    const res =
      createMockResponse();

    errorMiddleware(
      error,
      {
        method: "POST",
      },
      res,
      () => {}
    );

    assert.equal(
      res.statusCode,
      400
    );

    assert.equal(
      res.body.code,
      "INVALID_JSON"
    );

    assert.equal(
      res.body.error,
      "Invalid JSON request body"
    );
  }
);

test(
  "invalid MongoDB identifiers return HTTP 400",
  () => {
    const error = new Error(
      "Internal database details"
    );

    error.name = "CastError";

    const res =
      createMockResponse();

    errorMiddleware(
      error,
      {
        method: "GET",
      },
      res,
      () => {}
    );

    assert.equal(
      res.statusCode,
      400
    );

    assert.equal(
      res.body.code,
      "INVALID_IDENTIFIER"
    );
  }
);

test(
  "duplicate database entries return HTTP 409",
  () => {
    const error = new Error(
      "Private database index details"
    );

    error.code = 11000;

    const res =
      createMockResponse();

    errorMiddleware(
      error,
      {
        method: "POST",
      },
      res,
      () => {}
    );

    assert.equal(
      res.statusCode,
      409
    );

    assert.equal(
      res.body.code,
      "DUPLICATE_RESOURCE"
    );
  }
);

test(
  "invalid HTTP error status falls back to 500",
  () => {
    const error = new Error(
      "Invalid status"
    );

    error.statusCode = 999;

    const res =
      createMockResponse();

    errorMiddleware(
      error,
      {
        method: "GET",
      },
      res,
      () => {}
    );

    assert.equal(
      res.statusCode,
      500
    );
  }
);
