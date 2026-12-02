import React, { useId } from 'react';
import { buildSvgAreaSeries, computeDonutArc } from '../../utils/communityStats';
import { cn } from '../../lib/utils';

export interface DualTrendItem {
  label: string;
  primary: number;
  secondary?: number;
}

interface TrendAreaChartProps {
  items: DualTrendItem[];
  primaryLabel: string;
  secondaryLabel?: string;
  accentColor?: string;
  secondaryColor?: string;
  fixedMax?: number;
  unitSuffix?: string;
  emptyMessage?: string;
}

export const TrendAreaChart: React.FC<TrendAreaChartProps> = ({
  items,
  primaryLabel,
  secondaryLabel,
  accentColor = '#7c3aed',
  secondaryColor = '#10b981',
  fixedMax,
  unitSuffix = '',
  emptyMessage = 'Aucune donnée disponible pour le graphique.',
}) => {
  const gradId = useId().replace(/:/g, '');
  const width = 620;
  const height = 210;
  const padding = { top: 18, right: 16, bottom: 30, left: 32 };

  if (!items || items.length === 0) {
    return (
      <div className="h-48 flex items-center justify-center text-xs text-[#64748b]">
        {emptyMessage}
      </div>
    );
  }

  const maxObserved = Math.max(
    ...items.map((d) => Math.max(d.primary, d.secondary ?? 0)),
    0,
  );
  const resolvedMax = fixedMax !== undefined ? fixedMax : Math.max(4, Math.ceil(maxObserved * 1.15));

  const primarySeries = buildSvgAreaSeries(
    items.map((d) => ({ label: d.label, value: d.primary })),
    width,
    height,
    padding,
    resolvedMax,
  );

  const hasSecondary = Boolean(secondaryLabel && items.some((d) => d.secondary !== undefined));
  const secondarySeries = hasSecondary
    ? buildSvgAreaSeries(
        items.map((d) => ({ label: d.label, value: d.secondary ?? 0 })),
        width,
        height,
        padding,
        resolvedMax,
      )
    : null;

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((ratio) => {
    const val = Math.round(resolvedMax * (1 - ratio));
    const y = padding.top + (height - padding.top - padding.bottom) * ratio;
    return { val, y };
  });

  const labelStep = items.length > 8 ? Math.ceil(items.length / 7) : 1;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-4 text-xs">
        <span className="inline-flex items-center gap-2 font-semibold text-[#e2e8f0]">
          <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: accentColor }} />
          {primaryLabel}
        </span>
        {hasSecondary && secondaryLabel && (
          <span className="inline-flex items-center gap-2 font-semibold text-[#cbd5e1]">
            <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: secondaryColor }} />
            {secondaryLabel}
          </span>
        )}
      </div>

      <div className="w-full overflow-hidden">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={primaryLabel}
          className="w-full h-auto block"
        >
          <defs>
            <linearGradient id={`area-${gradId}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={accentColor} stopOpacity="0.38" />
              <stop offset="100%" stopColor={accentColor} stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {yTicks.map((tick, idx) => (
            <g key={idx}>
              <line
                x1={padding.left}
                x2={width - padding.right}
                y1={tick.y}
                y2={tick.y}
                stroke="#334155"
                strokeOpacity="0.45"
                strokeDasharray="4 4"
              />
              <text
                x={padding.left - 6}
                y={tick.y + 4}
                textAnchor="end"
                fill="#94a3b8"
                fontSize="10"
                fontFamily="monospace"
              >
                {tick.val}
                {unitSuffix}
              </text>
            </g>
          ))}

          {primarySeries.areaPath && (
            <path d={primarySeries.areaPath} fill={`url(#area-${gradId})`} />
          )}

          {primarySeries.linePath && (
            <path
              d={primarySeries.linePath}
              fill="none"
              stroke={accentColor}
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {secondarySeries?.linePath && (
            <path
              d={secondarySeries.linePath}
              fill="none"
              stroke={secondaryColor}
              strokeWidth="2.2"
              strokeDasharray="5 3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {primarySeries.points.map((pt, idx) => (
            <g key={`p-${idx}`}>
              <circle
                cx={pt.x}
                cy={pt.y}
                r="3.8"
                fill="#0f172a"
                stroke={accentColor}
                strokeWidth="2"
              >
                <title>{`${pt.label}: ${pt.value}${unitSuffix}`}</title>
              </circle>
              {idx % labelStep === 0 || idx === primarySeries.points.length - 1 ? (
                <text
                  x={pt.x}
                  y={height - 8}
                  textAnchor="middle"
                  fill="#94a3b8"
                  fontSize="10"
                >
                  {pt.label}
                </text>
              ) : null}
            </g>
          ))}

          {secondarySeries?.points.map((pt, idx) => (
            <circle
              key={`s-${idx}`}
              cx={pt.x}
              cy={pt.y}
              r="3"
              fill={secondaryColor}
            >
              <title>{`${pt.label}: ${pt.value}${unitSuffix}`}</title>
            </circle>
          ))}
        </svg>
      </div>
    </div>
  );
};

interface DonutProgressChartProps {
  percentage: number;
  label: string;
  sublabel?: string;
  accentColor?: string;
  size?: number;
}

export const DonutProgressChart: React.FC<DonutProgressChartProps> = ({
  percentage,
  label,
  sublabel,
  accentColor = '#7c3aed',
  size = 132,
}) => {
  const radius = 48;
  const { clampedPct, circumference, strokeDashoffset } = computeDonutArc(percentage, radius);

  return (
    <div className="flex items-center gap-5">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90" role="img" aria-label={label}>
          <circle
            cx="60"
            cy="60"
            r={radius}
            fill="none"
            stroke="#1e293b"
            strokeWidth="12"
          />
          <circle
            cx="60"
            cy="60"
            r={radius}
            fill="none"
            stroke={accentColor}
            strokeWidth="12"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            className="transition-all duration-500"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-black text-white font-mono tabular-nums">
            {Math.round(clampedPct)}%
          </span>
        </div>
      </div>
      <div className="min-w-0">
        <p className="text-sm font-bold text-white">{label}</p>
        {sublabel && <p className="text-xs text-[#94a3b8] mt-1 leading-relaxed">{sublabel}</p>}
      </div>
    </div>
  );
};

export interface HorizontalBarItem {
  id: string;
  label: string;
  value: number;
  valueLabel: string;
  helper?: string;
  color?: string;
}

interface HorizontalBarChartProps {
  items: HorizontalBarItem[];
  accentColor?: string;
  emptyMessage?: string;
  maxOverride?: number;
}

export const HorizontalBarChart: React.FC<HorizontalBarChartProps> = ({
  items,
  accentColor = '#7c3aed',
  emptyMessage = 'Aucune donnée à afficher.',
  maxOverride,
}) => {
  if (!items || items.length === 0) {
    return <p className="text-xs text-[#64748b] py-6 text-center">{emptyMessage}</p>;
  }

  const maxVal = maxOverride ?? Math.max(...items.map((i) => i.value), 1);

  return (
    <div className="space-y-3">
      {items.map((item) => {
        const widthPct = maxVal > 0 ? Math.min(100, Math.max(0, (item.value / maxVal) * 100)) : 0;
        return (
          <div key={item.id} className="space-y-1.5">
            <div className="flex items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-semibold text-[#f8fafc] truncate">{item.label}</span>
                {item.helper && (
                  <span className="text-[11px] text-[#94a3b8] shrink-0">{item.helper}</span>
                )}
              </div>
              <span className="font-mono font-bold text-[#e2e8f0] tabular-nums shrink-0">
                {item.valueLabel}
              </span>
            </div>
            <div className="h-2.5 bg-[#0f172a] rounded-full overflow-hidden border border-[#334155]/60">
              <div
                className={cn('h-full rounded-full transition-all duration-500')}
                style={{
                  width: `${widthPct}%`,
                  backgroundColor: item.color || accentColor,
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
};
