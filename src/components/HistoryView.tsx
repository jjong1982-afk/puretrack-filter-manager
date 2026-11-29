import { useMemo, useState } from 'react';
import { Check, Edit3, History, Search, Trash2, X } from 'lucide-react';
import {
  Purifier,
  ReplacementLog,
  SCHEMA_LIMITS,
  STAGE_SHORT_NAMES,
  StageNumber,
} from '../types/filter';

interface HistoryViewProps {
  logs: ReplacementLog[];
  purifiers: Purifier[];
  loading: boolean;
  onUpdateLog: (
    logId: string,
    updates: { stage: StageNumber; replacedAt: string; note: string }
  ) => Promise<void>;
  onDeleteLog: (logId: string) => Promise<void>;
}

export function HistoryView({
  logs,
  purifiers,
  loading,
  onUpdateLog,
  onDeleteLog,
}: HistoryViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterPurifierId, setFilterPurifierId] = useState<string>('all');
  const [filterStage, setFilterStage] = useState<'all' | StageNumber>('all');
  const [editingLogId, setEditingLogId] = useState<string | null>(null);
  const [editStage, setEditStage] = useState<StageNumber>(1);
  const [editDate, setEditDate] = useState<string>('');
  const [editNote, setEditNote] = useState<string>('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const filteredLogs = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return logs.filter((log) => {
      if (filterPurifierId !== 'all' && log.purifierId !== filterPurifierId) return false;
      if (filterStage !== 'all' && log.stage !== filterStage) return false;
      if (
        q &&
        !log.purifierName.toLowerCase().includes(q) &&
        !log.note.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [logs, filterPurifierId, filterStage, searchTerm]);

  const startEdit = (log: ReplacementLog) => {
    setEditingLogId(log.id);
    setEditStage(log.stage);
    setEditDate(log.replacedAt);
    setEditNote(log.note);
    setConfirmDeleteId(null);
  };

  const handleSaveEdit = async (logId: string) => {
    setBusyId(logId);
    try {
      await onUpdateLog(logId, {
        stage: editStage,
        replacedAt: editDate,
        note: editNote,
      });
      setEditingLogId(null);
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (logId: string) => {
    setBusyId(logId);
    try {
      await onDeleteLog(logId);
      setConfirmDeleteId(null);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-slate-900">필터 교체 이력</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              지점별로 언제 어떤 단계의 필터를 교체했는지 클라우드에 영구 보관됩니다.
            </p>
          </div>
          <span className="text-xs font-mono-tabular text-slate-500">
            총 {filteredLogs.length}건
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 pt-2 border-t border-slate-100">
          <div className="sm:col-span-5 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="지점명 또는 메모 검색..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500 min-h-[42px]"
            />
          </div>

          <div className="sm:col-span-4">
            <select
              value={filterPurifierId}
              onChange={(e) => setFilterPurifierId(e.target.value)}
              aria-label="지점 필터"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-sky-500 min-h-[42px]"
            >
              <option value="all">모든 지점</option>
              {purifiers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-3">
            <select
              value={filterStage}
              onChange={(e) =>
                setFilterStage(
                  e.target.value === 'all' ? 'all' : (parseInt(e.target.value, 10) as StageNumber)
                )
              }
              aria-label="단계 필터"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-sky-500 min-h-[42px]"
            >
              <option value="all">모든 단계</option>
              <option value="1">1단계</option>
              <option value="2">2단계</option>
              <option value="3">3단계</option>
              <option value="4">4단계</option>
            </select>
          </div>
        </div>
      </section>

      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-12 bg-slate-100 rounded-lg animate-pulse" />
            ))}
          </div>
        ) : filteredLogs.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <History className="w-7 h-7 text-slate-300 mx-auto" />
            <p className="text-sm font-medium text-slate-700">표시할 교체 이력이 없습니다</p>
            <p className="text-xs text-slate-500">
              대시보드에서 필터 교체 기록을 저장하면 이곳에 날짜순으로 누적됩니다.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredLogs.map((log) => {
              const isEditing = editingLogId === log.id;
              const isConfirmDelete = confirmDeleteId === log.id;
              const isBusy = busyId === log.id;

              if (isEditing) {
                return (
                  <div key={log.id} className="p-4 bg-slate-50 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                      <div className="sm:col-span-3 text-sm font-semibold text-slate-900">
                        {log.purifierName}
                      </div>
                      <div className="sm:col-span-3">
                        <select
                          value={editStage}
                          onChange={(e) =>
                            setEditStage(parseInt(e.target.value, 10) as StageNumber)
                          }
                          className="w-full px-2.5 py-1.5 text-sm border border-slate-200 rounded-md bg-white min-h-[38px]"
                        >
                          <option value={1}>1단계</option>
                          <option value={2}>2단계</option>
                          <option value={3}>3단계</option>
                          <option value={4}>4단계</option>
                        </select>
                      </div>
                      <div className="sm:col-span-3">
                        <input
                          type="date"
                          value={editDate}
                          onChange={(e) => setEditDate(e.target.value)}
                          className="w-full px-2.5 py-1.5 text-sm font-mono-tabular border border-slate-200 rounded-md bg-white min-h-[38px]"
                        />
                      </div>
                      <div className="sm:col-span-3 flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => handleSaveEdit(log.id)}
                          disabled={isBusy}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-md min-h-[36px]"
                        >
                          <Check className="w-3.5 h-3.5" />
                          저장
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingLogId(null)}
                          className="p-1.5 text-slate-500 hover:text-slate-800 rounded-md min-h-[36px] min-w-[36px] flex items-center justify-center"
                          aria-label="편집 취소"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    <input
                      type="text"
                      maxLength={SCHEMA_LIMITS.LOG_NOTE_MAX}
                      value={editNote}
                      onChange={(e) => setEditNote(e.target.value)}
                      placeholder="메모 입력..."
                      className="w-full px-3 py-1.5 text-sm border border-slate-200 rounded-md bg-white min-h-[38px]"
                    />
                  </div>
                );
              }

              return (
                <div
                  key={log.id}
                  className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-slate-50/70"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm">
                      <span className="font-mono-tabular font-semibold text-slate-900">
                        {log.replacedAt}
                      </span>
                      <span className="text-slate-300" aria-hidden="true">·</span>
                      <span className="font-semibold text-slate-900">{log.purifierName}</span>
                      <span className="text-slate-300" aria-hidden="true">·</span>
                      <span className="text-slate-700">{STAGE_SHORT_NAMES[log.stage]}</span>
                      {log.deductedInventory && (
                        <>
                          <span className="text-slate-300" aria-hidden="true">·</span>
                          <span className="text-xs text-slate-500">재고 차감됨</span>
                        </>
                      )}
                    </div>
                    {log.note && <p className="text-xs text-slate-500 truncate">{log.note}</p>}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                    {isConfirmDelete ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleDelete(log.id)}
                          disabled={isBusy}
                          className="px-2.5 py-1 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-md min-h-[34px]"
                        >
                          삭제 확인
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2.5 py-1 text-xs text-slate-600 hover:bg-slate-100 rounded-md min-h-[34px]"
                        >
                          취소
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => startEdit(log)}
                          className="p-2 text-slate-400 hover:text-slate-800 hover:bg-slate-100 rounded-lg min-h-[36px] min-w-[36px] flex items-center justify-center"
                          aria-label="이력 수정"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(log.id)}
                          className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg min-h-[36px] min-w-[36px] flex items-center justify-center"
                          aria-label="이력 삭제"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
