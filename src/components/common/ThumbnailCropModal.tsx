import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Crop,
  Loader2,
  Move,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { ThumbnailCropSettings } from '../../types';
import {
  DEFAULT_THUMBNAIL_CROP,
  getThumbnailCropStyle,
  normalizeThumbnailCrop,
} from '../../utils/thumbnailCrop';

interface ThumbnailCropModalProps {
  isOpen: boolean;
  imageUrl: string;
  title?: string;
  aspectClassName?: string;
  aspectLabel?: string;
  initialCrop?: ThumbnailCropSettings | null;
  defaultFallbackPosition?: { x?: number; y?: number };
  onClose: () => void;
  onSave: (crop: ThumbnailCropSettings) => Promise<void> | void;
}

export const ThumbnailCropModal: React.FC<ThumbnailCropModalProps> = ({
  isOpen,
  imageUrl,
  title = 'Recadrer la miniature',
  aspectClassName = 'aspect-square',
  aspectLabel = 'Aperçu réel de la miniature',
  initialCrop,
  defaultFallbackPosition,
  onClose,
  onSave,
}) => {
  const [crop, setCrop] = useState<ThumbnailCropSettings>(() =>
    normalizeThumbnailCrop(initialCrop, defaultFallbackPosition)
  );
  const [isDragging, setIsDragging] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const frameRef = useRef<HTMLDivElement | null>(null);
  const dragStartRef = useRef<{
    clientX: number;
    clientY: number;
    startX: number;
    startY: number;
  } | null>(null);

  const initialX = initialCrop?.x;
  const initialY = initialCrop?.y;
  const initialZoom = initialCrop?.zoom;
  const fallbackX = defaultFallbackPosition?.x;
  const fallbackY = defaultFallbackPosition?.y;

  useEffect(() => {
    if (!isOpen) return;
    setCrop(
      normalizeThumbnailCrop(
        initialX !== undefined || initialY !== undefined || initialZoom !== undefined
          ? { x: initialX, y: initialY, zoom: initialZoom }
          : undefined,
        { x: fallbackX, y: fallbackY }
      )
    );
    setErrorMsg(null);
    setIsDragging(false);
    dragStartRef.current = null;
  }, [isOpen, imageUrl, initialX, initialY, initialZoom, fallbackX, fallbackY]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSaving) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isSaving, onClose]);

  if (!isOpen || !imageUrl) return null;

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isSaving) return;
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture is unsupported
    }
    setIsDragging(true);
    dragStartRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      startX: crop.x,
      startY: crop.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const startState = dragStartRef.current;
    if (!isDragging || !startState || !frameRef.current) return;
    const rect = frameRef.current.getBoundingClientRect();
    const dx = e.clientX - startState.clientX;
    const dy = e.clientY - startState.clientY;
    const nextBaseX = startState.startX;
    const nextBaseY = startState.startY;
    const sensitivity = 115 / Math.max(1, crop.zoom);
    const deltaX = (dx / Math.max(120, rect.width)) * sensitivity;
    const deltaY = (dy / Math.max(120, rect.height)) * sensitivity;

    setCrop((prev) =>
      normalizeThumbnailCrop({
        ...prev,
        x: nextBaseX - deltaX,
        y: nextBaseY - deltaY,
      })
    );
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    setIsDragging(false);
    dragStartRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if capture was already released
    }
  };

  const handleReset = () => {
    setCrop(normalizeThumbnailCrop(DEFAULT_THUMBNAIL_CROP, defaultFallbackPosition));
  };

  const handleSaveClick = async () => {
    setIsSaving(true);
    setErrorMsg(null);
    try {
      await onSave(normalizeThumbnailCrop(crop));
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Impossible d’enregistrer ce cadrage.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1E1B18]/70 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in cursor-pointer"
      onClick={() => {
        if (!isSaving) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="thumbnail-crop-modal-title"
    >
      <div
        className="w-full max-w-md bg-[#FFFDF9] border border-[#E5DDD0] rounded-3xl shadow-2xl overflow-hidden cursor-default"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 bg-[#FAF4EC] border-b border-[#E5DDD0] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#B82E3D] flex items-center gap-1.5">
              <Crop className="w-3.5 h-3.5 shrink-0" />
              <span>Cadrage miniature</span>
            </p>
            <h3
              id="thumbnail-crop-modal-title"
              className="font-editorial text-base sm:text-lg font-bold text-[#21463A] truncate mt-0.5"
            >
              {title}
            </h3>
          </div>
          <button
            type="button"
            disabled={isSaving}
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white hover:bg-[#FAF7F2] border border-[#D6CEC2] text-[#21463A] hover:text-[#B82E3D] flex items-center justify-center cursor-pointer shrink-0 disabled:opacity-40"
            aria-label="Fermer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4">
          <div className="space-y-1.5 text-center">
            <p className="text-[11px] font-semibold text-[#5C534A] inline-flex items-center gap-1.5">
              <Move className="w-3.5 h-3.5 text-[#21463A]" />
              <span>Glisse l’image pour ajuster le cadrage · {aspectLabel}</span>
            </p>
          </div>

          <div
            ref={frameRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className={`relative w-full max-w-[300px] mx-auto ${aspectClassName} overflow-hidden rounded-2xl border-2 ${
              isDragging ? 'border-[#B82E3D]' : 'border-[#D8CFC0]'
            } bg-[#FAF7F2] shadow-inner select-none touch-none ${
              isDragging ? 'cursor-grabbing' : 'cursor-grab'
            }`}
          >
            <img
              src={imageUrl}
              alt={title}
              draggable={false}
              referrerPolicy="no-referrer"
              style={getThumbnailCropStyle(crop)}
              className="w-full h-full object-cover pointer-events-none select-none"
            />
            <div
              className={`pointer-events-none absolute inset-0 transition-opacity duration-150 ${
                isDragging ? 'opacity-80' : 'opacity-35'
              }`}
              aria-hidden="true"
            >
              <div className="absolute inset-x-0 top-1/3 h-px bg-white/75 shadow-2xs" />
              <div className="absolute inset-x-0 top-2/3 h-px bg-white/75 shadow-2xs" />
              <div className="absolute inset-y-0 left-1/3 w-px bg-white/75 shadow-2xs" />
              <div className="absolute inset-y-0 left-2/3 w-px bg-white/75 shadow-2xs" />
            </div>
          </div>

          <div className="bg-[#FAF7F2] border border-[#E5DDD0] rounded-2xl p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-bold text-[#1E1B18]">Zoom</span>
              <span className="font-postal-mono text-xs font-bold text-[#21463A] tabular-nums">
                {Math.round(crop.zoom * 100)}%
              </span>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() =>
                  setCrop((prev) =>
                    normalizeThumbnailCrop({ ...prev, zoom: prev.zoom - 0.1 })
                  )
                }
                className="w-7 h-7 rounded-lg bg-white hover:bg-[#EFEAE1] border border-[#D6CEC2] text-[#37322D] flex items-center justify-center cursor-pointer shrink-0"
                title="Dézoomer"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <input
                type="range"
                min={1}
                max={2.5}
                step={0.02}
                value={crop.zoom}
                onChange={(e) =>
                  setCrop((prev) =>
                    normalizeThumbnailCrop({
                      ...prev,
                      zoom: parseFloat(e.target.value),
                    })
                  )
                }
                className="flex-1 accent-[#21463A] cursor-pointer"
                aria-label="Niveau de zoom"
              />
              <button
                type="button"
                onClick={() =>
                  setCrop((prev) =>
                    normalizeThumbnailCrop({ ...prev, zoom: prev.zoom + 0.1 })
                  )
                }
                className="w-7 h-7 rounded-lg bg-white hover:bg-[#EFEAE1] border border-[#D6CEC2] text-[#37322D] flex items-center justify-center cursor-pointer shrink-0"
                title="Zoomer"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#E5DDD0]/80">
              <div className="flex items-center gap-1.5">
                {[
                  { label: 'Haut', y: 15 },
                  { label: 'Centre', y: 50 },
                  { label: 'Bas', y: 85 },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() =>
                      setCrop((prev) =>
                        normalizeThumbnailCrop({ ...prev, y: preset.y })
                      )
                    }
                    className={`px-2 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors ${
                      Math.abs(crop.y - preset.y) <= 4
                        ? 'bg-[#21463A] border-[#21463A] text-white'
                        : 'bg-white hover:bg-[#EFEAE1] border-[#D6CEC2] text-[#37322D]'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={handleReset}
                className="px-2.5 py-1 rounded-lg bg-white hover:bg-[#EFEAE1] border border-[#D6CEC2] text-[11px] font-semibold text-[#5C534A] inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Réinitialiser</span>
              </button>
            </div>
          </div>

          {errorMsg && (
            <p className="text-xs font-semibold text-[#B82E3D] text-center">
              {errorMsg}
            </p>
          )}
        </div>

        <div className="px-5 py-3.5 bg-[#FAF4EC] border-t border-[#E5DDD0] flex items-center justify-end gap-2">
          <button
            type="button"
            disabled={isSaving}
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-white hover:bg-[#FAF7F2] border border-[#D6CEC2] text-xs font-semibold text-[#37322D] cursor-pointer disabled:opacity-50"
          >
            Annuler
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={() => void handleSaveClick()}
            className="px-4 py-2 rounded-xl bg-[#21463A] hover:bg-[#19362C] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shadow-2xs disabled:opacity-60"
          >
            {isSaving ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Check className="w-3.5 h-3.5" />
            )}
            <span>{isSaving ? 'Enregistrement…' : 'Enregistrer le cadrage'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
