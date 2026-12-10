'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { MagnifyingGlassIcon } from '@phosphor-icons/react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export interface AdminFilterField {
  key: string;
  label: string;
  type?: 'text' | 'select';
  placeholder?: string;
  options?: Array<{ value: string; label: string }>;
}

/**
 * GEN-05/ACC-14: shared GET-style filter form. Empty values are dropped from
 * the URL so the backend never receives an invalid empty enum such as `?status=`.
 */
export function AdminFilterToolbar({
  fields,
  submitLabel = 'Apply filters',
}: {
  fields: AdminFilterField[];
  submitLabel?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  // `defaultValue` only applies on mount. Remount when the URL changes so
  // back/forward navigation, pagination and cleared filters stay in sync.
  const paramsKey = searchParams.toString();

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const params = new URLSearchParams();
    for (const field of fields) {
      const value = String(data.get(field.key) ?? '').trim();
      if (value) params.set(field.key, value);
    }
    const query = params.toString();
    router.push(query ? `${pathname}?${query}` : pathname);
  };

  return (
    <form
      key={paramsKey}
      onSubmit={handleSubmit}
      className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 shadow-[var(--shadow-card)] sm:flex-row sm:flex-wrap sm:items-end"
    >
      {fields.map((field) => {
        const id = `filter-${field.key}`;
        const defaultValue = searchParams.get(field.key) ?? '';
        return (
          <div key={field.key} className="flex min-w-0 flex-1 flex-col gap-1.5 sm:max-w-64">
            <Label htmlFor={id}>{field.label}</Label>
            {field.type === 'select' ? (
              <select
                id={id}
                name={field.key}
                defaultValue={defaultValue}
                className="h-10 w-full rounded-lg border border-input bg-card px-3 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-ring"
              >
                <option value="">All</option>
                {field.options?.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            ) : (
              <Input
                id={id}
                name={field.key}
                type="search"
                defaultValue={defaultValue}
                placeholder={field.placeholder}
              />
            )}
          </div>
        );
      })}
      <Button type="submit" className="sm:min-h-10">
        <MagnifyingGlassIcon aria-hidden="true" data-icon="inline-start" />
        {submitLabel}
      </Button>
    </form>
  );
}
