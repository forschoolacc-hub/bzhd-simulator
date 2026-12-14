import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import {
  Check,
  Copy,
  Database,
  Download,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { serializeDatabase } from '../../db/database';
import { parseImportedDatabase } from '../../db/validation';
import type { DatabaseDocument } from '../../types/simulator';

interface DatabaseToolsProps {
  draft: DatabaseDocument;
  onResetDefaults: () => void | Promise<void>;
  onClearResults: () => void | Promise<void>;
  onImport: (imported: DatabaseDocument) => void | Promise<void>;
}

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  try {
    return date.toLocaleString('uk-UA', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return value;
  }
}

function downloadTextFile(filename: string, content: string) {
  const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function DatabaseTools({
  draft,
  onResetDefaults,
  onClearResults,
  onImport,
}: DatabaseToolsProps) {
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'error'>(
    'idle',
  );
  const [importError, setImportError] = useState<string | null>(null);
  const [importOk, setImportOk] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (copyStatus !== 'copied') {
      return;
    }
    const timer = window.setTimeout(() => setCopyStatus('idle'), 2500);
    return () => window.clearTimeout(timer);
  }, [copyStatus]);

  const serialized = serializeDatabase(draft);
  const sizeKb = (new Blob([serialized]).size / 1024).toFixed(1);
  const totalNodes = draft.scenarios.reduce(
    (sum, scenario) => sum + scenario.nodes.length,
    0,
  );
  const totalChoices = draft.scenarios.reduce(
    (sum, scenario) =>
      sum + scenario.nodes.reduce((nodeSum, node) => nodeSum + node.choices.length, 0),
    0,
  );
  const resultsCount = Object.keys(draft.bestResults).length;

  async function handleCopyJson() {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(serialized);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = serialized;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(textarea);
        if (!ok) {
          throw new Error('copy failed');
        }
      }
      setCopyStatus('copied');
    } catch {
      setCopyStatus('error');
    }
  }

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }
    try {
      const text = await file.text();
      const imported = parseImportedDatabase(text);
      if (
        !window.confirm(
          'Імпортувати базу даних із файлу? Поточні сценарії, джерела та найкращі результати буде замінено імпортованими даними.',
        )
      ) {
        return;
      }
      await onImport(imported);
      setImportError(null);
      setImportOk(
        `Імпортовано: ${imported.scenarios.length} сценаріїв, ${imported.sources.length} джерел.`,
      );
    } catch (error) {
      setImportOk(null);
      setImportError(
        error instanceof Error
          ? error.message
          : 'Не вдалося прочитати файл бази даних.',
      );
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  }

  const buttonClass =
    'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-sm border px-3.5 py-2.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust focus-visible:ring-offset-2 focus-visible:ring-offset-sheet';

  return (
    <div className="space-y-5">
      <section className="border border-line-strong bg-sheet p-4 shadow-[3px_3px_0_#d9d2c3] sm:p-5">
        <div className="flex items-center gap-2.5 border-b border-line pb-3">
          <Database className="h-5 w-5 text-rust" aria-hidden="true" />
          <div>
            <h2 className="font-serif text-xl font-bold text-ink">
              Локальна база даних
            </h2>
            <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink-soft">
              один JSON-документ · localStorage · без бекенда
            </p>
          </div>
        </div>

        <dl className="mt-4 grid grid-cols-2 gap-px border border-line bg-line sm:grid-cols-3">
          {[
            ['Сценаріїв', String(draft.scenarios.length)],
            ['Кроків', String(totalNodes)],
            ['Варіантів вибору', String(totalChoices)],
            ['Джерел', String(draft.sources.length)],
            ['Збережених результатів', String(resultsCount)],
            ['Розмір JSON', `${sizeKb} КБ`],
          ].map(([label, value]) => (
            <div key={label} className="bg-[#f7f3ea] p-3">
              <dt className="font-mono text-[10px] uppercase tracking-[0.1em] text-ink-soft">
                {label}
              </dt>
              <dd className="mt-1 font-serif text-xl font-bold text-ink">
                {value}
              </dd>
            </div>
          ))}
        </dl>

        <p className="mt-3 font-mono text-[10px] uppercase tracking-[0.1em] text-ink-soft">
          Оновлено: {formatDate(draft.updatedAt)} · schema v{draft.schemaVersion}
        </p>

        <div className="mt-4 space-y-2 text-sm leading-relaxed text-ink-soft">
          <p>
            Уся інформація — сценарії, кроки, варіанти, джерела й найкращі
            результати — зберігається в одному записі{' '}
            <code className="rounded-sm border border-line bg-[#f4efe4] px-1.5 py-0.5 font-mono text-[11px] text-ink">
              bzhd-simulator:db:v2
            </code>{' '}
            у localStorage вашого браузера. Сервер не потрібен, тому застосунок
            працює на GitHub Pages, Vercel, Netlify або будь-якому статичному
            хостингу.
          </p>
          <p>
            На задеплоєному сайті зміни з редактора зберігаються лише у
            вашому браузері. Щоб опублікувати відредагований матеріал для всіх
            відвідувачів, експортуйте файл <code>bzhd-data.json</code>,
            покладіть його в папку <code>public/</code> проєкту (замінивши
            наявний) і виконайте <code>npm run build</code> перед публікацією.
          </p>
        </div>
      </section>

      <section className="border border-line-strong bg-sheet p-4 shadow-[3px_3px_0_#d9d2c3] sm:p-5">
        <h2 className="font-serif text-xl font-bold text-ink">
          Експорт, імпорт і публікація
        </h2>
        <p className="mt-1 text-sm leading-relaxed text-ink-soft">
          Експорт — це резервна копія й водночас файл для публікації. Імпорт
          приймає JSON, створений цим редактором, перевіряє цілісність графа й
          одразу зберігає базу.
        </p>

        <div className="mt-4 flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() =>
              downloadTextFile(
                `bzhd-simulator-backup-${new Date().toISOString().slice(0, 10)}.json`,
                serialized,
              )
            }
            className={`${buttonClass} border-ink bg-ink text-sheet hover:border-rust hover:bg-rust`}
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Завантажити резервну копію
          </button>
          <button
            type="button"
            onClick={() => downloadTextFile('bzhd-data.json', serialized)}
            className={`${buttonClass} border-rust bg-[#f7e9df] text-rust hover:bg-rust hover:text-sheet`}
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Завантажити bzhd-data.json
          </button>
          <button
            type="button"
            onClick={handleCopyJson}
            className={`${buttonClass} border-line-strong bg-sheet text-ink hover:border-ink hover:bg-[#f4efe4]`}
          >
            {copyStatus === 'copied' ? (
              <Check className="h-4 w-4 text-ok-text" aria-hidden="true" />
            ) : (
              <Copy className="h-4 w-4" aria-hidden="true" />
            )}
            {copyStatus === 'copied' ? 'JSON скопійовано' : 'Скопіювати JSON'}
          </button>
        </div>
        {copyStatus === 'error' && (
          <p role="alert" className="mt-2 text-sm font-medium text-err-text">
            Не вдалося скопіювати JSON у буфер обміну. Скористайтеся
            завантаженням файлу.
          </p>
        )}

        <div className="mt-5 border-t border-line pt-4">
          <label htmlFor="import-db-file" className="field-label">
            Імпорт бази даних із файлу .json
          </label>
          <input
            ref={fileInputRef}
            id="import-db-file"
            type="file"
            accept="application/json,.json"
            onChange={handleFileChange}
            className="block min-h-[44px] w-full max-w-md py-1 text-sm text-ink-soft file:mr-3 file:min-h-[44px] file:cursor-pointer file:rounded-sm file:border file:border-line-strong file:bg-sheet file:px-3 file:py-3 file:font-mono file:text-[10px] file:font-semibold file:uppercase file:tracking-[0.08em] file:text-ink hover:file:border-ink hover:file:bg-[#f4efe4]"
          />
          {importOk && (
            <p
              role="status"
              className="mt-3 rounded-sm border border-ok-border bg-ok-bg px-3 py-2 text-sm text-ok-text"
            >
              {importOk}
            </p>
          )}
          {importError && (
            <p
              role="alert"
              className="mt-3 rounded-sm border border-err-border bg-err-bg px-3 py-2 text-sm leading-relaxed text-err-text"
            >
              {importError}
            </p>
          )}
        </div>
      </section>

      <section className="border border-err-border bg-[#f9f1ed] p-4 sm:p-5">
        <h2 className="font-serif text-xl font-bold text-ink">
          Скидання та очищення
        </h2>
        <p className="mt-1 text-sm leading-relaxed text-ink-soft">
          Ці дії одразу змінюють локальну базу даних. Перед скиданням варто
          зробити резервну копію.
        </p>
        <div className="mt-4 flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={onClearResults}
            disabled={resultsCount === 0}
            className={`${buttonClass} border-line-strong bg-sheet text-ink hover:border-ink hover:bg-[#f4efe4] disabled:cursor-not-allowed disabled:opacity-45`}
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Очистити найкращі результати
          </button>
          <button
            type="button"
            onClick={onResetDefaults}
            className={`${buttonClass} border-err-border bg-err-bg text-err-text hover:border-err-text`}
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Відновити початковий матеріал
          </button>
        </div>
      </section>
    </div>
  );
}
