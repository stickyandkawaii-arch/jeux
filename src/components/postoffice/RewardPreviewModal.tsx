import React, { useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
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
} from 'lucide-react';
import { PostResultPage } from '../../types';
import { resolveRewardFile } from '../../utils/rewardFiles';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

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
  const [loading, setLoading] = useState(true);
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
  const pdfContainerRef = useRef<HTMLDivElement | null>(null);

  // Close on Escape
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  // Load and resolve reward binary cleanly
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

        if (isPdf) {
          const buf = await resolved.blob.arrayBuffer();
          if (!active) return;
          setPdfBytes(buf);
        } else if (isText) {
          const txt = await resolved.blob.text();
          if (!active) return;
          setTextContent(txt);
        } else {
          createdUrl = URL.createObjectURL(resolved.blob);
          setObjectUrl(createdUrl);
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

  // Render PDF pages onto crisp canvases via pdfjs-dist
  useEffect(() => {
    if (!pdfBytes || !pdfContainerRef.current) return;
    let cancelled = false;
    let loadingTask: pdfjsLib.PDFDocumentLoadingTask | null = null;

    const renderPdf = async () => {
      try {
        const container = pdfContainerRef.current;
        if (!container) return;
        container.innerHTML = '';

        loadingTask = pdfjsLib.getDocument({
          data: new Uint8Array(pdfBytes.slice(0)),
        });
        const pdfDoc = await loadingTask.promise;
        if (cancelled) return;

        setPdfNumPages(pdfDoc.numPages);

        const containerWidth = Math.max(280, Math.min(820, container.clientWidth - 24));
        const dpr = Math.min(window.devicePixelRatio || 1, 2);

        for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum++) {
          if (cancelled) return;
          const page = await pdfDoc.getPage(pageNum);
          if (cancelled) return;

          const baseViewport = page.getViewport({ scale: 1 });
          const fitScale = (containerWidth / baseViewport.width) * zoom;
          const viewport = page.getViewport({ scale: fitScale });

          const pageWrapper = document.createElement('div');
          pageWrapper.className =
            'bg-white rounded-xl shadow-md border border-[#E5DDD0] overflow-hidden mx-auto';
          pageWrapper.style.width = `${Math.floor(viewport.width)}px`;

          const canvas = document.createElement('canvas');
          canvas.width = Math.floor(viewport.width * dpr);
          canvas.height = Math.floor(viewport.height * dpr);
          canvas.style.width = `${Math.floor(viewport.width)}px`;
          canvas.style.height = `${Math.floor(viewport.height)}px`;
          canvas.className = 'block';

          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            await page.render({ canvasContext: ctx, viewport, canvas }).promise;
          }

          pageWrapper.appendChild(canvas);
          container.appendChild(pageWrapper);
        }
      } catch (err: any) {
        if (!cancelled) {
          setError(
            'Ce fichier PDF n’a pas pu être affiché dans l’aperçu. Essayez de le télécharger directement.'
          );
        }
      }
    };

    renderPdf();

    return () => {
      cancelled = true;
      if (loadingTask) {
        loadingTask.destroy().catch(() => {});
      }
    };
  }, [pdfBytes, zoom]);

  const isPdf =
    mimeType === 'application/pdf' || fileName.toLowerCase().endsWith('.pdf');
  const isImage =
    mimeType.startsWith('image/') ||
    /\.(png|jpe?g|webp|gif|svg)$/i.test(fileName);
  const isAudio =
    mimeType.startsWith('audio/') || /\.(mp3|wav|ogg)$/i.test(fileName);

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1E1B18]/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 font-postal-sans"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reward-preview-title"
      onClick={onClose}
    >
      <div
        className="bg-[#FAF7F2] border border-[#E5DDD0] rounded-2xl w-full max-w-5xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Header */}
        <div className="bg-white border-b border-[#E5DDD0] px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#FAF4EA] border border-[#DFC9AE] flex items-center justify-center text-[#C83E4D] shrink-0">
              <FileText className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3
                id="reward-preview-title"
                className="text-sm font-bold text-[#1E1B18] truncate"
              >
                {fileName}
              </h3>
              <p className="text-[11px] text-[#6E655B] font-postal-mono">
                {isPdf && pdfNumPages > 0
                  ? `Document PDF · ${pdfNumPages} page${pdfNumPages > 1 ? 's' : ''}`
                  : isImage
                    ? 'Image / Illustration'
                    : isAudio
                      ? 'Fichier audio'
                      : 'Aperçu du document'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {(isPdf || isImage) && !loading && !error && (
              <div className="flex items-center bg-[#FAF7F2] border border-[#E5DDD0] rounded-lg p-0.5">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.6, +(z - 0.15).toFixed(2)))}
                  className="p-1.5 rounded-md text-[#37322D] hover:bg-white cursor-pointer"
                  title="Dézoomer"
                  aria-label="Dézoomer"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <span className="px-2 text-[11px] font-postal-mono font-semibold text-[#37322D]">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(2, +(z + 0.15).toFixed(2)))}
                  className="p-1.5 rounded-md text-[#37322D] hover:bg-white cursor-pointer"
                  title="Zoomer"
                  aria-label="Zoomer"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={onDownload}
              disabled={isDownloading}
              className="px-4 py-2 bg-[#C83E4D] hover:bg-[#A9313F] disabled:opacity-60 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
            >
              {isDownloading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              <span>Télécharger</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg border border-[#E5DDD0] bg-white hover:bg-[#FAF7F2] text-[#37322D] cursor-pointer"
              aria-label="Fermer l’aperçu"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Viewer Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          {loading ? (
            <div className="py-20 flex flex-col items-center justify-center gap-3 text-[#6E655B]">
              <Loader2 className="w-8 h-8 animate-spin text-[#C83E4D]" />
              <p className="text-sm font-medium">Chargement de votre document…</p>
            </div>
          ) : error ? (
            <div className="max-w-md mx-auto my-12 bg-white border border-[#FECACA] rounded-2xl p-6 text-center space-y-4">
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
          ) : isPdf && pdfBytes ? (
            <div ref={pdfContainerRef} className="space-y-4 flex flex-col items-center" />
          ) : isImage && objectUrl ? (
            <div className="flex items-center justify-center min-h-[300px]">
              <img
                src={objectUrl}
                alt={fileName}
                style={{ transform: `scale(${zoom})`, transformOrigin: 'top center' }}
                className="max-w-full rounded-xl border border-[#E5DDD0] bg-white shadow-sm transition-transform"
              />
            </div>
          ) : isAudio && objectUrl ? (
            <div className="max-w-md mx-auto my-12 bg-white border border-[#E5DDD0] rounded-2xl p-8 text-center space-y-5">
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
            <div className="max-w-md mx-auto my-12 bg-white border border-[#E5DDD0] rounded-2xl p-8 text-center space-y-4">
              <FileText className="w-10 h-10 text-[#C83E4D] mx-auto" />
              <div className="space-y-1">
                <p className="text-sm font-bold text-[#1E1B18]">{fileName}</p>
                <p className="text-xs text-[#6E655B]">
                  Ce fichier est hébergé sur un lien externe. Vous pouvez l’ouvrir dans un nouvel onglet.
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
            <div className="max-w-md mx-auto my-12 bg-white border border-[#E5DDD0] rounded-2xl p-8 text-center space-y-4">
              <FileText className="w-10 h-10 text-[#C83E4D] mx-auto" />
              <div className="space-y-1">
                <p className="text-sm font-bold text-[#1E1B18]">{fileName}</p>
                <p className="text-xs text-[#6E655B]">
                  Ce format de fichier ne peut pas être prévisualisé directement dans le navigateur. Téléchargez-le pour l’ouvrir sur votre appareil.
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
};
