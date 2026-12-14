import {
  AlertTriangle,
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  FlaskConical,
  HeartPulse,
  ListChecks,
  Radiation,
  Target,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Markdown } from './Markdown';
import type {
  BestResultsMap,
  CertificateRecords,
  Scenario,
  ScenarioCategory,
  ScenarioDifficulty,
} from '../types/simulator';

interface ScenarioLobbyProps {
  scenarios: Scenario[];
  bestResults: BestResultsMap;
  certificates: CertificateRecords;
  onStart: (scenarioId: string) => void;
  onOpenCertificate: (scenarioId: string) => void;
}

const CATEGORY_ICONS: Record<ScenarioCategory, LucideIcon> = {
  chemical: FlaskConical,
  radiation: Radiation,
  march: HeartPulse,
};

const DIFFICULTY_STYLES: Record<ScenarioDifficulty, string> = {
  Базовий: 'border-ok-border bg-ok-bg text-ok-text',
  Середній: 'border-warn-border bg-warn-bg text-warn-text',
  Високий: 'border-err-border bg-err-bg text-err-text',
};

export function ScenarioLobby({
  scenarios,
  bestResults,
  certificates,
  onStart,
  onOpenCertificate,
}: ScenarioLobbyProps) {
  const totalSteps = scenarios.reduce(
    (sum, scenario) => sum + scenario.nodes.length,
    0,
  );

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:py-11">
      <section className="grid gap-8 border-b border-ink pb-8 lg:grid-cols-[1.55fr_1fr] lg:items-end">
        <div>
          <p className="eyebrow">Навчальний посібник · тренажер рішень</p>
          <h1 className="mt-4 max-w-3xl font-serif text-4xl font-bold leading-[1.06] tracking-tight text-ink sm:text-5xl lg:text-6xl">
            Тренуйте рішення до того, як вони знадобляться.
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-ink-soft sm:text-lg">
            Три реалістичні сценарії надзвичайних ситуацій. Читайте обстановку,
            обирайте дію й одразу бачте наслідки кожного кроку — з посиланням
            на офіційний протокол.
          </p>
          <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 font-mono text-[11px] uppercase tracking-[0.12em] text-ink-soft">
            <span>3 сценарії</span>
            <span className="text-line-strong">/</span>
            <span>{totalSteps} кроків</span>
            <span className="text-line-strong">/</span>
            <span>3–5 хв на проходження</span>
          </div>
        </div>

        <aside className="border-l-2 border-rust pl-5">
          <p className="eyebrow text-ink-soft">Як працює тренажер</p>
          <ol className="mt-4 space-y-3">
            {[
              'Оберіть сценарій зі списку нижче.',
              'На кожному кроці обирайте одну з дій — клавішами 1–4 або дотиком.',
              'Читайте розбір «Чому так?» і завершіть сценарій післядійовим звітом.',
            ].map((step, index) => (
              <li key={step} className="flex gap-3 text-sm leading-relaxed text-ink">
                <span className="font-mono text-xs font-bold text-rust">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </aside>
      </section>

      <section className="mt-8" aria-label="Вибір сценарію">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2 className="font-serif text-2xl font-bold tracking-tight text-ink sm:text-3xl">
            Оберіть сценарій
          </h2>
          <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink-soft">
            {String(scenarios.length).padStart(2, '0')} сценарії · фонд завдань
          </span>
        </div>

        <div className="mt-5 grid gap-5 md:grid-cols-3">
          {scenarios.map((scenario, index) => {
            const Icon = CATEGORY_ICONS[scenario.category] ?? FlaskConical;
            const result = bestResults[scenario.id];
            const certificate = certificates[scenario.id];
            const resultStyles = !result
              ? 'border-line bg-paper text-ink-soft'
              : result.bestScore >= 80
                ? 'border-ok-border bg-ok-bg text-ok-text'
                : result.bestScore >= 50
                  ? 'border-warn-border bg-warn-bg text-warn-text'
                  : 'border-err-border bg-err-bg text-err-text';

            return (
              <article
                key={scenario.id}
                className="flex flex-col rounded-sm border border-line-strong bg-sheet shadow-[4px_4px_0_#d9d2c3] transition hover:border-ink hover:shadow-[6px_6px_0_#cfc6b4]"
              >
                <div className="flex items-center justify-between gap-3 border-b border-line bg-[#f4efe4] px-5 py-3">
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-xs font-bold tracking-widest text-rust">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <span className="flex h-9 w-9 items-center justify-center border border-ink bg-sheet text-ink">
                      <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                    </span>
                  </div>
                  <span
                    className={`inline-flex items-center border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] ${DIFFICULTY_STYLES[scenario.difficulty]}`}
                  >
                    {scenario.difficulty}
                  </span>
                </div>

                <div className="flex flex-1 flex-col p-5 sm:p-6">
                  <h3 className="font-serif text-2xl font-bold leading-tight text-ink">
                    <Markdown inline text={scenario.shortTitle} />
                  </h3>
                  <Markdown
                    text={scenario.description}
                    className="mt-3 text-sm leading-relaxed text-ink-soft"
                  />

                  <div className="mt-4 border-l-2 border-line-strong pl-3">
                    <p className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-soft">
                      <Target className="h-3.5 w-3.5" aria-hidden="true" />
                      Мета
                    </p>
                    <Markdown
                      text={scenario.goal}
                      className="mt-1 text-xs leading-relaxed text-ink-soft"
                    />
                  </div>

                  <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-line pt-3 font-mono text-[11px] uppercase tracking-[0.08em] text-ink-soft">
                    <span className="inline-flex items-center gap-1.5">
                      <ListChecks className="h-3.5 w-3.5" aria-hidden="true" />
                      {scenario.nodes.length} кроків
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                      {scenario.estimatedMinutes}
                    </span>
                  </div>

                  <div
                    className={`mt-4 flex items-center gap-2 border px-3 py-2.5 font-mono text-[11px] font-semibold uppercase tracking-[0.06em] ${resultStyles}`}
                  >
                    {result && result.passed ? (
                      <CheckCircle2
                        className="h-3.5 w-3.5 shrink-0"
                        aria-hidden="true"
                      />
                    ) : (
                      <AlertTriangle
                        className="h-3.5 w-3.5 shrink-0"
                        aria-hidden="true"
                      />
                    )}
                    {result ? (
                      <span>
                        Результат: {result.bestScore}/100
                        <span className="ml-1.5 font-normal opacity-75">
                          · спроб: {result.attempts}
                        </span>
                      </span>
                    ) : (
                      <span>Ще не проходився</span>
                    )}
                  </div>

                  {certificate && (
                    <button
                      type="button"
                      onClick={() => onOpenCertificate(scenario.id)}
                      className="mt-4 inline-flex min-h-[46px] w-full items-center justify-between gap-2 rounded-sm border border-line-strong bg-[#f4efe4] px-4 py-2.5 text-left font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-ink transition hover:border-ink hover:bg-[#ebe3d4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust focus-visible:ring-offset-2 focus-visible:ring-offset-sheet"
                    >
                      <span className="inline-flex min-w-0 items-center gap-2">
                        <Award
                          className="h-4 w-4 shrink-0 text-rust"
                          aria-hidden="true"
                        />
                        <span className="truncate">
                          Сертифікат · {certificate.holderName}
                        </span>
                      </span>
                      <ArrowRight
                        className="h-4 w-4 shrink-0"
                        aria-hidden="true"
                      />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onStart(scenario.id)}
                    className="mt-3 inline-flex min-h-[52px] w-full items-center justify-between gap-2 rounded-sm border border-ink bg-ink px-4 py-3 text-left font-mono text-xs font-semibold uppercase tracking-[0.12em] text-sheet transition hover:border-rust hover:bg-rust focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust focus-visible:ring-offset-2 focus-visible:ring-offset-sheet"
                  >
                    {result ? 'Пройти ще раз' : 'Почати сценарій'}
                    <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </main>
  );
}
