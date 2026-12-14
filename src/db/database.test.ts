import { describe, expect, it } from 'vitest';
import {
  createDefaultDatabase,
  mergeCertificates,
  parseImportedDatabase,
  saveCertificateRecord,
  updateBestResult,
} from './database';
import {
  isValidHttpUrl,
  validateDatabaseDocument,
  validateScenario,
  validateSource,
} from './validation';
import type { DatabaseDocument, Scenario } from '../types/simulator';

function cloneDefaultDb(): DatabaseDocument {
  return createDefaultDatabase();
}

describe('Локальна база даних: початковий стан і валідація', () => {
  it('вбудована база проходить валідацію без помилок', () => {
    const db = cloneDefaultDb();
    expect(validateDatabaseDocument(db)).toEqual([]);
    expect(db.scenarios).toHaveLength(3);
    expect(db.sources.length).toBeGreaterThanOrEqual(5);
    expect(db.referenceMaterials.length).toBeGreaterThanOrEqual(5);
    expect(db.disclaimer).toContain('Тренажер створено в навчальних цілях');
    expect(db.bestResults).toEqual({});
    expect(db.certificates).toEqual({});
    expect(db.schemaVersion).toBe(5);
  });

  it('зберігає сертифікати в базі та об’єднує їх за новішою датою', () => {
    const db = cloneDefaultDb();
    const record = {
      scenarioId: 'chemical',
      scenarioTitle: 'Хімічна загроза',
      holderName: 'Олена Коваленко',
      issuedAt: '2026-12-15T10:00:00.000Z',
      score: 100,
      verdictLabel: 'Готовий до дій',
      elapsedMin: 20,
      stepsCompleted: 22,
      totalSteps: 22,
      optimalCount: 22,
      nameChangesUsed: 1,
      nameChangeLimit: 2,
    };
    const withCert = saveCertificateRecord(db, record);
    expect(withCert.certificates.chemical.holderName).toBe('Олена Коваленко');
    expect(db.certificates).toEqual({});

    const older = { ...record, holderName: 'Старе Ім’я', issuedAt: '2026-12-14T10:00:00.000Z' };
    const newer = { ...record, holderName: 'Нове Ім’я', issuedAt: '2026-12-15T12:00:00.000Z' };
    const merged = mergeCertificates({ chemical: newer }, { chemical: older });
    expect(merged.chemical.holderName).toBe('Нове Ім’я');
    const mergedReverse = mergeCertificates({ chemical: older }, { chemical: newer });
    expect(mergedReverse.chemical.holderName).toBe('Нове Ім’я');
  });

  it('parseImportedDatabase додає порожні сертифікати для старого формату', () => {
    const db = JSON.parse(JSON.stringify(cloneDefaultDb())) as Record<string, unknown>;
    delete db.certificates;
    const parsed = parseImportedDatabase(JSON.stringify(db));
    expect(parsed.certificates).toEqual({});
  });

  it('валідатор ловить порожній дисклеймер і некоректний довідковий матеріал', () => {
    const db = cloneDefaultDb();
    db.disclaimer = '   ';
    db.referenceMaterials[0].title = '';
    db.referenceMaterials[0].content = '';
    db.referenceMaterials[0].sourceUrl = 'not-a-url';
    const errors = validateDatabaseDocument(db);
    expect(errors.some((error) => error.includes('дисклеймера'))).toBe(true);
    expect(errors.some((error) => error.includes('заголовок'))).toBe(true);
    expect(errors.some((error) => error.includes('текст'))).toBe(true);
    expect(errors.some((error) => error.includes('http://'))).toBe(true);
  });

  it('parseImportedDatabase додає стандартні довідкові матеріали для старого формату', () => {
    const db = JSON.parse(JSON.stringify(cloneDefaultDb())) as Record<string, unknown>;
    delete db.referenceMaterials;
    delete db.disclaimer;
    const parsed = parseImportedDatabase(JSON.stringify(db));
    expect(parsed.referenceMaterials.length).toBeGreaterThanOrEqual(5);
    expect(parsed.disclaimer).toContain('Тренажер створено');
    expect(parsed.schemaVersion).toBe(5);
  });

  it('createDefaultDatabase не повертає спільні посилання на масиви', () => {
    const first = cloneDefaultDb();
    const second = cloneDefaultDb();
    first.scenarios[0].title = 'Змінено';
    expect(second.scenarios[0].title).not.toBe('Змінено');
  });

  it('оновлення найкращого результату зберігає максимум і лічить спроби', () => {
    const db = cloneDefaultDb();
    const first = updateBestResult(db, 'chemical', 70, true);
    expect(first.bestResults.chemical).toMatchObject({
      bestScore: 70,
      attempts: 1,
      passed: true,
    });

    const second = updateBestResult(first, 'chemical', 40, false);
    expect(second.bestResults.chemical).toMatchObject({
      bestScore: 70,
      attempts: 2,
      passed: true,
    });

    const third = updateBestResult(second, 'chemical', 95, true);
    expect(third.bestResults.chemical).toMatchObject({
      bestScore: 95,
      attempts: 3,
      passed: true,
    });

    // Вхідна база не мутується.
    expect(db.bestResults).toEqual({});
  });

  it('ідентифікує некоректні URL', () => {
    expect(isValidHttpUrl('https://dsns.gov.ua/')).toBe(true);
    expect(isValidHttpUrl('http://dovidka.info/')).toBe(true);
    expect(isValidHttpUrl('javascript:alert(1)')).toBe(false);
    expect(isValidHttpUrl('dsns.gov.ua')).toBe(false);
    expect(isValidHttpUrl('')).toBe(false);
  });

  it('валідатор сценарію ловить битий nextNodeId', () => {
    const scenario = cloneDefaultDb().scenarios[0];
    scenario.nodes[0].choices[0].nextNodeId = 'no-such-step';
    const errors = validateScenario(scenario);
    expect(errors.some((error) => error.includes('не існує'))).toBe(true);
  });

  it('валідатор сценарію ловить відсутність або дублювання optimal', () => {
    const scenario = cloneDefaultDb().scenarios[0];
    for (const choice of scenario.nodes[0].choices) {
      choice.outcome = 'suboptimal';
    }
    expect(
      validateScenario(scenario).some((error) =>
        error.includes('рівно один правильний варіант'),
      ),
    ).toBe(true);

    scenario.nodes[0].choices[0].outcome = 'optimal';
    scenario.nodes[0].choices[0].safetyDelta = 0;
    scenario.nodes[0].choices[1].outcome = 'optimal';
    scenario.nodes[0].choices[1].safetyDelta = 0;
    expect(
      validateScenario(scenario).some((error) =>
        error.includes('рівно один правильний варіант'),
      ),
    ).toBe(true);
  });

  it('валідатор сценарію ловить додатну зміну безпеки, поганий URL і самоперехід', () => {
    const scenario = cloneDefaultDb().scenarios[0];
    const choice = scenario.nodes[0].choices[0];
    choice.safetyDelta = 10;
    choice.protocolUrl = 'not-a-url';
    choice.nextNodeId = scenario.nodes[0].id;

    const errors = validateScenario(scenario);
    expect(errors.some((error) => error.includes('додатною'))).toBe(true);
    expect(errors.some((error) => error.includes('http://'))).toBe(true);
    expect(errors.some((error) => error.includes('той самий крок'))).toBe(
      true,
    );
  });

  it('валідатор ловить недосяжні кроки та відсутність шляху до END_SUCCESS', () => {
    const scenario = cloneDefaultDb().scenarios[0];
    const lastNode = scenario.nodes[scenario.nodes.length - 1];
    const unreachable = structuredClone(lastNode);
    unreachable.id = 'orphan-step';
    unreachable.stepNumber = scenario.nodes.length + 1;
    (scenario.nodes as Scenario['nodes']).push(unreachable);

    const errors = validateScenario(scenario);
    expect(errors.some((error) => error.includes('недосяжний'))).toBe(true);

    // Забираємо всі переходи до END_SUCCESS.
    const broken = cloneDefaultDb().scenarios[0];
    for (const node of broken.nodes) {
      for (const choice of node.choices) {
        if (choice.nextNodeId === 'END_SUCCESS') {
          choice.nextNodeId = 'END_FAIL';
          if (choice.outcome === 'optimal') {
            choice.outcome = 'suboptimal';
            choice.safetyDelta = -10;
          }
        }
      }
    }
    expect(
      validateScenario(broken).some((error) =>
        error.includes('END_SUCCESS'),
      ),
    ).toBe(true);
  });

  it('валідатор джерела ловить порожню назву, поганий URL і порожній опис', () => {
    const errors = validateSource({
      id: 'x',
      name: '',
      url: 'ftp://example.com',
      description: '',
      secondaryUrl: 'nope',
    });
    expect(errors.length).toBeGreaterThanOrEqual(4);
    expect(
      validateSource({
        id: 'x',
        name: 'Ресурс',
        url: 'https://example.com/',
        description: 'Опис',
      }),
    ).toEqual([]);
  });
});

describe('Імпорт та експорт JSON-бази', () => {
  it('parseImportedDatabase приймає серіалізовану початкову базу', () => {
    const db = cloneDefaultDb();
    const parsed = parseImportedDatabase(JSON.stringify(db));
    expect(parsed.scenarios).toHaveLength(3);
    expect(parsed.sources).toEqual(db.sources);
    expect(validateDatabaseDocument(parsed)).toEqual([]);
  });

  it('parseImportedDatabase відхиляє не-JSON, неправильну структуру та семантичні помилки', () => {
    expect(() => parseImportedDatabase('not json')).toThrow(
      'коректним JSON',
    );
    expect(() => parseImportedDatabase('[]')).toThrow('обʼєктом');
    expect(() => parseImportedDatabase('{}')).toThrow('Некоректна структура');

    const db = cloneDefaultDb();
    db.scenarios[0].nodes[0].choices[0].protocolUrl = 'ftp://bad';
    expect(() => parseImportedDatabase(JSON.stringify(db))).toThrow(
      'База даних містить помилки',
    );
  });

  it('parseImportedDatabase відновлює відсутні bestResults і schemaVersion', () => {
    const db = cloneDefaultDb();
    const raw = JSON.parse(JSON.stringify(db)) as Record<string, unknown>;
    delete raw.bestResults;
    delete raw.schemaVersion;
    const parsed = parseImportedDatabase(JSON.stringify(raw));
    expect(parsed.bestResults).toEqual({});
    expect(parsed.schemaVersion).toBe(5);
  });
});
