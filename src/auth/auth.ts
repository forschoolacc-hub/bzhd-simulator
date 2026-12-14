import { projectSettings } from '../config/projectSettings';

export const AUTH_STORAGE_KEY = 'bzhd-simulator:auth:v1';

export interface AuthSession {
  login: string;
  expiresAt: number;
}

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

interface AuthCredentials {
  login: string;
  password: string;
}

export function matchesCredentials(
  loginInput: string,
  passwordInput: string,
  credentials: AuthCredentials = projectSettings.auth,
): boolean {
  const login = loginInput.trim();
  const expectedLogin = credentials.login.trim();
  if (login.length !== expectedLogin.length) {
    return false;
  }
  let same = true;
  for (let index = 0; index < login.length; index += 1) {
    if (login.charCodeAt(index) !== expectedLogin.charCodeAt(index)) {
      same = false;
    }
  }
  return same && passwordInput === credentials.password;
}

function getStorages(): {
  local: StorageLike | null;
  session: StorageLike | null;
} {
  if (typeof window === 'undefined') {
    return { local: null, session: null };
  }
  try {
    return { local: window.localStorage, session: window.sessionStorage };
  } catch {
    return { local: null, session: null };
  }
}

function readValidSession(storage: StorageLike | null): AuthSession | null {
  if (!storage) {
    return null;
  }
  try {
    const raw = storage.getItem(AUTH_STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) {
      storage.removeItem(AUTH_STORAGE_KEY);
      return null;
    }
    const candidate = parsed as { login?: unknown; expiresAt?: unknown };
    if (
      typeof candidate.login !== 'string' ||
      typeof candidate.expiresAt !== 'number' ||
      !Number.isFinite(candidate.expiresAt) ||
      candidate.login !== projectSettings.auth.login ||
      candidate.expiresAt <= Date.now()
    ) {
      storage.removeItem(AUTH_STORAGE_KEY);
      return null;
    }
    return { login: candidate.login, expiresAt: candidate.expiresAt };
  } catch {
    try {
      storage.removeItem(AUTH_STORAGE_KEY);
    } catch {
      // ignore
    }
    return null;
  }
}

export function getAuthSession(): AuthSession | null {
  const storages = getStorages();
  return (
    readValidSession(storages.session) ?? readValidSession(storages.local)
  );
}

export function signIn(
  loginInput: string,
  passwordInput: string,
  remember: boolean,
): AuthSession | null {
  if (!matchesCredentials(loginInput, passwordInput)) {
    return null;
  }
  const session: AuthSession = {
    login: projectSettings.auth.login,
    expiresAt:
      Date.now() + projectSettings.auth.sessionTtlHours * 60 * 60 * 1000,
  };
  const storages = getStorages();
  try {
    storages.local?.removeItem(AUTH_STORAGE_KEY);
    storages.session?.removeItem(AUTH_STORAGE_KEY);
    const target = remember ? storages.local : storages.session;
    target?.setItem(AUTH_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Навіть якщо сховище недоступне, сесія діятиме до перезавантаження сторінки.
  }
  return session;
}

export function signOut(): void {
  const storages = getStorages();
  try {
    storages.local?.removeItem(AUTH_STORAGE_KEY);
    storages.session?.removeItem(AUTH_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function isAuthenticated(): boolean {
  return getAuthSession() !== null;
}
