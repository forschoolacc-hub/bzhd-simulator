import { DEFAULT_DISCLAIMER } from '../data/defaultReference';
import type { Scenario, SimulationState } from '../types/simulator';
import {
  countOptimalChoices,
  getFinalScore,
  getVerdict,
  OUTCOME_LABELS,
} from './simulatorEngine';

export const DISCLAIMER_TEXT = DEFAULT_DISCLAIMER;

function formatDateTime(date: Date): string {
  try {
    return date.toLocaleString('uk-UA', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return date.toISOString();
  }
}

function formatDelta(delta: number): string {
  if (delta === 0) {
    return '0%';
  }
  return `${delta > 0 ? '+' : '−'}${Math.abs(delta)}%`;
}

export function buildReportText(
  scenario: Scenario,
  state: SimulationState,
  date: Date = new Date(),
  disclaimer: string = DISCLAIMER_TEXT,
): string {
  const score = getFinalScore(state);
  const verdict = getVerdict(score);
  const optimalCount = countOptimalChoices(state);
  const statusLabel =
    state.status === 'success' ? 'сценарій завершено' : 'критична поразка';

  const lines: string[] = [
    'БЖД-Симулятор — короткий звіт про проходження',
    `Сценарій: ${scenario.title}`,
    `Дата: ${formatDateTime(date)}`,
    `Результат: ${score}/100 — ${verdict.label} (${statusLabel})`,
    `Індекс безпеки: ${state.safety}%`,
    `Час симуляції: ${state.elapsedMin} хв`,
    `Правильних рішень: ${optimalCount} з ${state.history.length}`,
    '',
    'Хронологія рішень:',
  ];

  state.history.forEach((record) => {
    lines.push(
      `${record.stepNumber}. [${OUTCOME_LABELS[record.outcome]}] ${record.nodeTitle}`,
    );
    lines.push(`   Вибір: ${record.chosenText}`);
    lines.push(
      `   Безпека: ${formatDelta(record.appliedSafetyDelta)} (${record.safetyBefore}% → ${record.safetyAfter}%), +${record.timeCostMin} хв`,
    );
    lines.push(`   Пояснення: ${record.feedback}`);
    lines.push(`   Протокол: ${record.protocolRef}`);
    lines.push(`   Джерело: ${record.protocolUrl}`);
    if (record.outcome !== 'optimal') {
      lines.push(`   Правильний алгоритм: ${record.correctChoiceText}`);
    }
  });

  if (state.status !== 'success') {
    lines.push('', `Що призвело до загрози життю: ${scenario.failureExplanation}`);
  }

  lines.push('', `Дисклеймер: ${disclaimer}`);

  return lines.join('\n');
}
