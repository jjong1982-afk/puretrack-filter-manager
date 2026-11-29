import {
  DEFAULT_STAGE_CYCLES,
  FilterUrgency,
  MonthlyStageSchedule,
  ProcurementSimulation,
  Purifier,
  ReplacementLog,
  STAGE_SHORT_NAMES,
  StageNumber,
  StageProcurementSummary,
  StageStatus,
  UserSettings,
} from '../types/filter';

export function getTodayIso(): string {
  const now = new Date();
  return formatDateIso(now);
}

export function formatDateIso(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map((n) => parseInt(n, 10));
  if (!y || !m || !d) {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }
  return new Date(y, m - 1, d);
}

export function addMonthsSafe(isoDate: string, months: number): string {
  const d = parseIsoDate(isoDate);
  const originalDay = d.getDate();
  const targetMonthIndex = d.getMonth() + months;
  const result = new Date(d.getFullYear(), targetMonthIndex, 1);
  const daysInTargetMonth = new Date(result.getFullYear(), result.getMonth() + 1, 0).getDate();
  result.setDate(Math.min(originalDay, daysInTargetMonth));
  return formatDateIso(result);
}

export function diffDays(fromIso: string, toIso: string): number {
  const a = parseIsoDate(fromIso);
  const b = parseIsoDate(toIso);
  const utcA = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
  const utcB = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round((utcB - utcA) / 86400000);
}

export function getElapsedMonthsAndDays(
  fromIso: string,
  toIso: string
): { months: number; days: number; totalDays: number } {
  const totalDays = diffDays(fromIso, toIso);
  if (totalDays <= 0) {
    return { months: 0, days: 0, totalDays: 0 };
  }
  const from = parseIsoDate(fromIso);
  const to = parseIsoDate(toIso);

  let months = (to.getFullYear() - from.getFullYear()) * 12 + (to.getMonth() - from.getMonth());
  let anchor = addMonthsSafe(fromIso, months);
  if (diffDays(anchor, toIso) < 0) {
    months = Math.max(0, months - 1);
    anchor = addMonthsSafe(fromIso, months);
  }
  const days = Math.max(0, diffDays(anchor, toIso));
  return { months, days, totalDays };
}

export function formatElapsedKorean(months: number, days: number): string {
  if (months === 0 && days === 0) return '오늘 교체';
  if (months === 0) return `${days}일 사용`;
  if (days === 0) return `${months}개월 사용`;
  return `${months}개월 ${days}일 사용`;
}

export function formatDDay(daysRemaining: number): string {
  if (daysRemaining === 0) return 'D-Day (오늘)';
  if (daysRemaining > 0) return `D-${daysRemaining}`;
  return `D+${Math.abs(daysRemaining)} 초과`;
}

export function getStageFieldValues(
  purifier: Purifier,
  stage: StageNumber
): { cycleMonths: number; lastReplacedAt: string } {
  switch (stage) {
    case 1:
      return { cycleMonths: purifier.stage1CycleMonths, lastReplacedAt: purifier.stage1LastReplacedAt };
    case 2:
      return { cycleMonths: purifier.stage2CycleMonths, lastReplacedAt: purifier.stage2LastReplacedAt };
    case 3:
      return { cycleMonths: purifier.stage3CycleMonths, lastReplacedAt: purifier.stage3LastReplacedAt };
    case 4:
      return { cycleMonths: purifier.stage4CycleMonths, lastReplacedAt: purifier.stage4LastReplacedAt };
  }
}

export function computeStageStatus(
  purifier: Purifier,
  stage: StageNumber,
  todayIso: string,
  alertLeadDays: number
): StageStatus {
  const { cycleMonths, lastReplacedAt } = getStageFieldValues(purifier, stage);
  const nextDueDate = addMonthsSafe(lastReplacedAt, cycleMonths);
  const { months: elapsedMonths, days: elapsedDays, totalDays: totalElapsedDays } =
    getElapsedMonthsAndDays(lastReplacedAt, todayIso);
  const totalCycleDays = Math.max(1, diffDays(lastReplacedAt, nextDueDate));
  const daysRemaining = diffDays(todayIso, nextDueDate);
  const progressPercent = Math.max(0, Math.round((totalElapsedDays / totalCycleDays) * 100));

  let urgency: FilterUrgency = 'ok';
  if (daysRemaining < 0) {
    urgency = 'overdue';
  } else if (daysRemaining <= alertLeadDays) {
    urgency = 'due_soon';
  }

  return {
    purifierId: purifier.id,
    purifierName: purifier.name,
    locationNote: purifier.locationNote,
    stage,
    stageLabel: `${stage}단계`,
    cycleMonths,
    lastReplacedAt,
    nextDueDate,
    elapsedMonths,
    elapsedDays,
    totalElapsedDays,
    totalCycleDays,
    daysRemaining,
    progressPercent,
    urgency,
  };
}

export function getAllStageStatuses(
  purifiers: Purifier[],
  todayIso: string,
  alertLeadDays: number
): StageStatus[] {
  const result: StageStatus[] = [];
  for (const purifier of purifiers) {
    if (!purifier.isActive) continue;
    for (const stage of [1, 2, 3, 4] as StageNumber[]) {
      result.push(computeStageStatus(purifier, stage, todayIso, alertLeadDays));
    }
  }
  return result;
}

export function calculateProcurement(params: {
  purifiers: Purifier[];
  selectedPurifierIds: string[];
  horizonMonths: number;
  extraPurifierCount: number;
  settings: UserSettings;
  todayIso?: string;
}): ProcurementSimulation {
  const {
    purifiers,
    selectedPurifierIds,
    horizonMonths,
    extraPurifierCount,
    settings,
    todayIso = getTodayIso(),
  } = params;

  const endDate = addMonthsSafe(todayIso, horizonMonths);
  const selectedSet = new Set(selectedPurifierIds);
  const targetPurifiers = purifiers.filter((p) => p.isActive && selectedSet.has(p.id));

  // Build month buckets from current month to horizonMonths
  const monthBucketsMap = new Map<string, MonthlyStageSchedule>();
  const startD = parseIsoDate(todayIso);
  for (let i = 0; i <= horizonMonths; i++) {
    const d = new Date(startD.getFullYear(), startD.getMonth() + i, 1);
    const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const monthLabel = `${d.getFullYear()}년 ${d.getMonth() + 1}월`;
    monthBucketsMap.set(monthKey, {
      monthKey,
      monthLabel,
      counts: { 1: 0, 2: 0, 3: 0, 4: 0 },
      total: 0,
      items: [],
    });
  }

  const totalRequiredByStage: Record<StageNumber, number> = { 1: 0, 2: 0, 3: 0, 4: 0 };
  const perPurifierBreakdown: ProcurementSimulation['perPurifierBreakdown'] = [];

  const simulateUnit = (
    unitId: string,
    unitName: string,
    isSimulatedExtra: boolean,
    getStageInfo: (s: StageNumber) => { cycleMonths: number; lastReplacedAt: string }
  ) => {
    const stageCounts: Record<StageNumber, number> = { 1: 0, 2: 0, 3: 0, 4: 0 };

    for (const stage of [1, 2, 3, 4] as StageNumber[]) {
      const { cycleMonths, lastReplacedAt } = getStageInfo(stage);
      const safeCycle = Math.max(1, cycleMonths);
      let due = addMonthsSafe(lastReplacedAt, safeCycle);

      // If already overdue on todayIso, that first replacement is needed immediately (counted in today's month)
      let guard = 0;
      while (diffDays(due, endDate) >= 0 && guard < 120) {
        guard++;
        const effectiveMonthDate = diffDays(todayIso, due) < 0 ? todayIso : due;
        const monthKey = effectiveMonthDate.slice(0, 7);

        stageCounts[stage] += 1;
        totalRequiredByStage[stage] += 1;

        const bucket = monthBucketsMap.get(monthKey);
        if (bucket) {
          bucket.counts[stage] += 1;
          bucket.total += 1;
          bucket.items.push({
            purifierName: unitName,
            stage,
            dueDate: due,
          });
        }

        // Next due advances from effective replacement date (if overdue, replaced today -> next = today + cycle)
        const baseForNext = diffDays(todayIso, due) < 0 ? todayIso : due;
        due = addMonthsSafe(baseForNext, safeCycle);
      }
    }

    perPurifierBreakdown.push({
      purifierId: unitId,
      purifierName: unitName,
      isSimulatedExtra,
      stageCounts,
      total: stageCounts[1] + stageCounts[2] + stageCounts[3] + stageCounts[4],
    });
  };

  for (const purifier of targetPurifiers) {
    simulateUnit(purifier.id, purifier.name, false, (s) => getStageFieldValues(purifier, s));
  }

  for (let idx = 1; idx <= extraPurifierCount; idx++) {
    simulateUnit(
      `simulated-extra-${idx}`,
      `추가 예정 정수기 #${idx}`,
      true,
      (s) => ({
        cycleMonths: DEFAULT_STAGE_CYCLES[s],
        lastReplacedAt: todayIso,
      })
    );
  }

  const stockByStage: Record<StageNumber, number> = {
    1: settings.stockStage1,
    2: settings.stockStage2,
    3: settings.stockStage3,
    4: settings.stockStage4,
  };

  const stageSummaries: StageProcurementSummary[] = ([1, 2, 3, 4] as StageNumber[]).map((stage) => {
    const requiredCount = totalRequiredByStage[stage];
    const currentStock = stockByStage[stage];
    const netToBuy = Math.max(0, requiredCount - currentStock);
    const remainingStockAfter = Math.max(0, currentStock - requiredCount);

    return {
      stage,
      stageLabel: STAGE_SHORT_NAMES[stage],
      cycleMonthsDefault: DEFAULT_STAGE_CYCLES[stage],
      requiredCount,
      currentStock,
      netToBuy,
      remainingStockAfter,
    };
  });

  const monthlySchedule = Array.from(monthBucketsMap.values());
  const totalRequired = stageSummaries.reduce((acc, s) => acc + s.requiredCount, 0);
  const totalToBuy = stageSummaries.reduce((acc, s) => acc + s.netToBuy, 0);

  return {
    horizonMonths,
    startDate: todayIso,
    endDate,
    includedPurifierCount: targetPurifiers.length,
    extraPurifierCount,
    stageSummaries,
    totalRequired,
    totalToBuy,
    perPurifierBreakdown,
    monthlySchedule,
  };
}

// RFC 5545 .ics calendar export generator
export function generateIcsContent(events: StageStatus[]): string {
  const nowStamp = new Date().toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//PureTrack//Water Filter Schedule//KO',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
  ];

  for (const ev of events) {
    const dateCompact = ev.nextDueDate.replace(/-/g, '');
    const nextDay = addDaysIso(ev.nextDueDate, 1).replace(/-/g, '');
    const uid = `puretrack-${ev.purifierId}-stage${ev.stage}-${dateCompact}@puretrack.local`;
    const summary = `[필터교체] ${ev.purifierName} - ${ev.stage}단계 (${ev.cycleMonths}개월 주기)`;
    const description = `지점: ${ev.purifierName}${ev.locationNote ? ` (${ev.locationNote})` : ''}\\n단계: ${STAGE_SHORT_NAMES[ev.stage]}\\n이전 교체일: ${ev.lastReplacedAt}`;

    lines.push(
      'BEGIN:VEVENT',
      `UID:${uid}`,
      `DTSTAMP:${nowStamp}`,
      `DTSTART;VALUE=DATE:${dateCompact}`,
      `DTEND;VALUE=DATE:${nextDay}`,
      `SUMMARY:${escapeIcsText(summary)}`,
      `DESCRIPTION:${escapeIcsText(description)}`,
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      'DESCRIPTION:정수기 필터 교체 예정일 알림',
      'TRIGGER:-P1D',
      'END:VALARM',
      'END:VEVENT'
    );
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

function addDaysIso(iso: string, days: number): string {
  const d = parseIsoDate(iso);
  d.setDate(d.getDate() + days);
  return formatDateIso(d);
}

function escapeIcsText(str: string): string {
  return str.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,');
}

export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportBackupCsv(purifiers: Purifier[], logs: ReplacementLog[]): string {
  const rows: string[] = [
    '구분,지점명,메모,단계,주기(개월),교체일,재고차감여부',
  ];
  for (const p of purifiers) {
    for (const s of [1, 2, 3, 4] as StageNumber[]) {
      const { cycleMonths, lastReplacedAt } = getStageFieldValues(p, s);
      rows.push(
        ['현재상태', csvCell(p.name), csvCell(p.locationNote), `${s}단계`, String(cycleMonths), lastReplacedAt, '-'].join(',')
      );
    }
  }
  for (const log of logs) {
    rows.push(
      [
        '교체이력',
        csvCell(log.purifierName),
        csvCell(log.note),
        `${log.stage}단계`,
        '-',
        log.replacedAt,
        log.deductedInventory ? '차감' : '미차감',
      ].join(',')
    );
  }
  return '\uFEFF' + rows.join('\n');
}

function csvCell(val: string): string {
  const escaped = val.replace(/"/g, '""');
  return `"${escaped}"`;
}
