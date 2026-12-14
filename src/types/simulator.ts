export type ChoiceOutcome = 'optimal' | 'suboptimal' | 'critical_error';

export interface ScenarioChoice {
  id: string;
  text: string;
  outcome: ChoiceOutcome;
  /** Зміна рівня безпеки/здоров'я гравця (наприклад: 0, -15, -40, -100) */
  safetyDelta: number;
  /** Витрачений віртуальний час у хвилинах */
  timeCostMin: number;
  /** Миттєве пояснення наслідків вибору (2–3 речення) */
  feedback: string;
  /** Посилання на конкретне правило або протокол */
  protocolRef: string;
  /** Адреса офіційного ресурсу, яка відкривається в браузері */
  protocolUrl: string;
  /** ID наступного кроку або 'END_SUCCESS' / 'END_FAIL' */
  nextNodeId: string;
}

export interface ScenarioNode {
  id: string;
  stepNumber: number;
  title: string;
  /** Опис ситуації, яку бачить користувач */
  situation: string;
  /** Короткий візуальний тег обстановки (наприклад: "Запах мигдалю", "Сигнал тривоги") */
  environmentCue: string;
  choices: ScenarioChoice[];
}

export type ScenarioCategory = 'chemical' | 'radiation' | 'march';

export type ScenarioDifficulty = 'Базовий' | 'Середній' | 'Високий';

export interface Scenario {
  id: string;
  category: ScenarioCategory;
  title: string;
  shortTitle: string;
  description: string;
  /** Навчальна мета сценарію */
  goal: string;
  difficulty: ScenarioDifficulty;
  /** Орієнтовний час проходження, наприклад "3–5 хв" */
  estimatedMinutes: string;
  startNodeId: string;
  nodes: ScenarioNode[];
  /** Пояснення, що саме призвело до загрози життю під час дострокового завершення */
  failureExplanation: string;
}

export type SimulationStatus = 'in_progress' | 'success' | 'failed';

export type SimulationEndReason =
  | 'completed'
  | 'safety_depleted'
  | 'explicit_fail';

export interface DecisionRecord {
  nodeId: string;
  stepNumber: number;
  nodeTitle: string;
  environmentCue: string;
  situation: string;
  chosenChoiceId: string;
  chosenText: string;
  outcome: ChoiceOutcome;
  safetyBefore: number;
  safetyAfter: number;
  /** Фактична зміна індексу безпеки з урахуванням обмеження 0–100 */
  appliedSafetyDelta: number;
  timeCostMin: number;
  elapsedAfterMin: number;
  feedback: string;
  protocolRef: string;
  protocolUrl: string;
  /** Формулювання оптимального варіанту для розбору помилок */
  correctChoiceText: string;
}

export interface SimulationState {
  scenarioId: string;
  currentNodeId: string | null;
  safety: number;
  elapsedMin: number;
  history: DecisionRecord[];
  status: SimulationStatus;
  endReason: SimulationEndReason | null;
  currentStep: number;
  totalSteps: number;
}

export interface Verdict {
  label: 'Готовий до дій' | 'Потребує повторення' | 'Високий ризик помилки';
  description: string;
}

export interface BestResult {
  bestScore: number;
  attempts: number;
  passed: boolean;
  lastPlayedAt: string;
}

export type BestResultsMap = Record<string, BestResult>;

export interface SourceItem {
  id: string;
  name: string;
  url: string;
  urlLabel?: string;
  secondaryUrl?: string;
  secondaryUrlLabel?: string;
  description: string;
}

export interface ReferenceMaterial {
  id: string;
  title: string;
  /** Короткий розділ довідника, наприклад «Хімічна безпека» */
  category: string;
  /** Короткий опис для картки довідника */
  summary: string;
  /** Основний текст у базовому Markdown (списки «- », «1.», **жирний**, посилання тощо) */
  content: string;
  sourceLabel?: string;
  sourceUrl?: string;
}

export interface CertificateRecord {
  scenarioId: string;
  scenarioTitle: string;
  holderName: string;
  issuedAt: string;
  score: number;
  verdictLabel: string;
  elapsedMin: number;
  stepsCompleted: number;
  totalSteps: number;
  optimalCount: number;
  /** Скільки разів уже використано ім'я (перше введення = 1) */
  nameChangesUsed: number;
  /** Максимум змін імені на сертифікаті (включно з першою) */
  nameChangeLimit: number;
}

export type CertificateRecords = Record<string, CertificateRecord>;

/**
 * Єдина база даних застосунку (локальна копія + синхронізація з GitHub).
 * Зберігається одним JSON-документом, тому не потребує окремого бекенда
 * й працює на статичних хостингах (GitHub Pages, Vercel, Netlify).
 */
export interface DatabaseDocument {
  schemaVersion: number;
  updatedAt: string;
  scenarios: Scenario[];
  sources: SourceItem[];
  referenceMaterials: ReferenceMaterial[];
  disclaimer: string;
  bestResults: BestResultsMap;
  certificates: CertificateRecords;
}
