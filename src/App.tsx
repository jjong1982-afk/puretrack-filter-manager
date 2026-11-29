import { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  Bell,
  Calculator,
  Droplets,
  History,
  LayoutDashboard,
  LogOut,
  Plus,
} from 'lucide-react';
import {
  auth,
  clampInt,
  db,
  handleFirestoreError,
  OperationType,
  sanitizeIsoDate,
  sanitizePurifierPayload,
  sanitizeString,
  signOutUser,
} from './lib/firebase';
import { getAllStageStatuses, getTodayIso } from './lib/filterEngine';
import {
  DEFAULT_STAGE_CYCLES,
  INITIAL_PURIFIER_PRESETS,
  Purifier,
  ReplacementLog,
  SCHEMA_LIMITS,
  StageNumber,
  UserSettings,
} from './types/filter';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthGate } from './components/AuthGate';
import { DashboardView } from './components/DashboardView';
import { ProcurementView } from './components/ProcurementView';
import { HistoryView } from './components/HistoryView';
import { SettingsView } from './components/SettingsView';
import { ReplaceFilterModal } from './components/ReplaceFilterModal';
import { PurifierFormModal, PurifierFormValues } from './components/PurifierFormModal';

type NavTab = 'dashboard' | 'procurement' | 'history' | 'settings';

const TAB_TITLES: Record<NavTab, string> = {
  dashboard: '대시보드',
  procurement: '구매 수량 계산',
  history: '교체 이력',
  settings: '알림 · 설정',
};

function createDefaultSettings(ownerId: string): UserSettings {
  return {
    ownerId,
    stockStage1: 0,
    stockStage2: 0,
    stockStage3: 0,
    stockStage4: 0,
    alertLeadDays: 14,
    browserNotifyEnabled: false,
    defaultHorizonMonths: 12,
  };
}

function PureTrackApp() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [purifiers, setPurifiers] = useState<Purifier[]>([]);
  const [logs, setLogs] = useState<ReplacementLog[]>([]);
  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [dataLoading, setDataLoading] = useState(true);

  const [replaceModalState, setReplaceModalState] = useState<{
    isOpen: boolean;
    purifier: Purifier | null;
    stages: StageNumber[];
  }>({ isOpen: false, purifier: null, stages: [1] });

  const [purifierModalState, setPurifierModalState] = useState<{
    isOpen: boolean;
    editing: Purifier | null;
  }>({ isOpen: false, editing: null });

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const notifiedSessionRef = useRef(false);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 3500);
  };

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (!firebaseUser) {
        setPurifiers([]);
        setLogs([]);
        setSettings(null);
        setDataLoading(false);
        notifiedSessionRef.current = false;
      }
    });
    return () => unsub();
  }, []);

  // Firestore real-time subscriptions when authenticated
  useEffect(() => {
    if (!authReady || !user) return;

    setDataLoading(true);
    let purifiersLoaded = false;
    let settingsLoaded = false;

    const finishLoadingIfReady = () => {
      if (purifiersLoaded && settingsLoaded) {
        setDataLoading(false);
      }
    };

    const purifiersQuery = query(
      collection(db, 'purifiers'),
      where('ownerId', '==', user.uid)
    );
    const unsubPurifiers = onSnapshot(
      purifiersQuery,
      (snap) => {
        const list: Purifier[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Purifier, 'id'>),
        }));
        list.sort((a, b) => a.name.localeCompare(b.name, 'ko'));
        setPurifiers(list);
        purifiersLoaded = true;
        finishLoadingIfReady();
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'purifiers');
      }
    );

    const logsQuery = query(
      collection(db, 'replacementLogs'),
      where('ownerId', '==', user.uid)
    );
    const unsubLogs = onSnapshot(
      logsQuery,
      (snap) => {
        const list: ReplacementLog[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ReplacementLog, 'id'>),
        }));
        list.sort((a, b) => b.replacedAt.localeCompare(a.replacedAt));
        setLogs(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'replacementLogs');
      }
    );

    let creatingSettings = false;
    const settingsRef = doc(db, 'userSettings', user.uid);
    const unsubSettings = onSnapshot(
      settingsRef,
      async (snap) => {
        if (snap.exists()) {
          setSettings(snap.data() as UserSettings);
          settingsLoaded = true;
          finishLoadingIfReady();
        } else if (!creatingSettings) {
          creatingSettings = true;
          const initial = createDefaultSettings(user.uid);
          try {
            await setDoc(settingsRef, {
              ...initial,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          } catch (error) {
            creatingSettings = false;
            handleFirestoreError(error, OperationType.CREATE, `userSettings/${user.uid}`);
          }
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, `userSettings/${user.uid}`);
      }
    );

    return () => {
      unsubPurifiers();
      unsubLogs();
      unsubSettings();
    };
  }, [authReady, user]);

  const effectiveSettings = useMemo(
    () => settings || createDefaultSettings(user?.uid || 'pending'),
    [settings, user?.uid]
  );

  const urgentCount = useMemo(() => {
    const todayIso = getTodayIso();
    const statuses = getAllStageStatuses(purifiers, todayIso, effectiveSettings.alertLeadDays);
    return statuses.filter((s) => s.urgency === 'overdue' || s.urgency === 'due_soon').length;
  }, [purifiers, effectiveSettings.alertLeadDays]);

  // Trigger one browser notification per session if enabled & urgent items exist
  useEffect(() => {
    if (
      !dataLoading &&
      user &&
      effectiveSettings.browserNotifyEnabled &&
      urgentCount > 0 &&
      !notifiedSessionRef.current &&
      typeof Notification !== 'undefined' &&
      Notification.permission === 'granted'
    ) {
      notifiedSessionRef.current = true;
      new Notification('필터노트 필터 교체 알림', {
        body: `교체가 시급하거나 ${effectiveSettings.alertLeadDays}일 이내로 임박한 필터가 ${urgentCount}건 있습니다.`,
      });
    }
  }, [
    dataLoading,
    user,
    effectiveSettings.browserNotifyEnabled,
    effectiveSettings.alertLeadDays,
    urgentCount,
  ]);

  const defaultCycles = useMemo<Record<StageNumber, number>>(() => {
    if (purifiers.length > 0) {
      return {
        1: purifiers[0].stage1CycleMonths,
        2: purifiers[0].stage2CycleMonths,
        3: purifiers[0].stage3CycleMonths,
        4: purifiers[0].stage4CycleMonths,
      };
    }
    return { ...DEFAULT_STAGE_CYCLES };
  }, [purifiers]);

  const handleBulkUpdateCycles = async (cycles: Record<StageNumber, number>) => {
    if (!user || purifiers.length === 0) return;
    const batch = writeBatch(db);
    for (const p of purifiers) {
      batch.update(doc(db, 'purifiers', p.id), {
        stage1CycleMonths: clampInt(cycles[1], SCHEMA_LIMITS.CYCLE_MIN, SCHEMA_LIMITS.CYCLE_MAX),
        stage2CycleMonths: clampInt(cycles[2], SCHEMA_LIMITS.CYCLE_MIN, SCHEMA_LIMITS.CYCLE_MAX),
        stage3CycleMonths: clampInt(cycles[3], SCHEMA_LIMITS.CYCLE_MIN, SCHEMA_LIMITS.CYCLE_MAX),
        stage4CycleMonths: clampInt(cycles[4], SCHEMA_LIMITS.CYCLE_MIN, SCHEMA_LIMITS.CYCLE_MAX),
        updatedAt: serverTimestamp(),
      });
    }
    try {
      await batch.commit();
      showToast(`등록된 정수기 ${purifiers.length}대의 필터 교체 주기를 일괄 변경했습니다.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'purifiers');
    }
  };

  const handleSeedInitialPurifiers = async () => {
    if (!user) return;
    const todayIso = getTodayIso();
    const batch = writeBatch(db);
    for (const preset of INITIAL_PURIFIER_PRESETS) {
      const ref = doc(collection(db, 'purifiers'));
      const sanitized = sanitizePurifierPayload(
        {
          name: preset.name,
          locationNote: preset.locationNote,
          isActive: true,
          stage1CycleMonths: defaultCycles[1],
          stage1LastReplacedAt: todayIso,
          stage2CycleMonths: defaultCycles[2],
          stage2LastReplacedAt: todayIso,
          stage3CycleMonths: defaultCycles[3],
          stage3LastReplacedAt: todayIso,
          stage4CycleMonths: defaultCycles[4],
          stage4LastReplacedAt: todayIso,
        },
        todayIso
      );
      batch.set(ref, {
        ownerId: user.uid,
        ...sanitized,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    try {
      await batch.commit();
      showToast('기본 5개 지점(고기싸롱, 방앗간, 1201호, 203호, 원단양길)을 등록했습니다.');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'purifiers');
    }
  };

  const handleSavePurifier = async (values: PurifierFormValues, existingId?: string) => {
    if (!user) return;
    const todayIso = getTodayIso();
    const sanitized = sanitizePurifierPayload(values, todayIso);

    if (existingId) {
      const path = `purifiers/${existingId}`;
      try {
        await updateDoc(doc(db, 'purifiers', existingId), {
          ...sanitized,
          updatedAt: serverTimestamp(),
        });
        showToast(`'${sanitized.name}' 정보가 수정되었습니다.`);
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    } else {
      const ref = doc(collection(db, 'purifiers'));
      try {
        await setDoc(ref, {
          ownerId: user.uid,
          ...sanitized,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        showToast(`새 정수기 '${sanitized.name}'이(가) 추가되었습니다.`);
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `purifiers/${ref.id}`);
      }
    }
  };

  const handleDeletePurifier = async (purifierId: string) => {
    const path = `purifiers/${purifierId}`;
    try {
      await deleteDoc(doc(db, 'purifiers', purifierId));
      showToast('정수기가 삭제되었습니다.');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  };

  const handleLogReplacement = async (payload: {
    purifier: Purifier;
    stages: StageNumber[];
    replacedAt: string;
    deductInventory: boolean;
    note: string;
  }) => {
    if (!user) return;
    const todayIso = getTodayIso();
    const cleanDate = sanitizeIsoDate(payload.replacedAt, todayIso);
    const cleanNote = sanitizeString(payload.note, SCHEMA_LIMITS.LOG_NOTE_MAX);
    const cleanPurifierName = sanitizeString(payload.purifier.name, SCHEMA_LIMITS.NAME_MAX);

    const batch = writeBatch(db);
    const purifierUpdate: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };

    const nextStocks = {
      stockStage1: effectiveSettings.stockStage1,
      stockStage2: effectiveSettings.stockStage2,
      stockStage3: effectiveSettings.stockStage3,
      stockStage4: effectiveSettings.stockStage4,
    };

    for (const stage of payload.stages) {
      if (stage === 1) {
        purifierUpdate.stage1LastReplacedAt = cleanDate;
        if (payload.deductInventory) nextStocks.stockStage1 = Math.max(0, nextStocks.stockStage1 - 1);
      } else if (stage === 2) {
        purifierUpdate.stage2LastReplacedAt = cleanDate;
        if (payload.deductInventory) nextStocks.stockStage2 = Math.max(0, nextStocks.stockStage2 - 1);
      } else if (stage === 3) {
        purifierUpdate.stage3LastReplacedAt = cleanDate;
        if (payload.deductInventory) nextStocks.stockStage3 = Math.max(0, nextStocks.stockStage3 - 1);
      } else if (stage === 4) {
        purifierUpdate.stage4LastReplacedAt = cleanDate;
        if (payload.deductInventory) nextStocks.stockStage4 = Math.max(0, nextStocks.stockStage4 - 1);
      }

      const logRef = doc(collection(db, 'replacementLogs'));
      batch.set(logRef, {
        ownerId: user.uid,
        purifierId: payload.purifier.id,
        purifierName: cleanPurifierName,
        stage,
        replacedAt: cleanDate,
        deductedInventory: payload.deductInventory,
        note: cleanNote,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    batch.update(doc(db, 'purifiers', payload.purifier.id), purifierUpdate);

    if (payload.deductInventory && settings) {
      batch.update(doc(db, 'userSettings', user.uid), {
        stockStage1: clampInt(nextStocks.stockStage1, SCHEMA_LIMITS.STOCK_MIN, SCHEMA_LIMITS.STOCK_MAX),
        stockStage2: clampInt(nextStocks.stockStage2, SCHEMA_LIMITS.STOCK_MIN, SCHEMA_LIMITS.STOCK_MAX),
        stockStage3: clampInt(nextStocks.stockStage3, SCHEMA_LIMITS.STOCK_MIN, SCHEMA_LIMITS.STOCK_MAX),
        stockStage4: clampInt(nextStocks.stockStage4, SCHEMA_LIMITS.STOCK_MIN, SCHEMA_LIMITS.STOCK_MAX),
        updatedAt: serverTimestamp(),
      });
    }

    try {
      await batch.commit();
      showToast(
        `${cleanPurifierName} ${payload.stages.map((s) => `${s}단계`).join('·')} 교체 기록을 저장했습니다.`
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `purifiers/${payload.purifier.id}`);
    }
  };

  const handleUpdateStock = async (stocks: {
    stockStage1: number;
    stockStage2: number;
    stockStage3: number;
    stockStage4: number;
  }) => {
    if (!user) return;
    const path = `userSettings/${user.uid}`;
    try {
      await updateDoc(doc(db, 'userSettings', user.uid), {
        stockStage1: clampInt(stocks.stockStage1, SCHEMA_LIMITS.STOCK_MIN, SCHEMA_LIMITS.STOCK_MAX),
        stockStage2: clampInt(stocks.stockStage2, SCHEMA_LIMITS.STOCK_MIN, SCHEMA_LIMITS.STOCK_MAX),
        stockStage3: clampInt(stocks.stockStage3, SCHEMA_LIMITS.STOCK_MIN, SCHEMA_LIMITS.STOCK_MAX),
        stockStage4: clampInt(stocks.stockStage4, SCHEMA_LIMITS.STOCK_MIN, SCHEMA_LIMITS.STOCK_MAX),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  };

  const handleUpdatePreferences = async (prefs: {
    alertLeadDays: number;
    browserNotifyEnabled: boolean;
    defaultHorizonMonths: number;
  }) => {
    if (!user) return;
    const path = `userSettings/${user.uid}`;
    try {
      await updateDoc(doc(db, 'userSettings', user.uid), {
        alertLeadDays: clampInt(
          prefs.alertLeadDays,
          SCHEMA_LIMITS.LEAD_DAYS_MIN,
          SCHEMA_LIMITS.LEAD_DAYS_MAX
        ),
        browserNotifyEnabled: Boolean(prefs.browserNotifyEnabled),
        defaultHorizonMonths: clampInt(
          prefs.defaultHorizonMonths,
          SCHEMA_LIMITS.HORIZON_MIN,
          SCHEMA_LIMITS.HORIZON_MAX
        ),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  };

  const handleUpdateLog = async (
    logId: string,
    updates: { stage: StageNumber; replacedAt: string; note: string }
  ) => {
    const path = `replacementLogs/${logId}`;
    try {
      await updateDoc(doc(db, 'replacementLogs', logId), {
        stage: clampInt(updates.stage, 1, 4),
        replacedAt: sanitizeIsoDate(updates.replacedAt, getTodayIso()),
        note: sanitizeString(updates.note, SCHEMA_LIMITS.LOG_NOTE_MAX),
        updatedAt: serverTimestamp(),
      });
      showToast('교체 이력이 수정되었습니다.');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  };

  const handleDeleteLog = async (logId: string) => {
    const path = `replacementLogs/${logId}`;
    try {
      await deleteDoc(doc(db, 'replacementLogs', logId));
      showToast('교체 이력이 삭제되었습니다.');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-sm text-slate-500">인증 상태를 확인하고 있습니다...</div>
      </div>
    );
  }

  if (!user) {
    return <AuthGate />;
  }

  const navItems: Array<{ id: NavTab; label: string; icon: typeof LayoutDashboard; badge?: number }> = [
    { id: 'dashboard', label: '대시보드', icon: LayoutDashboard, badge: urgentCount > 0 ? urgentCount : undefined },
    { id: 'procurement', label: '구매 계산', icon: Calculator },
    { id: 'history', label: '교체 이력', icon: History },
    { id: 'settings', label: '알림·설정', icon: Bell },
  ];

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col md:flex-row">
      {/* Desktop Sidebar (240px) */}
      <aside className="hidden md:flex md:w-60 md:flex-col md:fixed md:inset-y-0 bg-white border-r border-slate-200 z-30">
        <div className="h-16 px-5 border-b border-slate-200 flex items-center gap-2.5">
          <Droplets className="w-5 h-5 text-sky-600 shrink-0" />
          <span className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap">
            필터노트
          </span>
        </div>

        <nav className="flex-1 p-3 space-y-1" aria-label="주 메뉴">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors min-h-[42px] ${
                  active
                    ? 'bg-sky-50 text-sky-800 font-semibold'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-2.5 whitespace-nowrap">
                  <Icon className={`w-4 h-4 ${active ? 'text-sky-600' : 'text-slate-400'}`} />
                  <span>{item.label}</span>
                </span>
                {item.badge !== undefined && (
                  <span className="font-mono-tabular text-xs font-semibold text-red-600">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 space-y-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-900 truncate">
              {user.displayName || '관리자'}
            </p>
            <p className="text-[11px] text-slate-500 truncate">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={() => void signOutUser()}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors min-h-[38px]"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>로그아웃</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 md:pl-60 flex flex-col min-h-screen pb-20 md:pb-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 h-14 md:h-16 bg-white border-b border-slate-200 px-4 md:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 min-w-0">
            <Droplets className="w-5 h-5 text-sky-600 md:hidden shrink-0" />
            <span className="text-sm font-bold text-slate-900 md:hidden whitespace-nowrap">
              필터노트
            </span>
            <span className="text-slate-300 md:hidden" aria-hidden="true">/</span>
            <span className="text-sm font-semibold text-slate-900 truncate">
              {TAB_TITLES[activeTab]}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setPurifierModalState({ isOpen: true, editing: null })}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-lg transition-colors min-h-[40px] whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>정수기 추가</span>
            </button>
          </div>
        </header>

        {/* Viewport */}
        <main className="flex-1 max-w-6xl w-full mx-auto px-4 md:px-8 py-6">
          {activeTab === 'dashboard' && (
            <DashboardView
              purifiers={purifiers}
              settings={effectiveSettings}
              loading={dataLoading}
              onOpenReplace={(purifier, stages) =>
                setReplaceModalState({ isOpen: true, purifier, stages })
              }
              onOpenEditPurifier={(purifier) =>
                setPurifierModalState({ isOpen: true, editing: purifier })
              }
              onOpenAddPurifier={() =>
                setPurifierModalState({ isOpen: true, editing: null })
              }
              onSeedInitialPurifiers={handleSeedInitialPurifiers}
              onNavigateProcurement={() => setActiveTab('procurement')}
            />
          )}

          {activeTab === 'procurement' && (
            <ProcurementView
              purifiers={purifiers}
              settings={effectiveSettings}
              onUpdateStock={handleUpdateStock}
            />
          )}

          {activeTab === 'history' && (
            <HistoryView
              logs={logs}
              purifiers={purifiers}
              loading={dataLoading}
              onUpdateLog={handleUpdateLog}
              onDeleteLog={handleDeleteLog}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              purifiers={purifiers}
              logs={logs}
              settings={effectiveSettings}
              defaultCycles={defaultCycles}
              onBulkUpdateCycles={handleBulkUpdateCycles}
              onUpdatePreferences={handleUpdatePreferences}
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation (within 15% sticky height cap) */}
      <nav
        className="md:hidden fixed bottom-0 inset-x-0 z-30 h-16 bg-white border-t border-slate-200 grid grid-cols-4"
        aria-label="모바일 메뉴"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium relative ${
                active ? 'text-sky-700 font-semibold' : 'text-slate-500'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="whitespace-nowrap">{item.label}</span>
              {item.badge !== undefined && (
                <span className="absolute top-1.5 right-4 font-mono-tabular text-[10px] font-bold text-red-600">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Modals */}
      <ReplaceFilterModal
        isOpen={replaceModalState.isOpen}
        purifier={replaceModalState.purifier}
        initialStages={replaceModalState.stages}
        settings={effectiveSettings}
        onClose={() => setReplaceModalState((s) => ({ ...s, isOpen: false }))}
        onSubmit={handleLogReplacement}
      />

      <PurifierFormModal
        isOpen={purifierModalState.isOpen}
        editingPurifier={purifierModalState.editing}
        defaultCycles={defaultCycles}
        onClose={() => setPurifierModalState((s) => ({ ...s, isOpen: false }))}
        onSave={handleSavePurifier}
        onDelete={handleDeletePurifier}
      />

      {/* Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-20 md:bottom-6 right-4 md:right-6 z-50 bg-slate-900 text-white text-xs font-medium px-4 py-3 rounded-lg shadow-lg max-w-sm"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <PureTrackApp />
    </ErrorBoundary>
  );
}
