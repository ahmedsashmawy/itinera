import { MagnifyingGlassIcon } from '@phosphor-icons/react/dist/ssr';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { FilterDate, FilterSelect } from './filter-controls';

export interface ServerFilterField {
  key: string;
  label: string;
  type?: 'text' | 'date' | 'select';
  placeholder?: string;
  options?: Array<{ value: string; label: string }>;
}

/** SSR filter form: a plain GET navigation, so no client state is needed. */
export function ServerFilterForm({
  fields,
  values,
  submitLabel = 'Apply filters',
  action,
}: {
  fields: ServerFilterField[];
  values: Record<string, string>;
  submitLabel?: string;
  action?: string;
}) {
  // `defaultValue` only applies on mount; remount when the URL values change so
  // back/forward navigation and cleared filters do not leave stale inputs.
  const valuesKey = JSON.stringify(values);
  return (
    <form
      key={valuesKey}
      method="get"
      action={action}
      className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 shadow-[var(--shadow-card)] sm:flex-row sm:flex-wrap sm:items-end"
    >
      {fields.map((field) => {
        const id = `filter-${field.key}`;
        const current = values[field.key] ?? '';
        if (field.type === 'date') {
          return (
            <div key={field.key} className="flex min-w-0 flex-1 flex-col gap-1.5 sm:max-w-56">
              <FilterDate id={id} name={field.key} label={field.label} defaultValue={current} />
            </div>
          );
        }
        return (
          <div key={field.key} className="flex min-w-0 flex-1 flex-col gap-1.5 sm:max-w-56">
            <Label htmlFor={id}>{field.label}</Label>
            {field.type === 'select' ? (
              <FilterSelect
                id={id}
                name={field.key}
                options={field.options ?? []}
                allLabel="All"
                defaultValue={current}
              />
            ) : (
              <Input id={id} name={field.key} type="search" defaultValue={current} placeholder={field.placeholder} />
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
