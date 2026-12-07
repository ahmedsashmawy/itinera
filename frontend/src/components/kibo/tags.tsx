'use client';

import * as React from 'react';
import { XIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';

export interface KiboTagsInputProps {
  value: string[];
  onChange: (tags: string[]) => void;
  maxTags?: number;
  maxTagLength?: number;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
}

/**
 * BLG-08: Bounded tag chip editor (backend caps posts at 5 lowercase tags, max 30 chars each).
 */
export function KiboTagsInput({
  value,
  onChange,
  maxTags = 5,
  maxTagLength = 30,
  placeholder = 'Add tag and press Enter...',
  disabled = false,
  className,
}: KiboTagsInputProps) {
  const [draft, setDraft] = React.useState('');

  const addTag = (raw: string) => {
    const cleaned = raw.trim().toLowerCase().replace(/^#/, '').slice(0, maxTagLength);
    if (!cleaned) return;
    if (value.includes(cleaned)) {
      setDraft('');
      return;
    }
    if (value.length >= maxTags) return;
    onChange([...value, cleaned]);
    setDraft('');
  };

  const removeTag = (tag: string) => {
    onChange(value.filter((t) => t !== tag));
  };

  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <div className="flex flex-wrap items-center gap-1.5">
        {value.map((tag) => (
          <Badge key={tag} variant="secondary" className="gap-1.5 py-1 pr-1.5">
            <span>#{tag}</span>
            {!disabled && (
              <button
                type="button"
                onClick={() => removeTag(tag)}
                aria-label={`Remove tag ${tag}`}
                className="rounded-full p-0.5 text-muted-foreground transition-colors hover:bg-background hover:text-foreground"
              >
                <XIcon className="size-3" />
              </button>
            )}
          </Badge>
        ))}
        <span className="ml-auto font-mono text-xs text-muted-foreground tabular-nums">
          {value.length}/{maxTags}
        </span>
      </div>
      <Input
        value={draft}
        maxLength={maxTagLength}
        disabled={disabled || value.length >= maxTags}
        placeholder={value.length >= maxTags ? `Limit of ${maxTags} tags reached` : placeholder}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ',') {
            e.preventDefault();
            addTag(draft);
          } else if (e.key === 'Backspace' && draft === '' && value.length > 0) {
            removeTag(value[value.length - 1]);
          }
        }}
        onBlur={() => addTag(draft)}
      />
    </div>
  );
}
