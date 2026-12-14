/**
 * One dependency-free PDF writer — `docs/design/modules.md` 7.
 *
 * FLT-23 needs an e-ticket and ITN-28 needs an itinerary PDF, and the plan allows
 * exactly one renderer for both. This file is that renderer: a text layout engine
 * over the two base-14 fonts every reader ships (Helvetica and Helvetica-Bold),
 * with no third-party library, so it can be unit-tested without a build step and
 * nothing has to be installed before Gate A.
 *
 * Limits, stated rather than discovered later:
 *
 * - Text only. No images, no embedded fonts; an embedded font is what M2 would
 *   need for scripts outside WinAnsi.
 * - Characters outside WinAnsi (Latin-1 plus a few symbols) are replaced with
 *   "?", because a base-14 font with no embedded glyphs cannot draw them.
 * - Wrapping estimates character width from the font size rather than reading
 *   glyph metrics, which is enough for a two-column e-ticket and is the one thing
 *   a real typesetter would do differently.
 */

export const PDF_PAGE = {
  width: 595.28,
  height: 841.89,
  margin: 56,
} as const;

export interface PdfTextStyle {
  size?: number;
  bold?: boolean;
  indent?: number;
}

const DEFAULT_SIZE = 11;
const LINE_HEIGHT_FACTOR = 1.35;
const FONT_REGULAR = 'F1';
const FONT_BOLD = 'F2';

export class PdfWriter {
  private readonly pages: string[][] = [[]];
  private cursorY = PDF_PAGE.height - PDF_PAGE.margin;

  /** Wrapped body text. */
  text(value: string, style: PdfTextStyle = {}): this {
    const size = style.size ?? DEFAULT_SIZE;
    const indent = style.indent ?? 0;
    for (const line of this.wrap(value, size, indent)) {
      this.writeLine(line, size, style.bold ?? false, indent);
    }
    return this;
  }

  /** A section title, with the gap before and after that makes it read as one. */
  heading(value: string): this {
    this.spacer(6);
    for (const line of this.wrap(value, 15, 0)) {
      this.writeLine(line, 15, true, 0);
    }
    this.spacer(2);
    return this;
  }

  /** A horizontal rule across the text column. */
  rule(): this {
    this.ensureRoom(6);
    this.cursorY -= 4;
    this.emit(`0.7 w 0.55 G ${this.left()} ${this.cursorY.toFixed(2)} m ${this.right()} ${this.cursorY.toFixed(2)} l S`);
    this.cursorY -= 6;
    return this;
  }

  spacer(height = 8): this {
    this.cursorY -= height;
    return this;
  }

  pageBreak(): this {
    this.pages.push([]);
    this.cursorY = PDF_PAGE.height - PDF_PAGE.margin;
    return this;
  }

  /** The finished document. */
  toBuffer(): Buffer {
    const contents = this.pages.map((page) => page.join('\n'));

    // Object ids: 1 catalog, 2 page tree, 3 regular font, 4 bold font, then a
    // page object and its content stream per page.
    const objects: string[] = [];
    const pageIds: number[] = [];

    for (let index = 0; index < contents.length; index += 1) {
      const pageId = 5 + index * 2;
      const contentId = pageId + 1;
      pageIds.push(pageId);
      const stream = contents[index];
      objects.push(
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PDF_PAGE.width.toFixed(2)} ${PDF_PAGE.height.toFixed(2)}] ` +
          `/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentId} 0 R >>`,
      );
      objects.push(
        `<< /Length ${Buffer.byteLength(stream, 'latin1')} >>\nstream\n${stream}\nendstream`,
      );
    }

    const document = [
      `<< /Type /Catalog /Pages 2 0 R >>`,
      `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`,
      `<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>`,
      `<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>`,
      ...objects,
    ];

    let body = '%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n';
    const offsets: number[] = [];
    document.forEach((object, index) => {
      offsets.push(Buffer.byteLength(body, 'latin1'));
      body += `${index + 1} 0 obj\n${object}\nendobj\n`;
    });

    const xrefOffset = Buffer.byteLength(body, 'latin1');
    let xref = `xref\n0 ${document.length + 1}\n0000000000 65535 f \n`;
    for (const offset of offsets) {
      xref += `${offset.toString().padStart(10, '0')} 00000 n \n`;
    }
    const trailer =
      `trailer\n<< /Size ${document.length + 1} /Root 1 0 R >>\n` +
      `startxref\n${xrefOffset}\n%%EOF\n`;

    return Buffer.from(body + xref + trailer, 'latin1');
  }

  private writeLine(value: string, size: number, bold: boolean, indent: number): this {
    const leading = size * LINE_HEIGHT_FACTOR;
    this.ensureRoom(leading);
    this.cursorY -= leading;
    const x = (this.left() + indent).toFixed(2);
    const font = bold ? FONT_BOLD : FONT_REGULAR;
    this.emit(
      `BT /${font} ${size} Tf 1 0 0 1 ${x} ${this.cursorY.toFixed(2)} Tm (${escapeText(value)}) Tj ET`,
    );
    return this;
  }

  private ensureRoom(leading: number): void {
    if (this.cursorY - leading < PDF_PAGE.margin) {
      this.pageBreak();
    }
  }

  private emit(command: string): void {
    this.pages[this.pages.length - 1].push(command);
  }

  private left(): number {
    return PDF_PAGE.margin;
  }

  private right(): number {
    return PDF_PAGE.width - PDF_PAGE.margin;
  }

  private wrap(value: string, size: number, indent: number): string[] {
    const usable = this.right() - this.left() - indent;
    const maxChars = Math.max(1, Math.floor(usable / (size * 0.5)));
    const lines: string[] = [];
    let current = '';

    for (const word of value.split(/\s+/).filter((part) => part.length > 0)) {
      let remainder = word;
      while (remainder.length > maxChars) {
        if (current) {
          lines.push(current);
          current = '';
        }
        lines.push(remainder.slice(0, maxChars));
        remainder = remainder.slice(maxChars);
      }
      const candidate = current ? `${current} ${remainder}` : remainder;
      if (candidate.length <= maxChars) {
        current = candidate;
      } else {
        lines.push(current);
        current = remainder;
      }
    }

    if (current) {
      lines.push(current);
    }
    return lines.length > 0 ? lines : [''];
  }
}

/**
 * A PDF literal string: parentheses and backslashes escaped, and every character
 * outside WinAnsi replaced, so the byte stream cannot be broken by user data.
 */
export function escapeText(value: string): string {
  let result = '';
  for (const character of value) {
    const code = character.codePointAt(0) ?? 0;
    if (code > 0xff) {
      result += '?';
      continue;
    }
    if (character === '\\' || character === '(' || character === ')') {
      result += `\\${character}`;
      continue;
    }
    if (code === 0x0a || code === 0x0d) {
      continue;
    }
    result += character;
  }
  return result;
}
