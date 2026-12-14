import { parseImportedDatabase } from './validation';
import type { DatabaseDocument } from '../types/simulator';

export const SYNC_CONFIG_KEY = 'bzhd-simulator:sync:v1';

export interface GitHubSyncConfig {
  provider: 'github';
  owner: string;
  repo: string;
  branch: string;
  path: string;
  /** Fine-grained PAT із правом Contents: Read and write. Ніколи не потрапляє у збірку. */
  token: string;
  /** Службове поле для тестів або GitHub Enterprise; у UI не показується. */
  apiBase?: string;
}

export type SyncState =
  | 'local'
  | 'configured'
  | 'syncing'
  | 'synced'
  | 'pending'
  | 'error';

export interface SyncStatus {
  state: SyncState;
  message: string;
  lastSyncedAt?: string;
}

export interface RemoteDatabase {
  db: DatabaseDocument;
  sha: string | null;
}

export interface SaveOutcome {
  localOk: boolean;
  remoteSynced: boolean;
  remoteSkipped: 'no-config' | 'no-token' | null;
  remoteError?: string;
}

export interface SyncActionOutcome {
  ok: boolean;
  message: string;
  db?: DatabaseDocument;
}

export interface ConnectionTestResult {
  ok: boolean;
  exists: boolean;
  canWrite: boolean;
  message: string;
}

type FetchLike = typeof fetch;

export function normalizeSyncConfig(
  input: Partial<GitHubSyncConfig>,
): GitHubSyncConfig {
  const cleanPath = (input.path ?? '').trim().replace(/^\/+|\/+$/g, '');
  const apiBase = input.apiBase?.trim().replace(/\/+$/, '');
  return {
    provider: 'github',
    owner: (input.owner ?? '').trim(),
    repo: (input.repo ?? '').trim(),
    branch: (input.branch ?? '').trim() || 'main',
    path: cleanPath || 'public/bzhd-data.json',
    token: (input.token ?? '').trim(),
    ...(apiBase ? { apiBase } : {}),
  };
}

export function isSyncConfigComplete(config: GitHubSyncConfig): boolean {
  return (
    config.provider === 'github' &&
    config.owner.length > 0 &&
    config.repo.length > 0 &&
    config.branch.length > 0 &&
    config.path.length > 0
  );
}

export function validateSyncConfig(config: GitHubSyncConfig): string[] {
  const errors: string[] = [];
  if (!config.owner) {
    errors.push('Вкажіть власника репозиторію (owner).');
  }
  if (!config.repo) {
    errors.push('Вкажіть назву репозиторію (repo).');
  }
  if (!/^[A-Za-z0-9_.-]+$/.test(config.owner)) {
    errors.push('owner може містити лише латинські літери, цифри, -, _ та .');
  }
  if (!/^[A-Za-z0-9_.-]+$/.test(config.repo)) {
    errors.push('repo може містити лише латинські літери, цифри, -, _ та .');
  }
  if (!config.branch) {
    errors.push('Вкажіть гілку (branch), наприклад main.');
  }
  if (!config.path) {
    errors.push('Вкажіть шлях до файлу бази в репозиторії.');
  }
  if (config.path.startsWith('/') || config.path.includes('..')) {
    errors.push('Шлях до файлу має бути відносним і без «..».');
  }
  return errors;
}

function getEnvSyncConfig(): GitHubSyncConfig | null {
  const env = import.meta.env as Record<string, string | undefined>;
  const owner = env.VITE_DB_OWNER?.trim();
  const repo = env.VITE_DB_REPO?.trim();
  if (!owner || !repo) {
    return null;
  }
  const config = normalizeSyncConfig({
    owner,
    repo,
    branch: env.VITE_DB_BRANCH?.trim() || 'main',
    path: env.VITE_DB_PATH?.trim() || 'public/bzhd-data.json',
    token: '',
  });
  return isSyncConfigComplete(config) ? config : null;
}

export function hasEnvSyncConfig(): boolean {
  return getEnvSyncConfig() !== null;
}

export function hasLocalSyncOverride(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }
  try {
    return window.localStorage.getItem(SYNC_CONFIG_KEY) !== null;
  } catch {
    return false;
  }
}

export function loadSyncConfig(): GitHubSyncConfig | null {
  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(SYNC_CONFIG_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<GitHubSyncConfig>;
        const config = normalizeSyncConfig({
          ...parsed,
          provider: 'github',
        });
        if (isSyncConfigComplete(config) && validateSyncConfig(config).length === 0) {
          return config;
        }
      }
    } catch {
      // Пошкоджені локальні налаштування — переходимо до env або локального режиму.
    }
  }
  return getEnvSyncConfig();
}

export function saveSyncConfig(config: GitHubSyncConfig): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    window.localStorage.setItem(
      SYNC_CONFIG_KEY,
      JSON.stringify(normalizeSyncConfig(config)),
    );
  } catch {
    // Сховище недоступне — конфігурація залишиться лише в пам'яті до перезавантаження.
  }
}

export function clearSyncConfig(): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    window.localStorage.removeItem(SYNC_CONFIG_KEY);
  } catch {
    // ignore
  }
}

export function encodeBase64Utf8(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    const chunk = bytes.subarray(offset, offset + chunkSize);
    let part = '';
    for (let i = 0; i < chunk.length; i += 1) {
      part += String.fromCharCode(chunk[i]);
    }
    binary += part;
  }
  return btoa(binary);
}

export function decodeBase64Utf8(base64: string): string {
  const clean = base64.replace(/\s+/g, '');
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

function encodePath(path: string): string {
  return path
    .split('/')
    .filter((segment) => segment.length > 0)
    .map((segment) => encodeURIComponent(segment))
    .join('/');
}

function apiBaseOf(config: GitHubSyncConfig): string {
  return (config.apiBase || 'https://api.github.com').replace(/\/+$/, '');
}

function contentsApiUrl(config: GitHubSyncConfig): string {
  return `${apiBaseOf(config)}/repos/${encodeURIComponent(config.owner)}/${encodeURIComponent(config.repo)}/contents/${encodePath(config.path)}`;
}

function repoApiUrl(config: GitHubSyncConfig): string {
  return `${apiBaseOf(config)}/repos/${encodeURIComponent(config.owner)}/${encodeURIComponent(config.repo)}`;
}

export function rawGitHubUrl(config: GitHubSyncConfig): string {
  return `https://raw.githubusercontent.com/${encodeURIComponent(config.owner)}/${encodeURIComponent(config.repo)}/${encodeURIComponent(config.branch)}/${encodePath(config.path)}`;
}

function headersFor(config: GitHubSyncConfig, extra?: Record<string, string>): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    ...extra,
  };
  if (config.token) {
    headers.Authorization = `Bearer ${config.token}`;
  }
  return headers;
}

async function readGitHubMessage(response: Response): Promise<string> {
  try {
    const data: unknown = await response.json();
    if (
      typeof data === 'object' &&
      data !== null &&
      'message' in data &&
      typeof (data as { message?: unknown }).message === 'string'
    ) {
      return (data as { message: string }).message;
    }
  } catch {
    // ignore non-JSON error bodies
  }
  return response.statusText || `HTTP ${response.status}`;
}

async function githubHttpError(
  response: Response,
  action: 'GET' | 'PUT',
): Promise<Error> {
  const details = await readGitHubMessage(response);
  if (response.status === 401) {
    return new Error(
      `GitHub відхилив токен (401). Перевірте, що токен дійсний і має право Contents: Read and write. Деталі: ${details}`,
    );
  }
  if (response.status === 403) {
    return new Error(
      `GitHub заборонив доступ (403). Перевірте права токена (Contents: Read and write) або ліміт запитів. Деталі: ${details}`,
    );
  }
  if (response.status === 404) {
    return new Error(
      `GitHub не знайшов репозиторій, гілку або файл (404). Перевірте owner, repo, branch і path. Деталі: ${details}`,
    );
  }
  if (response.status === 409) {
    return new Error(
      `Конфлікт версій файлу в GitHub (409). Спробуйте ще раз. Деталі: ${details}`,
    );
  }
  if (response.status === 422) {
    return new Error(
      `GitHub відхилив запит (422). Перевірте гілку та шлях до файлу. Деталі: ${details}`,
    );
  }
  return new Error(
    `GitHub повернув помилку під час ${action === 'GET' ? 'читання' : 'запису'} (${response.status}). Деталі: ${details}`,
  );
}

function assertCompleteConfig(config: GitHubSyncConfig): void {
  if (!isSyncConfigComplete(config)) {
    throw new Error(
      'Не заповнено параметри віддаленої бази GitHub (owner, repo, branch, path).',
    );
  }
  const errors = validateSyncConfig(config);
  if (errors.length > 0) {
    throw new Error(errors.join(' '));
  }
}

interface GitHubContentsResponse {
  content?: string;
  encoding?: string;
  sha?: string;
  type?: string;
}

async function fetchRemoteViaApi(
  config: GitHubSyncConfig,
  fetchImpl: FetchLike,
): Promise<RemoteDatabase | null> {
  const url = `${contentsApiUrl(config)}?ref=${encodeURIComponent(config.branch)}`;
  const response = await fetchImpl(url, {
    method: 'GET',
    headers: headersFor(config),
    cache: 'no-store',
  });

  if (response.status === 404) {
    return null;
  }
  if (!response.ok) {
    throw await githubHttpError(response, 'GET');
  }

  const data = (await response.json()) as GitHubContentsResponse;
  if (
    typeof data.content !== 'string' ||
    (data.encoding !== undefined && data.encoding !== 'base64')
  ) {
    throw new Error(
      'GitHub повернув файл у неочікуваному форматі (очікується base64-вміст файлу до 1 МБ).',
    );
  }
  const text = decodeBase64Utf8(data.content);
  const db = parseImportedDatabase(text);
  return { db, sha: typeof data.sha === 'string' ? data.sha : null };
}

/**
 * Читання віддаленої бази.
 * Якщо є токен — через Contents API (працює і для приватних репозиторіїв).
 * Якщо токена немає — через публічний raw.githubusercontent.com (без ліміту API).
 * Повертає null, якщо файл ще не створено у репозиторії.
 */
export async function fetchRemoteDatabase(
  config: GitHubSyncConfig,
  fetchImpl: FetchLike = fetch,
): Promise<RemoteDatabase | null> {
  assertCompleteConfig(config);

  if (config.token) {
    return fetchRemoteViaApi(config, fetchImpl);
  }

  const url = `${rawGitHubUrl(config)}?t=${Date.now()}`;
  const response = await fetchImpl(url, {
    method: 'GET',
    cache: 'no-store',
  });
  if (response.status === 404) {
    return null;
  }
  if (!response.ok) {
    throw new Error(
      `Не вдалося прочитати віддалену базу з GitHub (${response.status}). Перевірте owner, repo, branch, path і доступність репозиторію.`,
    );
  }
  const db = parseImportedDatabase(await response.text());
  return { db, sha: null };
}

interface GitHubPutResponse {
  content?: { sha?: string };
}

export async function pushRemoteDatabase(
  config: GitHubSyncConfig,
  db: DatabaseDocument,
  fetchImpl: FetchLike = fetch,
): Promise<{ sha: string; updatedAt: string }> {
  assertCompleteConfig(config);
  if (!config.token) {
    throw new Error(
      'Для запису у віддалену базу потрібен GitHub-токен. Додайте його в редакторі на вкладці «Синхронізація».',
    );
  }

  const content = encodeBase64Utf8(JSON.stringify(db, null, 2));

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const getResponse = await fetchImpl(
      `${contentsApiUrl(config)}?ref=${encodeURIComponent(config.branch)}`,
      {
        method: 'GET',
        headers: headersFor(config),
        cache: 'no-store',
      },
    );

    let sha: string | undefined;
    if (getResponse.ok) {
      const existing = (await getResponse.json()) as GitHubContentsResponse;
      if (typeof existing.sha === 'string') {
        sha = existing.sha;
      }
      if (typeof existing.content === 'string') {
        try {
          const remoteDb = parseImportedDatabase(
            decodeBase64Utf8(existing.content),
          );
          if (remoteDb.updatedAt > db.updatedAt) {
            throw new Error(
              'Конфлікт: віддалена база оновлена пізніше за локальну. Завантажте її з GitHub перед публікацією, щоб не втратити зміни.',
            );
          }
        } catch (error) {
          if (
            error instanceof Error &&
            error.message.startsWith('Конфлікт:')
          ) {
            throw error;
          }
          throw new Error(
            `Віддалений файл бази пошкоджений або не проходить валідацію: ${
              error instanceof Error ? error.message : 'невідома помилка'
            }`,
          );
        }
      }
    } else if (getResponse.status !== 404) {
      throw await githubHttpError(getResponse, 'GET');
    }

    const putResponse = await fetchImpl(contentsApiUrl(config), {
      method: 'PUT',
      headers: headersFor(config, { 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        message: `Оновити базу БЖД-Симулятора (${new Date().toISOString()})`,
        content,
        branch: config.branch,
        ...(sha ? { sha } : {}),
      }),
    });

    if (putResponse.status === 409 && attempt === 0) {
      continue;
    }
    if (!putResponse.ok) {
      throw await githubHttpError(putResponse, 'PUT');
    }

    const result = (await putResponse.json()) as GitHubPutResponse;
    return {
      sha: result.content?.sha ?? sha ?? '',
      updatedAt: db.updatedAt,
    };
  }

  throw new Error('Не вдалося оновити файл у GitHub через конфлікт версій.');
}

export async function testGitHubConnection(
  config: GitHubSyncConfig,
  fetchImpl: FetchLike = fetch,
): Promise<ConnectionTestResult> {
  assertCompleteConfig(config);

  if (!config.token) {
    const remote = await fetchRemoteDatabase(config, fetchImpl);
    if (remote) {
      return {
        ok: true,
        exists: true,
        canWrite: false,
        message:
          'З’єднання працює: публічну базу знайдено (режим читання без токена). Для публікації змін додайте GitHub-токен.',
      };
    }
    return {
      ok: true,
      exists: false,
      canWrite: false,
      message:
        'Файл бази у репозиторії ще не створено (або репозиторій приватний). Додайте токен і натисніть «Опублікувати поточну базу».',
    };
  }

  const repoResponse = await fetchImpl(repoApiUrl(config), {
    method: 'GET',
    headers: headersFor(config),
    cache: 'no-store',
  });
  if (!repoResponse.ok) {
    throw await githubHttpError(repoResponse, 'GET');
  }

  let canWrite = false;
  try {
    const repoData = (await repoResponse.json()) as {
      permissions?: { push?: boolean };
    };
    canWrite = repoData.permissions?.push === true;
  } catch {
    canWrite = false;
  }

  const remote = await fetchRemoteDatabase(config, fetchImpl);
  if (!remote) {
    return {
      ok: true,
      exists: false,
      canWrite,
      message: canWrite
        ? 'Токен і репозиторій доступні. Файл бази ще не створено — його буде створено під час першої публікації.'
        : 'Репозиторій доступний, але токен, схоже, не має права запису (потрібне Contents: Read and write).',
    };
  }

  return {
    ok: true,
    exists: true,
    canWrite,
    message: canWrite
      ? `З’єднання працює: базу знайдено (оновлено ${new Date(remote.db.updatedAt).toLocaleString('uk-UA')}), токен має право запису.`
      : 'Базу знайдено, але токен не має права запису (потрібне Contents: Read and write).',
  };
}
