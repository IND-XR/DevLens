
import mongoose from "mongoose";
import bcrypt from "bcryptjs";

/* ========================================
   Password Configuration
   ======================================== */

export const PASSWORD_SALT_ROUNDS = 12;
export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_BYTES = 72;

export function isValidPassword(password) {
  return (
    typeof password === "string" &&
    password.length >= MIN_PASSWORD_LENGTH &&
    Buffer.byteLength(password, "utf8") <=
      MAX_PASSWORD_BYTES
  );
}

export async function hashPassword(password) {
  if (!isValidPassword(password)) {
    throw new Error(
      "Password must contain at least 8 characters and at most 72 UTF-8 bytes"
    );
  }

  return bcrypt.hash(
    password,
    PASSWORD_SALT_ROUNDS
  );
}

/* ========================================
   Remove Sensitive Fields
   ======================================== */

function removeSensitiveFields(doc, ret) {
  delete ret.password;
  delete ret.passwordResetTokenHash;
  delete ret.passwordResetExpiresAt;
  delete ret.tokenVersion;
  delete ret.__v;

  return ret;
}

/* ========================================
   User Schema
   ======================================== */

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
      match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    },

    password: {
      type: String,
      required: true,
      minlength: MIN_PASSWORD_LENGTH,
      select: false,
    },

    passwordResetTokenHash: {
      type: String,
      select: false,
    },

    passwordResetExpiresAt: {
      type: Date,
      select: false,
    },

    tokenVersion: {
      type: Number,
      default: 0,
      min: 0,
      select: false,
    },
  },

  {
    timestamps: true,

    toJSON: {
      transform: removeSensitiveFields,
    },

    toObject: {
      transform: removeSensitiveFields,
    },
  }
);

/* ========================================
   Automatic Password Hashing
   ======================================== */

userSchema.pre(
  "save",
  async function hashModifiedPassword() {
    if (!this.isModified("password")) {
      return;
    }

    this.password = await hashPassword(
      this.password
    );
  }
);

/* ========================================
   Password Verification
   ======================================== */

userSchema.methods.comparePassword =
  async function comparePassword(password) {
    if (
      typeof password !== "string" ||
      typeof this.password !== "string" ||
      password.length === 0 ||
      Buffer.byteLength(password, "utf8") >
        MAX_PASSWORD_BYTES
    ) {
      return false;
    }

    return bcrypt.compare(
      password,
      this.password
    );
  };

/* ========================================
   Export User Model
   ======================================== */

export default mongoose.model(
  "User",
  userSchema
);
