import React, { useEffect, useState } from 'react';
import { EyeOff, Loader2, Package, X } from 'lucide-react';
import { ShopProduct } from '../../types';
import { getShopProductThumbnailCrop, getThumbnailCropStyle } from '../../utils/thumbnailCrop';

interface ProductDraftConfirmModalProps {
  product: ShopProduct | null;
  onClose: () => void;
  onConfirm: (product: ShopProduct) => Promise<void> | void;
}

export const ProductDraftConfirmModal: React.FC<ProductDraftConfirmModalProps> = ({
  product,
  onClose,
  onConfirm,
}) => {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!product) return;
    setIsSubmitting(false);
    setErrorMsg(null);
  }, [product]);

  useEffect(() => {
    if (!product) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [product, isSubmitting, onClose]);

  if (!product) return null;

  const handleConfirm = async () => {
    setIsSubmitting(true);
    setErrorMsg(null);
    try {
      await onConfirm(product);
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Impossible de passer ce produit en brouillon.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1E1B18]/65 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in cursor-pointer"
      onClick={() => {
        if (!isSubmitting) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-draft-confirm-title"
    >
      <div
        className="w-full max-w-md bg-[#FFFDF9] border border-[#E5DDD0] rounded-3xl shadow-2xl overflow-hidden cursor-default"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 bg-[#FAF4EC] border-b border-[#E5DDD0] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-amber-100 border border-amber-300/80 text-amber-800 flex items-center justify-center shrink-0">
              <EyeOff className="w-4 h-4" />
            </span>
            <h3
              id="product-draft-confirm-title"
              className="font-editorial text-base sm:text-lg font-bold text-[#1E1B18] truncate"
            >
              Passer en brouillon ?
            </h3>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white hover:bg-[#FAF7F2] border border-[#D6CEC2] text-[#21463A] hover:text-[#B82E3D] flex items-center justify-center cursor-pointer shrink-0 disabled:opacity-40"
            aria-label="Fermer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="flex items-center gap-3 p-3 rounded-2xl bg-[#FAF7F2] border border-[#E5DDD0]">
            <div className="w-14 h-14 rounded-xl overflow-hidden bg-white border border-[#E5DDD0] shrink-0 flex items-center justify-center">
              {product.imageUrl ? (
                <img
                  src={product.imageUrl}
                  alt={product.name}
                  referrerPolicy="no-referrer"
                  style={getThumbnailCropStyle(getShopProductThumbnailCrop(product))}
                  className="w-full h-full object-cover"
                />
              ) : (
                <Package className="w-6 h-6 text-[#8E8478]" />
              )}
            </div>
            <div className="min-w-0">
              <p className="font-editorial text-sm font-bold text-[#21463A] line-clamp-2 leading-snug">
                {product.name}
              </p>
              <p className="text-[11px] text-[#7D746A] mt-0.5">
                Statut actuel : En ligne
              </p>
            </div>
          </div>

          <p className="text-xs sm:text-sm text-[#5C534A] leading-relaxed">
            Ce produit sera immédiatement retiré de la boutique et des nouveautés, sans être supprimé. Tu pourras le republier à tout moment depuis la gestion des produits.
          </p>

          {errorMsg && (
            <p className="text-xs font-semibold text-[#B82E3D] text-center">
              {errorMsg}
            </p>
          )}
        </div>

        <div className="px-5 py-3.5 bg-[#FAF4EC] border-t border-[#E5DDD0] flex items-center justify-end gap-2">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-white hover:bg-[#FAF7F2] border border-[#D6CEC2] text-xs font-semibold text-[#37322D] cursor-pointer disabled:opacity-50"
          >
            Annuler
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => void handleConfirm()}
            className="px-4 py-2 rounded-xl bg-[#B82E3D] hover:bg-[#9C2331] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shadow-2xs disabled:opacity-60"
          >
            {isSubmitting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <EyeOff className="w-3.5 h-3.5" />
            )}
            <span>{isSubmitting ? 'Mise en brouillon…' : 'Passer en brouillon'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
