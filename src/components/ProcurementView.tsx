import { useMemo, useState } from 'react';
import { Calculator, Minus, Package, Plus, ShoppingCart } from 'lucide-react';
import {
  Purifier,
  SCHEMA_LIMITS,
  StageNumber,
  UserSettings,
} from '../types/filter';
import { calculateProcurement, getTodayIso } from '../lib/filterEngine';

interface ProcurementViewProps {
  purifiers: Purifier[];
  settings: UserSettings;
  onUpdateStock: (stocks: {
    stockStage1: number;
    stockStage2: number;
    stockStage3: number;
    stockStage4: number;
  }) => Promise<void>;
}

export function ProcurementView({
  purifiers,
  settings,
  onUpdateStock,
}: ProcurementViewProps) {
  const activePurifiers = useMemo(() => purifiers.filter((p) => p.isActive), [purifiers]);

  const [horizonMonths, setHorizonMonths] = useState<number>(
    settings.defaultHorizonMonths || 12
  );
  const [excludedIds, setExcludedIds] = useState<string[]>([]);
  const [extraPurifierCount, setExtraPurifierCount] = useState<number>(0);
  const [savingStock, setSavingStock] = useState(false);

  const selectedPurifierIds = useMemo(
    () => activePurifiers.filter((p) => !excludedIds.includes(p.id)).map((p) => p.id),
    [activePurifiers, excludedIds]
  );

  const todayIso = getTodayIso();

  const simulation = useMemo(
    () =>
      calculateProcurement({
        purifiers,
        selectedPurifierIds,
        horizonMonths,
        extraPurifierCount,
        settings,
        todayIso,
      }),
    [purifiers, selectedPurifierIds, horizonMonths, extraPurifierCount, settings, todayIso]
  );

  const togglePurifierSelection = (id: string) => {
    setExcludedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const adjustStageStock = async (stage: StageNumber, nextVal: number) => {
    const clamped = Math.max(
      SCHEMA_LIMITS.STOCK_MIN,
      Math.min(SCHEMA_LIMITS.STOCK_MAX, Math.round(nextVal))
    );
    setSavingStock(true);
    try {
      await onUpdateStock({
        stockStage1: stage === 1 ? clamped : settings.stockStage1,
        stockStage2: stage === 2 ? clamped : settings.stockStage2,
        stockStage3: stage === 3 ? clamped : settings.stockStage3,
        stockStage4: stage === 4 ? clamped : settings.stockStage4,
      });
    } finally {
      setSavingStock(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header & Controls */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-sky-700 text-xs font-semibold">
              <Calculator className="w-4 h-4" />
              <span>실제 교체일 + 보유 재고 연동 시뮬레이션</span>
            </div>
            <h1 className="text-xl font-bold text-slate-900">
              10~12개월 필터 구매 수량 정밀 계산기
            </h1>
            <p className="text-sm text-slate-600">
              선택한 지점들의 마지막 교체일로부터 목표 기간({simulation.startDate} ~ {simulation.endDate}) 내에 도래하는 교체 횟수를 모두 산출한 뒤, 현재 창고 재고를 차감합니다.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-4 border-t border-slate-100">
          {/* Horizon selector */}
          <div className="lg:col-span-5 space-y-2">
            <label className="block text-xs font-semibold text-slate-700">
              목표 사용 기간 (개월)
            </label>
            <div className="flex flex-wrap items-center gap-2">
              {[10, 11, 12].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setHorizonMonths(m)}
                  className={`px-4 py-2 text-sm font-mono-tabular font-semibold rounded-lg border transition-colors min-h-[42px] ${
                    horizonMonths === m
                      ? 'bg-sky-600 border-sky-600 text-white'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {m}개월
                </button>
              ))}
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min={SCHEMA_LIMITS.HORIZON_MIN}
                  max={SCHEMA_LIMITS.HORIZON_MAX}
                  value={horizonMonths}
                  onChange={(e) =>
                    setHorizonMonths(
                      Math.max(1, Math.min(36, parseInt(e.target.value || '12', 10)))
                    )
                  }
                  aria-label="직접 입력 개월 수"
                  className="w-20 px-3 py-2 text-sm font-mono-tabular border border-slate-200 rounded-lg text-right min-h-[42px]"
                />
                <span className="text-xs text-slate-500">개월</span>
              </div>
            </div>
          </div>

          {/* Expansion simulator */}
          <div className="lg:col-span-4 space-y-2">
            <label className="block text-xs font-semibold text-slate-700">
              향후 정수기 추가 증설 시뮬레이션
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setExtraPurifierCount((c) => Math.max(0, c - 1))}
                className="p-2 border border-slate-200 rounded-lg hover:bg-slate-50 min-h-[42px] min-w-[42px] flex items-center justify-center"
                aria-label="추가 정수기 감소"
              >
                <Minus className="w-4 h-4 text-slate-600" />
              </button>
              <span className="px-4 py-2 text-sm font-mono-tabular font-semibold border border-slate-200 rounded-lg bg-slate-50 min-h-[42px] flex items-center">
                +{extraPurifierCount}대 추가 가정
              </span>
              <button
                type="button"
                onClick={() => setExtraPurifierCount((c) => Math.min(10, c + 1))}
                className="p-2 border border-slate-200 rounded-lg hover:bg-slate-50 min-h-[42px] min-w-[42px] flex items-center justify-center"
                aria-label="추가 정수기 증가"
              >
                <Plus className="w-4 h-4 text-slate-600" />
              </button>
            </div>
            <p className="text-[11px] text-slate-500">
              2~3대 추가 설치 예정이라면 +2 또는 +3으로 미리 예비 필터 수량을 합산해 보세요.
            </p>
          </div>

          {/* Total badge */}
          <div className="lg:col-span-3 bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-col justify-center">
            <span className="text-xs font-medium text-slate-500">최종 발주 권장 총량</span>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-2xl font-bold font-mono-tabular text-sky-700">
                총 {simulation.totalToBuy}개
              </span>
              <span className="text-xs font-mono-tabular text-slate-500">
                (필요 {simulation.totalRequired}개)
              </span>
            </div>
          </div>
        </div>

        {/* Location checkboxes */}
        <div className="pt-4 border-t border-slate-100 space-y-2">
          <span className="block text-xs font-semibold text-slate-700">
            계산에 포함할 정수기 지점 ({selectedPurifierIds.length}/{activePurifiers.length}대 선택)
          </span>
          <div className="flex flex-wrap gap-2">
            {activePurifiers.map((p) => {
              const checked = !excludedIds.includes(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => togglePurifierSelection(p.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors min-h-[36px] ${
                    checked
                      ? 'bg-sky-50 border-sky-300 text-sky-900'
                      : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50'
                  }`}
                >
                  {checked ? '✓ ' : ''}{p.name}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Stage Procurement & Stock Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ShoppingCart className="w-4 h-4 text-sky-600" />
            <h2 className="text-base font-semibold text-slate-900">
              단계별 필요 수량 · 보유 재고 · 최종 구매 수량
            </h2>
          </div>
          <span className="text-xs text-slate-500">
            {savingStock ? '재고 클라우드 저장 중...' : '보유 재고 수정 시 즉시 클라우드에 저장됩니다'}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[680px]">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                <th className="py-3 px-6">필터 단계</th>
                <th className="py-3 px-4 text-right">{horizonMonths}개월 총 필요량</th>
                <th className="py-3 px-4 text-center">현재 보유 재고 (창고)</th>
                <th className="py-3 px-4 text-right">최종 구매 필요 수량</th>
                <th className="py-3 px-6 text-right">기간 종료 후 잔여 재고</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {simulation.stageSummaries.map((row) => (
                <tr key={row.stage} className="hover:bg-slate-50/60">
                  <td className="py-4 px-6">
                    <p className="font-semibold text-slate-900">{row.stageLabel}</p>
                    <p className="text-xs text-slate-500 font-mono-tabular">
                      표준 {row.cycleMonthsDefault}개월 주기
                    </p>
                  </td>
                  <td className="py-4 px-4 text-right font-mono-tabular font-semibold text-slate-900">
                    {row.requiredCount}개
                  </td>
                  <td className="py-4 px-4">
                    <div className="flex items-center justify-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => adjustStageStock(row.stage, row.currentStock - 1)}
                        className="p-1.5 border border-slate-200 rounded-md hover:bg-slate-100 min-h-[36px] min-w-[36px] flex items-center justify-center"
                        aria-label={`${row.stage}단계 재고 1 감소`}
                      >
                        <Minus className="w-3.5 h-3.5 text-slate-600" />
                      </button>
                      <input
                        type="number"
                        min={0}
                        max={9999}
                        value={row.currentStock}
                        onChange={(e) =>
                          adjustStageStock(row.stage, parseInt(e.target.value || '0', 10))
                        }
                        aria-label={`${row.stage}단계 보유 재고`}
                        className="w-16 px-2 py-1.5 text-center font-mono-tabular text-sm border border-slate-200 rounded-md min-h-[36px]"
                      />
                      <button
                        type="button"
                        onClick={() => adjustStageStock(row.stage, row.currentStock + 1)}
                        className="p-1.5 border border-slate-200 rounded-md hover:bg-slate-100 min-h-[36px] min-w-[36px] flex items-center justify-center"
                        aria-label={`${row.stage}단계 재고 1 증가`}
                      >
                        <Plus className="w-3.5 h-3.5 text-slate-600" />
                      </button>
                    </div>
                  </td>
                  <td className="py-4 px-4 text-right font-mono-tabular">
                    <span
                      className={`text-base font-bold ${
                        row.netToBuy > 0 ? 'text-sky-700' : 'text-emerald-700'
                      }`}
                    >
                      {row.netToBuy > 0 ? `${row.netToBuy}개 구매` : '구매 불필요 (0개)'}
                    </span>
                  </td>
                  <td className="py-4 px-6 text-right font-mono-tabular text-slate-600">
                    {row.remainingStockAfter}개
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Per-Purifier Breakdown */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center gap-2">
          <Package className="w-4 h-4 text-slate-500" />
          <h2 className="text-base font-semibold text-slate-900">
            지점별 {horizonMonths}개월 소모량 산출 내역
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[600px]">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                <th className="py-3 px-6">지점명</th>
                <th className="py-3 px-4 text-right">1단계</th>
                <th className="py-3 px-4 text-right">2단계</th>
                <th className="py-3 px-4 text-right">3단계</th>
                <th className="py-3 px-4 text-right">4단계</th>
                <th className="py-3 px-6 text-right">지점 합계</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {simulation.perPurifierBreakdown.map((item) => (
                <tr key={item.purifierId} className="hover:bg-slate-50/60">
                  <td className="py-3 px-6 font-medium text-slate-900">
                    {item.purifierName}
                    {item.isSimulatedExtra && (
                      <span className="ml-2 text-xs text-sky-700">(증설 가정)</span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-right font-mono-tabular text-slate-700">
                    {item.stageCounts[1]}개
                  </td>
                  <td className="py-3 px-4 text-right font-mono-tabular text-slate-700">
                    {item.stageCounts[2]}개
                  </td>
                  <td className="py-3 px-4 text-right font-mono-tabular text-slate-700">
                    {item.stageCounts[3]}개
                  </td>
                  <td className="py-3 px-4 text-right font-mono-tabular text-slate-700">
                    {item.stageCounts[4]}개
                  </td>
                  <td className="py-3 px-6 text-right font-mono-tabular font-semibold text-slate-900">
                    {item.total}개
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
