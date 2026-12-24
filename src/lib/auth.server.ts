import crypto from "node:crypto";
import { dbExecute, dbQueryOne, toBool, toIsoString, toMysqlDatetime } from "./db.server";

export interface AuthUser {
  id: string;
  email: string;
  full_name: string | null;
  phone: string | null;
  email_verified: boolean;
  created_at: string;
}

const SESSION_DAYS = 30;
const OTP_MINUTES = 10;
const MAX_OTP_ATTEMPTS = 6;

function sha256(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}

export function normalizeEmail(email: string): string {
  return String(email ?? "").trim().toLowerCase();
}

export function generateOtpCode(): string {
  return String(crypto.randomInt(100_000, 1_000_000));
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password: string, storedHash: string | null | undefined): boolean {
  if (!storedHash || !password) return false;
  const parts = storedHash.split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const [, salt, hex] = parts;
  if (!salt || !hex) return false;
  const expected = Buffer.from(hex, "hex");
  const actual = crypto.scryptSync(password, salt, expected.length);
  return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
}

export function mapAuthUser(row: Record<string, unknown>): AuthUser {
  return {
    id: String(row.id),
    email: String(row.email),
    full_name: (row.full_name as string | null) ?? null,
    phone: (row.phone as string | null) ?? null,
    email_verified: toBool(row.email_verified),
    created_at: toIsoString(row.created_at),
  };
}

export async function findUserByEmail(email: string): Promise<(AuthUser & { password_hash: string | null }) | null> {
  const clean = normalizeEmail(email);
  const row = await dbQueryOne<Record<string, unknown>>(
    "SELECT id, email, password_hash, full_name, phone, email_verified, created_at FROM users WHERE email = ?",
    [clean],
  );
  if (!row) return null;
  return {
    ...mapAuthUser(row),
    password_hash: (row.password_hash as string | null) ?? null,
  };
}

export async function findUserById(id: string): Promise<AuthUser | null> {
  const row = await dbQueryOne<Record<string, unknown>>(
    "SELECT id, email, full_name, phone, email_verified, created_at FROM users WHERE id = ?",
    [id],
  );
  return row ? mapAuthUser(row) : null;
}

export async function createOrGetUser(email: string, meta?: { full_name?: string; phone?: string }): Promise<AuthUser> {
  const clean = normalizeEmail(email);
  const existing = await findUserByEmail(clean);
  if (existing) {
    if (meta?.full_name || meta?.phone) {
      await dbExecute(
        "UPDATE users SET full_name = COALESCE(?, full_name), phone = COALESCE(?, phone), email_verified = 1 WHERE id = ?",
        [meta.full_name ?? null, meta.phone ?? null, existing.id],
      );
      return (await findUserById(existing.id))!;
    }
    if (!existing.email_verified) {
      await dbExecute("UPDATE users SET email_verified = 1 WHERE id = ?", [existing.id]);
    }
    return {
      id: existing.id,
      email: existing.email,
      full_name: existing.full_name,
      phone: existing.phone,
      email_verified: true,
      created_at: existing.created_at,
    };
  }

  const id = crypto.randomUUID();
  await dbExecute(
    "INSERT INTO users (id, email, full_name, phone, email_verified) VALUES (?, ?, ?, ?, 1)",
    [id, clean, meta?.full_name ?? null, meta?.phone ?? null],
  );
  return (await findUserById(id))!;
}

export async function createSession(userId: string): Promise<{ token: string; expiresAt: string }> {
  const token = crypto.randomBytes(32).toString("base64url");
  const tokenHash = sha256(token);
  const expires = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await dbExecute(
    "INSERT INTO auth_sessions (id, token_hash, user_id, expires_at) VALUES (?, ?, ?, ?)",
    [crypto.randomUUID(), tokenHash, userId, toMysqlDatetime(expires)],
  );
  return { token, expiresAt: expires.toISOString() };
}

export async function getSessionUser(token: string | null | undefined): Promise<AuthUser | null> {
  if (!token) return null;
  const tokenHash = sha256(token.trim());
  const row = await dbQueryOne<Record<string, unknown>>(
    `SELECT u.id, u.email, u.full_name, u.phone, u.email_verified, u.created_at
     FROM auth_sessions s
     INNER JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ? AND s.expires_at > UTC_TIMESTAMP()`,
    [tokenHash],
  );
  return row ? mapAuthUser(row) : null;
}

export async function revokeSession(token: string | null | undefined): Promise<void> {
  if (!token) return;
  const tokenHash = sha256(token.trim());
  await dbExecute("DELETE FROM auth_sessions WHERE token_hash = ?", [tokenHash]);
}

export async function createOtp(
  email: string,
  purpose: "login" | "email_change" | "password_reset" = "login",
  payload?: Record<string, unknown>,
): Promise<string> {
  const clean = normalizeEmail(email);
  const code = generateOtpCode();
  const codeHash = sha256(`${clean}:${purpose}:${code}`);
  const expires = new Date(Date.now() + OTP_MINUTES * 60 * 1000);
  const id = crypto.randomUUID();

  // Invalidate prior unconsumed OTPs for the same email + purpose
  await dbExecute(
    "UPDATE auth_otps SET consumed_at = UTC_TIMESTAMP() WHERE email = ? AND purpose = ? AND consumed_at IS NULL",
    [clean, purpose],
  );

  await dbExecute(
    "INSERT INTO auth_otps (id, email, purpose, code_hash, payload, expires_at) VALUES (?, ?, ?, ?, ?, ?)",
    [id, clean, purpose, codeHash, payload ? JSON.stringify(payload) : null, toMysqlDatetime(expires)],
  );

  return code;
}

export async function verifyAndConsumeOtp(
  email: string,
  code: string,
  purpose: "login" | "email_change" | "password_reset" = "login",
): Promise<{ ok: boolean; error?: string; payload?: Record<string, unknown> | null }> {
  const clean = normalizeEmail(email);
  const trimmedCode = String(code ?? "").trim();

  const row = await dbQueryOne<Record<string, unknown>>(
    `SELECT id, code_hash, attempts, expires_at, payload
     FROM auth_otps
     WHERE email = ? AND purpose = ? AND consumed_at IS NULL
     ORDER BY created_at DESC
     LIMIT 1`,
    [clean, purpose],
  );

  if (!row) {
    return { ok: false, error: "Invalid or expired verification code." };
  }

  const expiresAt = new Date(String(row.expires_at)).getTime();
  if (Number.isNaN(expiresAt) || expiresAt < Date.now()) {
    await dbExecute("UPDATE auth_otps SET consumed_at = UTC_TIMESTAMP() WHERE id = ?", [row.id]);
    return { ok: false, error: "Verification code has expired. Please request a new one." };
  }

  const attempts = Number(row.attempts ?? 0);
  if (attempts >= MAX_OTP_ATTEMPTS) {
    await dbExecute("UPDATE auth_otps SET consumed_at = UTC_TIMESTAMP() WHERE id = ?", [row.id]);
    return { ok: false, error: "Too many incorrect attempts. Please request a new code." };
  }

  const expectedHash = sha256(`${clean}:${purpose}:${trimmedCode}`);
  const actualBuf = Buffer.from(String(row.code_hash), "hex");
  const expectedBuf = Buffer.from(expectedHash, "hex");

  if (actualBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(actualBuf, expectedBuf)) {
    await dbExecute("UPDATE auth_otps SET attempts = attempts + 1 WHERE id = ?", [row.id]);
    return { ok: false, error: "Invalid verification code." };
  }

  await dbExecute("UPDATE auth_otps SET consumed_at = UTC_TIMESTAMP() WHERE id = ?", [row.id]);

  let payload: Record<string, unknown> | null = null;
  if (row.payload) {
    if (typeof row.payload === "string") {
      try {
        payload = JSON.parse(row.payload) as Record<string, unknown>;
      } catch {
        payload = null;
      }
    } else {
      payload = row.payload as Record<string, unknown>;
    }
  }

  return { ok: true, payload };
}

export async function isUserAdmin(userId: string): Promise<boolean> {
  const row = await dbQueryOne<{ id: string }>(
    "SELECT id FROM user_roles WHERE user_id = ? AND role = 'admin' LIMIT 1",
    [userId],
  );
  return Boolean(row);
}

export async function claimUserAdmin(userId: string): Promise<boolean> {
  if (await isUserAdmin(userId)) return true;

  const user = await findUserById(userId);
  if (!user) return false;

  const existingAdmin = await dbQueryOne<{ id: string }>(
    "SELECT id FROM user_roles WHERE role = 'admin' LIMIT 1",
  );
  const invite = await dbQueryOne<{ email: string }>(
    "SELECT email FROM admin_invites WHERE LOWER(email) = LOWER(?) LIMIT 1",
    [user.email],
  );

  if (!existingAdmin || invite) {
    await dbExecute(
      "INSERT IGNORE INTO user_roles (id, user_id, role) VALUES (?, ?, 'admin')",
      [crypto.randomUUID(), userId],
    );
    await dbExecute("DELETE FROM admin_invites WHERE LOWER(email) = LOWER(?)", [user.email]);
    return true;
  }

  return false;
}

export async function logAuditEvent(
  actorId: string | null,
  action: string,
  entity: string,
  entityId?: string | null,
  details: Record<string, unknown> = {},
): Promise<void> {
  try {
    await dbExecute(
      "INSERT INTO audit_logs (id, actor_id, action, entity, entity_id, details) VALUES (?, ?, ?, ?, ?, ?)",
      [crypto.randomUUID(), actorId, action, entity, entityId ?? null, JSON.stringify(details)],
    );
  } catch (err) {
    console.warn("[audit] failed to log event:", err);
  }
}
