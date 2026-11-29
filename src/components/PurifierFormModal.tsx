import { useState, useEffect } from 'react';
import { Trash2, X } from 'lucide-react';
import {
  DEFAULT_STAGE_CYCLES,
  Purifier,
  SCHEMA_LIMITS,
  STAGE_SHORT_NAMES,
  StageNumber,
} from '../types/filter';
import { getTodayIso } from '../lib/filterEngine';

export interface PurifierFormValues {
  name: string;
  locationNote: string;
  isActive: boolean;
  stage1CycleMonths: number;
  stage1LastReplacedAt: string;
  stage2CycleMonths: number;
  stage2LastReplacedAt: string;
  stage3CycleMonths: number;
  stage3LastReplacedAt: string;
  stage4CycleMonths: number;
  stage4LastReplacedAt: string;
}

interface PurifierFormModalProps {
  isOpen: boolean;
  editingPurifier: Purifier | null;
  defaultCycles?: Record<StageNumber, number>;
  onClose: () => void;
  onSave: (values: PurifierFormValues, existingId?: string) => Promise<void>;
  onDelete?: (purifierId: string) => Promise<void>;
}

export function PurifierFormModal({
  isOpen,
  editingPurifier,
  defaultCycles = DEFAULT_STAGE_CYCLES,
  onClose,
  onSave,
  onDelete,
}: PurifierFormModalProps) {
  const today = getTodayIso();
  const [name, setName] = useState('');
  const [locationNote, setLocationNote] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [cycles, setCycles] = useState<Record<StageNumber, number>>({ ...defaultCycles });
  const [dates, setDates] = useState<Record<StageNumber, string>>({
    1: today,
    2: today,
    3: today,
    4: today,
  });
  const [submitting, setSubmitting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setConfirmDelete(false);
    setErrorMsg(null);
    if (editingPurifier) {
      setName(editingPurifier.name);
      setLocationNote(editingPurifier.locationNote);
      setIsActive(editingPurifier.isActive);
      setCycles({
        1: editingPurifier.stage1CycleMonths,
        2: editingPurifier.stage2CycleMonths,
        3: editingPurifier.stage3CycleMonths,
        4: editingPurifier.stage4CycleMonths,
      });
      setDates({
        1: editingPurifier.stage1LastReplacedAt,
        2: editingPurifier.stage2LastReplacedAt,
        3: editingPurifier.stage3LastReplacedAt,
        4: editingPurifier.stage4LastReplacedAt,
      });
    } else {
      const nowIso = getTodayIso();
      setName('');
      setLocationNote('');
      setIsActive(true);
      setCycles({ ...defaultCycles });
      setDates({ 1: nowIso, 2: nowIso, 3: nowIso, 4: nowIso });
    }
  }, [isOpen, editingPurifier, defaultCycles]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setErrorMsg('지점 또는 정수기 이름을 입력해 주세요.');
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await onSave(
        {
          name: name.trim(),
          locationNote: locationNote.trim(),
          isActive,
          stage1CycleMonths: cycles[1],
          stage1LastReplacedAt: dates[1],
          stage2CycleMonths: cycles[2],
          stage2LastReplacedAt: dates[2],
          stage3CycleMonths: cycles[3],
          stage3LastReplacedAt: dates[3],
          stage4CycleMonths: cycles[4],
          stage4LastReplacedAt: dates[4],
        },
        editingPurifier?.id
      );
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '저장 중 오류가 발생했습니다.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!editingPurifier || !onDelete) return;
    setSubmitting(true);
    try {
      await onDelete(editingPurifier.id);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '삭제 중 오류가 발생했습니다.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/40 p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="purifier-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-t-2xl sm:rounded-xl w-full max-w-xl max-h-[90vh] overflow-y-auto">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between sticky top-0 bg-white z-10">
          <div>
            <h2 id="purifier-modal-title" className="text-base font-semibold text-slate-900">
              {editingPurifier ? `정수기 수정 · ${editingPurifier.name}` : '새 정수기 지점 추가'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              지점이 늘어나도 1~4단계 주기와 최근 교체일을 개별 설정해 함께 관리할 수 있습니다.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-700 rounded-lg min-h-[40px] min-w-[40px] flex items-center justify-center"
            aria-label="닫기"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="purifier-name" className="block text-xs font-semibold text-slate-700">
                지점명 / 정수기 이름
              </label>
              <input
                id="purifier-name"
                type="text"
                required
                maxLength={SCHEMA_LIMITS.NAME_MAX}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="예: 301호, 별관 주방"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500 min-h-[44px]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="purifier-note" className="block text-xs font-semibold text-slate-700">
                설치 위치 / 모델 메모
              </label>
              <input
                id="purifier-note"
                type="text"
                maxLength={SCHEMA_LIMITS.LOCATION_NOTE_MAX}
                value={locationNote}
                onChange={(e) => setLocationNote(e.target.value)}
                placeholder="예: 싱크대 하부 직수형"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500 min-h-[44px]"
              />
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700">
                1~4단계 교체 주기(개월) 및 최근 교체일
              </span>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setCycles({ ...DEFAULT_STAGE_CYCLES })}
                  className="text-xs text-sky-700 hover:underline font-medium"
                >
                  표준 주기(3·6·12·12)
                </button>
                <span className="text-slate-300" aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => {
                    const nowIso = getTodayIso();
                    setDates({ 1: nowIso, 2: nowIso, 3: nowIso, 4: nowIso });
                  }}
                  className="text-xs text-slate-600 hover:text-slate-900"
                >
                  교체일 모두 오늘로
                </button>
              </div>
            </div>

            <div className="border border-slate-200 rounded-lg divide-y divide-slate-100">
              {([1, 2, 3, 4] as StageNumber[]).map((stage) => (
                <div
                  key={stage}
                  className="p-3 grid grid-cols-1 sm:grid-cols-12 gap-3 items-center"
                >
                  <div className="sm:col-span-5 text-sm font-medium text-slate-900">
                    {STAGE_SHORT_NAMES[stage]}
                  </div>
                  <div className="sm:col-span-3 flex items-center gap-1.5">
                    <input
                      type="number"
                      min={SCHEMA_LIMITS.CYCLE_MIN}
                      max={SCHEMA_LIMITS.CYCLE_MAX}
                      value={cycles[stage]}
                      onChange={(e) =>
                        setCycles((prev) => ({
                          ...prev,
                          [stage]: Math.max(1, Math.min(36, parseInt(e.target.value || '1', 10))),
                        }))
                      }
                      aria-label={`${stage}단계 교체 주기(개월)`}
                      className="w-16 px-2.5 py-1.5 text-sm font-mono-tabular border border-slate-200 rounded-md text-right focus:outline-none focus:ring-2 focus:ring-sky-500 min-h-[40px]"
                    />
                    <span className="text-xs text-slate-500 whitespace-nowrap">개월</span>
                  </div>
                  <div className="sm:col-span-4">
                    <input
                      type="date"
                      required
                      value={dates[stage]}
                      onChange={(e) =>
                        setDates((prev) => ({
                          ...prev,
                          [stage]: e.target.value,
                        }))
                      }
                      aria-label={`${stage}단계 마지막 교체일`}
                      className="w-full px-2.5 py-1.5 text-sm font-mono-tabular border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-sky-500 min-h-[40px]"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between pt-1">
            <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-sky-600 focus:ring-sky-500"
              />
              <span className="text-sm text-slate-700">활성 관리 대상에 포함 (알림 및 발주 계산 포함)</span>
            </label>
          </div>

          {errorMsg && (
            <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {errorMsg}
            </p>
          )}

          <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
            {editingPurifier && onDelete ? (
              confirmDelete ? (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-red-600 font-medium">정말 삭제할까요?</span>
                  <button
                    type="button"
                    onClick={handleDelete}
                    disabled={submitting}
                    className="px-3 py-1.5 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg min-h-[36px]"
                  >
                    삭제 확인
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="px-2.5 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded-lg min-h-[36px]"
                  >
                    취소
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50 rounded-lg transition-colors min-h-[40px]"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>정수기 삭제</span>
                </button>
              )
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2.5 ml-auto">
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
                {submitting ? '저장 중...' : editingPurifier ? '수정 저장' : '정수기 추가'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
