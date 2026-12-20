#!/usr/bin/env node
/**
 * Design-system lint: guards the DESIGN.md rules that neither TypeScript nor
 * generic ESLint can see. Zero dependencies; run with `npm run lint:design`.
 *
 * Rules:
 *   raw-hex          Raw hex colours anywhere outside the allowlisted
 *                    token-rendering modules (Tailwind tokens only).
 *   gradient-text    bg-clip-text / background-clip: text.
 *   duration-cap     Tailwind `duration-*` above 400ms (DESIGN.md §5).
 *   hover-movement   `hover:` / `group-hover:` translate/scale/rotate without
 *                    a `(hover: hover) and (pointer: fine)` guard.
 *   motion-component `motion.*` instead of `m.*` under the root LazyMotion.
 *   token-storage    localStorage / sessionStorage outside the allowlist.
 *   currency-format  Hand-rolled Intl currency formatting instead of formatMoney.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SRC = join(ROOT, 'src');

/**
 * Every entry here must also appear in src/components/README.md with its reason.
 */
const ALLOW = {
  rawHex: new Set([
    // <meta name="theme-color"> cannot read a CSS custom property.
    'src/lib/theme/theme-context.tsx',
    // viewport themeColor for the PWA / browser chrome.
    'src/app/layout.tsx',
    // Stripe Appearance tokens; reads computed CSS vars first, these are fallbacks.
    'src/features/payments/stripe-payment-form.tsx',
    // Canvas/SVG palette for the cartographic globe.
    'src/features/home/cartographic-globe.tsx',
    // QR matrix needs literal foreground/background colours.
    'src/components/shared/booking-qr-code.tsx',
    // Animated SVG logo geometry.
    'src/components/shared/itinera-logo.tsx',
  ]),
  storage: new Set([
    // Bound per-user draft autosave for the post composer; never holds credentials.
    'src/features/blog/post-composer.tsx',
  ]),
  currency: new Set([
    'src/lib/format/money.ts',
    // AnimatedMoney formats its own NumberFlow output from the same minor-unit inputs.
    'src/components/shared/motion-primitives.tsx',
  ]),
};

const RULES = [
  {
    id: 'raw-hex',
    exts: ['.ts', '.tsx', '.css'],
    test(line, rel, ext) {
      if (ext === '.css') return null;
      if (ALLOW.rawHex.has(rel)) return null;
      if (/\[\s*#[0-9a-fA-F]{3,8}\s*\]/.test(line)) {
        return 'arbitrary hex colour; use a semantic token';
      }
      return /['"`]#[0-9a-fA-F]{3,8}['"`]/.test(line)
        ? 'raw hex colour; use a semantic token (or add the module to ALLOW.rawHex with a reason)'
        : null;
    },
  },
  {
    id: 'gradient-text',
    exts: ['.ts', '.tsx', '.css'],
    test(line) {
      return /bg-clip-text|-webkit-background-clip\s*:\s*text|background-clip\s*:\s*text/.test(line)
        ? 'gradient/clipped text is banned; keep copy in a solid foreground token'
        : null;
    },
  },
  {
    id: 'duration-cap',
    exts: ['.ts', '.tsx'],
    test(line) {
      for (const m of line.matchAll(/\bduration-(\d+)\b/g)) {
        if (Number(m[1]) > 400) return `duration-${m[1]} exceeds the 400ms UI motion cap`;
      }
      for (const m of line.matchAll(/\bduration-\[(\d+)ms\]/g)) {
        if (Number(m[1]) > 400) return `duration-[${m[1]}ms] exceeds the 400ms UI motion cap`;
      }
      return null;
    },
  },
  {
    id: 'hover-movement',
    exts: ['.tsx'],
    test(line) {
      if (line.includes('media(hover:hover)')) return null;
      // motion-reduce:hover:scale-100 is a reset for reduced-motion users, not a hover effect.
      const stripped = line.replace(/motion-reduce:[^\s"'`]+/g, '');
      const match = stripped.match(
        /(?:^|[\s"'`])((?:group-hover(?:\/[a-z-]+)?|hover):-?(?:translate|scale|rotate)[^\s"'`]*)/,
      );
      return match
        ? `${match[1]} needs a [@media(hover:hover)_and_(pointer:fine)] guard`
        : null;
    },
  },
  {
    id: 'motion-component',
    exts: ['.tsx'],
    test(line) {
      if (/\bmotion\.[a-z]/.test(line)) {
        return 'use m.* under the root LazyMotion, not motion.*';
      }
      if (/import\s*\{[^}]*\bmotion\b[^}]*\}\s*from\s*['"]motion\/react['"]/.test(line)) {
        return 'import m instead of motion from motion/react';
      }
      return null;
    },
  },
  {
    id: 'token-storage',
    exts: ['.ts', '.tsx'],
    test(line, rel) {
      if (ALLOW.storage.has(rel)) return null;
      return /\b(?:localStorage|sessionStorage)\s*\./.test(line)
        ? 'browser storage is disallowed for tokens; prefer cookies or server state (or justify in ALLOW.storage)'
        : null;
    },
  },
  {
    id: 'currency-format',
    exts: ['.ts', '.tsx'],
    test(line, rel) {
      if (ALLOW.currency.has(rel)) return null;
      return /style:\s*['"]currency['"]/.test(line)
        ? 'format money through formatMoney (PAY-04), not Intl.NumberFormat directly'
        : null;
    },
  },
];

function walk(dir) {
  const files = [];
  for (const entry of readdirSync(dir)) {
    if (entry === '__tests__' || entry === 'node_modules') continue;
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      files.push(...walk(full));
    } else if (
      /\.(ts|tsx|css)$/.test(entry) &&
      !/\.test\./.test(entry) &&
      !/\.d\.ts$/.test(entry)
    ) {
      files.push(full);
    }
  }
  return files;
}

const violations = [];

for (const file of walk(SRC)) {
  const rel = relative(ROOT, file).split(sep).join('/');
  const ext = file.slice(file.lastIndexOf('.'));
  const lines = readFileSync(file, 'utf8').split(/\r?\n/);

  for (const rule of RULES) {
    if (!rule.exts.includes(ext)) continue;
    lines.forEach((rawLine, index) => {
      const line = rawLine.trim();
      if (!line || line.startsWith('//') || line.startsWith('*') || line.startsWith('/*')) return;
      const message = rule.test(line, rel, ext);
      if (message) violations.push({ file: rel, line: index + 1, rule: rule.id, message });
    });
  }
}

if (violations.length === 0) {
  console.log('design-lint: clean');
  process.exit(0);
}

for (const v of violations) {
  console.error(`${v.file}:${v.line}  ${v.rule}  ${v.message}`);
}
console.error(`\ndesign-lint: ${violations.length} violation(s)`);
process.exit(1);
