import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  AUTH_STORAGE_KEY,
  getAuthSession,
  matchesCredentials,
  signIn,
  signOut,
} from './auth';

function createFakeStorage() {
  const data = new Map<string, string>();
  return {
    getItem(key: string) {
      return data.has(key) ? (data.get(key) as string) : null;
    },
    setItem(key: string, value: string) {
      data.set(key, value);
    },
    removeItem(key: string) {
      data.delete(key);
    },
    clear() {
      data.clear();
    },
    dump() {
      return Object.fromEntries(data.entries());
    },
  };
}

function stubWindow() {
  const localStorage = createFakeStorage();
  const sessionStorage = createFakeStorage();
  vi.stubGlobal('window', { localStorage, sessionStorage });
  return { localStorage, sessionStorage };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Перевірка облікових даних', () => {
  it('приймає правильний логін (з пробілами) і пароль та відхиляє неправильні', () => {
    const creds = { login: 'editor', password: 'secret-123' };
    expect(matchesCredentials('editor', 'secret-123', creds)).toBe(true);
    expect(matchesCredentials('  editor  ', 'secret-123', creds)).toBe(true);
    expect(matchesCredentials('editor', 'secret-124', creds)).toBe(false);
    expect(matchesCredentials('admin', 'secret-123', creds)).toBe(false);
    expect(matchesCredentials('', '', creds)).toBe(false);
  });

  it('використовує базові облікові дані проєкту за замовчуванням', () => {
    expect(matchesCredentials('admin', 'bzhd-admin')).toBe(true);
    expect(matchesCredentials('admin', 'wrong')).toBe(false);
  });
});

describe('Сесія редактора', () => {
  it('без window не падає й повертає відсутність сесії', () => {
    expect(getAuthSession()).toBeNull();
    expect(signIn('admin', 'bzhd-admin', true)).toEqual(
      expect.objectContaining({ login: 'admin' }),
    );
    expect(() => signOut()).not.toThrow();
  });

  it('signIn зберігає сесію в localStorage, якщо remember=true', () => {
    const { localStorage, sessionStorage } = stubWindow();
    const session = signIn('admin', 'bzhd-admin', true);
    expect(session).not.toBeNull();
    expect(session?.login).toBe('admin');
    expect(getAuthSession()).toEqual(session);
    expect(JSON.parse(localStorage.getItem(AUTH_STORAGE_KEY) ?? '{}')).toEqual(
      session,
    );
    expect(sessionStorage.getItem(AUTH_STORAGE_KEY)).toBeNull();
  });

  it('signIn зберігає сесію в sessionStorage, якщо remember=false', () => {
    const { localStorage, sessionStorage } = stubWindow();
    const session = signIn('admin', 'bzhd-admin', false);
    expect(session).not.toBeNull();
    expect(getAuthSession()).toEqual(session);
    expect(sessionStorage.getItem(AUTH_STORAGE_KEY)).not.toBeNull();
    expect(localStorage.getItem(AUTH_STORAGE_KEY)).toBeNull();
  });

  it('неправильні дані не створюють сесію', () => {
    const { localStorage, sessionStorage } = stubWindow();
    expect(signIn('admin', 'wrong', true)).toBeNull();
    expect(getAuthSession()).toBeNull();
    expect(localStorage.getItem(AUTH_STORAGE_KEY)).toBeNull();
    expect(sessionStorage.getItem(AUTH_STORAGE_KEY)).toBeNull();
  });

  it('signOut очищає обидва сховища', () => {
    const { localStorage, sessionStorage } = stubWindow();
    signIn('admin', 'bzhd-admin', true);
    signOut();
    expect(getAuthSession()).toBeNull();
    expect(localStorage.getItem(AUTH_STORAGE_KEY)).toBeNull();
    expect(sessionStorage.getItem(AUTH_STORAGE_KEY)).toBeNull();
  });

  it('протермінована або пошкоджена сесія відхиляється й видаляється', () => {
    const { localStorage } = stubWindow();
    localStorage.setItem(
      AUTH_STORAGE_KEY,
      JSON.stringify({ login: 'admin', expiresAt: Date.now() - 1000 }),
    );
    expect(getAuthSession()).toBeNull();
    expect(localStorage.getItem(AUTH_STORAGE_KEY)).toBeNull();

    localStorage.setItem(AUTH_STORAGE_KEY, 'not-json');
    expect(getAuthSession()).toBeNull();
    expect(localStorage.getItem(AUTH_STORAGE_KEY)).toBeNull();

    localStorage.setItem(
      AUTH_STORAGE_KEY,
      JSON.stringify({ login: 'other-user', expiresAt: Date.now() + 100000 }),
    );
    expect(getAuthSession()).toBeNull();
  });
});
