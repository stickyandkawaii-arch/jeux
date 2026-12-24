import {
  auth,
  collection,
  db,
  deserializeFromFirestore,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  setDoc,
} from '../firebase';
import {
  ShopBoxPrivateConfig,
  ShopOrderSecretRecord,
  ShopProduct,
} from '../types';

async function getAdminHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  try {
    const token = await auth.currentUser?.getIdToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  } catch {
    // Fallback if token refresh fails
  }
  return headers;
}

export async function loadAdminBoxPrivateConfig(
  productId: string
): Promise<ShopBoxPrivateConfig | null> {
  const cleanId = (productId || '').trim();
  if (!cleanId) return null;

  let best: ShopBoxPrivateConfig | null = null;

  try {
    const snap = await getDoc(doc(db, 'shop_box_private', cleanId));
    if (snap.exists()) {
      const val = deserializeFromFirestore(snap.data()) as ShopBoxPrivateConfig;
      if (val) best = { ...val, productId: cleanId };
    }
  } catch {
    // Firestore may be unreachable or unauthorized in preview
  }

  try {
    const headers = await getAdminHeaders();
    const res = await fetch('/api/shop/admin/box-private', { headers });
    if (res.ok) {
      const data = await res.json();
      const fromServer = data?.boxPrivateMap?.[cleanId] as ShopBoxPrivateConfig | undefined;
      if (
        fromServer &&
        (!best || Number(fromServer.updatedAt || 0) >= Number(best.updatedAt || 0))
      ) {
        best = fromServer;
      } else if (best && (!fromServer || Number(best.updatedAt || 0) > Number(fromServer.updatedAt || 0))) {
        void fetch('/api/shop/admin/box-private', {
          method: 'POST',
          headers,
          body: JSON.stringify(best),
        }).catch(() => {});
      }
    }
  } catch {
    // Server optional fallback
  }

  return best;
}

export async function saveAdminBoxPrivateConfig(
  productId: string,
  minContentValueCents: number,
  maxContentValueCents: number
): Promise<ShopBoxPrivateConfig> {
  const cleanId = (productId || '').trim();
  const minVal = Math.max(0, Math.round(Number(minContentValueCents || 0)));
  const maxVal = Math.max(0, Math.round(Number(maxContentValueCents || 0)));
  if (minVal > maxVal) {
    throw new Error(
      'La valeur minimale interne ne peut pas dépasser la valeur maximale interne.'
    );
  }

  const record: ShopBoxPrivateConfig = {
    productId: cleanId,
    minContentValueCents: minVal,
    maxContentValueCents: maxVal,
    updatedAt: Date.now(),
  };

  const headers = await getAdminHeaders();
  const [fsResult, apiRes] = await Promise.allSettled([
    setDoc(doc(db, 'shop_box_private', cleanId), record, { merge: true }),
    fetch('/api/shop/admin/box-private', {
      method: 'POST',
      headers,
      body: JSON.stringify(record),
    }),
  ]);

  if (apiRes.status === 'fulfilled' && !apiRes.value.ok) {
    const errData = await apiRes.value.json().catch(() => ({}));
    if (fsResult.status === 'rejected') {
      throw new Error(
        errData?.error || 'Impossible d’enregistrer les bornes internes du coffret.'
      );
    }
  }

  return record;
}

export interface AdminBoxTestResult {
  diagnostic: {
    available: boolean;
    reasons: string[];
    publicReason?: string;
    eligibleCandidateCount: number;
    totalAvailableUnits: number;
    distinctArtworksCount: number;
    distinctFormatsCount: number;
    minPossibleSumCents: number;
    maxPossibleSumCents: number;
  };
  sampleCompositions: Array<{
    items: string[];
    internalValueCents: number;
    totalWeightGrams: number;
  }>;
}

export async function testAdminBoxConfig(
  boxProduct: ShopProduct,
  privateConfig: ShopBoxPrivateConfig
): Promise<AdminBoxTestResult> {
  const headers = await getAdminHeaders();
  const res = await fetch('/api/shop/admin/box-test', {
    method: 'POST',
    headers,
    body: JSON.stringify({ boxProduct, privateConfig }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.success) {
    throw new Error(data?.error || 'Erreur lors du test du coffret.');
  }
  const rawDiag = data.diagnostic || {};
  return {
    diagnostic: {
      available: Boolean(rawDiag.available),
      reasons: Array.isArray(rawDiag.reasons) ? rawDiag.reasons : [],
      publicReason: rawDiag.publicReason,
      eligibleCandidateCount: Number(rawDiag.eligibleCandidateCount ?? rawDiag.eligibleCount ?? 0),
      totalAvailableUnits: Number(rawDiag.totalAvailableUnits ?? 0),
      distinctArtworksCount: Number(rawDiag.distinctArtworksCount ?? 0),
      distinctFormatsCount: Number(
        rawDiag.distinctFormatsCount ??
          (Array.isArray(rawDiag.availableFormats) ? rawDiag.availableFormats.length : 0)
      ),
      minPossibleSumCents: Number(rawDiag.minPossibleSumCents ?? 0),
      maxPossibleSumCents: Number(rawDiag.maxPossibleSumCents ?? 0),
    },
    sampleCompositions: Array.isArray(data.sampleCompositions) ? data.sampleCompositions : [],
  };
}

export async function loadAdminOrderSecretsMap(
  orderIds?: string[]
): Promise<Record<string, ShopOrderSecretRecord>> {
  const result: Record<string, ShopOrderSecretRecord> = {};

  try {
    const cleanIds = Array.isArray(orderIds)
      ? Array.from(new Set(orderIds.map((id) => (id || '').trim()).filter(Boolean)))
      : [];
    if (cleanIds.length > 0 && cleanIds.length <= 25) {
      const snaps = await Promise.all(
        cleanIds.map((oid) => getDoc(doc(db, 'shop_order_secrets', oid)).catch(() => null))
      );
      snaps.forEach((snap) => {
        if (snap && snap.exists()) {
          const val = deserializeFromFirestore(snap.data()) as ShopOrderSecretRecord;
          if (val) {
            const oid = val.orderId || snap.id;
            result[oid] = { ...val, orderId: oid };
          }
        }
      });
    } else {
      const snap = await getDocs(query(collection(db, 'shop_order_secrets'), limit(150)));
      snap.forEach((d) => {
        const val = deserializeFromFirestore(d.data()) as ShopOrderSecretRecord;
        if (val && (val.orderId || d.id)) {
          const oid = val.orderId || d.id;
          result[oid] = { ...val, orderId: oid };
        }
      });
    }
  } catch {
    // Firestore optional
  }

  try {
    const headers = await getAdminHeaders();
    const res = await fetch('/api/shop/admin/box-orders-secrets', {
      method: 'POST',
      headers,
      body: JSON.stringify({ orderIds: orderIds || [] }),
    });
    if (res.ok) {
      const data = await res.json();
      const map = data?.orderSecrets;
      if (map && typeof map === 'object') {
        for (const [oid, val] of Object.entries(map)) {
          const rec = val as ShopOrderSecretRecord;
          if (!rec) continue;
          const prev = result[oid];
          if (!prev || Number(rec.updatedAt || 0) >= Number(prev.updatedAt || 0)) {
            result[oid] = rec;
          }
        }
      }
    }
  } catch {
    // Server optional
  }

  return result;
}

export async function restockOrderViaServer(
  orderId: string
): Promise<{ success: boolean; products?: ShopProduct[]; alreadyRestocked?: boolean }> {
  const headers = await getAdminHeaders();
  const res = await fetch(`/api/shop/orders/${encodeURIComponent(orderId)}/restock`, {
    method: 'POST',
    headers,
    body: JSON.stringify({}),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.success) {
    throw new Error(data?.error || 'Impossible de réintégrer le stock de la commande.');
  }
  return data;
}
