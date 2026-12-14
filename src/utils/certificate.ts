import type { CertificateRecord } from '../types/simulator';

export const CERTIFICATE_NAME_KEY = 'bzhd-simulator:certificate-name:v1';
export const CERTIFICATE_NAME_CHANGE_LIMIT = 2;

export interface CertificateNameChangeResult {
  ok: boolean;
  certificate?: CertificateRecord;
  error?: string;
}

export function normalizeHolderName(name: string): string {
  return name.replace(/\s+/g, ' ').trim();
}

export function loadCertificateName(): string {
  if (typeof window === 'undefined') {
    return '';
  }
  try {
    return normalizeHolderName(
      window.localStorage.getItem(CERTIFICATE_NAME_KEY) ?? '',
    );
  } catch {
    return '';
  }
}

export function saveCertificateName(name: string): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    const normalized = normalizeHolderName(name);
    if (normalized) {
      window.localStorage.setItem(CERTIFICATE_NAME_KEY, normalized);
    } else {
      window.localStorage.removeItem(CERTIFICATE_NAME_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function formatCertificateDate(date: Date): string {
  try {
    return date.toLocaleDateString('uk-UA', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  } catch {
    return date.toLocaleDateString('uk-UA');
  }
}

export function buildCertificateNumber(scenarioId: string, date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const prefix = scenarioId.slice(0, 3).toUpperCase();
  return `БЖД-${prefix}-${year}${month}${day}`;
}

export function getRemainingCertificateNameChanges(
  record: CertificateRecord,
): number {
  return Math.max(0, record.nameChangeLimit - record.nameChangesUsed);
}

export function applyCertificateNameChange(
  record: CertificateRecord,
  newName: string,
): CertificateNameChangeResult {
  const normalized = normalizeHolderName(newName);
  if (normalized.length < 2) {
    return {
      ok: false,
      error: 'Впишіть ім’я (щонайменше 2 символи), щоб змінити його в сертифікаті.',
    };
  }
  if (normalized.length > 80) {
    return { ok: false, error: 'Ім’я занадто довге (до 80 символів).' };
  }
  if (
    normalized.toLowerCase() ===
    normalizeHolderName(record.holderName).toLowerCase()
  ) {
    return { ok: false, error: 'Це ім’я вже вказано в сертифікаті.' };
  }
  if (record.nameChangesUsed >= record.nameChangeLimit) {
    return {
      ok: false,
      error:
        'Ліміт змін імені вичерпано (2 з 2). Щоб змінити ім’я, пройдіть тест ще раз.',
    };
  }
  return {
    ok: true,
    certificate: {
      ...record,
      holderName: normalized,
      nameChangesUsed: record.nameChangesUsed + 1,
    },
  };
}
