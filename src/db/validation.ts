import { DEFAULT_DISCLAIMER, defaultReferenceMaterials } from '../data/defaultReference';
import { END_FAIL, END_SUCCESS } from '../engine/simulatorEngine';
import type {
  BestResult,
  CertificateRecord,
  CertificateRecords,
  ChoiceOutcome,
  DatabaseDocument,
  ReferenceMaterial,
  Scenario,
  ScenarioCategory,
  ScenarioChoice,
  ScenarioDifficulty,
  ScenarioNode,
  SourceItem,
} from '../types/simulator';

export const CURRENT_SCHEMA_VERSION = 5;

const TERMINAL_IDS = new Set<string>([END_SUCCESS, END_FAIL]);
const OUTCOMES = new Set<ChoiceOutcome>([
  'optimal',
  'suboptimal',
  'critical_error',
]);
const DIFFICULTIES = new Set<ScenarioDifficulty>([
  'Базовий',
  'Середній',
  'Високий',
]);
const CATEGORIES = new Set<ScenarioCategory>([
  'chemical',
  'radiation',
  'march',
]);

export function isValidHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

export function validateScenario(scenario: Scenario): string[] {
  const errors: string[] = [];
  const name = scenario.shortTitle?.trim() || scenario.id || 'Без назви';
  const prefix = `Сценарій «${name}»`;

  if (!isNonEmptyString(scenario.id)) {
    errors.push(`${prefix}: не вказано id сценарію.`);
  }
  for (const [label, value] of [
    ['назву', scenario.title],
    ['коротку назву', scenario.shortTitle],
    ['опис', scenario.description],
    ['навчальну мету', scenario.goal],
    ['пояснення критичної поразки', scenario.failureExplanation],
    ['орієнтовний час', scenario.estimatedMinutes],
  ] as const) {
    if (!isNonEmptyString(value)) {
      errors.push(`${prefix}: заповніть поле «${label}».`);
    }
  }
  if (!DIFFICULTIES.has(scenario.difficulty)) {
    errors.push(`${prefix}: некоректна складність.`);
  }
  if (!CATEGORIES.has(scenario.category)) {
    errors.push(`${prefix}: некоректна категорія.`);
  }
  if (!Array.isArray(scenario.nodes) || scenario.nodes.length === 0) {
    errors.push(`${prefix}: потрібен хоча б один крок.`);
    return errors;
  }

  const nodeIds = scenario.nodes.map((node) => node.id);
  const uniqueNodeIds = new Set(nodeIds);
  if (uniqueNodeIds.size !== nodeIds.length) {
    errors.push(`${prefix}: id кроків не мають повторюватися.`);
  }
  if (!uniqueNodeIds.has(scenario.startNodeId)) {
    errors.push(`${prefix}: стартовий крок не знайдено серед кроків.`);
  }

  scenario.nodes.forEach((node, index) => {
    const nodePrefix = `${prefix}, крок ${index + 1}`;
    if (!isNonEmptyString(node.id)) {
      errors.push(`${nodePrefix}: не вказано id кроку.`);
    }
    if (node.stepNumber !== index + 1) {
      errors.push(
        `${nodePrefix}: нумерація кроків має бути послідовною (очікується ${index + 1}).`,
      );
    }
    if (!isNonEmptyString(node.title)) {
      errors.push(`${nodePrefix}: заповніть назву кроку.`);
    }
    if (!isNonEmptyString(node.environmentCue)) {
      errors.push(`${nodePrefix}: заповніть тег обстановки.`);
    }
    if (!isNonEmptyString(node.situation)) {
      errors.push(`${nodePrefix}: заповніть опис ситуації.`);
    }

    if (!Array.isArray(node.choices) || node.choices.length === 0) {
      errors.push(`${nodePrefix}: потрібен хоча б один варіант вибору.`);
      return;
    }

    const choiceIds = node.choices.map((choice) => choice.id);
    if (new Set(choiceIds).size !== choiceIds.length) {
      errors.push(`${nodePrefix}: id варіантів не мають повторюватися.`);
    }

    const optimalCount = node.choices.filter(
      (choice) => choice.outcome === 'optimal',
    ).length;
    if (optimalCount !== 1) {
      errors.push(
        `${nodePrefix}: має бути рівно один правильний варіант (optimal), зараз — ${optimalCount}.`,
      );
    }

    node.choices.forEach((choice, choiceIndex) => {
      const choicePrefix = `${nodePrefix}, варіант ${choiceIndex + 1}`;
      if (!isNonEmptyString(choice.id)) {
        errors.push(`${choicePrefix}: не вказано id варіанту.`);
      }
      if (!isNonEmptyString(choice.text)) {
        errors.push(`${choicePrefix}: заповніть текст варіанту.`);
      }
      if (!OUTCOMES.has(choice.outcome)) {
        errors.push(`${choicePrefix}: некоректний тип результату.`);
      }
      if (!isNonEmptyString(choice.feedback)) {
        errors.push(`${choicePrefix}: заповніть пояснення «Чому так?».`);
      }
      if (!isNonEmptyString(choice.protocolRef)) {
        errors.push(`${choicePrefix}: заповніть посилання на протокол.`);
      }
      if (!isNonEmptyString(choice.protocolUrl)) {
        errors.push(`${choicePrefix}: вкажіть URL протоколу.`);
      } else if (!isValidHttpUrl(choice.protocolUrl)) {
        errors.push(
          `${choicePrefix}: URL протоколу має починатися з http:// або https://.`,
        );
      }
      if (!isFiniteNumber(choice.safetyDelta)) {
        errors.push(`${choicePrefix}: зміна безпеки має бути числом.`);
      } else if (choice.safetyDelta > 0) {
        errors.push(
          `${choicePrefix}: зміна безпеки не може бути додатною (максимум 0).`,
        );
      }
      if (choice.outcome === 'optimal' && choice.safetyDelta !== 0) {
        errors.push(
          `${choicePrefix}: правильний варіант повинен мати зміну безпеки 0.`,
        );
      }
      if (!isFiniteNumber(choice.timeCostMin) || choice.timeCostMin < 0) {
        errors.push(`${choicePrefix}: витрачений час має бути невід'ємним числом.`);
      }
      if (!isNonEmptyString(choice.nextNodeId)) {
        errors.push(`${choicePrefix}: вкажіть наступний крок.`);
      } else if (
        !TERMINAL_IDS.has(choice.nextNodeId) &&
        !uniqueNodeIds.has(choice.nextNodeId)
      ) {
        errors.push(
          `${choicePrefix}: наступний крок «${choice.nextNodeId}» не існує.`,
        );
      } else if (choice.nextNodeId === node.id) {
        errors.push(`${choicePrefix}: перехід на той самий крок заборонено.`);
      }
      if (choice.outcome === 'optimal' && choice.nextNodeId === END_FAIL) {
        errors.push(
          `${choicePrefix}: правильний варіант не може вести до END_FAIL.`,
        );
      }
    });
  });

  // Перевірка досяжності кроків і наявності шляху до успішного завершення.
  if (uniqueNodeIds.has(scenario.startNodeId)) {
    const nodeMap = new Map(scenario.nodes.map((node) => [node.id, node]));
    const reachable = new Set<string>();
    const queue = [scenario.startNodeId];
    let canReachSuccess = false;

    while (queue.length > 0) {
      const currentId = queue.shift()!;
      if (reachable.has(currentId)) {
        continue;
      }
      reachable.add(currentId);
      const currentNode = nodeMap.get(currentId);
      if (!currentNode) {
        continue;
      }
      for (const choice of currentNode.choices) {
        if (choice.nextNodeId === END_SUCCESS) {
          canReachSuccess = true;
        } else if (
          choice.nextNodeId !== END_FAIL &&
          nodeMap.has(choice.nextNodeId) &&
          !reachable.has(choice.nextNodeId)
        ) {
          queue.push(choice.nextNodeId);
        }
      }
    }

    if (!canReachSuccess) {
      errors.push(
        `${prefix}: зі стартового кроку немає шляху до успішного завершення (END_SUCCESS).`,
      );
    }
    scenario.nodes.forEach((node, index) => {
      if (node.id && !reachable.has(node.id)) {
        errors.push(
          `${prefix}: крок ${index + 1} («${node.title || node.id}») недосяжний зі стартового кроку.`,
        );
      }
    });
  }

  return errors;
}

export function validateSource(source: SourceItem): string[] {
  const errors: string[] = [];
  const name = source.name?.trim() || source.id || 'Без назви';
  const prefix = `Джерело «${name}»`;

  if (!isNonEmptyString(source.id)) {
    errors.push(`${prefix}: не вказано id джерела.`);
  }
  if (!isNonEmptyString(source.name)) {
    errors.push(`${prefix}: заповніть назву.`);
  }
  if (!isNonEmptyString(source.url)) {
    errors.push(`${prefix}: вкажіть URL.`);
  } else if (!isValidHttpUrl(source.url)) {
    errors.push(`${prefix}: URL має починатися з http:// або https://.`);
  }
  if (!isNonEmptyString(source.description)) {
    errors.push(`${prefix}: заповніть опис.`);
  }
  if (
    isNonEmptyString(source.secondaryUrl) &&
    !isValidHttpUrl(source.secondaryUrl)
  ) {
    errors.push(
      `${prefix}: додатковий URL має починатися з http:// або https://.`,
    );
  }
  return errors;
}

export function validateReferenceMaterial(material: ReferenceMaterial): string[] {
  const errors: string[] = [];
  const name = material.title?.trim() || material.id || 'Без назви';
  const prefix = `Довідковий матеріал «${name}»`;

  if (!isNonEmptyString(material.id)) {
    errors.push(`${prefix}: не вказано id.`);
  }
  for (const [label, value] of [
    ['заголовок', material.title],
    ['категорію', material.category],
    ['короткий опис', material.summary],
    ['текст', material.content],
  ] as const) {
    if (!isNonEmptyString(value)) {
      errors.push(`${prefix}: заповніть поле «${label}».`);
    }
  }
  if (
    isNonEmptyString(material.sourceUrl) &&
    !isValidHttpUrl(material.sourceUrl)
  ) {
    errors.push(
      `${prefix}: URL джерела має починатися з http:// або https://.`,
    );
  }
  return errors;
}

export function validateDatabaseDocument(doc: DatabaseDocument): string[] {
  const errors: string[] = [];

  if (!isNonEmptyString(doc.disclaimer)) {
    errors.push('Текст дисклеймера не може бути порожнім.');
  }

  if (typeof doc.disclaimer !== 'string') {
    errors.push('Поле disclaimer має бути рядком.');
  }

  if (!Array.isArray(doc.scenarios) || doc.scenarios.length === 0) {
    errors.push('У базі має бути хоча б один сценарій.');
  } else {
    const ids = doc.scenarios.map((scenario) => scenario.id);
    if (new Set(ids).size !== ids.length) {
      errors.push('id сценаріїв не мають повторюватися.');
    }
    for (const scenario of doc.scenarios) {
      if (!isNonEmptyString(scenario.id)) {
        errors.push('Один зі сценаріїв не має id.');
      }
      errors.push(...validateScenario(scenario));
    }
  }

  if (!Array.isArray(doc.sources)) {
    errors.push('Поле sources має бути масивом джерел.');
  } else {
    const ids = doc.sources.map((source) => source.id);
    if (new Set(ids).size !== ids.length) {
      errors.push('id джерел не мають повторюватися.');
    }
    for (const source of doc.sources) {
      if (!isNonEmptyString(source.id)) {
        errors.push('Одне з джерел не має id.');
      }
      errors.push(...validateSource(source));
    }
  }

  if (!Array.isArray(doc.referenceMaterials)) {
    errors.push('Поле referenceMaterials має бути масивом довідкових матеріалів.');
  } else {
    const ids = doc.referenceMaterials.map((material) => material.id);
    if (new Set(ids).size !== ids.length) {
      errors.push('id довідкових матеріалів не мають повторюватися.');
    }
    for (const material of doc.referenceMaterials) {
      if (!isNonEmptyString(material.id)) {
        errors.push('Один із довідкових матеріалів не має id.');
      }
      errors.push(...validateReferenceMaterial(material));
    }
  }

  if (
    typeof doc.bestResults !== 'object' ||
    doc.bestResults === null ||
    Array.isArray(doc.bestResults)
  ) {
    errors.push('Поле bestResults має бути обʼєктом результатів.');
  } else {
    for (const [scenarioId, result] of Object.entries(doc.bestResults)) {
      if (
        typeof result !== 'object' ||
        result === null ||
        !isFiniteNumber(result.bestScore) ||
        result.bestScore < 0 ||
        result.bestScore > 100 ||
        !isFiniteNumber(result.attempts) ||
        result.attempts < 0 ||
        typeof result.passed !== 'boolean' ||
        typeof result.lastPlayedAt !== 'string'
      ) {
        errors.push(`Некоректний запис результату для сценарію «${scenarioId}».`);
      }
    }
  }

  if (!isRecord(doc.certificates)) {
    errors.push('Поле certificates має бути обʼєктом сертифікатів.');
  } else {
    for (const [scenarioId, record] of Object.entries(doc.certificates)) {
      const prefix = `Сертифікат «${scenarioId}»`;
      if (!isRecord(record)) {
        errors.push(`${prefix}: запис має бути обʼєктом.`);
        continue;
      }
      const candidate = record as unknown as CertificateRecord;
      if (!isNonEmptyString(candidate.scenarioId)) {
        errors.push(`${prefix}: не вказано scenarioId.`);
      }
      if (!isNonEmptyString(candidate.scenarioTitle)) {
        errors.push(`${prefix}: не вказано назву сценарію.`);
      }
      if (!isNonEmptyString(candidate.holderName)) {
        errors.push(`${prefix}: не вказано імʼя власника.`);
      }
      if (!isNonEmptyString(candidate.verdictLabel)) {
        errors.push(`${prefix}: не вказано оцінку.`);
      }
      if (typeof candidate.issuedAt !== 'string' || !candidate.issuedAt) {
        errors.push(`${prefix}: не вказано дату видачі.`);
      }
      if (!isFiniteNumber(candidate.score) || candidate.score < 0 || candidate.score > 100) {
        errors.push(`${prefix}: результат має бути від 0 до 100.`);
      }
      for (const field of ['elapsedMin', 'stepsCompleted', 'totalSteps', 'optimalCount'] as const) {
        if (!isFiniteNumber(candidate[field]) || candidate[field] < 0) {
          errors.push(`${prefix}: поле ${field} має бути невідʼємним числом.`);
        }
      }
      if (
        !isFiniteNumber(candidate.nameChangesUsed) ||
        !isFiniteNumber(candidate.nameChangeLimit) ||
        candidate.nameChangeLimit < 1 ||
        candidate.nameChangesUsed < 1 ||
        candidate.nameChangesUsed > candidate.nameChangeLimit
      ) {
        errors.push(`${prefix}: некоректна кількість змін імені.`);
      }
    }
  }

  return errors;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function validateChoiceShape(raw: unknown, path: string, errors: string[]): void {
  if (!isRecord(raw)) {
    errors.push(`${path}: варіант має бути обʼєктом.`);
    return;
  }
  for (const field of [
    'id',
    'text',
    'outcome',
    'feedback',
    'protocolRef',
    'protocolUrl',
    'nextNodeId',
  ] as const) {
    if (typeof raw[field] !== 'string') {
      errors.push(`${path}: поле ${field} має бути рядком.`);
    }
  }
  for (const field of ['safetyDelta', 'timeCostMin'] as const) {
    if (typeof raw[field] !== 'number' || !Number.isFinite(raw[field])) {
      errors.push(`${path}: поле ${field} має бути числом.`);
    }
  }
}

function validateNodeShape(raw: unknown, path: string, errors: string[]): void {
  if (!isRecord(raw)) {
    errors.push(`${path}: крок має бути обʼєктом.`);
    return;
  }
  for (const field of ['id', 'title', 'environmentCue', 'situation'] as const) {
    if (typeof raw[field] !== 'string') {
      errors.push(`${path}: поле ${field} має бути рядком.`);
    }
  }
  if (typeof raw.stepNumber !== 'number') {
    errors.push(`${path}: поле stepNumber має бути числом.`);
  }
  if (!Array.isArray(raw.choices)) {
    errors.push(`${path}: поле choices має бути масивом.`);
    return;
  }
  raw.choices.forEach((choice, index) =>
    validateChoiceShape(choice, `${path}, варіант ${index + 1}`, errors),
  );
}

function validateScenarioShape(
  raw: unknown,
  path: string,
  errors: string[],
): void {
  if (!isRecord(raw)) {
    errors.push(`${path}: сценарій має бути обʼєктом.`);
    return;
  }
  for (const field of [
    'id',
    'category',
    'title',
    'shortTitle',
    'description',
    'goal',
    'difficulty',
    'estimatedMinutes',
    'startNodeId',
    'failureExplanation',
  ] as const) {
    if (typeof raw[field] !== 'string') {
      errors.push(`${path}: поле ${field} має бути рядком.`);
    }
  }
  if (!Array.isArray(raw.nodes)) {
    errors.push(`${path}: поле nodes має бути масивом.`);
    return;
  }
  raw.nodes.forEach((node, index) =>
    validateNodeShape(node, `${path}, крок ${index + 1}`, errors),
  );
}

function validateSourceShape(
  raw: unknown,
  path: string,
  errors: string[],
): void {
  if (!isRecord(raw)) {
    errors.push(`${path}: джерело має бути обʼєктом.`);
    return;
  }
  for (const field of ['id', 'name', 'url', 'description'] as const) {
    if (typeof raw[field] !== 'string') {
      errors.push(`${path}: поле ${field} має бути рядком.`);
    }
  }
  for (const field of ['urlLabel', 'secondaryUrl', 'secondaryUrlLabel'] as const) {
    if (raw[field] !== undefined && typeof raw[field] !== 'string') {
      errors.push(`${path}: поле ${field} має бути рядком.`);
    }
  }
}

function validateReferenceShape(
  raw: unknown,
  path: string,
  errors: string[],
): void {
  if (!isRecord(raw)) {
    errors.push(`${path}: довідковий матеріал має бути обʼєктом.`);
    return;
  }
  for (const field of ['id', 'title', 'category', 'summary', 'content'] as const) {
    if (typeof raw[field] !== 'string') {
      errors.push(`${path}: поле ${field} має бути рядком.`);
    }
  }
  for (const field of ['sourceLabel', 'sourceUrl'] as const) {
    if (raw[field] !== undefined && typeof raw[field] !== 'string') {
      errors.push(`${path}: поле ${field} має бути рядком.`);
    }
  }
}

function validateCertificateShape(
  raw: unknown,
  path: string,
  errors: string[],
): void {
  if (!isRecord(raw)) {
    errors.push(`${path}: сертифікат має бути обʼєктом.`);
    return;
  }
  for (const field of [
    'scenarioId',
    'scenarioTitle',
    'holderName',
    'issuedAt',
    'verdictLabel',
  ] as const) {
    if (typeof raw[field] !== 'string') {
      errors.push(`${path}: поле ${field} має бути рядком.`);
    }
  }
  for (const field of [
    'score',
    'elapsedMin',
    'stepsCompleted',
    'totalSteps',
    'optimalCount',
    'nameChangesUsed',
    'nameChangeLimit',
  ] as const) {
    if (typeof raw[field] !== 'number' || !Number.isFinite(raw[field])) {
      errors.push(`${path}: поле ${field} має бути числом.`);
    }
  }
}

function validateBestResultShape(
  raw: unknown,
  path: string,
  errors: string[],
): void {
  if (!isRecord(raw)) {
    errors.push(`${path}: результат має бути обʼєктом.`);
    return;
  }
  if (typeof raw.bestScore !== 'number' || !Number.isFinite(raw.bestScore)) {
    errors.push(`${path}: bestScore має бути числом.`);
  }
  if (typeof raw.attempts !== 'number' || !Number.isFinite(raw.attempts)) {
    errors.push(`${path}: attempts має бути числом.`);
  }
  if (typeof raw.passed !== 'boolean') {
    errors.push(`${path}: passed має бути булевим значенням.`);
  }
  if (typeof raw.lastPlayedAt !== 'string') {
    errors.push(`${path}: lastPlayedAt має бути рядком.`);
  }
}

/**
 * Розбирає та перевіряє JSON бази даних (імпорт файлу або читання зі сховища).
 * Кидає Error зі зрозумілим описом, якщо дані некоректні.
 */
export function parseImportedDatabase(raw: string): DatabaseDocument {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('Файл не є коректним JSON.');
  }

  if (!isRecord(parsed)) {
    throw new Error('Корінь бази даних має бути обʼєктом.');
  }

  const shapeErrors: string[] = [];
  if (!Array.isArray(parsed.scenarios)) {
    shapeErrors.push('Поле scenarios має бути масивом.');
  } else {
    parsed.scenarios.forEach((scenario, index) =>
      validateScenarioShape(scenario, `Сценарій ${index + 1}`, shapeErrors),
    );
  }
  if (!Array.isArray(parsed.sources)) {
    shapeErrors.push('Поле sources має бути масивом.');
  } else {
    parsed.sources.forEach((source, index) =>
      validateSourceShape(source, `Джерело ${index + 1}`, shapeErrors),
    );
  }
  if (parsed.referenceMaterials !== undefined) {
    if (!Array.isArray(parsed.referenceMaterials)) {
      shapeErrors.push('Поле referenceMaterials має бути масивом.');
    } else {
      parsed.referenceMaterials.forEach((material, index) =>
        validateReferenceShape(
          material,
          `Довідковий матеріал ${index + 1}`,
          shapeErrors,
        ),
      );
    }
  }
  if (parsed.disclaimer !== undefined && typeof parsed.disclaimer !== 'string') {
    shapeErrors.push('Поле disclaimer має бути рядком.');
  }
  if (parsed.certificates !== undefined) {
    if (!isRecord(parsed.certificates)) {
      shapeErrors.push('Поле certificates має бути обʼєктом.');
    } else {
      for (const [scenarioId, record] of Object.entries(parsed.certificates)) {
        validateCertificateShape(
          record,
          `Сертифікат «${scenarioId}»`,
          shapeErrors,
        );
      }
    }
  }
  if (parsed.bestResults !== undefined) {
    if (!isRecord(parsed.bestResults)) {
      shapeErrors.push('Поле bestResults має бути обʼєктом.');
    } else {
      for (const [scenarioId, result] of Object.entries(parsed.bestResults)) {
        validateBestResultShape(
          result,
          `Результат «${scenarioId}»`,
          shapeErrors,
        );
      }
    }
  }

  if (shapeErrors.length > 0) {
    throw new Error(
      `Некоректна структура бази даних: ${shapeErrors.slice(0, 5).join(' ')}`,
    );
  }

  const normalized: DatabaseDocument = {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    updatedAt:
      typeof parsed.updatedAt === 'string'
        ? parsed.updatedAt
        : new Date().toISOString(),
    scenarios: parsed.scenarios as Scenario[],
    sources: parsed.sources as SourceItem[],
    referenceMaterials:
      (parsed.referenceMaterials as ReferenceMaterial[] | undefined) ??
      structuredClone(defaultReferenceMaterials),
    disclaimer:
      typeof parsed.disclaimer === 'string'
        ? parsed.disclaimer
        : DEFAULT_DISCLAIMER,
    bestResults:
      (parsed.bestResults as Record<string, BestResult> | undefined) ?? {},
    certificates:
      (parsed.certificates as CertificateRecords | undefined) ?? {},
  };

  const semanticErrors = validateDatabaseDocument(normalized);
  if (semanticErrors.length > 0) {
    throw new Error(
      `База даних містить помилки: ${semanticErrors.slice(0, 6).join(' ')}${
        semanticErrors.length > 6
          ? ` …та ще ${semanticErrors.length - 6}`
          : ''
      }`,
    );
  }

  return normalized;
}

export type { ReferenceMaterial, ScenarioChoice, ScenarioNode };
