import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  LogOut,
  RotateCcw,
  Save,
} from 'lucide-react';
import { createDefaultDatabase } from '../db/database';
import type {
  ConnectionTestResult,
  GitHubSyncConfig,
  SaveOutcome,
  SyncActionOutcome,
  SyncStatus,
} from '../db/remoteSync';
import { validateDatabaseDocument } from '../db/validation';
import type {
  DatabaseDocument,
  ReferenceMaterial,
  Scenario,
  SourceItem,
} from '../types/simulator';
import { DatabaseTools } from './editor/DatabaseTools';
import { ReferenceEditor } from './editor/ReferenceEditor';
import { ScenarioEditor } from './editor/ScenarioEditor';
import { SourcesEditor } from './editor/SourcesEditor';
import { SyncSettings } from './editor/SyncSettings';

interface EditorViewProps {
  db: DatabaseDocument;
  onSave: (next: DatabaseDocument) => Promise<SaveOutcome>;
  onExit: () => void;
  onLogout: () => void;
  syncConfig: GitHubSyncConfig | null;
  syncStatus: SyncStatus;
  onSyncConfigChange: (config: GitHubSyncConfig | null) => void;
  onTestConnection: (
    config: GitHubSyncConfig,
  ) => Promise<ConnectionTestResult>;
  onPullRemote: () => Promise<SyncActionOutcome>;
  onPushRemote: (db: DatabaseDocument) => Promise<SyncActionOutcome>;
}

type EditorTab = 'scenarios' | 'reference' | 'sync' | 'database';

export function EditorView({
  db,
  onSave,
  onExit,
  onLogout,
  syncConfig,
  syncStatus,
  onSyncConfigChange,
  onTestConnection,
  onPullRemote,
  onPushRemote,
}: EditorViewProps) {
  const [draft, setDraft] = useState<DatabaseDocument>(() =>
    structuredClone(db),
  );
  const [tab, setTab] = useState<EditorTab>('scenarios');
  const [selectedScenarioId, setSelectedScenarioId] = useState<string>(
    () => db.scenarios[0]?.id ?? '',
  );
  const [selectedNodeId, setSelectedNodeId] = useState<string>(
    () => db.scenarios[0]?.nodes[0]?.id ?? '',
  );
  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<'save' | 'pull' | 'push' | null>(
    null,
  );
  const [isMobileEditing, setIsMobileEditing] = useState(false);

  // На телефоні під час фокусу на текстовому полі ховаємо липку панель
  // збереження, щоб вона разом із хедером не забирала місце над полем.
  useEffect(() => {
    const isTextEditingTarget = (target: EventTarget | null) =>
      target instanceof HTMLElement &&
      target.matches(
        'textarea, input:not([type="checkbox"]):not([type="radio"]):not([type="file"])',
      );

    const update = () => {
      const isMobile = window.matchMedia('(max-width: 767px)').matches;
      setIsMobileEditing(isMobile && isTextEditingTarget(document.activeElement));
    };

    const handleFocusIn = () => update();
    const handleFocusOut = () => {
      window.setTimeout(update, 0);
    };

    window.addEventListener('focusin', handleFocusIn);
    window.addEventListener('focusout', handleFocusOut);
    window.addEventListener('resize', update);
    update();
    return () => {
      window.removeEventListener('focusin', handleFocusIn);
      window.removeEventListener('focusout', handleFocusOut);
      window.removeEventListener('resize', update);
    };
  }, []);

  const dirty = useMemo(
    () => JSON.stringify(draft) !== JSON.stringify(db),
    [draft, db],
  );
  const errors = useMemo(() => validateDatabaseDocument(draft), [draft]);

  function clearMessages() {
    setSavedMessage(null);
    setSaveError(null);
  }

  function handleScenariosChange(scenarios: Scenario[]) {
    clearMessages();
    setDraft((previous) => ({ ...previous, scenarios }));
  }

  function handleSourcesChange(sources: SourceItem[]) {
    clearMessages();
    setDraft((previous) => ({ ...previous, sources }));
  }

  function handleReferenceMaterialsChange(materials: ReferenceMaterial[]) {
    clearMessages();
    setDraft((previous) => ({
      ...previous,
      referenceMaterials: materials,
    }));
  }

  function handleDisclaimerChange(disclaimer: string) {
    clearMessages();
    setDraft((previous) => ({ ...previous, disclaimer }));
  }

  function resolveSelection(nextDb: DatabaseDocument) {
    const firstScenario = nextDb.scenarios[0];
    setSelectedScenarioId(firstScenario?.id ?? '');
    setSelectedNodeId(firstScenario?.nodes[0]?.id ?? '');
  }

  async function persist(
    next: DatabaseDocument,
    successNote: string,
  ): Promise<SaveOutcome> {
    const outcome = await onSave(next);
    setDraft(next);
    clearMessages();

    if (!outcome.localOk) {
      setSaveError(
        'Не вдалося записати базу даних у localStorage. Перевірте налаштування приватності браузера або звільніть місце.',
      );
      if (outcome.remoteError) {
        setSaveError(
          (previous) =>
            `${previous ?? ''} Віддалена база: ${outcome.remoteError}`,
        );
      }
      return outcome;
    }

    let message = successNote;
    if (outcome.remoteSynced) {
      message = `${successNote} Опубліковано у віддалену базу GitHub.`;
    } else if (outcome.remoteSkipped === 'no-token') {
      message = `${successNote} Віддалена база не оновлена: у налаштуваннях синхронізації немає GitHub-токена.`;
    }
    setSavedMessage(message);
    if (outcome.remoteError) {
      setSaveError(
        `Локально збережено, але не вдалося оновити віддалену базу GitHub: ${outcome.remoteError}`,
      );
    }
    return outcome;
  }

  async function handleSave() {
    if (errors.length > 0 || busyAction !== null) {
      return;
    }
    setBusyAction('save');
    try {
      const next: DatabaseDocument = {
        ...draft,
        updatedAt: new Date().toISOString(),
      };
      await persist(next, 'Збережено в локальну базу даних.');
    } finally {
      setBusyAction(null);
    }
  }

  function handleResetDraft() {
    setDraft(structuredClone(db));
    clearMessages();
  }

  function handleExit() {
    if (
      dirty &&
      !window.confirm(
        'Є незбережені зміни. Вийти з редактора без збереження?',
      )
    ) {
      return;
    }
    onExit();
  }

  function handleLogout() {
    if (
      dirty &&
      !window.confirm(
        'Є незбережені зміни. Вийти з акаунта без збереження?',
      )
    ) {
      return;
    }
    onLogout();
  }

  async function handleResetDefaults() {
    if (
      !window.confirm(
        'Відновити початковий матеріал? Усі відредаговані сценарії, кроки, варіанти й джерела буде замінено вбудованими. Найкращі результати буде збережено.',
      )
    ) {
      return;
    }
    setBusyAction('save');
    try {
      const next = createDefaultDatabase(draft.bestResults);
      const outcome = await persist(next, 'Початковий матеріал відновлено.');
      if (outcome.localOk) {
        resolveSelection(next);
      }
    } finally {
      setBusyAction(null);
    }
  }

  async function handleClearResults() {
    if (
      !window.confirm(
        'Очистити найкращі результати для всіх сценаріїв? Цю дію не можна скасувати.',
      )
    ) {
      return;
    }
    setBusyAction('save');
    try {
      const next: DatabaseDocument = {
        ...draft,
        bestResults: {},
        updatedAt: new Date().toISOString(),
      };
      await persist(next, 'Найкращі результати очищено.');
    } finally {
      setBusyAction(null);
    }
  }

  async function handleImport(imported: DatabaseDocument) {
    const next: DatabaseDocument = {
      ...imported,
      updatedAt: new Date().toISOString(),
    };
    setBusyAction('save');
    try {
      const outcome = await persist(next, 'Базу даних імпортовано та збережено.');
      if (outcome.localOk) {
        resolveSelection(next);
      }
    } finally {
      setBusyAction(null);
    }
  }

  async function handlePullRemote() {
    if (
      dirty &&
      !window.confirm(
        'Завантажити віддалену базу з GitHub? Незбережені зміни в редакторі буде втрачено.',
      )
    ) {
      return;
    }
    clearMessages();
    setBusyAction('pull');
    try {
      const outcome = await onPullRemote();
      if (outcome.ok && outcome.db) {
        setDraft(structuredClone(outcome.db));
        resolveSelection(outcome.db);
        setSavedMessage(outcome.message);
      } else {
        setSaveError(outcome.message);
      }
    } finally {
      setBusyAction(null);
    }
  }

  async function handlePushRemote() {
    if (errors.length > 0) {
      setSaveError(
        'Спочатку виправте помилки валідації — некоректну базу не можна публікувати.',
      );
      return;
    }
    clearMessages();
    setBusyAction('push');
    try {
      const outcome = await onPushRemote(draft);
      if (outcome.ok && outcome.db) {
        setDraft(structuredClone(outcome.db));
        resolveSelection(outcome.db);
        setSavedMessage(outcome.message);
      } else {
        setSaveError(outcome.message);
      }
    } finally {
      setBusyAction(null);
    }
  }

  const tabs: { id: EditorTab; label: string }[] = [
    { id: 'scenarios', label: `Сценарії · ${draft.scenarios.length}` },
    {
      id: 'reference',
      label: `Довідка · ${draft.referenceMaterials.length + draft.sources.length}`,
    },
    { id: 'sync', label: 'Синхронізація' },
    { id: 'database', label: 'База даних' },
  ];

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:py-8">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-ink pb-5">
        <div>
          <p className="eyebrow">
            Локальна та віддалена база · редактор наповнення
          </p>
          <h1 className="mt-2 font-serif text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            Редактор матеріалу
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-soft">
            Змінюйте сценарії, кроки, варіанти вибору, посилання на протоколи
            та джерела. Перед збереженням граф перевіряється на цілісність, а
            зміни записуються в локальну копію й, якщо налаштовано GitHub, — у
            віддалену базу.
          </p>
          <p className="mt-2 max-w-2xl border-l-2 border-line-strong pl-3 text-xs leading-relaxed text-ink-soft">
            У текстових полях підтримується базовий Markdown:{' '}
            <code>**жирний**</code>, <code>*курсив*</code>,{' '}
            <code>`код`</code>, <code>[текст](https://…)</code>, списки{' '}
            <code>- </code> або <code>1. </code>, заголовки <code>#</code>.
            Порядок сценаріїв, кроків, варіантів відповідей, довідкових
            матеріалів і джерел змінюйте перетягуванням за ручку з крапками
            (працює мишею й дотиком; на ручці також діють стрілки клавіатури).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExit}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-sm border border-line-strong bg-sheet px-3 py-2 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-ink transition hover:border-ink hover:bg-[#e9e3d7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust focus-visible:ring-offset-2 focus-visible:ring-offset-paper"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            До тренажера
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-sm border border-err-border bg-err-bg px-3 py-2 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-err-text transition hover:border-err-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust focus-visible:ring-offset-2 focus-visible:ring-offset-paper"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            Вийти
          </button>
        </div>
      </div>

      <div
        className="mt-5 flex flex-wrap gap-2 border-b border-line-strong pb-3"
        role="tablist"
        aria-label="Розділи редактора"
      >
        {tabs.map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(item.id)}
              className={`inline-flex min-h-[40px] items-center rounded-sm border px-3 py-2 font-mono text-[11px] font-semibold uppercase tracking-[0.08em] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust focus-visible:ring-offset-2 focus-visible:ring-offset-paper ${
                active
                  ? 'border-ink bg-ink text-sheet'
                  : 'border-line-strong bg-sheet text-ink hover:border-ink hover:bg-[#f4efe4]'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      <div
        className={`sticky top-[65px] z-20 mt-4 ${
          isMobileEditing ? 'hidden md:flex' : 'flex'
        } flex-wrap items-center justify-between gap-3 rounded-sm border border-line-strong bg-sheet/95 p-3 shadow-[3px_3px_0_#d9d2c3] backdrop-blur`}
      >
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[10px] font-semibold uppercase tracking-[0.08em]">
          {errors.length === 0 ? (
            <span className="inline-flex items-center gap-1.5 text-ok-text">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              Валідно · помилок немає
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-err-text">
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
              Помилок: {errors.length}
            </span>
          )}
          {dirty && <span className="text-rust">· є незбережені зміни</span>}
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleResetDraft}
            disabled={!dirty || busyAction !== null}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-sm border border-line-strong bg-sheet px-3 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-ink transition hover:border-ink hover:bg-[#f4efe4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust disabled:cursor-not-allowed disabled:opacity-40"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Скинути зміни
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={!dirty || errors.length > 0 || busyAction !== null}
            title={
              errors.length > 0
                ? 'Спочатку виправте помилки валідації'
                : undefined
            }
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-sm border border-ink bg-ink px-3.5 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-sheet transition hover:border-rust hover:bg-rust focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust focus-visible:ring-offset-2 focus-visible:ring-offset-sheet disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
            {busyAction === 'save' ? 'Збереження…' : 'Зберегти зміни'}
          </button>
        </div>
      </div>

      {savedMessage && (
        <p
          role="status"
          className="mt-3 rounded-sm border border-ok-border bg-ok-bg px-3 py-2 text-sm leading-relaxed text-ok-text"
        >
          {savedMessage}
        </p>
      )}
      {saveError && (
        <p
          role="alert"
          className="mt-3 rounded-sm border border-err-border bg-err-bg px-3 py-2 text-sm leading-relaxed text-err-text"
        >
          {saveError}
        </p>
      )}

      {errors.length > 0 && (
        <div
          role="alert"
          className="mt-3 max-h-44 overflow-y-auto rounded-sm border border-err-border bg-err-bg p-3 text-xs leading-relaxed text-err-text"
        >
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.1em]">
            Помилки валідації — збереження заблоковано
          </p>
          <ul className="mt-1.5 list-disc space-y-1 pl-5">
            {errors.map((error, index) => (
              <li key={`${index}-${error}`}>{error}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-5">
        {tab === 'scenarios' && (
          <ScenarioEditor
            scenarios={draft.scenarios}
            selectedScenarioId={selectedScenarioId}
            selectedNodeId={selectedNodeId}
            onSelectScenario={setSelectedScenarioId}
            onSelectNode={setSelectedNodeId}
            onChange={handleScenariosChange}
          />
        )}
        {tab === 'reference' && (
          <div className="space-y-5">
            <ReferenceEditor
              materials={draft.referenceMaterials}
              disclaimer={draft.disclaimer}
              onChangeMaterials={handleReferenceMaterialsChange}
              onChangeDisclaimer={handleDisclaimerChange}
            />
            <SourcesEditor
              sources={draft.sources}
              onChange={handleSourcesChange}
            />
          </div>
        )}
        {tab === 'sync' && (
          <SyncSettings
            config={syncConfig}
            status={syncStatus}
            busyAction={busyAction === 'save' ? null : busyAction}
            validationBlocked={errors.length > 0}
            onSaveConfig={onSyncConfigChange}
            onTestConnection={onTestConnection}
            onPull={handlePullRemote}
            onPush={handlePushRemote}
          />
        )}
        {tab === 'database' && (
          <DatabaseTools
            draft={draft}
            onResetDefaults={handleResetDefaults}
            onClearResults={handleClearResults}
            onImport={handleImport}
          />
        )}
      </div>
    </main>
  );
}
