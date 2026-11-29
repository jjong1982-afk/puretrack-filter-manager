import { useState } from 'react';
import { Calendar, Droplets, Layers, ShieldCheck, ArrowRight } from 'lucide-react';
import { signInWithGoogle } from '../lib/firebase';
import { INITIAL_PURIFIER_PRESETS } from '../types/filter';

export function AuthGate() {
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleLogin = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : '로그인 중 오류가 발생했습니다.';
      if (msg.includes('popup-closed-by-user')) {
        setErrorMsg('로그인 창이 닫혔습니다. 다시 시도해 주세요.');
      } else {
        setErrorMsg('Google 로그인에 실패했습니다. 팝업 차단 설정을 확인해 주세요.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-between">
      <header className="w-full border-b border-slate-200 bg-white">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <Droplets className="w-5 h-5 text-sky-600" />
            <span className="text-lg font-bold tracking-tight text-slate-900">필터노트</span>
          </div>
          <button
            type="button"
            onClick={handleLogin}
            disabled={loading}
            className="px-4 py-2 text-sm font-medium text-white bg-sky-600 hover:bg-sky-700 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            {loading ? '연결 중...' : 'Google 로그인'}
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-6 py-12">
        <div className="max-w-4xl w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-8 flex flex-col justify-between space-y-8">
            <div className="space-y-4">
              <p className="text-xs font-medium text-sky-700">
                다지점 정수기 필터 교체 · 재고 · 발주 관리
              </p>
              <h1 className="text-3xl font-bold tracking-tight text-slate-900 leading-tight [text-wrap:balance]">
                매장과 주거지 정수기 필터 교체 시기를 한눈에 관리하세요
              </h1>
              <p className="text-sm text-slate-600 leading-relaxed">
                고기싸롱, 방앗간, 1201호, 203호, 원단양길을 비롯한 여러 지점의 1~4단계 필터 교체일과 사용 경과 개월 수를 기록하고, 향후 10~12개월치 발주 수량까지 정확히 계산해 드립니다.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <Layers className="w-4 h-4 text-sky-600" />
                  <span>1~4단계 정밀 경과 추적</span>
                </div>
                <p className="text-xs text-slate-500">
                  3 · 6 · 12 · 12개월 주기 기준 사용 개월 수 및 D-Day 실시간 계산
                </p>
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <Calendar className="w-4 h-4 text-sky-600" />
                  <span>10~12개월 발주 계산기</span>
                </div>
                <p className="text-xs text-slate-500">
                  실제 교체일과 보유 재고를 반영한 단계별 구매 필요 수량 산출
                </p>
              </div>
            </div>

            <div className="space-y-3">
              {errorMsg && (
                <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                  {errorMsg}
                </p>
              )}
              <button
                type="button"
                onClick={handleLogin}
                disabled={loading}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 disabled:opacity-60 rounded-lg transition-colors min-h-[44px]"
              >
                <span>{loading ? 'Google 계정 연결 중...' : 'Google 계정으로 시작하기'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <ShieldCheck className="w-4 h-4 text-slate-400 shrink-0" />
                <span>클라우드 자동 동기화로 현장 모바일과 PC에서 동일하게 관리됩니다</span>
              </div>
            </div>
          </section>

          <aside className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between space-y-6">
            <div className="space-y-2">
              <h2 className="text-sm font-semibold text-slate-900">기본 등록 지원 지점</h2>
              <p className="text-xs text-slate-500">
                로그인 후 버튼 한 번으로 아래 5곳을 바로 세팅하고, 이후 정수기 추가도 자유롭습니다.
              </p>
            </div>

            <div className="divide-y divide-slate-100 border-y border-slate-100">
              {INITIAL_PURIFIER_PRESETS.map((preset, idx) => (
                <div key={preset.name} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-slate-900">{preset.name}</p>
                    <p className="text-xs text-slate-500">{preset.locationNote}</p>
                  </div>
                  <span className="font-mono-tabular text-xs text-slate-400">
                    0{idx + 1}
                  </span>
                </div>
              ))}
            </div>

            <div className="text-xs text-slate-500 space-y-1">
              <p className="font-medium text-slate-700">표준 필터 교체 주기</p>
              <p className="font-mono-tabular text-slate-600">
                1단계 3개월 · 2단계 6개월 · 3단계 12개월 · 4단계 12개월
              </p>
            </div>
          </aside>
        </div>
      </main>

      <footer className="py-4 px-6 border-t border-slate-200 bg-white text-center text-xs text-slate-500">
        필터노트 (FilterNote) 정수기 필터 관리 시스템
      </footer>
    </div>
  );
}
