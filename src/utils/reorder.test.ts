import { describe, expect, it } from 'vitest';
import { chemicalScenario } from '../data/scenarios';
import {
  applyChoice,
  createInitialState,
  END_SUCCESS,
  findNode,
  getOptimalChoice,
} from '../engine/simulatorEngine';
import {
  moveItem,
  moveItemById,
  moveItemByIdToId,
  moveItemToIndex,
  reorderScenarioNodes,
  reorderScenarioNodesToIndex,
} from './reorder';

describe('moveItem / moveItemById', () => {
  it('переміщує елемент вгору й вниз, не мутує оригінал', () => {
    const source = ['a', 'b', 'c', 'd'];
    expect(moveItem(source, 1, -1)).toEqual(['b', 'a', 'c', 'd']);
    expect(moveItem(source, 1, 1)).toEqual(['a', 'c', 'b', 'd']);
    expect(source).toEqual(['a', 'b', 'c', 'd']);
  });

  it('на межах масиву повертає копію без змін', () => {
    const source = ['a', 'b'];
    expect(moveItem(source, 0, -1)).toEqual(source);
    expect(moveItem(source, 1, 1)).toEqual(source);
    expect(moveItem(source, -1, 1)).toEqual(source);
    expect(moveItem(source, 5, 1)).toEqual(source);
  });

  it('moveItemById знаходить елемент за id', () => {
    const items = [{ id: 'x' }, { id: 'y' }, { id: 'z' }];
    expect(moveItemById(items, 'z', -1).map((item) => item.id)).toEqual([
      'x',
      'z',
      'y',
    ]);
    expect(moveItemById(items, 'y', 1).map((item) => item.id)).toEqual([
      'x',
      'z',
      'y',
    ]);
    expect(moveItemById(items, 'missing', 1)).toEqual(items);
  });

  it('moveItemToIndex переставляє елемент на довільну позицію (drag-and-drop)', () => {
    const source = ['a', 'b', 'c', 'd'];
    expect(moveItemToIndex(source, 0, 2)).toEqual(['b', 'c', 'a', 'd']);
    expect(moveItemToIndex(source, 3, 1)).toEqual(['a', 'd', 'b', 'c']);
    expect(moveItemToIndex(source, 1, 1)).toEqual(source);
    expect(moveItemToIndex(source, 0, 9)).toEqual(source);
    expect(moveItemToIndex(source, -1, 0)).toEqual(source);
    expect(source).toEqual(['a', 'b', 'c', 'd']);
  });

  it('moveItemByIdToId переставляє елемент на місце цільового id', () => {
    const items = [{ id: 'x' }, { id: 'y' }, { id: 'z' }];
    expect(moveItemByIdToId(items, 'x', 'z').map((item) => item.id)).toEqual([
      'y',
      'z',
      'x',
    ]);
    expect(moveItemByIdToId(items, 'z', 'x').map((item) => item.id)).toEqual([
      'z',
      'x',
      'y',
    ]);
    expect(moveItemByIdToId(items, 'x', 'x')).toEqual(items);
    expect(moveItemByIdToId(items, 'missing', 'x')).toEqual(items);
  });
});

describe('reorderScenarioNodes', () => {
  it('перенумеровує кроки, змінює стартовий крок і перебудовує послідовні переходи', () => {
    const scenario = chemicalScenario;
    const oldOrderIds = scenario.nodes.map((node) => node.id);
    const targetId = oldOrderIds[2];
    const reordered = reorderScenarioNodes(scenario, targetId, -1);

    const expectedOrder = [
      oldOrderIds[0],
      oldOrderIds[2],
      oldOrderIds[1],
      ...oldOrderIds.slice(3),
    ];
    expect(reordered.nodes.map((node) => node.id)).toEqual(expectedOrder);
    expect(reordered.nodes.map((node) => node.stepNumber)).toEqual(
      expectedOrder.map((_, index) => index + 1),
    );
    expect(reordered.startNodeId).toBe(expectedOrder[0]);

    // Оптимальний шлях проходить кроки в новому порядку й дає 100 балів.
    let state = createInitialState(reordered);
    while (state.status === 'in_progress' && state.currentNodeId) {
      const node = findNode(reordered, state.currentNodeId);
      state = applyChoice(
        state,
        reordered,
        getOptimalChoice(node).id,
      );
    }
    expect(state.status).toBe('success');
    expect(state.safety).toBe(100);
    expect(state.history.map((record) => record.nodeId)).toEqual(expectedOrder);
  });

  it('оновлює послідовні nextNodeId, але зберігає явні END_FAIL/END_SUCCESS', () => {
    const scenario = chemicalScenario;
    const firstId = scenario.nodes[0].id;
    const secondId = scenario.nodes[1].id;
    const moved = reorderScenarioNodes(scenario, firstId, 1);
    expect(moved.nodes[0].id).toBe(secondId);
    expect(moved.nodes[1].id).toBe(firstId);
    expect(moved.startNodeId).toBe(secondId);

    // Колишній останній крок тепер не останній: його optimal веде на новий наступний.
    const newLast = moved.nodes[moved.nodes.length - 1];
    const newLastOptimal = getOptimalChoice(newLast);
    expect(newLastOptimal.nextNodeId).toBe(END_SUCCESS);

    // Критичні переходи на END_FAIL залишилися незмінними.
    const basementChoice = moved.nodes
      .flatMap((node) => node.choices)
      .find((choice) => choice.id === 'chem-2-basement');
    expect(basementChoice?.nextNodeId).toBe('END_FAIL');
  });

  it('на межі списку повертає сценарій без змін', () => {
    expect(reorderScenarioNodes(chemicalScenario, chemicalScenario.nodes[0].id, -1)).toBe(chemicalScenario);
    const last = chemicalScenario.nodes[chemicalScenario.nodes.length - 1];
    expect(reorderScenarioNodes(chemicalScenario, last.id, 1)).toBe(chemicalScenario);
  });

  it('reorderScenarioNodesToIndex підтримує перетягування кроку на довільну позицію', () => {
    const originalIds = chemicalScenario.nodes.map((node) => node.id);
    const moved = reorderScenarioNodesToIndex(
      chemicalScenario,
      originalIds[0],
      4,
    );
    const expected = [
      originalIds[1],
      originalIds[2],
      originalIds[3],
      originalIds[4],
      originalIds[0],
      ...originalIds.slice(5),
    ];
    expect(moved.nodes.map((node) => node.id)).toEqual(expected);
    expect(moved.nodes.map((node) => node.stepNumber)).toEqual(
      expected.map((_, index) => index + 1),
    );

    let state = createInitialState(moved);
    while (state.status === 'in_progress' && state.currentNodeId) {
      const node = findNode(moved, state.currentNodeId);
      state = applyChoice(state, moved, getOptimalChoice(node).id);
    }
    expect(state.status).toBe('success');
    expect(state.safety).toBe(100);
    expect(state.history.map((record) => record.nodeId)).toEqual(expected);
  });
});
