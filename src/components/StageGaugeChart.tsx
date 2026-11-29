import { Bar, BarChart, CartesianGrid, Cell, Tooltip, XAxis, YAxis } from 'recharts';
import { StageStatus } from '../types/filter';
import { formatElapsedKorean } from '../lib/filterEngine';

interface StageGaugeChartProps {
  status: StageStatus;
  onReplaceClick: () => void;
}

const STAGE_SHORT_LABEL: Record<number, string> = {
  1: '세디먼트',
  2: '프리카본',
  3: '멤브레인',
  4: '포스트카본',
};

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

  const statusLabel =
    status.urgency === 'overdue'
      ? '지금 교체'
      : status.urgency === 'due_soon'
      ? '곧 교체'
      : '양호';

  const statusTextColor =
    status.urgency === 'overdue'
      ? 'text-red-600'
      : status.urgency === 'due_soon'
      ? 'text-amber-700'
      : 'text-emerald-700';

  const dDayLabel =
    status.daysRemaining < 0
      ? `${Math.abs(status.daysRemaining)}일 지남`
      : status.daysRemaining === 0
      ? '오늘 교체'
      : `${status.daysRemaining}일 남음`;

  const chartData = [
    {
      name: `${status.stage}단계`,
      remaining: status.urgency === 'overdue' ? 6 : remainingPercent,
    },
  ];

  return (
    <div className="bg-slate-50/70 border border-slate-200/80 rounded-xl p-3.5 flex flex-col items-center justify-between gap-2.5">
      {/* Stage header */}
      <div className="w-full flex items-center justify-between gap-1.5 text-xs">
        <span className="font-bold text-slate-900 whitespace-nowrap">
          {status.stage}단계 · {STAGE_SHORT_LABEL[status.stage]}
        </span>
        <span className={`font-semibold whitespace-nowrap ${statusTextColor}`}>
          {statusLabel}
        </span>
      </div>

      {/* Cylindrical Water Filter Cartridge Silhouette with Recharts BarChart */}
      <div className="flex flex-col items-center select-none my-0.5" aria-label={`${status.stage}단계 남은 수명 ${remainingPercent}%`}>
        {/* Top Filter Nozzle & Cap */}
        <div className="w-5 h-2 bg-slate-300 rounded-t-sm" />
        <div className="w-12 h-2.5 bg-slate-200 border border-slate-300 border-b-0 rounded-t-md" />

        {/* Main Cartridge Housing */}
        <div className="relative w-[88px] h-[124px] border-2 border-slate-300 rounded-b-xl rounded-t-sm bg-white overflow-hidden flex items-center justify-center">
          <BarChart
            width={84}
            height={120}
            data={chartData}
            margin={{ top: 4, right: 4, bottom: 4, left: 4 }}
          >
            <CartesianGrid vertical={false} strokeDasharray="2 3" stroke="#E2E8F0" />
            <XAxis dataKey="name" hide />
            <YAxis domain={[0, 100]} hide />
            <Tooltip
              cursor={false}
              formatter={() => [
                `${remainingPercent}% 남음 (${dDayLabel})`,
                `${status.stage}단계`,
              ]}
              contentStyle={{
                fontSize: '11px',
                padding: '4px 8px',
                borderRadius: '6px',
                border: '1px solid #E2E8F0',
                backgroundColor: '#FFFFFF',
              }}
            />
            <Bar
              dataKey="remaining"
              barSize={68}
              radius={[4, 4, 7, 7]}
              background={{ fill: trackColor, radius: 7 }}
              isAnimationActive={false}
            >
              <Cell fill={fillColor} />
            </Bar>
          </BarChart>

          {/* High-contrast remaining % label centered inside cartridge */}
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <span className="px-2 py-0.5 rounded bg-white/90 border border-slate-200/80 font-mono-tabular text-xs font-bold text-slate-900 shadow-xs">
              {remainingPercent}%
            </span>
          </div>
        </div>
      </div>

      {/* Clear readable metrics below cartridge */}
      <div className="w-full text-center space-y-0.5">
        <p className={`text-sm font-bold font-mono-tabular whitespace-nowrap ${statusTextColor}`}>
          {dDayLabel}
        </p>
        <p className="text-xs font-medium text-slate-700 font-mono-tabular whitespace-nowrap">
          {formatElapsedKorean(status.elapsedMonths, status.elapsedDays)}
        </p>
        <p className="text-[11px] text-slate-500 font-mono-tabular whitespace-nowrap">
          {status.cycleMonths}개월 주기 · 예정 {status.nextDueDate.slice(2)}
        </p>
      </div>

      <button
        type="button"
        onClick={onReplaceClick}
        className="w-full py-2 px-3 text-xs font-semibold text-sky-700 bg-white border border-slate-200 hover:bg-sky-50 hover:border-sky-300 rounded-lg transition-colors min-h-[40px] whitespace-nowrap"
      >
        교체 완료
      </button>
    </div>
  );
}
