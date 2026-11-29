import { useMemo, useState } from 'react';
import {
  AlertCircle,
  CalendarPlus,
  CheckCircle2,
  Clock,
  Edit3,
  LayoutGrid,
  Plus,
  RefreshCw,
  Table2,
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
  formatDDay,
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
  const [statusFilter, setStatusFilter] = useState<'all' | 'urgent' | 'ok'>('all');
  const [viewMode, setViewMode] = useState<'cards' | 'matrix'>('cards');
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
    for (const s of allStatuses) {
      const list = map.get(s.purifierId) || [];
      list.push(s);
      map.set(s.purifierId, list);
    }
    return map;
  }, [allStatuses]);

  const filteredPurifiers = useMemo(() => {
    return purifiers.filter((p) => {
      if (statusFilter === 'all') return true;
      const stages = statusesByPurifier.get(p.id) || [];
      const hasUrgent = stages.some((s) => s.urgency === 'overdue' || s.urgency === 'due_soon');
      return statusFilter === 'urgent' ? hasUrgent : !hasUrgent && p.isActive;
    });
  }, [purifiers, statusFilter, statusesByPurifier]);

  const maxMonthlyTotal = useMemo(() => {
    return Math.max(1, ...procurement12m.monthlySchedule.map((m) => m.total));
  }, [procurement12m.monthlySchedule]);

  const selectedMonthDetail = useMemo(() => {
    if (!selectedMonthKey) return null;
    return procurement12m.monthlySchedule.find((m) => m.monthKey === selectedMonthKey) || null;
  }, [procurement12m.monthlySchedule, selectedMonthKey]);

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
    downloadTextFile(`puretrack-filter-alerts-${todayIso}.ics`, ics, 'text/calendar;charset=utf-8');
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 bg-white border border-slate-200 rounded-xl animate-pulse" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-56 bg-white border border-slate-200 rounded-xl animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (purifiers.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 text-center max-w-2xl mx-auto my-8 space-y-5">
        <div className="space-y-2">
          <h2 className="text-xl font-bold text-slate-900">등록된 정수기가 아직 없습니다</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            기본 5개 지점(고기싸롱, 방앗간, 1201호, 203호, 원단양길)을 한 번에 생성한 뒤, 각 지점의 실제 최근 필터 교체일만 수정하시면 바로 관리를 시작할 수 있습니다.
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
    <div className="space-y-8">
      {/* KPI Summary Strip */}
      <section aria-label="핵심 요약 지표" className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1.5">
          <p className="text-xs font-medium text-slate-500">관리 중인 정수기</p>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold font-mono-tabular text-slate-900">
              {activePurifiers.length}대
            </span>
            <span className="text-xs text-slate-500 font-mono-tabular">
              총 {allStatuses.length}개 필터
            </span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1.5">
          <p className="text-xs font-medium text-slate-500">
            교체 시급 · 임박 ({settings.alertLeadDays}일 이내)
          </p>
          <div className="flex items-baseline justify-between gap-2">
            <span
              className={`text-2xl font-bold font-mono-tabular ${
                overdueCount > 0
                  ? 'text-red-600'
                  : dueSoonCount > 0
                  ? 'text-amber-600'
                  : 'text-emerald-600'
              }`}
            >
              {overdueCount + dueSoonCount}건
            </span>
            <span className="text-xs text-slate-500 font-mono-tabular">
              초과 {overdueCount} · 임박 {dueSoonCount}
            </span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1.5">
          <p className="text-xs font-medium text-slate-500">
            향후 {procurement12m.horizonMonths}개월 총 교체 예정
          </p>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold font-mono-tabular text-slate-900">
              {procurement12m.totalRequired}개
            </span>
            <button
              type="button"
              onClick={onNavigateProcurement}
              className="text-xs font-medium text-sky-700 hover:underline whitespace-nowrap"
            >
              상세 계산 →
            </button>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1.5">
          <p className="text-xs font-medium text-slate-500">
            재고 차감 후 구매 필요
          </p>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold font-mono-tabular text-sky-700">
              {procurement12m.totalToBuy}개
            </span>
            <span className="text-xs text-slate-500 font-mono-tabular">
              보유 {settings.stockStage1 + settings.stockStage2 + settings.stockStage3 + settings.stockStage4}개 반영
            </span>
          </div>
        </div>
      </section>

      {/* Urgent Action Queue */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">교체 알림 대기열</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              교체 기한이 지났거나 {settings.alertLeadDays}일 이내로 다가온 필터를 우선 표시합니다.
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
              모든 활성 정수기 필터가 정상 주기 내에 있습니다. ({settings.alertLeadDays}일 이내 교체 예정 없음)
            </span>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {urgentStatuses.slice(0, 8).map((item) => {
              const targetPurifier = purifiers.find((p) => p.id === item.purifierId);
              const isOverdue = item.urgency === 'overdue';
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
                          className={`text-xs font-semibold font-mono-tabular ${
                            isOverdue ? 'text-red-600' : 'text-amber-700'
                          }`}
                        >
                          {isOverdue ? '기한 초과' : '교체 임박'} ({formatDDay(item.daysRemaining)})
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
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-lg transition-colors min-h-[40px] whitespace-nowrap shrink-0 self-start sm:self-center"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>교체 기록</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Purifier Filter Status Section */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900">지점별 1~4단계 필터 현황</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              각 단계의 마지막 교체일로부터 몇 개월 며칠째 사용 중인지 실시간으로 표시합니다.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setStatusFilter('all')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  statusFilter === 'all'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                전체 ({purifiers.length})
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('urgent')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  statusFilter === 'urgent'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                교체 필요
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('ok')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  statusFilter === 'ok'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                정상
              </button>
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                aria-label="카드 보기"
                className={`p-1.5 rounded-md transition-colors ${
                  viewMode === 'cards' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
                }`}
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('matrix')}
                aria-label="표 보기"
                className={`p-1.5 rounded-md transition-colors ${
                  viewMode === 'matrix' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
                }`}
              >
                <Table2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {viewMode === 'cards' ? (
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            {filteredPurifiers.map((purifier) => {
              const stages = ([1, 2, 3, 4] as StageNumber[]).map((s) =>
                (statusesByPurifier.get(purifier.id) || []).find((st) => st.stage === s) ||
                getAllStageStatuses([purifier], todayIso, settings.alertLeadDays).find(
                  (st) => st.stage === s
                )!
              );
              const urgentStages = stages
                .filter((s) => s && (s.urgency === 'overdue' || s.urgency === 'due_soon'))
                .map((s) => s.stage);

              return (
                <article
                  key={purifier.id}
                  className={`bg-white border border-slate-200 rounded-xl p-5 space-y-4 ${
                    !purifier.isActive ? 'opacity-65' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="text-base font-bold text-slate-900 truncate">
                          {purifier.name}
                        </h3>
                        {!purifier.isActive && (
                          <span className="text-xs text-slate-500">· 일시 중지</span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5 truncate">
                        {purifier.locationNote || '설치 메모 없음'}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          onOpenReplace(
                            purifier,
                            urgentStages.length > 0 ? urgentStages : [1]
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-sky-700 bg-sky-50 hover:bg-sky-100 rounded-lg transition-colors min-h-[36px] whitespace-nowrap"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>교체 기록</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenEditPurifier(purifier)}
                        className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors min-h-[36px] min-w-[36px] flex items-center justify-center"
                        aria-label={`${purifier.name} 설정 수정`}
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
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
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[780px]">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">지점명</th>
                  <th className="py-3 px-4">1단계 (3개월)</th>
                  <th className="py-3 px-4">2단계 (6개월)</th>
                  <th className="py-3 px-4">3단계 (12개월)</th>
                  <th className="py-3 px-4">4단계 (12개월)</th>
                  <th className="py-3 px-4 text-right">관리</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredPurifiers.map((purifier) => (
                  <tr key={purifier.id} className="hover:bg-slate-50/60">
                    <td className="py-3 px-4 align-top">
                      <p className="text-sm font-semibold text-slate-900">{purifier.name}</p>
                      <p className="text-slate-500 mt-0.5">{purifier.locationNote || '-'}</p>
                    </td>
                    {([1, 2, 3, 4] as StageNumber[]).map((stage) => {
                      const st = (statusesByPurifier.get(purifier.id) || []).find(
                        (s) => s.stage === stage
                      );
                      if (!st) return <td key={stage} className="py-3 px-4 text-slate-400">비활성</td>;
                      const color =
                        st.urgency === 'overdue'
                          ? 'text-red-600'
                          : st.urgency === 'due_soon'
                          ? 'text-amber-700'
                          : 'text-slate-900';
                      return (
                        <td key={stage} className="py-3 px-4 align-top">
                          <p className={`font-semibold font-mono-tabular ${color}`}>
                            {formatElapsedKorean(st.elapsedMonths, st.elapsedDays)}
                          </p>
                          <p className="text-slate-500 font-mono-tabular mt-0.5">
                            교체 {st.lastReplacedAt}
                          </p>
                          <button
                            type="button"
                            onClick={() => onOpenReplace(purifier, [stage])}
                            className="mt-1 text-sky-700 hover:underline font-medium"
                          >
                            {formatDDay(st.daysRemaining)} · 기록
                          </button>
                        </td>
                      );
                    })}
                    <td className="py-3 px-4 text-right align-top">
                      <button
                        type="button"
                        onClick={() => onOpenEditPurifier(purifier)}
                        className="px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-md"
                      >
                        편집
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* 12-Month Upcoming Schedule Chart */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              향후 {procurement12m.horizonMonths}개월 월별 필터 교체 예정 추이
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              막대를 클릭하면 해당 월에 교체 예정인 지점과 필터 단계를 확인할 수 있습니다.
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs text-slate-600">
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
