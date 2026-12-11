/**
 * Strict allowlist HTML sanitizer for rich product descriptions and legal pages.
 * Blocks all scripts, inline event handlers, dangerous protocols, and unsafe elements
 * without requiring heavy third-party dependencies.
 */

const ALLOWED_TAGS = new Set([
  'p',
  'br',
  'strong',
  'b',
  'em',
  'i',
  'u',
  's',
  'h2',
  'h3',
  'h4',
  'ul',
  'ol',
  'li',
  'a',
  'blockquote',
  'hr',
  'span',
  'div',
]);

const ALLOWED_ALIGN_VALUES = new Set(['left', 'center', 'right', 'justify']);

export function isSafeUrl(raw: string): boolean {
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return false;
  if (trimmed.startsWith('#') || trimmed.startsWith('/')) return true;
  return (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('mailto:') ||
    trimmed.startsWith('tel:')
  );
}

export const isSafeHref = isSafeUrl;

function escapeText(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function stripHtmlToPlainText(html: string): string {
  if (!html) return '';
  if (typeof window !== 'undefined' && typeof DOMParser !== 'undefined') {
    try {
      const parser = new DOMParser();
      const doc = parser.parseFromString(html, 'text/html');
      return (doc.body.textContent || '').replace(/\s+/g, ' ').trim();
    } catch {
      // fall through
    }
  }
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

export function sanitizeRichHtml(rawHtml: string): string {
  if (!rawHtml || typeof rawHtml !== 'string') return '';

  // If plain text without any HTML tag, preserve line breaks cleanly
  if (!/<[a-z][\s\S]*>/i.test(rawHtml)) {
    return rawHtml
      .split(/\n{2,}/)
      .map((para) => `<p>${escapeText(para).replace(/\n/g, '<br />')}</p>`)
      .join('');
  }

  if (typeof window === 'undefined' || typeof DOMParser === 'undefined') {
    // Server-side regex fallback: strip dangerous tags and attributes
    return rawHtml
      .replace(/<(script|style|iframe|object|embed|form|input|svg|math)[\s\S]*?<\/\1>/gi, '')
      .replace(/<(script|style|iframe|object|embed|input|link|meta)[^>]*\/?>/gi, '')
      .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
      .replace(/javascript:/gi, '');
  }

  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(rawHtml, 'text/html');

    const sanitizeNode = (node: Node): string => {
      if (node.nodeType === Node.TEXT_NODE) {
        return escapeText(node.textContent || '');
      }
      if (node.nodeType !== Node.ELEMENT_NODE) {
        return '';
      }
      const el = node as HTMLElement;
      const tag = el.tagName.toLowerCase();

      // Completely drop dangerous subtrees
      if (
        tag === 'script' ||
        tag === 'style' ||
        tag === 'iframe' ||
        tag === 'object' ||
        tag === 'embed' ||
        tag === 'svg' ||
        tag === 'math' ||
        tag === 'form' ||
        tag === 'textarea' ||
        tag === 'input' ||
        tag === 'button'
      ) {
        return '';
      }

      const inner = Array.from(el.childNodes).map(sanitizeNode).join('');

      if (!ALLOWED_TAGS.has(tag)) {
        return inner;
      }

      if (tag === 'br' || tag === 'hr') {
        return `<${tag} />`;
      }

      const attrs: string[] = [];

      if (tag === 'a') {
        const href = el.getAttribute('href') || '';
        if (isSafeUrl(href)) {
          attrs.push(`href="${escapeText(href.trim())}"`);
          if (href.trim().startsWith('http://') || href.trim().startsWith('https://')) {
            attrs.push('target="_blank"');
            attrs.push('rel="noopener noreferrer"');
          }
        }
      }

      // Preserve safe text-align only
      const alignStyle = el.style?.textAlign?.toLowerCase();
      const alignAttr = (el.getAttribute('align') || '').toLowerCase();
      const chosenAlign = ALLOWED_ALIGN_VALUES.has(alignStyle)
        ? alignStyle
        : ALLOWED_ALIGN_VALUES.has(alignAttr)
        ? alignAttr
        : '';
      if (chosenAlign && ['p', 'div', 'h2', 'h3', 'h4', 'li'].includes(tag)) {
        attrs.push(`style="text-align:${chosenAlign}"`);
      }

      const attrStr = attrs.length > 0 ? ` ${attrs.join(' ')}` : '';
      return `<${tag}${attrStr}>${inner}</${tag}>`;
    };

    return Array.from(doc.body.childNodes).map(sanitizeNode).join('');
  } catch {
    return escapeText(rawHtml);
  }
}

export function extractPlainTextFromHtml(html: string): string {
  return stripHtmlToPlainText(html);
}

export function extractHeadingsFromHtml(html: string): { h2: string[]; h3: string[]; listCount: number } {
  if (!html) return { h2: [], h3: [], listCount: 0 };
  const h2Matches = html.match(/<h2[^>]*>([\s\S]*?)<\/h2>/gi) || [];
  const h3Matches = html.match(/<h3[^>]*>([\s\S]*?)<\/h3>/gi) || [];
  const ulMatches = html.match(/<ul[^>]*>/gi) || [];
  const olMatches = html.match(/<ol[^>]*>/gi) || [];

  const h2 = h2Matches.map((m) => stripHtmlToPlainText(m.replace(/<\/?h2[^>]*>/gi, '')));
  const h3 = h3Matches.map((m) => stripHtmlToPlainText(m.replace(/<\/?h3[^>]*>/gi, '')));
  const listCount = ulMatches.length + olMatches.length;

  return { h2, h3, listCount };
}

