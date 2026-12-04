import assert from "node:assert/strict";
import test from "node:test";
import bcrypt from "bcryptjs";
import express from "express";

import {
  createAuthRouter,
  hashPasswordResetToken,
  PASSWORD_RESET_TTL_MS,
} from "../routes/auth.js";

function createTestUserModel(user) {
  const users = new Map(user ? [[user.email, user]] : []);

  return {
    users,
    async findOne({ email }) {
      return users.get(email) || null;
    },
    async updateOne(filter, update) {
      const match = [...users.values()].find(
        (candidate) =>
          candidate._id === filter._id &&
          candidate.passwordResetTokenHash ===
            filter.passwordResetTokenHash
      );

      if (match) {
        Object.keys(update.$unset).forEach((key) => delete match[key]);
      }
      return { modifiedCount: match ? 1 : 0 };
    },
    async findOneAndUpdate(filter, update) {
      const match = [...users.values()].find(
        (candidate) =>
          candidate.passwordResetTokenHash ===
            filter.passwordResetTokenHash &&
          candidate.passwordResetExpiresAt > filter.passwordResetExpiresAt.$gt
      );

      if (!match) return null;

      Object.assign(match, update.$set);

for (const [key, value] of Object.entries(
  update.$inc || {}
)) {
  match[key] = (match[key] ?? 0) + value;
}
      Object.keys(update.$unset).forEach((key) => delete match[key]);
      return match;
    },
  };
}

async function createApi({ userModel, emailConfigured, sendResetEmail }) {
  const app = express();
  app.use(express.json());
  app.use(
    "/api/auth",
    createAuthRouter({
      UserModel: userModel,
      emailConfigured,
      sendResetEmail,
    })
  );
  const server = await new Promise((resolve) => {
    const listeningServer = app.listen(0, "127.0.0.1", () =>
      resolve(listeningServer)
    );
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}/api/auth`;

  return {
    async post(path, body) {
      const response = await fetch(`${baseUrl}/${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      return {
        status: response.status,
        body: await response.json(),
      };
    },
    async close() {
      await new Promise((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      });
    },
  };
}

test("password recovery is private, hashes the token, and consumes it once", async () => {
  const user = {
    _id: "user-1",
    email: "person@example.com",
    password: await bcrypt.hash("OriginalPass123", 12),
    async save() {},
  };
  const userModel = createTestUserModel(user);
  const sentEmails = [];
  const api = await createApi({
    userModel,
    emailConfigured: () => true,
    sendResetEmail: async (email, resetUrl) =>
      sentEmails.push({ email, resetUrl }),
  });

  try {
    const existingAccount = await api.post("forgot-password", {
      email: "PERSON@example.com",
    });
    const unknownAccount = await api.post("forgot-password", {
      email: "unknown@example.com",
    });

    assert.equal(existingAccount.status, 202);
    assert.deepEqual(unknownAccount, existingAccount);
    assert.equal(sentEmails.length, 1);
    assert.equal(userModel.users.size, 1);

    const token = new URL(sentEmails[0].resetUrl).searchParams.get("token");
    assert.match(token, /^[a-f0-9]{64}$/);
    assert.equal(
      user.passwordResetTokenHash,
      hashPasswordResetToken(token)
    );
    assert.notEqual(user.passwordResetTokenHash, token);
    assert.ok(
      user.passwordResetExpiresAt.getTime() > Date.now() &&
        user.passwordResetExpiresAt.getTime() <=
          Date.now() + PASSWORD_RESET_TTL_MS
    );

    const reset = await api.post("reset-password", {
      token,
      password: "NewSecurePass456",
    });
    assert.equal(reset.status, 200);
    assert.equal(user.tokenVersion, 1);
    assert.equal(
      await bcrypt.compare("NewSecurePass456", user.password),
      true
    );
    assert.equal(user.passwordResetTokenHash, undefined);
    assert.equal(user.passwordResetExpiresAt, undefined);

    const replay = await api.post("reset-password", {
      token,
      password: "AnotherSecurePass789",
    });
    assert.equal(replay.status, 400);
    assert.equal(user.tokenVersion, 1);
    assert.equal(
      await bcrypt.compare("AnotherSecurePass789", user.password),
      false
    );
  } finally {
    await api.close();
  }
});

test("expired tokens fail and missing SMTP configuration is reported", async () => {
  const token = "a".repeat(64);
  const user = {
    _id: "user-2",
    email: "expired@example.com",
    passwordResetTokenHash: hashPasswordResetToken(token),
    passwordResetExpiresAt: new Date(Date.now() - 1000),
    async save() {},
  };
  const userModel = createTestUserModel(user);
  let lookupCount = 0;
  const originalFindOne = userModel.findOne;
  userModel.findOne = async (...args) => {
    lookupCount += 1;
    return originalFindOne(...args);
  };
  const api = await createApi({
    userModel,
    emailConfigured: () => false,
    sendResetEmail: async () => assert.fail("Email must not be sent"),
  });

  try {
    const unavailable = await api.post("forgot-password", {
      email: user.email,
    });
    assert.equal(unavailable.status, 503);
    assert.match(unavailable.body.error, /Password recovery is temporarily unavailable/);
    assert.equal(lookupCount, 0);

    const expired = await api.post("reset-password", {
      token,
      password: "NewSecurePass456",
    });
    assert.equal(expired.status, 400);
    assert.match(expired.body.error, /invalid or has expired/);
    assert.equal(user.passwordResetTokenHash, hashPasswordResetToken(token));
  } finally {
    await api.close();
  }
});
