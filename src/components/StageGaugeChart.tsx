import { Cell, Pie, PieChart, Tooltip } from 'recharts';
import { StageStatus } from '../types/filter';
import { formatDDay, formatElapsedKorean } from '../lib/filterEngine';

interface StageGaugeChartProps {
  status: StageStatus;
  onReplaceClick: () => void;
}

export function StageGaugeChart({ status, onReplaceClick }: StageGaugeChartProps) {
  const remainingPercent =
    status.daysRemaining <= 0
      ? 0
      : Math.max(2, Math.min(100, Math.round((status.daysRemaining / status.totalCycleDays) * 100)));

  const elapsedPercent = 100 - remainingPercent;

  const activeColor =
    status.urgency === 'overdue'
      ? '#DC2626'
      : status.urgency === 'due_soon'
      ? '#D97706'
      : '#16A34A';

  const trackColor = status.urgency === 'overdue' ? '#FECACA' : '#E2E8F0';

  const data =
    status.urgency === 'overdue'
      ? [{ name: '기한 초과', value: 100 }]
      : [
          { name: '남은 기간', value: remainingPercent },
          { name: '경과 기간', value: elapsedPercent },
        ];

  const stateBadgeText =
    status.urgency === 'overdue'
      ? '교체 지연'
      : status.urgency === 'due_soon'
      ? '교체 임박'
      : '정상';

  const stateColorClass =
    status.urgency === 'overdue'
      ? 'text-red-600'
      : status.urgency === 'due_soon'
      ? 'text-amber-700'
      : 'text-emerald-700';

  return (
    <div className="bg-slate-50/70 rounded-lg p-3 flex flex-col items-center text-center justify-between gap-1.5">
      <div className="w-full flex items-center justify-between gap-1 text-xs">
        <span className="font-semibold text-slate-900 whitespace-nowrap">
          {status.stage}단계 <span className="font-normal text-slate-500">({status.cycleMonths}개월)</span>
        </span>
        <span className={`font-semibold whitespace-nowrap ${stateColorClass}`}>
          {stateBadgeText}
        </span>
      </div>

      <div className="relative w-[124px] h-[74px] flex items-center justify-center">
        <PieChart width={124} height={74}>
          <Pie
            data={data}
            cx={62}
            cy={62}
            startAngle={180}
            endAngle={0}
            innerRadius={36}
            outerRadius={50}
            paddingAngle={0}
            dataKey="value"
            stroke="none"
            isAnimationActive={false}
          >
            {status.urgency === 'overdue' ? (
              <Cell fill="#DC2626" />
            ) : (
              <>
                <Cell fill={activeColor} />
                <Cell fill={trackColor} />
              </>
            )}
          </Pie>
          <Tooltip
            formatter={(value: unknown, name: unknown) => [
              `${String(value)}%`,
              String(name),
            ]}
            contentStyle={{
              fontSize: '11px',
              padding: '4px 8px',
              borderRadius: '6px',
              border: '1px solid #E2E8F0',
            }}
          />
        </PieChart>
        <div className="absolute bottom-1 inset-x-0 flex flex-col items-center pointer-events-none">
          <span className={`text-xs font-bold font-mono-tabular ${stateColorClass}`}>
            {status.daysRemaining < 0
              ? `D+${Math.abs(status.daysRemaining)}`
              : status.daysRemaining === 0
              ? 'D-Day'
              : `D-${status.daysRemaining}`}
          </span>
          <span className="text-[10px] font-mono-tabular text-slate-500">
            잔여 {remainingPercent}%
          </span>
        </div>
      </div>

      <div className="w-full space-y-0.5 text-[11px] font-mono-tabular text-slate-600">
        <p className="font-medium text-slate-800">
          {formatElapsedKorean(status.elapsedMonths, status.elapsedDays)}
        </p>
        <p className="text-slate-400">
          예정 {status.nextDueDate}
        </p>
      </div>

      <button
        type="button"
        onClick={onReplaceClick}
        aria-label={`${status.purifierName} ${status.stage}단계 교체 기록 (${formatDDay(status.daysRemaining)})`}
        className="w-full mt-1 py-1.5 text-xs font-semibold text-sky-700 bg-white border border-slate-200 hover:bg-sky-50 hover:border-sky-300 rounded-md transition-colors min-h-[34px]"
      >
        교체 기록
      </button>
    </div>
  );
}
