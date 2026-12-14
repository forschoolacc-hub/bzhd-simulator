import {
  DEFAULT_DISCLAIMER,
  defaultReferenceMaterials,
} from '../data/defaultReference';
import { defaultSources } from '../data/defaultSources';
import { scenarios as defaultScenarios } from '../data/scenarios';
import { CURRENT_SCHEMA_VERSION, parseImportedDatabase } from './validation';
import type {
  BestResult,
  BestResultsMap,
  CertificateRecord,
  CertificateRecords,
  DatabaseDocument,
} from '../types/simulator';

export const DB_STORAGE_KEY = 'bzhd-simulator:db:v2';
export const LEGACY_BEST_RESULTS_KEY = 'bzhd-simulator:best-results:v1';
export const DB_SCHEMA_VERSION = CURRENT_SCHEMA_VERSION;
export const PUBLIC_SNAPSHOT_FILE = 'bzhd-data.json';

export function createDefaultDatabase(
  bestResults: BestResultsMap = {},
): DatabaseDocument {
  return {
    schemaVersion: DB_SCHEMA_VERSION,
    updatedAt: new Date().toISOString(),
    scenarios: structuredClone(defaultScenarios),
    sources: structuredClone(defaultSources),
    referenceMaterials: structuredClone(defaultReferenceMaterials),
    disclaimer: DEFAULT_DISCLAIMER,
    bestResults: structuredClone(bestResults),
    certificates: {},
  };
}

function sanitizeBestResults(value: unknown): BestResultsMap {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return {};
  }
  const result: BestResultsMap = {};
  for (const [scenarioId, entry] of Object.entries(value)) {
    if (typeof entry !== 'object' || entry === null) {
      continue;
    }
    const candidate = entry as Record<string, unknown>;
    if (
      typeof candidate.bestScore === 'number' &&
      Number.isFinite(candidate.bestScore) &&
      typeof candidate.attempts === 'number' &&
      Number.isFinite(candidate.attempts) &&
      typeof candidate.passed === 'boolean' &&
      typeof candidate.lastPlayedAt === 'string'
    ) {
      result[scenarioId] = {
        bestScore: candidate.bestScore,
        attempts: candidate.attempts,
        passed: candidate.passed,
        lastPlayedAt: candidate.lastPlayedAt,
      };
    }
  }
  return result;
}

function readBestResultsFromRaw(raw: string): BestResultsMap {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) {
      return {};
    }
    return sanitizeBestResults(
      (parsed as { bestResults?: unknown }).bestResults,
    );
  } catch {
    return {};
  }
}

function readLegacyBestResults(): BestResultsMap {
  if (typeof window === 'undefined') {
    return {};
  }
  try {
    const raw = window.localStorage.getItem(LEGACY_BEST_RESULTS_KEY);
    if (!raw) {
      return {};
    }
    return readBestResultsFromRaw(raw);
  } catch {
    return {};
  }
}

export interface LoadedDatabase {
  db: DatabaseDocument;
  /** true, якщо в localStorage ще немає збереженої бази цієї версії */
  isFresh: boolean;
}

export function loadDatabase(): LoadedDatabase {
  if (typeof window === 'undefined') {
    return { db: createDefaultDatabase(), isFresh: true };
  }
  try {
    const raw = window.localStorage.getItem(DB_STORAGE_KEY);
    if (raw) {
      const rawVersion = (() => {
        try {
          const parsed: unknown = JSON.parse(raw);
          if (
            typeof parsed === 'object' &&
            parsed !== null &&
            'schemaVersion' in parsed &&
            typeof (parsed as { schemaVersion?: unknown }).schemaVersion ===
              'number'
          ) {
            return (parsed as { schemaVersion: number }).schemaVersion;
          }
        } catch {
          // ignore
        }
        return 0;
      })();

      if (rawVersion >= CURRENT_SCHEMA_VERSION) {
        return { db: parseImportedDatabase(raw), isFresh: false };
      }

      // Старіша схема (наприклад, v2 без довідкових матеріалів і нових кроків):
      // зберігаємо найкращі результати, а контент беремо з нових вбудованих
      // даних / оновленого знімка bzhd-data.json.
      return {
        db: createDefaultDatabase(readBestResultsFromRaw(raw)),
        isFresh: true,
      };
    }
  } catch {
    // Пошкоджений запис або недоступне сховище — повертаємося до початкової бази.
  }
  const legacy = readLegacyBestResults();
  return { db: createDefaultDatabase(legacy), isFresh: true };
}

export function persistDatabase(db: DatabaseDocument): boolean {
  if (typeof window === 'undefined') {
    return false;
  }
  try {
    window.localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(db));
    return true;
  } catch {
    return false;
  }
}

export function serializeDatabase(db: DatabaseDocument, pretty = true): string {
  return JSON.stringify(db, null, pretty ? 2 : 0);
}

export function mergeBestResults(
  primary: BestResultsMap,
  secondary: BestResultsMap,
): BestResultsMap {
  const merged: BestResultsMap = { ...primary };
  for (const [scenarioId, incoming] of Object.entries(secondary)) {
    const existing = merged[scenarioId];
    if (!existing) {
      merged[scenarioId] = { ...incoming };
      continue;
    }
    merged[scenarioId] = {
      bestScore: Math.max(existing.bestScore, incoming.bestScore),
      attempts: Math.max(existing.attempts, incoming.attempts),
      passed: existing.passed || incoming.passed,
      lastPlayedAt:
        existing.lastPlayedAt >= incoming.lastPlayedAt
          ? existing.lastPlayedAt
          : incoming.lastPlayedAt,
    };
  }
  return merged;
}

export function mergeCertificates(
  primary: CertificateRecords | undefined,
  secondary: CertificateRecords | undefined,
): CertificateRecords {
  const merged: CertificateRecords = { ...(primary ?? {}) };
  for (const [scenarioId, incoming] of Object.entries(secondary ?? {})) {
    const existing = merged[scenarioId];
    if (
      !existing ||
      incoming.issuedAt > existing.issuedAt ||
      (incoming.issuedAt === existing.issuedAt &&
        incoming.nameChangesUsed >= existing.nameChangesUsed)
    ) {
      merged[scenarioId] = { ...incoming };
    }
  }
  return merged;
}

export function saveCertificateRecord(
  db: DatabaseDocument,
  record: CertificateRecord,
): DatabaseDocument {
  return {
    ...db,
    updatedAt: new Date().toISOString(),
    certificates: {
      ...(db.certificates ?? {}),
      [record.scenarioId]: record,
    },
  };
}

export function removeCertificateRecord(
  db: DatabaseDocument,
  scenarioId: string,
): DatabaseDocument {
  const next = { ...(db.certificates ?? {}) };
  delete next[scenarioId];
  return {
    ...db,
    updatedAt: new Date().toISOString(),
    certificates: next,
  };
}

export function updateBestResult(
  db: DatabaseDocument,
  scenarioId: string,
  score: number,
  passed: boolean,
): DatabaseDocument {
  const previous = db.bestResults[scenarioId];
  const safeScore = Math.max(0, Math.min(100, Math.round(score)));
  const now = new Date().toISOString();

  const updatedEntry: BestResult = previous
    ? {
        bestScore: Math.max(previous.bestScore, safeScore),
        attempts: previous.attempts + 1,
        passed: previous.passed || passed,
        lastPlayedAt: now,
      }
    : {
        bestScore: safeScore,
        attempts: 1,
        passed,
        lastPlayedAt: now,
      };

  return {
    ...db,
    updatedAt: now,
    bestResults: {
      ...db.bestResults,
      [scenarioId]: updatedEntry,
    },
  };
}

export { parseImportedDatabase };
