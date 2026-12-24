import "dotenv/config";
import mysql, {
  type Pool,
  type PoolConnection,
  type ResultSetHeader,
  type RowDataPacket,
} from "mysql2/promise";

let _pool: Pool | undefined;

export function getPool(): Pool {
  if (_pool) return _pool;

  const host = process.env.MYSQL_HOST;
  const port = Number(process.env.MYSQL_PORT || 3306);
  const database = process.env.MYSQL_DATABASE;
  const user = process.env.MYSQL_USER;
  const password = process.env.MYSQL_PASSWORD;

  if (!host || !database || !user || password === undefined) {
    throw new Error(
      "Missing MySQL environment variables: MYSQL_HOST, MYSQL_DATABASE, MYSQL_USER, MYSQL_PASSWORD",
    );
  }

  _pool = mysql.createPool({
    host,
    port,
    database,
    user,
    password,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    enableKeepAlive: true,
    keepAliveInitialDelay: 10_000,
    timezone: "Z",
    charset: "utf8mb4",
    decimalNumbers: true,
  });

  return _pool;
}

export type DbExecutor = Pool | PoolConnection;

export async function dbQuery<T = RowDataPacket>(
  sql: string,
  params: unknown[] = [],
  conn?: DbExecutor,
): Promise<T[]> {
  const executor = conn ?? getPool();
  const [rows] = await executor.execute<RowDataPacket[]>(sql, params as never[]);
  return rows as T[];
}

export async function dbQueryOne<T = RowDataPacket>(
  sql: string,
  params: unknown[] = [],
  conn?: DbExecutor,
): Promise<T | null> {
  const rows = await dbQuery<T>(sql, params, conn);
  return rows[0] ?? null;
}

export async function dbExecute(
  sql: string,
  params: unknown[] = [],
  conn?: DbExecutor,
): Promise<ResultSetHeader> {
  const executor = conn ?? getPool();
  const [result] = await executor.execute<ResultSetHeader>(sql, params as never[]);
  return result;
}

export async function withTransaction<T>(
  fn: (conn: PoolConnection) => Promise<T>,
): Promise<T> {
  const conn = await getPool().getConnection();
  try {
    await conn.beginTransaction();
    const out = await fn(conn);
    await conn.commit();
    return out;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

export function parseJson<T>(value: unknown, fallback: T): T {
  if (value === null || value === undefined) return fallback;
  if (typeof value === "string") {
    try {
      return JSON.parse(value) as T;
    } catch {
      return fallback;
    }
  }
  return value as T;
}

export function parseStringArray(value: unknown): string[] {
  const parsed = parseJson<unknown>(value, []);
  return Array.isArray(parsed) ? parsed.map((v) => String(v)) : [];
}

export function toBool(value: unknown): boolean {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value !== 0;
  if (typeof value === "string") return value === "1" || value.toLowerCase() === "true";
  return false;
}

export function toNum(value: unknown, fallback = 0): number {
  if (value === null || value === undefined || value === "") return fallback;
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

export function toNullableNum(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

export function toIsoString(value: unknown): string {
  if (!value) return "";
  if (value instanceof Date) return value.toISOString();
  const d = new Date(String(value));
  return Number.isNaN(d.getTime()) ? String(value) : d.toISOString();
}

export function toNullableIso(value: unknown): string | null {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString();
  const d = new Date(String(value));
  return Number.isNaN(d.getTime()) ? String(value) : d.toISOString();
}

export function toMysqlDatetime(value: unknown = new Date()): string | null {
  if (!value) return null;
  const d = value instanceof Date ? value : new Date(String(value));
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().slice(0, 23).replace("T", " ");
}

export function toNullableDateString(value: unknown): string | null {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  const s = String(value);
  const m = s.match(/^\d{4}-\d{2}-\d{2}/);
  return m ? m[0] : s;
}

export function placeholders(count: number): string {
  return Array.from({ length: count }, () => "?").join(", ");
}

export function buildSearchText(input: {
  name?: string | null;
  sku?: string | null;
  metal?: string | null;
  purity?: string | null;
  gender?: string | null;
  stone?: string | null;
  diamond_type?: string | null;
  diamond_shape?: string | null;
  style?: string | null;
  description?: string | null;
  tags?: string[] | null;
  occasions?: string[] | null;
  categoryName?: string | null;
  subcategoryName?: string | null;
}): string {
  return [
    input.name,
    input.sku,
    input.metal,
    input.purity,
    input.gender,
    input.stone,
    input.diamond_type,
    input.diamond_shape,
    input.style,
    input.description,
    ...(input.tags ?? []),
    ...(input.occasions ?? []),
    input.categoryName,
    input.subcategoryName,
  ]
    .filter((v) => v !== null && v !== undefined && String(v).trim() !== "")
    .join(" ")
    .toLowerCase();
}

export function computeDiscountPct(price: number, originalPrice: number | null | undefined): number {
  if (originalPrice == null || !Number.isFinite(originalPrice) || originalPrice <= 0) return 0;
  if (originalPrice <= price) return 0;
  return Math.round(((originalPrice - price) / originalPrice) * 100);
}
