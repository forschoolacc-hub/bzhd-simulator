import { describe, expect, it, vi } from 'vitest';
import { createDefaultDatabase, mergeBestResults } from './database';
import {
  decodeBase64Utf8,
  encodeBase64Utf8,
  fetchRemoteDatabase,
  normalizeSyncConfig,
  pushRemoteDatabase,
  rawGitHubUrl,
  testGitHubConnection,
  validateSyncConfig,
  type GitHubSyncConfig,
} from './remoteSync';
import type { DatabaseDocument } from '../types/simulator';

function makeConfig(overrides: Partial<GitHubSyncConfig> = {}): GitHubSyncConfig {
  return normalizeSyncConfig({
    owner: 'demo-owner',
    repo: 'demo-repo',
    branch: 'main',
    path: 'public/bzhd-data.json',
    token: 'github_pat_test',
    apiBase: 'https://api.github.com',
    ...overrides,
  });
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function contentsResponse(db: DatabaseDocument, sha: string): Response {
  return jsonResponse({
    content: encodeBase64Utf8(JSON.stringify(db, null, 2)),
    encoding: 'base64',
    sha,
    type: 'file',
  });
}

describe('Конфігурація віддаленої бази', () => {
  it('нормалізує поля та прибирає зайві слеші', () => {
    const config = normalizeSyncConfig({
      owner: '  owner ',
      repo: ' repo ',
      branch: ' ',
      path: ' /public/bzhd-data.json/ ',
      token: ' tok ',
    });
    expect(config).toMatchObject({
      provider: 'github',
      owner: 'owner',
      repo: 'repo',
      branch: 'main',
      path: 'public/bzhd-data.json',
      token: 'tok',
    });
  });

  it('валідатор ловить порожні поля та небезпечний шлях', () => {
    const errors = validateSyncConfig(
      normalizeSyncConfig({ owner: '', repo: '', branch: '', path: '../x', token: '' }),
    );
    expect(errors.length).toBeGreaterThanOrEqual(3);
    expect(errors.some((error) => error.includes('owner'))).toBe(true);
    expect(errors.some((error) => error.includes('repo'))).toBe(true);
    expect(errors.some((error) => error.includes('..'))).toBe(true);

    expect(
      validateSyncConfig(
        normalizeSyncConfig({
          owner: 'owner',
          repo: 'repo',
          branch: 'main',
          path: 'public/bzhd-data.json',
          token: '',
        }),
      ),
    ).toEqual([]);
  });

  it('rawGitHubUrl формує публічне посилання на файл', () => {
    expect(rawGitHubUrl(makeConfig())).toBe(
      'https://raw.githubusercontent.com/demo-owner/demo-repo/main/public/bzhd-data.json',
    );
  });
});

describe('Base64 UTF-8 кодування', () => {
  it('коректно кодує й декодує українську кирилицю, лапки та емодзі', () => {
    const sample = JSON.stringify({
      title: 'Радіаційна аварія: сигнал «Увага всім!»',
      text: "Пов'язка, 2–5% розчин, Їжак 🛡️",
      lines: 'a\nb\tc',
    });
    const encoded = encodeBase64Utf8(sample);
    expect(decodeBase64Utf8(encoded)).toBe(sample);
    // Переноси рядків у base64 від GitHub не мають ламати декодування.
    expect(decodeBase64Utf8(encoded.replace(/(.{20})/g, '$1\n'))).toBe(sample);
  });
});

describe('Читання віддаленої бази (fetchRemoteDatabase)', () => {
  it('з токеном читає файл через Contents API і повертає sha', async () => {
    const db = createDefaultDatabase();
    const fetchMock = vi.fn(async () => contentsResponse(db, 'sha-1'));
    const config = makeConfig();

    const result = await fetchRemoteDatabase(config, fetchMock as typeof fetch);

    expect(result?.sha).toBe('sha-1');
    expect(result?.db.scenarios).toHaveLength(3);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(
      'https://api.github.com/repos/demo-owner/demo-repo/contents/public/bzhd-data.json?ref=main',
    );
    expect((init.headers as Record<string, string>).Authorization).toBe(
      'Bearer github_pat_test',
    );
  });

  it('без токена читає публічний raw-URL і не передає Authorization', async () => {
    const db = createDefaultDatabase();
    const fetchMock = vi.fn(
      async () =>
        new Response(JSON.stringify(db), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
    );

    const result = await fetchRemoteDatabase(
      makeConfig({ token: '' }),
      fetchMock as typeof fetch,
    );

    expect(result?.sha).toBeNull();
    expect(result?.db.sources.length).toBeGreaterThan(0);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url.startsWith('https://raw.githubusercontent.com/demo-owner/demo-repo/main/public/bzhd-data.json?t=')).toBe(true);
    expect((init.headers as Record<string, string> | undefined)?.Authorization).toBeUndefined();
  });

  it('повертає null, якщо файлу ще немає (404)', async () => {
    const fetchMock = vi.fn(
      async () => jsonResponse({ message: 'Not Found' }, 404),
    );
    await expect(
      fetchRemoteDatabase(makeConfig(), fetchMock as typeof fetch),
    ).resolves.toBeNull();
  });

  it('дає зрозумілу помилку для 401 та пошкодженого JSON', async () => {
    const unauthorized = vi.fn(
      async () => jsonResponse({ message: 'Bad credentials' }, 401),
    );
    await expect(
      fetchRemoteDatabase(makeConfig(), unauthorized as typeof fetch),
    ).rejects.toThrow('401');

    const broken = vi.fn(async () =>
      jsonResponse({
        content: encodeBase64Utf8('{"schemaVersion": 2}'),
        encoding: 'base64',
        sha: 's',
      }),
    );
    await expect(
      fetchRemoteDatabase(makeConfig(), broken as typeof fetch),
    ).rejects.toThrow();
  });

  it('відхиляє неповну конфігурацію', async () => {
    const fetchMock = vi.fn();
    await expect(
      fetchRemoteDatabase(
        makeConfig({ owner: '' }),
        fetchMock as typeof fetch,
      ),
    ).rejects.toThrow('Не заповнено параметри');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('Запис віддаленої бази (pushRemoteDatabase)', () => {
  it('вимагає токен', async () => {
    const fetchMock = vi.fn();
    await expect(
      pushRemoteDatabase(
        makeConfig({ token: '' }),
        createDefaultDatabase(),
        fetchMock as typeof fetch,
      ),
    ).rejects.toThrow('GitHub-токен');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('створює новий файл, якщо його ще немає (GET 404 → PUT без sha)', async () => {
    const db = {
      ...createDefaultDatabase(),
      updatedAt: '2026-12-14T21:00:00.000Z',
    };
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ message: 'Not Found' }, 404))
      .mockResolvedValueOnce(jsonResponse({ content: { sha: 'new-sha' } }, 201));

    const result = await pushRemoteDatabase(
      makeConfig(),
      db,
      fetchMock as unknown as typeof fetch,
    );

    expect(result).toEqual({ sha: 'new-sha', updatedAt: db.updatedAt });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const [putUrl, putInit] = fetchMock.mock.calls[1] as unknown as [
      string,
      RequestInit,
    ];
    expect(putUrl).toBe(
      'https://api.github.com/repos/demo-owner/demo-repo/contents/public/bzhd-data.json',
    );
    expect(putInit.method).toBe('PUT');
    const body = JSON.parse(String(putInit.body)) as {
      content: string;
      branch: string;
      sha?: string;
    };
    expect(body.branch).toBe('main');
    expect(body.sha).toBeUndefined();
    expect(JSON.parse(decodeBase64Utf8(body.content))).toEqual(db);
  });

  it('оновлює наявний файл із sha та перевіряє конфлікт за updatedAt', async () => {
    const oldRemote = {
      ...createDefaultDatabase(),
      updatedAt: '2026-12-14T20:00:00.000Z',
    };
    const local = {
      ...createDefaultDatabase(),
      updatedAt: '2026-12-14T21:00:00.000Z',
    };
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(contentsResponse(oldRemote, 'sha-old'))
      .mockResolvedValueOnce(jsonResponse({ content: { sha: 'sha-new' } }));
    const result = await pushRemoteDatabase(
      makeConfig(),
      local,
      fetchMock as unknown as typeof fetch,
    );
    expect(result.sha).toBe('sha-new');
    const body = JSON.parse(
      String((fetchMock.mock.calls[1] as unknown as [string, RequestInit])[1].body),
    ) as { sha?: string };
    expect(body.sha).toBe('sha-old');
  });

  it('не перезаписує віддалену базу, якщо вона новіша (конфлікт)', async () => {
    const newerRemote = {
      ...createDefaultDatabase(),
      updatedAt: '2026-12-14T23:00:00.000Z',
    };
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(contentsResponse(newerRemote, 'sha-new'))
      .mockResolvedValueOnce(jsonResponse({ content: { sha: 'sha-old' } }));
    const local = {
      ...createDefaultDatabase(),
      updatedAt: '2026-12-14T21:00:00.000Z',
    };
    await expect(
      pushRemoteDatabase(makeConfig(), local, fetchMock as unknown as typeof fetch),
    ).rejects.toThrow('Конфлікт');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('повторює PUT один раз після 409', async () => {
    const oldRemote = {
      ...createDefaultDatabase(),
      updatedAt: '2026-12-14T20:00:00.000Z',
    };
    const local = {
      ...createDefaultDatabase(),
      updatedAt: '2026-12-14T21:00:00.000Z',
    };
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(contentsResponse(oldRemote, 'sha-1'))
      .mockResolvedValueOnce(jsonResponse({ message: 'Conflict' }, 409))
      .mockResolvedValueOnce(contentsResponse(oldRemote, 'sha-2'))
      .mockResolvedValueOnce(jsonResponse({ content: { sha: 'sha-3' } }));

    const result = await pushRemoteDatabase(
      makeConfig(),
      local,
      fetchMock as unknown as typeof fetch,
    );
    expect(result.sha).toBe('sha-3');
    expect(fetchMock).toHaveBeenCalledTimes(4);
    const secondPutBody = JSON.parse(
      String((fetchMock.mock.calls[3] as unknown as [string, RequestInit])[1].body),
    ) as { sha?: string };
    expect(secondPutBody.sha).toBe('sha-2');
  });
});

describe('Перевірка з’єднання (testGitHubConnection)', () => {
  it('без токена повідомляє про режим читання', async () => {
    const db = createDefaultDatabase();
    const fetchMock = vi.fn(
      async () => new Response(JSON.stringify(db), { status: 200 }),
    );
    const result = await testGitHubConnection(
      makeConfig({ token: '' }),
      fetchMock as unknown as typeof fetch,
    );
    expect(result.ok).toBe(true);
    expect(result.exists).toBe(true);
    expect(result.canWrite).toBe(false);
    expect(result.message).toContain('режим читання');
  });

  it('з токеном перевіряє доступ до репозиторію та право запису', async () => {
    const db = createDefaultDatabase();
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url === 'https://api.github.com/repos/demo-owner/demo-repo') {
        return jsonResponse({ permissions: { push: true, admin: true } });
      }
      return contentsResponse(db, 'sha-1');
    });
    const result = await testGitHubConnection(
      makeConfig(),
      fetchMock as unknown as typeof fetch,
    );
    expect(result.ok).toBe(true);
    expect(result.exists).toBe(true);
    expect(result.canWrite).toBe(true);
    expect(result.message).toContain('токен має право запису');
  });

  it('з токеном повідомляє, якщо файл ще не створено', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url === 'https://api.github.com/repos/demo-owner/demo-repo') {
        return jsonResponse({ permissions: { push: true } });
      }
      return jsonResponse({ message: 'Not Found' }, 404);
    });
    const result = await testGitHubConnection(
      makeConfig(),
      fetchMock as unknown as typeof fetch,
    );
    expect(result.ok).toBe(true);
    expect(result.exists).toBe(false);
    expect(result.canWrite).toBe(true);
    expect(result.message).toContain('ще не створено');
  });
});

describe('mergeBestResults', () => {
  it('об’єднує результати, зберігаючи максимум балів і спроб', () => {
    const merged = mergeBestResults(
      {
        chemical: {
          bestScore: 100,
          attempts: 1,
          passed: true,
          lastPlayedAt: '2026-12-14T20:00:00.000Z',
        },
      },
      {
        chemical: {
          bestScore: 60,
          attempts: 3,
          passed: false,
          lastPlayedAt: '2026-12-14T21:00:00.000Z',
        },
        march: {
          bestScore: 40,
          attempts: 1,
          passed: false,
          lastPlayedAt: '2026-12-14T19:00:00.000Z',
        },
      },
    );
    expect(merged.chemical).toEqual({
      bestScore: 100,
      attempts: 3,
      passed: true,
      lastPlayedAt: '2026-12-14T21:00:00.000Z',
    });
    expect(merged.march.bestScore).toBe(40);
  });
});
