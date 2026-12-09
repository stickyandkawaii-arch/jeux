import React, { useMemo } from 'react';
import { sanitizeRichHtml } from '../../utils/htmlSanitizer';

interface ShopRichTextViewerProps {
  html: string;
  className?: string;
}

/**
 * Safely renders sanitized product rich text HTML on public product pages (§2, §5).
 */
export const ShopRichTextViewer: React.FC<ShopRichTextViewerProps> = ({ html, className = '' }) => {
  const safeHtml = useMemo(() => sanitizeRichHtml(html), [html]);

  return (
    <div
      className={`text-sm sm:text-base text-[#3D352E] leading-relaxed space-y-2.5 [&_h2]:font-editorial [&_h2]:text-lg sm:[&_h2]:text-xl [&_h2]:font-bold [&_h2]:text-[#1E1B18] [&_h2]:pt-2 [&_h3]:font-editorial [&_h3]:text-base sm:[&_h3]:text-lg [&_h3]:font-bold [&_h3]:text-[#6E3B63] [&_h3]:pt-1 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-1 [&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:space-y-1 [&_a]:text-[#C83E4D] [&_a]:underline [&_a]:font-semibold [&_strong]:font-bold [&_strong]:text-[#1E1B18] [&_p]:leading-relaxed ${className}`}
      dangerouslySetInnerHTML={{ __html: safeHtml }}
    />
  );
};
