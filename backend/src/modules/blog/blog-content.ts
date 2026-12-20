import Module from 'node:module';
import path from 'node:path';
import type sanitizeHtmlType from 'sanitize-html';

// sanitize-html 2.19 depends on ESM-only htmlparser2. Node 26's require() loads
// ESM natively, but Jest's CommonJS runtime only allows that behind
// --experimental-vm-modules and replaces both `require` and `createRequire`
// with its own loader. Loading through Node's native `Module._load` works in
// the Nest build and under Jest without extra flags.
const nodeModule = Module as unknown as {
  _load(id: string, parent: unknown, isMain: boolean): unknown;
  _nodeModulePaths(from: string): string[];
};
const dir = path.dirname(__filename);
const sanitizeHtml: typeof sanitizeHtmlType = nodeModule._load(
  'sanitize-html',
  {
    id: __filename,
    path: dir,
    filename: __filename,
    paths: nodeModule._nodeModulePaths(dir),
  },
  false,
) as typeof sanitizeHtmlType;

/**
 * BLG-01: the rich-text subset a post body may keep. TipTap emits headings,
 * paragraphs, lists, quotes, emphasis, links, code and rules; anything else is
 * discarded by the sanitizer.
 */
export const ALLOWED_BLOG_TAGS = [
  'h1',
  'h2',
  'h3',
  'h4',
  'p',
  'br',
  'ul',
  'ol',
  'li',
  'blockquote',
  'strong',
  'b',
  'em',
  'i',
  'a',
  'code',
  'pre',
  'hr',
];

/**
 * Closing block tags and self-closing breaks become a space before the tags are
 * stripped, so `<h2>Title</h2><p>Hello</p>` reads as `Title Hello`.
 */
const BLOCK_BOUNDARIES = /<\/(?:h[1-6]|p|ul|ol|li|blockquote|pre|div|section|article)>|<(?:br|hr)\b[^>]*>/gi;

/**
 * BLG-01: strict server-side sanitization of a post body.
 *
 * A body without `<` or `>` never reached the editor's HTML mode, so it is
 * legacy plain text and is only trimmed — `&` and quotes stay exactly as
 * written instead of being entity-escaped.
 */
export function sanitizeBlogBody(raw: string): string {
  if (!/[<>]/.test(raw)) return raw.trim();

  return sanitizeHtml(raw, {
    allowedTags: [...ALLOWED_BLOG_TAGS],
    allowedAttributes: { a: ['href', 'title', 'target', 'rel'] },
    allowedSchemes: ['http', 'https', 'mailto'],
    allowProtocolRelative: false,
    disallowedTagsMode: 'discard',
    transformTags: {
      a: (tagName, attribs) => {
        // Rebuild the anchor from an allow-list: `onclick` and friends never
        // survive, and every link is a safe external opener.
        const safe: Record<string, string> = {};
        if (attribs.href !== undefined) safe.href = attribs.href;
        if (attribs.title !== undefined) safe.title = attribs.title;
        if (attribs.target === '_blank') safe.target = '_blank';
        safe.rel = 'noopener noreferrer';
        return { tagName, attribs: safe };
      },
    },
  }).trim();
}

/**
 * BLG-02: a clean plain-text preview for lists. Tags are stripped with block
 * spacing, entities decoded once, whitespace collapsed and the result cut to
 * `maxLength`.
 */
export function extractPlainTextExcerpt(body: string, maxLength = 200): string {
  const spaced = body.replace(BLOCK_BOUNDARIES, ' ');
  const stripped = sanitizeHtml(spaced, { allowedTags: [], allowedAttributes: {} });
  return decodeEntities(stripped).replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

/**
 * Decodes the entities `sanitize-html` leaves behind. `&amp;` is decoded last so
 * `&amp;lt;` becomes the literal `&lt;` rather than a second `<`.
 */
const ENTITIES: ReadonlyArray<readonly [RegExp, string]> = [
  [/&lt;/g, '<'],
  [/&gt;/g, '>'],
  [/&quot;/g, '"'],
  [/&#39;/g, "'"],
  [/&#x27;/gi, "'"],
  [/&nbsp;/g, ' '],
  [/&amp;/g, '&'],
];

function decodeEntities(text: string): string {
  return ENTITIES.reduce((result, [pattern, replacement]) => result.replace(pattern, replacement), text);
}
