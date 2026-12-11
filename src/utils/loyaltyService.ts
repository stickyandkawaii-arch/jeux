import { LoyaltyAccount, LoyaltyHistoryEntry, LoyaltyRewardItem, ShopOrder } from '../types';

export const LOYALTY_STORAGE_KEY = 'sticky_shop_loyalty_accounts_v1';

let inMemoryLoyaltyCache: LoyaltyAccount[] | null = null;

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

export function saveLoyaltyAccounts(accounts: LoyaltyAccount[]): void {
  inMemoryLoyaltyCache = accounts;
  try {
    if (typeof window !== 'undefined') {
      localStorage.setItem(LOYALTY_STORAGE_KEY, JSON.stringify(accounts));
    }
  } catch (e) {}

  // Sync to shared backend in background
  try {
    fetch('/api/shop/loyalty', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ loyaltyAccounts: accounts }),
    }).catch(() => {});
  } catch (e) {}
}

export async function fetchCloudLoyaltyAccounts(): Promise<LoyaltyAccount[]> {
  try {
    const res = await fetch('/api/shop/loyalty');
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data?.loyaltyAccounts)) {
        inMemoryLoyaltyCache = data.loyaltyAccounts;
        try {
          localStorage.setItem(LOYALTY_STORAGE_KEY, JSON.stringify(data.loyaltyAccounts));
        } catch (e) {}
        return data.loyaltyAccounts;
      }
    }
  } catch (e) {}
  return loadLoyaltyAccounts();
}

export function getOrCreateLoyaltyAccount(email: string, customerName?: string): LoyaltyAccount {
  const cleanEmail = (email || '').trim().toLowerCase();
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
      id: `loyalty-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
      email: cleanEmail,
      customerName: customerName || cleanEmail.split('@')[0],
      points: 50, // 50 welcome bonus points!
      totalPointsEarned: 50,
      tier: 'Curieux',
      activeRewards: [],
      history: [
        {
          id: `hist-${Date.now()}`,
          type: 'bonus',
          points: 50,
          description: 'Bonus de bienvenue au programme de fidélité',
          createdAt: Date.now(),
        },
      ],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    accounts.push(existing);
    saveLoyaltyAccounts(accounts);
  } else if (customerName && (!existing.customerName || existing.customerName === cleanEmail.split('@')[0])) {
    existing.customerName = customerName;
    saveLoyaltyAccounts(accounts);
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
  saveLoyaltyAccounts(accounts);
  return acc;
}

export function creditOrderLoyalty(order: ShopOrder): void {
  if (!order || !order.customer?.email) return;
  // Credit loyalty points on any confirmed order (even if 0 min spent)
  const spentEur = Math.floor((order.totalCents || 0) / 100);
  const earned = Math.max(10, spentEur * 10); // 10 points per euro spent, min 10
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
  rewardType: 'discount_5' | 'discount_10' | 'free_stickers' | 'free_mailclub_month',
  pointsCost: number,
  title: string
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

  const newReward: LoyaltyRewardItem = {
    id: `rew-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
    rewardType,
    title,
    pointsCost,
    discountCents: rewardType === 'discount_5' ? 500 : rewardType === 'discount_10' ? 1000 : undefined,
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

  saveLoyaltyAccounts(accounts);
  return { success: true, reward: newReward };
}

export function removeLoyaltyAccountByEmail(email: string): void {
  const norm = (email || '').trim().toLowerCase();
  if (!norm) return;
  const accounts = loadLoyaltyAccounts();
  const filtered = accounts.filter((a) => (a.email || '').trim().toLowerCase() !== norm);
  if (filtered.length !== accounts.length) {
    saveLoyaltyAccounts(filtered);
  }
}

