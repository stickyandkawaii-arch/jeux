import React, { useRef, useState } from 'react';
import {
  Bold,
  Italic,
  Underline as UnderlineIcon,
  List,
  ListOrdered,
  Pilcrow,
  CornerDownLeft,
  Eye,
  PenTool,
  HelpCircle,
  Link2,
  Heading3,
  Quote,
  Check,
  X,
} from 'lucide-react';
import { RichTextRenderer } from './RichTextRenderer';

interface RichTextEditorProps {
  value: string;
  onChange: (value: string) => void;
  label?: string;
  placeholder?: string;
  rows?: number;
  maxLength?: number;
  className?: string;
}

export const RichTextEditor: React.FC<RichTextEditorProps> = ({
  value,
  onChange,
  label,
  placeholder = 'Rédige ton texte ici...',
  rows = 5,
  maxLength,
  className = '',
}) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [activeTab, setActiveTab] = useState<'edit' | 'preview'>('edit');
  const [showHelp, setShowHelp] = useState(false);

  // Inline link insertion bar state (no browser prompt)
  const [linkBarOpen, setLinkBarOpen] = useState(false);
  const [linkLabel, setLinkLabel] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [linkSelection, setLinkSelection] = useState<{ start: number; end: number } | null>(null);

  // Helper to wrap or insert text around current cursor/selection
  const wrapSelection = (before: string, after: string = '', defaultText = 'texte') => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const currentVal = textarea.value;

    const selectedText = currentVal.substring(start, end);
    const replacement = selectedText ? `${before}${selectedText}${after}` : `${before}${defaultText}${after}`;

    const nextVal = currentVal.substring(0, start) + replacement + currentVal.substring(end);
    onChange(maxLength ? nextVal.slice(0, maxLength) : nextVal);

    setTimeout(() => {
      textarea.focus();
      if (selectedText) {
        textarea.setSelectionRange(start + before.length, start + before.length + selectedText.length);
      } else {
        textarea.setSelectionRange(start + before.length, start + before.length + defaultText.length);
      }
    }, 10);
  };

  // Helper to prefix lines with bullet, number, heading, or quote
  const prefixLines = (type: 'bullet' | 'number' | 'heading' | 'quote') => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const currentVal = textarea.value;

    const selectedText = currentVal.substring(start, end);
    const fallbackText =
      type === 'heading'
        ? 'Sous-titre'
        : type === 'quote'
          ? 'Note ou citation mise en avant'
          : 'Premier élément\nDeuxième élément\nTroisième élément';
    const textToProcess = selectedText || fallbackText;
    const lines = textToProcess.split('\n');

    const formattedLines = lines.map((line, idx) => {
      const cleaned = line.replace(/^([-*•]|\d+[\.\)]|#{2,3}|>)\s+/, '');
      if (type === 'bullet') return `• ${cleaned}`;
      if (type === 'number') return `${idx + 1}. ${cleaned}`;
      if (type === 'heading') return `### ${cleaned}`;
      return `> ${cleaned}`;
    });

    const prefixSeparator =
      (type === 'heading' || type === 'quote') && start > 0 && !currentVal.slice(0, start).endsWith('\n\n')
        ? '\n\n'
        : '';
    const suffixSeparator =
      (type === 'heading' || type === 'quote') && end < currentVal.length && !currentVal.slice(end).startsWith('\n\n')
        ? '\n\n'
        : '';

    const replacement = `${prefixSeparator}${formattedLines.join('\n')}${suffixSeparator}`;
    const nextVal = currentVal.substring(0, start) + replacement + currentVal.substring(end);
    onChange(maxLength ? nextVal.slice(0, maxLength) : nextVal);

    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(
        start + prefixSeparator.length,
        start + prefixSeparator.length + formattedLines.join('\n').length
      );
    }, 10);
  };

  const openLinkBar = () => {
    setActiveTab('edit');
    const textarea = textareaRef.current;
    if (textarea) {
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      const selected = textarea.value.substring(start, end).trim();
      setLinkSelection({ start, end });
      setLinkLabel(selected);
      setLinkUrl('');
    } else {
      setLinkSelection({ start: value.length, end: value.length });
      setLinkLabel('');
      setLinkUrl('');
    }
    setLinkBarOpen(true);
  };

  const confirmInsertLink = () => {
    const rawUrl = linkUrl.trim();
    if (!rawUrl) {
      setLinkBarOpen(false);
      return;
    }
    const normalizedUrl =
      /^https?:\/\//i.test(rawUrl) ||
      rawUrl.startsWith('#') ||
      rawUrl.startsWith('/') ||
      /^mailto:/i.test(rawUrl)
        ? rawUrl
        : `https://${rawUrl}`;
    const labelText = linkLabel.trim() || normalizedUrl.replace(/^https?:\/\//i, '');
    const snippet = `[${labelText}](${normalizedUrl})`;

    const start = linkSelection ? linkSelection.start : value.length;
    const end = linkSelection ? linkSelection.end : value.length;
    const nextVal = value.substring(0, start) + snippet + value.substring(end);
    onChange(maxLength ? nextVal.slice(0, maxLength) : nextVal);
    setLinkBarOpen(false);
    setLinkLabel('');
    setLinkUrl('');

    setTimeout(() => {
      const textarea = textareaRef.current;
      if (textarea) {
        textarea.focus();
        const cursorPos = start + snippet.length;
        textarea.setSelectionRange(cursorPos, cursorPos);
      }
    }, 10);
  };

  const insertParagraphBreak = () => {
    wrapSelection('\n\n', '', '');
  };

  const insertLineBreak = () => {
    wrapSelection('\n', '', '');
  };

  // Keyboard shortcuts (Ctrl+B, Ctrl+I, Ctrl+U, Ctrl+K)
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.ctrlKey || e.metaKey) {
      const k = e.key.toLowerCase();
      if (k === 'b') {
        e.preventDefault();
        wrapSelection('**', '**', 'texte en gras');
      } else if (k === 'i') {
        e.preventDefault();
        wrapSelection('*', '*', 'texte en italique');
      } else if (k === 'u') {
        e.preventDefault();
        wrapSelection('<u>', '</u>', 'texte souligné');
      } else if (k === 'k') {
        e.preventDefault();
        openLinkBar();
      }
    }
  };

  const renderModeToggle = () => (
    <div className="inline-flex items-center p-0.5 rounded-lg bg-[#EFE8DC] shrink-0">
      <button
        type="button"
        onClick={() => setActiveTab('edit')}
        className={`px-2 py-0.5 rounded-md text-[11px] font-semibold transition-colors cursor-pointer flex items-center gap-1 whitespace-nowrap ${
          activeTab === 'edit'
            ? 'bg-white text-[#1E1B18] shadow-2xs'
            : 'text-[#6E655B] hover:text-[#1E1B18]'
        }`}
      >
        <PenTool className="w-3 h-3" />
        <span>Édition</span>
      </button>
      <button
        type="button"
        onClick={() => setActiveTab('preview')}
        className={`px-2 py-0.5 rounded-md text-[11px] font-semibold transition-colors cursor-pointer flex items-center gap-1 whitespace-nowrap ${
          activeTab === 'preview'
            ? 'bg-white text-[#1E1B18] shadow-2xs'
            : 'text-[#6E655B] hover:text-[#1E1B18]'
        }`}
      >
        <Eye className="w-3 h-3" />
        <span>Aperçu</span>
      </button>
    </div>
  );

  return (
    <div className={`space-y-1.5 min-w-0 ${className}`}>
      {label && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="block text-xs font-semibold text-[#37322D]">
            {label}
          </label>
          {renderModeToggle()}
        </div>
      )}

      <div className="border border-[#D6CEC2] rounded-xl bg-white overflow-hidden shadow-2xs focus-within:border-[#21463A] focus-within:ring-1 focus-within:ring-[#21463A] transition-all">
        {/* Editor Toolbar */}
        <div className="bg-[#FAF7F2] border-b border-[#E5DDD0] px-2 py-1.5 flex flex-wrap items-center justify-between gap-1.5 select-none">
          <div className="flex flex-wrap items-center gap-0.5 sm:gap-1">
            <button
              type="button"
              onClick={() => {
                setActiveTab('edit');
                wrapSelection('**', '**', 'texte en gras');
              }}
              className="p-1.5 hover:bg-white rounded-lg text-[#1E1B18] hover:text-[#B82E3D] transition-colors cursor-pointer"
              title="Gras (Ctrl+B) : **texte**"
              aria-label="Mettre en gras"
            >
              <Bold className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('edit');
                wrapSelection('*', '*', 'texte en italique');
              }}
              className="p-1.5 hover:bg-white rounded-lg text-[#1E1B18] hover:text-[#B82E3D] transition-colors cursor-pointer"
              title="Italique (Ctrl+I) : *texte*"
              aria-label="Mettre en italique"
            >
              <Italic className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('edit');
                wrapSelection('<u>', '</u>', 'texte souligné');
              }}
              className="p-1.5 hover:bg-white rounded-lg text-[#1E1B18] hover:text-[#B82E3D] transition-colors cursor-pointer"
              title="Souligné (Ctrl+U) : <u>texte</u>"
              aria-label="Souligner le texte"
            >
              <UnderlineIcon className="w-3.5 h-3.5" />
            </button>

            <span className="w-px h-4 bg-[#D6CEC2] mx-0.5" />

            <button
              type="button"
              onClick={openLinkBar}
              className={`p-1.5 rounded-lg transition-colors cursor-pointer flex items-center gap-1 text-[11px] font-semibold ${
                linkBarOpen
                  ? 'bg-[#B82E3D] text-white'
                  : 'text-[#1E1B18] hover:bg-white hover:text-[#B82E3D]'
              }`}
              title="Insérer un lien cliquable (Ctrl+K)"
              aria-label="Insérer un lien"
            >
              <Link2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Lien</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('edit');
                prefixLines('heading');
              }}
              className="p-1.5 hover:bg-white rounded-lg text-[#1E1B18] hover:text-[#21463A] transition-colors cursor-pointer flex items-center gap-1 text-[11px] font-semibold"
              title="Sous-titre (### Sous-titre)"
              aria-label="Insérer un sous-titre"
            >
              <Heading3 className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Titre</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('edit');
                prefixLines('quote');
              }}
              className="p-1.5 hover:bg-white rounded-lg text-[#1E1B18] hover:text-[#21463A] transition-colors cursor-pointer"
              title="Encadré / citation (> texte)"
              aria-label="Insérer une citation"
            >
              <Quote className="w-3.5 h-3.5" />
            </button>

            <span className="w-px h-4 bg-[#D6CEC2] mx-0.5" />

            <button
              type="button"
              onClick={() => {
                setActiveTab('edit');
                prefixLines('bullet');
              }}
              className="p-1.5 hover:bg-white rounded-lg text-[#1E1B18] hover:text-[#21463A] transition-colors cursor-pointer flex items-center gap-1 text-[11px] font-semibold"
              title="Liste à puces (• élément)"
              aria-label="Liste à puces"
            >
              <List className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">Puces</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('edit');
                prefixLines('number');
              }}
              className="p-1.5 hover:bg-white rounded-lg text-[#1E1B18] hover:text-[#21463A] transition-colors cursor-pointer flex items-center gap-1 text-[11px] font-semibold"
              title="Liste numérotée (1. élément)"
              aria-label="Liste numérotée"
            >
              <ListOrdered className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">1. 2. 3.</span>
            </button>

            <span className="w-px h-4 bg-[#D6CEC2] mx-0.5" />

            <button
              type="button"
              onClick={() => {
                setActiveTab('edit');
                insertParagraphBreak();
              }}
              className="p-1.5 hover:bg-white rounded-lg text-[#1E1B18] hover:text-[#B82E3D] transition-colors cursor-pointer"
              title="Nouveau paragraphe (saut double)"
              aria-label="Nouveau paragraphe"
            >
              <Pilcrow className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('edit');
                insertLineBreak();
              }}
              className="p-1.5 hover:bg-white rounded-lg text-[#1E1B18] hover:text-[#B82E3D] transition-colors cursor-pointer"
              title="Saut de ligne simple"
              aria-label="Saut de ligne simple"
            >
              <CornerDownLeft className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-1.5 ml-auto">
            {!label && renderModeToggle()}
            <button
              type="button"
              onClick={() => setShowHelp((h) => !h)}
              className="p-1 text-[#8C827A] hover:text-[#1E1B18] transition-colors cursor-pointer"
              title="Aide sur les raccourcis et mise en page"
              aria-label="Aide mise en page"
            >
              <HelpCircle className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Inline Link Insertion Bar */}
        {linkBarOpen && (
          <div className="bg-[#FFFDF9] border-b border-[#E5DDD0] px-3 py-2.5 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <input
              type="text"
              value={linkLabel}
              onChange={(e) => setLinkLabel(e.target.value)}
              placeholder="Texte cliquable (ex : Découvrir la collection)"
              className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-[#D6CEC2] bg-white text-xs text-[#1E1B18] focus:border-[#21463A] focus:outline-none"
            />
            <input
              type="url"
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  confirmInsertLink();
                } else if (e.key === 'Escape') {
                  setLinkBarOpen(false);
                }
              }}
              placeholder="https://..."
              autoFocus
              className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-[#D6CEC2] bg-white text-xs text-[#1E1B18] focus:border-[#21463A] focus:outline-none"
            />
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={confirmInsertLink}
                className="px-2.5 py-1.5 rounded-lg bg-[#21463A] hover:bg-[#18352C] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Insérer</span>
              </button>
              <button
                type="button"
                onClick={() => setLinkBarOpen(false)}
                className="p-1.5 rounded-lg border border-[#D6CEC2] bg-white hover:bg-[#FAF7F2] text-[#6E655B] cursor-pointer"
                aria-label="Annuler l’insertion du lien"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Quick Format Help Banner */}
        {showHelp && (
          <div className="bg-[#FFFDF9] border-b border-[#E5DDD0] px-3 py-2 text-[11px] text-[#5C534A] leading-relaxed space-y-1">
            <p>
              <strong className="text-[#1E1B18]">Astuces de mise en page :</strong>
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-0.5">
              <div>
                • <code className="bg-stone-100 px-1 py-0.5 rounded text-[#B82E3D]">**gras**</code> ou Ctrl+B : gras
              </div>
              <div>
                • <code className="bg-stone-100 px-1 py-0.5 rounded text-[#B82E3D]">&lt;u&gt;souligné&lt;/u&gt;</code> ou Ctrl+U : souligné
              </div>
              <div>
                • <code className="bg-stone-100 px-1 py-0.5 rounded text-[#21463A]">*italique*</code> ou Ctrl+I : italique
              </div>
              <div>
                • <code className="bg-stone-100 px-1 py-0.5 rounded text-[#21463A]">[texte](https://...)</code> ou Ctrl+K : lien
              </div>
              <div>
                • <code className="bg-stone-100 px-1 py-0.5 rounded text-[#21463A]">### Titre</code> / <code className="bg-stone-100 px-1 py-0.5 rounded text-[#21463A]">&gt; Note</code> : sous-titre &amp; citation
              </div>
              <div>
                • <code className="bg-stone-100 px-1 py-0.5 rounded text-[#21463A]">• Item</code> / <code className="bg-stone-100 px-1 py-0.5 rounded text-[#21463A]">1. Item</code> : listes
              </div>
            </div>
          </div>
        )}

        {/* Text Area or Live Preview */}
        {activeTab === 'edit' ? (
          <div className="relative">
            <textarea
              ref={textareaRef}
              rows={rows}
              maxLength={maxLength}
              value={value}
              onChange={(e) => onChange(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={placeholder}
              className="w-full px-3.5 py-2.5 bg-white text-xs sm:text-sm text-[#1E1B18] focus:outline-none resize-y leading-relaxed font-sans placeholder:text-[#A89F91] break-words"
            />
            {typeof maxLength === 'number' && value.length > maxLength * 0.75 && (
              <div className="px-3 pb-1.5 text-right text-[10px] font-medium text-[#8C827A] tabular-nums">
                {value.length} / {maxLength}
              </div>
            )}
          </div>
        ) : (
          <div className="p-4 bg-[#FCFAF6] min-h-[120px] max-h-[340px] overflow-y-auto">
            <p className="text-[11px] font-semibold text-[#8C827A] mb-2">
              Aperçu du rendu
            </p>
            <div className="bg-white p-3.5 rounded-xl border border-[#E5DDD0] min-w-0 break-words [overflow-wrap:anywhere]">
              {value.trim() ? (
                <RichTextRenderer
                  content={value}
                  paragraphClassName="text-xs sm:text-sm text-[#4A423A] leading-relaxed"
                />
              ) : (
                <p className="text-xs text-[#A89F91] italic">Aucun texte saisi pour le moment.</p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
