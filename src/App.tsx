import { useCallback, useEffect, useState } from 'react';
import { getAuthSession, signOut, type AuthSession } from './auth/auth';
import { CertificateView } from './components/CertificateView';
import { DebriefView } from './components/DebriefView';
import { EditorView } from './components/EditorView';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { LoginView } from './components/LoginView';
import { QrModal } from './components/QrModal';
import { ScenarioLobby } from './components/ScenarioLobby';
import { SimulationView } from './components/SimulationView';
import { SourcesModal } from './components/SourcesModal';
import {
  loadDatabase,
  mergeBestResults,
  mergeCertificates,
  parseImportedDatabase,
  persistDatabase,
  saveCertificateRecord,
  updateBestResult,
} from './db/database';
import {
  clearSyncConfig,
  fetchRemoteDatabase,
  loadSyncConfig,
  pushRemoteDatabase,
  saveSyncConfig,
  testGitHubConnection,
  type ConnectionTestResult,
  type GitHubSyncConfig,
  type SaveOutcome,
  type SyncActionOutcome,
  type SyncStatus,
} from './db/remoteSync';
import {
  applyChoice,
  countOptimalChoices,
  createInitialState,
  getFinalScore,
  getVerdict,
} from './engine/simulatorEngine';
import type {
  CertificateRecord,
  DatabaseDocument,
  DecisionRecord,
  SimulationState,
} from './types/simulator';
import {
  applyCertificateNameChange,
  CERTIFICATE_NAME_CHANGE_LIMIT,
  normalizeHolderName,
  type CertificateNameChangeResult,
} from './utils/certificate';

type Screen =
  | 'lobby'
  | 'simulation'
  | 'debrief'
  | 'editor'
  | 'login'
  | 'certificate';
type ModalType = 'qr' | 'sources' | null;

export default function App() {
  const [db, setDb] = useState<DatabaseDocument | null>(null);
  const [authSession, setAuthSession] = useState<AuthSession | null>(() =>
    getAuthSession(),
  );
  const isAuthenticated = authSession !== null;
  const [syncConfig, setSyncConfig] = useState<GitHubSyncConfig | null>(() =>
    loadSyncConfig(),
  );
  const [syncStatus, setSyncStatus] = useState<SyncStatus>({
    state: 'local',
    message: 'Локальна база даних.',
  });
  const [screen, setScreen] = useState<Screen>('lobby');
  const [activeScenarioId, setActiveScenarioId] = useState<string | null>(null);
  const [simState, setSimState] = useState<SimulationState | null>(null);
  const [feedback, setFeedback] = useState<DecisionRecord | null>(null);
  const [viewedCertificate, setViewedCertificate] =
    useState<CertificateRecord | null>(null);
  const [certificateReturnScreen, setCertificateReturnScreen] = useState<
    'debrief' | 'lobby'
  >('debrief');
  const [certificateIssuedForRun, setCertificateIssuedForRun] = useState(false);
  const [modal, setModal] = useState<ModalType>(null);

  // Завантаження бази: спершу віддалена (якщо налаштована), потім локальна копія,
  // а для нового браузера — опублікований знімок bzhd-data.json.
  useEffect(() => {
    let cancelled = false;

    async function bootstrap() {
      const { db: localDb, isFresh } = loadDatabase();
      const config = loadSyncConfig();
      let next = localDb;
      let needsSnapshot = isFresh;
      let status: SyncStatus = config
        ? {
            state: 'configured',
            message: `Віддалена база: ${config.owner}/${config.repo} · гілка ${config.branch} · ${config.path}.`,
          }
        : {
            state: 'local',
            message:
              'Віддалена база не налаштована — дані зберігаються лише в цьому браузері.',
          };

      if (config) {
        try {
          const remote = await fetchRemoteDatabase(config);
          if (remote) {
            needsSnapshot = false;
            // У нового відвідувача (без збереженої локальної бази) віддалена
            // база завжди є джерелом істини, навіть якщо локальний файл
            // щойно створено з поточним часом.
            if (isFresh || remote.db.updatedAt >= localDb.updatedAt) {
              next = {
                ...remote.db,
                bestResults: mergeBestResults(
                  remote.db.bestResults,
                  localDb.bestResults,
                ),
                certificates: mergeCertificates(
                  remote.db.certificates,
                  localDb.certificates,
                ),
              };
              persistDatabase(next);
              status = {
                state: 'synced',
                message: `Завантажено віддалену базу з GitHub (${config.owner}/${config.repo}).`,
                lastSyncedAt: new Date().toISOString(),
              };
            } else {
              status = {
                state: 'pending',
                message:
                  'Локальна база новіша за віддалену. Відкрийте редактор → «Синхронізація», щоб опублікувати зміни.',
              };
            }
          } else {
            status = {
              state: 'configured',
              message:
                'Файл віддаленої бази ще не створено в репозиторії. Відкрийте редактор → «Синхронізація» → «Опублікувати поточну базу».',
            };
          }
        } catch (error) {
          const message =
            error instanceof Error ? error.message : 'невідома помилка';
          status = {
            state: 'error',
            message: `Не вдалося завантажити віддалену базу: ${message}. Працюємо з локальною копією.`,
          };
        }
      }

      if (needsSnapshot) {
        try {
          const response = await fetch('./bzhd-data.json', {
            cache: 'no-store',
          });
          if (response.ok) {
            const snapshot = parseImportedDatabase(await response.text());
            next = {
              ...snapshot,
              bestResults: mergeBestResults(
                snapshot.bestResults,
                localDb.bestResults,
              ),
              certificates: mergeCertificates(
                snapshot.certificates,
                localDb.certificates,
              ),
            };
            persistDatabase(next);
          }
        } catch {
          // Знімок відсутній або пошкоджений — працюємо з вбудованими даними.
        }
      }

      if (!cancelled) {
        setSyncConfig(config);
        setSyncStatus(status);
        setDb(next);
      }
    }

    void bootstrap();
    return () => {
      cancelled = true;
    };
  }, []);

  const activeScenario =
    db && activeScenarioId
      ? db.scenarios.find((scenario) => scenario.id === activeScenarioId)
      : undefined;

  const startScenario = useCallback(
    (scenarioId: string) => {
      if (!db) {
        return;
      }
      const scenario = db.scenarios.find((item) => item.id === scenarioId);
      if (!scenario) {
        return;
      }
      setActiveScenarioId(scenarioId);
      setSimState(createInitialState(scenario));
      setFeedback(null);
      setViewedCertificate(null);
      setCertificateIssuedForRun(false);
      setModal(null);
      setScreen('simulation');
      window.scrollTo({ top: 0, behavior: 'auto' });
    },
    [db],
  );

  const handleChoose = useCallback(
    (choiceId: string) => {
      if (!activeScenario || !simState || simState.status !== 'in_progress') {
        return;
      }
      const nextState = applyChoice(simState, activeScenario, choiceId);
      const record = nextState.history[nextState.history.length - 1] ?? null;
      setSimState(nextState);
      setFeedback(record);
    },
    [activeScenario, simState],
  );

  const handleContinue = useCallback(() => {
    if (!db || !activeScenario || !simState) {
      return;
    }
    if (simState.status === 'in_progress') {
      setFeedback(null);
      window.scrollTo({ top: 0, behavior: 'auto' });
      return;
    }
    const score = getFinalScore(simState);
    const passed = simState.status === 'success' && score >= 50;
    const nextDb = updateBestResult(db, activeScenario.id, score, passed);
    persistDatabase(nextDb);
    setDb(nextDb);
    setFeedback(null);
    setCertificateIssuedForRun(false);
    setScreen('debrief');
    window.scrollTo({ top: 0, behavior: 'auto' });

    if (syncConfig?.token && isAuthenticated && getAuthSession()) {
      setSyncStatus({
        state: 'syncing',
        message: 'Збереження результату у віддаленій базі GitHub…',
      });
      void pushRemoteDatabase(syncConfig, nextDb)
        .then(() => {
          setSyncStatus({
            state: 'synced',
            message: `Результат збережено й синхронізовано з GitHub (${syncConfig.owner}/${syncConfig.repo}).`,
            lastSyncedAt: new Date().toISOString(),
          });
        })
        .catch((error: unknown) => {
          const message =
            error instanceof Error ? error.message : 'невідома помилка';
          setSyncStatus({
            state: 'error',
            message: `Результат збережено локально, але не вдалося оновити GitHub: ${message}`,
          });
        });
    }
  }, [activeScenario, db, isAuthenticated, simState, syncConfig]);

  const goToLobby = useCallback(() => {
    setScreen('lobby');
    setActiveScenarioId(null);
    setSimState(null);
    setFeedback(null);
    setViewedCertificate(null);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  // Якщо сесія редактора завершилася, повертаємо на сторінку входу.
  useEffect(() => {
    if (!authSession) {
      return;
    }
    const timer = window.setInterval(() => {
      if (!getAuthSession()) {
        setAuthSession(null);
        setScreen((current) => (current === 'editor' ? 'login' : current));
      }
    }, 60_000);
    return () => window.clearInterval(timer);
  }, [authSession]);

  const openEditor = useCallback(() => {
    setModal(null);
    const session = getAuthSession();
    if (!session) {
      setAuthSession(null);
      setScreen('login');
      window.scrollTo({ top: 0, behavior: 'auto' });
      return;
    }
    setAuthSession(session);
    setScreen('editor');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const handleLoginSuccess = useCallback((session: AuthSession) => {
    setAuthSession(session);
    setScreen('editor');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const handleLogout = useCallback(() => {
    signOut();
    setAuthSession(null);
    setScreen('login');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const handleOpenCertificate = useCallback(
    (name: string) => {
      if (!db || !activeScenario || !simState) {
        return;
      }
      const normalized = normalizeHolderName(name);
      if (normalized.length < 2) {
        return;
      }

      if (certificateIssuedForRun) {
        const existing = db.certificates?.[activeScenario.id];
        if (existing) {
          setViewedCertificate(existing);
          setCertificateReturnScreen('debrief');
          setScreen('certificate');
          window.scrollTo({ top: 0, behavior: 'auto' });
          return;
        }
      }

      const score = getFinalScore(simState);
      const record: CertificateRecord = {
        scenarioId: activeScenario.id,
        scenarioTitle: activeScenario.title,
        holderName: normalized,
        issuedAt: new Date().toISOString(),
        score,
        verdictLabel: getVerdict(score).label,
        elapsedMin: simState.elapsedMin,
        stepsCompleted: simState.history.length,
        totalSteps: simState.totalSteps,
        optimalCount: countOptimalChoices(simState),
        nameChangesUsed: 1,
        nameChangeLimit: CERTIFICATE_NAME_CHANGE_LIMIT,
      };
      const nextDb = saveCertificateRecord(db, record);
      persistDatabase(nextDb);
      setDb(nextDb);
      setCertificateIssuedForRun(true);
      setViewedCertificate(record);
      setCertificateReturnScreen('debrief');
      setScreen('certificate');
      window.scrollTo({ top: 0, behavior: 'auto' });
    },
    [activeScenario, certificateIssuedForRun, db, simState],
  );

  const handleOpenExistingCertificate = useCallback(() => {
    if (!db || !activeScenario) {
      return;
    }
    const record = db.certificates?.[activeScenario.id];
    if (!record) {
      return;
    }
    setViewedCertificate(record);
    setCertificateReturnScreen('debrief');
    setScreen('certificate');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [activeScenario, db]);

  const handleOpenSavedCertificate = useCallback(
    (scenarioId: string) => {
      if (!db) {
        return;
      }
      const record = db.certificates?.[scenarioId];
      if (!record) {
        return;
      }
      setViewedCertificate(record);
      setCertificateReturnScreen('lobby');
      setScreen('certificate');
      window.scrollTo({ top: 0, behavior: 'auto' });
    },
    [db],
  );

  const handleSaveCertificateName = useCallback(
    (newName: string): CertificateNameChangeResult => {
      if (!db || !viewedCertificate) {
        return { ok: false, error: 'Сертифікат не знайдено.' };
      }
      const current =
        db.certificates?.[viewedCertificate.scenarioId] ?? viewedCertificate;
      const result = applyCertificateNameChange(current, newName);
      if (!result.ok || !result.certificate) {
        return result;
      }
      const nextDb = saveCertificateRecord(db, result.certificate);
      persistDatabase(nextDb);
      setDb(nextDb);
      setViewedCertificate(result.certificate);
      return result;
    },
    [db, viewedCertificate],
  );

  const handleBackToDebrief = useCallback(() => {
    setScreen('debrief');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const handleHeaderHome = useCallback(() => {
    if (screen === 'editor') {
      const ok = window.confirm(
        'Повернутися на головну сторінку? Незбережені зміни в редакторі буде втрачено.',
      );
      if (!ok) {
        return;
      }
    }
    goToLobby();
  }, [goToLobby, screen]);

  const handleSaveDatabase = useCallback(
    async (next: DatabaseDocument): Promise<SaveOutcome> => {
      if (!isAuthenticated || !getAuthSession()) {
        return {
          localOk: false,
          remoteSynced: false,
          remoteSkipped: null,
          remoteError: 'Потрібно увійти до редактора, щоб змінювати дані.',
        };
      }
      const localOk = persistDatabase(next);
      setDb(next);

      if (!syncConfig) {
        return { localOk, remoteSynced: false, remoteSkipped: 'no-config' };
      }
      if (!syncConfig.token) {
        return { localOk, remoteSynced: false, remoteSkipped: 'no-token' };
      }

      setSyncStatus({
        state: 'syncing',
        message: `Публікація змін у GitHub (${syncConfig.owner}/${syncConfig.repo})…`,
      });
      try {
        await pushRemoteDatabase(syncConfig, next);
        setSyncStatus({
          state: 'synced',
          message: `Опубліковано в GitHub (${syncConfig.owner}/${syncConfig.repo}).`,
          lastSyncedAt: new Date().toISOString(),
        });
        return { localOk, remoteSynced: true, remoteSkipped: null };
      } catch (error) {
        const message =
          error instanceof Error ? error.message : 'невідома помилка';
        setSyncStatus({
          state: 'error',
          message: `Помилка публікації в GitHub: ${message}`,
        });
        return {
          localOk,
          remoteSynced: false,
          remoteSkipped: null,
          remoteError: message,
        };
      }
    },
    [isAuthenticated, syncConfig],
  );

  const handleSyncConfigChange = useCallback(
    (next: GitHubSyncConfig | null) => {
      if (!isAuthenticated || !getAuthSession()) {
        return;
      }
      if (next) {
        saveSyncConfig(next);
        const config = loadSyncConfig() ?? next;
        setSyncConfig(config);
        setSyncStatus({
          state: 'configured',
          message: `Віддалена база: ${config.owner}/${config.repo} · гілка ${config.branch} · ${config.path}. Перевірте з’єднання або завантажте базу.`,
        });
        return;
      }
      clearSyncConfig();
      const config = loadSyncConfig();
      setSyncConfig(config);
      setSyncStatus(
        config
          ? {
              state: 'configured',
              message: `Використовується конфігурація віддаленої бази зі збірки: ${config.owner}/${config.repo} · ${config.path}.`,
            }
          : {
              state: 'local',
              message:
                'Віддалену синхронізацію вимкнено — дані зберігаються лише в цьому браузері.',
            },
      );
    },
    [isAuthenticated],
  );

  const handleTestConnection = useCallback(
    async (config: GitHubSyncConfig): Promise<ConnectionTestResult> => {
      if (!isAuthenticated || !getAuthSession()) {
        return {
          ok: false,
          exists: false,
          canWrite: false,
          message: 'Потрібно увійти до редактора, щоб перевіряти з’єднання.',
        };
      }
      return testGitHubConnection(config);
    },
    [isAuthenticated],
  );

  const handlePullRemote = useCallback(async (): Promise<SyncActionOutcome> => {
    if (!isAuthenticated || !getAuthSession()) {
      return {
        ok: false,
        message: 'Потрібно увійти до редактора, щоб завантажувати дані.',
      };
    }
    if (!syncConfig) {
      return {
        ok: false,
        message:
          'Спочатку збережіть налаштування віддаленої бази на вкладці «Синхронізація».',
      };
    }
    setSyncStatus({
      state: 'syncing',
      message: `Завантаження бази з GitHub (${syncConfig.owner}/${syncConfig.repo})…`,
    });
    try {
      const remote = await fetchRemoteDatabase(syncConfig);
      if (!remote) {
        const message =
          'Файл бази не знайдено у віддаленому репозиторії. Натисніть «Опублікувати поточну базу», щоб створити його.';
        setSyncStatus({ state: 'configured', message });
        return { ok: false, message };
      }
      const merged: DatabaseDocument = {
        ...remote.db,
        bestResults: mergeBestResults(
          remote.db.bestResults,
          db?.bestResults ?? {},
        ),
        certificates: mergeCertificates(
          remote.db.certificates,
          db?.certificates,
        ),
      };
      persistDatabase(merged);
      setDb(merged);
      setSyncStatus({
        state: 'synced',
        message: `Базу завантажено з GitHub (${syncConfig.owner}/${syncConfig.repo}).`,
        lastSyncedAt: new Date().toISOString(),
      });
      return {
        ok: true,
        db: merged,
        message: 'Базу завантажено з GitHub і збережено локально.',
      };
    } catch (error) {
      const detail =
        error instanceof Error ? error.message : 'невідома помилка';
      const message = `Не вдалося завантажити віддалену базу: ${detail}`;
      setSyncStatus({ state: 'error', message });
      return { ok: false, message };
    }
  }, [db, isAuthenticated, syncConfig]);

  const handlePushRemote = useCallback(
    async (document: DatabaseDocument): Promise<SyncActionOutcome> => {
      if (!isAuthenticated || !getAuthSession()) {
        return {
          ok: false,
          message: 'Потрібно увійти до редактора, щоб публікувати дані.',
        };
      }
      if (!syncConfig) {
        return {
          ok: false,
          message:
            'Спочатку збережіть налаштування віддаленої бази на вкладці «Синхронізація».',
        };
      }
      if (!syncConfig.token) {
        return {
          ok: false,
          message:
            'Для публікації потрібен GitHub-токен із правом Contents: Read and write. Додайте його в налаштуваннях синхронізації.',
        };
      }
      const next: DatabaseDocument = {
        ...document,
        updatedAt: new Date().toISOString(),
      };
      setSyncStatus({
        state: 'syncing',
        message: `Публікація бази в GitHub (${syncConfig.owner}/${syncConfig.repo})…`,
      });
      try {
        await pushRemoteDatabase(syncConfig, next);
        persistDatabase(next);
        setDb(next);
        setSyncStatus({
          state: 'synced',
          message: `Базу опубліковано в GitHub (${syncConfig.owner}/${syncConfig.repo}).`,
          lastSyncedAt: new Date().toISOString(),
        });
        return {
          ok: true,
          db: next,
          message: 'Базу опубліковано у віддалений репозиторій GitHub.',
        };
      } catch (error) {
        const detail =
          error instanceof Error ? error.message : 'невідома помилка';
        const message = `Не вдалося опублікувати базу: ${detail}`;
        setSyncStatus({ state: 'error', message });
        return { ok: false, message };
      }
    },
    [isAuthenticated, syncConfig],
  );

  const closeModal = useCallback(() => setModal(null), []);

  if (!db) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6">
        <div className="border border-line-strong bg-sheet px-6 py-5 text-center shadow-[5px_5px_0_#d9d2c3]">
          <p className="eyebrow">БЖД-Симулятор</p>
          <p className="mt-2 font-serif text-xl font-bold text-ink">
            Завантаження бази даних…
          </p>
        </div>
      </div>
    );
  }

  if (screen === 'certificate' && viewedCertificate) {
    const canRetake = db.scenarios.some(
      (scenario) => scenario.id === viewedCertificate.scenarioId,
    );
    const backToDebrief =
      certificateReturnScreen === 'debrief' && activeScenario && simState;
    return (
      <CertificateView
        certificate={viewedCertificate}
        disclaimer={db.disclaimer}
        backLabel={backToDebrief ? 'До розбору' : 'До сценаріїв'}
        canRetake={canRetake}
        onBack={backToDebrief ? handleBackToDebrief : goToLobby}
        onHome={goToLobby}
        onSaveName={handleSaveCertificateName}
        onRetake={() => startScenario(viewedCertificate.scenarioId)}
      />
    );
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Header
        onOpenQr={() => setModal('qr')}
        onOpenSources={() => setModal('sources')}
        onOpenEditor={
          screen === 'lobby' || screen === 'debrief' ? openEditor : undefined
        }
        onHome={handleHeaderHome}
      />

      <div className="flex-1">
        {screen === 'lobby' && (
          <ScenarioLobby
            scenarios={db.scenarios}
            bestResults={db.bestResults}
            certificates={db.certificates ?? {}}
            onStart={startScenario}
            onOpenCertificate={handleOpenSavedCertificate}
          />
        )}

        {screen === 'simulation' && activeScenario && simState && (
          <SimulationView
            scenario={activeScenario}
            state={simState}
            feedback={feedback}
            onChoose={handleChoose}
            onContinue={handleContinue}
            onExit={goToLobby}
            disabled={modal !== null}
          />
        )}

        {screen === 'debrief' && activeScenario && simState && (
          <DebriefView
            scenario={activeScenario}
            state={simState}
            disclaimer={db.disclaimer}
            existingCertificate={
              certificateIssuedForRun
                ? (db.certificates?.[activeScenario.id] ?? null)
                : null
            }
            onOpenExistingCertificate={handleOpenExistingCertificate}
            onRetry={() => startScenario(activeScenario.id)}
            onChooseOther={goToLobby}
            onOpenCertificate={handleOpenCertificate}
          />
        )}

        {screen === 'editor' &&
          (isAuthenticated ? (
            <EditorView
              db={db}
              onSave={handleSaveDatabase}
              onExit={goToLobby}
              onLogout={handleLogout}
              syncConfig={syncConfig}
              syncStatus={syncStatus}
              onSyncConfigChange={handleSyncConfigChange}
              onTestConnection={handleTestConnection}
              onPullRemote={handlePullRemote}
              onPushRemote={handlePushRemote}
            />
          ) : (
            <LoginView
              onSuccess={handleLoginSuccess}
              onCancel={goToLobby}
            />
          ))}

        {screen === 'login' && (
          <LoginView onSuccess={handleLoginSuccess} onCancel={goToLobby} />
        )}
      </div>

      <Footer
        disclaimer={db.disclaimer}
        sources={db.sources}
        onOpenSources={() => setModal('sources')}
        onHome={goToLobby}
      />

      {modal === 'qr' && <QrModal onClose={closeModal} />}
      {modal === 'sources' && (
        <SourcesModal
          sources={db.sources}
          referenceMaterials={db.referenceMaterials}
          disclaimer={db.disclaimer}
          onClose={closeModal}
        />
      )}
    </div>
  );
}
