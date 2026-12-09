'use client';

import * as React from 'react';
import { PencilSimpleIcon, TrashIcon, XIcon } from '@phosphor-icons/react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { CurrencySelect } from '@/components/shared/reference-selects';
import type { CurrencyRow } from '@/lib/api/types';
import { formatMoney, toMinorUnits, currencyExponent } from '@/lib/format/money';
import { BUDGET_CATEGORIES, BUDGET_CATEGORY_LABELS, type BudgetEntry } from '../types';

/**
 * ITN-14: edit an existing budget line in place. `PATCH /api/budgets/:id`
 * rejects an empty body, so the save button only fires when something changed.
 */
export function EditorBudgetRow({
  budget,
  currencies,
  busy,
  onUpdate,
  onDelete,
}: {
  budget: BudgetEntry;
  currencies: CurrencyRow[];
  busy: boolean;
  onUpdate: (input: {
    category: BudgetEntry['category'];
    amountMinor: number;
    currency: string;
  }) => Promise<void>;
  onDelete: () => Promise<void>;
}) {
  const [editing, setEditing] = React.useState(false);
  const [category, setCategory] = React.useState<BudgetEntry['category']>(budget.category);
  const [amount, setAmount] = React.useState('');
  const [currency, setCurrency] = React.useState(budget.currency);
  const [saving, setSaving] = React.useState(false);

  const beginEdit = () => {
    setCategory(budget.category);
    setAmount(formatMajor(budget.amountMinor, budget.currency));
    setCurrency(budget.currency);
    setEditing(true);
  };

  const save = async () => {
    if (!amount.trim()) {
      toast.error('Enter an amount before saving.');
      return;
    }
    const amountMinor = toMinorUnits(Number(amount), currency);
    if (
      category === budget.category &&
      amountMinor === budget.amountMinor &&
      currency === budget.currency
    ) {
      setEditing(false);
      return;
    }
    setSaving(true);
    try {
      await onUpdate({ category, amountMinor, currency });
      toast.success('Budget line saved');
      setEditing(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not save the budget line.');
    } finally {
      setSaving(false);
    }
  };

  if (editing) {
    return (
      <li className="flex flex-col gap-2 rounded-md border border-border p-2">
        <div className="grid gap-2 sm:grid-cols-[9rem_minmax(0,1fr)_7rem]">
          <Select
            value={category}
            onValueChange={(value) => setCategory(value as BudgetEntry['category'])}
          >
            <SelectTrigger aria-label="Budget category">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {BUDGET_CATEGORIES.map((option) => (
                <SelectItem key={option} value={option}>
                  {BUDGET_CATEGORY_LABELS[option]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input
            inputMode="decimal"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            aria-label="Budget amount"
          />
          <CurrencySelect
            value={currency}
            onChange={setCurrency}
            initialCurrencies={currencies}
            ariaLabel="Budget currency"
            className="w-full"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" onClick={save} disabled={busy || saving}>
            {saving ? 'Saving…' : 'Save'}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => setEditing(false)}
            disabled={busy || saving}
          >
            <XIcon data-icon="inline-start" aria-hidden="true" />
            Cancel
          </Button>
        </div>
      </li>
    );
  }

  return (
    <li className="flex items-center justify-between gap-2 rounded-md border border-border px-2.5 py-1.5 text-sm">
      <span className="text-muted-foreground">{BUDGET_CATEGORY_LABELS[budget.category]}</span>
      <span className="flex items-center gap-1">
        <span className="font-mono tabular-nums text-foreground">
          {formatMoney(budget.amountMinor, budget.currency)}
        </span>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={beginEdit}
          disabled={busy}
          aria-label={`Edit ${BUDGET_CATEGORY_LABELS[budget.category]} budget line`}
        >
          <PencilSimpleIcon className="size-4" aria-hidden="true" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={() => void onDelete()}
          disabled={busy}
          aria-label={`Delete ${BUDGET_CATEGORY_LABELS[budget.category]} budget line`}
        >
          <TrashIcon className="size-4" aria-hidden="true" />
        </Button>
      </span>
    </li>
  );
}

/** Major-unit text for the stored minor amount, honoring zero-decimal currencies. */
function formatMajor(amountMinor: number, currency: string): string {
  const major = amountMinor / 10 ** currencyExponent(currency);
  if (Number.isInteger(major)) return String(major);
  return major.toFixed(currencyExponent(currency));
}
