export type StageNumber = 1 | 2 | 3 | 4;

export interface Purifier {
  id: string;
  ownerId: string;
  name: string;
  locationNote: string;
  isActive: boolean;
  stage1CycleMonths: number;
  stage1LastReplacedAt: string; // YYYY-MM-DD
  stage2CycleMonths: number;
  stage2LastReplacedAt: string;
  stage3CycleMonths: number;
  stage3LastReplacedAt: string;
  stage4CycleMonths: number;
  stage4LastReplacedAt: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ReplacementLog {
  id: string;
  ownerId: string;
  purifierId: string;
  purifierName: string;
  stage: StageNumber;
  replacedAt: string; // YYYY-MM-DD
  deductedInventory: boolean;
  note: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserSettings {
  ownerId: string;
  stockStage1: number;
  stockStage2: number;
  stockStage3: number;
  stockStage4: number;
  alertLeadDays: number;
  browserNotifyEnabled: boolean;
  defaultHorizonMonths: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type FilterUrgency = 'overdue' | 'due_soon' | 'ok';

export interface StageStatus {
  purifierId: string;
  purifierName: string;
  locationNote: string;
  stage: StageNumber;
  stageLabel: string;
  cycleMonths: number;
  lastReplacedAt: string;
  nextDueDate: string;
  elapsedMonths: number;
  elapsedDays: number;
  totalElapsedDays: number;
  totalCycleDays: number;
  daysRemaining: number; // negative when overdue
  progressPercent: number; // 0..100+
  urgency: FilterUrgency;
}

export interface MonthlyStageSchedule {
  monthKey: string; // YYYY-MM
  monthLabel: string; // e.g. 2026년 12월
  counts: Record<StageNumber, number>;
  total: number;
  items: {
    purifierName: string;
    stage: StageNumber;
    dueDate: string;
  }[];
}

export interface StageProcurementSummary {
  stage: StageNumber;
  stageLabel: string;
  cycleMonthsDefault: number;
  requiredCount: number;
  currentStock: number;
  netToBuy: number;
  remainingStockAfter: number;
}

export interface ProcurementSimulation {
  horizonMonths: number;
  startDate: string;
  endDate: string;
  includedPurifierCount: number;
  extraPurifierCount: number;
  stageSummaries: StageProcurementSummary[];
  totalRequired: number;
  totalToBuy: number;
  perPurifierBreakdown: {
    purifierId: string;
    purifierName: string;
    isSimulatedExtra: boolean;
    stageCounts: Record<StageNumber, number>;
    total: number;
  }[];
  monthlySchedule: MonthlyStageSchedule[];
}

export const SCHEMA_LIMITS = {
  NAME_MAX: 60,
  LOCATION_NOTE_MAX: 120,
  LOG_NOTE_MAX: 200,
  CYCLE_MIN: 1,
  CYCLE_MAX: 36,
  STOCK_MIN: 0,
  STOCK_MAX: 9999,
  LEAD_DAYS_MIN: 1,
  LEAD_DAYS_MAX: 90,
  HORIZON_MIN: 1,
  HORIZON_MAX: 36,
} as const;

export const DEFAULT_STAGE_CYCLES: Record<StageNumber, number> = {
  1: 3,
  2: 6,
  3: 12,
  4: 12,
};

export const STAGE_LABELS: Record<StageNumber, string> = {
  1: '1단계 (3개월)',
  2: '2단계 (6개월)',
  3: '3단계 (12개월)',
  4: '4단계 (12개월)',
};

export const STAGE_SHORT_NAMES: Record<StageNumber, string> = {
  1: '1단계 · 세디먼트',
  2: '2단계 · 프리카본',
  3: '3단계 · 멤브레인',
  4: '4단계 · 포스트카본',
};

export const INITIAL_PURIFIER_PRESETS: Array<{ name: string; locationNote: string }> = [
  { name: '고기싸롱', locationNote: '매장 주방 정수기' },
  { name: '방앗간', locationNote: '작업장 정수기' },
  { name: '1201호', locationNote: '주거 공간 정수기' },
  { name: '203호', locationNote: '주거/사무 공간 정수기' },
  { name: '원단양길', locationNote: '현장/거점 정수기' },
];
