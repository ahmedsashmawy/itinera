'use client';

import * as React from 'react';
import { Plus as PlusIcon, X as XIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';

export interface KiboTagsInputProps {
  id?: string;
  value: string[];
  onChange: (tags: string[]) => void;
  maxTags?: number;
  maxTagLength?: number;
  /** Prepended to every chip and stripped from typed input. Empty for bare tags. */
  prefix?: string;
  /** Keep the reader's casing (amenities); false lowercases everything (blog tags). */
  preserveCase?: boolean;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  ariaLabel?: string;
  ariaDescribedBy?: string;
  /** Optional known tags offered as one-click add buttons (e.g. published blog tags). */
  suggestions?: string[];
}

/**
 * BLG-08: Bounded tag chip editor (backend caps posts at 5 lowercase tags, max 30 chars each).
 */
export function KiboTagsInput({
  id,
  value,
  onChange,
  maxTags = 5,
  maxTagLength = 30,
  prefix = '#',
  preserveCase = false,
  placeholder = 'Add tag and press Enter...',
  disabled = false,
  className,
  ariaLabel,
  ariaDescribedBy,
  suggestions,
}: KiboTagsInputProps) {
  const [draft, setDraft] = React.useState('');

  const normalizeTag = (raw: string) => {
    let text = raw.trim();
    if (!preserveCase) text = text.toLowerCase();
    if (prefix && text.startsWith(prefix)) text = text.slice(prefix.length);
    return text.slice(0, maxTagLength);
  };

  const addTag = (raw: string) => {
    const cleaned = normalizeTag(raw);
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

  const selectedKeys = new Set(value.map((tag) => (preserveCase ? tag : tag.toLowerCase())));
  const seenSuggestions = new Set<string>();
  const visibleSuggestions: string[] = [];
  if (suggestions && suggestions.length > 0 && !disabled && value.length < maxTags) {
    for (const raw of suggestions) {
      const cleaned = normalizeTag(raw);
      if (!cleaned) continue;
      const key = preserveCase ? cleaned : cleaned.toLowerCase();
      if (selectedKeys.has(key) || seenSuggestions.has(key)) continue;
      seenSuggestions.add(key);
      visibleSuggestions.push(cleaned);
      if (visibleSuggestions.length >= 6) break;
    }
  }

  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <div className="flex flex-wrap items-center gap-1.5">
        {value.map((tag) => (
          <Badge key={tag} variant="secondary" className="gap-1 py-0.5 pl-2.5 pr-0.5">
            <span>{prefix}{tag}</span>
            {!disabled && (
              <button
                type="button"
                onClick={() => removeTag(tag)}
                aria-label={`Remove tag ${tag}`}
                className="relative inline-flex size-6 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-background hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring before:absolute before:-inset-1.5 before:content-['']"
              >
                <XIcon aria-hidden="true" className="size-3" />
              </button>
            )}
          </Badge>
        ))}
        <span className="ml-auto font-mono text-xs text-muted-foreground tabular-nums">
          {value.length}/{maxTags}
        </span>
      </div>
      <Input
        id={id}
        value={draft}
        maxLength={maxTagLength}
        disabled={disabled || value.length >= maxTags}
        placeholder={value.length >= maxTags ? `Limit of ${maxTags} tags reached` : placeholder}
        aria-label={ariaLabel}
        aria-describedby={ariaDescribedBy}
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
      {visibleSuggestions.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Suggested tags">
          <span className="text-xs text-muted-foreground">Suggested</span>
          {visibleSuggestions.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => addTag(tag)}
              className="inline-flex min-h-11 cursor-pointer items-center gap-1 rounded-full border border-border bg-card px-3 text-xs font-medium text-muted-foreground transition-colors duration-150 hover:border-primary hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring sm:min-h-10"
            >
              <PlusIcon aria-hidden="true" className="size-3" />
              {prefix}
              {tag}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
