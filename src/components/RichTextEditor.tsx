import React, { useEffect, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Heading2,
  Heading3,
  Italic,
  Link2,
  List,
  ListOrdered,
  Redo2,
  RemoveFormatting,
  Underline,
  Undo2,
} from 'lucide-react';
import { sanitizeRichHtml } from '../utils/htmlSanitizer';

interface RichTextEditorProps {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  minHeightClass?: string;
  label?: string;
  helperText?: string;
}

export const RichTextEditor: React.FC<RichTextEditorProps> = ({
  value,
  onChange,
  placeholder = 'Rédige ton texte ici…',
  minHeightClass = 'min-h-[180px]',
  label,
  helperText,
}) => {
  const editorRef = useRef<HTMLDivElement | null>(null);
  const lastHtmlRef = useRef<string>(value || '');
  const [linkModalOpen, setLinkModalOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState('https://');
  const [savedRange, setSavedRange] = useState<Range | null>(null);

  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    const normalized = value || '';
    if (normalized !== lastHtmlRef.current && el.innerHTML !== normalized) {
      el.innerHTML = normalized;
      lastHtmlRef.current = normalized;
    }
  }, [value]);

  const emitChange = () => {
    const el = editorRef.current;
    if (!el) return;
    const cleaned = sanitizeRichHtml(el.innerHTML);
    lastHtmlRef.current = cleaned;
    onChange(cleaned);
  };

  const runCmd = (command: string, arg?: string) => {
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    try {
      document.execCommand(command, false, arg);
    } catch {
      // ignore unsupported browser command
    }
    emitChange();
  };

  const openLinkPrompt = () => {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0) {
      setSavedRange(sel.getRangeAt(0).cloneRange());
    }
    setLinkUrl('https://');
    setLinkModalOpen(true);
  };

  const applyLink = () => {
    const clean = linkUrl.trim();
    setLinkModalOpen(false);
    if (!clean) return;
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    if (savedRange) {
      const sel = window.getSelection();
      if (sel) {
        sel.removeAllRanges();
        sel.addRange(savedRange);
      }
    }
    const safeHref = /^https?:\/\/|^mailto:|^tel:|^\//i.test(clean) ? clean : `https://${clean}`;
    runCmd('createLink', safeHref);
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    e.preventDefault();
    const html = e.clipboardData.getData('text/html');
    const plain = e.clipboardData.getData('text/plain');
    const toInsert = html
      ? sanitizeRichHtml(html)
      : plain
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/\n/g, '<br/>');
    try {
      document.execCommand('insertHTML', false, toInsert);
    } catch {
      if (editorRef.current) {
        editorRef.current.innerHTML = sanitizeRichHtml(editorRef.current.innerHTML + toInsert);
      }
    }
    emitChange();
  };

  const btnCls =
    'p-1.5 rounded-lg text-[#5C534A] hover:bg-[#FAF7F2] hover:text-[#1E1B18] border border-transparent hover:border-[#E5DDD0] transition-colors cursor-pointer';

  return (
    <div className="space-y-1.5">
      {label && <label className="block text-xs font-bold text-[#1E1B18]">{label}</label>}
      <div className="rounded-xl border border-[#E5DDD0] bg-white overflow-hidden focus-within:border-[#C83E4D] transition-colors">
        <div className="flex flex-wrap items-center gap-0.5 px-2 py-1.5 bg-[#FAF7F2] border-b border-[#E5DDD0]">
          <button type="button" onClick={() => runCmd('bold')} className={btnCls} title="Gras">
            <Bold className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={() => runCmd('italic')} className={btnCls} title="Italique">
            <Italic className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={() => runCmd('underline')} className={btnCls} title="Souligné">
            <Underline className="w-3.5 h-3.5" />
          </button>
          <span className="w-px h-4 bg-[#E5DDD0] mx-1" />
          <button type="button" onClick={() => runCmd('formatBlock', 'H2')} className={btnCls} title="Titre H2">
            <Heading2 className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={() => runCmd('formatBlock', 'H3')} className={btnCls} title="Sous-titre H3">
            <Heading3 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => runCmd('formatBlock', 'P')}
            className={`${btnCls} text-[11px] font-bold px-2`}
            title="Paragraphe"
          >
            P
          </button>
          <span className="w-px h-4 bg-[#E5DDD0] mx-1" />
          <button type="button" onClick={() => runCmd('insertUnorderedList')} className={btnCls} title="Liste à puces">
            <List className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={() => runCmd('insertOrderedList')} className={btnCls} title="Liste numérotée">
            <ListOrdered className="w-3.5 h-3.5" />
          </button>
          <span className="w-px h-4 bg-[#E5DDD0] mx-1" />
          <button type="button" onClick={() => runCmd('justifyLeft')} className={btnCls} title="Aligner à gauche">
            <AlignLeft className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={() => runCmd('justifyCenter')} className={btnCls} title="Centrer">
            <AlignCenter className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={() => runCmd('justifyRight')} className={btnCls} title="Aligner à droite">
            <AlignRight className="w-3.5 h-3.5" />
          </button>
          <span className="w-px h-4 bg-[#E5DDD0] mx-1" />
          <button type="button" onClick={openLinkPrompt} className={btnCls} title="Insérer un lien">
            <Link2 className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={() => runCmd('removeFormat')} className={btnCls} title="Nettoyer la mise en forme">
            <RemoveFormatting className="w-3.5 h-3.5" />
          </button>
          <span className="w-px h-4 bg-[#E5DDD0] mx-1" />
          <button type="button" onClick={() => runCmd('undo')} className={btnCls} title="Annuler">
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={() => runCmd('redo')} className={btnCls} title="Rétablir">
            <Redo2 className="w-3.5 h-3.5" />
          </button>
        </div>

        {linkModalOpen && (
          <div className="flex flex-wrap items-center gap-2 px-3 py-2 bg-[#FFF8E7] border-b border-[#F2DFB6]">
            <span className="text-xs font-bold text-[#7A5410]">Lien :</span>
            <input
              type="url"
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              placeholder="https://stickyandkawaii.eu/..."
              className="flex-1 min-w-[180px] text-xs px-2.5 py-1.5 rounded-lg border border-[#E5DDD0] bg-white"
            />
            <button
              type="button"
              onClick={applyLink}
              className="px-2.5 py-1 rounded-lg bg-[#C83E4D] text-white text-xs font-bold cursor-pointer"
            >
              Insérer
            </button>
            <button
              type="button"
              onClick={() => setLinkModalOpen(false)}
              className="px-2.5 py-1 rounded-lg bg-white border border-[#E5DDD0] text-xs font-semibold text-[#5C534A] cursor-pointer"
            >
              Annuler
            </button>
          </div>
        )}

        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          onInput={emitChange}
          onBlur={emitChange}
          onPaste={handlePaste}
          data-placeholder={placeholder}
          className={`${minHeightClass} p-3.5 text-sm text-[#1E1B18] leading-relaxed outline-none prose prose-sm max-w-none [&_h2]:text-lg [&_h2]:font-black [&_h2]:mt-3 [&_h2]:mb-1.5 [&_h3]:text-base [&_h3]:font-bold [&_h3]:mt-2.5 [&_h3]:mb-1 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_a]:text-[#C83E4D] [&_a]:underline`}
        />
      </div>
      {helperText && <p className="text-[11px] text-[#7D746A]">{helperText}</p>}
    </div>
  );
};
