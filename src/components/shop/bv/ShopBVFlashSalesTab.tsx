import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Plus,
  Sparkles,
  Trash2,
  Zap,
  Ban,
} from 'lucide-react';
import { ShopCollectionCategory, ShopFlashSale, ShopProduct } from '../../../types';
import { SHOP_CATEGORY_LABELS, formatPriceCents } from '../../../data/defaultShopSettings';
import {
  isProductNewActive,
  parisDatetimeLocalToTimestamp,
  timestampToParisDatetimeLocal,
} from '../../../utils/shopPricing';

interface ShopBVFlashSalesTabProps {
  products: ShopProduct[];
  flashSales: ShopFlashSale[];
  currency?: string;
  onSaveFlashSale: (sale: ShopFlashSale) => Promise<void> | void;
  onDeleteFlashSale: (saleId: string) => Promise<void> | void;
}

export const ShopBVFlashSalesTab: React.FC<ShopBVFlashSalesTabProps> = ({
  products,
  flashSales,
  currency = 'EUR',
  onSaveFlashSale,
  onDeleteFlashSale,
}) => {
  const [filterStatus, setFilterStatus] = useState<'all' | 'active' | 'scheduled' | 'ended'>('all');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [discountType, setDiscountType] = useState<'percent' | 'fixed_amount'>('percent');
  const [discountValue, setDiscountValue] = useState('20');
  const [targetMode, setTargetMode] = useState<'products' | 'categories'>('products');
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);
  const [selectedCategories, setSelectedCategories] = useState<ShopCollectionCategory[]>([]);
  const [selectedCollections, setSelectedCollections] = useState<string[]>([]);
  const [startsLocal, setStartsLocal] = useState(() => timestampToParisDatetimeLocal(Date.now()));
  const [endsLocal, setEndsLocal] = useState(() =>
    timestampToParisDatetimeLocal(Date.now() + 24 * 3600 * 1000)
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [confirmDeleteSale, setConfirmDeleteSale] = useState<ShopFlashSale | null>(null);

  const now = Date.now();

  const availableCollections = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => {
      if (p.collectionName && p.collectionName.trim()) set.add(p.collectionName.trim());
      if (p.subCategory && p.subCategory.trim()) set.add(p.subCategory.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'fr'));
  }, [products]);

  const conflictingNewProducts = useMemo(() => {
    const startTs = parisDatetimeLocalToTimestamp(startsLocal) || now;
    return products.filter((p) => {
      if (!isProductNewActive(p, startTs)) return false;
      if (targetMode === 'products') return selectedProductIds.includes(p.id);
      const catMatch = selectedCategories.includes(p.category);
      const colStr = (p.collectionName || p.subCategory || '').trim().toLowerCase();
      const colMatch =
        Boolean(colStr) &&
        selectedCollections.some(
          (c) => c.trim().toLowerCase() === colStr
        );
      return catMatch || colMatch;
    });
  }, [
    products,
    targetMode,
    selectedProductIds,
    selectedCategories,
    selectedCollections,
    startsLocal,
    now,
  ]);

  const startEdit = (sale?: ShopFlashSale) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    if (!sale) {
      setEditingId('__new__');
      setTitle('');
      setDiscountType('percent');
      setDiscountValue('20');
      setTargetMode('products');
      setSelectedProductIds([]);
      setSelectedCategories([]);
      setSelectedCollections([]);
      setStartsLocal(timestampToParisDatetimeLocal(Date.now()));
      setEndsLocal(timestampToParisDatetimeLocal(Date.now() + 24 * 3600 * 1000));
      return;
    }
    setEditingId(sale.id);
    setTitle(sale.title || sale.name || '');
    setDiscountType(sale.discountType === 'percent' ? 'percent' : 'fixed_amount');
    const rawVal = Number(sale.discountValue ?? sale.value ?? 0);
    setDiscountValue(
      sale.discountType === 'percent'
        ? String(rawVal)
        : (rawVal / 100).toFixed(2).replace('.', ',')
    );
    setTargetMode((sale.targetMode || sale.targetType) === 'categories' ? 'categories' : 'products');
    setSelectedProductIds(sale.productIds || []);
    setSelectedCategories(sale.categories || []);
    setSelectedCollections(
      Array.from(new Set([...(sale.customCategories || []), ...(sale.subCategories || [])]))
    );
    setStartsLocal(timestampToParisDatetimeLocal(sale.startsAt));
    setEndsLocal(timestampToParisDatetimeLocal(sale.endsAt));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const startsAt = parisDatetimeLocalToTimestamp(startsLocal);
    const endsAt = parisDatetimeLocalToTimestamp(endsLocal);
    if (!title.trim()) {
      setErrorMsg('Indiquez un titre pour la vente flash.');
      return;
    }
    if (!startsAt || !endsAt || endsAt <= startsAt) {
      setErrorMsg('La date de fin doit être strictement postérieure à la date de début.');
      return;
    }
    if (targetMode === 'products' && selectedProductIds.length === 0) {
      setErrorMsg('Sélectionnez au moins un produit.');
      return;
    }
    if (
      targetMode === 'categories' &&
      selectedCategories.length === 0 &&
      selectedCollections.length === 0
    ) {
      setErrorMsg('Sélectionnez au moins une catégorie ou une collection.');
      return;
    }

    const cleanVal =
      discountType === 'percent'
        ? Math.min(90, Math.max(1, Math.round(Number(discountValue) || 0)))
        : Math.max(10, Math.round(parseFloat(discountValue.replace(',', '.')) * 100) || 0);

    if (cleanVal <= 0) {
      setErrorMsg('Indiquez une remise valide.');
      return;
    }

    const cleanProductIds =
      targetMode === 'products'
        ? selectedProductIds.filter((pid) => {
            const p = products.find((x) => x.id === pid);
            return p && !isProductNewActive(p, startsAt);
          })
        : [];

    const saleObj: ShopFlashSale = {
      id: editingId && editingId !== '__new__' ? editingId : `flash_${now}`,
      name: title.trim(),
      title: title.trim(),
      active: true,
      discountType,
      value: cleanVal,
      discountValue: cleanVal,
      targetType: targetMode,
      targetMode,
      productIds: cleanProductIds,
      categories: targetMode === 'categories' ? selectedCategories : [],
      customCategories:
        targetMode === 'categories' && selectedCollections.length > 0
          ? selectedCollections
          : undefined,
      subCategories: undefined,
      startAt: startsAt,
      endAt: endsAt,
      startsAt,
      endsAt,
      createdAt:
        editingId && editingId !== '__new__'
          ? flashSales.find((f) => f.id === editingId)?.createdAt || now
          : now,
      updatedAt: now,
    };

    await onSaveFlashSale(saleObj);
    setEditingId(null);
    setSuccessMsg(`Vente flash « ${saleObj.title || saleObj.name} » enregistrée.`);
  };

  const classifiedSales = useMemo(() => {
    return flashSales
      .map((fs) => {
        let state: 'active' | 'scheduled' | 'ended' = 'ended';
        if (fs.active && !fs.cancelledAt) {
          if (now < fs.startsAt) state = 'scheduled';
          else if (now <= fs.endsAt) state = 'active';
          else state = 'ended';
        }
        return { fs, state };
      })
      .filter((row) => filterStatus === 'all' || row.state === filterStatus)
      .sort((a, b) => b.fs.startsAt - a.fs.startsAt);
  }, [flashSales, filterStatus, now]);

  return (
    <div className="space-y-6">
      <div className="bg-white border border-[#E5DDD0] rounded-[24px] p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4 shadow-2xs">
        <div>
          <h2 className="font-editorial text-xl font-bold text-[#1E1B18] inline-flex items-center gap-2">
            <Zap className="w-5 h-5 text-[#C83E4D]" />
            <span>Ventes Flash &amp; Offres chronométrées</span>
          </h2>
          <p className="text-xs text-[#5C534A] mt-0.5">
            Programmation sur le fuseau Europe/Paris. Les produits marqués « Nouveauté » sont automatiquement exclus des remises flash.
          </p>
        </div>

        <button
          type="button"
          onClick={() => startEdit()}
          className="px-4 py-2.5 bg-[#C83E4D] hover:bg-[#A9313F] text-white text-xs font-bold rounded-full cursor-pointer inline-flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4" />
          <span>Créer une vente flash</span>
        </button>
      </div>

      {successMsg && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-semibold text-[#21463A] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>{successMsg}</span>
        </div>
      )}

      {editingId && (
        <form
          onSubmit={handleSave}
          className="bg-white border-2 border-[#C83E4D]/30 rounded-[24px] p-5 sm:p-7 space-y-5 shadow-sm"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-editorial text-lg font-bold text-[#6E3B63]">
              {editingId === '__new__' ? 'Nouvelle vente flash' : 'Modifier la vente flash'}
            </h3>
            <button
              type="button"
              onClick={() => setEditingId(null)}
              className="text-xs font-semibold text-[#5C534A] hover:underline cursor-pointer"
            >
              Annuler
            </button>
          </div>

          {errorMsg && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs font-semibold text-[#C83E4D]">
              {errorMsg}
            </div>
          )}

          {conflictingNewProducts.length > 0 && (
            <div className="p-3.5 bg-amber-50 border border-amber-300 rounded-xl text-xs text-amber-950 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Produits en « Nouveauté » détectés :</p>
                <p className="mt-0.5">
                  Règle boutique : les nouveautés ne peuvent pas passer en promotion. Ils seront ignorés automatiquement tant que « Nouveauté » est actif :{' '}
                  <strong>{conflictingNewProducts.map((p) => p.name).join(', ')}</strong>.
                </p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <label className="md:col-span-2 block space-y-1">
              <span className="text-xs font-semibold text-[#1E1B18]">Nom de l’opération *</span>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex : Vente Flash de Week-end Stickers"
                className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-sm select-text"
              />
            </label>

            <div className="grid grid-cols-2 gap-2">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#1E1B18]">Type remise</span>
                <select
                  value={discountType}
                  onChange={(e) => setDiscountType(e.target.value as 'percent' | 'fixed_amount')}
                  className="w-full px-3 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs"
                >
                  <option value="percent">Pourcentage (−%)</option>
                  <option value="fixed_amount">Montant fixe (−€)</option>
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#1E1B18]">
                  {discountType === 'percent' ? 'Remise (%)' : 'Remise (€)'}
                </span>
                <input
                  type="text"
                  required
                  value={discountValue}
                  onChange={(e) => setDiscountValue(e.target.value)}
                  className="w-full px-3 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-sm font-bold tabular-nums"
                />
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#1E1B18]">Début (heure Paris) *</span>
              <input
                type="datetime-local"
                required
                value={startsLocal}
                onChange={(e) => setStartsLocal(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#1E1B18]">Fin (heure Paris) *</span>
              <input
                type="datetime-local"
                required
                value={endsLocal}
                onChange={(e) => setEndsLocal(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs"
              />
            </label>
          </div>

          <div className="space-y-3">
            <div className="flex flex-wrap gap-2 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setTargetMode('products')}
                className={`px-3.5 py-1.5 rounded-full border cursor-pointer ${
                  targetMode === 'products'
                    ? 'bg-[#1E1B18] text-white border-[#1E1B18]'
                    : 'bg-[#FAF7F2] border-[#D6CEC2] text-[#5C534A]'
                }`}
              >
                Produits sélectionnés
              </button>
              <button
                type="button"
                onClick={() => setTargetMode('categories')}
                className={`px-3.5 py-1.5 rounded-full border cursor-pointer ${
                  targetMode === 'categories'
                    ? 'bg-[#1E1B18] text-white border-[#1E1B18]'
                    : 'bg-[#FAF7F2] border-[#D6CEC2] text-[#5C534A]'
                }`}
              >
                Par collection / catégorie
              </button>
            </div>

            {targetMode === 'products' ? (
              <div className="max-h-56 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 p-3 bg-[#FAF7F2] border border-[#E5DDD0] rounded-2xl">
                {products.map((p) => {
                  const isNewLocked = isProductNewActive(p, now);
                  const checked = selectedProductIds.includes(p.id);
                  return (
                    <label
                      key={p.id}
                      className={`flex items-center gap-2 p-2 rounded-xl border text-xs cursor-pointer ${
                        isNewLocked
                          ? 'bg-stone-100 border-stone-200 opacity-60 cursor-not-allowed'
                          : checked
                          ? 'bg-white border-[#C83E4D]'
                          : 'bg-white/70 border-[#E5DDD0]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        disabled={isNewLocked}
                        checked={checked}
                        onChange={(e) => {
                          if (e.target.checked) setSelectedProductIds((prev) => [...prev, p.id]);
                          else setSelectedProductIds((prev) => prev.filter((id) => id !== p.id));
                        }}
                        className="rounded border-[#D6CEC2] text-[#C83E4D]"
                      />
                      <span className="truncate font-medium">
                        {p.name}{' '}
                        {isNewLocked && (
                          <span className="text-[10px] text-[#21463A] font-bold">(Nouveauté)</span>
                        )}
                      </span>
                    </label>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  {Object.entries(SHOP_CATEGORY_LABELS).map(([catKey, meta]) => {
                    const cat = catKey as ShopCollectionCategory;
                    const checked = selectedCategories.includes(cat);
                    return (
                      <label
                        key={cat}
                        className={`flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${
                          checked ? 'bg-rose-50 border-[#C83E4D] text-[#C83E4D]' : 'bg-[#FAF7F2] border-[#D6CEC2]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            if (e.target.checked) setSelectedCategories((prev) => [...prev, cat]);
                            else setSelectedCategories((prev) => prev.filter((c) => c !== cat));
                          }}
                        />
                        <span>{meta.label}</span>
                      </label>
                    );
                  })}
                </div>
                {availableCollections.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-bold text-[#B82E3D]">
                      Collections (boutique, fil d’Ariane &amp; SEO)
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {availableCollections.map((col) => {
                        const checked = selectedCollections.includes(col);
                        return (
                          <label
                            key={col}
                            className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                              checked
                                ? 'bg-rose-50 border-[#C83E4D] text-[#C83E4D]'
                                : 'bg-[#FAF7F2] border-[#D6CEC2]'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                if (e.target.checked) setSelectedCollections((prev) => [...prev, col]);
                                else setSelectedCollections((prev) => prev.filter((c) => c !== col));
                              }}
                            />
                            <span>{col}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditingId(null)}
              className="px-4 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-full text-xs font-semibold cursor-pointer"
            >
              Fermer
            </button>
            <button
              type="submit"
              className="px-5 py-2 bg-[#C83E4D] hover:bg-[#A9313F] text-white text-xs font-bold rounded-full cursor-pointer"
            >
              Enregistrer la vente flash
            </button>
          </div>
        </form>
      )}

      {/* Filter Bar */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: 'all', label: 'Toutes' },
            { id: 'active', label: 'Actives en ce moment' },
            { id: 'scheduled', label: 'Programmées' },
            { id: 'ended', label: 'Terminées / Annulées' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilterStatus(tab.id)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border cursor-pointer ${
              filterStatus === tab.id
                ? 'bg-[#1E1B18] text-white border-[#1E1B18]'
                : 'bg-white text-[#5C534A] border-[#E5DDD0]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Flash Sales List */}
      {classifiedSales.length === 0 ? (
        <div className="bg-white border border-[#E5DDD0] rounded-[24px] p-10 text-center text-xs text-[#5C534A]">
          Aucune vente flash dans cette section pour le moment.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {classifiedSales.map(({ fs, state }) => (
            <div
              key={fs.id}
              className="bg-white border border-[#E5DDD0] rounded-2xl p-4 sm:p-5 space-y-3 shadow-2xs"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${
                        state === 'active'
                          ? 'bg-emerald-100 text-emerald-900'
                          : state === 'scheduled'
                          ? 'bg-purple-100 text-purple-900'
                          : 'bg-stone-100 text-stone-600'
                      }`}
                    >
                      {state === 'active'
                        ? 'En cours'
                        : state === 'scheduled'
                        ? 'Programmée'
                        : fs.cancelledAt
                        ? 'Annulée'
                        : 'Terminée'}
                    </span>
                    <span className="font-bold text-xs text-[#C83E4D] tabular-nums">
                      {fs.discountType === 'percent'
                        ? `−${fs.discountValue ?? fs.value ?? 0}%`
                        : `−${formatPriceCents(fs.discountValue ?? fs.value ?? 0, currency)}`}
                    </span>
                  </div>
                  <h3 className="font-editorial text-base font-bold text-[#1E1B18] mt-1">{fs.title || fs.name}</h3>
                </div>

                <div className="flex items-center gap-1.5">
                  {state !== 'ended' && (
                    <button
                      type="button"
                      onClick={() =>
                        onSaveFlashSale({
                          ...fs,
                          active: false,
                          cancelledAt: Date.now(),
                          updatedAt: Date.now(),
                        })
                      }
                      title="Arrêter maintenant"
                      className="px-2.5 py-1 bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 rounded-lg text-[11px] font-bold cursor-pointer inline-flex items-center gap-1"
                    >
                      <Ban className="w-3 h-3" />
                      <span>Stopper</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => startEdit(fs)}
                    className="px-2.5 py-1 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] rounded-lg text-[11px] font-semibold cursor-pointer"
                  >
                    Éditer
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteSale(fs)}
                    className="p-1.5 text-[#8E8478] hover:text-[#C83E4D] rounded-lg cursor-pointer"
                    aria-label="Supprimer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="text-xs text-[#5C534A] space-y-1">
                <p className="inline-flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  <span>
                    Du {new Date(fs.startsAt).toLocaleString('fr-FR')} au{' '}
                    {new Date(fs.endsAt).toLocaleString('fr-FR')}
                  </span>
                </p>
                <p>
                  Cible :{' '}
                  {fs.targetMode === 'products'
                    ? `${(fs.productIds || []).length} produit(s)`
                    : Array.from(
                        new Set([
                          ...(fs.categories || []).map((c) => SHOP_CATEGORY_LABELS[c]?.shortLabel || c),
                          ...(fs.customCategories || []).map((col) => `Collection ${col}`),
                          ...(fs.subCategories || []).map((col) => `Collection ${col}`),
                        ])
                      ).join(', ')}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}

      {confirmDeleteSale && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[80] bg-black/45 flex items-center justify-center p-4"
        >
          <div className="bg-white border border-[#E5DDD0] rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <h3 className="font-editorial text-lg font-bold text-[#1E1B18]">
              Supprimer cette vente flash ?
            </h3>
            <p className="text-xs text-[#5C534A]">
              Voulez-vous supprimer définitivement « {confirmDeleteSale.title} » ?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteSale(null)}
                className="px-4 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-full text-xs font-semibold cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={async () => {
                  const id = confirmDeleteSale.id;
                  setConfirmDeleteSale(null);
                  await onDeleteFlashSale(id);
                }}
                className="px-4 py-2 bg-[#C83E4D] text-white rounded-full text-xs font-bold cursor-pointer"
              >
                Supprimer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
