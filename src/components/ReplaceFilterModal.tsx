import { useState, useEffect } from 'react';
import { Check, X, PackageMinus } from 'lucide-react';
import {
  Purifier,
  SCHEMA_LIMITS,
  STAGE_SHORT_NAMES,
  StageNumber,
  UserSettings,
} from '../types/filter';
import { getStageFieldValues, getTodayIso } from '../lib/filterEngine';

interface ReplaceFilterModalProps {
  isOpen: boolean;
  purifier: Purifier | null;
  initialStages: StageNumber[];
  settings: UserSettings;
  onClose: () => void;
  onSubmit: (payload: {
    purifier: Purifier;
    stages: StageNumber[];
    replacedAt: string;
    deductInventory: boolean;
    note: string;
  }) => Promise<void>;
}

export function ReplaceFilterModal({
  isOpen,
  purifier,
  initialStages,
  settings,
  onClose,
  onSubmit,
}: ReplaceFilterModalProps) {
  const [selectedStages, setSelectedStages] = useState<StageNumber[]>(initialStages);
  const [replacedAt, setReplacedAt] = useState<string>(getTodayIso());
  const [deductInventory, setDeductInventory] = useState<boolean>(true);
  const [note, setNote] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setSelectedStages(initialStages.length > 0 ? initialStages : [1]);
      setReplacedAt(getTodayIso());
      setDeductInventory(true);
      setNote('');
      setErrorMsg(null);
    }
  }, [isOpen, initialStages, purifier?.id]);

  if (!isOpen || !purifier) return null;

  const stockMap: Record<StageNumber, number> = {
    1: settings.stockStage1,
    2: settings.stockStage2,
    3: settings.stockStage3,
    4: settings.stockStage4,
  };

  const toggleStage = (stage: StageNumber) => {
    setSelectedStages((prev) =>
      prev.includes(stage)
        ? prev.filter((s) => s !== stage)
        : [...prev, stage].sort((a, b) => a - b)
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedStages.length === 0) {
      setErrorMsg('교체한 필터 단계를 최소 1개 이상 선택해 주세요.');
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await onSubmit({
        purifier,
        stages: selectedStages,
        replacedAt,
        deductInventory,
        note,
      });
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '저장 중 오류가 발생했습니다.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/40 p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="replace-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-t-2xl sm:rounded-xl w-full max-w-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 id="replace-modal-title" className="text-base font-semibold text-slate-900">
              필터 교체 기록 · {purifier.name}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              교체한 단계와 날짜를 선택하면 경과 기간과 다음 예정일이 자동 계산됩니다.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-700 rounded-lg transition-colors min-h-[40px] min-w-[40px] flex items-center justify-center"
            aria-label="닫기"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-700">교체한 필터 단계 선택</label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedStages([1, 2, 3, 4])}
                  className="text-xs text-sky-700 hover:underline font-medium"
                >
                  전체 선택
                </button>
                <span className="text-slate-300" aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => setSelectedStages([])}
                  className="text-xs text-slate-500 hover:text-slate-800"
                >
                  해제
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {([1, 2, 3, 4] as StageNumber[]).map((stage) => {
                const isSelected = selectedStages.includes(stage);
                const { cycleMonths, lastReplacedAt } = getStageFieldValues(purifier, stage);
                const currentStock = stockMap[stage];
                return (
                  <button
                    key={stage}
                    type="button"
                    onClick={() => toggleStage(stage)}
                    className={`text-left p-3 rounded-lg border transition-colors min-h-[44px] ${
                      isSelected
                        ? 'border-sky-600 bg-sky-50/70'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-900">
                        {STAGE_SHORT_NAMES[stage]}
                      </span>
                      <span
                        className={`w-5 h-5 rounded flex items-center justify-center border ${
                          isSelected
                            ? 'bg-sky-600 border-sky-600 text-white'
                            : 'border-slate-300 bg-white'
                        }`}
                      >
                        {isSelected && <Check className="w-3.5 h-3.5" />}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-500 font-mono-tabular">
                      <span>{cycleMonths}개월 주기</span>
                      <span aria-hidden="true">·</span>
                      <span>이전 {lastReplacedAt}</span>
                      <span aria-hidden="true">·</span>
                      <span>재고 {currentStock}개</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="replace-date" className="block text-xs font-semibold text-slate-700">
                실제 교체 일자
              </label>
              <input
                id="replace-date"
                type="date"
                required
                value={replacedAt}
                onChange={(e) => setReplacedAt(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-200 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500 min-h-[44px]"
              />
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-slate-700">보유 재고 연동</span>
              <button
                type="button"
                onClick={() => setDeductInventory((v) => !v)}
                className={`w-full px-3 py-2 text-xs font-medium rounded-lg border flex items-center justify-between gap-2 min-h-[44px] transition-colors ${
                  deductInventory
                    ? 'border-sky-200 bg-sky-50 text-sky-900'
                    : 'border-slate-200 bg-white text-slate-600'
                }`}
              >
                <span className="flex items-center gap-2">
                  <PackageMinus className="w-4 h-4 shrink-0" />
                  <span>재고 각 1개 자동 차감</span>
                </span>
                <span className="font-mono-tabular font-semibold">
                  {deductInventory ? 'ON' : 'OFF'}
                </span>
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="replace-note" className="block text-xs font-semibold text-slate-700">
              교체 메모 (선택)
            </label>
            <input
              id="replace-note"
              type="text"
              maxLength={SCHEMA_LIMITS.LOG_NOTE_MAX}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="예: 누수 점검 완료, 정수기 본체 세척 병행"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500 min-h-[44px]"
            />
          </div>

          {errorMsg && (
            <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {errorMsg}
            </p>
          )}

          <div className="pt-2 flex items-center justify-end gap-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg transition-colors min-h-[44px]"
            >
              취소
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 disabled:opacity-60 rounded-lg transition-colors min-h-[44px]"
            >
              {submitting ? '저장 중...' : `${selectedStages.length}개 단계 교체 저장`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
