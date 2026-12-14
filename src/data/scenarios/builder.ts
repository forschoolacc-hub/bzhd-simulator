import { END_FAIL, END_SUCCESS } from '../../engine/simulatorEngine';
import type {
  ChoiceOutcome,
  Scenario,
  ScenarioCategory,
  ScenarioChoice,
  ScenarioDifficulty,
  ScenarioNode,
} from '../../types/simulator';

interface RefInfo {
  label: string;
  url: string;
}

interface ChoiceSpec {
  id: string;
  text: string;
  outcome: ChoiceOutcome;
  delta: number;
  feedback: string;
  /** Ключ із мапи refs сценарію */
  ref: string;
  time?: number;
  /** Явний перехід: 'success' | 'fail' | id кроку; інакше — наступний крок */
  next?: 'success' | 'fail' | string;
}

interface StepSpec {
  id: string;
  title: string;
  cue: string;
  situation: string;
  choices: ChoiceSpec[];
}

export interface ScenarioSpec {
  id: string;
  category: ScenarioCategory;
  title: string;
  shortTitle: string;
  description: string;
  goal: string;
  difficulty: ScenarioDifficulty;
  estimatedMinutes: string;
  failureExplanation: string;
  refs: Record<string, RefInfo>;
  steps: StepSpec[];
}

/**
 * Компактний конструктор сценаріїв: автоматично нумерує кроки й проставляє
 * nextNodeId (послідовно на наступний крок; для останнього — END_SUCCESS,
 * а для critical_error — END_FAIL, якщо не вказано явний перехід).
 */
export function buildScenario(spec: ScenarioSpec): Scenario {
  const ids = new Set(spec.steps.map((step) => step.id));

  const nodes: ScenarioNode[] = spec.steps.map((step, stepIndex) => {
    const nextStepId =
      stepIndex < spec.steps.length - 1 ? spec.steps[stepIndex + 1].id : null;

    const choices: ScenarioChoice[] = step.choices.map((choice) => {
      const ref = spec.refs[choice.ref];
      if (!ref) {
        throw new Error(
          `Сценарій "${spec.id}", крок "${step.id}": невідоме джерело "${choice.ref}".`,
        );
      }

      let nextNodeId: string;
      if (choice.next === 'fail') {
        nextNodeId = END_FAIL;
      } else if (choice.next === 'success') {
        nextNodeId = END_SUCCESS;
      } else if (typeof choice.next === 'string') {
        if (!ids.has(choice.next)) {
          throw new Error(
            `Сценарій "${spec.id}", крок "${step.id}": невідомий наступний крок "${choice.next}".`,
          );
        }
        nextNodeId = choice.next;
      } else if (nextStepId) {
        nextNodeId = nextStepId;
      } else {
        nextNodeId =
          choice.outcome === 'critical_error' ? END_FAIL : END_SUCCESS;
      }

      return {
        id: choice.id,
        text: choice.text,
        outcome: choice.outcome,
        safetyDelta: choice.delta,
        timeCostMin: choice.time ?? 1,
        feedback: choice.feedback,
        protocolRef: ref.label,
        protocolUrl: ref.url,
        nextNodeId,
      };
    });

    return {
      id: step.id,
      stepNumber: stepIndex + 1,
      title: step.title,
      environmentCue: step.cue,
      situation: step.situation,
      choices,
    };
  });

  return {
    id: spec.id,
    category: spec.category,
    title: spec.title,
    shortTitle: spec.shortTitle,
    description: spec.description,
    goal: spec.goal,
    difficulty: spec.difficulty,
    estimatedMinutes: spec.estimatedMinutes,
    startNodeId: spec.steps[0]?.id ?? '',
    failureExplanation: spec.failureExplanation,
    nodes,
  };
}
