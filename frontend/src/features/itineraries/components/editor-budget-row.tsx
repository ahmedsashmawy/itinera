'use client';

import * as React from 'react';
import { Pencil as PencilSimpleIcon, Trash2 as TrashIcon, X as XIcon } from 'lucide-react';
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
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { FieldError } from '@/components/shared/field-error';
import { CurrencySelect } from '@/components/shared/reference-selects';
import type { CurrencyRow } from '@/lib/api/types';
import { formatMoney, toMinorUnits, currencyExponent } from '@/lib/format/money';
import { budgetSchema, fieldMessages, type FieldMessages } from '../editor-validation';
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
  const [confirmDelete, setConfirmDelete] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);
  const [errors, setErrors] = React.useState<FieldMessages<'category' | 'amount' | 'currency'>>({});
  const idBase = `budget-${budget._id}`;

  const beginEdit = () => {
    setCategory(budget.category);
    setAmount(formatMajor(budget.amountMinor, budget.currency));
    setCurrency(budget.currency);
    setErrors({});
    setEditing(true);
  };

  const save = async () => {
    const parsed = budgetSchema.safeParse({ category, amount, currency });
    if (!parsed.success) {
      setErrors(fieldMessages(parsed.error));
      return;
    }
    setErrors({});
    const amountMinor = toMinorUnits(Number(parsed.data.amount), parsed.data.currency);
    if (
      parsed.data.category === budget.category &&
      amountMinor === budget.amountMinor &&
      parsed.data.currency === budget.currency
    ) {
      setEditing(false);
      return;
    }
    setSaving(true);
    try {
      await onUpdate({
        category: parsed.data.category,
        amountMinor,
        currency: parsed.data.currency,
      });
      toast.success('Budget line saved');
      setEditing(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not save the budget line.');
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    setDeleting(true);
    try {
      await onDelete();
      toast.success('Budget line deleted');
      setConfirmDelete(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not delete the budget line.');
    } finally {
      setDeleting(false);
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
            aria-invalid={Boolean(errors.amount)}
            aria-describedby={errors.amount ? `${idBase}-amount-error` : undefined}
          />
          <CurrencySelect
            value={currency}
            onChange={setCurrency}
            initialCurrencies={currencies}
            ariaLabel="Budget currency"
            className="w-full"
          />
        </div>
        <FieldError id={`${idBase}-category-error`} message={errors.category} />
        <FieldError id={`${idBase}-amount-error`} message={errors.amount} />
        <FieldError id={`${idBase}-currency-error`} message={errors.currency} />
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
          onClick={() => setConfirmDelete(true)}
          disabled={busy || deleting}
          aria-label={`Delete ${BUDGET_CATEGORY_LABELS[budget.category]} budget line`}
        >
          <TrashIcon className="size-4" aria-hidden="true" />
        </Button>
      </span>
      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title={`Delete the ${BUDGET_CATEGORY_LABELS[budget.category]} budget line?`}
        description="The line is removed from this day and the day total is recalculated. This cannot be undone."
        confirmLabel="Delete budget line"
        isPending={busy || deleting}
        onConfirm={remove}
      />
    </li>
  );
}

/** Major-unit text for the stored minor amount, honoring zero-decimal currencies. */
function formatMajor(amountMinor: number, currency: string): string {
  const major = amountMinor / 10 ** currencyExponent(currency);
  if (Number.isInteger(major)) return String(major);
  return major.toFixed(currencyExponent(currency));
}
