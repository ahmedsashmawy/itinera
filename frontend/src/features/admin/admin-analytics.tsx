'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { CalendarBlankIcon, CurrencyCircleDollarIcon, TicketIcon } from '@phosphor-icons/react';
import {
  MERIDIAN_CHART_PALETTE,
  MeridianBarChart,
} from '@/components/shared/meridian-chart';
import { AnimatedMoney } from '@/components/shared/motion-primitives';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { formatMoney } from '@/lib/format/money';

export interface AnalyticsProviderView {
  providerType: 'airline' | 'hotel';
  providerId: string;
  providerName: string;
  bookings: number;
  revenueMinor: number;
}

export interface AnalyticsView {
  from: string | null;
  to: string | null;
  currency: string;
  totals: {
    bookings: number;
    revenueMinor: number;
    flightBookings: number;
    hotelBookings: number;
  };
  providers: AnalyticsProviderView[];
}

interface ChartRow extends Record<string, unknown> {
  provider: string;
  bookings: number;
  revenueMinor: number;
}

export interface AdminAnalyticsProps {
  /** `null` keeps the period controls mounted when the backend could not answer. */
  analytics: AnalyticsView | null;
  from: string;
  to: string;
  rangeError?: string;
  errorMessage?: string;
}

/** BON-01: revenue and bookings per provider, rendered with Meridian tokens. */
export function AdminAnalytics({
  analytics,
  from,
  to,
  rangeError,
  errorMessage,
}: AdminAnalyticsProps) {
  const router = useRouter();
  const [start, setStart] = React.useState(from);
  const [end, setEnd] = React.useState(to);
  const [validationError, setValidationError] = React.useState<string | null>(null);
  const currency = analytics?.currency || 'USD';

  const chartData = React.useMemo<ChartRow[]>(
    () =>
      analytics?.providers.map((provider) => ({
        provider: provider.providerName,
        bookings: provider.bookings,
        revenueMinor: provider.revenueMinor,
      })) ?? [],
    [analytics],
  );

  const formatCurrencyTick = (value: number) => formatMoney(value, currency);
  const periodError = validationError ?? rangeError ?? null;

  return (
    <section className="flex flex-col gap-5">
      <div className="flex flex-col gap-1.5">
        <h2 className="font-display text-xl font-semibold text-foreground">
          Bookings & revenue
        </h2>
        <p className="text-sm text-muted-foreground">
          Confirmed and Completed bookings grouped by provider over the selected period.
        </p>
      </div>

      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (start && end && start > end) {
            setValidationError('The start date must be on or before the end date.');
            return;
          }
          setValidationError(null);
          const params = new URLSearchParams();
          if (start) params.set('from', start);
          if (end) params.set('to', end);
          const query = params.toString();
          router.push(query ? `/admin?${query}` : '/admin');
        }}
        className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 shadow-[var(--shadow-card)] sm:flex-row sm:flex-wrap sm:items-end"
      >
        <div className="flex min-w-0 flex-1 flex-col gap-1.5 sm:max-w-56">
          <Label htmlFor="analytics-from">From</Label>
          <Input
            id="analytics-from"
            type="date"
            value={start}
            onChange={(event) => {
              setStart(event.target.value);
              setValidationError(null);
            }}
          />
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5 sm:max-w-56">
          <Label htmlFor="analytics-to">To</Label>
          <Input
            id="analytics-to"
            type="date"
            value={end}
            onChange={(event) => {
              setEnd(event.target.value);
              setValidationError(null);
            }}
          />
        </div>
        {periodError ? (
          <p role="alert" className="w-full text-xs text-status-danger">
            {periodError}
          </p>
        ) : null}
        <Button type="submit" className="sm:min-h-10">
          <CalendarBlankIcon aria-hidden="true" data-icon="inline-start" />
          Apply period
        </Button>
        <Button
          type="button"
          variant="outline"
          className="sm:min-h-10"
          onClick={() => {
            setStart('');
            setEnd('');
            setValidationError(null);
            router.push('/admin');
          }}
        >
          All time
        </Button>
      </form>

      {analytics ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="flex flex-col gap-2 rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-card)]">
              <span className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                <CurrencyCircleDollarIcon aria-hidden="true" className="size-4 text-primary" />
                Revenue
              </span>
              <AnimatedMoney
                amountMinor={analytics.totals.revenueMinor}
                currency={currency}
                className="font-display text-2xl font-semibold text-foreground tabular-nums"
              />
              <span className="text-xs text-muted-foreground">Confirmed and Completed only</span>
            </div>
            <div className="flex flex-col gap-2 rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-card)]">
              <span className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                <TicketIcon aria-hidden="true" className="size-4 text-primary" />
                Bookings
              </span>
              <span className="font-display text-2xl font-semibold text-foreground tabular-nums">
                {analytics.totals.bookings}
              </span>
              <span className="text-xs text-muted-foreground">
                {analytics.totals.flightBookings} flights · {analytics.totals.hotelBookings} stays
              </span>
            </div>
            <div className="flex flex-col gap-2 rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-card)]">
              <span className="text-xs font-medium text-muted-foreground">Providers analyzed</span>
              <span className="font-display text-2xl font-semibold text-foreground tabular-nums">
                {analytics.providers.length}
              </span>
              <span className="text-xs text-muted-foreground">Airlines and hotels with bookings</span>
            </div>
            <div className="flex flex-col gap-2 rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-card)]">
              <span className="text-xs font-medium text-muted-foreground">Platform currency</span>
              <span className="font-mono text-2xl font-semibold text-foreground">{currency}</span>
              <span className="text-xs text-muted-foreground">
                {analytics.from || analytics.to ? 'Custom period' : 'All time'}
              </span>
            </div>
          </div>

          <div className="grid gap-5 xl:grid-cols-2">
            <MeridianBarChart
              title="Bookings by provider"
              description="Reservation count per airline or hotel"
              data={chartData}
              categoryKey="provider"
              headingAs="h3"
              series={[
                {
                  dataKey: 'bookings',
                  label: 'Bookings',
                  color: MERIDIAN_CHART_PALETTE[0],
                },
              ]}
              formatTooltipValue={(value) => new Intl.NumberFormat().format(value)}
              emptyLabel="No bookings in this period."
            />
            <MeridianBarChart
              title="Revenue by provider"
              description="Confirmed and Completed revenue in platform currency"
              data={chartData}
              categoryKey="provider"
              headingAs="h3"
              series={[
                {
                  dataKey: 'revenueMinor',
                  label: 'Revenue',
                  color: MERIDIAN_CHART_PALETTE[1],
                },
              ]}
              formatTick={formatCurrencyTick}
              formatTooltipValue={formatCurrencyTick}
              emptyLabel="No revenue in this period."
            />
          </div>

          {chartData.length > 0 ? (
            <div className="overflow-x-auto rounded-xl border border-border bg-card shadow-[var(--shadow-card)]">
              <table className="w-full caption-bottom text-sm">
                <thead className="bg-surface-subtle [&_tr]:border-b">
                  <tr>
                    <th className="px-4 py-3 text-left font-medium">Provider</th>
                    <th className="px-4 py-3 text-left font-medium">Type</th>
                    <th className="px-4 py-3 text-right font-medium">Bookings</th>
                    <th className="px-4 py-3 text-right font-medium">Revenue</th>
                  </tr>
                </thead>
                <tbody className="[&_tr:last-child]:border-0">
                  {analytics.providers.map((provider) => (
                    <tr key={provider.providerId} className="border-b border-border">
                      <td className="px-4 py-3 font-medium">{provider.providerName}</td>
                      <td className="px-4 py-3 capitalize text-muted-foreground">
                        {provider.providerType}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">{provider.bookings}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">
                        {formatMoney(provider.revenueMinor, currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </>
      ) : periodError ? null : (
        <div
          role="status"
          className="rounded-xl border border-border bg-card p-5 text-sm text-muted-foreground"
        >
          {errorMessage ?? 'Analytics are unavailable right now. The rest of the console is unaffected.'}
        </div>
      )}
    </section>
  );
}
