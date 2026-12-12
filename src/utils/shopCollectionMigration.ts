import { ShopProduct, ShopStoreSettings } from '../types';

export interface SubCategoryToCollectionMigrationResult {
  migrated: boolean;
  products: ShopProduct[];
  settings: ShopStoreSettings;
  changedProductIds: string[];
  convertedProductsCount: number;
  convertedNamesCount: number;
}

export function addUniqueCaseInsensitive(target: string[], candidate?: string | null): string | null {
  const clean = (candidate || '').trim();
  if (!clean) return null;
  const lower = clean.toLowerCase();
  const existing = target.find((item) => item.trim().toLowerCase() === lower);
  if (existing) return existing;
  target.push(clean);
  return clean;
}

export function hasPendingSubCategoriesData(
  products: ShopProduct[],
  settings?: ShopStoreSettings | null
): boolean {
  if (settings) {
    if (Array.isArray(settings.customSubCategories) && settings.customSubCategories.length > 0) {
      return true;
    }
    if (
      Array.isArray(settings.flashSales) &&
      settings.flashSales.some((sale) => Array.isArray(sale?.subCategories) && sale.subCategories.length > 0)
    ) {
      return true;
    }
    if (
      Array.isArray(settings.promoCodes) &&
      settings.promoCodes.some(
        (promo) => Array.isArray(promo?.targetSubCategories) && promo.targetSubCategories.length > 0
      )
    ) {
      return true;
    }
  }
  return (products || []).some(
    (prod) =>
      Boolean(prod) &&
      ((prod.subCategory || '').trim().length > 0 || 'subCategory' in prod)
  );
}

/**
 * Automatically converts ALL existing or residual subcategories (`customSubCategories`,
 * `product.subCategory`, `flashSales[].subCategories`, `promoCodes[].targetSubCategories`)
 * into unified Collections (`customCategories`, `product.collectionName`, etc.).
 * Runs whenever legacy subcategory data exists OR before `subCategoriesMigratedToCollectionsAt` is set.
 */
export function migrateSubCategoriesToCollections(params: {
  products: ShopProduct[];
  settings: ShopStoreSettings;
  nowMs?: number;
  bumpUpdatedAt?: boolean;
}): SubCategoryToCollectionMigrationResult {
  const { products, settings, bumpUpdatedAt = true } = params;
  const nowMs = params.nowMs ?? Date.now();

  const hasResidualSubs = hasPendingSubCategoriesData(products, settings);
  if (settings.subCategoriesMigratedToCollectionsAt && !hasResidualSubs) {
    return {
      migrated: false,
      products,
      settings,
      changedProductIds: [],
      convertedProductsCount: 0,
      convertedNamesCount: 0,
    };
  }

  const nextCustomCategories: string[] = [];
  (Array.isArray(settings.customCategories) ? settings.customCategories : []).forEach((c) => {
    addUniqueCaseInsensitive(nextCustomCategories, c);
  });

  let convertedNamesCount = 0;
  const registerConvertedCollection = (raw?: string | null): string | null => {
    const clean = (raw || '').trim();
    if (!clean) return null;
    const beforeLen = nextCustomCategories.length;
    const canonical = addUniqueCaseInsensitive(nextCustomCategories, clean);
    if (nextCustomCategories.length > beforeLen) {
      convertedNamesCount += 1;
    }
    return canonical;
  };

  (Array.isArray(settings.customSubCategories) ? settings.customSubCategories : []).forEach((sub) => {
    registerConvertedCollection(sub);
  });

  const changedProductIds: string[] = [];
  let convertedProductsCount = 0;

  const nextProducts = products.map((prod) => {
    const rawSub = (prod.subCategory || '').trim();
    const rawCol = (prod.collectionName || '').trim();
    const canonicalExistingCol = rawCol ? addUniqueCaseInsensitive(nextCustomCategories, rawCol) : null;
    if (!rawSub && !('subCategory' in prod)) {
      return prod;
    }

    const migratedName = rawSub ? registerConvertedCollection(rawSub) : null;
    const nextCollectionName = canonicalExistingCol || migratedName || undefined;

    const cloned: ShopProduct = {
      ...prod,
      ...(nextCollectionName ? { collectionName: nextCollectionName } : {}),
    };
    delete cloned.subCategory;

    if (rawSub) {
      if (bumpUpdatedAt) {
        cloned.updatedAt = Math.max(Number(prod.updatedAt || 0) + 1, nowMs);
      }
      changedProductIds.push(prod.id);
      convertedProductsCount += 1;
    } else if ('subCategory' in prod) {
      changedProductIds.push(prod.id);
    }

    return cloned;
  });

  const nextFlashSales = (Array.isArray(settings.flashSales) ? settings.flashSales : []).map((sale) => {
    const subCats = Array.isArray(sale.subCategories) ? sale.subCategories : [];
    if (subCats.length === 0 && !('subCategories' in sale)) {
      return sale;
    }
    const nextCustomCols: string[] = [];
    (Array.isArray(sale.customCategories) ? sale.customCategories : []).forEach((c) => {
      addUniqueCaseInsensitive(nextCustomCols, c);
    });
    subCats.forEach((sub) => {
      const canonical = registerConvertedCollection(sub);
      if (canonical) {
        addUniqueCaseInsensitive(nextCustomCols, canonical);
      }
    });
    const clonedSale = {
      ...sale,
      ...(nextCustomCols.length > 0 ? { customCategories: nextCustomCols } : {}),
      ...(bumpUpdatedAt
        ? { updatedAt: Math.max(Number(sale.updatedAt || 0) + 1, nowMs) }
        : {}),
    };
    delete clonedSale.subCategories;
    return clonedSale;
  });

  const nextPromoCodes = (Array.isArray(settings.promoCodes) ? settings.promoCodes : []).map((promo) => {
    const targetSubCats = Array.isArray(promo.targetSubCategories) ? promo.targetSubCategories : [];
    if (targetSubCats.length === 0 && !('targetSubCategories' in promo)) {
      return promo;
    }
    const nextTargetCustomCols: string[] = [];
    (Array.isArray(promo.targetCustomCategories) ? promo.targetCustomCategories : []).forEach((c) => {
      addUniqueCaseInsensitive(nextTargetCustomCols, c);
    });
    targetSubCats.forEach((sub) => {
      const canonical = registerConvertedCollection(sub);
      if (canonical) {
        addUniqueCaseInsensitive(nextTargetCustomCols, canonical);
      }
    });
    const clonedPromo = {
      ...promo,
      ...(nextTargetCustomCols.length > 0 ? { targetCustomCategories: nextTargetCustomCols } : {}),
    };
    delete clonedPromo.targetSubCategories;
    return clonedPromo;
  });

  const sortedCustomCategories = [...nextCustomCategories].sort((a, b) => a.localeCompare(b, 'fr'));

  const nextSettings: ShopStoreSettings = {
    ...settings,
    customCategories: sortedCustomCategories,
    customSubCategories: [],
    flashSales: nextFlashSales,
    promoCodes: nextPromoCodes,
    subCategoriesMigratedToCollectionsAt: settings.subCategoriesMigratedToCollectionsAt || nowMs,
    ...(bumpUpdatedAt
      ? { updatedAt: Math.max(Number(settings.updatedAt || 0) + 1, nowMs) }
      : {}),
  };

  return {
    migrated: true,
    products: nextProducts,
    settings: nextSettings,
    changedProductIds,
    convertedProductsCount,
    convertedNamesCount,
  };
}
