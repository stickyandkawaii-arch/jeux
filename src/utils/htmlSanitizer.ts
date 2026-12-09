/**
 * Strict XSS-safe HTML sanitizer & plain-text extractor for shop product rich descriptions.
 * Uses browser DOMParser when available and regex allowlist fallback for non-DOM environments.
 */

const ALLOWED_TAGS = new Set([
  'P',
  'BR',
  'STRONG',
  'B',
  'EM',
  'I',
  'U',
  'H2',
  'H3',
  'H4',
  'UL',
  'OL',
  'LI',
  'A',
  'SPAN',
  'DIV',
  'BLOCKQUOTE',
]);

const ALLOWED_ALIGN = new Set(['left', 'center', 'right', 'justify']);

export function isSafeHref(rawHref: string): boolean {
  const clean = String(rawHref || '').trim();
  if (!clean) return false;
  if (clean.startsWith('/') || clean.startsWith('#')) return true;
  try {
    const u = new URL(clean);
    return u.protocol === 'https:' || u.protocol === 'http:' || u.protocol === 'mailto:';
  } catch {
    return false;
  }
}

export function sanitizeRichHtml(rawInput: string): string {
  const input = String(rawInput || '').trim();
  if (!input) return '';

  // Plain-text auto-upgrade if no HTML tags detected
  const hasTags = /<[a-zA-Z][\s\S]*?>/.test(input);
  const normalizedInput = hasTags
    ? input
    : input
        .split(/\n{2,}/)
        .map((para) => `<p>${escapeHtmlEntities(para).replace(/\n/g, '<br/>')}</p>`)
        .join('');

  if (typeof window === 'undefined' || typeof DOMParser === 'undefined') {
    return normalizedInput
      .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
      .replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, '')
      .replace(/<iframe[\s\S]*?>[\s\S]*?<\/iframe>/gi, '')
      .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
      .replace(/javascript:/gi, '');
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(normalizedInput, 'text/html');

  const cleanNode = (node: Node): Node | null => {
    if (node.nodeType === Node.TEXT_NODE) {
      return doc.createTextNode(node.textContent || '');
    }
    if (node.nodeType !== Node.ELEMENT_NODE) {
      return null;
    }

    const el = node as HTMLElement;
    const tag = el.tagName.toUpperCase();

    // Strip dangerous blocks completely
    if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'IFRAME' || tag === 'OBJECT' || tag === 'EMBED' || tag === 'FORM') {
      return null;
    }

    if (!ALLOWED_TAGS.has(tag)) {
      const frag = doc.createDocumentFragment();
      Array.from(el.childNodes).forEach((child) => {
        const cleaned = cleanNode(child);
        if (cleaned) frag.appendChild(cleaned);
      });
      return frag;
    }

    const outTag = tag === 'DIV' ? 'P' : tag;
    const outEl = doc.createElement(outTag.toLowerCase());

    // Preserve safe text-align style only
    const textAlign = (el.style?.textAlign || '').toLowerCase();
    if (textAlign && ALLOWED_ALIGN.has(textAlign)) {
      outEl.style.textAlign = textAlign;
    }

    // Preserve safe attributes on links
    if (outTag === 'A') {
      const href = el.getAttribute('href') || '';
      if (isSafeHref(href)) {
        outEl.setAttribute('href', href.trim());
        outEl.setAttribute('target', '_blank');
        outEl.setAttribute('rel', 'noopener noreferrer nofollow');
      }
    }

    Array.from(el.childNodes).forEach((child) => {
      const cleaned = cleanNode(child);
      if (cleaned) outEl.appendChild(cleaned);
    });

    return outEl;
  };

  const container = doc.createElement('div');
  Array.from(doc.body.childNodes).forEach((child) => {
    const cleaned = cleanNode(child);
    if (cleaned) container.appendChild(cleaned);
  });

  return container.innerHTML.trim();
}

export function escapeHtmlEntities(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function extractPlainTextFromHtml(htmlOrText: string): string {
  const raw = String(htmlOrText || '');
  if (!raw) return '';
  if (typeof window !== 'undefined' && typeof DOMParser !== 'undefined') {
    const doc = new DOMParser().parseFromString(raw, 'text/html');
    return (doc.body.textContent || '').replace(/\s+/g, ' ').trim();
  }
  return raw
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function extractHeadingsFromHtml(html: string): { h2: string[]; h3: string[]; listCount: number; linkCount: number; paragraphCount: number } {
  const raw = String(html || '');
  if (!raw) return { h2: [], h3: [], listCount: 0, linkCount: 0, paragraphCount: 0 };
  if (typeof window !== 'undefined' && typeof DOMParser !== 'undefined') {
    const doc = new DOMParser().parseFromString(raw, 'text/html');
    const h2 = Array.from(doc.querySelectorAll('h2')).map((n) => (n.textContent || '').trim()).filter(Boolean);
    const h3 = Array.from(doc.querySelectorAll('h3, h4')).map((n) => (n.textContent || '').trim()).filter(Boolean);
    const listCount = doc.querySelectorAll('ul, ol').length;
    const linkCount = doc.querySelectorAll('a[href]').length;
    const paragraphCount = doc.querySelectorAll('p').length || (doc.body.textContent?.trim() ? 1 : 0);
    return { h2, h3, listCount, linkCount, paragraphCount };
  }
  return { h2: [], h3: [], listCount: 0, linkCount: 0, paragraphCount: 1 };
}
