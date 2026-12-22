import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  Gift,
  Heart,
  Loader2,
  Package,
  RefreshCw,
  ShoppingBag,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  ShopBoxMode,
  ShopCartItem,
  ShopProduct,
} from '../../types';
import { formatPriceCents } from '../../data/defaultShopSettings';
import {
  getOptimizedProductImageUrl,
  handleOptimizedImageError,
} from '../../utils/fastBootstrapAndPreload';
import { resolveProductPricing } from '../../utils/shopPricingEngine';
import {
  CustomBoxGameModal,
  MAX_BOX_REROLLS,
} from './CustomBoxGameModal';
import { useCustomBoxSession } from '../../hooks/useCustomBoxSession';

interface CustomBoxConfiguratorProps {
  product: ShopProduct;
  currency: string;
  isNoelTheme: boolean;
  pricing: ReturnType<typeof resolveProductPricing>;
  initialEditingCartItem?: ShopCartItem | null;
  onAddBoxToCart: (item: ShopCartItem, replaceCartLineId?: string) => void;
  onCancelEdit?: () => void;
  onOpenCart: () => void;
}

export const CustomBoxConfigurator: React.FC<CustomBoxConfiguratorProps> = ({
  product,
  currency,
  isNoelTheme,
  pricing,
  initialEditingCartItem,
  onAddBoxToCart,
  onCancelEdit,
  onOpenCart,
}) => {
  const session = useCustomBoxSession({
    product,
    enabled: true,
    initialEditingCartItem,
    onAddBoxToCart,
  });

  const {
    cfg,
    allowSurprise,
    allowCustom,
    quantity,
    setQuantity,
    maxOrderableQty,
    stateData,
    loadingState,
    stateError,
    rerollsLeft,
    seenArtworkKeysRef,
    prevVariantByArtworkRef,
    surpriseLoading,
    surpriseData,
    surpriseError,
    submitting,
    submitError,
    setSubmitError,
    addedSuccess,
    requiredCount,
    minDistinctFormats,
    selectedValidated,
    isComplete,
    distinctFormatsChosenCount,
    handleRollSurprise,
    handleValidateSurpriseAndAddToCart,
    handleValidateCustomAndAddToCart,
    handleAddCandidate,
    handleStepBack,
    handleRemoveSelectedAt,
    handleResetAll,
    handleConsumeReroll,
  } = session;

  const initialMode: ShopBoxMode =
    initialEditingCartItem?.boxSelection?.mode === 'surprise' && allowSurprise
      ? 'surprise'
      : initialEditingCartItem?.boxSelection?.mode === 'custom' && allowCustom
      ? 'custom'
      : allowCustom
      ? 'custom'
      : 'surprise';

  const [mode, setMode] = useState<ShopBoxMode>(initialMode);
  const [isGameModalOpen, setIsGameModalOpen] = useState<boolean>(false);

  // Reset UI mode & modal open state when product changes
  useEffect(() => {
    const nextMode: ShopBoxMode =
      initialEditingCartItem?.boxSelection?.mode === 'surprise' && allowSurprise
        ? 'surprise'
        : initialEditingCartItem?.boxSelection?.mode === 'custom' && allowCustom
        ? 'custom'
        : allowCustom
        ? 'custom'
        : 'surprise';
    setMode(nextMode);
    setIsGameModalOpen(false);
  }, [product.id, initialEditingCartItem?.cartLineId, allowSurprise, allowCustom]);

  if (!cfg) {
    return (
      <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
        Ce coffret personnalisable est en cours de configuration.
      </div>
    );
  }

  // Availability guard (sale dates or maxBoxStock === 0 or impossible internal constraints)
  if (!loadingState && stateData && !stateData.available) {
    return (
      <div className="p-5 rounded-2xl bg-[#FAF7F2] border-2 border-[#E5DDD0] space-y-2 text-sm text-[#5C534A]">
        <p className="font-bold text-[#1E1B18] flex items-center gap-2">
          <Gift className="w-4 h-4 text-[#C83E4D]" />
          <span>Coffret momentanément indisponible</span>
        </p>
        <p className="text-xs leading-relaxed">
          {stateData.publicReason ||
            'Ce coffret n’est pas disponible actuellement. Reviens très vite !'}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {initialEditingCartItem && (
        <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-950">
          <span className="font-bold">
            Mode modification : tu ajustes un coffret déjà présent dans {isNoelTheme ? 'ta hotte' : 'ton panier'}.
          </span>
          {onCancelEdit && (
            <button
              type="button"
              onClick={onCancelEdit}
              className="px-2.5 py-1 rounded-lg bg-white border border-amber-300 font-semibold hover:bg-amber-100 cursor-pointer"
            >
              Annuler la modification
            </button>
          )}
        </div>
      )}

      {/* Mode Switcher when both modes are enabled */}
      {allowSurprise && allowCustom ? (
        <div className="space-y-2">
          <p className="text-xs font-bold text-[#1E1B18]">
            Choisis comment tu veux découvrir ton coffret :
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                setMode('surprise');
                setIsGameModalOpen(false);
                setSubmitError(null);
              }}
              className={`p-3.5 rounded-2xl border-2 text-left transition-all cursor-pointer flex items-start gap-3 ${
                mode === 'surprise'
                  ? 'bg-[#FFF5F6] border-[#C83E4D] ring-2 ring-[#C83E4D]/15 shadow-xs'
                  : 'bg-white border-[#E5DDD0] hover:border-[#C83E4D]/50'
              }`}
            >
              <span className="text-xl leading-none mt-0.5" aria-hidden="true">
                🎲
              </span>
              <div className="min-w-0">
                <p className="text-sm font-extrabold text-[#1E1B18]">Surprends-moi !</p>
                <p className="text-[11px] text-[#5C534A] leading-snug mt-0.5">
                  Laisse la magie opérer : {requiredCount} créations piochées au hasard rien que pour toi, tenues secrètes jusqu’à l’ouverture !
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setMode('custom');
                setSubmitError(null);
                setIsGameModalOpen(true);
              }}
              className={`p-3.5 rounded-2xl border-2 text-left transition-all cursor-pointer flex items-start gap-3 ${
                mode === 'custom'
                  ? 'bg-[#EEF6F3] border-[#21463A] ring-2 ring-[#21463A]/15 shadow-xs'
                  : 'bg-white border-[#E5DDD0] hover:border-[#21463A]/50'
              }`}
            >
              <span className="text-xl leading-none mt-0.5" aria-hidden="true">
                💙
              </span>
              <div className="min-w-0">
                <p className="text-sm font-extrabold text-[#1E1B18]">Je compose mon coffret</p>
                <p className="text-[11px] text-[#5C534A] leading-snug mt-0.5">
                  Pioche tes {requiredCount} cadeaux étape par étape dans notre atelier interactif.
                </p>
              </div>
            </button>
          </div>
        </div>
      ) : (
        <div className="px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#E5DDD0] text-xs font-bold text-[#1E1B18] inline-flex items-center gap-2">
          <span>{mode === 'surprise' ? '🎲 Mode Surprends-moi !' : '💙 Je compose mon coffret'}</span>
          <span className="text-[#5C534A] font-medium">· {requiredCount} créations incluses</span>
        </div>
      )}

      {/* ================================================================= */}
      {/* MODE 1: 🎲 SURPRENDS-MOI ! (100% SECRET)                          */}
      {/* ================================================================= */}
      {mode === 'surprise' && allowSurprise && (
        <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-[#FFF6F7] via-white to-[#FDF8EE] border-2 border-[#E8C5C9] space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#C83E4D] text-white flex items-center justify-center shrink-0 shadow-xs">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h3 className="font-editorial text-base sm:text-lg font-bold text-[#1E1B18]">
                Ton coffret mystère Surprends-moi !
              </h3>
              <p className="text-xs text-[#5C534A] leading-relaxed">
                En validant ce mode, le système prépare automatiquement pour toi un assortiment aléatoire de{' '}
                <strong>{requiredCount} créations</strong> issues d’au moins{' '}
                <strong>
                  {minDistinctFormats} format{minDistinctFormats > 1 ? 's' : ''} différent{minDistinctFormats > 1 ? 's' : ''}
                </strong>
                {!cfg.allowDuplicateDesigns ? ' (sans aucun dessin en double)' : ''}.
                Le contenu reste <strong>100 % secret</strong> dans ton panier, ton espace client et tes e-mails pour préserver la surprise !
              </p>
            </div>
          </div>

          {surpriseData && (
            <div className="p-3 rounded-xl bg-[#EEF6F3] border border-[#BFE0D4] text-xs text-[#1E5643] flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold inline-flex items-center gap-1.5">
                <Check className="w-4 h-4" />
                Ta sélection surprise de {surpriseData.itemCount} créations mystères est prête !
              </span>
              <button
                type="button"
                disabled={surpriseLoading}
                onClick={() => handleRollSurprise(quantity)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-[#BFE0D4] hover:bg-[#FAF7F2] text-[#21463A] font-bold cursor-pointer"
              >
                <RefreshCw className={`w-3 h-3 ${surpriseLoading ? 'animate-spin' : ''}`} />
                <span>Changer de tirage secret</span>
              </button>
            </div>
          )}

          {surpriseError && (
            <p className="text-xs font-semibold text-[#C83E4D] bg-red-50 border border-red-200 rounded-xl px-3 py-2">
              {surpriseError}
            </p>
          )}
          {submitError && (
            <p className="text-xs font-semibold text-[#C83E4D] bg-red-50 border border-red-200 rounded-xl px-3 py-2">
              {submitError}
            </p>
          )}

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div className="inline-flex items-center justify-between border border-[#D6CEC2] bg-white rounded-xl px-1.5 min-h-[46px]">
              <button
                type="button"
                disabled={quantity <= 1 || submitting}
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-[#FAF7F2] text-[#1E1B18] font-bold disabled:opacity-40 cursor-pointer"
                aria-label="Diminuer la quantité"
              >
                −
              </button>
              <span className="px-3.5 font-bold text-sm tabular-nums text-[#1E1B18]">{quantity}</span>
              <button
                type="button"
                disabled={quantity >= maxOrderableQty || submitting}
                onClick={() => setQuantity((q) => Math.min(maxOrderableQty, q + 1))}
                className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-[#FAF7F2] text-[#1E1B18] font-bold disabled:opacity-40 cursor-pointer"
                aria-label="Augmenter la quantité"
              >
                +
              </button>
            </div>

            <button
              type="button"
              disabled={submitting || surpriseLoading}
              onClick={handleValidateSurpriseAndAddToCart}
              className="flex-1 px-5 py-3 bg-[#C83E4D] hover:bg-[#A9313F] disabled:bg-stone-300 text-white text-sm font-bold rounded-full shadow-[0_3px_0_#8B2235] disabled:shadow-none transition-all cursor-pointer inline-flex items-center justify-center gap-2 min-h-[46px]"
            >
              {submitting || surpriseLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Préparation de ta surprise…</span>
                </>
              ) : addedSuccess ? (
                <>
                  <Check className="w-4 h-4" />
                  <span>{isNoelTheme ? 'Coffret surprise ajouté dans la hotte !' : 'Coffret surprise ajouté !'}</span>
                </>
              ) : (
                <>
                  <ShoppingBag className="w-4 h-4" />
                  <span>
                    🎲 {initialEditingCartItem ? 'Mettre à jour mon coffret surprise' : 'Valider ma surprise'} ·{' '}
                    {formatPriceCents(pricing.finalPriceCents * quantity, currency)}
                  </span>
                </>
              )}
            </button>

            {addedSuccess && (
              <button
                type="button"
                onClick={onOpenCart}
                className="px-4 py-3 bg-[#21463A] hover:bg-[#19372D] text-white text-xs sm:text-sm font-bold rounded-full cursor-pointer whitespace-nowrap min-h-[46px]"
              >
                {isNoelTheme ? 'Voir ma hotte' : 'Voir mon panier'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* MODE 2: 💙 JE COMPOSE MON COFFRET (INTERACTIVE POPUP LAUNCHER)    */}
      {/* ================================================================= */}
      {mode === 'custom' && allowCustom && (
        <div className="p-4 sm:p-5 rounded-2xl bg-[#FAF7F2] border-2 border-[#DFD5C5] space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Heart className="w-4 h-4 text-[#21463A] fill-[#21463A]" />
                <h3 className="font-editorial text-base sm:text-lg font-bold text-[#1E1B18]">
                  {isComplete
                    ? `Ton coffret de ${requiredCount} cadeaux est prêt`
                    : selectedValidated.length > 0
                    ? `Composition en cours (${selectedValidated.length}/${requiredCount})`
                    : `Compose ton coffret de ${requiredCount} cadeaux`}
                </h3>
              </div>
              <p className="text-xs text-[#5C534A] leading-relaxed">
                {isComplete
                  ? 'Vérifie tes créations ci-dessous, modifie un cadeau si tu veux, puis valide ton coffret.'
                  : `Découvre 10 créations compatibles à chaque étape, avec ${MAX_BOX_REROLLS} relances possibles et la recherche directe de tes illustrations préférées.`}
              </p>
            </div>

            {selectedValidated.length > 0 && (
              <button
                type="button"
                onClick={handleResetAll}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#C83E4D] hover:underline cursor-pointer shrink-0 pt-1"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Recommencer</span>
              </button>
            )}
          </div>

          {/* Visual Gift Slots Strip (No individual prices) */}
          <div className="flex items-center gap-1.5 flex-wrap">
            {Array.from({ length: requiredCount }).map((_, idx) => {
              const picked = selectedValidated[idx];
              return (
                <div
                  key={idx}
                  title={
                    picked
                      ? `${picked.illustrationName} — ${picked.formatLabel}`
                      : `Cadeau ${idx + 1} à choisir`
                  }
                  className={`w-10 h-10 rounded-xl overflow-hidden border flex items-center justify-center transition-all ${
                    picked
                      ? 'border-[#21463A] bg-white shadow-2xs'
                      : 'border-dashed border-[#D6CBB8] bg-white/70 text-[#A89E92]'
                  }`}
                >
                  {picked ? (
                    picked.imageUrl ? (
                      <img
                        src={getOptimizedProductImageUrl(picked.imageUrl, 120)}
                        alt={picked.illustrationName}
                        referrerPolicy="no-referrer"
                        onError={(e) => handleOptimizedImageError(e, picked.imageUrl)}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Package className="w-4 h-4 text-[#21463A]" />
                    )
                  ) : (
                    <Gift className="w-4 h-4" />
                  )}
                </div>
              );
            })}
          </div>

          {/* Subtle progress metadata */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-[#5C534A] border-t border-[#EAE0D2] pt-3">
            <span>
              Formats variés :{' '}
              <strong className={distinctFormatsChosenCount >= minDistinctFormats ? 'text-[#1E5643]' : 'text-[#1E1B18]'}>
                {distinctFormatsChosenCount} / {minDistinctFormats} min
              </strong>
            </span>
            <span>
              Relances restantes : <strong className="text-[#1E1B18] tabular-nums">{rerollsLeft}/{MAX_BOX_REROLLS}</strong>
            </span>
          </div>

          {stateError && (
            <p className="text-xs font-semibold text-[#C83E4D] bg-red-50 border border-red-200 rounded-xl px-3 py-2">
              {stateError}
            </p>
          )}

          {/* Chosen summary list when complete */}
          {isComplete && selectedValidated.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {selectedValidated.map((item, idx) => (
                <div
                  key={`${item.variantKey}::${idx}`}
                  className="flex items-center gap-2 p-2 rounded-xl bg-white border border-[#E5DDD0] min-w-0"
                >
                  <div className="w-9 h-9 rounded-lg overflow-hidden bg-[#F4EBE4] border border-[#EAE0D5] shrink-0">
                    {item.imageUrl ? (
                      <img
                        src={getOptimizedProductImageUrl(item.imageUrl, 120)}
                        alt={item.illustrationName}
                        referrerPolicy="no-referrer"
                        onError={(e) => handleOptimizedImageError(e, item.imageUrl)}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[#8E8478]">
                        <Package className="w-4 h-4" />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-bold text-[#1E1B18] truncate">
                      {item.illustrationName}
                    </p>
                    <p className="text-[10px] font-semibold text-[#5C534A] truncate">
                      {item.formatLabel}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {submitError && (
            <p className="text-xs font-semibold text-[#C83E4D] bg-red-50 border border-red-200 rounded-xl px-3 py-2">
              {submitError}
            </p>
          )}

          {/* Launch / Resume / Validate Actions */}
          {!isComplete ? (
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-1">
              <button
                type="button"
                disabled={loadingState && !stateData}
                onClick={() => setIsGameModalOpen(true)}
                className="flex-1 px-6 py-3.5 bg-[#21463A] hover:bg-[#19372D] disabled:bg-stone-300 text-white text-sm font-bold rounded-full shadow-[0_3px_0_#132922] disabled:shadow-none transition-all cursor-pointer inline-flex items-center justify-center gap-2 min-h-[48px]"
              >
                {loadingState && !stateData ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Préparation de l’atelier…</span>
                  </>
                ) : (
                  <>
                    <Gift className="w-4 h-4" />
                    <span>
                      {selectedValidated.length > 0
                        ? `Continuer ma composition (${selectedValidated.length}/${requiredCount})`
                        : `Je compose mon coffret (${requiredCount} cadeaux)`}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>

              {addedSuccess && (
                <button
                  type="button"
                  onClick={onOpenCart}
                  className="px-4 py-3 bg-[#C83E4D] hover:bg-[#A9313F] text-white text-xs sm:text-sm font-bold rounded-full cursor-pointer whitespace-nowrap min-h-[48px]"
                >
                  {isNoelTheme ? 'Voir ma hotte' : 'Voir mon panier'}
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-2.5 pt-1">
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                <div className="inline-flex items-center justify-between border border-[#D6CEC2] bg-white rounded-xl px-1.5 min-h-[46px]">
                  <button
                    type="button"
                    disabled={quantity <= 1 || submitting}
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-[#FAF7F2] text-[#1E1B18] font-bold disabled:opacity-40 cursor-pointer"
                    aria-label="Diminuer la quantité"
                  >
                    −
                  </button>
                  <span className="px-3.5 font-bold text-sm tabular-nums text-[#1E1B18]">{quantity}</span>
                  <button
                    type="button"
                    disabled={quantity >= maxOrderableQty || submitting}
                    onClick={() => setQuantity((q) => Math.min(maxOrderableQty, q + 1))}
                    className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-[#FAF7F2] text-[#1E1B18] font-bold disabled:opacity-40 cursor-pointer"
                    aria-label="Augmenter la quantité"
                  >
                    +
                  </button>
                </div>

                <button
                  type="button"
                  disabled={!stateData?.isSelectionCompleteAndValid || submitting || loadingState}
                  onClick={handleValidateCustomAndAddToCart}
                  className="flex-1 px-5 py-3 bg-[#C83E4D] hover:bg-[#A9313F] disabled:bg-stone-300 disabled:text-stone-500 text-white text-sm font-bold rounded-full shadow-[0_3px_0_#8B2235] disabled:shadow-none transition-all cursor-pointer inline-flex items-center justify-center gap-2 min-h-[46px]"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Validation du coffret…</span>
                    </>
                  ) : addedSuccess ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>{isNoelTheme ? 'Coffret ajouté dans la hotte !' : 'Coffret ajouté au panier !'}</span>
                    </>
                  ) : (
                    <>
                      <ShoppingBag className="w-4 h-4" />
                      <span>
                        {initialEditingCartItem ? 'Mettre à jour mon coffret' : 'Valider mon coffret'} ·{' '}
                        {formatPriceCents(pricing.finalPriceCents * quantity, currency)}
                      </span>
                    </>
                  )}
                </button>

                {addedSuccess && (
                  <button
                    type="button"
                    onClick={onOpenCart}
                    className="px-4 py-3 bg-[#21463A] hover:bg-[#19372D] text-white text-xs sm:text-sm font-bold rounded-full cursor-pointer whitespace-nowrap min-h-[46px]"
                  >
                    {isNoelTheme ? 'Voir ma hotte' : 'Voir mon panier'}
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => setIsGameModalOpen(true)}
                className="w-full py-2.5 px-4 rounded-xl bg-white hover:bg-[#F3EDE3] border border-[#DED4C4] text-xs font-bold text-[#21463A] cursor-pointer transition-colors"
              >
                Modifier ou échanger une création de mon coffret
              </button>
            </div>
          )}
        </div>
      )}

      {/* Interactive step-by-step custom box popup modal */}
      {allowCustom && (
        <CustomBoxGameModal
          isOpen={isGameModalOpen}
          product={product}
          currency={currency}
          isNoelTheme={isNoelTheme}
          pricing={pricing}
          stateData={stateData}
          loadingState={loadingState}
          stateError={stateError}
          requiredCount={requiredCount}
          minDistinctFormats={minDistinctFormats}
          quantity={quantity}
          maxOrderableQty={maxOrderableQty}
          submitting={submitting}
          submitError={submitError}
          initialEditingCartItem={initialEditingCartItem}
          rerollsLeft={rerollsLeft}
          seenArtworkKeysRef={seenArtworkKeysRef}
          prevVariantByArtworkRef={prevVariantByArtworkRef}
          onConsumeReroll={handleConsumeReroll}
          onSelectCandidate={handleAddCandidate}
          onStepBack={handleStepBack}
          onRemoveSelectedAt={handleRemoveSelectedAt}
          onResetAll={handleResetAll}
          onChangeQuantity={setQuantity}
          onValidateAndAddToCart={handleValidateCustomAndAddToCart}
          onClose={() => setIsGameModalOpen(false)}
        />
      )}
    </div>
  );
};
