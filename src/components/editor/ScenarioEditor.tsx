import { GripVertical, Plus, Trash2 } from 'lucide-react';
import { AutoSizeTextarea } from '../AutoSizeTextarea';
import {
  END_FAIL,
  END_SUCCESS,
  OUTCOME_LABELS,
} from '../../engine/simulatorEngine';
import { useSortableList } from '../../hooks/useSortableList';
import {
  moveItemById,
  moveItemByIdToId,
  reorderScenarioNodes,
  reorderScenarioNodesToIndex,
} from '../../utils/reorder';
import type {
  ChoiceOutcome,
  Scenario,
  ScenarioCategory,
  ScenarioChoice,
  ScenarioDifficulty,
  ScenarioNode,
} from '../../types/simulator';

interface ScenarioEditorProps {
  scenarios: Scenario[];
  selectedScenarioId: string;
  selectedNodeId: string;
  onSelectScenario: (scenarioId: string) => void;
  onSelectNode: (nodeId: string) => void;
  onChange: (scenarios: Scenario[]) => void;
}

const CATEGORY_OPTIONS: { value: ScenarioCategory; label: string }[] = [
  { value: 'chemical', label: 'Хімічна загроза' },
  { value: 'radiation', label: 'Радіаційна аварія' },
  { value: 'march', label: 'Домедична допомога (MARCH)' },
];

const DIFFICULTY_OPTIONS: ScenarioDifficulty[] = [
  'Базовий',
  'Середній',
  'Високий',
];

const OUTCOME_OPTIONS: ChoiceOutcome[] = [
  'optimal',
  'suboptimal',
  'critical_error',
];

function uniqueId(base: string, existing: Set<string>): string {
  if (!existing.has(base)) {
    return base;
  }
  let counter = 2;
  while (existing.has(`${base}-${counter}`)) {
    counter += 1;
  }
  return `${base}-${counter}`;
}

function makeChoice(
  id: string,
  overrides: Partial<ScenarioChoice> = {},
): ScenarioChoice {
  return {
    id,
    text: 'Новий варіант — відредагуйте текст дії.',
    outcome: 'suboptimal',
    safetyDelta: -15,
    timeCostMin: 1,
    feedback: 'Поясніть, чому цей вибір саме такий і до чого він призводить.',
    protocolRef: 'Офіційний протокол',
    protocolUrl: 'https://dsns.gov.ua/',
    nextNodeId: END_SUCCESS,
    ...overrides,
  };
}

function makeScenario(id: string): Scenario {
  const nodeId = `${id}-1`;
  return {
    id,
    category: 'chemical',
    title: 'Новий сценарій',
    shortTitle: 'Новий сценарій',
    description: 'Коротко опишіть кризову ситуацію для учасника.',
    goal: 'Сформулюйте навчальну мету сценарію.',
    difficulty: 'Базовий',
    estimatedMinutes: '3–5 хв',
    startNodeId: nodeId,
    failureExplanation:
      'Поясніть, яка саме критична помилка призвела до загрози життю.',
    nodes: [
      {
        id: nodeId,
        stepNumber: 1,
        title: 'Перший крок',
        environmentCue: 'Обстановка · Уточніть тег',
        situation: 'Опишіть ситуацію, яку бачить користувач на цьому кроці.',
        choices: [
          makeChoice(`${nodeId}-opt`, {
            text: 'Правильна дія — відредагуйте текст.',
            outcome: 'optimal',
            safetyDelta: 0,
            feedback: 'Поясніть, чому ця дія правильна.',
            nextNodeId: END_SUCCESS,
          }),
          makeChoice(`${nodeId}-sub`, {
            outcome: 'suboptimal',
            safetyDelta: -15,
            nextNodeId: END_SUCCESS,
          }),
        ],
      },
    ],
  };
}

export function ScenarioEditor({
  scenarios,
  selectedScenarioId,
  selectedNodeId,
  onSelectScenario,
  onSelectNode,
  onChange,
}: ScenarioEditorProps) {
  const scenario =
    scenarios.find((item) => item.id === selectedScenarioId) ?? scenarios[0];
  const selectedNode = scenario
    ? (scenario.nodes.find((node) => node.id === selectedNodeId) ??
      scenario.nodes[0])
    : undefined;

  const scenarioSort = useSortableList({
    onReorder: (fromId, toId) => {
      onChange(moveItemByIdToId(scenarios, fromId, toId));
    },
    onKeyboardMove: (id, direction) => {
      onChange(moveItemById(scenarios, id, direction));
    },
  });

  const nodeSort = useSortableList({
    onReorder: (fromNodeId, toNodeId) => {
      if (!scenario) return;
      const targetIndex = scenario.nodes.findIndex(
        (node) => node.id === toNodeId,
      );
      if (targetIndex < 0) return;
      onChange(
        scenarios.map((item) =>
          item.id === scenario.id
            ? reorderScenarioNodesToIndex(item, fromNodeId, targetIndex)
            : item,
        ),
      );
    },
    onKeyboardMove: (nodeId, direction) => {
      if (!scenario) return;
      onChange(
        scenarios.map((item) =>
          item.id === scenario.id
            ? reorderScenarioNodes(item, nodeId, direction)
            : item,
        ),
      );
    },
  });

  const choiceSort = useSortableList({
    onReorder: (fromChoiceId, toChoiceId) => {
      if (!scenario || !selectedNode) return;
      onChange(
        scenarios.map((item) =>
          item.id === scenario.id
            ? {
                ...item,
                nodes: item.nodes.map((node) =>
                  node.id === selectedNode.id
                    ? {
                        ...node,
                        choices: moveItemByIdToId(
                          node.choices,
                          fromChoiceId,
                          toChoiceId,
                        ),
                      }
                    : node,
                ),
              }
            : item,
        ),
      );
    },
    onKeyboardMove: (choiceId, direction) => {
      if (!scenario || !selectedNode) return;
      onChange(
        scenarios.map((item) =>
          item.id === scenario.id
            ? {
                ...item,
                nodes: item.nodes.map((node) =>
                  node.id === selectedNode.id
                    ? {
                        ...node,
                        choices: moveItemById(node.choices, choiceId, direction),
                      }
                    : node,
                ),
              }
            : item,
        ),
      );
    },
  });

  if (!scenario) {
    return (
      <p className="border border-line-strong bg-sheet p-5 text-sm text-ink-soft">
        У базі немає сценаріїв. Додайте перший сценарій.
      </p>
    );
  }

  function updateScenario(updater: (current: Scenario) => Scenario) {
    onChange(
      scenarios.map((item) => (item.id === scenario.id ? updater(item) : item)),
    );
  }

  function updateNode(
    nodeId: string,
    updater: (current: ScenarioNode) => ScenarioNode,
  ) {
    updateScenario((current) => ({
      ...current,
      nodes: current.nodes.map((node) =>
        node.id === nodeId ? updater(node) : node,
      ),
    }));
  }

  function updateChoice(
    nodeId: string,
    choiceId: string,
    updater: (current: ScenarioChoice) => ScenarioChoice,
  ) {
    updateNode(nodeId, (node) => ({
      ...node,
      choices: node.choices.map((choice) =>
        choice.id === choiceId ? updater(choice) : choice,
      ),
    }));
  }

  function handleAddScenario() {
    const id = uniqueId('scenario', new Set(scenarios.map((s) => s.id)));
    const next = makeScenario(id);
    onChange([...scenarios, next]);
    onSelectScenario(next.id);
    onSelectNode(next.nodes[0].id);
  }

  function handleDeleteScenario() {
    if (scenarios.length <= 1) {
      return;
    }
    if (
      !window.confirm(
        `Видалити сценарій «${scenario.shortTitle}» разом з усіма кроками?`,
      )
    ) {
      return;
    }
    const remaining = scenarios.filter((item) => item.id !== scenario.id);
    onChange(remaining);
    if (remaining.length > 0) {
      onSelectScenario(remaining[0].id);
      onSelectNode(remaining[0].nodes[0]?.id ?? '');
    }
  }

  function handleAddNode() {
    const existingNodeIds = new Set(scenario.nodes.map((node) => node.id));
    const nodeId = uniqueId(
      `${scenario.id}-step-${scenario.nodes.length + 1}`,
      existingNodeIds,
    );
    const newNode: ScenarioNode = {
      id: nodeId,
      stepNumber: scenario.nodes.length + 1,
      title: 'Новий крок',
      environmentCue: 'Обстановка · Уточніть тег',
      situation: 'Опишіть ситуацію для цього кроку.',
      choices: [
        makeChoice(`${nodeId}-opt`, {
          text: 'Правильна дія — відредагуйте текст.',
          outcome: 'optimal',
          safetyDelta: 0,
          feedback: 'Поясніть, чому ця дія правильна.',
          nextNodeId: END_SUCCESS,
        }),
        makeChoice(`${nodeId}-sub`, {
          outcome: 'suboptimal',
          safetyDelta: -15,
          nextNodeId: END_SUCCESS,
        }),
      ],
    };

    updateScenario((current) => {
      const previousNodes = current.nodes.map((node, index) => {
        if (index !== current.nodes.length - 1) {
          return node;
        }
        // Новий крок вставляється після останнього: успішні переходи
        // попереднього кроку автоматично ведуть на нього.
        return {
          ...node,
          choices: node.choices.map((choice) =>
            choice.nextNodeId === END_SUCCESS
              ? { ...choice, nextNodeId: nodeId }
              : choice,
          ),
        };
      });
      return {
        ...current,
        nodes: [...previousNodes, newNode],
      };
    });
    onSelectNode(nodeId);
  }

  function handleDeleteNode(nodeId: string) {
    if (scenario.nodes.length <= 1) {
      return;
    }
    const target = scenario.nodes.find((node) => node.id === nodeId);
    if (
      !window.confirm(
        `Видалити крок ${target?.stepNumber ?? ''} «${target?.title ?? nodeId}»?`,
      )
    ) {
      return;
    }
    const remaining = scenario.nodes
      .filter((node) => node.id !== nodeId)
      .map((node, index) => ({
        ...node,
        stepNumber: index + 1,
        choices: node.choices.map((choice) => {
          if (choice.nextNodeId !== nodeId) {
            return choice;
          }
          return {
            ...choice,
            nextNodeId:
              choice.outcome === 'critical_error' ? END_FAIL : END_SUCCESS,
          };
        }),
      }));
    updateScenario((current) => ({
      ...current,
      nodes: remaining,
      startNodeId:
        current.startNodeId === nodeId
          ? (remaining[0]?.id ?? '')
          : current.startNodeId,
    }));
    onSelectNode(remaining[0]?.id ?? '');
  }

  function handleAddChoice(node: ScenarioNode) {
    const existingChoiceIds = new Set(node.choices.map((choice) => choice.id));
    const choiceId = uniqueId(`${node.id}-variant`, existingChoiceIds);
    const newChoice = makeChoice(choiceId);
    updateNode(node.id, (current) => ({
      ...current,
      choices: [...current.choices, newChoice],
    }));
  }

  function handleDeleteChoice(node: ScenarioNode, choiceId: string) {
    if (node.choices.length <= 1) {
      return;
    }
    updateNode(node.id, (current) => ({
      ...current,
      choices: current.choices.filter((choice) => choice.id !== choiceId),
    }));
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[240px_1fr] lg:items-start">
      {/* Scenario list */}
      <aside className="border border-line-strong bg-sheet p-3 shadow-[3px_3px_0_#d9d2c3] lg:sticky lg:top-[145px]">
        <p className="px-1 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-soft">
          Сценарії · {scenarios.length}
        </p>
        <div className="mt-2.5 space-y-1.5">
          {scenarios.map((item, index) => {
            const active = item.id === scenario.id;
            return (
              <div
                key={item.id}
                {...scenarioSort.getItemProps(item.id)}
                style={scenarioSort.getItemStyle(item.id)}
                className={`flex items-stretch gap-1 rounded-sm ${
                  scenarioSort.isTarget(item.id)
                    ? 'outline outline-2 outline-dashed outline-rust outline-offset-2'
                    : ''
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    onSelectScenario(item.id);
                    onSelectNode(item.nodes[0]?.id ?? '');
                  }}
                  className={`flex min-w-0 flex-1 items-start gap-2 rounded-sm border px-2.5 py-2 text-left text-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust focus-visible:ring-offset-2 focus-visible:ring-offset-sheet ${
                    active
                      ? 'border-ink bg-ink text-sheet'
                      : 'border-line bg-[#f7f3ea] text-ink hover:border-ink'
                  }`}
                >
                  <span
                    className={`font-mono text-[10px] font-bold ${active ? 'text-[#e6b39e]' : 'text-rust'}`}
                  >
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <span className="min-w-0 flex-1 font-medium leading-snug">
                    {item.shortTitle}
                  </span>
                </button>
                <button
                  type="button"
                  {...scenarioSort.getHandleProps(item.id)}
                  className={`inline-flex w-7 shrink-0 touch-none select-none cursor-grab items-center justify-center rounded-sm transition active:cursor-grabbing focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust ${
                    active
                      ? 'text-[#e6b39e] hover:bg-white/10'
                      : 'text-ink-soft hover:bg-[#e9e3d7] hover:text-ink'
                  }`}
                >
                  <GripVertical className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            );
          })}
        </div>
        <button
          type="button"
          onClick={handleAddScenario}
          className="mt-3 inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-sm border border-dashed border-line-strong px-3 py-2 font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-ink transition hover:border-ink hover:bg-[#f4efe4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust focus-visible:ring-offset-2 focus-visible:ring-offset-sheet"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Додати сценарій
        </button>
      </aside>

      <div className="min-w-0 space-y-5">
        {/* Scenario passport */}
        <section className="border border-line-strong bg-sheet p-4 shadow-[3px_3px_0_#d9d2c3] sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
            <div>
              <h2 className="font-serif text-xl font-bold text-ink">
                Паспорт сценарію
              </h2>
              <p className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-ink-soft">
                id: {scenario.id}
              </p>
            </div>
            <button
              type="button"
              onClick={handleDeleteScenario}
              disabled={scenarios.length <= 1}
              title={
                scenarios.length <= 1
                  ? 'У базі має залишитися хоча б один сценарій'
                  : 'Видалити сценарій'
              }
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-sm border border-err-border bg-err-bg px-2.5 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-err-text transition hover:border-err-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Видалити сценарій
            </button>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="scenario-title" className="field-label">
                Повна назва
              </label>
              <input
                id="scenario-title"
                className="field"
                value={scenario.title}
                onChange={(event) =>
                  updateScenario((current) => ({
                    ...current,
                    title: event.target.value,
                  }))
                }
              />
            </div>

            <div>
              <label htmlFor="scenario-short-title" className="field-label">
                Коротка назва (для картки)
              </label>
              <input
                id="scenario-short-title"
                className="field"
                value={scenario.shortTitle}
                onChange={(event) =>
                  updateScenario((current) => ({
                    ...current,
                    shortTitle: event.target.value,
                  }))
                }
              />
            </div>

            <div>
              <label htmlFor="scenario-difficulty" className="field-label">
                Складність
              </label>
              <select
                id="scenario-difficulty"
                className="field"
                value={scenario.difficulty}
                onChange={(event) =>
                  updateScenario((current) => ({
                    ...current,
                    difficulty: event.target.value as ScenarioDifficulty,
                  }))
                }
              >
                {DIFFICULTY_OPTIONS.map((difficulty) => (
                  <option key={difficulty} value={difficulty}>
                    {difficulty}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="scenario-category" className="field-label">
                Категорія (іконка)
              </label>
              <select
                id="scenario-category"
                className="field"
                value={scenario.category}
                onChange={(event) =>
                  updateScenario((current) => ({
                    ...current,
                    category: event.target.value as ScenarioCategory,
                  }))
                }
              >
                {CATEGORY_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="scenario-time" className="field-label">
                Орієнтовний час
              </label>
              <input
                id="scenario-time"
                className="field"
                value={scenario.estimatedMinutes}
                onChange={(event) =>
                  updateScenario((current) => ({
                    ...current,
                    estimatedMinutes: event.target.value,
                  }))
                }
              />
            </div>

            <div>
              <label htmlFor="scenario-start" className="field-label">
                Стартовий крок
              </label>
              <select
                id="scenario-start"
                className="field"
                value={scenario.startNodeId}
                onChange={(event) =>
                  updateScenario((current) => ({
                    ...current,
                    startNodeId: event.target.value,
                  }))
                }
              >
                {scenario.nodes.map((node, index) => (
                  <option key={node.id} value={node.id}>
                    Крок {index + 1} — {node.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="scenario-description" className="field-label">
                Опис для картки сценарію
              </label>
              <AutoSizeTextarea
                id="scenario-description"
                className="field"
                rows={3}
                value={scenario.description}
                onChange={(event) =>
                  updateScenario((current) => ({
                    ...current,
                    description: event.target.value,
                  }))
                }
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="scenario-goal" className="field-label">
                Навчальна мета
              </label>
              <AutoSizeTextarea
                id="scenario-goal"
                className="field"
                rows={2}
                value={scenario.goal}
                onChange={(event) =>
                  updateScenario((current) => ({
                    ...current,
                    goal: event.target.value,
                  }))
                }
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="scenario-failure" className="field-label">
                Пояснення критичної поразки
              </label>
              <AutoSizeTextarea
                id="scenario-failure"
                className="field"
                rows={2}
                value={scenario.failureExplanation}
                onChange={(event) =>
                  updateScenario((current) => ({
                    ...current,
                    failureExplanation: event.target.value,
                  }))
                }
              />
            </div>
          </div>
        </section>

        {/* Steps */}
        <section className="border border-line-strong bg-sheet p-4 shadow-[3px_3px_0_#d9d2c3] sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
            <div>
              <h2 className="font-serif text-xl font-bold text-ink">
                Кроки сценарію
              </h2>
              <p className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-ink-soft">
                {scenario.nodes.length} кроків · оберіть крок для редагування
              </p>
            </div>
            <button
              type="button"
              onClick={handleAddNode}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-sm border border-line-strong bg-sheet px-3 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-ink transition hover:border-ink hover:bg-[#f4efe4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Додати крок
            </button>
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            {scenario.nodes.map((node, index) => {
              const active = node.id === selectedNode?.id;
              return (
                <div
                  key={node.id}
                  {...nodeSort.getItemProps(node.id)}
                  style={nodeSort.getItemStyle(node.id)}
                  className={`inline-flex items-stretch gap-0.5 rounded-sm border transition ${
                    active
                      ? 'border-ink bg-ink text-sheet'
                      : 'border-line bg-[#f7f3ea] text-ink hover:border-ink'
                  } ${
                    nodeSort.isTarget(node.id)
                      ? 'outline outline-2 outline-dashed outline-rust outline-offset-2'
                      : ''
                  }`}
                >
                  <button
                    type="button"
                    {...nodeSort.getHandleProps(node.id)}
                    className={`inline-flex w-7 shrink-0 touch-none select-none cursor-grab items-center justify-center rounded-l-sm transition active:cursor-grabbing focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust ${
                      active
                        ? 'text-[#e6b39e] hover:bg-white/10'
                        : 'text-ink-soft hover:bg-[#e9e3d7] hover:text-ink'
                    }`}
                  >
                    <GripVertical className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectNode(node.id)}
                    className="inline-flex min-h-[38px] items-center gap-2 px-2.5 py-1.5 text-left text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust"
                  >
                    <span
                      className={`font-mono text-[10px] font-bold ${active ? 'text-[#e6b39e]' : 'text-rust'}`}
                    >
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <span className="max-w-[180px] truncate">
                      {node.title || 'Без назви'}
                    </span>
                  </button>
                </div>
              );
            })}
          </div>
          <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.08em] text-ink-soft/80">
            Перетягніть ручку кроку, щоб змінити його порядок
          </p>

          {selectedNode ? (
            <div className="mt-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border border-line bg-[#f4efe4] px-3 py-2.5">
                <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink-soft">
                  Крок {selectedNode.stepNumber} · id: {selectedNode.id}
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleDeleteNode(selectedNode.id)}
                    disabled={scenario.nodes.length <= 1}
                    title={
                      scenario.nodes.length <= 1
                        ? 'Потрібен хоча б один крок'
                        : 'Видалити крок'
                    }
                    className="inline-flex min-h-[32px] items-center gap-1.5 rounded-sm border border-err-border bg-err-bg px-2 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-err-text transition hover:border-err-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Trash2 className="h-3 w-3" aria-hidden="true" />
                    Видалити крок
                  </button>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="node-title" className="field-label">
                    Назва кроку
                  </label>
                  <input
                    id="node-title"
                    className="field"
                    value={selectedNode.title}
                    onChange={(event) =>
                      updateNode(selectedNode.id, (node) => ({
                        ...node,
                        title: event.target.value,
                      }))
                    }
                  />
                </div>
                <div>
                  <label htmlFor="node-cue" className="field-label">
                    Тег обстановки (environmentCue)
                  </label>
                  <input
                    id="node-cue"
                    className="field"
                    value={selectedNode.environmentCue}
                    onChange={(event) =>
                      updateNode(selectedNode.id, (node) => ({
                        ...node,
                        environmentCue: event.target.value,
                      }))
                    }
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="node-situation" className="field-label">
                    Опис ситуації
                  </label>
                  <AutoSizeTextarea
                    id="node-situation"
                    className="field"
                    rows={4}
                    value={selectedNode.situation}
                    onChange={(event) =>
                      updateNode(selectedNode.id, (node) => ({
                        ...node,
                        situation: event.target.value,
                      }))
                    }
                  />
                </div>
              </div>

              <div className="border-t border-line pt-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-serif text-lg font-bold text-ink">
                    Варіанти вибору{' '}
                    <span className="font-sans text-xs font-normal text-ink-soft">
                      ({selectedNode.choices.length})
                    </span>
                  </h3>
                  <button
                    type="button"
                    onClick={() => handleAddChoice(selectedNode)}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-sm border border-line-strong bg-sheet px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-ink transition hover:border-ink hover:bg-[#f4efe4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    Додати варіант
                  </button>
                </div>
                <p className="mt-1.5 font-mono text-[10px] uppercase tracking-[0.08em] text-ink-soft/80">
                  Перетягніть ручку варіанта, щоб змінити порядок відповідей
                </p>

                <div className="mt-3 space-y-4">
                  {selectedNode.choices.map((choice, choiceIndex) => {
                    const nextOptions = [
                      {
                        value: END_SUCCESS,
                        label: 'END_SUCCESS — успішне завершення',
                      },
                      {
                        value: END_FAIL,
                        label: 'END_FAIL — критична поразка',
                      },
                      ...scenario.nodes
                        .filter((node) => node.id !== selectedNode.id)
                        .map((node) => ({
                          value: node.id,
                          label: `Крок ${node.stepNumber} — ${node.title}`,
                        })),
                    ];
                    const hasCurrentOption = nextOptions.some(
                      (option) => option.value === choice.nextNodeId,
                    );

                    return (
                      <div
                        key={choice.id}
                        {...choiceSort.getItemProps(choice.id)}
                        style={choiceSort.getItemStyle(choice.id)}
                        className={`rounded-sm border border-line bg-[#f7f3ea] p-3.5 sm:p-4 ${
                          choiceSort.isTarget(choice.id)
                            ? 'outline outline-2 outline-dashed outline-rust outline-offset-2'
                            : ''
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2.5">
                          <div>
                            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-ink-soft">
                              Варіант {choiceIndex + 1} · id: {choice.id}
                            </p>
                            <span
                              className={`mt-1 inline-flex items-center border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] ${
                                choice.outcome === 'optimal'
                                  ? 'border-ok-border bg-ok-bg text-ok-text'
                                  : choice.outcome === 'suboptimal'
                                    ? 'border-warn-border bg-warn-bg text-warn-text'
                                    : 'border-err-border bg-err-bg text-err-text'
                              }`}
                            >
                              {OUTCOME_LABELS[choice.outcome]}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              {...choiceSort.getHandleProps(choice.id)}
                              className="inline-flex h-8 w-8 touch-none select-none cursor-grab items-center justify-center rounded-sm text-ink-soft transition active:cursor-grabbing hover:bg-[#e9e3d7] hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust"
                            >
                              <GripVertical
                                className="h-4 w-4"
                                aria-hidden="true"
                              />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleDeleteChoice(selectedNode, choice.id)
                              }
                              disabled={selectedNode.choices.length <= 1}
                              title={
                                selectedNode.choices.length <= 1
                                  ? 'Потрібен хоча б один варіант'
                                  : 'Видалити варіант'
                              }
                              className="inline-flex min-h-[32px] items-center gap-1 rounded-sm border border-line-strong px-2 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-ink-soft transition hover:border-err-text hover:bg-err-bg hover:text-err-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <Trash2 className="h-3 w-3" aria-hidden="true" />
                              Видалити
                            </button>
                          </div>
                        </div>

                        <div className="mt-3 grid gap-3.5 sm:grid-cols-2">
                          <div className="sm:col-span-2">
                            <label
                              htmlFor={`${choice.id}-text`}
                              className="field-label"
                            >
                              Текст варіанту
                            </label>
                            <AutoSizeTextarea
                              id={`${choice.id}-text`}
                              className="field"
                              rows={2}
                              value={choice.text}
                              onChange={(event) =>
                                updateChoice(
                                  selectedNode.id,
                                  choice.id,
                                  (current) => ({
                                    ...current,
                                    text: event.target.value,
                                  }),
                                )
                              }
                            />
                          </div>

                          <div>
                            <label
                              htmlFor={`${choice.id}-outcome`}
                              className="field-label"
                            >
                              Тип результату
                            </label>
                            <select
                              id={`${choice.id}-outcome`}
                              className="field"
                              value={choice.outcome}
                              onChange={(event) => {
                                const nextOutcome = event.target
                                  .value as ChoiceOutcome;
                                updateChoice(
                                  selectedNode.id,
                                  choice.id,
                                  (current) => ({
                                    ...current,
                                    outcome: nextOutcome,
                                    safetyDelta:
                                      nextOutcome === 'optimal'
                                        ? 0
                                        : current.outcome === 'optimal' &&
                                            current.safetyDelta === 0
                                          ? -20
                                          : current.safetyDelta,
                                  }),
                                );
                              }}
                            >
                              {OUTCOME_OPTIONS.map((outcome) => (
                                <option key={outcome} value={outcome}>
                                  {OUTCOME_LABELS[outcome]} ({outcome})
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label
                              htmlFor={`${choice.id}-delta`}
                              className="field-label"
                            >
                              Зміна безпеки, % (0 або від'ємне)
                            </label>
                            <input
                              id={`${choice.id}-delta`}
                              type="number"
                              className="field"
                              step={5}
                              max={0}
                              value={choice.safetyDelta}
                              onChange={(event) =>
                                updateChoice(
                                  selectedNode.id,
                                  choice.id,
                                  (current) => ({
                                    ...current,
                                    safetyDelta:
                                      event.target.value === ''
                                        ? 0
                                        : Number(event.target.value),
                                  }),
                                )
                              }
                            />
                          </div>

                          <div>
                            <label
                              htmlFor={`${choice.id}-time`}
                              className="field-label"
                            >
                              Витрачений час, хв
                            </label>
                            <input
                              id={`${choice.id}-time`}
                              type="number"
                              className="field"
                              min={0}
                              step={1}
                              value={choice.timeCostMin}
                              onChange={(event) =>
                                updateChoice(
                                  selectedNode.id,
                                  choice.id,
                                  (current) => ({
                                    ...current,
                                    timeCostMin:
                                      event.target.value === ''
                                        ? 0
                                        : Number(event.target.value),
                                  }),
                                )
                              }
                            />
                          </div>

                          <div>
                            <label
                              htmlFor={`${choice.id}-next`}
                              className="field-label"
                            >
                              Наступний крок (nextNodeId)
                            </label>
                            <select
                              id={`${choice.id}-next`}
                              className="field"
                              value={choice.nextNodeId}
                              onChange={(event) =>
                                updateChoice(
                                  selectedNode.id,
                                  choice.id,
                                  (current) => ({
                                    ...current,
                                    nextNodeId: event.target.value,
                                  }),
                                )
                              }
                            >
                              {!hasCurrentOption && (
                                <option value={choice.nextNodeId}>
                                  {choice.nextNodeId} (неіснуючий крок)
                                </option>
                              )}
                              {nextOptions.map((option) => (
                                <option key={option.value} value={option.value}>
                                  {option.label}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="sm:col-span-2">
                            <label
                              htmlFor={`${choice.id}-feedback`}
                              className="field-label"
                            >
                              Пояснення «Чому так?»
                            </label>
                            <AutoSizeTextarea
                              id={`${choice.id}-feedback`}
                              className="field"
                              rows={3}
                              value={choice.feedback}
                              onChange={(event) =>
                                updateChoice(
                                  selectedNode.id,
                                  choice.id,
                                  (current) => ({
                                    ...current,
                                    feedback: event.target.value,
                                  }),
                                )
                              }
                            />
                          </div>

                          <div>
                            <label
                              htmlFor={`${choice.id}-ref`}
                              className="field-label"
                            >
                              Назва протоколу / джерела
                            </label>
                            <input
                              id={`${choice.id}-ref`}
                              className="field"
                              value={choice.protocolRef}
                              onChange={(event) =>
                                updateChoice(
                                  selectedNode.id,
                                  choice.id,
                                  (current) => ({
                                    ...current,
                                    protocolRef: event.target.value,
                                  }),
                                )
                              }
                            />
                          </div>

                          <div>
                            <label
                              htmlFor={`${choice.id}-url`}
                              className="field-label"
                            >
                              URL джерела (відкривається в браузері)
                            </label>
                            <input
                              id={`${choice.id}-url`}
                              type="url"
                              className="field"
                              value={choice.protocolUrl}
                              onChange={(event) =>
                                updateChoice(
                                  selectedNode.id,
                                  choice.id,
                                  (current) => ({
                                    ...current,
                                    protocolUrl: event.target.value,
                                  }),
                                )
                              }
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <p className="mt-4 text-sm text-ink-soft">
              Оберіть крок для редагування або додайте новий.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
