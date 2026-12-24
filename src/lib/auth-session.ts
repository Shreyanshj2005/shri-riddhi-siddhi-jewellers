export interface ClientAuthUser {
  id: string;
  email: string;
  full_name: string | null;
  phone: string | null;
  email_verified: boolean;
  created_at: string;
}

export interface ClientAuthSession {
  token: string;
  expiresAt: string;
  user: ClientAuthUser;
}

const STORAGE_KEY = "srsj_auth_session";

type Listener = (session: ClientAuthSession | null) => void;
const listeners = new Set<Listener>();

function emit(session: ClientAuthSession | null) {
  for (const listener of listeners) {
    try {
      listener(session);
    } catch {
      // ignore listener error
    }
  }
}

export function getStoredSession(): ClientAuthSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ClientAuthSession;
    if (!parsed?.token || !parsed?.user?.id) return null;
    if (parsed.expiresAt && new Date(parsed.expiresAt).getTime() < Date.now()) {
      window.localStorage.removeItem(STORAGE_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function getStoredToken(): string | null {
  return getStoredSession()?.token ?? null;
}

export function setStoredSession(session: ClientAuthSession | null): void {
  if (typeof window === "undefined") return;
  if (!session) {
    window.localStorage.removeItem(STORAGE_KEY);
  } else {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  }
  emit(session);
}

export function subscribeAuth(listener: Listener): () => void {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) {
      listener(getStoredSession());
    }
  };
  if (typeof window !== "undefined") {
    window.addEventListener("storage", onStorage);
  }
  return () => {
    listeners.delete(listener);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", onStorage);
    }
  };
}
