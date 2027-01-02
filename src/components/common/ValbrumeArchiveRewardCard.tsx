import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import * as pdfjsLib from 'pdfjs-dist';
import {
  Download,
  Eye,
  FileText,
  Loader2,
  Lock,
  X,
  ZoomIn,
  ZoomOut,
  AlertCircle,
} from 'lucide-react';
import { MemberArchiveReward } from '../../types';
import { fetchProtectedArchiveBlob } from '../../utils/archiveRewardsClient';

if (typeof window !== 'undefined' && pdfjsLib.GlobalWorkerOptions) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.js';
}

interface ValbrumeArchiveRewardCardProps {
  reward: MemberArchiveReward;
  isAdmin?: boolean;
  onRewardUpdated?: (updated: MemberArchiveReward) => void;
  compact?: boolean;
  autoOpenViewer?: boolean;
}

export const ValbrumeArchiveRewardCard: React.FC<ValbrumeArchiveRewardCardProps> = ({
  reward,
  compact = false,
  autoOpenViewer = false,
}) => {
  const [hasPng, setHasPng] = useState<boolean>(Boolean(reward.hasPng));
  const [hasPdf, setHasPdf] = useState<boolean>(Boolean(reward.hasPdf));
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [pdfBytes, setPdfBytes] = useState<ArrayBuffer | null>(null);
  const [pdfNumPages, setPdfNumPages] = useState<number>(0);
  const [renderingPdf, setRenderingPdf] = useState<boolean>(false);
  const [loadingPreview, setLoadingPreview] = useState<boolean>(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [downloadingPdf, setDownloadingPdf] = useState<boolean>(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [showViewer, setShowViewer] = useState<boolean>(false);
  const [zoomed, setZoomed] = useState<boolean>(false);
  const pdfContainerRef = useRef<HTMLDivElement | null>(null);
  const viewerScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setHasPng(Boolean(reward.hasPng));
    setHasPdf(Boolean(reward.hasPdf));
  }, [reward.id, reward.hasPng, reward.hasPdf]);

  useEffect(() => {
    let active = true;
    let createdUrl: string | null = null;

    if (!hasPng) {
      setPreviewUrl(null);
      setPreviewError(null);
      setLoadingPreview(false);
      return;
    }

    setLoadingPreview(true);
    setPreviewError(null);

    fetchProtectedArchiveBlob(reward.id, 'png')
      .then((blob) => {
        if (!active) return;
        createdUrl = URL.createObjectURL(blob);
        setPreviewUrl(createdUrl);
      })
      .catch((err: any) => {
        if (!active) return;
        setPreviewError(err?.message || 'Aperçu indisponible.');
      })
      .finally(() => {
        if (active) setLoadingPreview(false);
      });

    return () => {
      active = false;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [reward.id, hasPng]);

  useEffect(() => {
    if (!showViewer) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowViewer(false);
        setZoomed(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showViewer]);

  // Render PDF bytes directly onto canvas pages inside the popup (never triggers download)
  useEffect(() => {
    if (!showViewer || previewUrl || !pdfBytes) return;
    let cancelled = false;
    let loadingTask: pdfjsLib.PDFDocumentLoadingTask | null = null;
    setRenderingPdf(true);

    const renderPages = async () => {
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

        const viewportWidth =
          viewerScrollRef.current?.clientWidth ||
          (typeof window !== 'undefined' ? window.innerWidth : 700);
        const pad = viewportWidth < 640 ? 24 : 64;
        const baseWidth = Math.max(260, Math.min(860, viewportWidth - pad));
        const zoomFactor = zoomed ? 1.6 : 1;
        const deviceDpr = Math.min(window.devicePixelRatio || 1, 2);

        const fragment = document.createDocumentFragment();
        for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum++) {
          if (cancelled) return;
          const page = await pdfDoc.getPage(pageNum);
          if (cancelled) return;

          const baseViewport = page.getViewport({ scale: 1 });
          const fitScale = (baseWidth / baseViewport.width) * zoomFactor;
          const viewport = page.getViewport({ scale: fitScale });
          const maxDim = Math.max(viewport.width, viewport.height, 1);
          const effectiveDpr = Math.min(deviceDpr, 4096 / maxDim);

          const wrapper = document.createElement('div');
          wrapper.className =
            'bg-white rounded-xl shadow-xl border border-white/20 overflow-hidden mx-auto';
          wrapper.style.width = `${Math.floor(viewport.width)}px`;

          if (pdfDoc.numPages > 1) {
            const badge = document.createElement('div');
            badge.className =
              'px-3 py-1.5 bg-[#F3F8F6] border-b border-[#D4E0DC] text-xs font-semibold text-[#21463A]';
            badge.textContent = `Page ${pageNum} / ${pdfDoc.numPages}`;
            wrapper.appendChild(badge);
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
          wrapper.appendChild(canvas);
          fragment.appendChild(wrapper);
        }

        if (!cancelled && pdfContainerRef.current) {
          pdfContainerRef.current.innerHTML = '';
          pdfContainerRef.current.appendChild(fragment);
        }
      } catch (err: any) {
        if (!cancelled) {
          setActionError(err?.message || 'Impossible d’afficher l’aperçu du PDF.');
        }
      } finally {
        if (!cancelled) setRenderingPdf(false);
      }
    };

    void renderPages();
    return () => {
      cancelled = true;
      if (loadingTask) {
        void loadingTask.destroy();
      }
    };
  }, [showViewer, previewUrl, pdfBytes, zoomed]);

  const handleOpenViewer = async () => {
    setActionError(null);
    if (!hasPng && hasPdf) {
      if (pdfBytes) {
        setZoomed(false);
        setShowViewer(true);
        return;
      }
      try {
        setLoadingPreview(true);
        const blob = await fetchProtectedArchiveBlob(reward.id, 'pdf');
        const buf = await blob.arrayBuffer();
        setPdfBytes(buf);
        setZoomed(false);
        setShowViewer(true);
      } catch (err: any) {
        setActionError(err?.message || 'Impossible d’ouvrir le document.');
      } finally {
        setLoadingPreview(false);
      }
      return;
    }
    if (previewUrl) {
      setZoomed(false);
      setShowViewer(true);
      return;
    }
    try {
      setLoadingPreview(true);
      const blob = await fetchProtectedArchiveBlob(reward.id, 'png');
      const nextUrl = URL.createObjectURL(blob);
      setPreviewUrl(nextUrl);
      setHasPng(true);
      setZoomed(false);
      setShowViewer(true);
    } catch (err: any) {
      setActionError(err?.message || 'Impossible d’ouvrir le document.');
    } finally {
      setLoadingPreview(false);
    }
  };

  useEffect(() => {
    if (!autoOpenViewer) return;
    if (hasPng || hasPdf) {
      void handleOpenViewer();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoOpenViewer, reward.id]);

  const handleDownloadPdf = async () => {
    if (downloadingPdf) return;
    setActionError(null);
    setDownloadingPdf(true);
    try {
      const blob = await fetchProtectedArchiveBlob(reward.id, 'pdf');
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download =
        reward.id === 'valbrume-janvier-rapport-1932'
          ? 'Valbrume_Rapport_enquete_1932.pdf'
          : 'plans-retrouves-moulin-valbrume.pdf';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
    } catch (err: any) {
      setActionError(err?.message || 'Téléchargement impossible pour le moment.');
    } finally {
      setDownloadingPdf(false);
    }
  };

  const awardedDateLabel = new Date(reward.awardedAt || Date.now()).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return (
    <div
      className={
        compact
          ? 'rounded-2xl border border-[#D4E0DC] bg-white overflow-hidden shadow-xs transition-shadow hover:shadow-sm'
          : 'rounded-2xl border border-[#D4E0DC] bg-white overflow-hidden shadow-xs'
      }
    >
      {!compact && (
        <div className="px-4 sm:px-6 py-3.5 bg-[#21463A] text-white flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <FileText className="w-4 h-4 text-[#F3D27A] shrink-0" />
            <h3 className="font-editorial text-sm sm:text-base font-semibold truncate">
              {reward.title}
            </h3>
          </div>
          <span className="font-postal-mono text-[10px] sm:text-[11px] text-[#F3D27A] whitespace-nowrap shrink-0">
            {reward.editionLabel} · Obtenu le {awardedDateLabel}
          </span>
        </div>
      )}

      <div className={compact ? 'p-4 space-y-3.5' : 'p-4 sm:p-6 space-y-5'}>
        {/* Compact visual header with thumbnail or illustrated PDF sheet */}
        {compact ? (
          <div className="flex items-center gap-3.5">
            {loadingPreview ? (
              <div className="w-16 h-20 rounded-xl border border-[#D4E0DC] bg-[#F3F8F6] flex items-center justify-center shrink-0">
                <Loader2 className="w-5 h-5 animate-spin text-[#21463A]" />
              </div>
            ) : previewUrl ? (
              <button
                type="button"
                onClick={handleOpenViewer}
                aria-label="Agrandir le document"
                className="group relative w-16 h-20 rounded-xl overflow-hidden border border-[#D4E0DC] bg-white shrink-0 cursor-zoom-in shadow-xs"
              >
                <img
                  src={previewUrl}
                  alt={reward.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                />
                <span className="absolute bottom-1 right-1 w-5 h-5 rounded-md bg-[#21463A]/85 text-white flex items-center justify-center">
                  <ZoomIn className="w-3 h-3" />
                </span>
              </button>
            ) : hasPdf ? (
              <button
                type="button"
                onClick={handleOpenViewer}
                aria-label="Ouvrir le PDF"
                className="relative w-16 h-20 rounded-xl border border-[#D4E0DC] bg-[#EEF6F3] flex flex-col items-center justify-center gap-1 shrink-0 cursor-pointer hover:border-[#21463A] transition-colors"
              >
                <FileText className="w-6 h-6 text-[#21463A]" />
                <span className="text-[11px] font-extrabold uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#B82E3D] text-white">
                  PDF
                </span>
              </button>
            ) : (
              <div className="w-16 h-20 rounded-xl border border-dashed border-[#D4E0DC] bg-[#FAF6EE] flex items-center justify-center shrink-0">
                <Lock className="w-5 h-5 text-[#6E655B]" />
              </div>
            )}

            <div className="min-w-0 flex-1 space-y-1">
              <p className="font-postal-mono text-xs font-semibold uppercase tracking-[0.06em] text-[#B82E3D]">
                {reward.editionLabel}
              </p>
              <h3 className="font-editorial text-[17px] font-bold text-[#21463A] leading-snug">
                {reward.title}
              </h3>
              <p className="text-sm text-[#5C534A]">
                {previewUrl || hasPdf
                  ? `Obtenu le ${awardedDateLabel}`
                  : previewError || 'En cours de dépôt par la mairie.'}
              </p>
            </div>
          </div>
        ) : loadingPreview ? (
          <div className="h-44 rounded-xl border border-[#D4E0DC] bg-[#F3F8F6] flex flex-col items-center justify-center gap-2 text-xs text-[#6E655B]">
            <Loader2 className="w-5 h-5 animate-spin text-[#21463A]" />
            <span>Chargement sécurisé de l’archive...</span>
          </div>
        ) : previewUrl ? (
          <div className="rounded-xl overflow-hidden border border-[#D4E0DC] bg-white">
            <button
              type="button"
              onClick={handleOpenViewer}
              aria-label="Consulter le document en grand"
              className="group relative block w-full cursor-zoom-in focus:outline-none focus-visible:ring-2 focus-visible:ring-[#21463A]"
            >
              <img
                src={previewUrl}
                alt={reward.title}
                className="w-full max-h-[420px] object-contain mx-auto transition-transform duration-200 group-hover:scale-[1.01]"
              />
              <span className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#21463A]/85 text-white text-[11px] font-semibold shadow-sm pointer-events-none">
                <ZoomIn className="w-3.5 h-3.5" />
                <span>Agrandir</span>
              </span>
            </button>
          </div>
        ) : hasPdf ? (
          <div className="rounded-xl border border-[#D4E0DC] bg-[#F3F8F6] px-5 py-6 flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left">
            <div className="w-12 h-12 rounded-xl bg-white border border-[#D4E0DC] flex items-center justify-center shrink-0">
              <FileText className="w-6 h-6 text-[#B82E3D]" />
            </div>
            <div className="space-y-1 min-w-0 flex-1">
              <p className="font-editorial text-sm font-bold text-[#21463A]">
                {reward.title} (PDF)
              </p>
              <p className="text-xs text-[#5C534A]">
                Document d’archive authentifié, prêt à être téléchargé dans ta collection personnelle.
              </p>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-[#D4E0DC] bg-[#FAF6EE]/60 p-5 text-center space-y-1.5">
            <Lock className="w-5 h-5 text-[#21463A] mx-auto" />
            <p className="text-xs font-semibold text-[#21463A]">
              {previewError
                ? previewError
                : 'Document d’archive en cours de dépôt par la mairie.'}
            </p>
            <p className="text-[11px] text-[#6E655B]">
              Ta récompense est déjà enregistrée de façon permanente dans ta collection personnelle.
            </p>
          </div>
        )}

        {/* Primary Action Buttons */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleOpenViewer}
            disabled={(!hasPng && !hasPdf) || loadingPreview}
            className={`${
              compact ? 'flex-1 justify-center px-3.5 py-2.5 rounded-full' : 'px-4 py-2.5 rounded-xl'
            } bg-[#21463A] hover:bg-[#19362C] disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-semibold cursor-pointer inline-flex items-center gap-1.5 transition-colors whitespace-nowrap`}
          >
            <Eye className="w-4 h-4 shrink-0" />
            <span>{compact ? 'Consulter' : 'Consulter le document'}</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={!hasPdf || downloadingPdf}
            className={`${
              compact ? 'flex-1 justify-center px-3.5 py-2.5 rounded-full' : 'px-4 py-2.5 rounded-xl'
            } bg-[#B82E3D] hover:bg-[#9B2331] disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-semibold cursor-pointer inline-flex items-center gap-1.5 transition-colors whitespace-nowrap`}
          >
            {downloadingPdf ? (
              <Loader2 className="w-4 h-4 animate-spin shrink-0" />
            ) : (
              <Download className="w-4 h-4 shrink-0" />
            )}
            <span>
              {compact
                ? 'Télécharger PDF'
                : reward.id === 'valbrume-janvier-rapport-1932'
                  ? 'Télécharger le document (PDF)'
                  : 'Télécharger le plan (PDF)'}
            </span>
          </button>
        </div>

        {actionError && (
          <div className="rounded-lg bg-[#FDF3F2] border border-[#E5B8B4] px-3.5 py-2.5 text-xs text-[#7A2334] flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#B82E3D]" />
            <span>{actionError}</span>
          </div>
        )}
      </div>

      {/* Fullscreen Zoomable Lightbox Viewer (PNG or canvas-rendered PDF) */}
      {showViewer &&
        (previewUrl || pdfBytes) &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] bg-black/90 backdrop-blur-xs flex flex-col"
            onClick={() => {
              setShowViewer(false);
              setZoomed(false);
            }}
          >
            <div
              className="flex items-center justify-between px-4 sm:px-6 py-3 bg-black/60 text-white border-b border-white/15 shrink-0"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="min-w-0">
                <p className="font-editorial text-sm sm:text-base font-semibold truncate">
                  {reward.title}
                </p>
                <p className="text-xs text-white/75">
                  {reward.editionLabel}
                  {!previewUrl && pdfNumPages > 0 ? ` · ${pdfNumPages} page${pdfNumPages > 1 ? 's' : ''}` : ''}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setZoomed((z) => !z)}
                  className="px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {zoomed ? <ZoomOut className="w-4 h-4" /> : <ZoomIn className="w-4 h-4" />}
                  <span>{zoomed ? 'Ajuster' : 'Zoomer'}</span>
                </button>
                {hasPdf && (
                  <button
                    type="button"
                    onClick={handleDownloadPdf}
                    className="px-3 py-1.5 rounded-lg bg-[#B82E3D] hover:bg-[#9B2331] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span className="hidden sm:inline">Télécharger PDF</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setShowViewer(false);
                    setZoomed(false);
                  }}
                  aria-label="Fermer"
                  className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div
              ref={viewerScrollRef}
              className={`flex-1 overflow-auto p-3 sm:p-6 flex flex-col ${
                zoomed ? 'items-start' : 'items-center'
              }`}
              onClick={(e) => e.stopPropagation()}
            >
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt={reward.title}
                  onClick={() => setZoomed((z) => !z)}
                  className={
                    zoomed
                      ? 'max-w-none w-[160%] sm:w-[130%] h-auto bg-white rounded-lg shadow-2xl cursor-zoom-out'
                      : 'max-w-full max-h-[85vh] object-contain bg-white rounded-lg shadow-2xl cursor-zoom-in'
                  }
                />
              ) : (
                <div className="w-full flex flex-col items-center gap-4">
                  {renderingPdf && (
                    <div className="py-12 flex items-center gap-2 text-white text-sm">
                      <Loader2 className="w-5 h-5 animate-spin" />
                      <span>Chargement de l’aperçu…</span>
                    </div>
                  )}
                  <div
                    ref={pdfContainerRef}
                    onClick={() => setZoomed((z) => !z)}
                    className={`flex flex-col gap-5 ${
                      zoomed ? 'cursor-zoom-out' : 'cursor-zoom-in'
                    }`}
                  />
                </div>
              )}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
