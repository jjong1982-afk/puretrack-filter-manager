import { Bar, BarChart, CartesianGrid, Cell, Tooltip, XAxis, YAxis } from 'recharts';
import { StageStatus } from '../types/filter';

interface StageGaugeChartProps {
  status: StageStatus;
  onReplaceClick: () => void;
}

export function StageGaugeChart({ status, onReplaceClick }: StageGaugeChartProps) {
  const remainingPercent =
    status.daysRemaining <= 0
      ? 0
      : Math.max(4, Math.min(100, Math.round((status.daysRemaining / status.totalCycleDays) * 100)));

  const fillColor =
    status.urgency === 'overdue'
      ? '#DC2626'
      : status.urgency === 'due_soon'
      ? '#D97706'
      : '#16A34A';

  const trackColor = status.urgency === 'overdue' ? '#FEE2E2' : '#F1F5F9';

  const statusTextColor =
    status.urgency === 'overdue'
      ? 'text-red-600'
      : status.urgency === 'due_soon'
      ? 'text-amber-700'
      : 'text-emerald-700';

  const borderTintClass =
    status.urgency === 'overdue'
      ? 'border-red-200 bg-red-50/40 hover:border-red-400'
      : status.urgency === 'due_soon'
      ? 'border-amber-200 bg-amber-50/40 hover:border-amber-400'
      : 'border-slate-200/80 bg-slate-50/60 hover:border-sky-400';

  const dDayLabel =
    status.daysRemaining < 0
      ? `${Math.abs(status.daysRemaining)}일지남`
      : status.daysRemaining === 0
      ? '오늘교체'
      : `D-${status.daysRemaining}`;

  const elapsedCompact =
    status.elapsedMonths === 0 && status.elapsedDays === 0
      ? '오늘교체'
      : status.elapsedMonths === 0
      ? `${status.elapsedDays}일`
      : status.elapsedDays === 0
      ? `${status.elapsedMonths}개월`
      : `${status.elapsedMonths}개월${status.elapsedDays}일`;

  const chartData = [
    {
      name: `${status.stage}단계`,
      remaining: status.urgency === 'overdue' ? 6 : remainingPercent,
    },
  ];

  return (
    <button
      type="button"
      onClick={onReplaceClick}
      title={`${status.purifierName} ${status.stage}단계 (${status.cycleMonths}개월 주기) · 최근 ${status.lastReplacedAt} · 예정 ${status.nextDueDate} · 클릭하여 교체 기록`}
      className={`w-full rounded-lg border p-1.5 sm:p-2 flex flex-col items-center justify-between gap-1 transition-colors text-center min-h-[44px] ${borderTintClass}`}
    >
      {/* Stage label */}
      <span className="text-[11px] font-bold text-slate-800 whitespace-nowrap leading-tight">
        {status.stage}단계
        <span className="hidden sm:inline font-normal text-slate-400 ml-0.5">
          ({status.cycleMonths}M)
        </span>
      </span>

      {/* Compact Cylindrical Water Filter Cartridge with Recharts BarChart */}
      <div className="flex flex-col items-center select-none pointer-events-none">
        <div className="w-3.5 h-1 bg-slate-300 rounded-t-xs" />
        <div className="w-8 h-1.5 bg-slate-200 border border-slate-300 border-b-0 rounded-t-sm" />
        <div className="relative w-[54px] h-[68px] border border-slate-300 rounded-b-lg rounded-t-xs bg-white overflow-hidden flex items-center justify-center">
          <BarChart
            width={50}
            height={64}
            data={chartData}
            margin={{ top: 2, right: 2, bottom: 2, left: 2 }}
          >
            <CartesianGrid vertical={false} strokeDasharray="2 2" stroke="#E2E8F0" />
            <XAxis dataKey="name" hide />
            <YAxis domain={[0, 100]} hide />
            <Tooltip cursor={false} content={() => null} />
            <Bar
              dataKey="remaining"
              barSize={42}
              radius={[3, 3, 5, 5]}
              background={{ fill: trackColor, radius: 5 }}
              isAnimationActive={false}
            >
              <Cell fill={fillColor} />
            </Bar>
          </BarChart>
          <span className="absolute px-1 py-0.5 rounded bg-white/90 font-mono-tabular text-[10px] font-bold text-slate-900">
            {remainingPercent}%
          </span>
        </div>
      </div>

      {/* D-Day & Elapsed */}
      <div className="w-full space-y-0 leading-tight">
        <p className={`text-[11px] font-bold font-mono-tabular whitespace-nowrap ${statusTextColor}`}>
          {dDayLabel}
        </p>
        <p className="text-[10px] text-slate-500 font-mono-tabular whitespace-nowrap">
          {elapsedCompact}
        </p>
      </div>
    </button>
  );
}
