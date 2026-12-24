import { createMiddleware } from "@tanstack/react-start";

const STORAGE_KEY = "srsj_auth_session";

function readToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { token?: string; expiresAt?: string };
    if (!parsed?.token) return null;
    if (parsed.expiresAt && new Date(parsed.expiresAt).getTime() < Date.now()) {
      window.localStorage.removeItem(STORAGE_KEY);
      return null;
    }
    return parsed.token;
  } catch {
    return null;
  }
}

export const attachAuth = createMiddleware({
  type: "function",
}).client(async ({ next }) => {
  const token = readToken();
  return next({
    headers: token
      ? {
          Authorization: `Bearer ${token}`,
        }
      : {},
  });
});
