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
import { isSafeHref, sanitizeRichHtml } from '../../utils/htmlSanitizer';

interface ShopRichTextEditorProps {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
}

export const ShopRichTextEditor: React.FC<ShopRichTextEditorProps> = ({
  value,
  onChange,
  placeholder = 'Rédigez la description complète de votre création : format, papier, finition, histoire de la collection…',
}) => {
  const editorRef = useRef<HTMLDivElement | null>(null);
  const [history, setHistory] = useState<string[]>([sanitizeRichHtml(value)]);
  const [histIdx, setHistIdx] = useState(0);
  const isInternalUpdate = useRef(false);

  const [showLinkModal, setShowLinkModal] = useState(false);
  const [linkUrl, setLinkUrl] = useState('https://');
  const [linkText, setLinkText] = useState('');
  const [linkError, setLinkError] = useState<string | null>(null);
  const savedRangeRef = useRef<Range | null>(null);

  useEffect(() => {
    const clean = sanitizeRichHtml(value);
    if (editorRef.current && !isInternalUpdate.current && editorRef.current.innerHTML !== clean) {
      editorRef.current.innerHTML = clean || '';
      setHistory([clean]);
      setHistIdx(0);
    }
    isInternalUpdate.current = false;
  }, [value]);

  const commitChange = (nextHtml: string, pushHistory = true) => {
    const clean = sanitizeRichHtml(nextHtml);
    isInternalUpdate.current = true;
    onChange(clean);
    if (pushHistory) {
      setHistory((prev) => {
        const sliced = prev.slice(0, histIdx + 1);
        if (sliced[sliced.length - 1] === clean) return sliced;
        const next = [...sliced, clean].slice(-40);
        setHistIdx(next.length - 1);
        return next;
      });
    }
  };

  const handleInput = () => {
    if (!editorRef.current) return;
    commitChange(editorRef.current.innerHTML, true);
  };

  const execFormat = (command: string, commandValue?: string) => {
    if (!editorRef.current) return;
    editorRef.current.focus();
    document.execCommand(command, false, commandValue);
    commitChange(editorRef.current.innerHTML, true);
  };

  const handleUndo = () => {
    if (histIdx <= 0) return;
    const prevIdx = histIdx - 1;
    const prevHtml = history[prevIdx] || '';
    if (editorRef.current) editorRef.current.innerHTML = prevHtml;
    setHistIdx(prevIdx);
    isInternalUpdate.current = true;
    onChange(prevHtml);
  };

  const handleRedo = () => {
    if (histIdx >= history.length - 1) return;
    const nextIdx = histIdx + 1;
    const nextHtml = history[nextIdx] || '';
    if (editorRef.current) editorRef.current.innerHTML = nextHtml;
    setHistIdx(nextIdx);
    isInternalUpdate.current = true;
    onChange(nextHtml);
  };

  const openLinkDialog = () => {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0) {
      savedRangeRef.current = sel.getRangeAt(0).cloneRange();
      setLinkText(sel.toString());
    } else {
      savedRangeRef.current = null;
      setLinkText('');
    }
    setLinkUrl('https://');
    setLinkError(null);
    setShowLinkModal(true);
  };

  const handleInsertLink = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = linkUrl.trim();
    if (!isSafeHref(trimmed)) {
      setLinkError('Saisissez une URL sécurisée commençant par https://, http:// ou /');
      return;
    }
    if (!editorRef.current) return;
    editorRef.current.focus();
    const sel = window.getSelection();
    if (savedRangeRef.current && sel) {
      sel.removeAllRanges();
      sel.addRange(savedRangeRef.current);
    }
    if (linkText.trim() && (!sel || sel.toString().length === 0)) {
      const a = document.createElement('a');
      a.href = trimmed;
      a.target = '_blank';
      a.rel = 'noopener noreferrer nofollow';
      a.textContent = linkText.trim();
      if (savedRangeRef.current) {
        savedRangeRef.current.insertNode(a);
      } else {
        editorRef.current.appendChild(a);
      }
    } else {
      document.execCommand('createLink', false, trimmed);
    }
    commitChange(editorRef.current.innerHTML, true);
    setShowLinkModal(false);
  };

  const btnCls =
    'p-1.5 rounded-lg text-[#5C534A] hover:text-[#1E1B18] hover:bg-white border border-transparent hover:border-[#D6CEC2] transition-colors cursor-pointer inline-flex items-center justify-center';

  return (
    <div className="border border-[#D6CEC2] rounded-2xl overflow-hidden bg-white">
      {/* Toolbar */}
      <div className="bg-[#FAF7F2] border-b border-[#E5DDD0] px-2.5 py-2 flex flex-wrap items-center gap-1">
        <button type="button" onClick={() => execFormat('bold')} className={btnCls} title="Gras (Ctrl+B)">
          <Bold className="w-4 h-4" />
        </button>
        <button type="button" onClick={() => execFormat('italic')} className={btnCls} title="Italique (Ctrl+I)">
          <Italic className="w-4 h-4" />
        </button>
        <button type="button" onClick={() => execFormat('underline')} className={btnCls} title="Souligné (Ctrl+U)">
          <Underline className="w-4 h-4" />
        </button>

        <span className="w-px h-5 bg-[#D6CEC2] mx-1" />

        <button type="button" onClick={() => execFormat('formatBlock', '<h2>')} className={btnCls} title="Grand titre (H2)">
          <Heading2 className="w-4 h-4" />
        </button>
        <button type="button" onClick={() => execFormat('formatBlock', '<h3>')} className={btnCls} title="Sous-titre (H3)">
          <Heading3 className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => execFormat('formatBlock', '<p>')}
          className="px-2 py-1 rounded-lg text-[11px] font-bold text-[#5C534A] hover:text-[#1E1B18] hover:bg-white cursor-pointer"
          title="Paragraphe normal"
        >
          ¶
        </button>

        <span className="w-px h-5 bg-[#D6CEC2] mx-1" />

        <button type="button" onClick={() => execFormat('insertUnorderedList')} className={btnCls} title="Liste à puces">
          <List className="w-4 h-4" />
        </button>
        <button type="button" onClick={() => execFormat('insertOrderedList')} className={btnCls} title="Liste numérotée">
          <ListOrdered className="w-4 h-4" />
        </button>

        <span className="w-px h-5 bg-[#D6CEC2] mx-1" />

        <button type="button" onClick={() => execFormat('justifyLeft')} className={btnCls} title="Aligner à gauche">
          <AlignLeft className="w-4 h-4" />
        </button>
        <button type="button" onClick={() => execFormat('justifyCenter')} className={btnCls} title="Centrer">
          <AlignCenter className="w-4 h-4" />
        </button>
        <button type="button" onClick={() => execFormat('justifyRight')} className={btnCls} title="Aligner à droite">
          <AlignRight className="w-4 h-4" />
        </button>

        <span className="w-px h-5 bg-[#D6CEC2] mx-1" />

        <button type="button" onClick={openLinkDialog} className={btnCls} title="Insérer un lien">
          <Link2 className="w-4 h-4" />
        </button>
        <button type="button" onClick={() => execFormat('removeFormat')} className={btnCls} title="Nettoyer le formatage">
          <RemoveFormatting className="w-4 h-4" />
        </button>

        <div className="ml-auto flex items-center gap-1">
          <button
            type="button"
            disabled={histIdx <= 0}
            onClick={handleUndo}
            className={`${btnCls} disabled:opacity-35`}
            title="Annuler"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={histIdx >= history.length - 1}
            onClick={handleRedo}
            className={`${btnCls} disabled:opacity-35`}
            title="Rétablir"
          >
            <Redo2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Editable Content Surface */}
      <div
        ref={editorRef}
        contentEditable
        suppressContentEditableWarning
        onInput={handleInput}
        onBlur={handleInput}
        data-placeholder={placeholder}
        className="min-h-[200px] max-h-[420px] overflow-y-auto p-4 text-sm text-[#1E1B18] leading-relaxed focus:outline-none select-text [&_h2]:font-editorial [&_h2]:text-lg [&_h2]:font-bold [&_h2]:mt-3 [&_h2]:mb-1.5 [&_h3]:font-editorial [&_h3]:text-base [&_h3]:font-bold [&_h3]:mt-2.5 [&_h3]:mb-1 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:my-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:my-2 [&_a]:text-[#C83E4D] [&_a]:underline [&_p]:mb-2 empty:before:content-[attr(data-placeholder)] empty:before:text-[#8E8478]"
      />

      {showLinkModal && (
        <div className="border-t border-[#E5DDD0] bg-[#FAF7F2] p-3 space-y-2.5">
          <p className="text-xs font-bold text-[#1E1B18]">Insérer un lien</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              value={linkText}
              onChange={(e) => setLinkText(e.target.value)}
              placeholder="Texte affiché (optionnel si sélection)"
              className="px-3 py-1.5 bg-white border border-[#D6CEC2] rounded-lg text-xs select-text"
            />
            <input
              type="url"
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              placeholder="https://..."
              className="px-3 py-1.5 bg-white border border-[#D6CEC2] rounded-lg text-xs select-text"
            />
          </div>
          {linkError && <p className="text-xs font-semibold text-[#C83E4D]">{linkError}</p>}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowLinkModal(false)}
              className="px-3 py-1.5 bg-white border border-[#D6CEC2] rounded-lg text-xs font-semibold cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="button"
              onClick={handleInsertLink}
              className="px-3.5 py-1.5 bg-[#C83E4D] text-white rounded-lg text-xs font-bold cursor-pointer"
            >
              Insérer
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
