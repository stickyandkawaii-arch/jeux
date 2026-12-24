import React, { useEffect, useRef, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import * as pdfjsLib from 'pdfjs-dist';
import {
  X,
  Download,
  ZoomIn,
  ZoomOut,
  FileText,
  AlertCircle,
  Loader2,
  ExternalLink,
  Music,
  Layers,
  Monitor,
} from 'lucide-react';
import { PostResultPage } from '../../types';
import { resolveRewardFile } from '../../utils/rewardFiles';

// Configure stable PDF.js worker from public folder
if (typeof window !== 'undefined' && pdfjsLib.GlobalWorkerOptions) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.js';
}

interface RewardPreviewModalProps {
  resultPage: PostResultPage;
  onClose: () => void;
  onDownload: () => Promise<void> | void;
  isDownloading?: boolean;
}

export const RewardPreviewModal: React.FC<RewardPreviewModalProps> = ({
  resultPage,
  onClose,
  onDownload,
  isDownloading = false,
}) => {
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [mimeType, setMimeType] = useState<string>('application/octet-stream');
  const [fileName, setFileName] = useState<string>(
    resultPage.rewardFileName || 'recompense-mail-club'
  );
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [externalUrl, setExternalUrl] = useState<string | null>(null);
  const [textContent, setTextContent] = useState<string | null>(null);
  const [pdfBytes, setPdfBytes] = useState<ArrayBuffer | null>(null);
  const [pdfNumPages, setPdfNumPages] = useState<number>(0);
  const [zoom, setZoom] = useState<number>(1);
  const [renderMode, setRenderMode] = useState<'canvas' | 'native'>('canvas');
  const [isRenderingCanvas, setIsRenderingCanvas] = useState<boolean>(false);

  const pdfContainerRef = useRef<HTMLDivElement | null>(null);
  const viewerScrollRef = useRef<HTMLDivElement | null>(null);
  const pendingFocusRef = useRef<{ rx: number; ry: number; reset?: boolean } | null>(null);

  // Close on Escape
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  // Load and resolve reward file binary cleanly
  useEffect(() => {
    let active = true;
    let createdUrl: string | null = null;

    const load = async () => {
      setLoading(true);
      setError(null);
      setObjectUrl(null);
      setExternalUrl(null);
      setTextContent(null);
      setPdfBytes(null);
      setPdfNumPages(0);
      setZoom(1);
      setRenderMode('canvas');

      try {
        const resolved = await resolveRewardFile(resultPage);
        if (!active) return;

        setFileName(resolved.fileName);
        setMimeType(resolved.mimeType);

        if (resolved.externalUrl) {
          setExternalUrl(resolved.externalUrl);
          return;
        }

        if (!resolved.blob) {
          throw new Error('Aucun contenu exploitable trouvé.');
        }

        const isPdf =
          resolved.mimeType === 'application/pdf' ||
          resolved.fileName.toLowerCase().endsWith('.pdf');
        const isText =
          resolved.mimeType.startsWith('text/plain') ||
          resolved.fileName.toLowerCase().endsWith('.txt');

        createdUrl = URL.createObjectURL(resolved.blob);
        setObjectUrl(createdUrl);

        if (isPdf) {
          const buf = await resolved.blob.arrayBuffer();
          if (!active) return;
          setPdfBytes(buf);
        } else if (isText) {
          const txt = await resolved.blob.text();
          if (!active) return;
          setTextContent(txt);
        }
      } catch (err: any) {
        if (!active) return;
        setError(err?.message || 'Impossible d’afficher cet aperçu.');
      } finally {
        if (active) setLoading(false);
      }
    };

    load();

    return () => {
      active = false;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [resultPage]);

  // Scroll helper to keep the tapped area centered after zooming
  const applyPendingFocusScroll = useCallback(() => {
    const focus = pendingFocusRef.current;
    const scroller = viewerScrollRef.current;
    if (!focus || !scroller) return;
    pendingFocusRef.current = null;

    if (focus.reset) {
      scroller.scrollTo({ left: 0, top: 0, behavior: 'smooth' });
      return;
    }

    const targetLeft = Math.max(0, focus.rx * scroller.scrollWidth - scroller.clientWidth / 2);
    const targetTop = Math.max(0, focus.ry * scroller.scrollHeight - scroller.clientHeight / 2);
    scroller.scrollTo({ left: targetLeft, top: targetTop, behavior: 'auto' });
  }, []);

  // Toggle zoom smoothly when clicking/tapping directly on the document
  const handleToggleTapZoom = useCallback(
    (e?: React.MouseEvent<HTMLElement>) => {
      const scroller = viewerScrollRef.current;
      if (zoom > 1.05) {
        pendingFocusRef.current = { rx: 0, ry: 0, reset: true };
        setZoom(1);
      } else {
        if (e && scroller) {
          const rect = scroller.getBoundingClientRect();
          const clickX = e.clientX - rect.left + scroller.scrollLeft;
          const clickY = e.clientY - rect.top + scroller.scrollTop;
          const rx = scroller.scrollWidth > 0 ? clickX / scroller.scrollWidth : 0.5;
          const ry = scroller.scrollHeight > 0 ? clickY / scroller.scrollHeight : 0.3;
          pendingFocusRef.current = { rx, ry };
        } else {
          pendingFocusRef.current = { rx: 0.5, ry: 0.2 };
        }
        setZoom(1.85);
      }
    },
    [zoom]
  );

  // Render PDF pages onto crisp canvases via pdfjs-dist
  useEffect(() => {
    if (!pdfBytes || renderMode !== 'canvas') return;
    let cancelled = false;
    let loadingTask: pdfjsLib.PDFDocumentLoadingTask | null = null;

    setIsRenderingCanvas(true);

    const renderPdf = async () => {
      try {
        const container = pdfContainerRef.current;
        if (!container) return;

        loadingTask = pdfjsLib.getDocument({
          data: new Uint8Array(pdfBytes.slice(0)),
          cMapUrl: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/cmaps/',
          cMapPacked: true,
        });

        const pdfDoc = await loadingTask.promise;
        if (cancelled) return;

        setPdfNumPages(pdfDoc.numPages);

        // Measure the stable scroll viewport width (never inflated by zoomed child width)
        const viewportClientWidth =
          viewerScrollRef.current?.clientWidth ||
          (typeof window !== 'undefined' ? window.innerWidth : 600);
        const horizontalPadding = viewportClientWidth < 640 ? 16 : 40;
        const baseWidth = Math.max(260, Math.min(840, viewportClientWidth - horizontalPadding));
        const deviceDpr = Math.min(window.devicePixelRatio || 1, 2);

        const fragment = document.createDocumentFragment();

        for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum++) {
          if (cancelled) return;
          const page = await pdfDoc.getPage(pageNum);
          if (cancelled) return;

          const baseViewport = page.getViewport({ scale: 1 });
          const fitScale = (baseWidth / baseViewport.width) * zoom;
          const viewport = page.getViewport({ scale: fitScale });

          // Keep canvas backing store within mobile Safari safe memory bounds
          const maxDim = Math.max(viewport.width, viewport.height, 1);
          const effectiveDpr = Math.min(deviceDpr, 4096 / maxDim);

          const pageWrapper = document.createElement('div');
          pageWrapper.className =
            'bg-white rounded-xl shadow-md border border-[#E5DDD0] overflow-hidden mx-auto select-none';
          pageWrapper.style.width = `${Math.floor(viewport.width)}px`;

          // Add a subtle page number badge on multi-page docs
          if (pdfDoc.numPages > 1) {
            const pageBadge = document.createElement('div');
            pageBadge.className =
              'px-3 py-1 bg-[#FAF7F2] border-b border-[#E5DDD0] text-[10px] font-mono text-[#6E655B] flex justify-between items-center';
            pageBadge.innerHTML = `<span>Page ${pageNum} / ${pdfDoc.numPages}</span>`;
            pageWrapper.appendChild(pageBadge);
          }

          const canvas = document.createElement('canvas');
          canvas.width = Math.floor(viewport.width * effectiveDpr);
          canvas.height = Math.floor(viewport.height * effectiveDpr);
          canvas.style.width = `${Math.floor(viewport.width)}px`;
          canvas.style.height = `${Math.floor(viewport.height)}px`;
          canvas.className = 'block';

          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.setTransform(effectiveDpr, 0, 0, effectiveDpr, 0, 0);
            await page.render({ canvasContext: ctx, viewport }).promise;
          }

          pageWrapper.appendChild(canvas);
          fragment.appendChild(pageWrapper);
        }

        if (!cancelled) {
          container.replaceChildren(fragment);
          setIsRenderingCanvas(false);
          requestAnimationFrame(() => {
            applyPendingFocusScroll();
          });
        }
      } catch (err: any) {
        console.warn('[PDF] Erreur rendu canvas, bascule automatique sur vue native:', err);
        if (!cancelled) {
          setIsRenderingCanvas(false);
          // Automatically fallback to native viewer if canvas fails
          setRenderMode('native');
        }
      }
    };

    // Small delay to allow container dimensions to settle in modal animation
    const timer = setTimeout(() => {
      renderPdf();
    }, 30);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      if (loadingTask) {
        loadingTask.destroy().catch(() => {});
      }
    };
  }, [pdfBytes, zoom, renderMode, applyPendingFocusScroll]);

  // Apply focal scroll after image zoom changes
  useEffect(() => {
    if (pdfBytes) return;
    const raf = requestAnimationFrame(() => {
      applyPendingFocusScroll();
    });
    return () => cancelAnimationFrame(raf);
  }, [zoom, pdfBytes, applyPendingFocusScroll]);

  const isPdf =
    mimeType === 'application/pdf' || fileName.toLowerCase().endsWith('.pdf');
  const isImage =
    mimeType.startsWith('image/') ||
    /\.(png|jpe?g|webp|gif|svg)$/i.test(fileName);
  const isAudio =
    mimeType.startsWith('audio/') || /\.(mp3|wav|ogg)$/i.test(fileName);
  const canZoom =
    !loading && !error && Boolean(objectUrl) && ((isPdf && renderMode === 'canvas') || isImage);

  const modalMarkup = (
    <div
      className="fixed inset-0 z-[120] bg-[#1E1B18]/80 backdrop-blur-xs flex items-center justify-center p-0 sm:p-4 md:p-6 font-postal-sans"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reward-preview-title"
      onClick={onClose}
    >
      <div
        className="bg-[#FAF7F2] sm:border sm:border-[#E5DDD0] rounded-none sm:rounded-2xl w-full max-w-5xl h-[100dvh] sm:h-auto sm:max-h-[92dvh] flex flex-col shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Header */}
        <div className="bg-white border-b border-[#E5DDD0] px-3 sm:px-5 py-2.5 sm:py-3 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2 shrink-0">
          <div className="flex items-center justify-between gap-2 min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-[#FAF4EA] border border-[#DFC9AE] flex items-center justify-center text-[#C83E4D] shrink-0">
                <FileText className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h3
                  id="reward-preview-title"
                  className="text-xs sm:text-sm font-bold text-[#1E1B18] truncate max-w-[230px] sm:max-w-xs md:max-w-md"
                >
                  {fileName}
                </h3>
                <p className="text-[10px] sm:text-[11px] text-[#6E655B] font-postal-mono">
                  {isPdf
                    ? `Document PDF${pdfNumPages > 0 ? ` · ${pdfNumPages} page${pdfNumPages > 1 ? 's' : ''}` : ''}`
                    : isImage
                      ? 'Image / Illustration'
                      : isAudio
                        ? 'Fichier audio'
                        : 'Aperçu du document'}
                </p>
              </div>
            </div>

            {/* Close button kept visible at top-right on mobile */}
            <button
              type="button"
              onClick={onClose}
              className="lg:hidden p-1.5 rounded-lg border border-[#E5DDD0] bg-white hover:bg-[#FAF7F2] text-[#37322D] cursor-pointer shrink-0"
              aria-label="Fermer l’aperçu"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Action Toolbar */}
          <div className="flex items-center justify-between lg:justify-end gap-1.5 sm:gap-2 flex-wrap">
            {/* Mode switch for PDF (Canvas HD vs Native Viewer) */}
            {isPdf && objectUrl && !loading && !error && (
              <button
                type="button"
                onClick={() => setRenderMode((m) => (m === 'canvas' ? 'native' : 'canvas'))}
                className="px-2.5 py-1.5 rounded-lg border border-[#E5DDD0] bg-white hover:bg-[#FAF7F2] text-[#37322D] text-xs font-semibold cursor-pointer hidden md:inline-flex items-center gap-1.5"
                title={renderMode === 'canvas' ? 'Afficher dans la visionneuse native' : 'Afficher en mode pages HD'}
              >
                {renderMode === 'canvas' ? (
                  <>
                    <Monitor className="w-3.5 h-3.5 text-[#6E655B]" />
                    <span>Vue standard</span>
                  </>
                ) : (
                  <>
                    <Layers className="w-3.5 h-3.5 text-[#C83E4D]" />
                    <span>Vue HD</span>
                  </>
                )}
              </button>
            )}

            {/* Zoom controls visible on smartphone and desktop for PDF canvas & images */}
            {canZoom && (
              <div className="flex items-center bg-[#FAF7F2] border border-[#E5DDD0] rounded-lg p-0.5">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.75, +(z - 0.25).toFixed(2)))}
                  disabled={zoom <= 0.75}
                  className="p-1.5 rounded-md text-[#37322D] hover:bg-white disabled:opacity-40 cursor-pointer"
                  title="Dézoomer"
                  aria-label="Dézoomer"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    pendingFocusRef.current = { rx: 0, ry: 0, reset: true };
                    setZoom(1);
                  }}
                  className="px-1.5 py-0.5 text-[11px] font-postal-mono font-semibold text-[#37322D] hover:bg-white rounded cursor-pointer min-w-[38px] text-center"
                  title="Réinitialiser le zoom à 100%"
                >
                  {Math.round(zoom * 100)}%
                </button>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(2.5, +(z + 0.25).toFixed(2)))}
                  disabled={zoom >= 2.5}
                  className="p-1.5 rounded-md text-[#37322D] hover:bg-white disabled:opacity-40 cursor-pointer"
                  title="Zoomer"
                  aria-label="Zoomer"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <div className="flex items-center gap-1.5">
              {/* Open in new tab */}
              {objectUrl && (
                <a
                  href={objectUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-1.5 sm:p-2 rounded-lg border border-[#E5DDD0] bg-white hover:bg-[#FAF7F2] text-[#37322D] cursor-pointer"
                  title="Ouvrir en plein écran dans un nouvel onglet"
                  aria-label="Ouvrir dans un nouvel onglet"
                >
                  <ExternalLink className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </a>
              )}

              {/* Download button */}
              <button
                type="button"
                onClick={onDownload}
                disabled={isDownloading}
                className="px-2.5 sm:px-3.5 py-1.5 sm:py-2 bg-[#C83E4D] hover:bg-[#A9313F] disabled:opacity-60 text-white text-[11px] sm:text-xs font-semibold rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
              >
                {isDownloading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                <span>Télécharger</span>
              </button>

              {/* Desktop close button */}
              <button
                type="button"
                onClick={onClose}
                className="hidden lg:inline-flex p-2 rounded-lg border border-[#E5DDD0] bg-white hover:bg-[#FAF7F2] text-[#37322D] cursor-pointer"
                aria-label="Fermer l’aperçu"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Quick tap-to-zoom hint strip for PDF & images */}
        {canZoom && (
          <div className="bg-[#F5EFE6] border-b border-[#E5DDD0] px-3 py-1.5 flex items-center justify-center shrink-0">
            <button
              type="button"
              onClick={() => handleToggleTapZoom()}
              className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#5C534A] hover:text-[#1E1B18] cursor-pointer"
            >
              {zoom > 1.05 ? (
                <>
                  <ZoomOut className="w-3.5 h-3.5 text-[#C83E4D]" />
                  <span>Glisse pour parcourir · Touche le document pour revenir à 100%</span>
                </>
              ) : (
                <>
                  <ZoomIn className="w-3.5 h-3.5 text-[#C83E4D]" />
                  <span>Touche le document pour zoomer et mieux lire</span>
                </>
              )}
            </button>
          </div>
        )}

        {/* Viewer Body */}
        <div
          ref={viewerScrollRef}
          className="flex-1 overflow-auto touch-pan-x touch-pan-y p-2 sm:p-5 md:p-6 bg-[#FAF7F2]"
        >
          {loading ? (
            <div className="py-24 flex flex-col items-center justify-center gap-3 text-[#6E655B]">
              <Loader2 className="w-8 h-8 animate-spin text-[#C83E4D]" />
              <p className="text-sm font-medium">Chargement de ton document…</p>
            </div>
          ) : error ? (
            <div className="max-w-md mx-auto my-12 bg-white border border-[#FECACA] rounded-2xl p-6 text-center space-y-4 shadow-sm">
              <AlertCircle className="w-9 h-9 text-[#C83E4D] mx-auto" />
              <div className="space-y-1">
                <p className="text-sm font-bold text-[#1E1B18]">Aperçu indisponible</p>
                <p className="text-xs text-[#5C534A] leading-relaxed">{error}</p>
              </div>
              <button
                type="button"
                onClick={onDownload}
                className="px-5 py-2.5 bg-[#C83E4D] hover:bg-[#A9313F] text-white text-xs font-semibold rounded-xl cursor-pointer inline-flex items-center gap-2"
              >
                <Download className="w-4 h-4" />
                <span>Télécharger le fichier</span>
              </button>
            </div>
          ) : isPdf && objectUrl ? (
            <div className="min-h-[400px] w-full">
              {renderMode === 'canvas' ? (
                <>
                  {isRenderingCanvas && (
                    <div className="py-3 flex items-center justify-center gap-2 text-xs text-[#6E655B] sticky left-0">
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[#C83E4D]" />
                      <span>Ajustement de la netteté…</span>
                    </div>
                  )}
                  <div
                    ref={pdfContainerRef}
                    onClick={handleToggleTapZoom}
                    title={zoom > 1.05 ? 'Cliquer pour revenir à 100%' : 'Cliquer pour zoomer'}
                    className={`space-y-4 ${
                      zoom > 1.01 ? 'w-max min-w-full cursor-zoom-out' : 'w-full cursor-zoom-in'
                    }`}
                  />
                  {/* Quick fallback toggle constrained cleanly so it never stretches horizontal width */}
                  <div className="mt-5 text-center sticky left-0 w-full max-w-[calc(100vw-2rem)] sm:max-w-full mx-auto px-2">
                    <button
                      type="button"
                      onClick={() => setRenderMode('native')}
                      className="text-xs text-[#6E655B] hover:text-[#C83E4D] underline cursor-pointer"
                    >
                      Des difficultés à afficher ? Basculer vers la visionneuse standard
                    </button>
                  </div>
                </>
              ) : (
                <div className="w-full flex flex-col items-center">
                  <iframe
                    src={objectUrl}
                    className="w-full h-[76vh] rounded-xl border border-[#E5DDD0] bg-white shadow-sm"
                    title={fileName}
                  />
                  <div className="mt-3 text-center">
                    <button
                      type="button"
                      onClick={() => setRenderMode('canvas')}
                      className="text-xs text-[#6E655B] hover:text-[#C83E4D] underline cursor-pointer"
                    >
                      Revenir à l’affichage page par page HD
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : isImage && objectUrl ? (
            <div className={zoom !== 1 ? 'w-max min-w-full min-h-[300px]' : 'w-full min-h-[300px]'}>
              <img
                src={objectUrl}
                alt={fileName}
                onClick={handleToggleTapZoom}
                title={zoom > 1.05 ? 'Cliquer pour revenir à 100%' : 'Cliquer pour zoomer'}
                style={
                  zoom !== 1
                    ? {
                        width: `${Math.round(
                          Math.max(
                            260,
                            Math.min(
                              840,
                              (viewerScrollRef.current?.clientWidth ||
                                (typeof window !== 'undefined' ? window.innerWidth - 20 : 600)) - 24
                            )
                          ) * zoom
                        )}px`,
                        maxWidth: 'none',
                      }
                    : undefined
                }
                className={`rounded-xl border border-[#E5DDD0] bg-white shadow-sm mx-auto block select-none ${
                  zoom === 1 ? 'max-w-full h-auto' : 'h-auto'
                } ${zoom > 1.05 ? 'cursor-zoom-out' : 'cursor-zoom-in'}`}
              />
            </div>
          ) : isAudio && objectUrl ? (
            <div className="max-w-md mx-auto my-12 bg-white border border-[#E5DDD0] rounded-2xl p-8 text-center space-y-5 shadow-xs">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-[#FAF4EA] border border-[#DFC9AE] flex items-center justify-center text-[#C83E4D]">
                <Music className="w-7 h-7" />
              </div>
              <p className="text-sm font-bold text-[#1E1B18]">{fileName}</p>
              <audio controls src={objectUrl} className="w-full" />
            </div>
          ) : textContent !== null ? (
            <div className="max-w-3xl mx-auto bg-white border border-[#E5DDD0] rounded-xl p-6 shadow-xs">
              <pre className="whitespace-pre-wrap font-postal-mono text-xs sm:text-sm text-[#1E1B18] leading-relaxed">
                {textContent}
              </pre>
            </div>
          ) : externalUrl ? (
            <div className="max-w-md mx-auto my-12 bg-white border border-[#E5DDD0] rounded-2xl p-8 text-center space-y-4 shadow-xs">
              <FileText className="w-10 h-10 text-[#C83E4D] mx-auto" />
              <div className="space-y-1">
                <p className="text-sm font-bold text-[#1E1B18]">{fileName}</p>
                <p className="text-xs text-[#6E655B]">
                  Ce fichier est hébergé sur un lien externe. Tu peux l’ouvrir dans un nouvel onglet.
                </p>
              </div>
              <a
                href={externalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-5 py-2.5 bg-[#C83E4D] hover:bg-[#A9313F] text-white text-xs font-semibold rounded-xl inline-flex items-center gap-2"
              >
                <span>Ouvrir le fichier</span>
                <ExternalLink className="w-4 h-4" />
              </a>
            </div>
          ) : (
            <div className="max-w-md mx-auto my-12 bg-white border border-[#E5DDD0] rounded-2xl p-8 text-center space-y-4 shadow-xs">
              <FileText className="w-10 h-10 text-[#C83E4D] mx-auto" />
              <div className="space-y-1">
                <p className="text-sm font-bold text-[#1E1B18]">{fileName}</p>
                <p className="text-xs text-[#6E655B]">
                  Ce format de fichier ne peut pas être prévisualisé directement dans le navigateur. Télécharge-le pour l’ouvrir sur ton appareil.
                </p>
              </div>
              <button
                type="button"
                onClick={onDownload}
                className="px-5 py-2.5 bg-[#C83E4D] hover:bg-[#A9313F] text-white text-xs font-semibold rounded-xl cursor-pointer inline-flex items-center gap-2"
              >
                <Download className="w-4 h-4" />
                <span>Télécharger le fichier</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(modalMarkup, document.body);
  }
  return modalMarkup;
};
