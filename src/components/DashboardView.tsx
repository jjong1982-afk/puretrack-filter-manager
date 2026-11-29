import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CalendarPlus,
  CheckCircle2,
  ChevronRight,
  Clock,
  Edit3,
  Plus,
  RefreshCw,
} from 'lucide-react';
import {
  Purifier,
  STAGE_SHORT_NAMES,
  StageNumber,
  StageStatus,
  UserSettings,
} from '../types/filter';
import {
  calculateProcurement,
  downloadTextFile,
  formatElapsedKorean,
  generateIcsContent,
  getAllStageStatuses,
  getTodayIso,
} from '../lib/filterEngine';
import { StageGaugeChart } from './StageGaugeChart';

interface DashboardViewProps {
  purifiers: Purifier[];
  settings: UserSettings;
  loading: boolean;
  onOpenReplace: (purifier: Purifier, stages: StageNumber[]) => void;
  onOpenEditPurifier: (purifier: Purifier) => void;
  onOpenAddPurifier: () => void;
  onSeedInitialPurifiers: () => Promise<void>;
  onNavigateProcurement: () => void;
}

export function DashboardView({
  purifiers,
  settings,
  loading,
  onOpenReplace,
  onOpenEditPurifier,
  onOpenAddPurifier,
  onSeedInitialPurifiers,
  onNavigateProcurement,
}: DashboardViewProps) {
  const [selectedPurifierId, setSelectedPurifierId] = useState<string | null>(null);
  const [expandAll, setExpandAll] = useState<boolean>(false);
  const [selectedMonthKey, setSelectedMonthKey] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);

  const todayIso = getTodayIso();

  const allStatuses = useMemo(
    () => getAllStageStatuses(purifiers, todayIso, settings.alertLeadDays),
    [purifiers, todayIso, settings.alertLeadDays]
  );

  const urgentStatuses = useMemo(
    () =>
      allStatuses
        .filter((s) => s.urgency === 'overdue' || s.urgency === 'due_soon')
        .sort((a, b) => a.daysRemaining - b.daysRemaining),
    [allStatuses]
  );

  const overdueCount = useMemo(
    () => allStatuses.filter((s) => s.urgency === 'overdue').length,
    [allStatuses]
  );

  const dueSoonCount = useMemo(
    () => allStatuses.filter((s) => s.urgency === 'due_soon').length,
    [allStatuses]
  );

  const activePurifiers = useMemo(() => purifiers.filter((p) => p.isActive), [purifiers]);

  const procurement12m = useMemo(
    () =>
      calculateProcurement({
        purifiers,
        selectedPurifierIds: activePurifiers.map((p) => p.id),
        horizonMonths: settings.defaultHorizonMonths || 12,
        extraPurifierCount: 0,
        settings,
        todayIso,
      }),
    [purifiers, activePurifiers, settings, todayIso]
  );

  const statusesByPurifier = useMemo(() => {
    const map = new Map<string, StageStatus[]>();
    for (const p of purifiers) {
      map.set(p.id, getAllStageStatuses([p], todayIso, settings.alertLeadDays));
    }
    return map;
  }, [purifiers, todayIso, settings.alertLeadDays]);

  // Default selection: pick most urgent purifier, or first purifier
  useEffect(() => {
    if (purifiers.length === 0) {
      setSelectedPurifierId(null);
      return;
    }
    const stillExists = purifiers.some((p) => p.id === selectedPurifierId);
    if (!stillExists) {
      const mostUrgentId = urgentStatuses[0]?.purifierId;
      setSelectedPurifierId(mostUrgentId || purifiers[0].id);
    }
  }, [purifiers, selectedPurifierId, urgentStatuses]);

  const displayedPurifiers = useMemo(() => {
    if (expandAll) return purifiers;
    const found = purifiers.find((p) => p.id === selectedPurifierId);
    return found ? [found] : purifiers.slice(0, 1);
  }, [expandAll, purifiers, selectedPurifierId]);

  const maxMonthlyTotal = useMemo(() => {
    return Math.max(1, ...procurement12m.monthlySchedule.map((m) => m.total));
  }, [procurement12m.monthlySchedule]);

  const selectedMonthDetail = useMemo(() => {
    if (!selectedMonthKey) return null;
    return procurement12m.monthlySchedule.find((m) => m.monthKey === selectedMonthKey) || null;
  }, [procurement12m.monthlySchedule, selectedMonthKey]);

  const totalStock =
    settings.stockStage1 + settings.stockStage2 + settings.stockStage3 + settings.stockStage4;

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await onSeedInitialPurifiers();
    } finally {
      setSeeding(false);
    }
  };

  const handleExportUrgentIcs = () => {
    const target = urgentStatuses.length > 0 ? urgentStatuses : allStatuses;
    if (target.length === 0) return;
    const ics = generateIcsContent(target);
    downloadTextFile(`filternote-filter-alerts-${todayIso}.ics`, ics, 'text/calendar;charset=utf-8');
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 bg-white border border-slate-200 rounded-xl animate-pulse" />
          ))}
        </div>
        <div className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />
        <div className="h-80 bg-white border border-slate-200 rounded-xl animate-pulse" />
      </div>
    );
  }

  if (purifiers.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 text-center max-w-2xl mx-auto my-8 space-y-5">
        <div className="space-y-2">
          <h2 className="text-xl font-bold text-slate-900">등록된 정수기가 아직 없습니다</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            기본 5개 지점(고기싸롱, 방앗간, 1201호, 203호, 원단양길)을 한 번에 생성한 뒤, 각 지점의 최근 필터 교체일만 맞춰주시면 바로 관리가 시작됩니다.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            type="button"
            onClick={handleSeed}
            disabled={seeding}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 disabled:opacity-60 rounded-lg transition-colors min-h-[44px]"
          >
            <Plus className="w-4 h-4" />
            <span>{seeding ? '5개 지점 생성 중...' : '기본 5개 지점 바로 등록하기'}</span>
          </button>
          <button
            type="button"
            onClick={onOpenAddPurifier}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors min-h-[44px]"
          >
            직접 1대씩 추가하기
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 1. Clean Non-Wrapping KPI Cards */}
      <section aria-label="핵심 요약 지표" className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col justify-between gap-1">
          <p className="text-xs font-medium text-slate-500 whitespace-nowrap truncate">
            관리 정수기
          </p>
          <p className="text-2xl sm:text-3xl font-bold font-mono-tabular text-slate-900 whitespace-nowrap">
            {activePurifiers.length}대
          </p>
          <p className="text-xs text-slate-500 font-mono-tabular whitespace-nowrap truncate">
            필터 {allStatuses.length}개 관리 중
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col justify-between gap-1">
          <p className="text-xs font-medium text-slate-500 whitespace-nowrap truncate">
            교체할 필터
          </p>
          <p
            className={`text-2xl sm:text-3xl font-bold font-mono-tabular whitespace-nowrap ${
              overdueCount > 0
                ? 'text-red-600'
                : dueSoonCount > 0
                ? 'text-amber-600'
                : 'text-emerald-600'
            }`}
          >
            {overdueCount + dueSoonCount}건
          </p>
          <p className="text-xs text-slate-500 font-mono-tabular whitespace-nowrap truncate">
            지금 {overdueCount} · 곧 {dueSoonCount}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col justify-between gap-1">
          <p className="text-xs font-medium text-slate-500 whitespace-nowrap truncate">
            {procurement12m.horizonMonths}개월 필요량
          </p>
          <p className="text-2xl sm:text-3xl font-bold font-mono-tabular text-slate-900 whitespace-nowrap">
            {procurement12m.totalRequired}개
          </p>
          <button
            type="button"
            onClick={onNavigateProcurement}
            className="text-left text-xs font-semibold text-sky-700 hover:underline whitespace-nowrap"
          >
            구매 계산 보기 →
          </button>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col justify-between gap-1">
          <p className="text-xs font-medium text-slate-500 whitespace-nowrap truncate">
            추가 구매 필요
          </p>
          <p className="text-2xl sm:text-3xl font-bold font-mono-tabular text-sky-700 whitespace-nowrap">
            {procurement12m.totalToBuy}개
          </p>
          <p className="text-xs text-slate-500 font-mono-tabular whitespace-nowrap truncate">
            재고 {totalStock}개 차감
          </p>
        </div>
      </section>

      {/* 2. Traffic-Light Summary Table (All Locations at a Glance) */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">지점별 신호등 한눈에 보기</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              지점을 누르면 아래에서 1~4단계 필터 카트리지를 크게 확인할 수 있습니다.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setExpandAll((v) => !v)}
            className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors min-h-[36px] whitespace-nowrap"
          >
            {expandAll ? '선택 지점만 보기' : `전체 ${purifiers.length}곳 모두 펼치기`}
          </button>
        </div>

        <div className="divide-y divide-slate-100">
          {purifiers.map((purifier) => {
            const stages = statusesByPurifier.get(purifier.id) || [];
            const pOverdue = stages.filter((s) => s.urgency === 'overdue').length;
            const pDueSoon = stages.filter((s) => s.urgency === 'due_soon').length;
            const isSelected = !expandAll && selectedPurifierId === purifier.id;

            let summaryColor = 'text-emerald-700';
            let summaryText = '모두 양호';
            let SummaryIcon = CheckCircle2;
            if (!purifier.isActive) {
              summaryColor = 'text-slate-500';
              summaryText = '일시 중지';
            } else if (pOverdue > 0) {
              summaryColor = 'text-red-600';
              summaryText = `지금 교체 ${pOverdue}건`;
              SummaryIcon = AlertCircle;
            } else if (pDueSoon > 0) {
              summaryColor = 'text-amber-700';
              summaryText = `곧 교체 ${pDueSoon}건`;
              SummaryIcon = Clock;
            }

            return (
              <button
                key={purifier.id}
                type="button"
                onClick={() => {
                  setSelectedPurifierId(purifier.id);
                  setExpandAll(false);
                }}
                className={`w-full text-left px-5 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 transition-colors min-h-[56px] ${
                  isSelected ? 'bg-sky-50/70' : 'hover:bg-slate-50/80'
                }`}
              >
                <div className="flex items-center justify-between lg:justify-start gap-3 min-w-0 lg:w-64 shrink-0">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-slate-900 truncate">
                        {purifier.name}
                      </span>
                      <span className={`inline-flex items-center gap-1 text-xs font-semibold whitespace-nowrap ${summaryColor}`}>
                        <SummaryIcon className="w-3.5 h-3.5 shrink-0" />
                        <span>{summaryText}</span>
                      </span>
                    </div>
                    {purifier.locationNote && (
                      <p className="text-xs text-slate-500 truncate mt-0.5">
                        {purifier.locationNote}
                      </p>
                    )}
                  </div>
                  <ChevronRight
                    className={`w-4 h-4 lg:hidden shrink-0 ${
                      isSelected ? 'text-sky-600' : 'text-slate-300'
                    }`}
                  />
                </div>

                {/* 4-stage quick mini cells */}
                <div className="grid grid-cols-4 gap-2 flex-1">
                  {([1, 2, 3, 4] as StageNumber[]).map((stageNum) => {
                    const st = stages.find((s) => s.stage === stageNum);
                    if (!st) return null;
                    const cellBg =
                      st.urgency === 'overdue'
                        ? 'bg-red-50 border-red-200 text-red-700'
                        : st.urgency === 'due_soon'
                        ? 'bg-amber-50 border-amber-200 text-amber-800'
                        : 'bg-emerald-50/70 border-emerald-200/80 text-emerald-800';

                    const shortD =
                      st.daysRemaining < 0
                        ? `+${Math.abs(st.daysRemaining)}일`
                        : st.daysRemaining === 0
                        ? '오늘'
                        : `D-${st.daysRemaining}`;

                    return (
                      <div
                        key={stageNum}
                        className={`px-2 py-1.5 rounded-lg border text-center ${cellBg}`}
                      >
                        <p className="text-[11px] font-medium opacity-80 whitespace-nowrap">
                          {stageNum}단계
                        </p>
                        <p className="text-xs font-bold font-mono-tabular whitespace-nowrap">
                          {shortD}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. Selected (or Expanded) Purifier Filter Cartridge View */}
      <section className="space-y-4">
        {displayedPurifiers.map((purifier) => {
          const stages = ([1, 2, 3, 4] as StageNumber[]).map(
            (s) =>
              (statusesByPurifier.get(purifier.id) || []).find((st) => st.stage === s) ||
              getAllStageStatuses([{ ...purifier, isActive: true }], todayIso, settings.alertLeadDays).find(
                (st) => st.stage === s
              )!
          );
          const urgentStages = stages
            .filter((s) => s && (s.urgency === 'overdue' || s.urgency === 'due_soon'))
            .map((s) => s.stage);

          return (
            <article
              key={purifier.id}
              className={`bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5 ${
                !purifier.isActive ? 'opacity-70' : ''
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="text-lg font-bold text-slate-900 truncate">
                      {purifier.name} 필터 상태
                    </h2>
                    {!purifier.isActive && (
                      <span className="text-xs text-slate-500">· 일시 중지</span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {purifier.locationNote || '설치 위치 메모 없음'} · 실물 필터 안에 남은 기간(%)이 채워져 있습니다
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      onOpenReplace(purifier, urgentStages.length > 0 ? urgentStages : [1])
                    }
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-lg transition-colors min-h-[40px] whitespace-nowrap"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>이 지점 교체 기록</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenEditPurifier(purifier)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors min-h-[40px] whitespace-nowrap"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>날짜·정보 수정</span>
                  </button>
                </div>
              </div>

              {/* 4 Vertical Cylindrical Filter Cartridges (Recharts) */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                {stages.map((st) => {
                  if (!st) return null;
                  return (
                    <StageGaugeChart
                      key={st.stage}
                      status={st}
                      onReplaceClick={() => onOpenReplace(purifier, [st.stage])}
                    />
                  );
                })}
              </div>
            </article>
          );
        })}
      </section>

      {/* 4. Urgent Action List */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">지금 교체할 필터 알림 목록</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              기한이 지났거나 {settings.alertLeadDays}일 이내로 다가온 필터를 순서대로 모았습니다.
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportUrgentIcs}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors min-h-[40px] whitespace-nowrap shrink-0"
          >
            <CalendarPlus className="w-4 h-4 text-sky-600" />
            <span>캘린더(.ics) 내보내기</span>
          </button>
        </div>

        {urgentStatuses.length === 0 ? (
          <div className="p-6 flex items-center gap-3 text-sm text-emerald-700">
            <CheckCircle2 className="w-5 h-5 shrink-0" />
            <span>
              모든 활성 정수기 필터가 양호합니다. ({settings.alertLeadDays}일 이내 교체 예정 없음)
            </span>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {urgentStatuses.slice(0, 8).map((item) => {
              const targetPurifier = purifiers.find((p) => p.id === item.purifierId);
              const isOverdue = item.urgency === 'overdue';
              const dDayMsg = isOverdue
                ? `지금 교체 (${Math.abs(item.daysRemaining)}일 지남)`
                : item.daysRemaining === 0
                ? '오늘 교체일'
                : `곧 교체 (${item.daysRemaining}일 남음)`;

              return (
                <div
                  key={`${item.purifierId}-${item.stage}`}
                  className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                >
                  <div className="flex items-start sm:items-center gap-3 min-w-0">
                    {isOverdue ? (
                      <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5 sm:mt-0" />
                    ) : (
                      <Clock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5 sm:mt-0" />
                    )}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="text-sm font-semibold text-slate-900">
                          {item.purifierName}
                        </span>
                        <span className="text-slate-300" aria-hidden="true">·</span>
                        <span className="text-sm font-medium text-slate-700">
                          {STAGE_SHORT_NAMES[item.stage]}
                        </span>
                        <span className="text-slate-300" aria-hidden="true">·</span>
                        <span
                          className={`text-xs font-bold font-mono-tabular ${
                            isOverdue ? 'text-red-600' : 'text-amber-700'
                          }`}
                        >
                          {dDayMsg}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 font-mono-tabular mt-0.5">
                        최근 교체 {item.lastReplacedAt} · {formatElapsedKorean(item.elapsedMonths, item.elapsedDays)} · 예정일 {item.nextDueDate}
                      </p>
                    </div>
                  </div>

                  {targetPurifier && (
                    <button
                      type="button"
                      onClick={() => onOpenReplace(targetPurifier, [item.stage])}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-lg transition-colors min-h-[40px] whitespace-nowrap shrink-0 self-start sm:self-center"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>교체 완료</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 5. 12-Month Upcoming Schedule Chart */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              향후 {procurement12m.horizonMonths}개월 월별 교체 예정 건수
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              막대를 누르면 그 달에 어떤 지점의 몇 단계 필터를 교체해야 하는지 펼쳐집니다.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-sky-500" /> 1단계
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-teal-500" /> 2단계
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-indigo-500" /> 3단계
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-slate-700" /> 4단계
            </span>
          </div>
        </div>

        <div className="overflow-x-auto pb-2">
          <div className="min-w-[640px] grid grid-cols-13 gap-2 items-end h-44 pt-6 border-b border-slate-200">
            {procurement12m.monthlySchedule.slice(0, 13).map((m) => {
              const isSelected = selectedMonthKey === m.monthKey;
              const h1 = (m.counts[1] / maxMonthlyTotal) * 100;
              const h2 = (m.counts[2] / maxMonthlyTotal) * 100;
              const h3 = (m.counts[3] / maxMonthlyTotal) * 100;
              const h4 = (m.counts[4] / maxMonthlyTotal) * 100;
              const shortLabel = `${parseInt(m.monthKey.slice(5, 7), 10)}월`;

              return (
                <button
                  key={m.monthKey}
                  type="button"
                  onClick={() =>
                    setSelectedMonthKey((prev) => (prev === m.monthKey ? null : m.monthKey))
                  }
                  className={`flex flex-col items-center justify-end h-full group rounded-t-lg px-1 transition-colors ${
                    isSelected ? 'bg-sky-50' : 'hover:bg-slate-50'
                  }`}
                >
                  <span className="text-[11px] font-mono-tabular font-semibold text-slate-700 mb-1">
                    {m.total > 0 ? m.total : ''}
                  </span>
                  <div className="w-full max-w-[28px] h-28 flex flex-col-reverse overflow-hidden rounded-t">
                    {m.counts[1] > 0 && (
                      <div style={{ height: `${h1}%` }} className="bg-sky-500 w-full" />
                    )}
                    {m.counts[2] > 0 && (
                      <div style={{ height: `${h2}%` }} className="bg-teal-500 w-full" />
                    )}
                    {m.counts[3] > 0 && (
                      <div style={{ height: `${h3}%` }} className="bg-indigo-500 w-full" />
                    )}
                    {m.counts[4] > 0 && (
                      <div style={{ height: `${h4}%` }} className="bg-slate-700 w-full" />
                    )}
                  </div>
                  <span
                    className={`mt-2 pb-1 text-[11px] font-mono-tabular ${
                      isSelected ? 'text-sky-700 font-bold' : 'text-slate-500'
                    }`}
                  >
                    {shortLabel}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {selectedMonthDetail && (
          <div className="pt-2 border-t border-slate-100 space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-900">
                {selectedMonthDetail.monthLabel} 교체 예정 목록 ({selectedMonthDetail.total}건)
              </p>
              <button
                type="button"
                onClick={() => setSelectedMonthKey(null)}
                className="text-xs text-slate-500 hover:text-slate-900"
              >
                닫기
              </button>
            </div>
            {selectedMonthDetail.items.length === 0 ? (
              <p className="text-xs text-slate-500">이 달에는 교체 예정 필터가 없습니다.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {selectedMonthDetail.items.map((ev, idx) => (
                  <div
                    key={`${ev.purifierName}-${ev.stage}-${idx}`}
                    className="px-3 py-2 border border-slate-200 rounded-lg text-xs flex items-center justify-between gap-2"
                  >
                    <span className="font-medium text-slate-900 truncate">
                      {ev.purifierName} · {ev.stage}단계
                    </span>
                    <span className="font-mono-tabular text-slate-500 shrink-0">
                      {ev.dueDate}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
