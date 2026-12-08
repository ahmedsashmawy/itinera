'use client';

import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { useReducedMotion } from 'motion/react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { cn } from '@/lib/utils';

/**
 * Semantic chart series palette backed by Meridian CSS variables so charts
 * remain WCAG 2.2 AA legible across both Light and Obsidian Atlas `.dark`.
 */
export const MERIDIAN_CHART_PALETTE = [
  'var(--primary)',
  'var(--accent)',
  'var(--status-confirmed)',
  'var(--status-pending)',
  'var(--muted-foreground)',
] as const;

const chartFrameVariants = cva(
  'flex flex-col gap-3 rounded-2xl border border-border bg-card text-card-foreground shadow-[var(--shadow-card)]',
  {
    variants: {
      size: {
        sm: 'p-4',
        default: 'p-5',
        lg: 'p-6',
      },
    },
    defaultVariants: {
      size: 'default',
    },
  },
);

export interface MeridianChartFrameProps extends VariantProps<typeof chartFrameVariants> {
  title: string;
  headingAs?: 'h2' | 'h3' | 'h4';
  description?: string;
  summary?: string;
  headerExtra?: React.ReactNode;
  height?: number;
  className?: string;
  children: React.ReactElement;
}

/**
 * Accessible `<figure>` container and `ResponsiveContainer` wrapper for Recharts (`BON-01`).
 */
export function MeridianChartFrame({
  title,
  headingAs = 'h3',
  description,
  summary,
  headerExtra,
  height = 280,
  size,
  className,
  children,
}: MeridianChartFrameProps) {
  const titleId = React.useId();
  const Heading = headingAs;

  return (
    <figure
      aria-labelledby={titleId}
      className={cn(chartFrameVariants({ size }), className)}
    >
      <figcaption className="flex flex-col gap-1">
        <Heading id={titleId} className="font-display text-lg font-semibold text-foreground">
          {title}
        </Heading>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
        {headerExtra}
        {summary && <span className="sr-only">{summary}</span>}
      </figcaption>
      <div className="w-full min-w-0" style={{ height }}>
        <ResponsiveContainer width="100%" height={height} minWidth={0}>
          {children}
        </ResponsiveContainer>
      </div>
    </figure>
  );
}

export interface MeridianChartPayloadItem {
  name?: string | number;
  value?: number | string | Array<number | string>;
  color?: string;
  dataKey?: string | number;
}

export interface MeridianChartTooltipProps {
  active?: boolean;
  payload?: MeridianChartPayloadItem[];
  label?: string | number;
  formatValue?: (value: number, seriesName: string) => string;
  formatLabel?: (label: string) => string;
}

function defaultFormatNumber(value: number): string {
  return new Intl.NumberFormat('en-US').format(value);
}

/**
 * Meridian-tokenized Recharts tooltip card supporting Light and `.dark` themes.
 */
export function MeridianChartTooltip({
  active,
  payload,
  label,
  formatValue,
  formatLabel,
}: MeridianChartTooltipProps) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }

  const resolvedLabel =
    label !== undefined && label !== null
      ? formatLabel
        ? formatLabel(String(label))
        : String(label)
      : '';

  return (
    <div className="min-w-[10rem] rounded-xl border border-border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-lg">
      {resolvedLabel && (
        <p className="mb-1.5 border-b border-border pb-1 font-medium text-foreground">
          {resolvedLabel}
        </p>
      )}
      <ul className="flex flex-col gap-1">
        {payload.map((entry, idx) => {
          const seriesName = String(entry.name ?? entry.dataKey ?? `Series ${idx + 1}`);
          const numericVal =
            typeof entry.value === 'number'
              ? entry.value
              : typeof entry.value === 'string'
                ? Number(entry.value)
                : NaN;
          const displayVal = Number.isFinite(numericVal)
            ? formatValue
              ? formatValue(numericVal, seriesName)
              : defaultFormatNumber(numericVal)
            : String(entry.value ?? '—');
          const swatchColor = entry.color || MERIDIAN_CHART_PALETTE[idx % MERIDIAN_CHART_PALETTE.length];

          return (
            <li key={`${seriesName}-${idx}`} className="flex items-center justify-between gap-4">
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <span
                  aria-hidden="true"
                  className="size-2 shrink-0 rounded-full"
                  style={{ backgroundColor: swatchColor }}
                />
                <span>{seriesName}</span>
              </span>
              <span className="font-mono font-medium text-foreground tabular-nums">
                {displayVal}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export interface MeridianBarSeries {
  dataKey: string;
  label: string;
  color?: string;
}

export interface MeridianBarChartProps<T extends Record<string, unknown>>
  extends VariantProps<typeof chartFrameVariants> {
  title: string;
  headingAs?: 'h2' | 'h3' | 'h4';
  description?: string;
  summary?: string;
  data: T[];
  categoryKey: Extract<keyof T, string>;
  series: MeridianBarSeries[];
  height?: number;
  layout?: 'horizontal' | 'vertical';
  formatTick?: (value: number) => string;
  formatTooltipValue?: (value: number, seriesName: string) => string;
  emptyLabel?: string;
  className?: string;
}

/**
 * Responsive bar chart primitive for `BON-01` admin analytics dashboards.
 * Respects `prefers-reduced-motion` and uses CSS-variable tokens exclusively.
 */
export function MeridianBarChart<T extends Record<string, unknown>>({
  title,
  headingAs = 'h3',
  description,
  summary,
  data,
  categoryKey,
  series,
  height = 280,
  layout = 'horizontal',
  size,
  formatTick,
  formatTooltipValue,
  emptyLabel = 'No analytics data available for the selected range.',
  className,
}: MeridianBarChartProps<T>) {
  const shouldReduceMotion = useReducedMotion();
  const titleId = React.useId();
  const Heading = headingAs;

  const resolvedSummary = React.useMemo(() => {
    if (summary) return summary;
    if (data.length === 0) return undefined;
    const previewRows = data.slice(0, 5).map((row) => {
      const category = String(row[categoryKey] ?? 'Item');
      const seriesText = series
        .map((s) => {
          const raw = row[s.dataKey];
          const num = typeof raw === 'number' ? raw : Number(raw);
          const formatted = Number.isFinite(num)
            ? formatTooltipValue
              ? formatTooltipValue(num, s.label)
              : defaultFormatNumber(num)
            : String(raw ?? '—');
          return `${s.label}: ${formatted}`;
        })
        .join(', ');
      return `${category} (${seriesText})`;
    });
    const remainder = data.length > 5 ? ` and ${data.length - 5} more.` : '.';
    return `${data.length} items: ${previewRows.join('; ')}${remainder}`;
  }, [categoryKey, data, formatTooltipValue, series, summary]);

  if (data.length === 0) {
    return (
      <figure
        aria-labelledby={titleId}
        className={cn(chartFrameVariants({ size }), className)}
      >
        <figcaption className="flex flex-col gap-1">
          <Heading id={titleId} className="font-display text-lg font-semibold text-foreground">
            {title}
          </Heading>
          {description && <p className="text-sm text-muted-foreground">{description}</p>}
        </figcaption>
        <div
          className="flex items-center justify-center rounded-xl border border-dashed border-border bg-surface-subtle/40 px-4 text-center text-sm text-muted-foreground"
          style={{ height }}
        >
          {emptyLabel}
        </div>
      </figure>
    );
  }

  const isVerticalLayout = layout === 'vertical';
  const formatNumberAxis = (val: unknown) => {
    const num = typeof val === 'number' ? val : Number(val);
    if (!Number.isFinite(num)) return String(val ?? '');
    return formatTick ? formatTick(num) : defaultFormatNumber(num);
  };

  const legend =
    series.length > 1 ? (
      <ul
        aria-label="Chart legend"
        className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-xs text-muted-foreground"
      >
        {series.map((s, idx) => (
          <li key={s.dataKey} className="flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="size-2.5 shrink-0 rounded-xs"
              style={{
                backgroundColor:
                  s.color ?? MERIDIAN_CHART_PALETTE[idx % MERIDIAN_CHART_PALETTE.length],
              }}
            />
            <span>{s.label}</span>
          </li>
        ))}
      </ul>
    ) : undefined;

  return (
    <MeridianChartFrame
      title={title}
      headingAs={headingAs}
      description={description}
      summary={resolvedSummary}
      headerExtra={legend}
      height={height}
      size={size}
      className={className}
    >
      <BarChart
        data={data}
        layout={layout}
        margin={isVerticalLayout ? { top: 8, right: 16, left: 8, bottom: 4 } : { top: 8, right: 12, left: 4, bottom: 4 }}
      >
        <CartesianGrid
          stroke="var(--border)"
          strokeDasharray="3 3"
          horizontal={!isVerticalLayout}
          vertical={isVerticalLayout}
        />
        {isVerticalLayout ? (
          <>
            <XAxis
              type="number"
              tickFormatter={formatNumberAxis}
              tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }}
              axisLine={{ stroke: 'var(--border)' }}
              tickLine={false}
            />
            <YAxis
              type="category"
              dataKey={categoryKey}
              width={112}
              tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }}
              axisLine={{ stroke: 'var(--border)' }}
              tickLine={false}
            />
          </>
        ) : (
          <>
            <XAxis
              dataKey={categoryKey}
              tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }}
              axisLine={{ stroke: 'var(--border)' }}
              tickLine={false}
            />
            <YAxis
              tickFormatter={formatNumberAxis}
              width={64}
              tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }}
              axisLine={{ stroke: 'var(--border)' }}
              tickLine={false}
            />
          </>
        )}
        <Tooltip
          cursor={{ fill: 'var(--surface-subtle)', opacity: 0.65 }}
          content={<MeridianChartTooltip formatValue={formatTooltipValue} />}
        />
        {series.map((s, idx) => (
          <Bar
            key={s.dataKey}
            dataKey={s.dataKey}
            name={s.label}
            fill={s.color ?? MERIDIAN_CHART_PALETTE[idx % MERIDIAN_CHART_PALETTE.length]}
            radius={isVerticalLayout ? [0, 6, 6, 0] : [6, 6, 0, 0]}
            maxBarSize={44}
            isAnimationActive={!shouldReduceMotion}
            animationDuration={280}
          />
        ))}
      </BarChart>
    </MeridianChartFrame>
  );
}
