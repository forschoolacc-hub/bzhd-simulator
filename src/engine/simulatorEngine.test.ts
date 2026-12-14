import { describe, expect, it } from 'vitest';
import { scenarios } from '../data/scenarios';
import type { ChoiceOutcome, Scenario, SimulationState } from '../types/simulator';
import {
  applyChoice,
  clampSafety,
  countOptimalChoices,
  createInitialState,
  END_FAIL,
  END_SUCCESS,
  findNode,
  getFinalScore,
  getOptimalChoice,
  getVerdict,
  MAX_SAFETY,
  OUTCOME_LABELS,
} from './simulatorEngine';

const TERMINAL_IDS = new Set<string>([END_SUCCESS, END_FAIL]);

type ChoicePicker = (
  nodeId: string,
  stepNumber: number,
) => { outcome: ChoiceOutcome } | { choiceId: string };

function playWithOutcomes(
  scenario: Scenario,
  pick: ChoicePicker,
): SimulationState {
  let state = createInitialState(scenario);
  let guard = 0;

  while (state.status === 'in_progress' && state.currentNodeId !== null) {
    guard += 1;
    if (guard > 100) {
      throw new Error(`Сценарій "${scenario.id}" зациклився.`);
    }
    const node = findNode(scenario, state.currentNodeId);
    const requested = pick(node.id, node.stepNumber);
    const choice =
      'choiceId' in requested
        ? node.choices.find((candidate) => candidate.id === requested.choiceId)
        : node.choices.find(
            (candidate) => candidate.outcome === requested.outcome,
          );

    if (!choice) {
      throw new Error(
        `Сценарій "${scenario.id}", крок "${node.id}": не знайдено варіант "${JSON.stringify(requested)}".`,
      );
    }
    state = applyChoice(state, scenario, choice.id);
  }

  return state;
}

function playAllOptimal(scenario: Scenario): SimulationState {
  return playWithOutcomes(scenario, () => ({ outcome: 'optimal' }));
}

function findPathToFailure(scenario: Scenario): SimulationState | null {
  const stack: SimulationState[] = [createInitialState(scenario)];
  const visited = new Set<string>();

  while (stack.length > 0) {
    const state = stack.pop()!;
    if (state.status === 'failed') {
      return state;
    }
    if (state.status !== 'in_progress' || state.currentNodeId === null) {
      continue;
    }
    const node = findNode(scenario, state.currentNodeId);
    for (const choice of node.choices) {
      const next = applyChoice(state, scenario, choice.id);
      if (next.status === 'failed') {
        return next;
      }
      const key = `${String(next.currentNodeId)}|${next.safety}|${next.history.length}`;
      if (!visited.has(key)) {
        visited.add(key);
        stack.push(next);
      }
    }
  }
  return null;
}

describe('Цілісність графа сценаріїв', () => {
  it('містить рівно 3 сценарії з унікальними id', () => {
    expect(scenarios).toHaveLength(3);
    expect(new Set(scenarios.map((s) => s.id)).size).toBe(3);
    expect(new Set(scenarios.map((s) => s.category)).size).toBe(3);
  });

  it.each(scenarios.map((scenario) => [scenario.id, scenario] as const))(
    'сценарій "%s" має коректну структуру кроків і варіантів',
    (_id, scenario) => {
      expect(scenario.nodes.length).toBeGreaterThanOrEqual(22);
      expect(scenario.nodes.length).toBeLessThanOrEqual(25);
      expect(scenario.title.trim().length).toBeGreaterThan(5);
      expect(scenario.goal.trim().length).toBeGreaterThan(10);
      expect(scenario.estimatedMinutes).toMatch(/^\d+–\d+ хв$/);
      expect(scenario.failureExplanation.trim().length).toBeGreaterThan(20);

      const nodeIds = scenario.nodes.map((node) => node.id);
      expect(new Set(nodeIds).size).toBe(nodeIds.length);
      expect(nodeIds).toContain(scenario.startNodeId);

      const startNode = findNode(scenario, scenario.startNodeId);
      expect(startNode.stepNumber).toBe(1);

      scenario.nodes.forEach((node, index) => {
        expect(node.stepNumber).toBe(index + 1);
        expect(node.title.trim().length).toBeGreaterThan(3);
        expect(node.situation.trim().length).toBeGreaterThan(30);
        expect(node.environmentCue.trim().length).toBeGreaterThan(3);
        expect(node.choices.length).toBeGreaterThanOrEqual(3);
        expect(node.choices.length).toBeLessThanOrEqual(4);

        const choiceIds = node.choices.map((choice) => choice.id);
        expect(new Set(choiceIds).size).toBe(choiceIds.length);

        expect(
          node.choices.filter((choice) => choice.outcome === 'optimal'),
        ).toHaveLength(1);

        for (const choice of node.choices) {
          expect(choice.text.trim().length).toBeGreaterThan(10);
          expect(choice.feedback.trim().length).toBeGreaterThan(20);
          expect(choice.protocolRef.trim().length).toBeGreaterThan(5);
          expect(choice.protocolUrl).toMatch(/^https:\/\//);
          expect(Number.isFinite(choice.safetyDelta)).toBe(true);
          expect(choice.safetyDelta).toBeLessThanOrEqual(0);
          expect(Number.isFinite(choice.timeCostMin)).toBe(true);
          expect(choice.timeCostMin).toBeGreaterThan(0);

          // Жоден nextNodeId не веде в неіснуючий вузол.
          const isValidTarget =
            TERMINAL_IDS.has(choice.nextNodeId) ||
            nodeIds.includes(choice.nextNodeId);
          expect(
            isValidTarget,
            `Крок "${node.id}", варіант "${choice.id}": битий nextNodeId "${choice.nextNodeId}"`,
          ).toBe(true);

          // Немає самопосилань.
          expect(choice.nextNodeId).not.toBe(node.id);
        }

        // Усі нетермінальні переходи ведуть на наступний крок.
        for (const choice of node.choices) {
          if (!TERMINAL_IDS.has(choice.nextNodeId)) {
            const nextNode = findNode(scenario, choice.nextNodeId);
            expect(nextNode.stepNumber).toBe(node.stepNumber + 1);
          }
        }

        const optimal = getOptimalChoice(node);
        expect(optimal.safetyDelta).toBe(0);
        expect(optimal.nextNodeId).not.toBe(END_FAIL);

        const wrongChoices = node.choices.filter(
          (choice) => choice.outcome !== 'optimal',
        );
        for (const wrong of wrongChoices) {
          expect(wrong.safetyDelta).toBeLessThan(0);
          if (wrong.outcome === 'critical_error') {
            expect(wrong.safetyDelta).toBeLessThanOrEqual(-35);
          }
        }

        // Останній крок веде або до успіху, або до явної поразки.
        if (node.stepNumber === scenario.nodes.length) {
          for (const choice of node.choices) {
            expect([END_SUCCESS, END_FAIL]).toContain(choice.nextNodeId);
          }
        }
      });
    },
  );

  it('правильний варіант не завжди стоїть першим', () => {
    const allOptimalPositions: number[] = [];

    for (const scenario of scenarios) {
      const positions = scenario.nodes.map((node) =>
        node.choices.findIndex((choice) => choice.outcome === 'optimal'),
      );
      allOptimalPositions.push(...positions);
      expect(positions.some((position) => position !== 0)).toBe(true);
    }

    expect(new Set(allOptimalPositions)).toEqual(new Set([0, 1, 2, 3]));
  });
});

describe('Шлях до 100% результату', () => {
  it.each(scenarios.map((scenario) => [scenario.id, scenario] as const))(
    'сценарій "%s": усі оптимальні рішення дають 100 балів і успіх',
    (_id, scenario) => {
      const state = playAllOptimal(scenario);

      expect(state.status).toBe('success');
      expect(state.endReason).toBe('completed');
      expect(state.currentNodeId).toBeNull();
      expect(state.safety).toBe(MAX_SAFETY);
      expect(state.history).toHaveLength(scenario.nodes.length);
      expect(state.history.every((record) => record.outcome === 'optimal')).toBe(
        true,
      );
      expect(countOptimalChoices(state)).toBe(scenario.nodes.length);
      expect(getFinalScore(state)).toBe(100);
      expect(getVerdict(getFinalScore(state)).label).toBe('Готовий до дій');
      expect(state.elapsedMin).toBeGreaterThan(0);
      expect(state.elapsedMin).toBeLessThanOrEqual(60);
    },
  );
});

describe('Шлях до критичної поразки', () => {
  it.each(scenarios.map((scenario) => [scenario.id, scenario] as const))(
    'сценарій "%s": існує шлях, що завершується критичною поразкою з 0 балів',
    (_id, scenario) => {
      const failedState = findPathToFailure(scenario);

      expect(failedState).not.toBeNull();
      expect(failedState?.status).toBe('failed');
      expect(failedState?.currentNodeId).toBeNull();
      expect(getFinalScore(failedState!)).toBe(0);
      expect(getVerdict(getFinalScore(failedState!)).label).toBe(
        'Високий ризик помилки',
      );
    },
  );

  it('хлорний сценарій: спуск у підвал одразу знижує безпеку до 0% і завершує сценарій', () => {
    const scenario = scenarios.find((s) => s.id === 'chemical')!;
    let state = createInitialState(scenario);
    state = applyChoice(state, scenario, 'chem-1-chlorine');
    state = applyChoice(state, scenario, 'chem-2-basement');

    expect(state.status).toBe('failed');
    expect(state.endReason).toBe('safety_depleted');
    expect(state.safety).toBe(0);
    expect(state.currentNodeId).toBeNull();
    expect(state.history).toHaveLength(2);
    expect(state.history[1].outcome).toBe('critical_error');
    expect(state.history[1].appliedSafetyDelta).toBe(-100);
    expect(getFinalScore(state)).toBe(0);
  });

  it.each(scenarios.map((scenario) => [scenario.id, scenario] as const))(
    'сценарій "%s": критична помилка на останньому кроці завершує сценарій поразкою навіть за позитивної безпеки',
    (_id, scenario) => {
      const lastNode = scenario.nodes[scenario.nodes.length - 1];
      const fatalChoice = lastNode.choices.find(
        (choice) =>
          choice.outcome === 'critical_error' &&
          choice.nextNodeId === END_FAIL,
      );
      expect(fatalChoice).toBeDefined();

      const state = playWithOutcomes(scenario, (nodeId) =>
        nodeId === lastNode.id
          ? { choiceId: fatalChoice!.id }
          : { outcome: 'optimal' },
      );

      expect(state.status).toBe('failed');
      expect(state.endReason).toBe('explicit_fail');
      expect(state.safety).toBeGreaterThan(0);
      expect(getFinalScore(state)).toBe(0);
    },
  );
});

describe('Підрахунок балів і вердикти', () => {
  it('неоптимальний вибір знижує підсумковий бал, але сценарій можна завершити', () => {
    const scenario = scenarios.find((s) => s.id === 'chemical')!;
    const state = playWithOutcomes(scenario, (nodeId) =>
      nodeId === 'chem-2'
        ? { outcome: 'suboptimal' }
        : { outcome: 'optimal' },
    );

    expect(state.status).toBe('success');
    expect(state.safety).toBeLessThan(100);
    expect(state.safety).toBeGreaterThan(50);
    expect(getFinalScore(state)).toBe(state.safety);
    expect(state.history.some((record) => record.outcome === 'suboptimal')).toBe(
      true,
    );
  });

  it('після критичної помилки без миттєвої поразки сценарій триває з нижчою безпекою', () => {
    const scenario = scenarios.find((s) => s.id === 'radiation')!;
    let state = createInitialState(scenario);
    state = applyChoice(state, scenario, 'rad-1-home');

    expect(state.status).toBe('in_progress');
    expect(state.safety).toBe(50);
    expect(state.history).toHaveLength(1);
    expect(state.currentNodeId).toBe('rad-2');
    expect(state.currentStep).toBe(2);
  });

  it('getVerdict повертає правильний вердикт на межах 80 і 50 балів', () => {
    expect(getVerdict(100).label).toBe('Готовий до дій');
    expect(getVerdict(80).label).toBe('Готовий до дій');
    expect(getVerdict(79).label).toBe('Потребує повторення');
    expect(getVerdict(50).label).toBe('Потребує повторення');
    expect(getVerdict(49).label).toBe('Високий ризик помилки');
    expect(getVerdict(0).label).toBe('Високий ризик помилки');
  });

  it('clampSafety обмежує значення діапазоном 0–100', () => {
    expect(clampSafety(120)).toBe(100);
    expect(clampSafety(100)).toBe(100);
    expect(clampSafety(42)).toBe(42);
    expect(clampSafety(0)).toBe(0);
    expect(clampSafety(-40)).toBe(0);
  });

  it('наявні українські підписи для всіх outcome', () => {
    const outcomes: ChoiceOutcome[] = [
      'optimal',
      'suboptimal',
      'critical_error',
    ];
    expect(outcomes.map((outcome) => OUTCOME_LABELS[outcome])).toEqual([
      'Правильна дія',
      'Неоптимально',
      'Критична помилка',
    ]);
  });
});

describe('Неповторюваність формулювань', () => {
  const normalize = (value: string) =>
    value.replace(/\s+/g, ' ').trim().toLowerCase();

  it('усі тексти варіантів відповідей унікальні (немає дублікатів між питаннями)', () => {
    const seen = new Map<string, string>();
    const duplicates: string[] = [];
    for (const scenario of scenarios) {
      for (const node of scenario.nodes) {
        for (const choice of node.choices) {
          const key = normalize(choice.text);
          const location = `${scenario.id}/${node.id}/${choice.id}`;
          if (seen.has(key)) {
            duplicates.push(`${seen.get(key)} ↔ ${location}: ${choice.text}`);
          } else {
            seen.set(key, location);
          }
        }
      }
    }
    expect(duplicates).toEqual([]);
  });

  it('правильні відповіді не повторюються між питаннями', () => {
    const seen = new Map<string, string>();
    const duplicates: string[] = [];
    for (const scenario of scenarios) {
      for (const node of scenario.nodes) {
        const optimal = getOptimalChoice(node);
        const key = normalize(optimal.text);
        const location = `${scenario.id}/${node.id}`;
        if (seen.has(key)) {
          duplicates.push(`${seen.get(key)} ↔ ${location}: ${optimal.text}`);
        } else {
          seen.set(key, location);
        }
      }
    }
    expect(duplicates).toEqual([]);
  });

  it('у кожному сценарії правильна відповідь не завжди на першому місці', () => {
    for (const scenario of scenarios) {
      const positions = scenario.nodes.map((node) =>
        node.choices.findIndex((choice) => choice.outcome === 'optimal'),
      );
      expect(positions.some((position) => position !== 0)).toBe(true);
    }
  });
});

describe('Рушій: чистота та захисні перевірки', () => {
  it('applyChoice не мутує попередній стан і накопичує час та історію', () => {
    const scenario = scenarios.find((s) => s.id === 'chemical')!;
    const initial = createInitialState(scenario);
    const snapshot = structuredClone(initial);

    const afterFirst = applyChoice(initial, scenario, 'chem-1-chlorine');

    expect(initial).toEqual(snapshot);
    expect(afterFirst).not.toBe(initial);
    expect(afterFirst.history).toHaveLength(1);
    expect(afterFirst.elapsedMin).toBe(initial.elapsedMin + 1);
    expect(afterFirst.currentStep).toBe(2);
    expect(afterFirst.history[0]).toMatchObject({
      nodeId: 'chem-1',
      stepNumber: 1,
      outcome: 'optimal',
      safetyBefore: 100,
      safetyAfter: 100,
      appliedSafetyDelta: 0,
    });
    expect(afterFirst.history[0].correctChoiceText).toBe(
      getOptimalChoice(findNode(scenario, 'chem-1')).text,
    );
  });

  it('applyChoice ігнорує вибір, якщо сценарій уже завершено', () => {
    const scenario = scenarios.find((s) => s.id === 'chemical')!;
    let failed = createInitialState(scenario);
    failed = applyChoice(failed, scenario, 'chem-1-chlorine');
    failed = applyChoice(failed, scenario, 'chem-2-basement');
    expect(applyChoice(failed, scenario, 'chem-1-chlorine')).toBe(failed);

    const succeeded = playAllOptimal(scenario);
    expect(applyChoice(succeeded, scenario, 'chem-1-chlorine')).toBe(succeeded);
  });

  it('applyChoice кидає помилку для неіснуючого варіанту', () => {
    const scenario = scenarios.find((s) => s.id === 'chemical')!;
    const initial = createInitialState(scenario);
    expect(() => applyChoice(initial, scenario, 'no-such-choice')).toThrow();
  });

  it('findNode кидає помилку для неіснуючого вузла', () => {
    const scenario = scenarios.find((s) => s.id === 'chemical')!;
    expect(() => findNode(scenario, 'missing-node')).toThrow();
  });

  it('getFinalScore для незавершеного сценарію не дарує бали', () => {
    const scenario = scenarios.find((s) => s.id === 'march')!;
    const initial = createInitialState(scenario);
    expect(getFinalScore(initial)).toBe(0);
    expect(initial.safety).toBe(100);
    expect(initial.status).toBe('in_progress');
  });
});
