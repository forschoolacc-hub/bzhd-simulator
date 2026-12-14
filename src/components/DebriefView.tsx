import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  ListChecks,
  RotateCcw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Markdown } from './Markdown';
import { buildReportText } from '../engine/report';
import {
  countOptimalChoices,
  getFinalScore,
  getVerdict,
} from '../engine/simulatorEngine';
import type {
  CertificateRecord,
  ChoiceOutcome,
  Scenario,
  SimulationState,
} from '../types/simulator';
import {
  CERTIFICATE_NAME_CHANGE_LIMIT,
  getRemainingCertificateNameChanges,
  loadCertificateName,
  normalizeHolderName,
  saveCertificateName,
} from '../utils/certificate';

interface DebriefViewProps {
  scenario: Scenario;
  state: SimulationState;
  disclaimer: string;
  existingCertificate?: CertificateRecord | null;
  onOpenExistingCertificate?: () => void;
  onRetry: () => void;
  onChooseOther: () => void;
  onOpenCertificate: (name: string) => void;
}

interface OutcomeStyle {
  label: string;
  icon: LucideIcon;
  badge: string;
  cardBorder: string;
  deltaText: string;
}

const OUTCOME_STYLES: Record<ChoiceOutcome, OutcomeStyle> = {
  optimal: {
    label: 'Правильна дія',
    icon: CheckCircle2,
    badge: 'border-ok-border bg-ok-bg text-ok-text',
    cardBorder: 'border-line-strong',
    deltaText: 'text-ok-text',
  },
  suboptimal: {
    label: 'Неоптимально',
    icon: AlertTriangle,
    badge: 'border-warn-border bg-warn-bg text-warn-text',
    cardBorder: 'border-warn-border',
    deltaText: 'text-warn-text',
  },
  critical_error: {
    label: 'Критична помилка',
    icon: XCircle,
    badge: 'border-err-border bg-err-bg text-err-text',
    cardBorder: 'border-err-border',
    deltaText: 'text-err-text',
  },
};

function formatDelta(delta: number): string {
  if (delta === 0) {
    return '0%';
  }
  return `${delta > 0 ? '+' : '−'}${Math.abs(delta)}%`;
}

function scoreStyles(score: number): { badge: string; number: string } {
  if (score >= 80) {
    return {
      badge: 'border-ok-border bg-ok-bg text-ok-text',
      number: 'text-ok-text',
    };
  }
  if (score >= 50) {
    return {
      badge: 'border-warn-border bg-warn-bg text-warn-text',
      number: 'text-warn-text',
    };
  }
  return {
    badge: 'border-err-border bg-err-bg text-err-text',
    number: 'text-err-text',
  };
}

export function DebriefView({
  scenario,
  state,
  disclaimer,
  existingCertificate = null,
  onOpenExistingCertificate,
  onRetry,
  onChooseOther,
  onOpenCertificate,
}: DebriefViewProps) {
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'error'>(
    'idle',
  );
  const [certificateName, setCertificateName] = useState(() =>
    loadCertificateName(),
  );
  const [certificateError, setCertificateError] = useState<string | null>(
    null,
  );

  function handleCertificateSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = normalizeHolderName(certificateName);
    if (name.length < 2) {
      setCertificateError(
        'Впишіть ім’я (щонайменше 2 символи), щоб сформувати сертифікат.',
      );
      return;
    }
    if (name.length > 80) {
      setCertificateError('Ім’я занадто довге (до 80 символів).');
      return;
    }
    saveCertificateName(name);
    setCertificateError(null);
    onOpenCertificate(name);
  }

  useEffect(() => {
    if (copyStatus !== 'copied') {
      return;
    }
    const timer = window.setTimeout(() => setCopyStatus('idle'), 2500);
    return () => window.clearTimeout(timer);
  }, [copyStatus]);

  const score = getFinalScore(state);
  const verdict = getVerdict(score);
  const styles = scoreStyles(score);
  const optimalCount = countOptimalChoices(state);
  const markerPosition = Math.max(0, Math.min(100, score));

  async function handleCopyReport() {
    const report = buildReportText(scenario, state, new Date(), disclaimer);
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(report);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = report;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.top = '0';
        textarea.style.left = '0';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.focus();
        textarea.select();
        const copied = document.execCommand('copy');
        document.body.removeChild(textarea);
        if (!copied) {
          throw new Error('Не вдалося скопіювати текст');
        }
      }
      setCopyStatus('copied');
    } catch {
      setCopyStatus('error');
    }
  }

  const actionButton =
    'inline-flex min-h-[52px] items-center justify-center gap-2 rounded-sm border px-4 py-3 font-mono text-[11px] font-semibold uppercase tracking-[0.1em] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust focus-visible:ring-offset-2 focus-visible:ring-offset-paper sm:text-xs';

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-6 sm:py-9">
      <p className="eyebrow">
        Післядійовий розбір · <Markdown inline text={scenario.shortTitle} />
      </p>
      <h1 className="mt-2 font-serif text-3xl font-bold tracking-tight text-ink sm:text-4xl">
        Результат симуляції
      </h1>
      <div className="mt-2 text-sm leading-relaxed text-ink-soft sm:text-base">
        <Markdown inline text={scenario.title} />
      </div>

      {/* Score summary */}
      <section className="mt-5 overflow-hidden rounded-sm border border-line-strong bg-sheet shadow-[4px_4px_0_#d9d2c3]">
        <div className="grid gap-5 p-5 sm:grid-cols-[auto_1fr] sm:items-center sm:gap-8 sm:p-6">
          <div className="flex items-end gap-1.5 border-b border-line pb-4 sm:border-b-0 sm:border-r sm:pb-0 sm:pr-7">
            <span
              className={`font-serif text-6xl font-bold leading-none tracking-tight tabular-nums sm:text-7xl ${styles.number}`}
            >
              {score}
            </span>
            <span className="pb-1 font-mono text-sm font-semibold text-ink-soft">
              /100
            </span>
          </div>

          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className={`inline-flex items-center gap-1.5 rounded-sm border px-3 py-1.5 font-mono text-xs font-bold uppercase tracking-[0.08em] ${styles.badge}`}
              >
                {state.status === 'success' ? (
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <XCircle className="h-4 w-4" aria-hidden="true" />
                )}
                {verdict.label}
              </span>
              <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-soft">
                {state.status === 'success'
                  ? 'Сценарій завершено'
                  : 'Критична поразка'}
              </span>
            </div>
            <p className="mt-2.5 text-sm leading-relaxed text-ink-soft">
              {verdict.description}
            </p>

            <div className="mt-5">
              <div className="relative mx-1.5">
                <div
                  className="flex h-3 w-full gap-px overflow-hidden border border-ink bg-paper"
                  role="img"
                  aria-label={`Шкала результату: ${score} зі 100`}
                >
                  <div className="h-full w-[50%] bg-err-border" />
                  <div className="h-full w-[30%] bg-warn-border" />
                  <div className="h-full w-[20%] bg-ok-border" />
                </div>
                <div
                  className="absolute top-1/2 h-6 w-1.5 -translate-x-1/2 -translate-y-1/2 border border-sheet bg-ink"
                  style={{ left: `${markerPosition}%` }}
                  aria-hidden="true"
                />
              </div>
              <div className="relative mt-2 h-4 font-mono text-[10px] font-medium text-ink-soft">
                <span className="absolute left-0">0</span>
                <span className="absolute left-1/2 -translate-x-1/2">50</span>
                <span className="absolute left-[80%] -translate-x-1/2">80</span>
                <span className="absolute right-0">100</span>
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 divide-x divide-line border-t border-line bg-[#f4efe4]">
          <div className="p-3 sm:p-4">
            <p className="flex items-center gap-1 font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-ink-soft">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Безпека
            </p>
            <p className="mt-1 font-mono text-base font-bold tabular-nums text-ink sm:text-lg">
              {state.safety}%
            </p>
          </div>
          <div className="p-3 sm:p-4">
            <p className="flex items-center gap-1 font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-ink-soft">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              Час
            </p>
            <p className="mt-1 font-mono text-base font-bold tabular-nums text-ink sm:text-lg">
              {state.elapsedMin} хв
            </p>
          </div>
          <div className="p-3 sm:p-4">
            <p className="flex items-center gap-1 font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-ink-soft">
              <ListChecks className="h-3.5 w-3.5" aria-hidden="true" />
              Оптимально
            </p>
            <p className="mt-1 font-mono text-base font-bold tabular-nums text-ink sm:text-lg">
              {optimalCount} / {state.history.length}
            </p>
          </div>
        </div>

        {state.status === 'failed' && (
          <div
            role="alert"
            className="m-4 flex items-start gap-2.5 rounded-sm border border-err-border bg-err-bg p-3.5 text-sm leading-relaxed text-err-text sm:m-5"
          >
            <AlertTriangle
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            <span>
              <span className="font-bold">
                {state.endReason === 'safety_depleted'
                  ? 'Індекс безпеки досяг 0% — симуляцію завершено достроково. '
                  : 'Симуляцію завершено критичною помилкою. '}
              </span>
              <Markdown inline text={scenario.failureExplanation} />
            </span>
          </div>
        )}
      </section>

      {/* Actions */}
      <div className="mt-5 grid gap-3 sm:flex sm:flex-wrap">
        <button
          type="button"
          onClick={onRetry}
          className={`${actionButton} border-ink bg-ink text-sheet hover:border-rust hover:bg-rust`}
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          Пройти ще раз
        </button>
        <button
          type="button"
          onClick={onChooseOther}
          className={`${actionButton} border-line-strong bg-sheet text-ink hover:border-ink hover:bg-[#e9e3d7]`}
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Обрати інший сценарій
        </button>
        <button
          type="button"
          onClick={handleCopyReport}
          className={`${actionButton} border-line-strong bg-sheet text-ink hover:border-ink hover:bg-[#e9e3d7]`}
        >
          {copyStatus === 'copied' ? (
            <Check className="h-4 w-4 text-ok-text" aria-hidden="true" />
          ) : (
            <Copy className="h-4 w-4" aria-hidden="true" />
          )}
          {copyStatus === 'copied'
            ? 'Звіт скопійовано'
            : 'Скопіювати короткий звіт'}
        </button>
      </div>
      {copyStatus === 'error' && (
        <p role="alert" className="mt-2 text-sm font-medium text-err-text">
          Не вдалося автоматично скопіювати звіт. Спробуйте ще раз або
          скористайтеся браузером із підтримкою буфера обміну.
        </p>
      )}

      {/* Timeline */}
      <section className="mt-8" aria-labelledby="timeline-heading">
        <div className="flex items-end justify-between gap-2 border-b border-ink pb-2">
          <h2
            id="timeline-heading"
            className="flex items-center gap-2 font-serif text-2xl font-bold text-ink"
          >
            <ListChecks className="h-5 w-5 text-rust" aria-hidden="true" />
            Хронологія рішень
          </h2>
          <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink-soft">
            {state.history.length} записів
          </span>
        </div>

        <ol className="mt-4 space-y-4">
          {state.history.map((record) => {
            const outcomeStyle = OUTCOME_STYLES[record.outcome];
            const OutcomeIcon = outcomeStyle.icon;
            const isMistake = record.outcome !== 'optimal';

            return (
              <li
                key={`${record.nodeId}-${record.chosenChoiceId}`}
                className={`overflow-hidden rounded-sm border bg-sheet shadow-[3px_3px_0_#ddd6c8] ${outcomeStyle.cardBorder}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-[#f4efe4] px-4 py-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center border border-ink bg-ink font-mono text-xs font-bold text-sheet">
                      {record.stepNumber}
                    </span>
                    <h3 className="text-sm font-bold text-ink sm:text-base">
                      <Markdown inline text={record.nodeTitle} />
                    </h3>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-sm border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] ${outcomeStyle.badge}`}
                    >
                      <OutcomeIcon className="h-3.5 w-3.5" aria-hidden="true" />
                      {outcomeStyle.label}
                    </span>
                    <span
                      className={`font-mono text-xs font-bold tabular-nums ${outcomeStyle.deltaText}`}
                    >
                      {formatDelta(record.appliedSafetyDelta)}
                    </span>
                  </div>
                </div>

                <div className="space-y-3 p-4">
                  <div>
                    <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-soft">
                      Ваш вибір
                    </p>
                    <Markdown
                      text={record.chosenText}
                      className="mt-1 text-sm leading-relaxed text-ink"
                    />
                  </div>

                  {isMistake && (
                    <div className="rounded-sm border-l-2 border-ok-border bg-ok-bg p-3">
                      <p className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-ok-text">
                        Правильний алгоритм
                      </p>
                      <Markdown
                        text={record.correctChoiceText}
                        className="mt-1 space-y-1.5 text-sm leading-relaxed text-ok-text"
                      />
                    </div>
                  )}

                  <div>
                    <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-soft">
                      Чому так?
                    </p>
                    <Markdown
                      text={record.feedback}
                      className="mt-1 space-y-1.5 text-sm leading-relaxed text-ink-soft"
                    />
                  </div>

                  <a
                    href={record.protocolUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex items-start justify-between gap-3 rounded-sm border border-line-strong bg-[#f4efe4] px-3 py-2 text-xs leading-relaxed text-ink-soft transition hover:border-rust hover:bg-[#f7e9df] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust focus-visible:ring-offset-2 focus-visible:ring-offset-sheet"
                  >
                    <span className="flex min-w-0 items-start gap-2">
                      <BookOpen
                        className="mt-0.5 h-3.5 w-3.5 shrink-0"
                        aria-hidden="true"
                      />
                      <span>
                        <Markdown inline text={record.protocolRef} />
                      </span>
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-rust group-hover:underline">
                      Відкрити
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </span>
                  </a>
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      {/* Certificate */}
      <section className="mt-8" aria-labelledby="certificate-heading">
        <div className="overflow-hidden rounded-sm border border-ink bg-sheet shadow-[4px_4px_0_#d9d2c3]">
          <div className="flex items-center gap-3 border-b border-line bg-[#f4efe4] px-4 py-3 sm:px-5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center border border-ink bg-ink text-sheet">
              <Award className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-rust">
                Сертифікат
              </p>
              <h2
                id="certificate-heading"
                className="font-serif text-xl font-bold text-ink"
              >
                Мінісертифікат про проходження
              </h2>
            </div>
          </div>

          <div className="p-4 sm:p-5">
            {state.status === 'success' && existingCertificate ? (
              <>
                <p className="text-sm leading-relaxed text-ink-soft">
                  Сертифікат за цей результат уже створено на ім’я{' '}
                  <span className="font-semibold text-ink">
                    {existingCertificate.holderName}
                  </span>
                  . Використано змін імені:{' '}
                  {existingCertificate.nameChangesUsed} з{' '}
                  {existingCertificate.nameChangeLimit}
                  {getRemainingCertificateNameChanges(existingCertificate) > 0
                    ? ` (залишилось ще ${getRemainingCertificateNameChanges(existingCertificate)}).`
                    : ' — ліміт вичерпано.'}
                </p>
                <button
                  type="button"
                  onClick={onOpenExistingCertificate}
                  className="mt-4 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-sm border border-ink bg-ink px-4 py-2.5 font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-sheet transition hover:border-rust hover:bg-rust focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust focus-visible:ring-offset-2 focus-visible:ring-offset-sheet"
                >
                  Відкрити сертифікат
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </>
            ) : state.status === 'success' ? (
              <>
                <p className="text-sm leading-relaxed text-ink-soft">
                  Впишіть своє справжнє ім’я — воно з’явиться в мінісертифікаті
                  разом із назвою пройденого тесту та результатом. Сертифікат
                  можна роздрукувати або зберегти як PDF.
                </p>
                <p className="mt-2 border-l-2 border-warn-border bg-warn-bg px-3 py-2 text-xs leading-relaxed text-warn-text">
                  Ім’я на сертифікаті можна буде змінити лише{' '}
                  {CERTIFICATE_NAME_CHANGE_LIMIT - 1} раз (усього{' '}
                  {CERTIFICATE_NAME_CHANGE_LIMIT} зміни, включно з першою
                  початковою). Коли ліміт вичерпається, для нової зміни імені
                  потрібно буде пройти тест ще раз.
                </p>
                <form
                  className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end"
                  onSubmit={handleCertificateSubmit}
                  noValidate
                >
                  <div className="min-w-0 flex-1">
                    <label
                      htmlFor="certificate-name-input"
                      className="field-label"
                    >
                      Ваше ім’я (як у сертифікаті)
                    </label>
                    <input
                      id="certificate-name-input"
                      type="text"
                      className="field"
                      maxLength={80}
                      autoComplete="name"
                      placeholder="Наприклад, Олена Коваленко"
                      value={certificateName}
                      onChange={(event) => {
                        setCertificateName(event.target.value);
                        if (certificateError) setCertificateError(null);
                      }}
                    />
                  </div>
                  <button
                    type="submit"
                    className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-sm border border-ink bg-ink px-4 py-2.5 font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-sheet transition hover:border-rust hover:bg-rust focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust focus-visible:ring-offset-2 focus-visible:ring-offset-sheet"
                  >
                    Відкрити сертифікат
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </form>
                {certificateError && (
                  <p
                    role="alert"
                    className="mt-2 rounded-sm border border-err-border bg-err-bg px-3 py-2 text-sm leading-relaxed text-err-text"
                  >
                    {certificateError}
                  </p>
                )}
              </>
            ) : (
              <p className="border-l-2 border-line-strong bg-[#f4efe4] pl-3 text-sm leading-relaxed text-ink-soft">
                Сертифікат про проходження доступний після успішного завершення
                сценарію. Спробуйте пройти тест ще раз, щоб отримати
                мінісертифікат зі своїм ім’ям.
              </p>
            )}
          </div>
        </div>
      </section>
    </main>
  );
}
