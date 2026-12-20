import {
  ALLOWED_BLOG_TAGS,
  extractPlainTextExcerpt,
  sanitizeBlogBody,
} from '../../src/modules/blog/blog-content';

describe('blog content sanitization (BLG-01)', () => {
  it('keeps every allowed TipTap tag', () => {
    expect(ALLOWED_BLOG_TAGS).toEqual([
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
    ]);

    const rich = [
      '<h1>Title</h1>',
      '<h2>Subtitle</h2>',
      '<h3>Section</h3>',
      '<h4>Note</h4>',
      '<p>Intro <strong>bold</strong> <b>bold2</b> <em>em</em> <i>italic</i> <code>inline()</code></p>',
      '<ul><li>One</li><li>Two</li></ul>',
      '<ol><li>First</li></ol>',
      '<blockquote>Quote</blockquote>',
      '<pre><code>const x = 1;</code></pre>',
      '<hr>',
      '<p>Line<br>break</p>',
      '<p><a href="https://example.com" title="Guide" target="_blank">Guide</a></p>',
    ].join('');

    const clean = sanitizeBlogBody(rich);

    for (const tag of [
      '<h1>',
      '<h2>',
      '<h3>',
      '<h4>',
      '<p>',
      '<strong>',
      '<b>',
      '<em>',
      '<i>',
      '<ul>',
      '<ol>',
      '<li>',
      '<blockquote>',
      '<pre>',
      '<code>',
    ]) {
      expect(clean).toContain(tag);
    }
    expect(clean).toMatch(/<br\s*\/?>/);
    expect(clean).toMatch(/<hr\s*\/?>/);
    expect(clean).toContain(
      '<a href="https://example.com" title="Guide" target="_blank" rel="noopener noreferrer">Guide</a>',
    );
  });

  it('strips XSS vectors and dangerous attributes', () => {
    expect(sanitizeBlogBody('<script>alert(1)</script>')).toBe('');
    expect(sanitizeBlogBody('<img src=x onerror=alert(1)>')).toBe('');
    expect(sanitizeBlogBody('<iframe src="https://evil.test"></iframe>')).toBe('');
    expect(sanitizeBlogBody('<svg onload=alert(1)></svg>')).toBe('');

    const jsLink = sanitizeBlogBody('<a href="javascript:alert(1)">click</a>');
    expect(jsLink).not.toContain('javascript:');
    expect(jsLink).toBe('<a rel="noopener noreferrer">click</a>');

    const selfTarget = sanitizeBlogBody(
      '<a href="https://example.com" onclick="evil()" target="_self">safe</a>',
    );
    expect(selfTarget).toBe('<a href="https://example.com" rel="noopener noreferrer">safe</a>');
    expect(selfTarget).not.toContain('onclick');
    expect(selfTarget).not.toContain('target');

    expect(sanitizeBlogBody('<a href="//evil.test">bad</a>')).toBe(
      '<a rel="noopener noreferrer">bad</a>',
    );
  });

  it('leaves plain-text posts untouched', () => {
    expect(sanitizeBlogBody("Tom & Jerry's café")).toBe("Tom & Jerry's café");
    expect(sanitizeBlogBody('  "Quoted" & plain  ')).toBe('"Quoted" & plain');
  });
});

describe('blog excerpt extraction (BLG-02)', () => {
  it('spaces block boundaries while stripping tags', () => {
    expect(extractPlainTextExcerpt('<h2>Title</h2><p>Hello</p>')).toBe('Title Hello');
    expect(extractPlainTextExcerpt('<p>First</p><p>Second</p>')).toBe('First Second');
    expect(extractPlainTextExcerpt('<p>One<br>Two</p><hr><p>Three</p>')).toBe('One Two Three');
    expect(extractPlainTextExcerpt('<ul><li>Alpha</li><li>Beta</li></ul>')).toBe('Alpha Beta');
    expect(extractPlainTextExcerpt('<blockquote>Quoted</blockquote><p>After</p>')).toBe(
      'Quoted After',
    );
  });

  it('decodes entities once and collapses whitespace', () => {
    expect(
      extractPlainTextExcerpt(
        '<p>Tom &amp; Jerry &lt;3 &quot;quoted&quot; &#39;apos&#39; &#x27;hex&#x27;&nbsp;end</p>',
      ),
    ).toBe('Tom & Jerry <3 "quoted" \'apos\' \'hex\' end');
    expect(extractPlainTextExcerpt('<p>  Lots \n\n of\tspace  </p>')).toBe('Lots of space');
    expect(extractPlainTextExcerpt('<p>&amp;lt; stays escaped once</p>')).toBe(
      '&lt; stays escaped once',
    );
  });

  it('truncates to maxLength', () => {
    expect(extractPlainTextExcerpt(`<p>${'x'.repeat(500)}</p>`, 20)).toBe('x'.repeat(20));
    expect(extractPlainTextExcerpt('<p>Hello world</p>', 5)).toBe('Hello');
    expect(extractPlainTextExcerpt('<h2>Title</h2><p>Hello</p>')).toBe('Title Hello');
    expect(extractPlainTextExcerpt('<script>alert(1)</script>', 1)).toBe('');
  });
});
