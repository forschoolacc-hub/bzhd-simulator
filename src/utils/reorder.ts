import { END_SUCCESS } from '../engine/simulatorEngine';
import type { Scenario } from '../types/simulator';

export function moveItem<T>(
  items: readonly T[],
  fromIndex: number,
  direction: -1 | 1,
): T[] {
  const toIndex = fromIndex + direction;
  if (
    fromIndex < 0 ||
    fromIndex >= items.length ||
    toIndex < 0 ||
    toIndex >= items.length
  ) {
    return [...items];
  }
  const next = [...items];
  [next[fromIndex], next[toIndex]] = [next[toIndex], next[fromIndex]];
  return next;
}

export function moveItemToIndex<T>(
  items: readonly T[],
  fromIndex: number,
  toIndex: number,
): T[] {
  if (
    fromIndex < 0 ||
    fromIndex >= items.length ||
    toIndex < 0 ||
    toIndex >= items.length ||
    fromIndex === toIndex
  ) {
    return [...items];
  }
  const next = [...items];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

export function moveItemById<T extends { id: string }>(
  items: readonly T[],
  id: string,
  direction: -1 | 1,
): T[] {
  const index = items.findIndex((item) => item.id === id);
  if (index < 0) {
    return [...items];
  }
  return moveItem(items, index, direction);
}

export function moveItemByIdToId<T extends { id: string }>(
  items: readonly T[],
  fromId: string,
  toId: string,
): T[] {
  if (fromId === toId) {
    return [...items];
  }
  const fromIndex = items.findIndex((item) => item.id === fromId);
  const toIndex = items.findIndex((item) => item.id === toId);
  if (fromIndex < 0 || toIndex < 0) {
    return [...items];
  }
  return moveItemToIndex(items, fromIndex, toIndex);
}

/**
 * Переміщує крок сценарію на вказану позицію, перенумеровує кроки та
 * автоматично перебудовує послідовні переходи (nextNodeId), щоб ланцюжок
 * сценарію залишався логічним. Явні переходи на END_FAIL / розгалуження
 * зберігаються.
 */
export function reorderScenarioNodesToIndex(
  scenario: Scenario,
  nodeId: string,
  targetIndex: number,
): Scenario {
  const fromIndex = scenario.nodes.findIndex((node) => node.id === nodeId);
  if (
    fromIndex < 0 ||
    targetIndex < 0 ||
    targetIndex >= scenario.nodes.length ||
    fromIndex === targetIndex
  ) {
    return scenario;
  }

  const oldNodes = scenario.nodes;
  const sequentialChoiceKeys = new Set<string>();
  oldNodes.forEach((node, index) => {
    const oldNext = oldNodes[index + 1]?.id ?? END_SUCCESS;
    node.choices.forEach((choice) => {
      if (choice.nextNodeId === oldNext) {
        sequentialChoiceKeys.add(`${node.id}::${choice.id}`);
      }
    });
  });

  const reordered = moveItemToIndex(oldNodes, fromIndex, targetIndex);
  const newNextById = new Map<string, string>();
  reordered.forEach((node, index) => {
    newNextById.set(node.id, reordered[index + 1]?.id ?? END_SUCCESS);
  });

  const nodes = reordered.map((node, index) => ({
    ...node,
    stepNumber: index + 1,
    choices: node.choices.map((choice) => {
      const key = `${node.id}::${choice.id}`;
      if (sequentialChoiceKeys.has(key)) {
        return {
          ...choice,
          nextNodeId: newNextById.get(node.id) ?? END_SUCCESS,
        };
      }
      return choice;
    }),
  }));

  return {
    ...scenario,
    startNodeId: nodes[0]?.id ?? scenario.startNodeId,
    nodes,
  };
}

export function reorderScenarioNodes(
  scenario: Scenario,
  nodeId: string,
  direction: -1 | 1,
): Scenario {
  const fromIndex = scenario.nodes.findIndex((node) => node.id === nodeId);
  const toIndex = fromIndex + direction;
  if (fromIndex < 0 || toIndex < 0 || toIndex >= scenario.nodes.length) {
    return scenario;
  }
  return reorderScenarioNodesToIndex(scenario, nodeId, toIndex);
}
