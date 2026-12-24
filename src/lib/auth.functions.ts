import { createServerFn } from "@tanstack/react-start";
import {
  createOrGetUser,
  createOtp,
  createSession,
  findUserByEmail,
  hashPassword,
  normalizeEmail,
  revokeSession,
  verifyAndConsumeOtp,
  verifyPassword,
} from "./auth.server";
import { dbExecute } from "./db.server";
import { sendOtpEmail } from "./mailer.server";
import { requireAuth } from "./auth.middleware";

export const sendLoginOtp = createServerFn({ method: "POST" })
  .inputValidator((i: { email: string; full_name?: string; phone?: string }) => {
    const email = normalizeEmail(i?.email);
    if (!email || !email.includes("@")) {
      throw new Error("Please enter a valid email address.");
    }
    return {
      email,
      full_name: i?.full_name?.trim() || undefined,
      phone: i?.phone?.trim() || undefined,
    };
  })
  .handler(async ({ data }) => {
    const code = await createOtp(data.email, "login", {
      full_name: data.full_name,
      phone: data.phone,
    });
    await sendOtpEmail(data.email, code, "login");
    return { ok: true };
  });

export const verifyLoginOtp = createServerFn({ method: "POST" })
  .inputValidator((i: { email: string; code: string; full_name?: string; phone?: string }) => {
    const email = normalizeEmail(i?.email);
    const code = String(i?.code ?? "").trim();
    if (!email) throw new Error("Email is required.");
    if (!/^\d{6}$/.test(code)) throw new Error("Please enter a valid 6-digit code.");
    return {
      email,
      code,
      full_name: i?.full_name?.trim() || undefined,
      phone: i?.phone?.trim() || undefined,
    };
  })
  .handler(async ({ data }) => {
    const result = await verifyAndConsumeOtp(data.email, data.code, "login");
    if (!result.ok) {
      throw new Error(result.error ?? "Invalid or expired verification code.");
    }

    const meta = {
      full_name:
        data.full_name ??
        (typeof result.payload?.full_name === "string" ? result.payload.full_name : undefined),
      phone:
        data.phone ??
        (typeof result.payload?.phone === "string" ? result.payload.phone : undefined),
    };

    const user = await createOrGetUser(data.email, meta);
    const session = await createSession(user.id);

    return {
      token: session.token,
      expiresAt: session.expiresAt,
      user,
    };
  });

export const signInWithPassword = createServerFn({ method: "POST" })
  .inputValidator((i: { email: string; password: string }) => {
    const email = normalizeEmail(i?.email);
    if (!email || !i?.password) {
      throw new Error("Email and password are required.");
    }
    return { email, password: i.password };
  })
  .handler(async ({ data }) => {
    const userRow = await findUserByEmail(data.email);
    if (!userRow || !verifyPassword(data.password, userRow.password_hash)) {
      throw new Error("Invalid email or password.");
    }
    const session = await createSession(userRow.id);
    const { password_hash: _, ...user } = userRow;
    return {
      token: session.token,
      expiresAt: session.expiresAt,
      user,
    };
  });

export const getCurrentUser = createServerFn({ method: "GET" })
  .middleware([requireAuth])
  .handler(async ({ context }) => {
    return { user: context.user };
  });

export const signOutSession = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .handler(async ({ context }) => {
    await revokeSession(context.token);
    return { ok: true };
  });

export const requestEmailChangeOtp = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator((i: { newEmail: string }) => {
    const newEmail = normalizeEmail(i?.newEmail);
    if (!newEmail || !newEmail.includes("@")) {
      throw new Error("Please enter a valid email address.");
    }
    return { newEmail };
  })
  .handler(async ({ context, data }) => {
    if (data.newEmail === context.user.email.toLowerCase()) {
      throw new Error("This is already your current email.");
    }
    const existing = await findUserByEmail(data.newEmail);
    if (existing) {
      throw new Error("This email address is already in use.");
    }
    const code = await createOtp(data.newEmail, "email_change", { userId: context.userId });
    await sendOtpEmail(data.newEmail, code, "email_change");
    return { ok: true };
  });

export const confirmEmailChangeOtp = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator((i: { newEmail: string; code: string }) => {
    const newEmail = normalizeEmail(i?.newEmail);
    const code = String(i?.code ?? "").trim();
    if (!newEmail || !/^\d{6}$/.test(code)) {
      throw new Error("Valid email and 6-digit code are required.");
    }
    return { newEmail, code };
  })
  .handler(async ({ context, data }) => {
    const result = await verifyAndConsumeOtp(data.newEmail, data.code, "email_change");
    if (!result.ok) {
      throw new Error(result.error ?? "Invalid or expired verification code.");
    }
    if (result.payload?.userId && result.payload.userId !== context.userId) {
      throw new Error("Verification code does not match your account.");
    }
    await dbExecute("UPDATE users SET email = ?, email_verified = 1 WHERE id = ?", [
      data.newEmail,
      context.userId,
    ]);
    await dbExecute("UPDATE customer_profiles SET email = ? WHERE id = ?", [
      data.newEmail,
      context.userId,
    ]);
    return { ok: true, email: data.newEmail };
  });

export const changePassword = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator((i: { currentPassword?: string; newPassword: string }) => {
    if (!i?.newPassword || i.newPassword.length < 8) {
      throw new Error("New password must be at least 8 characters.");
    }
    return {
      currentPassword: i.currentPassword ?? "",
      newPassword: i.newPassword,
    };
  })
  .handler(async ({ context, data }) => {
    const userRow = await findUserByEmail(context.user.email);
    if (!userRow) throw new Error("User not found.");

    // If user already has a password set, require verifying current password
    if (userRow.password_hash) {
      if (!data.currentPassword || !verifyPassword(data.currentPassword, userRow.password_hash)) {
        throw new Error("Current password is incorrect.");
      }
    }

    const newHash = hashPassword(data.newPassword);
    await dbExecute("UPDATE users SET password_hash = ? WHERE id = ?", [newHash, context.userId]);
    return { ok: true };
  });

export const requestPasswordResetOtp = createServerFn({ method: "POST" })
  .inputValidator((i: { email: string }) => {
    const email = normalizeEmail(i?.email);
    if (!email || !email.includes("@")) {
      throw new Error("Please enter a valid email address.");
    }
    return { email };
  })
  .handler(async ({ data }) => {
    const userRow = await findUserByEmail(data.email);
    if (userRow) {
      const code = await createOtp(data.email, "password_reset", { userId: userRow.id });
      await sendOtpEmail(data.email, code, "password_reset");
    }
    // Always return ok to avoid leaking account existence
    return { ok: true };
  });

export const resetPasswordWithOtp = createServerFn({ method: "POST" })
  .inputValidator((i: { email: string; code: string; newPassword: string }) => {
    const email = normalizeEmail(i?.email);
    const code = String(i?.code ?? "").trim();
    if (!email || !/^\d{6}$/.test(code)) {
      throw new Error("Valid email and 6-digit code are required.");
    }
    if (!i?.newPassword || i.newPassword.length < 8) {
      throw new Error("Password must be at least 8 characters.");
    }
    return { email, code, newPassword: i.newPassword };
  })
  .handler(async ({ data }) => {
    const result = await verifyAndConsumeOtp(data.email, data.code, "password_reset");
    if (!result.ok) {
      throw new Error(result.error ?? "Invalid or expired reset code.");
    }
    const newHash = hashPassword(data.newPassword);
    await dbExecute("UPDATE users SET password_hash = ? WHERE email = ?", [newHash, data.email]);
    return { ok: true };
  });
