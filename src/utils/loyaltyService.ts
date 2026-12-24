import { LoyaltyAccount, LoyaltyHistoryEntry, LoyaltyRewardItem, ShopLoyaltySettings, ShopOrder } from '../types';
import {
  auth,
  collection,
  db,
  deleteDoc,
  deserializeFromFirestore,
  doc,
  getDocs,
  limit,
  query,
  sanitizeForFirestore,
  setDoc,
  where,
} from '../firebase';
import { isAdminEmail } from './categoriesAndUrls';

export const LOYALTY_STORAGE_KEY = 'sticky_shop_loyalty_accounts_v1';

let inMemoryLoyaltyCache: LoyaltyAccount[] | null = null;

export function getLoyaltyDocId(email: string, existingId?: string): string {
  if (existingId && /^[a-zA-Z0-9_-]{1,128}$/.test(existingId)) {
    return existingId;
  }
  const clean = (email || '').trim().toLowerCase();
  const slug = clean.replace(/[^a-z0-9]/g, '_').slice(0, 100);
  return `loyalty_${slug || Date.now()}`;
}

async function syncSingleLoyaltyAccountToFirestore(account: LoyaltyAccount): Promise<void> {
  try {
    const userEmail = (auth.currentUser?.email || '').trim().toLowerCase();
    const targetEmail = (account.email || '').trim().toLowerCase();
    if (!userEmail || !targetEmail) return;
    if (!isAdminEmail(userEmail) && userEmail !== targetEmail) return;

    const docId = getLoyaltyDocId(targetEmail, account.id);
    const payload: LoyaltyAccount = {
      ...account,
      id: docId,
      email: targetEmail,
      points: Math.max(0, Math.round(Number(account.points || 0))),
      totalPointsEarned: Math.max(0, Math.round(Number(account.totalPointsEarned || 0))),
      tier: account.tier || computeLoyaltyTier(Number(account.totalPointsEarned || 0)),
      activeRewards: Array.isArray(account.activeRewards) ? account.activeRewards.slice(0, 100) : [],
      history: Array.isArray(account.history) ? account.history.slice(0, 300) : [],
      createdAt: Number(account.createdAt || Date.now()),
      updatedAt: Number(account.updatedAt || Date.now()),
    };
    await setDoc(doc(db, 'shop_loyalty', docId), sanitizeForFirestore(payload), { merge: true });
  } catch (e) {
    // Non-blocking background sync
  }
}

export function loadLoyaltyAccounts(): LoyaltyAccount[] {
  if (inMemoryLoyaltyCache && inMemoryLoyaltyCache.length > 0) {
    return inMemoryLoyaltyCache;
  }
  try {
    const raw = typeof window !== 'undefined' ? localStorage.getItem(LOYALTY_STORAGE_KEY) : null;
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        inMemoryLoyaltyCache = parsed;
        return parsed;
      }
    }
  } catch (e) {}
  return [];
}

export function saveLoyaltyAccounts(accounts: LoyaltyAccount[], touchedEmail?: string): void {
  inMemoryLoyaltyCache = accounts;
  try {
    if (typeof window !== 'undefined') {
      localStorage.setItem(LOYALTY_STORAGE_KEY, JSON.stringify(accounts));
    }
  } catch (e) {}

  // Sync touched account (or matching current user / all for admin) to Firebase Firestore
  try {
    const userEmail = (auth.currentUser?.email || '').trim().toLowerCase();
    if (userEmail) {
      if (touchedEmail) {
        const cleanTouched = touchedEmail.trim().toLowerCase();
        const found = accounts.find((a) => (a.email || '').trim().toLowerCase() === cleanTouched);
        if (found) {
          syncSingleLoyaltyAccountToFirestore(found).catch(() => {});
        }
      } else if (isAdminEmail(userEmail)) {
        accounts.forEach((acc) => {
          syncSingleLoyaltyAccountToFirestore(acc).catch(() => {});
        });
      } else {
        const mine = accounts.find((a) => (a.email || '').trim().toLowerCase() === userEmail);
        if (mine) {
          syncSingleLoyaltyAccountToFirestore(mine).catch(() => {});
        }
      }
    }
  } catch (e) {}

  // Sync to optional Express backend in background
  try {
    fetch('/api/shop/loyalty', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ loyaltyAccounts: accounts }),
    }).catch(() => {});
  } catch (e) {}
}

export async function fetchCloudLoyaltyAccounts(): Promise<LoyaltyAccount[]> {
  const byEmail = new Map<string, LoyaltyAccount>();

  // Seed with local accounts first
  loadLoyaltyAccounts().forEach((acc) => {
    const key = (acc.email || '').trim().toLowerCase();
    if (key) byEmail.set(key, acc);
  });

  // 1. Load from Firebase Firestore (production source of truth)
  try {
    const userEmail = (auth.currentUser?.email || '').trim().toLowerCase();
    if (userEmail) {
      const snap = isAdminEmail(userEmail)
        ? await getDocs(query(collection(db, 'shop_loyalty'), limit(250)))
        : await getDocs(query(collection(db, 'shop_loyalty'), where('email', '==', userEmail), limit(5)));
      snap.forEach((d) => {
        const val = deserializeFromFirestore(d.data()) as LoyaltyAccount;
        const key = (val?.email || '').trim().toLowerCase();
        if (!key) return;
        const existing = byEmail.get(key);
        const incomingTs = Number(val.updatedAt || 0);
        const existingTs = Number(existing?.updatedAt || 0);
        if (!existing || incomingTs >= existingTs) {
          byEmail.set(key, { ...val, id: val.id || d.id, email: key });
        }
      });
    }
  } catch (e) {}

  // 2. Also merge optional local Express API if available
  try {
    const res = await fetch('/api/shop/loyalty');
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data?.loyaltyAccounts)) {
        data.loyaltyAccounts.forEach((acc: LoyaltyAccount) => {
          const key = (acc?.email || '').trim().toLowerCase();
          if (!key) return;
          const existing = byEmail.get(key);
          const incomingTs = Number(acc.updatedAt || 0);
          const existingTs = Number(existing?.updatedAt || 0);
          if (!existing || incomingTs >= existingTs) {
            byEmail.set(key, { ...acc, email: key });
          }
        });
      }
    }
  } catch (e) {}

  const merged = Array.from(byEmail.values());
  if (merged.length > 0) {
    inMemoryLoyaltyCache = merged;
    try {
      localStorage.setItem(LOYALTY_STORAGE_KEY, JSON.stringify(merged));
    } catch (e) {}
  }
  return merged;
}

export function getOrCreateLoyaltyAccount(
  email: string,
  customerName?: string,
  welcomeBonusPoints?: number
): LoyaltyAccount {
  const cleanEmail = (email || '').trim().toLowerCase();
  const bonusPts =
    typeof welcomeBonusPoints === 'number' && Number.isFinite(welcomeBonusPoints) && welcomeBonusPoints >= 0
      ? Math.round(welcomeBonusPoints)
      : 50;
  if (!cleanEmail) {
    return {
      id: `loyalty-${Date.now()}`,
      email: '',
      points: 0,
      totalPointsEarned: 0,
      tier: 'Curieux',
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
  }
  const accounts = loadLoyaltyAccounts();
  let existing = accounts.find((a) => a.email.toLowerCase() === cleanEmail);

  if (!existing) {
    existing = {
      id: getLoyaltyDocId(cleanEmail),
      email: cleanEmail,
      customerName: customerName || cleanEmail.split('@')[0],
      points: bonusPts,
      totalPointsEarned: bonusPts,
      tier: computeLoyaltyTier(bonusPts),
      activeRewards: [],
      history:
        bonusPts > 0
          ? [
              {
                id: `hist-${Date.now()}`,
                type: 'bonus',
                points: bonusPts,
                description: 'Bonus de bienvenue au programme de fidélité',
                createdAt: Date.now(),
              },
            ]
          : [],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    accounts.push(existing);
    saveLoyaltyAccounts(accounts, cleanEmail);
  } else if (customerName && (!existing.customerName || existing.customerName === cleanEmail.split('@')[0])) {
    existing.customerName = customerName;
    saveLoyaltyAccounts(accounts, cleanEmail);
  }
  return existing;
}

export function computeLoyaltyTier(totalEarned: number): 'Curieux' | 'Explorateur' | 'Émérite' {
  if (totalEarned >= 750) return 'Émérite';
  if (totalEarned >= 250) return 'Explorateur';
  return 'Curieux';
}

export function addLoyaltyPoints(
  email: string,
  pointsToAdd: number,
  type: LoyaltyHistoryEntry['type'],
  description: string,
  customerName?: string
): LoyaltyAccount {
  const cleanEmail = (email || '').trim().toLowerCase();
  const accounts = loadLoyaltyAccounts();
  let acc = accounts.find((a) => a.email.toLowerCase() === cleanEmail);

  if (!acc) {
    acc = getOrCreateLoyaltyAccount(cleanEmail, customerName);
  }

  acc.points = Math.max(0, (acc.points || 0) + pointsToAdd);
  if (pointsToAdd > 0) {
    acc.totalPointsEarned = (acc.totalPointsEarned || 0) + pointsToAdd;
  }
  acc.tier = computeLoyaltyTier(acc.totalPointsEarned);
  if (customerName && !acc.customerName) {
    acc.customerName = customerName;
  }

  if (!acc.history) acc.history = [];
  acc.history.unshift({
    id: `hist-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
    type,
    points: pointsToAdd,
    description,
    createdAt: Date.now(),
  });

  acc.updatedAt = Date.now();

  const index = accounts.findIndex((a) => a.email.toLowerCase() === cleanEmail);
  if (index >= 0) {
    accounts[index] = acc;
  } else {
    accounts.push(acc);
  }
  saveLoyaltyAccounts(accounts, cleanEmail);
  return acc;
}

export function calculateOrderEarnedPoints(
  eligibleCentsExclShipping: number,
  loyaltySettings?: ShopLoyaltySettings
): number {
  if (loyaltySettings?.enabled === false) return 0;
  const pointsPerEur = Math.max(1, Number(loyaltySettings?.pointsPerEur) || 10);
  const safeCents = Math.max(0, eligibleCentsExclShipping || 0);
  const spentEur = Math.floor(safeCents / 100);
  return spentEur * pointsPerEur;
}

export function creditOrderLoyalty(order: ShopOrder, loyaltySettings?: ShopLoyaltySettings): void {
  if (!order || !order.customer?.email) return;
  if (loyaltySettings?.enabled === false) return;
  // Points are always calculated on order total excluding shipping fees
  const eligibleCents = Math.max(0, (order.totalCents || 0) - (order.shippingCents || 0));
  const earned = calculateOrderEarnedPoints(eligibleCents, loyaltySettings);
  // Ensure account uses configured welcomeBonusPoints if newly created
  getOrCreateLoyaltyAccount(order.customer.email, order.customer.fullName, loyaltySettings?.welcomeBonusPoints);
  if (earned <= 0) return;
  addLoyaltyPoints(
    order.customer.email,
    earned,
    'purchase',
    `Achat validé - Commande ${order.orderNumber || order.id} (${earned} points)`,
    order.customer.fullName
  );
}

export function redeemReward(
  email: string,
  rewardType: 'discount_2_5' | 'discount_5' | 'discount_10' | 'free_stickers' | 'free_mailclub_month',
  pointsCost: number,
  title: string,
  customDiscountCents?: number
): { success: boolean; reward?: LoyaltyRewardItem; error?: string } {
  const cleanEmail = (email || '').trim().toLowerCase();
  const accounts = loadLoyaltyAccounts();
  const acc = accounts.find((a) => a.email.toLowerCase() === cleanEmail);

  if (!acc || (acc.points || 0) < pointsCost) {
    return { success: false, error: 'Solde de points insuffisant.' };
  }

  acc.points -= pointsCost;
  acc.updatedAt = Date.now();
  if (!acc.activeRewards) acc.activeRewards = [];

  const resolvedDiscountCents =
    typeof customDiscountCents === 'number' && customDiscountCents > 0
      ? customDiscountCents
      : rewardType === 'discount_2_5'
      ? 250
      : rewardType === 'discount_5'
      ? 500
      : rewardType === 'discount_10'
      ? 1000
      : undefined;

  const newReward: LoyaltyRewardItem = {
    id: `rew-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
    rewardType,
    title,
    pointsCost,
    discountCents: resolvedDiscountCents,
    isFreeStickers: rewardType === 'free_stickers',
    isFreeMonth: rewardType === 'free_mailclub_month',
    expiresAt: Date.now() + 60 * 24 * 3600 * 1000, // 60 days
    used: false,
    createdAt: Date.now(),
  };

  acc.activeRewards.unshift(newReward);
  if (!acc.history) acc.history = [];
  acc.history.unshift({
    id: `hist-${Date.now()}`,
    type: 'reward_redeemed',
    points: -pointsCost,
    description: `Récompense débloquée : ${title}`,
    createdAt: Date.now(),
  });

  saveLoyaltyAccounts(accounts, cleanEmail);
  return { success: true, reward: newReward };
}

export function removeLoyaltyAccountByEmail(email: string): void {
  const norm = (email || '').trim().toLowerCase();
  if (!norm) return;
  const accounts = loadLoyaltyAccounts();
  const removed = accounts.find((a) => (a.email || '').trim().toLowerCase() === norm);
  const filtered = accounts.filter((a) => (a.email || '').trim().toLowerCase() !== norm);
  if (filtered.length !== accounts.length) {
    saveLoyaltyAccounts(filtered);
  }
  const userEmail = (auth.currentUser?.email || '').trim().toLowerCase();
  if (userEmail && isAdminEmail(userEmail)) {
    const docId = getLoyaltyDocId(norm, removed?.id);
    deleteDoc(doc(db, 'shop_loyalty', docId)).catch(() => {});
  }
}


