import { useEffect, useState } from 'react';
import { ArrowLeft, Award, Home, Printer, RefreshCw, Save } from 'lucide-react';
import { Markdown } from './Markdown';
import type { CertificateRecord } from '../types/simulator';
import {
  buildCertificateNumber,
  formatCertificateDate,
  getRemainingCertificateNameChanges,
  normalizeHolderName,
  type CertificateNameChangeResult,
} from '../utils/certificate';

interface CertificateViewProps {
  certificate: CertificateRecord;
  disclaimer: string;
  backLabel: string;
  canRetake: boolean;
  onBack: () => void;
  onHome: () => void;
  onSaveName: (name: string) => CertificateNameChangeResult;
  onRetake: () => void;
}

export function CertificateView({
  certificate,
  disclaimer,
  backLabel,
  canRetake,
  onBack,
  onHome,
  onSaveName,
  onRetake,
}: CertificateViewProps) {
  const [nameDraft, setNameDraft] = useState(certificate.holderName);
  const [nameMessage, setNameMessage] = useState<string | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);

  useEffect(() => {
    setNameDraft(certificate.holderName);
    setNameMessage(null);
    setNameError(null);
    // Скидаємо чернетку лише при відкритті іншого сертифіката;
    // після збереження імені повідомлення про успіх має залишатися видимим.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [certificate.scenarioId]);

  const displayName =
    normalizeHolderName(certificate.holderName) || 'Ім’я учасника';
  const changesLeft = getRemainingCertificateNameChanges(certificate);
  const issuedAt = new Date(certificate.issuedAt);
  const issuedDate = formatCertificateDate(issuedAt);
  const certificateNumber = buildCertificateNumber(
    certificate.scenarioId,
    issuedAt,
  );
  const normalizedDraft = normalizeHolderName(nameDraft);
  const nameDirty =
    normalizedDraft.toLowerCase() !==
    normalizeHolderName(certificate.holderName).toLowerCase();
  const canSaveName =
    changesLeft > 0 &&
    nameDirty &&
    normalizedDraft.length >= 2 &&
    normalizedDraft.length <= 80;

  useEffect(() => {
    if (!nameMessage) {
      return;
    }
    const timer = window.setTimeout(() => setNameMessage(null), 4000);
    return () => window.clearTimeout(timer);
  }, [nameMessage]);

  function handleSaveName() {
    if (changesLeft <= 0) {
      setNameError(
        'Ліміт змін імені вичерпано (2 з 2). Щоб змінити ім’я, пройдіть тест ще раз.',
      );
      return;
    }
    const result = onSaveName(nameDraft);
    if (!result.ok || !result.certificate) {
      setNameError(result.error ?? 'Не вдалося змінити ім’я.');
      setNameMessage(null);
      return;
    }
    setNameDraft(result.certificate.holderName);
    setNameError(null);
    const left = getRemainingCertificateNameChanges(result.certificate);
    setNameMessage(
      left > 0
        ? `Ім’я змінено. Використано ${result.certificate.nameChangesUsed} з ${result.certificate.nameChangeLimit} змін; залишилось ще ${left}.`
        : `Ім’я змінено. Використано ${result.certificate.nameChangesUsed} з ${result.certificate.nameChangeLimit} змін — ліміт вичерпано. Для нової зміни імені пройдіть тест ще раз.`,
    );
  }

  const controlButton =
    'inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-sm border px-3 py-2 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust focus-visible:ring-offset-2 focus-visible:ring-offset-paper disabled:cursor-not-allowed disabled:opacity-40';

  return (
    <div className="min-h-screen bg-paper">
      <main className="mx-auto w-full max-w-4xl px-4 py-6 sm:py-10">
        <div className="no-print mb-5 space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onBack}
                className={`${controlButton} border-line-strong bg-sheet text-ink hover:border-ink hover:bg-[#e9e3d7]`}
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                {backLabel}
              </button>
              <button
                type="button"
                onClick={onHome}
                className={`${controlButton} border-line-strong bg-sheet text-ink hover:border-ink hover:bg-[#e9e3d7]`}
              >
                <Home className="h-3.5 w-3.5" aria-hidden="true" />
                На головну
              </button>
            </div>

            <div className="flex flex-wrap items-end gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className={`${controlButton} border-ink bg-ink text-sheet hover:border-rust hover:bg-rust`}
              >
                <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                Надрукувати / PDF
              </button>
            </div>
          </div>

          <div className="rounded-sm border border-line-strong bg-sheet p-4 shadow-[3px_3px_0_#d9d2c3]">
            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
              <div className="min-w-0 flex-1 sm:max-w-md">
                <label htmlFor="certificate-edit-name" className="field-label">
                  Ім’я в сертифікаті
                </label>
                <input
                  id="certificate-edit-name"
                  className="field"
                  maxLength={80}
                  placeholder="Впишіть ім’я"
                  value={nameDraft}
                  disabled={changesLeft === 0}
                  onChange={(event) => {
                    setNameDraft(event.target.value);
                    if (nameError) setNameError(null);
                  }}
                />
              </div>
              <button
                type="button"
                onClick={handleSaveName}
                disabled={!canSaveName}
                style={{ minHeight: 44 }}
                title={
                  changesLeft === 0
                    ? 'Ліміт змін імені вичерпано — пройдіть тест ще раз'
                    : !nameDirty
                      ? 'Ім’я не змінювалося'
                      : undefined
                }
                className={`${controlButton} border-ink bg-ink text-sheet hover:border-rust hover:bg-rust`}
              >
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                Зберегти ім’я
              </button>
              {changesLeft === 0 && canRetake && (
                <button
                  type="button"
                  onClick={onRetake}
                  className={`${controlButton} border-rust bg-[#f7e9df] text-rust hover:bg-rust hover:text-sheet`}
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  Пройти тест ще раз
                </button>
              )}
            </div>

            <p className="mt-2 font-mono text-[10px] uppercase leading-relaxed tracking-[0.08em] text-ink-soft/85">
              {changesLeft > 0
                ? `У сертифікаті використано змін: ${certificate.nameChangesUsed} з ${certificate.nameChangeLimit} · залишилось: ${changesLeft}. Перше введення імені вже враховано.`
                : `Ліміт змін імені вичерпано (${certificate.nameChangesUsed} з ${certificate.nameChangeLimit}). Щоб змінити ім’я, пройдіть цей тест ще раз.`}
            </p>
            {nameMessage && (
              <p
                role="status"
                className="mt-3 rounded-sm border border-ok-border bg-ok-bg px-3 py-2 text-sm leading-relaxed text-ok-text"
              >
                {nameMessage}
              </p>
            )}
            {nameError && (
              <p
                role="alert"
                className="mt-3 rounded-sm border border-err-border bg-err-bg px-3 py-2 text-sm leading-relaxed text-err-text"
              >
                {nameError}
              </p>
            )}
          </div>
        </div>

        <section
          className="certificate-sheet relative overflow-hidden rounded-sm border-2 border-ink bg-[#fffdf7] p-2 shadow-[8px_8px_0_#cfc6b4] sm:p-3"
          aria-label="Сертифікат про проходження навчального тесту"
        >
          <div className="relative overflow-hidden border border-ink/45 px-5 py-8 sm:px-12 sm:py-11">
            <span
              className="pointer-events-none absolute -right-6 -top-8 select-none font-serif text-[13rem] font-bold leading-none text-ink/[0.035] sm:text-[18rem]"
              aria-hidden="true"
            >
              БЖД
            </span>
            <div
              className="absolute inset-x-0 top-0 h-1 bg-rust"
              aria-hidden="true"
            />

            <header className="relative flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center border-2 border-ink bg-ink font-mono text-sm font-bold tracking-tight text-sheet">
                  БЖД
                </span>
                <div>
                  <p className="font-serif text-base font-bold leading-tight text-ink">
                    БЖД-Симулятор
                  </p>
                  <p className="mt-0.5 max-w-xs font-mono text-[9px] uppercase leading-snug tracking-[0.12em] text-ink-soft">
                    Безпека життєдіяльності та цивільний захист
                  </p>
                </div>
              </div>
              <div className="text-right font-mono text-[10px] uppercase leading-relaxed tracking-[0.1em] text-ink-soft">
                <p className="font-semibold text-ink">№ {certificateNumber}</p>
                <p>{issuedDate}</p>
              </div>
            </header>

            <div className="relative mt-8 text-center sm:mt-10">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-rust">
                Сертифікат про проходження
              </p>
              <p className="mt-5 text-xs uppercase tracking-[0.14em] text-ink-soft sm:text-sm">
                Цей сертифікат підтверджує, що
              </p>
              <p className="mx-auto mt-3 max-w-2xl break-words px-2 font-serif text-4xl font-bold leading-tight text-ink sm:text-5xl">
                {displayName}
              </p>
              <div
                className="mx-auto mt-4 h-px w-48 bg-line-strong"
                aria-hidden="true"
              />
              <p className="mt-4 text-base text-ink-soft sm:text-lg">
                успішно пройшов(ла) навчальний тест
              </p>
              <p className="mx-auto mt-2 max-w-2xl font-serif text-xl font-bold leading-snug text-ink sm:text-2xl">
                «
                <Markdown inline text={certificate.scenarioTitle} />
                »
              </p>
            </div>

            <div className="relative mt-8 grid grid-cols-1 divide-y divide-ink/20 border-y border-ink/30 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
              <div className="px-3 py-3 text-center sm:py-4">
                <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-soft">
                  Результат
                </p>
                <p className="mt-1 font-serif text-3xl font-bold tabular-nums text-ink">
                  {certificate.score}
                  <span className="font-mono text-sm font-semibold text-ink-soft">
                    /100
                  </span>
                </p>
              </div>
              <div className="px-3 py-3 text-center sm:py-4">
                <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-soft">
                  Оцінка
                </p>
                <p className="mt-1.5 font-serif text-lg font-bold leading-snug text-ink sm:text-xl">
                  {certificate.verdictLabel}
                </p>
              </div>
              <div className="px-3 py-3 text-center sm:py-4">
                <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-soft">
                  Дата
                </p>
                <p className="mt-1.5 font-serif text-lg font-bold leading-snug text-ink sm:text-xl">
                  {issuedDate}
                </p>
              </div>
            </div>

            <div className="relative mt-6 flex flex-wrap items-end justify-between gap-5">
              <div className="max-w-lg">
                <div className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-[10px] uppercase tracking-[0.08em] text-ink-soft">
                  <span>Пройдено кроків: {certificate.stepsCompleted}</span>
                  <span>Правильних рішень: {certificate.optimalCount}</span>
                  <span>Час: {certificate.elapsedMin} хв</span>
                </div>
                <Markdown
                  text={disclaimer}
                  className="mt-3 space-y-1.5 text-[11px] italic leading-relaxed text-ink-soft"
                />
              </div>

              <div
                className="-rotate-3 border-2 border-rust px-4 py-2 text-center text-rust"
                aria-hidden="true"
              >
                <Award className="mx-auto h-5 w-5" />
                <p className="mt-1 font-mono text-[9px] font-bold uppercase tracking-[0.14em]">
                  БЖД-Симулятор
                </p>
                <p className="font-mono text-[9px] font-bold uppercase tracking-[0.14em]">
                  Пройдено
                </p>
              </div>
            </div>
          </div>
        </section>

        <p className="no-print mt-4 text-center font-mono text-[10px] uppercase tracking-[0.08em] text-ink-soft/80">
          Натисніть «Надрукувати / PDF», щоб зберегти сертифікат або роздрукувати
          його
        </p>
      </main>
    </div>
  );
}
