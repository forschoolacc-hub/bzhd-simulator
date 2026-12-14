import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cloud,
  CloudDownload,
  CloudUpload,
  ExternalLink,
  RefreshCw,
  Save,
} from 'lucide-react';
import {
  hasEnvSyncConfig,
  hasLocalSyncOverride,
  normalizeSyncConfig,
  validateSyncConfig,
  type ConnectionTestResult,
  type GitHubSyncConfig,
  type SyncStatus,
} from '../../db/remoteSync';

interface SyncSettingsProps {
  config: GitHubSyncConfig | null;
  status: SyncStatus;
  busyAction: 'save' | 'pull' | 'push' | null;
  validationBlocked: boolean;
  onSaveConfig: (config: GitHubSyncConfig | null) => void;
  onTestConnection: (config: GitHubSyncConfig) => Promise<ConnectionTestResult>;
  onPull: () => void;
  onPush: () => void;
}

function formatDateTime(value?: string): string {
  if (!value) {
    return '—';
  }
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

function statusStyles(state: SyncStatus['state']): {
  box: string;
  icon: typeof CheckCircle2;
  label: string;
} {
  switch (state) {
    case 'synced':
      return {
        box: 'border-ok-border bg-ok-bg text-ok-text',
        icon: CheckCircle2,
        label: 'Синхронізовано',
      };
    case 'error':
      return {
        box: 'border-err-border bg-err-bg text-err-text',
        icon: AlertTriangle,
        label: 'Помилка синхронізації',
      };
    case 'pending':
      return {
        box: 'border-warn-border bg-warn-bg text-warn-text',
        icon: AlertTriangle,
        label: 'Є локальні зміни',
      };
    case 'syncing':
      return {
        box: 'border-line-strong bg-[#f4efe4] text-ink',
        icon: RefreshCw,
        label: 'Синхронізація…',
      };
    case 'configured':
      return {
        box: 'border-line-strong bg-[#f4efe4] text-ink',
        icon: Cloud,
        label: 'Віддалену базу налаштовано',
      };
    default:
      return {
        box: 'border-line-strong bg-[#f4efe4] text-ink-soft',
        icon: Cloud,
        label: 'Локальний режим',
      };
  }
}

export function SyncSettings({
  config,
  status,
  busyAction,
  validationBlocked,
  onSaveConfig,
  onTestConnection,
  onPull,
  onPush,
}: SyncSettingsProps) {
  const [form, setForm] = useState({
    owner: config?.owner ?? '',
    repo: config?.repo ?? '',
    branch: config?.branch ?? 'main',
    path: config?.path ?? 'public/bzhd-data.json',
    token: config?.token ?? '',
  });
  const [showToken, setShowToken] = useState(false);
  const [formMessage, setFormMessage] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<ConnectionTestResult | null>(
    null,
  );

  useEffect(() => {
    setForm({
      owner: config?.owner ?? '',
      repo: config?.repo ?? '',
      branch: config?.branch ?? 'main',
      path: config?.path ?? 'public/bzhd-data.json',
      token: config?.token ?? '',
    });
  }, [config]);

  const envConfigured = hasEnvSyncConfig();
  const localOverride = hasLocalSyncOverride();
  const statusStyle = statusStyles(status.state);
  const StatusIcon = statusStyle.icon;

  const candidate = normalizeSyncConfig(form);
  const candidateErrors = validateSyncConfig(candidate);
  const configDirty =
    (config?.owner ?? '') !== candidate.owner ||
    (config?.repo ?? '') !== candidate.repo ||
    (config?.branch ?? 'main') !== candidate.branch ||
    (config?.path ?? 'public/bzhd-data.json') !== candidate.path ||
    (config?.token ?? '') !== candidate.token;

  const buttonClass =
    'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-sm border px-3.5 py-2.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust focus-visible:ring-offset-2 focus-visible:ring-offset-sheet disabled:cursor-not-allowed disabled:opacity-45';

  function handleSaveConfig() {
    setFormMessage(null);
    setFormError(null);
    if (candidateErrors.length > 0) {
      setFormError(candidateErrors.join(' '));
      return;
    }
    onSaveConfig(candidate);
    setFormMessage(
      candidate.token
        ? 'Налаштування збережено. Тепер можна перевірити з’єднання, завантажити базу або публікувати зміни.'
        : 'Налаштування збережено в режимі читання. Щоб публікувати зміни, додайте GitHub-токен із правом Contents: Read and write.',
    );
  }

  async function handleTest() {
    setFormMessage(null);
    setFormError(null);
    setTestResult(null);
    if (candidateErrors.length > 0) {
      setFormError(candidateErrors.join(' '));
      return;
    }
    setTesting(true);
    try {
      const result = await onTestConnection(candidate);
      setTestResult(result);
    } catch (error) {
      setTestResult({
        ok: false,
        exists: false,
        canWrite: false,
        message:
          error instanceof Error
            ? error.message
            : 'Не вдалося перевірити з’єднання з GitHub.',
      });
    } finally {
      setTesting(false);
    }
  }

  function handleClearConfig() {
    setFormMessage(null);
    setFormError(null);
    setTestResult(null);
    onSaveConfig(null);
    setFormMessage(
      envConfigured
        ? 'Локальні налаштування очищено. Знову використовується конфігурація віддаленої бази зі збірки.'
        : 'Віддалену синхронізацію вимкнено. База зберігатиметься лише в цьому браузері.',
    );
  }

  return (
    <div className="space-y-5">
      {/* Current status */}
      <section className="border border-line-strong bg-sheet p-4 shadow-[3px_3px_0_#d9d2c3] sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
          <div className="flex items-center gap-2.5">
            <Cloud className="h-5 w-5 text-rust" aria-hidden="true" />
            <div>
              <h2 className="font-serif text-xl font-bold text-ink">
                Віддалена база даних
              </h2>
              <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink-soft">
                GitHub-репозиторій · спільна база · без окремого сервера
              </p>
            </div>
          </div>
          <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-ink-soft">
            {localOverride
              ? 'налаштування: локальні'
              : envConfigured
                ? 'налаштування: зі збірки'
                : 'налаштування: не задані'}
          </span>
        </div>

        <div
          role="status"
          className={`mt-4 flex items-start gap-2.5 rounded-sm border p-3 text-sm leading-relaxed ${statusStyle.box}`}
        >
          <StatusIcon
            className={`mt-0.5 h-4 w-4 shrink-0 ${status.state === 'syncing' ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <div>
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.1em]">
              {statusStyle.label}
            </p>
            <p className="mt-1">{status.message}</p>
            {status.lastSyncedAt && (
              <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.08em] opacity-80">
                Остання синхронізація: {formatDateTime(status.lastSyncedAt)}
              </p>
            )}
          </div>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-ink-soft">
          Коли віддалену базу налаштовано, застосунок читає сценарії, джерела й
          результати з файлу в GitHub-репозиторії. Якщо у вашому браузері є
          токен, кнопка «Зберегти зміни» одразу комітить оновлений JSON у
          репозиторій — і зміни бачать усі відвідувачі з такою самою
          конфігурацією. Без мережі застосунок працює з локальною копією.
        </p>

        <div className="mt-4 flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={onPull}
            disabled={!config || busyAction !== null}
            title={
              !config
                ? 'Спочатку збережіть налаштування віддаленої бази'
                : undefined
            }
            className={`${buttonClass} border-ink bg-ink text-sheet hover:border-rust hover:bg-rust`}
          >
            <CloudDownload className="h-4 w-4" aria-hidden="true" />
            {busyAction === 'pull'
              ? 'Завантаження…'
              : 'Завантажити з GitHub'}
          </button>
          <button
            type="button"
            onClick={onPush}
            disabled={
              !config ||
              !config.token ||
              busyAction !== null ||
              validationBlocked
            }
            title={
              !config
                ? 'Спочатку збережіть налаштування'
                : !config.token
                  ? 'Для публікації потрібен GitHub-токен'
                  : validationBlocked
                    ? 'Спочатку виправте помилки валідації'
                    : undefined
            }
            className={`${buttonClass} border-rust bg-[#f7e9df] text-rust hover:bg-rust hover:text-sheet`}
          >
            <CloudUpload className="h-4 w-4" aria-hidden="true" />
            {busyAction === 'push'
              ? 'Публікація…'
              : 'Опублікувати поточну базу'}
          </button>
        </div>
        {config && (
          <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.08em] text-ink-soft">
            Активна віддалена база: {config.owner}/{config.repo} · гілка{' '}
            {config.branch} · {config.path}
          </p>
        )}
      </section>

      {/* Config form */}
      <section className="border border-line-strong bg-sheet p-4 shadow-[3px_3px_0_#d9d2c3] sm:p-5">
        <h2 className="font-serif text-xl font-bold text-ink">
          Підключення GitHub-репозиторію
        </h2>
        <p className="mt-1 text-sm leading-relaxed text-ink-soft">
          Один репозиторій зберігає один файл <code>bzhd-data.json</code>. Він
          може бути як окремим репозиторієм, так і тим самим репозиторієм, у
          якому лежить сайт для GitHub Pages.
        </p>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="sync-owner" className="field-label">
              Власник репозиторію (owner / логін GitHub)
            </label>
            <input
              id="sync-owner"
              className="field"
              placeholder="наприклад: loggy"
              value={form.owner}
              onChange={(event) =>
                setForm((previous) => ({
                  ...previous,
                  owner: event.target.value,
                }))
              }
            />
          </div>
          <div>
            <label htmlFor="sync-repo" className="field-label">
              Назва репозиторію (repo)
            </label>
            <input
              id="sync-repo"
              className="field"
              placeholder="наприклад: bzhd-simulator"
              value={form.repo}
              onChange={(event) =>
                setForm((previous) => ({
                  ...previous,
                  repo: event.target.value,
                }))
              }
            />
          </div>
          <div>
            <label htmlFor="sync-branch" className="field-label">
              Гілка (branch)
            </label>
            <input
              id="sync-branch"
              className="field"
              placeholder="main"
              value={form.branch}
              onChange={(event) =>
                setForm((previous) => ({
                  ...previous,
                  branch: event.target.value,
                }))
              }
            />
          </div>
          <div>
            <label htmlFor="sync-path" className="field-label">
              Шлях до файлу бази в репозиторії
            </label>
            <input
              id="sync-path"
              className="field"
              placeholder="public/bzhd-data.json"
              value={form.path}
              onChange={(event) =>
                setForm((previous) => ({
                  ...previous,
                  path: event.target.value,
                }))
              }
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="sync-token" className="field-label">
              GitHub-токен (fine-grained PAT, право Contents: Read and write)
            </label>
            <div className="flex gap-2">
              <input
                id="sync-token"
                type={showToken ? 'text' : 'password'}
                autoComplete="off"
                spellCheck={false}
                className="field font-mono"
                placeholder="github_pat_… (можна залишити порожнім для читання публічного репозиторію)"
                value={form.token}
                onChange={(event) =>
                  setForm((previous) => ({
                    ...previous,
                    token: event.target.value,
                  }))
                }
              />
              <button
                type="button"
                onClick={() => setShowToken((previous) => !previous)}
                className="shrink-0 rounded-sm border border-line-strong bg-sheet px-3 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-ink-soft transition hover:border-ink hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust"
              >
                {showToken ? 'Сховати' : 'Показати'}
              </button>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-ink-soft">
              Токен зберігається лише в <code>localStorage</code> цього
              браузера й не потрапляє у збірку чи репозиторій. Для публічного
              сайту він потрібен лише вам як редактору; відвідувачам для
              читання достатньо публічної конфігурації зі збірки.
            </p>
          </div>
        </div>

        {candidateErrors.length > 0 && (
          <ul className="mt-3 list-disc space-y-1 rounded-sm border border-warn-border bg-warn-bg px-6 py-2.5 text-xs leading-relaxed text-warn-text">
            {candidateErrors.map((error) => (
              <li key={error}>{error}</li>
            ))}
          </ul>
        )}

        <div className="mt-4 flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={handleSaveConfig}
            disabled={candidateErrors.length > 0}
            className={`${buttonClass} border-ink bg-ink text-sheet hover:border-rust hover:bg-rust`}
          >
            <Save className="h-4 w-4" aria-hidden="true" />
            Зберегти налаштування
          </button>
          <button
            type="button"
            onClick={handleTest}
            disabled={testing || candidateErrors.length > 0}
            className={`${buttonClass} border-line-strong bg-sheet text-ink hover:border-ink hover:bg-[#f4efe4]`}
          >
            <RefreshCw
              className={`h-4 w-4 ${testing ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            {testing ? 'Перевірка…' : 'Перевірити з’єднання'}
          </button>
          <button
            type="button"
            onClick={handleClearConfig}
            className={`${buttonClass} border-line-strong bg-sheet text-ink-soft hover:border-ink hover:bg-[#f4efe4] hover:text-ink`}
          >
            Очистити локальні налаштування
          </button>
        </div>
        {configDirty && (
          <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.08em] text-rust">
            У формі є незбережені налаштування
          </p>
        )}
        {formMessage && (
          <p
            role="status"
            className="mt-3 rounded-sm border border-ok-border bg-ok-bg px-3 py-2 text-sm leading-relaxed text-ok-text"
          >
            {formMessage}
          </p>
        )}
        {formError && (
          <p
            role="alert"
            className="mt-3 rounded-sm border border-err-border bg-err-bg px-3 py-2 text-sm leading-relaxed text-err-text"
          >
            {formError}
          </p>
        )}
        {testResult && (
          <p
            role="status"
            className={`mt-3 flex items-start gap-2 rounded-sm border px-3 py-2 text-sm leading-relaxed ${
              testResult.ok
                ? 'border-ok-border bg-ok-bg text-ok-text'
                : 'border-err-border bg-err-bg text-err-text'
            }`}
          >
            {testResult.ok ? (
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
              />
            ) : (
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
              />
            )}
            <span>{testResult.message}</span>
          </p>
        )}
      </section>

      {/* Setup instructions */}
      <section className="border border-line-strong bg-sheet p-4 shadow-[3px_3px_0_#d9d2c3] sm:p-5">
        <h2 className="font-serif text-xl font-bold text-ink">
          Як підключити спільну базу за 5 хвилин
        </h2>
        <ol className="mt-3 list-decimal space-y-2.5 pl-5 text-sm leading-relaxed text-ink-soft">
          <li>
            Створіть репозиторій на GitHub (публічний, якщо хочете безкоштовний
            GitHub Pages):{' '}
            <a
              href="https://github.com/new"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center gap-1 py-1 font-semibold text-rust underline underline-offset-2 hover:text-rust-dark"
            >
              github.com/new
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
            .
          </li>
          <li>
            Створіть fine-grained personal access token:{' '}
            <a
              href="https://github.com/settings/personal-access-tokens/new"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center gap-1 py-1 font-semibold text-rust underline underline-offset-2 hover:text-rust-dark"
            >
              github.com/settings/personal-access-tokens/new
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
            . У полі Repository access оберіть «Only select repositories» і
            вкажіть потрібний репозиторій. У Permissions → Repository
            permissions → Contents оберіть «Read and write».
          </li>
          <li>
            Заповніть поля вище (owner, repo, branch, path, token), натисніть
            «Зберегти налаштування», а потім «Перевірити з’єднання».
          </li>
          <li>
            Натисніть «Опублікувати поточну базу» — файл{' '}
            <code>bzhd-data.json</code> буде створено або оновлено в
            репозиторії. Після цього його читатимуть усі відвідувачі з
            відповідною конфігурацією.
          </li>
          <li>
            Щоб віддалена база була спільною для всіх відвідувачів сайту (а не
            лише для вашого браузера), задайте публічні змінні збірки{' '}
            <code>VITE_DB_OWNER</code>, <code>VITE_DB_REPO</code>,{' '}
            <code>VITE_DB_BRANCH</code>, <code>VITE_DB_PATH</code> (див.{' '}
            <code>.env.example</code>) і перебудуйте сайт. Токен у змінні
            збірки не додається.
          </li>
        </ol>
        <div className="mt-4 border-l-2 border-warn-border bg-warn-bg px-3 py-2.5 text-xs leading-relaxed text-warn-text">
          Порада для GitHub Pages: якщо сайт збирається через GitHub Actions,
          коміт файлу бази в репозиторій може автоматично запускати
          передеплой. Якщо ні — застосунок читає базу напряму з GitHub вже після
          першого коміту, навіть до перезбирання сторінки.
        </div>
      </section>
    </div>
  );
}
