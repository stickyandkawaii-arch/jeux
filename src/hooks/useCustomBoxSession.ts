import { useEffect, useMemo, useRef, useState } from 'react';
import {
  HomeInteractiveAdventureConfig,
  ShopCartBoxSelection,
  ShopCartItem,
  ShopProduct,
} from '../types';
import { auth } from '../firebase';
import {
  BoxConfiguratorStateData,
  MAX_BOX_REROLLS,
  PublicBoxCandidateItem,
} from '../components/shop/CustomBoxGameModal';

async function buildBoxRequestHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  try {
    const token = await auth.currentUser?.getIdToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  } catch {
    // Public visitor without auth token
  }
  return headers;
}

interface UseCustomBoxSessionOptions {
  product: ShopProduct | null;
  enabled?: boolean;
  maxRerolls?: number;
  standaloneAdventure?: ShopCartBoxSelection['standaloneAdventure'];
  adventureConfig?: HomeInteractiveAdventureConfig;
  isDraftWorkspace?: boolean;
  initialEditingCartItem?: ShopCartItem | null;
  onAddBoxToCart: (item: ShopCartItem, replaceCartLineId?: string) => void;
}

export interface SurpriseCompositionState {
  surpriseToken: string;
  reservationToken: string;
  itemCount: number;
  totalWeightGrams: number;
  packagingWeightGrams: number;
}

/**
 * Shared stateful session for customizable boxes AND autonomous homepage interactive adventures.
 * Both entry points execute the exact same server rules, stock reservations,
 * reroll tracking, and cart payload creation.
 */
export function useCustomBoxSession({
  product,
  enabled = true,
  maxRerolls = MAX_BOX_REROLLS,
  standaloneAdventure,
  adventureConfig,
  isDraftWorkspace = false,
  initialEditingCartItem,
  onAddBoxToCart,
}: UseCustomBoxSessionOptions) {
  const safeMaxRerolls = Math.max(0, Math.min(20, Math.round(Number(maxRerolls ?? MAX_BOX_REROLLS))));
  const cfg = product?.boxConfig;
  const allowSurprise = cfg ? cfg.allowSurpriseMode !== false : true;
  const allowCustom = cfg ? cfg.allowCustomMode !== false : true;
  const adventureRulesSig = useMemo(
    () =>
      adventureConfig
        ? JSON.stringify({
            id: adventureConfig.adventureId,
            priceCents: adventureConfig.priceCents,
            requiredCount: adventureConfig.requiredCount,
            minDistinctFormats: adventureConfig.minDistinctFormats,
            maxPerFormat: adventureConfig.maxPerFormat,
            allowDuplicateDesigns: adventureConfig.allowDuplicateDesigns,
            allowedFormats: adventureConfig.allowedFormats,
            allowedCollections: adventureConfig.allowedCollections,
            maxRerolls: adventureConfig.maxRerolls,
            allowCustomMode: adventureConfig.allowCustomMode,
            allowSurpriseMode: adventureConfig.allowSurpriseMode,
            packagingWeightGrams: adventureConfig.packagingWeightGrams,
          })
        : '',
    [adventureConfig]
  );

  const [quantity, setQuantity] = useState<number>(() =>
    Math.max(1, initialEditingCartItem?.quantity || 1)
  );
  const [selectedRefs, setSelectedRefs] = useState<
    Array<{ productId: string; variantId?: string }>
  >(() =>
    initialEditingCartItem?.boxSelection?.mode === 'custom' &&
    Array.isArray(initialEditingCartItem.boxSelection.items)
      ? initialEditingCartItem.boxSelection.items.map((it) => ({
          productId: it.productId,
          ...(it.variantId ? { variantId: it.variantId } : {}),
        }))
      : []
  );

  const [stateData, setStateData] = useState<BoxConfiguratorStateData | null>(null);
  const [loadingState, setLoadingState] = useState<boolean>(Boolean(enabled && product));
  const [stateError, setStateError] = useState<string | null>(null);

  const [rerollsLeft, setRerollsLeft] = useState<number>(safeMaxRerolls);
  const seenArtworkKeysRef = useRef<Set<string>>(new Set());
  const prevVariantByArtworkRef = useRef<Map<string, string>>(new Map());

  const [surpriseLoading, setSurpriseLoading] = useState<boolean>(false);
  const [surpriseData, setSurpriseData] = useState<SurpriseCompositionState | null>(null);
  const [surpriseError, setSurpriseError] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [addedSuccess, setAddedSuccess] = useState<boolean>(false);

  const fetchSeqRef = useRef<number>(0);

  // Reset session when target box/adventure, maxRerolls, or edited cart line changes
  useEffect(() => {
    setQuantity(Math.max(1, initialEditingCartItem?.quantity || 1));
    setSelectedRefs(
      initialEditingCartItem?.boxSelection?.mode === 'custom' &&
        Array.isArray(initialEditingCartItem.boxSelection.items)
        ? initialEditingCartItem.boxSelection.items.map((it) => ({
            productId: it.productId,
            ...(it.variantId ? { variantId: it.variantId } : {}),
          }))
        : []
    );
    setStateData(null);
    setStateError(null);
    setRerollsLeft(safeMaxRerolls);
    seenArtworkKeysRef.current.clear();
    prevVariantByArtworkRef.current.clear();
    setSurpriseData(null);
    setSurpriseError(null);
    setSubmitError(null);
    setAddedSuccess(false);
  }, [product?.id, safeMaxRerolls, initialEditingCartItem?.cartLineId]);

  // Fetch live configurator state from backend (all min/max internal bounds run exclusively server-side)
  useEffect(() => {
    if (!enabled || !product?.id) {
      setLoadingState(false);
      return;
    }

    const seq = ++fetchSeqRef.current;
    setLoadingState(true);
    setStateError(null);

    buildBoxRequestHeaders()
      .then((headers) =>
        fetch('/api/shop/box/configurator-state', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            boxProductId: product.id,
            selectedItems: selectedRefs,
            reservationToken:
              initialEditingCartItem?.boxSelection?.reservationToken ||
              surpriseData?.reservationToken ||
              undefined,
            ...(adventureConfig ? { adventureConfig } : {}),
            ...(isDraftWorkspace ? { isDraftWorkspace: true } : {}),
          }),
        })
      )
      .then((r) => r.json())
      .then((res) => {
        if (seq !== fetchSeqRef.current) return;
        if (!res?.success) {
          setStateError(res?.error || 'Impossible de charger les propositions de ce coffret.');
          setStateData(null);
        } else {
          setStateData(res as BoxConfiguratorStateData);
        }
      })
      .catch(() => {
        if (seq !== fetchSeqRef.current) return;
        setStateError('Erreur de connexion lors du chargement du configurateur.');
      })
      .finally(() => {
        if (seq === fetchSeqRef.current) {
          setLoadingState(false);
        }
      });
  }, [enabled, product?.id, selectedRefs, initialEditingCartItem?.cartLineId, adventureRulesSig]);

  const handleRollSurprise = async (targetQty: number = quantity) => {
    if (!product) return;
    setSurpriseLoading(true);
    setSurpriseError(null);
    setSubmitError(null);
    try {
      const headers = await buildBoxRequestHeaders();
      const res = await fetch('/api/shop/box/surprise-compose', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          boxProductId: product.id,
          quantity: targetQty,
          reservationToken:
            surpriseData?.reservationToken ||
            initialEditingCartItem?.boxSelection?.reservationToken ||
            undefined,
          ...(adventureConfig ? { adventureConfig } : {}),
          ...(isDraftWorkspace ? { isDraftWorkspace: true } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        setSurpriseError(data?.error || 'Impossible de composer une surprise pour le moment.');
        setSurpriseData(null);
      } else {
        setSurpriseData({
          surpriseToken: data.surpriseToken,
          reservationToken: data.reservationToken,
          itemCount: Number(data.itemCount || cfg?.requiredCount || 0),
          totalWeightGrams: Number(data.totalWeightGrams || 0),
          packagingWeightGrams: Number(data.packagingWeightGrams || 0),
        });
      }
    } catch {
      setSurpriseError('Erreur réseau lors du tirage surprise.');
    } finally {
      setSurpriseLoading(false);
    }
  };

  const handleValidateSurpriseAndAddToCart = async (): Promise<boolean> => {
    if (!product) return false;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const headers = await buildBoxRequestHeaders();
      let activeSurprise = surpriseData;
      if (!activeSurprise) {
        const rollRes = await fetch('/api/shop/box/surprise-compose', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            boxProductId: product.id,
            quantity,
            reservationToken: initialEditingCartItem?.boxSelection?.reservationToken || undefined,
            ...(adventureConfig ? { adventureConfig } : {}),
            ...(isDraftWorkspace ? { isDraftWorkspace: true } : {}),
          }),
        });
        const rollData = await rollRes.json();
        if (!rollRes.ok || !rollData?.success) {
          setSubmitError(
            rollData?.error || 'Ce tirage surprise est temporairement indisponible.'
          );
          return false;
        }
        activeSurprise = {
          surpriseToken: rollData.surpriseToken,
          reservationToken: rollData.reservationToken,
          itemCount: Number(rollData.itemCount || cfg?.requiredCount || 0),
          totalWeightGrams: Number(rollData.totalWeightGrams || 0),
          packagingWeightGrams: Number(rollData.packagingWeightGrams || 0),
        };
        setSurpriseData(activeSurprise);
      } else if (quantity > 1) {
        const resv = await fetch('/api/shop/box/reserve', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            boxProductId: product.id,
            mode: 'surprise',
            surpriseToken: activeSurprise.surpriseToken,
            previousReservationToken: activeSurprise.reservationToken,
            quantity,
            ...(adventureConfig ? { adventureConfig } : {}),
            ...(isDraftWorkspace ? { isDraftWorkspace: true } : {}),
          }),
        });
        const resvData = await resv.json();
        if (!resv.ok || !resvData?.success) {
          setSubmitError(
            resvData?.error || 'Stock insuffisant pour cette quantité.'
          );
          return false;
        }
        activeSurprise = {
          ...activeSurprise,
          reservationToken: resvData.reservationToken,
          totalWeightGrams: Number(resvData.totalWeightGrams || activeSurprise.totalWeightGrams),
        };
      }

      const cartItem: ShopCartItem = {
        productId: product.id,
        cartLineId:
          initialEditingCartItem?.cartLineId ||
          `box_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        quantity,
        boxSelection: {
          mode: 'surprise',
          itemCount: activeSurprise.itemCount,
          totalWeightGrams: activeSurprise.totalWeightGrams,
          packagingWeightGrams: activeSurprise.packagingWeightGrams,
          surpriseToken: activeSurprise.surpriseToken,
          reservationToken: activeSurprise.reservationToken,
          ...(standaloneAdventure ? { standaloneAdventure } : {}),
        },
      };

      onAddBoxToCart(cartItem, initialEditingCartItem?.cartLineId);
      setAddedSuccess(true);
      setTimeout(() => setAddedSuccess(false), 3200);
      return true;
    } catch {
      setSubmitError('Impossible de valider ton coffret surprise pour le moment.');
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleValidateCustomAndAddToCart = async (): Promise<boolean> => {
    if (!product || !stateData?.isSelectionCompleteAndValid) return false;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const headers = await buildBoxRequestHeaders();
      const res = await fetch('/api/shop/box/reserve', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          boxProductId: product.id,
          mode: 'custom',
          items: selectedRefs,
          quantity,
          previousReservationToken:
            initialEditingCartItem?.boxSelection?.reservationToken || undefined,
          ...(adventureConfig ? { adventureConfig } : {}),
          ...(isDraftWorkspace ? { isDraftWorkspace: true } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        setSubmitError(
          data?.error ||
            'Une création de ta composition n’est plus disponible. Ajuste ta sélection et réessaie.'
        );
        return false;
      }

      const validatedItems = stateData.selectedItemsValidated || [];
      const cartItem: ShopCartItem = {
        productId: product.id,
        cartLineId:
          initialEditingCartItem?.cartLineId ||
          `box_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        quantity,
        boxSelection: {
          mode: 'custom',
          itemCount: validatedItems.length,
          totalWeightGrams: Number(data.totalWeightGrams || stateData.totalWeightGrams || 0),
          packagingWeightGrams: Number(
            data.packagingWeightGrams ?? stateData.packagingWeightGrams ?? 0
          ),
          items: validatedItems.map((it) => ({
            productId: it.productId,
            ...(it.variantId ? { variantId: it.variantId } : {}),
            variantLabel: it.variantLabel,
            illustrationName: it.illustrationName,
            formatLabel: it.formatLabel,
            ...(it.imageUrl ? { imageUrl: it.imageUrl } : {}),
            weightGrams: it.weightGrams,
          })),
          reservationToken: data.reservationToken,
          ...(standaloneAdventure ? { standaloneAdventure } : {}),
        },
      };

      onAddBoxToCart(cartItem, initialEditingCartItem?.cartLineId);
      setAddedSuccess(true);
      setTimeout(() => setAddedSuccess(false), 3200);
      return true;
    } catch {
      setSubmitError('Erreur réseau lors de la réservation de ta composition.');
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const requiredCount = stateData?.requiredCount ?? cfg?.requiredCount ?? 1;
  const minDistinctFormats = stateData?.minDistinctFormats ?? cfg?.minDistinctFormats ?? 1;
  const selectedValidated = stateData?.selectedItemsValidated || [];
  const isComplete = selectedValidated.length >= requiredCount;

  const distinctFormatsChosenCount = useMemo(() => {
    const s = new Set<string>();
    selectedValidated.forEach((it) => {
      if (it.formatKey) s.add(it.formatKey);
    });
    return s.size;
  }, [selectedValidated]);

  const handleAddCandidate = (c: PublicBoxCandidateItem) => {
    if (isComplete || loadingState) return;
    setSubmitError(null);
    setSelectedRefs((prev) => [
      ...prev,
      { productId: c.productId, ...(c.variantId ? { variantId: c.variantId } : {}) },
    ]);
  };

  const handleStepBack = () => {
    setSubmitError(null);
    setSelectedRefs((prev) => (prev.length > 0 ? prev.slice(0, -1) : prev));
  };

  const handleRemoveSelectedAt = (index: number) => {
    setSubmitError(null);
    setSelectedRefs((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleResetAll = () => {
    setSubmitError(null);
    setSelectedRefs([]);
    setRerollsLeft(safeMaxRerolls);
    seenArtworkKeysRef.current.clear();
    prevVariantByArtworkRef.current.clear();
  };

  const handleConsumeReroll = () => {
    setRerollsLeft((r) => Math.max(0, r - 1));
  };

  const maxOrderableQty =
    typeof cfg?.maxBoxStock === 'number' ? Math.max(1, Math.min(20, cfg.maxBoxStock)) : 10;

  return {
    cfg,
    allowSurprise,
    allowCustom,
    quantity,
    setQuantity,
    maxOrderableQty,
    selectedRefs,
    stateData,
    loadingState,
    stateError,
    rerollsLeft,
    maxRerolls: safeMaxRerolls,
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
  };
}
