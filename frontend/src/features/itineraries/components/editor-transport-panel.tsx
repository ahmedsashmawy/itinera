'use client';

import * as React from 'react';
import {
  ArrowLeftRight as ArrowsLeftRightIcon,
  Pencil as PencilSimpleIcon,
  Plus as PlusIcon,
  Trash2 as TrashIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { CitySelect, CurrencySelect } from '@/components/shared/reference-selects';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { FieldError } from '@/components/shared/field-error';
import type { CityRow, CurrencyRow } from '@/lib/api/types';
import { currencyExponent, formatMoney, PLATFORM_CURRENCY, toMinorUnits } from '@/lib/format/money';
import type { ItineraryDay, TransportCost, TransportCostInput } from '../types';
import {
  TRANSPORT_MODES,
  fieldMessages,
  transportSchema,
  type FieldMessages,
} from '../editor-validation';

type TransportField = 'mode' | 'fromCityId' | 'toCityId' | 'amount' | 'currency' | 'dayId';

/**
 * ITN-16: intercity transport adds to the grand total, never to a category.
 * A leg belongs to the day it departs, so the day select is required.
 */
export function EditorTransportPanel({
  transports,
  days,
  cities,
  currencies,
  busy,
  cityName,
  onAdd,
  onUpdate,
  onDelete,
}: {
  transports: TransportCost[];
  days: ItineraryDay[];
  cities: CityRow[];
  currencies: CurrencyRow[];
  busy: boolean;
  cityName: (cityId: string) => string;
  onAdd: (input: TransportCostInput) => Promise<void>;
  onUpdate: (transportId: string, input: TransportCostInput) => Promise<void>;
  onDelete: (transportId: string) => Promise<void>;
}) {
  const [mode, setMode] = React.useState<string>(TRANSPORT_MODES[0]);
  const [fromCityId, setFromCityId] = React.useState('');
  const [toCityId, setToCityId] = React.useState('');
  const [amount, setAmount] = React.useState('');
  const [currency, setCurrency] = React.useState(PLATFORM_CURRENCY);
  const [dayId, setDayId] = React.useState(days[0]?._id ?? '');
  const [saving, setSaving] = React.useState(false);
  const [errors, setErrors] = React.useState<FieldMessages<TransportField>>({});
  const [deleteTransportId, setDeleteTransportId] = React.useState<string | null>(null);
  const [deleting, setDeleting] = React.useState(false);
  const [editingId, setEditingId] = React.useState<string | null>(null);

  const resetForm = () => {
    setEditingId(null);
    setMode(TRANSPORT_MODES[0]);
    setFromCityId('');
    setToCityId('');
    setAmount('');
    setErrors({});
  };

  /** ITN-16: load a saved leg into the form so it can be edited in place. */
  const startEdit = (transport: TransportCost) => {
    const exponent = currencyExponent(transport.currency);
    setEditingId(transport._id);
    setMode(transport.mode);
    setFromCityId(transport.fromCityId);
    setToCityId(transport.toCityId);
    setAmount((transport.amountMinor / 10 ** exponent).toFixed(exponent));
    setCurrency(transport.currency);
    setDayId(transport.dayId);
    setErrors({});
  };

  const effectiveDayId = days.some((day) => day._id === dayId)
    ? dayId
    : (days[0]?._id ?? '');

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const parsed = transportSchema.safeParse({
      mode,
      fromCityId,
      toCityId,
      amount,
      currency,
      dayId: effectiveDayId,
    });
    if (!parsed.success) {
      setErrors(fieldMessages(parsed.error));
      return;
    }
    setErrors({});

    setSaving(true);
    try {
      const input: TransportCostInput = {
        mode: parsed.data.mode,
        fromCityId: parsed.data.fromCityId,
        toCityId: parsed.data.toCityId,
        amountMinor: toMinorUnits(Number(parsed.data.amount), parsed.data.currency),
        currency: parsed.data.currency,
        dayId: parsed.data.dayId,
      };
      if (editingId) {
        await onUpdate(editingId, input);
        toast.success('Transport cost saved');
        resetForm();
      } else {
        await onAdd(input);
        toast.success('Transport cost added');
        setAmount('');
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not save transport.');
    } finally {
      setSaving(false);
    }
  };

  const pendingTransport = transports.find((transport) => transport._id === deleteTransportId);

  const remove = async () => {
    if (!pendingTransport) return;
    setDeleting(true);
    try {
      await onDelete(pendingTransport._id);
      toast.success('Transport cost deleted');
      setDeleteTransportId(null);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not delete transport.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 shadow-[var(--shadow-card)] sm:p-5">
      <div>
        <h2 className="font-display text-lg font-semibold text-foreground">
          Intercity transport
        </h2>
        <p className="text-xs text-muted-foreground">
          Flights, trains and drives between cities. These add to the grand total only.
        </p>
      </div>

      {transports.length > 0 ? (
        <ul className="flex flex-col gap-1.5">
          {transports.map((transport) => (
            <li
              key={transport._id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border px-2.5 py-1.5 text-sm"
            >
              <span className="flex min-w-0 items-center gap-1.5 text-foreground">
                <ArrowsLeftRightIcon className="size-4 shrink-0" aria-hidden="true" />
                <span className="truncate">
                  {cityName(transport.fromCityId)} → {cityName(transport.toCityId)}
                </span>
                <span className="text-xs text-muted-foreground">{transport.mode}</span>
              </span>
              <span className="flex items-center gap-2">
                <span className="font-mono tabular-nums text-foreground">
                  {formatMoney(transport.amountMinor, transport.currency)}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => startEdit(transport)}
                  disabled={busy || saving}
                  aria-label={`Edit ${transport.mode} from ${cityName(transport.fromCityId)} to ${cityName(transport.toCityId)}`}
                >
                  <PencilSimpleIcon className="size-4" aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => setDeleteTransportId(transport._id)}
                  disabled={busy || deleting}
                  aria-label={`Delete ${transport.mode} from ${cityName(transport.fromCityId)} to ${cityName(transport.toCityId)}`}
                >
                  <TrashIcon className="size-4" aria-hidden="true" />
                </Button>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-xs text-muted-foreground">No intercity transport recorded yet.</p>
      )}

      <form onSubmit={submit} className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        <div className="flex flex-col gap-1">
          <Label htmlFor="transport-mode">Mode</Label>
          <Select value={mode} onValueChange={setMode}>
            <SelectTrigger id="transport-mode" aria-label="Transport mode">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {TRANSPORT_MODES.map((option) => (
                <SelectItem key={option} value={option}>
                  {option}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FieldError id="transport-mode-error" message={errors.mode} />
        </div>

        <div className="flex flex-col gap-1">
          <Label htmlFor="transport-from">From</Label>
          <CitySelect
            value={fromCityId}
            onChange={setFromCityId}
            initialCities={cities}
            ariaLabel="Departure city"
            className="w-full"
            disabled={busy || saving}
          />
          <FieldError id="transport-fromCityId-error" message={errors.fromCityId} />
        </div>

        <div className="flex flex-col gap-1">
          <Label htmlFor="transport-to">To</Label>
          <CitySelect
            value={toCityId}
            onChange={setToCityId}
            initialCities={cities}
            ariaLabel="Arrival city"
            className="w-full"
            disabled={busy || saving}
          />
          <FieldError id="transport-toCityId-error" message={errors.toCityId} />
        </div>

        <div className="flex flex-col gap-1">
          <Label htmlFor="transport-day">Day</Label>
          <Select value={effectiveDayId} onValueChange={setDayId}>
            <SelectTrigger id="transport-day" aria-label="Transport day">
              <SelectValue placeholder="Choose a day" />
            </SelectTrigger>
            <SelectContent>
              {days.map((day) => (
                <SelectItem key={day._id} value={day._id}>
                  Day {day.order}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FieldError id="transport-dayId-error" message={errors.dayId} />
        </div>

        <div className="flex flex-col gap-1">
          <Label htmlFor="transport-amount">Amount</Label>
          <Input
            id="transport-amount"
            inputMode="decimal"
            placeholder="0.00"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            aria-invalid={Boolean(errors.amount)}
            aria-describedby={errors.amount ? 'transport-amount-error' : undefined}
            disabled={busy || saving}
          />
          <FieldError id="transport-amount-error" message={errors.amount} />
        </div>

        <div className="flex flex-col gap-1">
          <Label htmlFor="transport-currency">Currency</Label>
          <CurrencySelect
            value={currency}
            onChange={setCurrency}
            initialCurrencies={currencies}
            ariaLabel="Transport currency"
            className="w-full"
            disabled={busy || saving}
          />
          <FieldError id="transport-currency-error" message={errors.currency} />
        </div>

        <div className="flex flex-wrap gap-2 sm:col-span-2 lg:col-span-3">
          <Button
            type="submit"
            size="sm"
            disabled={busy || saving || days.length === 0}
            aria-describedby={days.length === 0 ? 'transport-needs-day' : undefined}
            title={days.length === 0 ? 'Add a day to this itinerary first' : undefined}
          >
            {editingId ? null : <PlusIcon data-icon="inline-start" aria-hidden="true" />}
            {editingId
              ? saving ? 'Saving…' : 'Save transport cost'
              : saving ? 'Adding…' : 'Add transport cost'}
          </Button>
          {days.length === 0 && (
            <p id="transport-needs-day" className="text-xs text-muted-foreground">
              Add a day to this itinerary before recording a transport cost.
            </p>
          )}
          {editingId ? (
            <Button type="button" size="sm" variant="ghost" onClick={resetForm} disabled={saving}>
              Cancel edit
            </Button>
          ) : null}
        </div>
      </form>

      <ConfirmDialog
        open={deleteTransportId !== null}
        onOpenChange={(next) => {
          if (!next) setDeleteTransportId(null);
        }}
        title={
          pendingTransport
            ? `Delete ${pendingTransport.mode} from ${cityName(pendingTransport.fromCityId)} to ${cityName(pendingTransport.toCityId)}?`
            : 'Delete this transport cost?'
        }
        description="The leg is removed from the itinerary and the grand total is recalculated. This cannot be undone."
        confirmLabel="Delete transport cost"
        isPending={busy || deleting}
        onConfirm={remove}
      />
    </section>
  );
}
