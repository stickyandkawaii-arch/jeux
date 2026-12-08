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
} from 'lucide-react';
import { RichTextRenderer } from './RichTextRenderer';

interface RichTextEditorProps {
  value: string;
  onChange: (value: string) => void;
  label?: string;
  placeholder?: string;
  rows?: number;
  className?: string;
}

export const RichTextEditor: React.FC<RichTextEditorProps> = ({
  value,
  onChange,
  label,
  placeholder = 'Rédige ton texte ici...',
  rows = 5,
  className = '',
}) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [activeTab, setActiveTab] = useState<'edit' | 'preview'>('edit');
  const [showHelp, setShowHelp] = useState(false);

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
    onChange(nextVal);

    // Re-focus and position cursor
    setTimeout(() => {
      textarea.focus();
      if (selectedText) {
        textarea.setSelectionRange(start + before.length, start + before.length + selectedText.length);
      } else {
        textarea.setSelectionRange(start + before.length, start + before.length + defaultText.length);
      }
    }, 10);
  };

  // Helper to prefix lines with bullet or number
  const prefixLines = (type: 'bullet' | 'number') => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const currentVal = textarea.value;

    const selectedText = currentVal.substring(start, end);
    const textToProcess = selectedText || 'Premier élément\nDeuxième élément\nTroisième élément';
    const lines = textToProcess.split('\n');

    const formattedLines = lines.map((line, idx) => {
      // Clean existing prefixes if any
      const cleaned = line.replace(/^([-*•]|\d+[\.\)])\s+/, '');
      if (type === 'bullet') {
        return `• ${cleaned}`;
      } else {
        return `${idx + 1}. ${cleaned}`;
      }
    });

    const replacement = formattedLines.join('\n');
    const nextVal = currentVal.substring(0, start) + replacement + currentVal.substring(end);
    onChange(nextVal);

    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(start, start + replacement.length);
    }, 10);
  };

  const insertParagraphBreak = () => {
    wrapSelection('\n\n', '', '');
  };

  const insertLineBreak = () => {
    wrapSelection('\n', '', '');
  };

  // Keyboard shortcuts (Ctrl+B, Ctrl+I, Ctrl+U)
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.ctrlKey || e.metaKey) {
      if (e.key.toLowerCase() === 'b') {
        e.preventDefault();
        wrapSelection('**', '**', 'texte en gras');
      } else if (e.key.toLowerCase() === 'i') {
        e.preventDefault();
        wrapSelection('*', '*', 'texte en italique');
      } else if (e.key.toLowerCase() === 'u') {
        e.preventDefault();
        wrapSelection('<u>', '</u>', 'texte souligné');
      }
    }
  };

  return (
    <div className={`space-y-1.5 ${className}`}>
      {label && (
        <div className="flex items-center justify-between">
          <label className="block text-xs font-semibold text-[#37322D]">
            {label}
          </label>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setActiveTab('edit')}
              className={`px-2 py-0.5 rounded-md text-[11px] font-semibold transition-colors cursor-pointer flex items-center gap-1 ${
                activeTab === 'edit'
                  ? 'bg-[#21463A] text-white shadow-2xs'
                  : 'bg-[#FAF7F2] text-[#6E655B] hover:text-[#1E1B18]'
              }`}
            >
              <PenTool className="w-3 h-3" />
              <span>Édition</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('preview')}
              className={`px-2 py-0.5 rounded-md text-[11px] font-semibold transition-colors cursor-pointer flex items-center gap-1 ${
                activeTab === 'preview'
                  ? 'bg-[#21463A] text-white shadow-2xs'
                  : 'bg-[#FAF7F2] text-[#6E655B] hover:text-[#1E1B18]'
              }`}
            >
              <Eye className="w-3 h-3" />
              <span>Aperçu en direct</span>
            </button>
          </div>
        </div>
      )}

      <div className="border border-[#D6CEC2] rounded-xl bg-white overflow-hidden shadow-2xs focus-within:border-[#21463A] focus-within:ring-1 focus-within:ring-[#21463A] transition-all">
        {/* Editor Toolbar */}
        <div className="bg-[#FAF7F2] border-b border-[#E5DDD0] px-2 py-1.5 flex flex-wrap items-center justify-between gap-1 select-none">
          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={() => wrapSelection('**', '**', 'texte en gras')}
              className="p-1.5 hover:bg-white rounded-lg text-[#1E1B18] hover:text-[#B82E3D] transition-colors cursor-pointer"
              title="Gras (Ctrl+B) : **texte**"
              aria-label="Mettre en gras"
            >
              <Bold className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => wrapSelection('*', '*', 'texte en italique')}
              className="p-1.5 hover:bg-white rounded-lg text-[#1E1B18] hover:text-[#B82E3D] transition-colors cursor-pointer"
              title="Italique (Ctrl+I) : *texte*"
              aria-label="Mettre en italique"
            >
              <Italic className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => wrapSelection('<u>', '</u>', 'texte souligné')}
              className="p-1.5 hover:bg-white rounded-lg text-[#1E1B18] hover:text-[#B82E3D] transition-colors cursor-pointer"
              title="Souligné (Ctrl+U) : <u>texte</u>"
              aria-label="Souligner le texte"
            >
              <UnderlineIcon className="w-3.5 h-3.5" />
            </button>

            <span className="w-px h-4 bg-[#D6CEC2] mx-0.5" />

            <button
              type="button"
              onClick={() => prefixLines('bullet')}
              className="p-1.5 hover:bg-white rounded-lg text-[#1E1B18] hover:text-[#21463A] transition-colors cursor-pointer flex items-center gap-1 text-[11px] font-semibold"
              title="Liste à puces (• élément)"
              aria-label="Liste à puces"
            >
              <List className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Puces</span>
            </button>

            <button
              type="button"
              onClick={() => prefixLines('number')}
              className="p-1.5 hover:bg-white rounded-lg text-[#1E1B18] hover:text-[#21463A] transition-colors cursor-pointer flex items-center gap-1 text-[11px] font-semibold"
              title="Liste numérotée (1. élément)"
              aria-label="Liste numérotée"
            >
              <ListOrdered className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">1. 2. 3.</span>
            </button>

            <span className="w-px h-4 bg-[#D6CEC2] mx-0.5" />

            <button
              type="button"
              onClick={insertParagraphBreak}
              className="p-1.5 hover:bg-white rounded-lg text-[#1E1B18] hover:text-[#B82E3D] transition-colors cursor-pointer flex items-center gap-1 text-[11px] font-semibold"
              title="Nouveau paragraphe (saut de paragraphe double)"
              aria-label="Nouveau paragraphe"
            >
              <Pilcrow className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Paragraphe</span>
            </button>

            <button
              type="button"
              onClick={insertLineBreak}
              className="p-1.5 hover:bg-white rounded-lg text-[#1E1B18] hover:text-[#B82E3D] transition-colors cursor-pointer flex items-center gap-1 text-[11px] font-semibold"
              title="Saut de ligne simple (Shift+Entrée)"
              aria-label="Saut de ligne simple"
            >
              <CornerDownLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Ligne</span>
            </button>
          </div>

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

        {/* Quick Format Help Banner */}
        {showHelp && (
          <div className="bg-[#FFFDF9] border-b border-[#E5DDD0] px-3 py-2 text-[11px] text-[#5C534A] leading-relaxed space-y-1">
            <p>
              <strong className="text-[#1E1B18]">Astuces de mise en page :</strong>
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-0.5">
              <div>
                • <code className="bg-slate-100 px-1 py-0.5 rounded text-[#B82E3D]">**gras**</code> ou Ctrl+B : texte en gras
              </div>
              <div>
                • <code className="bg-slate-100 px-1 py-0.5 rounded text-[#B82E3D]">&lt;u&gt;souligné&lt;/u&gt;</code> ou Ctrl+U : texte souligné
              </div>
              <div>
                • <code className="bg-slate-100 px-1 py-0.5 rounded text-[#21463A]">*italique*</code> ou Ctrl+I : texte en italique
              </div>
              <div>
                • <code className="bg-slate-100 px-1 py-0.5 rounded text-[#21463A]">1. Item</code> / <code className="bg-slate-100 px-1 py-0.5 rounded text-[#21463A]">• Item</code> : listes automatiques
              </div>
              <div className="sm:col-span-2">
                • Deux retours à la ligne créent automatiquement un <strong className="text-[#1E1B18]">nouveau paragraphe</strong> avec espacement aéré.
              </div>
            </div>
          </div>
        )}

        {/* Text Area or Live Preview */}
        {activeTab === 'edit' ? (
          <textarea
            ref={textareaRef}
            rows={rows}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            className="w-full px-3.5 py-2.5 bg-white text-xs sm:text-sm text-[#1E1B18] focus:outline-none resize-y leading-relaxed font-sans placeholder:text-[#A89F91]"
          />
        ) : (
          <div className="p-4 bg-[#FCFAF6] min-h-[120px] max-h-[320px] overflow-y-auto">
            <p className="text-[10px] uppercase font-bold text-[#8C827A] mb-2 tracking-wider">
              Aperçu en direct sur la page :
            </p>
            <div className="bg-white p-3.5 rounded-xl border border-[#E5DDD0] shadow-2xs">
              <RichTextRenderer content={value} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
