import type { Scenario } from '../../types/simulator';
import { chemicalScenario } from './chemical';
import { marchScenario } from './march';
import { radiationScenario } from './radiation';

export const scenarios: Scenario[] = [
  chemicalScenario,
  radiationScenario,
  marchScenario,
];

export function getScenarioById(id: string): Scenario | undefined {
  return scenarios.find((scenario) => scenario.id === id);
}

export { chemicalScenario, radiationScenario, marchScenario };
