'use client';

import * as React from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import {
  ArrowClockwiseIcon,
  ArrowCounterClockwiseIcon,
  ListBulletsIcon,
  ListNumbersIcon,
  QuotesIcon,
  TextBIcon,
  TextHThreeIcon,
  TextHTwoIcon,
  TextItalicIcon,
} from '@phosphor-icons/react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export interface StoryEditorProps {
  value?: string;
  onChange?: (html: string) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  ariaLabel?: string;
}

/**
 * Headless editorial story editor (`@tiptap/react`) styled with Meridian tokens.
 */
export function StoryEditor({
  value = '',
  onChange,
  placeholder = 'Write your travel story…',
  disabled = false,
  className,
  ariaLabel = 'Story body editor',
}: StoryEditorProps) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
      }),
    ],
    content: value,
    editable: !disabled,
    immediatelyRender: false,
    shouldRerenderOnTransaction: true,
    editorProps: {
      attributes: {
        'aria-label': ariaLabel,
        'data-placeholder': placeholder,
        class:
          'min-h-56 w-full px-4 py-3 text-sm leading-relaxed text-foreground focus:outline-none [&_h2]:mt-5 [&_h2]:mb-2 [&_h2]:font-display [&_h2]:text-xl [&_h2]:font-semibold [&_h3]:mt-4 [&_h3]:mb-1.5 [&_h3]:font-display [&_h3]:text-lg [&_h3]:font-semibold [&_p]:my-2 [&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_blockquote]:my-3 [&_blockquote]:border-l-2 [&_blockquote]:border-accent [&_blockquote]:pl-3.5 [&_blockquote]:italic [&_blockquote]:text-muted-foreground',
      },
    },
    onUpdate: ({ editor: instance }) => {
      onChange?.(instance.getHTML());
    },
  });

  React.useEffect(() => {
    if (!editor) return;
    editor.setEditable(!disabled);
  }, [disabled, editor]);

  React.useEffect(() => {
    if (!editor) return;
    if (value !== editor.getHTML()) {
      editor.commands.setContent(value, { emitUpdate: false });
    }
  }, [editor, value]);

  const controls = [
    {
      label: 'Bold',
      Icon: TextBIcon,
      active: Boolean(editor?.isActive('bold')),
      disabled: disabled || !editor,
      onClick: () => editor?.chain().focus().toggleBold().run(),
    },
    {
      label: 'Italic',
      Icon: TextItalicIcon,
      active: Boolean(editor?.isActive('italic')),
      disabled: disabled || !editor,
      onClick: () => editor?.chain().focus().toggleItalic().run(),
    },
    {
      label: 'Heading 2',
      Icon: TextHTwoIcon,
      active: Boolean(editor?.isActive('heading', { level: 2 })),
      disabled: disabled || !editor,
      onClick: () => editor?.chain().focus().toggleHeading({ level: 2 }).run(),
    },
    {
      label: 'Heading 3',
      Icon: TextHThreeIcon,
      active: Boolean(editor?.isActive('heading', { level: 3 })),
      disabled: disabled || !editor,
      onClick: () => editor?.chain().focus().toggleHeading({ level: 3 }).run(),
    },
    {
      label: 'Bullet list',
      Icon: ListBulletsIcon,
      active: Boolean(editor?.isActive('bulletList')),
      disabled: disabled || !editor,
      onClick: () => editor?.chain().focus().toggleBulletList().run(),
    },
    {
      label: 'Numbered list',
      Icon: ListNumbersIcon,
      active: Boolean(editor?.isActive('orderedList')),
      disabled: disabled || !editor,
      onClick: () => editor?.chain().focus().toggleOrderedList().run(),
    },
    {
      label: 'Blockquote',
      Icon: QuotesIcon,
      active: Boolean(editor?.isActive('blockquote')),
      disabled: disabled || !editor,
      onClick: () => editor?.chain().focus().toggleBlockquote().run(),
    },
  ];

  return (
    <div
      className={cn(
        'overflow-hidden rounded-xl border border-input bg-card shadow-2xs focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/20',
        disabled && 'opacity-60',
        className,
      )}
    >
      <div
        role="toolbar"
        aria-label="Formatting options"
        className="flex flex-wrap items-center gap-1 border-b border-border bg-surface-subtle/60 px-2 py-1.5"
      >
        {controls.map(({ label, Icon, active, disabled: itemDisabled, onClick }) => (
          <Button
            key={label}
            type="button"
            variant={active ? 'secondary' : 'ghost'}
            size="icon"
            aria-label={label}
            aria-pressed={active}
            disabled={itemDisabled}
            onClick={onClick}
            className={cn('size-8', active && 'text-primary')}
          >
            <Icon aria-hidden="true" className="size-4" />
          </Button>
        ))}

        <div className="mx-1 h-4 w-px bg-border" aria-hidden="true" />

        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Undo"
          disabled={disabled || !editor?.can().undo()}
          onClick={() => editor?.chain().focus().undo().run()}
          className="size-8"
        >
          <ArrowCounterClockwiseIcon aria-hidden="true" className="size-4" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Redo"
          disabled={disabled || !editor?.can().redo()}
          onClick={() => editor?.chain().focus().redo().run()}
          className="size-8"
        >
          <ArrowClockwiseIcon aria-hidden="true" className="size-4" />
        </Button>
      </div>

      <EditorContent editor={editor} />
    </div>
  );
}
