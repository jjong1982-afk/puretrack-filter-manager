import { useState } from 'react';
import { Bell, CalendarPlus, CheckCircle2, Download, Sliders } from 'lucide-react';
import {
  DEFAULT_STAGE_CYCLES,
  Purifier,
  ReplacementLog,
  SCHEMA_LIMITS,
  STAGE_SHORT_NAMES,
  StageNumber,
  UserSettings,
} from '../types/filter';
import {
  downloadTextFile,
  exportBackupCsv,
  generateIcsContent,
  getAllStageStatuses,
  getTodayIso,
} from '../lib/filterEngine';

interface SettingsViewProps {
  purifiers: Purifier[];
  logs: ReplacementLog[];
  settings: UserSettings;
  defaultCycles: Record<StageNumber, number>;
  onBulkUpdateCycles: (cycles: Record<StageNumber, number>) => Promise<void>;
  onUpdatePreferences: (prefs: {
    alertLeadDays: number;
    browserNotifyEnabled: boolean;
    defaultHorizonMonths: number;
  }) => Promise<void>;
}

export function SettingsView({
  purifiers,
  logs,
  settings,
  defaultCycles,
  onBulkUpdateCycles,
  onUpdatePreferences,
}: SettingsViewProps) {
  const [cycles, setCycles] = useState<Record<StageNumber, number>>({ ...defaultCycles });
  const [savingCycles, setSavingCycles] = useState(false);
  const [cycleFeedback, setCycleFeedback] = useState<string | null>(null);

  const [leadDays, setLeadDays] = useState(settings.alertLeadDays);
  const [defaultHorizon, setDefaultHorizon] = useState(settings.defaultHorizonMonths);
  const [browserNotify, setBrowserNotify] = useState(settings.browserNotifyEnabled);
  const [permissionState, setPermissionState] = useState<string>(
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const todayIso = getTodayIso();

  const handleApplyCycles = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCycles(true);
    setCycleFeedback(null);
    const sanitized: Record<StageNumber, number> = {
      1: Math.max(SCHEMA_LIMITS.CYCLE_MIN, Math.min(SCHEMA_LIMITS.CYCLE_MAX, Math.round(cycles[1] || 3))),
      2: Math.max(SCHEMA_LIMITS.CYCLE_MIN, Math.min(SCHEMA_LIMITS.CYCLE_MAX, Math.round(cycles[2] || 6))),
      3: Math.max(SCHEMA_LIMITS.CYCLE_MIN, Math.min(SCHEMA_LIMITS.CYCLE_MAX, Math.round(cycles[3] || 12))),
      4: Math.max(SCHEMA_LIMITS.CYCLE_MIN, Math.min(SCHEMA_LIMITS.CYCLE_MAX, Math.round(cycles[4] || 12))),
    };
    setCycles(sanitized);
    try {
      await onBulkUpdateCycles(sanitized);
      setCycleFeedback(
        purifiers.length > 0
          ? `등록된 정수기 ${purifiers.length}대 전체와 신규 추가 기본값에 새 교체 주기를 적용했습니다.`
          : '새 정수기 추가 시 적용될 기본 교체 주기를 저장했습니다.'
      );
    } finally {
      setSavingCycles(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      await onUpdatePreferences({
        alertLeadDays: Math.max(
          SCHEMA_LIMITS.LEAD_DAYS_MIN,
          Math.min(SCHEMA_LIMITS.LEAD_DAYS_MAX, leadDays)
        ),
        browserNotifyEnabled: browserNotify,
        defaultHorizonMonths: Math.max(
          SCHEMA_LIMITS.HORIZON_MIN,
          Math.min(SCHEMA_LIMITS.HORIZON_MAX, defaultHorizon)
        ),
      });
      setFeedback('알림 및 기본 설정이 클라우드에 저장되었습니다.');
    } finally {
      setSaving(false);
    }
  };

  const handleRequestBrowserNotify = async () => {
    if (typeof Notification === 'undefined') {
      setFeedback('이 브라우저는 데스크톱/모바일 웹 알림을 지원하지 않습니다.');
      return;
    }
    const perm = await Notification.requestPermission();
    setPermissionState(perm);
    if (perm === 'granted') {
      setBrowserNotify(true);
      await onUpdatePreferences({
        alertLeadDays: leadDays,
        browserNotifyEnabled: true,
        defaultHorizonMonths: defaultHorizon,
      });
      new Notification('필터노트 알림 활성화 완료', {
        body: `교체 예정일 ${leadDays}일 전부터 임박 알림을 표시합니다.`,
      });
      setFeedback('브라우저 알림이 허용되었습니다.');
    } else {
      setBrowserNotify(false);
      setFeedback('브라우저 설정에서 알림 권한이 차단되어 있습니다.');
    }
  };

  const handleExportAllIcs = () => {
    const statuses = getAllStageStatuses(purifiers, todayIso, leadDays);
    if (statuses.length === 0) {
      setFeedback('내보낼 활성 정수기 일정이 없습니다.');
      return;
    }
    const ics = generateIcsContent(statuses);
    downloadTextFile(`filternote-all-schedule-${todayIso}.ics`, ics, 'text/calendar;charset=utf-8');
    setFeedback(`활성 필터 ${statuses.length}건의 일정을 .ics 파일로 저장했습니다.`);
  };

  const handleExportCsv = () => {
    const csv = exportBackupCsv(purifiers, logs);
    downloadTextFile(`filternote-backup-${todayIso}.csv`, csv, 'text/csv;charset=utf-8');
    setFeedback('전체 지점 현황 및 교체 이력을 CSV 파일로 다운로드했습니다.');
  };

  return (
    <div className="space-y-6 max-w-3xl">
      {/* 1. Filter Replacement Cycle Settings */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2 text-sky-700 text-xs font-semibold">
              <Sliders className="w-4 h-4" />
              <span>단계별 교체 주기 관리</span>
            </div>
            <h1 className="text-xl font-bold text-slate-900 mt-1">
              1~4단계 필터 교체 주기 설정
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              각 단계의 개월 수를 수정한 뒤 일괄 적용하면 등록된 모든 정수기와 새 정수기에 바로 반영됩니다.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCycles({ ...DEFAULT_STAGE_CYCLES })}
            className="text-xs font-medium text-sky-700 hover:underline whitespace-nowrap"
          >
            표준값(3·6·12·12) 복원
          </button>
        </div>

        <form onSubmit={handleApplyCycles} className="space-y-4 pt-3 border-t border-slate-100">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {([1, 2, 3, 4] as StageNumber[]).map((stage) => (
              <div
                key={stage}
                className="p-3 border border-slate-200 rounded-lg bg-slate-50/50 space-y-1.5"
              >
                <label
                  htmlFor={`setting-cycle-${stage}`}
                  className="block text-xs font-semibold text-slate-800"
                >
                  {STAGE_SHORT_NAMES[stage]}
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    id={`setting-cycle-${stage}`}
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
                    className="w-full px-2.5 py-1.5 text-sm font-mono-tabular font-semibold border border-slate-200 rounded-md bg-white text-right min-h-[40px]"
                  />
                  <span className="text-xs text-slate-500 whitespace-nowrap">개월</span>
                </div>
              </div>
            ))}
          </div>

          {cycleFeedback && (
            <div className="flex items-center gap-2 text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2.5">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{cycleFeedback}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-[11px] text-slate-500">
              특정 지점만 예외 주기를 쓰려면 대시보드의 각 지점 편집 버튼을 이용하세요.
            </p>
            <button
              type="submit"
              disabled={savingCycles}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 disabled:opacity-60 rounded-lg transition-colors min-h-[44px] whitespace-nowrap"
            >
              {savingCycles
                ? '적용 중...'
                : `모든 정수기(${purifiers.length}대)에 일괄 적용`}
            </button>
          </div>
        </form>
      </section>

      {/* 2. Notification & Default Horizon Settings */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
        <div>
          <h2 className="text-lg font-bold text-slate-900">알림 및 일정 연동 설정</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            사전 경고 기준일, 브라우저 푸시 알림, 외부 캘린더(.ics) 및 CSV 백업을 관리합니다.
          </p>
        </div>

        <form onSubmit={handleSave} className="space-y-5 pt-4 border-t border-slate-100">
          <div className="space-y-2">
            <label className="block text-sm font-semibold text-slate-900">
              사전 교체 임박 경고 기준일 (D-Day 전)
            </label>
            <div className="flex flex-wrap items-center gap-2">
              {[7, 14, 30].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setLeadDays(d)}
                  className={`px-3.5 py-2 text-xs font-mono-tabular font-semibold rounded-lg border min-h-[40px] ${
                    leadDays === d
                      ? 'bg-sky-600 border-sky-600 text-white'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {d}일 전부터 경고
                </button>
              ))}
              <input
                type="number"
                min={SCHEMA_LIMITS.LEAD_DAYS_MIN}
                max={SCHEMA_LIMITS.LEAD_DAYS_MAX}
                value={leadDays}
                onChange={(e) => setLeadDays(parseInt(e.target.value || '14', 10))}
                aria-label="임박 기준 일수"
                className="w-20 px-3 py-2 text-sm font-mono-tabular border border-slate-200 rounded-lg text-right min-h-[40px]"
              />
              <span className="text-xs text-slate-500">일</span>
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-sm font-semibold text-slate-900">
              기본 구매 수량 계산 기간
            </label>
            <div className="flex flex-wrap items-center gap-2">
              {[10, 11, 12].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setDefaultHorizon(m)}
                  className={`px-3.5 py-2 text-xs font-mono-tabular font-semibold rounded-lg border min-h-[40px] ${
                    defaultHorizon === m
                      ? 'bg-sky-600 border-sky-600 text-white'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {m}개월
                </button>
              ))}
            </div>
          </div>

          <div className="pt-2 flex items-center justify-between gap-4 border-t border-slate-100">
            <div className="space-y-0.5">
              <p className="text-sm font-semibold text-slate-900">브라우저 알림</p>
              <p className="text-xs text-slate-500">
                현재 권한 상태:{' '}
                <span className="font-mono-tabular font-medium text-slate-700">
                  {permissionState === 'granted'
                    ? '허용됨'
                    : permissionState === 'denied'
                    ? '차단됨'
                    : permissionState === 'unsupported'
                    ? '미지원 브라우저'
                    : '요청 전'}
                </span>
              </p>
            </div>
            <button
              type="button"
              onClick={handleRequestBrowserNotify}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-sky-700 bg-sky-50 hover:bg-sky-100 rounded-lg transition-colors min-h-[40px] whitespace-nowrap shrink-0"
            >
              <Bell className="w-4 h-4" />
              <span>알림 허용 및 테스트</span>
            </button>
          </div>

          {feedback && (
            <div className="flex items-center gap-2 text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2.5">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{feedback}</span>
            </div>
          )}

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 disabled:opacity-60 rounded-lg transition-colors min-h-[44px]"
            >
              {saving ? '저장 중...' : '알림 설정 저장'}
            </button>
          </div>
        </form>
      </section>

      {/* 3. Export Section */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h2 className="text-base font-semibold text-slate-900">일정 내보내기 및 데이터 백업</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={handleExportAllIcs}
            className="p-4 text-left border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors space-y-1"
          >
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <CalendarPlus className="w-4 h-4 text-sky-600" />
              <span>전체 교체 일정 .ics 다운로드</span>
            </div>
            <p className="text-xs text-slate-500">
              구글 캘린더 · 애플 캘린더에 등록해 D-1 푸시 알림을 받으세요.
            </p>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            className="p-4 text-left border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors space-y-1"
          >
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Download className="w-4 h-4 text-slate-600" />
              <span>전체 현황 · 이력 CSV 백업</span>
            </div>
            <p className="text-xs text-slate-500">
              엑셀에서 열 수 있는 UTF-8 CSV 파일로 즉시 내려받습니다.
            </p>
          </button>
        </div>
      </section>
    </div>
  );
}
