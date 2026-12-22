import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Layers, Search, Trash2, X } from 'lucide-react';
import { ShopProduct } from '../../../types';
import { SHOP_CATEGORY_LABELS, formatPriceCents, isShopProductVisible } from '../../../data/defaultShopSettings';
import {
  buildCatalogProductMap,
  getEffectiveVariantMode,
  resolveVariantDisplayLabel,
} from '../../../utils/illustrationVariants';

export interface BulkDeleteVariantTarget {
  product: ShopProduct;
  variantId: string;
}

interface ShopBVStocksTabProps {
  products: ShopProduct[];
  currency: string;
  defaultLowStockThreshold: number;
  onAdjustStock: (
    product: ShopProduct,
    nextStock: number,
    variantId?: string
  ) => Promise<void> | void;
  onDeleteVariant?: (product: ShopProduct, variantId: string) => Promise<void> | void;
  onBulkDeleteVariants?: (targets: BulkDeleteVariantTarget[]) => Promise<void> | void;
}

type StockStatus = 'out' | 'low' | 'available';

interface StockRowItem {
  key: string;
  product: ShopProduct;
  variantId?: string;
  variantLabel?: string;
  sku?: string;
  collectionLabel: string;
  priceCents: number;
  stock: number;
  status: StockStatus;
}

interface StockQtyStepperProps {
  label: string;
  stock: number;
  onCommit: (nextStock: number) => void;
}

const StockQtyStepper: React.FC<StockQtyStepperProps> = ({ label, stock, onCommit }) => {
  const [draft, setDraft] = useState<string>(String(stock));

  useEffect(() => {
    setDraft(String(stock));
  }, [stock]);

  const commitDraft = () => {
    const trimmed = draft.trim();
    if (trimmed === '') {
      setDraft(String(stock));
      return;
    }
    const parsed = Math.max(0, Math.round(Number(trimmed)));
    if (Number.isNaN(parsed)) {
      setDraft(String(stock));
      return;
    }
    setDraft(String(parsed));
    if (parsed !== stock) {
      onCommit(parsed);
    }
  };

  return (
    <div className="flex items-center justify-end gap-1.5 tabular-nums">
      <button
        type="button"
        onClick={() => onCommit(Math.max(0, stock - 1))}
        disabled={stock <= 0}
        aria-label={`Diminuer le stock pour ${label}`}
        className="w-7 h-7 rounded-lg border border-[#D6CEC2] bg-[#FAF7F2] hover:bg-white disabled:opacity-40 disabled:cursor-not-allowed font-bold text-[#1E1B18] transition-colors cursor-pointer"
      >
        −
      </button>
      <input
        type="number"
        min={0}
        value={draft}
        aria-label={`Quantité en stock pour ${label}`}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commitDraft}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            (e.currentTarget as HTMLInputElement).blur();
          } else if (e.key === 'Escape') {
            setDraft(String(stock));
            (e.currentTarget as HTMLInputElement).blur();
          }
        }}
        className="w-16 px-2 py-1 text-center bg-white border border-[#D6CEC2] rounded-lg font-bold text-[#1E1B18] tabular-nums focus:outline-none focus:border-[#6E3B63]"
      />
      <button
        type="button"
        onClick={() => onCommit(stock + 1)}
        aria-label={`Augmenter le stock pour ${label}`}
        className="w-7 h-7 rounded-lg border border-[#D6CEC2] bg-[#FAF7F2] hover:bg-white font-bold text-[#1E1B18] transition-colors cursor-pointer"
      >
        +
      </button>
    </div>
  );
};

export const ShopBVStocksTab: React.FC<ShopBVStocksTabProps> = ({
  products,
  currency,
  defaultLowStockThreshold,
  onAdjustStock,
  onDeleteVariant,
  onBulkDeleteVariants,
}) => {
  const [availableOpen, setAvailableOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [attentionFilter, setAttentionFilter] = useState<'all' | 'out' | 'low'>('all');
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);
  const [deletingKey, setDeletingKey] = useState<string | null>(null);

  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const lastClickedKeyRef = useRef<string | null>(null);

  const canBulkDelete = Boolean(onBulkDeleteVariants || onDeleteVariant);

  const { outRows, lowRows, availableRows, hiddenCount, variantRowMap } = useMemo(() => {
    const out: StockRowItem[] = [];
    const low: StockRowItem[] = [];
    const available: StockRowItem[] = [];
    const map = new Map<string, StockRowItem>();
    let hidden = 0;
    const nowMs = Date.now();

    const catalogMap = buildCatalogProductMap(products);

    for (const prod of products) {
      if (!isShopProductVisible(prod, nowMs)) {
        hidden += 1;
        continue;
      }
      const th = prod.lowStockThreshold ?? defaultLowStockThreshold ?? 3;
      const collectionLabel =
        SHOP_CATEGORY_LABELS[prod.category]?.shortLabel || prod.category || 'Boutique';
      const hasVariants = Array.isArray(prod.variants) && prod.variants.length > 0;

      if (hasVariants) {
        for (const v of prod.variants!) {
          const qty = Math.max(0, Math.round(v.stock || 0));
          const status: StockStatus = qty <= 0 ? 'out' : qty <= th ? 'low' : 'available';
          const row: StockRowItem = {
            key: `${prod.id}::${v.id}`,
            product: prod,
            variantId: v.id,
            variantLabel: resolveVariantDisplayLabel(v, prod, catalogMap),
            sku: v.sku || prod.sku,
            collectionLabel,
            priceCents: v.priceCents || prod.priceCents,
            stock: qty,
            status,
          };
          map.set(row.key, row);
          if (status === 'out') out.push(row);
          else if (status === 'low') low.push(row);
          else available.push(row);
        }
      } else {
        const qty = Math.max(0, Math.round(prod.stock || 0));
        const status: StockStatus = qty <= 0 ? 'out' : qty <= th ? 'low' : 'available';
        const row: StockRowItem = {
          key: prod.id,
          product: prod,
          sku: prod.sku,
          collectionLabel,
          priceCents: prod.priceCents,
          stock: qty,
          status,
        };
        if (status === 'out') out.push(row);
        else if (status === 'low') low.push(row);
        else available.push(row);
      }
    }

    const byName = (a: StockRowItem, b: StockRowItem) => {
      const nameCmp = a.product.name.localeCompare(b.product.name, 'fr');
      if (nameCmp !== 0) return nameCmp;
      return (a.variantLabel || '').localeCompare(b.variantLabel || '', 'fr');
    };

    out.sort(byName);
    low.sort((a, b) => (a.stock !== b.stock ? a.stock - b.stock : byName(a, b)));
    available.sort(byName);

    return {
      outRows: out,
      lowRows: low,
      availableRows: available,
      hiddenCount: hidden,
      variantRowMap: map,
    };
  }, [products, defaultLowStockThreshold]);

  // Prune keys of deleted variants
  useEffect(() => {
    setSelectedKeys((prev) => {
      if (prev.size === 0) return prev;
      let changed = false;
      const next = new Set<string>();
      prev.forEach((k) => {
        if (variantRowMap.has(k)) next.add(k);
        else changed = true;
      });
      return changed ? next : prev;
    });
  }, [variantRowMap]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const matchesSearch = (row: StockRowItem) => {
    if (!normalizedQuery) return true;
    const haystack = [
      row.product.name,
      row.variantLabel || '',
      row.sku || '',
      row.collectionLabel,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(normalizedQuery);
  };

  const filteredOut = useMemo(() => outRows.filter(matchesSearch), [outRows, normalizedQuery]);
  const filteredLow = useMemo(() => lowRows.filter(matchesSearch), [lowRows, normalizedQuery]);
  const filteredAvailable = useMemo(
    () => availableRows.filter(matchesSearch),
    [availableRows, normalizedQuery]
  );

  const visibleAttentionRows = useMemo(() => {
    if (attentionFilter === 'out') return filteredOut;
    if (attentionFilter === 'low') return filteredLow;
    return [...filteredOut, ...filteredLow];
  }, [attentionFilter, filteredOut, filteredLow]);

  const selectedTargets = useMemo<BulkDeleteVariantTarget[]>(() => {
    const list: BulkDeleteVariantTarget[] = [];
    selectedKeys.forEach((key) => {
      const row = variantRowMap.get(key);
      if (row && row.variantId) {
        list.push({ product: row.product, variantId: row.variantId });
      }
    });
    return list;
  }, [selectedKeys, variantRowMap]);

  const affectedProductCount = useMemo(() => {
    const ids = new Set<string>();
    selectedTargets.forEach((t) => ids.add(t.product.id));
    return ids.size;
  }, [selectedTargets]);

  const handleToggleRowSelection = (
    row: StockRowItem,
    tableRows: StockRowItem[],
    shiftKey: boolean
  ) => {
    if (!row.variantId || bulkDeleting) return;
    setConfirmDeleteKey(null);
    setConfirmBulkDelete(false);

    const selectableRows = tableRows.filter((r) => Boolean(r.variantId));

    setSelectedKeys((prev) => {
      const next = new Set(prev);
      const shouldSelect = !prev.has(row.key);

      if (shiftKey && lastClickedKeyRef.current) {
        const lastIdx = selectableRows.findIndex((r) => r.key === lastClickedKeyRef.current);
        const curIdx = selectableRows.findIndex((r) => r.key === row.key);
        if (lastIdx !== -1 && curIdx !== -1) {
          const start = Math.min(lastIdx, curIdx);
          const end = Math.max(lastIdx, curIdx);
          for (let i = start; i <= end; i += 1) {
            const targetKey = selectableRows[i].key;
            if (shouldSelect) next.add(targetKey);
            else next.delete(targetKey);
          }
          return next;
        }
      }

      if (shouldSelect) next.add(row.key);
      else next.delete(row.key);
      return next;
    });

    lastClickedKeyRef.current = row.key;
  };

  const handleToggleAllInTable = (tableRows: StockRowItem[]) => {
    if (bulkDeleting) return;
    setConfirmDeleteKey(null);
    setConfirmBulkDelete(false);
    const selectableKeys = tableRows.filter((r) => Boolean(r.variantId)).map((r) => r.key);
    if (selectableKeys.length === 0) return;
    const allSelected = selectableKeys.every((k) => selectedKeys.has(k));

    setSelectedKeys((prev) => {
      const next = new Set(prev);
      if (allSelected) {
        selectableKeys.forEach((k) => next.delete(k));
      } else {
        selectableKeys.forEach((k) => next.add(k));
      }
      return next;
    });
  };

  const handleConfirmDeleteVariant = async (row: StockRowItem) => {
    if (!row.variantId || !onDeleteVariant || deletingKey === row.key) return;
    setDeletingKey(row.key);
    try {
      await onDeleteVariant(row.product, row.variantId);
      setConfirmDeleteKey(null);
      setSelectedKeys((prev) => {
        if (!prev.has(row.key)) return prev;
        const next = new Set(prev);
        next.delete(row.key);
        return next;
      });
    } finally {
      setDeletingKey(null);
    }
  };

  const handleExecuteBulkDelete = async () => {
    if (selectedTargets.length === 0 || bulkDeleting) return;
    setBulkDeleting(true);
    try {
      if (onBulkDeleteVariants) {
        await onBulkDeleteVariants(selectedTargets);
      } else if (onDeleteVariant) {
        for (const t of selectedTargets) {
          await onDeleteVariant(t.product, t.variantId);
        }
      }
      setSelectedKeys(new Set());
      setConfirmBulkDelete(false);
      lastClickedKeyRef.current = null;
    } finally {
      setBulkDeleting(false);
    }
  };

  const renderStockTable = (rows: StockRowItem[], sectionLabel: string) => {
    const selectableRows = rows.filter((r) => Boolean(r.variantId));
    const allSectionSelected =
      selectableRows.length > 0 && selectableRows.every((r) => selectedKeys.has(r.key));
    const someSectionSelected =
      !allSectionSelected && selectableRows.some((r) => selectedKeys.has(r.key));

    return (
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs sm:text-sm">
          <thead>
            <tr className="border-b border-[#E5DDD0] text-[#5C534A] text-xs">
              {canBulkDelete && (
                <th className="py-2 pr-2 w-8">
                  {selectableRows.length > 0 ? (
                    <input
                      type="checkbox"
                      checked={allSectionSelected}
                      ref={(el) => {
                        if (el) el.indeterminate = someSectionSelected;
                      }}
                      onChange={() => handleToggleAllInTable(rows)}
                      disabled={bulkDeleting}
                      title={`Tout sélectionner les formats (${sectionLabel})`}
                      aria-label={`Tout sélectionner les formats dans ${sectionLabel}`}
                      className="w-4 h-4 rounded border-[#D6CEC2] accent-[#6E3B63] cursor-pointer align-middle"
                    />
                  ) : null}
                </th>
              )}
              <th className="py-2 pr-4 font-semibold">Produit / Variante</th>
              <th className="py-2 px-3 font-semibold hidden sm:table-cell">Collection</th>
              <th className="py-2 px-3 font-semibold">Prix</th>
              <th className="py-2 px-3 font-semibold">État</th>
              <th className="py-2 pl-3 font-semibold text-right">Stock disponible</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5DDD0]/80">
            {rows.map((row) => {
              const label = row.variantLabel
                ? `${row.product.name} (${row.variantLabel})`
                : row.product.name;
              const isConfirmingDelete = confirmDeleteKey === row.key;
              const isDeleting = deletingKey === row.key;
              const isSelected = Boolean(row.variantId && selectedKeys.has(row.key));
              return (
                <tr
                  key={row.key}
                  className={`transition-colors ${
                    isSelected ? 'bg-rose-50/50 hover:bg-rose-50/80' : 'hover:bg-[#FAF7F2]/60'
                  }`}
                >
                  {canBulkDelete && (
                    <td className="py-2 pr-2 w-8">
                      {row.variantId ? (
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => {}}
                          onClick={(e) => handleToggleRowSelection(row, rows, e.shiftKey)}
                          disabled={bulkDeleting}
                          aria-label={`Sélectionner le format ${row.variantLabel || ''} pour ${row.product.name}`}
                          className="w-4 h-4 rounded border-[#D6CEC2] accent-[#6E3B63] cursor-pointer align-middle"
                        />
                      ) : (
                        <span className="text-[#D6CEC2] select-none" aria-hidden="true">
                          —
                        </span>
                      )}
                    </td>
                  )}
                  <td className="py-2 pr-4">
                    <span className="font-semibold text-[#1E1B18] leading-snug block">
                      {row.product.name}
                    </span>
                    {row.variantLabel ? (
                      <span className="block text-xs text-[#5C534A]">
                        {getEffectiveVariantMode(row.product) === 'illustration' ? 'Illustration :' : 'Format :'} {row.variantLabel}
                      </span>
                    ) : row.sku ? (
                      <span className="block text-[11px] font-postal-mono text-[#5C534A]">
                        {row.sku}
                      </span>
                    ) : null}
                  </td>
                  <td className="py-2 px-3 text-xs text-[#5C534A] hidden sm:table-cell whitespace-nowrap">
                    {row.collectionLabel}
                  </td>
                  <td className="py-2 px-3 tabular-nums font-semibold text-[#1E1B18] whitespace-nowrap">
                    {formatPriceCents(row.priceCents, currency)}
                  </td>
                  <td className="py-2 px-3 text-xs font-bold whitespace-nowrap">
                    {row.status === 'out' ? (
                      <span className="text-[#C83E4D]">Épuisé</span>
                    ) : row.status === 'low' ? (
                      <span className="text-amber-800">Stock faible</span>
                    ) : (
                      <span className="text-[#21463A]">Disponible</span>
                    )}
                  </td>
                  <td className="py-2 pl-3">
                    <div className="flex items-center justify-end gap-2">
                      <StockQtyStepper
                        label={label}
                        stock={row.stock}
                        onCommit={(nextStock) =>
                          onAdjustStock(row.product, nextStock, row.variantId)
                        }
                      />
                      {row.variantId && onDeleteVariant && (
                        isConfirmingDelete ? (
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              disabled={isDeleting || bulkDeleting}
                              onClick={() => handleConfirmDeleteVariant(row)}
                              className="px-2 py-1 rounded-lg bg-[#C83E4D] hover:bg-[#B23341] disabled:opacity-50 text-white text-[11px] font-semibold whitespace-nowrap cursor-pointer"
                            >
                              {isDeleting ? 'Suppression…' : 'Supprimer'}
                            </button>
                            <button
                              type="button"
                              disabled={isDeleting || bulkDeleting}
                              onClick={() => setConfirmDeleteKey(null)}
                              className="px-2 py-1 rounded-lg border border-[#D6CEC2] bg-white hover:bg-[#FAF7F2] text-[#5C534A] text-[11px] font-semibold whitespace-nowrap cursor-pointer"
                            >
                              Annuler
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={bulkDeleting}
                            onClick={() => setConfirmDeleteKey(row.key)}
                            title={`Supprimer le format « ${row.variantLabel || 'option'} » pour ${row.product.name}`}
                            aria-label={`Supprimer le format ${row.variantLabel || ''} pour ${row.product.name}`}
                            className="w-7 h-7 rounded-lg border border-rose-200 bg-white hover:bg-rose-50 disabled:opacity-50 text-[#C83E4D] flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  };

  return (
    <div className="bg-white border border-[#E5DDD0] rounded-[24px] p-5 sm:p-6 shadow-2xs space-y-5">
      {/* Header + Search */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h2 className="font-editorial text-xl font-bold text-[#6E3B63]">
            Ajustement rapide des stocks
          </h2>
          <p className="text-xs text-[#5C534A] mt-0.5 tabular-nums">
            <span>{outRows.length} épuisé{outRows.length > 1 ? 's' : ''}</span>
            <span className="mx-1.5 text-[#D6CEC2]" aria-hidden="true">·</span>
            <span>{lowRows.length} stock faible</span>
            <span className="mx-1.5 text-[#D6CEC2]" aria-hidden="true">·</span>
            <span>{availableRows.length} disponible{availableRows.length > 1 ? 's' : ''}</span>
            {hiddenCount > 0 && (
              <>
                <span className="mx-1.5 text-[#D6CEC2]" aria-hidden="true">·</span>
                <span className="text-[#8C7B6B]">
                  {hiddenCount} non visible{hiddenCount > 1 ? 's' : ''} ignoré{hiddenCount > 1 ? 's' : ''}
                </span>
              </>
            )}
          </p>
        </div>

        {outRows.length + lowRows.length + availableRows.length > 0 && (
          <div className="relative w-full lg:w-72 shrink-0">
            <Search className="w-4 h-4 text-[#8C7B6B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Rechercher un produit ou SKU..."
              aria-label="Rechercher un produit ou SKU dans les stocks"
              className="w-full pl-9 pr-8 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs text-[#1E1B18] placeholder:text-[#8C7B6B] focus:outline-none focus:border-[#6E3B63]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Effacer la recherche"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8C7B6B] hover:text-[#1E1B18] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* BARRE D'ACTION SUPPRESSION EN MASSE */}
      {selectedTargets.length > 0 && (
        <div
          role="region"
          aria-label="Actions groupées sur les formats sélectionnés"
          className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-2xl border border-rose-200 bg-rose-50/70"
        >
          <div className="text-xs text-[#1E1B18] tabular-nums">
            <strong className="font-bold text-[#C83E4D]">
              {selectedTargets.length} format{selectedTargets.length > 1 ? 's' : ''} sélectionné{selectedTargets.length > 1 ? 's' : ''}
            </strong>
            <span className="text-[#5C534A] ml-1.5">
              ({affectedProductCount} produit{affectedProductCount > 1 ? 's' : ''})
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={bulkDeleting}
              onClick={() => {
                setSelectedKeys(new Set());
                setConfirmBulkDelete(false);
                lastClickedKeyRef.current = null;
              }}
              className="px-3 py-1.5 rounded-xl border border-[#D6CEC2] bg-white hover:bg-[#FAF7F2] text-xs font-semibold text-[#5C534A] whitespace-nowrap cursor-pointer disabled:opacity-50"
            >
              Tout désélectionner
            </button>

            {confirmBulkDelete ? (
              <>
                <button
                  type="button"
                  disabled={bulkDeleting}
                  onClick={handleExecuteBulkDelete}
                  className="px-3.5 py-1.5 rounded-xl bg-[#C83E4D] hover:bg-[#B23341] disabled:opacity-50 text-white text-xs font-bold whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>
                    {bulkDeleting
                      ? 'Suppression en cours…'
                      : `Confirmer (${selectedTargets.length})`}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={bulkDeleting}
                  onClick={() => setConfirmBulkDelete(false)}
                  className="px-3 py-1.5 rounded-xl border border-[#D6CEC2] bg-white hover:bg-[#FAF7F2] text-xs font-semibold text-[#1E1B18] whitespace-nowrap cursor-pointer disabled:opacity-50"
                >
                  Annuler
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={bulkDeleting}
                onClick={() => setConfirmBulkDelete(true)}
                className="px-3.5 py-1.5 rounded-xl bg-[#C83E4D] hover:bg-[#B23341] text-white text-xs font-bold whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Supprimer la sélection ({selectedTargets.length})</span>
              </button>
            )}
          </div>
        </div>
      )}

      {outRows.length + lowRows.length + availableRows.length === 0 ? (
        <p className="text-sm text-[#5C534A] py-8 text-center">
          {products.length === 0
            ? 'Aucun produit dans votre catalogue pour le moment.'
            : 'Aucun produit visible en boutique pour le moment (les produits en brouillon ou masqués sont exclus des stocks).'}
        </p>
      ) : (
        <>
          {/* BLOC DÉPLIANT EN HAUT DE PAGE : TOUT CE QUI EST EN DISPONIBLE */}
          <section
            aria-label="Articles disponibles en stock"
            className="border border-[#E5DDD0] rounded-2xl bg-[#FAF7F2]/60 overflow-hidden"
          >
            <button
              type="button"
              onClick={() => setAvailableOpen((prev) => !prev)}
              aria-expanded={availableOpen}
              className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-[#FAF7F2] transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <ChevronDown
                  className={`w-4 h-4 text-[#21463A] shrink-0 transition-transform duration-150 ${
                    availableOpen ? 'rotate-180' : ''
                  }`}
                />
                <span className="text-sm font-semibold text-[#1E1B18] truncate">
                  Articles disponibles
                </span>
                <span className="text-xs text-[#5C534A] tabular-nums whitespace-nowrap shrink-0">
                  {normalizedQuery
                    ? `${filteredAvailable.length} / ${availableRows.length}`
                    : `${availableRows.length} référence${availableRows.length > 1 ? 's' : ''}`}
                </span>
              </div>
              <span className="text-xs font-semibold text-[#21463A] whitespace-nowrap shrink-0">
                {availableOpen ? 'Masquer' : 'Afficher'}
              </span>
            </button>

            {availableOpen && (
              <div className="bg-white border-t border-[#E5DDD0] px-4 py-3">
                {filteredAvailable.length === 0 ? (
                  <p className="text-xs text-[#5C534A] py-4 text-center">
                    {normalizedQuery
                      ? 'Aucun article disponible ne correspond à cette recherche.'
                      : 'Aucun article disponible pour le moment.'}
                  </p>
                ) : (
                  renderStockTable(filteredAvailable, 'Articles disponibles')
                )}
              </div>
            )}
          </section>

          {/* SECTION PRIORITAIRE : ÉPUISÉS & STOCK FAIBLE */}
          <section aria-label="Stocks à surveiller" className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#6E3B63] shrink-0" />
                <h3 className="text-sm font-bold text-[#1E1B18]">
                  À surveiller (Épuisé &amp; Stock faible)
                </h3>
              </div>

              {outRows.length + lowRows.length > 0 && (
                <div className="flex items-center gap-1 p-1 bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl text-xs">
                  <button
                    type="button"
                    onClick={() => setAttentionFilter('all')}
                    className={`px-2.5 py-1 rounded-lg font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer tabular-nums ${
                      attentionFilter === 'all'
                        ? 'bg-white text-[#1E1B18] shadow-2xs'
                        : 'text-[#5C534A] hover:text-[#1E1B18]'
                    }`}
                  >
                    Tout ({filteredOut.length + filteredLow.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setAttentionFilter('out')}
                    className={`px-2.5 py-1 rounded-lg font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer tabular-nums ${
                      attentionFilter === 'out'
                        ? 'bg-white text-[#C83E4D] shadow-2xs'
                        : 'text-[#5C534A] hover:text-[#1E1B18]'
                    }`}
                  >
                    Épuisés ({filteredOut.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setAttentionFilter('low')}
                    className={`px-2.5 py-1 rounded-lg font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer tabular-nums ${
                      attentionFilter === 'low'
                        ? 'bg-white text-amber-800 shadow-2xs'
                        : 'text-[#5C534A] hover:text-[#1E1B18]'
                    }`}
                  >
                    Stock faible ({filteredLow.length})
                  </button>
                </div>
              )}
            </div>

            {visibleAttentionRows.length === 0 ? (
              <div className="border border-[#E5DDD0] rounded-2xl bg-[#FAF7F2]/50 py-8 px-4 text-center space-y-2">
                <p className="text-sm font-semibold text-[#1E1B18]">
                  {normalizedQuery
                    ? 'Aucune alerte de stock ne correspond à cette recherche.'
                    : 'Aucun article épuisé ou en stock faible !'}
                </p>
                {!normalizedQuery && availableRows.length > 0 && !availableOpen && (
                  <button
                    type="button"
                    onClick={() => setAvailableOpen(true)}
                    className="text-xs font-semibold text-[#21463A] hover:underline cursor-pointer"
                  >
                    Déplier les {availableRows.length} articles disponibles
                  </button>
                )}
              </div>
            ) : (
              renderStockTable(visibleAttentionRows, 'À surveiller')
            )}
          </section>
        </>
      )}
    </div>
  );
};
