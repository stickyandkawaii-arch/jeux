import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  KeyRound,
  Sparkles,
  Download,
  Eye,
  Shuffle,
  Palette,
  CheckCircle2,
  Printer,
} from 'lucide-react';
import { toPng } from 'html-to-image';
import {
  KAWAII_SVG_SYMBOLS,
  CODED_PHRASE_COLLECTIONS,
  CodedPhraseCollectionId,
  KawaiiSymbolIcon,
  generateSvgSymbolMap,
  resolveVerifiedSymbolMap,
  normalizeToBaseLetter,
  getSymbolLabel,
} from '../../utils/codedPhraseSymbols';

// Legacy named exports preserved for any external imports
export const KAWAII_SYMBOLS = KAWAII_SVG_SYMBOLS.map((s) => s.id);
export const SYMBOL_CATEGORIES = CODED_PHRASE_COLLECTIONS.map((c) => ({
  id: c.id,
  label: c.label,
  symbols: c.symbolIds,
}));
export function generateSymbolMap(
  seed?: number,
  collectionId: CodedPhraseCollectionId = 'kawaii'
): Record<string, string> {
  return generateSvgSymbolMap(collectionId, seed);
}

interface CodedPhraseEditorProps {
  data: any;
  setData: (data: any) => void;
}

export const CodedPhraseEditor: React.FC<CodedPhraseEditorProps> = ({
  data,
  setData,
}) => {
  const [text, setText] = useState<string>(() => {
    return (
      data?.text ||
      data?.sentence ||
      'LA MAGIE DE NOËL ILLUMINE DOUCEMENT LE CHALET SOUS LA NEIGE !'
    );
  });

  const [author, setAuthor] = useState<string>(() => {
    const raw = data?.author;
    if (!raw) return 'Club Sticky';
    const normalized = raw.trim().toLowerCase().replace(/[\u2019\u2018]/g, "'");
    if (
      normalized === "the snail's gazette" ||
      normalized === "snail's gazette" ||
      normalized.includes("snail's gazette")
    )
      return 'Club Sticky';
    return raw;
  });

  const [symbolCollection, setSymbolCollection] = useState<CodedPhraseCollectionId>(
    () => {
      const saved = data?.symbolCollection;
      if (
        saved &&
        CODED_PHRASE_COLLECTIONS.some((c) => c.id === saved)
      ) {
        return saved;
      }
      return 'kawaii';
    }
  );

  // Authentic uppercase phrase (preserving accents) & normalized base letters
  const displayUpperText = useMemo(
    () => text.trim().replace(/\s+/g, ' ').toLocaleUpperCase('fr-FR'),
    [text]
  );

  const cleanBaseText = useMemo(
    () => normalizeToBaseLetter(text),
    [text]
  );

  const uniqueLettersInText = useMemo(() => {
    const letters = cleanBaseText.replace(/[^A-Z]/g, '').split('');
    const counts: Record<string, number> = {};
    letters.forEach((l) => {
      counts[l] = (counts[l] || 0) + 1;
    });
    return Object.keys(counts)
      .sort()
      .map((char) => ({
        char,
        count: counts[char],
      }));
  }, [cleanBaseText]);

  const [symbolMap, setSymbolMap] = useState<Record<string, string>>(() => {
    const all26 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
    return resolveVerifiedSymbolMap(
      all26,
      data?.symbolMap,
      data?.symbolCollection || 'kawaii',
      data?.text || 'default'
    ).map;
  });

  const [codedLetters, setCodedLetters] = useState<string[]>(() => {
    const present = Array.from(
      new Set(cleanBaseText.replace(/[^A-Z]/g, '').split(''))
    ).sort();
    if (Array.isArray(data?.codedLetters) && data.codedLetters.length > 0) {
      const filtered = Array.from(
        new Set(
          data.codedLetters
            .map((l: unknown) => normalizeToBaseLetter(String(l ?? '')))
            .filter((l: string) => present.includes(l))
        )
      ) as string[];
      if (filtered.length > 0) return filtered.sort();
    }
    return present.slice(0, Math.max(0, present.length - 2));
  });

  const [showHiddenLettersClue, setShowHiddenLettersClue] = useState<boolean>(
    () => data?.showHiddenLettersClue ?? true
  );
  const [isExporting, setIsExporting] = useState(false);
  const [exportFormat, setExportFormat] = useState<'a4' | 'a5'>('a4');
  const [activeSymbolPickerLetter, setActiveSymbolPickerLetter] = useState<string | null>(
    null
  );
  const [pickerCollectionFilter, setPickerCollectionFilter] = useState<string>('all');

  const exportCardRef = useRef<HTMLDivElement>(null);
  const lastEmittedRef = useRef<string>('');

  // Keep codedLetters in sync with letters currently present in text
  useEffect(() => {
    const presentSet = new Set(uniqueLettersInText.map((item) => item.char));
    setCodedLetters((prev) => {
      const kept = prev.filter((l) => presentSet.has(l));
      return kept;
    });
  }, [uniqueLettersInText]);

  // Sync upward to GameCreator
  useEffect(() => {
    const payload = {
      text: text.trim(),
      cleanText: cleanBaseText.trim(),
      author: author.trim(),
      symbolCollection,
      codedLetters,
      symbolMap,
      showHiddenLettersClue,
    };
    const serialized = JSON.stringify(payload);
    if (serialized !== lastEmittedRef.current) {
      lastEmittedRef.current = serialized;
      setData(payload);
    }
  }, [
    text,
    cleanBaseText,
    author,
    symbolCollection,
    codedLetters,
    symbolMap,
    showHiddenLettersClue,
    setData,
  ]);

  // Accept external JSON imports cleanly
  useEffect(() => {
    if (!data || typeof data !== 'object') return;
    const incoming = JSON.stringify(data);
    if (incoming === lastEmittedRef.current) return;

    const incomingText =
      (typeof data.text === 'string' && data.text) ||
      (typeof data.sentence === 'string' && data.sentence) ||
      '';
    if (incomingText) {
      setText(incomingText);
      const present = Array.from(
        new Set(normalizeToBaseLetter(incomingText).replace(/[^A-Z]/g, '').split(''))
      ).sort();
      if (Array.isArray(data.codedLetters)) {
        setCodedLetters(
          Array.from(
            new Set(
              data.codedLetters
                .map((l: unknown) => normalizeToBaseLetter(String(l ?? '')))
                .filter((l: string) => present.includes(l))
            )
          ).sort() as string[]
        );
      } else {
        setCodedLetters(present.slice(0, Math.max(0, present.length - 2)));
      }
    }
    if (typeof data.author === 'string') setAuthor(data.author);
    if (
      data.symbolCollection &&
      CODED_PHRASE_COLLECTIONS.some((c) => c.id === data.symbolCollection)
    ) {
      setSymbolCollection(data.symbolCollection);
    }
    if (typeof data.showHiddenLettersClue === 'boolean') {
      setShowHiddenLettersClue(data.showHiddenLettersClue);
    }
    const all26 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
    setSymbolMap(
      resolveVerifiedSymbolMap(
        all26,
        data.symbolMap,
        data.symbolCollection || 'kawaii',
        incomingText || 'import'
      ).map
    );
  }, [data]);

  const toggleLetterCoded = (letter: string) => {
    setCodedLetters((prev) =>
      prev.includes(letter)
        ? prev.filter((l) => l !== letter)
        : [...prev, letter].sort()
    );
  };

  const handleCodeAll = () => {
    setCodedLetters(uniqueLettersInText.map((l) => l.char));
  };

  const handleCode60Percent = () => {
    const all = uniqueLettersInText.map((l) => l.char);
    const targetCount = Math.max(1, Math.round(all.length * 0.65));
    const shuffled = [...all].sort(() => 0.5 - Math.random());
    setCodedLetters(shuffled.slice(0, targetCount).sort());
  };

  const handleKeepVowels = () => {
    const vowels = new Set(['A', 'E', 'I', 'O', 'U', 'Y']);
    setCodedLetters(
      uniqueLettersInText.map((l) => l.char).filter((c) => !vowels.has(c))
    );
  };

  const handleKeep3Clues = () => {
    const all = uniqueLettersInText.map((l) => l.char);
    if (all.length <= 3) {
      setCodedLetters(all);
      return;
    }
    const shuffled = [...all].sort(() => 0.5 - Math.random());
    const toKeep = new Set(shuffled.slice(0, 3));
    setCodedLetters(all.filter((c) => !toKeep.has(c)));
  };

  const handleSelectCollection = (nextCollection: CodedPhraseCollectionId) => {
    setSymbolCollection(nextCollection);
    setSymbolMap(generateSvgSymbolMap(nextCollection));
  };

  const handleShuffleSymbols = () => {
    setSymbolMap(generateSvgSymbolMap(symbolCollection));
  };

  // Bijection-safe manual symbol picker: if another letter already uses that symbol, swap cleanly!
  const handleSelectSymbol = (letter: string, chosenSymbolId: string) => {
    setSymbolMap((prev) => {
      const next = { ...prev };
      const previousSymbolForLetter = next[letter];
      const conflictingLetter = Object.keys(next).find(
        (k) => k !== letter && next[k] === chosenSymbolId
      );
      if (conflictingLetter && previousSymbolForLetter) {
        next[conflictingLetter] = previousSymbolForLetter;
      }
      next[letter] = chosenSymbolId;
      return next;
    });
    setActiveSymbolPickerLetter(null);
  };

  const handleExportPNG = async (selectedFormat: 'a4' | 'a5' = exportFormat) => {
    if (!exportCardRef.current) return;
    setIsExporting(true);
    try {
      await new Promise((r) => setTimeout(r, 220));
      const dataUrl = await toPng(exportCardRef.current, {
        pixelRatio: selectedFormat === 'a5' ? 3 : 2.5,
      });
      const link = document.createElement('a');
      const safeTitle =
        text
          .slice(0, 18)
          .toLowerCase()
          .replace(/[^a-z0-9]/g, '_') || 'phrase';
      link.download = `phrase_codee_${safeTitle}_${selectedFormat.toUpperCase()}.png`;
      link.href = dataUrl;
      link.click();
    } catch (err) {
      console.error('Erreur export PNG Phrase Codée:', err);
    } finally {
      setIsExporting(false);
    }
  };

  const words = useMemo(() => {
    const trimmed = String(displayUpperText || '').trim();
    if (!trimmed) return [];
    return trimmed.split(' ').map((word: string) =>
      Array.from<string>(word).map((ch: string) => {
        const base = normalizeToBaseLetter(ch);
        const isLetter = /^[A-Z]$/.test(base);
        return { origUpper: ch, baseLetter: isLetter ? base : ch, isLetter };
      })
    );
  }, [displayUpperText]);

  const pickerSymbolIds = useMemo(() => {
    if (pickerCollectionFilter === 'all') {
      return KAWAII_SVG_SYMBOLS.map((s) => s.id);
    }
    const found = CODED_PHRASE_COLLECTIONS.find((c) => c.id === pickerCollectionFilter);
    return found ? found.symbolIds : KAWAII_SVG_SYMBOLS.map((s) => s.id);
  }, [pickerCollectionFilter]);

  return (
    <div className="space-y-5 text-left">
      {/* HEADER CARD */}
      <div className="p-4 sm:p-5 bg-[#FAF6EE] border border-[#D4E0DC] rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#EEF6F3] border border-[#D4E0DC] flex items-center justify-center shrink-0">
            <KawaiiSymbolIcon id="key" size={28} />
          </div>
          <div>
            <h3 className="font-serif text-base sm:text-lg font-bold text-[#1D3B31]">
              Éditeur de Phrase Codée — Illustrations SVG intégrées
            </h3>
            <p className="text-xs text-[#4B6158] mt-0.5">
              {KAWAII_SVG_SYMBOLS.length} symboles vectoriels uniques sans dépendance aux emojis système · 1 symbole = 1 lettre.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <div className="inline-flex items-center bg-white p-1 rounded-xl border border-[#D4E0DC] text-xs font-semibold">
            <button
              type="button"
              onClick={() => setExportFormat('a4')}
              className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                exportFormat === 'a4'
                  ? 'bg-[#21463A] text-white'
                  : 'text-[#4B6158] hover:bg-[#EEF6F3]'
              }`}
            >
              A4
            </button>
            <button
              type="button"
              onClick={() => setExportFormat('a5')}
              className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                exportFormat === 'a5'
                  ? 'bg-[#21463A] text-white'
                  : 'text-[#4B6158] hover:bg-[#EEF6F3]'
              }`}
            >
              A5
            </button>
          </div>

          <button
            type="button"
            onClick={() => handleExportPNG(exportFormat)}
            disabled={isExporting}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#B82E3D] hover:bg-[#9C2331] text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            <span>
              {isExporting ? 'Exportation…' : `Exporter PNG (${exportFormat.toUpperCase()})`}
            </span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-[#EEF6F3] text-[#1D3B31] border border-[#D4E0DC] text-xs font-semibold transition-colors cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Imprimer</span>
          </button>
        </div>
      </div>

      {/* 1. PHRASE & AUTEUR */}
      <div className="p-4 sm:p-5 bg-white border border-[#D4E0DC] rounded-2xl space-y-4">
        <div>
          <label className="flex items-center justify-between text-xs font-bold uppercase text-[#21463A] tracking-wider mb-1.5">
            <span>Phrase ou message secret à décrypter (accents conservés)</span>
            <span className="text-[11px] font-medium text-[#5B7269] tabular-nums">
              {text.length} caractères · {uniqueLettersInText.length} lettres uniques
            </span>
          </label>
          <textarea
            rows={3}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Ex : VALBRUME, LE VILLAGE CACHÉ ENTRE MONTAGNE ET FORÊT !"
            className="w-full px-4 py-3 bg-[#FAF6EE]/60 border border-[#D4E0DC] focus:border-[#21463A] focus:bg-white focus:outline-none rounded-xl text-sm font-semibold text-[#1D3B31] leading-relaxed"
          />
          <p className="text-[11px] text-[#5B7269] mt-1">
            Les accents, espaces et ponctuations sont conservés pour la lecture ; les joueurs peuvent saisir les lettres sans accent.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
          <div>
            <label className="block text-xs font-bold uppercase text-[#21463A] tracking-wider mb-1.5">
              Auteur / Signature (optionnel)
            </label>
            <input
              type="text"
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              placeholder="Ex : Les Chroniques de Valbrume"
              className="w-full px-3.5 py-2.5 bg-[#FAF6EE]/60 border border-[#D4E0DC] focus:border-[#21463A] focus:bg-white focus:outline-none rounded-xl text-xs sm:text-sm text-[#1D3B31]"
            />
          </div>

          <div className="p-3 bg-[#FAF6EE] border border-[#D4E0DC] rounded-xl flex items-center justify-between gap-3">
            <div className="text-left">
              <span className="text-xs font-bold text-[#1D3B31] block">
                Afficher la liste des lettres à retrouver (PNG / Impression)
              </span>
              <span className="text-[11px] text-[#5B7269]">
                Ajoute l’aide alphabétique sous le tableau de correspondance.
              </span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={showHiddenLettersClue}
              onClick={() => setShowHiddenLettersClue((v) => !v)}
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                showHiddenLettersClue ? 'bg-[#21463A]' : 'bg-[#D4E0DC]'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  showHiddenLettersClue ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
        </div>
      </div>

      {/* 2. CHOIX DE LA COLLECTION DE SYMBOLES SVG */}
      <div className="p-4 sm:p-5 bg-white border border-[#D4E0DC] rounded-2xl space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#21463A] flex items-center gap-1.5">
              <Palette className="w-4 h-4 text-[#C99A3B]" />
              <span>Collection de symboles SVG</span>
            </h4>
            <p className="text-xs text-[#5B7269] mt-0.5">
              Chaque collection dispose d’au moins 26 silhouettes distinctes pour encoder tout l’alphabet sans doublon.
            </p>
          </div>

          <button
            type="button"
            onClick={handleShuffleSymbols}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#EEF6F3] hover:bg-[#D4E0DC]/70 text-[#1D3B31] border border-[#D4E0DC] text-xs font-semibold transition-colors cursor-pointer"
          >
            <Shuffle className="w-3.5 h-3.5 text-[#21463A]" />
            <span>Mélanger cette collection</span>
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {CODED_PHRASE_COLLECTIONS.map((col) => {
            const isSelected = symbolCollection === col.id;
            const previewIds = col.symbolIds.slice(0, 4);
            return (
              <button
                key={col.id}
                type="button"
                onClick={() => handleSelectCollection(col.id)}
                className={`p-3 rounded-2xl border text-left transition-colors cursor-pointer space-y-2 ${
                  isSelected
                    ? 'bg-[#EEF6F3] border-[#21463A] ring-1 ring-[#21463A]/30'
                    : 'bg-[#FAF6EE]/60 border-[#D4E0DC] hover:bg-[#EEF6F3]/60'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-bold text-[#1D3B31] truncate">
                    {col.label}
                  </span>
                  {isSelected && (
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#21463A] shrink-0" />
                  )}
                </div>
                <div className="flex items-center gap-1">
                  {previewIds.map((symId) => (
                    <KawaiiSymbolIcon key={symId} id={symId} size={20} />
                  ))}
                </div>
                <p className="text-[10px] text-[#5B7269] line-clamp-1">
                  {col.description}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. CHOIX DES LETTRES À CODER & PERSONNALISATION PAR LETTRE */}
      <div className="p-4 sm:p-5 bg-white border border-[#D4E0DC] rounded-2xl space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-[#EEF6F3]">
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#21463A] flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-[#C99A3B]" />
              <span>
                Lettres codées ({codedLetters.length} / {uniqueLettersInText.length})
              </span>
            </h4>
            <p className="text-xs text-[#5B7269] mt-0.5">
              Clique sur l’illustration d’une lettre pour la remplacer, ou bascule entre « Codée » et « Clair ».
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleCodeAll}
              className="px-2.5 py-1.5 rounded-xl bg-[#FAF6EE] hover:bg-[#EEF6F3] text-[#1D3B31] border border-[#D4E0DC] text-[11px] font-semibold cursor-pointer"
            >
              Tout coder
            </button>
            <button
              type="button"
              onClick={handleCode60Percent}
              className="px-2.5 py-1.5 rounded-xl bg-[#FAF6EE] hover:bg-[#EEF6F3] text-[#1D3B31] border border-[#D4E0DC] text-[11px] font-semibold cursor-pointer"
            >
              Coder ~65%
            </button>
            <button
              type="button"
              onClick={handleKeepVowels}
              className="px-2.5 py-1.5 rounded-xl bg-[#FAF6EE] hover:bg-[#EEF6F3] text-[#1D3B31] border border-[#D4E0DC] text-[11px] font-semibold cursor-pointer"
            >
              Voyelles en clair
            </button>
            <button
              type="button"
              onClick={handleKeep3Clues}
              className="px-2.5 py-1.5 rounded-xl bg-[#FAF6EE] hover:bg-[#EEF6F3] text-[#1D3B31] border border-[#D4E0DC] text-[11px] font-semibold cursor-pointer"
            >
              3 indices
            </button>
          </div>
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-6 md:grid-cols-9 lg:grid-cols-13 gap-2">
          {uniqueLettersInText.map(({ char, count }) => {
            const isCoded = codedLetters.includes(char);
            const symId = symbolMap[char];

            return (
              <div
                key={`edit-char-${char}`}
                className={`p-2 rounded-xl border flex flex-col items-center justify-between gap-1.5 transition-colors ${
                  isCoded
                    ? 'bg-[#FAF6EE] border-[#C99A3B]/55'
                    : 'bg-white border-[#D4E0DC] opacity-75 hover:opacity-100'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setActiveSymbolPickerLetter(char)}
                  className="w-9 h-9 rounded-lg bg-white border border-[#D4E0DC] flex items-center justify-center hover:scale-105 transition-transform cursor-pointer"
                  title={`Changer le symbole pour « ${char} » (${getSymbolLabel(symId)})`}
                >
                  <KawaiiSymbolIcon id={symId} size={26} />
                </button>

                <div className="flex items-center gap-1 font-bold text-[#1D3B31] text-xs">
                  <span>{char}</span>
                  <span className="text-[10px] text-[#6B8077] font-normal">
                    ×{count}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => toggleLetterCoded(char)}
                  className={`w-full py-1 rounded-lg text-[10px] font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                    isCoded
                      ? 'bg-[#21463A] text-white'
                      : 'bg-[#EEF6F3] text-[#395248] hover:bg-[#D4E0DC]/70'
                  }`}
                >
                  {isCoded ? (
                    <>
                      <KeyRound className="w-2.5 h-2.5" />
                      <span>Codée</span>
                    </>
                  ) : (
                    <>
                      <Eye className="w-2.5 h-2.5" />
                      <span>Clair</span>
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>

        {/* SVG SYMBOL PICKER POPOVER */}
        {activeSymbolPickerLetter && (
          <div className="p-4 sm:p-5 bg-[#FAF6EE] border border-[#21463A]/40 rounded-2xl space-y-3.5">
            <div className="flex items-center justify-between gap-2 border-b border-[#D4E0DC] pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-white border border-[#D4E0DC] flex items-center justify-center">
                  <KawaiiSymbolIcon
                    id={symbolMap[activeSymbolPickerLetter]}
                    size={28}
                  />
                </div>
                <div>
                  <span className="text-xs font-bold text-[#1D3B31] block">
                    Choisir une illustration SVG pour la lettre «{' '}
                    <span className="text-[#B82E3D]">{activeSymbolPickerLetter}</span> »
                  </span>
                  <span className="text-[11px] text-[#5B7269]">
                    Si le symbole est déjà attribué à une autre lettre, les deux sont automatiquement échangés.
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setActiveSymbolPickerLetter(null)}
                className="px-3 py-1.5 rounded-xl bg-white hover:bg-[#EEF6F3] text-[#1D3B31] border border-[#D4E0DC] text-xs font-semibold cursor-pointer"
              >
                Fermer
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setPickerCollectionFilter('all')}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                  pickerCollectionFilter === 'all'
                    ? 'bg-[#21463A] text-white'
                    : 'bg-white text-[#395248] border border-[#D4E0DC]'
                }`}
              >
                Tous ({KAWAII_SVG_SYMBOLS.length})
              </button>
              {CODED_PHRASE_COLLECTIONS.filter((c) => c.id !== 'random').map((col) => (
                <button
                  key={col.id}
                  type="button"
                  onClick={() => setPickerCollectionFilter(col.id)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                    pickerCollectionFilter === col.id
                      ? 'bg-[#21463A] text-white'
                      : 'bg-white text-[#395248] border border-[#D4E0DC]'
                  }`}
                >
                  {col.label}
                </button>
              ))}
            </div>

            <div className="p-2.5 bg-white border border-[#D4E0DC] rounded-xl max-h-60 overflow-y-auto">
              <div className="grid grid-cols-5 sm:grid-cols-8 md:grid-cols-10 gap-2">
                {pickerSymbolIds.map((symId) => {
                  const isCurrent = symbolMap[activeSymbolPickerLetter] === symId;
                  const usedByOther = Object.entries(symbolMap).find(
                    ([k, v]) =>
                      k !== activeSymbolPickerLetter &&
                      v === symId &&
                      uniqueLettersInText.some((u) => u.char === k)
                  );
                  return (
                    <button
                      key={`pick-${symId}`}
                      type="button"
                      onClick={() =>
                        handleSelectSymbol(activeSymbolPickerLetter, symId)
                      }
                      title={
                        usedByOther
                          ? `${getSymbolLabel(symId)} (actuellement utilisé par ${usedByOther[0]} — sera échangé)`
                          : getSymbolLabel(symId)
                      }
                      className={`p-1.5 rounded-xl border flex flex-col items-center justify-center gap-0.5 transition-transform hover:scale-105 cursor-pointer relative ${
                        isCurrent
                          ? 'bg-[#EEF6F3] border-[#21463A] ring-2 ring-[#21463A]/30'
                          : 'bg-[#FAF6EE]/50 border-[#D4E0DC] hover:border-[#21463A]/50'
                      }`}
                    >
                      <KawaiiSymbolIcon id={symId} size={26} />
                      {usedByOther && (
                        <span className="text-[9px] font-bold text-[#5B7269]">
                          {usedByOther[0]}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 4. APERÇU EN DIRECT */}
      <div className="p-4 sm:p-5 bg-[#FAF6EE] border border-[#D4E0DC] rounded-2xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#21463A]">
            <Sparkles className="w-4 h-4 text-[#C99A3B]" />
            <span>Aperçu en direct de la phrase codée</span>
          </div>
          <span className="text-[11px] text-[#5B7269]">
            Clique sur une case pour basculer entre codée et en clair
          </span>
        </div>

        <div className="flex flex-wrap gap-x-5 gap-y-5 p-4 sm:p-6 bg-transparent rounded-2xl border border-[#D4E0DC] justify-center items-end select-none">
          {words.map((word, wIdx) => (
            <div key={`prev-w-${wIdx}`} className="flex gap-1.5 items-end">
              {word.map((tok, cIdx) => {
                if (!tok.isLetter) {
                  return (
                    <div
                      key={`prev-p-${wIdx}-${cIdx}`}
                      className="flex flex-col items-center justify-end pb-2 font-bold text-[#5B7269] text-lg"
                    >
                      {tok.origUpper}
                    </div>
                  );
                }

                const isCoded = codedLetters.includes(tok.baseLetter);
                const symId = symbolMap[tok.baseLetter];

                return (
                  <button
                    type="button"
                    key={`prev-c-${wIdx}-${cIdx}`}
                    onClick={() => toggleLetterCoded(tok.baseLetter)}
                    title={`${tok.origUpper} (${isCoded ? 'Codée' : 'En clair'})`}
                    className="flex flex-col items-center gap-1 group cursor-pointer"
                  >
                    <div className="h-7 flex items-center justify-center group-hover:scale-110 transition-transform">
                      {isCoded ? (
                        <KawaiiSymbolIcon id={symId} size={26} />
                      ) : (
                        <div className="h-7" aria-hidden="true" />
                      )}
                    </div>
                    <div
                      className={`w-8 h-9 sm:w-9 sm:h-10 rounded-xl flex items-center justify-center font-bold text-sm border-2 transition-colors bg-white ${
                        isCoded
                          ? 'text-[#6B8077] border-dashed border-[#C99A3B]'
                          : 'text-[#1D3B31] border-[#21463A]/50'
                      }`}
                    >
                      {isCoded ? '?' : tok.origUpper}
                    </div>
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {/* OFFSCREEN PNG EXPORT CONTAINER (FORMAT A4 / A5) */}
      <div className="overflow-hidden h-0 w-0 opacity-0 pointer-events-none">
        <div
          ref={exportCardRef}
          className={`${
            exportFormat === 'a5'
              ? 'w-[595px] p-5 space-y-4 text-[#1D3B31] bg-transparent'
              : 'w-[800px] p-8 space-y-6 text-[#1D3B31] bg-transparent'
          }`}
          style={{ fontFamily: 'system-ui, -apple-system, sans-serif' }}
        >
          <div className="flex items-center justify-between border-b-2 border-[#21463A] pb-3">
            <div className="flex items-center gap-3">
              <div
                className={`${
                  exportFormat === 'a5' ? 'w-10 h-10' : 'w-12 h-12'
                } rounded-2xl bg-[#EEF6F3] border border-[#D4E0DC] flex items-center justify-center`}
              >
                <KawaiiSymbolIcon
                  id="pine_tree"
                  size={exportFormat === 'a5' ? 26 : 30}
                />
              </div>
              <div>
                <div className="flex items-center gap-2 text-[11px] font-semibold text-[#5B7269]">
                  <span className="uppercase tracking-wider text-[#21463A] font-bold">
                    Sticky & Kawaii
                  </span>
                  <span>·</span>
                  <span>
                    {exportFormat === 'a5' ? 'Format A5 (Carnet)' : 'Format A4'}
                  </span>
                </div>
                <h1
                  className={`${
                    exportFormat === 'a5' ? 'text-xl' : 'text-2xl'
                  } font-bold text-[#1D3B31] leading-tight`}
                >
                  Jeu de la Phrase Codée
                </h1>
              </div>
            </div>
            <div className="text-right">
              <span className="text-xs font-semibold text-[#4B6158]">
                1 Symbole = 1 Lettre
              </span>
              {author && (
                <p className="text-xs font-medium text-[#B82E3D] mt-0.5">
                  {author}
                </p>
              )}
            </div>
          </div>

          <div
            className={`${
              exportFormat === 'a5' ? 'p-2.5 text-[11px]' : 'p-3 text-xs'
            } bg-[#FAF6EE] rounded-xl border border-[#D4E0DC] text-[#2A4239]`}
          >
            <strong>Consigne :</strong> Remplace chaque symbole par la bonne lettre pour
            reconstituer la phrase secrète.
          </div>

          <div
            className={`${
              exportFormat === 'a5'
                ? 'p-4 gap-x-3.5 gap-y-5 min-h-[140px]'
                : 'p-6 gap-x-5 gap-y-6 min-h-[180px]'
            } bg-transparent rounded-2xl border border-[#D4E0DC] flex flex-wrap justify-center items-end`}
          >
            {words.map((word, wIdx) => (
              <div key={`exp-w-${wIdx}`} className="flex gap-1 items-end">
                {word.map((tok, cIdx) => {
                  if (!tok.isLetter) {
                    return (
                      <div
                        key={`exp-p-${wIdx}-${cIdx}`}
                        className={`flex flex-col items-center justify-end pb-1.5 font-bold text-[#4B6158] ${
                          exportFormat === 'a5' ? 'text-lg' : 'text-xl'
                        }`}
                      >
                        {tok.origUpper}
                      </div>
                    );
                  }
                  const isCoded = codedLetters.includes(tok.baseLetter);
                  return (
                    <div
                      key={`exp-c-${wIdx}-${cIdx}`}
                      className="flex flex-col items-center gap-1"
                    >
                      <div
                        className={`${
                          exportFormat === 'a5' ? 'h-6' : 'h-7'
                        } flex items-center justify-center`}
                      >
                        {isCoded ? (
                          <KawaiiSymbolIcon
                            id={symbolMap[tok.baseLetter]}
                            size={exportFormat === 'a5' ? 22 : 26}
                          />
                        ) : (
                          <span className="inline-block w-4" aria-hidden="true" />
                        )}
                      </div>
                      <div
                        className={`${
                          exportFormat === 'a5'
                            ? 'w-7 h-8 text-sm'
                            : 'w-8 h-9 text-base'
                        } bg-white rounded-lg border border-[#1D3B31]/40 border-b-2 border-b-[#1D3B31] flex items-center justify-center font-bold text-[#1D3B31]`}
                      >
                        {isCoded ? '' : tok.origUpper}
                      </div>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>

          <div
            className={`${
              exportFormat === 'a5' ? 'p-3 space-y-2' : 'p-4 space-y-2.5'
            } bg-[#FAF6EE] rounded-2xl border border-[#D4E0DC]`}
          >
            <span className="text-xs font-bold uppercase text-[#1D3B31] tracking-wider block">
              Tableau de correspondance ({codedLetters.length} symboles) :
            </span>
            <div
              className={`grid ${
                exportFormat === 'a5' ? 'grid-cols-5 gap-1.5' : 'grid-cols-6 gap-2'
              }`}
            >
              {codedLetters.map((letter) => (
                <div
                  key={`exp-leg-${letter}`}
                  className={`${
                    exportFormat === 'a5' ? 'p-1.5' : 'p-2'
                  } bg-white rounded-xl border border-[#D4E0DC] flex items-center justify-between gap-1`}
                >
                  <KawaiiSymbolIcon
                    id={symbolMap[letter]}
                    size={exportFormat === 'a5' ? 22 : 26}
                  />
                  <span className="text-xs font-bold text-[#7A8F86]">=</span>
                  <div
                    className={`${
                      exportFormat === 'a5' ? 'w-5 h-5' : 'w-6 h-6'
                    } border-b-2 border-[#1D3B31]`}
                  />
                </div>
              ))}
            </div>
          </div>

          {showHiddenLettersClue && codedLetters.length > 0 && (
            <div
              className={`${
                exportFormat === 'a5' ? 'p-2.5 space-y-1.5' : 'p-3.5 space-y-2'
              } bg-[#EEF6F3] rounded-2xl border border-[#D4E0DC]`}
            >
              <span className="text-[11px] font-bold uppercase text-[#21463A] tracking-wider block">
                Lettres à retrouver dans la phrase ({codedLetters.length})
              </span>
              <div className="flex flex-wrap gap-1.5 items-center">
                {[...codedLetters].sort().map((letter) => (
                  <span
                    key={`exp-clue-${letter}`}
                    className={`${
                      exportFormat === 'a5'
                        ? 'w-6 h-6 text-[11px]'
                        : 'w-7 h-7 text-xs'
                    } rounded-lg bg-white border border-[#D4E0DC] font-bold text-[#1D3B31] flex items-center justify-center`}
                  >
                    {letter}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="text-center pt-2 border-t border-[#D4E0DC] text-[10px] font-medium text-[#5B7269]">
            Sticky & Kawaii · Salon de jeux · Format {exportFormat.toUpperCase()}
          </div>
        </div>
      </div>
    </div>
  );
};
