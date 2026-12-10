'use client';

import * as React from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { PlusIcon } from '@phosphor-icons/react';
import { apiFetch } from '@/lib/api/client';
import { applyApiErrors } from '@/lib/forms/apply-api-errors';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { FormErrorSummary } from '@/components/shared/form-error-summary';

export interface CreateAirlineDialogProps {
  onCreated?: () => void;
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

const createAirlineSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Enter the airline name.')
    .max(120, 'Keep the name to 120 characters or fewer.'),
  code: z
    .string()
    .trim()
    .regex(/^[A-Za-z]{2,4}$/, 'Use two to four letters, for example MS.'),
  logoUrl: z
    .string()
    .trim()
    .refine((value) => value === '' || isHttpUrl(value), 'Enter a valid http(s) URL.'),
  isActive: z.boolean(),
});

type CreateAirlineValues = z.infer<typeof createAirlineSchema>;

const SUMMARY_FIELD_ORDER = ['name', 'code', 'logoUrl'] as const;

const SUMMARY_FIELD_META: Record<
  (typeof SUMMARY_FIELD_ORDER)[number],
  { fieldId: string; label: string }
> = {
  name: { fieldId: 'create-airline-name', label: 'Airline name' },
  code: { fieldId: 'create-airline-code', label: 'IATA code' },
  logoUrl: { fieldId: 'create-airline-logo-url', label: 'Logo URL' },
};

/**
 * FLT-01: admin-only airline creation, mounted by P2 on `/admin/providers`.
 * Blank `logoUrl` is omitted from the payload because the backend rejects an
 * empty string with `400 VALIDATION_FAILED`.
 */
export function CreateAirlineDialog({ onCreated }: CreateAirlineDialogProps) {
  const [open, setOpen] = React.useState(false);
  const [bannerError, setBannerError] = React.useState<string | null>(null);
  const bannerRef = React.useRef<HTMLDivElement>(null);

  const form = useForm<CreateAirlineValues>({
    resolver: zodResolver(createAirlineSchema),
    mode: 'onTouched',
    defaultValues: { name: '', code: '', logoUrl: '', isActive: true },
  });

  React.useEffect(() => {
    if (bannerError) bannerRef.current?.focus();
  }, [bannerError]);

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (!nextOpen) {
      setBannerError(null);
      form.reset();
    }
  };

  const onSubmit = async (values: CreateAirlineValues) => {
    setBannerError(null);
    const logoUrl = values.logoUrl.trim();
    try {
      await apiFetch('/api/airlines', {
        method: 'POST',
        body: JSON.stringify({
          name: values.name.trim(),
          code: values.code.trim().toUpperCase(),
          isActive: values.isActive,
          ...(logoUrl ? { logoUrl } : {}),
        }),
      });
      toast.success(`${values.name.trim()} created`);
      handleOpenChange(false);
      onCreated?.();
    } catch (error) {
      const message = applyApiErrors(form, error);
      setBannerError(message);
      toast.error(message);
    }
  };

  const errors = form.formState.errors;
  const busy = form.formState.isSubmitting;

  // Only list fields that actually failed, so a single invalid input or a
  // server rejection (e.g. 409 duplicate code) never reports healthy fields.
  const summaryErrors = SUMMARY_FIELD_ORDER.flatMap((field) => {
    if (!errors[field]?.message) return [];
    return [SUMMARY_FIELD_META[field]];
  });

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button>
          <PlusIcon aria-hidden="true" />
          Add airline
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add an airline</DialogTitle>
          <DialogDescription>
            Create the profile a moderator will manage. Baggage rules and cancellation tiers
            are set afterwards.
          </DialogDescription>
        </DialogHeader>

        <form
          className="flex flex-col gap-4"
          noValidate
          onSubmit={form.handleSubmit(onSubmit)}
        >
          <FormErrorSummary errors={summaryErrors} submitCount={form.formState.submitCount} />

          {bannerError && (
            <Alert ref={bannerRef} tabIndex={-1} variant="destructive">
              <AlertTitle>Airline was not created</AlertTitle>
              <AlertDescription>{bannerError}</AlertDescription>
            </Alert>
          )}

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="create-airline-name">Airline name</Label>
            <Input
              id="create-airline-name"
              autoComplete="organization"
              placeholder="EgyptAir"
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? 'create-airline-name-error' : undefined}
              {...form.register('name')}
            />
            {errors.name && (
              <p id="create-airline-name-error" className="text-xs text-status-danger">
                {errors.name.message}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="create-airline-code">IATA code</Label>
            <Input
              id="create-airline-code"
              className="font-mono uppercase"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              maxLength={4}
              placeholder="MS"
              aria-invalid={Boolean(errors.code)}
              aria-describedby={
                errors.code ? 'create-airline-code-error' : 'create-airline-code-hint'
              }
              {...form.register('code')}
            />
            {errors.code ? (
              <p id="create-airline-code-error" className="text-xs text-status-danger">
                {errors.code.message}
              </p>
            ) : (
              <p id="create-airline-code-hint" className="text-xs text-muted-foreground">
                Two to four letters, stored uppercase.
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="create-airline-logo-url">Logo URL (optional)</Label>
            <Input
              id="create-airline-logo-url"
              type="url"
              inputMode="url"
              placeholder="https://cdn.example.com/airlines/ms.png"
              aria-invalid={Boolean(errors.logoUrl)}
              aria-describedby={
                errors.logoUrl ? 'create-airline-logo-url-error' : 'create-airline-logo-url-hint'
              }
              {...form.register('logoUrl')}
            />
            {errors.logoUrl ? (
              <p id="create-airline-logo-url-error" className="text-xs text-status-danger">
                {errors.logoUrl.message}
              </p>
            ) : (
              <p id="create-airline-logo-url-hint" className="text-xs text-muted-foreground">
                You can also upload the logo from the airline profile later.
              </p>
            )}
          </div>

          <div className="flex items-center justify-between gap-4 rounded-lg border border-border bg-surface-subtle/40 px-3.5 py-3">
            <div className="flex flex-col gap-0.5">
              <Label htmlFor="create-airline-active">Accepting bookings</Label>
              <p className="text-xs text-muted-foreground">
                Active airlines appear in search results.
              </p>
            </div>
            <Controller
              control={form.control}
              name="isActive"
              render={({ field }) => (
                <Switch
                  id="create-airline-active"
                  checked={field.value}
                  onCheckedChange={field.onChange}
                  aria-label="Accepting bookings"
                />
              )}
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
              disabled={busy}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? 'Creating airline…' : 'Create airline'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
