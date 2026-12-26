import type express from "express";
import fs from "fs";
import path from "path";
import crypto from "crypto";
import type {
  ShopPromoCode,
  TreasureHuntAdminConfig,
  TreasureHuntChestStatus,
  TreasureHuntDiscoveredItem,
  TreasureHuntPlayerState,
  TreasureHuntPublicDayMeta,
  TreasureHuntRewardRule,
  TreasureHuntTargetAdmin,
} from "../types";

const TREASURE_PRIVATE_FILE = path.join(
  process.cwd(),
  "shared_treasure_hunt_private.json"
);
const TREASURE_PROGRESS_FILE = path.join(
  process.cwd(),
  "shared_treasure_hunt_progress.json"
);
const CACHETS_PROGRESS_FILE = path.join(
  process.cwd(),
  "shared_cachets_progress.json"
);

export const DEFAULT_VALBRUME_HUNT_ID = "les-tresors-de-valbrume";

/**
 * Confidential default seed for "Les Trésors de Valbrume" (from tresors-valbrume-admin.json).
 * Lives strictly on the server — never bundled into the client.
 */
const DEFAULT_VALBRUME_ADMIN_CONFIG: TreasureHuntAdminConfig = {
  huntId: DEFAULT_VALBRUME_HUNT_ID,
  label: "Les Trésors de Valbrume (Après-Noël 2026)",
  active: true,
  publicFile: "tresors-valbrume.json",
  timeZone: "Europe/Paris",
  unlockAt: "08:00",
  playUntilExclusive: "2027-01-10T00:00:00+01:00",
  independent: true,
  allowCatchUp: true,
  targets: [
    {
      day: 1,
      date: "2026-12-26",
      productId: "prod_le-chat-dans-une-chaussette",
      slug: "le-chat-dans-une-chaussette",
      answer: "Le chat dans une chaussette",
      hint: "Cherche un félin dans un vêtement qui va par paire.",
    },
    {
      day: 2,
      date: "2026-12-27",
      productId: "prod_tigre-accordeoniste",
      slug: "tigre-accordeoniste",
      answer: "Tigre accordéoniste",
      hint: "Un grand félin joue d’un instrument à soufflet.",
    },
    {
      day: 3,
      date: "2026-12-28",
      productId: "prod_kit-la-tortue-peintre",
      slug: "kit-la-tortue-peintre",
      answer: "Kit la tortue peintre",
      hint: "Cette artiste transporte sa maison sur son dos.",
    },
    {
      day: 4,
      date: "2026-12-29",
      productId: "prod_le-pingouin-deguise-en-dinosaure",
      slug: "le-pingouin-deguise-en-dinosaure",
      answer: "Le pingouin déguisé en dinosaure",
      hint: "Retrouve un oiseau des glaces déguisé.",
    },
    {
      day: 5,
      date: "2026-12-30",
      productId: "prod_le-chien-coiffeur",
      slug: "le-chien-coiffeur",
      answer: "Le chien coiffeur",
      hint: "Il aboie et travaille dans un salon.",
    },
    {
      day: 6,
      date: "2026-12-31",
      productId: "prod_le-lapin-pinpin-et-sa-montre-en-or",
      slug: "le-lapin-pinpin-et-sa-montre-en-or",
      answer: "Le lapin Pinpin et sa montre en or",
      hint: "Le prénom de ce lapin est une syllabe répétée.",
    },
    {
      day: 7,
      date: "2027-01-01",
      productId: "prod_tom-le-bonhomme-de-neige",
      slug: "tom-le-bonhomme-de-neige",
      answer: "Tom le bonhomme de neige",
      hint: "Trois initiales pour un personnage en neige.",
    },
    {
      day: 8,
      date: "2027-01-02",
      productId: "prod_ophie-la-girafe-a-velo",
      slug: "ophie-la-girafe-a-velo",
      answer: "Ophie la girafe à vélo",
      hint: "Son cou est bien plus long que son guidon.",
    },
    {
      day: 9,
      date: "2027-01-03",
      productId: "prod_le-fantome-et-ses-biscuits",
      slug: "le-fantome-et-ses-biscuits",
      answer: "Le fantôme et ses biscuits",
      hint: "Un revenant avec des petits gâteaux secs.",
    },
    {
      day: 10,
      date: "2027-01-04",
      productId: "prod_touk-le-toucan-serveur",
      slug: "touk-le-toucan-serveur",
      answer: "Touk le toucan serveur",
      hint: "C’est un oiseau tropical au grand bec qui travaille comme serveur.",
    },
    {
      day: 11,
      date: "2027-01-05",
      productId: "prod_le-morse-qui-fait-de-la-luge",
      slug: "le-morse-qui-fait-de-la-luge",
      answer: "Le morse qui fait de la luge",
      hint: "Je porte deux longues défenses et je fais de la luge.",
    },
    {
      day: 12,
      date: "2027-01-06",
      productId: "prod_foxy-le-renard-et-ses-macarons",
      slug: "foxy-le-renard-et-ses-macarons",
      answer: "Foxy le renard et ses macarons",
      hint: "Le pâtissier cherche un renard amateur de macarons.",
    },
    {
      day: 13,
      date: "2027-01-07",
      productId: "prod_la-licorne-et-son-miroir",
      slug: "la-licorne-et-son-miroir",
      answer: "La licorne et son miroir",
      hint: "Cherche une licorne qui contemple son reflet.",
    },
    {
      day: 14,
      date: "2027-01-08",
      productId: "prod_ecureuil-jardinier",
      slug: "ecureuil-jardinier",
      answer: "Écureuil jardinier",
      hint: "Le jardinier a une queue en panache et raffole des noisettes.",
    },
    {
      day: 15,
      date: "2027-01-09",
      productId: "prod_panda-roux-et-abeilles",
      slug: "panda-roux-et-abeilles",
      answer: "Panda roux et abeilles",
      hint: "Cherche un panda couleur de feu accompagné d’insectes qui font du miel.",
    },
  ],
  rewards: [
    {
      found: 5,
      percentOff: 10,
      eligibleSubtotalMinCents: 0,
      codePrefix: "VAL5",
    },
    {
      found: 10,
      percentOff: 15,
      eligibleSubtotalMinCents: 0,
      codePrefix: "VAL10",
    },
    {
      found: 15,
      percentOff: 30,
      eligibleSubtotalMinCents: 2500,
      codePrefix: "VAL15",
    },
  ],
  uniqueCodePerPlayer: true,
  usesPerPlayerPerTier: 1,
  stackable: false,
  excluded: ["abonnements", "coffrets personnalisables"],
  expiresExclusive: "2027-01-18T00:00:00+01:00",
  updatedAt: 1735171200000,
};

interface TreasurePrivateStore {
  activeHuntId: string;
  hunts: Record<string, TreasureHuntAdminConfig>;
}

interface StoredFoundDay {
  day: number;
  productId: string;
  slug: string;
  answer: string;
  foundAt: number;
}

interface StoredUnlockedChest {
  found: number;
  promoCode: string;
  percentOff: number;
  eligibleSubtotalMinCents: number;
  excluded: string[];
  expiresExclusive: string;
  usesPerPlayerPerTier: number;
  stackable: boolean;
  unlockedAt: number;
}

interface StoredPlayerProgress {
  foundDays: Record<string, StoredFoundDay>;
  hintsUsed: number[];
  chests: Record<string, StoredUnlockedChest>;
  updatedAt: number;
}

interface StoredPersonalPromoCode extends ShopPromoCode {
  treasureHuntPlayerKey?: string;
}

interface TreasureProgressStore {
  byHunt: Record<string, Record<string, StoredPlayerProgress>>;
  personalCodes: Record<string, StoredPersonalPromoCode>; // keyed by UPPERCASE code
}

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function sanitizeHuntId(raw?: unknown): string {
  const clean = String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 64);
  return clean || DEFAULT_VALBRUME_HUNT_ID;
}

function sanitizePlayerId(raw?: unknown): string {
  const clean = String(raw || "")
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, "")
    .slice(0, 80);
  if (clean.length >= 6) return clean;
  return `p_${crypto.randomBytes(9).toString("hex")}`;
}

function loadPrivateStore(): TreasurePrivateStore {
  try {
    if (fs.existsSync(TREASURE_PRIVATE_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(TREASURE_PRIVATE_FILE, "utf-8"));
      if (parsed && typeof parsed === "object" && parsed.hunts && typeof parsed.hunts === "object") {
        if (!parsed.hunts[DEFAULT_VALBRUME_HUNT_ID]) {
          parsed.hunts[DEFAULT_VALBRUME_HUNT_ID] = structuredClone(DEFAULT_VALBRUME_ADMIN_CONFIG);
        }
        return {
          activeHuntId: sanitizeHuntId(parsed.activeHuntId),
          hunts: parsed.hunts,
        };
      }
    }
  } catch (err) {
    console.error("Error reading shared_treasure_hunt_private.json:", err);
  }
  const initial: TreasurePrivateStore = {
    activeHuntId: DEFAULT_VALBRUME_HUNT_ID,
    hunts: {
      [DEFAULT_VALBRUME_HUNT_ID]: structuredClone(DEFAULT_VALBRUME_ADMIN_CONFIG),
    },
  };
  savePrivateStore(initial);
  return initial;
}

function savePrivateStore(store: TreasurePrivateStore) {
  try {
    fs.writeFileSync(TREASURE_PRIVATE_FILE, JSON.stringify(store, null, 2), "utf-8");
  } catch (err) {
    console.error("Error writing shared_treasure_hunt_private.json:", err);
  }
}

function loadProgressStore(): TreasureProgressStore {
  try {
    if (fs.existsSync(TREASURE_PROGRESS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(TREASURE_PROGRESS_FILE, "utf-8"));
      if (parsed && typeof parsed === "object") {
        return {
          byHunt: parsed.byHunt && typeof parsed.byHunt === "object" ? parsed.byHunt : {},
          personalCodes:
            parsed.personalCodes && typeof parsed.personalCodes === "object"
              ? parsed.personalCodes
              : {},
        };
      }
    }
  } catch (err) {
    console.error("Error reading shared_treasure_hunt_progress.json:", err);
  }
  return { byHunt: {}, personalCodes: {} };
}

function saveProgressStore(store: TreasureProgressStore) {
  try {
    fs.writeFileSync(TREASURE_PROGRESS_FILE, JSON.stringify(store, null, 2), "utf-8");
  } catch (err) {
    console.error("Error writing shared_treasure_hunt_progress.json:", err);
  }
}

function getZonedNowParts(
  nowMs: number,
  timeZone: string
): { ymd: string; hour: number; minute: number } {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: timeZone || "Europe/Paris",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).formatToParts(new Date(nowMs));
    const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
    return {
      ymd: `${map.year}-${map.month}-${map.day}`,
      hour: Number(map.hour) % 24,
      minute: Number(map.minute),
    };
  } catch {
    const d = new Date(nowMs);
    const pad = (n: number) => String(n).padStart(2, "0");
    return {
      ymd: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
      hour: d.getHours(),
      minute: d.getMinutes(),
    };
  }
}

function evaluateDayTiming(
  targetDateIso: string,
  unlockAt: string,
  timeZone: string,
  nowMs: number,
  allowCatchUp: boolean
): { isUnlocked: boolean; isToday: boolean } {
  const zoned = getZonedNowParts(nowMs, timeZone);
  const m = /^(\d{1,2}):(\d{2})$/.exec((unlockAt || "08:00").trim());
  const unlockH = m ? Number(m[1]) : 8;
  const unlockM = m ? Number(m[2]) : 0;
  const isToday = zoned.ymd === targetDateIso;
  const passedTime = zoned.hour > unlockH || (zoned.hour === unlockH && zoned.minute >= unlockM);

  if (allowCatchUp) {
    return {
      isToday,
      isUnlocked: zoned.ymd > targetDateIso || (isToday && passedTime),
    };
  }
  return {
    isToday,
    isUnlocked: isToday && passedTime,
  };
}

function isHuntEnded(config: TreasureHuntAdminConfig, nowMs: number): boolean {
  if (!config.playUntilExclusive) return false;
  const endMs = Date.parse(config.playUntilExclusive);
  if (!Number.isFinite(endMs)) return false;
  return nowMs >= endMs;
}

function generateRandomCodeSuffix(length: number = 6): string {
  const bytes = crypto.randomBytes(length);
  let out = "";
  for (let i = 0; i < length; i++) {
    out += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return out;
}

function mintUniqueCode(
  prefix: string,
  existingCodes: Record<string, StoredPersonalPromoCode>
): string {
  const cleanPrefix = (prefix || "TRESOR")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 12) || "TRESOR";

  for (let attempt = 0; attempt < 25; attempt++) {
    const candidate = `${cleanPrefix}-${generateRandomCodeSuffix(6)}`;
    if (!existingCodes[candidate]) return candidate;
  }
  return `${cleanPrefix}-${generateRandomCodeSuffix(8)}`;
}

function sanitizeAdminConfigInput(
  raw: any,
  fallbackHuntId: string
): { config?: TreasureHuntAdminConfig; error?: string } {
  if (!raw || typeof raw !== "object") {
    return { error: "Configuration JSON invalide." };
  }
  const huntId = sanitizeHuntId(raw.huntId || fallbackHuntId);
  const timeZone =
    typeof raw.timeZone === "string" && raw.timeZone.trim().length <= 64
      ? raw.timeZone.trim()
      : "Europe/Paris";
  const unlockAt =
    typeof raw.unlockAt === "string" && /^\d{1,2}:\d{2}$/.test(raw.unlockAt.trim())
      ? raw.unlockAt.trim().padStart(5, "0")
      : "08:00";
  const playUntilExclusive =
    typeof raw.playUntilExclusive === "string" && raw.playUntilExclusive.trim()
      ? raw.playUntilExclusive.trim().slice(0, 64)
      : "2027-01-10T00:00:00+01:00";
  const expiresExclusive =
    typeof raw.expiresExclusive === "string" && raw.expiresExclusive.trim()
      ? raw.expiresExclusive.trim().slice(0, 64)
      : "2027-01-18T00:00:00+01:00";

  if (!Array.isArray(raw.targets) || raw.targets.length === 0) {
    return { error: "La liste 'targets' doit contenir au moins une énigme." };
  }
  if (raw.targets.length > 31) {
    return { error: "Maximum 31 étapes par chasse aux trésors." };
  }

  const seenDays = new Set<number>();
  const targets: TreasureHuntTargetAdmin[] = [];
  for (const t of raw.targets) {
    if (!t || typeof t !== "object") continue;
    const day = Math.round(Number(t.day));
    if (!Number.isInteger(day) || day < 1 || day > 31 || seenDays.has(day)) continue;
    const date = String(t.date || "").trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return { error: `Date invalide pour le jour ${day} (format attendu AAAA-MM-JJ).` };
    }
    const productId = String(t.productId || "").trim().slice(0, 140);
    const slug = String(t.slug || "").trim().slice(0, 140);
    const answer = String(t.answer || "").trim().slice(0, 180);
    const hint = String(t.hint || "").trim().slice(0, 500);
    if (!productId && !slug) {
      return { error: `Produit manquant pour le jour ${day}.` };
    }
    seenDays.add(day);
    targets.push({ day, date, productId, slug, answer, hint });
  }
  targets.sort((a, b) => a.day - b.day);
  if (targets.length === 0) {
    return { error: "Aucune cible valide dans 'targets'." };
  }

  const rawRewards = Array.isArray(raw.rewards) ? raw.rewards : DEFAULT_VALBRUME_ADMIN_CONFIG.rewards;
  const seenFound = new Set<number>();
  const rewards: TreasureHuntRewardRule[] = [];
  for (const r of rawRewards) {
    if (!r || typeof r !== "object") continue;
    const found = Math.round(Number(r.found));
    const percentOff = Math.min(90, Math.max(1, Math.round(Number(r.percentOff || 0))));
    const eligibleSubtotalMinCents = Math.max(
      0,
      Math.round(Number(r.eligibleSubtotalMinCents || 0))
    );
    const codePrefix = String(r.codePrefix || `VAL${found}`)
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "")
      .slice(0, 12);
    if (!Number.isInteger(found) || found < 1 || found > 31 || seenFound.has(found)) continue;
    seenFound.add(found);
    rewards.push({
      found,
      percentOff,
      eligibleSubtotalMinCents,
      codePrefix: codePrefix || `VAL${found}`,
    });
  }
  rewards.sort((a, b) => a.found - b.found);

  const excluded = Array.isArray(raw.excluded)
    ? raw.excluded
        .map((x: unknown) => String(x || "").trim().slice(0, 80))
        .filter(Boolean)
        .slice(0, 12)
    : ["abonnements", "coffrets personnalisables"];

  return {
    config: {
      huntId,
      label:
        typeof raw.label === "string" && raw.label.trim()
          ? raw.label.trim().slice(0, 120)
          : huntId,
      active: raw.active !== false,
      publicFile:
        typeof raw.publicFile === "string" && raw.publicFile.trim()
          ? raw.publicFile.trim().slice(0, 120)
          : undefined,
      timeZone,
      unlockAt,
      playUntilExclusive,
      independent: raw.independent !== false,
      allowCatchUp: raw.allowCatchUp !== false,
      targets,
      rewards: rewards.length > 0 ? rewards : structuredClone(DEFAULT_VALBRUME_ADMIN_CONFIG.rewards),
      uniqueCodePerPlayer: raw.uniqueCodePerPlayer !== false,
      usesPerPlayerPerTier: Math.max(1, Math.min(20, Math.round(Number(raw.usesPerPlayerPerTier || 1)))),
      stackable: Boolean(raw.stackable),
      excluded,
      expiresExclusive,
      updatedAt: Date.now(),
    },
  };
}

/**
 * Look up a single personal treasure hunt promo code by exact code (used by checkout).
 * Never exposes any other player's code.
 */
export function resolvePersonalTreasurePromoCode(rawCode: string): ShopPromoCode | null {
  const clean = String(rawCode || "").trim().toUpperCase();
  if (!clean) return null;
  const store = loadProgressStore();
  const found = store.personalCodes[clean];
  if (!found) return null;
  const { treasureHuntPlayerKey: _omit, ...publicPromo } = found;
  return publicPromo;
}

/**
 * Mark a personal treasure hunt promo code as consumed upon order completion.
 */
export function consumePersonalTreasurePromoCode(
  rawCode: string,
  meta: {
    orderId?: string;
    orderNumber?: string;
    customerEmail?: string;
    discountCents?: number;
  }
): boolean {
  const clean = String(rawCode || "").trim().toUpperCase();
  if (!clean) return false;
  const store = loadProgressStore();
  const found = store.personalCodes[clean];
  if (!found) return false;

  const history = Array.isArray(found.usageHistory) ? [...found.usageHistory] : [];
  if (meta.orderId && history.some((h) => h.orderId === meta.orderId)) {
    return true;
  }
  if (meta.orderId) {
    history.unshift({
      orderId: meta.orderId,
      orderNumber: meta.orderNumber || "",
      customerEmail: meta.customerEmail || "",
      discountCents: Math.max(0, Math.round(Number(meta.discountCents || 0))),
      usedAt: Date.now(),
    });
  }
  store.personalCodes[clean] = {
    ...found,
    usedCount: (Number(found.usedCount) || 0) + 1,
    usageHistory: history.slice(0, 50),
  };
  saveProgressStore(store);
  return true;
}

export interface RegisterTreasureHuntDeps {
  verifyFirebaseAuthRequest: (
    req: express.Request
  ) => Promise<{ uid: string; email: string; isAdmin: boolean } | null>;
  loadSharedShopProducts: () => any[];
}

export function registerTreasureHuntRoutes(
  app: express.Express,
  deps: RegisterTreasureHuntDeps
) {
  function resolveProductMeta(productId: string, slug: string): {
    productId: string;
    slug: string;
    name: string;
    imageUrl: string;
  } {
    const products = deps.loadSharedShopProducts() || [];
    const matched = products.find(
      (p: any) =>
        (productId && String(p?.id || "") === productId) ||
        (slug && String(p?.slug || "").toLowerCase() === slug.toLowerCase())
    );
    return {
      productId: matched?.id || productId,
      slug: matched?.slug || slug,
      name: matched?.name || "",
      imageUrl: matched?.imageUrl || "",
    };
  }

  function getOrMergePlayerProgress(
    store: TreasureProgressStore,
    huntId: string,
    authUser: { uid: string; email: string; isAdmin: boolean } | null,
    guestPlayerId: string
  ): { playerKey: string; progress: StoredPlayerProgress; changed: boolean } {
    if (!store.byHunt[huntId]) store.byHunt[huntId] = {};
    const huntPlayers = store.byHunt[huntId];
    const guestKey = `guest:${guestPlayerId}`;
    const userKey = authUser?.email ? `user:${authUser.email.toLowerCase()}` : null;
    const playerKey = userKey || guestKey;

    let changed = false;
    let progress = huntPlayers[playerKey];
    if (!progress) {
      progress = { foundDays: {}, hintsUsed: [], chests: {}, updatedAt: Date.now() };
      huntPlayers[playerKey] = progress;
    }

    // If user signed in and also had guest progress on this device, seamlessly merge it
    if (userKey && huntPlayers[guestKey] && guestKey !== userKey) {
      const guestProg = huntPlayers[guestKey];
      for (const [dayStr, rec] of Object.entries(guestProg.foundDays || {})) {
        if (!progress.foundDays[dayStr]) {
          progress.foundDays[dayStr] = rec;
          changed = true;
        }
      }
      for (const hDay of guestProg.hintsUsed || []) {
        if (!progress.hintsUsed.includes(hDay)) {
          progress.hintsUsed.push(hDay);
          changed = true;
        }
      }
      for (const [tierStr, chestRec] of Object.entries(guestProg.chests || {})) {
        if (!progress.chests[tierStr]) {
          progress.chests[tierStr] = chestRec;
          changed = true;
        }
      }
      if (changed) {
        progress.updatedAt = Date.now();
      }
    }

    return { playerKey, progress, changed };
  }

  function buildPublicPlayerState(
    config: TreasureHuntAdminConfig,
    progress: StoredPlayerProgress,
    progressStore: TreasureProgressStore,
    playerId: string,
    adminPreview: boolean,
    nowMs: number
  ): TreasureHuntPlayerState {
    const ended = !adminPreview && isHuntEnded(config, nowMs);
    const collection: TreasureHuntDiscoveredItem[] = [];
    const daysMeta: TreasureHuntPublicDayMeta[] = config.targets.map((target) => {
      const timing = evaluateDayTiming(
        target.date,
        config.unlockAt,
        config.timeZone,
        nowMs,
        config.allowCatchUp
      );
      const isUnlocked = adminPreview || timing.isUnlocked;
      const foundRec = progress.foundDays[String(target.day)];
      const isFound = Boolean(foundRec);
      const hintUnlocked = progress.hintsUsed.includes(target.day);

      let discoveredItem: TreasureHuntDiscoveredItem | undefined;
      if (isFound && foundRec) {
        const prodMeta = resolveProductMeta(target.productId, target.slug);
        discoveredItem = {
          day: target.day,
          productId: prodMeta.productId,
          slug: prodMeta.slug,
          answer: target.answer || prodMeta.name,
          productName: prodMeta.name || target.answer,
          imageUrl: prodMeta.imageUrl || undefined,
          foundAt: foundRec.foundAt,
        };
        collection.push(discoveredItem);
      }

      return {
        day: target.day,
        dateIso: target.date,
        unlockAt: config.unlockAt,
        isUnlocked,
        isToday: timing.isToday,
        isFound,
        hintUnlocked,
        // Confidential: ONLY send hint if player explicitly requested it for this day
        ...(hintUnlocked ? { hint: target.hint } : {}),
        ...(discoveredItem ? { discoveredItem } : {}),
      };
    });

    const foundCount = collection.length;

    // Confidential: ONLY reveal reward details (percentOff, min subtotal, code) once unlocked!
    const chests: TreasureHuntChestStatus[] = config.rewards.map((rule) => {
      const unlockedRec = progress.chests[String(rule.found)];
      if (unlockedRec) {
        const storedCode = progressStore.personalCodes[unlockedRec.promoCode];
        return {
          found: rule.found,
          status: "unlocked",
          remainingToUnlock: 0,
          unlockedAt: unlockedRec.unlockedAt,
          promoCode: unlockedRec.promoCode,
          percentOff: unlockedRec.percentOff,
          eligibleSubtotalMinCents: unlockedRec.eligibleSubtotalMinCents,
          excluded: unlockedRec.excluded,
          expiresExclusive: unlockedRec.expiresExclusive,
          usesPerPlayerPerTier: unlockedRec.usesPerPlayerPerTier,
          stackable: unlockedRec.stackable,
          usedCount: storedCode?.usedCount || 0,
        };
      }
      if (foundCount >= rule.found) {
        return {
          found: rule.found,
          status: "ready",
          remainingToUnlock: 0,
        };
      }
      return {
        found: rule.found,
        status: "locked",
        remainingToUnlock: Math.max(0, rule.found - foundCount),
      };
    });

    return {
      huntId: config.huntId,
      serverNowMs: nowMs,
      timeZone: config.timeZone,
      unlockAt: config.unlockAt,
      playUntilExclusive: config.playUntilExclusive,
      isEnded: ended,
      totalDays: config.targets.length,
      foundCount,
      daysMeta,
      collection: collection.sort((a, b) => a.day - b.day),
      chests,
      playerId,
    };
  }

  function resolveHuntConfig(requestedHuntId?: string): TreasureHuntAdminConfig {
    const store = loadPrivateStore();
    const cleanId = requestedHuntId ? sanitizeHuntId(requestedHuntId) : store.activeHuntId;
    return (
      store.hunts[cleanId] ||
      store.hunts[store.activeHuntId] ||
      store.hunts[DEFAULT_VALBRUME_HUNT_ID] ||
      structuredClone(DEFAULT_VALBRUME_ADMIN_CONFIG)
    );
  }

  // -------------------------------------------------------------------------
  // PUBLIC PLAYER ENDPOINTS (zero answer/target/reward leakage)
  // -------------------------------------------------------------------------

  app.get("/api/treasure-hunt/state", async (req, res) => {
    try {
      const authUser = await deps.verifyFirebaseAuthRequest(req);
      const adminPreview = Boolean(authUser?.isAdmin) && String(req.query.adminPreview || "") === "1";
      const huntIdParam = typeof req.query.huntId === "string" ? req.query.huntId : undefined;
      const playerId = sanitizePlayerId(req.query.playerId);
      const config = resolveHuntConfig(huntIdParam);
      const progressStore = loadProgressStore();
      const { progress, changed } = getOrMergePlayerProgress(
        progressStore,
        config.huntId,
        authUser,
        playerId
      );
      if (changed) saveProgressStore(progressStore);

      const state = buildPublicPlayerState(
        config,
        progress,
        progressStore,
        playerId,
        adminPreview,
        Date.now()
      );
      res.setHeader("Cache-Control", "no-store");
      res.json({ success: true, state });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err?.message || "Erreur lors du chargement de la chasse aux trésors.",
      });
    }
  });

  app.post("/api/treasure-hunt/hint", async (req, res) => {
    try {
      const authUser = await deps.verifyFirebaseAuthRequest(req);
      const adminPreview = Boolean(authUser?.isAdmin) && Boolean(req.body?.adminPreview);
      const huntIdParam = typeof req.body?.huntId === "string" ? req.body.huntId : undefined;
      const playerId = sanitizePlayerId(req.body?.playerId);
      const day = Math.round(Number(req.body?.day));

      if (!Number.isInteger(day) || day < 1 || day > 31) {
        return res.status(400).json({ success: false, error: "Jour invalide." });
      }

      const config = resolveHuntConfig(huntIdParam);
      const target = config.targets.find((t) => t.day === day);
      if (!target) {
        return res.status(404).json({ success: false, error: "Énigme introuvable." });
      }

      const nowMs = Date.now();
      const timing = evaluateDayTiming(
        target.date,
        config.unlockAt,
        config.timeZone,
        nowMs,
        config.allowCatchUp
      );
      if (!adminPreview && !timing.isUnlocked) {
        return res.status(403).json({
          success: false,
          error: "Cette énigme n’est pas encore accessible.",
        });
      }

      const progressStore = loadProgressStore();
      const { progress } = getOrMergePlayerProgress(progressStore, config.huntId, authUser, playerId);
      if (!progress.hintsUsed.includes(day)) {
        progress.hintsUsed.push(day);
        progress.updatedAt = nowMs;
      }
      saveProgressStore(progressStore);

      const state = buildPublicPlayerState(
        config,
        progress,
        progressStore,
        playerId,
        adminPreview,
        nowMs
      );
      res.setHeader("Cache-Control", "no-store");
      res.json({ success: true, day, hint: target.hint, state });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err?.message || "Impossible de révéler l’indice.",
      });
    }
  });

  app.get("/api/treasure-hunt/product-star", async (req, res) => {
    try {
      const authUser = await deps.verifyFirebaseAuthRequest(req);
      const adminPreview = Boolean(authUser?.isAdmin) && String(req.query.adminPreview || "") === "1";
      const huntIdParam = typeof req.query.huntId === "string" ? req.query.huntId : undefined;
      const playerId = sanitizePlayerId(req.query.playerId);
      const productId = String(req.query.productId || "").trim().slice(0, 140);
      const slug = String(req.query.slug || "").trim().toLowerCase().slice(0, 140);
      const altProductId = String(req.query.altProductId || "").trim().slice(0, 140);
      const altSlug = String(req.query.altSlug || "").trim().toLowerCase().slice(0, 140);

      res.setHeader("Cache-Control", "no-store");
      if (!productId && !slug && !altProductId && !altSlug) {
        return res.json({ success: true, showStar: false });
      }

      const config = resolveHuntConfig(huntIdParam);
      if (config.active === false && !adminPreview) {
        return res.json({ success: true, showStar: false });
      }

      const nowMs = Date.now();
      if (!adminPreview && isHuntEnded(config, nowMs)) {
        return res.json({ success: true, showStar: false });
      }

      const matchedTarget = config.targets.find((t) => {
        const tId = (t.productId || "").trim();
        const tSlug = (t.slug || "").trim().toLowerCase();
        return (
          (tId && (tId === productId || (altProductId && tId === altProductId))) ||
          (tSlug && (tSlug === slug || (altSlug && tSlug === altSlug)))
        );
      });

      if (!matchedTarget) {
        return res.json({ success: true, showStar: false });
      }

      const timing = evaluateDayTiming(
        matchedTarget.date,
        config.unlockAt,
        config.timeZone,
        nowMs,
        config.allowCatchUp
      );
      if (!adminPreview && !timing.isUnlocked) {
        return res.json({ success: true, showStar: false });
      }

      const progressStore = loadProgressStore();
      const { progress } = getOrMergePlayerProgress(progressStore, config.huntId, authUser, playerId);
      const alreadyFound = Boolean(progress.foundDays[String(matchedTarget.day)]);
      const foundCount = Object.keys(progress.foundDays).length;

      // Never expose day number or answer before the player clicks and claims the star
      return res.json({
        success: true,
        showStar: true,
        huntId: config.huntId,
        alreadyFound,
        ...(alreadyFound ? { day: matchedTarget.day, answer: matchedTarget.answer } : {}),
        foundCount,
        totalDays: config.targets.length,
      });
    } catch (err: any) {
      res.status(500).json({ success: false, showStar: false });
    }
  });

  app.post("/api/treasure-hunt/claim", async (req, res) => {
    try {
      const authUser = await deps.verifyFirebaseAuthRequest(req);
      const adminPreview = Boolean(authUser?.isAdmin) && Boolean(req.body?.adminPreview);
      const huntIdParam = typeof req.body?.huntId === "string" ? req.body.huntId : undefined;
      const playerId = sanitizePlayerId(req.body?.playerId);
      const productId = String(req.body?.productId || "").trim().slice(0, 140);
      const slug = String(req.body?.slug || "").trim().toLowerCase().slice(0, 140);
      const altProductId = String(req.body?.altProductId || "").trim().slice(0, 140);
      const altSlug = String(req.body?.altSlug || "").trim().toLowerCase().slice(0, 140);

      if (!productId && !slug && !altProductId && !altSlug) {
        return res.status(400).json({ success: false, error: "Produit manquant." });
      }

      const config = resolveHuntConfig(huntIdParam);
      const nowMs = Date.now();
      if (!adminPreview && (config.active === false || isHuntEnded(config, nowMs))) {
        return res.status(403).json({
          success: false,
          error: "Cette chasse aux trésors est terminée.",
        });
      }

      const matchedTarget = config.targets.find((t) => {
        const tId = (t.productId || "").trim();
        const tSlug = (t.slug || "").trim().toLowerCase();
        return (
          (tId && (tId === productId || (altProductId && tId === altProductId))) ||
          (tSlug && (tSlug === slug || (altSlug && tSlug === altSlug)))
        );
      });

      if (!matchedTarget) {
        return res.status(404).json({
          success: false,
          error: "Aucun trésor actif sur cette fiche produit.",
        });
      }

      const timing = evaluateDayTiming(
        matchedTarget.date,
        config.unlockAt,
        config.timeZone,
        nowMs,
        config.allowCatchUp
      );
      if (!adminPreview && !timing.isUnlocked) {
        return res.status(403).json({
          success: false,
          error: "Ce trésor n’est pas encore accessible aujourd’hui.",
        });
      }

      const progressStore = loadProgressStore();
      const { progress } = getOrMergePlayerProgress(progressStore, config.huntId, authUser, playerId);
      const prevCount = Object.keys(progress.foundDays).length;
      const alreadyFound = Boolean(progress.foundDays[String(matchedTarget.day)]);

      if (!alreadyFound) {
        progress.foundDays[String(matchedTarget.day)] = {
          day: matchedTarget.day,
          productId: matchedTarget.productId,
          slug: matchedTarget.slug,
          answer: matchedTarget.answer,
          foundAt: nowMs,
        };
        progress.updatedAt = nowMs;
        saveProgressStore(progressStore);
      }

      const nextCount = Object.keys(progress.foundDays).length;
      const newlyReadyChests = config.rewards
        .filter(
          (r) =>
            prevCount < r.found &&
            nextCount >= r.found &&
            !progress.chests[String(r.found)]
        )
        .map((r) => r.found);

      const prodMeta = resolveProductMeta(matchedTarget.productId, matchedTarget.slug);
      const discovery: TreasureHuntDiscoveredItem = {
        day: matchedTarget.day,
        productId: prodMeta.productId,
        slug: prodMeta.slug,
        answer: matchedTarget.answer || prodMeta.name,
        productName: prodMeta.name || matchedTarget.answer,
        imageUrl: prodMeta.imageUrl || undefined,
        foundAt: progress.foundDays[String(matchedTarget.day)].foundAt,
      };

      const state = buildPublicPlayerState(
        config,
        progress,
        progressStore,
        playerId,
        adminPreview,
        nowMs
      );
      res.setHeader("Cache-Control", "no-store");
      res.json({
        success: true,
        alreadyFound,
        discovery,
        newlyReadyChests,
        state,
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err?.message || "Impossible de valider ce trésor.",
      });
    }
  });

  app.post("/api/treasure-hunt/unlock-chest", async (req, res) => {
    try {
      const authUser = await deps.verifyFirebaseAuthRequest(req);
      const adminPreview = Boolean(authUser?.isAdmin) && Boolean(req.body?.adminPreview);
      const huntIdParam = typeof req.body?.huntId === "string" ? req.body.huntId : undefined;
      const playerId = sanitizePlayerId(req.body?.playerId);
      const foundThreshold = Math.round(Number(req.body?.foundThreshold));

      const config = resolveHuntConfig(huntIdParam);
      const rule = config.rewards.find((r) => r.found === foundThreshold);
      if (!rule) {
        return res.status(404).json({ success: false, error: "Coffre introuvable." });
      }

      const nowMs = Date.now();
      const progressStore = loadProgressStore();
      const { playerKey, progress } = getOrMergePlayerProgress(
        progressStore,
        config.huntId,
        authUser,
        playerId
      );

      const foundCount = Object.keys(progress.foundDays).length;
      if (foundCount < rule.found) {
        return res.status(403).json({
          success: false,
          error: `Il te faut ${rule.found} trésors trouvés pour ouvrir ce coffre (${foundCount}/${rule.found}).`,
        });
      }

      let newlyUnlocked = false;
      let unlockedRec = progress.chests[String(rule.found)];
      if (!unlockedRec) {
        newlyUnlocked = true;
        const promoCode = config.uniqueCodePerPlayer
          ? mintUniqueCode(rule.codePrefix, progressStore.personalCodes)
          : `${rule.codePrefix}`.toUpperCase();
        const expiresAtMs = Date.parse(config.expiresExclusive);
        const minLabel =
          rule.eligibleSubtotalMinCents > 0
            ? ` dès ${(rule.eligibleSubtotalMinCents / 100).toFixed(0)} € d’achat`
            : "";
        const exclLabel =
          config.excluded.length > 0 ? ` (hors ${config.excluded.join(" et ")})` : "";

        unlockedRec = {
          found: rule.found,
          promoCode,
          percentOff: rule.percentOff,
          eligibleSubtotalMinCents: rule.eligibleSubtotalMinCents,
          excluded: [...config.excluded],
          expiresExclusive: config.expiresExclusive,
          usesPerPlayerPerTier: config.usesPerPlayerPerTier,
          stackable: config.stackable,
          unlockedAt: nowMs,
        };
        progress.chests[String(rule.found)] = unlockedRec;
        progress.updatedAt = nowMs;

        // Register personal promo code for checkout validation & 1-use enforcement
        if (!progressStore.personalCodes[promoCode]) {
          progressStore.personalCodes[promoCode] = {
            id: `th_${config.huntId}_${rule.found}_${crypto.randomBytes(4).toString("hex")}`,
            code: promoCode,
            description: `Chasse aux trésors (${rule.found} découvertes) : −${rule.percentOff}%${minLabel}${exclLabel}`,
            discountType: "percent",
            value: rule.percentOff,
            ...(rule.eligibleSubtotalMinCents > 0
              ? { minSubtotalCents: rule.eligibleSubtotalMinCents }
              : {}),
            ...(Number.isFinite(expiresAtMs) ? { expiresAt: expiresAtMs } : {}),
            maxUses: config.uniqueCodePerPlayer
              ? Math.max(1, config.usesPerPlayerPerTier || 1)
              : undefined,
            usedCount: 0,
            excludedScopes: [...config.excluded],
            nonStackable: !config.stackable,
            treasureHuntId: config.huntId,
            treasureHuntTier: rule.found,
            treasureHuntPlayerKey: playerKey,
            active: true,
            createdAt: nowMs,
          };
        }
        saveProgressStore(progressStore);
      }

      const state = buildPublicPlayerState(
        config,
        progress,
        progressStore,
        playerId,
        adminPreview,
        nowMs
      );
      const chest = state.chests.find((c) => c.found === rule.found);
      res.setHeader("Cache-Control", "no-store");
      res.json({ success: true, newlyUnlocked, chest, state });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err?.message || "Impossible de débloquer ce coffre.",
      });
    }
  });

  // -------------------------------------------------------------------------
  // ADMIN-ONLY ENDPOINTS (strictly guarded by Firebase admin verification)
  // -------------------------------------------------------------------------

  app.get("/api/treasure-hunt/admin/config", async (req, res) => {
    try {
      const authUser = await deps.verifyFirebaseAuthRequest(req);
      if (!authUser || !authUser.isAdmin) {
        return res.status(403).json({
          success: false,
          error: "Accès réservé à l’administration.",
        });
      }
      const privateStore = loadPrivateStore();
      const requestedId =
        typeof req.query.huntId === "string" && req.query.huntId.trim()
          ? sanitizeHuntId(req.query.huntId)
          : privateStore.activeHuntId;
      const config =
        privateStore.hunts[requestedId] ||
        privateStore.hunts[privateStore.activeHuntId] ||
        structuredClone(DEFAULT_VALBRUME_ADMIN_CONFIG);

      const progressStore = loadProgressStore();
      const huntPlayers = progressStore.byHunt[config.huntId] || {};
      const playerEntries = Object.values(huntPlayers);
      const totalDiscoveries = playerEntries.reduce(
        (sum, p) => sum + Object.keys(p.foundDays || {}).length,
        0
      );
      const issuedCodes = Object.values(progressStore.personalCodes || {}).filter(
        (c) => c.treasureHuntId === config.huntId
      );

      res.setHeader("Cache-Control", "no-store");
      res.json({
        success: true,
        activeHuntId: privateStore.activeHuntId,
        config,
        hunts: Object.values(privateStore.hunts).map((h) => ({
          huntId: h.huntId,
          label: h.label || h.huntId,
          active: h.active !== false,
          targetsCount: h.targets.length,
          updatedAt: h.updatedAt || 0,
        })),
        stats: {
          playersCount: playerEntries.length,
          totalDiscoveries,
          issuedCodesCount: issuedCodes.length,
          usedCodesCount: issuedCodes.filter((c) => (c.usedCount || 0) > 0).length,
        },
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err?.message || "Erreur lors du chargement de la configuration admin.",
      });
    }
  });

  app.post("/api/treasure-hunt/admin/config", async (req, res) => {
    try {
      const authUser = await deps.verifyFirebaseAuthRequest(req);
      if (!authUser || !authUser.isAdmin) {
        return res.status(403).json({
          success: false,
          error: "Accès réservé à l’administration.",
        });
      }
      const privateStore = loadPrivateStore();
      const rawConfig = req.body?.config || req.body;
      const setActive = req.body?.setActive !== false;
      const { config, error } = sanitizeAdminConfigInput(
        rawConfig,
        privateStore.activeHuntId
      );
      if (error || !config) {
        return res.status(400).json({ success: false, error: error || "Configuration invalide." });
      }

      privateStore.hunts[config.huntId] = config;
      if (setActive) {
        privateStore.activeHuntId = config.huntId;
      }
      savePrivateStore(privateStore);

      res.setHeader("Cache-Control", "no-store");
      res.json({
        success: true,
        activeHuntId: privateStore.activeHuntId,
        config,
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err?.message || "Erreur lors de l’enregistrement.",
      });
    }
  });

  app.post("/api/treasure-hunt/admin/reset-progress", async (req, res) => {
    try {
      const authUser = await deps.verifyFirebaseAuthRequest(req);
      if (!authUser || !authUser.isAdmin) {
        return res.status(403).json({
          success: false,
          error: "Accès réservé à l’administration.",
        });
      }
      const huntId = sanitizeHuntId(req.body?.huntId);
      const playerId = sanitizePlayerId(req.body?.playerId);
      const progressStore = loadProgressStore();
      if (progressStore.byHunt[huntId]) {
        delete progressStore.byHunt[huntId][`user:${authUser.email.toLowerCase()}`];
        delete progressStore.byHunt[huntId][`guest:${playerId}`];
        saveProgressStore(progressStore);
      }
      const config = resolveHuntConfig(huntId);
      const { progress } = getOrMergePlayerProgress(progressStore, config.huntId, authUser, playerId);
      const state = buildPublicPlayerState(
        config,
        progress,
        progressStore,
        playerId,
        true,
        Date.now()
      );
      res.setHeader("Cache-Control", "no-store");
      res.json({ success: true, state });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err?.message || "Impossible de réinitialiser la progression de test.",
      });
    }
  });

  // -------------------------------------------------------------------------
  // LES QUINZE CACHETS DE VALBRUME — ACCOUNT / DEVICE PROGRESS SYNC
  // Separate visitor vs test buckets, never interferes with other games.
  // -------------------------------------------------------------------------

  type CachetsRecordMap = Record<string, any>;
  interface CachetsProgressStore {
    visitor: Record<string, CachetsRecordMap>;
    test: Record<string, CachetsRecordMap>;
  }

  function sanitizeCachetsCalendarId(raw?: unknown): string {
    const clean = String(raw || "")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 80);
    return clean || "valbrume-registre-hiver-2026-2027";
  }

  function loadCachetsProgressStore(): CachetsProgressStore {
    try {
      if (fs.existsSync(CACHETS_PROGRESS_FILE)) {
        const parsed = JSON.parse(fs.readFileSync(CACHETS_PROGRESS_FILE, "utf-8"));
        if (parsed && typeof parsed === "object") {
          return {
            visitor:
              parsed.visitor && typeof parsed.visitor === "object" ? parsed.visitor : {},
            test: parsed.test && typeof parsed.test === "object" ? parsed.test : {},
          };
        }
      }
    } catch (err) {
      console.error("Error reading shared_cachets_progress.json:", err);
    }
    return { visitor: {}, test: {} };
  }

  function saveCachetsProgressStore(store: CachetsProgressStore) {
    try {
      fs.writeFileSync(CACHETS_PROGRESS_FILE, JSON.stringify(store, null, 2), "utf-8");
    } catch (err) {
      console.error("Error writing shared_cachets_progress.json:", err);
    }
  }

  interface CachetsRecordShape {
    version: number;
    calendarId: string;
    openedDays: number[];
    solvedDays: Record<string, { day: number; stampId: string; solvedAt: number }>;
    hintsUsed: number[];
    milestonesRead: number[];
    finaleSolved: boolean;
    finaleSolvedAt?: number;
    drafts: Record<string, any>;
    updatedAt: number;
  }

  function createEmptyCachetsRecord(calendarId: string): CachetsRecordShape {
    return {
      version: 3,
      calendarId,
      openedDays: [],
      solvedDays: {},
      hintsUsed: [],
      milestonesRead: [],
      finaleSolved: false,
      drafts: {},
      updatedAt: Date.now(),
    };
  }

  function sanitizeIncomingCachetsRecord(raw: any, calendarId: string): CachetsRecordShape {
    const empty = createEmptyCachetsRecord(calendarId);
    if (!raw || typeof raw !== "object") return empty;

    const openedSet = new Set<number>();
    if (Array.isArray(raw.openedDays)) {
      raw.openedDays.forEach((n: unknown) => {
        const num = Number(n);
        if (Number.isInteger(num) && num >= 1 && num <= 15) openedSet.add(num);
      });
    }

    const solvedDays: Record<string, { day: number; stampId: string; solvedAt: number }> = {};
    if (raw.solvedDays && typeof raw.solvedDays === "object") {
      for (const [k, rec] of Object.entries(raw.solvedDays)) {
        const r = rec as any;
        const dayNum = Number(r?.day || k);
        if (Number.isInteger(dayNum) && dayNum >= 1 && dayNum <= 15 && r?.stampId) {
          solvedDays[String(dayNum)] = {
            day: dayNum,
            stampId: String(r.stampId).slice(0, 64),
            solvedAt: Number(r.solvedAt) || Date.now(),
          };
          openedSet.add(dayNum);
        }
      }
    }

    const hintsUsed: number[] = Array.isArray(raw.hintsUsed)
      ? Array.from(
          new Set<number>(
            raw.hintsUsed
              .map((n: unknown) => Number(n))
              .filter((n: number) => Number.isInteger(n) && n >= 1 && n <= 15)
          )
        ).sort((a, b) => a - b)
      : [];

    const milestonesRead: number[] = Array.isArray(raw.milestonesRead)
      ? Array.from(
          new Set<number>(
            raw.milestonesRead
              .map((n: unknown) => Number(n))
              .filter((n: number) => Number.isInteger(n) && n >= 1 && n <= 15)
          )
        ).sort((a, b) => a - b)
      : [];

    return {
      version: 3,
      calendarId,
      openedDays: Array.from(openedSet).sort((a, b) => a - b),
      solvedDays,
      hintsUsed,
      milestonesRead,
      finaleSolved: Boolean(raw.finaleSolved),
      ...(typeof raw.finaleSolvedAt === "number" ? { finaleSolvedAt: raw.finaleSolvedAt } : {}),
      drafts: raw.drafts && typeof raw.drafts === "object" ? raw.drafts : {},
      updatedAt: Number(raw.updatedAt) || Date.now(),
    };
  }

  function mergeCachetsRecords(base: any, incoming: any, calendarId: string): CachetsRecordShape {
    const a = sanitizeIncomingCachetsRecord(base, calendarId);
    const b = sanitizeIncomingCachetsRecord(incoming, calendarId);
    const openedDays = Array.from(new Set<number>([...a.openedDays, ...b.openedDays])).sort(
      (x, y) => x - y
    );
    const solvedDays = { ...a.solvedDays };
    for (const [k, rec] of Object.entries(b.solvedDays)) {
      if (!solvedDays[k]) {
        solvedDays[k] = rec;
      } else if (rec.solvedAt < solvedDays[k].solvedAt) {
        solvedDays[k] = rec;
      }
    }
    const hintsUsed = Array.from(new Set<number>([...a.hintsUsed, ...b.hintsUsed])).sort(
      (x, y) => x - y
    );
    const milestonesRead = Array.from(
      new Set<number>([...a.milestonesRead, ...b.milestonesRead])
    ).sort((x, y) => x - y);
    const finaleSolved = Boolean(a.finaleSolved || b.finaleSolved);
    const finaleSolvedAt = finaleSolved
      ? a.finaleSolvedAt || b.finaleSolvedAt
      : undefined;

    return {
      version: 3,
      calendarId,
      openedDays,
      solvedDays,
      hintsUsed,
      milestonesRead,
      finaleSolved,
      ...(finaleSolvedAt ? { finaleSolvedAt } : {}),
      drafts: { ...a.drafts, ...b.drafts },
      updatedAt: Math.max(a.updatedAt, b.updatedAt, Date.now()),
    };
  }

  app.get("/api/cachets-calendar/progress", async (req, res) => {
    try {
      const authUser = await deps.verifyFirebaseAuthRequest(req);
      const requestedMode = String(req.query.mode || "visitor").toLowerCase();
      if (requestedMode === "test" && !authUser?.isAdmin) {
        return res.status(403).json({
          success: false,
          error: "Mode Test réservé à l’administration.",
        });
      }
      const modeBucket = requestedMode === "test" ? "test" : "visitor";
      const calendarId = sanitizeCachetsCalendarId(req.query.calendarId);
      const playerId = sanitizePlayerId(req.query.playerId);

      const store = loadCachetsProgressStore();
      if (!store[modeBucket][calendarId]) {
        store[modeBucket][calendarId] = {};
      }
      const bucketMap = store[modeBucket][calendarId];
      const guestKey = `guest:${playerId}`;
      const userKey = authUser?.email ? `user:${authUser.email.toLowerCase()}` : null;
      const targetKey = userKey || guestKey;

      let record = bucketMap[targetKey];
      if (!record) {
        record = createEmptyCachetsRecord(calendarId);
        bucketMap[targetKey] = record;
      }

      // If signed in and visitor bucket also has guest progress from this device, merge seamlessly
      if (modeBucket === "visitor" && userKey && bucketMap[guestKey] && guestKey !== userKey) {
        record = mergeCachetsRecords(record, bucketMap[guestKey], calendarId);
        bucketMap[targetKey] = record;
        saveCachetsProgressStore(store);
      }

      res.setHeader("Cache-Control", "no-store");
      res.json({
        success: true,
        mode: modeBucket,
        serverNowMs: Date.now(),
        progress: record,
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err?.message || "Erreur lors du chargement du registre.",
      });
    }
  });

  app.post("/api/cachets-calendar/progress", async (req, res) => {
    try {
      const authUser = await deps.verifyFirebaseAuthRequest(req);
      const requestedMode = String(req.body?.mode || "visitor").toLowerCase();
      if (requestedMode === "test" && !authUser?.isAdmin) {
        return res.status(403).json({
          success: false,
          error: "Mode Test réservé à l’administration.",
        });
      }
      const modeBucket = requestedMode === "test" ? "test" : "visitor";
      const calendarId = sanitizeCachetsCalendarId(req.body?.calendarId);
      const playerId = sanitizePlayerId(req.body?.playerId);
      const incoming = sanitizeIncomingCachetsRecord(req.body?.progress, calendarId);

      const store = loadCachetsProgressStore();
      if (!store[modeBucket][calendarId]) {
        store[modeBucket][calendarId] = {};
      }
      const bucketMap = store[modeBucket][calendarId];
      const targetKey = authUser?.email
        ? `user:${authUser.email.toLowerCase()}`
        : `guest:${playerId}`;

      const existing = bucketMap[targetKey];
      const next = existing
        ? mergeCachetsRecords(existing, incoming, calendarId)
        : incoming;
      bucketMap[targetKey] = next;
      saveCachetsProgressStore(store);

      res.setHeader("Cache-Control", "no-store");
      res.json({ success: true, mode: modeBucket, progress: next });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err?.message || "Erreur lors de l’enregistrement du registre.",
      });
    }
  });

  app.post("/api/cachets-calendar/reset", async (req, res) => {
    try {
      const authUser = await deps.verifyFirebaseAuthRequest(req);
      const requestedMode = String(req.body?.mode || "visitor").toLowerCase();
      if (requestedMode === "test" && !authUser?.isAdmin) {
        return res.status(403).json({
          success: false,
          error: "Mode Test réservé à l’administration.",
        });
      }
      const modeBucket = requestedMode === "test" ? "test" : "visitor";
      const calendarId = sanitizeCachetsCalendarId(req.body?.calendarId);
      const playerId = sanitizePlayerId(req.body?.playerId);

      const store = loadCachetsProgressStore();
      const empty = createEmptyCachetsRecord(calendarId);
      if (store[modeBucket][calendarId]) {
        if (authUser?.email) {
          delete store[modeBucket][calendarId][`user:${authUser.email.toLowerCase()}`];
        }
        delete store[modeBucket][calendarId][`guest:${playerId}`];
        saveCachetsProgressStore(store);
      }

      res.setHeader("Cache-Control", "no-store");
      res.json({ success: true, mode: modeBucket, progress: empty });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err?.message || "Impossible de réinitialiser le registre.",
      });
    }
  });
}
