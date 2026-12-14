import { useEffect } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  ExternalLink,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { findNode } from '../engine/simulatorEngine';
import { Markdown } from './Markdown';
import type {
  ChoiceOutcome,
  DecisionRecord,
  Scenario,
  SimulationState,
} from '../types/simulator';

interface SimulationViewProps {
  scenario: Scenario;
  state: SimulationState;
  feedback: DecisionRecord | null;
  onChoose: (choiceId: string) => void;
  onContinue: () => void;
  onExit: () => void;
  disabled?: boolean;
}

interface OutcomeStyle {
  label: string;
  icon: LucideIcon;
  header: string;
  text: string;
  border: string;
}

const OUTCOME_STYLES: Record<ChoiceOutcome, OutcomeStyle> = {
  optimal: {
    label: 'Правильна дія',
    icon: CheckCircle2,
    header: 'bg-ok-bg',
    text: 'text-ok-text',
    border: 'border-ok-border',
  },
  suboptimal: {
    label: 'Неоптимально',
    icon: AlertTriangle,
    header: 'bg-warn-bg',
    text: 'text-warn-text',
    border: 'border-warn-border',
  },
  critical_error: {
    label: 'Критична помилка',
    icon: XCircle,
    header: 'bg-err-bg',
    text: 'text-err-text',
    border: 'border-err-border',
  },
};

function formatDelta(delta: number): string {
  if (delta === 0) {
    return '0%';
  }
  return `${delta > 0 ? '+' : '−'}${Math.abs(delta)}%`;
}

function safetyBarClass(safety: number): string {
  if (safety >= 70) {
    return 'bg-moss';
  }
  if (safety >= 40) {
    return 'bg-[#c08a2e]';
  }
  return 'bg-rust';
}

function safetyTextClass(safety: number): string {
  if (safety >= 70) {
    return 'text-ink';
  }
  if (safety >= 40) {
    return 'text-warn-text';
  }
  return 'text-err-text';
}

export function SimulationView({
  scenario,
  state,
  feedback,
  onChoose,
  onContinue,
  onExit,
  disabled = false,
}: SimulationViewProps) {
  const activeNode =
    state.currentNodeId !== null
      ? findNode(scenario, state.currentNodeId)
      : null;

  const title = feedback ? feedback.nodeTitle : (activeNode?.title ?? '');
  const situation = feedback ? feedback.situation : (activeNode?.situation ?? '');
  const environmentCue = feedback
    ? feedback.environmentCue
    : (activeNode?.environmentCue ?? '');
  const displayStep = feedback ? feedback.stepNumber : state.currentStep;
  const choices = activeNode?.choices ?? [];

  useEffect(() => {
    if (disabled) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey) {
        return;
      }
      const target = event.target as HTMLElement | null;
      if (
        target &&
        ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)
      ) {
        return;
      }

      if (feedback) {
        if (
          event.key === 'Enter' &&
          target?.tagName !== 'BUTTON' &&
          target?.tagName !== 'A'
        ) {
          event.preventDefault();
          onContinue();
        }
        return;
      }

      if (!activeNode) {
        return;
      }

      const number = Number(event.key);
      if (
        Number.isInteger(number) &&
        number >= 1 &&
        number <= activeNode.choices.length
      ) {
        event.preventDefault();
        onChoose(activeNode.choices[number - 1].id);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeNode, disabled, feedback, onChoose, onContinue]);

  const outcomeStyle = feedback ? OUTCOME_STYLES[feedback.outcome] : null;
  const OutcomeIcon = outcomeStyle?.icon;

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-5 sm:py-8">
      <div className="mb-4 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onExit}
          className="inline-flex min-h-[40px] items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-soft underline-offset-4 transition hover:text-ink hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust focus-visible:ring-offset-2 focus-visible:ring-offset-paper"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          До сценаріїв
        </button>
        <span className="truncate font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-soft">
          <Markdown inline text={scenario.shortTitle} />
        </span>
      </div>

      {/* HUD */}
      <section
        className="overflow-hidden rounded-sm border border-line-strong bg-sheet shadow-[4px_4px_0_#d9d2c3]"
        aria-label="Панель стану"
      >
        <div className="flex items-center justify-between gap-3 border-b border-line bg-[#f4efe4] px-4 py-2 font-mono text-[11px] uppercase tracking-[0.12em]">
          <span className="font-bold text-ink">
            Крок {displayStep} / {state.totalSteps}
          </span>
          <span className="inline-flex items-center gap-1.5 text-ink-soft">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            {state.elapsedMin} хв
          </span>
        </div>

        <div className="px-4 py-3">
          <div className="mb-2 flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-soft">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Індекс безпеки
            </span>
            <span
              className={`font-mono text-sm font-bold tabular-nums ${safetyTextClass(state.safety)}`}
            >
              {state.safety}%
            </span>
          </div>
          <div
            className="h-2.5 w-full overflow-hidden border border-ink/25 bg-paper"
            role="progressbar"
            aria-label="Індекс безпеки"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={state.safety}
          >
            <div
              className={`h-full transition-[width] duration-500 ${safetyBarClass(state.safety)}`}
              style={{ width: `${state.safety}%` }}
            />
          </div>
        </div>
      </section>

      {/* Situation card */}
      <section className="mt-4 overflow-hidden rounded-sm border border-line-strong bg-sheet shadow-[4px_4px_0_#d9d2c3]">
        <div className="flex items-center gap-2 border-b border-line bg-[#f4efe4] px-5 py-2.5 font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-soft">
          <span className="h-1.5 w-1.5 shrink-0 bg-rust" aria-hidden="true" />
          <Markdown inline text={environmentCue} />
        </div>
        <div className="p-5 sm:p-6">
          <h1 className="font-serif text-2xl font-bold leading-tight tracking-tight text-ink sm:text-3xl">
            <Markdown inline text={title} />
          </h1>
          <Markdown
            text={situation}
            className="mt-3 space-y-2.5 text-base leading-relaxed text-ink sm:text-[17px]"
          />
        </div>
      </section>

      {feedback && outcomeStyle && OutcomeIcon ? (
        <section
          className={`mt-4 overflow-hidden rounded-sm border bg-sheet shadow-[4px_4px_0_#d9d2c3] ${outcomeStyle.border}`}
          role="status"
          aria-live="polite"
        >
          <div
            className={`flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3 sm:px-5 ${outcomeStyle.header} ${outcomeStyle.border}`}
          >
            <span
              className={`inline-flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-[0.1em] ${outcomeStyle.text}`}
            >
              <OutcomeIcon className="h-4 w-4" aria-hidden="true" />
              {outcomeStyle.label}
            </span>
            <span
              className={`inline-flex items-center gap-2 font-mono text-xs font-bold tabular-nums ${outcomeStyle.text}`}
            >
              <span>Безпека: {formatDelta(feedback.appliedSafetyDelta)}</span>
              <span className="font-medium opacity-75">
                · +{feedback.timeCostMin} хв
              </span>
            </span>
          </div>

          <div className="space-y-4 p-4 sm:p-5">
            <div>
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-soft">
                Ваш вибір
              </p>
              <Markdown
                text={feedback.chosenText}
                className="mt-1.5 text-sm leading-relaxed text-ink sm:text-[15px]"
              />
            </div>

            <div>
              <h2 className="font-serif text-lg font-bold text-ink">Чому так?</h2>
              <Markdown
                text={feedback.feedback}
                className="mt-1.5 space-y-2 text-[15px] leading-relaxed text-ink sm:text-base"
              />
            </div>

            <a
              href={feedback.protocolUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-start justify-between gap-3 rounded-sm border border-line-strong bg-[#f4efe4] px-3 py-2.5 text-xs leading-relaxed text-ink transition hover:border-rust hover:bg-[#f7e9df] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust focus-visible:ring-offset-2 focus-visible:ring-offset-sheet sm:text-sm"
            >
              <span className="flex min-w-0 items-start gap-2">
                <BookOpen
                  className="mt-0.5 h-4 w-4 shrink-0 text-ink-soft"
                  aria-hidden="true"
                />
                <span>
                  <span className="block font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-soft">
                    Протокол · джерело
                  </span>
                  <span className="font-medium">
                    <Markdown inline text={feedback.protocolRef} />
                  </span>
                </span>
              </span>
              <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-rust group-hover:underline">
                Відкрити
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            </a>

            {state.status === 'failed' && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-sm border border-err-border bg-err-bg p-3 text-sm leading-relaxed text-err-text"
              >
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
                <span>
                  {state.endReason === 'safety_depleted'
                    ? 'Індекс безпеки досяг 0% — симуляцію завершено достроково. '
                    : 'Сталася критична помилка, яка унеможливила безпечне завершення сценарію. '}
                  <Markdown inline text={scenario.failureExplanation} />
                </span>
              </div>
            )}

            <button
              type="button"
              onClick={onContinue}
              className="inline-flex min-h-[52px] w-full items-center justify-between gap-2 rounded-sm border border-ink bg-ink px-5 py-3 text-left font-mono text-xs font-semibold uppercase tracking-[0.12em] text-sheet transition hover:border-rust hover:bg-rust focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust focus-visible:ring-offset-2 focus-visible:ring-offset-sheet"
            >
              {state.status === 'in_progress'
                ? 'Продовжити'
                : 'Переглянути розбір'}
              <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </button>
          </div>
        </section>
      ) : (
        <div className="mt-4">
          <div className="space-y-3" role="group" aria-label="Варіанти дій">
            {choices.map((choice, index) => (
              <button
                key={choice.id}
                type="button"
                onClick={() => onChoose(choice.id)}
                disabled={disabled}
                className="group flex min-h-[56px] w-full items-start gap-3 rounded-sm border border-line-strong bg-sheet px-4 py-4 text-left text-[15px] font-medium leading-snug text-ink shadow-[3px_3px_0_#ddd6c8] transition hover:border-ink hover:bg-[#f7f2e8] hover:shadow-[4px_4px_0_#cfc6b4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust focus-visible:ring-offset-2 focus-visible:ring-offset-paper disabled:cursor-not-allowed disabled:opacity-60 sm:text-base"
              >
                <span
                  className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center border border-line-strong bg-paper font-mono text-xs font-bold text-ink-soft transition group-hover:border-rust group-hover:bg-rust group-hover:text-sheet"
                  aria-hidden="true"
                >
                  {index + 1}
                </span>
                <span className="flex-1">
                  <Markdown inline text={choice.text} />
                </span>
              </button>
            ))}
          </div>
          <p className="mt-3 text-center font-mono text-[10px] uppercase tracking-[0.12em] text-ink-soft/70">
            Клавіші 1–{choices.length} на комп'ютері
          </p>
        </div>
      )}
    </main>
  );
}
