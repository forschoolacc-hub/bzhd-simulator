import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  applyCertificateNameChange,
  buildCertificateNumber,
  CERTIFICATE_NAME_CHANGE_LIMIT,
  CERTIFICATE_NAME_KEY,
  formatCertificateDate,
  getRemainingCertificateNameChanges,
  loadCertificateName,
  normalizeHolderName,
  saveCertificateName,
} from './certificate';
import type { CertificateRecord } from '../types/simulator';

function stubLocalStorage() {
  const data = new Map<string, string>();
  const localStorage = {
    getItem(key: string) {
      return data.has(key) ? (data.get(key) as string) : null;
    },
    setItem(key: string, value: string) {
      data.set(key, value);
    },
    removeItem(key: string) {
      data.delete(key);
    },
  };
  vi.stubGlobal('window', { localStorage });
  return { localStorage, data };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Сертифікат: ім’я, дата та номер', () => {
  it('нормалізує ім’я користувача', () => {
    expect(normalizeHolderName('  Олена   Коваленко  ')).toBe(
      'Олена Коваленко',
    );
    expect(normalizeHolderName('   ')).toBe('');
  });

  it('зберігає та читає ім’я з localStorage', () => {
    const { data } = stubLocalStorage();
    saveCertificateName('  Іван   Петренко ');
    expect(data.get(CERTIFICATE_NAME_KEY)).toBe('Іван Петренко');
    expect(loadCertificateName()).toBe('Іван Петренко');

    saveCertificateName('   ');
    expect(loadCertificateName()).toBe('');
    expect(data.has(CERTIFICATE_NAME_KEY)).toBe(false);
  });

  it('без window не падає', () => {
    expect(loadCertificateName()).toBe('');
    expect(() => saveCertificateName('Тест')).not.toThrow();
  });

  it('формує дату українською та номер сертифіката', () => {
    const date = new Date(2026, 11, 15, 12, 0, 0);
    const formatted = formatCertificateDate(date);
    expect(formatted).toContain('2026');
    expect(formatted).toMatch(/15/);
    expect(buildCertificateNumber('chemical', date)).toBe(
      'БЖД-CHE-20261215',
    );
    expect(buildCertificateNumber('radiation', date)).toBe(
      'БЖД-RAD-20261215',
    );
  });
});

describe('Ліміт змін імені на сертифікаті (2, включно з першою)', () => {
  const baseRecord: CertificateRecord = {
    scenarioId: 'chemical',
    scenarioTitle: 'Хімічна загроза: викид хлору та аміаку',
    holderName: 'Олена Коваленко',
    issuedAt: '2026-12-15T10:00:00.000Z',
    score: 100,
    verdictLabel: 'Готовий до дій',
    elapsedMin: 20,
    stepsCompleted: 22,
    totalSteps: 22,
    optimalCount: 22,
    nameChangesUsed: 1,
    nameChangeLimit: CERTIFICATE_NAME_CHANGE_LIMIT,
  };

  it('ліміт становить 2 зміни, перша введена імені вже врахована', () => {
    expect(CERTIFICATE_NAME_CHANGE_LIMIT).toBe(2);
    expect(getRemainingCertificateNameChanges(baseRecord)).toBe(1);
  });

  it('дозволяє одну зміну після початкового імені, а далі блокує', () => {
    const firstChange = applyCertificateNameChange(
      baseRecord,
      '  Іван   Петренко ',
    );
    expect(firstChange.ok).toBe(true);
    expect(firstChange.certificate?.holderName).toBe('Іван Петренко');
    expect(firstChange.certificate?.nameChangesUsed).toBe(2);
    expect(
      getRemainingCertificateNameChanges(firstChange.certificate!),
    ).toBe(0);

    const blocked = applyCertificateNameChange(
      firstChange.certificate!,
      'Ще Одне Ім’я',
    );
    expect(blocked.ok).toBe(false);
    expect(blocked.error).toContain('вичерпано');
    expect(blocked.certificate).toBeUndefined();
  });

  it('не витрачає зміну на те саме ім’я або некоректне значення', () => {
    const same = applyCertificateNameChange(baseRecord, 'олена коваленко');
    expect(same.ok).toBe(false);
    expect(same.error).toContain('вже вказано');
    expect(same.certificate).toBeUndefined();

    const short = applyCertificateNameChange(baseRecord, 'А');
    expect(short.ok).toBe(false);
    expect(short.error).toContain('2 символи');
    expect(short.certificate).toBeUndefined();

    const long = applyCertificateNameChange(baseRecord, 'А'.repeat(81));
    expect(long.ok).toBe(false);
    expect(long.error).toContain('80');
    expect(long.certificate).toBeUndefined();
    expect(getRemainingCertificateNameChanges(baseRecord)).toBe(1);
  });

  it('повторне проходження тесту створює новий сертифікат із новим лімітом', () => {
    const newRecord: CertificateRecord = {
      ...baseRecord,
      issuedAt: '2026-12-15T11:00:00.000Z',
      nameChangesUsed: 1,
      nameChangeLimit: CERTIFICATE_NAME_CHANGE_LIMIT,
    };
    expect(getRemainingCertificateNameChanges(newRecord)).toBe(1);
    expect(applyCertificateNameChange(newRecord, 'Нове Ім’я').ok).toBe(true);
  });
});
