'use client';

import * as React from 'react';
import { WarningIcon } from '@phosphor-icons/react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { CurrencySelect } from '@/components/shared/reference-selects';
import { AnimatedMoney } from '@/components/shared/motion-primitives';
import type { CurrencyRow } from '@/lib/api/types';
import { formatMoney, PLATFORM_CURRENCY } from '@/lib/format/money';
import { BUDGET_CATEGORY_LABELS } from '../types';
import type { BudgetTotals } from '../types';

/**
 * ITN-14 / ITN-16 / ITN-18: category, per-day and transport totals exactly as
 * the server computed them, plus the `?display=` switcher. Planned amounts are
 * already converted; linked-booking actuals stay in the platform currency
 * (`PAY-04`). JPY keeps exponent 0 — `formatMoney` / `AnimatedMoney` never /100.
 */
export function BudgetBreakdownPanel({
  totals,
  currencies,
  onDisplayChange,
  isSwitching = false,
  title = 'Budget breakdown',
}: {
  totals: BudgetTotals;
  currencies: CurrencyRow[];
  onDisplayChange?: (currency: string) => void;
  isSwitching?: boolean;
  title?: string;
}) {
  const headingId = React.useId();
  const planned = totals.byCategory.reduce((sum, row) => sum + row.plannedMinor, 0);
  const actual = totals.byCategory.reduce((sum, row) => sum + row.actualMinor, 0);

  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-card)]"
    >
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h2 id={headingId} className="font-display text-lg font-semibold text-foreground">
            {title}
          </h2>
          <p className="text-xs text-muted-foreground" aria-live="polite">
            {isSwitching
              ? 'Updating rates…'
              : totals.rateDate
                ? `Rates from ${totals.rateDate}`
                : 'Latest cached daily rate'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-muted-foreground">
            Display
          </span>
          {onDisplayChange ? (
            <CurrencySelect
              value={totals.displayCurrency}
              onChange={(code) => {
                if (code) onDisplayChange(code);
              }}
              initialCurrencies={currencies}
              allowClear={false}
              disabled={isSwitching}
              ariaLabel="Display currency"
              className="w-44"
            />
          ) : (
            <Badge variant="outline">{totals.displayCurrency}</Badge>
          )}
        </div>
      </header>

      {!totals.conversionAvailable && (
        <Alert variant="warning">
          <WarningIcon aria-hidden="true" />
          <AlertTitle>Conversion unavailable</AlertTitle>
          <AlertDescription>
            No cached rate covers {totals.displayCurrency} today. Planned amounts stay in their
            original currencies instead of being guessed.
          </AlertDescription>
        </Alert>
      )}

      <dl className="grid grid-cols-2 gap-3">
        <div className="min-w-0 rounded-lg bg-surface-subtle/70 p-3">
          <dt className="text-xs text-muted-foreground">Grand total</dt>
          <dd className="text-lg font-semibold text-foreground">
            <AnimatedMoney
              amountMinor={totals.grandTotalMinor}
              currency={totals.displayCurrency}
            />
          </dd>
        </div>
        <div className="min-w-0 rounded-lg bg-surface-subtle/70 p-3">
          <dt className="text-xs text-muted-foreground">Planned</dt>
          <dd className="text-sm font-medium text-foreground">
            <AnimatedMoney amountMinor={planned} currency={totals.displayCurrency} />
          </dd>
        </div>
        <div className="min-w-0 rounded-lg bg-surface-subtle/70 p-3">
          <dt className="text-xs text-muted-foreground">Bookings (USD)</dt>
          <dd className="text-sm font-medium text-foreground">
            <AnimatedMoney amountMinor={actual} currency={PLATFORM_CURRENCY} />
          </dd>
        </div>
        <div className="min-w-0 rounded-lg bg-surface-subtle/70 p-3">
          <dt className="text-xs text-muted-foreground">Intercity transport</dt>
          <dd className="text-sm font-medium text-foreground">
            <AnimatedMoney
              amountMinor={totals.transportMinor}
              currency={totals.displayCurrency}
            />
          </dd>
        </div>
      </dl>

      {totals.byDay.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border px-3 py-4 text-sm text-muted-foreground">
          Add a day to see the breakdown.
        </p>
      ) : (
      <div className="grid gap-4">
        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold text-foreground">By category</h3>
          <ul className="divide-y divide-border rounded-lg border border-border">
            {totals.byCategory.map((row) => (
              <li
                key={row.category}
                className="flex items-center justify-between gap-3 px-3 py-2"
              >
                <span className="text-sm text-foreground">
                  {BUDGET_CATEGORY_LABELS[row.category]}
                </span>
                <span className="flex flex-col items-end">
                  <span className="text-sm font-medium text-foreground">
                    <AnimatedMoney
                      amountMinor={row.plannedMinor}
                      currency={totals.displayCurrency}
                    />
                  </span>
                  {row.actualMinor > 0 && (
                    <span className="text-xs text-muted-foreground">
                      actual {formatMoney(row.actualMinor, PLATFORM_CURRENCY)}
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold text-foreground">By day</h3>
          {totals.byDay.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border px-3 py-4 text-sm text-muted-foreground">
              No days planned yet.
            </p>
          ) : (
            <ul className="divide-y divide-border rounded-lg border border-border">
              {totals.byDay.map((row, index) => (
                <li
                  key={row.dayId}
                  className="flex items-center justify-between gap-3 px-3 py-2"
                >
                  <span className="text-sm text-muted-foreground">Day {index + 1}</span>
                  <span className="flex items-baseline gap-2 text-sm text-foreground">
                    <AnimatedMoney
                      amountMinor={row.plannedMinor}
                      currency={totals.displayCurrency}
                    />
                    {row.actualMinor > 0 && (
                      <span className="text-xs text-muted-foreground">
                        + {formatMoney(row.actualMinor, PLATFORM_CURRENCY)}
                      </span>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
      )}
    </section>
  );
}
