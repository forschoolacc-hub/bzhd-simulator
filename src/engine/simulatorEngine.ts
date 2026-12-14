import type {
  ChoiceOutcome,
  DecisionRecord,
  Scenario,
  ScenarioChoice,
  ScenarioNode,
  SimulationState,
  Verdict,
} from '../types/simulator';

export const END_SUCCESS = 'END_SUCCESS';
export const END_FAIL = 'END_FAIL';

export const MAX_SAFETY = 100;
export const MIN_SAFETY = 0;

export const OUTCOME_LABELS: Record<ChoiceOutcome, string> = {
  optimal: 'Правильна дія',
  suboptimal: 'Неоптимально',
  critical_error: 'Критична помилка',
};

export function clampSafety(value: number): number {
  return Math.max(MIN_SAFETY, Math.min(MAX_SAFETY, value));
}

export function findNode(scenario: Scenario, nodeId: string): ScenarioNode {
  const node = scenario.nodes.find((candidate) => candidate.id === nodeId);
  if (!node) {
    throw new Error(
      `Сценарій "${scenario.id}": вузол "${nodeId}" не знайдено.`,
    );
  }
  return node;
}

export function getOptimalChoice(node: ScenarioNode): ScenarioChoice {
  const optimalChoices = node.choices.filter(
    (choice) => choice.outcome === 'optimal',
  );
  if (optimalChoices.length !== 1) {
    throw new Error(
      `Крок "${node.id}": очікується рівно один optimal-варіант, знайдено ${optimalChoices.length}.`,
    );
  }
  return optimalChoices[0];
}

export function createInitialState(scenario: Scenario): SimulationState {
  const startNode = findNode(scenario, scenario.startNodeId);

  return {
    scenarioId: scenario.id,
    currentNodeId: startNode.id,
    safety: MAX_SAFETY,
    elapsedMin: 0,
    history: [],
    status: 'in_progress',
    endReason: null,
    currentStep: startNode.stepNumber,
    totalSteps: scenario.nodes.length,
  };
}

/**
 * Чиста функція: застосовує вибір гравця до стану симуляції.
 * Не мутує вхідний state і повертає новий об'єкт стану.
 */
export function applyChoice(
  state: SimulationState,
  scenario: Scenario,
  choiceId: string,
): SimulationState {
  if (state.status !== 'in_progress' || state.currentNodeId === null) {
    return state;
  }

  const node = findNode(scenario, state.currentNodeId);
  const choice = node.choices.find((candidate) => candidate.id === choiceId);
  if (!choice) {
    throw new Error(
      `Сценарій "${scenario.id}", крок "${node.id}": варіант "${choiceId}" не знайдено.`,
    );
  }

  const safetyBefore = state.safety;
  const safetyAfter = clampSafety(safetyBefore + choice.safetyDelta);
  const elapsedMin = state.elapsedMin + Math.max(0, choice.timeCostMin);
  const optimalChoice = getOptimalChoice(node);

  const record: DecisionRecord = {
    nodeId: node.id,
    stepNumber: node.stepNumber,
    nodeTitle: node.title,
    environmentCue: node.environmentCue,
    situation: node.situation,
    chosenChoiceId: choice.id,
    chosenText: choice.text,
    outcome: choice.outcome,
    safetyBefore,
    safetyAfter,
    appliedSafetyDelta: safetyAfter - safetyBefore,
    timeCostMin: Math.max(0, choice.timeCostMin),
    elapsedAfterMin: elapsedMin,
    feedback: choice.feedback,
    protocolRef: choice.protocolRef,
    protocolUrl: choice.protocolUrl,
    correctChoiceText: optimalChoice.text,
  };

  const baseState: SimulationState = {
    ...state,
    safety: safetyAfter,
    elapsedMin,
    history: [...state.history, record],
  };

  // Досягнення 0% безпеки — дострокове завершення з критичним результатом.
  if (safetyAfter <= MIN_SAFETY) {
    return {
      ...baseState,
      currentNodeId: null,
      status: 'failed',
      endReason: 'safety_depleted',
      currentStep: node.stepNumber,
    };
  }

  if (choice.nextNodeId === END_SUCCESS) {
    return {
      ...baseState,
      currentNodeId: null,
      status: 'success',
      endReason: 'completed',
      currentStep: node.stepNumber,
    };
  }

  if (choice.nextNodeId === END_FAIL) {
    return {
      ...baseState,
      currentNodeId: null,
      status: 'failed',
      endReason: 'explicit_fail',
      currentStep: node.stepNumber,
    };
  }

  const nextNode = findNode(scenario, choice.nextNodeId);

  return {
    ...baseState,
    currentNodeId: nextNode.id,
    status: 'in_progress',
    endReason: null,
    currentStep: nextNode.stepNumber,
  };
}

export function getFinalScore(state: SimulationState): number {
  if (state.status !== 'success') {
    return 0;
  }
  return Math.round(clampSafety(state.safety));
}

export function getVerdict(score: number): Verdict {
  if (score >= 80) {
    return {
      label: 'Готовий до дій',
      description:
        'Ви впевнено дієте за базовими протоколами. Окремі неточності не становлять критичної загрози.',
    };
  }
  if (score >= 50) {
    return {
      label: 'Потребує повторення',
      description:
        'Базові дії засвоєні, але є помилки, які варто виправити перед реальною ситуацією.',
    };
  }
  return {
    label: 'Високий ризик помилки',
    description:
      'Критичні помилки суттєво знизили безпеку. Перегляньте розбір і пройдіть сценарій ще раз.',
  };
}

export function countOptimalChoices(state: SimulationState): number {
  return state.history.filter((record) => record.outcome === 'optimal').length;
}
