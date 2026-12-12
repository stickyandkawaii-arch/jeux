import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Calendar,
  Check,
  GripVertical,
  Package,
  Save,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { ShopProduct } from '../../types';
import { SHOP_CATEGORY_LABELS } from '../../data/defaultShopSettings';
import { getThumbnailCropStyle } from '../../utils/thumbnailCrop';

interface ShopBulkDatesModalProps {
  isOpen: boolean;
  products: ShopProduct[];
  onClose: () => void;
  onSaveProducts: (updatedProducts: ShopProduct[]) => Promise<void>;
}

function toDatetimeLocalInput(ts?: number): string {
  const safe = typeof ts === 'number' && Number.isFinite(ts) && ts > 0 ? ts : Date.now();
  const d = new Date(safe);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

function fromDatetimeLocalInput(val: string, fallback: number): number {
  if (!val) return fallback;
  const parsed = new Date(val).getTime();
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export const ShopBulkDatesModal: React.FC<ShopBulkDatesModalProps> = ({
  isOpen,
  products,
  onClose,
  onSaveProducts,
}) => {
  const [orderedIds, setOrderedIds] = useState<string[]>([]);
  const [datesById, setDatesById] = useState<Record<string, number>>({});
  const [search, setSearch] = useState('');
  const [saving, setSaving] = useState(false);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const sorted = [...products].sort(
      (a, b) => (b.createdAt || b.updatedAt || 0) - (a.createdAt || a.updatedAt || 0)
    );
    setOrderedIds(sorted.map((p) => p.id));
    const map: Record<string, number> = {};
    sorted.forEach((p) => {
      map[p.id] = p.createdAt || p.updatedAt || Date.now();
    });
    setDatesById(map);
    setSearch('');
  }, [isOpen, products]);

  const productById = useMemo(() => {
    const map = new Map<string, ShopProduct>();
    products.forEach((p) => map.set(p.id, p));
    return map;
  }, [products]);

  const changedIds = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => {
      const orig = p.createdAt || p.updatedAt || 0;
      const next = datesById[p.id];
      if (typeof next === 'number' && Math.abs(next - orig) >= 60_000) {
        set.add(p.id);
      }
    });
    return set;
  }, [products, datesById]);

  const visibleIds = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return orderedIds;
    return orderedIds.filter((id) => {
      const p = productById.get(id);
      if (!p) return false;
      return `${p.name} ${p.collectionName || ''} ${p.sku || ''}`.toLowerCase().includes(q);
    });
  }, [orderedIds, productById, search]);

  if (!isOpen) return null;

  const moveItem = (id: string, delta: -1 | 1) => {
    setOrderedIds((prev) => {
      const idx = prev.indexOf(id);
      if (idx < 0) return prev;
      const nextIdx = idx + delta;
      if (nextIdx < 0 || nextIdx >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(nextIdx, 0, item);
      return copy;
    });
  };

  const handleDropOnRow = (targetId: string) => {
    if (!draggedId || draggedId === targetId) {
      setDraggedId(null);
      setDragOverId(null);
      return;
    }
    setOrderedIds((prev) => {
      const fromIdx = prev.indexOf(draggedId);
      const toIdx = prev.indexOf(targetId);
      if (fromIdx < 0 || toIdx < 0) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(fromIdx, 1);
      copy.splice(toIdx, 0, moved);
      return copy;
    });
    setDraggedId(null);
    setDragOverId(null);
  };

  const handleAutoAssignDatesFromOrder = () => {
    // Space products cleanly by 1 hour descending from current time (newest = index 0)
    const baseMs = Math.floor(Date.now() / 60_000) * 60_000;
    const stepMs = 60 * 60 * 1000;
    const nextMap: Record<string, number> = {};
    orderedIds.forEach((id, idx) => {
      nextMap[id] = baseMs - idx * stepMs;
    });
    setDatesById(nextMap);
  };

  const handleSortListByEditedDates = () => {
    setOrderedIds((prev) =>
      [...prev].sort((a, b) => (datesById[b] || 0) - (datesById[a] || 0))
    );
  };

  const handleSaveAll = async () => {
    const toUpdate: ShopProduct[] = [];
    const now = Date.now();
    for (const p of products) {
      const nextDate = datesById[p.id];
      const origDate = p.createdAt || p.updatedAt || 0;
      if (typeof nextDate === 'number' && Math.abs(nextDate - origDate) >= 1000) {
        toUpdate.push({
          ...p,
          createdAt: nextDate,
          updatedAt: now,
        });
      }
    }
    if (toUpdate.length === 0) {
      onClose();
      return;
    }
    setSaving(true);
    try {
      await onSaveProducts(toUpdate);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1E1B18]/65 backdrop-blur-xs flex items-center justify-center p-2.5 sm:p-5 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div className="w-full max-w-4xl bg-white border-2 border-[#D4E0DC] rounded-[24px] shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-[#21463A] to-[#1A382E] text-white flex items-start justify-between gap-3 shrink-0">
          <div className="space-y-1 min-w-0">
            <h3 className="font-editorial text-lg sm:text-xl font-bold flex items-center gap-2">
              <Calendar className="w-5 h-5 text-[#FBE192] shrink-0" />
              <span>Modifier toutes les dates &amp; l’ordre chronologique</span>
            </h3>
            <p className="text-xs text-white/80 leading-relaxed">
              Change directement la date de chaque produit, ou glisse-dépose les lignes dans l’ordre voulu puis clique sur « Aligner les dates sur cet ordre ».
            </p>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="Fermer"
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Toolbar */}
        <div className="px-4 sm:px-5 py-3 bg-[#FAF7F2] border-b border-[#E5DDD0] flex flex-wrap items-center gap-2.5 shrink-0">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-[#8E8478] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filtrer par nom ou catégorie..."
              className="w-full pl-9 pr-3 py-2 bg-white border border-[#D6CEC2] rounded-xl text-xs select-text"
            />
          </div>

          <button
            type="button"
            onClick={handleAutoAssignDatesFromOrder}
            className="px-3.5 py-2 rounded-xl bg-[#EEF6F3] hover:bg-[#DCECE5] border border-[#21463A]/30 text-[#21463A] text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 transition-colors"
            title="Attribue automatiquement des dates décroissantes correspondant exactement à l'ordre affiché"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#C99A3B]" />
            <span>Aligner les dates sur cet ordre</span>
          </button>

          <button
            type="button"
            onClick={handleSortListByEditedDates}
            className="px-3 py-2 rounded-xl bg-white hover:bg-[#EFEAE1] border border-[#D6CEC2] text-[#1E1B18] text-xs font-semibold cursor-pointer transition-colors"
          >
            Trier par date ↓
          </button>
        </div>

        {/* Product List — Thumbnail + Product Name ALWAYS visible */}
        <div className="flex-1 overflow-y-auto divide-y divide-[#E5DDD0]">
          {visibleIds.map((id, visibleIdx) => {
            const prod = productById.get(id);
            if (!prod) return null;
            const globalIdx = orderedIds.indexOf(id);
            const currentTs = datesById[id] || prod.createdAt || Date.now();
            const isChanged = changedIds.has(id);
            const isDragTarget = dragOverId === id && draggedId && draggedId !== id;

            return (
              <div
                key={id}
                draggable={!search.trim()}
                onDragStart={(e) => {
                  setDraggedId(id);
                  e.dataTransfer.effectAllowed = 'move';
                  e.dataTransfer.setData('text/plain', id);
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (draggedId && draggedId !== id) {
                    setDragOverId(id);
                  }
                }}
                onDragLeave={() => {
                  if (dragOverId === id) setDragOverId(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  handleDropOnRow(id);
                }}
                onDragEnd={() => {
                  setDraggedId(null);
                  setDragOverId(null);
                }}
                className={`px-3.5 sm:px-5 py-3 flex flex-wrap sm:flex-nowrap items-center gap-3 transition-colors ${
                  isDragTarget
                    ? 'bg-[#EEF6F3] ring-2 ring-inset ring-[#21463A]'
                    : isChanged
                    ? 'bg-amber-50/60'
                    : 'bg-white hover:bg-[#FAF7F2]/70'
                }`}
              >
                {/* Rank + Drag Handle */}
                <div className="flex items-center gap-1.5 shrink-0">
                  {!search.trim() && (
                    <span
                      className="text-[#8E8478] hover:text-[#21463A] cursor-grab active:cursor-grabbing p-0.5"
                      title="Glisser pour réordonner"
                    >
                      <GripVertical className="w-4 h-4" />
                    </span>
                  )}
                  <span className="w-7 text-center font-postal-mono text-[11px] font-bold text-[#7D746A]">
                    #{globalIdx + 1}
                  </span>
                </div>

                {/* Product Thumbnail — ALWAYS VISIBLE */}
                <div className="w-12 h-12 rounded-xl overflow-hidden bg-[#F4EBE4] border border-[#E5DDD0] shrink-0">
                  {prod.imageUrl ? (
                    <img
                      src={prod.imageUrl}
                      alt={prod.imageAlt || prod.name}
                      referrerPolicy="no-referrer"
                      style={getThumbnailCropStyle(prod.seo?.thumbnailCrop)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[#8E8478]">
                      <Package className="w-5 h-5" />
                    </div>
                  )}
                </div>

                {/* Product Name + Category — ALWAYS VISIBLE */}
                <div className="flex-1 min-w-[160px]">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <p className="font-semibold text-sm text-[#1E1B18] leading-snug">
                      {prod.name}
                    </p>
                    {isChanged && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300">
                        Modifié
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-[#6E655B] truncate">
                    {SHOP_CATEGORY_LABELS[prod.category]?.shortLabel || prod.category}
                    {prod.collectionName ? ` · ${prod.collectionName}` : ''}
                  </p>
                </div>

                {/* Order Up/Down + Exact Datetime Input */}
                <div className="flex items-center gap-2 w-full sm:w-auto justify-end shrink-0">
                  {!search.trim() && (
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        disabled={globalIdx <= 0}
                        onClick={() => moveItem(id, -1)}
                        className="p-1.5 rounded-lg border border-[#D6CEC2] bg-[#FAF7F2] hover:bg-white text-[#1E1B18] disabled:opacity-35 cursor-pointer"
                        title="Monter"
                        aria-label={`Monter ${prod.name}`}
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={globalIdx >= orderedIds.length - 1}
                        onClick={() => moveItem(id, 1)}
                        className="p-1.5 rounded-lg border border-[#D6CEC2] bg-[#FAF7F2] hover:bg-white text-[#1E1B18] disabled:opacity-35 cursor-pointer"
                        title="Descendre"
                        aria-label={`Descendre ${prod.name}`}
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  <input
                    type="datetime-local"
                    aria-label={`Date chronologique de ${prod.name}`}
                    value={toDatetimeLocalInput(currentTs)}
                    onChange={(e) => {
                      const nextTs = fromDatetimeLocalInput(e.target.value, currentTs);
                      setDatesById((prev) => ({ ...prev, [id]: nextTs }));
                    }}
                    className="px-2.5 py-1.5 bg-[#FAF7F2] border border-[#D6CEC2] focus:border-[#21463A] rounded-xl text-xs font-postal-mono text-[#1E1B18] focus:outline-none"
                  />
                </div>
              </div>
            );
          })}
          {visibleIds.length === 0 && (
            <p className="py-10 text-center text-xs text-[#6E655B]">
              Aucun produit ne correspond à « {search} ».
            </p>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 bg-[#FAF7F2] border-t border-[#E5DDD0] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <p className="text-xs font-semibold text-[#5C534A]">
            {changedIds.size > 0 ? (
              <span className="text-[#21463A] inline-flex items-center gap-1.5">
                <Check className="w-4 h-4 text-emerald-600" />
                {changedIds.size} produit{changedIds.size > 1 ? 's' : ''} à mettre à jour
              </span>
            ) : (
              'Modifie les dates ou l’ordre ci-dessus puis enregistre.'
            )}
          </p>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-white border border-[#D6CEC2] text-xs font-bold text-[#5C534A] cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveAll}
              className="px-5 py-2.5 rounded-full bg-[#21463A] hover:bg-[#B82E3D] text-white text-xs sm:text-sm font-bold cursor-pointer inline-flex items-center gap-1.5 shadow-sm disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>
                {saving
                  ? 'Enregistrement…'
                  : changedIds.size > 0
                  ? `Enregistrer (${changedIds.size})`
                  : 'Fermer'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
