import React from 'react';

interface RichTextRendererProps {
  content?: string;
  className?: string;
  paragraphClassName?: string;
}

export function parseInlineRichText(text: string): React.ReactNode[] {
  if (!text) return [];

  // Match:
  // 1. <u>...</u> or __...__ (underline)
  // 2. **...** or <b>...</b> or <strong>...</strong> (bold)
  // 3. *...* or <em>...</em> or <i>...</i> (italic)
  // 4. \n (line break)
  const regex = /(<u>[\s\S]*?<\/u>|__[\s\S]*?__|(?:\*\*[\s\S]*?\*\*|<b>[\s\S]*?<\/b>|<strong>[\s\S]*?<\/strong>)|(?:\*[^*\n]+?\*|<em>[\s\S]*?<\/em>|<i>[\s\S]*?<\/i>)|\n)/gi;

  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];

    if (token === '\n') {
      nodes.push(<br key={`br-${key++}`} />);
    } else if (
      (token.startsWith('<u>') && token.endsWith('</u>')) ||
      (token.startsWith('__') && token.endsWith('__'))
    ) {
      const inner = token.startsWith('<u>')
        ? token.slice(3, -4)
        : token.slice(2, -2);
      nodes.push(
        <u key={`u-${key++}`} className="underline decoration-[#C83E4D]/70 underline-offset-3">
          {parseInlineRichText(inner)}
        </u>
      );
    } else if (
      (token.startsWith('**') && token.endsWith('**')) ||
      (token.startsWith('<b>') && token.endsWith('</b>')) ||
      (token.startsWith('<strong>') && token.endsWith('</strong>'))
    ) {
      const inner = token.startsWith('**')
        ? token.slice(2, -2)
        : token.startsWith('<b>')
        ? token.slice(3, -4)
        : token.slice(8, -9);
      nodes.push(
        <strong key={`b-${key++}`} className="font-bold text-[#1E1B18]">
          {parseInlineRichText(inner)}
        </strong>
      );
    } else if (
      (token.startsWith('*') && token.endsWith('*')) ||
      (token.startsWith('<em>') && token.endsWith('</em>')) ||
      (token.startsWith('<i>') && token.endsWith('</i>'))
    ) {
      const inner = token.startsWith('*')
        ? token.slice(1, -1)
        : token.startsWith('<em>')
        ? token.slice(4, -5)
        : token.slice(3, -4);
      nodes.push(
        <em key={`i-${key++}`} className="italic">
          {parseInlineRichText(inner)}
        </em>
      );
    } else {
      nodes.push(token);
    }

    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

export const RichTextRenderer: React.FC<RichTextRendererProps> = ({
  content = '',
  className = '',
  paragraphClassName = 'text-xs sm:text-sm lg:text-base text-[#5C534A] leading-relaxed',
}) => {
  if (!content || !content.trim()) return null;

  // Split content into blocks by double newlines (\n\s*\n)
  const rawBlocks = content.split(/\r?\n\s*\r?\n/);

  return (
    <div className={`space-y-3 w-full ${className}`}>
      {rawBlocks.map((block, blockIdx) => {
        const lines = block.split(/\r?\n/);
        const firstLine = lines[0]?.trim() || '';

        // Check if block is a bullet list (lines start with - or * or •)
        const isBulletList = lines.every(
          (l) => !l.trim() || /^[-*•]\s+/.test(l.trim())
        );
        if (isBulletList && lines.some((l) => /^[-*•]\s+/.test(l.trim()))) {
          return (
            <ul
              key={`ul-${blockIdx}`}
              className="list-disc pl-5 space-y-1.5 text-xs sm:text-sm lg:text-base text-[#5C534A] marker:text-[#C83E4D]"
            >
              {lines
                .filter((l) => l.trim())
                .map((l, liIdx) => {
                  const cleaned = l.trim().replace(/^[-*•]\s+/, '');
                  return (
                    <li key={`li-${liIdx}`} className="leading-relaxed">
                      {parseInlineRichText(cleaned)}
                    </li>
                  );
                })}
            </ul>
          );
        }

        // Check if block is a numbered list (lines start with 1. 2. 3. etc.)
        const isNumberedList = lines.every(
          (l) => !l.trim() || /^\d+[\.\)]\s+/.test(l.trim())
        );
        if (isNumberedList && lines.some((l) => /^\d+[\.\)]\s+/.test(l.trim()))) {
          return (
            <ol
              key={`ol-${blockIdx}`}
              className="list-decimal pl-5 space-y-1.5 text-xs sm:text-sm lg:text-base text-[#5C534A] marker:text-[#21463A] font-medium"
            >
              {lines
                .filter((l) => l.trim())
                .map((l, liIdx) => {
                  const cleaned = l.trim().replace(/^\d+[\.\)]\s+/, '');
                  return (
                    <li key={`oli-${liIdx}`} className="leading-relaxed font-normal">
                      {parseInlineRichText(cleaned)}
                    </li>
                  );
                })}
            </ol>
          );
        }

        // Check if block is a sub-heading (### or ##)
        if (firstLine.startsWith('### ')) {
          return (
            <h4
              key={`h3-${blockIdx}`}
              className="font-editorial text-base sm:text-lg font-bold text-[#B82E3D] pt-1"
            >
              {parseInlineRichText(firstLine.slice(4))}
            </h4>
          );
        }
        if (firstLine.startsWith('## ')) {
          return (
            <h3
              key={`h2-${blockIdx}`}
              className="font-editorial text-lg sm:text-xl font-bold text-[#1E1B18] pt-1.5"
            >
              {parseInlineRichText(firstLine.slice(3))}
            </h3>
          );
        }

        // Regular paragraph
        return (
          <p key={`p-${blockIdx}`} className={paragraphClassName}>
            {parseInlineRichText(block)}
          </p>
        );
      })}
    </div>
  );
};
