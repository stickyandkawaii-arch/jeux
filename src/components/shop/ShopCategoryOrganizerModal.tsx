import React, { useMemo, useState } from 'react';
import {
  CheckSquare,
  FolderOpen,
  FolderPlus,
  GripVertical,
  Package,
  Search,
  Square,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { ShopCollectionCategory, ShopProduct } from '../../types';
import { SHOP_CATEGORY_LABELS } from '../../data/defaultShopSettings';

export interface ShopCategoryOrganizerModalProps {
  isOpen: boolean;
  products: ShopProduct[];
  customCategoryNames: string[];
  onClose: () => void;
  onCreateCategory: (name: string) => Promise<void> | void;
  onDeleteCategory: (name: string) => Promise<void> | void;
  onAssignProducts: (
    productIds: string[],
    targetType: 'base' | 'custom' | 'clear_custom',
    targetValue: string
  ) => Promise<void> | void;
}

function normalizeText(val: string): string {
  return String(val || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export const ShopCategoryOrganizerModal: React.FC<ShopCategoryOrganizerModalProps> = ({
  isOpen,
  products,
  customCategoryNames,
  onClose,
  onCreateCategory,
  onDeleteCategory,
  onAssignProducts,
}) => {
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState<string>('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [draggingIds, setDraggingIds] = useState<string[]>([]);
  const [dragOverKey, setDragOverKey] = useState<string | null>(null);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [busy, setBusy] = useState(false);

  const filteredProducts = useMemo(() => {
    const q = normalizeText(search);
    return products.filter((p) => {
      const effectiveCol = (p.collectionName || p.subCategory || '').trim();
      if (filterMode === 'no_custom') {
        if (effectiveCol) return false;
      } else if (
        filterMode === 'collections_actuelles' ||
        filterMode === 'anciennes_collections' ||
        filterMode === 'hors_collections'
      ) {
        if (p.category !== filterMode) return false;
      } else if (filterMode.startsWith('custom:')) {
        const target = filterMode.slice('custom:'.length).toLowerCase();
        if (effectiveCol.toLowerCase() !== target) return false;
      }

      if (!q) return true;
      const catLabel = SHOP_CATEGORY_LABELS[p.category]?.label || '';
      const haystack = normalizeText(
        [p.name, p.sku || '', effectiveCol, catLabel].join(' ')
      );
      return haystack.includes(q);
    });
  }, [products, search, filterMode]);

  if (!isOpen) return null;

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleToggleAllVisible = () => {
    const visibleIds = filteredProducts.map((p) => p.id);
    const allSelected =
      visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id));
    if (allSelected) {
      const visibleSet = new Set(visibleIds);
      setSelectedIds((prev) => prev.filter((id) => !visibleSet.has(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
    }
  };

  const executeAssign = async (
    ids: string[],
    targetType: 'base' | 'custom' | 'clear_custom',
    targetValue: string
  ) => {
    if (ids.length === 0 || busy) return;
    setBusy(true);
    try {
      await onAssignProducts(ids, targetType, targetValue);
      setSelectedIds((prev) => prev.filter((id) => !ids.includes(id)));
    } finally {
      setBusy(false);
    }
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newCategoryName.trim();
    if (!clean || busy) return;
    setBusy(true);
    try {
      await onCreateCategory(clean);
      setNewCategoryName('');
    } finally {
      setBusy(false);
    }
  };

  const resolveDropIds = (e: React.DragEvent): string[] => {
    const raw = e.dataTransfer.getData('application/x-sk-product-ids');
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed.map(String);
      } catch {
        // fallback below
      }
    }
    const single = e.dataTransfer.getData('text/plain');
    if (single) return [single];
    return draggingIds;
  };

  const uncategorizedCount = products.filter(
    (p) => !(p.collectionName || p.subCategory || '').trim()
  ).length;

  return (
    <div
      className="fixed inset-0 z-[120] bg-black/55 backdrop-blur-xs p-2 sm:p-5 flex items-center justify-center"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-6xl h-[92vh] bg-white rounded-[24px] border border-[#E5DDD0] shadow-2xl flex flex-col overflow-hidden">
        {/* Top Modal Header */}
        <div className="px-5 py-4 border-b border-[#E5DDD0] bg-[#FAF7F2] flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2 className="font-editorial text-lg sm:text-xl font-bold text-[#21463A] flex items-center gap-2">
              <FolderOpen className="w-5 h-5 text-[#B82E3D] shrink-0" />
              <span>Classer les produits par catégories &amp; collections</span>
            </h2>
            <p className="text-xs text-[#5C534A] mt-0.5">
              Fais glisser un produit de la liste de gauche vers une catégorie ou une collection à droite — ou coche plusieurs produits puis clique à droite.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="p-2 rounded-xl bg-white hover:bg-[#EFEAE1] border border-[#D6CEC2] text-[#1E1B18] cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Split Body: Left Products / Right Categories & Collections */}
        <div className="grid grid-cols-1 md:grid-cols-12 flex-1 min-h-0 overflow-hidden">
          {/* LEFT PANE: PRODUCTS LIST */}
          <div className="md:col-span-7 flex flex-col min-h-0 border-b md:border-b-0 md:border-r border-[#E5DDD0] bg-white">
            <div className="p-3.5 sm:p-4 border-b border-[#E5DDD0] space-y-2.5 shrink-0 bg-[#FFFDF9]">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="w-4 h-4 text-[#8E8478] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Rechercher un produit (nom, SKU, collection, catégorie…)"
                    className="w-full pl-9 pr-8 py-2 bg-[#FAF7F2] border border-[#D6CEC2] focus:border-[#21463A] rounded-xl text-xs text-[#1E1B18] outline-none select-text"
                  />
                  {search && (
                    <button
                      type="button"
                      onClick={() => setSearch('')}
                      aria-label="Effacer la recherche"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8E8478] hover:text-[#1E1B18] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <select
                  value={filterMode}
                  onChange={(e) => setFilterMode(e.target.value)}
                  className="px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs font-semibold text-[#1E1B18]"
                >
                  <option value="all">Tous les produits ({products.length})</option>
                  <option value="no_custom">
                    Sans collection ({uncategorizedCount})
                  </option>
                  <option value="collections_actuelles">Collections actuelles</option>
                  <option value="anciennes_collections">Anciennes collections</option>
                  <option value="hors_collections">Hors collections</option>
                  {customCategoryNames.map((cat) => (
                    <option key={cat} value={`custom:${cat}`}>
                      Collection : {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleToggleAllVisible}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] text-[#1E1B18] text-[11px] font-bold cursor-pointer"
                  >
                    {filteredProducts.length > 0 &&
                    filteredProducts.every((p) => selectedIds.includes(p.id)) ? (
                      <CheckSquare className="w-3.5 h-3.5 text-[#21463A]" />
                    ) : (
                      <Square className="w-3.5 h-3.5 text-[#8E8478]" />
                    )}
                    <span>Tout cocher ({filteredProducts.length})</span>
                  </button>
                  {selectedIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedIds([])}
                      className="text-[11px] font-semibold text-[#B82E3D] hover:underline cursor-pointer"
                    >
                      Tout décocher
                    </button>
                  )}
                </div>
                <span className="text-[11px] text-[#5C534A] font-medium">
                  {selectedIds.length > 0
                    ? `${selectedIds.length} sélectionné(s) · clique une catégorie ou collection à droite`
                    : `${filteredProducts.length} produit(s) affiché(s)`}
                </span>
              </div>
            </div>

            {/* Independently scrollable products list */}
            <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-1.5">
              {filteredProducts.length === 0 ? (
                <div className="py-12 text-center text-xs text-[#6E655B]">
                  Aucun produit ne correspond à ce filtre.
                </div>
              ) : (
                filteredProducts.map((p) => {
                  const isSelected = selectedIds.includes(p.id);
                  const isDragging = draggingIds.includes(p.id);
                  const thumb = p.imageUrl || p.galleryUrls?.[0];
                  const colLabel = (p.collectionName || p.subCategory || '').trim();
                  return (
                    <div
                      key={p.id}
                      draggable
                      onDragStart={(e) => {
                        const idsToDrag = isSelected ? selectedIds : [p.id];
                        setDraggingIds(idsToDrag);
                        e.dataTransfer.effectAllowed = 'move';
                        e.dataTransfer.setData('text/plain', p.id);
                        e.dataTransfer.setData(
                          'application/x-sk-product-ids',
                          JSON.stringify(idsToDrag)
                        );
                      }}
                      onDragEnd={() => {
                        setDraggingIds([]);
                        setDragOverKey(null);
                      }}
                      className={`flex items-center gap-2.5 p-2 rounded-xl border transition-all select-none cursor-grab active:cursor-grabbing ${
                        isDragging
                          ? 'opacity-50 border-[#21463A] bg-[#EEF6F3]'
                          : isSelected
                          ? 'bg-[#EEF6F3]/80 border-[#21463A]/50 shadow-2xs'
                          : 'bg-white border-[#E5DDD0] hover:border-[#21463A]/40 hover:bg-[#FAF7F2]/60'
                      }`}
                    >
                      <GripVertical className="w-4 h-4 text-[#8E8478] shrink-0" />
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleSelect(p.id)}
                        onClick={(e) => e.stopPropagation()}
                        className="rounded text-[#21463A] cursor-pointer shrink-0"
                        aria-label={`Sélectionner ${p.name}`}
                      />
                      {thumb ? (
                        <img
                          src={thumb}
                          alt=""
                          referrerPolicy="no-referrer"
                          className="w-10 h-10 rounded-lg object-cover border border-[#E5DDD0] shrink-0 bg-[#FAF7F2]"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-lg border border-[#E5DDD0] bg-[#FAF7F2] flex items-center justify-center shrink-0">
                          <Package className="w-4 h-4 text-[#8E8478]" />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-xs sm:text-[13px] font-bold text-[#1E1B18] truncate">
                          {p.name}
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                          <span className="text-[10px] font-semibold px-1.5 py-0.2 rounded bg-[#FAF7F2] border border-[#E5DDD0] text-[#5C534A]">
                            {SHOP_CATEGORY_LABELS[p.category]?.shortLabel || p.category}
                          </span>
                          {colLabel ? (
                            <span className="inline-flex items-center gap-0.5 text-[10px] font-bold px-1.5 py-0.2 rounded bg-[#FDF2F3] border border-[#EAC8CB] text-[#B82E3D]">
                              <Tag className="w-2.5 h-2.5" />
                              {colLabel}
                            </span>
                          ) : (
                            <span className="text-[10px] italic text-[#8E8478]">
                              Sans collection
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* RIGHT PANE: CATEGORIES & COLLECTIONS DROP ZONES */}
          <div className="md:col-span-5 flex flex-col min-h-0 bg-[#FAF7F2]">
            {/* Create Collection Form */}
            <div className="p-3.5 sm:p-4 border-b border-[#E5DDD0] bg-[#FAF7F2] shrink-0 space-y-2">
              <form onSubmit={handleCreateSubmit} className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  placeholder="Créer une nouvelle collection…"
                  className="flex-1 px-3 py-2 bg-white border border-[#D6CEC2] focus:border-[#B82E3D] rounded-xl text-xs text-[#1E1B18] outline-none select-text"
                />
                <button
                  type="submit"
                  disabled={!newCategoryName.trim() || busy}
                  className="px-3 py-2 rounded-xl bg-[#B82E3D] hover:bg-[#992230] disabled:opacity-45 text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1 shrink-0 transition-colors"
                >
                  <FolderPlus className="w-3.5 h-3.5" />
                  <span>Créer</span>
                </button>
              </form>
              <p className="text-[11px] text-[#5C534A]">
                Chaque collection sert pour le classement, les promos, le fil d’Ariane et le SEO.
              </p>
            </div>

            {/* Independently scrollable categories & collections list */}
            <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-4">
              {/* Base categories */}
              <div className="space-y-1.5">
                <p className="text-[11px] font-bold text-[#6E655B] uppercase tracking-wider">
                  Catégories principales
                </p>
                {(
                  [
                    'collections_actuelles',
                    'anciennes_collections',
                    'hors_collections',
                  ] as ShopCollectionCategory[]
                ).map((baseCat) => {
                  const dropKey = `base:${baseCat}`;
                  const count = products.filter((p) => p.category === baseCat).length;
                  const isOver = dragOverKey === dropKey;
                  return (
                    <div
                      key={dropKey}
                      onDragOver={(e) => {
                        e.preventDefault();
                        e.dataTransfer.dropEffect = 'move';
                        if (dragOverKey !== dropKey) setDragOverKey(dropKey);
                      }}
                      onDragLeave={() => {
                        if (dragOverKey === dropKey) setDragOverKey(null);
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        const ids = resolveDropIds(e);
                        setDragOverKey(null);
                        setDraggingIds([]);
                        if (ids.length > 0) executeAssign(ids, 'base', baseCat);
                      }}
                      onClick={() => {
                        if (selectedIds.length > 0) {
                          executeAssign(selectedIds, 'base', baseCat);
                        }
                      }}
                      className={`flex items-center justify-between gap-2 p-3 rounded-xl border-2 transition-all select-none ${
                        isOver
                          ? 'bg-[#EEF6F3] border-[#21463A] text-[#21463A] shadow-md scale-[1.01]'
                          : draggingIds.length > 0
                          ? 'bg-white border-dashed border-[#21463A]/60 text-[#21463A]'
                          : selectedIds.length > 0
                          ? 'bg-white border-[#21463A]/40 hover:bg-[#EEF6F3] cursor-pointer text-[#1E1B18]'
                          : 'bg-white border-[#E5DDD0] text-[#1E1B18]'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-xs sm:text-[13px] font-bold truncate">
                          {SHOP_CATEGORY_LABELS[baseCat].label}
                        </p>
                        {selectedIds.length > 0 && (
                          <p className="text-[10px] font-semibold text-[#21463A]">
                            Cliquer pour déplacer {selectedIds.length} produit(s) ici
                          </p>
                        )}
                      </div>
                      <span className="px-2 py-0.5 rounded-lg bg-[#FAF7F2] border border-[#E5DDD0] text-[11px] font-bold text-[#5C534A] tabular-nums shrink-0">
                        {count}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Collections */}
              <div className="space-y-1.5">
                <p className="text-[11px] font-bold text-[#992230] uppercase tracking-wider">
                  Collections ({customCategoryNames.length})
                </p>
                {customCategoryNames.length === 0 ? (
                  <p className="text-xs text-[#6E655B] bg-white/70 border border-dashed border-[#D6CEC2] rounded-xl p-3 text-center">
                    Crée ta première collection ci-dessus pour y glisser des produits.
                  </p>
                ) : (
                  customCategoryNames.map((catName) => {
                    const dropKey = `custom:${catName}`;
                    const count = products.filter(
                      (p) =>
                        (p.collectionName || p.subCategory || '').trim().toLowerCase() ===
                        catName.toLowerCase()
                    ).length;
                    const isOver = dragOverKey === dropKey;
                    return (
                      <div
                        key={dropKey}
                        onDragOver={(e) => {
                          e.preventDefault();
                          e.dataTransfer.dropEffect = 'move';
                          if (dragOverKey !== dropKey) setDragOverKey(dropKey);
                        }}
                        onDragLeave={() => {
                          if (dragOverKey === dropKey) setDragOverKey(null);
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          const ids = resolveDropIds(e);
                          setDragOverKey(null);
                          setDraggingIds([]);
                          if (ids.length > 0) executeAssign(ids, 'custom', catName);
                        }}
                        onClick={() => {
                          if (selectedIds.length > 0) {
                            executeAssign(selectedIds, 'custom', catName);
                          }
                        }}
                        className={`flex items-center justify-between gap-2 p-3 rounded-xl border-2 transition-all select-none ${
                          isOver
                            ? 'bg-[#FDF2F3] border-[#B82E3D] text-[#B82E3D] shadow-md scale-[1.01]'
                            : draggingIds.length > 0
                            ? 'bg-white border-dashed border-[#B82E3D]/60 text-[#B82E3D]'
                            : selectedIds.length > 0
                            ? 'bg-white border-[#EAC8CB] hover:bg-[#FDF2F3] cursor-pointer text-[#1E1B18]'
                            : 'bg-white border-[#E5DDD0] text-[#1E1B18]'
                        }`}
                      >
                        <div className="min-w-0 flex items-center gap-2">
                          <Tag className="w-3.5 h-3.5 text-[#B82E3D] shrink-0" />
                          <div className="min-w-0">
                            <p className="text-xs sm:text-[13px] font-bold truncate">{catName}</p>
                            {selectedIds.length > 0 && (
                              <p className="text-[10px] font-semibold text-[#B82E3D]">
                                Cliquer pour classer {selectedIds.length} produit(s) ici
                              </p>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="px-2 py-0.5 rounded-lg bg-[#FDF2F3] border border-[#EAC8CB] text-[11px] font-bold text-[#B82E3D] tabular-nums">
                            {count}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteCategory(catName);
                            }}
                            title={`Supprimer la collection ${catName}`}
                            className="p-1 rounded-lg text-[#8E8478] hover:text-[#B82E3D] hover:bg-rose-50 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}

                {/* Clear collection drop zone */}
                {customCategoryNames.length > 0 && (
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      e.dataTransfer.dropEffect = 'move';
                      if (dragOverKey !== 'clear_custom') setDragOverKey('clear_custom');
                    }}
                    onDragLeave={() => {
                      if (dragOverKey === 'clear_custom') setDragOverKey(null);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      const ids = resolveDropIds(e);
                      setDragOverKey(null);
                      setDraggingIds([]);
                      if (ids.length > 0) executeAssign(ids, 'clear_custom', '');
                    }}
                    onClick={() => {
                      if (selectedIds.length > 0) {
                        executeAssign(selectedIds, 'clear_custom', '');
                      }
                    }}
                    className={`mt-2 p-2.5 rounded-xl border-2 border-dashed text-center text-xs font-semibold transition-all select-none ${
                      dragOverKey === 'clear_custom'
                        ? 'bg-stone-200 border-stone-500 text-stone-900'
                        : selectedIds.length > 0
                        ? 'bg-white/70 border-stone-300 text-stone-700 hover:bg-stone-100 cursor-pointer'
                        : 'bg-white/50 border-stone-300 text-stone-500'
                    }`}
                  >
                    Retirer la collection (déposer ici)
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
